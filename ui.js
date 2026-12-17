(function(){
  var $=function(i){return document.getElementById(i);};
  var saved={};try{saved=JSON.parse(localStorage.getItem('yl_saved')||'{}')}catch(e){}

  window.createPickupIcon=function(){
    return L.divIcon({
      className:'',
      iconSize:[28,38],
      iconAnchor:[14,38],
      html:'<svg width="28" height="38" viewBox="0 0 28 38" style="filter:drop-shadow(0 2px 4px rgba(0,0,0,.3))"><path d="M14 1C7.4 1 2 6.4 2 13c0 9.2 12 24 12 24s12-14.8 12-24C26 6.4 20.6 1 14 1z" fill="#BD5F5F" stroke="#fff" stroke-width="2"/><circle cx="14" cy="13" r="4.5" fill="#fff"/></svg>'
    });
  };

  window.createDestIcon=function(){
    return L.divIcon({
      className:'',
      iconSize:[28,38],
      iconAnchor:[14,38],
      html:'<svg width="28" height="38" viewBox="0 0 28 38" style="filter:drop-shadow(0 2px 4px rgba(0,0,0,.3))"><path d="M14 1C7.4 1 2 6.4 2 13c0 9.2 12 24 12 24s12-14.8 12-24C26 6.4 20.6 1 14 1z" fill="#BD5F5F" stroke="#fff" stroke-width="2"/><path d="M11 8v11M11 8h7l-1.5 3L18 14h-7" fill="#fff" stroke="#fff" stroke-width="1.2" stroke-linejoin="round"/></svg>'
    });
  };

  var dest=null,me=null,meAcc=null,pending=null;
  window.setDest=function(ll){
    if(!ll){
      if(dest&&window.map){window.map.removeLayer(dest);dest=null;}
      window.destLatLng=null;
      return;
    }
    var lat=ll.lat!==undefined?ll.lat:ll[0];
    var lng=ll.lng!==undefined?ll.lng:ll[1];
    if(dest)dest.setLatLng([lat,lng]);
    else dest=L.marker([lat,lng],{draggable:true,icon:window.createDestIcon()}).addTo(window.map);
    dest.off('dragend').on('dragend',function(){
      var p=dest.getLatLng();
      window.destLatLng=[p.lat,p.lng];
      if($('q'))$('q').value=p.lat.toFixed(5)+', '+p.lng.toFixed(5);
    });
    window.destLatLng=[lat,lng];
    if($('msg'))$('msg').textContent='تم تحديد الوجهة ✅';
  };

  function go(ll,pin){
    if(window.map)window.map.setView(ll,16);
    if(pin)window.setDest(ll);
  }

  if(window.map){
    window.map.on('click',function(e){
      var ll=[e.latlng.lat,e.latlng.lng];
      if(pending){
        saved[pending]=ll;
        try{localStorage.setItem('yl_saved',JSON.stringify(saved))}catch(e){}
        if($('msg'))$('msg').textContent='تم حفظ المكان ✅';
        pending=null;
        return;
      }
      if(window._mapSelectTarget==='pickup'){
        window.setPick(ll);
        window._mapSelectTarget=null;
        return;
      }
      if(window._mapSelectTarget==='dest'){
        window.setDest(ll);
        window._mapSelectTarget=null;
        return;
      }
    });
  }

  function locateMe(silent){
    if(!navigator.geolocation)return;
    if(!silent&&$('msg'))$('msg').textContent='جاري تحديد موقعك...';
    navigator.geolocation.getCurrentPosition(function(p){
      var ll=[p.coords.latitude,p.coords.longitude];
      if(window.map)window.map.setView(ll,16);
      window.setPick(ll);
      var pickEl=$('pickupInput');
      if(pickEl&&!pickEl.value){
        pickEl.value='موقعي الحالي (GPS)';
      }
      if(window.map){
        if(me){me.setLatLng(ll);meAcc.setLatLng(ll).setRadius(p.coords.accuracy)}
        else{
          meAcc=L.circle(ll,{radius:p.coords.accuracy,color:'#1a73e8',weight:1,fillOpacity:.12}).addTo(window.map);
          me=L.circleMarker(ll,{radius:9,color:'#fff',weight:3,fillColor:'#1a73e8',fillOpacity:1}).addTo(window.map);
        }
      }
      if($('msg'))$('msg').textContent='تم تحديد موقعك الحالي تلقائياً';
    },function(){
      if(!silent&&$('msg'))$('msg').textContent='تعذر تحديد موقعك، تأكد من تفعيل الموقع';
    },{enableHighAccuracy:true,timeout:15000});
  }

  if($('fab'))$('fab').onclick=function(){locateMe(false);};

  ['home','work'].forEach(function(k){
    if($(k))$(k).onclick=function(){
      if(saved[k]){go(saved[k],true);return;}
      pending=k;
      if($('msg'))$('msg').textContent='اضغط على الخريطة لحفظ '+(k==='home'?'البيت':'الشغل');
    };
  });

  var box=document.createElement('div');
  box.style.cssText='position:fixed;z-index:1001;left:12px;right:12px;top:max(70px,calc(env(safe-area-inset-top) + 66px));background:#fff;border-radius:14px;box-shadow:0 4px 16px rgba(0,0,0,.2);display:none;max-height:45vh;overflow:auto;font:500 15px Cairo,sans-serif';
  document.body.appendChild(box);

  var activeInput=null;
  window.showSuggestions=function(list,targetInput){
    activeInput=targetInput||$('q');
    box.innerHTML='';
    if(!list||!list.length){
      box.style.display='none';
      if($('msg'))$('msg').textContent='لا توجد نتائج مطابقة';
      return;
    }
    list.forEach(function(r){
      var d=document.createElement('div');
      d.style.cssText='padding:12px 14px;border-bottom:1px solid #eee;cursor:pointer';
      var parts=r.display_name.split(',');
      d.innerHTML='<b>'+parts[0]+'</b><br><span style="color:#6b6b70;font-size:13px">'+parts.slice(1,3).join('،')+'</span>';
      d.onclick=function(){
        box.style.display='none';
        var ll=[+r.lat,+r.lon];
        if(activeInput){activeInput.value=parts[0];}
        if(activeInput===window._pickInput||activeInput.id==='dpick'){
          window.setPick(ll);
          if(window._pickInput)window._pickInput.value=parts[0];
          if(window.map)window.map.setView(ll,16);
        }else{
          go(ll,true);
          if($('q'))$('q').value=parts[0];
        }
      };
      box.appendChild(d);
    });
    var card=activeInput.closest('.c')||$('top');
    var rect=card.getBoundingClientRect();
    box.style.top=(rect.bottom+6)+'px';
    box.style.display='block';
  };
  window.hideSuggestions=function(){box.style.display='none';};

  var pick=document.createElement('input');
  pick.type='search';
  pick.id='pickupInput';
  pick.placeholder='ادخل موقع بداية الرحلة';
  pick.style.cssText='flex:0 0 100%;width:100%;box-sizing:border-box;border:0;border-bottom:1px solid #eee;outline:0;background:transparent;font:inherit;padding:8px 4px';
  var card=$('q').parentNode;
  card.style.flexWrap='wrap';
  card.style.height='auto';
  card.insertBefore(pick,card.firstChild);
  pick.style.display='none';
  window._pickInput=pick;

  var pickM=null;
  window.setPick=function(ll){
    if(!ll){
      if(pickM&&window.map){window.map.removeLayer(pickM);pickM=null;}
      window.pickupLatLng=null;
      return;
    }
    var lat=ll.lat!==undefined?ll.lat:ll[0];
    var lng=ll.lng!==undefined?ll.lng:ll[1];
    window.pickupLatLng=[lat,lng];
    if(!window.map)return;
    if(pickM)pickM.setLatLng([lat,lng]);
    else pickM=L.marker([lat,lng],{draggable:true,icon:window.createPickupIcon()}).addTo(window.map);
    pickM.off('dragend').on('dragend',function(){
      var p=pickM.getLatLng();
      window.pickupLatLng=[p.lat,p.lng];
      pick.value=p.lat.toFixed(5)+', '+p.lng.toFixed(5);
    });
  };

  var HOODS=[{n:'باب توما',c:'دمشق',lat:33.5165,lon:36.3145},{n:'المزة',c:'دمشق',lat:33.5015,lon:36.2465}];
  fetch('hoods.json').then(function(r){return r.json()}).then(function(d){
    d.forEach(function(h){
      if(!HOODS.some(function(x){return x.n===h.n&&x.c===h.c}))HOODS.push(h);
    });
  }).catch(function(){});

  var nz=function(s){
    return s.replace(/[إأآ]/g,'ا').replace(/ة/g,'ه').replace(/(^|\s)ال/g,'$1').replace(/[^\u0621-\u064A0-9\s,]/g,'').trim();
  };

  window.runSearch=function(inp){
    var val=(inp.value||'').trim();
    if(!val){window.hideSuggestions();return;}
    var k=nz(val);
    var local=HOODS.filter(function(h){return nz(h.n).indexOf(k)>-1}).slice(0,8).map(function(h){
      return {display_name:h.n+'، '+h.c,lat:h.lat,lon:h.lon};
    });
    if(local.length){window.showSuggestions(local,inp);return;}
    if($('msg'))$('msg').textContent='جاري البحث...';
    fetch('https://nominatim.openstreetmap.org/search?format=json&accept-language=ar&limit=6&q='+encodeURIComponent(val))
      .then(function(r){return r.json()})
      .then(function(list){window.showSuggestions(list,inp);})
      .catch(function(){if($('msg'))$('msg').textContent='تعذر البحث، تحقق من الاتصال';});
  };

  $('q').addEventListener('input',function(){window.runSearch($('q'));});
  pick.addEventListener('input',function(){window.runSearch(pick);});
  $('q').addEventListener('keydown',function(e){if(e.key==='Enter')window.runSearch($('q'));});
  pick.addEventListener('keydown',function(e){if(e.key==='Enter')window.runSearch(pick);});
  if(window.map)window.map.on('movestart',function(){window.hideSuggestions();});

  setTimeout(function(){locateMe(true);}, 800);
})();
