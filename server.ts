import express, { type Request, type Response } from 'express';
import dns from 'dns/promises';
import fs from 'fs';
import https from 'https';
import net from 'net';
import path from 'path';
import { Readable } from 'stream';
import type { ReadableStream as NodeReadableStream } from 'stream/web';
import { fileURLToPath } from 'url';
import {
  analyzeVideoLinksAndReplace,
  validatePublicHttpUrl,
  type AnalyzedDownloadLink,
  type CommentInput,
  type ReplaceInfoEntry,
} from './server/tools-mi-analyzer.ts';
import {
  buildCoachRecommendation,
  getAllEmblems,
  getAllHeroes,
  getAllItems,
  getAllSpells,
  getHeroBuilds,
  getHeroCounters,
  getHeroDetail,
  getMlbbCoachAttribution,
  getPatchInfo,
  getRoneRankComparison,
  normalizeRank,
  startMlbbCoachBackgroundSync,
} from './server/mlbb-coach.ts';
import { analyzeItemCounter } from './server/item-counter.ts';
import { generateSongMeaning, translateLyricLines } from './server/lyrics-ai.ts';
import {
  createStreamProxyHandler,
  decodeProxyHeaders,
  encodeProxyHeaders,
} from 'aetherly-stream-proxy';
import { Registry as AnimeV2Registry } from './server/providers/registry.ts';
import {
  getAnimeV2Detail,
  getAnimeV2Home,
  searchAnimeV2,
} from './server/anime-v2-catalog.ts';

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
  'mangadex.org',
  'anilist.co',
  'wikia.nocookie.net',
  'mlbbdex.com',
  'arena.fastapicloud.dev',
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

const FILE_CONVERTER_API_BASE = 'https://file-converter-api-production-968b0524.up.railway.app';
const FILE_CONVERTER_MAX_BYTES = 26 * 1024 * 1024;

function setFileConverterCorsHeaders(res: Response): void {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Accept, X-File-Upload-Consent');
  res.setHeader('Access-Control-Max-Age', '86400');
}

app.options('/api/file-converter/health', (_req: Request, res: Response) => {
  setFileConverterCorsHeaders(res);
  res.status(204).end();
});

app.get('/api/file-converter/health', async (_req: Request, res: Response) => {
  setFileConverterCorsHeaders(res);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10000);
  try {
    const upstreamRes = await fetch(`${FILE_CONVERTER_API_BASE}/health`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    const text = await upstreamRes.text();
    let parsed: Record<string, unknown> | null = null;
    try {
      const jsonVal: unknown = text ? JSON.parse(text) : null;
      if (jsonVal && typeof jsonVal === 'object' && !Array.isArray(jsonVal)) {
        parsed = jsonVal as Record<string, unknown>;
      }
    } catch {
      parsed = null;
    }

    if (!upstreamRes.ok) {
      res.status(upstreamRes.status).json(
        parsed || { ok: false, error: `Server konversi merespons HTTP ${upstreamRes.status}.` }
      );
      return;
    }

    res.status(200).json(parsed || { ok: true });
  } catch (err: unknown) {
    if (err instanceof Error && err.name === 'AbortError') {
      res.status(504).json({ ok: false, error: 'Timeout saat memeriksa status server konversi.' });
      return;
    }
    res.status(502).json({ ok: false, error: 'Gagal menghubungi server File Converter API.' });
  } finally {
    clearTimeout(timer);
  }
});

app.options('/api/file-converter/office', (_req: Request, res: Response) => {
  setFileConverterCorsHeaders(res);
  res.status(204).end();
});

app.post(
  '/api/file-converter/office',
  express.raw({ type: 'multipart/form-data', limit: FILE_CONVERTER_MAX_BYTES }),
  async (req: Request, res: Response) => {
    setFileConverterCorsHeaders(res);

    const consentHeader = String(req.headers['x-file-upload-consent'] || '')
      .trim()
      .toLowerCase();
    if (consentHeader !== 'true') {
      res.status(428).json({
        error: 'Persetujuan upload eksplisit diperlukan (header X-File-Upload-Consent: true).',
      });
      return;
    }

    const contentType = req.headers['content-type'];
    if (!contentType || !contentType.toLowerCase().startsWith('multipart/form-data')) {
      res.status(400).json({
        error: 'Request harus menggunakan multipart/form-data dengan field "file".',
      });
      return;
    }

    if (!Buffer.isBuffer(req.body) || req.body.byteLength === 0) {
      res.status(400).json({
        error: 'Body file kosong atau tidak terbaca.',
      });
      return;
    }

    try {
      const upstreamResp = await new Promise<{
        statusCode: number;
        headers: Record<string, string | string[] | undefined>;
        body: Buffer;
      }>((resolve, reject) => {
        const bodyBuf = req.body as Buffer;
        const upstreamReq = https.request(
          `${FILE_CONVERTER_API_BASE}/api/convert/office`,
          {
            method: 'POST',
            headers: {
              'Content-Type': contentType,
              'Content-Length': String(bodyBuf.byteLength),
              'X-File-Upload-Consent': 'true',
            },
            timeout: 60000,
          },
          (upstreamRes) => {
            const chunks: Buffer[] = [];
            upstreamRes.on('data', (chunk: Buffer) => chunks.push(chunk));
            upstreamRes.on('end', () => {
              resolve({
                statusCode: upstreamRes.statusCode || 502,
                headers: upstreamRes.headers,
                body: Buffer.concat(chunks),
              });
            });
            upstreamRes.on('error', reject);
          }
        );

        upstreamReq.on('timeout', () => {
          const timeoutErr = new Error('UPSTREAM_TIMEOUT');
          timeoutErr.name = 'AbortError';
          upstreamReq.destroy(timeoutErr);
        });
        upstreamReq.on('error', reject);
        upstreamReq.write(bodyBuf);
        upstreamReq.end();
      });

      const upstreamCt =
        typeof upstreamResp.headers['content-type'] === 'string'
          ? upstreamResp.headers['content-type']
          : 'application/octet-stream';
      const upstreamCd = upstreamResp.headers['content-disposition'];
      const engineHeader = upstreamResp.headers['x-conversion-engine'];

      res.setHeader('Content-Type', upstreamCt);
      if (typeof upstreamCd === 'string') res.setHeader('Content-Disposition', upstreamCd);
      if (typeof engineHeader === 'string') res.setHeader('X-Conversion-Engine', engineHeader);
      res.setHeader('Cache-Control', 'no-store, max-age=0');
      res.status(upstreamResp.statusCode).send(upstreamResp.body);
    } catch (err: unknown) {
      if (err instanceof Error && err.name === 'AbortError') {
        res.status(504).json({
          error: 'Proses konversi Office ke PDF melewati batas waktu (timeout). Coba file yang lebih kecil.',
        });
        return;
      }
      res.status(502).json({
        error: 'Gagal terhubung ke server konversi Office (Railway).',
      });
    }
  }
);

app.use((err: unknown, _req: Request, res: Response, next: (err?: unknown) => void) => {
  if (
    err &&
    typeof err === 'object' &&
    'type' in err &&
    (err as { type?: string }).type === 'entity.too.large'
  ) {
    setFileConverterCorsHeaders(res);
    res.status(413).json({
      error: 'Ukuran file melebihi batas maksimal 25 MB.',
    });
    return;
  }
  next(err);
});

const TOOLS_MI_API_BASE = 'https://tools-mi-api-production.up.railway.app';
const MLBB_WIKI_API = 'https://mobile-legends.fandom.com/api.php';
const MLBB_WIKI_PAGE_BASE = 'https://mobile-legends.fandom.com/wiki/';
const MLBB_CACHE_TTL_MS = 30 * 60 * 1000;

interface MlbbHeroSummary {
  id: string;
  number: number | null;
  name: string;
  title: string;
  role: string[];
  specialty: string[];
  lane: string[];
  region: string;
  releaseYear: string;
  sourceName: string;
  sourceUrl: string;
}

interface MlbbSkinRawEntry {
  id?: string | number;
  name?: string;
  release?: string;
  availability?: string;
  tier?: string;
  tag?: string;
  feature?: string;
  price?: Record<string, unknown>;
}

interface MlbbSkinItem {
  id: string;
  heroName: string;
  skinName: string;
  category: string;
  tier: string;
  release: string;
  availability: string;
  feature: string;
  artworkUrl: string | null;
  artworkFile: string | null;
  sourceName: string;
  sourceUrl: string;
}

const mlbbHeroesCache = new Map<string, CacheEntry<MlbbHeroSummary[]>>();
const mlbbSkinModuleCache = new Map<string, CacheEntry<Record<string, { skins?: Record<string, MlbbSkinRawEntry> }>>>();
const mlbbHeroSkinsCache = new Map<
  string,
  CacheEntry<{ hero: MlbbHeroSummary; skins: MlbbSkinItem[]; sourceName: string; sourceUrl: string }>
>();

function parseLuaTableModule(source: string): unknown {
  let pos = 0;
  const len = source.length;

  function skipWsAndComments(): void {
    while (pos < len) {
      const ch = source[pos];
      if (ch === ' ' || ch === '\t' || ch === '\r' || ch === '\n') {
        pos++;
        continue;
      }
      if (ch === '-' && source[pos + 1] === '-') {
        pos += 2;
        if (source[pos] === '[') {
          const longMatch = source.slice(pos).match(/^\[(=*)\[/);
          if (longMatch) {
            const closeTag = `]${longMatch[1]}]`;
            pos += longMatch[0].length;
            const endIdx = source.indexOf(closeTag, pos);
            pos = endIdx === -1 ? len : endIdx + closeTag.length;
            continue;
          }
        }
        while (pos < len && source[pos] !== '\n') pos++;
        continue;
      }
      break;
    }
  }

  function parseString(quote: string): string {
    pos++; // skip opening quote
    let out = '';
    while (pos < len) {
      const ch = source[pos];
      if (ch === quote) {
        pos++;
        return out;
      }
      if (ch === '\\') {
        pos++;
        if (pos >= len) break;
        const esc = source[pos++];
        if (esc === 'n') out += '\n';
        else if (esc === 'r') out += '\r';
        else if (esc === 't') out += '\t';
        else if (esc === '\\' || esc === '"' || esc === "'") out += esc;
        else if (esc === 'x') {
          const hex = source.slice(pos, pos + 2);
          if (/^[0-9a-fA-F]{2}$/.test(hex)) {
            out += String.fromCharCode(parseInt(hex, 16));
            pos += 2;
          }
        } else if (esc >= '0' && esc <= '9') {
          let numStr = esc;
          for (let i = 0; i < 2 && pos < len && source[pos] >= '0' && source[pos] <= '9'; i++) {
            numStr += source[pos++];
          }
          out += String.fromCharCode(parseInt(numStr, 10));
        } else {
          out += esc;
        }
        continue;
      }
      out += ch;
      pos++;
    }
    return out;
  }

  function parseLongString(): string | null {
    const m = source.slice(pos).match(/^\[(=*)\[/);
    if (!m) return null;
    const closeTag = `]${m[1]}]`;
    pos += m[0].length;
    if (source[pos] === '\r') pos++;
    if (source[pos] === '\n') pos++;
    const endIdx = source.indexOf(closeTag, pos);
    if (endIdx === -1) {
      const rest = source.slice(pos);
      pos = len;
      return rest;
    }
    const content = source.slice(pos, endIdx);
    pos = endIdx + closeTag.length;
    return content;
  }

  function parseValue(): unknown {
    skipWsAndComments();
    if (pos >= len) return undefined;
    const ch = source[pos];

    if (ch === '{') return parseTable();
    if (ch === '"' || ch === "'") return parseString(ch);
    if (ch === '[') {
      const longStr = parseLongString();
      if (longStr !== null) return longStr;
    }

    if (ch === '-' || (ch >= '0' && ch <= '9')) {
      const numMatch = source
        .slice(pos)
        .match(/^-?(?:0[xX][0-9a-fA-F]+|\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)/);
      if (numMatch) {
        pos += numMatch[0].length;
        return Number(numMatch[0]);
      }
    }

    const identMatch = source.slice(pos).match(/^[A-Za-z_][A-Za-z0-9_]*/);
    if (identMatch) {
      pos += identMatch[0].length;
      const word = identMatch[0];
      if (word === 'true') return true;
      if (word === 'false') return false;
      if (word === 'nil') return null;
      return word;
    }

    pos++;
    return undefined;
  }

  function parseTable(): unknown {
    pos++; // skip '{'
    const obj: Record<string, unknown> = {};
    const arr: unknown[] = [];
    let hasNamedKeys = false;
    let arrayIndex = 1;

    while (pos < len) {
      skipWsAndComments();
      if (pos >= len) break;
      if (source[pos] === '}') {
        pos++;
        break;
      }

      if (source[pos] === '[') {
        const longTest = source.slice(pos).match(/^\[(=*)\[/);
        if (!longTest) {
          pos++; // skip '['
          const keyVal = parseValue();
          skipWsAndComments();
          if (source[pos] === ']') pos++;
          skipWsAndComments();
          if (source[pos] === '=') pos++;
          const val = parseValue();
          hasNamedKeys = true;
          if (keyVal !== undefined && keyVal !== null) {
            obj[String(keyVal)] = val;
          }
        } else {
          const val = parseValue();
          arr.push(val);
          obj[String(arrayIndex++)] = val;
        }
      } else {
        const identAssign = source.slice(pos).match(/^([A-Za-z_][A-Za-z0-9_]*)\s*=/);
        if (identAssign) {
          pos += identAssign[0].length;
          const val = parseValue();
          hasNamedKeys = true;
          obj[identAssign[1]] = val;
        } else {
          const val = parseValue();
          arr.push(val);
          obj[String(arrayIndex++)] = val;
        }
      }

      skipWsAndComments();
      if (source[pos] === ',' || source[pos] === ';') {
        pos++;
      }
    }

    if (!hasNamedKeys && arr.length > 0) return arr;
    return obj;
  }

  skipWsAndComments();
  if (source.slice(pos, pos + 6) === 'return') {
    const nextChar = source[pos + 6];
    if (!nextChar || /\s|\{/.test(nextChar)) {
      pos += 6;
    }
  }
  return parseValue();
}

async function fetchWikiLuaModule(title: string): Promise<string> {
  const url = new URL(MLBB_WIKI_API);
  url.searchParams.set('action', 'query');
  url.searchParams.set('titles', title);
  url.searchParams.set('prop', 'revisions');
  url.searchParams.set('rvprop', 'content');
  url.searchParams.set('rvslots', 'main');
  url.searchParams.set('format', 'json');
  url.searchParams.set('formatversion', '2');

  const upstreamRes = await fetch(url.toString(), {
    method: 'GET',
    headers: {
      Accept: 'application/json',
      'User-Agent': 'Trove-ToolsMI/1.0',
    },
    signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
  });
  if (!upstreamRes.ok) {
    throw new Error(`Wiki API HTTP ${upstreamRes.status} saat membaca ${title}.`);
  }
  const json = (await upstreamRes.json()) as {
    query?: { pages?: Array<{ revisions?: Array<{ slots?: { main?: { content?: string } } }> }> };
  };
  const content = json?.query?.pages?.[0]?.revisions?.[0]?.slots?.main?.content;
  if (typeof content !== 'string' || !content.trim()) {
    throw new Error(`Konten ${title} kosong atau tidak tersedia.`);
  }
  return content;
}

function cleanWikiField(val: unknown): string {
  if (typeof val !== 'string') return '';
  const trimmed = val.trim();
  if (!trimmed || /^<[^>]+>$/.test(trimmed)) return '';
  return trimmed;
}

function buildWikiHeroUrl(heroName: string): string {
  return `${MLBB_WIKI_PAGE_BASE}${encodeURIComponent(heroName.replace(/ /g, '_'))}`;
}

async function getMlbbHeroesCatalog(): Promise<MlbbHeroSummary[]> {
  const cached = getCached<MlbbHeroSummary[]>(mlbbHeroesCache, 'all');
  if (cached) return cached;

  const luaSource = await fetchWikiLuaModule('Module:Hero/data');
  const parsed = parseLuaTableModule(luaSource);
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('Gagal mengurai struktur data hero MLBB.');
  }

  const heroes: MlbbHeroSummary[] = [];
  for (const [key, rawEntry] of Object.entries(parsed as Record<string, unknown>)) {
    if (!rawEntry || typeof rawEntry !== 'object' || Array.isArray(rawEntry)) continue;
    const entry = rawEntry as Record<string, unknown>;
    const id = cleanWikiField(entry.id) || String(entry.id || '');
    const name = cleanWikiField(entry.name) || cleanWikiField(key);
    if (!name || name === 'Mystery Hero' || id === '000') continue;

    const roles = [cleanWikiField(entry.role1), cleanWikiField(entry.role2)].filter(Boolean);
    const specialties = [cleanWikiField(entry.specialty1), cleanWikiField(entry.specialty2)].filter(Boolean);
    const lanes = [cleanWikiField(entry.lane1), cleanWikiField(entry.lane2)].filter(Boolean);
    if (roles.length === 0 && cleanWikiField(entry.title) === '') continue;

    const numVal = Number(entry.number);
    heroes.push({
      id,
      number: Number.isFinite(numVal) && numVal > 0 ? numVal : null,
      name,
      title: cleanWikiField(entry.title),
      role: roles,
      specialty: specialties,
      lane: lanes,
      region: cleanWikiField(entry.region),
      releaseYear: cleanWikiField(entry.release_year),
      sourceName: 'Mobile Legends: Bang Bang Wiki (Fandom)',
      sourceUrl: buildWikiHeroUrl(name),
    });
  }

  heroes.sort((a, b) => a.name.localeCompare(b.name));
  setCached(mlbbHeroesCache, 'all', heroes, MLBB_CACHE_TTL_MS);
  return heroes;
}

async function getMlbbSkinModuleMap(): Promise<Record<string, { skins?: Record<string, MlbbSkinRawEntry> }>> {
  const cached = getCached<Record<string, { skins?: Record<string, MlbbSkinRawEntry> }>>(
    mlbbSkinModuleCache,
    'all'
  );
  if (cached) return cached;

  const luaSource = await fetchWikiLuaModule('Module:Skin/data');
  const parsed = parseLuaTableModule(luaSource);
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('Gagal mengurai struktur data skin MLBB.');
  }

  const map = parsed as Record<string, { skins?: Record<string, MlbbSkinRawEntry> }>;
  setCached(mlbbSkinModuleCache, 'all', map, MLBB_CACHE_TTL_MS);
  return map;
}

function normalizeSkinLookupKey(text: string): string {
  return text
    .toLowerCase()
    .replace(/\([^)]*\)/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function stripHeroPrefixFromGalleryCaption(caption: string, heroName: string): string {
  const cleanCaption = caption.replace(/<[^>]+>/g, '').trim();
  const escapedHero = heroName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return cleanCaption
    .replace(new RegExp(`^${escapedHero}\\s*[-–:]\\s*`, 'i'), '')
    .trim();
}

async function fetchHeroWikiGalleryArtwork(
  heroName: string
): Promise<Array<{ fileName: string; caption: string; url: string | null }>> {
  const pageTitle = heroName.replace(/ /g, '_');
  const secUrl = new URL(MLBB_WIKI_API);
  secUrl.searchParams.set('action', 'parse');
  secUrl.searchParams.set('page', pageTitle);
  secUrl.searchParams.set('prop', 'sections');
  secUrl.searchParams.set('redirects', '1');
  secUrl.searchParams.set('format', 'json');
  secUrl.searchParams.set('formatversion', '2');

  const secRes = await fetch(secUrl.toString(), {
    method: 'GET',
    headers: { Accept: 'application/json', 'User-Agent': 'Trove-ToolsMI/1.0' },
    signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
  });
  if (!secRes.ok) return [];

  const secJson = (await secRes.json()) as {
    parse?: { title?: string; sections?: Array<{ index?: string; line?: string }> };
  };
  const sections = secJson?.parse?.sections || [];
  const resolvedPage = secJson?.parse?.title || pageTitle;

  const targetSection =
    sections.find((s) => /^splash\s*art$/i.test((s.line || '').trim())) ||
    sections.find((s) => /^artwork$/i.test((s.line || '').trim())) ||
    sections.find((s) => /^gallery$/i.test((s.line || '').trim()));

  if (!targetSection?.index) return [];

  const wtUrl = new URL(MLBB_WIKI_API);
  wtUrl.searchParams.set('action', 'parse');
  wtUrl.searchParams.set('page', resolvedPage);
  wtUrl.searchParams.set('section', String(targetSection.index));
  wtUrl.searchParams.set('prop', 'wikitext');
  wtUrl.searchParams.set('format', 'json');
  wtUrl.searchParams.set('formatversion', '2');

  const wtRes = await fetch(wtUrl.toString(), {
    method: 'GET',
    headers: { Accept: 'application/json', 'User-Agent': 'Trove-ToolsMI/1.0' },
    signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
  });
  if (!wtRes.ok) return [];

  const wtJson = (await wtRes.json()) as { parse?: { wikitext?: string } };
  let wikitext = wtJson?.parse?.wikitext || '';
  if (!wikitext) return [];

  // Batasi hanya sampai sebelum sub-bagian non-splash jika masuk lewat section Gallery
  const cutoffIdx = wikitext.search(/===\s*(?:Painted|Avatar|Battle|Emote|Trivia|Video)/i);
  if (cutoffIdx !== -1) {
    wikitext = wikitext.slice(0, cutoffIdx);
  }

  const galleryMatch = wikitext.match(/<gallery[^>]*>([\s\S]*?)<\/gallery>/i);
  const block = galleryMatch ? galleryMatch[1] : wikitext;

  const entries: Array<{ fileName: string; caption: string }> = [];
  const lineRegex = /^(?:File:|Image:)?([^|\n<]+\.(?:jpg|jpeg|png|webp))\|([^\n<]+)/gim;
  let m: RegExpExecArray | null;
  while ((m = lineRegex.exec(block)) !== null) {
    const fileName = m[1].trim().replace(/^_+/, '');
    const caption = m[2].replace(/<[^>]+>/g, '').trim();
    if (!fileName || !caption) continue;
    entries.push({ fileName, caption });
  }

  if (entries.length === 0) return [];

  const fileUrlMap = new Map<string, string>();
  const CHUNK_SIZE = 45;
  for (let i = 0; i < entries.length; i += CHUNK_SIZE) {
    const chunk = entries.slice(i, i + CHUNK_SIZE);
    const titlesParam = chunk.map((e) => `File:${e.fileName}`).join('|');
    const imgUrl = new URL(MLBB_WIKI_API);
    imgUrl.searchParams.set('action', 'query');
    imgUrl.searchParams.set('titles', titlesParam);
    imgUrl.searchParams.set('prop', 'imageinfo');
    imgUrl.searchParams.set('iiprop', 'url');
    imgUrl.searchParams.set('redirects', '1');
    imgUrl.searchParams.set('format', 'json');
    imgUrl.searchParams.set('formatversion', '2');

    const imgRes = await fetch(imgUrl.toString(), {
      method: 'GET',
      headers: { Accept: 'application/json', 'User-Agent': 'Trove-ToolsMI/1.0' },
      signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
    });
    if (!imgRes.ok) continue;

    const imgJson = (await imgRes.json()) as {
      query?: {
        normalized?: Array<{ from: string; to: string }>;
        redirects?: Array<{ from: string; to: string }>;
        pages?: Array<{ title?: string; imageinfo?: Array<{ url?: string }> }>;
      };
    };

    const normMap = new Map<string, string>();
    for (const item of imgJson?.query?.normalized || []) {
      normMap.set(item.from, item.to);
    }
    const redirMap = new Map<string, string>();
    for (const item of imgJson?.query?.redirects || []) {
      redirMap.set(item.from, item.to);
    }
    const pageUrlByTitle = new Map<string, string>();
    for (const page of imgJson?.query?.pages || []) {
      const resolvedUrl = page?.imageinfo?.[0]?.url;
      if (page?.title && typeof resolvedUrl === 'string' && resolvedUrl.startsWith('https://')) {
        pageUrlByTitle.set(page.title, resolvedUrl);
      }
    }

    for (const item of chunk) {
      const initialTitle = `File:${item.fileName}`;
      const normalizedTitle = normMap.get(initialTitle) || initialTitle;
      const redirectedTitle = redirMap.get(normalizedTitle) || normalizedTitle;
      const resolvedUrl =
        pageUrlByTitle.get(redirectedTitle) ||
        pageUrlByTitle.get(normalizedTitle) ||
        pageUrlByTitle.get(initialTitle);
      if (resolvedUrl) {
        fileUrlMap.set(item.fileName.toLowerCase(), resolvedUrl);
      }
    }
  }

  return entries.map((e) => ({
    fileName: e.fileName,
    caption: e.caption,
    url: fileUrlMap.get(e.fileName.toLowerCase()) || null,
  }));
}

function matchSkinArtwork(
  skinName: string,
  heroName: string,
  galleryItems: Array<{ fileName: string; caption: string; url: string | null }>,
  isDefaultSkin: boolean
): { url: string | null; fileName: string | null; matchedIndex: number } {
  const targetClean = skinName.trim().toLowerCase();
  const targetNorm = normalizeSkinLookupKey(skinName);
  const heroTitleClean = heroName.trim().toLowerCase();

  let bestIdx = -1;
  let bestScore = 0;

  for (let i = 0; i < galleryItems.length; i++) {
    const item = galleryItems[i];
    if (!item.url) continue;
    const rawCap = item.caption.trim();
    const lowerCap = rawCap.toLowerCase();
    if (/\(\s*(?:old|beta|alpha|concept|removed|survey)\s*\)/i.test(lowerCap)) {
      continue;
    }

    const strippedCap = stripHeroPrefixFromGalleryCaption(rawCap, heroName).toLowerCase();
    const normCap = normalizeSkinLookupKey(strippedCap);
    const fileStem = item.fileName.replace(/\.[^.]+$/, '').toLowerCase();

    let score = 0;
    if (lowerCap === targetClean || strippedCap === targetClean) {
      score = 100;
    } else if (normCap === targetNorm && targetNorm.length > 0) {
      score = 90;
    } else if (
      lowerCap.includes(`(${targetClean})`) ||
      fileStem.includes(`(${targetClean})`)
    ) {
      score = 85;
    } else if (
      isDefaultSkin &&
      (lowerCap === heroTitleClean ||
        lowerCap === `${heroTitleClean} (${targetClean})` ||
        lowerCap.includes('default'))
    ) {
      score = 80;
    } else if (
      targetNorm.length >= 4 &&
      (normCap.includes(targetNorm) || targetNorm.includes(normCap))
    ) {
      score = 60;
    }

    // Sedikit penalti untuk varian "(Revamped)" kecuali tidak ada yang lebih baik
    if (score > 0 && /\(\s*revamped\s*\)/i.test(lowerCap)) {
      score -= 3;
    }

    if (score > bestScore) {
      bestScore = score;
      bestIdx = i;
    }
  }

  if (bestIdx === -1) {
    return { url: null, fileName: null, matchedIndex: -1 };
  }
  return {
    url: galleryItems[bestIdx].url,
    fileName: galleryItems[bestIdx].fileName,
    matchedIndex: bestIdx,
  };
}

app.options('/api/mlbb/*', (_req: Request, res: Response) => {
  setYtPlayCorsHeaders(res);
  res.status(204).end();
});

app.get('/api/mlbb/heroes', async (req: Request, res: Response) => {
  setYtPlayCorsHeaders(res);
  const rawQuery = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
  const limitParam = Number(req.query.limit);
  const limit = Number.isFinite(limitParam) && limitParam > 0 ? Math.min(200, Math.floor(limitParam)) : 150;

  try {
    const catalog = await getMlbbHeroesCatalog();
    let matched = catalog;

    if (rawQuery) {
      matched = catalog
        .map((hero) => {
          const nameLower = hero.name.toLowerCase();
          const titleLower = hero.title.toLowerCase();
          const roleJoined = hero.role.join(' ').toLowerCase();
          let score = 0;
          if (nameLower === rawQuery) score = 100;
          else if (nameLower.startsWith(rawQuery)) score = 80;
          else if (nameLower.includes(` ${rawQuery}`)) score = 65;
          else if (nameLower.includes(rawQuery)) score = 50;
          else if (titleLower.includes(rawQuery)) score = 30;
          else if (roleJoined.includes(rawQuery)) score = 20;
          return { hero, score };
        })
        .filter((item) => item.score > 0)
        .sort((a, b) => b.score - a.score || a.hero.name.localeCompare(b.hero.name))
        .map((item) => item.hero);
    }

    res.status(200).json({
      success: true,
      total: matched.length,
      catalogTotal: catalog.length,
      sourceName: 'Mobile Legends: Bang Bang Wiki (Fandom)',
      sourceUrl: 'https://mobile-legends.fandom.com/wiki/List_of_heroes',
      heroes: matched.slice(0, limit),
    });
  } catch (err: unknown) {
    res.status(502).json({
      success: false,
      error: err instanceof Error ? err.message : 'Gagal memuat katalog hero MLBB.',
    });
  }
});

app.get('/api/mlbb/hero/:heroName/skins', async (req: Request, res: Response) => {
  setYtPlayCorsHeaders(res);
  const requestedName = decodeURIComponent(String(req.params.heroName || '')).trim();
  if (!requestedName || requestedName.length > 80) {
    res.status(400).json({ success: false, error: 'Nama hero tidak valid.' });
    return;
  }

  try {
    const catalog = await getMlbbHeroesCatalog();
    const normReq = requestedName.toLowerCase().replace(/[\s_]+/g, ' ');
    const hero =
      catalog.find((h) => h.name.toLowerCase() === normReq) ||
      catalog.find((h) => h.name.toLowerCase().replace(/[^a-z0-9]/g, '') === normReq.replace(/[^a-z0-9]/g, ''));

    if (!hero) {
      res.status(404).json({
        success: false,
        error: `Hero "${requestedName}" tidak ditemukan di katalog resmi MLBB.`,
      });
      return;
    }

    const cacheKey = hero.name.toLowerCase();
    const cached = getCached<{
      hero: MlbbHeroSummary;
      skins: MlbbSkinItem[];
      sourceName: string;
      sourceUrl: string;
    }>(mlbbHeroSkinsCache, cacheKey);
    if (cached) {
      res.status(200).json({ success: true, ...cached });
      return;
    }

    const [skinModuleMap, galleryItems] = await Promise.all([
      getMlbbSkinModuleMap(),
      fetchHeroWikiGalleryArtwork(hero.name),
    ]);

    const moduleHeroEntry =
      skinModuleMap[hero.name] ||
      Object.entries(skinModuleMap).find(([k]) => k.toLowerCase() === hero.name.toLowerCase())?.[1];

    const rawSkinsObj = moduleHeroEntry?.skins && typeof moduleHeroEntry.skins === 'object'
      ? moduleHeroEntry.skins
      : {};

    const sortedSkinEntries = Object.entries(rawSkinsObj).sort(([idA], [idB]) =>
      idA.localeCompare(idB, undefined, { numeric: true })
    );

    const matchedGalleryIndices = new Set<number>();
    const skins: MlbbSkinItem[] = [];
    const wikiGalleryUrl = `${hero.sourceUrl}#Gallery`;

    sortedSkinEntries.forEach(([skinKey, rawSkin], idx) => {
      if (!rawSkin || typeof rawSkin !== 'object') return;
      const skinName = cleanWikiField(rawSkin.name);
      if (!skinName) return;

      const skinId = cleanWikiField(rawSkin.id) || String(rawSkin.id || skinKey);
      const isDefaultSkin = idx === 0 || skinId.endsWith('1');
      const tag = cleanWikiField(rawSkin.tag);
      const tier = cleanWikiField(rawSkin.tier);
      const category = tag || (isDefaultSkin ? 'Base Skin' : tier || 'Standard');
      const releaseRaw = cleanWikiField(rawSkin.release);
      const release = releaseRaw && !releaseRaw.includes('XX') ? releaseRaw : releaseRaw;

      const artMatch = matchSkinArtwork(skinName, hero.name, galleryItems, isDefaultSkin);
      if (artMatch.matchedIndex !== -1) {
        matchedGalleryIndices.add(artMatch.matchedIndex);
      }

      skins.push({
        id: skinId,
        heroName: hero.name,
        skinName,
        category,
        tier: tier && tier !== category ? tier : '',
        release,
        availability: cleanWikiField(rawSkin.availability),
        feature: cleanWikiField(rawSkin.feature),
        artworkUrl: artMatch.url,
        artworkFile: artMatch.fileName,
        sourceName: 'Mobile Legends: Bang Bang Wiki (Fandom)',
        sourceUrl: wikiGalleryUrl,
      });
    });

    // Sertakan skin terbaru yang mungkin sudah ada di galeri Wiki resmi namun belum masuk Module:Skin/data
    galleryItems.forEach((gItem, gIdx) => {
      if (matchedGalleryIndices.has(gIdx) || !gItem.url) return;
      if (/\(\s*(?:old|beta|alpha|concept|removed|survey|revamped)\s*\)/i.test(gItem.caption)) return;
      const stripped = stripHeroPrefixFromGalleryCaption(gItem.caption, hero.name);
      if (!stripped) return;
      const normExtra = normalizeSkinLookupKey(stripped);
      if (!normExtra || normExtra === normalizeSkinLookupKey(hero.name)) return;
      const alreadyExists = skins.some((s) => normalizeSkinLookupKey(s.skinName) === normExtra);
      if (alreadyExists) return;

      skins.push({
        id: `wiki-${gIdx + 1}`,
        heroName: hero.name,
        skinName: stripped,
        category: 'Wiki Gallery',
        tier: '',
        release: '',
        availability: '',
        feature: '',
        artworkUrl: gItem.url,
        artworkFile: gItem.fileName,
        sourceName: 'Mobile Legends: Bang Bang Wiki (Fandom)',
        sourceUrl: wikiGalleryUrl,
      });
    });

    const payload = {
      hero,
      skins,
      sourceName: 'Mobile Legends: Bang Bang Wiki (Fandom)',
      sourceUrl: wikiGalleryUrl,
    };

    setCached(mlbbHeroSkinsCache, cacheKey, payload, MLBB_CACHE_TTL_MS);
    res.status(200).json({ success: true, ...payload });
  } catch (err: unknown) {
    res.status(502).json({
      success: false,
      error: err instanceof Error ? err.message : 'Gagal mengambil daftar skin hero.',
    });
  }
});

app.options('/api/tools-mi/*', (_req: Request, res: Response) => {
  setYtPlayCorsHeaders(res);
  res.status(204).end();
});

async function proxyToolsMiJson(upstreamPath: string, res: Response): Promise<void> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), UPSTREAM_TIMEOUT_MS);
  try {
    const upstreamRes = await fetch(`${TOOLS_MI_API_BASE}${upstreamPath}`, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        'User-Agent': 'Trove-ToolsMI/1.0',
      },
      signal: controller.signal,
    });
    const text = await upstreamRes.text();
    let parsed: Record<string, unknown> | null = null;
    try {
      const jsonVal: unknown = text ? JSON.parse(text) : null;
      if (jsonVal && typeof jsonVal === 'object' && !Array.isArray(jsonVal)) {
        parsed = jsonVal as Record<string, unknown>;
      }
    } catch {
      parsed = null;
    }
    if (!upstreamRes.ok) {
      res.status(upstreamRes.status).json(
        parsed || { success: false, error: `Tools MI API HTTP ${upstreamRes.status}.` }
      );
      return;
    }
    res.status(200).json(parsed || { success: true });
  } catch (err: unknown) {
    if (err instanceof Error && err.name === 'AbortError') {
      res.status(504).json({ success: false, error: 'Timeout saat menghubungi Tools MI API.' });
      return;
    }
    res.status(502).json({ success: false, error: 'Gagal menghubungi server Tools MI API.' });
  } finally {
    clearTimeout(timer);
  }
}

app.get('/api/tools-mi/health', async (_req: Request, res: Response) => {
  setYtPlayCorsHeaders(res);
  await proxyToolsMiJson('/health', res);
});

app.get('/api/tools-mi/categories', async (_req: Request, res: Response) => {
  setYtPlayCorsHeaders(res);
  await proxyToolsMiJson('/api/categories', res);
});

app.get('/api/tools-mi/scripts', async (req: Request, res: Response) => {
  setYtPlayCorsHeaders(res);
  const search = typeof req.query.search === 'string' ? req.query.search.trim().slice(0, 120) : '';
  const limitRaw = Number(req.query.limit);
  const limit = Number.isFinite(limitRaw) && limitRaw > 0 ? Math.min(50, Math.floor(limitRaw)) : 30;
  const sortRaw = typeof req.query.sort === 'string' ? req.query.sort.trim() : 'latest';
  const sort = ['latest', 'popular', 'name', 'oldest'].includes(sortRaw) ? sortRaw : 'latest';
  const category = typeof req.query.category === 'string' ? req.query.category.trim().slice(0, 60) : '';

  const qs = new URLSearchParams();
  if (search) qs.set('search', search);
  qs.set('limit', String(limit));
  qs.set('sort', sort);
  if (category) qs.set('category', category);

  await proxyToolsMiJson(`/api/scripts?${qs.toString()}`, res);
});

interface YouTubeSearchSnippet {
  publishedAt?: string;
  channelId?: string;
  title?: string;
  description?: string;
  channelTitle?: string;
  thumbnails?: Record<string, { url?: string; width?: number; height?: number }>;
}

interface YouTubeVideoItem {
  videoId: string;
  title: string;
  description: string;
  channelId: string;
  channelTitle: string;
  channelUrl: string;
  publishedAt: string;
  thumbnailUrl: string | null;
  videoUrl: string;
  durationIso: string | null;
  durationText: string | null;
  durationSeconds: number | null;
  viewCount: number | null;
  likeCount: number | null;
  commentCount: number | null;
  isOlderThanSixMonths: boolean;
  ageCategory: 'active' | 'historical';
  ageLabel: string;
  sourceName: string;
  sourceType: 'youtube';
}

interface YouTubeSearchPayload {
  success: boolean;
  query: string;
  regionCode: string;
  order: string;
  nextPageToken: string | null;
  prevPageToken: string | null;
  totalResults: number;
  resultsPerPage: number;
  cutoffDateIso: string;
  cached?: boolean;
  fetchedAt: string;
  videos: YouTubeVideoItem[];
  warnings: string[];
}

const youtubeSearchCache = new Map<string, CacheEntry<YouTubeSearchPayload>>();
const YOUTUBE_CACHE_TTL_MS = 15 * 60 * 1000;

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#x27;/gi, "'")
    .replace(/&#(\d+);/g, (_m, dec) => {
      const code = Number(dec);
      return Number.isFinite(code) ? String.fromCharCode(code) : '';
    });
}

function parseIso8601Duration(iso: string): { text: string; seconds: number } | null {
  const m = iso.match(/^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/i);
  if (!m) return null;
  const hours = Number(m[1] || 0);
  const minutes = Number(m[2] || 0);
  const seconds = Number(m[3] || 0);
  const totalSeconds = hours * 3600 + minutes * 60 + seconds;
  const pad = (n: number) => String(n).padStart(2, '0');
  const text =
    hours > 0
      ? `${hours}:${pad(minutes)}:${pad(seconds)}`
      : `${minutes}:${pad(seconds)}`;
  return { text, seconds: totalSeconds };
}

function classifySixMonthAge(publishedAt: string, nowMs = Date.now()): {
  isOlderThanSixMonths: boolean;
  ageCategory: 'active' | 'historical';
  ageLabel: string;
  cutoffDateIso: string;
} {
  const cutoff = new Date(nowMs);
  cutoff.setMonth(cutoff.getMonth() - 6);
  const cutoffDateIso = cutoff.toISOString();
  const parsedTime = Date.parse(publishedAt);
  if (!Number.isFinite(parsedTime)) {
    return {
      isOlderThanSixMonths: false,
      ageCategory: 'active',
      ageLabel: 'Tanggal tidak diketahui',
      cutoffDateIso,
    };
  }
  const older = parsedTime < cutoff.getTime();
  return {
    isOlderThanSixMonths: older,
    ageCategory: older ? 'historical' : 'active',
    ageLabel: older ? 'Lama (> 6 Bulan)' : 'Aktif (≤ 6 Bulan)',
    cutoffDateIso,
  };
}

function sanitizeYoutubeThumbnail(thumbnails?: Record<string, { url?: string }>): string | null {
  if (!thumbnails || typeof thumbnails !== 'object') return null;
  const candidate =
    thumbnails.high?.url ||
    thumbnails.medium?.url ||
    thumbnails.standard?.url ||
    thumbnails.default?.url ||
    '';
  return typeof candidate === 'string' && candidate.startsWith('https://') ? candidate : null;
}

app.get('/api/tools-mi/youtube', async (req: Request, res: Response) => {
  setYtPlayCorsHeaders(res);

  const apiKey = (process.env.YOUTUBE_API_KEY || '').trim();
  if (!apiKey) {
    res.status(503).json({
      success: false,
      configured: false,
      errorCode: 'YOUTUBE_API_KEY_MISSING',
      error:
        'Pencarian YouTube langsung belum aktif karena environment variable YOUTUBE_API_KEY belum dikonfigurasi di server.',
    });
    return;
  }

  const rawQuery = typeof req.query.q === 'string' ? req.query.q.trim() : '';
  const hero = typeof req.query.hero === 'string' ? req.query.hero.trim().slice(0, 60) : '';
  const skin = typeof req.query.skin === 'string' ? req.query.skin.trim().slice(0, 80) : '';
  const pageToken =
    typeof req.query.pageToken === 'string' ? req.query.pageToken.trim().slice(0, 64) : '';

  const effectiveQuery = (
    rawQuery ||
    [hero, skin, 'script mlbb'].filter(Boolean).join(' ')
  )
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 160);

  if (!effectiveQuery) {
    res.status(400).json({
      success: false,
      errorCode: 'INVALID_QUERY',
      error: 'Parameter pencarian YouTube (q atau hero) wajib diisi.',
    });
    return;
  }

  if (pageToken && !/^[A-Za-z0-9_-]+$/.test(pageToken)) {
    res.status(400).json({
      success: false,
      errorCode: 'INVALID_PAGE_TOKEN',
      error: 'Token halaman YouTube tidak valid.',
    });
    return;
  }

  const cacheKey = `${effectiveQuery.toLowerCase()}::page=${pageToken || 'first'}`;
  const cached = getCached<YouTubeSearchPayload>(youtubeSearchCache, cacheKey);
  if (cached) {
    res.status(200).json({ ...cached, cached: true });
    return;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), UPSTREAM_TIMEOUT_MS);

  try {
    const searchUrl = new URL('https://www.googleapis.com/youtube/v3/search');
    searchUrl.searchParams.set('part', 'snippet');
    searchUrl.searchParams.set('type', 'video');
    searchUrl.searchParams.set('maxResults', '20');
    searchUrl.searchParams.set('order', 'relevance');
    searchUrl.searchParams.set('regionCode', 'ID');
    searchUrl.searchParams.set('q', effectiveQuery);
    if (pageToken) {
      searchUrl.searchParams.set('pageToken', pageToken);
    }
    searchUrl.searchParams.set('key', apiKey);

    const searchRes = await fetch(searchUrl.toString(), {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });

    const searchJson = (await searchRes.json()) as {
      nextPageToken?: string;
      prevPageToken?: string;
      pageInfo?: { totalResults?: number; resultsPerPage?: number };
      items?: Array<{ id?: { videoId?: string }; snippet?: YouTubeSearchSnippet }>;
      error?: {
        code?: number;
        message?: string;
        errors?: Array<{ reason?: string; message?: string }>;
      };
    };

    if (!searchRes.ok) {
      const reason = searchJson?.error?.errors?.[0]?.reason || '';
      if (
        searchRes.status === 403 ||
        searchRes.status === 429 ||
        /quotaExceeded|dailyLimitExceeded|rateLimitExceeded/i.test(reason)
      ) {
        const isQuota = /quota|limit/i.test(reason);
        res.status(isQuota ? 429 : searchRes.status).json({
          success: false,
          configured: true,
          errorCode: isQuota ? 'YOUTUBE_QUOTA_EXCEEDED' : 'YOUTUBE_ACCESS_DENIED',
          error: isQuota
            ? 'Kuota harian YouTube Data API v3 telah tercapai. Silakan coba lagi beberapa saat atau setelah kuota direset.'
            : 'Akses ke YouTube Data API v3 ditolak. Periksa konfigurasi YOUTUBE_API_KEY dan izin YouTube Data API v3.',
        });
        return;
      }

      if (searchRes.status === 400 && /keyInvalid/i.test(reason)) {
        res.status(502).json({
          success: false,
          configured: false,
          errorCode: 'YOUTUBE_KEY_INVALID',
          error: 'YOUTUBE_API_KEY tidak valid menurut YouTube Data API v3.',
        });
        return;
      }

      res.status(searchRes.status >= 400 && searchRes.status < 600 ? searchRes.status : 502).json({
        success: false,
        configured: true,
        errorCode: 'YOUTUBE_UPSTREAM_ERROR',
        error: searchJson?.error?.message || `YouTube Data API v3 merespons HTTP ${searchRes.status}.`,
      });
      return;
    }

    const rawItems = Array.isArray(searchJson?.items) ? searchJson.items : [];
    const videoIds = rawItems
      .map((it) => it?.id?.videoId)
      .filter((id): id is string => typeof id === 'string' && id.trim().length > 0);

    const detailsMap = new Map<
      string,
      {
        durationIso: string | null;
        durationText: string | null;
        durationSeconds: number | null;
        viewCount: number | null;
        likeCount: number | null;
        commentCount: number | null;
      }
    >();
    const warnings: string[] = [];

    if (videoIds.length > 0) {
      try {
        const videosUrl = new URL('https://www.googleapis.com/youtube/v3/videos');
        videosUrl.searchParams.set('part', 'contentDetails,statistics');
        videosUrl.searchParams.set('id', videoIds.join(','));
        videosUrl.searchParams.set('key', apiKey);

        const vidRes = await fetch(videosUrl.toString(), {
          method: 'GET',
          headers: { Accept: 'application/json' },
          signal: controller.signal,
        });

        if (vidRes.ok) {
          const vidJson = (await vidRes.json()) as {
            items?: Array<{
              id?: string;
              contentDetails?: { duration?: string };
              statistics?: {
                viewCount?: string;
                likeCount?: string;
                commentCount?: string;
              };
            }>;
          };
          for (const v of vidJson?.items || []) {
            if (!v?.id) continue;
            const durIso = typeof v.contentDetails?.duration === 'string' ? v.contentDetails.duration : null;
            const parsedDur = durIso ? parseIso8601Duration(durIso) : null;
            const toOptNum = (s?: string) => {
              if (typeof s !== 'string' || !s.trim()) return null;
              const n = Number(s);
              return Number.isFinite(n) ? n : null;
            };
            detailsMap.set(v.id, {
              durationIso: durIso,
              durationText: parsedDur ? parsedDur.text : null,
              durationSeconds: parsedDur ? parsedDur.seconds : null,
              viewCount: toOptNum(v.statistics?.viewCount),
              likeCount: toOptNum(v.statistics?.likeCount),
              commentCount: toOptNum(v.statistics?.commentCount),
            });
          }
        } else {
          warnings.push('Detail durasi dan statistik video (videos.list) tidak tersedia sementara.');
        }
      } catch {
        warnings.push('Detail durasi dan statistik video gagal dimuat.');
      }
    }

    const nowMs = Date.now();
    const cutoffCheck = classifySixMonthAge(new Date(nowMs).toISOString(), nowMs);

    const videos: YouTubeVideoItem[] = rawItems
      .filter((it) => typeof it?.id?.videoId === 'string' && it.id.videoId.trim().length > 0)
      .map((it) => {
        const videoId = String(it.id?.videoId || '').trim();
        const snippet = it.snippet || {};
        const publishedAt = typeof snippet.publishedAt === 'string' ? snippet.publishedAt : '';
        const ageInfo = classifySixMonthAge(publishedAt, nowMs);
        const detail = detailsMap.get(videoId);
        const channelId = typeof snippet.channelId === 'string' ? snippet.channelId.trim() : '';

        return {
          videoId,
          title: decodeHtmlEntities(String(snippet.title || 'Video Tanpa Judul')),
          description: decodeHtmlEntities(String(snippet.description || '')),
          channelId,
          channelTitle: decodeHtmlEntities(String(snippet.channelTitle || 'Channel YouTube')),
          channelUrl: channelId
            ? `https://www.youtube.com/channel/${encodeURIComponent(channelId)}`
            : `https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}`,
          publishedAt,
          thumbnailUrl: sanitizeYoutubeThumbnail(snippet.thumbnails),
          videoUrl: `https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}`,
          durationIso: detail?.durationIso ?? null,
          durationText: detail?.durationText ?? null,
          durationSeconds: detail?.durationSeconds ?? null,
          viewCount: detail?.viewCount ?? null,
          likeCount: detail?.likeCount ?? null,
          commentCount: detail?.commentCount ?? null,
          isOlderThanSixMonths: ageInfo.isOlderThanSixMonths,
          ageCategory: ageInfo.ageCategory,
          ageLabel: ageInfo.ageLabel,
          sourceName: 'YouTube Data API v3',
          sourceType: 'youtube',
        };
      });

    const payload: YouTubeSearchPayload = {
      success: true,
      query: effectiveQuery,
      regionCode: 'ID',
      order: 'relevance',
      nextPageToken: typeof searchJson?.nextPageToken === 'string' ? searchJson.nextPageToken : null,
      prevPageToken: typeof searchJson?.prevPageToken === 'string' ? searchJson.prevPageToken : null,
      totalResults: Number(searchJson?.pageInfo?.totalResults ?? videos.length) || videos.length,
      resultsPerPage: Number(searchJson?.pageInfo?.resultsPerPage ?? 20) || 20,
      cutoffDateIso: cutoffCheck.cutoffDateIso,
      cached: false,
      fetchedAt: new Date(nowMs).toISOString(),
      videos,
      warnings,
    };

    setCached(youtubeSearchCache, cacheKey, payload, YOUTUBE_CACHE_TTL_MS);
    res.status(200).json(payload);
  } catch (err: unknown) {
    if (err instanceof Error && err.name === 'AbortError') {
      res.status(504).json({
        success: false,
        configured: true,
        errorCode: 'YOUTUBE_TIMEOUT',
        error: 'Permintaan ke YouTube Data API v3 melewati batas waktu (timeout).',
      });
      return;
    }
    res.status(502).json({
      success: false,
      configured: true,
      errorCode: 'YOUTUBE_UNREACHABLE',
      error: 'Gagal menghubungi YouTube Data API v3.',
    });
  } finally {
    clearTimeout(timer);
  }
});

interface YouTubeAnalyzePayload {
  success: boolean;
  videoId: string;
  videoUrl: string;
  title: string;
  description: string;
  channelTitle: string;
  channelId: string;
  publishedAt: string;
  durationText: string | null;
  viewCount: number | null;
  commentCount: number | null;
  commentsStatus: 'available' | 'disabled' | 'unavailable';
  commentsInspectedCount: number;
  commentsPagesScanned: number;
  repliesViaCommentsListCount: number;
  links: AnalyzedDownloadLink[];
  replaceInfo: ReplaceInfoEntry[];
  detectedHeroAndSkin: string;
  detectedFileType: string;
  detectedFeatures: string;
  cached?: boolean;
  analyzedAt: string;
  warnings: string[];
}

const youtubeAnalyzeCache = new Map<string, CacheEntry<YouTubeAnalyzePayload>>();
const YOUTUBE_ANALYZE_CACHE_TTL_MS = 30 * 60 * 1000;

app.get('/api/tools-mi/youtube/analyze', async (req: Request, res: Response) => {
  setYtPlayCorsHeaders(res);

  const apiKey = (process.env.YOUTUBE_API_KEY || '').trim();
  if (!apiKey) {
    res.status(503).json({
      success: false,
      configured: false,
      errorCode: 'YOUTUBE_API_KEY_MISSING',
      error:
        'Analisis video YouTube belum aktif karena environment variable YOUTUBE_API_KEY belum dikonfigurasi di server.',
    });
    return;
  }

  const videoId = typeof req.query.videoId === 'string' ? req.query.videoId.trim() : '';
  if (!videoId || !/^[A-Za-z0-9_-]{6,20}$/.test(videoId)) {
    res.status(400).json({
      success: false,
      errorCode: 'INVALID_VIDEO_ID',
      error: 'Parameter videoId YouTube tidak valid.',
    });
    return;
  }

  const hero = typeof req.query.hero === 'string' ? req.query.hero.trim().slice(0, 60) : '';
  const skin = typeof req.query.skin === 'string' ? req.query.skin.trim().slice(0, 80) : '';
  const forceRefresh = req.query.force === '1' || req.query.force === 'true';

  const cacheKey = `${videoId}::${hero.toLowerCase()}::${skin.toLowerCase()}`;
  if (!forceRefresh) {
    const cached = getCached<YouTubeAnalyzePayload>(youtubeAnalyzeCache, cacheKey);
    if (cached) {
      res.status(200).json({ ...cached, cached: true });
      return;
    }
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 22000);

  try {
    const videosUrl = new URL('https://www.googleapis.com/youtube/v3/videos');
    videosUrl.searchParams.set('part', 'snippet,contentDetails,statistics');
    videosUrl.searchParams.set('id', videoId);
    videosUrl.searchParams.set('key', apiKey);

    const videoRes = await fetch(videosUrl.toString(), {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });

    const videoJson = (await videoRes.json()) as {
      items?: Array<{
        id?: string;
        snippet?: {
          publishedAt?: string;
          channelId?: string;
          title?: string;
          description?: string;
          channelTitle?: string;
          tags?: string[];
        };
        contentDetails?: { duration?: string };
        statistics?: { viewCount?: string; commentCount?: string };
      }>;
      error?: {
        code?: number;
        message?: string;
        errors?: Array<{ reason?: string; message?: string }>;
      };
    };

    if (!videoRes.ok) {
      const reason = videoJson?.error?.errors?.[0]?.reason || '';
      if (
        videoRes.status === 403 ||
        videoRes.status === 429 ||
        /quotaExceeded|dailyLimitExceeded|rateLimitExceeded/i.test(reason)
      ) {
        const isQuota = /quota|limit/i.test(reason);
        res.status(isQuota ? 429 : videoRes.status).json({
          success: false,
          configured: true,
          errorCode: isQuota ? 'YOUTUBE_QUOTA_EXCEEDED' : 'YOUTUBE_ACCESS_DENIED',
          error: isQuota
            ? 'Kuota harian YouTube Data API v3 telah tercapai. Silakan coba lagi setelah kuota direset.'
            : 'Akses ke YouTube Data API v3 ditolak. Periksa izin YOUTUBE_API_KEY.',
        });
        return;
      }

      if (videoRes.status === 400 && /keyInvalid/i.test(reason)) {
        res.status(502).json({
          success: false,
          configured: false,
          errorCode: 'YOUTUBE_KEY_INVALID',
          error: 'YOUTUBE_API_KEY tidak valid menurut YouTube Data API v3.',
        });
        return;
      }

      res.status(videoRes.status >= 400 && videoRes.status < 600 ? videoRes.status : 502).json({
        success: false,
        configured: true,
        errorCode: 'YOUTUBE_UPSTREAM_ERROR',
        error: videoJson?.error?.message || `YouTube videos.list merespons HTTP ${videoRes.status}.`,
      });
      return;
    }

    const vidItem = Array.isArray(videoJson?.items) ? videoJson.items[0] : null;
    if (!vidItem || !vidItem.snippet) {
      res.status(404).json({
        success: false,
        configured: true,
        errorCode: 'VIDEO_NOT_FOUND',
        error: 'Video YouTube tidak ditemukan atau bersifat privat.',
      });
      return;
    }

    const snippet = vidItem.snippet;
    const title = decodeHtmlEntities(String(snippet.title || 'Video YouTube'));
    const description = decodeHtmlEntities(String(snippet.description || ''));
    const channelTitle = decodeHtmlEntities(String(snippet.channelTitle || 'Channel YouTube'));
    const channelId = String(snippet.channelId || '').trim();
    const publishedAt = String(snippet.publishedAt || '');
    const tags = Array.isArray(snippet.tags)
      ? snippet.tags.map((t) => decodeHtmlEntities(String(t))).filter(Boolean)
      : [];

    const durIso = typeof vidItem.contentDetails?.duration === 'string' ? vidItem.contentDetails.duration : null;
    const parsedDur = durIso ? parseIso8601Duration(durIso) : null;
    const toOptNum = (s?: string) => {
      if (typeof s !== 'string' || !s.trim()) return null;
      const n = Number(s);
      return Number.isFinite(n) ? n : null;
    };

    const warnings: string[] = [];
    const comments: CommentInput[] = [];
    const seenCommentKeys = new Set<string>();
    let commentsStatus: 'available' | 'disabled' | 'unavailable' = 'available';
    let commentsPagesScanned = 0;
    let repliesViaCommentsListCount = 0;

    type CommentThreadItem = {
      id?: string;
      snippet?: {
        totalReplyCount?: number;
        topLevelComment?: {
          id?: string;
          snippet?: {
            authorDisplayName?: string;
            authorChannelId?: { value?: string };
            textDisplay?: string;
            textOriginal?: string;
          };
        };
      };
      replies?: {
        comments?: Array<{
          id?: string;
          snippet?: {
            authorDisplayName?: string;
            authorChannelId?: { value?: string };
            textDisplay?: string;
            textOriginal?: string;
          };
        }>;
      };
    };

    const pushUniqueComment = (
      id: string | undefined,
      authorName: string,
      authorChannelId: string,
      text: string,
      isCreatorComment: boolean
    ): boolean => {
      const dedupeKey = id
        ? `id:${id}`
        : `txt:${authorChannelId}:${text.slice(0, 120)}`;
      if (seenCommentKeys.has(dedupeKey)) return false;
      seenCommentKeys.add(dedupeKey);
      comments.push({
        authorName,
        authorChannelId,
        text,
        isCreatorComment,
      });
      return true;
    };

    const threadsNeedingMoreReplies: Array<{ threadId: string; missingCount: number }> = [];

    try {
      let nextPageToken = '';
      const MAX_COMMENT_PAGES = 2;

      for (let pageIdx = 0; pageIdx < MAX_COMMENT_PAGES; pageIdx++) {
        const commentsUrl = new URL('https://www.googleapis.com/youtube/v3/commentThreads');
        commentsUrl.searchParams.set('part', 'snippet,replies');
        commentsUrl.searchParams.set('videoId', videoId);
        commentsUrl.searchParams.set('maxResults', '50');
        commentsUrl.searchParams.set('order', 'relevance');
        commentsUrl.searchParams.set('textFormat', 'plainText');
        if (nextPageToken) {
          commentsUrl.searchParams.set('pageToken', nextPageToken);
        }
        commentsUrl.searchParams.set('key', apiKey);

        const cRes = await fetch(commentsUrl.toString(), {
          method: 'GET',
          headers: { Accept: 'application/json' },
          signal: controller.signal,
        });

        const cJson = (await cRes.json()) as {
          nextPageToken?: string;
          items?: CommentThreadItem[];
          error?: {
            errors?: Array<{ reason?: string; message?: string }>;
          };
        };

        if (!cRes.ok) {
          if (pageIdx === 0) {
            const cReason = cJson?.error?.errors?.[0]?.reason || '';
            if (/commentsDisabled/i.test(cReason)) {
              commentsStatus = 'disabled';
              warnings.push(
                'Komentar dinonaktifkan pada video ini sehingga link/info dari komentar tidak dapat diperiksa.'
              );
            } else {
              commentsStatus = 'unavailable';
              warnings.push(
                'Komentar video tidak dapat diakses sementara sehingga pemeriksaan komentar belum lengkap.'
              );
            }
          }
          break;
        }

        commentsPagesScanned += 1;

        for (const thread of cJson?.items || []) {
          const topComment = thread?.snippet?.topLevelComment;
          const topSnip = topComment?.snippet;
          if (topSnip) {
            const topText = decodeHtmlEntities(
              String(topSnip.textOriginal || topSnip.textDisplay || '')
            ).trim();
            if (topText) {
              const authorChannelId = String(topSnip.authorChannelId?.value || '').trim();
              pushUniqueComment(
                topComment?.id,
                decodeHtmlEntities(String(topSnip.authorDisplayName || 'Komentator')),
                authorChannelId,
                topText,
                Boolean(channelId && authorChannelId && authorChannelId === channelId)
              );
            }
          }

          const inlineReplies = Array.isArray(thread?.replies?.comments)
            ? thread.replies!.comments!
            : [];
          for (const rep of inlineReplies) {
            const repSnip = rep?.snippet;
            if (!repSnip) continue;
            const repText = decodeHtmlEntities(
              String(repSnip.textOriginal || repSnip.textDisplay || '')
            ).trim();
            if (!repText) continue;
            const repAuthorChannelId = String(repSnip.authorChannelId?.value || '').trim();
            pushUniqueComment(
              rep.id,
              decodeHtmlEntities(String(repSnip.authorDisplayName || 'Balasan')),
              repAuthorChannelId,
              repText,
              Boolean(channelId && repAuthorChannelId && repAuthorChannelId === channelId)
            );
          }

          const totalReplyCount = Number(thread?.snippet?.totalReplyCount || 0);
          const threadId = String(thread?.id || topComment?.id || '').trim();
          if (threadId && totalReplyCount > inlineReplies.length) {
            threadsNeedingMoreReplies.push({
              threadId,
              missingCount: totalReplyCount - inlineReplies.length,
            });
          }
        }

        nextPageToken = typeof cJson?.nextPageToken === 'string' ? cJson.nextPageToken.trim() : '';
        if (!nextPageToken) break;
      }

      // Ambil balasan tambahan yang belum termuat via comments.list (maks 5 thread paling banyak balasan)
      if (commentsStatus === 'available' && threadsNeedingMoreReplies.length > 0) {
        const replyTargets = [...threadsNeedingMoreReplies]
          .sort((a, b) => b.missingCount - a.missingCount)
          .slice(0, 5);

        for (const target of replyTargets) {
          try {
            const repUrl = new URL('https://www.googleapis.com/youtube/v3/comments');
            repUrl.searchParams.set('part', 'snippet');
            repUrl.searchParams.set('parentId', target.threadId);
            repUrl.searchParams.set('maxResults', '50');
            repUrl.searchParams.set('textFormat', 'plainText');
            repUrl.searchParams.set('key', apiKey);

            const rRes = await fetch(repUrl.toString(), {
              method: 'GET',
              headers: { Accept: 'application/json' },
              signal: controller.signal,
            });
            if (!rRes.ok) continue;

            const rJson = (await rRes.json()) as {
              items?: Array<{
                id?: string;
                snippet?: {
                  authorDisplayName?: string;
                  authorChannelId?: { value?: string };
                  textDisplay?: string;
                  textOriginal?: string;
                };
              }>;
            };

            for (const repItem of rJson?.items || []) {
              const rSnip = repItem?.snippet;
              if (!rSnip) continue;
              const rText = decodeHtmlEntities(
                String(rSnip.textOriginal || rSnip.textDisplay || '')
              ).trim();
              if (!rText) continue;
              const rAuthorChannelId = String(rSnip.authorChannelId?.value || '').trim();
              const added = pushUniqueComment(
                repItem.id,
                decodeHtmlEntities(String(rSnip.authorDisplayName || 'Balasan')),
                rAuthorChannelId,
                rText,
                Boolean(channelId && rAuthorChannelId && rAuthorChannelId === channelId)
              );
              if (added) repliesViaCommentsListCount += 1;
            }
          } catch {
            // Abaikan error per-thread agar hasil deskripsi & komentar utama tetap dikembalikan
          }
        }
      }
    } catch {
      commentsStatus = 'unavailable';
      warnings.push(
        'Komentar video gagal diambil dalam batas waktu sehingga pemeriksaan komentar tidak lengkap.'
      );
    }

    const analysis = await analyzeVideoLinksAndReplace({
      videoId,
      title,
      description,
      channelTitle,
      channelId,
      tags,
      comments,
      contextHero: hero || undefined,
      contextSkin: skin || undefined,
    });

    const payload: YouTubeAnalyzePayload = {
      success: true,
      videoId,
      videoUrl: `https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}`,
      title,
      description,
      channelTitle,
      channelId,
      publishedAt,
      durationText: parsedDur ? parsedDur.text : null,
      viewCount: toOptNum(vidItem.statistics?.viewCount),
      commentCount: toOptNum(vidItem.statistics?.commentCount),
      commentsStatus,
      commentsInspectedCount: comments.length,
      commentsPagesScanned,
      repliesViaCommentsListCount,
      links: analysis.links,
      replaceInfo: analysis.replaceInfo,
      detectedHeroAndSkin: analysis.detectedHeroAndSkin,
      detectedFileType: analysis.detectedFileType,
      detectedFeatures: analysis.detectedFeatures,
      cached: false,
      analyzedAt: new Date().toISOString(),
      warnings,
    };

    setCached(youtubeAnalyzeCache, cacheKey, payload, YOUTUBE_ANALYZE_CACHE_TTL_MS);
    res.status(200).json(payload);
  } catch (err: unknown) {
    if (err instanceof Error && err.name === 'AbortError') {
      res.status(504).json({
        success: false,
        configured: true,
        errorCode: 'YOUTUBE_ANALYZE_TIMEOUT',
        error: 'Analisis video dan pemeriksaan redirect link melewati batas waktu.',
      });
      return;
    }
    res.status(502).json({
      success: false,
      configured: true,
      errorCode: 'YOUTUBE_ANALYZE_FAILED',
      error: 'Gagal menjalankan analisis video YouTube.',
    });
  } finally {
    clearTimeout(timer);
  }
});

const MAX_DIRECT_DOWNLOAD_BYTES = 200 * 1024 * 1024;
const MAX_DOWNLOAD_REDIRECT_HOPS = 5;

function sanitizeDownloadFileName(rawName: string | null | undefined): string {
  const fallback = 'trove-download.bin';
  if (!rawName || typeof rawName !== 'string') return fallback;
  const base = rawName
    .split(/[\\/]/)
    .pop()
    ?.replace(/[\x00-\x1f\x7f"<>|:*?]/g, '_')
    .replace(/\.{2,}/g, '.')
    .trim();
  if (!base || base === '.' || base === '..') return fallback;
  return base.slice(0, 140);
}

function extractFilenameFromHeadersAndUrl(
  dispositionHeader: string | null,
  resolvedUrl: URL,
  fallbackHint: string
): string {
  if (dispositionHeader) {
    const utf8Match = dispositionHeader.match(/filename\*=UTF-8''([^;]+)/i);
    if (utf8Match?.[1]) {
      try {
        return sanitizeDownloadFileName(decodeURIComponent(utf8Match[1].trim()));
      } catch {
        return sanitizeDownloadFileName(utf8Match[1].trim());
      }
    }
    const plainMatch = dispositionHeader.match(/filename="?([^";]+)"?/i);
    if (plainMatch?.[1]) {
      return sanitizeDownloadFileName(plainMatch[1].trim());
    }
  }
  const pathLast = resolvedUrl.pathname.split('/').filter(Boolean).pop();
  if (pathLast && /\.[a-z0-9]{1,10}$/i.test(pathLast)) {
    try {
      return sanitizeDownloadFileName(decodeURIComponent(pathLast));
    } catch {
      return sanitizeDownloadFileName(pathLast);
    }
  }
  return sanitizeDownloadFileName(fallbackHint);
}

app.options('/api/tools-mi/youtube/download', (_req: Request, res: Response) => {
  setYtPlayCorsHeaders(res);
  res.setHeader('Access-Control-Expose-Headers', 'Content-Disposition, Content-Length, Content-Type');
  res.status(204).end();
});

app.get('/api/tools-mi/youtube/download', async (req: Request, res: Response) => {
  setYtPlayCorsHeaders(res);
  res.setHeader('Access-Control-Expose-Headers', 'Content-Disposition, Content-Length, Content-Type');

  const rawUrl = typeof req.query.url === 'string' ? req.query.url.trim() : '';
  const filenameHint = typeof req.query.filename === 'string' ? req.query.filename.trim() : '';
  if (!rawUrl || rawUrl.length > 2048) {
    res.status(400).json({
      success: false,
      errorCode: 'INVALID_DOWNLOAD_URL',
      error: 'Parameter URL download tidak valid atau terlalu panjang.',
    });
    return;
  }

  const abortController = new AbortController();
  let clientClosed = false;
  req.on('close', () => {
    clientClosed = true;
    abortController.abort();
  });

  const connectTimeout = setTimeout(() => {
    if (!res.headersSent) abortController.abort();
  }, 20000);

  let nodeStream: Readable | null = null;

  try {
    let currentUrl = rawUrl;
    let finalRes: globalThis.Response | null = null;
    let finalParsedUrl: URL | null = null;

    for (let hop = 0; hop <= MAX_DOWNLOAD_REDIRECT_HOPS; hop++) {
      const check = await validatePublicHttpUrl(currentUrl);
      if (check.ok === false) {
        res.status(check.privateNetwork ? 403 : 400).json({
          success: false,
          errorCode: check.privateNetwork ? 'SSRF_BLOCKED' : 'INVALID_URL',
          error: check.reason,
        });
        return;
      }

      const upstreamRes = await fetch(check.url.toString(), {
        method: 'GET',
        redirect: 'manual',
        headers: {
          'User-Agent': 'Trove-DownloadProxy/1.0',
          Accept: '*/*',
        },
        signal: abortController.signal,
      });

      if (upstreamRes.status >= 300 && upstreamRes.status < 400) {
        const location = upstreamRes.headers.get('location');
        if (upstreamRes.body) {
          await upstreamRes.body.cancel().catch(() => {});
        }
        if (!location) {
          res.status(502).json({
            success: false,
            errorCode: 'REDIRECT_WITHOUT_LOCATION',
            error: 'Server sumber melakukan redirect tanpa tujuan.',
          });
          return;
        }
        if (hop === MAX_DOWNLOAD_REDIRECT_HOPS) {
          res.status(508).json({
            success: false,
            errorCode: 'TOO_MANY_REDIRECTS',
            error: `Melebihi batas maksimal ${MAX_DOWNLOAD_REDIRECT_HOPS} kali redirect.`,
          });
          return;
        }
        currentUrl = new URL(location, check.url).toString();
        continue;
      }

      finalRes = upstreamRes;
      finalParsedUrl = check.url;
      break;
    }

    clearTimeout(connectTimeout);

    if (!finalRes || !finalParsedUrl) {
      res.status(502).json({
        success: false,
        errorCode: 'DOWNLOAD_UPSTREAM_FAILED',
        error: 'Gagal terhubung ke sumber unduhan.',
      });
      return;
    }

    if (!finalRes.ok || !finalRes.body) {
      if (finalRes.body) await finalRes.body.cancel().catch(() => {});
      res.status(finalRes.status >= 400 && finalRes.status < 600 ? finalRes.status : 502).json({
        success: false,
        errorCode: 'UPSTREAM_HTTP_ERROR',
        error: `Sumber mengembalikan status HTTP ${finalRes.status}. Gunakan Open Source untuk membuka halaman asli.`,
      });
      return;
    }

    const upstreamCt = (finalRes.headers.get('content-type') || '').toLowerCase();
    if (upstreamCt.includes('text/html') || upstreamCt.includes('application/xhtml+xml')) {
      await finalRes.body.cancel().catch(() => {});
      res.status(422).json({
        success: false,
        errorCode: 'ACCESS_RESTRICTED_HTML',
        error:
          'Link mengembalikan halaman web, CAPTCHA, atau halaman hosting—bukan file direct download. Buka sumber asli secara manual.',
      });
      return;
    }

    const rawLength = finalRes.headers.get('content-length');
    const parsedLength = rawLength ? Number(rawLength) : NaN;
    if (Number.isFinite(parsedLength) && parsedLength > MAX_DIRECT_DOWNLOAD_BYTES) {
      await finalRes.body.cancel().catch(() => {});
      res.status(413).json({
        success: false,
        errorCode: 'FILE_TOO_LARGE',
        error: 'Ukuran file melebihi batas maksimal 200 MB untuk streaming aman di Trove.',
      });
      return;
    }

    const safeFileName = extractFilenameFromHeadersAndUrl(
      finalRes.headers.get('content-disposition'),
      finalParsedUrl,
      filenameHint
    );
    const safeContentType =
      upstreamCt && /^[\w.+-]+\/[\w.+-]+/.test(upstreamCt.split(';')[0].trim())
        ? upstreamCt.split(';')[0].trim()
        : 'application/octet-stream';

    res.status(200);
    res.setHeader('Content-Type', safeContentType);
    res.setHeader('Content-Disposition', `attachment; filename="${safeFileName}"`);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'no-store');
    if (Number.isFinite(parsedLength) && parsedLength > 0) {
      res.setHeader('Content-Length', String(Math.trunc(parsedLength)));
    }

    let streamedBytes = 0;
    nodeStream = Readable.fromWeb(finalRes.body as unknown as NodeReadableStream);

    nodeStream.on('data', (chunk: Buffer) => {
      streamedBytes += chunk.byteLength;
      if (streamedBytes > MAX_DIRECT_DOWNLOAD_BYTES) {
        abortController.abort();
        nodeStream?.destroy(new Error('FILE_SIZE_LIMIT_EXCEEDED'));
      }
    });

    nodeStream.on('error', () => {
      if (!res.headersSent) {
        res.status(502).json({
          success: false,
          errorCode: 'STREAM_FAILED',
          error: 'Streaming file terputus sebelum selesai.',
        });
      } else {
        res.destroy();
      }
    });

    nodeStream.on('end', () => {
      if (!res.writableEnded) res.end();
    });

    nodeStream.pipe(res);
  } catch (err: unknown) {
    clearTimeout(connectTimeout);
    nodeStream?.destroy();
    if (clientClosed || res.headersSent) {
      if (!res.writableEnded) res.destroy();
      return;
    }
    if (err instanceof Error && err.name === 'AbortError') {
      res.status(504).json({
        success: false,
        errorCode: 'DOWNLOAD_TIMEOUT',
        error: 'Koneksi ke server file melewati batas waktu.',
      });
      return;
    }
    res.status(502).json({
      success: false,
      errorCode: 'DOWNLOAD_PROXY_ERROR',
      error: 'Gagal mengalirkan file dari sumber eksternal.',
    });
  }
});

// ============================================================================
// MLBB Coach API Routes (Separate backend module inside Trove)
// ============================================================================

app.get('/api/mlbb-coach/heroes', async (req: Request, res: Response) => {
  try {
    const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
    const role = typeof req.query.role === 'string' ? req.query.role.trim().toLowerCase() : '';
    const [{ heroes, fetchedAt, isStale }, patch] = await Promise.all([
      getAllHeroes(),
      getPatchInfo(),
    ]);

    let filtered = heroes;
    if (q) {
      filtered = filtered.filter(
        (h) =>
          h.name.toLowerCase().includes(q) ||
          h.slug.toLowerCase().includes(q) ||
          h.roles.some((r) => r.toLowerCase().includes(q)) ||
          h.lanes.some((l) => l.toLowerCase().includes(q))
      );
    }
    if (role && role !== 'all') {
      filtered = filtered.filter((h) => h.roles.some((r) => r.toLowerCase() === role));
    }

    res.status(200).json({
      success: true,
      count: filtered.length,
      heroes: filtered,
      metadata: {
        source: 'MLBBDex API',
        attribution: getMlbbCoachAttribution().primary,
        fetchedAt,
        lastUpdated: patch.lastUpdated,
        gameVersion: patch.version,
        isStale,
      },
    });
  } catch (err: unknown) {
    res.status(502).json({
      success: false,
      errorCode: 'MLBB_COACH_HEROES_ERROR',
      error: err instanceof Error ? err.message : 'Gagal memuat daftar hero MLBB Coach.',
    });
  }
});

app.get('/api/mlbb-coach/heroes/:hero', async (req: Request, res: Response) => {
  try {
    const heroParam = String(req.params.hero || '').trim();
    if (!heroParam || heroParam.length > 64) {
      res.status(400).json({ success: false, errorCode: 'INVALID_HERO', error: 'Parameter hero tidak valid.' });
      return;
    }
    const [detail, patch] = await Promise.all([getHeroDetail(heroParam), getPatchInfo()]);
    res.status(200).json({
      success: true,
      hero: detail,
      metadata: {
        source: detail.source,
        attribution: detail.attribution,
        fetchedAt: detail.fetchedAt,
        lastUpdated: patch.lastUpdated,
        gameVersion: patch.version,
        isStale: detail.isStale,
      },
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Gagal memuat detail hero.';
    res.status(msg.includes('tidak ditemukan') ? 404 : 502).json({
      success: false,
      errorCode: 'MLBB_COACH_HERO_DETAIL_ERROR',
      error: msg,
    });
  }
});

app.get('/api/mlbb-coach/heroes/:hero/builds', async (req: Request, res: Response) => {
  try {
    const heroParam = String(req.params.hero || '').trim();
    if (!heroParam || heroParam.length > 64) {
      res.status(400).json({ success: false, errorCode: 'INVALID_HERO', error: 'Parameter hero tidak valid.' });
      return;
    }
    const laneFilter = typeof req.query.lane === 'string' ? req.query.lane.trim().toLowerCase() : '';
    const rankFilter = typeof req.query.rank === 'string' ? normalizeRank(req.query.rank) : null;

    const [{ slug, builds, fetchedAt, isStale }, patch] = await Promise.all([
      getHeroBuilds(heroParam),
      getPatchInfo(),
    ]);

    let filtered = builds;
    if (laneFilter) filtered = filtered.filter((b) => b.lane.toLowerCase() === laneFilter);
    if (rankFilter) filtered = filtered.filter((b) => b.rank === rankFilter);

    res.status(200).json({
      success: true,
      heroSlug: slug,
      count: filtered.length,
      builds: filtered,
      metadata: {
        source: 'MLBBDex Usage Data',
        attribution: getMlbbCoachAttribution().primary,
        fetchedAt,
        lastUpdated: patch.lastUpdated,
        gameVersion: patch.version,
        rank: rankFilter || 'all',
        lane: laneFilter || 'all',
        isStale,
      },
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Gagal memuat data build hero.';
    res.status(msg.includes('tidak ditemukan') ? 404 : 502).json({
      success: false,
      errorCode: 'MLBB_COACH_BUILDS_ERROR',
      error: msg,
    });
  }
});

app.get('/api/mlbb-coach/heroes/:hero/counters', async (req: Request, res: Response) => {
  try {
    const heroParam = String(req.params.hero || '').trim();
    if (!heroParam || heroParam.length > 64) {
      res.status(400).json({ success: false, errorCode: 'INVALID_HERO', error: 'Parameter hero tidak valid.' });
      return;
    }
    const rank = typeof req.query.rank === 'string' ? normalizeRank(req.query.rank) : 'all';
    const [counters, patch] = await Promise.all([getHeroCounters(heroParam, rank), getPatchInfo()]);

    res.status(200).json({
      success: true,
      counters,
      metadata: {
        source: counters.source,
        attribution: getMlbbCoachAttribution().primary,
        fetchedAt: counters.fetchedAt,
        lastUpdated: patch.lastUpdated,
        gameVersion: patch.version,
        rank,
        isStale: counters.isStale,
      },
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Gagal memuat data counter hero.';
    res.status(msg.includes('tidak ditemukan') ? 404 : 502).json({
      success: false,
      errorCode: 'MLBB_COACH_COUNTERS_ERROR',
      error: msg,
    });
  }
});

app.get('/api/mlbb-coach/items', async (_req: Request, res: Response) => {
  try {
    const [{ items, fetchedAt, isStale }, patch] = await Promise.all([getAllItems(), getPatchInfo()]);
    res.status(200).json({
      success: true,
      count: items.length,
      items,
      metadata: {
        source: 'MLBBDex /items',
        attribution: getMlbbCoachAttribution().primary,
        fetchedAt,
        lastUpdated: patch.lastUpdated,
        gameVersion: patch.version,
        isStale,
      },
    });
  } catch (err: unknown) {
    res.status(502).json({
      success: false,
      errorCode: 'MLBB_COACH_ITEMS_ERROR',
      error: err instanceof Error ? err.message : 'Gagal memuat katalog item.',
    });
  }
});

app.get('/api/mlbb-coach/emblems', async (_req: Request, res: Response) => {
  try {
    const [{ emblems, fetchedAt, isStale }, patch] = await Promise.all([getAllEmblems(), getPatchInfo()]);
    res.status(200).json({
      success: true,
      count: emblems.length,
      emblems,
      metadata: {
        source: 'MLBBDex /emblems',
        attribution: getMlbbCoachAttribution().primary,
        fetchedAt,
        lastUpdated: patch.lastUpdated,
        gameVersion: patch.version,
        isStale,
      },
    });
  } catch (err: unknown) {
    res.status(502).json({
      success: false,
      errorCode: 'MLBB_COACH_EMBLEMS_ERROR',
      error: err instanceof Error ? err.message : 'Gagal memuat katalog emblem.',
    });
  }
});

app.get('/api/mlbb-coach/spells', async (_req: Request, res: Response) => {
  try {
    const [{ spells, fetchedAt, isStale }, patch] = await Promise.all([getAllSpells(), getPatchInfo()]);
    res.status(200).json({
      success: true,
      count: spells.length,
      spells,
      metadata: {
        source: 'MLBBDex /spells',
        attribution: getMlbbCoachAttribution().primary,
        fetchedAt,
        lastUpdated: patch.lastUpdated,
        gameVersion: patch.version,
        isStale,
      },
    });
  } catch (err: unknown) {
    res.status(502).json({
      success: false,
      errorCode: 'MLBB_COACH_SPELLS_ERROR',
      error: err instanceof Error ? err.message : 'Gagal memuat katalog battle spell.',
    });
  }
});

app.get('/api/mlbb-coach/patch', async (req: Request, res: Response) => {
  try {
    const forceRefresh = req.query.refresh === '1' || req.query.refresh === 'true';
    const [patch, rone] = await Promise.all([
      getPatchInfo(forceRefresh),
      getRoneRankComparison(forceRefresh),
      ...(forceRefresh ? [getAllHeroes(true), getAllItems(true)] : []),
    ]);
    res.status(200).json({
      success: true,
      patch,
      sources: {
        mlbbdex: {
          name: 'MLBBDex API (Mobile Legends Wiki)',
          status: patch.isStale ? 'stale_cache' : 'ok',
          lastSyncedAt: patch.lastUpdated,
          attribution: 'CC BY-SA',
        },
        rone: rone.status,
      },
      attribution: getMlbbCoachAttribution(),
    });
  } catch (err: unknown) {
    res.status(502).json({
      success: false,
      errorCode: 'MLBB_COACH_PATCH_ERROR',
      error: err instanceof Error ? err.message : 'Gagal memuat status patch terbaru.',
    });
  }
});

app.post('/api/mlbb-coach/recommend', express.json({ limit: '64kb' }), async (req: Request, res: Response) => {
  try {
    const body = req.body && typeof req.body === 'object' && !Array.isArray(req.body)
      ? (req.body as Record<string, unknown>)
      : null;

    if (!body || typeof body.hero !== 'string' || !body.hero.trim() || body.hero.trim().length > 64) {
      res.status(400).json({
        success: false,
        errorCode: 'INVALID_HERO_INPUT',
        error: 'Field "hero" wajib diisi (nama atau slug hero yang valid).',
      });
      return;
    }

    const lane = typeof body.lane === 'string' ? body.lane.trim().slice(0, 32) : undefined;
    const rank = typeof body.rank === 'string' ? body.rank.trim().slice(0, 24) : undefined;
    const preferredPlaystyle =
      typeof body.preferredPlaystyle === 'string' ? body.preferredPlaystyle.trim().slice(0, 32) : undefined;
    const enemyHeroes = Array.isArray(body.enemyHeroes)
      ? body.enemyHeroes.filter((x): x is string => typeof x === 'string' && x.trim().length > 0).slice(0, 5)
      : [];
    const enemyCharacteristics = Array.isArray(body.enemyCharacteristics)
      ? body.enemyCharacteristics.filter((x): x is string => typeof x === 'string' && x.trim().length > 0).slice(0, 12)
      : [];

    const recommendation = await buildCoachRecommendation({
      hero: body.hero.trim(),
      lane,
      rank,
      enemyHeroes,
      enemyCharacteristics,
      preferredPlaystyle,
    });

    res.status(200).json(recommendation);
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Gagal menyusun analisis rekomendasi build.';
    res.status(msg.includes('tidak ditemukan') ? 404 : 502).json({
      success: false,
      errorCode: 'MLBB_COACH_RECOMMEND_ERROR',
      error: msg,
    });
  }
});

app.post('/api/mlbb-coach/item-counter', express.json({ limit: '64kb' }), async (req: Request, res: Response) => {
  try {
    const body =
      req.body && typeof req.body === 'object' && !Array.isArray(req.body)
        ? (req.body as Record<string, unknown>)
        : null;

    if (!body || typeof body.hero !== 'string' || !body.hero.trim() || body.hero.trim().length > 64) {
      res.status(400).json({
        success: false,
        errorCode: 'INVALID_HERO_INPUT',
        error: 'Pilih hero Anda terlebih dahulu sebelum melakukan analisis counter.',
      });
      return;
    }

    const mode = body.mode === 'specific_item' ? 'specific_item' : 'full_build';
    const enemyHeroes = Array.isArray(body.enemyHeroes)
      ? body.enemyHeroes.filter((x): x is string => typeof x === 'string' && x.trim().length > 0).slice(0, 5)
      : [];
    const enemyItems = Array.isArray(body.enemyItems)
      ? body.enemyItems.filter((x): x is string => typeof x === 'string' && x.trim().length > 0).slice(0, 6)
      : [];

    if (mode === 'specific_item' && enemyItems.length === 0) {
      res.status(400).json({
        success: false,
        errorCode: 'MISSING_ENEMY_ITEM',
        error: 'Pilih 1 item musuh yang ingin di-counter pada mode Specific Item Counter.',
      });
      return;
    }

    if (mode === 'full_build' && enemyHeroes.length === 0 && enemyItems.length === 0) {
      res.status(400).json({
        success: false,
        errorCode: 'MISSING_ENEMY_INPUT',
        error: 'Pilih minimal 1 hero lawan atau 1 item musuh untuk melakukan analisis Full Build.',
      });
      return;
    }

    const analysis = await analyzeItemCounter({
      hero: body.hero.trim(),
      mode,
      enemyHeroes,
      enemyItems,
    });

    res.status(200).json(analysis);
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Gagal menyusun analisis item counter.';
    const isClientErr =
      msg.includes('tidak ditemukan') ||
      msg.includes('Pilih ') ||
      msg.includes('wajib');
    res.status(msg.includes('tidak ditemukan') ? 404 : isClientErr ? 400 : 502).json({
      success: false,
      errorCode: 'MLBB_ITEM_COUNTER_ERROR',
      error: msg,
    });
  }
});

app.options('/api/lyrics/translate', (_req: Request, res: Response) => {
  setYtPlayCorsHeaders(res);
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.status(204).end();
});

app.post('/api/lyrics/translate', express.json({ limit: '128kb' }), async (req: Request, res: Response) => {
  setYtPlayCorsHeaders(res);
  try {
    const body =
      req.body && typeof req.body === 'object' && !Array.isArray(req.body)
        ? (req.body as Record<string, unknown>)
        : null;

    if (!body || !Array.isArray(body.lines) || body.lines.length === 0) {
      res.status(400).json({
        success: false,
        errorCode: 'INVALID_LYRICS_LINES',
        error: 'Daftar baris lirik wajib diisi untuk diterjemahkan.',
      });
      return;
    }

    const lines = body.lines.filter((x): x is string => typeof x === 'string').slice(0, 260);
    if (lines.length === 0) {
      res.status(400).json({
        success: false,
        errorCode: 'EMPTY_LYRICS_LINES',
        error: 'Tidak ada baris lirik valid untuk diterjemahkan.',
      });
      return;
    }

    const result = await translateLyricLines({
      title: typeof body.title === 'string' ? body.title : '',
      artist: typeof body.artist === 'string' ? body.artist : '',
      lines,
      targetLang: typeof body.targetLang === 'string' ? body.targetLang : 'id',
    });

    res.status(200).json({
      success: true,
      ...result,
    });
  } catch (err: unknown) {
    res.status(502).json({
      success: false,
      errorCode: 'LYRICS_TRANSLATE_ERROR',
      error: err instanceof Error ? err.message : 'Gagal menerjemahkan lirik lagu.',
    });
  }
});

app.options('/api/lyrics/meaning', (_req: Request, res: Response) => {
  setYtPlayCorsHeaders(res);
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.status(204).end();
});

app.post('/api/lyrics/meaning', express.json({ limit: '128kb' }), async (req: Request, res: Response) => {
  setYtPlayCorsHeaders(res);
  try {
    const body =
      req.body && typeof req.body === 'object' && !Array.isArray(req.body)
        ? (req.body as Record<string, unknown>)
        : null;

    const title = body && typeof body.title === 'string' ? body.title.trim() : '';
    const artist = body && typeof body.artist === 'string' ? body.artist.trim() : '';
    if (!title) {
      res.status(400).json({
        success: false,
        errorCode: 'INVALID_SONG_TITLE',
        error: 'Judul lagu wajib diisi untuk menganalisis makna lagu.',
      });
      return;
    }

    const meaning = await generateSongMeaning({
      title,
      artist,
      album: body && typeof body.album === 'string' ? body.album : '',
      lyricsText: body && typeof body.lyricsText === 'string' ? body.lyricsText : '',
      targetLang: body && typeof body.targetLang === 'string' ? body.targetLang : 'id',
    });

    res.status(200).json({
      success: true,
      meaning,
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Analisis makna lagu belum tersedia.';
    res.status(503).json({
      success: false,
      errorCode: 'SONG_MEANING_UNAVAILABLE',
      error: msg,
    });
  }
});

const MEDIA_PROXY_TIMEOUT_MS = 15_000;
const MEDIA_PROXY_MAX_REDIRECTS = 5;

function extractHeaderNames(headersInit: RequestInit['headers']): string[] {
  if (!headersInit) return [];
  if (headersInit instanceof Headers) {
    return Array.from(headersInit.keys());
  }
  if (Array.isArray(headersInit)) {
    return headersInit.map(([k]) => k);
  }
  return Object.keys(headersInit);
}

async function ssrfSafeStreamFetch(
  input: string | URL | globalThis.Request,
  init?: RequestInit
): Promise<globalThis.Response> {
  let currentUrl = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
  const method = init?.method || 'GET';

  for (let hop = 0; hop <= MEDIA_PROXY_MAX_REDIRECTS; hop++) {
    const check = await validatePublicHttpUrl(currentUrl);
    if (!check.ok) {
      throw new Error(check.reason || 'Alamat URL tujuan diblokir oleh kebijakan keamanan.');
    }

    const safeLogTarget = `${check.url.origin}${check.url.pathname}`;
    console.info(`[media-proxy] fetch ${method} ${safeLogTarget} (hop=${hop})`);

    const res = await fetch(check.url.toString(), {
      ...init,
      method,
      redirect: 'manual',
      signal: AbortSignal.timeout(MEDIA_PROXY_TIMEOUT_MS),
    });

    const contentType = res.headers.get('content-type') || '';
    console.info(
      `[media-proxy] upstream status=${res.status} content-type="${contentType}" url=${safeLogTarget}`
    );

    if (res.status === 403) {
      console.warn(
        `[media-proxy] upstream 403 Forbidden for ${safeLogTarget}; sent header names:`,
        extractHeaderNames(init?.headers)
      );
    }

    if (res.status >= 300 && res.status < 400) {
      const location = res.headers.get('location');
      if (!location) {
        return res;
      }
      currentUrl = new URL(location, check.url).toString();
      continue;
    }

    const looksLikeManifest =
      method === 'GET' &&
      (check.url.pathname.toLowerCase().endsWith('.m3u8') ||
        /mpegurl/i.test(contentType));
    if (looksLikeManifest) {
      try {
        const manifestText = await res.clone().text();
        console.info(
          `[media-proxy] manifest check url=${safeLogTarget} hasExtM3u=${manifestText.includes('#EXTM3U')} bytes=${manifestText.length}`
        );
      } catch {
        // ignore clone diagnostic read error
      }
    }

    return res;
  }

  throw new Error('Terlalu banyak pengalihan (redirect) pada server stream.');
}

const mediaProxyHandler = createStreamProxyHandler({
  pathPrefix: '/api/media-proxy',
  allowedHeaderPrefixes: ['referer', 'origin', 'user-agent', 'cookie', 'x-'],
  fetchImpl: ssrfSafeStreamFetch,
});

function buildWebHeadersFromExpress(req: Request): Headers {
  const headers = new Headers();
  for (const [key, value] of Object.entries(req.headers)) {
    if (typeof value === 'string') {
      headers.set(key, value);
    } else if (Array.isArray(value) && value.length > 0) {
      headers.set(key, value.join(', '));
    }
  }
  return headers;
}

const STRIPPED_PROXY_RESPONSE_HEADERS = new Set([
  'content-encoding',
  'content-length',
  'x-frame-options',
  'content-security-policy',
  'transfer-encoding',
  'connection',
]);

async function sendWebResponseToExpress(
  webRes: globalThis.Response,
  res: Response,
  isHead: boolean
): Promise<void> {
  webRes.headers.forEach((value, key) => {
    if (STRIPPED_PROXY_RESPONSE_HEADERS.has(key.toLowerCase())) return;
    res.setHeader(key, value);
  });
  res.status(webRes.status);

  if (isHead || !webRes.body) {
    res.end();
    return;
  }

  try {
    const nodeStream = Readable.fromWeb(webRes.body as unknown as NodeReadableStream);
    nodeStream.on('error', () => {
      if (!res.headersSent) {
        res.status(502).end();
      } else {
        res.end();
      }
    });
    nodeStream.pipe(res);
  } catch {
    const buf = Buffer.from(await webRes.arrayBuffer());
    res.send(buf);
  }
}

function normalizeMediaProxyRequestUrl(req: Request): string {
  const urlObj = new URL(`http://localhost${req.originalUrl}`);
  const referer = typeof req.query.referer === 'string' ? req.query.referer.trim() : '';
  const cookie = typeof req.query.cookie === 'string' ? req.query.cookie.trim() : '';
  const userAgent = typeof req.query.ua === 'string' ? req.query.ua.trim() : '';
  if (referer || cookie || userAgent) {
    const existing = decodeProxyHeaders(urlObj.searchParams.get('h'), [
      'referer',
      'origin',
      'user-agent',
      'cookie',
      'x-',
    ]);
    if (referer && !existing.Referer && !existing.referer) existing.Referer = referer;
    if (cookie && !existing.Cookie && !existing.cookie) existing.Cookie = cookie;
    if (userAgent && !existing['User-Agent'] && !existing['user-agent']) {
      existing['User-Agent'] = userAgent;
    }
    urlObj.searchParams.set('h', encodeProxyHeaders(existing));
  }
  return urlObj.toString();
}

app.options('/api/media-proxy', async (_req: Request, res: Response) => {
  const webRes = mediaProxyHandler.OPTIONS();
  await sendWebResponseToExpress(webRes, res, true);
});

app.head('/api/media-proxy', async (req: Request, res: Response) => {
  const rawUrl = typeof req.query.url === 'string' ? req.query.url.trim() : '';
  if (!rawUrl || rawUrl.length > 4096) {
    res.status(400).end();
    return;
  }
  const check = await validatePublicHttpUrl(rawUrl);
  if (!check.ok) {
    res.status(check.privateNetwork ? 403 : 400).end();
    return;
  }
  const webReq = new globalThis.Request(normalizeMediaProxyRequestUrl(req), {
    method: 'HEAD',
    headers: buildWebHeadersFromExpress(req),
  });
  const webRes = await mediaProxyHandler.HEAD(webReq);
  await sendWebResponseToExpress(webRes, res, true);
});

app.get('/api/media-proxy', async (req: Request, res: Response) => {
  const rawUrl = typeof req.query.url === 'string' ? req.query.url.trim() : '';
  if (!rawUrl || rawUrl.length > 4096) {
    res.status(400).json({
      success: false,
      errorCode: 'INVALID_STREAM_URL',
      error: 'Parameter "url" stream wajib diisi.',
    });
    return;
  }
  const check = await validatePublicHttpUrl(rawUrl);
  if (!check.ok) {
    res.status(check.privateNetwork ? 403 : 400).json({
      success: false,
      errorCode: check.privateNetwork ? 'BLOCKED_PRIVATE_NETWORK' : 'INVALID_STREAM_URL',
      error: check.reason,
    });
    return;
  }

  const webReq = new globalThis.Request(normalizeMediaProxyRequestUrl(req), {
    method: 'GET',
    headers: buildWebHeadersFromExpress(req),
  });
  const webRes = await mediaProxyHandler.GET(webReq);
  await sendWebResponseToExpress(webRes, res, false);
});

app.get('/api/anime-v2/home', async (_req: Request, res: Response) => {
  try {
    const data = await getAnimeV2Home();
    res.setHeader('Cache-Control', 'public, max-age=120');
    res.status(200).json({ success: true, ...data });
  } catch (err: unknown) {
    res.status(502).json({
      success: false,
      errorCode: 'ANIME_V2_HOME_ERROR',
      error: err instanceof Error ? err.message : 'Gagal memuat katalog anime dari AniList.',
    });
  }
});

app.get('/api/anime-v2/search', async (req: Request, res: Response) => {
  const q = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 120) : '';
  const pageRaw = Number(req.query.page);
  const page = Number.isInteger(pageRaw) && pageRaw >= 1 ? Math.min(pageRaw, 50) : 1;

  if (!q) {
    res.status(400).json({
      success: false,
      errorCode: 'INVALID_QUERY',
      error: 'Kata kunci pencarian "q" wajib diisi.',
    });
    return;
  }

  try {
    const data = await searchAnimeV2(q, page);
    res.setHeader('Cache-Control', 'public, max-age=120');
    res.status(200).json({ success: true, query: q, page, ...data });
  } catch (err: unknown) {
    res.status(502).json({
      success: false,
      errorCode: 'ANIME_V2_SEARCH_ERROR',
      error: err instanceof Error ? err.message : 'Gagal mencari anime dari AniList.',
    });
  }
});

app.get('/api/anime-v2/detail/:id', async (req: Request, res: Response) => {
  const anilistId = Number(req.params.id);
  if (!Number.isInteger(anilistId) || anilistId <= 0) {
    res.status(400).json({
      success: false,
      errorCode: 'INVALID_ANILIST_ID',
      error: 'ID AniList anime tidak valid.',
    });
    return;
  }

  try {
    const detail = await getAnimeV2Detail(anilistId);
    if (!detail) {
      res.status(404).json({
        success: false,
        errorCode: 'ANIME_NOT_FOUND',
        error: 'Detail anime tidak ditemukan di AniList.',
      });
      return;
    }
    res.setHeader('Cache-Control', 'public, max-age=300');
    res.status(200).json({ success: true, detail });
  } catch (err: unknown) {
    res.status(502).json({
      success: false,
      errorCode: 'ANIME_V2_DETAIL_ERROR',
      error: err instanceof Error ? err.message : 'Gagal memuat detail anime.',
    });
  }
});

app.get('/api/anime-v2/extract', async (req: Request, res: Response) => {
  res.setHeader('Cache-Control', 'no-store, max-age=0');

  const anilistId = Number(req.query.anilistId);
  const episode = Number(req.query.episode);
  const audioType = req.query.type === 'dub' ? 'dub' : 'sub';

  if (!Number.isInteger(anilistId) || anilistId <= 0) {
    res.status(400).json({
      success: false,
      errorCode: 'INVALID_ANILIST_ID',
      error: 'Parameter "anilistId" harus berupa angka positif.',
    });
    return;
  }

  if (!Number.isInteger(episode) || episode <= 0 || episode > 5000) {
    res.status(400).json({
      success: false,
      errorCode: 'INVALID_EPISODE',
      error: 'Parameter "episode" harus berupa angka episode yang valid.',
    });
    return;
  }

  try {
    const streams = await AnimeV2Registry.getStreams(anilistId, episode, audioType);
    const primary = streams[0] ?? null;
    res.status(200).json({
      success: true,
      anilistId,
      episode,
      type: audioType,
      providers: AnimeV2Registry.getProviders().map((p) => ({
        id: p.id,
        name: p.name,
        enabled: p.enabled,
      })),
      stream: primary,
      alternatives: streams,
      message: primary ? undefined : 'Sumber stream tidak tersedia untuk episode ini.',
    });
  } catch {
    res.status(200).json({
      success: true,
      anilistId,
      episode,
      type: audioType,
      stream: null,
      alternatives: [],
      message: 'Sumber stream tidak tersedia saat ini.',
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
  startMlbbCoachBackgroundSync();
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
