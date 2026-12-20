// خريطة أهدى: بدون محلات وأيقونات، أسماء الشوارع الرئيسية بس، والأسماء بلغة التطبيق بس
window.calmMap=function(gl){
 if(!gl)return;
 var HIDE=/^(poi_|highway-name-path|highway-name-minor|road_oneway|highway-shield|road_shield|airport)/;
 var en=(window.ylLang==='en');
 var name=en?['coalesce',['get','name:en'],['get','name:latin'],['get','name']]:['coalesce',['get','name:ar'],['get','name']];
 function apply(){
  var st=gl.getStyle();if(!st||!st.layers)return;
  st.layers.forEach(function(l){
   try{
    if(HIDE.test(l.id)){gl.setLayoutProperty(l.id,'visibility','none');return;}
    var f=l.layout&&l.layout['text-field'];
    if(f&&JSON.stringify(f).indexOf('name')>-1)gl.setLayoutProperty(l.id,'text-field',name);
   }catch(e){}
  });
 }
 if(gl.isStyleLoaded&&gl.isStyleLoaded())apply();else gl.once('styledata',apply);
};
