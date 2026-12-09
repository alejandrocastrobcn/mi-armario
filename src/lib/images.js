// Utilidades de imagen: cargar fotos (respetando la orientación), redimensionar, recortar bordes vacíos y exportar.

export function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  return c;
}

export function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('No se pudo leer la imagen'));
    img.src = src;
  });
}

// Carga un archivo/blob en un canvas, con el lado mayor como máximo `max` px.
// <img> aplica la orientación EXIF de las fotos del móvil.
export async function fileToCanvas(file, max = 1600) {
  const url = URL.createObjectURL(file);
  try {
    const img = await loadImage(url);
    const w = img.naturalWidth, h = img.naturalHeight;
    const s = Math.min(1, max / Math.max(w, h));
    const c = canvas(w * s, h * s);
    const ctx = c.getContext('2d');
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, c.width, c.height);
    return c;
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function blobToCanvas(blob, max = 4000) { return fileToCanvas(blob, max); }

export function toBlob(c, type = 'image/png', quality = 0.9) {
  return new Promise((resolve, reject) =>
    c.toBlob((b) => (b ? resolve(b) : reject(new Error('No se pudo exportar la imagen'))), type, quality),
  );
}

let webpOK = null;
async function supportsWebpAlpha() {
  if (webpOK !== null) return webpOK;
  try {
    const b = await toBlob(canvas(2, 2), 'image/webp', 0.8);
    webpOK = b.type === 'image/webp';
  } catch { webpOK = false; }
  return webpOK;
}

// Exporta un recorte con transparencia en el formato más ligero disponible
export async function exportCutout(c, quality = 0.86) {
  if (await supportsWebpAlpha()) return toBlob(c, 'image/webp', quality);
  return toBlob(c, 'image/png');
}

export function scaleCanvas(src, max) {
  const s = Math.min(1, max / Math.max(src.width, src.height));
  if (s === 1) return src;
  const c = canvas(src.width * s, src.height * s);
  const ctx = c.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(src, 0, 0, c.width, c.height);
  return c;
}

// Caja que contiene los píxeles visibles (alfa > umbral)
export function alphaBounds(c, threshold = 12) {
  const ctx = c.getContext('2d', { willReadFrequently: true });
  const { data, width, height } = ctx.getImageData(0, 0, c.width, c.height);
  let x0 = width, y0 = height, x1 = -1, y1 = -1;
  for (let y = 0; y < height; y++) {
    const row = y * width * 4;
    for (let x = 0; x < width; x++) {
      if (data[row + x * 4 + 3] > threshold) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
    }
  }
  if (x1 < 0) return null;
  return { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}

// Recorta el espacio transparente sobrante, deja un pequeño margen
export function trimCanvas(c, padRatio = 0.03) {
  const b = alphaBounds(c);
  if (!b) return c;
  const pad = Math.round(Math.max(b.w, b.h) * padRatio);
  const x = Math.max(0, b.x - pad), y = Math.max(0, b.y - pad);
  const w = Math.min(c.width - x, b.w + pad * 2), h = Math.min(c.height - y, b.h + pad * 2);
  const out = canvas(w, h);
  out.getContext('2d').drawImage(c, x, y, w, h, 0, 0, w, h);
  return out;
}

// Porcentaje de píxeles visibles (para avisar si la IA no ha encontrado la prenda)
export function visibleRatio(c) {
  const small = scaleCanvas(c, 96);
  const { data } = small.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, small.width, small.height);
  let n = 0;
  for (let i = 3; i < data.length; i += 4) if (data[i] > 128) n++;
  return n / (data.length / 4);
}

// Pone la prenda sobre fondo liso (para enviarla a la IA de etiquetas)
export async function flattenToJpeg(c, max = 768, bg = '#ffffff') {
  const s = scaleCanvas(c, max);
  const out = canvas(s.width, s.height);
  const ctx = out.getContext('2d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, out.width, out.height);
  ctx.drawImage(s, 0, 0);
  return toBlob(out, 'image/jpeg', 0.85);
}

export function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).split(',')[1]);
    r.onerror = () => reject(r.error);
    r.readAsDataURL(blob);
  });
}
