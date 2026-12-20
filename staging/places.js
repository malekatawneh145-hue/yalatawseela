// الأماكن المحفوظة بحساب الزبون على السيرفر (بتضل لو غيّر الموبايل) + أماكن مفضلة زيادة
(function(){
 function rd(k,d){try{return JSON.parse(localStorage.getItem(k)||'')||d}catch(e){return d}}
 function wr(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}
 var uid=null;
 async function pull(){
  var r=await sb.from('saved_places').select('k,name,lat,lng');
  if(r.error||!Array.isArray(r.data))return;
  var sv=rd('yl_saved',{}),nm=rd('yl_saved_names',{});
  // أماكن محفوظة بالموبايل بس (من قبل): منرفعها
  var have={};r.data.forEach(function(x){have[x.k]=1});
  Object.keys(sv).forEach(function(k){if(!have[k]&&sv[k])push(k,sv[k],nm[k])});
  r.data.forEach(function(x){sv[x.k]=[x.lat,x.lng];if(x.name)nm[x.k]=x.name});
  wr('yl_saved',sv);wr('yl_saved_names',nm);
  if(window.setSavedPlace)Object.keys(sv).forEach(function(k){orig.set&&orig.set(k,sv[k])});
 }
 function push(k,ll,name){
  if(!uid||!ll)return;
  sb.from('saved_places').upsert({user_id:uid,k:k,name:name||(k==='home'?'البيت':k==='work'?'الشغل':null),lat:ll[0],lng:ll[1],at:new Date().toISOString()}).then(function(r){
   if(r.error&&/too_many/.test(r.error.message)&&window.toast)toast('وصلت للحد: 20 مكان محفوظ');
  });
 }
 var orig={};
 function hook(){
  if(!window.setSavedPlace||orig.set)return;
  orig.set=window.setSavedPlace;orig.del=window.forgetPlace;
  window.setSavedPlace=function(k,ll){orig.set(k,ll);push(k,ll,rd('yl_saved_names',{})[k])};
  window.forgetPlace=function(k){orig.del&&orig.del(k);if(uid)sb.from('saved_places').delete().eq('k',k).then(function(){});
   var nm=rd('yl_saved_names',{});delete nm[k];wr('yl_saved_names',nm)};
 }
 // مكان مفضل جديد: الاسم أول، وبعدين بيحدده على الخريطة
 window.addFavPlace=function(){
  if(!window.ylSheet)return;
  var s=ylSheet('مكان مفضل جديد');
  var i=document.createElement('input');i.maxLength=40;i.placeholder='اسم المكان (مثلاً: بيت أهلي، النادي)';i.setAttribute('aria-label','اسم المكان');
  i.style.cssText='width:100%;box-sizing:border-box;height:50px;padding:0 14px;border:1.5px solid var(--line);border-radius:14px;font:600 16px Cairo,sans-serif;margin-bottom:10px;outline:0';
  var b=document.createElement('button');b.type='button';b.textContent='حدده على الخريطة';
  b.style.cssText='width:100%;height:52px;border:0;border-radius:16px;background:var(--brand);color:#fff;font:800 17px Cairo,sans-serif;cursor:pointer';
  b.onclick=function(){var n=i.value.trim();if(!n){i.focus();return}
   var k='fav_'+Date.now().toString(36),nm=rd('yl_saved_names',{});nm[k]=n;wr('yl_saved_names',nm);
   s.close();if(window.savePlaceOnMap)savePlaceOnMap(k)};
  s.c.append(i,b);setTimeout(function(){i.focus()},100);
 };
 sb.auth.getSession().then(function(r){var u=r.data.session&&r.data.session.user;if(u){uid=u.id;hook();pull()}});
 sb.auth.onAuthStateChange(function(ev,ses){var u=ses&&ses.user;if(u&&u.id!==uid){uid=u.id;hook();pull()}});
})();
