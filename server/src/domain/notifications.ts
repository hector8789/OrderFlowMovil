import type { NotificationDraft, Order, Product } from './models.ts';

const currency = new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' });

export function orderReviewedNotification(order: Order): NotificationDraft {
  return {
    userId: order.sellerId,
    title: `Pedido ${order.number} ${order.status === 'APPROVED' ? 'aprobado' : 'rechazado'}`,
    body: `${order.customer.name}, ${currency.format(order.totalCents / 100)}`,
    path: '/orders',
  };
}

/** Solo al cruzar el límite: así cada venta posterior no repite el aviso. */
export const crossedLowStock = ({ stock, lowStockThreshold }: Product, stockAfter: number): boolean =>
  stock > lowStockThreshold && stockAfter <= lowStockThreshold;

export function lowStockNotification(product: Product, stockAfter: number, userId: string): NotificationDraft {
  const remaining = stockAfter === 1 ? 'Queda 1 pieza' : `Quedan ${stockAfter} piezas`;
  return {
    userId,
    title: stockAfter === 0 ? `Se agotó ${product.name}` : `Queda poco ${product.name}`,
    body: stockAfter === 0 ? 'No quedan piezas disponibles.' : `${remaining}.`,
    path: `/inventory/${product.id}`,
  };
}
