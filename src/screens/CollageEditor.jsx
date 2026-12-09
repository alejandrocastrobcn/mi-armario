// Collage libre: arrastrar, girar, cambiar tamaño y ordenar las prendas sobre un lienzo
import { useRef, useState } from 'preact/hooks';
import { Icon } from '../components/Icon.jsx';
import { Header, Cutout, ItemPicker, ask, Empty } from '../components/ui.jsx';
import { SaveLookSheet, nextLookName } from '../components/LookBits.jsx';
import { useStore, saveOutfit, toast, byId as getById } from '../lib/store.js';
import { go, back } from '../lib/router.js';
import { BOARD_RATIO, BOARD_BGS, boardStyle, layoutFromItems, outfitItemIds } from '../lib/outfit.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export function CollageEditor({ id, params = {} }) {
  const s = useStore();
  const byId = getById();
  const existing = id && s.outfits.find((o) => o.id === id);
  const [look, setLook] = useState(() => {
    if (existing) return JSON.parse(JSON.stringify(existing));
    const ids = (params.items ? params.items.split(',') : params.with ? [params.with] : []).filter((x) => byId[x]);
    return { name: '', bg: 'lino', tags: [], layers: layoutFromItems(ids, byId) };
  });
  const [sel, setSel] = useState(null);
  const [picker, setPicker] = useState(false);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const board = useRef(null);
  const g = useRef({ pointers: new Map(), mode: null, start: null });

  const update = (fn) => { setLook((p) => { const n = { ...p, layers: p.layers.map((l) => ({ ...l })) }; fn(n); return n; }); setDirty(true); };
  const rect = () => board.current.getBoundingClientRect();

  function beginDrag(idx, px, py) {
    const l = look.layers[idx];
    g.current.mode = 'drag';
    g.current.start = { idx, x: l.x, y: l.y, px, py };
  }
  function beginPinch(idx) {
    const [a, b] = [...g.current.pointers.values()];
    const l = look.layers[idx];
    g.current.mode = 'pinch';
    g.current.start = { idx, w: l.w, r: l.r || 0, d: Math.hypot(a.x - b.x, a.y - b.y), a: Math.atan2(b.y - a.y, b.x - a.x) };
  }

  function onLayerDown(e, idx) {
    e.stopPropagation();
    board.current.setPointerCapture?.(e.pointerId);
    g.current.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (g.current.pointers.size === 1) { setSel(idx); beginDrag(idx, e.clientX, e.clientY); }
    else if (g.current.pointers.size === 2 && sel != null) beginPinch(sel);
  }
  function onBoardDown(e) {
    board.current.setPointerCapture?.(e.pointerId);
    g.current.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (g.current.pointers.size === 2 && sel != null) beginPinch(sel);
    else if (g.current.pointers.size === 1) { setSel(null); g.current.mode = null; }
  }
  function onHandleDown(e, idx) {
    e.stopPropagation();
    board.current.setPointerCapture?.(e.pointerId);
    g.current.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const r = rect();
    const l = look.layers[idx];
    const cx = r.left + l.x * r.width, cy = r.top + l.y * r.height;
    g.current.mode = 'resize';
    g.current.start = { idx, w: l.w, r: l.r || 0, cx, cy, d: Math.hypot(e.clientX - cx, e.clientY - cy), a: Math.atan2(e.clientY - cy, e.clientX - cx) };
  }
  function onMove(e) {
    const G = g.current;
    if (!G.pointers.has(e.pointerId)) return;
    G.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const st = G.start;
    if (!G.mode || !st) return;
    const r = rect();
    if (G.mode === 'drag') {
      update((n) => {
        const l = n.layers[st.idx];
        l.x = clamp(st.x + (e.clientX - st.px) / r.width, -0.05, 1.05);
        l.y = clamp(st.y + (e.clientY - st.py) / r.height, -0.05, 1.05);
      });
    } else if (G.mode === 'pinch' && G.pointers.size >= 2) {
      const [a, b] = [...G.pointers.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      const ang = Math.atan2(b.y - a.y, b.x - a.x);
      update((n) => {
        const l = n.layers[st.idx];
        l.w = clamp(st.w * (d / st.d), 0.06, 1.3);
        l.r = st.r + ((ang - st.a) * 180) / Math.PI;
      });
    } else if (G.mode === 'resize') {
      const d = Math.hypot(e.clientX - st.cx, e.clientY - st.cy);
      const ang = Math.atan2(e.clientY - st.cy, e.clientX - st.cx);
      update((n) => {
        const l = n.layers[st.idx];
        l.w = clamp(st.w * (d / Math.max(10, st.d)), 0.06, 1.3);
        l.r = st.r + ((ang - st.a) * 180) / Math.PI;
      });
    }
  }
  function onUp(e) {
    const G = g.current;
    G.pointers.delete(e.pointerId);
    if (G.mode === 'pinch' && G.pointers.size === 1 && sel != null) {
      const [p] = [...G.pointers.values()];
      beginDrag(sel, p.x, p.y);
    } else if (!G.pointers.size) { G.mode = null; G.start = null; }
  }

  const selLayer = sel != null ? look.layers[sel] : null;
  const selItem = selLayer && byId[selLayer.itemId];

  function addItems(ids) {
    setPicker(false);
    if (!ids.length) return;
    if (!look.layers.length) {
      // tablero vacío: colocarlas ya ordenadas, como un flat lay
      update((n) => { n.layers = layoutFromItems(ids, byId); });
      setSel(null);
      return;
    }
    update((n) => {
      ids.forEach((iid, k) => {
        const it = byId[iid];
        const w = Math.min(0.42, 0.5 * (it?.aspect || 0.8));
        n.layers.push({ itemId: iid, side: 'front', x: 0.5 + (k % 3) * 0.06 - 0.06, y: 0.45 + k * 0.05, w, r: 0 });
      });
    });
    setSel(look.layers.length + ids.length - 1);
  }
  const toFront = () => { update((n) => { const [l] = n.layers.splice(sel, 1); n.layers.push(l); }); setSel(look.layers.length - 1); };
  const toBack = () => { update((n) => { const [l] = n.layers.splice(sel, 1); n.layers.unshift(l); }); setSel(0); };
  const remove = () => { update((n) => { n.layers.splice(sel, 1); }); setSel(null); };
  const flipSide = () => update((n) => { const l = n.layers[sel]; l.side = l.side === 'back' ? 'front' : 'back'; });
  const autoArrange = () => { update((n) => { n.layers = layoutFromItems(outfitItemIds(n), byId); }); setSel(null); };

  async function doSave(name, tags) {
    const o = { ...(existing || {}), ...look, name: name || look.name || nextLookName(), tags };
    const saved = await saveOutfit(o);
    setSaving(false);
    toast(existing ? 'Look actualizado' : '¡Look guardado!');
    go(`look/${saved.id}`, { replace: true });
  }
  async function cancel() {
    if (dirty && look.layers.length && !(await ask({ title: '¿Salir sin guardar?', text: 'Perderás los cambios de este look.', ok: 'Salir', danger: true }))) return;
    back('looks');
  }

  const hasClothes = s.items.length > 0;
  return (
    <div class="page no-tabs">
      <Header title={existing ? 'Editar look' : 'Collage'}
        actions={<>
          <button class="icon-btn" onClick={cancel} aria-label="Cancelar"><Icon name="x" /></button>
          <button class="btn sm primary" disabled={!look.layers.length} onClick={() => setSaving(true)}>Guardar</button>
        </>} />

      {!hasClothes ? (
        <Empty title="Primero, tu ropa" text="Añade algunas prendas para poder combinarlas."><button class="btn primary" onClick={() => go('nueva')}>Añadir prenda</button></Empty>
      ) : (
        <>
          <div
            ref={board}
            class={`board editor-board ${look.bg === 'noche' ? 'dark' : ''}`}
            style={{ ...boardStyle(look.bg), aspectRatio: `1 / ${BOARD_RATIO}`, width: `min(100%, calc(62dvh / ${BOARD_RATIO}))`, margin: '0 auto' }}
            onPointerDown={onBoardDown}
            onPointerMove={onMove}
            onPointerUp={onUp}
            onPointerCancel={onUp}
          >
            {look.layers.map((l, i) => {
              const it = byId[l.itemId];
              if (!it) return null;
              return (
                <div key={i} class={`layer ${sel === i ? 'sel' : ''}`} onPointerDown={(e) => onLayerDown(e, i)}
                  style={{ left: `${l.x * 100}%`, top: `${l.y * 100}%`, width: `${l.w * 100}%`, transform: `translate(-50%,-50%) rotate(${l.r || 0}deg)`, zIndex: i + 1 }}>
                  <Cutout item={it} side={l.side} />
                  {sel === i && <>
                    <span class="handle rs" onPointerDown={(e) => onHandleDown(e, i)} aria-label="Girar y cambiar tamaño"><Icon name="refresh" size={17} /></span>
                    <button class="handle del" onPointerDown={(e) => e.stopPropagation()} onClick={remove} aria-label="Quitar"><Icon name="x" size={17} /></button>
                  </>}
                </div>
              );
            })}
            {!look.layers.length && (
              <div style={{ position: 'absolute', inset: 0, display: 'grid', placeContent: 'center', textAlign: 'center', padding: 24, color: 'var(--muted)' }}>
                <p>Añade prendas y colócalas a tu gusto.</p>
              </div>
            )}
          </div>

          <div class="section stack" style={{ gap: 12 }}>
            {selItem ? (
              <div class="toolbar">
                {selItem.back && <button class="btn sm" onClick={flipSide}><Icon name="flip" size={17} />{selLayer.side === 'back' ? 'Ver delante' : 'Ver detrás'}</button>}
                <button class="btn sm" onClick={toFront}><Icon name="up" size={17} />Delante</button>
                <button class="btn sm" onClick={toBack}><Icon name="downArrow" size={17} />Detrás</button>
                <button class="btn sm" onClick={remove} style={{ color: 'var(--danger)' }}><Icon name="trash" size={17} />Quitar</button>
              </div>
            ) : (
              <div class="btn-row">
                <button class="btn primary" onClick={() => setPicker(true)}><Icon name="plus" />Añadir prendas</button>
                {look.layers.length > 1 && <button class="btn" onClick={autoArrange}><Icon name="wand" size={19} />Ordenar</button>}
              </div>
            )}
            <p class="note center">{selItem ? 'Arrastra para mover. Con dos dedos, o con el botón verde, giras y cambias el tamaño.' : 'Toca una prenda para moverla, girarla o cambiarla de tamaño.'}</p>
            <div class="row between">
              <span class="label">Fondo</span>
              <div class="swatches">
                {BOARD_BGS.map((b) => (
                  <button key={b.key} class={`swatch ${look.bg === b.key ? 'on' : ''}`} style={{ background: b.color }} aria-label={b.label}
                    onClick={() => { setLook({ ...look, bg: b.key }); setDirty(true); }} />
                ))}
              </div>
            </div>
          </div>
        </>
      )}

      <ItemPicker open={picker} multi includeWish onClose={() => setPicker(false)} onDone={addItems} title="Añadir al look" />
      <SaveLookSheet open={saving} onClose={() => setSaving(false)} onSave={doSave}
        initialName={look.name || ''} initialTags={look.tags || []} title={existing ? 'Guardar cambios' : 'Guardar look'} />
    </div>
  );
}
