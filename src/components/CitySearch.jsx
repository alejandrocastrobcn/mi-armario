import { useState } from 'preact/hooks';
import { Icon } from './Icon.jsx';
import { Spinner } from './ui.jsx';
import { searchCity, myLocation } from '../lib/weather.js';

export function CitySearch({ onPick, allowLocation = false, placeholder = 'Escribe una ciudad' }) {
  const [q, setQ] = useState('');
  const [res, setRes] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  async function search(e) {
    e && e.preventDefault();
    if (!q.trim()) return;
    setBusy(true); setErr('');
    try { setRes(await searchCity(q.trim())); } catch (x) { setErr(x.message); } finally { setBusy(false); }
  }
  async function here() {
    setBusy(true); setErr('');
    try { onPick(await myLocation()); } catch (x) { setErr(x.message); } finally { setBusy(false); }
  }
  return (
    <div class="stack" style={{ gap: 10 }}>
      <form class="row" onSubmit={search}>
        <label class="search" style={{ flex: 1 }}><Icon name="pin" size={18} /><input value={q} onInput={(e) => setQ(e.currentTarget.value)} placeholder={placeholder} enterkeyhint="search" /></label>
        <button class="btn sm primary" type="submit">{busy ? <Spinner size={16} /> : 'Buscar'}</button>
      </form>
      {allowLocation && <button class="btn sm ghost" onClick={here}><Icon name="pin" size={17} />Usar mi ubicación</button>}
      {err && <p class="note" style={{ color: 'var(--danger)' }}>{err}</p>}
      {res && (res.length ? (
        <div class="menu">
          {res.map((c, i) => (
            <button key={i} onClick={() => { onPick(c); setRes(null); setQ(''); }}>
              <span class="mt"><b>{c.name}</b><span>{c.detail}</span></span>
            </button>
          ))}
        </div>
      ) : <p class="note">No se ha encontrado ninguna ciudad con ese nombre.</p>)}
    </div>
  );
}
