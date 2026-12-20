// كان سكربت مدمج بـ index.html (انفصل لحتى نشيل unsafe-inline من الـ CSP)
if("serviceWorker" in navigator)navigator.serviceWorker.register("sw.js").catch(function(){});
