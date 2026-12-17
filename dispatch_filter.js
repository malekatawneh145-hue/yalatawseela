(function(){
  // حساب المسافة بالكيلومتر بين نقطتين (Haversine)
  window.distanceKm=function(lat1,lon1,lat2,lon2){
    var R=6371;
    var dLat=(lat2-lat1)*Math.PI/180;
    var dLon=(lon2-lon1)*Math.PI/180;
    var a=Math.sin(dLat/2)*Math.sin(dLat/2)+
          Math.cos(lat1*Math.PI/180)*Math.cos(lat2*Math.PI/180)*
          Math.sin(dLon/2)*Math.sin(dLon/2);
    var c=2*Math.atan2(Math.sqrt(a),Math.sqrt(1-a));
    return R*c;
  };

  // فلترة قائمة الطلبات للكباتن: إظهار الطلبات ضمن 2 كم فقط من موقع الكابتن
  window.filterOrdersWithin2Km=function(driverLat,driverLng,orders){
    if(!Array.isArray(orders))return [];
    if(driverLat==null||driverLng==null)return [];
    return orders.filter(function(ord){
      if(!ord||ord.pickup_lat==null||ord.pickup_lng==null)return false;
      var dist=window.distanceKm(+driverLat,+driverLng,+ord.pickup_lat,+ord.pickup_lng);
      return dist<=2.0;
    });
  };
})();
