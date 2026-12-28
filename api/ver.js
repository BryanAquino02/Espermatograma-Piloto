// Ruta pública de ver.html: enlaces temporales (10 minutos) al video, sus capas y los resultados.
import { supabase, BUCKET, PLAZO_MS, subido } from './_supabase.js';

const ID_VALIDO = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export async function GET(request) {
  const id = new URL(request.url).searchParams.get('id') || '';
  const firmar = async (archivo) => {
    const res = await supabase(`/object/sign/${BUCKET}/${archivo}`, { expiresIn: 600 });
    return res && res.base + res.datos.signedURL;
  };
  // sin fecha de subida o pasado el plazo no se entrega nada
  const fecha = ID_VALIDO.test(id) ? await subido(id) : null;
  const vigente = fecha !== null && Date.now() - fecha <= PLAZO_MS;
  const [video, tracks, resultados] = vigente
    ? await Promise.all([firmar(`${id}.mp4`), firmar(`${id}.json`), firmar(`${id}.resultados.json`)])
    : [null, null, null];

  const headers = { 'Cache-Control': 'no-store' };
  if (!video) return Response.json({ error: 'Video no disponible' }, { status: 404, headers });
  return Response.json({ video, tracks, resultados }, { headers });   // null lo que no se haya subido
}
