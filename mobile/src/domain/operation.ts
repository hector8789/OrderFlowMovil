import type { OrderDraft, OrderIssue } from './order-draft';
import type { MovementConflict, MovementDraft } from './stock-movement';

/** Todo lo que se puede hacer sin conexión. Cada operación lleva su propio id de idempotencia. */
export type Operation =
  | { kind: 'createOrder'; payload: OrderDraft }
  | { kind: 'recordMovement'; payload: MovementDraft };

/** Respuesta del servidor cuando los datos con que se capturó la operación ya cambiaron. */
export type Conflict = OrderIssue[] | MovementConflict;
