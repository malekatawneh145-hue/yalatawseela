(function(){
  var $=function(i){return document.getElementById(i);};
  var saved={};try{saved=JSON.parse(localStorage.getItem('yl_saved')||'{}')}catch(e){}

  window.createPickupIcon=function(){
    return L.divIcon({
      className:'',
      iconSize:[28,38],
      iconAnchor:[14,38],
      html:'<svg width="28" height="38" viewBox="0 0 28 38" style="filter:drop-shadow(0 2px 4px rgba(0,0,0,.3))"><path d="M14 1C7.4 1 2 6.4 2 13c0 9.2 12 24 12 24s12-14.8 12-24C26 6.4 20.6 1 14 1z" fill="#0B5D2E" stroke="#fff" stroke-width="2"/><circle cx="14" cy="13" r="4.5" fill="#fff"/></svg>'
    });
  };

  window.createDestIcon=function(){
    return L.divIcon({
      className:'',
      iconSize:[28,38],
      iconAnchor:[14,38],
      html:'<svg width="28" height="38" viewBox="0 0 28 38" style="filter:drop-shadow(0 2px 4px rgba(0,0,0,.3))"><path d="M14 1C7.4 1 2 6.4 2 13c0 9.2 12 24 12 24s12-14.8 12-24C26 6.4 20.6 1 14 1z" fill="#CE1126" stroke="#fff" stroke-width="2"/><path d="M11 8v11M11 8h7l-1.5 3L18 14h-7" fill="#fff" stroke="#fff" stroke-width="1.2" stroke-linejoin="round"/></svg>'
    });
  };

  var dest=null,me=null,meAcc=null,pending=null;
  window.setDest=function(ll){
    if(!ll){
      if(dest&&window.map){window.map.removeLayer(dest);dest=null;}
      window.destLatLng=null;if(typeof window.resetTierToFirst==='function'){window.resetTierToFirst();}else{updatePriceUI();}
      return;
    }
    var lat=ll.lat!==undefined?ll.lat:ll[0];
    var lng=ll.lng!==undefined?ll.lng:ll[1];
    if(dest)dest.setLatLng([lat,lng]);
    else dest=L.marker([lat,lng],{draggable:false,title:'الوجهة',icon:window.createDestIcon()}).addTo(window.map);
    dest.off('dragend').on('dragend',function(){
      var p=dest.getLatLng();
      window.destLatLng=[p.lat,p.lng];
      window.fillPlaceName([$('q'),$('dq')],p.lat,p.lng);
      updatePriceUI();
    });
    window._ylDestM=dest; // للتحكم من وضع التعديل
    dest.off('click').on('click',function(){ if(!window.ylEditMode.active) window.ylStartEdit('dest'); });
    window.destLatLng=[lat,lng];
    if($('msg'))$('msg').textContent='';
    updatePriceUI();
    // تغيير الوجهة وهو بالرحلة
    if(window.ylChangingDest&&window.activeRide&&window.ylApplyNewDest){
      var nm=($('dq')&&$('dq').value)||($('q')&&$('q').value)||'';
      setTimeout(function(){window.ylApplyNewDest(nm,[lat,lng])},1500);
    }
  };

  function calcFare(){
    if(!window.FARE)return null; // الأسعار لسا ما وصلت
    var F=window.FARE;
    var base=+F.opening_fee;
    var minFare=+F.min_fare;
    var waitFare=0; // ما في أجرة على الوقت

    if(window.noDestination||!window.pickupLatLng||!window.destLatLng){
      return Math.max(minFare, base+waitFare);
    }
    var p1=window.pickupLatLng, p2=window.destLatLng;
    var a1=Array.isArray(p1)?+p1[0]:+p1.lat, o1=Array.isArray(p1)?+p1[1]:+p1.lng;
    var a2=Array.isArray(p2)?+p2[0]:+p2.lat, o2=Array.isArray(p2)?+p2[1]:+p2.lng;
    var dLat=(a2-a1)*111, dLng=(o2-o1)*111*Math.cos(a1*Math.PI/180);
    var km=Math.sqrt(dLat*dLat+dLng*dLng);
    var distFare=0;
    if(km>+F.free_km)distFare=(km-(+F.free_km))*(+F.per_km);
    return Math.max(minFare, Math.round(base+distFare+waitFare));
  }

  function updatePriceUI(){
    var fare=window.routeFareNow?window.routeFareNow():null;
    if(fare==null)fare=calcFare();
    window.tripPrice=fare;
    window.paymentMethod='cash';
    var el=document.getElementById('ylFareVal');
    if(el){if(fare==null)el.textContent='عم نحسب السعر'; else el.textContent=Number(fare).toLocaleString('en');}
  }

  window.selectedTier='economy';
  window.paymentMethod='cash';

  function buildSheetControls(){
    var quick=$('quick');
    var goBtn=$('go');
    if(!quick)return;

    // إخفاء أزرار البيت والشغل من البطاقة السفلية
    ['home','work'].forEach(function(id){
      var b=$(id);
      if(b)b.style.display='none';
    });

    if(document.getElementById('ylSheetBar'))return;
    var wrap=document.createElement('div');
    wrap.id='ylSheetBar';
    wrap.style.cssText='width:100%;margin-bottom:10px;font-family:Cairo,sans-serif';

    // بطاقة نوع السيارة + السعر، وتحتها طريقة الدفع
    wrap.innerHTML=''
      +'<button type="button" id="tierCar" style="display:none"></button>'
      +'<button type="button" id="tierEco" class="yl-opt">'
      +'  <span class="yl-opt-ic">'+ylCarSide(52,'#0B5D2E')+'</span>'
      +'  <span class="yl-opt-tx"><b>اقتصادي</b><small id="ylEta">سيارة لـ 4 ركاب</small></span>'
      +'  <b class="yl-opt-pr" id="ylFareVal"></b>'
      +'</button>'
      +'<div class="yl-pay">'+ylIco('cash')+'<b>كاش للكابتن</b><small>بالليرة السورية الجديدة</small></div>';

    if(goBtn&&goBtn.parentNode===quick){
      quick.insertBefore(wrap,goBtn);
    }else{
      quick.appendChild(wrap);
    }

    var bCar=document.getElementById('tierCar');
    var bEco=document.getElementById('tierEco');
    function setTier(t){
      window.selectedTier=t;
      if(bCar&&bEco){
        if(t==='standard'){
          bCar.style.border='2px solid #0B5D2E';bCar.style.background='#E5F0E9';bCar.style.color='#222';
          bEco.style.border='1.5px solid #e5e7eb';bEco.style.background='#fff';bEco.style.color='#4b5563';
        }else{
          bEco.style.border='2px solid #0B5D2E';bEco.style.background='#E5F0E9';bEco.style.color='#222';
          bCar.style.border='1.5px solid #e5e7eb';bCar.style.background='#fff';bCar.style.color='#4b5563';
        }
      }
      updatePriceUI();
    }
    if(bCar)bCar.onclick=function(){setTier('standard');};
    if(bEco)bEco.onclick=function(){setTier('economy');};window.resetTierToFirst=function(){setTier('economy');};setTier('economy');
  }

  window.triggerSavedPlace=triggerSavedPlace;
  window.savePlaceOnMap=function(k){pending=k;if(window.toast)toast('اضغط على مكان '+(k==='home'?'البيت':'الشغل')+' بالخريطة لنحفظه 📍',4000);};
  window.forgetPlace=function(k){delete saved[k];};
  window.setSavedPlace=function(k,ll){saved[k]=ll;try{localStorage.setItem('yl_saved',JSON.stringify(saved))}catch(e){}};
  function triggerSavedPlace(k){
    if(saved[k]){
      go(saved[k],true);
      if($('q'))$('q').value=(k==='home'?'البيت':'الشغل');
      window.hideSuggestions();
      return;
    }
    pending=k;
    if($('msg'))$('msg').textContent='اضغط على الخريطة لحفظ '+(k==='home'?'البيت':'الشغل');
    if(window.toast)toast('اضغط على مكان '+(k==='home'?'البيت':'الشغل')+' بالخريطة لنحفظه 📍',4000);
  }

  var box=document.createElement('div');
  box.style.cssText='position:fixed;z-index:1001;left:12px;right:12px;top:max(70px,calc(env(safe-area-inset-top) + 66px));background:#fff;border-radius:14px;box-shadow:0 4px 16px rgba(0,0,0,.2);display:none;max-height:52vh;overflow:auto;font:500 15px Cairo,sans-serif';
  document.body.appendChild(box);

  var savedRow=document.createElement('div');
  savedRow.style.cssText='display:flex;gap:8px;padding:8px 12px;border-bottom:1px solid #f0f0f0;background:#fafafa';
  savedRow.innerHTML=''
    +'<button type="button" id="ylSavedHome" style="flex:1;padding:8px 10px;border-radius:10px;border:1px solid #e5e7eb;background:#fff;font:700 13px Cairo,sans-serif;cursor:pointer">🏠 البيت</button>'
    +'<button type="button" id="ylSavedWork" style="flex:1;padding:8px 10px;border-radius:10px;border:1px solid #e5e7eb;background:#fff;font:700 13px Cairo,sans-serif;cursor:pointer">💼 الشغل</button>';

  var mapPickBtn=document.createElement('div');
  mapPickBtn.style.cssText='padding:10px 14px;border-bottom:1px solid #eee;cursor:pointer;font:700 14px Cairo,sans-serif;color:#0B5D2E';
  mapPickBtn.textContent='📍 حدد موقعك على الخريطة';
  mapPickBtn.onclick=function(){
    box.style.display='none';
    window._mapSelectTarget='dest';
    if($('msg'))$('msg').textContent='اضغط على الخريطة لتحديد الوجهة';
  };

  var resultsList=document.createElement('div');
  box.appendChild(savedRow);
  box.appendChild(mapPickBtn);
  box.appendChild(resultsList);

  document.getElementById('ylSavedHome').onclick=function(){triggerSavedPlace('home');};
  document.getElementById('ylSavedWork').onclick=function(){triggerSavedPlace('work');};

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
        if(window.toast)toast('تم حفظ المكان ✅ اضغطه مرة ثانية لتطلب عليه');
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

  // الزبون رفض إذن الموقع (أو ما قدرنا نجيبه): شرح بسيط + يحدد مكانه بإيده
  var helpShown=false;
  function locationHelp(denied){
    if(helpShown||!window.ylSheet)return;
    // لا نغطّي رحلة شغّالة. undefined = حالة ابتدائية، نجرّب 6 مرات كل ثانية ثم نعرض
    if(window.activeRide===true)return;
    if(window.activeRide===undefined){
      if(!locationHelp._t)locationHelp._t=0;
      if(locationHelp._t<6){locationHelp._t++;setTimeout(function(){locationHelp(denied)},1000);return;}
      // بعد 6 ثواني لم تصل الحالة: نعرض
    }
    helpShown=true;
    var s=ylSheet(denied?'الموقع مسكّر':'ما قدرنا نلاقي موقعك');
    var p=document.createElement('p');p.style.cssText='margin:0 0 12px;font:600 15px Cairo,sans-serif;color:var(--muted);white-space:pre-line';
    p.textContent=denied?'مشان الكابتن يعرف وين يجي، فعّل الموقع للتطبيق:\n• من إعدادات المتصفح ← الأذونات ← الموقع ← سماح\n• أو حدد مكانك على الخريطة بإيدك هلأ':'تأكد إن الـ GPS شغّال بالموبايل، أو حدد مكانك على الخريطة.';
    var a=document.createElement('button');a.type='button';a.className='ok';a.textContent='حدد مكاني على الخريطة';
    a.onclick=function(){s.close();if(window.pickPickupOnMap)pickPickupOnMap();};
    var b=document.createElement('button');b.type='button';b.className='sec';b.textContent='جرّب كمان مرة';
    b.onclick=function(){s.close();helpShown=false;locateMe(false);};
    s.c.append(p,a,b);
  }
  // القراءة الأولى للـ GPS ممكن تكون بعيدة كيلو أو أكتر: منضل نحسّنها 20 ثانية، إلا إذا الزبون حرّك الدبوس بإيده
  function refine(first){
    if(!navigator.geolocation||refine.w!=null)return;
    var mine=first,best=1e9;
    refine.w=navigator.geolocation.watchPosition(function(p){
      var a=p.coords.accuracy||1e9,cur=window.pickupLatLng;
      var moved=cur&&mine&&(Math.abs((cur.lat!=null?cur.lat:cur[0])-mine[0])>1e-6||Math.abs((cur.lng!=null?cur.lng:cur[1])-mine[1])>1e-6);
      if(moved){stop();return}
      if(a>=best)return;best=a;
      var ll=[p.coords.latitude,p.coords.longitude];mine=ll;window.setPick(ll);
      window._ylPickAuto=true;window._ylPickAt=Date.now();
      if(me){me.setLatLng(ll);meAcc.setLatLng(ll).setRadius(a)}
      if(window.map)window.map.setView(ll,window.map.getZoom());
      if($('msg'))$('msg').textContent=a>100?'موقعك تقريبي (± '+Math.round(a)+' متر). اسحب الخريطة لتحط الدبوس بمكانك بالزبط':'تم تحديد موقعك بدقة ✅';
      if(a<=50)stop();
      updatePriceUI();
    },function(){stop()},{enableHighAccuracy:true,maximumAge:0,timeout:20000});
    var t=setTimeout(stop,20000);
    function stop(){clearTimeout(t);if(refine.w!=null){navigator.geolocation.clearWatch(refine.w);refine.w=null}}
  }
  function locateMe(silent){
    if(!navigator.geolocation)return;
    if(!silent&&$('msg'))$('msg').textContent='جاري تحديد موقعك...';
    navigator.geolocation.getCurrentPosition(function(p){
      var ll=[p.coords.latitude,p.coords.longitude];
      if(window.map&&!(silent&&window.activeRide)){ // برحلة: الخريطة على السيارة والزبون (status.js)
        // مكانه بنص الجزء اللي مبيّن من الخريطة، مش تحت لوحة "وين رايح؟"
        var hm=document.getElementById('ylHome'),hh=hm?hm.getBoundingClientRect().height:0,mm=window.map,ct=hh?mm.unproject(mm.project(ll,16).add([0,(hh-60)/2]),16):ll;
        if(!locateMe.done&&mm.flyTo)mm.flyTo(ct,16,{duration:1.2});else mm.setView(ct,16);locateMe.done=1;}
      window.setPick(ll);
      var pickEl=$('pickupInput');
      if(pickEl&&!pickEl.value){
        pickEl.value='موقعي الحالي';
      }
      if(window.map){
        if(me){me.setLatLng(ll);meAcc.setLatLng(ll).setRadius(p.coords.accuracy)}
        else{
          meAcc=L.circle(ll,{radius:p.coords.accuracy,color:'#1a73e8',weight:1,fillOpacity:.12}).addTo(window.map);
          me=L.circleMarker(ll,{radius:9,color:'#fff',weight:3,fillColor:'#1a73e8',fillOpacity:1}).addTo(window.map);
        }
      }
      var acc=Math.round(p.coords.accuracy||0);
      if($('msg'))$('msg').textContent=acc>100?'موقعك تقريبي (± '+acc+' متر). اسحب الخريطة لتحط الدبوس بمكانك بالزبط':'تم تحديد موقعك الحالي تلقائياً';
      // الانطلاق جاي من GPS (مش تحديد يدوي): منسمح بتحديثه تلقائياً إذا قدُم
      window._ylPickAuto=true;window._ylPickAt=Date.now();
      updatePriceUI();
      if(acc>100)refine(ll);
    },function(err){
      if(!silent&&$('msg'))$('msg').textContent='تعذر تحديد موقعك، تأكد من تفعيل الموقع';
      if(!window.pickupLatLng)locationHelp(err&&err.code===1);
    },{enableHighAccuracy:true,timeout:15000});
  }

  if($('fab'))$('fab').onclick=function(){locateMe(false);};
  window.ylLocate=locateMe;

  var activeInput=null;
  function openSearchMenu(list,targetInput){
    activeInput=targetInput||$('q');
    var inDest=!!(activeInput.closest&&activeInput.closest('#dest'));
    resultsList.innerHTML='';
    if(list&&list.length){
      list.forEach(function(r){
        var d=document.createElement('div');
        if(r._head){
          d.style.cssText='padding:8px 14px;background:var(--brand-soft);color:var(--brand);font:800 13px Cairo,sans-serif';
          d.textContent=r.display_name;d.setAttribute('role','heading');d.setAttribute('aria-level','3');
          resultsList.appendChild(d);
          return;
        }
        if(r._disabled){
          d.style.cssText='padding:12px 14px;border-bottom:1px solid #eee;color:#6b6b70;font:600 14px Cairo,sans-serif;text-align:center';
          d.textContent=r.display_name;
          resultsList.appendChild(d);
          return;
        }
        d.style.cssText='padding:12px 14px;border-bottom:1px solid #eee;cursor:pointer';
        var parts=r.display_name.split(/[,،]/);
        var b=document.createElement('b');b.textContent=parts[0];
        var sub=document.createElement('span');sub.style.cssText='color:#6b6b70;font-size:13px';sub.textContent=parts.slice(1,3).join('،');
        d.append(b,document.createElement('br'),sub);
        d.onclick=function(){
          box.style.display='none';
          var ll=[+r.lat,+r.lon];
          if(activeInput){activeInput.value=parts[0];}
          if(activeInput===window._pickInput||activeInput.id==='dpick'){
            window.setPick(ll);
            if(window._pickInput)window._pickInput.value=parts[0];
            if(window.map)window.map.setView(ll,16);
            if(inDest&&$('dq'))$('dq').focus();
          }else{
            window.noDestination=false;
            go(ll,true);
            if($('q'))$('q').value=parts[0];
            if(window.addRecent)addRecent(parts[0],ll);
            if(window.closeDest)closeDest();
          }
          if(inDest){resultsList.innerHTML='';$('dresults').style.display='none';}
        };
        resultsList.appendChild(d);
      });
    }else if((activeInput.value||'').trim()){
      if($('msg'))$('msg').textContent='لا توجد نتائج مطابقة';
    }
    if(inDest){
      // صفحة "وين رايح؟" مفتوحة: النتائج بتنعرض جواها مش وراها
      $('dresults').appendChild(resultsList);
      $('dresults').style.display=resultsList.children.length?'block':'none';
      box.style.display='none';
      return;
    }
    if(resultsList.parentNode!==box)box.appendChild(resultsList);
    var card=activeInput.closest('.c')||$('top');
    var rect=card.getBoundingClientRect();
    box.style.top=(rect.bottom+6)+'px';
    box.style.display='block';
  }

  window.showSuggestions=function(list,targetInput){openSearchMenu(list,targetInput);};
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
  // وضع تعديل الموقع: الدبوس ثابت بشكل افتراضي، وبس نكبس "✏️ تعديل الموقع" بيصير قابل للتحريك
  // نحفظ الإحداثيات القديمة، ولو خرج من الوضع بدون "تم" بنرجّعها
  window.ylEditMode = { active: false, which: null, backup: null };
  window.ylStartEdit = function (which) {
    var m = which === 'pick' ? window._ylPickM : window._ylDestM;
    if (!m) return;
    var cur = m.getLatLng();
    window.ylEditMode = { active: true, which: which, backup: [cur.lat, cur.lng] };
    m.dragging && m.dragging.enable();
    m.setOpacity(1);
    showEditBar();
  };
  function cancelEdit() {
    if (!window.ylEditMode.active) return;
    var e = window.ylEditMode, m = e.which === 'pick' ? window._ylPickM : window._ylDestM;
    if (m && e.backup) { m.setLatLng(e.backup); if (e.which === 'pick') window.pickupLatLng = e.backup; else window.destLatLng = e.backup; updatePriceUI(); }
    endEdit();
  }
  function confirmEdit() {
    if (!window.ylEditMode.active) return;
    var e = window.ylEditMode, m = e.which === 'pick' ? window._ylPickM : window._ylDestM;
    if (m) {
      var p = m.getLatLng();
      if (e.which === 'pick') { window.pickupLatLng = [p.lat, p.lng]; window.fillPlaceName && window.fillPlaceName([$('pickupInput'), $('dpick')].filter(Boolean), p.lat, p.lng); }
      else { window.destLatLng = [p.lat, p.lng]; window.fillPlaceName && window.fillPlaceName([$('q'), $('dq')].filter(Boolean), p.lat, p.lng); }
      updatePriceUI();
    }
    endEdit();
  }
  function endEdit() {
    var e = window.ylEditMode, m = e.which === 'pick' ? window._ylPickM : window._ylDestM;
    if (m && m.dragging) m.dragging.disable();
    window.ylEditMode = { active: false, which: null, backup: null };
    hideEditBar();
  }
  function showEditBar() {
    var b = document.getElementById('ylEditBar');
    if (!b) {
      b = document.createElement('div'); b.id = 'ylEditBar';
      b.style.cssText = 'position:fixed;top:calc(72px + env(safe-area-inset-top));left:50%;transform:translateX(-50%);z-index:900;display:flex;gap:8px;background:rgba(18,22,20,.92);color:#fff;padding:8px 12px;border-radius:999px;font:700 14px Cairo,sans-serif;direction:rtl;box-shadow:0 6px 18px rgba(0,0,0,.3)';
      b.innerHTML = '<span>اسحب الدبوس على المكان الصح</span>' +
        '<button type="button" id="ylEditOk" style="border:0;background:#12A150;color:#fff;padding:6px 14px;border-radius:999px;font:800 14px Cairo,sans-serif;cursor:pointer">✓ تم</button>' +
        '<button type="button" id="ylEditNo" style="border:0;background:transparent;color:#fff;padding:6px 10px;font:700 14px Cairo,sans-serif;cursor:pointer;opacity:.8">إلغاء</button>';
      document.body.appendChild(b);
      document.getElementById('ylEditOk').onclick = confirmEdit;
      document.getElementById('ylEditNo').onclick = cancelEdit;
    }
    b.style.display = 'flex';
  }
  function hideEditBar() { var b = document.getElementById('ylEditBar'); if (b) b.style.display = 'none'; }

  window.setPick=function(ll){
    if(!ll){
      if(pickM&&window.map){window.map.removeLayer(pickM);pickM=null;}
      window.pickupLatLng=null;
      updatePriceUI();
      return;
    }
    var lat=ll.lat!==undefined?ll.lat:ll[0];
    var lng=ll.lng!==undefined?ll.lng:ll[1];
    window.pickupLatLng=[lat,lng];
    window._ylPickAuto=false; // تحديد يدوي افتراضاً؛ locateMe بيرجّعها true بعد ما يستدعينا
    updatePriceUI();
    if(!window.map)return;
    if(pickM)pickM.setLatLng([lat,lng]);
    else pickM=L.marker([lat,lng],{draggable:false,title:'مكان الانطلاق',icon:window.createPickupIcon()}).addTo(window.map);
    pickM.off('dragend').on('dragend',function(){
      var p=pickM.getLatLng();
      window.pickupLatLng=[p.lat,p.lng];
      window.fillPlaceName([pick,$('dpick')],p.lat,p.lng);
      updatePriceUI();
    });
    window._ylPickM=pickM;
    pickM.off('click').on('click',function(){ if(!window.ylEditMode.active) window.ylStartEdit('pick'); });
  };

  // المطارات والبلدات والمدن اللي مش موجودة بقائمة الأحياء
  // الإحداثيات مركز البلدة من GeoNames
  var FAR=[
    ['مطار دمشق الدولي','ريف دمشق',33.4115,36.5156],['مطار حلب الدولي','حلب',36.1807,37.2244],['مطار اللاذقية','جبلة',35.4011,35.9487],['مطار القامشلي','القامشلي',37.0206,41.1914],
    ['مطار دير الزور','دير الزور',35.2854,40.176],['الزبداني','ريف دمشق',33.7249,36.1005],['بلودان','ريف دمشق',33.7253,36.1274],['مضايا','ريف دمشق',33.6903,36.1035],
    ['سرغايا','ريف دمشق',33.8104,36.1579],['عين الفيجة','ريف دمشق',33.6153,36.1829],['الديماس','ريف دمشق',33.5874,36.0926],['صيدنايا','ريف دمشق',33.6947,36.3715],
    ['معلولا','ريف دمشق',33.8453,36.5451],['رنكوس','ريف دمشق',33.7562,36.3883],['عسال الورد','ريف دمشق',33.8645,36.4139],['يبرود','ريف دمشق',33.9692,36.6573],
    ['النبك','ريف دمشق',34.024,36.7285],['دير عطية','ريف دمشق',34.0954,36.7679],['قارة','ريف دمشق',34.1556,36.7428],['القطيفة','ريف دمشق',33.7385,36.6007],
    ['الرحيبة','ريف دمشق',33.7442,36.7039],['جيرود','ريف دمشق',33.8071,36.7386],['الضمير','ريف دمشق',33.6439,36.6938],['عرطوز','ريف دمشق',33.4214,36.1442],
    ['جديدة عرطوز','ريف دمشق',33.4333,36.1667],['سعسع','ريف دمشق',33.282,36.0195],['زاكية','ريف دمشق',33.3341,36.1588],['حران العواميد','ريف دمشق',33.4489,36.56],
    ['دمشق','',33.5102,36.2913],['حلب','',36.2012,37.1612],['حمص','',34.7241,36.7256],['حماة','',35.1318,36.7578],
    ['اللاذقية','',35.5313,35.7909],['طرطوس','',34.889,35.8866],['درعا','',32.6189,36.1021],['السويداء','',32.709,36.5695],
    ['إدلب','',35.9306,36.6339],['دير الزور','',35.3359,40.1408],['الرقة','',35.9528,39.0079],['الحسكة','',36.5024,40.7477],
    ['القامشلي','',37.0522,41.2314],['الساعة الجديدة','حمص',34.7308,36.7095],['تدمر','حمص',34.5624,38.284],['القصير','حمص',34.5078,36.5803],['الرستن','حمص',34.9267,36.7324],
    ['تلكلخ','حمص',34.6684,36.26],['السلمية','حماة',35.0113,37.0532],['مصياف','حماة',35.0653,36.3406],['محردة','حماة',35.2479,36.5725],
    ['السقيلبية','حماة',35.3667,36.3936],['صافيتا','طرطوس',34.821,36.1177],['مشتى الحلو','طرطوس',34.8746,36.251],['الدريكيش','طرطوس',34.8951,36.143],
    ['القدموس','طرطوس',35.0986,36.1598],['بانياس','طرطوس',35.1819,35.9487],['جبلة','اللاذقية',35.3621,35.9276],['القرداحة','اللاذقية',35.4564,36.0591],
    ['صلنفة','اللاذقية',35.5982,36.1877],['كسب','اللاذقية',35.9264,35.9897],['الباب','حلب',36.3705,37.5157],['منبج','حلب',36.5282,37.955],
    ['اعزاز','حلب',36.5874,37.0466],['عفرين','حلب',36.5119,36.8695],['جسر الشغور','إدلب',35.8142,36.3198],['أريحا','إدلب',35.8137,36.6096],
    ['معرة النعمان','إدلب',35.6483,36.6769],['سراقب','إدلب',35.8645,36.8059],['بصرى الشام','درعا',32.5174,36.4816],['نوى','درعا',32.8865,36.0391],
    ['إزرع','درعا',32.8671,36.2507],['الصنمين','درعا',33.0719,36.1832],['شهبا','السويداء',32.8524,36.6285],['صلخد','السويداء',32.492,36.7111],
    ['خان أرنبة','القنيطرة',33.1838,35.8916],['الطبقة','الرقة',35.8376,38.5483],['الميادين','دير الزور',35.0198,40.4515],['البوكمال','دير الزور',34.4523,40.9185]
  ].map(function(x){return {n:x[0],c:x[1],lat:x[2],lon:x[3]}});

  var HOODS=[{n:'باب توما',c:'دمشق',lat:33.5165,lon:36.3145},{n:'المزة',c:'دمشق',lat:33.5015,lon:36.2465}];
  // قائمة الأحياء كبيرة (370KB): منجيبها بس لما الزبون يبلش يبحث، أو بعد ما يفتح التطبيق بـ 5 ثواني
  var hoodsP=null;
  window.loadHoods=function(){
    if(!hoodsP)hoodsP=fetch('hoods.json?v=3').then(function(r){return r.json()}).then(function(d){
      d.forEach(function(h){
        if(!HOODS.some(function(x){return x.n===h.n&&x.c===h.c}))HOODS.push(h);
      });
    }).catch(function(){hoodsP=null;});
    return hoodsP;
  };
  setTimeout(window.loadHoods,5000);
  // اسم المكان بدل الأرقام: أقرب حي فورًا، وبعدين اسم الشارع من الخريطة إذا في نت
  function hkm(a,b,c,d){var r=Math.PI/180,x=Math.sin((c-a)*r/2),y=Math.sin((d-b)*r/2);return 12742*Math.asin(Math.sqrt(x*x+Math.cos(a*r)*Math.cos(c*r)*y*y));}
  window.nearHood=function(lat,lng){
    var best=null,bd=40;
    HOODS.forEach(function(h){var d=hkm(lat,lng,h.lat,h.lon);if(d<bd){bd=d;best=h;}});
    if(!best)return 'مكان على الخريطة';
    var city=best.c&&best.c!==best.n?'، '+best.c:'';
    if(bd>3)return 'قرب '+(best.c||best.n);
    return (bd<0.6?best.n:'قرب '+best.n)+city;
  };
  // أسماء الشوارع بتنحفظ بالموبايل (أقل طلبات لسيرفر الأسماء المجاني)
  var nameCache={},lastRev=0;
  try{nameCache=JSON.parse(localStorage.getItem('yl_pn')||'{}')||{}}catch(e){nameCache={}}
  function keepName(k,n){nameCache[k]=n;try{var ks=Object.keys(nameCache);if(ks.length>300)ks.slice(0,ks.length-300).forEach(function(x){delete nameCache[x]});localStorage.setItem('yl_pn',JSON.stringify(nameCache))}catch(e){}}
  window.placeName=function(lat,lng){
    var k=lat.toFixed(4)+','+lng.toFixed(4);
    if(nameCache[k])return Promise.resolve(nameCache[k]);
    var quick=window.nearHood(lat,lng);
    if(window.ylSaveData||!navigator.onLine)return Promise.resolve(quick);
    var wait=Math.max(0,1100-(Date.now()-lastRev));lastRev=Date.now()+wait; // ما منبعت أكثر من طلب بالثانية
    return new Promise(function(ok){setTimeout(ok,wait)}).then(function(){
      return fetch('https://nominatim.openstreetmap.org/reverse?format=json&accept-language=ar&zoom=17&lat='+lat+'&lon='+lng);
    }).then(function(r){return r.json()}).then(function(j){
      var a=(j&&j.address)||{};
      var road=a.road||a.pedestrian||a.footway||'';
      var area=a.neighbourhood||a.suburb||a.quarter||a.city_district||'';
      var city=a.city||a.town||a.village||a.municipality||a.county||'';
      if(/^[\d\s.,-]+$/.test(road))road='';
      var parts=[road,area,city].filter(function(x,i,arr){return x&&arr.indexOf(x)===i});
      if(parts.length>2)parts=road?[road,city]:[area,city];
      var n=parts.length?parts.join('، '):((j&&j.name)||quick);
      if(/^\s*$/.test(n))n=quick;
      keepName(k,n);return n;
    }).catch(function(){return quick});
  };
  // بيحط اسم المكان بخانة، بس إذا ما تغيّرت بالنص
  // اسم حقيقي بدل "موقعي الحالي" (للطلب): بيستنى اسم الشارع ثانيتين بالكثير
  window.realPlaceName=function(v,lat,lng){
    v=(v||'').trim();
    if(v&&!/^(موقعي الحالي|موقعك الحالي|مكان ع(لى)? الخريطة)$/.test(v))return Promise.resolve(v);
    if(lat==null||lng==null)return Promise.resolve(v||'مكان على الخريطة');
    var q=window.nearHood(lat,lng);
    return Promise.race([window.placeName(lat,lng),new Promise(function(ok){setTimeout(function(){ok(q)},2500)})]).catch(function(){return q});
  };
  window.fillPlaceName=function(inputs,lat,lng){
    inputs=inputs.filter(Boolean);
    var q=window.nearHood(lat,lng);
    inputs.forEach(function(i){i.value=q});
    window.placeName(lat,lng).then(function(n){inputs.forEach(function(i){if(i.value===q)i.value=n})});
    return q;
  };
  document.addEventListener('focusin',function(e){if(e.target&&e.target.tagName==='INPUT')window.loadHoods();});

  var nz=function(s){
    return s.replace(/[إأآ]/g,'ا').replace(/ة/g,'ه').replace(/ى/g,'ي').replace(/^حي\s+/,'').replace(/(^|\s)ال/g,'$1').replace(/[^\u0621-\u064A0-9,]/g,'');
  };

  // المدن السورية الرئيسية + bounding boxes (لحصر البحث)
  window.YL_CITIES = [
    {n:'دمشق',minLat:33.42,maxLat:33.56,minLon:36.20,maxLon:36.40},
    {n:'ريف دمشق',minLat:33.30,maxLat:33.80,minLon:36.00,maxLon:36.80},
    {n:'حمص',minLat:34.68,maxLat:34.80,minLon:36.68,maxLon:36.80},
    {n:'حلب',minLat:36.10,maxLat:36.30,minLon:36.95,maxLon:37.30},
    {n:'اللاذقية',minLat:35.46,maxLat:35.60,minLon:35.72,maxLon:35.86},
    {n:'حماة',minLat:35.08,maxLat:35.20,minLon:36.68,maxLon:36.80},
    {n:'طرطوس',minLat:34.82,maxLat:34.95,minLon:35.82,maxLon:35.95},
    {n:'درعا',minLat:32.55,maxLat:32.70,minLon:36.05,maxLon:36.20},
    {n:'السويداء',minLat:32.65,maxLat:32.75,minLon:36.52,maxLon:36.62},
    {n:'دير الزور',minLat:35.28,maxLat:35.40,minLon:40.08,maxLon:40.20},
    {n:'الرقة',minLat:35.90,maxLat:36.02,minLon:38.95,maxLon:39.10},
    {n:'الحسكة',minLat:36.44,maxLat:36.56,minLon:40.70,maxLon:40.82},
    {n:'القامشلي',minLat:37.00,maxLat:37.12,minLon:41.14,maxLon:41.26},
    {n:'إدلب',minLat:35.88,maxLat:36.00,minLon:36.57,maxLon:36.70}
  ];
  function cityFromLatLng(lat,lon){ for(var i=0;i<YL_CITIES.length;i++){ var c=YL_CITIES[i]; if(lat>=c.minLat&&lat<=c.maxLat&&lon>=c.minLon&&lon<=c.maxLon) return c; } return null; }
  function cityByName(name){ for(var i=0;i<YL_CITIES.length;i++) if(YL_CITIES[i].n===name) return YL_CITIES[i]; return null; }
  // مدينة الزبون حسب موقعه (مكان الانطلاق). الاختيار اليدوي بس إذا ما في موقع، مشان ما تعلق المدينة القديمة إذا سافر
  window.ylCurrentCity = function(){
    var here=window.pickupLatLng;
    if(here){
      var c=cityFromLatLng(here[0],here[1]); if(c) return c;
      var best=null,bd=40; // برّا حدود المدن: أقرب مدينة لحد 40 كم
      YL_CITIES.forEach(function(x){var d=hkm(here[0],here[1],(x.minLat+x.maxLat)/2,(x.minLon+x.maxLon)/2);if(d<bd){bd=d;best=x}});
      return best;
    }
    try{ return cityByName(localStorage.getItem('yl_city')); }catch(e){ return null; }
  };
  // اختيار المدينة يدوياً (قائمة منسدلة بسيطة)
  window.ylPickCity = function(){
    return new Promise(function(done){
      var bg=document.createElement('div'); bg.style.cssText='position:fixed;inset:0;z-index:2147483000;background:rgba(10,14,12,.55);display:flex;align-items:flex-end;justify-content:center';
      var m=document.createElement('div'); m.style.cssText='background:#fff;color:#151816;border-radius:20px 20px 0 0;padding:22px 20px calc(22px + env(safe-area-inset-bottom));width:100%;max-width:460px;font:600 16px Cairo,sans-serif;direction:rtl';
      m.innerHTML='<h3 style="margin:0 0 12px;font:800 20px Cairo,sans-serif">بأي مدينة أنت؟</h3><div style="display:grid;grid-template-columns:1fr 1fr;gap:8px" id="ylCityList"></div>';
      var list=m.querySelector('#ylCityList');
      YL_CITIES.forEach(function(c){ var b=document.createElement('button'); b.type='button'; b.textContent=c.n; b.style.cssText='padding:12px;border:1.5px solid #D5DDD8;border-radius:12px;background:#fff;color:#151816;font:700 16px Cairo,sans-serif;cursor:pointer'; b.onclick=function(){ try{localStorage.setItem('yl_city',c.n);}catch(e){} bg.remove(); done(c); }; list.appendChild(b); });
      bg.appendChild(m); bg.onclick=function(e){ if(e.target===bg){ bg.remove(); done(null); } };
      document.body.appendChild(bg);
    });
  };

  window.runSearch=function(inp){
    if(!hoodsP||!hoodsP.done){var lp=window.loadHoods();if(lp&&!lp.hooked){lp.hooked=1;lp.then(function(){lp.done=1;if(document.activeElement===inp&&inp.value.trim())window.runSearch(inp);});}}
    var val=(inp.value||'').trim();
    if(!val){openSearchMenu([],inp);return;}
    var k=nz(val);
    var city = window.ylCurrentCity();
    // ما في موقع ولا مدينة محفوظة: نطلب من الزبون يختارها (مرة وحدة)
    if(!city && !window.pickupLatLng && !window._ylCityAsked){
      window._ylCityAsked = true;
      window.ylPickCity().then(function(c){ if(c) window.runSearch(inp); });
      return;
    }
    var here=window.pickupLatLng||(city?[(city.minLat+city.maxLat)/2,(city.minLon+city.maxLon)/2]:window.map&&[window.map.getCenter().lat,window.map.getCenter().lng]);
    var cname=city&&(city.n==='ريف دمشق'?'دمشق':city.n); // أحياء الريف محفوظة تحت دمشق
    // الترتيب: كل شي بمدينته أول، وبعده برّا المدينة من الأقرب للأبعد
    var inside=[],outside=[],seen=[];
    HOODS.concat(FAR).forEach(function(h){
      var t=nz(h.n),i=t.indexOf(k);if(i<0)return;
      var own=!!cname&&(h.c===cname||(cname==='دمشق'&&h.c==='ريف دمشق')); // الشام وريفها سوا
      // برّا المدينة: الكلمة لازم تكون بأول كلمة من الاسم، مش بنصها ("حلب" ما بتجيب "شارع الحلبي" من مدينة تانية)
      var ws=h.n.split(/\s+/).some(function(w,n,a){var r=a.slice(n).join(' ');return nz(r).indexOf(k)===0||(n&&w[0]==='و'&&nz(r.slice(1)).indexOf(k)===0)}); // "درعا والسويداء"
      if(!own&&(k.length<2||!ws))return;
      if(seen.some(function(x){return x.t===t&&Math.abs(x.h.lat-h.lat)+Math.abs(x.h.lon-h.lon)<0.03}))return;
      var x={h:h,t:t,ws:ws,full:t===k,s:(t===k?0:i===0?1:3)+(h.p?1:0),d:here?hkm(here[0],here[1],h.lat,h.lon):0,display_name:h.n+'، '+(h.c||'سوريا'),lat:h.lat,lon:h.lon};
      seen.push(x);(own?inside:outside).push(x);
    });
    // الحروف بنص الكلمة ("مزة" جوّا "حمزة") بس إذا ما في شي أوضح
    if(seen.some(function(x){return x.ws}))inside=inside.filter(function(x){return x.ws});
    inside.sort(function(a,b){return a.s-b.s||a.d-b.d});inside=inside.slice(0,12);
    // الأقرب أول. الأماكن اللي بنفس المنطقة (15 كم): الاسم المطابق قبل غيره ("حمص" قبل "جامعة حمص")
    var near=function(a,b){return Math.round(a.d/15)-Math.round(b.d/15)||b.full-a.full||a.d-b.d};
    outside.sort(near);
    var full=outside.filter(function(x){return x.full}).slice(0,4); // الاسم المطابق ما بينقصّ من القائمة لو كان بعيد
    outside=full.concat(outside.filter(function(x){return full.indexOf(x)<0}).slice(0,8-full.length)).sort(near);
    var T=function(t){return window.ylT?ylT(t):t};
    var show=function(top){
      var l=top.slice();
      if(outside.length){if(cname)l.push({_head:true,display_name:T('برّا')+' '+T(cname)+' · '+T('الأقرب أول')});l=l.concat(outside)}
      window.showSuggestions(l,inp);
    };
    clearTimeout(window._ylSrchT);
    if(inside.length||(!cname&&outside.length)){show(inside);return;}
    // ما في شي بمدينته بقائمتنا: منسأل الخريطة عن مدينته أول، والأماكن البعيدة بتضل تحت
    if(outside.length)show([{display_name:T('عم ندوّر ب')+T(cname)+'...',_disabled:true}]);
    else if($('msg'))$('msg').textContent='جاري البحث...';
    // منستنى ليوقف كتابة قبل ما نسأل سيرفر الخرائط المجاني (كان طلب لكل حرف)، وما منعرض نتيجة لكلمة قديمة
    var same=function(){return (inp.value||'').trim()===val};
    var none=function(t){return {display_name:t,lat:null,lon:null,_disabled:true}};
    window._ylSrchT=setTimeout(function(){if(!same())return;
    var url='https://nominatim.openstreetmap.org/search?format=json&accept-language=ar&countrycodes=sy&limit=6&q='+encodeURIComponent(val);
    var get=function(u){return fetch(u).then(function(r){return r.json()})};
    (city?get(url+'&viewbox='+city.minLon+','+city.minLat+','+city.maxLon+','+city.maxLat+'&bounded=1'):Promise.resolve([]))
      .then(function(list){
        if(!same())return;
        if(list.length||outside.length){show(list.length?list:[none(T('ما لقينا ب')+T(cname)+'. '+T('فيك تختار من الخريطة'))]);return;}
        // ولا شي بمدينته ولا بقائمتنا: منجرّب مرة وحدة بكل سوريا (بعد ثانية، حد السيرفر المجاني)، من الأقرب للأبعد
        return new Promise(function(ok){setTimeout(ok,city?1100:0)}).then(function(){return same()?get(url):[]}).then(function(l){
          if(!same())return;
          if(here)l.sort(function(a,b){return hkm(here[0],here[1],+a.lat,+a.lon)-hkm(here[0],here[1],+b.lat,+b.lon)});
          var rif=cname==='دمشق'?l.filter(function(x){return /(ريف|محافظة) دمشق/.test(x.display_name)}):[];
          outside=l.filter(function(x){return rif.indexOf(x)<0});
          if(rif.length){show(rif);return;}
          show(l.length?(cname?[none(T('ما لقينا ب')+T(cname)+'. '+T('فيك تختار من الخريطة'))]:[]):[none('ما لقينا نتائج. تأكد من كتابة الاسم أو اختر من الخريطة.')]);
        });
      })
      .catch(function(){if(same()&&outside.length)show([]);else if($('msg'))$('msg').textContent='تعذر البحث، تحقق من الاتصال';});
    },600);
  };

  $('q').addEventListener('focus',function(){openSearchMenu([],$('q'));});
  $('q').addEventListener('input',function(){window.runSearch($('q'));});
  pick.addEventListener('input',function(){window.runSearch(pick);});
  $('q').addEventListener('keydown',function(e){if(e.key==='Enter')window.runSearch($('q'));});
  pick.addEventListener('keydown',function(e){if(e.key==='Enter')window.runSearch(pick);});
  if(window.map)window.map.on('movestart',function(){window.hideSuggestions();});

  buildSheetControls();
  setTimeout(function(){locateMe(true);}, 800);
})();
setTimeout(function(){
  try{
    ['home','work'].forEach(function(id){
      var b=document.getElementById(id);
      if(b)b.style.display='none';
    });
    var quick=document.getElementById('quick');
    var goBtn=document.getElementById('go');
    if(quick&&!document.getElementById('ylSheetBar')){
      var wrap=document.createElement('div');
      wrap.id='ylSheetBar';
      wrap.style.cssText='width:100%;margin-bottom:10px;font-family:Cairo,sans-serif';
      wrap.innerHTML=''
        +'<div style=\"display:flex;gap:10px;margin-bottom:10px\">'
        +'  <button type=\"button\" id=\"tierCar\" style=\"flex:1;padding:10px 8px;border-radius:12px;border:2px solid #0B5D2E;background:#E5F0E9;color:#222;font:700 14px Cairo,sans-serif;cursor:pointer;display:flex;flex-direction:column;align-items:center;gap:4px\">'
        +'    <span style=\"font-size:20px\">🚗</span><span>سيارة</span>'
        +'  </button>'
        +'  <button type=\"button\" id=\"tierEco\" style=\"flex:1;padding:10px 8px;border-radius:12px;border:1.5px solid #e5e7eb;background:#fff;color:#4b5563;font:700 14px Cairo,sans-serif;cursor:pointer;display:flex;flex-direction:column;align-items:center;gap:4px\">'
        +'    <span style=\"font-size:20px\">🚘</span><span>اقتصادي</span>'
        +'  </button>'
        +'</div>'
        +'<div style=\"display:flex;align-items:center;justify-content:space-between;background:#f9fafb;border:1px solid #eceef2;border-radius:12px;padding:10px 14px\">'
        +'  <div style=\"display:flex;align-items:center;gap:8px;font:700 14px Cairo,sans-serif;color:#111827\">'
        +'    <span style=\"font-size:18px\">💵</span><span>نقداً</span>'
        +'  </div>'
        +'  <div style=\"display:flex;align-items:center;gap:6px;font:700 14px Cairo,sans-serif;color:#0B5D2E\">'
        +'    <span>💰</span><span id=\"ylFareVal\">'+(window.tripPrice?Math.round(Number(window.tripPrice)).toLocaleString('en'):'200')+'</span>'
        +'  </div>'
        +'</div>';
      if(goBtn&&goBtn.parentNode===quick)quick.insertBefore(wrap,goBtn);
      else quick.appendChild(wrap);
      var bCar=document.getElementById('tierCar');
      var bEco=document.getElementById('tierEco');
      function pickTier(t){
        window.selectedTier=t;
        if(bCar&&bEco){
          bCar.style.border=t==='standard'?'2px solid #0B5D2E':'1.5px solid #e5e7eb';
          bCar.style.background=t==='standard'?'#E5F0E9':'#fff';
          bEco.style.border=t==='economy'?'2px solid #0B5D2E':'1.5px solid #e5e7eb';
          bEco.style.background=t==='economy'?'#E5F0E9':'#fff';
        }
        var fv=document.getElementById('ylFareVal');
        var p=(typeof window.tripPrice==='number'&&window.tripPrice>0)?window.tripPrice:200;
        window.tripPrice=p;
        if(fv)fv.textContent=Math.round(p).toLocaleString('en');
      }
      if(bCar)bCar.onclick=function(){pickTier('standard');};
      if(bEco)bEco.onclick=function(){pickTier('economy');};
    }
  }catch(e){}
}, 1200);


(function(){
  var $=function(i){return document.getElementById(i);};
  setTimeout(function(){
    var quick=$('quick');
    var goBtn=$('go');
    if(quick && !document.getElementById('ylSheetBar')){
      var wrap=document.createElement('div');
      wrap.id='ylSheetBar';
      wrap.style.cssText='width:100%;margin-bottom:10px;font-family:Cairo,sans-serif';
      wrap.innerHTML=''
        +'<div style="display:flex;gap:10px;margin-bottom:10px">'
        +'  <button type="button" id="tierCar" style="flex:1;padding:10px 8px;border-radius:12px;border:2px solid #0B5D2E;background:#E5F0E9;color:#222;font:700 14px Cairo,sans-serif;cursor:pointer;display:flex;flex-direction:column;align-items:center;gap:4px">'
        +'    <span style="font-size:20px">🚗</span><span>سيارة</span>'
        +'  </button>'
        +'  <button type="button" id="tierEco" style="flex:1;padding:10px 8px;border-radius:12px;border:1.5px solid #e5e7eb;background:#fff;color:#4b5563;font:700 14px Cairo,sans-serif;cursor:pointer;display:flex;flex-direction:column;align-items:center;gap:4px">'
        +'    <span style="font-size:20px">🚘</span><span>اقتصادي</span>'
        +'  </button>'
        +'</div>'
        +'<div style="display:flex;align-items:center;justify-content:space-between;background:#f9fafb;border:1px solid #eceef2;border-radius:12px;padding:10px 14px">'
        +'  <div style="display:flex;align-items:center;gap:8px;font:700 14px Cairo,sans-serif;color:#111827">'
        +'    <span style="font-size:18px">💵</span><span>نقداً</span>'
        +'  </div>'
        +'  <div style="display:flex;align-items:center;gap:6px;font:700 14px Cairo,sans-serif;color:#0B5D2E">'
        +'    <span>💰</span><span id="ylFareVal"></span>'
        +'  </div>'
        +'</div>';
      if(goBtn && goBtn.parentNode===quick)quick.insertBefore(wrap,goBtn);
      else quick.appendChild(wrap);

      var bCar=document.getElementById('tierCar');
      var bEco=document.getElementById('tierEco');
      if(bCar)bCar.onclick=function(){
        window.selectedTier='standard';
        bCar.style.border='2px solid #0B5D2E';bCar.style.background='#E5F0E9';bCar.style.color='#222';
        if(bEco){bEco.style.border='1.5px solid #e5e7eb';bEco.style.background='#fff';bEco.style.color='#4b5563';}
      };
      if(bEco)bEco.onclick=function(){
        window.selectedTier='economy';
        bEco.style.border='2px solid #0B5D2E';bEco.style.background='#E5F0E9';bEco.style.color='#222';
        if(bCar){bCar.style.border='1.5px solid #e5e7eb';bCar.style.background='#fff';bCar.style.color='#4b5563';}
      };
    }
  }, 1000);
})();

// === SECOND TIER ACTIVATION ===
// تفعيل الفئة الثانية (standard) وتحديث السعر تلقائياً
window.tierMultiplier = window.tierMultiplier || 1.3; // عدّل النسبة حسب ما بدك (مثلاً 1.3 = زيادة 30%)

// السعر حسب الطريق الفعلي (من ride.js) إذا كان محسوب لنفس النقطتين
window.routeFareNow=function(){
  var rf=window.routeFare;
  if(!rf||!window.pickupLatLng||!window.destLatLng||window.noDestination===true)return null;
  return rf.key===String(window.pickupLatLng)+'|'+String(window.destLatLng)?rf.price:null;
};

function getBaseSyrianFare(){
  var rf=window.routeFareNow();
  if(rf!=null)return rf;
  if(!window.FARE)return null; // الأسعار لسا ما وصلت
  var F = window.FARE;
  var base = +F.opening_fee, minFare = +F.min_fare;
  var stopSec = Number(window.stoppedSeconds || 0);
  if (!stopSec && window.stoppedMinutes) {
    stopSec = Number(window.stoppedMinutes) * 60;
  }
  var waitFare = 0; // ما في أجرة على الوقت
  if (window.noDestination || !window.pickupLatLng || !window.destLatLng) {
    return Math.max(minFare, base + waitFare);
  }
  var p1 = window.pickupLatLng, p2 = window.destLatLng;
  var a1 = Array.isArray(p1) ? +p1[0] : +p1.lat, o1 = Array.isArray(p1) ? +p1[1] : +p1.lng;
  var a2 = Array.isArray(p2) ? +p2[0] : +p2.lat, o2 = Array.isArray(p2) ? +p2[1] : +p2.lng;
  var dLat = (a2 - a1) * 111, dLng = (o2 - o1) * 111 * Math.cos(a1 * Math.PI / 180);
  var km = Math.sqrt(dLat * dLat + dLng * dLng);
  // نفس حساب السيرفر (fare_for_km على المسافة المباشرة) لحتى يطلع خلال ثواني حساب الطريق
  var distFare = Math.max(0, km - (+F.free_km)) * (+F.per_km);
  return Math.max(minFare, Math.round(base + distFare + waitFare));
}

function applyTierAndFare(tier){
  var chosen = (tier === 'standard') ? 'standard' : 'economy';
  window.selectedTier = chosen;

  var rawFare = getBaseSyrianFare();
  var finalFare = rawFare == null ? null
    : chosen === 'standard'
      ? Math.round(rawFare * (Number(window.tierMultiplier) || 1.3))
      : Math.round(rawFare); // الحد الأدنى من الإعدادات انحسب جوّا getBaseSyrianFare

  window.tripPrice = finalFare;

  var bCar = document.getElementById('tierCar');
  var bEco = document.getElementById('tierEco');
  if (bCar && bEco) {
    bCar.style.border = chosen === 'standard' ? '2px solid #0B5D2E' : '1.5px solid #e5e7eb';
    bCar.style.background = chosen === 'standard' ? '#E5F0E9' : '#fff';
    bEco.style.border = chosen === 'economy' ? '2px solid #0B5D2E' : '1.5px solid #e5e7eb';
    bEco.style.background = chosen === 'economy' ? '#E5F0E9' : '#fff';
  }

  var fv = document.getElementById('ylFareVal');
  if (fv) {
    fv.textContent = finalFare == null ? 'عم نحسب السعر' : Number(finalFare).toLocaleString('en');
  }
  return finalFare;
}

window.activateSecondTier = function(multiplier){
  if (typeof multiplier === 'number' && multiplier > 0) {
    window.tierMultiplier = multiplier;
  }
  return applyTierAndFare('standard');
};

document.addEventListener('click', function(e){
  var carBtn = e.target.closest('#tierCar, [data-tier="standard"]');
  if (carBtn) {
    setTimeout(function(){ applyTierAndFare('standard'); }, 0);
  }
  var ecoBtn = e.target.closest('#tierEco, [data-tier="economy"]');
  if (ecoBtn) {
    setTimeout(function(){ applyTierAndFare('economy'); }, 0);
  }
});

// === HIDE CAR TIER ===
(function(){
  var st = document.createElement('style');
  st.textContent = '#tierCar{display:none !important}#tierEco{flex:1 1 100% !important}';
  document.head.appendChild(st);
})();

// === HIDE SHEET UNTIL DEST ===
(function(){
  var st = document.createElement('style');
  st.textContent = '#sheet{display:none !important}body.has-dest #sheet{display:block !important}';
  document.head.appendChild(st);
  // (الحالتين: في وجهة أو بدون وجهة) — فحص واحد بدل اتنين، وبيوقف لما التطبيق بالخلفية
  setInterval(function(){
    if(document.hidden)return;
    document.body.classList.toggle('has-dest', (!!window.destLatLng || window.noDestination === true || window.activeRide === true));
  }, 300);
})();

// === no price when no destination ===
(function(){var c=document.createElement('style');c.textContent='#ylFareVal.approx::after{content:" تقريباً";font-size:.72em;font-weight:600;opacity:.75}';document.head.appendChild(c);})();
// بالإنجليزي lang-en بيترجم النص، فالمقارنة لازم تكون مع الترجمة وإلا بيصير تجاذب لا نهائي (المراقبان يتقاتلان)
function MT(){return window.ylT?window.ylT('حسب العداد'):'حسب العداد'}
setInterval(function(){
  if(document.hidden)return; // التطبيق بالخلفية: ما في داعي
  document.querySelectorAll('#ylFareVal').forEach(function(el){
    var p=el.parentElement;
    if(window.noDestination===true&&el.textContent.trim()!==MT())el.textContent=MT();
    // السعر مع وجهة تقريبي
    el.classList.toggle('approx',window.noDestination!==true&&/\d/.test(el.textContent));
    if(!el.dataset.obs){el.dataset.obs=1;
      new MutationObserver(function(){if(window.noDestination===true&&el.textContent.trim()!==MT())el.textContent=MT();}).observe(el,{childList:true,characterData:true,subtree:true});}
  });
},300);

// === BACK: undo destination step ===
(function () {
  var pushed = false, prev = '';
  function key() { return window.destLatLng ? 'd' : (window.noDestination === true ? 'n' : ''); }
  function undo() {
    pushed = false;
    window.noDestination = false;
    if (window.destLatLng && window.setDest) window.setDest(null);
    var q = document.getElementById('q'); if (q) q.value = '';
  }
  setInterval(function () {
    if (document.hidden) return;
    var k = key();
    if (k !== '' && prev === '') {
      setTimeout(function () {
        if (key() !== '' && !pushed && window.Back) { pushed = true; Back.push('order', undo); }
      }, 400);
    } else if (k === '' && prev !== '' && pushed) {
      pushed = false;
      if (window.Back) Back.pop('order');
    }
    prev = k;
  }, 250);
})();
