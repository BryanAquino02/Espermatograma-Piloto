// QR con video por informe. Cargar DESPUÉS de espermatograma_v21_piloto.js
// Automático: se adjunta la grabación original, Sperm.ia (servicio.py, en esta computadora)
// la procesa y se suben el MP4 y las capas y se crea el QR sin más pasos.
// Manual (respaldo): se adjuntan el MP4 y el JSON ya generados, se revisan y se pulsa el botón.
// La vista previa es la misma ver.html que abre el paciente.
(function () {
  const RUTA_SUBIDA = '/api/videos';
  const MAX_MB = 25;
  const SPERMIA = 'http://localhost:8600';
  const ANCHO_ORIGINAL = 3000;   // desde este ancho es la grabación 4K del microscopio
  // Referencias OMS 2021 (la del recuento total, 39, no figura en la tabla impresa del informe)
  const REFERENCIAS = { concentracion: 16, volumen: 1.4, total: 39, motilidad: 42, progresiva: 30, vitalidad: 54, morfologia: 4 };
  // De dónde sale el texto de cada valor: el mismo que muestra el informe
  const CELDAS = { concentracion: 'out-b', total: 'out-aa', motilidad: 'out-motTotal', progresiva: 'out-bb',
                   vitalidad: 'out-amp', morfologia: 'out-at' };

  const campo = document.createElement('div');
  campo.className = 'field field-span-6';
  campo.style.gridColumn = '1 / -1';
  campo.innerHTML =
    '<label for="p-video-file">Video de la muestra (grabación del microscopio, MP4)</label>' +
    '<input id="p-video-file" type="file" accept="video/mp4">' +
    '<label for="p-tracks-file" style="margin-top:8px;">Capas (JSON, solo para subida manual)</label>' +
    '<input id="p-tracks-file" type="file" accept=".json,application/json">' +
    '<small id="video-estado" role="status" style="display:block; margin-top:6px;"></small>' +
    '<div id="video-previa" style="display:none; margin-top:8px; padding:10px; border-radius:10px; background:#1f1f1f;"></div>' +
    '<button type="button" id="btn-crear-qr" class="primary" style="display:none; margin-top:8px;">Subir y crear QR</button>';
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
  const inputCapas = document.getElementById('p-tracks-file');
  const estado = document.getElementById('video-estado');
  const previa = document.getElementById('video-previa');
  const crear = document.getElementById('btn-crear-qr');
  const boton = document.getElementById('btn-print');
  let turno = 0;        // descarta revisiones y subidas de una muestra anterior
  let listo = null;     // { video: File, capas: string | null } ya revisados
  let urlLocal = null;
  let idPublicado = null;   // id del QR visible: con él se guardan los resultados

  // Animación mientras Sperm.ia procesa: banda de luz de puntos que va de lado a lado
  const estilo = document.createElement('style');
  estilo.textContent =
    '.carga{position:relative;height:260px;margin-top:8px;border-radius:14px;overflow:hidden;background:#141416;}' +
    '.carga canvas{position:absolute;inset:0;width:100%;height:100%;filter:blur(.8px) saturate(1.1);}' +
    '.carga div{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;' +
    'gap:4px;padding:0 12px;text-align:center;color:#fff;text-shadow:0 1px 8px #000;}' +
    '.carga strong{font-size:15px;}.carga span{font-size:12px;color:#c9c9ce;}' +
    '.carga::after{content:"";position:absolute;inset:0;border-radius:inherit;pointer-events:none;box-shadow:inset 0 0 36px 10px rgba(20,20,22,.85);}' +
    '.carga div{z-index:1;}' +
    '@media print{.carga{display:none;}}';
  document.head.appendChild(estilo);

  function animacionCarga() {
    const caja = document.createElement('div');
    caja.className = 'carga';
    caja.setAttribute('role', 'status');
    caja.innerHTML = '<canvas></canvas><div><strong>Sperm.ia está procesando el video…</strong><span></span></div>';
    estado.after(caja);
    const lienzo = caja.querySelector('canvas'), g = lienzo.getContext('2d');
    const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const arranque = Math.random() * 126;          // cada vez empieza en otro punto del ciclo de ~2 minutos
    // tres capas de color apenas desplazadas: al centro se ven grises y en los bordes aparece el color
    const capas = [{ rgb: '235,95,110', fase: 0 }, { rgb: '85,215,125', fase: 2.09 }, { rgb: '95,125,255', fase: 4.19 }];
    (function pintar(ms) {
      if (!caja.isConnected) return;               // al quitar la caja, la animación termina sola
      const W = lienzo.width = (lienzo.clientWidth || 560) * 2;
      const H = lienzo.height = (lienzo.clientHeight || 260) * 2;
      const t = arranque + (ms || 0) / 1000;
      // luz en (x, y): una banda ancha y un pliegue más delgado que la acompaña
      const luz = (x, y) => {
        const v = y / H;
        const centro = W * (0.5 + 0.42 * Math.sin(t * 0.75)) + (0.5 - v) * W * 0.55
          + 95 * Math.sin(v * 4.2 + t * 1.25) + 45 * Math.sin(v * 9 - t * 1.8);
        const ancho = W * 0.21 * (1 + 0.40 * Math.sin(v * 3.1 - t * 1.1));
        const otro = W * (0.5 - 0.46 * Math.sin(t * 0.75 + 0.9)) + (v - 0.5) * W * 0.18 + 60 * Math.sin(v * 5.5 - t * 1.4);
        return Math.min(1, Math.exp(-Math.pow((x - centro) / ancho, 4)) + 0.7 * Math.exp(-Math.pow((x - otro) / (W * 0.11), 2)));
      };
      g.globalCompositeOperation = 'lighter';      // los colores se suman como luz
      for (const capa of capas) {
        const corrido = 55 * Math.cos(t * 0.8 + capa.fase);
        for (let j = 0, y = 6; y < H; j++, y += 11) {
          for (let x = (j % 2) * 7; x < W; x += 13) {
            const px = x + 4.5 * Math.cos(capa.fase), py = y + 4.5 * Math.sin(capa.fase);
            const a = luz(px - corrido, py);
            g.fillStyle = 'rgba(' + capa.rgb + ',' + (0.05 + a * 0.72) + ')';
            g.beginPath();
            g.arc(px, py, 1.4 + 2.3 * a, 0, 7);
            g.fill();
          }
        }
      }
      if (!quieto) requestAnimationFrame(pintar);
    })(0);
    return caja;
  }

  function limpiarQR() {
    turno++;
    document.querySelectorAll('.carga').forEach(x => x.remove());
    idPublicado = null;
    listo = null;
    bloque.style.display = 'none';
    bloque.firstChild.innerHTML = '';
    previa.style.display = 'none';
    previa.innerHTML = '';
    crear.style.display = 'none';
    if (urlLocal) URL.revokeObjectURL(urlLocal);
    urlLocal = null;
    estado.textContent = '';
    boton.disabled = false;
  }

  function leerVideo(url) {
    return new Promise((ok, mal) => {
      const v = document.createElement('video');
      v.preload = 'metadata';
      v.muted = true;
      v.onloadedmetadata = () => ok({ duracion: v.duration, ancho: v.videoWidth, alto: v.videoHeight });
      v.onerror = () => mal(new Error('El navegador no puede reproducir este video.'));
      v.src = url;
    });
  }

  // Copia solo los campos conocidos: nada más del archivo llega a la página pública
  async function leerCapas(file) {
    try {
      const d = JSON.parse(await file.text());
      const num = x => { if (typeof x !== 'number' || !isFinite(x)) throw 0; return x; };
      const limpio = {
        fps: num(d.fps), width: num(d.width), height: num(d.height),
        frames: d.frames.map(f => f.map(o => ({ id: num(o.id), x: num(o.x), y: num(o.y), w: num(o.w), h: num(o.h) }))),
      };
      if (!(limpio.fps > 0 && limpio.width > 0 && limpio.height > 0 && limpio.frames.length)) throw 0;
      return limpio;
    } catch (e) {
      throw new Error('El archivo de capas no es válido. Use el JSON descargado de Sperm.ia.');
    }
  }

  // "muestra_1 (2).tracks.json" → "muestra_1"
  const base = nombre => nombre.toLowerCase()
    .replace(/\.(mp4|json)$/, '').replace(/ ?\(\d+\)$/, '').replace(/\.tracks$/, '').replace(/ ?\(\d+\)$/, '');

  // Devuelve { video: File, capas } generados por Sperm.ia a partir de la grabación original
  async function procesarEnSpermia(file, mio) {
    const sinServicio = 'Sperm.ia no está encendido en esta computadora. Abra iniciar_servicio.bat y vuelva a elegir el video.';
    const salud = await fetch(SPERMIA + '/salud').catch(() => null);
    if (!salud || !salud.ok) throw new Error(sinServicio);

    const inicio = Date.now();
    estado.textContent = '';
    const carga = animacionCarga();
    const avisar = () => {
      carga.querySelector('span').textContent = `${Math.round((Date.now() - inicio) / 1000)} s · puede tardar 1 minuto`;
    };
    avisar();
    const reloj = setInterval(avisar, 1000);
    try {
      const r = await fetch(SPERMIA + '/procesar', { method: 'POST', headers: { 'Content-Type': 'video/mp4' }, body: file })
        .catch(() => { throw new Error('Se perdió la conexión con Sperm.ia. Intente de nuevo.'); });
      const res = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(res.error || 'Sperm.ia no pudo procesar este video.');
      const bytes = Uint8Array.from(atob(res.video), ch => ch.charCodeAt(0));
      return {
        video: new File([bytes], 'muestra.mp4', { type: 'video/mp4' }),
        capas: new File([JSON.stringify(res.tracks)], 'muestra.tracks.json', { type: 'application/json' }),
      };
    } finally {
      clearInterval(reloj);
      carga.remove();
    }
  }

  async function revisar() {
    limpiarQR();
    const mio = turno;
    let file = input.files[0];
    let fileCapas = inputCapas.files[0];
    let automatico = false;
    if (!file) {
      if (fileCapas) estado.textContent = 'Falta elegir el video.';
      return;
    }
    estado.textContent = 'Revisando…';
    try {
      if (!fileCapas) {
        const urlOriginal = URL.createObjectURL(file);
        // si el navegador no puede leerlo, se intenta igual con Sperm.ia
        const info = await leerVideo(urlOriginal).catch(() => null);
        URL.revokeObjectURL(urlOriginal);
        if (mio !== turno) return;
        if (!info || info.ancho >= ANCHO_ORIGINAL) {
          boton.disabled = true;           // no imprimir sin el QR mientras se procesa
          const generado = await procesarEnSpermia(file, mio);
          if (mio !== turno) return;
          file = generado.video;
          fileCapas = generado.capas;
          automatico = true;
        }
      }
      const pesado = [file, fileCapas].find(f => f && f.size > MAX_MB * 1e6);
      if (pesado) {
        throw new Error(`"${pesado.name}" pesa ${(pesado.size / 1e6).toFixed(0)} MB (máximo ${MAX_MB}). ` +
          'Use los archivos descargados de Sperm.ia, no la grabación original.');
      }
      const url = urlLocal = URL.createObjectURL(file);
      const [v, capas] = await Promise.all([leerVideo(url), fileCapas ? leerCapas(fileCapas) : null]);
      if (mio !== turno) return;
      if (capas) {
        const duracion = capas.frames.length / capas.fps;
        const distinta = Math.abs(v.duracion - duracion) > 0.1 ||
          Math.abs((v.ancho / v.alto) / (capas.width / capas.height) - 1) > 0.01;
        if (distinta) throw new Error('El video y las capas no corresponden: la duración o la proporción no coinciden.');
      }

      const marco = document.createElement('iframe');
      marco.title = 'Vista previa de lo que verá el paciente';
      marco.style.cssText = 'display:block; width:100%; border:0;';
      const ajustar = () => { marco.style.height = Math.round(marco.clientWidth * v.alto / v.ancho + 70) + 'px'; };
      const alListo = e => {
        if (e.source !== marco.contentWindow || e.origin !== location.origin || e.data !== 'visor-listo') return;
        window.removeEventListener('message', alListo);
        marco.contentWindow.postMessage({ video: url, tracks: capas }, location.origin);
      };
      window.addEventListener('message', alListo);
      marco.src = '/ver.html?previa=1';
      previa.appendChild(marco);
      previa.style.display = 'block';
      ajustar();

      listo = { video: file, capas: capas && JSON.stringify(capas) };
      crear.style.display = '';
      crear.disabled = false;
      estado.textContent = fileCapas && base(file.name) !== base(fileCapas.name)
        ? '⚠ Los nombres de los dos archivos no coinciden. Confirme en la vista previa que las cajas siguen a las células.'
        : 'Revise la vista previa. El QR todavía no está creado.';
      if (automatico) crear.click();   // los archivos vienen de esta misma grabación
    } catch (e) {
      if (mio !== turno) return;
      estado.textContent = e.message;
      boton.disabled = false;
    }
  }

  async function subir(destino, tipo, cuerpo) {
    const r = await fetch(destino, { method: 'PUT', headers: { 'Content-Type': tipo }, body: cuerpo });
    if (!r.ok) throw new Error(r.status);
  }

  crear.addEventListener('click', async function () {
    if (!listo) return;
    const mio = turno;
    const { video, capas } = listo;
    crear.disabled = true;
    boton.disabled = true;
    estado.textContent = 'Subiendo…';
    try {
      const r = await fetch(RUTA_SUBIDA, { method: 'POST' });
      if (!r.ok) throw new Error(r.status);
      const res = await r.json();
      await Promise.all([
        subir(res.subida, 'video/mp4', video),
        capas && subir(res.subida_capas, 'application/json', capas),
      ]);
      if (mio !== turno) return;
      const url = new URL(res.url, location.origin).href;
      new QRCode(bloque.firstChild, { text: url, width: 90, height: 90, correctLevel: QRCode.CorrectLevel.M });
      bloque.style.display = 'flex';
      crear.style.display = 'none';
      idPublicado = new URL(url).searchParams.get('id');
      estado.textContent = 'QR listo. Los resultados se publican al imprimir o guardar el PDF.';
    } catch (e) {
      if (mio !== turno) return;
      estado.textContent = 'No se pudo subir. Revise la conexión e intente de nuevo.';
      crear.disabled = false;
    }
    boton.disabled = false;
  });

  function resultados() {
    const crudos = window.valoresInforme || {};
    const valores = {};
    for (const campo of Object.keys(crudos)) {
      const texto = campo === 'volumen'
        ? document.getElementById('m-a').value
        : document.getElementById(CELDAS[campo]).textContent.split(' ')[0];
      if (!isFinite(crudos[campo]) || !/^\d+(\.\d+)?$/.test(texto)) continue;   // solo datos que existan
      valores[campo] = { v: texto, bajo: campo in REFERENCIAS && crudos[campo] < REFERENCIAS[campo] };
    }
    return { id: idPublicado, fecha: document.getElementById('p-fecha').value, valores };
  }

  // "Generar el informe final" = imprimir o guardar el PDF. Si se corrige y se vuelve a imprimir, se actualiza.
  window.addEventListener('beforeprint', async function () {
    if (!idPublicado || document.querySelector('.input-invalid')) return;
    const mio = turno;
    let ok = false;
    try {
      const r = await fetch('/api/resultados', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(resultados()),
      });
      ok = r.ok && (await r.json()).ok === true;
    } catch (e) { /* se informa abajo */ }
    if (mio !== turno) return;
    estado.textContent = ok
      ? 'Resultados publicados para este QR.'
      : '⚠ No se pudieron publicar los resultados. Vuelva a imprimir.';
  });

  input.addEventListener('change', revisar);
  inputCapas.addEventListener('change', revisar);

  // "Nueva muestra" también borra el video, las capas y el QR
  const resetOriginal = window.resetAll;
  window.resetAll = function () {
    if (resetOriginal) resetOriginal.apply(this, arguments);
    input.value = '';
    inputCapas.value = '';
    limpiarQR();
  };
})();
