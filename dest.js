(function(){
var css=document.createElement('style');
css.textContent='#dest{display:none;position:fixed;inset:0;z-index:99999;background:#fff;direction:rtl;font-family:Cairo,sans-serif}#dest .h{display:flex;align-items:center;justify-content:space-between;padding:max(14px,env(safe-area-inset-top)) 18px 14px;font:700 20px Cairo}#dest .h b{flex:1;text-align:center}#dest .c{background:#f2f3f3;padding:14px 18px 20px;border-radius:0 0 22px 22px;box-shadow:0 4px 10px rgba(0,0,0,.1)}#dest .c div{padding:12px 0;font-size:17px}#dest input{width:100%;border:0;background:transparent;font:16px Cairo;outline:0;padding:12px 0}#dest .r{padding:20px 18px;font-size:17px;color:#444;border-bottom:1px solid #e5e5e5}';
document.head.appendChild(css);
var o=document.createElement('div');o.id='dest';
o.innerHTML='<div class="h"><span id="dback" style="font-size:26px">&#8594;</span><b>إلى أين تريد الذهاب؟</b><span style="width:26px"></span></div><div class="c"><div>موقعك الحالي</div><input id="dq" placeholder="ادخل موقع بداية الرحلة"></div><div class="r" id="dmap">حدد موقعك على الخريطة</div><div class="r" id="dskip">لا أريد تحديد عنوان وجهتي</div>';
document.body.appendChild(o);
var q=document.getElementById('q'),d=document.getElementById('dq');
function open(e){if(e){e.preventDefault();e.stopPropagation()}q.blur();o.style.display='block';setTimeout(function(){d.focus()},80)}
function close(){d.blur();o.style.display='none'}
q.setAttribute('readonly','');
q.addEventListener('click',open,true);
q.addEventListener('focus',open,true);
document.getElementById('dback').onclick=close;
document.getElementById('dmap').onclick=close;
document.getElementById('dskip').onclick=close;
d.addEventListener('keydown',function(e){if(e.key==='Enter'&&d.value.trim()){q.value=d.value;q.dispatchEvent(new Event('input',{bubbles:true}));close()}});
})();
document.getElementById('dq').addEventListener('keydown',function(e){var v=this.value;if(e.key==='Enter'&&(v.indexOf('حدد موقعك')>-1||v.indexOf('لا أريد')>-1)){e.stopImmediatePropagation();e.preventDefault();this.value=''}},true);
(function(){
var mode=null,mk=null;
function hide(){document.getElementById('dest').style.display='none'}
function toast(t){var d=document.createElement('div');d.textContent=t;d.style.cssText='position:fixed;top:80px;left:12px;right:12px;z-index:9999;background:#222;color:#fff;padding:12px;border-radius:12px;text-align:center;font:700 15px Cairo;direction:rtl';document.body.appendChild(d);setTimeout(function(){d.remove()},3500)}
function setP(ll){window.pickupLatLng=[ll.lat,ll.lng];if(!mk){mk=L.marker(ll,{draggable:true,icon:L.divIcon({className:'',iconSize:[22,22],iconAnchor:[11,11],html:'<div style="width:22px;height:22px;border-radius:50%;background:#2a6ef5;border:3px solid #fff;box-shadow:0 1px 6px rgba(0,0,0,.4)"></div>'})}).addTo(map);mk.on('dragend',function(){var p=mk.getLatLng();window.pickupLatLng=[p.lat,p.lng]})}else{mk.setLatLng(ll)}}
var cur=document.querySelector('#dest .c div');
cur.addEventListener('click',function(){hide();mode='pickup';toast('اضغط على الخريطة لتحديد مكان الانطلاق')});
document.getElementById('dmap').addEventListener('click',function(){mode=null;toast('اضغط على الخريطة لتحديد وجهتك')});
map.getContainer().addEventListener('click',function(e){if(mode!=='pickup')return;e.stopImmediatePropagation();e.preventDefault();setP(map.mouseEventToLatLng(e));mode=null},true);
})();
(function(){
  var obs = new MutationObserver(function(){
    var d = document.getElementById('dest');
    if(!d || d.style.display === 'none' || document.getElementById('clearPickupBtn')) return;
    var h = d.querySelector('.h');
    if(!h) return;
    var btn = document.createElement('button');
    btn.id = 'clearPickupBtn';
    btn.type = 'button';
    btn.textContent = 'تغيير الانطلاق';
    btn.style.cssText = 'margin-right:auto;background:#fee2e2;color:#b91c1c;border:none;border-radius:8px;padding:4px 10px;font-size:12px;font-weight:700;cursor:pointer;';
    btn.onclick = function(e){
      e.stopPropagation();
      window.pickupLatLng = null;
      if(window.pickM && window.map){ window.map.removeLayer(window.pickM); window.pickM = null; }
      var pEl = document.getElementById('q') || window.pick;
      if(pEl){ pEl.value = ''; pEl.placeholder = 'اكتب موقع الانطلاق أو اختره من الخريطة'; pEl.focus(); }
      if(typeof hide === 'function') hide();
      mode = 'pickup';
      if(typeof toast === 'function') toast('اختر موقع الانطلاق من الخريطة أو ابحث عنه');
    };
    h.appendChild(btn);
  });
  obs.observe(document.body, {childList:true, subtree:true, attributes:true, attributeFilter:['style']});
})();
