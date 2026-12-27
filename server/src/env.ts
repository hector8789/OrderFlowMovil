import 'dotenv/config';
import { z } from 'zod';

const s3Schema = z.object({
  S3_BUCKET: z.string().min(1),
  S3_REGION: z.string().default('us-east-1'),
  S3_ENDPOINT: z.url().optional(),
  S3_ACCESS_KEY_ID: z.string().min(1),
  S3_SECRET_ACCESS_KEY: z.string().min(1),
  S3_PUBLIC_URL: z.url(),
});

const baseSchema = z.object({
  DATABASE_URL: z.string().min(1),
  JWT_SECRET: z.string().min(32, 'debe tener al menos 32 caracteres (openssl rand -hex 32)'),
  JWT_EXPIRES_IN: z.string().default('7d'),
  EXPO_ACCESS_TOKEN: z.string().optional(),
  PORT: z.coerce.number().int().positive().default(4000),
});

const schema = z.discriminatedUnion('IMAGE_STORAGE', [
  baseSchema.extend({ IMAGE_STORAGE: z.literal('local') }),
  baseSchema.extend({ IMAGE_STORAGE: z.literal('s3'), ...s3Schema.shape }),
]);

// En un .env, dejar una variable vacía significa no definirla.
const defined = Object.fromEntries(Object.entries(process.env).filter(([, value]) => value !== ''));
const parsed = schema.safeParse({ IMAGE_STORAGE: 'local', ...defined });
if (!parsed.success) {
  console.error('Variables de entorno inválidas. Revisa server/.env.example\n' + z.prettifyError(parsed.error));
  process.exit(1);
}

export const env = parsed.data;
