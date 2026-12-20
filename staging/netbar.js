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
// عرض الوقت: أكتر من 60 دقيقة بينكتب بالساعات ("3 ساعات و28 دقيقة"، والقصير "3:28 س")
window.fmtMin = function (m, short) {
  m = Math.max(0, Math.round(+m || 0));
  function mins(n) { return n === 1 ? 'دقيقة' : n === 2 ? 'دقيقتين' : n <= 10 ? n + ' دقايق' : n + ' دقيقة'; }
  if (m < 60) return short ? m + ' د' : mins(m);
  var h = Math.floor(m / 60), r = m % 60;
  if (short) return h + ':' + String(r).padStart(2, '0') + ' س';
  var hs = h === 1 ? 'ساعة' : h === 2 ? 'ساعتين' : h <= 10 ? h + ' ساعات' : h + ' ساعة';
  return r ? hs + ' و' + mins(r) : hs;
};
// "في تحديث جديد": كل 10 دقايق منشوف إذا الصفحة على السيرفر صار فيها ملفات أحدث، ومنعرض زر تحديث
// (ما منعرضه وقت رحلة شغّالة)
(function () {
  // اسم الملف ← رقم نسخته
  function vers(t) { var o = {}; (String(t).match(/[\w.-]+\.(?:js|css|webp|png)\?v=[\w]+/g) || []).forEach(function (x) { var i = x.indexOf('?v='); o[x.slice(0, i)] = x.slice(i + 3); }); return o; }
  // في تحديث بس إذا ملف موجود بالصفحة الحالية صار إلو رقم أحدث على السيرفر
  // (الملفات اللي التطبيق بيضيفها لحاله بعد التحميل ما بتنحسب، كانت تطلّع الشريط كل مرة)
  function newer(srv, mine) { for (var k in srv) if (mine[k] != null && mine[k] !== srv[k]) return true; return false; }
  var mine = null, shown = false;
  function check() {
    if (shown || document.hidden || !navigator.onLine) return;
    try { if (Date.now() - (+sessionStorage.getItem('yl_upd_at') || 0) < 1800000) return; } catch (e) {} // ضغط تحديث من شوي
    if (mine == null) mine = vers(document.documentElement.outerHTML);
    fetch(location.pathname + '?u=' + Date.now(), { cache: 'no-store' }).then(function (r) { return r.ok ? r.text() : ''; }).then(function (t) {
      if (!t || !mine || !newer(vers(t), mine) || window.activeRide || window.capOnTrip) return;
      shown = true;
      var b = document.createElement('button');
      b.id = 'ylUpd'; b.type = 'button';
      b.textContent = 'في تحديث جديد للتطبيق · اضغط لتحدّث';
      b.style.cssText = 'position:fixed;top:calc(10px + env(safe-area-inset-top));left:50%;transform:translateX(-50%);z-index:2147483641;border:0;border-radius:999px;' +
        'padding:10px 18px;background:#12A150;color:#fff;font:800 14px Cairo,sans-serif;box-shadow:0 6px 18px rgba(0,0,0,.25);cursor:pointer;direction:rtl;white-space:nowrap';
      b.onclick = function () {
        // منجيب الصفحة الجديدة من السيرفر (مش من ذاكرة المتصفح) قبل ما نعيد التحميل
        b.disabled = true; b.textContent = 'عم نحدّث...';
        try { sessionStorage.setItem('yl_upd_at', Date.now()); } catch (e) {}
        fetch(location.pathname, { cache: 'reload' }).catch(function () {}).then(function () { location.reload(); });
      };
      document.body.appendChild(b);
    }).catch(function () {});
  }
  setTimeout(check, 60000);
  setInterval(check, 600000);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) setTimeout(check, 3000); });
})();
