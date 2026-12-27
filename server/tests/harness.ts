import { randomUUID } from 'node:crypto';
import { createAuthService } from '../src/application/auth.ts';
import { createCatalogService } from '../src/application/catalog.ts';
import { createDeviceService } from '../src/application/devices.ts';
import { createImageService, type ImageStorage } from '../src/application/images.ts';
import { createInventoryService } from '../src/application/inventory.ts';
import { createOrderService } from '../src/application/orders.ts';
import { createReportService } from '../src/application/reports.ts';
import { hashPassword } from '../src/application/passwords.ts';
import type { User } from '../src/domain/models.ts';
import type { Services } from '../src/graphql/context.ts';
import { createGraphQLServer } from '../src/graphql/server.ts';
import { createPrisma } from '../src/persistence/prisma.ts';
import { testDatabaseUrl } from './test-database.ts';

export const prisma = createPrisma(testDatabaseUrl());
/** Almacén en memoria. */
export const storedImages = new Map<string, Buffer>();
const imageStorage: ImageStorage = {
  save: async (key, content) => void storedImages.set(key, content),
  remove: async (key) => void storedImages.delete(key),
  urlFor: (key) => `/images/${key}`,
};

export const services: Services = {
  auth: createAuthService(prisma, { secret: 'secreto-solo-para-pruebas-automatizadas', expiresIn: '1h' }),
  catalog: createCatalogService(prisma),
  orders: createOrderService(prisma),
  inventory: createInventoryService(prisma),
  devices: createDeviceService(prisma),
  reports: createReportService(prisma),
  images: createImageService(prisma, imageStorage),
};
export const server = createGraphQLServer();

export async function execute(user: User | null, query: string, variables: Record<string, unknown> = {}) {
  const response = await server.executeOperation({ query, variables }, { contextValue: { user, services } });
  if (response.body.kind !== 'single') throw new Error('Se esperaba una respuesta única');
  return response.body.singleResult;
}

export async function resetDatabase() {
  await prisma.$executeRaw`TRUNCATE "User", "Category", "Product", "Customer", "Order", "OrderItem", "StockMovement", "PushDevice", "Notification", "PushTicket" CASCADE`;
  const passwordHash = await hashPassword('demo1234');
  const [ana, luis, admin] = await Promise.all([
    prisma.user.create({ data: { email: 'ana@test.mx', name: 'Ana', role: 'SELLER', passwordHash } }),
    prisma.user.create({ data: { email: 'luis@test.mx', name: 'Luis', role: 'SELLER', passwordHash } }),
    prisma.user.create({ data: { email: 'admin@test.mx', name: 'Admin', role: 'ADMIN', passwordHash } }),
  ]);
  const customer = await prisma.customer.create({ data: { name: 'Hotel Mirador', taxId: 'HMI080715EF3' } });
  const category = await prisma.category.create({ data: { name: 'Bebidas' } });
  const createProduct = (name: string, stock: number, priceCents = 1000) =>
    prisma.product.create({
      data: { sku: name, barcode: name, name, priceCents, taxRateBps: 1600, stock, categoryId: category.id },
    });
  return { ana, luis, admin, customer, createProduct };
}

export const orderInput = (
  customerId: string,
  items: Array<{ product: { id: string; priceCents: number; taxRateBps: number }; quantity: number }>,
  id: string = randomUUID(),
) => ({
  id,
  customerId,
  placedAt: new Date('2026-01-15T10:00:00Z'),
  items: items.map(({ product, quantity }) => ({
    productId: product.id,
    quantity,
    expectedUnitPriceCents: product.priceCents,
    expectedTaxRateBps: product.taxRateBps,
  })),
});
