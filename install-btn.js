// زر "نزّل التطبيق الآن / حدّث التطبيق الآن" بالقائمة الجانبية
// بيكتشف الجهاز ونوع المتصفح وبيعرض الخطوات المناسبة
(function () {
  function T(t) { return window.ylT ? ylT(t) : t; }
  // تحديد البيئة
  function isStandalone() {
    return window.matchMedia && window.matchMedia('(display-mode: standalone)').matches
      || window.navigator.standalone === true
      || !!window.androidBridge
      || !!(window.Capacitor && Capacitor.isNativePlatform && Capacitor.isNativePlatform());
  }
  function isIOS() {
    if (/iPhone|iPad|iPod/i.test(navigator.userAgent)) return true;
    // الآيباد الحديث: UA فيه "Macintosh" + لمس
    return /Macintosh/i.test(navigator.userAgent) && (navigator.maxTouchPoints || 0) > 1;
  }
  function isSafari() { return isIOS() && /Safari/.test(navigator.userAgent) && !/CriOS|FxiOS|EdgiOS/.test(navigator.userAgent); }
  function isInAppBrowser() {
    // واتساب/فيسبوك/انستقرام/تيليغرام على الآيفون غالباً بيظهرو كـWebView بدون "Safari" بالـUA
    return isIOS() && !isSafari() && !window.navigator.standalone;
  }
  function apkVersion() { return +(/YallaApp\/(\d+)/.exec(navigator.userAgent) || [])[1] || 0; }

  // التقاط beforeinstallprompt للأندرويد (كروم)
  var _bip = null;
  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); _bip = e; });

  async function fetchApk() {
    try { var r = await fetch('apk.json', { cache: 'no-store' }); return await r.json(); } catch (e) { return null; }
  }

  // بناء نافذة الحوار بدون الاعتماد على ylSheet
  function openDialog(title, html) {
    var ov = document.createElement('div');
    ov.setAttribute('role', 'dialog');
    ov.style.cssText = 'position:fixed;inset:0;background:#0009;z-index:100000;display:flex;align-items:flex-end;justify-content:center;font-family:Cairo,sans-serif;direction:rtl';
    var c = document.createElement('div');
    c.style.cssText = 'background:#fff;color:#1A2B21;width:100%;max-width:520px;border-radius:22px 22px 0 0;padding:16px 16px calc(20px + env(safe-area-inset-bottom));box-sizing:border-box;max-height:85vh;overflow:auto';
    c.innerHTML = '<div style="width:44px;height:5px;border-radius:9px;background:#ddd;margin:0 auto 10px"></div>'
      + '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">'
      + '<b style="font:800 18px Cairo,sans-serif"></b>'
      + '<button style="background:transparent;border:0;color:#888;font-size:22px;cursor:pointer">✕</button></div>'
      + '<div class="yl-ib-body"></div>';
    c.querySelector('b').textContent = T(title);
    c.querySelector('.yl-ib-body').innerHTML = html;
    c.querySelector('button').onclick = function () { ov.remove(); };
    ov.onclick = function (e) { if (e.target === ov) ov.remove(); };
    ov.appendChild(c); document.body.appendChild(ov);
    return c.querySelector('.yl-ib-body');
  }

  function escapeHTML(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;' }[c]; }); }

  // قصة الخطوات على الآيفون Safari
  function iosSafariSteps() {
    return '<p style="font:600 15px Cairo,sans-serif;line-height:1.7">'
      + T('لإضافة التطبيق للشاشة الرئيسية:') + '</p>'
      + '<ol style="font:600 15px Cairo,sans-serif;line-height:2;padding-inline-start:20px">'
      + '<li>' + T('اكبس زر المشاركة') + ' <b>⬆</b></li>'
      + '<li>' + T('اختر') + ' <b>' + T('إضافة إلى الشاشة الرئيسية') + '</b></li>'
      + '<li>' + T('اكبس') + ' <b>' + T('إضافة') + '</b></li>'
      + '</ol>'
      + '<p class="mut" style="color:#4A5A50;font:600 14px Cairo,sans-serif;margin-top:10px">' + T('التطبيق بيصير يظهر بأيقونة لحاله عالشاشة الرئيسية، نفس أي تطبيق تاني.') + '</p>';
  }

  // الآيفون من داخل واتساب/فيسبوك
  function iosInAppSteps() {
    var url = location.origin + location.pathname;
    var btnCss = 'display:block;width:100%;padding:12px;border:0;border-radius:12px;background:#0B5D2E;color:#fff;font:800 15px Cairo,sans-serif;text-align:center;text-decoration:none;cursor:pointer;margin-top:8px';
    return '<p style="font:600 15px Cairo,sans-serif;line-height:1.7">'
      + T('أنت فاتح هالصفحة جوّا تطبيق ثاني (واتساب/فيسبوك/…) وما بيسمح بإضافتها لشاشتك.') + '</p>'
      + '<p style="font:600 15px Cairo,sans-serif;line-height:1.7">'
      + T('افتح الرابط من Safari مباشرة، وبعدها اضغط زر المشاركة ← إضافة إلى الشاشة الرئيسية.') + '</p>'
      + '<button class="yl-ib-copy" style="' + btnCss + ';background:#1A2B21">' + T('نسخ الرابط') + '</button>'
      + '<a href="' + escapeHTML(url) + '" target="_blank" rel="noopener" style="' + btnCss + '">' + T('افتح بـ Safari') + '</a>'
      + '<div style="margin-top:14px;border-top:1px solid #eee;padding-top:10px">' + iosSafariSteps() + '</div>';
  }

  async function androidInstall() {
    if (_bip) {
      // تثبيت PWA مباشرة
      var choice = await _bip.prompt();
      _bip = null;
      return choice ? true : false;
    }
    // ما في prompt: نجيب رابط الـ APK
    var j = await fetchApk();
    if (j && j.url) { location.href = j.url; return true; }
    return false;
  }

  // أرقام ?v= من سكربتات/تصاميم الصفحة (نفس أسلوب netbar.js)
  function vers(t) { var o = {}; (String(t).match(/[\w.-]+\.(?:js|css|webp|png)\?v=[\w]+/g) || []).forEach(function (x) { var i = x.indexOf('?v='); o[x.slice(0, i)] = x.slice(i + 3); }); return o; }
  function isNewer(srv, mine) { for (var k in srv) if (mine[k] != null && mine[k] !== srv[k]) return true; return false; }
  async function fetchSiteHtml() {
    if (!navigator.onLine) return null;
    try {
      var r = await fetch(location.pathname + '?u=' + Date.now(), { cache: 'no-store' });
      if (!r.ok) return null;
      return await r.text();
    } catch (e) { return null; }
  }

  // حالة التحديث (نسخة مُثبّتة أصلاً)
  async function updateFlow() {
    // نتحقق من الإنترنت أول
    if (!navigator.onLine) {
      return openDialog('التحديث', '<p style="font:700 15px Cairo,sans-serif;line-height:1.7">⚠️ ' + T('ما في اتصال بالنت. تأكد من النت وجرّب كمان.') + '</p>');
    }

    // APK جديد؟
    var mineApk = apkVersion();
    var j = await fetchApk();
    if (mineApk && j && j.v > mineApk) {
      var body = openDialog('حدّث التطبيق الآن', '');
      body.innerHTML = '<p style="font:700 15px Cairo,sans-serif;line-height:1.7">'
        + T('في نسخة جديدة متوفرة. نزّلها وثبّتها فوق القديمة.') + '</p>'
        + '<a class="yl-ib-dl" href="' + escapeHTML(j.url) + '" style="display:block;background:#0B5D2E;color:#fff;padding:14px;text-align:center;border-radius:14px;font:800 16px Cairo,sans-serif;text-decoration:none;margin-top:10px">' + T('نزّل التحديث') + '</a>';
      return;
    }

    // فحص ملفات الموقع (?v= من index.html)
    var html = await fetchSiteHtml();
    if (!html) {
      return openDialog('التحديث', '<p style="font:700 15px Cairo,sans-serif;line-height:1.7">⚠️ ' + T('ما قدرنا نفحص التحديث هلأ. تأكد من النت وجرّب كمان.') + '</p>');
    }
    var mine = vers(document.documentElement.outerHTML);
    var srv = vers(html);
    if (!isNewer(srv, mine)) {
      return openDialog('التحديث', '<p style="font:700 15px Cairo,sans-serif;line-height:1.7">✅ ' + T('عندك آخر نسخة.') + '</p>');
    }

    // في نسخة جديدة
    var b2 = openDialog('حدّث التطبيق الآن', '');
    b2.innerHTML = '<p style="font:700 15px Cairo,sans-serif;line-height:1.7">'
      + T('في محتوى جديد. منحدّثه هلّق.') + '</p>'
      + '<button class="yl-ib-reload" style="display:block;width:100%;background:#0B5D2E;color:#fff;padding:14px;border:0;border-radius:14px;font:800 16px Cairo,sans-serif;cursor:pointer;margin-top:10px">' + T('حدّث الآن') + '</button>';
    b2.querySelector('.yl-ib-reload').onclick = async function () {
      this.disabled = true; this.textContent = T('عم يحدّث...');
      try {
        if ('serviceWorker' in navigator) {
          var regs = await navigator.serviceWorker.getRegistrations();
          await Promise.all(regs.map(function (r) { return r.unregister().catch(function () {}); }));
        }
        if (window.caches) { var names = await caches.keys(); await Promise.all(names.map(function (n) { return caches.delete(n); })); }
      } catch (e) {}
      location.reload();
    };
  }

  // حالة التنزيل (ما بعد ثبّت)
  async function installFlow() {
    if (isSafari()) { openDialog('نزّل التطبيق الآن', iosSafariSteps()); return; }
    if (isInAppBrowser()) {
      var b = openDialog('نزّل التطبيق الآن', iosInAppSteps());
      var btn = b.querySelector('.yl-ib-copy');
      if (btn) btn.onclick = function () {
        navigator.clipboard.writeText(location.origin + location.pathname);
        btn.textContent = T('تم النسخ ✅');
      };
      return;
    }
    // أندرويد (أو غيره): نحاول prompt وإلا رابط APK
    var ok = await androidInstall();
    if (!ok) openDialog('نزّل التطبيق الآن', '<p style="font:600 15px Cairo,sans-serif">' + T('ما قدرنا نجيب رابط التنزيل هلأ. تأكد من النت وجرّب.') + '</p>');
  }

  // النقطة الرئيسية
  window.ylInstallClick = async function () {
    // ممنوع التحديث برحلة فعّالة
    if (window.activeRide || window.capOnTrip || document.body.classList.contains('ride-on')) {
      return openDialog('التحديث', '<p style="font:700 15px Cairo,sans-serif;line-height:1.7">⚠️ ' + T('في رحلة شغّالة. خلّصها أول وبعدها حدّث.') + '</p>');
    }
    if (isStandalone()) return updateFlow();
    return installFlow();
  };

  window.ylInstallLabel = function () {
    return isStandalone() ? T('حدّث التطبيق الآن') : T('نزّل التطبيق الآن');
  };
})();
