import { createHash } from 'node:crypto';
import sharp from 'sharp';
import { z } from 'zod';
import { DomainError } from '../domain/errors.ts';
import type { Product, User } from '../domain/models.ts';
import type { PrismaClient } from '../generated/prisma/client.ts';
import { createCatalogRepository } from '../persistence/catalog-repository.ts';
import { requireAdmin } from './authorization.ts';

export interface ImageStorage {
  save(key: string, content: Buffer): Promise<void>;
  remove(key: string): Promise<void>;
  urlFor(key: string): string;
}

const MAX_SIDE_PX = 800;
/** Un archivo pequeño puede declarar dimensiones enormes y agotar la memoria al abrirlo. */
const MAX_INPUT_PIXELS = 50_000_000;
const ACCEPTED_FORMATS = new Set(['jpeg', 'png', 'webp']);

/**
 * Vuelve a codificar la foto en vez de guardar el archivo recibido: así pesa
 * poco, pierde los metadatos (como la ubicación) y no puede esconder otra cosa.
 */
async function toCatalogImage(content: Buffer): Promise<Buffer> {
  try {
    const image = sharp(content, { limitInputPixels: MAX_INPUT_PIXELS });
    const { format } = await image.metadata();
    if (!format || !ACCEPTED_FORMATS.has(format)) throw new Error(`Formato no admitido: ${format}`);
    return await image
      .rotate() // Aplica la orientación EXIF antes de descartarla.
      .resize({ width: MAX_SIDE_PX, height: MAX_SIDE_PX, fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 80 })
      .toBuffer();
  } catch {
    throw new DomainError('BAD_USER_INPUT', 'El archivo no es una foto JPG, PNG o WebP válida');
  }
}

export function createImageService(prisma: PrismaClient, storage: ImageStorage) {
  const catalog = createCatalogRepository(prisma);
  return {
    urlFor: (key: string) => storage.urlFor(key),

    async setProductImage(user: User, productId: string, content: Buffer): Promise<Product> {
      requireAdmin(user);
      const product = z.uuid().safeParse(productId).success ? await catalog.findProduct(productId) : null;
      if (!product) throw new DomainError('BAD_USER_INPUT', 'El producto no existe');

      const image = await toCatalogImage(content);
      // El nombre depende del contenido: una foto nueva tiene otra URL y las cachés nunca muestran la anterior.
      const hash = createHash('sha256').update(image).digest('hex').slice(0, 16);
      const key = `${productId}-${hash}.webp`;
      await storage.save(key, image);
      if (key === product.imageKey) return product;

      const updated = await catalog.setImage(productId, key);
      if (product.imageKey) {
        await storage.remove(product.imageKey).catch((error: unknown) => {
          console.warn('No se pudo borrar la foto anterior', error);
        });
      }
      return updated;
    },
  };
}

export type ImageService = ReturnType<typeof createImageService>;
