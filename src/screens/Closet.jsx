// El armario: rejilla de prendas con filtros, y la lista de deseos
import { useState } from 'preact/hooks';
import { Icon } from '../components/Icon.jsx';
import { Header, ItemCard, Chip, Empty, Segmented, Sheet } from '../components/ui.jsx';
import { useStore, wearStats } from '../lib/store.js';
import { go } from '../lib/router.js';
import { CATEGORIES, SEASONS, STYLES, euro, plural } from '../lib/catalog.js';
import { COLORS } from '../lib/colors.js';

const SORTS = [
  { key: 'new', label: 'Más recientes' },
  { key: 'worn', label: 'Más usadas' },
  { key: 'least', label: 'Menos usadas' },
  { key: 'name', label: 'Por nombre' },
];

export function Closet({ params = {} }) {
  const s = useStore();
  const [tab, setTab] = useState(params.tab === 'deseos' ? 'wish' : 'closet');
  const [cat, setCat] = useState('all');
  const [q, setQ] = useState('');
  const [filters, setFilters] = useState({ colors: [], seasons: [], styles: [], fav: false });
  const [sort, setSort] = useState('new');
  const [showFilters, setShowFilters] = useState(false);
  const { count } = wearStats();

  const base = s.items.filter((i) => (tab === 'wish' ? i.status === 'wish' : i.status !== 'wish'));
  let list = base.filter((i) =>
    (cat === 'all' || i.category === cat) &&
    (!q || `${i.name} ${i.type} ${i.brand || ''} ${i.notes || ''}`.toLowerCase().includes(q.toLowerCase())) &&
    (!filters.fav || i.favorite) &&
    (!filters.colors.length || i.colors?.some((c) => filters.colors.includes(c))) &&
    (!filters.seasons.length || !i.seasons?.length || i.seasons.some((c) => filters.seasons.includes(c))) &&
    (!filters.styles.length || i.styles?.some((c) => filters.styles.includes(c))));
  if (sort === 'worn') list = [...list].sort((a, b) => (count[b.id] || 0) - (count[a.id] || 0));
  if (sort === 'least') list = [...list].sort((a, b) => (count[a.id] || 0) - (count[b.id] || 0));
  if (sort === 'name') list = [...list].sort((a, b) => (a.name || '').localeCompare(b.name || '', 'es'));

  const nFilters = filters.colors.length + filters.seasons.length + filters.styles.length + (filters.fav ? 1 : 0) + (sort !== 'new' ? 1 : 0);
  const toggle = (k, v) => setFilters({ ...filters, [k]: filters[k].includes(v) ? filters[k].filter((x) => x !== v) : [...filters[k], v] });
  const usedColors = COLORS.filter((c) => base.some((i) => i.colors?.includes(c.key)));
  const wishTotal = s.items.filter((i) => i.status === 'wish').reduce((a, i) => a + (i.price || 0), 0);

  return (
    <div class="page">
      <Header title="Armario" big sub={tab === 'wish' ? `${plural(base.length, 'deseo', 'deseos')}${wishTotal ? ` · ${euro(wishTotal)}` : ''}` : plural(base.length, 'prenda', 'prendas')}
        actions={<button class={`icon-btn ${nFilters ? 'on' : ''}`} onClick={() => setShowFilters(true)} aria-label="Filtros"><Icon name="sliders" /></button>} />
      <div class="stack" style={{ gap: 12 }}>
        <Segmented value={tab} onChange={setTab} options={[{ value: 'closet', label: 'Mi ropa' }, { value: 'wish', label: 'Deseos' }]} />
        <label class="search"><Icon name="search" size={18} /><input value={q} onInput={(e) => setQ(e.currentTarget.value)} placeholder="Buscar por nombre, marca…" /></label>
        <div class="chips scroll-x">
          <Chip active={cat === 'all'} onClick={() => setCat('all')}>Todo</Chip>
          {CATEGORIES.map((c) => {
            const n = base.filter((i) => i.category === c.key).length;
            return n ? <Chip key={c.key} active={cat === c.key} onClick={() => setCat(c.key)} icon={c.key}>{c.label} <span class="muted">{n}</span></Chip> : null;
          })}
        </div>
      </div>

      <div class="section">
        {list.length ? (
          <div class="grid">
            {list.map((i) => (
              <ItemCard key={i.id} item={i} onClick={() => go(`prenda/${i.id}`)}
                badge={tab === 'closet' && count[i.id] ? <span class="count-badge">{count[i.id]}×</span> : null} />
            ))}
          </div>
        ) : base.length ? (
          <Empty icon="search" title="Nada por aquí" text="Ninguna prenda coincide con los filtros.">
            <button class="btn sm" onClick={() => { setCat('all'); setQ(''); setFilters({ colors: [], seasons: [], styles: [], fav: false }); }}>Quitar filtros</button>
          </Empty>
        ) : tab === 'wish' ? (
          <Empty icon="heart" title="Tu lista de deseos" text="Guarda aquí la ropa que te gustaría comprar y prueba con qué combina de tu armario.">
            <button class="btn primary" onClick={() => go('nueva/deseo')}><Icon name="plus" />Añadir deseo</button>
          </Empty>
        ) : (
          <Empty icon="hanger" title="Tu armario está vacío" text="Empieza haciendo una foto a tu prenda favorita. La IA le quitará el fondo.">
            <button class="btn primary" onClick={() => go('nueva')}><Icon name="camera" />Añadir primera prenda</button>
          </Empty>
        )}
      </div>

      {tab === 'wish' && base.length > 0 && (
        <button class="btn soft block section" onClick={() => go('nueva/deseo')}><Icon name="plus" />Añadir deseo</button>
      )}

      <Sheet open={showFilters} onClose={() => setShowFilters(false)} title="Filtrar y ordenar"
        footer={<div class="btn-row">
          <button class="btn" onClick={() => { setFilters({ colors: [], seasons: [], styles: [], fav: false }); setSort('new'); }}>Limpiar</button>
          <button class="btn primary" onClick={() => setShowFilters(false)}>Ver {list.length}</button>
        </div>}>
        <div class="stack" style={{ gap: 20 }}>
          <div class="field"><span>Ordenar</span><div class="chips">{SORTS.map((o) => <Chip key={o.key} active={sort === o.key} onClick={() => setSort(o.key)}>{o.label}</Chip>)}</div></div>
          <div class="field"><span>Favoritas</span><div class="chips"><Chip icon="heart" active={filters.fav} onClick={() => setFilters({ ...filters, fav: !filters.fav })}>Solo favoritas</Chip></div></div>
          {usedColors.length > 0 && <div class="field"><span>Color</span><div class="chips">{usedColors.map((c) => <Chip key={c.key} color={c.key} active={filters.colors.includes(c.key)} onClick={() => toggle('colors', c.key)}>{c.label}</Chip>)}</div></div>}
          <div class="field"><span>Temporada</span><div class="chips">{SEASONS.map((c) => <Chip key={c.key} active={filters.seasons.includes(c.key)} onClick={() => toggle('seasons', c.key)}>{c.label}</Chip>)}</div></div>
          <div class="field"><span>Para</span><div class="chips">{STYLES.map((c) => <Chip key={c.key} active={filters.styles.includes(c.key)} onClick={() => toggle('styles', c.key)}>{c.label}</Chip>)}</div></div>
        </div>
      </Sheet>
    </div>
  );
}
