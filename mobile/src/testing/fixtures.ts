import type { OrderDraft } from '@/domain/order-draft';

export const draft = (id: string, overrides: Partial<OrderDraft> = {}): OrderDraft => ({
  id,
  customerId: 'customer-1',
  customerName: 'Hotel Mirador',
  placedAt: '2026-01-15T10:00:00.000Z',
  items: [{ productId: 'coffee', name: 'Café', quantity: 4, unitPriceCents: 1000, taxRateBps: 1600 }],
  ...overrides,
});
