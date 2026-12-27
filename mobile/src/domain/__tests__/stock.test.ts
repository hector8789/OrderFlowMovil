import { movement, orderOperation } from '@/testing/fixtures';
import { availableStock, pendingStockEffects } from '../availability';
import { findByScannedCode } from '../barcode';
import type { Operation } from '../operation';
import { acceptCurrentStock, type MovementDraft } from '../stock-movement';

const record = (payload: MovementDraft): Operation => ({ kind: 'recordMovement', payload });

describe('existencia con operaciones sin enviar', () => {
  // Cada pedido de prueba lleva 4 cafés.
  test.each<[string, Operation[], number]>([
    ['sin pendientes', [], 10],
    ['los pedidos apartan piezas', [orderOperation('a'), orderOperation('b')], 2],
    ['las entradas suman y las mermas restan', [record(movement('RECEIPT', 5)), record(movement('LOSS', 2))], 13],
    ['un conteo sustituye lo anterior', [orderOperation('a'), record(movement('COUNT', 20))], 20],
    ['lo capturado después del conteo sí cuenta', [record(movement('COUNT', 20)), orderOperation('a')], 16],
    ['nunca muestra negativos', [orderOperation('a'), orderOperation('b'), orderOperation('c')], 0],
  ])('%s', (_name, operations, expected) => {
    expect(availableStock({ id: 'coffee', stock: 10 }, pendingStockEffects(operations))).toBe(expected);
  });

  test('no afecta a otros productos', () => {
    expect(availableStock({ id: 'water', stock: 3 }, pendingStockEffects([orderOperation('a')]))).toBe(3);
  });
});

describe('acceptCurrentStock', () => {
  test('una merma se limita a lo que queda, y desaparece si no queda nada', () => {
    const loss = movement('LOSS', 5);
    expect(acceptCurrentStock(loss, { reason: 'INSUFFICIENT_STOCK', currentStock: 3 })).toMatchObject({ id: loss.id, quantity: 3 });
    expect(acceptCurrentStock(loss, { reason: 'INSUFFICIENT_STOCK', currentStock: 0 })).toBeNull();
  });

  test('un conteo conserva su cantidad y se compara contra la existencia nueva', () => {
    expect(acceptCurrentStock(movement('COUNT', 7), { reason: 'STOCK_CHANGED', currentStock: 6 })).toMatchObject({
      quantity: 7, expectedStock: 6,
    });
  });
});

describe('findByScannedCode', () => {
  const products = [
    { sku: 'OF-0001', barcode: '0036000291452' },
    { sku: 'OF-0002', barcode: '2000000000022' },
  ];

  test.each([
    ['EAN-13', '2000000000022', 'OF-0002'],
    ['UPC-A, que es el mismo código sin el cero inicial', '036000291452', 'OF-0001'],
    ['QR con el SKU, en minúsculas y con espacios', ' of-0002 ', 'OF-0002'],
  ])('reconoce %s', (_name, code, sku) => {
    expect(findByScannedCode(products, code)?.sku).toBe(sku);
  });

  test.each(['9999999999999', '', '000'])('no inventa un producto para "%s"', (code) => {
    expect(findByScannedCode(products, code)).toBeUndefined();
  });
});
