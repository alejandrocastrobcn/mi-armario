// Looks guardados y formas de crear uno nuevo
import { useState } from 'preact/hooks';
import { Icon } from '../components/Icon.jsx';
import { Header, OutfitBoard, Chip, Empty } from '../components/ui.jsx';
import { useStore, outfitWearCount, byId as getById } from '../lib/store.js';
import { go } from '../lib/router.js';
import { STYLES } from '../lib/catalog.js';

export function Looks() {
  const s = useStore();
  const byId = getById();
  const [filter, setFilter] = useState('all');
  const usedTags = STYLES.filter((st) => s.outfits.some((o) => (o.tags || []).includes(st.key)));
  const list = s.outfits.filter((o) => filter === 'all' || (filter === 'fav' ? o.favorite : (o.tags || []).includes(filter)));
  const enough = s.items.some((i) => i.category === 'dress') || (s.items.some((i) => i.category === 'top') && s.items.some((i) => i.category === 'bottom'));

  return (
    <div class="page">
      <Header title="Looks" big sub={`${s.outfits.length} ${s.outfits.length === 1 ? 'look guardado' : 'looks guardados'}`} />
      <div class="quick">
        <button onClick={() => go('collage')}><Icon name="layers" size={26} />Collage libre</button>
        <button onClick={() => go('partes')}><Icon name="top" size={26} />Por partes</button>
        <button onClick={() => go('sorpresa')}><Icon name="sparkles" size={26} />Sorpréndeme</button>
      </div>
      {!enough && <p class="note" style={{ marginTop: 12 }}>Consejo: con al menos una parte de arriba y una de abajo (o un vestido) podrás usar «Por partes» y «Sorpréndeme».</p>}

      <div class="section">
        {s.outfits.length > 0 && (
          <div class="chips scroll-x" style={{ marginBottom: 12 }}>
            <Chip active={filter === 'all'} onClick={() => setFilter('all')}>Todos</Chip>
            {s.outfits.some((o) => o.favorite) && <Chip icon="heart" active={filter === 'fav'} onClick={() => setFilter('fav')}>Favoritos</Chip>}
            {usedTags.map((t) => <Chip key={t.key} active={filter === t.key} onClick={() => setFilter(t.key)}>{t.label}</Chip>)}
          </div>
        )}
        {list.length ? (
          <div class="grid">
            {list.map((o) => {
              const n = outfitWearCount(o.id);
              return (
                <button key={o.id} class="look-card" onClick={() => go(`look/${o.id}`)}>
                  <OutfitBoard outfit={o} byId={byId} />
                  {o.favorite && <span class="fav-dot"><Icon name="heart" size={14} fill /></span>}
                  <div class="look-name">{o.name || 'Look'}{n ? <span class="muted"> · {n}×</span> : null}</div>
                </button>
              );
            })}
          </div>
        ) : s.outfits.length ? (
          <p class="note">No hay looks con este filtro.</p>
        ) : (
          <Empty icon="layers" title="Aún no hay looks" text="Combina tus prendas como en un moodboard, deslizando por partes o dejando que la app te sorprenda." />
        )}
      </div>
    </div>
  );
}
