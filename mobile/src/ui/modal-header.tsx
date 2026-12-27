import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, space, TOUCH_SIZE } from './theme';

export function ModalHeader({ title }: { title: string }) {
  const router = useRouter();
  return (
    <View style={styles.header}>
      <Text style={styles.title} accessibilityRole="header">
        {title}
      </Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Cerrar"
        onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
        style={styles.close}
      >
        <Ionicons name="close" size={26} color={colors.text} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', paddingLeft: space.lg, paddingRight: space.sm, backgroundColor: colors.surface },
  title: { flex: 1, fontSize: 18, fontWeight: '700', color: colors.text },
  close: { width: TOUCH_SIZE + space.sm, height: TOUCH_SIZE + space.sm, alignItems: 'center', justifyContent: 'center' },
});
