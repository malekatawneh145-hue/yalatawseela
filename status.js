(function(){
 var seen=null,carMark=null,lastStatus=null;
 var TEXT={pending:'عم ندوّر على كابتن',coming:'الكابتن جاي عليك 🚕',arrived:'الكابتن وصل 📍',started:'بلشت الرحلة ▶️',finished:'انتهت الرحلة ✅',cancelled:'انلغى الطلب ❌'};

 // بطاقة الرحلة: الحالة + الكابتن + اتصال/واتساب
 var card=document.createElement('div');card.id='ylDriver';
 var sheet=document.getElementById('sheet');sheet.insertBefore(card,sheet.firstChild.nextSibling);
 var SUB={pending:'بندوّر على أقرب كابتن إلك...',coming:'الكابتن بالطريق لعندك',arrived:'الكابتن ناطرك بمكانك',started:'رحلة سعيدة 🌿'};
 function el(t,c,x){var e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e}
 function paintCard(x){
  card.innerHTML='';
  var st=el('div','yl-st');st.append(el('i'),el('span',null,TEXT[x.status]));card.appendChild(st);
  if(!x.name){card.appendChild(el('div','yl-dc',SUB[x.status]||''));return}
  var dc=el('div','yl-dc'),n=el('div','n');
  n.append(el('b',null,x.name),el('span',null,(x.car||'').trim()||'-'),el('span',null,SUB[x.status]||''));
  dc.append(el('div','yl-av','👤'),n);card.appendChild(dc);
  var ph=String(x.phone||'').replace(/\D/g,'');
  if(ph){var a=el('div','yl-acts');
   var call=el('a',null,'📞 اتصال');call.href='tel:'+ph;
   var wa=el('a','wa','💬 واتساب');wa.href='https://wa.me/'+ph.replace(/^00/,'').replace(/^0/,'963');wa.target='_blank';wa.rel='noopener';
   a.append(call,wa);card.appendChild(a);}
 }

 var cancel=document.createElement('button');cancel.id='ylCancel';
 cancel.textContent='إلغاء الطلب';
 cancel.style.cssText='display:none;width:100%;height:46px;margin-top:8px;border:1px solid #A93F38;border-radius:16px;background:#fff;color:#A93F38;font:700 16px Cairo,sans-serif';
 var go=document.getElementById('go');
 go.parentNode.insertBefore(cancel,go.nextSibling);
 cancel.onclick=async function(){
  if(!confirm('أكيد بدك تلغي الطلب؟'))return;
  cancel.disabled=true;
  var r=await sb.rpc('cancel_my_order');
  cancel.disabled=false;
  if(r.error){
   var m=r.error.message;
   alert(m.indexOf('nothing_to_cancel')>-1?'ما في طلب بتقدر تلغيه (يمكن بلشت الرحلة)':'ما زبط الإلغاء: '+m);
   return;
  }
  tick();
 };

 function carIcon(){
  return L.divIcon({className:'',iconSize:[36,36],iconAnchor:[18,18],html:'<div style="font-size:30px;filter:drop-shadow(0 2px 3px rgba(0,0,0,.4))">🚕</div>'});
 }
 function showCar(x){
  var on=x.drv_lat!=null&&x.drv_lng!=null&&window.map;
  if(!on){if(carMark){map.removeLayer(carMark);carMark=null}return}
  var ll=[+x.drv_lat,+x.drv_lng];
  if(carMark)carMark.setLatLng(ll);
  else{carMark=L.marker(ll,{icon:carIcon(),interactive:false}).addTo(map);
   var b=[ll];if(window.pickupLatLng)b.push(window.pickupLatLng);
   if(b.length>1)map.fitBounds(b,{padding:[80,80],maxZoom:16});}
 }

 async function tick(){
  var r=await sb.rpc('my_ride');
  if(r.error||!r.data)return;
  var x=r.data,s=x.status,done=s==='finished'||s==='cancelled';
  var text=TEXT[s];
  // طلب قديم منتهي من جلسة سابقة: ما نعرضه
  if(!text||(done&&seen!==x.order_id)){window.activeRide=false;return;}
  seen=done?null:x.order_id;
  window.activeRide=!done;
  document.getElementById('msg').textContent=text;
  go.disabled=!done;
  cancel.style.display=(s==='pending'||s==='coming'||s==='arrived')?'block':'none';
  showCar(done?{}:x);
  document.body.classList.toggle('ride-on',!done);
  if(!done)paintCard(x);
  if(s==='cancelled'&&lastStatus&&lastStatus!=='cancelled'&&lastStatus!=='pending')alert('انلغت الرحلة');
  lastStatus=s;
 }
 setInterval(tick,4000);
})();
