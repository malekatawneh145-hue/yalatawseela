(function () {
  var geo = navigator.geolocation;
  if (!geo) return;
  var orig = geo.getCurrentPosition.bind(geo);
  var origWatch = geo.watchPosition ? geo.watchPosition.bind(geo) : null;
  var ok = false, queue = [];
  geo.getCurrentPosition = function () {
    var a = arguments;
    if (ok) return orig.apply(null, a);
    queue.push(function () { orig.apply(null, a); });
  };
  if (origWatch) geo.watchPosition = function () {
    var a = arguments;
    if (ok) return origWatch.apply(null, a);
    queue.push(function () { origWatch.apply(null, a); });
    return 0;
  };
  function open() {
    if (ok) return;
    ok = true;
    queue.forEach(function (f) { f(); });
    queue = [];
  }
  var t = setInterval(function () {
    if (!window.sb) return;
    clearInterval(t);
    sb.auth.getSession().then(function (r) { if (r.data.session) open(); });
    sb.auth.onAuthStateChange(function (ev, s) { if (s) open(); });
  }, 50);
})();
