// الخريطة: خرائط حديثة (WebGL) إذا الموبايل بيدعمها، وغير هيك خريطة صور عادية (للموبايلات القديمة)
var map=L.map('map').setView([33.5138,36.2765],13);
(function(){
 var gl=false;try{var c=document.createElement('canvas');gl=!!(window.WebGLRenderingContext&&(c.getContext('webgl2')||c.getContext('webgl')||c.getContext('experimental-webgl')));}catch(e){}
 if(gl&&window.maplibregl&&L.maplibreGL){
  try{maplibregl.setRTLTextPlugin(new URL('vendor/mapbox-gl-rtl-text.min.js',location.href).href,null,true);}catch(e){}
  L.maplibreGL({style:'https://tiles.openfreemap.org/styles/bright'}).addTo(map);
 }else{
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'© OpenStreetMap'}).addTo(map);
 }
})();
