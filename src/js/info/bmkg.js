import { createIcon } from '../icons.js';
import { ApiError, fetchJson } from '../api.js';
import { createDropdown } from '../dropdown.js';
import {
  createInfoDebugAccordion,
  createInfoErrorBox,
  createInfoLoading,
  createSourceBar,
} from './shared.js';

const BMKG_ENDPOINTS = {
  terkini: 'https://data.bmkg.go.id/DataMKG/TEWS/autogempa.json',
  m5: 'https://data.bmkg.go.id/DataMKG/TEWS/gempaterkini.json',
  dirasakan: 'https://data.bmkg.go.id/DataMKG/TEWS/gempadirasakan.json',
};

function buildShakemapUrls(code) {
  if (!code || typeof code !== 'string') return [];
  const clean = code.trim().replace(/^\/+/, '');
  const withExt = /\.(jpe?g|png|webp)$/i.test(clean) ? clean : `${clean}.jpg`;
  return [
    `https://static.bmkg.go.id/${withExt}`,
    `https://static.bmkg.go.id/DataMKG/TEWS/${withExt}`,
  ];
}

function createQuakeCard(gempa, showShakemap = false) {
  const card = document.createElement('div');
  card.className =
    'rounded-2xl border-2 border-[var(--border-ink)] bg-[var(--bg-surface)] p-4 sm:p-5 flex flex-col gap-3';

  const top = document.createElement('div');
  top.className = 'flex items-start justify-between gap-3';

  const magBox = document.createElement('div');
  magBox.className =
    'px-3 py-2 rounded-xl border-2 border-[var(--border-ink)] bg-[var(--pop-coral)] text-[#111111] font-extrabold text-lg sm:text-xl tabular-nums shrink-0';
  magBox.textContent = `M ${gempa.Magnitude || '-'}`;

  const wilayahWrap = document.createElement('div');
  wilayahWrap.className = 'flex-1 min-w-0';

  const wilayah = document.createElement('h3');
  wilayah.className = 'font-extrabold text-sm sm:text-base leading-snug';
  wilayah.textContent = gempa.Wilayah || 'Wilayah tidak diketahui';

  const waktu = document.createElement('p');
  waktu.className = 'text-xs font-semibold text-[var(--text-secondary)] mt-1 tabular-nums';
  waktu.textContent = `${gempa.Tanggal || '-'} · ${gempa.Jam || '-'}`;

  wilayahWrap.append(wilayah, waktu);
  top.append(magBox, wilayahWrap);

  const metaGrid = document.createElement('div');
  metaGrid.className =
    'grid grid-cols-2 sm:grid-cols-3 gap-2.5 p-3 rounded-xl border border-[var(--border-ink)]/30 bg-[var(--bg-surface-muted)] text-xs';

  const addMeta = (label, value) => {
    if (!value) return;
    const item = document.createElement('div');
    const l = document.createElement('p');
    l.className = 'text-[var(--text-muted)] font-bold';
    l.textContent = label;
    const v = document.createElement('p');
    v.className = 'font-bold text-[var(--text-primary)] mt-0.5 tabular-nums';
    v.textContent = String(value);
    item.append(l, v);
    metaGrid.appendChild(item);
  };

  addMeta('Kedalaman', gempa.Kedalaman);
  addMeta('Koordinat', `${gempa.Lintang || '-'}, ${gempa.Bujur || '-'}`);
  addMeta('Potensi / Dirasakan', gempa.Potensi || gempa.Dirasakan || '-');

  card.append(top, metaGrid);

  if (gempa.Dirasakan && gempa.Potensi) {
    const dirasakanNote = document.createElement('p');
    dirasakanNote.className = 'text-xs font-semibold text-[var(--text-secondary)]';
    dirasakanNote.textContent = `Dirasakan (MMI): ${gempa.Dirasakan}`;
    card.appendChild(dirasakanNote);
  }

  if (showShakemap && gempa.Shakemap) {
    const urls = buildShakemapUrls(gempa.Shakemap);
    if (urls.length > 0) {
      const mapWrap = document.createElement('div');
      mapWrap.className =
        'rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-surface-muted)] overflow-hidden mt-1';
      const cap = document.createElement('p');
      cap.className =
        'px-3 py-2 text-xs font-bold border-b border-[var(--border-ink)]/20 bg-[var(--bg-surface)]';
      cap.textContent = 'Peta Guncangan (Shakemap)';

      const img = document.createElement('img');
      img.src = urls[0];
      img.alt = `Shakemap gempa ${gempa.Wilayah || ''}`;
      img.referrerPolicy = 'no-referrer';
      img.className = 'w-full max-h-80 object-contain mx-auto block';

      let fallbackTried = false;
      img.addEventListener('error', () => {
        if (!fallbackTried && urls[1]) {
          fallbackTried = true;
          img.src = urls[1];
        } else {
          mapWrap.remove();
        }
      });

      mapWrap.append(cap, img);
      card.appendChild(mapWrap);
    }
  }

  return card;
}

/**
 * Handler khusus untuk Tool Info Gempa BMKG.
 */
export function renderBmkgTool({ tool, headerCard, showToast }) {
  const wrap = document.createElement('div');
  wrap.className = 'flex flex-col gap-5';

  // Tambahkan tombol Muat Ulang + Sumber: BMKG di header card
  const controlBar = document.createElement('div');
  controlBar.className = 'flex flex-wrap items-center justify-between gap-3 pt-2';

  const sourceEl = createSourceBar('Sumber: BMKG (data.bmkg.go.id)');
  sourceEl.classList.remove('mt-2');

  const refreshBtn = document.createElement('button');
  refreshBtn.type = 'button';
  refreshBtn.className = 'trove-btn trove-btn-primary text-sm';
  refreshBtn.appendChild(createIcon('refresh', 16));
  const refTxt = document.createElement('span');
  refTxt.textContent = 'Muat Ulang Data';
  refreshBtn.appendChild(refTxt);

  controlBar.append(sourceEl, refreshBtn);
  headerCard.appendChild(controlBar);

  const resultContainer = document.createElement('div');
  let activeTab = 'terkini';
  let loadedState = null;

  const renderData = () => {
    if (!loadedState) return;
    resultContainer.innerHTML = '';

    const surface = document.createElement('div');
    surface.className = 'trove-surface rounded-2xl p-4 sm:p-6 trove-fade-in';

    // Dropdown Kategori Gempa: Terkini, M 5.0+, Dirasakan
    const filterRow = document.createElement('div');
    filterRow.className = 'flex items-center justify-between gap-3 mb-5 flex-wrap';

    const filterLabel = document.createElement('label');
    filterLabel.htmlFor = 'bmkg-filter-select';
    filterLabel.className = 'text-xs sm:text-sm font-extrabold text-[var(--text-secondary)]';
    filterLabel.textContent = 'Kategori Data Gempa';

    const tabDropdown = createDropdown({
      id: 'bmkg-filter-select',
      ariaLabel: 'Kategori Data Gempa',
      className: 'w-full sm:w-56',
      menuAlign: 'right',
      value: activeTab,
      options: [
        { value: 'terkini', label: 'Gempa Terkini' },
        { value: 'm5', label: '15 Gempa M 5.0+' },
        { value: 'dirasakan', label: '15 Gempa Dirasakan' },
      ],
      onChange: (val) => {
        activeTab = val;
        renderData();
      },
    });

    filterRow.append(filterLabel, tabDropdown);
    surface.appendChild(filterRow);

    const listEl = document.createElement('div');
    listEl.className = 'flex flex-col gap-3.5';

    if (activeTab === 'terkini') {
      const g = loadedState.terkini?.Infogempa?.gempa;
      if (g) {
        listEl.appendChild(createQuakeCard(g, true));
      } else {
        const empty = document.createElement('p');
        empty.className = 'text-sm text-[var(--text-secondary)]';
        empty.textContent = 'Data gempa terkini belum tersedia.';
        listEl.appendChild(empty);
      }
    } else if (activeTab === 'm5') {
      const arr = loadedState.m5?.Infogempa?.gempa;
      if (Array.isArray(arr) && arr.length > 0) {
        arr.forEach((g) => listEl.appendChild(createQuakeCard(g, false)));
      } else {
        const empty = document.createElement('p');
        empty.className = 'text-sm text-[var(--text-secondary)]';
        empty.textContent = 'Daftar gempa M 5.0+ belum tersedia.';
        listEl.appendChild(empty);
      }
    } else {
      const arr = loadedState.dirasakan?.Infogempa?.gempa;
      if (Array.isArray(arr) && arr.length > 0) {
        arr.forEach((g) => listEl.appendChild(createQuakeCard(g, false)));
      } else {
        const empty = document.createElement('p');
        empty.className = 'text-sm text-[var(--text-secondary)]';
        empty.textContent = 'Daftar gempa dirasakan belum tersedia.';
        listEl.appendChild(empty);
      }
    }

    const attribution = createSourceBar('Sumber: BMKG — Batas akses 60 permintaan/menit per IP.');
    surface.append(listEl, attribution, createInfoDebugAccordion(loadedState, false, showToast));
    resultContainer.appendChild(surface);
  };

  const fetchAllBmkg = async () => {
    refreshBtn.disabled = true;
    resultContainer.innerHTML = '';
    resultContainer.appendChild(createInfoLoading('Mengambil data gempa terbaru dari BMKG...'));

    try {
      const [r1, r2, r3] = await Promise.allSettled([
        fetchJson(BMKG_ENDPOINTS.terkini),
        fetchJson(BMKG_ENDPOINTS.m5),
        fetchJson(BMKG_ENDPOINTS.dirasakan),
      ]);

      const terkini = r1.status === 'fulfilled' ? r1.value : null;
      const m5 = r2.status === 'fulfilled' ? r2.value : null;
      const dirasakan = r3.status === 'fulfilled' ? r3.value : null;

      if (!terkini && !m5 && !dirasakan) {
        const firstErr = r1.status === 'rejected' ? r1.reason : null;
        if (firstErr instanceof ApiError && firstErr.code === 'RATE_LIMIT') {
          throw firstErr;
        }
        throw new ApiError('Gagal mengambil data BMKG, coba lagi nanti.', {
          code: 'BMKG_ERROR',
        });
      }

      loadedState = { terkini, m5, dirasakan };
      renderData();
    } catch (err) {
      const msg =
        err instanceof ApiError && err.code === 'RATE_LIMIT'
          ? err.message
          : 'Gagal mengambil data BMKG, coba lagi nanti.';
      resultContainer.innerHTML = '';
      resultContainer.appendChild(createInfoErrorBox(msg, '', null, showToast));
    } finally {
      refreshBtn.disabled = false;
    }
  };

  refreshBtn.addEventListener('click', fetchAllBmkg);
  wrap.appendChild(resultContainer);

  queueMicrotask(fetchAllBmkg);
  return wrap;
}
