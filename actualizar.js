// Aviso "Hay una versión nueva de la app" (solo en la app de Android de Play).
// La app de Play abre esta página con ?apk=N (N = versión del paquete; la 1 no lo manda).
// Si el paquete instalado es más viejo que APK_ULTIMA, después de entrar aparece una franja fina arriba
// (mismo estilo que "Instalar") con el botón Actualizar, que abre la ficha de Play. ✕ la oculta por 1 día.
// Al subir un paquete nuevo a Play: subir APK_ULTIMA y el ?apk= del paquete al mismo número.
(function () {
  var APK_ULTIMA = 1; // en 1 = franja apagada. Volver a 4 recién cuando la 1.0.3 esté lanzada en Play y se pueda actualizar
  var PLAY = 'https://play.google.com/store/apps/details?id=com.estrategiaconsultora.app';
  var CERRADO = 'est-actualizar-cerrado';
  var ls = function (k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (x) {} };
  var q = window.EST_APK; // lo guarda index.html antes de limpiar la URL
  var android = document.referrer.indexOf('android-app://com.estrategiaconsultora.app') === 0;
  if (q) ls('est-apk', q);
  if (android && !q && !ls('est-apk')) ls('est-apk', '1');
  var apk = parseInt(ls('est-apk') || '0', 10);
  if (!apk || apk >= APK_ULTIMA) return;

  var css = document.createElement('style');
  css.textContent =
    '#actBtn{position:fixed;left:0;right:0;top:0;height:46px;z-index:51;display:none;align-items:center;gap:10px;padding:0 8px 0 12px;box-sizing:border-box;' +
    'background:#FFFAF3;border-bottom:1px solid #E9E2DB;font:500 13px Montserrat,system-ui,sans-serif;color:#2A2E31}' +
    '#actBtn img{width:26px;height:26px;flex:none}#actBtn .t{flex:1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#actBtn .t b{font-weight:700}' +
    '#actBtn .si{flex:none;font:700 12px Montserrat,system-ui,sans-serif;color:#fff;background:#F05923;border:0;border-radius:16px;padding:7px 14px}' +
    '#actBtn .no{flex:none;font:400 18px/1 system-ui,sans-serif;color:#7C868B;background:none;border:0;padding:6px 8px}' +
    'body.act-on #app{top:46px;height:calc(100% - 46px)}';
  document.head.appendChild(css);
  var b = document.createElement('div');
  b.id = 'actBtn';
  b.innerHTML = '<img src="icons/icon-192.png" alt=""><span class="t"><b>Versión nueva</b> de la app</span>' +
    '<button class="si">Actualizar</button><button class="no" aria-label="Ahora no">✕</button>';
  document.body.appendChild(b);
  function mostrar() {
    try { if (sessionStorage.getItem('est-act-yendo')) return; } catch (x) {}
    var c = parseInt(ls(CERRADO) || '0', 10);
    if (c && Date.now() - c < 864e5) return;
    b.style.display = 'flex'; document.body.classList.add('act-on');
  }
  function ocultar() { b.style.display = 'none'; document.body.classList.remove('act-on'); }
  // Al tocar Actualizar la franja se va y no vuelve en esta sesión: después de actualizar en Play,
  // al volver a la app no tiene que seguir apareciendo. Si no actualizó, vuelve a salir la próxima vez que abra la app.
  b.querySelector('.si').onclick = function () { try { sessionStorage.setItem('est-act-yendo', '1'); } catch (x) {} ocultar(); location.href = PLAY; };
  b.querySelector('.no').onclick = function () { ls(CERRADO, String(Date.now())); ocultar(); };
  // Solo después de entrar (nunca en la pantalla de ingreso): la App avisa {est:'ingreso'}.
  window.addEventListener('message', function (e) {
    try { if (!/\.googleusercontent\.com$/.test(new URL(e.origin).hostname)) return; } catch (x) { return; }
    if ((e.data || {}).est === 'ingreso') setTimeout(mostrar, 1500);
  });
})();
