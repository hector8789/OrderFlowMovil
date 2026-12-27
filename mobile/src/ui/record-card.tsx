import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { formatDateTime, formatMoney } from '@/domain/format';
import { colors, radius, space } from './theme';

interface Props {
  title: string;
  subtitle?: string;
  date: string;
  badge: { label: string; tone: 'neutral' | 'success' | 'warning' | 'danger' };
  children?: ReactNode;
}

const tones = {
  neutral: { color: colors.textMuted, backgroundColor: colors.background },
  success: { color: colors.primary, backgroundColor: colors.primarySoft },
  warning: { color: colors.warning, backgroundColor: colors.warningSoft },
  danger: { color: colors.danger, backgroundColor: colors.dangerSoft },
};

/** Marco común de pedidos y movimientos: título, fecha y estado. */
export function RecordCard({ title, subtitle, date, badge, children }: Props) {
  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <View style={styles.heading}>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.meta}>{[subtitle, formatDateTime(date)].filter(Boolean).join(', ')}</Text>
        </View>
        <Text style={[styles.badge, tones[badge.tone]]}>{badge.label}</Text>
      </View>
      {children}
    </View>
  );
}

interface OrderSummaryProps {
  items: ReadonlyArray<{ name: string; quantity: number }>;
  totalCents: number;
}

export function OrderSummary({ items, totalCents }: OrderSummaryProps) {
  return (
    <>
      <Text style={styles.items}>{items.map((item) => `${item.quantity} × ${item.name}`).join('\n')}</Text>
      <Text style={styles.total}>{formatMoney(totalCents)}</Text>
    </>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.surface, borderRadius: radius.md, padding: space.lg, gap: space.md },
  header: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md },
  heading: { flex: 1, gap: 2 },
  title: { fontSize: 17, fontWeight: '600', color: colors.text },
  meta: { fontSize: 14, color: colors.textMuted },
  badge: { fontSize: 13, fontWeight: '600', paddingHorizontal: space.sm, paddingVertical: 3, borderRadius: radius.sm, overflow: 'hidden' },
  items: { fontSize: 15, lineHeight: 22, color: colors.text },
  total: { fontSize: 17, fontWeight: '700', color: colors.text, fontVariant: ['tabular-nums'] },
});
