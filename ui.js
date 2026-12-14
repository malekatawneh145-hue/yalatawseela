(function(){
 var $=function(i){return document.getElementById(i)};
 var saved={};try{saved=JSON.parse(localStorage.getItem('yl_saved')||'{}')}catch(e){}
 var pinIcon=L.divIcon({className:'',iconSize:[48,62],iconAnchor:[24,60],html:'<div style="width:48px;height:62px;filter:drop-shadow(0 3px 4px rgba(0,0,0,.35))"><svg width="48" height="62" viewBox="0 0 48 62"><path d="M24 2C12 2 3 11 3 23c0 16 21 37 21 37s21-21 21-37C45 11 36 2 24 2z" fill="#ff8a00" stroke="#fff" stroke-width="3"/><circle cx="24" cy="23" r="13" fill="#fff"/><circle cx="24" cy="19" r="4.5" fill="#ff8a00"/><path d="M15.5 30c1.5-5 5-6.5 8.5-6.5s7 1.5 8.5 6.5z" fill="#ff8a00"/></svg></div>'});
 var dest=null,me=null,meAcc=null,pending=null;
 function setDest(ll){
  if(dest)dest.setLatLng(ll);else dest=L.marker(ll,{icon:pinIcon}).addTo(map);
  window.destLatLng=ll;
  $('msg').textContent='تم تحديد الوجهة ✅';
 }
 function go(ll,pin){map.setView(ll,16);if(pin)setDest(ll)}
 map.on('click',function(e){
  var ll=[e.latlng.lat,e.latlng.lng];
  if(pending){saved[pending]=ll;try{localStorage.setItem('yl_saved',JSON.stringify(saved))}catch(x){}
   $('msg').textContent='تم الحفظ ✅';pending=null;return}
  setDest(ll);
 });
 $('fab').onclick=function(){
  $('msg').textContent='جاري تحديد موقعك...';
  navigator.geolocation.getCurrentPosition(function(p){
   var ll=[p.coords.latitude,p.coords.longitude];
   map.setView(ll,16);
   if(me){me.setLatLng(ll);meAcc.setLatLng(ll).setRadius(p.coords.accuracy)}
   else{
    meAcc=L.circle(ll,{radius:p.coords.accuracy,color:'#1a73e8',weight:1,fillOpacity:.12}).addTo(map);
    me=L.circleMarker(ll,{radius:9,color:'#fff',weight:3,fillColor:'#1a73e8',fillOpacity:1}).addTo(map);
   }
   $('msg').textContent='هاد موقعك الحالي';
  },function(){$('msg').textContent='تعذّر تحديد موقعك، تأكد من إذن الموقع'},{enableHighAccuracy:true,timeout:15000});
 };
 ['home','work'].forEach(function(k){$(k).onclick=function(){
  if(saved[k]){go(saved[k],true);return}
  pending=k;$('msg').textContent='دوس على الخريطة لحفظ مكان '+(k==='home'?'البيت':'الشغل');
 }});
 $('q').addEventListener('keydown',function(e){
  if(e.key!=='Enter')return;
  fetch('https://nominatim.openstreetmap.org/search?format=json&countrycodes=sy&accept-language=ar&limit=1&q='+encodeURIComponent(this.value)).then(function(r){return r.json()}).then(function(r){
   if(r[0])go([+r[0].lat,+r[0].lon],true);else $('msg').textContent='ما لقيت المكان';
  });
 });
})();
