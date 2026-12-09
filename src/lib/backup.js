// Copia de seguridad: un único archivo .zip con los datos y todas las fotos.
import { zipSync, unzipSync, strToU8, strFromU8 } from 'fflate';
import { getAll, putMany, get } from './db.js';
import { dayKey } from './catalog.js';

const EXT = { 'image/webp': 'webp', 'image/png': 'png', 'image/jpeg': 'jpg' };
const MIME = { webp: 'image/webp', png: 'image/png', jpg: 'image/jpeg' };

export async function makeBackup(onProgress) {
  const [items, outfits, wears, trips, images, settings] = await Promise.all([
    getAll('items'), getAll('outfits'), getAll('wears'), getAll('trips'), getAll('images'), get('kv', 'settings'),
  ]);
  const safeSettings = { ...(settings?.value || {}) };
  delete safeSettings.apiKey; // la clave de Claude no viaja en la copia
  const files = {
    'mi-armario.json': strToU8(JSON.stringify({ app: 'mi-armario', version: 1, date: new Date().toISOString(), items, outfits, wears, trips, settings: safeSettings })),
  };
  let n = 0;
  for (const img of images) {
    const buf = new Uint8Array(await img.blob.arrayBuffer());
    files[`fotos/${img.id}.${EXT[img.blob.type] || 'bin'}`] = [buf, { level: 0 }];
    n++;
    if (onProgress && n % 10 === 0) onProgress(n / images.length);
  }
  const zipped = zipSync(files, { level: 6 });
  return new Blob([zipped], { type: 'application/zip' });
}

export const backupName = () => `mi-armario-${dayKey()}.zip`;

export async function restoreBackup(file) {
  const data = new Uint8Array(await file.arrayBuffer());
  const files = unzipSync(data);
  const jsonFile = files['mi-armario.json'];
  if (!jsonFile) throw new Error('Este archivo no es una copia de Mi Armario.');
  const json = JSON.parse(strFromU8(jsonFile));
  const images = [];
  for (const [name, buf] of Object.entries(files)) {
    const m = name.match(/^fotos\/([^.]+)\.(\w+)$/);
    if (!m) continue;
    const blob = new Blob([buf], { type: MIME[m[2]] || 'application/octet-stream' });
    images.push({ id: m[1], blob, type: blob.type, size: blob.size });
  }
  // Se fusiona con lo que haya: lo de la copia sustituye a lo que tenga el mismo id
  await putMany('images', images);
  await putMany('items', json.items || []);
  await putMany('outfits', json.outfits || []);
  await putMany('wears', json.wears || []);
  await putMany('trips', json.trips || []);
  const current = (await get('kv', 'settings'))?.value || {};
  await putMany('kv', [{ key: 'settings', value: { ...json.settings, ...current, apiKey: current.apiKey } }]);
  return { items: (json.items || []).length, outfits: (json.outfits || []).length, images: images.length };
}
