(function(){
 var seen=null;
 setInterval(async function(){
  var r=await sb.rpc('my_ride');
  if(r.error||!r.data)return;
  var x=r.data,s=x.status,done=s==='finished';
  var text={pending:'بانتظار كابتن...',coming:'الكابتن جاي عليك 🚕',arrived:'الكابتن وصل 📍',started:'بلشت الرحلة ▶️',finished:'انتهت الرحلة ✅'}[s];
  if(!text||(done&&seen!==x.order_id))return;
  seen=done?null:x.order_id;
  if(x.name&&!done)text+=' | '+x.name+' | '+x.car+' | '+x.phone;
  document.getElementById('msg').textContent=text;
  document.getElementById('go').disabled=!done;
 },4000);
})();
