// 🧪 staging: فاتورة نهاية الرحلة بتصميم جديد + شاشة التقييم بعدها
(function(){
 var open=false;
 var css=document.createElement('style');
 css.textContent=''
  +'#ylRate{position:fixed;inset:0;z-index:100000;background:#F6F8F7;overflow:auto;direction:rtl;font-family:Cairo,sans-serif;color:#1A2B21}'
  +'#ylRate .top{display:flex;align-items:center;justify-content:space-between;background:#fff;padding:calc(14px + env(safe-area-inset-top)) 16px 14px;border-bottom:1px solid #EEF0EE}'
  +'#ylRate .top h1{margin:0;font:800 17px Cairo,sans-serif;color:#1A2B21}'
  +'#ylRate .top button{width:44px;height:44px;border:0;background:#F6F8F7;border-radius:12px;color:#0B5D2E;font:700 24px Cairo,sans-serif;cursor:pointer;line-height:1}'
  +'#ylRate .in{max-width:460px;margin:0 auto;padding:20px 18px calc(28px + env(safe-area-inset-bottom))}'
  +'#ylRate .info{background:#EEF2EF;border-radius:18px;padding:18px 10px;display:flex;gap:4px;margin-bottom:18px}'
  +'#ylRate .info > div{flex:1;text-align:center;display:flex;flex-direction:column;align-items:center;gap:6px}'
  +'#ylRate .info svg{width:22px;height:22px;fill:none;stroke:#0B5D2E;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}'
  +'#ylRate .info b{font:800 16px Cairo,sans-serif;color:#1A2B21}'
  +'#ylRate .info span{font:600 12px Cairo,sans-serif;color:#637A6C}'
  +'#ylRate .ino{text-align:center;color:#0B5D2E;font:700 12px "Courier New",monospace;letter-spacing:.8px;margin-bottom:16px;direction:ltr}'
  +'#ylRate .lbl{text-align:center;color:#637A6C;font:700 14px Cairo,sans-serif;margin:8px 0 2px}'
  +'#ylRate .amt{text-align:center;font:900 52px Cairo,sans-serif;color:#1A2B21;line-height:1}'
  +'#ylRate .amt.meter{font-size:30px}'
  +'#ylRate .cur{display:block;font:700 13px Cairo,sans-serif;color:#637A6C;margin-top:4px}'
  +'#ylRate .disc{margin:16px 0 0;padding:12px 14px;background:#fff;border-radius:14px}'
  +'#ylRate .disc .ln{display:flex;justify-content:space-between;padding:4px 0;font:600 13px Cairo,sans-serif;color:#637A6C}'
  +'#ylRate .disc .ln b{color:#1A2B21}'
  +'#ylRate .next{display:block;width:100%;margin-top:22px;background:#0B5D2E;color:#fff;border:0;border-radius:16px;min-height:52px;font:800 17px Cairo,sans-serif;cursor:pointer}'
  +'#ylTripD{position:fixed;inset:0;background:#0009;z-index:100001;display:flex;align-items:flex-end;justify-content:center;direction:rtl;font-family:Cairo,sans-serif}'
  +'#ylTripD .box{background:#fff;color:#1A2B21;width:100%;max-width:460px;border-radius:22px 22px 0 0;padding:16px 16px calc(20px + env(safe-area-inset-bottom));box-sizing:border-box}'
  +'#ylTripD .grp{margin-top:6px;font:600 14px Cairo,sans-serif}'
  +'#ylTripD .grp b{display:block;color:#637A6C;font-size:12px;margin-bottom:2px}'
  +'#ylRate.v2 .top{display:none}'
  +'#ylRate .ok1{text-align:center;font-size:52px;line-height:1;margin-top:10px}'
  +'#ylRate h2{text-align:center;margin:6px 0 2px;font:800 22px Cairo,sans-serif}'
  +'#ylRate .sub{text-align:center;color:#637A6C;font:600 14px Cairo,sans-serif}'
  +'#ylRate .stars{display:flex;justify-content:center;gap:6px;direction:ltr;margin:14px 0}'
  +'#ylRate .stars button{border:0;background:none;font-size:40px;color:#D5DDD8;cursor:pointer;padding:0 2px;line-height:1}'
  +'#ylRate .stars button.on{color:#F5B301}'
  +'#ylRate .tags{display:flex;flex-wrap:wrap;justify-content:center;gap:8px;margin:2px 0 12px}'
  +'#ylRate .tags button{border:1.5px solid #D5DDD8;background:#fff;color:#1A2B21;border-radius:999px;padding:7px 14px;font:700 14px Cairo,sans-serif;cursor:pointer}'
  +'#ylRate .tags button.on{border-color:#0B5D2E;background:#E6F4EC;color:#0B5D2E}'
  +'#ylRate textarea{width:100%;min-height:80px;border:1.5px solid #D5DDD8;border-radius:14px;padding:12px;font:600 15px Cairo,sans-serif;background:#fff;color:#1A2B21;box-sizing:border-box;margin-top:4px}'
  +'#ylRate .blk{display:flex;align-items:center;gap:10px;margin:14px 0;font:600 14px Cairo,sans-serif;color:#1A2B21}'
  +'#ylRate .send{width:100%;background:#0B5D2E;color:#fff;border:0;border-radius:16px;min-height:52px;font:800 17px Cairo,sans-serif;cursor:pointer;margin-top:4px}'
  +'#ylRate .send:disabled{opacity:.5}'
  +'#ylRate .skip{width:100%;background:transparent;color:#637A6C;border:0;padding:12px;font:600 14px Cairo,sans-serif;cursor:pointer;margin-top:4px}';
 document.head.appendChild(css);

 function el(tag,cls,text,parent){var e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;if(parent)parent.appendChild(e);return e;}
 function money(n){try{return Number(n||0).toLocaleString('en');}catch(e){return String(Math.round(Number(n)||0));}}
 function invoiceNo(trip,dateStr){
  var d=dateStr?new Date(dateStr):new Date();
  if(isNaN(d.getTime()))d=new Date();
  var ymd=d.getFullYear()+String(d.getMonth()+1).padStart(2,'0')+String(d.getDate()).padStart(2,'0');
  var s=String(trip||'DEMO0').replace(/-/g,'').slice(-5).toUpperCase();
  return 'YT-'+ymd+'-'+s;
 }

 // بيانات وهمية للعرض
 function demoData(id){
  var now=new Date().toISOString();
  if(id==='1')return {trip:'DEMO0001AB',name:'مالك عطاونة',car:'كيا سيراتو 2020 · أبيض · 12345',km:3.01,min:9,total:1200,discount:0,pickup_name:'شارع الحمراء',dest_name:'ساحة الأمويين',at:now};
  if(id==='2')return {trip:'DEMO0002CD',name:'أحمد رزوق',car:'هيونداي أكسنت 2018 · فضي · 98765',km:7.45,min:23,total:3400,discount:600,promo_code:'WELCOME20',pickup_name:'جسر الرئيس',dest_name:'المزة فيلات غربية',at:now};
  return null;
 }

 async function enrichKm(x){
  if(x.km!=null||!window.sb)return x;
  try{
   var r=await Promise.race([
    sb.rpc('my_customer_trips'),
    new Promise(function(_,rj){setTimeout(function(){rj(new Error('t'))},3000)})
   ]);
   var t=(r&&r.data||[]).find(function(y){return y.trip===x.trip||y.id===x.trip});
   if(t&&t.km!=null)x.km=t.km;
  }catch(e){}
  return x;
 }

 function tripDetails(x){
  var ov=el('div');ov.id='ylTripD';
  var b=el('div','box',null,ov);
  el('b',null,'تفاصيل المشوار',b).style.cssText='display:block;font:800 17px Cairo,sans-serif;margin-bottom:12px';
  function g(lbl,val){if(!val)return;var r=el('div','grp',null,b);el('b',null,lbl,r);el('span',null,val,r);}
  g('من',x.pickup_name||'موقعي');
  g('إلى',x.dest_name||'بدون وجهة');
  g('الكابتن',x.name||'-');
  g('السيارة',x.car||'-');
  g('المسافة',x.km!=null?((+x.km).toFixed(1)+' كم'):null);
  g('الوقت',x.min!=null?(Math.round(+x.min)+' دقيقة'):null);
  var ok=el('button',null,'تم',b);ok.style.cssText='width:100%;margin-top:14px;background:#0B5D2E;color:#fff;border:0;border-radius:14px;min-height:46px;font:800 16px Cairo,sans-serif;cursor:pointer';
  ok.onclick=function(){ov.remove()};
  ov.onclick=function(e){if(e.target===ov)ov.remove()};
  document.body.appendChild(ov);
 }

 async function show(xRaw){
  if(open)return;open=true;
  var x=await enrichKm(Object.assign({},xRaw));
  var w=el('div');w.id='ylRate';

  var top=el('div','top',null,w);
  var menuBtn=el('button',null,'≡',top);menuBtn.type='button';menuBtn.setAttribute('aria-label','تفاصيل المشوار');
  el('h1',null,'فاتورتك المُفصلة',top);
  var ok=el('button',null,'✓',top);ok.type='button';ok.setAttribute('aria-label','قيّم الكابتن');
  var c=el('div','in',null,w);

  var info=el('div','info',null,c);
  if(x.km!=null){
   var k=el('div',null,null,info);
   k.innerHTML='<svg viewBox="0 0 24 24"><path d="M12 2a7 7 0 017 7c0 5-7 13-7 13S5 14 5 9a7 7 0 017-7z"/><circle cx="12" cy="9" r="2.5"/></svg>';
   el('b',null,(Number(x.km)||0).toFixed(1),k);
   el('span',null,'كم',k);
  }
  var pay=el('div',null,null,info);
  pay.innerHTML='<svg viewBox="0 0 24 24"><rect x="3" y="7" width="18" height="12" rx="2"/><circle cx="12" cy="13" r="2.5"/><path d="M7 11h.01M17 11h.01"/></svg>';
  el('b',null,'كاش',pay);
  el('span',null,'الدفع نقداً',pay);
  if(x.min!=null){
   var t=el('div',null,null,info);
   t.innerHTML='<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>';
   el('b',null,String(Math.round(Number(x.min)||0)),t);
   el('span',null,'دقيقة',t);
  }

  el('div','ino',invoiceNo(x.trip,x.at||x.updated_at),c);
  el('div','lbl','قيمة الفاتورة',c);
  var disc=Number(x.discount)||0,tot=Number(x.total)||0,paid=Math.max(0,tot-disc);
  var noTotal=x.total==null;
  var amt=el('div',noTotal?'amt meter':'amt',null,c);
  amt.textContent=noTotal?'حسب العداد':money(paid);
  if(!noTotal)el('span','cur','ل.س جديدة',amt);
  if(!noTotal&&disc){
   var d=el('div','disc',null,c);
   var r1=el('div','ln',null,d);el('span',null,'سعر الرحلة',r1);el('b',null,money(tot),r1);
   var r2=el('div','ln',null,d);el('span',null,'خصم '+(x.promo_code||''),r2);el('b',null,'- '+money(disc),r2);
  }

  var next=el('button','next','قيّم الكابتن',c);next.type='button';

  function openRating(){
   w.classList.add('v2');c.innerHTML='';
   el('div','ok1','✅',c);
   el('h2',null,'وصلت بالسلامة',c);
   el('div','sub','كيف كان الكابتن'+(function(n){n=String(n||'').replace(/^\s*(ال)?كابتن\s*/,'').trim();return n?' '+n:''})(x.name)+'؟',c);
   if(x.car)el('div','sub',x.car,c);
   var stars=0,sr=el('div','stars',null,c),bs=[];
   for(var i=1;i<=5;i++)(function(n){
    var b=el('button',null,'★',sr);b.type='button';b.setAttribute('aria-label',n+' نجوم');
    b.onclick=function(){stars=n;bs.forEach(function(x,j){x.classList.toggle('on',j<n)});send.disabled=false;drawTags();};
    bs.push(b);
   })(i);
   var GOOD=['سواقة آمنة','سيارة نضيفة','كابتن محترم','وصل بالوقت'],BAD=['سواقة سريعة','السيارة مش نضيفة','تأخّر','أخد طريق أطول','تعامل مش منيح'];
   var tg=el('div','tags',null,c),picked={},tagSet=null;
   function drawTags(){
    var set=stars>=4?GOOD:BAD;if(set===tagSet)return;tagSet=set;picked={};tg.innerHTML='';
    set.forEach(function(t){var b=el('button',null,t,tg);b.type='button';
     b.onclick=function(){picked[t]=!picked[t];b.classList.toggle('on',picked[t])};});
   }
   function noteText(){
    var t=(tagSet||[]).filter(function(k){return picked[k]}).join(' · '),n=note.value.trim();
    return (t&&n?t+' — '+n:t||n).slice(0,300);
   }
   var note=el('textarea',null,null,c);note.placeholder='بدك تحكيلنا شي؟ (اختياري)';note.maxLength=300;
   var bl=el('label','blk',null,c),cb=el('input',null,null,bl);cb.type='checkbox';
   el('span',null,'ما بدي يجيني هالكابتن مرة ثانية',bl);
   var send=el('button','send','إرسال التقييم',c);send.type='button';send.disabled=true;
   var skip=el('button','skip','مش هلأ',c);skip.type='button';
   send.onclick=async function(){
    if(/^DEMO/.test(x.trip)){close();if(window.toast)toast('🧪 تجربة — ما انبعت شي للسيرفر');return;}
    send.disabled=true;send.textContent='عم نبعت...';
    var r=await sb.rpc('rate_trip',{p_trip:x.trip,p_stars:stars,p_note:noteText(),p_block:cb.checked});
    if(r.error){send.disabled=false;send.textContent='إرسال التقييم';if(window.toast)toast('ما انبعت، جرّب كمان مرة');return;}
    close();if(window.toast)toast(cb.checked?'شكراً! ما رح يجيك هالكابتن مرة ثانية':'شكراً على تقييمك 🌟');
   };
   skip.onclick=function(){try{localStorage.setItem('skip_'+x.trip,1)}catch(e){}close();};
  }

  function close(){w.remove();open=false;}
  menuBtn.onclick=function(){tripDetails(x)};
  ok.onclick=openRating;
  next.onclick=openRating;
  document.body.appendChild(w);
 }

 // ?invoice=1 أو 2: عرض تجريبي ببيانات وهمية
 (function(){
  var m=/[?&]invoice=([12])/.exec(location.search);
  if(m){var d=demoData(m[1]);if(d)setTimeout(function(){show(d)},100);}
 })();

 var lastRide=0,lastAsk=0,asking=false;
 async function ask(){
  if(open||asking||document.hidden||!window.sb)return;
  asking=true;lastAsk=Date.now();
  try{var x=(await sb.rpc('pending_rating')).data;if(!x||open||localStorage.getItem('skip_'+x.trip))return;show(x);}finally{asking=false}
 }
 setInterval(function(){var n=Date.now();if(window.activeRide)lastRide=n;
  if(n-lastAsk>=(n-lastRide<120000?5000:n-lastRide<600000?30000:300000))ask();
 },5000);
 document.addEventListener('visibilitychange',function(){if(!document.hidden&&Date.now()-lastAsk>60000)ask()});
})();
