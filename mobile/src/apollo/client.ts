import { ApolloClient, HttpLink } from '@apollo/client';
import { PersistentCache } from './persistent-cache';

const REQUEST_TIMEOUT_MS = 15_000;

/** Con señal débil `fetch` puede quedarse colgado: a los 15 s se da por perdido y se reintenta. */
const fetchWithTimeout: typeof fetch = async (input, init) => {
  const controller = new AbortController();
  const abort = () => controller.abort();
  const timer = setTimeout(abort, REQUEST_TIMEOUT_MS);
  if (init?.signal?.aborted) abort();
  init?.signal?.addEventListener('abort', abort);
  try {
    return await fetch(input, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
    init?.signal?.removeEventListener('abort', abort);
  }
};

export function createCache(): PersistentCache {
  return new PersistentCache({
    possibleTypes: {
      CreateOrderResult: ['OrderPlaced', 'OrderConflict'],
      RecordStockMovementResult: ['StockMovementRecorded', 'StockMovementConflict'],
    },
    typePolicies: {
      Query: {
        fields: {
          // La sincronización escribe cada lista completa, no página por página.
          products: { keyArgs: false, merge: false },
          orders: { keyArgs: false, merge: false },
          customers: { merge: false },
          ordersToReview: { keyArgs: false, merge: false },
        },
      },
    },
  });
}

export function createApolloClient(cache: PersistentCache, getUrl: () => string): ApolloClient {
  return new ApolloClient({ cache, link: new HttpLink({ uri: getUrl, fetch: fetchWithTimeout }) });
}
