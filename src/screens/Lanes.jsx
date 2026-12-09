// "Por partes": filas que se deslizan (arriba, abajo, zapatos...) hasta dar con el look
import { useEffect, useRef, useState } from 'preact/hooks';
import { Icon } from '../components/Icon.jsx';
import { Header, Cutout, Chip, Segmented, Empty } from '../components/ui.jsx';
import { SaveLookSheet, nextLookName, useTodayWeather } from '../components/LookBits.jsx';
import { useStore, saveOutfit, setWear, toast, wearStats } from '../lib/store.js';
import { go, back } from '../lib/router.js';
import { generateOutfit, autoLayout } from '../lib/outfit.js';
import { dayKey } from '../lib/catalog.js';

const CELL = 140;

function Lane({ label, items, optional, index, onIndex, locked, onLock, short }) {
  const ref = useRef(null);
  const timer = useRef(0);
  const [live, setLive] = useState(index);
  const cells = optional ? [null, ...items] : items;
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const target = index * CELL;
    if (Math.abs(el.scrollLeft - target) > 4) el.scrollTo({ left: target, behavior: 'smooth' });
    setLive(index);
  }, [index, cells.length]);
  const onScroll = () => {
    const el = ref.current;
    const i = Math.max(0, Math.min(cells.length - 1, Math.round(el.scrollLeft / CELL)));
    setLive(i);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => { if (i !== index) onIndex(i); }, 140);
  };
  const step = (d) => onIndex(Math.max(0, Math.min(cells.length - 1, live + d)));
  return (
    <div class={`lane ${short ? 'short' : ''}`}>
      <div class="lane-head">
        <b>{label}</b>
        <div class="row" style={{ gap: 2 }}>
          <button class="lock-btn" onClick={() => step(-1)} aria-label="Anterior"><Icon name="left" size={18} /></button>
          <button class="lock-btn" onClick={() => step(1)} aria-label="Siguiente"><Icon name="right" size={18} /></button>
          <button class={`lock-btn ${locked ? 'on' : ''}`} onClick={onLock} aria-label={locked ? 'Desbloquear' : 'Bloquear'} aria-pressed={locked}>
            <Icon name={locked ? 'lock' : 'unlock'} size={18} />
          </button>
        </div>
      </div>
      <div class="lane-track" ref={ref} onScroll={onScroll} style={{ padding: `0 calc(50% - ${CELL / 2 - 16}px)` }}>
        {cells.map((it, i) => (
          <div key={it ? it.id : 'none'} class={`lane-cell ${i === live ? 'cur' : ''}`} onClick={() => onIndex(i)}>
            {it ? <Cutout item={it} /> : <span class="none">Ninguno</span>}
          </div>
        ))}
      </div>
    </div>
  );
}

export function Lanes({ params = {} }) {
  const s = useStore();
  const weather = useTodayWeather();
  const [includeWish, setIncludeWish] = useState(params.wish === '1');
  const pool = s.items.filter((i) => includeWish || i.status !== 'wish');
  const of = (cat) => pool.filter((i) => i.category === cat);
  const has = { top: of('top').length, bottom: of('bottom').length, dress: of('dress').length };
  const [mode, setMode] = useState(has.top && has.bottom ? 'separates' : 'dress');
  const [extras, setExtras] = useState({ outer: false, bag: of('bag').length > 0, accessory: false });
  const [idx, setIdx] = useState({});
  const [locked, setLocked] = useState({});
  const [saving, setSaving] = useState(false);
  const [seen] = useState(() => new Set());

  useEffect(() => { if (weather.code?.needOuter && of('outer').length) setExtras((e) => ({ ...e, outer: true })); }, [weather.code?.needOuter]);

  const lanes = [
    extras.outer && { slot: 'outer', label: 'Abrigo', optional: true },
    mode === 'separates' && { slot: 'top', label: 'Arriba' },
    mode === 'separates' && { slot: 'bottom', label: 'Abajo' },
    mode === 'dress' && { slot: 'dress', label: 'Vestido o mono' },
    { slot: 'shoes', label: 'Zapatos', optional: true, short: true },
    extras.bag && { slot: 'bag', label: 'Bolso', optional: true, short: true },
    extras.accessory && { slot: 'accessory', label: 'Complemento', optional: true, short: true },
  ].filter(Boolean).filter((l) => of(l.slot).length);

  const current = () => {
    const slots = {};
    for (const l of lanes) {
      const cells = l.optional ? [null, ...of(l.slot)] : of(l.slot);
      const it = cells[Math.min(idx[l.slot] ?? (l.optional ? 1 : 0), cells.length - 1)];
      if (it) slots[l.slot] = it.id;
    }
    return slots;
  };
  const indexOf = (l) => idx[l.slot] ?? (l.optional && of(l.slot).length ? 1 : 0);

  function surprise() {
    const cur = current();
    const lock = {};
    for (const l of lanes) if (locked[l.slot] && cur[l.slot]) lock[l.slot] = cur[l.slot];
    const recent = new Set(Object.values(s.wears).filter((w) => w.date >= dayKey(new Date(Date.now() - 6 * 864e5))).flatMap((w) => w.itemIds));
    const res = generateOutfit(pool, {
      locked: lock, base: mode, includeWish, recent, avoid: seen,
      needOuter: extras.outer ? true : false,
      seasons: weather.code?.seasons,
    });
    if (!res) return;
    const next = { ...idx };
    for (const l of lanes) {
      if (locked[l.slot]) continue;
      const list = of(l.slot);
      const k = list.findIndex((i) => i.id === res[l.slot]);
      next[l.slot] = l.optional ? (k >= 0 ? k + 1 : 0) : Math.max(0, k);
    }
    seen.add(Object.values(res).sort().join('|'));
    setIdx(next);
  }

  const byId = Object.fromEntries(s.items.map((i) => [i.id, i]));
  async function doSave(name, tags) {
    const o = await saveOutfit({ name: name || nextLookName(), tags, bg: 'lino', layers: autoLayout(current(), byId) });
    setSaving(false);
    toast('¡Look guardado!');
    go(`look/${o.id}`, { replace: true });
  }
  async function wearToday() {
    await setWear(dayKey(), { itemIds: Object.values(current()) });
    toast('Apuntado en el calendario de hoy');
  }

  const enough = (has.top && has.bottom) || has.dress;
  return (
    <div class="page no-tabs">
      <Header title="Por partes" backTo="looks" />
      {!enough ? (
        <Empty title="Faltan prendas" text="Necesitas al menos una parte de arriba y una de abajo, o un vestido.">
          <button class="btn primary" onClick={() => go('nueva')}>Añadir prenda</button>
        </Empty>
      ) : (
        <>
          {has.dress > 0 && has.top > 0 && has.bottom > 0 && (
            <Segmented value={mode} onChange={setMode} options={[{ value: 'separates', label: 'Arriba + abajo' }, { value: 'dress', label: 'Vestido' }]} />
          )}
          <div class="chips scroll-x" style={{ marginTop: 12 }}>
            {of('outer').length > 0 && <Chip icon="outer" active={extras.outer} onClick={() => setExtras({ ...extras, outer: !extras.outer })}>Abrigo</Chip>}
            {of('bag').length > 0 && <Chip icon="bag" active={extras.bag} onClick={() => setExtras({ ...extras, bag: !extras.bag })}>Bolso</Chip>}
            {of('accessory').length > 0 && <Chip icon="accessory" active={extras.accessory} onClick={() => setExtras({ ...extras, accessory: !extras.accessory })}>Complemento</Chip>}
            {s.items.some((i) => i.status === 'wish') && <Chip icon="heart" active={includeWish} onClick={() => setIncludeWish(!includeWish)}>Con deseos</Chip>}
          </div>
          {weather.code && <p class="note" style={{ marginTop: 8 }}>Hoy: {weather.today.max}° · {weather.code.tip}</p>}

          {lanes.map((l) => (
            <Lane key={l.slot + includeWish} label={l.label} items={of(l.slot)} optional={l.optional} short={l.short}
              index={indexOf(l)} onIndex={(i) => setIdx((p) => ({ ...p, [l.slot]: i }))}
              locked={!!locked[l.slot]} onLock={() => setLocked({ ...locked, [l.slot]: !locked[l.slot] })} />
          ))}

          <div class="section stack">
            <button class="btn clay block" onClick={surprise}><Icon name="shuffle" />Sorpréndeme</button>
            <div class="btn-row">
              <button class="btn primary" onClick={() => setSaving(true)}><Icon name="check" />Guardar</button>
              <button class="btn" onClick={wearToday}><Icon name="calendar" size={19} />Hoy</button>
              <button class="btn" onClick={() => go(`collage?items=${Object.values(current()).join(',')}`)}><Icon name="layers" size={19} />Collage</button>
            </div>
            <p class="note center">El candado deja fija esa prenda cuando pulsas «Sorpréndeme».</p>
          </div>
        </>
      )}
      <SaveLookSheet open={saving} onClose={() => setSaving(false)} onSave={doSave} initialName="" />
    </div>
  );
}
