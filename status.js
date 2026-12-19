(function(){
 var seen=null,carMark=null,lastStatus=null;
 var TEXT={pending:'بانتظار كابتن...',coming:'الكابتن جاي عليك 🚕',arrived:'الكابتن وصل 📍',started:'بلشت الرحلة ▶️',finished:'انتهت الرحلة ✅',cancelled:'انلغى الطلب ❌'};

 // زر إلغاء الطلب (بيظهر قبل ما تبلش الرحلة)
 var cancel=document.createElement('button');
 cancel.textContent='إلغاء الطلب';
 cancel.style.cssText='display:none;width:100%;height:46px;margin-top:8px;border:1px solid #BD5F5F;border-radius:16px;background:#fff;color:#BD5F5F;font:700 16px Cairo,sans-serif';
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
  if(x.name&&!done)text+=' | '+x.name+' | '+x.car+' | '+x.phone;
  document.getElementById('msg').textContent=text;
  go.disabled=!done;
  cancel.style.display=(s==='pending'||s==='coming'||s==='arrived')?'block':'none';
  showCar(done?{}:x);
  if(s==='cancelled'&&lastStatus&&lastStatus!=='cancelled'&&lastStatus!=='pending')alert('انلغت الرحلة');
  lastStatus=s;
 }
 setInterval(tick,4000);
})();
