// شريط "ما في نت": بيطلع لما النت يفصل أو لما طلب للسيرفر يفشل، وبيختفي لحاله لما يرجع
(function () {
  var MSG = (document.currentScript && document.currentScript.getAttribute('data-msg')) || 'ما في نت 📶 عم نحاول نرجع نتصل';
  var bar = null, bad = false, since = 0;
  function paint() {
    if (!document.body) return setTimeout(paint, 200);
    if (!bar) {
      bar = document.createElement('div');
      bar.id = 'ylNetBar';
      bar.setAttribute('role', 'status');
      bar.style.cssText = 'position:fixed;left:0;right:0;bottom:0;z-index:2147483640;background:#3a3a3a;color:#fff;font:600 14px Cairo,sans-serif;' +
        'text-align:center;padding:9px 12px calc(9px + env(safe-area-inset-bottom));transform:translateY(110%);transition:transform .25s;direction:rtl;pointer-events:none';
      document.body.appendChild(bar);
    }
    bar.textContent = MSG;
    bar.style.transform = bad ? 'translateY(0)' : 'translateY(110%)';
  }
  window.ylNet = function (ok) {
    if (!ok && !bad) { bad = true; since = Date.now(); paint(); }
    else if (ok && bad) { bad = false; paint(); }
  };
  window.addEventListener('offline', function () { ylNet(false); });
  window.addEventListener('online', function () { ylNet(true); });
  if (navigator.onLine === false) ylNet(false);
})();
