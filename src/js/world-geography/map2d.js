import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

/**
 * Peta 2D Leaflet utama untuk World Geography
 * Mendukung titik negara/kota/daerah, fokus terbang otomatis, serta poligon batas Natural Earth (GeoJSON).
 */
export function createWorldMap2D({ onSelectMarker }) {
  const host = document.createElement('div');
  host.className =
    'trove-leaflet-host relative w-full h-[380px] sm:h-[470px] rounded-2xl overflow-hidden bg-[#dbeafe] dark:bg-[#0f172a]';

  const mapDiv = document.createElement('div');
  mapDiv.className = 'w-full h-full';
  host.appendChild(mapDiv);

  let map = null;
  let markerLayer = null;
  let boundaryLayer = null;

  const ensureMap = () => {
    if (map) return map;
    map = L.map(mapDiv, {
      center: [12, 20],
      zoom: 2,
      minZoom: 2,
      maxZoom: 16,
      worldCopyJump: true,
    });

    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 18,
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors · Natural Earth',
    }).addTo(map);

    boundaryLayer = L.layerGroup().addTo(map);
    markerLayer = L.layerGroup().addTo(map);
    setTimeout(() => map?.invalidateSize(), 60);
    return map;
  };

  return {
    element: host,
    init: ensureMap,
    invalidateSize() {
      map?.invalidateSize();
    },
    resetView() {
      const m = ensureMap();
      m.flyTo([12, 20], 2, { duration: 0.65 });
    },
    setMarkers(items) {
      ensureMap();
      markerLayer.clearLayers();
      (items || []).forEach((it) => {
        const lat = Number(it.latitude);
        const lon = Number(it.longitude);
        if (!Number.isFinite(lat) || !Number.isFinite(lon)) return;

        const isSel = it.kind === 'selected';
        const marker = L.circleMarker([lat, lon], {
          radius: isSel ? 9 : 5.5,
          color: isSel ? '#ffffff' : '#0f172a',
          weight: isSel ? 2.5 : 1.2,
          fillColor: isSel ? '#0f766e' : it.kind === 'city' ? '#f59e0b' : '#0ea5e9',
          fillOpacity: isSel ? 0.96 : 0.82,
        });
        if (it.label) {
          marker.bindTooltip(it.label, { direction: 'top' });
        }
        marker.on('click', () => onSelectMarker?.(it));
        markerLayer.addLayer(marker);
      });
    },
    setBoundary(geoJson, { fit = true } = {}) {
      ensureMap();
      boundaryLayer.clearLayers();
      if (!geoJson) return;
      const layer = L.geoJSON(geoJson, {
        style: {
          color: '#0f766e',
          weight: 2,
          fillColor: '#14b8a6',
          fillOpacity: 0.16,
        },
      });
      boundaryLayer.addLayer(layer);
      if (fit) {
        const b = layer.getBounds();
        if (b.isValid()) {
          map.fitBounds(b.pad(0.15), { maxZoom: 7 });
        }
      }
    },
    flyTo(lat, lon, zoom = 6) {
      const m = ensureMap();
      if (Number.isFinite(Number(lat)) && Number.isFinite(Number(lon))) {
        m.flyTo([Number(lat), Number(lon)], zoom, { duration: 0.7 });
      }
    },
    destroy() {
      if (map) {
        map.remove();
        map = null;
      }
    },
  };
}
