import { createIcon } from '../icons.js';
import { sanitizeHttpUrl } from '../api.js';
import { createInfoErrorBox, createSourceBar } from '../info/shared.js';
import { createAnimeVideoPlayer } from './video-player.js';

const EPISODES_PER_PAGE = 50;
const ERROR_MESSAGE_DEFAULT = 'Gagal memuat data anime dari server. Silakan coba lagi.';

const QUICK_SEARCH_EXAMPLES = [
  'Frieren',
  'One Piece',
  'Solo Leveling',
  'Black Clover',
  'Naruto',
];

async function fetchBackendJson(url, options = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), options.timeoutMs || 18000);
  try {
    const res = await fetch(url, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      cache: options.noStore ? 'no-store' : 'default',
      signal: controller.signal,
    });
    const json = await res.json().catch(() => null);
    if (!res.ok || !json || json.success === false) {
      const err = new Error(json?.error || ERROR_MESSAGE_DEFAULT);
      err.status = res.status;
      throw err;
    }
    return json;
  } catch (err) {
    if (err?.status) throw err;
    const wrapped = new Error(ERROR_MESSAGE_DEFAULT);
    wrapped.cause = err;
    throw wrapped;
  } finally {
    clearTimeout(timer);
  }
}

function createGridSkeleton(count = 8) {
  const grid = document.createElement('div');
  grid.className = 'grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-5 trove-fade-in';
  grid.setAttribute('role', 'status');
  grid.setAttribute('aria-label', 'Memuat daftar anime...');
  for (let i = 0; i < count; i++) {
    const card = document.createElement('div');
    card.className = 'trove-surface-sm rounded-2xl p-3 flex flex-col gap-2.5';
    const poster = document.createElement('div');
    poster.className = 'trove-skeleton aspect-[2/3] w-full rounded-xl';
    const l1 = document.createElement('div');
    l1.className = 'trove-skeleton h-4 w-4/5 rounded';
    const l2 = document.createElement('div');
    l2.className = 'trove-skeleton h-3 w-1/2 rounded';
    card.append(poster, l1, l2);
    grid.appendChild(card);
  }
  return grid;
}

function createPosterFrame(posterUrl, title, extraClass = '') {
  const safePoster = sanitizeHttpUrl(posterUrl || '');
  const frame = document.createElement('div');
  frame.className = `aspect-[2/3] w-full rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-surface-muted)] overflow-hidden flex items-center justify-center ${extraClass}`;

  const renderFallback = () => {
    frame.innerHTML = '';
    const fb = document.createElement('div');
    fb.className =
      'w-full h-full flex flex-col items-center justify-center gap-2 p-3 text-center text-[var(--text-muted)]';
    fb.appendChild(createIcon('film', 26));
    const t = document.createElement('span');
    t.className = 'text-xs font-bold line-clamp-2';
    t.textContent = title;
    fb.appendChild(t);
    frame.appendChild(fb);
  };

  if (!safePoster) {
    renderFallback();
    return frame;
  }

  const img = document.createElement('img');
  img.src = safePoster;
  img.alt = `Poster ${title}`;
  img.loading = 'lazy';
  img.decoding = 'async';
  img.referrerPolicy = 'no-referrer';
  img.className =
    'w-full h-full object-cover block transition-transform duration-200 group-hover:scale-[1.03]';
  img.addEventListener('error', renderFallback);
  frame.appendChild(img);
  return frame;
}

/**
 * Anime Studio V2 — Direct Stream Extraction (.m3u8 / .mp4) + Bundled hls.js + Media Proxy.
 * Terpisah sepenuhnya dari Anime Studio V1 dan bebas dari <iframe> pihak ketiga.
 */
export function renderAnimeStudioV2Tool({ initialParams = {}, showToast } = {}) {
  const root = document.createElement('div');
  root.className = 'flex flex-col gap-5 trove-fade-in';

  // Metadata-only cache (stream links are ephemeral and NEVER cached)
  /** @type {Map<string, any>} */
  const metadataCache = new Map();

  const initialAnilistId = Number(initialParams.anilistId || initialParams.id || 0);
  const initialEp = Number(initialParams.episode || initialParams.ep || 0);

  const state = {
    view: initialAnilistId > 0 ? 'detail' : 'search',
    feedTab: 'trending', // 'trending' | 'popular'
    searchQuery: typeof initialParams.q === 'string' ? initialParams.q.trim() : '',
    listTitle: 'Trending & Rilis Populer',
    homeData: { trending: [], popular: [] },
    results: [],
    loading: false,
    error: null,
    selectedMeta: null,
    detail: null,
    detailLoading: false,
    detailError: null,
    selectedEpisodeNum: initialEp > 0 ? initialEp : 0,
    audioType: initialParams.type === 'dub' ? 'dub' : 'sub',
    streamData: null,
    streamAlternatives: [],
    activeStreamIndex: 0,
    streamLoading: false,
    streamError: null,
    episodePageIndex: 0,
    reverseEpisodeOrder: false,
  };

  let searchSeq = 0;
  let detailSeq = 0;
  let streamSeq = 0;
  let activePlayer = null;
  let disposed = false;

  const destroyPlayerResources = () => {
    if (activePlayer) {
      try {
        activePlayer.destroy();
      } catch {
        // ignore
      }
      activePlayer = null;
    }
  };

  const cleanup = () => {
    disposed = true;
    destroyPlayerResources();
    window.removeEventListener('trove:route-change', cleanup);
  };
  window.addEventListener('trove:route-change', cleanup);

  // --------------------------------------------------------------------------
  // Search Header Card
  // --------------------------------------------------------------------------
  const searchCard = document.createElement('div');
  searchCard.className = 'trove-surface rounded-2xl p-4 sm:p-5 flex flex-col gap-3';

  const topBar = document.createElement('div');
  topBar.className = 'flex flex-wrap items-center justify-between gap-2';

  const labelEl = document.createElement('label');
  labelEl.htmlFor = 'anime-studio-v2-search-input';
  labelEl.className = 'text-xs sm:text-sm font-extrabold text-[var(--text-primary)]';
  labelEl.textContent = 'Cari Judul Anime (AniList + Direct HLS Stream)';

  const feedToggleWrap = document.createElement('div');
  feedToggleWrap.className = 'flex items-center gap-1.5';

  const createFeedBtn = (id, text) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.dataset.feed = id;
    btn.className =
      'px-2.5 py-1 rounded-lg border-2 border-[var(--border-ink)] text-[11px] font-extrabold cursor-pointer transition-colors';
    btn.textContent = text;
    return btn;
  };

  const trendingBtn = createFeedBtn('trending', 'Trending');
  const popularBtn = createFeedBtn('popular', 'Sedang Tayang');
  feedToggleWrap.append(trendingBtn, popularBtn);

  const syncFeedButtons = () => {
    [trendingBtn, popularBtn].forEach((btn) => {
      const active = btn.dataset.feed === state.feedTab && !state.searchQuery;
      if (active) {
        btn.classList.add('bg-[var(--pop-yellow)]', 'text-[#111111]');
        btn.classList.remove('bg-[var(--bg-surface)]', 'text-[var(--text-secondary)]');
      } else {
        btn.classList.remove('bg-[var(--pop-yellow)]', 'text-[#111111]');
        btn.classList.add('bg-[var(--bg-surface)]', 'text-[var(--text-secondary)]');
      }
    });
  };
  syncFeedButtons();

  topBar.append(labelEl, feedToggleWrap);

  const searchForm = document.createElement('form');
  searchForm.className = 'flex flex-col sm:flex-row gap-2.5';
  searchForm.noValidate = true;

  const searchInput = document.createElement('input');
  searchInput.id = 'anime-studio-v2-search-input';
  searchInput.type = 'search';
  searchInput.className = 'trove-input flex-1 text-sm sm:text-base min-h-[50px]';
  searchInput.placeholder = 'Ketik judul anime lalu tekan Enter (mis. Frieren, One Piece, Solo Leveling)...';
  searchInput.value = state.searchQuery;

  const searchBtn = document.createElement('button');
  searchBtn.type = 'submit';
  searchBtn.className =
    'trove-btn trove-btn-primary min-h-[50px] px-6 text-sm justify-center shrink-0';
  searchBtn.appendChild(createIcon('search', 17));
  const searchBtnTxt = document.createElement('span');
  searchBtnTxt.textContent = 'Cari Anime';
  searchBtn.appendChild(searchBtnTxt);

  searchForm.append(searchInput, searchBtn);

  const quickRow = document.createElement('div');
  quickRow.className = 'flex flex-wrap items-center gap-1.5';
  const qLbl = document.createElement('span');
  qLbl.className = 'text-xs font-bold text-[var(--text-secondary)] mr-1';
  qLbl.textContent = 'Populer:';
  quickRow.appendChild(qLbl);

  QUICK_SEARCH_EXAMPLES.forEach((kw) => {
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className =
      'px-3 py-1 rounded-lg border border-[var(--border-ink)]/50 bg-[var(--bg-surface-muted)] hover:bg-[var(--pop-yellow)] hover:text-[#111111] text-xs font-bold transition-colors cursor-pointer';
    chip.textContent = kw;
    chip.addEventListener('click', () => {
      searchInput.value = kw;
      executeSearch(kw);
    });
    quickRow.appendChild(chip);
  });

  searchCard.append(topBar, searchForm, quickRow);

  searchForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const q = searchInput.value.trim();
    if (!q) {
      loadHomeFeed();
      return;
    }
    executeSearch(q);
  });

  trendingBtn.addEventListener('click', () => {
    state.feedTab = 'trending';
    searchInput.value = '';
    loadHomeFeed();
  });

  popularBtn.addEventListener('click', () => {
    state.feedTab = 'popular';
    searchInput.value = '';
    loadHomeFeed();
  });

  const stage = document.createElement('div');
  stage.className = 'flex flex-col gap-5';

  root.append(searchCard, stage);

  // --------------------------------------------------------------------------
  // Data Fetching: Home, Search, Detail, Direct Stream Extraction
  // --------------------------------------------------------------------------
  async function loadHomeFeed() {
    state.view = 'search';
    state.searchQuery = '';
    state.listTitle = state.feedTab === 'popular' ? 'Sedang Tayang Populer' : 'Trending Saat Ini';
    state.error = null;
    syncFeedButtons();
    destroyPlayerResources();

    const cacheKey = 'home:anilist';
    if (metadataCache.has(cacheKey)) {
      const cached = metadataCache.get(cacheKey);
      state.homeData = cached;
      state.results = state.feedTab === 'popular' ? cached.popular : cached.trending;
      state.loading = false;
      render();
      return;
    }

    const seq = ++searchSeq;
    state.loading = true;
    render();

    try {
      const json = await fetchBackendJson('/api/anime-v2/home');
      if (disposed || seq !== searchSeq) return;

      const homeData = {
        trending: Array.isArray(json.trending) ? json.trending : [],
        popular: Array.isArray(json.popular) ? json.popular : [],
      };
      metadataCache.set(cacheKey, homeData);
      state.homeData = homeData;
      state.results = state.feedTab === 'popular' ? homeData.popular : homeData.trending;
      if (state.results.length === 0) {
        state.results = homeData.trending.length > 0 ? homeData.trending : homeData.popular;
      }
    } catch {
      if (disposed || seq !== searchSeq) return;
      state.error = ERROR_MESSAGE_DEFAULT;
      state.results = [];
    } finally {
      if (!disposed && seq === searchSeq) {
        state.loading = false;
        render();
      }
    }
  }

  async function executeSearch(queryText) {
    const clean = (queryText || '').trim();
    if (!clean) return loadHomeFeed();

    state.view = 'search';
    state.searchQuery = clean;
    state.listTitle = `Hasil Pencarian "${clean}"`;
    state.error = null;
    syncFeedButtons();
    destroyPlayerResources();

    const cacheKey = `search:${clean.toLowerCase()}`;
    if (metadataCache.has(cacheKey)) {
      state.results = metadataCache.get(cacheKey);
      state.loading = false;
      render();
      return;
    }

    const seq = ++searchSeq;
    state.loading = true;
    render();

    try {
      const json = await fetchBackendJson(`/api/anime-v2/search?q=${encodeURIComponent(clean)}`);
      if (disposed || seq !== searchSeq) return;
      const items = Array.isArray(json.items) ? json.items : [];
      metadataCache.set(cacheKey, items);
      state.results = items;
    } catch {
      if (disposed || seq !== searchSeq) return;
      state.results = [];
      state.error = ERROR_MESSAGE_DEFAULT;
    } finally {
      if (!disposed && seq === searchSeq) {
        state.loading = false;
        render();
      }
    }
  }

  async function openAnimeDetail(itemOrId, autoEpisode = 0) {
    const anilistId = typeof itemOrId === 'number' ? itemOrId : Number(itemOrId?.id || 0);
    if (!Number.isInteger(anilistId) || anilistId <= 0) return;

    destroyPlayerResources();

    state.view = 'detail';
    state.selectedMeta = typeof itemOrId === 'object' ? itemOrId : { id: anilistId, title: `Anime #${anilistId}` };
    state.detail = null;
    state.detailError = null;
    state.selectedEpisodeNum = autoEpisode > 0 ? autoEpisode : 0;
    state.streamData = null;
    state.streamAlternatives = [];
    state.activeStreamIndex = 0;
    state.streamError = null;
    state.episodePageIndex = 0;

    const cacheKey = `detail:${anilistId}`;
    if (metadataCache.has(cacheKey)) {
      state.detail = metadataCache.get(cacheKey);
      state.detailLoading = false;
      render();
      if (autoEpisode > 0) {
        openEpisode(autoEpisode);
      }
      return;
    }

    const seq = ++detailSeq;
    state.detailLoading = true;
    render();
    root.scrollIntoView({ behavior: 'smooth', block: 'start' });

    try {
      const json = await fetchBackendJson(`/api/anime-v2/detail/${encodeURIComponent(String(anilistId))}`);
      if (disposed || seq !== detailSeq) return;
      if (!json.detail) throw new Error(ERROR_MESSAGE_DEFAULT);
      metadataCache.set(cacheKey, json.detail);
      state.detail = json.detail;
    } catch {
      if (disposed || seq !== detailSeq) return;
      state.detailError = ERROR_MESSAGE_DEFAULT;
    } finally {
      if (!disposed && seq === detailSeq) {
        state.detailLoading = false;
        render();
        if (autoEpisode > 0 && state.detail) {
          openEpisode(autoEpisode);
        }
      }
    }
  }

  async function openEpisode(episodeNumber) {
    const anilistId = Number(state.detail?.id || state.selectedMeta?.id || 0);
    const epNum = Number(episodeNumber);
    if (!Number.isInteger(anilistId) || anilistId <= 0) return;
    if (!Number.isInteger(epNum) || epNum <= 0) return;

    destroyPlayerResources();

    state.selectedEpisodeNum = epNum;
    state.streamData = null;
    state.streamAlternatives = [];
    state.activeStreamIndex = 0;
    state.streamError = null;

    const seq = ++streamSeq;
    state.streamLoading = true;
    render();

    setTimeout(() => {
      document.getElementById('trove-anime-v2-player-section')?.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
      });
    }, 30);

    try {
      // Ephemeral stream links: NEVER cached (no-store)
      const extractUrl = `/api/anime-v2/extract?anilistId=${encodeURIComponent(String(anilistId))}&episode=${encodeURIComponent(String(epNum))}&type=${encodeURIComponent(state.audioType)}`;
      const json = await fetchBackendJson(extractUrl, { noStore: true, timeoutMs: 22000 });
      if (disposed || seq !== streamSeq) return;

      const alternatives = Array.isArray(json.alternatives) ? json.alternatives : [];
      const primary = json.stream || alternatives[0] || null;
      state.streamData = primary;
      state.streamAlternatives = alternatives.length > 0 ? alternatives : primary ? [primary] : [];
      state.activeStreamIndex = 0;
      if (!primary) {
        state.streamError = json.message || 'Sumber tidak tersedia untuk episode ini.';
      }
    } catch {
      if (disposed || seq !== streamSeq) return;
      state.streamData = null;
      state.streamAlternatives = [];
      state.streamError = 'Sumber tidak tersedia saat ini.';
    } finally {
      if (!disposed && seq === streamSeq) {
        state.streamLoading = false;
        render();
      }
    }
  }

  function switchStreamServer(index) {
    if (index < 0 || index >= state.streamAlternatives.length) return;
    destroyPlayerResources();
    state.activeStreamIndex = index;
    state.streamData = state.streamAlternatives[index];
    state.streamError = null;
    render();
  }

  // --------------------------------------------------------------------------
  // Views: Search Grid & Detail + Direct HLS Player
  // --------------------------------------------------------------------------
  function renderSearchView() {
    searchCard.classList.remove('hidden');

    if (state.loading) {
      stage.appendChild(createGridSkeleton(8));
      return;
    }

    if (state.error) {
      const retryBtn = document.createElement('button');
      retryBtn.type = 'button';
      retryBtn.className = 'trove-btn trove-btn-primary text-xs';
      retryBtn.appendChild(createIcon('refresh', 14));
      const rTxt = document.createElement('span');
      rTxt.textContent = 'Coba Lagi';
      retryBtn.appendChild(rTxt);
      retryBtn.addEventListener('click', () => {
        if (state.searchQuery) executeSearch(state.searchQuery);
        else loadHomeFeed();
      });
      stage.appendChild(createInfoErrorBox(state.error, '', null, showToast, retryBtn));
      return;
    }

    if (state.results.length === 0) {
      const empty = document.createElement('div');
      empty.className =
        'trove-surface rounded-2xl p-8 text-center flex flex-col items-center gap-2.5';
      empty.appendChild(createIcon('search', 28, 'text-[var(--text-muted)]'));
      const p = document.createElement('p');
      p.className = 'text-sm font-bold text-[var(--text-secondary)]';
      p.textContent = state.searchQuery
        ? `Tidak ditemukan anime untuk "${state.searchQuery}".`
        : 'Masukkan judul anime untuk memulai pencarian.';
      empty.appendChild(p);
      stage.appendChild(empty);
      return;
    }

    const headRow = document.createElement('div');
    headRow.className = 'flex items-center justify-between gap-2 flex-wrap';
    const h2 = document.createElement('h2');
    h2.className = 'text-base sm:text-lg font-extrabold text-[var(--text-primary)]';
    h2.textContent = `${state.listTitle} (${state.results.length})`;
    headRow.appendChild(h2);

    if (state.searchQuery) {
      const backHomeBtn = document.createElement('button');
      backHomeBtn.type = 'button';
      backHomeBtn.className =
        'text-xs font-extrabold underline text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer';
      backHomeBtn.textContent = 'Kembali ke Trending';
      backHomeBtn.addEventListener('click', () => {
        searchInput.value = '';
        loadHomeFeed();
      });
      headRow.appendChild(backHomeBtn);
    }

    stage.appendChild(headRow);

    const grid = document.createElement('div');
    grid.className = 'grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-5';

    state.results.forEach((item) => {
      const card = document.createElement('button');
      card.type = 'button';
      card.className =
        'group text-left trove-surface-sm rounded-2xl p-3 flex flex-col gap-2.5 hover:-translate-y-0.5 hover:shadow-[5px_5px_0_0_var(--shadow-ink)] transition-all cursor-pointer';

      const poster = createPosterFrame(item.poster, item.title);

      const info = document.createElement('div');
      info.className = 'flex flex-col gap-1.5 min-w-0 w-full';

      const titleEl = document.createElement('h3');
      titleEl.className =
        'text-xs sm:text-sm font-extrabold leading-snug line-clamp-2 text-[var(--text-primary)]';
      titleEl.textContent = item.title;

      const metaRow = document.createElement('div');
      metaRow.className = 'flex flex-wrap items-center justify-between gap-1.5';

      const statusLabel = item.latestEpisode
        ? `${item.format || 'TV'} · ${item.latestEpisode} Eps`
        : item.status || item.format;
      if (statusLabel) {
        const statusBadge = document.createElement('span');
        statusBadge.className =
          'px-2 py-0.5 rounded-md border border-[var(--border-ink)] bg-[var(--pop-yellow)] text-[#111111] text-[10px] font-extrabold truncate max-w-full';
        statusBadge.textContent = statusLabel;
        metaRow.appendChild(statusBadge);
      }

      if (item.score) {
        const scoreTxt = document.createElement('span');
        scoreTxt.className =
          'inline-flex items-center gap-0.5 text-[11px] font-extrabold text-[var(--text-secondary)]';
        scoreTxt.appendChild(createIcon('star', 11));
        const sVal = document.createElement('span');
        sVal.textContent = item.score;
        scoreTxt.appendChild(sVal);
        metaRow.appendChild(scoreTxt);
      }

      info.append(titleEl, metaRow);
      card.append(poster, info);
      card.addEventListener('click', () => openAnimeDetail(item));
      grid.appendChild(card);
    });

    stage.append(grid, createSourceBar('AniList Metadata · Ekstraksi Stream Langsung (@iamglitch404/qtme)'));
  }

  function renderPlayerSection() {
    const section = document.createElement('section');
    section.id = 'trove-anime-v2-player-section';
    section.className = 'trove-surface rounded-2xl p-4 sm:p-5 flex flex-col gap-4 trove-fade-in';

    const d = state.detail;
    const epNumbers = Array.isArray(d?.episodesList) ? d.episodesList.map((e) => e.number) : [];
    const curEpNum = state.selectedEpisodeNum;
    const curIdx = epNumbers.indexOf(curEpNum);
    const prevEp = curIdx > 0 ? epNumbers[curIdx - 1] : curEpNum > 1 ? curEpNum - 1 : 0;
    const nextEp =
      curIdx >= 0 && curIdx < epNumbers.length - 1 ? epNumbers[curIdx + 1] : 0;

    const head = document.createElement('div');
    head.className = 'flex flex-wrap items-center justify-between gap-2.5';

    const titleWrap = document.createElement('div');
    titleWrap.className = 'flex items-center gap-2 min-w-0';
    titleWrap.appendChild(createIcon('play', 18, 'shrink-0'));
    const h3 = document.createElement('h3');
    h3.className = 'text-sm sm:text-base font-extrabold truncate';
    const epItem = d?.episodesList?.find((e) => e.number === curEpNum);
    h3.textContent = epItem?.title && epItem.title !== `Episode ${curEpNum}`
      ? `Episode ${curEpNum} — ${epItem.title}`
      : `${d?.title || 'Anime'} · Episode ${curEpNum}`;
    titleWrap.appendChild(h3);

    const rightControls = document.createElement('div');
    rightControls.className = 'flex flex-wrap items-center gap-2';

    // Sub / Dub switcher
    const audioSwitch = document.createElement('div');
    audioSwitch.className = 'inline-flex rounded-lg border-2 border-[var(--border-ink)] overflow-hidden';
    ['sub', 'dub'].forEach((variant) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className =
        state.audioType === variant
          ? 'px-2.5 py-1 bg-[var(--pop-yellow)] text-[#111111] text-xs font-extrabold cursor-pointer'
          : 'px-2.5 py-1 bg-[var(--bg-surface)] text-[var(--text-secondary)] text-xs font-bold cursor-pointer hover:bg-[var(--bg-surface-muted)]';
      btn.textContent = variant.toUpperCase();
      btn.addEventListener('click', () => {
        if (state.audioType === variant) return;
        state.audioType = variant;
        openEpisode(curEpNum);
      });
      audioSwitch.appendChild(btn);
    });
    rightControls.appendChild(audioSwitch);

    if (prevEp > 0) {
      const prevBtn = document.createElement('button');
      prevBtn.type = 'button';
      prevBtn.className = 'trove-btn trove-btn-secondary text-xs py-1.5 px-3';
      prevBtn.appendChild(createIcon('chevronLeft', 14));
      const pTxt = document.createElement('span');
      pTxt.textContent = 'Prev';
      prevBtn.appendChild(pTxt);
      prevBtn.addEventListener('click', () => openEpisode(prevEp));
      rightControls.appendChild(prevBtn);
    }
    if (nextEp > 0) {
      const nextBtn = document.createElement('button');
      nextBtn.type = 'button';
      nextBtn.className = 'trove-btn trove-btn-primary text-xs py-1.5 px-3';
      const nTxt = document.createElement('span');
      nTxt.textContent = 'Next';
      nextBtn.appendChild(nTxt);
      nextBtn.appendChild(createIcon('chevronRight', 14));
      nextBtn.addEventListener('click', () => openEpisode(nextEp));
      rightControls.appendChild(nextBtn);
    }

    head.append(titleWrap, rightControls);
    section.appendChild(head);

    if (state.streamLoading) {
      const box = document.createElement('div');
      box.className =
        'w-full aspect-video max-h-[60vh] min-h-[260px] rounded-2xl border-2 border-[var(--border-ink)] bg-[#0b0d13] text-white flex flex-col items-center justify-center gap-3 text-center p-6';
      box.appendChild(createIcon('loader', 28, 'trove-spin text-[var(--pop-yellow)]'));
      const t = document.createElement('p');
      t.className = 'text-xs sm:text-sm font-bold text-white/85';
      t.textContent = 'Mengekstrak stream langsung (.m3u8 / .mp4)...';
      box.appendChild(t);
      section.appendChild(box);
      return section;
    }

    // Server switcher for extracted direct streams (only when >1 direct stream exists)
    if (state.streamAlternatives.length > 1) {
      const srvRow = document.createElement('div');
      srvRow.className = 'flex flex-wrap items-center gap-2';
      const lbl = document.createElement('span');
      lbl.className = 'text-xs font-extrabold text-[var(--text-secondary)]';
      lbl.textContent = 'Stream Server:';
      srvRow.appendChild(lbl);

      state.streamAlternatives.forEach((srv, idx) => {
        const isCurrent = idx === state.activeStreamIndex;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = isCurrent
          ? 'trove-btn trove-btn-primary text-xs py-1.5 px-3'
          : 'trove-btn trove-btn-secondary text-xs py-1.5 px-3';
        btn.appendChild(createIcon('zap', 12));
        const txt = document.createElement('span');
        txt.textContent = `${srv.provider || `Stream ${idx + 1}`} (${srv.type.toUpperCase()})`;
        btn.appendChild(txt);
        btn.addEventListener('click', () => switchStreamServer(idx));
        srvRow.appendChild(btn);
      });
      section.appendChild(srvRow);
    }

    destroyPlayerResources();
    activePlayer = createAnimeVideoPlayer({
      stream: state.streamData,
      poster: d?.banner || d?.poster || '',
      title: h3.textContent,
      hasPrevEpisode: prevEp > 0,
      hasNextEpisode: nextEp > 0,
      onPrevEpisode: () => prevEp > 0 && openEpisode(prevEp),
      onNextEpisode: () => nextEp > 0 && openEpisode(nextEp),
      onRetry: () => openEpisode(curEpNum),
      onFatalError: () => {
        const nextIdx = state.activeStreamIndex + 1;
        if (nextIdx < state.streamAlternatives.length) {
          showToast?.('Stream gagal, mencoba server langsung berikutnya...');
          switchStreamServer(nextIdx);
          return true;
        }
        return false;
      },
    });
    section.appendChild(activePlayer.element);

    if (state.streamData) {
      const infoFoot = document.createElement('div');
      infoFoot.className = 'flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-secondary)]';
      const provBadge = document.createElement('span');
      provBadge.className = 'font-bold';
      provBadge.textContent = `Provider aktif: ${state.streamData.provider} · Format: ${state.streamData.type.toUpperCase()} · Proxy HLS aktif`;
      const reloadBtn = document.createElement('button');
      reloadBtn.type = 'button';
      reloadBtn.className = 'font-extrabold underline hover:text-[var(--text-primary)] cursor-pointer';
      reloadBtn.textContent = 'Ekstrak ulang link stream';
      reloadBtn.addEventListener('click', () => openEpisode(curEpNum));
      infoFoot.append(provBadge, reloadBtn);
      section.appendChild(infoFoot);
    }

    return section;
  }

  function renderDetailView() {
    searchCard.classList.add('hidden');

    const topNav = document.createElement('div');
    topNav.className = 'flex items-center justify-between gap-2 flex-wrap';

    const backBtn = document.createElement('button');
    backBtn.type = 'button';
    backBtn.className = 'trove-btn trove-btn-secondary text-xs sm:text-sm';
    backBtn.appendChild(createIcon('arrowLeft', 16));
    const bTxt = document.createElement('span');
    bTxt.textContent = 'Kembali ke Daftar Anime';
    backBtn.appendChild(bTxt);
    backBtn.addEventListener('click', () => {
      destroyPlayerResources();
      state.view = 'search';
      if (state.results.length === 0) loadHomeFeed();
      else render();
    });
    topNav.appendChild(backBtn);
    stage.appendChild(topNav);

    if (state.detailLoading) {
      stage.appendChild(createGridSkeleton(4));
      return;
    }

    if (state.detailError || !state.detail) {
      const retryBtn = document.createElement('button');
      retryBtn.type = 'button';
      retryBtn.className = 'trove-btn trove-btn-primary text-xs';
      retryBtn.appendChild(createIcon('refresh', 14));
      const rTxt = document.createElement('span');
      rTxt.textContent = 'Coba Lagi';
      retryBtn.appendChild(rTxt);
      retryBtn.addEventListener('click', () => openAnimeDetail(state.selectedMeta));
      stage.appendChild(
        createInfoErrorBox(state.detailError || ERROR_MESSAGE_DEFAULT, '', null, showToast, retryBtn)
      );
      return;
    }

    const d = state.detail;

    // 1. Detail Card
    const detailCard = document.createElement('article');
    detailCard.className = 'trove-surface rounded-2xl p-5 sm:p-6 flex flex-col gap-5';

    const grid = document.createElement('div');
    grid.className = 'grid grid-cols-1 md:grid-cols-[210px_1fr] gap-5 items-start';

    const poster = createPosterFrame(
      d.poster,
      d.title,
      'max-w-[210px] mx-auto md:mx-0 shadow-[4px_4px_0_0_var(--shadow-ink)]'
    );

    const infoCol = document.createElement('div');
    infoCol.className = 'flex flex-col gap-3 min-w-0';

    const h2 = document.createElement('h2');
    h2.className = 'text-xl sm:text-2xl font-extrabold tracking-tight leading-snug';
    h2.textContent = d.title;
    infoCol.appendChild(h2);

    const metaRow = document.createElement('div');
    metaRow.className = 'flex flex-wrap items-center gap-2';
    if (d.score) {
      const sc = document.createElement('span');
      sc.className =
        'inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border-2 border-[var(--border-ink)] bg-[var(--pop-yellow)] text-[#111111] text-xs font-extrabold';
      sc.appendChild(createIcon('star', 13));
      const t = document.createElement('span');
      t.textContent = d.score;
      sc.appendChild(t);
      metaRow.appendChild(sc);
    }
    [
      d.status,
      d.format,
      d.studio,
      d.duration ? `${d.duration} mnt/eps` : '',
      d.season,
    ]
      .filter(Boolean)
      .forEach((val) => {
        const pill = document.createElement('span');
        pill.className =
          'px-2.5 py-1 rounded-lg border border-[var(--border-ink)]/40 bg-[var(--bg-surface-muted)] text-xs font-bold';
        pill.textContent = val;
        metaRow.appendChild(pill);
      });
    if (metaRow.childNodes.length > 0) infoCol.appendChild(metaRow);

    if (d.genres.length > 0) {
      const genreRow = document.createElement('div');
      genreRow.className = 'flex flex-wrap gap-1.5';
      d.genres.forEach((g) => {
        const chip = document.createElement('span');
        chip.className =
          'px-2.5 py-0.5 rounded-md border border-[var(--border-ink)] bg-[var(--bg-surface)] text-[11px] font-bold';
        chip.textContent = g;
        genreRow.appendChild(chip);
      });
      infoCol.appendChild(genreRow);
    }

    const synBox = document.createElement('div');
    synBox.className = 'flex flex-col gap-2 text-xs sm:text-sm leading-relaxed text-[var(--text-secondary)]';
    if (d.synopsis.length > 0) {
      d.synopsis.forEach((para) => {
        const p = document.createElement('p');
        p.textContent = para;
        synBox.appendChild(p);
      });
    } else {
      const p = document.createElement('p');
      p.textContent = 'Sinopsis belum tersedia untuk anime ini.';
      synBox.appendChild(p);
    }
    infoCol.appendChild(synBox);

    grid.append(poster, infoCol);
    detailCard.appendChild(grid);
    stage.appendChild(detailCard);

    // 2. Direct Video Player Section
    if (state.selectedEpisodeNum > 0) {
      stage.appendChild(renderPlayerSection());
    }

    // 3. Episode List
    const epCard = document.createElement('section');
    epCard.className = 'trove-surface rounded-2xl p-4 sm:p-5 flex flex-col gap-3.5';

    const epHead = document.createElement('div');
    epHead.className = 'flex flex-wrap items-center justify-between gap-2';
    const epTitle = document.createElement('h3');
    epTitle.className = 'text-sm sm:text-base font-extrabold';
    epTitle.textContent = `Daftar Episode (${d.episodesList.length})`;

    const orderBtn = document.createElement('button');
    orderBtn.type = 'button';
    orderBtn.className =
      'px-3 py-1.5 rounded-lg border border-[var(--border-ink)]/50 bg-[var(--bg-surface-muted)] hover:bg-[var(--bg-surface)] text-xs font-bold cursor-pointer';
    orderBtn.textContent = state.reverseEpisodeOrder ? 'Urutan: Terbaru -> Terawal' : 'Urutan: Terawal -> Terbaru';
    orderBtn.addEventListener('click', () => {
      state.reverseEpisodeOrder = !state.reverseEpisodeOrder;
      state.episodePageIndex = 0;
      render();
    });

    epHead.append(epTitle, orderBtn);
    epCard.appendChild(epHead);

    if (d.episodesList.length === 0) {
      const noEp = document.createElement('p');
      noEp.className = 'text-xs sm:text-sm font-bold text-[var(--text-secondary)]';
      noEp.textContent = 'Anime ini belum memiliki episode yang tayang.';
      epCard.appendChild(noEp);
      stage.appendChild(epCard);
      return;
    }

    const orderedEpisodes = state.reverseEpisodeOrder ? [...d.episodesList].reverse() : d.episodesList;
    const totalPages = Math.ceil(orderedEpisodes.length / EPISODES_PER_PAGE);
    if (totalPages > 1) {
      const pageBar = document.createElement('div');
      pageBar.className = 'flex flex-wrap gap-1.5';
      for (let p = 0; p < totalPages; p++) {
        const start = p * EPISODES_PER_PAGE + 1;
        const end = Math.min((p + 1) * EPISODES_PER_PAGE, orderedEpisodes.length);
        const pBtn = document.createElement('button');
        pBtn.type = 'button';
        pBtn.className =
          p === state.episodePageIndex
            ? 'px-3 py-1.5 rounded-lg border-2 border-[var(--border-ink)] bg-[var(--pop-blue)] text-[#111111] text-xs font-extrabold cursor-pointer'
            : 'px-3 py-1.5 rounded-lg border border-[var(--border-ink)]/40 bg-[var(--bg-surface-muted)] text-xs font-bold cursor-pointer';
        pBtn.textContent = `Bagian ${start}–${end}`;
        pBtn.addEventListener('click', () => {
          state.episodePageIndex = p;
          render();
        });
        pageBar.appendChild(pBtn);
      }
      epCard.appendChild(pageBar);
    }

    const sliceStart = state.episodePageIndex * EPISODES_PER_PAGE;
    const pageEpisodes = orderedEpisodes.slice(sliceStart, sliceStart + EPISODES_PER_PAGE);

    const epGrid = document.createElement('div');
    epGrid.className = 'grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-2.5';

    pageEpisodes.forEach((ep) => {
      const isSelected = ep.number === state.selectedEpisodeNum;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = isSelected
        ? 'p-2.5 rounded-xl border-2 border-[var(--border-ink)] bg-[var(--pop-yellow)] text-[#111111] shadow-[2px_2px_0_0_var(--shadow-ink)] text-left flex flex-col gap-0.5 cursor-pointer'
        : 'p-2.5 rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-muted)] text-left flex flex-col gap-0.5 cursor-pointer transition-colors';

      const epNum = document.createElement('span');
      epNum.className = 'text-xs sm:text-sm font-extrabold';
      epNum.textContent = `Episode ${ep.number}`;

      const subText =
        ep.title && ep.title !== `Episode ${ep.number}` ? ep.title : ep.aired || (ep.filler ? 'Filler' : '');
      if (subText) {
        const dt = document.createElement('span');
        dt.className = 'text-[10px] font-semibold opacity-75 truncate';
        dt.textContent = subText;
        btn.append(epNum, dt);
      } else {
        btn.appendChild(epNum);
      }

      btn.addEventListener('click', () => openEpisode(ep.number));
      epGrid.appendChild(btn);
    });

    epCard.appendChild(epGrid);
    stage.appendChild(epCard);
  }

  function render() {
    if (disposed) return;
    destroyPlayerResources();
    stage.innerHTML = '';
    if (state.view === 'detail') {
      renderDetailView();
    } else {
      renderSearchView();
    }
  }

  // Initial Boot
  if (initialAnilistId > 0) {
    openAnimeDetail(initialAnilistId, initialEp);
  } else if (state.searchQuery) {
    executeSearch(state.searchQuery);
  } else {
    loadHomeFeed();
  }

  return root;
}
