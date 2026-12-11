import { createIcon } from '../icons.js';
import { createDropdown } from '../dropdown.js';
import { solarApi } from './api.js';
import { createSolarSystem2D } from './scene2d.js';
import { renderSolarLab } from './lab.js';

function todayIsoDate() {
  return new Date().toISOString().slice(0, 10);
}

function addDays(isoDate, delta) {
  const d = new Date(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return todayIsoDate();
  d.setUTCDate(d.getUTCDate() + delta);
  return d.toISOString().slice(0, 10);
}

export function renderSolarSystemTool() {
  const root = document.createElement('div');
  root.className = 'flex flex-col gap-5 trove-fade-in';

  const state = {
    bodies: [],
    positions: [],
    visualsBySlug: new Map(),
    accuracyNote: '',
    date: todayIsoDate(),
    playing: false,
    speedDays: 7,
    selectedSlug: 'earth',
    bodyDetail: null,
    ephemerisText: '',
    ephemerisLoading: false,
    smallBodyQuery: '',
    smallBodyResults: null,
    smallBodyDetail: null,
    smallBodyLoading: false,
    smallBodyError: null,
  };

  let initController = new AbortController();
  let posController = null;
  let playTimer = null;

  // 1. Search Bar & Quick Planet Strip
  const topCard = document.createElement('div');
  topCard.className = 'sci-card p-4 sm:p-5 flex flex-col gap-3.5';

  const searchForm = document.createElement('form');
  searchForm.className = 'flex flex-col sm:flex-row gap-2.5';

  const searchInput = document.createElement('input');
  searchInput.type = 'search';
  searchInput.placeholder =
    'Cari planet (Mars, Saturnus, Jupiter) atau asteroid/komet NASA SBDB (Ceres, Bennu, Apophis, Halley)...';
  searchInput.className = 'sci-input flex-1';

  const searchBtn = document.createElement('button');
  searchBtn.type = 'submit';
  searchBtn.className = 'sci-btn sci-btn-primary text-xs sm:text-sm';
  searchBtn.appendChild(createIcon('search', 16));
  const sBtnTxt = document.createElement('span');
  sBtnTxt.textContent = 'Cari Benda Langit';
  searchBtn.appendChild(sBtnTxt);

  const phaBtn = document.createElement('button');
  phaBtn.type = 'button';
  phaBtn.className = 'sci-btn text-xs';
  phaBtn.textContent = 'Katalog Asteroid PHA (SBDB)';
  phaBtn.addEventListener('click', () => loadSmallBodiesCatalog('pha'));

  searchForm.append(searchInput, searchBtn, phaBtn);

  const planetBar = document.createElement('div');
  planetBar.className = 'flex flex-wrap items-center gap-2';

  topCard.append(searchForm, planetBar);

  // 2. Stage 2D, Photo Gallery Strip, Time Bar, Inspector & Lab
  const stageHost = document.createElement('div');
  const galleryCardsHost = document.createElement('div');

  const timeBar = document.createElement('div');
  timeBar.className = 'sci-card p-4 flex flex-wrap items-center justify-between gap-3';

  const inspectorHost = document.createElement('div');
  const smallBodyHost = document.createElement('div');
  const labHost = document.createElement('div');
  const tableHost = document.createElement('div');

  let scene2d = null;
  let labInstance = null;

  // Time Controls
  const dateIn = document.createElement('input');
  dateIn.type = 'date';
  dateIn.value = state.date;
  dateIn.className = 'sci-input !w-auto !min-h-[38px] !py-1 font-mono text-xs font-semibold';
  dateIn.addEventListener('change', () => {
    if (dateIn.value) {
      state.date = dateIn.value;
      loadPositions(state.date);
    }
  });

  const prevDayBtn = document.createElement('button');
  prevDayBtn.type = 'button';
  prevDayBtn.className = 'sci-btn !min-h-[38px] text-xs';
  prevDayBtn.textContent = '← -7 Hari';
  prevDayBtn.addEventListener('click', () => {
    state.date = addDays(state.date, -7);
    dateIn.value = state.date;
    loadPositions(state.date);
  });

  const nextDayBtn = document.createElement('button');
  nextDayBtn.type = 'button';
  nextDayBtn.className = 'sci-btn !min-h-[38px] text-xs';
  nextDayBtn.textContent = '+7 Hari →';
  nextDayBtn.addEventListener('click', () => {
    state.date = addDays(state.date, 7);
    dateIn.value = state.date;
    loadPositions(state.date);
  });

  const playBtn = document.createElement('button');
  playBtn.type = 'button';
  playBtn.className = 'sci-btn sci-btn-primary !min-h-[38px] text-xs';
  playBtn.textContent = '▶ Jalankan Orbit';
  playBtn.addEventListener('click', () => {
    state.playing = !state.playing;
    syncPlayState();
  });

  const speedDrop = createDropdown({
    ariaLabel: 'Kecepatan langkah simulasi',
    className: 'w-36',
    value: String(state.speedDays),
    options: [
      { value: '1', label: '1 hari/detik' },
      { value: '7', label: '7 hari/detik' },
      { value: '30', label: '30 hari/detik' },
    ],
    onChange: (v) => {
      state.speedDays = Number(v) || 7;
    },
  });

  const todayBtn = document.createElement('button');
  todayBtn.type = 'button';
  todayBtn.className = 'sci-btn !min-h-[38px] text-xs';
  todayBtn.textContent = 'Hari Ini';
  todayBtn.addEventListener('click', () => {
    state.playing = false;
    syncPlayState();
    state.date = todayIsoDate();
    dateIn.value = state.date;
    loadPositions(state.date);
  });

  const timeLeft = document.createElement('div');
  timeLeft.className = 'flex flex-wrap items-center gap-2';
  timeLeft.append(prevDayBtn, dateIn, nextDayBtn, todayBtn);

  const timeRight = document.createElement('div');
  timeRight.className = 'flex flex-wrap items-center gap-2';
  timeRight.append(playBtn, speedDrop);

  timeBar.append(timeLeft, timeRight);

  function syncPlayState() {
    clearInterval(playTimer);
    playBtn.textContent = state.playing ? '❚❚ Jeda' : '▶ Jalankan Orbit';
    if (state.playing) {
      playTimer = setInterval(() => {
        state.date = addDays(state.date, state.speedDays);
        dateIn.value = state.date;
        loadPositions(state.date);
      }, 1500);
    }
  }

  function renderPlanetButtons() {
    planetBar.innerHTML = '';
    state.bodies.forEach((b) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      const active = state.selectedSlug === b.slug;
      btn.className = `sci-chip ${active ? 'sci-chip-active' : ''}`;
      btn.textContent = b.name;
      btn.addEventListener('click', () => selectPlanet(b.slug));
      planetBar.appendChild(btn);
    });
  }

  function renderPlanetPhotoStrip() {
    galleryCardsHost.innerHTML = '';
    if (state.bodies.length === 0) return;

    const section = document.createElement('div');
    section.className = 'sci-card p-4 sm:p-5 flex flex-col gap-3';

    const hdr = document.createElement('div');
    hdr.className = 'flex flex-wrap items-center justify-between gap-2';
    hdr.innerHTML = `
      <div>
        <h3 class="text-sm sm:text-base font-bold text-[var(--sci-text)]">Galeri Planet 2D &amp; Foto Misi NASA</h3>
        <p class="text-xs text-[var(--sci-text-muted)]">Klik kartu planet untuk fokus pada peta orbit 2D dan melihat info lengkap.</p>
      </div>
    `;
    section.appendChild(hdr);

    const grid = document.createElement('div');
    grid.className = 'grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2.5';

    state.bodies.forEach((b) => {
      const vis = state.visualsBySlug.get(b.slug);
      const pos = state.positions.find((p) => p.slug === b.slug);
      const active = state.selectedSlug === b.slug;

      const card = document.createElement('button');
      card.type = 'button';
      card.className = `rounded-xl overflow-hidden border text-left transition-all cursor-pointer flex flex-col ${
        active
          ? 'border-[var(--sci-accent)] ring-2 ring-[var(--sci-accent-soft)] bg-[var(--sci-surface)]'
          : 'border-[var(--sci-border)] bg-[var(--sci-surface-alt)] hover:border-[var(--sci-border-strong)]'
      }`;

      const mediaBox = document.createElement('div');
      mediaBox.className =
        'w-full h-24 bg-[#070b14] relative flex items-center justify-center overflow-hidden';

      if (vis?.thumbnail) {
        const img = document.createElement('img');
        img.src = vis.thumbnail;
        img.alt = `${b.name} photograph`;
        img.loading = 'lazy';
        img.referrerPolicy = 'no-referrer';
        img.className = 'w-full h-full object-cover';
        img.addEventListener('error', () => {
          mediaBox.innerHTML = `<span class="w-10 h-10 rounded-full" style="background:${b.color || '#38bdf8'}"></span>`;
        });
        mediaBox.appendChild(img);
      } else {
        mediaBox.innerHTML = `<span class="w-10 h-10 rounded-full" style="background:${b.color || '#38bdf8'};box-shadow:0 0 18px ${b.color || '#38bdf8'}66"></span>`;
      }

      const info = document.createElement('div');
      info.className = 'p-2.5 flex flex-col gap-0.5';
      const nm = document.createElement('span');
      nm.className = 'text-xs font-bold text-[var(--sci-text)] truncate';
      nm.textContent = vis?.nameId ? `${b.name}` : b.name;
      const au = document.createElement('span');
      au.className = 'text-[10.5px] font-mono text-[var(--sci-text-muted)]';
      au.textContent = pos ? `${Number(pos.distanceAu).toFixed(2)} AU` : `${b.moons ?? 0} bulan`;
      info.append(nm, au);

      card.append(mediaBox, info);
      card.addEventListener('click', () => selectPlanet(b.slug));
      grid.appendChild(card);
    });

    section.appendChild(grid);
    galleryCardsHost.appendChild(section);
  }

  async function selectPlanet(slug) {
    state.selectedSlug = slug;
    renderPlanetButtons();
    renderPlanetPhotoStrip();
    scene2d?.focusSlug(slug);
    renderInspector();

    const body = state.bodies.find((b) => b.slug === slug);
    try {
      const [detRes, visRes] = await Promise.allSettled([
        solarApi.bodyDetail(slug),
        state.visualsBySlug.has(slug)
          ? Promise.resolve(state.visualsBySlug.get(slug))
          : solarApi.planetVisualProfile(slug),
      ]);

      if (detRes.status === 'fulfilled') {
        state.bodyDetail = detRes.value?.data || body;
      }
      if (visRes.status === 'fulfilled' && visRes.value) {
        state.visualsBySlug.set(slug, visRes.value);
        renderPlanetPhotoStrip();
      }
      renderInspector();

      if (body?.horizonsId) {
        state.ephemerisLoading = true;
        state.ephemerisText = '';
        renderInspector();
        const eph = await solarApi.ephemeris(
          body.horizonsId,
          state.date,
          addDays(state.date, 1)
        );
        state.ephemerisText = eph?.data?.result || eph?.result || '';
      }
    } catch {
      state.ephemerisText = '';
    } finally {
      state.ephemerisLoading = false;
      renderInspector();
    }
  }

  function renderInspector() {
    inspectorHost.innerHTML = '';
    const body = state.bodyDetail || state.bodies.find((b) => b.slug === state.selectedSlug);
    if (!body) return;

    const pos = state.positions.find((p) => p.slug === body.slug);
    const vis = state.visualsBySlug.get(body.slug);

    const card = document.createElement('div');
    card.className = 'sci-card p-5 sm:p-6 flex flex-col gap-5';

    // Top section with large NASA/Wikimedia photograph + encyclopedia profile
    const topSplit = document.createElement('div');
    topSplit.className = 'flex flex-col md:flex-row gap-5 items-start';

    const photoBox = document.createElement('div');
    photoBox.className =
      'w-full md:w-64 h-56 rounded-xl overflow-hidden border border-[var(--sci-border)] bg-[#070b14] flex items-center justify-center shrink-0 relative';

    if (vis?.originalImage || vis?.thumbnail) {
      const img = document.createElement('img');
      img.src = vis.thumbnail || vis.originalImage;
      img.alt = `${body.name} NASA / Wikimedia photograph`;
      img.referrerPolicy = 'no-referrer';
      img.className = 'w-full h-full object-cover';
      img.addEventListener('error', () => {
        photoBox.innerHTML = `<div class="w-24 h-24 rounded-full" style="background:${body.color || '#38bdf8'};box-shadow:0 0 36px ${body.color || '#38bdf8'}88"></div>`;
      });
      photoBox.appendChild(img);
    } else {
      photoBox.innerHTML = `<div class="w-24 h-24 rounded-full" style="background:${body.color || '#38bdf8'};box-shadow:0 0 36px ${body.color || '#38bdf8'}88"></div>`;
    }

    const headInfo = document.createElement('div');
    headInfo.className = 'flex-1 min-w-0 flex flex-col gap-2.5';

    const metaTop = document.createElement('span');
    metaTop.className = 'text-[11px] font-mono font-semibold text-[var(--sci-accent)]';
    metaTop.textContent = `NASA/JPL HORIZONS ID ${body.horizonsId || '-'} · ${body.type || 'Planet'}`;

    const h3 = document.createElement('h3');
    h3.className = 'text-xl sm:text-2xl font-bold text-[var(--sci-text)]';
    h3.textContent = vis?.nameId && vis.nameId !== body.name ? `${body.name} (${vis.nameId})` : body.name;

    const desc = document.createElement('p');
    desc.className = 'text-xs sm:text-sm text-[var(--sci-text-secondary)] leading-relaxed';
    desc.textContent = vis?.summaryId || body.description || '';

    const linkRow = document.createElement('div');
    linkRow.className = 'flex flex-wrap gap-2 pt-1';
    if (vis?.pageUrlId) {
      const aId = document.createElement('a');
      aId.href = vis.pageUrlId;
      aId.target = '_blank';
      aId.rel = 'noopener noreferrer';
      aId.className = 'sci-btn text-xs';
      aId.textContent = 'Ensiklopedia (ID) ↗';
      linkRow.appendChild(aId);
    }
    if (vis?.pageUrlEn) {
      const aEn = document.createElement('a');
      aEn.href = vis.pageUrlEn;
      aEn.target = '_blank';
      aEn.rel = 'noopener noreferrer';
      aEn.className = 'sci-btn text-xs';
      aEn.textContent = 'Wikipedia (EN) ↗';
      linkRow.appendChild(aEn);
    }

    headInfo.append(metaTop, h3, desc, linkRow);
    topSplit.append(photoBox, headInfo);

    // Telemetry Metric Grid
    const grid = document.createElement('div');
    grid.className = 'grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 text-xs';
    [
      ['Radius Rata-rata', `${Number(body.radiusKm).toLocaleString('en-US')} km`],
      ['Gravitasi', `${body.gravity} m/s²`],
      ['Panjang Hari', `${body.dayHours} jam`],
      ['Periode Orbit', `${Number(body.yearDays).toLocaleString('en-US')} hari`],
      ['Jarak Matahari', pos ? `${Number(pos.distanceAu).toFixed(4)} AU` : 'Memuat...'],
      [
        'Koordinat J2000',
        pos
          ? `${Number(pos.xAu).toFixed(2)}, ${Number(pos.yAu).toFixed(2)}, ${Number(pos.zAu).toFixed(2)}`
          : '-',
      ],
    ].forEach(([k, v]) => {
      const box = document.createElement('div');
      box.className = 'sci-subcard p-3';
      box.innerHTML = `<span class="block text-[10.5px] font-medium text-[var(--sci-text-muted)]">${k}</span><span class="font-mono font-bold text-[var(--sci-text)] mt-0.5 block">${v}</span>`;
      grid.appendChild(box);
    });

    card.append(topSplit, grid);

    // Real NASA / Wikimedia Commons Mission Gallery for Selected Planet
    if (vis?.gallery?.length > 0) {
      const galWrap = document.createElement('div');
      galWrap.className = 'flex flex-col gap-2';
      const gTitle = document.createElement('p');
      gTitle.className = 'text-xs font-semibold text-[var(--sci-text-muted)]';
      gTitle.textContent = `Foto & Citra Antariksa Terkait ${body.name} (Wikimedia Commons / NASA)`;
      const gGrid = document.createElement('div');
      gGrid.className = 'grid grid-cols-2 sm:grid-cols-5 gap-2.5';
      vis.gallery.forEach((m) => {
        const a = document.createElement('a');
        a.href = m.descriptionUrl || m.url;
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        a.className =
          'rounded-xl overflow-hidden border border-[var(--sci-border)] bg-[#070b14] aspect-[4/3] block group relative';
        const im = document.createElement('img');
        im.src = m.thumbnail || m.url;
        im.alt = m.title || body.name;
        im.loading = 'lazy';
        im.referrerPolicy = 'no-referrer';
        im.className =
          'w-full h-full object-cover group-hover:scale-105 transition-transform duration-200';
        im.addEventListener('error', () => a.remove());
        a.appendChild(im);
        gGrid.appendChild(a);
      });
      galWrap.append(gTitle, gGrid);
      card.appendChild(galWrap);
    }

    if (state.ephemerisLoading) {
      const p = document.createElement('p');
      p.className = 'text-xs font-mono text-[var(--sci-text-secondary)]';
      p.textContent = 'Mengambil telemetri mentah NASA/JPL Horizons...';
      card.appendChild(p);
    } else if (state.ephemerisText) {
      const det = document.createElement('details');
      det.className = 'sci-subcard p-3.5';
      det.innerHTML = `<summary class="text-xs font-bold cursor-pointer">Telemetri Mentah NASA/JPL Horizons (${state.date})</summary>`;
      const pre = document.createElement('pre');
      pre.className = 'mt-2 text-[10.5px] font-mono overflow-x-auto max-h-48 whitespace-pre';
      pre.textContent = state.ephemerisText.slice(0, 2600);
      det.appendChild(pre);
      card.appendChild(det);
    }

    inspectorHost.appendChild(card);
  }

  async function loadPositions(dateStr) {
    posController?.abort();
    posController = new AbortController();
    try {
      const res = await solarApi.positions(dateStr, posController.signal);
      state.positions = res.positions || res.data?.positions || [];
      state.accuracyNote = res.accuracyNote || 'J2000 Ecliptic (NASA/JPL Horizons)';
      scene2d?.updatePositions(state.positions, dateStr);
      labInstance?.update(state.bodies, state.positions);
      renderPlanetPhotoStrip();
      renderInspector();
      renderAccessibleTable();
    } catch {
      // keep existing positions if cancelled
    }
  }

  async function loadSmallBodiesCatalog(kind = 'pha') {
    state.smallBodyLoading = true;
    state.smallBodyError = null;
    state.smallBodyDetail = null;
    renderSmallBodySection();
    try {
      const res = await solarApi.smallBodiesQuery(kind, 15);
      state.smallBodyResults = { type: 'query', payload: res.data || res };
    } catch (err) {
      state.smallBodyError = err instanceof Error ? err.message : 'Gagal memuat katalog SBDB.';
    } finally {
      state.smallBodyLoading = false;
      renderSmallBodySection();
    }
  }

  searchForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const q = searchInput.value.trim();
    if (!q) return;

    const aliasMap = {
      merkurius: 'mercury',
      bumi: 'earth',
      yupiter: 'jupiter',
      saturnus: 'saturn',
      neptunus: 'neptune',
    };
    const normalizedQ = aliasMap[q.toLowerCase()] || q.toLowerCase();

    const planetMatch = state.bodies.find(
      (b) => b.name.toLowerCase() === normalizedQ || b.slug.toLowerCase() === normalizedQ
    );
    if (planetMatch) {
      selectPlanet(planetMatch.slug);
      return;
    }

    state.smallBodyQuery = q;
    state.smallBodyLoading = true;
    state.smallBodyError = null;
    state.smallBodyDetail = null;
    renderSmallBodySection();
    try {
      const res = await solarApi.smallBodiesSearch(q);
      if (res.data?.object) {
        state.smallBodyDetail = res.data;
        state.smallBodyResults = null;
      } else {
        state.smallBodyResults = { type: 'search', payload: res.data || res };
      }
    } catch (err) {
      state.smallBodyError =
        err instanceof Error ? err.message : 'Benda langit tidak ditemukan di NASA SBDB.';
    } finally {
      state.smallBodyLoading = false;
      renderSmallBodySection();
    }
  });

  function renderSmallBodySection() {
    smallBodyHost.innerHTML = '';
    if (
      !state.smallBodyLoading &&
      !state.smallBodyError &&
      !state.smallBodyDetail &&
      !state.smallBodyResults
    ) {
      return;
    }

    const card = document.createElement('div');
    card.className = 'sci-card p-5 flex flex-col gap-3';
    card.innerHTML = `
      <div>
        <h3 class="text-base font-bold text-[var(--sci-text)]">NASA/JPL Small-Body Database (Asteroid &amp; Komet)</h3>
        <p class="text-xs text-[var(--sci-text-secondary)] mt-0.5">Parameter orbital dan catatan close-approach resmi NASA SBDB.</p>
      </div>
    `;

    if (state.smallBodyLoading) {
      card.innerHTML +=
        '<p class="text-xs font-medium text-[var(--sci-text-secondary)]">Mengambil data dari NASA/JPL SBDB...</p>';
      smallBodyHost.appendChild(card);
      return;
    }

    if (state.smallBodyError) {
      card.innerHTML += `<p class="text-xs font-semibold text-rose-600">${state.smallBodyError}</p>`;
      smallBodyHost.appendChild(card);
      return;
    }

    if (state.smallBodyDetail) {
      const d = state.smallBodyDetail;
      const obj = d.object || {};
      const box = document.createElement('div');
      box.className = 'sci-subcard p-4 text-xs flex flex-col gap-1.5';
      box.innerHTML = `
        <h4 class="text-sm font-bold">${obj.fullname || obj.des || '-'} (${obj.orbit_class?.name || 'Small Body'})</h4>
        <p>PHA: ${obj.pha ? 'Ya' : 'Tidak'} · NEO: ${obj.neo ? 'Ya' : 'Tidak'} · SPK-ID: ${obj.spkid || '-'}</p>
        <p class="font-mono text-[11px] text-[var(--sci-text-secondary)]">Close-Approach records: ${(d.ca_data || []).length} · Parameter Fisik: ${(d.phys_par || []).map((p) => `${p.name}=${p.value}${p.units || ''}`).join(', ') || 'Tidak tersedia'}</p>
      `;
      card.appendChild(box);
    }

    if (state.smallBodyResults?.payload) {
      const p = state.smallBodyResults.payload;
      const fields = p.fields || [];
      const rows = p.data || [];
      const list = p.list || [];

      if (rows.length > 0 && fields.length > 0) {
        const tbl = document.createElement('div');
        tbl.className = 'overflow-x-auto rounded-xl border border-[var(--sci-border)]';
        const thead = `<tr>${fields.slice(0, 6).map((f) => `<th class="p-2.5 font-bold text-left bg-[var(--sci-surface-alt)]">${f}</th>`).join('')}</tr>`;
        const tbody = rows
          .slice(0, 15)
          .map(
            (r) =>
              `<tr class="border-t border-[var(--sci-border)]">${r
                .slice(0, 6)
                .map((c) => `<td class="p-2.5 font-mono">${c ?? '-'}</td>`)
                .join('')}</tr>`
          )
          .join('');
        tbl.innerHTML = `<table class="w-full text-[11px] border-collapse"><thead>${thead}</thead><tbody>${tbody}</tbody></table>`;
        card.appendChild(tbl);
      } else if (list.length > 0) {
        const ul = document.createElement('div');
        ul.className = 'flex flex-wrap gap-2';
        list.slice(0, 15).forEach((it) => {
          const b = document.createElement('button');
          b.type = 'button';
          b.className = 'sci-chip';
          b.textContent = it.name || it.pdes;
          b.addEventListener('click', async () => {
            state.smallBodyLoading = true;
            renderSmallBodySection();
            try {
              const det = await solarApi.smallBodyDetail(it.pdes || it.name);
              state.smallBodyDetail = det.data;
            } catch (err) {
              state.smallBodyError = err instanceof Error ? err.message : 'Gagal memuat detail.';
            } finally {
              state.smallBodyLoading = false;
              renderSmallBodySection();
            }
          });
          ul.appendChild(b);
        });
        card.appendChild(ul);
      }
    }

    smallBodyHost.appendChild(card);
  }

  function renderAccessibleTable() {
    tableHost.innerHTML = '';
    if (state.positions.length === 0) return;

    const det = document.createElement('details');
    det.className = 'sci-card p-4 sm:p-5';
    det.innerHTML = `<summary class="text-xs sm:text-sm font-bold cursor-pointer">Tabel Koordinat J2000 Ecliptic (${state.date})</summary>`;
    const tbl = document.createElement('div');
    tbl.className = 'overflow-x-auto mt-3 rounded-xl border border-[var(--sci-border)]';
    tbl.innerHTML = `
      <table class="w-full text-xs text-left border-collapse">
        <thead>
          <tr class="border-b border-[var(--sci-border)] bg-[var(--sci-surface-alt)]">
            <th class="p-2.5 font-bold">Planet</th>
            <th class="p-2.5 font-bold">x (AU)</th>
            <th class="p-2.5 font-bold">y (AU)</th>
            <th class="p-2.5 font-bold">z (AU)</th>
            <th class="p-2.5 font-bold">Jarak (AU)</th>
          </tr>
        </thead>
        <tbody>
          ${state.positions
            .map(
              (p) =>
                `<tr class="border-b border-[var(--sci-border)] last:border-b-0"><td class="p-2.5 font-semibold">${p.name}</td><td class="p-2.5 font-mono">${Number(p.xAu).toFixed(4)}</td><td class="p-2.5 font-mono">${Number(p.yAu).toFixed(4)}</td><td class="p-2.5 font-mono">${Number(p.zAu).toFixed(4)}</td><td class="p-2.5 font-mono">${Number(p.distanceAu).toFixed(4)}</td></tr>`
            )
            .join('')}
        </tbody>
      </table>
    `;
    det.appendChild(tbl);
    tableHost.appendChild(det);
  }

  async function prefetchAllPlanetPhotos(bodies) {
    await Promise.allSettled(
      bodies.map(async (b) => {
        const vis = await solarApi.planetVisualProfile(b.slug, initController.signal);
        if (vis) {
          state.visualsBySlug.set(b.slug, vis);
        }
      })
    );
    renderPlanetPhotoStrip();
    renderInspector();
  }

  async function init() {
    stageHost.innerHTML =
      '<div class="sci-observatory p-8 text-center text-sm font-medium text-slate-300">Memuat planet &amp; posisi J2000 dari NASA/JPL Horizons...</div>';
    try {
      const [bRes, pRes] = await Promise.all([
        solarApi.bodies(initController.signal),
        solarApi.positions(state.date, initController.signal),
      ]);
      state.bodies = bRes.bodies || bRes.data || [];
      state.positions = pRes.positions || pRes.data?.positions || [];

      scene2d = createSolarSystem2D({
        bodies: state.bodies,
        onSelectBody: (b) => selectPlanet(b.slug),
      });
      scene2d.updatePositions(state.positions, state.date);
      stageHost.innerHTML = '';
      stageHost.appendChild(scene2d.element);

      labInstance = renderSolarLab({
        bodies: state.bodies,
        positions: state.positions,
      });
      labHost.innerHTML = '';
      labHost.appendChild(labInstance.element);

      renderPlanetButtons();
      renderPlanetPhotoStrip();
      selectPlanet(state.selectedSlug);
      renderAccessibleTable();
      prefetchAllPlanetPhotos(state.bodies);
    } catch (err) {
      if (err instanceof Error && err.name !== 'AbortError') {
        stageHost.innerHTML = `<div class="sci-card p-6 text-center text-sm font-semibold text-rose-600">${err.message}</div>`;
      }
    }
  }

  root.append(
    topCard,
    stageHost,
    galleryCardsHost,
    timeBar,
    inspectorHost,
    smallBodyHost,
    labHost,
    tableHost
  );
  init();

  const cleanup = () => {
    clearInterval(playTimer);
    initController.abort();
    posController?.abort();
    scene2d?.destroy();
    window.removeEventListener('trove:route-change', cleanup);
  };
  window.addEventListener('trove:route-change', cleanup);

  return root;
}
