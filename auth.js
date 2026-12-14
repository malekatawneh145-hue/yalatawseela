(function () {
  var O = '#ff8800';
  var css = '#ab{position:fixed;inset:0;z-index:9999;background:#fff;display:flex;align-items:center;justify-content:center;direction:rtl;font-family:sans-serif}'
    + '#ab .w{width:100%;max-width:420px;padding:24px}'
    + '#ab h2{text-align:center;margin:0 0 20px}'
    + '#ab input{width:100%;box-sizing:border-box;padding:16px;margin-bottom:12px;border:1px solid #ccc;border-radius:16px;font-size:17px;text-align:center}'
    + '#ab button{width:100%;padding:16px;margin-bottom:12px;border-radius:16px;font-size:18px;cursor:pointer;border:1px solid ' + O + ';background:#fff;color:' + O + '}'
    + '#ab button.p{background:' + O + ';color:#fff}'
    + '#ab .m{color:#d00;text-align:center;min-height:22px;margin-bottom:8px;font-size:15px}';
  var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  var box = document.createElement('div'); box.id = 'ab';
  document.body.appendChild(box);
  var sb = window.sb, S = {};

  function inp(id, ph, type) { return '<input id="' + id + '" placeholder="' + ph + '" type="' + (type || 'text') + '">'; }
  function $(id) { return box.querySelector('#' + id); }
  function msg(t, ok) { var m = $('m'); m.textContent = t; m.style.color = ok ? '#080' : '#d00'; }
  function view(title, html) {
    box.innerHTML = '<div class="w"><h2>' + title + '</h2>' + html + '<div class="m" id="m"></div></div>';
  }

  function login() {
    view('🚕 يلا توصيله',
      inp('e', 'الإيميل', 'email') + inp('p', 'كلمة السر', 'password')
      + '<button class="p" id="go">دخول</button><button id="new">إنشاء حساب جديد</button>');
    $('go').onclick = async function () {
      var r = await sb.auth.signInWithPassword({ email: $('e').value.trim(), password: $('p').value });
      if (r.error) msg(r.error.message); else box.style.display = 'none';
    };
    $('new').onclick = signup;
  }

  function signup() {
    view('إنشاء حساب',
      inp('fn', 'الاسم الأول') + inp('ln', 'الاسم الثاني') + inp('e', 'الإيميل', 'email')
      + '<button class="p" id="go">إرسال كود التأكيد</button><button id="back">رجوع</button>');
    $('back').onclick = login;
    $('go').onclick = async function () {
      S.fn = $('fn').value.trim(); S.ln = $('ln').value.trim(); S.email = $('e').value.trim();
      if (!S.fn || !S.ln || !S.email) return msg('عبّي كل الحقول');
      msg('جاري الإرسال...', true);
      var r = await sb.auth.signInWithOtp({ email: S.email, options: { shouldCreateUser: true, data: { first_name: S.fn, last_name: S.ln } } });
      if (r.error) msg(r.error.message); else code();
    };
  }

  function code() {
    view('كود التأكيد',
      '<p style="text-align:center">وصل كود على<br><b>' + S.email + '</b></p>'
      + inp('c', 'اكتب الكود') + '<button class="p" id="go">تأكيد</button><button id="back">رجوع</button>');
    $('back').onclick = signup;
    $('go').onclick = async function () {
      var r = await sb.auth.verifyOtp({ email: S.email, token: $('c').value.trim(), type: 'email' });
      if (r.error) msg('الكود غلط أو منتهي'); else password();
    };
  }

  function password() {
    view('كلمة السر الجديدة',
      inp('p1', 'كلمة السر (6 أحرف على الأقل)', 'password') + inp('p2', 'تأكيد كلمة السر', 'password')
      + '<button class="p" id="go">حفظ ودخول</button>');
    $('go').onclick = async function () {
      var a = $('p1').value, b = $('p2').value;
      if (a.length < 6) return msg('كلمة السر لازم 6 أحرف على الأقل');
      if (a !== b) return msg('كلمتا السر غير متطابقتين');
      var r = await sb.auth.updateUser({ password: a });
      if (r.error) msg(r.error.message); else box.style.display = 'none';
    };
  }

  sb.auth.getSession().then(function (r) {
    if (r.data.session) box.style.display = 'none'; else login();
  });
})();
