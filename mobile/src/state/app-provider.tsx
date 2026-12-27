import { ApolloProvider } from '@apollo/client/react';
import { randomUUID } from 'expo-crypto';
import * as Network from 'expo-network';
import { openDatabaseAsync } from 'expo-sqlite';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';
import { getApiUrl } from '@/apollo/api-url';
import { createApolloClient, createCache } from '@/apollo/client';
import type { PersistentCache } from '@/apollo/persistent-cache';
import { createSalesApi } from '@/apollo/sales-api';
import { prefetchProductImages } from '@/media/product-images';
import { devicePush } from '@/notifications/device-push';
import { sessionStorage } from '@/session/session-storage';
import { createKvStore } from '@/storage/kv-store';
import type { SqlDatabase } from '@/storage/sql-database';
import { FullScreenMessage } from '@/ui/full-screen-message';
import { createAppServices, type AppServices } from './app-services';

const ServicesContext = createContext<AppServices | null>(null);

export function useServices(): AppServices {
  const services = useContext(ServicesContext);
  if (!services) throw new Error('useServices requiere <AppProvider>');
  return services;
}

async function bootstrap(): Promise<{ services: AppServices; cache: PersistentCache }> {
  const db: SqlDatabase = await openDatabaseAsync('orderflow.db');
  const cache = createCache();
  const client = createApolloClient(cache, getApiUrl());
  const services = await createAppServices({
    db,
    kv: createKvStore(db),
    cache,
    client,
    api: createSalesApi(client),
    sessionStorage,
    pushService: devicePush,
    prefetchImages: prefetchProductImages,
    newId: randomUUID,
  });
  return { services, cache };
}

/** Conecta los eventos del teléfono con la sincronización. */
function watchDevice({ sync, push }: AppServices, cache: PersistentCache): () => void {
  // Solo importa si hay red: un servidor en la red local funciona aunque no haya internet.
  const apply = ({ isConnected }: Network.NetworkState) => sync.setOnline(isConnected !== false);
  void Network.getNetworkStateAsync().then(apply);
  const network = Network.addNetworkStateListener(apply);
  const appState = AppState.addEventListener('change', (state) => {
    if (state === 'active') {
      void Network.getNetworkStateAsync().then(apply);
      // Pudo cambiar el permiso en los ajustes del teléfono.
      void push.refreshPermission().then(() => sync.request());
    } else {
      void cache.flush();
    }
  });
  const stopNotifications = push.watch(() => sync.request());
  return () => {
    stopNotifications();
    network.remove();
    appState.remove();
  };
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [services, setServices] = useState<AppServices | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let disposed = false;
    let stopWatching: (() => void) | undefined;
    bootstrap().then(
      (ready) => {
        if (disposed) {
          ready.services.sync.stop();
          return;
        }
        stopWatching = watchDevice(ready.services, ready.cache);
        setServices(ready.services);
      },
      (error: unknown) => {
        console.error('No se pudo iniciar la app', error);
        setFailed(true);
      },
    );
    return () => {
      disposed = true;
      stopWatching?.();
    };
  }, []);

  if (failed) return <FullScreenMessage text="No se pudo abrir la base de datos del teléfono. Cierra la app y vuelve a abrirla." />;
  if (!services) return <FullScreenMessage loading text="Abriendo OrderFlow" />;
  return (
    <ServicesContext value={services}>
      <ApolloProvider client={services.client}>{children}</ApolloProvider>
    </ServicesContext>
  );
}
