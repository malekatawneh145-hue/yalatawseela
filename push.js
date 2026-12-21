// إشعارات خارجية: بتوصل والتطبيق مسكّر (نفس الملف بالتطبيقين). المتصفح: Web Push، والـ APK: Firebase
(function () {
  var APP = (document.currentScript && document.currentScript.getAttribute('data-app')) || 'passenger';
  // الـ APK القديم ما فيه إعدادات Firebase، ولو طلبنا منه رمز بيسكّر التطبيق. الجديد بيعرّف عن حاله بـ YallaPush
  var NAT = /YallaPush/.test(navigator.userAgent) && window.Capacitor && Capacitor.Plugins && Capacitor.Plugins.PushNotifications;
  var WEB = !NAT && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  var cur = null, natOn = false;
  function T(t) { return window.ylT ? ylT(t) : t; }
  function get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function duty() { return get('cap_online') !== '0'; }
  function un64(s) { var b = atob(s.replace(/-/g, '+').replace(/_/g, '/')), r = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) r[i] = b.charCodeAt(i); return r; }
  function same(a, b) { if (!a) return true; a = new Uint8Array(a); return a.length === b.length && a.every(function (x, i) { return x === b[i]; }); }
  async function logged() { return !!(window.sb && (await sb.auth.getSession()).data.session); }
  async function perm() {
    if (NAT) { var r = (await NAT.checkPermissions()).receive; return /^(granted|denied)$/.test(r) ? r : 'default'; }
    return WEB ? Notification.permission : 'none';
  }
  async function save(kind, ep, p, a) {
    cur = ep;
    var r = await sb.rpc('push_save', { p_app: APP, p_kind: kind, p_endpoint: ep, p_p256dh: p || null, p_auth: a || null, p_duty: duty() });
    if (r.error) throw r.error;
  }
  // بيسجّل الموبايل عند السيرفر (بس إذا مسموح). بيرجّع true إذا زبط
  async function sync() {
    try {
      if (!(await logged()) || (await perm()) !== 'granted') return false;
      if (NAT) {
        if (natOn) return true;
        natOn = true;
        NAT.addListener('registration', function (t) { save('fcm', t.value).catch(function () {}); });
        NAT.addListener('pushNotificationActionPerformed', function (e) { var u = e.notification && e.notification.data && e.notification.data.url; promo(u); });
        await NAT.createChannel({ id: 'yalla', name: 'يلا توصيله', importance: 5, vibration: true, visibility: 1 });
        await NAT.register();
        return true;
      }
      var c = await sb.from('app_config').select('value').eq('key', 'push_public_key').maybeSingle();
      if (!c.data || !c.data.value) return false;
      var key = un64(c.data.value), reg = await navigator.serviceWorker.ready, s = await reg.pushManager.getSubscription();
      if (s && !same(s.options && s.options.applicationServerKey, key)) { await s.unsubscribe(); s = null; }
      s = s || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
      var j = s.toJSON();
      await save('web', j.endpoint, j.keys.p256dh, j.keys.auth);
      return true;
    } catch (e) { natOn = false; return false; }
  }
  // بيطلب الإذن (لازم من كبسة) وبيسجّل
  window.ylAskNotify = async function () {
    try {
      if ((await perm()) === 'default') { if (NAT) await NAT.requestPermissions(); else await Notification.requestPermission(); }
      return await sync();
    } catch (e) { return false; }
  };
  // الكابتن حوّل متصل/غير متصل: غير المتصل ما بيوصله إشعار طلبات
  window.ylPushDuty = function (on) { if (window.sb) sb.rpc('push_duty', { p_on: on }).then(function () {}, function () {}); };
  // قبل الخروج: هالموبايل ما عاد يستلم إشعارات هالحساب (بمهلة، حتى ما يعلّق زر الخروج)
  window.ylPushOff = async function () {
    var w = (async function () {
      if (!cur && WEB) { var g = await navigator.serviceWorker.getRegistration(), s = g && await g.pushManager.getSubscription(); cur = s && s.endpoint; }
      if (cur) await sb.rpc('push_drop', { p_endpoint: cur });
    })().catch(function () {});
    await Promise.race([w, new Promise(function (k) { setTimeout(k, 3000); })]);
    cur = null;
  };
  // إشعار فيه كود خصم: منحطه لحاله
  function promo(u) {
    var m = /[?&]promo=([A-Za-z0-9_-]{3,30})/.exec(u || '');
    if (m && window.usePromoCode) { usePromoCode(m[1]); if (window.toast) toast('حدد وجهتك، والكود محطوط'); }
    return !!m;
  }
  if (WEB) navigator.serviceWorker.addEventListener('message', function (e) { if (e.data && e.data.push) promo(e.data.push); });
  window.addEventListener('load', async function () {
    if (!/[?&]promo=/.test(location.search)) return;
    var u = location.search;
    history.replaceState(history.state, '', location.pathname + location.hash);
    for (var i = 0; i < 20 && !(await logged()); i++) await new Promise(function (k) { setTimeout(k, 1000); });
    if (await logged()) promo(u);
  });
  // كرت صغير بيشرح ليش، قبل ما يطلع سؤال الموبايل. بيرجع بعد أسبوع إذا كبس "بعدين"
  function card() {
    if (document.getElementById('ylPushCard')) return;
    var w = document.createElement('div'); w.id = 'ylPushCard'; w.setAttribute('role', 'status');
    w.style.cssText = 'position:fixed;top:calc(70px + env(safe-area-inset-top));left:12px;right:12px;z-index:' + (APP === 'captain' ? 10000 : 9400) + ';max-width:480px;margin:0 auto;background:#fff;color:#1A2B21;border-radius:18px;padding:14px 16px;box-shadow:0 10px 30px rgba(0,0,0,.2);font-family:Cairo,sans-serif';
    function add(tag, t, css, p) { var e = document.createElement(tag); e.textContent = T(t); e.style.cssText = css; (p || w).appendChild(e); return e; }
    add('b', 'فعّل الإشعارات', 'display:block;font-size:16px');
    add('div', APP === 'captain' ? 'بيوصلك الطلب الجديد حتى لو الشاشة مطفية.' : 'بتعرف لما الكابتن يوصل، وبتوصلك الخصومات، حتى لو التطبيق مسكّر.', 'font-size:14px;color:#4A5A50;margin:2px 0 10px');
    var r = add('div', '', 'display:flex;gap:8px'), B = 'min-height:44px;border:0;border-radius:12px;font:800 15px Cairo,sans-serif;cursor:pointer;';
    add('button', 'فعّلها', B + 'flex:1;background:#0B5D2E;color:#fff', r).onclick = function () { w.remove(); set('yl_push_later', Date.now()); ylAskNotify(); };
    add('button', 'بعدين', B + 'padding:0 18px;background:#EAF0EC;color:#1A2B21', r).onclick = function () { set('yl_push_later', Date.now()); w.remove(); };
    document.body.appendChild(w);
  }
  var tries = 0;
  async function start() {
    if (await sync() || (await perm()) !== 'default' || Date.now() - (+get('yl_push_later') || 0) < 7 * 864e5) return;
    // ما منزعجه بنص رحلة أو فوق نافذة مفتوحة: منرجع نجرّب بعد شوي
    var busy = !(await logged()) || document.body.classList.contains('ride-on') || [].some.call(document.querySelectorAll('[role=dialog]'), function (d) { return d.getClientRects().length; });
    if (!busy) card(); else if (++tries < 40) setTimeout(start, 15000);
  }
  setTimeout(start, 6000);
  if (window.sb) sb.auth.onAuthStateChange(function (ev) { if (ev === 'SIGNED_IN') setTimeout(sync, 1000); });
})();
