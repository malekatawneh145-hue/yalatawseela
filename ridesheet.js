// كرت الرحلة بينسحب: تحت بيبيّن الكابتن وأزرار التواصل والخريطة فاضية، ولفوق بتبيّن تفاصيل الرحلة والإلغاء.
// بيشتغل بس لما يكون في كابتن (مش وقت البحث). الحالة محفوظة هون مش بالكرت، لأن status.js بيعيد رسم الكرت.
(function(){
 var sheet=document.getElementById('sheet'),card=document.getElementById('ylDriver'),cancel=document.getElementById('ylCancel');
 if(!sheet||!card||!window.MutationObserver)return;
 var css=document.createElement('style');
 css.textContent=''
  +'#ylGrab{display:none}'
  +'body.has-dest.ride-on #sheet.rs{display:flex!important}'
  +'#sheet.rs{flex-direction:column;max-height:calc(100vh - 90px);max-height:calc(100dvh - 90px);padding-top:0!important;transition:transform .26s cubic-bezier(.2,.8,.3,1);will-change:transform;touch-action:none;user-select:none;-webkit-user-select:none}'
  +'#sheet.rs.drag{transition:none}'
  +'#sheet.rs::before{display:none}'
  +'#sheet.rs #ylGrab{display:block;flex:none;width:100%;margin:0;padding:9px 0 8px;border:0;background:none;color:var(--muted);font:700 13px Cairo,sans-serif;cursor:grab}'
  +'#ylGrab::before{content:"";display:block;width:44px;height:5px;border-radius:9px;background:#C6D0CA;margin:0 auto 5px}'
  // تنبيهات "نت الكابتن ضعيف" و"سكّر الرحلة" بتضل فوق الكرت مشان تبيّن وهو نازل
  +'#sheet.rs #ylWeak,#sheet.rs #ylStale{order:1;flex:none;margin:0 auto 8px!important}'
  +'#sheet.rs #ylDriver{order:2;flex:0 1 auto;min-height:0;display:flex;flex-direction:column;margin-bottom:0}'
  +'#sheet.rs #ylDriver>*{flex:none}'
  +'#sheet.rs #ylDriver>.yl-det{flex:0 1 auto;min-height:0;overflow-y:auto;overscroll-behavior:contain;transition:opacity .2s}'
  +'#sheet.rs.open .yl-det.scr{touch-action:pan-y}'
  +'#sheet.rs #ylCancel{order:3;flex:none;transition:opacity .2s}'
  +'#sheet.rs:not(.open):not(.drag) .yl-det,#sheet.rs:not(.open):not(.drag) #ylCancel{visibility:hidden;opacity:0}'
  +'html.yl-big #sheet.rs{max-height:calc(100vh / 1.15 - 80px);max-height:calc(100dvh / 1.15 - 80px)}'
  +'html.yl-dark #ylGrab::before{background:#46524B}html.yl-dark .yl-acts a:not(.wa){background:#2F3A34}html.yl-dark .yl-acts button{background:#12854A}html.yl-dark .yl-sos{color:#FF8A8A;border-color:#6B3036}html.yl-dark #ylCancel{background:#222824;color:var(--ink)!important}'
  +'@media (prefers-reduced-motion:reduce){#sheet.rs{transition:none}}';
 document.head.appendChild(css);

 var grab=document.createElement('button');grab.id='ylGrab';grab.type='button';
 var lab=document.createElement('span');grab.appendChild(lab);sheet.insertBefore(grab,sheet.firstChild);

 var on=false,open=false,off=0,y=0;
 function T(t){return window.ylT?ylT(t):t}
 function put(v){y=v;sheet.style.transform=v?'translateY('+v+'px)':''}
 function label(){
  var c=cancel&&cancel.style.display!=='none';
  var t=T(open?'اسحب لتحت لتشوف الخريطة':c?'اسحب لفوق للتفاصيل والإلغاء':'اسحب لفوق لتشوف التفاصيل');
  if(lab.textContent!==t)lab.textContent=t;
  grab.setAttribute('aria-expanded',open?'true':'false');
 }
 // قديش لازم ينزل الكرت: كل شي من عند التفاصيل ولتحت
 function measure(){
  var det=card.querySelector('.yl-det');if(!det){off=0;return}
  var cs=getComputedStyle(sheet),top=0,e=det;
  while(e&&e!==sheet){top+=e.offsetTop;e=e.offsetParent}
  off=Math.max(0,sheet.offsetHeight-top-(parseFloat(cs.paddingBottom)||16)+2);
  det.classList.toggle('scr',det.scrollHeight>det.clientHeight+1);
 }
 function set(v,back){
  if(open!==v){
   open=v;
   if(window.Back){if(v)Back.push('rsheet',function(){set(false,true)});else if(!back)Back.pop('rsheet')}
  }
  sheet.classList.toggle('open',open);
  if(!open){var d=card.querySelector('.yl-det');if(d)d.scrollTop=0}
  label();put(open?0:off);
 }
 function layout(){
  var want=document.body.classList.contains('ride-on')&&!!card.querySelector('.yl-dc');
  if(want&&!card.querySelector('.yl-det')){
   // التفاصيل: كل شي بعد أزرار التواصل
   var after=card.querySelector('.yl-acts')||card.querySelector('.yl-dc'),det=document.createElement('div');det.className='yl-det';
   while(after.nextSibling)det.appendChild(after.nextSibling);
   var more=det.querySelector('.yl-more');if(more)det.appendChild(more); // المشوار والسعر أول
   card.appendChild(det);
  }
  if(want!==on){
   on=want;sheet.classList.toggle('rs',on);
   if(!on){end();set(false);put(0);return}
  }
  if(!on)return;
  measure();label();
  if(!st)put(open?0:off);
 }

 // السحب من أي مكان بالكرت. لما التفاصيل أطول من الشاشة، النزول فيها بيكون سكرول عادي
 var st=null,ate=false;
 function end(){st=null;sheet.classList.remove('drag')}
 sheet.addEventListener('pointerdown',function(e){
  ate=false;
  if(!on||st||e.button)return;
  if(open&&e.target.closest&&e.target.closest('.yl-det.scr'))return;
  st={id:e.pointerId,y0:e.clientY,from:y,z:parseFloat(getComputedStyle(sheet).zoom)||1,ly:e.clientY,lt:e.timeStamp,v:0,go:false};
 });
 sheet.addEventListener('pointermove',function(e){
  if(!st||e.pointerId!==st.id)return;
  var d=e.clientY-st.y0;
  if(!st.go){
   if(Math.abs(d)<8)return;
   st.go=true;st.y0=e.clientY;d=0;sheet.classList.add('drag');
   try{sheet.setPointerCapture(st.id)}catch(x){}
  }
  var dt=e.timeStamp-st.lt;if(dt>0)st.v=(e.clientY-st.ly)/dt;
  st.ly=e.clientY;st.lt=e.timeStamp;
  put(Math.min(off,Math.max(0,st.from+d/st.z)));
 });
 function up(e){
  if(!st||e.pointerId!==st.id)return;
  var s=st;end();
  if(!s.go)return;
  ate=e.type==='pointerup';
  var v=e.timeStamp-s.lt>80?0:s.v; // وقّف إصبعه قبل ما يرفعه: منحسب المكان مش السرعة
  set(Math.abs(v)>.35?v<0:y<off/2);
 }
 sheet.addEventListener('pointerup',up);sheet.addEventListener('pointercancel',up);
 // بعد السحب ما بدنا كبسة بالغلط على "اتصال" أو "طوارئ"
 sheet.addEventListener('click',function(e){if(ate){ate=false;if(e.detail){e.preventDefault();e.stopPropagation()}}},true);
 sheet.addEventListener('dragstart',function(e){if(on)e.preventDefault()});
 grab.onclick=function(){set(!open)};

 new MutationObserver(layout).observe(card,{childList:true});
 new MutationObserver(layout).observe(document.body,{attributes:true,attributeFilter:['class']});
 if(cancel)new MutationObserver(layout).observe(cancel,{attributes:true,attributeFilter:['style']});
 if(window.ResizeObserver)new ResizeObserver(function(){if(on)layout()}).observe(sheet);
 addEventListener('resize',function(){if(on)layout()});
 layout();
})();
