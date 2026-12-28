// Requiere sesión (lo controla middleware.js). Entrega permisos de subida para el video y sus capas.
import { supabase, BUCKET } from './_supabase.js';

export async function POST() {
  const id = crypto.randomUUID();
  const [video, capas] = await Promise.all(
    ['mp4', 'json'].map(ext => supabase(`/object/upload/sign/${BUCKET}/${id}.${ext}`)));
  if (!video || !capas) return Response.json({ error: 'No se pudo preparar la subida' }, { status: 502 });
  return Response.json(
    {
      subida: video.base + video.datos.url,
      subida_capas: capas.base + capas.datos.url,
      url: `/ver.html?id=${id}`,
    },
    { headers: { 'Cache-Control': 'no-store' } }
  );
}
