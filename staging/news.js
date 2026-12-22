// إعلانات الإدارة: بيطلع الإعلان الجديد مرة وحدة بكرت صغير فوق (نفس الملف بالتطبيقين)
(function () {
  var APP = (document.currentScript && document.currentScript.getAttribute('data-app')) || 'passenger';
  function seen() { try { return JSON.parse(localStorage.getItem('yl_news_seen') || '[]'); } catch (e) { return []; } }
  function mark(id) { var s = seen(); s.push(id); try { localStorage.setItem('yl_news_seen', JSON.stringify(s.slice(-50))); } catch (e) {} }
  function show(a) {
    var w = document.createElement('div');
    w.setAttribute('role', 'status');
    w.style.cssText = 'position:fixed;top:calc(70px + env(safe-area-inset-top));left:12px;right:12px;z-index:' + (APP === 'captain' ? 10000 : 9500) + ';max-width:480px;margin:0 auto;' +
      'background:#fff;color:#1A2B21;border-radius:18px;padding:14px 16px;box-shadow:0 10px 30px rgba(0,0,0,.2);direction:rtl;font-family:Cairo,sans-serif;border-right:5px solid #12A150';
    var t = document.createElement('b'); t.textContent = a.title; t.style.cssText = 'display:block;font-size:16px';
    w.appendChild(t);
    if (a.body) { var p = document.createElement('div'); p.textContent = a.body; p.style.cssText = 'font-size:14px;color:#4A5A50;white-space:pre-line;margin-top:2px'; w.appendChild(p); }
    var x = document.createElement('button'); x.type = 'button'; x.textContent = 'تمام';
    x.style.cssText = 'margin-top:8px;border:0;border-radius:10px;padding:6px 16px;background:#12A150;color:#fff;font:800 14px Cairo,sans-serif;cursor:pointer';
    x.onclick = function () { mark(a.id); w.remove(); };
    w.appendChild(x);
    document.body.appendChild(w);
  }
  async function run() {
    if (!window.sb) return;
    var s = await sb.auth.getSession();
    if (!s.data.session) return;
    var r = await sb.from('announcements').select('id,title,body,audience').in('audience', [APP, 'all']).order('at', { ascending: false }).limit(5);
    if (r.error || !r.data) return;
    var old = seen(), a = r.data.filter(function (x) { return old.indexOf(x.id) < 0; })[0];
    if (a) show(a);
  }
  setTimeout(run, 4000);
})();
