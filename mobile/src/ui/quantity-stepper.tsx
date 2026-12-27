import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, radius, TOUCH_SIZE } from './theme';

interface Props {
  productName: string;
  quantity: number;
  max: number;
  onChange: (quantity: number) => void;
}

export function QuantityStepper({ productName, quantity, max, onChange }: Props) {
  return (
    <View style={styles.row}>
      {quantity > 0 && (
        <>
          <StepButton icon="remove" label={`Quitar una pieza de ${productName}`} onPress={() => onChange(quantity - 1)} />
          <Text style={styles.quantity} accessibilityLabel={`${quantity} piezas`}>
            {quantity}
          </Text>
        </>
      )}
      <StepButton
        icon="add"
        label={`Agregar una pieza de ${productName}`}
        disabled={quantity >= max}
        onPress={() => onChange(quantity + 1)}
      />
    </View>
  );
}

interface StepButtonProps {
  icon: 'add' | 'remove';
  label: string;
  disabled?: boolean;
  onPress: () => void;
}

function StepButton({ icon, label, disabled = false, onPress }: StepButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.button, (pressed || disabled) && styles.dimmed]}
    >
      <Ionicons name={icon} size={22} color={colors.primary} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  button: {
    width: TOUCH_SIZE,
    height: TOUCH_SIZE,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primarySoft,
  },
  dimmed: { opacity: 0.4 },
  quantity: { minWidth: 40, textAlign: 'center', fontSize: 17, fontWeight: '600', color: colors.text, fontVariant: ['tabular-nums'] },
});
