const DEFAULT_PORT = 4000;
const LOCAL_HOST = /^(localhost|\d{1,3}(\.\d{1,3}){3}|[^.]+\.local)$/i;

/**
 * Completa lo que una persona escribe a mano: `192.168.1.20` pasa a ser
 * `http://192.168.1.20:4000`. Devuelve null si no parece una dirección.
 */
export function parseServerUrl(input: string): string | null {
  const text = input.trim().replace(/\/+$/, '');
  const match = /^(?:(https?):\/\/)?([a-z\d.-]+)(?::(\d{1,5}))?((?:\/[^\s?#]*)?)$/i.exec(text);
  const host = match?.[2]?.toLowerCase();
  if (!match || !host || !/[a-z\d]$/.test(host)) return null;

  const [, scheme, , port, path] = match;
  const local = LOCAL_HOST.test(host);
  if (!local && !host.includes('.')) return null;
  if (/^[\d.]+$/.test(host) && !(local && host.split('.').every((part) => Number(part) <= 255))) return null;
  if (port && (Number(port) < 1 || Number(port) > 65_535)) return null;

  const protocol = scheme?.toLowerCase() ?? (local ? 'http' : 'https');
  const effectivePort = port ?? (local && !scheme ? DEFAULT_PORT : undefined);
  return `${protocol}://${host}${effectivePort ? `:${effectivePort}` : ''}${path ?? ''}`;
}
