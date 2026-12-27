import { randomUUID } from 'node:crypto';
import { afterAll, beforeEach, describe, expect, test } from 'vitest';
import { orderInput, prisma, resetDatabase, services } from './harness.ts';

let world: Awaited<ReturnType<typeof resetDatabase>>;
beforeEach(async () => {
  world = await resetDatabase();
});
afterAll(() => prisma.$disconnect());

const stockOf = async (id: string) => (await prisma.product.findUniqueOrThrow({ where: { id } })).stock;

describe('sobreventa', () => {
  test('20 pedidos simultáneos sobre 10 piezas: se aceptan exactamente 10', async () => {
    const product = await world.createProduct('Café', 10);
    const results = await Promise.all(
      Array.from({ length: 20 }, () =>
        services.orders.place(world.ana, orderInput(world.customer.id, [{ product, quantity: 1 }])),
      ),
    );

    expect(results.filter((r) => r.kind === 'placed')).toHaveLength(10);
    expect(results.filter((r) => r.kind === 'conflict')).toHaveLength(10);
    expect(await stockOf(product.id)).toBe(0);
    const { _sum } = await prisma.stockMovement.aggregate({ _sum: { delta: true } });
    expect(_sum.delta).toBe(-10);
  });

  test('pedidos simultáneos con los mismos productos en orden inverso no se interbloquean', async () => {
    const a = await world.createProduct('A', 100);
    const b = await world.createProduct('B', 100);
    const results = await Promise.all(
      Array.from({ length: 20 }, (_, i) => {
        const items = [{ product: a, quantity: 1 }, { product: b, quantity: 1 }];
        return services.orders.place(world.ana, orderInput(world.customer.id, i % 2 ? items : items.reverse()));
      }),
    );
    expect(results.every((r) => r.kind === 'placed')).toBe(true);
    expect([await stockOf(a.id), await stockOf(b.id)]).toEqual([80, 80]);
  });

  test('si falta una partida no se descuenta ninguna', async () => {
    const enough = await world.createProduct('Agua', 50);
    const scarce = await world.createProduct('Café', 2);
    const result = await services.orders.place(
      world.ana,
      orderInput(world.customer.id, [{ product: enough, quantity: 5 }, { product: scarce, quantity: 3 }]),
    );

    expect(result).toMatchObject({
      kind: 'conflict',
      issues: [{ reason: 'INSUFFICIENT_STOCK', requestedQuantity: 3, product: { id: scarce.id, stock: 2 } }],
    });
    expect([await stockOf(enough.id), await stockOf(scarce.id)]).toEqual([50, 2]);
    expect(await prisma.order.count()).toBe(0);
  });

  test('PostgreSQL rechaza existencias negativas aunque la aplicación falle', async () => {
    const product = await world.createProduct('Café', 1);
    await expect(
      prisma.product.update({ where: { id: product.id }, data: { stock: { decrement: 2 } } }),
    ).rejects.toThrow(/Product_stock_nonnegative/);
  });
});

describe('idempotencia', () => {
  test('reenviar el mismo pedido, incluso en paralelo, lo crea una sola vez', async () => {
    const product = await world.createProduct('Café', 10);
    const input = orderInput(world.customer.id, [{ product, quantity: 4 }]);
    const results = await Promise.all(Array.from({ length: 5 }, () => services.orders.place(world.ana, input)));

    const numbers = results.map((r) => (r.kind === 'placed' ? r.order.number : null));
    expect(new Set(numbers).size).toBe(1);
    expect(numbers[0]).not.toBeNull();
    expect(await stockOf(product.id)).toBe(6);
  });

  test('el reintento tiene éxito aunque el stock ya se haya agotado', async () => {
    const product = await world.createProduct('Café', 4);
    const input = orderInput(world.customer.id, [{ product, quantity: 4 }]);
    await services.orders.place(world.ana, input);
    expect((await services.orders.place(world.ana, input)).kind).toBe('placed');
  });

  test('rechaza el mismo id con otro contenido o de otro vendedor', async () => {
    const product = await world.createProduct('Café', 10);
    const id = randomUUID();
    const input = orderInput(world.customer.id, [{ product, quantity: 1 }], id);
    await services.orders.place(world.ana, input);

    await expect(
      services.orders.place(world.ana, orderInput(world.customer.id, [{ product, quantity: 2 }], id)),
    ).rejects.toMatchObject({ code: 'IDEMPOTENCY_MISMATCH' });
    await expect(services.orders.place(world.luis, input)).rejects.toMatchObject({ code: 'FORBIDDEN' });
  });
});

describe('conflictos por datos desactualizados', () => {
  test('avisa si el precio cambió mientras el vendedor estaba sin conexión', async () => {
    const product = await world.createProduct('Café', 10, 1000);
    await prisma.product.update({ where: { id: product.id }, data: { priceCents: 1200 } });
    const result = await services.orders.place(world.ana, orderInput(world.customer.id, [{ product, quantity: 1 }]));
    expect(result).toMatchObject({
      kind: 'conflict',
      issues: [{ reason: 'PRICE_CHANGED', product: { priceCents: 1200 } }],
    });
  });

  test('avisa si el producto se dio de baja', async () => {
    const product = await world.createProduct('Café', 10);
    await prisma.product.update({ where: { id: product.id }, data: { active: false } });
    const result = await services.orders.place(world.ana, orderInput(world.customer.id, [{ product, quantity: 1 }]));
    expect(result).toMatchObject({ kind: 'conflict', issues: [{ reason: 'PRODUCT_UNAVAILABLE' }] });
  });
});

test.each([
  ['cantidad cero', 0],
  ['cantidad negativa', -5],
])('rechaza %s', async (_name, quantity) => {
  const product = await world.createProduct('Café', 10);
  await expect(
    services.orders.place(world.ana, orderInput(world.customer.id, [{ product, quantity }])),
  ).rejects.toMatchObject({ code: 'BAD_USER_INPUT' });
  expect(await stockOf(product.id)).toBe(10);
});
