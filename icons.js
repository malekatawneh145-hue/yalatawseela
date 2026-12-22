// أيقونات التطبيق (بدل الإيموجي، شكلها واحد على كل الموبايلات) ورسمات السيارة
(function(){
  var P={
    home:'<path d="M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
    work:'<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2M3 13h18"/>',
    map:'<path d="M9 4L3 6.500v13.500l6-2.500 6 2.500 6-2.500V4l-6 2.500z"/><path d="M9 4v13.500M15 6.500V20"/>',
    meter:'<path d="M4 17a8.500 8.500 0 1 1 16 0"/><path d="M12 14l4-4"/><circle cx="12" cy="14" r="1.200"/>',
    star:'<path d="M12 3.500l2.600 5.400 5.900.8-4.300 4.100 1 5.900-5.200-2.800-5.200 2.800 1-5.900L3.500 9.700l5.900-.8z"/>',
    clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.500 2"/>',
    cash:'<rect x="2.500" y="6" width="19" height="12" rx="2"/><circle cx="12" cy="12" r="2.600"/><path d="M6 9.500v5M18 9.500v5"/>',
    ticket:'<path d="M3 9V7a1 1 0 0 1 1-1h16a1 1 0 0 1 1 1v2a3 3 0 0 0 0 6v2a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-2a3 3 0 0 0 0-6z"/><path d="M14 6v12" stroke-dasharray="2 2.500"/>',
    note:'<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13 7l4 4"/>',
    user:'<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4-6 8-6s7 2 8 6"/>',
    search:'<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.500-3.500"/>'
  };
  for(var k in P)P[k]=P[k].replace(/(\.\d)00/g,'$1');
  window.ylIco=function(n,s){s=s||22;return '<svg width="'+s+'" height="'+s+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+P[n]+'</svg>'};
  // سيارة من الجنب (كرت السعر وانتظار الكابتن)
  window.ylCarSide=function(w,c){return '<svg width="'+w+'" height="'+Math.round(w*.54)+'" viewBox="0 0 48 26" aria-hidden="true"><path d="M3 19v-4c0-1.900 1.100-3.100 3-3.500l5.200-1.100L16.500 5c1.100-1.100 2.500-1.700 4-1.700h9c1.700 0 3.200.7 4.300 2l4.200 5 4.300.9c1.700.4 2.700 1.700 2.700 3.400V19c0 1-.8 1.800-1.800 1.800H4.800C3.800 20.800 3 20 3 19z" fill="'+(c||'currentColor')+'"/><path d="M14.300 10.200l3.800-3.700c.6-.6 1.400-.9 2.200-.9H23.500v4.600zM25.500 5.600h4.200c1 0 1.900.4 2.500 1.200l2.800 3.400h-9.500z" fill="#DCEBE2"/><g fill="#1A2B21" stroke="#fff" stroke-width="1.500"><circle cx="13" cy="20.500" r="4"/><circle cx="36" cy="20.500" r="4"/></g></svg>'.replace(/(\.\d)00/g,'$1')};
  // سيارة الكابتن من فوق: نفس رسمة تطبيق الكابتن
  window.ylCarTop='<div class="yl-ct" style="width:64px;height:64px;display:grid;place-items:center;border-radius:50%;background:rgba(11,93,46,.13)"><svg width="24" height="42" viewBox="0 0 24 42" style="filter:drop-shadow(0 2px 4px rgba(0,0,0,.35));transition:transform .6s"><rect x="3" y="2" width="18" height="38" rx="7" fill="#0B5D2E" stroke="#fff" stroke-width="2"/><path d="M6 5.600q2-1.800 4-1.900M18 5.600q-2-1.800-4-1.900" stroke="#FFD84D" stroke-width="2" stroke-linecap="round" fill="none"/><path d="M5.500 13C6 9 18 9 18.500 13l-1 6h-11z" fill="#DCEBE2"/><rect x="6.500" y="19.500" width="11" height="10" rx="2" fill="#12A150"/><path d="M6.500 30h11l.7 4C18 36 6 36 5.800 34z" fill="#DCEBE2"/></svg></div>'.replace(/(\.\d)00/g,'$1');
  // بيلفّ السيارة لجهة المشي (من آخر مكان للمكان الجديد). الحركة الصغيرة رجفة GPS، منتجاهلها
  window.ylCarTurn=function(marker,to){
    var el=marker.getElement&&marker.getElement(),s=el&&el.querySelector('.yl-ct svg');if(!s)return;
    var f=marker._from||(marker._from=to),dy=(to[0]-f[0])*111320,dx=(to[1]-f[1])*111320*Math.cos(to[0]*Math.PI/180);
    if(Math.hypot(dx,dy)<12)return;
    var h=Math.atan2(dx,dy)*180/Math.PI;marker._from=to;
    marker._dir=marker._dir==null?h:marker._dir+((h-marker._dir)%360+540)%360-180;
    s.style.transform='rotate('+Math.round(marker._dir)+'deg)';
  };
})();
