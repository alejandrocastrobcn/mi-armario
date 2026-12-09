import { Icon } from '../components/Icon.jsx';
import { Header } from '../components/ui.jsx';
import { useStore } from '../lib/store.js';
import { go } from '../lib/router.js';
import { dayKey, daysBetween } from '../lib/catalog.js';

export function More() {
  const s = useStore();
  const wishes = s.items.filter((i) => i.status === 'wish').length;
  const needBackup = s.items.length >= 5 && (!s.settings.lastBackup || daysBetween(s.settings.lastBackup, dayKey()) > 30);
  const entries = [
    { to: 'calendario', icon: 'calendar', title: 'Calendario', sub: 'Lo que te pones cada día' },
    { to: 'maletas', icon: 'suitcase', title: 'Maletas', sub: s.trips.length ? `${s.trips.length} ${s.trips.length === 1 ? 'viaje' : 'viajes'}` : 'Prepara tus viajes' },
    { to: 'armario?tab=deseos', icon: 'heart', title: 'Lista de deseos', sub: wishes ? `${wishes} ${wishes === 1 ? 'prenda' : 'prendas'}` : 'Lo que te gustaría comprar' },
    { to: 'stats', icon: 'chart', title: 'Estadísticas', sub: 'Colores, lo más usado, lo olvidado' },
    { to: 'ajustes', icon: 'sliders', title: 'Ajustes', sub: 'Ciudad, IA y copia de seguridad' },
  ];
  return (
    <div class="page">
      <Header title="Más" big />
      {needBackup && (
        <button class="ai-banner" style={{ width: '100%', marginBottom: 16, textAlign: 'left' }} onClick={() => go('ajustes')}>
          <Icon name="info" size={20} />
          <span>Haz una copia de seguridad de tu armario para no perder nada.</span>
        </button>
      )}
      <div class="menu">
        {entries.map((e) => (
          <button key={e.to} onClick={() => go(e.to)}>
            <span class="mi"><Icon name={e.icon} size={20} /></span>
            <span class="mt"><b>{e.title}</b><span>{e.sub}</span></span>
            <Icon name="right" size={18} />
          </button>
        ))}
      </div>
    </div>
  );
}
