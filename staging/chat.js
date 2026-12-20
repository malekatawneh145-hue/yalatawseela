// شات الرحلة بين الزبون والكابتن (نفس الملف بالتطبيقين)
// ylChat.watch(tripId)  بلّش يراقب الرسائل الجديدة (وبيحط عدد غير المقروء على الأزرار .yl-chat-btn)
// ylChat.open(title)    بيفتح نافذة الشات
// ylChat.stop()         وقف المراقبة (لما تخلص الرحلة)
(function(){
 if(window.ylChat)return;
 var trip=null,last=0,msgs=[],unread=0,poll=null,open=false,box=null,list=null,inp=null,busy=false;
 var QUICK=window.YL_CHAT_QUICK||['دقيقة وبكون عندك','أنا بالمكان المحدد','وين صرت؟','تمام، شكرًا'];
 var css=document.createElement('style');
 css.textContent=''
  +'#ylChat{position:fixed;inset:0;z-index:100005;display:none;flex-direction:column;justify-content:flex-end;background:rgba(0,0,0,.45);direction:rtl;font-family:Cairo,sans-serif}'
  +'#ylChat .w{display:flex;flex-direction:column;height:min(78vh,620px);background:var(--chat-bg,#fff);color:var(--chat-ink,#1A2B21);border-radius:22px 22px 0 0;padding-bottom:env(safe-area-inset-bottom)}'
  +'#ylChat .h{display:flex;align-items:center;gap:10px;padding:14px 16px;border-bottom:1px solid var(--chat-line,#E3EAE5);font-weight:800;font-size:17px}'
  +'#ylChat .h b{flex:1}#ylChat .h button{border:0;background:none;color:inherit;font:800 15px Cairo,sans-serif;cursor:pointer;padding:6px}'
  +'#ylChat .l{flex:1;overflow:auto;padding:12px;display:flex;flex-direction:column;gap:6px}'
  +'#ylChat .m{max-width:78%;padding:8px 12px;border-radius:16px;font:600 15px/1.5 Cairo,sans-serif;white-space:pre-wrap;word-break:break-word}'
  +'#ylChat .m small{display:block;opacity:.6;font-size:11px;direction:ltr;text-align:left}'
  +'#ylChat .me{align-self:flex-start;background:var(--brand,#0B5D2E);color:#fff;border-bottom-right-radius:4px}'
  +'#ylChat .th{align-self:flex-end;background:var(--chat-soft,#EEF3F0);border-bottom-left-radius:4px}'
  +'#ylChat .e{margin:auto;opacity:.6;font-weight:600;text-align:center}'
  +'#ylChat .q{display:flex;gap:6px;overflow-x:auto;padding:6px 12px 0}'
  +'#ylChat .q button{flex:none;border:1px solid var(--chat-line,#E3EAE5);background:none;color:inherit;border-radius:999px;padding:6px 12px;font:700 13px Cairo,sans-serif;cursor:pointer}'
  +'#ylChat form{display:flex;gap:8px;padding:10px 12px}'
  +'#ylChat input{flex:1;min-width:0;height:46px;border:1.5px solid var(--chat-line,#E3EAE5);border-radius:14px;padding:0 12px;font:600 15px Cairo,sans-serif;background:transparent;color:inherit;outline:0}'
  +'#ylChat form button{width:70px;border:0;border-radius:14px;background:var(--brand,#0B5D2E);color:#fff;font:800 15px Cairo,sans-serif;cursor:pointer}'
  +'.yl-chat-btn{position:relative}.yl-chat-btn i.n{position:absolute;top:-6px;left:-6px;min-width:18px;height:18px;border-radius:9px;background:#CE1126;color:#fff;font:800 11px/18px Cairo,sans-serif;font-style:normal;text-align:center;padding:0 4px}';
 document.head.appendChild(css);

 function el(t,c,x){var e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e}
 function hm(at){try{var d=new Date(at);return String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0')}catch(e){return''}}
 function badge(){
  document.querySelectorAll('.yl-chat-btn').forEach(function(b){
   var n=b.querySelector('i.n');
   if(unread&&!open){if(!n){n=el('i','n');b.appendChild(n)}n.textContent=unread>9?'9+':unread}
   else if(n)n.remove();
  });
 }
 function paint(){
  if(!list)return;
  list.innerHTML='';
  if(!msgs.length){list.appendChild(el('div','e','ما في رسائل لسا.\nاكتب رسالة قصيرة.'));return}
  msgs.forEach(function(m){var d=el('div','m '+(m.mine?'me':'th'),m.body);d.appendChild(el('small',null,hm(m.at)));list.appendChild(d)});
  list.scrollTop=list.scrollHeight;
 }
 async function pull(){
  if(!trip||busy||!window.sb)return;busy=true;
  try{
   var t=trip,r=await sb.rpc('get_chat',{p_trip:t,p_after:last});
   if(r.error||t!==trip||!Array.isArray(r.data))return;
   var fresh=r.data.filter(function(m){return m.id>last});
   if(!fresh.length)return;
   last=fresh[fresh.length-1].id;msgs=msgs.concat(fresh).slice(-200);
   var other=fresh.filter(function(m){return !m.mine}).length;
   if(other&&!open){unread+=other;
    if(window.ylAlert)ylAlert({title:'رسالة جديدة 💬',body:fresh[fresh.length-1].body,tag:'chat'});}
   badge();if(open)paint();
  }catch(e){}finally{busy=false}
 }
 function build(){
  if(box)return;
  box=el('div');box.id='ylChat';
  var w=el('div','w'),h=el('div','h'),ttl=el('b');ttl.id='ylChatT';
  var x=el('button',null,'إغلاق');x.type='button';x.onclick=close;
  h.append(ttl,x);
  list=el('div','l');list.setAttribute('aria-live','polite');
  var q=el('div','q');
  QUICK.forEach(function(s){var b=el('button',null,s);b.type='button';b.onclick=function(){send(s)};q.appendChild(b)});
  var f=el('form');inp=el('input');inp.maxLength=500;inp.placeholder='اكتب رسالة…';inp.setAttribute('aria-label','نص الرسالة');
  var sbtn=el('button',null,'إرسال');sbtn.type='submit';
  f.append(inp,sbtn);f.onsubmit=function(e){e.preventDefault();send(inp.value)};
  w.append(h,list,q,f);box.appendChild(w);
  box.addEventListener('click',function(e){if(e.target===box)close()});
  document.body.appendChild(box);
 }
 async function send(t){
  t=String(t||'').trim();if(!t||!trip)return;
  inp.value='';
  var r=await sb.rpc('send_chat',{p_trip:trip,p_body:t});
  if(r.error){
   var m=r.error.message||'';
   (window.toast||function(x){alert(x)})(m.indexOf('too_many')>-1?'بعتت رسائل كثير، استنى شوي':m.indexOf('trip_closed')>-1?'الرحلة خلصت، ما بتقدر تبعت':'ما انبعتت الرسالة، تأكد من النت');
   inp.value=t;return;
  }
  if(window.ylPing)ylPing('chat');
  pull();
 }
 function close(){if(!open)return;open=false;box.style.display='none';window.Back&&Back.pop('chat');}
 window.ylChat={
  watch:function(id){
   if(!id)return;
   if(id!==trip){trip=id;last=0;msgs=[];unread=0;badge();}
   // الشات مفتوح: كل 3 ثواني، مسكّر: كل 6، والتطبيق بالخلفية برحلة شغّالة: كل 15 (لحتى ما تفوته رسالة)
   if(!poll){pull();var lp=Date.now();poll=setInterval(function(){var g=document.hidden?15000:open?3000:6000;if(Date.now()-lp>=g-100){lp=Date.now();pull()}},3000);}
  },
  stop:function(){clearInterval(poll);poll=null;trip=null;msgs=[];last=0;unread=0;badge();close();},
  open:function(title){
   if(!trip){if(window.toast)toast('الشات بيشتغل بعد ما يقبل الكابتن');return}
   build();document.getElementById('ylChatT').textContent=title||'الرسائل';
   open=true;unread=0;badge();box.style.display='flex';paint();pull();
   window.Back&&Back.push('chat',function(){open=false;box.style.display='none'});
   setTimeout(function(){try{inp.focus()}catch(e){}},150);
  },
  pull:pull,badge:badge,
  button:function(label){var b=el('button','yl-chat-btn',label||'رسالة');b.type='button';return b}
 };
})();
