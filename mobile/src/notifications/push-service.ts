/**
 * - unavailable: este entorno no recibe push (navegador, Expo Go en Android o proyecto sin EAS).
 * - undecided: aún no se ha pedido permiso.
 */
export type PushPermission = 'unavailable' | 'undecided' | 'denied' | 'granted';

/** Lo que la app necesita del sistema de notificaciones del teléfono. */
export interface PushService {
  getPermission(): Promise<PushPermission>;
  requestPermission(): Promise<PushPermission>;
  /** Solo con permiso concedido. */
  getToken(): Promise<string>;
  watch(handlers: { onReceive: () => void; onOpen: (path: string) => void }): () => void;
}
