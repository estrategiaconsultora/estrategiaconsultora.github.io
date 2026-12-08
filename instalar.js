// Cartel "Descargá la app" del envoltorio de Estrategia.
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
    '#instBtn{position:fixed;left:12px;right:12px;bottom:calc(150px + env(safe-area-inset-bottom));z-index:50;display:none;max-width:440px;margin:0 auto;' +
    'background:#fff;border-radius:14px;box-shadow:0 8px 28px rgba(42,46,49,.22);border-top:4px solid #F05923;padding:14px 14px 12px;box-sizing:border-box;' +
    'font:500 13px/1.45 Montserrat,system-ui,sans-serif;color:#2A2E31;animation:instSube .35s ease both}' +
    '@keyframes instSube{from{opacity:0;transform:translateY(16px)}to{opacity:1;transform:none}}' +
    '#instBtn .f{display:flex;gap:12px;align-items:center}#instBtn img{width:44px;height:44px;border-radius:10px;flex:none}' +
    '#instBtn b{display:block;font-size:14px}#instBtn .bs{display:flex;gap:8px;margin-top:12px}' +
    '#instBtn .bs button{flex:1;font:700 13px Montserrat,system-ui,sans-serif;border:0;border-radius:8px;padding:10px}' +
    '#instBtn .si{color:#fff;background:linear-gradient(100deg,#F05923,#F2802B,#ECA022)}#instBtn .no{color:#7C868B;background:#F3EEE9}' +
    '#instHoja{position:fixed;inset:0;z-index:60;display:none;background:rgba(42,46,49,.45);align-items:flex-end;justify-content:center}' +
    '#instHoja .h{background:#fff;border-radius:16px 16px 0 0;width:100%;max-width:480px;padding:22px 22px calc(22px + env(safe-area-inset-bottom));' +
    'font:500 14px/1.5 Montserrat,system-ui,sans-serif;color:#2A2E31;box-sizing:border-box}' +
    '#instHoja h3{margin:0 0 10px;font:400 24px "Bebas Neue",sans-serif;letter-spacing:.05em;color:#F05923}' +
    '#instHoja ol{margin:0 0 16px;padding-left:20px}#instHoja li{margin:6px 0}' +
    '#instHoja .ico{display:inline-block;border:1.5px solid #7C868B;border-radius:4px;padding:0 5px;font-size:12px;line-height:18px;color:#2A2E31}' +
    '#instHoja button{width:100%;font:700 14px Montserrat,system-ui,sans-serif;color:#fff;background:#F05923;border:0;border-radius:8px;padding:11px}';
  document.head.appendChild(css);

  var btn = document.createElement('div');
  btn.id = 'instBtn';
  btn.setAttribute('role', 'dialog');
  btn.innerHTML = '<div class="f"><img src="icons/icon-192.png" alt=""><div><b>Descargá la app de Estrategia</b>' +
    'Abrila desde un ícono en tu ' + (ios || android ? 'celular' : 'compu') + ', a pantalla completa y sin barra de dirección.</div></div>' +
    '<div class="bs"><button class="no">Ahora no</button><button class="si">Descargar app</button></div>';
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
    if (Date.now() - t < 3 * 864e5) return; // con "Ahora no" vuelve a aparecer en 3 días
    if (btn.style.display === 'block') return;
    btn.style.display = 'block';
  }

  btn.addEventListener('click', function (e) {
    var c = e.target.className;
    if (c === 'no') { btn.style.display = 'none'; try { localStorage.setItem(CERRADO, Date.now()); } catch (x) {} return; }
    if (c === 'si') { btn.style.display = 'none'; instalar(); }
  });

  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); aviso = e; if (!ios && !android) setTimeout(mostrar, ESPERA); });
  window.addEventListener('appinstalled', function () { btn.style.display = 'none'; hoja.style.display = 'none'; });
  window.addEventListener('message', function (e) {
    try { if (!/\.googleusercontent\.com$/.test(new URL(e.origin).hostname)) return; } catch (x) { return; }
    var d = e.data || {};
    if (d.est === 'instalar') instalar();
    if (d.est === 'ingreso') setTimeout(mostrar, 800); // la App avisa que el usuario entró
  });

  // Cartel al entrar: en celulares siempre (iPhone no tiene aviso automático); en la compu, solo si el navegador permite instalar.
  // Lo ideal es que la App avise {est:'ingreso'} al llegar a la pantalla principal; si no avisa, sale igual a los 25 s.
  var ESPERA = 25000;
  if (ios || android) setTimeout(mostrar, ESPERA);
})();
