// Ruta pública del QR: redirige a un enlace temporal (10 minutos).
import { supabase, BUCKET } from './_supabase.js';

export async function GET(request) {
  const id = new URL(request.url).searchParams.get('id') || '';
  const valido = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(id);
  const res = valido && await supabase(`/object/sign/${BUCKET}/${id}.mp4`, { expiresIn: 600 });
  if (!res) return new Response('Video no disponible', { status: 404 });
  return new Response(null, {
    status: 302,
    headers: { Location: res.base + res.datos.signedURL, 'Cache-Control': 'no-store' },
  });
}
