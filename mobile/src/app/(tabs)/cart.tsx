import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { formatMoney } from '@/domain/format';
import { calculateTotals } from '@/domain/pricing';
import { useServices } from '@/state/app-provider';
import { useStore } from '@/state/store';
import { useCartLines, useCustomers } from '@/state/use-sales';
import { Button } from '@/ui/button';
import { FullScreenMessage } from '@/ui/full-screen-message';
import { QuantityStepper } from '@/ui/quantity-stepper';
import { colors, radius, space, TOUCH_SIZE } from '@/ui/theme';

export default function CartScreen() {
  const router = useRouter();
  const { cart, sync, placeOrder } = useServices();
  const { draftId, customerId } = useStore(cart);
  const { online } = useStore(sync);
  const lines = useCartLines();
  const customers = useCustomers();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (lines.length === 0) {
    return <FullScreenMessage text="Tu carrito está vacío. Agrega productos desde el catálogo." />;
  }

  const totals = calculateTotals(lines);
  const customer = customers.find(({ id }) => id === customerId);
  const exceeded = lines.some(({ quantity, available }) => quantity > available);

  async function submit() {
    if (!customer) return;
    setSaving(true);
    setError(null);
    try {
      await placeOrder({
        id: draftId,
        customerId: customer.id,
        customerName: customer.name,
        placedAt: new Date().toISOString(),
        items: lines.map(({ available: _, ...item }) => item),
      });
      router.navigate('/orders');
    } catch (cause) {
      console.error('No se pudo guardar el pedido', cause);
      setError('No se pudo guardar el pedido en el teléfono. Inténtalo de nuevo.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.heading} accessibilityRole="header">Cliente</Text>
        <View style={styles.group}>
          {customers.map(({ id, name }) => {
            const selected = id === customerId;
            return (
              <Pressable
                key={id}
                accessibilityRole="radio"
                accessibilityState={{ checked: selected }}
                onPress={() => void cart.setCustomer(id)}
                style={[styles.customer, selected && styles.customerSelected]}
              >
                <View style={[styles.radio, selected && styles.radioSelected]} />
                <Text style={styles.customerName}>{name}</Text>
              </Pressable>
            );
          })}
        </View>

        <Text style={styles.heading} accessibilityRole="header">Productos</Text>
        <View style={styles.group}>
          {lines.map((line) => (
            <View key={line.productId} style={styles.line}>
              <View style={styles.lineInfo}>
                <Text style={styles.lineName}>{line.name}</Text>
                <Text style={styles.linePrice}>{formatMoney(line.unitPriceCents * line.quantity)}</Text>
                {line.quantity > line.available && (
                  <Text style={styles.error}>
                    {line.available === 0 ? 'Agotado' : `Solo quedan ${line.available}`}
                  </Text>
                )}
              </View>
              <QuantityStepper
                productName={line.name}
                quantity={line.quantity}
                max={line.available}
                onChange={(quantity) => void cart.setQuantity(line.productId, quantity)}
              />
            </View>
          ))}
        </View>
      </ScrollView>

      <View style={styles.footer}>
        <Amount label="Subtotal" cents={totals.subtotalCents} />
        <Amount label="Impuestos" cents={totals.taxCents} />
        <Amount label="Total" cents={totals.totalCents} strong />
        {error && <Text style={styles.error}>{error}</Text>}
        {exceeded && <Text style={styles.error}>Baja las cantidades marcadas para continuar.</Text>}
        <Button
          label={!customer ? 'Elige un cliente' : online ? 'Enviar pedido' : 'Guardar pedido sin conexión'}
          disabled={!customer || exceeded}
          loading={saving}
          onPress={() => void submit()}
        />
      </View>
    </View>
  );
}

function Amount({ label, cents, strong = false }: { label: string; cents: number; strong?: boolean }) {
  return (
    <View style={styles.amount}>
      <Text style={strong ? styles.total : styles.amountText}>{label}</Text>
      <Text style={[strong ? styles.total : styles.amountText, styles.tabular]}>{formatMoney(cents)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: space.lg, gap: space.md },
  heading: { fontSize: 18, fontWeight: '700', color: colors.text },
  group: { backgroundColor: colors.surface, borderRadius: radius.md, overflow: 'hidden', marginBottom: space.md },
  customer: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: TOUCH_SIZE + 4, paddingHorizontal: space.lg },
  customerSelected: { backgroundColor: colors.primarySoft },
  customerName: { flex: 1, fontSize: 16, color: colors.text },
  radio: { width: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: colors.textMuted },
  radioSelected: { borderColor: colors.primary, borderWidth: 6 },
  line: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.lg },
  lineInfo: { flex: 1, gap: 2 },
  lineName: { fontSize: 16, fontWeight: '600', color: colors.text },
  linePrice: { fontSize: 15, color: colors.textMuted, fontVariant: ['tabular-nums'] },
  footer: { backgroundColor: colors.surface, borderTopWidth: 1, borderColor: colors.border, padding: space.lg, gap: space.sm },
  amount: { flexDirection: 'row', justifyContent: 'space-between' },
  amountText: { fontSize: 15, color: colors.textMuted },
  total: { fontSize: 18, fontWeight: '700', color: colors.text },
  tabular: { fontVariant: ['tabular-nums'] },
  error: { fontSize: 14, color: colors.danger },
});
