(function(){
  var css=document.createElement('style');
  css.textContent='#dest{display:none;position:fixed;inset:0;z-index:99999;background:#fff;direction:rtl;font-family:Cairo,sans-serif}'+
    '#dest .h{display:flex;align-items:center;justify-content:space-between;padding:max(14px,env(safe-area-inset-top)) 14px 12px;font:700 18px Cairo;border-bottom:1px solid #eee}'+
    '#dest .box{margin:12px;padding:12px 14px;border-radius:16px;background:#f5f5f7;box-shadow:0 2px 10px rgba(0,0,0,.08)}'+
    '#dest .row{display:flex;align-items:center;gap:10px;padding:6px 0}'+
    '#dest .row input{flex:1;border:0;background:transparent;outline:0;font:500 16px Cairo;color:#1d1d1f;min-width:0}'+
    '#dest .clr{border:0;background:#fee2e2;color:#b91c1c;border-radius:8px;padding:4px 8px;font:700 12px Cairo;cursor:pointer}'+
    '#dest .opt{display:flex;align-items:center;gap:10px;padding:14px 16px;font:600 15px Cairo;color:#1d1d1f;border-bottom:1px solid #f0f0f0;cursor:pointer}'+
    '#dest .opt:active{background:#f7f7f7}'+
    '#mapPickerBar{display:none;position:fixed;left:12px;right:12px;bottom:calc(18px + env(safe-area-inset-bottom));z-index:100000;background:#fff;padding:12px;border-radius:18px;box-shadow:0 4px 18px rgba(0,0,0,.22);direction:rtl;font-family:Cairo,sans-serif}'+
    '#mapPickerPin{display:none;position:fixed;left:50%;top:50%;transform:translate(-50%,-100%);z-index:100000;pointer-events:none}'+
    '#confirmMapPinBtn{width:100%;height:50px;border:0;border-radius:14px;background:#BD5F5F;color:#fff;font:700 17px Cairo;cursor:pointer}';
  document.head.appendChild(css);

  var o=document.createElement('div');
  o.id='dest';
  o.innerHTML=
    '<div class="h">'+
      '<span id="dback" style="font-size:24px;cursor:pointer">&#8594;</span>'+
      '<span>إلى أين تريد الذهاب؟</span>'+
      '<span style="width:24px"></span>'+
    '</div>'+
    '<div class="box">'+
      '<div class="row">'+
        '<span style="width:12px;height:12px;border-radius:50%;background:#BD5F5F;display:inline-block;flex:none"></span>'+
        '<input id="dpick" placeholder="ادخل موقع بداية الرحلة">'+
        '<button type="button" class="clr" id="clearPick">مسح</button>'+
      '</div>'+
      '<div style="height:1px;background:#e5e5e5;margin:4px 22px"></div>'+
      '<div class="row">'+
        '<span style="font-size:15px;flex:none">🚩</span>'+
        '<input id="dq" placeholder="ادخل عنوان الوصول">'+
        '<button type="button" class="clr" id="clearDest">مسح</button>'+
      '</div>'+
    '</div>'+
    '<div id="dresults" style="max-height:28vh;overflow:auto"></div>'+
    '<div class="opt" id="dmap"><span>📍</span><span>حدد موقعك على الخريطة</span></div>'+
    '<div class="opt" id="dskip"><span>⏭️</span><span>لا أريد تحديد وجهتي</span></div>';
  document.body.appendChild(o);

  var pinEl=document.createElement('div');
  pinEl.id='mapPickerPin';
  pinEl.innerHTML='<svg width="34" height="44" viewBox="0 0 28 38" style="filter:drop-shadow(0 3px 6px rgba(0,0,0,.35))"><path d="M14 1C7.4 1 2 6.4 2 13c0 9.2 12 24 12 24s12-14.8 12-24C26 6.4 20.6 1 14 1z" fill="#BD5F5F" stroke="#fff" stroke-width="2"/><circle cx="14" cy="13" r="4.5" fill="#fff"/></svg>';
  document.body.appendChild(pinEl);

  var barEl=document.createElement('div');
  barEl.id='mapPickerBar';
  barEl.innerHTML=
    '<div id="mapPickerAddr" style="font-size:14px;font-weight:700;margin-bottom:8px;text-align:center;color:#1d1d1f">حرّك الخريطة لتحديد الموقع</div>'+
    '<button type="button" id="confirmMapPinBtn">تأكيد</button>';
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

  function hideOverlay(){
    o.style.display='none'; window.Back&&Back.pop('dest');
    if(typeof window.hideSuggestions==='function')window.hideSuggestions();
  }

  function startMapPicker(mode){
    pickerMode=mode;
    hideOverlay();
    pinEl.style.display='block';
    barEl.style.display='block';
    if(window.map){
      var c=window.map.getCenter();
      document.getElementById('mapPickerAddr').textContent=c.lat.toFixed(5)+', '+c.lng.toFixed(5);
    }
  }

  function stopMapPicker(){
    pickerMode=null;
    pinEl.style.display='none';
    barEl.style.display='none';
  }

  if(window.map){
    window.map.on('move',function(){
      if(!pickerMode)return;
      var c=window.map.getCenter();
      document.getElementById('mapPickerAddr').textContent=c.lat.toFixed(5)+', '+c.lng.toFixed(5);
    });
  }

  document.getElementById('confirmMapPinBtn').onclick=function(){
    if(!pickerMode||!window.map){stopMapPicker();return;}
    var c=window.map.getCenter();
    var ll=[c.lat,c.lng];
    var txt=c.lat.toFixed(5)+', '+c.lng.toFixed(5);
    if(pickerMode==='pickup'){
      if(typeof window.setPick==='function')window.setPick(ll);
      if(mainPick){mainPick.style.display='block';mainPick.value=txt;}
      dpick.value=txt;
      if(document.getElementById('msg'))document.getElementById('msg').textContent='تم تحديد موقع بداية الرحلة';
    }else{
      window.noDestination=false;
      if(typeof window.setDest==='function')window.setDest(ll);
      if(mainQ)mainQ.value=txt;
      dq.value=txt;
      if(document.getElementById('msg'))document.getElementById('msg').textContent='تم تحديد الوجهة ✅';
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

  document.getElementById('clearPick').onclick=function(){
    dpick.value='';
    if(mainPick)mainPick.value='';
    if(typeof window.setPick==='function')window.setPick(null);
    dpick.focus();
  };

  document.getElementById('clearDest').onclick=function(){
    dq.value='';
    if(mainQ)mainQ.value='';
    window.noDestination=false;
    if(typeof window.setDest==='function')window.setDest(null);
    dq.focus();
  };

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
    var target=document.activeElement===dpick?'pickup':'dest';
    startMapPicker(target);
  };

  document.getElementById('dskip').onclick=function(){
    window.noDestination=true;
    if(typeof window.setDest==='function')window.setDest(null);
    if(mainQ)mainQ.value='بدون وجهة محددة';
    dq.value='';
    hideOverlay();
    if(document.getElementById('msg'))document.getElementById('msg').textContent='تم اختيار طلب بدون وجهة محددة ✅';
  };
})();

// === SAVED HOME/WORK ROW IN DEST PAGE ===
(function(){
  function addRow(){
    var dmap = document.getElementById('dmap');
    if (!dmap || document.getElementById('ylDestSaved')) return;
    var row = document.createElement('div');
    row.id = 'ylDestSaved';
    row.style.cssText = 'display:flex;gap:10px;padding:12px 16px;border-bottom:1px solid #eee';
    var btnCss = 'flex:1;padding:12px 10px;border-radius:12px;border:1px solid #e5e7eb;background:#fff;font:700 14px Cairo,sans-serif;cursor:pointer';
    row.innerHTML =
      '<button type="button" data-k="home" style="'+btnCss+'">🏠 البيت</button>'+
      '<button type="button" data-k="work" style="'+btnCss+'">💼 الشغل</button>';
    dmap.parentNode.insertBefore(row, dmap);
    row.addEventListener('click', function(e){
      var b = e.target.closest('button[data-k]');
      if (!b) return;
      var k = b.getAttribute('data-k');
      var saved = {};
      try { saved = JSON.parse(localStorage.getItem('yl_saved') || '{}'); } catch(err){}
      if (saved[k]) {
        if (window.map) window.map.setView(saved[k], 16);
        if (typeof window.setDest === 'function') window.setDest(saved[k]);
        var dq = document.getElementById('dq');
        if (dq) dq.value = (k === 'home' ? 'البيت' : 'الشغل');
        var ov = row.closest('div[style*="fixed"]') || row.parentNode;
        while (ov && ov.parentNode !== document.body) ov = ov.parentNode;
        if (ov) { ov.style.display = 'none'; window.Back&&Back.pop('dest'); }
        if (typeof window.hideSuggestions === 'function') window.hideSuggestions();
      } else {
        alert((k === 'home' ? 'البيت' : 'الشغل') + ' غير محفوظ، حدده من الخريطة أولاً');
      }
    });
  }
  setInterval(addRow, 400);
})();

// === BACK BUTTON CLOSES DEST PAGE ===
(function(){
  var ov = null, pushed = false;
  function isOpen(){ return ov && ov.style.display === 'block'; }
  function find(){
    var b = document.getElementById('dback');
    if (!b) return;
    var n = b;
    while (n && n.parentNode !== document.body) n = n.parentNode;
    ov = n;
    new MutationObserver(function(){
      if (isOpen() && !pushed) {
        history.pushState({dest:1}, '');
        pushed = true;
      } else if (!isOpen() && pushed) {
        pushed = false;
        if (history.state && history.state.dest) history.back();
      }
    }).observe(ov, {attributes:true, attributeFilter:['style']});
  }
  var t = setInterval(function(){
    if (document.getElementById('dback')) { clearInterval(t); find(); }
  }, 300);
  window.addEventListener('popstate', function(){
    if (isOpen()) {
      pushed = false;
      document.getElementById('dback').click();
    }
  });
})();
