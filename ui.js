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
