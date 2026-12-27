import { useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import type { OrderStatus } from '@/graphql/generated/graphql';
import { useServices } from '@/state/app-provider';
import { useStore } from '@/state/store';
import { useSentOrders } from '@/state/use-sales';
import { Button } from '@/ui/button';
import { NotificationsCard } from '@/ui/notifications-card';
import { OutboxCard } from '@/ui/outbox-card';
import { OrderSummary, RecordCard } from '@/ui/record-card';
import { colors, radius, space } from '@/ui/theme';

const STATUS_BADGES = {
  PENDING: { label: 'Por aprobar', tone: 'neutral' },
  APPROVED: { label: 'Aprobado', tone: 'success' },
  REJECTED: { label: 'Rechazado', tone: 'danger' },
} as const satisfies Record<OrderStatus, unknown>;

export default function OrdersScreen() {
  const { outbox, sync } = useServices();
  const unsent = useStore(outbox);
  const { phase, online } = useStore(sync);
  const sent = useSentOrders();

  return (
    <ScrollView
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={online && phase === 'syncing'} onRefresh={() => sync.request()} />}
    >
      <NotificationsCard />
      {unsent.length > 0 && (
        <>
          <Text style={styles.heading} accessibilityRole="header">En este teléfono</Text>
          {unsent.map((entry) => (
            <OutboxCard key={entry.id} entry={entry} />
          ))}
        </>
      )}
      <Text style={styles.heading} accessibilityRole="header">Recibidos por el servidor</Text>
      {sent.length === 0 && <Text style={styles.empty}>Aquí aparecerán los pedidos que ya se enviaron.</Text>}
      {sent.map((order) => (
        <RecordCard
          key={order.id}
          title={order.customer.name}
          subtitle={`Folio ${order.number}`}
          date={order.placedAt}
          badge={STATUS_BADGES[order.status]}
        >
          <OrderSummary
            items={order.items.map(({ quantity, product }) => ({ quantity, name: product.name }))}
            totalCents={order.totalCents}
          />
        </RecordCard>
      ))}
      <AccountCard unsentCount={unsent.length} />
    </ScrollView>
  );
}

function AccountCard({ unsentCount }: { unsentCount: number }) {
  const { session, signOut } = useServices();
  const user = useStore(session)?.user;
  const [confirming, setConfirming] = useState(false);

  return (
    <View style={styles.account}>
      <Text style={styles.accountText}>Sesión de {user?.name}</Text>
      {confirming ? (
        <>
          <Text style={styles.accountText}>
            {unsentCount === 1 ? 'Hay 1 cambio' : `Hay ${unsentCount} cambios`} sin enviar. Se conservarán en este teléfono
            hasta que vuelvas a entrar.
          </Text>
          <Button label="Seguir en mi sesión" variant="secondary" onPress={() => setConfirming(false)} />
          <Button label="Cerrar sesión" variant="danger" onPress={() => void signOut()} />
        </>
      ) : (
        <Button
          label="Cerrar sesión"
          variant="secondary"
          onPress={() => (unsentCount > 0 ? setConfirming(true) : void signOut())}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  content: { padding: space.lg, gap: space.md },
  heading: { fontSize: 18, fontWeight: '700', color: colors.text, marginTop: space.sm },
  empty: { fontSize: 15, color: colors.textMuted },
  account: { marginTop: space.xl, padding: space.lg, gap: space.md, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border },
  accountText: { fontSize: 15, lineHeight: 21, color: colors.textMuted },
});
