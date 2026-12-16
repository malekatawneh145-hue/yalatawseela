(function(){
 var btn=[].slice.call(document.querySelectorAll('button')).find(function(b){return b.textContent.trim()==='اطلب سيارة'});
 if(!btn)return;
 function say(t){document.getElementById('msg').textContent=t}
 function ll(x){return Array.isArray(x)?{lat:+x[0],lng:+x[1]}:{lat:+x.lat,lng:+x.lng}}
 btn.onclick=async function(){
  var a=window.pickupLatLng,b=window.destLatLng;
  if(!a||!b)return say('حدد موقعك ووجهتك أول');
  if(window.tripKey!==String(a)+'|'+String(b))return say('استنى ليطلع السعر');
  btn.disabled=true;say('عم نبعت الطلب...');
  try{
   var u=(await sb.auth.getUser()).data.user;
   if(!u)throw new Error('سجل دخول أول');
   var r=await sb.from('customers').select('id').eq('auth_id',u.id).limit(1);
   if(r.error)throw r.error;
   var c=r.data[0];
   if(!c){
    var m=u.user_metadata||{};
    var n=await sb.from('customers').insert({auth_id:u.id,name:m.name||'زبون',phone:m.phone||u.phone||''}).select('id').single();
    if(n.error)throw n.error;
    c=n.data;
   }
   var q=document.getElementById('q');
   var p=[].slice.call(q.parentNode.querySelectorAll('input')).find(function(i){return i!==q});
   var from=ll(a),to=ll(b);
   var o=await sb.from('orders').insert({customer_id:c.id,
    pickup_name:(p&&p.value)||'موقعي الحالي',pickup_lat:from.lat,pickup_lng:from.lng,
    dest_name:q.value||'مكان ع الخريطة',dest_lat:to.lat,dest_lng:to.lng,
    price:window.tripPrice});
   if(o.error)throw o.error;
   say('انبعت طلبك ✅ بانتظار كابتن');
  }catch(e){btn.disabled=false;say('خطأ: '+e.message)}
 };
})();
