// أدوات الواجهة المشتركة: رسالة قصيرة + أزرار سريعة تحت البحث
(function(){
  var t=document.createElement('div');t.id='ylToast';document.body.appendChild(t);var h;
  window.toast=function(text,ms){t.textContent=text;t.classList.add('on');clearTimeout(h);h=setTimeout(function(){t.classList.remove('on')},ms||2500)};

  var c=document.createElement('div');c.id='ylChips';
  c.innerHTML='<button type="button" data-k="home">🏠 البيت</button><button type="button" data-k="work">💼 الشغل</button>';
  document.body.appendChild(c);
  var fl=document.createElement('div');fl.id='ylFlag';fl.setAttribute('aria-hidden','true');document.body.appendChild(fl);
  c.onclick=function(e){
    var b=e.target.closest('button');if(!b)return;var k=b.getAttribute('data-k');
    if(k==='map'){window._mapSelectTarget='dest';toast('اضغط على وجهتك بالخريطة 📍',3500);return}
    if(k==='none'){var s=document.getElementById('dskip');if(s)s.click();return}
    if(window.triggerSavedPlace)triggerSavedPlace(k);
  };
})();
