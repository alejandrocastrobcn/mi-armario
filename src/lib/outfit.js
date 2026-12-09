// Looks: generador "Sorpréndeme" y composición automática tipo flat-lay.
import { harmony } from './colors.js';

export const SLOTS = ['outer', 'top', 'bottom', 'dress', 'shoes', 'bag', 'accessory'];
export const BOARD_RATIO = 1.25; // alto/ancho del lienzo (4:5, como Instagram)

export const BOARD_BGS = [
  { key: 'lino', label: 'Lino', color: '#efe7dc' },
  { key: 'blanco', label: 'Blanco', color: '#fbfaf7' },
  { key: 'arena', label: 'Arena', color: '#e4d3bd' },
  { key: 'salvia', label: 'Salvia', color: '#d7dece' },
  { key: 'rosa', label: 'Rosa palo', color: '#f0dcd5' },
  { key: 'noche', label: 'Noche', color: '#2b2723' },
];
// Fondo del tablero: color liso con un brillo suave arriba (como luz de ventana)
export const boardStyle = (bg) => ({
  backgroundColor: boardColor(bg),
  backgroundImage: `radial-gradient(90% 70% at 45% 30%, rgba(255, 255, 255, ${bg === 'noche' ? 0.06 : 0.38}), transparent 70%)`,
});
export const boardColor = (key) => (BOARD_BGS.find((b) => b.key === key) || BOARD_BGS[0]).color;

export const outfitItemIds = (o) => [...new Set((o?.layers || []).map((l) => l.itemId))];

const fitsSeason = (it, seasons) => !seasons || !seasons.length || !it.seasons?.length || it.seasons.some((s) => seasons.includes(s));
const fitsStyle = (it, style) => !style || !it.styles?.length || it.styles.includes(style);
const pick = (arr) => (arr.length ? arr[Math.floor(Math.random() * arr.length)] : null);

function pools(items, { seasons, style, includeWish }) {
  const base = items.filter((i) => i.status !== 'wish' || includeWish);
  const out = {};
  for (const slot of SLOTS) {
    const all = base.filter((i) => i.category === slot);
    let p = all.filter((i) => fitsSeason(i, seasons) && fitsStyle(i, style));
    if (!p.length) p = all.filter((i) => fitsSeason(i, seasons));
    if (!p.length) p = all;
    out[slot] = p;
  }
  return out;
}

// Devuelve { top: id, bottom: id, ... } o null si no hay ropa suficiente
export function generateOutfit(items, opts = {}) {
  const { locked = {}, needOuter = null, recent = new Set(), avoid = new Set() } = opts;
  const P = pools(items, opts);
  const byId = Object.fromEntries(items.map((i) => [i.id, i]));
  const canSeparates = (P.top.length || locked.top) && (P.bottom.length || locked.bottom);
  const canDress = P.dress.length || locked.dress;
  if (!canSeparates && !canDress) return null;

  let best = null;
  for (let n = 0; n < 80; n++) {
    const s = {};
    let useDress;
    if (locked.dress || (opts.base === 'dress' && canDress)) useDress = true;
    else if (locked.top || locked.bottom || (opts.base === 'separates' && canSeparates)) useDress = false;
    else if (canDress && canSeparates) useDress = Math.random() < Math.min(0.45, P.dress.length / (P.dress.length + Math.min(P.top.length, P.bottom.length)) + 0.1);
    else useDress = !!canDress;

    if (useDress) s.dress = locked.dress || pick(P.dress)?.id;
    else {
      s.top = locked.top || pick(P.top)?.id;
      s.bottom = locked.bottom || pick(P.bottom)?.id;
    }
    const wantOuter = locked.outer || (needOuter === true ? P.outer.length > 0 : needOuter === null ? Math.random() < 0.3 : false);
    if (wantOuter && (locked.outer || P.outer.length)) s.outer = locked.outer || pick(P.outer)?.id;
    if (locked.shoes || P.shoes.length) s.shoes = locked.shoes || pick(P.shoes)?.id;
    if (locked.bag || (P.bag.length && Math.random() < 0.7)) s.bag = locked.bag || pick(P.bag)?.id;
    if (locked.accessory || (P.accessory.length && Math.random() < 0.35)) s.accessory = locked.accessory || pick(P.accessory)?.id;

    for (const k of Object.keys(s)) if (!s[k]) delete s[k];
    const ids = Object.values(s);
    const its = ids.map((id) => byId[id]).filter(Boolean);
    const main = its.filter((i) => ['top', 'bottom', 'dress', 'outer'].includes(i.category));
    let score = harmony(its.filter((i) => i.category !== 'accessory').map((i) => i.colors));
    // estilo en común entre las prendas principales
    const styleSets = main.map((i) => i.styles || []).filter((x) => x.length);
    if (styleSets.length >= 2 && styleSets[0].some((st) => styleSets.every((ss) => ss.includes(st)))) score += 0.12;
    score += 0.06 * its.filter((i) => i.favorite).length;
    score -= 0.18 * its.filter((i) => recent.has(i.id) && !Object.values(locked).includes(i.id)).length;
    if (avoid.has(ids.slice().sort().join('|'))) score -= 0.5;
    score += Math.random() * 0.3;
    if (!best || score > best.score) best = { slots: s, score };
  }
  return best.slots;
}

export const comboKey = (slots) => Object.values(slots).filter(Boolean).sort().join('|');

// Cajas (en unidades del ancho del lienzo; alto total = BOARD_RATIO) para cada hueco
const BOXES_SEPARATES = {
  outer: [0.31, 0.38, 0.5, 0.6, -4],
  bottom: [0.43, 0.82, 0.42, 0.6, 1],
  top: [0.43, 0.33, 0.48, 0.46, -1],
  bag: [0.8, 0.63, 0.3, 0.32, 3],
  shoes: [0.79, 1.06, 0.32, 0.24, -5],
  accessory: [0.8, 0.2, 0.26, 0.24, 4],
};
const BOXES_DRESS = {
  outer: [0.3, 0.5, 0.52, 0.72, -4],
  dress: [0.43, 0.6, 0.52, 1.02, 0],
  bag: [0.8, 0.63, 0.3, 0.32, 3],
  shoes: [0.79, 1.06, 0.32, 0.24, -5],
  accessory: [0.8, 0.2, 0.26, 0.24, 4],
};
const Z = ['outer', 'bottom', 'top', 'dress', 'shoes', 'bag', 'accessory'];

export function autoLayout(slots, byId) {
  const boxes = slots.dress ? BOXES_DRESS : BOXES_SEPARATES;
  const layers = [];
  for (const slot of Z) {
    const id = slots[slot];
    const it = id && byId[id];
    if (!it) continue;
    const box = boxes[slot] || BOXES_SEPARATES[slot];
    if (!box) continue;
    const [cx, cy, bw, bh, rot] = box;
    const aspect = it.aspect || 0.8;
    const w = Math.min(bw, bh * aspect);
    layers.push({ itemId: id, side: 'front', x: cx, y: cy / BOARD_RATIO, w, r: rot });
  }
  return layers;
}

// Para looks sueltos (lista de prendas), deduce los huecos
export function slotsFromItems(ids, byId) {
  const s = {};
  for (const id of ids) {
    const it = byId[id];
    if (!it) continue;
    if (!s[it.category]) s[it.category] = id;
  }
  if (s.dress) { delete s.top; delete s.bottom; }
  return s;
}

export function layoutFromItems(ids, byId) {
  const slots = slotsFromItems(ids, byId);
  const layers = autoLayout(slots, byId);
  // prendas que no han cabido en un hueco: en una columna a la izquierda
  const used = new Set(layers.map((l) => l.itemId));
  let y = 0.12;
  for (const id of ids) {
    if (used.has(id) || !byId[id]) continue;
    layers.push({ itemId: id, side: 'front', x: 0.14, y, w: 0.2, r: 0 });
    y += 0.18;
  }
  return layers;
}
