// QR con video por informe. Cargar DESPUÉS de espermatograma_v21_piloto.js
(function () {
  const RUTA_SUBIDA = '/videos'; // el servidor debe responder { "url": "..." }

  const campo = document.createElement('div');
  campo.className = 'field field-span-6';
  campo.innerHTML =
    '<label for="p-video-file">Video de la muestra (MP4)</label>' +
    '<input id="p-video-file" type="file" accept="video/mp4">' +
    '<small id="video-estado"></small>';
  const fila = document.createElement('div');
  fila.className = 'field-row';
  fila.appendChild(campo);
  document.querySelector('.patient-names').appendChild(fila);

  const bloque = document.createElement('div');
  bloque.style.cssText = 'display:none; margin:12px 0; align-items:center; gap:12px;';
  bloque.innerHTML = '<div></div><span style="font-size:11px;">Escanee para ver el video de la muestra</span>';
  const firma = document.querySelector('.firma-section');
  firma.parentNode.insertBefore(bloque, firma);

  const input = document.getElementById('p-video-file');
  const estado = document.getElementById('video-estado');
  const boton = document.getElementById('btn-print');
  let turno = 0; // descarta subidas de una muestra anterior

  function limpiarQR() {
    turno++;
    bloque.style.display = 'none';
    bloque.firstChild.innerHTML = '';
    estado.textContent = '';
    boton.disabled = false;
  }

  input.addEventListener('change', async function () {
    limpiarQR();
    const mio = turno;
    const file = input.files[0];
    if (!file) return;

    boton.disabled = true;
    estado.textContent = 'Subiendo…';
    const datos = new FormData();
    datos.append('video', file);
    try {
      const r = await fetch(RUTA_SUBIDA, { method: 'POST', body: datos });
      if (!r.ok) throw new Error(r.status);
      const res = await r.json();
      if (mio !== turno) return;
      if (!res.url) throw new Error('sin url');
      const url = new URL(res.url, location.origin).href;
      if (!url.startsWith('https://')) throw new Error('sin https');
      new QRCode(bloque.firstChild, { text: url, width: 90, height: 90 });
      bloque.style.display = 'flex';
      estado.textContent = 'Video listo';
    } catch (e) {
      if (mio !== turno) return;
      estado.textContent = 'No se pudo subir el video';
    }
    boton.disabled = false;
  });

  // "Nueva muestra" también borra el video y el QR
  const resetOriginal = window.resetAll;
  window.resetAll = function () {
    if (resetOriginal) resetOriginal.apply(this, arguments);
    input.value = '';
    limpiarQR();
  };
})();
