export type MovementKind = 'RECEIPT' | 'LOSS' | 'COUNT';

/** Cambio de inventario tal como lo capturó el vendedor. */
export interface MovementDraft {
  /** UUID generado en el teléfono; es la clave de idempotencia en el servidor. */
  id: string;
  productId: string;
  productName: string;
  kind: MovementKind;
  quantity: number;
  /** Existencia que mostraba el teléfono. En un conteo, el servidor la compara con la actual. */
  expectedStock: number;
  recordedAt: string;
}

export interface MovementConflict {
  reason: 'INSUFFICIENT_STOCK' | 'STOCK_CHANGED';
  currentStock: number;
}

/**
 * Lo que se enviará si el vendedor insiste después de ver la existencia actual.
 * Devuelve null cuando ya no hay nada que registrar.
 */
export function acceptCurrentStock(draft: MovementDraft, { currentStock }: MovementConflict): MovementDraft | null {
  const quantity = draft.kind === 'LOSS' ? Math.min(draft.quantity, currentStock) : draft.quantity;
  if (draft.kind === 'LOSS' && quantity === 0) return null;
  return { ...draft, quantity, expectedStock: currentStock };
}
