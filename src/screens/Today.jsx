// Hoy: saludo, el tiempo y una propuesta de look
import { useEffect, useState } from 'preact/hooks';
import { Icon } from '../components/Icon.jsx';
import { OutfitBoard, Spinner } from '../components/ui.jsx';
import { useTodayWeather } from '../components/LookBits.jsx';
import { useStore, setWear, wearStats, toast, byId as getById } from '../lib/store.js';
import { go } from '../lib/router.js';
import { generateOutfit, autoLayout, layoutFromItems, comboKey } from '../lib/outfit.js';
import { dayKey, prettyDay, seasonOf, cap } from '../lib/catalog.js';
import { describe } from '../lib/weather.js';

const greeting = () => { const h = new Date().getHours(); return h < 6 ? 'Buenas noches' : h < 14 ? 'Buenos días' : h < 21 ? 'Buenas tardes' : 'Buenas noches'; };
const isStandalone = () => window.navigator.standalone || matchMedia('(display-mode: standalone)').matches;
const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

function loadSug() { try { return JSON.parse(localStorage.getItem('sugerencia-hoy') || 'null'); } catch { return null; } }
function saveSug(v) { try { localStorage.setItem('sugerencia-hoy', JSON.stringify(v)); } catch {} }

export function Today() {
  const s = useStore();
  const byId = getById();
  const w = useTodayWeather();
  const today = dayKey();
  const worn = s.wears[today];
  const [sug, setSug] = useState(() => { const v = loadSug(); return v && v.date === today && Object.values(v.slots).every((id) => byId[id]) ? v.slots : null; });
  const closet = s.items.filter((i) => i.status !== 'wish');

  function suggest() {
    const recent = new Set(Object.values(s.wears).filter((x) => x.date >= dayKey(new Date(Date.now() - 6 * 864e5)) && x.date < today).flatMap((x) => x.itemIds));
    const res = generateOutfit(closet, {
      recent,
      seasons: w.code?.seasons || [seasonOf()],
      needOuter: w.code ? w.code.needOuter : null,
      avoid: new Set(sug ? [comboKey(sug)] : []),
    });
    setSug(res || null);
    saveSug({ date: today, slots: res || {} });
  }
  useEffect(() => { if (!sug && !w.loading && closet.length) suggest(); }, [w.loading, closet.length]);

  const wornLook = worn && (worn.outfitId && s.outfits.find((o) => o.id === worn.outfitId) || { bg: 'lino', layers: layoutFromItems(worn.itemIds || [], byId) });
  const sugLook = sug && Object.keys(sug).length ? { bg: 'lino', layers: autoLayout(sug, byId) } : null;
  const { count } = wearStats();
  const unworn = closet.filter((i) => !count[i.id] && Date.now() - i.createdAt > 14 * 864e5).length;
  const upcoming = Object.values(s.wears).filter((x) => x.date > today).sort((a, b) => a.date.localeCompare(b.date)).slice(0, 3);
  const nextTrip = s.trips.find((t) => t.end >= today);
  const d = w.today && describe(w.forecast.now?.code ?? w.today.code);

  return (
    <div class="page">
      <div class="hello">
        <p class="date">{prettyDay(today)}</p>
        <h1>{greeting()}{s.settings.name ? `, ${s.settings.name}` : ''}</h1>
      </div>

      {s.settings.place ? (
        <div class="weather">
          {w.loading ? <Spinner /> : w.error ? <p class="wtext">No se ha podido cargar el tiempo ({w.error}).</p> : w.today && (
            <>
              <div class="wicon"><Icon name={d.icon} size={30} /></div>
              <div class="temp">{w.forecast.now?.temp ?? w.today.max}°</div>
              <div class="wtext"><b>{d.text} · {w.today.min}° / {w.today.max}°</b>{w.code.tip}</div>
            </>
          )}
        </div>
      ) : (
        <button class="weather" style={{ width: '100%', textAlign: 'left' }} onClick={() => go('ajustes')}>
          <div class="wicon"><Icon name="cloudsun" size={30} /></div>
          <div class="wtext"><b>¿Qué tiempo hace?</b>Elige tu ciudad y te propondré looks según el tiempo.</div>
          <Icon name="right" size={18} />
        </button>
      )}

      {!closet.length ? (
        <div class="section stack" style={{ gap: 14 }}>
          <div class="card" style={{ padding: 20 }}>
            <h2 style={{ fontSize: 26 }}>Bienvenida a tu armario</h2>
            <ol class="tips" style={{ marginTop: 12, fontSize: 15.5, color: 'var(--ink-2)', gap: 10 }}>
              <li>Haz una foto a cada prenda, por delante y por detrás.</li>
              <li>La IA le quita el fondo, aquí mismo en el móvil.</li>
              <li>Combina tus prendas en looks, apúntalos en el calendario y prepara maletas.</li>
            </ol>
            <button class="btn primary block" style={{ marginTop: 16 }} onClick={() => go('nueva')}><Icon name="camera" />Añadir mi primera prenda</button>
          </div>
          {!isStandalone() && (
            <div class="card" style={{ padding: 16 }}>
              <b>Tenla como una app</b>
              <p class="note" style={{ marginTop: 4 }}>
                {isIOS() ? 'En Safari, pulsa el botón Compartir y luego «Añadir a pantalla de inicio».' : 'En Chrome, abre el menú ⋮ y pulsa «Instalar aplicación» o «Añadir a pantalla de inicio».'}
              </p>
            </div>
          )}
        </div>
      ) : (
        <div class="section">
          <div class="section-head">
            <h2>{worn ? 'Hoy llevas' : 'Propuesta para hoy'}</h2>
            {worn ? <button class="link" onClick={() => go(`calendario?d=${today}`)}>Cambiar</button> : <button class="link" onClick={() => go('sorpresa')}>Más ideas</button>}
          </div>
          {worn ? (
            <div class="today-look">
              <OutfitBoard outfit={wornLook} byId={byId} />
              {worn.note && <p class="why">{worn.note}</p>}
            </div>
          ) : sugLook ? (
            <div class="today-look">
              <OutfitBoard outfit={sugLook} byId={byId} />
              <div class="btn-row">
                <button class="btn primary" onClick={async () => { await setWear(today, { itemIds: Object.values(sug) }); toast('¡Apuntado! Que lo disfrutes'); }}><Icon name="check" />Me lo pongo</button>
                <button class="btn" onClick={suggest}><Icon name="shuffle" size={19} />Otra</button>
                <button class="btn" onClick={() => go(`collage?items=${Object.values(sug).join(',')}`)}><Icon name="edit" size={18} /></button>
              </div>
            </div>
          ) : (
            <p class="note">Añade al menos una parte de arriba y una de abajo (o un vestido) y te propondré looks cada día.</p>
          )}
        </div>
      )}

      {closet.length > 0 && (
        <div class="section quick">
          <button onClick={() => go('nueva')}><Icon name="camera" size={26} />Añadir prenda</button>
          <button onClick={() => go('partes')}><Icon name="top" size={26} />Crear look</button>
          <button onClick={() => go('maletas')}><Icon name="suitcase" size={26} />Maletas</button>
        </div>
      )}

      {(upcoming.length > 0 || nextTrip || unworn > 0) && (
        <div class="section menu">
          {upcoming.map((u) => (
            <button key={u.date} onClick={() => go(`calendario?d=${u.date}`)}>
              <span class="mi"><Icon name="calendar" size={20} /></span>
              <span class="mt"><b>Look planificado</b><span>{cap(prettyDay(u.date))}</span></span>
              <Icon name="right" size={18} />
            </button>
          ))}
          {nextTrip && (
            <button onClick={() => go(`maleta/${nextTrip.id}`)}>
              <span class="mi"><Icon name="suitcase" size={20} /></span>
              <span class="mt"><b>{nextTrip.name}</b><span>{nextTrip.start > today ? `Empieza el ${prettyDay(nextTrip.start, { weekday: false })}` : 'De viaje ahora'}</span></span>
              <Icon name="right" size={18} />
            </button>
          )}
          {unworn > 0 && (
            <button onClick={() => go('stats')}>
              <span class="mi" style={{ background: 'var(--clay-soft)', color: 'var(--clay)' }}><Icon name="hanger" size={20} /></span>
              <span class="mt"><b>{unworn} {unworn === 1 ? 'prenda sin estrenar' : 'prendas sin estrenar'}</b><span>Dales una oportunidad esta semana</span></span>
              <Icon name="right" size={18} />
            </button>
          )}
        </div>
      )}
    </div>
  );
}
