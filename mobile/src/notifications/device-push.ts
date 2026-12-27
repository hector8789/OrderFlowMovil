import Constants, { ExecutionEnvironment } from 'expo-constants';
import { Platform } from 'react-native';
import { colors } from '@/ui/theme';
import type { PushPermission, PushService } from './push-service';

type NotificationsModule = typeof import('expo-notifications');

const projectId = Constants.expoConfig?.extra?.eas?.projectId as string | undefined;
const inExpoGo = Constants.executionEnvironment === ExecutionEnvironment.StoreClient;

/**
 * Se carga bajo demanda porque en Expo Go para Android el módulo falla al usarse.
 * `projectId` lo escribe `eas init` en app.json.
 */
function load(): NotificationsModule | null {
  if (!projectId || (Platform.OS === 'android' && inExpoGo)) return null;
  return require('expo-notifications') as NotificationsModule;
}

function toPermission({ granted, canAskAgain }: { granted: boolean; canAskAgain: boolean }): PushPermission {
  if (granted) return 'granted';
  return canAskAgain ? 'undecided' : 'denied';
}

export const devicePush: PushService = {
  async getPermission() {
    const notifications = load();
    return notifications ? toPermission(await notifications.getPermissionsAsync()) : 'unavailable';
  },

  async requestPermission() {
    const notifications = load();
    if (!notifications) return 'unavailable';
    // Android solo muestra la pregunta si ya existe un canal.
    await createChannel(notifications);
    return toPermission(await notifications.requestPermissionsAsync());
  },

  async getToken() {
    const notifications = load();
    if (!notifications || !projectId) throw new Error('Las notificaciones push no están disponibles');
    await createChannel(notifications);
    return (await notifications.getExpoPushTokenAsync({ projectId })).data;
  },

  watch({ onReceive, onOpen }) {
    const notifications = load();
    if (!notifications) return () => {};

    // También se muestran con la app abierta.
    notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: false,
        shouldSetBadge: false,
      }),
    });

    const open = (data: Record<string, unknown> | undefined) => {
      if (typeof data?.path === 'string') onOpen(data.path);
      notifications.clearLastNotificationResponse();
    };
    // El toque que abrió la app ocurrió antes de que hubiera quien lo escuchara.
    const initial = notifications.getLastNotificationResponse();
    if (initial) open(initial.notification.request.content.data);

    const received = notifications.addNotificationReceivedListener(onReceive);
    const opened = notifications.addNotificationResponseReceivedListener((response) =>
      open(response.notification.request.content.data),
    );
    return () => {
      received.remove();
      opened.remove();
    };
  },
};

async function createChannel(notifications: NotificationsModule): Promise<void> {
  if (Platform.OS !== 'android') return;
  await notifications.setNotificationChannelAsync('default', {
    name: 'Pedidos e inventario',
    importance: notifications.AndroidImportance.HIGH,
    lightColor: colors.primary,
  });
}
