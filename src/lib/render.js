// Dibuja un look en una imagen (para compartir por WhatsApp, Instagram...).
import { imageBlob } from './db.js';
import { canvas, loadImage, toBlob } from './images.js';
import { BOARD_RATIO, boardColor } from './outfit.js';

async function itemImage(item, side) {
  const id = side === 'back' && item.back ? item.back : item.front;
  const blob = await imageBlob(id);
  if (!blob) return null;
  const url = URL.createObjectURL(blob);
  try { return await loadImage(url); } finally { setTimeout(() => URL.revokeObjectURL(url), 2000); }
}

export async function renderOutfit(outfit, byId, { width = 1080, title = '', footer = 'Mi Armario' } = {}) {
  const W = width, H = Math.round(width * BOARD_RATIO);
  const c = canvas(W, H);
  const ctx = c.getContext('2d');
  const bg = boardColor(outfit.bg);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  // luz suave, como una foto de estudio
  const g = ctx.createRadialGradient(W * 0.45, H * 0.35, W * 0.1, W * 0.5, H * 0.5, W * 0.95);
  g.addColorStop(0, 'rgba(255,255,255,0.35)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  const dark = outfit.bg === 'noche';

  for (const l of outfit.layers || []) {
    const it = byId[l.itemId];
    if (!it) continue;
    const img = await itemImage(it, l.side);
    if (!img) continue;
    const w = l.w * W;
    const h = w * (img.naturalHeight / img.naturalWidth);
    ctx.save();
    ctx.translate(l.x * W, l.y * H);
    ctx.rotate(((l.r || 0) * Math.PI) / 180);
    ctx.shadowColor = dark ? 'rgba(0,0,0,0.45)' : 'rgba(70,50,30,0.22)';
    ctx.shadowBlur = W * 0.02;
    ctx.shadowOffsetY = W * 0.01;
    ctx.drawImage(img, -w / 2, -h / 2, w, h);
    ctx.restore();
  }

  const ink = dark ? 'rgba(245,238,228,0.92)' : 'rgba(47,42,36,0.88)';
  if (title) {
    ctx.fillStyle = ink;
    ctx.font = `600 ${Math.round(W * 0.045)}px "Fraunces Variable", Georgia, serif`;
    ctx.textBaseline = 'top';
    ctx.fillText(title, W * 0.06, H * 0.035, W * 0.88);
  }
  if (footer) {
    ctx.fillStyle = dark ? 'rgba(245,238,228,0.6)' : 'rgba(47,42,36,0.5)';
    ctx.font = `500 ${Math.round(W * 0.024)}px "DM Sans Variable", system-ui, sans-serif`;
    ctx.textBaseline = 'bottom';
    ctx.textAlign = 'right';
    ctx.fillText(footer, W * 0.95, H * 0.975);
  }
  return c;
}

export async function outfitPNG(outfit, byId, opts) {
  const c = await renderOutfit(outfit, byId, opts);
  return toBlob(c, 'image/png');
}

// Compartir un archivo: hoja de compartir del móvil o, si no hay, descarga
export async function shareFile(blob, filename, title) {
  const file = new File([blob], filename, { type: blob.type });
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title });
      return 'shared';
    } catch (e) {
      if (e && e.name === 'AbortError') return 'cancelled';
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
  return 'downloaded';
}
