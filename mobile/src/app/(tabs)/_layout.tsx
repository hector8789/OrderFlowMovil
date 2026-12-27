import { Ionicons } from '@expo/vector-icons';
import { useRouter, type Href } from 'expo-router';
import { Tabs } from 'expo-router/js-tabs';
import { useEffect } from 'react';
import { View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useServices } from '@/state/app-provider';
import { useStore } from '@/state/store';
import { SyncBanner } from '@/ui/sync-banner';
import { colors } from '@/ui/theme';

// El color siempre es uno de los dos `tabBar*TintColor` de abajo, que son texto.
const icon =
  (name: 'grid-outline' | 'cart-outline' | 'receipt-outline' | 'checkmark-done-outline' | 'bar-chart-outline') =>
  ({ color, size }: { color: unknown; size: number }) => <Ionicons name={name} color={color as string} size={size} />;

export default function TabsLayout() {
  const router = useRouter();
  const { cart, outbox, push, session } = useServices();
  const isAdmin = useStore(session)?.user.role === 'ADMIN';
  const cartCount = Object.keys(useStore(cart).quantities).length;
  const unsentCount = useStore(outbox).length;

  // Aquí, y no en la raíz, porque estas pantallas solo existen con sesión iniciada.
  const openedPath = useStore(push.openedPath);
  useEffect(() => {
    if (!openedPath) return;
    push.openedPath.set(null);
    router.push(openedPath as Href);
  }, [openedPath, push, router]);

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.surface }}>
      <SyncBanner />
      <View style={{ flex: 1 }}>
        <Tabs
          screenOptions={{
            headerShown: false,
            sceneStyle: { backgroundColor: colors.background },
            tabBarActiveTintColor: colors.primary,
            tabBarInactiveTintColor: colors.textMuted,
            tabBarBadgeStyle: { backgroundColor: colors.primary, color: colors.onPrimary },
          }}
        >
          <Tabs.Screen name="index" options={{ title: 'Catálogo', tabBarIcon: icon('grid-outline') }} />
          <Tabs.Screen
            name="cart"
            options={{ title: 'Carrito', tabBarIcon: icon('cart-outline'), tabBarBadge: cartCount || undefined }}
          />
          <Tabs.Screen
            name="orders"
            options={{ title: 'Pedidos', tabBarIcon: icon('receipt-outline'), tabBarBadge: unsentCount || undefined }}
          />
          <Tabs.Protected guard={isAdmin}>
            <Tabs.Screen name="review" options={{ title: 'Revisión', tabBarIcon: icon('checkmark-done-outline') }} />
            <Tabs.Screen name="reports" options={{ title: 'Reportes', tabBarIcon: icon('bar-chart-outline') }} />
          </Tabs.Protected>
        </Tabs>
      </View>
    </SafeAreaView>
  );
}
