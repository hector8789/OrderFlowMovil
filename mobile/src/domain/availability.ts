import type { Operation } from './operation';

/** Efecto acumulado sobre un producto: un conteo fija la base; lo demás suma o resta. */
interface StockEffect {
  countedStock: number | null;
  delta: number;
}

/**
 * Aplica en orden las operaciones que todavía no llegan al servidor. Se calcula
 * en vez de modificar la caché: si una se descarta, su efecto desaparece solo.
 */
export function pendingStockEffects(operations: readonly Operation[]): Map<string, StockEffect> {
  const effects = new Map<string, StockEffect>();
  const add = (productId: string, change: number) => {
    const current = effects.get(productId) ?? { countedStock: null, delta: 0 };
    effects.set(productId, { ...current, delta: current.delta + change });
  };

  for (const { kind, payload } of operations) {
    if (kind === 'createOrder') {
      payload.items.forEach((item) => add(item.productId, -item.quantity));
    } else if (payload.kind === 'COUNT') {
      effects.set(payload.productId, { countedStock: payload.quantity, delta: 0 });
    } else {
      add(payload.productId, payload.kind === 'RECEIPT' ? payload.quantity : -payload.quantity);
    }
  }
  return effects;
}

/** Existencia que el vendedor puede prometer: la del servidor más lo que falta enviar. */
export function availableStock(
  product: { id: string; stock: number },
  effects: ReadonlyMap<string, StockEffect>,
): number {
  const effect = effects.get(product.id);
  if (!effect) return product.stock;
  return Math.max(0, (effect.countedStock ?? product.stock) + effect.delta);
}
