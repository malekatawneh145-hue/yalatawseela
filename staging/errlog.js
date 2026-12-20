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
  // مترجم أخطاء واحد: المستخدم بيشوف رسالة عربية مفهومة، والنص التقني بينسجّل عندنا
  window.ylErr = function (e, fallback) {
    var m = String((e && (e.message || e.error_description || e)) || '');
    var R = [[/fetch|network|timeout|load failed|offline|abort/i, 'النت ضعيف أو مقطوع، جرّب كمان مرة'],
      [/rate limit|too many/i, 'محاولات كتير، استنى شوي وجرّب'],
      [/jwt|session|not authenticated|auth/i, 'انتهت جلستك، اطلع وادخل من جديد'],
      [/permission|denied|not allowed|row-level/i, 'ما عندك صلاحية لهالشي'],
      [/payload too large|too large|size/i, 'الملف كبير كتير، جرّب صورة أصغر']];
    for (var i = 0; i < R.length; i++) if (R[i][0].test(m)) { log('ylErr: ' + m, null, null, null); return R[i][1]; }
    if (m) log('ylErr: ' + m, null, null, null);
    return fallback || 'صار خطأ، جرّب كمان مرة';
  };
  window.logErr = function (m, extra) { log(m, extra || null, null, new Error(m).stack); };
})();
