import { randomUUID } from 'node:crypto';
import { afterAll, beforeEach, expect, test } from 'vitest';
import type { RecordMovementInput } from '../src/application/inventory.ts';
import { execute, orderInput, prisma, resetDatabase, services } from './harness.ts';

let world: Awaited<ReturnType<typeof resetDatabase>>;
let product: Awaited<ReturnType<typeof world.createProduct>>;
beforeEach(async () => {
  world = await resetDatabase();
  product = await world.createProduct('Café', 10);
});
afterAll(() => prisma.$disconnect());

const stock = async () => (await prisma.product.findUniqueOrThrow({ where: { id: product.id } })).stock;
const movement = (
  kind: RecordMovementInput['kind'],
  quantity: number,
  extra: Partial<RecordMovementInput> = {},
): RecordMovementInput => ({
  id: randomUUID(), productId: product.id, kind, quantity, recordedAt: new Date('2026-01-15T10:00:00Z'), ...extra,
});

test('entradas y mermas simultáneas se suman sin perder ninguna', async () => {
  await Promise.all([
    ...Array.from({ length: 10 }, () => services.inventory.record(world.ana, movement('RECEIPT', 5))),
    ...Array.from({ length: 10 }, () => services.inventory.record(world.luis, movement('LOSS', 1))),
  ]);
  expect(await stock()).toBe(50);
});

test('reenviar el mismo movimiento, incluso en paralelo, lo aplica una sola vez', async () => {
  const input = movement('RECEIPT', 5);
  const results = await Promise.all(Array.from({ length: 5 }, () => services.inventory.record(world.ana, input)));
  expect(results.every(({ kind }) => kind === 'recorded')).toBe(true);
  expect(await stock()).toBe(15);
});

test('una merma mayor que la existencia es un conflicto y no cambia nada', async () => {
  expect(await services.inventory.record(world.ana, movement('LOSS', 11))).toMatchObject({
    kind: 'conflict', reason: 'INSUFFICIENT_STOCK', product: { stock: 10 },
  });
  expect(await stock()).toBe(10);
  expect(await prisma.stockMovement.count()).toBe(0);
});

test('un conteo fija la existencia y registra la diferencia', async () => {
  await services.inventory.record(world.ana, movement('COUNT', 7, { expectedStock: 10 }));
  expect(await stock()).toBe(7);
  expect(await prisma.stockMovement.findFirstOrThrow()).toMatchObject({ reason: 'COUNT', delta: -3 });
});

test('un conteo hecho antes de una venta no la borra', async () => {
  await services.orders.place(world.luis, orderInput(world.customer.id, [{ product, quantity: 4 }]));
  const count = movement('COUNT', 10, { expectedStock: 10 });
  expect(await services.inventory.record(world.ana, count)).toMatchObject({
    kind: 'conflict', reason: 'STOCK_CHANGED', product: { stock: 6 },
  });
  expect(await stock()).toBe(6);

  // Tras revisar, el vendedor confirma su conteo contra la existencia actual, con el mismo id.
  await services.inventory.record(world.ana, { ...count, expectedStock: 6 });
  expect(await stock()).toBe(10);
});

test('rechaza datos inválidos, ids reutilizados y movimientos ajenos', async () => {
  const input = movement('RECEIPT', 5);
  await services.inventory.record(world.ana, input);
  const attempt = (user: typeof world.ana, value: RecordMovementInput) => services.inventory.record(user, value);
  await expect(attempt(world.ana, { ...input, quantity: 6 })).rejects.toMatchObject({ code: 'IDEMPOTENCY_MISMATCH' });
  await expect(attempt(world.luis, input)).rejects.toMatchObject({ code: 'FORBIDDEN' });
  await expect(attempt(world.ana, movement('RECEIPT', 0))).rejects.toMatchObject({ code: 'BAD_USER_INPUT' });
  await expect(attempt(world.ana, movement('COUNT', 5))).rejects.toMatchObject({ code: 'BAD_USER_INPUT' });
  await expect(attempt(world.ana, movement('RECEIPT', 1_000_000))).rejects.toMatchObject({ code: 'BAD_USER_INPUT' });
  expect(await stock()).toBe(15);
});

test('la mutación exige sesión y devuelve la existencia actualizada', async () => {
  const RECORD = `mutation ($input: RecordStockMovementInput!) {
    recordStockMovement(input: $input) { __typename ... on StockMovementRecorded { product { stock } } }
  }`;
  const input = { ...movement('RECEIPT', 5), recordedAt: '2026-01-15T10:00:00Z' };
  expect((await execute(null, RECORD, { input })).errors?.[0]?.extensions?.code).toBe('UNAUTHENTICATED');
  expect((await execute(world.ana, RECORD, { input })).data).toEqual({
    recordStockMovement: { __typename: 'StockMovementRecorded', product: { stock: 15 } },
  });
});
