/** Modelos del negocio. No dependen de Prisma ni de GraphQL. */

export type Role = 'ADMIN' | 'SELLER';
export type OrderStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
}

export interface Category {
  id: string;
  name: string;
}

export interface Product {
  id: string;
  sku: string;
  barcode: string;
  name: string;
  priceCents: number;
  taxRateBps: number;
  stock: number;
  lowStockThreshold: number;
  active: boolean;
  imageKey: string | null;
  category: Category;
}

export interface Customer {
  id: string;
  name: string;
  taxId: string;
}

export interface OrderItem {
  id: string;
  product: Product;
  quantity: number;
  unitPriceCents: number;
  taxRateBps: number;
}

export interface Order {
  id: string;
  number: number;
  sellerId: string;
  status: OrderStatus;
  customer: Customer;
  seller: User;
  items: OrderItem[];
  subtotalCents: number;
  taxCents: number;
  totalCents: number;
  placedAt: Date;
  createdAt: Date;
}

export interface SalesReport {
  approvedCount: number;
  approvedTotalCents: number;
  pendingCount: number;
  pendingTotalCents: number;
  topProducts: Array<{ product: Product; quantity: number; subtotalCents: number }>;
  sellers: Array<{ seller: User; orderCount: number; totalCents: number }>;
  lowStockProducts: Product[];
}

/** Aviso para una persona, sin importar por qué medio se entregue. */
export interface NotificationDraft {
  userId: string;
  title: string;
  body: string;
  path: string;
}

export interface Page<T> {
  nodes: T[];
  pageInfo: { hasNextPage: boolean; endCursor: string | null };
}
