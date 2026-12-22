// إضافات شاشة الرحلة عند الزبون:
// كرت "الكابتن وصل" بنص الشاشة، صورة الكابتن ونمرة السيارة، وقت الوصول التقريبي،
// أزرار: رسالة / شارك الرحلة / طوارئ / غيّر الوجهة
(function(){
 var css=document.createElement('style');
 css.textContent=''
  +'.yl-car{display:flex;align-items:center;gap:8px;margin:6px 0 2px;font:700 14px Cairo,sans-serif;color:var(--muted)}'
  +'.yl-plate{display:inline-block;padding:2px 10px;border:2px solid var(--ink);border-radius:8px;background:#fff;color:var(--ink);font:800 15px Cairo,sans-serif;letter-spacing:1px;direction:ltr}'
  +'.yl-eta{display:inline-block;margin-top:4px;padding:2px 10px;border-radius:999px;background:var(--brand-soft);color:var(--brand);font:800 13px Cairo,sans-serif}'
  +'.yl-av img{width:100%;height:100%;border-radius:50%;object-fit:cover}'
  +'.yl-acts button{flex:1;display:flex;align-items:center;justify-content:center;gap:6px;height:46px;padding:0;border:0;border-radius:14px;background:var(--brand);color:#fff;font:700 15px Cairo,sans-serif;cursor:pointer}'
  +'.yl-acts svg{width:19px;height:19px;flex:none}'
  +'.yl-more{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-top:10px}'
  +'.yl-more button{display:flex;flex-direction:column;align-items:center;gap:4px;padding:9px 4px;border:1px solid var(--line);border-radius:14px;background:#fff;color:var(--ink);font:700 12px Cairo,sans-serif;cursor:pointer}'
  +'.yl-more button svg{width:22px;height:22px}'
  +'.yl-more button{flex-direction:row;justify-content:center;gap:8px;font-size:14px}'
  +'.yl-sos{display:flex;align-items:center;gap:5px;margin-inline-start:auto;padding:6px 12px;border:1px solid #F3C3C7;border-radius:999px;background:var(--card);color:var(--red);font:700 13px Cairo,sans-serif;cursor:pointer}.yl-sos svg{width:18px;height:18px}'
  +'#ylArr{position:fixed;inset:0;z-index:100004;display:none;align-items:center;justify-content:center;background:rgba(0,0,0,.35);direction:rtl;font-family:Cairo,sans-serif;padding:20px}'
  +'#ylArr .c{width:100%;max-width:360px;background:#fff;border-radius:24px;padding:22px 20px 18px;text-align:center;box-shadow:0 20px 50px rgba(0,0,0,.25);animation:ylPop .22s ease-out}'
  +'@keyframes ylPop{from{transform:scale(.92);opacity:0}to{transform:none;opacity:1}}'
  +'#ylArr .ic{width:64px;height:64px;margin:0 auto 10px;border-radius:50%;background:var(--brand-soft);color:var(--brand);display:grid;place-items:center}'
  +'#ylArr .ic svg{width:32px;height:32px}'
  +'#ylArr h3{margin:0 0 4px;font:800 21px Cairo,sans-serif;color:var(--ink)}'
  +'#ylArr p{margin:0 0 12px;font:600 15px Cairo,sans-serif;color:var(--muted)}'
  +'#ylArr .veh{display:flex;align-items:center;justify-content:center;gap:10px;flex-wrap:wrap;margin:0 0 16px;font:700 15px Cairo,sans-serif;color:var(--ink)}'
  +'#ylArr .acts{display:flex;gap:8px;margin:0 0 10px}#ylArr .acts>*{flex:1;display:flex;align-items:center;justify-content:center;gap:6px;height:46px;border:1.5px solid var(--line);border-radius:14px;background:#fff;color:var(--ink);font:800 15px Cairo,sans-serif;text-decoration:none;cursor:pointer}#ylArr .acts svg{width:20px;height:20px}'
  +'#ylArr .rt{text-align:right;margin:0 0 12px;padding:10px 12px;border:1px solid var(--line);border-radius:14px}'
  +'#ylArr .rt .r{display:flex;align-items:center;gap:10px;padding:3px 0;font:700 15px Cairo,sans-serif;color:var(--ink)}#ylArr .rt .r span{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'
  +'#ylArr .rt .d{width:10px;height:10px;border-radius:50%;background:#1E8E5A;flex:none}#ylArr .rt .s{width:10px;height:10px;border-radius:3px;background:var(--red);flex:none}'
  +'#ylArr .st{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin:0 0 12px}#ylArr .st div{padding:8px 4px;border-radius:12px;background:var(--brand-soft);font:600 12px Cairo,sans-serif;color:var(--muted)}#ylArr .st b{display:block;font:800 16px Cairo,sans-serif;color:var(--ink)}'
  +'#ylArr .ok{width:100%;height:50px;border:0;border-radius:16px;background:var(--brand);color:#fff;font:800 17px Cairo,sans-serif;cursor:pointer}';
 document.head.appendChild(css);

 var IC={
  phone:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z"/></svg>',
  car:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 17h14M3 13l2-6h14l2 6v4H3z"/><circle cx="7.5" cy="17" r="1.5"/><circle cx="16.5" cy="17" r="1.5"/></svg>',
  msg:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>',
  share:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.6 13.5l6.8 4M15.4 6.5l-6.8 4"/></svg>',
  wa:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 21l1.7-5A9 9 0 1 1 8 19.3z"/><path d="M9 8.5c0 3.6 2.9 6.5 6.5 6.5l1-1.8-2.2-1.1-1 1a5.5 5.5 0 0 1-2.4-2.4l1-1L10.8 7.5z"/></svg>',
  sos:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2l8 4v6c0 5-3.5 8.5-8 10-4.5-1.5-8-5-8-10V6z"/><path d="M12 8v5M12 16.5v.5"/></svg>',
  dest:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s7-6.2 7-12a7 7 0 0 0-14 0c0 5.8 7 12 7 12z"/><circle cx="12" cy="10" r="2.5"/></svg>',
  pin:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s7-6.2 7-12a7 7 0 0 0-14 0c0 5.8 7 12 7 12z"/><circle cx="12" cy="10" r="2.5"/></svg>'
 };
 function el(t,c,x){var e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e}
 function btn(ic,label,cls){var b=el('button',cls||'');b.type='button';b.innerHTML=IC[ic];b.appendChild(el('span',null,label));return b}
 function km(a,b,c,d){var R=6371,r=Math.PI/180,x=Math.sin((c-a)*r/2),y=Math.sin((d-b)*r/2);return 2*R*Math.asin(Math.sqrt(x*x+Math.cos(a*r)*Math.cos(c*r)*y*y))}
 // وقت الوصول: المسافة الهوائية × 1.4 (لفّات الشوارع) على سرعة 22 كم/س بالمدينة
 function eta(x){
  if(x.drv_lat==null||x.pickup_lat==null)return null;
  var d=km(+x.drv_lat,+x.drv_lng,+x.pickup_lat,+x.pickup_lng)*1.4;
  return Math.max(1,Math.round(d/22*60));
 }
 function minTxt(m){return window.fmtMin?fmtMin(m):m+' دقيقة'}
 function shareUrl(tok){return location.origin+location.pathname.replace(/[^/]*$/,'')+'track.html?t='+tok}

 async function share(x){
  if(!x.share_token){if(window.toast)toast('المشاركة بتشتغل بعد ما يقبل الكابتن');return}
  var url=shareUrl(x.share_token),txt='أنا براكب يلا توصيله، فيك تتابع رحلتي هون:';
  try{if(navigator.share){await navigator.share({title:'تابع رحلتي',text:txt,url:url});return}}catch(e){if(e&&e.name==='AbortError')return}
  try{await navigator.clipboard.writeText(url);if(window.toast)toast('انسخ الرابط، ابعته لحدا بتثق فيه')}
  catch(e){location.href='https://wa.me/?text='+encodeURIComponent(txt+' '+url)}
 }

 function sheet(title){
  if(window.ylSheet)return ylSheet(title);
  return null;
 }
 function sos(x){
  var s=sheet('الطوارئ');if(!s)return;
  var p=el('p',null,'إذا حاسس بخطر اتصل فورًا. منسجّل البلاغ عندنا ومنعطيك رابط تبعته لأهلك.');p.style.cssText='margin:0 0 12px;font:600 14px Cairo,sans-serif;color:var(--muted)';
  var call=el('a',null,'اتصال بالطوارئ 112');call.href='tel:112';
  call.style.cssText='display:block;text-align:center;line-height:52px;border-radius:16px;background:var(--red);color:#fff;font:800 17px Cairo,sans-serif;text-decoration:none;margin-bottom:8px';
  var sh=el('button',null,'ابعت مكاني ورحلتي لحدا بثق فيه');sh.type='button';
  sh.style.cssText='width:100%;height:50px;border:1.5px solid var(--line);border-radius:16px;background:#fff;color:var(--ink);font:800 15px Cairo,sans-serif;cursor:pointer';
  sh.onclick=function(){share(x)};
  s.c.append(p,call,sh);
  // نسجّل البلاغ مع آخر موقع معروف (بدون ما نستنى الـGPS)
  var ll=window.pickupLatLng||[];
  var send=function(a,b){sb.rpc('report_sos',{p_lat:a,p_lng:b}).then(function(r){if(r.data&&!x.share_token)x.share_token=r.data})};
  if(navigator.geolocation)navigator.geolocation.getCurrentPosition(function(p){send(p.coords.latitude,p.coords.longitude)},function(){send(ll[0]||null,ll[1]||null)},{timeout:5000,maximumAge:30000});
  else send(ll[0]||null,ll[1]||null);
 }

 // تغيير الوجهة: بنفتح شاشة الوجهة العادية، ولما يختار مكان بنبعته للسيرفر
 async function changeDest(){
  if(typeof window.openDest!=='function'&&!document.getElementById('dest')){if(window.toast)toast('ما زبط، جرّب كمان مرة');return}
  // تحذير: بعد بدء الرحلة، الأجرة ما تنزل
  var en=(window.ylLang==='en');
  var msg=en?'After the trip starts, the fare won\'t decrease. Are you sure you want to change the destination?'
             :'الأجرة ما بتنزل بعد ما يبلّش المشوار. متأكد بدك تغيّر الوجهة؟';
  if(window.ylAsk){var ok=await ylAsk(msg);if(!ok)return;}
  else{if(!confirm(msg))return;}
  window.ylChangingDest=true;
  if(window.toast)toast(en?'Pick a new destination':'اختار الوجهة الجديدة');
  if(typeof window.openDest==='function')openDest();else document.getElementById('dest').click();
 }
 window.ylApplyNewDest=async function(name,ll){
  window.ylChangingDest=false;
  var en=(window.ylLang==='en');
  var r=await sb.rpc('change_destination',{p_name:name||'',p_lat:ll[0],p_lng:ll[1],p_price:window.tripPrice||null});
  if(r.error){if(window.toast)toast(en?'Destination not changed, try again':'ما تغيّرت الوجهة، جرّب كمان مرة');return}
  // r.data=null → رحلة بدون وجهة من البداية: السعر بالعداد
  if(r.data==null){
    if(window.toast)toast(en?'Destination changed. Fare by meter.':'تغيّرت الوجهة. السعر حسب العداد.');
  }else{
    if(window.toast)toast((en?'Destination changed. New approximate fare ':'تغيّرت الوجهة. السعر الجديد التقريبي ')+Math.round(r.data).toLocaleString('en'));
  }
  if(window.ylPing)ylPing('ride');
  if(window.ylTick)ylTick();
 };

 window.ylRideExtras=function(card,x){
  var s=x.status;
  if(window.ylChat&&x.trip_id)ylChat.watch(x.trip_id);
  // صورة الكابتن
  var av=card.querySelector('.yl-av');
  if(av&&x.avatar&&/^https:\/\//.test(x.avatar)){av.textContent='';var im=el('img');im.alt='صورة الكابتن';im.src=x.avatar;im.onerror=function(){av.innerHTML=ylIco('user',28)};av.appendChild(im)}
  // السيارة والنمرة
  var n=card.querySelector('.yl-dc .n');
  if(n&&(x.plate||x.car_type)){
   var cr=el('div','yl-car');
   var t=[x.car_type,x.car_color].filter(Boolean).join(' · ');if(t)cr.appendChild(el('span',null,t));
   if(x.plate)cr.appendChild(el('span','yl-plate',x.plate));
   var old=n.children[1];if(old)old.replaceWith(cr);else n.appendChild(cr);
  }
  if(n&&s==='coming'){var m=eta(x);if(m)n.appendChild(el('span','yl-eta','بيوصلك بحوالي '+minTxt(m)))}
  // الأزرار
  if(s!=='coming'&&s!=='arrived'&&s!=='started')return;
  // رسالة · اتصال · واتساب بصف واحد (بيضلوا مبينين والكرت نازل)
  var a=card.querySelector('.yl-acts');
  if(!a){a=el('div','yl-acts');var dc=card.querySelector('.yl-dc');if(dc)dc.after(a)}
  var ic={'tel:':['phone','اتصال'],'https:':['wa','واتساب']};
  a.querySelectorAll('a').forEach(function(l){var k=ic[l.protocol];if(k){l.innerHTML=IC[k[0]];l.appendChild(el('span',null,k[1]))}});
  var c=btn('msg','رسالة','yl-chat-btn');c.onclick=function(){ylChat.open('رسائل مع '+(x.name||'الكابتن'))};
  a.insertBefore(c,a.firstChild);
  var g=el('div','yl-more');
  var sh=btn('share','شارك الرحلة');sh.onclick=function(){share(x)};
  g.append(sh);
  if(s==='started'){var d=btn('dest','غيّر الوجهة');d.onclick=changeDest;g.appendChild(d)}
  // الطوارئ فوق جنب حالة الرحلة: لازم تضل مبينة دايماً
  var so=btn('sos','طوارئ','yl-sos');so.onclick=function(){sos(x)};var sr=card.querySelector('.yl-st');(sr||g).appendChild(so);
  g.style.gridTemplateColumns='repeat('+g.children.length+',1fr)';
  var trip=card.querySelector('.yl-trip');card.insertBefore(g,trip);
  if(window.ylChat)ylChat.badge();
 };

 // كرت بنص الشاشة لما يوصل الكابتن (بدون غباش وبزر "تم")
 var arr=null;
 function act(ic,label,f,href){var a=el(href?'a':'button');if(href)a.href=href;else{a.type='button';a.onclick=f}a.innerHTML=IC[ic];a.appendChild(el('span',null,label));return a}
 function bigCard(x,kind){
  if(!arr){arr=el('div');arr.id='ylArr';document.body.appendChild(arr)}
  arr.innerHTML='';
  var c=el('div','c'),ic=el('div','ic');ic.innerHTML=kind==='arrived'?IC.pin:IC.car;
  c.appendChild(ic);
  if(kind==='arrived'){
   c.append(el('h3',null,'الكابتن وصل'),el('p',null,(x.name?x.name+' ':'الكابتن ')+'ناطرك بمكانك'));
   var v=el('div','veh');
   var t=[x.car_type,x.car_color].filter(Boolean).join(' ');if(t)v.appendChild(el('span',null,t));
   if(x.plate)v.appendChild(el('span','yl-plate',x.plate));
   c.appendChild(v);
   var a=el('div','acts');
   if(window.ylChat&&x.trip_id)a.appendChild(act('msg','رسالة',function(){close();ylChat.open('رسائل مع '+(x.name||'الكابتن'))}));
   var ph=String(x.phone||'').replace(/\D/g,'');if(ph)a.appendChild(act('phone','اتصال',null,'tel:'+ph));
   if(a.children.length)c.appendChild(a);
  }else{
   c.append(el('h3',null,'بلشت الرحلة'),el('p',null,'رحلة سعيدة مع '+(x.name||'الكابتن')));
   var rt=el('div','rt'),r1=el('div','r'),r2=el('div','r');
   r1.append(el('i','d'),el('span',null,x.pickup_name||'مكان الانطلاق'));r2.append(el('i','s'),el('span',null,x.dest_name||'بدون وجهة'));
   rt.append(r1,r2);c.appendChild(rt);
   var dk=x.dest_lat!=null&&x.pickup_lat!=null?km(+x.pickup_lat,+x.pickup_lng,+x.dest_lat,+x.dest_lng)*1.3:null;
   var st=el('div','st');
   var cell=function(k,v){var d=el('div',null,k);d.appendChild(el('b',null,v));st.appendChild(d)};
   cell('المسافة',dk!=null?dk.toFixed(1)+' كم':'-');
   cell('الوقت',dk!=null?minTxt(Math.max(1,Math.round(dk/22*60))):'-');
   var pr=x.price!=null?Math.round(+x.price-(+x.discount||0)).toLocaleString('en'):'بالعداد';
   cell('السعر',pr);c.appendChild(st);
   var a2=el('div','acts');
   a2.appendChild(act('share','شارك الرحلة',function(){share(x)}));
   var so=act('sos','طوارئ',function(){close();sos(x)});so.style.color='var(--red)';a2.appendChild(so);
   c.appendChild(a2);
  }
  var ok=el('button','ok','تم');ok.type='button';ok.onclick=close;
  c.appendChild(ok);arr.appendChild(c);arr.style.display='flex';
  window.Back&&Back.push('arr',function(){arr.style.display='none'});
 }
 function close(){if(arr&&arr.style.display==='flex'){arr.style.display='none';window.Back&&Back.pop('arr')}}
 window.ylRideStep=function(x,prev){
  var s=x.status;
  if(prev&&s!==prev){
   if(s==='arrived')bigCard(x,'arrived');
   else if(s==='started')bigCard(x,'started');
   else close();
  }
  if((s==='finished'||s==='cancelled')&&window.ylChat)setTimeout(function(){ylChat.stop()},s==='finished'?60000:0);
 };
})();
