/**
 * ============================================================================
 * Trove API Module (src/js/api.js)
 * ============================================================================
 * Seluruh helper fetch (`fetchJson`, `fetchBlob`), validasi URL, dan parser
 * respons defensif dipusatkan di file ini.
 *
 * CATATAN CORS (PENTING UNTUK DEPLOY STATIS):
 * - Website ini berjalan 100% di sisi klien (browser) tanpa backend.
 * - Jika endpoint publik tidak mengirim header `Access-Control-Allow-Origin: *`,
 *   browser akan melempar error jaringan (TypeError: Failed to fetch).
 * - JANGAN hardcode proxy pihak ketiga publik di production.
 * - Jika mengalami kendala CORS, deploy proxy milik sendiri (misalnya
 *   Cloudflare Worker atau Vercel Function) lalu isi `CORS_PROXY_PREFIX`
 *   di bawah ini, contoh: "https://proxy-kamu.workers.dev/?target="
 * ============================================================================
 */

const CORS_PROXY_PREFIX = '';
const DEFAULT_TIMEOUT_MS = 25000;
const SETTINGS_STORAGE_PREFIX = 'trove-setting-';

export const SETTING_DEFAULTS = {
  zapi_api_key: '',
  stdapi_base_url: 'http://localhost:8000',
  stdapi_extract_path: '/extract',
  phoneinfoga_base_url: 'http://localhost:5000',
  phoneinfoga_scan_path: '/api/v2/scanners/local/run',
};

/**
 * Membaca pengaturan dari localStorage dengan nilai fallback.
 * @param {string} key
 * @param {string} [defaultValue]
 * @returns {string}
 */
export function getSetting(key, defaultValue = '') {
  const fallback =
    defaultValue !== undefined && defaultValue !== ''
      ? defaultValue
      : SETTING_DEFAULTS[key] ?? '';
  try {
    const raw = localStorage.getItem(`${SETTINGS_STORAGE_PREFIX}${key}`);
    if (raw === null || raw === '') return fallback;
    return raw;
  } catch {
    return fallback;
  }
}

/**
 * Menyimpan pengaturan ke localStorage.
 * @param {string} key
 * @param {string} value
 */
export function setSetting(key, value) {
  try {
    localStorage.setItem(`${SETTINGS_STORAGE_PREFIX}${key}`, String(value ?? '').trim());
  } catch {
    // abaikan jika storage dibatasi
  }
}

/**
 * Mengembalikan seluruh pengaturan ke nilai awal.
 */
export function resetAllSettings() {
  try {
    Object.keys(SETTING_DEFAULTS).forEach((key) => {
      localStorage.removeItem(`${SETTINGS_STORAGE_PREFIX}${key}`);
    });
  } catch {
    // abaikan
  }
}

export class ApiError extends Error {
  /**
   * @param {string} message
   * @param {{ code?: string, status?: number, raw?: unknown }} [options]
   */
  constructor(message, options = {}) {
    super(message);
    this.name = 'ApiError';
    this.code = options.code || 'API_ERROR';
    this.status = options.status || 0;
    this.raw = options.raw ?? null;
  }
}

/**
 * Memastikan string hanya berupa URL http/https yang valid.
 * @param {unknown} value
 * @returns {string | null}
 */
export function sanitizeHttpUrl(value) {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.href;
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Normalisasi input URL user (menambahkan https:// bila belum ada skema).
 * @param {string} input
 * @returns {string}
 */
export function normalizeInputUrl(input) {
  const trimmed = (input || '').trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (/^[a-z0-9.-]+\.[a-z]{2,}(\/|$)/i.test(trimmed)) {
    return `https://${trimmed}`;
  }
  return trimmed;
}

export function isValidHttpUrl(rawUrl) {
  return Boolean(sanitizeHttpUrl(normalizeInputUrl(rawUrl)));
}

export function isValidTikTokUrl(rawUrl) {
  const safe = sanitizeHttpUrl(normalizeInputUrl(rawUrl));
  if (!safe) return false;
  try {
    const host = new URL(safe).hostname.toLowerCase();
    return host === 'tiktok.com' || host.endsWith('.tiktok.com');
  } catch {
    return false;
  }
}

export function isValidInstagramUrl(rawUrl) {
  const safe = sanitizeHttpUrl(normalizeInputUrl(rawUrl));
  if (!safe) return false;
  try {
    const parsed = new URL(safe);
    const host = parsed.hostname.toLowerCase();
    const isIg =
      host === 'instagram.com' ||
      host.endsWith('.instagram.com') ||
      host === 'instagr.am';
    return isIg && parsed.pathname.length > 1;
  } catch {
    return false;
  }
}

export function isValidMediafireUrl(rawUrl) {
  const safe = sanitizeHttpUrl(normalizeInputUrl(rawUrl));
  if (!safe) return false;
  try {
    const host = new URL(safe).hostname.toLowerCase();
    return host === 'mediafire.com' || host.endsWith('.mediafire.com');
  } catch {
    return false;
  }
}

export function isValidNglUrl(rawUrl) {
  const safe = sanitizeHttpUrl(normalizeInputUrl(rawUrl));
  if (!safe) return false;
  try {
    const host = new URL(safe).hostname.toLowerCase();
    return host === 'ngl.link' || host.endsWith('.ngl.link');
  } catch {
    return false;
  }
}

export function isValidWhatsAppChannelUrl(rawUrl) {
  const safe = sanitizeHttpUrl(normalizeInputUrl(rawUrl));
  if (!safe) return false;
  try {
    const parsed = new URL(safe);
    const host = parsed.hostname.toLowerCase();
    const isWa = host === 'whatsapp.com' || host.endsWith('.whatsapp.com');
    return isWa && /^\/channel\/[^/]+/i.test(parsed.pathname);
  } catch {
    return false;
  }
}

export function hasCommonImageExtension(rawUrl) {
  const safe = sanitizeHttpUrl(normalizeInputUrl(rawUrl));
  if (!safe) return false;
  try {
    const pathname = new URL(safe).pathname.toLowerCase();
    return /\.(jpe?g|png|webp|gif|bmp|avif)$/i.test(pathname);
  } catch {
    return false;
  }
}

/**
 * Deteksi platform cepat di input beranda.
 * @param {string} rawUrl
 * @returns {string | null} tool ID
 */
export function detectToolFromUrl(rawUrl) {
  if (isValidTikTokUrl(rawUrl)) return 'tiktok-downloader';
  if (isValidInstagramUrl(rawUrl)) return 'instagram-downloader';
  if (isValidMediafireUrl(rawUrl)) return 'mediafire-downloader';
  if (isValidNglUrl(rawUrl)) return 'ngl-spammer';
  if (isValidWhatsAppChannelUrl(rawUrl)) return 'metadata-whatsapp-channel';
  return null;
}

export function applyCorsProxy(url) {
  if (CORS_PROXY_PREFIX) {
    return `${CORS_PROXY_PREFIX}${encodeURIComponent(url)}`;
  }
  return url;
}

/**
 * Helper utama untuk mengambil respons JSON (GET) dengan timeout, custom headers & penanganan error ramah.
 * @param {string} url
 * @param {number | { timeoutMs?: number, headers?: Record<string, string> }} [timeoutOrOptions]
 * @returns {Promise<any>}
 */
export async function fetchJson(url, timeoutOrOptions = DEFAULT_TIMEOUT_MS) {
  const opts =
    typeof timeoutOrOptions === 'number'
      ? { timeoutMs: timeoutOrOptions, headers: {} }
      : {
          timeoutMs: timeoutOrOptions?.timeoutMs ?? DEFAULT_TIMEOUT_MS,
          headers: timeoutOrOptions?.headers ?? {},
        };

  const targetUrl = applyCorsProxy(url);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), opts.timeoutMs);

  try {
    const response = await fetch(targetUrl, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        ...opts.headers,
      },
      signal: controller.signal,
    });

    const text = await response.text();
    let json = null;
    try {
      json = text ? JSON.parse(text) : null;
    } catch {
      json = { rawText: text };
    }

    if (!response.ok) {
      if (response.status === 401 || response.status === 403) {
        throw new ApiError(
          'API Key tidak valid atau akses ditolak. Periksa Zapi API Key di halaman Pengaturan.',
          {
            code: 'AUTH_ERROR',
            status: response.status,
            raw: json,
          }
        );
      }
      if (response.status === 429) {
        throw new ApiError('API sedang sibuk (rate limit). Coba lagi beberapa saat.', {
          code: 'RATE_LIMIT',
          status: response.status,
          raw: json,
        });
      }
      if (response.status >= 500) {
        throw new ApiError('Server API sedang mengalami gangguan. Coba beberapa saat lagi.', {
          code: 'SERVER_ERROR',
          status: response.status,
          raw: json,
        });
      }
      const serverMsg =
        typeof json?.message === 'string'
          ? json.message
          : typeof json?.error === 'string'
            ? json.error
            : '';
      throw new ApiError(
        serverMsg || 'Gagal mengambil data, periksa kembali input dan coba lagi.',
        {
          code: 'HTTP_ERROR',
          status: response.status,
          raw: json,
        }
      );
    }

    return json;
  } catch (err) {
    if (err instanceof ApiError) throw err;
    if (err && err.name === 'AbortError') {
      throw new ApiError('Waktu permintaan habis. Koneksi atau API sedang lambat, coba lagi.', {
        code: 'TIMEOUT',
      });
    }
    throw new ApiError(
      'Gagal menghubungi server API. Periksa koneksi internet atau kemungkinan pembatasan CORS browser.',
      { code: 'NETWORK_OR_CORS' }
    );
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Helper utama untuk mengirim request POST JSON (misal FastSaver & Surface).
 * @param {string} url
 * @param {Record<string, any>} body
 * @param {Record<string, string>} [headers]
 * @param {number} [timeoutMs]
 * @returns {Promise<any>}
 */
export async function fetchJsonPost(
  url,
  body,
  headers = {},
  timeoutMs = DEFAULT_TIMEOUT_MS
) {
  const targetUrl = applyCorsProxy(url);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(targetUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        ...headers,
      },
      body: JSON.stringify(body ?? {}),
      signal: controller.signal,
    });

    const text = await response.text();
    let json = null;
    try {
      json = text ? JSON.parse(text) : null;
    } catch {
      json = { rawText: text };
    }

    if (!response.ok) {
      if (response.status === 401 || response.status === 403) {
        throw new ApiError(
          'API Key tidak valid atau akses ditolak. Periksa API Key di Pengaturan.',
          { code: 'AUTH_ERROR', status: response.status, raw: json }
        );
      }
      if (response.status === 429) {
        throw new ApiError('API sedang sibuk / batas permintaan tercapai (429). Coba sebentar lagi.', {
          code: 'RATE_LIMIT',
          status: response.status,
          raw: json,
        });
      }
      if (response.status >= 500) {
        throw new ApiError('Server API sedang mengalami gangguan. Coba beberapa saat lagi.', {
          code: 'SERVER_ERROR',
          status: response.status,
          raw: json,
        });
      }
      const serverMsg =
        typeof json?.message === 'string'
          ? json.message
          : typeof json?.error === 'string'
            ? json.error
            : '';
      throw new ApiError(
        serverMsg || `Permintaan gagal (HTTP ${response.status}).`,
        { code: 'HTTP_ERROR', status: response.status, raw: json }
      );
    }

    return json;
  } catch (err) {
    if (err instanceof ApiError) throw err;
    if (err && err.name === 'AbortError') {
      throw new ApiError('Waktu permintaan habis. Koneksi atau API sedang lambat, coba lagi.', {
        code: 'TIMEOUT',
      });
    }
    throw new ApiError(
      'Gagal menghubungi server API. Periksa koneksi internet atau kemungkinan pembatasan CORS browser.',
      { code: 'NETWORK_OR_CORS' }
    );
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Helper utama untuk mengambil respons biner gambar atau video (`response.blob()`).
 * Digunakan oleh Background Remover, Brat Text/Video, dan QR Code Maker.
 * @param {string} url
 * @param {{ timeoutMs?: number, invalidImageMessage?: string, mediaKind?: 'image' | 'video' }} [options]
 * @returns {Promise<{ blob: Blob, contentType: string, size: number, requestUrl: string }>}
 */
export async function fetchBlob(url, options = {}) {
  const timeoutMs = options.timeoutMs ?? 45000;
  const mediaKind = options.mediaKind === 'video' ? 'video' : 'image';
  const invalidMsg =
    options.invalidImageMessage ||
    (mediaKind === 'video'
      ? 'Gagal memproses video. Coba ubah teks atau ulangi beberapa saat.'
      : 'Gagal memproses gambar, pastikan URL valid dan bisa diakses publik.');
  const targetUrl = applyCorsProxy(url);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(targetUrl, {
      method: 'GET',
      signal: controller.signal,
    });

    const contentType = (response.headers.get('content-type') || '').toLowerCase();

    if (!response.ok) {
      let rawErr = null;
      if (contentType.includes('application/json') || contentType.includes('text/')) {
        try {
          const txt = await response.text();
          rawErr = txt ? JSON.parse(txt) : null;
        } catch {
          // abaikan
        }
      }
      throw new ApiError(invalidMsg, {
        code: 'HTTP_ERROR',
        status: response.status,
        raw: rawErr ?? { status: response.status, contentType },
      });
    }

    let blob = await response.blob();

    const isTextOrJson =
      blob.type.includes('json') ||
      blob.type.includes('text') ||
      contentType.includes('json') ||
      contentType.includes('text/html');

    const isValidMedia =
      mediaKind === 'video'
        ? !isTextOrJson &&
          (blob.type.startsWith('video/') ||
            contentType.startsWith('video/') ||
            ((blob.type === '' || blob.type.includes('octet-stream') || contentType.includes('octet-stream')) &&
              blob.size > 512))
        : blob.type.startsWith('image/') || contentType.startsWith('image/');

    if (!isValidMedia || blob.size === 0) {
      let debugPayload = {
        contentType: contentType || blob.type || 'unknown',
        size: blob.size,
      };
      if (
        (blob.type.includes('json') || blob.type.includes('text')) &&
        blob.size < 100000
      ) {
        try {
          const textBody = await blob.text();
          try {
            debugPayload = JSON.parse(textBody);
          } catch {
            debugPayload = { rawText: textBody };
          }
        } catch {
          // abaikan
        }
      }
      throw new ApiError(invalidMsg, {
        code: mediaKind === 'video' ? 'INVALID_BINARY_VIDEO' : 'INVALID_BINARY_IMAGE',
        raw: debugPayload,
      });
    }

    let resolvedType = blob.type || contentType;
    if (mediaKind === 'video' && (!resolvedType || !resolvedType.startsWith('video/'))) {
      resolvedType = 'video/mp4';
      blob = new Blob([blob], { type: 'video/mp4' });
    } else if (!resolvedType) {
      resolvedType = 'image/png';
    }

    return {
      blob,
      contentType: resolvedType,
      size: blob.size,
      requestUrl: url,
    };
  } catch (err) {
    if (err instanceof ApiError) throw err;
    if (err && err.name === 'AbortError') {
      throw new ApiError(
        mediaKind === 'video'
          ? 'Waktu pembuatan video habis. Coba lagi dengan teks yang lebih singkat.'
          : 'Waktu pemrosesan gambar habis. Coba lagi dengan gambar/teks lain.',
        { code: 'TIMEOUT' }
      );
    }
    throw new ApiError(
      mediaKind === 'video'
        ? 'Gagal menghubungi server pembuat video. Periksa koneksi atau pembatasan CORS.'
        : 'Gagal menghubungi server pemroses gambar. Periksa koneksi atau pembatasan CORS.',
      { code: 'NETWORK_OR_CORS' }
    );
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Helper untuk mengambil halaman HTML atau feed XML (scraping sisi klien).
 * @param {string} url
 * @param {{ timeoutMs?: number, customProxyPrefix?: string }} [options]
 * @returns {Promise<{ html: string, status: number, contentType: string, requestUrl: string }>}
 */
export async function fetchHtml(url, options = {}) {
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const customPrefix = (options.customProxyPrefix || '').trim();
  const targetUrl = customPrefix
    ? `${customPrefix}${encodeURIComponent(url)}`
    : applyCorsProxy(url);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(targetUrl, {
      method: 'GET',
      headers: {
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      },
      signal: controller.signal,
    });

    const contentType = (response.headers.get('content-type') || '').toLowerCase();
    const html = await response.text();

    if (!response.ok) {
      if (response.status === 429) {
        throw new ApiError('Terlalu banyak permintaan (429). Coba lagi beberapa saat.', {
          code: 'RATE_LIMIT',
          status: response.status,
          raw: { status: response.status, preview: html.slice(0, 500) },
        });
      }
      throw new ApiError(`Gagal memuat halaman (HTTP ${response.status}).`, {
        code: 'HTTP_ERROR',
        status: response.status,
        raw: { status: response.status, contentType, preview: html.slice(0, 500) },
      });
    }

    return {
      html,
      status: response.status,
      contentType,
      requestUrl: url,
    };
  } catch (err) {
    if (err instanceof ApiError) throw err;
    if (err && err.name === 'AbortError') {
      throw new ApiError('Waktu permintaan habis saat memuat halaman.', {
        code: 'TIMEOUT',
      });
    }
    throw new ApiError(
      'Permintaan diblokir oleh kebijakan CORS browser atau koneksi gagal.',
      { code: 'NETWORK_OR_CORS' }
    );
  } finally {
    clearTimeout(timer);
  }
}

/* ==========================================================================
   Parser Defensif untuk Berbagai Tipe Tool JSON
   ========================================================================== */

function unwrapPayload(raw) {
  let current = raw;
  for (let i = 0; i < 3; i++) {
    if (!current || typeof current !== 'object' || Array.isArray(current)) break;
    const candidate =
      current.data ??
      current.result ??
      current.results ??
      current.response ??
      current.payload;
    if (candidate && typeof candidate === 'object') {
      current = candidate;
    } else {
      break;
    }
  }
  return current;
}

function isWebPageUrl(url) {
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.toLowerCase();
    const path = parsed.pathname.toLowerCase();
    return (
      (host.endsWith('tiktok.com') && /\/@[^/]+\/video\/\d+/.test(path)) ||
      (host.endsWith('instagram.com') && /^\/(p|reel|reels|tv)\//.test(path))
    );
  } catch {
    return false;
  }
}

function inferMediaType(keyHint, url, explicitType = '') {
  const hint = `${keyHint} ${explicitType}`.toLowerCase();
  const lowerUrl = url.toLowerCase();

  if (
    hint.includes('audio') ||
    hint.includes('music') ||
    hint.includes('mp3') ||
    hint.includes('sound') ||
    /\.mp3(\?|$)|\.m4a(\?|$)|mime_type=audio/.test(lowerUrl)
  ) {
    return 'audio';
  }

  if (
    hint.includes('image') ||
    hint.includes('photo') ||
    hint.includes('slide') ||
    hint.includes('cover') ||
    hint.includes('thumb') ||
    hint.includes('poster') ||
    hint.includes('avatar') ||
    /\.(jpe?g|png|webp|gif)(\?|$)/i.test(lowerUrl)
  ) {
    return 'image';
  }

  if (
    hint.includes('video') ||
    hint.includes('play') ||
    hint.includes('hd') ||
    hint.includes('sd') ||
    hint.includes('nowm') ||
    hint.includes('wm') ||
    /\.mp4(\?|$)|\.mov(\?|$)|mime_type=video/.test(lowerUrl)
  ) {
    return 'video';
  }

  return 'video';
}

function buildMediaLabel(keyHint, type, index, explicitQuality = '') {
  const hint = `${keyHint} ${explicitQuality}`.toLowerCase();
  if (type === 'audio') return 'Audio / Musik (MP3)';
  if (type === 'image') {
    if (hint.includes('cover') || hint.includes('thumb') || hint.includes('poster')) {
      return 'Thumbnail / Sampul';
    }
    return `Gambar #${index}`;
  }
  if (hint.includes('hd')) return 'Video Kualitas HD';
  if (
    hint.includes('nowm') ||
    hint.includes('no_wm') ||
    hint.includes('nowatermark') ||
    hint.includes('no_watermark')
  ) {
    return 'Video Tanpa Watermark';
  }
  if (hint.includes('wmplay') || (hint.includes('watermark') && !hint.includes('no'))) {
    return 'Video (Dengan Watermark)';
  }
  if (hint.includes('sd')) return 'Video Kualitas Standar';
  if (explicitQuality) return `Video (${explicitQuality})`;
  return index === 1 ? 'Video Utama' : `Video Alternatif #${index}`;
}

export function formatCompactCount(val) {
  if (val === null || val === undefined || val === '') return null;
  if (typeof val === 'string') {
    const trimmed = val.trim();
    if (!trimmed) return null;
    const numeric = Number(trimmed.replace(/,/g, ''));
    if (Number.isNaN(numeric)) return trimmed;
    val = numeric;
  }
  if (typeof val !== 'number' || !Number.isFinite(val) || val < 0) return null;
  if (val >= 1_000_000_000) return `${(val / 1_000_000_000).toFixed(1).replace(/\.0$/, '')}B`;
  if (val >= 1_000_000) return `${(val / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  if (val >= 1_000) return `${(val / 1_000).toFixed(1).replace(/\.0$/, '')}K`;
  return String(Math.round(val));
}

function resolveMediaCandidateUrl(rawUrl, platform = '') {
  if (typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  const direct = sanitizeHttpUrl(trimmed);
  if (direct) return direct;

  // Tangani path relatif dari API seperti TikXedd atau Ssave
  if (trimmed.startsWith('/')) {
    const originMap = {
      'tikxedd-downloader': 'https://tikxedd.vercel.app',
      'ssave-downloader': 'https://api.ssave.cc',
    };
    const baseOrigin = originMap[platform];
    if (baseOrigin) {
      return sanitizeHttpUrl(`${baseOrigin}${trimmed}`);
    }
  }
  return null;
}

function pickFirstString(...vals) {
  for (const v of vals) {
    if (typeof v === 'string' && v.trim().length > 0) {
      const t = v.trim();
      if (t !== 'undefined' && t !== 'null') return t;
    }
  }
  return '';
}

function pickFirstCount(...vals) {
  for (const v of vals) {
    if (typeof v === 'number' && Number.isFinite(v) && v >= 0) return v;
    if (typeof v === 'string' && v.trim().length > 0) {
      const t = v.trim();
      if (t !== 'undefined' && t !== 'null') return t;
    }
  }
  return null;
}

/**
 * Memformat angka statistik menggunakan pemisah ribuan lokal Indonesia (mis. 285.880).
 * @param {unknown} val
 * @returns {string}
 */
export function formatStatNumber(val) {
  if (typeof val === 'number' && Number.isFinite(val) && val >= 0) {
    return new Intl.NumberFormat('id-ID').format(Math.round(val));
  }
  if (typeof val === 'string' && val.trim()) {
    const cleaned = Number(val.replace(/[,.\s]/g, ''));
    if (Number.isFinite(cleaned) && cleaned >= 0) {
      return new Intl.NumberFormat('id-ID').format(Math.round(cleaned));
    }
    return val.trim();
  }
  return '0';
}

function extractSlideUrlsFromCandidate(candidate) {
  if (!Array.isArray(candidate)) return [];
  const seen = new Set();
  const out = [];
  for (const item of candidate) {
    let rawUrl = null;
    if (typeof item === 'string') {
      rawUrl = item;
    } else if (item && typeof item === 'object') {
      rawUrl =
        item.url ||
        item.image_url ||
        item.display_image?.url_list?.[0] ||
        item.url_list?.[0] ||
        item.download_url ||
        item.src ||
        item.link;
    }
    const safe = sanitizeHttpUrl(rawUrl);
    if (safe && !seen.has(safe)) {
      seen.add(safe);
      out.push(safe);
    }
  }
  return out;
}

/**
 * Parser terpadu untuk TikTok Downloader:
 * Mendukung Trove API (Vercel) & cadangan By nexa (NexaDev Snaptik),
 * termasuk kualitas HD dan postingan Slide/Carousel foto.
 * @param {unknown} rawJson
 * @param {'trove' | 'nexa'} [source]
 */
export function parseTroveTikTokResponse(rawJson, source = 'trove') {
  if (!rawJson || typeof rawJson !== 'object') {
    return { success: false, data: null, raw: rawJson };
  }
  const root = /** @type {Record<string, any>} */ (rawJson);
  if (root.success === false || root.status === false) {
    return { success: false, data: null, raw: rawJson };
  }

  const payload = unwrapPayload(root) || root;
  const d =
    root.data && typeof root.data === 'object' && !Array.isArray(root.data)
      ? root.data
      : payload && typeof payload === 'object' && !Array.isArray(payload)
        ? payload
        : root;

  const slides = [
    ...extractSlideUrlsFromCandidate(d.images),
    ...extractSlideUrlsFromCandidate(d.slides),
    ...extractSlideUrlsFromCandidate(d.slide),
    ...extractSlideUrlsFromCandidate(d.photos),
    ...extractSlideUrlsFromCandidate(d.image_list),
    ...extractSlideUrlsFromCandidate(d.image_post_info?.images),
    ...extractSlideUrlsFromCandidate(root.images),
    ...extractSlideUrlsFromCandidate(root.slides),
  ].filter((url, idx, arr) => arr.indexOf(url) === idx);

  let videoHd = sanitizeHttpUrl(
    d.video_hd ||
      d.videoHd ||
      d.hdplay ||
      d.hd ||
      d.video_no_watermark_hd ||
      d.download?.hd ||
      d.video?.hd
  );
  let videoNoWatermark = sanitizeHttpUrl(
    d.video_no_watermark ||
      d.videoNoWatermark ||
      d.nowm ||
      d.no_watermark ||
      d.noWatermark ||
      d.play ||
      (typeof d.video === 'string' ? d.video : d.video?.nowm || d.video?.no_watermark) ||
      d.download?.noWatermark ||
      d.download?.nowm
  );
  let videoWatermark = sanitizeHttpUrl(
    d.video_watermark || d.wmplay || d.watermark || d.download?.watermark
  );
  let cover = sanitizeHttpUrl(d.cover || d.origin_cover || d.thumbnail || d.thumb);
  let musicUrl = sanitizeHttpUrl(
    typeof d.music === 'string'
      ? d.music
      : d.music?.url || d.music?.play_url || d.music_info?.play || d.audio || d.mp3
  );

  let title = pickFirstString(d.title, d.caption, d.desc, d.description, root.title);
  const authorObj =
    (d.author && typeof d.author === 'object' ? d.author : null) ||
    (root.author && typeof root.author === 'object' ? root.author : null);
  let author = pickFirstString(
    typeof d.author === 'string' ? d.author : null,
    d.username,
    d.unique_id,
    d.nickname,
    authorObj?.unique_id,
    authorObj?.username,
    authorObj?.nickname,
    typeof root.author === 'string' ? root.author : null
  );

  const statsObj =
    (d.stats && typeof d.stats === 'object' ? d.stats : null) ||
    (d.statistics && typeof d.statistics === 'object' ? d.statistics : null) ||
    {};

  let stats = {
    plays: pickFirstCount(statsObj.plays, statsObj.play_count, d.plays, d.play_count),
    likes: pickFirstCount(statsObj.likes, statsObj.digg_count, d.likes, d.digg_count),
    comments: pickFirstCount(
      statsObj.comments,
      statsObj.comment_count,
      d.comments,
      d.comment_count
    ),
    shares: pickFirstCount(statsObj.shares, statsObj.share_count, d.shares, d.share_count),
  };

  // Fallback menggunakan parser defensif media (terutama untuk By nexa / struktur bersarang)
  if (source === 'nexa' || (!videoNoWatermark && !videoHd && slides.length === 0)) {
    const parsedMedia = parseMediaResponse(rawJson, source === 'nexa' ? 'tiktok-nexa' : 'trove');
    if (!title) title = parsedMedia.title;
    if (!author) author = parsedMedia.username || parsedMedia.author;
    if (!cover) cover = parsedMedia.thumbnail;
    if (stats.plays === null) stats.plays = parsedMedia.stats.playCount;
    if (stats.likes === null) stats.likes = parsedMedia.stats.likeCount;
    if (stats.comments === null) stats.comments = parsedMedia.stats.commentCount;
    if (stats.shares === null) stats.shares = parsedMedia.stats.shareCount;

    for (const item of parsedMedia.mediaItems) {
      const lowerLabel = item.label.toLowerCase();
      if (item.type === 'video') {
        if (lowerLabel.includes('hd') && !videoHd) {
          videoHd = item.url;
        } else if (lowerLabel.includes('watermark') && !lowerLabel.includes('tanpa')) {
          if (!videoWatermark) videoWatermark = item.url;
        } else if (!videoNoWatermark) {
          videoNoWatermark = item.url;
        }
      } else if (item.type === 'audio' && !musicUrl) {
        musicUrl = item.url;
      } else if (
        item.type === 'image' &&
        item.label !== 'Thumbnail / Sampul' &&
        !slides.includes(item.url)
      ) {
        slides.push(item.url);
      }
    }
  }

  if (videoHd && videoHd === videoNoWatermark) {
    // Jika link identik, simpan di keduanya hanya jika memang hanya satu URL, biar opsi tidak duplikat
    videoHd = null;
  }

  if (!videoNoWatermark && !videoHd && !videoWatermark && slides.length === 0 && !cover && !musicUrl) {
    return { success: false, data: null, raw: rawJson };
  }

  return {
    success: true,
    data: {
      title,
      author,
      cover,
      videoNoWatermark,
      videoHd,
      videoWatermark,
      slides,
      musicUrl,
      stats,
    },
    raw: rawJson,
  };
}

/**
 * Parser defensif untuk endpoint gambar acak (mis. Random Anime NexaDev).
 * Memeriksa key umum: url, result, data, image, img, src, link.
 * @param {unknown} rawJson
 */
export function parseRandomImageResponse(rawJson) {
  if (!rawJson) return { imageUrl: null, raw: rawJson };
  if (typeof rawJson === 'string') {
    return { imageUrl: sanitizeHttpUrl(rawJson), raw: rawJson };
  }
  if (typeof rawJson !== 'object') {
    return { imageUrl: null, raw: rawJson };
  }

  const root = /** @type {Record<string, any>} */ (rawJson);
  const payload = unwrapPayload(root) || root;

  const candidates = [
    typeof payload === 'string' ? payload : null,
    payload?.url,
    payload?.image,
    payload?.img,
    payload?.src,
    payload?.link,
    payload?.result,
    root.url,
    root.image,
    typeof root.result === 'string' ? root.result : null,
    typeof root.data === 'string' ? root.data : null,
  ];

  let imageUrl = candidates.map(sanitizeHttpUrl).find(Boolean) || null;

  if (!imageUrl) {
    const queue = [payload, root];
    const seen = new Set();
    while (queue.length > 0 && !imageUrl) {
      const curr = queue.shift();
      if (!curr || typeof curr !== 'object' || seen.has(curr)) continue;
      seen.add(curr);
      for (const [k, v] of Object.entries(curr)) {
        if (k === 'rawText') continue;
        if (typeof v === 'string') {
          const safe = sanitizeHttpUrl(v);
          if (safe) {
            imageUrl = safe;
            break;
          }
        } else if (v && typeof v === 'object') {
          queue.push(v);
        }
      }
    }
  }

  return { imageUrl, raw: rawJson };
}

/**
 * Parser untuk API Random Anime Vercel:
 * { "success": true, "data": { "image_url": "https://...", "source": "nekos.best" } }
 * @param {unknown} rawJson
 */
export function parseRandomAnimeResponse(rawJson) {
  if (!rawJson || typeof rawJson !== 'object') {
    return { success: false, imageUrl: null, source: '', raw: rawJson };
  }
  const root = /** @type {Record<string, any>} */ (rawJson);
  if (root.success === false || root.status === false) {
    return { success: false, imageUrl: null, source: '', raw: rawJson };
  }

  const data =
    root.data && typeof root.data === 'object' && !Array.isArray(root.data) ? root.data : root;

  const imageUrl =
    sanitizeHttpUrl(data.image_url) ||
    sanitizeHttpUrl(data.imageUrl) ||
    sanitizeHttpUrl(root.image_url) ||
    parseRandomImageResponse(rawJson).imageUrl;

  const source = pickFirstString(
    data.source,
    root.source,
    data.provider,
    root.provider
  );

  if (!imageUrl) {
    return { success: false, imageUrl: null, source, raw: rawJson };
  }

  return { success: true, imageUrl, source, raw: rawJson };
}

/**
 * Parser defensif untuk TikTok & Instagram Media (termasuk NexaDev, TikXedd, dan Ssave).
 */
export function parseMediaResponse(rawJson, platform = 'media') {
  if (!rawJson || typeof rawJson !== 'object') {
    return {
      title: '',
      author: '',
      username: '',
      thumbnail: null,
      musicTitle: '',
      stats: { playCount: null, likeCount: null, commentCount: null, shareCount: null },
      mediaItems: [],
      raw: rawJson,
    };
  }

  const root = /** @type {Record<string, any>} */ (rawJson);
  const payload = unwrapPayload(root) || root;

  const title = pickFirstString(
    payload.title,
    payload.caption,
    payload.desc,
    payload.description,
    payload.text,
    payload.video_title,
    root.title,
    root.caption,
    root.desc,
    root.description,
    root.text
  );

  const authorObj =
    (payload.author && typeof payload.author === 'object' ? payload.author : null) ||
    (payload.user && typeof payload.user === 'object' ? payload.user : null) ||
    (root.author && typeof root.author === 'object' ? root.author : null);

  const username = pickFirstString(
    payload.unique_id,
    payload.username,
    payload.author_username,
    payload.owner_username,
    authorObj?.unique_id,
    authorObj?.username,
    authorObj?.uniqueId,
    payload.owner?.username,
    root.unique_id,
    root.username,
    typeof payload.author === 'string' ? payload.author : null,
    typeof root.author === 'string' ? root.author : null
  );

  const author = pickFirstString(
    payload.nickname,
    authorObj?.nickname,
    authorObj?.name,
    typeof payload.author === 'string' ? payload.author : null,
    typeof root.author === 'string' ? root.author : null,
    payload.creator,
    username
  );

  const statsObj =
    payload.stats ||
    payload.statistics ||
    payload.statsV2 ||
    payload.count ||
    root.stats ||
    root.statistics ||
    {};

  const stats = {
    playCount: pickFirstCount(
      payload.play_count,
      payload.playCount,
      payload.views,
      payload.view_count,
      statsObj?.play_count,
      statsObj?.playCount,
      statsObj?.views,
      root.play_count
    ),
    likeCount: pickFirstCount(
      payload.digg_count,
      payload.diggCount,
      payload.like_count,
      payload.likeCount,
      payload.likes,
      statsObj?.digg_count,
      statsObj?.diggCount,
      statsObj?.like_count,
      statsObj?.likes,
      root.digg_count,
      root.like_count
    ),
    commentCount: pickFirstCount(
      payload.comment_count,
      payload.commentCount,
      payload.comments,
      statsObj?.comment_count,
      statsObj?.commentCount,
      statsObj?.comments,
      root.comment_count
    ),
    shareCount: pickFirstCount(
      payload.share_count,
      payload.shareCount,
      payload.shares,
      statsObj?.share_count,
      statsObj?.shareCount,
      statsObj?.shares,
      root.share_count
    ),
  };

  const musicObj =
    (payload.music_info && typeof payload.music_info === 'object' ? payload.music_info : null) ||
    (payload.music && typeof payload.music === 'object' ? payload.music : null) ||
    (root.music_info && typeof root.music_info === 'object' ? root.music_info : null) ||
    (root.music && typeof root.music === 'object' ? root.music : null);

  const musicTitle = pickFirstString(
    musicObj?.title,
    musicObj?.musicName,
    musicObj?.name,
    payload.music_title,
    payload.musicTitle,
    typeof payload.music === 'string' && !/^https?:\/\//i.test(payload.music) ? payload.music : null,
    typeof payload.music_info === 'string' && !/^https?:\/\//i.test(payload.music_info)
      ? payload.music_info
      : null,
    root.music_title
  );

  const thumbnail =
    [
      payload.cover,
      payload.cover_url,
      payload.origin_cover,
      payload.thumbnail,
      payload.thumbnail_url,
      payload.dynamic_cover,
      payload.thumb,
      payload.poster,
      payload.preview,
      payload.display_url,
      root.cover,
      root.cover_url,
      root.origin_cover,
      root.thumbnail,
      root.thumbnail_url,
      root.ssaveResolved?.thumbnailUrl,
    ]
      .map((u) => resolveMediaCandidateUrl(u, platform))
      .find(Boolean) || null;

  /** @type {Map<string, { url: string, type: 'video' | 'audio' | 'image', label: string, priority: number }>} */
  const discovered = new Map();
  let videoCount = 0;
  let imageCount = 0;

  const addCandidate = (
    rawUrl,
    keyHint = '',
    explicitType = '',
    explicitQuality = '',
    priority = 5,
    explicitLabel = ''
  ) => {
    const safeUrl = resolveMediaCandidateUrl(rawUrl, platform);
    if (!safeUrl || isWebPageUrl(safeUrl)) return;
    const lowerHint = keyHint.toLowerCase();
    if (lowerHint.includes('avatar') || lowerHint.includes('profile_pic')) {
      return;
    }

    const type = inferMediaType(keyHint, safeUrl, explicitType);
    if (discovered.has(safeUrl)) {
      const existing = discovered.get(safeUrl);
      if (existing && priority < existing.priority) existing.priority = priority;
      return;
    }

    if (type === 'video') videoCount += 1;
    if (type === 'image') imageCount += 1;
    const idx = type === 'video' ? videoCount : type === 'image' ? imageCount : 1;
    const label = explicitLabel || buildMediaLabel(keyHint, type, idx, explicitQuality);
    discovered.set(safeUrl, { url: safeUrl, type, label, priority });
  };

  // Penanganan eksplisit TikXedd: download.noWatermark & download.watermark
  const txDownload = payload.download || root.download;
  if (txDownload && typeof txDownload === 'object' && !Array.isArray(txDownload)) {
    const noWmVal =
      typeof txDownload.noWatermark === 'string'
        ? txDownload.noWatermark
        : txDownload.noWatermark?.url || txDownload.no_watermark;
    const wmVal =
      typeof txDownload.watermark === 'string'
        ? txDownload.watermark
        : txDownload.watermark?.url;
    const hdVal = typeof txDownload.hd === 'string' ? txDownload.hd : txDownload.hd?.url;
    const mp3Val =
      typeof txDownload.audio === 'string'
        ? txDownload.audio
        : typeof txDownload.mp3 === 'string'
          ? txDownload.mp3
          : txDownload.music;

    if (hdVal) addCandidate(hdVal, 'hd', 'video', 'HD', 1, 'Video Kualitas HD');
    if (noWmVal) addCandidate(noWmVal, 'noWatermark', 'video', '', 1, 'Video Tanpa Watermark');
    if (wmVal) addCandidate(wmVal, 'watermark', 'video', '', 5, 'Video (Dengan Watermark)');
    if (mp3Val) addCandidate(mp3Val, 'audio', 'audio', '', 6, 'Audio / Musik (MP3)');
  }

  // Penanganan eksplisit Ssave 2-langkah (ssaveResolved)
  if (root.ssaveResolved && typeof root.ssaveResolved === 'object') {
    const sr = root.ssaveResolved;
    if (sr.hdUrl) addCandidate(sr.hdUrl, 'nowm_hd', 'video', 'HD', 1, 'Video Tanpa Watermark (HD)');
    if (sr.watermarkUrl) addCandidate(sr.watermarkUrl, 'watermark', 'video', '', 5, 'Video (Dengan Watermark)');
    if (sr.mp3Url) addCandidate(sr.mp3Url, 'mp3', 'audio', '', 6, 'Audio / Musik (MP3)');
  }

  const prioritizedKeys = [
    ['hdplay', 1],
    ['nowm', 1],
    ['no_watermark', 1],
    ['noWatermark', 1],
    ['play', 2],
    ['video_url', 2],
    ['videoUrl', 2],
    ['video', 2],
    ['download_url', 3],
    ['download', 3],
    ['url', 3],
    ['sd', 4],
    ['wmplay', 5],
    ['watermark', 5],
    ['music', 6],
    ['music_url', 6],
    ['audio', 6],
    ['audio_url', 6],
    ['mp3', 6],
  ];

  const inspectObject = (obj, depth = 0, visited = new Set(), parentKey = '') => {
    if (!obj || typeof obj !== 'object' || depth > 5 || visited.has(obj)) return;
    if (parentKey === 'ssaveResolved') return;
    visited.add(obj);

    if (Array.isArray(obj)) {
      obj.forEach((item, idx) => {
        if (typeof item === 'string') {
          addCandidate(item, `${parentKey}_${idx}`, '', '', 3);
        } else if (item && typeof item === 'object') {
          const itemUrl =
            item.url ||
            item.download_url ||
            item.download ||
            item.video_url ||
            item.image_url ||
            item.src ||
            item.link ||
            item.play;
          const itemType = item.type || item.extension || item.ext || '';
          const itemQuality = item.quality || item.resolution || item.label || item.name || '';
          if (typeof itemUrl === 'string') {
            addCandidate(itemUrl, `${parentKey}_${itemType}_${itemQuality}`, itemType, itemQuality, 2);
          }
          inspectObject(item, depth + 1, visited, parentKey);
        }
      });
      return;
    }

    for (const [key, prio] of prioritizedKeys) {
      if (typeof obj[key] === 'string') {
        addCandidate(obj[key], key, '', '', prio);
      }
    }

    for (const [k, v] of Object.entries(obj)) {
      if (k === 'rawText' || k === 'ssaveResolved') continue;
      if (typeof v === 'string' && (v.startsWith('http://') || v.startsWith('https://') || v.startsWith('/'))) {
        addCandidate(v, k, '', '', 7);
      } else if (v && typeof v === 'object') {
        inspectObject(v, depth + 1, visited, k);
      }
    }
  };

  inspectObject(payload, 0, new Set(), platform);
  if (discovered.size === 0 && payload !== root) {
    inspectObject(root, 0, new Set(), platform);
  }

  const allItems = Array.from(discovered.values()).sort((a, b) => a.priority - b.priority);
  const hasPrimary = allItems.some(
    (item) =>
      item.type === 'video' ||
      (item.type === 'image' && item.label !== 'Thumbnail / Sampul')
  );

  const mediaItems = allItems
    .filter((item) => !(hasPrimary && item.label === 'Thumbnail / Sampul'))
    .map(({ url, type, label }) => ({ url, type, label }));

  return {
    title,
    author,
    username,
    thumbnail,
    musicTitle,
    stats,
    mediaItems,
    raw: rawJson,
  };
}

const IG_RESERVED_PATHS = new Set([
  'p',
  'reel',
  'reels',
  'tv',
  'stories',
  'explore',
  'accounts',
  'direct',
  'about',
  'legal',
  'api',
  'share',
  's',
  'ar',
]);

/**
 * Mengekstrak username dari URL Instagram bila format URL memuat nama akun
 * (misal /username/reel/..., /stories/username/..., atau /username/).
 * @param {string} rawUrl
 * @returns {string}
 */
export function extractInstagramUsernameFromUrl(rawUrl) {
  const safe = sanitizeHttpUrl(rawUrl);
  if (!safe) return '';
  try {
    const parsed = new URL(safe);
    const segments = parsed.pathname.split('/').filter(Boolean);
    if (segments.length === 0) return '';

    if (segments[0].toLowerCase() === 'stories' && segments[1]) {
      const candidate = segments[1].replace(/^@/, '');
      if (/^[a-zA-Z0-9._]{1,30}$/.test(candidate)) return candidate;
    }

    const first = segments[0].replace(/^@/, '');
    if (
      !IG_RESERVED_PATHS.has(first.toLowerCase()) &&
      /^[a-zA-Z0-9._]{1,30}$/.test(first)
    ) {
      return first;
    }
    return '';
  } catch {
    return '';
  }
}

/**
 * Parser terpadu untuk Instagram Downloader (Trove API & Versi Nexa).
 * Mendukung struktur `{ success, data: { type, download_url, all_media, source, original_url } }`
 * serta fallback parser media umum.
 * @param {unknown} rawJson
 * @param {string} [fallbackOriginalUrl]
 */
export function parseInstagramResponse(rawJson, fallbackOriginalUrl = '') {
  const fallbackOriginal = sanitizeHttpUrl(fallbackOriginalUrl);

  if (!rawJson || typeof rawJson !== 'object') {
    return {
      success: false,
      type: 'unknown',
      mediaItems: [],
      originalUrl: fallbackOriginal,
      username: '',
      authorDisplay: 'Instagram User',
      caption: '',
      hasCaption: false,
      musicTitle: 'Original Audio',
      stats: { likes: null, comments: null, shares: null },
      thumbnail: null,
      raw: rawJson,
    };
  }

  const root = /** @type {Record<string, any>} */ (rawJson);
  if (root.success === false || root.status === false) {
    return {
      success: false,
      type: 'unknown',
      mediaItems: [],
      originalUrl: fallbackOriginal,
      username: '',
      authorDisplay: 'Instagram User',
      caption: '',
      hasCaption: false,
      musicTitle: 'Original Audio',
      stats: { likes: null, comments: null, shares: null },
      thumbnail: null,
      raw: rawJson,
    };
  }

  const payload =
    root.data && typeof root.data === 'object' && !Array.isArray(root.data)
      ? root.data
      : unwrapPayload(root) || root;

  const fallbackMedia = parseMediaResponse(rawJson, 'instagram-downloader');

  const originalUrl =
    sanitizeHttpUrl(payload.original_url) ||
    sanitizeHttpUrl(root.original_url) ||
    sanitizeHttpUrl(payload.permalink) ||
    fallbackOriginal;

  const apiTypeHint = pickFirstString(payload.type, root.type).toLowerCase();

  /** @type {Array<{ url: string, type: 'video' | 'image', thumbnail: string | null }>} */
  const mediaItems = [];
  const seenUrls = new Set();

  const pushMediaItem = (rawUrl, explicitType = '', thumbCandidate = null) => {
    const safeUrl = sanitizeHttpUrl(rawUrl);
    if (!safeUrl || isWebPageUrl(safeUrl) || seenUrls.has(safeUrl)) return;
    seenUrls.add(safeUrl);

    const hint = `${explicitType} ${apiTypeHint}`.toLowerCase();
    let mediaType = inferMediaType(hint, safeUrl, explicitType);
    if (mediaType === 'audio') mediaType = 'video';
    if (explicitType.toLowerCase().includes('image') || explicitType.toLowerCase().includes('photo')) {
      mediaType = 'image';
    } else if (explicitType.toLowerCase().includes('video')) {
      mediaType = 'video';
    } else if (/\.(jpe?g|png|webp)(\?|$)/i.test(safeUrl)) {
      mediaType = 'image';
    } else if (/\.(mp4|mov|webm)(\?|$)/i.test(safeUrl)) {
      mediaType = 'video';
    } else if (apiTypeHint === 'image' || apiTypeHint === 'photo') {
      mediaType = 'image';
    } else if (apiTypeHint === 'video' || apiTypeHint === 'reel') {
      mediaType = 'video';
    }

    mediaItems.push({
      url: safeUrl,
      type: mediaType,
      thumbnail: sanitizeHttpUrl(thumbCandidate) || fallbackMedia.thumbnail || null,
    });
  };

  if (Array.isArray(payload.all_media)) {
    for (const entry of payload.all_media) {
      if (typeof entry === 'string') {
        pushMediaItem(entry, apiTypeHint);
      } else if (entry && typeof entry === 'object') {
        const entryUrl =
          entry.download_url ||
          entry.url ||
          entry.media_url ||
          entry.video_url ||
          entry.image_url ||
          entry.src ||
          entry.link;
        const entryType = pickFirstString(entry.type, entry.media_type, entry.ext);
        const entryThumb = entry.thumbnail || entry.thumb || entry.cover || entry.poster;
        pushMediaItem(entryUrl, entryType, entryThumb);
      }
    }
  }

  const primaryUrl =
    payload.download_url ||
    payload.downloadUrl ||
    payload.url ||
    root.download_url;
  if (typeof primaryUrl === 'string') {
    pushMediaItem(primaryUrl, apiTypeHint, payload.thumbnail || payload.cover);
  }

  if (mediaItems.length === 0) {
    for (const item of fallbackMedia.mediaItems) {
      if (item.type === 'video' || item.type === 'image') {
        pushMediaItem(item.url, item.type, fallbackMedia.thumbnail);
      }
    }
  }

  const extractedFromUrl = originalUrl ? extractInstagramUsernameFromUrl(originalUrl) : '';
  const rawUsername = pickFirstString(
    fallbackMedia.username,
    fallbackMedia.author,
    extractedFromUrl
  ).replace(/^@/, '');

  const authorDisplay = rawUsername ? `@${rawUsername}` : 'Instagram User';

  const rawCaption = pickFirstString(
    payload.caption,
    payload.title,
    payload.desc,
    payload.description,
    payload.text,
    fallbackMedia.title
  );

  const musicTitle = pickFirstString(fallbackMedia.musicTitle) || 'Original Audio';

  return {
    success: mediaItems.length > 0,
    type: apiTypeHint || mediaItems[0]?.type || 'unknown',
    mediaItems,
    originalUrl,
    username: rawUsername,
    authorDisplay,
    caption: rawCaption,
    hasCaption: Boolean(rawCaption),
    musicTitle,
    stats: {
      likes: fallbackMedia.stats.likeCount,
      comments: fallbackMedia.stats.commentCount,
      shares: fallbackMedia.stats.shareCount,
    },
    thumbnail: fallbackMedia.thumbnail,
    raw: rawJson,
  };
}

/**
 * Format ukuran file menjadi format yang mudah dibaca (misal "12.4 MB").
 * Jika sudah berbentuk string seperti "12.4 MB", kembalikan apa adanya.
 * @param {unknown} value
 * @returns {string}
 */
export function formatHumanFileSize(value) {
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed) return '';
    if (/^\d+(\.\d+)?$/.test(trimmed)) {
      return formatHumanFileSize(Number(trimmed));
    }
    return trimmed;
  }
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) return '';
  if (value === 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.min(Math.floor(Math.log(value) / Math.log(1024)), units.length - 1);
  const num = value / Math.pow(1024, i);
  return `${num.toFixed(i === 0 ? 0 : 1)} ${units[i]}`;
}

/**
 * Parser defensif untuk Mediafire Downloader.
 * Memeriksa key umum: filename, name, filesize, size, mimetype, type, download, url, link.
 * @param {unknown} rawJson
 */
export function parseMediafireResponse(rawJson) {
  if (!rawJson || typeof rawJson !== 'object') {
    return { filename: '', filesize: '', mimetype: '', downloadUrl: null, raw: rawJson };
  }

  const root = /** @type {Record<string, any>} */ (rawJson);
  const payload = unwrapPayload(root) || root;

  const filename =
    [
      payload.filename,
      payload.fileName,
      payload.name,
      payload.title,
      root.filename,
      root.name,
    ]
      .find((v) => typeof v === 'string' && v.trim().length > 0)
      ?.trim() || '';

  const rawSize =
    payload.filesizeH ??
    payload.filesize ??
    payload.fileSize ??
    payload.size ??
    root.filesize ??
    root.size ??
    '';
  const filesize = formatHumanFileSize(rawSize);

  const mimetype =
    [
      payload.mimetype,
      payload.mimeType,
      payload.mime,
      payload.type,
      payload.ext,
      root.mimetype,
      root.type,
    ]
      .find((v) => typeof v === 'string' && v.trim().length > 0)
      ?.trim() || '';

  const urlCandidates = [
    payload.download,
    payload.download_url,
    payload.downloadUrl,
    payload.direct_link,
    payload.url,
    payload.link,
    root.download,
    root.url,
    root.link,
  ];
  let downloadUrl = urlCandidates.map(sanitizeHttpUrl).find(Boolean) || null;

  // Fallback pencarian rekursif jika struktur bersarang berbeda
  if (!downloadUrl) {
    const queue = [payload, root];
    const seen = new Set();
    while (queue.length > 0 && !downloadUrl) {
      const obj = queue.shift();
      if (!obj || typeof obj !== 'object' || seen.has(obj)) continue;
      seen.add(obj);
      for (const [k, v] of Object.entries(obj)) {
        if (k === 'rawText') continue;
        if (typeof v === 'string') {
          const safe = sanitizeHttpUrl(v);
          if (safe && !/mediafire\.com\/file\//i.test(safe)) {
            downloadUrl = safe;
            break;
          }
        } else if (v && typeof v === 'object') {
          queue.push(v);
        }
      }
    }
  }

  return { filename, filesize, mimetype, downloadUrl, raw: rawJson };
}

/**
 * Parser defensif untuk Link Bypass.
 * Memeriksa key umum: result, url, bypass, link, data, destination.
 * @param {unknown} rawJson
 * @param {string} [originalUrl]
 */
export function parseBypassResponse(rawJson, originalUrl = '') {
  if (!rawJson) return { bypassedUrl: null, raw: rawJson };
  if (typeof rawJson === 'string') {
    return { bypassedUrl: sanitizeHttpUrl(rawJson), raw: rawJson };
  }
  if (typeof rawJson !== 'object') {
    return { bypassedUrl: null, raw: rawJson };
  }

  const root = /** @type {Record<string, any>} */ (rawJson);
  const payload = unwrapPayload(root) || root;

  const candidates = [
    typeof payload === 'string' ? payload : null,
    payload?.resolvedUrl,
    payload?.resolved_url,
    payload?.bypassedUrl,
    payload?.bypass,
    payload?.bypassed,
    payload?.destination,
    payload?.targetUrl,
    payload?.target_url,
    payload?.finalUrl,
    payload?.final_url,
    payload?.target,
    payload?.url,
    payload?.link,
    payload?.result,
    root.resolvedUrl,
    root.resolved_url,
    root.bypassedUrl,
    root.bypass,
    root.targetUrl,
    root.url,
    root.link,
    typeof root.result === 'string' ? root.result : null,
    typeof root.data === 'string' ? root.data : null,
  ];

  let bypassedUrl =
    candidates
      .map(sanitizeHttpUrl)
      .find((u) => Boolean(u) && u !== originalUrl) || null;

  if (!bypassedUrl) {
    const queue = [payload, root];
    const seen = new Set();
    while (queue.length > 0 && !bypassedUrl) {
      const curr = queue.shift();
      if (!curr || typeof curr !== 'object' || seen.has(curr)) continue;
      seen.add(curr);
      for (const [k, v] of Object.entries(curr)) {
        if (k === 'rawText' || k === 'input' || k === 'original') continue;
        if (typeof v === 'string') {
          const safe = sanitizeHttpUrl(v);
          if (safe && safe !== originalUrl) {
            bypassedUrl = safe;
            break;
          }
        } else if (v && typeof v === 'object') {
          queue.push(v);
        }
      }
    }
  }

  return { bypassedUrl, raw: rawJson };
}
