import { LEAFLET_CSS, LEAFLET_JS } from './leafletAssets'

export interface MapHtmlOptions {
	center: { latitude: number; longitude: number }
	zoom: number

	discoveryRadiusMeters: number
}

export const DEFAULT_MAP_OPTIONS: MapHtmlOptions = {
	center: { latitude: 54.352, longitude: 18.6466 },
	zoom: 14,
	discoveryRadiusMeters: 25,
}

function toScriptLiteral(value: unknown): string {
	return JSON.stringify(value).replace(/</g, '\\u003c')
}

export function buildMapHtml(options: MapHtmlOptions = DEFAULT_MAP_OPTIONS): string {
	return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<style>${LEAFLET_CSS}</style>
<style>
  html, body, #map { height: 100%; margin: 0; }
  .leaflet-container { background: #e5e7eb; }
</style>
</head>
<body>
<div id="map"></div>
<script>${LEAFLET_JS}</script>
<script>
(function () {
  var CONFIG = ${toScriptLiteral(options)};

  function post(message) {
    if (window.ReactNativeWebView) {
      window.ReactNativeWebView.postMessage(JSON.stringify(message));
    }
  }

  var map = L.map('map').setView(
    [CONFIG.center.latitude, CONFIG.center.longitude],
    CONFIG.zoom
  );

  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; OpenStreetMap contributors'
  }).addTo(map);

  var poiLayer = L.layerGroup().addTo(map);
  var userDot = null;
  var userRadius = null;

  window.updateMarkers = function (points) {
    poiLayer.clearLayers();

    points.forEach(function (point) {
      var marker = L.circleMarker([point.latitude, point.longitude], {
        radius: 9,
        color: '#15803d',
        weight: 2,
        fillColor: '#22c55e',
        fillOpacity: 0.9
      }).addTo(poiLayer);

      var label = document.createElement('div');
      label.textContent = point.name;
      marker.bindPopup(label);

      marker.on('click', function () {
        post({ type: 'POI_CLICK', id: point.id });
      });
    });
  };

  window.setUserPosition = function (latitude, longitude, follow) {
    var latLng = [latitude, longitude];

    if (!userDot) {
      userDot = L.circleMarker(latLng, {
        radius: 7,
        color: '#ffffff',
        weight: 2,
        fillColor: '#2563eb',
        fillOpacity: 1
      }).addTo(map);

      if (CONFIG.discoveryRadiusMeters > 0) {
        userRadius = L.circle(latLng, {
          radius: CONFIG.discoveryRadiusMeters,
          color: '#2563eb',
          weight: 1,
          fillOpacity: 0.12
        }).addTo(map);
      }
    } else {
      userDot.setLatLng(latLng);
      if (userRadius) {
        userRadius.setLatLng(latLng);
      }
    }

    if (follow) {
      map.panTo(latLng);
    }
  };

  post({ type: 'MAP_READY' });
})();
</script>
</body>
</html>`
}

export const mapHtml = buildMapHtml()
