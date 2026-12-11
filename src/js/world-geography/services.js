/**
 * World Geography — Data Services Layer
 * Base API: https://trove-world-geography-api.vercel.app
 * Encyclopedic & Factual Dossier Layer: Wikipedia/WikiScope + Wikidata Open Data
 */

const BASE_URL = 'https://trove-world-geography-api.vercel.app';
const WIKISCOPE_URL = 'https://trove-wikiscope-api-8237.vercel.app';
const WIKIDATA_API = 'https://www.wikidata.org/w/api.php';
const TIMEOUT_MS = 16000;

/** @type {Map<string, { expiresAt: number, data: any }>} */
const cache = new Map();

async function fetchJsonAbsolute(urlStr, { ttlMs = 180000, signal } = {}) {
  if (ttlMs > 0) {
    const hit = cache.get(urlStr);
    if (hit && Date.now() < hit.expiresAt) return hit.data;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  const onAbort = () => controller.abort();
  signal?.addEventListener('abort', onAbort, { once: true });

  try {
    const res = await fetch(urlStr, {
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    const json = await res.json().catch(() => null);
    if (!res.ok || !json) {
      throw new Error(`HTTP ${res.status}`);
    }
    if (ttlMs > 0) {
      cache.set(urlStr, { expiresAt: Date.now() + ttlMs, data: json });
    }
    return json;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', onAbort);
  }
}

async function requestJson(path, params = {}, { ttlMs = 120000, signal } = {}) {
  const url = new URL(path, BASE_URL);
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && String(v).trim() !== '') {
      url.searchParams.set(k, String(v).trim());
    }
  });
  const key = url.toString();

  if (ttlMs > 0) {
    const hit = cache.get(key);
    if (hit && Date.now() < hit.expiresAt) {
      return hit.data;
    }
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  const onAbort = () => controller.abort();
  signal?.addEventListener('abort', onAbort, { once: true });

  try {
    const res = await fetch(key, {
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    const json = await res.json().catch(() => null);
    if (!res.ok || !json || json.ok === false) {
      const msg =
        json?.error?.message ||
        json?.message ||
        `Permintaan ke World Geography API gagal (HTTP ${res.status}).`;
      throw new Error(msg);
    }
    if (ttlMs > 0) {
      cache.set(key, { expiresAt: Date.now() + ttlMs, data: json });
    }
    return json;
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw new Error('Permintaan data geografi dibatalkan atau melewati batas waktu.');
    }
    throw err instanceof Error ? err : new Error('Gagal menghubungi World Geography API.');
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', onAbort);
  }
}

export const countryService = {
  async list({ page = 1, perPage = 250, region = '', incomeLevel = '' } = {}, signal) {
    return requestJson(
      '/api/countries',
      { page, perPage, region, incomeLevel },
      { ttlMs: 300000, signal }
    );
  },
  async search(q, signal) {
    return requestJson('/api/countries/search', { q }, { ttlMs: 120000, signal });
  },
  async detail(code, signal) {
    return requestJson(`/api/countries/${encodeURIComponent(code)}`, {}, { ttlMs: 300000, signal });
  },
  async compare(codes, signal) {
    return requestJson(
      '/api/countries/compare',
      { codes: codes.join(',') },
      { ttlMs: 180000, signal }
    );
  },
};

export const geographyService = {
  async regions(signal) {
    return requestJson('/api/regions', {}, { ttlMs: 600000, signal });
  },
};

export const locationSearchService = {
  async search(q, limit = 12, signal) {
    return requestJson('/api/geo/search', { q, limit }, { ttlMs: 120000, signal });
  },
};

export const indicatorService = {
  async byCountry(code, signal) {
    return requestJson(`/api/indicators/${encodeURIComponent(code)}`, {}, { ttlMs: 300000, signal });
  },
};

export const boundaryService = {
  async byCountry(code, signal) {
    return requestJson(
      `/api/geo/boundaries/${encodeURIComponent(code)}`,
      {},
      { ttlMs: 600000, signal }
    );
  },
};

export const sourceService = {
  async list(signal) {
    return requestJson('/api/sources', {}, { ttlMs: 600000, signal });
  },
};

/* ============================================================================
   Factual Dossier Enrichment (Wikipedia + Wikidata + Wikimedia Commons)
   Mengambil sejarah, tanggal berdiri/kemerdekaan, kepala negara/pemerintahan,
   bahasa resmi, pahlawan/tokoh penting, dan bangunan populer secara nyata.
   ============================================================================ */

function formatWikidataTime(rawTime) {
  if (!rawTime || typeof rawTime !== 'string') return null;
  const m = rawTime.match(/^[+-]?(\d+)-(\d{2})-(\d{2})/);
  if (!m) return rawTime;
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  const months = [
    'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
  ];
  if (month === 0 || day === 0) return String(year);
  return `${day} ${months[month - 1] || month} ${year}`;
}

function pickCurrentClaimIds(claimsArr, max = 3) {
  if (!Array.isArray(claimsArr) || claimsArr.length === 0) return [];
  const sorted = [...claimsArr].sort((a, b) => {
    const rankScore = (x) => (x.rank === 'preferred' ? 2 : x.rank === 'normal' ? 1 : 0);
    const rDiff = rankScore(b) - rankScore(a);
    if (rDiff !== 0) return rDiff;
    const aEnded = Boolean(a.qualifiers?.P582?.length);
    const bEnded = Boolean(b.qualifiers?.P582?.length);
    if (aEnded !== bEnded) return aEnded ? 1 : -1;
    const aStart = a.qualifiers?.P580?.[0]?.datavalue?.value?.time || '';
    const bStart = b.qualifiers?.P580?.[0]?.datavalue?.value?.time || '';
    return bStart.localeCompare(aStart);
  });

  const nonEnded = sorted.filter((c) => !c.qualifiers?.P582?.length);
  const chosen = nonEnded.length > 0 ? nonEnded : sorted.slice(0, 1);
  const ids = [];
  for (const c of chosen) {
    const qid = c.mainsnak?.datavalue?.value?.id;
    if (qid && !ids.includes(qid)) ids.push(qid);
    if (ids.length >= max) break;
  }
  return ids;
}

function extractHistoryExcerptFromHtml(rawHtml) {
  if (!rawHtml || typeof DOMParser === 'undefined') return '';
  try {
    const doc = new DOMParser().parseFromString(rawHtml, 'text/html');
    const headings = Array.from(doc.querySelectorAll('h2, h3'));
    const histHeading = headings.find((h) =>
      /^(sejarah|history|asal[- ]usul|latar belakang)/i.test(h.textContent?.trim() || '')
    );
    const paragraphs = [];
    if (histHeading) {
      let node = histHeading.parentElement?.classList?.contains('mw-heading')
        ? histHeading.parentElement.nextElementSibling
        : histHeading.nextElementSibling;
      let steps = 0;
      while (node && steps < 24 && paragraphs.length < 3) {
        steps += 1;
        const tag = node.tagName;
        if (tag === 'H2' || node.classList?.contains('mw-heading2')) break;
        if (tag === 'P') {
          const clean = node.textContent.replace(/\[\d+\]|\[butuh rujukan\]/g, '').trim();
          if (clean.length > 45) paragraphs.push(clean);
        }
        node = node.nextElementSibling;
      }
    }
    if (paragraphs.length === 0) {
      const fallbackPs = Array.from(doc.querySelectorAll('p'));
      for (const p of fallbackPs) {
        const clean = p.textContent.replace(/\[\d+\]/g, '').trim();
        if (clean.length > 65) {
          paragraphs.push(clean);
          if (paragraphs.length >= 2) break;
        }
      }
    }
    return paragraphs.join('\n\n');
  } catch {
    return '';
  }
}

async function fetchWikidataLabels(qids, signal) {
  const unique = Array.from(new Set(qids.filter((q) => /^Q\d+$/i.test(String(q))))).slice(0, 45);
  if (unique.length === 0) return {};
  const url = `${WIKIDATA_API}?action=wbgetentities&ids=${encodeURIComponent(
    unique.join('|')
  )}&props=labels|descriptions&languages=id|en&format=json&origin=*`;
  const json = await fetchJsonAbsolute(url, { ttlMs: 300000, signal }).catch(() => null);
  const out = {};
  Object.entries(json?.entities || {}).forEach(([qid, ent]) => {
    out[qid] = {
      label: ent.labels?.id?.value || ent.labels?.en?.value || qid,
      description: ent.descriptions?.id?.value || ent.descriptions?.en?.value || '',
    };
  });
  return out;
}

async function fetchWikiArticleSummary(lang, title, signal) {
  const url = `${WIKISCOPE_URL}/api/articles/${encodeURIComponent(lang)}/${encodeURIComponent(title)}/summary`;
  const res = await fetchJsonAbsolute(url, { ttlMs: 300000, signal }).catch(() => null);
  return res?.data || null;
}

async function searchWikiWithSummaries(query, lang, limit = 4, signal) {
  const sUrl = `${WIKISCOPE_URL}/api/search?q=${encodeURIComponent(query)}&lang=${encodeURIComponent(
    lang
  )}&limit=${limit}`;
  const res = await fetchJsonAbsolute(sUrl, { ttlMs: 240000, signal }).catch(() => null);
  const list = (res?.data?.results || []).slice(0, limit);
  if (list.length === 0) return [];
  const enriched = await Promise.allSettled(
    list.map(async (item) => {
      const sum = await fetchWikiArticleSummary(lang, item.title, signal);
      return {
        title: sum?.title || item.title,
        description: sum?.description || item.description || item.snippet || '',
        extract: sum?.extract || '',
        thumbnail: sum?.thumbnail || sum?.originalImage || null,
        url: sum?.pageUrl || `https://${lang}.wikipedia.org/wiki/${encodeURIComponent(item.title)}`,
        lang,
      };
    })
  );
  return enriched
    .filter((r) => r.status === 'fulfilled' && r.value)
    .map((r) => r.value);
}

export const placeDossierService = {
  /**
   * Mengambil dossier lengkap dari Wikipedia + Wikidata untuk negara, kota, atau daerah mana saja.
   */
  async fetchDossier({ placeName, countryName = '', signal } = {}) {
    const cleanName = String(placeName || '').trim();
    if (!cleanName) return null;

    // 1. Cari & muat ringkasan Wikipedia (utamakan id, fallback ke en)
    let lang = 'id';
    let summary = await fetchWikiArticleSummary('id', cleanName, signal);
    if (!summary || !summary.extract) {
      const idSearch = await fetchJsonAbsolute(
        `${WIKISCOPE_URL}/api/search?q=${encodeURIComponent(
          countryName && countryName !== cleanName ? `${cleanName} ${countryName}` : cleanName
        )}&lang=id&limit=3`,
        { ttlMs: 240000, signal }
      ).catch(() => null);
      const topId = idSearch?.data?.results?.[0]?.title;
      if (topId) {
        summary = await fetchWikiArticleSummary('id', topId, signal);
      }
    }

    if (!summary || !summary.extract) {
      lang = 'en';
      summary = await fetchWikiArticleSummary('en', cleanName, signal);
      if (!summary || !summary.extract) {
        const enSearch = await fetchJsonAbsolute(
          `${WIKISCOPE_URL}/api/search?q=${encodeURIComponent(
            countryName && countryName !== cleanName ? `${cleanName} ${countryName}` : cleanName
          )}&lang=en&limit=3`,
          { ttlMs: 240000, signal }
        ).catch(() => null);
        const topEn = enSearch?.data?.results?.[0]?.title;
        if (topEn) {
          summary = await fetchWikiArticleSummary('en', topEn, signal);
        }
      }
    }

    const articleTitle = summary?.title || cleanName;
    const qid = summary?.wikibaseItem || null;

    // 2. Muat artikel penuh (untuk Sejarah), klaim Wikidata (untuk berdiri sejak, pemimpin, bahasa),
    //    serta pencarian Tokoh/Pahlawan dan Bangunan Populer secara paralel
    const topicScope = countryName && countryName !== cleanName ? `${cleanName} ${countryName}` : cleanName;

    const [fullRes, wdRes, heroesIdRes, landmarksIdRes, commonsRes] = await Promise.allSettled([
      fetchJsonAbsolute(
        `${WIKISCOPE_URL}/api/articles/${lang}/${encodeURIComponent(articleTitle)}`,
        { ttlMs: 300000, signal }
      ),
      qid
        ? fetchJsonAbsolute(
            `${WIKIDATA_API}?action=wbgetentities&ids=${encodeURIComponent(
              qid
            )}&props=claims|labels|descriptions&languages=id|en&format=json&origin=*`,
            { ttlMs: 300000, signal }
          )
        : Promise.resolve(null),
      searchWikiWithSummaries(`Pahlawan tokoh terkenal ${topicScope}`, 'id', 4, signal),
      searchWikiWithSummaries(`Bangunan bersejarah monumen landmark ${cleanName}`, 'id', 4, signal),
      fetchJsonAbsolute(
        `${WIKISCOPE_URL}/api/media/search?q=${encodeURIComponent(cleanName)}&limit=6`,
        { ttlMs: 240000, signal }
      ),
    ]);

    const fullHtml =
      fullRes.status === 'fulfilled'
        ? fullRes.value?.data?.htmlSanitized || fullRes.value?.data?.html || ''
        : '';
    const historyExcerpt = extractHistoryExcerptFromHtml(fullHtml);

    // Parse Wikidata structured facts
    const entity = qid && wdRes.status === 'fulfilled' ? wdRes.value?.entities?.[qid] : null;
    const claims = entity?.claims || {};

    const headOfStateIds = pickCurrentClaimIds(claims.P35, 2);
    const headOfGovIds = pickCurrentClaimIds(claims.P6, 2);
    const officialLangIds = (claims.P37 || [])
      .map((c) => c.mainsnak?.datavalue?.value?.id)
      .filter(Boolean)
      .slice(0, 6);
    const usedLangIds = (claims.P2936 || [])
      .map((c) => c.mainsnak?.datavalue?.value?.id)
      .filter(Boolean)
      .slice(0, 6);
    const govFormIds = (claims.P122 || [])
      .map((c) => c.mainsnak?.datavalue?.value?.id)
      .filter(Boolean)
      .slice(0, 3);
    const founderIds = (claims.P112 || [])
      .map((c) => c.mainsnak?.datavalue?.value?.id)
      .filter(Boolean)
      .slice(0, 4);
    const currencyIds = pickCurrentClaimIds(claims.P38, 2);
    const anthemIds = pickCurrentClaimIds(claims.P85, 1);
    const capitalIds = pickCurrentClaimIds(claims.P36, 1);
    const countryIds = pickCurrentClaimIds(claims.P17, 1);

    const allLabelIds = [
      ...headOfStateIds,
      ...headOfGovIds,
      ...officialLangIds,
      ...usedLangIds,
      ...govFormIds,
      ...founderIds,
      ...currencyIds,
      ...anthemIds,
      ...capitalIds,
      ...countryIds,
    ];
    const labelsMap = await fetchWikidataLabels(allLabelIds, signal);
    const resolveList = (ids) =>
      ids
        .map((id) => labelsMap[id]?.label)
        .filter(Boolean);

    // Inception / founded date (P571)
    const inceptionRaw = claims.P571?.[0]?.mainsnak?.datavalue?.value?.time || null;
    const inceptionFormatted = formatWikidataTime(inceptionRaw);

    // Fallbacks in English for heroes & landmarks if Indonesian search returned sparse results
    let heroes = heroesIdRes.status === 'fulfilled' ? heroesIdRes.value : [];
    if (heroes.length === 0) {
      heroes = await searchWikiWithSummaries(`Notable people national heroes ${topicScope}`, 'en', 4, signal);
    }
    let landmarks = landmarksIdRes.status === 'fulfilled' ? landmarksIdRes.value : [];
    if (landmarks.length === 0) {
      landmarks = await searchWikiWithSummaries(`Famous landmarks monuments ${cleanName}`, 'en', 4, signal);
    }

    // Filter out the main article itself from hero/landmark cards
    const normMain = articleTitle.toLowerCase();
    heroes = heroes.filter((h) => h.title.toLowerCase() !== normMain).slice(0, 4);
    landmarks = landmarks.filter((l) => l.title.toLowerCase() !== normMain).slice(0, 4);

    const gallery =
      commonsRes.status === 'fulfilled'
        ? (commonsRes.value?.data?.results || [])
            .filter((m) => m.thumbnail || m.url)
            .slice(0, 6)
        : [];

    const langsCombined = Array.from(
      new Set([...resolveList(officialLangIds), ...resolveList(usedLangIds)])
    );

    const headOfState = resolveList(headOfStateIds);
    const headOfGov = resolveList(headOfGovIds);
    const leadersCombined = Array.from(new Set([...headOfState, ...headOfGov]));

    return {
      title: articleTitle,
      lang,
      qid,
      description: summary?.description || entity?.descriptions?.id?.value || entity?.descriptions?.en?.value || '',
      extract: summary?.extract || '',
      thumbnail: summary?.thumbnail || summary?.originalImage || null,
      pageUrl: summary?.pageUrl || `https://${lang}.wikipedia.org/wiki/${encodeURIComponent(articleTitle)}`,
      founded: inceptionFormatted,
      founders: resolveList(founderIds),
      leaders: leadersCombined,
      headOfState,
      headOfGov,
      governmentForm: resolveList(govFormIds),
      languages: langsCombined,
      currency: resolveList(currencyIds),
      anthem: resolveList(anthemIds),
      capitalFromWikidata: resolveList(capitalIds)[0] || null,
      countryFromWikidata: resolveList(countryIds)[0] || null,
      historyExcerpt,
      heroes,
      landmarks,
      gallery,
    };
  },
};

export function formatGeoNumber(val, { decimals = 0, prefix = '', suffix = '' } = {}) {
  if (val === null || val === undefined || !Number.isFinite(Number(val))) {
    return 'Data unavailable';
  }
  const num = Number(val);
  const formatted = new Intl.NumberFormat('en-US', {
    maximumFractionDigits: decimals,
    minimumFractionDigits: decimals,
  }).format(num);
  return `${prefix}${formatted}${suffix}`;
}
