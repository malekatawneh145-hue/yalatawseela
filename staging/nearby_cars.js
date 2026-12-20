// سيارات حقيقية قريبة (كباتن مقبولين فاتحين التطبيق وفاضيين) من nearby_cars بالسيرفر
(function(){
  var markers=[],icon=null,lastKey='',lastAt=0;

  function getIcon(){
    if(icon||!window.L)return icon;
    icon=L.divIcon({className:'',iconSize:[24,42],iconAnchor:[12,21],
      html:'<svg width="24" height="42" viewBox="0 0 24 42" style="filter:drop-shadow(0 3px 5px rgba(0,0,0,.35))">'
        +'<rect x="3" y="2" width="18" height="38" rx="7" fill="#ffffff" stroke="#0B5D2E" stroke-width="1.8"/>'
        +'<path d="M5.5 13 C6 9, 18 9, 18.5 13 L17.5 19 L6.5 19 Z" fill="#2c3e50"/>'
        +'<rect x="6.5" y="19.5" width="11" height="10" rx="2" fill="#f8fafc"/>'
        +'<path d="M6.5 30 L17.5 30 L18.2 34 C18 36, 6 36, 5.8 34 Z" fill="#2c3e50"/>'
        +'</svg>'});
    return icon;
  }
  function clear(){markers.forEach(function(m){try{map.removeLayer(m)}catch(e){}});markers=[];}

  var tickN=0,moving=false,hooked=false;
  function hook(){if(hooked||!window.map||!map.on)return;hooked=true;map.on('movestart',function(){moving=true});map.on('moveend',function(){moving=false})}
  setInterval(async function(){
    if(!window.map||!window.sb||!getIcon()||document.hidden)return;
    hook();
    // توفير الإنترنت: منحدّث السيارات القريبة كل 10 ثواني بدل 2
    if(window.ylSaveData&&(tickN++%5))return;
    if(window.activeRide){clear();return;}
    var c=window.pickupLatLng||map.getCenter();
    var lat=c.lat!==undefined?c.lat:c[0],lng=c.lng!==undefined?c.lng:c[1];
    var key=(+lat).toFixed(3)+','+(+lng).toFixed(3);
    if(key===lastKey&&Date.now()-lastAt<15000)return;
    // وقت سحب الخريطة ما منسأل كل ثانيتين: منستنى توقف، وبين سؤالين 6 ثواني على الأقل
    if(moving||Date.now()-lastAt<6000)return;
    lastKey=key;lastAt=Date.now();
    var r=await sb.rpc('nearby_cars',{p_lat:+lat,p_lng:+lng});
    if(r.error||!Array.isArray(r.data))return;
    clear();
    r.data.forEach(function(p){
      var m=L.marker([+p.lat,+p.lng],{icon:icon,interactive:false}).addTo(map);
      var svg=m.getElement()&&m.getElement().querySelector('svg');
      if(svg)svg.style.transform='rotate('+Math.round(Math.random()*360)+'deg)';
      markers.push(m);
    });
  },2000);
})();
