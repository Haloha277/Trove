import { createIcon } from '../icons.js';
import { ApiError, fetchJson, sanitizeHttpUrl } from '../api.js';
import { createInfoDebugAccordion, createInfoErrorBox, createSourceBar } from '../info/shared.js';
import {
  getCollagePins,
  getHiddenPinIds,
  getSavedPins,
  openPinActionSheet,
  openPinDetailModal,
  openSavedCollectionModal,
} from '../components/pin-viewer.js';

export const PINTEREST_API_BASE = 'https://pinterest-search-api-tau.vercel.app/api/pinterest/search';
const JSZIP_CDN = 'https://cdn.jsdelivr.net/npm/jszip@3.10.1/dist/jszip.min.js';

function ensureJsZip() {
  if (typeof window !== 'undefined' && typeof window.JSZip === 'function') {
    return Promise.resolve(window.JSZip);
  }
  return new Promise((resolve, reject) => {
    const existing = document.querySelector(`script[src="${JSZIP_CDN}"]`);
    if (existing) {
      const finish = () => {
        if (typeof window.JSZip === 'function') resolve(window.JSZip);
      };
      existing.addEventListener('load', finish, { once: true });
      existing.addEventListener(
        'error',
        () => {
          existing.remove();
          reject(new Error('Gagal memuat library JSZip dari CDN.'));
        },
        { once: true }
      );
      setTimeout(() => {
        if (typeof window.JSZip === 'function') resolve(window.JSZip);
        else {
          existing.remove();
          reject(new Error('Library JSZip belum siap. Coba muat ulang halaman.'));
        }
      }, 4000);
      return;
    }

    const script = document.createElement('script');
    script.src = JSZIP_CDN;
    script.async = true;
    script.onload = () => {
      if (typeof window.JSZip === 'function') resolve(window.JSZip);
      else reject(new Error('JSZip gagal diinisialisasi.'));
    };
    script.onerror = () => {
      script.remove();
      reject(new Error('Gagal mengunduh library JSZip dari CDN.'));
    };
    document.head.appendChild(script);
  });
}

async function fetchImageAsBlob(url, timeoutMs = 15000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { mode: 'cors', signal: controller.signal });
    if (!res.ok) return null;
    const blob = await res.blob();
    if (!blob || blob.size === 0) return null;
    if (blob.type && (blob.type.includes('html') || blob.type.includes('json'))) {
      return null;
    }
    return blob;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export function parsePinterestImages(rawJson) {
  if (!rawJson || typeof rawJson !== 'object') return [];
  const root = /** @type {Record<string, any>} */ (rawJson);
  const data = root.data && typeof root.data === 'object' ? root.data : root;
  const list = Array.isArray(data.images)
    ? data.images
    : Array.isArray(data.results)
      ? data.results
      : Array.isArray(root.images)
        ? root.images
        : [];

  const hiddenIds = new Set(getHiddenPinIds());
  const parsed = [];
  for (let i = 0; i < list.length; i++) {
    const entry = list[i];
    if (!entry || typeof entry !== 'object') continue;
    const imageUrl = sanitizeHttpUrl(entry.image_url || entry.url || entry.src);
    if (!imageUrl) continue;
    const id = String(entry.id || entry.pin_id || `${imageUrl}#${i}`);
    if (hiddenIds.has(id)) continue;
    const title =
      typeof entry.title === 'string' && entry.title.trim()
        ? entry.title.trim()
        : typeof entry.description === 'string' && entry.description.trim()
          ? entry.description.trim()
          : 'Gambar Pinterest';
    parsed.push({
      id,
      title,
      image_url: imageUrl,
      original_url: sanitizeHttpUrl(entry.original_url || entry.link) || imageUrl,
      author: typeof entry.author === 'string' ? entry.author.trim() : '',
      width: Number(entry.width) || 0,
      height: Number(entry.height) || 0,
    });
  }
  return parsed;
}

function createPinterestSkeletonGrid() {
  const grid = document.createElement('div');
  grid.className = 'columns-2 md:columns-3 gap-3 sm:gap-4 trove-fade-in';
  grid.setAttribute('role', 'status');
  grid.setAttribute('aria-live', 'polite');

  const heights = ['aspect-[3/4]', 'aspect-square', 'aspect-[2/3]', 'aspect-[4/5]', 'aspect-[3/4]', 'aspect-square'];
  for (let i = 0; i < 6; i++) {
    const card = document.createElement('div');
    card.className =
      'break-inside-avoid mb-3 sm:mb-4 rounded-2xl border-2 border-[var(--border-ink)] bg-[var(--bg-surface)] overflow-hidden p-2 flex flex-col gap-2';
    const imgBox = document.createElement('div');
    imgBox.className = `trove-skeleton ${heights[i % heights.length]} w-full rounded-xl`;
    const txtLine = document.createElement('div');
    txtLine.className = 'trove-skeleton h-3.5 w-3/4 rounded-md';
    card.append(imgBox, txtLine);
    grid.appendChild(card);
  }
  return grid;
}

/**
 * Tool 1: Pinterest Search & Downloader (Masonry + Pin Detail View + Bottom Sheet + Multi-Select JSZip).
 */
export function renderPinterestTool({ headerCard, showToast }) {
  const wrap = document.createElement('div');
  wrap.className = 'flex flex-col gap-5';

  // State
  let currentQuery = '';
  let isSearching = false;
  let isZipping = false;
  /** @type {Array<{ id: string, title: string, image_url: string, original_url: string, author: string, width: number, height: number }>} */
  let loadedItems = [];
  /** @type {string[]} */
  let selectedImages = [];
  /** @type {Map<string, { id: string, title: string, image_url: string, original_url: string, author: string, width: number, height: number }>} */
  const itemById = new Map();
  /** @type {Map<string, HTMLInputElement[]>} */
  const checkboxesById = new Map();
  /** @type {Map<string, HTMLElement[]>} */
  const cardsById = new Map();
  let lastRawJson = null;

  // 1. INPUT AREA (di dalam headerCard)
  const form = document.createElement('form');
  form.className = 'mt-3 flex flex-col gap-3';
  form.noValidate = true;

  const labelRow = document.createElement('div');
  labelRow.className = 'flex items-center justify-between gap-2 flex-wrap';

  const label = document.createElement('label');
  label.htmlFor = 'pinterest-query-input';
  label.className = 'text-sm font-bold text-[var(--text-primary)]';
  label.textContent = 'Kata Kunci';

  const collectionBtn = document.createElement('button');
  collectionBtn.type = 'button';
  collectionBtn.className =
    'inline-flex items-center gap-1.5 px-3 min-h-[34px] rounded-full border-2 border-[var(--border-ink)] bg-[var(--bg-surface)] hover:bg-[var(--pop-yellow)] hover:text-[#111111] text-xs font-extrabold transition-colors cursor-pointer';
  collectionBtn.appendChild(createIcon('bookmark', 14));
  const collectionCountTxt = document.createElement('span');
  const syncCollectionCounter = () => {
    const totalSaved = getSavedPins().length + getCollagePins().length;
    collectionCountTxt.textContent =
      totalSaved > 0 ? `Koleksi & Kolase (${totalSaved})` : 'Koleksi & Kolase';
  };
  syncCollectionCounter();
  collectionBtn.appendChild(collectionCountTxt);
  collectionBtn.addEventListener('click', () => {
    openSavedCollectionModal({
      showToast,
      onOpenPin: (pin) =>
        openPinDetailModal({
          item: pin,
          relatedItems: loadedItems,
          searchQuery: currentQuery,
          showToast,
        }),
    });
  });

  const onStoreUpdate = () => {
    if (!wrap.isConnected) {
      window.removeEventListener('trove-pin-store-updated', onStoreUpdate);
      return;
    }
    syncCollectionCounter();
  };
  const cleanupPinterest = () => {
    window.removeEventListener('trove-pin-store-updated', onStoreUpdate);
    window.removeEventListener('trove:route-change', cleanupPinterest);
  };
  window.addEventListener('trove-pin-store-updated', onStoreUpdate);
  window.addEventListener('trove:route-change', cleanupPinterest);

  labelRow.append(label, collectionBtn);

  const searchRow = document.createElement('div');
  searchRow.className = 'flex flex-col sm:flex-row items-stretch gap-2.5';

  const inputWrap = document.createElement('div');
  inputWrap.className =
    'flex-1 flex items-center gap-2 px-3.5 min-h-[48px] rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-canvas)] shadow-[3px_3px_0_0_var(--shadow-ink)] focus-within:ring-2 focus-within:ring-[var(--pop-yellow)]';
  inputWrap.appendChild(createIcon('search', 18, 'shrink-0 text-[var(--text-muted)]'));

  const queryInput = document.createElement('input');
  queryInput.id = 'pinterest-query-input';
  queryInput.type = 'search';
  queryInput.placeholder = 'Cari gambar Pinterest (misal: kucing, wallpaper anime, outfit)...';
  queryInput.autocomplete = 'off';
  queryInput.className =
    'flex-1 min-w-0 bg-transparent text-sm sm:text-base font-medium text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none';
  inputWrap.appendChild(queryInput);

  const searchBtn = document.createElement('button');
  searchBtn.type = 'submit';
  searchBtn.className = 'trove-btn trove-btn-primary min-h-[48px] px-6 justify-center';
  searchBtn.appendChild(createIcon('search', 18));
  const searchBtnTxt = document.createElement('span');
  searchBtnTxt.textContent = 'Cari';
  searchBtn.appendChild(searchBtnTxt);

  searchRow.append(inputWrap, searchBtn);

  // Selection toolbar
  const selectionBar = document.createElement('div');
  selectionBar.className =
    'hidden flex-wrap items-center justify-between gap-2.5 pt-2 border-t border-[var(--border-ink)]/15';

  const selectionBtns = document.createElement('div');
  selectionBtns.className = 'flex flex-wrap items-center gap-2';

  const selectAllBtn = document.createElement('button');
  selectAllBtn.type = 'button';
  selectAllBtn.className = 'trove-btn trove-btn-secondary !min-h-[38px] !px-3.5 text-xs';
  selectAllBtn.appendChild(createIcon('checkSquare', 15));
  const saTxt = document.createElement('span');
  saTxt.textContent = 'Pilih Semua';
  selectAllBtn.appendChild(saTxt);

  const clearSelectionBtn = document.createElement('button');
  clearSelectionBtn.type = 'button';
  clearSelectionBtn.className = 'trove-btn trove-btn-secondary !min-h-[38px] !px-3.5 text-xs';
  clearSelectionBtn.appendChild(createIcon('x', 15));
  const csTxt = document.createElement('span');
  csTxt.textContent = 'Hapus Pilihan';
  clearSelectionBtn.appendChild(csTxt);

  selectionBtns.append(selectAllBtn, clearSelectionBtn);

  const countText = document.createElement('p');
  countText.className =
    'text-xs sm:text-sm font-extrabold text-[var(--text-primary)] tabular-nums';
  countText.textContent = '0 gambar dipilih';

  selectionBar.append(selectionBtns, countText);
  form.append(labelRow, searchRow, selectionBar);
  headerCard.append(
    form,
    createSourceBar('Ketuk gambar untuk pratinjau ala Pinterest · Ketuk ··· untuk opsi lengkap')
  );

  // 2. RESULT AREA + STICKY ZIP BAR
  const resultArea = document.createElement('div');
  resultArea.className = 'flex flex-col gap-5';

  const gridContainer = document.createElement('div');
  gridContainer.className = 'columns-2 md:columns-3 gap-3 sm:gap-4';

  const loadMoreWrap = document.createElement('div');
  loadMoreWrap.className = 'hidden flex justify-center';

  const loadMoreBtn = document.createElement('button');
  loadMoreBtn.type = 'button';
  loadMoreBtn.className = 'trove-btn trove-btn-secondary min-h-[46px] px-6 w-full sm:w-auto';
  loadMoreBtn.appendChild(createIcon('plus', 18));
  const lmTxt = document.createElement('span');
  lmTxt.textContent = 'Muat Lebih Banyak';
  loadMoreBtn.appendChild(lmTxt);
  loadMoreWrap.appendChild(loadMoreBtn);

  // Sticky Bottom Bar untuk Download ZIP
  const stickyZipBar = document.createElement('div');
  stickyZipBar.className =
    'hidden sticky bottom-3 sm:bottom-5 z-20 trove-surface rounded-2xl p-3.5 sm:p-4 flex flex-col gap-3';

  const stickyRow = document.createElement('div');
  stickyRow.className = 'flex flex-col sm:flex-row sm:items-center justify-between gap-3';

  const stickyInfo = document.createElement('div');
  stickyInfo.className = 'flex items-center gap-2.5 min-w-0';
  stickyInfo.appendChild(createIcon('fileArchive', 20, 'shrink-0 text-[var(--text-primary)]'));
  const stickyCount = document.createElement('p');
  stickyCount.className = 'text-xs sm:text-sm font-extrabold tabular-nums';
  stickyCount.textContent = '0 gambar dipilih';
  stickyInfo.appendChild(stickyCount);

  const downloadZipBtn = document.createElement('button');
  downloadZipBtn.type = 'button';
  downloadZipBtn.className = 'trove-btn trove-btn-primary w-full sm:w-auto justify-center min-h-[46px]';
  downloadZipBtn.appendChild(createIcon('download', 18));
  const dzTxt = document.createElement('span');
  dzTxt.textContent = 'Download Semua Terpilih (ZIP)';
  downloadZipBtn.appendChild(dzTxt);

  stickyRow.append(stickyInfo, downloadZipBtn);

  const zipProgressWrap = document.createElement('div');
  zipProgressWrap.className = 'hidden flex flex-col gap-1.5';
  const zipProgressTxt = document.createElement('p');
  zipProgressTxt.className = 'text-xs font-bold text-[var(--text-secondary)] tabular-nums';
  const zipTrack = document.createElement('div');
  zipTrack.className =
    'w-full h-2.5 rounded-full border-2 border-[var(--border-ink)] bg-[var(--bg-surface-muted)] overflow-hidden';
  const zipFill = document.createElement('div');
  zipFill.className = 'h-full bg-[var(--pop-yellow)] transition-all duration-150';
  zipFill.style.width = '0%';
  zipTrack.appendChild(zipFill);
  zipProgressWrap.append(zipProgressTxt, zipTrack);

  stickyZipBar.append(stickyRow, zipProgressWrap);

  const statusSlot = document.createElement('div');
  const debugSlot = document.createElement('div');

  const syncSelectionUI = () => {
    const count = selectedImages.length;
    const labelStr = `${count} gambar dipilih`;
    countText.textContent = labelStr;
    stickyCount.textContent = labelStr;
    clearSelectionBtn.disabled = count === 0 || isZipping;
    selectAllBtn.disabled = loadedItems.length === 0 || isZipping;
    downloadZipBtn.disabled = count === 0 || isZipping;

    cardsById.forEach((cards, id) => {
      const checked = selectedImages.includes(id);
      cards.forEach((card) => {
        card.classList.toggle('ring-2', checked);
        card.classList.toggle('ring-[var(--pop-yellow)]', checked);
      });
      const cbs = checkboxesById.get(id) || [];
      cbs.forEach((cb) => {
        cb.checked = checked;
      });
    });
  };

  const toggleImageSelection = (item, forceChecked = null) => {
    const exists = selectedImages.includes(item.id);
    const shouldSelect = forceChecked !== null ? forceChecked : !exists;
    if (shouldSelect && !exists) {
      selectedImages = [...selectedImages, item.id];
    } else if (!shouldSelect && exists) {
      selectedImages = selectedImages.filter((id) => id !== item.id);
    }
    syncSelectionUI();
  };

  const removeHiddenItemFromGrid = (hiddenItem) => {
    loadedItems = loadedItems.filter((it) => it.id !== hiddenItem.id);
    selectedImages = selectedImages.filter((id) => id !== hiddenItem.id);
    itemById.delete(hiddenItem.id);
    const cards = cardsById.get(hiddenItem.id) || [];
    cards.forEach((c) => c.remove());
    cardsById.delete(hiddenItem.id);
    checkboxesById.delete(hiddenItem.id);
    syncSelectionUI();
  };

  const openDetailForPin = (item) => {
    openPinDetailModal({
      item,
      relatedItems: loadedItems,
      searchQuery: currentQuery,
      showToast,
      onHideItem: removeHiddenItemFromGrid,
      onSelectForZip: (target) => toggleImageSelection(target),
      isZipSelected: (id) => selectedImages.includes(id),
    });
  };

  const createImageCard = (item) => {
    const card = document.createElement('div');
    card.className =
      'break-inside-avoid mb-3 sm:mb-4 trove-list-card overflow-hidden flex flex-col select-none transition-all group';

    const mediaBox = document.createElement('div');
    mediaBox.className =
      'relative w-full min-h-[140px] bg-[var(--bg-surface-muted)] overflow-hidden flex items-center justify-center cursor-pointer';

    const img = document.createElement('img');
    img.src = item.image_url;
    img.alt = item.title;
    img.referrerPolicy = 'no-referrer';
    img.loading = 'lazy';
    img.className =
      'w-full h-auto object-cover block transition-transform duration-200 group-hover:scale-[1.02]';
    img.addEventListener('error', () => {
      img.remove();
      mediaBox.appendChild(createIcon('image', 28, 'text-[var(--text-muted)]'));
    });

    // Checkbox di kiri atas (untuk multi-select ZIP)
    const cbWrap = document.createElement('label');
    cbWrap.className =
      'absolute top-2 left-2 z-10 inline-flex items-center justify-center w-9 h-9 rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-surface)]/95 shadow-[2px_2px_0_0_var(--shadow-ink)] cursor-pointer';
    cbWrap.title = 'Pilih untuk unduh ZIP';
    cbWrap.addEventListener('click', (e) => e.stopPropagation());

    const cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.checked = selectedImages.includes(item.id);
    cb.setAttribute('aria-label', `Pilih ${item.title} untuk ZIP`);
    cb.className = 'w-4 h-4 accent-[#111111] dark:accent-[#FFD014] cursor-pointer';
    cb.addEventListener('change', () => toggleImageSelection(item, cb.checked));

    cbWrap.appendChild(cb);
    mediaBox.append(cbWrap, img);

    // Klik gambar -> buka Tampilan Detail Pin Pinterest!
    mediaBox.addEventListener('click', () => openDetailForPin(item));

    const foot = document.createElement('div');
    foot.className =
      'px-2.5 py-2 border-t-2 border-[var(--border-ink)] bg-[var(--bg-surface)] flex items-center justify-between gap-1.5';

    const textCol = document.createElement('button');
    textCol.type = 'button';
    textCol.className = 'min-w-0 flex-1 text-left cursor-pointer';
    textCol.addEventListener('click', () => openDetailForPin(item));

    const titleEl = document.createElement('p');
    titleEl.className =
      'text-xs font-bold text-[var(--text-primary)] leading-snug truncate';
    titleEl.textContent = item.title;
    textCol.appendChild(titleEl);

    if (item.author) {
      const authorEl = document.createElement('p');
      authorEl.className = 'text-[11px] font-semibold text-[var(--text-muted)] truncate';
      authorEl.textContent = item.author;
      textCol.appendChild(authorEl);
    }

    // Tombol titik tiga ("···") ala Pinterest di kanan bawah kartu
    const moreBtn = document.createElement('button');
    moreBtn.type = 'button';
    moreBtn.className =
      'w-8 h-8 rounded-full inline-flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-muted)] shrink-0 cursor-pointer transition-colors';
    moreBtn.setAttribute('aria-label', `Opsi lainnya untuk ${item.title}`);
    moreBtn.appendChild(createIcon('moreHorizontal', 18));
    moreBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      openPinActionSheet({
        item,
        searchQuery: currentQuery,
        showToast,
        onSeeMore: (_target, kw) => {
          queryInput.value = kw;
          runSearch({ append: false });
        },
        onHideItem: removeHiddenItemFromGrid,
        onSelectForZip: (target) => toggleImageSelection(target),
        isZipSelected: (id) => selectedImages.includes(id),
        onOpenCollage: () =>
          openSavedCollectionModal({ showToast, onOpenPin: openDetailForPin }),
      });
    });

    foot.append(textCol, moreBtn);
    card.append(mediaBox, foot);

    if (!checkboxesById.has(item.id)) checkboxesById.set(item.id, []);
    checkboxesById.get(item.id).push(cb);
    if (!cardsById.has(item.id)) cardsById.set(item.id, []);
    cardsById.get(item.id).push(card);

    return card;
  };

  const runSearch = async ({ append = false } = {}) => {
    const cleanQuery = queryInput.value.trim();
    if (!cleanQuery) {
      statusSlot.innerHTML = '';
      statusSlot.appendChild(
        createInfoErrorBox('Silakan masukkan kata kunci pencarian terlebih dahulu.', '', null, showToast)
      );
      queryInput.focus();
      return;
    }
    if (isSearching) return;

    isSearching = true;
    currentQuery = cleanQuery;
    searchBtn.disabled = true;
    loadMoreBtn.disabled = true;
    searchBtnTxt.textContent = append ? 'Cari' : 'Mencari...';
    if (append) lmTxt.textContent = 'Memuat...';

    if (!append) {
      loadedItems = [];
      selectedImages = [];
      itemById.clear();
      checkboxesById.clear();
      cardsById.clear();
      gridContainer.innerHTML = '';
      debugSlot.innerHTML = '';
      loadMoreWrap.classList.add('hidden');
      stickyZipBar.classList.add('hidden');
      selectionBar.classList.add('hidden');
      statusSlot.innerHTML = '';
      statusSlot.appendChild(createPinterestSkeletonGrid());
      syncSelectionUI();
    }

    try {
      const url = `${PINTEREST_API_BASE}?query=${encodeURIComponent(currentQuery)}&limit=20`;
      const rawJson = await fetchJson(url);
      lastRawJson = rawJson;
      const newItems = parsePinterestImages(rawJson);

      statusSlot.innerHTML = '';

      if (newItems.length === 0 && !append) {
        statusSlot.appendChild(
          createInfoErrorBox(
            `Tidak ditemukan gambar untuk kata kunci "${currentQuery}".`,
            'Coba gunakan kata kunci yang lebih umum atau berbeda.',
            rawJson,
            showToast
          )
        );
        return;
      }

      if (newItems.length === 0 && append) {
        showToast('Tidak ada gambar tambahan lagi.');
        return;
      }

      const uniqueNewItems = append
        ? newItems.filter((item) => !itemById.has(item.id))
        : newItems;

      if (uniqueNewItems.length === 0 && append) {
        showToast('Semua gambar dari muatan ini sudah ditampilkan.');
        return;
      }

      uniqueNewItems.forEach((item) => {
        loadedItems.push(item);
        itemById.set(item.id, item);
        gridContainer.appendChild(createImageCard(item));
      });

      selectionBar.classList.remove('hidden');
      selectionBar.classList.add('flex');
      loadMoreWrap.classList.remove('hidden');
      stickyZipBar.classList.remove('hidden');
      syncSelectionUI();

      debugSlot.innerHTML = '';
      debugSlot.appendChild(createInfoDebugAccordion(lastRawJson, false, showToast));
    } catch (err) {
      if (!append) {
        statusSlot.innerHTML = '';
        statusSlot.appendChild(
          createInfoErrorBox(
            err instanceof ApiError ? err.message : 'Gagal mencari gambar Pinterest.',
            'Periksa koneksi internet Anda dan coba lagi.',
            err instanceof ApiError ? err.raw : null,
            showToast
          )
        );
      } else {
        showToast('Gagal memuat gambar tambahan', 'error');
      }
    } finally {
      isSearching = false;
      searchBtn.disabled = false;
      loadMoreBtn.disabled = false;
      searchBtnTxt.textContent = 'Cari';
      lmTxt.textContent = 'Muat Lebih Banyak';
    }
  };

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    runSearch({ append: false });
  });

  loadMoreBtn.addEventListener('click', () => {
    if (currentQuery) runSearch({ append: true });
  });

  selectAllBtn.addEventListener('click', () => {
    const uniqueIds = Array.from(new Set(loadedItems.map((it) => it.id)));
    selectedImages = uniqueIds;
    syncSelectionUI();
    showToast(`${uniqueIds.length} gambar dipilih`);
  });

  clearSelectionBtn.addEventListener('click', () => {
    selectedImages = [];
    syncSelectionUI();
  });

  downloadZipBtn.addEventListener('click', async () => {
    if (isZipping || selectedImages.length === 0) return;

    isZipping = true;
    syncSelectionUI();
    dzTxt.textContent = 'Menyiapkan ZIP...';
    zipProgressWrap.classList.remove('hidden');
    zipProgressTxt.textContent = `Memproses ZIP (0/${selectedImages.length})...`;
    zipFill.style.width = '5%';

    try {
      const JSZip = await ensureJsZip();
      const zip = new JSZip();
      const total = selectedImages.length;
      let addedCount = 0;
      let skippedCount = 0;

      for (let i = 0; i < total; i++) {
        const id = selectedImages[i];
        const item = itemById.get(id);
        zipProgressTxt.textContent = `Memproses ZIP (${i + 1}/${total})...`;
        zipFill.style.width = `${Math.max(8, Math.round(((i + 1) / total) * 85))}%`;

        if (!item) {
          skippedCount += 1;
          continue;
        }

        const blob = await fetchImageAsBlob(item.image_url);
        if (!blob) {
          skippedCount += 1;
          continue;
        }

        addedCount += 1;
        zip.file(`pinterest_${addedCount}.jpg`, blob);
      }

      if (addedCount === 0) {
        showToast(
          'Semua gambar yang dipilih diblokir CORS atau gagal diunduh.',
          'error'
        );
        return;
      }

      zipProgressTxt.textContent = 'Mengompres file ZIP...';
      zipFill.style.width = '95%';

      const zipBlob = await zip.generateAsync({ type: 'blob' });
      const blobUrl = URL.createObjectURL(zipBlob);
      const slug =
        currentQuery
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-|-$/g, '') || 'images';

      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = `pinterest-${slug}-${addedCount}.zip`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(blobUrl), 6000);

      zipFill.style.width = '100%';
      showToast(
        skippedCount > 0
          ? `ZIP diunduh (${addedCount} berhasil, ${skippedCount} dilewati)`
          : `ZIP berhasil diunduh (${addedCount} gambar)`
      );
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Gagal membuat file ZIP.',
        'error'
      );
    } finally {
      isZipping = false;
      dzTxt.textContent = 'Download Semua Terpilih (ZIP)';
      zipProgressWrap.classList.add('hidden');
      zipFill.style.width = '0%';
      syncSelectionUI();
    }
  });

  resultArea.append(statusSlot, gridContainer, loadMoreWrap, stickyZipBar, debugSlot);
  wrap.appendChild(resultArea);
  return wrap;
}
