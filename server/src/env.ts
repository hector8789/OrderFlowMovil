import 'dotenv/config';
import { z } from 'zod';

const schema = z.object({
  DATABASE_URL: z.string().min(1),
  JWT_SECRET: z.string().min(32, 'debe tener al menos 32 caracteres (openssl rand -hex 32)'),
  JWT_EXPIRES_IN: z.string().default('7d'),
  EXPO_ACCESS_TOKEN: z.string().optional().transform((value) => value || undefined),
  PORT: z.coerce.number().int().positive().default(4000),
});

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  console.error('Variables de entorno inválidas. Revisa server/.env.example\n' + z.prettifyError(parsed.error));
  process.exit(1);
}

export const env = parsed.data;
