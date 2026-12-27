import { afterAll, beforeEach, expect, test } from 'vitest';
import { execute, orderInput, prisma, resetDatabase, services } from './harness.ts';

let world: Awaited<ReturnType<typeof resetDatabase>>;
beforeEach(async () => {
  world = await resetDatabase();
});
afterAll(() => prisma.$disconnect());

const LOGIN = 'mutation ($email: String!, $password: String!) { login(email: $email, password: $password) { token user { name role } } }';
const PRODUCTS = 'query ($first: Int!, $after: String) { products(first: $first, after: $after) { nodes { name } pageInfo { hasNextPage endCursor } } }';
const ORDERS = '{ orders { nodes { id totalCents } } }';
const CREATE = `mutation ($input: CreateOrderInput!) {
  createOrder(input: $input) {
    __typename
    ... on OrderPlaced { order { status placedAt totalCents items { product { stock } } } }
    ... on OrderConflict { issues { reason product { stock } } }
  }
}`;

test('inicia sesión y el token identifica al usuario', async () => {
  const { data } = await execute(null, LOGIN, { email: 'ANA@test.mx', password: 'demo1234' });
  const { token, user } = (data as { login: { token: string; user: unknown } }).login;
  expect(user).toEqual({ name: 'Ana', role: 'SELLER' });
  expect(await services.auth.authenticate(`Bearer ${token}`)).toMatchObject({ id: world.ana.id });
  expect(await services.auth.authenticate(`Bearer ${token}x`)).toBeNull();
});

test('credenciales incorrectas dan el mismo error exista o no la cuenta', async () => {
  const wrong = await execute(null, LOGIN, { email: 'ana@test.mx', password: 'mala' });
  const unknown = await execute(null, LOGIN, { email: 'nadie@test.mx', password: 'mala' });
  expect(wrong.errors?.[0]).toMatchObject({ extensions: { code: 'UNAUTHENTICATED' } });
  expect(unknown.errors?.[0]?.message).toBe(wrong.errors?.[0]?.message);
});

test.each([PRODUCTS.replace('$first: Int!, $after: String', '$first: Int = 5, $after: String'), ORDERS, '{ customers { id } }', '{ me { id } }'])(
  'exige sesión: %s',
  async (query) => {
    const { errors } = await execute(null, query);
    expect(errors?.[0]?.extensions?.code).toBe('UNAUTHENTICATED');
  },
);

test('recorre el catálogo por páginas sin repetir ni omitir productos', async () => {
  for (const name of ['E', 'B', 'D', 'A', 'C']) await world.createProduct(name, 1);
  const seen: string[] = [];
  let after: string | null = null;
  do {
    const { data } = await execute(world.ana, PRODUCTS, { first: 2, after });
    const { products } = data as {
      products: { nodes: Array<{ name: string }>; pageInfo: { hasNextPage: boolean; endCursor: string } };
    };
    seen.push(...products.nodes.map((n) => n.name));
    after = products.pageInfo.hasNextPage ? products.pageInfo.endCursor : null;
  } while (after);
  expect(seen).toEqual(['A', 'B', 'C', 'D', 'E']);
});

test('crea el pedido y devuelve el stock ya actualizado', async () => {
  const product = await world.createProduct('Café', 10);
  const input = orderInput(world.customer.id, [{ product, quantity: 3 }]);
  const { data, errors } = await execute(world.ana, CREATE, {
    input: { ...input, placedAt: input.placedAt.toISOString() },
  });
  expect(errors).toBeUndefined();
  expect(data).toMatchObject({
    createOrder: {
      __typename: 'OrderPlaced',
      order: { status: 'PENDING', placedAt: '2026-01-15T10:00:00.000Z', totalCents: 3480, items: [{ product: { stock: 7 } }] },
    },
  });
});

test('cada vendedor ve solo sus pedidos y el administrador ve todos', async () => {
  const product = await world.createProduct('Café', 10);
  for (const user of [world.ana, world.luis]) {
    await services.orders.place(user, orderInput(world.customer.id, [{ product, quantity: 1 }]));
  }
  const count = async (user: typeof world.ana) =>
    ((await execute(user, ORDERS)).data as { orders: { nodes: unknown[] } }).orders.nodes.length;
  expect([await count(world.ana), await count(world.luis), await count(world.admin)]).toEqual([1, 1, 2]);
});

test('un error inesperado no filtra detalles internos', async () => {
  const { errors } = await execute(
    { ...world.ana, id: 'no-es-un-uuid' },
    ORDERS,
  );
  expect(errors?.[0]?.message).toBe('Error interno del servidor');
});
