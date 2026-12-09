// Calendario: qué te pusiste cada día y qué te vas a poner
import { useState } from 'preact/hooks';
import { Icon } from '../components/Icon.jsx';
import { Header, Cutout, Sheet, OutfitBoard, ItemPicker } from '../components/ui.jsx';
import { useStore, setWear, clearWear, toast, byId as getById } from '../lib/store.js';
import { go } from '../lib/router.js';
import { layoutFromItems } from '../lib/outfit.js';
import { MONTHS, dayKey, parseDay, prettyDay, cap } from '../lib/catalog.js';

const DOW = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];
const PRIORITY = ['dress', 'top', 'outer', 'bottom', 'shoes', 'bag', 'accessory'];

function mainItem(ids, byId) {
  const its = ids.map((id) => byId[id]).filter(Boolean);
  return its.sort((a, b) => PRIORITY.indexOf(a.category) - PRIORITY.indexOf(b.category))[0];
}

export function Calendar({ params = {} }) {
  const s = useStore();
  const byId = getById();
  const today = dayKey();
  const start = params.d ? parseDay(params.d) : new Date();
  const [month, setMonth] = useState({ y: start.getFullYear(), m: start.getMonth() });
  const [open, setOpen] = useState(params.d || null);
  const [pickLook, setPickLook] = useState(false);
  const [pickItems, setPickItems] = useState(false);

  const first = new Date(month.y, month.m, 1);
  const offset = (first.getDay() + 6) % 7; // lunes primero
  const daysIn = new Date(month.y, month.m + 1, 0).getDate();
  const cells = [];
  for (let i = 0; i < offset; i++) cells.push(null);
  for (let d = 1; d <= daysIn; d++) cells.push(dayKey(new Date(month.y, month.m, d)));
  const move = (k) => { const d = new Date(month.y, month.m + k, 1); setMonth({ y: d.getFullYear(), m: d.getMonth() }); };

  const monthWears = cells.filter(Boolean).map((k) => s.wears[k]).filter((w) => w && w.date <= today);
  const counts = {};
  for (const w of monthWears) for (const id of w.itemIds) counts[id] = (counts[id] || 0) + 1;
  const topId = Object.entries(counts).sort((a, b) => b[1] - a[1])[0];

  const w = open && s.wears[open];
  const look = w && ((w.outfitId && s.outfits.find((o) => o.id === w.outfitId)) || { bg: 'lino', layers: layoutFromItems(w.itemIds, byId) });

  return (
    <div class="page">
      <Header title="Calendario" backTo="mas" />
      <div class="cal-head">
        <button class="icon-btn" onClick={() => move(-1)} aria-label="Mes anterior"><Icon name="left" /></button>
        <h2>{MONTHS[month.m]} {month.y}</h2>
        <button class="icon-btn" onClick={() => move(1)} aria-label="Mes siguiente"><Icon name="right" /></button>
      </div>
      <div class="cal">
        {DOW.map((d) => <div key={d} class="dow">{d}</div>)}
        {cells.map((k, i) => {
          if (!k) return <div key={'e' + i} class="day out" />;
          const wr = s.wears[k];
          const it = wr && mainItem(wr.itemIds, byId);
          return (
            <button key={k} class={`day ${k === today ? 'today' : ''} ${wr && k > today ? 'planned' : ''}`} onClick={() => setOpen(k)} aria-label={prettyDay(k)}>
              <span class="num">{parseDay(k).getDate()}</span>
              {it && <Cutout item={it} />}
            </button>
          );
        })}
      </div>

      <div class="section stat-grid">
        <div class="stat"><b>{monthWears.length}</b><span>{monthWears.length === 1 ? 'día apuntado' : 'días apuntados'} este mes</span></div>
        <div class="stat">
          {topId && byId[topId[0]] ? (
            <button class="row" style={{ gap: 10, width: '100%', textAlign: 'left' }} onClick={() => go(`prenda/${topId[0]}`)}>
              <span style={{ width: 40, height: 46, display: 'grid', placeItems: 'center' }}><Cutout item={byId[topId[0]]} /></span>
              <span><b style={{ fontSize: 22 }}>{topId[1]}×</b><span>la que más</span></span>
            </button>
          ) : <><b>—</b><span>la más usada</span></>}
        </div>
      </div>
      <p class="note section">Toca un día para apuntar lo que te pusiste o planificar lo que te vas a poner.</p>

      <Sheet open={!!open} onClose={() => setOpen(null)} title={open ? cap(prettyDay(open)) : ''}>
        {open && (
          <div class="stack" style={{ gap: 14 }}>
            {look ? (
              <>
                <OutfitBoard outfit={look} byId={byId} />
                <label class="field">
                  <span>Nota</span>
                  <input key={open} defaultValue={w.note || ''} placeholder={open > today ? '¿Para qué plan?' : '¿Adónde fuiste?'}
                    onChange={(e) => setWear(open, { outfitId: w.outfitId, itemIds: w.itemIds, note: e.currentTarget.value })} />
                </label>
                <div class="btn-row">
                  <button class="btn" onClick={() => setPickLook(true)}>Otro look</button>
                  <button class="btn" onClick={() => setPickItems(true)}>Cambiar prendas</button>
                </div>
                <button class="btn ghost block" style={{ color: 'var(--danger)' }} onClick={async () => { await clearWear(open); toast('Día vaciado'); }}><Icon name="trash" size={18} />Quitar de este día</button>
              </>
            ) : (
              <>
                <p class="muted">{open > today ? 'Planifica qué te vas a poner.' : open === today ? '¿Qué llevas hoy?' : '¿Qué te pusiste?'}</p>
                <button class="btn primary block" onClick={() => setPickLook(true)} disabled={!s.outfits.length}><Icon name="layers" size={19} />Elegir un look guardado</button>
                <button class="btn block" onClick={() => setPickItems(true)}><Icon name="hanger" size={19} />Elegir prendas sueltas</button>
                {open >= today && <button class="btn soft block" onClick={() => go('sorpresa')}><Icon name="sparkles" size={19} />Que me sorprenda</button>}
              </>
            )}
          </div>
        )}
      </Sheet>

      <Sheet open={pickLook} onClose={() => setPickLook(false)} title="Elige un look" tall>
        <div class="grid">
          {s.outfits.map((o) => (
            <button key={o.id} class="look-card" onClick={async () => { await setWear(open, { outfitId: o.id, note: s.wears[open]?.note || '' }); setPickLook(false); }}>
              <OutfitBoard outfit={o} byId={byId} />
              <div class="look-name">{o.name}</div>
            </button>
          ))}
        </div>
      </Sheet>
      <ItemPicker open={pickItems} multi initial={w?.itemIds || []} title="¿Qué prendas?" onClose={() => setPickItems(false)}
        onDone={async (ids) => { setPickItems(false); if (ids.length) await setWear(open, { itemIds: ids, note: s.wears[open]?.note || '' }); else await clearWear(open); }} />
    </div>
  );
}
