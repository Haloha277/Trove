import path from 'path';
import { yomi, type VideoServer } from '@iamglitch404/qtme';

// Ensure ESM runtime provides __dirname for qtme's internal WASM loader if undefined
if (typeof (globalThis as Record<string, unknown>).__dirname !== 'string') {
  (globalThis as Record<string, unknown>).__dirname = path.join(
    process.cwd(),
    'node_modules',
    '@iamglitch404',
    'qtme',
    'dist'
  );
}

export type StreamType = 'hls' | 'mp4';
export type AudioVariant = 'sub' | 'dub';

export interface StreamSubtitle {
  url: string;
  lang: string;
}

export interface StreamResult {
  url: string;
  type: StreamType;
  headers?: Record<string, string>;
  subtitles?: StreamSubtitle[];
  provider: string;
  intro?: { start: number; end: number };
  outro?: { start: number; end: number };
}

const PROVIDER_TIMEOUT_MS = 15_000;

function isValidHttpUrl(raw: unknown): raw is string {
  if (typeof raw !== 'string') return false;
  const trimmed = raw.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function sanitizeHeaders(rawHeaders: unknown): Record<string, string> | undefined {
  const out: Record<string, string> = {};
  if (rawHeaders && typeof rawHeaders === 'object' && !Array.isArray(rawHeaders)) {
    for (const [k, v] of Object.entries(rawHeaders as Record<string, unknown>)) {
      if (typeof v !== 'string' || !v.trim()) continue;
      const keyTrimmed = k.trim();
      const keyLower = keyTrimmed.toLowerCase();
      if (
        keyLower === 'referer' ||
        keyLower === 'origin' ||
        keyLower === 'user-agent' ||
        keyLower === 'cookie' ||
        keyLower === 'accept' ||
        keyLower === 'accept-language' ||
        keyLower.startsWith('x-')
      ) {
        out[keyTrimmed] = v.trim();
      }
    }
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

async function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeoutPromise = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => reject(new Error(`Provider timeout after ${ms}ms`)), ms);
  });
  try {
    return await Promise.race([promise, timeoutPromise]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

function mapQtmeServerToResult(server: VideoServer): StreamResult | null {
  if (server.type !== 'm3u8' && server.type !== 'mp4') return null;
  if (!isValidHttpUrl(server.streamUrl)) return null;

  const subtitles: StreamSubtitle[] = Array.isArray(server.subtitles)
    ? server.subtitles
        .filter((s) => isValidHttpUrl(s?.file))
        .map((s) => ({
          url: s.file.trim(),
          lang: (s.label || s.kind || 'Subtitle').trim(),
        }))
    : [];

  return {
    url: server.streamUrl.trim(),
    type: server.type === 'mp4' ? 'mp4' : 'hls',
    headers: sanitizeHeaders(server.headers),
    subtitles: subtitles.length > 0 ? subtitles : undefined,
    provider: server.name ? `qtme:${server.name}` : 'qtme',
    intro: server.intro,
    outro: server.outro,
  };
}

async function extractFromQtme(
  anilistId: number,
  episode: number,
  type: AudioVariant
): Promise<StreamResult[]> {
  try {
    const ep = await withTimeout(
      yomi.getEpisodeDetails(`/watch/${anilistId}/${episode}`),
      PROVIDER_TIMEOUT_MS
    );
    const servers = Array.isArray(ep?.servers) ? ep.servers : [];
    const desiredCategory = type.toUpperCase();

    const matchingCategory = servers.filter(
      (s) => (s.category || '').trim().toUpperCase() === desiredCategory
    );

    const mapped = matchingCategory
      .map(mapQtmeServerToResult)
      .filter((r): r is StreamResult => r !== null);

    // Prefer HLS (.m3u8) first, then MP4
    mapped.sort((a, b) => {
      if (a.type === b.type) return 0;
      return a.type === 'hls' ? -1 : 1;
    });

    return mapped;
  } catch {
    return [];
  }
}

/**
 * Extract all available direct video streams (HLS .m3u8 / .mp4) via @iamglitch404/qtme.
 */
export async function extractStreamCandidates(
  anilistId: number,
  episode: number,
  type: AudioVariant = 'sub'
): Promise<StreamResult[]> {
  if (!Number.isInteger(anilistId) || anilistId <= 0) return [];
  if (!Number.isInteger(episode) || episode <= 0) return [];
  const audioType: AudioVariant = type === 'dub' ? 'dub' : 'sub';

  return extractFromQtme(anilistId, episode, audioType);
}

/**
 * Primary direct stream extractor returning the highest-priority StreamResult or null.
 */
export async function extractStream(
  anilistId: number,
  episode: number,
  type: AudioVariant = 'sub'
): Promise<StreamResult | null> {
  const candidates = await extractStreamCandidates(anilistId, episode, type);
  return candidates[0] ?? null;
}
