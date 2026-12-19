// تسجيل الأخطاء: أي خطأ بيصير عند المستخدم بينبعت للسيرفر والأدمن بيشوفه بلوحة الإدارة
(function () {
  var APP = (document.currentScript && document.currentScript.getAttribute('data-app')) || 'passenger';
  var q = [], seen = {}, timer = null;
  var SKIP = /^Script error\.?$|ResizeObserver loop|importScripts|rtl-text|chrome-extension:|moz-extension:|safari-extension:|Non-Error promise rejection|AbortError|The user aborted|Load failed|Failed to fetch|NetworkError|Network request failed/i;
  function flush() {
    timer = null;
    if (!q.length) return;
    if (!window.sb || !navigator.onLine) { timer = setTimeout(flush, 30000); return; }
    var x = q.shift();
    window.sb.rpc('log_client_error', x).then(function () {}, function () {});
    if (q.length) timer = setTimeout(flush, 1500);
  }
  function log(msg, src, line, stack) {
    msg = String(msg || '').slice(0, 500);
    if (!msg || SKIP.test(msg) || SKIP.test(src || '')) return;
    if (seen[msg]) return; seen[msg] = 1;
    if (q.length >= 10) return;
    q.push({ p_app: APP, p_msg: msg, p_src: src ? String(src).replace(location.origin, '') : null, p_line: line || null,
      p_stack: stack ? String(stack).slice(0, 2000) : null, p_url: location.pathname + location.search, p_ua: navigator.userAgent });
    if (!timer) timer = setTimeout(flush, 2000);
  }
  window.addEventListener('error', function (e) {
    if (e.target && e.target !== window && (e.target.src || e.target.href)) return; // صورة أو ملف ما نزل (غالباً النت)
    log(e.message, e.filename, e.lineno, e.error && e.error.stack);
  }, true);
  window.addEventListener('unhandledrejection', function (e) {
    var r = e.reason || {};
    log(r.message || (typeof r === 'string' ? r : JSON.stringify(r).slice(0, 300)), null, null, r.stack);
  });
  window.logErr = function (m, extra) { log(m, extra || null, null, new Error(m).stack); };
})();
