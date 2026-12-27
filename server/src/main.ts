import { createServer } from 'node:http';
import { ApolloServerPluginDrainHttpServer } from '@apollo/server/plugin/drainHttpServer';
import express from 'express';
import { createAuthService } from './application/auth.ts';
import { createCatalogService } from './application/catalog.ts';
import { createDeviceService } from './application/devices.ts';
import { createImageService } from './application/images.ts';
import { createInventoryService } from './application/inventory.ts';
import { createNotificationDispatcher } from './application/notification-dispatcher.ts';
import { createOrderService } from './application/orders.ts';
import { createReportService } from './application/reports.ts';
import { env } from './env.ts';
import type { Services } from './graphql/context.ts';
import { createGraphQLServer } from './graphql/server.ts';
import { createHttpApp } from './http/app.ts';
import { createImageStorage } from './infrastructure/image-storage.ts';
import { startJob } from './infrastructure/jobs.ts';
import { createExpoPushGateway } from './infrastructure/expo-push-gateway.ts';
import { createPrisma } from './persistence/prisma.ts';

const prisma = createPrisma(env.DATABASE_URL);
const storage = createImageStorage(env);
const services: Services = {
  auth: createAuthService(prisma, { secret: env.JWT_SECRET, expiresIn: env.JWT_EXPIRES_IN }),
  catalog: createCatalogService(prisma),
  orders: createOrderService(prisma),
  inventory: createInventoryService(prisma),
  devices: createDeviceService(prisma),
  reports: createReportService(prisma),
  images: createImageService(prisma, storage),
};

const app = express();
const httpServer = createServer(app);
const server = createGraphQLServer([ApolloServerPluginDrainHttpServer({ httpServer })]);
await server.start();
app.use(createHttpApp({ server, services, localImagesDir: storage.localDir }));

// 0.0.0.0 para que el teléfono pueda conectarse por la red local.
httpServer.listen(env.PORT, '0.0.0.0', () => console.log(`GraphQL listo en http://localhost:${env.PORT}/`));

const dispatcher = createNotificationDispatcher(prisma, createExpoPushGateway(env.EXPO_ACCESS_TOKEN));
const jobs = [
  startJob('enviar notificaciones', 5_000, dispatcher.sendPending),
  startJob('revisar entregas', 5 * 60_000, dispatcher.checkReceipts),
];

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, () => {
    void Promise.all([server.stop(), ...jobs.map((job) => job.stop())])
      .then(() => prisma.$disconnect())
      .then(() => process.exit(0));
  });
}
