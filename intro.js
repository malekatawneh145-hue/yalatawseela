// شاشات شرح أول مرة (3 صفحات) — نفس الملف بالتطبيقين، بتطلع مرة وحدة بس
(function () {
  var APP = (document.currentScript && document.currentScript.getAttribute('data-app')) || 'passenger';
  var KEY = 'yl_intro_' + APP;
  try { if (localStorage.getItem(KEY)) return; } catch (e) { return; }
  var S = APP === 'captain' ? [
    ['كون متصل وبتوصلك الطلبات', 'كبسة "متصل" فوق، وبيرنّ الموبايل لما يجي طلب قريب منك.'],
    ['اسحب الزر لتقبل', 'بتشوف المكان والسعر وملاحظة الزبون، واسحب لتقبل، ولتقول وصلت، ولتبلّش الرحلة.'],
    ['العداد بيحسب عنك', 'وقت الرحلة بتشوف الأجرة لهلأ، وآخر الرحلة المبلغ المطلوب من الزبون.']
  ] : [
    ['قلّنا لوين رايح', 'حدد وجهتك وبتشوف السعر التقريبي قبل ما تطلب.'],
    ['الكابتن جاي لعندك', 'بتشوف اسمه وسيارته ونمرتها، وبتتابعه على الخريطة، وبتحكيه من التطبيق.'],
    ['الدفع كاش', 'بتدفع كاش للكابتن مباشرة آخر الرحلة، بدون بطاقات ولا تعقيد.']
  ];
  var IC = APP === 'captain' ? ['<circle cx="12" cy="12" r="9"/><path d="M8 12l3 3 5-6"/>', '<path d="M4 12h13M13 7l5 5-5 5"/>', '<rect x="3" y="6" width="18" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/>']
    : ['<path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>', '<path d="M5 17h14M3 13l2-6h14l2 6v4H3z"/><circle cx="7.5" cy="17" r="1.5"/><circle cx="16.5" cy="17" r="1.5"/>', '<rect x="3" y="6" width="18" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/>'];
  var dark = APP === 'captain', i = 0;
  var w = document.createElement('div');
  w.setAttribute('role', 'dialog'); w.setAttribute('aria-label', 'شرح التطبيق');
  w.style.cssText = 'position:fixed;inset:0;z-index:2147482000;display:flex;flex-direction:column;justify-content:flex-end;direction:rtl;font-family:Cairo,sans-serif;' +
    'background:' + (dark ? '#121614' : '#F6F8F7') + ';color:' + (dark ? '#F2F5F3' : '#151816') + ';padding:24px 22px calc(24px + env(safe-area-inset-bottom))';
  var num = document.createElement('div'), h = document.createElement('h2'), p = document.createElement('p'), dots = document.createElement('div'), go = document.createElement('button'), sk = document.createElement('button');
  num.style.cssText = 'width:132px;height:132px;border-radius:40px;margin-inline:auto;display:grid;place-items:center;font:800 40px Cairo,sans-serif;margin-bottom:auto;margin-top:18vh;background:' + (dark ? '#1B201D' : '#E5F0E9') + ';color:' + (dark ? '#3DDC84' : '#0B5D2E');
  h.style.cssText = 'margin:0 0 8px;font:800 26px Cairo,sans-serif';
  p.style.cssText = 'margin:0 0 22px;font:600 17px/1.7 Cairo,sans-serif;opacity:.8';
  dots.style.cssText = 'display:flex;gap:6px;margin-bottom:18px';
  go.type = 'button'; go.style.cssText = 'height:56px;border:0;border-radius:18px;background:' + (dark ? '#12A150' : '#0B5D2E') + ';color:#fff;font:800 18px Cairo,sans-serif;cursor:pointer';
  sk.type = 'button'; sk.textContent = 'تخطّي'; sk.style.cssText = 'position:absolute;top:calc(16px + env(safe-area-inset-top));left:18px;border:0;background:none;color:inherit;opacity:.7;font:700 16px Cairo,sans-serif;cursor:pointer';
  function done() { try { localStorage.setItem(KEY, '1'); } catch (e) {} w.remove(); }
  function paint() {
    num.innerHTML = '<svg width="56" height="56" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + IC[i] + '</svg>'; h.textContent = S[i][0]; p.textContent = S[i][1];
    dots.innerHTML = ''; S.forEach(function (_, j) { var d = document.createElement('i'); d.style.cssText = 'height:8px;border-radius:4px;transition:width .2s;width:' + (j === i ? 24 : 8) + 'px;background:' + (j === i ? (dark ? '#3DDC84' : '#0B5D2E') : (dark ? '#2A312D' : '#D5DDD8')); dots.appendChild(d); });
    go.textContent = i < S.length - 1 ? 'التالي' : 'يلا نبلّش';
  }
  go.onclick = function () { if (i < S.length - 1) { i++; paint(); } else done(); };
  sk.onclick = done;
  var x0 = null;
  w.addEventListener('touchstart', function (e) { x0 = e.touches[0].clientX; }, { passive: true });
  w.addEventListener('touchend', function (e) { if (x0 == null) return; var dx = e.changedTouches[0].clientX - x0; x0 = null; if (dx > 50 && i < S.length - 1) { i++; paint(); } else if (dx < -50 && i > 0) { i--; paint(); } });
  w.append(sk, num, h, p, dots, go);
  paint();
  function add() { if (document.body) document.body.appendChild(w); else setTimeout(add, 50); }
  add();
})();
