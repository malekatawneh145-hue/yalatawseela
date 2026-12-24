// القائمة الجانبية للزبون: صورة واسم فوق، وتحتهم قائمة بأيقونات، وزر الخروج تحت
(function () {
  function ic(d) { return '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">' + d + '</svg>'; }
  var I = {
    user: ic('<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.6-7 8-7s8 3 8 7"/>'),
    trips: ic('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'),
    place: ic('<path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>'),
    gift: ic('<rect x="3" y="8" width="18" height="5" rx="1"/><path d="M5 13v8h14v-8M12 8v13M12 8S10.5 3 8 4.2 9 8 12 8zm0 0s1.5-5 4-3.8S15 8 12 8z"/>'),
    help: ic('<path d="M4 13v-1a8 8 0 0 1 16 0v1"/><rect x="2.5" y="13" width="4" height="6" rx="1.5"/><rect x="17.5" y="13" width="4" height="6" rx="1.5"/><path d="M19.5 19c0 1.5-2 2.5-5 2.5"/>'),
    info: ic('<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 7.5v.5"/>'),
    flag: ic('<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>'),
    block: ic('<circle cx="12" cy="12" r="9"/><path d="M5.6 5.6l12.8 12.8"/>'),
    gear: ic('<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2"/>'),
    out: ic('<path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 8l-4 4 4 4M6 12h10"/>'),
    wallet: ic('<rect x="3" y="6" width="18" height="13" rx="2"/><path d="M16 12.5h2.5"/><path d="M3 10h18"/>')
  };
  var css = '#mb{position:fixed;top:12px;left:12px;z-index:9000;border:none;cursor:pointer;display:none}'
    + '#mp{position:fixed;inset:0;z-index:9001;background:rgba(31,26,23,.45);display:none;direction:rtl;font-family:Cairo,sans-serif}'
    + '#mp .s{position:absolute;top:0;right:0;bottom:0;width:82%;max-width:340px;background:#fff;display:flex;flex-direction:column;border-radius:24px 0 0 24px;overflow:auto;animation:ylIn .22s ease-out}'
    + '@keyframes ylIn{from{transform:translateX(100%)}to{transform:none}}'
    + '#mp .hd{padding:calc(26px + env(safe-area-inset-top)) 20px 20px;background:linear-gradient(160deg,var(--brand),var(--brand-dark));color:#fff;border-radius:0 0 0 24px}'
    + '#mp .av{width:68px;height:68px;border-radius:50%;background:rgba(255,255,255,.18);border:2px solid rgba(255,255,255,.55);display:grid;place-items:center;font:800 28px Cairo,sans-serif;margin-bottom:10px}'
    + '#mp .nm{font:800 20px Cairo,sans-serif}'
    + '#mp .ph{font:600 14px Cairo,sans-serif;opacity:.85;direction:ltr;text-align:right}'
    + '#mp .ed{margin-top:10px;display:inline-block;padding:4px 14px;border-radius:999px;background:rgba(255,255,255,.2);font:700 13px Cairo,sans-serif;cursor:pointer}'
    + '#mp .ls{padding:10px 10px 0;flex:1}'
    + '#mp .it{display:flex;align-items:center;gap:14px;width:100%;padding:14px 12px;border:0;background:none;border-radius:14px;color:var(--ink);font:700 17px Cairo,sans-serif;text-align:right;cursor:pointer}'
    + '#mp .it:active{background:var(--brand-soft)}'
    + '#mp .it .i{width:42px;height:42px;border-radius:12px;background:var(--brand-soft);color:var(--brand);display:grid;place-items:center;flex:none}'
    + '#mp .it .t{flex:1}'
    + '#mp .it .ch{color:#C8BDB7;font-size:22px}'
    + '#mp .ft{padding:14px 20px calc(18px + env(safe-area-inset-bottom));border-top:1px solid var(--line)}'
    + '#mp .lo{display:flex;align-items:center;justify-content:center;gap:10px;width:100%;padding:13px;border:1.5px solid var(--line);border-radius:14px;background:#fff;color:var(--brand);font:800 16px Cairo,sans-serif;cursor:pointer}'
    + '#mp .vr{text-align:center;color:var(--muted);font-size:12px;margin-top:10px}'
    + '.yl-pg{position:fixed;inset:0;z-index:9002;background:var(--ivory);display:none;flex-direction:column;direction:rtl;font-family:Cairo,sans-serif}'
    + '.yl-pg .bar{display:flex;align-items:center;gap:12px;padding:calc(14px + env(safe-area-inset-top)) 16px 14px;background:#fff;border-bottom:1px solid var(--line);font:800 18px Cairo,sans-serif}'
    + '.yl-pg .bk{font-size:24px;cursor:pointer;color:var(--ink)}'
    + '.yl-pg .bd{flex:1;overflow:auto;padding:16px}'
    + '.yl-cd{background:#fff;border:1px solid var(--line);border-radius:16px;padding:14px;margin-bottom:12px;line-height:1.8}'
    + '.yl-fl{display:block;margin-bottom:12px;font:700 14px Cairo,sans-serif;color:var(--muted)}'
    + '.yl-fl input{display:block;width:100%;box-sizing:border-box;margin-top:4px;padding:12px 14px;border:1.5px solid var(--line);border-radius:12px;font:600 16px Cairo,sans-serif;color:var(--ink);background:#fff;outline:0}'
    + '.yl-fl input:focus{border-color:var(--brand)}'
    + '.yl-bt{width:100%;padding:14px;border:0;border-radius:14px;background:var(--brand);color:#fff;font:800 17px Cairo,sans-serif;cursor:pointer}'
    + '.yl-bt.g{background:var(--brand-soft);color:var(--brand)}'
    + '.yl-er{color:#b91c1c;font-size:14px;min-height:20px;margin-bottom:6px}';
  var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  function row(id, icon, text) { return '<button type="button" class="it" id="' + id + '"><span class="i">' + icon + '</span><span class="t">' + text + '</span><span class="ch">‹</span></button>'; }

  var b = document.createElement('button'); b.id = 'mb'; b.textContent = '☰'; b.setAttribute('aria-label', 'القائمة');
  var p = document.createElement('div'); p.id = 'mp';
  p.innerHTML = '<div class="s">'
    + '<div class="hd"><div class="av" id="mav">👤</div><div class="nm" id="mn"></div><div class="ph" id="mph"></div><span class="ed" id="med">تعديل الملف ✎</span></div>'
    + '<div class="ls">'
    + row('mProfile', I.user, 'الملف الشخصي')
    + row('mWallet', I.wallet, 'محفظتي')
    + row('mTrips', I.trips, 'رحلاتي')
    + row('mPlaces', I.place, 'أماكني المحفوظة')
    + row('mInvite', I.gift, 'ادعُ أصحابك')
    + row('mComplain', I.flag, 'شكوى أو غرض منسي')
    + row('mBlocked', I.block, 'كباتن حظرتهم')
    + row('mHelp', I.help, 'خدمة العملاء')
    + row('mSettings', I.gear, 'الإعدادات')
    + row('mAbout', I.info, 'عن يلا توصيله')
    + row('mInstall', ic('<path d="M12 3v12m0 0l-4-4m4 4l4-4M5 21h14"/>'), '<span class="mInstallLabel">نزّل التطبيق الآن</span>')
    + '</div>'
    + '<div class="ft"><button type="button" class="lo" id="lo">' + I.out + ' تسجيل الخروج</button><div class="vr">يلا توصيله · مشوارك أسهل، بسعر واضح</div></div>'
    + '</div>';
  document.body.appendChild(b); document.body.appendChild(p);

  function closeMenu() { if (p.style.display === 'none') return; p.style.display = 'none'; window.Back && Back.pop('menu'); }
  b.onclick = function () { p.style.display = 'block'; window.Back && Back.push('menu', function () { p.style.display = 'none'; }); };
  p.onclick = function (e) { if (e.target === p) closeMenu(); };

  // صفحة فرعية عامة (رجوع بالسهم أو بزر الرجوع بالموبايل)
  function page(name, title) {
    var g = document.createElement('div'); g.className = 'yl-pg';
    g.innerHTML = '<div class="bar"><span class="bk">&#8594;</span><span>' + title + '</span></div><div class="bd"></div>';
    document.body.appendChild(g);
    var api = {
      el: g, body: g.querySelector('.bd'),
      open: function () {
        // الصفحة بتنفتح فوق القائمة: الرجوع (السهم أو زر الموبايل) بيرجعك للقائمة
        var hide = function () { g.style.display = 'none'; ylPgMark(null); };
        if (g.style.display === 'flex') return;
        window.Back && Back.push(name, hide);
        g.style.display = 'flex'; ylPgMark(name);
      },
      close: function () { if (g.style.display === 'none') return; g.style.display = 'none'; ylPgMark(null); window.Back && Back.pop(name); }
    };
    g.querySelector('.bk').onclick = api.close;
    return api;
  }
  // بعد التحديث (Refresh) بنرجع لنفس الصفحة
  var lastRow = null;
  p.addEventListener('click', function (e) { var r = e.target.closest && e.target.closest('.it'); if (r && r.id) lastRow = r.id; }, true);
  function ylPgMark(name) { try { if (name && lastRow) sessionStorage.setItem('yl_pg', lastRow); else sessionStorage.removeItem('yl_pg'); } catch (e) {} }
  (function restore() {
    var id; try { id = sessionStorage.getItem('yl_pg'); } catch (e) {}
    if (!id) return;
    var n = 0, t = setInterval(function () {
      var row = p.querySelector('#' + id);
      if (++n > 40) { clearInterval(t); return; }
      if (!row || !window._ylUser || document.getElementById('ab') && document.getElementById('ab').offsetParent) return;
      clearInterval(t); b.click(); lastRow = id; row.click();
    }, 250);
  })();
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function meta() { return (window._ylUser && window._ylUser.user_metadata) || {}; }

  // الملف الشخصي
  var pf = page('profile', 'الملف الشخصي');
  pf.body.innerHTML = '<label class="yl-fl">الاسم الأول<input id="pfF" autocomplete="given-name"></label>'
    + '<label class="yl-fl">اسم العائلة<input id="pfL" autocomplete="family-name"></label>'
    + '<label class="yl-fl">رقم الموبايل<input id="pfP" type="tel" inputmode="tel" dir="ltr" placeholder="09XXXXXXXX"></label>'
    + '<label class="yl-fl">الإيميل<input id="pfE" disabled dir="ltr"></label>'
    + '<div class="yl-er" id="pfErr"></div><button type="button" class="yl-bt" id="pfSave">حفظ</button>'
    + '<div style="margin-top:22px;padding-top:14px;border-top:1px solid var(--line)"><b style="font:800 16px Cairo,sans-serif">تغيير كلمة السر</b>'
    + '<label class="yl-fl">كلمة السر القديمة<input id="pfPwOld" type="password" autocomplete="current-password" dir="ltr"></label>'
    + '<label class="yl-fl">كلمة السر الجديدة (8 أحرف على الأقل)<input id="pfPwNew" type="password" autocomplete="new-password" dir="ltr"></label>'
    + '<label class="yl-fl">تأكيد كلمة السر الجديدة<input id="pfPwNew2" type="password" autocomplete="new-password" dir="ltr"></label>'
    + '<div class="yl-er" id="pfPwErr"></div><button type="button" class="yl-bt" id="pfPwSave">تغيير كلمة السر</button></div>'
    + '<button type="button" id="pfDel" style="display:block;margin:28px auto 0;border:0;background:none;color:#b91c1c;font:700 14px Cairo,sans-serif;text-decoration:underline;cursor:pointer">حذف حسابي</button>';
  function openProfile() {
    var m = meta(), nm = (m.name || '').split(' ');
    pf.body.querySelector('#pfF').value = m.first_name || nm[0] || '';
    pf.body.querySelector('#pfL').value = m.last_name || nm.slice(1).join(' ') || '';
    pf.body.querySelector('#pfP').value = m.phone || '';
    pf.body.querySelector('#pfE').value = (window._ylUser && window._ylUser.email) || '';
    pf.body.querySelector('#pfErr').textContent = '';
    pf.open();
    sb.rpc('my_phone_locked').then(function (r) { var i = pf.body.querySelector('#pfP'); i.disabled = !!r.data; i.title = r.data ? 'رقمك مربوط برحلاتك وما بيتغيّر. لتغييره احكي مع الدعم' : ''; var e = pf.body.querySelector('#pfErr'); if (r.data && !e.textContent) e.textContent = 'رقم الموبايل ما بيتغيّر بعد أول رحلة. لتغييره احكي مع الدعم'; });
  }
  pf.body.querySelector('#pfPwSave').onclick = async function () {
    var er = pf.body.querySelector('#pfPwErr'); er.textContent = '';
    var oldP = pf.body.querySelector('#pfPwOld').value, newP = pf.body.querySelector('#pfPwNew').value, newP2 = pf.body.querySelector('#pfPwNew2').value;
    if (!oldP) { er.textContent = 'اكتب كلمة السر القديمة'; return; }
    if (newP.length < 8) { er.textContent = 'كلمة السر الجديدة لازم 8 أحرف على الأقل'; return; }
    if (newP !== newP2) { er.textContent = 'كلمتا السر غير متطابقتين'; return; }
    if (newP === oldP) { er.textContent = 'كلمة السر الجديدة لازم تكون غير القديمة'; return; }
    var em = (window._ylUser && window._ylUser.email) || pf.body.querySelector('#pfE').value;
    var btn = this; btn.disabled = true; btn.textContent = 'عم يتغيّر…';
    try {
      var chk = await sb.auth.signInWithPassword({ email: em, password: oldP });
      if (chk.error) throw new Error('old_wrong');
      var up = await sb.auth.updateUser({ password: newP });
      if (up.error && /reauthenticat|nonce/i.test(up.error.message || '')) {
        await sb.auth.reauthenticate();
        var code = window.ylPrompt ? await ylPrompt('بعتنالك رمز على إيميلك لتأكيد تغيير كلمة السر. اكتبه هون:') : null;
        if (!code) throw new Error('no_code');
        up = await sb.auth.updateUser({ password: newP, nonce: String(code).trim() });
      }
      if (up.error) throw up.error;
      pf.body.querySelector('#pfPwOld').value = pf.body.querySelector('#pfPwNew').value = pf.body.querySelector('#pfPwNew2').value = '';
      if (window.toast) toast('تم تغيير كلمة السر ✅');
    } catch (e) {
      er.textContent = e.message === 'old_wrong' ? 'كلمة السر القديمة غلط' : e.message === 'no_code' ? 'ما انتغيّرت' : 'ما قدرنا نغيّر كلمة السر، جرّب كمان مرة';
    } finally { btn.disabled = false; btn.textContent = 'تغيير كلمة السر'; }
  };
  pf.body.querySelector('#pfSave').onclick = async function () {
    var f = pf.body.querySelector('#pfF').value.trim(), l = pf.body.querySelector('#pfL').value.trim();
    var ph = window.normSyPhone ? normSyPhone(pf.body.querySelector('#pfP').value) : pf.body.querySelector('#pfP').value.trim();
    var er = pf.body.querySelector('#pfErr');
    if (!f) { er.textContent = 'اكتب اسمك'; return; }
    if (!ph) { er.textContent = 'اكتب رقم سوري صحيح مثل 0944123456'; return; }
    this.disabled = true; er.textContent = '';
    var r = await sb.auth.updateUser({ data: { first_name: f, last_name: l, name: (f + ' ' + l).trim(), phone: ph } });
    this.disabled = false;
    if (r.error) { er.textContent = 'ما انحفظ، جرّب مرة ثانية'; return; }
    if (window.toast) toast('انحفظت معلوماتك ✅');
    pf.close();
  };
  p.querySelector('#mWallet').onclick = function () { openWallet(); };

  // محفظة الزبون: بس الرصيد الحالي
  async function openWallet() {
    if (!window.ylSheet) return;
    closeMenu();
    var sh = ylSheet('محفظتي'), c = sh.c;
    var box = document.createElement('div');
    box.innerHTML = '<div class="yl-cd" style="text-align:center"><div class="mut">الرصيد الحالي</div><div id="wBal" style="font:800 42px Cairo,sans-serif;color:var(--brand);margin:6px 0">—</div>'
      + '<div class="mut" style="font-size:12px">بالليرة السورية الجديدة</div></div>';
    c.appendChild(box);
    var r = await sb.rpc('my_customer_wallet');
    if (r.error) { box.querySelector('#wBal').textContent = '—'; return; }
    var d = r.data || {};
    box.querySelector('#wBal').textContent = Math.round(+d.balance || 0).toLocaleString('en');
  }

  p.querySelector('#mProfile').onclick = openProfile;
  p.querySelector('#med').onclick = openProfile;

  // رحلاتي
  var tp = page('trips', 'رحلاتي');
  p.querySelector('#mTrips').onclick = async function () {
    tp.open();
    var l = tp.body; l.textContent = 'جاري التحميل...';
    var r = await sb.rpc('my_customer_trips');
    l.innerHTML = '';
    if (r.error) { l.textContent = 'ما قدرنا نجيب الرحلات'; return; }
    var stx = { pending: 'بانتظار كابتن', accepted: 'مقبول', coming: 'الكابتن جاي', arrived: 'الكابتن وصل', started: 'بالرحلة', finished: 'منتهية', cancelled: 'ملغاة' };
    (r.data || []).forEach(function (t) {
      var c = el('div', 'yl-cd');
      var top = el('div'); top.style.cssText = 'display:flex;justify-content:space-between;gap:8px;font-weight:800';
      // المبلغ اللي دفعه (بعد الخصم)، والرحلة الملغاة بلا سعر
      var pr = el('span', null, (t.price == null || t.status === 'cancelled') ? '-' : Math.round((+t.price || 0) - (+t.discount || 0)).toLocaleString('en')); pr.style.color = 'var(--brand)';
      top.append(el('span', null, t.dest_name || 'بدون وجهة'), pr);
      var m = el('div', null, new Date(t.at).toLocaleString((window.ylLang === 'en' ? 'en-GB' : 'ar-SY-u-nu-latn'), { dateStyle: 'short', timeStyle: 'short' }) + ' · ' + (stx[t.status] || t.status) + (t.captain ? ' · الكابتن ' + String(t.captain).replace(/^\s*(ال)?كابتن\s*/, '') : ''));
      m.style.cssText = 'color:var(--muted);font-size:14px';
      c.append(top, m); l.appendChild(c);
      if (t.status === 'finished') { c.style.cursor = 'pointer'; c.setAttribute('role', 'button'); c.setAttribute('aria-label', 'فاتورة الرحلة لـ ' + (t.dest_name || 'بدون وجهة')); c.onclick = function () { receipt(t); }; }
    });
    if (!l.children.length) l.textContent = 'ما عندك رحلات لسا';
  };

  // فاتورة الرحلة: تفاصيلها وبتنشارك كنص
  function receipt(t) {
    if (!window.ylSheet) return;
    var s = ylSheet('تفاصيل الرحلة');
    if (t.trip_id && window.showRouteMap) { var mb = el('div'); s.c.appendChild(mb); showRouteMap(mb, t.trip_id, sb); }
    var paid = Math.round((+t.price || 0) - (+t.discount || 0));
    var rows = [['التاريخ', new Date(t.at).toLocaleString((window.ylLang === 'en' ? 'en-GB' : 'ar-SY-u-nu-latn'), { dateStyle: 'short', timeStyle: 'short' })], ['من', t.pickup_name || 'موقعي'], ['إلى', t.dest_name || 'بدون وجهة'],
      ['المسافة', t.km != null ? (+t.km).toFixed(1) + ' كم' : null], ['الوقت', t.minutes != null ? (window.fmtMin ? fmtMin(t.minutes) : t.minutes + ' دقيقة') : null],
      ['الكابتن', t.captain], ['السيارة', [t.car, t.plate].filter(Boolean).join(' · ') || null],
      ['الأجرة', Math.round(+t.price || 0).toLocaleString('en')], ['خصم' + (t.promo_code ? ' (' + t.promo_code + ')' : ''), +t.discount ? '-' + Math.round(t.discount).toLocaleString('en') : null],
      ['المدفوع كاش', paid.toLocaleString('en')]].filter(function (r) { return r[1] != null && r[1] !== ''; });
    rows.forEach(function (r, i) {
      var d = el('div'); d.style.cssText = 'display:flex;justify-content:space-between;gap:12px;padding:8px 0;border-bottom:1px solid var(--line);font:600 15px Cairo,sans-serif' + (i === rows.length - 1 ? ';font-weight:800;color:var(--brand);border:0;font-size:17px' : '');
      var k = el('span', null, r[0]); k.style.color = 'var(--muted)'; var v = el('b', null, r[1]); v.style.textAlign = 'left';
      d.append(k, v); s.c.appendChild(d);
    });
    var sh = el('button', 'yl-bt', 'شارك الفاتورة'); sh.style.marginTop = '12px';
    sh.onclick = function () {
      var txt = 'فاتورة رحلة - يلا توصيله\n' + rows.map(function (r) { return r[0] + ': ' + r[1]; }).join('\n');
      if (navigator.share) navigator.share({ title: 'فاتورة رحلة', text: txt }).catch(function () {});
      else if (navigator.clipboard) navigator.clipboard.writeText(txt).then(function () { if (window.toast) toast('انسخت الفاتورة'); });
    };
    s.c.appendChild(sh);
  }

  // أماكني المحفوظة (البيت والشغل)
  var pl = page('places', 'أماكني المحفوظة');
  function drawPlaces() {
    var saved = {}; try { saved = JSON.parse(localStorage.getItem('yl_saved') || '{}'); } catch (e) {}
    pl.body.innerHTML = '';
    [['home', 'home', 'البيت'], ['work', 'work', 'الشغل']].forEach(function (x) {
      var c = el('div', 'yl-cd'); c.style.cssText += ';display:flex;align-items:center;gap:12px';
      var ico = el('span'); ico.innerHTML = ylIco(x[1], 26); ico.style.color = 'var(--brand)';
      var tx = el('div'); tx.style.flex = '1';
      var t1 = el('b', null, x[2]), t2 = el('div', null, saved[x[0]] ? 'محفوظ' : 'مش محفوظ لسا');
      t2.style.cssText = 'color:var(--muted);font-size:14px'; tx.append(t1, t2);
      var set = el('button', 'yl-bt g', saved[x[0]] ? 'تغيير' : 'حدّده'); set.style.cssText = 'width:auto;padding:8px 14px;font-size:14px';
      set.onclick = function () { pl.close(); setTimeout(function () { if (window.savePlaceOnMap) savePlaceOnMap(x[0]); }, 150); };
      c.append(ico, tx, set);
      if (saved[x[0]]) {
        var del = el('button', 'yl-bt g', '✕'); del.style.cssText = 'width:auto;padding:8px 12px;font-size:14px';
        del.onclick = function () { delete saved[x[0]]; try { localStorage.setItem('yl_saved', JSON.stringify(saved)); } catch (e) {} if (window.forgetPlace) forgetPlace(x[0]); drawPlaces(); if (window.ylHomeDraw) ylHomeDraw(); };
        c.appendChild(del);
      }
      pl.body.appendChild(c);
    });
    var names = {}; try { names = JSON.parse(localStorage.getItem('yl_saved_names') || '{}'); } catch (e) {}
    Object.keys(saved).filter(function (k) { return k.indexOf('fav_') === 0 && saved[k]; }).forEach(function (k) {
      var c = el('div', 'yl-cd'); c.style.cssText += ';display:flex;align-items:center;gap:12px';
      var ico = el('span'); ico.innerHTML = ylIco('star', 26); ico.style.color = 'var(--brand)';
      var tx = el('b', null, names[k] || 'مكان'); tx.style.flex = '1';
      var del = el('button', 'yl-bt g', '✕'); del.style.cssText = 'width:auto;padding:8px 12px;font-size:14px'; del.setAttribute('aria-label', 'احذف ' + (names[k] || 'المكان'));
      del.onclick = function () { delete saved[k]; try { localStorage.setItem('yl_saved', JSON.stringify(saved)); } catch (e) {} if (window.forgetPlace) forgetPlace(k); drawPlaces(); };
      c.append(ico, tx, del); pl.body.appendChild(c);
    });
    var add = el('button', 'yl-bt g', '+ أضف مكان مفضل'); add.style.marginTop = '4px';
    add.onclick = function () { pl.close(); setTimeout(function () { if (window.addFavPlace) addFavPlace(); }, 150); };
    pl.body.appendChild(add);
    var h = el('div', null, 'أماكنك محفوظة بحسابك، وبتلاقيها تحت "وين رايح؟".'); h.style.cssText = 'color:var(--muted);font-size:14px;text-align:center;margin-top:6px';
    pl.body.appendChild(h);
  }
  p.querySelector('#mPlaces').onclick = function () { drawPlaces(); pl.open(); };

  // ادعُ أصحابك: كودك بتبعته، صاحبك بياخد خصم لأول رحلة، وإنت بتاخد خصم لما يخلّص رحلته الأولى
  var iv = page('invite', 'ادعُ أصحابك');
  async function drawInvite() {
    var b = iv.body; b.textContent = 'جاري التحميل...';
    var r = await sb.rpc('my_invite'); b.innerHTML = '';
    if (r.error || !r.data) { b.appendChild(el('div', 'yl-cd', 'لازم تطلب رحلة وحدة على الأقل لتاخد كود دعوة.')); return; }
    var d = r.data, pct = d.percent || 20;
    var top = el('div', 'yl-cd'); top.style.textAlign = 'center';
    // النص من إعدادات الإدارة
    var txt = 'ابعت كودك لأصحابك. صاحبك بياخد خصم على أول رحلة، وإنت بتاخد خصم لما يخلّص رحلته الأولى.';
    try { var cfg = await sb.from('app_config').select('value').eq('key', 'invite_reward_text').maybeSingle(); if (cfg.data && cfg.data.value) txt = cfg.data.value; } catch (e) {}
    top.append(el('div', null, txt));
    var code = el('div', null, d.code); code.style.cssText = 'font:800 30px Cairo,sans-serif;letter-spacing:4px;color:var(--brand);margin:10px 0;direction:ltr';
    var sh = el('button', 'yl-bt', 'شارك كودي'); sh.type = 'button';
    sh.onclick = function () {
      var url = location.origin + location.pathname, text = 'جرّب يلا توصيله، وادخل كود الدعوة ' + d.code + ' من القائمة ← "ادعُ أصحابك" وبتاخد خصم ' + pct + '% على أول رحلة 🚕 ' + url;
      if (navigator.share) navigator.share({ title: 'يلا توصيله', text: text }).catch(function () {}); else window.open('https://wa.me/?text=' + encodeURIComponent(text), '_blank');
    };
    top.append(code, sh, el('div', null, 'صحابك اللي سجّلوا بكودك: ' + (d.friends || 0)));
    b.appendChild(top);
    function codeCard(title, c) {
      var x = el('div', 'yl-cd'); x.style.cssText += ';display:flex;align-items:center;gap:10px';
      var t = el('div'); t.style.flex = '1'; t.append(el('b', null, title)); var cc = el('div', null, c); cc.style.direction = 'ltr'; cc.style.textAlign = 'right'; t.appendChild(cc);
      var u = el('button', 'yl-bt g', 'استعمله'); u.type = 'button'; u.style.cssText = 'width:auto;padding:8px 14px;font-size:14px';
      u.onclick = function () { iv.close(); setTimeout(function () { if (window.usePromoCode) usePromoCode(c); if (window.toast) toast('حدد وجهتك، والكود محطوط'); }, 200); };
      x.append(t, u); b.appendChild(x);
    }
    if (d.welcome) codeCard('كود الترحيب تبعك', d.welcome);
    (d.rewards || []).forEach(function (w) { if (!w.used) codeCard('مكافأة دعوة', w.code); });
    if (!d.welcome) {
      var f = el('div', 'yl-cd'); f.appendChild(el('b', null, 'عندك كود من صاحبك؟'));
      var i = document.createElement('input'); i.maxLength = 10; i.placeholder = 'اكتب الكود'; i.setAttribute('aria-label', 'كود الدعوة');
      i.style.cssText = 'display:block;width:100%;box-sizing:border-box;margin:8px 0;padding:12px;border:1.5px solid var(--line);border-radius:12px;font:700 16px Cairo,sans-serif;direction:ltr;text-transform:uppercase';
      var er = el('div', 'yl-er'), go = el('button', 'yl-bt g', 'فعّل الكود'); go.type = 'button';
      go.onclick = async function () {
        if (!i.value.trim()) return;
        go.disabled = true; var x = await ylUseInvite(i.value); go.disabled = false;
        if (x.error) { er.textContent = x.error; return; }
        if (window.toast) toast('تم! عندك خصم على أول رحلة 🎉'); drawInvite();
      };
      f.append(i, er, go); b.appendChild(f);
    }
  }
  p.querySelector('#mInvite').onclick = function () { iv.open(); drawInvite(); };

  // شكوى أو غرض منسي
  var cp = page('complain', 'شكوى أو غرض منسي');
  p.querySelector('#mComplain').onclick = async function () {
    cp.open(); var b = cp.body; b.innerHTML = '';
    var kinds = ['نسيت غرض بالسيارة', 'مشكلة مع الكابتن', 'مشكلة بالسعر', 'مشكلة بالتطبيق', 'شي ثاني'], kind = null;
    var trips = await sb.rpc('my_customer_trips'), last = (trips.data || []).filter(function (t) { return t.status === 'finished' && t.trip_id; })[0];
    b.appendChild(el('div', 'yl-fl', 'شو المشكلة؟'));
    var g = el('div'); g.style.cssText = 'display:flex;flex-wrap:wrap;gap:8px;margin-bottom:12px';
    kinds.forEach(function (k) {
      var x = el('button', 'yl-bt g', k); x.type = 'button'; x.style.cssText = 'width:auto;padding:8px 14px;font-size:14px;border:1.5px solid transparent';
      x.onclick = function () { kind = k; g.querySelectorAll('button').forEach(function (y) { y.style.borderColor = y === x ? 'var(--brand)' : 'transparent'; }); };
      g.appendChild(x);
    });
    b.appendChild(g);
    var t = document.createElement('textarea'); t.maxLength = 1000; t.placeholder = 'احكيلنا شو صار (مثلاً: نسيت شنطة سودا بالمقعد الخلفي)'; t.setAttribute('aria-label', 'تفاصيل الشكوى');
    t.style.cssText = 'display:block;width:100%;box-sizing:border-box;min-height:110px;padding:12px;border:1.5px solid var(--line);border-radius:12px;font:600 15px Cairo,sans-serif;margin-bottom:10px;outline:0';
    b.appendChild(t);
    var lt = null;
    if (last) { lt = el('label', 'yl-fl'); var cbx = document.createElement('input'); cbx.type = 'checkbox'; cbx.checked = true; cbx.style.cssText = 'width:auto;display:inline;margin-left:8px';
      lt.append(cbx, document.createTextNode('عن آخر رحلة: ' + (last.dest_name || 'بدون وجهة') + ' · ' + new Date(last.at).toLocaleDateString((window.ylLang === 'en' ? 'en-GB' : 'ar-SY-u-nu-latn')))); lt.cb = cbx; b.appendChild(lt); }
    var er = el('div', 'yl-er'), go = el('button', 'yl-bt', 'إرسال'); go.type = 'button';
    b.append(er, go);
    go.onclick = async function () {
      if (!kind) { er.textContent = 'اختار نوع المشكلة'; return; }
      if (t.value.trim().length < 5) { er.textContent = 'اكتب شوي تفاصيل'; return; }
      go.disabled = true;
      var r = await sb.rpc('send_complaint', { p_app: 'passenger', p_kind: kind, p_body: t.value, p_trip: lt && lt.cb.checked ? last.trip_id : null });
      go.disabled = false;
      if (r.error) { er.textContent = /too_many/.test(r.error.message) ? 'بعتت شكاوي كثير اليوم، تواصل مع خدمة العملاء' : 'ما انبعتت، جرّب كمان مرة'; return; }
      b.innerHTML = '';
      var ok = el('div', 'yl-cd', 'وصلتنا رسالتك، رقمها ' + r.data + '. رح نتواصل معك بأقرب وقت.'); b.appendChild(ok);
      var mine = await sb.from('complaints').select('id,kind,status,admin_note,at').order('at', { ascending: false }).limit(10);
      (mine.data || []).forEach(function (c) { var d = el('div', 'yl-cd', '#' + c.id + ' · ' + c.kind + ' · ' + (c.status === 'closed' ? 'انحلّت' : 'عم نشتغل عليها') + (c.admin_note ? '\nرد الإدارة: ' + c.admin_note : '')); d.style.whiteSpace = 'pre-line'; b.appendChild(d); });
    };
  };

  // الكباتن اللي حظرهم
  var bl = page('blocked', 'كباتن حظرتهم');
  async function drawBlocked() {
    var b = bl.body; b.textContent = 'جاري التحميل...';
    var r = await sb.rpc('my_blocked_captains'); b.innerHTML = '';
    if (r.error) { b.textContent = 'ما قدرنا نجيب القائمة'; return; }
    if (!(r.data || []).length) { b.appendChild(el('div', 'yl-cd', 'ما حظرت حدا. لما تقيّم كابتن فيك تختار "ما بدي هالكابتن مرة ثانية".')); return; }
    r.data.forEach(function (d) {
      var c = el('div', 'yl-cd'); c.style.cssText += ';display:flex;align-items:center;gap:12px';
      var tx = el('div'); tx.style.flex = '1'; tx.append(el('b', null, d.name || 'كابتن'), el('div', null, d.car || ''));
      var u = el('button', 'yl-bt g', 'فك الحظر'); u.style.cssText = 'width:auto;padding:8px 14px;font-size:14px';
      u.onclick = async function () { u.disabled = true; var x = await sb.rpc('unblock_captain', { p_driver: d.driver_id }); if (x.error) { u.disabled = false; return; } if (window.toast) toast('انفك الحظر ✅'); drawBlocked(); };
      c.append(tx, u); b.appendChild(c);
    });
  }
  p.querySelector('#mBlocked').onclick = function () { bl.open(); drawBlocked(); };

  // حذف الحساب
  pf.body.querySelector('#pfDel').onclick = function () {
    if (!window.ylSheet) return;
    var s = ylSheet('حذف حسابي');
    var t = el('p', null, 'حسابك رح يتوقف هلأ، ومنمسح معلوماتك الشخصية خلال 30 يوم. ما فيك ترجع عنه بعدين.');
    t.style.cssText = 'margin:0 0 12px;font:600 15px Cairo,sans-serif;color:var(--muted)';
    var y = el('button', 'yl-bt', 'أكيد، احذف حسابي'); y.style.background = '#b91c1c';
    var n = el('button', 'yl-bt g', 'لا، رجوع'); n.style.marginTop = '8px';
    n.onclick = s.close;
    y.onclick = async function () {
      y.disabled = true;
      var r = await sb.rpc('request_account_deletion', { p_app: 'passenger', p_reason: null });
      if (r.error) { y.disabled = false; if (window.toast) toast('ما زبط، جرّب كمان مرة'); return; }
      s.close(); if (window.ylPushOff) await ylPushOff(); await safeSignOut(); wipeLocal(); await ylMsg('انحذف حسابك. شكراً إنك جرّبت يلا توصيله.'); location.reload();
    };
    s.c.append(t, y, n);
  };

  // الإعدادات: وضع ليلي، خط أكبر، توفير الإنترنت
  var sp = page('settings', 'الإعدادات');
  function drawSettings() {
    var b = sp.body; b.innerHTML = '';
    function toggle(label, sub, on, f) {
      var c = el('label', 'yl-cd'); c.style.cssText += ';display:flex;align-items:center;gap:12px;cursor:pointer';
      var tx = el('div'); tx.style.flex = '1'; tx.append(el('b', null, label)); var sm = el('div', null, sub); sm.style.cssText = 'color:var(--muted);font-size:13px'; tx.appendChild(sm);
      var i = document.createElement('input'); i.type = 'checkbox'; i.checked = on; i.style.cssText = 'width:24px;height:24px;accent-color:var(--brand)';
      i.onchange = function () { f(i.checked); };
      c.append(tx, i); b.appendChild(c);
    }
    var P = window.ylPrefs;
    if (!P) return;
    b.appendChild(el('div', 'yl-fl', 'الشكل'));
    var d = el('div', 'yl-cd'); d.appendChild(el('b', null, 'الوضع الليلي'));
    var g = el('div'); g.style.cssText = 'display:flex;gap:8px;margin-top:8px';
    [['off', 'نهاري'], ['on', 'ليلي'], ['auto', 'حسب الموبايل']].forEach(function (o) {
      var x = el('button', 'yl-bt g', o[1]); x.type = 'button'; x.style.cssText = 'flex:1;padding:10px 6px;font-size:14px;border:1.5px solid ' + ((P.get('dark') || 'off') === o[0] ? 'var(--brand)' : 'transparent');
      x.onclick = function () { P.set('dark', o[0]); drawSettings(); };
      g.appendChild(x);
    });
    d.appendChild(g); b.appendChild(d);
    toggle('خط أكبر', 'الكتابة والأزرار أكبر وأوضح', !!P.get('big'), function (v) { P.set('big', v); });
    b.appendChild(el('div', 'yl-fl', 'اللغة'));
    var lg = el('div', 'yl-cd'); var lgr = el('div'); lgr.style.cssText = 'display:flex;gap:8px';
    [['ar', 'عربي'], ['en', 'English']].forEach(function (o) {
      var x = el('button', 'yl-bt g', o[1]); x.type = 'button'; x.setAttribute('data-nolang', '1'); x.style.cssText = 'flex:1;padding:10px 6px;font-size:14px;border:1.5px solid ' + ((window.ylLang || 'ar') === o[0] ? 'var(--brand)' : 'transparent');
      x.onclick = function () { if ((window.ylLang || 'ar') !== o[0] && window.setLang) window.setLang(o[0]); };
      lgr.appendChild(x);
    });
    lg.appendChild(lgr); b.appendChild(lg);
    b.appendChild(el('div', 'yl-fl', 'الإنترنت'));
    toggle('توفير الإنترنت', 'منحدّث السيارات القريبة أقل، وما منجيب أسماء الشوارع من النت', !!P.get('save'), function (v) { P.set('save', v); });
  }
  p.querySelector('#mSettings').onclick = function () { drawSettings(); sp.open(); };

  // خدمة العملاء
  var SUPPORT = '962781972621';
  sb.from('app_config').select('value').eq('key', 'support_phone').maybeSingle().then(function (r) { if (r.data && r.data.value) SUPPORT = r.data.value.replace(/\D/g, '').replace(/^00/, '').replace(/^0/, '963'); });
  p.querySelector('#mHelp').onclick = function () { closeMenu(); window.open('https://wa.me/' + SUPPORT, '_blank'); };

  // عن التطبيق
  var ab = page('about', 'عن يلا توصيله');
  ab.body.innerHTML = '<div style="text-align:center;margin:10px 0 18px"><img class="yl-logo" src="icon-192.png" alt="" style="object-fit:cover"><b style="font-size:20px">يلا توصيله</b><div style="color:var(--muted)">مشوارك أسهل، بسعر واضح</div></div>'
    + '<div class="yl-cd"><b>كيف بينحسب السعر؟</b><br>بتشوف السعر قبل ما تطلب، وبينحسب حسب طول الطريق. الدفع كاش للكابتن مباشرة.</div>'
    + '<div class="yl-cd"><b>الأمان</b><br>بتشوف اسم الكابتن ونوع سيارته، وبتقدر تتصل فيه أو تحكيه واتساب من شاشة الرحلة.</div>'
    + '<div style="text-align:center;color:var(--muted);font-size:12px;margin:0 0 10px">الخرائط وأسماء الأماكن: © مساهمو OpenStreetMap</div>'
    + '<a class="yl-bt g" href="terms.html" style="display:block;text-align:center;text-decoration:none;box-sizing:border-box">شروط الاستخدام والخصوصية</a>';
  p.querySelector('#mAbout').onclick = ab.open;

  // زر "نزّل التطبيق الآن / حدّث الآن"
  function refreshInstallLabel() {
    try {
      var lbl = window.ylInstallLabel && window.ylInstallLabel();
      var el = p.querySelector('#mInstall .mInstallLabel');
      if (lbl && el) el.textContent = lbl;
    } catch (e) {}
  }
  p.querySelector('#mInstall').onclick = function () { closeMenu(); if (window.ylInstallClick) ylInstallClick(); };
  // تحديث التسمية (نزّل vs حدّث) عند فتح القائمة
  var btn = document.querySelector('#mb');
  if (btn) btn.addEventListener('click', function () { setTimeout(refreshInstallLabel, 0); });

  // خروج أو حذف حساب: منمسح الأماكن المحفوظة من الموبايل (ما تروح لحساب تاني يفوت بعدين)
  function wipeLocal() { ['yl_saved', 'yl_saved_names', 'yl_recent', 'yl_pn'].forEach(function (k) { try { localStorage.removeItem(k); } catch (e) {} }); }
  // النت مقطوع: signOut بيفشل قبل ما يمسح الجلسة المحلية، فالموبايل بيضل مسجَّل دخول — منمسحها محلياً بكل الأحوال
  async function safeSignOut() {
    var r = null;
    try { r = await sb.auth.signOut(); } catch (e) { r = { error: e }; }
    if (r && r.error) {
      try { await sb.auth.signOut({ scope: 'local' }); } catch (e) {}
      try { localStorage.removeItem('yl-passenger-auth'); } catch (e) {}
    }
  }
  p.querySelector('#lo').onclick = async function () {
    if (window.ylPushOff) await ylPushOff();
    await safeSignOut(); wipeLocal();
    closeMenu();
    location.reload();
  };

  function show(session) {
    window._ylUser = session ? session.user : null;
    b.style.display = session ? 'block' : 'none';
    var m = meta();
    var first = m.first_name || (m.name || '').split(' ')[0] || '';
    var full = m.name || ((m.first_name || '') + ' ' + (m.last_name || '')).trim();
    p.querySelector('#mn').textContent = full || 'أهلاً فيك 👋';
    p.querySelector('#mph').textContent = m.phone || (session ? session.user.email : '');
    p.querySelector('#mav').textContent = first ? first.charAt(0) : '👤';
  }
  sb.auth.getSession().then(function (r) { show(r.data.session); });
  sb.auth.onAuthStateChange(function (ev, session) { show(session); });
})();

(function () {
  if (window.Back) return; // dialog.js بيعرّفه (مع حارس الخروج من الشاشة الرئيسية)
  var stack = [], skip = 0, byBack = false;
  window.Back = {
    push: function (name, close) {
      stack.push({ n: name, c: close });
      history.pushState({ b: 1 }, '');
    },
    swap: function (oldName, name, close) {
      for (var i = stack.length - 1; i >= 0; i--) {
        if (stack[i].n === oldName) { stack[i] = { n: name, c: close }; return; }
      }
      this.push(name, close);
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
