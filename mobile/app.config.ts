import { existsSync } from 'node:fs';
import path from 'node:path';
import type { ConfigContext, ExpoConfig } from 'expo/config';

const GOOGLE_SERVICES = './google-services.json';

/** Completa app.json con lo que depende de cada compilación. */
export default ({ config }: ConfigContext): ExpoConfig => ({
  ...(config as ExpoConfig),
  android: {
    ...config.android,
    // Los avisos push en Android se activan con solo colocar el archivo de Firebase.
    ...(existsSync(path.join(__dirname, GOOGLE_SERVICES)) ? { googleServicesFile: GOOGLE_SERVICES } : {}),
  },
  plugins: [
    ...(config.plugins ?? []),
    // Un servidor en la red local no tiene HTTPS. Con una dirección HTTPS fija, HTTP queda bloqueado.
    [
      'expo-build-properties',
      { android: { usesCleartextTraffic: !process.env.EXPO_PUBLIC_API_URL?.startsWith('https://') } },
    ],
  ],
});
