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
  p.innerHTML = '<div class="s"><div class="e" id="me"></div><button class="o" id="lo">تسجيل الخروج</button><button id="cl">إغلاق</button></div>';
  document.body.appendChild(b); document.body.appendChild(p);

  b.onclick = function () { p.style.display = 'block'; window.Back&&Back.push('menu', function () { p.style.display = 'none'; window.Back&&Back.pop('menu'); }); };
  p.querySelector('#cl').onclick = function () { p.style.display = 'none'; window.Back&&Back.pop('menu'); };
  p.onclick = function (e) { if (e.target === p) p.style.display = 'none'; window.Back&&Back.pop('menu'); };
  p.querySelector('#lo').onclick = async function () {
    await sb.auth.signOut();
    p.style.display = 'none'; window.Back&&Back.pop('menu');
    location.reload();
  };

  function show(session) {
    b.style.display = session ? 'block' : 'none';
    p.querySelector('#me').textContent = session ? session.user.email : '';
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
