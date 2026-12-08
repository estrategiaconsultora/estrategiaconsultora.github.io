// Botón "Descargar app" del envoltorio de Estrategia.
// - Android / compu (Chrome, Edge): usa el aviso de instalación del navegador.
// - iPhone / iPad: Safari no tiene ese aviso, así que muestra los pasos (Compartir → Agregar a inicio).
// - Si la app ya está instalada (o abierta desde Play Store) no se muestra nada.
// - Cuando la app esté en Play Store, poner el link en PLAY_URL y en Android lleva directo a Play.
// La App (adentro del iframe) también puede abrirlo con postMessage({est:'instalar'}, '*').
(function () {
  var PLAY_URL = ''; // ej. 'https://play.google.com/store/apps/details?id=com.estrategiaconsultora.app'
  var ua = navigator.userAgent;
  var ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && 'ontouchend' in document);
  var android = /Android/.test(ua);
  var instalada = (window.matchMedia && matchMedia('(display-mode: standalone)').matches) ||
    navigator.standalone === true || document.referrer.indexOf('android-app://') === 0;
  if (instalada) return;

  var aviso = null; // evento beforeinstallprompt guardado
  var CERRADO = 'est-instalar-cerrado';

  var css = document.createElement('style');
  css.textContent =
    '#instBtn{position:fixed;right:14px;bottom:calc(140px + env(safe-area-inset-bottom));z-index:50;display:none;align-items:center;gap:8px;' +
    'font:700 13px Montserrat,system-ui,sans-serif;color:#fff;background:linear-gradient(100deg,#F05923,#F2802B,#ECA022);border:0;border-radius:24px;' +
    'padding:10px 14px 10px 16px;box-shadow:0 4px 14px rgba(240,89,35,.35)}' +
    '#instBtn .x{display:inline-block;margin-left:4px;padding:0 2px 0 8px;border-left:1px solid rgba(255,255,255,.5);font-weight:500;opacity:.9}' +
    '#instHoja{position:fixed;inset:0;z-index:60;display:none;background:rgba(42,46,49,.45);align-items:flex-end;justify-content:center}' +
    '#instHoja .h{background:#fff;border-radius:16px 16px 0 0;width:100%;max-width:480px;padding:22px 22px calc(22px + env(safe-area-inset-bottom));' +
    'font:500 14px/1.5 Montserrat,system-ui,sans-serif;color:#2A2E31;box-sizing:border-box}' +
    '#instHoja h3{margin:0 0 10px;font:400 24px "Bebas Neue",sans-serif;letter-spacing:.05em;color:#F05923}' +
    '#instHoja ol{margin:0 0 16px;padding-left:20px}#instHoja li{margin:6px 0}' +
    '#instHoja .ico{display:inline-block;border:1.5px solid #7C868B;border-radius:4px;padding:0 5px;font-size:12px;line-height:18px;color:#2A2E31}' +
    '#instHoja button{width:100%;font:700 14px Montserrat,system-ui,sans-serif;color:#fff;background:#F05923;border:0;border-radius:8px;padding:11px}';
  document.head.appendChild(css);

  var btn = document.createElement('button');
  btn.id = 'instBtn';
  btn.innerHTML = '⬇ Descargar app<span class="x" aria-label="Ocultar">✕</span>';
  document.body.appendChild(btn);

  var hoja = document.createElement('div');
  hoja.id = 'instHoja';
  hoja.innerHTML = '<div class="h"><h3>Instalar Estrategia</h3><ol id="instPasos"></ol><button>Entendido</button></div>';
  document.body.appendChild(hoja);
  hoja.addEventListener('click', function (e) { if (e.target === hoja || e.target.tagName === 'BUTTON') hoja.style.display = 'none'; });

  function pasos() {
    if (ios) return [
      'Abrí esta página en <b>Safari</b>.',
      'Tocá el botón <b>Compartir</b> <span class="ico">⬆</span> (abajo en el iPhone, arriba en el iPad).',
      'Elegí <b>"Agregar a inicio"</b> y tocá <b>Agregar</b>.',
      'Abrí Estrategia desde el ícono naranja: se ve como app, sin barra.'
    ];
    if (android) return [
      'Tocá los tres puntitos <span class="ico">⋮</span> de Chrome.',
      'Elegí <b>"Instalar app"</b> o <b>"Agregar a pantalla principal"</b>.',
      'Abrí Estrategia desde el ícono naranja.'
    ];
    return [
      'En Chrome o Edge, tocá el ícono de instalar a la derecha de la barra de dirección.',
      'Si no está: menú <span class="ico">⋮</span> → "Transmitir, guardar y compartir" → <b>"Instalar página como app"</b>.'
    ];
  }

  function instalar() {
    if (android && PLAY_URL) { location.href = PLAY_URL; return; }
    if (aviso) {
      aviso.prompt();
      aviso.userChoice.then(function (r) { if (r && r.outcome === 'accepted') btn.style.display = 'none'; aviso = null; });
      return;
    }
    document.getElementById('instPasos').innerHTML = '<li>' + pasos().join('</li><li>') + '</li>';
    hoja.style.display = 'flex';
  }

  function mostrar() {
    var t = +localStorage.getItem(CERRADO) || 0;
    if (Date.now() - t < 7 * 864e5) return; // si lo cerraron, vuelve a aparecer en 7 días
    btn.style.display = 'inline-flex';
  }

  btn.addEventListener('click', function (e) {
    if (e.target.className === 'x') { btn.style.display = 'none'; try { localStorage.setItem(CERRADO, Date.now()); } catch (x) {} return; }
    instalar();
  });

  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); aviso = e; mostrar(); });
  window.addEventListener('appinstalled', function () { btn.style.display = 'none'; hoja.style.display = 'none'; });
  window.addEventListener('message', function (e) {
    try { if (!/\.googleusercontent\.com$/.test(new URL(e.origin).hostname)) return; } catch (x) { return; }
    if ((e.data || {}).est === 'instalar') instalar();
  });

  // En celulares se muestra siempre (iPhone no tiene aviso automático); en la compu, solo si el navegador permite instalar.
  if (ios || android) setTimeout(mostrar, 2500);
})();
