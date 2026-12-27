import type { PushService } from './push-service';

/** La vista previa web no recibe notificaciones push. */
export const devicePush: PushService = {
  getPermission: async () => 'unavailable',
  requestPermission: async () => 'unavailable',
  getToken: () => Promise.reject(new Error('Las notificaciones push no están disponibles en el navegador')),
  watch: () => () => {},
};
