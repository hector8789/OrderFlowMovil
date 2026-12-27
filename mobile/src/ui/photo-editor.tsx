import * as ImagePicker from 'expo-image-picker';
import { useState } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import { uploadProductImage } from '@/media/product-images';
import { useServices } from '@/state/app-provider';
import { useStore } from '@/state/store';
import { Button } from './button';
import { colors, space } from './theme';

// Con edición y compresión, el iPhone entrega JPG en lugar de HEIC.
const PICKER_OPTIONS: ImagePicker.ImagePickerOptions = {
  mediaTypes: ['images'],
  allowsEditing: true,
  aspect: [1, 1],
  quality: 0.8,
};

/** Solo para administradores. A diferencia del inventario, la foto se sube en el momento: no es urgente. */
export function PhotoEditor({ productId }: { productId: string }) {
  const { session, sync } = useServices();
  const current = useStore(session);
  const { online } = useStore(sync);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (current?.user.role !== 'ADMIN') return null;
  if (!online) return <Text style={styles.hint}>Conéctate para cambiar la foto.</Text>;
  const activeSession = current;

  async function choose(source: 'camera' | 'library') {
    setError(null);
    try {
      if (source === 'camera' && !(await ImagePicker.requestCameraPermissionsAsync()).granted) {
        setError('Permite el uso de la cámara en los ajustes del teléfono.');
        return;
      }
      const result = await (source === 'camera'
        ? ImagePicker.launchCameraAsync(PICKER_OPTIONS)
        : ImagePicker.launchImageLibraryAsync(PICKER_OPTIONS));
      const photo = result.assets?.[0];
      if (!photo) return;

      setUploading(true);
      await uploadProductImage(activeSession, productId, photo.uri);
      sync.request();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No se pudo cambiar la foto.');
    } finally {
      setUploading(false);
    }
  }

  return (
    <View style={styles.actions}>
      {Platform.OS !== 'web' && (
        <Button label="Tomar foto" variant="secondary" disabled={uploading} onPress={() => void choose('camera')} />
      )}
      <Button label="Elegir foto" variant="secondary" loading={uploading} onPress={() => void choose('library')} />
      {error && <Text style={styles.error}>{error}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  actions: { gap: space.sm },
  hint: { fontSize: 15, color: colors.textMuted },
  error: { fontSize: 15, color: colors.danger },
});
