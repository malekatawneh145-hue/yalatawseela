// ترجمة الواجهة للإنجليزي: قاموس + مراقبة النصوص. العربي هو الأصل.
(function(){
 var L=localStorage.getItem('yl_lang')||'ar';
 window.ylLang=L;
 window.setLang=function(l){try{localStorage.setItem('yl_lang',l)}catch(e){}location.reload();};
 if(L!=='en')return;
 document.write('<script src="lang-en.js?v=5420"><\/script>');
})();
