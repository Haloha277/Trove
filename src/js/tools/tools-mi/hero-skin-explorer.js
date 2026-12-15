import { createIcon } from '../../icons.js';

/**
 * Validasi protokol URL agar hanya http: atau https: yang dapat dirender sebagai tautan.
 * @param {unknown} rawUrl
 * @returns {string}
 */
export function sanitizeHttpUrl(rawUrl) {
  if (typeof rawUrl !== 'string') return '';
  const trimmed = rawUrl.trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return '';
  } catch {
    return '';
  }
}

function normalizeMatchText(value) {
  return String(value ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function containsWholePhrase(haystack, phrase) {
  if (!haystack || !phrase) return false;
  const paddedHay = ` ${haystack} `;
  const paddedPhrase = ` ${phrase} `;
  return paddedHay.includes(paddedPhrase);
}

export const YOUTUBE_QUERY_VARIATIONS = [
  { id: 'script-mlbb', label: 'Hero + Skin + Script', suffix: 'script mlbb' },
  { id: 'preset-effect', label: 'Preset / Effect', suffix: 'preset visual effect mlbb' },
  { id: 'config-tutorial', label: 'Config / Tutorial', suffix: 'config tutorial mlbb' },
  { id: 'hero-skin-broad', label: 'Hero + Skin (Umum)', suffix: 'mobile legends' },
  { id: 'hero-only', label: 'Semua Script Hero', suffix: 'script mlbb', heroOnly: true },
];

/**
 * Menyusun query YouTube dinamis berdasarkan nama hero, skin, variasi istilah, dan filter tambahan.
 * @param {{ heroName: string, skinName?: string, variation?: string, customKeyword?: string }} params
 * @returns {string}
 */
export function buildYouTubeSearchQuery({
  heroName,
  skinName = '',
  variation = 'script-mlbb',
  customKeyword = '',
}) {
  const hero = String(heroName || '').trim();
  const skin = String(skinName || '').trim();
  const preset =
    YOUTUBE_QUERY_VARIATIONS.find((v) => v.id === variation) || YOUTUBE_QUERY_VARIATIONS[0];
  const extra = String(customKeyword || '').trim();

  const parts = preset.heroOnly
    ? [hero, preset.suffix, extra]
    : [hero, skin, preset.suffix, extra];

  return parts
    .filter(Boolean)
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 160);
}

/**
 * Klasifikasi usia item berdasarkan batas 6 bulan kalender.
 * Item > 6 bulan dipisah ke referensi historis agar tidak masuk katalog aktif.
 * @param {string | null | undefined} publishedAt
 * @param {number} [nowMs]
 */
export function classifyReferenceAge(publishedAt, nowMs = Date.now()) {
  const cutoff = new Date(nowMs);
  cutoff.setMonth(cutoff.getMonth() - 6);
  const cutoffMs = cutoff.getTime();

  if (!publishedAt || typeof publishedAt !== 'string' || !publishedAt.trim()) {
    return {
      isOlderThanSixMonths: false,
      bucket: 'active',
      label: 'Katalog Aktif',
      cutoffDateIso: cutoff.toISOString(),
    };
  }

  const parsedMs = Date.parse(publishedAt);
  if (!Number.isFinite(parsedMs)) {
    return {
      isOlderThanSixMonths: false,
      bucket: 'active',
      label: 'Katalog Aktif',
      cutoffDateIso: cutoff.toISOString(),
    };
  }

  const older = parsedMs < cutoffMs;
  return {
    isOlderThanSixMonths: older,
    bucket: older ? 'historical' : 'active',
    label: older ? 'Lama (> 6 Bulan)' : 'Aktif (≤ 6 Bulan)',
    cutoffDateIso: cutoff.toISOString(),
  };
}

function matchNameVariants(haystackNorm, haystackCompact, rawTarget) {
  const norm = normalizeMatchText(rawTarget);
  const compact = norm.replace(/\s+/g, '');
  if (!norm) return false;
  if (containsWholePhrase(haystackNorm, norm)) return true;
  if (norm.length >= 4 && haystackNorm.includes(norm)) return true;
  if (compact.length >= 4 && haystackCompact.includes(compact)) return true;
  return false;
}

/**
 * Menilai relevansi item script dari Tools MI API terhadap hero dan skin aktif.
 * Mengembalikan null bila item tidak relevan agar script nyasar tidak pernah ditampilkan.
 * @param {Record<string, any>} script
 * @param {string} heroName
 * @param {string} skinName
 */
export function scoreScriptRelevance(script, heroName, skinName) {
  if (!script || typeof script !== 'object') return null;

  const heroNorm = normalizeMatchText(heroName);
  const skinNorm = normalizeMatchText(skinName);
  if (!heroNorm) return null;

  const titleText = normalizeMatchText(
    script.name || script.title || script.scriptName || script.fileName || ''
  );
  const heroFieldText = normalizeMatchText(
    script.hero || script.heroName || script.character || ''
  );
  const skinFieldText = normalizeMatchText(
    script.skin || script.skinName || script.variant || ''
  );
  const descText = normalizeMatchText(
    script.description || script.summary || script.notes || ''
  );
  const tagsText = Array.isArray(script.tags)
    ? normalizeMatchText(script.tags.join(' '))
    : normalizeMatchText(script.tags || script.category || '');

  const combined = `${titleText} ${heroFieldText} ${skinFieldText} ${descText} ${tagsText}`.trim();
  if (!combined) return null;

  const combinedCompact = combined.replace(/\s+/g, '');
  const heroMatched = matchNameVariants(combined, combinedCompact, heroName);

  const skinWords = skinNorm.split(' ').filter((w) => w.length >= 2);
  const isSpecificSkinPhrase = skinWords.length >= 2 || skinNorm.length >= 6;
  const skinMatched =
    Boolean(skinNorm) &&
    (containsWholePhrase(combined, skinNorm) ||
      (isSpecificSkinPhrase && combined.includes(skinNorm)));

  if (heroMatched && skinMatched) {
    return {
      level: 'exact',
      label: 'Cocok Hero & Skin',
      score: 100,
    };
  }

  if (heroMatched) {
    return {
      level: 'hero',
      label: `Terkait Hero ${heroName}`,
      score: 70,
    };
  }

  if (skinMatched && skinWords.length >= 2 && containsWholePhrase(titleText, skinNorm)) {
    return {
      level: 'partial',
      label: 'Cocok Nama Skin',
      score: 45,
    };
  }

  return null;
}

/**
 * Menilai relevansi video YouTube berdasarkan kecocokan nama hero dan skin (bukan popularitas/views).
 * @param {Record<string, any>} video
 * @param {string} heroName
 * @param {string} skinName
 */
export function scoreYouTubeRelevance(video, heroName, skinName) {
  if (!video || typeof video !== 'object') return null;

  const heroNorm = normalizeMatchText(heroName);
  const skinNorm = normalizeMatchText(skinName);
  if (!heroNorm) return null;

  const titleNorm = normalizeMatchText(video.title || '');
  const titleCompact = titleNorm.replace(/\s+/g, '');
  const descNorm = normalizeMatchText(video.description || '');
  const channelNorm = normalizeMatchText(video.channelTitle || '');
  const combinedNorm = `${titleNorm} ${descNorm} ${channelNorm}`.trim();
  const combinedCompact = combinedNorm.replace(/\s+/g, '');

  const heroInTitle = matchNameVariants(titleNorm, titleCompact, heroName);
  const heroInAny = heroInTitle || matchNameVariants(combinedNorm, combinedCompact, heroName);

  const skinTokens = skinNorm.split(' ').filter((w) => w.length >= 3);
  const isSpecificSkinPhrase = skinNorm.split(' ').filter((w) => w.length >= 2).length >= 2 || skinNorm.length >= 5;

  const skinExactInTitle =
    Boolean(skinNorm) &&
    (containsWholePhrase(titleNorm, skinNorm) ||
      (isSpecificSkinPhrase && titleNorm.includes(skinNorm)));

  const skinExactInAny =
    skinExactInTitle ||
    (Boolean(skinNorm) &&
      (containsWholePhrase(combinedNorm, skinNorm) ||
        (isSpecificSkinPhrase && combinedNorm.includes(skinNorm))));

  let matchedTokenCount = 0;
  if (skinTokens.length > 0) {
    matchedTokenCount = skinTokens.filter((tok) => containsWholePhrase(combinedNorm, tok)).length;
  }
  const skinTokenRatio = skinTokens.length > 0 ? matchedTokenCount / skinTokens.length : 0;

  // Konteks MLBB/script hanya menjadi tie-breaker kecil setelah hero/skin tervalidasi
  const hasScriptContext = /\b(script|preset|config|effect|efek|no\s*pw|mlbb|mobile\s*legends)\b/.test(
    combinedNorm
  );
  const contextBonus = hasScriptContext ? 4 : 0;

  if (heroInTitle && skinExactInTitle) {
    return {
      level: 'exact',
      label: 'Cocok Persis Hero & Skin',
      score: 100 + contextBonus,
    };
  }

  if (heroInAny && skinExactInAny) {
    return {
      level: 'exact',
      label: 'Cocok Hero & Skin',
      score: 88 + (heroInTitle ? 4 : 0) + contextBonus,
    };
  }

  if (heroInAny && skinTokenRatio >= 0.5 && matchedTokenCount >= 1) {
    return {
      level: 'hero-skin-partial',
      label: 'Cocok Hero & Sebagian Skin',
      score: 74 + (heroInTitle ? 4 : 0) + contextBonus,
    };
  }

  if (heroInAny) {
    return {
      level: 'hero',
      label: `Terkait Hero ${heroName}`,
      score: 58 + (heroInTitle ? 6 : 0) + contextBonus,
    };
  }

  // Izinkan kecocokan nama skin multi-kata di judul walau nama hero disingkat/tidak ditulis
  if (skinExactInTitle && skinTokens.length >= 2) {
    return {
      level: 'partial',
      label: 'Cocok Nama Skin',
      score: 46 + contextBonus,
    };
  }

  return null;
}

/**
 * Menggabungkan hasil Tools MI API & YouTube, meranking berdasarkan relevansi,
 * dan memisahkan item > 6 bulan agar tidak masuk ke katalog aktif.
 * @param {{ toolsMiScripts?: Array<Record<string, any>>, youtubeVideos?: Array<Record<string, any>>, heroName: string, skinName: string, nowMs?: number }} params
 */
export function partitionAndRankReferences({
  toolsMiScripts = [],
  youtubeVideos = [],
  heroName,
  skinName,
  nowMs = Date.now(),
}) {
  const activeItems = [];
  const historicalItems = [];
  let toolsMiActiveCount = 0;
  let toolsMiHistoricalCount = 0;
  let youtubeActiveCount = 0;
  let youtubeHistoricalCount = 0;
  let filteredOutCount = 0;

  for (const script of Array.isArray(toolsMiScripts) ? toolsMiScripts : []) {
    const relevance = scoreScriptRelevance(script, heroName, skinName);
    if (!relevance) {
      filteredOutCount++;
      continue;
    }
    const rawDate = script.publishedAt || script.updatedAt || script.createdAt || null;
    const ageInfo = classifyReferenceAge(rawDate, nowMs);
    const entry = {
      sourceType: 'tools-mi',
      item: script,
      relevance,
      ageInfo,
      publishedMs: rawDate && Number.isFinite(Date.parse(rawDate)) ? Date.parse(rawDate) : 0,
    };
    if (ageInfo.isOlderThanSixMonths) {
      toolsMiHistoricalCount++;
      historicalItems.push(entry);
    } else {
      toolsMiActiveCount++;
      activeItems.push(entry);
    }
  }

  for (const video of Array.isArray(youtubeVideos) ? youtubeVideos : []) {
    const relevance = scoreYouTubeRelevance(video, heroName, skinName);
    if (!relevance) {
      filteredOutCount++;
      continue;
    }
    const ageInfo = classifyReferenceAge(video.publishedAt, nowMs);
    const entry = {
      sourceType: 'youtube',
      item: video,
      relevance,
      ageInfo,
      publishedMs:
        video.publishedAt && Number.isFinite(Date.parse(video.publishedAt))
          ? Date.parse(video.publishedAt)
          : 0,
    };
    if (ageInfo.isOlderThanSixMonths) {
      youtubeHistoricalCount++;
      historicalItems.push(entry);
    } else {
      youtubeActiveCount++;
      activeItems.push(entry);
    }
  }

  // Ranking berbasis kecocokan hero & skin (relevance.score DESC), lalu keterbaruan tanggal
  const sortEntries = (a, b) => {
    if (b.relevance.score !== a.relevance.score) {
      return b.relevance.score - a.relevance.score;
    }
    return b.publishedMs - a.publishedMs;
  };

  activeItems.sort(sortEntries);
  historicalItems.sort(sortEntries);

  return {
    activeItems,
    historicalItems,
    counts: {
      toolsMiActiveCount,
      toolsMiHistoricalCount,
      youtubeActiveCount,
      youtubeHistoricalCount,
      filteredOutCount,
    },
  };
}

function buildFallbackArtworkFrame(skin, reasonText) {
  const box = document.createElement('div');
  box.className =
    'w-full h-full flex flex-col items-center justify-center p-4 text-center bg-[var(--bg-surface-muted)] text-[var(--text-secondary)] gap-1.5';

  const iconEl = createIcon('image', 24, 'opacity-60');
  const titleEl = document.createElement('p');
  titleEl.className = 'text-xs font-extrabold text-[var(--text-primary)] line-clamp-2';
  titleEl.textContent = `${skin.heroName} — ${skin.skinName}`;

  const msgEl = document.createElement('p');
  msgEl.className = 'text-[11px] font-semibold text-[var(--text-muted)]';
  msgEl.textContent = reasonText;

  box.append(iconEl, titleEl, msgEl);
  return box;
}

function createSkinArtworkElement(skin) {
  const frame = document.createElement('div');
  frame.className =
    'relative aspect-video w-full overflow-hidden border-b-2 border-[var(--border-ink)] bg-[var(--bg-surface-muted)]';

  const safeArtUrl = sanitizeHttpUrl(skin.artworkUrl);
  if (!safeArtUrl) {
    frame.appendChild(buildFallbackArtworkFrame(skin, 'Artwork resmi skin belum tersedia'));
    return frame;
  }

  const img = document.createElement('img');
  img.src = safeArtUrl;
  img.alt = `${skin.heroName} — ${skin.skinName}`;
  img.loading = 'lazy';
  img.decoding = 'async';
  img.referrerPolicy = 'no-referrer';
  img.className = 'w-full h-full object-cover object-center transition-transform duration-300 group-hover:scale-[1.03]';

  let proxiedAttempted = false;
  img.addEventListener('error', () => {
    if (!proxiedAttempted) {
      proxiedAttempted = true;
      img.src = `/api/proxy-image?url=${encodeURIComponent(safeArtUrl)}`;
      return;
    }
    // Jangan pernah mengganti gambar yang gagal dengan gambar hero/skin lain
    frame.innerHTML = '';
    frame.appendChild(buildFallbackArtworkFrame(skin, 'Gagal memuat artwork skin dari sumber'));
  });

  frame.appendChild(img);
  return frame;
}

function createStateBanner({ icon = 'info', title, description, tone = 'neutral', actionLabel, onAction }) {
  const toneClass =
    tone === 'coral'
      ? 'bg-[var(--pop-coral)] text-[#111111]'
      : tone === 'yellow'
        ? 'bg-[var(--pop-butter)] text-[#111111]'
        : 'bg-[var(--bg-canvas)] text-[var(--text-primary)]';

  const box = document.createElement('div');
  box.className = `rounded-xl border-2 border-[var(--border-ink)] ${toneClass} p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3`;

  const left = document.createElement('div');
  left.className = 'flex items-start gap-2.5 min-w-0';
  left.appendChild(createIcon(icon, 18, 'shrink-0 mt-0.5'));

  const textCol = document.createElement('div');
  textCol.className = 'min-w-0 flex flex-col gap-0.5';
  const titleEl = document.createElement('p');
  titleEl.className = 'text-xs sm:text-sm font-extrabold';
  titleEl.textContent = title;
  const descEl = document.createElement('p');
  descEl.className = 'text-xs opacity-85 leading-relaxed';
  descEl.textContent = description;
  textCol.append(titleEl, descEl);
  left.appendChild(textCol);

  box.appendChild(left);

  if (actionLabel && typeof onAction === 'function') {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className =
      'trove-btn trove-btn-secondary !min-h-[40px] !px-3.5 text-xs font-extrabold whitespace-nowrap shrink-0';
    btn.append(createIcon('refresh', 14), document.createTextNode(actionLabel));
    btn.addEventListener('click', onAction);
    box.appendChild(btn);
  }

  return box;
}

/**
 * Panel Tab 1: Tools MI — Hero & Skin Explorer + Script/Preset Lookup.
 */
export function renderHeroSkinExplorerPanel({ lifecycle, showToast } = {}) {
  const root = document.createElement('div');
  root.className = 'flex flex-col gap-5';

  /** @type {Array<Record<string, any>>} */
  let heroCatalog = [];
  let catalogLoading = false;
  let catalogError = '';
  let activeRoleFilter = 'Semua';

  let selectedHero = null;
  /** @type {Array<Record<string, any>>} */
  let currentSkins = [];
  let skinsLoading = false;
  let skinsError = '';

  let selectedSkin = null;

  // State Tools MI API (katalog internal Railway)
  /** @type {Array<Record<string, any>>} */
  let rawToolsMiScripts = [];
  let toolsMiLoading = false;
  let toolsMiError = '';
  let toolsMiReportedTotal = 0;

  // State YouTube Data API v3 (live search)
  /** @type {Array<Record<string, any>>} */
  let rawYoutubeVideos = [];
  let youtubeLoading = false;
  let youtubeError = '';
  let youtubeErrorCode = '';
  let youtubeQueryUsed = '';
  let youtubeVariation = 'script-mlbb';
  let youtubeCustomKeyword = '';
  let youtubeNextPageToken = null;
  let youtubePrevPageToken = null;
  let youtubeCurrentPageToken = '';
  let youtubePageNumber = 1;
  let youtubeTotalResults = 0;
  let youtubeCached = false;
  /** @type {string[]} */
  let youtubeWarnings = [];
  /** @type {'all' | 'tools-mi' | 'youtube'} */
  let activeSourceFilter = 'all';

  /** @type {Map<string, { expiresAt: number, data: Record<string, any> }>} */
  const youtubeSessionCache = new Map();
  const YOUTUBE_CLIENT_CACHE_MS = 10 * 60 * 1000;

  /** @type {Map<string, { expiresAt: number, data: Record<string, any> }>} */
  const youtubeAnalyzeSessionCache = new Map();
  const YOUTUBE_ANALYZE_CLIENT_CACHE_MS = 30 * 60 * 1000;

  /** @type {Map<string, { loading: boolean, stepText: string, error: string, errorCode: string, data: Record<string, any> | null }>} */
  const videoAnalysisStateMap = new Map();
  /** @type {Set<string>} */
  const expandedAnalysisVideoIds = new Set();
  /** @type {Map<string, AbortController>} */
  const videoAnalyzeAborts = new Map();
  /** @type {Map<string, HTMLElement>} */
  const videoAnalysisSlotMap = new Map();
  /** @type {Map<string, () => void>} */
  const videoAnalysisBtnSyncMap = new Map();
  /** @type {Map<string, { status: string, progressPct: number | null, loadedBytes: number, totalBytes: number | null, message: string, fileName: string, controller: AbortController | null }>} */
  const linkDownloadStateMap = new Map();

  let dropdownOpen = false;
  let highlightIdx = -1;
  /** @type {Array<Record<string, any>>} */
  let autocompleteItems = [];

  /** @type {AbortController | null} */
  let searchAbort = null;
  /** @type {AbortController | null} */
  let skinsAbort = null;
  /** @type {AbortController | null} */
  let toolsMiAbort = null;
  /** @type {AbortController | null} */
  let youtubeAbort = null;
  let debounceTimer = null;
  let youtubeDebounceTimer = null;

  if (lifecycle && typeof lifecycle.add === 'function') {
    lifecycle.add(() => {
      if (debounceTimer) clearTimeout(debounceTimer);
      if (youtubeDebounceTimer) clearTimeout(youtubeDebounceTimer);
      searchAbort?.abort();
      skinsAbort?.abort();
      toolsMiAbort?.abort();
      youtubeAbort?.abort();
      for (const ctrl of videoAnalyzeAborts.values()) {
        ctrl.abort();
      }
      videoAnalyzeAborts.clear();
    });
  }

  // =========================================================================
  // 1. SEARCH BAR & AUTOCOMPLETE CARD
  // =========================================================================
  const searchCard = document.createElement('div');
  searchCard.className = 'trove-surface rounded-2xl p-5 sm:p-6 flex flex-col gap-4 relative z-20';

  const searchHead = document.createElement('div');
  searchHead.className = 'flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2';

  const searchTitleWrap = document.createElement('div');
  const h2 = document.createElement('h2');
  h2.className = 'text-lg sm:text-xl font-extrabold tracking-tight';
  h2.textContent = 'Cari Hero Mobile Legends: Bang Bang';
  const h2Sub = document.createElement('p');
  h2Sub.className = 'text-xs sm:text-sm text-[var(--text-secondary)] mt-0.5';
  h2Sub.textContent =
    'Ketik nama hero untuk memilih dari katalog resmi, lihat daftar skin lengkap beserta artwork asli, lalu periksa preset/script terkait di Tools MI API.';
  searchTitleWrap.append(h2, h2Sub);

  const catalogCounter = document.createElement('span');
  catalogCounter.className =
    'text-xs font-extrabold text-[var(--text-muted)] tabular-nums whitespace-nowrap';
  catalogCounter.textContent = 'Memuat katalog hero...';

  searchHead.append(searchTitleWrap, catalogCounter);
  searchCard.appendChild(searchHead);

  const inputWrap = document.createElement('div');
  inputWrap.className = 'relative';

  const inputRow = document.createElement('div');
  inputRow.className = 'flex items-stretch gap-2';

  const searchBoxShell = document.createElement('div');
  searchBoxShell.className = 'relative flex-1 min-w-0';

  const searchIconWrap = document.createElement('span');
  searchIconWrap.className =
    'absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none text-[var(--text-muted)]';
  searchIconWrap.appendChild(createIcon('search', 18));

  const searchInput = document.createElement('input');
  searchInput.type = 'text';
  searchInput.autocomplete = 'off';
  searchInput.placeholder = 'Cari nama hero (contoh: Gusion, Miya, Kagura, Lukas)...';
  searchInput.setAttribute('aria-label', 'Cari Hero Mobile Legends');
  searchInput.setAttribute('role', 'combobox');
  searchInput.setAttribute('aria-autocomplete', 'list');
  searchInput.setAttribute('aria-expanded', 'false');
  searchInput.className = 'trove-input w-full pl-10 pr-10 py-3 text-sm sm:text-base font-bold min-h-[48px]';

  const clearInputBtn = document.createElement('button');
  clearInputBtn.type = 'button';
  clearInputBtn.title = 'Bersihkan pencarian';
  clearInputBtn.setAttribute('aria-label', 'Bersihkan pencarian');
  clearInputBtn.className =
    'hidden absolute right-2.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg items-center justify-center hover:bg-[var(--bg-surface-muted)] cursor-pointer text-[var(--text-muted)]';
  clearInputBtn.appendChild(createIcon('x', 16));

  searchBoxShell.append(searchIconWrap, searchInput, clearInputBtn);
  inputRow.appendChild(searchBoxShell);

  const dropdownList = document.createElement('ul');
  dropdownList.setAttribute('role', 'listbox');
  dropdownList.className =
    'hidden absolute left-0 right-0 top-[calc(100%+6px)] max-h-[320px] overflow-y-auto rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-surface)] shadow-[4px_4px_0_0_var(--shadow-ink)] z-40 divide-y divide-[var(--border-ink)]/15';

  inputWrap.append(inputRow, dropdownList);
  searchCard.appendChild(inputWrap);

  // Directory browser (ketika belum ada hero terpilih atau untuk jelajah cepat)
  const directoryBox = document.createElement('div');
  directoryBox.className = 'flex flex-col gap-3';

  // =========================================================================
  // 2. HERO & SKIN GALLERY HOST + SCRIPT DETAIL HOST
  // =========================================================================
  const explorerStage = document.createElement('div');
  explorerStage.className = 'flex flex-col gap-5';

  const scriptsStage = document.createElement('div');
  scriptsStage.className = 'flex flex-col gap-4';

  const closeDropdown = () => {
    dropdownOpen = false;
    highlightIdx = -1;
    searchInput.setAttribute('aria-expanded', 'false');
    dropdownList.classList.add('hidden');
  };

  const renderDropdown = () => {
    dropdownList.innerHTML = '';
    if (!dropdownOpen) {
      dropdownList.classList.add('hidden');
      return;
    }

    if (autocompleteItems.length === 0) {
      const emptyLi = document.createElement('li');
      emptyLi.className = 'px-4 py-3 text-xs sm:text-sm font-semibold text-[var(--text-muted)]';
      emptyLi.textContent = catalogLoading
        ? 'Sedang mencari hero...'
        : 'Tidak ada hero yang cocok dengan kata kunci tersebut.';
      dropdownList.appendChild(emptyLi);
      dropdownList.classList.remove('hidden');
      searchInput.setAttribute('aria-expanded', 'true');
      return;
    }

    autocompleteItems.slice(0, 12).forEach((hero, idx) => {
      const li = document.createElement('li');
      li.setAttribute('role', 'option');
      li.setAttribute('aria-selected', String(idx === highlightIdx));
      li.className = `px-4 py-3 cursor-pointer flex items-center justify-between gap-3 transition-colors ${
        idx === highlightIdx
          ? 'bg-[var(--pop-yellow)] text-[#111111]'
          : 'hover:bg-[var(--bg-surface-muted)] text-[var(--text-primary)]'
      }`;

      const left = document.createElement('div');
      left.className = 'min-w-0 flex flex-col';
      const nameSpan = document.createElement('span');
      nameSpan.className = 'text-sm font-extrabold truncate';
      nameSpan.textContent = hero.name;
      const metaSpan = document.createElement('span');
      metaSpan.className = 'text-xs opacity-80 truncate';
      metaSpan.textContent = [hero.title, hero.role?.join(' / '), hero.lane?.join(' · ')]
        .filter(Boolean)
        .join(' · ');
      left.append(nameSpan, metaSpan);

      const actionHint = document.createElement('span');
      actionHint.className = 'text-[11px] font-extrabold opacity-75 whitespace-nowrap shrink-0';
      actionHint.textContent = 'Pilih';

      li.append(left, actionHint);
      li.addEventListener('mousedown', (ev) => {
        ev.preventDefault();
        selectHero(hero);
      });
      dropdownList.appendChild(li);
    });

    dropdownList.classList.remove('hidden');
    searchInput.setAttribute('aria-expanded', 'true');
  };

  const renderDirectory = () => {
    directoryBox.innerHTML = '';
    if (selectedHero) {
      directoryBox.classList.add('hidden');
      return;
    }
    directoryBox.classList.remove('hidden');

    if (catalogError) {
      directoryBox.appendChild(
        createStateBanner({
          icon: 'alert',
          tone: 'coral',
          title: 'Gagal Memuat Katalog Hero',
          description: catalogError,
          actionLabel: 'Coba Lagi',
          onAction: () => loadHeroCatalog(),
        })
      );
      return;
    }

    if (catalogLoading && heroCatalog.length === 0) {
      const loadingBar = document.createElement('div');
      loadingBar.className =
        'rounded-xl border-2 border-[var(--border-ink)]/40 bg-[var(--bg-canvas)] px-4 py-3 flex items-center gap-2.5 text-xs sm:text-sm font-bold text-[var(--text-secondary)]';
      loadingBar.append(
        createIcon('loader', 16, 'trove-spin shrink-0'),
        document.createTextNode('Mengambil daftar hero resmi dari Mobile Legends Wiki...')
      );
      directoryBox.appendChild(loadingBar);
      return;
    }

    if (heroCatalog.length === 0) return;

    const roles = ['Semua', 'Tank', 'Fighter', 'Assassin', 'Mage', 'Marksman', 'Support'];
    const filterRow = document.createElement('div');
    filterRow.className = 'flex items-center gap-2 overflow-x-auto no-scrollbar pb-1';

    roles.forEach((roleName) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      const active = activeRoleFilter === roleName;
      btn.className = `trove-btn !min-h-[38px] !px-3.5 text-xs font-extrabold whitespace-nowrap shrink-0 ${
        active ? 'trove-btn-primary' : 'trove-btn-secondary'
      }`;
      btn.textContent = roleName;
      btn.addEventListener('click', () => {
        activeRoleFilter = roleName;
        renderDirectory();
      });
      filterRow.appendChild(btn);
    });

    const filtered =
      activeRoleFilter === 'Semua'
        ? heroCatalog
        : heroCatalog.filter((h) =>
            Array.isArray(h.role) &&
            h.role.some((r) => r.toLowerCase() === activeRoleFilter.toLowerCase())
          );

    const hintRow = document.createElement('p');
    hintRow.className = 'text-xs font-bold text-[var(--text-muted)] tabular-nums';
    hintRow.textContent = `Menampilkan ${filtered.length} hero (${activeRoleFilter}) — pilih salah satu untuk melihat seluruh skin:`;

    const grid = document.createElement('div');
    grid.className =
      'grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2 max-h-[310px] overflow-y-auto pr-1';

    filtered.forEach((hero) => {
      const cardBtn = document.createElement('button');
      cardBtn.type = 'button';
      cardBtn.className =
        'rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-canvas)] hover:bg-[var(--pop-yellow)] hover:text-[#111111] px-3 py-2.5 text-left transition-colors cursor-pointer flex flex-col gap-0.5 min-h-[54px]';

      const nm = document.createElement('span');
      nm.className = 'text-xs sm:text-sm font-extrabold truncate';
      nm.textContent = hero.name;

      const rl = document.createElement('span');
      rl.className = 'text-[11px] font-semibold opacity-75 truncate';
      rl.textContent = hero.role?.join(' / ') || hero.title || 'Hero';

      cardBtn.append(nm, rl);
      cardBtn.addEventListener('click', () => selectHero(hero));
      grid.appendChild(cardBtn);
    });

    directoryBox.append(filterRow, hintRow, grid);
  };

  function formatPublishedDateId(isoStr) {
    if (!isoStr) return 'Tanggal tidak diketahui';
    const ms = Date.parse(isoStr);
    if (!Number.isFinite(ms)) return 'Tanggal tidak diketahui';
    return new Date(ms).toLocaleDateString('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  }

  function createYoutubeThumbnailBox(video) {
    const frame = document.createElement('div');
    frame.className =
      'relative aspect-video w-full overflow-hidden border-b-2 border-[var(--border-ink)] bg-[var(--bg-surface-muted)]';

    const safeThumb = sanitizeHttpUrl(video.thumbnailUrl);
    if (safeThumb) {
      const img = document.createElement('img');
      img.src = safeThumb;
      img.alt = video.title || 'Thumbnail YouTube';
      img.loading = 'lazy';
      img.decoding = 'async';
      img.referrerPolicy = 'no-referrer';
      img.className = 'w-full h-full object-cover object-center';
      let proxied = false;
      img.addEventListener('error', () => {
        if (!proxied) {
          proxied = true;
          img.src = `/api/proxy-image?url=${encodeURIComponent(safeThumb)}`;
          return;
        }
        frame.innerHTML = '';
        const fallback = document.createElement('div');
        fallback.className =
          'w-full h-full flex flex-col items-center justify-center p-4 text-center text-[var(--text-muted)] gap-1';
        fallback.append(
          createIcon('video', 22, 'opacity-60'),
          Object.assign(document.createElement('span'), {
            className: 'text-xs font-bold',
            textContent: 'Thumbnail video tidak dapat dimuat',
          })
        );
        frame.appendChild(fallback);
      });
      frame.appendChild(img);
    } else {
      const fallback = document.createElement('div');
      fallback.className =
        'w-full h-full flex flex-col items-center justify-center p-4 text-center text-[var(--text-muted)] gap-1';
      fallback.append(
        createIcon('video', 22, 'opacity-60'),
        Object.assign(document.createElement('span'), {
          className: 'text-xs font-bold',
          textContent: 'Thumbnail tidak tersedia',
        })
      );
      frame.appendChild(fallback);
    }

    if (video.durationText) {
      const durBadge = document.createElement('span');
      durBadge.className =
        'absolute bottom-2 right-2 px-2 py-0.5 rounded-md bg-black/85 text-white text-[11px] font-black tabular-nums border border-white/25';
      durBadge.textContent = video.durationText;
      frame.appendChild(durBadge);
    }

    return frame;
  }

  function renderReferenceCard(entry, isHistorical) {
    if (entry.sourceType === 'tools-mi') {
      const { item: script, relevance } = entry;
      const itemCard = document.createElement('article');
      itemCard.className =
        'rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-canvas)] p-4 flex flex-col justify-between gap-3';

      const top = document.createElement('div');
      top.className = 'flex flex-col gap-1.5';

      const metaLine = document.createElement('div');
      metaLine.className = 'flex flex-wrap items-center justify-between gap-2 text-[11px] font-extrabold uppercase tracking-wide';

      const matchLabel = document.createElement('span');
      matchLabel.className =
        relevance.level === 'exact'
          ? 'text-emerald-700 dark:text-emerald-400'
          : 'text-[var(--text-primary)]';
      matchLabel.textContent = `${relevance.label} · Tools MI API`;

      const typeEl = document.createElement('span');
      typeEl.className = 'text-[var(--text-muted)]';
      const fileTypeText = String(
        script.fileType || script.type || script.format || script.ext || 'Preset'
      ).trim();
      typeEl.textContent = isHistorical ? `${fileTypeText} · Lama (> 6 Bulan)` : fileTypeText;

      metaLine.append(matchLabel, typeEl);

      const sName = document.createElement('h5');
      sName.className = 'text-sm sm:text-base font-extrabold text-[var(--text-primary)]';
      sName.textContent = String(
        script.name || script.title || script.scriptName || 'Preset Tanpa Nama'
      );

      const sDesc = document.createElement('p');
      sDesc.className = 'text-xs text-[var(--text-secondary)] leading-relaxed line-clamp-3';
      sDesc.textContent = String(
        script.description || script.summary || 'Tidak ada deskripsi tambahan dari katalog.'
      );

      const sOrigin = document.createElement('p');
      sOrigin.className = 'text-[11px] font-semibold text-[var(--text-muted)]';
      const originLabel = String(
        script.sourceName || script.source || script.author || 'Tools MI API'
      ).trim();
      sOrigin.textContent = `Sumber asli: ${originLabel}`;

      top.append(metaLine, sName, sDesc, sOrigin);
      itemCard.appendChild(top);

      const linksRow = document.createElement('div');
      linksRow.className = 'flex flex-wrap items-center gap-2 pt-1';

      const downloadHref = sanitizeHttpUrl(
        script.downloadUrl || script.download || script.fileUrl || script.url
      );
      const sourceHref = sanitizeHttpUrl(
        script.sourceUrl || script.pageUrl || script.referenceUrl
      );

      if (downloadHref) {
        const dlLink = document.createElement('a');
        dlLink.href = downloadHref;
        dlLink.target = '_blank';
        dlLink.rel = 'noopener noreferrer';
        dlLink.className =
          'trove-btn trove-btn-primary !min-h-[40px] !px-3.5 text-xs font-extrabold whitespace-nowrap';
        dlLink.append(createIcon('externalLink', 14), document.createTextNode('Lihat Tautan'));
        linksRow.appendChild(dlLink);
      }

      if (sourceHref && sourceHref !== downloadHref) {
        const refLink = document.createElement('a');
        refLink.href = sourceHref;
        refLink.target = '_blank';
        refLink.rel = 'noopener noreferrer';
        refLink.className =
          'trove-btn trove-btn-secondary !min-h-[40px] !px-3.5 text-xs font-extrabold whitespace-nowrap';
        refLink.append(createIcon('externalLink', 14), document.createTextNode('Sumber'));
        linksRow.appendChild(refLink);
      }

      if (linksRow.childElementCount > 0) {
        itemCard.appendChild(linksRow);
      }
      return itemCard;
    }

    // Kartu Video Referensi YouTube Data API v3
    const { item: video, relevance, ageInfo } = entry;
    const ytCard = document.createElement('article');
    ytCard.className = `rounded-xl border-2 border-[var(--border-ink)] overflow-hidden flex flex-col justify-between ${
      isHistorical
        ? 'bg-[var(--bg-surface-muted)]/60 text-[var(--text-primary)]'
        : 'bg-[var(--bg-canvas)] text-[var(--text-primary)]'
    }`;

    const topWrap = document.createElement('div');
    topWrap.className = 'flex flex-col';
    topWrap.appendChild(createYoutubeThumbnailBox(video));

    const body = document.createElement('div');
    body.className = 'p-4 flex flex-col gap-2';

    const topMeta = document.createElement('div');
    topMeta.className = 'flex flex-wrap items-center justify-between gap-1.5 text-[11px] font-extrabold uppercase tracking-wide';

    const matchEl = document.createElement('span');
    matchEl.className =
      relevance.level === 'exact'
        ? 'text-emerald-700 dark:text-emerald-400'
        : 'text-[var(--text-primary)]';
    matchEl.textContent = `${relevance.label} · YouTube`;

    const ageEl = document.createElement('span');
    ageEl.className = isHistorical
      ? 'px-1.5 py-0.5 rounded border border-[var(--border-ink)] bg-[var(--pop-butter)] text-[#111111]'
      : 'text-[var(--text-muted)]';
    ageEl.textContent = ageInfo.label;

    topMeta.append(matchEl, ageEl);

    const titleEl = document.createElement('h5');
    titleEl.className = 'text-sm sm:text-base font-extrabold leading-snug line-clamp-2';
    titleEl.textContent = video.title || 'Video YouTube';

    const descEl = document.createElement('p');
    descEl.className = 'text-xs text-[var(--text-secondary)] leading-relaxed line-clamp-2';
    descEl.textContent = video.description || 'Deskripsi tidak tersedia dari snippet YouTube.';

    const attributionLine = document.createElement('p');
    attributionLine.className = 'text-xs font-bold text-[var(--text-secondary)] flex flex-wrap items-center gap-x-1.5 gap-y-0.5';

    const chPrefix = document.createElement('span');
    chPrefix.textContent = 'Channel:';
    const safeChannelUrl = sanitizeHttpUrl(video.channelUrl);
    if (safeChannelUrl) {
      const chLink = document.createElement('a');
      chLink.href = safeChannelUrl;
      chLink.target = '_blank';
      chLink.rel = 'noopener noreferrer';
      chLink.className = 'underline underline-offset-2 font-extrabold text-[var(--text-primary)] hover:opacity-75';
      chLink.textContent = video.channelTitle || 'Channel YouTube';
      attributionLine.append(chPrefix, chLink);
    } else {
      const chText = document.createElement('span');
      chText.className = 'font-extrabold text-[var(--text-primary)]';
      chText.textContent = video.channelTitle || 'Channel YouTube';
      attributionLine.append(chPrefix, chText);
    }

    const statsParts = [
      `Publikasi: ${formatPublishedDateId(video.publishedAt)}`,
      typeof video.viewCount === 'number'
        ? `${video.viewCount.toLocaleString('id-ID')} tayangan`
        : '',
    ].filter(Boolean);

    const metaFooterText = document.createElement('p');
    metaFooterText.className = 'text-[11px] font-semibold text-[var(--text-muted)] tabular-nums';
    metaFooterText.textContent = statsParts.join(' · ');

    body.append(topMeta, titleEl, descEl, attributionLine, metaFooterText);
    topWrap.appendChild(body);

    const footerBar = document.createElement('div');
    footerBar.className =
      'px-4 py-3 border-t border-[var(--border-ink)]/20 bg-[var(--bg-surface)] flex flex-col gap-2';

    const actionBtnRow = document.createElement('div');
    actionBtnRow.className = 'flex flex-wrap items-center gap-2';

    const videoId = String(video.videoId || '').trim();
    const isExpanded = Boolean(videoId && expandedAnalysisVideoIds.has(videoId));
    const currentAnalysisState = videoId ? videoAnalysisStateMap.get(videoId) : null;

    const analyzeBtn = document.createElement('button');
    analyzeBtn.type = 'button';
    analyzeBtn.className =
      'trove-btn trove-btn-primary !min-h-[40px] !px-3.5 text-xs font-extrabold whitespace-nowrap flex-1 min-w-[190px]';

    const syncAnalyzeBtnLabel = () => {
      analyzeBtn.innerHTML = '';
      const st = videoId ? videoAnalysisStateMap.get(videoId) : null;
      const openNow = Boolean(videoId && expandedAnalysisVideoIds.has(videoId));
      if (st?.loading) {
        analyzeBtn.disabled = true;
        analyzeBtn.append(
          createIcon('loader', 14, 'trove-spin shrink-0'),
          document.createTextNode('Menganalisis Video...')
        );
      } else {
        analyzeBtn.disabled = false;
        analyzeBtn.append(
          createIcon(openNow && st?.data ? 'chevronUp' : 'search', 14, 'shrink-0'),
          document.createTextNode(
            openNow && st?.data
              ? 'TUTUP PANEL ANALISIS'
              : st?.data
                ? 'LIHAT HASIL LINK & REPLACE'
                : 'CARI LINK & INFO REPLACE'
          )
        );
      }
    };
    syncAnalyzeBtnLabel();

    const analysisSlot = document.createElement('div');
    analysisSlot.className = 'hidden border-t-2 border-[var(--border-ink)] bg-[var(--bg-surface)]';
    if (videoId) {
      videoAnalysisSlotMap.set(videoId, analysisSlot);
      videoAnalysisBtnSyncMap.set(videoId, syncAnalyzeBtnLabel);
    }

    analyzeBtn.addEventListener('click', () => {
      if (!videoId) return;
      const st = videoAnalysisStateMap.get(videoId);
      const isCurrentlyOpen = expandedAnalysisVideoIds.has(videoId);
      if (isCurrentlyOpen && (st?.data || st?.error)) {
        expandedAnalysisVideoIds.delete(videoId);
        renderVideoAnalysisPanelIntoSlot(videoId, video);
        syncAnalyzeBtnLabel();
        return;
      }
      expandedAnalysisVideoIds.add(videoId);
      analyzeYouTubeVideo(video, { forceRefresh: false });
      syncAnalyzeBtnLabel();
    });

    actionBtnRow.appendChild(analyzeBtn);

    const safeWatchUrl = sanitizeHttpUrl(video.videoUrl);
    if (safeWatchUrl) {
      const watchLink = document.createElement('a');
      watchLink.href = safeWatchUrl;
      watchLink.target = '_blank';
      watchLink.rel = 'noopener noreferrer';
      watchLink.className =
        'trove-btn trove-btn-secondary !min-h-[40px] !px-3.5 text-xs font-extrabold whitespace-nowrap shrink-0';
      watchLink.append(createIcon('externalLink', 13), document.createTextNode('Buka Video Asli'));
      actionBtnRow.appendChild(watchLink);
    }

    const originNote = document.createElement('span');
    originNote.className = 'text-[11px] font-bold text-[var(--text-muted)]';
    originNote.textContent = 'Sumber asli: YouTube · Analisis dijalankan inline di Trove tanpa keluar halaman';

    footerBar.append(actionBtnRow, originNote);

    ytCard.append(topWrap, footerBar, analysisSlot);

    if (videoId && (isExpanded || currentAnalysisState?.loading)) {
      renderVideoAnalysisPanelIntoSlot(videoId, video, analysisSlot, syncAnalyzeBtnLabel);
    }

    return ytCard;
  }

  function copyTextToClipboard(text, buttonEl, defaultLabel) {
    const finishFeedback = () => {
      if (typeof showToast === 'function') {
        showToast('Link berhasil disalin ke clipboard.', 'success');
      }
      if (buttonEl) {
        buttonEl.innerHTML = '';
        buttonEl.append(createIcon('check', 13, 'shrink-0'), document.createTextNode('Tersalin'));
        setTimeout(() => {
          buttonEl.innerHTML = '';
          buttonEl.append(createIcon('copy', 13, 'shrink-0'), document.createTextNode(defaultLabel));
        }, 1600);
      }
    };

    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      navigator.clipboard.writeText(text).then(finishFeedback).catch(() => {
        if (typeof showToast === 'function') {
          showToast('Gagal menyalin otomatis. Salin URL secara manual.', 'error');
        }
      });
      return;
    }

    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      finishFeedback();
    } catch {
      if (typeof showToast === 'function') {
        showToast('Clipboard tidak tersedia di browser ini.', 'error');
      }
    }
  }

  function getCategoryBadgeClass(category) {
    switch (category) {
      case 'direct_download':
        return 'bg-[var(--pop-mint)] text-[#111111]';
      case 'file_hosting':
        return 'bg-[var(--pop-sky)] text-[#111111]';
      case 'repository':
        return 'bg-[var(--pop-lavender)] text-[#111111]';
      case 'telegram':
        return 'bg-[var(--pop-butter)] text-[#111111]';
      case 'short_url':
        return 'bg-[var(--pop-yellow)] text-[#111111]';
      case 'tutorial':
        return 'bg-[var(--bg-surface-muted)] text-[var(--text-primary)]';
      default:
        return 'bg-[var(--pop-coral)]/25 text-[var(--text-primary)]';
    }
  }

  function getCertaintyBadgeClass(certaintyOrStatus) {
    if (
      certaintyOrStatus === 'Terverifikasi' ||
      certaintyOrStatus === 'Explicitly Mentioned'
    ) {
      return 'bg-[var(--pop-mint)] text-[#111111]';
    }
    if (
      certaintyOrStatus === 'Disebutkan sumber' ||
      certaintyOrStatus === 'Inferred'
    ) {
      return 'bg-[var(--pop-yellow)] text-[#111111]';
    }
    return 'bg-[var(--bg-surface-muted)] text-[var(--text-secondary)]';
  }

  function formatBytesReadable(bytes) {
    const n = Number(bytes);
    if (!Number.isFinite(n) || n <= 0) return '';
    if (n < 1024) return `${n} B`;
    if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
    if (n < 1024 * 1024 * 1024) return `${(n / (1024 * 1024)).toFixed(2)} MB`;
    return `${(n / (1024 * 1024 * 1024)).toFixed(2)} GB`;
  }

  function parseFilenameFromDispositionHeader(headerVal) {
    if (!headerVal || typeof headerVal !== 'string') return '';
    const utf8 = headerVal.match(/filename\*=UTF-8''([^;]+)/i);
    if (utf8?.[1]) {
      try {
        return decodeURIComponent(utf8[1].trim());
      } catch {
        return utf8[1].trim();
      }
    }
    const plain = headerVal.match(/filename="?([^";]+)"?/i);
    return plain?.[1] ? plain[1].trim() : '';
  }

  async function startDirectLinkDownload(videoId, linkItem, onStateUpdate) {
    const dlKey = `${videoId}::${linkItem.id || linkItem.originalUrl}`;
    const prev = linkDownloadStateMap.get(dlKey);
    if (prev?.controller) {
      prev.controller.abort();
    }

    const targetUrl = linkItem.resolvedUrl || linkItem.originalUrl;
    const safeTarget = sanitizeHttpUrl(targetUrl);
    if (!safeTarget || linkItem.blockedByPrivateNetwork || linkItem.blockedByGate || !linkItem.isDownloadableDirect) {
      linkDownloadStateMap.set(dlKey, {
        status: linkItem.blockedByGate ? 'restricted' : 'error',
        progressPct: null,
        loadedBytes: 0,
        totalBytes: linkItem.contentLength || null,
        message: linkItem.blockedByGate
          ? 'Access Restricted — gunakan Open Original Source untuk membuka halaman asli.'
          : 'Direct download hanya aktif untuk file direct download terverifikasi.',
        fileName: linkItem.fileName || '',
        controller: null,
      });
      if (typeof onStateUpdate === 'function') onStateUpdate();
      return;
    }

    const controller = new AbortController();
    const dlState = {
      status: 'downloading',
      progressPct: linkItem.contentLength ? 0 : null,
      loadedBytes: 0,
      totalBytes: typeof linkItem.contentLength === 'number' ? linkItem.contentLength : null,
      message: 'Memulai koneksi streaming aman dari Trove...',
      fileName: linkItem.fileName || 'trove-file.bin',
      controller,
    };
    linkDownloadStateMap.set(dlKey, dlState);
    if (typeof onStateUpdate === 'function') onStateUpdate();

    try {
      const proxyUrl = new URL('/api/tools-mi/youtube/download', window.location.origin);
      proxyUrl.searchParams.set('url', safeTarget);
      if (linkItem.fileName) proxyUrl.searchParams.set('filename', linkItem.fileName);

      const res = await fetch(proxyUrl.toString(), {
        method: 'GET',
        signal: controller.signal,
      });

      if (!res.ok) {
        let errJson = null;
        try {
          errJson = await res.json();
        } catch {
          errJson = null;
        }
        const isRestricted = res.status === 422 || errJson?.errorCode === 'ACCESS_RESTRICTED_HTML';
        dlState.status = isRestricted ? 'restricted' : 'error';
        dlState.message =
          errJson?.error || `Gagal mengunduh (HTTP ${res.status}). Coba Retry atau Open Source.`;
        dlState.controller = null;
        if (typeof onStateUpdate === 'function') onStateUpdate();
        return;
      }

      const headerLen = Number(res.headers.get('content-length') || '');
      if (Number.isFinite(headerLen) && headerLen > 0) {
        dlState.totalBytes = headerLen;
      }
      const headerName = parseFilenameFromDispositionHeader(res.headers.get('content-disposition'));
      if (headerName) {
        dlState.fileName = headerName;
      }

      if (!res.body || typeof res.body.getReader !== 'function') {
        const blob = await res.blob();
        dlState.loadedBytes = blob.size;
        dlState.totalBytes = blob.size;
        dlState.progressPct = 100;
        dlState.status = 'completed';
        dlState.message = `Selesai diunduh (${formatBytesReadable(blob.size) || '0 B'}).`;
        dlState.controller = null;

        const objUrl = URL.createObjectURL(blob);
        const anchor = document.createElement('a');
        anchor.href = objUrl;
        anchor.download = dlState.fileName || 'trove-file.bin';
        document.body.appendChild(anchor);
        anchor.click();
        document.body.removeChild(anchor);
        setTimeout(() => URL.revokeObjectURL(objUrl), 5000);
        if (typeof onStateUpdate === 'function') onStateUpdate();
        return;
      }

      const reader = res.body.getReader();
      const chunks = [];
      let received = 0;
      let lastPaintAt = 0;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value) {
          chunks.push(value);
          received += value.byteLength;
          dlState.loadedBytes = received;
          if (dlState.totalBytes && dlState.totalBytes > 0) {
            dlState.progressPct = Math.min(100, Math.round((received / dlState.totalBytes) * 100));
            dlState.message = `Mengunduh ${dlState.progressPct}% (${formatBytesReadable(received)} / ${formatBytesReadable(dlState.totalBytes)})`;
          } else {
            dlState.progressPct = null;
            dlState.message = `Mengunduh (${formatBytesReadable(received)} diterima)...`;
          }

          const now = Date.now();
          if (now - lastPaintAt > 120) {
            lastPaintAt = now;
            if (typeof onStateUpdate === 'function') onStateUpdate();
          }
        }
      }

      const finalType = res.headers.get('content-type') || 'application/octet-stream';
      const blob = new Blob(chunks, { type: finalType });
      dlState.loadedBytes = blob.size;
      dlState.totalBytes = dlState.totalBytes || blob.size;
      dlState.progressPct = 100;
      dlState.status = 'completed';
      dlState.message = `Unduhan selesai: ${dlState.fileName} (${formatBytesReadable(blob.size) || '0 B'})`;
      dlState.controller = null;

      const objUrl = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = objUrl;
      anchor.download = dlState.fileName || 'trove-file.bin';
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
      setTimeout(() => URL.revokeObjectURL(objUrl), 5000);

      if (typeof showToast === 'function') {
        showToast(`Unduhan selesai: ${dlState.fileName}`, 'success');
      }
      if (typeof onStateUpdate === 'function') onStateUpdate();
    } catch (err) {
      if (err && err.name === 'AbortError') {
        dlState.status = 'idle';
        dlState.message = 'Unduhan dibatalkan.';
      } else {
        dlState.status = 'error';
        dlState.message =
          err instanceof Error
            ? `Gagal streaming: ${err.message}`
            : 'Unduhan gagal karena gangguan jaringan.';
      }
      dlState.controller = null;
      if (typeof onStateUpdate === 'function') onStateUpdate();
    }
  }

  function renderVideoAnalysisPanelIntoSlot(
    videoId,
    video,
    slotOverride = null,
    btnSyncFn = null
  ) {
    const slot = slotOverride || videoAnalysisSlotMap.get(videoId);
    const syncBtn = btnSyncFn || videoAnalysisBtnSyncMap.get(videoId);
    if (!slot) return;

    if (!expandedAnalysisVideoIds.has(videoId)) {
      slot.classList.add('hidden');
      slot.innerHTML = '';
      if (typeof syncBtn === 'function') syncBtn();
      return;
    }

    const st = videoAnalysisStateMap.get(videoId);
    if (!st) {
      slot.classList.add('hidden');
      slot.innerHTML = '';
      if (typeof syncBtn === 'function') syncBtn();
      return;
    }

    slot.classList.remove('hidden');
    slot.innerHTML = '';

    const wrap = document.createElement('div');
    wrap.className = 'p-4 flex flex-col gap-4 trove-fade-in';

    if (st.loading) {
      const loadBox = document.createElement('div');
      loadBox.className =
        'rounded-xl border-2 border-[var(--border-ink)]/50 bg-[var(--bg-canvas)] p-3.5 flex flex-col gap-2';

      const loadTop = document.createElement('div');
      loadTop.className = 'flex items-center gap-2.5 text-xs sm:text-sm font-extrabold';
      loadTop.append(
        createIcon('loader', 16, 'trove-spin shrink-0'),
        document.createTextNode(st.stepText || 'Menganalisis metadata video, komentar, balasan, dan redirect link...')
      );

      const progBar = document.createElement('div');
      progBar.className = 'w-full h-2 rounded-full bg-[var(--bg-surface-muted)] overflow-hidden border border-[var(--border-ink)]/30';
      const progFill = document.createElement('div');
      progFill.className = 'h-full w-2/3 bg-[var(--pop-yellow)] animate-pulse';
      progBar.appendChild(progFill);

      const progSub = document.createElement('p');
      progSub.className = 'text-[11px] font-semibold text-[var(--text-muted)]';
      progSub.textContent =
        'Memindai videos.list, commentThreads.list, comments.list, memvalidasi redirect tanpa bypass CAPTCHA, serta mengekstrak bukti replace.';

      loadBox.append(loadTop, progBar, progSub);
      wrap.appendChild(loadBox);
      slot.appendChild(wrap);
      if (typeof syncBtn === 'function') syncBtn();
      return;
    }

    if (st.error) {
      const errBanner = createStateBanner({
        icon: 'alert',
        tone: st.errorCode === 'YOUTUBE_API_KEY_MISSING' ? 'yellow' : 'coral',
        title: 'Analisis Video Gagal',
        description: st.error,
        actionLabel: 'Retry',
        onAction: () => analyzeYouTubeVideo(video, { forceRefresh: true }),
      });
      wrap.appendChild(errBanner);
      slot.appendChild(wrap);
      if (typeof syncBtn === 'function') syncBtn();
      return;
    }

    const data = st.data;
    if (!data) return;

    // Header Bar Panel Analisis
    const headBar = document.createElement('div');
    headBar.className =
      'flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[var(--border-ink)]/20';

    const headLeft = document.createElement('div');
    headLeft.className = 'min-w-0 flex flex-col gap-0.5';
    const headTitle = document.createElement('span');
    headTitle.className = 'text-xs font-black uppercase tracking-wider text-[var(--text-primary)]';
    headTitle.textContent = data.cached
      ? 'Hasil Analisis Video (Cache Aktif)'
      : 'Hasil Analisis Video (Terbaru)';
    const headSub = document.createElement('span');
    headSub.className = 'text-[11px] font-semibold text-[var(--text-muted)] tabular-nums';
    const cNote =
      data.commentsStatus === 'available'
        ? `${Number(data.commentsInspectedCount || 0)} komentar & balasan diperiksa`
        : data.commentsStatus === 'disabled'
          ? 'Komentar dinonaktifkan'
          : 'Komentar tidak tersedia';
    headSub.textContent = `Deskripsi & metadata diperiksa · ${cNote}`;
    headLeft.append(headTitle, headSub);

    const headActions = document.createElement('div');
    headActions.className = 'flex items-center gap-2 shrink-0';

    const reanalyzeBtn = document.createElement('button');
    reanalyzeBtn.type = 'button';
    reanalyzeBtn.className =
      'trove-btn trove-btn-secondary !min-h-[34px] !px-2.5 text-[11px] font-extrabold whitespace-nowrap';
    reanalyzeBtn.append(createIcon('refresh', 12, 'shrink-0'), document.createTextNode('Retry Analisis'));
    reanalyzeBtn.addEventListener('click', () =>
      analyzeYouTubeVideo(video, { forceRefresh: true })
    );

    const collapseBtn = document.createElement('button');
    collapseBtn.type = 'button';
    collapseBtn.className =
      'trove-btn trove-btn-secondary !min-h-[34px] !px-2.5 text-[11px] font-extrabold whitespace-nowrap';
    collapseBtn.append(createIcon('chevronUp', 12, 'shrink-0'), document.createTextNode('Tutup'));
    collapseBtn.addEventListener('click', () => {
      expandedAnalysisVideoIds.delete(videoId);
      renderVideoAnalysisPanelIntoSlot(videoId, video);
    });

    headActions.append(reanalyzeBtn, collapseBtn);
    headBar.append(headLeft, headActions);
    wrap.appendChild(headBar);

    const linksList = Array.isArray(data.links) ? data.links : [];
    const replaceList =
      Array.isArray(data.replaceInfo) && data.replaceInfo.length > 0
        ? data.replaceInfo
        : [
            {
              targetName: 'Belum diketahui',
              heroName: 'Belum diketahui',
              heroStatus: 'Unknown',
              skinName: 'Belum diketahui',
              skinStatus: 'Unknown',
              heroAndSkin: data.detectedHeroAndSkin || 'Belum diketahui',
              fileType: data.detectedFileType || 'Belum diketahui',
              effectsAndFeatures: data.detectedFeatures || 'Belum diketahui',
              sourceInfo: 'Tidak disebutkan di metadata yang tersedia',
              certainty: 'Belum diketahui',
              certaintyStatus: 'Unknown',
              confidence: 'Rendah',
              evidence: [],
            },
          ];

    // =========================================================================
    // BAGIAN 1: DOWNLOAD LINKS
    // =========================================================================
    const linksSection = document.createElement('section');
    linksSection.className = 'flex flex-col gap-2.5';

    const linksHeading = document.createElement('h6');
    linksHeading.className = 'text-xs font-black uppercase tracking-wider flex items-center gap-1.5';
    linksHeading.append(
      createIcon('download', 14, 'shrink-0'),
      document.createTextNode(`1. DOWNLOAD LINKS (${linksList.length})`)
    );
    linksSection.appendChild(linksHeading);

    if (linksList.length === 0) {
      const emptyLinkBox = document.createElement('div');
      emptyLinkBox.className =
        'rounded-xl border-2 border-dashed border-[var(--border-ink)]/40 bg-[var(--bg-canvas)] p-3.5 text-xs font-bold text-[var(--text-secondary)]';
      emptyLinkBox.textContent =
        data.commentsStatus === 'available'
          ? 'Tidak ditemukan link download pada deskripsi maupun komentar/balasan yang diperiksa.'
          : data.commentsStatus === 'disabled'
            ? 'Tidak ditemukan link pada deskripsi. Catatan: komentar video dinonaktifkan sehingga sumber komentar tidak dapat diperiksa.'
            : 'Tidak ditemukan link pada deskripsi. Catatan: komentar gagal diakses sehingga hasil pemeriksaan komentar belum lengkap.';
      linksSection.appendChild(emptyLinkBox);
    } else {
      linksList.forEach((linkItem) => {
        const dlKey = `${videoId}::${linkItem.id || linkItem.originalUrl}`;
        const lCard = document.createElement('div');
        lCard.className =
          'rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-canvas)] p-3 flex flex-col gap-2';

        const lTop = document.createElement('div');
        lTop.className = 'flex flex-wrap items-center justify-between gap-1.5';

        const platformBadge = document.createElement('span');
        platformBadge.className = 'text-xs font-black text-[var(--text-primary)]';
        platformBadge.textContent = linkItem.platformName || 'Host Eksternal';

        const badgesWrap = document.createElement('div');
        badgesWrap.className = 'flex flex-wrap items-center gap-1.5';

        const catBadge = document.createElement('span');
        catBadge.className = `px-2 py-0.5 rounded-md border border-[var(--border-ink)] text-[10px] font-black uppercase tracking-wide ${getCategoryBadgeClass(linkItem.category)}`;
        catBadge.textContent = linkItem.categoryLabel || 'Unknown';

        const locBadge = document.createElement('span');
        locBadge.className =
          'px-2 py-0.5 rounded-md border border-[var(--border-ink)]/40 bg-[var(--bg-surface)] text-[10px] font-bold text-[var(--text-secondary)]';
        locBadge.textContent = linkItem.sourceLocationLabel || 'Deskripsi';

        badgesWrap.append(catBadge, locBadge);

        if (linkItem.blockedByGate) {
          const gateBadge = document.createElement('span');
          gateBadge.className =
            'px-2 py-0.5 rounded-md border border-[var(--border-ink)] bg-[var(--pop-coral)] text-[#111111] text-[10px] font-black uppercase tracking-wide';
          gateBadge.textContent = 'Access Restricted';
          badgesWrap.appendChild(gateBadge);
        }

        lTop.append(platformBadge, badgesWrap);

        const origUrlEl = document.createElement('p');
        origUrlEl.className = 'text-[11px] font-mono break-all text-[var(--text-secondary)]';
        origUrlEl.textContent = linkItem.wasRedirected
          ? `URL Asli: ${linkItem.originalUrl}`
          : linkItem.originalUrl;

        lCard.append(lTop, origUrlEl);

        if (linkItem.wasRedirected && linkItem.resolvedUrl) {
          const resUrlEl = document.createElement('p');
          resUrlEl.className = 'text-[11px] font-mono break-all font-bold text-[var(--text-primary)]';
          resUrlEl.textContent = `Tujuan Redirect: ${linkItem.resolvedUrl}`;
          lCard.appendChild(resUrlEl);
        }

        const verifyLine = document.createElement('p');
        verifyLine.className = 'text-[11px] font-extrabold text-[var(--text-primary)]';
        verifyLine.textContent = `Status Verifikasi: ${linkItem.verificationLabel || 'Belum dapat diverifikasi'}`;
        lCard.appendChild(verifyLine);

        const sizeStr = formatBytesReadable(linkItem.contentLength);
        if (linkItem.fileName || linkItem.fileType || sizeStr) {
          const fileMetaEl = document.createElement('p');
          fileMetaEl.className = 'text-[11px] font-semibold text-[var(--text-muted)] tabular-nums';
          fileMetaEl.textContent = [
            linkItem.fileName && `File: ${linkItem.fileName}`,
            linkItem.fileType && `Tipe: ${linkItem.fileType}`,
            sizeStr && `Ukuran: ${sizeStr}`,
          ]
            .filter(Boolean)
            .join(' · ');
          lCard.appendChild(fileMetaEl);
        }

        if (linkItem.replaceInfo) {
          const repInfoBox = document.createElement('div');
          repInfoBox.className = 'rounded-lg border border-[var(--border-ink)]/50 bg-[var(--bg-surface)] p-2.5 flex flex-col gap-1 text-[11px]';

          const repHeader = document.createElement('div');
          repHeader.className = 'flex flex-wrap items-center justify-between gap-1.5';

          const repLabel = document.createElement('span');
          repLabel.className = 'font-black uppercase tracking-wide text-[var(--text-primary)]';
          repLabel.textContent = `Replace Target: ${linkItem.replaceInfo.summaryText || 'Belum diketahui'}`;

          const certBadge = document.createElement('span');
          certBadge.className = `px-2 py-0.5 rounded border border-[var(--border-ink)] text-[9px] font-black uppercase ${getCertaintyBadgeClass(linkItem.replaceInfo.certaintyStatus)}`;
          certBadge.textContent = linkItem.replaceInfo.certaintyStatus;

          repHeader.append(repLabel, certBadge);
          repInfoBox.appendChild(repHeader);

          if (linkItem.replaceInfo.sourceNote) {
            const noteEl = document.createElement('span');
            noteEl.className = 'text-[11px] font-medium text-[var(--text-secondary)]';
            noteEl.textContent = `Sumber: ${linkItem.replaceInfo.sourceNote}`;
            repInfoBox.appendChild(noteEl);
          }

          if (linkItem.replaceInfo.evidenceSnippet) {
            const snipEl = document.createElement('span');
            snipEl.className = 'font-mono text-[10px] text-[var(--text-muted)] bg-[var(--bg-canvas)] rounded px-2 py-1 border border-[var(--border-ink)]/30 break-words';
            snipEl.textContent = `"${linkItem.replaceInfo.evidenceSnippet}"`;
            repInfoBox.appendChild(snipEl);
          }

          lCard.appendChild(repInfoBox);
        }

        const secBox = document.createElement('div');
        secBox.className = `rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold flex items-start gap-1.5 ${
          linkItem.blockedByPrivateNetwork
            ? 'border-red-600 bg-red-500/15 text-red-700 dark:text-red-300'
            : linkItem.blockedByGate
              ? 'border-[var(--border-ink)] bg-[var(--pop-coral)]/20 text-[var(--text-primary)]'
              : 'border-[var(--border-ink)]/35 bg-[var(--pop-butter)]/35 text-[var(--text-secondary)]'
        }`;
        secBox.append(
          createIcon(
            linkItem.blockedByPrivateNetwork || linkItem.blockedByGate ? 'alert' : 'shield',
            13,
            'shrink-0 mt-0.5'
          ),
          document.createTextNode(`${linkItem.securityLabel}: ${linkItem.securityNote}`)
        );
        lCard.appendChild(secBox);

        // Progress bar area (Download Manager live status)
        const progressBox = document.createElement('div');
        progressBox.className = 'hidden rounded-lg border border-[var(--border-ink)]/40 bg-[var(--bg-surface)] p-2.5 flex flex-col gap-1.5';

        const targetHref = sanitizeHttpUrl(linkItem.resolvedUrl || linkItem.originalUrl);
        const btnRow = document.createElement('div');
        btnRow.className = 'flex flex-wrap items-center gap-2 pt-0.5';

        const syncDownloadUi = () => {
          const dlState = linkDownloadStateMap.get(dlKey);
          btnRow.innerHTML = '';
          progressBox.innerHTML = '';

          const canDirect =
            Boolean(targetHref) &&
            Boolean(linkItem.isDownloadableDirect) &&
            !linkItem.blockedByPrivateNetwork &&
            !linkItem.blockedByGate;

          // 1. Download button (hanya aktif jika Direct Download terverifikasi)
          const dlBtn = document.createElement('button');
          dlBtn.type = 'button';
          if (dlState?.status === 'downloading') {
            dlBtn.className =
              'trove-btn trove-btn-secondary !min-h-[36px] !px-3 text-[11px] font-extrabold whitespace-nowrap';
            dlBtn.append(createIcon('x', 13, 'shrink-0'), document.createTextNode('Batal Unduh'));
            dlBtn.addEventListener('click', () => {
              dlState.controller?.abort();
            });
          } else {
            dlBtn.className = canDirect
              ? 'trove-btn trove-btn-primary !min-h-[36px] !px-3 text-[11px] font-extrabold whitespace-nowrap'
              : 'trove-btn trove-btn-secondary !min-h-[36px] !px-3 text-[11px] font-extrabold whitespace-nowrap opacity-55 cursor-not-allowed';
            dlBtn.disabled = !canDirect;
            dlBtn.title = canDirect
              ? 'Unduh langsung secara aman melalui stream Trove'
              : linkItem.blockedByGate
                ? 'Access Restricted (CAPTCHA/Login) — gunakan Open Original Source'
                : 'Download langsung hanya tersedia untuk link Direct Download terverifikasi';
            dlBtn.append(
              createIcon('download', 13, 'shrink-0'),
              document.createTextNode(
                dlState?.status === 'completed' ? 'Download Lagi' : 'Download'
              )
            );
            if (canDirect) {
              dlBtn.addEventListener('click', () => {
                startDirectLinkDownload(videoId, linkItem, syncDownloadUi);
              });
            }
          }
          btnRow.appendChild(dlBtn);

          // 2. Open Source / Open Original Source button
          if (targetHref && !linkItem.blockedByPrivateNetwork) {
            const openBtn = document.createElement('a');
            openBtn.href = targetHref;
            openBtn.target = '_blank';
            openBtn.rel = 'noopener noreferrer';
            openBtn.className =
              !canDirect
                ? 'trove-btn trove-btn-primary !min-h-[36px] !px-3 text-[11px] font-extrabold whitespace-nowrap'
                : 'trove-btn trove-btn-secondary !min-h-[36px] !px-3 text-[11px] font-extrabold whitespace-nowrap';
            openBtn.append(
              createIcon('externalLink', 13, 'shrink-0'),
              document.createTextNode(
                linkItem.blockedByGate ? 'Open Original Source' : 'Open Source'
              )
            );
            btnRow.appendChild(openBtn);
          }

          // 3. Copy Link button
          const copyHref = linkItem.blockedByPrivateNetwork
            ? ''
            : targetHref || linkItem.originalUrl;
          if (copyHref) {
            const copyBtn = document.createElement('button');
            copyBtn.type = 'button';
            copyBtn.className =
              'trove-btn trove-btn-secondary !min-h-[36px] !px-3 text-[11px] font-extrabold whitespace-nowrap';
            copyBtn.append(createIcon('copy', 13, 'shrink-0'), document.createTextNode('Copy Link'));
            copyBtn.addEventListener('click', () =>
              copyTextToClipboard(copyHref, copyBtn, 'Copy Link')
            );
            btnRow.appendChild(copyBtn);
          }

          // 4. Retry button (retry download jika error, atau re-verifikasi link)
          if (!linkItem.blockedByPrivateNetwork) {
            const retryBtn = document.createElement('button');
            retryBtn.type = 'button';
            retryBtn.className =
              'trove-btn trove-btn-secondary !min-h-[36px] !px-3 text-[11px] font-extrabold whitespace-nowrap';
            retryBtn.append(createIcon('refresh', 13, 'shrink-0'), document.createTextNode('Retry'));
            retryBtn.addEventListener('click', () => {
              if (dlState && (dlState.status === 'error' || dlState.status === 'restricted') && canDirect) {
                startDirectLinkDownload(videoId, linkItem, syncDownloadUi);
              } else {
                analyzeYouTubeVideo(video, { forceRefresh: true });
              }
            });
            btnRow.appendChild(retryBtn);
          }

          // Live Download Manager Progress UI
          if (dlState && dlState.status !== 'idle') {
            progressBox.classList.remove('hidden');
            const stRow = document.createElement('div');
            stRow.className = 'flex items-center justify-between gap-2 text-[11px] font-bold';
            const stMsg = document.createElement('span');
            stMsg.className =
              dlState.status === 'error' || dlState.status === 'restricted'
                ? 'text-red-700 dark:text-red-300'
                : dlState.status === 'completed'
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : 'text-[var(--text-primary)]';
            stMsg.textContent = dlState.message;

            const stPct = document.createElement('span');
            stPct.className = 'font-black tabular-nums shrink-0';
            stPct.textContent =
              typeof dlState.progressPct === 'number' ? `${dlState.progressPct}%` : '';

            stRow.append(stMsg, stPct);

            const barOuter = document.createElement('div');
            barOuter.className =
              'w-full h-2 rounded-full bg-[var(--bg-surface-muted)] overflow-hidden border border-[var(--border-ink)]/30';
            const barInner = document.createElement('div');
            barInner.className =
              dlState.status === 'completed'
                ? 'h-full bg-[var(--pop-mint)] transition-all'
                : dlState.status === 'error' || dlState.status === 'restricted'
                  ? 'h-full bg-[var(--pop-coral)] w-full'
                  : typeof dlState.progressPct === 'number'
                    ? 'h-full bg-[var(--pop-sky)] transition-all'
                    : 'h-full w-1/2 bg-[var(--pop-yellow)] animate-pulse';
            if (typeof dlState.progressPct === 'number' && dlState.status !== 'error' && dlState.status !== 'restricted') {
              barInner.style.width = `${dlState.progressPct}%`;
            }
            barOuter.appendChild(barInner);
            progressBox.append(stRow, barOuter);
          } else {
            progressBox.classList.add('hidden');
          }
        };

        syncDownloadUi();
        lCard.append(progressBox, btnRow);
        linksSection.appendChild(lCard);
      });
    }
    wrap.appendChild(linksSection);

    // =========================================================================
    // BAGIAN 2: REPLACE INFORMATION (Strictly separating Explicitly Mentioned vs Inferred vs Unknown)
    // =========================================================================
    const replaceSection = document.createElement('section');
    replaceSection.className = 'flex flex-col gap-2.5';

    const replaceHeading = document.createElement('h6');
    replaceHeading.className = 'text-xs font-black uppercase tracking-wider flex items-center gap-1.5';
    replaceHeading.append(
      createIcon('layers', 14, 'shrink-0'),
      document.createTextNode('2. REPLACE INFORMATION')
    );
    replaceSection.appendChild(replaceHeading);

    replaceList.forEach((rep) => {
      const rCard = document.createElement('div');
      rCard.className =
        'rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-canvas)] p-3 flex flex-col gap-2';

      const rHead = document.createElement('div');
      rHead.className = 'flex flex-wrap items-center justify-between gap-2';

      const rTarget = document.createElement('span');
      rTarget.className = 'text-xs sm:text-sm font-black text-[var(--text-primary)]';
      rTarget.textContent = rep.targetName || 'Belum diketahui';

      const rBadges = document.createElement('div');
      rBadges.className = 'flex flex-wrap items-center gap-1.5';

      const certStatusText = rep.certaintyStatus || (
        rep.certainty === 'Terverifikasi'
          ? 'Explicitly Mentioned'
          : rep.certainty === 'Disebutkan sumber'
            ? 'Inferred'
            : 'Unknown'
      );

      const rCert = document.createElement('span');
      rCert.className = `px-2 py-0.5 rounded-md border border-[var(--border-ink)] text-[10px] font-black uppercase tracking-wide ${getCertaintyBadgeClass(certStatusText)}`;
      rCert.textContent = certStatusText;

      const rConf = document.createElement('span');
      rConf.className =
        'px-2 py-0.5 rounded-md border border-[var(--border-ink)]/40 bg-[var(--bg-surface)] text-[10px] font-bold text-[var(--text-secondary)]';
      rConf.textContent = `Confidence: ${rep.confidence || 'Rendah'}`;

      rBadges.append(rCert, rConf);
      rHead.append(rTarget, rBadges);
      rCard.appendChild(rHead);

      // Helper baris dengan status eksplisit terpisah
      const addStatusRow = (label, value, statusLabel) => {
        const row = document.createElement('div');
        row.className = 'flex flex-wrap items-center gap-1.5 text-[11px] leading-snug text-[var(--text-secondary)]';
        const kSpan = document.createElement('span');
        kSpan.className = 'font-extrabold text-[var(--text-primary)]';
        kSpan.textContent = `${label}:`;
        const vSpan = document.createElement('span');
        vSpan.className = 'font-bold text-[var(--text-primary)]';
        vSpan.textContent = value || 'Belum diketahui';
        row.append(kSpan, vSpan);
        if (statusLabel) {
          const sBadge = document.createElement('span');
          sBadge.className = `px-1.5 py-0.5 rounded border border-[var(--border-ink)]/50 text-[9px] font-black uppercase ${getCertaintyBadgeClass(statusLabel)}`;
          sBadge.textContent = statusLabel;
          row.appendChild(sBadge);
        }
        rCard.appendChild(row);
      };

      addStatusRow('Hero', rep.heroName || 'Belum diketahui', rep.heroStatus || 'Unknown');
      addStatusRow('Skin', rep.skinName || 'Belum diketahui', rep.skinStatus || 'Unknown');

      const rows = [
        ['Tipe File', rep.fileType || 'Belum diketahui'],
        ['Efek / Fitur (Klaim Video)', rep.effectsAndFeatures || 'Belum diketahui'],
        ['Sumber Metadata', rep.sourceInfo || 'Belum diketahui'],
      ];
      rows.forEach(([k, v]) => {
        const line = document.createElement('p');
        line.className = 'text-[11px] leading-snug text-[var(--text-secondary)]';
        const keySpan = document.createElement('span');
        keySpan.className = 'font-extrabold text-[var(--text-primary)]';
        keySpan.textContent = `${k}: `;
        line.append(keySpan, document.createTextNode(v));
        rCard.appendChild(line);
      });

      replaceSection.appendChild(rCard);
    });

    const replaceDisclaimer = document.createElement('p');
    replaceDisclaimer.className = 'text-[11px] font-medium text-[var(--text-muted)]';
    replaceDisclaimer.textContent =
      'Status Explicitly Mentioned hanya diberikan bila tertulis di judul, deskripsi, atau komentar kreator. Data tag/komentar lain dipisahkan sebagai Inferred dan tidak pernah digabung.';
    replaceSection.appendChild(replaceDisclaimer);
    wrap.appendChild(replaceSection);

    // =========================================================================
    // BAGIAN 3: SOURCE EVIDENCE
    // =========================================================================
    const evidenceSection = document.createElement('section');
    evidenceSection.className = 'flex flex-col gap-2';

    const evidenceHeading = document.createElement('h6');
    evidenceHeading.className = 'text-xs font-black uppercase tracking-wider flex items-center gap-1.5';
    evidenceHeading.append(
      createIcon('quote', 14, 'shrink-0'),
      document.createTextNode('3. SOURCE EVIDENCE')
    );
    evidenceSection.appendChild(evidenceHeading);

    const evidenceItems = [];
    replaceList.forEach((rep) => {
      if (Array.isArray(rep.evidence)) {
        rep.evidence.forEach((ev) => {
          if (ev?.snippet) {
            evidenceItems.push({
              tag: `${rep.targetName} · ${ev.source || 'Metadata'}`,
              author: ev.authorName || '',
              snippet: ev.snippet,
            });
          }
        });
      }
    });
    linksList.forEach((lnk) => {
      if (Array.isArray(lnk.sources)) {
        lnk.sources.forEach((src) => {
          if (src?.contextSnippet) {
            evidenceItems.push({
              tag: `${lnk.platformName || 'Link'} · ${src.locationLabel || src.location}`,
              author: src.authorName || '',
              snippet: src.contextSnippet,
            });
          }
        });
      }
    });

    if (evidenceItems.length === 0) {
      const emptyEv = document.createElement('div');
      emptyEv.className =
        'rounded-xl border border-dashed border-[var(--border-ink)]/40 bg-[var(--bg-canvas)] p-3 text-[11px] font-semibold text-[var(--text-muted)]';
      emptyEv.textContent =
        'Tidak ada kutipan teks spesifik untuk replace atau tautan pada deskripsi/komentar yang dapat diakses.';
      evidenceSection.appendChild(emptyEv);
    } else {
      const evCard = document.createElement('div');
      evCard.className =
        'rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-canvas)] p-3 flex flex-col gap-2 max-h-[220px] overflow-y-auto';

      evidenceItems.slice(0, 10).forEach((ev) => {
        const item = document.createElement('div');
        item.className = 'text-[11px] border-l-2 border-[var(--border-ink)] pl-2.5 flex flex-col gap-0.5';

        const meta = document.createElement('span');
        meta.className = 'font-black text-[var(--text-primary)]';
        meta.textContent = ev.author ? `${ev.tag} (${ev.author})` : ev.tag;

        const snip = document.createElement('span');
        snip.className = 'font-mono text-[var(--text-secondary)] break-words';
        snip.textContent = `"${ev.snippet}"`;

        item.append(meta, snip);
        evCard.appendChild(item);
      });

      evidenceSection.appendChild(evCard);
    }
    wrap.appendChild(evidenceSection);

    // =========================================================================
    // BAGIAN 4: VERIFICATION STATUS
    // =========================================================================
    const verifySection = document.createElement('section');
    verifySection.className = 'flex flex-col gap-2';

    const verifyHeading = document.createElement('h6');
    verifyHeading.className = 'text-xs font-black uppercase tracking-wider flex items-center gap-1.5';
    verifyHeading.append(
      createIcon('shieldCheck', 14, 'shrink-0'),
      document.createTextNode('4. VERIFICATION STATUS')
    );
    verifySection.appendChild(verifyHeading);

    const verifyCard = document.createElement('div');
    verifyCard.className =
      'rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-canvas)] p-3 flex flex-col gap-1.5 text-[11px]';

    const commentScanText =
      data.commentsStatus === 'available'
        ? `Tersedia — ${Number(data.commentsInspectedCount || 0)} komentar & balasan dipindai (${Number(data.commentsPagesScanned || 1)} halaman commentThreads.list, +${Number(data.repliesViaCommentsListCount || 0)} balasan via comments.list).`
        : data.commentsStatus === 'disabled'
          ? 'Komentar Dinonaktifkan — Trove tidak dapat memeriksa komentar atau balasan.'
          : 'Komentar Tidak Tersedia — gagal mengambil komentar/balasan sementara waktu.';

    const directCount = linksList.filter((l) => l.isDownloadableDirect).length;
    const restrictedCount = linksList.filter((l) => l.blockedByGate).length;
    const ssrfCount = linksList.filter((l) => l.blockedByPrivateNetwork).length;
    const hostingCount = linksList.filter(
      (l) => l.category === 'file_hosting' || l.category === 'repository' || l.category === 'telegram'
    ).length;

    const statusLines = [
      ['Cakupan Sumber', `Deskripsi video (videos.list) · ${commentScanText}`],
      [
        'Ringkasan Link',
        `${linksList.length} link diperiksa · ${directCount} direct download siap stream · ${hostingCount} halaman hosting/repo/telegram · ${restrictedCount} access restricted · ${ssrfCount} diblokir SSRF`,
      ],
      [
        'Perlindungan Keamanan',
        'Validasi URL publik, blokir IP privat/localhost/port non-80/443, maks 5 redirect hop, tanpa bypass CAPTCHA, tanpa auto-download, dan tanpa eksekusi file.',
      ],
    ];

    statusLines.forEach(([label, val]) => {
      const p = document.createElement('p');
      p.className = 'leading-snug text-[var(--text-secondary)]';
      const k = document.createElement('span');
      k.className = 'font-extrabold text-[var(--text-primary)]';
      k.textContent = `${label}: `;
      p.append(k, document.createTextNode(val));
      verifyCard.appendChild(p);
    });

    if (Array.isArray(data.warnings) && data.warnings.length > 0) {
      const warnBox = document.createElement('p');
      warnBox.className =
        'mt-1 rounded-lg border border-[var(--border-ink)]/40 bg-[var(--pop-butter)]/50 px-2.5 py-1.5 font-bold text-[var(--text-primary)]';
      warnBox.textContent = `Catatan: ${data.warnings.join(' ')}`;
      verifyCard.appendChild(warnBox);
    }

    verifySection.appendChild(verifyCard);
    wrap.appendChild(verifySection);

    slot.appendChild(wrap);
    if (typeof syncBtn === 'function') syncBtn();
  }

  async function analyzeYouTubeVideo(video, { forceRefresh = false } = {}) {
    const videoId = String(video?.videoId || '').trim();
    if (!videoId || !selectedSkin) return;

    const cacheKey = `${videoId}::${selectedSkin.heroName.toLowerCase()}::${selectedSkin.skinName.toLowerCase()}`;
    if (!forceRefresh && youtubeAnalyzeSessionCache.has(cacheKey)) {
      const cached = youtubeAnalyzeSessionCache.get(cacheKey);
      if (cached && Date.now() < cached.expiresAt) {
        videoAnalysisStateMap.set(videoId, {
          loading: false,
          stepText: '',
          error: '',
          errorCode: '',
          data: { ...cached.data, cached: true },
        });
        renderVideoAnalysisPanelIntoSlot(videoId, video);
        return;
      }
      youtubeAnalyzeSessionCache.delete(cacheKey);
    }

    const prevCtrl = videoAnalyzeAborts.get(videoId);
    if (prevCtrl) prevCtrl.abort();
    const controller = new AbortController();
    videoAnalyzeAborts.set(videoId, controller);

    videoAnalysisStateMap.set(videoId, {
      loading: true,
      stepText: 'Mengambil metadata videos.list & komentar...',
      error: '',
      errorCode: '',
      data: null,
    });
    renderVideoAnalysisPanelIntoSlot(videoId, video);

    const progressTimer1 = setTimeout(() => {
      const curr = videoAnalysisStateMap.get(videoId);
      if (curr?.loading) {
        curr.stepText = 'Memeriksa URL, shortener redirect aman, & klasifikasi link...';
        renderVideoAnalysisPanelIntoSlot(videoId, video);
      }
    }, 900);

    const progressTimer2 = setTimeout(() => {
      const curr = videoAnalysisStateMap.get(videoId);
      if (curr?.loading) {
        curr.stepText = 'Mengekstrak target replace & tingkat kepastian metadata...';
        renderVideoAnalysisPanelIntoSlot(videoId, video);
      }
    }, 1800);

    try {
      const qs = new URLSearchParams();
      qs.set('videoId', videoId);
      qs.set('hero', selectedSkin.heroName);
      qs.set('skin', selectedSkin.skinName);
      if (forceRefresh) qs.set('force', '1');

      const res = await fetch(`/api/tools-mi/youtube/analyze?${qs.toString()}`, {
        signal: controller.signal,
      });
      const data = await res.json();
      if (controller.signal.aborted) return;

      if (!res.ok || data?.success === false) {
        videoAnalysisStateMap.set(videoId, {
          loading: false,
          stepText: '',
          error: data?.error || `HTTP ${res.status} saat menganalisis video.`,
          errorCode: String(data?.errorCode || ''),
          data: null,
        });
        renderVideoAnalysisPanelIntoSlot(videoId, video);
        return;
      }

      youtubeAnalyzeSessionCache.set(cacheKey, {
        expiresAt: Date.now() + YOUTUBE_ANALYZE_CLIENT_CACHE_MS,
        data,
      });

      videoAnalysisStateMap.set(videoId, {
        loading: false,
        stepText: '',
        error: '',
        errorCode: '',
        data,
      });
      renderVideoAnalysisPanelIntoSlot(videoId, video);
    } catch (err) {
      if (err && err.name === 'AbortError') return;
      videoAnalysisStateMap.set(videoId, {
        loading: false,
        stepText: '',
        error: err instanceof Error ? err.message : 'Gagal menganalisis video YouTube.',
        errorCode: 'ANALYZE_NETWORK_ERROR',
        data: null,
      });
      renderVideoAnalysisPanelIntoSlot(videoId, video);
    } finally {
      clearTimeout(progressTimer1);
      clearTimeout(progressTimer2);
      if (videoAnalyzeAborts.get(videoId) === controller) {
        videoAnalyzeAborts.delete(videoId);
      }
    }
  }

  const renderScriptsSection = () => {
    const prevFocus = document.activeElement;
    const restoreKwFocus =
      prevFocus instanceof HTMLInputElement && prevFocus.id === 'tools-mi-yt-kw-input';
    const prevSelStart = restoreKwFocus ? prevFocus.selectionStart : null;
    const prevSelEnd = restoreKwFocus ? prevFocus.selectionEnd : null;

    scriptsStage.innerHTML = '';
    if (!selectedSkin) return;

    const card = document.createElement('div');
    card.className = 'trove-surface rounded-2xl p-5 sm:p-6 flex flex-col gap-4 trove-fade-in';

    // Detail Skin Terpilih
    const detailHeader = document.createElement('div');
    detailHeader.className =
      'rounded-xl border-2 border-[var(--border-ink)] bg-[var(--pop-yellow)] text-[#111111] p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3';

    const detailLeft = document.createElement('div');
    detailLeft.className = 'min-w-0 flex flex-col gap-1';
    const activeKicker = document.createElement('span');
    activeKicker.className = 'text-[11px] font-black uppercase tracking-wider opacity-80';
    activeKicker.textContent = 'Skin Aktif Terpilih';

    const detailTitle = document.createElement('h3');
    detailTitle.className = 'text-base sm:text-lg font-black leading-tight';
    detailTitle.textContent = `${selectedSkin.heroName} — ${selectedSkin.skinName}`;

    const detailMeta = document.createElement('p');
    detailMeta.className = 'text-xs font-bold opacity-85';
    detailMeta.textContent = [
      selectedSkin.category && `Kategori: ${selectedSkin.category}`,
      selectedSkin.tier && `Tier: ${selectedSkin.tier}`,
      selectedSkin.release && `Rilis: ${selectedSkin.release}`,
      selectedSkin.availability && `Status: ${selectedSkin.availability}`,
    ]
      .filter(Boolean)
      .join(' · ');

    detailLeft.append(activeKicker, detailTitle, detailMeta);
    detailHeader.appendChild(detailLeft);

    const safeSkinSource = sanitizeHttpUrl(selectedSkin.sourceUrl);
    if (safeSkinSource) {
      const srcLink = document.createElement('a');
      srcLink.href = safeSkinSource;
      srcLink.target = '_blank';
      srcLink.rel = 'noopener noreferrer';
      srcLink.className =
        'trove-btn trove-btn-secondary !min-h-[42px] !px-3.5 text-xs font-extrabold whitespace-nowrap shrink-0';
      srcLink.append(
        createIcon('externalLink', 14),
        document.createTextNode('Sumber Data Skin')
      );
      detailHeader.appendChild(srcLink);
    }

    card.appendChild(detailHeader);

    if (selectedSkin.feature) {
      const featBox = document.createElement('p');
      featBox.className =
        'text-xs sm:text-sm font-medium text-[var(--text-secondary)] bg-[var(--bg-canvas)] rounded-xl border border-[var(--border-ink)]/30 px-3.5 py-2.5';
      featBox.textContent = `Catatan Efek/Fitur: ${selectedSkin.feature}`;
      card.appendChild(featBox);
    }

    // Header Gabungan Sumber (Tools MI API + YouTube Data API v3)
    const scriptHeaderRow = document.createElement('div');
    scriptHeaderRow.className = 'flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pt-1';

    const shLeft = document.createElement('div');
    const shTitle = document.createElement('h4');
    shTitle.className = 'text-sm sm:text-base font-extrabold';
    shTitle.textContent = 'Referensi Script & Preset Visual (Tools MI API + YouTube Live)';
    const shSub = document.createElement('p');
    shSub.className = 'text-xs text-[var(--text-secondary)]';
    shSub.textContent =
      `Mencari kecocokan hero & skin dari katalog Tools MI API dan pencarian langsung YouTube Data API v3 (region ID).`;
    shLeft.append(shTitle, shSub);

    const refreshAllBtn = document.createElement('button');
    refreshAllBtn.type = 'button';
    refreshAllBtn.className =
      'trove-btn trove-btn-secondary !min-h-[40px] !px-3.5 text-xs font-extrabold whitespace-nowrap shrink-0';
    refreshAllBtn.append(
      createIcon('refresh', 14),
      document.createTextNode('Muat Ulang Semua')
    );
    refreshAllBtn.addEventListener('click', () => {
      loadToolsMiCatalogScripts(selectedSkin);
      loadYouTubeReferences(selectedSkin, { pageToken: youtubeCurrentPageToken, pageNumber: youtubePageNumber, forceRefresh: true });
    });

    scriptHeaderRow.append(shLeft, refreshAllBtn);
    card.appendChild(scriptHeaderRow);

    // Kontrol Variasi Query YouTube + Kata Kunci Tambahan (Debounced)
    const queryControlsBox = document.createElement('div');
    queryControlsBox.className =
      'rounded-xl border-2 border-[var(--border-ink)]/40 bg-[var(--bg-canvas)] p-3.5 flex flex-col gap-3';

    const varHeader = document.createElement('div');
    varHeader.className = 'flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1';
    const varTitle = document.createElement('span');
    varTitle.className = 'text-xs font-extrabold text-[var(--text-primary)]';
    varTitle.textContent = 'Variasi Query Pencarian YouTube:';
    const activeQPreview = document.createElement('span');
    activeQPreview.className = 'text-[11px] font-mono font-bold text-[var(--text-muted)] truncate';
    const currentComposedQuery = buildYouTubeSearchQuery({
      heroName: selectedSkin.heroName,
      skinName: selectedSkin.skinName,
      variation: youtubeVariation,
      customKeyword: youtubeCustomKeyword,
    });
    activeQPreview.textContent = `Query: "${youtubeQueryUsed || currentComposedQuery}"`;
    varHeader.append(varTitle, activeQPreview);

    const varRow = document.createElement('div');
    varRow.className = 'flex items-center gap-2 overflow-x-auto no-scrollbar pb-1';
    YOUTUBE_QUERY_VARIATIONS.forEach((v) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      const isAct = youtubeVariation === v.id;
      btn.className = `trove-btn !min-h-[38px] !px-3 text-xs font-extrabold whitespace-nowrap shrink-0 ${
        isAct ? 'trove-btn-primary' : 'trove-btn-secondary'
      }`;
      btn.textContent = v.label;
      btn.addEventListener('click', () => {
        if (youtubeVariation === v.id) return;
        youtubeVariation = v.id;
        youtubePageNumber = 1;
        youtubeCurrentPageToken = '';
        if (youtubeDebounceTimer) clearTimeout(youtubeDebounceTimer);
        renderScriptsSection();
        youtubeDebounceTimer = setTimeout(() => {
          loadYouTubeReferences(selectedSkin, { pageToken: '', pageNumber: 1 });
        }, 250);
      });
      varRow.appendChild(btn);
    });

    const kwRow = document.createElement('div');
    kwRow.className = 'flex flex-col sm:flex-row items-stretch sm:items-center gap-2';

    const kwInput = document.createElement('input');
    kwInput.id = 'tools-mi-yt-kw-input';
    kwInput.type = 'text';
    kwInput.value = youtubeCustomKeyword;
    kwInput.placeholder = 'Tambah variasi kata kunci (contoh: no pw, full effect, remodel)...';
    kwInput.setAttribute('aria-label', 'Tambah kata kunci pencarian YouTube');
    kwInput.className = 'trove-input flex-1 px-3 py-2 text-xs sm:text-sm font-bold min-h-[42px]';
    kwInput.addEventListener('input', () => {
      youtubeCustomKeyword = kwInput.value;
      if (youtubeDebounceTimer) clearTimeout(youtubeDebounceTimer);
      youtubeDebounceTimer = setTimeout(() => {
        youtubePageNumber = 1;
        youtubeCurrentPageToken = '';
        loadYouTubeReferences(selectedSkin, { pageToken: '', pageNumber: 1 });
      }, 380);
    });
    kwInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        if (youtubeDebounceTimer) clearTimeout(youtubeDebounceTimer);
        youtubePageNumber = 1;
        youtubeCurrentPageToken = '';
        loadYouTubeReferences(selectedSkin, { pageToken: '', pageNumber: 1 });
      }
    });

    const kwSearchBtn = document.createElement('button');
    kwSearchBtn.type = 'button';
    kwSearchBtn.className =
      'trove-btn trove-btn-primary !min-h-[42px] !px-4 text-xs font-extrabold whitespace-nowrap shrink-0';
    kwSearchBtn.append(createIcon('search', 14), document.createTextNode('Cari YouTube'));
    kwSearchBtn.addEventListener('click', () => {
      if (youtubeDebounceTimer) clearTimeout(youtubeDebounceTimer);
      youtubePageNumber = 1;
      youtubeCurrentPageToken = '';
      loadYouTubeReferences(selectedSkin, { pageToken: '', pageNumber: 1 });
    });

    kwRow.append(kwInput, kwSearchBtn);
    queryControlsBox.append(varHeader, varRow, kwRow);
    card.appendChild(queryControlsBox);

    // Peringatan Keamanan Referensi Eksternal (wajib)
    const safetyBanner = createStateBanner({
      icon: 'alert',
      tone: 'yellow',
      title: 'Peringatan Referensi Eksternal',
      description:
        'Hasil video YouTube dan katalog eksternal hanyalah referensi informasi, bukan bukti bahwa file script aman, valid, atau berfungsi. Trove tidak mengunduh atau menjalankan file apa pun dari video.',
    });
    card.appendChild(safetyBanner);

    // Gabungkan & peringkat kedua sumber dengan aturan 6 bulan
    const partitioned = partitionAndRankReferences({
      toolsMiScripts: rawToolsMiScripts,
      youtubeVideos: rawYoutubeVideos,
      heroName: selectedSkin.heroName,
      skinName: selectedSkin.skinName,
    });

    // Status terpisah untuk kedua sumber (tidak saling menghapus saat salah satu kosong/gagal)
    const statusGrid = document.createElement('div');
    statusGrid.className = 'grid grid-cols-1 md:grid-cols-2 gap-3';

    const tmStatusCard = document.createElement('div');
    tmStatusCard.className =
      'rounded-xl border-2 border-[var(--border-ink)]/50 bg-[var(--bg-canvas)] px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs';
    const tmLeft = document.createElement('div');
    tmLeft.className = 'min-w-0';
    tmLeft.innerHTML = '';
    const tmLabel = document.createElement('p');
    tmLabel.className = 'font-extrabold';
    tmLabel.textContent = 'Tools MI API (Katalog Internal)';
    const tmDesc = document.createElement('p');
    tmDesc.className = 'text-[11px] text-[var(--text-muted)] truncate';
    tmDesc.textContent = toolsMiLoading
      ? 'Memeriksa katalog Tools MI API...'
      : toolsMiError
        ? toolsMiError
        : `${partitioned.counts.toolsMiActiveCount} aktif · ${partitioned.counts.toolsMiHistoricalCount} lama (dari ${toolsMiReportedTotal} total API)`;
    tmLeft.append(tmLabel, tmDesc);
    tmStatusCard.appendChild(tmLeft);
    if (toolsMiError) {
      const rBtn = document.createElement('button');
      rBtn.type = 'button';
      rBtn.className = 'trove-btn trove-btn-secondary !min-h-[34px] !px-2.5 text-[11px] font-extrabold shrink-0';
      rBtn.textContent = 'Coba Lagi';
      rBtn.addEventListener('click', () => loadToolsMiCatalogScripts(selectedSkin));
      tmStatusCard.appendChild(rBtn);
    }

    const ytStatusCard = document.createElement('div');
    ytStatusCard.className =
      'rounded-xl border-2 border-[var(--border-ink)]/50 bg-[var(--bg-canvas)] px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs';
    const ytLeft = document.createElement('div');
    ytLeft.className = 'min-w-0';
    const ytLabel = document.createElement('p');
    ytLabel.className = 'font-extrabold';
    ytLabel.textContent = youtubeCached
      ? 'YouTube Data API v3 (Cache Aktif)'
      : 'YouTube Data API v3 (Live Search · ID)';
    const ytDesc = document.createElement('p');
    ytDesc.className = 'text-[11px] text-[var(--text-muted)] truncate';
    ytDesc.textContent = youtubeLoading
      ? 'Mencari video relevan di YouTube...'
      : youtubeError
        ? youtubeError
        : `${partitioned.counts.youtubeActiveCount} video aktif (≤ 6 bln) · ${partitioned.counts.youtubeHistoricalCount} video lama (> 6 bln)`;
    ytLeft.append(ytLabel, ytDesc);
    ytStatusCard.appendChild(ytLeft);
    if (youtubeError) {
      const rBtn = document.createElement('button');
      rBtn.type = 'button';
      rBtn.className = 'trove-btn trove-btn-secondary !min-h-[34px] !px-2.5 text-[11px] font-extrabold shrink-0';
      rBtn.textContent = 'Coba Lagi';
      rBtn.addEventListener('click', () =>
        loadYouTubeReferences(selectedSkin, { pageToken: youtubeCurrentPageToken, pageNumber: youtubePageNumber, forceRefresh: true })
      );
      ytStatusCard.appendChild(rBtn);
    }

    statusGrid.append(tmStatusCard, ytStatusCard);
    card.appendChild(statusGrid);

    // Filter Sumber (Semua / Tools MI API / YouTube)
    const totalActiveAll = partitioned.activeItems.length;
    const totalToolsMiAll =
      partitioned.counts.toolsMiActiveCount + partitioned.counts.toolsMiHistoricalCount;
    const totalYoutubeAll =
      partitioned.counts.youtubeActiveCount + partitioned.counts.youtubeHistoricalCount;

    const sourceTabsRow = document.createElement('div');
    sourceTabsRow.className = 'flex flex-wrap items-center gap-2';
    [
      { id: 'all', label: `Semua Sumber (${totalActiveAll + partitioned.historicalItems.length})` },
      { id: 'tools-mi', label: `Tools MI API (${totalToolsMiAll})` },
      { id: 'youtube', label: `YouTube (${totalYoutubeAll})` },
    ].forEach((tab) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      const selected = activeSourceFilter === tab.id;
      btn.className = `trove-btn !min-h-[38px] !px-3.5 text-xs font-extrabold whitespace-nowrap tabular-nums ${
        selected ? 'trove-btn-primary' : 'trove-btn-secondary'
      }`;
      btn.textContent = tab.label;
      btn.addEventListener('click', () => {
        activeSourceFilter = /** @type {'all' | 'tools-mi' | 'youtube'} */ (tab.id);
        renderScriptsSection();
      });
      sourceTabsRow.appendChild(btn);
    });
    card.appendChild(sourceTabsRow);

    // Tampilkan Error YouTube spesifik (misal API key belum diset atau kuota habis) tanpa menghapus Tools MI API
    if (youtubeError && activeSourceFilter !== 'tools-mi') {
      const isConfigMissing = youtubeErrorCode === 'YOUTUBE_API_KEY_MISSING' || youtubeErrorCode === 'YOUTUBE_KEY_INVALID';
      const isQuota = youtubeErrorCode === 'YOUTUBE_QUOTA_EXCEEDED';
      card.appendChild(
        createStateBanner({
          icon: isConfigMissing ? 'info' : 'alert',
          tone: isConfigMissing ? 'yellow' : 'coral',
          title: isQuota
            ? 'Kuota Harian YouTube Data API v3 Terpenuhi'
            : isConfigMissing
              ? 'YouTube Data API v3 Belum Dikonfigurasi'
              : 'Gagal Mengambil Hasil Pencarian YouTube',
          description: isConfigMissing
            ? `${youtubeError} Konfigurasikan YOUTUBE_API_KEY di pengaturan Secrets server agar pencarian video YouTube langsung aktif.`
            : youtubeError,
          actionLabel: 'Coba Lagi',
          onAction: () =>
            loadYouTubeReferences(selectedSkin, { pageToken: youtubeCurrentPageToken, pageNumber: youtubePageNumber, forceRefresh: true }),
        })
      );
    }

    if (toolsMiError && activeSourceFilter !== 'youtube') {
      card.appendChild(
        createStateBanner({
          icon: 'alert',
          tone: 'coral',
          title: 'Gagal Mengakses Tools MI API',
          description: toolsMiError,
          actionLabel: 'Coba Lagi',
          onAction: () => loadToolsMiCatalogScripts(selectedSkin),
        })
      );
    }

    if (youtubeWarnings.length > 0 && !youtubeError && activeSourceFilter !== 'tools-mi') {
      const warnText = document.createElement('p');
      warnText.className = 'text-xs font-semibold text-[var(--text-muted)]';
      warnText.textContent = youtubeWarnings.join(' ');
      card.appendChild(warnText);
    }

    const filterBySource = (items) =>
      activeSourceFilter === 'all'
        ? items
        : items.filter((entry) => entry.sourceType === activeSourceFilter);

    const visibleActive = filterBySource(partitioned.activeItems);
    const visibleHistorical = filterBySource(partitioned.historicalItems);

    // Loading state bila kedua/sumber aktif sedang memuat dan belum ada hasil terlihat
    if ((toolsMiLoading || youtubeLoading) && visibleActive.length === 0 && visibleHistorical.length === 0) {
      const loadingRow = document.createElement('div');
      loadingRow.className =
        'rounded-xl border-2 border-[var(--border-ink)]/40 bg-[var(--bg-canvas)] px-4 py-5 flex items-center gap-3 text-xs sm:text-sm font-bold';
      loadingRow.append(
        createIcon('loader', 18, 'trove-spin shrink-0'),
        document.createTextNode(
          `Mencari referensi Tools MI API & YouTube untuk ${selectedSkin.heroName} — ${selectedSkin.skinName}...`
        )
      );
      card.appendChild(loadingRow);
    } else {
      // BAGIAN A: KATALOG REFERENSI AKTIF (Batas ≤ 6 Bulan)
      const activeSection = document.createElement('div');
      activeSection.className = 'flex flex-col gap-3';

      const activeHead = document.createElement('div');
      activeHead.className = 'flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1';
      const activeTitle = document.createElement('h5');
      activeTitle.className = 'text-sm font-black tracking-tight';
      activeTitle.textContent = `Katalog Referensi Aktif — ≤ 6 Bulan (${visibleActive.length})`;
      const activeDesc = document.createElement('span');
      activeDesc.className = 'text-[11px] font-semibold text-[var(--text-muted)]';
      activeDesc.textContent = 'Diurutkan berdasarkan kecocokan hero & skin';
      activeHead.append(activeTitle, activeDesc);
      activeSection.appendChild(activeHead);

      if (visibleActive.length === 0) {
        activeSection.appendChild(
          createStateBanner({
            icon: 'info',
            tone: 'neutral',
            title: 'Tidak Ada Referensi Aktif (≤ 6 Bulan) yang Cocok',
            description:
              visibleHistorical.length > 0
                ? `Ditemukan ${visibleHistorical.length} referensi lama (> 6 bulan) di bagian Referensi Historis di bawah, atau coba ganti variasi query.`
                : `Belum ada item yang cocok untuk ${selectedSkin.heroName} (${selectedSkin.skinName}) pada sumber yang dipilih. Data tidak dibuat-buat agar tetap akurat.`,
          })
        );
      } else {
        const activeGrid = document.createElement('div');
        activeGrid.className = 'grid grid-cols-1 md:grid-cols-2 gap-3.5';
        visibleActive.forEach((entry) => {
          activeGrid.appendChild(renderReferenceCard(entry, false));
        });
        activeSection.appendChild(activeGrid);
      }
      card.appendChild(activeSection);

      // Pagination YouTube
      if (
        !youtubeError &&
        activeSourceFilter !== 'tools-mi' &&
        (youtubeNextPageToken || youtubePrevPageToken || youtubePageNumber > 1)
      ) {
        const pageBar = document.createElement('div');
        pageBar.className =
          'flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--border-ink)]/15';

        const pageInfoText = document.createElement('span');
        pageInfoText.className = 'text-xs font-extrabold text-[var(--text-secondary)] tabular-nums';
        pageInfoText.textContent = `YouTube Halaman ${youtubePageNumber} · Estimasi ${youtubeTotalResults.toLocaleString('id-ID')} hasil`;

        const pageBtns = document.createElement('div');
        pageBtns.className = 'flex items-center gap-2';

        const prevBtn = document.createElement('button');
        prevBtn.type = 'button';
        prevBtn.disabled = youtubeLoading || !youtubePrevPageToken;
        prevBtn.className =
          'trove-btn trove-btn-secondary !min-h-[40px] !px-3.5 text-xs font-extrabold whitespace-nowrap disabled:opacity-45 disabled:cursor-not-allowed';
        prevBtn.append(createIcon('chevronLeft', 14), document.createTextNode('Sebelumnya'));
        prevBtn.addEventListener('click', () => {
          if (!youtubePrevPageToken || youtubeLoading) return;
          loadYouTubeReferences(selectedSkin, {
            pageToken: youtubePrevPageToken,
            pageNumber: Math.max(1, youtubePageNumber - 1),
          });
        });

        const nextBtn = document.createElement('button');
        nextBtn.type = 'button';
        nextBtn.disabled = youtubeLoading || !youtubeNextPageToken;
        nextBtn.className =
          'trove-btn trove-btn-secondary !min-h-[40px] !px-3.5 text-xs font-extrabold whitespace-nowrap disabled:opacity-45 disabled:cursor-not-allowed';
        nextBtn.append(document.createTextNode('Berikutnya'), createIcon('chevronRight', 14));
        nextBtn.addEventListener('click', () => {
          if (!youtubeNextPageToken || youtubeLoading) return;
          loadYouTubeReferences(selectedSkin, {
            pageToken: youtubeNextPageToken,
            pageNumber: youtubePageNumber + 1,
          });
        });

        pageBtns.append(prevBtn, nextBtn);
        pageBar.append(pageInfoText, pageBtns);
        card.appendChild(pageBar);
      }

      // BAGIAN B: REFERENSI HISTORIS (> 6 Bulan — Terpisah dengan Label Lama)
      if (visibleHistorical.length > 0) {
        const histSection = document.createElement('details');
        histSection.open = visibleActive.length === 0;
        histSection.className =
          'rounded-xl border-2 border-[var(--border-ink)]/60 bg-[var(--bg-surface-muted)]/35 overflow-hidden';

        const histSummary = document.createElement('summary');
        histSummary.className =
          'px-4 py-3 cursor-pointer select-none flex flex-wrap items-center justify-between gap-2 font-extrabold text-xs sm:text-sm hover:bg-[var(--bg-surface-muted)] transition-colors';
        const hsLeft = document.createElement('span');
        hsLeft.className = 'flex items-center gap-2';
        hsLeft.append(
          createIcon('clock', 16, 'shrink-0'),
          document.createTextNode(
            `Referensi Historis — Lama > 6 Bulan (${visibleHistorical.length})`
          )
        );
        const hsRight = document.createElement('span');
        hsRight.className = 'text-[11px] font-bold text-[var(--text-muted)]';
        hsRight.textContent = 'Tidak masuk katalog aktif (batas 6 bulan)';
        histSummary.append(hsLeft, hsRight);

        const histBody = document.createElement('div');
        histBody.className = 'p-4 border-t border-[var(--border-ink)]/20 flex flex-col gap-3';

        const histNote = document.createElement('p');
        histNote.className = 'text-xs text-[var(--text-secondary)]';
        histNote.textContent =
          'Video berikut berusia lebih dari 6 bulan sehingga ditandai sebagai referensi historis berlabel Lama dan dipisahkan dari katalog script aktif.';

        const histGrid = document.createElement('div');
        histGrid.className = 'grid grid-cols-1 md:grid-cols-2 gap-3.5';
        visibleHistorical.forEach((entry) => {
          histGrid.appendChild(renderReferenceCard(entry, true));
        });

        histBody.append(histNote, histGrid);
        histSection.append(histSummary, histBody);
        card.appendChild(histSection);
      }
    }

    // Catatan keamanan & kepatuhan legal (tanpa skin changer / mod APK)
    const complianceNote = document.createElement('p');
    complianceNote.className =
      'text-[11px] font-medium text-[var(--text-muted)] border-t border-[var(--border-ink)]/15 pt-3 leading-relaxed';
    complianceNote.textContent =
      'Catatan: Tools MI menampilkan metadata resmi hero/skin, katalog preset Tools MI API, serta referensi video YouTube dengan atribusi channel dan tautan sumber asli tanpa alat modifikasi klien game atau pengunduhan otomatis.';
    card.appendChild(complianceNote);

    scriptsStage.appendChild(card);

    if (restoreKwFocus) {
      kwInput.focus({ preventScroll: true });
      if (typeof prevSelStart === 'number' && typeof prevSelEnd === 'number') {
        try {
          kwInput.setSelectionRange(prevSelStart, prevSelEnd);
        } catch {
          // abaikan
        }
      }
    }
  };

  const renderSkinGallery = () => {
    explorerStage.innerHTML = '';
    if (!selectedHero) return;

    const card = document.createElement('div');
    card.className = 'trove-surface rounded-2xl p-5 sm:p-6 flex flex-col gap-5 trove-fade-in';

    // Header Hero Terpilih
    const heroHeader = document.createElement('div');
    heroHeader.className =
      'flex flex-col md:flex-row md:items-center md:justify-between gap-3 pb-4 border-b-2 border-[var(--border-ink)]/15';

    const heroInfo = document.createElement('div');
    heroInfo.className = 'min-w-0 flex flex-col gap-1';

    const heroTitleRow = document.createElement('div');
    heroTitleRow.className = 'flex flex-wrap items-baseline gap-2';
    const heroH3 = document.createElement('h3');
    heroH3.className = 'text-xl sm:text-2xl font-black tracking-tight';
    heroH3.textContent = selectedHero.name;
    if (selectedHero.title) {
      const titleTag = document.createElement('span');
      titleTag.className = 'text-xs sm:text-sm font-bold text-[var(--text-secondary)]';
      titleTag.textContent = `— ${selectedHero.title}`;
      heroTitleRow.append(heroH3, titleTag);
    } else {
      heroTitleRow.appendChild(heroH3);
    }

    const heroMeta = document.createElement('p');
    heroMeta.className = 'text-xs sm:text-sm font-semibold text-[var(--text-secondary)]';
    heroMeta.textContent = [
      selectedHero.role?.length ? `Role: ${selectedHero.role.join(' / ')}` : '',
      selectedHero.lane?.length ? `Lane: ${selectedHero.lane.join(' · ')}` : '',
      selectedHero.specialty?.length ? `Spesialisasi: ${selectedHero.specialty.join(' · ')}` : '',
      selectedHero.releaseYear ? `Rilis: ${selectedHero.releaseYear}` : '',
    ]
      .filter(Boolean)
      .join(' · ');

    heroInfo.append(heroTitleRow, heroMeta);

    const heroActions = document.createElement('div');
    heroActions.className = 'flex flex-wrap items-center gap-2 shrink-0';

    const safeHeroWiki = sanitizeHttpUrl(selectedHero.sourceUrl);
    if (safeHeroWiki) {
      const wikiBtn = document.createElement('a');
      wikiBtn.href = safeHeroWiki;
      wikiBtn.target = '_blank';
      wikiBtn.rel = 'noopener noreferrer';
      wikiBtn.className =
        'trove-btn trove-btn-secondary !min-h-[42px] !px-3.5 text-xs font-extrabold whitespace-nowrap';
      wikiBtn.append(createIcon('externalLink', 14), document.createTextNode('Sumber Wiki'));
      heroActions.appendChild(wikiBtn);
    }

    const changeHeroBtn = document.createElement('button');
    changeHeroBtn.type = 'button';
    changeHeroBtn.className =
      'trove-btn trove-btn-secondary !min-h-[42px] !px-3.5 text-xs font-extrabold whitespace-nowrap';
    changeHeroBtn.append(createIcon('arrowLeft', 14), document.createTextNode('Ganti Hero'));
    changeHeroBtn.addEventListener('click', () => {
      selectedHero = null;
      selectedSkin = null;
      currentSkins = [];
      rawToolsMiScripts = [];
      rawYoutubeVideos = [];
      skinsError = '';
      toolsMiError = '';
      youtubeError = '';
      youtubeErrorCode = '';
      searchInput.value = '';
      clearInputBtn.classList.add('hidden');
      clearInputBtn.classList.remove('flex');
      renderDirectory();
      renderSkinGallery();
      renderScriptsSection();
      searchInput.focus();
    });
    heroActions.appendChild(changeHeroBtn);

    heroHeader.append(heroInfo, heroActions);
    card.appendChild(heroHeader);

    if (skinsLoading) {
      const loadingRow = document.createElement('div');
      loadingRow.className =
        'rounded-xl border-2 border-[var(--border-ink)]/40 bg-[var(--bg-canvas)] px-4 py-6 flex items-center justify-center gap-3 text-sm font-bold';
      loadingRow.append(
        createIcon('loader', 20, 'trove-spin shrink-0'),
        document.createTextNode(`Mengambil daftar skin & artwork resmi ${selectedHero.name}...`)
      );
      card.appendChild(loadingRow);
      explorerStage.appendChild(card);
      return;
    }

    if (skinsError) {
      card.appendChild(
        createStateBanner({
          icon: 'alert',
          tone: 'coral',
          title: `Gagal Memuat Skin ${selectedHero.name}`,
          description: skinsError,
          actionLabel: 'Coba Lagi',
          onAction: () => loadHeroSkins(selectedHero),
        })
      );
      explorerStage.appendChild(card);
      return;
    }

    if (currentSkins.length === 0) {
      card.appendChild(
        createStateBanner({
          icon: 'info',
          tone: 'yellow',
          title: `Belum Ada Data Skin untuk ${selectedHero.name}`,
          description: 'Sumber data publik belum memiliki daftar skin terverifikasi untuk hero ini.',
        })
      );
      explorerStage.appendChild(card);
      return;
    }

    const galleryBar = document.createElement('div');
    galleryBar.className = 'flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5';
    const gTitle = document.createElement('p');
    gTitle.className = 'text-xs sm:text-sm font-extrabold text-[var(--text-primary)] tabular-nums';
    gTitle.textContent = `Galeri Skin Resmi (${currentSkins.length} skin ditemukan) — klik kartu skin untuk memeriksa detail & script terkait:`;
    galleryBar.appendChild(gTitle);
    card.appendChild(galleryBar);

    const grid = document.createElement('div');
    grid.className = 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4';

    currentSkins.forEach((skin) => {
      const isSelected = selectedSkin && selectedSkin.id === skin.id && selectedSkin.skinName === skin.skinName;

      const skinCard = document.createElement('article');
      skinCard.className = `group rounded-2xl border-2 border-[var(--border-ink)] overflow-hidden flex flex-col justify-between transition-all ${
        isSelected
          ? 'bg-[var(--pop-yellow)] text-[#111111] shadow-[5px_5px_0_0_var(--shadow-ink)] -translate-y-0.5'
          : 'bg-[var(--bg-canvas)] text-[var(--text-primary)] hover:-translate-y-0.5 hover:shadow-[4px_4px_0_0_var(--shadow-ink)]'
      }`;

      const selectArea = document.createElement('button');
      selectArea.type = 'button';
      selectArea.setAttribute('aria-pressed', String(Boolean(isSelected)));
      selectArea.className = 'text-left cursor-pointer flex-1 flex flex-col w-full';

      const artEl = createSkinArtworkElement(skin);

      const body = document.createElement('div');
      body.className = 'p-4 flex flex-col gap-1.5 w-full';

      const topMetaRow = document.createElement('div');
      topMetaRow.className = 'flex items-center justify-between gap-2 text-[11px] font-extrabold uppercase tracking-wide';

      const heroTag = document.createElement('span');
      heroTag.className = isSelected ? 'opacity-85' : 'text-[var(--text-muted)]';
      heroTag.textContent = skin.heroName;

      const catTag = document.createElement('span');
      catTag.className = isSelected
        ? 'font-black'
        : 'text-[var(--text-secondary)]';
      catTag.textContent = [skin.category, skin.tier].filter(Boolean).join(' · ') || 'Standard';

      topMetaRow.append(heroTag, catTag);

      const skinTitle = document.createElement('h4');
      skinTitle.className = 'text-base font-black leading-snug';
      skinTitle.textContent = skin.skinName;

      const extraLine = document.createElement('p');
      extraLine.className = `text-xs font-semibold ${isSelected ? 'opacity-85' : 'text-[var(--text-secondary)]'}`;
      extraLine.textContent = [
        skin.release ? `Rilis: ${skin.release}` : '',
        skin.availability ? skin.availability : '',
      ]
        .filter(Boolean)
        .join(' · ') || 'Data resmi MLBB Wiki';

      body.append(topMetaRow, skinTitle, extraLine);
      selectArea.append(artEl, body);
      selectArea.addEventListener('click', () => {
        selectedSkin = skin;
        expandedAnalysisVideoIds.clear();
        for (const ctrl of videoAnalyzeAborts.values()) {
          ctrl.abort();
        }
        videoAnalyzeAborts.clear();
        youtubePageNumber = 1;
        youtubeCurrentPageToken = '';
        youtubeNextPageToken = null;
        youtubePrevPageToken = null;
        renderSkinGallery();
        renderScriptsSection();
        loadToolsMiCatalogScripts(skin);
        loadYouTubeReferences(skin, { pageToken: '', pageNumber: 1 });
        scriptsStage.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      });

      // Footer card dengan sumber data yang dapat diverifikasi
      const footer = document.createElement('div');
      footer.className = `px-4 py-2.5 border-t border-[var(--border-ink)]/20 flex items-center justify-between gap-2 text-[11px] font-bold ${
        isSelected ? 'bg-black/5' : 'bg-[var(--bg-surface)]'
      }`;

      const srcLabel = document.createElement('span');
      srcLabel.className = 'truncate opacity-80';
      srcLabel.textContent = skin.sourceName || 'MLBB Wiki';

      footer.appendChild(srcLabel);

      const safeSource = sanitizeHttpUrl(skin.sourceUrl);
      if (safeSource) {
        const link = document.createElement('a');
        link.href = safeSource;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        link.className =
          'inline-flex items-center gap-1 font-extrabold underline underline-offset-2 whitespace-nowrap shrink-0 hover:opacity-75';
        link.append(document.createTextNode('Verifikasi'), createIcon('externalLink', 12));
        footer.appendChild(link);
      }

      skinCard.append(selectArea, footer);
      grid.appendChild(skinCard);
    });

    card.appendChild(grid);
    explorerStage.appendChild(card);
  };

  async function loadToolsMiCatalogScripts(skin) {
    if (!skin) return;
    toolsMiAbort?.abort();
    const controller = new AbortController();
    toolsMiAbort = controller;

    toolsMiLoading = true;
    toolsMiError = '';
    rawToolsMiScripts = [];
    toolsMiReportedTotal = 0;
    renderScriptsSection();

    try {
      const queries = [
        `${skin.heroName} ${skin.skinName}`.trim(),
        skin.heroName.trim(),
      ].filter((q, idx, arr) => q && arr.indexOf(q) === idx);

      const responses = await Promise.all(
        queries.map(async (q) => {
          const url = `/api/tools-mi/scripts?search=${encodeURIComponent(q)}&limit=30&sort=latest`;
          const res = await fetch(url, { signal: controller.signal });
          const data = await res.json();
          if (!res.ok || data?.success === false) {
            throw new Error(data?.error || `HTTP ${res.status} dari Tools MI API.`);
          }
          return data;
        })
      );

      if (controller.signal.aborted) return;

      const rawMap = new Map();
      let apiTotal = 0;
      for (const payload of responses) {
        if (typeof payload?.total === 'number') {
          apiTotal = Math.max(apiTotal, payload.total);
        }
        const list = Array.isArray(payload?.scripts)
          ? payload.scripts
          : Array.isArray(payload?.data)
            ? payload.data
            : [];
        for (const item of list) {
          if (!item || typeof item !== 'object') continue;
          const dedupeKey = String(
            item.id ?? item._id ?? item.slug ?? item.downloadUrl ?? item.url ?? item.name ?? item.title ?? Math.random()
          );
          if (!rawMap.has(dedupeKey)) {
            rawMap.set(dedupeKey, item);
          }
        }
      }

      rawToolsMiScripts = Array.from(rawMap.values());
      toolsMiReportedTotal = apiTotal;
      toolsMiLoading = false;
      renderScriptsSection();
    } catch (err) {
      if (err && err.name === 'AbortError') return;
      toolsMiLoading = false;
      toolsMiError =
        err instanceof Error ? err.message : 'Gagal menghubungi server Tools MI API.';
      renderScriptsSection();
    }
  }

  async function loadYouTubeReferences(skin, { pageToken = '', pageNumber = 1, forceRefresh = false } = {}) {
    if (!skin) return;
    youtubeAbort?.abort();
    const controller = new AbortController();
    youtubeAbort = controller;

    const queryText = buildYouTubeSearchQuery({
      heroName: skin.heroName,
      skinName: skin.skinName,
      variation: youtubeVariation,
      customKeyword: youtubeCustomKeyword,
    });

    const clientCacheKey = `${queryText.toLowerCase()}::page=${pageToken || 'first'}`;
    if (!forceRefresh && youtubeSessionCache.has(clientCacheKey)) {
      const cachedEntry = youtubeSessionCache.get(clientCacheKey);
      if (cachedEntry && Date.now() < cachedEntry.expiresAt) {
        const data = cachedEntry.data;
        rawYoutubeVideos = Array.isArray(data.videos) ? data.videos : [];
        youtubeQueryUsed = data.query || queryText;
        youtubeNextPageToken = data.nextPageToken || null;
        youtubePrevPageToken = data.prevPageToken || null;
        youtubeCurrentPageToken = pageToken;
        youtubePageNumber = pageNumber;
        youtubeTotalResults = Number(data.totalResults || rawYoutubeVideos.length) || rawYoutubeVideos.length;
        youtubeCached = true;
        youtubeWarnings = Array.isArray(data.warnings) ? data.warnings : [];
        youtubeLoading = false;
        youtubeError = '';
        youtubeErrorCode = '';
        renderScriptsSection();
        return;
      }
      youtubeSessionCache.delete(clientCacheKey);
    }

    youtubeLoading = true;
    youtubeError = '';
    youtubeErrorCode = '';
    youtubeWarnings = [];
    youtubeQueryUsed = queryText;
    youtubeCurrentPageToken = pageToken;
    youtubePageNumber = pageNumber;
    if (pageNumber === 1) {
      rawYoutubeVideos = [];
    }
    renderScriptsSection();

    try {
      const qs = new URLSearchParams();
      qs.set('q', queryText);
      qs.set('hero', skin.heroName);
      qs.set('skin', skin.skinName);
      if (pageToken) qs.set('pageToken', pageToken);

      const res = await fetch(`/api/tools-mi/youtube?${qs.toString()}`, {
        signal: controller.signal,
      });
      const data = await res.json();
      if (controller.signal.aborted) return;

      if (!res.ok || data?.success === false) {
        youtubeLoading = false;
        youtubeErrorCode = String(data?.errorCode || '');
        youtubeError = data?.error || `HTTP ${res.status} dari pencarian YouTube.`;
        rawYoutubeVideos = [];
        youtubeNextPageToken = null;
        youtubePrevPageToken = null;
        renderScriptsSection();
        return;
      }

      youtubeSessionCache.set(clientCacheKey, {
        expiresAt: Date.now() + YOUTUBE_CLIENT_CACHE_MS,
        data,
      });

      rawYoutubeVideos = Array.isArray(data.videos) ? data.videos : [];
      youtubeQueryUsed = data.query || queryText;
      youtubeNextPageToken = data.nextPageToken || null;
      youtubePrevPageToken = data.prevPageToken || null;
      youtubeTotalResults = Number(data.totalResults || rawYoutubeVideos.length) || rawYoutubeVideos.length;
      youtubeCached = Boolean(data.cached);
      youtubeWarnings = Array.isArray(data.warnings) ? data.warnings : [];
      youtubeLoading = false;
      renderScriptsSection();
    } catch (err) {
      if (err && err.name === 'AbortError') return;
      youtubeLoading = false;
      youtubeErrorCode = 'YOUTUBE_NETWORK_ERROR';
      youtubeError = err instanceof Error ? err.message : 'Gagal menghubungi layanan YouTube search.';
      renderScriptsSection();
    }
  }

  async function loadHeroSkins(hero) {
    if (!hero) return;
    skinsAbort?.abort();
    const controller = new AbortController();
    skinsAbort = controller;

    skinsLoading = true;
    skinsError = '';
    currentSkins = [];
    selectedSkin = null;
    rawToolsMiScripts = [];
    rawYoutubeVideos = [];
    toolsMiError = '';
    youtubeError = '';
    youtubeErrorCode = '';
    renderSkinGallery();
    renderScriptsSection();

    try {
      const res = await fetch(`/api/mlbb/hero/${encodeURIComponent(hero.name)}/skins`, {
        signal: controller.signal,
      });
      const data = await res.json();
      if (!res.ok || data?.success === false) {
        throw new Error(data?.error || `HTTP ${res.status} saat memuat skin ${hero.name}.`);
      }
      if (controller.signal.aborted) return;

      if (data.hero) selectedHero = data.hero;
      currentSkins = Array.isArray(data.skins) ? data.skins : [];
      skinsLoading = false;
      renderSkinGallery();
    } catch (err) {
      if (err && err.name === 'AbortError') return;
      skinsLoading = false;
      skinsError = err instanceof Error ? err.message : 'Gagal mengambil daftar skin hero.';
      renderSkinGallery();
      if (typeof showToast === 'function') {
        showToast(skinsError, 'error');
      }
    }
  }

  function selectHero(hero) {
    if (!hero) return;
    selectedHero = hero;
    searchInput.value = hero.name;
    clearInputBtn.classList.remove('hidden');
    clearInputBtn.classList.add('flex');
    closeDropdown();
    renderDirectory();
    loadHeroSkins(hero);
  }

  async function loadHeroCatalog() {
    catalogLoading = true;
    catalogError = '';
    catalogCounter.textContent = 'Memuat katalog hero...';
    renderDirectory();

    try {
      const res = await fetch('/api/mlbb/heroes?limit=200');
      const data = await res.json();
      if (!res.ok || data?.success === false) {
        throw new Error(data?.error || `HTTP ${res.status} saat memuat daftar hero.`);
      }
      heroCatalog = Array.isArray(data.heroes) ? data.heroes : [];
      catalogLoading = false;
      catalogCounter.textContent = `${heroCatalog.length} Hero Terverifikasi`;
      renderDirectory();
    } catch (err) {
      catalogLoading = false;
      catalogError =
        err instanceof Error ? err.message : 'Gagal memuat daftar hero dari sumber data.';
      catalogCounter.textContent = 'Katalog gagal dimuat';
      renderDirectory();
    }
  }

  async function runHeroAutocomplete(queryText) {
    const q = queryText.trim();
    if (!q) {
      autocompleteItems = heroCatalog.slice(0, 12);
      renderDropdown();
      return;
    }

    // Jika katalog sudah di memori, langsung beri respons instan sambil tetap sinkron dengan backend jika belum termuat
    if (heroCatalog.length > 0) {
      const qLower = q.toLowerCase();
      autocompleteItems = heroCatalog
        .map((h) => {
          const nm = h.name.toLowerCase();
          let score = 0;
          if (nm === qLower) score = 100;
          else if (nm.startsWith(qLower)) score = 80;
          else if (nm.includes(` ${qLower}`)) score = 65;
          else if (nm.includes(qLower)) score = 50;
          else if ((h.title || '').toLowerCase().includes(qLower)) score = 30;
          else if ((h.role || []).join(' ').toLowerCase().includes(qLower)) score = 20;
          return { h, score };
        })
        .filter((x) => x.score > 0)
        .sort((a, b) => b.score - a.score || a.h.name.localeCompare(b.h.name))
        .map((x) => x.h);
      highlightIdx = autocompleteItems.length > 0 ? 0 : -1;
      dropdownOpen = true;
      renderDropdown();
      return;
    }

    searchAbort?.abort();
    const controller = new AbortController();
    searchAbort = controller;

    try {
      const res = await fetch(`/api/mlbb/heroes?q=${encodeURIComponent(q)}&limit=15`, {
        signal: controller.signal,
      });
      const data = await res.json();
      if (controller.signal.aborted) return;
      autocompleteItems = Array.isArray(data.heroes) ? data.heroes : [];
      highlightIdx = autocompleteItems.length > 0 ? 0 : -1;
      dropdownOpen = true;
      renderDropdown();
    } catch (err) {
      if (err && err.name === 'AbortError') return;
      autocompleteItems = [];
      renderDropdown();
    }
  }

  searchInput.addEventListener('input', () => {
    const val = searchInput.value;
    if (val.trim()) {
      clearInputBtn.classList.remove('hidden');
      clearInputBtn.classList.add('flex');
    } else {
      clearInputBtn.classList.add('hidden');
      clearInputBtn.classList.remove('flex');
    }

    if (debounceTimer) clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
      runHeroAutocomplete(val);
    }, 240);
  });

  searchInput.addEventListener('focus', () => {
    if (searchInput.value.trim()) {
      runHeroAutocomplete(searchInput.value);
    } else if (heroCatalog.length > 0) {
      autocompleteItems = heroCatalog.slice(0, 12);
      highlightIdx = -1;
      dropdownOpen = true;
      renderDropdown();
    }
  });

  searchInput.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (!dropdownOpen) {
        runHeroAutocomplete(searchInput.value);
        return;
      }
      if (autocompleteItems.length > 0) {
        highlightIdx = (highlightIdx + 1) % Math.min(autocompleteItems.length, 12);
        renderDropdown();
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (dropdownOpen && autocompleteItems.length > 0) {
        const cap = Math.min(autocompleteItems.length, 12);
        highlightIdx = (highlightIdx - 1 + cap) % cap;
        renderDropdown();
      }
    } else if (e.key === 'Enter') {
      if (dropdownOpen && autocompleteItems.length > 0) {
        e.preventDefault();
        const chosen = autocompleteItems[Math.max(0, highlightIdx)];
        if (chosen) selectHero(chosen);
      }
    } else if (e.key === 'Escape') {
      closeDropdown();
    }
  });

  clearInputBtn.addEventListener('click', () => {
    searchInput.value = '';
    clearInputBtn.classList.add('hidden');
    clearInputBtn.classList.remove('flex');
    selectedHero = null;
    selectedSkin = null;
    currentSkins = [];
    rawToolsMiScripts = [];
    rawYoutubeVideos = [];
    toolsMiError = '';
    youtubeError = '';
    youtubeErrorCode = '';
    closeDropdown();
    renderDirectory();
    renderSkinGallery();
    renderScriptsSection();
    searchInput.focus();
  });

  const onOutsideClick = (ev) => {
    if (!inputWrap.contains(ev.target)) {
      closeDropdown();
    }
  };
  document.addEventListener('click', onOutsideClick);
  if (lifecycle && typeof lifecycle.add === 'function') {
    lifecycle.add(() => document.removeEventListener('click', onOutsideClick));
  }

  searchCard.appendChild(directoryBox);
  root.append(searchCard, explorerStage, scriptsStage);

  loadHeroCatalog();
  return root;
}
