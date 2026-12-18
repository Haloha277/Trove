import { createIcon } from '../icons.js';
import { applyPaletteToElement, extractArtworkPalette } from './color.js';
import {
  addToQueue,
  clearQueue,
  getYtPlayerState,
  moveQueueItem,
  openExpandedPlayer,
  openLyricsView,
  openTrackActionSheet,
  playPlaylistTracks,
  playQueueAt,
  playTrackNow,
  registerPlayerToast,
  removeFromQueue,
  shuffleCurrentQueue,
  startMixForTrack,
  subscribeYtPlayer,
  togglePlayPause,
} from './player.js';
import { formatCompactViews, formatTimeSeconds, searchMusic } from './search.js';
import {
  addTrackToPlaylist,
  clearAllLibraryData,
  clearRecentlyPlayed,
  clearSearchHistory,
  createPlaylist,
  deletePlaylist,
  getLikedSongs,
  getPinnedShortcuts,
  getPlaylistById,
  getPlaylists,
  getRecentlyPlayed,
  getSearchHistory,
  getYtSettings,
  recordSearchHistory,
  removeSearchHistoryItem,
  removeTrackFromPlaylist,
  renamePlaylist,
  reorderPlaylistTracks,
  subscribeStorageWarning,
  subscribeYtStore,
  updateYtSettings,
} from './store.js';

const MOOD_PRESETS = [
  { label: 'Senang', query: 'upbeat feel good pop hits' },
  { label: 'Perjalanan', query: 'road trip driving music mix' },
  { label: 'Bersantai', query: 'lofi chill acoustic relax' },
  { label: 'Sedih', query: 'sad acoustic ballad songs' },
  { label: 'Mengisi energi', query: 'energetic workout pop dance' },
  { label: 'Pop Indonesia', query: 'lagu pop indonesia terbaru' },
  { label: 'Anime OST', query: 'anime opening ending ost' },
];

const TOPIC_EXPLORE_PRESETS = [
  { label: 'Populer', query: 'global top hits music' },
  { label: 'Musik Populer', query: 'populer music video hits' },
  { label: 'Temukan', query: 'indie alternative chill mix' },
  { label: 'Musik Kurang Populer', query: 'acoustic hidden gem indie' },
];

function formatRelativePlayedAt(ts) {
  const num = Number(ts);
  if (!Number.isFinite(num) || num <= 0) return '';
  const diffSec = Math.max(0, Math.floor((Date.now() - num) / 1000));
  if (diffSec < 60) return 'Baru saja';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} mnt lalu`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr} jam lalu`;
  const diffDay = Math.floor(diffHr / 24);
  return `${diffDay} hr lalu`;
}

function createDarkSkeletonRows(count = 5) {
  const list = document.createElement('div');
  list.className = 'grid grid-cols-1 md:grid-cols-2 gap-2.5';
  list.setAttribute('role', 'status');
  list.setAttribute('aria-live', 'polite');

  for (let i = 0; i < count; i++) {
    const row = document.createElement('div');
    row.className =
      'p-2.5 rounded-2xl bg-white/[0.05] border border-white/[0.08] flex items-center gap-3';
    const thumb = document.createElement('div');
    thumb.className = 'w-12 h-12 rounded-xl bg-white/10 animate-pulse shrink-0';
    const col = document.createElement('div');
    col.className = 'flex-1 flex flex-col gap-2 min-w-0';
    const l1 = document.createElement('div');
    l1.className = 'h-3.5 w-3/4 rounded bg-white/10 animate-pulse';
    const l2 = document.createElement('div');
    l2.className = 'h-3 w-1/2 rounded bg-white/10 animate-pulse';
    col.append(l1, l2);
    row.append(thumb, col);
    list.appendChild(row);
  }
  return list;
}

function createDarkErrorBox(message, hint, onRetry) {
  const box = document.createElement('div');
  box.className =
    'rounded-2xl border border-rose-400/30 bg-rose-950/40 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3';
  const txtWrap = document.createElement('div');
  txtWrap.className = 'flex items-start gap-2.5 min-w-0';
  txtWrap.appendChild(createIcon('alert', 18, 'text-rose-300 shrink-0 mt-0.5'));
  const col = document.createElement('div');
  const title = document.createElement('p');
  title.className = 'text-xs sm:text-sm font-bold text-rose-100';
  title.textContent = message;
  const sub = document.createElement('p');
  sub.className = 'text-[11px] text-rose-200/75 mt-0.5';
  sub.textContent = hint || 'Periksa koneksi internet Anda lalu coba lagi.';
  col.append(title, sub);
  txtWrap.appendChild(col);

  if (typeof onRetry === 'function') {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className =
      'px-4 py-2 rounded-full bg-white text-[#120b08] text-xs font-extrabold hover:bg-white/90 cursor-pointer transition shrink-0 self-start sm:self-center';
    btn.textContent = 'Coba Lagi';
    btn.addEventListener('click', onRetry);
    box.append(txtWrap, btn);
  } else {
    box.appendChild(txtWrap);
  }
  return box;
}

/**
 * Komponen YTPlay — Pengalaman Music Streaming Modern di dalam Trove.
 */
export function renderYtPlayTool({ headerCard, showToast }) {
  registerPlayerToast(showToast);

  const wrap = document.createElement('div');
  wrap.className = 'flex flex-col gap-4';

  // State lokal halaman YTPlay
  let activeTab = 'home'; // 'home' | 'search' | 'library' | 'playlists' | 'settings'
  let libraryFilter = 'all'; // 'all' | 'playlists' | 'liked' | 'recent' | 'queue'
  let selectedPlaylistId = null;
  let confirmDeletePlaylistId = null;
  let confirmResetAll = false;
  let storageWarningMsg = '';

  let activeMoodLabel = '';
  let activeTopicLabel = 'Populer';

  let searchQuery = '';
  let searchResults = [];
  let searchLoading = false;
  let searchError = '';
  let searchErrorHint = '';
  let hasSearched = false;
  let searchAbort = null;
  let debounceTimer = null;

  let discoverTracks = [];
  let discoverLoading = false;
  let discoverError = '';
  let discoverErrorHint = '';
  let discoverSubtitle = '';
  let discoverAbort = null;
  let discoverLoadedOnce = false;

  let topicTracks = [];
  let topicLoading = false;
  let topicError = '';
  let topicAbort = null;
  let topicLoadedOnce = false;

  let plAddQuery = '';
  let plAddResults = [];
  let plAddLoading = false;
  let plAddError = '';
  let plAddAbort = null;

  // -------------------------------------------------------------------------
  // Header Card Compact Integration (Preserves Trove's Outer Card Shell)
  // -------------------------------------------------------------------------

  const headerStrip = document.createElement('div');
  headerStrip.className =
    'mt-3 pt-3 border-t border-[var(--border-ink)]/15 flex flex-wrap items-center justify-between gap-2.5';

  const headerCaption = document.createElement('p');
  headerCaption.className = 'text-xs font-semibold text-[var(--text-secondary)]';
  headerCaption.textContent =
    'Pemutar streaming resmi via YouTube IFrame Player · Lirik tersinkronisasi LRCLIB';

  const headerQuickActs = document.createElement('div');
  headerQuickActs.className = 'flex items-center gap-2';

  const quickSearchJumpBtn = document.createElement('button');
  quickSearchJumpBtn.type = 'button';
  quickSearchJumpBtn.className = 'trove-btn trove-btn-secondary !min-h-[36px] !px-3 text-xs';
  quickSearchJumpBtn.appendChild(createIcon('search', 14));
  const qsjTxt = document.createElement('span');
  qsjTxt.textContent = 'Telusuri Musik';
  quickSearchJumpBtn.appendChild(qsjTxt);
  quickSearchJumpBtn.addEventListener('click', () => {
    activeTab = 'search';
    renderNav();
    renderMainContent();
    setTimeout(() => {
      const inp = document.getElementById('ytplay-search-input');
      if (inp instanceof HTMLInputElement) inp.focus();
    }, 30);
  });

  const openFullPlayerBtn = document.createElement('button');
  openFullPlayerBtn.type = 'button';
  openFullPlayerBtn.className = 'hidden trove-btn trove-btn-primary !min-h-[36px] !px-3 text-xs';
  openFullPlayerBtn.appendChild(createIcon('maximize', 14));
  const ofpTxt = document.createElement('span');
  ofpTxt.textContent = 'Putar Sekarang';
  openFullPlayerBtn.appendChild(ofpTxt);
  openFullPlayerBtn.addEventListener('click', openExpandedPlayer);

  headerQuickActs.append(quickSearchJumpBtn, openFullPlayerBtn);
  headerStrip.append(headerCaption, headerQuickActs);
  headerCard.appendChild(headerStrip);

  // -------------------------------------------------------------------------
  // Main Dark Streaming Theater Container (.ytplay-shell)
  // -------------------------------------------------------------------------

  const shell = document.createElement('section');
  shell.className =
    'ytplay-shell rounded-3xl border border-white/10 shadow-2xl overflow-hidden flex flex-col';
  shell.setAttribute('aria-label', 'Ruang Pemutar YTPlay');

  // Top Header inside YTPlay Dark Shell
  const shellHeader = document.createElement('div');
  shellHeader.className =
    'px-4 sm:px-6 pt-4 pb-3 border-b border-white/10 flex flex-col md:flex-row md:items-center md:justify-between gap-3';

  const brandGroup = document.createElement('div');
  brandGroup.className = 'flex items-center justify-between gap-3';

  const brandLeft = document.createElement('div');
  brandLeft.className = 'flex items-center gap-2.5';
  const brandBadge = document.createElement('span');
  brandBadge.className =
    'w-8 h-8 rounded-full bg-rose-600 text-white inline-flex items-center justify-center shrink-0 shadow';
  brandBadge.appendChild(createIcon('play', 14));
  const brandTitle = document.createElement('span');
  brandTitle.className = 'text-base sm:text-lg font-extrabold tracking-tight text-white';
  brandTitle.textContent = 'YTPlay Music';
  brandLeft.append(brandBadge, brandTitle);

  const shellRightBtns = document.createElement('div');
  shellRightBtns.className = 'flex items-center gap-1.5 md:hidden';
  const mobileSearchIconBtn = document.createElement('button');
  mobileSearchIconBtn.type = 'button';
  mobileSearchIconBtn.className =
    'w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 text-white inline-flex items-center justify-center cursor-pointer transition';
  mobileSearchIconBtn.setAttribute('aria-label', 'Telusuri lagu');
  mobileSearchIconBtn.appendChild(createIcon('search', 16));
  mobileSearchIconBtn.addEventListener('click', () => {
    activeTab = 'search';
    renderNav();
    renderMainContent();
  });

  const mobilePlayerBtn = document.createElement('button');
  mobilePlayerBtn.type = 'button';
  mobilePlayerBtn.className =
    'hidden px-3 py-1.5 rounded-full bg-white text-[#120b08] text-[11px] font-extrabold inline-flex items-center gap-1 cursor-pointer';
  mobilePlayerBtn.appendChild(createIcon('headphones', 13));
  const mpTxt = document.createElement('span');
  mpTxt.textContent = 'Player';
  mobilePlayerBtn.appendChild(mpTxt);
  mobilePlayerBtn.addEventListener('click', openExpandedPlayer);

  shellRightBtns.append(mobileSearchIconBtn, mobilePlayerBtn);
  brandGroup.append(brandLeft, shellRightBtns);

  const navBar = document.createElement('nav');
  navBar.className = 'flex items-center gap-1 overflow-x-auto no-scrollbar py-0.5';
  navBar.setAttribute('role', 'tablist');
  navBar.setAttribute('aria-label', 'Menu YTPlay');

  shellHeader.append(brandGroup, navBar);

  // Storage warning banner (visible only if localStorage & IndexedDB both fail)
  const storageWarnBanner = document.createElement('div');
  storageWarnBanner.className =
    'hidden mx-4 sm:mx-6 mt-3 px-4 py-2.5 rounded-2xl bg-amber-500/20 border border-amber-400/40 text-amber-100 text-xs font-semibold flex items-center gap-2';
  storageWarnBanner.appendChild(createIcon('alert', 16, 'shrink-0 text-amber-300'));
  const storageWarnTxt = document.createElement('span');
  storageWarnBanner.appendChild(storageWarnTxt);

  const mainSlot = document.createElement('div');
  mainSlot.className = 'p-4 sm:p-6 flex flex-col gap-6';

  shell.append(shellHeader, storageWarnBanner, mainSlot);
  wrap.appendChild(shell);

  // -------------------------------------------------------------------------
  // Sync Palette from Current Track
  // -------------------------------------------------------------------------

  let lastShellThumb = '';
  const syncShellPalette = () => {
    const ps = getYtPlayerState();
    const thumb = ps.currentTrack?.thumbnail || '';
    if (thumb && thumb !== lastShellThumb) {
      lastShellThumb = thumb;
      extractArtworkPalette(thumb).then((pal) => {
        if (shell.isConnected) applyPaletteToElement(shell, pal);
      });
    }
  };
  syncShellPalette();

  // -------------------------------------------------------------------------
  // Navigation Renderer
  // -------------------------------------------------------------------------

  const renderNav = () => {
    navBar.innerHTML = '';
    const tabs = [
      { id: 'home', label: 'Beranda', icon: 'home' },
      { id: 'search', label: 'Telusuri', icon: 'search' },
      { id: 'library', label: 'Koleksi', icon: 'bookmark' },
      { id: 'playlists', label: 'Playlist', icon: 'listMusic' },
      { id: 'settings', label: 'Pengaturan', icon: 'settings' },
    ];

    tabs.forEach((t) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.setAttribute('role', 'tab');
      const active = activeTab === t.id;
      btn.setAttribute('aria-selected', String(active));
      btn.className = active
        ? 'inline-flex items-center gap-1.5 min-h-[38px] px-3.5 rounded-full bg-white text-[#120b08] text-xs font-extrabold whitespace-nowrap shrink-0 cursor-pointer transition'
        : 'inline-flex items-center gap-1.5 min-h-[38px] px-3.5 rounded-full bg-white/[0.06] hover:bg-white/[0.14] text-white/80 hover:text-white text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition';
      btn.appendChild(createIcon(t.icon, 14));
      const sp = document.createElement('span');
      sp.textContent = t.label;
      btn.appendChild(sp);
      btn.addEventListener('click', () => {
        activeTab = t.id;
        confirmDeletePlaylistId = null;
        confirmResetAll = false;
        renderNav();
        renderMainContent();
      });
      navBar.appendChild(btn);
    });

    const ps = getYtPlayerState();
    openFullPlayerBtn.classList.toggle('hidden', !ps.currentTrack);
    mobilePlayerBtn.classList.toggle('hidden', !ps.currentTrack);
  };

  // -------------------------------------------------------------------------
  // Dark Streaming Track Row (Matches Screenshot 1 "Mix lagu" & Clean Rows)
  // -------------------------------------------------------------------------

  const createTrackRow = (
    track,
    { contextList = [], subtitleOverride = '', extraControls = null, onRemove = null } = {}
  ) => {
    const ps = getYtPlayerState();
    const isCurrent = ps.currentTrack?.videoId === track.videoId;
    const isPlayingNow = isCurrent && ps.isPlaying;

    const row = document.createElement('div');
    row.className = `group p-2 sm:p-2.5 rounded-2xl flex items-center gap-3 transition ${
      isCurrent
        ? 'bg-white/[0.13] ring-1 ring-white/25'
        : 'bg-white/[0.03] hover:bg-white/[0.09]'
    }`;

    // Square Artwork Thumbnail
    const thumbBtn = document.createElement('button');
    thumbBtn.type = 'button';
    thumbBtn.className =
      'relative w-12 h-12 sm:w-13 sm:h-13 rounded-xl overflow-hidden bg-black/40 shrink-0 cursor-pointer';
    thumbBtn.setAttribute('aria-label', `Putar ${track.title}`);

    const img = document.createElement('img');
    img.src = track.thumbnail;
    img.alt = track.title;
    img.referrerPolicy = 'no-referrer';
    img.loading = 'lazy';
    img.className = 'w-full h-full object-cover block';
    img.addEventListener('error', () => {
      img.remove();
      thumbBtn.appendChild(createIcon('music', 18, 'text-white/40 m-auto'));
    });

    const overlayBadge = document.createElement('span');
    overlayBadge.className = `absolute inset-0 bg-black/50 flex items-center justify-center text-white transition-opacity ${
      isCurrent ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
    }`;
    overlayBadge.appendChild(createIcon(isPlayingNow ? 'pause' : 'play', 17));
    thumbBtn.append(img, overlayBadge);
    thumbBtn.addEventListener('click', () => {
      if (isCurrent) togglePlayPause();
      else playTrackNow(track, contextList.length > 0 ? contextList : null);
    });

    // Title & Artist · Views / Duration
    const infoBtn = document.createElement('button');
    infoBtn.type = 'button';
    infoBtn.className = 'min-w-0 flex-1 text-left cursor-pointer';
    infoBtn.addEventListener('click', () => {
      if (isCurrent) openExpandedPlayer();
      else playTrackNow(track, contextList.length > 0 ? contextList : null);
    });

    const tTitle = document.createElement('p');
    tTitle.className = 'text-xs sm:text-sm font-bold text-white truncate';
    tTitle.textContent = track.title;

    const parts = [track.authorName];
    const viewsTxt = formatCompactViews(track.views);
    if (viewsTxt) parts.push(viewsTxt);
    else if (track.durationTimestamp) parts.push(track.durationTimestamp);

    const tMeta = document.createElement('p');
    tMeta.className = 'text-[11px] sm:text-xs font-medium text-[#b6aaa3] truncate tabular-nums mt-0.5';
    tMeta.textContent = subtitleOverride || parts.join(' · ');

    infoBtn.append(tTitle, tMeta);

    // Right Actions: Optional Extra Controls + Queue (+) + Vertical More (⋮)
    const acts = document.createElement('div');
    acts.className = 'flex items-center gap-1 shrink-0';

    if (extraControls) {
      acts.appendChild(extraControls);
    }

    const qBtn = document.createElement('button');
    qBtn.type = 'button';
    qBtn.className =
      'hidden sm:inline-flex w-8 h-8 rounded-full items-center justify-center text-white/65 hover:text-white hover:bg-white/10 cursor-pointer transition';
    qBtn.title = 'Tambahkan ke antrean';
    qBtn.setAttribute('aria-label', `Tambahkan ${track.title} ke antrean`);
    qBtn.appendChild(createIcon('plus', 16));
    qBtn.addEventListener('click', () => addToQueue(track));

    const moreBtn = document.createElement('button');
    moreBtn.type = 'button';
    moreBtn.className =
      'w-9 h-9 rounded-full inline-flex items-center justify-center text-white/75 hover:text-white hover:bg-white/10 cursor-pointer transition';
    moreBtn.setAttribute('aria-label', `Menu opsi untuk ${track.title}`);
    moreBtn.appendChild(createIcon('moreVertical', 17));
    moreBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      openTrackActionSheet(track, {
        contextList,
        onRemoveFromList: onRemove,
        onOpenLyrics: () => {
          if (getYtPlayerState().currentTrack?.videoId !== track.videoId) {
            playTrackNow(track, contextList.length > 0 ? contextList : null);
          }
          openLyricsView();
        },
      });
    });

    acts.append(qBtn, moreBtn);
    row.append(thumbBtn, infoBtn, acts);
    return row;
  };

  // -------------------------------------------------------------------------
  // API Fetchers (Home Mix + Topic Exploration + Search)
  // -------------------------------------------------------------------------

  const loadDiscoverMusic = async (customQuery = '', label = '') => {
    const recent = getRecentlyPlayed();
    const hist = getSearchHistory();
    let query = customQuery.trim();
    if (!query) {
      if (recent.length > 0) {
        query =
          recent[0].authorName !== 'Channel YouTube'
            ? recent[0].authorName
            : recent[0].title.split(/\s+/).slice(0, 3).join(' ');
        discoverSubtitle = `Terinspirasi dari "${recent[0].title}"`;
      } else if (hist.length > 0) {
        query = hist[0];
        discoverSubtitle = `Berdasarkan pencarian "${hist[0]}"`;
      } else {
        query = 'sweet but psycho pop hits';
        discoverSubtitle = 'Pilihan musik populer via YTPlay API';
      }
    } else {
      discoverSubtitle = label
        ? `Suasana "${label}" · hasil pencarian YTPlay API`
        : `Hasil untuk "${query}"`;
    }

    if (discoverAbort) discoverAbort.abort();
    discoverAbort = new AbortController();

    discoverLoading = true;
    discoverError = '';
    discoverErrorHint = '';
    discoverLoadedOnce = true;
    if (activeTab === 'home') renderMainContent();

    try {
      const list = await searchMusic(query, { signal: discoverAbort.signal });
      if (!wrap.isConnected) return;
      discoverTracks = list;
      discoverLoading = false;
      if (activeTab === 'home') renderMainContent();
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      if (!wrap.isConnected) return;
      discoverLoading = false;
      discoverError = err instanceof Error ? err.message : 'Gagal memuat Mix lagu.';
      discoverErrorHint =
        err && typeof err === 'object' && 'hint' in err && typeof err.hint === 'string'
          ? err.hint
          : 'Coba muat ulang atau pilih suasana lain.';
      if (activeTab === 'home') renderMainContent();
    }
  };

  const loadTopicExplore = async (preset) => {
    if (!preset) return;
    if (topicAbort) topicAbort.abort();
    topicAbort = new AbortController();

    activeTopicLabel = preset.label;
    topicLoading = true;
    topicError = '';
    topicLoadedOnce = true;
    if (activeTab === 'home') renderMainContent();

    try {
      const list = await searchMusic(preset.query, { signal: topicAbort.signal });
      if (!wrap.isConnected) return;
      topicTracks = list;
      topicLoading = false;
      if (activeTab === 'home') renderMainContent();
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      if (!wrap.isConnected) return;
      topicLoading = false;
      topicError = err instanceof Error ? err.message : 'Gagal memuat topik eksplorasi.';
      if (activeTab === 'home') renderMainContent();
    }
  };

  const executeSearch = async (rawKw, { switchToSearch = true, saveHistory = true } = {}) => {
    const clean = (rawKw || '').trim();
    if (!clean) {
      showToast('Masukkan kata kunci lagu atau artis terlebih dahulu', 'error');
      return;
    }

    if (searchAbort) searchAbort.abort();
    searchAbort = new AbortController();

    searchQuery = clean;
    if (switchToSearch) activeTab = 'search';
    hasSearched = true;
    searchLoading = true;
    searchError = '';
    searchErrorHint = '';
    if (saveHistory) recordSearchHistory(clean);

    renderNav();
    renderMainContent();

    try {
      const results = await searchMusic(clean, { signal: searchAbort.signal });
      if (!wrap.isConnected) return;
      searchResults = results;
      searchLoading = false;
      if (activeTab === 'search') renderMainContent();
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      if (!wrap.isConnected) return;
      searchLoading = false;
      searchError = err instanceof Error ? err.message : 'Gagal mencari musik.';
      searchErrorHint =
        err && typeof err === 'object' && 'hint' in err && typeof err.hint === 'string'
          ? err.hint
          : 'Periksa koneksi internet Anda lalu coba lagi.';
      if (activeTab === 'search') renderMainContent();
    }
  };

  // -------------------------------------------------------------------------
  // 1. BERANDA (Screenshot 1 Reference)
  // -------------------------------------------------------------------------

  const renderHomeTab = () => {
    const frag = document.createDocumentFragment();

    // Mood Chips Row
    const moodBar = document.createElement('div');
    moodBar.className = 'flex items-center gap-2 overflow-x-auto no-scrollbar pb-1';
    MOOD_PRESETS.forEach((m) => {
      const active = activeMoodLabel === m.label;
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = active
        ? 'px-4 py-2 rounded-xl bg-white text-[#120b08] text-xs font-extrabold whitespace-nowrap shrink-0 cursor-pointer transition'
        : 'px-4 py-2 rounded-xl bg-white/[0.08] hover:bg-white/[0.15] border border-white/[0.08] text-white text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition';
      chip.textContent = m.label;
      chip.addEventListener('click', () => {
        activeMoodLabel = m.label;
        loadDiscoverMusic(m.query, m.label);
      });
      moodBar.appendChild(chip);
    });
    frag.appendChild(moodBar);

    // "Mix lagu" Section + "Putar semua"
    const mixSection = document.createElement('div');
    mixSection.className = 'flex flex-col gap-3';

    const mixHead = document.createElement('div');
    mixHead.className = 'flex items-center justify-between gap-3 flex-wrap';
    const mixTitleWrap = document.createElement('div');
    const mixTitle = document.createElement('h2');
    mixTitle.className = 'text-xl sm:text-2xl font-extrabold tracking-tight text-white';
    mixTitle.textContent = 'Mix lagu';
    const mixSub = document.createElement('p');
    mixSub.className = 'text-xs text-[#b6aaa3] mt-0.5';
    mixSub.textContent = discoverSubtitle || 'Mengambil lagu langsung dari YTPlay API...';
    mixTitleWrap.append(mixTitle, mixSub);

    const mixActs = document.createElement('div');
    mixActs.className = 'flex items-center gap-2';

    const reloadMixBtn = document.createElement('button');
    reloadMixBtn.type = 'button';
    reloadMixBtn.className =
      'w-9 h-9 rounded-full bg-white/[0.08] hover:bg-white/[0.16] text-white inline-flex items-center justify-center cursor-pointer transition';
    reloadMixBtn.title = 'Muat ulang Mix lagu';
    reloadMixBtn.setAttribute('aria-label', 'Muat ulang Mix lagu');
    reloadMixBtn.appendChild(createIcon('refresh', 15));
    reloadMixBtn.addEventListener('click', () => {
      const preset = MOOD_PRESETS.find((x) => x.label === activeMoodLabel);
      loadDiscoverMusic(preset ? preset.query : '', preset ? preset.label : '');
    });
    mixActs.appendChild(reloadMixBtn);

    if (discoverTracks.length > 0) {
      const playAllBtn = document.createElement('button');
      playAllBtn.type = 'button';
      playAllBtn.className =
        'px-4 py-1.5 rounded-full border border-white/25 bg-white/[0.06] hover:bg-white hover:text-[#120b08] text-xs font-bold text-white cursor-pointer transition';
      playAllBtn.textContent = 'Putar semua';
      playAllBtn.addEventListener('click', () => playPlaylistTracks(discoverTracks, 0));
      mixActs.appendChild(playAllBtn);
    }

    mixHead.append(mixTitleWrap, mixActs);
    mixSection.appendChild(mixHead);

    if (discoverLoading) {
      mixSection.appendChild(createDarkSkeletonRows(6));
    } else if (discoverError) {
      mixSection.appendChild(
        createDarkErrorBox(discoverError, discoverErrorHint, () => loadDiscoverMusic())
      );
    } else if (discoverTracks.length === 0) {
      const emp = document.createElement('p');
      emp.className = 'py-6 text-center text-xs text-[#b6aaa3]';
      emp.textContent = 'Belum ada lagu ditemukan untuk topik ini.';
      mixSection.appendChild(emp);
    } else {
      const mixGrid = document.createElement('div');
      mixGrid.className = 'grid grid-cols-1 md:grid-cols-2 gap-2';
      discoverTracks.slice(0, 8).forEach((t) => {
        mixGrid.appendChild(createTrackRow(t, { contextList: discoverTracks }));
      });
      mixSection.appendChild(mixGrid);
    }
    frag.appendChild(mixSection);

    // "Pintasan cepat" Square Artwork Grid (Pinned -> Recently Played -> Discover)
    const pinned = getPinnedShortcuts();
    const recent = getRecentlyPlayed();
    const pinnedIds = new Set(pinned.map((t) => t.videoId));
    const shortcutPool = [];
    const seenIds = new Set();

    [...pinned, ...recent, ...discoverTracks].forEach((t) => {
      if (!t?.videoId || seenIds.has(t.videoId)) return;
      seenIds.add(t.videoId);
      shortcutPool.push(t);
    });

    if (shortcutPool.length > 0) {
      const scSection = document.createElement('div');
      scSection.className = 'flex flex-col gap-3';

      const scHead = document.createElement('div');
      scHead.className = 'flex items-center justify-between gap-2';
      const scTitle = document.createElement('h2');
      scTitle.className = 'text-xl font-extrabold tracking-tight text-white';
      scTitle.textContent = 'Pintasan cepat';
      const scHint = document.createElement('span');
      scHint.className = 'text-[11px] font-medium text-[#b6aaa3]';
      scHint.textContent =
        pinned.length > 0 ? `${pinned.length} disematkan` : 'Putar cepat dari riwayat & mix';
      scHead.append(scTitle, scHint);

      const scGrid = document.createElement('div');
      scGrid.className = 'grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-2.5';

      shortcutPool.slice(0, 6).forEach((track) => {
        const isPinned = pinnedIds.has(track.videoId);
        const card = document.createElement('div');
        card.className =
          'group relative aspect-square rounded-2xl overflow-hidden bg-black/50 border border-white/10 shadow-lg';

        const playTileBtn = document.createElement('button');
        playTileBtn.type = 'button';
        playTileBtn.className = 'w-full h-full block text-left cursor-pointer';
        playTileBtn.setAttribute('aria-label', `Putar cepat ${track.title}`);
        playTileBtn.addEventListener('click', () => playTrackNow(track, shortcutPool));

        const im = document.createElement('img');
        im.src = track.thumbnail;
        im.alt = track.title;
        im.referrerPolicy = 'no-referrer';
        im.loading = 'lazy';
        im.className =
          'w-full h-full object-cover group-hover:scale-105 transition-transform duration-300';
        im.addEventListener('error', () => {
          im.style.visibility = 'hidden';
        });

        const scrim = document.createElement('div');
        scrim.className =
          'absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-transparent pointer-events-none';

        const titleLbl = document.createElement('p');
        titleLbl.className =
          'absolute bottom-2 left-2.5 right-2.5 text-[11px] sm:text-xs font-extrabold text-white line-clamp-2 leading-tight pointer-events-none drop-shadow';
        titleLbl.textContent = track.title;

        playTileBtn.append(im, scrim, titleLbl);

        if (isPinned) {
          const pinBadge = document.createElement('span');
          pinBadge.className =
            'absolute top-2 right-2 w-6 h-6 rounded-full bg-black/60 text-white inline-flex items-center justify-center pointer-events-none';
          pinBadge.appendChild(createIcon('pin', 12));
          card.appendChild(pinBadge);
        }

        const optBtn = document.createElement('button');
        optBtn.type = 'button';
        optBtn.className =
          'absolute top-1.5 left-1.5 w-7 h-7 rounded-full bg-black/55 text-white opacity-0 group-hover:opacity-100 focus:opacity-100 inline-flex items-center justify-center cursor-pointer transition';
        optBtn.setAttribute('aria-label', `Opsi ${track.title}`);
        optBtn.appendChild(createIcon('moreVertical', 13));
        optBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          openTrackActionSheet(track, { contextList: shortcutPool });
        });

        card.append(playTileBtn, optBtn);
        scGrid.appendChild(card);
      });

      scSection.append(scHead, scGrid);
      frag.appendChild(scSection);
    }

    // Topic Exploration Section (Populer, Musik Populer, Temukan, Musik Kurang Populer)
    const expSection = document.createElement('div');
    expSection.className =
      'rounded-2xl bg-white/[0.04] border border-white/10 p-4 flex flex-col gap-3';

    const expHead = document.createElement('div');
    expHead.className = 'flex items-center justify-between gap-2 flex-wrap';
    const expTitleCol = document.createElement('div');
    const expTitle = document.createElement('h3');
    expTitle.className = 'text-base sm:text-lg font-extrabold text-white';
    expTitle.textContent = 'Jelajahi Berdasarkan Topik';
    const expCap = document.createElement('p');
    expCap.className = 'text-[11px] text-[#b6aaa3]';
    expCap.textContent =
      'Mengambil daftar lagu dari pencarian kata kunci YTPlay API (bukan tangga lagu resmi).';
    expTitleCol.append(expTitle, expCap);

    if (topicTracks.length > 0) {
      const pTopBtn = document.createElement('button');
      pTopBtn.type = 'button';
      pTopBtn.className =
        'px-3.5 py-1.5 rounded-full bg-white/10 hover:bg-white hover:text-[#120b08] text-xs font-bold text-white cursor-pointer transition';
      pTopBtn.textContent = 'Putar semua';
      pTopBtn.addEventListener('click', () => playPlaylistTracks(topicTracks, 0));
      expHead.append(expTitleCol, pTopBtn);
    } else {
      expHead.appendChild(expTitleCol);
    }

    const topicChips = document.createElement('div');
    topicChips.className = 'flex items-center gap-2 overflow-x-auto no-scrollbar py-0.5';
    TOPIC_EXPLORE_PRESETS.forEach((preset) => {
      const act = activeTopicLabel === preset.label;
      const b = document.createElement('button');
      b.type = 'button';
      b.className = act
        ? 'px-3.5 py-1.5 rounded-xl bg-white text-[#120b08] text-xs font-extrabold whitespace-nowrap shrink-0 cursor-pointer transition'
        : 'px-3.5 py-1.5 rounded-xl bg-white/[0.08] hover:bg-white/[0.16] text-white/85 text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition';
      b.textContent = preset.label;
      b.addEventListener('click', () => loadTopicExplore(preset));
      topicChips.appendChild(b);
    });

    expSection.append(expHead, topicChips);

    if (topicLoading) {
      expSection.appendChild(createDarkSkeletonRows(4));
    } else if (topicError) {
      const preset =
        TOPIC_EXPLORE_PRESETS.find((x) => x.label === activeTopicLabel) ||
        TOPIC_EXPLORE_PRESETS[0];
      expSection.appendChild(
        createDarkErrorBox(topicError, 'Coba muat ulang topik ini.', () => loadTopicExplore(preset))
      );
    } else if (topicTracks.length > 0) {
      const tGrid = document.createElement('div');
      tGrid.className = 'grid grid-cols-1 md:grid-cols-2 gap-2';
      topicTracks.slice(0, 6).forEach((t) => {
        tGrid.appendChild(createTrackRow(t, { contextList: topicTracks }));
      });
      expSection.appendChild(tGrid);
    }
    frag.appendChild(expSection);

    // Quick Access Playlists
    const playlists = getPlaylists();
    const plBox = document.createElement('div');
    plBox.className = 'rounded-2xl bg-white/[0.04] border border-white/10 p-4 flex flex-col gap-3';
    const plHead = document.createElement('div');
    plHead.className = 'flex items-center justify-between gap-2';
    const plT = document.createElement('h3');
    plT.className = 'text-base font-extrabold text-white';
    plT.textContent = 'Playlist Anda';
    const plGo = document.createElement('button');
    plGo.type = 'button';
    plGo.className =
      'px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/20 text-xs font-bold text-white cursor-pointer transition';
    plGo.textContent = playlists.length > 0 ? 'Kelola semua' : '+ Buat playlist';
    plGo.addEventListener('click', () => {
      activeTab = 'playlists';
      renderNav();
      renderMainContent();
    });
    plHead.append(plT, plGo);
    plBox.appendChild(plHead);

    if (playlists.length === 0) {
      const pEmp = document.createElement('p');
      pEmp.className = 'text-xs text-[#b6aaa3]';
      pEmp.textContent = 'Simpan lagu favorit ke playlist kustom untuk diputar kapan saja.';
      plBox.appendChild(pEmp);
    } else {
      const plGrid = document.createElement('div');
      plGrid.className = 'grid grid-cols-1 sm:grid-cols-3 gap-2.5';
      playlists.slice(0, 3).forEach((pl) => {
        const card = document.createElement('button');
        card.type = 'button';
        card.className =
          'p-3 rounded-2xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 flex items-center justify-between gap-2.5 text-left cursor-pointer transition';
        const left = document.createElement('div');
        left.className = 'flex items-center gap-2.5 min-w-0';
        const cov = document.createElement('div');
        cov.className =
          'w-10 h-10 rounded-xl bg-black/40 overflow-hidden flex items-center justify-center shrink-0';
        if (pl.tracks[0]?.thumbnail) {
          const im = document.createElement('img');
          im.src = pl.tracks[0].thumbnail;
          im.alt = pl.name;
          im.referrerPolicy = 'no-referrer';
          im.className = 'w-full h-full object-cover';
          cov.appendChild(im);
        } else {
          cov.appendChild(createIcon('listMusic', 16, 'text-white/60'));
        }
        const meta = document.createElement('div');
        meta.className = 'min-w-0';
        const nm = document.createElement('p');
        nm.className = 'text-xs font-extrabold text-white truncate';
        nm.textContent = pl.name;
        const cnt = document.createElement('p');
        cnt.className = 'text-[11px] text-[#b6aaa3] tabular-nums';
        cnt.textContent = `${pl.tracks.length} lagu`;
        meta.append(nm, cnt);
        left.append(cov, meta);
        card.append(left, createIcon('chevronRight', 15, 'text-white/60 shrink-0'));
        card.addEventListener('click', () => {
          activeTab = 'playlists';
          selectedPlaylistId = pl.id;
          renderNav();
          renderMainContent();
        });
        plGrid.appendChild(card);
      });
      plBox.appendChild(plGrid);
    }
    frag.appendChild(plBox);

    if (!discoverLoadedOnce && !discoverLoading) loadDiscoverMusic();
    if (!topicLoadedOnce && !topicLoading) loadTopicExplore(TOPIC_EXPLORE_PRESETS[0]);

    return frag;
  };

  // -------------------------------------------------------------------------
  // 2. TELUSURI (Screenshot 5 Reference)
  // -------------------------------------------------------------------------

  const renderSearchTab = () => {
    const frag = document.createDocumentFragment();

    // Pill Search Input Bar
    const searchForm = document.createElement('form');
    searchForm.className = 'flex items-center gap-2';
    searchForm.noValidate = true;

    const pillWrap = document.createElement('div');
    pillWrap.className =
      'flex-1 flex items-center gap-2.5 px-4 min-h-[48px] rounded-full bg-white/[0.09] border border-white/15 focus-within:border-white/40 transition';
    pillWrap.appendChild(createIcon('search', 18, 'text-white/70 shrink-0'));

    const inp = document.createElement('input');
    inp.id = 'ytplay-search-input';
    inp.type = 'search';
    inp.value = searchQuery;
    inp.placeholder = 'Ketik untuk menelusuri lagu, artis, atau musik...';
    inp.autocomplete = 'off';
    inp.className =
      'flex-1 min-w-0 bg-transparent text-sm font-semibold text-white placeholder:text-white/45 focus:outline-none';
    pillWrap.appendChild(inp);

    const clearInpBtn = document.createElement('button');
    clearInpBtn.type = 'button';
    clearInpBtn.className = `${
      searchQuery ? '' : 'hidden'
    } w-7 h-7 rounded-full hover:bg-white/15 text-white/70 inline-flex items-center justify-center cursor-pointer`;
    clearInpBtn.setAttribute('aria-label', 'Bersihkan pencarian');
    clearInpBtn.appendChild(createIcon('x', 15));
    clearInpBtn.addEventListener('click', () => {
      if (debounceTimer) clearTimeout(debounceTimer);
      if (searchAbort) searchAbort.abort();
      searchQuery = '';
      hasSearched = false;
      searchResults = [];
      searchError = '';
      renderMainContent();
      setTimeout(() => document.getElementById('ytplay-search-input')?.focus(), 20);
    });
    pillWrap.appendChild(clearInpBtn);

    const submitBtn = document.createElement('button');
    submitBtn.type = 'submit';
    submitBtn.className =
      'min-h-[48px] px-5 rounded-full bg-white text-[#120b08] text-xs sm:text-sm font-extrabold hover:bg-white/90 cursor-pointer transition shrink-0';
    submitBtn.textContent = 'Cari';

    searchForm.append(pillWrap, submitBtn);
    searchForm.addEventListener('submit', (e) => {
      e.preventDefault();
      if (debounceTimer) clearTimeout(debounceTimer);
      executeSearch(inp.value);
    });

    inp.addEventListener('input', () => {
      clearInpBtn.classList.toggle('hidden', !inp.value.trim());
      if (debounceTimer) clearTimeout(debounceTimer);
      const val = inp.value.trim();
      if (val.length < 3) return;
      debounceTimer = setTimeout(() => {
        if (val !== searchQuery) {
          executeSearch(val, { switchToSearch: true, saveHistory: false });
        }
      }, 550);
    });

    frag.appendChild(searchForm);

    if (searchLoading) {
      frag.appendChild(createDarkSkeletonRows(6));
      return frag;
    }

    if (searchError) {
      frag.appendChild(
        createDarkErrorBox(searchError, searchErrorHint, () => executeSearch(searchQuery))
      );
      return frag;
    }

    if (hasSearched) {
      if (searchResults.length === 0) {
        const empty = document.createElement('div');
        empty.className =
          'rounded-2xl bg-white/[0.04] border border-white/10 p-8 text-center flex flex-col items-center gap-2';
        empty.appendChild(createIcon('search', 28, 'text-white/40'));
        const p = document.createElement('p');
        p.className = 'text-sm font-extrabold text-white';
        p.textContent = `Tidak ada hasil untuk "${searchQuery}"`;
        const s = document.createElement('p');
        s.className = 'text-xs text-[#b6aaa3]';
        s.textContent = 'Coba kata kunci judul lagu atau nama musisi yang lain.';
        empty.append(p, s);
        frag.appendChild(empty);
        return frag;
      }

      const resBox = document.createElement('div');
      resBox.className = 'flex flex-col gap-3';

      const resHead = document.createElement('div');
      resHead.className = 'flex items-center justify-between gap-2 flex-wrap';
      const rTitle = document.createElement('h2');
      rTitle.className = 'text-base sm:text-lg font-extrabold text-white';
      rTitle.textContent = `Hasil untuk "${searchQuery}" (${searchResults.length})`;

      const rActs = document.createElement('div');
      rActs.className = 'flex items-center gap-2';
      const playAll = document.createElement('button');
      playAll.type = 'button';
      playAll.className =
        'px-4 py-1.5 rounded-full bg-white text-[#120b08] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer hover:bg-white/90 transition';
      playAll.appendChild(createIcon('play', 13));
      const paTxt = document.createElement('span');
      paTxt.textContent = 'Putar semua';
      playAll.appendChild(paTxt);
      playAll.addEventListener('click', () => playPlaylistTracks(searchResults, 0));

      const shufAll = document.createElement('button');
      shufAll.type = 'button';
      shufAll.className =
        'px-3.5 py-1.5 rounded-full bg-white/10 hover:bg-white/20 text-xs font-bold text-white inline-flex items-center gap-1.5 cursor-pointer transition';
      shufAll.appendChild(createIcon('shuffle', 13));
      const saTxt = document.createElement('span');
      saTxt.textContent = 'Acak';
      shufAll.appendChild(saTxt);
      shufAll.addEventListener('click', () => {
        const copy = [...searchResults];
        for (let i = copy.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [copy[i], copy[j]] = [copy[j], copy[i]];
        }
        playPlaylistTracks(copy, 0);
      });

      rActs.append(playAll, shufAll);
      resHead.append(rTitle, rActs);

      const list = document.createElement('div');
      list.className = 'grid grid-cols-1 md:grid-cols-2 gap-2';
      searchResults.forEach((t) => {
        list.appendChild(createTrackRow(t, { contextList: searchResults }));
      });

      resBox.append(resHead, list);
      frag.appendChild(resBox);
      return frag;
    }

    // Idle Search View (Screenshot 5): Penelusuran terbaru + Riwayat + Kartu Topik
    const recent = getRecentlyPlayed();
    const hist = getSearchHistory();

    if (recent.length > 0 || hist.length > 0) {
      const recSec = document.createElement('div');
      recSec.className = 'flex flex-col gap-3';

      const recHead = document.createElement('div');
      recHead.className = 'flex items-center justify-between gap-2';
      const recTitle = document.createElement('h2');
      recTitle.className = 'text-sm font-bold text-[#b6aaa3]';
      recTitle.textContent = 'Penelusuran terbaru';
      recHead.appendChild(recTitle);
      if (hist.length > 0) {
        const clrH = document.createElement('button');
        clrH.type = 'button';
        clrH.className = 'text-xs font-semibold text-white/60 hover:text-white cursor-pointer';
        clrH.textContent = 'Hapus riwayat';
        clrH.addEventListener('click', () => {
          clearSearchHistory();
          showToast('Riwayat pencarian dihapus');
        });
        recHead.appendChild(clrH);
      }
      recSec.appendChild(recHead);

      if (recent.length > 0) {
        const strip = document.createElement('div');
        strip.className = 'flex items-start gap-3 overflow-x-auto no-scrollbar pb-1';
        recent.slice(0, 8).forEach((track) => {
          const card = document.createElement('button');
          card.type = 'button';
          card.className = 'w-24 shrink-0 text-left group cursor-pointer';
          card.addEventListener('click', () => playTrackNow(track, recent));
          const cov = document.createElement('div');
          cov.className = 'w-24 h-24 rounded-2xl overflow-hidden bg-black/40 border border-white/10';
          const im = document.createElement('img');
          im.src = track.thumbnail;
          im.alt = track.title;
          im.referrerPolicy = 'no-referrer';
          im.className =
            'w-full h-full object-cover group-hover:scale-105 transition-transform duration-300';
          cov.appendChild(im);
          const lbl = document.createElement('p');
          lbl.className = 'text-xs font-semibold text-white truncate mt-1.5';
          lbl.textContent = track.title;
          card.append(cov, lbl);
          strip.appendChild(card);
        });
        recSec.appendChild(strip);
      }

      if (hist.length > 0) {
        const hList = document.createElement('div');
        hList.className = 'flex flex-col gap-0.5';
        hist.forEach((q) => {
          const hRow = document.createElement('div');
          hRow.className =
            'flex items-center justify-between gap-2 px-2 py-1.5 rounded-xl hover:bg-white/[0.06] transition';
          const runBtn = document.createElement('button');
          runBtn.type = 'button';
          runBtn.className =
            'flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer py-1';
          runBtn.appendChild(createIcon('clock', 16, 'text-white/55 shrink-0'));
          const qTxt = document.createElement('span');
          qTxt.className = 'text-sm font-medium text-white truncate';
          qTxt.textContent = q;
          runBtn.appendChild(qTxt);
          runBtn.addEventListener('click', () => executeSearch(q));

          const rowCtrls = document.createElement('div');
          rowCtrls.className = 'flex items-center gap-1 shrink-0';

          const fillBtn = document.createElement('button');
          fillBtn.type = 'button';
          fillBtn.className =
            'w-8 h-8 rounded-full hover:bg-white/10 text-white/60 hover:text-white inline-flex items-center justify-center cursor-pointer';
          fillBtn.title = 'Isi ke kolom pencarian';
          fillBtn.setAttribute('aria-label', `Isi ${q} ke kolom pencarian`);
          fillBtn.appendChild(createIcon('arrowLeft', 15, 'rotate-45'));
          fillBtn.addEventListener('click', () => {
            searchQuery = q;
            renderMainContent();
            document.getElementById('ytplay-search-input')?.focus();
          });

          const rmBtn = document.createElement('button');
          rmBtn.type = 'button';
          rmBtn.className =
            'w-8 h-8 rounded-full hover:bg-white/10 text-white/45 hover:text-white inline-flex items-center justify-center cursor-pointer';
          rmBtn.setAttribute('aria-label', `Hapus riwayat ${q}`);
          rmBtn.appendChild(createIcon('x', 14));
          rmBtn.addEventListener('click', () => removeSearchHistoryItem(q));

          rowCtrls.append(fillBtn, rmBtn);
          hRow.append(runBtn, rowCtrls);
          hList.appendChild(hRow);
        });
        recSec.appendChild(hList);
      }

      frag.appendChild(recSec);
    }

    // Topic Shortcut Cards (Screenshot 5 bottom 3 cards)
    const topicCardsGrid = document.createElement('div');
    topicCardsGrid.className = 'grid grid-cols-1 sm:grid-cols-3 gap-2.5';
    [
      { icon: 'sparkles', label: 'Rilis baru', query: 'new music release hits 2025' },
      { icon: 'activity', label: 'Pencarian populer', query: 'top music hits acoustic pop' },
      { icon: 'music', label: 'Jenis musik & suasana', query: 'chill indie lofi mix' },
    ].forEach((item) => {
      const card = document.createElement('button');
      card.type = 'button';
      card.className =
        'p-4 rounded-2xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 flex flex-col items-start gap-2.5 text-left cursor-pointer transition';
      card.appendChild(createIcon(item.icon, 20, 'text-white/85'));
      const lbl = document.createElement('span');
      lbl.className = 'text-sm font-extrabold text-white';
      lbl.textContent = item.label;
      card.appendChild(lbl);
      card.addEventListener('click', () => executeSearch(item.query));
      topicCardsGrid.appendChild(card);
    });
    frag.appendChild(topicCardsGrid);

    return frag;
  };

  // -------------------------------------------------------------------------
  // 3. KOLEKSI (Screenshot 6 Reference: Liked, Playlists, Recent, Queue)
  // -------------------------------------------------------------------------

  const renderLibraryTab = () => {
    const frag = document.createDocumentFragment();

    const liked = getLikedSongs();
    const playlists = getPlaylists();
    const recent = getRecentlyPlayed();
    const ps = getYtPlayerState();

    // Filter Chips Row + "+ Baru" CTA
    const topBar = document.createElement('div');
    topBar.className = 'flex items-center justify-between gap-3 flex-wrap';

    const chips = document.createElement('div');
    chips.className = 'flex items-center gap-2 overflow-x-auto no-scrollbar py-0.5';
    [
      { id: 'all', label: 'Semua' },
      { id: 'playlists', label: `Playlist (${playlists.length})` },
      { id: 'liked', label: `Disukai (${liked.length})` },
      { id: 'recent', label: `Baru Diputar (${recent.length})` },
      { id: 'queue', label: `Antrean (${ps.queue.length})` },
    ].forEach((c) => {
      const act = libraryFilter === c.id;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = act
        ? 'px-3.5 py-1.5 rounded-xl bg-white text-[#120b08] text-xs font-extrabold whitespace-nowrap shrink-0 cursor-pointer transition'
        : 'px-3.5 py-1.5 rounded-xl bg-white/[0.08] hover:bg-white/[0.15] text-white text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition';
      btn.textContent = c.label;
      btn.addEventListener('click', () => {
        libraryFilter = c.id;
        renderMainContent();
      });
      chips.appendChild(btn);
    });

    const newPlBtn = document.createElement('button');
    newPlBtn.type = 'button';
    newPlBtn.className =
      'px-4 py-2 rounded-full bg-white text-[#120b08] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer hover:bg-white/90 transition shrink-0';
    newPlBtn.appendChild(createIcon('plus', 14));
    const npLbl = document.createElement('span');
    npLbl.textContent = 'Baru';
    newPlBtn.appendChild(npLbl);
    newPlBtn.addEventListener('click', () => {
      activeTab = 'playlists';
      selectedPlaylistId = null;
      renderNav();
      renderMainContent();
    });

    topBar.append(chips, newPlBtn);
    frag.appendChild(topBar);

    // 1. Musik yang Disukai (Featured Automatic Playlist Row — Screenshot 6)
    if (libraryFilter === 'all' || libraryFilter === 'liked') {
      const likedCard = document.createElement('div');
      likedCard.className =
        'rounded-2xl bg-white/[0.05] border border-white/10 p-3.5 sm:p-4 flex flex-col gap-3';

      const likedRow = document.createElement('div');
      likedRow.className = 'flex items-center justify-between gap-3 flex-wrap';

      const likedInfo = document.createElement('div');
      likedInfo.className = 'flex items-center gap-3 min-w-0';
      const gradSq = document.createElement('div');
      gradSq.className =
        'w-12 h-12 rounded-xl bg-gradient-to-br from-fuchsia-500 via-purple-500 to-indigo-500 text-white flex items-center justify-center shrink-0 shadow';
      const hIc = createIcon('heart', 20);
      hIc.setAttribute('fill', 'currentColor');
      gradSq.appendChild(hIc);
      const lTxt = document.createElement('div');
      lTxt.className = 'min-w-0';
      const lTitle = document.createElement('p');
      lTitle.className = 'text-sm sm:text-base font-extrabold text-white';
      lTitle.textContent = 'Musik yang Disukai';
      const lSub = document.createElement('p');
      lSub.className = 'text-xs text-[#b6aaa3] flex items-center gap-1';
      lSub.appendChild(createIcon('pin', 11));
      const lsSpan = document.createElement('span');
      lsSpan.textContent = `Playlist otomatis · ${liked.length} lagu`;
      lSub.appendChild(lsSpan);
      lTxt.append(lTitle, lSub);
      likedInfo.append(gradSq, lTxt);

      const likedActs = document.createElement('div');
      likedActs.className = 'flex items-center gap-2';
      if (liked.length > 0) {
        const playLikedBtn = document.createElement('button');
        playLikedBtn.type = 'button';
        playLikedBtn.className =
          'px-3.5 py-1.5 rounded-full bg-white text-[#120b08] text-xs font-extrabold inline-flex items-center gap-1 cursor-pointer';
        playLikedBtn.appendChild(createIcon('play', 13));
        const pSpan = document.createElement('span');
        pSpan.textContent = 'Putar semua';
        playLikedBtn.appendChild(pSpan);
        playLikedBtn.addEventListener('click', () => playPlaylistTracks(liked, 0));

        const shufLikedBtn = document.createElement('button');
        shufLikedBtn.type = 'button';
        shufLikedBtn.className =
          'px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/20 text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer';
        shufLikedBtn.appendChild(createIcon('shuffle', 13));
        const sSpan = document.createElement('span');
        sSpan.textContent = 'Acak';
        shufLikedBtn.appendChild(sSpan);
        shufLikedBtn.addEventListener('click', () => {
          const copy = [...liked];
          for (let i = copy.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [copy[i], copy[j]] = [copy[j], copy[i]];
          }
          playPlaylistTracks(copy, 0);
        });
        likedActs.append(playLikedBtn, shufLikedBtn);
      }

      likedRow.append(likedInfo, likedActs);
      likedCard.appendChild(likedRow);

      if (liked.length === 0) {
        if (libraryFilter === 'liked') {
          const emp = document.createElement('p');
          emp.className = 'py-4 text-center text-xs text-[#b6aaa3]';
          emp.textContent =
            'Belum ada lagu yang disukai. Tekan ikon hati pada pemutar untuk menyimpannya di sini.';
          likedCard.appendChild(emp);
        }
      } else {
        const list = document.createElement('div');
        list.className = 'grid grid-cols-1 md:grid-cols-2 gap-2';
        const visibleLiked = libraryFilter === 'all' ? liked.slice(0, 4) : liked;
        visibleLiked.forEach((t) => {
          list.appendChild(createTrackRow(t, { contextList: liked }));
        });
        likedCard.appendChild(list);
      }

      frag.appendChild(likedCard);
    }

    // 2. Playlists Overview in Koleksi
    if (libraryFilter === 'all' || libraryFilter === 'playlists') {
      const plSec = document.createElement('div');
      plSec.className = 'flex flex-col gap-2.5';
      const plH = document.createElement('h3');
      plH.className = 'text-base font-extrabold text-white';
      plH.textContent = 'Playlist Tersimpan';
      plSec.appendChild(plH);

      if (playlists.length === 0) {
        const emp = document.createElement('p');
        emp.className = 'text-xs text-[#b6aaa3]';
        emp.textContent = 'Belum ada playlist kustom. Tekan "+ Baru" untuk membuat playlist.';
        plSec.appendChild(emp);
      } else {
        const grid = document.createElement('div');
        grid.className = 'grid grid-cols-1 sm:grid-cols-2 gap-2.5';
        playlists.forEach((pl) => {
          const row = document.createElement('div');
          row.className =
            'p-2.5 rounded-2xl bg-white/[0.04] hover:bg-white/[0.09] border border-white/10 flex items-center justify-between gap-3 transition';
          const openBtn = document.createElement('button');
          openBtn.type = 'button';
          openBtn.className = 'flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer';
          openBtn.addEventListener('click', () => {
            activeTab = 'playlists';
            selectedPlaylistId = pl.id;
            renderNav();
            renderMainContent();
          });

          const cov = document.createElement('div');
          cov.className =
            'w-12 h-12 rounded-xl bg-black/40 overflow-hidden grid grid-cols-2 grid-rows-2 shrink-0 border border-white/10';
          if (pl.tracks.length >= 4) {
            pl.tracks.slice(0, 4).forEach((t) => {
              const im = document.createElement('img');
              im.src = t.thumbnail;
              im.alt = '';
              im.referrerPolicy = 'no-referrer';
              im.className = 'w-full h-full object-cover';
              cov.appendChild(im);
            });
          } else if (pl.tracks[0]?.thumbnail) {
            cov.className =
              'w-12 h-12 rounded-xl bg-black/40 overflow-hidden shrink-0 border border-white/10';
            const im = document.createElement('img');
            im.src = pl.tracks[0].thumbnail;
            im.alt = pl.name;
            im.referrerPolicy = 'no-referrer';
            im.className = 'w-full h-full object-cover';
            cov.appendChild(im);
          } else {
            cov.className =
              'w-12 h-12 rounded-xl bg-white/[0.08] flex items-center justify-center shrink-0';
            cov.appendChild(createIcon('listMusic', 18, 'text-white/60'));
          }

          const meta = document.createElement('div');
          meta.className = 'min-w-0';
          const nm = document.createElement('p');
          nm.className = 'text-sm font-extrabold text-white truncate';
          nm.textContent = pl.name;
          const sub = document.createElement('p');
          sub.className = 'text-xs text-[#b6aaa3] tabular-nums';
          sub.textContent = `Playlist · ${pl.tracks.length} lagu`;
          meta.append(nm, sub);
          openBtn.append(cov, meta);

          const pBtn = document.createElement('button');
          pBtn.type = 'button';
          pBtn.className =
            'w-9 h-9 rounded-full bg-white/10 hover:bg-white hover:text-[#120b08] text-white inline-flex items-center justify-center cursor-pointer transition shrink-0';
          pBtn.setAttribute('aria-label', `Putar playlist ${pl.name}`);
          pBtn.appendChild(createIcon('play', 14));
          pBtn.addEventListener('click', () => playPlaylistTracks(pl.tracks, 0));

          row.append(openBtn, pBtn);
          grid.appendChild(row);
        });
        plSec.appendChild(grid);
      }
      frag.appendChild(plSec);
    }

    // 3. Baru Diputar
    if (libraryFilter === 'all' || libraryFilter === 'recent') {
      const recSec = document.createElement('div');
      recSec.className = 'flex flex-col gap-2.5';
      const recHead = document.createElement('div');
      recHead.className = 'flex items-center justify-between gap-2';
      const rH = document.createElement('h3');
      rH.className = 'text-base font-extrabold text-white';
      rH.textContent = 'Baru Saja Diputar';
      recHead.appendChild(rH);
      if (recent.length > 0) {
        const rPlay = document.createElement('button');
        rPlay.type = 'button';
        rPlay.className =
          'px-3.5 py-1.5 rounded-full bg-white/10 hover:bg-white/20 text-xs font-bold text-white cursor-pointer';
        rPlay.textContent = 'Putar semua';
        rPlay.addEventListener('click', () => playPlaylistTracks(recent, 0));
        recHead.appendChild(rPlay);
      }
      recSec.appendChild(recHead);

      if (recent.length === 0) {
        const emp = document.createElement('p');
        emp.className = 'text-xs text-[#b6aaa3]';
        emp.textContent = 'Riwayat lagu yang Anda putar akan muncul otomatis di sini.';
        recSec.appendChild(emp);
      } else {
        const list = document.createElement('div');
        list.className = 'grid grid-cols-1 md:grid-cols-2 gap-2';
        const slice = libraryFilter === 'all' ? recent.slice(0, 4) : recent;
        slice.forEach((t) => {
          const ago = formatRelativePlayedAt(t.playedAt);
          list.appendChild(
            createTrackRow(t, {
              contextList: recent,
              subtitleOverride: ago ? `${t.authorName} · ${ago}` : '',
            })
          );
        });
        recSec.appendChild(list);
      }
      frag.appendChild(recSec);
    }

    // 4. Antrean Putar Aktif
    if (libraryFilter === 'all' || libraryFilter === 'queue') {
      const qSec = document.createElement('div');
      qSec.className = 'rounded-2xl bg-white/[0.04] border border-white/10 p-4 flex flex-col gap-3';
      const qHead = document.createElement('div');
      qHead.className = 'flex items-center justify-between gap-2 flex-wrap';
      const qH = document.createElement('h3');
      qH.className = 'text-base font-extrabold text-white';
      qH.textContent = `Antrean Putar (${ps.queue.length})`;

      const qActs = document.createElement('div');
      qActs.className = 'flex items-center gap-2';
      if (ps.queue.length > 1) {
        const shufQ = document.createElement('button');
        shufQ.type = 'button';
        shufQ.className =
          'px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/20 text-xs font-bold text-white cursor-pointer';
        shufQ.textContent = 'Acak antrean';
        shufQ.addEventListener('click', shuffleCurrentQueue);
        qActs.appendChild(shufQ);
      }
      if (ps.queue.length > 0) {
        const clrQ = document.createElement('button');
        clrQ.type = 'button';
        clrQ.className =
          'px-3 py-1.5 rounded-full bg-rose-500/15 hover:bg-rose-500/25 text-xs font-bold text-rose-300 cursor-pointer';
        clrQ.textContent = 'Kosongkan';
        clrQ.addEventListener('click', clearQueue);
        qActs.appendChild(clrQ);
      }
      qHead.append(qH, qActs);
      qSec.appendChild(qHead);

      if (ps.queue.length === 0) {
        const emp = document.createElement('p');
        emp.className = 'text-xs text-[#b6aaa3]';
        emp.textContent = 'Antrean sedang kosong.';
        qSec.appendChild(emp);
      } else {
        const qList = document.createElement('div');
        qList.className = 'flex flex-col gap-1.5';
        ps.queue.forEach((item, idx) => {
          const active = idx === ps.currentIndex;
          const row = document.createElement('div');
          row.className = `p-2 rounded-2xl flex items-center gap-2.5 ${
            active ? 'bg-white/[0.14]' : 'bg-white/[0.03] hover:bg-white/[0.08]'
          }`;
          const playB = document.createElement('button');
          playB.type = 'button';
          playB.className = 'flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer';
          playB.addEventListener('click', () => playQueueAt(idx));
          const im = document.createElement('img');
          im.src = item.thumbnail;
          im.alt = item.title;
          im.referrerPolicy = 'no-referrer';
          im.className = 'w-11 h-11 rounded-xl object-cover shrink-0 bg-black/40';
          const meta = document.createElement('div');
          meta.className = 'min-w-0';
          const tt = document.createElement('p');
          tt.className = 'text-xs sm:text-sm font-bold text-white truncate';
          tt.textContent = item.title;
          const ta = document.createElement('p');
          ta.className = 'text-[11px] text-[#b6aaa3] truncate';
          ta.textContent = active ? `${item.authorName} · Sedang diputar` : item.authorName;
          meta.append(tt, ta);
          playB.append(im, meta);

          const ctrls = document.createElement('div');
          ctrls.className = 'flex items-center gap-1 shrink-0';
          if (idx > 0) {
            const up = document.createElement('button');
            up.type = 'button';
            up.className =
              'w-7 h-7 rounded-full hover:bg-white/10 text-white/70 inline-flex items-center justify-center cursor-pointer';
            up.setAttribute('aria-label', 'Geser naik');
            up.appendChild(createIcon('chevronUp', 14));
            up.addEventListener('click', () => moveQueueItem(idx, idx - 1));
            ctrls.appendChild(up);
          }
          if (idx < ps.queue.length - 1) {
            const dn = document.createElement('button');
            dn.type = 'button';
            dn.className =
              'w-7 h-7 rounded-full hover:bg-white/10 text-white/70 inline-flex items-center justify-center cursor-pointer';
            dn.setAttribute('aria-label', 'Geser turun');
            dn.appendChild(createIcon('chevronDown', 14));
            dn.addEventListener('click', () => moveQueueItem(idx, idx + 1));
            ctrls.appendChild(dn);
          }
          const rm = document.createElement('button');
          rm.type = 'button';
          rm.className =
            'w-7 h-7 rounded-full hover:bg-rose-500/20 text-white/55 hover:text-rose-300 inline-flex items-center justify-center cursor-pointer';
          rm.setAttribute('aria-label', 'Hapus dari antrean');
          rm.appendChild(createIcon('x', 14));
          rm.addEventListener('click', () => removeFromQueue(idx));
          ctrls.appendChild(rm);

          row.append(playB, ctrls);
          qList.appendChild(row);
        });
        qSec.appendChild(qList);
      }
      frag.appendChild(qSec);
    }

    return frag;
  };

  // -------------------------------------------------------------------------
  // 4. PLAYLISTS (CRUD + Reorder + Shuffle + Add Songs)
  // -------------------------------------------------------------------------

  const renderPlaylistsTab = () => {
    const frag = document.createDocumentFragment();
    const playlists = getPlaylists();

    const selectedPl = selectedPlaylistId ? getPlaylistById(selectedPlaylistId) : null;
    if (selectedPl) {
      const card = document.createElement('div');
      card.className = 'flex flex-col gap-4';

      const topRow = document.createElement('div');
      topRow.className = 'flex items-center justify-between gap-2 flex-wrap';

      const backPlBtn = document.createElement('button');
      backPlBtn.type = 'button';
      backPlBtn.className =
        'px-3.5 py-2 rounded-full bg-white/10 hover:bg-white/20 text-xs font-bold text-white inline-flex items-center gap-1.5 cursor-pointer transition';
      backPlBtn.appendChild(createIcon('arrowLeft', 15));
      const bTxt = document.createElement('span');
      bTxt.textContent = 'Semua Playlist';
      backPlBtn.appendChild(bTxt);
      backPlBtn.addEventListener('click', () => {
        if (plAddAbort) plAddAbort.abort();
        selectedPlaylistId = null;
        confirmDeletePlaylistId = null;
        plAddQuery = '';
        plAddResults = [];
        plAddError = '';
        plAddLoading = false;
        renderMainContent();
      });

      const plActions = document.createElement('div');
      plActions.className = 'flex items-center gap-2 flex-wrap';

      if (selectedPl.tracks.length > 0) {
        const playPlBtn = document.createElement('button');
        playPlBtn.type = 'button';
        playPlBtn.className =
          'px-4 py-2 rounded-full bg-white text-[#120b08] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer hover:bg-white/90 transition';
        playPlBtn.appendChild(createIcon('play', 14));
        const ppTxt = document.createElement('span');
        ppTxt.textContent = 'Putar';
        playPlBtn.appendChild(ppTxt);
        playPlBtn.addEventListener('click', () => playPlaylistTracks(selectedPl.tracks, 0));

        const shufPlBtn = document.createElement('button');
        shufPlBtn.type = 'button';
        shufPlBtn.className =
          'px-4 py-2 rounded-full bg-white/10 hover:bg-white/20 text-xs font-bold text-white inline-flex items-center gap-1.5 cursor-pointer transition';
        shufPlBtn.appendChild(createIcon('shuffle', 14));
        const spTxt = document.createElement('span');
        spTxt.textContent = 'Acak';
        shufPlBtn.appendChild(spTxt);
        shufPlBtn.addEventListener('click', () => {
          const shuffled = [...selectedPl.tracks];
          for (let i = shuffled.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
          }
          playPlaylistTracks(shuffled, 0);
        });

        plActions.append(playPlBtn, shufPlBtn);
      }

      const confirmingThis = confirmDeletePlaylistId === selectedPl.id;
      const delPlBtn = document.createElement('button');
      delPlBtn.type = 'button';
      delPlBtn.className = confirmingThis
        ? 'px-4 py-2 rounded-full bg-rose-600 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition'
        : 'px-3.5 py-2 rounded-full bg-rose-500/15 hover:bg-rose-500/25 text-xs font-bold text-rose-300 inline-flex items-center gap-1.5 cursor-pointer transition';
      delPlBtn.appendChild(createIcon('trash', 14));
      const dpTxt = document.createElement('span');
      dpTxt.textContent = confirmingThis ? 'Konfirmasi Hapus' : 'Hapus';
      delPlBtn.appendChild(dpTxt);
      delPlBtn.addEventListener('click', () => {
        if (!confirmingThis) {
          confirmDeletePlaylistId = selectedPl.id;
          renderMainContent();
          return;
        }
        deletePlaylist(selectedPl.id);
        selectedPlaylistId = null;
        confirmDeletePlaylistId = null;
        showToast(`Playlist "${selectedPl.name}" dihapus`);
        renderMainContent();
      });
      plActions.appendChild(delPlBtn);

      topRow.append(backPlBtn, plActions);

      // Rename Form
      const renameForm = document.createElement('form');
      renameForm.className = 'flex flex-col sm:flex-row sm:items-center gap-2.5';
      const nameInput = document.createElement('input');
      nameInput.type = 'text';
      nameInput.value = selectedPl.name;
      nameInput.maxLength = 60;
      nameInput.setAttribute('aria-label', 'Nama playlist');
      nameInput.className =
        'flex-1 min-w-0 min-h-[44px] px-4 rounded-full border border-white/15 bg-white/[0.07] text-sm sm:text-base font-extrabold text-white focus:outline-none focus:ring-2 focus:ring-white/35';
      const saveNameBtn = document.createElement('button');
      saveNameBtn.type = 'submit';
      saveNameBtn.className =
        'min-h-[44px] px-4 rounded-full bg-white/10 hover:bg-white/20 text-xs font-bold text-white inline-flex items-center justify-center gap-1.5 cursor-pointer transition';
      saveNameBtn.appendChild(createIcon('edit', 14));
      const snTxt = document.createElement('span');
      snTxt.textContent = 'Simpan Nama';
      saveNameBtn.appendChild(snTxt);
      renameForm.append(nameInput, saveNameBtn);
      renameForm.addEventListener('submit', (e) => {
        e.preventDefault();
        if (renamePlaylist(selectedPl.id, nameInput.value)) {
          showToast('Nama playlist diperbarui');
          renderMainContent();
        }
      });

      const totalSec = selectedPl.tracks.reduce(
        (acc, t) => acc + (Number(t.durationSeconds) || 0),
        0
      );
      const plMeta = document.createElement('p');
      plMeta.className = 'text-xs font-medium text-[#b6aaa3] tabular-nums';
      plMeta.textContent =
        totalSec > 0
          ? `${selectedPl.tracks.length} lagu · Total durasi ${formatTimeSeconds(totalSec)}`
          : `${selectedPl.tracks.length} lagu`;

      // Tracks list with Reorder (↑ / ↓) & Remove
      const tracksWrap = document.createElement('div');
      tracksWrap.className = 'flex flex-col gap-1.5';
      if (selectedPl.tracks.length === 0) {
        const empty = document.createElement('p');
        empty.className =
          'py-6 text-center text-xs sm:text-sm text-[#b6aaa3] rounded-2xl bg-white/[0.03] border border-white/10';
        empty.textContent = 'Playlist masih kosong. Cari & tambahkan lagu di bawah.';
        tracksWrap.appendChild(empty);
      } else {
        selectedPl.tracks.forEach((track, idx) => {
          const extraWrap = document.createElement('div');
          extraWrap.className = 'flex items-center gap-0.5';

          if (idx > 0) {
            const upB = document.createElement('button');
            upB.type = 'button';
            upB.className =
              'w-7 h-7 rounded-full hover:bg-white/10 text-white/65 hover:text-white inline-flex items-center justify-center cursor-pointer';
            upB.setAttribute('aria-label', 'Geser lagu ke atas');
            upB.appendChild(createIcon('chevronUp', 14));
            upB.addEventListener('click', () =>
              reorderPlaylistTracks(selectedPl.id, idx, idx - 1)
            );
            extraWrap.appendChild(upB);
          }

          if (idx < selectedPl.tracks.length - 1) {
            const dnB = document.createElement('button');
            dnB.type = 'button';
            dnB.className =
              'w-7 h-7 rounded-full hover:bg-white/10 text-white/65 hover:text-white inline-flex items-center justify-center cursor-pointer';
            dnB.setAttribute('aria-label', 'Geser lagu ke bawah');
            dnB.appendChild(createIcon('chevronDown', 14));
            dnB.addEventListener('click', () =>
              reorderPlaylistTracks(selectedPl.id, idx, idx + 1)
            );
            extraWrap.appendChild(dnB);
          }

          const rmB = document.createElement('button');
          rmB.type = 'button';
          rmB.className =
            'w-7 h-7 rounded-full hover:bg-rose-500/20 text-white/50 hover:text-rose-300 inline-flex items-center justify-center cursor-pointer';
          rmB.title = 'Hapus dari playlist';
          rmB.setAttribute('aria-label', `Hapus ${track.title} dari playlist`);
          rmB.appendChild(createIcon('trash', 13));
          rmB.addEventListener('click', () => {
            removeTrackFromPlaylist(selectedPl.id, track.videoId);
            showToast('Lagu dihapus dari playlist');
          });
          extraWrap.appendChild(rmB);

          tracksWrap.appendChild(
            createTrackRow(track, {
              contextList: selectedPl.tracks,
              extraControls: extraWrap,
              onRemove: () => {
                removeTrackFromPlaylist(selectedPl.id, track.videoId);
                showToast('Lagu dihapus dari playlist');
              },
            })
          );
        });
      }

      // Add Song Inline Search
      const addSongBox = document.createElement('div');
      addSongBox.className =
        'mt-2 pt-4 border-t border-white/10 flex flex-col gap-3';
      const addHead = document.createElement('p');
      addHead.className = 'text-sm font-extrabold text-white';
      addHead.textContent = 'Tambah Lagu ke Playlist Ini';

      const addSearchForm = document.createElement('form');
      addSearchForm.className = 'flex items-center gap-2';
      const addIn = document.createElement('input');
      addIn.type = 'search';
      addIn.value = plAddQuery;
      addIn.placeholder = 'Cari lagu untuk ditambahkan...';
      addIn.className =
        'flex-1 min-w-0 min-h-[44px] px-4 rounded-full border border-white/15 bg-white/[0.07] text-xs sm:text-sm font-medium text-white placeholder:text-white/45 focus:outline-none focus:ring-2 focus:ring-white/35';
      const addSubmit = document.createElement('button');
      addSubmit.type = 'submit';
      addSubmit.className =
        'min-h-[44px] px-4 rounded-full bg-white text-[#120b08] text-xs font-extrabold cursor-pointer disabled:opacity-60';
      addSubmit.textContent = plAddLoading ? 'Mencari...' : 'Cari Lagu';
      addSubmit.disabled = plAddLoading;
      addSearchForm.append(addIn, addSubmit);

      addSearchForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const kw = addIn.value.trim();
        if (!kw) return;
        if (plAddAbort) plAddAbort.abort();
        plAddAbort = new AbortController();
        plAddQuery = kw;
        plAddLoading = true;
        plAddError = '';
        renderMainContent();
        try {
          plAddResults = await searchMusic(kw, { signal: plAddAbort.signal });
        } catch (err) {
          if (err instanceof DOMException && err.name === 'AbortError') return;
          plAddResults = [];
          plAddError = err instanceof Error ? err.message : 'Gagal mencari lagu';
          showToast(plAddError, 'error');
        } finally {
          if (!wrap.isConnected) return;
          plAddLoading = false;
          renderMainContent();
        }
      });

      addSongBox.append(addHead, addSearchForm);

      if (plAddError) {
        addSongBox.appendChild(createDarkErrorBox(plAddError, 'Coba kata kunci lain.', null));
      } else if (plAddResults.length > 0) {
        const resList = document.createElement('div');
        resList.className = 'flex flex-col gap-1.5 max-h-72 overflow-y-auto';
        plAddResults.slice(0, 8).forEach((t) => {
          const already = selectedPl.tracks.some((x) => x.videoId === t.videoId);
          const itemRow = document.createElement('div');
          itemRow.className =
            'p-2 rounded-2xl bg-white/[0.05] border border-white/10 flex items-center justify-between gap-2.5';
          const left = document.createElement('div');
          left.className = 'flex items-center gap-2.5 min-w-0 flex-1';
          const im = document.createElement('img');
          im.src = t.thumbnail;
          im.alt = t.title;
          im.referrerPolicy = 'no-referrer';
          im.className = 'w-10 h-10 rounded-xl bg-black/40 object-cover shrink-0';
          const meta = document.createElement('div');
          meta.className = 'min-w-0';
          const tt = document.createElement('p');
          tt.className = 'text-xs font-bold text-white truncate';
          tt.textContent = t.title;
          const ta = document.createElement('p');
          ta.className = 'text-[11px] text-[#b6aaa3] truncate';
          ta.textContent = t.authorName;
          meta.append(tt, ta);
          left.append(im, meta);

          const pickBtn = document.createElement('button');
          pickBtn.type = 'button';
          pickBtn.disabled = already;
          pickBtn.className = already
            ? 'px-3 py-1.5 rounded-full bg-white/10 text-white/50 text-xs font-bold shrink-0'
            : 'px-3.5 py-1.5 rounded-full bg-white text-[#120b08] text-xs font-extrabold cursor-pointer shrink-0';
          pickBtn.textContent = already ? 'Sudah ada' : '+ Tambah';
          pickBtn.addEventListener('click', () => {
            addTrackToPlaylist(selectedPl.id, t);
            showToast(`Ditambahkan ke "${selectedPl.name}"`);
          });

          itemRow.append(left, pickBtn);
          resList.appendChild(itemRow);
        });
        addSongBox.appendChild(resList);
      }

      card.append(topRow, renameForm, plMeta, tracksWrap, addSongBox);
      frag.appendChild(card);
      return frag;
    }

    // Overview Create + List Playlists
    const createCard = document.createElement('div');
    createCard.className = 'rounded-2xl bg-white/[0.05] border border-white/10 p-4 flex flex-col gap-3';
    const cTitle = document.createElement('h2');
    cTitle.className = 'text-base sm:text-lg font-extrabold text-white';
    cTitle.textContent = 'Buat Playlist Baru';

    const createForm = document.createElement('form');
    createForm.className = 'flex flex-col sm:flex-row items-stretch gap-2.5';
    const plInput = document.createElement('input');
    plInput.type = 'text';
    plInput.placeholder = 'Nama playlist (misal: Fokus Kerja, Perjalanan Malam)...';
    plInput.maxLength = 60;
    plInput.className =
      'flex-1 min-w-0 min-h-[44px] px-4 rounded-full border border-white/15 bg-white/[0.07] text-sm font-medium text-white placeholder:text-white/45 focus:outline-none focus:ring-2 focus:ring-white/35';
    const cBtn = document.createElement('button');
    cBtn.type = 'submit';
    cBtn.className =
      'min-h-[44px] px-5 rounded-full bg-white text-[#120b08] text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer hover:bg-white/90 transition';
    cBtn.appendChild(createIcon('plus', 16));
    const cbTxt = document.createElement('span');
    cbTxt.textContent = 'Buat Playlist';
    cBtn.appendChild(cbTxt);
    createForm.append(plInput, cBtn);

    createForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const created = createPlaylist(plInput.value);
      if (!created) {
        showToast('Masukkan nama playlist terlebih dahulu', 'error');
        plInput.focus();
        return;
      }
      plInput.value = '';
      selectedPlaylistId = created.id;
      showToast(`Playlist "${created.name}" berhasil dibuat`);
      renderMainContent();
    });

    createCard.append(cTitle, createForm);
    frag.appendChild(createCard);

    const listCard = document.createElement('div');
    listCard.className = 'flex flex-col gap-3';
    const lTitle = document.createElement('h3');
    lTitle.className = 'text-base font-extrabold text-white';
    lTitle.textContent = `Playlist Anda (${playlists.length})`;
    listCard.appendChild(lTitle);

    if (playlists.length === 0) {
      const empty = document.createElement('p');
      empty.className =
        'py-8 text-center text-xs sm:text-sm text-[#b6aaa3] rounded-2xl bg-white/[0.03] border border-white/10';
      empty.textContent = 'Belum ada playlist tersimpan di perangkat ini.';
      listCard.appendChild(empty);
    } else {
      const grid = document.createElement('div');
      grid.className = 'grid grid-cols-1 sm:grid-cols-2 gap-2.5';
      playlists.forEach((pl) => {
        const pCard = document.createElement('div');
        pCard.className =
          'p-3 rounded-2xl bg-white/[0.05] hover:bg-white/[0.09] border border-white/10 flex items-center justify-between gap-3 transition';

        const openArea = document.createElement('button');
        openArea.type = 'button';
        openArea.className = 'flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer';
        openArea.addEventListener('click', () => {
          selectedPlaylistId = pl.id;
          renderMainContent();
        });

        const cover = document.createElement('div');
        cover.className =
          'w-12 h-12 rounded-xl bg-black/40 overflow-hidden flex items-center justify-center shrink-0 border border-white/10';
        if (pl.tracks[0]?.thumbnail) {
          const im = document.createElement('img');
          im.src = pl.tracks[0].thumbnail;
          im.alt = pl.name;
          im.referrerPolicy = 'no-referrer';
          im.className = 'w-full h-full object-cover';
          cover.appendChild(im);
        } else {
          cover.appendChild(createIcon('listMusic', 18, 'text-white/60'));
        }

        const info = document.createElement('div');
        info.className = 'min-w-0';
        const nm = document.createElement('p');
        nm.className = 'text-sm font-extrabold text-white truncate';
        nm.textContent = pl.name;
        const cnt = document.createElement('p');
        cnt.className = 'text-xs text-[#b6aaa3] tabular-nums';
        cnt.textContent = `${pl.tracks.length} lagu`;
        info.append(nm, cnt);
        openArea.append(cover, info);

        const acts = document.createElement('div');
        acts.className = 'flex items-center gap-1.5 shrink-0';

        if (pl.tracks.length > 0) {
          const playB = document.createElement('button');
          playB.type = 'button';
          playB.className =
            'w-9 h-9 rounded-full bg-white text-[#120b08] inline-flex items-center justify-center cursor-pointer';
          playB.setAttribute('aria-label', `Putar ${pl.name}`);
          playB.appendChild(createIcon('play', 14));
          playB.addEventListener('click', () => playPlaylistTracks(pl.tracks, 0));
          acts.appendChild(playB);
        }

        const delB = document.createElement('button');
        delB.type = 'button';
        delB.className =
          'w-9 h-9 rounded-full bg-white/[0.06] hover:bg-rose-500/20 text-white/60 hover:text-rose-300 inline-flex items-center justify-center cursor-pointer transition';
        delB.setAttribute('aria-label', `Hapus playlist ${pl.name}`);
        delB.appendChild(createIcon('trash', 14));
        delB.addEventListener('click', () => {
          deletePlaylist(pl.id);
          showToast(`Playlist "${pl.name}" dihapus`);
        });
        acts.appendChild(delB);

        pCard.append(openArea, acts);
        grid.appendChild(pCard);
      });
      listCard.appendChild(grid);
    }

    frag.appendChild(listCard);
    return frag;
  };

  // -------------------------------------------------------------------------
  // 5. PENGATURAN YTPLAY (Persisted Preferences & Data Management)
  // -------------------------------------------------------------------------

  const renderSettingsTab = () => {
    const frag = document.createDocumentFragment();
    const settings = getYtSettings();

    const card = document.createElement('div');
    card.className = 'rounded-2xl bg-white/[0.04] border border-white/10 p-4 sm:p-5 flex flex-col gap-5';

    const title = document.createElement('div');
    const h2 = document.createElement('h2');
    h2.className = 'text-lg font-extrabold text-white';
    h2.textContent = 'Pengaturan YTPlay';
    const sub = document.createElement('p');
    sub.className = 'text-xs text-[#b6aaa3] mt-0.5';
    sub.textContent =
      'Preferensi pemutaran, tampilan lirik, dan penyimpanan lokal perangkat.';
    title.append(h2, sub);
    card.appendChild(title);

    const makeToggleRow = (label, desc, checked, onToggle) => {
      const row = document.createElement('div');
      row.className =
        'flex items-center justify-between gap-4 py-2.5 border-b border-white/[0.08]';
      const txt = document.createElement('div');
      const l = document.createElement('p');
      l.className = 'text-sm font-bold text-white';
      l.textContent = label;
      const d = document.createElement('p');
      d.className = 'text-xs text-[#b6aaa3] mt-0.5';
      d.textContent = desc;
      txt.append(l, d);

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.setAttribute('role', 'switch');
      btn.setAttribute('aria-checked', String(checked));
      btn.className = checked
        ? 'w-12 h-7 rounded-full bg-white p-1 flex items-center justify-end cursor-pointer transition shrink-0'
        : 'w-12 h-7 rounded-full bg-white/20 p-1 flex items-center justify-start cursor-pointer transition shrink-0';
      const knob = document.createElement('span');
      knob.className = checked
        ? 'w-5 h-5 rounded-full bg-[#120b08]'
        : 'w-5 h-5 rounded-full bg-white';
      btn.appendChild(knob);
      btn.addEventListener('click', onToggle);

      row.append(txt, btn);
      return row;
    };

    const makeSegmentedRow = (label, desc, options, activeVal, onSelect) => {
      const row = document.createElement('div');
      row.className =
        'flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-2.5 border-b border-white/[0.08]';
      const txt = document.createElement('div');
      const l = document.createElement('p');
      l.className = 'text-sm font-bold text-white';
      l.textContent = label;
      const d = document.createElement('p');
      d.className = 'text-xs text-[#b6aaa3] mt-0.5';
      d.textContent = desc;
      txt.append(l, d);

      const seg = document.createElement('div');
      seg.className = 'inline-flex items-center p-1 rounded-full bg-white/[0.08] self-start sm:self-center';
      options.forEach((opt) => {
        const act = opt.value === activeVal;
        const b = document.createElement('button');
        b.type = 'button';
        b.className = act
          ? 'px-3.5 py-1.5 rounded-full bg-white text-[#120b08] text-xs font-extrabold cursor-pointer transition'
          : 'px-3.5 py-1.5 rounded-full text-xs font-bold text-white/75 hover:text-white cursor-pointer transition';
        b.textContent = opt.label;
        b.addEventListener('click', () => onSelect(opt.value));
        seg.appendChild(b);
      });

      row.append(txt, seg);
      return row;
    };

    card.appendChild(
      makeToggleRow(
        'Putar lagu berikutnya otomatis',
        'Lanjutkan ke lagu berikutnya saat lagu selesai diputar.',
        settings.autoplayNext,
        () => {
          updateYtSettings({ autoplayNext: !settings.autoplayNext });
          showToast('Preferensi autoplay diperbarui');
        }
      )
    );

    card.appendChild(
      makeToggleRow(
        'Auto-scroll lirik tersinkronisasi',
        'Gulir lirik otomatis mengikuti baris lagu yang sedang dinyanyikan.',
        settings.lyricsAutoScroll,
        () => {
          updateYtSettings({ lyricsAutoScroll: !settings.lyricsAutoScroll });
          showToast('Preferensi auto-scroll lirik diperbarui');
        }
      )
    );

    card.appendChild(
      makeSegmentedRow(
        'Mode tampilan default pemutar',
        'Pilih apakah pemutar penuh dibuka pada mode Artwork Audio atau Video.',
        [
          { value: 'audio', label: 'Lagu (Audio)' },
          { value: 'video', label: 'Video' },
        ],
        settings.preferredViewMode,
        (val) => {
          updateYtSettings({ preferredViewMode: val });
          showToast(`Mode default diubah ke ${val === 'video' ? 'Video' : 'Lagu'}`);
        }
      )
    );

    card.appendChild(
      makeSegmentedRow(
        'Mode animasi lirik',
        'Pilih animasi sorotan per kata (karaoke) atau transisi halus per baris.',
        [
          { value: 'word', label: 'Kata per Kata' },
          { value: 'line', label: 'Baris per Baris' },
        ],
        settings.lyricAnimStyle === 'line' ? 'line' : 'word',
        (val) => {
          updateYtSettings({ lyricAnimStyle: val });
          showToast(
            `Animasi lirik diubah ke ${val === 'word' ? 'Kata per Kata' : 'Baris per Baris'}`
          );
        }
      )
    );

    card.appendChild(
      makeToggleRow(
        'Tipografi kinetik lirik',
        'Animasikan lirik secara dinamis mengikuti ketukan dan intensitas emosi lagu.',
        settings.kineticLyrics !== false,
        () => {
          updateYtSettings({ kineticLyrics: !(settings.kineticLyrics !== false) });
          showToast('Tipografi kinetik diperbarui');
        }
      )
    );

    card.appendChild(
      makeSegmentedRow(
        'Ukuran huruf tampilan lirik',
        'Atur kenyamanan membaca lirik saat lagu diputar.',
        [
          { value: 'sm', label: 'Kecil' },
          { value: 'md', label: 'Sedang' },
          { value: 'lg', label: 'Besar' },
        ],
        settings.lyricsFontSize,
        (val) => {
          updateYtSettings({ lyricsFontSize: val });
          showToast('Ukuran huruf lirik diperbarui');
        }
      )
    );

    card.appendChild(
      makeSegmentedRow(
        'Mode ulangi default',
        'Pengaturan ulangi bawaan untuk sesi baru.',
        [
          { value: 'off', label: 'Mati' },
          { value: 'all', label: 'Semua' },
          { value: 'one', label: '1 Lagu' },
        ],
        settings.defaultRepeat,
        (val) => {
          updateYtSettings({ defaultRepeat: val });
          showToast('Mode ulangi default diperbarui');
        }
      )
    );

    // Data & Storage Actions
    const dataSec = document.createElement('div');
    dataSec.className = 'flex flex-col gap-3 pt-1';
    const dTitle = document.createElement('p');
    dTitle.className = 'text-sm font-extrabold text-white';
    dTitle.textContent = 'Kelola Riwayat & Koleksi Lokal';

    const dBtns = document.createElement('div');
    dBtns.className = 'flex flex-wrap items-center gap-2';

    const clrSearchBtn = document.createElement('button');
    clrSearchBtn.type = 'button';
    clrSearchBtn.className =
      'px-4 py-2 rounded-full bg-white/10 hover:bg-white/20 text-xs font-bold text-white cursor-pointer transition';
    clrSearchBtn.textContent = 'Hapus Riwayat Pencarian';
    clrSearchBtn.addEventListener('click', () => {
      clearSearchHistory();
      showToast('Riwayat pencarian dibersihkan');
    });

    const clrRecentBtn = document.createElement('button');
    clrRecentBtn.type = 'button';
    clrRecentBtn.className =
      'px-4 py-2 rounded-full bg-white/10 hover:bg-white/20 text-xs font-bold text-white cursor-pointer transition';
    clrRecentBtn.textContent = 'Hapus Baru Saja Diputar';
    clrRecentBtn.addEventListener('click', () => {
      clearRecentlyPlayed();
      showToast('Daftar baru saja diputar dibersihkan');
    });

    const resetBtn = document.createElement('button');
    resetBtn.type = 'button';
    resetBtn.className = confirmResetAll
      ? 'px-4 py-2 rounded-full bg-rose-600 text-white text-xs font-extrabold cursor-pointer transition'
      : 'px-4 py-2 rounded-full bg-rose-500/15 hover:bg-rose-500/25 text-xs font-bold text-rose-300 cursor-pointer transition';
    resetBtn.textContent = confirmResetAll
      ? 'Konfirmasi Reset Semua Data Koleksi'
      : 'Reset Semua Koleksi & Playlist';
    resetBtn.addEventListener('click', () => {
      if (!confirmResetAll) {
        confirmResetAll = true;
        renderMainContent();
        return;
      }
      clearAllLibraryData();
      confirmResetAll = false;
      showToast('Seluruh koleksi, playlist, dan riwayat YTPlay telah direset');
    });

    dBtns.append(clrSearchBtn, clrRecentBtn, resetBtn);
    dataSec.append(dTitle, dBtns);
    card.appendChild(dataSec);

    frag.appendChild(card);
    return frag;
  };

  // -------------------------------------------------------------------------
  // Main Render Loop & Subscriptions
  // -------------------------------------------------------------------------

  const renderMainContent = () => {
    if (storageWarningMsg) {
      storageWarnBanner.classList.remove('hidden');
      storageWarnTxt.textContent = storageWarningMsg;
    } else {
      storageWarnBanner.classList.add('hidden');
    }

    mainSlot.innerHTML = '';
    if (activeTab === 'home') mainSlot.appendChild(renderHomeTab());
    else if (activeTab === 'search') mainSlot.appendChild(renderSearchTab());
    else if (activeTab === 'library') mainSlot.appendChild(renderLibraryTab());
    else if (activeTab === 'playlists') mainSlot.appendChild(renderPlaylistsTab());
    else if (activeTab === 'settings') mainSlot.appendChild(renderSettingsTab());
  };

  renderNav();
  renderMainContent();

  let lastTrackId = getYtPlayerState().currentTrack?.videoId || '';
  let lastPlayingFlag = getYtPlayerState().isPlaying;
  let lastQueueLen = getYtPlayerState().queue.length;

  const unsubPlayer = subscribeYtPlayer((ps) => {
    if (!document.body.contains(wrap)) {
      cleanupAll();
      return;
    }
    const currId = ps.currentTrack?.videoId || '';
    const changed =
      currId !== lastTrackId ||
      ps.isPlaying !== lastPlayingFlag ||
      ps.queue.length !== lastQueueLen;
    if (changed) {
      lastTrackId = currId;
      lastPlayingFlag = ps.isPlaying;
      lastQueueLen = ps.queue.length;
      syncShellPalette();
      renderNav();
      renderMainContent();
    }
  });

  const unsubStore = subscribeYtStore(() => {
    if (!document.body.contains(wrap)) {
      cleanupAll();
      return;
    }
    renderMainContent();
  });

  const unsubWarn = subscribeStorageWarning((msg) => {
    storageWarningMsg = msg;
    if (document.body.contains(wrap)) {
      renderMainContent();
    }
  });

  const cleanupAll = () => {
    if (debounceTimer) clearTimeout(debounceTimer);
    if (searchAbort) searchAbort.abort();
    if (discoverAbort) discoverAbort.abort();
    if (topicAbort) topicAbort.abort();
    if (plAddAbort) plAddAbort.abort();
    unsubPlayer();
    unsubStore();
    unsubWarn();
    window.removeEventListener('hashchange', cleanupAll);
    window.removeEventListener('trove:route-change', cleanupAll);
  };

  window.addEventListener('hashchange', cleanupAll);
  window.addEventListener('trove:route-change', cleanupAll);

  return wrap;
}
