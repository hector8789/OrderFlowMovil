import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { colors, space } from './theme';

export function FullScreenMessage({ text, loading = false }: { text: string; loading?: boolean }) {
  return (
    <View style={styles.container}>
      {loading && <ActivityIndicator color={colors.primary} size="large" />}
      <Text style={styles.text}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.lg, padding: space.xl, backgroundColor: colors.background },
  text: { fontSize: 16, lineHeight: 23, color: colors.textMuted, textAlign: 'center' },
});
