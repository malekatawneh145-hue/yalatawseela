(function(){
  var markers=[];
  var carIcon=null;
  var lastCenterKey='';

  function getIcon(){
    if(carIcon)return carIcon;
    if(!window.L)return null;
    carIcon=L.divIcon({
      className:'',
      iconSize:[24,42],
      iconAnchor:[12,21],
      html:'<svg width="24" height="42" viewBox="0 0 24 42" style="filter:drop-shadow(0 3px 5px rgba(0,0,0,.35))">'
          +'<rect x="3" y="2" width="18" height="38" rx="7" fill="#ffffff" stroke="#BD5F5F" stroke-width="1.8"/>'
          +'<path d="M5.5 13 C6 9, 18 9, 18.5 13 L17.5 19 L6.5 19 Z" fill="#2c3e50"/>'
          +'<rect x="6.5" y="19.5" width="11" height="10" rx="2" fill="#f8fafc"/>'
          +'<path d="M6.5 30 L17.5 30 L18.2 34 C18 36, 6 36, 5.8 34 Z" fill="#2c3e50"/>'
          +'<rect x="4" y="4" width="4" height="2" rx="1" fill="#fde047"/>'
          +'<rect x="16" y="4" width="4" height="2" rx="1" fill="#fde047"/>'
          +'<rect x="4" y="37" width="4.5" height="1.8" rx=".9" fill="#ef4444"/>'
          +'<rect x="15.5" y="37" width="4.5" height="1.8" rx=".9" fill="#ef4444"/>'
          +'</svg>'
    });
    return carIcon;
  }

  function clearCars(){
    markers.forEach(function(m){
      try{if(window.map)window.map.removeLayer(m);}catch(e){}
    });
    markers=[];
  }

  function renderNearby(center){
    var icon=getIcon();
    if(!window.map||!icon)return;
    clearCars();
    if(!center||center[0]==null||center[1]==null)return;
    var baseLat=+center[0], baseLng=+center[1];
    var offsets=[
      [0.0022, 0.0028, 35],
      [-0.0025, 0.0019, 140],
      [0.0016, -0.0032, 260],
      [-0.0030, -0.0021, 210],
      [0.0036, -0.0010, 95]
    ];
    offsets.forEach(function(o){
      try{
        var m=L.marker([baseLat+o[0], baseLng+o[1]],{icon:icon,interactive:false}).addTo(window.map);
        var el=m.getElement();
        if(el){
          var svg=el.querySelector('svg');
          if(svg)svg.style.transform='rotate('+o[2]+'deg)';
        }
        markers.push(m);
      }catch(e){}
    });
  }

  setInterval(function(){
    if(!window.map||!window.L)return;
    var c=window.pickupLatLng||(typeof window.map.getCenter==='function'?window.map.getCenter():null);
    if(!c)return;
    var lat=c.lat!==undefined?c.lat:c[0];
    var lng=c.lng!==undefined?c.lng:c[1];
    if(lat==null||lng==null||isNaN(lat)||isNaN(lng))return;
    var key=(+lat).toFixed(4)+','+(+lng).toFixed(4);
    if(key!==lastCenterKey){
      lastCenterKey=key;
      renderNearby([+lat,+lng]);
    }
  },1000);
})();
