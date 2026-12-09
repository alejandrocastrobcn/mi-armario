// Maletas: viajes con looks, prendas y lista de cosas que llevar
import { useEffect, useLayoutEffect, useState } from 'preact/hooks';
import { Icon } from '../components/Icon.jsx';
import { Header, Sheet, Empty, OutfitBoard, Cutout, ItemPicker, Progress, Spinner, ask } from '../components/ui.jsx';
import { CitySearch } from '../components/CitySearch.jsx';
import { useStore, saveTrip, deleteTrip, saveOutfit, toast, byId as getById } from '../lib/store.js';
import { go, back } from '../lib/router.js';
import { uid } from '../lib/db.js';
import { CATEGORIES, CAT, dayKey, parseDay, prettyDay, daysBetween, MONTHS, seasonOf, plural } from '../lib/catalog.js';
import { outfitItemIds, generateOutfit, autoLayout, comboKey } from '../lib/outfit.js';
import { forecast, describe, dressCode } from '../lib/weather.js';

const DEFAULT_EXTRAS = ['Documentación', 'Cargador del móvil', 'Neceser', 'Ropa interior', 'Pijama', 'Gafas de sol'];

function range(t) {
  if (!t.start) return '';
  const a = parseDay(t.start), b = parseDay(t.end || t.start);
  const n = daysBetween(t.start, t.end || t.start) + 1;
  const txt = t.start === (t.end || t.start)
    ? `El ${a.getDate()} de ${MONTHS[a.getMonth()]}`
    : a.getMonth() === b.getMonth()
    ? `Del ${a.getDate()} al ${b.getDate()} de ${MONTHS[b.getMonth()]}`
    : `Del ${a.getDate()} de ${MONTHS[a.getMonth()]} al ${b.getDate()} de ${MONTHS[b.getMonth()]}`;
  return `${txt} · ${n} ${n === 1 ? 'día' : 'días'}`;
}

function tripItems(t, s) {
  const ids = new Set(t.itemIds || []);
  for (const oid of t.outfitIds || []) {
    const o = s.outfits.find((x) => x.id === oid);
    if (o) outfitItemIds(o).forEach((id) => ids.add(id));
  }
  return [...ids];
}

function packedCount(t, s) {
  const ids = tripItems(t, s);
  const extras = t.extras || [];
  const total = ids.length + extras.length;
  const done = ids.filter((id) => t.packed?.[id]).length + extras.filter((e) => e.done).length;
  return { total, done };
}

function TripForm({ open, onClose, trip, onSave }) {
  const [t, setT] = useState(trip);
  useLayoutEffect(() => { if (open) setT(trip); }, [open]);
  return (
    <Sheet open={open} onClose={onClose} title={trip.id ? 'Editar viaje' : 'Nuevo viaje'} tall
      footer={<button class="btn primary block" disabled={!t.name || !t.start} onClick={() => onSave(t)}>Guardar</button>}>
      <div class="stack" style={{ gap: 16 }}>
        <label class="field"><span>Nombre</span><input value={t.name} placeholder="Ej.: Escapada a Lisboa" onInput={(e) => setT({ ...t, name: e.currentTarget.value })} /></label>
        <div class="row" style={{ gap: 12 }}>
          <label class="field" style={{ flex: 1 }}><span>Ida</span><input type="date" value={t.start} onInput={(e) => { const v = e.currentTarget.value; setT({ ...t, start: v, end: t.end && t.end >= v ? t.end : v }); }} /></label>
          <label class="field" style={{ flex: 1 }}><span>Vuelta</span><input type="date" value={t.end} min={t.start} onInput={(e) => setT({ ...t, end: e.currentTarget.value })} /></label>
        </div>
        <div class="field">
          <span>Destino {t.place && <span class="muted">· {t.place.name}</span>}</span>
          {t.place
            ? <button class="btn sm" onClick={() => setT({ ...t, place: null })}><Icon name="x" size={16} />Cambiar destino</button>
            : <CitySearch onPick={(p) => setT({ ...t, place: p })} placeholder="Ciudad de destino" />}
        </div>
      </div>
    </Sheet>
  );
}

export function Trips() {
  const s = useStore();
  const today = dayKey();
  const [form, setForm] = useState(false);
  const blank = { name: '', start: today, end: today, place: null, outfitIds: [], itemIds: [], packed: {}, extras: DEFAULT_EXTRAS.map((text) => ({ id: uid(), text, done: false })) };
  const upcoming = s.trips.filter((t) => (t.end || t.start) >= today);
  const past = s.trips.filter((t) => (t.end || t.start) < today).reverse();

  const card = (t) => {
    const p = packedCount(t, s);
    return (
      <button key={t.id} class="trip-card" onClick={() => go(`maleta/${t.id}`)}>
        <h3>{t.name}</h3>
        <p class="meta">{range(t)}{t.place ? ` · ${t.place.name}` : ''}</p>
        {p.total > 0 && <><Progress value={p.done / p.total} /><p class="note" style={{ marginTop: 6 }}>{p.done} de {p.total} en la maleta</p></>}
      </button>
    );
  };

  return (
    <div class="page">
      <Header title="Maletas" backTo="mas" actions={<button class="icon-btn" onClick={() => setForm(true)} aria-label="Nuevo viaje"><Icon name="plus" /></button>} />
      {!s.trips.length ? (
        <Empty icon="suitcase" title="Prepara tu próximo viaje" text="Elige los looks de cada día, mira el tiempo del destino y marca lo que ya está en la maleta.">
          <button class="btn primary" onClick={() => setForm(true)}><Icon name="plus" />Nuevo viaje</button>
        </Empty>
      ) : (
        <div class="stack">
          {upcoming.map(card)}
          {past.length > 0 && <><h2 class="section" style={{ fontSize: 19 }}>Viajes pasados</h2>{past.map(card)}</>}
        </div>
      )}
      <TripForm open={form} trip={blank} onClose={() => setForm(false)} onSave={async (t) => { const saved = await saveTrip(t); setForm(false); go(`maleta/${saved.id}`); }} />
    </div>
  );
}

export function TripDetail({ id }) {
  const s = useStore();
  const byId = getById();
  const t = s.trips.find((x) => x.id === id);
  const [edit, setEdit] = useState(false);
  const [pickLooks, setPickLooks] = useState(false);
  const [pickItems, setPickItems] = useState(false);
  const [fc, setFc] = useState(null);
  const [newExtra, setNewExtra] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!t?.place) { setFc(null); return; }
    forecast(t.place).then((f) => setFc(f.days.filter((d) => d.date >= t.start && d.date <= (t.end || t.start)))).catch(() => setFc(null));
  }, [t?.place?.lat, t?.start, t?.end]);

  if (!t) return <div class="page"><Header title="Viaje" backTo="maletas" /><Empty title="No encontrado" /></div>;
  const ids = tripItems(t, s);
  const p = packedCount(t, s);
  const upd = (patch) => saveTrip({ ...t, ...patch });
  const togglePacked = (iid) => upd({ packed: { ...(t.packed || {}), [iid]: !t.packed?.[iid] } });
  const nDays = daysBetween(t.start, t.end || t.start) + 1;

  async function proposeLooks() {
    setBusy(true);
    try {
      const closet = s.items.filter((i) => i.status !== 'wish');
      const want = Math.min(7, Math.max(1, nDays - (t.outfitIds || []).length));
      // estaciones según el tiempo del destino o la época del viaje
      let seasons = [seasonOf(parseDay(t.start))], needOuter = null;
      if (fc && fc.length) {
        const avg = { max: Math.round(fc.reduce((a, d) => a + d.max, 0) / fc.length), min: Math.round(fc.reduce((a, d) => a + d.min, 0) / fc.length), rain: Math.max(...fc.map((d) => d.rain)), code: fc[0].code };
        const dc = dressCode(avg); seasons = dc.seasons; needOuter = dc.needOuter;
      }
      const seen = new Set();
      const newIds = [];
      for (let k = 0; k < want; k++) {
        const res = generateOutfit(closet, { seasons, needOuter, avoid: seen });
        if (!res) break;
        const key = comboKey(res);
        if (seen.has(key)) continue;
        seen.add(key);
        const o = await saveOutfit({ name: `${t.name} · ${k + 1}`, tags: [], bg: 'lino', layers: autoLayout(res, byId) });
        newIds.push(o.id);
      }
      if (newIds.length) { await upd({ outfitIds: [...(t.outfitIds || []), ...newIds] }); toast(newIds.length === 1 ? 'Un look añadido al viaje' : `${newIds.length} looks añadidos al viaje`); }
      else toast('Necesitas más prendas para proponer looks', { error: true });
    } finally { setBusy(false); }
  }
  async function remove() {
    if (!(await ask({ title: '¿Borrar este viaje?', text: 'Los looks y prendas no se borran.', ok: 'Borrar', danger: true }))) return;
    await deleteTrip(t.id);
    back('maletas');
  }
  const addExtra = (e) => {
    e.preventDefault();
    if (!newExtra.trim()) return;
    upd({ extras: [...(t.extras || []), { id: uid(), text: newExtra.trim(), done: false }] });
    setNewExtra('');
  };

  const looks = (t.outfitIds || []).map((oid) => s.outfits.find((o) => o.id === oid)).filter(Boolean);
  return (
    <div class="page">
      <Header title={t.name} sub={`${range(t)}${t.place ? ` · ${t.place.name}` : ''}`} backTo="maletas"
        actions={<button class="icon-btn" onClick={() => setEdit(true)} aria-label="Editar"><Icon name="edit" /></button>} />

      {p.total > 0 && (
        <div class="card" style={{ padding: 16 }}>
          <div class="row between" style={{ marginBottom: 8 }}><b>En la maleta</b><span class="muted">{p.done} de {p.total}</span></div>
          <Progress value={p.done / p.total} />
        </div>
      )}

      {fc && fc.length > 0 && (
        <div class="section">
          <div class="section-head"><h2>El tiempo allí</h2></div>
          <div class="fc-row">
            {fc.map((d) => (
              <div key={d.date} class="fc">
                <span class="muted">{parseDay(d.date).getDate()}</span>
                <Icon name={describe(d.code).icon} size={22} style={{ margin: '4px auto', color: 'var(--sage-ink)' }} />
                <b>{d.max}°</b><span class="muted">{d.min}°</span>
              </div>
            ))}
          </div>
        </div>
      )}
      {t.place && fc && !fc.length && <p class="note section">La previsión del tiempo aparecerá unos días antes del viaje.</p>}

      <div class="section">
        <div class="section-head"><h2>Looks del viaje</h2><span class="muted">{looks.length} de {plural(nDays, 'día', 'días')}</span></div>
        {looks.length > 0 && (
          <div class="grid" style={{ marginBottom: 12 }}>
            {looks.map((o) => (
              <div key={o.id} style={{ position: 'relative' }}>
                <button class="look-card" onClick={() => go(`look/${o.id}`)}><OutfitBoard outfit={o} byId={byId} /><div class="look-name">{o.name}</div></button>
                <button class="flip-btn" onClick={() => upd({ outfitIds: t.outfitIds.filter((x) => x !== o.id) })} aria-label="Quitar del viaje"><Icon name="x" size={16} /></button>
              </div>
            ))}
          </div>
        )}
        <div class="btn-row">
          <button class="btn" onClick={() => setPickLooks(true)} disabled={!s.outfits.length}><Icon name="layers" size={18} />Añadir looks</button>
          <button class="btn soft" onClick={proposeLooks} disabled={busy}>{busy ? <Spinner size={18} /> : <Icon name="sparkles" size={18} />}Proponer</button>
        </div>
      </div>

      <div class="section">
        <div class="section-head"><h2>Prendas</h2><button class="link" onClick={() => setPickItems(true)}>Añadir sueltas</button></div>
        {ids.length ? (
          <div class="panel">
            {CATEGORIES.map((c) => {
              const list = ids.filter((iid) => byId[iid]?.category === c.key);
              return list.map((iid) => (
                <button key={iid} class={`check-row ${t.packed?.[iid] ? 'done' : ''}`} onClick={() => togglePacked(iid)}>
                  <span class="box">{t.packed?.[iid] && <Icon name="check" size={16} />}</span>
                  <span class="thumb"><Cutout item={byId[iid]} /></span>
                  <span class="lbl">{byId[iid].name}<br /><span class="small muted">{CAT[c.key].label}</span></span>
                </button>
              ));
            })}
          </div>
        ) : <p class="note">Añade looks o prendas sueltas y aparecerán aquí para ir marcándolas.</p>}
      </div>

      <div class="section">
        <div class="section-head"><h2>No olvides</h2></div>
        <div class="panel">
          {(t.extras || []).map((x) => (
            <div key={x.id} class="row">
              <button class={`check-row ${x.done ? 'done' : ''}`} onClick={() => upd({ extras: t.extras.map((y) => (y.id === x.id ? { ...y, done: !y.done } : y)) })}>
                <span class="box">{x.done && <Icon name="check" size={16} />}</span>
                <span class="lbl">{x.text}</span>
              </button>
              <button class="icon-btn" onClick={() => upd({ extras: t.extras.filter((y) => y.id !== x.id) })} aria-label="Quitar"><Icon name="x" size={18} /></button>
            </div>
          ))}
          <form class="row" style={{ padding: '10px 0' }} onSubmit={addExtra}>
            <input class="input" value={newExtra} onInput={(e) => setNewExtra(e.currentTarget.value)} placeholder="Añadir otra cosa…" />
            <button class="btn sm" type="submit"><Icon name="plus" size={18} /></button>
          </form>
        </div>
      </div>

      <button class="btn ghost block section" style={{ color: 'var(--danger)' }} onClick={remove}><Icon name="trash" size={18} />Borrar viaje</button>

      <TripForm open={edit} trip={t} onClose={() => setEdit(false)} onSave={async (x) => { await saveTrip(x); setEdit(false); }} />
      <Sheet open={pickLooks} onClose={() => setPickLooks(false)} title="Añadir looks" tall>
        <div class="grid">
          {s.outfits.filter((o) => !(t.outfitIds || []).includes(o.id)).map((o) => (
            <button key={o.id} class="look-card" onClick={() => { upd({ outfitIds: [...(t.outfitIds || []), o.id] }); setPickLooks(false); }}>
              <OutfitBoard outfit={o} byId={byId} /><div class="look-name">{o.name}</div>
            </button>
          ))}
        </div>
      </Sheet>
      <ItemPicker open={pickItems} multi initial={t.itemIds || []} title="Prendas sueltas" onClose={() => setPickItems(false)}
        onDone={(sel) => { upd({ itemIds: sel }); setPickItems(false); }} />
    </div>
  );
}
