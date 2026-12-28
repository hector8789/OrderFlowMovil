import { useState } from 'react';
import { KeyboardAvoidingView, Platform, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { getApiUrl, isApiUrlFixed } from '@/apollo/api-url';
import { classifyError } from '@/apollo/sales-api';
import { useServices } from '@/state/app-provider';
import { Button } from '@/ui/button';
import { ServerForm } from '@/ui/server-form';
import { colors, radius, space, TOUCH_SIZE } from '@/ui/theme';

function loginErrorMessage(error: unknown): string {
  const failure = classifyError(error);
  switch (failure.kind) {
    case 'unauthenticated':
      return 'Correo o contraseña incorrectos.';
    case 'unreachable':
      return `No hay respuesta de ${getApiUrl()}. La primera entrada necesita conexión con el servidor.`;
    default:
      return failure.message;
  }
}

export default function LoginScreen() {
  const { signIn, server } = useServices();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editingServer, setEditingServer] = useState(false);
  const complete = email.trim() !== '' && password !== '';

  async function submit() {
    if (!complete || submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      await signIn(email, password);
    } catch (cause) {
      setError(loginErrorMessage(cause));
      setSubmitting(false);
    }
  }

  // En lugar del formulario de entrada: con el teclado abierto no caben los dos.
  if (editingServer) {
    return (
      <SafeAreaView style={styles.screen}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.content}>
          <ServerForm server={server} onClose={() => setEditingServer(false)} />
        </KeyboardAvoidingView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.screen}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.content}>
        <Text style={styles.title} accessibilityRole="header">
          OrderFlow
        </Text>
        <Text style={styles.subtitle}>Entra con tu cuenta de vendedor.</Text>
        <View style={styles.field}>
          <Text style={styles.label}>Correo</Text>
          <TextInput
            accessibilityLabel="Correo"
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
            onChangeText={setEmail}
            style={styles.input}
            value={email}
          />
        </View>
        <View style={styles.field}>
          <Text style={styles.label}>Contraseña</Text>
          <TextInput
            accessibilityLabel="Contraseña"
            autoComplete="current-password"
            onChangeText={setPassword}
            onSubmitEditing={() => void submit()}
            secureTextEntry
            style={styles.input}
            value={password}
          />
        </View>
        {error && (
          <Text style={styles.error} accessibilityLiveRegion="assertive">
            {error}
          </Text>
        )}
        <Button label="Entrar" onPress={() => void submit()} disabled={!complete} loading={submitting} />
        {!isApiUrlFixed && (
          <Button label="Cambiar servidor" variant="secondary" disabled={submitting} onPress={() => setEditingServer(true)} />
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { flex: 1, justifyContent: 'center', padding: space.xl, gap: space.lg, width: '100%', maxWidth: 440, alignSelf: 'center' },
  title: { fontSize: 34, fontWeight: '800', color: colors.primary },
  subtitle: { fontSize: 16, color: colors.textMuted },
  field: { gap: space.xs },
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
