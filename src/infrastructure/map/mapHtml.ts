export const mapHtml = `
<!DOCTYPE html>
<html>
<head>
<meta name="viewport" content="width=device-width, initial-scale=1.0">

<link
  rel="stylesheet"
  href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"
/>

<style>
  html, body, #map {
    height: 100%;
    margin: 0;
  }
</style>
</head>

<body>
<div id="map"></div>

<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>

<script>
  const map = L.map('map').setView([54.3520, 18.6466], 14);

  L.tileLayer(
    'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
    {
      attribution: '&copy; OpenStreetMap contributors'
    }
  ).addTo(map);

  let markers = [];

  function updateMarkers(points) {
    markers.forEach(marker => map.removeLayer(marker));
    markers = [];

    points.forEach(point => {
      const marker = L.marker([
        point.latitude,
        point.longitude
      ]).addTo(map);

      marker.bindPopup(point.name);

      marker.on('click', () => {
        window.ReactNativeWebView.postMessage(
          JSON.stringify({
            type: 'POI_CLICK',
            id: point.id
          })
        );
      });

      markers.push(marker);
    });
  }

  window.updateMarkers = updateMarkers;
</script>
</body>
</html>
`;