import { render } from 'preact';
import './lib/px.js';
import '@fontsource-variable/fraunces';
import '@fontsource-variable/dm-sans';
import './styles.css';
import { App } from './app.jsx';
import { loadAll } from './lib/store.js';
import { askPersistence } from './lib/db.js';

render(<App />, document.getElementById('app'));

loadAll().catch((e) => {
  console.error(e);
  document.getElementById('app').innerHTML =
    '<div class="boot"><p>No se ha podido abrir tu armario.</p><p class="muted small">Si estás en modo privado del navegador, ábrela en modo normal.</p></div>';
});
askPersistence();

if ('serviceWorker' in navigator && location.protocol === 'https:') {
  addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));
}
