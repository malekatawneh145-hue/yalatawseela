// حماية من الروبوتات بشاشات الدخول والتسجيل (Cloudflare Turnstile، مجاني)
// مسكّرة لحد ما ينحط مفتاح الموقع (site key) هون، ومعه بينضاف challenges.cloudflare.com للـ CSP بالصفحات.
// المفتاح السري (secret) بينحط بـ Supabase بس (Authentication > Attack Protection)، أبداً مش هون.
(function () {
  var SITE_KEY = ''; // مثال: '0x4AAAAAAA...' (بيعطيه Cloudflare، مش سري)
  var loading = null, widget = null, box = null;
  function load() {
    if (window.turnstile) return Promise.resolve();
    if (loading) return loading;
    loading = new Promise(function (ok, no) {
      var s = document.createElement('script');
      s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
      s.onload = ok; s.onerror = no; document.head.appendChild(s);
    });
    return loading;
  }
  // بيرجّع رمز التحقق (أو undefined إذا الحماية مسكّرة) ليتبعت مع الدخول/التسجيل/نسيت كلمة السر
  window.ylCaptcha = async function () {
    if (!SITE_KEY) return undefined;
    try {
      await load();
      if (!box || !box.isConnected) {
        box = document.createElement('div'); box.style.cssText = 'display:flex;justify-content:center;margin:10px 0';
        var anchor = document.querySelector('.w button.p, #go, #okc');
        (anchor && anchor.parentNode ? anchor.parentNode : document.body).insertBefore(box, anchor || null);
        widget = null;
      }
      if (widget == null) widget = window.turnstile.render(box, { sitekey: SITE_KEY, language: 'ar', appearance: 'interaction-only' });
      else window.turnstile.reset(widget);
      for (var i = 0; i < 60; i++) { // لحد 30 ثانية
        var t = window.turnstile.getResponse(widget);
        if (t) return t;
        await new Promise(function (r) { setTimeout(r, 500); });
      }
    } catch (e) { if (window.logErr) logErr('captcha: ' + (e && e.message || e)); }
    return undefined;
  };
})();
