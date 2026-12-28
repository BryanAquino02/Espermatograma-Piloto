// Ruta pública del QR: redirige a un enlace temporal (10 minutos).
import { supabase, BUCKET, PLAZO_MS, subido } from './_supabase.js';

// Los QR impresos antes de esta fecha siguen sin vencimiento.
const CON_PLAZO_DESDE = Date.parse('2026-12-28T02:34:10Z');

export async function GET(request) {
  const id = new URL(request.url).searchParams.get('id') || '';
  const valido = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(id);
  const fecha = valido ? await subido(id) : null;
  if (fecha !== null && fecha >= CON_PLAZO_DESDE && Date.now() - fecha > PLAZO_MS) {
    return new Response('El video ya no está disponible: los enlaces duran 7 días.', {
      status: 410, headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' },
    });
  }
  const res = valido && await supabase(`/object/sign/${BUCKET}/${id}.mp4`, { expiresIn: 600 });
  if (!res) return new Response('Video no disponible', { status: 404 });
  return new Response(null, {
    status: 302,
    headers: { Location: res.base + res.datos.signedURL, 'Cache-Control': 'no-store' },
  });
}
