// Sorpréndeme: looks al azar que combinan (y, con clave, ideas de Claude)
import { useEffect, useState } from 'preact/hooks';
import { Icon } from '../components/Icon.jsx';
import { Header, OutfitBoard, Chip, Empty, ItemCard, Spinner } from '../components/ui.jsx';
import { SaveLookSheet, nextLookName, useTodayWeather } from '../components/LookBits.jsx';
import { useStore, saveOutfit, setWear, toast, byId as getById } from '../lib/store.js';
import { go } from '../lib/router.js';
import { generateOutfit, autoLayout, comboKey, layoutFromItems } from '../lib/outfit.js';
import { STYLES, STYLE, dayKey } from '../lib/catalog.js';
import { weatherText } from '../lib/weather.js';
import { suggestLooks } from '../lib/ai.js';

export function Surprise({ params = {} }) {
  const s = useStore();
  const byId = getById();
  const weather = useTodayWeather();
  const [style, setStyle] = useState(null);
  const [useWeather, setUseWeather] = useState(true);
  const [includeWish, setIncludeWish] = useState(params.wish === '1');
  const [locked, setLocked] = useState(() => {
    const it = params.lock && byId[params.lock];
    return it ? { [it.category]: it.id } : {};
  });
  const [slots, setSlots] = useState(null);
  const [seen] = useState(() => new Set());
  const [saving, setSaving] = useState(null);
  const [ai, setAi] = useState(null);

  const pool = s.items.filter((i) => includeWish || i.status !== 'wish' || Object.values(locked).includes(i.id));
  const recent = () => new Set(Object.values(s.wears).filter((w) => w.date >= dayKey(new Date(Date.now() - 6 * 864e5)) && w.date <= dayKey()).flatMap((w) => w.itemIds));

  function shuffle() {
    const code = useWeather ? weather.code : null;
    const res = generateOutfit(pool, {
      locked, style, includeWish, recent: recent(), avoid: seen,
      seasons: code?.seasons, needOuter: code ? code.needOuter : null,
    });
    if (res) seen.add(comboKey(res));
    setSlots(res || false);
  }
  useEffect(() => { if (s.ready && !weather.loading) shuffle(); }, [weather.loading, style, useWeather, includeWish]);

  const look = slots ? { bg: 'lino', layers: autoLayout(slots, byId) } : null;
  const ids = slots ? Object.values(slots) : [];
  const toggleLock = (it) => {
    const n = { ...locked };
    if (n[it.category] === it.id) delete n[it.category]; else n[it.category] = it.id;
    setLocked(n);
  };

  async function askClaude() {
    setAi({ loading: true });
    try {
      const items = s.items.filter((i) => i.status !== 'wish' || includeWish);
      const looks = await suggestLooks({
        apiKey: s.settings.apiKey, model: s.settings.aiModel, items,
        weather: useWeather && weather.today ? weatherText(weather.today) : null,
        occasion: style ? STYLE[style].label : null,
        recentIds: [...recent()],
      });
      setAi({ looks });
    } catch (e) {
      setAi({ error: e.message });
    }
  }

  async function doSave(name, tags) {
    const o = await saveOutfit({ name: name || nextLookName(), tags, bg: 'lino', layers: saving.layers });
    setSaving(null);
    toast('¡Look guardado!');
    go(`look/${o.id}`);
  }
  const wear = async (itemIds) => { await setWear(dayKey(), { itemIds }); toast('Apuntado en el calendario de hoy'); };

  const enough = pool.some((i) => i.category === 'dress') || (pool.some((i) => i.category === 'top') && pool.some((i) => i.category === 'bottom'));
  return (
    <div class="page no-tabs">
      <Header title="Sorpréndeme" backTo="looks" />
      {!enough ? (
        <Empty icon="sparkles" title="Faltan prendas" text="Necesitas al menos una parte de arriba y una de abajo, o un vestido.">
          <button class="btn primary" onClick={() => go('nueva')}>Añadir prenda</button>
        </Empty>
      ) : (
        <>
          <div class="chips scroll-x">
            <Chip active={!style} onClick={() => setStyle(null)}>Cualquier plan</Chip>
            {STYLES.map((st) => <Chip key={st.key} active={style === st.key} onClick={() => setStyle(st.key)}>{st.label}</Chip>)}
          </div>
          <div class="chips" style={{ marginTop: 8 }}>
            {weather.code && <Chip icon="sun" active={useWeather} onClick={() => setUseWeather(!useWeather)}>Según el tiempo ({weather.today.max}°)</Chip>}
            {s.items.some((i) => i.status === 'wish') && <Chip icon="heart" active={includeWish} onClick={() => setIncludeWish(!includeWish)}>Con deseos</Chip>}
          </div>

          <div class="section today-look">
            {look ? <OutfitBoard outfit={look} byId={byId} /> : slots === false ? <p class="note">No hay prendas que encajen con estos filtros.</p> : <Spinner />}
            {ids.length > 0 && (
              <>
                <div class="mini-items">
                  {ids.map((id) => byId[id] && (
                    <ItemCard key={id} item={byId[id]} compact onClick={() => toggleLock(byId[id])}
                      badge={<span class="sel-check" style={{ background: locked[byId[id].category] === id ? 'var(--clay)' : 'var(--surface)', color: locked[byId[id].category] === id ? '#fff' : 'var(--muted)' }}><Icon name={locked[byId[id].category] === id ? 'lock' : 'unlock'} size={13} /></span>} />
                  ))}
                </div>
                <p class="note">Toca una prenda para dejarla fija y cambiar solo el resto.</p>
              </>
            )}
            <button class="btn clay block" onClick={shuffle}><Icon name="shuffle" />Otra idea</button>
            {look && (
              <div class="btn-row">
                <button class="btn primary" onClick={() => setSaving(look)}><Icon name="check" />Guardar</button>
                <button class="btn" onClick={() => wear(ids)}><Icon name="calendar" size={19} />Hoy</button>
                <button class="btn" onClick={() => go(`collage?items=${ids.join(',')}`)}><Icon name="edit" size={18} />Editar</button>
              </div>
            )}
          </div>

          <div class="section">
            <div class="section-head"><h2>Ideas de Claude</h2></div>
            {!s.settings.apiKey ? (
              <p class="note">Añade tu clave de Claude en Más → Ajustes y una estilista con IA te propondrá looks pensados para ti, con el porqué de cada uno.</p>
            ) : ai?.loading ? (
              <div class="ai-banner"><Spinner size={20} /> Claude está mirando tu armario…</div>
            ) : (
              <button class="btn soft block" onClick={askClaude}><Icon name="sparkles" />{ai?.looks ? 'Pedir otras ideas' : 'Pedir 3 ideas a Claude'}</button>
            )}
            {ai?.error && <p class="note" style={{ color: 'var(--danger)', marginTop: 8 }}>{ai.error}</p>}
            {ai?.looks && (
              <div class="stack" style={{ marginTop: 14, gap: 22 }}>
                {ai.looks.map((l, i) => {
                  const lk = { bg: 'lino', layers: layoutFromItems(l.itemIds, byId) };
                  return (
                    <div key={i} class="stack" style={{ gap: 10 }}>
                      <h3 style={{ fontSize: 20 }}>{l.title}</h3>
                      <OutfitBoard outfit={lk} byId={byId} />
                      <p class="why">{l.why}</p>
                      <div class="btn-row">
                        <button class="btn primary sm" onClick={() => setSaving({ ...lk, name: l.title })}><Icon name="check" size={17} />Guardar</button>
                        <button class="btn sm" onClick={() => wear(l.itemIds)}><Icon name="calendar" size={17} />Hoy</button>
                        <button class="btn sm" onClick={() => go(`collage?items=${l.itemIds.join(',')}`)}><Icon name="edit" size={16} />Editar</button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </>
      )}
      <SaveLookSheet open={!!saving} onClose={() => setSaving(null)} onSave={doSave} initialName={saving?.name || ''} initialTags={style ? [style] : []} />
    </div>
  );
}
