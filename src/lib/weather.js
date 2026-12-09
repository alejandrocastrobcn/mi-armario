// El tiempo con Open-Meteo (gratis, sin cuenta ni clave).
import { get, put } from './db.js';

export async function searchCity(name) {
  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(name)}&count=6&language=es&format=json`;
  const r = await fetch(url);
  if (!r.ok) throw new Error('No se pudo buscar la ciudad');
  const j = await r.json();
  return (j.results || []).map((c) => ({
    name: c.name,
    detail: [c.admin1, c.country].filter(Boolean).join(', '),
    lat: c.latitude,
    lon: c.longitude,
  }));
}

export function myLocation() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) return reject(new Error('Este móvil no permite la ubicación'));
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ name: 'Mi ubicación', detail: '', lat: +p.coords.latitude.toFixed(3), lon: +p.coords.longitude.toFixed(3) }),
      () => reject(new Error('No se ha podido obtener la ubicación')),
      { timeout: 12000, maximumAge: 3600_000 },
    );
  });
}

export async function forecast(place) {
  if (!place) return null;
  const key = `meteo:${place.lat},${place.lon}`;
  const cached = await get('kv', key).catch(() => null);
  if (cached && Date.now() - cached.at < 45 * 60_000) return cached.value;
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${place.lat}&longitude=${place.lon}` +
    '&current=temperature_2m,weather_code,apparent_temperature' +
    '&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max' +
    '&timezone=auto&forecast_days=16';
  try {
    const r = await fetch(url);
    if (!r.ok) throw new Error('El servicio del tiempo no responde');
    const j = await r.json();
    const days = j.daily.time.map((t, i) => ({
      date: t,
      code: j.daily.weather_code[i],
      max: Math.round(j.daily.temperature_2m_max[i]),
      min: Math.round(j.daily.temperature_2m_min[i]),
      rain: j.daily.precipitation_probability_max?.[i] ?? 0,
    }));
    const value = { now: { temp: Math.round(j.current.temperature_2m), feels: Math.round(j.current.apparent_temperature), code: j.current.weather_code }, days };
    await put('kv', { key, at: Date.now(), value }).catch(() => {});
    return value;
  } catch (e) {
    if (cached) return cached.value;
    throw e;
  }
}

// Código WMO -> descripción e icono
export function describe(code) {
  if (code === 0) return { text: 'Despejado', icon: 'sun' };
  if (code <= 2) return { text: 'Algunas nubes', icon: 'cloudsun' };
  if (code === 3) return { text: 'Nublado', icon: 'cloud' };
  if (code <= 48) return { text: 'Niebla', icon: 'cloud' };
  if (code <= 57) return { text: 'Llovizna', icon: 'rain' };
  if (code <= 67) return { text: 'Lluvia', icon: 'rain' };
  if (code <= 77) return { text: 'Nieve', icon: 'snow' };
  if (code <= 82) return { text: 'Chubascos', icon: 'rain' };
  if (code <= 86) return { text: 'Nieve', icon: 'snow' };
  return { text: 'Tormenta', icon: 'storm' };
}

// Qué ropa pide el día
export function dressCode(day) {
  if (!day) return null;
  const avg = (day.max + day.min) / 2;
  const rainy = day.rain >= 50 || [51, 53, 55, 61, 63, 65, 80, 81, 82, 95, 96, 99].includes(day.code);
  let feel, seasons, needOuter, tip;
  if (day.max < 12) { feel = 'frío'; seasons = ['invierno']; needOuter = true; tip = 'Abrígate bien: abrigo y capas.'; }
  else if (day.max < 18) { feel = 'fresco'; seasons = ['otono', 'invierno', 'primavera']; needOuter = true; tip = 'Una chaqueta o un abrigo ligero.'; }
  else if (day.max < 24) { feel = 'templado'; seasons = ['primavera', 'otono']; needOuter = avg < 16; tip = avg < 16 ? 'Por la mañana refresca: lleva algo por encima.' : 'Ideal para entretiempo.'; }
  else if (day.max < 29) { feel = 'calor suave'; seasons = ['verano', 'primavera']; needOuter = false; tip = 'Prendas ligeras y frescas.'; }
  else { feel = 'calor'; seasons = ['verano']; needOuter = false; tip = 'Tejidos frescos y colores claros.'; }
  if (rainy) tip = `Puede llover (${day.rain}%): ${needOuter ? 'abrigo que aguante el agua' : 'lleva paraguas'} y mejor sin ante.`;
  return { feel, seasons, needOuter: needOuter || (rainy && day.max < 22), rainy, tip };
}

export function weatherText(day) {
  if (!day) return '';
  const d = describe(day.code);
  return `${d.text}, entre ${day.min} y ${day.max} °C, ${day.rain}% de probabilidad de lluvia`;
}
