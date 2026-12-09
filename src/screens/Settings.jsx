// Ajustes: nombre, ciudad, IA de Claude, IA de fondos y copia de seguridad
import { useEffect, useState } from 'preact/hooks';
import { Icon } from '../components/Icon.jsx';
import { Header, Spinner, Progress, ask } from '../components/ui.jsx';
import { CitySearch } from '../components/CitySearch.jsx';
import { useStore, updateSettings, loadAll, toast } from '../lib/store.js';
import { AI_MODELS, DEFAULT_MODEL, testKey } from '../lib/ai.js';
import { preloadAI } from '../lib/bg.js';
import { makeBackup, backupName, restoreBackup } from '../lib/backup.js';
import { shareFile } from '../lib/render.js';
import { storageEstimate, clear, STORES } from '../lib/db.js';
import { prettyDay, dayKey, plural } from '../lib/catalog.js';

export function Settings() {
  const s = useStore();
  const st = s.settings;
  const [key, setKey] = useState(st.apiKey || '');
  const [showKey, setShowKey] = useState(false);
  const [testing, setTesting] = useState(false);
  const [dl, setDl] = useState(null);
  const [light, setLight] = useState(() => { try { return localStorage.getItem('ia-ligera') === '1'; } catch { return false; } });
  const [backup, setBackup] = useState(null);
  const [usage, setUsage] = useState(null);
  useEffect(() => { storageEstimate().then((e) => e && setUsage(e.usage)); }, [s.items.length]);

  async function saveKey() {
    await updateSettings({ apiKey: key.trim() });
    toast(key.trim() ? 'Clave guardada' : 'Clave quitada');
  }
  async function test() {
    setTesting(true);
    try { await testKey({ apiKey: key.trim(), model: st.aiModel }); await updateSettings({ apiKey: key.trim() }); toast('¡La clave funciona!'); }
    catch (e) { toast(e.message, { error: true }); }
    finally { setTesting(false); }
  }
  async function download() {
    setDl({ p: 0 });
    try {
      await preloadAI((p) => p.phase === 'download' && p.total && setDl({ p: p.loaded / p.total }));
      setDl({ done: true });
      toast('IA lista para usar sin conexión');
    } catch (e) {
      setDl(null);
      toast('No se ha podido descargar la IA. Comprueba la conexión.', { error: true });
    }
  }
  function toggleLight() {
    const v = !light;
    setLight(v);
    try { localStorage.setItem('ia-ligera', v ? '1' : '0'); } catch {}
    setDl(null);
  }
  async function doBackup() {
    setBackup('Preparando copia…');
    try {
      const blob = await makeBackup((p) => setBackup(`Preparando copia… ${Math.round(p * 100)}%`));
      const r = await shareFile(blob, backupName(), 'Copia de Mi Armario');
      if (r !== 'cancelled') await updateSettings({ lastBackup: dayKey() });
      if (r === 'downloaded') toast('Copia descargada');
    } catch (e) { toast('No se ha podido crear la copia', { error: true }); }
    finally { setBackup(null); }
  }
  async function doRestore(e) {
    const f = e.currentTarget.files?.[0];
    e.currentTarget.value = '';
    if (!f) return;
    if (!(await ask({ title: '¿Restaurar esta copia?', text: 'Se añadirán las prendas, looks y días de la copia. Lo que ya tengas con el mismo nombre interno se sustituirá.', ok: 'Restaurar' }))) return;
    setBackup('Restaurando…');
    try {
      const r = await restoreBackup(f);
      await loadAll();
      toast(`Restauradas ${plural(r.items, 'prenda', 'prendas')} y ${plural(r.outfits, 'look', 'looks')}`);
    } catch (x) { toast(x.message || 'No se ha podido restaurar', { error: true }); }
    finally { setBackup(null); }
  }
  async function wipe() {
    if (!(await ask({ title: '¿Borrar todo?', text: 'Se borrarán todas las prendas, fotos, looks, calendario y maletas de este móvil.', ok: 'Continuar', danger: true }))) return;
    if (!(await ask({ title: '¿Seguro del todo?', text: 'No se puede deshacer. Si no tienes copia de seguridad, lo perderás.', ok: 'Borrar todo', danger: true }))) return;
    for (const store of STORES) await clear(store);
    await loadAll();
    toast('Armario vaciado');
  }

  return (
    <div class="page">
      <Header title="Ajustes" backTo="mas" />
      <div class="stack" style={{ gap: 26 }}>
        <section class="stack">
          <h2 style={{ fontSize: 20 }}>Tú</h2>
          <label class="field"><span>¿Cómo te llamas?</span>
            <input defaultValue={st.name || ''} placeholder="Para saludarte" onChange={(e) => updateSettings({ name: e.currentTarget.value.trim() })} />
          </label>
          <div class="field">
            <span>Tu ciudad (para el tiempo)</span>
            {st.place ? (
              <div class="row between panel" style={{ padding: '10px 14px' }}>
                <span><b>{st.place.name}</b><br /><span class="small muted">{st.place.detail}</span></span>
                <button class="btn sm" onClick={() => updateSettings({ place: null })}>Cambiar</button>
              </div>
            ) : <CitySearch allowLocation onPick={(p) => { updateSettings({ place: p }); toast(`Ciudad: ${p.name}`); }} />}
          </div>
        </section>

        <section class="stack">
          <h2 style={{ fontSize: 20 }}>IA de Claude</h2>
          <p class="note">Con tu clave, Claude reconoce cada prenda (tipo, colores, temporada) y te propone looks explicándote por qué. La clave se guarda solo en este móvil. Con Opus, cada prenda cuesta unos 2 céntimos; con Haiku, casi nada.</p>
          <label class="field"><span>Clave de la API</span>
            <div class="row">
              <input class="input" type={showKey ? 'text' : 'password'} value={key} placeholder="sk-ant-…" autocomplete="off" autocapitalize="off" spellcheck={false} onInput={(e) => setKey(e.currentTarget.value)} onChange={saveKey} />
              <button class="icon-btn" onClick={() => setShowKey(!showKey)} aria-label="Mostrar clave"><Icon name="key" size={20} /></button>
            </div>
          </label>
          <div class="btn-row">
            <button class="btn sm" onClick={test} disabled={!key.trim() || testing}>{testing ? <Spinner size={16} /> : <Icon name="check" size={17} />}Probar clave</button>
            <a class="btn sm ghost" href="https://console.anthropic.com/settings/keys" target="_blank" rel="noopener"><Icon name="link" size={17} />Conseguir una clave</a>
          </div>
          <label class="field"><span>Modelo</span>
            <select value={st.aiModel || DEFAULT_MODEL} onChange={(e) => updateSettings({ aiModel: e.currentTarget.value })}>
              {AI_MODELS.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
            </select>
          </label>
          <button class="toggle" onClick={() => updateSettings({ aiAuto: st.aiAuto === false })}>
            <span>Rellenar los datos solo al añadir prendas</span>
            <span class={`switch ${st.aiAuto !== false ? 'on' : ''}`} />
          </button>
        </section>

        <section class="stack">
          <h2 style={{ fontSize: 20 }}>IA para quitar fondos</h2>
          <p class="note">Funciona dentro del móvil: tus fotos no se suben a ningún sitio. La primera vez descarga el modelo ({light ? 'unos 45 MB' : 'unos 90 MB'}); mejor con WiFi.</p>
          {dl && !dl.done ? <Progress value={dl.p} /> : (
            <button class="btn sm" onClick={download}>{dl?.done ? <><Icon name="check" size={17} />Descargada</> : <><Icon name="download" size={17} />Descargar ahora</>}</button>
          )}
          <button class="toggle" onClick={toggleLight}>
            <span>Modo ligero (más rápido, bordes algo menos finos)</span>
            <span class={`switch ${light ? 'on' : ''}`} />
          </button>
        </section>

        <section class="stack">
          <h2 style={{ fontSize: 20 }}>Copia de seguridad</h2>
          <p class="note">
            Todo se guarda solo en este móvil. Haz una copia de vez en cuando y guárdala en Archivos o iCloud: así no pierdes nada si cambias de móvil.
            {st.lastBackup ? ` Última copia: ${prettyDay(st.lastBackup, { weekday: false })}.` : ' Aún no has hecho ninguna.'}
            {usage ? ` Ocupa ${Math.round(usage / 1048576)} MB.` : ''}
          </p>
          {backup ? <div class="ai-banner"><Spinner size={20} /> {backup}</div> : (
            <div class="btn-row">
              <button class="btn primary" onClick={doBackup}><Icon name="share" size={18} />Crear copia</button>
              <label class="btn"><Icon name="upload" size={18} />Restaurar<input class="vh" type="file" accept=".zip,application/zip" onChange={doRestore} /></label>
            </div>
          )}
        </section>

        <section class="stack">
          <button class="btn ghost block" style={{ color: 'var(--danger)' }} onClick={wipe}><Icon name="trash" size={18} />Borrar todo el armario</button>
          <p class="note center">Mi Armario · versión 1.0</p>
        </section>
      </div>
    </div>
  );
}
