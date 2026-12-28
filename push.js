// Avisos al celular (Firebase Cloud Messaging) del envoltorio de Estrategia.
// La App (adentro del iframe) pide el estado o activa los avisos por postMessage
// ({est:'push-pedir'} / {est:'push-activar'}) y recibe {est:'push-estado', ...} con el token
// para guardarlo en la API. Todo lo de este archivo es público (no hay claves secretas).
(function () {
  var V = '13.4.0', SDK = 'https://www.gstatic.com/firebasejs/' + V + '/';
  var CFG = {
    apiKey: 'AIzaSyAHYfAiNkyjy_0dcz3AzqavEKaiaGE5Z0I',
    authDomain: 'estrategia-ingreso.firebaseapp.com',
    projectId: 'estrategia-ingreso',
    storageBucket: 'estrategia-ingreso.firebasestorage.app',
    messagingSenderId: '942635693394',
    appId: '1:942635693394:web:6478540cf499c25b76768b'
  };
  var VAPID = 'BIl1xMc4CH6I_ysF8tJwrUqbdDrDUNEzQqMzsk-UNgsMi5WzsGa64Lhkh2UWbMMFHm1uli5qGL2tuALjRSWYvy4';
  var soporta = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  var ios = /iPhone|iPad|iPod/.test(navigator.userAgent);
  var instalada = (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true || document.referrer.indexOf('android-app://') === 0;
  var sdk = null;

  function script(src) {
    return new Promise(function (ok, mal) { var s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = mal; document.head.appendChild(s); });
  }
  function mensajeria() {
    if (!sdk) sdk = script(SDK + 'firebase-app-compat.js').then(function () { return script(SDK + 'firebase-messaging-compat.js'); }).then(function () {
      if (!firebase.apps.length) firebase.initializeApp(CFG);
      var m = firebase.messaging();
      // Con la app abierta el aviso no aparece solo: lo mostramos igual.
      m.onMessage(function (p) {
        var n = (p && p.notification) || {}, d = (p && p.data) || {};
        navigator.serviceWorker.ready.then(function (reg) {
          reg.showNotification(n.title || 'Estrategia', { body: n.body || '', icon: 'icons/icon-192.png', badge: 'icons/badge.png', tag: 'estrategia', renotify: true, data: { link: (p.fcmOptions && p.fcmOptions.link) || d.link || './' } });
        });
        avisarApp({ est: 'push-llego', data: d });
      });
      return m;
    });
    return sdk;
  }
  function sacarToken() {
    return Promise.all([mensajeria(), navigator.serviceWorker.ready]).then(function (r) {
      return r[0].getToken({ vapidKey: VAPID, serviceWorkerRegistration: r[1] });
    });
  }
  function estado(extra) {
    var e = { est: 'push-estado', soporta: soporta, permiso: soporta ? Notification.permission : 'no', ios: ios, instalada: instalada, plataforma: (ios ? 'ios' : /Android/.test(navigator.userAgent) ? 'android' : 'pc') + (instalada ? '-app' : '-web') };
    for (var k in extra) e[k] = extra[k];
    return e;
  }
  var app = null, origenApp = null;
  function avisarApp(msg) { if (app) try { app.postMessage(msg, origenApp); } catch (x) {} }
  function responder(conPermiso) {
    if (!soporta) return Promise.resolve(estado({}));
    var p = conPermiso && Notification.permission === 'default' ? Notification.requestPermission() : Promise.resolve(Notification.permission);
    return p.then(function () {
      if (Notification.permission !== 'granted') return estado({});
      return sacarToken().then(function (t) { return estado({ token: t }); }, function (err) { return estado({ error: String(err && err.message || err) }); });
    });
  }
  window.addEventListener('message', function (e) {
    var d = e.data || {};
    if (typeof d.est !== 'string' || (d.est.indexOf('push-') !== 0 && d.est !== 'logos')) return;
    try { if (!/\.googleusercontent\.com$/.test(new URL(e.origin).hostname)) return; } catch (x) { return; }
    // Logos de los clientes para el aviso de la agenda (los usa agenda-aviso.js con la app cerrada).
    if (d.est === 'logos') { if (d.logos && window.caches) caches.open('estrategia-logos').then(function (c) { return c.put('/__logos.json', new Response(JSON.stringify({ logos: d.logos }), { headers: { 'Content-Type': 'application/json' } })); }).catch(function () {}); return; }
    app = e.source; origenApp = e.origin;
    if (d.est === 'push-pedir' || d.est === 'push-activar') responder(d.est === 'push-activar').then(avisarApp);
    if (d.est === 'push-probar' && soporta && Notification.permission === 'granted') navigator.serviceWorker.ready.then(function (reg) {
      reg.showNotification('Estrategia', { body: 'Así te van a llegar los avisos.', icon: 'icons/icon-192.png', badge: 'icons/badge.png', tag: 'estrategia', renotify: true });
    });
  });
  // Tocar un aviso con la app ya abierta: el service worker nos dice a qué pantalla ir.
  if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message', function (e) {
    var d = e.data || {}; if (d.est === 'push-ir' || d.est === 'push-llego') avisarApp(d);
  });
})();
