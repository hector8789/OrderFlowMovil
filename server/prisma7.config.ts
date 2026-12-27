import 'dotenv/config';
import { defineConfig } from 'prisma/config';

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations', seed: 'tsx prisma/seed.ts' },
  // `prisma generate` (postinstall) no necesita base de datos, así que no se exige aquí.
  datasource: { url: process.env.DATABASE_URL ?? '' },
});
