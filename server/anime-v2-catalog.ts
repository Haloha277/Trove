import { yomi } from '@iamglitch404/qtme';

const ANILIST_GRAPHQL_URL = 'https://graphql.anilist.co';
const ANILIST_TIMEOUT_MS = 12_000;

export interface AnimeV2Card {
  id: number;
  title: string;
  romajiTitle: string;
  poster: string;
  banner: string;
  score: string;
  status: string;
  format: string;
  episodes: number | null;
  latestEpisode: number | null;
  seasonYear: number | null;
  genres: string[];
  studio: string;
}

export interface AnimeV2EpisodeItem {
  number: number;
  title: string;
  aired: string;
  filler: boolean;
}

export interface AnimeV2Detail extends AnimeV2Card {
  idMal: number | null;
  duration: number | null;
  season: string;
  synopsis: string[];
  episodesList: AnimeV2EpisodeItem[];
  recommendations: AnimeV2Card[];
}

interface AniListMediaRaw {
  id?: number;
  idMal?: number | null;
  title?: { english?: string | null; romaji?: string | null; native?: string | null };
  coverImage?: { extraLarge?: string | null; large?: string | null; medium?: string | null };
  bannerImage?: string | null;
  description?: string | null;
  episodes?: number | null;
  status?: string | null;
  format?: string | null;
  season?: string | null;
  seasonYear?: number | null;
  duration?: number | null;
  genres?: string[] | null;
  meanScore?: number | null;
  averageScore?: number | null;
  isAdult?: boolean | null;
  nextAiringEpisode?: { episode?: number | null } | null;
  studios?: { nodes?: Array<{ name?: string | null }> | null } | null;
  recommendations?: {
    nodes?: Array<{ mediaRecommendation?: AniListMediaRaw | null }> | null;
  } | null;
}

function cleanDescription(rawDesc: string | null | undefined): string[] {
  if (!rawDesc || typeof rawDesc !== 'string') return [];
  const text = rawDesc
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&#39;/g, "'")
    .trim();

  return text
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);
}

function formatStatusLabel(status: string | null | undefined): string {
  switch ((status || '').toUpperCase()) {
    case 'RELEASING':
      return 'Sedang Tayang';
    case 'FINISHED':
      return 'Tamat';
    case 'NOT_YET_RELEASED':
      return 'Belum Tayang';
    case 'CANCELLED':
      return 'Dibatalkan';
    case 'HIATUS':
      return 'Hiatus';
    default:
      return status || '';
  }
}

function mapMediaToCard(media: AniListMediaRaw): AnimeV2Card | null {
  if (!media || typeof media.id !== 'number' || media.isAdult) return null;
  const title =
    media.title?.english?.trim() ||
    media.title?.romaji?.trim() ||
    media.title?.native?.trim() ||
    `Anime #${media.id}`;
  const scoreNum = media.meanScore ?? media.averageScore ?? null;
  const latestEp =
    typeof media.nextAiringEpisode?.episode === 'number' && media.nextAiringEpisode.episode > 1
      ? media.nextAiringEpisode.episode - 1
      : media.episodes ?? null;

  return {
    id: media.id,
    title,
    romajiTitle: media.title?.romaji?.trim() || title,
    poster:
      media.coverImage?.extraLarge ||
      media.coverImage?.large ||
      media.coverImage?.medium ||
      media.bannerImage ||
      '',
    banner: media.bannerImage || media.coverImage?.extraLarge || media.coverImage?.large || '',
    score: typeof scoreNum === 'number' && scoreNum > 0 ? (scoreNum / 10).toFixed(1) : '',
    status: formatStatusLabel(media.status),
    format: media.format || '',
    episodes: typeof media.episodes === 'number' && media.episodes > 0 ? media.episodes : null,
    latestEpisode: typeof latestEp === 'number' && latestEp > 0 ? latestEp : null,
    seasonYear: typeof media.seasonYear === 'number' ? media.seasonYear : null,
    genres: Array.isArray(media.genres) ? media.genres.filter(Boolean) : [],
    studio: media.studios?.nodes?.[0]?.name?.trim() || '',
  };
}

async function queryAniList<T>(query: string, variables: Record<string, unknown>): Promise<T> {
  const res = await fetch(ANILIST_GRAPHQL_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({ query, variables }),
    signal: AbortSignal.timeout(ANILIST_TIMEOUT_MS),
  });

  if (!res.ok) {
    throw new Error(`AniList API merespons HTTP ${res.status}.`);
  }

  const json = (await res.json()) as { data?: T; errors?: Array<{ message?: string }> };
  if (!json.data) {
    throw new Error(json.errors?.[0]?.message || 'AniList tidak mengembalikan data.');
  }
  return json.data;
}

export async function getAnimeV2Home(): Promise<{ trending: AnimeV2Card[]; popular: AnimeV2Card[] }> {
  const gql = `
    query {
      trending: Page(page: 1, perPage: 16) {
        media(type: ANIME, sort: TRENDING_DESC, isAdult: false) {
          id idMal title { english romaji native }
          coverImage { extraLarge large } bannerImage
          episodes status format seasonYear genres meanScore isAdult
          nextAiringEpisode { episode }
          studios(isMain: true) { nodes { name } }
        }
      }
      popular: Page(page: 1, perPage: 16) {
        media(type: ANIME, status: RELEASING, sort: POPULARITY_DESC, isAdult: false) {
          id idMal title { english romaji native }
          coverImage { extraLarge large } bannerImage
          episodes status format seasonYear genres meanScore isAdult
          nextAiringEpisode { episode }
          studios(isMain: true) { nodes { name } }
        }
      }
    }
  `;

  try {
    const data = await queryAniList<{
      trending?: { media?: AniListMediaRaw[] };
      popular?: { media?: AniListMediaRaw[] };
    }>(gql, {});

    const trending = (data.trending?.media ?? [])
      .map(mapMediaToCard)
      .filter((x): x is AnimeV2Card => x !== null);
    const popular = (data.popular?.media ?? [])
      .map(mapMediaToCard)
      .filter((x): x is AnimeV2Card => x !== null);

    if (trending.length > 0 || popular.length > 0) {
      return { trending, popular };
    }
  } catch {
    // Fallback to qtme yomi.getHomePageData below
  }

  const fallback = await yomi.getHomePageData();
  const mapFallback = (items: Array<{ id: string; title: string; image?: string; score?: string; status?: string; type?: string; genres?: string[] }>): AnimeV2Card[] =>
    items
      .map((item): AnimeV2Card | null => {
        const numId = Number(item.id);
        if (!Number.isInteger(numId) || numId <= 0) return null;
        return {
          id: numId,
          title: item.title,
          romajiTitle: item.title,
          poster: item.image || '',
          banner: item.image || '',
          score: item.score && item.score !== 'N/A' ? item.score : '',
          status: formatStatusLabel(item.status),
          format: item.type || '',
          episodes: null,
          latestEpisode: null,
          seasonYear: null,
          genres: Array.isArray(item.genres) ? item.genres : [],
          studio: '',
        };
      })
      .filter((x): x is AnimeV2Card => x !== null);

  return {
    trending: mapFallback(fallback.trending?.weekly ?? []),
    popular: mapFallback(fallback.popular ?? []),
  };
}

export async function searchAnimeV2(queryText: string, page = 1): Promise<{
  items: AnimeV2Card[];
  hasNextPage: boolean;
}> {
  const clean = queryText.trim();
  if (!clean) return { items: [], hasNextPage: false };

  const gql = `
    query ($search: String, $page: Int) {
      Page(page: $page, perPage: 20) {
        pageInfo { hasNextPage }
        media(search: $search, type: ANIME, sort: SEARCH_MATCH, isAdult: false) {
          id idMal title { english romaji native }
          coverImage { extraLarge large } bannerImage
          episodes status format seasonYear genres meanScore isAdult
          nextAiringEpisode { episode }
          studios(isMain: true) { nodes { name } }
        }
      }
    }
  `;

  try {
    const data = await queryAniList<{
      Page?: { pageInfo?: { hasNextPage?: boolean }; media?: AniListMediaRaw[] };
    }>(gql, { search: clean, page });

    const items = (data.Page?.media ?? [])
      .map(mapMediaToCard)
      .filter((x): x is AnimeV2Card => x !== null);
    return {
      items,
      hasNextPage: Boolean(data.Page?.pageInfo?.hasNextPage),
    };
  } catch {
    const fallback = await yomi.search({ query: clean, page });
    const items = (fallback.data ?? [])
      .map((item): AnimeV2Card | null => {
        const numId = Number(item.id);
        if (!Number.isInteger(numId) || numId <= 0) return null;
        return {
          id: numId,
          title: item.title,
          romajiTitle: item.title,
          poster: item.image || '',
          banner: item.image || '',
          score: item.score && item.score !== 'N/A' ? item.score : '',
          status: formatStatusLabel(item.status),
          format: item.type || '',
          episodes: null,
          latestEpisode: null,
          seasonYear: null,
          genres: Array.isArray(item.genres) ? item.genres : [],
          studio: '',
        };
      })
      .filter((x): x is AnimeV2Card => x !== null);
    return { items, hasNextPage: Boolean(fallback.hasNextPage) };
  }
}

export async function getAnimeV2Detail(anilistId: number): Promise<AnimeV2Detail | null> {
  const gql = `
    query ($id: Int) {
      Media(id: $id, type: ANIME, isAdult: false) {
        id idMal
        title { english romaji native }
        coverImage { extraLarge large }
        bannerImage
        description(asHtml: false)
        episodes status format season seasonYear duration genres meanScore isAdult
        nextAiringEpisode { episode }
        studios(isMain: true) { nodes { name } }
        recommendations(sort: RATING_DESC, page: 1, perPage: 8) {
          nodes {
            mediaRecommendation {
              id title { english romaji native }
              coverImage { extraLarge large } bannerImage
              episodes status format seasonYear genres meanScore isAdult
            }
          }
        }
      }
    }
  `;

  const data = await queryAniList<{ Media?: AniListMediaRaw | null }>(gql, { id: anilistId });
  const media = data.Media;
  if (!media) return null;

  const base = mapMediaToCard(media);
  if (!base) return null;

  const totalCount =
    base.episodes ??
    base.latestEpisode ??
    (media.status === 'NOT_YET_RELEASED' ? 0 : 12);
  const safeCount = Math.max(0, Math.min(totalCount, 2000));

  const jikanMap = new Map<number, AnimeV2EpisodeItem>();
  if (typeof media.idMal === 'number' && media.idMal > 0 && safeCount > 0) {
    try {
      const jikanRes = await fetch(`https://api.jikan.moe/v4/anime/${media.idMal}/episodes?page=1`, {
        headers: { Accept: 'application/json' },
        signal: AbortSignal.timeout(3500),
      });
      if (jikanRes.ok) {
        const jikanJson = (await jikanRes.json()) as {
          data?: Array<{ mal_id?: number; title?: string; aired?: string; filler?: boolean }>;
        };
        for (const ep of jikanJson.data ?? []) {
          if (typeof ep.mal_id !== 'number') continue;
          jikanMap.set(ep.mal_id, {
            number: ep.mal_id,
            title: ep.title?.trim() || `Episode ${ep.mal_id}`,
            aired: ep.aired ? ep.aired.slice(0, 10) : '',
            filler: Boolean(ep.filler),
          });
        }
      }
    } catch {
      // Jikan enrichment is optional; continue with generated numbered episodes
    }
  }

  const effectiveCount = Math.max(safeCount, jikanMap.size);
  const episodesList: AnimeV2EpisodeItem[] = [];
  for (let i = 1; i <= effectiveCount; i++) {
    const jikanEp = jikanMap.get(i);
    episodesList.push(
      jikanEp ?? {
        number: i,
        title: `Episode ${i}`,
        aired: '',
        filler: false,
      }
    );
  }

  const recommendations = (media.recommendations?.nodes ?? [])
    .map((n) => (n?.mediaRecommendation ? mapMediaToCard(n.mediaRecommendation) : null))
    .filter((x): x is AnimeV2Card => x !== null);

  return {
    ...base,
    idMal: media.idMal ?? null,
    duration: typeof media.duration === 'number' ? media.duration : null,
    season: [media.season, media.seasonYear].filter(Boolean).join(' '),
    synopsis: cleanDescription(media.description),
    episodesList,
    recommendations,
  };
}
