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

  b.onclick = function () { p.style.display = 'block'; };
  p.querySelector('#cl').onclick = function () { p.style.display = 'none'; };
  p.onclick = function (e) { if (e.target === p) p.style.display = 'none'; };
  p.querySelector('#lo').onclick = async function () {
    await sb.auth.signOut();
    p.style.display = 'none';
    location.reload();
  };

  function show(session) {
    b.style.display = session ? 'block' : 'none';
    p.querySelector('#me').textContent = session ? session.user.email : '';
  }
  sb.auth.getSession().then(function (r) { show(r.data.session); });
  sb.auth.onAuthStateChange(function (ev, session) { show(session); });
})();
