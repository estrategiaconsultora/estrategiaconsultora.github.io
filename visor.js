// Visor de apps de clientes (App JIRO, App SuperMax): se abren ADENTRO de la app de Estrategia,
// a pantalla completa, con una barrita "← Estrategia" para volver. Así nunca se ve script.google.com.
// La App de Estrategia (en el iframe) manda {estrategia:'abrirApp', url, nombre} con el pase firmado ya puesto.
(function () {
  var URL_OK = /^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec(\?|$)/;
  var v = null, fr = null, tit = null, abierto = false;
  function armar() {
    if (v) return;
    var s = document.createElement('style');
    s.textContent = '#visor{position:fixed;inset:0;z-index:100;display:none;flex-direction:column;background:#FFFAF3}' +
      '#visor.si{display:flex;animation:visEntra .25s ease both}' +
      '#visorBar{flex:0 0 auto;display:flex;align-items:center;gap:6px;height:44px;padding:env(safe-area-inset-top) 8px 0 4px;box-sizing:content-box;background:#FFFAF3;border-bottom:1px solid #EFE6DA;font-family:Montserrat,system-ui,sans-serif}' +
      '#visorVolver{display:flex;align-items:center;gap:4px;border:0;background:none;color:#F05923;font:700 15px Montserrat,system-ui,sans-serif;padding:8px 10px;border-radius:8px;cursor:pointer}' +
      '#visorVolver:active{background:#FBE6DA}' +
      '#visorTit{flex:1;text-align:right;color:#4A5257;font-weight:600;font-size:14px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;padding-right:6px}' +
      '#visorFr{flex:1 1 auto;width:100%;border:0;display:block;background:#fff}' +
      '@keyframes visEntra{from{opacity:0;transform:translateY(12px)}to{opacity:1;transform:none}}';
    document.head.appendChild(s);
    v = document.createElement('div'); v.id = 'visor';
    v.innerHTML = '<div id="visorBar"><button id="visorVolver" type="button" aria-label="Volver a Estrategia"><span style="font-size:20px;line-height:1">‹</span> Estrategia</button><div id="visorTit"></div></div>' +
      '<iframe id="visorFr" title="App del cliente" allow="camera; microphone; geolocation; clipboard-read; clipboard-write; fullscreen; web-share" referrerpolicy="no-referrer-when-downgrade"></iframe>';
    document.body.appendChild(v);
    fr = document.getElementById('visorFr'); tit = document.getElementById('visorTit');
    document.getElementById('visorVolver').onclick = function () { if (history.state && history.state.visor) history.back(); else cerrar(); };
  }
  function abrir(url, nombre) {
    armar();
    tit.textContent = nombre || '';
    fr.src = url;
    v.classList.add('si'); abierto = true;
    try { history.pushState({ visor: 1 }, ''); } catch (x) {}
  }
  function cerrar() {
    if (!abierto) return;
    abierto = false; v.classList.remove('si');
    setTimeout(function () { if (!abierto) fr.src = 'about:blank'; }, 50);
    try { document.getElementById('app').focus(); } catch (x) {}
  }
  // Botón "atrás" del celular: cierra el visor y vuelve a Estrategia.
  window.addEventListener('popstate', function () { if (abierto) cerrar(); });
  window.addEventListener('message', function (e) {
    var d = e.data || {};
    if (d.estrategia !== 'abrirApp') return;
    try { if (!/\.googleusercontent\.com$/.test(new URL(e.origin).hostname)) return; } catch (x) { return; }
    if (typeof d.url !== 'string' || !URL_OK.test(d.url)) return;
    abrir(d.url, String(d.nombre || '').slice(0, 60));
  });
  window.estVisor = { abrir: abrir, cerrar: cerrar };
})();
