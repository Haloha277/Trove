/**
 * Earthquake Monitor v2 — Data Service
 * Menggunakan API utama https://trove-earthquake-api.vercel.app/
 * serta backend ekstensi /api/earthquake-v2/* untuk pencarian lokasi global (Nominatim + USGS FDSN + BMKG).
 */

const MAIN_API_BASE = 'https://trove-earthquake-api.vercel.app';
const REQUEST_TIMEOUT_MS = 16000;

/** @type {Map<string, { expiresAt: number, value: any }>} */
const feedCache = new Map();

function isValidCoord(lat, lon) {
  return (
    typeof lat === 'number' &&
    typeof lon === 'number' &&
    Number.isFinite(lat) &&
    Number.isFinite(lon) &&
    lat >= -90 &&
    lat <= 90 &&
    lon >= -180 &&
    lon <= 180
  );
}

function normalizeEvent(raw, fallbackSource) {
  if (!raw || typeof raw !== 'object') return null;
  const lat = Number(raw.latitude);
  const lon = Number(raw.longitude);
  if (!isValidCoord(lat, lon)) return null;

  const srcRaw = String(raw.source || fallbackSource || '').toUpperCase();
  const source = srcRaw === 'BMKG' ? 'BMKG' : 'USGS';
  const id = raw.id ? String(raw.id) : `${source}-${lat}-${lon}-${raw.time || ''}`;

  const mag =
    raw.magnitude !== null && raw.magnitude !== undefined && Number.isFinite(Number(raw.magnitude))
      ? Number(raw.magnitude)
      : null;

  const depth =
    raw.depthKm !== null && raw.depthKm !== undefined && Number.isFinite(Number(raw.depthKm))
      ? Number(raw.depthKm)
      : null;

  const sig =
    raw.significance !== null && raw.significance !== undefined && Number.isFinite(Number(raw.significance))
      ? Number(raw.significance)
      : null;

  const parsedTime = raw.time ? new Date(raw.time) : null;
  const validTime = parsedTime && !Number.isNaN(parsedTime.getTime()) ? parsedTime.toISOString() : null;

  const parsedUpdated = raw.updated ? new Date(raw.updated) : null;
  const validUpdated =
    parsedUpdated && !Number.isNaN(parsedUpdated.getTime()) ? parsedUpdated.toISOString() : null;

  return {
    id,
    uniqueKey: `${source}:${id}`,
    source,
    magnitude: mag,
    magnitudeType: typeof raw.magnitudeType === 'string' && raw.magnitudeType.trim() ? raw.magnitudeType.trim() : null,
    place: typeof raw.place === 'string' && raw.place.trim() ? raw.place.trim() : 'Lokasi tidak tersedia dari sumber',
    time: validTime,
    updated: validUpdated,
    latitude: lat,
    longitude: lon,
    depthKm: depth,
    tsunami: typeof raw.tsunami === 'boolean' ? raw.tsunami : null,
    tsunamiText: typeof raw.tsunamiText === 'string' && raw.tsunamiText.trim() ? raw.tsunamiText.trim() : null,
    felt: raw.felt !== null && raw.felt !== undefined && raw.felt !== '' ? raw.felt : null,
    alert: typeof raw.alert === 'string' && raw.alert.trim() ? raw.alert.trim() : null,
    significance: sig,
    status: typeof raw.status === 'string' && raw.status.trim() ? raw.status.trim() : null,
    shakemap: typeof raw.shakemap === 'string' && raw.shakemap.trim() ? raw.shakemap.trim() : null,
    url: typeof raw.url === 'string' && /^https?:\/\//i.test(raw.url) ? raw.url : null,
    distanceKm:
      raw.distanceKm !== undefined && raw.distanceKm !== null && Number.isFinite(Number(raw.distanceKm))
        ? Number(raw.distanceKm)
        : null,
  };
}

function deduplicateEvents(list) {
  const seen = new Set();
  const out = [];
  for (const item of list) {
    if (!item || seen.has(item.uniqueKey)) continue;
    seen.add(item.uniqueKey);
    out.push(item);
  }
  return out;
}

/**
 * Mengambil feed gempa dari Trove Earthquake API.
 * Period: '1h' | '24h' | '7d' | '30d'
 */
export async function fetchEarthquakeFeed({
  source = 'all',
  period = '24h',
  forceRefresh = false,
  signal,
} = {}) {
  const days = period === '30d' ? 30 : period === '7d' ? 7 : 1;
  const cacheKey = `${source}:${period}`;

  if (!forceRefresh) {
    const cached = feedCache.get(cacheKey);
    if (cached && Date.now() < cached.expiresAt) {
      return { ...cached.value, fromCache: true };
    }
  }

  const url = new URL('/api/earthquakes', MAIN_API_BASE);
  url.searchParams.set('source', source);
  url.searchParams.set('days', String(days));
  url.searchParams.set('limit', '500');

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  const onAbort = () => controller.abort();
  signal?.addEventListener('abort', onAbort, { once: true });

  try {
    const res = await fetch(url.toString(), {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });

    const json = await res.json().catch(() => null);
    if (!res.ok || !json || json.ok !== true) {
      const msg =
        json?.error?.message ||
        json?.message ||
        `API gempa merespons HTTP ${res.status}.`;
      throw new Error(msg);
    }

    const rawUsgs = Array.isArray(json.data?.usgs) ? json.data.usgs : [];
    const rawBmkg = Array.isArray(json.data?.bmkg) ? json.data.bmkg : [];

    let usgs = deduplicateEvents(rawUsgs.map((r) => normalizeEvent(r, 'USGS')).filter(Boolean));
    let bmkg = deduplicateEvents(rawBmkg.map((r) => normalizeEvent(r, 'BMKG')).filter(Boolean));

    const cutoffMs =
      period === '1h' ? Date.now() - 3600 * 1000 : null;

    if (cutoffMs !== null) {
      usgs = usgs.filter((e) => e.time && new Date(e.time).getTime() >= cutoffMs);
      bmkg = bmkg.filter((e) => e.time && new Date(e.time).getTime() >= cutoffMs);
    }

    const result = {
      ok: true,
      generatedAt: json.generatedAt || new Date().toISOString(),
      period,
      days,
      sources: json.sources || {},
      warnings: json.warnings || {},
      degraded: Boolean(json.degraded),
      usgs,
      bmkg,
      raw: json,
      fromCache: false,
    };

    feedCache.set(cacheKey, { expiresAt: Date.now() + 60 * 1000, value: result });
    return result;
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw new Error('Permintaan data gempa melewati batas waktu atau dibatalkan.');
    }
    throw err instanceof Error ? err : new Error('Gagal menghubungi API gempa.');
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', onAbort);
  }
}

/**
 * Autocomplete kandidat lokasi dari backend Nominatim proxy.
 */
export async function geocodeLocation(query, signal) {
  const clean = (query || '').trim();
  if (clean.length < 2) return [];
  const url = new URL('/api/earthquake-v2/geocode', window.location.origin);
  url.searchParams.set('q', clean);

  const res = await fetch(url.toString(), {
    headers: { Accept: 'application/json' },
    signal,
  });
  const json = await res.json().catch(() => null);
  if (!res.ok || !json?.ok) {
    throw new Error(json?.error?.message || `Geocoding gagal (HTTP ${res.status}).`);
  }
  return Array.isArray(json.results) ? json.results : [];
}

/**
 * Pencarian gempa berbasis lokasi global (/api/earthquake-v2/search).
 */
export async function searchEarthquakesByLocation(params, signal) {
  const url = new URL('/api/earthquake-v2/search', window.location.origin);
  if (params.q) url.searchParams.set('q', params.q.trim());
  if (params.placeId) url.searchParams.set('placeId', String(params.placeId));
  if (params.mode) url.searchParams.set('mode', params.mode);
  if (params.lat !== undefined && params.lat !== '') url.searchParams.set('lat', String(params.lat));
  if (params.lon !== undefined && params.lon !== '') url.searchParams.set('lon', String(params.lon));
  if (params.radiusKm) url.searchParams.set('radiusKm', String(params.radiusKm));
  if (params.days) url.searchParams.set('days', String(params.days));
  if (params.minMag !== undefined && params.minMag !== '') url.searchParams.set('minMag', String(params.minMag));
  if (params.minDepth !== undefined && params.minDepth !== '') url.searchParams.set('minDepth', String(params.minDepth));
  if (params.maxDepth !== undefined && params.maxDepth !== '') url.searchParams.set('maxDepth', String(params.maxDepth));
  if (params.start) url.searchParams.set('start', params.start);
  if (params.end) url.searchParams.set('end', params.end);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20000);
  const onAbort = () => controller.abort();
  signal?.addEventListener('abort', onAbort, { once: true });

  try {
    const res = await fetch(url.toString(), {
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    const json = await res.json().catch(() => null);
    if (!res.ok || !json?.ok) {
      throw new Error(json?.error?.message || `Pencarian lokasi gagal (HTTP ${res.status}).`);
    }

    return {
      ...json,
      usgs: deduplicateEvents((json.usgs || []).map((r) => normalizeEvent(r, 'USGS')).filter(Boolean)),
      bmkg: deduplicateEvents((json.bmkg || []).map((r) => normalizeEvent(r, 'BMKG')).filter(Boolean)),
    };
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw new Error('Pencarian lokasi melewati batas waktu (timeout).');
    }
    throw err instanceof Error ? err : new Error('Gagal melakukan pencarian lokasi.');
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', onAbort);
  }
}

export function formatQuakeLocalTime(isoStr) {
  if (!isoStr) return 'Tidak tersedia dari sumber';
  const d = new Date(isoStr);
  if (Number.isNaN(d.getTime())) return 'Format tanggal tidak valid';
  return new Intl.DateTimeFormat('id-ID', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(d);
}

export function getMagnitudeCategory(mag) {
  if (mag === null || !Number.isFinite(mag)) {
    return { label: 'N/A', color: '#94a3b8', radius: 6 };
  }
  if (mag >= 6.0) return { label: 'M 6.0+', color: '#ef4444', radius: 13 };
  if (mag >= 4.5) return { label: 'M 4.5–5.9', color: '#f97316', radius: 10 };
  if (mag >= 3.0) return { label: 'M 3.0–4.4', color: '#eab308', radius: 7.5 };
  return { label: 'M < 3.0', color: '#22c55e', radius: 5.5 };
}
