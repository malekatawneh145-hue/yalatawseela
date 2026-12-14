const SUPABASE_URL = 'https://lwlnavdeagdosnmbjiyr.supabase.co';
const SUPABASE_KEY = 'sb_publishable_ypeV9zEHKCUhDEq2_EmLqA_qVZxtlRY';
window.sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
sb.auth.getSession().then(r => alert(r.error ? 'خطأ: ' + r.error.message : 'الاتصال شغال ✅'));
