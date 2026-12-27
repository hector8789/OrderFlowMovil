import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useServices } from '@/state/app-provider';
import { useStore } from '@/state/store';
import { colors, space, TOUCH_SIZE } from './theme';

const countOrders = (count: number) => (count === 1 ? '1 pedido' : `${count} pedidos`);

/** Solo aparece cuando hay algo que el vendedor debe saber. */
export function SyncBanner() {
  const { sync, outbox, signOut } = useServices();
  const { online, phase } = useStore(sync);
  const pending = useStore(outbox).filter(({ status }) => status === 'pending').length;

  if (phase === 'sessionExpired') {
    return (
      <Banner
        tone="danger"
        text={pending > 0 ? `Tu sesión expiró. Entra de nuevo para enviar ${countOrders(pending)}.` : 'Tu sesión expiró.'}
        action={{ label: 'Entrar', onPress: () => void signOut() }}
      />
    );
  }
  if (!online) {
    return (
      <Banner
        tone="warning"
        text={pending > 0 ? `Sin conexión. ${countOrders(pending)} por enviar.` : 'Sin conexión. Puedes seguir tomando pedidos.'}
      />
    );
  }
  if (phase === 'waitingRetry') {
    return (
      <Banner
        tone="warning"
        text="No se pudo contactar al servidor. Se reintentará solo."
        action={{ label: 'Reintentar', onPress: () => sync.request() }}
      />
    );
  }
  if (phase === 'syncing' && pending > 0) return <Banner tone="info" text={`Enviando ${countOrders(pending)}`} />;
  return null;
}

interface BannerProps {
  tone: 'info' | 'warning' | 'danger';
  text: string;
  action?: { label: string; onPress: () => void };
}

const tones = {
  info: { color: colors.primary, backgroundColor: colors.primarySoft },
  warning: { color: colors.warning, backgroundColor: colors.warningSoft },
  danger: { color: colors.danger, backgroundColor: colors.dangerSoft },
};

function Banner({ tone, text, action }: BannerProps) {
  const { color, backgroundColor } = tones[tone];
  return (
    <View style={[styles.banner, { backgroundColor }]} accessibilityLiveRegion="polite">
      <Text style={[styles.text, { color }]}>{text}</Text>
      {action && (
        <Pressable accessibilityRole="button" onPress={action.onPress} style={styles.action}>
          <Text style={[styles.actionLabel, { color }]}>{action.label}</Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  banner: { flexDirection: 'row', alignItems: 'center', minHeight: TOUCH_SIZE, paddingHorizontal: space.lg },
  text: { flex: 1, fontSize: 15, lineHeight: 20, paddingVertical: space.sm },
  action: { minHeight: TOUCH_SIZE, justifyContent: 'center', paddingLeft: space.lg },
  actionLabel: { fontSize: 15, fontWeight: '700', textDecorationLine: 'underline' },
});
