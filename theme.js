// أدوات الواجهة المشتركة: رسالة قصيرة + العلم
(function(){
  var t=document.createElement('div');t.id='ylToast';document.body.appendChild(t);var h;
  window.toast=function(text,ms){t.textContent=text;t.classList.add('on');clearTimeout(h);h=setTimeout(function(){t.classList.remove('on')},ms||2500)};

  var fl=document.createElement('div');fl.id='ylFlag';fl.setAttribute('aria-hidden','true');document.body.appendChild(fl);
})();
