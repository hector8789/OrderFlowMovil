import { startStandaloneServer } from '@apollo/server/standalone';
import { createAuthService } from './application/auth.ts';
import { createCatalogService } from './application/catalog.ts';
import { createInventoryService } from './application/inventory.ts';
import { createOrderService } from './application/orders.ts';
import { env } from './env.ts';
import type { Services } from './graphql/context.ts';
import { createGraphQLServer } from './graphql/server.ts';
import { createPrisma } from './persistence/prisma.ts';

const prisma = createPrisma(env.DATABASE_URL);
const services: Services = {
  auth: createAuthService(prisma, { secret: env.JWT_SECRET, expiresIn: env.JWT_EXPIRES_IN }),
  catalog: createCatalogService(prisma),
  orders: createOrderService(prisma),
  inventory: createInventoryService(prisma),
};

const server = createGraphQLServer();
const { url } = await startStandaloneServer(server, {
  // 0.0.0.0 para que el teléfono pueda conectarse por la red local.
  listen: { port: env.PORT, host: '0.0.0.0' },
  context: async ({ req }) => ({ user: await services.auth.authenticate(req.headers.authorization), services }),
});
console.log(`GraphQL listo en ${url}`);

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, () => {
    void server
      .stop()
      .then(() => prisma.$disconnect())
      .then(() => process.exit(0));
  });
}
