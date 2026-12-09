// Paleta de colores con nombre, detección de colores dominantes y armonía entre prendas.

// neutral: combina con todo. hue: tono en grados (para armonías)
export const COLORS = [
  { key: 'negro', label: 'Negro', hex: '#1f1d1c', neutral: true },
  { key: 'blanco', label: 'Blanco', hex: '#f6f4ee', neutral: true },
  { key: 'crudo', label: 'Crudo', hex: '#ece2cf', neutral: true },
  { key: 'gris', label: 'Gris', hex: '#9b9a97', neutral: true },
  { key: 'beige', label: 'Beige', hex: '#d8c3a1', neutral: true },
  { key: 'camel', label: 'Camel', hex: '#b98a57', neutral: true },
  { key: 'marron', label: 'Marrón', hex: '#6a4a33', neutral: true },
  { key: 'marino', label: 'Azul marino', hex: '#22304f', neutral: true },
  { key: 'vaquero', label: 'Vaquero', hex: '#4f6e93', neutral: true },
  { key: 'caqui', label: 'Caqui', hex: '#7f7a4e', neutral: true },
  { key: 'azul', label: 'Azul', hex: '#2f63b8', hue: 218 },
  { key: 'celeste', label: 'Celeste', hex: '#a7c8e6', hue: 205 },
  { key: 'turquesa', label: 'Turquesa', hex: '#2aa3a0', hue: 178 },
  { key: 'verde', label: 'Verde', hex: '#3f7d4c', hue: 135 },
  { key: 'salvia', label: 'Verde salvia', hex: '#9fae8e', hue: 95 },
  { key: 'amarillo', label: 'Amarillo', hex: '#eac43c', hue: 48 },
  { key: 'mostaza', label: 'Mostaza', hex: '#c69a22', hue: 42 },
  { key: 'naranja', label: 'Naranja', hex: '#e07a35', hue: 25 },
  { key: 'teja', label: 'Teja', hex: '#b6593a', hue: 15 },
  { key: 'rojo', label: 'Rojo', hex: '#c22f2f', hue: 2 },
  { key: 'burdeos', label: 'Burdeos', hex: '#6e1f2c', hue: 350 },
  { key: 'rosa', label: 'Rosa', hex: '#eaa3b6', hue: 345 },
  { key: 'fucsia', label: 'Fucsia', hex: '#cf3f7f', hue: 330 },
  { key: 'lila', label: 'Lila', hex: '#b7a2d4', hue: 270 },
  { key: 'morado', label: 'Morado', hex: '#5f3a92', hue: 275 },
  { key: 'dorado', label: 'Dorado', hex: '#c8a24c', neutral: true },
  { key: 'plateado', label: 'Plateado', hex: '#c3c4c9', neutral: true },
  { key: 'estampado', label: 'Estampado', hex: 'conic-gradient(#e07a35,#eac43c,#3f7d4c,#2f63b8,#cf3f7f,#e07a35)', pattern: true },
];
export const COLOR = Object.fromEntries(COLORS.map((c) => [c.key, c]));
export const colorLabel = (k) => COLOR[k]?.label?.toLowerCase() || k;

// Adjetivo de color para nombres automáticos ("Camiseta blanca")
const ADJ = {
  negro: ['negro', 'negra'], blanco: ['blanco', 'blanca'], crudo: ['crudo', 'cruda'], gris: ['gris', 'gris'],
  beige: ['beige', 'beige'], camel: ['camel', 'camel'], marron: ['marrón', 'marrón'], marino: ['azul marino', 'azul marino'],
  vaquero: ['vaquero', 'vaquera'], caqui: ['caqui', 'caqui'], azul: ['azul', 'azul'], celeste: ['celeste', 'celeste'],
  turquesa: ['turquesa', 'turquesa'], verde: ['verde', 'verde'], salvia: ['verde salvia', 'verde salvia'],
  amarillo: ['amarillo', 'amarilla'], mostaza: ['mostaza', 'mostaza'], naranja: ['naranja', 'naranja'], teja: ['teja', 'teja'],
  rojo: ['rojo', 'roja'], burdeos: ['burdeos', 'burdeos'], rosa: ['rosa', 'rosa'], fucsia: ['fucsia', 'fucsia'],
  lila: ['lila', 'lila'], morado: ['morado', 'morada'], dorado: ['dorado', 'dorada'], plateado: ['plateado', 'plateada'],
  estampado: ['estampado', 'estampada'],
};
const FEMININE = /^(prenda|camiseta|blusa|camisa|sudadera|falda|chaqueta|cazadora|blazer|gabardina|bandolera|mochila|cartera|riñonera|pulsera|gorra|bufanda|americana|rebeca|parka|bota|sandalia|zapatilla|bailarina|alpargata|gafas|leggings)/i;
const PLURAL = /(s)$/i;
export function autoName(type, colorKey) {
  if (!type) return '';
  if (!colorKey || !ADJ[colorKey]) return type;
  const fem = FEMININE.test(type);
  let adj = ADJ[colorKey][fem ? 1 : 0];
  if (PLURAL.test(type) && !/ /.test(adj) && !/(s|z)$/.test(adj) && !['beige', 'camel', 'caqui', 'mostaza', 'naranja', 'teja', 'burdeos', 'rosa', 'fucsia', 'lila', 'turquesa', 'celeste'].includes(colorKey)) {
    adj = /[aeiouáéó]$/.test(adj) ? adj + 's' : adj + 'es';
    if (adj.endsWith('ónes')) adj = adj.replace('ónes', 'ones');
  }
  return `${type} ${adj}`;
}

// ---------- Conversión de color ----------
function hexToRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function srgbToLinear(c) { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }
export function rgbToLab([r, g, b]) {
  const R = srgbToLinear(r), G = srgbToLinear(g), B = srgbToLinear(b);
  let x = (R * 0.4124 + G * 0.3576 + B * 0.1805) / 0.95047;
  let y = R * 0.2126 + G * 0.7152 + B * 0.0722;
  let z = (R * 0.0193 + G * 0.1192 + B * 0.9505) / 1.08883;
  const f = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  x = f(x); y = f(y); z = f(z);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}
const dist2 = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;
const PALETTE_LAB = COLORS.filter((c) => !c.pattern).map((c) => ({ key: c.key, lab: rgbToLab(hexToRgb(c.hex)) }));

export function nearestColor(rgb) {
  const lab = rgbToLab(rgb);
  let best = null, bd = Infinity;
  for (const p of PALETTE_LAB) {
    const d = dist2(lab, p.lab);
    if (d < bd) { bd = d; best = p.key; }
  }
  return best;
}

// Colores dominantes de una imagen recortada (con transparencia). Devuelve claves de la paleta.
export function dominantColors(canvas, max = 3) {
  const S = 72;
  const c = document.createElement('canvas');
  const scale = Math.min(1, S / Math.max(canvas.width, canvas.height));
  c.width = Math.max(1, Math.round(canvas.width * scale));
  c.height = Math.max(1, Math.round(canvas.height * scale));
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(canvas, 0, 0, c.width, c.height);
  const { data } = ctx.getImageData(0, 0, c.width, c.height);
  const px = [];
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] > 200) px.push(rgbToLab([data[i], data[i + 1], data[i + 2]]));
  }
  if (px.length < 10) return [];
  // k-means sencillo (k=4) en espacio Lab
  const k = Math.min(4, px.length);
  let cent = Array.from({ length: k }, (_, i) => px[Math.floor((i + 0.5) * px.length / k)].slice());
  let assign = new Array(px.length).fill(0);
  for (let it = 0; it < 10; it++) {
    for (let i = 0; i < px.length; i++) {
      let bi = 0, bd = Infinity;
      for (let j = 0; j < k; j++) { const d = dist2(px[i], cent[j]); if (d < bd) { bd = d; bi = j; } }
      assign[i] = bi;
    }
    const sum = Array.from({ length: k }, () => [0, 0, 0, 0]);
    for (let i = 0; i < px.length; i++) { const s = sum[assign[i]]; s[0] += px[i][0]; s[1] += px[i][1]; s[2] += px[i][2]; s[3]++; }
    cent = sum.map((s, j) => (s[3] ? [s[0] / s[3], s[1] / s[3], s[2] / s[3]] : cent[j]));
  }
  const counts = new Array(k).fill(0);
  for (const a of assign) counts[a]++;
  const shares = new Map();
  cent.forEach((lab, j) => {
    let best = null, bd = Infinity;
    for (const p of PALETTE_LAB) { const d = dist2(lab, p.lab); if (d < bd) { bd = d; best = p.key; } }
    shares.set(best, (shares.get(best) || 0) + counts[j] / px.length);
  });
  return [...shares.entries()].filter(([, s]) => s >= 0.12).sort((a, b) => b[1] - a[1]).slice(0, max).map(([key]) => key);
}

// ---------- Armonía ----------
function hueDiff(a, b) { const d = Math.abs(a - b) % 360; return d > 180 ? 360 - d : d; }

// Puntuación de 0 a 1 de lo bien que combinan los colores de varias prendas
export function harmony(colorLists) {
  const hues = [];
  let patterns = 0;
  for (const list of colorLists) {
    const main = (list || [])[0];
    if (!main) continue;
    const c = COLOR[main];
    if (!c) continue;
    if (c.pattern) { patterns++; continue; }
    if (!c.neutral) hues.push(c.hue);
  }
  let score = 1;
  if (patterns > 1) score -= 0.45; // dos estampados a la vez: arriesgado
  const uniq = [];
  for (const h of hues) if (!uniq.some((u) => hueDiff(u, h) < 18)) uniq.push(h);
  if (uniq.length === 2) {
    const d = hueDiff(uniq[0], uniq[1]);
    if (d <= 45) score -= 0.05; // análogos
    else if (d >= 150) score -= 0.12; // complementarios
    else score -= 0.4; // choque
  } else if (uniq.length >= 3) score -= 0.55 + 0.1 * (uniq.length - 3);
  if (patterns === 1 && uniq.length >= 2) score -= 0.2;
  return Math.max(0, score);
}

export function swatchStyle(key) {
  const c = COLOR[key];
  if (!c) return {};
  return { background: c.hex };
}
