import type { Customer, Page, Product } from '../domain/models.ts';
import type { PrismaClient } from '../generated/prisma/client.ts';
import { createCatalogRepository } from '../persistence/catalog-repository.ts';
import { parsePageRequest, type PageRequest } from './page-request.ts';

export function createCatalogService(prisma: PrismaClient) {
  const catalog = createCatalogRepository(prisma);
  return {
    products(request: PageRequest): Promise<Page<Product>> {
      const { first, afterId } = parsePageRequest(request);
      return catalog.listActiveProducts(first, afterId);
    },
    customers(): Promise<Customer[]> {
      return catalog.listCustomers();
    },
  };
}

export type CatalogService = ReturnType<typeof createCatalogService>;
