import type { SalesApi } from '@/apollo/sales-api';
import type { Session } from '@/session/session';
import { createStore } from '@/state/store';
import type { PushPermission, PushService } from './push-service';

/** Rutas que puede abrir un aviso. El contenido viene de fuera, así que no se navega a cualquier parte. */
const ALLOWED_PATH = /^\/(orders|inventory\/[\w-]+)$/;

/** Mantiene al servidor al tanto de qué teléfono usa cada persona. */
export class PushRegistration {
  readonly permission = createStore<PushPermission>('unavailable');
  /** Pantalla pendiente de abrir por el toque en un aviso. */
  readonly openedPath = createStore<string | null>(null);
  private registered: { userId: string; token: string } | null = null;

  constructor(
    private readonly service: PushService,
    private readonly api: Pick<SalesApi, 'registerPushDevice' | 'unregisterPushDevice'>,
  ) {}

  async refreshPermission(): Promise<void> {
    this.permission.set(await this.service.getPermission());
  }

  async requestPermission(): Promise<void> {
    this.permission.set(await this.service.requestPermission());
  }

  /** Se llama en cada sincronización; solo usa la red si algo cambió. Nunca hace fallar la sincronización. */
  async register(session: Session, signal: AbortSignal): Promise<void> {
    if (this.permission.get() !== 'granted') return;
    try {
      const token = await this.service.getToken();
      const userId = session.user.id;
      if (signal.aborted || (this.registered?.token === token && this.registered.userId === userId)) return;
      await this.api.registerPushDevice(session, token, signal);
      this.registered = { userId, token };
    } catch (error) {
      if (!signal.aborted) console.warn('No se pudo registrar el teléfono para recibir avisos', error);
    }
  }

  /**
   * Al cerrar sesión. Sin red el servidor no se entera, pero el token se
   * reasigna en cuanto otra persona entra en este teléfono.
   */
  async unregister(session: Session): Promise<void> {
    const { registered } = this;
    this.registered = null;
    if (!registered) return;
    try {
      await this.api.unregisterPushDevice(session, registered.token);
    } catch (error) {
      console.warn('No se pudo dar de baja el teléfono', error);
    }
  }

  watch(onReceive: () => void): () => void {
    return this.service.watch({
      onReceive,
      onOpen: (path) => {
        if (ALLOWED_PATH.test(path)) this.openedPath.set(path);
        onReceive();
      },
    });
  }
}
