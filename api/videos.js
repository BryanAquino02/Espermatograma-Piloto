// Requiere sesión (lo controla middleware.js). Entrega un permiso de subida de un solo archivo.
import { supabase, BUCKET } from './_supabase.js';

export async function POST() {
  const id = crypto.randomUUID();
  const res = await supabase(`/object/upload/sign/${BUCKET}/${id}.mp4`);
  if (!res) return Response.json({ error: 'No se pudo preparar la subida' }, { status: 502 });
  return Response.json(
    { subida: res.base + res.datos.url, url: `/api/v?id=${id}` },
    { headers: { 'Cache-Control': 'no-store' } }
  );
}
