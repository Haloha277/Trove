import { sanitizeHttpUrl } from '../api.js';
import { searchMusic } from '../ytplay/search.js';
import {
  buildTimedLinesFromPlain,
  cleanTrackTitleForLyrics,
  fetchLyricsForTrack,
} from '../ytplay/lyrics.js';

const PINTEREST_SEARCH_URL = 'https://pinterest-search-api-tau.vercel.app/api/pinterest/search';

/**
 * Decode text bytes from ID3v2 frame payload.
 * @param {Uint8Array} bytes
 * @returns {string}
 */
function decodeId3Text(bytes) {
  if (!bytes || bytes.length < 2) return '';
  const encoding = bytes[0];
  const payload = bytes.subarray(1);
  try {
    if (encoding === 1 || encoding === 2) {
      const isLe = encoding === 1 && payload[0] === 0xff && payload[1] === 0xfe;
      const isBe = encoding === 1 && payload[0] === 0xfe && payload[1] === 0xff;
      const sliced = isLe || isBe ? payload.subarray(2) : payload;
      const decoder = new TextDecoder(isLe ? 'utf-16le' : 'utf-16be');
      return decoder.decode(sliced).replace(/\0+$/g, '').trim();
    }
    if (encoding === 3) {
      return new TextDecoder('utf-8').decode(payload).replace(/\0+$/g, '').trim();
    }
    return new TextDecoder('iso-8859-1').decode(payload).replace(/\0+$/g, '').trim();
  } catch {
    return '';
  }
}

/**
 * Parse ID3v2 APIC (embedded album art) frame into a Blob URL if present.
 * @param {Uint8Array} bytes
 * @returns {string}
 */
function parseApicPictureUrl(bytes) {
  if (!bytes || bytes.length < 10) return '';
  try {
    const encoding = bytes[0];
    let pos = 1;
    let mime = '';
    while (pos < bytes.length && bytes[pos] !== 0) {
      mime += String.fromCharCode(bytes[pos]);
      pos++;
    }
    pos += 1;
    if (pos >= bytes.length) return '';
    pos += 1;

    if (encoding === 1 || encoding === 2) {
      while (pos + 1 < bytes.length && !(bytes[pos] === 0 && bytes[pos + 1] === 0)) {
        pos += 2;
      }
      pos += 2;
    } else {
      while (pos < bytes.length && bytes[pos] !== 0) {
        pos++;
      }
      pos += 1;
    }

    if (pos >= bytes.length) return '';
    const imgBytes = bytes.subarray(pos);
    if (imgBytes.length < 16) return '';
    const safeMime = mime.startsWith('image/') ? mime : 'image/jpeg';
    const blob = new Blob([imgBytes], { type: safeMime });
    return URL.createObjectURL(blob);
  } catch {
    return '';
  }
}

/**
 * Parse basic ID3v2 tags (TIT2, TPE1, TALB, APIC) and clean filename fallback from an audio File.
 * @param {File} file
 * @returns {Promise<{ title: string, artist: string, album: string, query: string, embeddedCoverUrl: string }>}
 */
export async function inspectAudioFileMetadata(file) {
  const baseFilename = String(file?.name || 'Lagu Tanpa Judul')
    .replace(/\.[^.]+$/, '')
    .replace(/[_]+/g, ' ')
    .replace(/^\d{1,3}[\s.-]+/, '')
    .trim();

  const fallback = cleanTrackTitleForLyrics(baseFilename, '');
  let title = fallback.title || baseFilename;
  let artist = fallback.artist || '';
  let album = '';
  let embeddedCoverUrl = '';

  try {
    const sliceSize = Math.min(file.size, 512 * 1024);
    const buf = await file.slice(0, sliceSize).arrayBuffer();
    const view = new DataView(buf);
    const bytes = new Uint8Array(buf);

    if (bytes.length >= 10 && bytes[0] === 0x49 && bytes[1] === 0x44 && bytes[2] === 0x33) {
      const majorVer = bytes[3];
      const tagSize =
        ((bytes[6] & 0x7f) << 21) |
        ((bytes[7] & 0x7f) << 14) |
        ((bytes[8] & 0x7f) << 7) |
        (bytes[9] & 0x7f);

      const limit = Math.min(bytes.length, 10 + tagSize);
      let offset = 10;

      if (majorVer >= 3 && (bytes[5] & 0x40) !== 0 && offset + 4 <= limit) {
        const extSize =
          majorVer === 4
            ? ((bytes[offset] & 0x7f) << 21) |
              ((bytes[offset + 1] & 0x7f) << 14) |
              ((bytes[offset + 2] & 0x7f) << 7) |
              (bytes[offset + 3] & 0x7f)
            : view.getUint32(offset, false);
        offset += majorVer === 4 ? extSize : extSize + 4;
      }

      if (majorVer >= 3) {
        while (offset + 10 <= limit) {
          const frameId = String.fromCharCode(
            bytes[offset],
            bytes[offset + 1],
            bytes[offset + 2],
            bytes[offset + 3]
          );
          if (!/^[A-Z0-9]{4}$/.test(frameId)) break;

          const frameSize =
            majorVer === 4
              ? ((bytes[offset + 4] & 0x7f) << 21) |
                ((bytes[offset + 5] & 0x7f) << 14) |
                ((bytes[offset + 6] & 0x7f) << 7) |
                (bytes[offset + 7] & 0x7f)
              : view.getUint32(offset + 4, false);

          offset += 10;
          if (frameSize <= 0 || offset + frameSize > limit) break;

          const payload = bytes.subarray(offset, offset + frameSize);
          if (frameId === 'TIT2') {
            const val = decodeId3Text(payload);
            if (val) title = val;
          } else if (frameId === 'TPE1' || frameId === 'TPE2') {
            const val = decodeId3Text(payload);
            if (val && !artist) artist = val;
          } else if (frameId === 'TALB') {
            const val = decodeId3Text(payload);
            if (val) album = val;
          } else if (frameId === 'APIC' && !embeddedCoverUrl) {
            embeddedCoverUrl = parseApicPictureUrl(payload);
          }

          offset += frameSize;
        }
      }
    }
  } catch {
    // Fallback cleanly to filename metadata
  }

  const cleaned = cleanTrackTitleForLyrics(title, artist);
  return {
    title: cleaned.title || title || baseFilename,
    artist: cleaned.artist || artist,
    album,
    query: [cleaned.artist || artist, cleaned.title || title || baseFilename].filter(Boolean).join(' ').trim(),
    embeddedCoverUrl,
  };
}

/**
 * Cari gambar album melalui Pinterest Search API.
 * @param {string} query
 * @param {{ limit?: number, signal?: AbortSignal }} [opts]
 * @returns {Promise<Array<{ url: string, title: string, source: string }>>}
 */
export async function searchPinterestAlbumCovers(query, { limit = 8, signal } = {}) {
  const cleanQ = String(query || '').trim();
  if (!cleanQ) return [];
  const searchQ = `${cleanQ} album cover aesthetic`;
  const url = `${PINTEREST_SEARCH_URL}?query=${encodeURIComponent(searchQ)}&limit=${limit}`;

  const res = await fetch(url, {
    method: 'GET',
    headers: { Accept: 'application/json' },
    signal,
  });
  if (!res.ok) return [];
  const json = await res.json();
  const root = json && typeof json === 'object' ? json : {};
  const data = root.data && typeof root.data === 'object' ? root.data : root;
  const list = Array.isArray(data.images)
    ? data.images
    : Array.isArray(data.results)
      ? data.results
      : Array.isArray(root.images)
        ? root.images
        : [];

  const results = [];
  for (const item of list) {
    if (!item || typeof item !== 'object') continue;
    const imgUrl = sanitizeHttpUrl(item.image_url || item.url || item.src);
    if (!imgUrl) continue;
    results.push({
      url: imgUrl,
      title: typeof item.title === 'string' && item.title.trim() ? item.title.trim() : cleanQ,
      source: 'Pinterest',
    });
  }
  return results;
}

/**
 * Cari katalog lagu (gabungan iTunes Preview Audio + YTPlay Full Track) tanpa perlu upload MP3.
 * @param {string} query
 * @param {{ signal?: AbortSignal }} [opts]
 * @returns {Promise<Array<{
 *   id: string,
 *   title: string,
 *   artist: string,
 *   album: string,
 *   durationSeconds: number,
 *   previewUrl: string,
 *   ytVideoId: string,
 *   coverUrl: string,
 *   coverThumbUrl: string,
 *   source: string,
 * }>>}
 */
export async function searchSongsCatalog(query, { signal } = {}) {
  const cleanQ = String(query || '').trim();
  if (!cleanQ) return [];

  const localEndpoint =
    typeof window !== 'undefined' && window.location?.origin
      ? `/api/song-search?q=${encodeURIComponent(cleanQ)}`
      : `https://itunes.apple.com/search?term=${encodeURIComponent(cleanQ)}&media=music&entity=song&limit=12`;

  const [catalogRes, ytRes] = await Promise.allSettled([
    fetch(localEndpoint, { method: 'GET', headers: { Accept: 'application/json' }, signal }).then(async (r) => {
      if (!r.ok) return [];
      const j = await r.json();
      if (Array.isArray(j?.results)) return j.results;
      return [];
    }),
    searchMusic(cleanQ, { signal, timeoutMs: 12000 }),
  ]);

  const itunesItems = catalogRes.status === 'fulfilled' && Array.isArray(catalogRes.value) ? catalogRes.value : [];
  const ytTracks = ytRes.status === 'fulfilled' && Array.isArray(ytRes.value) ? ytRes.value : [];

  const normalizeKey = (s) =>
    String(s || '')
      .toLowerCase()
      .replace(/\(.*?\)|\[.*?\]/g, '')
      .replace(/[^a-z0-9\u00c0-\u024f\u3040-\u30ff\u4e00-\u9faf\uac00-\ud7af]/g, '');

  const combined = [];
  const seenKeys = new Set();

  for (const item of itunesItems) {
    const title = String(item.title || item.trackName || '').trim();
    const artist = String(item.artist || item.artistName || '').trim();
    if (!title || !artist) continue;
    const key = `${normalizeKey(artist)}::${normalizeKey(title)}`;
    if (seenKeys.has(key)) continue;
    seenKeys.add(key);

    // Cari video YouTube yang paling cocok untuk opsi Lagu Penuh
    const titleNorm = normalizeKey(title);
    const artistNorm = normalizeKey(artist);
    const matchedYt =
      ytTracks.find((y) => {
        const ytNorm = normalizeKey(y.title);
        return ytNorm.includes(titleNorm) && (ytNorm.includes(artistNorm) || normalizeKey(y.authorName).includes(artistNorm));
      }) ||
      ytTracks.find((y) => normalizeKey(y.title).includes(titleNorm)) ||
      null;

    combined.push({
      id: `itunes-${item.id || key}`,
      title,
      artist,
      album: String(item.album || '').trim(),
      durationSeconds: Number(item.durationSeconds) || matchedYt?.durationSeconds || 0,
      previewUrl: sanitizeHttpUrl(item.previewUrl) || '',
      ytVideoId: matchedYt?.videoId || '',
      coverUrl: sanitizeHttpUrl(item.coverUrl) || matchedYt?.thumbnail || '',
      coverThumbUrl: sanitizeHttpUrl(item.coverThumbUrl || item.coverUrl) || matchedYt?.thumbnail || '',
      source: item.previewUrl ? 'Audio + Lirik' : 'Katalog',
    });
  }

  for (const yt of ytTracks) {
    const cleaned = cleanTrackTitleForLyrics(yt.title, yt.authorName);
    const title = cleaned.title || yt.title;
    const artist = cleaned.artist || yt.authorName;
    const key = `${normalizeKey(artist)}::${normalizeKey(title)}`;
    if (seenKeys.has(key)) continue;
    seenKeys.add(key);

    combined.push({
      id: `yt-${yt.videoId}`,
      title,
      artist,
      album: '',
      durationSeconds: yt.durationSeconds || 0,
      previewUrl: '',
      ytVideoId: yt.videoId,
      coverUrl: sanitizeHttpUrl(yt.thumbnail) || '',
      coverThumbUrl: sanitizeHttpUrl(yt.thumbnail) || '',
      source: 'YouTube',
    });
  }

  return combined.slice(0, 14);
}

/**
 * Bungkus URL audio eksternal lewat /api/proxy-audio agar dapat diputar dan direkam ke Canvas WebM bebas CORS.
 * @param {string} rawUrl
 * @returns {string}
 */
export function buildProxiedAudioUrl(rawUrl) {
  if (!rawUrl) return '';
  if (rawUrl.startsWith('blob:') || rawUrl.startsWith('data:') || rawUrl.startsWith('/api/')) {
    return rawUrl;
  }
  return `/api/proxy-audio?url=${encodeURIComponent(rawUrl)}`;
}

/**
 * Load gambar eksternal lewat /api/proxy-image agar Canvas tetap aman (tidak tainted saat ekspor).
 * @param {string} srcUrl
 * @returns {Promise<HTMLImageElement | null>}
 */
export function loadCorsSafeImage(srcUrl) {
  if (!srcUrl) return Promise.resolve(null);
  const isLocal = srcUrl.startsWith('blob:') || srcUrl.startsWith('data:');
  const targetUrl = isLocal
    ? srcUrl
    : `/api/proxy-image?url=${encodeURIComponent(srcUrl)}`;

  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => {
      if (!isLocal) {
        const direct = new Image();
        direct.crossOrigin = 'anonymous';
        direct.onload = () => resolve(direct);
        direct.onerror = () => resolve(null);
        direct.src = srcUrl;
      } else {
        resolve(null);
      }
    };
    img.src = targetUrl;
  });
}

/**
 * Lookup lirik multi-provider + cover album (iTunes/YTPlay + Pinterest).
 * Jika hanya lirik teks biasa yang tersedia, otomatis buat perkiraan timing agar tetap bergerak per baris.
 * @param {{ title: string, artist: string, durationSeconds?: number, embeddedCoverUrl?: string, preferredCoverUrl?: string }} meta
 * @param {{ signal?: AbortSignal }} [opts]
 */
export async function resolveSongLyricsAndCovers(meta, { signal } = {}) {
  const title = String(meta?.title || '').trim();
  const artist = String(meta?.artist || '').trim();
  const query = [artist, title].filter(Boolean).join(' ').trim();
  if (!query) {
    return {
      lyrics: { status: 'unavailable', lines: [], plainLines: [] },
      covers: [],
      primaryCover: null,
      matchedTitle: title,
      matchedArtist: artist,
      previewAudioUrl: '',
      ytVideoId: '',
    };
  }

  const trackKey = `wq-${query.toLowerCase()}-${Math.round(meta.durationSeconds || 0)}`;
  const catalogUrl =
    typeof window !== 'undefined' && window.location?.origin
      ? `/api/song-search?q=${encodeURIComponent(query)}`
      : `https://itunes.apple.com/search?term=${encodeURIComponent(query)}&media=music&entity=song&limit=4`;

  const [lyricsOutcome, itunesOutcome, ytOutcome, pinOutcome] = await Promise.allSettled([
    fetchLyricsForTrack(
      {
        videoId: trackKey,
        title,
        authorName: artist,
        durationSeconds: meta.durationSeconds || 0,
      },
      { signal, bypassCache: true }
    ),
    fetch(catalogUrl, { method: 'GET', headers: { Accept: 'application/json' }, signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => (Array.isArray(j?.results) ? j.results : [])),
    searchMusic(query, { signal, timeoutMs: 12000 }),
    searchPinterestAlbumCovers(query, { limit: 6, signal }),
  ]);

  let lyrics =
    lyricsOutcome.status === 'fulfilled' && lyricsOutcome.value
      ? lyricsOutcome.value
      : { status: 'unavailable', lines: [], plainLines: [] };

  const itunesList = itunesOutcome.status === 'fulfilled' && Array.isArray(itunesOutcome.value) ? itunesOutcome.value : [];
  const ytTracks = ytOutcome.status === 'fulfilled' && Array.isArray(ytOutcome.value) ? ytOutcome.value : [];
  const pinCovers = pinOutcome.status === 'fulfilled' && Array.isArray(pinOutcome.value) ? pinOutcome.value : [];

  const itBest = itunesList[0] || null;
  const ytBest = ytTracks[0] || null;

  // Retry kedua memakai metadata bersih iTunes/YTPlay jika pencarian pertama belum menemukan lirik
  if (lyrics.status !== 'synced' && lyrics.status !== 'plain' && (itBest || ytBest)) {
    const retryTitle = itBest?.title || cleanTrackTitleForLyrics(ytBest?.title || title, ytBest?.authorName || artist).title;
    const retryArtist = itBest?.artist || cleanTrackTitleForLyrics(ytBest?.title || title, ytBest?.authorName || artist).artist;
    if (retryTitle && (retryTitle.toLowerCase() !== title.toLowerCase() || retryArtist.toLowerCase() !== artist.toLowerCase())) {
      try {
        const retryRes = await fetchLyricsForTrack(
          {
            videoId: `${trackKey}-retry`,
            title: retryTitle,
            authorName: retryArtist,
            durationSeconds: itBest?.durationSeconds || ytBest?.durationSeconds || meta.durationSeconds || 0,
          },
          { signal, bypassCache: true }
        );
        if (retryRes && (retryRes.status === 'synced' || retryRes.status === 'plain')) {
          lyrics = retryRes;
        }
      } catch {
        // abaikan error retry
      }
    }
  }

  // Jika lirik plain tersedia tanpa timestamp, buat auto-timing agar lirik tetap jalan berirama
  if (lyrics.status === 'plain' && Array.isArray(lyrics.plainLines) && lyrics.plainLines.length > 0) {
    const estDur = itBest?.durationSeconds || ytBest?.durationSeconds || meta.durationSeconds || 180;
    const autoLines = buildTimedLinesFromPlain(lyrics.plainLines, estDur);
    if (autoLines.length > 0) {
      lyrics = {
        ...lyrics,
        status: 'synced',
        isEstimatedTiming: true,
        lines: autoLines,
      };
    }
  }

  /** @type {Array<{ url: string, title: string, source: string }>} */
  const covers = [];
  const seen = new Set();

  if (meta.preferredCoverUrl) {
    seen.add(meta.preferredCoverUrl);
    covers.push({
      url: meta.preferredCoverUrl,
      title: `${title} (Dipilih)`,
      source: 'Dipilih',
    });
  }

  if (meta.embeddedCoverUrl && !seen.has(meta.embeddedCoverUrl)) {
    seen.add(meta.embeddedCoverUrl);
    covers.push({
      url: meta.embeddedCoverUrl,
      title: `${title} (Tag MP3)`,
      source: 'Tag MP3',
    });
  }

  for (const it of itunesList.slice(0, 3)) {
    const cUrl = sanitizeHttpUrl(it.coverUrl);
    if (cUrl && !seen.has(cUrl)) {
      seen.add(cUrl);
      covers.push({
        url: cUrl,
        title: it.title || title,
        source: 'Album Cover',
      });
    }
  }

  for (const t of ytTracks.slice(0, 4)) {
    if (t.thumbnail && !seen.has(t.thumbnail)) {
      seen.add(t.thumbnail);
      covers.push({
        url: t.thumbnail,
        title: t.title || title,
        source: 'YTPlay',
      });
    }
  }

  for (const p of pinCovers) {
    if (p.url && !seen.has(p.url)) {
      seen.add(p.url);
      covers.push(p);
    }
  }

  const matchedTitle = lyrics.matchedTrack || itBest?.title || ytBest?.title || title;
  const matchedArtist = lyrics.matchedArtist || itBest?.artist || ytBest?.authorName || artist || '';

  return {
    lyrics,
    covers,
    primaryCover: covers[0] || null,
    matchedTitle,
    matchedArtist,
    previewAudioUrl: sanitizeHttpUrl(itBest?.previewUrl) || '',
    ytVideoId: ytBest?.videoId || '',
    matchedDuration: Number(itBest?.durationSeconds || ytBest?.durationSeconds || meta.durationSeconds || 0),
  };
}

/**
 * Pilih MIME type terbaik yang didukung MediaRecorder browser untuk ekspor WebM.
 * @param {boolean} withAudio
 */
export function pickSupportedRecorderMime(withAudio) {
  if (typeof MediaRecorder === 'undefined') return '';
  const candidates = withAudio
    ? [
        'video/webm;codecs=vp9,opus',
        'video/webm;codecs=vp8,opus',
        'video/webm',
      ]
    : ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'];
  for (const mime of candidates) {
    if (typeof MediaRecorder.isTypeSupported !== 'function' || MediaRecorder.isTypeSupported(mime)) {
      return mime;
    }
  }
  return '';
}
