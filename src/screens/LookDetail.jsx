// Ficha de un look: compartir, ponérselo, planificarlo, editarlo
import { useState } from 'preact/hooks';
import { Icon } from '../components/Icon.jsx';
import { Header, OutfitBoard, ItemCard, Sheet, Empty, Spinner, ask } from '../components/ui.jsx';
import { SaveLookSheet } from '../components/LookBits.jsx';
import { useStore, saveOutfit, deleteOutfit, setWear, toast, byId as getById } from '../lib/store.js';
import { go, back } from '../lib/router.js';
import { outfitItemIds } from '../lib/outfit.js';
import { STYLE, dayKey, prettyDay } from '../lib/catalog.js';
import { outfitPNG, shareFile } from '../lib/render.js';

export function LookDetail({ id }) {
  const s = useStore();
  const byId = getById();
  const o = s.outfits.find((x) => x.id === id);
  const [plan, setPlan] = useState(false);
  const [date, setDate] = useState(dayKey());
  const [renaming, setRenaming] = useState(false);
  const [sharing, setSharing] = useState(false);
  if (!o) return <div class="page"><Header title="Look" backTo="looks" /><Empty title="No encontrado" text="Puede que lo hayas borrado." /></div>;

  const ids = outfitItemIds(o);
  const today = dayKey();
  const dates = Object.values(s.wears).filter((w) => w.outfitId === o.id).map((w) => w.date).sort();
  const past = dates.filter((d) => d <= today);
  const future = dates.filter((d) => d > today);

  async function share() {
    setSharing(true);
    try {
      const blob = await outfitPNG(o, byId, { title: o.name || '' });
      const r = await shareFile(blob, `${(o.name || 'look').replace(/[^\p{L}\p{N} _-]/gu, '').trim() || 'look'}.png`, o.name || 'Mi look');
      if (r === 'downloaded') toast('Imagen guardada');
    } catch (e) {
      toast('No se ha podido crear la imagen', { error: true });
    } finally { setSharing(false); }
  }
  async function wearOn(d) {
    await setWear(d, { outfitId: o.id });
    setPlan(false);
    toast(d === today ? '¡Apuntado para hoy!' : `Planificado para el ${prettyDay(d)}`);
  }
  async function duplicate() {
    const copy = await saveOutfit({ ...JSON.parse(JSON.stringify(o)), id: undefined, createdAt: undefined, name: `${o.name || 'Look'} (copia)`, favorite: false });
    go(`collage/${copy.id}`);
  }
  async function remove() {
    if (!(await ask({ title: '¿Borrar este look?', text: 'Las prendas siguen en tu armario.', ok: 'Borrar', danger: true }))) return;
    await deleteOutfit(o.id);
    toast('Look borrado');
    back('looks');
  }

  return (
    <div class="page">
      <Header title={o.name || 'Look'} sub={(o.tags || []).map((t) => STYLE[t]?.label).join(' · ')} backTo="looks"
        actions={<>
          <button class={`icon-btn ${o.favorite ? 'on' : ''}`} onClick={() => saveOutfit({ ...o, favorite: !o.favorite })} aria-label="Favorito"><Icon name="heart" fill={o.favorite} /></button>
          <button class="icon-btn" onClick={() => go(`collage/${o.id}`)} aria-label="Editar"><Icon name="edit" /></button>
        </>} />
      <OutfitBoard outfit={o} byId={byId} thumbs={false} />

      <div class="section stack">
        <div class="btn-row">
          <button class="btn primary" onClick={() => wearOn(today)}><Icon name="check" />Me lo pongo hoy</button>
          <button class="btn" onClick={() => setPlan(true)}><Icon name="calendar" size={19} />Planificar</button>
        </div>
        <button class="btn soft block" onClick={share} disabled={sharing}>{sharing ? <Spinner size={18} /> : <Icon name="share" />}Compartir imagen</button>
      </div>

      <div class="section">
        <p class="note">
          {past.length ? `Te lo has puesto ${past.length} ${past.length === 1 ? 'vez' : 'veces'}, la última el ${prettyDay(past[past.length - 1], { weekday: false })}.` : 'Todavía no lo has estrenado.'}
          {future.length ? ` Planificado para el ${prettyDay(future[0])}.` : ''}
        </p>
      </div>

      <div class="section">
        <div class="section-head"><h2>Prendas</h2></div>
        <div class="grid grid-3">
          {ids.map((iid) => byId[iid] && <ItemCard key={iid} item={byId[iid]} compact onClick={() => go(`prenda/${iid}`)} />)}
        </div>
      </div>

      <div class="section menu">
        <button onClick={() => setRenaming(true)}><span class="mi"><Icon name="tag" size={20} /></span><span class="mt"><b>Nombre y ocasión</b></span><Icon name="right" size={18} /></button>
        <button onClick={duplicate}><span class="mi"><Icon name="copy" size={20} /></span><span class="mt"><b>Duplicar y editar</b><span>Para hacer una variante</span></span><Icon name="right" size={18} /></button>
        <button onClick={remove}><span class="mi" style={{ color: 'var(--danger)' }}><Icon name="trash" size={20} /></span><span class="mt"><b style={{ color: 'var(--danger)' }}>Borrar look</b></span></button>
      </div>

      <Sheet open={plan} onClose={() => setPlan(false)} title="¿Qué día te lo pones?"
        footer={<button class="btn primary block" onClick={() => wearOn(date)}>Apuntar</button>}>
        <label class="field"><span>Fecha</span><input type="date" value={date} onInput={(e) => setDate(e.currentTarget.value)} /></label>
        {s.wears[date] && <p class="note" style={{ marginTop: 10 }}>Ese día ya tiene un look apuntado: se sustituirá.</p>}
      </Sheet>
      <SaveLookSheet open={renaming} onClose={() => setRenaming(false)} title="Nombre y ocasión" initialName={o.name || ''} initialTags={o.tags || []}
        onSave={async (name, tags) => { await saveOutfit({ ...o, name: name || o.name, tags }); setRenaming(false); }} />
    </div>
  );
}
