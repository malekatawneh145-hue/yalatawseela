(function(){
 var $=function(i){return document.getElementById(i)};
 var saved={};try{saved=JSON.parse(localStorage.getItem('yl_saved')||'{}')}catch(e){}
 var pinIcon=L.divIcon({className:'',iconSize:[44,44],iconAnchor:[22,40],html:'<div style="font-size:40px;line-height:44px;text-align:center;filter:drop-shadow(0 3px 3px rgba(0,0,0,.35))">&#x1F4CD;</div>'});
 L.Marker.addInitHook(function(){if(this.options.icon===pinIcon)this.options.draggable=true});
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
   setPick(ll);pick.value='موقعي الحالي';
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
 var box=document.createElement('div');
 box.style.cssText='position:fixed;z-index:1001;left:12px;right:12px;top:max(70px,calc(env(safe-area-inset-top) + 66px));background:#fff;border-radius:14px;box-shadow:0 4px 16px rgba(0,0,0,.2);display:none;max-height:45vh;overflow:auto;font:500 15px Cairo,sans-serif';
 document.body.appendChild(box);
 function show(list){
  box.innerHTML='';
  if(!list.length){box.style.display='none';$('msg').textContent='ما لقيت المكان';return}
  list.forEach(function(r){
   var d=document.createElement('div');
   d.style.cssText='padding:12px 14px;border-bottom:1px solid #eee';
   var parts=r.display_name.split(',');
   d.innerHTML='<b>'+parts[0]+'</b><br><span style="color:#6b6b70;font-size:13px">'+parts.slice(1,3).join('،')+'</span>';
   d.onclick=function(){box.style.display='none';active.value=parts[0];var ll=[+r.lat,+r.lon];if(active===pick){setPick(ll);map.setView(ll,16)}else go(ll,true)};
   box.appendChild(d);
  });
  box.style.top=(card.getBoundingClientRect().bottom+6)+'px';box.style.display='block';
 }
   var pick=document.createElement('input'),pickM=null,active=$('q'),card=$('q').parentNode;
 pick.type='search';pick.placeholder='من أين؟';
 pick.style.cssText='flex:0 0 100%;width:100%;box-sizing:border-box;border:0;border-bottom:1px solid #eee;outline:0;background:transparent;font:inherit;padding:8px 4px';
 card.style.flexWrap='wrap';card.style.height='auto';card.insertBefore(pick,card.firstChild);pick.style.display='none';
 $('q').placeholder='إلى أين تريد الذهاب؟';
 pick.addEventListener('focus',function(){active=pick;pick.select()});
 $('q').addEventListener('focus',function(){active=$('q')});
 pick.addEventListener('keydown',function(e){if(e.key==='Enter')search()});
 function setPick(ll){
  window.pickupLatLng=ll;
  if(pickM){pickM.setLatLng(ll);return}
  pickM=L.marker(ll,{draggable:true,icon:L.divIcon({className:'',iconSize:[22,22],iconAnchor:[11,11],html:'<div style="width:14px;height:14px;border-radius:50%;background:#1a9e4b;border:4px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,.4)"></div>'})}).addTo(map);
  pickM.on('dragend',function(){var p=pickM.getLatLng();window.pickupLatLng=[p.lat,p.lng];pick.value='مكان محدد ع الخريطة'});
 }
 var HOODS=[
   {n:'باب السباع',c:'حمص',lat:34.7200,lon:36.7186}
  ];
 fetch('hoods.json').then(function(r){return r.json()}).then(function(d){d.forEach(function(h){if(!HOODS.some(function(x){return x.n===h.n&&x.c===h.c}))HOODS.push(h)})});
 var nz=function(s){return s.replace(/[أإآ]/g,'ا').replace(/ة/g,'ه').replace(/(^|\s)ال/g,'$1').replace(/^حي\s+/,'').trim()};
 var onType=function(){active=this;
  var k=nz(this.value);
  var l=k.length<2?[]:HOODS.filter(function(h){return nz(h.n).indexOf(k)>-1}).slice(0,8).map(function(h){return {display_name:h.n+'، '+h.c,lat:h.lat,lon:h.lon}});
  if(l.length)show(l);else box.style.display='none';
 };
 $('q').addEventListener('input',onType);pick.addEventListener('input',onType);
 function search(){
  var v=active.value.trim();if(!v)return;

  var norm=function(s){return s.replace(/[أإآ]/g,'ا').replace(/ة/g,'ه').replace(/(^|\s)ال/g,'$1').replace(/^حي\s+/,'').replace(/\s+حمص$/,'').trim()};
  var k=norm(v);
  var local=k.length<3?[]:HOODS.filter(function(h){return norm(h.n).indexOf(k)>-1}).map(function(h){return {display_name:h.n+'، '+h.c,lat:h.lat,lon:h.lon}});
  if(local.length){show(local);return;}
  $('msg').textContent='جاري البحث...';
  fetch('https://nominatim.openstreetmap.org/search?format=json&accept-language=ar&limit=6&viewbox=35.7,37.3,42.4,32.3&bounded=1&q='+encodeURIComponent(v)).then(function(r){return r.json()}).then(show).catch(function(){$('msg').textContent='تعذّر البحث، تأكد من الإنترنت'});
 }
 $('q').addEventListener('keydown',function(e){if(e.key==='Enter')search()});
 map.on('movestart',function(){box.style.display='none'});
 $('fab').onclick();
})();
