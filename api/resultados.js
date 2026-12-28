// Requiere sesión (lo controla middleware.js). Guarda los valores del informe que verá el paciente.
// Solo se copian los campos de CAMPOS: aquí nunca puede entrar un nombre ni un documento.
import { supabase, BUCKET } from './_supabase.js';

const ID_VALIDO = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const CAMPOS = ['concentracion', 'volumen', 'total', 'motilidad', 'progresiva', 'vitalidad', 'morfologia'];
const NUMERO = /^\d{1,7}(\.\d{1,2})?$/;

export async function POST(request) {
  const cuerpo = await request.json().catch(() => null);
  const id = String(cuerpo?.id || '');
  if (!ID_VALIDO.test(id)) return Response.json({ error: 'Identificador inválido' }, { status: 400 });

  const datos = { fecha: /^\d{4}-\d{2}-\d{2}$/.test(cuerpo.fecha) ? cuerpo.fecha : null, valores: {} };
  for (const campo of CAMPOS) {
    const x = cuerpo.valores?.[campo];
    if (x && NUMERO.test(x.v)) datos.valores[campo] = { v: String(x.v), bajo: x.bajo === true };
  }

  // x-upsert: si el informe se corrige, se reemplaza el archivo anterior
  const res = await supabase(`/object/${BUCKET}/${id}.resultados.json`, datos,
    { 'x-upsert': 'true', 'cache-control': 'no-cache' });
  if (!res) return Response.json({ error: 'No se pudieron guardar los resultados' }, { status: 502 });
  return Response.json({ ok: true }, { headers: { 'Cache-Control': 'no-store' } });
}
