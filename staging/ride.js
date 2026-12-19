(function(){
var FARE={opening_fee:140,min_fare:200,free_km:2,per_km:140}; function calcFare(km){var x=FARE.opening_fee+Math.max(0,km-FARE.free_km)*FARE.per_km;return Math.round(Math.max(x,FARE.min_fare));} if(typeof sb!=="undefined"){sb.from("fare_settings").select("*").eq("id",1).single().then(function(r){if(r.data)FARE=r.data;});}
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
  fetch('https://router.project-osrm.org/route/v1/driving/'+p(a)+';'+p(b)+'?overview=full&geometries=geojson').then(function(r){return r.json()}).then(function(d){
   if(key!==last)return;
   var r=d.routes[0],km=r.distance/1000;
   var fare=calcFare(km);window.routeFare={key:key,price:fare};window.tripPrice=fare;window.tripKey=key;var fv=document.getElementById('ylFareVal');if(fv&&window.noDestination!==true)fv.textContent=fare+' ل.س';line=L.geoJSON(r.geometry,{style:{color:'#0B5D2E',weight:5}}).addTo(map);
   map.fitBounds(line.getBounds(),{padding:[60,60]});
   info.textContent='🛣️ '+km.toFixed(1)+' كم  ·  ⏱️ '+(window.fmtMin?fmtMin(r.duration/60):Math.round(r.duration/60)+' دقيقة');var eta=document.getElementById('ylEta');if(eta)eta.textContent='سيارة لـ 4 ركاب · '+(window.fmtMin?fmtMin(r.duration/60,1):Math.round(r.duration/60)+' د');
  }).catch(function(){last='';info.textContent='تعذّر حساب الطريق'});
 },1000);
})();
