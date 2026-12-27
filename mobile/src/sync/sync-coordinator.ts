import { createStore, type ReadableStore } from '@/state/store';
import type { DrainResult } from './sync-engine';

export interface SyncState {
  online: boolean;
  phase: 'idle' | 'syncing' | 'waitingRetry' | 'sessionExpired';
}

export interface SyncTasks {
  /** Envía la cola de operaciones. */
  drain(signal: AbortSignal): Promise<DrainResult>;
  /** Descarga catálogo, clientes y pedidos. */
  refresh(signal: AbortSignal): Promise<DrainResult>;
}

const BASE_DELAY_MS = 2_000;
const MAX_DELAY_MS = 5 * 60_000;

/** Espera exponencial con variación, para que los teléfonos no reintenten todos a la vez. */
export function retryDelay(failures: number, random: () => number = Math.random): number {
  const delay = Math.min(MAX_DELAY_MS, BASE_DELAY_MS * 2 ** (failures - 1));
  return Math.round(delay * (0.5 + random() * 0.5));
}

/**
 * Única puerta de salida a la red. Ejecuta un ciclo a la vez, siempre primero
 * enviar y luego descargar: así una respuesta vieja del catálogo no pisa el
 * stock que devolvió una operación recién enviada.
 */
export class SyncCoordinator implements ReadableStore<SyncState> {
  private readonly state = createStore<SyncState>({ online: true, phase: 'idle' });
  private session: { tasks: SyncTasks; abort: AbortController } | null = null;
  private running = false;
  private requested = false;
  private failures = 0;
  private timer: ReturnType<typeof setTimeout> | null = null;

  get = () => this.state.get();
  subscribe = (listener: () => void) => this.state.subscribe(listener);

  start(tasks: SyncTasks): void {
    this.stop();
    this.session = { tasks, abort: new AbortController() };
    this.setPhase('idle');
    this.request();
  }

  stop(): void {
    this.session?.abort.abort();
    this.session = null;
    this.failures = 0;
    this.clearTimer();
    this.setPhase('idle');
  }

  setOnline(online: boolean): void {
    if (online === this.get().online) return;
    this.state.set({ ...this.get(), online });
    this.failures = 0;
    if (online) this.request();
    else this.clearTimer();
  }

  /** Pide un ciclo. Si hay uno en curso, se repite al terminar para no perder cambios nuevos. */
  request(): void {
    this.requested = true;
    if (!this.running) void this.run();
  }

  private async run(): Promise<void> {
    this.running = true;
    try {
      while (this.requested && this.session && this.get().online) {
        this.requested = false;
        this.clearTimer();
        await this.runCycle(this.session);
      }
    } finally {
      this.running = false;
    }
  }

  private async runCycle(session: { tasks: SyncTasks; abort: AbortController }): Promise<void> {
    const { signal } = session.abort;
    this.setPhase('syncing');
    let result: DrainResult;
    try {
      result = await session.tasks.drain(signal);
      if (result === 'done') result = await session.tasks.refresh(signal);
    } catch (error) {
      console.error('Falló el ciclo de sincronización', error);
      result = 'retryLater';
    }
    // La sesión pudo cambiar mientras esperábamos; su estado ya no nos toca.
    if (session !== this.session) return;

    switch (result) {
      case 'done':
        this.failures = 0;
        this.setPhase('idle');
        break;
      case 'unauthenticated':
        this.setPhase('sessionExpired');
        break;
      case 'retryLater':
        this.failures += 1;
        this.setPhase('waitingRetry');
        if (this.get().online) this.timer = setTimeout(() => this.request(), retryDelay(this.failures));
        break;
      case 'aborted':
        break;
    }
  }

  private setPhase(phase: SyncState['phase']): void {
    if (phase !== this.get().phase) this.state.set({ ...this.get(), phase });
  }

  private clearTimer(): void {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
  }
}
