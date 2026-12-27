import { draft } from '@/testing/fixtures';
import { availableStock, reservedQuantities } from '../availability';
import { acceptServerTerms, type OrderIssue } from '../order-draft';

const water = { productId: 'water', name: 'Agua', quantity: 2, unitPriceCents: 500, taxRateBps: 0 };
const issue = (overrides: Partial<OrderIssue>): OrderIssue => ({
  productId: 'coffee',
  reason: 'INSUFFICIENT_STOCK',
  availableQuantity: 1,
  unitPriceCents: 1000,
  taxRateBps: 1600,
  ...overrides,
});

describe('acceptServerTerms', () => {
  const original = draft('a', { items: [...draft('a').items, water] });

  test('baja la cantidad a lo disponible sin tocar las demás partidas ni el id', () => {
    const adjusted = acceptServerTerms(original, [issue({})]);
    expect(adjusted.id).toBe('a');
    expect(adjusted.items.map(({ productId, quantity }) => [productId, quantity])).toEqual([['coffee', 1], ['water', 2]]);
  });

  test('un cambio de precio actualiza el precio pero no aumenta la cantidad', () => {
    const [coffee] = acceptServerTerms(original, [
      issue({ reason: 'PRICE_CHANGED', availableQuantity: 50, unitPriceCents: 1200 }),
    ]).items;
    expect(coffee).toMatchObject({ quantity: 4, unitPriceCents: 1200 });
  });

  test('quita lo que ya no se puede surtir', () => {
    expect(acceptServerTerms(original, [issue({ availableQuantity: 0 })]).items).toEqual([water]);
  });
});

test('los pedidos sin enviar apartan existencias en el teléfono', () => {
  const reserved = reservedQuantities([draft('a'), draft('b')]);
  expect(availableStock({ id: 'coffee', stock: 10 }, reserved)).toBe(2);
  expect(availableStock({ id: 'coffee', stock: 5 }, reserved)).toBe(0);
  expect(availableStock({ id: 'water', stock: 5 }, reserved)).toBe(5);
});
