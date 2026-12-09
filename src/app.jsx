import { useEffect } from 'preact/hooks';
import { useRoute, go } from './lib/router.js';
import { useStore } from './lib/store.js';
import { Icon } from './components/Icon.jsx';
import { Toasts, DialogHost } from './components/ui.jsx';
import { Today } from './screens/Today.jsx';
import { Closet } from './screens/Closet.jsx';
import { ItemDetail } from './screens/ItemDetail.jsx';
import { AddItem } from './screens/AddItem.jsx';
import { Looks } from './screens/Looks.jsx';
import { LookDetail } from './screens/LookDetail.jsx';
import { CollageEditor } from './screens/CollageEditor.jsx';
import { Lanes } from './screens/Lanes.jsx';
import { Surprise } from './screens/Surprise.jsx';
import { Calendar } from './screens/Calendar.jsx';
import { Stats } from './screens/Stats.jsx';
import { Trips, TripDetail } from './screens/Trips.jsx';
import { Settings } from './screens/Settings.jsx';
import { More } from './screens/More.jsx';

const TABS = [
  { name: 'hoy', label: 'Hoy', icon: 'sun' },
  { name: 'armario', label: 'Armario', icon: 'hanger' },
  { name: 'nueva', add: true },
  { name: 'looks', label: 'Looks', icon: 'layers' },
  { name: 'mas', label: 'Más', icon: 'grid' },
];
const TAB_OF = { prenda: 'armario', look: 'looks', calendario: 'mas', stats: 'mas', maletas: 'mas', maleta: 'mas', ajustes: 'mas' };
const NO_TABS = new Set(['nueva', 'collage', 'partes', 'sorpresa']);

export function App() {
  const s = useStore();
  const r = useRoute();
  useEffect(() => { window.scrollTo(0, 0); }, [r.key]);
  if (!s.ready) return <div class="boot"><div class="boot-mark" /><p>Mi Armario</p></div>;

  const [, a, b] = r.parts;
  let screen;
  switch (r.name) {
    case 'armario': screen = <Closet params={r.params} />; break;
    case 'prenda': screen = <ItemDetail id={a} />; break;
    case 'nueva': screen = <AddItem wish={a === 'deseo'} key={r.key} />; break;
    case 'looks': screen = <Looks />; break;
    case 'look': screen = <LookDetail id={a} />; break;
    case 'collage': screen = <CollageEditor id={a} params={r.params} key={r.key} />; break;
    case 'partes': screen = <Lanes params={r.params} />; break;
    case 'sorpresa': screen = <Surprise params={r.params} />; break;
    case 'calendario': screen = <Calendar params={r.params} />; break;
    case 'stats': screen = <Stats />; break;
    case 'maletas': screen = <Trips />; break;
    case 'maleta': screen = <TripDetail id={a} />; break;
    case 'ajustes': screen = <Settings />; break;
    case 'mas': screen = <More />; break;
    default: screen = <Today />;
  }
  const active = TAB_OF[r.name] || r.name;
  return (
    <div class="app">
      {screen}
      {!NO_TABS.has(r.name) && (
        <nav class="tabbar" aria-label="Secciones">
          {TABS.map((t) =>
            t.add ? (
              <button key="add" class="tab-add" onClick={() => go('nueva')} aria-label="Añadir prenda"><span><Icon name="plus" size={28} /></span></button>
            ) : (
              <button key={t.name} class={`tab ${active === t.name ? 'on' : ''}`} onClick={() => go(t.name, { replace: true })} aria-current={active === t.name ? 'page' : undefined}>
                <Icon name={t.icon} size={24} />
                {t.label}
              </button>
            ),
          )}
        </nav>
      )}
      <Toasts />
      <DialogHost />
    </div>
  );
}
