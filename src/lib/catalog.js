// Categorías, temporadas, estilos y textos que usa toda la app.

export const CATEGORIES = [
  { key: 'top', label: 'Arriba', long: 'Partes de arriba', types: ['Camiseta', 'Top', 'Blusa', 'Camisa', 'Jersey', 'Sudadera', 'Chaleco', 'Body'] },
  { key: 'bottom', label: 'Abajo', long: 'Partes de abajo', types: ['Vaqueros', 'Pantalón', 'Falda', 'Shorts', 'Leggings', 'Pantalón de vestir'] },
  { key: 'dress', label: 'Vestidos', long: 'Vestidos y monos', types: ['Vestido', 'Mono', 'Pichi', 'Conjunto'] },
  { key: 'outer', label: 'Abrigos', long: 'Abrigos y chaquetas', types: ['Abrigo', 'Chaqueta', 'Cazadora', 'Blazer', 'Gabardina', 'Plumífero', 'Cárdigan', 'Chubasquero'] },
  { key: 'shoes', label: 'Zapatos', long: 'Zapatos', types: ['Zapatillas', 'Botas', 'Botines', 'Sandalias', 'Tacones', 'Bailarinas', 'Mocasines', 'Alpargatas'] },
  { key: 'bag', label: 'Bolsos', long: 'Bolsos', types: ['Bolso', 'Bandolera', 'Mochila', 'Cartera', 'Capazo', 'Riñonera'] },
  { key: 'accessory', label: 'Complementos', long: 'Complementos', types: ['Cinturón', 'Collar', 'Pendientes', 'Pulsera', 'Gafas de sol', 'Pañuelo', 'Sombrero', 'Gorro', 'Bufanda', 'Reloj'] },
];
export const CAT = Object.fromEntries(CATEGORIES.map((c) => [c.key, c]));

export const SEASONS = [
  { key: 'primavera', label: 'Primavera' },
  { key: 'verano', label: 'Verano' },
  { key: 'otono', label: 'Otoño' },
  { key: 'invierno', label: 'Invierno' },
];
export const SEASON = Object.fromEntries(SEASONS.map((s) => [s.key, s]));

export const STYLES = [
  { key: 'casual', label: 'Casual' },
  { key: 'trabajo', label: 'Trabajo' },
  { key: 'elegante', label: 'Elegante' },
  { key: 'fiesta', label: 'Fiesta' },
  { key: 'deporte', label: 'Deporte' },
  { key: 'casa', label: 'Estar en casa' },
];
export const STYLE = Object.fromEntries(STYLES.map((s) => [s.key, s]));

// Estación del año en el hemisferio norte para una fecha
export function seasonOf(date = new Date()) {
  const m = date.getMonth() + 1, d = date.getDate();
  const md = m * 100 + d;
  if (md >= 321 && md < 621) return 'primavera';
  if (md >= 621 && md < 923) return 'verano';
  if (md >= 923 && md < 1221) return 'otono';
  return 'invierno';
}

export const euro = (n) =>
  n == null || isNaN(n) ? '' : new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR', maximumFractionDigits: n % 1 ? 2 : 0 }).format(n);

// Fechas en formato local AAAA-MM-DD (sin pasar por UTC)
export function dayKey(d = new Date()) {
  const y = d.getFullYear(), m = String(d.getMonth() + 1).padStart(2, '0'), dd = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${dd}`;
}
export function parseDay(key) {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
}
export const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
export const WEEKDAYS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
export function prettyDay(key, { weekday = true } = {}) {
  const d = parseDay(key);
  const base = `${d.getDate()} de ${MONTHS[d.getMonth()]}`;
  return weekday ? `${WEEKDAYS[d.getDay()]}, ${base}` : base;
}
// "Hoy", "Ayer" o "9 dic."
export function shortDay(key) {
  const today = dayKey(new Date());
  const n = daysBetween(key, today);
  if (n === 0) return 'Hoy';
  if (n === 1) return 'Ayer';
  const d = parseDay(key);
  const y = d.getFullYear() !== new Date().getFullYear() ? ` ${String(d.getFullYear()).slice(2)}` : '';
  return `${d.getDate()} ${MONTHS[d.getMonth()].slice(0, 3)}.${y}`;
}
export const cap = (t) => (t ? t[0].toUpperCase() + t.slice(1) : t);
export const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

export function daysBetween(aKey, bKey) {
  return Math.round((parseDay(bKey) - parseDay(aKey)) / 86400000);
}
