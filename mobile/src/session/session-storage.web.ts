import type { Session, SessionStorage } from './session';

const KEY = 'orderflow.session';

/** Solo para la vista previa web: SecureStore no existe en el navegador. */
export const sessionStorage: SessionStorage = {
  async load() {
    const saved = localStorage.getItem(KEY);
    return saved ? (JSON.parse(saved) as Session) : null;
  },
  async save(session) {
    localStorage.setItem(KEY, JSON.stringify(session));
  },
  async clear() {
    localStorage.removeItem(KEY);
  },
};
