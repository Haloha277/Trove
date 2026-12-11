/**
 * WikiScope — Centralized API Client
 * Base API: https://trove-wikiscope-api-8237.vercel.app
 * Memeriksa status HTTP maupun properti `ok === true`.
 */

const BASE_URL = 'https://trove-wikiscope-api-8237.vercel.app';
const TIMEOUT_MS = 16000;

/** @type {Map<string, { expiresAt: number, data: any }>} */
const cache = new Map();

function mapHttpError(status, serverMsg) {
  if (serverMsg) return serverMsg;
  if (status === 400) return 'Parameter permintaan tidak valid (HTTP 400). Periksa kata kunci atau format ID.';
  if (status === 404) return 'Artikel, media, atau entitas tidak ditemukan pada sumber Wikimedia (HTTP 404).';
  if (status === 429) return 'Batas permintaan tercapai (HTTP 429). Silakan tunggu sejenak sebelum mencoba lagi.';
  if (status === 502 || status === 503) return 'Server Wikimedia upstream sedang sibuk atau tidak merespons (HTTP 502).';
  return `Permintaan WikiScope gagal (HTTP ${status}).`;
}

async function wikiFetch(path, params = {}, { ttlMs = 120000, signal } = {}) {
  const url = new URL(path, BASE_URL);
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && String(v).trim() !== '') {
      url.searchParams.set(k, String(v).trim());
    }
  });
  const key = url.toString();

  if (ttlMs > 0) {
    const hit = cache.get(key);
    if (hit && Date.now() < hit.expiresAt) return hit.data;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  const onAbort = () => controller.abort();
  signal?.addEventListener('abort', onAbort, { once: true });

  try {
    const res = await fetch(key, {
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    const json = await res.json().catch(() => null);
    if (!res.ok || !json || json.ok !== true) {
      const serverMsg = json?.error?.message || json?.message || '';
      throw new Error(mapHttpError(res.status, serverMsg));
    }
    if (ttlMs > 0) {
      cache.set(key, { expiresAt: Date.now() + ttlMs, data: json });
    }
    return json;
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw new Error('Permintaan WikiScope dibatalkan atau melewati batas waktu.');
    }
    throw err instanceof Error ? err : new Error('Gagal menghubungi WikiScope API.');
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', onAbort);
  }
}

export const wikiscopeApi = {
  health(signal) {
    return wikiFetch('/api/health', {}, { ttlMs: 30000, signal });
  },
  languages(signal) {
    return wikiFetch('/api/languages', {}, { ttlMs: 600000, signal });
  },
  searchArticles(q, lang = 'en', limit = 15, signal) {
    return wikiFetch('/api/search', { q, lang, limit }, { ttlMs: 120000, signal });
  },
  articleSummary(lang, title, signal) {
    return wikiFetch(
      `/api/articles/${encodeURIComponent(lang)}/${encodeURIComponent(title)}/summary`,
      {},
      { ttlMs: 180000, signal }
    );
  },
  articleFull(lang, title, signal) {
    return wikiFetch(
      `/api/articles/${encodeURIComponent(lang)}/${encodeURIComponent(title)}`,
      {},
      { ttlMs: 180000, signal }
    );
  },
  articleSections(lang, title, signal) {
    return wikiFetch(
      `/api/articles/${encodeURIComponent(lang)}/${encodeURIComponent(title)}/sections`,
      {},
      { ttlMs: 180000, signal }
    );
  },
  articleRelated(lang, title, signal) {
    return wikiFetch(
      `/api/articles/${encodeURIComponent(lang)}/${encodeURIComponent(title)}/related`,
      {},
      { ttlMs: 180000, signal }
    );
  },
  articleCategories(lang, title, signal) {
    return wikiFetch(
      `/api/articles/${encodeURIComponent(lang)}/${encodeURIComponent(title)}/categories`,
      {},
      { ttlMs: 180000, signal }
    );
  },
  articleHistory(lang, title, limit = 15, signal) {
    return wikiFetch(
      `/api/articles/${encodeURIComponent(lang)}/${encodeURIComponent(title)}/history`,
      { limit },
      { ttlMs: 120000, signal }
    );
  },
  articlePageviews(lang, title, days = 30, signal) {
    return wikiFetch(
      `/api/articles/${encodeURIComponent(lang)}/${encodeURIComponent(title)}/pageviews`,
      { days },
      { ttlMs: 180000, signal }
    );
  },
  mediaSearch(q, limit = 18, signal) {
    return wikiFetch('/api/media/search', { q, limit }, { ttlMs: 120000, signal });
  },
  mediaMetadata(file, signal) {
    return wikiFetch(`/api/media/${encodeURIComponent(file)}/metadata`, {}, { ttlMs: 300000, signal });
  },
  entitySearch(q, lang = 'en', limit = 15, signal) {
    return wikiFetch('/api/entities/search', { q, lang, limit }, { ttlMs: 120000, signal });
  },
  entityDetail(qid, lang = 'en', signal) {
    return wikiFetch(`/api/entities/${encodeURIComponent(qid)}`, { lang }, { ttlMs: 300000, signal });
  },
  entityRelations(qid, signal) {
    return wikiFetch(`/api/entities/${encodeURIComponent(qid)}/relations`, {}, { ttlMs: 300000, signal });
  },
  discoverRandom(lang = 'en', signal) {
    return wikiFetch('/api/discover/random', { lang }, { ttlMs: 0, signal });
  },
  discoverFeatured(lang = 'en', signal) {
    return wikiFetch('/api/discover/featured', { lang }, { ttlMs: 120000, signal });
  },
  trending(lang = 'en', signal) {
    return wikiFetch('/api/trending', { lang }, { ttlMs: 120000, signal });
  },
};
