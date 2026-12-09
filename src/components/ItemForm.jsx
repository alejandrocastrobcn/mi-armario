// Formulario de datos de una prenda (alta y edición)
import { useState } from 'preact/hooks';
import { Icon } from './Icon.jsx';
import { Chip, ColorDot } from './ui.jsx';
import { CATEGORIES, CAT, SEASONS, STYLES } from '../lib/catalog.js';
import { COLORS, autoName } from '../lib/colors.js';

export function ItemForm({ value, onChange, touched = new Set(), onTouch = () => {} }) {
  const v = value;
  const [allColors, setAllColors] = useState(false);
  const set = (patch, field) => {
    const next = { ...v, ...patch };
    // nombre automático mientras no lo haya escrito ella
    if (!touched.has('name') && field !== 'name' && (patch.type !== undefined || patch.colors !== undefined)) {
      next.name = autoName(next.type, next.colors?.[0]);
    }
    if (field) onTouch(field);
    onChange(next);
  };
  const toggle = (list, k) => (list.includes(k) ? list.filter((x) => x !== k) : [...list, k]);
  const cat = CAT[v.category];
  const shownColors = allColors ? COLORS : COLORS.filter((c) => v.colors.includes(c.key) || ['negro', 'blanco', 'gris', 'beige', 'marino', 'vaquero', 'marron', 'rojo', 'rosa', 'verde', 'azul', 'estampado'].includes(c.key));
  const allYear = SEASONS.every((s) => v.seasons.includes(s.key));

  return (
    <div class="stack" style={{ gap: 20 }}>
      <div class="field">
        <span>¿Qué es?</span>
        <div class="cat-grid">
          {CATEGORIES.map((c) => (
            <button key={c.key} class={`cat-btn ${v.category === c.key ? 'on' : ''}`} onClick={() => set({ category: c.key, type: c.key === v.category ? v.type : '' }, 'category')}>
              <Icon name={c.key} size={26} />
              {c.label}
            </button>
          ))}
        </div>
      </div>

      {cat && (
        <div class="field">
          <span>Tipo</span>
          <div class="chips">
            {cat.types.map((t) => <Chip key={t} active={v.type === t} onClick={() => set({ type: t }, 'type')}>{t}</Chip>)}
          </div>
          <input class="input" value={cat.types.includes(v.type) ? '' : v.type} placeholder="Otro tipo…" onInput={(e) => set({ type: e.currentTarget.value }, 'type')} />
        </div>
      )}

      <label class="field">
        <span>Nombre</span>
        <input value={v.name} placeholder="Ej.: Blusa de flores" onInput={(e) => set({ name: e.currentTarget.value }, 'name')} />
      </label>

      <div class="field">
        <span>Colores</span>
        <div class="chips">
          {shownColors.map((c) => (
            <Chip key={c.key} color={c.key} active={v.colors.includes(c.key)} onClick={() => set({ colors: toggle(v.colors, c.key) }, 'colors')}>{c.label}</Chip>
          ))}
          {!allColors && <Chip onClick={() => setAllColors(true)}>Más colores…</Chip>}
        </div>
      </div>

      <div class="field">
        <span>Temporada</span>
        <div class="chips">
          <Chip active={allYear} onClick={() => set({ seasons: allYear ? [] : SEASONS.map((s) => s.key) }, 'seasons')}>Todo el año</Chip>
          {SEASONS.map((s) => <Chip key={s.key} active={v.seasons.includes(s.key)} onClick={() => set({ seasons: toggle(v.seasons, s.key) }, 'seasons')}>{s.label}</Chip>)}
        </div>
      </div>

      <div class="field">
        <span>Para…</span>
        <div class="chips">
          {STYLES.map((s) => <Chip key={s.key} active={v.styles.includes(s.key)} onClick={() => set({ styles: toggle(v.styles, s.key) }, 'styles')}>{s.label}</Chip>)}
        </div>
      </div>

      <div class="row" style={{ gap: 12 }}>
        <label class="field" style={{ flex: 1.4 }}>
          <span>Marca</span>
          <input value={v.brand || ''} placeholder="Opcional" onInput={(e) => set({ brand: e.currentTarget.value }, 'brand')} />
        </label>
        <label class="field" style={{ flex: 1 }}>
          <span>Precio (€)</span>
          <input inputMode="decimal" value={v.price ?? ''} placeholder="0" onInput={(e) => {
            const t = e.currentTarget.value.replace(',', '.');
            set({ price: t === '' ? null : isNaN(+t) ? v.price : +t }, 'price');
          }} />
        </label>
      </div>

      {v.status === 'wish' && (
        <label class="field">
          <span>Enlace de la tienda</span>
          <input type="url" value={v.link || ''} placeholder="https://…" onInput={(e) => set({ link: e.currentTarget.value }, 'link')} />
        </label>
      )}

      <label class="field">
        <span>Notas</span>
        <textarea value={v.notes || ''} placeholder="Talla, tejido, cómo lavarla…" onInput={(e) => set({ notes: e.currentTarget.value }, 'notes')} />
      </label>

      <button class="toggle" onClick={() => set({ favorite: !v.favorite }, 'favorite')}>
        <span class="row"><Icon name="heart" size={20} fill={v.favorite} style={{ color: 'var(--clay)' }} /> Favorita</span>
        <span class={`switch ${v.favorite ? 'on' : ''}`} />
      </button>
    </div>
  );
}

export function ColorList({ colors }) {
  return <span class="row" style={{ gap: 5 }}>{(colors || []).map((k) => <ColorDot key={k} k={k} size={16} />)}</span>;
}
