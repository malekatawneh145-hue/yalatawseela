// شاشة ترحيب أول مرة: "عندك كود دعوة؟" → كود صاحبه = خصم على أول رحلة، وكود الإدارة = رصيد بالمحفظة
// بتطلع مرة وحدة بس (محفوظة بـ localStorage لكل حساب)
(function () {
  if (window.ylInviteWelcomeInit) return;
  window.ylInviteWelcomeInit = 1;
  var shown = false;
  function keyFor(uid) { return 'yl_inv_welcome_' + uid; }
  async function check() {
    if (shown || !window.sb) return;
    // لا نغطّي رحلة شغّالة ولا طلب معلّق (pending/accepted/coming/arrived/started)
    var active = window.activeRide;
    if (active === true) return;
    // اسأل my_ride مباشرة لتأكيد، لأن activeRide ممكن تكون undefined أو لسا ما وصلت
    var mr = await sb.rpc('my_ride');
    if (mr.error) return; // بدون تأكيد، لا نعرض
    if (mr.data && ['pending','accepted','coming','arrived','started'].indexOf(mr.data.status) > -1) return;
    var u = (await sb.auth.getUser()).data.user;
    if (!u) return;
    try { if (localStorage.getItem(keyFor(u.id))) return; } catch (e) { return; }
    // كمان ما نطلعها إذا الزبون عمل رحلة قبل
    var r = await sb.rpc('my_customer_trips');
    if (r.error) return;
    var hasTrip = (r.data || []).some(function (t) { return t.status === 'finished'; });
    if (hasTrip) { mark(u.id); return; }
    // إعادة فحص قبل العرض
    if (window.activeRide === true) return;
    // نجيب النص من app_config
    var t = await sb.from('app_config').select('value').eq('key', 'invite_text').maybeSingle();
    var intro = (t.data && t.data.value) || 'ابعت كودك لأصحابك واستفيدوا مع بعض من يلا توصيله.';
    show(u.id, intro);
  }
  function mark(uid) { try { localStorage.setItem(keyFor(uid), '1'); } catch (e) {} shown = true; }
  function show(uid, intro) {
    if (shown || document.getElementById('ylInviteWelcome')) return;
    shown = true;
    var w = document.createElement('div');
    w.id = 'ylInviteWelcome';
    w.setAttribute('role', 'dialog');
    w.style.cssText = 'position:fixed;inset:0;z-index:2147481000;display:flex;flex-direction:column;justify-content:flex-end;direction:rtl;font-family:Cairo,sans-serif;background:#F6F8F7;color:#151816;padding:24px 22px calc(24px + env(safe-area-inset-bottom))';
    w.innerHTML =
      '<div style="width:132px;height:132px;border-radius:40px;margin-inline:auto;display:grid;place-items:center;font-size:72px;background:#E5F0E9;color:#0B5D2E;margin-top:18vh">🎁</div>' +
      '<div style="margin-top:auto">' +
        '<h2 style="margin:0 0 8px;font:800 24px Cairo,sans-serif">أهلاً فيك 👋</h2>' +
        '<p id="ylIwIntro" style="margin:0 0 20px;font:600 16px/1.7 Cairo,sans-serif;opacity:.8"></p>' +
        '<label style="display:block;margin:0 0 6px;font:700 15px Cairo,sans-serif">عندك كود دعوة؟</label>' +
        '<input id="ylIwCode" type="text" placeholder="اكتب الكود" style="display:block;width:100%;box-sizing:border-box;margin:0 0 10px;padding:14px;border:1.5px solid #D5DDD8;border-radius:14px;font:700 17px Cairo,sans-serif;direction:ltr;text-transform:uppercase;background:#fff">' +
        '<div id="ylIwErr" style="color:#b91c1c;font:700 14px Cairo,sans-serif;min-height:20px;margin-bottom:4px"></div>' +
        '<button id="ylIwGo" type="button" style="height:54px;width:100%;border:0;border-radius:18px;background:#0B5D2E;color:#fff;font:800 17px Cairo,sans-serif;cursor:pointer">فعّل الكود</button>' +
        '<button id="ylIwSkip" type="button" style="height:44px;width:100%;border:0;background:none;color:#151816;opacity:.7;font:700 15px Cairo,sans-serif;cursor:pointer;margin-top:8px">ما عندي كود، تخطّي</button>' +
      '</div>';
    document.body.appendChild(w);
    w.querySelector('#ylIwIntro').textContent = intro;
    w.querySelector('#ylIwSkip').onclick = function () { mark(uid); w.remove(); };
    w.querySelector('#ylIwGo').onclick = async function () {
      var inp = w.querySelector('#ylIwCode'), er = w.querySelector('#ylIwErr');
      var c = (inp.value || '').trim();
      er.textContent = '';
      if (!c) { er.textContent = 'اكتب الكود أول'; return; }
      this.disabled = true;
      // كود صاحبه أول (خصم على أول رحلة)، وإذا مش كود دعوة منجرّبه ككود رصيد من الإدارة
      var iv = await ylUseInvite(c), d = {};
      if (iv.error && iv.invalid) {
        var r = await sb.rpc('redeem_customer_balance_code', { p_code: c });
        d = r.data || {};
        if (r.error || !d.ok) {
          var e = d.reason || (r.error && r.error.message) || '';
          iv.error = /already_used/.test(e) ? 'استعملت هالكود قبل' :
                     /used_up/.test(e) ? 'هالكود خلص، ما عاد يشتغل' :
                     /too_many/.test(e) ? 'جرّبت أكواد كتير، استنى ساعة وجرّب' :
                     /fetch|network|timeout/i.test(e) ? 'ما زبط، جرّب كمان مرة' :
                     'الكود مش صحيح أو انتهى';
        } else iv.error = null;
      }
      this.disabled = false;
      if (iv.error) { er.textContent = iv.error; return; }
      mark(uid);
      w.innerHTML = '<div style="margin:auto;text-align:center;padding:40px 20px">' +
        '<div style="font-size:72px;margin-bottom:12px">🎉</div>' +
        '<div style="font:800 24px Cairo,sans-serif;margin-bottom:6px">تم ✅</div>' +
        (iv.code
          ? '<div style="font:700 18px Cairo,sans-serif;color:#0B5D2E;margin-bottom:6px">عندك خصم على أول رحلة</div>' +
            '<div style="font:600 14px Cairo,sans-serif;opacity:.7;margin-bottom:24px">الخصم محطوط لحاله على طلبك الجاي</div>'
          : '<div style="font:700 18px Cairo,sans-serif;color:#0B5D2E;margin-bottom:6px">انضاف ' + Math.round(+d.amount || 0).toLocaleString('en') + ' لمحفظتك</div>' +
            '<div style="font:600 14px Cairo,sans-serif;opacity:.7;margin-bottom:24px">بالليرة السورية الجديدة</div>') +
        '<button type="button" id="ylIwDone" style="height:52px;width:200px;border:0;border-radius:18px;background:#0B5D2E;color:#fff;font:800 17px Cairo,sans-serif;cursor:pointer">يلا نبلّش</button>' +
        '</div>';
      w.querySelector('#ylIwDone').onclick = function () { w.remove(); if (iv.code && window.usePromoCode) usePromoCode(iv.code); };
    };
  }
  // عند تحميل الصفحة وعند تغيّر الجلسة
  setTimeout(check, 1500);
  if (window.sb) sb.auth.onAuthStateChange(function (ev) { if (ev === 'SIGNED_IN') { shown = false; setTimeout(check, 800); } });
})();
