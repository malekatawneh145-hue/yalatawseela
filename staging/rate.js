// 🧪 staging: فاتورة نهاية الرحلة بهوية يلا توصيله + شاشة التقييم
(function(){
 var open=false;
 var BR='#0B5D2E', BRS='#E6F4EC', GOLD='#F5B301', INK='#1A2B21', MUTED='#637A6C', LINE='#E6ECE8';
 var css=document.createElement('style');
 css.textContent=''
  +'#ylRate{position:fixed;inset:0;z-index:100000;background:'+BR+';overflow:auto;direction:rtl;font-family:Cairo,sans-serif;color:'+INK+'}'
  +'#ylRate .hero{background:linear-gradient(145deg,'+BR+' 0%,#0A4A26 100%);color:#fff;padding:calc(18px + env(safe-area-inset-top)) 18px 64px;position:relative}'
  +'#ylRate .hero .nav{display:flex;align-items:center;justify-content:space-between;margin-bottom:22px}'
  +'#ylRate .hero .nav button{width:42px;height:42px;border:0;background:rgba(255,255,255,.15);color:#fff;border-radius:12px;font:700 22px Cairo,sans-serif;cursor:pointer;line-height:1}'
  +'#ylRate .hero .brand{display:flex;align-items:center;gap:8px;font:800 15px Cairo,sans-serif;color:#fff}'
  +'#ylRate .hero .brand span{opacity:.85}'
  +'#ylRate .hero .brand b{color:'+GOLD+'}'
  +'#ylRate .hero .thanks{text-align:center;font:600 14px Cairo,sans-serif;opacity:.85;margin:0 0 10px}'
  +'#ylRate .hero .amt{text-align:center;font:900 60px Cairo,sans-serif;line-height:1;letter-spacing:-1px;color:#fff}'
  +'#ylRate .hero .amt.meter{font-size:30px}'
  +'#ylRate .hero .cur{text-align:center;color:'+GOLD+';font:700 14px Cairo,sans-serif;margin-top:8px;letter-spacing:.5px}'
  +'#ylRate .hero .pill{display:inline-flex;align-items:center;gap:6px;background:rgba(255,255,255,.18);color:#fff;border-radius:999px;padding:5px 14px;font:700 12px Cairo,sans-serif;margin:14px auto 0}'
  +'#ylRate .hero .pill:before{content:"";display:inline-block;width:6px;height:6px;background:'+GOLD+';border-radius:50%}'
  +'#ylRate .hero .pillwrap{display:flex;justify-content:center}'
  +'#ylRate .sheet{background:#fff;margin:-44px 14px 14px;border-radius:24px;padding:22px 20px;box-shadow:0 20px 40px rgba(0,0,0,.18);position:relative;z-index:1}'
  +'#ylRate .sheet h3{margin:0 0 12px;font:800 15px Cairo,sans-serif;color:'+INK+';display:flex;align-items:center;gap:6px}'
  +'#ylRate .sheet h3:before{content:"";width:3px;height:16px;background:'+BR+';border-radius:2px}'
  +'#ylRate .rows{margin:0}'
  +'#ylRate .r{display:flex;align-items:center;gap:12px;padding:10px 0;border-bottom:1px dashed '+LINE+'}'
  +'#ylRate .r:last-child{border:0}'
  +'#ylRate .r .ic{width:34px;height:34px;flex:0 0 34px;border-radius:10px;background:'+BRS+';display:flex;align-items:center;justify-content:center}'
  +'#ylRate .r .ic svg{width:18px;height:18px;fill:none;stroke:'+BR+';stroke-width:2;stroke-linecap:round;stroke-linejoin:round}'
  +'#ylRate .r .lb{flex:1;color:'+MUTED+';font:600 13px Cairo,sans-serif}'
  +'#ylRate .r .vl{font:800 15px Cairo,sans-serif;color:'+INK+';text-align:left}'
  +'#ylRate .r .vl small{display:block;color:'+MUTED+';font:600 11px Cairo,sans-serif}'
  +'#ylRate .disc{margin-top:14px;padding:12px 14px;background:'+BRS+';border-radius:14px;border:1px dashed '+BR+'}'
  +'#ylRate .disc .ln{display:flex;justify-content:space-between;padding:3px 0;font:600 13px Cairo,sans-serif;color:'+INK+'}'
  +'#ylRate .disc .ln b{color:'+BR+'}'
  +'#ylRate .foot{text-align:center;color:#fff;opacity:.6;padding:6px 18px 16px;font:700 11px "Courier New",monospace;letter-spacing:1px;direction:ltr}'
  +'#ylRate .next{margin:0 14px calc(18px + env(safe-area-inset-bottom));background:#fff;color:'+BR+';border:0;border-radius:16px;min-height:54px;font:800 17px Cairo,sans-serif;cursor:pointer;display:block;width:calc(100% - 28px);box-shadow:0 8px 20px rgba(0,0,0,.15)}'
  +'#ylTripD{position:fixed;inset:0;background:#0009;z-index:100001;display:flex;align-items:flex-end;justify-content:center;direction:rtl;font-family:Cairo,sans-serif}'
  +'#ylTripD .box{background:#fff;color:'+INK+';width:100%;max-width:460px;border-radius:22px 22px 0 0;padding:16px 16px calc(20px + env(safe-area-inset-bottom));box-sizing:border-box}'
  +'#ylTripD h4{margin:0 0 12px;font:800 17px Cairo,sans-serif}'
  +'#ylTripD .grp{margin-top:8px;font:600 14px Cairo,sans-serif;color:'+INK+'}'
  +'#ylTripD .grp b{display:block;color:'+MUTED+';font-size:12px;margin-bottom:2px}'
  +'#ylTripD button{width:100%;margin-top:14px;background:'+BR+';color:#fff;border:0;border-radius:14px;min-height:46px;font:800 16px Cairo,sans-serif;cursor:pointer}'
  +'#ylRate.v2{background:#F6F8F7;color:'+INK+'}'
  +'#ylRate.v2 .hero,#ylRate.v2 .sheet,#ylRate.v2 .foot,#ylRate.v2 .next{display:none}'
  +'#ylRate.v2 .in{max-width:460px;margin:0 auto;padding:calc(22px + env(safe-area-inset-top)) 18px calc(22px + env(safe-area-inset-bottom))}'
  +'#ylRate .ok1{text-align:center;font-size:52px;line-height:1}'
  +'#ylRate h2{text-align:center;margin:6px 0 2px;font:800 22px Cairo,sans-serif}'
  +'#ylRate .sub{text-align:center;color:'+MUTED+';font:600 14px Cairo,sans-serif}'
  +'#ylRate .stars{display:flex;justify-content:center;gap:6px;direction:ltr;margin:14px 0}'
  +'#ylRate .stars button{border:0;background:none;font-size:40px;color:#D5DDD8;cursor:pointer;padding:0 2px;line-height:1}'
  +'#ylRate .stars button.on{color:'+GOLD+'}'
  +'#ylRate .tags{display:flex;flex-wrap:wrap;justify-content:center;gap:8px;margin:2px 0 12px}'
  +'#ylRate .tags button{border:1.5px solid '+LINE+';background:#fff;color:'+INK+';border-radius:999px;padding:7px 14px;font:700 14px Cairo,sans-serif;cursor:pointer}'
  +'#ylRate .tags button.on{border-color:'+BR+';background:'+BRS+';color:'+BR+'}'
  +'#ylRate textarea{width:100%;min-height:80px;border:1.5px solid '+LINE+';border-radius:14px;padding:12px;font:600 15px Cairo,sans-serif;background:#fff;color:'+INK+';box-sizing:border-box;margin-top:4px}'
  +'#ylRate .blk{display:flex;align-items:center;gap:10px;margin:14px 0;font:600 14px Cairo,sans-serif;color:'+INK+'}'
  +'#ylRate .send{width:100%;background:'+BR+';color:#fff;border:0;border-radius:16px;min-height:52px;font:800 17px Cairo,sans-serif;cursor:pointer;margin-top:4px}'
  +'#ylRate .send:disabled{opacity:.5}'
  +'#ylRate .skip{width:100%;background:transparent;color:'+MUTED+';border:0;padding:12px;font:600 14px Cairo,sans-serif;cursor:pointer;margin-top:4px}';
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
 function fmtWhen(dateStr){
  var d=dateStr?new Date(dateStr):new Date();
  if(isNaN(d.getTime()))d=new Date();
  try{return d.toLocaleString('ar-SY-u-nu-latn',{dateStyle:'medium',timeStyle:'short'});}catch(e){return d.toISOString().slice(0,16).replace('T',' ');}
 }

 function demoData(id){
  var now=new Date().toISOString();
  if(id==='1')return {trip:'DEMO0001AB',name:'كابتن تجربة',car:'كيا سيراتو 2020 · أبيض · 12345',km:3.01,min:9,total:1200,discount:0,pickup_name:'شارع الحمراء',dest_name:'ساحة الأمويين',at:now};
  if(id==='2')return {trip:'DEMO0002CD',name:'كابتن تجربة',car:'هيونداي أكسنت 2018 · فضي · 98765',km:7.45,min:23,total:3400,discount:600,promo_code:'WELCOME20',pickup_name:'جسر الرئيس',dest_name:'المزة فيلات غربية',at:now};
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
  el('h4',null,'تفاصيل المشوار',b);
  function g(lbl,val){if(!val)return;var r=el('div','grp',null,b);el('b',null,lbl,r);el('span',null,val,r);}
  g('من',x.pickup_name||'موقعي');
  g('إلى',x.dest_name||'بدون وجهة');
  g('الكابتن',x.name||'-');
  g('السيارة',x.car||'-');
  g('المسافة',x.km!=null?((+x.km).toFixed(1)+' كم'):null);
  g('الوقت',x.min!=null?((window.fmtMin?fmtMin(Math.round(+x.min)):(Math.round(+x.min)+' دقيقة'))):null);
  g('التاريخ',fmtWhen(x.at||x.updated_at));
  var ok=el('button',null,'تم',b);ok.onclick=function(){ov.remove()};
  ov.onclick=function(e){if(e.target===ov)ov.remove()};
  document.body.appendChild(ov);
 }

 async function show(xRaw){
  if(open)return;open=true;
  var x=await enrichKm(Object.assign({},xRaw));
  var w=el('div');w.id='ylRate';

  var hero=el('div','hero',null,w);
  var nav=el('div','nav',null,hero);
  var menuBtn=el('button',null,'≡',nav);menuBtn.type='button';menuBtn.setAttribute('aria-label','تفاصيل المشوار');
  var brand=el('div','brand',null,nav);
  brand.innerHTML='<span>يلا</span><b>توصيله</b>';
  var ok=el('button',null,'✓',nav);ok.type='button';ok.setAttribute('aria-label','قيّم الكابتن');

  el('p','thanks','شكراً لاستخدامك يلا توصيله — رحلة آمنة!',hero);
  var disc=Number(x.discount)||0,tot=Number(x.total)||0,paid=Math.max(0,tot-disc);
  var noTotal=x.total==null;
  var amtEl=el('div',noTotal?'amt meter':'amt',null,hero);
  amtEl.textContent=noTotal?'حسب العداد':money(paid);
  if(!noTotal)el('div','cur','ل.س جديدة',hero);
  var pw=el('div','pillwrap',null,hero);
  el('div','pill','الدفع نقداً للكابتن',pw);

  var sh=el('div','sheet',null,w);
  el('h3',null,'ملخص رحلتك',sh);
  var rows=el('div','rows',null,sh);
  function rowItem(iconSvg,lbl,val,sub){
   var r=el('div','r',null,rows);
   var ic=el('div','ic',null,r);ic.innerHTML='<svg viewBox="0 0 24 24">'+iconSvg+'</svg>';
   el('div','lb',lbl,r);
   var v=el('div','vl',null,r);v.textContent=val;
   if(sub){var s=document.createElement('small');s.textContent=sub;v.appendChild(s);}
  }
  if(x.pickup_name)rowItem('<path d="M12 2a7 7 0 017 7c0 5-7 13-7 13S5 14 5 9a7 7 0 017-7z"/><circle cx="12" cy="9" r="2.5"/>','من',x.pickup_name);
  if(x.dest_name)rowItem('<path d="M5 20l6-12 2 5 3-3 3 10z"/>','إلى',x.dest_name);
  if(x.km!=null)rowItem('<circle cx="12" cy="12" r="9"/><path d="M8 12l3 3 5-6"/>','المسافة',(+x.km).toFixed(1)+' كم');
  if(x.min!=null)rowItem('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>','الوقت',(window.fmtMin?fmtMin(Math.round(+x.min)):(Math.round(+x.min)+' دقيقة')));
  if(x.name)rowItem('<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4-6 8-6s7 2 8 6"/>','الكابتن',x.name,x.car||null);

  if(!noTotal&&disc){
   var dc=el('div','disc',null,sh);
   var l1=el('div','ln',null,dc);el('span',null,'سعر الرحلة قبل الخصم',l1);el('b',null,money(tot)+' ل.س',l1);
   var l2=el('div','ln',null,dc);el('span',null,'خصم كود '+(x.promo_code||''),l2);el('b',null,'- '+money(disc)+' ل.س',l2);
  }

  var next=el('button','next','قيّم رحلتك ⭐',w);next.type='button';
  var foot=el('div','foot',null,w);
  var b1=document.createElement('bdi');b1.textContent='#'+invoiceNo(x.trip,x.at||x.updated_at);
  var b2=document.createElement('bdi');b2.textContent=fmtWhen(x.at||x.updated_at);
  foot.appendChild(b1);foot.appendChild(document.createTextNode(' · '));foot.appendChild(b2);

  function openRating(){
   w.classList.add('v2');w.innerHTML='';
   var c=el('div','in',null,w);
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

 // عرض ببيانات وهمية: فقط على staging (ما بيشتغل بالتطبيق الحقيقي)
 // الفحص على pathname فقط (مش hash ولا query) لحتى ما ينزل غلط على الحقيقي
 (function(){
  if(location.pathname.indexOf('/staging/')===-1)return;
  var m=/[?&]invoice=([12])(?:&|$)/.exec(location.search);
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
