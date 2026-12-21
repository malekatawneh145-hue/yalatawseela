#!/usr/bin/env python3
"""بيحط بأول index.html قائمة بكل ملفات الصفحة، حتى المتصفح يحمّلهم سوا.
ليش: وجود الـ CSP بوسم meta بيوقّف التحميل المسبق بكروم، فكل ملف كان يستنى اللي قبله (20 ثانية على نت ضعيف).
لازم ينشغل بعد أي تغيير برقم نسخة:  python3 tools/preload.py index.html [ملفات زيادة...]
مع --check بس بيفحص إنه القائمة محدّثة."""
import re, sys
args = [a for a in sys.argv[1:] if a != '--check']
p, extra = args[0], args[1:]
s = open(p, encoding='utf-8').read()
A, B = '<!--preload-->', '<!--/preload-->'
clean = re.sub(re.escape(A) + '.*?' + re.escape(B), '', s, flags=re.S)
kind = lambda u: {'js': 'script', 'css': 'style', 'webp': 'image'}[u.split('?')[0].rsplit('.', 1)[1]]
splash = re.findall(r'url\((splash\.webp[^)]*)\)', clean)[:1]
urls = splash + re.findall(r'<link rel="stylesheet" href="([^"]+)"', clean) + re.findall(r'<script src="([^"]+)"', clean) + extra
tags = ''.join('<link rel="preload" as="%s" href="%s"%s>' % (kind(u), u, ' fetchpriority="high"' if u in splash else '') for u in dict.fromkeys(urls))
m = re.search(r'<meta http-equiv="Content-Security-Policy"[^>]*>', clean)
new = clean[:m.end()] + A + tags + B + clean[m.end():]
if '--check' in sys.argv: sys.exit(0 if new == s else 'قائمة preload قديمة: ' + p)
open(p, 'w', encoding='utf-8').write(new); print(p, tags.count('<link'))
