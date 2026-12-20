import sys,os,re,json
d,repo,rev=sys.argv[1],sys.argv[2],sys.argv[3]
ribbon=('<meta name="robots" content="noindex,nofollow">'
 '<div id="ylStg" style="position:fixed;top:0;left:50%;transform:translateX(-50%);z-index:2147483646;'
 'background:#E8A317;color:#151816;font:700 11px/1 sans-serif;padding:3px 10px 4px;border-radius:0 0 8px 8px;'
 'pointer-events:none;opacity:.92">نسخة تجربة · الطلبات حقيقية · '+rev+'</div>')
for f in os.listdir(d):
  if f.endswith('.html'):
    p=os.path.join(d,f);s=open(p,encoding='utf-8').read()
    s=s.replace('<body>','<body>'+ribbon,1) if '<body>' in s else re.sub(r'(<body[^>]*>)',lambda m:m.group(1)+ribbon,s,count=1)
    s=re.sub(r'<title>([^<]*)</title>',r'<title>تجربة · \1</title>',s,count=1)
    open(p,'w',encoding='utf-8').write(s)
for mf in ('manifest.json','admin-manifest.json'):
 p=os.path.join(d,mf)
 if os.path.exists(p):
   m=json.load(open(p,encoding='utf-8'))
   for k in ('name','short_name'):
     if k in m: m[k]=m[k]+' (تجربة)'
   m['id']=m.get('id','/'+repo+'/').rstrip('/')+'/staging/'
   json.dump(m,open(p,'w',encoding='utf-8'),ensure_ascii=False,indent=1)
p=os.path.join(d,'sw.js')
s=open(p,encoding='utf-8').read()
s2=re.sub(r"var C='(yl|cap)-v",r"var C='\1-stg-v",s,count=1); assert s2!=s; open(p,'w',encoding='utf-8').write(s2)
print(repo,'marked')
# نسخة التجربة على نفس الموقع: تسجيل دخول منفصل عن التطبيق الحقيقي (ما بتشارك الجلسة)
n=0
for f in ('supabase.js','admin.js','admin.html'):
  p=os.path.join(d,f)
  if not os.path.exists(p): continue
  s=open(p,encoding='utf-8').read()
  s2=re.sub(r"'yl-(passenger|captain|admin)-auth'",r"'yl-\1-auth-stg'",s)
  s2=s2.replace("OLD = 'sb-lwlnavdeagdosnmbjiyr-auth-token'","OLD = 'yl-no-migrate-on-staging'")
  if s2!=s: n+=1; open(p,'w',encoding='utf-8').write(s2)
assert n>=1; print(repo,'auth separated',n)
