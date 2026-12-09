// Navegación por #ruta (funciona en GitHub Pages y con el gesto "atrás" del iPhone)
import { useEffect, useState } from 'preact/hooks';

const parse = () => {
  const h = location.hash.replace(/^#\/?/, '');
  const [path, query = ''] = h.split('?');
  const parts = path.split('/').filter(Boolean).map(decodeURIComponent);
  return { parts, name: parts[0] || 'hoy', params: Object.fromEntries(new URLSearchParams(query)), key: h };
};

// Pila de pantallas visitadas para saber si "atrás" sigue dentro de la app
const stack = [location.hash];
addEventListener('hashchange', () => {
  const h = location.hash;
  if (stack.length > 1 && stack[stack.length - 2] === h) stack.pop();
  else if (stack[stack.length - 1] !== h) stack.push(h);
});

export function useRoute() {
  const [r, setR] = useState(parse);
  useEffect(() => {
    const on = () => setR(parse());
    addEventListener('hashchange', on);
    if (parse().key !== r.key) on(); // por si cambió antes de suscribirse
    return () => removeEventListener('hashchange', on);
  }, []);
  return r;
}

export function go(path, { replace = false } = {}) {
  const target = '#/' + path.replace(/^#?\/?/, '');
  if (replace) {
    history.replaceState(null, '', target);
    stack[stack.length - 1] = target;
    dispatchEvent(new HashChangeEvent('hashchange'));
  } else {
    location.hash = target;
  }
}

export function back(fallback = 'hoy') {
  if (stack.length > 1) history.back();
  else go(fallback, { replace: true });
}
