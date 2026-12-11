/**
 * Trove Roadmap — Live API Client
 * Sumber tunggal: https://trove-roadmap.vercel.app/api/roadmaps
 */

export const ROADMAP_API_URL = 'https://trove-roadmap.vercel.app/api/roadmaps';
const TIMEOUT_MS = 16000;
const CACHE_TTL_MS = 300000; // 5 menit

/** @type {{ expiresAt: number, data: any } | null} */
let cachedCatalog = null;

function mapHttpError(status) {
  if (status === 404) return 'Endpoint katalog roadmap tidak ditemukan (HTTP 404).';
  if (status === 429) return 'Terlalu banyak permintaan ke server roadmap (HTTP 429). Coba beberapa saat lagi.';
  if (status >= 500) return `Server katalog roadmap sedang mengalami gangguan (HTTP ${status}).`;
  return `Gagal memuat data roadmap (HTTP ${status}).`;
}

/**
 * @param {{ force?: boolean, signal?: AbortSignal }} [options]
 * @returns {Promise<{
 *   schemaVersion?: string,
 *   catalogVersion?: string,
 *   title: string,
 *   description: string,
 *   locale?: string,
 *   lastReviewed?: string,
 *   categories: Array<{ id: string, name: string, description?: string }>,
 *   roadmaps: Array<any>
 * }>}
 */
export async function fetchRoadmaps({ force = false, signal } = {}) {
  if (!force && cachedCatalog && Date.now() < cachedCatalog.expiresAt) {
    return cachedCatalog.data;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  const onAbort = () => controller.abort();
  signal?.addEventListener('abort', onAbort, { once: true });

  try {
    const res = await fetch(ROADMAP_API_URL, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });

    const json = await res.json().catch(() => null);
    if (!res.ok) {
      throw new Error(mapHttpError(res.status));
    }

    if (!json || !Array.isArray(json.categories) || !Array.isArray(json.roadmaps)) {
      throw new Error('Format data dari API Roadmap tidak valid.');
    }

    cachedCatalog = {
      expiresAt: Date.now() + CACHE_TTL_MS,
      data: json,
    };

    return json;
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw new Error('Permintaan ke API Roadmap dibatalkan atau melewati batas waktu.');
    }
    throw err instanceof Error
      ? err
      : new Error('Gagal terhubung ke server Trove Roadmap API.');
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', onAbort);
  }
}
