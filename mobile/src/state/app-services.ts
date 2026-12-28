import type { ApolloClient } from '@apollo/client';
import { CATALOG_PAGE, type SalesApi } from '@/apollo/sales-api';
import type { PersistentCache } from '@/apollo/persistent-cache';
import { acceptServerTerms, type OrderDraft } from '@/domain/order-draft';
import { acceptCurrentStock, type MovementDraft } from '@/domain/stock-movement';
import type { Session, SessionStorage } from '@/session/session';
import { ProductsQuery } from '@/graphql/operations';
import { PushRegistration } from '@/notifications/push-registration';
import type { PushService } from '@/notifications/push-service';
import type { KvStore } from '@/storage/kv-store';
import { OutboxStore, type MovementEntry, type OrderEntry, type OutboxEntry } from '@/storage/outbox-store';
import { prepareDatabase, type SqlDatabase } from '@/storage/sql-database';
import { SyncCoordinator } from '@/sync/sync-coordinator';
import { drainOutbox } from '@/sync/sync-engine';
import { CartStore } from './cart-store';
import { createServerAddress } from './server-address';
import { createStore } from './store';

interface Dependencies {
  db: SqlDatabase;
  kv: KvStore;
  cache: PersistentCache;
  client: ApolloClient;
  api: SalesApi;
  sessionStorage: SessionStorage;
  pushService: PushService;
  prefetchImages: (urls: string[]) => Promise<void>;
  newId: () => string;
}

function cachedImageUrls(client: ApolloClient): string[] {
  const catalog = client.readQuery({ query: ProductsQuery, variables: CATALOG_PAGE });
  return (catalog?.products.nodes ?? []).flatMap(({ imageUrl }) => (imageUrl ? [imageUrl] : []));
}

/** Une las piezas y expone las acciones de la interfaz. No importa nada de React Native. */
export async function createAppServices({ db, kv, cache, client, api, sessionStorage, pushService, prefetchImages, newId }: Dependencies) {
  await prepareDatabase(db);
  await cache.restoreFrom(kv);
  const server = await createServerAddress(kv);

  const session = createStore<Session | null>(null);
  const outbox = new OutboxStore(db);
  const cart = new CartStore(kv, newId);
  const sync = new SyncCoordinator();
  const push = new PushRegistration(pushService, api);
  await push.refreshPermission();

  async function openSession(next: Session): Promise<void> {
    await outbox.openFor(next.user.id);
    await cart.openFor(next.user.id);
    // La app se cerró entre guardar el pedido y vaciar el carrito.
    if (outbox.get().some(({ id }) => id === cart.get().draftId)) await cart.clear();
    session.set(next);
    sync.start({
      drain: (signal) => drainOutbox(outbox, (operation, s) => api.send(next, operation, s), signal),
      async refresh(signal) {
        const result = await api.refresh(next, signal);
        if (result === 'done') {
          await push.register(next, signal);
          // Sin esperar: las fotos no deben retrasar el envío de pedidos.
          prefetchImages(cachedImageUrls(client)).catch((error: unknown) => {
            console.warn('No se pudieron guardar las fotos', error);
          });
        }
        return result;
      },
    });
  }

  const saved = await sessionStorage.load();
  if (saved) await openSession(saved);

  return {
    client,
    server,
    session,
    outbox,
    cart,
    sync,
    push,

    async signIn(email: string, password: string): Promise<void> {
      const next = await api.login(email, password);
      await sessionStorage.save(next);
      await openSession(next);
    },

    /** Lo que falta enviar se queda en SQLite hasta que su dueño vuelva a entrar. */
    async signOut(): Promise<void> {
      sync.stop();
      const current = session.get();
      // Sin esperar: cerrar sesión debe funcionar también sin red.
      if (current) void push.unregister(current);
      await sessionStorage.clear();
      session.set(null);
      await outbox.openFor(null);
      await cart.openFor(null);
      await client.clearStore();
      await cache.flush();
    },

    async enableNotifications(): Promise<void> {
      await push.requestPermission();
      sync.request();
    },

    /**
     * Con o sin red el camino es el mismo: primero se guarda en el teléfono y
     * luego se intenta enviar. Cuando esto termina, el pedido ya no se pierde.
     */
    async placeOrder(draft: OrderDraft): Promise<void> {
      await outbox.add({ kind: 'createOrder', payload: draft });
      await cart.clear();
      sync.request();
    },

    async recordMovement(draft: Omit<MovementDraft, 'id'>): Promise<void> {
      await outbox.add({ kind: 'recordMovement', payload: { ...draft, id: newId() } });
      sync.request();
    },

    async acceptOrderChanges(entry: OrderEntry): Promise<void> {
      const adjusted = acceptServerTerms(entry.payload, entry.conflict ?? []);
      if (adjusted.items.length === 0) throw new Error('No queda ningún producto disponible en este pedido');
      await outbox.requeue({ kind: 'createOrder', payload: adjusted });
      sync.request();
    },

    async acceptMovementChanges(entry: MovementEntry): Promise<void> {
      const adjusted = entry.conflict && acceptCurrentStock(entry.payload, entry.conflict);
      if (!adjusted) throw new Error('Ya no hay piezas que dar de baja');
      await outbox.requeue({ kind: 'recordMovement', payload: adjusted });
      sync.request();
    },

    async retry(entry: OutboxEntry): Promise<void> {
      await outbox.requeue(entry);
      sync.request();
    },

    discard: (entry: OutboxEntry) => outbox.remove(entry.id),
  };
}

export type AppServices = Awaited<ReturnType<typeof createAppServices>>;
