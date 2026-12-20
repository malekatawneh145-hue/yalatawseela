// إعدادات الزبون: خط أكبر، وضع ليلي، توفير الإنترنت (بتنحفظ بالموبايل وبتنطبق من أول ما يفتح)
(function(){
 var P={};try{P=JSON.parse(localStorage.getItem('yl_prefs')||'{}')}catch(e){}
 var h=document.documentElement;
 function apply(){
  var dark=P.dark==='on'||(P.dark!=='off'&&P.dark==='auto'&&window.matchMedia&&matchMedia('(prefers-color-scheme: dark)').matches);
  h.classList.toggle('yl-dark',!!dark);h.classList.toggle('yl-big',!!P.big);
  window.ylSaveData=!!P.save||!!(navigator.connection&&navigator.connection.saveData);
  var m=document.querySelector('meta[name=theme-color]');if(m)m.content=dark?'#121614':'#0B5D2E';
 }
 window.ylPrefs={get:function(k){return P[k]},set:function(k,v){P[k]=v;try{localStorage.setItem('yl_prefs',JSON.stringify(P))}catch(e){}apply()}};
 apply();
 if(window.matchMedia)try{matchMedia('(prefers-color-scheme: dark)').addEventListener('change',apply)}catch(e){}
})();
