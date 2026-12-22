// 🧪 staging: فاتورة نهاية الرحلة بتصميم جديد + شاشة التقييم بعدها
(function(){
 var open=false;
 var css=document.createElement('style');
 css.textContent=''
  +'#ylRate{position:fixed;inset:0;z-index:100000;background:#F6F8F7;overflow:auto;direction:rtl;font-family:Cairo,sans-serif;color:#1A2B21}'
  // شريط علوي
  +'#ylRate .top{display:flex;align-items:center;justify-content:space-between;background:#fff;padding:calc(14px + env(safe-area-inset-top)) 16px 14px;border-bottom:1px solid #EEF0EE}'
  +'#ylRate .top h1{margin:0;font:800 17px Cairo,sans-serif;color:#1A2B21}'
  +'#ylRate .top button{width:44px;height:44px;border:0;background:#F6F8F7;border-radius:12px;color:#0B5D2E;font:700 24px Cairo,sans-serif;cursor:pointer;line-height:1}'
  +'#ylRate .in{max-width:460px;margin:0 auto;padding:20px 18px calc(28px + env(safe-area-inset-bottom))}'
  // كرت 3 أعمدة
  +'#ylRate .info{background:#EEF2EF;border-radius:18px;padding:18px 10px;display:grid;grid-template-columns:1fr 1fr 1fr;gap:4px;margin-bottom:18px}'
  +'#ylRate .info > div{text-align:center;display:flex;flex-direction:column;align-items:center;gap:6px}'
  +'#ylRate .info svg{width:22px;height:22px;fill:none;stroke:#0B5D2E;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}'
  +'#ylRate .info b{font:800 16px Cairo,sans-serif;color:#1A2B21}'
  +'#ylRate .info span{font:600 12px Cairo,sans-serif;color:#637A6C}'
  // رقم الفاتورة
  +'#ylRate .ino{text-align:center;color:#0B5D2E;font:700 12px "Courier New",monospace;letter-spacing:.8px;margin-bottom:16px;direction:ltr}'
  // قيمة الفاتورة
  +'#ylRate .lbl{text-align:center;color:#637A6C;font:700 14px Cairo,sans-serif;margin:8px 0 2px}'
  +'#ylRate .amt{text-align:center;font:900 52px Cairo,sans-serif;color:#1A2B21;line-height:1}'
  +'#ylRate .cur{display:block;font:700 13px Cairo,sans-serif;color:#637A6C;margin-top:4px}'
  +'#ylRate .disc{margin:16px 0 0;padding:12px 14px;background:#fff;border-radius:14px}'
  +'#ylRate .disc .ln{display:flex;justify-content:space-between;padding:4px 0;font:600 13px Cairo,sans-serif;color:#637A6C}'
  +'#ylRate .disc .ln b{color:#1A2B21}'
  +'#ylRate .next{display:block;width:100%;margin-top:22px;background:#0B5D2E;color:#fff;border:0;border-radius:16px;min-height:52px;font:800 17px Cairo,sans-serif;cursor:pointer}'
  // التقييم (نفس التصميم الأصلي)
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
 function invoiceNo(trip){
  var d=new Date(),ymd=d.getFullYear()+String(d.getMonth()+1).padStart(2,'0')+String(d.getDate()).padStart(2,'0');
  var s=String(trip||'').replace(/-/g,'').slice(-5).toUpperCase();
  return 'YT-'+ymd+'-'+s;
 }
 function show(x){
  if(open)return;open=true;
  var w=el('div');w.id='ylRate';

  // ====== شاشة الفاتورة ======
  var top=el('div','top',null,w);
  el('button',null,'≡',top).type='button';
  el('h1',null,'فاتورتك المُفصلة',top);
  var ok=el('button',null,'✓',top);ok.type='button';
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

  el('div','ino',invoiceNo(x.trip),c);
  el('div','lbl','قيمة الفاتورة',c);
  var disc=Number(x.discount)||0,tot=Number(x.total)||0,paid=Math.max(0,tot-disc);
  var amt=el('div','amt',null,c);amt.textContent=x.total==null?'حسب العداد':money(paid);
  el('span','cur','ل.س جديدة',amt);
  if(x.total!=null&&disc){
   var d=el('div','disc',null,c);
   var r1=el('div','ln',null,d);el('span',null,'سعر الرحلة',r1);el('b',null,money(tot),r1);
   var r2=el('div','ln',null,d);el('span',null,'خصم '+(x.promo_code||''),r2);el('b',null,'- '+money(disc),r2);
  }

  var next=el('button','next','قيّم الكابتن',c);next.type='button';

  // ====== شاشة التقييم (تظهر بعد الكبسة) ======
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
    send.disabled=true;send.textContent='عم نبعت...';
    var r=await sb.rpc('rate_trip',{p_trip:x.trip,p_stars:stars,p_note:noteText(),p_block:cb.checked});
    if(r.error){send.disabled=false;send.textContent='إرسال التقييم';if(window.toast)toast('ما انبعت، جرّب كمان مرة');return;}
    close();if(window.toast)toast(cb.checked?'شكراً! ما رح يجيك هالكابتن مرة ثانية':'شكراً على تقييمك 🌟');
   };
   skip.onclick=function(){try{localStorage.setItem('skip_'+x.trip,1)}catch(e){}close();};
  }

  function close(){w.remove();open=false;}
  ok.onclick=openRating;
  next.onclick=openRating;
  document.body.appendChild(w);
 }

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
