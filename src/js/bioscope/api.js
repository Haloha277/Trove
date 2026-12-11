/**
 * BioScope — Centralized Life Sciences API Client
 * Base URL: https://trove-bioscope-api.vercel.app
 * Kontrak envelope: { ok: boolean, data: any, meta: { source, retrievedAt, ... } }
 * Selalu membatasi limit <= 25 dan memakai parameter persis sesuai backend (q, taxonKey, species+symbol, id, accession, pdbId).
 */

const BASE_URL = 'https://trove-bioscope-api.vercel.app';
const TIMEOUT_MS = 18000;

/** @type {Map<string, { expiresAt: number, res: any }>} */
const cache = new Map();

function clampLimit(val, fallback = 10) {
  const n = Number(val);
  if (!Number.isFinite(n) || n < 1) return fallback;
  return Math.min(25, Math.floor(n));
}

async function bioFetch(path, params = {}, { ttlMs = 120000, signal } = {}) {
  const url = new URL(path, BASE_URL);
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && String(v).trim() !== '') {
      url.searchParams.set(k, String(v).trim());
    }
  });
  const key = url.toString();

  if (ttlMs > 0) {
    const hit = cache.get(key);
    if (hit && Date.now() < hit.expiresAt) return hit.res;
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
      const msg =
        json?.error?.message ||
        json?.message ||
        `BioScope API gagal merespons (HTTP ${res.status}).`;
      throw new Error(msg);
    }
    if (ttlMs > 0) {
      cache.set(key, { expiresAt: Date.now() + ttlMs, res: json });
    }
    return json;
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw new Error('Permintaan BioScope melewati batas waktu atau dibatalkan.');
    }
    throw err instanceof Error ? err : new Error('Gagal menghubungi BioScope API.');
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', onAbort);
  }
}

export const bioscopeApi = {
  genesSearch(q, limit = 10, signal) {
    return bioFetch('/api/genes/search', { q, limit: clampLimit(limit, 10) }, { signal });
  },
  geneDetail(id, signal) {
    return bioFetch('/api/genes/detail', { id }, { signal });
  },
  organismsSearch(q, limit = 10, signal) {
    return bioFetch('/api/organisms/search', { q, limit: clampLimit(limit, 10) }, { signal });
  },
  taxonomyDetail(id, signal) {
    return bioFetch('/api/taxonomy/detail', { id }, { signal });
  },
  ensemblLookup(symbol, species = 'homo_sapiens', signal) {
    return bioFetch('/api/ensembl/lookup', { species, symbol }, { signal });
  },
  ensemblSequence(id, type = 'cdna', signal) {
    return bioFetch('/api/ensembl/sequence', { id, type }, { signal });
  },
  ensemblHomology(id, signal) {
    return bioFetch('/api/ensembl/homology', { id }, { signal });
  },
  proteinsSearch(q, limit = 10, signal) {
    return bioFetch('/api/proteins/search', { q, limit: clampLimit(limit, 10) }, { signal });
  },
  proteinDetail(accession, signal) {
    return bioFetch('/api/proteins/detail', { accession }, { signal });
  },
  structureDetail(pdbId, signal) {
    return bioFetch('/api/structures/detail', { pdbId }, { signal });
  },
  biodiversitySpecies(q, limit = 10, signal) {
    return bioFetch('/api/biodiversity/species', { q, limit: clampLimit(limit, 10) }, { signal });
  },
  biodiversityOccurrences(taxonKey, limit = 20, signal) {
    return bioFetch(
      '/api/biodiversity/occurrences',
      { taxonKey, limit: clampLimit(limit, 20) },
      { signal }
    );
  },
  observations(q, limit = 12, signal) {
    return bioFetch('/api/observations', { q, limit: clampLimit(limit, 12) }, { signal });
  },
  literatureSearch(q, limit = 10, signal) {
    return bioFetch('/api/literature/search', { q, limit: clampLimit(limit, 10) }, { signal });
  },
};
