import { afterAll, beforeEach, expect, test } from 'vitest';
import type { User } from '../src/domain/models.ts';
import { execute, orderInput, prisma, resetDatabase, services } from './harness.ts';

let world: Awaited<ReturnType<typeof resetDatabase>>;
let coffee: Awaited<ReturnType<typeof world.createProduct>>;
let water: Awaited<ReturnType<typeof world.createProduct>>;
beforeEach(async () => {
  world = await resetDatabase();
  coffee = await world.createProduct('Café', 100, 1000);
  water = await world.createProduct('Agua', 8, 500);
});
afterAll(() => prisma.$disconnect());

async function place(user: User, items: Parameters<typeof orderInput>[1]): Promise<string> {
  const result = await services.orders.place(user, orderInput(world.customer.id, items));
  if (result.kind !== 'placed') throw new Error('Se esperaba un pedido aceptado');
  return result.order.id;
}

const REVIEW = '{ ordersToReview { nodes { id seller { name } } } }';
const REPORT = '{ salesReport(days: 30) { approvedCount } }';

test('lista los pedidos por revisar del más antiguo al más reciente', async () => {
  const first = await place(world.ana, [{ product: coffee, quantity: 1 }]);
  const approved = await place(world.ana, [{ product: coffee, quantity: 1 }]);
  const last = await place(world.luis, [{ product: coffee, quantity: 1 }]);
  await services.orders.review(world.admin, approved, 'APPROVE');

  expect((await execute(world.admin, REVIEW)).data).toEqual({
    ordersToReview: { nodes: [{ id: first, seller: { name: 'Ana' } }, { id: last, seller: { name: 'Luis' } }] },
  });
});

test('el reporte cuenta solo ventas aprobadas dentro del periodo', async () => {
  const approve = async (id: string) => services.orders.review(world.admin, id, 'APPROVE');
  await approve(await place(world.ana, [{ product: coffee, quantity: 5 }, { product: water, quantity: 2 }]));
  await approve(await place(world.luis, [{ product: coffee, quantity: 1 }]));
  await services.orders.review(world.admin, await place(world.luis, [{ product: coffee, quantity: 50 }]), 'REJECT');
  await place(world.ana, [{ product: water, quantity: 1 }]);
  const old = await place(world.ana, [{ product: coffee, quantity: 9 }]);
  await approve(old);
  await prisma.order.update({ where: { id: old }, data: { createdAt: new Date(Date.now() - 31 * 86_400_000) } });

  expect(await services.reports.sales(world.admin, 30)).toMatchObject({
    approvedCount: 2,
    approvedTotalCents: 6960 + 1160,
    pendingCount: 1,
    pendingTotalCents: 580,
    topProducts: [
      { product: { name: 'Café' }, quantity: 6, subtotalCents: 6000 },
      { product: { name: 'Agua' }, quantity: 2, subtotalCents: 1000 },
    ],
    sellers: [
      { seller: { name: 'Ana' }, orderCount: 1, totalCents: 6960 },
      { seller: { name: 'Luis' }, orderCount: 1, totalCents: 1160 },
    ],
    lowStockProducts: [{ name: 'Agua', stock: 5 }],
  });
  expect((await services.reports.sales(world.admin, 60)).approvedCount).toBe(3);
});

test('suma importes mayores que un entero de 32 bits', async () => {
  const machine = await world.createProduct('Máquina', 3, 1_500_000_000);
  for (let i = 0; i < 2; i++) {
    await services.orders.review(world.admin, await place(world.ana, [{ product: machine, quantity: 1 }]), 'APPROVE');
  }
  const { data, errors } = await execute(world.admin, '{ salesReport { approvedTotalCents } }');
  expect(errors).toBeUndefined();
  expect(data).toEqual({ salesReport: { approvedTotalCents: 3_480_000_000 } });
});

test('sin ventas devuelve ceros, no errores', async () => {
  expect(await services.reports.sales(world.admin, 7)).toMatchObject({
    approvedCount: 0, approvedTotalCents: 0, topProducts: [], sellers: [],
  });
});

test.each([REVIEW, REPORT])('un vendedor no tiene acceso: %s', async (query) => {
  expect((await execute(world.ana, query)).errors?.[0]?.extensions?.code).toBe('FORBIDDEN');
});
