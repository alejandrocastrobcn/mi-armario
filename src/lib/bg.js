// Quitar el fondo de las fotos.
// 1) IA en el propio móvil (modelo ISNet de IMG.LY sobre ONNX Runtime). La primera vez descarga el modelo.
// 2) Si la IA no está disponible (sin conexión la primera vez, móvil antiguo...), un método clásico
//    que funciona bien con la prenda extendida sobre una superficie lisa.
import { canvas, fileToCanvas, toBlob, blobToCanvas } from './images.js';

const WORK_MAX = 1280; // tamaño de trabajo: suficiente calidad y memoria contenida en iPhone

let imgly = null;
async function lib() {
  if (!imgly) imgly = await import('@imgly/background-removal');
  return imgly;
}

function config(onProgress) {
  let model = 'isnet_fp16';
  let publicPath;
  try {
    if (localStorage.getItem('ia-ligera') === '1') model = 'isnet_quint8';
    publicPath = localStorage.getItem('bg-public-path') || undefined; // solo para pruebas
  } catch {}
  const parts = new Map();
  return {
    model,
    ...(publicPath ? { publicPath } : {}),
    device: 'cpu',
    output: { format: 'image/png' },
    progress: (key, current, total) => {
      if (!onProgress) return;
      if (key.startsWith('fetch:')) {
        parts.set(key, [current, total]);
        let l = 0, t = 0;
        for (const [c, tt] of parts.values()) { l += c; t += tt; }
        onProgress({ phase: 'download', loaded: l, total: t });
      } else if (key.startsWith('compute:')) {
        onProgress({ phase: 'process' });
      }
    },
  };
}

export async function preloadAI(onProgress) {
  const { preload } = await lib();
  await preload(config(onProgress));
}

export async function aiCutout(origCanvas, onProgress) {
  const { removeBackground } = await lib();
  const input = await toBlob(origCanvas, 'image/jpeg', 0.92);
  const out = await removeBackground(input, config(onProgress));
  const cut = await blobToCanvas(out, Math.max(origCanvas.width, origCanvas.height));
  if (cut.width !== origCanvas.width || cut.height !== origCanvas.height) {
    const c = canvas(origCanvas.width, origCanvas.height);
    c.getContext('2d').drawImage(cut, 0, 0, c.width, c.height);
    return c;
  }
  return cut;
}

// ---------- Método clásico (sin IA) ----------
function lab(r, g, b) {
  const f = (c) => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
  const R = f(r), G = f(g), B = f(b);
  let x = (R * 0.4124 + G * 0.3576 + B * 0.1805) / 0.95047, y = R * 0.2126 + G * 0.7152 + B * 0.0722, z = (R * 0.0193 + G * 0.1192 + B * 0.9505) / 1.08883;
  const h = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  x = h(x); y = h(y); z = h(z);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}

export function classicCutout(origCanvas) {
  const S = 400;
  const s = Math.min(1, S / Math.max(origCanvas.width, origCanvas.height));
  const w = Math.max(8, Math.round(origCanvas.width * s)), h = Math.max(8, Math.round(origCanvas.height * s));
  const small = canvas(w, h);
  const sctx = small.getContext('2d', { willReadFrequently: true });
  sctx.drawImage(origCanvas, 0, 0, w, h);
  const { data } = sctx.getImageData(0, 0, w, h);
  const L = new Float32Array(w * h * 3);
  for (let i = 0, j = 0; i < data.length; i += 4, j += 3) {
    const v = lab(data[i], data[i + 1], data[i + 2]);
    L[j] = v[0]; L[j + 1] = v[1]; L[j + 2] = v[2];
  }
  // Píxeles del borde (anillo exterior)
  const ring = Math.max(2, Math.round(Math.min(w, h) * 0.03));
  const border = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (x < ring || y < ring || x >= w - ring || y >= h - ring) border.push(y * w + x);
  }
  // 3 centros de color del fondo (k-means) para aguantar sombras y degradados
  const K = 3;
  let cent = Array.from({ length: K }, (_, k) => { const p = border[Math.floor((k + 0.5) * border.length / K)]; return [L[p * 3], L[p * 3 + 1], L[p * 3 + 2]]; });
  const d2 = (p, c) => (L[p * 3] - c[0]) ** 2 + (L[p * 3 + 1] - c[1]) ** 2 + (L[p * 3 + 2] - c[2]) ** 2;
  for (let it = 0; it < 8; it++) {
    const sum = Array.from({ length: K }, () => [0, 0, 0, 0]);
    for (const p of border) {
      let bi = 0, bd = Infinity;
      for (let k = 0; k < K; k++) { const d = d2(p, cent[k]); if (d < bd) { bd = d; bi = k; } }
      const t = sum[bi]; t[0] += L[p * 3]; t[1] += L[p * 3 + 1]; t[2] += L[p * 3 + 2]; t[3]++;
    }
    cent = sum.map((t, k) => (t[3] ? [t[0] / t[3], t[1] / t[3], t[2] / t[3]] : cent[k]));
  }
  const nearest = (p) => { let bd = Infinity; for (const c of cent) { const d = d2(p, c); if (d < bd) bd = d; } return Math.sqrt(bd); };
  const bd = border.map(nearest).sort((a, b) => a - b);
  const T = Math.min(28, Math.max(9, bd[Math.floor(bd.length * 0.9)] * 1.8));

  // Relleno desde los bordes: lo que se parece al fondo y está conectado al borde es fondo
  const bg = new Uint8Array(w * h);
  const stack = [];
  for (const p of border) if (nearest(p) < T) { bg[p] = 1; stack.push(p); }
  while (stack.length) {
    const p = stack.pop();
    const x = p % w, y = (p - x) / w;
    const nb = [x > 0 ? p - 1 : -1, x < w - 1 ? p + 1 : -1, y > 0 ? p - w : -1, y < h - 1 ? p + w : -1];
    for (const q of nb) {
      if (q < 0 || bg[q]) continue;
      // tolerancia relativa al vecino para seguir degradados suaves
      const local = Math.sqrt((L[p * 3] - L[q * 3]) ** 2 + (L[p * 3 + 1] - L[q * 3 + 1]) ** 2 + (L[p * 3 + 2] - L[q * 3 + 2]) ** 2);
      if (nearest(q) < T || (local < 2.2 && nearest(q) < T * 1.6)) { bg[q] = 1; stack.push(q); }
    }
  }
  // Quedarse con la pieza más grande (y las que sean al menos un 6% de ella)
  const comp = new Int32Array(w * h).fill(-1);
  const sizes = [];
  for (let i = 0; i < w * h; i++) {
    if (bg[i] || comp[i] >= 0) continue;
    const id = sizes.length; let n = 0; const st = [i]; comp[i] = id;
    while (st.length) {
      const p = st.pop(); n++;
      const x = p % w, y = (p - x) / w;
      if (x > 0 && !bg[p - 1] && comp[p - 1] < 0) { comp[p - 1] = id; st.push(p - 1); }
      if (x < w - 1 && !bg[p + 1] && comp[p + 1] < 0) { comp[p + 1] = id; st.push(p + 1); }
      if (y > 0 && !bg[p - w] && comp[p - w] < 0) { comp[p - w] = id; st.push(p - w); }
      if (y < h - 1 && !bg[p + w] && comp[p + w] < 0) { comp[p + w] = id; st.push(p + w); }
    }
    sizes.push(n);
  }
  const biggest = Math.max(0, ...sizes);
  const mask = canvas(w, h);
  const mctx = mask.getContext('2d');
  const mimg = mctx.createImageData(w, h);
  for (let i = 0; i < w * h; i++) {
    const keep = !bg[i] && sizes[comp[i]] >= biggest * 0.06;
    mimg.data[i * 4] = mimg.data[i * 4 + 1] = mimg.data[i * 4 + 2] = 255;
    mimg.data[i * 4 + 3] = keep ? 255 : 0;
  }
  mctx.putImageData(mimg, 0, 0);
  // Escalar la máscara al tamaño real con suavizado (bordes suaves)
  const out = canvas(origCanvas.width, origCanvas.height);
  const octx = out.getContext('2d');
  octx.imageSmoothingEnabled = true;
  octx.imageSmoothingQuality = 'high';
  octx.filter = `blur(${Math.max(0.6, origCanvas.width / w / 2.2)}px)`;
  octx.drawImage(mask, 0, 0, out.width, out.height);
  octx.filter = 'none';
  octx.globalCompositeOperation = 'source-in';
  octx.drawImage(origCanvas, 0, 0);
  octx.globalCompositeOperation = 'source-over';
  return out;
}

// Proceso completo: foto -> {orig, cut, engine}
export async function cutout(file, { onProgress, engine = 'auto' } = {}) {
  const orig = await fileToCanvas(file, WORK_MAX);
  if (engine !== 'basico') {
    try {
      const cut = await aiCutout(orig, onProgress);
      return { orig, cut, engine: 'ia' };
    } catch (e) {
      console.warn('IA de fondos no disponible, uso el método básico', e);
      if (engine === 'ia') throw e;
    }
  }
  onProgress && onProgress({ phase: 'process' });
  await new Promise((r) => setTimeout(r, 30));
  return { orig, cut: classicCutout(orig), engine: 'basico' };
}
