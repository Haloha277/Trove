import { createIcon } from '../icons.js';
import { ApiError, fetchJson, sanitizeHttpUrl } from '../api.js';
import { PINTEREST_API_BASE, parsePinterestImages } from '../downloader/pinterest.js';
import {
  getCollagePins,
  getHiddenPinIds,
  getSavedPins,
  makeImagePinInteractive,
  openPinActionSheet,
  openPinDetailModal,
  openSavedCollectionModal,
} from '../components/pin-viewer.js';
import { createInfoDebugAccordion, createInfoErrorBox, createSourceBar } from './shared.js';

/**
 * Preview / V2 Backend Base URL — terisolasi agar mudah dipromosikan ke production URL.
 */
export const RANDOM_ANIME_API_BASE =
  'https://trove-anime-studio-api-git-feature-rand-ce9cdc-bala-s-projects3.vercel.app';

const DEFAULT_STOIC_THEMES = [
  { id: 'discipline', label: 'Discipline & Growth' },
  { id: 'self_control', label: 'Self-Control & Composure' },
  { id: 'resilience', label: 'Resilience & Adversity' },
  { id: 'existentialism', label: 'Existentialism & Meaning' },
  { id: 'wisdom', label: 'Wisdom & Reflection' },
];

const STOIC_THEME_KEYWORDS = {
  discipline: ['miyamoto musashi vagabond', 'anime training discipline aesthetic', 'samurai focus art'],
  self_control: ['stoic calm anime', 'vinland saga thorfinn', 'zen warrior minimal anime'],
  resilience: ['guts berserk stoic', 'anime perseverance aesthetic', 'lone warrior rain anime'],
  existentialism: ['existential anime aesthetic', 'solitude night anime art', 'cyberpunk philosophical anime'],
  wisdom: ['stoic philosophy quotes anime', 'monk sage anime art', 'mushishi calm aesthetic'],
};

const FORMAT_LABELS = {
  TV: 'TV Series',
  TV_SHORT: 'TV Short',
  MOVIE: 'Movie',
  SPECIAL: 'Special',
  OVA: 'OVA',
  ONA: 'ONA',
  MUSIC: 'Music',
};

const STATUS_LABELS = {
  FINISHED: 'Selesai',
  RELEASING: 'Sedang Tayang',
  current: 'Sedang Tayang',
  finished: 'Selesai',
  NOT_YET_RELEASED: 'Belum Tayang',
  upcoming: 'Segera Tayang',
  CANCELLED: 'Dibatalkan',
  HIATUS: 'Hiatus',
};

const MAX_EXCLUDE_KEYS = 45;
const MAX_PINTEREST_CACHE_ENTRIES = 20;

function sanitizeSynopsis(rawHtml) {
  if (typeof rawHtml !== 'string' || !rawHtml.trim()) {
    return 'Sinopsis belum tersedia untuk judul ini.';
  }
  const withBreaks = rawHtml
    .replace(/<\s*br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n\n');
  let plain = withBreaks;
  try {
    if (typeof DOMParser !== 'undefined') {
      const doc = new DOMParser().parseFromString(withBreaks, 'text/html');
      plain = doc.body?.textContent || withBreaks;
    } else {
      plain = withBreaks.replace(/<[^>]+>/g, '');
    }
  } catch {
    plain = withBreaks.replace(/<[^>]+>/g, '');
  }
  const cleaned = plain
    .replace(/\r\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  return cleaned || 'Sinopsis belum tersedia untuk judul ini.';
}

function getAnimeKey(item) {
  if (!item || typeof item !== 'object') return '';
  if (typeof item.key === 'string' && item.key.trim()) return item.key.trim();
  const src = typeof item.source === 'string' ? item.source.trim().toLowerCase() : 'anime';
  const id = item.id != null ? String(item.id).trim() : '';
  return id ? `${src}:${id}` : '';
}

function getDisplayTitle(item) {
  if (!item || typeof item !== 'object') return 'Tanpa Judul';
  if (typeof item.displayTitle === 'string' && item.displayTitle.trim()) {
    return item.displayTitle.trim();
  }
  const t = item.title;
  if (typeof t === 'string' && t.trim()) return t.trim();
  if (t && typeof t === 'object') {
    return (t.english || t.canonical || t.romaji || t.native || 'Tanpa Judul').trim();
  }
  return 'Tanpa Judul';
}

function getSubtitleTitle(item, primaryTitle) {
  const t = item?.title;
  if (!t || typeof t !== 'object') return '';
  const candidates = [t.romaji, t.native, t.canonical].filter(
    (s) => typeof s === 'string' && s.trim() && s.trim().toLowerCase() !== primaryTitle.toLowerCase()
  );
  return candidates[0] || '';
}

function getReleaseYear(item) {
  if (item?.seasonYear) return String(item.seasonYear);
  if (typeof item?.startDate === 'string' && /^\d{4}/.test(item.startDate)) {
    return item.startDate.slice(0, 4);
  }
  return '';
}

function getScoreText(item) {
  if (typeof item?.averageScore === 'number' && Number.isFinite(item.averageScore)) {
    return `${Math.round(item.averageScore)}/100`;
  }
  if (typeof item?.averageRating === 'number' && Number.isFinite(item.averageRating)) {
    return `${Math.round(item.averageRating)}/100`;
  }
  return '';
}

function getSourceLabel(source) {
  const s = String(source || '').toLowerCase();
  if (s === 'anilist') return 'AniList';
  if (s === 'kitsu') return 'Kitsu';
  return source ? String(source) : 'Trove Anime API';
}

function extractThemeNames(item) {
  if (!Array.isArray(item?.themes)) return [];
  const names = [];
  for (const entry of item.themes) {
    if (typeof entry === 'string' && entry.trim()) {
      names.push(entry.trim());
    } else if (entry && typeof entry === 'object' && typeof entry.name === 'string' && entry.name.trim()) {
      names.push(entry.name.trim());
    }
  }
  return names;
}

function normalizeAnimeResults(rawJson) {
  if (!rawJson || typeof rawJson !== 'object') return [];
  const list = Array.isArray(rawJson.results) ? [...rawJson.results] : [];
  if (rawJson.picked && typeof rawJson.picked === 'object') {
    const pickedKey = getAnimeKey(rawJson.picked);
    if (pickedKey && !list.some((it) => getAnimeKey(it) === pickedKey)) {
      list.unshift(rawJson.picked);
    }
  }
  const deduped = [];
  const seen = new Set();
  for (const item of list) {
    if (!item || typeof item !== 'object') continue;
    const key = getAnimeKey(item) || getDisplayTitle(item);
    if (seen.has(key)) continue;
    seen.add(key);
    deduped.push(item);
  }
  return deduped;
}

function deduplicatePinterestPins(items) {
  const hiddenSet = new Set(getHiddenPinIds());
  const seenIds = new Set();
  const seenUrls = new Set();
  const clean = [];
  for (const item of items) {
    if (!item || !item.image_url) continue;
    const safeImg = sanitizeHttpUrl(item.image_url);
    if (!safeImg) continue;
    if (hiddenSet.has(item.id) || seenIds.has(item.id) || seenUrls.has(safeImg)) continue;
    seenIds.add(item.id);
    seenUrls.add(safeImg);
    clean.push({
      ...item,
      image_url: safeImg,
      original_url: sanitizeHttpUrl(item.original_url) || safeImg,
    });
  }
  return clean;
}

function createNormalSkeleton() {
  const card = document.createElement('div');
  card.className = 'trove-surface rounded-2xl p-5 sm:p-6 trove-fade-in';
  card.setAttribute('role', 'status');
  card.setAttribute('aria-label', 'Memuat anime acak...');

  const grid = document.createElement('div');
  grid.className = 'grid grid-cols-1 md:grid-cols-[240px_1fr] gap-5 items-start';

  const poster = document.createElement('div');
  poster.className =
    'trove-skeleton aspect-[2/3] w-full max-w-[240px] mx-auto md:mx-0 rounded-xl border-2 border-[var(--border-ink)]';

  const right = document.createElement('div');
  right.className = 'flex flex-col gap-3';
  const title = document.createElement('div');
  title.className = 'trove-skeleton h-8 w-3/4 rounded-lg';
  const chips = document.createElement('div');
  chips.className = 'flex flex-wrap gap-2';
  for (let i = 0; i < 4; i++) {
    const c = document.createElement('div');
    c.className = 'trove-skeleton h-6 w-20 rounded-md';
    chips.appendChild(c);
  }
  const p1 = document.createElement('div');
  p1.className = 'trove-skeleton h-4 w-full rounded';
  const p2 = document.createElement('div');
  p2.className = 'trove-skeleton h-4 w-11/12 rounded';
  const p3 = document.createElement('div');
  p3.className = 'trove-skeleton h-4 w-4/5 rounded';
  const btns = document.createElement('div');
  btns.className = 'flex gap-3 pt-2';
  const b1 = document.createElement('div');
  b1.className = 'trove-skeleton h-11 w-40 rounded-xl';
  const b2 = document.createElement('div');
  b2.className = 'trove-skeleton h-11 w-36 rounded-xl';
  btns.append(b1, b2);

  right.append(title, chips, p1, p2, p3, btns);
  grid.append(poster, right);
  card.appendChild(grid);
  return card;
}

function createMasonrySkeleton(count = 6) {
  const grid = document.createElement('div');
  grid.className = 'columns-2 sm:columns-3 lg:columns-4 gap-3 sm:gap-4 trove-fade-in';
  grid.setAttribute('role', 'status');
  grid.setAttribute('aria-label', 'Memuat galeri Pinterest...');
  const heights = ['aspect-[3/4]', 'aspect-square', 'aspect-[2/3]', 'aspect-[4/5]'];
  for (let i = 0; i < count; i++) {
    const card = document.createElement('div');
    card.className =
      'break-inside-avoid mb-3 sm:mb-4 rounded-2xl border-2 border-[var(--border-ink)] bg-[var(--bg-surface)] p-2 flex flex-col gap-2';
    const img = document.createElement('div');
    img.className = `trove-skeleton ${heights[i % heights.length]} w-full rounded-xl`;
    const line = document.createElement('div');
    line.className = 'trove-skeleton h-3.5 w-3/4 rounded';
    card.append(img, line);
    grid.appendChild(card);
  }
  return grid;
}

function createPosterElement(item, showToast) {
  const frame = document.createElement('div');
  frame.className =
    'trove-media-cover aspect-[2/3] w-full max-w-[260px] mx-auto md:mx-0 rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-surface-muted)] shadow-[4px_4px_0_0_var(--shadow-ink)] overflow-hidden flex items-center justify-center shrink-0';

  const title = getDisplayTitle(item);
  const posterUrl = sanitizeHttpUrl(item.posterImage || item.coverImage || item.bannerImage);

  const renderFallback = () => {
    frame.innerHTML = '';
    const fb = document.createElement('div');
    fb.className =
      'w-full h-full flex flex-col items-center justify-center gap-2 p-4 text-center text-[var(--text-muted)]';
    fb.appendChild(createIcon('image', 28));
    const txt = document.createElement('span');
    txt.className = 'text-xs font-bold leading-snug line-clamp-3';
    txt.textContent = title;
    fb.appendChild(txt);
    frame.appendChild(fb);
  };

  if (!posterUrl) {
    renderFallback();
    return frame;
  }

  const img = document.createElement('img');
  img.src = posterUrl;
  img.alt = `Poster ${title}`;
  img.loading = 'lazy';
  img.decoding = 'async';
  img.referrerPolicy = 'no-referrer';
  img.className = 'w-full h-full object-cover block';
  img.addEventListener('error', renderFallback);
  makeImagePinInteractive(
    img,
    {
      id: `anime-v2-${getAnimeKey(item) || title}`,
      title,
      image_url: posterUrl,
      original_url: sanitizeHttpUrl(item.sourceUrl) || posterUrl,
      author: getSourceLabel(item.source),
    },
    { searchQuery: `${title} anime poster`, showToast }
  );
  frame.appendChild(img);
  return frame;
}

/**
 * Random Anime V2 — Mode Normal & Mode Stoicism (Trove Anime API V2 + Pinterest Search)
 */
export function renderRandomAnimeV2Tool({ initialParams = {}, showToast } = {}) {
  const root = document.createElement('div');
  root.className = 'flex flex-col gap-5 trove-fade-in';

  /** @type {Map<string, { raw: any, items: any[] }>} */
  const pinterestCache = new Map();

  const state = {
    activeMode: initialParams.mode === 'stoicism' ? 'stoicism' : 'normal',
    activeTheme:
      typeof initialParams.theme === 'string' && initialParams.theme.trim()
        ? initialParams.theme.trim()
        : 'self_control',
    themeOptions: [...DEFAULT_STOIC_THEMES],
    animeResults: [],
    currentAnimeIndex: 0,
    seenAnimeKeys: new Set(),
    lastAnimeRaw: null,
    providers: [],
    degraded: false,
    animeLoading: false,
    animeError: null,
    pinterestResults: [],
    pinterestLastRaw: null,
    searchQuery: '',
    pinterestLoading: false,
    pinterestError: null,
  };

  let animeReqSeq = 0;
  let pinterestReqSeq = 0;
  let disposed = false;

  const cleanup = () => {
    disposed = true;
    window.removeEventListener('trove:route-change', cleanup);
  };
  window.addEventListener('trove:route-change', cleanup);

  // --------------------------------------------------------------------------
  // Top Control Bar: Mode Selector + Status / Collection Shortcut
  // --------------------------------------------------------------------------
  const controlBar = document.createElement('div');
  controlBar.className =
    'trove-surface rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3';

  const modeGroup = document.createElement('div');
  modeGroup.className = 'flex flex-wrap items-center gap-2';
  modeGroup.setAttribute('role', 'tablist');
  modeGroup.setAttribute('aria-label', 'Pilih Mode Random Anime');

  const createModeTab = (modeId, label, iconName) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.role = 'tab';
    btn.dataset.mode = modeId;
    btn.className =
      'inline-flex items-center gap-2 px-4 min-h-[42px] rounded-xl border-2 border-[var(--border-ink)] text-xs sm:text-sm font-extrabold transition-all cursor-pointer';
    btn.appendChild(createIcon(iconName, 16));
    const span = document.createElement('span');
    span.textContent = label;
    btn.appendChild(span);
    return btn;
  };

  const normalTabBtn = createModeTab('normal', 'Mode Normal', 'sparkles');
  const stoicTabBtn = createModeTab('stoicism', 'Mode Stoicism', 'compass');
  modeGroup.append(normalTabBtn, stoicTabBtn);

  const metaControls = document.createElement('div');
  metaControls.className = 'flex items-center gap-2 flex-wrap';

  const collectionBtn = document.createElement('button');
  collectionBtn.type = 'button';
  collectionBtn.className =
    'inline-flex items-center gap-1.5 px-3 min-h-[38px] rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-surface)] hover:bg-[var(--pop-yellow)] hover:text-[#111111] text-xs font-extrabold transition-colors cursor-pointer';
  collectionBtn.appendChild(createIcon('bookmark', 14));
  const collectionCountTxt = document.createElement('span');
  const updateCollectionBadge = () => {
    const total = getSavedPins().length + getCollagePins().length;
    collectionCountTxt.textContent = total > 0 ? `Koleksi (${total})` : 'Koleksi';
  };
  updateCollectionBadge();
  collectionBtn.appendChild(collectionCountTxt);
  collectionBtn.addEventListener('click', () => {
    openSavedCollectionModal({
      showToast,
      onOpenPin: (pin) => {
        openPinDetailModal({
          item: pin,
          relatedItems: state.pinterestResults,
          searchQuery: state.searchQuery,
          showToast,
          onStateSync: updateCollectionBadge,
        });
      },
    });
  });

  const providerBadge = document.createElement('span');
  providerBadge.className =
    'text-[11px] font-bold px-2.5 py-1 rounded-lg border border-[var(--border-ink)]/30 bg-[var(--bg-surface-muted)] text-[var(--text-secondary)]';
  providerBadge.textContent = 'Sumber: Trove Anime API V2';

  metaControls.append(providerBadge, collectionBtn);
  controlBar.append(modeGroup, metaControls);

  // Content stage
  const stage = document.createElement('div');
  stage.className = 'flex flex-col gap-5';

  root.append(controlBar, stage);

  const syncModeTabs = () => {
    [normalTabBtn, stoicTabBtn].forEach((btn) => {
      const isActive = btn.dataset.mode === state.activeMode;
      btn.setAttribute('aria-selected', isActive ? 'true' : 'false');
      if (isActive) {
        btn.classList.add(
          'bg-[var(--pop-yellow)]',
          'text-[#111111]',
          'shadow-[3px_3px_0_0_var(--shadow-ink)]'
        );
        btn.classList.remove('bg-[var(--bg-surface)]', 'text-[var(--text-primary)]');
      } else {
        btn.classList.remove(
          'bg-[var(--pop-yellow)]',
          'text-[#111111]',
          'shadow-[3px_3px_0_0_var(--shadow-ink)]'
        );
        btn.classList.add('bg-[var(--bg-surface)]', 'text-[var(--text-primary)]');
      }
    });

    if (state.providers.length > 0) {
      const listTxt = state.providers.map(getSourceLabel).join(' · ');
      providerBadge.textContent =
        state.activeMode === 'stoicism'
          ? `Sumber: ${listTxt} · Pinterest`
          : `Sumber: ${listTxt}`;
    } else {
      providerBadge.textContent =
        state.activeMode === 'stoicism'
          ? 'Sumber: Trove Anime API V2 · Pinterest'
          : 'Sumber: Trove Anime API V2';
    }
  };

  // --------------------------------------------------------------------------
  // Data Fetching: Trove Anime V2
  // --------------------------------------------------------------------------
  const markSeen = (item) => {
    const key = getAnimeKey(item);
    if (key) state.seenAnimeKeys.add(key);
  };

  const getCurrentAnime = () => {
    if (!state.animeResults.length) return null;
    const idx = Math.min(Math.max(0, state.currentAnimeIndex), state.animeResults.length - 1);
    return state.animeResults[idx] || null;
  };

  async function fetchAnimeBatch({ mode = state.activeMode, theme = state.activeTheme, useExclude = false, allowResetOnEmpty = true } = {}) {
    const seq = ++animeReqSeq;
    state.animeLoading = true;
    state.animeError = null;
    renderStage();

    try {
      const params = new URLSearchParams();
      params.set('mode', mode);
      params.set('limit', '10');
      if (mode === 'stoicism' && theme) {
        params.set('theme', theme);
      }
      if (useExclude && state.seenAnimeKeys.size > 0) {
        const recentKeys = Array.from(state.seenAnimeKeys).slice(-MAX_EXCLUDE_KEYS);
        if (recentKeys.length > 0) {
          params.set('exclude', recentKeys.join(','));
        }
      }

      const url = `${RANDOM_ANIME_API_BASE}/api/random/anime?${params.toString()}`;
      const raw = await fetchJson(url, { timeoutMs: 20000 });
      if (disposed || seq !== animeReqSeq) return;

      if (Array.isArray(raw?.themeOptions) && raw.themeOptions.length > 0) {
        state.themeOptions = raw.themeOptions
          .filter((opt) => opt && typeof opt.id === 'string' && typeof opt.label === 'string')
          .map((opt) => ({ id: opt.id, label: opt.label }));
      }
      if (Array.isArray(raw?.providers)) {
        state.providers = raw.providers.filter((p) => typeof p === 'string');
      }
      state.degraded = Boolean(raw?.degraded);
      state.lastAnimeRaw = raw;

      const items = normalizeAnimeResults(raw);
      if (items.length === 0 && useExclude && allowResetOnEmpty && state.seenAnimeKeys.size > 0) {
        state.seenAnimeKeys.clear();
        showToast?.('Semua anime batch sebelumnya sudah dilihat, memulai rotasi baru.');
        return fetchAnimeBatch({ mode, theme, useExclude: false, allowResetOnEmpty: false });
      }

      if (items.length === 0) {
        state.animeResults = [];
        state.currentAnimeIndex = 0;
        state.animeError = 'Tidak ada data anime yang ditemukan dari server saat ini.';
      } else {
        state.animeResults = items;
        // Pilih item pertama yang belum pernah dilihat jika tersedia
        let startIdx = items.findIndex((it) => !state.seenAnimeKeys.has(getAnimeKey(it)));
        if (startIdx < 0) startIdx = 0;
        state.currentAnimeIndex = startIdx;
        markSeen(items[startIdx]);
      }
    } catch (err) {
      if (disposed || seq !== animeReqSeq) return;
      state.animeError =
        err instanceof ApiError
          ? err.message
          : err instanceof Error
            ? err.message
            : 'Gagal memuat rekomendasi anime. Periksa koneksi lalu coba lagi.';
      state.lastAnimeRaw = err instanceof ApiError ? err.raw : null;
    } finally {
      if (!disposed && seq === animeReqSeq) {
        state.animeLoading = false;
        syncModeTabs();
        renderStage();
      }
    }
  }

  // --------------------------------------------------------------------------
  // Data Fetching: Pinterest Visual Search (Mode Stoicism)
  // --------------------------------------------------------------------------
  async function fetchPinterestStoic(queryText, { forceRefresh = false } = {}) {
    const cleanQuery = (queryText || '').trim();
    if (!cleanQuery) return;
    state.searchQuery = cleanQuery;

    if (!forceRefresh && pinterestCache.has(cleanQuery.toLowerCase())) {
      const cached = pinterestCache.get(cleanQuery.toLowerCase());
      state.pinterestLastRaw = cached.raw;
      state.pinterestResults = deduplicatePinterestPins(cached.items);
      state.pinterestError = null;
      state.pinterestLoading = false;
      renderStage();
      return;
    }

    const seq = ++pinterestReqSeq;
    state.pinterestLoading = true;
    state.pinterestError = null;
    renderStage();

    try {
      const url = `${PINTEREST_API_BASE}?query=${encodeURIComponent(cleanQuery)}&limit=20`;
      const raw = await fetchJson(url, { timeoutMs: 20000 });
      if (disposed || seq !== pinterestReqSeq) return;

      state.pinterestLastRaw = raw;
      const parsed = parsePinterestImages(raw);
      const deduped = deduplicatePinterestPins(parsed);

      if (pinterestCache.size >= MAX_PINTEREST_CACHE_ENTRIES) {
        const oldestKey = pinterestCache.keys().next().value;
        if (oldestKey) pinterestCache.delete(oldestKey);
      }
      pinterestCache.set(cleanQuery.toLowerCase(), { raw, items: deduped });

      state.pinterestResults = deduped;
      state.pinterestError = null;
    } catch (err) {
      if (disposed || seq !== pinterestReqSeq) return;
      state.pinterestError =
        err instanceof ApiError
          ? err.message
          : 'Gagal mengambil gambar Pinterest. Coba kata kunci lain atau muat ulang.';
      state.pinterestLastRaw = err instanceof ApiError ? err.raw : null;
      state.pinterestResults = [];
    } finally {
      if (!disposed && seq === pinterestReqSeq) {
        state.pinterestLoading = false;
        renderStage();
      }
    }
  }

  // --------------------------------------------------------------------------
  // Actions: Normal Cycling & Theme Switching
  // --------------------------------------------------------------------------
  const handleNextAnime = () => {
    if (state.animeLoading) return;
    const total = state.animeResults.length;
    if (total === 0) {
      fetchAnimeBatch({ mode: state.activeMode, theme: state.activeTheme, useExclude: true });
      return;
    }
    // Cari index berikutnya yang belum masuk seenAnimeKeys
    let nextIdx = -1;
    for (let offset = 1; offset < total; offset++) {
      const candidateIdx = (state.currentAnimeIndex + offset) % total;
      const key = getAnimeKey(state.animeResults[candidateIdx]);
      if (!key || !state.seenAnimeKeys.has(key)) {
        nextIdx = candidateIdx;
        break;
      }
    }
    if (nextIdx !== -1) {
      state.currentAnimeIndex = nextIdx;
      markSeen(state.animeResults[nextIdx]);
      renderStage();
    } else {
      // Semua anime di batch saat ini sudah dilihat -> fetch batch baru dengan exclude
      fetchAnimeBatch({ mode: state.activeMode, theme: state.activeTheme, useExclude: true });
    }
  };

  const handleFreshRandom = () => {
    if (state.animeLoading) return;
    fetchAnimeBatch({ mode: state.activeMode, theme: state.activeTheme, useExclude: true });
  };

  const switchMode = (newMode) => {
    if (newMode === state.activeMode) return;
    state.activeMode = newMode;
    syncModeTabs();
    fetchAnimeBatch({ mode: newMode, theme: state.activeTheme, useExclude: false });
    if (newMode === 'stoicism') {
      const defaultKw = (STOIC_THEME_KEYWORDS[state.activeTheme] || STOIC_THEME_KEYWORDS.self_control)[0];
      fetchPinterestStoic(defaultKw);
    }
  };

  const switchTheme = (themeId) => {
    if (!themeId || themeId === state.activeTheme) return;
    state.activeTheme = themeId;
    fetchAnimeBatch({ mode: 'stoicism', theme: themeId, useExclude: false });
    const defaultKw = (STOIC_THEME_KEYWORDS[themeId] || STOIC_THEME_KEYWORDS.self_control)[0];
    fetchPinterestStoic(defaultKw);
  };

  normalTabBtn.addEventListener('click', () => switchMode('normal'));
  stoicTabBtn.addEventListener('click', () => switchMode('stoicism'));

  // --------------------------------------------------------------------------
  // Renderers: Mode Normal & Mode Stoicism
  // --------------------------------------------------------------------------
  function buildAnimeDetailCard(item, { isStoicism = false } = {}) {
    const card = document.createElement('article');
    card.className = 'trove-surface rounded-2xl p-5 sm:p-6 trove-fade-in flex flex-col gap-5';

    const grid = document.createElement('div');
    grid.className = 'grid grid-cols-1 md:grid-cols-[240px_1fr] gap-5 sm:gap-6 items-start';

    const poster = createPosterElement(item, showToast);

    const infoCol = document.createElement('div');
    infoCol.className = 'flex flex-col gap-3.5 min-w-0';

    // Heading + subtitle
    const titleBlock = document.createElement('div');
    const title = getDisplayTitle(item);
    const h2 = document.createElement('h2');
    h2.className = 'text-xl sm:text-2xl font-extrabold tracking-tight leading-snug text-[var(--text-primary)]';
    h2.textContent = title;
    titleBlock.appendChild(h2);

    const sub = getSubtitleTitle(item, title);
    if (sub) {
      const subEl = document.createElement('p');
      subEl.className = 'text-xs sm:text-sm font-semibold text-[var(--text-secondary)] mt-0.5';
      subEl.textContent = sub;
      titleBlock.appendChild(subEl);
    }

    // Metadata Chips
    const metaRow = document.createElement('div');
    metaRow.className = 'flex flex-wrap items-center gap-2';

    const scoreTxt = getScoreText(item);
    if (scoreTxt) {
      const chip = document.createElement('span');
      chip.className =
        'inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border-2 border-[var(--border-ink)] bg-[var(--pop-yellow)] text-[#111111] text-xs font-extrabold';
      chip.appendChild(createIcon('star', 13));
      const t = document.createElement('span');
      t.textContent = scoreTxt;
      chip.appendChild(t);
      metaRow.appendChild(chip);
    }

    const year = getReleaseYear(item);
    const formatTxt = FORMAT_LABELS[item.format] || item.format || '';
    const statusTxt = STATUS_LABELS[item.status] || item.status || '';
    const epTxt = item.episodeCount ? `${item.episodeCount} Ep` : '';

    [year, formatTxt, statusTxt, epTxt].filter(Boolean).forEach((val) => {
      const pill = document.createElement('span');
      pill.className =
        'px-2.5 py-1 rounded-lg border border-[var(--border-ink)]/40 bg-[var(--bg-surface-muted)] text-xs font-bold text-[var(--text-primary)]';
      pill.textContent = val;
      metaRow.appendChild(pill);
    });

    const srcChip = document.createElement('span');
    srcChip.className =
      'px-2.5 py-1 rounded-lg border border-[var(--border-ink)]/40 bg-[var(--pop-blue)] text-[#111111] text-xs font-extrabold';
    srcChip.textContent = getSourceLabel(item.source);
    metaRow.appendChild(srcChip);

    // Stoicism relevance box when in Stoicism mode
    let stoicBox = null;
    if (isStoicism && item.stoicism) {
      stoicBox = document.createElement('div');
      stoicBox.className =
        'rounded-xl border-2 border-[var(--border-ink)] bg-[var(--pop-butter)]/35 p-3.5 flex flex-col gap-2';

      const stoicTop = document.createElement('div');
      stoicTop.className = 'flex flex-wrap items-center justify-between gap-2';

      const stoicTitle = document.createElement('span');
      stoicTitle.className = 'inline-flex items-center gap-1.5 text-xs font-extrabold text-[var(--text-primary)]';
      stoicTitle.appendChild(createIcon('shieldCheck', 15));
      const activeThemeObj = state.themeOptions.find(
        (opt) => opt.id === (item.stoicism.theme || state.activeTheme)
      );
      const stLbl = document.createElement('span');
      stLbl.textContent = `Relevansi Stoicism · ${activeThemeObj?.label || state.activeTheme}`;
      stoicTitle.appendChild(stLbl);

      const scoreBadge = document.createElement('span');
      scoreBadge.className =
        'px-2 py-0.5 rounded-md border border-[var(--border-ink)] bg-[var(--bg-surface)] text-[11px] font-extrabold tabular-nums';
      scoreBadge.textContent = `Skor Stoik: ${item.stoicism.score ?? '-'}`;
      stoicTop.append(stoicTitle, scoreBadge);
      stoicBox.appendChild(stoicTop);

      const evidenceList = Array.isArray(item.stoicism.evidence)
        ? item.stoicism.evidence.filter((e) => typeof e === 'string' && e.trim())
        : [];
      if (evidenceList.length > 0) {
        const evWrap = document.createElement('div');
        evWrap.className = 'flex flex-wrap items-center gap-1.5';
        const evCaption = document.createElement('span');
        evCaption.className = 'text-[11px] font-bold text-[var(--text-secondary)] mr-1';
        evCaption.textContent = 'Alasan kecocokan:';
        evWrap.appendChild(evCaption);
        evidenceList.forEach((ev) => {
          const badge = document.createElement('span');
          badge.className =
            'px-2 py-0.5 rounded-md border border-[var(--border-ink)]/40 bg-[var(--bg-surface)] text-[11px] font-bold';
          badge.textContent = ev;
          evWrap.appendChild(badge);
        });
        stoicBox.appendChild(evWrap);
      } else {
        const themeNames = extractThemeNames(item).slice(0, 3);
        const explain = document.createElement('p');
        explain.className = 'text-xs font-medium text-[var(--text-secondary)] leading-relaxed';
        explain.textContent =
          themeNames.length > 0
            ? `Dipilih untuk tema ${activeThemeObj?.label || state.activeTheme} dengan elemen cerita: ${themeNames.join(', ')}.`
            : `Direkomendasikan untuk tema ${activeThemeObj?.label || state.activeTheme} berdasarkan penelusuran katalog AniList.`;
        stoicBox.appendChild(explain);
      }
    }

    // Genres & Themes
    const genres = Array.isArray(item.genres) ? item.genres.filter((g) => typeof g === 'string') : [];
    const themeTags = extractThemeNames(item).slice(0, 5);
    const tagsRow = document.createElement('div');
    if (genres.length > 0 || themeTags.length > 0) {
      tagsRow.className = 'flex flex-wrap gap-1.5';
      genres.forEach((g) => {
        const tag = document.createElement('span');
        tag.className =
          'px-2.5 py-0.5 rounded-md border border-[var(--border-ink)] bg-[var(--bg-surface)] text-[11px] font-bold';
        tag.textContent = g;
        tagsRow.appendChild(tag);
      });
      themeTags.forEach((t) => {
        const tag = document.createElement('span');
        tag.className =
          'px-2.5 py-0.5 rounded-md border border-[var(--border-ink)]/30 bg-[var(--bg-surface-muted)] text-[11px] font-semibold text-[var(--text-secondary)]';
        tag.textContent = `#${t}`;
        tagsRow.appendChild(tag);
      });
    }

    // Synopsis with clean expand/collapse when long
    const synWrap = document.createElement('div');
    synWrap.className = 'flex flex-col gap-1.5';
    const fullSyn = sanitizeSynopsis(item.synopsis);
    const isLongSyn = fullSyn.length > 420;
    let expandedSyn = false;
    const synText = document.createElement('p');
    synText.className = 'text-xs sm:text-sm leading-relaxed text-[var(--text-secondary)] whitespace-pre-line';
    synText.textContent = isLongSyn ? `${fullSyn.slice(0, 420).trimEnd()}...` : fullSyn;
    synWrap.appendChild(synText);

    if (isLongSyn) {
      const toggleBtn = document.createElement('button');
      toggleBtn.type = 'button';
      toggleBtn.className =
        'self-start text-xs font-extrabold underline text-[var(--text-primary)] cursor-pointer';
      toggleBtn.textContent = 'Baca selengkapnya';
      toggleBtn.addEventListener('click', () => {
        expandedSyn = !expandedSyn;
        synText.textContent = expandedSyn ? fullSyn : `${fullSyn.slice(0, 420).trimEnd()}...`;
        toggleBtn.textContent = expandedSyn ? 'Ringkas sinopsis' : 'Baca selengkapnya';
      });
      synWrap.appendChild(toggleBtn);
    }

    // Action Buttons Row (NO fake stream/download buttons)
    const actions = document.createElement('div');
    actions.className = 'flex flex-wrap items-center gap-2.5 pt-2';

    const nextBtn = document.createElement('button');
    nextBtn.type = 'button';
    nextBtn.className = 'trove-btn trove-btn-primary text-xs sm:text-sm';
    nextBtn.appendChild(createIcon('arrowRight', 16));
    const nextLbl = document.createElement('span');
    nextLbl.textContent = `Anime Berikutnya (${state.currentAnimeIndex + 1}/${state.animeResults.length})`;
    nextBtn.appendChild(nextLbl);
    nextBtn.addEventListener('click', handleNextAnime);

    const rerollBtn = document.createElement('button');
    rerollBtn.type = 'button';
    rerollBtn.className = 'trove-btn trove-btn-secondary text-xs sm:text-sm';
    rerollBtn.appendChild(createIcon('refresh', 16));
    const rerollLbl = document.createElement('span');
    rerollLbl.textContent = 'Acak Lagi';
    rerollBtn.appendChild(rerollLbl);
    rerollBtn.addEventListener('click', handleFreshRandom);

    actions.append(nextBtn, rerollBtn);

    const safeSourceUrl = sanitizeHttpUrl(item.sourceUrl);
    if (safeSourceUrl) {
      const extLink = document.createElement('a');
      extLink.href = safeSourceUrl;
      extLink.target = '_blank';
      extLink.rel = 'noopener noreferrer';
      extLink.className = 'trove-btn trove-btn-secondary text-xs sm:text-sm';
      extLink.appendChild(createIcon('externalLink', 15));
      const extTxt = document.createElement('span');
      extTxt.textContent = `Buka di ${getSourceLabel(item.source)}`;
      extLink.appendChild(extTxt);
      actions.appendChild(extLink);
    }

    infoCol.append(titleBlock, metaRow);
    if (stoicBox) infoCol.appendChild(stoicBox);
    if (tagsRow.childNodes.length > 0) infoCol.appendChild(tagsRow);
    infoCol.append(synWrap, actions);

    grid.append(poster, infoCol);
    card.appendChild(grid);
    return card;
  }

  function renderNormalMode() {
    if (state.animeLoading) {
      stage.appendChild(createNormalSkeleton());
      return;
    }

    if (state.animeError) {
      const retryBtn = document.createElement('button');
      retryBtn.type = 'button';
      retryBtn.className = 'trove-btn trove-btn-primary text-xs';
      retryBtn.appendChild(createIcon('refresh', 15));
      const txt = document.createElement('span');
      txt.textContent = 'Coba Lagi';
      retryBtn.appendChild(txt);
      retryBtn.addEventListener('click', () =>
        fetchAnimeBatch({ mode: 'normal', useExclude: false })
      );
      stage.appendChild(
        createInfoErrorBox(
          state.animeError,
          'Endpoint V2 sempat gagal merespons. Tekan Coba Lagi untuk mengambil batch anime acak.',
          state.lastAnimeRaw,
          showToast,
          retryBtn
        )
      );
      return;
    }

    const current = getCurrentAnime();
    if (!current) {
      const emptyBtn = document.createElement('button');
      emptyBtn.type = 'button';
      emptyBtn.className = 'trove-btn trove-btn-primary text-xs';
      emptyBtn.textContent = 'Muat Anime Acak';
      emptyBtn.addEventListener('click', () =>
        fetchAnimeBatch({ mode: 'normal', useExclude: false })
      );
      stage.appendChild(
        createInfoErrorBox('Belum ada anime dimuat.', '', null, showToast, emptyBtn)
      );
      return;
    }

    if (state.degraded) {
      const warn = document.createElement('div');
      warn.className =
        'rounded-xl border-2 border-[var(--border-ink)] bg-[var(--pop-butter)] px-4 py-2.5 text-xs font-bold text-[#111111] flex items-center gap-2';
      warn.appendChild(createIcon('alert', 16, 'shrink-0'));
      const wTxt = document.createElement('span');
      wTxt.textContent =
        'Salah satu sumber metadata sedang lambat; hasil ditampilkan dari penyedia cadangan.';
      warn.appendChild(wTxt);
      stage.appendChild(warn);
    }

    stage.appendChild(buildAnimeDetailCard(current, { isStoicism: false }));
    stage.appendChild(createInfoDebugAccordion(state.lastAnimeRaw, false, showToast));
  }

  function renderPinterestGridSection() {
    const panel = document.createElement('section');
    panel.className = 'trove-surface rounded-2xl p-5 sm:p-6 flex flex-col gap-4';

    const header = document.createElement('div');
    header.className = 'flex flex-col sm:flex-row sm:items-center justify-between gap-2';

    const hLeft = document.createElement('div');
    const hTitle = document.createElement('h3');
    hTitle.className = 'text-base sm:text-lg font-extrabold flex items-center gap-2';
    hTitle.appendChild(createIcon('visualSearch', 18));
    const hSpan = document.createElement('span');
    hSpan.textContent = 'Galeri Visual & Quote Stoicism (Pinterest)';
    hTitle.appendChild(hSpan);

    const hDesc = document.createElement('p');
    hDesc.className = 'text-xs text-[var(--text-secondary)] mt-0.5';
    hDesc.textContent =
      'Klik gambar untuk melihat detail penuh, menyimpan ke koleksi, atau membuka pin asli di Pinterest.';
    hLeft.append(hTitle, hDesc);
    header.appendChild(hLeft);

    // Manual Search Form + Curated Keyword Chips
    const searchForm = document.createElement('form');
    searchForm.className = 'flex flex-col sm:flex-row gap-2.5';
    searchForm.noValidate = true;

    const searchInput = document.createElement('input');
    searchInput.type = 'search';
    searchInput.className = 'trove-input flex-1 text-sm';
    searchInput.placeholder =
      'Cari quote atau visual stoik (mis. Marcus Aurelius anime, Vagabond discipline)...';
    searchInput.value = state.searchQuery;
    searchInput.setAttribute('aria-label', 'Cari visual Stoicism di Pinterest');

    const searchBtn = document.createElement('button');
    searchBtn.type = 'submit';
    searchBtn.className = 'trove-btn trove-btn-primary text-xs sm:text-sm shrink-0 justify-center';
    searchBtn.appendChild(createIcon('search', 16));
    const sLbl = document.createElement('span');
    sLbl.textContent = 'Cari Visual';
    searchBtn.appendChild(sLbl);

    searchForm.append(searchInput, searchBtn);
    searchForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const q = searchInput.value.trim();
      if (!q) {
        showToast?.('Masukkan kata kunci pencarian Pinterest terlebih dahulu.');
        searchInput.focus();
        return;
      }
      fetchPinterestStoic(q);
    });

    const keywordChipsRow = document.createElement('div');
    keywordChipsRow.className = 'flex flex-wrap items-center gap-1.5';
    const kwPresetList =
      STOIC_THEME_KEYWORDS[state.activeTheme] || STOIC_THEME_KEYWORDS.self_control;
    kwPresetList.forEach((kw) => {
      const chip = document.createElement('button');
      chip.type = 'button';
      const active = state.searchQuery.toLowerCase() === kw.toLowerCase();
      chip.className = active
        ? 'px-3 py-1.5 rounded-lg border-2 border-[var(--border-ink)] bg-[var(--pop-yellow)] text-[#111111] text-xs font-extrabold cursor-pointer'
        : 'px-3 py-1.5 rounded-lg border border-[var(--border-ink)]/50 bg-[var(--bg-surface-muted)] hover:bg-[var(--bg-surface)] text-xs font-bold text-[var(--text-primary)] cursor-pointer transition-colors';
      chip.textContent = kw;
      chip.addEventListener('click', () => {
        searchInput.value = kw;
        fetchPinterestStoic(kw);
      });
      keywordChipsRow.appendChild(chip);
    });

    panel.append(header, searchForm, keywordChipsRow);

    if (state.pinterestLoading) {
      panel.appendChild(createMasonrySkeleton(6));
      return panel;
    }

    if (state.pinterestError) {
      const retryBtn = document.createElement('button');
      retryBtn.type = 'button';
      retryBtn.className = 'trove-btn trove-btn-primary text-xs';
      retryBtn.appendChild(createIcon('refresh', 14));
      const rTxt = document.createElement('span');
      rTxt.textContent = 'Muat Ulang Pinterest';
      retryBtn.appendChild(rTxt);
      retryBtn.addEventListener('click', () =>
        fetchPinterestStoic(state.searchQuery || kwPresetList[0], { forceRefresh: true })
      );
      panel.appendChild(
        createInfoErrorBox(state.pinterestError, '', state.pinterestLastRaw, showToast, retryBtn)
      );
      return panel;
    }

    const visiblePins = deduplicatePinterestPins(state.pinterestResults);
    if (visiblePins.length === 0) {
      const emptyBox = document.createElement('div');
      emptyBox.className =
        'rounded-xl border-2 border-dashed border-[var(--border-ink)]/40 bg-[var(--bg-surface-muted)] p-6 text-center flex flex-col items-center gap-2';
      emptyBox.appendChild(createIcon('image', 24, 'text-[var(--text-muted)]'));
      const p = document.createElement('p');
      p.className = 'text-xs sm:text-sm font-bold text-[var(--text-secondary)]';
      p.textContent = `Tidak ditemukan gambar Pinterest untuk "${state.searchQuery}". Coba kata kunci lain.`;
      emptyBox.appendChild(p);
      panel.appendChild(emptyBox);
      return panel;
    }

    const countRow = document.createElement('div');
    countRow.className = 'flex items-center justify-between gap-2 text-xs font-bold text-[var(--text-secondary)]';
    const countTxt = document.createElement('span');
    countTxt.textContent = `${visiblePins.length} visual untuk "${state.searchQuery}"`;
    const refreshPinsBtn = document.createElement('button');
    refreshPinsBtn.type = 'button';
    refreshPinsBtn.className = 'inline-flex items-center gap-1 hover:underline cursor-pointer';
    refreshPinsBtn.appendChild(createIcon('refresh', 13));
    const rpTxt = document.createElement('span');
    rpTxt.textContent = 'Segarkan';
    refreshPinsBtn.appendChild(rpTxt);
    refreshPinsBtn.addEventListener('click', () =>
      fetchPinterestStoic(state.searchQuery, { forceRefresh: true })
    );
    countRow.append(countTxt, refreshPinsBtn);
    panel.appendChild(countRow);

    const masonry = document.createElement('div');
    masonry.className = 'columns-2 sm:columns-3 lg:columns-4 gap-3 sm:gap-4';

    visiblePins.forEach((pin) => {
      const card = document.createElement('article');
      card.className =
        'break-inside-avoid mb-3 sm:mb-4 rounded-2xl border-2 border-[var(--border-ink)] bg-[var(--bg-canvas)] overflow-hidden shadow-[3px_3px_0_0_var(--shadow-ink)] flex flex-col';

      const imgBtn = document.createElement('button');
      imgBtn.type = 'button';
      imgBtn.className =
        'relative w-full bg-[var(--bg-surface-muted)] overflow-hidden block cursor-zoom-in text-left';
      const img = document.createElement('img');
      img.src = pin.image_url;
      img.alt = pin.title || 'Visual Stoicism Pinterest';
      img.loading = 'lazy';
      img.decoding = 'async';
      img.referrerPolicy = 'no-referrer';
      img.className = 'w-full h-auto object-cover block';

      img.addEventListener('error', () => {
        imgBtn.innerHTML = '';
        const fb = document.createElement('div');
        fb.className =
          'aspect-[3/4] w-full flex flex-col items-center justify-center gap-1.5 p-3 text-center text-[var(--text-muted)]';
        fb.appendChild(createIcon('image', 22));
        const msg = document.createElement('span');
        msg.className = 'text-[11px] font-bold';
        msg.textContent = 'Gambar gagal dimuat';
        fb.appendChild(msg);
        imgBtn.appendChild(fb);
      });

      imgBtn.appendChild(img);
      imgBtn.addEventListener('click', () => {
        openPinDetailModal({
          item: pin,
          relatedItems: visiblePins,
          searchQuery: state.searchQuery,
          showToast,
          onHideItem: () => {
            renderStage();
          },
          onStateSync: updateCollectionBadge,
        });
      });

      const body = document.createElement('div');
      body.className = 'p-2.5 flex flex-col gap-1.5 border-t border-[var(--border-ink)]/20';

      const titleEl = document.createElement('p');
      titleEl.className = 'text-xs font-bold leading-snug line-clamp-2 text-[var(--text-primary)]';
      titleEl.textContent = pin.title;

      const foot = document.createElement('div');
      foot.className = 'flex items-center justify-between gap-1.5 pt-0.5';

      const srcGroup = document.createElement('div');
      srcGroup.className = 'min-w-0 flex items-center gap-1.5 text-[11px] text-[var(--text-secondary)]';
      const authorEl = document.createElement('span');
      authorEl.className = 'truncate font-semibold';
      authorEl.textContent = pin.author ? `${pin.author} · Pinterest` : 'Pinterest';
      srcGroup.appendChild(authorEl);

      const rightBtns = document.createElement('div');
      rightBtns.className = 'flex items-center gap-1 shrink-0';

      const origLink = document.createElement('a');
      origLink.href = pin.original_url;
      origLink.target = '_blank';
      origLink.rel = 'noopener noreferrer';
      origLink.className =
        'w-7 h-7 rounded-lg inline-flex items-center justify-center hover:bg-[var(--bg-surface-muted)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]';
      origLink.setAttribute('aria-label', 'Buka pin asli di Pinterest');
      origLink.title = 'Buka di Pinterest';
      origLink.appendChild(createIcon('externalLink', 13));

      const moreBtn = document.createElement('button');
      moreBtn.type = 'button';
      moreBtn.className =
        'w-7 h-7 rounded-lg inline-flex items-center justify-center hover:bg-[var(--pop-yellow)] hover:text-[#111111] text-[var(--text-secondary)] cursor-pointer';
      moreBtn.setAttribute('aria-label', 'Opsi pin');
      moreBtn.appendChild(createIcon('moreHorizontal', 14));
      moreBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        openPinActionSheet({
          item: pin,
          searchQuery: state.searchQuery,
          showToast,
          onSeeMore: (q) => fetchPinterestStoic(q),
          onHideItem: () => renderStage(),
          onStateSync: updateCollectionBadge,
        });
      });

      rightBtns.append(origLink, moreBtn);
      foot.append(srcGroup, rightBtns);
      body.append(titleEl, foot);
      card.append(imgBtn, body);
      masonry.appendChild(card);
    });

    panel.append(masonry, createSourceBar('Sumber Visual: Pinterest Search API · Tanpa Pagination Palsu'));
    return panel;
  }

  function renderStoicismMode() {
    // Theme Filter Bar
    const themeCard = document.createElement('div');
    themeCard.className = 'trove-surface rounded-2xl p-4 sm:p-5 flex flex-col gap-3';

    const themeHeader = document.createElement('div');
    themeHeader.className = 'flex flex-wrap items-center justify-between gap-2';
    const themeLabel = document.createElement('span');
    themeLabel.className = 'text-xs sm:text-sm font-extrabold text-[var(--text-primary)]';
    themeLabel.textContent = 'Tema Filosofi Stoicism';
    const themeHint = document.createElement('span');
    themeHint.className = 'text-[11px] font-semibold text-[var(--text-secondary)]';
    themeHint.textContent = 'Memperbarui rekomendasi anime & referensi visual';
    themeHeader.append(themeLabel, themeHint);

    const themeRow = document.createElement('div');
    themeRow.className = 'flex flex-wrap gap-2';
    state.themeOptions.forEach((opt) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      const active = opt.id === state.activeTheme;
      btn.className = active
        ? 'px-3.5 py-2 rounded-xl border-2 border-[var(--border-ink)] bg-[var(--pop-blue)] text-[#111111] text-xs font-extrabold shadow-[2px_2px_0_0_var(--shadow-ink)] cursor-pointer'
        : 'px-3.5 py-2 rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-muted)] text-xs font-bold text-[var(--text-primary)] cursor-pointer transition-colors';
      btn.textContent = opt.label;
      btn.addEventListener('click', () => switchTheme(opt.id));
      themeRow.appendChild(btn);
    });

    themeCard.append(themeHeader, themeRow);
    stage.appendChild(themeCard);

    // Panel A: Anime Stoicism Recommendations
    if (state.animeLoading) {
      stage.appendChild(createNormalSkeleton());
    } else if (state.animeError) {
      const retryBtn = document.createElement('button');
      retryBtn.type = 'button';
      retryBtn.className = 'trove-btn trove-btn-primary text-xs';
      retryBtn.appendChild(createIcon('refresh', 14));
      const rTxt = document.createElement('span');
      rTxt.textContent = 'Coba Lagi';
      retryBtn.appendChild(rTxt);
      retryBtn.addEventListener('click', () =>
        fetchAnimeBatch({ mode: 'stoicism', theme: state.activeTheme, useExclude: false })
      );
      stage.appendChild(
        createInfoErrorBox(state.animeError, '', state.lastAnimeRaw, showToast, retryBtn)
      );
    } else {
      const current = getCurrentAnime();
      if (current) {
        stage.appendChild(buildAnimeDetailCard(current, { isStoicism: true }));

        if (state.animeResults.length > 1) {
          const stripCard = document.createElement('div');
          stripCard.className = 'trove-surface rounded-2xl p-4 flex flex-col gap-3';
          const stripHead = document.createElement('div');
          stripHead.className = 'flex items-center justify-between gap-2';
          const stripTitle = document.createElement('span');
          stripTitle.className = 'text-xs sm:text-sm font-extrabold';
          stripTitle.textContent = `Daftar Rekomendasi Stoik (${state.animeResults.length})`;
          stripHead.appendChild(stripTitle);

          const stripRow = document.createElement('div');
          stripRow.className = 'grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-5 gap-2.5';
          state.animeResults.slice(0, 10).forEach((item, idx) => {
            const pickBtn = document.createElement('button');
            pickBtn.type = 'button';
            const isSelected = idx === state.currentAnimeIndex;
            pickBtn.className = isSelected
              ? 'text-left p-2 rounded-xl border-2 border-[var(--border-ink)] bg-[var(--pop-yellow)] text-[#111111] shadow-[2px_2px_0_0_var(--shadow-ink)] flex flex-col gap-1 cursor-pointer'
              : 'text-left p-2 rounded-xl border border-[var(--border-ink)]/40 bg-[var(--bg-surface-muted)] hover:bg-[var(--bg-surface)] flex flex-col gap-1 cursor-pointer transition-colors';
            const t = document.createElement('span');
            t.className = 'text-xs font-extrabold line-clamp-1';
            t.textContent = getDisplayTitle(item);
            const s = document.createElement('span');
            s.className = 'text-[10px] font-bold opacity-80';
            s.textContent = `Skor Stoik: ${item.stoicism?.score ?? '-'}`;
            pickBtn.append(t, s);
            pickBtn.addEventListener('click', () => {
              state.currentAnimeIndex = idx;
              markSeen(item);
              renderStage();
            });
            stripRow.appendChild(pickBtn);
          });

          stripCard.append(stripHead, stripRow);
          stage.appendChild(stripCard);
        }
      }
    }

    // Panel B: Pinterest Visual Discovery
    stage.appendChild(renderPinterestGridSection());

    // Collapsible Raw Debug
    if (state.lastAnimeRaw || state.pinterestLastRaw) {
      stage.appendChild(
        createInfoDebugAccordion(
          {
            animeApi: state.lastAnimeRaw,
            pinterestApi: state.pinterestLastRaw,
          },
          false,
          showToast
        )
      );
    }
  }

  function renderStage() {
    if (disposed) return;
    stage.innerHTML = '';
    if (state.activeMode === 'stoicism') {
      renderStoicismMode();
    } else {
      renderNormalMode();
    }
  }

  // Initial Boot
  syncModeTabs();
  fetchAnimeBatch({ mode: state.activeMode, theme: state.activeTheme, useExclude: false });
  if (state.activeMode === 'stoicism') {
    const defaultKw = (STOIC_THEME_KEYWORDS[state.activeTheme] || STOIC_THEME_KEYWORDS.self_control)[0];
    fetchPinterestStoic(defaultKw);
  }

  return root;
}
