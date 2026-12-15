/**
 * ============================================================================
 * KOMIKU — Centralized Production API Client
 * ============================================================================
 * Production Base URL: https://trove-komiku-api.vercel.app
 * Provider: MangaDex (safe-rated catalogue, attribution & scanlation credit)
 * ============================================================================
 */

export const KOMIKU_BASE_URL = 'https://trove-komiku-api.vercel.app';

export const KOMIKU_ENDPOINTS = Object.freeze({
  health: '/health',
  providers: '/api/komiku/providers',
  search: '/api/komiku/search',
  trending: '/api/komiku/trending',
  latest: '/api/komiku/latest',
  mangaDetail: (id) => `/api/komiku/manga/${encodeURIComponent(String(id || '').trim())}`,
  mangaChapters: (id) =>
    `/api/komiku/manga/${encodeURIComponent(String(id || '').trim())}/chapters`,
  chapterPages: (id) =>
    `/api/komiku/chapter/${encodeURIComponent(String(id || '').trim())}/pages`,
});

const REQUEST_TIMEOUT_MS = 18000;
const CACHE_TTLS = {
  health: 120 * 1000,
  providers: 5 * 60 * 1000,
  trending: 2 * 60 * 1000,
  latest: 90 * 1000,
  search: 90 * 1000,
  detail: 3 * 60 * 1000,
  chapters: 2 * 60 * 1000,
  pages: 90 * 1000,
};

const LIKES_STORAGE_KEY = 'trove-komiku-likes-v1';
const PROGRESS_STORAGE_KEY = 'trove-komiku-progress-v1';

/** @type {Map<string, { expiresAt: number, data: any }>} */
const responseCache = new Map();
/** @type {Map<string, Promise<any>>} */
const inflightRequests = new Map();
/** @type {Map<string, string>} */
export const komikuCoverCache = new Map();

/**
 * UI session state preserved across in-tool navigation (home -> detail -> back).
 */
export const komikuSessionState = {
  searchQuery: '',
  searchItems: [],
  searchPagination: null,
  latestLanguage: 'all',
  preferredChapterLang: 'all',
};

export const KOMIKU_LANGUAGE_LABELS = Object.freeze({
  all: 'ID + EN (Gabungan)',
  id: 'Indonesia (ID)',
  en: 'English (EN)',
  ms: 'Melayu (MS)',
  'pt-br': 'Português (PT-BR)',
  es: 'Español (ES)',
  'es-la': 'Español LA (ES-LA)',
  fr: 'Français (FR)',
  ja: '日本語 (JA)',
  cs: 'Čeština (CS)',
  ru: 'Русский (RU)',
});

const FALLBACK_CHAPTER_LANGS = ['ms', 'pt-br', 'es', 'es-la', 'fr', 'ja', 'cs', 'ru'];

export class KomikuApiError extends Error {
  /**
   * @param {string} message
   * @param {{ status?: number, code?: string, retryAfterSec?: number }} [opts]
   */
  constructor(message, opts = {}) {
    super(message);
    this.name = 'KomikuApiError';
    this.status = opts.status || 0;
    this.code = opts.code || 'KOMIKU_ERROR';
    this.retryAfterSec = opts.retryAfterSec || 0;
  }
}

export function buildKomikuUrl(path, params = {}) {
  const url = new URL(path, KOMIKU_BASE_URL);
  Object.entries(params || {}).forEach(([key, val]) => {
    if (val === undefined || val === null || val === '') return;
    url.searchParams.set(key, String(val));
  });
  return url.toString();
}

export function resolveKomikuImageUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return '';
  const trimmed = rawUrl.trim();
  if (!trimmed) return '';
  try {
    const resolved = new URL(trimmed, KOMIKU_BASE_URL);
    if (resolved.protocol !== 'https:' && resolved.protocol !== 'http:') return '';
    return resolved.toString();
  } catch {
    return '';
  }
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

/**
 * Fallback proxy URL jika sampul MangaDex gagal dimuat langsung oleh browser.
 */
export function getKomikuCoverProxyFallback(coverUrl) {
  const safe = safeExternalUrl(coverUrl);
  if (!safe || !safe.startsWith('https://')) return '';
  try {
    const host = new URL(safe).hostname.toLowerCase();
    if (host === 'mangadex.org' || host.endsWith('.mangadex.org')) {
      return `/api/proxy-image?url=${encodeURIComponent(safe)}`;
    }
    return '';
  } catch {
    return '';
  }
}

export function isChapterHostedReadable(ch) {
  if (!ch || !ch.id) return false;
  if (typeof ch.pages === 'number' && ch.pages <= 0) return false;
  return true;
}

function cacheMangaCovers(list) {
  if (!Array.isArray(list)) return;
  list.forEach((m) => {
    if (m?.id && m?.cover) {
      const safe = safeExternalUrl(m.cover);
      if (safe) komikuCoverCache.set(m.id, safe);
    }
  });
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

function mapKomikuHttpError(status, apiBody, retryAfterSec) {
  const backendMsg =
    apiBody?.error?.message ||
    (typeof apiBody?.error === 'string' ? apiBody.error : '') ||
    apiBody?.message ||
    '';
  const backendCode = apiBody?.error?.code || '';

  if (status === 400) {
    return new KomikuApiError(backendMsg || 'Permintaan KOMIKU tidak valid (HTTP 400).', {
      status,
      code: backendCode || 'BAD_REQUEST',
    });
  }
  if (status === 404) {
    return new KomikuApiError(backendMsg || 'Manga atau chapter tidak ditemukan (HTTP 404).', {
      status,
      code: backendCode || 'NOT_FOUND',
    });
  }
  if (status === 429) {
    const waitInfo = retryAfterSec > 0 ? ` Coba lagi dalam ${retryAfterSec} detik.` : ' Coba lagi sebentar lagi.';
    return new KomikuApiError(`Batas permintaan API tercapai (HTTP 429).${waitInfo}`, {
      status,
      code: 'RATE_LIMITED',
      retryAfterSec,
    });
  }
  if (status === 502 || status === 503 || status >= 500) {
    const friendly =
      backendCode === 'INVALID_MANIFEST'
        ? 'Chapter ini tidak memiliki halaman yang di-host di server MangaDex (kemungkinan chapter eksternal atau telah ditarik penerbit).'
        : backendMsg || `Layanan KOMIKU / MangaDex sedang sibuk (HTTP ${status}). Silakan coba lagi.`;
    return new KomikuApiError(friendly, {
      status,
      code: backendCode || 'UPSTREAM_UNAVAILABLE',
      retryAfterSec,
    });
  }
  return new KomikuApiError(backendMsg || `Gagal memuat data KOMIKU (HTTP ${status}).`, {
    status,
    code: backendCode || 'HTTP_ERROR',
  });
}

async function komikuRequest(path, params = {}, options = {}) {
  const url = buildKomikuUrl(path, params);
  const ttlMs = options.ttlMs ?? 0;

  if (!options.force && ttlMs > 0) {
    const cached = responseCache.get(url);
    if (cached && Date.now() < cached.expiresAt) {
      return cached.data;
    }
  }

  if (!options.force && inflightRequests.has(url) && !options.signal) {
    return inflightRequests.get(url);
  }

  const execute = async () => {
    const controller = new AbortController();
    const timeoutMs = options.timeoutMs ?? REQUEST_TIMEOUT_MS;
    const timer = setTimeout(() => controller.abort(new Error('TIMEOUT')), timeoutMs);
    const onExternalAbort = () => controller.abort(options.signal?.reason || new Error('ABORTED'));

    if (options.signal) {
      if (options.signal.aborted) {
        clearTimeout(timer);
        const abortErr = new Error('Permintaan dibatalkan.');
        abortErr.name = 'AbortError';
        throw abortErr;
      }
      options.signal.addEventListener('abort', onExternalAbort, { once: true });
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
        throw mapKomikuHttpError(response.status, json, retryAfterSec);
      }

      if (!json || typeof json !== 'object') {
        throw new KomikuApiError('Respons server KOMIKU tidak berformat JSON yang valid.', {
          code: 'INVALID_JSON',
        });
      }

      if (json.success === false) {
        throw mapKomikuHttpError(response.status || 400, json, retryAfterSec);
      }

      if (ttlMs > 0) {
        responseCache.set(url, {
          expiresAt: Date.now() + ttlMs,
          data: json,
        });
      }

      return json;
    } catch (err) {
      if (err instanceof KomikuApiError) throw err;
      if (err instanceof Error && err.name === 'AbortError') {
        if (options.signal?.aborted) {
          throw err;
        }
        throw new KomikuApiError('Permintaan ke server KOMIKU melewati batas waktu (timeout).', {
          code: 'TIMEOUT',
        });
      }
      throw new KomikuApiError('Tidak dapat terhubung ke server KOMIKU.', {
        code: 'NETWORK_ERROR',
      });
    } finally {
      clearTimeout(timer);
      options.signal?.removeEventListener('abort', onExternalAbort);
    }
  };

  if (!options.signal) {
    const promise = execute().finally(() => inflightRequests.delete(url));
    inflightRequests.set(url, promise);
    return promise;
  }

  return execute();
}

export async function fetchKomikuHealth(opts = {}) {
  return komikuRequest(KOMIKU_ENDPOINTS.health, {}, { ...opts, ttlMs: CACHE_TTLS.health });
}

export async function fetchKomikuProviders(opts = {}) {
  return komikuRequest(KOMIKU_ENDPOINTS.providers, {}, { ...opts, ttlMs: CACHE_TTLS.providers });
}

export async function fetchKomikuTrending({ limit = 20, force = false, signal } = {}) {
  const res = await komikuRequest(
    KOMIKU_ENDPOINTS.trending,
    { limit },
    { force, signal, ttlMs: CACHE_TTLS.trending }
  );
  cacheMangaCovers(res?.data);
  return res;
}

export async function fetchKomikuLatest({ language = 'all', limit = 20, force = false, signal } = {}) {
  if (language === 'all') {
    const perLang = Math.min(25, Math.max(12, Math.ceil(limit * 0.75)));
    const [idRes, enRes] = await Promise.allSettled([
      komikuRequest(
        KOMIKU_ENDPOINTS.latest,
        { language: 'id', limit: perLang },
        { force, signal, ttlMs: CACHE_TTLS.latest }
      ),
      komikuRequest(
        KOMIKU_ENDPOINTS.latest,
        { language: 'en', limit: perLang },
        { force, signal, ttlMs: CACHE_TTLS.latest }
      ),
    ]);

    if (idRes.status === 'rejected' && enRes.status === 'rejected') {
      throw idRes.reason || enRes.reason;
    }

    const idList = idRes.status === 'fulfilled' && Array.isArray(idRes.value?.data) ? idRes.value.data : [];
    const enList = enRes.status === 'fulfilled' && Array.isArray(enRes.value?.data) ? enRes.value.data : [];
    const mergedMap = new Map();
    [...idList, ...enList].forEach((ch) => {
      if (ch?.id && !mergedMap.has(ch.id)) mergedMap.set(ch.id, ch);
    });
    const combined = Array.from(mergedMap.values()).sort((a, b) => {
      const ra = isChapterHostedReadable(a) ? 1 : 0;
      const rb = isChapterHostedReadable(b) ? 1 : 0;
      if (ra !== rb) return rb - ra;
      return Date.parse(b?.readableAt || 0) - Date.parse(a?.readableAt || 0);
    });
    return {
      success: true,
      data: combined.slice(0, limit),
    };
  }

  const safeLang = language === 'id' ? 'id' : 'en';
  return komikuRequest(
    KOMIKU_ENDPOINTS.latest,
    { language: safeLang, limit },
    { force, signal, ttlMs: CACHE_TTLS.latest }
  );
}

export async function searchKomikuManga({ q, limit = 20, offset = 0, force = false, signal } = {}) {
  const query = String(q || '').trim();
  if (!query) {
    throw new KomikuApiError('Masukkan kata kunci pencarian judul manga terlebih dahulu.', {
      status: 400,
      code: 'QUERY_REQUIRED',
    });
  }
  const res = await komikuRequest(
    KOMIKU_ENDPOINTS.search,
    { q: query, limit, offset },
    { force, signal, ttlMs: CACHE_TTLS.search }
  );
  cacheMangaCovers(res?.data);
  return res;
}

export async function fetchKomikuMangaDetail(mangaId, { force = false, signal } = {}) {
  if (!mangaId) throw new KomikuApiError('ID manga tidak valid.', { status: 400, code: 'INVALID_ID' });
  const res = await komikuRequest(
    KOMIKU_ENDPOINTS.mangaDetail(mangaId),
    {},
    { force, signal, ttlMs: CACHE_TTLS.detail }
  );
  if (res?.data?.id && res?.data?.cover) {
    cacheMangaCovers([res.data]);
  }
  return res;
}

/**
 * Ambil sampul manga secara bertahap (maks 3 paralel) agar kartu `latest` juga menampilkan thumbnail.
 * @param {string[]} mangaIds
 * @param {{ signal?: AbortSignal, onResolve?: (mangaId: string, coverUrl: string) => void }} [opts]
 */
export async function prefetchKomikuCovers(mangaIds, { signal, onResolve } = {}) {
  const uniqueIds = Array.from(
    new Set((Array.isArray(mangaIds) ? mangaIds : []).filter(Boolean))
  );
  const queue = [];

  for (const id of uniqueIds) {
    const cached = komikuCoverCache.get(id);
    if (cached) {
      onResolve?.(id, cached);
    } else {
      queue.push(id);
    }
  }

  const concurrency = 3;
  let cursor = 0;

  async function worker() {
    while (cursor < queue.length && !signal?.aborted) {
      const id = queue[cursor++];
      try {
        const res = await fetchKomikuMangaDetail(id, { signal });
        const cover = safeExternalUrl(res?.data?.cover);
        if (cover && !signal?.aborted) {
          komikuCoverCache.set(id, cover);
          onResolve?.(id, cover);
        }
      } catch {
        // Abaikan error per item agar daftar tetap responsif
      }
    }
  }

  await Promise.all(Array.from({ length: Math.min(concurrency, queue.length) }, worker));
}

/**
 * Ambil daftar chapter manga.
 * Backend KOMIKU menolak `?language=all` (HTTP 502) dan default ke `en` bila kosong,
 * sehingga mode `all` menggabungkan chapter `id` + `en` secara aman di klien.
 */
export async function fetchKomikuMangaChapters(
  mangaId,
  { language = 'en', limit = 100, offset = 0, force = false, signal } = {}
) {
  if (!mangaId) throw new KomikuApiError('ID manga tidak valid.', { status: 400, code: 'INVALID_ID' });

  if (language === 'all') {
    const halfLimit = Math.min(100, Math.max(50, limit));
    const [idRes, enRes] = await Promise.allSettled([
      komikuRequest(
        KOMIKU_ENDPOINTS.mangaChapters(mangaId),
        { language: 'id', limit: halfLimit, offset },
        { force, signal, ttlMs: CACHE_TTLS.chapters }
      ),
      komikuRequest(
        KOMIKU_ENDPOINTS.mangaChapters(mangaId),
        { language: 'en', limit: halfLimit, offset },
        { force, signal, ttlMs: CACHE_TTLS.chapters }
      ),
    ]);

    if (idRes.status === 'rejected' && enRes.status === 'rejected') {
      throw idRes.reason || enRes.reason;
    }

    const idList = idRes.status === 'fulfilled' && Array.isArray(idRes.value?.data) ? idRes.value.data : [];
    const enList = enRes.status === 'fulfilled' && Array.isArray(enRes.value?.data) ? enRes.value.data : [];
    const mergedMap = new Map();
    [...idList, ...enList].forEach((ch) => {
      if (ch?.id && !mergedMap.has(ch.id)) mergedMap.set(ch.id, ch);
    });
    const idTotal = idRes.status === 'fulfilled' ? Number(idRes.value?.pagination?.total || idList.length) : 0;
    const enTotal = enRes.status === 'fulfilled' ? Number(enRes.value?.pagination?.total || enList.length) : 0;

    return {
      success: true,
      data: Array.from(mergedMap.values()),
      pagination: {
        limit: halfLimit,
        offset,
        total: idTotal + enTotal,
        mergedLanguages: true,
        hasMoreId: idList.length >= halfLimit && offset + idList.length < idTotal,
        hasMoreEn: enList.length >= halfLimit && offset + enList.length < enTotal,
      },
    };
  }

  return komikuRequest(
    KOMIKU_ENDPOINTS.mangaChapters(mangaId),
    {
      language: language || 'en',
      limit,
      offset,
    },
    { force, signal, ttlMs: CACHE_TTLS.chapters }
  );
}

/**
 * Muat SELURUH chapter yang tersedia untuk sebuah komik tanpa terpotong batas 100 per halaman.
 * Untuk mode `all`, bahasa `id` dan `en` dipaginasi terpisah hingga total masing-masing tercapai.
 */
export async function fetchAllKomikuMangaChapters(
  mangaId,
  { language = 'all', maxPerLang = 2500, force = false, signal, onBatch } = {}
) {
  if (!mangaId) throw new KomikuApiError('ID manga tidak valid.', { status: 400, code: 'INVALID_ID' });

  const langKey = String(language || 'all').toLowerCase();
  const fullCacheKey = `komiku-all-chapters:${mangaId}:${langKey}`;

  if (!force) {
    const cached = responseCache.get(fullCacheKey);
    if (cached && Date.now() < cached.expiresAt) {
      return cached.data;
    }
  }

  if (!force && !signal && inflightRequests.has(fullCacheKey)) {
    return inflightRequests.get(fullCacheKey);
  }

  const pageSize = 100;

  const fetchSingleLanguageAll = async (singleLang, emitIncremental) => {
    const items = [];
    let offset = 0;
    let total = 0;
    let pagesFetched = 0;

    while (!signal?.aborted && items.length < maxPerLang) {
      const res = await komikuRequest(
        KOMIKU_ENDPOINTS.mangaChapters(mangaId),
        { language: singleLang, limit: pageSize, offset },
        { force, signal, ttlMs: CACHE_TTLS.chapters }
      );
      const batch = Array.isArray(res?.data) ? res.data : [];
      total = Number(res?.pagination?.total ?? total ?? batch.length);
      items.push(...batch);
      pagesFetched += 1;

      if (emitIncremental) {
        emitIncremental(batch, total);
      }

      if (batch.length < pageSize || offset + batch.length >= total || batch.length === 0) {
        break;
      }
      offset += batch.length;
      if (pagesFetched >= 30) break;
    }

    return { items, total: Math.max(total, items.length) };
  };

  const run = async () => {
    const mergedMap = new Map();
    let expectedTotal = 0;

    const pushBatch = (batch) => {
      for (const ch of batch) {
        if (ch?.id && !mergedMap.has(ch.id)) {
          mergedMap.set(ch.id, ch);
        }
      }
    };

    if (langKey === 'all') {
      let idExpected = 0;
      let enExpected = 0;
      const emit = () => {
        onBatch?.({
          chapters: Array.from(mergedMap.values()),
          total: idExpected + enExpected,
          done: false,
        });
      };

      const [idRes, enRes] = await Promise.allSettled([
        fetchSingleLanguageAll('id', (batch, t) => {
          idExpected = t;
          pushBatch(batch);
          emit();
        }),
        fetchSingleLanguageAll('en', (batch, t) => {
          enExpected = t;
          pushBatch(batch);
          emit();
        }),
      ]);

      if (idRes.status === 'rejected' && enRes.status === 'rejected') {
        throw idRes.reason || enRes.reason;
      }

      expectedTotal =
        (idRes.status === 'fulfilled' ? idRes.value.total : 0) +
        (enRes.status === 'fulfilled' ? enRes.value.total : 0);
    } else {
      const singleRes = await fetchSingleLanguageAll(langKey, (batch, t) => {
        expectedTotal = t;
        pushBatch(batch);
        onBatch?.({
          chapters: Array.from(mergedMap.values()),
          total: t,
          done: false,
        });
      });
      expectedTotal = singleRes.total;
    }

    const result = {
      success: true,
      data: Array.from(mergedMap.values()),
      pagination: {
        limit: mergedMap.size,
        offset: 0,
        total: Math.max(expectedTotal, mergedMap.size),
        allLoaded: true,
        mergedLanguages: langKey === 'all',
      },
    };

    responseCache.set(fullCacheKey, {
      expiresAt: Date.now() + CACHE_TTLS.chapters,
      data: result,
    });

    onBatch?.({
      chapters: result.data,
      total: result.pagination.total,
      done: true,
    });

    return result;
  };

  if (!signal) {
    const p = run().finally(() => inflightRequests.delete(fullCacheKey));
    inflightRequests.set(fullCacheKey, p);
    return p;
  }

  return run();
}

/**
 * Cari bahasa alternatif yang memiliki chapter siap dibaca langsung di dalam KOMIKU
 * ketika bahasa Indonesia dan Inggris kosong atau hanya berupa tautan eksternal.
 */
export async function findReadableFallbackChapters(
  mangaId,
  { skipLanguages = ['id', 'en'], limit = 100, force = false, signal } = {}
) {
  if (!mangaId) return null;
  const skipSet = new Set(skipLanguages.map((l) => String(l).toLowerCase()));
  const candidates = FALLBACK_CHAPTER_LANGS.filter((l) => !skipSet.has(l));

  for (let i = 0; i < candidates.length; i += 3) {
    if (signal?.aborted) return null;
    const batch = candidates.slice(i, i + 3);
    const settled = await Promise.allSettled(
      batch.map(async (lang) => {
        const res = await fetchKomikuMangaChapters(mangaId, {
          language: lang,
          limit,
          offset: 0,
          force,
          signal,
        });
        const list = Array.isArray(res?.data) ? res.data : [];
        const hasReadable = list.some((c) => isChapterHostedReadable(c));
        return hasReadable ? { language: lang, ...res } : null;
      })
    );
    for (const item of settled) {
      if (item.status === 'fulfilled' && item.value) {
        return item.value;
      }
    }
  }
  return null;
}

export async function fetchKomikuChapterPages(chapterId, { force = false, signal } = {}) {
  if (!chapterId) {
    throw new KomikuApiError('ID chapter tidak valid.', { status: 400, code: 'INVALID_ID' });
  }
  return komikuRequest(
    KOMIKU_ENDPOINTS.chapterPages(chapterId),
    {},
    { force, signal, ttlMs: CACHE_TTLS.pages }
  );
}

// ============================================================================
// LOCAL THUMBS-UP (JEMPOL NAIK) & READING PROGRESS PERSISTENCE
// ============================================================================

export function getLikedKomikuMap() {
  try {
    const raw = JSON.parse(localStorage.getItem(LIKES_STORAGE_KEY) || '{}');
    return raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  } catch {
    return {};
  }
}

export function isKomikuLiked(mangaId) {
  if (!mangaId) return false;
  return Boolean(getLikedKomikuMap()[String(mangaId)]);
}

export function getLikedKomikuList() {
  const map = getLikedKomikuMap();
  return Object.values(map)
    .filter((item) => item && item.id)
    .sort((a, b) => (b.likedAt || 0) - (a.likedAt || 0));
}

export function toggleKomikuLike(manga) {
  if (!manga || !manga.id) return false;
  const id = String(manga.id);
  const map = getLikedKomikuMap();
  const nextLiked = !map[id];

  if (nextLiked) {
    const cover = safeExternalUrl(manga.cover || komikuCoverCache.get(id) || '');
    map[id] = {
      id,
      title: String(manga.title || 'Komik'),
      cover,
      status: manga.status || '',
      year: manga.year || null,
      originalLanguage: manga.originalLanguage || '',
      source: manga.source || null,
      likedAt: Date.now(),
    };
  } else {
    delete map[id];
  }

  try {
    localStorage.setItem(LIKES_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Abaikan kuota penuh
  }
  return nextLiked;
}

export function getKomikuProgressMap() {
  try {
    const raw = JSON.parse(localStorage.getItem(PROGRESS_STORAGE_KEY) || '{}');
    return raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  } catch {
    return {};
  }
}

export function getKomikuProgress(mangaId) {
  if (!mangaId) return null;
  return getKomikuProgressMap()[String(mangaId)] || null;
}

export function saveKomikuProgress(mangaId, chapterObj, mangaTitle = '') {
  if (!mangaId || !chapterObj?.id) return;
  const map = getKomikuProgressMap();
  map[String(mangaId)] = {
    mangaId: String(mangaId),
    mangaTitle: String(mangaTitle || map[String(mangaId)]?.mangaTitle || ''),
    chapterId: String(chapterObj.id),
    chapter: chapterObj.chapter ? String(chapterObj.chapter) : '',
    language: chapterObj.language ? String(chapterObj.language) : '',
    updatedAt: Date.now(),
  };
  try {
    localStorage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Abaikan kuota penuh
  }
}

export function extractKomikuAltTitles(manga) {
  const mainTitle = String(manga?.title || '').trim().toLowerCase();
  const rawList = Array.isArray(manga?.altTitles) ? manga.altTitles : [];
  const seen = new Set();
  const result = [];

  for (const entry of rawList) {
    if (!entry) continue;
    const values = typeof entry === 'string' ? [entry] : Object.values(entry);
    for (const val of values) {
      const clean = String(val || '').trim();
      if (!clean) continue;
      const lower = clean.toLowerCase();
      if (lower === mainTitle || seen.has(lower)) continue;
      seen.add(lower);
      result.push(clean);
    }
  }
  return result;
}

export function pickPrimaryAltTitle(manga) {
  const mainLower = String(manga?.title || '').trim().toLowerCase();
  const rawList = Array.isArray(manga?.altTitles) ? manga.altTitles : [];
  const preferredLangs = ['id', 'en', 'ja-ro', 'ko-ro', 'zh-ro'];

  for (const lang of preferredLangs) {
    for (const entry of rawList) {
      if (entry && typeof entry === 'object' && typeof entry[lang] === 'string') {
        const val = entry[lang].trim();
        if (val && val.toLowerCase() !== mainLower) return val;
      }
    }
  }
  return extractKomikuAltTitles(manga)[0] || '';
}

export function formatKomikuStatus(status) {
  const s = String(status || '').toLowerCase();
  if (s === 'ongoing') return 'Berlangsung';
  if (s === 'completed') return 'Tamat';
  if (s === 'hiatus') return 'Hiatus';
  if (s === 'cancelled') return 'Dibatalkan';
  return status ? String(status) : '';
}

export function formatKomikuDate(isoStr) {
  if (!isoStr) return '';
  const ts = Date.parse(isoStr);
  if (!Number.isFinite(ts)) return '';
  try {
    return new Intl.DateTimeFormat('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    }).format(new Date(ts));
  } catch {
    return '';
  }
}
