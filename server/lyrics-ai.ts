import { GoogleGenAI } from '@google/genai';
import { createHash } from 'crypto';

export interface LyricLanguageOption {
  code: string;
  label: string;
  nativeLabel: string;
  gtCode: string;
}

export const SUPPORTED_LYRIC_LANGUAGES: LyricLanguageOption[] = [
  { code: 'id', label: 'Indonesia', nativeLabel: 'Bahasa Indonesia', gtCode: 'id' },
  { code: 'en', label: 'English', nativeLabel: 'English', gtCode: 'en' },
  { code: 'jv', label: 'Jawa', nativeLabel: 'Basa Jawa', gtCode: 'jw' },
  { code: 'su', label: 'Sunda', nativeLabel: 'Basa Sunda', gtCode: 'su' },
  { code: 'ms', label: 'Melayu', nativeLabel: 'Bahasa Melayu', gtCode: 'ms' },
  { code: 'ja', label: 'Jepang', nativeLabel: '日本語', gtCode: 'ja' },
  { code: 'ko', label: 'Korea', nativeLabel: '한국어', gtCode: 'ko' },
  { code: 'ar', label: 'Arab', nativeLabel: 'العربية', gtCode: 'ar' },
  { code: 'es', label: 'Spanyol', nativeLabel: 'Español', gtCode: 'es' },
  { code: 'fr', label: 'Prancis', nativeLabel: 'Français', gtCode: 'fr' },
  { code: 'de', label: 'Jerman', nativeLabel: 'Deutsch', gtCode: 'de' },
  { code: 'zh-CN', label: 'Mandarin', nativeLabel: '简体中文', gtCode: 'zh-CN' },
];

export interface SongMeaningResult {
  headline: string;
  summary: string;
  themes: string[];
  emotionalTone: string;
  storyAndContext: string;
  keyLines: Array<{ lyric: string; explanation: string }>;
  provider: 'gemini' | 'wikipedia';
  wikiUrl?: string;
}

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

const CACHE_TTL_MS = 6 * 60 * 60 * 1000;
const translateCache = new Map<string, CacheEntry<{ translations: string[]; provider: 'gemini' | 'google-translate' }>>();
const meaningCache = new Map<string, CacheEntry<SongMeaningResult>>();

function getCached<T>(map: Map<string, CacheEntry<T>>, key: string): T | null {
  const hit = map.get(key);
  if (!hit) return null;
  if (Date.now() > hit.expiresAt) {
    map.delete(key);
    return null;
  }
  return hit.value;
}

function setCached<T>(map: Map<string, CacheEntry<T>>, key: string, value: T, maxEntries = 350): void {
  if (map.size >= maxEntries) {
    const oldestKey = map.keys().next().value;
    if (oldestKey) map.delete(oldestKey);
  }
  map.set(key, { value, expiresAt: Date.now() + CACHE_TTL_MS });
}

export function resolveLanguageOption(code: string): LyricLanguageOption {
  const norm = String(code || 'id').trim();
  return (
    SUPPORTED_LYRIC_LANGUAGES.find(
      (l) => l.code.toLowerCase() === norm.toLowerCase() || l.gtCode.toLowerCase() === norm.toLowerCase()
    ) || SUPPORTED_LYRIC_LANGUAGES[0]
  );
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function isNonTranslatableLine(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed) return true;
  if (/^[♪♫•.\-_\s\[\]()]+$/.test(trimmed)) return true;
  if (/^\[(intro|outro|chorus|verse|bridge|instrumental|music|solo|interlude|pre-chorus).*\]$/i.test(trimmed)) {
    return true;
  }
  return false;
}

async function translateViaGooglePublicApi(lines: string[], gtCode: string): Promise<string[]> {
  const result = new Array<string>(lines.length).fill('');
  const activeIndices: number[] = [];

  for (let i = 0; i < lines.length; i++) {
    if (isNonTranslatableLine(lines[i])) {
      result[i] = lines[i];
    } else {
      activeIndices.push(i);
    }
  }

  if (activeIndices.length === 0) return result;

  // Batch up to ~18 lines or 1600 chars per request using a numbered bracket marker that survives translation
  const batches: number[][] = [];
  let currentBatch: number[] = [];
  let currentLen = 0;

  for (const idx of activeIndices) {
    const clean = lines[idx].replace(/[\r\n]+/g, ' ').trim();
    if (currentBatch.length >= 18 || (currentBatch.length > 0 && currentLen + clean.length > 1500)) {
      batches.push(currentBatch);
      currentBatch = [];
      currentLen = 0;
    }
    currentBatch.push(idx);
    currentLen += clean.length + 12;
  }
  if (currentBatch.length > 0) batches.push(currentBatch);

  const translateSingleLine = async (text: string): Promise<string> => {
    const url = new URL('https://translate.googleapis.com/translate_a/single');
    url.searchParams.set('client', 'gtx');
    url.searchParams.set('sl', 'auto');
    url.searchParams.set('tl', gtCode);
    url.searchParams.set('dt', 't');
    url.searchParams.set('q', text);
    const res = await fetch(url.toString(), {
      method: 'GET',
      signal: AbortSignal.timeout(9000),
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) throw new Error(`Translate HTTP ${res.status}`);
    const data = (await res.json()) as unknown;
    if (!Array.isArray(data) || !Array.isArray(data[0])) return text;
    return (data[0] as unknown[])
      .map((seg) => (Array.isArray(seg) && typeof seg[0] === 'string' ? seg[0] : ''))
      .join('')
      .trim();
  };

  await Promise.all(
    batches.map(async (batch) => {
      const joined = batch.map((idx) => lines[idx].replace(/[\r\n]+/g, ' ').trim()).join('\n');
      const url = new URL('https://translate.googleapis.com/translate_a/single');
      url.searchParams.set('client', 'gtx');
      url.searchParams.set('sl', 'auto');
      url.searchParams.set('tl', gtCode);
      url.searchParams.set('dt', 't');
      url.searchParams.set('q', joined);

      const res = await fetch(url.toString(), {
        method: 'GET',
        signal: AbortSignal.timeout(8500),
        headers: { Accept: 'application/json' },
      });

      if (!res.ok) {
        throw new Error(`Layanan terjemahan merespons HTTP ${res.status}.`);
      }

      const data = (await res.json()) as unknown;
      const translatedJoined =
        Array.isArray(data) && Array.isArray(data[0])
          ? (data[0] as unknown[])
              .map((seg) => (Array.isArray(seg) && typeof seg[0] === 'string' ? seg[0] : ''))
              .join('')
          : '';

      const splitLines = translatedJoined.split(/\r?\n/).map((s) => s.trim());

      if (splitLines.length === batch.length) {
        batch.forEach((origIdx, pos) => {
          result[origIdx] = splitLines[pos] || lines[origIdx];
        });
      } else {
        const perLine = await Promise.all(
          batch.map((origIdx) =>
            translateSingleLine(lines[origIdx].replace(/[\r\n]+/g, ' ').trim()).catch(
              () => lines[origIdx]
            )
          )
        );
        batch.forEach((origIdx, pos) => {
          result[origIdx] = perLine[pos] || lines[origIdx];
        });
      }
    })
  );

  return result;
}

export async function translateLyricLines(params: {
  title: string;
  artist: string;
  lines: string[];
  targetLang: string;
}): Promise<{
  translations: string[];
  targetLang: string;
  languageName: string;
  provider: 'gemini' | 'google-translate';
}> {
  const lang = resolveLanguageOption(params.targetLang);
  const cleanLines = params.lines.slice(0, 260).map((l) => String(l ?? '').slice(0, 320));
  const title = (params.title || '').trim().slice(0, 160);
  const artist = (params.artist || '').trim().slice(0, 140);

  const hash = createHash('sha1')
    .update(`${lang.code}\n${title.toLowerCase()}\n${artist.toLowerCase()}\n${cleanLines.join('\n')}`)
    .digest('hex');

  const cached = getCached(translateCache, hash);
  if (cached) {
    return {
      translations: cached.translations,
      targetLang: lang.code,
      languageName: lang.label,
      provider: cached.provider,
    };
  }

  try {
    const translations = await translateViaGooglePublicApi(cleanLines, lang.gtCode);
    const entry = { translations, provider: 'google-translate' as const };
    setCached(translateCache, hash, entry);
    return {
      ...entry,
      targetLang: lang.code,
      languageName: lang.label,
    };
  } catch (err) {
    const ai = getGeminiClient();
    if (ai) {
      const CHUNK_SIZE = 45;
      const result = [...cleanLines];
      const activeIndices: number[] = [];
      for (let i = 0; i < cleanLines.length; i++) {
        if (!isNonTranslatableLine(cleanLines[i])) activeIndices.push(i);
      }
      const chunks: number[][] = [];
      for (let offset = 0; offset < activeIndices.length; offset += CHUNK_SIZE) {
        chunks.push(activeIndices.slice(offset, offset + CHUNK_SIZE));
      }
      await Promise.all(
        chunks.map(async (chunkIndices) => {
          const payloadLines = chunkIndices.map((idx, pos) => ({ i: pos, text: cleanLines[idx] }));
          const interaction = await ai.interactions.create({
            model: 'gemini-4-hydrogen',
            store: false,
            system_instruction: `Translate every lyric line naturally into ${lang.nativeLabel} (${lang.label}). Return strictly one string per input line in exact order.`,
            input: JSON.stringify({ title, artist, targetLanguage: lang.label, lines: payloadLines }),
            response_format: {
              type: 'text',
              mime_type: 'application/json',
              schema: {
                type: 'object',
                properties: { translations: { type: 'array', items: { type: 'string' } } },
                required: ['translations'],
              },
            },
          });
          const parsed = JSON.parse(interaction.output_text || '') as { translations?: unknown };
          const translations = parsed.translations;
          if (!Array.isArray(translations) || translations.length !== chunkIndices.length) {
            throw new Error('Gemini translation length mismatch');
          }
          chunkIndices.forEach((origIdx, pos) => {
            const val = translations[pos];
            result[origIdx] = typeof val === 'string' && val.trim() ? val.trim() : cleanLines[origIdx];
          });
        })
      );
      const entry = { translations: result, provider: 'gemini' as const };
      setCached(translateCache, hash, entry);
      return { ...entry, targetLang: lang.code, languageName: lang.label };
    }
    throw err;
  }
}

async function fetchWikipediaSongSummary(
  title: string,
  artist: string
): Promise<{ extract: string; url: string; pageTitle: string } | null> {
  const cleanTitle = title.replace(/\([^)]*\)|\[[^\]]*\]/g, '').trim();
  const cleanArtist = artist.split(/,|&|feat\.|ft\./i)[0]?.trim() || '';
  if (!cleanTitle) return null;

  const searchTerms = [
    cleanArtist ? `"${cleanTitle}" ${cleanArtist} song` : `"${cleanTitle}" song`,
    cleanArtist ? `${cleanTitle} ${cleanArtist} lagu` : `${cleanTitle} lagu`,
  ];

  const endpoints = [
    { lang: 'en', query: searchTerms[0] },
    { lang: 'id', query: searchTerms[1] },
  ];

  for (const ep of endpoints) {
    try {
      const searchUrl = new URL(`https://${ep.lang}.wikipedia.org/w/api.php`);
      searchUrl.searchParams.set('action', 'query');
      searchUrl.searchParams.set('list', 'search');
      searchUrl.searchParams.set('srsearch', ep.query);
      searchUrl.searchParams.set('srlimit', '3');
      searchUrl.searchParams.set('format', 'json');
      const sRes = await fetch(searchUrl.toString(), {
        signal: AbortSignal.timeout(3500),
        headers: { 'User-Agent': 'TroveMusic/1.0' },
      });
      if (!sRes.ok) continue;
      const sData = (await sRes.json()) as {
        query?: { search?: Array<{ title?: string; snippet?: string }> };
      };
      const hits = sData.query?.search || [];
      const titleLower = cleanTitle.toLowerCase();
      const artistLower = cleanArtist.toLowerCase();

      const match = hits.find((h) => {
        const t = (h.title || '').toLowerCase();
        const snip = (h.snippet || '').toLowerCase();
        const hasTitle = t.includes(titleLower) || snip.includes(titleLower);
        const isSongArticle =
          t.includes('song') ||
          t.includes('lagu') ||
          snip.includes('song') ||
          snip.includes('single') ||
          snip.includes('lagu') ||
          (artistLower ? snip.includes(artistLower) : false);
        return hasTitle && isSongArticle;
      });

      if (!match?.title) continue;

      const sumUrl = `https://${ep.lang}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(match.title)}`;
      const sumRes = await fetch(sumUrl, {
        signal: AbortSignal.timeout(3500),
        headers: { 'User-Agent': 'TroveMusic/1.0' },
      });
      if (!sumRes.ok) continue;
      const sumData = (await sumRes.json()) as {
        extract?: string;
        content_urls?: { desktop?: { page?: string } };
      };
      if (sumData.extract && sumData.extract.trim().length > 60) {
        return {
          extract: sumData.extract.trim(),
          url: sumData.content_urls?.desktop?.page || '',
          pageTitle: match.title,
        };
      }
    } catch {
      // Non-fatal lookup
    }
  }

  return null;
}

export async function generateSongMeaning(params: {
  title: string;
  artist: string;
  album?: string;
  lyricsText?: string;
  targetLang?: string;
}): Promise<SongMeaningResult> {
  const lang = resolveLanguageOption(params.targetLang || 'id');
  const title = (params.title || '').trim().slice(0, 160);
  const artist = (params.artist || '').trim().slice(0, 140);
  const album = (params.album || '').trim().slice(0, 140);
  const lyricsSnippet = (params.lyricsText || '').trim().slice(0, 4200);

  const cacheKey = createHash('sha1')
    .update(`${lang.code}\n${title.toLowerCase()}\n${artist.toLowerCase()}\n${lyricsSnippet.slice(0, 400)}`)
    .digest('hex');

  const cached = getCached(meaningCache, cacheKey);
  if (cached) return cached;

  const wikiPromise = fetchWikipediaSongSummary(title, artist);
  const ai = getGeminiClient();

  const wiki = await wikiPromise;

  if (ai) {
    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-4-hydrogen',
        store: false,
        system_instruction:
          `You are a thoughtful music critic and lyric analyst (like Genius Behind the Lyrics / Spotify Song Meaning). ` +
          `Explain the meaning, emotional narrative, and figurative imagery of the song clearly in ${lang.nativeLabel} (${lang.label}). ` +
          `Be grounded in the provided lyrics and optional Wikipedia reference. Never invent fake interviews, release years, or chart facts not present in the provided context.`,
        input: JSON.stringify({
          title,
          artist,
          album: album || undefined,
          wikipediaContext: wiki ? `${wiki.pageTitle}: ${wiki.extract}` : undefined,
          lyrics: lyricsSnippet || '(Lyrics not provided — analyze based on known title/artist and available context, and note if lyrics were unavailable)',
          outputLanguage: `${lang.nativeLabel} (${lang.label})`,
        }),
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              headline: { type: 'string' },
              summary: { type: 'string' },
              themes: { type: 'array', items: { type: 'string' } },
              emotionalTone: { type: 'string' },
              storyAndContext: { type: 'string' },
              keyLines: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    lyric: { type: 'string' },
                    explanation: { type: 'string' },
                  },
                  required: ['lyric', 'explanation'],
                },
              },
            },
            required: ['headline', 'summary', 'themes', 'emotionalTone', 'storyAndContext', 'keyLines'],
          },
        },
      });

      const parsed = JSON.parse(interaction.output_text || '') as Partial<SongMeaningResult>;
      if (parsed.summary && parsed.headline) {
        const result: SongMeaningResult = {
          headline: String(parsed.headline).trim(),
          summary: String(parsed.summary).trim(),
          themes: Array.isArray(parsed.themes)
            ? parsed.themes.filter((t): t is string => typeof t === 'string' && t.trim().length > 0).slice(0, 5)
            : [],
          emotionalTone: String(parsed.emotionalTone || '').trim(),
          storyAndContext: String(parsed.storyAndContext || '').trim(),
          keyLines: Array.isArray(parsed.keyLines)
            ? parsed.keyLines
                .filter(
                  (k): k is { lyric: string; explanation: string } =>
                    Boolean(k && typeof k.lyric === 'string' && typeof k.explanation === 'string')
                )
                .slice(0, 5)
            : [],
          provider: 'gemini',
          wikiUrl: wiki?.url || undefined,
        };
        setCached(meaningCache, cacheKey, result);
        return result;
      }
    } catch {
      // Fall through to Wikipedia fallback if available
    }
  }

  if (wiki) {
    let summaryText = wiki.extract;
    if (lang.gtCode !== 'en') {
      try {
        const [translated] = await translateViaGooglePublicApi([wiki.extract], lang.gtCode);
        if (translated) summaryText = translated;
      } catch {
        // Keep original Wikipedia extract
      }
    }

    const result: SongMeaningResult = {
      headline: `${title}${artist ? ` — ${artist}` : ''}`,
      summary: summaryText,
      themes: [album ? `Album: ${album}` : 'Konteks Lagu'].filter(Boolean),
      emotionalTone: 'Ringkasan ensiklopedia lagu dari Wikipedia.',
      storyAndContext: `Diambil dari artikel Wikipedia "${wiki.pageTitle}".`,
      keyLines: [],
      provider: 'wikipedia',
      wikiUrl: wiki.url || undefined,
    };
    setCached(meaningCache, cacheKey, result);
    return result;
  }

  throw new Error('Analisis makna lagu belum tersedia untuk lagu ini saat ini.');
}
