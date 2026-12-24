// شاشة الطلب الشغّال: عم ندوّر على كابتن / الكابتن جاي / وصل / بالرحلة + الإلغاء مع السبب
(function(){
 var seen=null,carMark=null,lastStatus=null,selfCancel=false,cur=null,timerH=null;
 var TEXT={pending:'عم ندوّر على كابتن',coming:'الكابتن جاي عليك',arrived:'الكابتن وصل',started:'بلشت الرحلة',finished:'انتهت الرحلة',cancelled:'انلغى الطلب'};
 var SUB={coming:'الكابتن بالطريق لعندك',arrived:'الكابتن ناطرك بمكانك',started:'رحلة سعيدة'};

 var css=document.createElement('style');
 css.textContent=''
  +'.yl-srch{text-align:center;padding:4px 0 10px}'
  +'.yl-rad{position:relative;width:104px;height:104px;margin:4px auto 10px}'
  +'.yl-rad span{position:absolute;inset:0;border-radius:50%;background:var(--brand);opacity:0;animation:ylRad 2.4s ease-out infinite}'
  +'.yl-rad span:nth-child(2){animation-delay:.8s}.yl-rad span:nth-child(3){animation-delay:1.6s}'
  +'.yl-rad b{position:absolute;inset:26px;border-radius:50%;background:var(--brand);display:grid;place-items:center;font-size:28px;box-shadow:0 6px 18px rgba(169,63,56,.35)}'
  +'@keyframes ylRad{0%{transform:scale(.45);opacity:.45}100%{transform:scale(1);opacity:0}}'
  +'.yl-srch h3{margin:0;font:800 20px Cairo,sans-serif;color:var(--ink)}'
  +'.yl-srch p{margin:2px 0 0;font:600 14px Cairo,sans-serif;color:var(--muted)}'
  +'.yl-tm{display:inline-block;margin-top:8px;padding:3px 12px;border-radius:999px;background:var(--brand-soft);color:var(--brand);font:800 14px Cairo,sans-serif;direction:ltr}'
  +'.yl-trip{margin-top:10px;padding:10px 14px;border:1px solid var(--line);border-radius:16px;background:var(--ivory)}'
  +'.yl-trip .r{display:flex;align-items:center;gap:10px;padding:4px 0;font:700 15px Cairo,sans-serif;color:var(--ink)}'
  +'.yl-trip .r span{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'
  +'.yl-trip .d{width:10px;height:10px;border-radius:50%;background:#1E8E5A;flex:none}'
  +'.yl-trip .s{width:10px;height:10px;border-radius:3px;background:var(--red);flex:none}'
  +'.yl-trip .pr{font:800 16px Cairo,sans-serif;color:var(--brand)}'
  +'.yl-trip .pm{font:600 12px Cairo,sans-serif;color:var(--muted)}'
  +'#ylCancel{display:none;width:100%;height:48px;margin-top:10px;border:0;border-radius:16px;background:#EEF2EF;color:var(--ink);font:800 16px Cairo,sans-serif;cursor:pointer}'
  +'#ylCx{position:fixed;inset:0;z-index:100002;background:rgba(31,26,23,.5);display:none;align-items:flex-end;direction:rtl;font-family:Cairo,sans-serif}'
  +'#ylCx .bx{width:100%;max-height:88vh;overflow:auto;background:#fff;border-radius:26px 26px 0 0;padding:10px 18px calc(18px + env(safe-area-inset-bottom));animation:ylUp .22s ease-out}'
  +'@keyframes ylUp{from{transform:translateY(100%)}to{transform:none}}'
  +'#ylCx .bx::before{content:"";display:block;width:44px;height:5px;border-radius:9px;background:#D5DDD8;margin:0 auto 12px}'
  +'#ylCx h3{margin:0;font:800 20px Cairo,sans-serif;color:var(--ink)}'
  +'#ylCx .sb{margin:2px 0 12px;font:600 14px Cairo,sans-serif;color:var(--muted)}'
  +'#ylCx label{display:flex;align-items:center;gap:12px;padding:13px 14px;margin-bottom:8px;border:1.5px solid var(--line);border-radius:14px;font:700 15px Cairo,sans-serif;color:var(--ink);cursor:pointer}'
  +'#ylCx label.on{border-color:var(--brand);background:var(--brand-soft)}'
  +'#ylCx input[type=radio]{accent-color:var(--brand);width:18px;height:18px;margin:0}'
  +'#ylCx textarea{display:none;width:100%;box-sizing:border-box;min-height:70px;margin-bottom:8px;padding:10px 12px;border:1.5px solid var(--line);border-radius:14px;font:600 15px Cairo,sans-serif;resize:none;outline:0}'
  +'#ylCx .ok{width:100%;height:52px;margin-top:6px;border:0;border-radius:16px;background:var(--brand);color:#fff;font:800 17px Cairo,sans-serif;cursor:pointer}'
  +'#ylCx .ok:disabled{opacity:.45}'
  +'#ylCx .no{width:100%;height:48px;margin-top:8px;border:0;border-radius:16px;background:none;color:var(--ink);font:800 16px Cairo,sans-serif;cursor:pointer}';
 document.head.appendChild(css);

 function el(t,c,x){var e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e}

 var card=document.createElement('div');card.id='ylDriver';
 var sheet=document.getElementById('sheet');sheet.insertBefore(card,sheet.firstChild.nextSibling);

 function tripBox(x){
  var b=el('div','yl-trip');
  var r1=el('div','r');r1.append(el('i','d'),el('span',null,x.pickup_name||'موقعي الحالي'));
  var r2=el('div','r');r2.append(el('i','s'),el('span',null,x.dest_name||'بدون وجهة'));
  var pr=el('div');pr.style.cssText='text-align:left;flex:none';
  var meter=x.price==null&&x.meter_fare!=null,disc=Number(x.discount)||0;
  pr.append(el('div','pr',x.price!=null?Math.round(Number(x.price)-disc).toLocaleString('en'):meter?Math.round(Number(x.meter_fare)-disc).toLocaleString('en'):'حسب العداد'),el('div','pm',x.price==null?'عداد · كاش':'كاش · تقريبي'));
  var w=el('div');w.style.cssText='display:flex;align-items:center;gap:10px';
  var l=el('div');l.style.cssText='flex:1;min-width:0';l.append(r1,r2);
  w.append(l,pr);b.appendChild(w);
  // العداد لطلبات بدون وجهة (كيلومترات بس)
  if(x.promo_code){
   var pc=el('div','pm','كود '+x.promo_code+(disc?' · وفّرت '+Math.round(disc).toLocaleString('en'):' · الخصم بينحسب آخر الرحلة'));
   pc.style.cssText='margin-top:6px;padding-top:6px;border-top:1px dashed var(--line);font-size:13px;color:#067647';
   b.appendChild(pc);
  }
  if(meter){
   var mt=el('div','pm','العداد: '+Number(x.meter_km||0).toFixed(1)+' كم');
   mt.id='ylMeter';mt.style.cssText='margin-top:6px;padding-top:6px;border-top:1px dashed var(--line);font-size:13px';
   b.appendChild(mt);
  }
  return b;
 }
 function elapsed(x){
  var s=Math.max(0,Math.floor((Date.now()-new Date(x.created_at||Date.now()).getTime())/1000));
  var p=function(n){return String(n).padStart(2,'0')};
  return s>=3600?Math.floor(s/3600)+':'+p(Math.floor(s/60)%60)+':'+p(s%60):p(Math.floor(s/60))+':'+p(s%60);
 }
 function paintCard(x){
  card.innerHTML='';clearInterval(timerH);
  if(x.status==='pending'){
   var s=el('div','yl-srch'),rad=el('div','yl-rad');
   rad.append(el('span'),el('span'),el('span'),(function(){var b=el('b');b.innerHTML=ylCarSide(34,'#fff');return b})());
   var tm=el('span','yl-tm',elapsed(x));
   s.append(rad,el('h3',null,'عم ندوّر على كابتن'),el('p',null,'بعتنا طلبك لأقرب الكباتن حواليك'),tm);
   card.append(s,tripBox(x));
   timerH=setInterval(function(){tm.textContent=elapsed(x)},1000);
   return;
  }
  var st=el('div','yl-st');st.append(el('i'),el('span',null,TEXT[x.status]));card.appendChild(st);
  if(x.name){
   var dc=el('div','yl-dc'),n=el('div','n');
   var nm=el('b',null,x.name);
   if(x.rating!=null){var rt=el('small',null,' ⭐ '+x.rating);rt.style.cssText='color:#C98F00;font-weight:800';nm.appendChild(rt);}
   n.append(nm,el('span',null,(x.car||'').trim()||'-'),el('span',null,SUB[x.status]||''));
   var av=el('div','yl-av');av.innerHTML=ylIco('user',28);dc.append(av,n);card.appendChild(dc);
   var ph=String(x.phone||'').replace(/\D/g,'');
   if(ph){var a=el('div','yl-acts');
    var call=el('a',null,'اتصال');call.href='tel:'+ph;
    var wa=el('a','wa','واتساب');wa.href='https://wa.me/'+ph.replace(/^00/,'').replace(/^0/,'963');wa.target='_blank';wa.rel='noopener';
    a.append(call,wa);card.appendChild(a);}
  }
  card.appendChild(tripBox(x));
  if(window.ylRideExtras)try{ylRideExtras(card,x)}catch(e){}
 }

 // زر الإلغاء + نافذة اختيار السبب (بدل رسالة المتصفح)
 var cancel=document.createElement('button');cancel.id='ylCancel';cancel.type='button';cancel.textContent='إلغاء الطلب';
 var go=document.getElementById('go');
 go.parentNode.insertBefore(cancel,go.nextSibling);

 var REASONS={
  pending:['طوّل البحث عن كابتن','غيّرت رأيي، ما بدي روح','حطيت الموقع أو الوجهة غلط','لقيت مواصلة ثانية','سبب ثاني'],
  driver:['الكابتن طلب مني ألغي','الكابتن متأخر كثير','الكابتن مش جاي باتجاهي','ما قدرت أتواصل مع الكابتن','غيّرت رأيي، ما بدي روح','حطيت الموقع غلط','سبب ثاني']
 };
 var cx=el('div');cx.id='ylCx';document.body.appendChild(cx);
 function closeCx(){if(cx.style.display!=='flex')return;cx.style.display='none';window.Back&&Back.pop('cancel');}
 cx.onclick=function(e){if(e.target===cx)closeCx()};
 function openCx(){
  var list=REASONS[cur&&cur.status==='pending'?'pending':'driver'],pick=null;
  cx.innerHTML='';
  var bx=el('div','bx');
  bx.append(el('h3',null,'ليش بدك تلغي؟'),el('div','sb','اختار السبب، بيساعدنا نحسّن الخدمة'));
  var other=el('textarea');other.placeholder='اكتب السبب...';other.maxLength=180;
  var ok=el('button','ok','تأكيد الإلغاء');ok.type='button';ok.disabled=true;
  list.forEach(function(t){
   var lb=el('label'),r=el('input');r.type='radio';r.name='ylr';
   lb.append(r,el('span',null,t));
   r.onchange=function(){
    pick=t;bx.querySelectorAll('label').forEach(function(x){x.classList.toggle('on',x===lb)});
    var isOther=t==='سبب ثاني';other.style.display=isOther?'block':'none';if(isOther)other.focus();
    ok.disabled=false;
   };
   bx.appendChild(lb);
  });
  var no=el('button','no','رجوع، ما بدي ألغي');no.type='button';no.onclick=closeCx;
  bx.append(other,ok,no);cx.appendChild(bx);
  ok.onclick=async function(){
   var reason=pick==='سبب ثاني'&&other.value.trim()?'سبب ثاني: '+other.value.trim():pick;
   ok.disabled=true;ok.textContent='عم نلغي...';
   selfCancel=true;
   var r=await sb.rpc('cancel_my_order',{p_reason:reason});
   if(window.ylPing)ylPing('orders');
   if(r.error){
    selfCancel=false;ok.disabled=false;ok.textContent='تأكيد الإلغاء';
    var m=r.error.message||'';
    if(window.toast)toast(m.indexOf('trip_started')>-1?'الرحلة بلّشت، ما عاد ينفع الإلغاء':m.indexOf('nothing_to_cancel')>-1?'ما في طلب بتقدر تلغيه (يمكن بلشت الرحلة)':'ما زبط الإلغاء، جرّب مرة ثانية',3500);
    return;
   }
   closeCx();
   if(window.toast)toast('انلغى طلبك');
   tick();
  };
  cx.style.display='flex';
  window.Back&&Back.push('cancel',function(){cx.style.display='none'});
 }
 cancel.onclick=openCx;

 // رسالة واضحة بنص الشاشة (بدل رسائل المتصفح)
 function info(icon,title,text,again){
  cx.innerHTML='';
  var bx=el('div','bx');bx.style.textAlign='center';
  var i=el('div',null,icon);i.style.fontSize='46px';
  var t=el('div','sb',text);t.style.whiteSpace='pre-line';t.style.fontSize='15px';
  var ok=el('button','ok',again?'جرّب كمان مرة':'تمام');ok.type='button';
  ok.onclick=again?function(){closeCx();setTimeout(function(){var g=document.getElementById('go');if(g&&!g.disabled)g.click()},300)}:closeCx;
  bx.append(i,el('h3',null,title),t,ok);
  if(again){var no=el('button','no','لا، خلص');no.type='button';no.onclick=closeCx;bx.appendChild(no)}
  cx.appendChild(bx);
  if(cx.style.display!=='flex'){cx.style.display='flex';window.Back&&Back.push('cancel',function(){cx.style.display='none'});}
 }

 function carIcon(){
  return L.divIcon({className:'',iconSize:[64,64],iconAnchor:[32,32],html:ylCarTop});
 }
 function showCar(x){
  var on=x.drv_lat!=null&&x.drv_lng!=null&&window.map;
  if(!on){if(carMark){cancelAnimationFrame(carMark._a);map.removeLayer(carMark);carMark=null}return}
  var ll=[+x.drv_lat,+x.drv_lng];
  if(carMark)ylCarTurn(carMark,ll);
  if(carMark){ // حركة ناعمة بين الموقعين بدل القفزة
   var f=carMark.getLatLng(),t0=performance.now(),dur=1200;
   if(Math.abs(f.lat-ll[0])+Math.abs(f.lng-ll[1])>0.02||document.hidden)carMark.setLatLng(ll);
   else{var mk=carMark;cancelAnimationFrame(mk._a);(function step(now){if(carMark!==mk)return;var k=Math.min(1,(now-t0)/dur);mk.setLatLng([f.lat+(ll[0]-f.lat)*k,f.lng+(ll[1]-f.lng)*k]);if(k<1)mk._a=requestAnimationFrame(step)})(t0)}
  }
  else{carMark=L.marker(ll,{icon:carIcon(),interactive:false}).addTo(map);
   var b=[ll];if(window.pickupLatLng)b.push(window.pickupLatLng);else if(x.pickup_lat!=null&&x.pickup_lng!=null)b.push([+x.pickup_lat,+x.pickup_lng]);
   if(b.length>1)map.fitBounds(b,{paddingTopLeft:[60,100],paddingBottomRight:[60,Math.min(290,innerHeight*.4)],maxZoom:16});}
 }

 var busy=false;
 async function tick(){
  if(busy)return;busy=true;
  try{
   var r=await sb.rpc('my_ride');
   if(window.ylNet)ylNet(!(r.error&&(!navigator.onLine||/fetch|network|load failed|timeout/i.test(r.error.message||''))));
   // لا رحلة أبداً: نثبّت activeRide=false (مش undefined) حتى الشاشات الأخرى تقدر تظهر
   if(!r.error && !r.data){window.activeRide=false;return;}
   if(r.error||!r.data)return;
   var x=r.data,s=x.status,done=s==='finished'||s==='cancelled';
   var text=TEXT[s];
   // طلب قديم منتهي من جلسة سابقة: ما نعرضه
   if(!text||(done&&seen!==x.order_id)){window.activeRide=false;return;}
   seen=done?null:x.order_id;cur=x;
   window.activeRide=!done;
   document.getElementById('msg').textContent=done?'':text;
   go.disabled=!done;
   cancel.style.display=(s==='pending'||s==='coming'||s==='arrived')?'block':'none';
   showCar(done?{}:x);
   // نت الكابتن ضعيف: آخر موقع منه أقدم من 75 ثانية، الرحلة مكمّلة عادي
   var wk=document.getElementById('ylWeak');
   var weak=!done&&(s==='coming'||s==='arrived'||s==='started')&&+x.drv_seen_s>75;
   if(weak&&!wk){wk=document.createElement('div');wk.id='ylWeak';wk.setAttribute('role','status');wk.style.cssText='margin:6px auto 0;padding:6px 10px;border-radius:10px;background:#FFF4DB;color:#7a5200;font-size:13px;font-weight:600;text-align:center;max-width:340px';wk.textContent='📶 نت الكابتن ضعيف هلأ، الرحلة مكمّلة عادي';var m=document.getElementById('msg');m.parentNode.insertBefore(wk,m.nextSibling);}
   if(wk)wk.style.display=weak?'block':'none';
   // الكابتن اختفى بنص الرحلة (ما في موقع منه 20 دقيقة): الزبون بيقدر يسكّر الرحلة بالسعر المقدّر
   var stl=document.getElementById('ylStale'),stale=!done&&s==='started'&&+x.drv_seen_s>2700;
   if(stale&&!stl){stl=document.createElement('button');stl.id='ylStale';stl.type='button';stl.className='yl-bt g';stl.style.cssText='display:block;margin:8px auto 0;width:auto;padding:8px 14px;font-size:14px';
    stl.textContent='الكابتن ما عاد ظاهر من 45 دقيقة؟ سكّر الرحلة';
    stl.onclick=async function(){
     if(!(await (window.ylAsk?ylAsk('إذا وصلت ونت الكابتن مقطوع، فيك تسكّر الرحلة هلأ بالسعر المقدّر. الإدارة رح تراجعها.','سكّر الرحلة','رجوع'):Promise.resolve(confirm('سكّر الرحلة؟')))))return;
     stl.disabled=true;var r=await sb.rpc('customer_close_stale_trip');stl.disabled=false;
     if(r.error){if(window.toast)toast(/trip_not_stale/.test(r.error.message)?'الكابتن رجع ظهر، الرحلة لسا شغّالة':'ما زبط، جرّب كمان مرة');return}
     if(window.toast)toast('انسكّرت الرحلة ✅ المبلغ: '+Math.round(+r.data||0).toLocaleString('en'));if(window.ylTick)ylTick();
    };
    var anc=document.getElementById('ylWeak');if(anc&&anc.parentNode)anc.parentNode.insertBefore(stl,anc.nextSibling);else stl=null;}
   if(stl)stl.style.display=stale?'block':'none';
   document.body.classList.toggle('ride-on',!done);
   if(done){clearInterval(timerH);if(selfCancel||s==='finished')closeCx();}
   // رحلة خلصت هلأ: منرجّع نموذج الطلب لوضعه الأول (كانت الوجهة والانطلاق القديمين يظلّوا لطلب تاني بالغلط)
   if(done&&lastStatus&&lastStatus!=='finished'&&lastStatus!=='cancelled'){
    window.noDestination=false;
    if(window.setDest)try{setDest(null)}catch(e){}
    var q0=document.getElementById('q');if(q0)q0.value='';
    if(window._ylPickAuto!==false&&window.ylLocate)try{ylLocate(true)}catch(e){}
   }
   else if(s!=='pending'||s!==lastStatus){
    // الكرت بينرسم بس إذا تغيّر شي فيه (مش موقع السيارة)، كان ينرسم كل 4 ثواني تحت إصبع الزبون
    var cs=JSON.stringify(x,function(k,v){if(k==='drv_lat'||k==='drv_lng')return v==null?v:Math.round(v*500)/500;return /_seen|seen_s|updated_at|path/.test(k)?undefined:v});
    if(cs!==window._ylCardSig||s!==lastStatus){window._ylCardSig=cs;paintCard(x)}
   } // البحث ما بنعيد رسمه كل مرة مشان ما يرجع العداد والحركة
   if(s==='cancelled'&&!selfCancel&&lastStatus&&lastStatus!=='cancelled'){
    var why=x.cancel_reason||'';
    if(why.indexOf('انتهت المهلة')===0)info('😔','ما لقينا كابتن قريب','كل الكباتن مشغولين هلأ. جرّب تطلب كمان مرة.',true);
    else if(why.indexOf('الكابتن:')===0)info('❌','الكابتن لغى الرحلة','السبب: '+why.replace('الكابتن:','').trim()+'\nفيك تطلب سيارة ثانية هلأ.');
    else info('❌','انلغت الرحلة','فيك تطلب سيارة ثانية هلأ.');
    if(window.ylAlert)ylAlert({title:'انلغت الرحلة',tones:[660,440],tag:'ride'});
   }
   if(!done&&lastStatus&&s!==lastStatus&&window.ylAlert){
    if(s==='coming')ylAlert({title:'لقينالك كابتن 🚕',body:(x.name||'')+' جاي عليك',tag:'ride'});
    else if(s==='arrived')ylAlert({title:'الكابتن وصل 📍',body:'الكابتن ناطرك بمكانك',tag:'ride'});
   }
   if(window.ylRideStep)try{ylRideStep(x,lastStatus)}catch(e){}
   if(done)selfCancel=false;
   lastStatus=s;
  }finally{busy=false}
 }
 window.ylTick=tick;
 // تحديث فوري لما الكابتن يقبل أو يغيّر الحالة (الرسالة بس بتقول "حدّث")
 var lastLive=0,liveT=null;
 (async function(){var u=(await sb.auth.getUser()).data.user;if(!u)return;
  sb.channel('u:'+u.id,{config:{private:true}}).on('broadcast',{event:'ride'},function(){if(!window.activeRide||liveT)return;var n=Date.now(),go=function(){lastLive=Date.now();liveT=null;tick()};if(n-lastLive<2000){liveT=setTimeout(go,2000-(n-lastLive));return}go()}).subscribe();
 })();
 window.ylPing=function(){};
 // كل 4 ثواني وقت في طلب أو رحلة (حتى بالخلفية مشان الإشعارات)، وبدونها كل 12 ثانية، وبالخلفية بدون رحلة ما منسأل
 var lastTick=0,fastUntil=0,_t=tick,retryT=null;tick=function(){if(busy){if(!retryT)retryT=setTimeout(function(){retryT=null;tick()},600);return}lastTick=Date.now();return _t()}; // محاولة إعادة وحدة بس (ما بتتراكم)
 // بعد طلب جديد (أو تغيير): منسأل بسرعة دقيقة كاملة حتى لو السيرفر لسا ما بيّن الطلب
 window.ylTick=function(){fastUntil=Date.now()+60000;return tick()};
 setInterval(function(){
  if(window.activeRide===true||Date.now()<fastUntil){tick();return}
  if(document.hidden)return;
  if(Date.now()-lastTick>=11500)tick();
 },4000);
 document.addEventListener('visibilitychange',function(){if(!document.hidden)tick()});
 tick();
})();
