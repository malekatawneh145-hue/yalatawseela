// شبكة أولاً، ولو النت مقطوع منرجع آخر نسخة محفوظة من ملفات التطبيق
// كل تطبيق بيمسح كاشاته هو بس (التطبيقين على نفس الدومين)
var C='yl-stg-v4';
self.addEventListener('install',function(){self.skipWaiting()});
self.addEventListener('activate',function(e){e.waitUntil(caches.keys().then(function(k){return Promise.all(k.filter(function(x){return x!==C&&x.indexOf(C.replace(/\d+$/,''))===0}).map(function(x){return caches.delete(x)}))}).then(function(){return self.clients.claim()}))});
// الملفات اللي إلها رقم نسخة (?v=) والمكتبات ما بتتغير: منفتحها من الموبايل فوراً.
// الصفحة نفسها والباقي: من النت، وإذا النت بطيء (أكتر من 3.5 ثانية) أو مقطوع منفتح آخر نسخة محفوظة.
function save(r,res){if(res&&res.ok){var cp=res.clone();caches.open(C).then(function(c){c.put(r,cp)})}return res}
function cacheFirst(r){return caches.match(r).then(function(hit){return hit||fetch(r).then(function(res){return save(r,res)})})}
function netFirst(r){
  // فحص "في نسخة جديدة؟" (?u=): من النت دايماً وما بينحفظ، وإلا الكاش بيكبر بلا حد وبيرجّع أقدم صفحة
  if(/[?&]u=\d/.test(r.url))return fetch(r);
  function cached(){return caches.match(r).then(function(h){return h||caches.match(r,{ignoreSearch:true})})}
  return new Promise(function(done){
    var fin=false;function give(x){if(!fin&&x){fin=true;done(x)}}
    fetch(r).then(function(res){give(save(r,res))}).catch(function(){
      cached().then(function(h){if(h)give(h);else if(!fin){fin=true;done(Response.error())}});
    });
    setTimeout(function(){cached().then(give)},3500);
  });
}
self.addEventListener('fetch',function(e){
  var r=e.request;
  if(r.method!=='GET')return;
  var u=new URL(r.url);
  if(u.origin!==location.origin)return;
  if(u.pathname.indexOf('/vendor/')>-1||/[?&]v=/.test(u.search)){e.respondWith(cacheFirst(r));return}
  e.respondWith(netFirst(r));
});
// إشعار خارجي من السيرفر (tools/push). إذا التطبيق مفتوح قدامه، أحداث الرحلة بينبّه عنها التطبيق نفسه
self.addEventListener('push',function(e){
  var d={};try{d=e.data.json()}catch(x){}
  e.waitUntil(self.clients.matchAll({type:'window'}).then(function(l){
    if(d.live&&l.some(function(c){return c.visibilityState==='visible'}))return;
    return self.registration.showNotification(d.title||'يلا توصيله',{body:d.body||'',icon:'icon-192.png',badge:'icon-192.png',tag:d.tag||'yl',renotify:true,dir:'rtl',lang:'ar',vibrate:[400,150,400],data:{url:d.url}});
  }));
});
// الضغط على الإشعار بيفتح التطبيق
self.addEventListener('notificationclick',function(e){
  e.notification.close();
  var u=(e.notification.data&&e.notification.data.url)||'./';
  if(new URL(u,self.registration.scope).origin!==location.origin)u='./';
  e.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(function(l){
    l=l.filter(function(c){return c.url.indexOf(self.registration.scope)===0&&c.url.slice(self.registration.scope.length).indexOf('staging/')!==0});
    if(l.length){l[0].postMessage({push:u});return l[0].focus()}
    return self.clients.openWindow(new URL(u,self.registration.scope).href);
  }));
});
