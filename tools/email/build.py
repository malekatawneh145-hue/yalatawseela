#!/usr/bin/env python3
"""إيميلات الدخول (Supabase Auth) بهوية يلا توصيله.
python3 tools/email/build.py <رقم الدعم> > /tmp/email.json   ثم PATCH /v1/projects/<ref>/config/auth
- التطبيقين بيطلبوا **رمز** ({{ .Token }}) بالتسجيل ونسيان كلمة السر، فلازم يضل بالقالب.
- إيميل التسجيل بلا رابط عن قصد: برامج الإيميل (Outlook مثلاً) بتفتح الروابط لحالها للفحص، وهيك الرمز بينحرق قبل ما ينكتب.
- قوالب Supabase ما بتقرأ من قاعدة البيانات: إذا تغيّر رقم الدعم من اللوحة، شغّل هالملف بالرقم الجديد وطبّقه."""
import json, re, sys
digits = re.sub(r'\D', '', sys.argv[1]); assert 10 <= len(digits) <= 15, 'رقم غلط'
show = '+' + digits
SITE = 'https://malekatawneh145-hue.github.io/yalatawseela/'
F = "font-family:Tahoma,Arial,sans-serif;"
def code(): return f'<div dir="ltr" style="{F}font-size:34px;font-weight:bold;letter-spacing:6px;color:#0B5D2E;background:#E7F1EB;border-radius:14px;padding:16px 8px;text-align:center;margin:18px 0">{{{{ .Token }}}}</div>'
def btn(t): return f'<div style="text-align:center;margin:20px 0"><a href="{{{{ .ConfirmationURL }}}}" style="{F}display:inline-block;background:#0B5D2E;color:#ffffff;font-size:17px;font-weight:bold;text-decoration:none;border-radius:14px;padding:14px 34px">{t}</a></div>'
def p(t, small=False): return f'<p style="{F}margin:0 0 10px;font-size:{"14px" if small else "16px"};line-height:1.8;color:{"#5B6B62" if small else "#1A2B21"}">{t}</p>'
def page(title, body):
    return f'''<div dir="rtl" lang="ar" style="background:#F4F7F5;padding:24px 12px">
<table role="presentation" align="center" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;margin:0 auto;background:#ffffff;border-radius:20px;border:1px solid #E1E9E4">
<tr><td style="background:#0B5D2E;border-radius:20px 20px 0 0;padding:18px;text-align:center"><img src="{SITE}icon-192.png" width="56" height="56" alt="" style="border-radius:14px;vertical-align:middle"><span style="{F}font-size:22px;font-weight:bold;color:#ffffff;vertical-align:middle">&nbsp;&nbsp;يلا توصيله</span></td></tr>
<tr><td dir="rtl" style="padding:24px 22px;text-align:right"><h2 style="{F}margin:0 0 12px;font-size:20px;color:#1A2B21">{title}</h2>{body}{p('فريق يلا توصيله')}</td></tr>
<tr><td dir="rtl" style="padding:16px 22px;border-top:1px solid #E1E9E4;text-align:center">{p('محتاج مساعدة؟ احكي معنا', True)}<a href="https://wa.me/{digits}" style="{F}font-size:18px;font-weight:bold;color:#0B5D2E;text-decoration:none"><span dir="ltr">{show}</span></a></td></tr>
</table></div>'''
IGN = p('إذا مش إنت اللي طلبت، تجاهل هالإيميل وما بيصير شي.', True)
HOUR = 'الرمز بيشتغل ساعة وحدة، ولا تعطيه لحدا.'
T = {
 'confirmation': ('تأكيد حسابك بيلا توصيله', page('أهلاً فيك بيلا توصيله', p('لتأكيد حسابك، انسخ هالرمز وارجع للتطبيق والصقه:') + code() + p(HOUR, True) + IGN)),
 'recovery': ('رمز تغيير كلمة السر · يلا توصيله', page('تغيير كلمة السر', p('انسخ هالرمز وارجع للتطبيق والصقه:') + code() + p(HOUR, True) + p('مش قادر تكتب الرمز؟ <a href="{{ .ConfirmationURL }}" style="color:#0B5D2E;font-weight:bold">غيّرها من هون</a>', True) + IGN)),
 'reauthentication': ('رمز التأكيد · يلا توصيله', page('رمز التأكيد', p('اكتب هالرمز بالتطبيق لتأكيد إنك صاحب الحساب:') + code() + p(HOUR, True) + IGN)),
 'magic_link': ('الدخول لحسابك بيلا توصيله', page('الدخول لحسابك', p('اكبس الزر لتدخل على حسابك. الرابط بيشتغل مرة وحدة.') + btn('ادخل على حسابي') + IGN)),
 'email_change': ('تأكيد إيميلك الجديد · يلا توصيله', page('تأكيد الإيميل الجديد', p('طلبت تغيّر إيميل حسابك لـ <b dir="ltr">{{ .NewEmail }}</b>. اكبس الزر لتأكيده:') + btn('أكّد الإيميل') + IGN)),
 'invite': ('دعوة لتطبيق يلا توصيله', page('وصلتك دعوة', p('انعملك حساب بيلا توصيله. اكبس الزر لتفعّله:') + btn('فعّل حسابي') + IGN)),
}
out = {'smtp_sender_name': 'يلا توصيله'}
for k, (s, h) in T.items(): out['mailer_subjects_' + k] = s; out[f'mailer_templates_{k}_content'] = h
json.dump(out, sys.stdout, ensure_ascii=False, indent=1)
