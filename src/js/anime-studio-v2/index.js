import { createIcon } from '../icons.js';
import { sanitizeHttpUrl } from '../api.js';
import { createInfoErrorBox, createSourceBar } from '../info/shared.js';

export const WAJIK_ANIME_API_BASE = 'https://wajik-anime-api-weld.vercel.app';
const HLS_CDN = 'https://cdn.jsdelivr.net/npm/hls.js@1.5.17/dist/hls.min.js';
const IFRAME_LOAD_TIMEOUT_MS = 8500;
const EPISODES_PER_PAGE = 50;
const ERROR_MESSAGE_DEFAULT = 'Gagal memuat data dari server anime. Coba lagi.';

const QUICK_SEARCH_EXAMPLES = [
  'Black Clover',
  'Naruto',
  'Frieren',
  'One Piece',
  'Solo Leveling',
];

function extractSlugFromHref(href) {
  if (typeof href !== 'string' || !href.trim()) return '';
  try {
    const u = new URL(href);
    const parts = u.pathname.split('/').filter(Boolean);
    return parts[parts.length - 1] || '';
  } catch {
    const cleaned = href.replace(/\/+$/, '');
    const parts = cleaned.split('/').filter(Boolean);
    return parts[parts.length - 1] || '';
  }
}

function isHlsStreamUrl(url) {
  return typeof url === 'string' && /\.m3u8(\?|$|#)/i.test(url);
}

function isDirectVideoUrl(url) {
  return typeof url === 'string' && /\.(mp4|webm|ogg|m4v)(\?|$|#)/i.test(url);
}

function cleanStatusLabel(status) {
  if (typeof status !== 'string') return '';
  return status.replace(/^Status\s*:\s*/i, '').trim();
}

function cleanScoreLabel(score) {
  if (typeof score !== 'string') return '';
  return score.replace(/^Rating\s*:\s*/i, '').trim();
}

function ensureHlsJs() {
  if (typeof window !== 'undefined' && typeof window.Hls === 'function') {
    return Promise.resolve(window.Hls);
  }
  return new Promise((resolve, reject) => {
    const existing = document.querySelector(`script[src="${HLS_CDN}"]`);
    if (existing) {
      const done = () => {
        if (typeof window.Hls === 'function') resolve(window.Hls);
      };
      existing.addEventListener('load', done, { once: true });
      existing.addEventListener(
        'error',
        () => {
          existing.remove();
          reject(new Error('Gagal memuat hls.js dari CDN.'));
        },
        { once: true }
      );
      setTimeout(() => {
        if (typeof window.Hls === 'function') resolve(window.Hls);
        else reject(new Error('hls.js timeout.'));
      }, 5000);
      return;
    }

    const script = document.createElement('script');
    script.src = HLS_CDN;
    script.async = true;
    script.onload = () => {
      if (typeof window.Hls === 'function') resolve(window.Hls);
      else reject(new Error('hls.js gagal diinisialisasi.'));
    };
    script.onerror = () => {
      script.remove();
      reject(new Error('Gagal mengunduh hls.js dari CDN.'));
    };
    document.head.appendChild(script);
  });
}

async function fetchWajikJson(path) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 18000);
  const url = `${WAJIK_ANIME_API_BASE}${path}`;
  try {
    const res = await fetch(url, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    const json = await res.json().catch(() => null);
    if (!res.ok || !json || (json.statusCode && json.statusCode >= 400)) {
      const err = new Error(ERROR_MESSAGE_DEFAULT);
      err.status = res.status;
      err.raw = json;
      throw err;
    }
    return json;
  } catch (err) {
    if (err?.status) throw err;
    const wrapped = new Error(ERROR_MESSAGE_DEFAULT);
    wrapped.cause = err;
    throw wrapped;
  } finally {
    clearTimeout(timer);
  }
}

function normalizeSearchItem(raw, provider) {
  if (!raw || typeof raw !== 'object') return null;
  const title = (raw.title || raw.seriesName?.split('\t')?.[0] || '').trim() || 'Tanpa Judul';
  const id =
    provider === 'otakudesu'
      ? String(raw.animeId || extractSlugFromHref(raw.otakudesuUrl || raw.href) || '').trim()
      : String(raw.slug || raw.animeId || extractSlugFromHref(raw.href) || '').trim();
  if (!id) return null;

  return {
    id,
    provider,
    title,
    poster: sanitizeHttpUrl(raw.poster || raw.image || ''),
    status: cleanStatusLabel(raw.status) || raw.type || raw.episode || '',
    score: cleanScoreLabel(raw.score),
    type: raw.type || '',
    href: sanitizeHttpUrl(raw.href || raw.otakudesuUrl || ''),
    genres: Array.isArray(raw.genreList)
      ? raw.genreList.map((g) => (typeof g === 'string' ? g : g?.title)).filter(Boolean)
      : [],
  };
}

function normalizeDetailData(rawJson, provider, fallbackMeta = null) {
  const root = rawJson?.data;
  if (!root || typeof root !== 'object') return null;
  const details = root.details && typeof root.details === 'object' ? root.details : root;

  const title = (details.title || fallbackMeta?.title || '').trim();
  if (!title) return null;

  const paragraphs = Array.isArray(details.synopsis?.paragraphList)
    ? details.synopsis.paragraphList
    : Array.isArray(details.synopsis?.paragraphs)
      ? details.synopsis.paragraphs
      : typeof details.synopsis === 'string'
        ? [details.synopsis]
        : [];

  const genres = Array.isArray(details.genres)
    ? details.genres.filter((g) => typeof g === 'string' && g.trim())
    : Array.isArray(details.genreList)
      ? details.genreList.map((g) => (typeof g === 'string' ? g : g?.title)).filter(Boolean)
      : fallbackMeta?.genres || [];

  const rawEpisodes = Array.isArray(details.episodeList) ? details.episodeList : [];
  const episodes = rawEpisodes
    .map((ep, idx) => {
      if (!ep || typeof ep !== 'object') return null;
      const epId =
        provider === 'otakudesu'
          ? String(ep.episodeId || extractSlugFromHref(ep.href) || '').trim()
          : String(ep.slug || ep.episodeId || extractSlugFromHref(ep.href) || '').trim();
      if (!epId) return null;
      const numLabel = ep.episode ?? ep.eps ?? String(idx + 1);
      return {
        episodeId: epId,
        label: String(numLabel).trim(),
        title: (ep.title || `Episode ${numLabel}`).trim(),
        date: (ep.date || '').trim(),
        href: sanitizeHttpUrl(ep.href || ''),
      };
    })
    .filter(Boolean);

  return {
    provider,
    title,
    poster: sanitizeHttpUrl(details.poster || fallbackMeta?.poster || ''),
    status: cleanStatusLabel(details.status || fallbackMeta?.status || ''),
    score: cleanScoreLabel(String(details.rating || details.score || fallbackMeta?.score || '')),
    type: (details.type || fallbackMeta?.type || '').trim(),
    studio: (details.studio || details.studios || details.producer || '').trim(),
    duration: (details.duration || '').trim(),
    season: (details.season || details.aired || details.releasedOn || '').trim(),
    synopsis: paragraphs.map((p) => String(p).trim()).filter(Boolean),
    genres,
    episodes,
  };
}

function normalizeEpisodeData(rawJson, provider) {
  const root = rawJson?.data;
  if (!root || typeof root !== 'object') return null;
  const details = root.details && typeof root.details === 'object' ? root.details : root;

  const servers = [];
  const primaryStream = sanitizeHttpUrl(
    details.streamingUrl || details.defaultStreamingUrl || details.streamUrl || ''
  );
  if (primaryStream) {
    servers.push({
      label: 'Server 1 (Utama)',
      url: primaryStream,
      serverId: null,
      kind: isHlsStreamUrl(primaryStream)
        ? 'hls'
        : isDirectVideoUrl(primaryStream)
          ? 'video'
          : 'iframe',
    });
  }

  // Otakudesu quality/serverList
  if (Array.isArray(details.server?.qualities)) {
    for (const q of details.server.qualities) {
      if (!Array.isArray(q?.serverList)) continue;
      for (const s of q.serverList) {
        if (!s?.serverId && !s?.url) continue;
        const safeUrl = sanitizeHttpUrl(s.url);
        servers.push({
          label: `${s.title || 'Server'} (${q.title || 'HD'})`,
          url: safeUrl,
          serverId: s.serverId ? String(s.serverId) : null,
          kind: safeUrl
            ? isHlsStreamUrl(safeUrl)
              ? 'hls'
              : isDirectVideoUrl(safeUrl)
                ? 'video'
                : 'iframe'
            : 'resolve',
        });
      }
    }
  }

  // Oploverz download / mirror links (MP4/MKV)
  const mirrors = [];
  if (Array.isArray(details.download)) {
    for (const formatGroup of details.download) {
      const fmt = (formatGroup?.title || '').toUpperCase();
      if (!Array.isArray(formatGroup?.qualityList)) continue;
      for (const qGroup of formatGroup.qualityList) {
        const res = qGroup?.title || '';
        if (!Array.isArray(qGroup?.urlList)) continue;
        for (const link of qGroup.urlList) {
          const safeUrl = sanitizeHttpUrl(link?.url);
          if (!safeUrl) continue;
          const obj = {
            label: `${link.title || 'Mirror'} · ${fmt} ${res}`.trim(),
            url: safeUrl,
            format: fmt,
            resolution: res,
          };
          mirrors.push(obj);
          if (isHlsStreamUrl(safeUrl) || isDirectVideoUrl(safeUrl)) {
            servers.push({
              label: obj.label,
              url: safeUrl,
              serverId: null,
              kind: isHlsStreamUrl(safeUrl) ? 'hls' : 'video',
            });
          }
        }
      }
    }
  }

  const prevEpSlug = extractSlugFromHref(details.prevEpisode?.href) || details.prevEpisode?.episodeId || '';
  const nextEpSlug = extractSlugFromHref(details.nextEpisode?.href) || details.nextEpisode?.episodeId || '';

  return {
    provider,
    title: (details.title || 'Pemutar Episode').trim(),
    episodeNumber: (details.episodeNumber || '').trim(),
    releasedOn: (details.releasedOn || '').trim(),
    servers,
    mirrors,
    prevEpisodeId: details.hasPrevEpisode && prevEpSlug ? prevEpSlug : '',
    nextEpisodeId: details.hasNextEpisode && nextEpSlug ? nextEpSlug : '',
  };
}

function createGridSkeleton(count = 8) {
  const grid = document.createElement('div');
  grid.className = 'grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-5 trove-fade-in';
  grid.setAttribute('role', 'status');
  grid.setAttribute('aria-label', 'Memuat daftar anime...');
  for (let i = 0; i < count; i++) {
    const card = document.createElement('div');
    card.className = 'trove-surface-sm rounded-2xl p-3 flex flex-col gap-2.5';
    const poster = document.createElement('div');
    poster.className = 'trove-skeleton aspect-[2/3] w-full rounded-xl';
    const l1 = document.createElement('div');
    l1.className = 'trove-skeleton h-4 w-4/5 rounded';
    const l2 = document.createElement('div');
    l2.className = 'trove-skeleton h-3 w-1/2 rounded';
    card.append(poster, l1, l2);
    grid.appendChild(card);
  }
  return grid;
}

function createPosterFrame(posterUrl, title, extraClass = '') {
  const frame = document.createElement('div');
  frame.className = `aspect-[2/3] w-full rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-surface-muted)] overflow-hidden flex items-center justify-center ${extraClass}`;

  const renderFallback = () => {
    frame.innerHTML = '';
    const fb = document.createElement('div');
    fb.className =
      'w-full h-full flex flex-col items-center justify-center gap-2 p-3 text-center text-[var(--text-muted)]';
    fb.appendChild(createIcon('film', 26));
    const t = document.createElement('span');
    t.className = 'text-xs font-bold line-clamp-2';
    t.textContent = title;
    fb.appendChild(t);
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
  img.className =
    'w-full h-full object-cover block transition-transform duration-200 group-hover:scale-[1.03]';
  img.addEventListener('error', renderFallback);
  frame.appendChild(img);
  return frame;
}

/**
 * Anime Studio V2 — Powered by Wajik Anime API (Oploverz & Otakudesu)
 * Terpisah sepenuhnya dari Anime Studio V1.
 */
export function renderAnimeStudioV2Tool({ initialParams = {}, showToast } = {}) {
  const root = document.createElement('div');
  root.className = 'flex flex-col gap-5 trove-fade-in';

  /** @type {Map<string, any>} */
  const cache = new Map();

  const state = {
    view: 'search', // 'search' | 'detail'
    provider: initialParams.provider === 'otakudesu' ? 'otakudesu' : 'oploverz',
    searchQuery: typeof initialParams.q === 'string' ? initialParams.q.trim() : '',
    listTitle: 'Rekomendasi & Rilis Terbaru',
    results: [],
    loading: false,
    error: null,
    selectedMeta: null,
    detail: null,
    detailLoading: false,
    detailError: null,
    selectedEpisodeId: '',
    episodeData: null,
    episodeLoading: false,
    episodeError: null,
    activeServerIndex: 0,
    episodePageIndex: 0,
    reverseEpisodeOrder: false,
  };

  let searchSeq = 0;
  let detailSeq = 0;
  let episodeSeq = 0;
  let activeHls = null;
  let activeIframeTimer = null;
  let disposed = false;

  const destroyPlayerResources = () => {
    if (activeIframeTimer) {
      clearTimeout(activeIframeTimer);
      activeIframeTimer = null;
    }
    if (activeHls) {
      try {
        activeHls.destroy();
      } catch {
        // ignore
      }
      activeHls = null;
    }
  };

  const cleanup = () => {
    disposed = true;
    destroyPlayerResources();
    window.removeEventListener('trove:route-change', cleanup);
  };
  window.addEventListener('trove:route-change', cleanup);

  // --------------------------------------------------------------------------
  // Search Header Card
  // --------------------------------------------------------------------------
  const searchCard = document.createElement('div');
  searchCard.className = 'trove-surface rounded-2xl p-4 sm:p-5 flex flex-col gap-3';

  const topBar = document.createElement('div');
  topBar.className = 'flex flex-wrap items-center justify-between gap-2';

  const labelEl = document.createElement('label');
  labelEl.htmlFor = 'anime-studio-v2-search-input';
  labelEl.className = 'text-xs sm:text-sm font-extrabold text-[var(--text-primary)]';
  labelEl.textContent = 'Cari Judul Anime';

  const serverToggleWrap = document.createElement('div');
  serverToggleWrap.className = 'flex items-center gap-1.5';
  const srvLbl = document.createElement('span');
  srvLbl.className = 'text-[11px] font-bold text-[var(--text-secondary)] mr-1';
  srvLbl.textContent = 'Server:';
  serverToggleWrap.appendChild(srvLbl);

  const createProviderBtn = (id, text) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.dataset.provider = id;
    btn.className =
      'px-2.5 py-1 rounded-lg border-2 border-[var(--border-ink)] text-[11px] font-extrabold cursor-pointer transition-colors';
    btn.textContent = text;
    return btn;
  };

  const oploverzBtn = createProviderBtn('oploverz', 'Oploverz (Stabil)');
  const otakudesuBtn = createProviderBtn('otakudesu', 'Otakudesu');
  serverToggleWrap.append(oploverzBtn, otakudesuBtn);

  const syncProviderButtons = () => {
    [oploverzBtn, otakudesuBtn].forEach((btn) => {
      const active = btn.dataset.provider === state.provider;
      if (active) {
        btn.classList.add('bg-[var(--pop-yellow)]', 'text-[#111111]');
        btn.classList.remove('bg-[var(--bg-surface)]', 'text-[var(--text-secondary)]');
      } else {
        btn.classList.remove('bg-[var(--pop-yellow)]', 'text-[#111111]');
        btn.classList.add('bg-[var(--bg-surface)]', 'text-[var(--text-secondary)]');
      }
    });
  };
  syncProviderButtons();

  topBar.append(labelEl, serverToggleWrap);

  const searchForm = document.createElement('form');
  searchForm.className = 'flex flex-col sm:flex-row gap-2.5';
  searchForm.noValidate = true;

  const searchInput = document.createElement('input');
  searchInput.id = 'anime-studio-v2-search-input';
  searchInput.type = 'search';
  searchInput.className = 'trove-input flex-1 text-sm sm:text-base min-h-[50px]';
  searchInput.placeholder = 'Ketik judul anime lalu tekan Enter (mis. Black Clover, Naruto, Frieren)...';
  searchInput.value = state.searchQuery;

  const searchBtn = document.createElement('button');
  searchBtn.type = 'submit';
  searchBtn.className =
    'trove-btn trove-btn-primary min-h-[50px] px-6 text-sm justify-center shrink-0';
  searchBtn.appendChild(createIcon('search', 17));
  const searchBtnTxt = document.createElement('span');
  searchBtnTxt.textContent = 'Cari Anime';
  searchBtn.appendChild(searchBtnTxt);

  searchForm.append(searchInput, searchBtn);

  const quickRow = document.createElement('div');
  quickRow.className = 'flex flex-wrap items-center gap-1.5';
  const qLbl = document.createElement('span');
  qLbl.className = 'text-xs font-bold text-[var(--text-secondary)] mr-1';
  qLbl.textContent = 'Populer:';
  quickRow.appendChild(qLbl);

  QUICK_SEARCH_EXAMPLES.forEach((kw) => {
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className =
      'px-3 py-1 rounded-lg border border-[var(--border-ink)]/50 bg-[var(--bg-surface-muted)] hover:bg-[var(--pop-yellow)] hover:text-[#111111] text-xs font-bold transition-colors cursor-pointer';
    chip.textContent = kw;
    chip.addEventListener('click', () => {
      searchInput.value = kw;
      executeSearch(kw);
    });
    quickRow.appendChild(chip);
  });

  searchCard.append(topBar, searchForm, quickRow);

  searchForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const q = searchInput.value.trim();
    if (!q) {
      loadHomeFeed();
      return;
    }
    executeSearch(q);
  });

  oploverzBtn.addEventListener('click', () => {
    const alreadyActive = state.provider === 'oploverz';
    state.provider = 'oploverz';
    syncProviderButtons();
    if (state.searchQuery) executeSearch(state.searchQuery);
    else loadHomeFeed();
    if (alreadyActive) showToast?.('Memuat ulang daftar Oploverz...');
  });

  otakudesuBtn.addEventListener('click', () => {
    const alreadyActive = state.provider === 'otakudesu';
    state.provider = 'otakudesu';
    syncProviderButtons();
    if (state.searchQuery) executeSearch(state.searchQuery);
    else {
      loadHomeFeed();
    }
    if (alreadyActive) showToast?.('Memuat ulang daftar Otakudesu...');
  });

  const stage = document.createElement('div');
  stage.className = 'flex flex-col gap-5';

  root.append(searchCard, stage);

  // --------------------------------------------------------------------------
  // Data Fetching: Search, Home, Detail, Episode & Server
  // --------------------------------------------------------------------------
  async function loadHomeFeed() {
    if (state.provider === 'otakudesu') {
      return executeSearch('black clover');
    }

    const cacheKey = 'home:oploverz';
    state.view = 'search';
    state.searchQuery = '';
    state.listTitle = 'Populer & Update Terbaru (Oploverz)';
    state.error = null;
    destroyPlayerResources();

    if (cache.has(cacheKey)) {
      state.results = cache.get(cacheKey);
      state.loading = false;
      render();
      return;
    }

    const seq = ++searchSeq;
    state.loading = true;
    render();

    try {
      const json = await fetchWajikJson('/oploverz/home');
      if (disposed || seq !== searchSeq) return;

      const popular = Array.isArray(json?.data?.popularToday?.animeList)
        ? json.data.popularToday.animeList
        : [];
      const latest = Array.isArray(json?.data?.latestRelease?.animeList)
        ? json.data.latestRelease.animeList
        : [];

      const seenIds = new Set();
      const normalized = [];
      for (const raw of [...popular, ...latest]) {
        const cleanHref = sanitizeHttpUrl(raw?.href);
        // Home feed items often point to episode URLs; strip "-episode-..." to recover series slug when needed
        const epSlug = extractSlugFromHref(cleanHref || '');
        const seriesSlug = epSlug.replace(/-episode-\d+.*$/i, '');
        const item = normalizeSearchItem(
          {
            title: raw?.seriesName?.split('\t')?.[0]?.trim() || raw?.title,
            poster: raw?.poster,
            status: raw?.episode ? `${raw.type || 'TV'} · ${raw.episode}` : raw?.type,
            slug: seriesSlug,
            href: cleanHref,
          },
          'oploverz'
        );
        if (!item || seenIds.has(item.id)) continue;
        seenIds.add(item.id);
        normalized.push(item);
      }

      if (normalized.length === 0) {
        throw new Error(ERROR_MESSAGE_DEFAULT);
      }
      cache.set(cacheKey, normalized);
      state.results = normalized;
    } catch {
      if (disposed || seq !== searchSeq) return;
      state.error = ERROR_MESSAGE_DEFAULT;
      state.results = [];
    } finally {
      if (!disposed && seq === searchSeq) {
        state.loading = false;
        render();
      }
    }
  }

  async function executeSearch(queryText) {
    const clean = (queryText || '').trim();
    if (!clean) return loadHomeFeed();

    const cacheKey = `search:${state.provider}:${clean.toLowerCase()}`;
    state.view = 'search';
    state.searchQuery = clean;
    state.listTitle = `Hasil Pencarian "${clean}"`;
    state.error = null;
    destroyPlayerResources();

    if (cache.has(cacheKey)) {
      state.results = cache.get(cacheKey);
      state.loading = false;
      render();
      return;
    }

    const seq = ++searchSeq;
    state.loading = true;
    render();

    try {
      const endpoint =
        state.provider === 'otakudesu'
          ? `/otakudesu/search?q=${encodeURIComponent(clean)}`
          : `/oploverz/search?q=${encodeURIComponent(clean)}`;

      const json = await fetchWajikJson(endpoint);
      if (disposed || seq !== searchSeq) return;

      const rawList = Array.isArray(json?.data?.animeList) ? json.data.animeList : [];
      const items = rawList
        .map((raw) => normalizeSearchItem(raw, state.provider))
        .filter(Boolean);

      if (items.length === 0) {
        state.results = [];
        state.error = ERROR_MESSAGE_DEFAULT;
      } else {
        cache.set(cacheKey, items);
        state.results = items;
      }
    } catch {
      if (disposed || seq !== searchSeq) return;
      state.results = [];
      state.error = ERROR_MESSAGE_DEFAULT;
    } finally {
      if (!disposed && seq === searchSeq) {
        state.loading = false;
        render();
      }
    }
  }

  async function openAnimeDetail(item) {
    if (!item?.id) return;
    destroyPlayerResources();

    state.view = 'detail';
    state.selectedMeta = item;
    state.detail = null;
    state.detailError = null;
    state.selectedEpisodeId = '';
    state.episodeData = null;
    state.episodeError = null;
    state.activeServerIndex = 0;
    state.episodePageIndex = 0;

    const provider = item.provider || state.provider;
    const cacheKey = `detail:${provider}:${item.id}`;
    if (cache.has(cacheKey)) {
      state.detail = cache.get(cacheKey);
      state.detailLoading = false;
      render();
      return;
    }

    const seq = ++detailSeq;
    state.detailLoading = true;
    render();
    root.scrollIntoView({ behavior: 'smooth', block: 'start' });

    try {
      const endpoint =
        provider === 'otakudesu'
          ? `/otakudesu/anime/${encodeURIComponent(item.id)}`
          : `/oploverz/anime/${encodeURIComponent(item.id)}`;

      const json = await fetchWajikJson(endpoint);
      if (disposed || seq !== detailSeq) return;

      const parsed = normalizeDetailData(json, provider, item);
      if (!parsed) {
        throw new Error(ERROR_MESSAGE_DEFAULT);
      }
      cache.set(cacheKey, parsed);
      state.detail = parsed;
    } catch {
      if (disposed || seq !== detailSeq) return;
      state.detailError = ERROR_MESSAGE_DEFAULT;
    } finally {
      if (!disposed && seq === detailSeq) {
        state.detailLoading = false;
        render();
      }
    }
  }

  async function openEpisode(episodeId) {
    if (!episodeId) return;
    destroyPlayerResources();

    const provider = state.detail?.provider || state.provider;
    state.selectedEpisodeId = episodeId;
    state.episodeData = null;
    state.episodeError = null;
    state.activeServerIndex = 0;

    const cacheKey = `ep:${provider}:${episodeId}`;
    if (cache.has(cacheKey)) {
      state.episodeData = cache.get(cacheKey);
      state.episodeLoading = false;
      render();
      document.getElementById('trove-anime-v2-player-section')?.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
      });
      return;
    }

    const seq = ++episodeSeq;
    state.episodeLoading = true;
    render();

    try {
      const endpoint =
        provider === 'otakudesu'
          ? `/otakudesu/episode/${encodeURIComponent(episodeId)}`
          : `/oploverz/episode/${encodeURIComponent(episodeId)}`;

      const json = await fetchWajikJson(endpoint);
      if (disposed || seq !== episodeSeq) return;

      const parsed = normalizeEpisodeData(json, provider);
      if (!parsed || (parsed.servers.length === 0 && parsed.mirrors.length === 0)) {
        throw new Error(ERROR_MESSAGE_DEFAULT);
      }
      cache.set(cacheKey, parsed);
      state.episodeData = parsed;
    } catch {
      if (disposed || seq !== episodeSeq) return;
      state.episodeError = ERROR_MESSAGE_DEFAULT;
    } finally {
      if (!disposed && seq === episodeSeq) {
        state.episodeLoading = false;
        render();
        document.getElementById('trove-anime-v2-player-section')?.scrollIntoView({
          behavior: 'smooth',
          block: 'center',
        });
      }
    }
  }

  async function activateServer(index) {
    const ep = state.episodeData;
    if (!ep || !ep.servers[index]) return;
    const srv = ep.servers[index];
    state.activeServerIndex = index;

    if (srv.kind === 'resolve' && srv.serverId && !srv.url) {
      const seq = ++episodeSeq;
      state.episodeLoading = true;
      render();
      try {
        const json = await fetchWajikJson(
          `/otakudesu/server/${encodeURIComponent(srv.serverId)}`
        );
        if (disposed || seq !== episodeSeq) return;
        const resolvedUrl = sanitizeHttpUrl(json?.data?.url || json?.url);
        if (!resolvedUrl) throw new Error(ERROR_MESSAGE_DEFAULT);
        srv.url = resolvedUrl;
        srv.kind = isHlsStreamUrl(resolvedUrl)
          ? 'hls'
          : isDirectVideoUrl(resolvedUrl)
            ? 'video'
            : 'iframe';
      } catch {
        if (disposed || seq !== episodeSeq) return;
        showToast?.(ERROR_MESSAGE_DEFAULT, 'error');
      } finally {
        if (!disposed && seq === episodeSeq) {
          state.episodeLoading = false;
          render();
        }
      }
      return;
    }

    render();
  }

  // --------------------------------------------------------------------------
  // Views: Search Grid & Detail + Player
  // --------------------------------------------------------------------------
  function renderSearchView() {
    searchCard.classList.remove('hidden');

    if (state.loading) {
      stage.appendChild(createGridSkeleton(8));
      return;
    }

    if (state.error) {
      const retryBtn = document.createElement('button');
      retryBtn.type = 'button';
      retryBtn.className = 'trove-btn trove-btn-primary text-xs';
      retryBtn.appendChild(createIcon('refresh', 14));
      const rTxt = document.createElement('span');
      rTxt.textContent = 'Coba Lagi';
      retryBtn.appendChild(rTxt);
      retryBtn.addEventListener('click', () => {
        if (state.searchQuery) executeSearch(state.searchQuery);
        else loadHomeFeed();
      });
      stage.appendChild(createInfoErrorBox(state.error, '', null, showToast, retryBtn));
      return;
    }

    if (state.results.length === 0) {
      const empty = document.createElement('div');
      empty.className =
        'trove-surface rounded-2xl p-8 text-center flex flex-col items-center gap-2.5';
      empty.appendChild(createIcon('search', 28, 'text-[var(--text-muted)]'));
      const p = document.createElement('p');
      p.className = 'text-sm font-bold text-[var(--text-secondary)]';
      p.textContent = state.listTitle || 'Masukkan judul anime untuk memulai pencarian.';
      empty.appendChild(p);
      stage.appendChild(empty);
      return;
    }

    const headRow = document.createElement('div');
    headRow.className = 'flex items-center justify-between gap-2 flex-wrap';
    const h2 = document.createElement('h2');
    h2.className = 'text-base sm:text-lg font-extrabold text-[var(--text-primary)]';
    h2.textContent = `${state.listTitle} (${state.results.length})`;
    headRow.appendChild(h2);

    if (state.searchQuery && state.provider === 'oploverz') {
      const backHomeBtn = document.createElement('button');
      backHomeBtn.type = 'button';
      backHomeBtn.className =
        'text-xs font-extrabold underline text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer';
      backHomeBtn.textContent = 'Lihat Populer & Terbaru';
      backHomeBtn.addEventListener('click', () => {
        searchInput.value = '';
        loadHomeFeed();
      });
      headRow.appendChild(backHomeBtn);
    }

    stage.appendChild(headRow);

    // Grid responsif: 2 kolom di mobile, 4 kolom di desktop
    const grid = document.createElement('div');
    grid.className = 'grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-5';

    state.results.forEach((item) => {
      const card = document.createElement('button');
      card.type = 'button';
      card.className =
        'group text-left trove-surface-sm rounded-2xl p-3 flex flex-col gap-2.5 hover:-translate-y-0.5 hover:shadow-[5px_5px_0_0_var(--shadow-ink)] transition-all cursor-pointer';

      const poster = createPosterFrame(item.poster, item.title);

      const info = document.createElement('div');
      info.className = 'flex flex-col gap-1.5 min-w-0 w-full';

      const titleEl = document.createElement('h3');
      titleEl.className =
        'text-xs sm:text-sm font-extrabold leading-snug line-clamp-2 text-[var(--text-primary)]';
      titleEl.textContent = item.title;

      const metaRow = document.createElement('div');
      metaRow.className = 'flex flex-wrap items-center justify-between gap-1.5';

      if (item.status) {
        const statusBadge = document.createElement('span');
        statusBadge.className =
          'px-2 py-0.5 rounded-md border border-[var(--border-ink)] bg-[var(--pop-yellow)] text-[#111111] text-[10px] font-extrabold truncate max-w-full';
        statusBadge.textContent = item.status;
        metaRow.appendChild(statusBadge);
      }

      if (item.score) {
        const scoreTxt = document.createElement('span');
        scoreTxt.className =
          'inline-flex items-center gap-0.5 text-[11px] font-extrabold text-[var(--text-secondary)]';
        scoreTxt.appendChild(createIcon('star', 11));
        const sVal = document.createElement('span');
        sVal.textContent = item.score;
        scoreTxt.appendChild(sVal);
        metaRow.appendChild(scoreTxt);
      }

      info.append(titleEl, metaRow);
      card.append(poster, info);
      card.addEventListener('click', () => openAnimeDetail(item));
      grid.appendChild(card);
    });

    stage.append(
      grid,
      createSourceBar(`API: Wajik Anime (${state.provider === 'otakudesu' ? 'Otakudesu' : 'Oploverz'})`)
    );
  }

  function renderPlayerSection() {
    const section = document.createElement('section');
    section.id = 'trove-anime-v2-player-section';
    section.className = 'trove-surface rounded-2xl p-4 sm:p-5 flex flex-col gap-4 trove-fade-in';

    if (state.episodeLoading) {
      const box = document.createElement('div');
      box.className = 'flex flex-col items-center justify-center gap-3 py-10 text-center';
      box.appendChild(createIcon('loader', 26, 'trove-spin'));
      const t = document.createElement('p');
      t.className = 'text-xs sm:text-sm font-bold text-[var(--text-secondary)]';
      t.textContent = 'Memuat link server & stream episode...';
      box.appendChild(t);
      section.appendChild(box);
      return section;
    }

    if (state.episodeError || !state.episodeData) {
      const retryBtn = document.createElement('button');
      retryBtn.type = 'button';
      retryBtn.className = 'trove-btn trove-btn-primary text-xs';
      retryBtn.textContent = 'Coba Lagi';
      retryBtn.addEventListener('click', () => openEpisode(state.selectedEpisodeId));
      section.appendChild(
        createInfoErrorBox(state.episodeError || ERROR_MESSAGE_DEFAULT, '', null, showToast, retryBtn)
      );
      return section;
    }

    const ep = state.episodeData;

    const head = document.createElement('div');
    head.className = 'flex flex-wrap items-center justify-between gap-2.5';

    const titleWrap = document.createElement('div');
    titleWrap.className = 'flex items-center gap-2 min-w-0';
    titleWrap.appendChild(createIcon('play', 18, 'shrink-0'));
    const h3 = document.createElement('h3');
    h3.className = 'text-sm sm:text-base font-extrabold truncate';
    h3.textContent = ep.title;
    titleWrap.appendChild(h3);

    const navBtns = document.createElement('div');
    navBtns.className = 'flex items-center gap-2';
    if (ep.prevEpisodeId) {
      const prevBtn = document.createElement('button');
      prevBtn.type = 'button';
      prevBtn.className = 'trove-btn trove-btn-secondary text-xs py-1.5 px-3';
      prevBtn.appendChild(createIcon('chevronLeft', 14));
      const pTxt = document.createElement('span');
      pTxt.textContent = 'Eps Sebelumnya';
      prevBtn.appendChild(pTxt);
      prevBtn.addEventListener('click', () => openEpisode(ep.prevEpisodeId));
      navBtns.appendChild(prevBtn);
    }
    if (ep.nextEpisodeId) {
      const nextBtn = document.createElement('button');
      nextBtn.type = 'button';
      nextBtn.className = 'trove-btn trove-btn-primary text-xs py-1.5 px-3';
      const nTxt = document.createElement('span');
      nTxt.textContent = 'Eps Berikutnya';
      nextBtn.appendChild(nTxt);
      nextBtn.appendChild(createIcon('chevronRight', 14));
      nextBtn.addEventListener('click', () => openEpisode(ep.nextEpisodeId));
      navBtns.appendChild(nextBtn);
    }

    head.append(titleWrap, navBtns);
    section.appendChild(head);

    // Server selector row (termasuk tombol "Tonton Server 1")
    if (ep.servers.length > 0) {
      const serverRow = document.createElement('div');
      serverRow.className = 'flex flex-wrap items-center gap-2';
      ep.servers.forEach((srv, idx) => {
        const isCurrent = idx === state.activeServerIndex;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = isCurrent
          ? 'trove-btn trove-btn-primary text-xs py-2 px-3.5'
          : 'trove-btn trove-btn-secondary text-xs py-2 px-3.5';
        btn.appendChild(createIcon('play', 13));
        const txt = document.createElement('span');
        txt.textContent = idx === 0 ? 'Tonton Server 1' : srv.label;
        btn.appendChild(txt);
        btn.addEventListener('click', () => activateServer(idx));
        serverRow.appendChild(btn);
      });
      section.appendChild(serverRow);
    }

    const activeSrv = ep.servers[state.activeServerIndex] || ep.servers[0] || null;
    if (activeSrv?.url) {
      const playerShell = document.createElement('div');
      playerShell.className =
        'relative w-full h-[55vh] sm:h-[70vh] min-h-[320px] max-h-[760px] rounded-2xl border-2 border-[var(--border-ink)] bg-[#0b0d13] shadow-[4px_4px_0_0_var(--shadow-ink)] overflow-hidden flex items-center justify-center';

      const statusMsg = document.createElement('div');
      statusMsg.className =
        'hidden rounded-xl border-2 border-[var(--state-error-border)] bg-[var(--state-error-bg)] text-[var(--state-error-text)] px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5';
      statusMsg.setAttribute('role', 'alert');
      const smTxt = document.createElement('span');
      smTxt.className = 'text-xs sm:text-sm font-bold';
      smTxt.textContent =
        'Server video tidak dapat dimuat di dalam iframe (atau diblokir penyedia). Buka langsung di tab baru.';
      const openSrvDirect = document.createElement('a');
      openSrvDirect.href = activeSrv.url;
      openSrvDirect.target = '_blank';
      openSrvDirect.rel = 'noopener noreferrer';
      openSrvDirect.className = 'trove-btn trove-btn-primary text-xs shrink-0 self-start sm:self-center';
      openSrvDirect.appendChild(createIcon('externalLink', 14));
      const osLbl = document.createElement('span');
      osLbl.textContent = 'Tonton Server 1 (Tab Baru)';
      openSrvDirect.appendChild(osLbl);
      statusMsg.append(smTxt, openSrvDirect);

      if (activeSrv.kind === 'hls' || activeSrv.kind === 'video') {
        const video = document.createElement('video');
        video.controls = true;
        video.playsInline = true;
        video.className = 'w-full h-full bg-black';

        if (activeSrv.kind === 'hls') {
          if (video.canPlayType('application/vnd.apple.mpegurl')) {
            video.src = activeSrv.url;
          } else {
            ensureHlsJs()
              .then((Hls) => {
                if (disposed) return;
                if (Hls.isSupported()) {
                  activeHls = new Hls();
                  activeHls.loadSource(activeSrv.url);
                  activeHls.attachMedia(video);
                  activeHls.on(Hls.Events.ERROR, (_, data) => {
                    if (data?.fatal) {
                      statusMsg.classList.remove('hidden');
                    }
                  });
                } else {
                  statusMsg.classList.remove('hidden');
                }
              })
              .catch(() => {
                statusMsg.classList.remove('hidden');
              });
          }
        } else {
          video.src = activeSrv.url;
          video.addEventListener('error', () => {
            statusMsg.classList.remove('hidden');
          });
        }
        playerShell.appendChild(video);
      } else {
        const loadingOverlay = document.createElement('div');
        loadingOverlay.className =
          'absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 bg-[#0b0d13]/95 text-white text-center px-4';
        loadingOverlay.appendChild(createIcon('loader', 24, 'trove-spin'));
        const lTxt = document.createElement('p');
        lTxt.className = 'text-xs sm:text-sm font-bold';
        lTxt.textContent = 'Memuat pemutar video...';
        loadingOverlay.appendChild(lTxt);

        const iframe = document.createElement('iframe');
        iframe.src = activeSrv.url;
        iframe.title = ep.title;
        iframe.className = 'block w-full h-full border-0 bg-black';
        iframe.setAttribute('frameborder', '0');
        iframe.setAttribute('allowfullscreen', '');
        iframe.setAttribute('referrerpolicy', 'no-referrer');

        activeIframeTimer = setTimeout(() => {
          loadingOverlay.classList.add('hidden');
          statusMsg.classList.remove('hidden');
        }, IFRAME_LOAD_TIMEOUT_MS);

        iframe.addEventListener('load', () => {
          if (activeIframeTimer) {
            clearTimeout(activeIframeTimer);
            activeIframeTimer = null;
          }
          loadingOverlay.classList.add('hidden');
          try {
            const doc = iframe.contentDocument;
            if (doc && (!doc.body || doc.body.innerHTML.trim() === '')) {
              statusMsg.classList.remove('hidden');
            }
          } catch {
            // Cross-origin frame
          }
        });

        iframe.addEventListener('error', () => {
          if (activeIframeTimer) {
            clearTimeout(activeIframeTimer);
            activeIframeTimer = null;
          }
          loadingOverlay.classList.add('hidden');
          statusMsg.classList.remove('hidden');
        });

        playerShell.append(loadingOverlay, iframe);
      }

      const footBar = document.createElement('div');
      footBar.className = 'flex flex-wrap items-center justify-between gap-2 text-xs';

      const directBtn = document.createElement('a');
      directBtn.href = activeSrv.url;
      directBtn.target = '_blank';
      directBtn.rel = 'noopener noreferrer';
      directBtn.className = 'trove-btn trove-btn-secondary text-xs py-2 px-3';
      directBtn.appendChild(createIcon('externalLink', 14));
      const dLbl = document.createElement('span');
      dLbl.textContent = 'Buka Player di Tab Baru';
      directBtn.appendChild(dLbl);

      const blankBtn = document.createElement('button');
      blankBtn.type = 'button';
      blankBtn.className =
        'font-bold text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:underline cursor-pointer';
      blankBtn.textContent = 'Iframe blank / diblokir?';
      blankBtn.addEventListener('click', () => {
        statusMsg.classList.remove('hidden');
      });

      footBar.append(directBtn, blankBtn);
      section.append(playerShell, statusMsg, footBar);
    }

    // Link Mirror / Download MP4 & MKV dari API
    if (ep.mirrors.length > 0) {
      const mBox = document.createElement('div');
      mBox.className = 'pt-3 border-t border-[var(--border-ink)]/15 flex flex-col gap-2';
      const mLbl = document.createElement('p');
      mLbl.className = 'text-xs font-extrabold text-[var(--text-secondary)]';
      mLbl.textContent = 'Tautan Server / Resolusi Alternatif:';
      const mRow = document.createElement('div');
      mRow.className = 'flex flex-wrap gap-2';
      ep.mirrors.slice(0, 8).forEach((m) => {
        const a = document.createElement('a');
        a.href = m.url;
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        a.className =
          'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--border-ink)] bg-[var(--bg-surface-muted)] hover:bg-[var(--pop-yellow)] hover:text-[#111111] text-xs font-bold transition-colors';
        a.appendChild(createIcon('externalLink', 12));
        const t = document.createElement('span');
        t.textContent = m.label;
        a.appendChild(t);
        mRow.appendChild(a);
      });
      mBox.append(mLbl, mRow);
      section.appendChild(mBox);
    }

    return section;
  }

  function renderDetailView() {
    searchCard.classList.add('hidden');

    const topNav = document.createElement('div');
    topNav.className = 'flex items-center justify-between gap-2 flex-wrap';

    const backBtn = document.createElement('button');
    backBtn.type = 'button';
    backBtn.className = 'trove-btn trove-btn-secondary text-xs sm:text-sm';
    backBtn.appendChild(createIcon('arrowLeft', 16));
    const bTxt = document.createElement('span');
    bTxt.textContent = 'Kembali ke Daftar Anime';
    backBtn.appendChild(bTxt);
    backBtn.addEventListener('click', () => {
      destroyPlayerResources();
      state.view = 'search';
      if (state.results.length === 0) loadHomeFeed();
      else render();
    });
    topNav.appendChild(backBtn);
    stage.appendChild(topNav);

    if (state.detailLoading) {
      stage.appendChild(createGridSkeleton(4));
      return;
    }

    if (state.detailError || !state.detail) {
      const actions = document.createElement('div');
      actions.className = 'flex flex-wrap gap-2';

      const retryBtn = document.createElement('button');
      retryBtn.type = 'button';
      retryBtn.className = 'trove-btn trove-btn-primary text-xs';
      retryBtn.appendChild(createIcon('refresh', 14));
      const rTxt = document.createElement('span');
      rTxt.textContent = 'Coba Lagi';
      retryBtn.appendChild(rTxt);
      retryBtn.addEventListener('click', () => openAnimeDetail(state.selectedMeta));
      actions.appendChild(retryBtn);

      if (state.selectedMeta?.provider === 'otakudesu') {
        const switchBtn = document.createElement('button');
        switchBtn.type = 'button';
        switchBtn.className = 'trove-btn trove-btn-secondary text-xs';
        switchBtn.textContent = 'Cari via Server Oploverz';
        switchBtn.addEventListener('click', () => {
          state.provider = 'oploverz';
          syncProviderButtons();
          const q = state.selectedMeta.title.replace(/\s*Subtitle Indonesia$/i, '').trim();
          searchInput.value = q;
          executeSearch(q);
        });
        actions.appendChild(switchBtn);
      }

      stage.appendChild(
        createInfoErrorBox(state.detailError || ERROR_MESSAGE_DEFAULT, '', null, showToast, actions)
      );
      return;
    }

    const d = state.detail;

    // 1. Detail Card (Poster + Info + Genre + Sinopsis)
    const detailCard = document.createElement('article');
    detailCard.className = 'trove-surface rounded-2xl p-5 sm:p-6 flex flex-col gap-5';

    const grid = document.createElement('div');
    grid.className = 'grid grid-cols-1 md:grid-cols-[210px_1fr] gap-5 items-start';

    const poster = createPosterFrame(
      d.poster,
      d.title,
      'max-w-[210px] mx-auto md:mx-0 shadow-[4px_4px_0_0_var(--shadow-ink)]'
    );

    const infoCol = document.createElement('div');
    infoCol.className = 'flex flex-col gap-3 min-w-0';

    const h2 = document.createElement('h2');
    h2.className = 'text-xl sm:text-2xl font-extrabold tracking-tight leading-snug';
    h2.textContent = d.title;
    infoCol.appendChild(h2);

    const metaRow = document.createElement('div');
    metaRow.className = 'flex flex-wrap items-center gap-2';
    if (d.score) {
      const sc = document.createElement('span');
      sc.className =
        'inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border-2 border-[var(--border-ink)] bg-[var(--pop-yellow)] text-[#111111] text-xs font-extrabold';
      sc.appendChild(createIcon('star', 13));
      const t = document.createElement('span');
      t.textContent = d.score;
      sc.appendChild(t);
      metaRow.appendChild(sc);
    }
    [d.status, d.type, d.studio, d.duration, d.season].filter(Boolean).forEach((val) => {
      const pill = document.createElement('span');
      pill.className =
        'px-2.5 py-1 rounded-lg border border-[var(--border-ink)]/40 bg-[var(--bg-surface-muted)] text-xs font-bold';
      pill.textContent = val;
      metaRow.appendChild(pill);
    });
    if (metaRow.childNodes.length > 0) infoCol.appendChild(metaRow);

    if (d.genres.length > 0) {
      const genreRow = document.createElement('div');
      genreRow.className = 'flex flex-wrap gap-1.5';
      d.genres.forEach((g) => {
        const chip = document.createElement('span');
        chip.className =
          'px-2.5 py-0.5 rounded-md border border-[var(--border-ink)] bg-[var(--bg-surface)] text-[11px] font-bold';
        chip.textContent = g;
        genreRow.appendChild(chip);
      });
      infoCol.appendChild(genreRow);
    }

    const synBox = document.createElement('div');
    synBox.className = 'flex flex-col gap-2 text-xs sm:text-sm leading-relaxed text-[var(--text-secondary)]';
    if (d.synopsis.length > 0) {
      d.synopsis.forEach((para) => {
        const p = document.createElement('p');
        p.textContent = para;
        synBox.appendChild(p);
      });
    } else {
      const p = document.createElement('p');
      p.textContent = 'Sinopsis belum tersedia untuk anime ini.';
      synBox.appendChild(p);
    }
    infoCol.appendChild(synBox);

    grid.append(poster, infoCol);
    detailCard.appendChild(grid);
    stage.appendChild(detailCard);

    // 2. Player Section (muncul saat episode dipilih)
    if (state.selectedEpisodeId) {
      stage.appendChild(renderPlayerSection());
    }

    // 3. Episode List
    const epCard = document.createElement('section');
    epCard.className = 'trove-surface rounded-2xl p-4 sm:p-5 flex flex-col gap-3.5';

    const epHead = document.createElement('div');
    epHead.className = 'flex flex-wrap items-center justify-between gap-2';
    const epTitle = document.createElement('h3');
    epTitle.className = 'text-sm sm:text-base font-extrabold';
    epTitle.textContent = `Daftar Episode (${d.episodes.length})`;

    const orderBtn = document.createElement('button');
    orderBtn.type = 'button';
    orderBtn.className =
      'px-3 py-1.5 rounded-lg border border-[var(--border-ink)]/50 bg-[var(--bg-surface-muted)] hover:bg-[var(--bg-surface)] text-xs font-bold cursor-pointer';
    orderBtn.textContent = state.reverseEpisodeOrder ? 'Urutan: Terawal -> Terbaru' : 'Urutan: Terbaru -> Terawal';
    orderBtn.addEventListener('click', () => {
      state.reverseEpisodeOrder = !state.reverseEpisodeOrder;
      state.episodePageIndex = 0;
      render();
    });

    epHead.append(epTitle, orderBtn);
    epCard.appendChild(epHead);

    if (d.episodes.length === 0) {
      const noEp = document.createElement('p');
      noEp.className = 'text-xs sm:text-sm font-bold text-[var(--text-secondary)]';
      noEp.textContent = ERROR_MESSAGE_DEFAULT;
      epCard.appendChild(noEp);
      stage.appendChild(epCard);
      return;
    }

    const orderedEpisodes = state.reverseEpisodeOrder ? [...d.episodes].reverse() : d.episodes;
    const totalPages = Math.ceil(orderedEpisodes.length / EPISODES_PER_PAGE);
    if (totalPages > 1) {
      const pageBar = document.createElement('div');
      pageBar.className = 'flex flex-wrap gap-1.5';
      for (let p = 0; p < totalPages; p++) {
        const start = p * EPISODES_PER_PAGE + 1;
        const end = Math.min((p + 1) * EPISODES_PER_PAGE, orderedEpisodes.length);
        const pBtn = document.createElement('button');
        pBtn.type = 'button';
        pBtn.className =
          p === state.episodePageIndex
            ? 'px-3 py-1.5 rounded-lg border-2 border-[var(--border-ink)] bg-[var(--pop-blue)] text-[#111111] text-xs font-extrabold cursor-pointer'
            : 'px-3 py-1.5 rounded-lg border border-[var(--border-ink)]/40 bg-[var(--bg-surface-muted)] text-xs font-bold cursor-pointer';
        pBtn.textContent = `Bagian ${start}–${end}`;
        pBtn.addEventListener('click', () => {
          state.episodePageIndex = p;
          render();
        });
        pageBar.appendChild(pBtn);
      }
      epCard.appendChild(pageBar);
    }

    const sliceStart = state.episodePageIndex * EPISODES_PER_PAGE;
    const pageEpisodes = orderedEpisodes.slice(sliceStart, sliceStart + EPISODES_PER_PAGE);

    const epGrid = document.createElement('div');
    epGrid.className = 'grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-2.5';

    pageEpisodes.forEach((ep) => {
      const isSelected = ep.episodeId === state.selectedEpisodeId;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = isSelected
        ? 'p-2.5 rounded-xl border-2 border-[var(--border-ink)] bg-[var(--pop-yellow)] text-[#111111] shadow-[2px_2px_0_0_var(--shadow-ink)] text-left flex flex-col gap-0.5 cursor-pointer'
        : 'p-2.5 rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-muted)] text-left flex flex-col gap-0.5 cursor-pointer transition-colors';

      const epNum = document.createElement('span');
      epNum.className = 'text-xs sm:text-sm font-extrabold';
      epNum.textContent = `Episode ${ep.label}`;

      if (ep.date) {
        const dt = document.createElement('span');
        dt.className = 'text-[10px] font-semibold opacity-75 truncate';
        dt.textContent = ep.date;
        btn.append(epNum, dt);
      } else {
        btn.appendChild(epNum);
      }

      btn.addEventListener('click', () => openEpisode(ep.episodeId));
      epGrid.appendChild(btn);
    });

    epCard.appendChild(epGrid);
    stage.appendChild(epCard);
  }

  function render() {
    if (disposed) return;
    stage.innerHTML = '';
    if (state.view === 'detail') {
      renderDetailView();
    } else {
      renderSearchView();
    }
  }

  // Initial Boot
  if (state.searchQuery) {
    executeSearch(state.searchQuery);
  } else {
    loadHomeFeed();
  }

  return root;
}
