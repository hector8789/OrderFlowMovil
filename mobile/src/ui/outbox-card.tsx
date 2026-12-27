import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { formatMoney } from '@/domain/format';
import { acceptServerTerms, type DraftItem, type OrderIssue } from '@/domain/order-draft';
import { calculateTotals } from '@/domain/pricing';
import { useServices } from '@/state/app-provider';
import type { OutboxEntry } from '@/storage/outbox-store';
import { Button } from './button';
import { OrderCard } from './order-card';
import { colors, space } from './theme';

const BADGES = {
  pending: { label: 'Por enviar', tone: 'warning' },
  conflict: { label: 'Requiere revisión', tone: 'danger' },
  failed: { label: 'Rechazado', tone: 'danger' },
} as const;

function describeIssue(issue: OrderIssue, item: DraftItem): string {
  switch (issue.reason) {
    case 'PRODUCT_UNAVAILABLE':
      return `${item.name}: ya no está a la venta.`;
    case 'INSUFFICIENT_STOCK':
      return issue.availableQuantity === 0
        ? `${item.name}: agotado. Pediste ${item.quantity}.`
        : `${item.name}: quedan ${issue.availableQuantity} de las ${item.quantity} que pediste.`;
    case 'PRICE_CHANGED':
      return issue.unitPriceCents === item.unitPriceCents
        ? `${item.name}: cambió su impuesto.`
        : `${item.name}: ahora cuesta ${formatMoney(issue.unitPriceCents)}, antes ${formatMoney(item.unitPriceCents)}.`;
  }
}

/** Pedido que todavía no está en el servidor, con las acciones para resolverlo. */
export function OutboxCard({ entry }: { entry: OutboxEntry }) {
  const { acceptConflict, retry, discard } = useServices();
  const [confirmingDiscard, setConfirmingDiscard] = useState(false);
  const { draft, status, issues, lastError } = entry;

  const adjusted = acceptServerTerms(draft, issues);
  const adjustedTotal = calculateTotals(adjusted.items).totalCents;

  return (
    <OrderCard
      title={draft.customerName}
      placedAt={draft.placedAt}
      items={draft.items}
      totalCents={calculateTotals(draft.items).totalCents}
      badge={BADGES[status]}
    >
      {status === 'conflict' && (
        <View style={styles.issues}>
          {issues.map((issue) => {
            const item = draft.items.find(({ productId }) => productId === issue.productId);
            return item && (
              <Text key={`${issue.productId}:${issue.reason}`} style={styles.issue}>
                {describeIssue(issue, item)}
              </Text>
            );
          })}
        </View>
      )}
      {status === 'failed' && <Text style={styles.issue}>{lastError}</Text>}

      {status !== 'pending' && (
        <View style={styles.actions}>
          {confirmingDiscard ? (
            <>
              <Text style={styles.confirm}>El pedido se borrará del teléfono.</Text>
              <Button label="Conservar" variant="secondary" onPress={() => setConfirmingDiscard(false)} />
              <Button label="Descartar pedido" variant="danger" onPress={() => void discard(entry)} />
            </>
          ) : (
            <>
              {status === 'conflict' && adjusted.items.length > 0 && (
                <Button
                  label={`Aceptar cambios y enviar por ${formatMoney(adjustedTotal)}`}
                  onPress={() => void acceptConflict(entry)}
                />
              )}
              {status === 'failed' && <Button label="Reintentar envío" onPress={() => void retry(entry)} />}
              <Button label="Descartar" variant="danger" onPress={() => setConfirmingDiscard(true)} />
            </>
          )}
        </View>
      )}
    </OrderCard>
  );
}

const styles = StyleSheet.create({
  issues: { gap: space.xs },
  issue: { fontSize: 15, lineHeight: 21, color: colors.danger },
  actions: { gap: space.sm },
  confirm: { fontSize: 15, color: colors.text },
});
