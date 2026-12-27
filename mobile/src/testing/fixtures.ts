import type { OrderDraft } from '@/domain/order-draft';
import type { Operation } from '@/domain/operation';
import type { MovementDraft } from '@/domain/stock-movement';

export const draft = (id: string, overrides: Partial<OrderDraft> = {}): OrderDraft => ({
  id,
  customerId: 'customer-1',
  customerName: 'Hotel Mirador',
  placedAt: '2026-01-15T10:00:00.000Z',
  items: [{ productId: 'coffee', name: 'Café', quantity: 4, unitPriceCents: 1000, taxRateBps: 1600 }],
  ...overrides,
});

export const orderOperation = (id: string): Operation => ({ kind: 'createOrder', payload: draft(id) });

export const movement = (kind: MovementDraft['kind'], quantity: number, expectedStock = 10): MovementDraft => ({
  id: `${kind}-${quantity}`,
  productId: 'coffee',
  productName: 'Café',
  kind,
  quantity,
  expectedStock,
  recordedAt: '2026-01-15T10:00:00.000Z',
});
