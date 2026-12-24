(function(){
  var css=document.createElement('style');
  css.textContent='#dest{display:none;position:fixed;inset:0;z-index:99999;background:var(--ivory,#F6F8F7);direction:rtl;font-family:Cairo,sans-serif;overflow:auto}'+
    '#dest .h{display:flex;align-items:center;gap:14px;padding:calc(14px + env(safe-area-inset-top)) 16px 6px;font:800 21px Cairo;color:var(--ink)}'+
    '#dest .h #dback{font-size:24px;cursor:pointer}'+
    '#dest .box{position:relative;margin:10px 14px 6px;padding:6px 14px;border-radius:18px;background:#fff;box-shadow:0 6px 22px rgba(10,40,20,.12)}'+
    '#dest .row{display:flex;align-items:center;gap:12px;padding:8px 0}'+
    '#dest .row input{flex:1;border:0;background:transparent;outline:0;font:700 17px Cairo;color:var(--ink);min-width:0;padding:6px 0}'+
    '#dest .row input::placeholder{color:#A69C96;font-weight:600}'+
    '#dest .dot{width:12px;height:12px;border-radius:50%;background:#1E8E5A;box-shadow:0 0 0 4px #E3F4EB;flex:none;margin:0 4px}'+
    '#dest .sq{width:12px;height:12px;border-radius:3px;background:var(--red);box-shadow:0 0 0 4px var(--red-soft);flex:none;margin:0 4px}'+
    '#dest .ln{position:absolute;right:23px;top:44px;bottom:44px;border-right:2px dotted #CFC5BF}'+
    '#dest .sep{height:1px;background:var(--line,#eee);margin-right:32px}'+
    '#dest .clr{border:0;background:#EEF2EF;color:#7A706A;width:28px;height:28px;border-radius:50%;font:700 14px Cairo;cursor:pointer;flex:none;display:none}'+
    '#dest .pin{border:0;background:#0B5D2E;color:#fff;width:34px;height:34px;border-radius:50%;cursor:pointer;flex:none;display:grid;place-items:center;font:700 14px Cairo;transition:transform .15s}'+
    '#dest .pin:active{transform:scale(.92)}'+
    '#dest .pin.spin svg{animation:yl-pin-spin 1s linear infinite}'+
    '@keyframes yl-pin-spin{to{transform:rotate(360deg)}}'+
    '#dest .row input:not(:placeholder-shown)+.clr{display:block}'+
    '#dest .sec{margin:14px 14px 0;background:#fff;border-radius:18px;box-shadow:0 2px 12px rgba(10,40,20,.06);overflow:hidden}'+
    '#dest .ttl{margin:18px 22px 6px;font:800 14px Cairo;color:var(--muted)}'+
    '#dest .opt{display:flex;align-items:center;gap:14px;padding:13px 16px;cursor:pointer;border-bottom:1px solid var(--line,#eee)}'+
    '#dest .opt:last-child{border-bottom:0}'+
    '#dest .opt:active{background:var(--brand-soft)}'+
    '#dest .opt .i{width:42px;height:42px;border-radius:12px;background:var(--brand-soft);display:grid;place-items:center;color:var(--brand);flex:none}'+
    '#dest .opt .t{flex:1;min-width:0}'+
    '#dest .opt b{display:block;font:800 16px Cairo;color:var(--ink);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'+
    '#dest .opt small{display:block;font:600 13px Cairo;color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'+
    '#dest #dresults{margin:10px 14px;background:#fff;border-radius:18px;overflow:hidden;box-shadow:0 2px 12px rgba(10,40,20,.06)}'+
    '#dest #dresults:empty{display:none}'+
    '#dest #dresults>div>div{padding:13px 16px!important;border-bottom:1px solid var(--line,#eee)!important;line-height:1.6}'+
    '#dest.typing #dhome{display:none}'+
    '#mapPickerBar{display:none;position:fixed;left:12px;right:12px;bottom:calc(18px + env(safe-area-inset-bottom));z-index:100000;background:#fff;padding:12px;border-radius:18px;box-shadow:0 4px 18px rgba(0,0,0,.22);direction:rtl;font-family:Cairo,sans-serif}'+
    '#mapPickerPin{display:none;position:fixed;left:50%;top:50%;transform:translate(-50%,-100%);z-index:100000;pointer-events:none}'+
    '#confirmMapPinBtn{width:100%;height:50px;border:0;border-radius:14px;background:#0B5D2E;color:#fff;font:700 17px Cairo;cursor:pointer}';
  document.head.appendChild(css);

  function opt(id,icon,title,sub){return '<div class="opt" id="'+id+'"><span class="i">'+icon+'</span><span class="t"><b>'+title+'</b><small>'+sub+'</small></span></div>';}
  var o=document.createElement('div');
  o.id='dest';
  o.innerHTML=
    '<div class="h"><span id="dback">&#8594;</span><span>وين رايح؟</span></div>'+
    '<div class="box"><span class="ln"></span>'+
      '<div class="row"><span class="dot"></span><input id="dpick" placeholder="من وين؟"><button type="button" class="pin" id="pickPin" aria-label="تحديث موقعي" title="تحديث موقعي"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/><circle cx="12" cy="12" r="4"/></svg></button><button type="button" class="clr" id="clearPick" aria-label="مسح">✕</button></div>'+
      '<div class="sep"></div>'+
      '<div class="row"><span class="sq"></span><input id="dq" placeholder="لوين رايح؟"><button type="button" class="clr" id="clearDest" aria-label="مسح">✕</button></div>'+
    '</div>'+
    '<div id="dresults"></div>'+
    '<div id="dhome">'+
      '<div class="ttl">أماكني</div>'+
      '<div class="sec">'+opt('dsHome',ylIco('home'),'البيت','')+opt('dsWork',ylIco('work'),'الشغل','')+'<div id="dsFav"></div></div>'+
      '<div id="drecentW" style="display:none"><div class="ttl">آخر الأماكن</div><div class="sec" id="drecent"></div></div>'+
      '<div class="sec">'+opt('dmap',ylIco('map'),'اختار من الخريطة','حرّك الخريطة وحط الدبوس مكان ما بدك')+opt('dskip',ylIco('meter'),'بدون وجهة','قول للكابتن لوين، والأجرة حسب العداد')+'</div>'+
    '</div>';
  document.body.appendChild(o);

  var pinEl=document.createElement('div');
  pinEl.id='mapPickerPin';
  pinEl.innerHTML='<svg width="34" height="44" viewBox="0 0 28 38" style="filter:drop-shadow(0 3px 6px rgba(0,0,0,.35))"><path d="M14 1C7.4 1 2 6.4 2 13c0 9.2 12 24 12 24s12-14.8 12-24C26 6.4 20.6 1 14 1z" fill="#0B5D2E" stroke="#fff" stroke-width="2"/><circle cx="14" cy="13" r="4.5" fill="#fff"/></svg>';
  document.body.appendChild(pinEl);

  var barEl=document.createElement('div');
  barEl.id='mapPickerBar';
  barEl.innerHTML=
    '<div id="mapPickerAddr" style="font-size:14px;font-weight:700;margin-bottom:8px;text-align:center;color:#1d1d1f">حرّك الخريطة لتحديد الموقع</div>'+
    '<button type="button" id="confirmMapPinBtn">تأكيد</button>'+
    '<button type="button" id="cancelMapPinBtn" style="width:100%;margin-top:6px;height:40px;border:0;background:none;color:#6b6b6b;font:600 15px Cairo;cursor:pointer">إلغاء</button>';
  document.body.appendChild(barEl);

  var mainQ=document.getElementById('q');
  var mainPick=document.getElementById('pickupInput');
  var dpick=document.getElementById('dpick');
  var dq=document.getElementById('dq');
  var pickerMode=null; // 'pickup' or 'dest'

  function showOverlay(focusField){
    if(mainPick&&mainPick.value)dpick.value=mainPick.value;
    if(mainQ&&mainQ.value)dq.value=mainQ.value;
    o.style.display='block'; window.Back&&Back.push('dest',hideOverlay);
    setTimeout(function(){
      if(focusField==='pickup')dpick.focus();
      else dq.focus();
    },80);
  }

  window.openDest=function(){
    showOverlay('dest');
    // أول ما تفتح الشاشة: لو ما في موقع ولا الزبون كتب، منطلب GPS تلقائياً (بصمت)
    var d=document.getElementById('dpick');
    if(d && !d.value.trim() && !window.pickupLatLng){
      var b=document.getElementById('pickPin');
      if(b) b.click();
    } else if(d && !d.value.trim() && window.pickupLatLng){
      d.value='موقعي الحالي';
    }
  };
  function hideOverlay(){
    o.style.display='none'; window.Back&&Back.pop('dest');
    if(typeof window.hideSuggestions==='function')window.hideSuggestions();
  }

  function saveKind(){return pickerMode&&pickerMode.indexOf('save:')===0?pickerMode.slice(5):null;}
  function placeName(k){if(k==='home')return 'البيت';if(k==='work')return 'الشغل';try{return (JSON.parse(localStorage.getItem('yl_saved_names')||'{}')[k])||'المكان'}catch(e){return 'المكان'}}
  function startMapPicker(mode){
    var wasOpen=o.style.display==='block';
    if(pickerMode&&window.Back)Back.pop('picker');
    pickerMode=mode;document.body.classList.add('picking');
    // نبدّل صفحة "وين رايح" بالدبوس بنفس خطوة الرجوع (مشان زر الرجوع بالموبايل)
    if(wasOpen){o.style.display='none';if(window.hideSuggestions)hideSuggestions();window.Back&&Back.swap('dest','picker',stopMapPicker);}
    else window.Back&&Back.push('picker',stopMapPicker);
    pinEl.style.display='block';
    barEl.style.display='block';
    var sk=saveKind();
    document.getElementById('confirmMapPinBtn').textContent=sk?'احفظ مكان '+placeName(sk)+' ✓':'تأكيد';
    if(window.map){
      if(sk){
        var sv=readSaved(),start=sv[sk]||window.pickupLatLng;
        if(start)window.map.setView(start,17);
      }
      var c=window.map.getCenter();
      if(sk)document.getElementById('mapPickerAddr').textContent='حرّك الخريطة لحد ما الدبوس يوقف على '+placeName(sk);
      else showAddr();
    }
  }
  // حفظ البيت/الشغل: دبوس ثابت بالنص والزبون بيحرك الخريطة من تحته
  window.savePlaceOnMap=function(k){startMapPicker('save:'+k);};
  window.pickPickupOnMap=function(){startMapPicker('pickup');};

  // اسم الشارع تحت الدبوس (بنستنى توقف الخريطة شوي قبل ما نسأل عن الاسم)
  var addrT=null;
  function showAddr(){
    var c=window.map.getCenter(),box=document.getElementById('mapPickerAddr');
    box.textContent=window.nearHood?window.nearHood(c.lat,c.lng):'مكان على الخريطة';
    clearTimeout(addrT);
    addrT=setTimeout(function(){
      if(!pickerMode||saveKind()||!window.placeName)return;
      var k=c.lat+','+c.lng;
      window.placeName(c.lat,c.lng).then(function(n){var d=window.map.getCenter();if(pickerMode&&!saveKind()&&d.lat+','+d.lng===k)box.textContent=n;});
    },700);
  }
  function stopMapPicker(){
    if(pickerMode&&window.Back)Back.pop('picker');
    pickerMode=null;document.body.classList.remove('picking');
    pinEl.style.display='none';
    barEl.style.display='none';
  }

  if(window.map){
    window.map.on('move',function(){
      if(!pickerMode||saveKind())return;
      showAddr();
    });
  }

  document.getElementById('confirmMapPinBtn').onclick=function(){
    if(!pickerMode||!window.map){stopMapPicker();return;}
    var c=window.map.getCenter();
    var ll=[c.lat,c.lng];
    var shown=document.getElementById('mapPickerAddr').textContent;
    var txt=shown&&!/حرّك/.test(shown)?shown:(window.nearHood?window.nearHood(c.lat,c.lng):'مكان على الخريطة');
    var sk=saveKind();
    if(sk){
      if(window.setSavedPlace)window.setSavedPlace(sk,ll);
      else try{var sv=readSaved();sv[sk]=ll;localStorage.setItem('yl_saved',JSON.stringify(sv))}catch(e){}
      drawSaved();if(window.ylHomeDraw)ylHomeDraw();
      if(window.toast)toast('انحفظ مكان '+placeName(sk)+' ✅');
      if(document.getElementById('msg'))document.getElementById('msg').textContent='انحفظ مكان '+placeName(sk)+' ✅';
    }else if(pickerMode==='pickup'){
      if(typeof window.setPick==='function')window.setPick(ll);
      if(mainPick){mainPick.style.display='block';mainPick.value=txt;}
      dpick.value=txt;
      if(document.getElementById('msg'))document.getElementById('msg').textContent='تم تحديد موقع بداية الرحلة';
    }else{
      window.noDestination=false;
      if(typeof window.setDest==='function')window.setDest(ll);
      if(mainQ)mainQ.value=txt;
      dq.value=txt;
      if(document.getElementById('msg'))document.getElementById('msg').textContent='';
    }
    stopMapPicker();
  };

  if(mainQ){
    mainQ.setAttribute('readonly','');
    mainQ.addEventListener('click',function(e){
      e.preventDefault();
      e.stopPropagation();
      showOverlay('dest');
    },true);
  }
  if(mainPick){
    mainPick.addEventListener('click',function(e){
      e.preventDefault();
      e.stopPropagation();
      showOverlay('pickup');
    },true);
  }

  document.getElementById('dback').onclick=hideOverlay;
  document.getElementById('cancelMapPinBtn').onclick=stopMapPicker;

  document.getElementById('pickPin').onclick=function(){
    var b=document.getElementById('pickPin');
    if(b.classList.contains('spin'))return;
    b.classList.add('spin');
    // تحديث الموقع: الزبون كبس الدبوس
    function done(ok){ b.classList.remove('spin'); if(ok&&window.toast)toast('تم تحديث موقعك 📍'); else if(!ok&&window.toast)toast('ما قدرنا نجيب موقعك. تأكد من تفعيل GPS'); }
    if(!navigator.geolocation){done(false);return;}
    navigator.geolocation.getCurrentPosition(function(p){
      // الزبون خلال الـ15 ثانية ممكن يكون كتب عنوان تاني أو اختار اقتراح. ما نلمس الإحداثيات ولا الدبوس ولا نطلّع رسالة
      var cur=dpick.value.trim();
      if(cur&&cur!=='موقعي الحالي'){ b.classList.remove('spin'); return; }
      var ll=[p.coords.latitude,p.coords.longitude];
      if(window.setPick)window.setPick(ll);
      if(window.map){if(window.map.flyTo)window.map.flyTo(ll,16,{duration:.8});else window.map.setView(ll,16);}
      dpick.value='موقعي الحالي'; if(mainPick)mainPick.value='موقعي الحالي';
      done(true);
    },function(){ done(false); },{enableHighAccuracy:true,timeout:15000,maximumAge:0});
  };
  document.getElementById('clearPick').onclick=function(){
    dpick.value='';
    if(mainPick)mainPick.value='';
    if(typeof window.setPick==='function')window.setPick(null);
    dpick.focus();o.classList.remove('typing');if(window.hideSuggestions)hideSuggestions();
  };

  document.getElementById('clearDest').onclick=function(){
    dq.value='';
    if(mainQ)mainQ.value='';
    window.noDestination=false;
    if(typeof window.setDest==='function')window.setDest(null);
    dq.focus();o.classList.remove('typing');if(window.hideSuggestions)hideSuggestions();
  };

  var lastFocus=dq;
  dpick.addEventListener('focus',function(){lastFocus=dpick;});
  dq.addEventListener('focus',function(){lastFocus=dq;});
  function typing(){o.classList.toggle('typing',!!(lastFocus.value||'').trim());}
  dpick.addEventListener('input',typing);
  dq.addEventListener('input',typing);
  dpick.addEventListener('input',function(){
    if(mainPick){mainPick.style.display='block';mainPick.value=dpick.value;}
    if(typeof window.runSearch==='function')window.runSearch(dpick);
  });

  dq.addEventListener('input',function(){
    window.noDestination=false;
    if(mainQ)mainQ.value=dq.value;
    if(typeof window.runSearch==='function')window.runSearch(dq);
  });

  document.getElementById('dmap').onclick=function(){
    var target=lastFocus===dpick?'pickup':'dest';
    startMapPicker(target);
  };

  document.getElementById('dskip').onclick=function(){
    window.noDestination=true;
    if(typeof window.setDest==='function')window.setDest(null);
    if(mainQ)mainQ.value='بدون وجهة محددة';
    dq.value='';
    hideOverlay();
    var fv=document.getElementById('ylFareVal');if(fv)fv.textContent=window.ylT?window.ylT('حسب العداد'):'حسب العداد';
    if(document.getElementById('msg'))document.getElementById('msg').textContent='';
  };

  window.closeDest=function(){if(o.style.display==='block')hideOverlay();};

  // أماكني: البيت والشغل
  function readSaved(){try{return JSON.parse(localStorage.getItem('yl_saved')||'{}')}catch(e){return {}}}
  function drawSaved(){
    var sv=readSaved();
    document.querySelector('#dsHome small').textContent=sv.home?'اضغط وروح عالبيت':'ما حفظته لسا، اضغط لتحدده';
    document.querySelector('#dsWork small').textContent=sv.work?'اضغط وروح عالشغل':'ما حفظته لسا، اضغط لتحدده';
    ['home','work'].forEach(function(k){
      var row=document.getElementById(k==='home'?'dsHome':'dsWork'),b=row.querySelector('.ed');
      if(!b){
        b=document.createElement('button');b.type='button';b.className='ed';b.textContent='✎ تعديل';
        b.style.cssText='margin-inline-start:auto;flex:none;border:1.5px solid var(--line,#DCE4DF);background:#fff;color:#0B5D2E;border-radius:12px;padding:6px 12px;font:700 13px Cairo,sans-serif;cursor:pointer';
        b.onclick=function(e){e.stopPropagation();window.savePlaceOnMap(k);};
        row.appendChild(b);
      }
      b.style.display=sv[k]?'':'none';
    });
    // الأماكن المفضلة الزيادة (غير البيت والشغل)
    var fv=document.getElementById('dsFav');fv.innerHTML='';
    Object.keys(sv).filter(function(k){return k.indexOf('fav_')===0&&sv[k]}).forEach(function(k){
      var w=document.createElement('div');w.innerHTML=opt('ds_'+k,ylIco('star'),'','اضغط وروح لهون');var o=w.firstChild;
      o.querySelector('b').textContent=placeName(k);
      o.onclick=function(){useSaved(k)};fv.appendChild(o);
    });
  }
  function useSaved(k){
    var sv=readSaved(),name=placeName(k);
    if(!sv[k])return window.savePlaceOnMap(k); // بيسكّر الصفحة لحاله
    if(o.style.display==='block')hideOverlay();
    if(sv[k]){
      window.noDestination=false;
      if(window.map)window.map.setView(sv[k],16);
      if(typeof window.setDest==='function')window.setDest(sv[k]);
      if(mainQ)mainQ.value=name;dq.value=name;
    }else window.savePlaceOnMap(k);
  }
  document.getElementById('dsHome').onclick=function(){useSaved('home');};
  document.getElementById('dsWork').onclick=function(){useSaved('work');};

  // آخر الأماكن اللي رحتلها
  function readRecent(){try{return JSON.parse(localStorage.getItem('yl_recent')||'[]')}catch(e){return []}}
  window.addRecent=function(name,ll){
    if(!name||!ll)return;
    var r=readRecent().filter(function(x){return x.n!==name});
    r.unshift({n:name,ll:[+ll[0],+ll[1]]});
    try{localStorage.setItem('yl_recent',JSON.stringify(r.slice(0,5)))}catch(e){}
  };
  // من السيرفر كمان (آخر وجهات الزبون)، مشان القائمة ما تضيع إذا غيّر موبايله
  var srvRecent=null;
  function loadSrvRecent(){
    if(srvRecent||!window.sb)return;srvRecent=[];
    sb.rpc('my_recent_places').then(function(r){
      if(!Array.isArray(r.data)||!r.data.length)return;
      srvRecent=r.data.filter(function(x){return x&&x.n&&x.ll&&isFinite(+x.ll[0])&&isFinite(+x.ll[1])});
      drawRecent();if(window.ylHomeDraw)ylHomeDraw();
    },function(){});
  }
  function allRecent(){
    var seen={},out=[];
    readRecent().concat(srvRecent||[]).forEach(function(x){if(!seen[x.n]&&out.length<5){seen[x.n]=1;out.push(x)}});
    return out;
  }
  function goRecent(x){
    if(o.style.display==='block')hideOverlay();
    window.noDestination=false;
    if(window.map)window.map.setView(x.ll,16);
    if(typeof window.setDest==='function')window.setDest(x.ll);
    if(mainQ)mainQ.value=x.n;dq.value=x.n;
  }
  // للشاشة الرئيسية (home.js)
  window.ylPlaces={saved:readSaved,recent:allRecent,go:goRecent,use:useSaved};
  function drawRecent(){
    loadSrvRecent();
    var r=allRecent(),box=document.getElementById('drecent');
    box.innerHTML='';
    document.getElementById('drecentW').style.display=r.length?'block':'none';
    r.forEach(function(x){
      var d=document.createElement('div');d.className='opt';
      var i=document.createElement('span');i.className='i';i.innerHTML=ylIco('clock');
      var t=document.createElement('span');t.className='t';
      var b=document.createElement('b');b.textContent=x.n;t.appendChild(b);
      d.append(i,t);
      d.onclick=function(){goRecent(x)};
      box.appendChild(d);
    });
  }
  // آخر الأماكن من السيرفر بعد الدخول، لتبيّن بالرئيسية
  if(window.sb)sb.auth.onAuthStateChange(function(e,s){if(s)setTimeout(loadSrvRecent,1500)});
  var _show=showOverlay;
  showOverlay=function(f){drawSaved();drawRecent();document.getElementById('dresults').style.display='none';_show(f);typing();};
})();
