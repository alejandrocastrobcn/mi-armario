// Estadísticas del armario
import { Icon } from '../components/Icon.jsx';
import { Header, Cutout, Empty } from '../components/ui.jsx';
import { useStore, wearStats } from '../lib/store.js';
import { go } from '../lib/router.js';
import { CATEGORIES, euro, dayKey, daysBetween, prettyDay } from '../lib/catalog.js';
import { COLOR } from '../lib/colors.js';

function Rank({ item, sub, val, onClick }) {
  return (
    <button class="rank-row" onClick={onClick || (() => go(`prenda/${item.id}`))}>
      <span class="thumb"><Cutout item={item} /></span>
      <span class="txt"><b>{item.name}</b><span>{sub}</span></span>
      {val && <span class="val">{val}</span>}
    </button>
  );
}

export function Stats() {
  const s = useStore();
  const today = dayKey();
  const closet = s.items.filter((i) => i.status !== 'wish');
  const wish = s.items.filter((i) => i.status === 'wish');
  const { count, last } = wearStats();
  if (!closet.length) return <div class="page"><Header title="Estadísticas" backTo="mas" /><Empty icon="chart" title="Sin datos todavía" text="Añade prendas y apunta lo que te pones en el calendario para ver tus estadísticas." /></div>;

  const value = closet.reduce((a, i) => a + (i.price || 0), 0);
  const days = Object.values(s.wears).filter((w) => w.date <= today).length;
  const most = closet.filter((i) => count[i.id]).sort((a, b) => count[b.id] - count[a.id]).slice(0, 5);
  const cpw = closet.filter((i) => i.price && count[i.id]).map((i) => ({ i, v: i.price / count[i.id] })).sort((a, b) => a.v - b.v).slice(0, 5);
  const forgotten = closet
    .filter((i) => daysBetween(dayKey(new Date(i.createdAt)), today) > 30 && (!last[i.id] || daysBetween(last[i.id], today) > 60))
    .sort((a, b) => (last[a.id] || '').localeCompare(last[b.id] || ''))
    .slice(0, 8);
  const cats = CATEGORIES.map((c) => ({ c, n: closet.filter((i) => i.category === c.key).length })).filter((x) => x.n);
  const maxCat = Math.max(...cats.map((x) => x.n));
  const colorCount = {};
  for (const i of closet) { const k = i.colors?.[0]; if (k) colorCount[k] = (colorCount[k] || 0) + 1; }
  const colors = Object.entries(colorCount).sort((a, b) => b[1] - a[1]);
  const totalC = colors.reduce((a, [, n]) => a + n, 0);

  return (
    <div class="page">
      <Header title="Estadísticas" backTo="mas" />
      <div class="stat-grid">
        <div class="stat"><b>{closet.length}</b><span>prendas</span></div>
        <div class="stat"><b>{s.outfits.length}</b><span>looks guardados</span></div>
        <div class="stat"><b>{value ? euro(value) : '—'}</b><span>valor del armario</span></div>
        <div class="stat"><b>{days}</b><span>{days === 1 ? 'día apuntado' : 'días apuntados'}</span></div>
      </div>

      {colors.length > 0 && (
        <div class="section">
          <div class="section-head"><h2>Tus colores</h2></div>
          <div class="palette">{colors.map(([k, n]) => <span key={k} title={COLOR[k]?.label} style={{ width: `${(n / totalC) * 100}%`, background: COLOR[k]?.hex }} />)}</div>
          <p class="note" style={{ marginTop: 8 }}>
            {colors.slice(0, 4).map(([k, n]) => `${COLOR[k]?.label} ${Math.round((n / totalC) * 100)}%`).join(' · ')}
          </p>
        </div>
      )}

      <div class="section">
        <div class="section-head"><h2>Por tipo</h2></div>
        <div class="bars">
          {cats.map(({ c, n }) => (
            <div key={c.key} class="bar-row">
              <span>{c.label}</span>
              <span class="track"><div style={{ width: `${(n / maxCat) * 100}%` }} /></span>
              <span class="n">{n}</span>
            </div>
          ))}
        </div>
      </div>

      <div class="section">
        <div class="section-head"><h2>Las que más te pones</h2></div>
        {most.length ? <div class="rank">{most.map((i) => <Rank key={i.id} item={i} sub={`Última vez: ${prettyDay(last[i.id], { weekday: false })}`} val={`${count[i.id]}×`} />)}</div>
          : <p class="note">Apunta en el calendario lo que te pones y aquí verás tus favoritas de verdad.</p>}
      </div>

      {cpw.length > 0 && (
        <div class="section">
          <div class="section-head"><h2>Mejor amortizadas</h2></div>
          <p class="note" style={{ marginBottom: 10 }}>Lo que te ha costado cada vez que te la has puesto.</p>
          <div class="rank">{cpw.map(({ i, v }) => <Rank key={i.id} item={i} sub={`${euro(i.price)} · ${count[i.id]} usos`} val={euro(v)} />)}</div>
        </div>
      )}

      {forgotten.length > 0 && (
        <div class="section">
          <div class="section-head"><h2>Olvidadas</h2></div>
          <p class="note" style={{ marginBottom: 10 }}>Llevan más de dos meses sin salir del armario. Toca para buscarles un look.</p>
          <div class="rank">
            {forgotten.map((i) => (
              <Rank key={i.id} item={i} sub={last[i.id] ? `Última vez: ${prettyDay(last[i.id], { weekday: false })}` : 'Sin estrenar'}
                val={<Icon name="shuffle" size={18} />} onClick={() => go(`sorpresa?lock=${i.id}`)} />
            ))}
          </div>
        </div>
      )}

      {wish.length > 0 && (
        <div class="section">
          <button class="rank-row" onClick={() => go('armario?tab=deseos')}>
            <span class="thumb"><Icon name="heart" size={24} style={{ color: 'var(--clay)' }} /></span>
            <span class="txt"><b>Lista de deseos</b><span>{wish.length} {wish.length === 1 ? 'prenda' : 'prendas'}</span></span>
            <span class="val">{euro(wish.reduce((a, i) => a + (i.price || 0), 0)) || ''}</span>
          </button>
        </div>
      )}
    </div>
  );
}
