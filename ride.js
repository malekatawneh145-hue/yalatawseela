(function(){
window.FARE=null; window.FARE_LOADED=false;
function calcFare(km){if(!window.FARE)return null; var F=window.FARE; var x=F.opening_fee+Math.max(0,km-F.free_km)*F.per_km; return Math.round(Math.max(x,F.min_fare));}
// تحميل الأسعار من fare_settings مع إعادة محاولة (1.5ث → 10ث)، مهلة 8ث لكل محاولة، وتحديث كل 5 دقايق بعد النجاح
(function(){var delay=1500,prev='';function load(){if(typeof sb==="undefined"){setTimeout(load,delay);return}var done=false; var tm=setTimeout(function(){if(done)return;done=true;delay=Math.min(delay*1.5,10000);setTimeout(load,delay)},8000); sb.from("fare_settings").select("*").eq("id",1).single().then(function(r){if(done)return;done=true;clearTimeout(tm);if(r&&r.data){var cur=JSON.stringify(r.data);window.FARE=r.data;window.FARE_LOADED=true;if(cur!==prev){last='';prev=cur;}delay=1500;setTimeout(load,300000)}else{delay=Math.min(delay*1.5,10000);setTimeout(load,delay)}}).catch(function(){if(done)return;done=true;clearTimeout(tm);delay=Math.min(delay*1.5,10000);setTimeout(load,delay)})}load();})();
 var info=document.createElement('div');
 info.id='ylInfo';
 var m=document.getElementById('msg');m.parentNode.insertBefore(info,m.nextSibling);
 var last='',line=null;
 setInterval(function(){
  var a=window.pickupLatLng,b=window.destLatLng;if(!a||!b){if(line){map.removeLayer(line);line=null}if(last){last="";info.textContent=""}return;}
  var key=String(a)+'|'+String(b);if(key===last)return;last=key;
  if(line){map.removeLayer(line);line=null}
  info.textContent='جاري حساب السعر...';
  var p=function(x){return Array.isArray(x)?[x[1],x[0]]:[x.lng,x.lat]};
  // طريق من سيرفر الخرائط (مع مهلة 7 ثواني). إذا ما ردّ: تقدير من المسافة المباشرة ×1.3، والسعر بيضل شغّال
  var ctl=window.AbortController?new AbortController():null,tm=setTimeout(function(){if(ctl)ctl.abort()},7000);
  fetch('https://router.project-osrm.org/route/v1/driving/'+p(a)+';'+p(b)+'?overview=full&geometries=geojson',ctl?{signal:ctl.signal}:{}).then(function(r){return r.json()}).then(function(d){
   clearTimeout(tm);if(key!==last)return;
   var r=d&&d.routes&&d.routes[0];if(!r)throw new Error('no route');
   show(r.distance/1000,r.duration/60,L.geoJSON(r.geometry,{style:{color:'#0B5D2E',weight:5}}),false);
  }).catch(function(){
   clearTimeout(tm);if(key!==last)return;
   var A=Array.isArray(a)?a:[a.lat,a.lng],B=Array.isArray(b)?b:[b.lat,b.lng];
   var km=map.distance(A,B)/1000*1.3;
   show(km,km/25*60+3,L.polyline([A,B],{color:'#0B5D2E',weight:4,dashArray:'8 8'}),true);
  });
  function show(km,min,ln,approx){
   var fare=calcFare(km);
   if(fare==null){window.routeFare=null;window.tripPrice=null;window.tripKey=null;var fvl=document.getElementById('ylFareVal');if(fvl&&window.noDestination!==true)fvl.textContent='عم نحسب السعر';}
   else{window.routeFare={key:key,price:fare};window.tripPrice=fare;window.tripKey=key;var fv=document.getElementById('ylFareVal');if(fv&&window.noDestination!==true)fv.textContent=fare.toLocaleString('en');}
   line=ln.addTo(map);
   // الطريق كله فوق اللوحة، مش تحتها
   document.body.classList.add('has-dest');var sh=document.getElementById('sheet').offsetHeight||380,top=document.getElementById('top').offsetHeight||56;
   map.fitBounds(line.getBounds(),{paddingTopLeft:[44,top+56],paddingBottomRight:[44,Math.min(sh+18,innerHeight-top-190)],maxZoom:16});
   info.textContent=(approx?'حوالي ':'')+km.toFixed(1)+' كم · '+(window.fmtMin?fmtMin(min):Math.round(min)+' دقيقة');var eta=document.getElementById('ylEta');if(eta)eta.textContent='سيارة لـ 4 ركاب · '+(window.fmtMin?fmtMin(min,1):Math.round(min)+' د');
  }
 },1000);
})();
