// نوافذ التطبيق بدل نوافذ المتصفح (alert / confirm / prompt)
// نوافذ المتصفح بتكتب اسم الموقع فوق ("يعرض موقع ...github.io") وشكلها غريب عن التطبيق.
// ylMsg(نص) و ylAsk(نص) و ylPrompt(نص, قيمة) بيرجّعوا Promise، وزر الرجوع بيسكّر النافذة (متل "إلغاء").
(function () {
  if (window.ylAsk) return;
  var css = document.createElement('style');
  css.textContent =
    '.yl-dlg-bg{position:fixed;inset:0;z-index:2147483645;background:rgba(10,14,12,.55);display:flex;align-items:center;justify-content:center;padding:18px;box-sizing:border-box}' +
    '.yl-dlg{width:100%;max-width:380px;background:#FBF8F0;color:#14201A;border-radius:20px;padding:20px 18px 14px;box-shadow:0 18px 50px rgba(0,0,0,.35);font:16px/1.7 Cairo,system-ui,sans-serif;direction:rtl;text-align:right}' +
    '.yl-dlg p{margin:0 0 14px;white-space:pre-line;font-weight:700}' +
    '.yl-dlg input{width:100%;box-sizing:border-box;margin:0 0 14px;padding:12px;border:1.5px solid #c9d6cd;border-radius:12px;font:16px Cairo,sans-serif;background:#fff;color:#14201A}' +
    '.yl-dlg .b{display:flex;gap:10px}' +
    '.yl-dlg button{flex:1;padding:12px;border:0;border-radius:14px;font:800 16px Cairo,sans-serif;cursor:pointer}' +
    '.yl-dlg .ok{background:#12A150;color:#fff}.yl-dlg .no{background:#E7EDE9;color:#14201A}';
  document.head.appendChild(css);
  var T = function (t) { return window.ylT ? window.ylT(t) : t; };

  function open(text, kind, def, okLabel, noLabel) {
    return new Promise(function (done) {
      var bg = document.createElement('div'); bg.className = 'yl-dlg-bg';
      var d = document.createElement('div'); d.className = 'yl-dlg'; d.setAttribute('role', kind === 'msg' ? 'alertdialog' : 'dialog');
      var p = document.createElement('p'); p.textContent = T(String(text == null ? '' : text)); d.appendChild(p);
      var inp = null;
      if (kind === 'prompt') { inp = document.createElement('input'); inp.value = def == null ? '' : String(def); d.appendChild(inp); }
      var row = document.createElement('div'); row.className = 'b';
      var ok = document.createElement('button'); ok.type = 'button'; ok.className = 'ok'; ok.textContent = T(okLabel || (kind === 'msg' ? 'تمام' : kind === 'ask' ? 'أكيد' : 'تم'));
      row.appendChild(ok);
      var no = null;
      if (kind !== 'msg') { no = document.createElement('button'); no.type = 'button'; no.className = 'no'; no.textContent = T(noLabel || 'إلغاء'); row.appendChild(no); }
      d.appendChild(row); bg.appendChild(d); document.body.appendChild(bg);
      var name = 'dlg' + Date.now() + Math.random(), closed = false;
      function finish(v, fromBack) {
        if (closed) return; closed = true; bg.remove();
        if (!fromBack && window.Back) Back.pop(name);
        done(v);
      }
      var cancelV = kind === 'msg' ? undefined : kind === 'ask' ? false : null;
      ok.onclick = function () { finish(kind === 'prompt' ? inp.value : kind === 'ask' ? true : undefined); };
      if (no) no.onclick = function () { finish(cancelV); };
      bg.addEventListener('click', function (e) { if (e.target === bg) finish(cancelV); });
      if (window.Back) Back.push(name, function () { finish(cancelV, true); });
      setTimeout(function () { try { (inp || ok).focus(); } catch (e) {} }, 50);
    });
  }
  // رسالة صغيرة تحت (بتختفي لحالها)
  window.ylToast = window.ylToast || function (t) {
    var e = document.createElement('div'); e.textContent = T(t);
    e.style.cssText = 'position:fixed;left:50%;bottom:calc(24px + env(safe-area-inset-bottom));transform:translateX(-50%);z-index:2147483646;background:#14201A;color:#fff;padding:10px 16px;border-radius:999px;font:800 14px Cairo,sans-serif;direction:rtl;box-shadow:0 6px 18px rgba(0,0,0,.3);max-width:90vw;text-align:center';
    document.body.appendChild(e); setTimeout(function () { e.remove(); }, 2200);
  };
  window.ylMsg = function (t, okLabel) { return open(t, 'msg', null, okLabel); };
  window.ylAsk = function (t, okLabel, noLabel) { return open(t, 'ask', null, okLabel, noLabel); };
  window.ylPrompt = function (t, def) { return open(t, 'prompt', def); };
  // زر الرجوع تبع الموبايل: بيسكّر آخر شي انفتح (نافذة، قائمة، صفحة، تبويب).
  // بالشاشة الرئيسية ما بيطلع من التطبيق من أول كبسة: "اكبس رجوع كمان مرة لتطلع"
  if (!window.Back) {
    var stack = [], skip = 0, byBack = false, needGuard = false, gT = null, backT = null;
    function guard() { needGuard = false; try { history.pushState({ ylRoot: 1 }, ''); } catch (e) {} }
    window.Back = {
      push: function (name, close) {
        if (needGuard) { clearTimeout(gT); guard(); }
        stack.push({ n: name, c: close });
        // ❗ إصلاح: لو في history.back() مؤجَّلة (pop أخير)، ألغيها — الرجوع والـpush المتتابعين كانوا يطلعوا من التطبيق
        if (backT) { clearTimeout(backT); backT = null; return; }
        history.pushState({ yl: 1 }, '');
      },
      swap: function (oldName, name, close) {
        for (var i = stack.length - 1; i >= 0; i--) if (stack[i].n === oldName) { stack[i] = { n: name, c: close }; return; }
        this.push(name, close);
      },
      pop: function (name) {
        if (byBack) return;
        for (var i = stack.length - 1; i >= 0; i--) if (stack[i].n === name) {
          stack.splice(i, 1);
          // ❗ إصلاح: pop متتابع كان يطلع من التطبيق لأن history.back() يتأخر
          if (backT) { clearTimeout(backT); skip++; history.back(); }
          backT = setTimeout(function () { backT = null; skip++; history.back(); }, 0);
          return;
        }
      },
      popAll: function (names) {
        if (byBack) return;
        var k = 0;
        names.forEach(function (name) { for (var i = stack.length - 1; i >= 0; i--) if (stack[i].n === name) { stack.splice(i, 1); k++; return; } });
        if (k) { skip++; history.go(-k); }
      },
      size: function () { return stack.length; }
    };
    guard(); // حارس الشاشة الرئيسية
    window.addEventListener('popstate', function () {
      if (skip > 0) { skip--; return; }
      var it = stack.pop();
      if (it) { byBack = true; try { it.c(); } finally { byBack = false; } return; }
      // ما في شي مفتوح: الكبسة الجاية خلال ثانيتين بتطلع من التطبيق (الطريقة العادية)، وبعدها بيرجع الحارس
      window.ylToast('اكبس رجوع كمان مرة لتطلع');
      needGuard = true; clearTimeout(gT); gT = setTimeout(function () { if (needGuard) guard(); }, 2000);
    });
  }
  // أي alert() باقي بيطلع بنافذة التطبيق (ما بيوقّف الكود متل المتصفح، فاللي بعده بيكمّل)
  window.alert = function (t) { window.ylMsg(t); };
})();
