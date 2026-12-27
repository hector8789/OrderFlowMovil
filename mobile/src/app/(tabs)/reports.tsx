import { useFocusEffect } from 'expo-router';
import { useCallback, useState, type ReactNode } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { formatMoney, formatOrders, formatPieces } from '@/domain/format';
import { useSalesReport } from '@/state/use-admin';
import { Button } from '@/ui/button';
import { FullScreenMessage } from '@/ui/full-screen-message';
import { colors, radius, space, TOUCH_SIZE } from '@/ui/theme';

const PERIODS = [7, 30, 90];

export default function ReportsScreen() {
  const [days, setDays] = useState(30);
  const { data, previousData, loading, error, online, refetch } = useSalesReport(days);
  const reload = useCallback(() => void refetch().catch(() => {}), [refetch]);

  useFocusEffect(
    useCallback(() => {
      if (online) reload();
    }, [online, reload]),
  );

  if (!online) return <FullScreenMessage text="Necesitas conexión para ver los reportes." />;
  const report = (data ?? previousData)?.salesReport;
  if (!report) {
    return error ? (
      <View style={styles.failure}>
        <Text style={styles.muted}>No se pudo cargar el reporte.</Text>
        <Button label="Reintentar" variant="secondary" onPress={reload} />
      </View>
    ) : (
      <FullScreenMessage loading text="Calculando el reporte" />
    );
  }

  return (
    <ScrollView
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={reload} />}
    >
      <View style={styles.periods} accessibilityRole="radiogroup">
        {PERIODS.map((period) => {
          const selected = period === days;
          return (
            <Pressable
              key={period}
              accessibilityRole="radio"
              accessibilityState={{ checked: selected }}
              onPress={() => setDays(period)}
              style={[styles.period, selected && styles.periodSelected]}
            >
              <Text style={[styles.periodLabel, selected && styles.periodLabelSelected]}>{period} días</Text>
            </Pressable>
          );
        })}
      </View>

      <View style={styles.section}>
        <Text style={styles.muted}>Ventas aprobadas</Text>
        <Text style={styles.total}>{formatMoney(report.approvedTotalCents)}</Text>
        <Text style={styles.muted}>{formatOrders(report.approvedCount)}</Text>
        {report.pendingCount > 0 && (
          <Text style={styles.muted}>
            Por aprobar: {formatOrders(report.pendingCount)}, {formatMoney(report.pendingTotalCents)}
          </Text>
        )}
      </View>

      <Section title="Productos más vendidos" empty="Sin ventas aprobadas en este periodo.">
        {report.topProducts.map(({ product, quantity, subtotalCents }) => (
          <Row key={product.id} label={product.name} detail={formatPieces(quantity)} value={formatMoney(subtotalCents)} />
        ))}
      </Section>

      <Section title="Ventas por vendedor" empty="Sin ventas aprobadas en este periodo.">
        {report.sellers.map(({ seller, orderCount, totalCents }) => (
          <Row key={seller.id} label={seller.name} detail={formatOrders(orderCount)} value={formatMoney(totalCents)} />
        ))}
      </Section>

      <Section title="Poco inventario hoy" empty="Todos los productos tienen existencia suficiente.">
        {report.lowStockProducts.map(({ id, name, stock }) => (
          <Row key={id} label={name} value={stock === 0 ? 'Agotado' : formatPieces(stock)} />
        ))}
      </Section>
    </ScrollView>
  );
}

function Section({ title, empty, children }: { title: string; empty: string; children: ReactNode[] }) {
  return (
    <View style={styles.section}>
      <Text style={styles.heading} accessibilityRole="header">
        {title}
      </Text>
      {children.length > 0 ? children : <Text style={styles.muted}>{empty}</Text>}
    </View>
  );
}

function Row({ label, detail, value }: { label: string; detail?: string; value: string }) {
  return (
    <View style={styles.row}>
      <View style={styles.rowInfo}>
        <Text style={styles.rowLabel}>{label}</Text>
        {detail && <Text style={styles.muted}>{detail}</Text>}
      </View>
      <Text style={styles.rowValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { padding: space.lg, gap: space.md },
  failure: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: space.lg },
  periods: { flexDirection: 'row', padding: space.xs, borderRadius: radius.md, backgroundColor: colors.border },
  period: { flex: 1, minHeight: TOUCH_SIZE, alignItems: 'center', justifyContent: 'center', borderRadius: radius.sm },
  periodSelected: { backgroundColor: colors.surface },
  periodLabel: { fontSize: 16, color: colors.textMuted },
  periodLabelSelected: { color: colors.primary, fontWeight: '700' },
  section: { padding: space.lg, gap: space.sm, borderRadius: radius.md, backgroundColor: colors.surface },
  heading: { fontSize: 17, fontWeight: '700', color: colors.text },
  total: { fontSize: 30, fontWeight: '800', color: colors.text, fontVariant: ['tabular-nums'] },
  muted: { fontSize: 15, lineHeight: 21, color: colors.textMuted },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: TOUCH_SIZE },
  rowInfo: { flex: 1 },
  rowLabel: { fontSize: 16, color: colors.text },
  rowValue: { fontSize: 15, fontWeight: '600', color: colors.text, fontVariant: ['tabular-nums'] },
});
