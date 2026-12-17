(function(){
  var btn=[].slice.call(document.querySelectorAll('button')).find(function(b){return b.textContent.trim()==='اطلب سيارة'});
  if(!btn)return;
  function say(t){var m=document.getElementById('msg');if(m)m.textContent=t;}
  function ll(x){return Array.isArray(x)?{lat:+x[0],lng:+x[1]}:{lat:+x.lat,lng:+x.lng};}

  btn.onclick=async function(){
    var a=window.pickupLatLng;
    var b=window.destLatLng;
    var noDest=!!window.noDestination;

    if(!a){say('اختر موقع بداية الرحلة أولاً');return;}
    if(!b&&!noDest){say('اختر الوجهة أو اختر لا أريد تحديد وجهتي');return;}

    var key=noDest?(String(a)+'->NO_DEST'):(String(a)+'|'+String(b));
    if(window.tripKey===key&&window._lastOrderSent){say('تم إرسال الطلب مسبقاً');return;}

    btn.disabled=true;
    say('جاري إرسال الطلب...');
    try{
      var u=(await sb.auth.getUser()).data.user;
      if(!u)throw new Error('يرجى تسجيل الدخول أولاً');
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
      var from=ll(a);
      var to=b?ll(b):null;

      var payload={
        customer_id:c.id,
        pickup_name:(p&&p.value)||'موقعي الحالي (GPS)',
        pickup_lat:from.lat,
        pickup_lng:from.lng,
        dest_name:noDest?'بدون وجهة محددة':((q&&q.value)||'الوجهة'),
        dest_lat:to?to.lat:from.lat,
        dest_lng:to?to.lng:from.lng,
        price:noDest?0:(window.tripPrice||0)
      };

      var o=await sb.from('orders').insert(payload);
      if(o.error)throw o.error;
      window.tripKey=key;
      window._lastOrderSent=true;
      say('تم إرسال الطلب بنجاح ✅');
    }catch(e){
      say('خطأ: '+e.message);
    }finally{
      btn.disabled=false;
    }
  };
})();
