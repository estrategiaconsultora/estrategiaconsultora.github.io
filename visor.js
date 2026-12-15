// Visor de apps de clientes (App JIRO, App SuperMax): se abren ADENTRO de la app de Estrategia,
// a pantalla completa, con una barrita "← Estrategia" para volver. Así nunca se ve script.google.com.
// La App de Estrategia (en el iframe) manda:
//   {estrategia:'abriendoApp', nombre}   apenas se toca el botón: la animación sale al instante
//   {estrategia:'abrirApp', url, nombre} cuando ya tiene el pase firmado
//   {estrategia:'cancelarApp'}           si no pudo conseguir el pase
// La app del cliente (adentro del visor) puede mandar {estrategia:'appLista'} cuando ya dibujó su pantalla,
// y recibe {estrategia:'atras'} cuando se toca "atrás" en el celular (para cerrar el cartel que tenga abierto).
(function () {
  var URL_OK = /^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec(\?|$)/;
  var v = null, fr = null, tit = null, car = null, avi = null, abierto = false, descartada = false;
  var tCarga = 0, tAviso = 0, tArmar = 0;
  function armar() {
    if (v) return;
    var s = document.createElement('style');
    s.textContent = '#visor{position:fixed;inset:0;z-index:100;display:none;flex-direction:column;background:#FFFAF3}' +
      '#visor.si{display:flex}' +
      '#visorBar{flex:0 0 auto;display:flex;align-items:center;gap:6px;height:44px;padding:env(safe-area-inset-top) 8px 0 4px;box-sizing:content-box;background:#FFFAF3;border-bottom:1px solid #EFE6DA;font-family:Montserrat,system-ui,sans-serif}' +
      '#visorVolver{display:flex;align-items:center;gap:4px;border:0;background:none;color:#F05923;font:700 15px Montserrat,system-ui,sans-serif;padding:8px 10px;border-radius:8px;cursor:pointer}' +
      '#visorVolver:active{background:#FBE6DA}' +
      '#visorTit{flex:1;text-align:right;color:#4A5257;font-weight:600;font-size:14px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;padding-right:6px}' +
      '#visorCaja{flex:1 1 auto;position:relative;min-height:0}' +
      '#visorCaja iframe{position:absolute;inset:0;width:100%;height:100%;border:0;display:block;background:#fff}' +
      '#visorCarga{position:absolute;inset:0;z-index:2;display:flex;align-items:center;justify-content:center;background:#fff;transition:opacity .15s linear}' +
      '#visorCarga.jiro{background:#111}' +
      '#visorCarga.fuera{opacity:0;pointer-events:none}' +
      '#visorCarga .aro{position:relative;width:168px;height:168px;display:flex;align-items:center;justify-content:center}' +
      '#visorCarga .aro:before{content:"";position:absolute;inset:0;border-radius:50%;border:4px solid rgba(128,128,128,.25);border-top-color:#F05923;animation:visGira .8s linear infinite}' +
      '#visorCarga.jiro .aro:before{border-top-color:#C8283C}' +
      '#visorCarga img{max-width:112px;max-height:112px;animation:visLate .8s ease-in-out infinite alternate}' +
      '#visorCarga.jiro img{border-radius:50%}' +
      '#visorAviso{position:absolute;left:50%;bottom:28px;z-index:3;transform:translateX(-50%);background:#2B2F31;color:#fff;font:600 14px Montserrat,system-ui,sans-serif;padding:12px 18px;border-radius:24px;white-space:nowrap;opacity:0;pointer-events:none;transition:opacity .15s}' +
      '#visorAviso.si{opacity:1}' +
      '@keyframes visGira{to{transform:rotate(360deg)}}@keyframes visLate{from{transform:scale(.94)}to{transform:scale(1.06)}}';
    document.head.appendChild(s);
    v = document.createElement('div'); v.id = 'visor';
    v.innerHTML = '<div id="visorBar"><button id="visorVolver" type="button" aria-label="Volver a Estrategia"><span style="font-size:20px;line-height:1">‹</span> Estrategia</button><div id="visorTit"></div></div>' +
      '<div id="visorCaja"><div id="visorCarga"><div class="aro"><img alt=""></div></div><div id="visorAviso" role="status"></div></div>';
    document.body.appendChild(v);
    tit = document.getElementById('visorTit'); car = document.getElementById('visorCarga'); avi = document.getElementById('visorAviso');
    document.getElementById('visorVolver').onclick = salir;
  }
  function avisar(t) { clearTimeout(tAviso); avi.textContent = t; avi.classList.add('si'); tAviso = setTimeout(function () { avi.classList.remove('si'); }, 2500); }
  function nivel() { return (history.state && history.state.visor) || 0; }
  // Muestra el visor con la animación. No espera nada de la red: los logos ya están guardados en el celular.
  function mostrar(nombre) {
    armar();
    tit.textContent = nombre || '';
    var jiro = /jiro/i.test(nombre), sm = /super\s*max/i.test(nombre);
    car.className = jiro ? 'jiro' : '';
    car.querySelector('img').src = 'icons/' + (jiro ? 'logo-jiro.png' : sm ? 'logo-supermax.png' : 'isotipo-estrategia.png');
    avi.classList.remove('si');
    clearTimeout(tCarga);
    tCarga = setTimeout(function () { if (abierto && !fr) { salir(); } }, 30000); // nunca llegó el pase
    if (abierto) return;
    v.classList.add('si'); abierto = true;
    // Dos escalones: el primer "atrás" queda adentro de la app del cliente, el segundo vuelve a Estrategia.
    try { history.pushState({ visor: 1 }, ''); history.pushState({ visor: 2 }, ''); } catch (x) {}
  }
  function lista() { clearTimeout(tCarga); if (car) car.classList.add('fuera'); }
  function sacarMarco() { if (fr) { fr.remove(); fr = null; } }
  function abrir(url, nombre) {
    mostrar(nombre);
    // Marco nuevo cada vez: si se reutiliza, cada apertura suma un paso al historial y "atrás" lo deja en blanco.
    sacarMarco();
    var m = fr = document.createElement('iframe');
    m.id = 'visorFr'; m.title = 'App del cliente';
    m.allow = 'camera; microphone; geolocation; clipboard-read; clipboard-write; fullscreen; web-share';
    m.referrerPolicy = 'no-referrer-when-downgrade';
    clearTimeout(tCarga); tCarga = setTimeout(lista, 15000);
    // Si la app no avisa 'appLista', la animación se va poco después de que carga.
    m.addEventListener('load', function () { if (m === fr) { clearTimeout(tCarga); tCarga = setTimeout(lista, 900); } });
    m.src = url;
    document.getElementById('visorCaja').insertBefore(m, car);
  }
  function cerrar() {
    if (!abierto) return;
    abierto = false; v.classList.remove('si');
    clearTimeout(tCarga); clearTimeout(tArmar);
    sacarMarco();
    try { document.getElementById('app').focus(); } catch (x) {}
  }
  // Botón "‹ Estrategia": sale de una.
  function salir() { var n = nivel(); if (!fr) descartada = true; cerrar(); if (n) history.go(-n); }
  // Le avisa a la app del cliente (está dos marcos más adentro, en googleusercontent.com).
  function mandarAdentro(w, msg, prof) {
    try { w.postMessage(msg, '*'); } catch (x) {}
    if (prof < 3) try { for (var i = 0; i < w.length; i++) mandarAdentro(w[i], msg, prof + 1); } catch (x) {}
  }
  function esDelVisor(w) {
    try { for (var i = 0; w && i < 5; i++) { if (fr && w === fr.contentWindow) return true; if (w === w.parent) return false; w = w.parent; } } catch (x) {}
    return false;
  }
  // Botón "atrás" del celular.
  window.addEventListener('popstate', function () {
    if (!abierto) return;
    if (nivel() === 1 && fr) {
      mandarAdentro(fr.contentWindow, { estrategia: 'atras' }, 0);
      avisar('Tocá atrás otra vez para salir');
      clearTimeout(tArmar);
      tArmar = setTimeout(function () { if (abierto && nivel() === 1) try { history.pushState({ visor: 2 }, ''); } catch (x) {} }, 2500);
    } else if (nivel() < 2) { var n = nivel(); if (!fr) descartada = true; cerrar(); if (n) history.go(-n); }
  });
  window.addEventListener('message', function (e) {
    var d = e.data || {};
    if (['abriendoApp', 'abrirApp', 'cancelarApp', 'appLista'].indexOf(d.estrategia) < 0) return;
    try { if (!/\.googleusercontent\.com$/.test(new URL(e.origin).hostname)) return; } catch (x) { return; }
    if (d.estrategia === 'appLista') { if (abierto && esDelVisor(e.source)) lista(); return; }
    if (esDelVisor(e.source)) return; // abrir y cancelar los manda solo la App de Estrategia
    if (d.estrategia === 'cancelarApp') { if (abierto && !fr) salir(); return; }
    if (d.estrategia === 'abriendoApp') { descartada = false; sacarMarco(); mostrar(String(d.nombre || '').slice(0, 60)); return; }
    if (descartada) { descartada = false; return; } // volvió atrás antes de que llegara el pase
    if (typeof d.url !== 'string' || !URL_OK.test(d.url)) return;
    abrir(d.url, String(d.nombre || '').slice(0, 60));
  });
  window.estVisor = { abrir: abrir, cerrar: cerrar };
})();
