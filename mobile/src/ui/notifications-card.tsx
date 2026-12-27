import { Linking, StyleSheet, Text, View } from 'react-native';
import { useServices } from '@/state/app-provider';
import { useStore } from '@/state/store';
import { Button } from './button';
import { colors, radius, space } from './theme';

/** Explica para qué sirven los avisos antes de que el sistema pida el permiso, que solo se muestra una vez. */
export function NotificationsCard() {
  const { push, enableNotifications } = useServices();
  const permission = useStore(push.permission);
  if (permission === 'granted' || permission === 'unavailable') return null;

  return (
    <View style={styles.card}>
      <Text style={styles.text}>
        {permission === 'undecided'
          ? 'Recibe un aviso cuando aprueben tus pedidos o quede poco inventario.'
          : 'Los avisos están bloqueados. Actívalos en los ajustes del teléfono para saber cuándo aprueban tus pedidos.'}
      </Text>
      {permission === 'undecided' ? (
        <Button label="Activar avisos" variant="secondary" onPress={() => void enableNotifications()} />
      ) : (
        <Button label="Abrir ajustes" variant="secondary" onPress={() => void Linking.openSettings()} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { padding: space.lg, gap: space.md, borderRadius: radius.md, backgroundColor: colors.primarySoft },
  text: { fontSize: 15, lineHeight: 21, color: colors.text },
});
