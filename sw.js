// Service worker mínimo: guarda solo el envoltorio (esta página e íconos).
// La app en sí (Apps Script) se carga siempre en vivo desde internet, así los cambios se ven al instante.
var CACHE = 'estrategia-envoltorio-v24';
var ARCHIVOS = ['./', 'index.html', 'push.js', 'agenda-aviso.js', 'instalar.js?v=4', 'grabar.js?v=3', 'visor.js?v=2', 'actualizar.js?v=4', 'manifest.webmanifest', 'icons/logo-jiro.png', 'icons/logo-supermax.png', 'icons/isotipo-estrategia.png', 'icons/icon-192.png', 'icons/icon-512.png'];
self.addEventListener('install', function (e) { e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(ARCHIVOS); })); self.skipWaiting(); });
self.addEventListener('activate', function (e) { e.waitUntil(caches.keys().then(function (ks) { return Promise.all(ks.filter(function (k) { return k !== CACHE && k !== 'estrategia-logos'; }).map(function (k) { return caches.delete(k); })); })); self.clients.claim(); });
self.addEventListener('fetch', function (e) {
  if (new URL(e.request.url).origin !== location.origin) return;
  // Íconos y logos: primero lo guardado, así la animación de las apps de clientes sale al instante.
  if (/\/icons\//.test(e.request.url)) { e.respondWith(caches.match(e.request).then(function (g) { return g || fetch(e.request); })); return; }
  // Página y scripts del envoltorio (2026-12-23): sale al instante lo guardado y de fondo se baja la versión nueva para la próxima vez.
  // Un cambio del envoltorio se ve en la segunda apertura (o en la primera si se sube el número de CACHE y el celular ya lo tomó).
  var u = new URL(e.request.url), inicio = e.request.mode === 'navigate' && /^\/(index\.html)?$/.test(u.pathname);
  if (e.request.method === 'GET' && (inicio || /\.(js|webmanifest)$/.test(u.pathname))) {
    var k = inicio ? './' : e.request;  // sin ?ir= ni nada de la dirección: siempre la misma página
    var red = fetch(inicio ? './' : e.request, { cache: 'no-cache' }).then(function (r) { if (!r.ok) return r; var cp = r.clone(); return caches.open(CACHE).then(function (c) { return c.put(k, cp); }).then(function () { return r; }); });
    e.waitUntil(red.catch(function () {}));
    e.respondWith(caches.open(CACHE).then(function (c) { return c.match(k); }).then(function (g) { return g || red; }));
    return;
  }
  // Primero la red (para tomar cambios del envoltorio), y si no hay, lo guardado.
  // cache:'no-cache' = siempre pregunta al servidor si hay versión nueva (no usa la copia vieja del navegador).
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(function (r) { var cp = r.clone(); caches.open(CACHE).then(function (c) { c.put(e.request, cp); }); return r; }).catch(function () { return caches.match(e.request); }));
});

// Tocar un aviso (va ANTES de Firebase para que este sea el que manda): si la app está abierta la trae al frente y le dice a qué pantalla ir; si no, la abre ahí.
self.addEventListener('notificationclick', function (e) {
  var d = (e.notification && e.notification.data) || {};
  var fcm = d.FCM_MSG || {};
  var link = d.link || (fcm.fcmOptions && fcm.fcmOptions.link) || (fcm.data && fcm.data.link) || './';
  var ir = ''; try { ir = new URL(link, self.location.href).searchParams.get('ir') || ''; } catch (x) {}
  e.notification.close();
  e.stopImmediatePropagation();
  e.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (cs) {
    for (var i = 0; i < cs.length; i++) if (cs[i].url.indexOf(self.registration.scope) === 0) { cs[i].postMessage({ est: 'push-ir', ir: ir }); return cs[i].focus(); }
    return clients.openWindow(new URL(link, self.location.href).href);
  }));
});

// Agenda del día con los logos de los clientes (tiene que ir antes de Firebase).
try { importScripts('agenda-aviso.js'); } catch (x) {}

// Avisos al celular (Firebase Cloud Messaging). Si no carga, el resto sigue andando igual.
try {
  importScripts('https://www.gstatic.com/firebasejs/13.4.0/firebase-app-compat.js', 'https://www.gstatic.com/firebasejs/13.4.0/firebase-messaging-compat.js');
  firebase.initializeApp({ apiKey: 'AIzaSyAHYfAiNkyjy_0dcz3AzqavEKaiaGE5Z0I', authDomain: 'estrategia-ingreso.firebaseapp.com', projectId: 'estrategia-ingreso', storageBucket: 'estrategia-ingreso.firebasestorage.app', messagingSenderId: '942635693394', appId: '1:942635693394:web:6478540cf499c25b76768b' });
  firebase.messaging(); // con la app cerrada, Firebase muestra el aviso solo
} catch (x) {}
