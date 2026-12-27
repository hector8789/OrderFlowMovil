import { afterAll, beforeEach, describe, expect, test } from 'vitest';
import {
  createNotificationDispatcher,
  type PushGateway,
  type PushMessage,
  type PushResult,
} from '../src/application/notification-dispatcher.ts';
import { orderInput, prisma, resetDatabase, services } from './harness.ts';

let world: Awaited<ReturnType<typeof resetDatabase>>;
let product: Awaited<ReturnType<typeof world.createProduct>>;
beforeEach(async () => {
  world = await resetDatabase();
  product = await world.createProduct('Café', 20);
});
afterAll(() => prisma.$disconnect());

const TOKEN = 'ExponentPushToken[ana-1]';
const MINUTE = 60_000;
const queued = () => prisma.notification.findMany({ orderBy: { createdAt: 'asc' } });
const stock = async () => (await prisma.product.findUniqueOrThrow({ where: { id: product.id } })).stock;

async function placeOrder(quantity: number) {
  const result = await services.orders.place(world.ana, orderInput(world.customer.id, [{ product, quantity }]));
  if (result.kind !== 'placed') throw new Error('Se esperaba un pedido aceptado');
  return result.order;
}

describe('revisión de pedidos', () => {
  test('aprobar avisa al vendedor una sola vez aunque se repita', async () => {
    const order = await placeOrder(1);
    const results = await Promise.all([1, 2, 3].map(() => services.orders.review(world.admin, order.id, 'APPROVE')));
    expect(results.every(({ status }) => status === 'APPROVED')).toBe(true);
    expect(await queued()).toMatchObject([
      { userId: world.ana.id, title: `Pedido ${order.number} aprobado`, body: 'Hotel Mirador, $11.60', path: '/orders' },
    ]);
    expect(await stock()).toBe(19);
  });

  test('rechazar devuelve las piezas una sola vez y ya no puede aprobarse', async () => {
    const order = await placeOrder(4);
    await Promise.all([1, 2].map(() => services.orders.review(world.admin, order.id, 'REJECT')));
    expect(await stock()).toBe(20);
    await expect(services.orders.review(world.admin, order.id, 'APPROVE')).rejects.toMatchObject({ code: 'INVALID_STATE' });
    const { _sum } = await prisma.stockMovement.aggregate({ _sum: { delta: true } });
    expect(_sum.delta).toBe(0);
  });

  test('un vendedor no puede aprobar pedidos', async () => {
    const order = await placeOrder(1);
    await expect(services.orders.review(world.ana, order.id, 'APPROVE')).rejects.toMatchObject({ code: 'FORBIDDEN' });
  });
});

describe('poco inventario (límite: 10)', () => {
  test('avisa a todo el equipo solo al cruzar el límite', async () => {
    await placeOrder(9);
    expect(await queued()).toHaveLength(0);
    await placeOrder(1);
    expect(await queued()).toHaveLength(3);
    await placeOrder(1);
    expect(await queued()).toHaveLength(3);
    expect((await queued())[0]).toMatchObject({ title: 'Queda poco Café', body: 'Quedan 10 piezas.' });
  });

  test('también avisa por una merma', async () => {
    await services.inventory.record(world.ana, {
      id: crypto.randomUUID(), productId: product.id, kind: 'LOSS', quantity: 20, recordedAt: new Date(),
    });
    expect((await queued())[0]).toMatchObject({ title: 'Se agotó Café', path: `/inventory/${product.id}` });
  });
});

describe('envío', () => {
  let clock: number;
  let respond: (message: PushMessage) => PushResult;
  let sent: PushMessage[];
  let receipts: Awaited<ReturnType<PushGateway['getReceipts']>>;
  let dispatcher: ReturnType<typeof createNotificationDispatcher>;

  beforeEach(async () => {
    sent = [];
    receipts = new Map();
    respond = ({ token }) => ({ kind: 'accepted', ticketId: `ticket-${token}` });
    dispatcher = createNotificationDispatcher(
      prisma,
      {
        send: async (messages) => {
          sent.push(...messages);
          return messages.map(respond);
        },
        getReceipts: async () => receipts,
      },
      () => clock,
    );
    await services.devices.register(world.ana, TOKEN);
    const order = await placeOrder(1);
    await services.orders.review(world.admin, order.id, 'APPROVE');
    clock = Date.now();
  });

  test('llega una vez a cada teléfono, aunque haya dos servidores enviando', async () => {
    await services.devices.register(world.ana, 'ExponentPushToken[ana-2]');
    await Promise.all([dispatcher.sendPending(), dispatcher.sendPending()]);
    await dispatcher.sendPending();
    expect(sent.map(({ token }) => token).sort()).toEqual([TOKEN, 'ExponentPushToken[ana-2]']);
  });

  test('si Expo no responde, espera más en cada intento y al final desiste', async () => {
    respond = () => ({ kind: 'retry' });
    await dispatcher.sendPending();
    await dispatcher.sendPending();
    expect(sent).toHaveLength(1);
    const next = (await queued())[0]?.nextAttemptAt?.getTime() ?? 0;
    expect(next - clock).toBe(MINUTE);

    for (let i = 0; i < 10; i++) {
      clock += 60 * MINUTE;
      await dispatcher.sendPending();
    }
    expect(sent).toHaveLength(6);
    expect((await queued())[0]?.nextAttemptAt).toBeNull();
  });

  test('olvida un teléfono dado de baja, al enviar o al revisar el comprobante', async () => {
    await dispatcher.sendPending();
    receipts = new Map([[`ticket-${TOKEN}`, { kind: 'deviceGone' }]]);
    await dispatcher.checkReceipts();
    expect(await prisma.pushDevice.count()).toBe(1);

    clock += 16 * MINUTE;
    await dispatcher.checkReceipts();
    expect(await prisma.pushDevice.count()).toBe(0);
    expect(await prisma.pushTicket.count()).toBe(0);
  });

  test('un teléfono compartido solo recibe los avisos de quien tiene la sesión', async () => {
    await services.devices.register(world.luis, TOKEN);
    await dispatcher.sendPending();
    expect(sent).toHaveLength(0);

    // El cierre de sesión tardío de Ana no le quita los avisos a Luis.
    await services.devices.unregister(world.ana, TOKEN);
    expect(await prisma.pushDevice.count()).toBe(1);
  });
});

test('rechaza un token que no es de Expo', async () => {
  await expect(services.devices.register(world.ana, 'cualquier-cosa')).rejects.toMatchObject({ code: 'BAD_USER_INPUT' });
});
