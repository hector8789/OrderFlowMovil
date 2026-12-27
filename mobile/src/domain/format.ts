const currency = new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' });
const dateTime = new Intl.DateTimeFormat('es-MX', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

export const formatMoney = (cents: number): string => currency.format(cents / 100);
export const formatDateTime = (iso: string): string => dateTime.format(new Date(iso));

export const formatOrders = (count: number): string => (count === 1 ? '1 pedido' : `${count} pedidos`);

/** Para buscar sin distinguir mayúsculas ni acentos. */
export const normalizeText = (text: string): string =>
  text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

export const formatPieces = (count: number): string => (count === 1 ? '1 pieza' : `${count} piezas`);

export function formatAvailability(available: number): string {
  if (available === 0) return 'Agotado';
  return available === 1 ? '1 disponible' : `${available} disponibles`;
}
