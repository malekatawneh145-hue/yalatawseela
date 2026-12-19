// تنبيه: صوت + اهتزاز + إشعار (لو التطبيق بالخلفية)
(function(){
  var ctx=null;
  function unlock(){
    try{ctx=ctx||new (window.AudioContext||window.webkitAudioContext)();if(ctx.state==='suspended')ctx.resume();}catch(e){}
  }
  // المتصفح ما بيسمح بالصوت إلا بعد أول لمسة على الشاشة
  ['pointerdown','touchstart','keydown'].forEach(function(ev){document.addEventListener(ev,unlock,{passive:true})});
  function tone(freqs,len){
    if(!ctx)return;
    var t=ctx.currentTime;
    freqs.forEach(function(f,i){
      var o=ctx.createOscillator(),g=ctx.createGain();
      o.type='sine';o.frequency.value=f;
      g.gain.setValueAtTime(0.0001,t+i*len);
      g.gain.exponentialRampToValueAtTime(0.5,t+i*len+0.02);
      g.gain.exponentialRampToValueAtTime(0.0001,t+(i+1)*len-0.02);
      o.connect(g);g.connect(ctx.destination);o.start(t+i*len);o.stop(t+(i+1)*len);
    });
  }
  var flashH=null,title=document.title;
  function flash(text){
    clearInterval(flashH);var on=false,n=0;
    flashH=setInterval(function(){document.title=(on=!on)?text:title;if(++n>20||!document.hidden){clearInterval(flashH);document.title=title}},800);
  }
  window.ylAskNotify=function(){
    try{if('Notification' in window&&Notification.permission==='default')Notification.requestPermission();}catch(e){}
  };
  window.ylAlert=function(o){
    o=o||{};
    unlock();
    tone(o.tones||[880,660,880,660,1046],0.18);
    try{navigator.vibrate&&navigator.vibrate(o.vibrate||[400,150,400,150,600])}catch(e){}
    if(document.hidden){
      flash(o.title||'تنبيه');
      try{
        if('Notification' in window&&Notification.permission==='granted'&&navigator.serviceWorker)
          navigator.serviceWorker.ready.then(function(r){r.showNotification(o.title||'تنبيه',{body:o.body||'',icon:'icon-192.png',badge:'icon-192.png',tag:o.tag||'yl',renotify:true,vibrate:[400,150,400]})});
      }catch(e){}
    }
  };
})();
