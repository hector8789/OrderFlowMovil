import { ApolloClient, HttpLink } from '@apollo/client';
import { createCache } from '@/apollo/client';
import { CATALOG_PAGE, createSalesApi } from '@/apollo/sales-api';
import { ProductsQuery } from '@/graphql/operations';
import type { PushPermission, PushService } from '@/notifications/push-service';
import type { Session } from '@/session/session';
import { createKvStore } from '@/storage/kv-store';
import type { SqlDatabase } from '@/storage/sql-database';
import { draft, movement } from '@/testing/fixtures';
import { openTestDatabase } from '@/testing/node-sqlite';
import { createAppServices, type AppServices } from '../app-services';

interface FakeInput {
  id: string;
  items?: Array<{ quantity: number }>;
  quantity?: number;
  expectedStock?: number;
}

/**
 * Recorre el camino completo de la app (cola, Apollo y caché reales) contra un
 * servidor GraphQL simulado en `fetch`.
 */
class FakeServer {
  stock = 10;
  reachable = true;
  loseNextOrderResponse = false;
  readonly orders = new Map<string, number>();
  readonly tokens = new Set<string>();
  readonly devices = new Set<string>();

  fetch = async (_input: unknown, init?: RequestInit): Promise<Response> => {
    if (!this.reachable) throw new TypeError('Network request failed');
    const { operationName, variables } = JSON.parse(String(init?.body)) as {
      operationName: string;
      variables: { input: FakeInput; token: string };
    };
    this.tokens.add(new Headers(init?.headers).get('authorization') ?? '');
    const data = this.resolve(operationName, variables);
    if (operationName === 'CreateOrder' && this.loseNextOrderResponse) {
      this.loseNextOrderResponse = false;
      throw new TypeError('Network request failed');
    }
    return new Response(JSON.stringify({ data }), { headers: { 'content-type': 'application/json' } });
  };

  private product() {
    return {
      __typename: 'Product', id: 'coffee', sku: 'OF-1', barcode: '1', name: 'Café', priceCents: 1000, taxRateBps: 1600,
      stock: this.stock, lowStockThreshold: 10, imageUrl: '/images/coffee.webp', category: { __typename: 'Category', id: 'drinks', name: 'Bebidas' },
    };
  }

  private order(id: string, quantity: number) {
    return {
      __typename: 'Order', id, number: 1, status: 'PENDING', totalCents: 0, placedAt: '2026-01-15T10:00:00.000Z',
      createdAt: '2026-01-15T10:00:00.000Z', customer: { __typename: 'Customer', id: 'customer-1', name: 'Hotel Mirador' },
      items: [{ __typename: 'OrderItem', id: `${id}-1`, quantity, product: this.product() }],
    };
  }

  private resolve(operation: string, { input, token }: { input: FakeInput; token: string }) {
    const pageInfo = { __typename: 'PageInfo', hasNextPage: false, endCursor: null };
    switch (operation) {
      case 'Products':
        return { products: { __typename: 'ProductConnection', nodes: [this.product()], pageInfo } };
      case 'Customers':
        return { customers: [{ __typename: 'Customer', id: 'customer-1', name: 'Hotel Mirador', taxId: 'X' }] };
      case 'Orders':
        return {
          orders: { __typename: 'OrderConnection', nodes: [...this.orders].map(([id, q]) => this.order(id, q)), pageInfo },
        };
      case 'CreateOrder': {
        const quantity = input.items?.[0]?.quantity ?? 0;
        if (!this.orders.has(input.id)) {
          if (this.stock < quantity) {
            const issue = { __typename: 'OrderIssue', reason: 'INSUFFICIENT_STOCK', product: this.product() };
            return { createOrder: { __typename: 'OrderConflict', issues: [issue] } };
          }
          this.stock -= quantity;
          this.orders.set(input.id, quantity);
        }
        return { createOrder: { __typename: 'OrderPlaced', order: this.order(input.id, quantity) } };
      }
      case 'RecordStockMovement': {
        const conflict = input.expectedStock !== this.stock;
        if (!conflict) this.stock = input.quantity ?? 0;
        return {
          recordStockMovement: conflict
            ? { __typename: 'StockMovementConflict', reason: 'STOCK_CHANGED', product: this.product() }
            : { __typename: 'StockMovementRecorded', product: this.product() },
        };
      }
      case 'RegisterPushDevice':
        this.devices.add(token);
        return { registerPushDevice: true };
      case 'UnregisterPushDevice':
        this.devices.delete(token);
        return { unregisterPushDevice: true };
      default:
        throw new Error(`Operación no simulada: ${operation}`);
    }
  }
}

const session: Session = { token: 'token-ana', user: { id: 'ana', name: 'Ana', email: 'ana@test.mx', role: 'SELLER' } };

class FakePush implements PushService {
  permission: PushPermission = 'undecided';
  open: (path: string) => void = () => {};
  getPermission = async () => this.permission;
  requestPermission = async (): Promise<PushPermission> => (this.permission = 'granted');
  getToken = async () => 'ExponentPushToken[ana]';
  watch: PushService['watch'] = ({ onOpen }) => {
    this.open = onOpen;
    return () => {};
  };
}

async function startApp(db: SqlDatabase, server: FakeServer, pushService: PushService = new FakePush()) {
  const cache = createCache();
  const client = new ApolloClient({ cache, link: new HttpLink({ uri: 'http://test/', fetch: server.fetch as typeof fetch }) });
  let nextId = 0;
  const services = await createAppServices({
    db,
    kv: createKvStore(db),
    cache,
    client,
    api: createSalesApi(client),
    sessionStorage: { load: async () => session, save: async () => {}, clear: async () => {} },
    pushService,
    prefetchImages: async (urls) => void prefetched.push(...urls),
    newId: () => `draft-${++nextId}`,
  });
  return { services, cache };
}

async function settled({ sync }: AppServices): Promise<void> {
  // Un ciclo recién pedido puede tardar un turno en pasar a "syncing".
  do await new Promise((resolve) => setTimeout(resolve, 5));
  while (sync.get().phase === 'syncing');
}

const cachedStock = ({ client }: AppServices) =>
  client.readQuery({ query: ProductsQuery, variables: CATALOG_PAGE })?.products.nodes[0]?.stock;

let prefetched: string[] = [];
let server: FakeServer;
let db: SqlDatabase;
let app: Awaited<ReturnType<typeof startApp>>;

beforeEach(async () => {
  prefetched = [];
  server = new FakeServer();
  db = openTestDatabase();
  app = await startApp(db, server);
  await settled(app.services);
});
afterEach(async () => {
  app.services.sync.stop();
  await app.cache.flush();
});

test('pedido sin conexión: se guarda, sobrevive al reinicio y se envía al volver la red', async () => {
  app.services.sync.setOnline(false);
  await app.services.placeOrder(draft('a'));
  await app.cache.flush();
  expect(server.orders.size).toBe(0);
  app.services.sync.stop();

  server.reachable = false;
  app = await startApp(db, server);
  await settled(app.services);
  expect(app.services.outbox.get()).toHaveLength(1);
  expect(cachedStock(app.services)).toBe(10);

  server.reachable = true;
  app.services.sync.request();
  await settled(app.services);
  expect(app.services.outbox.get()).toEqual([]);
  expect(server.orders).toEqual(new Map([['a', 4]]));
  expect(cachedStock(app.services)).toBe(6);
  expect(server.tokens).toEqual(new Set(['Bearer token-ana']));
});

test('si se pierde la respuesta, reintentar no duplica el pedido', async () => {
  server.loseNextOrderResponse = true;
  await app.services.placeOrder(draft('a'));
  await settled(app.services);
  expect(server.orders.size).toBe(1);
  expect(app.services.outbox.get()).toHaveLength(1);

  app.services.sync.request();
  await settled(app.services);
  expect(app.services.outbox.get()).toEqual([]);
  expect(server.stock).toBe(6);
});

test('otro vendedor se llevó el stock: se resuelve aceptando lo disponible', async () => {
  app.services.sync.setOnline(false);
  await app.services.placeOrder(draft('a'));
  server.stock = 1;
  app.services.sync.setOnline(true);
  await settled(app.services);

  const [entry] = app.services.outbox.get();
  expect(entry).toMatchObject({ status: 'conflict', conflict: [{ availableQuantity: 1 }] });
  if (entry?.kind !== 'createOrder') throw new Error('Se esperaba un pedido');
  await app.services.acceptOrderChanges(entry);
  await settled(app.services);
  expect(app.services.outbox.get()).toEqual([]);
  expect(server.orders).toEqual(new Map([['a', 1]]));
  expect(server.stock).toBe(0);
});

test('un conteo sin conexión no borra lo que otro vendió: pide confirmar', async () => {
  app.services.sync.setOnline(false);
  const { id: _, ...count } = movement('COUNT', 9, 10);
  await app.services.recordMovement(count);
  server.stock = 6;
  app.services.sync.setOnline(true);
  await settled(app.services);

  const [entry] = app.services.outbox.get();
  expect(entry).toMatchObject({ status: 'conflict', conflict: { reason: 'STOCK_CHANGED', currentStock: 6 } });
  expect(server.stock).toBe(6);
  if (entry?.kind !== 'recordMovement') throw new Error('Se esperaba un movimiento');
  await app.services.acceptMovementChanges(entry);
  await settled(app.services);
  expect(app.services.outbox.get()).toEqual([]);
  expect(cachedStock(app.services)).toBe(9);
});

test('guarda las fotos del catálogo para verlas sin conexión', () => {
  expect(prefetched).toEqual(['/images/coffee.webp']);
});

describe('avisos push', () => {
  let phone: FakePush;
  beforeEach(async () => {
    app.services.sync.stop();
    await app.cache.flush();
    phone = new FakePush();
    app = await startApp(openTestDatabase(), server, phone);
    await settled(app.services);
  });

  test('registra el teléfono solo después del permiso y lo da de baja al cerrar sesión', async () => {
    expect(server.devices.size).toBe(0);
    await app.services.enableNotifications();
    await settled(app.services);
    expect([...server.devices]).toEqual(['ExponentPushToken[ana]']);

    await app.services.signOut();
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(server.devices.size).toBe(0);
  });

  test('si el teléfono no puede obtener su token, la sincronización sigue funcionando', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    phone.getToken = () => Promise.reject(new Error('sin servicio'));
    await app.services.enableNotifications();
    await settled(app.services);
    expect(app.services.sync.get().phase).toBe('idle');
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });

  test('solo abre rutas conocidas', () => {
    app.services.push.watch(() => {});
    phone.open('https://ejemplo.com');
    phone.open('/login');
    expect(app.services.push.openedPath.get()).toBeNull();
    phone.open('/inventory/0b5d4e');
    expect(app.services.push.openedPath.get()).toBe('/inventory/0b5d4e');
  });
});
