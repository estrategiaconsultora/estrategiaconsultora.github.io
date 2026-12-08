// Grabar audio para el reporte. La App (adentro del iframe de Apps Script) no puede usar el micrófono,
// así que pide grabar acá afuera; al terminar le devolvemos el audio por postMessage.
(function () {
  var src = null, rec = null, st = null, partes = [], t0 = 0, iv = null, cancelado = false, caja = null;
  function css() {
    if (document.getElementById('grabCss')) return;
    var s = document.createElement('style'); s.id = 'grabCss';
    s.textContent = '#grab{position:fixed;inset:0;z-index:99;background:rgba(32,33,36,.55);display:flex;align-items:flex-end;justify-content:center;font-family:Montserrat,system-ui,sans-serif}' +
      '#grab .hoja{background:#FFFAF3;width:100%;max-width:520px;border-radius:18px 18px 0 0;padding:26px 22px calc(26px + env(safe-area-inset-bottom));text-align:center;box-shadow:0 -6px 30px rgba(0,0,0,.2)}' +
      '#grab .pun{width:74px;height:74px;border-radius:50%;margin:0 auto 12px;background:linear-gradient(135deg,#F05923,#ECA022);display:flex;align-items:center;justify-content:center;font-size:34px;animation:grabLat 1.2s ease-in-out infinite}' +
      '#grab .tie{font-size:30px;font-weight:700;color:#202124;letter-spacing:.04em}' +
      '#grab .txt{font-size:14px;color:#7C868B;margin:6px 0 18px}' +
      '#grab button{font:700 16px Montserrat,system-ui,sans-serif;border:0;border-radius:10px;padding:14px 18px;margin:4px;cursor:pointer}' +
      '#grab .ok{background:linear-gradient(100deg,#F05923,#F2802B,#ECA022);color:#fff;min-width:60%}' +
      '#grab .no{background:transparent;color:#7C868B}' +
      '@keyframes grabLat{0%,100%{transform:scale(1);box-shadow:0 0 0 0 rgba(240,89,35,.45)}50%{transform:scale(1.06);box-shadow:0 0 0 14px rgba(240,89,35,0)}}';
    document.head.appendChild(s);
  }
  function responder(m) { try { if (src) src.postMessage(Object.assign({ estrategia: 'audio' }, m), '*'); } catch (x) {} }
  function cerrar() { clearInterval(iv); if (caja) caja.remove(); caja = null; if (st) st.getTracks().forEach(function (k) { k.stop(); }); st = null; rec = null; }
  function reloj() { var s = Math.round((Date.now() - t0) / 1000); var e = document.getElementById('grabT'); if (e) e.textContent = Math.floor(s / 60) + ':' + ('0' + s % 60).slice(-2); if (s >= 600 && rec && rec.state !== 'inactive') rec.stop(); }
  function empezar() {
    if (rec) return;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || !window.MediaRecorder) { responder({ error: 'sinMicrofono' }); return; }
    navigator.mediaDevices.getUserMedia({ audio: true }).then(function (s) {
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
      css();
      caja = document.createElement('div'); caja.id = 'grab';
      caja.innerHTML = '<div class="hoja"><div class="pun">🎙</div><div class="tie" id="grabT">0:00</div><div class="txt">Grabando. Contá lo que pasó en la visita.</div>' +
        '<button class="ok" id="grabOk">⏹ Terminar y pasar a texto</button><br><button class="no" id="grabNo">Cancelar</button></div>';
      document.body.appendChild(caja);
      document.getElementById('grabOk').onclick = function () { if (rec && rec.state !== 'inactive') rec.stop(); };
      document.getElementById('grabNo').onclick = function () { cancelado = true; if (rec && rec.state !== 'inactive') rec.stop(); else { cerrar(); responder({ cancelado: true }); } };
      t0 = Date.now(); rec.start(1000); iv = setInterval(reloj, 500);
    }).catch(function (e) { responder({ error: (e && e.name) || 'sinMicrofono' }); });
  }
  window.addEventListener('message', function (e) {
    var d = e.data || {};
    try { if (!/\.googleusercontent\.com$/.test(new URL(e.origin).hostname)) return; } catch (x) { return; }
    if (d.estrategia === 'grabar') { src = e.source; empezar(); }
  });
})();
