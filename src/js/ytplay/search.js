import { sanitizeHttpUrl } from '../api.js';

export const YTPLAY_API = 'https://ytmusic-api-trove.vercel.app';

/**
 * Ekstrak YouTube Video ID dari string URL atau ID langsung.
 * @param {string} raw
 * @returns {string}
 */
export function extractYouTubeId(raw) {
  if (!raw || typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) return trimmed;
  try {
    const u = new URL(trimmed);
    const v = u.searchParams.get('v');
    if (v && /^[a-zA-Z0-9_-]{11}$/.test(v)) return v;
    const match = u.pathname.match(/\/(?:embed|shorts|v)\/([a-zA-Z0-9_-]{11})/);
    if (match) return match[1];
    if (u.hostname.includes('youtu.be')) {
      const seg = u.pathname.replace(/^\/+/, '').split('/')[0];
      if (/^[a-zA-Z0-9_-]{11}$/.test(seg)) return seg;
    }
  } catch {
    // abaikan
  }
  return '';
}

/**
 * Format detik menjadi mm:ss atau h:mm:ss.
 * @param {number} totalSeconds
 * @returns {string}
 */
export function formatTimeSeconds(totalSeconds) {
  const sec = Math.max(0, Math.floor(Number(totalSeconds) || 0));
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  const pad = (n) => String(n).padStart(2, '0');
  if (h > 0) return `${h}:${pad(m)}:${pad(s)}`;
  return `${m}:${pad(s)}`;
}

/**
 * Format angka views secara ringkas berbahasa Indonesia.
 * @param {number|string|null|undefined} rawViews
 * @returns {string}
 */
export function formatCompactViews(rawViews) {
  const num = Number(rawViews);
  if (!Number.isFinite(num) || num <= 0) return '';
  if (num >= 1_000_000_000) return `${(num / 1_000_000_000).toFixed(1).replace(/\.0$/, '')} M ditonton`;
  if (num >= 1_000_000) return `${(num / 1_000_000).toFixed(1).replace(/\.0$/, '')} jt ditonton`;
  if (num >= 1_000) return `${(num / 1_000).toFixed(1).replace(/\.0$/, '')} rb ditonton`;
  return `${num} ditonton`;
}

/**
 * Normalisasi item hasil pencarian YTPlay secara defensif.
 * @param {any} raw
 * @param {number} idx
 */
export function normalizeTrack(raw, idx = 0) {
  const obj = raw && typeof raw === 'object' ? raw : {};
  const playback = obj.playback && typeof obj.playback === 'object' ? obj.playback : {};
  const authorObj = obj.author && typeof obj.author === 'object' ? obj.author : {};
  const durationObj = obj.duration && typeof obj.duration === 'object' ? obj.duration : {};

  const videoId =
    extractYouTubeId(obj.videoId) ||
    extractYouTubeId(obj.id) ||
    extractYouTubeId(obj.url) ||
    extractYouTubeId(playback.embedUrl);

  const title =
    typeof obj.title === 'string' && obj.title.trim()
      ? obj.title.trim()
      : `Lagu YouTube #${idx + 1}`;

  const watchUrl =
    sanitizeHttpUrl(obj.url) ||
    (videoId ? `https://www.youtube.com/watch?v=${videoId}` : '');

  const embedUrl =
    sanitizeHttpUrl(playback.embedUrl) ||
    (videoId ? `https://www.youtube.com/embed/${videoId}` : '');

  const thumbnail =
    sanitizeHttpUrl(obj.thumbnail) ||
    (videoId ? `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg` : '');

  const durationSeconds = Number(durationObj.seconds) || 0;
  const durationTimestamp =
    typeof durationObj.timestamp === 'string' && durationObj.timestamp.trim()
      ? durationObj.timestamp.trim()
      : durationSeconds > 0
        ? formatTimeSeconds(durationSeconds)
        : '';

  const authorName =
    typeof authorObj.name === 'string' && authorObj.name.trim()
      ? authorObj.name.trim()
      : typeof obj.author === 'string' && obj.author.trim()
        ? obj.author.trim()
        : 'Channel YouTube';

  const authorUrl = sanitizeHttpUrl(authorObj.url) || '';
  const views = Number(obj.views) || 0;

  return {
    videoId,
    title,
    url: watchUrl,
    embedUrl,
    thumbnail,
    durationSeconds,
    durationTimestamp,
    views,
    authorName,
    authorUrl,
  };
}

export class YtPlaySearchError extends Error {
  /**
   * @param {string} message
   * @param {{ code?: string, status?: number, hint?: string }} [options]
   */
  constructor(message, options = {}) {
    super(message);
    this.name = 'YtPlaySearchError';
    this.code = options.code || 'SEARCH_ERROR';
    this.status = options.status || 0;
    this.hint = options.hint || '';
  }
}

async function requestYtPlayEndpoint(endpointUrl, signal) {
  const response = await fetch(endpointUrl, {
    method: 'GET',
    headers: { Accept: 'application/json' },
    signal,
  });

  const rawText = await response.text();
  let data = null;
  try {
    data = rawText ? JSON.parse(rawText) : null;
  } catch {
    data = null;
  }

  return { response, data };
}

/**
 * Pencarian musik melalui YTPlay API (melalui /api/ytplay agar bebas CORS di browser).
 * @param {string} query
 * @param {{ signal?: AbortSignal, timeoutMs?: number }} [opts]
 */
export async function searchMusic(query, { signal, timeoutMs = 15000 } = {}) {
  const cleanQuery = (query || '').trim();
  if (!cleanQuery) return [];

  const localEndpoint =
    typeof window !== 'undefined' && window.location?.origin
      ? new URL('/api/ytplay', window.location.origin)
      : null;
  if (localEndpoint) {
    localEndpoint.searchParams.set('q', cleanQuery);
  }

  const directEndpoint = new URL('/api/ytplay', YTPLAY_API);
  directEndpoint.searchParams.set('q', cleanQuery);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  const abortFromCaller = () => controller.abort();
  if (signal) {
    if (signal.aborted) {
      clearTimeout(timer);
      throw new DOMException('Aborted', 'AbortError');
    }
    signal.addEventListener('abort', abortFromCaller, { once: true });
  }

  try {
    let result;
    if (localEndpoint) {
      result = await requestYtPlayEndpoint(localEndpoint.toString(), controller.signal);
      // Jika berjalan sebagai static bundle tanpa /api/ytplay, coba endpoint langsung sekali
      if (result.response.status === 404 || result.response.status === 405) {
        result = await requestYtPlayEndpoint(directEndpoint.toString(), controller.signal);
      }
    } else {
      result = await requestYtPlayEndpoint(directEndpoint.toString(), controller.signal);
    }

    const { response, data } = result;

    if (!response.ok) {
      const serverMsg =
        data && typeof data === 'object' && typeof data.error === 'string' && data.error.trim()
          ? data.error.trim()
          : '';
      if (response.status === 429) {
        throw new YtPlaySearchError(
          serverMsg || 'Terlalu banyak permintaan pencarian YTPlay (HTTP 429).',
          {
            code: 'RATE_LIMIT',
            status: 429,
            hint: 'Tunggu beberapa detik sebelum mencari lagi.',
          }
        );
      }
      if (response.status >= 500) {
        throw new YtPlaySearchError(
          serverMsg || `Server YTPlay sedang bermasalah (HTTP ${response.status}).`,
          {
            code: 'SERVER_ERROR',
            status: response.status,
            hint: 'Server pencarian musik gagal merespons. Coba muat ulang beberapa saat lagi.',
          }
        );
      }
      throw new YtPlaySearchError(
        serverMsg || `Permintaan pencarian ditolak server (HTTP ${response.status}).`,
        {
          code: 'HTTP_ERROR',
          status: response.status,
          hint: 'Periksa kata kunci pencarian lalu coba lagi.',
        }
      );
    }

    if (!data || typeof data !== 'object') {
      throw new YtPlaySearchError(
        'Server YTPlay tidak mengembalikan format JSON yang valid.',
        {
          code: 'INVALID_RESPONSE',
          status: response.status,
          hint: 'Respons server tidak sesuai format. Silakan coba lagi.',
        }
      );
    }

    if (!data.success) {
      throw new YtPlaySearchError(
        typeof data.error === 'string' && data.error.trim()
          ? data.error.trim()
          : 'Pencarian musik gagal diproses oleh server.',
        {
          code: 'SERVER_ERROR',
          status: response.status,
          hint: 'Coba kata kunci lain atau muat ulang pencarian.',
        }
      );
    }

    const list = Array.isArray(data.result) ? data.result : [];
    return list
      .map((item, idx) => normalizeTrack(item, idx))
      .filter((t) => Boolean(t.videoId));
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      if (signal?.aborted) throw err;
      throw new YtPlaySearchError('Permintaan pencarian timeout (melewati batas waktu).', {
        code: 'TIMEOUT',
        hint: 'Koneksi ke server pencarian terlalu lambat. Silakan coba lagi.',
      });
    }
    if (err instanceof YtPlaySearchError) {
      throw err;
    }
    throw new YtPlaySearchError(
      'Gagal terhubung ke server YTPlay (masalah jaringan atau diblokir CORS).',
      {
        code: 'NETWORK_OR_CORS',
        hint: 'Pastikan server Trove berjalan normal atau koneksi internet aktif, lalu coba lagi.',
      }
    );
  } finally {
    clearTimeout(timer);
    if (signal) signal.removeEventListener('abort', abortFromCaller);
  }
}
