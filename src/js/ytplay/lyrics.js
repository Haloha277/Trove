/**
 * ============================================================================
 * YTPlay Modular Lyrics Provider & Sync Engine
 * ============================================================================
 * Arsitektur terpisah antara pengambilan lirik (provider) dan UI Lyrics View.
 * Mendukung timestamped LRC ([mm:ss.xx]) maupun plain lyrics, caching in-memory,
 * dan pembatalan request agar tidak terjadi race condition saat berganti lagu.
 * ============================================================================
 */

const LRCLIB_DIRECT_SEARCH = 'https://lrclib.net/api/search';

/** @type {Map<string, any>} */
const lyricsCache = new Map();

/**
 * Bersihkan judul video YouTube agar pencocokan ke database lirik jauh lebih akurat.
 * @param {string} rawTitle
 * @param {string} [rawAuthor]
 * @returns {{ artist: string, title: string, query: string }}
 */
export function cleanTrackTitleForLyrics(rawTitle, rawAuthor = '') {
  let title = String(rawTitle || '').trim();
  let artist = String(rawAuthor || '').trim();

  if (
    artist.toLowerCase() === 'channel youtube' ||
    artist.toLowerCase().endsWith(' - topic')
  ) {
    artist = artist.replace(/\s*-\s*topic$/i, '').trim();
    if (artist.toLowerCase() === 'channel youtube') artist = '';
  }
  artist = artist.replace(/vevo$/i, '').trim();

  // Hapus noise umum di judul musik YouTube
  title = title
    .replace(
      /\s*[\(\[]\s*(?:official\s*(?:music\s*)?video|official\s*audio|official\s*lyric\s*video|lyric\s*video|lyrics?|audio|hd|4k|hq|mv|visuali[sz]er|live|sped\s*up|slowed(?:\s*\+\s*reverb)?|vietsub|sub\s*indo)\s*[\)\]]/gi,
      ''
    )
    .replace(/\s*\|\s*.*$/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  // Jika judul memakai pola "Artist - Track Title", pisahkan
  const dashSplit = title.match(/^(.{2,45}?)\s+[-–—]\s+(.{2,100})$/);
  if (dashSplit) {
    const left = dashSplit[1].trim();
    const right = dashSplit[2].trim();
    if (!artist || left.toLowerCase().includes(artist.toLowerCase()) || artist.toLowerCase().includes(left.toLowerCase())) {
      artist = left;
      title = right;
    } else if (!artist) {
      artist = left;
      title = right;
    } else {
      artist = left;
      title = right;
    }
  }

  // Hapus feat./ft. dari title agar match lebih bersih
  const cleanTitle = title.replace(/\s*[\(\[]?(?:feat\.?|ft\.?)\s+[^\)\]]+[\)\]]?/gi, '').trim() || title;
  const query = [artist, cleanTitle].filter(Boolean).join(' ').trim();
  return { artist, title: cleanTitle, query };
}

/**
 * Parse teks format LRC (`[mm:ss.xx] baris lirik`) menjadi array terurut.
 * @param {string} lrcText
 * @returns {Array<{ time: number, text: string }>}
 */
export function parseLrc(lrcText) {
  if (!lrcText || typeof lrcText !== 'string') return [];
  const lines = lrcText.split(/\r?\n/);
  /** @type {Array<{ time: number, text: string }>} */
  const parsed = [];
  const tagRegex = /\[(\d{1,3}):(\d{2})(?:[.:](\d{1,3}))?\]/g;
  const metaOrSectionRegex = /^\[(ar|ti|al|au|by|offset|re|ve|length|verse|chorus|intro|outro|bridge|pre-chorus|post-chorus|hook|refrain|instrumental)(?::[^\]]*)?\]$/i;
  const inlineSectionRegex = /\[(verse|chorus|intro|outro|bridge|pre-chorus|post-chorus|hook|refrain)(?:\s+\d+)?\]/gi;

  for (const rawLine of lines) {
    const trimmedRaw = rawLine.trim();
    if (!trimmedRaw || metaOrSectionRegex.test(trimmedRaw)) continue;
    const matches = [...trimmedRaw.matchAll(tagRegex)];
    if (matches.length === 0) continue;
    const text = trimmedRaw
      .replace(tagRegex, '')
      .replace(inlineSectionRegex, '')
      .replace(/\s+/g, ' ')
      .trim();
    if (!text || /^\[.*\]$/.test(text)) continue;

    for (const m of matches) {
      const min = Number(m[1]) || 0;
      const sec = Number(m[2]) || 0;
      const fracRaw = m[3] || '0';
      const ms = fracRaw.length === 3 ? Number(fracRaw) / 1000 : Number(fracRaw.padEnd(2, '0')) / 100;
      const time = min * 60 + sec + ms;
      if (Number.isFinite(time) && time >= 0) {
        parsed.push({ time, text });
      }
    }
  }

  parsed.sort((a, b) => a.time - b.time);
  return parsed;
}

/**
 * Buat perkiraan timestamp LRC dari lirik polos agar tetap dapat berjalan otomatis per baris.
 * @param {string[]} plainLines
 * @param {number} durationSeconds
 * @returns {Array<{ time: number, text: string }>}
 */
export function buildTimedLinesFromPlain(plainLines, durationSeconds = 180) {
  const clean = (Array.isArray(plainLines) ? plainLines : [])
    .map((l) => String(l || '').replace(/^\[[^\]]+\]\s*$/, '').trim())
    .filter(Boolean);
  if (clean.length === 0) return [];
  const totalDur = Math.max(30, Number(durationSeconds) || clean.length * 3.2);
  const startLead = Math.min(4, totalDur * 0.04);
  const usable = Math.max(20, totalDur - startLead * 1.5);
  const step = usable / clean.length;
  return clean.map((text, idx) => ({
    time: Number((startLead + idx * step).toFixed(2)),
    text,
  }));
}

/**
 * Temukan indeks baris lirik aktif berdasarkan posisi waktu pemutaran (detik).
 * @param {Array<{ time: number, text: string }>} syncedLines
 * @param {number} currentTime
 * @returns {number}
 */
export function findActiveLyricIndex(syncedLines, currentTime) {
  if (!Array.isArray(syncedLines) || syncedLines.length === 0) return -1;
  const t = Number(currentTime) || 0;
  // Sedikit kompensasi 0.25s agar lirik terasa responsif saat dinyanyikan
  const target = t + 0.25;
  let active = -1;
  for (let i = 0; i < syncedLines.length; i++) {
    if (syncedLines[i].time <= target) {
      active = i;
    } else {
      break;
    }
  }
  return active;
}

/**
 * Provider bawaan: LRCLIB (Katalog lirik terbuka tanpa API key, proxied lewat /api/lyrics).
 */
const lrclibProvider = {
  id: 'lrclib',
  name: 'LRCLIB',
  /**
   * @param {{ videoId: string, title: string, authorName?: string, durationSeconds?: number }} track
   * @param {{ signal?: AbortSignal }} [opts]
   */
  async fetchLyrics(track, { signal } = {}) {
    const { artist, title, query } = cleanTrackTitleForLyrics(track.title, track.authorName);
    if (!query && !title) {
      return { status: 'unavailable' };
    }

    const localUrl =
      typeof window !== 'undefined' && window.location?.origin
        ? new URL('/api/lyrics', window.location.origin)
        : null;

    let payload = null;

    if (localUrl) {
      if (title) localUrl.searchParams.set('title', title);
      if (artist) localUrl.searchParams.set('artist', artist);
      if (query) localUrl.searchParams.set('q', query);
      if (track.durationSeconds > 0) {
        localUrl.searchParams.set('duration', String(Math.round(track.durationSeconds)));
      }

      const res = await fetch(localUrl.toString(), {
        method: 'GET',
        headers: { Accept: 'application/json' },
        signal,
      });

      if (res.status !== 404 && res.status !== 405) {
        const text = await res.text();
        let json = null;
        try {
          json = text ? JSON.parse(text) : null;
        } catch {
          json = null;
        }
        if (!res.ok) {
          throw new Error(json?.error || `Layanan lirik merespons HTTP ${res.status}.`);
        }
        if (!json || typeof json !== 'object') {
          throw new Error('Respons layanan lirik tidak valid.');
        }
        if (!json.found) {
          return {
            status: 'unavailable',
            provider: json.provider || { name: 'LRCLIB', url: 'https://lrclib.net' },
          };
        }
        payload = json;
      }
    }

    // Fallback ke LRCLIB langsung bila berjalan tanpa backend Express
    if (!payload) {
      const directUrl = new URL(LRCLIB_DIRECT_SEARCH);
      directUrl.searchParams.set('q', query || title);
      const res = await fetch(directUrl.toString(), {
        method: 'GET',
        headers: { Accept: 'application/json' },
        signal,
      });
      if (!res.ok) {
        throw new Error(`Layanan lirik merespons HTTP ${res.status}.`);
      }
      const arr = await res.json();
      const first = Array.isArray(arr)
        ? arr.find((x) => x && (x.syncedLyrics || x.plainLyrics || x.instrumental))
        : null;
      if (!first) {
        return {
          status: 'unavailable',
          provider: { name: 'LRCLIB', url: 'https://lrclib.net' },
        };
      }
      payload = {
        instrumental: Boolean(first.instrumental),
        trackName: first.trackName || first.name || title,
        artistName: first.artistName || artist,
        albumName: first.albumName || '',
        duration: Number(first.duration) || 0,
        syncedLyrics: first.syncedLyrics || '',
        plainLyrics: first.plainLyrics || '',
        provider: {
          name: 'LRCLIB',
          url: 'https://lrclib.net',
          license: 'Katalog lirik terbuka LRCLIB',
        },
      };
    }

    if (payload.instrumental && !payload.syncedLyrics && !payload.plainLyrics) {
      return {
        status: 'instrumental',
        matchedTrack: payload.trackName || title,
        matchedArtist: payload.artistName || artist,
        matchedAlbum: payload.albumName || '',
        provider: payload.provider || { name: 'LRCLIB', url: 'https://lrclib.net' },
      };
    }

    const syncedLines = parseLrc(payload.syncedLyrics || '');
    if (syncedLines.length > 0) {
      return {
        status: 'synced',
        lines: syncedLines,
        plainLines: (payload.plainLyrics || '').split(/\r?\n/),
        matchedTrack: payload.trackName || title,
        matchedArtist: payload.artistName || artist,
        matchedAlbum: payload.albumName || '',
        provider: payload.provider || { name: 'LRCLIB', url: 'https://lrclib.net' },
      };
    }

    const rawPlain = typeof payload.plainLyrics === 'string' ? payload.plainLyrics.trim() : '';
    if (rawPlain) {
      return {
        status: 'plain',
        lines: [],
        plainLines: rawPlain.split(/\r?\n/),
        matchedTrack: payload.trackName || title,
        matchedArtist: payload.artistName || artist,
        matchedAlbum: payload.albumName || '',
        provider: payload.provider || { name: 'LRCLIB', url: 'https://lrclib.net' },
      };
    }

    return {
      status: 'unavailable',
      provider: payload.provider || { name: 'LRCLIB', url: 'https://lrclib.net' },
    };
  },
};

const providers = [lrclibProvider];

export function registerLyricsProvider(provider) {
  if (!provider || typeof provider.fetchLyrics !== 'function') return;
  if (!providers.some((p) => p.id === provider.id)) {
    providers.push(provider);
  }
}

export function getRegisteredLyricsProviders() {
  return [...providers];
}

/**
 * Ambil lirik lagu melalui provider modular yang terdaftar (dengan caching per videoId).
 * @param {{ videoId: string, title: string, authorName?: string, durationSeconds?: number }} track
 * @param {{ signal?: AbortSignal, bypassCache?: boolean }} [opts]
 */
export async function fetchLyricsForTrack(track, { signal, bypassCache = false } = {}) {
  if (!track || !track.videoId) {
    return { status: 'unavailable', lines: [], plainLines: [] };
  }

  if (!bypassCache && lyricsCache.has(track.videoId)) {
    return lyricsCache.get(track.videoId);
  }

  let lastError = null;
  for (const provider of providers) {
    try {
      const res = await provider.fetchLyrics(track, { signal });
      if (res && res.status && res.status !== 'unavailable' && res.status !== 'error') {
        lyricsCache.set(track.videoId, res);
        return res;
      }
      if (res && res.status === 'unavailable') {
        return res;
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') throw err;
      lastError = err;
    }
  }

  if (lastError) {
    return {
      status: 'error',
      lines: [],
      plainLines: [],
      errorMessage:
        lastError instanceof Error ? lastError.message : 'Gagal mengambil lirik lagu.',
    };
  }

  return {
    status: 'unavailable',
    lines: [],
    plainLines: [],
  };
}
