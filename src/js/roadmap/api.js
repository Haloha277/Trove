/**
 * Trove Roadmap — Live API Client + Catalog Enricher
 * Sumber live utama: https://trove-roadmap.vercel.app/api/roadmaps
 */
import { mergeAndEnrichCatalog } from './content-engine.js';

export const ROADMAP_API_URL = 'https://trove-roadmap.vercel.app/api/roadmaps';
const TIMEOUT_MS = 14000;
const CACHE_TTL_MS = 300000; // 5 menit

/** @type {{ expiresAt: number, data: any } | null} */
let cachedCatalog = null;

const BASE_CATEGORIES_FALLBACK = [
  { id: 'programming-technology', name: 'Programming & Technology' },
  { id: 'science-mathematics', name: 'Science & Mathematics' },
  { id: 'languages', name: 'Languages' },
  { id: 'design-creativity', name: 'Design & Creativity' },
  { id: 'business-economics', name: 'Business & Economics' },
  { id: 'humanities-social-sciences', name: 'Humanities & Social Sciences' },
  { id: 'engineering-applied-skills', name: 'Engineering & Applied Skills' },
];

/**
 * Mengambil katalog dari API Trove Roadmap lalu menggabungkannya dengan
 * perluasan bidang, materi per level, tahap Perdalam, ringkasan, contoh, & kuis.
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
    if (!res.ok || !json || !Array.isArray(json.categories) || !Array.isArray(json.roadmaps)) {
      throw new Error(`HTTP ${res.status}`);
    }

    const enriched = {
      ...mergeAndEnrichCatalog(json),
      sourceMode: 'live',
    };

    cachedCatalog = {
      expiresAt: Date.now() + CACHE_TTL_MS,
      data: enriched,
    };
    return enriched;
  } catch (err) {
    if (signal?.aborted) {
      throw new Error('Permintaan ke API Roadmap dibatalkan.');
    }
    // Fallback tangguh agar direktori perluasan tetap berjalan penuh jika API eksternal sedang down
    const fallback = {
      ...mergeAndEnrichCatalog({
        title: 'Trove Learning Roadmaps',
        description: 'Direktori roadmap pembelajaran terstruktur (Mode Cadangan Lokal).',
        categories: BASE_CATEGORIES_FALLBACK,
        roadmaps: [],
      }),
      sourceMode: 'fallback',
      apiWarning:
        err instanceof Error ? err.message : 'Server API utama sedang sibuk, menampilkan katalog lokal.',
    };
    return fallback;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', onAbort);
  }
}
