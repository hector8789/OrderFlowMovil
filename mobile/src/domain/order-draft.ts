import type { PricedLine } from './pricing';

export interface DraftItem extends PricedLine {
  productId: string;
  name: string;
}

/** Pedido tal como lo capturó el vendedor. Guarda nombres y precios para poder mostrarse sin red. */
export interface OrderDraft {
  /** UUID generado en el teléfono; es la clave de idempotencia en el servidor. */
  id: string;
  customerId: string;
  customerName: string;
  placedAt: string;
  items: DraftItem[];
}

export type IssueReason = 'INSUFFICIENT_STOCK' | 'PRICE_CHANGED' | 'PRODUCT_UNAVAILABLE';

export interface OrderIssue {
  productId: string;
  reason: IssueReason;
  availableQuantity: number;
  unitPriceCents: number;
  taxRateBps: number;
}

/**
 * Ajusta el pedido a lo que el servidor puede surtir: baja cantidades, actualiza
 * precios y quita lo agotado. Conserva el id porque un conflicto no crea nada.
 */
export function acceptServerTerms(draft: OrderDraft, issues: readonly OrderIssue[]): OrderDraft {
  const items = draft.items.flatMap((item) => {
    const issue = issues.find((candidate) => candidate.productId === item.productId);
    if (!issue) return [item];
    const quantity = Math.min(item.quantity, issue.availableQuantity);
    if (quantity <= 0) return [];
    return [{ ...item, quantity, unitPriceCents: issue.unitPriceCents, taxRateBps: issue.taxRateBps }];
  });
  return { ...draft, items };
}
