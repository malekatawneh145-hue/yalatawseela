maplibregl.setRTLTextPlugin(new URL('vendor/mapbox-gl-rtl-text.min.js',location.href).href,null,true);
var map=L.map('map').setView([33.5138,36.2765],13);
L.maplibreGL({style:'https://tiles.openfreemap.org/styles/bright'}).addTo(map);
