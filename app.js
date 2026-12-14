maplibregl.setRTLTextPlugin('https://unpkg.com/@mapbox/mapbox-gl-rtl-text@0.2.3/mapbox-gl-rtl-text.min.js',null,true);
var map=L.map('map').setView([33.5138,36.2765],13);
L.maplibreGL({style:'https://tiles.openfreemap.org/styles/bright'}).addTo(map);
var msg=document.getElementById('msg'),from=null,to=null,mFrom=null,mTo=null;
function setFrom(ll){from=ll;if(mFrom)map.removeLayer(mFrom);mFrom=L.marker(ll).addTo(map).bindPopup('انطلاقك')}
document.getElementById('me').onclick=function(){
 msg.textContent='عم نحدد موقعك...';
 navigator.geolocation.getCurrentPosition(function(p){
  var ll=[p.coords.latitude,p.coords.longitude];setFrom(ll);map.setView(ll,15);msg.textContent='تم تحديد موقعك. دوس على الخريطة للوجهة';
 },function(){msg.textContent='ما قدرنا نحدد موقعك، فعّل الموقع'},{enableHighAccuracy:true});
};
map.on('click',function(e){
 to=[e.latlng.lat,e.latlng.lng];if(mTo)map.removeLayer(mTo);
 mTo=L.marker(to).addTo(map).bindPopup('وجهتك').openPopup();
 msg.textContent='تم تحديد الوجهة. اضغط اطلب سيارة';
});
document.getElementById('go').onclick=function(){
 if(!from){msg.textContent='حدد موقعك أولاً (زر موقعي)';return}
 if(!to){msg.textContent='حدد الوجهة على الخريطة';return}
 msg.textContent='عم نبحث عن سائق...';
 setTimeout(function(){
  var d=[from[0]+0.01,from[1]+0.01];
  var car=L.circleMarker(d,{radius:9,color:'#000',fillColor:'#ff8a00',fillOpacity:1}).addTo(map);
  msg.textContent='السائق (تجريبي) بالطريق إلك 🚕';
  var i=0,t=setInterval(function(){
   i++;car.setLatLng([d[0]+(from[0]-d[0])*i/40,d[1]+(from[1]-d[1])*i/40]);
   if(i>=40){clearInterval(t);msg.textContent='وصل السائق ✅'}
  },150);
 },2000);
};
if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js');
fetch('https://tiles.openfreemap.org/styles/bright').then(function(r){return r.json()}).then(function(st){
 st.sprite='https://tiles.openfreemap.org/sprites/ofm_f384/ofm';
 st.layers.forEach(function(ly){
  if(ly.type==='symbol'&&ly.layout&&ly.layout['text-field']&&/shield|ref/.test(ly.id)==false){
   ly.layout['text-field']=['coalesce',['get','name:ar'],['get','name']];
  }
 });
 map.eachLayer(function(l){if(l.options&&l.options.style)map.removeLayer(l)});
 L.maplibreGL({style:st}).addTo(map);
});
(function(){
 var $=function(i){return document.getElementById(i)};
 var saved={};try{saved=JSON.parse(localStorage.getItem('yl_saved')||'{}')}catch(e){}
 function go(ll){map.setView(ll,16)}
 $('fab').onclick=function(){navigator.geolocation.getCurrentPosition(function(p){go([p.coords.latitude,p.coords.longitude])},function(){$('msg').textContent='تعذّر تحديد موقعك'})};
 ['home','work'].forEach(function(k){$(k).onclick=function(){
  if(saved[k]){go(saved[k]);return}
  $('msg').textContent='دوس على الخريطة لحفظ المكان';
  map.once('click',function(e){saved[k]=[e.latlng.lat,e.latlng.lng];try{localStorage.setItem('yl_saved',JSON.stringify(saved))}catch(x){}$('msg').textContent='تم الحفظ ✅'});
 }});
 $('q').addEventListener('keydown',function(e){
  if(e.key!=='Enter')return;
  fetch('https://nominatim.openstreetmap.org/search?format=json&countrycodes=sy&accept-language=ar&limit=1&q='+encodeURIComponent(this.value)).then(function(r){return r.json()}).then(function(r){
   if(r[0])go([+r[0].lat,+r[0].lon]);else $('msg').textContent='ما لقيت المكان';
  });
 });
})();
fetch('https://tiles.openfreemap.org/styles/bright').then(function(r){return r.json()}).then(function(st){
 st.layers.forEach(function(ly){
  if(ly.type==='symbol'&&ly.layout&&ly.layout['text-field']&&/shield|ref/.test(ly.id)==false){
   ly.layout['text-field']=['coalesce',['get','name:ar'],['get','name']];
  }
 });
 map.eachLayer(function(l){if(l.options&&l.options.style)map.removeLayer(l)});
 L.maplibreGL({style:st}).addTo(map);
});
