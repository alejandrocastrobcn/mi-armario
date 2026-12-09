// Claude: etiquetas automáticas de prendas e ideas de looks.
// La llamada va directa del móvil a la API de Anthropic con la clave que se guarda en Ajustes
// (solo en este dispositivo). Las fotos que se envían son las prendas ya recortadas.
import { CATEGORIES, SEASONS, STYLES } from './catalog.js';
import { COLORS } from './colors.js';
import { blobToBase64 } from './images.js';

export const AI_MODELS = [
  { id: 'claude-opus-5-5', label: 'Claude Opus 5.5 (la más lista)' },
  { id: 'claude-haiku-5-5', label: 'Claude Haiku 5.5 (más rápida y barata)' },
];
export const DEFAULT_MODEL = 'claude-opus-5-5';

let sdk = null;
async function client(apiKey) {
  if (!sdk) sdk = (await import('@anthropic-ai/sdk')).default;
  return new sdk({ apiKey, dangerouslyAllowBrowser: true, maxRetries: 2, timeout: 90_000 });
}

export class AIError extends Error {}

function friendly(e) {
  const status = e?.status;
  if (status === 401) return 'La clave de Claude no es válida. Revísala en Ajustes.';
  if (status === 403) return 'La clave de Claude no tiene permiso. Revísala en Ajustes.';
  if (status === 429) return 'Claude está saturada ahora mismo. Prueba en un minuto.';
  if (status === 400 && /credit|balance/i.test(e?.message || '')) return 'La cuenta de Claude no tiene saldo.';
  if (status >= 500) return 'Claude no responde ahora mismo. Prueba más tarde.';
  if (e?.name === 'APIConnectionError' || /fetch|network|connection/i.test(e?.message || '')) return 'Sin conexión con Claude. Comprueba Internet.';
  return e?.message || 'Algo ha fallado al hablar con Claude.';
}

async function ask({ apiKey, model, system, content, schema, maxTokens = 4000 }) {
  if (!apiKey) throw new AIError('Añade tu clave de Claude en Ajustes para usar la IA.');
  let res;
  try {
    const c = await client(apiKey);
    const m = model || DEFAULT_MODEL;
    const params = {
      model: m,
      max_tokens: maxTokens,
      ...(system ? { system } : {}),
      messages: [{ role: 'user', content }],
      output_config: { effort: 'low', format: { type: 'json_schema', schema } },
    };
    // Opus 5.5: si un filtro de seguridad rechazara la petición, la API la repite con otro modelo
    res = /haiku/.test(m)
      ? await c.messages.create(params)
      : await c.beta.messages.create({ ...params, betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' });
  } catch (e) {
    throw new AIError(friendly(e));
  }
  if (res.stop_reason === 'refusal') throw new AIError('Claude no ha podido responder a esta petición.');
  if (res.stop_reason === 'max_tokens') throw new AIError('La respuesta de Claude se ha cortado. Prueba otra vez.');
  const text = res.content.filter((b) => b.type === 'text').map((b) => b.text).join('');
  try {
    return JSON.parse(text);
  } catch {
    throw new AIError('Claude ha respondido algo que no se entiende. Prueba otra vez.');
  }
}

// ---------- Etiquetar una prenda ----------
const TAG_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['category', 'type', 'name', 'colors', 'seasons', 'styles', 'notes'],
  properties: {
    category: { type: 'string', enum: CATEGORIES.map((c) => c.key) },
    type: { type: 'string', description: 'Tipo de prenda en español, una o dos palabras con mayúscula inicial' },
    name: { type: 'string', description: 'Nombre corto y bonito para la prenda, en español, máximo 4 palabras' },
    colors: { type: 'array', items: { type: 'string', enum: COLORS.map((c) => c.key) }, description: 'De 1 a 3 colores, el principal primero' },
    seasons: { type: 'array', items: { type: 'string', enum: SEASONS.map((s) => s.key) } },
    styles: { type: 'array', items: { type: 'string', enum: STYLES.map((s) => s.key) } },
    notes: { type: 'string', description: 'Una frase breve en español con el tejido o detalles visibles y una idea de con qué combinarla' },
  },
};

export async function tagItem({ apiKey, model, front, back }) {
  const imgs = [];
  for (const b of [front, back].filter(Boolean)) {
    imgs.push({ type: 'image', source: { type: 'base64', media_type: b.type || 'image/jpeg', data: await blobToBase64(b) } });
  }
  const cats = CATEGORIES.map((c) => `${c.key} = ${c.long} (${c.types.join(', ')})`).join('\n');
  return ask({
    apiKey, model, schema: TAG_SCHEMA, maxTokens: 3000,
    system: 'Eres una estilista que cataloga el armario de una mujer. Respondes siempre en español de España.',
    content: [
      ...imgs,
      {
        type: 'text',
        text: `Estas son fotos de una prenda (${imgs.length > 1 ? 'delante y detrás' : 'delante'}) ya recortada sobre fondo blanco. Clasifícala.\n\nCategorías:\n${cats}\n\nElige las temporadas en las que se puede llevar y los estilos/ocasiones que le van. Usa "estampado" como color principal solo si tiene un estampado llamativo; si no, usa los colores reales.`,
      },
    ],
  });
}

// ---------- Ideas de looks ----------
const LOOKS_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['looks'],
  properties: {
    looks: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['title', 'itemIds', 'why'],
        properties: {
          title: { type: 'string', description: 'Nombre corto y con gracia para el look, en español' },
          itemIds: { type: 'array', items: { type: 'string' } },
          why: { type: 'string', description: 'Por qué funciona, en una o dos frases en español, tono cercano' },
        },
      },
    },
  },
};

export async function suggestLooks({ apiKey, model, items, weather, occasion, count = 3, recentIds = [] }) {
  const list = items.map((i) => ({
    id: i.id, cat: i.category, tipo: i.type, nombre: i.name, colores: i.colors, temporadas: i.seasons, estilos: i.styles,
    fav: i.favorite || undefined, deseo: i.status === 'wish' || undefined,
  }));
  const res = await ask({
    apiKey, model, schema: LOOKS_SCHEMA, maxTokens: 6000,
    system: 'Eres una estilista cercana y con buen gusto. Creas looks solo con prendas del armario que te pasan, usando sus id exactos. Respondes en español de España.',
    content: [{
      type: 'text',
      text: `Armario (JSON):\n${JSON.stringify(list)}\n\n${weather ? `Tiempo: ${weather}.\n` : ''}${occasion ? `Ocasión: ${occasion}.\n` : ''}${recentIds.length ? `Evita repetir estas prendas que se puso hace poco si puedes: ${recentIds.join(', ')}.\n` : ''}\nPropón ${count} looks distintos. Cada look: o bien un vestido/mono, o bien una parte de arriba y una de abajo; añade zapatos si hay, y abrigo si hace fresco o llueve; bolso y complementos opcionales. Las prendas marcadas como deseo todavía no las tiene: úsalas solo si encajan muy bien.`,
    }],
  });
  const ids = new Set(items.map((i) => i.id));
  return (res.looks || [])
    .map((l) => ({ ...l, itemIds: [...new Set(l.itemIds.filter((id) => ids.has(id)))] }))
    .filter((l) => l.itemIds.length >= 2);
}

export async function testKey({ apiKey, model }) {
  return ask({
    apiKey, model, maxTokens: 1000,
    schema: { type: 'object', additionalProperties: false, required: ['ok'], properties: { ok: { type: 'boolean' } } },
    content: [{ type: 'text', text: 'Responde ok=true.' }],
  });
}
