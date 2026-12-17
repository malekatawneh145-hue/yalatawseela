(function(){
  var markers=[];
  var carIcon=null;
  var lastCenterKey='';

  function getIcon(){
    if(carIcon)return carIcon;
    if(!window.L)return null;
    carIcon=L.divIcon({
      className:'',
      iconSize:[34,20],
      iconAnchor:[17,10],
      html:'<svg width="34" height="20" viewBox="0 0 34 20" style="filter:drop-shadow(0 2px 3px rgba(0,0,0,.35))"><rect x="3" y="5" width="28" height="10" rx="4" fill="#d92b2b" stroke="#fff" stroke-width="1.5"/><path d="M9 5l3-4h10l3 4z" fill="#b91c1c" stroke="#fff" stroke-width="1.2"/><circle cx="10" cy="16" r="2.5" fill="#222"/><circle cx="24" cy="16" r="2.5" fill="#222"/></svg>'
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
      [0.0022, 0.0028],
      [-0.0025, 0.0019],
      [0.0016, -0.0032],
      [-0.0030, -0.0021],
      [0.0036, -0.0010]
    ];
    offsets.forEach(function(o){
      try{
        var m=L.marker([baseLat+o[0], baseLng+o[1]],{icon:icon,interactive:false}).addTo(window.map);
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
