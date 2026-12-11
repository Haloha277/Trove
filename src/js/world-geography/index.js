import { createIcon } from '../icons.js';
import { createDropdown } from '../dropdown.js';
import {
  countryService,
  geographyService,
  locationSearchService,
  indicatorService,
  boundaryService,
  sourceService,
  placeDossierService,
  formatGeoNumber,
} from './services.js';
import { createWorldMap2D } from './map2d.js';

const COUNTRIES_PER_PAGE = 24;

function normalizeCountryList(res) {
  if (Array.isArray(res?.data)) return res.data;
  if (Array.isArray(res?.data?.countries)) return res.data.countries;
  return [];
}

function getCountryCode(c) {
  return String(c?.id || c?.iso3 || c?.code || '').toUpperCase();
}

function createIndicatorTile(label, indObj, formatter) {
  const box = document.createElement('div');
  box.className = 'sci-subcard p-3.5 flex flex-col gap-1';

  const top = document.createElement('div');
  top.className = 'flex items-center justify-between gap-2';
  const lbl = document.createElement('span');
  lbl.className = 'text-[11px] font-semibold text-[var(--sci-text-muted)]';
  lbl.textContent = label;
  const yr = document.createElement('span');
  yr.className = 'text-[10px] font-mono font-medium text-[var(--sci-text-muted)]';
  yr.textContent = indObj?.year ? `${indObj.year}` : '-';
  top.append(lbl, yr);

  const val = document.createElement('p');
  val.className = 'text-sm sm:text-base font-bold text-[var(--sci-text)] tabular-nums';
  val.textContent =
    indObj && indObj.value !== null && indObj.value !== undefined
      ? formatter(indObj.value)
      : 'Data unavailable';

  const unit = document.createElement('span');
  unit.className = 'text-[10.5px] text-[var(--sci-text-secondary)]';
  unit.textContent = indObj?.unit || 'World Bank Open Data';

  box.append(top, val, unit);
  return box;
}

function createFactCard(title, rows) {
  const card = document.createElement('div');
  card.className = 'sci-card p-4 sm:p-5 flex flex-col gap-3';

  const h = document.createElement('h4');
  h.className = 'text-xs font-semibold uppercase tracking-[0.08em] text-[var(--sci-accent)]';
  h.textContent = title;
  card.appendChild(h);

  const list = document.createElement('div');
  list.className = 'flex flex-col gap-2.5';
  rows.forEach(({ label, value }) => {
    const item = document.createElement('div');
    const lbl = document.createElement('span');
    lbl.className = 'block text-[11px] font-medium text-[var(--sci-text-muted)]';
    lbl.textContent = label;
    const val = document.createElement('p');
    val.className = 'text-xs sm:text-sm font-semibold text-[var(--sci-text)] mt-0.5 leading-snug';
    val.textContent = value || 'Tidak tersedia dari sumber';
    item.append(lbl, val);
    list.appendChild(item);
  });

  card.appendChild(list);
  return card;
}

function createArticleGridCard(item) {
  const a = document.createElement('a');
  a.href = item.url;
  a.target = '_blank';
  a.rel = 'noopener noreferrer';
  a.className =
    'sci-subcard overflow-hidden flex flex-col hover:border-[var(--sci-accent)] transition-colors group';

  if (item.thumbnail) {
    const imgWrap = document.createElement('div');
    imgWrap.className = 'w-full h-36 bg-slate-200 dark:bg-slate-800 overflow-hidden';
    const img = document.createElement('img');
    img.src = item.thumbnail;
    img.alt = item.title;
    img.loading = 'lazy';
    img.referrerPolicy = 'no-referrer';
    img.className =
      'w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-200';
    img.addEventListener('error', () => {
      imgWrap.remove();
    });
    imgWrap.appendChild(img);
    a.appendChild(imgWrap);
  }

  const body = document.createElement('div');
  body.className = 'p-3.5 flex flex-col gap-1 flex-1 justify-between';

  const top = document.createElement('div');
  const h = document.createElement('h5');
  h.className =
    'text-xs sm:text-sm font-bold text-[var(--sci-text)] group-hover:text-[var(--sci-accent)] transition-colors';
  h.textContent = item.title;

  const desc = document.createElement('p');
  desc.className = 'text-xs text-[var(--sci-text-secondary)] line-clamp-3 mt-1 leading-relaxed';
  desc.textContent = item.description || item.extract || 'Lihat ensiklopedia lengkap.';
  top.append(h, desc);

  const foot = document.createElement('span');
  foot.className =
    'inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--sci-accent)] mt-2';
  foot.textContent = 'Baca di Wikipedia ↗';

  body.append(top, foot);
  a.appendChild(body);
  return a;
}

export function renderWorldGeographyTool({ showToast }) {
  const root = document.createElement('div');
  root.className = 'flex flex-col gap-5 trove-fade-in';

  const state = {
    tab: 'explore', // 'explore' | 'countries' | 'compare' | 'about'
    countries: [],
    countriesLoading: true,
    countriesError: null,
    regions: [],
    regionFilter: 'all',
    incomeFilter: 'all',
    countryQuery: '',
    countryPage: 1,
    selectedCountry: null,
    selectedLocation: null,
    selectedIndicators: null,
    selectedBoundary: null,
    dossier: null,
    dossierLoading: false,
    dossierError: null,
    detailLoading: false,
    detailError: null,
    compareCodes: ['IDN', 'JPN', 'USA'],
    compareData: null,
    compareLoading: false,
    compareError: null,
    sourcesData: null,
    sourcesLoading: false,
    sourcesError: null,
    searchBusy: false,
  };

  let initController = new AbortController();
  let detailController = null;
  let dossierController = null;
  let searchTimer = null;

  // Header Controls & Global Search Bar
  const topPanel = document.createElement('div');
  topPanel.className = 'sci-card p-4 sm:p-5 flex flex-col gap-3.5';

  const searchRow = document.createElement('div');
  searchRow.className = 'flex flex-col sm:flex-row gap-2.5 relative';

  const searchBoxWrap = document.createElement('div');
  searchBoxWrap.className = 'relative flex-1';

  const searchInput = document.createElement('input');
  searchInput.type = 'search';
  searchInput.placeholder =
    'Cari negara, kota, provinsi, atau daerah apa saja (contoh: Indonesia, Bandung, Tokyo, Mesir, Paris)...';
  searchInput.className = 'sci-input pr-4';

  const suggestMenu = document.createElement('div');
  suggestMenu.className =
    'hidden absolute left-0 right-0 top-full mt-1.5 z-40 rounded-xl border border-[var(--sci-border-strong)] bg-[var(--sci-surface)] shadow-xl max-h-72 overflow-y-auto';

  searchBoxWrap.append(searchInput, suggestMenu);

  const searchBtn = document.createElement('button');
  searchBtn.type = 'button';
  searchBtn.className = 'sci-btn sci-btn-primary text-xs sm:text-sm shrink-0';
  searchBtn.appendChild(createIcon('search', 16));
  const searchBtnTxt = document.createElement('span');
  searchBtnTxt.textContent = 'Cari di Peta 2D';
  searchBtn.appendChild(searchBtnTxt);

  searchRow.append(searchBoxWrap, searchBtn);

  // Navigation Tabs
  const tabBar = document.createElement('div');
  tabBar.className = 'flex flex-wrap items-center gap-1.5 border-t border-[var(--sci-border)] pt-3';
  const TABS = [
    { id: 'explore', label: 'Peta 2D & Profil Wilayah', icon: 'map' },
    { id: 'countries', label: 'Daftar Negara', icon: 'layers' },
    { id: 'compare', label: 'Bandingkan Negara', icon: 'barChart' },
    { id: 'about', label: 'Sumber Data', icon: 'database' },
  ];
  const tabBtns = new Map();

  TABS.forEach((t) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'sci-tab';
    b.appendChild(createIcon(t.icon, 16));
    const s = document.createElement('span');
    s.textContent = t.label;
    b.appendChild(s);
    b.addEventListener('click', () => {
      state.tab = t.id;
      syncTabs();
      renderMain();
      if (t.id === 'explore') {
        setTimeout(() => map2d.invalidateSize(), 60);
      }
      if (t.id === 'compare' && !state.compareData) {
        loadCompare();
      }
      if (t.id === 'about' && !state.sourcesData) {
        loadSources();
      }
    });
    tabBtns.set(t.id, b);
    tabBar.appendChild(b);
  });

  function syncTabs() {
    tabBtns.forEach((btn, id) => {
      const active = state.tab === id;
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
  }

  topPanel.append(searchRow, tabBar);

  // Persistent 2D Leaflet Map
  const map2d = createWorldMap2D({
    onSelectMarker: (marker) => {
      if (marker.countryCode) {
        selectCountryByCode(marker.countryCode);
      } else if (marker.payload) {
        selectGeoLocation(marker.payload);
      }
    },
  });

  const mainHost = document.createElement('div');
  mainHost.className = 'flex flex-col gap-5';

  // Dedicated Dossier Host inside Explore tab so changing dossier state never destroys/recreates Leaflet map
  const dossierHost = document.createElement('div');
  dossierHost.className = 'flex flex-col gap-4';

  function syncVisualMarkers() {
    const markers = [];
    state.countries.forEach((c) => {
      const lat = c.coordinates?.latitude;
      const lon = c.coordinates?.longitude;
      if (lat === null || lat === undefined || lon === null || lon === undefined) return;
      const code = getCountryCode(c);
      const isSelected =
        !state.selectedLocation &&
        state.selectedCountry &&
        getCountryCode(state.selectedCountry) === code;
      markers.push({
        kind: isSelected ? 'selected' : 'country',
        latitude: Number(lat),
        longitude: Number(lon),
        label: `${c.name} (${code})`,
        countryCode: code,
      });
    });

    if (state.selectedLocation) {
      markers.push({
        kind: 'selected',
        latitude: Number(state.selectedLocation.latitude),
        longitude: Number(state.selectedLocation.longitude),
        label: `${state.selectedLocation.name}${state.selectedLocation.country ? `, ${state.selectedLocation.country}` : ''}`,
        payload: state.selectedLocation,
      });
    }

    map2d.setMarkers(markers);
  }

  async function loadPlaceDossier(placeName, countryName = '') {
    dossierController?.abort();
    dossierController = new AbortController();
    state.dossier = null;
    state.dossierLoading = true;
    state.dossierError = null;
    renderDossierSection();

    try {
      const dossier = await placeDossierService.fetchDossier({
        placeName,
        countryName,
        signal: dossierController.signal,
      });
      state.dossier = dossier;
    } catch (err) {
      if (err instanceof Error && err.name !== 'AbortError') {
        state.dossierError = err.message;
      }
    } finally {
      state.dossierLoading = false;
      renderDossierSection();
    }
  }

  async function selectCountryByCode(code, { jumpToExplore = false } = {}) {
    const upper = String(code || '').toUpperCase();
    if (!upper) return;
    const found = state.countries.find((c) => getCountryCode(c) === upper || c.iso2 === upper);
    if (found) state.selectedCountry = found;
    state.selectedLocation = null;

    if (jumpToExplore || state.tab !== 'explore') {
      state.tab = 'explore';
      syncTabs();
      renderMain();
    }

    detailController?.abort();
    detailController = new AbortController();
    state.detailLoading = true;
    state.detailError = null;
    state.selectedIndicators = null;
    state.selectedBoundary = null;
    syncVisualMarkers();

    if (found?.coordinates?.latitude != null && found?.coordinates?.longitude != null) {
      map2d.flyTo(found.coordinates.latitude, found.coordinates.longitude, 5);
    }

    const placeTarget = found?.name || upper;
    loadPlaceDossier(placeTarget, placeTarget);
    renderDossierSection();

    try {
      const [detailRes, indRes, boundaryRes] = await Promise.allSettled([
        countryService.detail(upper, detailController.signal),
        indicatorService.byCountry(upper, detailController.signal),
        boundaryService.byCountry(upper, detailController.signal),
      ]);

      if (detailRes.status === 'fulfilled' && detailRes.value?.data) {
        state.selectedCountry = detailRes.value.data;
      }
      if (indRes.status === 'fulfilled') {
        state.selectedIndicators = indRes.value?.data || null;
      }
      if (boundaryRes.status === 'fulfilled' && boundaryRes.value?.data) {
        state.selectedBoundary = boundaryRes.value.data;
        map2d.setBoundary(state.selectedBoundary, { fit: true });
      } else {
        map2d.setBoundary(null);
      }
    } catch (err) {
      if (err instanceof Error && err.name !== 'AbortError') {
        state.detailError = err.message;
      }
    } finally {
      state.detailLoading = false;
      syncVisualMarkers();
      renderDossierSection();
    }
  }

  async function selectGeoLocation(loc) {
    if (!loc) return;
    state.selectedLocation = loc;
    const matchCountry = state.countries.find(
      (c) => c.iso2?.toUpperCase() === String(loc.countryCode || '').toUpperCase()
    );
    state.selectedCountry = matchCountry || null;
    state.selectedIndicators = null;
    state.selectedBoundary = null;

    if (state.tab !== 'explore') {
      state.tab = 'explore';
      syncTabs();
      renderMain();
    }

    syncVisualMarkers();
    map2d.flyTo(loc.latitude, loc.longitude, 9);
    loadPlaceDossier(loc.name, loc.country || matchCountry?.name || '');
    renderDossierSection();

    if (matchCountry) {
      detailController?.abort();
      detailController = new AbortController();
      state.detailLoading = true;
      try {
        const [indRes, boundaryRes] = await Promise.allSettled([
          indicatorService.byCountry(getCountryCode(matchCountry), detailController.signal),
          boundaryService.byCountry(getCountryCode(matchCountry), detailController.signal),
        ]);
        if (indRes.status === 'fulfilled') state.selectedIndicators = indRes.value?.data || null;
        if (boundaryRes.status === 'fulfilled' && boundaryRes.value?.data) {
          state.selectedBoundary = boundaryRes.value.data;
          // Gambar poligon negara tanpa me-zoom out lokasi kota yang sedang difokuskan
          map2d.setBoundary(boundaryRes.value.data, { fit: false });
        }
      } catch {
        // non-fatal
      } finally {
        state.detailLoading = false;
        renderDossierSection();
      }
    } else {
      map2d.setBoundary(null);
    }
  }

  async function fetchSearchCandidates(clean) {
    const [geoRes, countryRes] = await Promise.allSettled([
      locationSearchService.search(clean, 10),
      countryService.search(clean),
    ]);

    const rawGeo = geoRes.status === 'fulfilled' ? geoRes.value?.data || [] : [];
    // Urutkan lokasi berdasarkan populasi tertinggi agar kota/wilayah utama tampil paling atas
    const geoItems = [...rawGeo].sort(
      (a, b) => (Number(b.population) || 0) - (Number(a.population) || 0)
    );
    const countryItems =
      countryRes.status === 'fulfilled' ? normalizeCountryList(countryRes.value).slice(0, 6) : [];

    return { geoItems, countryItems };
  }

  async function runSuggestions(query) {
    const clean = (query || '').trim();
    if (clean.length < 2) {
      suggestMenu.classList.add('hidden');
      return;
    }

    try {
      const { geoItems, countryItems } = await fetchSearchCandidates(clean);
      suggestMenu.innerHTML = '';
      if (geoItems.length === 0 && countryItems.length === 0) {
        const empty = document.createElement('p');
        empty.className = 'px-4 py-3 text-xs font-medium text-[var(--sci-text-secondary)]';
        empty.textContent = `Tidak ditemukan saran untuk "${clean}". Tekan Enter untuk mencari langsung.`;
        suggestMenu.appendChild(empty);
        suggestMenu.classList.remove('hidden');
        return;
      }

      countryItems.forEach((c) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className =
          'w-full text-left px-4 py-2.5 text-xs font-semibold hover:bg-[var(--sci-surface-alt)] border-b border-[var(--sci-border)] flex items-center justify-between gap-2 cursor-pointer';
        btn.innerHTML = `<span class="truncate font-bold">${c.name} (${getCountryCode(c)})</span><span class="text-[10px] font-mono px-2 py-0.5 rounded bg-[var(--sci-accent-soft)] text-[var(--sci-accent)]">NEGARA</span>`;
        btn.addEventListener('click', () => {
          suggestMenu.classList.add('hidden');
          searchInput.value = c.name;
          selectCountryByCode(getCountryCode(c), { jumpToExplore: true });
        });
        suggestMenu.appendChild(btn);
      });

      geoItems.forEach((loc) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className =
          'w-full text-left px-4 py-2.5 text-xs font-medium hover:bg-[var(--sci-surface-alt)] border-b border-[var(--sci-border)] last:border-b-0 flex items-center justify-between gap-2 cursor-pointer';
        const subPlace = [loc.admin1, loc.country].filter(Boolean).join(', ');
        const left = document.createElement('span');
        left.className = 'truncate';
        left.textContent = `${loc.name}${subPlace ? ` — ${subPlace}` : ''}`;
        const right = document.createElement('span');
        right.className = 'text-[10px] font-mono text-[var(--sci-text-muted)] shrink-0';
        right.textContent = loc.featureCode || 'LOKASI';
        btn.append(left, right);
        btn.addEventListener('click', () => {
          suggestMenu.classList.add('hidden');
          searchInput.value = loc.name;
          selectGeoLocation(loc);
        });
        suggestMenu.appendChild(btn);
      });

      suggestMenu.classList.remove('hidden');
    } catch {
      suggestMenu.classList.add('hidden');
    }
  }

  async function executeImmediateSearch(query) {
    const clean = (query || '').trim();
    if (!clean) return;
    suggestMenu.classList.add('hidden');
    state.searchBusy = true;
    searchBtn.disabled = true;
    searchBtnTxt.textContent = 'Mencari...';

    try {
      const { geoItems, countryItems } = await fetchSearchCandidates(clean);
      const qLower = clean.toLowerCase();

      // Cek apakah ada kecocokan persis pada nama negara
      const exactCountry =
        countryItems.find((c) => c.name?.toLowerCase() === qLower) ||
        state.countries.find((c) => c.name?.toLowerCase() === qLower);

      if (exactCountry) {
        await selectCountryByCode(getCountryCode(exactCountry), { jumpToExplore: true });
        return;
      }

      // Cek apakah GeoNames menemukan kota/daerah dengan skor/populasi tertinggi
      if (geoItems.length > 0) {
        const exactGeo =
          geoItems.find((g) => g.name?.toLowerCase() === qLower) || geoItems[0];
        await selectGeoLocation(exactGeo);
        return;
      }

      // Jika GeoNames kosong tapi ada countryItems parsial
      if (countryItems.length > 0) {
        await selectCountryByCode(getCountryCode(countryItems[0]), { jumpToExplore: true });
        return;
      }

      // Fallback terakhir: Nominatim OpenStreetMap geocoder agar daerah kecil/nama bahasa Indonesia tetap muncul di 2D
      const nomRes = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(clean)}`,
        { headers: { Accept: 'application/json' } }
      )
        .then((r) => (r.ok ? r.json() : []))
        .catch(() => []);

      if (Array.isArray(nomRes) && nomRes[0]) {
        const hit = nomRes[0];
        const parts = String(hit.display_name || clean).split(',').map((s) => s.trim());
        await selectGeoLocation({
          name: parts[0] || clean,
          admin1: parts[1] || '',
          country: parts[parts.length - 1] || '',
          latitude: Number(hit.lat),
          longitude: Number(hit.lon),
        });
        return;
      }

      showToast?.(`Lokasi "${clean}" tidak ditemukan.`, 'error');
    } finally {
      state.searchBusy = false;
      searchBtn.disabled = false;
      searchBtnTxt.textContent = 'Cari di Peta 2D';
    }
  }

  searchInput.addEventListener('input', () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => runSuggestions(searchInput.value), 300);
  });
  searchInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      clearTimeout(searchTimer);
      executeImmediateSearch(searchInput.value);
    }
  });
  searchBtn.addEventListener('click', () => {
    clearTimeout(searchTimer);
    executeImmediateSearch(searchInput.value);
  });

  const onDocClick = (e) => {
    if (!searchBoxWrap.contains(e.target)) {
      suggestMenu.classList.add('hidden');
    }
  };
  document.addEventListener('click', onDocClick);

  function renderDossierSection() {
    dossierHost.innerHTML = '';

    if (!state.selectedCountry && !state.selectedLocation) {
      const emptyCard = document.createElement('div');
      emptyCard.className = 'sci-card p-6 text-center flex flex-col items-center gap-2';
      emptyCard.innerHTML = `
        <h3 class="text-base font-bold text-[var(--sci-text)]">Cari Negara, Kota, atau Daerah di Atas</h3>
        <p class="text-xs sm:text-sm text-[var(--sci-text-secondary)] max-w-xl leading-relaxed">
          Lokasi akan langsung ditampilkan pada Peta 2D di atas beserta sejarah, tanggal berdiri, kepala negara/pemerintahan, bahasa resmi, tokoh/pahlawan, bangunan populer, dan indikator resmi World Bank.
        </p>
      `;
      dossierHost.appendChild(emptyCard);
      return;
    }

    const loc = state.selectedLocation;
    const country = state.selectedCountry;
    const d = state.dossier;

    // 1. Hero Summary Card
    const heroCard = document.createElement('div');
    heroCard.className = 'sci-card p-5 sm:p-6 flex flex-col md:flex-row gap-5 items-start';

    if (d?.thumbnail) {
      const imgWrap = document.createElement('div');
      imgWrap.className =
        'w-full md:w-56 h-44 md:h-48 rounded-xl overflow-hidden border border-[var(--sci-border)] bg-[var(--sci-surface-alt)] shrink-0';
      const img = document.createElement('img');
      img.src = d.thumbnail;
      img.alt = d.title || loc?.name || country?.name || 'Lokasi';
      img.referrerPolicy = 'no-referrer';
      img.className = 'w-full h-full object-cover';
      img.addEventListener('error', () => imgWrap.remove());
      imgWrap.appendChild(img);
      heroCard.appendChild(imgWrap);
    }

    const heroInfo = document.createElement('div');
    heroInfo.className = 'flex-1 min-w-0 flex flex-col gap-3';

    const titleRow = document.createElement('div');
    titleRow.className = 'flex flex-wrap items-start justify-between gap-3';

    const titleLeft = document.createElement('div');
    const locLabel = document.createElement('p');
    locLabel.className = 'text-xs font-semibold text-[var(--sci-accent)]';
    locLabel.textContent = loc
      ? [loc.admin1, loc.country || country?.name].filter(Boolean).join(' · ') || 'Lokasi Dunia'
      : `${country?.region?.name || 'Negara'} · ${getCountryCode(country)}`;

    const h2 = document.createElement('h3');
    h2.className = 'text-xl sm:text-2xl font-bold text-[var(--sci-text)] mt-0.5';
    h2.textContent = loc ? loc.name : country?.name || d?.title || '-';

    const subDesc = document.createElement('p');
    subDesc.className = 'text-xs sm:text-sm text-[var(--sci-text-secondary)] mt-0.5';
    subDesc.textContent =
      d?.description ||
      (country ? `Ibu kota: ${country.capital || '-'} · ${country.incomeLevel?.name || ''}` : '');

    titleLeft.append(locLabel, h2, subDesc);

    const actionRow = document.createElement('div');
    actionRow.className = 'flex flex-wrap items-center gap-2';

    if (country) {
      const code = getCountryCode(country);
      const cmpBtn = document.createElement('button');
      cmpBtn.type = 'button';
      cmpBtn.className = 'sci-btn text-xs';
      const already = state.compareCodes.includes(code);
      cmpBtn.textContent = already ? 'Sudah di Compare' : '+ Bandingkan Negara';
      cmpBtn.disabled = already || state.compareCodes.length >= 5;
      cmpBtn.addEventListener('click', () => {
        if (!state.compareCodes.includes(code) && state.compareCodes.length < 5) {
          state.compareCodes.push(code);
          state.compareData = null;
          showToast?.(`${country.name} ditambahkan ke daftar perbandingan`);
          renderDossierSection();
        }
      });
      actionRow.appendChild(cmpBtn);
    }

    if (d?.pageUrl) {
      const ext = document.createElement('a');
      ext.href = d.pageUrl;
      ext.target = '_blank';
      ext.rel = 'noopener noreferrer';
      ext.className = 'sci-btn text-xs';
      ext.textContent = 'Artikel Wikipedia ↗';
      actionRow.appendChild(ext);
    }

    titleRow.append(titleLeft, actionRow);
    heroInfo.appendChild(titleRow);

    if (state.dossierLoading) {
      const loadingNote = document.createElement('p');
      loadingNote.className = 'text-xs text-[var(--sci-text-muted)]';
      loadingNote.textContent =
        'Mengambil profil sejarah, pemimpin, bahasa, tokoh penting, dan landmark dari Wikipedia & Wikidata...';
      heroInfo.appendChild(loadingNote);
    } else if (d?.extract) {
      const extP = document.createElement('p');
      extP.className = 'text-xs sm:text-sm text-[var(--sci-text-secondary)] leading-relaxed';
      extP.textContent = d.extract;
      heroInfo.appendChild(extP);
    }

    // Geo coordinate & basic geographic strip
    const coordStrip = document.createElement('div');
    coordStrip.className = 'grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-1';
    const latVal = loc ? loc.latitude : country?.coordinates?.latitude;
    const lonVal = loc ? loc.longitude : country?.coordinates?.longitude;
    const stripItems = [
      [
        'Koordinat',
        latVal != null && lonVal != null
          ? `${Number(latVal).toFixed(4)}, ${Number(lonVal).toFixed(4)}`
          : 'Tidak tersedia',
      ],
      [
        'Ibu Kota / Pusat',
        country?.capital || d?.capitalFromWikidata || 'Tidak tersedia',
      ],
      [
        loc ? 'Populasi Kota/Area' : 'Kode ISO',
        loc
          ? loc.population != null
            ? formatGeoNumber(loc.population)
            : 'Tidak tersedia'
          : `${getCountryCode(country)}${country?.iso2 ? ` / ${country.iso2}` : ''}`,
      ],
      [
        loc ? 'Zona Waktu / Elevasi' : 'Klasifikasi Pendapatan',
        loc
          ? `${loc.timezone || '-'}${loc.elevation != null ? ` (${loc.elevation} m)` : ''}`
          : country?.incomeLevel?.name || 'Tidak tersedia',
      ],
    ];
    stripItems.forEach(([k, v]) => {
      const tile = document.createElement('div');
      tile.className = 'sci-subcard p-2.5';
      tile.innerHTML = `<span class="block text-[10.5px] font-medium text-[var(--sci-text-muted)]">${k}</span><span class="text-xs font-semibold text-[var(--sci-text)]">${v}</span>`;
      coordStrip.appendChild(tile);
    });
    heroInfo.appendChild(coordStrip);

    heroCard.appendChild(heroInfo);
    dossierHost.appendChild(heroCard);

    // 2. Factual Wikidata Profile (Berdiri Sejak, Presiden/Pemimpin, Bahasa, Pemerintahan)
    if (state.dossierLoading) {
      const skel = document.createElement('div');
      skel.className = 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3';
      for (let i = 0; i < 4; i += 1) {
        const b = document.createElement('div');
        b.className = 'sci-card p-5 h-32 trove-skeleton';
        skel.appendChild(b);
      }
      dossierHost.appendChild(skel);
    } else if (d) {
      const factGrid = document.createElement('div');
      factGrid.className = 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4';

      factGrid.appendChild(
        createFactCard('Pemerintahan & Pemimpin', [
          {
            label: 'Presiden / Kepala Negara',
            value:
              d.headOfState.length > 0
                ? d.headOfState.join(', ')
                : d.leaders.length > 0
                  ? d.leaders.join(', ')
                  : 'Tidak tersedia dari Wikidata',
          },
          {
            label: 'Kepala Pemerintahan / Daerah',
            value:
              d.headOfGov.length > 0
                ? d.headOfGov.join(', ')
                : 'Tidak tersedia dari Wikidata',
          },
          {
            label: 'Bentuk Pemerintahan',
            value:
              d.governmentForm.length > 0
                ? d.governmentForm.join(', ')
                : 'Tidak tersedia dari Wikidata',
          },
        ])
      );

      factGrid.appendChild(
        createFactCard('Berdiri & Identitas', [
          {
            label: 'Berdiri / Kemerdekaan Sejak',
            value: d.founded || 'Tidak tercatat di Wikidata',
          },
          {
            label: 'Pendiri / Tokoh Pembentuk',
            value:
              d.founders.length > 0 ? d.founders.join(', ') : 'Tidak tercatat di Wikidata',
          },
          {
            label: 'Mata Uang & Lagu Kebangsaan',
            value:
              [
                d.currency.length > 0 ? d.currency.join(', ') : null,
                d.anthem.length > 0 ? d.anthem.join(', ') : null,
              ]
                .filter(Boolean)
                .join(' · ') || 'Tidak tersedia dari Wikidata',
          },
        ])
      );

      factGrid.appendChild(
        createFactCard('Bahasa & Administrasi', [
          {
            label: 'Bahasa Resmi & Digunakan',
            value:
              d.languages.length > 0
                ? d.languages.join(', ')
                : 'Tidak tersedia dari Wikidata',
          },
          {
            label: 'Negara Induk',
            value: country?.name || d.countryFromWikidata || loc?.country || '-',
          },
          {
            label: 'Entitas Wikidata',
            value: d.qid ? `${d.qid} (${d.lang.toUpperCase()})` : 'Tidak tersedia',
          },
        ])
      );

      dossierHost.appendChild(factGrid);

      // 3. Sejarah Section
      const histCard = document.createElement('div');
      histCard.className = 'sci-card p-5 sm:p-6 flex flex-col gap-3';
      const histHead = document.createElement('div');
      histHead.className = 'flex items-center justify-between gap-2 flex-wrap';
      const hh4 = document.createElement('h4');
      hh4.className = 'text-base sm:text-lg font-bold text-[var(--sci-text)]';
      hh4.textContent = `Sejarah ${d.title}`;
      const hLink = document.createElement('a');
      hLink.href = d.pageUrl;
      hLink.target = '_blank';
      hLink.rel = 'noopener noreferrer';
      hLink.className = 'text-xs font-semibold text-[var(--sci-accent)] hover:underline';
      hLink.textContent = 'Baca sejarah lengkap ↗';
      histHead.append(hh4, hLink);

      const histBody = document.createElement('div');
      histBody.className =
        'text-xs sm:text-sm text-[var(--sci-text-secondary)] leading-relaxed whitespace-pre-line';
      histBody.textContent =
        d.historyExcerpt ||
        d.extract ||
        'Ringkasan sejarah tidak tersedia secara terpisah di artikel Wikipedia ini.';

      histCard.append(histHead, histBody);
      dossierHost.appendChild(histCard);

      // 4. Pahlawan & Tokoh Penting
      const heroSection = document.createElement('div');
      heroSection.className = 'sci-card p-5 sm:p-6 flex flex-col gap-3.5';
      const heroTitle = document.createElement('h4');
      heroTitle.className = 'text-base sm:text-lg font-bold text-[var(--sci-text)]';
      heroTitle.textContent = `Pahlawan & Tokoh Penting Terkait ${d.title}`;
      heroSection.appendChild(heroTitle);

      if (d.heroes.length > 0) {
        const hGrid = document.createElement('div');
        hGrid.className = 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3';
        d.heroes.forEach((h) => hGrid.appendChild(createArticleGridCard(h)));
        heroSection.appendChild(hGrid);
      } else {
        const emptyH = document.createElement('p');
        emptyH.className = 'text-xs text-[var(--sci-text-muted)]';
        emptyH.textContent =
          'Tidak ditemukan artikel pahlawan/tokoh spesifik dari pencarian Wikipedia untuk lokasi ini.';
        heroSection.appendChild(emptyH);
      }
      dossierHost.appendChild(heroSection);

      // 5. Bangunan Populer & Landmark Terkenal
      const lmSection = document.createElement('div');
      lmSection.className = 'sci-card p-5 sm:p-6 flex flex-col gap-3.5';
      const lmTitle = document.createElement('h4');
      lmTitle.className = 'text-base sm:text-lg font-bold text-[var(--sci-text)]';
      lmTitle.textContent = `Bangunan Populer & Landmark di ${d.title}`;
      lmSection.appendChild(lmTitle);

      if (d.landmarks.length > 0) {
        const lGrid = document.createElement('div');
        lGrid.className = 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3';
        d.landmarks.forEach((l) => lGrid.appendChild(createArticleGridCard(l)));
        lmSection.appendChild(lGrid);
      } else {
        const emptyL = document.createElement('p');
        emptyL.className = 'text-xs text-[var(--sci-text-muted)]';
        emptyL.textContent =
          'Tidak ditemukan artikel bangunan populer spesifik untuk pencarian lokasi ini.';
        lmSection.appendChild(emptyL);
      }

      if (d.gallery.length > 0) {
        const galTitle = document.createElement('p');
        galTitle.className = 'text-xs font-semibold text-[var(--sci-text-muted)] pt-2';
        galTitle.textContent = `Galeri Foto Wikimedia Commons (${d.title})`;
        const galGrid = document.createElement('div');
        galGrid.className = 'grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5';
        d.gallery.forEach((g) => {
          const fig = document.createElement('a');
          fig.href = g.descriptionUrl || g.url;
          fig.target = '_blank';
          fig.rel = 'noopener noreferrer';
          fig.className =
            'rounded-xl overflow-hidden border border-[var(--sci-border)] bg-[var(--sci-surface-alt)] aspect-[4/3] block group';
          const im = document.createElement('img');
          im.src = g.thumbnail || g.url;
          im.alt = g.title || d.title;
          im.loading = 'lazy';
          im.referrerPolicy = 'no-referrer';
          im.className =
            'w-full h-full object-cover group-hover:scale-105 transition-transform duration-200';
          im.addEventListener('error', () => fig.remove());
          fig.appendChild(im);
          galGrid.appendChild(fig);
        });
        lmSection.append(galTitle, galGrid);
      }
      dossierHost.appendChild(lmSection);
    }

    // 6. Indikator Ekonomi & Demografi World Bank (jika negara cocok)
    if (country) {
      const wbCard = document.createElement('div');
      wbCard.className = 'sci-card p-5 sm:p-6 flex flex-col gap-3.5';
      const wbHead = document.createElement('div');
      wbHead.className = 'flex items-center justify-between gap-2 flex-wrap';
      wbHead.innerHTML = `<h4 class="text-base sm:text-lg font-bold text-[var(--sci-text)]">Indikator Resmi World Bank — ${country.name}</h4><span class="text-xs text-[var(--sci-text-muted)]">Data resmi terbaru</span>`;
      wbCard.appendChild(wbHead);

      if (state.detailLoading) {
        const p = document.createElement('p');
        p.className = 'text-xs text-[var(--sci-text-secondary)]';
        p.textContent = 'Memuat indikator World Bank & batas wilayah Natural Earth...';
        wbCard.appendChild(p);
      } else if (state.selectedIndicators) {
        const ind = state.selectedIndicators;
        const indGrid = document.createElement('div');
        indGrid.className = 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3';
        indGrid.append(
          createIndicatorTile('Populasi', ind.population, (v) => formatGeoNumber(v)),
          createIndicatorTile('GDP (Nominal USD)', ind.gdp, (v) => `$${formatGeoNumber(v)}`),
          createIndicatorTile(
            'GDP per Kapita',
            ind.gdpPerCapita,
            (v) => `$${formatGeoNumber(v, { decimals: 0 })}`
          ),
          createIndicatorTile(
            'Harapan Hidup',
            ind.lifeExpectancy,
            (v) => `${formatGeoNumber(v, { decimals: 1 })} tahun`
          ),
          createIndicatorTile('Luas Wilayah', ind.landArea, (v) => `${formatGeoNumber(v)} km²`),
          createIndicatorTile(
            'Populasi Perkotaan',
            ind.urbanPopulation,
            (v) => `${formatGeoNumber(v, { decimals: 1 })}%`
          )
        );
        wbCard.appendChild(indGrid);
      }
      dossierHost.appendChild(wbCard);
    }
  }

  function renderExploreTab() {
    const wrap = document.createElement('div');
    wrap.className = 'flex flex-col gap-4';

    const toolbar = document.createElement('div');
    toolbar.className = 'flex flex-wrap items-center justify-between gap-2';

    const quickChips = document.createElement('div');
    quickChips.className = 'flex flex-wrap items-center gap-2';
    [
      { kind: 'country', code: 'IDN', label: 'Indonesia' },
      { kind: 'search', query: 'Jakarta', label: 'Jakarta' },
      { kind: 'country', code: 'JPN', label: 'Jepang' },
      { kind: 'search', query: 'Tokyo', label: 'Tokyo' },
      { kind: 'country', code: 'EGY', label: 'Mesir' },
      { kind: 'search', query: 'Paris', label: 'Paris' },
      { kind: 'country', code: 'BRA', label: 'Brasil' },
    ].forEach((item) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'sci-chip';
      btn.textContent = item.label;
      btn.addEventListener('click', () => {
        searchInput.value = item.label;
        if (item.kind === 'country') {
          selectCountryByCode(item.code);
        } else {
          executeImmediateSearch(item.query);
        }
      });
      quickChips.appendChild(btn);
    });

    const resetBtn = document.createElement('button');
    resetBtn.type = 'button';
    resetBtn.className = 'sci-btn text-xs';
    resetBtn.textContent = 'Reset Pandangan Peta';
    resetBtn.addEventListener('click', () => map2d.resetView());

    toolbar.append(quickChips, resetBtn);

    renderDossierSection();
    wrap.append(toolbar, map2d.element, dossierHost);
    return wrap;
  }

  function renderCountriesTab() {
    const wrap = document.createElement('div');
    wrap.className = 'flex flex-col gap-4';

    if (state.countriesLoading) {
      const box = document.createElement('div');
      box.className =
        'sci-card p-8 text-center text-sm font-medium text-[var(--sci-text-secondary)]';
      box.textContent = 'Memuat daftar negara dunia...';
      wrap.appendChild(box);
      return wrap;
    }

    if (state.countriesError) {
      const box = document.createElement('div');
      box.className = 'sci-card p-6 text-center text-sm font-semibold text-rose-600';
      box.textContent = state.countriesError;
      wrap.appendChild(box);
      return wrap;
    }

    const filterCard = document.createElement('div');
    filterCard.className = 'sci-card p-4 flex flex-wrap items-center gap-3';

    const filterInput = document.createElement('input');
    filterInput.type = 'search';
    filterInput.placeholder = 'Filter nama, ibu kota, atau kode ISO negara...';
    filterInput.value = state.countryQuery;
    filterInput.className = 'sci-input flex-1 min-w-[200px]';
    filterInput.addEventListener('input', () => {
      state.countryQuery = filterInput.value;
      state.countryPage = 1;
      renderGrid();
    });

    const uniqueRegions = Array.from(
      new Map(
        state.countries
          .filter((c) => c.region?.id && c.region?.name)
          .map((c) => [c.region.id, c.region.name])
      ).entries()
    );

    const uniqueIncomes = Array.from(
      new Map(
        state.countries
          .filter((c) => c.incomeLevel?.id && c.incomeLevel?.name)
          .map((c) => [c.incomeLevel.id, c.incomeLevel.name])
      ).entries()
    );

    const regionDrop = createDropdown({
      ariaLabel: 'Filter wilayah geografis',
      className: 'w-full sm:w-56',
      value: state.regionFilter,
      options: [
        { value: 'all', label: 'Semua Region' },
        ...uniqueRegions.map(([id, name]) => ({ value: id, label: name })),
      ],
      onChange: (v) => {
        state.regionFilter = v;
        state.countryPage = 1;
        renderGrid();
      },
    });

    const incomeDrop = createDropdown({
      ariaLabel: 'Filter tingkat pendapatan',
      className: 'w-full sm:w-56',
      value: state.incomeFilter,
      options: [
        { value: 'all', label: 'Semua Income Level' },
        ...uniqueIncomes.map(([id, name]) => ({ value: id, label: name })),
      ],
      onChange: (v) => {
        state.incomeFilter = v;
        state.countryPage = 1;
        renderGrid();
      },
    });

    filterCard.append(filterInput, regionDrop, incomeDrop);

    const gridHost = document.createElement('div');
    gridHost.className = 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5';

    const pagerHost = document.createElement('div');
    pagerHost.className = 'flex items-center justify-between gap-2';

    function renderGrid() {
      const q = state.countryQuery.trim().toLowerCase();
      const filtered = state.countries.filter((c) => {
        if (state.regionFilter !== 'all' && c.region?.id !== state.regionFilter) return false;
        if (state.incomeFilter !== 'all' && c.incomeLevel?.id !== state.incomeFilter) return false;
        if (q) {
          const match =
            c.name?.toLowerCase().includes(q) ||
            getCountryCode(c).toLowerCase().includes(q) ||
            c.capital?.toLowerCase().includes(q);
          if (!match) return false;
        }
        return true;
      });

      gridHost.innerHTML = '';
      pagerHost.innerHTML = '';

      if (filtered.length === 0) {
        const empty = document.createElement('p');
        empty.className =
          'col-span-full text-center text-xs sm:text-sm font-medium text-[var(--sci-text-secondary)] py-8';
        empty.textContent = 'Tidak ada negara yang cocok dengan kriteria filter.';
        gridHost.appendChild(empty);
        return;
      }

      const totalPages = Math.max(1, Math.ceil(filtered.length / COUNTRIES_PER_PAGE));
      if (state.countryPage > totalPages) state.countryPage = totalPages;
      const start = (state.countryPage - 1) * COUNTRIES_PER_PAGE;
      const slice = filtered.slice(start, start + COUNTRIES_PER_PAGE);

      slice.forEach((c) => {
        const code = getCountryCode(c);
        const card = document.createElement('div');
        card.className = 'sci-card p-4 flex flex-col justify-between gap-3';
        const top = document.createElement('div');
        top.innerHTML = `
          <div class="flex items-center justify-between gap-2">
            <span class="text-xs font-mono font-bold px-2 py-0.5 rounded bg-[var(--sci-accent-soft)] text-[var(--sci-accent)]">${code}</span>
            <span class="text-[11px] font-medium text-[var(--sci-text-muted)]">${c.region?.name || '-'}</span>
          </div>
          <h4 class="text-sm sm:text-base font-bold text-[var(--sci-text)] mt-2">${c.name}</h4>
          <p class="text-xs text-[var(--sci-text-secondary)] mt-0.5">Ibu kota: ${c.capital || 'Tidak tersedia'}</p>
        `;

        const btns = document.createElement('div');
        btns.className = 'flex items-center gap-2 pt-1';

        const inspectBtn = document.createElement('button');
        inspectBtn.type = 'button';
        inspectBtn.className = 'sci-btn sci-btn-primary text-xs flex-1';
        inspectBtn.textContent = 'Lihat di Peta 2D';
        inspectBtn.addEventListener('click', () =>
          selectCountryByCode(code, { jumpToExplore: true })
        );

        const cmpBtn = document.createElement('button');
        cmpBtn.type = 'button';
        cmpBtn.className = 'sci-btn text-xs';
        cmpBtn.textContent = state.compareCodes.includes(code) ? '✓' : '+Compare';
        cmpBtn.disabled = state.compareCodes.includes(code) || state.compareCodes.length >= 5;
        cmpBtn.addEventListener('click', () => {
          if (!state.compareCodes.includes(code) && state.compareCodes.length < 5) {
            state.compareCodes.push(code);
            state.compareData = null;
            cmpBtn.textContent = '✓';
            cmpBtn.disabled = true;
            showToast?.(`${c.name} ditambahkan ke Compare`);
          }
        });

        btns.append(inspectBtn, cmpBtn);
        card.append(top, btns);
        gridHost.appendChild(card);
      });

      const info = document.createElement('span');
      info.className = 'text-xs font-mono text-[var(--sci-text-secondary)]';
      info.textContent = `Menampilkan ${filtered.length} negara · Halaman ${state.countryPage} / ${totalPages}`;

      const navBtns = document.createElement('div');
      navBtns.className = 'flex items-center gap-2';
      const pBtn = document.createElement('button');
      pBtn.type = 'button';
      pBtn.className = 'sci-btn text-xs';
      pBtn.textContent = 'Prev';
      pBtn.disabled = state.countryPage <= 1;
      pBtn.addEventListener('click', () => {
        state.countryPage -= 1;
        renderGrid();
      });

      const nBtn = document.createElement('button');
      nBtn.type = 'button';
      nBtn.className = 'sci-btn text-xs';
      nBtn.textContent = 'Next';
      nBtn.disabled = state.countryPage >= totalPages;
      nBtn.addEventListener('click', () => {
        state.countryPage += 1;
        renderGrid();
      });

      navBtns.append(pBtn, nBtn);
      pagerHost.append(info, navBtns);
    }

    renderGrid();
    wrap.append(filterCard, gridHost, pagerHost);
    return wrap;
  }

  async function loadCompare() {
    if (state.compareCodes.length === 0) {
      state.compareData = [];
      renderMain();
      return;
    }
    state.compareLoading = true;
    state.compareError = null;
    renderMain();
    try {
      const res = await countryService.compare(state.compareCodes);
      state.compareData = Array.isArray(res?.data) ? res.data : [];
    } catch (err) {
      state.compareError =
        err instanceof Error ? err.message : 'Gagal memuat perbandingan negara.';
    } finally {
      state.compareLoading = false;
      renderMain();
    }
  }

  function renderCompareTab() {
    const wrap = document.createElement('div');
    wrap.className = 'flex flex-col gap-4';

    const pickerCard = document.createElement('div');
    pickerCard.className = 'sci-card p-4 sm:p-5 flex flex-col gap-3';

    const head = document.createElement('div');
    head.className = 'flex flex-wrap items-center justify-between gap-2';
    head.innerHTML =
      '<h3 class="text-base font-bold text-[var(--sci-text)]">Perbandingan Negara (Maksimal 5)</h3>';

    const addWrap = document.createElement('div');
    addWrap.className = 'flex items-center gap-2 flex-wrap';

    if (state.countries.length > 0) {
      const drop = createDropdown({
        ariaLabel: 'Tambah negara ke perbandingan',
        placeholder: '+ Pilih negara...',
        className: 'w-56',
        value: '',
        alwaysEmitOnSelect: true,
        options: state.countries.map((c) => ({
          value: getCountryCode(c),
          label: `${c.name} (${getCountryCode(c)})`,
        })),
        onChange: (code) => {
          if (!code) return;
          if (state.compareCodes.includes(code)) return;
          if (state.compareCodes.length >= 5) {
            showToast?.('Maksimal 5 negara dapat dibandingkan sekaligus');
            return;
          }
          state.compareCodes.push(code);
          loadCompare();
        },
      });
      addWrap.appendChild(drop);
    }
    head.appendChild(addWrap);

    const chipRow = document.createElement('div');
    chipRow.className = 'flex flex-wrap items-center gap-2';
    state.compareCodes.forEach((code) => {
      const chip = document.createElement('span');
      chip.className = 'sci-chip sci-chip-active';
      chip.textContent = code;
      const xBtn = document.createElement('button');
      xBtn.type = 'button';
      xBtn.className = 'cursor-pointer hover:opacity-75 ml-1 font-bold';
      xBtn.setAttribute('aria-label', `Hapus ${code}`);
      xBtn.textContent = '×';
      xBtn.addEventListener('click', () => {
        state.compareCodes = state.compareCodes.filter((c) => c !== code);
        loadCompare();
      });
      chip.appendChild(xBtn);
      chipRow.appendChild(chip);
    });

    pickerCard.append(head, chipRow);
    wrap.appendChild(pickerCard);

    if (state.compareLoading) {
      const l = document.createElement('div');
      l.className = 'sci-card p-8 text-center text-sm font-medium text-[var(--sci-text-secondary)]';
      l.textContent = 'Mengambil indikator perbandingan World Bank...';
      wrap.appendChild(l);
      return wrap;
    }

    if (state.compareError) {
      const e = document.createElement('div');
      e.className = 'sci-card p-6 text-center text-sm font-semibold text-rose-600';
      e.textContent = state.compareError;
      wrap.appendChild(e);
      return wrap;
    }

    const rows = state.compareData || [];
    if (rows.length === 0) {
      const emp = document.createElement('div');
      emp.className =
        'sci-card p-6 text-center text-xs sm:text-sm font-medium text-[var(--sci-text-secondary)]';
      emp.textContent = 'Pilih minimal 1 negara di atas untuk menampilkan tabel perbandingan.';
      wrap.appendChild(emp);
      return wrap;
    }

    const tableCard = document.createElement('div');
    tableCard.className = 'sci-card overflow-x-auto';

    const table = document.createElement('table');
    table.className = 'w-full text-left border-collapse text-xs sm:text-sm';

    const thead = document.createElement('thead');
    const trHead = document.createElement('tr');
    trHead.className = 'border-b border-[var(--sci-border)] bg-[var(--sci-surface-alt)]';
    const th0 = document.createElement('th');
    th0.className = 'p-3.5 font-bold';
    th0.textContent = 'Indikator';
    trHead.appendChild(th0);
    rows.forEach((item) => {
      const th = document.createElement('th');
      th.className = 'p-3.5 font-bold whitespace-nowrap';
      th.textContent = `${item.country?.name || '-'} (${item.country?.id || ''})`;
      trHead.appendChild(th);
    });
    thead.appendChild(trHead);

    const tbody = document.createElement('tbody');
    const metrics = [
      { key: 'population', label: 'Populasi', fmt: (v) => formatGeoNumber(v) },
      { key: 'gdp', label: 'GDP Nominal (USD)', fmt: (v) => `$${formatGeoNumber(v)}` },
      {
        key: 'gdpPerCapita',
        label: 'GDP per Kapita (USD)',
        fmt: (v) => `$${formatGeoNumber(v, { decimals: 0 })}`,
      },
      {
        key: 'lifeExpectancy',
        label: 'Harapan Hidup (Tahun)',
        fmt: (v) => formatGeoNumber(v, { decimals: 1 }),
      },
      { key: 'landArea', label: 'Luas Daratan (km²)', fmt: (v) => formatGeoNumber(v) },
      {
        key: 'urbanPopulation',
        label: 'Populasi Urban (%)',
        fmt: (v) => `${formatGeoNumber(v, { decimals: 1 })}%`,
      },
    ];

    metrics.forEach((m) => {
      const tr = document.createElement('tr');
      tr.className = 'border-b border-[var(--sci-border)] last:border-b-0';
      const tdLabel = document.createElement('td');
      tdLabel.className = 'p-3.5 font-semibold text-[var(--sci-text)]';
      tdLabel.textContent = m.label;
      tr.appendChild(tdLabel);

      rows.forEach((item) => {
        const ind = item.indicators?.[m.key];
        const td = document.createElement('td');
        td.className = 'p-3.5 font-mono text-xs tabular-nums';
        const valText =
          ind && ind.value !== null && ind.value !== undefined
            ? m.fmt(ind.value)
            : 'Data unavailable';
        const yrText = ind?.year ? ` (${ind.year})` : '';
        td.textContent = `${valText}${yrText}`;
        tr.appendChild(td);
      });
      tbody.appendChild(tr);
    });

    table.append(thead, tbody);
    tableCard.appendChild(table);
    wrap.appendChild(tableCard);
    return wrap;
  }

  async function loadSources() {
    state.sourcesLoading = true;
    state.sourcesError = null;
    renderMain();
    try {
      const res = await sourceService.list();
      state.sourcesData = res?.data || res;
    } catch (err) {
      state.sourcesError =
        err instanceof Error ? err.message : 'Gagal memuat informasi sumber data.';
    } finally {
      state.sourcesLoading = false;
      renderMain();
    }
  }

  function renderAboutTab() {
    const wrap = document.createElement('div');
    wrap.className = 'sci-card p-5 sm:p-6 flex flex-col gap-4';

    const h3 = document.createElement('h3');
    h3.className = 'text-lg font-bold text-[var(--sci-text)]';
    h3.textContent = 'Tentang Data, Sumber Resmi & Lisensi';
    wrap.appendChild(h3);

    if (state.sourcesLoading) {
      const p = document.createElement('p');
      p.className = 'text-xs font-medium text-[var(--sci-text-secondary)]';
      p.textContent = 'Mengambil metadata sumber dari /api/sources...';
      wrap.appendChild(p);
      return wrap;
    }

    if (state.sourcesError) {
      const p = document.createElement('p');
      p.className = 'text-xs font-semibold text-rose-600';
      p.textContent = state.sourcesError;
      wrap.appendChild(p);
      return wrap;
    }

    const list = Array.isArray(state.sourcesData)
      ? state.sourcesData
      : state.sourcesData?.sources || [];

    if (list.length > 0) {
      const grid = document.createElement('div');
      grid.className = 'grid grid-cols-1 md:grid-cols-2 gap-3';
      list.forEach((src) => {
        const card = document.createElement('div');
        card.className = 'sci-subcard p-4 flex flex-col gap-1';
        const name = document.createElement('h4');
        name.className = 'text-sm font-bold text-[var(--sci-text)]';
        name.textContent = src.name || src.id || 'Sumber Resmi';
        const desc = document.createElement('p');
        desc.className = 'text-xs text-[var(--sci-text-secondary)]';
        desc.textContent = src.description || src.attribution || '';
        const lic = document.createElement('p');
        lic.className = 'text-[11px] font-mono text-[var(--sci-text-muted)]';
        lic.textContent = `Lisensi: ${src.license || 'Open Data'}`;
        card.append(name, desc, lic);
        grid.appendChild(card);
      });
      wrap.appendChild(grid);
    }

    const note = document.createElement('p');
    note.className = 'text-xs text-[var(--sci-text-secondary)] leading-relaxed';
    note.textContent =
      'World Geography menggabungkan World Bank Open Data, GeoNames, Natural Earth, OpenStreetMap, Wikipedia, Wikidata, dan Wikimedia Commons secara real-time tanpa data rekaan. Kolom yang tidak memiliki catatan di sumber ditampilkan jujur sebagai tidak tersedia.';
    wrap.appendChild(note);
    return wrap;
  }

  function renderMain() {
    mainHost.innerHTML = '';
    if (state.tab === 'explore') {
      mainHost.appendChild(renderExploreTab());
      setTimeout(() => map2d.invalidateSize(), 60);
    } else if (state.tab === 'countries') {
      mainHost.appendChild(renderCountriesTab());
    } else if (state.tab === 'compare') {
      mainHost.appendChild(renderCompareTab());
    } else if (state.tab === 'about') {
      mainHost.appendChild(renderAboutTab());
    }
  }

  async function initLoad() {
    state.countriesLoading = true;
    renderMain();
    try {
      const [cRes, rRes] = await Promise.all([
        countryService.list({ page: 1, perPage: 250 }, initController.signal),
        geographyService.regions(initController.signal).catch(() => null),
      ]);
      state.countries = normalizeCountryList(cRes);
      state.regions = rRes?.data || [];
      syncVisualMarkers();
      // Default focus ke Indonesia agar langsung menampilkan Peta 2D + profil lengkap
      if (!state.selectedCountry && !state.selectedLocation) {
        selectCountryByCode('IDN');
      }
    } catch (err) {
      if (err instanceof Error && err.name !== 'AbortError') {
        state.countriesError = err.message;
      }
    } finally {
      state.countriesLoading = false;
      if (state.tab !== 'explore') {
        renderMain();
      }
    }
  }

  syncTabs();
  root.append(topPanel, mainHost);
  initLoad();

  const cleanup = () => {
    clearTimeout(searchTimer);
    initController.abort();
    detailController?.abort();
    dossierController?.abort();
    document.removeEventListener('click', onDocClick);
    map2d.destroy();
    window.removeEventListener('trove:route-change', cleanup);
  };
  window.addEventListener('trove:route-change', cleanup);

  return root;
}
