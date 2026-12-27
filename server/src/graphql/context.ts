import type { AuthService } from '../application/auth.ts';
import type { CatalogService } from '../application/catalog.ts';
import type { DeviceService } from '../application/devices.ts';
import type { ImageService } from '../application/images.ts';
import type { InventoryService } from '../application/inventory.ts';
import type { OrderService } from '../application/orders.ts';
import type { ReportService } from '../application/reports.ts';
import { DomainError } from '../domain/errors.ts';
import type { User } from '../domain/models.ts';

export interface Services {
  auth: AuthService;
  catalog: CatalogService;
  orders: OrderService;
  inventory: InventoryService;
  devices: DeviceService;
  reports: ReportService;
  images: ImageService;
}

export interface GraphQLContext {
  user: User | null;
  services: Services;
}

export function requireUser({ user }: GraphQLContext): User {
  if (!user) throw new DomainError('UNAUTHENTICATED', 'Inicia sesión para continuar');
  return user;
}
