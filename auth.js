(function () {
  function init() {
    var box = document.createElement('div');
    box.style.cssText = 'position:fixed;inset:0;z-index:9998;background:#fff;display:none;flex-direction:column;justify-content:center;gap:12px;padding:24px;direction:rtl;text-align:center';
    box.innerHTML =
      '<h2 style="margin:0">يلا توصيله 🚕</h2>' +
      '<input id="a-email" type="email" dir="ltr" placeholder="الإيميل" style="padding:14px;font-size:18px;border:1px solid #ccc;border-radius:12px;text-align:center">' +
      '<input id="a-pass" type="password" dir="ltr" placeholder="كلمة السر (6 أحرف على الأقل)" style="padding:14px;font-size:18px;border:1px solid #ccc;border-radius:12px;text-align:center">' +
      '<button id="a-in" style="padding:14px;font-size:18px;border:0;border-radius:12px;background:#ff8800;color:#fff">دخول</button>' +
      '<button id="a-up" style="padding:14px;font-size:18px;border:1px solid #ff8800;border-radius:12px;background:#fff;color:#ff8800">إنشاء حساب جديد</button>' +
      '<div id="a-msg" style="color:#c00;min-height:20px"></div>';
    document.body.appendChild(box);

    var email = box.querySelector('#a-email');
    var pass = box.querySelector('#a-pass');
    var msg = box.querySelector('#a-msg');

    sb.auth.getSession().then(function (r) {
      if (!r.data.session) box.style.display = 'flex';
    });

    box.querySelector('#a-in').onclick = async function () {
      msg.textContent = '';
      var r = await sb.auth.signInWithPassword({ email: email.value.trim(), password: pass.value });
      if (r.error) msg.textContent = r.error.message;
      else box.style.display = 'none';
    };

    box.querySelector('#a-up').onclick = async function () {
      msg.textContent = '';
      var r = await sb.auth.signUp({ email: email.value.trim(), password: pass.value });
      if (r.error) msg.textContent = r.error.message;
      else if (r.data.session) box.style.display = 'none';
      else msg.textContent = 'تم إنشاء الحساب. افتح إيميلك واضغط رابط التأكيد، وبعدها اضغط دخول.';
    };
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
