const SUPABASE_URL = 'https://lwlnavdeagdosnmbjiyr.supabase.co';
const SUPABASE_KEY = 'sb_publishable_ypeV9zEHKCUhDEq2_EmLqA_qVZxtlRY';
// كل تطبيق إله تسجيل دخول لحاله (التطبيقين على نفس الموقع، وكانوا يتشاركوا الدخول)
(function () {
  var NEW = 'yl-passenger-auth', OLD = 'sb-lwlnavdeagdosnmbjiyr-auth-token';
  try {
    if (!localStorage.getItem(NEW) && localStorage.getItem(OLD)) {
      var s = JSON.parse(localStorage.getItem(OLD)), m = (s && s.user && s.user.user_metadata) || {};
      if (m.role !== 'driver') localStorage.setItem(NEW, localStorage.getItem(OLD));
    }
  } catch (e) {}
})();
window.sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { storageKey: 'yl-passenger-auth' } });
