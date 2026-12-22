// كود الخصم: خانة فوق زر "اطلب سيارة". السيرفر هو اللي بيفحص الكود وبيحسب الخصم.
(function(){
 var go=document.getElementById('go');if(!go||typeof sb==='undefined')return;
 var css=document.createElement('style');
 css.textContent='#ylPromo{margin:0 0 10px;font-family:Cairo,sans-serif}'+
  'body.ride-on #ylPromo{display:none}'+
  '#ylPromo .lnk{background:none;border:0;color:#0B5D2E;font:700 14px Cairo,sans-serif;cursor:pointer;padding:4px 0;min-height:40px;display:flex;align-items:center;gap:8px}'+
  '#ylPromo .row{display:flex;gap:8px}'+
  '#ylPromo input{flex:1;min-width:0;height:44px;border:1.5px solid var(--line,#DCE4DF);border-radius:12px;padding:0 12px;font:700 15px Cairo,sans-serif;text-transform:uppercase;direction:ltr;text-align:right}'+
  '#ylPromo .ap{height:44px;border:0;border-radius:12px;background:#0B5D2E;color:#fff;font:700 14px Cairo,sans-serif;padding:0 16px;cursor:pointer}'+
  '#ylPromo .ap:disabled{opacity:.6}'+
  '#ylPromo .err{color:#b42318;font-size:13px;margin-top:4px}'+
  '#ylPromo .chip{display:flex;align-items:center;gap:8px;background:#ecfdf3;border:1.5px solid #abefc6;color:#067647;border-radius:12px;padding:8px 12px;font-weight:700;font-size:14px}'+
  '#ylPromo .chip span{flex:1}#ylPromo .chip button{border:0;background:none;color:#067647;font-size:18px;cursor:pointer}';
 document.head.appendChild(css);
 var box=document.createElement('div');box.id='ylPromo';
 go.parentNode.insertBefore(box,go);
 var ERR={promo_invalid:'الكود مش صحيح أو انتهى',promo_used_up:'هالكود خلص، ما عاد يشتغل',promo_already_used:'استعملت هالكود قبل',promo_too_many:'جرّبت أكواد كتير، استنى ساعة وجرّب'};
 window.promoErr=function(m){for(var k in ERR)if((m||'').indexOf(k)>-1)return ERR[k];return null;};
 function label(p){
  if(p.percent)return 'خصم '+p.percent+'%'+(p.max_discount?' (لحد '+Math.round(p.max_discount).toLocaleString('en')+')':'');
  if(p.amount)return 'خصم '+Math.round(p.amount).toLocaleString('en');
  return 'خصم';
 }
 function closed(){window.promoCode=null;box.innerHTML='<button type="button" class="lnk">'+ylIco('ticket',20)+'<span>عندك كود خصم؟</span></button>';box.firstChild.onclick=open;}
 function open(){
  box.innerHTML='<div class="row"><input id="ylPromoIn" placeholder="اكتب الكود" maxlength="30" autocomplete="off"><button type="button" class="ap">تطبيق</button></div><div class="err"></div>';
  var inp=box.querySelector('input'),ap=box.querySelector('.ap'),er=box.querySelector('.err');
  inp.focus();
  inp.onkeydown=function(e){if(e.key==='Enter')ap.click();};
  ap.onclick=async function(){
   var c=inp.value.trim();if(!c){er.textContent='اكتب الكود أول';return;}
   ap.disabled=true;er.textContent='';
   try{
    var r=await sb.rpc('check_promo',{p_code:c});
    if(r.error)throw r.error;
    if(!r.data||!r.data.ok){er.textContent=window.promoErr(r.data&&r.data.reason)||'الكود مش صحيح';ap.disabled=false;return;}
    applied(r.data);
   }catch(e){er.textContent='ما قدرنا نفحص الكود، جرب كمان مرة';ap.disabled=false;}
  };
 }
 function applied(p){
  window.promoCode=p.code;
  box.innerHTML='<div class="chip">'+ylIco('ticket',20)+'<span></span><button type="button" aria-label="شيل الكود">✕</button></div>';
  box.querySelector('span').textContent=p.code+' · '+label(p);
  box.querySelector('button').onclick=closed;
 }
 window.clearPromo=closed;
 window.usePromoCode=function(c){open();var i=box.querySelector('input');i.value=c;box.querySelector('.ap').click();};
 closed();
})();
