/**
 * ============================================================================
 * ANIME STUDIO — Centralized Production Multi-Provider API Client
 * ============================================================================
 * Production Base URL: https://trove-anime-studio-api.vercel.app
 * Providers: AniList + Kitsu + optional TMDB (when configured) + Official YouTube
 * Supplemental official AniList metadata (trailer & relations): AniList GraphQL
 * ============================================================================
 */

export const ANIME_STUDIO_BASE_URL = 'https://trove-anime-studio-api.vercel.app';
const ANILIST_GRAPHQL_URL = 'https://graphql.anilist.co';
const YOUTUBE_IFRAME_API_URL = 'https://www.youtube.com/iframe_api';

export const ANIME_ENDPOINTS = Object.freeze({
  health: '/api/health',
  trending: '/api/anime/trending',
  search: '/api/anime/search',
  airing: '/api/anime/airing',
  genres: '/api/anime/genres',
  browse: '/api/anime/browse',
  detail: (id) => `/api/anime/${encodeURIComponent(String(id || '').trim())}`,
  sourcesStatus: '/api/sources/status',
  discoverTrending: '/api/discover/anime/trending',
  discoverSearch: '/api/discover/anime/search',
  kitsuTrending: '/api/sources/kitsu/trending',
  kitsuSearch: '/api/sources/kitsu/search',
  kitsuDetail: (id) => `/api/sources/kitsu/${encodeURIComponent(String(id || '').trim())}`,
  tmdbTrending: '/api/sources/tmdb/trending',
  tmdbSearch: '/api/sources/tmdb/search',
  youtubeLatest: '/api/sources/youtube/latest',
  youtubeSearch: '/api/sources/youtube/search',
});

export const ANIME_SEASONS = Object.freeze(['WINTER', 'SPRING', 'SUMMER', 'FALL']);
export const ANIME_FORMATS = Object.freeze([
  'TV',
  'TV_SHORT',
  'MOVIE',
  'SPECIAL',
  'OVA',
  'ONA',
  'MUSIC',
]);
export const ANIME_STATUSES = Object.freeze([
  'FINISHED',
  'RELEASING',
  'NOT_YET_RELEASED',
  'CANCELLED',
  'HIATUS',
]);
export const ANIME_SORTS = Object.freeze([
  'TRENDING_DESC',
  'POPULARITY_DESC',
  'SCORE_DESC',
  'START_DATE_DESC',
  'FAVOURITES_DESC',
]);

export const PROVIDER_DISPLAY_NAMES = Object.freeze({
  anilist: 'AniList',
  kitsu: 'Kitsu',
  tmdb: 'TMDB',
  'youtube-official': 'YouTube Resmi',
});

const REQUEST_TIMEOUT_MS = 20000;
const CACHE_TTLS = {
  health: 2 * 60 * 1000,
  sourcesStatus: 2 * 60 * 1000,
  genres: 30 * 60 * 1000,
  trending: 5 * 60 * 1000,
  browse: 5 * 60 * 1000,
  search: 3 * 60 * 1000,
  airing: 2 * 60 * 1000,
  detail: 10 * 60 * 1000,
  youtube: 3 * 60 * 1000,
  supplement: 15 * 60 * 1000,
};

const BLOCKED_ADULT_GENRES = new Set(['hentai', 'ecchi', 'erotica']);
const SUBSCRIPTIONS_STORAGE_KEY = 'trove-anime-subscriptions-v1';
const EPISODE_PROGRESS_STORAGE_KEY = 'trove-anime-progress-v1';

/** @type {Map<string, { expiresAt: number, data: any }>} */
const responseCache = new Map();
/** @type {Map<string, Promise<any>>} */
const inflightRequests = new Map();
/** @type {Promise<any> | null} */
let ytApiLoadPromise = null;

/**
 * UI session state preserved across in-tool navigation (catalogue <-> detail).
 */
export const animeSessionState = {
  activeTab: 'trending',
  searchQuery: '',
  searchResults: [],
  searchProviders: [],
  searchHasNextPage: false,
  searchDegraded: false,
  searchPage: 1,
  youtubeQuery: '',
  sourcesStatus: null,
  browseFilters: {
    genre: '',
    season: '',
    seasonYear: '',
    format: '',
    status: '',
    sort: 'POPULARITY_DESC',
  },
  discoveredIds: [],
  /** @type {Map<string, any>} */
  discoveredItems: new Map(),
};

let queueTail = Promise.resolve();
let lastDispatchMs = 0;
const MIN_DISPATCH_GAP_MS = 180;

function enqueueSerialized(task, signal) {
  const run = async () => {
    if (signal?.aborted) {
      const err = new Error('Permintaan dibatalkan.');
      err.name = 'AbortError';
      throw err;
    }
    const elapsed = Date.now() - lastDispatchMs;
    if (elapsed < MIN_DISPATCH_GAP_MS) {
      await waitWithAbort(MIN_DISPATCH_GAP_MS - elapsed, signal);
    }
    lastDispatchMs = Date.now();
    return task();
  };
  const next = queueTail.then(run, run);
  queueTail = next.catch(() => {});
  return next;
}

function waitWithAbort(ms, signal) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      const err = new Error('Permintaan dibatalkan.');
      err.name = 'AbortError';
      reject(err);
      return;
    }
    const t = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(t);
      const err = new Error('Permintaan dibatalkan.');
      err.name = 'AbortError';
      reject(err);
    };
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

export class AnimeApiError extends Error {
  constructor(message, opts = {}) {
    super(message);
    this.name = 'AnimeApiError';
    this.status = opts.status || 0;
    this.code = opts.code || 'ANIME_ERROR';
    this.retryAfterSec = opts.retryAfterSec || 0;
  }
}

export function buildAnimeUrl(path, params = {}) {
  const url = new URL(path, ANIME_STUDIO_BASE_URL);
  Object.entries(params || {}).forEach(([key, val]) => {
    if (val === undefined || val === null || val === '') return;
    url.searchParams.set(key, String(val));
  });
  return url.toString();
}

export function safeExternalUrl(rawUrl) {
  if (typeof rawUrl !== 'string') return '';
  const trimmed = rawUrl.trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return '';
  } catch {
    return '';
  }
}

export function getAnimeCoverProxyFallback(coverUrl) {
  const safe = safeExternalUrl(coverUrl);
  if (!safe || !safe.startsWith('https://')) return '';
  try {
    const host = new URL(safe).hostname.toLowerCase();
    if (host === 'anilist.co' || host.endsWith('.anilist.co')) {
      return `/api/proxy-image?url=${encodeURIComponent(safe)}`;
    }
    return '';
  } catch {
    return '';
  }
}

function parseRetryAfter(headerVal) {
  if (!headerVal) return 0;
  const num = Number(headerVal);
  if (Number.isFinite(num) && num > 0) return Math.ceil(num);
  const dateMs = Date.parse(headerVal);
  if (Number.isFinite(dateMs)) {
    return Math.max(1, Math.ceil((dateMs - Date.now()) / 1000));
  }
  return 0;
}

function mapAnimeHttpError(status, apiBody, retryAfterSec) {
  const msg =
    typeof apiBody?.error === 'string'
      ? apiBody.error
      : apiBody?.error?.message || apiBody?.message || '';

  if (status === 400) {
    return new AnimeApiError(msg || 'Parameter filter atau pencarian tidak valid (HTTP 400).', {
      status,
      code: 'BAD_REQUEST',
    });
  }
  if (status === 404) {
    return new AnimeApiError(msg || 'Data anime tidak ditemukan (HTTP 404).', {
      status,
      code: 'NOT_FOUND',
    });
  }
  if (status === 429) {
    const waitInfo =
      retryAfterSec > 0 ? ` Coba lagi dalam ${retryAfterSec} detik.` : ' Tunggu beberapa detik lalu coba lagi.';
    return new AnimeApiError(`Batas permintaan penyedia anime tercapai (HTTP 429).${waitInfo}`, {
      status,
      code: 'RATE_LIMITED',
      retryAfterSec,
    });
  }
  if (status === 500 || status === 502 || status === 503) {
    return new AnimeApiError(
      msg || `Penyedia Anime Studio sedang tidak tersedia sementara (HTTP ${status}). Klik Coba Lagi.`,
      {
        status,
        code: 'UPSTREAM_UNAVAILABLE',
        retryAfterSec,
      }
    );
  }
  return new AnimeApiError(msg || `Gagal memuat data Anime Studio (HTTP ${status}).`, {
    status,
    code: 'HTTP_ERROR',
  });
}

async function fetchOnce(url, signal) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(new Error('TIMEOUT')), REQUEST_TIMEOUT_MS);
  const onExternalAbort = () => controller.abort(signal?.reason || new Error('ABORTED'));

  if (signal) {
    if (signal.aborted) {
      clearTimeout(timer);
      const abortErr = new Error('Permintaan dibatalkan.');
      abortErr.name = 'AbortError';
      throw abortErr;
    }
    signal.addEventListener('abort', onExternalAbort, { once: true });
  }

  try {
    const response = await fetch(url, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });

    const retryAfterSec = parseRetryAfter(response.headers.get('retry-after'));
    let json = null;
    try {
      json = await response.json();
    } catch {
      json = null;
    }

    if (!response.ok) {
      throw mapAnimeHttpError(response.status, json, retryAfterSec);
    }

    if (!json || typeof json !== 'object') {
      throw new AnimeApiError('Respons server Anime Studio tidak valid.', {
        code: 'INVALID_JSON',
      });
    }

    return json;
  } catch (err) {
    if (err instanceof AnimeApiError) throw err;
    if (err instanceof Error && err.name === 'AbortError') {
      if (signal?.aborted) throw err;
      throw new AnimeApiError('Permintaan ke Anime Studio API melewati batas waktu.', {
        code: 'TIMEOUT',
      });
    }
    throw new AnimeApiError('Tidak dapat terhubung ke server Anime Studio API.', {
      code: 'NETWORK_ERROR',
    });
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', onExternalAbort);
  }
}

async function animeRequest(path, params = {}, options = {}) {
  const url = buildAnimeUrl(path, params);
  const ttlMs = options.ttlMs ?? 0;

  if (!options.force && ttlMs > 0) {
    const cached = responseCache.get(url);
    if (cached && Date.now() < cached.expiresAt) {
      return cached.data;
    }
  }

  if (!options.force && !options.signal && inflightRequests.has(url)) {
    return inflightRequests.get(url);
  }

  const runWithRetry = async () => {
    const maxAttempts = options.maxAttempts ?? 2;
    let lastError = null;
    for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
      try {
        const json = await enqueueSerialized(() => fetchOnce(url, options.signal), options.signal);
        if (ttlMs > 0) {
          responseCache.set(url, {
            expiresAt: Date.now() + ttlMs,
            data: json,
          });
        }
        return json;
      } catch (err) {
        lastError = err;
        if (err instanceof Error && err.name === 'AbortError') throw err;
        const transient =
          err instanceof AnimeApiError &&
          (err.status === 429 || err.status === 500 || err.status === 502 || err.status === 503);
        if (transient && attempt < maxAttempts) {
          const delayMs =
            err.retryAfterSec > 0 ? Math.min(err.retryAfterSec * 1000, 4000) : 900;
          await waitWithAbort(delayMs, options.signal);
          continue;
        }
        throw err;
      }
    }
    throw lastError;
  };

  if (!options.signal) {
    const promise = runWithRetry().finally(() => inflightRequests.delete(url));
    inflightRequests.set(url, promise);
    return promise;
  }

  return runWithRetry();
}

// ============================================================================
// MULTI-PROVIDER IDENTITY & FIELD NORMALIZERS
// ============================================================================

export function resolveAnimeRecordRoute(item) {
  if (!item || typeof item !== 'object') {
    return {
      provider: 'anilist',
      id: '',
      key: '',
      sourceUrl: '',
      sourceProviders: [],
      providerRecords: [],
    };
  }

  const records = Array.isArray(item.providerRecords) ? item.providerRecords : [];
  const sourceProviders = Array.isArray(item.sourceProviders)
    ? item.sourceProviders.filter(Boolean)
    : item.source
      ? [String(item.source)]
      : ['anilist'];

  // Prioritaskan AniList jika tersedia karena menyediakan detail penuh (trailer, studio, jadwal, episode)
  const anilistRec = records.find((r) => String(r?.provider || '').toLowerCase() === 'anilist' && r?.id);
  if (anilistRec) {
    const id = String(anilistRec.id).trim();
    return {
      provider: 'anilist',
      id,
      key: `anilist:${id}`,
      sourceUrl: safeExternalUrl(anilistRec.sourceUrl || item.sourceUrl),
      sourceProviders,
      providerRecords: records,
    };
  }

  const kitsuRec = records.find((r) => String(r?.provider || '').toLowerCase() === 'kitsu' && r?.id);
  if (kitsuRec || String(item.source || '').toLowerCase() === 'kitsu') {
    const id = String(kitsuRec?.id || item.id || '').trim();
    return {
      provider: 'kitsu',
      id,
      key: `kitsu:${id}`,
      sourceUrl: safeExternalUrl(kitsuRec?.sourceUrl || item.sourceUrl),
      sourceProviders,
      providerRecords: records,
    };
  }

  const explicitProvider = String(item.provider || item.source || '').toLowerCase();
  if (explicitProvider && explicitProvider !== 'anilist') {
    const id = String(item.id || '').trim();
    return {
      provider: explicitProvider,
      id,
      key: `${explicitProvider}:${id}`,
      sourceUrl: safeExternalUrl(item.sourceUrl),
      sourceProviders,
      providerRecords: records,
    };
  }

  const id = String(item.id || '').trim();
  return {
    provider: 'anilist',
    id,
    key: `anilist:${id}`,
    sourceUrl: safeExternalUrl(item.sourceUrl),
    sourceProviders,
    providerRecords: records,
  };
}

export function getAnimeRecordKey(itemOrProvider, maybeId) {
  if (typeof itemOrProvider === 'object' && itemOrProvider !== null) {
    return resolveAnimeRecordRoute(itemOrProvider).key;
  }
  const prov = String(itemOrProvider || 'anilist').toLowerCase().trim() || 'anilist';
  const id = String(maybeId || '').trim();
  return id ? `${prov}:${id}` : '';
}

export function pickAnimePoster(item) {
  if (!item || typeof item !== 'object') return '';
  if (typeof item.posterImage === 'string') {
    const u = safeExternalUrl(item.posterImage);
    if (u) return u;
  }
  if (typeof item.coverImage === 'string') {
    const u = safeExternalUrl(item.coverImage);
    if (u) return u;
  }
  if (item.coverImage && typeof item.coverImage === 'object') {
    const u = safeExternalUrl(
      item.coverImage.extraLarge || item.coverImage.large || item.coverImage.medium || ''
    );
    if (u) return u;
  }
  if (typeof item.bannerImage === 'string') {
    const u = safeExternalUrl(item.bannerImage);
    if (u) return u;
  }
  return '';
}

export function pickAnimeBanner(item) {
  if (!item || typeof item !== 'object') return '';
  const banner = safeExternalUrl(item.bannerImage || '');
  if (banner) return banner;
  if (typeof item.coverImage === 'string') {
    const c = safeExternalUrl(item.coverImage);
    if (c) return c;
  }
  return pickAnimePoster(item);
}

export function pickAnimeSynopsis(item) {
  if (!item || typeof item !== 'object') return '';
  return String(item.description || item.synopsis || '').trim();
}

export function pickAnimeScoreOutOfTen(item) {
  if (!item || typeof item !== 'object') return '';
  const avgScore = Number(item.averageScore);
  if (Number.isFinite(avgScore) && avgScore > 0) {
    return (avgScore > 10 ? avgScore / 10 : avgScore).toFixed(2);
  }
  const avgRating = Number(item.averageRating);
  if (Number.isFinite(avgRating) && avgRating > 0) {
    return (avgRating > 10 ? avgRating / 10 : avgRating).toFixed(2);
  }
  return '';
}

export function pickAnimeEpisodeCount(item) {
  if (!item || typeof item !== 'object') return null;
  const val = item.episodes ?? item.episodeCount ?? null;
  const num = Number(val);
  return Number.isFinite(num) && num > 0 ? num : null;
}

export function pickAnimeDuration(item) {
  if (!item || typeof item !== 'object') return null;
  const val = item.duration ?? item.episodeLength ?? null;
  const num = Number(val);
  return Number.isFinite(num) && num > 0 ? num : null;
}

export function formatProviderLabel(providerId) {
  const key = String(providerId || '').toLowerCase();
  return PROVIDER_DISPLAY_NAMES[key] || (key ? key.toUpperCase() : 'Sumber');
}

function isAdultFiltered(item) {
  if (!item || typeof item !== 'object') return true;
  if (item.isAdult) return true;
  const age = String(item.ageRating || '').toUpperCase();
  if (age === 'R18' || age === 'RX') return true;
  return false;
}

function recordDiscoveredItems(items) {
  if (!Array.isArray(items)) return;
  for (const item of items) {
    if (!item || isAdultFiltered(item)) continue;
    const route = resolveAnimeRecordRoute(item);
    if (!route.key) continue;
    animeSessionState.discoveredItems.set(route.key, item);
    if (!animeSessionState.discoveredIds.includes(route.key)) {
      animeSessionState.discoveredIds.unshift(route.key);
      if (animeSessionState.discoveredIds.length > 24) {
        animeSessionState.discoveredIds.pop();
      }
    }
  }
}

export function isProviderConfiguredActive(sourcesStatus, providerId) {
  const providers = Array.isArray(sourcesStatus?.providers) ? sourcesStatus.providers : [];
  const p = providers.find((item) => String(item?.id || '').toLowerCase() === String(providerId).toLowerCase());
  return Boolean(p && p.configured === true && String(p.status || '').toLowerCase() === 'ok');
}

export function evaluateDiscoverSearchHasNextPage(providersArr = []) {
  if (!Array.isArray(providersArr)) return false;
  return providersArr.some((p) => {
    if (!p || String(p.status || '').toLowerCase() !== 'ok') return false;
    const pag = p.pagination;
    if (!pag || typeof pag !== 'object') return false;
    return Boolean(pag.hasNextPage || pag.next);
  });
}

// ============================================================================
// ENDPOINT FETCHERS (LEGACY ANILIST + MULTI-PROVIDER + OFFICIAL YOUTUBE)
// ============================================================================

export async function fetchAnimeHealth(opts = {}) {
  return animeRequest(ANIME_ENDPOINTS.health, {}, { ...opts, ttlMs: CACHE_TTLS.health });
}

export async function fetchSourcesStatus({ force = false, signal } = {}) {
  const data = await animeRequest(
    ANIME_ENDPOINTS.sourcesStatus,
    {},
    { force, signal, ttlMs: CACHE_TTLS.sourcesStatus }
  );
  animeSessionState.sourcesStatus = data;
  return data;
}

export async function fetchDiscoverTrending({ perPage = 20, force = false, signal } = {}) {
  const data = await animeRequest(
    ANIME_ENDPOINTS.discoverTrending,
    { perPage },
    { force, signal, ttlMs: CACHE_TTLS.trending }
  );
  const safeResults = (Array.isArray(data.results) ? data.results : []).filter((m) => !isAdultFiltered(m));
  recordDiscoveredItems(safeResults);
  return { ...data, results: safeResults };
}

export async function searchDiscoverAnime({ q, page = 1, perPage = 20, force = false, signal } = {}) {
  const query = String(q || '').trim();
  if (!query) {
    throw new AnimeApiError('Masukkan judul anime yang ingin dicari.', {
      status: 400,
      code: 'QUERY_REQUIRED',
    });
  }
  const data = await animeRequest(
    ANIME_ENDPOINTS.discoverSearch,
    { q: query, page, perPage },
    { force, signal, ttlMs: CACHE_TTLS.search }
  );
  const safeResults = (Array.isArray(data.results) ? data.results : []).filter((m) => !isAdultFiltered(m));
  recordDiscoveredItems(safeResults);
  const hasNextPage = evaluateDiscoverSearchHasNextPage(data.providers);
  return { ...data, results: safeResults, hasNextPage };
}

export async function fetchKitsuTrending({ limit = 20, force = false, signal } = {}) {
  const data = await animeRequest(
    ANIME_ENDPOINTS.kitsuTrending,
    { limit },
    { force, signal, ttlMs: CACHE_TTLS.trending }
  );
  const safeResults = (Array.isArray(data.results) ? data.results : []).filter((m) => !isAdultFiltered(m));
  recordDiscoveredItems(safeResults);
  return { ...data, results: safeResults };
}

export async function searchKitsuAnime({ q, limit = 20, offset = 0, force = false, signal } = {}) {
  const query = String(q || '').trim();
  if (!query) {
    throw new AnimeApiError('Masukkan judul anime yang ingin dicari.', {
      status: 400,
      code: 'QUERY_REQUIRED',
    });
  }
  const data = await animeRequest(
    ANIME_ENDPOINTS.kitsuSearch,
    { q: query, limit, offset },
    { force, signal, ttlMs: CACHE_TTLS.search }
  );
  const safeResults = (Array.isArray(data.results) ? data.results : []).filter((m) => !isAdultFiltered(m));
  recordDiscoveredItems(safeResults);
  return { ...data, results: safeResults };
}

export async function fetchKitsuDetail(id, { force = false, signal } = {}) {
  const cleanId = String(id || '').trim();
  if (!cleanId) {
    throw new AnimeApiError('ID Kitsu tidak valid.', { status: 400, code: 'INVALID_ID' });
  }
  const item = await animeRequest(
    ANIME_ENDPOINTS.kitsuDetail(cleanId),
    {},
    { force, signal, ttlMs: CACHE_TTLS.detail }
  );
  if (isAdultFiltered(item)) {
    throw new AnimeApiError('Konten ini tidak tersedia dalam katalog ramah usia.', {
      status: 403,
      code: 'ADULT_FILTERED',
    });
  }
  recordDiscoveredItems([item]);
  return item;
}

export async function fetchTmdbTrending({ page = 1, force = false, signal } = {}) {
  const statusData = animeSessionState.sourcesStatus || (await fetchSourcesStatus({ signal }));
  if (!isProviderConfiguredActive(statusData, 'tmdb')) {
    throw new AnimeApiError('Provider TMDB belum dikonfigurasi pada backend.', {
      status: 503,
      code: 'PROVIDER_NOT_CONFIGURED',
    });
  }
  return animeRequest(
    ANIME_ENDPOINTS.tmdbTrending,
    { page },
    { force, signal, ttlMs: CACHE_TTLS.trending }
  );
}

export async function searchTmdbAnime({ q, page = 1, force = false, signal } = {}) {
  const statusData = animeSessionState.sourcesStatus || (await fetchSourcesStatus({ signal }));
  if (!isProviderConfiguredActive(statusData, 'tmdb')) {
    throw new AnimeApiError('Provider TMDB belum dikonfigurasi pada backend.', {
      status: 503,
      code: 'PROVIDER_NOT_CONFIGURED',
    });
  }
  return animeRequest(
    ANIME_ENDPOINTS.tmdbSearch,
    { q: String(q || '').trim(), page },
    { force, signal, ttlMs: CACHE_TTLS.search }
  );
}

export async function fetchYoutubeLatest({ limit = 20, force = false, signal } = {}) {
  return animeRequest(
    ANIME_ENDPOINTS.youtubeLatest,
    { limit },
    { force, signal, ttlMs: CACHE_TTLS.youtube }
  );
}

export async function searchYoutubeVideos({ q, limit = 12, force = false, signal } = {}) {
  const query = String(q || '').trim();
  if (!query) {
    return fetchYoutubeLatest({ limit, force, signal });
  }
  return animeRequest(
    ANIME_ENDPOINTS.youtubeSearch,
    { q: query, limit },
    { force, signal, ttlMs: CACHE_TTLS.youtube }
  );
}

export async function fetchAnimeGenres({ force = false, signal } = {}) {
  const data = await animeRequest(
    ANIME_ENDPOINTS.genres,
    {},
    { force, signal, ttlMs: CACHE_TTLS.genres }
  );
  const rawGenres = Array.isArray(data.genres) ? data.genres : [];
  const rawTags = Array.isArray(data.tags) ? data.tags : [];
  return {
    genres: rawGenres.filter((g) => !BLOCKED_ADULT_GENRES.has(String(g).toLowerCase())),
    tags: rawTags.filter((t) => !BLOCKED_ADULT_GENRES.has(String(t).toLowerCase())),
  };
}

export async function fetchAnimeTrending({ page = 1, perPage = 20, force = false, signal } = {}) {
  const data = await animeRequest(
    ANIME_ENDPOINTS.trending,
    { page, perPage },
    { force, signal, ttlMs: CACHE_TTLS.trending }
  );
  const safeResults = (Array.isArray(data.results) ? data.results : []).filter((m) => !isAdultFiltered(m));
  recordDiscoveredItems(safeResults);
  return { ...data, results: safeResults };
}

export async function searchAnime({ q, page = 1, perPage = 20, force = false, signal } = {}) {
  const query = String(q || '').trim();
  if (!query) {
    throw new AnimeApiError('Masukkan judul anime yang ingin dicari.', {
      status: 400,
      code: 'QUERY_REQUIRED',
    });
  }
  const data = await animeRequest(
    ANIME_ENDPOINTS.search,
    { q: query, page, perPage },
    { force, signal, ttlMs: CACHE_TTLS.search }
  );
  const safeResults = (Array.isArray(data.results) ? data.results : []).filter((m) => !isAdultFiltered(m));
  recordDiscoveredItems(safeResults);
  return { ...data, results: safeResults };
}

export function sanitizeBrowseParams(raw = {}) {
  const params = {};
  if (raw.genre) {
    const g = String(raw.genre).trim();
    if (g && !BLOCKED_ADULT_GENRES.has(g.toLowerCase())) {
      params.genre = g;
    }
  }
  if (raw.season && ANIME_SEASONS.includes(String(raw.season).toUpperCase())) {
    params.season = String(raw.season).toUpperCase();
  }
  if (raw.seasonYear) {
    const yr = Number(raw.seasonYear);
    if (Number.isInteger(yr) && yr >= 1940 && yr <= new Date().getFullYear() + 3) {
      params.seasonYear = yr;
    }
  }
  if (raw.format && ANIME_FORMATS.includes(String(raw.format).toUpperCase())) {
    params.format = String(raw.format).toUpperCase();
  }
  if (raw.status && ANIME_STATUSES.includes(String(raw.status).toUpperCase())) {
    params.status = String(raw.status).toUpperCase();
  }
  if (raw.sort && ANIME_SORTS.includes(String(raw.sort).toUpperCase())) {
    params.sort = String(raw.sort).toUpperCase();
  }
  params.page = Math.max(1, Number(raw.page) || 1);
  params.perPage = Math.min(50, Math.max(1, Number(raw.perPage) || 20));
  return params;
}

export async function browseAnime(filters = {}, { force = false, signal } = {}) {
  const cleanParams = sanitizeBrowseParams(filters);
  const data = await animeRequest(
    ANIME_ENDPOINTS.browse,
    cleanParams,
    { force, signal, ttlMs: CACHE_TTLS.browse }
  );
  const safeResults = (Array.isArray(data.results) ? data.results : []).filter((m) => !isAdultFiltered(m));
  recordDiscoveredItems(safeResults);
  return { ...data, results: safeResults };
}

export async function fetchAnimeAiring({ force = false, signal } = {}) {
  const data = await animeRequest(
    ANIME_ENDPOINTS.airing,
    {},
    { force, signal, ttlMs: CACHE_TTLS.airing }
  );
  const raw = Array.isArray(data.results) ? data.results : [];
  const safeResults = raw.filter((item) => !item?.media?.isAdult);
  recordDiscoveredItems(safeResults.map((r) => r.media).filter(Boolean));
  return { ...data, results: safeResults };
}

export async function fetchAnimeDetail(id, { force = false, signal } = {}) {
  const numId = Number(id);
  if (!Number.isInteger(numId) || numId <= 0) {
    throw new AnimeApiError('ID anime AniList tidak valid.', { status: 400, code: 'INVALID_ID' });
  }
  const media = await animeRequest(
    ANIME_ENDPOINTS.detail(numId),
    {},
    { force, signal, ttlMs: CACHE_TTLS.detail }
  );
  if (isAdultFiltered(media)) {
    throw new AnimeApiError('Konten ini tidak tersedia dalam katalog ramah usia.', {
      status: 403,
      code: 'ADULT_FILTERED',
    });
  }
  recordDiscoveredItems([media]);
  return media;
}

/**
 * Ambil suplemen metadata resmi dari AniList GraphQL (trailer YouTube & Anime Terkait/relations).
 * Bersifat opsional dan fail-safe: mengembalikan null jika jaringan/rate limit gagal.
 */
export async function fetchAnimeSupplement(id, { signal } = {}) {
  const numId = Number(id);
  if (!Number.isInteger(numId) || numId <= 0) return null;

  const cacheKey = `anilist-supplement-${numId}`;
  const cached = responseCache.get(cacheKey);
  if (cached && Date.now() < cached.expiresAt) {
    return cached.data;
  }

  const query = `query ($id: Int) {
    Media(id: $id, type: ANIME, isAdult: false) {
      id
      trailer { id site thumbnail }
      relations {
        edges {
          relationType
          node {
            id
            type
            format
            episodes
            averageScore
            status
            isAdult
            title { romaji english native }
            coverImage { extraLarge large }
          }
        }
      }
    }
  }`;

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 9000);
    const onExt = () => controller.abort();
    signal?.addEventListener('abort', onExt, { once: true });

    try {
      const res = await fetch(ANILIST_GRAPHQL_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({ query, variables: { id: numId } }),
        signal: controller.signal,
      });
      if (!res.ok) return null;
      const json = await res.json();
      const media = json?.data?.Media;
      if (!media) return null;

      const edges = Array.isArray(media?.relations?.edges) ? media.relations.edges : [];
      const relatedAnime = [];
      const seenIds = new Set([numId]);
      for (const edge of edges) {
        const node = edge?.node;
        if (!node || node.type !== 'ANIME' || node.isAdult || seenIds.has(node.id)) continue;
        seenIds.add(node.id);
        relatedAnime.push({
          ...node,
          relationType: edge.relationType || 'OTHER',
        });
      }

      const payload = {
        trailer:
          media.trailer && media.trailer.id && media.trailer.site
            ? media.trailer
            : null,
        relations: relatedAnime,
      };
      responseCache.set(cacheKey, {
        expiresAt: Date.now() + CACHE_TTLS.supplement,
        data: payload,
      });
      return payload;
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener('abort', onExt);
    }
  } catch {
    return null;
  }
}

// ============================================================================
// OFFICIAL YOUTUBE IFRAME PLAYER API (LAZY SINGLETON) & EMBED EXTRACTION
// ============================================================================

export function loadYouTubeIframeApi() {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('YouTube IFrame Player hanya berjalan di browser.'));
  }
  if (window.YT && typeof window.YT.Player === 'function') {
    return Promise.resolve(window.YT);
  }
  if (ytApiLoadPromise) return ytApiLoadPromise;

  ytApiLoadPromise = new Promise((resolve, reject) => {
    const timeout = setTimeout(() => {
      ytApiLoadPromise = null;
      reject(new Error('Gagal memuat skrip resmi YouTube IFrame Player API (timeout).'));
    }, 12000);

    const finish = () => {
      clearTimeout(timeout);
      if (window.YT && typeof window.YT.Player === 'function') {
        resolve(window.YT);
      } else {
        ytApiLoadPromise = null;
        reject(new Error('Objek YouTube IFrame Player API tidak tersedia.'));
      }
    };

    const prevReady = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      try {
        if (typeof prevReady === 'function') prevReady();
      } catch {
        // abaikan callback eksternal
      }
      finish();
    };

    if (!document.querySelector('script[data-trove-yt-iframe-api="1"]')) {
      const script = document.createElement('script');
      script.src = YOUTUBE_IFRAME_API_URL;
      script.async = true;
      script.dataset.troveYtIframeApi = '1';
      script.onerror = () => {
        clearTimeout(timeout);
        ytApiLoadPromise = null;
        reject(new Error('Tidak dapat mengunduh skrip YouTube IFrame API.'));
      };
      document.head.appendChild(script);
    } else if (window.YT && typeof window.YT.Player === 'function') {
      finish();
    }
  });

  return ytApiLoadPromise;
}

/**
 * Ekstrak daftar video YouTube resmi dari:
 * 1) Official AniList Trailer (YouTube)
 * 2) Official YouTube video/playlist link dari AniList `externalLinks`
 */
export function extractOfficialYouTubeEmbeds(media, supplement) {
  const embeds = [];
  const seenKeys = new Set();

  const extLinks = Array.isArray(media?.externalLinks) ? media.externalLinks : [];
  for (const lnk of extLinks) {
    const safeUrl = safeExternalUrl(lnk?.url);
    if (!safeUrl) continue;
    try {
      const u = new URL(safeUrl);
      const host = u.hostname.toLowerCase();
      if (host.includes('youtube.com') || host === 'youtu.be') {
        const listId = u.searchParams.get('list');
        const vidId =
          host === 'youtu.be'
            ? u.pathname.replace(/^\/+/, '').split('/')[0]
            : u.searchParams.get('v');
        if (listId && /^[A-Za-z0-9_-]{10,60}$/.test(listId) && !seenKeys.has(`pl:${listId}`)) {
          seenKeys.add(`pl:${listId}`);
          embeds.push({
            id: `yt-pl-${listId}`,
            listId,
            videoId: '',
            label: `${lnk.site || 'YouTube'} (Playlist Resmi)`,
            kind: 'playlist',
            watchUrl: safeUrl,
          });
        } else if (vidId && /^[A-Za-z0-9_-]{11}$/.test(vidId) && !seenKeys.has(`v:${vidId}`)) {
          seenKeys.add(`v:${vidId}`);
          embeds.push({
            id: `yt-vid-${vidId}`,
            videoId: vidId,
            listId: '',
            label: `${lnk.site || 'YouTube'} (Resmi)`,
            kind: 'video',
            watchUrl: safeUrl,
          });
        }
      }
    } catch {
      // Abaikan URL malformed
    }
  }

  const tr = supplement?.trailer;
  if (
    tr &&
    String(tr.site || '').toLowerCase() === 'youtube' &&
    typeof tr.id === 'string' &&
    /^[A-Za-z0-9_-]{11}$/.test(tr.id.trim())
  ) {
    const tid = tr.id.trim();
    if (!seenKeys.has(`v:${tid}`)) {
      seenKeys.add(`v:${tid}`);
      embeds.push({
        id: `yt-tr-${tid}`,
        videoId: tid,
        listId: '',
        label: 'Trailer / PV Resmi (YouTube)',
        kind: 'trailer',
        watchUrl: `https://www.youtube.com/watch?v=${encodeURIComponent(tid)}`,
      });
    }
  }

  return embeds;
}

// ============================================================================
// LOCAL SUBSCRIPTIONS & EPISODE PROGRESS (PROVIDER-AWARE, BACKWARD COMPATIBLE)
// ============================================================================

export function getAnimeSubscriptionMap() {
  try {
    const raw = JSON.parse(localStorage.getItem(SUBSCRIPTIONS_STORAGE_KEY) || '{}');
    return raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  } catch {
    return {};
  }
}

export function isAnimeSubscribed(idOrItem, maybeProvider) {
  if (!idOrItem) return false;
  const map = getAnimeSubscriptionMap();
  if (typeof idOrItem === 'object') {
    const route = resolveAnimeRecordRoute(idOrItem);
    if (map[route.key]) return true;
    if (route.provider === 'anilist' && map[route.id]) return true;
    return false;
  }
  const key = getAnimeRecordKey(maybeProvider || 'anilist', idOrItem);
  if (key && map[key]) return true;
  if ((!maybeProvider || maybeProvider === 'anilist') && map[String(idOrItem)]) return true;
  return false;
}

export function getAnimeSubscriptionList() {
  const map = getAnimeSubscriptionMap();
  return Object.values(map)
    .filter((item) => item && item.id)
    .sort((a, b) => (b.subscribedAt || 0) - (a.subscribedAt || 0));
}

export function toggleAnimeSubscription(media, explicitProvider) {
  if (!media || !media.id) return false;
  const route = explicitProvider
    ? {
        provider: explicitProvider,
        id: String(media.id),
        key: getAnimeRecordKey(explicitProvider, media.id),
        sourceUrl: safeExternalUrl(media.sourceUrl),
      }
    : resolveAnimeRecordRoute(media);

  const map = getAnimeSubscriptionMap();
  const legacyHit = route.provider === 'anilist' && Boolean(map[route.id]);
  const currentActive = Boolean(map[route.key] || legacyHit);
  const next = !currentActive;

  if (next) {
    if (legacyHit) delete map[route.id];
    map[route.key] = {
      id: route.id,
      provider: route.provider,
      source: route.provider,
      sourceProviders: route.sourceProviders || [route.provider],
      providerRecords: route.providerRecords || [
        { provider: route.provider, id: route.id, sourceUrl: route.sourceUrl },
      ],
      sourceUrl: route.sourceUrl,
      title: typeof media.title === 'object' ? media.title : { canonical: String(media.title || '') },
      posterImage: pickAnimePoster(media),
      coverImage: media.coverImage || pickAnimePoster(media),
      format: media.format || '',
      status: media.status || '',
      episodes: pickAnimeEpisodeCount(media),
      averageScore: media.averageScore ?? null,
      averageRating: media.averageRating ?? null,
      seasonYear: media.seasonYear || media?.startDate?.year || null,
      subscribedAt: Date.now(),
    };
  } else {
    delete map[route.key];
    if (route.provider === 'anilist') delete map[route.id];
  }

  try {
    localStorage.setItem(SUBSCRIPTIONS_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Abaikan kuota penuh
  }
  return next;
}

export function getAnimeEpisodeProgress(idOrItem, maybeProvider = 'anilist') {
  if (!idOrItem) return 0;
  const key =
    typeof idOrItem === 'object'
      ? resolveAnimeRecordRoute(idOrItem).key
      : getAnimeRecordKey(maybeProvider, idOrItem);
  const rawId = typeof idOrItem === 'object' ? String(idOrItem.id || '') : String(idOrItem);
  try {
    const raw = JSON.parse(localStorage.getItem(EPISODE_PROGRESS_STORAGE_KEY) || '{}');
    const val = Number(raw?.[key] ?? (maybeProvider === 'anilist' ? raw?.[rawId] : 0) ?? 0);
    return Number.isFinite(val) && val > 0 ? val : 0;
  } catch {
    return 0;
  }
}

export function setAnimeEpisodeProgress(idOrItem, episodeNumber, maybeProvider = 'anilist') {
  if (!idOrItem) return;
  const ep = Number(episodeNumber);
  if (!Number.isFinite(ep) || ep < 0) return;
  const key =
    typeof idOrItem === 'object'
      ? resolveAnimeRecordRoute(idOrItem).key
      : getAnimeRecordKey(maybeProvider, idOrItem);
  if (!key) return;
  try {
    const raw = JSON.parse(localStorage.getItem(EPISODE_PROGRESS_STORAGE_KEY) || '{}');
    const map = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
    if (ep === 0) delete map[key];
    else map[key] = ep;
    localStorage.setItem(EPISODE_PROGRESS_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Abaikan kuota penuh
  }
}

// ============================================================================
// FORMATTING & SANITIZATION HELPERS
// ============================================================================

export function sanitizeAnimeDescriptionToParagraphs(rawDesc) {
  if (!rawDesc || typeof rawDesc !== 'string') return [];
  const cleaned = rawDesc
    .replace(/<\s*(script|style)[^>]*>[\s\S]*?<\/\s*\1\s*>/gi, '')
    .replace(/<\s*br\s*\/?>/gi, '\n')
    .replace(/<\/\s*p\s*>/gi, '\n\n');

  let decoded = cleaned;
  if (typeof DOMParser !== 'undefined') {
    try {
      const parsed = new DOMParser().parseFromString(`<div>${cleaned}</div>`, 'text/html');
      parsed.querySelectorAll('script, style').forEach((n) => n.remove());
      decoded = parsed.body?.textContent || cleaned;
    } catch {
      decoded = cleaned.replace(/<[^>]*>/g, '');
    }
  } else {
    decoded = cleaned.replace(/<[^>]*>/g, '');
  }

  return decoded
    .replace(/\r\n/g, '\n')
    .split(/\n{2,}/)
    .map((p) => p.replace(/[ \t]+\n/g, '\n').trim())
    .filter(Boolean);
}

export function pickAnimeTitle(media) {
  if (!media) return 'Judul Tidak Diketahui';
  if (typeof media.title === 'string' && media.title.trim()) return media.title.trim();
  return (
    media?.title?.canonical ||
    media?.title?.english ||
    media?.title?.romaji ||
    media?.title?.native ||
    'Judul Tidak Diketahui'
  );
}

export function formatAnimeFormat(fmt) {
  const key = fmt ? String(fmt).toUpperCase() : '';
  const map = {
    TV: 'TV',
    TV_SHORT: 'TV Short',
    MOVIE: 'Movie',
    SPECIAL: 'Special',
    OVA: 'OVA',
    ONA: 'ONA',
    MUSIC: 'Music',
  };
  return map[key] || (fmt ? String(fmt) : '');
}

export function formatAnimeStatus(status) {
  const key = status ? String(status).toUpperCase() : '';
  const map = {
    FINISHED: 'Selesai',
    CURRENT: 'Sedang Tayang',
    RELEASING: 'Sedang Tayang',
    NOT_YET_RELEASED: 'Belum Tayang',
    UPCOMING: 'Segera Tayang',
    TBA: 'Segera',
    CANCELLED: 'Dibatalkan',
    HIATUS: 'Hiatus',
  };
  return map[key] || (status ? String(status) : '');
}

export function formatRelationType(rel) {
  const map = {
    SEQUEL: 'Sekuel',
    PREQUEL: 'Prekuel',
    SIDE_STORY: 'Side Story',
    PARENT: 'Cerita Utama',
    SPIN_OFF: 'Spin-off',
    ALTERNATIVE: 'Versi Lain',
    SUMMARY: 'Ringkasan',
    ADAPTATION: 'Adaptasi',
    OTHER: 'Terkait',
  };
  return map[rel] || 'Terkait';
}

export function formatAnimeSeason(season, year) {
  const seasonMap = {
    WINTER: 'Winter',
    SPRING: 'Spring',
    SUMMER: 'Summer',
    FALL: 'Fall',
  };
  const s = season ? seasonMap[String(season).toUpperCase()] || season : '';
  if (s && year) return `${s} ${year}`;
  if (year) return String(year);
  return s;
}

export function getCurrentAnimeSeason() {
  const now = new Date();
  const month = now.getMonth() + 1;
  const year = now.getFullYear();
  if (month <= 3) return { season: 'WINTER', seasonYear: year };
  if (month <= 6) return { season: 'SPRING', seasonYear: year };
  if (month <= 9) return { season: 'SUMMER', seasonYear: year };
  return { season: 'FALL', seasonYear: year };
}

export function formatFuzzyDate(d) {
  if (!d) return '';
  if (typeof d === 'string') {
    const ms = Date.parse(d);
    if (Number.isFinite(ms)) {
      try {
        return new Intl.DateTimeFormat('id-ID', {
          day: 'numeric',
          month: 'short',
          year: 'numeric',
        }).format(new Date(ms));
      } catch {
        return d.slice(0, 10);
      }
    }
    return d;
  }
  if (!d.year) return '';
  if (d.month && d.day) {
    try {
      return new Intl.DateTimeFormat('id-ID', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      }).format(new Date(d.year, d.month - 1, d.day));
    } catch {
      return `${d.day}/${d.month}/${d.year}`;
    }
  }
  if (d.month) return `${d.month}/${d.year}`;
  return String(d.year);
}

export function formatLocalAiringTime(unixSeconds) {
  const ts = Number(unixSeconds);
  if (!Number.isFinite(ts) || ts <= 0) return '';
  try {
    return new Intl.DateTimeFormat('id-ID', {
      weekday: 'long',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(ts * 1000));
  } catch {
    return '';
  }
}

export function formatCountdown(airingAtUnix, timeUntilAiringSec) {
  const diffSec = Number.isFinite(Number(airingAtUnix))
    ? Math.floor(Number(airingAtUnix) - Date.now() / 1000)
    : Number(timeUntilAiringSec);
  if (!Number.isFinite(diffSec)) return '';
  if (diffSec <= 0) return 'Sudah / Sedang Tayang';
  const days = Math.floor(diffSec / 86400);
  const hours = Math.floor((diffSec % 86400) / 3600);
  const mins = Math.floor((diffSec % 3600) / 60);
  const parts = [];
  if (days > 0) parts.push(`${days} hari`);
  if (hours > 0 || days > 0) parts.push(`${hours} jam`);
  if (days === 0) parts.push(`${mins} menit`);
  return parts.join(' ');
}
