// Pincel para retocar el recorte: borrar restos de fondo o recuperar trozos de la prenda.
// Un dedo pinta; dos dedos acercan y mueven la imagen.
import { useEffect, useRef, useState } from 'preact/hooks';
import { Icon } from './Icon.jsx';
import { canvas as mkCanvas } from '../lib/images.js';

export function Retouch({ orig, cut, onDone, onCancel }) {
  const view = useRef(null);
  const wrap = useRef(null);
  const st = useRef(null);
  const [mode, setMode] = useState('erase');
  const [size, setSize] = useState(40);
  const [ghost, setGhost] = useState(true);
  const [undoN, setUndoN] = useState(0);
  const [zoom, setZoom] = useState({ s: 1, x: 0, y: 0 });

  useEffect(() => {
    const W = orig.width, H = orig.height;
    const mask = mkCanvas(W, H);
    const mctx = mask.getContext('2d', { willReadFrequently: true });
    mctx.drawImage(cut, 0, 0);
    const v = view.current;
    v.width = W; v.height = H;
    st.current = { W, H, mask, mctx, undo: [], drawing: false, last: null, pointers: new Map(), gesture: null };
    draw();
  }, []);

  useEffect(() => { draw(); }, [ghost]);

  function draw() {
    const s = st.current;
    if (!s) return;
    const ctx = view.current.getContext('2d');
    ctx.clearRect(0, 0, s.W, s.H);
    ctx.globalCompositeOperation = 'source-over';
    ctx.drawImage(orig, 0, 0);
    ctx.globalCompositeOperation = 'destination-in';
    ctx.drawImage(s.mask, 0, 0);
    if (ghost) {
      ctx.globalCompositeOperation = 'destination-over';
      ctx.globalAlpha = 0.22;
      ctx.drawImage(orig, 0, 0);
      ctx.globalAlpha = 1;
    }
    ctx.globalCompositeOperation = 'source-over';
  }

  let raf = 0;
  const schedule = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; draw(); }); };

  function toCanvas(e) {
    const r = view.current.getBoundingClientRect();
    const s = st.current;
    return { x: ((e.clientX - r.left) / r.width) * s.W, y: ((e.clientY - r.top) / r.height) * s.H, k: s.W / r.width };
  }

  function dab(p, q) {
    const s = st.current;
    const rad = (size / 2) * p.k;
    const ctx = s.mctx;
    ctx.globalCompositeOperation = mode === 'erase' ? 'destination-out' : 'source-over';
    const steps = q ? Math.max(1, Math.ceil(Math.hypot(p.x - q.x, p.y - q.y) / (rad * 0.3))) : 1;
    for (let i = 1; i <= steps; i++) {
      const x = q ? q.x + ((p.x - q.x) * i) / steps : p.x;
      const y = q ? q.y + ((p.y - q.y) * i) / steps : p.y;
      const g = ctx.createRadialGradient(x, y, rad * 0.55, x, y, rad);
      g.addColorStop(0, 'rgba(255,255,255,1)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, rad, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';
    schedule();
  }

  function pushUndo() {
    const s = st.current;
    s.undo.push(s.mctx.getImageData(0, 0, s.W, s.H));
    if (s.undo.length > 6) s.undo.shift();
    setUndoN(s.undo.length);
  }

  function undo() {
    const s = st.current;
    const img = s.undo.pop();
    if (img) { s.mctx.putImageData(img, 0, 0); draw(); }
    setUndoN(s.undo.length);
  }

  function onDown(e) {
    const s = st.current;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    s.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (s.pointers.size === 2) {
      // empieza gesto de zoom: deshacer el trazo que acababa de empezar
      if (s.drawing && s.undo.length) { s.mctx.putImageData(s.undo[s.undo.length - 1], 0, 0); s.undo.pop(); setUndoN(s.undo.length); draw(); }
      s.drawing = false;
      const [a, b] = [...s.pointers.values()];
      s.gesture = { d: Math.hypot(a.x - b.x, a.y - b.y), cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2, start: { ...zoomRef.current } };
      return;
    }
    if (s.pointers.size > 2) return;
    pushUndo();
    s.drawing = true;
    const p = toCanvas(e);
    s.last = p;
    dab(p);
  }

  const zoomRef = useRef(zoom);
  zoomRef.current = zoom;

  function onMove(e) {
    const s = st.current;
    if (!s || !s.pointers.has(e.pointerId)) return;
    s.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (s.gesture && s.pointers.size === 2) {
      const [a, b] = [...s.pointers.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      const cx = (a.x + b.x) / 2, cy = (a.y + b.y) / 2;
      const g = s.gesture;
      const ns = Math.min(5, Math.max(1, g.start.s * (d / g.d)));
      setZoom({ s: ns, x: g.start.x + (cx - g.cx), y: g.start.y + (cy - g.cy) });
      return;
    }
    if (!s.drawing) return;
    const p = toCanvas(e);
    dab(p, s.last);
    s.last = p;
  }

  function onUp(e) {
    const s = st.current;
    if (!s) return;
    s.pointers.delete(e.pointerId);
    if (s.pointers.size < 2) s.gesture = null;
    if (!s.pointers.size) s.drawing = false;
  }

  function done() {
    const s = st.current;
    const out = mkCanvas(s.W, s.H);
    const ctx = out.getContext('2d');
    ctx.drawImage(orig, 0, 0);
    ctx.globalCompositeOperation = 'destination-in';
    ctx.drawImage(s.mask, 0, 0);
    onDone(out);
  }

  return (
    <div class="retouch">
      <div class="row between" style={{ padding: '6px 8px' }}>
        <button class="btn ghost" onClick={onCancel}>Cancelar</button>
        <b>Retocar</b>
        <button class="btn ghost" style={{ color: 'var(--sage-ink)' }} onClick={done}>Listo</button>
      </div>
      <div class="retouch-stage" ref={wrap}>
        <div style={{ transform: `translate(${zoom.x}px, ${zoom.y}px) scale(${zoom.s})`, transformOrigin: 'center', maxWidth: '100%', maxHeight: '100%', display: 'grid', placeItems: 'center' }}>
          <canvas
            ref={view}
            onPointerDown={onDown}
            onPointerMove={onMove}
            onPointerUp={onUp}
            onPointerCancel={onUp}
            style={{ maxHeight: 'calc(100dvh - 260px)' }}
          />
        </div>
      </div>
      <div class="retouch-tools">
        <div class="segmented">
          <button class={mode === 'erase' ? 'on' : ''} onClick={() => setMode('erase')}><span class="row" style={{ justifyContent: 'center', gap: 6 }}><Icon name="eraser" size={18} />Borrar fondo</span></button>
          <button class={mode === 'restore' ? 'on' : ''} onClick={() => setMode('restore')}><span class="row" style={{ justifyContent: 'center', gap: 6 }}><Icon name="brush" size={18} />Recuperar</span></button>
        </div>
        <label class="row" style={{ gap: 12 }}>
          <span class="small muted" style={{ width: 54 }}>Pincel</span>
          <input type="range" min="10" max="120" value={size} onInput={(e) => setSize(+e.currentTarget.value)} />
          <span style={{ width: 30, height: 30, display: 'grid', placeItems: 'center' }}>
            <span style={{ width: Math.max(6, size / 4), height: Math.max(6, size / 4), borderRadius: '50%', background: 'var(--ink)' }} />
          </span>
        </label>
        <div class="row between">
          <button class="btn sm" onClick={undo} disabled={!undoN}><Icon name="undo" size={18} />Deshacer</button>
          <button class={`btn sm ${ghost ? 'soft' : ''}`} onClick={() => setGhost(!ghost)}>{ghost ? 'Ocultar foto' : 'Ver foto original'}</button>
          {zoom.s > 1 && <button class="btn sm" onClick={() => setZoom({ s: 1, x: 0, y: 0 })}>Ver entera</button>}
        </div>
        <p class="note center">Un dedo pinta. Con dos dedos acercas la imagen.</p>
      </div>
    </div>
  );
}
