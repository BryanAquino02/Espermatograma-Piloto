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
