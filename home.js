// الشاشة الرئيسية: لوحة تحت فيها "وين رايح؟" والبيت والشغل وآخر الأماكن (قريبة من الإبهام). بتختفي لما يختار وجهة أو يحدد عالخريطة
(function(){
  if(!window.ylPlaces)return;
  var css=document.createElement('style');
  css.textContent='#ylHome{position:fixed;left:0;right:0;bottom:0;z-index:1000;background:var(--card);color:var(--ink);border-radius:24px 24px 0 0;box-shadow:0 -6px 24px rgba(10,40,20,.14);padding:16px 16px calc(28px + env(safe-area-inset-bottom));font-family:Cairo,sans-serif}'
    +'body.has-dest #ylHome,body.picking #ylHome{display:none}body:not(.has-dest) #top{display:none!important}#ylFlag{z-index:1001!important}'
    +'#ylHome button{border:0;font:inherit;color:inherit;text-align:start;cursor:pointer}'
    +'#ylHomeQ{width:100%;display:flex;align-items:center;gap:12px;min-height:56px;padding:0 16px;border-radius:16px;background:var(--brand-soft)!important;font-size:18px!important;font-weight:800!important}#ylHomeQ svg,#ylHome .p i,#ylHome .r i{color:var(--brand)}'
    +'#ylHome .f{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:10px}'
    +'#ylHome .p{display:flex;align-items:center;gap:10px;min-height:52px;padding:6px 12px;border-radius:14px;border:1.5px solid var(--line)!important;background:var(--card);min-width:0}#ylHome .p b,#ylHome .r b{display:block;font-size:15px;font-weight:800;line-height:1.4}#ylHome small{display:block;font-size:13px;color:var(--muted)}'
    +'#ylHome i{font-style:normal;display:grid;place-items:center;flex:none}'
    +'#ylHome .r{width:100%;display:flex;align-items:center;gap:12px;min-height:48px;padding:0 4px;background:none;border-bottom:1px solid var(--line)!important}#ylHome .r:last-child{border-bottom:0!important}#ylHome .r b{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#ylHome .rs{margin-top:6px}#ylHome .rs:empty{display:none}'
    +'@media(max-height:700px){#ylHome .r:nth-child(n+2){display:none}}'
    +'#fab{bottom:calc(var(--hb,200px) + 14px)!important}body.picking #fab{bottom:210px!important}body:not(.has-dest) .leaflet-bottom{bottom:calc(var(--hb,200px) + 2px)!important}body.picking .leaflet-bottom{bottom:190px!important}'
    +'html.yl-big #ylHome{zoom:1.15}';
  document.head.appendChild(css);
  var w=document.createElement('section');w.id='ylHome';w.setAttribute('aria-label','وين رايح؟');
  w.innerHTML='<button type="button" id="ylHomeQ">'+ylIco('search',24)+'<span>وين رايح؟</span></button><div class="f"></div><div class="rs"></div>';
  document.body.appendChild(w);
  w.querySelector('#ylHomeQ').onclick=function(){openDest()};
  function draw(){
    var sv=ylPlaces.saved(),f=w.querySelector('.f'),rs=w.querySelector('.rs');f.innerHTML='';rs.innerHTML='';
    [['home','البيت'],['work','الشغل']].forEach(function(x){
      var b=document.createElement('button');b.type='button';b.className='p';b.innerHTML='<i>'+ylIco(x[0])+'</i><span><b>'+x[1]+'</b>'+(sv[x[0]]?'':'<small>حدد مكانه</small>')+'</span>';
      b.onclick=function(){ylPlaces.use(x[0])};f.appendChild(b);
    });
    ylPlaces.recent().slice(0,3).forEach(function(x){
      var b=document.createElement('button');b.type='button';b.className='r';b.innerHTML='<i>'+ylIco('clock',20)+'</i><b></b>';b.querySelector('b').textContent=x.n;
      b.onclick=function(){ylPlaces.go(x)};rs.appendChild(b);
    });
  }
  window.ylHomeDraw=draw;draw();
  function size(){var h=w.getBoundingClientRect().height;if(h)document.documentElement.style.setProperty('--hb',Math.round(h)+'px')}
  if(window.ResizeObserver)new ResizeObserver(size).observe(w);size();
  // رجع للرئيسية بعد رحلة أو إلغاء: الأماكن ممكن تغيّرت
  var was=false;new MutationObserver(function(){var n=document.body.classList.contains('has-dest');if(was&&!n)draw();was=n}).observe(document.body,{attributes:true,attributeFilter:['class']});
})();
