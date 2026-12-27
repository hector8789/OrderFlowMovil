export interface PricedLine {
  quantity: number;
  unitPriceCents: number;
  taxRateBps: number;
}

export interface Totals {
  subtotalCents: number;
  taxCents: number;
  totalCents: number;
}

/**
 * El impuesto se redondea por partida, igual que en `mobile/src/domain/pricing.ts`.
 * Las dos copias deben coincidir: el vendedor ve este total antes de tener conexión.
 */
export function calculateTotals(lines: readonly PricedLine[]): Totals {
  let subtotalCents = 0;
  let taxCents = 0;
  for (const line of lines) {
    const lineCents = line.quantity * line.unitPriceCents;
    subtotalCents += lineCents;
    taxCents += Math.round((lineCents * line.taxRateBps) / 10_000);
  }
  return { subtotalCents, taxCents, totalCents: subtotalCents + taxCents };
}
