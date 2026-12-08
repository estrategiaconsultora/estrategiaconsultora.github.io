// Grabar "Lo que pasó" para el reporte, estilo WhatsApp. La App (adentro del iframe de Apps Script) no puede usar
// el micrófono, así que lo hacemos acá afuera y le devolvemos el resultado por postMessage.
// Modo "vivo": dictado de Google (SpeechRecognition) que escribe mientras hablás -> devuelve {texto}.
// Modo "audio" (si el dictado no está o falla al empezar): graba el audio -> devuelve {b64, mime} y la App lo pasa a texto con IA.
(function () {
  var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  var src = null, caja = null, modo = '', activo = false, pausa = false, cancelado = false, acum = 0, t0 = 0, iv = null;
  var sr = null, fin = '', parcial = '', huboVoz = false;
  var rec = null, st = null, partes = [], ac = null, an = null, raf = 0;
  function $g(id) { return document.getElementById(id); }
  function css() {
    if ($g('grabCss')) return;
    var s = document.createElement('style'); s.id = 'grabCss';
    s.textContent = '#grab{position:fixed;inset:0;z-index:2147483000;background:rgba(32,33,36,.6);display:flex;align-items:flex-end;justify-content:center;font-family:Montserrat,system-ui,sans-serif}' +
      '#grab .hoja{background:#FFFAF3;width:100%;max-width:520px;border-radius:20px 20px 0 0;padding:20px 18px calc(22px + env(safe-area-inset-bottom));text-align:center;box-shadow:0 -6px 30px rgba(0,0,0,.25);animation:grabSube .25s ease}' +
      '#grab .fila{display:flex;align-items:center;justify-content:center;gap:10px;margin-bottom:8px}' +
      '#grab .rec{width:14px;height:14px;border-radius:50%;background:#E53935;animation:grabTit 1s ease-in-out infinite}' +
      '#grab .tie{font-size:32px;font-weight:700;color:#202124;font-variant-numeric:tabular-nums;letter-spacing:.03em}' +
      '#grab .onda{display:flex;align-items:center;justify-content:center;gap:3px;height:40px;margin:2px 0 8px}' +
      '#grab .onda i{display:block;width:5px;height:6px;border-radius:3px;background:linear-gradient(180deg,#F05923,#ECA022);transition:height .12s linear}' +
      '#grab .vivo{min-height:72px;max-height:34vh;overflow-y:auto;text-align:left;font-size:17px;line-height:1.45;color:#202124;background:#fff;border:1px solid #EEE3D6;border-radius:12px;padding:12px 14px;margin:0 0 14px}' +
      '#grab .vivo .par{color:#9AA0A6}' +
      '#grab .vivo .vacio{color:#9AA0A6}' +
      '#grab .txt{font-size:14px;color:#5F6368;margin:0 0 14px}' +
      '#grab .bots{display:flex;gap:12px;justify-content:center;align-items:center}' +
      '#grab button{font:700 16px Montserrat,system-ui,sans-serif;border:0;border-radius:999px;cursor:pointer}' +
      '#grab .ok{flex:1;max-width:240px;background:linear-gradient(100deg,#F05923,#F2802B,#ECA022);color:#fff;padding:16px 18px;box-shadow:0 6px 18px rgba(240,89,35,.35)}' +
      '#grab .no{flex:0 0 auto;background:#fff;color:#5F6368;padding:16px 16px;border:1px solid #E0E0E0}' +
      '#grab .pa{background:#202124;color:#fff;flex:0 0 58px;width:58px;height:58px;font-size:22px;padding:0;line-height:58px}' +
      '#grab .ok:disabled,#grab .pa:disabled{opacity:.5}' +
      '#grab.pausado .rec{animation:none;background:#9AA0A6}' +
      '@keyframes grabTit{0%,100%{opacity:1}50%{opacity:.25}}' +
      '@keyframes grabSube{from{transform:translateY(40px);opacity:0}to{transform:none;opacity:1}}';
    document.head.appendChild(s);
  }
  function responder(m) { try { if (src) src.postMessage(Object.assign({ estrategia: 'audio' }, m), '*'); } catch (x) {} }
  function esc(t) { return String(t).replace(/[&<>]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]; }); }
  function cerrar() {
    activo = false; clearInterval(iv); cancelAnimationFrame(raf);
    if (caja) caja.remove(); caja = null;
    try { if (sr) { sr.onend = null; sr.abort(); } } catch (x) {} sr = null;
    if (st) st.getTracks().forEach(function (k) { k.stop(); }); st = null; rec = null;
    try { if (ac) ac.close(); } catch (x) {} ac = null; an = null;
  }
  function reloj() {
    var s = Math.round((acum + (pausa ? 0 : Date.now() - t0)) / 1000), e = $g('grabT');
    if (e) e.textContent = Math.floor(s / 60) + ':' + ('0' + s % 60).slice(-2);
    if (s >= 600) terminar();
    if (modo === 'vivo') ondaFalsa();
  }
  var nivel = 0;
  function ondaFalsa() {
    var b = caja ? caja.querySelectorAll('.onda i') : []; nivel = Math.max(0, nivel - 0.25);
    for (var i = 0; i < b.length; i++) b[i].style.height = (pausa ? 6 : Math.max(6, Math.round((0.25 + nivel) * 40 * (0.35 + 0.65 * Math.abs(Math.sin(i * 0.9 + Date.now() / 180)))))) + 'px';
  }
  function onda() {
    var b = caja ? caja.querySelectorAll('.onda i') : [];
    if (!an || !b.length) return;
    var d = new Uint8Array(an.frequencyBinCount); an.getByteFrequencyData(d);
    var paso = Math.floor(d.length / b.length) || 1;
    for (var i = 0; i < b.length; i++) b[i].style.height = Math.max(6, Math.round((pausa ? 0 : d[i * paso] / 255) * 40)) + 'px';
    raf = requestAnimationFrame(onda);
  }
  function pintarVivo() {
    var v = $g('grabVivo'); if (!v) return;
    v.innerHTML = (fin || parcial) ? esc(fin) + (parcial ? ' <span class="par">' + esc(parcial) + '</span>' : '') : '<span class="vacio">Hablá y lo vas a ver escrito acá…</span>';
    v.scrollTop = v.scrollHeight;
  }
  function abrirHoja() {
    css(); if (caja) caja.remove();
    caja = document.createElement('div'); caja.id = 'grab';
    var b = ''; for (var i = 0; i < 28; i++) b += '<i></i>';
    caja.innerHTML = '<div class="hoja"><div class="fila"><span class="rec" id="grabRec" style="visibility:hidden"></span><span class="tie" id="grabT">0:00</span></div>' +
      '<div class="onda">' + b + '</div><div class="vivo" id="grabVivo" style="display:none"></div><div class="txt" id="grabTxt">Permití el micrófono si te lo pide.</div>' +
      '<div class="bots"><button class="no" id="grabNo">Cancelar</button><button class="pa" id="grabPa" disabled title="Pausar">⏸</button><button class="ok" id="grabOk" disabled>✓ Terminar</button></div></div>';
    document.body.appendChild(caja);
    $g('grabOk').onclick = terminar;
    $g('grabPa').onclick = alternarPausa;
    $g('grabNo').onclick = function () { cancelado = true; if (modo === 'audio' && rec && rec.state !== 'inactive') rec.stop(); else { cerrar(); responder({ cancelado: true }); } };
  }
  function listo() {
    $g('grabRec').style.visibility = 'visible'; $g('grabOk').disabled = false;
    var t = $g('grabTxt'); if (t) t.style.display = 'none';
    acum = 0; pausa = false; t0 = Date.now(); clearInterval(iv); iv = setInterval(reloj, 120);
    $g('grabPa').disabled = modo === 'audio' ? !(rec && rec.pause) : false;
    responder({ grabando: true, modo: modo });
  }
  function alternarPausa() {
    var bt = $g('grabPa');
    if (!pausa) {
      pausa = true; acum += Date.now() - t0; caja.classList.add('pausado'); bt.textContent = '▶'; bt.title = 'Seguir';
      if (modo === 'vivo') { try { sr.stop(); } catch (x) {} } else if (rec && rec.pause) rec.pause();
    } else {
      pausa = false; t0 = Date.now(); caja.classList.remove('pausado'); bt.textContent = '⏸'; bt.title = 'Pausar';
      if (modo === 'vivo') arrancarSR(); else if (rec && rec.resume) rec.resume();
    }
  }
  function error(txt, cod) {
    var t = $g('grabTxt'); if (t) { t.style.display = ''; t.textContent = txt; }
    var ok = $g('grabOk'); if (ok) ok.style.display = 'none';
    var pa = $g('grabPa'); if (pa) pa.style.display = 'none';
    var no = $g('grabNo'); if (no) { no.textContent = 'Cerrar'; no.onclick = function () { cerrar(); }; }
    responder({ error: cod });
  }
  // ---- Modo vivo (dictado) ----
  function arrancarSR() {
    if (!activo || pausa) return;
    sr = new SR(); sr.lang = 'es-AR'; sr.interimResults = true; sr.continuous = false; sr.maxAlternatives = 1;
    sr.onstart = function () { if (!$g('grabOk') || !$g('grabOk').disabled) return; $g('grabVivo').style.display = ''; pintarVivo(); listo(); };
    sr.onresult = function (e) {
      parcial = '';
      for (var i = e.resultIndex; i < e.results.length; i++) {
        var t = e.results[i][0].transcript.trim(); if (!t) continue;
        if (e.results[i].isFinal) { fin += (fin ? ' ' : '') + t; huboVoz = true; } else parcial += (parcial ? ' ' : '') + t;
      }
      nivel = 1; pintarVivo();
    };
    sr.onerror = function (e) {
      if (e.error === 'no-speech' || e.error === 'aborted') return;
      if (!huboVoz && !fin && $g('grabOk') && $g('grabOk').disabled) { sr.onend = null; modoAudio(); return; } // no arrancó: probamos grabando audio
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') { sr.onend = null; error('No hay permiso de micrófono. Activalo en Ajustes → Apps → Permisos → Micrófono.', e.error); }
    };
    sr.onend = function () { if (parcial) { fin += (fin ? ' ' : '') + parcial; parcial = ''; pintarVivo(); } if (activo && !pausa) setTimeout(arrancarSR, 150); else if (!activo && !cancelado) entregarVivo(); };
    try { sr.start(); } catch (x) { setTimeout(arrancarSR, 400); }
  }
  function entregarVivo() {
    var t = (fin + (parcial ? ' ' + parcial : '')).trim(); cerrar();
    if (t) responder({ texto: t }); else responder({ vacio: true });
  }
  // ---- Modo audio (respaldo) ----
  function modoAudio() {
    modo = 'audio';
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || !window.MediaRecorder) { error('Este celular no deja grabar acá. Usá "Mandar un audio".', 'sinMicrofono'); return; }
    navigator.mediaDevices.getUserMedia({ audio: true }).then(function (s) {
      if (!caja) { s.getTracks().forEach(function (k) { k.stop(); }); return; }
      st = s; partes = [];
      var tipo = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg'].filter(function (t) { return MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(t); })[0];
      rec = tipo ? new MediaRecorder(s, { mimeType: tipo }) : new MediaRecorder(s);
      rec.ondataavailable = function (e) { if (e.data && e.data.size) partes.push(e.data); };
      rec.onstop = function () {
        var tipoF = rec.mimeType || tipo || 'audio/webm', b = new Blob(partes, { type: tipoF }); cerrar();
        if (cancelado) { responder({ cancelado: true }); return; }
        var fr = new FileReader();
        fr.onload = function () { var r = String(fr.result); responder({ b64: r.slice(r.indexOf(',') + 1), mime: tipoF, bytes: b.size }); };
        fr.readAsDataURL(b);
      };
      try { var AC = window.AudioContext || window.webkitAudioContext; ac = new AC(); an = ac.createAnalyser(); an.fftSize = 128; ac.createMediaStreamSource(s).connect(an); if (ac.resume) ac.resume(); } catch (x) { an = null; }
      rec.start(1000); listo(); onda();
    }).catch(function (e) {
      var n = (e && e.name) || '';
      error(n === 'NotAllowedError' ? 'No hay permiso de micrófono. Activalo en Ajustes → Apps → Permisos → Micrófono.' : 'No pude abrir el micrófono.', n || 'sinMicrofono');
    });
  }
  function terminar() {
    if (!activo) return; activo = false;
    if (modo === 'vivo') { clearInterval(iv); var ok = $g('grabOk'); if (ok) { ok.disabled = true; ok.textContent = '…'; } try { if (sr) sr.stop(); else entregarVivo(); } catch (x) { entregarVivo(); } setTimeout(function () { if (caja) entregarVivo(); }, 1500); }
    else if (rec && rec.state !== 'inactive') rec.stop();
  }
  function empezar() {
    if (caja) return;
    activo = true; pausa = false; cancelado = false; fin = ''; parcial = ''; huboVoz = false;
    abrirHoja(); responder({ abierto: true });
    if (SR) {
      modo = 'vivo'; arrancarSR();
      // si el dictado no arranca en 4 s, grabamos audio y lo pasa a texto la IA
      setTimeout(function () { if (caja && modo === 'vivo' && $g('grabOk') && $g('grabOk').disabled && !fin) { try { sr.onend = null; sr.onerror = null; sr.abort(); } catch (x) {} modoAudio(); } }, 4000);
    } else modoAudio();
  }
  window.addEventListener('message', function (e) {
    var d = e.data || {};
    try { if (!/\.googleusercontent\.com$/.test(new URL(e.origin).hostname)) return; } catch (x) { return; }
    if (d.estrategia === 'grabar') { src = e.source; empezar(); }
  });
})();
