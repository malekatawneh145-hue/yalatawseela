(function(){
 var BASE=100, KM=50; /* أسعار تجريبية، غيّرها */
 var info=document.createElement('div');
 info.style.cssText='text-align:center;font-weight:700;padding:6px';
 var m=document.getElementById('msg');m.parentNode.insertBefore(info,m.nextSibling);
 var last='',line=null;
 setInterval(function(){
  var a=window.pickupLatLng,b=window.destLatLng;if(!a||!b)return;
  var key=String(a)+'|'+String(b);if(key===last)return;last=key;
  if(line){map.removeLayer(line);line=null}
  info.textContent='جاري حساب السعر...';
  var p=function(x){return Array.isArray(x)?[x[1],x[0]]:[x.lng,x.lat]};
  fetch('https://router.project-osrm.org/route/v1/driving/'+p(a)+';'+p(b)+'?overview=full&geometries=geojson').then(function(r){return r.json()}).then(function(d){
   if(key!==last)return;
   var r=d.routes[0],km=r.distance/1000;
   window.tripPrice=Math.round(BASE+KM*km);window.tripKey=key;line=L.geoJSON(r.geometry,{style:{color:'#ff8a00',weight:5}}).addTo(map);
   map.fitBounds(line.getBounds(),{padding:[60,60]});
   info.textContent='🚗 اقتصادي · '+km.toFixed(1)+' كم · '+Math.round(r.duration/60)+' د · '+Math.round(BASE+KM*km)+' ل.س · 💵 نقداً';
  }).catch(function(){last='';info.textContent='تعذّر حساب الطريق'});
 },1000);
})();
