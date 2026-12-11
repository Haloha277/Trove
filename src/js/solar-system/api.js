/**
 * Solar System Explorer — Data Service Layer
 * Base URL: https://trove-solar-system-api.vercel.app
 * Foto & Ensiklopedia Nyata: Wikipedia & Wikimedia Commons via WikiScope API
 * Sumber: NASA/JPL Horizons & Small-Body Database (SBDB).
 */

const BASE_URL = 'https://trove-solar-system-api.vercel.app';
const WIKISCOPE_URL = 'https://trove-wikiscope-api-8237.vercel.app';
const TIMEOUT_MS = 18000;

/** @type {Map<string, { expiresAt: number, data: any }>} */
const cache = new Map();

const PLANET_WIKI_MAP = {
  mercury: { en: 'Mercury_(planet)', id: 'Merkurius', query: 'NASA MESSENGER Mercury planet' },
  venus: { en: 'Venus', id: 'Venus', query: 'NASA Venus planet Mariner Akatsuki' },
  earth: { en: 'Earth', id: 'Bumi', query: 'NASA Earth Blue Marble space' },
  mars: { en: 'Mars', id: 'Mars', query: 'NASA Mars planet rover Curiosity' },
  jupiter: { en: 'Jupiter', id: 'Yupiter', query: 'NASA Juno Jupiter planet' },
  saturn: { en: 'Saturn', id: 'Saturnus', query: 'NASA Cassini Saturn rings' },
  uranus: { en: 'Uranus', id: 'Uranus', query: 'NASA Voyager Uranus planet' },
  neptune: { en: 'Neptune', id: 'Neptunus', query: 'NASA Voyager Neptune planet' },
};

async function fetchExternalJson(fullUrl, { ttlMs = 300000, signal } = {}) {
  if (ttlMs > 0) {
    const hit = cache.get(fullUrl);
    if (hit && Date.now() < hit.expiresAt) return hit.data;
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  const onAbort = () => controller.abort();
  signal?.addEventListener('abort', onAbort, { once: true });

  try {
    const res = await fetch(fullUrl, {
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    const json = await res.json().catch(() => null);
    if (!res.ok || !json) throw new Error(`HTTP ${res.status}`);
    if (ttlMs > 0) cache.set(fullUrl, { expiresAt: Date.now() + ttlMs, data: json });
    return json;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', onAbort);
  }
}

async function solarFetch(path, params = {}, { ttlMs = 120000, signal } = {}) {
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
    if (!res.ok || !json || json.ok === false) {
      const msg =
        json?.error?.message ||
        json?.message ||
        `Solar System API gagal merespons (HTTP ${res.status}).`;
      throw new Error(msg);
    }
    if (ttlMs > 0) {
      cache.set(key, { expiresAt: Date.now() + ttlMs, data: json });
    }
    return json;
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw new Error('Permintaan Solar System API dibatalkan atau timeout.');
    }
    throw err instanceof Error ? err : new Error('Gagal menghubungi Solar System API.');
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', onAbort);
  }
}

export const solarApi = {
  bodies(signal) {
    return solarFetch('/api/bodies', {}, { ttlMs: 600000, signal });
  },
  bodyDetail(slug, signal) {
    return solarFetch('/api/bodies/detail', { slug }, { ttlMs: 300000, signal });
  },
  positions(date, signal) {
    return solarFetch('/api/positions', { date }, { ttlMs: 120000, signal });
  },
  ephemeris(target, start, stop, signal) {
    return solarFetch('/api/ephemeris', { target, start, stop }, { ttlMs: 180000, signal });
  },
  smallBodiesSearch(q, signal) {
    return solarFetch('/api/small-bodies/search', { q }, { ttlMs: 120000, signal });
  },
  smallBodyDetail(des, signal) {
    return solarFetch('/api/small-bodies/detail', { des }, { ttlMs: 180000, signal });
  },
  smallBodiesQuery(kind = 'pha', limit = 15, signal) {
    return solarFetch('/api/small-bodies/query', { kind, limit }, { ttlMs: 180000, signal });
  },

  /**
   * Mengambil foto utama + ringkasan nyata planet dari Wikipedia/Wikimedia Commons (bukan gambar buatan).
   */
  async planetVisualProfile(slug, signal) {
    const map = PLANET_WIKI_MAP[String(slug || '').toLowerCase()];
    if (!map) return null;

    const [enRes, idRes, mediaRes] = await Promise.allSettled([
      fetchExternalJson(
        `${WIKISCOPE_URL}/api/articles/en/${encodeURIComponent(map.en)}/summary`,
        { ttlMs: 600000, signal }
      ),
      fetchExternalJson(
        `${WIKISCOPE_URL}/api/articles/id/${encodeURIComponent(map.id)}/summary`,
        { ttlMs: 600000, signal }
      ),
      fetchExternalJson(
        `${WIKISCOPE_URL}/api/media/search?q=${encodeURIComponent(map.query)}&limit=6`,
        { ttlMs: 600000, signal }
      ),
    ]);

    const enData = enRes.status === 'fulfilled' ? enRes.value?.data : null;
    const idData = idRes.status === 'fulfilled' ? idRes.value?.data : null;
    const mediaList =
      mediaRes.status === 'fulfilled'
        ? (mediaRes.value?.data?.results || []).filter((m) => m.thumbnail || m.url).slice(0, 5)
        : [];

    return {
      slug,
      nameId: idData?.title || map.id,
      thumbnail: enData?.thumbnail || idData?.thumbnail || mediaList[0]?.thumbnail || null,
      originalImage: enData?.originalImage || idData?.originalImage || mediaList[0]?.url || null,
      summaryId: idData?.extract || enData?.extract || '',
      descriptionId: idData?.description || enData?.description || '',
      pageUrlId: idData?.pageUrl || `https://id.wikipedia.org/wiki/${encodeURIComponent(map.id)}`,
      pageUrlEn: enData?.pageUrl || `https://en.wikipedia.org/wiki/${encodeURIComponent(map.en)}`,
      gallery: mediaList,
    };
  },
};
