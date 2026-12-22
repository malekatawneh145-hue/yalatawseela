// تفاصيل الطلب: عدد الركاب والشنط، ملاحظة للكابتن، الطلب لشخص تاني، وتأكيد مكان الانطلاق
(function(){
 var go=document.getElementById('go');if(!go)return;
 var X=window.orderExtras={passengers:1,bags:0,note:'',rider_name:'',rider_phone:''};
 var css=document.createElement('style');
 css.textContent='#ylEx{margin:0 0 8px;font-family:Cairo,sans-serif}body.ride-on #ylEx{display:none}'+
  '#ylEx>button{width:100%;display:flex;align-items:center;gap:8px;background:none;border:0;border-radius:0;padding:4px 0;min-height:40px;font:700 14px Cairo,sans-serif;color:var(--brand,#0B5D2E);cursor:pointer;text-align:right}'+
  '#ylEx>button span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}#ylEx>button i{font-style:normal;display:grid;color:var(--brand,#0B5D2E)}'+
  '.ylSh{position:fixed;inset:0;z-index:100002;background:rgba(10,40,20,.35);display:flex;align-items:flex-end;justify-content:center;font-family:Cairo,sans-serif;direction:rtl}'+
  '.ylSh .c{background:#fff;width:100%;max-width:480px;border-radius:22px 22px 0 0;padding:18px 18px calc(18px + env(safe-area-inset-bottom));max-height:88vh;overflow:auto;animation:ylShIn .22s ease-out}'+
  '@keyframes ylShIn{from{transform:translateY(40px);opacity:0}to{transform:none;opacity:1}}'+
  '.ylSh h3{margin:0 0 12px;font-size:18px}.ylSh .rw{display:flex;align-items:center;justify-content:space-between;padding:10px 0;border-bottom:1px solid var(--line,#E3E9E5)}'+
  '.ylSh .st{display:flex;align-items:center;gap:12px}.ylSh .st button{width:38px;height:38px;border-radius:50%;border:1.5px solid var(--line,#DCE4DF);background:#fff;font:700 20px Cairo;color:var(--brand,#0B5D2E);cursor:pointer}'+
  '.ylSh .st b{min-width:18px;text-align:center;font-size:17px}'+
  '.ylSh textarea,.ylSh input[type=text],.ylSh input[type=tel]{width:100%;box-sizing:border-box;border:1.5px solid var(--line,#DCE4DF);border-radius:12px;padding:10px 12px;font:600 15px Cairo,sans-serif;margin-top:8px}'+
  '.ylSh textarea{min-height:64px;resize:vertical}.ylSh label.ck{display:flex;align-items:center;gap:8px;padding:12px 0 4px;font-weight:700}'+
  '.ylSh .ok{width:100%;height:50px;border:0;border-radius:14px;background:var(--brand,#0B5D2E);color:#fff;font:700 17px Cairo;margin-top:14px;cursor:pointer}'+
  '.ylSh .sec{width:100%;height:48px;border:1.5px solid var(--line,#DCE4DF);border-radius:14px;background:#fff;color:var(--ink,#151816);font:700 16px Cairo;margin-top:8px;cursor:pointer}'+
  '.ylSh .er{color:#b42318;font-size:13px;min-height:18px}.ylSh .mut{color:var(--muted,#5E6862);font-size:14px}';
 document.head.appendChild(css);
 var box=document.createElement('div');box.id='ylEx';
 var promo=document.getElementById('ylPromo');
 go.parentNode.insertBefore(box,promo||go);
 function summary(){
  var t=[];
  if(X.rider_name)t.push('لـ '+X.rider_name);
  if(X.note)t.push('ملاحظة: '+X.note);
  return t.length?t.join(' · '):'ملاحظة للكابتن أو طلب لشخص ثاني';
 }
 function paint(){box.innerHTML='';var b=document.createElement('button');b.type='button';b.setAttribute('aria-label',summary());
  var i=document.createElement('i');i.innerHTML=ylIco('note',20);var s=document.createElement('span');s.textContent=summary();b.append(i,s);b.onclick=open;box.appendChild(b);}
 window.ylSheet=function(title){
  var w=document.createElement('div');w.className='ylSh';w.setAttribute('role','dialog');w.setAttribute('aria-label',title);
  var c=document.createElement('div');c.className='c';var h=document.createElement('h3');h.textContent=title;c.appendChild(h);w.appendChild(c);
  w.onclick=function(e){if(e.target===w)w.remove();};document.body.appendChild(w);return {w:w,c:c,close:function(){w.remove();}};
 };
 function stepper(c,label,key,min,max){
  var r=document.createElement('div');r.className='rw';var l=document.createElement('b');l.textContent=label;
  var st=document.createElement('div');st.className='st';
  var m=document.createElement('button');m.type='button';m.textContent='−';m.setAttribute('aria-label','أقل');
  var v=document.createElement('b');v.textContent=X[key];
  var p=document.createElement('button');p.type='button';p.textContent='+';p.setAttribute('aria-label','أكتر');
  m.onclick=function(){if(T[key]>min)v.textContent=--T[key];};p.onclick=function(){if(T[key]<max)v.textContent=++T[key];};
  st.append(p,v,m);r.append(l,st);c.appendChild(r);
 }
 var T;
 function open(){
  T=Object.assign({},X);
  var s=ylSheet('ملاحظة أو طلب لشخص ثاني'),c=s.c;
  var nl=document.createElement('div');nl.innerHTML='<b>ملاحظة للكابتن</b>';
  var nt=document.createElement('textarea');nt.maxLength=200;nt.placeholder='مثلاً: أنا قدام الصيدلية';nt.value=X.note;nl.appendChild(nt);c.appendChild(nl);
  var ck=document.createElement('label');ck.className='ck';var cb=document.createElement('input');cb.type='checkbox';cb.checked=!!X.rider_name;
  ck.append(cb,document.createTextNode('الطلب لشخص تاني'));c.appendChild(ck);
  var fo=document.createElement('div');fo.style.display=cb.checked?'block':'none';
  var rn=document.createElement('input');rn.type='text';rn.placeholder='اسم الراكب';rn.maxLength=60;rn.value=X.rider_name;
  var rp=document.createElement('input');rp.type='tel';rp.placeholder='رقم موبايل الراكب 09XXXXXXXX';rp.value=X.rider_phone;
  var hint=document.createElement('div');hint.className='mut';hint.textContent='الكابتن رح يتواصل مع الراكب على هالرقم';
  fo.append(rn,rp,hint);c.appendChild(fo);cb.onchange=function(){fo.style.display=cb.checked?'block':'none';};
  var er=document.createElement('div');er.className='er';c.appendChild(er);
  var ok=document.createElement('button');ok.type='button';ok.className='ok';ok.textContent='حفظ';c.appendChild(ok);
  ok.onclick=function(){
   T.note=nt.value.trim();
   if(cb.checked){
    var ph=window.normSyPhone?normSyPhone(rp.value):rp.value.trim();
    if(!rn.value.trim())return er.textContent='اكتب اسم الراكب';
    if(!ph)return er.textContent='اكتب رقم سوري صحيح مثل 0944123456';
    T.rider_name=rn.value.trim();T.rider_phone=ph;
   }else{T.rider_name='';T.rider_phone='';}
   Object.assign(X,T);paint();s.close();
  };
 }
 window.resetOrderExtras=function(){Object.assign(X,{passengers:1,bags:0,note:'',rider_name:'',rider_phone:''});paint();};
 // تأكيد مكان الانطلاق قبل الطلب
 window.confirmPickup=function(name){return new Promise(function(done){
  var s=ylSheet('تأكيد مكان الانطلاق'),c=s.c;
  var p=document.createElement('p');p.style.cssText='margin:0 0 4px;font-size:16px';p.textContent='الكابتن رح يجي لعند:';
  var b=document.createElement('b');b.style.cssText='display:block;font-size:18px;margin-bottom:6px';b.textContent=name||'موقعك الحالي';var ll=window.pickupLatLng;if(window.realPlaceName&&ll){if(/^(موقعي الحالي|موقعك الحالي)$/.test(b.textContent))b.textContent=window.nearHood?nearHood(ll[0],ll[1]):b.textContent;realPlaceName(name,ll[0],ll[1]).then(function(n){if(n)b.textContent=n;});}
  var ok=document.createElement('button');ok.type='button';ok.className='ok';ok.textContent='أكيد، اطلب';
  var ch=document.createElement('button');ch.type='button';ch.className='sec';ch.textContent='غيّر مكان الانطلاق';
  c.append(p,b,ok,ch);
  ok.onclick=function(){s.close();done(true);};
  ch.onclick=function(){s.close();done(false);var i=document.getElementById('pickupInput');if(i){i.focus();if(i.click)i.click();}};
  s.w.onclick=function(e){if(e.target===s.w){s.close();done(false);}};
 });};
 paint();
})();
