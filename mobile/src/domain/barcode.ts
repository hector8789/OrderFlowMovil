/** Un UPC-A es un EAN-13 con un cero al inicio, y cada teléfono lo reporta de una forma. */
const normalize = (code: string): string => {
  const trimmed = code.trim();
  return /^\d+$/.test(trimmed) ? trimmed.replace(/^0+/, '') : trimmed.toUpperCase();
};

/** Acepta el código de barras o un QR cuyo contenido sea el código o el SKU. */
export function findByScannedCode<T extends { barcode: string; sku: string }>(
  products: readonly T[],
  code: string,
): T | undefined {
  const target = normalize(code);
  if (!target) return undefined;
  return products.find(({ barcode, sku }) => normalize(barcode) === target || normalize(sku) === target);
}
