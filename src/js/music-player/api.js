/**
 * Music Search & Player — Real API Services (JioSaavn, LRCLIB Lyrics, Wikipedia & iTunes Artist Info)
 * Zero mock data: every track, lyric, artist bio, and genre comes from real live endpoints.
 */

const JIOSAAVN_API_BASE = 'https://music-api-xi-three.vercel.app';
const LRCLIB_DIRECT_SEARCH = 'https://lrclib.net/api/search';
const MUSIC_HINT_RE =
  /(singer|band|musician|rapper|dj|composer|songwriter|producer|music|album|penyanyi|musisi|grup musik|band rock|komposer|rekaman|vokalis)/i;

/** @type {Map<string, any>} */
const lyricsCache = new Map();
/** @type {Map<string, any>} */
const artistCache = new Map();

/**
 * Format seconds to mm:ss (or 0:00 style).
 * @param {number} seconds
 * @returns {string}
 */
export function formatDuration(seconds) {
  const n = Number(seconds);
  if (!Number.isFinite(n) || n < 0) return '0:00';
  const total = Math.floor(n);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

/**
 * Extract primary artist name from comma-separated artist string.
 * @param {string} artistStr
 * @returns {string}
 */
export function getPrimaryArtistName(artistStr) {
  const raw = String(artistStr || '').trim();
  if (!raw) return '';
  const first = raw.split(/\s*(?:,|&|feat\.?|ft\.?|×| x )\s*/i)[0];
  return (first || raw).trim();
}

/**
 * Split full artist credits array cleanly.
 * @param {string} artistStr
 * @returns {string[]}
 */
export function splitArtistNames(artistStr) {
  const raw = String(artistStr || '').trim();
  if (!raw) return [];
  const parts = raw
    .split(/\s*(?:,|&|feat\.?|ft\.?)\s*/i)
    .map((s) => s.trim())
    .filter(Boolean);
  return [...new Set(parts)];
}

/**
 * Sanitize download filename.
 * @param {string} title
 * @param {string} artist
 * @returns {string}
 */
export function buildDownloadFilename(title, artist) {
  const raw = [title, artist].filter(Boolean).join(' - ') || 'trove-music';
  const safe = raw.replace(/[<>:"/\\|?*\x00-\x1F]/g, '').replace(/\s+/g, ' ').trim();
  return `${safe.slice(0, 80) || 'trove-music'}.mp4`;
}

/**
 * Upgrade JioSaavn / CDN thumbnail URLs (e.g. 50x50, 150x150) to 500x500 HD when available.
 * @param {string} url
 * @returns {string}
 */
export function upgradeThumbnailUrl(url) {
  const raw = String(url || '').trim();
  if (!raw) return '';
  if (/saavncdn\.com/i.test(raw)) {
    return raw.replace(/-(?:50x50|150x150)\.(jpg|jpeg|webp|png)(\?.*)?$/i, '-500x500.$1$2');
  }
  return raw;
}

/**
 * Normalize raw JioSaavn song payload.
 * @param {any} item
 */
function normalizeSong(item) {
  const rawThumb = String(item?.thumbnail || '');
  return {
    id: String(item?.id || ''),
    title: String(item?.title || 'Tanpa Judul'),
    artist: String(item?.artist || 'Artis Tidak Diketahui'),
    album: String(item?.album || ''),
    duration: Number(item?.duration || 0),
    thumbnail: upgradeThumbnailUrl(rawThumb),
    rawThumbnail: rawThumb,
    download_url: item?.download_url ? String(item.download_url) : null,
    language: item?.language ? String(item.language) : '',
    year: item?.year ? String(item.year) : '',
  };
}

/**
 * Search songs from JioSaavn API.
 * @param {string} query
 * @param {{ limit?: number, page?: number, signal?: AbortSignal }} [opts]
 */
export async function searchSongsApi(query, { limit = 10, page = 1, signal } = {}) {
  const url = `${JIOSAAVN_API_BASE}/api/search/songs?query=${encodeURIComponent(query)}&limit=${encodeURIComponent(String(limit))}&page=${encodeURIComponent(String(page))}`;
  const res = await fetch(url, { signal });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }
  const json = await res.json();
  if (!json || json.success !== true || !json.data || !Array.isArray(json.data.songs)) {
    throw new Error('Format respons pencarian tidak valid');
  }
  return {
    query: json.data.query || query,
    count: Number(json.data.count ?? json.data.songs.length) || 0,
    songs: json.data.songs.map(normalizeSong),
  };
}

/**
 * Resolve song details when download_url is null.
 * @param {string} id
 * @param {{ signal?: AbortSignal }} [opts]
 */
export async function fetchSongDetailApi(id, { signal } = {}) {
  const url = `${JIOSAAVN_API_BASE}/api/songs/${encodeURIComponent(id)}`;
  const res = await fetch(url, { signal });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }
  const json = await res.json();
  if (!json || json.success !== true || !json.data) {
    throw new Error('Detail lagu tidak tersedia');
  }
  const raw = Array.isArray(json.data.songs) ? json.data.songs[0] : json.data.song || json.data;
  if (!raw || typeof raw !== 'object') {
    throw new Error('Data lagu kosong');
  }
  return normalizeSong({ ...raw, id: raw.id || id });
}

/**
 * Parse LRC formatted lyrics into sorted { time, text } array.
 * @param {string} lrcText
 */
export function parseLrc(lrcText) {
  if (!lrcText || typeof lrcText !== 'string') return [];
  const lines = lrcText.split(/\r?\n/);
  const parsed = [];
  const tagRegex = /\[(\d{1,3}):(\d{2})(?:[.:](\d{1,3}))?\]/g;
  const metaRegex =
    /^\[(ar|ti|al|au|by|offset|re|ve|length|verse|chorus|intro|outro|bridge|pre-chorus|post-chorus|hook|refrain|instrumental)(?::[^\]]*)?\]$/i;
  const inlineSectionRegex =
    /\[(verse|chorus|intro|outro|bridge|pre-chorus|post-chorus|hook|refrain)(?:\s+\d+)?\]/gi;

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed || metaRegex.test(trimmed)) continue;
    const matches = [...trimmed.matchAll(tagRegex)];
    if (matches.length === 0) continue;
    const text = trimmed
      .replace(tagRegex, '')
      .replace(inlineSectionRegex, '')
      .replace(/\s+/g, ' ')
      .trim();
    if (!text || /^\[.*\]$/.test(text)) continue;

    for (const m of matches) {
      const min = Number(m[1]) || 0;
      const sec = Number(m[2]) || 0;
      const fracRaw = m[3] || '0';
      const ms =
        fracRaw.length === 3 ? Number(fracRaw) / 1000 : Number(fracRaw.padEnd(2, '0')) / 100;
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
 * Find active lyric index based on current playback time.
 * @param {Array<{ time: number, text: string }>} lines
 * @param {number} currentTime
 */
export function findActiveLyricIndex(lines, currentTime) {
  if (!Array.isArray(lines) || lines.length === 0) return -1;
  const target = (Number(currentTime) || 0) + 0.25;
  let active = -1;
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].time <= target) {
      active = i;
    } else {
      break;
    }
  }
  return active;
}

/**
 * Clean song title/artist for accurate LRCLIB matching.
 * @param {string} rawTitle
 * @param {string} rawArtist
 */
function cleanTrackQuery(rawTitle, rawArtist) {
  const cleanTitle = String(rawTitle || '')
    .replace(
      /\s*[\(\[]\s*(?:slowed|reverb|lofi|sped\s*up|acoustic|live|radio\s*version|version|remix|from\s+["']?[^)\]]+["']?)\s*[\)\]]/gi,
      ''
    )
    .replace(/\s*[\(\[]?(?:feat\.?|ft\.?)\s+[^\)\]]+[\)\]]?/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
  const primaryArtist = getPrimaryArtistName(rawArtist);
  return {
    title: cleanTitle || String(rawTitle || '').trim(),
    artist: primaryArtist,
    query: [primaryArtist, cleanTitle || rawTitle].filter(Boolean).join(' ').trim(),
  };
}

/**
 * Fetch real lyrics via Trove's /api/lyrics (LRCLIB) with direct LRCLIB fallback.
 * @param {{ id: string, title: string, artist: string, duration?: number }} track
 * @param {{ signal?: AbortSignal }} [opts]
 */
export async function fetchTrackLyrics(track, { signal } = {}) {
  if (!track?.id) return { status: 'unavailable', lines: [], plainLines: [] };
  if (lyricsCache.has(track.id)) {
    return lyricsCache.get(track.id);
  }

  const { title, artist, query } = cleanTrackQuery(track.title, track.artist);
  if (!title && !query) {
    return { status: 'unavailable', lines: [], plainLines: [] };
  }

  let payload = null;
  try {
    if (typeof window !== 'undefined' && window.location?.origin) {
      const localUrl = new URL('/api/lyrics', window.location.origin);
      if (title) localUrl.searchParams.set('title', title);
      if (artist) localUrl.searchParams.set('artist', artist);
      if (query) localUrl.searchParams.set('q', query);
      if (track.duration > 0) {
        localUrl.searchParams.set('duration', String(Math.round(track.duration)));
      }
      const res = await fetch(localUrl.toString(), { signal });
      if (res.ok) {
        const json = await res.json();
        if (json && json.found) {
          payload = json;
        } else if (json && json.found === false) {
          const emptyRes = { status: 'unavailable', lines: [], plainLines: [], provider: json.provider };
          lyricsCache.set(track.id, emptyRes);
          return emptyRes;
        }
      }
    }
  } catch (err) {
    if (err?.name === 'AbortError') throw err;
  }

  // Fallback directly to LRCLIB search if local /api/lyrics did not respond
  if (!payload) {
    try {
      const directUrl = new URL(LRCLIB_DIRECT_SEARCH);
      directUrl.searchParams.set('q', query || title);
      const res = await fetch(directUrl.toString(), { signal });
      if (res.ok) {
        const arr = await res.json();
        const first = Array.isArray(arr)
          ? arr.find((x) => x && (x.syncedLyrics || x.plainLyrics || x.instrumental))
          : null;
        if (first) {
          payload = {
            instrumental: Boolean(first.instrumental),
            trackName: first.trackName || first.name || title,
            artistName: first.artistName || artist,
            syncedLyrics: first.syncedLyrics || '',
            plainLyrics: first.plainLyrics || '',
            provider: { name: 'LRCLIB', url: 'https://lrclib.net' },
          };
        }
      }
    } catch (err) {
      if (err?.name === 'AbortError') throw err;
    }
  }

  if (!payload) {
    return { status: 'unavailable', lines: [], plainLines: [] };
  }

  if (payload.instrumental && !payload.syncedLyrics && !payload.plainLyrics) {
    const res = {
      status: 'instrumental',
      lines: [],
      plainLines: [],
      matchedTrack: payload.trackName || title,
      matchedArtist: payload.artistName || artist,
      provider: payload.provider || { name: 'LRCLIB', url: 'https://lrclib.net' },
    };
    lyricsCache.set(track.id, res);
    return res;
  }

  const syncedLines = parseLrc(payload.syncedLyrics || '');
  if (syncedLines.length > 0) {
    const res = {
      status: 'synced',
      lines: syncedLines,
      plainLines: (payload.plainLyrics || '').split(/\r?\n/).filter(Boolean),
      matchedTrack: payload.trackName || title,
      matchedArtist: payload.artistName || artist,
      provider: payload.provider || { name: 'LRCLIB', url: 'https://lrclib.net' },
    };
    lyricsCache.set(track.id, res);
    return res;
  }

  const rawPlain = typeof payload.plainLyrics === 'string' ? payload.plainLyrics.trim() : '';
  if (rawPlain) {
    const res = {
      status: 'plain',
      lines: [],
      plainLines: rawPlain.split(/\r?\n/),
      matchedTrack: payload.trackName || title,
      matchedArtist: payload.artistName || artist,
      provider: payload.provider || { name: 'LRCLIB', url: 'https://lrclib.net' },
    };
    lyricsCache.set(track.id, res);
    return res;
  }

  return { status: 'unavailable', lines: [], plainLines: [] };
}

async function fetchWikiSummary(lang, title, signal) {
  const url = `https://${lang}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(
    title.replace(/ /g, '_')
  )}`;
  const res = await fetch(url, { signal });
  if (!res.ok) return null;
  const data = await res.json();
  if (!data || data.type === 'disambiguation') return null;
  if (
    MUSIC_HINT_RE.test(data.description || '') ||
    MUSIC_HINT_RE.test((data.extract || '').slice(0, 280))
  ) {
    return {
      lang,
      wikiTitle: data.title || title,
      description: data.description || '',
      extract: data.extract || '',
      image: data.originalimage?.source || data.thumbnail?.source || '',
      wikiUrl: data.content_urls?.desktop?.page || '',
    };
  }
  return null;
}

async function resolveWikipediaArtist(artistName, signal) {
  const clean = String(artistName || '').trim();
  if (!clean) return null;

  const candidates = [
    ['en', clean],
    ['id', clean],
    ['en', `${clean} (singer)`],
    ['en', `${clean} (band)`],
    ['en', `${clean} (musician)`],
    ['id', `${clean} (penyanyi)`],
  ];

  for (const [lang, title] of candidates) {
    try {
      const hit = await fetchWikiSummary(lang, title, signal);
      if (hit) return hit;
    } catch (err) {
      if (err?.name === 'AbortError') throw err;
    }
  }

  try {
    const searchUrl = `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(
      `intitle:"${clean}" (singer OR band OR musician OR rapper OR DJ)`
    )}&format=json&origin=*&srlimit=3`;
    const res = await fetch(searchUrl, { signal });
    if (res.ok) {
      const json = await res.json();
      for (const item of json?.query?.search || []) {
        const hit = await fetchWikiSummary('en', item.title, signal);
        if (hit) return hit;
      }
    }
  } catch (err) {
    if (err?.name === 'AbortError') throw err;
  }

  return null;
}

async function resolveItunesArtistAndTrack(artistName, trackTitle, signal) {
  try {
    const [aRes, tRes] = await Promise.allSettled([
      fetch(
        `https://itunes.apple.com/search?term=${encodeURIComponent(artistName)}&entity=musicArtist&limit=2`,
        { signal }
      ),
      trackTitle
        ? fetch(
            `https://itunes.apple.com/search?term=${encodeURIComponent(
              `${artistName} ${trackTitle}`
            )}&entity=song&limit=2`,
            { signal }
          )
        : Promise.resolve(null),
    ]);

    let genre = '';
    let appleArtistUrl = '';
    if (aRes.status === 'fulfilled' && aRes.value?.ok) {
      const aJson = await aRes.value.json();
      const first = aJson?.results?.[0];
      if (first) {
        genre = first.primaryGenreName || '';
        appleArtistUrl = first.artistLinkUrl || '';
      }
    }

    let releaseDate = '';
    let trackGenre = '';
    let collectionName = '';
    if (tRes.status === 'fulfilled' && tRes.value?.ok) {
      const tJson = await tRes.value.json();
      const firstSong = tJson?.results?.[0];
      if (firstSong) {
        trackGenre = firstSong.primaryGenreName || '';
        releaseDate = firstSong.releaseDate ? String(firstSong.releaseDate).slice(0, 10) : '';
        collectionName = firstSong.collectionName || '';
      }
    }

    return {
      genre: genre || trackGenre,
      appleArtistUrl,
      releaseDate,
      collectionName,
    };
  } catch (err) {
    if (err?.name === 'AbortError') throw err;
    return { genre: '', appleArtistUrl: '', releaseDate: '', collectionName: '' };
  }
}

/**
 * Fetch real artist bio, photo, genre, and related tracks from Wikipedia + iTunes + JioSaavn.
 * @param {string} artistName
 * @param {{ trackTitle?: string, signal?: AbortSignal }} [opts]
 */
export async function fetchArtistProfile(artistName, { trackTitle = '', signal } = {}) {
  const cleanName = getPrimaryArtistName(artistName) || String(artistName || '').trim();
  if (!cleanName) return null;

  const cacheKey = `${cleanName.toLowerCase()}::${trackTitle.toLowerCase()}`;
  if (artistCache.has(cacheKey)) {
    return artistCache.get(cacheKey);
  }

  const [wikiRes, itunesRes, songsRes] = await Promise.allSettled([
    resolveWikipediaArtist(cleanName, signal),
    resolveItunesArtistAndTrack(cleanName, trackTitle, signal),
    searchSongsApi(cleanName, { limit: 8, page: 1, signal }),
  ]);

  const wiki = wikiRes.status === 'fulfilled' ? wikiRes.value : null;
  const itunes = itunesRes.status === 'fulfilled' ? itunesRes.value : {};
  const artistSongs = songsRes.status === 'fulfilled' ? songsRes.value?.songs || [] : [];

  const profile = {
    name: cleanName,
    wikiTitle: wiki?.wikiTitle || cleanName,
    description: wiki?.description || '',
    extract: wiki?.extract || '',
    image: wiki?.image || artistSongs[0]?.thumbnail || '',
    wikiUrl: wiki?.wikiUrl || '',
    genre: itunes?.genre || '',
    releaseDate: itunes?.releaseDate || '',
    appleArtistUrl: itunes?.appleArtistUrl || '',
    topSongs: artistSongs,
  };

  artistCache.set(cacheKey, profile);
  return profile;
}
