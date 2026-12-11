import { createIcon } from '../icons.js';
import { createDropdown } from '../dropdown.js';
import {
  fetchEarthquakeFeed,
  geocodeLocation,
  searchEarthquakesByLocation,
  formatQuakeLocalTime,
  getMagnitudeCategory,
} from './service.js';
import { createEarthquakeMap } from './map.js';
import { renderAnalyticsPanel } from './analytics.js';
import { renderScienceCenterPanel } from './science-svg.js';

const PAGE_SIZE = 20;
const AUTO_REFRESH_MS = 120000;

const PERIOD_OPTIONS = [
  { value: '1h', label: '1 Jam Terakhir', daysLabel: '1 jam' },
  { value: '24h', label: '24 Jam Terakhir', daysLabel: '24 jam' },
  { value: '7d', label: '7 Hari Terakhir', daysLabel: '7 hari' },
  { value: '30d', label: '30 Hari Terakhir', daysLabel: '30 hari' },
];

const SOURCE_OPTIONS = [
  { value: 'all', label: 'Semua (USGS + BMKG)' },
  { value: 'usgs', label: 'USGS Saja' },
  { value: 'bmkg', label: 'BMKG Saja' },
];

const GLOSSARY_HINTS = {
  magnitude: 'Ukuran energi sumber gempa (skala logaritmik). Kenaikan +1.0 setara ~31.6x energi lebih besar.',
  depth: 'Kedalaman pusat patahan (hiposenter) di bawah permukaan Bumi. <70 km tergolong dangkal.',
  alert: 'Indikator dampak USGS PAGER (green, yellow, orange, red) bila tersedia untuk gempa signifikan.',
  significance: 'Skor gabungan USGS (0–1000+) berdasarkan magnitudo, laporan felt, dan potensi dampak.',
  felt: 'Jumlah laporan warga yang merasakan guncangan (USGS DYFI atau keterangan wilayah dirasakan BMKG).',
  tsunami: 'Flag atau keterangan potensi tsunami dari sumber resmi. Bukan peringatan dini aktif.',
};

function txtOrFallback(val, suffix = '') {
  if (val === null || val === undefined || val === '') return 'Tidak tersedia dari sumber';
  return `${val}${suffix}`;
}

function createStatCard(label, value, sub, accentBg) {
  const card = document.createElement('div');
  card.className = 'trove-surface-sm rounded-2xl p-4 flex flex-col gap-1';
  if (accentBg) card.style.backgroundColor = accentBg;
  const lbl = document.createElement('p');
  lbl.className = 'text-[11px] font-extrabold uppercase tracking-wider text-[var(--text-muted)]';
  lbl.textContent = label;
  const val = document.createElement('p');
  val.className = 'text-lg sm:text-xl font-extrabold text-[var(--text-primary)] tabular-nums truncate';
  val.textContent = value;
  const s = document.createElement('p');
  s.className = 'text-[11px] font-semibold text-[var(--text-secondary)] truncate';
  s.textContent = sub;
  card.append(lbl, val, s);
  return card;
}

/**
 * Merender halaman detail gempa 14-field dengan istilah teknis + fallback jujur.
 */
function openEventDetailModal(ev, { onCenterMap }) {
  const overlay = document.createElement('div');
  overlay.className =
    'fixed inset-0 z-50 bg-black/60 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-6 overflow-y-auto';
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');

  const panel = document.createElement('div');
  panel.className =
    'trove-surface rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto p-5 sm:p-6 flex flex-col gap-4 trove-fade-in';

  const cat = getMagnitudeCategory(ev.magnitude);
  const head = document.createElement('div');
  head.className = 'flex items-start justify-between gap-3 border-b-2 border-[var(--border-ink)]/15 pb-4';

  const left = document.createElement('div');
  left.className = 'flex items-center gap-3 min-w-0';
  const magBox = document.createElement('div');
  magBox.className =
    'w-14 h-14 rounded-2xl border-2 border-[var(--border-ink)] flex flex-col items-center justify-center shrink-0 font-extrabold text-[#111111] shadow-[2px_2px_0_0_var(--shadow-ink)]';
  magBox.style.backgroundColor = cat.color;
  magBox.innerHTML = `<span class="text-[10px] leading-none">MAG</span><span class="text-lg leading-tight tabular-nums">${ev.magnitude !== null ? ev.magnitude.toFixed(1) : 'N/A'}</span>`;

  const titleWrap = document.createElement('div');
  titleWrap.className = 'min-w-0';
  const h2 = document.createElement('h2');
  h2.className = 'text-base sm:text-lg font-extrabold text-[var(--text-primary)] leading-snug';
  h2.textContent = ev.place;
  const sub = document.createElement('p');
  sub.className = 'text-xs font-bold text-[var(--text-secondary)] mt-0.5';
  sub.textContent = `Sumber: ${ev.source} · ID: ${ev.id}`;
  titleWrap.append(h2, sub);
  left.append(magBox, titleWrap);

  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'trove-btn trove-btn-secondary !p-2 shrink-0';
  closeBtn.setAttribute('aria-label', 'Tutup detail');
  closeBtn.appendChild(createIcon('x', 18));
  head.append(left, closeBtn);

  const fields = [
    { label: '1. ID Kejadian', value: txtOrFallback(ev.id) },
    { label: '2. Sumber Resmi', value: txtOrFallback(ev.source) },
    {
      label: '3. Magnitudo',
      value: ev.magnitude !== null ? `${ev.magnitude.toFixed(2)}` : 'Tidak tersedia dari sumber',
      hint: GLOSSARY_HINTS.magnitude,
    },
    { label: '4. Tipe Magnitudo', value: txtOrFallback(ev.magnitudeType) },
    { label: '5. Lokasi / Wilayah', value: txtOrFallback(ev.place) },
    { label: '6. Waktu Kejadian', value: formatQuakeLocalTime(ev.time) },
    { label: '7. Pembaruan Terakhir', value: formatQuakeLocalTime(ev.updated) },
    {
      label: '8. Koordinat (Lat, Lon)',
      value: `${ev.latitude.toFixed(4)}, ${ev.longitude.toFixed(4)}`,
    },
    {
      label: '9. Kedalaman',
      value: ev.depthKm !== null ? `${ev.depthKm.toFixed(1)} km` : 'Tidak tersedia dari sumber',
      hint: GLOSSARY_HINTS.depth,
    },
    {
      label: '10. Informasi Tsunami',
      value:
        ev.tsunamiText ||
        (ev.tsunami === true ? 'Flag Tsunami: Ya (periksa rilis resmi)' : ev.tsunami === false ? 'Tidak ada indikasi tsunami' : 'Tidak tersedia dari sumber'),
      hint: GLOSSARY_HINTS.tsunami,
    },
    {
      label: '11. Laporan Dirasakan (Felt)',
      value: txtOrFallback(ev.felt),
      hint: GLOSSARY_HINTS.felt,
    },
    {
      label: '12. Alert / PAGER',
      value: txtOrFallback(ev.alert ? ev.alert.toUpperCase() : null),
      hint: GLOSSARY_HINTS.alert,
    },
    {
      label: '13. Significance Score',
      value: txtOrFallback(ev.significance),
      hint: GLOSSARY_HINTS.significance,
    },
    { label: '14. Status Review', value: txtOrFallback(ev.status) },
  ];

  const grid = document.createElement('div');
  grid.className = 'grid grid-cols-1 sm:grid-cols-2 gap-2.5';
  fields.forEach((f) => {
    const box = document.createElement('div');
    box.className = 'rounded-xl border border-[var(--border-ink)]/25 bg-[var(--bg-canvas)] p-3 flex flex-col gap-0.5';
    const l = document.createElement('span');
    l.className = 'text-[11px] font-extrabold text-[var(--text-muted)]';
    l.textContent = f.label;
    const v = document.createElement('span');
    v.className = 'text-xs sm:text-sm font-bold text-[var(--text-primary)] break-words';
    v.textContent = f.value;
    box.append(l, v);
    if (f.hint) {
      const h = document.createElement('span');
      h.className = 'text-[10.5px] text-[var(--text-secondary)] mt-0.5 leading-snug';
      h.textContent = f.hint;
      box.appendChild(h);
    }
    grid.appendChild(box);
  });

  if (ev.distanceKm !== null && ev.distanceKm !== undefined) {
    const distBox = document.createElement('div');
    distBox.className = 'rounded-xl border-2 border-[var(--border-ink)] bg-[var(--pop-butter)] text-[#111111] px-3.5 py-2.5 text-xs font-extrabold';
    distBox.textContent = `Jarak dari titik pencarian: ${ev.distanceKm.toFixed(1)} km`;
    panel.append(head, distBox, grid);
  } else {
    panel.append(head, grid);
  }

  if (ev.shakemap) {
    const smWrap = document.createElement('div');
    smWrap.className = 'flex flex-col gap-1.5';
    const smLbl = document.createElement('p');
    smLbl.className = 'text-xs font-extrabold text-[var(--text-primary)]';
    smLbl.textContent = 'Peta Guncangan Resmi BMKG (Shakemap)';
    const smImg = document.createElement('img');
    smImg.src = ev.shakemap;
    smImg.alt = `Shakemap BMKG ${ev.place}`;
    smImg.loading = 'lazy';
    smImg.className = 'rounded-xl border-2 border-[var(--border-ink)] max-h-72 object-contain bg-[var(--bg-canvas)]';
    smWrap.append(smLbl, smImg);
    panel.appendChild(smWrap);
  }

  const actions = document.createElement('div');
  actions.className = 'flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-[var(--border-ink)]/15';

  const mapBtn = document.createElement('button');
  mapBtn.type = 'button';
  mapBtn.className = 'trove-btn trove-btn-primary text-xs';
  mapBtn.appendChild(createIcon('mapPin', 15));
  const mapTxt = document.createElement('span');
  mapTxt.textContent = 'Fokuskan di Peta';
  mapBtn.appendChild(mapTxt);
  mapBtn.addEventListener('click', () => {
    onCenterMap?.(ev);
    close();
  });
  actions.appendChild(mapBtn);

  if (ev.url) {
    const ext = document.createElement('a');
    ext.href = ev.url;
    ext.target = '_blank';
    ext.rel = 'noopener noreferrer';
    ext.className = 'trove-btn trove-btn-secondary text-xs';
    ext.appendChild(createIcon('externalLink', 15));
    const eTxt = document.createElement('span');
    eTxt.textContent = `Buka Rilis Resmi ${ev.source}`;
    ext.appendChild(eTxt);
    actions.appendChild(ext);
  }

  panel.appendChild(actions);
  overlay.appendChild(panel);

  const onKey = (e) => {
    if (e.key === 'Escape') close();
  };
  const close = () => {
    window.removeEventListener('keydown', onKey);
    overlay.remove();
  };

  closeBtn.addEventListener('click', close);
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) close();
  });
  window.addEventListener('keydown', onKey);
  document.body.appendChild(overlay);
}

export function renderEarthquakeV2Tool({ showToast }) {
  const root = document.createElement('div');
  root.className = 'flex flex-col gap-5 trove-fade-in';

  // State
  const state = {
    tab: 'monitor', // 'monitor' | 'location' | 'analytics' | 'science' | 'sources'
    period: '24h',
    source: 'all',
    sort: 'newest',
    minMag: '0',
    feedQuery: '',
    page: 1,
    loading: true,
    error: null,
    staleWarning: null,
    lastFeed: null, // { usgs, bmkg, generatedAt, warnings, sources }
    locationSearch: {
      loading: false,
      error: null,
      result: null, // response dari /api/earthquake-v2/search
      active: false,
      selectedPlaceId: '',
    },
  };

  let activeController = null;
  let refreshTimer = null;

  // 1. Official Disclaimer Banner (EWS clarification)
  const disclaimer = document.createElement('div');
  disclaimer.className =
    'rounded-2xl border-2 border-[var(--border-ink)] bg-[var(--pop-butter)] text-[#111111] px-4 py-3 flex items-start gap-3 text-xs sm:text-sm font-bold shadow-[3px_3px_0_0_var(--shadow-ink)]';
  disclaimer.appendChild(createIcon('alert', 18, 'shrink-0 mt-0.5'));
  const discTxt = document.createElement('div');
  discTxt.innerHTML =
    '<strong>Informasi Penting:</strong> Earthquake Monitor v2 menyajikan data historis &amp; near-real-time dari USGS dan BMKG. Alat ini <strong>BUKAN sistem peringatan dini (Early Warning System)</strong>. Untuk arahan darurat, ikuti selalu rilis resmi <strong>BMKG (bmkg.go.id)</strong> atau otoritas setempat.';
  disclaimer.appendChild(discTxt);

  // 2. Top Control Strip (Period, Source, Refresh)
  const controlBar = document.createElement('div');
  controlBar.className =
    'trove-surface-sm rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3';

  const ctrlLeft = document.createElement('div');
  ctrlLeft.className = 'flex flex-wrap items-center gap-2.5';

  const periodDrop = createDropdown({
    ariaLabel: 'Rentang waktu data gempa',
    className: 'w-44',
    value: state.period,
    options: PERIOD_OPTIONS.map((p) => ({ value: p.value, label: p.label })),
    onChange: (val) => {
      state.period = val;
      state.page = 1;
      loadFeed(true);
    },
  });

  const sourceDrop = createDropdown({
    ariaLabel: 'Filter sumber data',
    className: 'w-48',
    value: state.source,
    options: SOURCE_OPTIONS,
    onChange: (val) => {
      state.source = val;
      state.page = 1;
      loadFeed(false);
    },
  });

  ctrlLeft.append(periodDrop, sourceDrop);

  const ctrlRight = document.createElement('div');
  ctrlRight.className = 'flex items-center gap-2.5 flex-wrap';

  const statusMeta = document.createElement('span');
  statusMeta.className = 'text-xs font-mono font-bold text-[var(--text-secondary)]';
  statusMeta.textContent = 'Memuat feed...';

  const refreshBtn = document.createElement('button');
  refreshBtn.type = 'button';
  refreshBtn.className = 'trove-btn trove-btn-primary text-xs';
  refreshBtn.appendChild(createIcon('refresh', 15));
  const refTxt = document.createElement('span');
  refTxt.textContent = 'Muat Ulang';
  refreshBtn.appendChild(refTxt);
  refreshBtn.addEventListener('click', () => loadFeed(true));

  ctrlRight.append(statusMeta, refreshBtn);
  controlBar.append(ctrlLeft, ctrlRight);

  // 3. Stale/Warning banner placeholder
  const alertSlot = document.createElement('div');

  // 4. Stats Overview Grid
  const statsGrid = document.createElement('div');
  statsGrid.className = 'grid grid-cols-2 lg:grid-cols-4 gap-3';

  // 5. Tab Navigation
  const tabBar = document.createElement('div');
  tabBar.className = 'flex flex-wrap items-center gap-2';
  const TABS = [
    { id: 'monitor', label: 'Monitor & Peta', icon: 'map' },
    { id: 'location', label: 'Lokasi Global', icon: 'mapPin' },
    { id: 'analytics', label: 'Analitik', icon: 'barChart' },
    { id: 'science', label: 'Science Center', icon: 'bookOpen' },
    { id: 'sources', label: 'Sumber & Keamanan', icon: 'shieldCheck' },
  ];
  const tabButtons = new Map();
  TABS.forEach((t) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'trove-btn text-xs sm:text-sm';
    btn.appendChild(createIcon(t.icon, 16));
    const lbl = document.createElement('span');
    lbl.textContent = t.label;
    btn.appendChild(lbl);
    btn.addEventListener('click', () => {
      state.tab = t.id;
      syncTabButtons();
      renderActiveTab();
      if (t.id === 'monitor' || t.id === 'location') {
        setTimeout(() => mapController.invalidateSize(), 60);
      }
    });
    tabButtons.set(t.id, btn);
    tabBar.appendChild(btn);
  });

  function syncTabButtons() {
    tabButtons.forEach((btn, id) => {
      const active = state.tab === id;
      btn.className = `trove-btn text-xs sm:text-sm ${
        active ? 'trove-btn-primary' : 'trove-btn-secondary'
      }`;
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
  }

  // Persistent Leaflet Map instance so pan/zoom & layer tiles stay responsive without recreate flicker
  const mapController = createEarthquakeMap({
    onSelectEvent: (ev) =>
      openEventDetailModal(ev, {
        onCenterMap: (target) => mapController.focusEvent(target),
      }),
  });

  // Main Tab Content Host
  const tabContent = document.createElement('div');
  tabContent.className = 'flex flex-col gap-5';

  // Helper: active event pool
  function getActiveEvents() {
    if (state.locationSearch.active && state.locationSearch.result) {
      const usgs = state.locationSearch.result.usgs || [];
      const bmkg = state.locationSearch.result.bmkg || [];
      return state.source === 'usgs' ? usgs : state.source === 'bmkg' ? bmkg : [...usgs, ...bmkg];
    }
    const usgs = state.lastFeed?.usgs || [];
    const bmkg = state.lastFeed?.bmkg || [];
    return state.source === 'usgs' ? usgs : state.source === 'bmkg' ? bmkg : [...usgs, ...bmkg];
  }

  function getFilteredSortedEvents() {
    const minM = Number(state.minMag) || 0;
    const q = state.feedQuery.trim().toLowerCase();
    let list = getActiveEvents().filter((ev) => {
      if (ev.magnitude !== null && ev.magnitude < minM) return false;
      if (minM > 0 && ev.magnitude === null) return false;
      if (q && !ev.place.toLowerCase().includes(q) && !ev.id.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });

    list = [...list];
    if (state.sort === 'magnitude') {
      list.sort((a, b) => (b.magnitude ?? -99) - (a.magnitude ?? -99));
    } else if (state.sort === 'depth') {
      list.sort((a, b) => (a.depthKm ?? 99999) - (b.depthKm ?? 99999));
    } else {
      list.sort((a, b) => {
        const ta = a.time ? new Date(a.time).getTime() : 0;
        const tb = b.time ? new Date(b.time).getTime() : 0;
        return tb - ta;
      });
    }
    return list;
  }

  function renderStatsAndAlerts() {
    alertSlot.innerHTML = '';
    if (state.staleWarning) {
      const w = document.createElement('div');
      w.className =
        'rounded-xl border-2 border-[var(--border-ink)] bg-[#fed7aa] text-[#111111] px-4 py-2.5 text-xs font-extrabold';
      w.textContent = `Menampilkan data terakhir yang tersimpan karena pembaruan gagal: ${state.staleWarning}`;
      alertSlot.appendChild(w);
    }

    if (state.lastFeed?.degraded) {
      const dw = document.createElement('div');
      dw.className =
        'rounded-xl border-2 border-[var(--border-ink)] bg-[#fef08a] text-[#111111] px-4 py-2.5 text-xs font-bold mt-2';
      dw.textContent =
        'Salah satu sumber upstream melaporkan gangguan parsial. Data dari sumber yang tersedia tetap ditampilkan.';
      alertSlot.appendChild(dw);
    }

    statsGrid.innerHTML = '';
    const isLocMode = state.locationSearch.active && state.locationSearch.result;
    const usgsList = isLocMode ? state.locationSearch.result.usgs || [] : state.lastFeed?.usgs || [];
    const bmkgList = isLocMode ? state.locationSearch.result.bmkg || [] : state.lastFeed?.bmkg || [];
    const active = getActiveEvents();

    const maxEv = active.reduce(
      (best, cur) => ((cur.magnitude ?? -99) > (best?.magnitude ?? -99) ? cur : best),
      null
    );
    const latestEv = active.reduce((best, cur) => {
      const ct = cur.time ? new Date(cur.time).getTime() : 0;
      const bt = best?.time ? new Date(best.time).getTime() : 0;
      return ct > bt ? cur : best;
    }, null);
    const shallowCount = active.filter((e) => e.depthKm !== null && e.depthKm < 70).length;

    statsGrid.append(
      createStatCard(
        isLocMode ? 'Hasil Pencarian Lokasi' : 'Total Catatan Aktif',
        `${usgsList.length} USGS · ${bmkgList.length} BMKG`,
        isLocMode
          ? `Lokasi: ${state.locationSearch.result.location?.displayName || '-'}`
          : 'USGS dan BMKG dihitung terpisah',
        null
      ),
      createStatCard(
        'Magnitudo Terbesar',
        maxEv && maxEv.magnitude !== null ? `M ${maxEv.magnitude.toFixed(1)}` : 'N/A',
        maxEv ? `${maxEv.place} (${maxEv.source})` : 'Belum ada data',
        null
      ),
      createStatCard(
        'Kejadian Terbaru',
        latestEv ? `${latestEv.magnitude !== null ? `M ${latestEv.magnitude.toFixed(1)}` : 'N/A'}` : 'N/A',
        latestEv ? `${formatQuakeLocalTime(latestEv.time)}` : 'Belum ada data',
        null
      ),
      createStatCard(
        'Gempa Dangkal (<70 km)',
        `${shallowCount} / ${active.length}`,
        'Dari kejadian aktif dengan data kedalaman',
        null
      )
    );
  }

  function renderFeedListCard(events) {
    const card = document.createElement('div');
    card.className = 'trove-surface-sm rounded-2xl p-4 sm:p-5 flex flex-col gap-4';

    const head = document.createElement('div');
    head.className = 'flex flex-wrap items-center justify-between gap-3';
    const h3 = document.createElement('h3');
    h3.className = 'text-base font-extrabold text-[var(--text-primary)]';
    h3.textContent = `Daftar Kejadian Gempa (${events.length})`;

    const filters = document.createElement('div');
    filters.className = 'flex flex-wrap items-center gap-2 w-full sm:w-auto';

    const searchInput = document.createElement('input');
    searchInput.type = 'search';
    searchInput.placeholder = 'Filter lokasi atau ID...';
    searchInput.value = state.feedQuery;
    searchInput.className =
      'px-3 py-1.5 rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-canvas)] text-xs font-semibold min-w-[180px] flex-1 sm:flex-initial';
    searchInput.addEventListener('input', () => {
      state.feedQuery = searchInput.value;
      state.page = 1;
      renderFeedBody();
    });

    const minMagDrop = createDropdown({
      ariaLabel: 'Filter magnitudo minimum',
      className: 'w-32',
      value: state.minMag,
      options: [
        { value: '0', label: 'Semua M' },
        { value: '2.5', label: 'M >= 2.5' },
        { value: '4.5', label: 'M >= 4.5' },
        { value: '6', label: 'M >= 6.0' },
      ],
      onChange: (v) => {
        state.minMag = v;
        state.page = 1;
        renderFeedBody();
      },
    });

    const sortDrop = createDropdown({
      ariaLabel: 'Urutkan kejadian',
      className: 'w-40',
      value: state.sort,
      options: [
        { value: 'newest', label: 'Terbaru' },
        { value: 'magnitude', label: 'Magnitudo Terbesar' },
        { value: 'depth', label: 'Kedalaman Terdangkal' },
      ],
      onChange: (v) => {
        state.sort = v;
        state.page = 1;
        renderFeedBody();
      },
    });

    filters.append(searchInput, minMagDrop, sortDrop);
    head.append(h3, filters);

    const listHost = document.createElement('div');
    listHost.className = 'flex flex-col gap-2.5';

    const pagerHost = document.createElement('div');
    pagerHost.className = 'flex items-center justify-between gap-2 pt-2';

    function renderFeedBody() {
      const filtered = getFilteredSortedEvents();
      h3.textContent = `Daftar Kejadian Gempa (${filtered.length})`;
      listHost.innerHTML = '';
      pagerHost.innerHTML = '';

      if (filtered.length === 0) {
        const empty = document.createElement('p');
        empty.className =
          'text-xs sm:text-sm font-semibold text-[var(--text-secondary)] py-8 text-center border-2 border-dashed border-[var(--border-ink)]/25 rounded-xl';
        empty.textContent = 'Tidak ada kejadian gempa yang cocok dengan filter saat ini.';
        listHost.appendChild(empty);
        return;
      }

      const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
      if (state.page > totalPages) state.page = totalPages;
      const start = (state.page - 1) * PAGE_SIZE;
      const slice = filtered.slice(start, start + PAGE_SIZE);

      slice.forEach((ev) => {
        const cat = getMagnitudeCategory(ev.magnitude);
        const row = document.createElement('button');
        row.type = 'button';
        row.className =
          'w-full text-left rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-surface-muted)] p-3 flex items-center justify-between gap-3 transition-colors cursor-pointer';

        const left = document.createElement('div');
        left.className = 'flex items-center gap-3 min-w-0';

        const badge = document.createElement('div');
        badge.className =
          'w-12 h-11 rounded-xl border-2 border-[var(--border-ink)] flex flex-col items-center justify-center shrink-0 font-extrabold text-[#111111] tabular-nums';
        badge.style.backgroundColor = cat.color;
        badge.innerHTML = `<span class="text-[9px] leading-none">MAG</span><span class="text-sm leading-tight">${ev.magnitude !== null ? ev.magnitude.toFixed(1) : 'N/A'}</span>`;

        const meta = document.createElement('div');
        meta.className = 'min-w-0';
        const place = document.createElement('p');
        place.className = 'text-xs sm:text-sm font-extrabold text-[var(--text-primary)] truncate';
        place.textContent = ev.place;
        const sub = document.createElement('p');
        sub.className = 'text-[11px] font-semibold text-[var(--text-secondary)] mt-0.5 flex flex-wrap gap-x-2';
        sub.textContent = `${ev.source} · ${formatQuakeLocalTime(ev.time)} · Kedalaman ${ev.depthKm !== null ? `${ev.depthKm} km` : 'N/A'}${ev.distanceKm !== null ? ` · Jarak ${ev.distanceKm.toFixed(1)} km` : ''}`;
        meta.append(place, sub);

        left.append(badge, meta);

        const right = document.createElement('span');
        right.className = 'text-xs font-extrabold text-[var(--text-primary)] shrink-0 inline-flex items-center gap-1';
        right.textContent = 'Detail';
        right.appendChild(createIcon('chevronRight', 14));

        row.append(left, right);
        row.addEventListener('click', () =>
          openEventDetailModal(ev, {
            onCenterMap: (target) => {
              state.tab = 'monitor';
              syncTabButtons();
              renderActiveTab();
              setTimeout(() => mapController.focusEvent(target), 80);
            },
          })
        );
        listHost.appendChild(row);
      });

      const info = document.createElement('span');
      info.className = 'text-xs font-mono font-bold text-[var(--text-secondary)]';
      info.textContent = `Halaman ${state.page} / ${totalPages}`;

      const btns = document.createElement('div');
      btns.className = 'flex items-center gap-2';
      const prevBtn = document.createElement('button');
      prevBtn.type = 'button';
      prevBtn.className = 'trove-btn trove-btn-secondary !py-1.5 !px-3 text-xs';
      prevBtn.textContent = 'Sebelumnya';
      prevBtn.disabled = state.page <= 1;
      prevBtn.addEventListener('click', () => {
        if (state.page > 1) {
          state.page -= 1;
          renderFeedBody();
        }
      });

      const nextBtn = document.createElement('button');
      nextBtn.type = 'button';
      nextBtn.className = 'trove-btn trove-btn-secondary !py-1.5 !px-3 text-xs';
      nextBtn.textContent = 'Berikutnya';
      nextBtn.disabled = state.page >= totalPages;
      nextBtn.addEventListener('click', () => {
        if (state.page < totalPages) {
          state.page += 1;
          renderFeedBody();
        }
      });

      btns.append(prevBtn, nextBtn);
      pagerHost.append(info, btns);
    }

    renderFeedBody();
    card.append(head, listHost, pagerHost);
    return card;
  }

  function renderLocationSearchTab() {
    const wrap = document.createElement('div');
    wrap.className = 'flex flex-col gap-5';

    const formCard = document.createElement('div');
    formCard.className = 'trove-surface-sm rounded-2xl p-4 sm:p-5 flex flex-col gap-4';

    const title = document.createElement('h3');
    title.className = 'text-base sm:text-lg font-extrabold text-[var(--text-primary)]';
    title.textContent = 'Pencarian Gempa Berdasarkan Lokasi Global';

    const sub = document.createElement('p');
    sub.className = 'text-xs text-[var(--text-secondary)]';
    sub.textContent =
      'Cari kota, provinsi, negara, wilayah di dunia, atau masukkan koordinat lat/lon secara langsung. Mendukung mode Radius (km) maupun Boundary/Polygon batas wilayah via Nominatim + USGS FDSN + BMKG.';

    const form = document.createElement('form');
    form.className = 'grid grid-cols-1 md:grid-cols-12 gap-3';

    // Query input + autocomplete candidates
    const qWrap = document.createElement('div');
    qWrap.className = 'md:col-span-6 relative flex flex-col gap-1';
    const qLbl = document.createElement('label');
    qLbl.className = 'text-xs font-extrabold';
    qLbl.textContent = 'Nama Lokasi (Kota / Provinsi / Negara)';
    const qInput = document.createElement('input');
    qInput.type = 'text';
    qInput.placeholder = 'Contoh: Tokyo, Jakarta, Jawa Barat, Chile, California...';
    qInput.className =
      'px-3.5 min-h-[44px] rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-canvas)] text-sm font-semibold';

    const candList = document.createElement('div');
    candList.className =
      'hidden absolute top-full left-0 right-0 mt-1 z-30 rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-surface)] shadow-[4px_4px_0_0_var(--shadow-ink)] max-h-56 overflow-y-auto';

    let geoTimer = null;
    qInput.addEventListener('input', () => {
      state.locationSearch.selectedPlaceId = '';
      clearTimeout(geoTimer);
      const val = qInput.value.trim();
      if (val.length < 2) {
        candList.classList.add('hidden');
        return;
      }
      geoTimer = setTimeout(async () => {
        try {
          const items = await geocodeLocation(val);
          candList.innerHTML = '';
          if (items.length === 0) {
            candList.classList.add('hidden');
            return;
          }
          items.forEach((cand) => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className =
              'w-full text-left px-3 py-2 text-xs font-semibold hover:bg-[var(--pop-yellow)] hover:text-[#111111] border-b border-[var(--border-ink)]/10 last:border-b-0 cursor-pointer flex items-center justify-between gap-2';
            const leftTxt = document.createElement('span');
            leftTxt.className = 'truncate';
            leftTxt.textContent = cand.displayName;
            const badge = document.createElement('span');
            badge.className = 'text-[10px] font-mono opacity-75 shrink-0';
            badge.textContent = cand.hasPolygon ? 'Polygon' : 'Point';
            btn.append(leftTxt, badge);
            btn.addEventListener('click', () => {
              qInput.value = cand.displayName;
              state.locationSearch.selectedPlaceId = String(cand.placeId);
              latInput.value = cand.latitude.toFixed(4);
              lonInput.value = cand.longitude.toFixed(4);
              candList.classList.add('hidden');
            });
            candList.appendChild(btn);
          });
          candList.classList.remove('hidden');
        } catch {
          candList.classList.add('hidden');
        }
      }, 360);
    });
    qWrap.append(qLbl, qInput, candList);

    // Mode + Radius
    const modeWrap = document.createElement('div');
    modeWrap.className = 'md:col-span-3 flex flex-col gap-1';
    const modeLbl = document.createElement('label');
    modeLbl.className = 'text-xs font-extrabold';
    modeLbl.textContent = 'Mode Pencarian';
    let modeVal = 'radius';
    const modeDrop = createDropdown({
      ariaLabel: 'Mode pencarian lokasi',
      value: modeVal,
      options: [
        { value: 'radius', label: 'Radius (km)' },
        { value: 'boundary', label: 'Batas Wilayah (Polygon)' },
      ],
      onChange: (v) => {
        modeVal = v;
      },
    });
    modeWrap.append(modeLbl, modeDrop);

    const radWrap = document.createElement('div');
    radWrap.className = 'md:col-span-3 flex flex-col gap-1';
    const radLbl = document.createElement('label');
    radLbl.className = 'text-xs font-extrabold';
    radLbl.textContent = 'Radius (km)';
    const radInput = document.createElement('input');
    radInput.type = 'number';
    radInput.min = '5';
    radInput.max = '3000';
    radInput.value = '250';
    radInput.className =
      'px-3.5 min-h-[44px] rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-canvas)] text-sm font-semibold';
    radWrap.append(radLbl, radInput);

    // Coordinates + Filters
    const latWrap = document.createElement('div');
    latWrap.className = 'md:col-span-3 flex flex-col gap-1';
    latWrap.innerHTML = '<label class="text-xs font-extrabold">Latitude (Opsional)</label>';
    const latInput = document.createElement('input');
    latInput.type = 'number';
    latInput.step = 'any';
    latInput.placeholder = '-6.2088';
    latInput.className =
      'px-3.5 min-h-[42px] rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-canvas)] text-sm font-semibold';
    latWrap.appendChild(latInput);

    const lonWrap = document.createElement('div');
    lonWrap.className = 'md:col-span-3 flex flex-col gap-1';
    lonWrap.innerHTML = '<label class="text-xs font-extrabold">Longitude (Opsional)</label>';
    const lonInput = document.createElement('input');
    lonInput.type = 'number';
    lonInput.step = 'any';
    lonInput.placeholder = '106.8456';
    lonInput.className =
      'px-3.5 min-h-[42px] rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-canvas)] text-sm font-semibold';
    lonWrap.appendChild(lonInput);

    const daysWrap = document.createElement('div');
    daysWrap.className = 'md:col-span-2 flex flex-col gap-1';
    daysWrap.innerHTML = '<label class="text-xs font-extrabold">Rentang Hari</label>';
    const daysInput = document.createElement('input');
    daysInput.type = 'number';
    daysInput.min = '1';
    daysInput.max = '90';
    daysInput.value = '30';
    daysInput.className =
      'px-3 min-h-[42px] rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-canvas)] text-sm font-semibold';
    daysWrap.appendChild(daysInput);

    const magWrap = document.createElement('div');
    magWrap.className = 'md:col-span-2 flex flex-col gap-1';
    magWrap.innerHTML = '<label class="text-xs font-extrabold">Min Mag</label>';
    const magInput = document.createElement('input');
    magInput.type = 'number';
    magInput.step = '0.1';
    magInput.min = '0';
    magInput.max = '9';
    magInput.value = '2.0';
    magInput.className =
      'px-3 min-h-[42px] rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-canvas)] text-sm font-semibold';
    magWrap.appendChild(magInput);

    const depthWrap = document.createElement('div');
    depthWrap.className = 'md:col-span-2 flex flex-col gap-1';
    depthWrap.innerHTML = '<label class="text-xs font-extrabold">Maks Depth (km)</label>';
    const maxDepthInput = document.createElement('input');
    maxDepthInput.type = 'number';
    maxDepthInput.min = '0';
    maxDepthInput.placeholder = 'Semua';
    maxDepthInput.className =
      'px-3 min-h-[42px] rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-canvas)] text-sm font-semibold';
    depthWrap.appendChild(maxDepthInput);

    const btnRow = document.createElement('div');
    btnRow.className = 'md:col-span-12 flex flex-wrap items-center gap-2 pt-1';

    const submitBtn = document.createElement('button');
    submitBtn.type = 'submit';
    submitBtn.className = 'trove-btn trove-btn-primary text-xs sm:text-sm';
    submitBtn.appendChild(createIcon('search', 16));
    const sTxt = document.createElement('span');
    sTxt.textContent = 'Cari Gempa di Lokasi Ini';
    submitBtn.appendChild(sTxt);

    const resetBtn = document.createElement('button');
    resetBtn.type = 'button';
    resetBtn.className = 'trove-btn trove-btn-secondary text-xs';
    resetBtn.textContent = 'Reset ke Feed Global';
    resetBtn.addEventListener('click', () => {
      state.locationSearch.active = false;
      state.locationSearch.result = null;
      state.locationSearch.error = null;
      mapController.setSearchOverlay(null);
      mapController.updateEvents(getActiveEvents());
      renderStatsAndAlerts();
      renderActiveTab();
      showToast('Kembali menampilkan feed global');
    });

    btnRow.append(submitBtn, resetBtn);
    form.append(
      qWrap,
      modeWrap,
      radWrap,
      latWrap,
      lonWrap,
      daysWrap,
      magWrap,
      depthWrap,
      btnRow
    );

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      candList.classList.add('hidden');
      const hasQuery = qInput.value.trim().length > 0;
      const hasCoords = latInput.value.trim() !== '' && lonInput.value.trim() !== '';
      if (!hasQuery && !hasCoords) {
        showToast('Masukkan nama lokasi atau pasangan Latitude & Longitude.');
        return;
      }

      state.locationSearch.loading = true;
      state.locationSearch.error = null;
      submitBtn.disabled = true;
      sTxt.textContent = 'Mencari lokasi & gempa...';

      try {
        const res = await searchEarthquakesByLocation({
          q: qInput.value.trim(),
          placeId: state.locationSearch.selectedPlaceId,
          mode: modeVal,
          lat: latInput.value.trim(),
          lon: lonInput.value.trim(),
          radiusKm: radInput.value.trim(),
          days: daysInput.value.trim(),
          minMag: magInput.value.trim(),
          maxDepth: maxDepthInput.value.trim(),
        });

        state.locationSearch.result = res;
        state.locationSearch.active = true;
        state.page = 1;
        mapController.setSearchOverlay({
          latitude: res.location.latitude,
          longitude: res.location.longitude,
          displayName: res.location.displayName,
          radiusKm: res.location.filterStrategy === 'radius' ? res.location.radiusKm : null,
          boundaryGeoJson: res.location.boundaryGeoJson || null,
        });
        mapController.updateEvents(getActiveEvents());
        renderStatsAndAlerts();
        renderActiveTab();
      } catch (err) {
        state.locationSearch.error = err instanceof Error ? err.message : 'Gagal mencari gempa lokasi.';
        renderActiveTab();
      } finally {
        state.locationSearch.loading = false;
        submitBtn.disabled = false;
        sTxt.textContent = 'Cari Gempa di Lokasi Ini';
      }
    });

    formCard.append(title, sub, form);
    wrap.appendChild(formCard);

    if (state.locationSearch.error) {
      const errBox = document.createElement('div');
      errBox.className =
        'rounded-xl border-2 border-[var(--border-ink)] bg-[#fee2e2] text-[#991b1b] p-4 text-xs sm:text-sm font-bold';
      errBox.textContent = state.locationSearch.error;
      wrap.appendChild(errBox);
    }

    if (state.locationSearch.active && state.locationSearch.result) {
      const res = state.locationSearch.result;
      const summary = document.createElement('div');
      summary.className =
        'trove-surface-sm rounded-2xl p-4 flex flex-wrap items-center justify-between gap-2 text-xs font-bold';
      const strat = res.location?.filterStrategy;
      const stratLabel =
        strat === 'point_in_polygon'
          ? 'Polygon batas wilayah'
          : strat === 'bounding_box'
            ? 'Bounding box wilayah'
            : `Radius ${res.location?.radiusKm ?? '-'} km`;
      summary.textContent = `Lokasi aktif: ${res.location.displayName} (${stratLabel}) · USGS: ${res.usgs.length} · BMKG: ${res.bmkg.length}`;
      wrap.append(summary, mapController.element, renderFeedListCard(getFilteredSortedEvents()));
    } else {
      wrap.appendChild(mapController.element);
    }

    return wrap;
  }

  function renderSourcesTab() {
    const card = document.createElement('div');
    card.className = 'trove-surface-sm rounded-2xl p-5 flex flex-col gap-4';

    card.innerHTML = `
      <h3 class="text-lg font-extrabold text-[var(--text-primary)]">Sumber Data, Metodologi &amp; Keamanan</h3>
      <div class="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs sm:text-sm text-[var(--text-secondary)]">
        <div class="rounded-xl border border-[var(--border-ink)]/25 bg-[var(--bg-canvas)] p-4 flex flex-col gap-1.5">
          <h4 class="font-extrabold text-[var(--text-primary)]">1. USGS Earthquake Hazards Program</h4>
          <p>Menyediakan katalog gempa global near-real-time dan query lokasi historis via USGS FDSN Event Web Service. Pada feed utama API Trove, jumlah catatan dibatasi hingga 500 kejadian terbaru.</p>
        </div>
        <div class="rounded-xl border border-[var(--border-ink)]/25 bg-[var(--bg-canvas)] p-4 flex flex-col gap-1.5">
          <h4 class="font-extrabold text-[var(--text-primary)]">2. BMKG (Indonesia)</h4>
          <p>Badan Meteorologi, Klimatologi, dan Geofisika. Feed terbuka publik BMKG menyediakan sekitar 15–30 kejadian terbaru &amp; dirasakan di wilayah Indonesia sehingga selalu dipisahkan dari hitungan global USGS.</p>
        </div>
        <div class="rounded-xl border border-[var(--border-ink)]/25 bg-[var(--bg-canvas)] p-4 flex flex-col gap-1.5">
          <h4 class="font-extrabold text-[var(--text-primary)]">3. OpenStreetMap &amp; Nominatim</h4>
          <p>Digunakan untuk peta dasar Leaflet (© OpenStreetMap contributors) serta geocoding &amp; poligon batas wilayah pada fitur Pencarian Lokasi Global.</p>
        </div>
        <div class="rounded-xl border border-[var(--border-ink)]/25 bg-[var(--bg-canvas)] p-4 flex flex-col gap-1.5">
          <h4 class="font-extrabold text-[var(--text-primary)]">4. Batasan &amp; Penafian Penting</h4>
          <p>Tidak memprediksi gempa masa depan, tidak menerbitkan peringatan tsunami resmi, dan bukan sistem peringatan dini. Nilai yang tidak disediakan upstream ditampilkan jujur sebagai <em>"Tidak tersedia dari sumber"</em>.</p>
        </div>
      </div>
    `;
    return card;
  }

  function renderActiveTab() {
    tabContent.innerHTML = '';

    if (state.loading && !state.lastFeed) {
      const skel = document.createElement('div');
      skel.className = 'trove-surface-sm rounded-2xl p-8 text-center text-sm font-bold text-[var(--text-secondary)]';
      skel.textContent = 'Mengambil data gempa terbaru dari USGS & BMKG...';
      tabContent.appendChild(skel);
      return;
    }

    if (state.error && !state.lastFeed) {
      const errCard = document.createElement('div');
      errCard.className = 'trove-surface-sm rounded-2xl p-6 flex flex-col items-center gap-3 text-center';
      const p = document.createElement('p');
      p.className = 'text-sm font-bold text-[#dc2626]';
      p.textContent = state.error;
      const retry = document.createElement('button');
      retry.type = 'button';
      retry.className = 'trove-btn trove-btn-primary text-xs';
      retry.textContent = 'Coba Lagi';
      retry.addEventListener('click', () => loadFeed(true));
      errCard.append(p, retry);
      tabContent.appendChild(errCard);
      return;
    }

    if (state.tab === 'monitor') {
      const activeEvents = getActiveEvents();
      mapController.updateEvents(activeEvents);
      tabContent.append(mapController.element, renderFeedListCard(getFilteredSortedEvents()));
      setTimeout(() => mapController.invalidateSize(), 50);
    } else if (state.tab === 'location') {
      tabContent.appendChild(renderLocationSearchTab());
      setTimeout(() => mapController.invalidateSize(), 50);
    } else if (state.tab === 'analytics') {
      const pObj = PERIOD_OPTIONS.find((p) => p.value === state.period);
      tabContent.appendChild(
        renderAnalyticsPanel({
          usgsEvents: state.locationSearch.active
            ? state.locationSearch.result?.usgs || []
            : state.lastFeed?.usgs || [],
          bmkgEvents: state.locationSearch.active
            ? state.locationSearch.result?.bmkg || []
            : state.lastFeed?.bmkg || [],
          periodLabel: state.locationSearch.active ? 'Pencarian Lokasi' : pObj?.daysLabel || state.period,
          sourceFilter: state.source,
        })
      );
    } else if (state.tab === 'science') {
      tabContent.appendChild(renderScienceCenterPanel());
    } else if (state.tab === 'sources') {
      tabContent.appendChild(renderSourcesTab());
    }
  }

  async function loadFeed(forceRefresh = false) {
    activeController?.abort();
    activeController = new AbortController();

    state.loading = true;
    state.error = null;
    refreshBtn.disabled = true;
    refTxt.textContent = 'Memuat...';

    try {
      const data = await fetchEarthquakeFeed({
        source: state.source,
        period: state.period,
        forceRefresh,
        signal: activeController.signal,
      });

      state.lastFeed = data;
      state.staleWarning = null;
      statusMeta.textContent = `Diperbarui: ${formatQuakeLocalTime(data.generatedAt)}`;
      renderStatsAndAlerts();
      renderActiveTab();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal memuat data gempa.';
      if (state.lastFeed) {
        state.staleWarning = msg;
        renderStatsAndAlerts();
      } else {
        state.error = msg;
        renderActiveTab();
      }
      statusMeta.textContent = 'Gagal memperbarui';
    } finally {
      state.loading = false;
      refreshBtn.disabled = false;
      refTxt.textContent = 'Muat Ulang';
    }
  }

  syncTabButtons();
  root.append(disclaimer, controlBar, alertSlot, statsGrid, tabBar, tabContent);

  loadFeed(false);
  refreshTimer = setInterval(() => {
    if (!state.locationSearch.active && document.visibilityState === 'visible') {
      loadFeed(true);
    }
  }, AUTO_REFRESH_MS);

  const cleanup = () => {
    clearInterval(refreshTimer);
    activeController?.abort();
    mapController.destroy();
    window.removeEventListener('trove:route-change', cleanup);
  };
  window.addEventListener('trove:route-change', cleanup);

  return root;
}
