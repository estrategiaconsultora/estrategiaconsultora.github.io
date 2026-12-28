// "Agenda de hoy" con los logos de los clientes (Torna 2026-12-28), en vez de los cuadraditos de color.
// El texto de un aviso no admite imágenes, así que la agenda se dibuja acá y va como la imagen grande del aviso.
// Los logos no están en este repositorio: se los pasa la App a push.js, que los guarda en este celular (caché 'estrategia-logos').
var LOGOS_CACHE = 'estrategia-logos', LOGOS_URL = '/__logos.json';
var AGENDA_LINEA = /^(\d{1,2}:\d{2})\s+(?:[^\p{L}\p{N}\s]+\s+)?(.+?)(?:\s+·\s+(.+))?$/u;

// Devuelve las visitas del aviso, o null si no es la agenda del día (ese lo muestra Firebase, como siempre).
function agendaLeer(titulo, cuerpo) {
  if (!/Agenda de hoy/i.test(titulo || '')) return null;
  var visitas = [], resto = [];
  String(cuerpo || '').split('\n').forEach(function (l) {
    var m = l.trim().match(AGENDA_LINEA);
    if (m) visitas.push({ hora: m[1], cliente: m[2], gente: m[3] || '' }); else if (l.trim()) resto.push(l.trim());
  });
  return visitas.length ? { visitas: visitas, resto: resto } : null;
}
function agendaTexto(a) {
  return a.visitas.map(function (v) { return v.hora + ' ' + v.cliente + (v.gente ? ' · ' + v.gente : ''); }).concat(a.resto).join('\n');
}
function logoNorm(s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/^reunion\s*-\s*/, '').replace(/\bcuatro puntas\b/, '4 puntas').replace(/\bjota be\b/, 'jotabe').trim(); }
function logoClave(cliente, logos) {
  var n = logoNorm(cliente);
  return Object.keys(logos).filter(function (k) { return n.indexOf(k) === 0; })[0] || '';
}
function logosGuardados() {
  return caches.open(LOGOS_CACHE).then(function (c) { return c.match(LOGOS_URL); }).then(function (r) { return r ? r.json() : {}; }).then(function (d) { return d.logos || {}; }).catch(function () { return {}; });
}
function imagenDe(src) { return fetch(src).then(function (r) { return r.blob(); }).then(createImageBitmap).catch(function () { return null; }); }
function recuadro(x, c, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
function cortar(c, t, ancho) {
  if (c.measureText(t).width <= ancho) return t;
  while (t && c.measureText(t + '…').width > ancho) t = t.slice(0, -1);
  return t.trim() + '…';
}
// 1350 px de ancho y no más alto que 2:1: es lo que Android muestra sin recortar.
function agendaImagen(visitas, logos) {
  var MAX = 14, hay = visitas.length, ver = hay > MAX ? visitas.slice(0, MAX - 1) : visitas;
  var n = ver.length + (hay > MAX ? 1 : 0), cols = n <= 4 ? 1 : 2, filas = Math.ceil(n / cols);
  var W = 1350, H = Math.min(675, Math.max(2, filas) * 169), M = 18, fh = (H - 2 * M) / filas, cw = (W - 2 * M) / cols;
  var lh = Math.min(cols === 1 ? 126 : 102, fh - 10), lw = lh * 1.5, chico = Math.min(cols === 1 ? 46 : 38, fh * 0.38);
  var cv = new OffscreenCanvas(W, H), c = cv.getContext('2d'), fuente = 'px Roboto, "Segoe UI", system-ui, sans-serif';
  c.fillStyle = '#FFFFFF'; c.fillRect(0, 0, W, H); c.textBaseline = 'alphabetic';
  var pedidos = {};
  ver.forEach(function (v) {
    v.clave = logoClave(v.cliente, logos) || (/oficina|home office|estrategia/i.test(v.cliente) ? 'propio' : '');
    if (v.clave && !pedidos[v.clave]) pedidos[v.clave] = imagenDe(v.clave === 'propio' ? 'icons/icon-192.png' : logos[v.clave]);
  });
  var claves = Object.keys(pedidos);
  return Promise.all(claves.map(function (k) { return pedidos[k]; })).then(function (imgs) {
    ver.forEach(function (v, i) {
      var x = M + Math.floor(i / filas) * cw, y = M + (i % filas) * fh, ly = y + (fh - lh) / 2, img = v.clave && imgs[claves.indexOf(v.clave)];
      c.save(); recuadro(x, c, ly, lw, lh, 14); c.clip();
      c.fillStyle = img ? '#FFFFFF' : '#ECECEE'; c.fillRect(x, ly, lw, lh);
      if (img) { var e = Math.min(lw / img.width, lh / img.height), w = img.width * e, h = img.height * e; c.drawImage(img, x + (lw - w) / 2, ly + (lh - h) / 2, w, h); }
      else { c.fillStyle = '#5B5B60'; c.textAlign = 'center'; c.font = '700 ' + lh * 0.42 + fuente; c.fillText(v.cliente.replace(/[^\p{L}\p{N}]/gu, '').slice(0, 2).toUpperCase(), x + lw / 2, ly + lh * 0.65); c.textAlign = 'left'; }
      c.restore();
      c.strokeStyle = '#DEDEE2'; c.lineWidth = 2; recuadro(x + 1, c, ly + 1, lw - 2, lh - 2, 13); c.stroke();
      // Con el logo al lado alcanza con la sucursal: "Supermax - Alberdi (Resistencia)" → "Supermax Alberdi"
      var nombre = v.cliente.replace(/\s*\([^)]*\)\s*$/, '').replace(/\s+-\s+/g, ' '), tx = x + lw + 20, ancho = cw - lw - 34, medio = y + fh / 2;
      c.fillStyle = '#17191B'; c.font = '700 ' + chico + fuente; c.fillText(cortar(c, nombre, ancho), tx, medio - chico * 0.16);
      c.fillStyle = '#C2410C'; c.fillText(v.hora, tx, medio + chico * 1.06);
      var hw = c.measureText(v.hora).width + 16;
      c.fillStyle = '#4A4A4F'; c.font = '400 ' + chico * 0.94 + fuente; c.fillText(cortar(c, v.gente, ancho - hw), tx + hw, medio + chico * 1.06);
    });
    if (hay > MAX) { c.fillStyle = '#4A4A4F'; c.font = '700 ' + chico + fuente; c.fillText('+ ' + (hay - ver.length) + ' visitas más', M + cw + 10, M + (filas - 0.4) * fh); }
    return cv.convertToBlob({ type: 'image/jpeg', quality: 0.92 });
  }).then(function (b) {
    return new Promise(function (ok, mal) { var r = new FileReader(); r.onload = function () { ok(r.result); }; r.onerror = mal; r.readAsDataURL(b); });
  });
}
function agendaMostrar(p, a) {
  var n = p.notification || {}, d = p.data || {};
  var op = { body: agendaTexto(a), icon: n.icon || 'icons/icon-192.png', badge: n.badge || 'icons/badge.png', tag: n.tag || 'estrategia', renotify: true, data: { link: (p.fcmOptions && p.fcmOptions.link) || d.link || './' } };
  return logosGuardados().then(function (l) { return agendaImagen(a.visitas, l); }).then(function (img) { op.image = img; }).catch(function () {})  // sin imagen sale igual, con el texto
    .then(function () { return self.registration.showNotification(n.title, op); })
    .then(function () { return clients.matchAll({ type: 'window', includeUncontrolled: true }); })
    .then(function (cs) { cs.forEach(function (w) { w.postMessage({ est: 'push-llego' }); }); });
}
// Va ANTES de Firebase: la agenda la muestra esto y el resto de los avisos sigue por Firebase.
self.addEventListener('push', function (e) {
  var p = null, a = null;
  try { p = e.data.json(); a = agendaLeer((p.notification || {}).title, (p.notification || {}).body); } catch (x) {}
  if (!a) return;
  e.stopImmediatePropagation();
  e.waitUntil(agendaMostrar(p, a));
});
