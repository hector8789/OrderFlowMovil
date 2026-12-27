import { InMemoryCache, type NormalizedCacheObject } from '@apollo/client';
import type { KvStore } from '@/storage/kv-store';

// Sube la versión cuando cambie la forma de los datos: la caché anterior se ignora.
const CACHE_KEY = 'apollo-cache:v3';
const SAVE_DELAY_MS = 500;

/**
 * InMemoryCache que se guarda en SQLite. Sustituye a apollo3-cache-persist, que
 * solo admite Apollo Client 3.
 */
export class PersistentCache extends InMemoryCache {
  private timer: ReturnType<typeof setTimeout> | null = null;
  private kv: KvStore | null = null;

  async restoreFrom(kv: KvStore): Promise<void> {
    const saved = await kv.get<NormalizedCacheObject>(CACHE_KEY);
    if (saved) this.restore(saved);
    this.kv = kv;
  }

  /** Escribe ya, sin esperar. Se usa al pasar la app a segundo plano. */
  async flush(): Promise<void> {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    await this.kv?.set(CACHE_KEY, this.extract());
  }

  /** Apollo lo llama después de cada escritura, sea de una consulta o una mutación. */
  protected override broadcastWatches(...args: Parameters<InMemoryCache['broadcastWatches']>): void {
    super.broadcastWatches(...args);
    if (!this.kv || this.timer) return;
    this.timer = setTimeout(() => {
      this.flush().catch((error: unknown) => console.warn('No se pudo guardar la caché', error));
    }, SAVE_DELAY_MS);
  }
}
