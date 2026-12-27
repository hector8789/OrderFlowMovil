import { useMemo, useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { formatMoney, normalizeText } from '@/domain/format';
import { useServices } from '@/state/app-provider';
import { useStore } from '@/state/store';
import { useCatalog, type CatalogProduct } from '@/state/use-sales';
import { FullScreenMessage } from '@/ui/full-screen-message';
import { QuantityStepper } from '@/ui/quantity-stepper';
import { colors, radius, space, TOUCH_SIZE } from '@/ui/theme';

const LOW_STOCK = 10;

export default function CatalogScreen() {
  const { cart, sync } = useServices();
  const { quantities } = useStore(cart);
  const { phase, online } = useStore(sync);
  const catalog = useCatalog();
  const [search, setSearch] = useState('');
  const [categoryId, setCategoryId] = useState<string | null>(null);

  const categories = useMemo(() => {
    const byId = new Map((catalog ?? []).map(({ category }) => [category.id, category.name]));
    return [...byId].map(([id, name]) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name, 'es'));
  }, [catalog]);

  // Filtrar en el teléfono da el mismo resultado con señal o sin ella.
  const visible = useMemo(() => {
    const term = normalizeText(search);
    return (catalog ?? []).filter(
      (product) =>
        (!categoryId || product.category.id === categoryId) &&
        (!term || normalizeText(`${product.name} ${product.sku} ${product.barcode}`).includes(term)),
    );
  }, [catalog, search, categoryId]);

  if (!catalog) {
    return phase === 'syncing' ? (
      <FullScreenMessage loading text="Descargando el catálogo" />
    ) : (
      <FullScreenMessage text="Conéctate una vez para descargar el catálogo. Después podrás usarlo sin señal." />
    );
  }

  return (
    <View style={styles.screen}>
      <View style={styles.filters}>
        <TextInput
          accessibilityLabel="Buscar productos"
          clearButtonMode="while-editing"
          onChangeText={setSearch}
          placeholder="Buscar por nombre, SKU o código"
          placeholderTextColor={colors.textMuted}
          style={styles.search}
          value={search}
        />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
          <Chip label="Todos" selected={!categoryId} onPress={() => setCategoryId(null)} />
          {categories.map(({ id, name }) => (
            <Chip key={id} label={name} selected={id === categoryId} onPress={() => setCategoryId(id)} />
          ))}
        </ScrollView>
      </View>
      <FlatList
        data={visible}
        keyExtractor={({ id }) => id}
        keyboardShouldPersistTaps="handled"
        refreshing={online && phase === 'syncing'}
        onRefresh={() => sync.request()}
        ItemSeparatorComponent={Separator}
        ListEmptyComponent={<FullScreenMessage text="Ningún producto coincide con tu búsqueda." />}
        renderItem={({ item }) => (
          <ProductRow
            product={item}
            quantity={quantities[item.id] ?? 0}
            onChange={(quantity) => void cart.setQuantity(item.id, quantity)}
          />
        )}
      />
    </View>
  );
}

const Separator = () => <View style={styles.separator} />;

function Chip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={[styles.chip, selected && styles.chipSelected]}
    >
      <Text style={[styles.chipLabel, selected && styles.chipLabelSelected]}>{label}</Text>
    </Pressable>
  );
}

interface ProductRowProps {
  product: CatalogProduct;
  quantity: number;
  onChange: (quantity: number) => void;
}

function ProductRow({ product, quantity, onChange }: ProductRowProps) {
  const { name, sku, priceCents, available } = product;
  return (
    <View style={styles.product}>
      <View style={styles.productInfo}>
        <Text style={styles.productName}>{name}</Text>
        <Text style={styles.sku}>{sku}</Text>
        <View style={styles.productNumbers}>
          <Text style={styles.price}>{formatMoney(priceCents)}</Text>
          <Text style={[styles.stock, available <= LOW_STOCK && styles.stockLow]}>
            {available === 0 ? 'Agotado' : available === 1 ? '1 disponible' : `${available} disponibles`}
          </Text>
        </View>
      </View>
      <QuantityStepper productName={name} quantity={quantity} max={available} onChange={onChange} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  filters: { backgroundColor: colors.surface, paddingTop: space.md, borderBottomWidth: 1, borderColor: colors.border },
  search: {
    minHeight: TOUCH_SIZE,
    marginHorizontal: space.lg,
    paddingHorizontal: space.md,
    borderRadius: radius.sm,
    backgroundColor: colors.background,
    fontSize: 16,
    color: colors.text,
  },
  chips: { gap: space.sm, paddingHorizontal: space.lg, paddingVertical: space.md },
  chip: { minHeight: 36, justifyContent: 'center', paddingHorizontal: space.md, borderRadius: 18, borderWidth: 1, borderColor: colors.border },
  chipSelected: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipLabel: { fontSize: 15, color: colors.text },
  chipLabelSelected: { color: colors.onPrimary, fontWeight: '600' },
  separator: { height: 1, backgroundColor: colors.border, marginLeft: space.lg },
  product: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, paddingVertical: space.md, backgroundColor: colors.surface },
  productInfo: { flex: 1, gap: 2 },
  productName: { fontSize: 16, fontWeight: '600', color: colors.text },
  sku: { fontSize: 13, color: colors.textMuted },
  productNumbers: { flexDirection: 'row', alignItems: 'baseline', gap: space.md, marginTop: 2 },
  price: { fontSize: 15, fontWeight: '600', color: colors.text, fontVariant: ['tabular-nums'] },
  stock: { fontSize: 14, color: colors.textMuted, fontVariant: ['tabular-nums'] },
  stockLow: { color: colors.danger },
});
