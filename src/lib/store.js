// Estado de la app (en memoria) sincronizado con la base de datos local.
import { useEffect, useState } from 'preact/hooks';
import * as db from './db.js';
import { outfitItemIds } from './outfit.js';
import { dayKey } from './catalog.js';

const state = {
  ready: false,
  items: [],
  outfits: [],
  wears: {}, // fecha -> { date, outfitId, itemIds, note }
  trips: [],
  settings: {},
};
const listeners = new Set();
let version = 0;
const emit = () => { version++; for (const l of listeners) l(); };

export function useStore() {
  const [, set] = useState(0);
  const seen = version; // versión con la que se ha pintado
  useEffect(() => {
    const l = () => set((n) => n + 1);
    listeners.add(l);
    // si el estado cambió entre el pintado y la suscripción (p. ej. al arrancar), repintar
    if (version !== seen) l();
    return () => listeners.delete(l);
  }, []);
  return state;
}
export const getState = () => state;

export async function loadAll() {
  const [items, outfits, wears, trips, settings] = await Promise.all([
    db.getAll('items'), db.getAll('outfits'), db.getAll('wears'), db.getAll('trips'), db.get('kv', 'settings'),
  ]);
  state.items = items.sort((a, b) => b.createdAt - a.createdAt);
  state.outfits = outfits.sort((a, b) => b.createdAt - a.createdAt);
  state.wears = Object.fromEntries(wears.map((w) => [w.date, w]));
  state.trips = trips.sort((a, b) => (a.start || '').localeCompare(b.start || ''));
  state.settings = settings?.value || {};
  state.ready = true;
  emit();
}

export const byId = () => Object.fromEntries(state.items.map((i) => [i.id, i]));

// ---------- Ajustes ----------
export async function updateSettings(patch) {
  state.settings = { ...state.settings, ...patch };
  await db.put('kv', { key: 'settings', value: state.settings });
  emit();
}

// ---------- Prendas ----------
export async function saveItem(item) {
  item.updatedAt = Date.now();
  if (!item.createdAt) item.createdAt = Date.now();
  await db.put('items', item);
  const i = state.items.findIndex((x) => x.id === item.id);
  if (i >= 0) state.items[i] = item; else state.items.unshift(item);
  state.items = [...state.items];
  emit();
  return item;
}

export const itemImageIds = (it) => [it.front, it.back, it.frontThumb, it.backThumb, it.frontOrig, it.backOrig];

export async function deleteItem(id) {
  const it = state.items.find((x) => x.id === id);
  if (!it) return;
  await db.del('items', id);
  await db.deleteImages(itemImageIds(it));
  state.items = state.items.filter((x) => x.id !== id);
  // quitarla de los looks y maletas
  for (const o of state.outfits) {
    if (o.layers.some((l) => l.itemId === id)) {
      o.layers = o.layers.filter((l) => l.itemId !== id);
      if (o.layers.length) await db.put('outfits', o); else await deleteOutfit(o.id, { silent: true });
    }
  }
  state.outfits = state.outfits.filter((o) => o.layers.length);
  for (const t of state.trips) {
    if ((t.itemIds || []).includes(id)) {
      t.itemIds = t.itemIds.filter((x) => x !== id);
      await db.put('trips', t);
    }
  }
  emit();
}

// ---------- Looks ----------
export async function saveOutfit(o) {
  o.updatedAt = Date.now();
  if (!o.createdAt) o.createdAt = Date.now();
  if (!o.id) o.id = db.uid();
  await db.put('outfits', o);
  const i = state.outfits.findIndex((x) => x.id === o.id);
  if (i >= 0) state.outfits[i] = o; else state.outfits.unshift(o);
  state.outfits = [...state.outfits];
  emit();
  return o;
}

export async function deleteOutfit(id, { silent } = {}) {
  await db.del('outfits', id);
  state.outfits = state.outfits.filter((o) => o.id !== id);
  for (const t of state.trips) {
    if ((t.outfitIds || []).includes(id)) {
      t.outfitIds = t.outfitIds.filter((x) => x !== id);
      await db.put('trips', t);
    }
  }
  if (!silent) emit();
}

// ---------- Calendario ----------
export async function setWear(date, { outfitId = null, itemIds = [], note = '' }) {
  const o = outfitId && state.outfits.find((x) => x.id === outfitId);
  const ids = o ? outfitItemIds(o) : itemIds;
  const w = { date, outfitId: o ? outfitId : null, itemIds: ids, note, at: Date.now() };
  await db.put('wears', w);
  state.wears = { ...state.wears, [date]: w };
  emit();
  return w;
}

export async function clearWear(date) {
  await db.del('wears', date);
  const { [date]: _, ...rest } = state.wears;
  state.wears = rest;
  emit();
}

// Veces que se ha puesto cada prenda (hasta hoy) y último día
export function wearStats() {
  const today = dayKey();
  const count = {}, last = {};
  for (const w of Object.values(state.wears)) {
    if (w.date > today) continue;
    for (const id of w.itemIds || []) {
      count[id] = (count[id] || 0) + 1;
      if (!last[id] || last[id] < w.date) last[id] = w.date;
    }
  }
  return { count, last };
}

export function outfitWearCount(id) {
  const today = dayKey();
  return Object.values(state.wears).filter((w) => w.outfitId === id && w.date <= today).length;
}

// ---------- Maletas ----------
export async function saveTrip(t) {
  if (!t.id) t.id = db.uid();
  if (!t.createdAt) t.createdAt = Date.now();
  await db.put('trips', t);
  const i = state.trips.findIndex((x) => x.id === t.id);
  if (i >= 0) state.trips[i] = t; else state.trips.push(t);
  state.trips = [...state.trips].sort((a, b) => (a.start || '').localeCompare(b.start || ''));
  emit();
  return t;
}

export async function deleteTrip(id) {
  await db.del('trips', id);
  state.trips = state.trips.filter((t) => t.id !== id);
  emit();
}

// ---------- Avisos ----------
let toastState = null;
const toastListeners = new Set();
export function toast(text, opts = {}) {
  toastState = { text, id: Date.now(), ...opts };
  for (const l of toastListeners) l(toastState);
}
export function useToast() {
  const [t, setT] = useState(toastState);
  useEffect(() => {
    toastListeners.add(setT);
    setT(toastState);
    return () => toastListeners.delete(setT);
  }, []);
  return t;
}
