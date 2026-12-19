// شبكة أولاً، ولو النت مقطوع منرجع آخر نسخة محفوظة من ملفات التطبيق
// كل تطبيق بيمسح كاشاته هو بس (التطبيقين على نفس الدومين)
var C='yl-stg-v3';
self.addEventListener('install',function(){self.skipWaiting()});
self.addEventListener('activate',function(e){e.waitUntil(caches.keys().then(function(k){return Promise.all(k.filter(function(x){return x!==C&&x.indexOf(C.replace(/\d+$/,''))===0}).map(function(x){return caches.delete(x)}))}).then(function(){return self.clients.claim()}))});
self.addEventListener('fetch',function(e){
  var r=e.request;
  if(r.method!=='GET'||new URL(r.url).origin!==location.origin){return}
  // المكتبات والخطوط ما بتتغير: منجيبها من الموبايل مباشرة (أسرع على النت الضعيف)
  if(r.url.indexOf('/vendor/')>-1){
    e.respondWith(caches.match(r).then(function(hit){return hit||fetch(r).then(function(res){if(res.ok){var cp=res.clone();caches.open(C).then(function(c){c.put(r,cp)})}return res})}));
    return;
  }
  e.respondWith(fetch(r).then(function(res){
    if(res.ok){var cp=res.clone();caches.open(C).then(function(c){c.put(r,cp)})}
    return res;
  }).catch(function(){return caches.match(r,{ignoreSearch:true})}));
});
// الضغط على الإشعار بيفتح التطبيق
self.addEventListener('notificationclick',function(e){
  e.notification.close();
  e.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(function(l){
    for(var i=0;i<l.length;i++){if('focus' in l[i])return l[i].focus()}
    return self.clients.openWindow('./');
  }));
});
