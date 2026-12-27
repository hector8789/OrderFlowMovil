import type { OrderDraft } from './order-draft';

/** Piezas ya comprometidas en pedidos que todavía no llegan al servidor, por producto. */
export function reservedQuantities(unsentDrafts: readonly OrderDraft[]): Map<string, number> {
  const reserved = new Map<string, number>();
  for (const draft of unsentDrafts) {
    for (const { productId, quantity } of draft.items) {
      reserved.set(productId, (reserved.get(productId) ?? 0) + quantity);
    }
  }
  return reserved;
}

/**
 * Existencia que el vendedor puede prometer. Se calcula en vez de modificar la
 * caché: si un pedido se descarta, sus piezas vuelven solas.
 */
export function availableStock(
  product: { id: string; stock: number },
  reserved: ReadonlyMap<string, number>,
): number {
  return Math.max(0, product.stock - (reserved.get(product.id) ?? 0));
}
