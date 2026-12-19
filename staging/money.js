// فاصلة الآلاف للمبالغ: أي رقم 4 خانات وأكتر قبل "ل.س" أو "SYP" بينكتب 9,000 بدل 9000 (بكل الشاشات)
(function () {
  var RE = /(^|[^\d,.])(\d{4,})(?=\s*(ل\.س|SYP))/g;
  function fix(t) { return t.replace(RE, function (m, a, n) { return a + n.replace(/\B(?=(\d{3})+(?!\d))/g, ','); }); }
  function skip(n) { var e = n.parentElement; return !e || e.closest('#ylChat .m,.cm-chat .m,[data-nomoney],script,style,textarea'); }
  function txt(n) {
    if (!/\d{4}/.test(n.nodeValue) || skip(n)) return;
    var v = fix(n.nodeValue); if (v !== n.nodeValue) n.nodeValue = v;
  }
  function walk(r) {
    if (r.nodeType === 3) return txt(r);
    if (r.nodeType !== 1) return;
    var w = document.createTreeWalker(r, NodeFilter.SHOW_TEXT), n;
    while ((n = w.nextNode())) txt(n);
  }
  var q = [], t = 0;
  function flush() { t = 0; var a = q; q = []; a.forEach(walk); }
  new MutationObserver(function (ms) {
    ms.forEach(function (m) { if (m.type === 'characterData') q.push(m.target); else [].forEach.call(m.addedNodes, function (n) { q.push(n); }); });
    if (!t) t = setTimeout(flush, 0);
  }).observe(document.documentElement, { childList: true, subtree: true, characterData: true });
  document.addEventListener('DOMContentLoaded', function () { walk(document.body); });
})();
