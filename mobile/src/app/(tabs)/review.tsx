import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { classifyError } from '@/apollo/sales-api';
import type { OrdersToReviewQuery, ReviewDecision } from '@/graphql/generated/graphql';
import { useServices } from '@/state/app-provider';
import { useOrdersToReview, useReviewOrder } from '@/state/use-admin';
import { Button } from '@/ui/button';
import { FullScreenMessage } from '@/ui/full-screen-message';
import { OrderSummary, RecordCard } from '@/ui/record-card';
import { colors, space } from '@/ui/theme';

type OrderToReview = OrdersToReviewQuery['ordersToReview']['nodes'][number];

export default function ReviewScreen() {
  const { data, loading, error, online, refetch } = useOrdersToReview();

  useFocusEffect(
    useCallback(() => {
      if (online) void refetch().catch(() => {});
    }, [online, refetch]),
  );

  if (!online) return <FullScreenMessage text="Necesitas conexión para revisar pedidos." />;
  if (!data) {
    return error ? (
      <FullScreenMessage text="No se pudieron cargar los pedidos. Se reintentará solo." />
    ) : (
      <FullScreenMessage loading text="Cargando pedidos" />
    );
  }

  const { nodes, pageInfo } = data.ordersToReview;
  return (
    <ScrollView
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={() => void refetch().catch(() => {})} />}
    >
      <Text style={styles.heading} accessibilityRole="header">Pedidos por aprobar</Text>
      {nodes.length === 0 && <Text style={styles.muted}>No hay pedidos pendientes.</Text>}
      {nodes.map((order) => (
        <ReviewCard key={order.id} order={order} onReviewed={() => void refetch().catch(() => {})} />
      ))}
      {pageInfo.hasNextPage && <Text style={styles.muted}>Hay más pedidos. Aparecerán al revisar estos.</Text>}
    </ScrollView>
  );
}

function ReviewCard({ order, onReviewed }: { order: OrderToReview; onReviewed: () => void }) {
  const { sync } = useServices();
  const [reviewOrder] = useReviewOrder();
  const [submitting, setSubmitting] = useState<ReviewDecision | null>(null);
  const [confirmingReject, setConfirmingReject] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(decision: ReviewDecision) {
    setSubmitting(decision);
    setError(null);
    try {
      await reviewOrder({ variables: { id: order.id, decision } });
      // Trae el estado del pedido y, si se rechazó, las piezas devueltas.
      sync.request();
      onReviewed();
    } catch (cause) {
      const failure = classifyError(cause);
      setError('message' in failure ? failure.message : 'Tu sesión expiró. Entra de nuevo.');
      setSubmitting(null);
      // Otra persona pudo revisarlo antes.
      if (failure.kind === 'rejected') onReviewed();
    }
  }

  return (
    <RecordCard
      title={order.customer.name}
      subtitle={`Folio ${order.number}, ${order.seller.name}`}
      date={order.placedAt}
      badge={{ label: 'Por aprobar', tone: 'neutral' }}
    >
      <OrderSummary
        items={order.items.map(({ quantity, product }) => ({ quantity, name: product.name }))}
        totalCents={order.totalCents}
      />
      {error && <Text style={styles.error}>{error}</Text>}
      {confirmingReject ? (
        <View style={styles.actions}>
          <Text style={styles.muted}>Las piezas volverán al inventario y se avisará a {order.seller.name}.</Text>
          <Button label="Cancelar" variant="secondary" onPress={() => setConfirmingReject(false)} />
          <Button
            label="Rechazar pedido"
            variant="danger"
            loading={submitting === 'REJECT'}
            onPress={() => void submit('REJECT')}
          />
        </View>
      ) : (
        <View style={styles.actions}>
          <Button
            label="Aprobar"
            loading={submitting === 'APPROVE'}
            onPress={() => void submit('APPROVE')}
          />
          <Button
            label="Rechazar"
            variant="danger"
            disabled={submitting !== null}
            onPress={() => setConfirmingReject(true)}
          />
        </View>
      )}
    </RecordCard>
  );
}

const styles = StyleSheet.create({
  content: { padding: space.lg, gap: space.md },
  heading: { fontSize: 18, fontWeight: '700', color: colors.text },
  muted: { fontSize: 15, lineHeight: 21, color: colors.textMuted },
  error: { fontSize: 15, color: colors.danger },
  actions: { gap: space.sm },
});
