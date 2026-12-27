import { mkdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DeleteObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import type { ImageStorage } from '../application/images.ts';
import type { env } from '../env.ts';

export const LOCAL_IMAGES_PATH = '/images';
const LOCAL_DIR = fileURLToPath(new URL('../../uploads', import.meta.url));

type StorageConfig = typeof env;
type S3Config = Extract<StorageConfig, { IMAGE_STORAGE: 's3' }>;

/** `localDir` es la carpeta que el servidor debe publicar, o null si las fotos viven en S3. */
export function createImageStorage(config: StorageConfig): ImageStorage & { localDir: string | null } {
  return config.IMAGE_STORAGE === 's3'
    ? { ...createS3Storage(config), localDir: null }
    : { ...createLocalStorage(LOCAL_DIR), localDir: LOCAL_DIR };
}

export function createLocalStorage(dir: string): ImageStorage {
  return {
    async save(key, content) {
      await mkdir(dir, { recursive: true });
      await writeFile(path.join(dir, key), content);
    },
    remove: (key) => rm(path.join(dir, key), { force: true }),
    // Relativa, porque cada teléfono llega al servidor por una dirección distinta.
    urlFor: (key) => `${LOCAL_IMAGES_PATH}/${key}`,
  };
}

export function createS3Storage(config: S3Config): ImageStorage {
  const client = new S3Client({
    region: config.S3_REGION,
    credentials: { accessKeyId: config.S3_ACCESS_KEY_ID, secretAccessKey: config.S3_SECRET_ACCESS_KEY },
    // Los servicios compatibles suelen usar endpoint/bucket en vez de un subdominio por bucket.
    ...(config.S3_ENDPOINT ? { endpoint: config.S3_ENDPOINT, forcePathStyle: true } : {}),
  });
  const baseUrl = config.S3_PUBLIC_URL.replace(/\/$/, '');
  return {
    async save(key, content) {
      await client.send(
        new PutObjectCommand({
          Bucket: config.S3_BUCKET,
          Key: key,
          Body: content,
          ContentType: 'image/webp',
          CacheControl: 'public, max-age=31536000, immutable',
        }),
      );
    },
    async remove(key) {
      await client.send(new DeleteObjectCommand({ Bucket: config.S3_BUCKET, Key: key }));
    },
    urlFor: (key) => `${baseUrl}/${key}`,
  };
}
