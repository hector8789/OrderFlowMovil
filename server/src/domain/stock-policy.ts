export type StockMovementKind = 'RECEIPT' | 'LOSS' | 'COUNT';
export type StockMovementConflictReason = 'INSUFFICIENT_STOCK' | 'STOCK_CHANGED';

export interface RequestedMovement {
  kind: StockMovementKind;
  quantity: number;
  /** Existencia que veía quien hizo el conteo. */
  expectedStock: number | null;
}

/**
 * Entradas y mermas son sumas y restas: dan el mismo resultado en cualquier
 * orden, así que solo chocan si faltan piezas. Un conteo reemplaza el valor, y
 * aplicarlo sobre una existencia distinta borraría las ventas hechas entretanto.
 */
export function resolveMovement(
  stock: number,
  { kind, quantity, expectedStock }: RequestedMovement,
): { delta: number } | { conflict: StockMovementConflictReason } {
  switch (kind) {
    case 'RECEIPT':
      return { delta: quantity };
    case 'LOSS':
      return quantity > stock ? { conflict: 'INSUFFICIENT_STOCK' } : { delta: -quantity };
    case 'COUNT':
      return stock === expectedStock ? { delta: quantity - stock } : { conflict: 'STOCK_CHANGED' };
  }
}
