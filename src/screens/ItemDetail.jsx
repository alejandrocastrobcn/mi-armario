// Ficha de una prenda
import { useEffect, useLayoutEffect, useState } from 'preact/hooks';
import { Icon } from '../components/Icon.jsx';
import { Header, Cutout, Chip, ColorDot, Sheet, OutfitBoard, Empty, Spinner, ask } from '../components/ui.jsx';
import { ItemForm } from '../components/ItemForm.jsx';
import { Retouch } from '../components/Retouch.jsx';
import { PhotoButtons, progressText } from './AddItem.jsx';
import { useStore, saveItem, deleteItem, setWear, wearStats, toast, byId as getById } from '../lib/store.js';
import { go, back } from '../lib/router.js';
import { CAT, SEASON, STYLE, euro, dayKey, prettyDay, shortDay } from '../lib/catalog.js';
import { COLOR } from '../lib/colors.js';
import { outfitItemIds } from '../lib/outfit.js';
import { loadSide, replaceSide, removeBack, processFile } from '../lib/itemImages.js';

export function ItemDetail({ id }) {
  const s = useStore();
  const item = s.items.find((i) => i.id === id);
  const [flipped, setFlipped] = useState(false);
  const [editing, setEditing] = useState(false);
  if (!item) return <div class="page"><Header title="Prenda" backTo="armario" /><Empty title="No encontrada" text="Puede que la hayas borrado." /></div>;

  const { count, last } = wearStats();
  const wears = count[item.id] || 0;
  const looks = s.outfits.filter((o) => outfitItemIds(o).includes(item.id));
  const cat = CAT[item.category];
  const today = dayKey();

  async function wearToday() {
    const w = s.wears[today];
    const ids = [...new Set([...(w?.itemIds || []), item.id])];
    await setWear(today, { outfitId: null, itemIds: ids, note: w?.note || '' });
    toast('Apuntada en el calendario de hoy');
  }
  async function gotIt() {
    await saveItem({ ...item, status: 'closet', createdAt: Date.now() });
    toast('¡Ya está en tu armario!');
  }
  const fav = () => saveItem({ ...item, favorite: !item.favorite });

  return (
    <div class="page">
      <Header
        title={item.name || cat?.label}
        sub={[item.type, item.brand].filter(Boolean).join(' · ')}
        backTo="armario"
        actions={<>
          <button class={`icon-btn ${item.favorite ? 'on' : ''}`} onClick={fav} aria-label="Favorita"><Icon name="heart" fill={item.favorite} /></button>
          <button class="icon-btn" onClick={() => setEditing(true)} aria-label="Editar"><Icon name="edit" /></button>
        </>}
      />
      <div class="hero">
        <div class={`flip ${flipped ? 'on' : ''}`}>
          <div class="face front"><Cutout item={item} thumb={false} /></div>
          {item.back && <div class="face back"><Cutout item={item} side="back" thumb={false} /></div>}
        </div>
        {item.status === 'wish' && <span class="wish-badge" style={{ top: 14, left: 14 }}>Deseo</span>}
      </div>
      {item.back && (
        <div class="hero-tools">
          <button class="btn sm soft" onClick={() => setFlipped(!flipped)}><Icon name="flip" size={17} />{flipped ? 'Ver delante' : 'Ver detrás'}</button>
        </div>
      )}

      {item.status === 'wish' ? (
        <div class="section stack">
          <button class="btn clay block" onClick={gotIt}><Icon name="check" />¡Ya la tengo!</button>
          <div class="btn-row">
            <button class="btn" onClick={() => go(`sorpresa?lock=${item.id}&wish=1`)}><Icon name="shuffle" size={19} />¿Con qué combina?</button>
            {item.link && <a class="btn" href={item.link} target="_blank" rel="noopener"><Icon name="link" size={19} />Tienda</a>}
          </div>
        </div>
      ) : (
        <>
          <div class="section facts">
            <div class="fact"><b>{wears}</b><span>{wears === 1 ? 'vez puesta' : 'veces puesta'}</span></div>
            <div class="fact"><b>{item.price ? euro(wears ? item.price / wears : item.price) : '—'}</b><span>por uso</span></div>
            <div class="fact"><b>{last[item.id] ? shortDay(last[item.id]) : 'Nunca'}</b><span>última vez</span></div>
          </div>
          <div class="section btn-row">
            <button class="btn primary" onClick={wearToday}><Icon name="calendar" size={19} />Me la pongo hoy</button>
            <button class="btn" onClick={() => go(`sorpresa?lock=${item.id}`)}><Icon name="shuffle" size={19} />Combinar</button>
          </div>
        </>
      )}

      <div class="section panel">
        <dl style={{ margin: 0 }}>
          <div class="kv"><dt>Categoría</dt><dd>{cat?.long}{item.type ? ` · ${item.type}` : ''}</dd></div>
          {!!item.colors?.length && <div class="kv"><dt>Colores</dt><dd class="row wrap" style={{ gap: 10 }}>{item.colors.map((k) => <span key={k} class="row" style={{ gap: 6 }}><ColorDot k={k} />{COLOR[k]?.label}</span>)}</dd></div>}
          {!!item.seasons?.length && <div class="kv"><dt>Temporada</dt><dd>{item.seasons.length === 4 ? 'Todo el año' : item.seasons.map((k) => SEASON[k]?.label).join(', ')}</dd></div>}
          {!!item.styles?.length && <div class="kv"><dt>Para</dt><dd>{item.styles.map((k) => STYLE[k]?.label).join(', ')}</dd></div>}
          {item.price != null && <div class="kv"><dt>Precio</dt><dd>{euro(item.price)}</dd></div>}
          {item.notes && <div class="kv"><dt>Notas</dt><dd style={{ whiteSpace: 'pre-wrap' }}>{item.notes}</dd></div>}
          <div class="kv"><dt>{item.status === 'wish' ? 'Añadida a deseos' : 'En tu armario desde'}</dt><dd>{prettyDay(dayKey(new Date(item.createdAt)), { weekday: false })}</dd></div>
        </dl>
      </div>

      <div class="section">
        <div class="section-head"><h2>Looks con esta prenda</h2><button class="link" onClick={() => go(`collage?with=${item.id}`)}>Crear look</button></div>
        {looks.length ? (
          <div class="grid">
            {looks.map((o) => (
              <button key={o.id} class="look-card" onClick={() => go(`look/${o.id}`)}>
                <OutfitBoard outfit={o} byId={getById()} />
                <div class="look-name">{o.name || 'Look'}</div>
              </button>
            ))}
          </div>
        ) : <p class="note">Todavía no aparece en ningún look.</p>}
      </div>

      <EditItem open={editing} item={item} onClose={() => setEditing(false)} />
    </div>
  );
}

function EditItem({ open, item, onClose }) {
  const [form, setForm] = useState(item);
  const [busy, setBusy] = useState(null);
  const [retouch, setRetouch] = useState(null);
  const touched = new Set(['name']);
  useLayoutEffect(() => { if (open) setForm(item); }, [open]);

  async function save() {
    await saveItem({ ...item, ...pickForm(form) });
    toast('Cambios guardados');
    onClose();
  }
  async function remove() {
    const ok = await ask({ title: '¿Borrar esta prenda?', text: 'También se quitará de tus looks y maletas. No se puede deshacer.', ok: 'Borrar', danger: true });
    if (!ok) return;
    onClose();
    await deleteItem(item.id);
    toast('Prenda borrada');
    back('armario');
  }
  async function startRetouch(which) {
    setBusy({ text: 'Abriendo…' });
    try {
      const side = await loadSide(item, which);
      if (side) setRetouch({ which, ...side });
    } finally { setBusy(null); }
  }
  async function applySide(which, side) {
    setBusy({ text: 'Guardando…' });
    try {
      const it = { ...item };
      await replaceSide(it, which, side);
      await saveItem(it);
      toast('Foto actualizada');
    } catch (e) {
      toast('No se ha podido guardar la foto', { error: true });
    } finally { setBusy(null); }
  }
  async function newPhoto(which, file) {
    setBusy({ text: 'Preparando…' });
    try {
      const side = await processFile(file, { onProgress: (p) => setBusy({ text: progressText(p) }) });
      await applySide(which, side);
    } catch (e) {
      toast('No se ha podido procesar la foto', { error: true });
      setBusy(null);
    }
  }
  async function dropBack() {
    const it = { ...item };
    await removeBack(it);
    await saveItem(it);
    toast('Foto de detrás quitada');
  }

  return (
    <>
      <Sheet open={open && !retouch} onClose={onClose} title="Editar prenda" tall
        footer={<button class="btn primary block" onClick={save}>Guardar cambios</button>}>
        <div class="stack" style={{ gap: 22 }}>
          <div class="field">
            <span>Fotos</span>
            {busy ? <div class="ai-banner"><Spinner size={20} /> {busy.text}</div> : (
              <div class="sides">
                {['front', 'back'].map((k) => {
                  const has = k === 'front' || item.back;
                  return (
                    <div class="side" key={k}>
                      <div class="side-label">{k === 'front' ? 'Delante' : 'Detrás'}</div>
                      <div class={`shot ${has ? 'done' : ''}`} style={{ aspectRatio: '4/5' }}>
                        {has ? <Cutout item={item} side={k} /> : <p class="small muted">Sin foto</p>}
                      </div>
                      {has && item[k === 'back' ? 'backOrig' : 'frontOrig'] && <button class="btn sm soft" onClick={() => startRetouch(k)}><Icon name="brush" size={17} />Retocar</button>}
                      <PhotoButtons compact primaryLabel={has ? 'Cambiar' : 'Añadir'} onFile={(f) => newPhoto(k, f)} />
                      {k === 'back' && item.back && <button class="btn sm ghost" onClick={dropBack}>Quitar foto</button>}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
          <ItemForm value={form} onChange={setForm} touched={touched} />
          <button class="toggle" onClick={() => setForm({ ...form, status: form.status === 'wish' ? 'closet' : 'wish' })}>
            <span>Está en la lista de deseos (aún no la tengo)</span>
            <span class={`switch ${form.status === 'wish' ? 'on' : ''}`} />
          </button>
          <button class="btn ghost block" style={{ color: 'var(--danger)' }} onClick={remove}><Icon name="trash" size={19} />Borrar prenda</button>
        </div>
      </Sheet>
      {retouch && (
        <Retouch orig={retouch.orig} cut={retouch.cut} onCancel={() => setRetouch(null)}
          onDone={(c) => { const r = retouch; setRetouch(null); applySide(r.which, { orig: r.orig, cut: c }); }} />
      )}
    </>
  );
}

const FIELDS = ['status', 'category', 'type', 'name', 'colors', 'seasons', 'styles', 'brand', 'price', 'notes', 'link', 'favorite'];
const pickForm = (f) => Object.fromEntries(FIELDS.map((k) => [k, f[k]]));
