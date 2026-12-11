import { sanitizeHttpUrl } from '../api.js';
import { searchMusic } from '../ytplay/search.js';
import { cleanTrackTitleForLyrics, fetchLyricsForTrack } from '../ytplay/lyrics.js';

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
      // UTF-16 with BOM or UTF-16BE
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
    pos += 1; // skip null
    if (pos >= bytes.length) return '';
    pos += 1; // skip picture type

    // Skip description (terminated by 1 or 2 zero bytes)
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
 * 100% client-side deterministic parsing (tanpa AI).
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

      // Extended header flag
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
      // Fallback langsung tanpa proxy jika blob/lokal atau static hosting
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
 * Lookup lirik (LRCLIB via YTPlay engine) + cover album (YTPlay dulu, fallback Pinterest) tanpa AI.
 * @param {{ title: string, artist: string, durationSeconds?: number, embeddedCoverUrl?: string }} meta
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
    };
  }

  const fakeTrackId = `local-mp3-${query.toLowerCase()}-${Math.round(meta.durationSeconds || 0)}`;

  const [lyricsOutcome, ytOutcome, pinOutcome] = await Promise.allSettled([
    fetchLyricsForTrack(
      {
        videoId: fakeTrackId,
        title,
        authorName: artist,
        durationSeconds: meta.durationSeconds || 0,
      },
      { signal }
    ),
    searchMusic(query, { signal, timeoutMs: 12000 }),
    searchPinterestAlbumCovers(query, { limit: 8, signal }),
  ]);

  const lyrics =
    lyricsOutcome.status === 'fulfilled' && lyricsOutcome.value
      ? lyricsOutcome.value
      : { status: 'unavailable', lines: [], plainLines: [] };

  const ytTracks = ytOutcome.status === 'fulfilled' && Array.isArray(ytOutcome.value) ? ytOutcome.value : [];
  const pinCovers = pinOutcome.status === 'fulfilled' && Array.isArray(pinOutcome.value) ? pinOutcome.value : [];

  /** @type {Array<{ url: string, title: string, source: string }>} */
  const covers = [];
  const seen = new Set();

  if (meta.embeddedCoverUrl) {
    seen.add(meta.embeddedCoverUrl);
    covers.push({
      url: meta.embeddedCoverUrl,
      title: `${title} (Tag MP3)`,
      source: 'Tag MP3',
    });
  }

  // Prioritas 1: YTPlay album/video thumbnail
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

  // Prioritas 2 / Fallback: Pinterest Search
  for (const p of pinCovers) {
    if (p.url && !seen.has(p.url)) {
      seen.add(p.url);
      covers.push(p);
    }
  }

  const ytBest = ytTracks[0] || null;
  const matchedTitle = lyrics.matchedTrack || ytBest?.title || title;
  const matchedArtist = lyrics.matchedArtist || ytBest?.authorName || artist || '';

  return {
    lyrics,
    covers,
    primaryCover: covers[0] || null,
    matchedTitle,
    matchedArtist,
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
