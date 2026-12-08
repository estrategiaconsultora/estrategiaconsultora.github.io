// Grabar audio para el reporte, estilo WhatsApp. La App (adentro del iframe de Apps Script) no puede usar
// el micrófono, así que pide grabar acá afuera; al terminar le devolvemos el audio por postMessage.
(function () {
  var src = null, rec = null, st = null, partes = [], t0 = 0, iv = null, cancelado = false, caja = null, acum = 0, pausa = false, ac = null, an = null, raf = 0;
  function css() {
    if (document.getElementById('grabCss')) return;
    var s = document.createElement('style'); s.id = 'grabCss';
    s.textContent = '#grab{position:fixed;inset:0;z-index:2147483000;background:rgba(32,33,36,.6);display:flex;align-items:flex-end;justify-content:center;font-family:Montserrat,system-ui,sans-serif}' +
      '#grab .hoja{background:#FFFAF3;width:100%;max-width:520px;border-radius:20px 20px 0 0;padding:22px 20px calc(24px + env(safe-area-inset-bottom));text-align:center;box-shadow:0 -6px 30px rgba(0,0,0,.25);animation:grabSube .25s ease}' +
      '#grab .fila{display:flex;align-items:center;justify-content:center;gap:10px;margin-bottom:14px}' +
      '#grab .rec{width:14px;height:14px;border-radius:50%;background:#E53935;animation:grabTit 1s ease-in-out infinite}' +
      '#grab .tie{font-size:34px;font-weight:700;color:#202124;font-variant-numeric:tabular-nums;letter-spacing:.03em}' +
      '#grab .onda{display:flex;align-items:center;justify-content:center;gap:3px;height:56px;margin:4px 0 10px}' +
      '#grab .onda i{display:block;width:5px;height:6px;border-radius:3px;background:linear-gradient(180deg,#F05923,#ECA022);transition:height .08s linear}' +
      '#grab .txt{font-size:14px;color:#5F6368;margin:0 0 16px}' +
      '#grab .bots{display:flex;gap:12px;justify-content:center;align-items:center}' +
      '#grab button{font:700 16px Montserrat,system-ui,sans-serif;border:0;border-radius:999px;cursor:pointer}' +
      '#grab .ok{flex:1;max-width:240px;background:linear-gradient(100deg,#F05923,#F2802B,#ECA022);color:#fff;padding:16px 18px;box-shadow:0 6px 18px rgba(240,89,35,.35)}' +
      '#grab .no{flex:0 0 auto;background:#fff;color:#5F6368;padding:16px 16px;border:1px solid #E0E0E0}' +
      '#grab .ok:disabled,#grab .pa:disabled{opacity:.5}' +
      '#grab .pa{background:#202124;color:#fff;flex:0 0 58px;width:58px;height:58px;font-size:22px;padding:0;line-height:58px}' +
      '#grab.pausado .rec{animation:none;background:#9AA0A6}' +
      '@keyframes grabTit{0%,100%{opacity:1}50%{opacity:.25}}' +
      '@keyframes grabSube{from{transform:translateY(40px);opacity:0}to{transform:none;opacity:1}}';
    document.head.appendChild(s);
  }
  function responder(m) { try { if (src) src.postMessage(Object.assign({ estrategia: 'audio' }, m), '*'); } catch (x) {} }
  function cerrar() {
    clearInterval(iv); cancelAnimationFrame(raf);
    if (caja) caja.remove(); caja = null;
    if (st) st.getTracks().forEach(function (k) { k.stop(); }); st = null; rec = null;
    try { if (ac) ac.close(); } catch (x) {} ac = null; an = null;
  }
  function $g(id) { return document.getElementById(id); }
  function reloj() {
    var s = Math.round((acum + (pausa ? 0 : Date.now() - t0)) / 1000), e = $g('grabT');
    if (e) e.textContent = Math.floor(s / 60) + ':' + ('0' + s % 60).slice(-2);
    if (s >= 600 && rec && rec.state !== 'inactive') rec.stop();
  }
  function onda() {
    var barras = caja ? caja.querySelectorAll('.onda i') : [];
    if (!an || !barras.length) return;
    var d = new Uint8Array(an.frequencyBinCount); an.getByteFrequencyData(d);
    var paso = Math.floor(d.length / barras.length) || 1;
    for (var i = 0; i < barras.length; i++) { var v = pausa ? 0 : d[i * paso] / 255; barras[i].style.height = Math.max(6, Math.round(v * 56)) + 'px'; }
    raf = requestAnimationFrame(onda);
  }
  function abrirHoja() {
    css(); if (caja) caja.remove();
    caja = document.createElement('div'); caja.id = 'grab';
    var b = ''; for (var i = 0; i < 28; i++) b += '<i></i>';
    caja.innerHTML = '<div class="hoja"><div class="fila"><span class="rec" id="grabRec" style="visibility:hidden"></span><span class="tie" id="grabT">0:00</span></div>' +
      '<div class="onda">' + b + '</div><div class="txt" id="grabTxt">Pidiendo permiso del micrófono… si aparece un cartel, tocá Permitir.</div>' +
      '<div class="bots"><button class="no" id="grabNo">Cancelar</button><button class="pa" id="grabPa" disabled title="Pausar">⏸</button><button class="ok" id="grabOk" disabled>✓ Terminar</button></div></div>';
    document.body.appendChild(caja);
    $g('grabOk').onclick = function () { if (rec && rec.state !== 'inactive') rec.stop(); };
    $g('grabPa').onclick = function () {
      if (!rec || !rec.pause) return;
      if (!pausa) { rec.pause(); acum += Date.now() - t0; pausa = true; caja.classList.add('pausado'); this.textContent = '▶'; this.title = 'Seguir'; $g('grabTxt').textContent = 'En pausa. Tocá ▶ para seguir grabando.'; }
      else { rec.resume(); t0 = Date.now(); pausa = false; caja.classList.remove('pausado'); this.textContent = '⏸'; this.title = 'Pausar'; $g('grabTxt').textContent = 'Grabando. Contá lo que pasó en la visita.'; }
    };
    $g('grabNo').onclick = function () { cancelado = true; if (rec && rec.state !== 'inactive') rec.stop(); else { cerrar(); responder({ cancelado: true }); } };
  }
  function error(txt, cod) {
    var t = $g('grabTxt'); if (t) t.textContent = txt;
    var ok = $g('grabOk'); if (ok) ok.style.display = 'none';
    var no = $g('grabNo'); if (no) { no.textContent = 'Cerrar'; no.onclick = function () { cerrar(); }; }
    responder({ error: cod });
  }
  function empezar() {
    if (rec || caja) return;
    abrirHoja(); responder({ abierto: true });
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || !window.MediaRecorder) { error('Este celular no deja grabar acá. Usá "Mandar un audio".', 'sinMicrofono'); return; }
    navigator.mediaDevices.getUserMedia({ audio: true }).then(function (s) {
      if (!caja) { s.getTracks().forEach(function (k) { k.stop(); }); return; }
      st = s; partes = []; cancelado = false;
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
      $g('grabRec').style.visibility = 'visible';
      $g('grabTxt').textContent = 'Grabando. Contá lo que pasó en la visita.';
      $g('grabOk').disabled = false; $g('grabPa').disabled = !rec.pause;
      acum = 0; pausa = false; t0 = Date.now(); rec.start(1000); iv = setInterval(reloj, 250); onda();
      responder({ grabando: true });
    }).catch(function (e) {
      var n = (e && e.name) || '';
      error(n === 'NotAllowedError' ? 'No hay permiso de micrófono. Activalo en Ajustes del celular → Apps → Estrategia (o Chrome) → Permisos → Micrófono.' : 'No pude abrir el micrófono (' + n + ').', n || 'sinMicrofono');
    });
  }
  window.addEventListener('message', function (e) {
    var d = e.data || {};
    try { if (!/\.googleusercontent\.com$/.test(new URL(e.origin).hostname)) return; } catch (x) { return; }
    if (d.estrategia === 'grabar') { src = e.source; empezar(); }
  });
})();
