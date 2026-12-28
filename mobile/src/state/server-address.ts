import { getApiUrl, setApiUrl } from '@/apollo/api-url';
import { parseServerUrl } from '@/domain/server-url';
import type { KvStore } from '@/storage/kv-store';
import { createStore } from './store';

const KEY = 'server-url';
const CHECK_TIMEOUT_MS = 8_000;

async function isOrderFlowServer(url: string): Promise<boolean> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), CHECK_TIMEOUT_MS);
  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ query: '{ __typename }' }),
      signal: controller.signal,
    });
    const body = (await response.json()) as { data?: { __typename?: string } } | null;
    return body?.data?.__typename === 'Query';
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

/** Dirección del servidor elegida en este teléfono. Se cambia antes de iniciar sesión. */
export async function createServerAddress(kv: KvStore) {
  setApiUrl(await kv.get<string>(KEY));
  const address = createStore(getApiUrl());
  return {
    get: address.get,
    subscribe: address.subscribe,

    /** Solo se guarda si contesta, para no dejar la app apuntando a una dirección equivocada. */
    async change(input: string): Promise<void> {
      const url = parseServerUrl(input);
      if (!url) throw new Error('Escribe una dirección como 192.168.1.20.');
      if (!(await isOrderFlowServer(url))) {
        throw new Error(`No hay respuesta en ${url}. Revisa que el servidor esté encendido y en la misma red Wi-Fi.`);
      }
      await kv.set(KEY, url);
      setApiUrl(url);
      address.set(url);
    },
  };
}

export type ServerAddress = Awaited<ReturnType<typeof createServerAddress>>;
