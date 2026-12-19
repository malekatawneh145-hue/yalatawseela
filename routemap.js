// خريطة صغيرة لطريق رحلة سابقة: الخط الحقيقي إذا محفوظ، وغير هيك خط تقريبي من الانطلاق للوجهة
window.showRouteMap=function(box,tripId,sb){
 box.style.cssText='height:190px;border-radius:14px;overflow:hidden;margin:4px 0 10px;background:#e8ece9;position:relative';
 function need(){return window.L?Promise.resolve():new Promise(function(ok,no){var s=document.createElement('script');s.src='vendor/leaflet.js';s.onload=ok;s.onerror=no;document.head.appendChild(s);
  if(!document.querySelector('link[href*="leaflet.css"]')){var l=document.createElement('link');l.rel='stylesheet';l.href='vendor/leaflet.css';document.head.appendChild(l);}});}
 Promise.all([need(),sb.rpc('trip_route',{p_trip:tripId})]).then(function(a){
  var r=a[1],d=r&&r.data;
  if(!d||r.error){box.remove();return;}
  var m=L.map(box,{zoomControl:false,attributionControl:true,dragging:true,scrollWheelZoom:false});
  m.attributionControl.setPrefix(false);
  var gl=false;try{var cv=document.createElement('canvas');gl=!!(window.WebGLRenderingContext&&(cv.getContext('webgl2')||cv.getContext('webgl')));}catch(e){}
  if(gl&&window.maplibregl&&L.maplibreGL){var vl=L.maplibreGL({style:'https://tiles.openfreemap.org/styles/bright',attribution:'© OpenStreetMap'}).addTo(m);if(window.calmMap)calmMap(vl.getMaplibreMap());}
  else L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'© OpenStreetMap'}).addTo(m);
  var pts=(d.path||[]).filter(function(p){return p&&p.length===2});
  var ends=[d.pickup,d.dest].filter(function(p){return p&&p[0]!=null});
  var line;
  if(pts.length>1)line=L.polyline(pts,{color:'#0B5D2E',weight:5,opacity:.9}).addTo(m);
  else if(ends.length===2)line=L.polyline(ends,{color:'#0B5D2E',weight:4,opacity:.7,dashArray:'8 8'}).addTo(m);
  var dot=function(p,c){return L.circleMarker(p,{radius:7,color:'#fff',weight:3,fillColor:c,fillOpacity:1}).addTo(m)};
  var a0=pts.length>1?pts[0]:d.pickup,a1=pts.length>1?pts[pts.length-1]:d.dest;
  if(a0&&a0[0]!=null)dot(a0,'#0B5D2E');if(a1&&a1[0]!=null)dot(a1,'#CE1126');
  if(line)m.fitBounds(line.getBounds(),{padding:[22,22]});else if(a0&&a0[0]!=null)m.setView(a0,15);else{box.remove();return;}
  if(pts.length<2){var n=document.createElement('div');n.textContent='خط تقريبي';n.style.cssText='position:absolute;top:8px;right:8px;z-index:500;background:rgba(255,255,255,.9);color:#333;border-radius:8px;padding:2px 8px;font:700 12px Cairo,sans-serif';box.appendChild(n);}
  setTimeout(function(){m.invalidateSize()},250);
 }).catch(function(){box.remove();});
};
