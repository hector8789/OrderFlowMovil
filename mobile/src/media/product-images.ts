import { Image } from 'expo-image';
import { getApiUrl } from '@/apollo/api-url';
import type { Session } from '@/session/session';

const UPLOAD_TIMEOUT_MS = 60_000;

/** El servidor local devuelve rutas relativas; S3, direcciones completas. */
export const resolveImageUrl = (url: string): string =>
  url.startsWith('/') ? `${getApiUrl().replace(/\/$/, '')}${url}` : url;

/** Guarda en disco las fotos del catálogo para verlas sin señal. Las que ya están no se descargan. */
export async function prefetchProductImages(urls: string[]): Promise<void> {
  if (urls.length > 0) await Image.prefetch(urls.map(resolveImageUrl), 'disk');
}

export async function uploadProductImage(session: Session, productId: string, photoUri: string): Promise<void> {
  const photo = await (await fetch(photoUri)).blob();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), UPLOAD_TIMEOUT_MS);
  let response: Response;
  try {
    response = await fetch(resolveImageUrl(`/products/${productId}/image`), {
      method: 'POST',
      headers: { authorization: `Bearer ${session.token}`, 'content-type': photo.type || 'image/jpeg' },
      body: photo,
      signal: controller.signal,
    });
  } catch {
    throw new Error('No se pudo contactar al servidor. Inténtalo de nuevo.');
  } finally {
    clearTimeout(timer);
  }
  if (response.ok) return;
  const body = (await response.json().catch(() => null)) as { message?: string } | null;
  throw new Error(body?.message ?? 'El servidor no pudo guardar la foto.');
}
