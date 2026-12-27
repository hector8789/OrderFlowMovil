import { existsSync } from 'node:fs';
import path from 'node:path';
import type { ConfigContext, ExpoConfig } from 'expo/config';

const GOOGLE_SERVICES = './google-services.json';

/** Completa app.json: los avisos push en Android se activan con solo colocar el archivo de Firebase. */
export default ({ config }: ConfigContext): ExpoConfig => ({
  ...(config as ExpoConfig),
  android: {
    ...config.android,
    ...(existsSync(path.join(__dirname, GOOGLE_SERVICES)) ? { googleServicesFile: GOOGLE_SERVICES } : {}),
  },
});
