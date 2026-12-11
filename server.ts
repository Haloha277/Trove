import express, { type Request, type Response } from 'express';
import dns from 'dns/promises';
import fs from 'fs';
import net from 'net';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PRODUCTION = process.env.NODE_ENV === 'production';
const YTPLAY_UPSTREAM_URL = 'https://ytmusic-api-trove.vercel.app/api/ytplay';
const UPSTREAM_TIMEOUT_MS = 15000;

const app = express();

function setYtPlayCorsHeaders(res: Response): void {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Accept');
  res.setHeader('Access-Control-Max-Age', '86400');
}

app.options('/api/ytplay', (_req: Request, res: Response) => {
  setYtPlayCorsHeaders(res);
  res.status(204).end();
});

app.get('/api/ytplay', async (req: Request, res: Response) => {
  setYtPlayCorsHeaders(res);

  const rawQuery = typeof req.query.q === 'string' ? req.query.q : '';
  const cleanQuery = rawQuery.trim();

  if (!cleanQuery) {
    res.status(400).json({
      success: false,
      errorCode: 'INVALID_QUERY',
      error: 'Parameter pencarian "q" wajib diisi.',
    });
    return;
  }

  if (cleanQuery.length > 120) {
    res.status(400).json({
      success: false,
      errorCode: 'QUERY_TOO_LONG',
      error: 'Kata kunci pencarian terlalu panjang (maksimal 120 karakter).',
    });
    return;
  }

  const upstreamUrl = new URL(YTPLAY_UPSTREAM_URL);
  upstreamUrl.searchParams.set('q', cleanQuery);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), UPSTREAM_TIMEOUT_MS);

  try {
    const upstreamRes = await fetch(upstreamUrl.toString(), {
      method: 'GET',
      headers: {
        Accept: 'application/json',
      },
      signal: controller.signal,
    });

    const rawText = await upstreamRes.text();
    let parsed: Record<string, unknown> | null = null;
    try {
      const jsonVal: unknown = rawText ? JSON.parse(rawText) : null;
      if (jsonVal && typeof jsonVal === 'object' && !Array.isArray(jsonVal)) {
        parsed = jsonVal as Record<string, unknown>;
      }
    } catch {
      parsed = null;
    }

    if (!upstreamRes.ok) {
      const upstreamError =
        parsed && typeof parsed.error === 'string' && parsed.error.trim()
          ? parsed.error.trim()
          : `Server YTPlay upstream merespons HTTP ${upstreamRes.status}.`;
      const status = upstreamRes.status >= 400 && upstreamRes.status < 600 ? upstreamRes.status : 502;
      res.status(status).json({
        success: false,
        errorCode: status >= 500 ? 'UPSTREAM_SERVER_ERROR' : 'UPSTREAM_HTTP_ERROR',
        status: upstreamRes.status,
        error: upstreamError,
      });
      return;
    }

    if (!parsed) {
      res.status(502).json({
        success: false,
        errorCode: 'INVALID_UPSTREAM_RESPONSE',
        error: 'Server YTPlay upstream tidak mengembalikan JSON yang valid.',
      });
      return;
    }

    res.status(200).json(parsed);
  } catch (err: unknown) {
    if (err instanceof Error && err.name === 'AbortError') {
      res.status(504).json({
        success: false,
        errorCode: 'UPSTREAM_TIMEOUT',
        error: 'Permintaan ke server YTPlay melewati batas waktu (timeout).',
      });
      return;
    }

    res.status(502).json({
      success: false,
      errorCode: 'UPSTREAM_UNREACHABLE',
      error: 'Gagal terhubung ke server YTPlay upstream.',
    });
  } finally {
    clearTimeout(timer);
  }
});

const LRCLIB_BASE_URL = 'https://lrclib.net';

interface LrclibRecord {
  id?: number;
  name?: string;
  trackName?: string;
  artistName?: string;
  albumName?: string;
  duration?: number;
  instrumental?: boolean;
  plainLyrics?: string | null;
  syncedLyrics?: string | null;
}

function scoreLrclibMatch(
  item: LrclibRecord,
  targetTitle: string,
  targetArtist: string,
  targetDuration: number
): number {
  let score = 0;
  const tName = (item.trackName || item.name || '').toLowerCase();
  const aName = (item.artistName || '').toLowerCase();
  const qTitle = targetTitle.toLowerCase();
  const qArtist = targetArtist.toLowerCase();

  if (item.syncedLyrics && item.syncedLyrics.trim()) score += 40;
  else if (item.plainLyrics && item.plainLyrics.trim()) score += 15;
  else if (item.instrumental) score += 5;

  if (qTitle && tName) {
    if (tName === qTitle) score += 35;
    else if (tName.includes(qTitle) || qTitle.includes(tName)) score += 20;
  }

  if (qArtist && aName) {
    if (aName === qArtist) score += 25;
    else if (aName.includes(qArtist) || qArtist.includes(aName)) score += 14;
  }

  if (targetDuration > 0 && typeof item.duration === 'number' && item.duration > 0) {
    const diff = Math.abs(item.duration - targetDuration);
    if (diff <= 3) score += 20;
    else if (diff <= 10) score += 10;
    else if (diff > 45) score -= 15;
  }

  return score;
}

app.options('/api/lyrics', (_req: Request, res: Response) => {
  setYtPlayCorsHeaders(res);
  res.status(204).end();
});

app.get('/api/lyrics', async (req: Request, res: Response) => {
  setYtPlayCorsHeaders(res);

  const title = (typeof req.query.title === 'string' ? req.query.title : '').trim().slice(0, 160);
  const artist = (typeof req.query.artist === 'string' ? req.query.artist : '').trim().slice(0, 120);
  const rawQ = (typeof req.query.q === 'string' ? req.query.q : '').trim().slice(0, 180);
  const durationNum = Number(req.query.duration) || 0;

  if (!title && !rawQ) {
    res.status(400).json({
      success: false,
      errorCode: 'INVALID_QUERY',
      error: 'Parameter "title" atau "q" wajib diisi untuk mencari lirik.',
    });
    return;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);
  const headers = {
    Accept: 'application/json',
    'User-Agent': 'Trove-YTPlay/1.0 (https://github.com/trove-tools)',
  };

  try {
    let bestRecord: LrclibRecord | null = null;

    // 1. Coba exact match /api/get jika title & artist tersedia
    if (title && artist) {
      const getUrl = new URL('/api/get', LRCLIB_BASE_URL);
      getUrl.searchParams.set('track_name', title);
      getUrl.searchParams.set('artist_name', artist);
      if (durationNum > 0) {
        getUrl.searchParams.set('duration', String(Math.round(durationNum)));
      }
      const getRes = await fetch(getUrl.toString(), { method: 'GET', headers, signal: controller.signal });
      if (getRes.ok) {
        const candidate = (await getRes.json()) as LrclibRecord;
        if (candidate && (candidate.syncedLyrics || candidate.plainLyrics || candidate.instrumental)) {
          bestRecord = candidate;
        }
      }
    }

    // 2. Fallback /api/search agar judul YouTube tetap dapat cocok dengan akurat
    if (!bestRecord) {
      const searchTerms = rawQ || [artist, title].filter(Boolean).join(' ');
      const searchUrl = new URL('/api/search', LRCLIB_BASE_URL);
      searchUrl.searchParams.set('q', searchTerms);
      const searchRes = await fetch(searchUrl.toString(), {
        method: 'GET',
        headers,
        signal: controller.signal,
      });

      if (!searchRes.ok) {
        res.status(searchRes.status >= 500 ? 502 : searchRes.status).json({
          success: false,
          errorCode: 'LYRICS_UPSTREAM_ERROR',
          error: `Layanan lirik merespons HTTP ${searchRes.status}.`,
        });
        return;
      }

      const list = (await searchRes.json()) as unknown;
      if (Array.isArray(list) && list.length > 0) {
        const candidates = list.filter(
          (item): item is LrclibRecord =>
            Boolean(item && typeof item === 'object' && (item.syncedLyrics || item.plainLyrics || item.instrumental))
        );
        if (candidates.length > 0) {
          candidates.sort(
            (a, b) =>
              scoreLrclibMatch(b, title || rawQ, artist, durationNum) -
              scoreLrclibMatch(a, title || rawQ, artist, durationNum)
          );
          const top = candidates[0];
          if (scoreLrclibMatch(top, title || rawQ, artist, durationNum) >= 15) {
            bestRecord = top;
          }
        }
      }
    }

    if (!bestRecord) {
      res.status(200).json({
        success: true,
        found: false,
        provider: { name: 'LRCLIB', url: 'https://lrclib.net' },
      });
      return;
    }

    res.status(200).json({
      success: true,
      found: true,
      instrumental: Boolean(bestRecord.instrumental),
      trackName: bestRecord.trackName || bestRecord.name || title,
      artistName: bestRecord.artistName || artist,
      albumName: bestRecord.albumName || '',
      duration: Number(bestRecord.duration) || 0,
      syncedLyrics: typeof bestRecord.syncedLyrics === 'string' ? bestRecord.syncedLyrics : '',
      plainLyrics: typeof bestRecord.plainLyrics === 'string' ? bestRecord.plainLyrics : '',
      provider: {
        name: 'LRCLIB',
        url: 'https://lrclib.net',
        license: 'Katalog lirik terbuka LRCLIB',
      },
    });
  } catch (err: unknown) {
    if (err instanceof Error && err.name === 'AbortError') {
      res.status(504).json({
        success: false,
        errorCode: 'LYRICS_TIMEOUT',
        error: 'Permintaan lirik melewati batas waktu (timeout).',
      });
      return;
    }
    res.status(502).json({
      success: false,
      errorCode: 'LYRICS_UNREACHABLE',
      error: 'Gagal menghubungi layanan lirik LRCLIB.',
    });
  } finally {
    clearTimeout(timer);
  }
});

interface CacheEntry<T> {
  expiresAt: number;
  value: T;
}

const geocodeCache = new Map<string, CacheEntry<unknown>>();
const quakeSearchCache = new Map<string, CacheEntry<unknown>>();

function getCached<T>(map: Map<string, CacheEntry<unknown>>, key: string): T | null {
  const entry = map.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    map.delete(key);
    return null;
  }
  return entry.value as T;
}

function setCached<T>(map: Map<string, CacheEntry<unknown>>, key: string, value: T, ttlMs: number): void {
  if (map.size > 200) {
    const oldestKey = map.keys().next().value;
    if (oldestKey) map.delete(oldestKey);
  }
  map.set(key, { expiresAt: Date.now() + ttlMs, value });
}

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function pointInRing(lon: number, lat: number, ring: number[][]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0];
    const yi = ring[i][1];
    const xj = ring[j][0];
    const yj = ring[j][1];
    const intersect = yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi || 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function pointInPolygonCoords(lon: number, lat: number, rings: number[][][]): boolean {
  if (!Array.isArray(rings) || rings.length === 0) return false;
  if (!pointInRing(lon, lat, rings[0])) return false;
  for (let i = 1; i < rings.length; i++) {
    if (pointInRing(lon, lat, rings[i])) return false;
  }
  return true;
}

interface GeoJsonGeometry {
  type?: string;
  coordinates?: unknown;
}

function pointInGeoJson(lon: number, lat: number, geom: GeoJsonGeometry | null | undefined): boolean {
  if (!geom || !geom.type || !geom.coordinates) return false;
  if (geom.type === 'Polygon') {
    return pointInPolygonCoords(lon, lat, geom.coordinates as number[][][]);
  }
  if (geom.type === 'MultiPolygon') {
    const polys = geom.coordinates as number[][][][];
    return polys.some((poly) => pointInPolygonCoords(lon, lat, poly));
  }
  return false;
}

function simplifyRing(ring: number[][], maxPts = 120): number[][] {
  if (!Array.isArray(ring) || ring.length <= maxPts) return ring;
  const step = Math.ceil(ring.length / maxPts);
  const out: number[][] = [];
  for (let i = 0; i < ring.length; i += step) out.push(ring[i]);
  const last = ring[ring.length - 1];
  if (out[out.length - 1] !== last) out.push(last);
  return out;
}

function simplifyGeoJson(geom: GeoJsonGeometry | null | undefined): GeoJsonGeometry | null {
  if (!geom || !geom.type || !geom.coordinates) return null;
  if (geom.type === 'Polygon') {
    return {
      type: 'Polygon',
      coordinates: (geom.coordinates as number[][][]).map((r) => simplifyRing(r, 140)),
    };
  }
  if (geom.type === 'MultiPolygon') {
    const polys = (geom.coordinates as number[][][][])
      .slice(0, 48)
      .map((poly) => poly.map((r) => simplifyRing(r, 90)));
    return { type: 'MultiPolygon', coordinates: polys };
  }
  return null;
}

interface NominatimItem {
  place_id?: number;
  display_name?: string;
  name?: string;
  lat?: string;
  lon?: string;
  type?: string;
  category?: string;
  addresstype?: string;
  importance?: number;
  boundingbox?: [string, string, string, string];
  address?: Record<string, string>;
  geojson?: GeoJsonGeometry;
}

async function fetchNominatimCandidates(query: string, includePolygon: boolean): Promise<NominatimItem[]> {
  const key = `${query.toLowerCase()}::poly=${includePolygon ? '1' : '0'}`;
  const cached = getCached<NominatimItem[]>(geocodeCache, key);
  if (cached) return cached;

  const url = new URL('https://nominatim.openstreetmap.org/search');
  url.searchParams.set('q', query);
  url.searchParams.set('format', 'jsonv2');
  url.searchParams.set('addressdetails', '1');
  url.searchParams.set('limit', '6');
  if (includePolygon) {
    url.searchParams.set('polygon_geojson', '1');
    url.searchParams.set('polygon_threshold', '0.01');
  }

  const res = await fetch(url.toString(), {
    method: 'GET',
    headers: {
      Accept: 'application/json',
      'Accept-Language': 'en,id',
      'User-Agent': 'Trove-EarthquakeMonitorV2/1.0 (https://github.com/trove-tools)',
    },
    signal: AbortSignal.timeout(12000),
  });

  if (!res.ok) {
    throw new Error(`Geocoding upstream HTTP ${res.status}`);
  }
  const items = (await res.json()) as NominatimItem[];
  const valid = Array.isArray(items) ? items : [];
  setCached(geocodeCache, key, valid, 15 * 60 * 1000);
  return valid;
}

app.options('/api/earthquake-v2/*', (_req: Request, res: Response) => {
  setYtPlayCorsHeaders(res);
  res.status(204).end();
});

app.get('/api/earthquake-v2/geocode', async (req: Request, res: Response) => {
  setYtPlayCorsHeaders(res);
  const q = (typeof req.query.q === 'string' ? req.query.q : '').trim();
  const includePolygon = req.query.polygon === '1';

  if (!q || q.length < 2) {
    res.status(400).json({
      ok: false,
      error: { code: 'INVALID_QUERY', message: 'Nama lokasi minimal 2 karakter.' },
    });
    return;
  }

  try {
    const items = await fetchNominatimCandidates(q, includePolygon);
    const results = items.map((item) => {
      const lat = Number(item.lat);
      const lon = Number(item.lon);
      const bbox = Array.isArray(item.boundingbox) && item.boundingbox.length === 4
        ? {
            south: Number(item.boundingbox[0]),
            north: Number(item.boundingbox[1]),
            west: Number(item.boundingbox[2]),
            east: Number(item.boundingbox[3]),
          }
        : null;
      const hasPolygon =
        item.geojson && (item.geojson.type === 'Polygon' || item.geojson.type === 'MultiPolygon');
      return {
        placeId: item.place_id ?? null,
        name: item.name || item.display_name || q,
        displayName: item.display_name || item.name || q,
        latitude: Number.isFinite(lat) ? lat : null,
        longitude: Number.isFinite(lon) ? lon : null,
        category: item.category || null,
        type: item.type || item.addresstype || null,
        country: item.address?.country || null,
        countryCode: item.address?.country_code ? item.address.country_code.toUpperCase() : null,
        state: item.address?.state || item.address?.region || null,
        boundingBox: bbox,
        hasBoundaryPolygon: Boolean(hasPolygon),
        geojson: includePolygon && hasPolygon ? simplifyGeoJson(item.geojson) : null,
      };
    });

    res.status(200).json({
      ok: true,
      query: q,
      provider: { name: 'OpenStreetMap Nominatim', url: 'https://nominatim.openstreetmap.org/' },
      results,
    });
  } catch (err: unknown) {
    res.status(502).json({
      ok: false,
      error: {
        code: 'GEOCODE_ERROR',
        message: err instanceof Error ? err.message : 'Gagal menghubungi layanan geocoding.',
      },
    });
  }
});

interface NormalizedQuakeEvent {
  id: string;
  source: 'USGS' | 'BMKG';
  magnitude: number | null;
  magnitudeType: string | null;
  place: string;
  time: string | null;
  updated: string | null;
  latitude: number;
  longitude: number;
  depthKm: number | null;
  tsunami: boolean | null;
  tsunamiText: string | null;
  felt: number | string | null;
  alert: string | null;
  significance: number | null;
  status: string | null;
  shakemap: string | null;
  url: string | null;
  distanceKm?: number | null;
}

app.get('/api/earthquake-v2/search', async (req: Request, res: Response) => {
  setYtPlayCorsHeaders(res);

  const q = (typeof req.query.q === 'string' ? req.query.q : '').trim();
  const mode = req.query.mode === 'boundary' ? 'boundary' : 'radius';
  const latParam = req.query.lat !== undefined ? Number(req.query.lat) : NaN;
  const lonParam = req.query.lon !== undefined ? Number(req.query.lon) : NaN;
  const radiusKmRaw = Number(req.query.radiusKm);
  const radiusKm = Number.isFinite(radiusKmRaw) ? Math.min(Math.max(radiusKmRaw, 10), 2000) : 250;
  const daysRaw = Number(req.query.days);
  const days = Number.isFinite(daysRaw) ? Math.min(Math.max(daysRaw, 0.0417), 365) : 30;
  const minMag = req.query.minMag !== undefined && req.query.minMag !== '' ? Number(req.query.minMag) : null;
  const minDepth = req.query.minDepth !== undefined && req.query.minDepth !== '' ? Number(req.query.minDepth) : null;
  const maxDepth = req.query.maxDepth !== undefined && req.query.maxDepth !== '' ? Number(req.query.maxDepth) : null;
  const startDate = typeof req.query.start === 'string' && req.query.start.trim() ? req.query.start.trim() : '';
  const endDate = typeof req.query.end === 'string' && req.query.end.trim() ? req.query.end.trim() : '';

  const hasCustomCoords = Number.isFinite(latParam) && Number.isFinite(lonParam);
  if (!q && !hasCustomCoords) {
    res.status(400).json({
      ok: false,
      error: { code: 'MISSING_LOCATION', message: 'Masukkan nama lokasi atau koordinat latitude & longitude.' },
    });
    return;
  }

  if (hasCustomCoords && (latParam < -90 || latParam > 90 || lonParam < -180 || lonParam > 180)) {
    res.status(400).json({
      ok: false,
      error: { code: 'INVALID_COORDS', message: 'Koordinat tidak valid (lat -90..90, lon -180..180).' },
    });
    return;
  }

  const cacheKey = JSON.stringify({
    q: q.toLowerCase(),
    mode,
    lat: hasCustomCoords ? latParam.toFixed(4) : null,
    lon: hasCustomCoords ? lonParam.toFixed(4) : null,
    radiusKm,
    days,
    minMag,
    minDepth,
    maxDepth,
    startDate,
    endDate,
    placeId: req.query.placeId || null,
  });

  const cached = getCached<Record<string, unknown>>(quakeSearchCache, cacheKey);
  if (cached) {
    res.status(200).json(cached);
    return;
  }

  try {
    let targetLat = hasCustomCoords ? latParam : 0;
    let targetLon = hasCustomCoords ? lonParam : 0;
    let resolvedName = hasCustomCoords ? `${latParam.toFixed(3)}, ${lonParam.toFixed(3)}` : q;
    let locationType = hasCustomCoords ? 'custom_coordinates' : 'unknown';
    let boundingBox: { south: number; north: number; west: number; east: number } | null = null;
    let fullBoundaryGeom: GeoJsonGeometry | null = null;
    let displayBoundaryGeom: GeoJsonGeometry | null = null;
    let filterStrategy: 'radius' | 'point_in_polygon' | 'bounding_box' = 'radius';

    if (q) {
      const candidates = await fetchNominatimCandidates(q, true);
      if (candidates.length === 0) {
        res.status(200).json({
          ok: true,
          resolved: false,
          query: q,
          message: `Lokasi "${q}" tidak ditemukan oleh layanan geocoding.`,
          usgs: [],
          bmkg: [],
        });
        return;
      }

      const preferredId = req.query.placeId ? Number(req.query.placeId) : null;
      const chosen =
        (preferredId ? candidates.find((c) => c.place_id === preferredId) : null) ||
        (hasCustomCoords
          ? candidates.find(
              (c) =>
                Math.abs(Number(c.lat) - latParam) < 0.05 &&
                Math.abs(Number(c.lon) - lonParam) < 0.05
            )
          : null) ||
        candidates[0];

      targetLat = Number(chosen.lat);
      targetLon = Number(chosen.lon);
      resolvedName = chosen.display_name || chosen.name || q;
      locationType = chosen.addresstype || chosen.type || chosen.category || 'place';

      if (Array.isArray(chosen.boundingbox) && chosen.boundingbox.length === 4) {
        boundingBox = {
          south: Number(chosen.boundingbox[0]),
          north: Number(chosen.boundingbox[1]),
          west: Number(chosen.boundingbox[2]),
          east: Number(chosen.boundingbox[3]),
        };
      }
      if (
        chosen.geojson &&
        (chosen.geojson.type === 'Polygon' || chosen.geojson.type === 'MultiPolygon')
      ) {
        fullBoundaryGeom = chosen.geojson;
        displayBoundaryGeom = simplifyGeoJson(chosen.geojson);
      }

      const isAdminArea = ['country', 'state', 'province', 'region', 'administrative', 'island'].includes(
        String(locationType).toLowerCase()
      );
      if (mode === 'radius') {
        filterStrategy = 'radius';
        displayBoundaryGeom = null;
      } else if ((mode === 'boundary' || isAdminArea) && fullBoundaryGeom) {
        filterStrategy = 'point_in_polygon';
      } else if (mode === 'boundary' && boundingBox) {
        filterStrategy = 'bounding_box';
      } else {
        filterStrategy = 'radius';
      }
    }

    const nowMs = Date.now();
    const startIso = startDate
      ? new Date(`${startDate}T00:00:00Z`).toISOString()
      : new Date(nowMs - days * 86400 * 1000).toISOString();
    const endIso = endDate
      ? new Date(`${endDate}T23:59:59Z`).toISOString()
      : new Date(nowMs).toISOString();

    const usgsUrl = new URL('https://earthquake.usgs.gov/fdsnws/event/1/query');
    usgsUrl.searchParams.set('format', 'geojson');
    usgsUrl.searchParams.set('orderby', 'time');
    usgsUrl.searchParams.set('limit', '500');
    usgsUrl.searchParams.set('starttime', startIso);
    usgsUrl.searchParams.set('endtime', endIso);

    if (minMag !== null && Number.isFinite(minMag)) {
      usgsUrl.searchParams.set('minmagnitude', String(minMag));
    }
    if (minDepth !== null && Number.isFinite(minDepth)) {
      usgsUrl.searchParams.set('mindepth', String(minDepth));
    }
    if (maxDepth !== null && Number.isFinite(maxDepth)) {
      usgsUrl.searchParams.set('maxdepth', String(maxDepth));
    }

    if (filterStrategy !== 'radius' && boundingBox) {
      usgsUrl.searchParams.set('minlatitude', String(Math.max(-90, boundingBox.south)));
      usgsUrl.searchParams.set('maxlatitude', String(Math.min(90, boundingBox.north)));
      usgsUrl.searchParams.set('minlongitude', String(Math.max(-180, boundingBox.west)));
      usgsUrl.searchParams.set('maxlongitude', String(Math.min(180, boundingBox.east)));
    } else {
      usgsUrl.searchParams.set('latitude', String(targetLat));
      usgsUrl.searchParams.set('longitude', String(targetLon));
      usgsUrl.searchParams.set('maxradiuskm', String(radiusKm));
    }

    const [usgsRes, bmkgRes] = await Promise.allSettled([
      fetch(usgsUrl.toString(), {
        headers: { Accept: 'application/json' },
        signal: AbortSignal.timeout(14000),
      }),
      fetch('https://trove-earthquake-api.vercel.app/api/earthquakes?source=bmkg&days=30', {
        headers: { Accept: 'application/json' },
        signal: AbortSignal.timeout(12000),
      }),
    ]);

    const warnings: Record<string, string> = {};
    let usgsEvents: NormalizedQuakeEvent[] = [];
    if (usgsRes.status === 'fulfilled' && usgsRes.value.ok) {
      const usgsJson = (await usgsRes.value.json()) as {
        features?: Array<{
          id?: string;
          properties?: Record<string, unknown>;
          geometry?: { coordinates?: [number, number, number] };
        }>;
      };
      const features = Array.isArray(usgsJson.features) ? usgsJson.features : [];
      usgsEvents = features
        .map((f): NormalizedQuakeEvent | null => {
          const coords = f.geometry?.coordinates;
          if (!Array.isArray(coords) || coords.length < 2) return null;
          const lon = Number(coords[0]);
          const lat = Number(coords[1]);
          const depthKm = coords[2] !== undefined && coords[2] !== null ? Number(coords[2]) : null;
          if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
          const p = f.properties || {};
          return {
            id: String(f.id || `${lat}-${lon}-${p.time}`),
            source: 'USGS',
            magnitude: typeof p.mag === 'number' ? p.mag : null,
            magnitudeType: typeof p.magType === 'string' ? p.magType : null,
            place: typeof p.place === 'string' && p.place ? p.place : 'Unknown location',
            time: typeof p.time === 'number' ? new Date(p.time).toISOString() : null,
            updated: typeof p.updated === 'number' ? new Date(p.updated).toISOString() : null,
            latitude: lat,
            longitude: lon,
            depthKm: depthKm !== null && Number.isFinite(depthKm) ? depthKm : null,
            tsunami: typeof p.tsunami === 'number' ? p.tsunami === 1 : null,
            tsunamiText: null,
            felt: typeof p.felt === 'number' ? p.felt : null,
            alert: typeof p.alert === 'string' ? p.alert : null,
            significance: typeof p.sig === 'number' ? p.sig : null,
            status: typeof p.status === 'string' ? p.status : null,
            shakemap: null,
            url: typeof p.url === 'string' ? p.url : null,
            distanceKm: Number(haversineKm(targetLat, targetLon, lat, lon).toFixed(1)),
          };
        })
        .filter((ev): ev is NormalizedQuakeEvent => ev !== null);

      if (filterStrategy === 'point_in_polygon' && fullBoundaryGeom) {
        usgsEvents = usgsEvents.filter((ev) =>
          pointInGeoJson(ev.longitude, ev.latitude, fullBoundaryGeom)
        );
      }
    } else {
      warnings.usgs =
        usgsRes.status === 'fulfilled'
          ? `USGS FDSN merespons HTTP ${usgsRes.value.status}`
          : 'Gagal menghubungi USGS FDSN Event API';
    }

    let bmkgEvents: NormalizedQuakeEvent[] = [];
    if (bmkgRes.status === 'fulfilled' && bmkgRes.value.ok) {
      const bmkgJson = (await bmkgRes.value.json()) as {
        data?: { bmkg?: Array<Record<string, unknown>> };
      };
      const rawBmkg = Array.isArray(bmkgJson.data?.bmkg) ? bmkgJson.data!.bmkg : [];
      const startMs = new Date(startIso).getTime();
      const endMs = new Date(endIso).getTime();

      bmkgEvents = rawBmkg
        .map((b): NormalizedQuakeEvent | null => {
          const lat = Number(b.latitude);
          const lon = Number(b.longitude);
          if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
          const timeMs = typeof b.time === 'string' ? new Date(b.time).getTime() : NaN;
          if (Number.isFinite(timeMs) && (timeMs < startMs || timeMs > endMs)) return null;
          const mag = typeof b.magnitude === 'number' ? b.magnitude : null;
          const depth = typeof b.depthKm === 'number' ? b.depthKm : null;
          if (minMag !== null && Number.isFinite(minMag) && (mag === null || mag < minMag)) return null;
          if (minDepth !== null && Number.isFinite(minDepth) && (depth === null || depth < minDepth)) return null;
          if (maxDepth !== null && Number.isFinite(maxDepth) && (depth === null || depth > maxDepth)) return null;

          const distKm = haversineKm(targetLat, targetLon, lat, lon);
          let inside = false;
          if (filterStrategy === 'point_in_polygon' && fullBoundaryGeom) {
            inside = pointInGeoJson(lon, lat, fullBoundaryGeom);
          } else if (filterStrategy === 'bounding_box' && boundingBox) {
            inside =
              lat >= boundingBox.south &&
              lat <= boundingBox.north &&
              lon >= boundingBox.west &&
              lon <= boundingBox.east;
          } else {
            inside = distKm <= radiusKm;
          }
          if (!inside) return null;

          return {
            id: String(b.id || `BMKG-${lat}-${lon}-${b.time}`),
            source: 'BMKG',
            magnitude: mag,
            magnitudeType: null,
            place: typeof b.place === 'string' ? b.place : 'Wilayah Indonesia',
            time: typeof b.time === 'string' ? b.time : null,
            updated: typeof b.updated === 'string' ? b.updated : null,
            latitude: lat,
            longitude: lon,
            depthKm: depth,
            tsunami: typeof b.tsunami === 'boolean' ? b.tsunami : null,
            tsunamiText: typeof b.tsunamiText === 'string' ? b.tsunamiText : null,
            felt: typeof b.felt === 'string' || typeof b.felt === 'number' ? b.felt : null,
            alert: null,
            significance: null,
            status: 'BMKG Feed',
            shakemap: typeof b.shakemap === 'string' ? b.shakemap : null,
            url: typeof b.url === 'string' ? b.url : 'https://www.bmkg.go.id/',
            distanceKm: Number(distKm.toFixed(1)),
          };
        })
        .filter((ev): ev is NormalizedQuakeEvent => ev !== null);
    } else {
      warnings.bmkg = 'Feed BMKG gagal dimuat saat pencarian lokasi.';
    }

    const payload = {
      ok: true,
      resolved: true,
      generatedAt: new Date().toISOString(),
      location: {
        query: q || `${targetLat}, ${targetLon}`,
        displayName: resolvedName,
        type: locationType,
        latitude: targetLat,
        longitude: targetLon,
        radiusKm: filterStrategy === 'radius' ? radiusKm : null,
        filterStrategy,
        boundingBox,
        boundaryGeoJson: displayBoundaryGeom,
      },
      query: {
        start: startIso,
        end: endIso,
        minMag,
        minDepth,
        maxDepth,
      },
      sources: {
        usgs: {
          name: 'USGS FDSN Event API',
          attribution: 'U.S. Geological Survey',
          count: usgsEvents.length,
        },
        bmkg: {
          name: 'BMKG Open Data (via Trove Earthquake API)',
          attribution: 'Badan Meteorologi, Klimatologi, dan Geofisika',
          count: bmkgEvents.length,
          note: 'Feed terbuka BMKG hanya mencakup kejadian terbaru (~15–30 catatan).',
        },
      },
      usgs: usgsEvents,
      bmkg: bmkgEvents,
      warnings,
    };

    setCached(quakeSearchCache, cacheKey, payload, 2 * 60 * 1000);
    res.status(200).json(payload);
  } catch (err: unknown) {
    res.status(502).json({
      ok: false,
      error: {
        code: 'LOCATION_SEARCH_ERROR',
        message: err instanceof Error ? err.message : 'Gagal menjalankan pencarian gempa berbasis lokasi.',
      },
    });
  }
});

const ALLOWED_IMAGE_HOST_SUFFIXES = [
  'ytimg.com',
  'youtube.com',
  'ggpht.com',
  'googleusercontent.com',
  'pinimg.com',
];

function isAllowedImageHost(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/\.+$/, '');
  return ALLOWED_IMAGE_HOST_SUFFIXES.some(
    (suffix) => host === suffix || host.endsWith(`.${suffix}`)
  );
}

function isPrivateOrBlockedIp(ip: string): boolean {
  const normalized = ip.toLowerCase();
  if (net.isIPv4(normalized)) {
    const parts = normalized.split('.').map(Number);
    if (parts.length !== 4 || parts.some((n) => Number.isNaN(n))) return true;
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    if (a >= 224) return true;
    return false;
  }
  if (net.isIPv6(normalized)) {
    if (normalized === '::' || normalized === '::1') return true;
    if (normalized.startsWith('fc') || normalized.startsWith('fd')) return true;
    if (normalized.startsWith('fe8') || normalized.startsWith('fe9') || normalized.startsWith('fea') || normalized.startsWith('feb')) return true;
    if (normalized.startsWith('::ffff:')) {
      return isPrivateOrBlockedIp(normalized.slice('::ffff:'.length));
    }
    return false;
  }
  return true;
}

async function validateRemoteImageUrl(rawUrl: string): Promise<URL> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error('URL gambar tidak valid.');
  }
  if (parsed.protocol !== 'https:') {
    throw new Error('Hanya URL HTTPS yang diizinkan.');
  }
  if (parsed.username || parsed.password) {
    throw new Error('URL tidak boleh mengandung kredensial.');
  }
  const hostname = parsed.hostname;
  if (!hostname || net.isIP(hostname) || !isAllowedImageHost(hostname)) {
    throw new Error('Host gambar tidak termasuk dalam daftar sumber album yang diizinkan.');
  }
  const records = await dns.lookup(hostname, { all: true });
  if (!records || records.length === 0 || records.some((r) => isPrivateOrBlockedIp(r.address))) {
    throw new Error('Alamat host tujuan tidak diizinkan.');
  }
  return parsed;
}

app.options('/api/proxy-image', (_req: Request, res: Response) => {
  setYtPlayCorsHeaders(res);
  res.status(204).end();
});

app.get('/api/proxy-image', async (req: Request, res: Response) => {
  setYtPlayCorsHeaders(res);
  const rawUrl = typeof req.query.url === 'string' ? req.query.url.trim() : '';
  if (!rawUrl || rawUrl.length > 2048) {
    res.status(400).json({ success: false, error: 'Parameter url gambar wajib diisi.' });
    return;
  }

  try {
    let currentUrl = await validateRemoteImageUrl(rawUrl);
    let upstreamRes: globalThis.Response | null = null;
    for (let hop = 0; hop < 3; hop++) {
      const attempt = await fetch(currentUrl.toString(), {
        method: 'GET',
        redirect: 'manual',
        headers: {
          Accept: 'image/avif,image/webp,image/png,image/jpeg,image/*;q=0.8',
          'User-Agent': 'Trove-MediaCanvas/1.0',
        },
        signal: AbortSignal.timeout(10000),
      });
      if (attempt.status >= 300 && attempt.status < 400) {
        const loc = attempt.headers.get('location');
        if (!loc) throw new Error('Redirect gambar tidak memiliki tujuan.');
        currentUrl = await validateRemoteImageUrl(new URL(loc, currentUrl).toString());
        continue;
      }
      upstreamRes = attempt;
      break;
    }

    if (!upstreamRes || !upstreamRes.ok) {
      res.status(502).json({ success: false, error: 'Gagal mengambil gambar album dari sumber.' });
      return;
    }

    const contentType = (upstreamRes.headers.get('content-type') || '').toLowerCase();
    const allowedMime =
      contentType.startsWith('image/jpeg') ||
      contentType.startsWith('image/jpg') ||
      contentType.startsWith('image/png') ||
      contentType.startsWith('image/webp') ||
      contentType.startsWith('image/gif');
    if (!allowedMime) {
      res.status(415).json({ success: false, error: 'Sumber tidak mengembalikan gambar raster yang valid.' });
      return;
    }

    const MAX_BYTES = 8 * 1024 * 1024;
    const declaredLen = Number(upstreamRes.headers.get('content-length') || 0);
    if (declaredLen > MAX_BYTES) {
      res.status(413).json({ success: false, error: 'Ukuran gambar terlalu besar.' });
      return;
    }

    const buf = Buffer.from(await upstreamRes.arrayBuffer());
    if (buf.byteLength === 0 || buf.byteLength > MAX_BYTES) {
      res.status(413).json({ success: false, error: 'Ukuran gambar melebihi batas 8 MB.' });
      return;
    }

    res.setHeader('Content-Type', contentType.split(';')[0]);
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.status(200).send(buf);
  } catch (err: unknown) {
    res.status(400).json({
      success: false,
      error: err instanceof Error ? err.message : 'Gagal memuat gambar.',
    });
  }
});

app.use('/api', (_req: Request, res: Response) => {
  res.status(404).json({
    success: false,
    errorCode: 'NOT_FOUND',
    error: 'Endpoint API tidak ditemukan.',
  });
});

async function startServer(): Promise<void> {
  if (!IS_PRODUCTION) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    const indexPath = path.join(distDir, 'index.html');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Trove server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err: unknown) => {
  console.error('Failed to start Trove server:', err);
  process.exit(1);
});
