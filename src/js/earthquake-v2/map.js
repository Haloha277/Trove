import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { formatQuakeLocalTime, getMagnitudeCategory } from './service.js';

/**
 * Membangun peta interaktif Leaflet dengan tile OpenStreetMap resmi, atribusi wajib,
 * preset Global / Indonesia, zoom-aware clustering, dan overlay pencarian lokasi/boundary.
 */
export function createEarthquakeMap({ onSelectEvent }) {
  const root = document.createElement('div');
  root.className = 'trove-surface-sm rounded-2xl overflow-hidden flex flex-col';

  const toolbar = document.createElement('div');
  toolbar.className =
    'px-4 py-3 border-b-2 border-[var(--border-ink)] bg-[var(--bg-surface-muted)] flex flex-wrap items-center justify-between gap-2';

  const leftBtns = document.createElement('div');
  leftBtns.className = 'flex items-center gap-2 flex-wrap';

  const mkPresetBtn = (label, onClick) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className =
      'px-3 py-1.5 rounded-lg border-2 border-[var(--border-ink)] bg-[var(--bg-surface)] hover:bg-[var(--pop-yellow)] hover:text-[#111111] text-xs font-extrabold cursor-pointer transition-colors';
    btn.textContent = label;
    btn.addEventListener('click', onClick);
    return btn;
  };

  const mapHost = document.createElement('div');
  mapHost.className = 'trove-leaflet-host relative w-full h-[360px] sm:h-[440px] bg-[#dbeafe]';

  const mapDiv = document.createElement('div');
  mapDiv.className = 'w-full h-full';
  mapHost.appendChild(mapDiv);

  const legend = document.createElement('div');
  legend.className =
    'px-4 py-2.5 border-t-2 border-[var(--border-ink)] bg-[var(--bg-surface)] flex flex-wrap items-center justify-between gap-3 text-[11px] font-bold text-[var(--text-secondary)]';

  const legendItems = document.createElement('div');
  legendItems.className = 'flex flex-wrap items-center gap-3';
  [
    { label: 'M < 3.0', color: '#22c55e' },
    { label: 'M 3.0–4.4', color: '#eab308' },
    { label: 'M 4.5–5.9', color: '#f97316' },
    { label: 'M 6.0+', color: '#ef4444' },
  ].forEach((it) => {
    const item = document.createElement('span');
    item.className = 'inline-flex items-center gap-1.5';
    const dot = document.createElement('span');
    dot.className = 'w-3 h-3 rounded-full border border-[#171717] inline-block shrink-0';
    dot.style.backgroundColor = it.color;
    const txt = document.createElement('span');
    txt.textContent = it.label;
    item.append(dot, txt);
    legendItems.appendChild(item);
  });

  const legendNote = document.createElement('span');
  legendNote.textContent = 'Ukuran lingkaran sebanding dengan magnitudo · Lingkaran bernomor = klaster kejadian';
  legend.append(legendItems, legendNote);

  let map = null;
  let markersLayer = null;
  let overlayLayer = null;
  let currentEvents = [];

  const ensureMap = () => {
    if (map) return map;
    map = L.map(mapDiv, {
      center: [-2.5, 118],
      zoom: 4,
      minZoom: 2,
      maxZoom: 14,
      worldCopyJump: true,
    });

    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 18,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors',
    }).addTo(map);

    overlayLayer = L.layerGroup().addTo(map);
    markersLayer = L.layerGroup().addTo(map);

    map.on('zoomend', () => drawEvents(currentEvents));
    setTimeout(() => map?.invalidateSize(), 60);
    return map;
  };

  const drawEvents = (events) => {
    currentEvents = Array.isArray(events) ? events : [];
    const m = ensureMap();
    markersLayer.clearLayers();

    const zoom = m.getZoom();
    const shouldCluster = zoom <= 5 && currentEvents.length > 45;

    if (!shouldCluster) {
      currentEvents.forEach((ev) => {
        const cat = getMagnitudeCategory(ev.magnitude);
        const marker = L.circleMarker([ev.latitude, ev.longitude], {
          radius: cat.radius,
          color: '#171717',
          weight: ev.source === 'BMKG' ? 2.2 : 1.5,
          fillColor: cat.color,
          fillOpacity: 0.85,
        });

        const popupEl = document.createElement('div');
        popupEl.className = 'text-xs flex flex-col gap-1 min-w-[180px]';
        const title = document.createElement('p');
        title.className = 'font-extrabold text-sm';
        title.textContent = `M ${ev.magnitude !== null ? ev.magnitude.toFixed(1) : 'N/A'} (${ev.source})`;
        const place = document.createElement('p');
        place.className = 'font-semibold';
        place.textContent = ev.place;
        const meta = document.createElement('p');
        meta.className = 'text-[11px] opacity-80';
        meta.textContent = `${formatQuakeLocalTime(ev.time)} · Kedalaman ${ev.depthKm !== null ? `${ev.depthKm} km` : 'N/A'}`;
        const openBtn = document.createElement('button');
        openBtn.type = 'button';
        openBtn.className =
          'mt-1 px-2.5 py-1 rounded-md border border-[#171717] bg-[#ffd014] text-[#111111] font-extrabold text-[11px] cursor-pointer';
        openBtn.textContent = 'Lihat Detail';
        openBtn.addEventListener('click', () => onSelectEvent?.(ev));
        popupEl.append(title, place, meta, openBtn);

        marker.bindPopup(popupEl);
        marker.on('click', () => onSelectEvent?.(ev));
        markersLayer.addLayer(marker);
      });
      return;
    }

    // Spatial grid clustering untuk tampilan global dengan ratusan titik agar tetap ringan
    const cellDeg = zoom <= 2 ? 16 : zoom <= 3 ? 10 : zoom <= 4 ? 6 : 3;
    const buckets = new Map();

    currentEvents.forEach((ev) => {
      const gx = Math.floor((ev.longitude + 180) / cellDeg);
      const gy = Math.floor((ev.latitude + 90) / cellDeg);
      const key = `${gx}:${gy}`;
      if (!buckets.has(key)) buckets.set(key, []);
      buckets.get(key).push(ev);
    });

    buckets.forEach((group) => {
      if (group.length === 1) {
        const ev = group[0];
        const cat = getMagnitudeCategory(ev.magnitude);
        const marker = L.circleMarker([ev.latitude, ev.longitude], {
          radius: cat.radius,
          color: '#171717',
          weight: 1.5,
          fillColor: cat.color,
          fillOpacity: 0.85,
        });
        marker.on('click', () => onSelectEvent?.(ev));
        markersLayer.addLayer(marker);
        return;
      }

      let latSum = 0;
      let lonSum = 0;
      let maxMag = -Infinity;
      group.forEach((ev) => {
        latSum += ev.latitude;
        lonSum += ev.longitude;
        if (ev.magnitude !== null && ev.magnitude > maxMag) maxMag = ev.magnitude;
      });
      const avgLat = latSum / group.length;
      const avgLon = lonSum / group.length;
      const cat = getMagnitudeCategory(Number.isFinite(maxMag) ? maxMag : null);

      const icon = L.divIcon({
        className: 'trove-quake-cluster-icon',
        html: `<div style="width:32px;height:32px;border-radius:9999px;background:${cat.color};color:#111111;border:2px solid #171717;font-weight:800;font-size:11px;display:flex;align-items:center;justify-content:center;box-shadow:2px 2px 0 #171717;">${group.length}</div>`,
        iconSize: [32, 32],
        iconAnchor: [16, 16],
      });

      const clusterMarker = L.marker([avgLat, avgLon], { icon });
      clusterMarker.bindTooltip(
        `${group.length} kejadian · Maks M ${Number.isFinite(maxMag) ? maxMag.toFixed(1) : 'N/A'} (klik untuk zoom)`,
        { direction: 'top' }
      );
      clusterMarker.on('click', () => {
        const bounds = L.latLngBounds(group.map((g) => [g.latitude, g.longitude]));
        m.fitBounds(bounds.pad(0.25), { maxZoom: Math.min(10, zoom + 3) });
      });
      markersLayer.addLayer(clusterMarker);
    });
  };

  const setSearchOverlay = (locationMeta) => {
    const m = ensureMap();
    overlayLayer.clearLayers();
    if (!locationMeta) return;

    const pin = L.circleMarker([locationMeta.latitude, locationMeta.longitude], {
      radius: 8,
      color: '#171717',
      weight: 2.5,
      fillColor: '#8b74ff',
      fillOpacity: 1,
    }).bindTooltip(`Lokasi dicari: ${locationMeta.displayName}`, { permanent: false });
    overlayLayer.addLayer(pin);

    if (locationMeta.boundaryGeoJson) {
      const geoLayer = L.geoJSON(
        { type: 'Feature', geometry: locationMeta.boundaryGeoJson, properties: {} },
        {
          style: {
            color: '#8b74ff',
            weight: 2.5,
            fillColor: '#8b74ff',
            fillOpacity: 0.12,
          },
        }
      );
      overlayLayer.addLayer(geoLayer);
      const b = geoLayer.getBounds();
      if (b.isValid()) {
        m.fitBounds(b.pad(0.12), { maxZoom: 10 });
        return;
      }
    }

    if (locationMeta.radiusKm) {
      const circle = L.circle([locationMeta.latitude, locationMeta.longitude], {
        radius: locationMeta.radiusKm * 1000,
        color: '#8b74ff',
        weight: 2,
        dashArray: '6 4',
        fillColor: '#8b74ff',
        fillOpacity: 0.1,
      });
      overlayLayer.addLayer(circle);
      const b = circle.getBounds();
      if (b.isValid()) {
        m.fitBounds(b.pad(0.15), { maxZoom: 10 });
        return;
      }
    }

    m.setView([locationMeta.latitude, locationMeta.longitude], 7);
  };

  leftBtns.append(
    mkPresetBtn('Indonesia', () => ensureMap().setView([-2.5, 118], 4)),
    mkPresetBtn('Global', () => ensureMap().setView([15, 20], 2)),
    mkPresetBtn('Ring of Fire (Pasifik)', () => ensureMap().setView([12, 145], 3))
  );

  const countInfo = document.createElement('span');
  countInfo.className = 'text-xs font-mono font-bold text-[var(--text-secondary)] tabular-nums';
  countInfo.textContent = '0 marker aktif';

  toolbar.append(leftBtns, countInfo);
  root.append(toolbar, mapHost, legend);

  return {
    element: root,
    init: ensureMap,
    updateEvents(events) {
      drawEvents(events);
      countInfo.textContent = `${events.length} titik pada peta`;
    },
    focusEvent(ev) {
      if (!ev) return;
      ensureMap().setView([ev.latitude, ev.longitude], 7);
    },
    setSearchOverlay,
    invalidateSize() {
      map?.invalidateSize();
    },
    destroy() {
      if (map) {
        map.remove();
        map = null;
      }
    },
  };
}
