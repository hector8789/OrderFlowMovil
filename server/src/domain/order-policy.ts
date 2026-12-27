import type { Product } from './models.ts';

export interface RequestedItem {
  productId: string;
  quantity: number;
  expectedUnitPriceCents: number;
  expectedTaxRateBps: number;
}

export type OrderIssueReason = 'INSUFFICIENT_STOCK' | 'PRICE_CHANGED' | 'PRODUCT_UNAVAILABLE';

export interface OrderIssue {
  reason: OrderIssueReason;
  product: Product;
  requestedQuantity: number;
}

/**
 * Compara lo que el vendedor capturó (quizá hace horas, sin conexión) con el
 * estado actual. Una partida puede tener a la vez falta de stock y otro precio.
 */
export function findOrderIssues(
  items: ReadonlyArray<{ requested: RequestedItem; product: Product }>,
): OrderIssue[] {
  return items.flatMap(({ requested, product }) => {
    const issue = (reason: OrderIssueReason): OrderIssue => ({
      reason,
      product,
      requestedQuantity: requested.quantity,
    });
    if (!product.active) return [issue('PRODUCT_UNAVAILABLE')];

    const issues: OrderIssue[] = [];
    if (product.stock < requested.quantity) issues.push(issue('INSUFFICIENT_STOCK'));
    if (
      product.priceCents !== requested.expectedUnitPriceCents ||
      product.taxRateBps !== requested.expectedTaxRateBps
    ) {
      issues.push(issue('PRICE_CHANGED'));
    }
    return issues;
  });
}
