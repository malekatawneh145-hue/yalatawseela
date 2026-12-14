maplibregl.setRTLTextPlugin('https://unpkg.com/@mapbox/mapbox-gl-rtl-text@0.2.3/mapbox-gl-rtl-text.min.js',null,true);
var map=L.map('map').setView([33.5138,36.2765],13);
L.maplibreGL({style:'https://tiles.openfreemap.org/styles/bright'}).addTo(map);
