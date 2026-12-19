(function () {
  var O = '#BD5F5F';
  var css = '#mb{position:fixed;top:12px;left:12px;z-index:9000;width:48px;height:48px;border-radius:14px;border:none;background:' + O + ';color:#fff;font-size:26px;cursor:pointer;display:none}'
    + '#mp{position:fixed;inset:0;z-index:9001;background:rgba(0,0,0,.4);display:none;direction:rtl;font-family:sans-serif}'
    + '#mp .s{position:absolute;top:0;right:0;bottom:0;width:75%;max-width:320px;background:#fff;padding:24px}'
    + '#mp .e{color:#666;font-size:14px;margin-bottom:20px;word-break:break-all}'
    + '#mp button{width:100%;padding:14px;margin-bottom:10px;border-radius:14px;font-size:17px;cursor:pointer;border:1px solid ' + O + ';background:#fff;color:' + O + '}'
    + '#mp button.o{background:' + O + ';color:#fff}';
  var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  var b = document.createElement('button'); b.id = 'mb'; b.textContent = '☰';
  var p = document.createElement('div'); p.id = 'mp';
  p.innerHTML = '<div class="s"><div class="hd"><div class="yl-av">👤</div><div><b id="mn">أهلاً 👋</b><div class="e" id="me"></div></div></div>'
    + '<button id="tr">🧾 رحلاتي</button>'
    + '<button id="sp">💬 الدعم عبر واتساب</button>'
    + '<button class="o" id="lo">تسجيل الخروج</button><button id="cl" style="display:none">إغلاق</button></div>';
  document.body.appendChild(b); document.body.appendChild(p);

  b.onclick = function () { p.style.display = 'block'; window.Back&&Back.push('menu', function () { p.style.display = 'none'; window.Back&&Back.pop('menu'); }); };
  p.querySelector('#cl').onclick = function () { p.style.display = 'none'; window.Back&&Back.pop('menu'); };
  p.onclick = function (e) { if (e.target === p) p.style.display = 'none'; window.Back&&Back.pop('menu'); };
  p.querySelector('#sp').onclick = function () { window.open('https://wa.me/962781972621', '_blank'); };

  // صفحة رحلاتي
  var tp = document.createElement('div');
  tp.style.cssText = 'position:fixed;inset:0;z-index:9002;background:#fff;display:none;flex-direction:column;direction:rtl;font-family:Cairo,sans-serif';
  tp.innerHTML = '<div style="display:flex;align-items:center;gap:12px;padding:max(14px,env(safe-area-inset-top)) 14px 12px;border-bottom:1px solid #eee"><span id="trb" style="font-size:24px;cursor:pointer">&#8594;</span><b style="font-size:18px">رحلاتي</b></div><div id="trl" style="flex:1;overflow:auto;padding:12px"></div>';
  document.body.appendChild(tp);
  function closeTrips() { tp.style.display = 'none'; window.Back && Back.pop('trips'); }
  tp.querySelector('#trb').onclick = closeTrips;
  p.querySelector('#tr').onclick = async function () {
    p.style.display = 'none'; window.Back && Back.pop('menu');
    tp.style.display = 'flex'; window.Back && Back.push('trips', function () { tp.style.display = 'none'; });
    var l = tp.querySelector('#trl'); l.textContent = 'جاري التحميل...';
    var r = await sb.rpc('my_customer_trips');
    l.innerHTML = '';
    if (r.error) { l.textContent = 'ما قدرنا نجيب الرحلات'; return; }
    var st = { pending: 'بانتظار كابتن', accepted: 'مقبول', coming: 'الكابتن جاي', arrived: 'الكابتن وصل', started: 'بالرحلة', finished: 'منتهية ✅', cancelled: 'ملغاة ❌' };
    (r.data || []).forEach(function (t) {
      var c = document.createElement('div');
      c.style.cssText = 'border:1px solid #eee;border-radius:14px;padding:12px;margin-bottom:10px;line-height:1.8';
      var top = document.createElement('div'); top.style.cssText = 'display:flex;justify-content:space-between;font-weight:700';
      var a = document.createElement('span'); a.textContent = t.dest_name || 'بدون وجهة';
      var b = document.createElement('span'); b.style.color = O; b.textContent = t.price == null ? '-' : Math.round(t.price) + ' ل.س';
      top.append(a, b);
      var m = document.createElement('div'); m.style.cssText = 'color:#666;font-size:14px';
      m.textContent = new Date(t.at).toLocaleString('ar-SY') + ' · ' + (st[t.status] || t.status) + (t.captain ? ' · الكابتن ' + t.captain : '');
      c.append(top, m); l.appendChild(c);
    });
    if (!l.children.length) l.textContent = 'ما عندك رحلات لسا';
  };

  p.querySelector('#lo').onclick = async function () {
    await sb.auth.signOut();
    p.style.display = 'none'; window.Back&&Back.pop('menu');
    location.reload();
  };

  function show(session) {
    b.style.display = session ? 'block' : 'none';
    p.querySelector('#me').textContent = session ? session.user.email : '';
    var md = session && session.user.user_metadata || {};
    p.querySelector('#mn').textContent = 'أهلاً ' + (md.first_name || (md.name || '').split(' ')[0] || '') + ' 👋';
  }
  sb.auth.getSession().then(function (r) { show(r.data.session); });
  sb.auth.onAuthStateChange(function (ev, session) { show(session); });
})();

(function () {
  var stack = [], skip = 0, byBack = false;
  window.Back = {
    push: function (name, close) {
      stack.push({ n: name, c: close });
      history.pushState({ b: 1 }, '');
    },
    pop: function (name) {
      if (byBack) return;
      for (var i = stack.length - 1; i >= 0; i--) {
        if (stack[i].n === name) { stack.splice(i, 1); skip++; history.back(); return; }
      }
    }
  };
  window.addEventListener('popstate', function () {
    if (skip > 0) { skip--; return; }
    var it = stack.pop();
    if (it) { byBack = true; try { it.c(); } finally { byBack = false; } }
  });
})();
