// بعد ما تخلص الرحلة: المبلغ النهائي + تقييم الكابتن
(function(){
 var open=false;
 var css=document.createElement('style');
 css.textContent=''
  +'#ylRate{position:fixed;inset:0;z-index:100000;background:var(--ivory,#F6F8F7);overflow:auto;direction:rtl;font-family:Cairo,sans-serif;color:var(--ink)}'
  +'#ylRate .in{max-width:460px;margin:0 auto;padding:calc(22px + env(safe-area-inset-top)) 18px calc(22px + env(safe-area-inset-bottom))}'
  +'#ylRate .ok1{text-align:center;font-size:52px;line-height:1}'
  +'#ylRate h2{text-align:center;margin:6px 0 2px;font:800 22px Cairo,sans-serif}'
  +'#ylRate .sub{text-align:center;color:var(--muted);font:600 14px Cairo,sans-serif}'
  +'#ylRate .bill{margin:16px 0;background:#fff;border:1px solid var(--line);border-radius:20px;padding:16px;box-shadow:0 6px 22px rgba(10,40,20,.08)}'
  +'#ylRate .tot{text-align:center;font:800 34px Cairo,sans-serif;color:var(--brand)}'
  +'#ylRate .tl{text-align:center;color:var(--muted);font:700 13px Cairo,sans-serif;margin-bottom:8px}'
  +'#ylRate .ln{display:flex;justify-content:space-between;padding:6px 0;border-top:1px dashed var(--line);font:600 14px Cairo,sans-serif}'
  +'#ylRate .ln span:first-child{color:var(--muted)}'
  +'#ylRate .drv{display:flex;align-items:center;gap:12px;margin-top:6px}'
  +'#ylRate .stars{display:flex;justify-content:center;gap:6px;direction:ltr;margin:10px 0}'
  +'#ylRate .stars button{border:0;background:none;font-size:40px;color:#D5DDD8;cursor:pointer;padding:0 2px;line-height:1}'
  +'#ylRate .stars button.on{color:#F5B301}'
  +'#ylRate .tags{display:flex;flex-wrap:wrap;justify-content:center;gap:8px;margin:2px 0 12px}'
  +'#ylRate .tags button{border:1.5px solid var(--line);background:var(--card,#fff);color:var(--ink);border-radius:999px;padding:7px 14px;font:700 14px Cairo,sans-serif;cursor:pointer}'
  +'#ylRate .tags button.on{border-color:var(--brand);background:var(--brand-soft,#E6F4EC);color:var(--brand)}'
  +'#ylRate textarea{width:100%;box-sizing:border-box;min-height:70px;padding:10px 12px;border:1.5px solid var(--line);border-radius:14px;font:600 15px Cairo,sans-serif;resize:none;outline:0;background:#fff}'
  +'#ylRate .blk{display:flex;align-items:center;gap:10px;margin:10px 0;font:700 14px Cairo,sans-serif;color:var(--muted)}'
  +'#ylRate .blk input{accent-color:var(--brand);width:18px;height:18px}'
  +'#ylRate .send{width:100%;height:52px;border:0;border-radius:16px;background:var(--brand);color:#fff;font:800 17px Cairo,sans-serif;cursor:pointer}'
  +'#ylRate .send:disabled{opacity:.45}'
  +'#ylRate .skip{width:100%;height:46px;margin-top:6px;border:0;background:none;color:var(--ink);font:800 15px Cairo,sans-serif;cursor:pointer}';
 document.head.appendChild(css);
 function el(t,c,x,p){var e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;if(p)p.appendChild(e);return e}
 function money(n){return Math.round(Number(n)||0).toLocaleString('en')+' ل.س'}

 function show(x){
  open=true;
  var w=el('div');w.id='ylRate';var c=el('div','in',null,w);
  el('div','ok1','✅',c);
  el('h2',null,'وصلت بالسلامة',c);
  el('div','sub',(x.pickup_name||'')+(x.dest_name?' ← '+x.dest_name:'')+(x.min!=null?' · '+(window.fmtMin?fmtMin(x.min):x.min+' دقيقة'):''),c);

  var bill=el('div','bill',null,c);
  el('div','tl','المبلغ المطلوب كاش للكابتن',bill);
  var disc=Number(x.discount)||0;
  el('div','tot',x.total==null?'حسب العداد':money(Number(x.total)-disc),bill);
  if(x.total!=null&&disc){
   var l1=el('div','ln',null,bill);el('span',null,'سعر الرحلة',l1);el('span',null,money(x.total),l1);
   var l2=el('div','ln',null,bill);el('span',null,'خصم الكود '+(x.promo_code||''),l2);el('span',null,'- '+money(disc),l2);
  }

  el('div','tl','كيف كان الكابتن'+(function(n){n=String(n||'').replace(/^\s*(ال)?كابتن\s*/,'').trim();return n?' '+n:''})(x.name)+'؟',c).style.marginTop='18px';
  if(x.car)el('div','sub',x.car,c);
  var stars=0,sr=el('div','stars',null,c),bs=[];
  for(var i=1;i<=5;i++)(function(n){
   var b=el('button',null,'★',sr);b.type='button';b.setAttribute('aria-label',n+' نجوم');
   b.onclick=function(){stars=n;bs.forEach(function(x,j){x.classList.toggle('on',j<n)});send.disabled=false;drawTags();};
   bs.push(b);
  })(i);
  // كبسات سريعة بعد النجوم (مدح أو مشكلة)، بتنبعت مع الملاحظة
  var GOOD=['سواقة آمنة','سيارة نضيفة','كابتن محترم','وصل بالوقت'],BAD=['سواقة سريعة','السيارة مش نضيفة','تأخّر','أخد طريق أطول','تعامل مش منيح'];
  var tg=el('div','tags',null,c),picked={},tagSet=null;
  function drawTags(){
   var set=stars>=4?GOOD:BAD;if(set===tagSet)return;tagSet=set;picked={};tg.innerHTML='';
   set.forEach(function(t){var b=el('button',null,t,tg);b.type='button';b.setAttribute('aria-pressed','false');
    b.onclick=function(){picked[t]=!picked[t];b.classList.toggle('on',picked[t]);b.setAttribute('aria-pressed',String(!!picked[t]));};});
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

  function close(){w.remove();open=false;}
  send.onclick=async function(){
   send.disabled=true;send.textContent='عم نبعت...';
   var r=await sb.rpc('rate_trip',{p_trip:x.trip,p_stars:stars,p_note:noteText(),p_block:cb.checked});
   if(r.error){send.disabled=false;send.textContent='إرسال التقييم';if(window.toast)toast('ما انبعت، جرّب كمان مرة');return;}
   close();if(window.toast)toast(cb.checked?'شكراً! ما رح يجيك هالكابتن مرة ثانية':'شكراً على تقييمك 🌟');
   // رحلة حلوة: منقترح يشارك التطبيق مع أصحابه (مرة كل أسبوعين بالكثير)
   try{var last=+localStorage.getItem('yl_share_ask')||0;
    if(stars===5&&Date.now()-last>14*864e5&&window.ylSheet){localStorage.setItem('yl_share_ask',Date.now());
     setTimeout(function(){var s=ylSheet('عجبتك الرحلة؟');
      var p=document.createElement('p');p.textContent='شارك يلا توصيله مع أهلك وأصحابك، بيوصلهم رابط التطبيق.';p.style.cssText='margin:0 0 12px;font:600 15px Cairo,sans-serif;color:var(--muted)';
      var b=document.createElement('button');b.type='button';b.textContent='شارك التطبيق';b.style.cssText='width:100%;height:52px;border:0;border-radius:16px;background:var(--brand);color:#fff;font:800 17px Cairo,sans-serif;cursor:pointer';
      var url=location.origin+location.pathname.replace(/[^/]*$/,''),txt='جرّب يلا توصيله، تكسي بسعر واضح قبل ما تطلب:';
      b.onclick=async function(){s.close();try{if(navigator.share){await navigator.share({title:'Yalla Tawseela',text:txt,url:url});return}}catch(e){return}location.href='https://wa.me/?text='+encodeURIComponent(txt+' '+url)};
      s.c.append(p,b);},900);}
   }catch(e){}
  };
  skip.onclick=function(){try{localStorage.setItem('skip_'+x.trip,1)}catch(e){}close();};
  document.body.appendChild(w);
 }

 // منسأل كل 5 ثواني بس قريب من رحلة (أو بعدها بدقيقتين)، وغير هيك كل 30 ثانية، وأبداً والتطبيق بالخلفية
 var lastRide=0,lastAsk=0,asking=false;
 async function ask(){
  if(open||asking||document.hidden||!window.sb)return;
  asking=true;lastAsk=Date.now();
  try{
   var x=(await sb.rpc('pending_rating')).data;
   if(!x||open||localStorage.getItem('skip_'+x.trip))return;
   show(x);
  }finally{asking=false}
 }
 setInterval(function(){
  var n=Date.now();if(window.activeRide)lastRide=n;
  // قريب من رحلة: كل 5 ثواني، لعشر دقايق بعدها: كل 30، وبعدين كل 5 دقايق بس (توفير نت وبطارية)
  if(n-lastAsk>=(n-lastRide<120000?5000:n-lastRide<600000?30000:300000))ask();
 },5000);
 document.addEventListener('visibilitychange',function(){if(!document.hidden&&Date.now()-lastAsk>60000)ask()});
})();
