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

  const hoja = document.createElement('style');
  hoja.textContent = `
    #tarjeta-video{background:#fff;border-radius:22px;padding:22px;margin-top:8px;color:#1d1d1f;
      font-family:system-ui,-apple-system,"Segoe UI",sans-serif;box-shadow:0 1px 2px rgba(0,0,0,.05),0 12px 32px rgba(0,0,0,.08);}
    #tarjeta-video [hidden]{display:none !important;}
    #tarjeta-video .cab{display:flex;justify-content:space-between;align-items:flex-start;gap:12px;margin-bottom:16px;}
    #tarjeta-video h3{margin:0;font-size:20px;font-weight:600;letter-spacing:-.02em;text-transform:none;}
    #video-estado{display:block;margin-top:4px;font-size:13px;color:#6e6e73;}
    #video-estado:empty::before{content:'Adjunte la grabación del microscopio (MP4).';}
    #tarjeta-video .ok{flex:none;background:#e7f6ec;color:#1b7f3b;border-radius:999px;padding:6px 14px;font-size:13px;font-weight:600;}
    #tarjeta-video input[type=file].oculto{position:absolute;width:1px;height:1px;opacity:0;pointer-events:none;}
    #tarjeta-video button{font:600 13px system-ui,"Segoe UI",sans-serif;border:0;cursor:pointer;text-transform:none;letter-spacing:0;}
    #tarjeta-video .zona{display:flex;flex-direction:column;align-items:center;gap:6px;width:100%;padding:34px 16px;
      border:1.5px dashed #c7c7cc;border-radius:16px;background:#f5f5f7;color:#1d1d1f;}
    #tarjeta-video .zona span{font-weight:400;color:#6e6e73;}
    #tarjeta-video .zona.encima{border-color:#0a5bd8;background:#eaf1fd;}
    #tarjeta-video .cuerpo{display:flex;flex-direction:column;gap:14px;}
    #video-previa{display:none;border-radius:16px;overflow:hidden;background:#1f1f1f;line-height:0;}
    #tarjeta-video .lado{display:flex;align-items:center;gap:16px;
      background:#f5f5f7;border-radius:16px;padding:12px 16px;font-size:13px;color:#6e6e73;}
    #tarjeta-video .lado b{display:block;margin-bottom:2px;font-size:15px;color:#1d1d1f;}
    #tarjeta-video .qr-pantalla{background:#fff;border-radius:12px;padding:10px;line-height:0;}
    #tarjeta-video .barra-archivo{display:flex;align-items:center;gap:12px;margin-top:14px;padding:10px 14px;background:#f5f5f7;border-radius:14px;font-size:13px;}
    #tarjeta-video .barra-archivo span{flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
    #tarjeta-video .azul{background:#0a5bd8;color:#fff;border-radius:999px;padding:9px 16px;}
    #btn-crear-qr{margin-top:12px;}
    #tarjeta-video details{margin-top:12px;text-align:right;font-size:12.5px;}
    #tarjeta-video summary{cursor:pointer;color:#0a5bd8;list-style:none;}
    #tarjeta-video details label{display:block;margin:8px 0 4px;text-align:left;color:#6e6e73;text-transform:none;letter-spacing:0;}
    #p-tracks-file{display:block;width:100%;text-align:left;}
  `;
  document.head.appendChild(hoja);

  const campo = document.createElement('div');
  campo.className = 'field-span-6';
  campo.style.gridColumn = '1 / -1';
  campo.innerHTML =
    '<div id="tarjeta-video">' +
      '<div class="cab"><div><h3>Video de la muestra</h3><small id="video-estado" role="status"></small></div>' +
        '<span class="ok" hidden>✓ QR listo</span></div>' +
      '<input id="p-video-file" class="oculto" type="file" accept="video/mp4" tabindex="-1" aria-hidden="true">' +
      '<button type="button" class="zona">Arrastre aquí la grabación<span>o haga clic para elegirla (MP4)</span></button>' +
      '<div id="video-carga"></div>' +
      '<div class="cuerpo"><div id="video-previa"></div>' +
        '<div class="lado" hidden><div class="qr-pantalla"></div><div><b>Escanee para ver</b>Así lo verá el paciente en su celular.</div></div></div>' +
      '<div class="barra-archivo" hidden><span></span><button type="button" class="azul cambiar">Cambiar video</button></div>' +
      '<button type="button" id="btn-crear-qr" class="azul" style="display:none;">Subir y crear QR</button>' +
      '<details><summary>Subida manual ›</summary>' +
        '<label for="p-tracks-file">Capas (JSON), junto con el MP4 descargado de Sperm.ia</label>' +
        '<input id="p-tracks-file" type="file" accept=".json,application/json"></details>' +
    '</div>';
  const fila = document.createElement('div');
  fila.className = 'field-row';
  fila.appendChild(campo);
  document.querySelector('.patient-names').appendChild(fila);

  // QR del informe impreso; en pantalla ya se ve el de la tarjeta
  const bloque = document.createElement('div');
  bloque.className = 'qr-informe';
  // va al costado de la firma, sin ocupar alto: si no, la firma salta a una cuarta hoja
  bloque.style.cssText = 'display:none; position:absolute; left:0; bottom:30px; width:120px; flex-direction:column; align-items:center; gap:4px; text-align:center;';
  bloque.innerHTML = '<div></div><span style="font-size:11px;">Escanee para ver el video de la muestra. Disponible 7 días.</span>';
  const firma = document.querySelector('.firma-section');
  firma.style.position = 'relative';
  firma.appendChild(bloque);

  const input = document.getElementById('p-video-file');
  const inputCapas = document.getElementById('p-tracks-file');
  const estado = document.getElementById('video-estado');
  const previa = document.getElementById('video-previa');
  const crear = document.getElementById('btn-crear-qr');
  const boton = document.getElementById('btn-print');
  const tarjeta = document.getElementById('tarjeta-video');
  const parte = sel => tarjeta.querySelector(sel);
  const zona = parte('.zona'), lado = parte('.lado'), qrPantalla = parte('.qr-pantalla'), barra = parte('.barra-archivo');

  // qué partes de la tarjeta se ven en cada momento
  function ordenar() {
    const archivo = input.files[0];
    zona.hidden = !!archivo;
    barra.hidden = !archivo;
    barra.firstChild.textContent = archivo ? archivo.name : '';
    parte('.ok').hidden = lado.hidden = !idPublicado;
  }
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
    '@media print{.carga{display:none;}}@media screen{.qr-informe{display:none !important;}}';
  document.head.appendChild(estilo);

  function animacionCarga() {
    const caja = document.createElement('div');
    caja.className = 'carga';
    caja.setAttribute('role', 'status');
    caja.innerHTML = '<canvas></canvas><div><strong>Sperm.ia está procesando el video…</strong><span></span></div>';
    document.getElementById('video-carga').appendChild(caja);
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
    qrPantalla.innerHTML = '';
    ordenar();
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
      // la altura sigue al ancho, que cambia cuando aparece el QR al costado
      const ajustar = () => { marco.style.height = Math.round(marco.clientWidth * v.alto / v.ancho) + 'px'; };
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
      new ResizeObserver(ajustar).observe(previa);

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
      new QRCode(qrPantalla, { text: url, width: 104, height: 104, correctLevel: QRCode.CorrectLevel.M });
      ordenar();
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
  zona.addEventListener('click', () => input.click());
  parte('.cambiar').addEventListener('click', () => input.click());
  // arrastrar y soltar la grabación sobre la tarjeta
  ['dragenter', 'dragover'].forEach(n => tarjeta.addEventListener(n, e => { e.preventDefault(); zona.classList.add('encima'); }));
  ['dragleave', 'drop'].forEach(n => tarjeta.addEventListener(n, () => zona.classList.remove('encima')));
  tarjeta.addEventListener('drop', e => {
    e.preventDefault();
    const video = [...e.dataTransfer.files].find(f => /\.mp4$/i.test(f.name));
    if (!video) return;
    const lista = new DataTransfer();
    lista.items.add(video);
    input.files = lista.files;
    revisar();
  });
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
