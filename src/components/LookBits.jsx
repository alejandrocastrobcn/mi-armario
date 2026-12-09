// Piezas compartidas por las pantallas de looks
import { useEffect, useLayoutEffect, useState } from 'preact/hooks';
import { Sheet, Chip } from './ui.jsx';
import { STYLES, dayKey } from '../lib/catalog.js';
import { useStore, getState } from '../lib/store.js';
import { forecast, dressCode } from '../lib/weather.js';

export function SaveLookSheet({ open, onClose, onSave, initialName = '', initialTags = [], title = 'Guardar look' }) {
  const [name, setName] = useState(initialName);
  const [tags, setTags] = useState(initialTags);
  useLayoutEffect(() => { if (open) { setName(initialName); setTags(initialTags); } }, [open]);
  const toggle = (k) => setTags(tags.includes(k) ? tags.filter((x) => x !== k) : [...tags, k]);
  return (
    <Sheet open={open} onClose={onClose} title={title}
      footer={<button class="btn primary block" onClick={() => onSave(name.trim(), tags)}>Guardar</button>}>
      <div class="stack" style={{ gap: 18 }}>
        <label class="field"><span>Nombre</span><input value={name} placeholder="Ej.: Domingo de brunch" onInput={(e) => setName(e.currentTarget.value)} /></label>
        <div class="field"><span>Para…</span><div class="chips">{STYLES.map((s) => <Chip key={s.key} active={tags.includes(s.key)} onClick={() => toggle(s.key)}>{s.label}</Chip>)}</div></div>
      </div>
    </Sheet>
  );
}

export function nextLookName() {
  const n = getState().outfits.length + 1;
  return `Look ${n}`;
}

// El tiempo de hoy en su ciudad (si la ha configurado)
export function useTodayWeather() {
  const s = useStore();
  const place = s.settings.place;
  const [w, setW] = useState({ loading: !!place });
  useEffect(() => {
    if (!place) { setW({}); return; }
    let alive = true;
    setW((p) => ({ ...p, loading: true }));
    forecast(place)
      .then((f) => {
        if (!alive) return;
        const today = f.days.find((d) => d.date === dayKey()) || f.days[0];
        setW({ forecast: f, today, code: dressCode(today) });
      })
      .catch((e) => alive && setW({ error: e.message }));
    return () => { alive = false; };
  }, [place && `${place.lat},${place.lon}`]);
  return w;
}
