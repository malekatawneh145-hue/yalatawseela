// كان سكربت مدمج بـ track.html (انفصل لحتى نشيل unsafe-inline من الـ CSP)
(function(){
 var tok=new URLSearchParams(location.search).get('t')||'';
 var T={coming:'الكابتن رايح يجيب الراكب',arrived:'الكابتن وصل لعند الراكب',started:'الرحلة شغّالة'};
 var map=L.map('map',{zoomControl:false,attributionControl:true}).setView([33.5138,36.2765],13);map.attributionControl.setPrefix(false);
 L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'© OpenStreetMap'}).addTo(map);
 var car=null,pk=null,ds=null,fit=false;
 function dot(c){return L.divIcon({className:'',iconSize:[18,18],iconAnchor:[9,9],html:'<div style="width:14px;height:14px;border-radius:50%;background:'+c+';border:3px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.4)"></div>'})}
 function g(i){return document.getElementById(i)}
 function end(m){g('end').style.display='grid';if(m)g('endT').textContent=m;clearInterval(h)}
 async function tick(){
  if(!/^[0-9a-f-]{36}$/i.test(tok))return end('الرابط مش صحيح.');
  var r=await sb.rpc('trip_public',{p_token:tok});
  if(r.error)return;
  var x=r.data;if(!x)return end('الرحلة انتهت أو الرابط خلص. شكرًا إنك تابعت.');
  g('t').textContent=T[x.status]||'الرحلة';
  g('sub').textContent='الكابتن: '+(x.captain||'-');
  var c=g('car');c.textContent='';
  if(x.car){var s=document.createElement('span');s.textContent=x.car;c.appendChild(s)}
  if(x.plate){var p=document.createElement('span');p.className='pl';p.textContent=x.plate;c.appendChild(p)}
  g('pk').textContent=x.pickup_name||'مكان الانطلاق';g('ds').textContent=x.dest_name||'بدون وجهة';
  g('wk').style.display=+x.seen_s>90?'block':'none';
  // قديش صرلو موقع السيارة
  var ss=x.seen_s==null?null:+x.seen_s;
  g('upd').textContent=ss==null?'':ss<20?'موقع السيارة مباشر 🟢':ss<60?'آخر تحديث لموقع السيارة قبل '+ss+' ثانية':ss<3600?'آخر تحديث لموقع السيارة قبل '+Math.round(ss/60)+' دقيقة':'';
  if(x.pickup_lat!=null&&!pk)pk=L.marker([x.pickup_lat,x.pickup_lng],{icon:dot('#1E8E5A')}).addTo(map);
  if(x.dest_lat!=null){if(ds)ds.setLatLng([x.dest_lat,x.dest_lng]);else ds=L.marker([x.dest_lat,x.dest_lng],{icon:dot('#CE1126')}).addTo(map)}
  if(x.drv_lat!=null){
   var ll=[x.drv_lat,x.drv_lng];
   if(car)car.setLatLng(ll);else car=L.marker(ll,{icon:L.divIcon({className:'',iconSize:[34,34],iconAnchor:[17,17],html:'<div style="font-size:28px">🚕</div>'})}).addTo(map);
   if(!fit){fit=true;var b=[ll];if(pk)b.push(pk.getLatLng());if(ds)b.push(ds.getLatLng());map.fitBounds(b,{padding:[60,60],maxZoom:16})}
   else if(!map.getBounds().contains(ll))map.panTo(ll);
  }
 }
 var h=setInterval(function(){if(!document.hidden)tick()},6000);tick();
})();
