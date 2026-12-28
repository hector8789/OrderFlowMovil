import { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import type { ServerAddress } from '@/state/server-address';
import { useStore } from '@/state/store';
import { Button } from './button';
import { colors, radius, space, TOUCH_SIZE } from './theme';

export function ServerForm({ server, onClose }: { server: ServerAddress; onClose: () => void }) {
  const address = useStore(server);
  const [draft, setDraft] = useState('');
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    if (draft.trim() === '' || checking) return;
    setChecking(true);
    setError(null);
    try {
      await server.change(draft);
      onClose();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No se pudo cambiar el servidor.');
      setChecking(false);
    }
  }

  return (
    <View style={styles.box}>
      <Text style={styles.label}>Dirección del servidor</Text>
      <TextInput
        accessibilityLabel="Dirección del servidor"
        autoCapitalize="none"
        autoCorrect={false}
        autoFocus
        keyboardType="url"
        onChangeText={setDraft}
        onSubmitEditing={() => void save()}
        placeholder="192.168.1.20"
        placeholderTextColor={colors.textMuted}
        style={styles.input}
        value={draft}
      />
      <Text style={styles.hint}>Ahora se usa {address}</Text>
      {error && (
        <Text style={styles.error} accessibilityLiveRegion="assertive">
          {error}
        </Text>
      )}
      <Button label="Conectar" disabled={draft.trim() === ''} loading={checking} onPress={() => void save()} />
      <Button label="Cancelar" variant="secondary" disabled={checking} onPress={onClose} />
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: space.sm },
  hint: { fontSize: 15, color: colors.textMuted },
  label: { fontSize: 15, fontWeight: '600', color: colors.text },
  input: {
    minHeight: TOUCH_SIZE + 4,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    backgroundColor: colors.surface,
    paddingHorizontal: space.md,
    fontSize: 16,
    color: colors.text,
  },
  error: { fontSize: 15, color: colors.danger },
});
