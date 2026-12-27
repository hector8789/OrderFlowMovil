import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { formatMoney, formatPieces } from '@/domain/format';
import { acceptServerTerms, type DraftItem, type OrderIssue } from '@/domain/order-draft';
import { calculateTotals } from '@/domain/pricing';
import { acceptCurrentStock, type MovementConflict, type MovementDraft } from '@/domain/stock-movement';
import { useServices } from '@/state/app-provider';
import type { MovementEntry, OrderEntry, OutboxEntry } from '@/storage/outbox-store';
import { Button } from './button';
import { OrderSummary, RecordCard } from './record-card';
import { colors, space } from './theme';

const BADGES = {
  pending: { label: 'Por enviar', tone: 'warning' },
  conflict: { label: 'Requiere revisión', tone: 'danger' },
  failed: { label: 'Rechazado', tone: 'danger' },
} as const;

/** Algo que todavía no está en el servidor, con las acciones para resolverlo. */
export function OutboxCard({ entry }: { entry: OutboxEntry }) {
  return entry.kind === 'createOrder' ? <PendingOrder entry={entry} /> : <PendingMovement entry={entry} />;
}

function PendingOrder({ entry }: { entry: OrderEntry }) {
  const { acceptOrderChanges } = useServices();
  const { payload: draft, status } = entry;
  const issues = entry.conflict ?? [];
  const adjusted = acceptServerTerms(draft, issues);

  return (
    <RecordCard title={draft.customerName} date={draft.placedAt} badge={BADGES[status]}>
      <OrderSummary items={draft.items} totalCents={calculateTotals(draft.items).totalCents} />
      <Problems
        messages={issues.flatMap((issue) => {
          const item = draft.items.find(({ productId }) => productId === issue.productId);
          return item ? [describeOrderIssue(issue, item)] : [];
        })}
      />
      <Actions
        entry={entry}
        accept={
          adjusted.items.length > 0
            ? {
                label: `Aceptar cambios y enviar por ${formatMoney(calculateTotals(adjusted.items).totalCents)}`,
                onPress: () => void acceptOrderChanges(entry),
              }
            : null
        }
      />
    </RecordCard>
  );
}

function PendingMovement({ entry }: { entry: MovementEntry }) {
  const { acceptMovementChanges } = useServices();
  const { payload: draft, status, conflict } = entry;
  const adjusted = conflict && acceptCurrentStock(draft, conflict);

  return (
    <RecordCard title={draft.productName} date={draft.recordedAt} badge={BADGES[status]}>
      <Text style={styles.movement}>{describeMovement(draft)}</Text>
      <Problems messages={conflict ? [describeMovementConflict(draft, conflict)] : []} />
      <Actions
        entry={entry}
        accept={
          adjusted && {
            label:
              draft.kind === 'COUNT'
                ? `Usar mi conteo: ${formatPieces(adjusted.quantity)}`
                : `Dar de baja ${formatPieces(adjusted.quantity)}`,
            onPress: () => void acceptMovementChanges(entry),
          }
        }
      />
    </RecordCard>
  );
}

function describeOrderIssue(issue: OrderIssue, item: DraftItem): string {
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

function describeMovement({ kind, quantity }: MovementDraft): string {
  switch (kind) {
    case 'RECEIPT':
      return `Entrada de ${formatPieces(quantity)}`;
    case 'LOSS':
      return `Merma de ${formatPieces(quantity)}`;
    case 'COUNT':
      return `Conteo físico: ${formatPieces(quantity)}`;
  }
}

function describeMovementConflict(draft: MovementDraft, { reason, currentStock }: MovementConflict): string {
  return reason === 'INSUFFICIENT_STOCK'
    ? `En el sistema quedan ${formatPieces(currentStock)}, menos que tu merma.`
    : `Al contar, el sistema decía ${formatPieces(draft.expectedStock)}. Ahora dice ${formatPieces(currentStock)}. Revisa si tu conteo sigue siendo correcto.`;
}

function Problems({ messages }: { messages: string[] }) {
  if (messages.length === 0) return null;
  return (
    <View style={styles.problems}>
      {messages.map((message) => (
        <Text key={message} style={styles.problem}>
          {message}
        </Text>
      ))}
    </View>
  );
}

interface ActionsProps {
  entry: OutboxEntry;
  /** Cómo resolver el conflicto. Es null si solo queda descartar. */
  accept: { label: string; onPress: () => void } | null;
}

function Actions({ entry, accept }: ActionsProps) {
  const { retry, discard } = useServices();
  const [confirmingDiscard, setConfirmingDiscard] = useState(false);
  const { status, lastError } = entry;
  if (status === 'pending') return null;

  if (confirmingDiscard) {
    return (
      <View style={styles.actions}>
        <Text style={styles.confirm}>Se borrará del teléfono y no se enviará.</Text>
        <Button label="Conservar" variant="secondary" onPress={() => setConfirmingDiscard(false)} />
        <Button label="Descartar definitivamente" variant="danger" onPress={() => void discard(entry)} />
      </View>
    );
  }
  return (
    <View style={styles.actions}>
      {status === 'failed' && <Text style={styles.problem}>{lastError}</Text>}
      {status === 'failed' && <Button label="Reintentar envío" onPress={() => void retry(entry)} />}
      {status === 'conflict' && accept && <Button label={accept.label} onPress={accept.onPress} />}
      <Button label="Descartar" variant="danger" onPress={() => setConfirmingDiscard(true)} />
    </View>
  );
}

const styles = StyleSheet.create({
  movement: { fontSize: 15, lineHeight: 22, color: colors.text },
  problems: { gap: space.xs },
  problem: { fontSize: 15, lineHeight: 21, color: colors.danger },
  actions: { gap: space.sm },
  confirm: { fontSize: 15, color: colors.text },
});
