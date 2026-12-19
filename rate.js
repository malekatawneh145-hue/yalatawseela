(function(){
 var open=false;
 setInterval(async function(){
  if(open)return;
  var x=(await sb.rpc('pending_rating')).data;
  if(!x||open||localStorage.getItem('skip_'+x.trip))return;
  open=true;
  var stars=0,block=false,p=document.createElement('div');
  p.style.cssText='position:fixed;inset:0;z-index:100000;background:#fff;color:#333;overflow:auto;padding:24px;text-align:center;direction:rtl';
  p.innerHTML='<div style="font-size:70px">👤</div><button id="rb">⚠️ حظر السائق</button><h2 id="rn"></h2><div id="rs" style="font-size:44px;direction:ltr"></div><p id="ri"></p><p>رأيك يهمنا</p><textarea id="rt" placeholder="هل لديك ملاحظات" style="width:100%;height:80px"></textarea><button id="ok" style="width:80%;padding:14px;margin:16px;border:0;border-radius:30px;background:#A93F38;color:#fff;font-size:18px">ارسال</button><div id="no">إلغاء</div>';
  document.body.appendChild(p);
  function el(i){return p.querySelector('#'+i)}
  el('rn').textContent=x.name;
  for(let i=1;i<=5;i++){var s=document.createElement('span');s.textContent='☆';s.style.color='#ffb300';
   s.onclick=function(){stars=i;[].forEach.call(el('rs').children,function(c,j){c.textContent=j<i?'★':'☆'})};el('rs').appendChild(s)}
  var time=x.min==null?'':'🕒 الوقت: '+x.min+' دقيقة';
  el('ri').textContent=time;
  fetch('https://router.project-osrm.org/route/v1/driving/'+x.a+';'+x.b+'?overview=false').then(function(r){return r.json()}).then(function(d){el('ri').textContent=time+'   📍 المسافة: '+(d.routes[0].distance/1000).toFixed(2)+' كم'}).catch(function(){});
  el('rb').onclick=function(){block=!block;this.textContent=block?'✅ رح ينحظر السائق':'⚠️ حظر السائق'};
  el('ok').onclick=async function(){
   if(!stars)return alert('اختار عدد النجوم');
   var r=await sb.rpc('rate_trip',{p_trip:x.trip,p_stars:stars,p_note:el('rt').value,p_block:block});
   if(r.error)return alert(r.error.message);
   location.reload();
  };
  el('no').onclick=function(){localStorage.setItem('skip_'+x.trip,1);location.reload()};
 },5000);
})();
