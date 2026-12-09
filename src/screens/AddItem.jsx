// Añadir una prenda: foto de delante, foto de detrás, quitar fondo, retocar y datos.
import { useEffect, useRef, useState } from 'preact/hooks';
import { Icon } from '../components/Icon.jsx';
import { Header, CanvasImg, Spinner, Progress, ask } from '../components/ui.jsx';
import { ItemForm } from '../components/ItemForm.jsx';
import { Retouch } from '../components/Retouch.jsx';
import { useStore, saveItem, toast } from '../lib/store.js';
import { go, back } from '../lib/router.js';
import { uid } from '../lib/db.js';
import { visibleRatio } from '../lib/images.js';
import { processFile, saveSide, colorsOf, aiImage } from '../lib/itemImages.js';
import { tagItem } from '../lib/ai.js';
import { autoName } from '../lib/colors.js';

export const emptyForm = (wish) => ({
  status: wish ? 'wish' : 'closet', category: '', type: '', name: '', colors: [], seasons: [], styles: [],
  brand: '', price: null, notes: '', link: '', favorite: false,
});

export function PhotoButtons({ onFile, primaryLabel = 'Hacer foto', compact }) {
  const pick = (e) => { const f = e.currentTarget.files?.[0]; e.currentTarget.value = ''; if (f) onFile(f); };
  return (
    <div class={compact ? 'btn-row' : 'stack'} style={compact ? {} : { gap: 10 }}>
      <label class={`btn primary ${compact ? 'sm' : 'block'}`}>
        <Icon name="camera" size={compact ? 18 : 22} />{primaryLabel}
        <input class="vh" type="file" accept="image/*" capture="environment" onChange={pick} />
      </label>
      <label class={`btn ${compact ? 'sm icon-only' : 'block'}`} aria-label="Elegir de la galería">
        <Icon name="image" size={compact ? 18 : 22} />{compact ? '' : 'Elegir de la galería'}
        <input class="vh" type="file" accept="image/*" onChange={pick} />
      </label>
    </div>
  );
}

export function progressText(p) {
  if (!p) return 'Preparando…';
  if (p.phase === 'download') {
    const mb = (n) => Math.round(n / 1048576);
    return p.total ? `Descargando la IA (solo la primera vez)… ${mb(p.loaded)} de ${mb(p.total)} MB` : 'Descargando la IA…';
  }
  return 'Quitando el fondo…';
}

export function AddItem({ wish }) {
  const s = useStore();
  const [step, setStep] = useState('front');
  const [sides, setSides] = useState({ front: null, back: null });
  const [prog, setProg] = useState(null);
  const [retouch, setRetouch] = useState(null);
  const [form, setForm] = useState(() => emptyForm(wish));
  const touched = useRef(new Set());
  const [ai, setAi] = useState(null);
  const [saving, setSaving] = useState(false);
  const queue = useRef(Promise.resolve());
  const alive = useRef(true);
  useEffect(() => () => { alive.current = false; }, []);

  function handleFile(which, file, engine = 'auto') {
    setSides((p) => ({ ...p, [which]: { status: 'working', file } }));
    queue.current = queue.current.then(async () => {
      try {
        const res = await processFile(file, { engine, onProgress: (p) => alive.current && setProg({ side: which, ...p }) });
        if (!alive.current) return;
        const ratio = visibleRatio(res.cut);
        setSides((p) => ({ ...p, [which]: { status: 'done', file, ...res, warn: ratio < 0.02 ? 'empty' : ratio > 0.96 ? 'full' : null } }));
      } catch (e) {
        console.error(e);
        if (alive.current) setSides((p) => ({ ...p, [which]: { status: 'error', file, error: e.message } }));
      } finally {
        if (alive.current) setProg(null);
      }
    });
  }

  async function toDetails() {
    setStep('details');
    const f = sides.front;
    const detected = colorsOf(f);
    setForm((p) => ({ ...p, colors: p.colors.length ? p.colors : detected }));
    const { apiKey, aiModel, aiAuto } = s.settings;
    if (!apiKey || aiAuto === false) return;
    setAi({ state: 'working' });
    try {
      const front = await aiImage(f);
      const backImg = sides.back?.status === 'done' ? await aiImage(sides.back) : null;
      const r = await tagItem({ apiKey, model: aiModel, front, back: backImg });
      if (!alive.current) return;
      setForm((p) => {
        const t = touched.current;
        const n = { ...p };
        if (!t.has('category') && r.category) n.category = r.category;
        if (!t.has('type') && r.type) n.type = r.type;
        if (!t.has('colors') && r.colors?.length) n.colors = r.colors;
        if (!t.has('seasons') && r.seasons?.length) n.seasons = r.seasons;
        if (!t.has('styles') && r.styles?.length) n.styles = r.styles;
        if (!t.has('notes') && !p.notes && r.notes) n.notes = r.notes;
        if (!t.has('name')) n.name = r.name || autoName(n.type, n.colors[0]);
        return n;
      });
      setAi({ state: 'done' });
    } catch (e) {
      if (alive.current) setAi({ state: 'error', text: e.message });
    }
  }

  async function save() {
    if (!form.category) { toast('Elige qué tipo de prenda es', { error: true }); return; }
    setSaving(true);
    try {
      const item = { id: uid(), ...form, name: form.name || autoName(form.type || 'Prenda', form.colors[0]) };
      const f = await saveSide(sides.front);
      Object.assign(item, { front: f.img, frontThumb: f.thumb, frontOrig: f.orig, frontCrop: f.crop, aspect: f.aspect });
      if (sides.back?.status === 'done') {
        const b = await saveSide(sides.back);
        Object.assign(item, { back: b.img, backThumb: b.thumb, backOrig: b.orig, backCrop: b.crop, backAspect: b.aspect });
      }
      await saveItem(item);
      toast(wish ? 'Añadida a tu lista de deseos' : '¡Guardada en tu armario!', { action: { label: 'Añadir otra', run: () => go(wish ? 'nueva/deseo' : 'nueva') } });
      go(`prenda/${item.id}`, { replace: true });
    } catch (e) {
      console.error(e);
      toast('No se ha podido guardar: ' + (e.message || 'error'), { error: true });
      setSaving(false);
    }
  }

  async function leave() {
    if (sides.front && !(await ask({ title: '¿Salir sin guardar?', text: 'Se perderán las fotos de esta prenda.', ok: 'Salir', danger: true }))) return;
    back('armario');
  }

  const title = wish ? 'Nuevo deseo' : 'Nueva prenda';
  const stepN = { front: 1, back: 2, review: 3, details: 4 }[step];
  const working = ['front', 'back'].some((k) => sides[k]?.status === 'working');
  const close = <button class="icon-btn" onClick={leave} aria-label="Cerrar"><Icon name="x" /></button>;

  return (
    <div class="page no-tabs">
      <Header title={title} actions={close} />
      <div class="steps" aria-label={`Paso ${stepN} de 4`}>{[1, 2, 3, 4].map((n) => <i key={n} class={n <= stepN ? 'on' : ''} />)}</div>

      {step === 'front' && (
        <div class="stack" style={{ gap: 16 }}>
          <div class="shot">
            <div class="stack" style={{ justifyItems: 'center', gap: 12 }}>
              <div class="big-icon"><Icon name="camera" size={34} /></div>
              <h2 style={{ fontSize: 24 }}>Foto de delante</h2>
              <p class="muted" style={{ maxWidth: '30ch' }}>
                {wish ? 'Haz una foto o elige una captura de la tienda.' : 'Extiende la prenda sobre una superficie lisa, con buena luz y sin sombras fuertes.'}
              </p>
            </div>
          </div>
          <PhotoButtons onFile={(f) => { handleFile('front', f); setStep('back'); }} />
          <ul class="tips">
            <li>Mejor sobre la cama, el suelo o una pared de un color que contraste con la prenda.</li>
            <li>Que se vea entera, sin cortar mangas ni bajos.</li>
            <li>La IA quitará el fondo sola; luego puedes retocar con el pincel.</li>
          </ul>
        </div>
      )}

      {step === 'back' && (
        <div class="stack" style={{ gap: 16 }}>
          <div class="row" style={{ gap: 12 }}>
            <div class="shot done" style={{ width: 92, aspectRatio: '4/5', padding: 6, borderRadius: 18 }}>
              {sides.front?.status === 'done' ? <CanvasImg c={sides.front.cut} /> : <Spinner />}
            </div>
            <p class="muted small" style={{ flex: 1 }}>
              {sides.front?.status === 'done' ? 'Delante: lista.' : progressText(prog)}
            </p>
          </div>
          <div class="shot">
            <div class="stack" style={{ justifyItems: 'center', gap: 12 }}>
              <div class="big-icon"><Icon name="flip" size={32} /></div>
              <h2 style={{ fontSize: 24 }}>Ahora, la de detrás</h2>
              <p class="muted" style={{ maxWidth: '30ch' }}>Dale la vuelta y hazle otra foto en el mismo sitio.</p>
            </div>
          </div>
          <PhotoButtons onFile={(f) => { handleFile('back', f); setStep('review'); }} />
          <button class="btn ghost block" onClick={() => setStep('review')}>No tiene parte de detrás / saltar</button>
        </div>
      )}

      {step === 'review' && (
        <div class="stack" style={{ gap: 16 }}>
          <div class="sides">
            {['front', 'back'].map((k) => {
              const sd = sides[k];
              return (
                <div class="side" key={k}>
                  <div class="side-label">{k === 'front' ? 'Delante' : 'Detrás'}</div>
                  <div class={`shot ${sd?.status === 'done' ? 'done' : ''}`}>
                    {!sd && <p class="muted small">Sin foto</p>}
                    {sd?.status === 'working' && <div class="stack" style={{ justifyItems: 'center' }}><Spinner size={30} /><p class="small muted">{prog?.side === k ? progressText(prog) : 'En cola…'}</p></div>}
                    {sd?.status === 'done' && <CanvasImg c={sd.cut} />}
                    {sd?.status === 'error' && <p class="small" style={{ color: 'var(--danger)' }}>{sd.error}</p>}
                  </div>
                  {sd?.status === 'done' && (
                    <div class="btn-row">
                      <button class="btn sm soft" onClick={() => setRetouch(k)}><Icon name="brush" size={17} />Retocar</button>
                    </div>
                  )}
                  {sd?.status !== 'working' && <PhotoButtons compact primaryLabel={sd ? 'Repetir' : 'Foto'} onFile={(f) => handleFile(k, f)} />}
                  {sd?.status === 'done' && sd.engine === 'basico' && (
                    <button class="btn sm ghost" onClick={() => handleFile(k, sd.file, 'ia')}><Icon name="sparkles" size={16} />Probar con IA</button>
                  )}
                </div>
              );
            })}
          </div>
          {['front', 'back'].some((k) => sides[k]?.engine === 'basico') && (
            <div class="ai-banner" style={{ background: 'var(--clay-soft)', color: 'var(--clay)' }}>
              <Icon name="info" size={20} />
              <span>No se pudo cargar la IA (¿sin conexión?) y se ha usado el modo básico. Revisa los bordes con «Retocar».</span>
            </div>
          )}
          {['front', 'back'].some((k) => sides[k]?.warn === 'empty') && (
            <p class="note">No se ha encontrado bien la prenda en alguna foto. Prueba a retocarla o a repetir la foto con más contraste.</p>
          )}
          <button class="btn primary block" disabled={sides.front?.status !== 'done' || working} onClick={toDetails}>
            {working ? 'Procesando…' : 'Continuar'}
          </button>
        </div>
      )}

      {step === 'details' && (
        <div class="stack" style={{ gap: 18 }}>
          <div class="row" style={{ gap: 10 }}>
            {['front', 'back'].filter((k) => sides[k]?.status === 'done').map((k) => (
              <div key={k} class="shot done" style={{ width: 96, aspectRatio: '4/5', padding: 6, borderRadius: 18 }}><CanvasImg c={sides[k].cut} /></div>
            ))}
            <button class="btn sm ghost" onClick={() => setStep('review')}><Icon name="left" size={16} />Fotos</button>
          </div>
          {ai?.state === 'working' && <div class="ai-banner"><Spinner size={20} /> Claude está mirando la prenda…</div>}
          {ai?.state === 'done' && <div class="ai-banner"><Icon name="sparkles" size={20} /> Rellenado con IA. Revisa que esté todo bien.</div>}
          {ai?.state === 'error' && <div class="ai-banner" style={{ background: 'var(--clay-soft)', color: 'var(--clay)' }}><Icon name="info" size={20} /> {ai.text}</div>}
          {!s.settings.apiKey && <p class="note">Consejo: si añades tu clave de Claude en Más → Ajustes, la IA rellenará estos datos sola.</p>}
          <ItemForm value={form} onChange={setForm} touched={touched.current} onTouch={(f) => touched.current.add(f)} />
          <button class="btn primary block" disabled={saving} onClick={save}>
            {saving ? <><Spinner size={18} /> Guardando…</> : wish ? 'Guardar en deseos' : 'Guardar en el armario'}
          </button>
        </div>
      )}

      {retouch && sides[retouch] && (
        <Retouch
          orig={sides[retouch].orig}
          cut={sides[retouch].cut}
          onCancel={() => setRetouch(null)}
          onDone={(c) => { const k = retouch; setSides((p) => ({ ...p, [k]: { ...p[k], cut: c, warn: null } })); setRetouch(null); }}
        />
      )}
    </div>
  );
}
