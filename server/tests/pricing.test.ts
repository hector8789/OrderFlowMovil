import { expect, test } from 'vitest';
import { calculateTotals } from '../src/domain/pricing.ts';

// Los mismos casos están en mobile/src/domain/__tests__/pricing.test.ts.
test('suma partidas con distinta tasa y redondea el impuesto por partida', () => {
  expect(
    calculateTotals([
      { quantity: 3, unitPriceCents: 1490, taxRateBps: 1600 },
      { quantity: 1, unitPriceCents: 333, taxRateBps: 1600 },
      { quantity: 2, unitPriceCents: 2890, taxRateBps: 0 },
    ]),
  ).toEqual({ subtotalCents: 10_583, taxCents: 768, totalCents: 11_351 });
});

test('un pedido vacío vale cero', () => {
  expect(calculateTotals([])).toEqual({ subtotalCents: 0, taxCents: 0, totalCents: 0 });
});
