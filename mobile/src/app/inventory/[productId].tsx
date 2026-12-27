import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { formatPieces } from '@/domain/format';
import type { MovementKind } from '@/domain/stock-movement';
import { useServices } from '@/state/app-provider';
import { useStore } from '@/state/store';
import { useCatalog, type CatalogProduct } from '@/state/use-sales';
import { Button } from '@/ui/button';
import { FullScreenMessage } from '@/ui/full-screen-message';
import { ModalHeader } from '@/ui/modal-header';
import { PhotoEditor } from '@/ui/photo-editor';
import { ProductPhoto } from '@/ui/product-photo';
import { colors, radius, space, TOUCH_SIZE } from '@/ui/theme';

const MAX_QUANTITY = 1_000_000;

const KINDS: Array<{ kind: MovementKind; label: string; hint: string }> = [
  { kind: 'RECEIPT', label: 'Entrada', hint: 'Piezas que llegaron' },
  { kind: 'LOSS', label: 'Merma', hint: 'Piezas dañadas o perdidas' },
  { kind: 'COUNT', label: 'Conteo', hint: 'Piezas que contaste en total' },
];

function stockAfter(kind: MovementKind, available: number, quantity: number): number {
  if (kind === 'COUNT') return quantity;
  return kind === 'RECEIPT' ? available + quantity : available - quantity;
}

export default function InventoryScreen() {
  const { productId } = useLocalSearchParams<{ productId: string }>();
  const product = useCatalog()?.find(({ id }) => id === productId);

  return (
    <SafeAreaView style={styles.screen}>
      <ModalHeader title="Actualizar inventario" />
      {product ? <MovementForm product={product} /> : <FullScreenMessage text="Este producto ya no está en el catálogo." />}
    </SafeAreaView>
  );
}

function MovementForm({ product }: { product: CatalogProduct }) {
  const router = useRouter();
  const { sync, recordMovement } = useServices();
  const { online } = useStore(sync);
  const [kind, setKind] = useState<MovementKind>('RECEIPT');
  const [text, setText] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const quantity = text === '' ? null : Number(text);
  const result = quantity === null ? null : stockAfter(kind, product.available, quantity);
  const problem =
    result === null
      ? null
      : result < 0
        ? `Solo hay ${formatPieces(product.available)}.`
        : result > MAX_QUANTITY
          ? 'La cantidad es demasiado grande.'
          : null;
  const valid = quantity !== null && !problem && (quantity > 0 || kind === 'COUNT');

  async function submit() {
    if (!valid || saving) return;
    setSaving(true);
    try {
      await recordMovement({
        productId: product.id,
        productName: product.name,
        kind,
        quantity,
        expectedStock: product.available,
        recordedAt: new Date().toISOString(),
      });
      if (router.canGoBack()) router.back();
      else router.replace('/');
    } catch (cause) {
      console.error('No se pudo guardar el movimiento', cause);
      setError('No se pudo guardar en el teléfono. Inténtalo de nuevo.');
      setSaving(false);
    }
  }

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.form}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.product}>
          <ProductPhoto imageUrl={product.imageUrl} size={88} />
          <View style={styles.productInfo}>
            <Text style={styles.name}>{product.name}</Text>
            <Text style={styles.muted}>Existencia: {formatPieces(product.available)}</Text>
          </View>
        </View>

        <View style={styles.kinds} accessibilityRole="radiogroup">
          {KINDS.map((option) => {
            const selected = option.kind === kind;
            return (
              <Pressable
                key={option.kind}
                accessibilityRole="radio"
                accessibilityState={{ checked: selected }}
                onPress={() => setKind(option.kind)}
                style={[styles.kind, selected && styles.kindSelected]}
              >
                <Text style={[styles.kindLabel, selected && styles.kindLabelSelected]}>{option.label}</Text>
              </Pressable>
            );
          })}
        </View>

        <View style={styles.field}>
          <Text style={styles.label}>{KINDS.find((option) => option.kind === kind)?.hint}</Text>
          <TextInput
            accessibilityLabel="Cantidad"
            autoFocus
            keyboardType="number-pad"
            maxLength={7}
            onChangeText={(value) => setText(value.replace(/\D/g, ''))}
            onSubmitEditing={() => void submit()}
            style={styles.input}
            value={text}
          />
          {problem && <Text style={styles.error}>{problem}</Text>}
          {!problem && result !== null && <Text style={styles.muted}>Quedarán {formatPieces(result)}.</Text>}
        </View>

        {error && <Text style={styles.error}>{error}</Text>}
        <Button
          label={online ? 'Guardar' : 'Guardar sin conexión'}
          disabled={!valid}
          loading={saving}
          onPress={() => void submit()}
        />
        <PhotoEditor productId={product.id} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.surface },
  form: { flex: 1, backgroundColor: colors.background },
  content: { padding: space.lg, gap: space.xl },
  product: { flexDirection: 'row', alignItems: 'center', gap: space.lg },
  productInfo: { flex: 1 },
  name: { fontSize: 20, fontWeight: '700', color: colors.text },
  muted: { fontSize: 15, lineHeight: 22, color: colors.textMuted },
  kinds: { flexDirection: 'row', padding: space.xs, borderRadius: radius.md, backgroundColor: colors.border },
  kind: { flex: 1, minHeight: TOUCH_SIZE, alignItems: 'center', justifyContent: 'center', borderRadius: radius.sm },
  kindSelected: { backgroundColor: colors.surface },
  kindLabel: { fontSize: 16, color: colors.textMuted },
  kindLabelSelected: { color: colors.primary, fontWeight: '700' },
  field: { gap: space.sm },
  label: { fontSize: 15, fontWeight: '600', color: colors.text },
  input: {
    minHeight: 60,
    paddingHorizontal: space.lg,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    backgroundColor: colors.surface,
    fontSize: 28,
    fontWeight: '700',
    color: colors.text,
    fontVariant: ['tabular-nums'],
  },
  error: { fontSize: 15, color: colors.danger },
});
