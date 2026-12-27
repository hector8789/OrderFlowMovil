import { CameraView, useCameraPermissions, type BarcodeType } from 'expo-camera';
import * as Haptics from 'expo-haptics';
import { useIsFocused, useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { Linking, Platform, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { findByScannedCode } from '@/domain/barcode';
import { formatAvailability, formatMoney } from '@/domain/format';
import { useServices } from '@/state/app-provider';
import { useStore } from '@/state/store';
import { useCatalog } from '@/state/use-sales';
import { Button } from '@/ui/button';
import { ModalHeader } from '@/ui/modal-header';
import { QuantityStepper } from '@/ui/quantity-stepper';
import { colors, radius, space } from '@/ui/theme';

const BARCODE_TYPES: BarcodeType[] = ['ean13', 'ean8', 'upc_a', 'code128', 'qr'];

export default function ScanScreen() {
  const [permission, requestPermission] = useCameraPermissions();
  // Solo puede haber una cámara activa: se apaga al abrir otra pantalla encima.
  const focused = useIsFocused();
  // Vive aquí, y no en Scanner, para que al volver de otra pantalla la cámara no
  // agregue otra pieza del código que sigue enfrente.
  const [code, setCode] = useState<string | null>(null);

  return (
    <SafeAreaView style={styles.screen}>
      <ModalHeader title="Escanear" />
      {permission?.granted ? (
        focused && <Scanner code={code} onCode={setCode} />
      ) : (
        permission && (
          <View style={styles.permission}>
            <Text style={styles.permissionText}>
              {permission.canAskAgain
                ? 'Para leer los códigos de tus productos, permite el uso de la cámara.'
                : 'La cámara está bloqueada para OrderFlow. Actívala en los ajustes del teléfono.'}
            </Text>
            {permission.canAskAgain ? (
              <Button label="Permitir cámara" onPress={() => void requestPermission()} />
            ) : (
              Platform.OS !== 'web' && <Button label="Abrir ajustes" onPress={() => void Linking.openSettings()} />
            )}
          </View>
        )
      )}
    </SafeAreaView>
  );
}

function Scanner({ code, onCode }: { code: string | null; onCode: (code: string) => void }) {
  const router = useRouter();
  const { cart } = useServices();
  const { quantities } = useStore(cart);
  const catalog = useCatalog() ?? [];
  // La cámara avisa varias veces por segundo del mismo código, antes de que React actualice el estado.
  const lastCode = useRef(code);

  const product = code === null ? undefined : findByScannedCode(catalog, code);
  const quantity = product ? (quantities[product.id] ?? 0) : 0;

  function handleScan(scanned: string) {
    if (scanned === lastCode.current) return;
    lastCode.current = scanned;
    onCode(scanned);

    const found = findByScannedCode(catalog, scanned);
    const inCart = found ? (cart.get().quantities[found.id] ?? 0) : 0;
    const added = found !== undefined && inCart < found.available;
    if (added) void cart.setQuantity(found.id, inCart + 1);
    if (Platform.OS !== 'web') {
      void Haptics.notificationAsync(
        added ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Warning,
      );
    }
  }

  return (
    <>
      <CameraView
        style={styles.camera}
        facing="back"
        barcodeScannerSettings={{ barcodeTypes: BARCODE_TYPES }}
        onBarcodeScanned={({ data }) => handleScan(data)}
      />
      <View style={styles.result} accessibilityLiveRegion="polite">
        {code === null && <Text style={styles.hint}>Apunta al código de barras o QR. Cada producto se agrega al carrito.</Text>}
        {code !== null && !product && (
          <>
            <Text style={styles.name}>Código no encontrado</Text>
            <Text style={styles.hint}>Ningún producto del catálogo tiene el código {code}.</Text>
          </>
        )}
        {product && (
          <>
            <View style={styles.productRow}>
              <View style={styles.productInfo}>
                <Text style={styles.name}>{product.name}</Text>
                <Text style={styles.hint}>
                  {formatMoney(product.priceCents)}, {formatAvailability(product.available).toLowerCase()}
                </Text>
              </View>
              <QuantityStepper
                productName={product.name}
                quantity={quantity}
                max={product.available}
                onChange={(next) => void cart.setQuantity(product.id, next)}
              />
            </View>
            <Button
              label="Actualizar inventario"
              variant="secondary"
              onPress={() => router.push({ pathname: '/inventory/[productId]', params: { productId: product.id } })}
            />
          </>
        )}
        <Button label="Ver carrito" onPress={() => router.dismissTo('/cart')} />
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.surface },
  permission: { flex: 1, justifyContent: 'center', gap: space.lg, padding: space.xl },
  permissionText: { fontSize: 16, lineHeight: 23, color: colors.text, textAlign: 'center' },
  camera: { flex: 1, backgroundColor: colors.text },
  result: { padding: space.lg, gap: space.md, backgroundColor: colors.surface, borderTopLeftRadius: radius.md, borderTopRightRadius: radius.md },
  productRow: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  productInfo: { flex: 1, gap: 2 },
  name: { fontSize: 17, fontWeight: '600', color: colors.text },
  hint: { fontSize: 15, lineHeight: 21, color: colors.textMuted },
});
