// Fotos de una prenda: procesar, guardar y recuperar para retocar.
import { cutout } from './bg.js';
import { canvas, trimCanvas, alphaBounds, scaleCanvas, exportCutout, toBlob, loadImage, flattenToJpeg } from './images.js';
import { saveImage, imageBlob, deleteImages } from './db.js';
import { dominantColors } from './colors.js';

const CUT_MAX = 1000;
const THUMB_MAX = 420;

export const processFile = (file, opts) => cutout(file, opts);

// Recorta el espacio vacío y calcula proporción y colores
export function finalize(side) {
  const b = alphaBounds(side.cut);
  const trimmed = trimCanvas(side.cut);
  let crop = { x: 0, y: 0, w: side.cut.width, h: side.cut.height };
  if (b) {
    const pad = Math.round(Math.max(b.w, b.h) * 0.03);
    const x = Math.max(0, b.x - pad), y = Math.max(0, b.y - pad);
    crop = { x, y, w: Math.min(side.cut.width - x, b.w + pad * 2), h: Math.min(side.cut.height - y, b.h + pad * 2) };
  }
  return { trimmed, crop, aspect: trimmed.width / trimmed.height };
}

export async function saveSide(side) {
  const { trimmed, crop, aspect } = finalize(side);
  const full = scaleCanvas(trimmed, CUT_MAX);
  const thumb = scaleCanvas(trimmed, THUMB_MAX);
  const [img, th, orig] = await Promise.all([
    exportCutout(full).then(saveImage),
    exportCutout(thumb, 0.8).then(saveImage),
    toBlob(side.orig, 'image/jpeg', 0.84).then(saveImage),
  ]);
  return { img, thumb: th, orig, crop, aspect };
}

export function colorsOf(side) {
  return dominantColors(finalize(side).trimmed);
}

export function aiImage(side) {
  return flattenToJpeg(finalize(side).trimmed, 768);
}

// Reconstruye {orig, cut} a tamaño original a partir de lo guardado, para retocar otra vez
export async function loadSide(item, which = 'front') {
  const origId = which === 'back' ? item.backOrig : item.frontOrig;
  const cutId = which === 'back' ? item.back : item.front;
  const crop = which === 'back' ? item.backCrop : item.frontCrop;
  const [ob, cb] = await Promise.all([imageBlob(origId), imageBlob(cutId)]);
  if (!ob || !cb) return null;
  const [oi, ci] = await Promise.all([blobImg(ob), blobImg(cb)]);
  const orig = canvas(oi.naturalWidth, oi.naturalHeight);
  orig.getContext('2d').drawImage(oi, 0, 0);
  const cut = canvas(orig.width, orig.height);
  const c = crop || { x: 0, y: 0, w: orig.width, h: orig.height };
  cut.getContext('2d').drawImage(ci, c.x, c.y, c.w, c.h);
  return { orig, cut, engine: 'guardada' };
}

async function blobImg(b) {
  const url = URL.createObjectURL(b);
  try { return await loadImage(url); } finally { setTimeout(() => URL.revokeObjectURL(url), 1000); }
}

// Sustituye las imágenes de una cara de la prenda (borrando las anteriores)
export async function replaceSide(item, which, side) {
  const saved = await saveSide(side);
  const old = which === 'back'
    ? [item.back, item.backThumb, item.backOrig]
    : [item.front, item.frontThumb, item.frontOrig];
  if (which === 'back') {
    Object.assign(item, { back: saved.img, backThumb: saved.thumb, backOrig: saved.orig, backCrop: saved.crop, backAspect: saved.aspect });
  } else {
    Object.assign(item, { front: saved.img, frontThumb: saved.thumb, frontOrig: saved.orig, frontCrop: saved.crop, aspect: saved.aspect });
  }
  await deleteImages(old);
  return item;
}

export async function removeBack(item) {
  await deleteImages([item.back, item.backThumb, item.backOrig]);
  delete item.back; delete item.backThumb; delete item.backOrig; delete item.backCrop; delete item.backAspect;
  return item;
}
