export const BUCKET = 'videos-muestras';

export async function supabase(ruta, cuerpo = {}, extra = {}) {
  const base = process.env.SUPABASE_URL.replace(/\/+$/, '');
  const clave = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const headers = { apikey: clave, 'Content-Type': 'application/json', ...extra };
  if (clave.startsWith('eyJ')) headers.Authorization = `Bearer ${clave}`;
  const r = await fetch(`${base}/storage/v1${ruta}`, { method: 'POST', headers, body: JSON.stringify(cuerpo) });
  if (!r.ok) {
    console.error('Supabase', r.status, await r.text());
    return null;
  }
  return { base: `${base}/storage/v1`, datos: await r.json() };
}

// Los videos y sus enlaces duran 7 días desde que se suben. La fecha la pone Supabase.
export const PLAZO_MS = 7 * 24 * 60 * 60 * 1000;

// Fecha de subida del video en milisegundos, o null si no se pudo averiguar.
export async function subido(id) {
  const res = await supabase(`/object/list/${BUCKET}`, { prefix: '', search: `${id}.mp4`, limit: 1 });
  const archivo = res && Array.isArray(res.datos) && res.datos.find(a => a.name === `${id}.mp4`);
  const fecha = archivo ? Date.parse(archivo.created_at) : NaN;
  return Number.isFinite(fecha) ? fecha : null;
}
