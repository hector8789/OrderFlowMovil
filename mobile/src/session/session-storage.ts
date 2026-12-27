import * as SecureStore from 'expo-secure-store';
import type { Session, SessionStorage } from './session';

const KEY = 'orderflow.session';

/** El token vive en Keychain (iOS) o Keystore (Android), no en SQLite. */
export const sessionStorage: SessionStorage = {
  async load() {
    const saved = await SecureStore.getItemAsync(KEY);
    return saved ? (JSON.parse(saved) as Session) : null;
  },
  save: (session) => SecureStore.setItemAsync(KEY, JSON.stringify(session)),
  clear: () => SecureStore.deleteItemAsync(KEY),
};
