import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { Icon } from './Icon.jsx';
import { imageURL } from '../lib/db.js';
import { trimCanvas } from '../lib/images.js';
import { back } from '../lib/router.js';
import { CATEGORIES, CAT } from '../lib/catalog.js';
import { COLOR } from '../lib/colors.js';
import { BOARD_RATIO, boardStyle } from '../lib/outfit.js';
import { useToast, useStore } from '../lib/store.js';

export function useImageURL(id) {
  const [url, setUrl] = useState(null);
  useEffect(() => {
    let alive = true;
    if (!id) { setUrl(null); return; }
    imageURL(id).then((u) => alive && setUrl(u));
    return () => { alive = false; };
  }, [id]);
  return url;
}

export function Cutout({ item, side = 'front', thumb = true, class: cls = '', style }) {
  const id = side === 'back' && item?.back
    ? (thumb ? item.backThumb || item.back : item.back)
    : (thumb ? item?.frontThumb || item?.front : item?.front);
  const url = useImageURL(id);
  return url
    ? <img class={`cutout ${cls}`} src={url} alt={item?.name || ''} style={style} draggable={false} />
    : <div class={`cutout ph ${cls}`} style={style} />;
}

export function ItemCard({ item, onClick, selected, badge, compact }) {
  const [flipped, setFlipped] = useState(false);
  const hasBack = !!item.back;
  return (
    <div class={`card item-card ${selected ? 'selected' : ''} ${compact ? 'compact' : ''}`}>
      <button class="card-hit" onClick={onClick} aria-label={item.name || 'Prenda'}>
        <div class={`flip ${flipped ? 'on' : ''}`}>
          <div class="face front"><Cutout item={item} /></div>
          {hasBack && <div class="face back"><Cutout item={item} side="back" /></div>}
        </div>
        {!compact && <div class="card-name">{item.name || CAT[item.category]?.label}</div>}
      </button>
      {item.favorite && <span class="fav-dot" aria-label="Favorita"><Icon name="heart" size={14} fill /></span>}
      {item.status === 'wish' && <span class="wish-badge">Deseo</span>}
      {badge}
      {hasBack && !compact && (
        <button class="flip-btn" onClick={(e) => { e.stopPropagation(); setFlipped(!flipped); }} aria-label="Dar la vuelta">
          <Icon name="flip" size={15} />
        </button>
      )}
      {selected && <span class="sel-check"><Icon name="check" size={16} /></span>}
    </div>
  );
}

export function Header({ title, sub, backTo, actions, big }) {
  return (
    <header class={`topbar ${big ? 'big' : ''}`}>
      {backTo !== undefined && (
        <button class="icon-btn" onClick={() => back(backTo || 'hoy')} aria-label="Atrás"><Icon name="left" size={24} /></button>
      )}
      <div class="topbar-title">
        <h1>{title}</h1>
        {sub && <p class="sub">{sub}</p>}
      </div>
      <div class="topbar-actions">{actions}</div>
    </header>
  );
}

export function Sheet({ open, onClose, title, children, footer, tall }) {
  useEffect(() => {
    if (!open) return;
    const k = (e) => e.key === 'Escape' && onClose && onClose();
    addEventListener('keydown', k);
    document.body.classList.add('noscroll');
    return () => { removeEventListener('keydown', k); document.body.classList.remove('noscroll'); };
  }, [open]);
  if (!open) return null;
  return (
    <div class="sheet-wrap" onClick={(e) => e.target === e.currentTarget && onClose && onClose()}>
      <div class={`sheet ${tall ? 'tall' : ''}`} role="dialog" aria-modal="true" aria-label={title}>
        <div class="sheet-grip" />
        {title && (
          <div class="sheet-head">
            <h2>{title}</h2>
            {onClose && <button class="icon-btn" onClick={onClose} aria-label="Cerrar"><Icon name="x" /></button>}
          </div>
        )}
        <div class="sheet-body">{children}</div>
        {footer && <div class="sheet-foot">{footer}</div>}
      </div>
    </div>
  );
}

export function Chip({ active, onClick, children, color, icon }) {
  return (
    <button class={`chip ${active ? 'on' : ''}`} onClick={onClick} aria-pressed={!!active}>
      {color && <ColorDot k={color} size={14} />}
      {icon && <Icon name={icon} size={16} />}
      {children}
    </button>
  );
}

export function ColorDot({ k, size = 18 }) {
  const c = COLOR[k];
  if (!c) return null;
  return <span class="color-dot" title={c.label} style={{ width: size, height: size, background: c.hex }} />;
}

export function Empty({ icon = 'hanger', title, text, children }) {
  return (
    <div class="empty">
      <div class="empty-art"><Icon name={icon} size={40} /></div>
      <h3>{title}</h3>
      {text && <p>{text}</p>}
      {children}
    </div>
  );
}

export function Segmented({ value, onChange, options }) {
  return (
    <div class="segmented" role="tablist">
      {options.map((o) => (
        <button key={o.value} role="tab" aria-selected={value === o.value} class={value === o.value ? 'on' : ''} onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

// ---------- Avisos ----------
export function Toasts() {
  const t = useToast();
  const [visible, setVisible] = useState(null);
  useEffect(() => {
    if (!t) return;
    setVisible(t);
    const h = setTimeout(() => setVisible(null), t.action ? 5000 : 2800);
    return () => clearTimeout(h);
  }, [t && t.id]);
  if (!visible) return null;
  return (
    <div class={`toast ${visible.error ? 'error' : ''}`} role="status">
      <span>{visible.text}</span>
      {visible.action && <button onClick={() => { visible.action.run(); setVisible(null); }}>{visible.action.label}</button>}
    </div>
  );
}

// ---------- Diálogo de confirmación ----------
let dialogSet = null;
export function ask({ title, text, ok = 'Aceptar', cancel = 'Cancelar', danger = false }) {
  return new Promise((resolve) => dialogSet && dialogSet({ title, text, ok, cancel, danger, resolve }));
}
export function DialogHost() {
  const [d, setD] = useState(null);
  dialogSet = setD;
  if (!d) return null;
  const close = (v) => { d.resolve(v); setD(null); };
  return (
    <div class="dialog-wrap" onClick={(e) => e.target === e.currentTarget && close(false)}>
      <div class="dialog" role="alertdialog" aria-modal="true">
        <h3>{d.title}</h3>
        {d.text && <p>{d.text}</p>}
        <div class="dialog-actions">
          {d.cancel && <button class="btn ghost" onClick={() => close(false)}>{d.cancel}</button>}
          <button class={`btn ${d.danger ? 'danger' : 'primary'}`} onClick={() => close(true)}>{d.ok}</button>
        </div>
      </div>
    </div>
  );
}

// ---------- Lienzo de un look ----------
export function OutfitBoard({ outfit, byId, thumbs = true, class: cls = '', children, boardRef }) {
  const ref = useRef(null);
  const [w, setW] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setW(el.clientWidth));
    ro.observe(el);
    setW(el.clientWidth);
    return () => ro.disconnect();
  }, []);
  return (
    <div
      ref={(el) => { ref.current = el; if (boardRef) boardRef.current = el; }}
      class={`board ${outfit?.bg === 'noche' ? 'dark' : ''} ${cls}`}
      style={{ ...boardStyle(outfit?.bg), aspectRatio: `1 / ${BOARD_RATIO}` }}
    >
      {w > 0 && (outfit?.layers || []).map((l, i) => {
        const it = byId[l.itemId];
        if (!it) return null;
        return (
          <div
            key={i}
            class="layer"
            style={{ left: `${l.x * 100}%`, top: `${l.y * 100}%`, width: `${l.w * 100}%`, transform: `translate(-50%,-50%) rotate(${l.r || 0}deg)` }}
          >
            <Cutout item={it} side={l.side} thumb={thumbs} />
          </div>
        );
      })}
      {children}
    </div>
  );
}

// ---------- Selector de prendas ----------
export function ItemPicker({ open, onClose, onDone, multi = false, initial = [], title = 'Elige prendas', includeWish = false, onlyCats }) {
  const s = useStore();
  const [cat, setCat] = useState('all');
  const [q, setQ] = useState('');
  const [sel, setSel] = useState(initial);
  useLayoutEffect(() => { if (open) { setSel(initial); setQ(''); } }, [open]);
  const items = s.items.filter((i) =>
    (includeWish || i.status !== 'wish') &&
    (!onlyCats || onlyCats.includes(i.category)) &&
    (cat === 'all' || i.category === cat) &&
    (!q || `${i.name} ${i.type} ${i.brand || ''}`.toLowerCase().includes(q.toLowerCase())));
  const cats = CATEGORIES.filter((c) => !onlyCats || onlyCats.includes(c.key));
  const toggle = (id) => {
    if (!multi) { onDone([id]); return; }
    setSel(sel.includes(id) ? sel.filter((x) => x !== id) : [...sel, id]);
  };
  return (
    <Sheet open={open} onClose={onClose} title={title} tall
      footer={multi && <button class="btn primary block" onClick={() => onDone(sel)}>Listo{sel.length ? ` (${sel.length})` : ''}</button>}>
      <div class="picker-tools">
        <label class="search"><Icon name="search" size={18} /><input value={q} onInput={(e) => setQ(e.currentTarget.value)} placeholder="Buscar" /></label>
        <div class="chips scroll-x">
          <Chip active={cat === 'all'} onClick={() => setCat('all')}>Todo</Chip>
          {cats.map((c) => <Chip key={c.key} active={cat === c.key} onClick={() => setCat(c.key)}>{c.label}</Chip>)}
        </div>
      </div>
      {items.length ? (
        <div class="grid grid-3">
          {items.map((i) => <ItemCard key={i.id} item={i} compact selected={sel.includes(i.id)} onClick={() => toggle(i.id)} />)}
        </div>
      ) : <p class="muted center pad">No hay prendas aquí todavía.</p>}
    </Sheet>
  );
}

export function Progress({ value }) {
  return <div class="progress"><div style={{ width: `${Math.round((value || 0) * 100)}%` }} /></div>;
}

export function Spinner({ size = 22 }) {
  return <span class="spinner" style={{ width: size, height: size }} />;
}

// Muestra un canvas como imagen (vista previa ligera)
export function CanvasImg({ c: src, max = 640, class: cls = '', trim = true }) {
  const [url, setUrl] = useState(null);
  useEffect(() => {
    if (!src) return;
    let u = null, alive = true;
    const c = trim ? trimCanvas(src, 0.02) : src;
    const s = Math.min(1, max / Math.max(c.width, c.height));
    const p = document.createElement('canvas');
    p.width = Math.max(1, Math.round(c.width * s));
    p.height = Math.max(1, Math.round(c.height * s));
    p.getContext('2d').drawImage(c, 0, 0, p.width, p.height);
    p.toBlob((b) => { if (alive && b) { u = URL.createObjectURL(b); setUrl(u); } }, 'image/png');
    return () => { alive = false; if (u) URL.revokeObjectURL(u); };
  }, [src]);
  return url ? <img class={`cutout ${cls}`} src={url} alt="" draggable={false} /> : <Spinner />;
}
