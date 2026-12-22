(function(){
 var btn=[].slice.call(document.querySelectorAll('button')).find(function(b){return b.textContent.trim()==='اطلب سيارة'});
 if(!btn)return;
 function say(t){document.getElementById('msg').textContent=t}
 function ll(x){return Array.isArray(x)?{lat:+x[0],lng:+x[1]}:{lat:+x.lat,lng:+x.lng}}
 // نافذة بتطلب رقم الموبايل إذا الحساب ما فيه رقم (الكابتن بحاجته ليتواصل مع الزبون)
 function askPhone(){return new Promise(function(ok){
  var w=document.createElement('div');
  w.style.cssText='position:fixed;inset:0;z-index:100001;background:rgba(0,0,0,.5);display:flex;align-items:center;justify-content:center;direction:rtl;font-family:Cairo,sans-serif';
  w.innerHTML='<div style="background:#fff;border-radius:18px;padding:20px;width:88%;max-width:360px;text-align:center"><b style="font-size:17px">رقم موبايلك</b><p style="color:#666;font-size:14px;margin:8px 0 12px">الكابتن رح يحتاجه ليتواصل معك</p><input type="tel" placeholder="09XXXXXXXX" style="width:100%;box-sizing:border-box;padding:14px;border:1px solid #ccc;border-radius:12px;font-size:17px;text-align:center;direction:ltr"><div class="e" style="color:#c00;min-height:20px;font-size:14px;margin:6px 0"></div><button class="s" style="width:100%;padding:14px;border:0;border-radius:12px;background:#0B5D2E;color:#fff;font:700 16px Cairo,sans-serif">حفظ</button><button class="c" style="width:100%;padding:10px;border:0;background:none;color:#666;font:600 14px Cairo,sans-serif;margin-top:6px">إلغاء</button></div>';
  document.body.appendChild(w);
  var i=w.querySelector('input');setTimeout(function(){i.focus()},50);
  w.querySelector('.c').onclick=function(){w.remove();ok(null)};
  w.querySelector('.s').onclick=function(){var p=normSyPhone(i.value);if(!p){w.querySelector('.e').textContent='اكتب رقم سوري صحيح مثل 0944123456';return}w.remove();ok(p)};
 })}
 function here(){return new Promise(function(ok){navigator.geolocation.getCurrentPosition(function(p){ok([p.coords.latitude,p.coords.longitude])},function(){ok(null)},{enableHighAccuracy:true,timeout:8000})})}
 // مهلة لكل طلب للسيرفر: النت الضعيف ما بيعلّق الزر للأبد
 function T(pr,ms){return Promise.race([pr,new Promise(function(_,no){setTimeout(function(){no(new Error('timeout'))},ms||15000)})])}
 // سطر الزبون بقاعدة البيانات: بينعمل أول مرة بيحتاجه (أول طلب أو كود دعوة). بيرجّع null إذا ما كتب رقم موبايل
 async function myCustomer(u,busy){
  var m=u.user_metadata||{};
  var name=m.name||((m.first_name||'')+' '+(m.last_name||'')).trim()||'زبون';
  var phone=normSyPhone(m.phone);
  if(!phone){
   if(busy)busy(false);
   phone=await askPhone();
   if(!phone)return null;
   if(busy)busy(true);
   sb.auth.updateUser({data:{phone:phone,name:name}});
  }
  var r=await T(sb.from('customers').select('id,name,phone').eq('auth_id',u.id).limit(1));
  if(r.error)throw r.error;
  var c=r.data[0];
  if(!c){
   var n=await T(sb.from('customers').insert({auth_id:u.id,name:name,phone:phone}).select('id').single());
   if(n.error)throw n.error;
   c=n.data;
  }else if(c.phone!==phone||c.name!==name){
   // الحسابات القديمة كانت تنحفظ باسم "زبون" والإيميل بدل الرقم
   await sb.from('customers').update({name:name,phone:phone}).eq('id',c.id);
  }
  return c;
 }
 // كود الدعوة: بيرجّع {code} (كود خصم الترحيب) أو {error:'نص للزبون', invalid:true إذا الكود مش كود دعوة}
 window.ylUseInvite=async function(code){
  try{
   var u=(await T(sb.auth.getUser())).data.user;
   if(!u)return {error:'سجّل دخول أول'};
   if(!(await myCustomer(u)))return {error:'لازم رقم موبايلك لنفعّل الكود'};
   var r=await T(sb.rpc('use_invite',{p_code:code}));
   if(!r.error)return {code:r.data};
   var m=r.error.message||'';
   return {invalid:/invalid/.test(m),error:/invalid/.test(m)?'الكود مش صحيح':/own/.test(m)?'هاد كودك إنت':/used/.test(m)?'استعملت كود دعوة من قبل':/not_new/.test(m)?'الكود بس للحسابات الجديدة':/limit/.test(m)?'هالكود استعمل كثير اليوم، جرّب بكرا':'ما زبط، جرّب كمان مرة'};
  }catch(e){return {error:'ما زبط، جرّب كمان مرة'}}
 };
 btn.onclick=async function(){
  if(btn.disabled)return;
  btn.disabled=true; // من أول كبسة (حتى وقت تحديد الموقع)
  if(window.ylAskNotify)ylAskNotify();
  var nod=window.noDestination===true,b=window.destLatLng;
  var a=window.pickupLatLng||await here();
  if(!a){btn.disabled=false;return say('حدد موقعك أول')}
  if(!nod&&!b){btn.disabled=false;return say('حدد وجهتك أو اختار بدون وجهة')}
  var q0=document.getElementById('q'),p0=q0&&[].slice.call(q0.parentNode.querySelectorAll('input')).find(function(i){return i!==q0});
  if(window.confirmPickup&&!(await confirmPickup((p0&&p0.value)||'موقعك الحالي'))){btn.disabled=false;return}
  say('عم نبعت الطلب...');
  try{
   var q=document.getElementById('q');
   var p=[].slice.call(q.parentNode.querySelectorAll('input')).find(function(i){return i!==q});
   var from=ll(a),to=nod?{lat:null,lng:null}:ll(b);
   // أسماء الأماكن بتنجاب بنفس الوقت مع بيانات الزبون (كانوا ورا بعض، لحد 5 ثواني زيادة)
   var nm=function(v,x,d){return window.realPlaceName?T(realPlaceName(v,x.lat,x.lng),6000).catch(function(){return v||d}):Promise.resolve(v||d)};
   var names=Promise.all([nm(p&&p.value,from,'موقعي الحالي'),nod?'بدون وجهة':nm(q.value,to,'مكان ع الخريطة')]);
   var u=(await T(sb.auth.getUser())).data.user;
   if(!u)throw new Error('سجل دخول أول');
   var c=await myCustomer(u,function(on){btn.disabled=on;say(on?'عم نبعت الطلب...':'')});
   if(!c)return say('لازم رقم موبايل لتطلب سيارة');
   names=await names;var pname=names[0],dname=names[1];
   var o=await T(sb.from('orders').insert({customer_id:c.id,
    pickup_name:pname,pickup_lat:from.lat,pickup_lng:from.lng,
    dest_name:dname,dest_lat:to.lat,dest_lng:to.lng,
    price:nod?null:window.tripPrice,promo_code:window.promoCode||null,
    passengers:(window.orderExtras||{}).passengers||1,bags:(window.orderExtras||{}).bags||0,
    note:(window.orderExtras||{}).note||null,rider_name:(window.orderExtras||{}).rider_name||null,rider_phone:(window.orderExtras||{}).rider_phone||null}),20000);
   if(o.error)throw o.error;
   say('');if(window.clearPromo)clearPromo();if(window.resetOrderExtras)resetOrderExtras();if(window.ylPing)ylPing('orders');if(window.ylTick)ylTick();
  }catch(e){btn.disabled=false;var em=e.message||'';
   // غلط نت: يمكن الطلب وصل فعلاً. منشيّك قبل ما نقول "ما زبط"
   if(/timeout|fetch|network|load failed/i.test(em)&&window.ylTick){say('عم نتأكد إذا وصل طلبك...');try{await T(Promise.resolve(ylTick()),10000)}catch(x){}if(window.activeRide){say('');return}}
   if(em.indexOf('active_order')>-1&&window.ylTick)ylTick(); // بيبيّن طلبه الشغّال
   say((window.promoErr&&promoErr(em))||(em.indexOf('too_many_orders')>-1?'طلبت كتير بآخر ساعة، جرّب بعد شوي':em.indexOf('driver_on_trip')>-1?'إنت بنص رحلة ككابتن، خلّصها وبعدين اطلب':em.indexOf('active_order')>-1?'عندك طلب شغّال، استنى لينتهي أو ألغيه':em.indexOf('customer_blocked')>-1?'حسابك موقوف، تواصل مع خدمة العملاء':(window.ylErr?ylErr(e):'صار خطأ، جرّب كمان مرة')))}
 };
})();
