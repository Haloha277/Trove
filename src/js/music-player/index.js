import { createIcon } from '../icons.js';
import {
  buildDownloadFilename,
  fetchArtistProfile,
  fetchSongDetailApi,
  fetchTrackLyrics,
  findActiveLyricIndex,
  formatDuration,
  getPrimaryArtistName,
  searchSongsApi,
  splitArtistNames,
  upgradeThumbnailUrl,
} from './api.js';
import { EQ_BANDS, EQ_PRESETS, createAudioEqualizer } from './audio-eq.js';
import { extractSpotifyPalette } from './color.js';
import {
  createTranslationPillControl,
  fetchSongMeaning,
  formatLyricClock,
  getCachedLyricsTranslation,
  loadLyricsPrefs,
  renderSongMeaningView,
  saveLyricsPrefs,
  translateLyricsLines,
} from '../shared/lyrics-ai.js';
import {
  addSongToPlaylist,
  clearRecentPlays,
  createUserPlaylist,
  deleteUserPlaylist,
  getLibrarySnapshot,
  getPlayerPreferences,
  isArtistFollowed,
  isSongLiked,
  recordRecentPlay,
  removeRecentPlay,
  removeSongFromPlaylist,
  toggleFollowArtist,
  toggleLikeSong,
  updatePlayerPreferences,
} from './store.js';

const DEFAULT_LIMIT = 10;

const BROWSE_CATEGORIES = [
  { label: 'Musik Pop', query: 'pop hits', color: '#E1118C', art: '' },
  { label: 'Pop Indonesia', query: 'tulus hindia pop indonesia', color: '#006450', art: '' },
  { label: 'Indie & Santai', query: 'indie chill acoustic', color: '#8400E7', art: '' },
  { label: 'Hits 2026', query: 'top hits 2026', color: '#1E3264', art: '' },
  { label: 'Bollywood & Hindi', query: 'arijit singh hindi love', color: '#DC148C', art: '' },
  { label: 'Rock & Alternatif', query: 'coldplay rock', color: '#27856B', art: '' },
  { label: 'Lofi & Belajar', query: 'lofi chill beats', color: '#503750', art: '' },
  { label: 'Energi & Workout', query: 'phonk dance workout', color: '#E8115B', art: '' },
];

const HOME_MIX_QUERIES = [
  { id: 'mix-indo', title: 'Pop Indonesia Pilihan', subtitle: 'Tulus, Hindia, Dewa 19 & lainnya', query: 'Tulus' },
  { id: 'mix-global', title: 'Global Hits & Viral', subtitle: 'Lagu populer lintas negara', query: 'Coldplay' },
  { id: 'mix-chill', title: 'Santai & Akustik', subtitle: 'Melodi tenang untuk fokus', query: 'Lofi' },
  { id: 'mix-hindi', title: 'Bollywood Terpopuler', subtitle: 'Arijit Singh, Pritam & lainnya', query: 'Kesariya' },
];

function createSpThumb(
  src,
  alt,
  sizeClass = 'w-12 h-12',
  roundedClass = 'rounded-md',
  rawFallbackSrc = ''
) {
  const wrap = document.createElement('div');
  wrap.className = `relative overflow-hidden bg-[#282828] flex items-center justify-center shrink-0 ${sizeClass} ${roundedClass}`;
  wrap.appendChild(createIcon('music', 18, 'text-[#727272]'));
  const hdSrc = upgradeThumbnailUrl(src);
  if (hdSrc) {
    const img = document.createElement('img');
    img.src = hdSrc;
    img.alt = alt || 'Cover';
    img.loading = 'lazy';
    img.referrerPolicy = 'no-referrer';
    img.className = 'absolute inset-0 w-full h-full object-cover';
    let triedFallback = false;
    img.addEventListener('error', () => {
      if (!triedFallback && rawFallbackSrc && rawFallbackSrc !== hdSrc) {
        triedFallback = true;
        img.src = rawFallbackSrc;
        return;
      }
      img.remove();
    });
    wrap.appendChild(img);
  }
  return wrap;
}

/**
 * Build a Spotify-grade 2x2 mosaic collage cover from up to 4 unique track covers.
 */
function createPlaylistMosaicCover(
  songs,
  altTitle = 'Playlist',
  sizeClass = 'w-12 h-12',
  roundedClass = 'rounded-md'
) {
  const covers = [];
  const seen = new Set();
  (Array.isArray(songs) ? songs : []).forEach((s) => {
    const hd = upgradeThumbnailUrl(s?.thumbnail || '');
    if (hd && !seen.has(hd)) {
      seen.add(hd);
      covers.push({ hd, raw: s?.rawThumbnail || s?.thumbnail || '' });
    }
  });

  if (covers.length <= 1) {
    return createSpThumb(
      covers[0]?.hd || '',
      altTitle,
      sizeClass,
      roundedClass,
      covers[0]?.raw || ''
    );
  }

  const box = document.createElement('div');
  box.className = `relative overflow-hidden bg-[#242424] grid grid-cols-2 grid-rows-2 gap-[1.5px] shrink-0 ${sizeClass} ${roundedClass}`;

  const renderTile = (item, idx, extraClass = '') => {
    const cell = document.createElement('div');
    cell.className = `relative overflow-hidden bg-[#2c2c2c] ${extraClass}`;
    const img = document.createElement('img');
    img.src = item.hd;
    img.alt = `${altTitle} ${idx + 1}`;
    img.loading = 'lazy';
    img.referrerPolicy = 'no-referrer';
    img.className = 'w-full h-full object-cover block';
    let tried = false;
    img.addEventListener('error', () => {
      if (!tried && item.raw && item.raw !== item.hd) {
        tried = true;
        img.src = item.raw;
        return;
      }
      img.remove();
    });
    cell.appendChild(img);
    return cell;
  };

  if (covers.length === 2) {
    box.appendChild(renderTile(covers[0], 0, 'row-span-2'));
    box.appendChild(renderTile(covers[1], 1, 'row-span-2'));
  } else if (covers.length === 3) {
    box.appendChild(renderTile(covers[0], 0, 'row-span-2'));
    box.appendChild(renderTile(covers[1], 1));
    box.appendChild(renderTile(covers[2], 2));
  } else {
    covers.slice(0, 4).forEach((c, i) => box.appendChild(renderTile(c, i)));
  }

  return box;
}

/**
 * Interactive HD Glow + Spinning Vinyl artwork stage shared between Mobile Now Playing & Desktop Side Panel.
 */
function createArtworkStage({
  track,
  coverMode = 'hd',
  isPlaying = false,
  maxWidthClass = 'max-w-[300px]',
  onChangeMode,
  compact = false,
}) {
  const wrap = document.createElement('div');
  wrap.className = 'flex flex-col items-center gap-3 w-full';

  const stage = document.createElement('div');
  stage.className = `relative w-full ${maxWidthClass} aspect-square flex items-center justify-center`;

  const glowEl = document.createElement('div');
  glowEl.className = 'sp-ambient-glow';
  stage.appendChild(glowEl);

  // HD Square Cover
  const hdArt = createSpThumb(
    track?.thumbnail || '',
    track?.title || 'Cover',
    'w-full h-full relative z-[1] shadow-[0_22px_52px_rgba(0,0,0,0.62)] transition-transform duration-300 ' +
      (isPlaying ? 'scale-100' : 'scale-[0.94] opacity-90'),
    'rounded-xl',
    track?.rawThumbnail || ''
  );

  // Spinning Vinyl Disc
  const vinylDisc = document.createElement('div');
  vinylDisc.className =
    'sp-vinyl-disc w-[92%] h-[92%] flex items-center justify-center relative z-[1] ' +
    (isPlaying ? 'is-spinning' : '');

  const labelWrap = createSpThumb(
    track?.thumbnail || '',
    track?.title || 'Vinyl Label',
    'w-[46%] h-[46%] shadow-lg ring-2 ring-white/15',
    'rounded-full',
    track?.rawThumbnail || ''
  );
  const spindle = document.createElement('span');
  spindle.className = 'sp-vinyl-spindle';
  vinylDisc.append(labelWrap, spindle);

  if (coverMode === 'vinyl') {
    hdArt.classList.add('hidden');
  } else {
    vinylDisc.classList.add('hidden');
  }

  stage.append(hdArt, vinylDisc);
  wrap.appendChild(stage);

  // Interactive Mode Switcher (Sampul HD | Vinyl)
  const switcher = document.createElement('div');
  switcher.className =
    'inline-flex items-center p-0.5 rounded-full bg-black/35 border border-white/10 ' +
    (compact ? 'text-[11px]' : 'text-xs');

  const modes = [
    { id: 'hd', label: 'Sampul HD' },
    { id: 'vinyl', label: 'Vinyl' },
  ];
  const modeBtns = new Map();

  const applyModeClasses = (activeMode) => {
    modeBtns.forEach((btn, id) => {
      const active = id === activeMode;
      btn.className =
        'px-3 py-1 rounded-full font-bold cursor-pointer transition-colors whitespace-nowrap ' +
        (active ? 'bg-white text-[#121212]' : 'text-white/75 hover:text-white');
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
    hdArt.classList.toggle('hidden', activeMode === 'vinyl');
    vinylDisc.classList.toggle('hidden', activeMode !== 'vinyl');
  };

  modes.forEach((m) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = m.label;
    btn.addEventListener('click', () => {
      applyModeClasses(m.id);
      if (onChangeMode) onChangeMode(m.id);
    });
    modeBtns.set(m.id, btn);
    switcher.appendChild(btn);
  });

  applyModeClasses(coverMode);
  wrap.appendChild(switcher);

  return {
    root: wrap,
    glowEl,
    hdArt,
    vinylDisc,
    setPlaying(playing) {
      hdArt.classList.toggle('scale-100', playing);
      hdArt.classList.toggle('scale-[0.94]', !playing);
      hdArt.classList.toggle('opacity-90', !playing);
      vinylDisc.classList.toggle('is-spinning', playing);
    },
    setMode(nextMode) {
      applyModeClasses(nextMode);
    },
  };
}

function createLikedCover(sizeClass = 'w-12 h-12', roundedClass = 'rounded-md', iconSize = 20) {
  const box = document.createElement('div');
  box.className = `shrink-0 flex items-center justify-center bg-gradient-to-br from-[#450af5] via-[#6d4aff] to-[#c4efd9] text-white ${sizeClass} ${roundedClass}`;
  const heart = createIcon('heart', iconSize);
  heart.setAttribute('fill', 'currentColor');
  box.appendChild(heart);
  return box;
}

function createEqBars(isPlaying) {
  const eq = document.createElement('span');
  eq.className = `sp-eq ${isPlaying ? 'is-playing' : 'is-paused'}`;
  eq.setAttribute('aria-label', isPlaying ? 'Sedang diputar' : 'Dijeda');
  for (let i = 0; i < 3; i++) {
    const bar = document.createElement('span');
    bar.className = 'sp-eq-bar';
    eq.appendChild(bar);
  }
  return eq;
}

function createLikeCircleBtn(liked, onClick, sizePx = 22) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className =
    'shrink-0 inline-flex items-center justify-center rounded-full cursor-pointer transition-transform active:scale-90 ' +
    (liked ? 'text-[#1ed760]' : 'text-[#b3b3b3] hover:text-white');
  btn.style.width = `${sizePx + 10}px`;
  btn.style.height = `${sizePx + 10}px`;
  btn.setAttribute('aria-label', liked ? 'Hapus dari Lagu yang Disukai' : 'Simpan ke Lagu yang Disukai');
  btn.title = liked ? 'Tersimpan di Lagu yang Disukai' : 'Simpan ke Lagu yang Disukai';

  if (liked) {
    const badge = document.createElement('span');
    badge.className =
      'inline-flex items-center justify-center rounded-full bg-[#1ed760] text-[#000000] sp-heart-pop';
    badge.style.width = `${sizePx}px`;
    badge.style.height = `${sizePx}px`;
    badge.appendChild(createIcon('check', Math.round(sizePx * 0.62)));
    btn.appendChild(badge);
  } else {
    const badge = document.createElement('span');
    badge.className =
      'inline-flex items-center justify-center rounded-full border-[1.8px] border-current';
    badge.style.width = `${sizePx}px`;
    badge.style.height = `${sizePx}px`;
    badge.appendChild(createIcon('plus', Math.round(sizePx * 0.58)));
    btn.appendChild(badge);
  }

  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    onClick();
  });
  return btn;
}

function createVerifiedArtistBadge() {
  const badge = document.createElement('span');
  badge.className =
    'inline-flex items-center justify-center w-5 h-5 rounded-full bg-[#3d91f4] text-white shrink-0';
  badge.title = 'Artis Terverifikasi';
  badge.appendChild(createIcon('check', 12));
  return badge;
}

function createSearchSkeletonRows(count = 7) {
  const list = document.createElement('div');
  list.className = 'flex flex-col gap-2';
  list.setAttribute('role', 'status');
  list.setAttribute('aria-label', 'Sedang mencari lagu...');
  for (let i = 0; i < count; i++) {
    const row = document.createElement('div');
    row.className = 'flex items-center gap-3 p-2 rounded-xl';
    const thumb = document.createElement('div');
    thumb.className = 'w-14 h-14 rounded-lg sp-skeleton shrink-0';
    const col = document.createElement('div');
    col.className = 'flex-1 min-w-0 flex flex-col gap-2';
    const l1 = document.createElement('div');
    l1.className = 'h-4 w-3/5 max-w-[230px] rounded sp-skeleton';
    const l2 = document.createElement('div');
    l2.className = 'h-3 w-2/5 max-w-[160px] rounded sp-skeleton';
    col.append(l1, l2);
    const r = document.createElement('div');
    r.className = 'w-8 h-8 rounded-full sp-skeleton shrink-0';
    row.append(thumb, col, r);
    list.appendChild(row);
  }
  return list;
}

/**
 * Standalone Spotify-styled Music Search & Player inside Trove.
 */
export function renderMusicSearchPlayerTool({ initialParams = {}, showToast }) {
  const initialQuery = (initialParams.q || initialParams.query || '').trim();
  const savedPrefs = getPlayerPreferences();
  const savedLyricPrefs = loadLyricsPrefs();

  const state = {
    activeTab: initialQuery ? 'search' : 'home', // 'home' | 'search' | 'library' | 'playlist'
    homeFilter: 'all', // 'all' | 'music' | 'artists'
    libraryFilter: 'all', // 'all' | 'playlists' | 'artists'
    librarySort: 'recent', // 'recent' | 'az'
    libraryGrid: false,
    selectedPlaylistId: null, // 'liked' | playlist.id

    query: initialQuery,
    page: 1,
    songs: [],
    isSearching: false,
    hasSearched: Boolean(initialQuery),
    searchError: '',

    homeMixes: [],
    homeMixesLoading: false,
    homeMixesLoaded: false,

    queue: [],
    queueContextLabel: 'Pencarian Terakhir',
    currentTrack: null,
    currentIndex: -1,
    isPlaying: false,
    isResolvingId: null,
    shuffle: false,
    repeat: 'off', // 'off' | 'all' | 'one'
    currentTime: 0,
    duration: 0,
    volume: 0.9,
    muted: false,
    isSeeking: false,

    // Persisted Audio & Visual Preferences
    coverMode: savedPrefs.coverMode, // 'hd' | 'vinyl'
    eqEnabled: savedPrefs.eqEnabled,
    eqPreset: savedPrefs.eqPreset,
    eqBands: [...savedPrefs.eqBands],
    desktopPanelOpen: savedPrefs.desktopPanelOpen,
    desktopPanelTab: savedPrefs.desktopPanelTab, // 'now' | 'lyrics' | 'queue' | 'eq'

    palette: {
      top: '#1e3264',
      mid: '#162038',
      bottom: '#121212',
      miniBg: '#1c2b4f',
      accent: '#1ed760',
    },

    // Active track lyrics & artist info
    lyricsTrackId: null,
    lyricsLoading: false,
    lyricsData: null, // { status, lines, plainLines, matchedTrack, matchedArtist }
    activeLyricIndex: -1,
    lyricsViewTab: 'lyrics', // 'lyrics' | 'meaning'
    lyricsTranslationEnabled: savedLyricPrefs.translationEnabled,
    lyricsTranslationLang: savedLyricPrefs.translationLang,
    lyricsTranslationLoading: false,
    lyricsTranslationData: null, // { key, translations }
    lyricsMeaningLoading: false,
    lyricsMeaningError: '',
    lyricsMeaningData: null, // { key, meaning }
    fullLyricsUserScrolling: false,

    artistTrackKey: null,
    artistLoading: false,
    artistBioExpanded: false,
    artistProfile: null,

    // Overlays
    nowPlayingOpen: false,
    fullLyricsOpen: false,
    activeModal: null, // null | 'create-playlist' | 'profile' | 'queue' | 'eq'
    artistModalProfile: null,
    artistModalLoading: false,
    trackMenuSong: null,
  };

  let searchAbort = null;
  let detailAbort = null;
  let lyricsAbort = null;
  let translateAbort = null;
  let meaningAbort = null;
  let artistAbort = null;
  let modalArtistAbort = null;
  let fullLyricsScrollTimer = null;
  let glowRafId = null;
  let lastGlowFrame = 0;
  let isDisposed = false;

  const audio = new Audio();
  audio.crossOrigin = 'anonymous';
  audio.preload = 'metadata';
  audio.volume = state.volume;

  const equalizer = createAudioEqualizer(audio, {
    enabled: state.eqEnabled,
    bands: state.eqBands,
  });

  // Root container inside Trove's main page
  const rootWrap = document.createElement('div');
  rootWrap.className = 'flex flex-col gap-4 transition-[padding] duration-200 pb-36 lg:pb-6';

  const spShell = document.createElement('section');
  spShell.className =
    'sp-shell sp-home-wash rounded-2xl overflow-hidden min-h-[580px] flex flex-col';
  spShell.setAttribute('aria-label', 'Music Search & Player');

  // Desktop Top Workspace Header (hidden on mobile where bottom tab dock is used)
  const desktopTopBar = document.createElement('header');
  desktopTopBar.className =
    'hidden lg:flex items-center justify-between gap-4 px-5 py-3 border-b border-white/10 bg-[#141414]/85 backdrop-blur-md';

  // Responsive Body Grid (Left: Main Explorer, Right: Sticky Desktop Side Panel)
  const shellBody = document.createElement('div');
  shellBody.className = 'flex-1 grid grid-cols-1 min-h-0';

  const mainContent = document.createElement('div');
  mainContent.className = 'flex-1 flex flex-col min-w-0';

  const desktopSidePanel = document.createElement('aside');
  desktopSidePanel.className =
    'hidden lg:flex flex-col border-l border-white/10 bg-[#151515]/90 min-w-0';
  desktopSidePanel.setAttribute('aria-label', 'Panel Pemutar & Equalizer');

  shellBody.append(mainContent, desktopSidePanel);
  spShell.append(desktopTopBar, shellBody);
  rootWrap.appendChild(spShell);

  // Fixed Bottom Dock (Mobile Spotify Mini-Player + Mobile Bottom Tab Nav; also shows mini-player on desktop if side panel collapsed)
  const bottomDock = document.createElement('div');
  bottomDock.id = 'trove-sp-bottom-dock';
  bottomDock.className =
    'fixed bottom-0 left-0 right-0 z-40 pointer-events-none px-2 sm:px-4 pb-2 sm:pb-3';

  const bottomDockInner = document.createElement('div');
  bottomDockInner.className = 'max-w-6xl mx-auto flex flex-col gap-1.5 pointer-events-auto';

  // Mini Player Bar
  const miniBar = document.createElement('div');
  miniBar.className =
    'hidden sp-mini-surface rounded-xl overflow-hidden text-white cursor-pointer sp-card-tap';
  miniBar.setAttribute('role', 'region');
  miniBar.setAttribute('aria-label', 'Sedang Diputar');

  const miniRow = document.createElement('div');
  miniRow.className = 'flex items-center gap-3 px-2.5 py-2';

  const miniCoverSlot = document.createElement('div');
  miniCoverSlot.className = 'shrink-0';

  const miniInfo = document.createElement('div');
  miniInfo.className = 'flex-1 min-w-0';
  const miniTitle = document.createElement('p');
  miniTitle.className = 'text-xs sm:text-sm font-bold text-white truncate';
  const miniArtist = document.createElement('p');
  miniArtist.className = 'text-[11px] sm:text-xs text-[#d4d4d8] truncate';
  miniInfo.append(miniTitle, miniArtist);

  const miniBtns = document.createElement('div');
  miniBtns.className = 'flex items-center gap-1 sm:gap-1.5 shrink-0';

  const miniLikeSlot = document.createElement('div');

  const miniPlayBtn = document.createElement('button');
  miniPlayBtn.type = 'button';
  miniPlayBtn.className =
    'w-9 h-9 rounded-full flex items-center justify-center text-white hover:bg-white/10 cursor-pointer transition-transform active:scale-90';
  miniPlayBtn.setAttribute('aria-label', 'Putar atau jeda');

  const miniNextBtn = document.createElement('button');
  miniNextBtn.type = 'button';
  miniNextBtn.className =
    'w-9 h-9 rounded-full flex items-center justify-center text-[#e4e4e7] hover:text-white hover:bg-white/10 cursor-pointer transition-transform active:scale-90';
  miniNextBtn.setAttribute('aria-label', 'Putar Berikutnya');
  miniNextBtn.title = 'Putar Berikutnya';
  miniNextBtn.appendChild(createIcon('skipForward', 17));

  const miniCloseBtn = document.createElement('button');
  miniCloseBtn.type = 'button';
  miniCloseBtn.className =
    'w-8 h-8 rounded-full flex items-center justify-center text-[#b3b3b3] hover:text-white hover:bg-white/10 cursor-pointer';
  miniCloseBtn.setAttribute('aria-label', 'Tutup pemutar');
  miniCloseBtn.title = 'Tutup pemutar';
  miniCloseBtn.appendChild(createIcon('x', 15));

  miniBtns.append(miniLikeSlot, miniPlayBtn, miniNextBtn, miniCloseBtn);
  miniRow.append(miniCoverSlot, miniInfo, miniBtns);

  // Thin progress bar along bottom edge of Mini Player
  const miniProgressTrack = document.createElement('div');
  miniProgressTrack.className = 'h-[2.5px] w-full bg-white/15 overflow-hidden';
  const miniProgressFill = document.createElement('div');
  miniProgressFill.className = 'h-full bg-white transition-[width] duration-150';
  miniProgressFill.style.width = '0%';
  miniProgressTrack.appendChild(miniProgressFill);

  miniBar.append(miniRow, miniProgressTrack);

  // Mobile Bottom Navigation Bar (Home, Cari, Koleksi Kamu, Buat)
  const navBar = document.createElement('nav');
  navBar.className =
    'lg:hidden rounded-xl bg-[#121212]/95 backdrop-blur-md border border-white/10 shadow-[0_12px_30px_rgba(0,0,0,0.6)] grid grid-cols-4 py-1.5 px-2';
  navBar.setAttribute('aria-label', 'Navigasi Music Player');

  bottomDockInner.append(miniBar, navBar);
  bottomDock.appendChild(bottomDockInner);
  document.body.appendChild(bottomDock);

  // Overlay Host for Now Playing, Fullscreen Lyrics, Modals
  const overlayHost = document.createElement('div');
  overlayHost.id = 'trove-sp-overlays';
  const npHost = document.createElement('div');
  const modalsHost = document.createElement('div');
  overlayHost.append(npHost, modalsHost);
  document.body.appendChild(overlayHost);

  // Live element refs to avoid unnecessary full re-renders during playback ticks
  let npRefs = null;
  let npRenderedTrackId = null;
  let fullLyricsRefs = null;
  let dpRefs = null;
  let dpRenderedKey = null;

  function syncPaletteCssVars() {
    const p = state.palette;
    spShell.style.setProperty('--sp-top-tint', p.top);
    spShell.style.setProperty('--sp-mid-tint', p.mid);
    miniBar.style.setProperty('--sp-mini-bg', p.miniBg);
    if (npRefs?.backdrop) {
      npRefs.backdrop.style.setProperty('--sp-top-tint', p.top);
      npRefs.backdrop.style.setProperty('--sp-mid-tint', p.mid);
    }
    if (fullLyricsRefs?.backdrop) {
      fullLyricsRefs.backdrop.style.background = `linear-gradient(180deg, ${p.top} 0%, ${p.mid} 100%)`;
    }
  }

  function syncFooterAndToastSpacing() {
    const isDesktop = typeof window !== 'undefined' && window.innerWidth >= 1024;
    const hasMini = Boolean(state.currentTrack);
    const showDesktopMini = isDesktop && hasMini && !state.desktopPanelOpen;
    const dockPadding = isDesktop ? (showDesktopMini ? 92 : 24) : hasMini ? 156 : 84;

    const footerEl = document.querySelector('footer');
    if (footerEl) {
      footerEl.style.paddingBottom = `${dockPadding}px`;
    }
    const toastEl = document.getElementById('trove-toast');
    if (toastEl) {
      toastEl.style.bottom = isDesktop
        ? showDesktopMini
          ? '96px'
          : '24px'
        : hasMini
          ? '152px'
          : '84px';
    }
  }

  function syncDesktopShellLayout() {
    if (state.desktopPanelOpen) {
      shellBody.className = 'flex-1 grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_375px] xl:grid-cols-[minmax(0,1fr)_400px] min-h-0';
      desktopSidePanel.classList.remove('lg:hidden');
      desktopSidePanel.classList.add('lg:flex');
      miniBar.classList.add('lg:hidden');
    } else {
      shellBody.className = 'flex-1 grid grid-cols-1 min-h-0';
      desktopSidePanel.classList.add('lg:hidden');
      desktopSidePanel.classList.remove('lg:flex');
      miniBar.classList.remove('lg:hidden');
    }
    syncFooterAndToastSpacing();
  }

  function startOrStopGlowLoop() {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced || !state.isPlaying || isDisposed) {
      if (glowRafId) {
        cancelAnimationFrame(glowRafId);
        glowRafId = null;
      }
      [npRefs?.artworkStage?.glowEl, dpRefs?.artworkStage?.glowEl].forEach((el) => {
        if (el) {
          el.style.setProperty('--sp-glow-scale', '1');
          el.style.setProperty('--sp-glow-opacity', state.isPlaying ? '0.62' : '0.45');
        }
      });
      return;
    }

    if (glowRafId) return;
    const tick = (now) => {
      if (isDisposed || !state.isPlaying) {
        glowRafId = null;
        return;
      }
      if (now - lastGlowFrame >= 80) {
        lastGlowFrame = now;
        const energy = equalizer.getAudioEnergy();
        const scale = (1 + energy * 0.14).toFixed(3);
        const opacity = (0.48 + energy * 0.36).toFixed(2);
        [npRefs?.artworkStage?.glowEl, dpRefs?.artworkStage?.glowEl].forEach((el) => {
          if (el) {
            el.style.setProperty('--sp-glow-scale', scale);
            el.style.setProperty('--sp-glow-opacity', opacity);
          }
        });
      }
      glowRafId = requestAnimationFrame(tick);
    };
    glowRafId = requestAnimationFrame(tick);
  }

  function renderDesktopTopBar() {
    desktopTopBar.innerHTML = '';

    const leftNav = document.createElement('div');
    leftNav.className = 'flex items-center gap-2';

    const navItems = [
      { id: 'home', label: 'Home', icon: 'home' },
      { id: 'search', label: 'Cari', icon: 'search' },
      { id: 'library', label: 'Koleksi Kamu', icon: 'layers' },
    ];

    navItems.forEach((item) => {
      const active =
        state.activeTab === item.id ||
        (item.id === 'library' && state.activeTab === 'playlist');
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className =
        'inline-flex items-center gap-2 px-3.5 py-2 rounded-full text-xs font-bold whitespace-nowrap cursor-pointer transition-colors ' +
        (active
          ? 'bg-white text-[#121212]'
          : 'bg-white/[0.06] text-[#d4d4d8] hover:bg-white/[0.12] hover:text-white');
      btn.appendChild(createIcon(item.icon, 15));
      const lbl = document.createElement('span');
      lbl.textContent = item.label;
      btn.appendChild(lbl);
      btn.addEventListener('click', () => {
        state.activeTab = item.id;
        renderMainView();
        renderNavBar();
      });
      leftNav.appendChild(btn);
    });

    const createBtn = document.createElement('button');
    createBtn.type = 'button';
    createBtn.className =
      'inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white/[0.06] hover:bg-white/[0.14] text-xs font-bold text-white whitespace-nowrap cursor-pointer transition-colors';
    createBtn.appendChild(createIcon('plus', 15));
    const cLbl = document.createElement('span');
    cLbl.textContent = 'Buat Playlist';
    createBtn.appendChild(cLbl);
    createBtn.addEventListener('click', () => {
      state.activeModal = 'create-playlist';
      renderOverlays();
    });
    leftNav.appendChild(createBtn);

    const rightTools = document.createElement('div');
    rightTools.className = 'flex items-center gap-2';

    const activePresetObj = EQ_PRESETS.find((p) => p.id === state.eqPreset);
    const eqShortcut = document.createElement('button');
    eqShortcut.type = 'button';
    eqShortcut.className =
      'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap cursor-pointer transition-colors ' +
      (state.eqEnabled
        ? 'bg-[#1ed760]/15 text-[#1ed760] border border-[#1ed760]/40 hover:bg-[#1ed760]/25'
        : 'bg-white/[0.06] text-[#a7a7a7] hover:text-white border border-white/10');
    eqShortcut.appendChild(createIcon('sliders', 14));
    const eqTxt = document.createElement('span');
    eqTxt.textContent = state.eqEnabled
      ? `EQ: ${activePresetObj ? activePresetObj.label : 'Custom'}`
      : 'EQ: Off';
    eqShortcut.appendChild(eqTxt);
    eqShortcut.addEventListener('click', () => {
      state.desktopPanelOpen = true;
      state.desktopPanelTab = 'eq';
      updatePlayerPreferences({ desktopPanelOpen: true, desktopPanelTab: 'eq' });
      syncDesktopShellLayout();
      renderDesktopTopBar();
      renderDesktopSidePanel({ force: true });
    });

    const togglePanelBtn = document.createElement('button');
    togglePanelBtn.type = 'button';
    togglePanelBtn.className =
      'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/[0.08] hover:bg-white/[0.15] text-xs font-bold text-white whitespace-nowrap cursor-pointer transition-colors';
    togglePanelBtn.appendChild(createIcon('music', 14));
    const tpTxt = document.createElement('span');
    tpTxt.textContent = state.desktopPanelOpen ? 'Tutup Panel' : 'Buka Panel';
    togglePanelBtn.appendChild(tpTxt);
    togglePanelBtn.addEventListener('click', () => {
      state.desktopPanelOpen = !state.desktopPanelOpen;
      updatePlayerPreferences({ desktopPanelOpen: state.desktopPanelOpen });
      syncDesktopShellLayout();
      renderDesktopTopBar();
      renderDesktopSidePanel({ force: true });
    });

    rightTools.append(eqShortcut, togglePanelBtn);
    desktopTopBar.append(leftNav, rightTools);
  }

  function renderNavBar() {
    renderDesktopTopBar();
    navBar.innerHTML = '';
    const items = [
      { id: 'home', label: 'Home', icon: 'home' },
      { id: 'search', label: 'Cari', icon: 'search' },
      { id: 'library', label: 'Koleksi Kamu', icon: 'layers' },
      { id: 'create', label: 'Buat', icon: 'plus' },
    ];
    items.forEach((item) => {
      const active =
        state.activeTab === item.id ||
        (item.id === 'library' && state.activeTab === 'playlist');
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className =
        'flex flex-col items-center justify-center gap-1 py-1.5 rounded-lg cursor-pointer transition-colors ' +
        (active ? 'text-white' : 'text-[#a7a7a7] hover:text-white');
      btn.appendChild(createIcon(item.icon, 20));
      const lbl = document.createElement('span');
      lbl.className = 'text-[10px] sm:text-[11px] font-bold tracking-tight';
      lbl.textContent = item.label;
      btn.appendChild(lbl);

      btn.addEventListener('click', () => {
        if (item.id === 'create') {
          state.activeModal = 'create-playlist';
          renderOverlays();
          return;
        }
        state.activeTab = item.id;
        renderMainView();
        renderNavBar();
      });
      navBar.appendChild(btn);
    });
  }

  function syncMiniPlayer() {
    const track = state.currentTrack;
    if (!track) {
      miniBar.classList.add('hidden');
      syncFooterAndToastSpacing();
      return;
    }

    miniBar.classList.remove('hidden');
    syncDesktopShellLayout();

    miniCoverSlot.innerHTML = '';
    miniCoverSlot.appendChild(
      createSpThumb(track.thumbnail, track.title, 'w-11 h-11', 'rounded-md', track.rawThumbnail)
    );
    miniTitle.textContent = track.title || 'Tanpa Judul';
    miniArtist.textContent = track.artist || 'Artis Tidak Diketahui';

    miniLikeSlot.innerHTML = '';
    miniLikeSlot.appendChild(
      createLikeCircleBtn(
        isSongLiked(track.id),
        () => {
          const liked = toggleLikeSong(track);
          showToast(liked ? 'Ditambahkan ke Lagu yang Disukai.' : 'Dihapus dari Lagu yang Disukai.');
          syncMiniPlayer();
          syncNowPlayingControlsState();
          renderMainView();
        },
        20
      )
    );

    miniPlayBtn.innerHTML = '';
    miniPlayBtn.appendChild(createIcon(state.isPlaying ? 'pause' : 'play', 20));

    const hasNext = state.queue.length > 1 || (state.currentIndex >= 0 && state.currentIndex < state.queue.length - 1);
    miniNextBtn.disabled = !hasNext;
    miniNextBtn.style.opacity = hasNext ? '1' : '0.4';

    syncProgressEverywhere();
  }

  function syncNowPlayingControlsState() {
    startOrStopGlowLoop();

    if (fullLyricsRefs?.ppBtn) {
      fullLyricsRefs.ppBtn.innerHTML = '';
      fullLyricsRefs.ppBtn.appendChild(createIcon(state.isPlaying ? 'pause' : 'play', 24));
      fullLyricsRefs.ppBtn.setAttribute('aria-label', state.isPlaying ? 'Jeda lagu' : 'Putar lagu');
    }

    // Sync Mobile Now Playing Sheet controls
    if (npRefs && state.nowPlayingOpen && state.currentTrack) {
      if (npRefs.playBtn) {
        npRefs.playBtn.innerHTML = '';
        npRefs.playBtn.appendChild(createIcon(state.isPlaying ? 'pause' : 'play', 28));
        npRefs.playBtn.setAttribute('aria-label', state.isPlaying ? 'Jeda lagu' : 'Putar lagu');
      }
      if (npRefs.artworkStage) {
        npRefs.artworkStage.setPlaying(state.isPlaying);
        npRefs.artworkStage.setMode(state.coverMode);
      }
      if (npRefs.likeSlot) {
        const track = state.currentTrack;
        npRefs.likeSlot.innerHTML = '';
        npRefs.likeSlot.appendChild(
          createLikeCircleBtn(
            isSongLiked(track.id),
            () => {
              const liked = toggleLikeSong(track);
              showToast(liked ? 'Disimpan ke Lagu yang Disukai.' : 'Dihapus dari Lagu yang Disukai.');
              syncMiniPlayer();
              syncNowPlayingControlsState();
              renderMainView();
            },
            26
          )
        );
      }
      if (npRefs.shuffleBtn) {
        npRefs.shuffleBtn.className =
          'relative w-10 h-10 rounded-full flex items-center justify-center cursor-pointer transition-colors ' +
          (state.shuffle ? 'text-[#1ed760]' : 'text-white/75 hover:text-white');
        npRefs.shuffleBtn.innerHTML = '';
        npRefs.shuffleBtn.appendChild(createIcon('shuffle', 20));
        if (state.shuffle) {
          const dot = document.createElement('span');
          dot.className = 'absolute bottom-1 w-1 h-1 rounded-full bg-[#1ed760]';
          npRefs.shuffleBtn.appendChild(dot);
        }
      }
      if (npRefs.repeatBtn) {
        npRefs.repeatBtn.className =
          'relative w-10 h-10 rounded-full flex items-center justify-center cursor-pointer transition-colors ' +
          (state.repeat !== 'off' ? 'text-[#1ed760]' : 'text-white/75 hover:text-white');
        npRefs.repeatBtn.innerHTML = '';
        npRefs.repeatBtn.appendChild(createIcon('repeat', 20));
        if (state.repeat === 'one') {
          const oneTag = document.createElement('span');
          oneTag.className =
            'absolute -top-0.5 right-0.5 text-[9px] font-black bg-[#1ed760] text-black rounded-full w-3.5 h-3.5 flex items-center justify-center';
          oneTag.textContent = '1';
          npRefs.repeatBtn.appendChild(oneTag);
        }
        if (state.repeat !== 'off') {
          const dot = document.createElement('span');
          dot.className = 'absolute bottom-1 w-1 h-1 rounded-full bg-[#1ed760]';
          npRefs.repeatBtn.appendChild(dot);
        }
      }
    }

    // Sync Desktop Side Panel controls
    if (dpRefs && state.desktopPanelOpen && state.currentTrack) {
      if (dpRefs.playBtn) {
        dpRefs.playBtn.innerHTML = '';
        dpRefs.playBtn.appendChild(createIcon(state.isPlaying ? 'pause' : 'play', 20));
        dpRefs.playBtn.setAttribute('aria-label', state.isPlaying ? 'Jeda lagu' : 'Putar lagu');
      }
      if (dpRefs.artworkStage) {
        dpRefs.artworkStage.setPlaying(state.isPlaying);
        dpRefs.artworkStage.setMode(state.coverMode);
      }
      if (dpRefs.likeSlot) {
        const track = state.currentTrack;
        dpRefs.likeSlot.innerHTML = '';
        dpRefs.likeSlot.appendChild(
          createLikeCircleBtn(
            isSongLiked(track.id),
            () => {
              const liked = toggleLikeSong(track);
              showToast(liked ? 'Disimpan ke Lagu yang Disukai.' : 'Dihapus dari Lagu yang Disukai.');
              syncMiniPlayer();
              syncNowPlayingControlsState();
              renderMainView();
            },
            22
          )
        );
      }
      if (dpRefs.shuffleBtn) {
        dpRefs.shuffleBtn.className =
          'relative w-8 h-8 rounded-full flex items-center justify-center cursor-pointer transition-colors ' +
          (state.shuffle ? 'text-[#1ed760]' : 'text-white/70 hover:text-white');
      }
      if (dpRefs.repeatBtn) {
        dpRefs.repeatBtn.className =
          'relative w-8 h-8 rounded-full flex items-center justify-center cursor-pointer transition-colors ' +
          (state.repeat !== 'off' ? 'text-[#1ed760]' : 'text-white/70 hover:text-white');
        dpRefs.repeatBtn.innerHTML = '';
        dpRefs.repeatBtn.appendChild(createIcon('repeat', 16));
        if (state.repeat === 'one') {
          const oneTag = document.createElement('span');
          oneTag.className =
            'absolute -top-0.5 right-0 text-[8px] font-black bg-[#1ed760] text-black rounded-full w-3.5 h-3.5 flex items-center justify-center';
          oneTag.textContent = '1';
          dpRefs.repeatBtn.appendChild(oneTag);
        }
      }
    }
  }

  function refreshNowPlayingSheet({ preserveScroll = false, animate = false } = {}) {
    if (!state.nowPlayingOpen || !state.currentTrack) {
      npHost.innerHTML = '';
      npRefs = null;
      npRenderedTrackId = null;
      return;
    }
    const prevScroll = preserveScroll && npRefs?.overlay ? npRefs.overlay.scrollTop : 0;
    npHost.innerHTML = '';
    npRefs = null;
    const npEl = renderNowPlayingSheet({ animate });
    if (npEl) {
      npHost.appendChild(npEl);
      npRenderedTrackId = state.currentTrack.id;
      if (preserveScroll && prevScroll > 0) {
        npEl.scrollTop = prevScroll;
      }
    }
  }

  function syncProgressEverywhere() {
    const dur =
      Number.isFinite(audio.duration) && audio.duration > 0
        ? audio.duration
        : Number(state.currentTrack?.duration || state.duration || 0);
    const curr = Number.isFinite(audio.currentTime) ? audio.currentTime : state.currentTime;
    state.duration = dur;
    if (!state.isSeeking) {
      state.currentTime = curr;
    }
    const pct = dur > 0 ? Math.min(100, Math.max(0, (curr / dur) * 100)) : 0;
    miniProgressFill.style.width = `${pct.toFixed(2)}%`;

    if (npRefs) {
      if (!state.isSeeking) {
        npRefs.seekSlider.max = String(dur > 0 ? dur : 100);
        npRefs.seekSlider.value = String(dur > 0 ? Math.min(curr, dur) : 0);
        npRefs.seekSlider.style.setProperty('--range-pct', `${pct.toFixed(2)}%`);
        npRefs.timeCurr.textContent = formatDuration(curr);
      }
      npRefs.timeTotal.textContent = formatDuration(dur);
    }

    if (dpRefs?.seekSlider) {
      if (!state.isSeeking) {
        dpRefs.seekSlider.max = String(dur > 0 ? dur : 100);
        dpRefs.seekSlider.value = String(dur > 0 ? Math.min(curr, dur) : 0);
        dpRefs.seekSlider.style.setProperty('--range-pct', `${pct.toFixed(2)}%`);
        dpRefs.timeCurr.textContent = formatDuration(curr);
      }
      dpRefs.timeTotal.textContent = formatDuration(dur);
    }

    if (fullLyricsRefs?.seekSlider) {
      if (!state.isSeeking) {
        fullLyricsRefs.seekSlider.max = String(dur > 0 ? dur : 100);
        fullLyricsRefs.seekSlider.value = String(dur > 0 ? Math.min(curr, dur) : 0);
        fullLyricsRefs.seekSlider.style.setProperty('--range-pct', `${pct.toFixed(2)}%`);
        fullLyricsRefs.timeCurr.textContent = formatLyricClock(curr);
      }
      fullLyricsRefs.timeTotal.textContent = formatLyricClock(dur);
    }

    // Sync active lyric line in preview card, side panel, and fullscreen lyrics view
    if (state.lyricsData?.status === 'synced' && Array.isArray(state.lyricsData.lines)) {
      const nextLyricIdx = findActiveLyricIndex(state.lyricsData.lines, curr);
      if (nextLyricIdx !== state.activeLyricIndex) {
        state.activeLyricIndex = nextLyricIdx;
        updateLiveLyricsHighlight();
      }
    }
  }

  function getSpLyricStateAttr(index, activeIdx) {
    if (activeIdx < 0) return 'upcoming';
    if (index === activeIdx) return 'active';
    if (index < activeIdx) return 'past';
    if (index === activeIdx + 1) return 'next';
    return 'upcoming';
  }

  function getSpActiveRawLines() {
    if (state.lyricsData?.status === 'synced' && Array.isArray(state.lyricsData.lines)) {
      return state.lyricsData.lines.map((l) => l.text);
    }
    if (state.lyricsData?.status === 'plain' && Array.isArray(state.lyricsData.plainLines)) {
      return state.lyricsData.plainLines;
    }
    return [];
  }

  function getSpTranslatedLines() {
    const track = state.currentTrack;
    const rawLines = getSpActiveRawLines();
    if (!track || !state.lyricsTranslationEnabled || rawLines.length === 0) return [];
    const expectedKey = `${track.id}::${state.lyricsTranslationLang}::${rawLines.length}`;
    if (
      state.lyricsTranslationData?.key === expectedKey &&
      Array.isArray(state.lyricsTranslationData.translations)
    ) {
      return state.lyricsTranslationData.translations;
    }
    return [];
  }

  let spPrewarmTimer = null;

  function renderSpTranslationSlot(slotEl, compact, popoverDirection) {
    if (!slotEl) return;
    slotEl.innerHTML = '';
    if (state.lyricsViewTab !== 'lyrics' || getSpActiveRawLines().length === 0) return;
    slotEl.appendChild(
      createTranslationPillControl({
        enabled: state.lyricsTranslationEnabled,
        langCode: state.lyricsTranslationLang,
        loading: state.lyricsTranslationLoading,
        compact,
        popoverDirection,
        createIcon,
        onToggle: () => {
          const next = !state.lyricsTranslationEnabled;
          state.lyricsTranslationEnabled = next;
          saveLyricsPrefs({ translationEnabled: next });
          if (next) {
            ensureSpLyricsTranslation();
          } else {
            patchSpLyricSubtitles();
          }
        },
        onSelectLang: (code) => {
          state.lyricsTranslationEnabled = true;
          state.lyricsTranslationLang = code;
          state.lyricsTranslationData = null;
          saveLyricsPrefs({ translationEnabled: true, translationLang: code });
          ensureSpLyricsTranslation();
        },
      })
    );
  }

  function patchSpSubtitleNodes(rows, rawLines, translations, getCls, useP = false) {
    if (!Array.isArray(rows) || rows.length === 0) return;
    rows.forEach((row, i) => {
      const existing = row.querySelector('.trove-lyric-sub');
      const raw = rawLines[i];
      const tr = translations[i];
      if ((raw === undefined || String(raw).trim()) && tr && tr.trim()) {
        const cls = getCls(i);
        if (existing) {
          existing.className = cls;
          existing.textContent = tr;
        } else {
          const sub = document.createElement(useP ? 'p' : 'span');
          sub.className = cls;
          sub.textContent = tr;
          row.appendChild(sub);
        }
      } else if (existing) {
        existing.remove();
      }
    });
  }

  function patchSpLyricSubtitles() {
    const translations = getSpTranslatedLines();
    const res = state.lyricsData;
    const rawLines = res?.status === 'plain' ? res.plainLines || [] : [];

    // 1. Mobile Now Playing preview card
    if (npRefs?.previewLineEls && npRefs.previewLineEls.length > 0 && res?.status === 'synced') {
      patchSpSubtitleNodes(
        npRefs.previewLineEls,
        res.lines.map((l) => l.text),
        translations,
        (i) => {
          const st = getSpLyricStateAttr(i, state.activeLyricIndex);
          return `trove-lyric-sub text-xs sm:text-[13px] font-semibold leading-snug ${
            st === 'active' ? 'text-white/95' : 'text-white/55'
          }`;
        },
        false
      );
    } else if (state.nowPlayingOpen) {
      renderLyricsCardIntoSlot();
    }

    // 2. Desktop side panel
    if (dpRefs && state.desktopPanelOpen && state.desktopPanelTab === 'lyrics') {
      renderSpTranslationSlot(dpRefs.translateSlot, true, 'down');
      if (res?.status === 'synced' && dpRefs.lyricLines) {
        patchSpSubtitleNodes(
          dpRefs.lyricLines,
          res.lines.map((l) => l.text),
          translations,
          (i) => {
            const st = getSpLyricStateAttr(i, state.activeLyricIndex);
            return `trove-lyric-sub text-xs font-semibold leading-snug ${
              st === 'active' ? 'text-[#1ed760]/95' : 'text-white/55'
            }`;
          },
          false
        );
      } else if (res?.status === 'plain' && dpRefs.plainRows) {
        patchSpSubtitleNodes(
          dpRefs.plainRows,
          rawLines,
          translations,
          () => 'trove-lyric-sub text-xs font-semibold text-white/55',
          true
        );
      }
    }

    // 3. Fullscreen lyrics overlay
    if (fullLyricsRefs && state.fullLyricsOpen) {
      renderSpTranslationSlot(fullLyricsRefs.translateSlot, false, 'up');
      if (res?.status === 'synced' && fullLyricsRefs.lineEls) {
        patchSpSubtitleNodes(
          fullLyricsRefs.lineEls,
          res.lines.map((l) => l.text),
          translations,
          (i) => {
            const st = getSpLyricStateAttr(i, state.activeLyricIndex);
            return `trove-lyric-sub text-sm sm:text-base font-semibold leading-snug ${
              st === 'active'
                ? 'text-white/95'
                : st === 'next'
                  ? 'text-white/75'
                  : 'text-white/55'
            }`;
          },
          false
        );
      } else if (res?.status === 'plain' && fullLyricsRefs.plainRows) {
        patchSpSubtitleNodes(
          fullLyricsRefs.plainRows,
          rawLines,
          translations,
          () => 'trove-lyric-sub text-sm sm:text-base font-semibold text-white/60',
          true
        );
      }
    }
  }

  function prewarmSpLyricsTranslation() {
    if (spPrewarmTimer) {
      clearTimeout(spPrewarmTimer);
      spPrewarmTimer = null;
    }
    const track = state.currentTrack;
    const rawLines = getSpActiveRawLines();
    if (!track || rawLines.length === 0) return;

    const lang = state.lyricsTranslationLang || 'id';
    const key = `${track.id}::${lang}::${rawLines.length}`;
    if (state.lyricsTranslationData?.key === key) return;

    const cached = getCachedLyricsTranslation(track.id, track.title, rawLines, lang);
    if (cached && Array.isArray(cached.translations)) {
      state.lyricsTranslationData = { key, translations: cached.translations };
      return;
    }

    const trackIdSnapshot = track.id;
    spPrewarmTimer = setTimeout(() => {
      spPrewarmTimer = null;
      if (isDisposed || state.currentTrack?.id !== trackIdSnapshot) return;
      translateLyricsLines({
        trackKey: trackIdSnapshot,
        title: track.title,
        artist: track.artist,
        lines: rawLines,
        targetLang: lang,
      })
        .then((res) => {
          if (isDisposed || state.currentTrack?.id !== trackIdSnapshot) return;
          if (!state.lyricsTranslationData || state.lyricsTranslationData.key === key) {
            state.lyricsTranslationData = { key, translations: res.translations };
          }
        })
        .catch(() => {
          // Silent background pre-warm
        });
    }, 120);
  }

  async function ensureSpLyricsTranslation() {
    const track = state.currentTrack;
    const rawLines = getSpActiveRawLines();
    if (!track || !state.lyricsTranslationEnabled || rawLines.length === 0) return;

    const key = `${track.id}::${state.lyricsTranslationLang}::${rawLines.length}`;
    if (state.lyricsTranslationData?.key === key) {
      patchSpLyricSubtitles();
      return;
    }

    // Instant 0ms reveal from pre-warmed client cache
    const cached = getCachedLyricsTranslation(
      track.id,
      track.title,
      rawLines,
      state.lyricsTranslationLang
    );
    if (cached && Array.isArray(cached.translations)) {
      state.lyricsTranslationLoading = false;
      state.lyricsTranslationData = { key, translations: cached.translations };
      patchSpLyricSubtitles();
      return;
    }

    if (translateAbort) translateAbort.abort();
    translateAbort = new AbortController();
    state.lyricsTranslationLoading = true;
    patchSpLyricSubtitles();

    try {
      const res = await translateLyricsLines({
        trackKey: track.id,
        title: track.title,
        artist: track.artist,
        lines: rawLines,
        targetLang: state.lyricsTranslationLang,
        signal: translateAbort.signal,
      });
      if (isDisposed || state.currentTrack?.id !== track.id) return;

      state.lyricsTranslationLoading = false;
      state.lyricsTranslationData = { key, translations: res.translations };
      patchSpLyricSubtitles();
    } catch (err) {
      if (err?.name === 'AbortError' || isDisposed) return;
      state.lyricsTranslationLoading = false;
      showToast(err instanceof Error ? err.message : 'Gagal menerjemahkan lirik.', 'error');
      patchSpLyricSubtitles();
    }
  }

  async function ensureSpSongMeaning(bypassCache = false) {
    const track = state.currentTrack;
    if (!track) return;

    const key = `${track.id}::${state.lyricsTranslationLang}`;
    if (!bypassCache && state.lyricsMeaningData?.key === key) return;

    if (meaningAbort) meaningAbort.abort();
    meaningAbort = new AbortController();
    state.lyricsMeaningLoading = true;
    state.lyricsMeaningError = '';
    if (state.fullLyricsOpen && state.lyricsViewTab === 'meaning') {
      renderFullLyricsOverlay();
    }
    if (state.desktopPanelOpen && state.desktopPanelTab === 'lyrics' && state.lyricsViewTab === 'meaning') {
      renderDesktopSidePanel({ force: true });
    }

    const lyricsText = getSpActiveRawLines().join('\n');
    try {
      const meaning = await fetchSongMeaning({
        trackKey: track.id,
        title: track.title,
        artist: track.artist,
        album: track.album || '',
        lyricsText,
        targetLang: state.lyricsTranslationLang,
        signal: meaningAbort.signal,
        bypassCache,
      });
      if (isDisposed || state.currentTrack?.id !== track.id) return;

      state.lyricsMeaningLoading = false;
      state.lyricsMeaningData = { key, meaning };
      if (state.fullLyricsOpen && state.lyricsViewTab === 'meaning') {
        renderFullLyricsOverlay();
      }
      if (state.desktopPanelOpen && state.desktopPanelTab === 'lyrics' && state.lyricsViewTab === 'meaning') {
        renderDesktopSidePanel({ force: true });
      }
    } catch (err) {
      if (err?.name === 'AbortError' || isDisposed) return;
      state.lyricsMeaningLoading = false;
      state.lyricsMeaningError =
        err instanceof Error ? err.message : 'Makna lagu belum tersedia saat ini.';
      if (state.fullLyricsOpen && state.lyricsViewTab === 'meaning') {
        renderFullLyricsOverlay();
      }
      if (state.desktopPanelOpen && state.desktopPanelTab === 'lyrics' && state.lyricsViewTab === 'meaning') {
        renderDesktopSidePanel({ force: true });
      }
    }
  }

  function applyLineNodeState(el, lineState, subActiveCls, subIdleCls) {
    el.dataset.lyricState = lineState;
    const subEl = el.querySelector('.trove-lyric-sub');
    if (subEl) {
      subEl.className = `trove-lyric-sub font-semibold leading-snug ${
        lineState === 'active' ? subActiveCls : subIdleCls
      }`;
    }
  }

  function updateLiveLyricsHighlight() {
    const idx = state.activeLyricIndex;

    // 1. Mobile Now Playing preview window (persistent DOM nodes + smooth internal scroll)
    if (npRefs?.previewLineEls && npRefs.previewLineEls.length > 0) {
      npRefs.previewLineEls.forEach((el, i) => {
        applyLineNodeState(
          el,
          getSpLyricStateAttr(i, idx),
          'text-xs sm:text-[13px] text-white/95',
          'text-xs sm:text-[13px] text-white/55'
        );
      });
      if (idx >= 0 && npRefs.previewLineEls[idx] && npRefs.lyricPreviewLines) {
        const container = npRefs.lyricPreviewLines;
        const activeEl = npRefs.previewLineEls[idx];
        const targetTop = Math.max(
          0,
          activeEl.offsetTop - container.clientHeight / 2 + activeEl.offsetHeight / 2
        );
        container.scrollTo({ top: targetTop, behavior: 'smooth' });
      }
    }

    if (npRefs?.topLyricSnippet && state.lyricsData?.status === 'synced') {
      const activeLine = state.lyricsData.lines[idx];
      npRefs.topLyricSnippet.textContent = activeLine ? activeLine.text : '';
      npRefs.topLyricSnippet.classList.toggle('hidden', !activeLine);
    }

    // 2. Desktop Side Panel lyrics tab
    if (dpRefs?.lyricLines && dpRefs.lyricLines.length > 0) {
      dpRefs.lyricLines.forEach((el, i) => {
        const st = getSpLyricStateAttr(i, idx);
        applyLineNodeState(
          el,
          st,
          'text-xs text-[#1ed760]/95',
          'text-xs text-white/55'
        );
        if (st === 'active') {
          el.classList.add('text-[#1ed760]');
        } else {
          el.classList.remove('text-[#1ed760]');
        }
        if (i === idx && state.desktopPanelTab === 'lyrics' && state.lyricsViewTab === 'lyrics') {
          el.scrollIntoView({ block: 'center', behavior: 'smooth' });
        }
      });
    }

    // 3. Fullscreen Lyrics Overlay
    if (fullLyricsRefs?.lineEls && fullLyricsRefs.lineEls.length > 0) {
      fullLyricsRefs.lineEls.forEach((el, i) => {
        const st = getSpLyricStateAttr(i, idx);
        applyLineNodeState(
          el,
          st,
          'text-sm sm:text-base text-white/95',
          st === 'next' ? 'text-sm sm:text-base text-white/75' : 'text-sm sm:text-base text-white/55'
        );
        if (i === idx && state.lyricsViewTab === 'lyrics' && !state.fullLyricsUserScrolling) {
          el.scrollIntoView({ block: 'center', behavior: 'smooth' });
        }
      });
    }
  }

  async function loadTrackExtras(track) {
    if (!track?.id) return;

    // 1. Dynamic ambient color from album cover
    extractSpotifyPalette(track.thumbnail).then((pal) => {
      if (isDisposed || state.currentTrack?.id !== track.id) return;
      state.palette = pal;
      syncPaletteCssVars();
    });

    // 2. Real Lyrics from /api/lyrics (LRCLIB)
    if (lyricsAbort) lyricsAbort.abort();
    if (translateAbort) translateAbort.abort();
    if (meaningAbort) meaningAbort.abort();
    lyricsAbort = new AbortController();
    state.lyricsTrackId = track.id;
    state.lyricsLoading = true;
    state.lyricsData = null;
    state.activeLyricIndex = -1;
    state.lyricsTranslationLoading = false;
    state.lyricsTranslationData = null;
    state.lyricsMeaningLoading = false;
    state.lyricsMeaningError = '';
    state.lyricsMeaningData = null;
    state.fullLyricsUserScrolling = false;
    if (state.nowPlayingOpen) renderLyricsCardIntoSlot();
    if (state.fullLyricsOpen) renderFullLyricsOverlay();
    if (state.desktopPanelOpen && state.desktopPanelTab === 'lyrics') {
      renderDesktopSidePanel({ force: true });
    }

    fetchTrackLyrics(track, { signal: lyricsAbort.signal })
      .then((res) => {
        if (isDisposed || state.currentTrack?.id !== track.id) return;
        state.lyricsLoading = false;
        state.lyricsData = res;
        state.activeLyricIndex =
          res?.status === 'synced' ? findActiveLyricIndex(res.lines, audio.currentTime) : -1;
        if (state.nowPlayingOpen) renderLyricsCardIntoSlot();
        if (state.fullLyricsOpen) renderFullLyricsOverlay();
        if (state.desktopPanelOpen && state.desktopPanelTab === 'lyrics') {
          renderDesktopSidePanel({ force: true });
        }
        if (getSpActiveRawLines().length > 0) {
          if (state.lyricsTranslationEnabled) {
            ensureSpLyricsTranslation();
          } else {
            prewarmSpLyricsTranslation();
          }
        }
        if (
          state.lyricsViewTab === 'meaning' &&
          (state.fullLyricsOpen || (state.desktopPanelOpen && state.desktopPanelTab === 'lyrics'))
        ) {
          ensureSpSongMeaning(false);
        }
      })
      .catch((err) => {
        if (err?.name === 'AbortError' || isDisposed) return;
        state.lyricsLoading = false;
        state.lyricsData = { status: 'unavailable', lines: [], plainLines: [] };
        if (state.nowPlayingOpen) renderLyricsCardIntoSlot();
        if (state.fullLyricsOpen) renderFullLyricsOverlay();
        if (state.desktopPanelOpen && state.desktopPanelTab === 'lyrics') {
          renderDesktopSidePanel({ force: true });
        }
      });

    // 3. Real Artist Bio, Photo & Genre from Wikipedia + iTunes + JioSaavn
    const primaryArtist = getPrimaryArtistName(track.artist);
    const artistKey = `${primaryArtist.toLowerCase()}::${track.title.toLowerCase()}`;
    if (artistAbort) artistAbort.abort();
    artistAbort = new AbortController();
    state.artistTrackKey = artistKey;
    state.artistLoading = true;
    state.artistBioExpanded = false;
    state.artistProfile = null;
    if (state.nowPlayingOpen) renderArtistCardIntoSlot();
    if (state.desktopPanelOpen && state.desktopPanelTab === 'now') {
      renderDesktopSidePanel({ force: true });
    }

    fetchArtistProfile(primaryArtist, { trackTitle: track.title, signal: artistAbort.signal })
      .then((profile) => {
        if (isDisposed || state.artistTrackKey !== artistKey) return;
        state.artistLoading = false;
        state.artistProfile = profile;
        if (state.nowPlayingOpen) {
          renderArtistCardIntoSlot();
          renderCreditsCardIntoSlot();
        }
        if (state.desktopPanelOpen && state.desktopPanelTab === 'now') {
          renderDesktopSidePanel({ force: true });
        }
      })
      .catch((err) => {
        if (err?.name === 'AbortError' || isDisposed) return;
        state.artistLoading = false;
        if (state.nowPlayingOpen) renderArtistCardIntoSlot();
        if (state.desktopPanelOpen && state.desktopPanelTab === 'now') {
          renderDesktopSidePanel({ force: true });
        }
      });
  }

  async function resolveSongDownloadUrl(song, listRef = null, index = -1) {
    if (song.download_url) return song.download_url;
    if (detailAbort) detailAbort.abort();
    detailAbort = new AbortController();
    state.isResolvingId = song.id;
    renderMainView();

    try {
      const detail = await fetchSongDetailApi(song.id, { signal: detailAbort.signal });
      if (isDisposed) return null;
      const resolvedUrl = detail.download_url || null;
      if (resolvedUrl && Array.isArray(listRef) && index >= 0 && listRef[index]?.id === song.id) {
        listRef[index].download_url = resolvedUrl;
      }
      return resolvedUrl;
    } finally {
      if (!isDisposed && state.isResolvingId === song.id) {
        state.isResolvingId = null;
      }
    }
  }

  async function playTrackFromList(song, list, index, contextLabel = 'Pencarian Terakhir') {
    if (isDisposed || !song) return;

    if (state.currentTrack && state.currentTrack.id === song.id) {
      if (audio.paused) {
        equalizer.ensureConnected();
        try {
          await audio.play();
        } catch {
          showToast('Lagu tidak dapat diputar. Coba lagu lain.', 'error');
        }
      } else {
        audio.pause();
      }
      return;
    }

    let playableUrl = song.download_url;
    if (!playableUrl) {
      try {
        playableUrl = await resolveSongDownloadUrl(song, list, index);
      } catch (err) {
        if (err?.name === 'AbortError') return;
        renderMainView();
        showToast('Lagu tidak dapat diputar. Coba lagu lain.', 'error');
        return;
      }
    }

    if (isDisposed) return;
    if (!playableUrl) {
      renderMainView();
      showToast('Lagu tidak dapat diputar. Coba lagu lain.', 'error');
      return;
    }

    const activeSong = { ...song, download_url: playableUrl };
    state.queue = Array.isArray(list) && list.length > 0 ? [...list] : [activeSong];
    state.currentIndex = index >= 0 ? index : state.queue.findIndex((s) => s.id === activeSong.id);
    state.queueContextLabel = contextLabel;
    state.currentTrack = activeSong;
    state.currentTime = 0;
    state.duration = Number(activeSong.duration || 0);
    state.isPlaying = false;

    recordRecentPlay(activeSong);

    equalizer.ensureConnected();
    audio.src = playableUrl;
    audio.load();
    syncMiniPlayer();
    renderMainView();
    if (state.nowPlayingOpen) refreshNowPlayingSheet({ preserveScroll: false, animate: false });
    if (state.fullLyricsOpen) renderFullLyricsOverlay();
    renderDesktopSidePanel({ force: true });
    loadTrackExtras(activeSong);

    try {
      await audio.play();
    } catch (err) {
      if (err?.name !== 'AbortError') {
        state.isPlaying = false;
        syncMiniPlayer();
        syncNowPlayingControlsState();
        renderMainView();
        showToast('Lagu tidak dapat diputar. Coba lagu lain.', 'error');
      }
    }
  }

  function playNextTrack({ fromAutoEnd = false } = {}) {
    if (state.queue.length === 0) return;

    if (fromAutoEnd && state.repeat === 'one' && state.currentTrack) {
      audio.currentTime = 0;
      audio.play().catch(() => {});
      return;
    }

    let nextIdx;
    if (state.shuffle && state.queue.length > 1) {
      const candidates = state.queue
        .map((_, i) => i)
        .filter((i) => i !== state.currentIndex);
      nextIdx = candidates[Math.floor(Math.random() * candidates.length)];
    } else {
      nextIdx = state.currentIndex + 1;
      if (nextIdx >= state.queue.length) {
        if (fromAutoEnd && state.repeat !== 'all') {
          state.isPlaying = false;
          syncMiniPlayer();
          syncNowPlayingControlsState();
          renderMainView();
          return;
        }
        nextIdx = 0;
      }
    }

    const nextSong = state.queue[nextIdx];
    if (nextSong) {
      playTrackFromList(nextSong, state.queue, nextIdx, state.queueContextLabel);
    }
  }

  function playPrevTrack() {
    if (state.queue.length === 0) return;
    if (audio.currentTime > 3) {
      audio.currentTime = 0;
      return;
    }
    const prevIdx = state.currentIndex > 0 ? state.currentIndex - 1 : state.queue.length - 1;
    const prevSong = state.queue[prevIdx];
    if (prevSong) {
      playTrackFromList(prevSong, state.queue, prevIdx, state.queueContextLabel);
    }
  }

  function stopAndClosePlayer() {
    if (detailAbort) detailAbort.abort();
    if (lyricsAbort) lyricsAbort.abort();
    if (artistAbort) artistAbort.abort();
    audio.pause();
    audio.removeAttribute('src');
    audio.load();
    state.currentTrack = null;
    state.currentIndex = -1;
    state.isPlaying = false;
    state.currentTime = 0;
    state.duration = 0;
    state.nowPlayingOpen = false;
    state.fullLyricsOpen = false;
    syncMiniPlayer();
    renderOverlays();
    renderMainView();
    renderDesktopSidePanel({ force: true });
  }

  async function triggerDownload(song, listRef = null, index = -1) {
    let url = song.download_url;
    if (!url) {
      try {
        url = await resolveSongDownloadUrl(song, listRef, index);
        renderMainView();
      } catch {
        url = null;
      }
    }
    if (!url) {
      showToast('Tautan unduhan tidak tersedia untuk lagu ini.', 'error');
      return;
    }
    const a = document.createElement('a');
    a.href = url;
    a.download = buildDownloadFilename(song.title, song.artist);
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    document.body.appendChild(a);
    a.click();
    a.remove();
    showToast(`Mengunduh ${song.title}...`);
  }

  async function openArtistModal(artistName, fallbackImage = '') {
    const primary = getPrimaryArtistName(artistName) || artistName;
    if (!primary) return;

    if (modalArtistAbort) modalArtistAbort.abort();
    modalArtistAbort = new AbortController();

    state.artistModalLoading = true;
    state.artistModalProfile = {
      name: primary,
      image: fallbackImage,
      description: '',
      extract: '',
      genre: '',
      topSongs: [],
    };
    renderOverlays();

    try {
      const profile = await fetchArtistProfile(primary, { signal: modalArtistAbort.signal });
      if (isDisposed) return;
      state.artistModalLoading = false;
      if (profile) {
        state.artistModalProfile = {
          ...profile,
          image: profile.image || fallbackImage,
        };
      }
      renderOverlays();
    } catch (err) {
      if (err?.name === 'AbortError' || isDisposed) return;
      state.artistModalLoading = false;
      renderOverlays();
    }
  }

  async function runSearch(rawKeyword, page = 1) {
    const keyword = String(rawKeyword || '').trim();
    if (!keyword) {
      showToast('Masukkan kata kunci lagu atau artis terlebih dahulu.', 'error');
      return;
    }

    if (searchAbort) searchAbort.abort();
    searchAbort = new AbortController();

    state.activeTab = 'search';
    state.query = keyword;
    state.page = page;
    state.isSearching = true;
    state.hasSearched = true;
    state.searchError = '';

    renderNavBar();
    renderMainView();

    try {
      const res = await searchSongsApi(keyword, {
        limit: DEFAULT_LIMIT,
        page,
        signal: searchAbort.signal,
      });
      if (isDisposed) return;
      state.songs = res.songs;
    } catch (err) {
      if (err?.name === 'AbortError' || isDisposed) return;
      state.songs = [];
      state.searchError = 'Gagal mencari lagu. Coba lagi.';
    } finally {
      if (!isDisposed) {
        state.isSearching = false;
        renderMainView();
      }
    }
  }

  async function ensureHomeMixesLoaded() {
    if (state.homeMixesLoaded || state.homeMixesLoading) return;
    state.homeMixesLoading = true;
    renderMainView();

    const settled = await Promise.allSettled(
      HOME_MIX_QUERIES.map(async (mix) => {
        const res = await searchSongsApi(mix.query, { limit: 6, page: 1 });
        return {
          ...mix,
          songs: res.songs,
          cover: res.songs[0]?.thumbnail || '',
        };
      })
    );

    if (isDisposed) return;
    state.homeMixesLoading = false;
    state.homeMixesLoaded = true;
    state.homeMixes = settled
      .filter((r) => r.status === 'fulfilled' && r.value.songs.length > 0)
      .map((r) => r.value);
    renderMainView();
  }

  // Reusable Track Row Builder (Spotify-authentic)
  function buildTrackRow(song, list, index, contextLabel, options = {}) {
    const {
      showAlbum = true,
      showDuration = true,
      showDownload = true,
      showRemoveRecent = false,
      showRemoveFromPlaylist = null,
    } = options;

    const isActive = state.currentTrack && state.currentTrack.id === song.id;
    const isResolving = state.isResolvingId === song.id;
    const liked = isSongLiked(song.id);

    const row = document.createElement('div');
    row.className =
      'group flex items-center gap-3 px-2.5 py-2 rounded-xl cursor-pointer transition-colors sp-card-tap ' +
      (isActive ? 'bg-white/[0.1]' : 'hover:bg-white/[0.06]');
    row.tabIndex = 0;

    // Cover
    const coverWrap = document.createElement('div');
    coverWrap.className = 'relative shrink-0';
    coverWrap.appendChild(createSpThumb(song.thumbnail, song.title, 'w-13 h-13', 'rounded-md'));

    if (isResolving) {
      const mask = document.createElement('div');
      mask.className =
        'absolute inset-0 rounded-md bg-black/60 text-white flex items-center justify-center';
      mask.appendChild(createIcon('loader', 18, 'trove-spin'));
      coverWrap.appendChild(mask);
    } else if (isActive) {
      const mask = document.createElement('div');
      mask.className =
        'absolute inset-0 rounded-md bg-black/50 text-[#1ed760] flex items-center justify-center';
      mask.appendChild(createEqBars(state.isPlaying));
      coverWrap.appendChild(mask);
    }

    // Meta
    const meta = document.createElement('div');
    meta.className = 'flex-1 min-w-0';

    const titleRow = document.createElement('div');
    titleRow.className = 'flex items-center gap-1.5 min-w-0';

    const titleEl = document.createElement('p');
    titleEl.className =
      'text-sm font-bold truncate ' + (isActive ? 'text-[#1ed760]' : 'text-white');
    titleEl.textContent = song.title;
    titleRow.appendChild(titleEl);

    const subEl = document.createElement('p');
    subEl.className = 'text-xs text-[#b3b3b3] truncate mt-0.5';
    const subParts = ['Lagu', song.artist];
    if (showAlbum && song.album) subParts.push(song.album);
    if (song.year) subParts.push(song.year);
    subEl.textContent = subParts.filter(Boolean).join(' • ');

    meta.append(titleRow, subEl);

    // Actions right
    const actions = document.createElement('div');
    actions.className = 'flex items-center gap-1.5 sm:gap-2 shrink-0';

    if (showDuration && song.duration > 0) {
      const dur = document.createElement('span');
      dur.className = 'hidden sm:inline text-xs font-mono text-[#a7a7a7] tabular-nums mr-1';
      dur.textContent = formatDuration(song.duration);
      actions.appendChild(dur);
    }

    actions.appendChild(
      createLikeCircleBtn(
        liked,
        () => {
          const nowLiked = toggleLikeSong(song);
          showToast(nowLiked ? 'Disimpan ke Lagu yang Disukai.' : 'Dihapus dari Lagu yang Disukai.');
          syncMiniPlayer();
          syncNowPlayingControlsState();
          renderMainView();
          if (state.desktopPanelOpen && state.desktopPanelTab === 'queue') {
            renderDesktopSidePanel({ force: true });
          }
        },
        20
      )
    );

    if (showDownload) {
      if (song.download_url) {
        const dl = document.createElement('a');
        dl.href = song.download_url;
        dl.download = buildDownloadFilename(song.title, song.artist);
        dl.target = '_blank';
        dl.rel = 'noopener noreferrer';
        dl.className =
          'w-8 h-8 rounded-full flex items-center justify-center text-[#b3b3b3] hover:text-white hover:bg-white/10 transition-colors';
        dl.setAttribute('aria-label', `Download ${song.title}`);
        dl.title = 'Download lagu';
        dl.appendChild(createIcon('download', 16));
        dl.addEventListener('click', (e) => e.stopPropagation());
        actions.appendChild(dl);
      } else {
        const dlBtn = document.createElement('button');
        dlBtn.type = 'button';
        dlBtn.className =
          'w-8 h-8 rounded-full flex items-center justify-center text-[#b3b3b3] hover:text-white hover:bg-white/10 cursor-pointer transition-colors';
        dlBtn.setAttribute('aria-label', `Download ${song.title}`);
        dlBtn.title = 'Download lagu';
        dlBtn.appendChild(createIcon('download', 16));
        dlBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          triggerDownload(song, list, index);
        });
        actions.appendChild(dlBtn);
      }
    }

    if (showRemoveRecent) {
      const rm = document.createElement('button');
      rm.type = 'button';
      rm.className =
        'w-8 h-8 rounded-full flex items-center justify-center text-[#a7a7a7] hover:text-white hover:bg-white/10 cursor-pointer';
      rm.setAttribute('aria-label', `Hapus ${song.title} dari riwayat`);
      rm.appendChild(createIcon('x', 16));
      rm.addEventListener('click', (e) => {
        e.stopPropagation();
        removeRecentPlay(song.id);
        renderMainView();
      });
      actions.appendChild(rm);
    } else if (showRemoveFromPlaylist) {
      const rm = document.createElement('button');
      rm.type = 'button';
      rm.className =
        'w-8 h-8 rounded-full flex items-center justify-center text-[#a7a7a7] hover:text-rose-400 hover:bg-white/10 cursor-pointer';
      rm.setAttribute('aria-label', `Hapus ${song.title} dari playlist`);
      rm.appendChild(createIcon('trash', 15));
      rm.addEventListener('click', (e) => {
        e.stopPropagation();
        removeSongFromPlaylist(showRemoveFromPlaylist, song.id);
        showToast('Lagu dihapus dari playlist.');
        renderMainView();
      });
      actions.appendChild(rm);
    } else {
      const more = document.createElement('button');
      more.type = 'button';
      more.className =
        'w-8 h-8 rounded-full flex items-center justify-center text-[#b3b3b3] hover:text-white hover:bg-white/10 cursor-pointer';
      more.setAttribute('aria-label', `Opsi untuk ${song.title}`);
      more.appendChild(createIcon('moreVertical', 16));
      more.addEventListener('click', (e) => {
        e.stopPropagation();
        state.trackMenuSong = { song, list, index };
        renderOverlays();
      });
      actions.appendChild(more);
    }

    row.append(coverWrap, meta, actions);

    const activate = () => playTrackFromList(song, list, index, contextLabel);
    row.addEventListener('click', activate);
    row.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        activate();
      }
    });

    return row;
  }

  // Top Header inside Spotify shell
  function buildTopBar(titleText = '', rightNodes = [], filterChips = null) {
    const bar = document.createElement('div');
    bar.className = 'flex items-center justify-between gap-3 px-4 pt-4 pb-2';

    const left = document.createElement('div');
    left.className = 'flex items-center gap-2.5 min-w-0 flex-1 overflow-x-auto no-scrollbar';

    const avatarBtn = document.createElement('button');
    avatarBtn.type = 'button';
    avatarBtn.className =
      'w-8 h-8 rounded-full bg-[#1ed760] text-[#000000] font-extrabold text-xs flex items-center justify-center shrink-0 cursor-pointer hover:scale-105 transition-transform';
    avatarBtn.textContent = 'T';
    avatarBtn.setAttribute('aria-label', 'Buka Profil & Statistik Mendengarkan');
    avatarBtn.title = 'Profil & Statistik';
    avatarBtn.addEventListener('click', () => {
      state.activeModal = 'profile';
      renderOverlays();
    });
    left.appendChild(avatarBtn);

    if (titleText) {
      const h2 = document.createElement('h2');
      h2.className = 'text-xl sm:text-2xl font-extrabold text-white tracking-tight truncate';
      h2.textContent = titleText;
      left.appendChild(h2);
    }

    if (Array.isArray(filterChips)) {
      const chipsWrap = document.createElement('div');
      chipsWrap.className = 'flex items-center gap-2 overflow-x-auto no-scrollbar';
      filterChips.forEach((chip) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className =
          'px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap cursor-pointer transition-colors ' +
          (chip.active
            ? 'bg-[#1ed760] text-[#000000]'
            : 'bg-white/[0.1] text-white hover:bg-white/[0.16]');
        btn.textContent = chip.label;
        btn.addEventListener('click', chip.onClick);
        chipsWrap.appendChild(btn);
      });
      left.appendChild(chipsWrap);
    }

    const right = document.createElement('div');
    right.className = 'flex items-center gap-1.5 shrink-0';

    const mobileEqBtn = document.createElement('button');
    mobileEqBtn.type = 'button';
    mobileEqBtn.className =
      'lg:hidden w-9 h-9 rounded-full flex items-center justify-center cursor-pointer transition-colors ' +
      (state.eqEnabled
        ? 'bg-[#1ed760]/15 text-[#1ed760] border border-[#1ed760]/40'
        : 'text-white/85 hover:text-white hover:bg-white/10');
    mobileEqBtn.setAttribute('aria-label', 'Buka Equalizer Audio');
    mobileEqBtn.title = 'Equalizer Audio';
    mobileEqBtn.appendChild(createIcon('sliders', 18));
    mobileEqBtn.addEventListener('click', () => {
      state.activeModal = 'eq';
      renderOverlays();
    });
    right.appendChild(mobileEqBtn);

    rightNodes.forEach((n) => right.appendChild(n));

    bar.append(left, right);
    return bar;
  }

  // VIEW 1: HOME (Screenshot 3)
  function renderHomeView() {
    const view = document.createElement('div');
    view.className = 'flex flex-col gap-5 pb-6 sp-view-enter';

    const lib = getLibrarySnapshot();

    view.appendChild(
      buildTopBar('', [], [
        {
          label: 'Semua',
          active: state.homeFilter === 'all',
          onClick: () => {
            state.homeFilter = 'all';
            renderMainView();
          },
        },
        {
          label: 'Musik',
          active: state.homeFilter === 'music',
          onClick: () => {
            state.homeFilter = 'music';
            renderMainView();
          },
        },
        {
          label: 'Artis',
          active: state.homeFilter === 'artists',
          onClick: () => {
            state.homeFilter = 'artists';
            renderMainView();
          },
        },
      ])
    );

    const body = document.createElement('div');
    body.className = 'px-4 flex flex-col gap-6';

    // Quick Access 2-Col Grid (Screenshot 3)
    if (state.homeFilter !== 'artists') {
      const quickGrid = document.createElement('div');
      quickGrid.className = 'grid grid-cols-2 md:grid-cols-4 gap-2.5';

      // Tile 1: Lagu yang Disukai
      const likedTile = document.createElement('button');
      likedTile.type = 'button';
      likedTile.className =
        'flex items-center gap-2.5 rounded-md bg-white/[0.08] hover:bg-white/[0.14] overflow-hidden text-left cursor-pointer sp-card-tap';
      likedTile.appendChild(createLikedCover('w-13 h-13', 'rounded-none', 18));
      const likedLbl = document.createElement('span');
      likedLbl.className = 'text-xs font-bold text-white line-clamp-2 pr-2';
      likedLbl.textContent = 'Lagu yang Disukai';
      likedTile.appendChild(likedLbl);
      likedTile.addEventListener('click', () => {
        state.selectedPlaylistId = 'liked';
        state.activeTab = 'playlist';
        renderMainView();
        renderNavBar();
      });
      quickGrid.appendChild(likedTile);

      // User playlists + curated quick mixes up to 8 total (with 4-grid collage!)
      const quickItems = [
        ...lib.playlists.slice(0, 3).map((pl) => ({
          title: pl.name,
          songs: pl.songs || [],
          onClick: () => {
            state.selectedPlaylistId = pl.id;
            state.activeTab = 'playlist';
            renderMainView();
            renderNavBar();
          },
        })),
        ...state.homeMixes.map((mix) => ({
          title: mix.title,
          songs: mix.songs || [],
          onClick: () => {
            if (mix.songs[0]) {
              playTrackFromList(mix.songs[0], mix.songs, 0, mix.title);
            } else {
              runSearch(mix.query, 1);
            }
          },
        })),
      ].slice(0, 7);

      quickItems.forEach((q) => {
        const tile = document.createElement('button');
        tile.type = 'button';
        tile.className =
          'flex items-center gap-2.5 rounded-md bg-white/[0.08] hover:bg-white/[0.14] overflow-hidden text-left cursor-pointer sp-card-tap';
        tile.appendChild(createPlaylistMosaicCover(q.songs, q.title, 'w-13 h-13', 'rounded-none'));
        const lbl = document.createElement('span');
        lbl.className = 'text-xs font-bold text-white line-clamp-2 pr-2';
        lbl.textContent = q.title;
        tile.appendChild(lbl);
        tile.addEventListener('click', q.onClick);
        quickGrid.appendChild(tile);
      });

      body.appendChild(quickGrid);
    }

    // Followed Artists section (if filter === 'artists' or user follows artists)
    if (state.homeFilter === 'artists' || lib.followedArtists.length > 0) {
      const artSec = document.createElement('div');
      artSec.className = 'flex flex-col gap-3';
      const h3 = document.createElement('h3');
      h3.className = 'text-base sm:text-lg font-extrabold text-white';
      h3.textContent = 'Artis yang Kamu Ikuti';
      artSec.appendChild(h3);

      if (lib.followedArtists.length === 0) {
        const empty = document.createElement('p');
        empty.className = 'text-xs sm:text-sm text-[#b3b3b3]';
        empty.textContent =
          'Belum ada artis yang diikuti. Putar lagu dan buka bagian "Tentang artis" untuk mengikuti artis favoritmu.';
        artSec.appendChild(empty);
      } else {
        const artRow = document.createElement('div');
        artRow.className = 'flex items-center gap-4 overflow-x-auto no-scrollbar pb-1';
        lib.followedArtists.forEach((art) => {
          const card = document.createElement('button');
          card.type = 'button';
          card.className = 'flex flex-col items-center gap-2 shrink-0 w-24 cursor-pointer group';
          const img = createSpThumb(art.image, art.name, 'w-20 h-20', 'rounded-full');
          img.classList.add('group-hover:scale-105', 'transition-transform');
          const name = document.createElement('span');
          name.className = 'text-xs font-bold text-white truncate w-full text-center';
          name.textContent = art.name;
          card.append(img, name);
          card.addEventListener('click', () => openArtistModal(art.name, art.image));
          artRow.appendChild(card);
        });
        artSec.appendChild(artRow);
      }
      body.appendChild(artSec);
    }

    // "Sering kamu putar baru-baru ini" (Screenshot 3)
    if (state.homeFilter !== 'artists' && lib.recentPlayed.length > 0) {
      const recSec = document.createElement('div');
      recSec.className = 'flex flex-col gap-2';
      const head = document.createElement('div');
      head.className = 'flex items-center justify-between';
      const h3 = document.createElement('h3');
      h3.className = 'text-lg sm:text-xl font-extrabold text-white tracking-tight';
      h3.textContent = 'Sering kamu putar baru-baru ini';
      head.appendChild(h3);
      recSec.appendChild(head);

      const listWrap = document.createElement('div');
      listWrap.className = 'flex flex-col gap-0.5';
      lib.recentPlayed.slice(0, 6).forEach((song, idx) => {
        listWrap.appendChild(
          buildTrackRow(song, lib.recentPlayed, idx, 'Baru Diputar', {
            showAlbum: false,
            showDuration: true,
            showDownload: true,
          })
        );
      });
      recSec.appendChild(listWrap);
      body.appendChild(recSec);
    }

    // Real API Mixes Shelf ("Dibuat Untukmu / Pilihan Musik")
    if (state.homeFilter !== 'artists') {
      const mixSec = document.createElement('div');
      mixSec.className = 'flex flex-col gap-3';
      const h3 = document.createElement('h3');
      h3.className = 'text-lg sm:text-xl font-extrabold text-white tracking-tight';
      h3.textContent = 'Jelajahi Pilihan Musik';
      mixSec.appendChild(h3);

      if (state.homeMixesLoading && state.homeMixes.length === 0) {
        const skelGrid = document.createElement('div');
        skelGrid.className = 'grid grid-cols-2 sm:grid-cols-4 gap-3';
        for (let i = 0; i < 4; i++) {
          const c = document.createElement('div');
          c.className = 'rounded-xl bg-[#181818] p-3 flex flex-col gap-2.5';
          const img = document.createElement('div');
          img.className = 'w-full aspect-square rounded-lg sp-skeleton';
          const t = document.createElement('div');
          t.className = 'h-3.5 w-3/4 rounded sp-skeleton';
          const s = document.createElement('div');
          s.className = 'h-3 w-1/2 rounded sp-skeleton';
          c.append(img, t, s);
          skelGrid.appendChild(c);
        }
        mixSec.appendChild(skelGrid);
      } else if (state.homeMixes.length > 0) {
        const mixGrid = document.createElement('div');
        mixGrid.className = 'grid grid-cols-2 sm:grid-cols-4 gap-3';
        state.homeMixes.forEach((mix) => {
          const card = document.createElement('button');
          card.type = 'button';
          card.className =
            'group rounded-xl bg-[#181818] hover:bg-[#242424] p-3 flex flex-col gap-2.5 text-left cursor-pointer transition-colors sp-card-tap';

          const coverHolder = document.createElement('div');
          coverHolder.className = 'relative w-full aspect-square';
          coverHolder.appendChild(
            createPlaylistMosaicCover(mix.songs, mix.title, 'w-full h-full', 'rounded-lg')
          );

          const playBadge = document.createElement('span');
          playBadge.className =
            'absolute bottom-2 right-2 w-10 h-10 rounded-full bg-[#1ed760] text-[#000000] flex items-center justify-center shadow-lg opacity-95 group-hover:scale-105 transition-transform';
          playBadge.appendChild(createIcon('play', 18));
          coverHolder.appendChild(playBadge);

          const title = document.createElement('p');
          title.className = 'text-xs sm:text-sm font-extrabold text-white truncate w-full';
          title.textContent = mix.title;
          const sub = document.createElement('p');
          sub.className = 'text-[11px] text-[#b3b3b3] line-clamp-2';
          sub.textContent = mix.subtitle;

          card.append(coverHolder, title, sub);
          card.addEventListener('click', () => {
            if (mix.songs[0]) {
              playTrackFromList(mix.songs[0], mix.songs, 0, mix.title);
            } else {
              runSearch(mix.query, 1);
            }
          });
          mixGrid.appendChild(card);
        });
        mixSec.appendChild(mixGrid);
      }
      body.appendChild(mixSec);
    }

    view.appendChild(body);
    return view;
  }

  // VIEW 2: CARI / SEARCH (Screenshots 1 & 5)
  function renderSearchView() {
    const view = document.createElement('div');
    view.className = 'flex flex-col gap-4 pb-6 sp-view-enter';

    view.appendChild(buildTopBar('Cari'));

    // Search Form (White Spotify pill style on Cari)
    const searchWrap = document.createElement('div');
    searchWrap.className = 'px-4';

    const form = document.createElement('form');
    form.className = 'flex items-center gap-2';
    form.noValidate = true;

    const pill = document.createElement('div');
    pill.className =
      'flex-1 flex items-center gap-2.5 px-3.5 min-h-[46px] rounded-xl bg-white text-[#121212] shadow-sm focus-within:ring-2 focus-within:ring-[#1ed760]';
    pill.appendChild(createIcon('search', 19, 'text-[#121212] shrink-0'));

    const input = document.createElement('input');
    input.id = 'sp-music-search-input';
    input.type = 'text';
    input.required = true;
    input.autocomplete = 'off';
    input.spellcheck = false;
    input.placeholder = 'Apa yang ingin kamu dengarkan?';
    input.value = state.query;
    input.className =
      'flex-1 min-w-0 bg-transparent text-sm sm:text-base font-bold text-[#121212] placeholder:text-[#52525b] focus:outline-none';

    const clearBtn = document.createElement('button');
    clearBtn.type = 'button';
    clearBtn.className =
      'p-1 rounded-full text-[#52525b] hover:text-[#121212] hover:bg-black/10 cursor-pointer ' +
      (state.query ? '' : 'hidden');
    clearBtn.setAttribute('aria-label', 'Bersihkan pencarian');
    clearBtn.appendChild(createIcon('x', 16));
    clearBtn.addEventListener('click', () => {
      input.value = '';
      state.query = '';
      state.hasSearched = false;
      state.songs = [];
      state.searchError = '';
      clearBtn.classList.add('hidden');
      renderMainView();
      setTimeout(() => document.getElementById('sp-music-search-input')?.focus(), 20);
    });

    input.addEventListener('input', () => {
      clearBtn.classList.toggle('hidden', !input.value.trim());
    });

    pill.append(input, clearBtn);

    const submitBtn = document.createElement('button');
    submitBtn.type = 'submit';
    submitBtn.disabled = state.isSearching;
    submitBtn.className =
      'min-h-[46px] px-5 rounded-xl bg-[#1ed760] hover:bg-[#1fdf64] text-[#000000] font-extrabold text-sm cursor-pointer shrink-0 transition-transform active:scale-95 disabled:opacity-60';
    submitBtn.textContent = state.isSearching ? 'Mencari...' : 'Cari';

    form.append(pill, submitBtn);
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      runSearch(input.value, 1);
    });

    searchWrap.appendChild(form);
    view.appendChild(searchWrap);

    const body = document.createElement('div');
    body.className = 'px-4 flex flex-col gap-5';

    if (state.isSearching) {
      body.appendChild(createSearchSkeletonRows(7));
    } else if (state.searchError) {
      const errCard = document.createElement('div');
      errCard.className =
        'rounded-2xl bg-[#1e1e1e] border border-rose-500/35 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4';
      const left = document.createElement('div');
      left.className = 'flex items-start gap-3';
      left.appendChild(createIcon('alert', 22, 'text-rose-400 shrink-0 mt-0.5'));
      const txtCol = document.createElement('div');
      const t = document.createElement('p');
      t.className = 'text-sm sm:text-base font-extrabold text-white';
      t.textContent = 'Gagal mencari lagu. Coba lagi.';
      const sub = document.createElement('p');
      sub.className = 'text-xs text-[#b3b3b3] mt-0.5';
      sub.textContent = 'Periksa koneksi internet Anda lalu coba ulangi pencarian.';
      txtCol.append(t, sub);
      left.appendChild(txtCol);

      const retryBtn = document.createElement('button');
      retryBtn.type = 'button';
      retryBtn.className =
        'px-4 py-2.5 rounded-full bg-[#1ed760] hover:bg-[#1fdf64] text-[#000000] text-xs font-extrabold cursor-pointer shrink-0';
      retryBtn.textContent = 'Coba Lagi';
      retryBtn.addEventListener('click', () => runSearch(state.query, state.page));
      errCard.append(left, retryBtn);
      body.appendChild(errCard);
    } else if (!state.hasSearched) {
      const lib = getLibrarySnapshot();

      // "Baru Diputar" (Screenshot 1)
      if (lib.recentPlayed.length > 0) {
        const recSec = document.createElement('div');
        recSec.className = 'flex flex-col gap-2';
        const h3 = document.createElement('h3');
        h3.className = 'text-base sm:text-lg font-extrabold text-white';
        h3.textContent = 'Baru Diputar';
        recSec.appendChild(h3);

        lib.recentPlayed.slice(0, 6).forEach((song, idx) => {
          recSec.appendChild(
            buildTrackRow(song, lib.recentPlayed, idx, 'Baru Diputar', {
              showAlbum: false,
              showDuration: false,
              showDownload: false,
              showRemoveRecent: true,
            })
          );
        });
        body.appendChild(recSec);
      }

      // "Jelajahi semua" Browse Genre Grid (Screenshot 5)
      const browseSec = document.createElement('div');
      browseSec.className = 'flex flex-col gap-3';
      const h3 = document.createElement('h3');
      h3.className = 'text-base sm:text-lg font-extrabold text-white';
      h3.textContent = 'Jelajahi semua';
      browseSec.appendChild(h3);

      const grid = document.createElement('div');
      grid.className = 'grid grid-cols-2 sm:grid-cols-4 gap-3';
      BROWSE_CATEGORIES.forEach((cat, idx) => {
        const mixMatch = state.homeMixes[idx % Math.max(1, state.homeMixes.length)];
        const thumbUrl = mixMatch?.cover || '';
        const tile = document.createElement('button');
        tile.type = 'button';
        tile.className =
          'sp-browse-tile relative h-24 sm:h-28 rounded-xl p-3 text-left overflow-hidden cursor-pointer sp-card-tap';
        tile.style.backgroundColor = cat.color;

        const lbl = document.createElement('span');
        lbl.className = 'relative z-10 text-sm sm:text-base font-extrabold text-white leading-tight block max-w-[75%]';
        lbl.textContent = cat.label;
        tile.appendChild(lbl);

        const artBox = createSpThumb(thumbUrl, cat.label, 'w-16 h-16', 'rounded-md');
        artBox.classList.add('sp-browse-tile-art', 'absolute', 'bottom-0', 'right-0');
        tile.appendChild(artBox);

        tile.addEventListener('click', () => runSearch(cat.query, 1));
        grid.appendChild(tile);
      });
      browseSec.appendChild(grid);
      body.appendChild(browseSec);
    } else if (state.songs.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'rounded-2xl bg-[#181818] p-8 text-center flex flex-col items-center gap-2';
      empty.appendChild(createIcon('search', 28, 'text-[#727272]'));
      const t = document.createElement('p');
      t.className = 'text-base font-extrabold text-white';
      t.textContent = `Tidak ada hasil untuk "${state.query}"`;
      const s = document.createElement('p');
      s.className = 'text-xs text-[#b3b3b3]';
      s.textContent = 'Pastikan ejaan sudah benar atau coba kata kunci lagu/artis lain.';
      empty.append(t, s);
      body.appendChild(empty);
    } else {
      // Unique Artists extracted from search results (clickable for Artist Info!)
      const artistNames = [];
      const artistThumbs = new Map();
      state.songs.forEach((s) => {
        splitArtistNames(s.artist).forEach((name) => {
          if (!artistThumbs.has(name.toLowerCase())) {
            artistThumbs.set(name.toLowerCase(), s.thumbnail || '');
            artistNames.push(name);
          }
        });
      });

      if (artistNames.length > 0) {
        const artStrip = document.createElement('div');
        artStrip.className = 'flex items-center gap-2 overflow-x-auto no-scrollbar pb-1';
        artistNames.slice(0, 6).forEach((name) => {
          const pillBtn = document.createElement('button');
          pillBtn.type = 'button';
          pillBtn.className =
            'inline-flex items-center gap-2 pl-1.5 pr-3 py-1 rounded-full bg-[#242424] hover:bg-[#2f2f2f] text-xs font-bold text-white shrink-0 cursor-pointer transition-colors';
          pillBtn.appendChild(
            createSpThumb(artistThumbs.get(name.toLowerCase()) || '', name, 'w-6 h-6', 'rounded-full')
          );
          const span = document.createElement('span');
          span.textContent = name;
          pillBtn.appendChild(span);
          pillBtn.addEventListener('click', () =>
            openArtistModal(name, artistThumbs.get(name.toLowerCase()) || '')
          );
          artStrip.appendChild(pillBtn);
        });
        body.appendChild(artStrip);
      }

      // Results list
      const listWrap = document.createElement('div');
      listWrap.className = 'flex flex-col gap-0.5';
      state.songs.forEach((song, idx) => {
        listWrap.appendChild(
          buildTrackRow(song, state.songs, idx, `Pencarian "${state.query}"`, {
            showAlbum: true,
            showDuration: true,
            showDownload: true,
          })
        );
      });
      body.appendChild(listWrap);

      // Pagination
      if (state.page > 1 || state.songs.length >= DEFAULT_LIMIT) {
        const pag = document.createElement('div');
        pag.className = 'flex items-center justify-between pt-2';

        const prev = document.createElement('button');
        prev.type = 'button';
        prev.disabled = state.page <= 1;
        prev.className =
          'inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#242424] hover:bg-[#2f2f2f] text-xs font-bold text-white cursor-pointer disabled:opacity-40';
        prev.appendChild(createIcon('chevronLeft', 15));
        const pt = document.createElement('span');
        pt.textContent = 'Sebelumnya';
        prev.appendChild(pt);
        prev.addEventListener('click', () => {
          if (state.page > 1) runSearch(state.query, state.page - 1);
        });

        const pageLbl = document.createElement('span');
        pageLbl.className = 'text-xs font-bold text-[#b3b3b3] tabular-nums';
        pageLbl.textContent = `Halaman ${state.page}`;

        const next = document.createElement('button');
        next.type = 'button';
        next.disabled = state.songs.length < DEFAULT_LIMIT;
        next.className =
          'inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#242424] hover:bg-[#2f2f2f] text-xs font-bold text-white cursor-pointer disabled:opacity-40';
        const nt = document.createElement('span');
        nt.textContent = 'Berikutnya';
        next.append(nt, createIcon('chevronRight', 15));
        next.addEventListener('click', () => {
          if (state.songs.length >= DEFAULT_LIMIT) runSearch(state.query, state.page + 1);
        });

        pag.append(prev, pageLbl, next);
        body.appendChild(pag);
      }
    }

    view.appendChild(body);
    return view;
  }

  // VIEW 3: KOLEKSI KAMU (Screenshot 2)
  function renderLibraryView() {
    const view = document.createElement('div');
    view.className = 'flex flex-col gap-3 pb-6 sp-view-enter';

    const lib = getLibrarySnapshot();

    const searchIconBtn = document.createElement('button');
    searchIconBtn.type = 'button';
    searchIconBtn.className =
      'w-9 h-9 rounded-full flex items-center justify-center text-white hover:bg-white/10 cursor-pointer';
    searchIconBtn.setAttribute('aria-label', 'Cari lagu');
    searchIconBtn.appendChild(createIcon('search', 20));
    searchIconBtn.addEventListener('click', () => {
      state.activeTab = 'search';
      renderMainView();
      renderNavBar();
    });

    const addPlBtn = document.createElement('button');
    addPlBtn.type = 'button';
    addPlBtn.className =
      'w-9 h-9 rounded-full flex items-center justify-center text-white hover:bg-white/10 cursor-pointer';
    addPlBtn.setAttribute('aria-label', 'Buat playlist baru');
    addPlBtn.appendChild(createIcon('plus', 22));
    addPlBtn.addEventListener('click', () => {
      state.activeModal = 'create-playlist';
      renderOverlays();
    });

    view.appendChild(buildTopBar('Koleksi Kamu', [searchIconBtn, addPlBtn]));

    // Filter chips
    const filterBar = document.createElement('div');
    filterBar.className = 'px-4 flex items-center gap-2 overflow-x-auto no-scrollbar';
    [
      { id: 'all', label: 'Semua' },
      { id: 'playlists', label: 'Playlist' },
      { id: 'artists', label: 'Artis' },
    ].forEach((f) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className =
        'px-3.5 py-1.5 rounded-full text-xs font-bold cursor-pointer transition-colors ' +
        (state.libraryFilter === f.id
          ? 'bg-[#1ed760] text-[#000000]'
          : 'bg-[#242424] text-white hover:bg-[#2f2f2f]');
      btn.textContent = f.label;
      btn.addEventListener('click', () => {
        state.libraryFilter = f.id;
        renderMainView();
      });
      filterBar.appendChild(btn);
    });
    view.appendChild(filterBar);

    // Sort & Layout row
    const sortRow = document.createElement('div');
    sortRow.className = 'px-4 flex items-center justify-between pt-1';

    const sortBtn = document.createElement('button');
    sortBtn.type = 'button';
    sortBtn.className =
      'inline-flex items-center gap-1.5 text-xs font-bold text-[#b3b3b3] hover:text-white cursor-pointer';
    sortBtn.appendChild(createIcon('arrowDown', 13));
    const sortTxt = document.createElement('span');
    sortTxt.textContent = state.librarySort === 'recent' ? 'Terakhir' : 'A - Z';
    sortBtn.appendChild(sortTxt);
    sortBtn.addEventListener('click', () => {
      state.librarySort = state.librarySort === 'recent' ? 'az' : 'recent';
      renderMainView();
    });

    const viewToggleBtn = document.createElement('button');
    viewToggleBtn.type = 'button';
    viewToggleBtn.className =
      'p-1.5 rounded-lg text-[#b3b3b3] hover:text-white hover:bg-white/10 cursor-pointer';
    viewToggleBtn.setAttribute('aria-label', 'Ubah tampilan daftar atau kotak');
    viewToggleBtn.appendChild(createIcon(state.libraryGrid ? 'listMusic' : 'grid', 17));
    viewToggleBtn.addEventListener('click', () => {
      state.libraryGrid = !state.libraryGrid;
      renderMainView();
    });

    sortRow.append(sortBtn, viewToggleBtn);
    view.appendChild(sortRow);

    // Library entries
    const entries = [];
    if (state.libraryFilter !== 'artists') {
      entries.push({
        kind: 'liked',
        title: 'Lagu yang Disukai',
        subtitle: `📌 Playlist • ${lib.likedSongs.length} lagu`,
        onClick: () => {
          state.selectedPlaylistId = 'liked';
          state.activeTab = 'playlist';
          renderMainView();
          renderNavBar();
        },
      });
      let pls = [...lib.playlists];
      if (state.librarySort === 'az') {
        pls.sort((a, b) => a.name.localeCompare(b.name));
      }
      pls.forEach((pl) => {
        entries.push({
          kind: 'playlist',
          title: pl.name,
          subtitle: `Playlist • ${pl.songs.length} lagu`,
          songs: pl.songs || [],
          onClick: () => {
            state.selectedPlaylistId = pl.id;
            state.activeTab = 'playlist';
            renderMainView();
            renderNavBar();
          },
        });
      });
    }

    if (state.libraryFilter !== 'playlists') {
      let arts = [...lib.followedArtists];
      if (state.librarySort === 'az') {
        arts.sort((a, b) => a.name.localeCompare(b.name));
      }
      arts.forEach((art) => {
        entries.push({
          kind: 'artist',
          title: art.name,
          subtitle: art.genre ? `Artis • ${art.genre}` : 'Artis',
          cover: art.image || '',
          onClick: () => openArtistModal(art.name, art.image),
        });
      });
    }

    const listContainer = document.createElement('div');
    listContainer.className = state.libraryGrid
      ? 'px-4 grid grid-cols-2 sm:grid-cols-4 gap-3'
      : 'px-4 flex flex-col gap-1';

    entries.forEach((item) => {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = state.libraryGrid
        ? 'flex flex-col gap-2 p-2.5 rounded-xl bg-[#181818] hover:bg-[#242424] text-left cursor-pointer sp-card-tap'
        : 'flex items-center gap-3 p-2 rounded-xl hover:bg-white/[0.06] text-left cursor-pointer sp-card-tap';

      const thumbSize = state.libraryGrid ? 'w-full aspect-square' : 'w-14 h-14';
      const rounded = item.kind === 'artist' ? 'rounded-full' : 'rounded-md';
      const thumb =
        item.kind === 'liked'
          ? createLikedCover(thumbSize, rounded, state.libraryGrid ? 32 : 22)
          : item.kind === 'playlist'
            ? createPlaylistMosaicCover(item.songs, item.title, thumbSize, rounded)
            : createSpThumb(item.cover, item.title, thumbSize, rounded);

      const meta = document.createElement('div');
      meta.className = 'min-w-0 flex-1';
      const t = document.createElement('p');
      t.className = 'text-sm font-bold text-white truncate';
      t.textContent = item.title;
      const s = document.createElement('p');
      s.className = 'text-xs text-[#b3b3b3] truncate mt-0.5';
      s.textContent = item.subtitle;
      meta.append(t, s);

      card.append(thumb, meta);
      card.addEventListener('click', item.onClick);
      listContainer.appendChild(card);
    });

    view.appendChild(listContainer);
    return view;
  }

  // VIEW 4: PLAYLIST DETAIL (Liked Songs or Custom Playlist)
  function renderPlaylistDetailView() {
    const view = document.createElement('div');
    view.className = 'flex flex-col gap-4 pb-6 sp-view-enter';

    const lib = getLibrarySnapshot();
    const isLikedList = state.selectedPlaylistId === 'liked';
    const playlist = isLikedList
      ? {
          id: 'liked',
          name: 'Lagu yang Disukai',
          description: 'Semua lagu yang kamu tandai dengan suka.',
          songs: lib.likedSongs,
        }
      : lib.playlists.find((p) => p.id === state.selectedPlaylistId);

    if (!playlist) {
      state.activeTab = 'library';
      return renderLibraryView();
    }

    // Header gradient
    const headerBox = document.createElement('div');
    headerBox.className = 'p-4 sm:p-6 flex flex-col gap-4';
    headerBox.style.background = isLikedList
      ? 'linear-gradient(180deg, #4b2be0 0%, rgba(18,18,18,0) 100%)'
      : 'linear-gradient(180deg, #2e3f52 0%, rgba(18,18,18,0) 100%)';

    const backBtn = document.createElement('button');
    backBtn.type = 'button';
    backBtn.className =
      'self-start inline-flex items-center gap-1.5 text-xs font-bold text-white/90 hover:text-white cursor-pointer';
    backBtn.appendChild(createIcon('arrowLeft', 18));
    const bt = document.createElement('span');
    bt.textContent = 'Koleksi Kamu';
    backBtn.appendChild(bt);
    backBtn.addEventListener('click', () => {
      state.activeTab = 'library';
      renderMainView();
      renderNavBar();
    });

    const heroRow = document.createElement('div');
    heroRow.className = 'flex items-end gap-4';
    heroRow.appendChild(
      isLikedList
        ? createLikedCover('w-24 h-24 sm:w-32 sm:h-32', 'rounded-xl shadow-2xl', 40)
        : createPlaylistMosaicCover(
            playlist.songs,
            playlist.name,
            'w-24 h-24 sm:w-32 sm:h-32',
            'rounded-xl shadow-2xl'
          )
    );

    const info = document.createElement('div');
    info.className = 'min-w-0 flex-1';
    const tag = document.createElement('p');
    tag.className = 'text-[11px] font-bold uppercase tracking-wider text-white/80';
    tag.textContent = 'Playlist';
    const title = document.createElement('h2');
    title.className = 'text-xl sm:text-3xl font-extrabold text-white truncate mt-1';
    title.textContent = playlist.name;
    const sub = document.createElement('p');
    sub.className = 'text-xs text-[#d4d4d8] mt-1';
    sub.textContent = `${playlist.songs.length} lagu${playlist.description ? ` • ${playlist.description}` : ''}`;
    info.append(tag, title, sub);
    heroRow.appendChild(info);

    const ctrlRow = document.createElement('div');
    ctrlRow.className = 'flex items-center justify-between gap-3 pt-1';

    const leftCtrls = document.createElement('div');
    leftCtrls.className = 'flex items-center gap-2';
    if (!isLikedList) {
      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className =
        'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/10 hover:bg-rose-500/30 text-xs font-bold text-white cursor-pointer';
      delBtn.appendChild(createIcon('trash', 14));
      const dt = document.createElement('span');
      dt.textContent = 'Hapus Playlist';
      delBtn.appendChild(dt);
      delBtn.addEventListener('click', () => {
        deleteUserPlaylist(playlist.id);
        showToast(`Playlist "${playlist.name}" dihapus.`);
        state.activeTab = 'library';
        renderMainView();
        renderNavBar();
      });
      leftCtrls.appendChild(delBtn);
    }

    const playAllBtn = document.createElement('button');
    playAllBtn.type = 'button';
    playAllBtn.disabled = playlist.songs.length === 0;
    playAllBtn.className =
      'w-12 h-12 rounded-full bg-[#1ed760] hover:bg-[#1fdf64] text-[#000000] flex items-center justify-center shadow-lg cursor-pointer disabled:opacity-40 transition-transform active:scale-95';
    playAllBtn.setAttribute('aria-label', 'Putar playlist');
    playAllBtn.appendChild(createIcon('play', 22));
    playAllBtn.addEventListener('click', () => {
      if (playlist.songs[0]) {
        playTrackFromList(playlist.songs[0], playlist.songs, 0, playlist.name);
      }
    });

    ctrlRow.append(leftCtrls, playAllBtn);
    headerBox.append(backBtn, heroRow, ctrlRow);
    view.appendChild(headerBox);

    const listWrap = document.createElement('div');
    listWrap.className = 'px-4 flex flex-col gap-1';

    if (playlist.songs.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'text-sm text-[#b3b3b3] py-6 text-center';
      empty.textContent = isLikedList
        ? 'Belum ada lagu yang disukai. Ketuk ikon + pada lagu mana saja untuk menyimpannya di sini.'
        : 'Playlist masih kosong. Gunakan menu ⋮ pada lagu hasil pencarian untuk menambahkannya ke playlist ini.';
      listWrap.appendChild(empty);
    } else {
      playlist.songs.forEach((song, idx) => {
        listWrap.appendChild(
          buildTrackRow(song, playlist.songs, idx, playlist.name, {
            showAlbum: true,
            showDuration: true,
            showDownload: true,
            showRemoveFromPlaylist: isLikedList ? null : playlist.id,
          })
        );
      });
    }

    view.appendChild(listWrap);
    return view;
  }

  function renderMainView() {
    mainContent.innerHTML = '';
    if (state.activeTab === 'search') {
      mainContent.appendChild(renderSearchView());
    } else if (state.activeTab === 'library') {
      mainContent.appendChild(renderLibraryView());
    } else if (state.activeTab === 'playlist') {
      mainContent.appendChild(renderPlaylistDetailView());
    } else {
      mainContent.appendChild(renderHomeView());
    }
  }

  // =========================================================================
  // NOW PLAYING FULLSCREEN SHEET (Screenshots 4, 6, 7, 8)
  // =========================================================================

  function renderLyricsCardIntoSlot() {
    if (!npRefs?.lyricsSlot) return;
    const slot = npRefs.lyricsSlot;
    slot.innerHTML = '';

    const card = document.createElement('div');
    card.className = 'rounded-2xl p-4 sm:p-5 flex flex-col gap-3.5 border border-white/10';
    card.style.backgroundColor = 'rgba(255, 255, 255, 0.08)';

    const topRow = document.createElement('div');
    topRow.className = 'flex items-center justify-between gap-2';
    const heading = document.createElement('h3');
    heading.className = 'text-sm sm:text-base font-extrabold text-white';
    heading.textContent = 'Pratinjau lirik';

    const statusLabel = document.createElement('span');
    statusLabel.className = 'text-[11px] font-bold text-white/75';
    statusLabel.textContent =
      state.lyricsData?.status === 'synced'
        ? 'Sinkron Real-Time'
        : state.lyricsData?.status === 'plain'
          ? 'Lirik Teks'
          : 'LRCLIB';
    topRow.append(heading, statusLabel);
    card.appendChild(topRow);

    if (state.lyricsLoading) {
      for (let i = 0; i < 4; i++) {
        const lineSkel = document.createElement('div');
        lineSkel.className = 'h-5 rounded bg-white/15 animate-pulse';
        lineSkel.style.width = `${78 - i * 11}%`;
        card.appendChild(lineSkel);
      }
      slot.appendChild(card);
      return;
    }

    const res = state.lyricsData;
    const translations = getSpTranslatedLines();
    if (!res || res.status === 'unavailable') {
      const msg = document.createElement('p');
      msg.className = 'text-sm text-white/75 font-medium';
      msg.textContent = 'Lirik untuk lagu ini belum tersedia, tetapi kamu bisa membuka Makna Lagu.';
      card.appendChild(msg);
      const actRow = document.createElement('div');
      actRow.className = 'flex flex-wrap items-center gap-2';
      const meaningBtn = document.createElement('button');
      meaningBtn.type = 'button';
      meaningBtn.className =
        'px-4 py-2 rounded-full bg-white text-[#121212] hover:bg-white/90 text-xs font-extrabold cursor-pointer transition-transform active:scale-95 inline-flex items-center gap-1.5';
      meaningBtn.appendChild(createIcon('bookOpen', 14));
      const mt = document.createElement('span');
      mt.textContent = 'Makna Lagu';
      meaningBtn.appendChild(mt);
      meaningBtn.addEventListener('click', () => {
        state.lyricsViewTab = 'meaning';
        state.fullLyricsOpen = true;
        renderFullLyricsOverlay();
        ensureSpSongMeaning(false);
      });
      actRow.appendChild(meaningBtn);
      card.appendChild(actRow);
      slot.appendChild(card);
      return;
    }

    if (res.status === 'instrumental') {
      const msg = document.createElement('p');
      msg.className = 'text-sm text-white/80 font-semibold';
      msg.textContent = 'Lagu ini merupakan trek instrumental tanpa lirik.';
      card.appendChild(msg);
      slot.appendChild(card);
      return;
    }

    const previewBox = document.createElement('div');
    previewBox.className = 'sp-lyric-preview-window max-h-[196px] overflow-y-auto flex flex-col gap-2 py-2 px-0.5';
    npRefs.lyricPreviewLines = previewBox;
    npRefs.previewLineEls = [];

    if (res.status === 'synced') {
      res.lines.forEach((lineObj, i) => {
        const lineState = getSpLyricStateAttr(i, state.activeLyricIndex);
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.dataset.lyricState = lineState;
        btn.className =
          'sp-lyric-line text-left text-base sm:text-lg font-extrabold leading-snug cursor-pointer flex flex-col gap-0.5';

        const mainSpan = document.createElement('span');
        mainSpan.textContent = lineObj.text;
        btn.appendChild(mainSpan);

        const tr = translations[i];
        if (tr && tr.trim()) {
          const subSpan = document.createElement('span');
          subSpan.className =
            'trove-lyric-sub text-xs sm:text-[13px] font-semibold leading-snug ' +
            (lineState === 'active' ? 'text-white/95' : 'text-white/55');
          subSpan.textContent = tr;
          btn.appendChild(subSpan);
        }

        btn.addEventListener('click', () => {
          if (audio.readyState >= 1) {
            audio.currentTime = lineObj.time;
            if (audio.paused) audio.play().catch(() => {});
          }
        });
        npRefs.previewLineEls.push(btn);
        previewBox.appendChild(btn);
      });
      queueMicrotask(() => updateLiveLyricsHighlight());
    } else {
      res.plainLines.slice(0, 6).forEach((line, i) => {
        const row = document.createElement('div');
        row.className = 'flex flex-col gap-0.5';
        const p = document.createElement('p');
        p.className = 'text-base sm:text-lg font-extrabold text-white/90 leading-snug';
        p.textContent = line;
        row.appendChild(p);
        const tr = translations[i];
        if (line.trim() && tr && tr.trim()) {
          const sub = document.createElement('p');
          sub.className = 'trove-lyric-sub text-xs sm:text-[13px] font-semibold text-white/60';
          sub.textContent = tr;
          row.appendChild(sub);
        }
        previewBox.appendChild(row);
      });
    }

    const actions = document.createElement('div');
    actions.className = 'flex flex-wrap items-center gap-2 pt-1';

    const expandBtn = document.createElement('button');
    expandBtn.type = 'button';
    expandBtn.className =
      'px-4 py-2 rounded-full bg-white text-[#121212] hover:bg-white/90 text-xs font-extrabold cursor-pointer transition-transform active:scale-95';
    expandBtn.textContent = 'Tampilkan lirik';
    expandBtn.addEventListener('click', () => {
      state.lyricsViewTab = 'lyrics';
      state.fullLyricsOpen = true;
      renderFullLyricsOverlay();
    });

    const meaningBtn = document.createElement('button');
    meaningBtn.type = 'button';
    meaningBtn.className =
      'px-4 py-2 rounded-full bg-white/14 hover:bg-white/22 text-white text-xs font-extrabold cursor-pointer transition-transform active:scale-95 inline-flex items-center gap-1.5';
    meaningBtn.appendChild(createIcon('bookOpen', 14));
    const mSpan = document.createElement('span');
    mSpan.textContent = 'Makna Lagu';
    meaningBtn.appendChild(mSpan);
    meaningBtn.addEventListener('click', () => {
      state.lyricsViewTab = 'meaning';
      state.fullLyricsOpen = true;
      renderFullLyricsOverlay();
      ensureSpSongMeaning(false);
    });

    actions.append(expandBtn, meaningBtn);
    card.append(previewBox, actions);
    slot.appendChild(card);
  }

  function renderArtistCardIntoSlot() {
    if (!npRefs?.artistSlot) return;
    const slot = npRefs.artistSlot;
    slot.innerHTML = '';

    const track = state.currentTrack;
    if (!track) return;
    const primaryName = getPrimaryArtistName(track.artist) || track.artist;

    const card = document.createElement('div');
    card.className = 'rounded-2xl overflow-hidden bg-[#202020] border border-white/10';

    if (state.artistLoading) {
      const skelBanner = document.createElement('div');
      skelBanner.className = 'h-44 w-full sp-skeleton';
      const skelBody = document.createElement('div');
      skelBody.className = 'p-4 flex flex-col gap-2.5';
      const l1 = document.createElement('div');
      l1.className = 'h-5 w-1/2 rounded sp-skeleton';
      const l2 = document.createElement('div');
      l2.className = 'h-3.5 w-full rounded sp-skeleton';
      const l3 = document.createElement('div');
      l3.className = 'h-3.5 w-4/5 rounded sp-skeleton';
      skelBody.append(l1, l2, l3);
      card.append(skelBanner, skelBody);
      slot.appendChild(card);
      return;
    }

    const prof = state.artistProfile || {
      name: primaryName,
      image: track.thumbnail,
      description: '',
      extract: '',
      genre: '',
      topSongs: [],
    };

    // Hero Photo Banner ("Tentang artis" overlay at top-left, exact Screenshot 7!)
    const banner = document.createElement('div');
    banner.className = 'relative h-48 sm:h-56 w-full bg-[#282828] overflow-hidden cursor-pointer';
    const imgSrc = prof.image || track.thumbnail;
    if (imgSrc) {
      const img = document.createElement('img');
      img.src = imgSrc;
      img.alt = prof.name;
      img.referrerPolicy = 'no-referrer';
      img.className = 'w-full h-full object-cover';
      banner.appendChild(img);
    }
    const scrim = document.createElement('div');
    scrim.className =
      'absolute inset-0 bg-gradient-to-b from-black/60 via-transparent to-[#202020]';
    const bannerLabel = document.createElement('span');
    bannerLabel.className = 'absolute top-3.5 left-4 text-sm font-extrabold text-white drop-shadow';
    bannerLabel.textContent = 'Tentang artis';
    banner.append(scrim, bannerLabel);
    banner.addEventListener('click', () => openArtistModal(prof.name, imgSrc));

    const body = document.createElement('div');
    body.className = 'p-4 flex flex-col gap-3';

    const topRow = document.createElement('div');
    topRow.className = 'flex items-center justify-between gap-3';

    const nameCol = document.createElement('div');
    nameCol.className = 'min-w-0 flex-1';
    const nameLine = document.createElement('button');
    nameLine.type = 'button';
    nameLine.className = 'flex items-center gap-1.5 text-left cursor-pointer group';
    const aName = document.createElement('span');
    aName.className = 'text-lg sm:text-xl font-extrabold text-white group-hover:underline truncate';
    aName.textContent = prof.name;
    nameLine.append(aName, createVerifiedArtistBadge());
    nameLine.addEventListener('click', () => openArtistModal(prof.name, imgSrc));

    const subText = [prof.genre, prof.description].filter(Boolean).join(' • ');
    if (subText) {
      const subEl = document.createElement('p');
      subEl.className = 'text-xs font-semibold text-[#b3b3b3] mt-0.5';
      subEl.textContent = subText;
      nameCol.append(nameLine, subEl);
    } else {
      nameCol.appendChild(nameLine);
    }

    const followed = isArtistFollowed(prof.name);
    const followBtn = document.createElement('button');
    followBtn.type = 'button';
    followBtn.className =
      'px-4 py-1.5 rounded-full text-xs font-extrabold cursor-pointer shrink-0 transition-colors ' +
      (followed
        ? 'border border-[#1ed760] text-[#1ed760] bg-[#1ed760]/10'
        : 'border border-white/40 text-white hover:border-white');
    followBtn.textContent = followed ? 'Mengikuti' : 'Ikuti';
    followBtn.addEventListener('click', () => {
      const nowFollowed = toggleFollowArtist({
        name: prof.name,
        image: imgSrc,
        genre: prof.genre,
      });
      showToast(nowFollowed ? `Mengikuti ${prof.name}.` : `Berhenti mengikuti ${prof.name}.`);
      renderArtistCardIntoSlot();
      renderMainView();
    });

    topRow.append(nameCol, followBtn);
    body.appendChild(topRow);

    if (prof.extract) {
      const bioP = document.createElement('p');
      bioP.className = 'text-xs sm:text-sm text-[#d4d4d8] leading-relaxed';
      const needsTrunc = prof.extract.length > 175 && !state.artistBioExpanded;
      bioP.textContent = needsTrunc ? `${prof.extract.slice(0, 175).trim()}... ` : `${prof.extract} `;

      if (prof.extract.length > 175) {
        const moreBtn = document.createElement('button');
        moreBtn.type = 'button';
        moreBtn.className = 'text-white font-extrabold hover:underline cursor-pointer';
        moreBtn.textContent = state.artistBioExpanded ? 'tutup' : 'lihat semua';
        moreBtn.addEventListener('click', () => {
          state.artistBioExpanded = !state.artistBioExpanded;
          renderArtistCardIntoSlot();
        });
        bioP.appendChild(moreBtn);
      }
      body.appendChild(bioP);
    } else {
      const noBio = document.createElement('p');
      noBio.className = 'text-xs text-[#a7a7a7]';
      noBio.textContent = 'Ketuk untuk melihat daftar lagu dari artis ini.';
      body.appendChild(noBio);
    }

    const exploreBtn = document.createElement('button');
    exploreBtn.type = 'button';
    exploreBtn.className =
      'self-start inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white/10 hover:bg-white/15 text-xs font-bold text-white cursor-pointer';
    exploreBtn.appendChild(createIcon('music', 13));
    const exTxt = document.createElement('span');
    exTxt.textContent = `Jelajahi lagu ${prof.name}`;
    exploreBtn.appendChild(exTxt);
    exploreBtn.addEventListener('click', () => openArtistModal(prof.name, imgSrc));
    body.appendChild(exploreBtn);

    card.append(banner, body);
    slot.appendChild(card);
  }

  function renderCreditsCardIntoSlot() {
    if (!npRefs?.creditsSlot) return;
    const slot = npRefs.creditsSlot;
    slot.innerHTML = '';

    const track = state.currentTrack;
    if (!track) return;

    const card = document.createElement('div');
    card.className = 'rounded-2xl bg-[#202020] border border-white/10 p-4 flex flex-col gap-3.5';

    const head = document.createElement('div');
    head.className = 'flex items-center justify-between gap-2';
    const h3 = document.createElement('h3');
    h3.className = 'text-base font-extrabold text-white';
    h3.textContent = 'Kredit';
    const src = document.createElement('span');
    src.className = 'text-[11px] font-bold text-[#1ed760]';
    src.textContent = 'JioSaavn • LRCLIB • Wikipedia';
    head.append(h3, src);
    card.appendChild(head);

    const artists = splitArtistNames(track.artist);
    artists.forEach((artName, i) => {
      const row = document.createElement('div');
      row.className = 'flex items-center justify-between gap-3';
      const col = document.createElement('div');
      col.className = 'min-w-0';
      const nameBtn = document.createElement('button');
      nameBtn.type = 'button';
      nameBtn.className = 'text-sm font-bold text-white hover:underline cursor-pointer truncate block';
      nameBtn.textContent = artName;
      nameBtn.addEventListener('click', () => openArtistModal(artName, track.thumbnail));
      const role = document.createElement('p');
      role.className = 'text-xs text-[#b3b3b3]';
      role.textContent = i === 0 ? 'Artis Utama' : 'Artis Kolaborator';
      col.append(nameBtn, role);

      const followed = isArtistFollowed(artName);
      const followBtn = document.createElement('button');
      followBtn.type = 'button';
      followBtn.className =
        'px-3.5 py-1 rounded-full text-xs font-bold cursor-pointer shrink-0 ' +
        (followed
          ? 'border border-[#1ed760] text-[#1ed760]'
          : 'border border-white/35 text-white hover:border-white');
      followBtn.textContent = followed ? 'Mengikuti' : 'Ikuti';
      followBtn.addEventListener('click', () => {
        const now = toggleFollowArtist({ name: artName, image: track.thumbnail });
        showToast(now ? `Mengikuti ${artName}.` : `Berhenti mengikuti ${artName}.`);
        renderCreditsCardIntoSlot();
        renderArtistCardIntoSlot();
      });

      row.append(col, followBtn);
      card.appendChild(row);
    });

    const metaRows = [
      { label: 'Album', value: track.album || 'Single' },
      track.year ? { label: 'Tahun Rilis', value: track.year } : null,
      track.language ? { label: 'Bahasa', value: track.language.toUpperCase() } : null,
      state.artistProfile?.genre ? { label: 'Genre', value: state.artistProfile.genre } : null,
      { label: 'Durasi', value: formatDuration(track.duration) },
      {
        label: 'Kualitas Stream',
        value: track.download_url?.includes('_320.') ? 'AAC 320 kbps (MP4)' : 'AAC Audio Stream',
      },
    ].filter(Boolean);

    const grid = document.createElement('div');
    grid.className = 'pt-2 border-t border-white/10 grid grid-cols-2 gap-x-4 gap-y-2.5';
    metaRows.forEach((m) => {
      const cell = document.createElement('div');
      const lbl = document.createElement('p');
      lbl.className = 'text-[11px] font-semibold text-[#a7a7a7]';
      lbl.textContent = m.label;
      const val = document.createElement('p');
      val.className = 'text-xs font-bold text-white truncate';
      val.textContent = m.value;
      cell.append(lbl, val);
      grid.appendChild(cell);
    });

    card.appendChild(grid);
    slot.appendChild(card);
  }

  function renderNowPlayingSheet({ animate = true } = {}) {
    if (!state.nowPlayingOpen || !state.currentTrack) return null;
    const track = state.currentTrack;

    const overlay = document.createElement('div');
    overlay.className =
      'fixed inset-0 z-50 sp-nowplaying-bg text-white overflow-y-auto' +
      (animate ? ' sp-sheet-enter' : '');
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-label', 'Layar Pemutar Musik');

    const inner = document.createElement('div');
    inner.className = 'max-w-lg mx-auto px-5 pt-4 pb-16 flex flex-col gap-5';

    // Top header (⌄ collapse, context, ⋮ menu)
    const topBar = document.createElement('div');
    topBar.className = 'flex items-center justify-between gap-2';

    const downBtn = document.createElement('button');
    downBtn.type = 'button';
    downBtn.className =
      'w-10 h-10 rounded-full flex items-center justify-center text-white hover:bg-white/10 cursor-pointer';
    downBtn.setAttribute('aria-label', 'Tutup layar pemutar');
    downBtn.appendChild(createIcon('chevronDown', 24));
    downBtn.addEventListener('click', () => {
      state.nowPlayingOpen = false;
      renderOverlays();
    });

    const ctxCol = document.createElement('div');
    ctxCol.className = 'text-center min-w-0 flex-1';
    const ctxOver = document.createElement('p');
    ctxOver.className = 'text-[10px] uppercase tracking-widest text-white/75 font-bold';
    ctxOver.textContent = 'MEMAINKAN DARI';
    const ctxName = document.createElement('p');
    ctxName.className = 'text-xs font-extrabold text-white truncate';
    ctxName.textContent = state.queueContextLabel;
    ctxCol.append(ctxOver, ctxName);

    const menuBtn = document.createElement('button');
    menuBtn.type = 'button';
    menuBtn.className =
      'w-10 h-10 rounded-full flex items-center justify-center text-white hover:bg-white/10 cursor-pointer';
    menuBtn.setAttribute('aria-label', 'Menu opsi lagu');
    menuBtn.appendChild(createIcon('moreVertical', 20));
    menuBtn.addEventListener('click', () => {
      state.trackMenuSong = { song: track, list: state.queue, index: state.currentIndex };
      renderOverlays();
    });

    topBar.append(downBtn, ctxCol, menuBtn);

    // Artwork Stage: HD Glow + Spinning Vinyl Disc + Mode Switcher
    const artHolder = document.createElement('div');
    artHolder.className = 'py-1 flex items-center justify-center';
    const artworkStage = createArtworkStage({
      track,
      coverMode: state.coverMode,
      isPlaying: state.isPlaying,
      maxWidthClass: 'max-w-[300px]',
      onChangeMode: (nextMode) => {
        state.coverMode = nextMode;
        updatePlayerPreferences({ coverMode: nextMode });
        syncNowPlayingControlsState();
      },
    });
    artHolder.appendChild(artworkStage.root);

    // Live single-line lyric snippet above title
    const topLyricSnippet = document.createElement('p');
    topLyricSnippet.className =
      'hidden text-xs font-bold text-[#1ed760] truncate text-center -mt-1';

    // Track Title, Artist & Like Toggle
    const metaRow = document.createElement('div');
    metaRow.className = 'flex items-center justify-between gap-3 pt-1';

    const titleCol = document.createElement('div');
    titleCol.className = 'min-w-0 flex-1';
    const titleEl = document.createElement('h2');
    titleEl.className = 'text-xl sm:text-2xl font-extrabold text-white truncate';
    titleEl.textContent = track.title;

    const artistBtn = document.createElement('button');
    artistBtn.type = 'button';
    artistBtn.className =
      'text-sm sm:text-base font-medium text-white/75 hover:text-white hover:underline truncate block max-w-full cursor-pointer text-left';
    artistBtn.textContent = track.artist;
    artistBtn.addEventListener('click', () => openArtistModal(track.artist, track.thumbnail));

    titleCol.append(titleEl, artistBtn);

    const likeSlot = document.createElement('div');
    likeSlot.className = 'shrink-0';
    metaRow.append(titleCol, likeSlot);

    // Seek Progress Bar
    const seekWrap = document.createElement('div');
    seekWrap.className = 'flex flex-col gap-1.5';

    const seekSlider = document.createElement('input');
    seekSlider.type = 'range';
    seekSlider.min = '0';
    seekSlider.max = String(state.duration > 0 ? state.duration : 100);
    seekSlider.step = '0.5';
    seekSlider.value = String(state.currentTime || 0);
    seekSlider.className = 'sp-range w-full cursor-pointer';
    seekSlider.setAttribute('aria-label', 'Posisi pemutaran lagu');

    const timesRow = document.createElement('div');
    timesRow.className = 'flex items-center justify-between text-[11px] font-mono text-white/75 tabular-nums';
    const timeCurr = document.createElement('span');
    timeCurr.textContent = formatDuration(state.currentTime);
    const timeTotal = document.createElement('span');
    timeTotal.textContent = formatDuration(state.duration || track.duration);
    timesRow.append(timeCurr, timeTotal);

    seekSlider.addEventListener('pointerdown', () => {
      state.isSeeking = true;
    });
    seekSlider.addEventListener('input', () => {
      state.isSeeking = true;
      const val = Number(seekSlider.value);
      const dur = Number(seekSlider.max) || 100;
      timeCurr.textContent = formatDuration(val);
      seekSlider.style.setProperty('--range-pct', `${((val / dur) * 100).toFixed(2)}%`);
    });
    const commitNpSeek = () => {
      if (!state.isSeeking) return;
      state.isSeeking = false;
      const val = Number(seekSlider.value);
      if (Number.isFinite(val) && audio.readyState >= 1) {
        audio.currentTime = val;
      }
    };
    seekSlider.addEventListener('change', commitNpSeek);
    seekSlider.addEventListener('pointerup', commitNpSeek);

    seekWrap.append(seekSlider, timesRow);

    // Transport Controls (Shuffle, Prev, Big White Play/Pause, Next, Repeat)
    const controlsRow = document.createElement('div');
    controlsRow.className = 'flex items-center justify-between px-1';

    const shuffleBtn = document.createElement('button');
    shuffleBtn.type = 'button';
    shuffleBtn.setAttribute('aria-label', 'Acak antrean');
    shuffleBtn.addEventListener('click', () => {
      state.shuffle = !state.shuffle;
      showToast(state.shuffle ? 'Mode acak aktif.' : 'Mode acak dimatikan.');
      syncNowPlayingControlsState();
    });

    const prevBtn = document.createElement('button');
    prevBtn.type = 'button';
    prevBtn.className =
      'w-11 h-11 rounded-full flex items-center justify-center text-white hover:bg-white/10 cursor-pointer transition-transform active:scale-90';
    prevBtn.setAttribute('aria-label', 'Lagu sebelumnya');
    prevBtn.appendChild(createIcon('skipBack', 26));
    prevBtn.addEventListener('click', playPrevTrack);

    const playBtn = document.createElement('button');
    playBtn.type = 'button';
    playBtn.className =
      'w-16 h-16 rounded-full bg-white text-[#121212] flex items-center justify-center shadow-xl cursor-pointer hover:scale-105 transition-transform active:scale-95';
    playBtn.addEventListener('click', async () => {
      equalizer.ensureConnected();
      if (audio.paused) {
        try {
          await audio.play();
        } catch {
          showToast('Lagu tidak dapat diputar. Coba lagu lain.', 'error');
        }
      } else {
        audio.pause();
      }
    });

    const nextBtn = document.createElement('button');
    nextBtn.type = 'button';
    nextBtn.className =
      'w-11 h-11 rounded-full flex items-center justify-center text-white hover:bg-white/10 cursor-pointer transition-transform active:scale-90';
    nextBtn.setAttribute('aria-label', 'Putar Berikutnya');
    nextBtn.appendChild(createIcon('skipForward', 26));
    nextBtn.addEventListener('click', () => playNextTrack({ fromAutoEnd: false }));

    const repeatBtn = document.createElement('button');
    repeatBtn.type = 'button';
    repeatBtn.setAttribute('aria-label', 'Mode ulangi');
    repeatBtn.addEventListener('click', () => {
      state.repeat = state.repeat === 'off' ? 'all' : state.repeat === 'all' ? 'one' : 'off';
      const label =
        state.repeat === 'one'
          ? 'Ulangi satu lagu.'
          : state.repeat === 'all'
            ? 'Ulangi semua antrean.'
            : 'Mode ulangi dimatikan.';
      showToast(label);
      syncNowPlayingControlsState();
    });

    controlsRow.append(shuffleBtn, prevBtn, playBtn, nextBtn, repeatBtn);

    // Secondary Utility Strip (Download, Equalizer, Share, Queue)
    const utilRow = document.createElement('div');
    utilRow.className = 'flex items-center justify-between gap-2 pt-1';

    const leftUtils = document.createElement('div');
    leftUtils.className = 'flex items-center gap-2';

    const dlAction = document.createElement('button');
    dlAction.type = 'button';
    dlAction.className =
      'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/15 text-xs font-bold text-white cursor-pointer';
    dlAction.appendChild(createIcon('download', 15));
    const dlTxt = document.createElement('span');
    dlTxt.textContent = 'Download';
    dlAction.appendChild(dlTxt);
    dlAction.addEventListener('click', () =>
      triggerDownload(track, state.queue, state.currentIndex)
    );

    const activePresetObj = EQ_PRESETS.find((p) => p.id === state.eqPreset);
    const eqAction = document.createElement('button');
    eqAction.type = 'button';
    eqAction.className =
      'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold cursor-pointer transition-colors ' +
      (state.eqEnabled
        ? 'bg-[#1ed760]/20 text-[#1ed760] border border-[#1ed760]/40'
        : 'bg-white/10 hover:bg-white/15 text-white');
    eqAction.appendChild(createIcon('sliders', 14));
    const eqTxt = document.createElement('span');
    eqTxt.textContent = state.eqEnabled
      ? `EQ · ${activePresetObj ? activePresetObj.label : 'Custom'}`
      : 'Equalizer';
    eqAction.appendChild(eqTxt);
    eqAction.addEventListener('click', () => {
      state.activeModal = 'eq';
      renderOverlays();
    });

    leftUtils.append(dlAction, eqAction);

    const rightUtils = document.createElement('div');
    rightUtils.className = 'flex items-center gap-2';

    const shareBtn = document.createElement('button');
    shareBtn.type = 'button';
    shareBtn.className =
      'w-9 h-9 rounded-full flex items-center justify-center text-white/80 hover:text-white hover:bg-white/10 cursor-pointer';
    shareBtn.setAttribute('aria-label', 'Bagikan lagu');
    shareBtn.appendChild(createIcon('share', 18));
    shareBtn.addEventListener('click', async () => {
      const text = `${track.title} — ${track.artist}`;
      try {
        await navigator.clipboard.writeText(text);
        showToast('Info lagu disalin ke clipboard.');
      } catch {
        showToast(text);
      }
    });

    const queueBtn = document.createElement('button');
    queueBtn.type = 'button';
    queueBtn.className =
      'w-9 h-9 rounded-full flex items-center justify-center text-white/80 hover:text-white hover:bg-white/10 cursor-pointer';
    queueBtn.setAttribute('aria-label', 'Lihat antrean lagu');
    queueBtn.appendChild(createIcon('listMusic', 18));
    queueBtn.addEventListener('click', () => {
      state.activeModal = 'queue';
      renderOverlays();
    });

    rightUtils.append(shareBtn, queueBtn);
    utilRow.append(leftUtils, rightUtils);

    // Discovery Cards below controls (Lyrics Preview, About Artist, Credits)
    const lyricsSlot = document.createElement('div');
    const artistSlot = document.createElement('div');
    const creditsSlot = document.createElement('div');

    npRefs = {
      overlay,
      backdrop: overlay,
      artworkStage,
      playBtn,
      likeSlot,
      shuffleBtn,
      repeatBtn,
      seekSlider,
      timeCurr,
      timeTotal,
      topLyricSnippet,
      lyricsSlot,
      artistSlot,
      creditsSlot,
      lyricPreviewLines: null,
    };

    inner.append(
      topBar,
      artHolder,
      topLyricSnippet,
      metaRow,
      seekWrap,
      controlsRow,
      utilRow,
      lyricsSlot,
      artistSlot,
      creditsSlot
    );
    overlay.appendChild(inner);

    syncPaletteCssVars();
    syncNowPlayingControlsState();
    syncProgressEverywhere();
    renderLyricsCardIntoSlot();
    renderArtistCardIntoSlot();
    renderCreditsCardIntoSlot();

    return overlay;
  }

  // =========================================================================
  // 5-BAND AUDIO EQUALIZER PANEL & CURVE BUILDER
  // =========================================================================

  function buildEqCurveSvg(bands, enabled) {
    const svgNS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(svgNS, 'svg');
    svg.setAttribute('viewBox', '0 0 260 68');
    svg.setAttribute('class', 'w-full h-16 rounded-xl bg-black/35 border border-white/10');
    svg.setAttribute('aria-hidden', 'true');

    // Center 0 dB reference line
    const zeroLine = document.createElementNS(svgNS, 'line');
    zeroLine.setAttribute('x1', '0');
    zeroLine.setAttribute('x2', '260');
    zeroLine.setAttribute('y1', '34');
    zeroLine.setAttribute('y2', '34');
    zeroLine.setAttribute('stroke', 'rgba(255,255,255,0.14)');
    zeroLine.setAttribute('stroke-dasharray', '3 3');
    svg.appendChild(zeroLine);

    const pts = bands.map((db, i) => {
      const x = 22 + i * 54;
      const clamped = enabled ? Math.max(-12, Math.min(12, Number(db) || 0)) : 0;
      const y = 34 - (clamped / 12) * 24;
      return { x, y };
    });

    let d = `M ${pts[0].x} ${pts[0].y}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const midX = (pts[i].x + pts[i + 1].x) / 2;
      d += ` C ${midX} ${pts[i].y}, ${midX} ${pts[i + 1].y}, ${pts[i + 1].x} ${pts[i + 1].y}`;
    }

    const areaPath = document.createElementNS(svgNS, 'path');
    areaPath.setAttribute('d', `${d} L ${pts[pts.length - 1].x} 68 L ${pts[0].x} 68 Z`);
    areaPath.setAttribute('fill', enabled ? 'rgba(30,215,96,0.16)' : 'rgba(255,255,255,0.06)');
    svg.appendChild(areaPath);

    const strokePath = document.createElementNS(svgNS, 'path');
    strokePath.setAttribute('d', d);
    strokePath.setAttribute('fill', 'none');
    strokePath.setAttribute('stroke', enabled ? '#1ed760' : '#727272');
    strokePath.setAttribute('stroke-width', '2.4');
    strokePath.setAttribute('stroke-linecap', 'round');
    svg.appendChild(strokePath);

    pts.forEach((p) => {
      const dot = document.createElementNS(svgNS, 'circle');
      dot.setAttribute('cx', String(p.x));
      dot.setAttribute('cy', String(p.y));
      dot.setAttribute('r', '3.2');
      dot.setAttribute('fill', enabled ? '#ffffff' : '#727272');
      svg.appendChild(dot);
    });

    return svg;
  }

  function buildEqualizerCard({ onDone } = {}) {
    const card = document.createElement('div');
    card.className = 'flex flex-col gap-3.5';

    // Top row: Power toggle & Reset
    const top = document.createElement('div');
    top.className = 'flex items-center justify-between gap-2';

    const toggleBtn = document.createElement('button');
    toggleBtn.type = 'button';
    toggleBtn.className =
      'inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-extrabold cursor-pointer transition-colors ' +
      (state.eqEnabled
        ? 'bg-[#1ed760] text-[#000000]'
        : 'bg-white/10 text-[#b3b3b3] hover:text-white');
    toggleBtn.textContent = state.eqEnabled ? 'Equalizer Aktif' : 'Equalizer Nonaktif';
    toggleBtn.addEventListener('click', () => {
      state.eqEnabled = !state.eqEnabled;
      equalizer.ensureConnected();
      equalizer.setEnabled(state.eqEnabled);
      updatePlayerPreferences({ eqEnabled: state.eqEnabled });
      renderDesktopTopBar();
      if (onDone) onDone();
      else renderDesktopSidePanel({ force: true });
    });

    const resetBtn = document.createElement('button');
    resetBtn.type = 'button';
    resetBtn.className =
      'px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/15 text-xs font-bold text-white cursor-pointer';
    resetBtn.textContent = 'Reset Flat';
    resetBtn.addEventListener('click', () => {
      state.eqPreset = 'flat';
      state.eqBands = [0, 0, 0, 0, 0];
      state.eqEnabled = true;
      equalizer.ensureConnected();
      equalizer.setEnabled(true);
      equalizer.setBands(state.eqBands);
      updatePlayerPreferences({
        eqEnabled: true,
        eqPreset: 'flat',
        eqBands: state.eqBands,
      });
      renderDesktopTopBar();
      if (onDone) onDone();
      else renderDesktopSidePanel({ force: true });
    });

    top.append(toggleBtn, resetBtn);
    card.appendChild(top);

    // Preset chips
    const presetGrid = document.createElement('div');
    presetGrid.className = 'flex flex-wrap items-center gap-1.5';
    EQ_PRESETS.forEach((preset) => {
      const active = state.eqPreset === preset.id;
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className =
        'px-3 py-1.5 rounded-full text-xs font-bold cursor-pointer transition-colors ' +
        (active
          ? 'bg-white text-[#121212]'
          : 'bg-[#242424] text-[#d4d4d8] hover:bg-[#303030] hover:text-white');
      chip.textContent = preset.label;
      chip.addEventListener('click', () => {
        state.eqEnabled = true;
        state.eqPreset = preset.id;
        state.eqBands = [...preset.bands];
        equalizer.ensureConnected();
        equalizer.setEnabled(true);
        equalizer.setBands(state.eqBands);
        updatePlayerPreferences({
          eqEnabled: true,
          eqPreset: preset.id,
          eqBands: state.eqBands,
        });
        renderDesktopTopBar();
        if (onDone) onDone();
        else renderDesktopSidePanel({ force: true });
      });
      presetGrid.appendChild(chip);
    });
    if (state.eqPreset === 'custom') {
      const customTag = document.createElement('span');
      customTag.className =
        'px-3 py-1.5 rounded-full text-xs font-bold bg-[#1ed760]/20 text-[#1ed760] border border-[#1ed760]/40';
      customTag.textContent = 'Custom';
      presetGrid.appendChild(customTag);
    }
    card.appendChild(presetGrid);

    // Live SVG Frequency Curve
    const curveHost = document.createElement('div');
    curveHost.appendChild(buildEqCurveSvg(state.eqBands, state.eqEnabled));
    card.appendChild(curveHost);

    // 5 Band Sliders
    const slidersWrap = document.createElement('div');
    slidersWrap.className = 'flex flex-col gap-3 rounded-xl bg-white/[0.04] border border-white/10 p-3.5';

    EQ_BANDS.forEach((band, idx) => {
      const row = document.createElement('div');
      row.className = 'flex items-center gap-3';

      const freqLbl = document.createElement('span');
      freqLbl.className = 'w-14 text-xs font-bold text-[#d4d4d8] tabular-nums shrink-0';
      freqLbl.textContent = band.label;

      const slider = document.createElement('input');
      slider.type = 'range';
      slider.min = '-12';
      slider.max = '12';
      slider.step = '0.5';
      slider.value = String(state.eqBands[idx]);
      slider.disabled = !state.eqEnabled;
      slider.className = 'sp-eq-range flex-1 cursor-pointer disabled:opacity-45';
      slider.setAttribute('aria-label', `Equalizer ${band.label}`);
      const syncPct = (v) => {
        const pct = ((Number(v) + 12) / 24) * 100;
        slider.style.setProperty('--eq-pct', `${pct.toFixed(1)}%`);
      };
      syncPct(state.eqBands[idx]);

      const dbVal = document.createElement('span');
      dbVal.className =
        'w-14 text-right text-xs font-mono font-bold tabular-nums shrink-0 ' +
        (state.eqEnabled ? 'text-white' : 'text-[#727272]');
      const fmtDb = (v) => `${v > 0 ? '+' : ''}${Number(v).toFixed(1)} dB`;
      dbVal.textContent = fmtDb(state.eqBands[idx]);

      slider.addEventListener('input', () => {
        const val = Number(slider.value);
        state.eqPreset = 'custom';
        state.eqBands[idx] = val;
        equalizer.ensureConnected();
        equalizer.setBand(idx, val);
        syncPct(val);
        dbVal.textContent = fmtDb(val);
        curveHost.innerHTML = '';
        curveHost.appendChild(buildEqCurveSvg(state.eqBands, state.eqEnabled));
      });

      slider.addEventListener('change', () => {
        updatePlayerPreferences({
          eqPreset: state.eqPreset,
          eqBands: state.eqBands,
        });
        renderDesktopTopBar();
      });

      row.append(freqLbl, slider, dbVal);
      slidersWrap.appendChild(row);
    });

    card.appendChild(slidersWrap);

    if (equalizer.getStatus() === 'fallback') {
      const note = document.createElement('p');
      note.className = 'text-[11px] text-amber-300/90 leading-relaxed';
      note.textContent =
        'Peramban membatasi akses Web Audio pada stream ini; lagu tetap diputar normal melalui pemutar standar.';
      card.appendChild(note);
    }

    return card;
  }

  // =========================================================================
  // DESKTOP STICKY SIDE PANEL (Putar | Lirik | Antrean | Equalizer)
  // =========================================================================

  function renderDesktopSidePanel({ force = false } = {}) {
    if (!state.desktopPanelOpen) {
      dpRefs = null;
      dpRenderedKey = null;
      return;
    }

    const nextKey = `${state.desktopPanelTab}::${state.currentTrack?.id || 'none'}::${
      state.lyricsLoading ? 'll' : state.lyricsData?.status || 'none'
    }::${state.artistLoading ? 'al' : state.artistProfile?.name || 'none'}::${
      state.queue.length
    }`;

    if (!force && dpRenderedKey === nextKey) return;
    const prevScroll = dpRefs?.scrollArea ? dpRefs.scrollArea.scrollTop : 0;

    desktopSidePanel.innerHTML = '';
    dpRefs = null;
    dpRenderedKey = nextKey;

    // Segmented Panel Header Tabs
    const tabBar = document.createElement('div');
    tabBar.className = 'grid grid-cols-4 gap-1 p-2.5 border-b border-white/10 bg-[#141414]/80 shrink-0';
    [
      { id: 'now', label: 'Putar' },
      { id: 'lyrics', label: 'Lirik' },
      { id: 'queue', label: 'Antrean' },
      { id: 'eq', label: 'Equalizer' },
    ].forEach((tab) => {
      const active = state.desktopPanelTab === tab.id;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className =
        'py-1.5 px-2 rounded-lg text-xs font-bold cursor-pointer transition-colors whitespace-nowrap ' +
        (active ? 'bg-[#1ed760] text-[#000000]' : 'text-[#b3b3b3] hover:text-white hover:bg-white/[0.08]');
      btn.textContent = tab.label;
      btn.addEventListener('click', () => {
        state.desktopPanelTab = tab.id;
        updatePlayerPreferences({ desktopPanelTab: tab.id });
        renderDesktopSidePanel({ force: true });
        if (tab.id === 'lyrics') {
          if (state.lyricsViewTab === 'meaning') ensureSpSongMeaning(false);
          else if (state.lyricsTranslationEnabled) ensureSpLyricsTranslation();
        }
      });
      tabBar.appendChild(btn);
    });

    const scrollArea = document.createElement('div');
    scrollArea.className = 'flex-1 overflow-y-auto sp-scroll p-4 flex flex-col gap-4 max-h-[760px]';

    const track = state.currentTrack;

    if (state.desktopPanelTab === 'eq') {
      const title = document.createElement('h3');
      title.className = 'text-base font-extrabold text-white';
      title.textContent = 'Equalizer Audio 5-Band';
      scrollArea.append(title, buildEqualizerCard());
    } else if (state.desktopPanelTab === 'queue') {
      const head = document.createElement('div');
      head.className = 'flex items-center justify-between gap-2';
      const h3 = document.createElement('h3');
      h3.className = 'text-sm font-extrabold text-white truncate';
      h3.textContent = `Antrean • ${state.queueContextLabel}`;
      const count = document.createElement('span');
      count.className = 'text-xs font-bold text-[#a7a7a7] tabular-nums shrink-0';
      count.textContent = `${state.queue.length} lagu`;
      head.append(h3, count);
      scrollArea.appendChild(head);

      if (state.queue.length === 0) {
        const emp = document.createElement('p');
        emp.className = 'text-xs text-[#b3b3b3] py-6 text-center';
        emp.textContent = 'Pilih lagu dari Home atau Cari untuk mengisi antrean putar.';
        scrollArea.appendChild(emp);
      } else {
        const list = document.createElement('div');
        list.className = 'flex flex-col gap-0.5';
        state.queue.forEach((s, idx) => {
          list.appendChild(
            buildTrackRow(s, state.queue, idx, state.queueContextLabel, {
              showAlbum: false,
              showDuration: true,
              showDownload: false,
            })
          );
        });
        scrollArea.appendChild(list);
      }
    } else if (state.desktopPanelTab === 'lyrics') {
      if (!track) {
        const emp = document.createElement('p');
        emp.className = 'text-xs text-[#b3b3b3] py-8 text-center';
        emp.textContent = 'Putar sebuah lagu untuk melihat lirik tersinkronisasi di sini.';
        scrollArea.appendChild(emp);
      } else {
        const head = document.createElement('div');
        head.className = 'flex items-center justify-between gap-2';
        const meta = document.createElement('div');
        meta.className = 'min-w-0';
        const t = document.createElement('p');
        t.className = 'text-sm font-extrabold text-white truncate';
        t.textContent = track.title;
        const a = document.createElement('p');
        a.className = 'text-xs text-[#b3b3b3] truncate';
        a.textContent = track.artist;
        meta.append(t, a);

        const fullBtn = document.createElement('button');
        fullBtn.type = 'button';
        fullBtn.className =
          'px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/20 text-[11px] font-bold text-white shrink-0 cursor-pointer';
        fullBtn.textContent = 'Layar Penuh';
        fullBtn.addEventListener('click', () => {
          state.fullLyricsOpen = true;
          renderFullLyricsOverlay();
          if (state.lyricsViewTab === 'meaning') ensureSpSongMeaning(false);
        });
        head.append(meta, fullBtn);
        scrollArea.appendChild(head);

        // Sub-tabs + Translation Pill row
        const ctrlStrip = document.createElement('div');
        ctrlStrip.className = 'flex flex-wrap items-center justify-between gap-2';

        const subTabs = document.createElement('div');
        subTabs.className = 'inline-flex items-center p-0.5 rounded-full bg-white/10';
        const btnLyr = document.createElement('button');
        btnLyr.type = 'button';
        btnLyr.className =
          'px-3 py-1 rounded-full text-[11px] font-extrabold cursor-pointer transition ' +
          (state.lyricsViewTab === 'lyrics' ? 'bg-white text-[#121212]' : 'text-white/75 hover:text-white');
        btnLyr.textContent = 'Lirik';
        btnLyr.addEventListener('click', () => {
          if (state.lyricsViewTab === 'lyrics') return;
          state.lyricsViewTab = 'lyrics';
          renderDesktopSidePanel({ force: true });
        });

        const btnMean = document.createElement('button');
        btnMean.type = 'button';
        btnMean.className =
          'px-3 py-1 rounded-full text-[11px] font-extrabold cursor-pointer transition inline-flex items-center gap-1 ' +
          (state.lyricsViewTab === 'meaning' ? 'bg-white text-[#121212]' : 'text-white/75 hover:text-white');
        btnMean.appendChild(createIcon('bookOpen', 12));
        const bmSpan = document.createElement('span');
        bmSpan.textContent = 'Makna';
        btnMean.appendChild(bmSpan);
        btnMean.addEventListener('click', () => {
          if (state.lyricsViewTab === 'meaning') return;
          state.lyricsViewTab = 'meaning';
          renderDesktopSidePanel({ force: true });
          ensureSpSongMeaning(false);
        });
        subTabs.append(btnLyr, btnMean);
        ctrlStrip.appendChild(subTabs);

        const dpTranslateSlot = document.createElement('div');
        dpTranslateSlot.className = 'inline-flex items-center';
        renderSpTranslationSlot(dpTranslateSlot, true, 'down');
        ctrlStrip.appendChild(dpTranslateSlot);
        scrollArea.appendChild(ctrlStrip);

        const lyricEls = [];
        const dpPlainRows = [];
        if (state.lyricsViewTab === 'meaning') {
          const mHost = document.createElement('div');
          const mKey = `${track.id}::${state.lyricsTranslationLang}`;
          const activeMeaning =
            state.lyricsMeaningData?.key === mKey ? state.lyricsMeaningData.meaning : null;
          renderSongMeaningView({
            container: mHost,
            loading: state.lyricsMeaningLoading,
            error: state.lyricsMeaningError,
            meaning: activeMeaning,
            langCode: state.lyricsTranslationLang,
            syncedLines: state.lyricsData?.lines || [],
            compact: true,
            createIcon,
            onChangeLang: (code) => {
              state.lyricsTranslationLang = code;
              saveLyricsPrefs({ translationLang: code });
              ensureSpSongMeaning(false);
            },
            onRetry: () => ensureSpSongMeaning(true),
            onJumpToTime: (sec) => {
              state.lyricsViewTab = 'lyrics';
              if (audio.readyState >= 1) {
                audio.currentTime = sec;
                if (audio.paused) audio.play().catch(() => {});
              }
              renderDesktopSidePanel({ force: true });
            },
          });
          scrollArea.appendChild(mHost);
        } else if (state.lyricsLoading) {
          for (let i = 0; i < 6; i++) {
            const sk = document.createElement('div');
            sk.className = 'h-5 rounded bg-white/15 animate-pulse';
            sk.style.width = `${80 - (i % 3) * 14}%`;
            scrollArea.appendChild(sk);
          }
        } else if (state.lyricsData?.status === 'synced') {
          const translations = getSpTranslatedLines();
          const box = document.createElement('div');
          box.className = 'flex flex-col gap-2.5 pt-1';
          state.lyricsData.lines.forEach((line, i) => {
            const lineState = getSpLyricStateAttr(i, state.activeLyricIndex);
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.dataset.lyricState = lineState;
            btn.className =
              'sp-lyric-line text-left text-sm font-extrabold leading-snug cursor-pointer py-1 flex flex-col gap-0.5 ' +
              (lineState === 'active' ? 'text-[#1ed760]' : '');

            const mainS = document.createElement('span');
            mainS.textContent = line.text;
            btn.appendChild(mainS);

            const tr = translations[i];
            if (tr && tr.trim()) {
              const subS = document.createElement('span');
              subS.className =
                'trove-lyric-sub text-xs font-semibold leading-snug ' +
                (lineState === 'active' ? 'text-[#1ed760]/95' : 'text-white/55');
              subS.textContent = tr;
              btn.appendChild(subS);
            }

            btn.addEventListener('click', () => {
              if (audio.readyState >= 1) {
                audio.currentTime = line.time;
                if (audio.paused) audio.play().catch(() => {});
              }
            });
            lyricEls.push(btn);
            box.appendChild(btn);
          });
          scrollArea.appendChild(box);
        } else if (state.lyricsData?.status === 'plain') {
          const translations = getSpTranslatedLines();
          const box = document.createElement('div');
          box.className = 'flex flex-col gap-2.5 pt-1';
          state.lyricsData.plainLines.forEach((line, i) => {
            const row = document.createElement('div');
            row.className = 'flex flex-col gap-0.5';
            const p = document.createElement('p');
            p.className = 'text-sm font-bold text-white/85 leading-relaxed';
            p.textContent = line;
            row.appendChild(p);
            const tr = translations[i];
            if (line.trim() && tr && tr.trim()) {
              const sub = document.createElement('p');
              sub.className = 'trove-lyric-sub text-xs font-semibold text-white/55';
              sub.textContent = tr;
              row.appendChild(sub);
            }
            dpPlainRows.push(row);
            box.appendChild(row);
          });
          scrollArea.appendChild(box);
        } else {
          const msg = document.createElement('p');
          msg.className = 'text-xs text-[#b3b3b3] py-4';
          msg.textContent =
            state.lyricsData?.status === 'instrumental'
              ? 'Lagu ini merupakan trek instrumental tanpa lirik.'
              : 'Lirik untuk lagu ini belum tersedia di katalog LRCLIB.';
          scrollArea.appendChild(msg);
        }
        dpRefs = { scrollArea, lyricLines: lyricEls, plainRows: dpPlainRows, translateSlot: dpTranslateSlot };
      }
    } else {
      // 'now' tab
      if (!track) {
        const emptyBox = document.createElement('div');
        emptyBox.className = 'flex flex-col items-center text-center gap-3 py-10 px-3';
        const disc = document.createElement('div');
        disc.className =
          'w-20 h-20 rounded-full bg-[#242424] border border-white/10 flex items-center justify-center text-[#1ed760]';
        disc.appendChild(createIcon('music', 30));
        const h3 = document.createElement('h3');
        h3.className = 'text-base font-extrabold text-white';
        h3.textContent = 'Belum ada lagu diputar';
        const sub = document.createElement('p');
        sub.className = 'text-xs text-[#b3b3b3] leading-relaxed';
        sub.textContent =
          'Pilih lagu dari Home, Koleksi, atau Cari untuk menikmati sampul HD, mode Vinyl berputar, lirik sinkron, dan Equalizer.';
        const goEq = document.createElement('button');
        goEq.type = 'button';
        goEq.className =
          'mt-1 px-4 py-2 rounded-full bg-white/10 hover:bg-white/20 text-xs font-bold text-white cursor-pointer';
        goEq.textContent = 'Atur Equalizer';
        goEq.addEventListener('click', () => {
          state.desktopPanelTab = 'eq';
          updatePlayerPreferences({ desktopPanelTab: 'eq' });
          renderDesktopSidePanel({ force: true });
        });
        emptyBox.append(disc, h3, sub, goEq);
        scrollArea.appendChild(emptyBox);
      } else {
        const artworkStage = createArtworkStage({
          track,
          coverMode: state.coverMode,
          isPlaying: state.isPlaying,
          maxWidthClass: 'max-w-[230px]',
          compact: true,
          onChangeMode: (nextMode) => {
            state.coverMode = nextMode;
            updatePlayerPreferences({ coverMode: nextMode });
            syncNowPlayingControlsState();
          },
        });

        const metaRow = document.createElement('div');
        metaRow.className = 'flex items-center justify-between gap-2.5';
        const titleCol = document.createElement('div');
        titleCol.className = 'min-w-0 flex-1';
        const titleEl = document.createElement('h3');
        titleEl.className = 'text-base font-extrabold text-white truncate';
        titleEl.textContent = track.title;
        const artBtn = document.createElement('button');
        artBtn.type = 'button';
        artBtn.className =
          'text-xs font-medium text-[#b3b3b3] hover:text-white hover:underline truncate block max-w-full cursor-pointer text-left';
        artBtn.textContent = track.artist;
        artBtn.addEventListener('click', () => openArtistModal(track.artist, track.thumbnail));
        titleCol.append(titleEl, artBtn);

        const likeSlot = document.createElement('div');
        likeSlot.className = 'shrink-0';
        metaRow.append(titleCol, likeSlot);

        // Seek bar
        const seekWrap = document.createElement('div');
        seekWrap.className = 'flex flex-col gap-1';
        const seekSlider = document.createElement('input');
        seekSlider.type = 'range';
        seekSlider.min = '0';
        seekSlider.max = String(state.duration > 0 ? state.duration : 100);
        seekSlider.step = '0.5';
        seekSlider.value = String(state.currentTime || 0);
        seekSlider.className = 'sp-range w-full cursor-pointer';
        seekSlider.setAttribute('aria-label', 'Posisi pemutaran lagu desktop');

        const timesRow = document.createElement('div');
        timesRow.className = 'flex items-center justify-between text-[11px] font-mono text-white/70 tabular-nums';
        const timeCurr = document.createElement('span');
        timeCurr.textContent = formatDuration(state.currentTime);
        const timeTotal = document.createElement('span');
        timeTotal.textContent = formatDuration(state.duration || track.duration);
        timesRow.append(timeCurr, timeTotal);

        seekSlider.addEventListener('pointerdown', () => {
          state.isSeeking = true;
        });
        seekSlider.addEventListener('input', () => {
          state.isSeeking = true;
          const val = Number(seekSlider.value);
          const dur = Number(seekSlider.max) || 100;
          timeCurr.textContent = formatDuration(val);
          seekSlider.style.setProperty('--range-pct', `${((val / dur) * 100).toFixed(2)}%`);
        });
        const commitDpSeek = () => {
          if (!state.isSeeking) return;
          state.isSeeking = false;
          const val = Number(seekSlider.value);
          if (Number.isFinite(val) && audio.readyState >= 1) {
            audio.currentTime = val;
          }
        };
        seekSlider.addEventListener('change', commitDpSeek);
        seekSlider.addEventListener('pointerup', commitDpSeek);
        seekWrap.append(seekSlider, timesRow);

        // Transport Controls
        const ctrlRow = document.createElement('div');
        ctrlRow.className = 'flex items-center justify-between px-2';

        const shuffleBtn = document.createElement('button');
        shuffleBtn.type = 'button';
        shuffleBtn.setAttribute('aria-label', 'Acak antrean');
        shuffleBtn.appendChild(createIcon('shuffle', 16));
        shuffleBtn.addEventListener('click', () => {
          state.shuffle = !state.shuffle;
          showToast(state.shuffle ? 'Mode acak aktif.' : 'Mode acak dimatikan.');
          syncNowPlayingControlsState();
        });

        const prevBtn = document.createElement('button');
        prevBtn.type = 'button';
        prevBtn.className =
          'w-9 h-9 rounded-full flex items-center justify-center text-white hover:bg-white/10 cursor-pointer';
        prevBtn.setAttribute('aria-label', 'Lagu sebelumnya');
        prevBtn.appendChild(createIcon('skipBack', 20));
        prevBtn.addEventListener('click', playPrevTrack);

        const playBtn = document.createElement('button');
        playBtn.type = 'button';
        playBtn.className =
          'w-11 h-11 rounded-full bg-white text-[#121212] flex items-center justify-center shadow-lg cursor-pointer hover:scale-105 transition-transform';
        playBtn.addEventListener('click', async () => {
          equalizer.ensureConnected();
          if (audio.paused) {
            await audio.play().catch(() => showToast('Lagu tidak dapat diputar.', 'error'));
          } else {
            audio.pause();
          }
        });

        const nextBtn = document.createElement('button');
        nextBtn.type = 'button';
        nextBtn.className =
          'w-9 h-9 rounded-full flex items-center justify-center text-white hover:bg-white/10 cursor-pointer';
        nextBtn.setAttribute('aria-label', 'Putar Berikutnya');
        nextBtn.appendChild(createIcon('skipForward', 20));
        nextBtn.addEventListener('click', () => playNextTrack({ fromAutoEnd: false }));

        const repeatBtn = document.createElement('button');
        repeatBtn.type = 'button';
        repeatBtn.setAttribute('aria-label', 'Mode ulangi');
        repeatBtn.addEventListener('click', () => {
          state.repeat = state.repeat === 'off' ? 'all' : state.repeat === 'all' ? 'one' : 'off';
          syncNowPlayingControlsState();
        });

        ctrlRow.append(shuffleBtn, prevBtn, playBtn, nextBtn, repeatBtn);

        // Quick action row (Expand Full Sheet, Download, Open Artist)
        const quickActs = document.createElement('div');
        quickActs.className = 'flex items-center justify-between gap-2 pt-1';
        const dlBtn = document.createElement('button');
        dlBtn.type = 'button';
        dlBtn.className =
          'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/15 text-xs font-bold text-white cursor-pointer';
        dlBtn.appendChild(createIcon('download', 14));
        const dTxt = document.createElement('span');
        dTxt.textContent = 'Download';
        dlBtn.appendChild(dTxt);
        dlBtn.addEventListener('click', () =>
          triggerDownload(track, state.queue, state.currentIndex)
        );

        const expandSheetBtn = document.createElement('button');
        expandSheetBtn.type = 'button';
        expandSheetBtn.className =
          'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/15 text-xs font-bold text-white cursor-pointer';
        expandSheetBtn.textContent = 'Tampilan Penuh';
        expandSheetBtn.addEventListener('click', () => {
          state.nowPlayingOpen = true;
          renderOverlays();
        });
        quickActs.append(dlBtn, expandSheetBtn);

        // Compact Artist Info Card inside Desktop Side Panel
        const artistSummary = document.createElement('div');
        artistSummary.className = 'rounded-xl bg-[#202020] border border-white/10 p-3.5 flex flex-col gap-2';
        const asHead = document.createElement('div');
        asHead.className = 'flex items-center justify-between gap-2';
        const asLbl = document.createElement('span');
        asLbl.className = 'text-xs font-extrabold text-white';
        asLbl.textContent = 'Tentang artis';
        const asMore = document.createElement('button');
        asMore.type = 'button';
        asMore.className = 'text-[11px] font-bold text-[#1ed760] hover:underline cursor-pointer';
        asMore.textContent = 'Detail artis';
        asMore.addEventListener('click', () => openArtistModal(track.artist, track.thumbnail));
        asHead.append(asLbl, asMore);
        artistSummary.appendChild(asHead);

        const prof = state.artistProfile;
        if (state.artistLoading) {
          const sk = document.createElement('div');
          sk.className = 'h-12 rounded-lg sp-skeleton';
          artistSummary.appendChild(sk);
        } else {
          const nameP = document.createElement('p');
          nameP.className = 'text-sm font-bold text-white';
          nameP.textContent = prof?.name || getPrimaryArtistName(track.artist);
          artistSummary.appendChild(nameP);
          if (prof?.extract) {
            const ext = document.createElement('p');
            ext.className = 'text-xs text-[#b3b3b3] line-clamp-3 leading-relaxed';
            ext.textContent = prof.extract;
            artistSummary.appendChild(ext);
          }
        }

        dpRefs = {
          scrollArea,
          artworkStage,
          playBtn,
          likeSlot,
          shuffleBtn,
          repeatBtn,
          seekSlider,
          timeCurr,
          timeTotal,
        };

        scrollArea.append(
          artworkStage.root,
          metaRow,
          seekWrap,
          ctrlRow,
          quickActs,
          artistSummary
        );
      }
    }

    desktopSidePanel.append(tabBar, scrollArea);
    if (prevScroll > 0) {
      scrollArea.scrollTop = prevScroll;
    }
    syncNowPlayingControlsState();
    syncProgressEverywhere();
    if (state.desktopPanelTab === 'lyrics') {
      updateLiveLyricsHighlight();
    }
  }

  // FULL-SCREEN LYRICS OVERLAY (Matching Reference Screenshot + Translation + Makna Lagu)
  function renderFullLyricsOverlay() {
    document.getElementById('trove-sp-full-lyrics')?.remove();
    fullLyricsRefs = null;
    if (!state.fullLyricsOpen || !state.currentTrack) return;

    const track = state.currentTrack;
    const res = state.lyricsData;
    const translations = getSpTranslatedLines();

    const backdrop = document.createElement('div');
    backdrop.id = 'trove-sp-full-lyrics';
    backdrop.className =
      'fixed inset-0 z-[60] text-white flex flex-col sp-sheet-enter overflow-hidden';
    backdrop.style.background = `linear-gradient(180deg, ${state.palette.top} 0%, ${state.palette.mid} 100%)`;

    // Header matching screenshot: Chevron down left, centered Title/Artist, ⋮ menu right
    const header = document.createElement('div');
    header.className =
      'max-w-2xl w-full mx-auto px-4 sm:px-6 pt-4 pb-2 flex items-center justify-between gap-2 shrink-0';

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className =
      'w-11 h-11 rounded-full hover:bg-black/25 flex items-center justify-center cursor-pointer shrink-0';
    closeBtn.setAttribute('aria-label', 'Tutup lirik layar penuh');
    closeBtn.appendChild(createIcon('chevronDown', 22));
    closeBtn.addEventListener('click', () => {
      state.fullLyricsOpen = false;
      renderFullLyricsOverlay();
    });

    const headTitle = document.createElement('div');
    headTitle.className = 'text-center min-w-0 flex-1 px-2';
    const t = document.createElement('p');
    t.className = 'text-sm sm:text-[15px] font-extrabold truncate';
    t.textContent = track.title;
    const a = document.createElement('p');
    a.className = 'text-xs text-white/75 truncate';
    a.textContent = track.artist;
    headTitle.append(t, a);

    const moreWrap = document.createElement('div');
    moreWrap.className = 'relative shrink-0';
    const moreBtn = document.createElement('button');
    moreBtn.type = 'button';
    moreBtn.className =
      'w-11 h-11 rounded-full hover:bg-black/25 flex items-center justify-center cursor-pointer';
    moreBtn.setAttribute('aria-label', 'Opsi lirik');
    moreBtn.appendChild(createIcon('moreVertical', 20));

    const moreMenu = document.createElement('div');
    moreMenu.className =
      'hidden absolute right-0 top-full mt-1.5 z-[75] w-48 rounded-2xl bg-[#181818]/95 backdrop-blur-xl border border-white/15 shadow-2xl p-1.5 text-white';

    const npOpt = document.createElement('button');
    npOpt.type = 'button';
    npOpt.className =
      'w-full text-left px-3 py-2.5 rounded-xl text-xs font-bold hover:bg-white/10 cursor-pointer';
    npOpt.textContent = 'Buka Pemutar Lagu';
    npOpt.addEventListener('click', () => {
      moreMenu.classList.add('hidden');
      state.fullLyricsOpen = false;
      state.nowPlayingOpen = true;
      renderFullLyricsOverlay();
      renderOverlays();
    });

    const dlOpt = document.createElement('button');
    dlOpt.type = 'button';
    dlOpt.className =
      'w-full text-left px-3 py-2.5 rounded-xl text-xs font-bold hover:bg-white/10 cursor-pointer';
    dlOpt.textContent = 'Download Lagu';
    dlOpt.addEventListener('click', () => {
      moreMenu.classList.add('hidden');
      triggerDownload(track, state.queue, state.currentIndex);
    });

    moreMenu.append(npOpt, dlOpt);
    let outsideMore = null;
    moreBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const hidden = moreMenu.classList.contains('hidden');
      if (!hidden) {
        moreMenu.classList.add('hidden');
        if (outsideMore) document.removeEventListener('pointerdown', outsideMore);
        return;
      }
      moreMenu.classList.remove('hidden');
      outsideMore = (ev) => {
        if (!moreWrap.contains(ev.target)) {
          moreMenu.classList.add('hidden');
          document.removeEventListener('pointerdown', outsideMore);
          outsideMore = null;
        }
      };
      setTimeout(() => document.addEventListener('pointerdown', outsideMore), 0);
    });
    moreWrap.append(moreBtn, moreMenu);

    header.append(closeBtn, headTitle, moreWrap);

    // Segmented Mode Switch: Lirik | Makna Lagu
    const modeBar = document.createElement('div');
    modeBar.className = 'px-4 pb-2 flex items-center justify-center shrink-0';
    const segWrap = document.createElement('div');
    segWrap.className =
      'inline-flex items-center p-1 rounded-full bg-black/25 border border-white/10';

    const tabLyricsBtn = document.createElement('button');
    tabLyricsBtn.type = 'button';
    tabLyricsBtn.className =
      'px-4 py-1.5 rounded-full text-xs font-extrabold cursor-pointer transition-all ' +
      (state.lyricsViewTab === 'lyrics' ? 'bg-white text-[#121212] shadow' : 'text-white/75 hover:text-white');
    tabLyricsBtn.textContent = 'Lirik';
    tabLyricsBtn.addEventListener('click', () => {
      if (state.lyricsViewTab === 'lyrics') return;
      state.lyricsViewTab = 'lyrics';
      renderFullLyricsOverlay();
    });

    const tabMeaningBtn = document.createElement('button');
    tabMeaningBtn.type = 'button';
    tabMeaningBtn.className =
      'px-4 py-1.5 rounded-full text-xs font-extrabold cursor-pointer transition-all inline-flex items-center gap-1.5 ' +
      (state.lyricsViewTab === 'meaning' ? 'bg-white text-[#121212] shadow' : 'text-white/75 hover:text-white');
    tabMeaningBtn.appendChild(createIcon('bookOpen', 13));
    const bmTxt = document.createElement('span');
    bmTxt.textContent = 'Makna Lagu';
    tabMeaningBtn.appendChild(bmTxt);
    tabMeaningBtn.addEventListener('click', () => {
      if (state.lyricsViewTab === 'meaning') return;
      state.lyricsViewTab = 'meaning';
      renderFullLyricsOverlay();
      ensureSpSongMeaning(false);
    });

    segWrap.append(tabLyricsBtn, tabMeaningBtn);
    modeBar.appendChild(segWrap);

    const scrollArea = document.createElement('div');
    scrollArea.className = 'flex-1 overflow-y-auto px-5 sm:px-8 py-4 relative';
    const inner = document.createElement('div');
    inner.className = 'max-w-2xl mx-auto flex flex-col gap-3 pb-16';

    const followBtn = document.createElement('button');
    followBtn.type = 'button';
    followBtn.className =
      'hidden fixed bottom-44 left-1/2 -translate-x-1/2 z-[65] px-4 py-2 rounded-full bg-white text-[#121212] text-xs font-extrabold shadow-xl cursor-pointer transition';
    followBtn.textContent = 'Ikuti Lirik';
    followBtn.addEventListener('click', () => {
      state.fullLyricsUserScrolling = false;
      followBtn.classList.add('hidden');
      const targetEl = fullLyricsRefs?.lineEls?.[state.activeLyricIndex];
      if (targetEl) targetEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
    });

    const pauseAutoScroll = () => {
      if (state.lyricsViewTab !== 'lyrics' || res?.status !== 'synced') return;
      state.fullLyricsUserScrolling = true;
      followBtn.classList.remove('hidden');
      if (fullLyricsScrollTimer) clearTimeout(fullLyricsScrollTimer);
      fullLyricsScrollTimer = setTimeout(() => {
        state.fullLyricsUserScrolling = false;
        followBtn.classList.add('hidden');
      }, 6000);
    };
    scrollArea.addEventListener('wheel', pauseAutoScroll, { passive: true });
    scrollArea.addEventListener('touchmove', pauseAutoScroll, { passive: true });

    const lineEls = [];
    const plainRows = [];
    if (state.lyricsViewTab === 'meaning') {
      const mKey = `${track.id}::${state.lyricsTranslationLang}`;
      const activeMeaning =
        state.lyricsMeaningData?.key === mKey ? state.lyricsMeaningData.meaning : null;
      renderSongMeaningView({
        container: inner,
        loading: state.lyricsMeaningLoading,
        error: state.lyricsMeaningError,
        meaning: activeMeaning,
        langCode: state.lyricsTranslationLang,
        syncedLines: res?.lines || [],
        createIcon,
        onChangeLang: (code) => {
          state.lyricsTranslationLang = code;
          saveLyricsPrefs({ translationLang: code });
          ensureSpSongMeaning(false);
        },
        onRetry: () => ensureSpSongMeaning(true),
        onJumpToTime: (sec) => {
          state.lyricsViewTab = 'lyrics';
          state.fullLyricsUserScrolling = false;
          if (audio.readyState >= 1) {
            audio.currentTime = sec;
            if (audio.paused) audio.play().catch(() => {});
          }
          renderFullLyricsOverlay();
        },
      });
    } else if (state.lyricsLoading) {
      for (let i = 0; i < 7; i++) {
        const sk = document.createElement('div');
        sk.className = 'h-7 rounded-lg bg-white/15 animate-pulse';
        sk.style.width = `${75 - (i % 3) * 14}%`;
        inner.appendChild(sk);
      }
    } else if (res?.status === 'synced') {
      res.lines.forEach((line, i) => {
        const lineState = getSpLyricStateAttr(i, state.activeLyricIndex);
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.dataset.lyricState = lineState;
        btn.className =
          'sp-lyric-line text-left w-full py-2 px-1 rounded-xl font-extrabold leading-snug cursor-pointer flex flex-col gap-1';

        const mainSpan = document.createElement('span');
        mainSpan.className = 'text-[21px] sm:text-2xl leading-[1.25]';
        mainSpan.textContent = line.text;
        btn.appendChild(mainSpan);

        const tr = translations[i];
        if (tr && tr.trim()) {
          const subSpan = document.createElement('span');
          subSpan.className =
            'trove-lyric-sub text-sm sm:text-base font-semibold leading-snug ' +
            (lineState === 'active'
              ? 'text-white/95'
              : lineState === 'next'
                ? 'text-white/75'
                : 'text-white/55');
          subSpan.textContent = tr;
          btn.appendChild(subSpan);
        }

        btn.addEventListener('click', () => {
          state.fullLyricsUserScrolling = false;
          followBtn.classList.add('hidden');
          if (audio.readyState >= 1) {
            audio.currentTime = line.time;
            if (audio.paused) audio.play().catch(() => {});
          }
        });
        lineEls.push(btn);
        inner.appendChild(btn);
      });
    } else if (res?.status === 'plain') {
      res.plainLines.forEach((line, i) => {
        const row = document.createElement('div');
        row.className = 'py-1.5 px-1 flex flex-col gap-0.5';
        const p = document.createElement('p');
        p.className = 'text-[21px] sm:text-2xl font-extrabold text-white/90 leading-snug';
        p.textContent = line;
        row.appendChild(p);
        const tr = translations[i];
        if (line.trim() && tr && tr.trim()) {
          const sub = document.createElement('p');
          sub.className = 'trove-lyric-sub text-sm sm:text-base font-semibold text-white/60';
          sub.textContent = tr;
          row.appendChild(sub);
        }
        plainRows.push(row);
        inner.appendChild(row);
      });
    } else if (res?.status === 'instrumental') {
      const p = document.createElement('p');
      p.className = 'text-lg font-bold text-white/80 py-8 text-center';
      p.textContent = 'Trek instrumental tanpa lirik.';
      inner.appendChild(p);
    } else {
      const box = document.createElement('div');
      box.className = 'py-12 text-center flex flex-col items-center gap-3';
      const p = document.createElement('p');
      p.className = 'text-base sm:text-lg font-bold text-white/80';
      p.textContent = 'Lirik untuk lagu ini belum tersedia di katalog LRCLIB.';
      const mBtn = document.createElement('button');
      mBtn.type = 'button';
      mBtn.className =
        'px-5 py-2.5 rounded-full bg-white text-[#121212] text-xs font-extrabold cursor-pointer';
      mBtn.textContent = 'Lihat Makna Lagu';
      mBtn.addEventListener('click', () => {
        state.lyricsViewTab = 'meaning';
        renderFullLyricsOverlay();
        ensureSpSongMeaning(false);
      });
      box.append(p, mBtn);
      inner.appendChild(box);
    }

    scrollArea.appendChild(inner);

    // Bottom Deck matching Screenshot: Translation pill + Seek Bar + Circular Play/Pause + Share
    const foot = document.createElement('div');
    foot.className =
      'max-w-2xl w-full mx-auto px-5 sm:px-6 pt-2 pb-5 flex flex-col gap-3 shrink-0 bg-gradient-to-t from-black/45 via-black/20 to-transparent';

    const topActRow = document.createElement('div');
    topActRow.className = 'flex items-center justify-between gap-3 min-h-[40px]';
    const flTranslateSlot = document.createElement('div');
    flTranslateSlot.className = 'inline-flex items-center';
    renderSpTranslationSlot(flTranslateSlot, false, 'up');
    topActRow.appendChild(flTranslateSlot);

    const creditNote = document.createElement('span');
    creditNote.className = 'text-[11px] font-semibold text-white/50 truncate';
    creditNote.textContent =
      state.lyricsViewTab === 'meaning' ? 'Makna Lagu' : 'Sumber lirik: LRCLIB';
    topActRow.appendChild(creditNote);

    const seekWrap = document.createElement('div');
    seekWrap.className = 'flex flex-col gap-1';
    const seekSlider = document.createElement('input');
    seekSlider.type = 'range';
    seekSlider.min = '0';
    seekSlider.max = String(state.duration > 0 ? state.duration : 100);
    seekSlider.step = '0.5';
    seekSlider.value = String(state.currentTime || 0);
    seekSlider.className = 'sp-range w-full cursor-pointer';
    seekSlider.setAttribute('aria-label', 'Posisi pemutaran lagu');

    const timesRow = document.createElement('div');
    timesRow.className =
      'flex items-center justify-between text-[11px] font-mono text-white/75 tabular-nums';
    const timeCurr = document.createElement('span');
    timeCurr.textContent = formatLyricClock(state.currentTime);
    const timeTotal = document.createElement('span');
    timeTotal.textContent = formatLyricClock(state.duration || track.duration);
    timesRow.append(timeCurr, timeTotal);

    seekSlider.addEventListener('pointerdown', () => {
      state.isSeeking = true;
    });
    seekSlider.addEventListener('input', () => {
      state.isSeeking = true;
      const val = Number(seekSlider.value);
      const dur = Number(seekSlider.max) || 100;
      timeCurr.textContent = formatLyricClock(val);
      seekSlider.style.setProperty('--range-pct', `${((val / dur) * 100).toFixed(2)}%`);
    });
    const commitFlSeek = () => {
      if (!state.isSeeking) return;
      state.isSeeking = false;
      const val = Number(seekSlider.value);
      if (Number.isFinite(val) && audio.readyState >= 1) {
        audio.currentTime = val;
      }
    };
    seekSlider.addEventListener('change', commitFlSeek);
    seekSlider.addEventListener('pointerup', commitFlSeek);
    seekWrap.append(seekSlider, timesRow);

    const transportRow = document.createElement('div');
    transportRow.className = 'grid grid-cols-3 items-center pt-1';

    const leftCtrls = document.createElement('div');
    leftCtrls.className = 'flex items-center justify-start';
    const prevBtn = document.createElement('button');
    prevBtn.type = 'button';
    prevBtn.className =
      'w-11 h-11 rounded-full hover:bg-white/10 inline-flex items-center justify-center cursor-pointer text-white/85';
    prevBtn.setAttribute('aria-label', 'Lagu sebelumnya');
    prevBtn.appendChild(createIcon('skipBack', 20));
    prevBtn.addEventListener('click', playPrevTrack);
    leftCtrls.appendChild(prevBtn);

    const centerCtrls = document.createElement('div');
    centerCtrls.className = 'flex items-center justify-center';
    const ppBtn = document.createElement('button');
    ppBtn.type = 'button';
    ppBtn.className =
      'w-14 h-14 rounded-full bg-white text-[#121212] flex items-center justify-center shadow-xl cursor-pointer hover:scale-105 active:scale-95 transition-transform';
    ppBtn.setAttribute('aria-label', state.isPlaying ? 'Jeda lagu' : 'Putar lagu');
    ppBtn.appendChild(createIcon(state.isPlaying ? 'pause' : 'play', 24));
    ppBtn.addEventListener('click', async () => {
      equalizer.ensureConnected();
      if (audio.paused) {
        await audio.play().catch(() => {});
      } else {
        audio.pause();
      }
      ppBtn.innerHTML = '';
      ppBtn.appendChild(createIcon(state.isPlaying ? 'pause' : 'play', 24));
    });
    centerCtrls.appendChild(ppBtn);

    const rightCtrls = document.createElement('div');
    rightCtrls.className = 'flex items-center justify-end gap-1';
    const nextBtn = document.createElement('button');
    nextBtn.type = 'button';
    nextBtn.className =
      'w-11 h-11 rounded-full hover:bg-white/10 inline-flex items-center justify-center cursor-pointer text-white/85';
    nextBtn.setAttribute('aria-label', 'Lagu berikutnya');
    nextBtn.appendChild(createIcon('skipForward', 20));
    nextBtn.addEventListener('click', () => playNextTrack({ fromAutoEnd: false }));

    const shareBtn = document.createElement('button');
    shareBtn.type = 'button';
    shareBtn.className =
      'w-11 h-11 rounded-full hover:bg-white/10 inline-flex items-center justify-center cursor-pointer text-white/85';
    shareBtn.setAttribute('aria-label', 'Bagikan lagu');
    shareBtn.appendChild(createIcon('share', 19));
    shareBtn.addEventListener('click', async () => {
      const text = `${track.title} — ${track.artist}`;
      try {
        await navigator.clipboard.writeText(text);
        showToast('Info lagu disalin ke clipboard.');
      } catch {
        showToast(text);
      }
    });
    rightCtrls.append(nextBtn, shareBtn);

    transportRow.append(leftCtrls, centerCtrls, rightCtrls);
    foot.append(topActRow, seekWrap, transportRow);

    backdrop.append(header, modeBar, scrollArea, followBtn, foot);
    document.body.appendChild(backdrop);

    fullLyricsRefs = {
      backdrop,
      lineEls,
      plainRows,
      translateSlot: flTranslateSlot,
      ppBtn,
      seekSlider,
      timeCurr,
      timeTotal,
    };
    syncProgressEverywhere();
    updateLiveLyricsHighlight();
  }

  // =========================================================================
  // MODALS: ARTIST PROFILE, CREATE PLAYLIST (Screenshot 9), PROFILE (Screenshot 10), QUEUE, TRACK MENU
  // =========================================================================

  function renderModals() {
    const nodes = [];

    // 1. Artist Profile Modal
    if (state.artistModalProfile) {
      const prof = state.artistModalProfile;
      const backdrop = document.createElement('div');
      backdrop.className =
        'fixed inset-0 z-[55] bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4';
      backdrop.addEventListener('click', (e) => {
        if (e.target === backdrop) {
          state.artistModalProfile = null;
          renderOverlays();
        }
      });

      const sheet = document.createElement('div');
      sheet.className =
        'w-full max-w-lg max-h-[88vh] overflow-y-auto rounded-t-2xl sm:rounded-2xl bg-[#181818] text-white border border-white/10 shadow-2xl sp-sheet-enter';

      const hero = document.createElement('div');
      hero.className = 'relative h-52 bg-[#242424] overflow-hidden';
      if (prof.image) {
        const img = document.createElement('img');
        img.src = prof.image;
        img.alt = prof.name;
        img.referrerPolicy = 'no-referrer';
        img.className = 'w-full h-full object-cover';
        hero.appendChild(img);
      }
      const scrim = document.createElement('div');
      scrim.className = 'absolute inset-0 bg-gradient-to-b from-black/40 via-transparent to-[#181818]';
      const closeBtn = document.createElement('button');
      closeBtn.type = 'button';
      closeBtn.className =
        'absolute top-3 right-3 w-9 h-9 rounded-full bg-black/55 hover:bg-black/80 text-white flex items-center justify-center cursor-pointer';
      closeBtn.appendChild(createIcon('x', 18));
      closeBtn.addEventListener('click', () => {
        state.artistModalProfile = null;
        renderOverlays();
      });

      const titleBox = document.createElement('div');
      titleBox.className = 'absolute bottom-3 left-4 right-4 flex items-center gap-2';
      const h3 = document.createElement('h3');
      h3.className = 'text-2xl font-extrabold text-white truncate';
      h3.textContent = prof.name;
      titleBox.append(h3, createVerifiedArtistBadge());

      hero.append(scrim, closeBtn, titleBox);
      sheet.appendChild(hero);

      const content = document.createElement('div');
      content.className = 'p-4 sm:p-5 flex flex-col gap-4';

      const actionRow = document.createElement('div');
      actionRow.className = 'flex items-center justify-between gap-3';
      const genreText = document.createElement('span');
      genreText.className = 'text-xs font-semibold text-[#b3b3b3]';
      genreText.textContent = [prof.genre, prof.description].filter(Boolean).join(' • ') || 'Artis Musik';

      const followed = isArtistFollowed(prof.name);
      const followBtn = document.createElement('button');
      followBtn.type = 'button';
      followBtn.className =
        'px-4 py-1.5 rounded-full text-xs font-extrabold cursor-pointer shrink-0 ' +
        (followed
          ? 'bg-[#1ed760] text-[#000000]'
          : 'border border-white/40 text-white hover:border-white');
      followBtn.textContent = followed ? 'Mengikuti' : 'Ikuti';
      followBtn.addEventListener('click', () => {
        const now = toggleFollowArtist({
          name: prof.name,
          image: prof.image,
          genre: prof.genre,
        });
        showToast(now ? `Mengikuti ${prof.name}.` : `Berhenti mengikuti ${prof.name}.`);
        renderOverlays();
        renderMainView();
      });
      actionRow.append(genreText, followBtn);
      content.appendChild(actionRow);

      if (state.artistModalLoading) {
        const sk = document.createElement('div');
        sk.className = 'h-16 rounded-xl sp-skeleton';
        content.appendChild(sk);
      } else {
        if (prof.extract) {
          const bio = document.createElement('p');
          bio.className = 'text-xs sm:text-sm text-[#d4d4d8] leading-relaxed';
          bio.textContent = prof.extract;
          content.appendChild(bio);
        }

        if (Array.isArray(prof.topSongs) && prof.topSongs.length > 0) {
          const songsHead = document.createElement('h4');
          songsHead.className = 'text-sm font-extrabold text-white pt-1';
          songsHead.textContent = `Lagu Populer ${prof.name}`;
          content.appendChild(songsHead);

          const list = document.createElement('div');
          list.className = 'flex flex-col gap-0.5';
          prof.topSongs.slice(0, 6).forEach((s, idx) => {
            list.appendChild(
              buildTrackRow(s, prof.topSongs, idx, prof.name, {
                showAlbum: false,
                showDuration: true,
                showDownload: true,
              })
            );
          });
          content.appendChild(list);
        }
      }

      sheet.appendChild(content);
      backdrop.appendChild(sheet);
      nodes.push(backdrop);
    }

    // 2. Create Playlist Modal (Screenshot 9)
    if (state.activeModal === 'create-playlist') {
      const backdrop = document.createElement('div');
      backdrop.className =
        'fixed inset-0 z-[55] bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4';
      backdrop.addEventListener('click', (e) => {
        if (e.target === backdrop) {
          state.activeModal = null;
          renderOverlays();
        }
      });

      const sheet = document.createElement('div');
      sheet.className =
        'w-full max-w-md rounded-t-2xl sm:rounded-2xl bg-[#242424] text-white border border-white/10 p-5 flex flex-col gap-4 sp-sheet-enter';

      const head = document.createElement('div');
      head.className = 'flex items-center justify-between';
      const h3 = document.createElement('h3');
      h3.className = 'text-lg font-extrabold';
      h3.textContent = 'Buat Playlist Baru';
      const xBtn = document.createElement('button');
      xBtn.type = 'button';
      xBtn.className = 'p-1.5 rounded-full hover:bg-white/10 cursor-pointer';
      xBtn.appendChild(createIcon('x', 18));
      xBtn.addEventListener('click', () => {
        state.activeModal = null;
        renderOverlays();
      });
      head.append(h3, xBtn);

      const form = document.createElement('form');
      form.className = 'flex flex-col gap-3';
      const nameInput = document.createElement('input');
      nameInput.type = 'text';
      nameInput.required = true;
      nameInput.placeholder = 'Nama playlist, mis. Favorit Malam';
      nameInput.className =
        'w-full px-3.5 py-3 rounded-xl bg-[#121212] border border-white/15 text-sm font-bold text-white placeholder:text-[#727272] focus:outline-none focus:border-[#1ed760]';

      const descInput = document.createElement('input');
      descInput.type = 'text';
      descInput.placeholder = 'Deskripsi singkat (opsional)';
      descInput.className =
        'w-full px-3.5 py-2.5 rounded-xl bg-[#121212] border border-white/15 text-xs font-medium text-white placeholder:text-[#727272] focus:outline-none focus:border-[#1ed760]';

      const submit = document.createElement('button');
      submit.type = 'submit';
      submit.className =
        'mt-1 py-3 rounded-full bg-[#1ed760] hover:bg-[#1fdf64] text-[#000000] font-extrabold text-sm cursor-pointer';
      submit.textContent = 'Buat Playlist';

      form.append(nameInput, descInput, submit);
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const pl = createUserPlaylist(nameInput.value, descInput.value);
        if (!pl) {
          showToast('Masukkan nama playlist terlebih dahulu.', 'error');
          return;
        }
        state.activeModal = null;
        state.selectedPlaylistId = pl.id;
        state.activeTab = 'playlist';
        showToast(`Playlist "${pl.name}" dibuat.`);
        renderOverlays();
        renderNavBar();
        renderMainView();
      });

      sheet.append(head, form);
      backdrop.appendChild(sheet);
      nodes.push(backdrop);
      requestAnimationFrame(() => nameInput.focus());
    }

    // 3. Profile & Listening Stats Drawer (Screenshot 10)
    if (state.activeModal === 'profile') {
      const lib = getLibrarySnapshot();
      const backdrop = document.createElement('div');
      backdrop.className =
        'fixed inset-0 z-[55] bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4';
      backdrop.addEventListener('click', (e) => {
        if (e.target === backdrop) {
          state.activeModal = null;
          renderOverlays();
        }
      });

      const sheet = document.createElement('div');
      sheet.className =
        'w-full max-w-md max-h-[85vh] overflow-y-auto rounded-t-2xl sm:rounded-2xl bg-[#1f1f1f] text-white border border-white/10 p-5 flex flex-col gap-5 sp-sheet-enter';

      const top = document.createElement('div');
      top.className = 'flex items-center justify-between gap-3';
      const userInfo = document.createElement('div');
      userInfo.className = 'flex items-center gap-3';
      const av = document.createElement('div');
      av.className =
        'w-12 h-12 rounded-full bg-[#1ed760] text-[#000000] font-extrabold text-lg flex items-center justify-center';
      av.textContent = 'T';
      const uTxt = document.createElement('div');
      const uName = document.createElement('p');
      uName.className = 'text-base font-extrabold';
      uName.textContent = 'Trove Music Listener';
      const uSub = document.createElement('p');
      uSub.className = 'text-xs text-[#b3b3b3]';
      uSub.textContent = 'Statistik & riwayat lokal';
      uTxt.append(uName, uSub);
      userInfo.append(av, uTxt);

      const close = document.createElement('button');
      close.type = 'button';
      close.className = 'p-2 rounded-full hover:bg-white/10 cursor-pointer';
      close.appendChild(createIcon('x', 18));
      close.addEventListener('click', () => {
        state.activeModal = null;
        renderOverlays();
      });
      top.append(userInfo, close);

      const statsGrid = document.createElement('div');
      statsGrid.className = 'grid grid-cols-2 gap-2.5';
      [
        { label: 'Total Pemutaran', value: lib.stats.totalPlays },
        { label: 'Lagu Disukai', value: lib.likedSongs.length },
        { label: 'Artis Diikuti', value: lib.followedArtists.length },
        { label: 'Playlist Kamu', value: lib.playlists.length },
      ].forEach((st) => {
        const box = document.createElement('div');
        box.className = 'rounded-xl bg-[#2a2a2a] p-3';
        const val = document.createElement('p');
        val.className = 'text-xl font-extrabold text-[#1ed760] tabular-nums';
        val.textContent = String(st.value);
        const lbl = document.createElement('p');
        lbl.className = 'text-xs text-[#b3b3b3] font-semibold';
        lbl.textContent = st.label;
        box.append(val, lbl);
        statsGrid.appendChild(box);
      });

      const clearBtn = document.createElement('button');
      clearBtn.type = 'button';
      clearBtn.className =
        'py-2.5 px-4 rounded-full bg-white/10 hover:bg-rose-500/25 text-xs font-bold text-white cursor-pointer';
      clearBtn.textContent = 'Bersihkan Riwayat Baru Diputar';
      clearBtn.addEventListener('click', () => {
        clearRecentPlays();
        showToast('Riwayat pemutaran dibersihkan.');
        state.activeModal = null;
        renderOverlays();
        renderMainView();
      });

      sheet.append(top, statsGrid, clearBtn);
      backdrop.appendChild(sheet);
      nodes.push(backdrop);
    }

    // 4. Queue Drawer Modal
    if (state.activeModal === 'queue') {
      const backdrop = document.createElement('div');
      backdrop.className =
        'fixed inset-0 z-[55] bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4';
      backdrop.addEventListener('click', (e) => {
        if (e.target === backdrop) {
          state.activeModal = null;
          renderOverlays();
        }
      });

      const sheet = document.createElement('div');
      sheet.className =
        'w-full max-w-lg max-h-[82vh] overflow-y-auto rounded-t-2xl sm:rounded-2xl bg-[#181818] text-white border border-white/10 p-4 flex flex-col gap-3 sp-sheet-enter';

      const head = document.createElement('div');
      head.className = 'flex items-center justify-between pb-1';
      const h3 = document.createElement('h3');
      h3.className = 'text-base font-extrabold';
      h3.textContent = `Antrean • ${state.queueContextLabel}`;
      const xBtn = document.createElement('button');
      xBtn.type = 'button';
      xBtn.className = 'p-1.5 rounded-full hover:bg-white/10 cursor-pointer';
      xBtn.appendChild(createIcon('x', 18));
      xBtn.addEventListener('click', () => {
        state.activeModal = null;
        renderOverlays();
      });
      head.append(h3, xBtn);
      sheet.appendChild(head);

      if (state.queue.length === 0) {
        const emp = document.createElement('p');
        emp.className = 'text-xs text-[#b3b3b3] py-4 text-center';
        emp.textContent = 'Belum ada antrean lagu.';
        sheet.appendChild(emp);
      } else {
        state.queue.forEach((s, idx) => {
          sheet.appendChild(
            buildTrackRow(s, state.queue, idx, state.queueContextLabel, {
              showAlbum: false,
              showDuration: true,
              showDownload: false,
            })
          );
        });
      }

      backdrop.appendChild(sheet);
      nodes.push(backdrop);
    }

    // 4B. Equalizer Modal Sheet (for Mobile & Quick Access)
    if (state.activeModal === 'eq') {
      const backdrop = document.createElement('div');
      backdrop.className =
        'fixed inset-0 z-[57] bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4';
      backdrop.addEventListener('click', (e) => {
        if (e.target === backdrop) {
          state.activeModal = null;
          renderOverlays();
        }
      });

      const sheet = document.createElement('div');
      sheet.className =
        'w-full max-w-md max-h-[88vh] overflow-y-auto rounded-t-2xl sm:rounded-2xl bg-[#181818] text-white border border-white/10 p-5 flex flex-col gap-4 sp-sheet-enter';

      const head = document.createElement('div');
      head.className = 'flex items-center justify-between gap-2';
      const titleWrap = document.createElement('div');
      titleWrap.className = 'flex items-center gap-2';
      titleWrap.appendChild(createIcon('sliders', 18, 'text-[#1ed760]'));
      const h3 = document.createElement('h3');
      h3.className = 'text-base font-extrabold';
      h3.textContent = 'Equalizer Audio 5-Band';
      titleWrap.appendChild(h3);

      const xBtn = document.createElement('button');
      xBtn.type = 'button';
      xBtn.className = 'p-1.5 rounded-full hover:bg-white/10 cursor-pointer';
      xBtn.setAttribute('aria-label', 'Tutup Equalizer');
      xBtn.appendChild(createIcon('x', 18));
      xBtn.addEventListener('click', () => {
        state.activeModal = null;
        renderOverlays();
      });
      head.append(titleWrap, xBtn);

      sheet.append(
        head,
        buildEqualizerCard({
          onDone: () => {
            renderOverlays();
            renderMainView();
          },
        })
      );
      backdrop.appendChild(sheet);
      nodes.push(backdrop);
    }

    // 5. Track Options Action Sheet (⋮)
    if (state.trackMenuSong) {
      const { song, list, index } = state.trackMenuSong;
      const lib = getLibrarySnapshot();
      const backdrop = document.createElement('div');
      backdrop.className =
        'fixed inset-0 z-[58] bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4';
      backdrop.addEventListener('click', (e) => {
        if (e.target === backdrop) {
          state.trackMenuSong = null;
          renderOverlays();
        }
      });

      const sheet = document.createElement('div');
      sheet.className =
        'w-full max-w-md rounded-t-2xl sm:rounded-2xl bg-[#242424] text-white border border-white/10 p-4 flex flex-col gap-3 sp-sheet-enter';

      const header = document.createElement('div');
      header.className = 'flex items-center gap-3 pb-3 border-b border-white/10';
      header.appendChild(createSpThumb(song.thumbnail, song.title, 'w-12 h-12', 'rounded-md'));
      const meta = document.createElement('div');
      meta.className = 'min-w-0 flex-1';
      const t = document.createElement('p');
      t.className = 'text-sm font-extrabold truncate';
      t.textContent = song.title;
      const a = document.createElement('p');
      a.className = 'text-xs text-[#b3b3b3] truncate';
      a.textContent = song.artist;
      meta.append(t, a);
      header.appendChild(meta);
      sheet.appendChild(header);

      const addMenuAction = (iconName, label, onClick) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className =
          'flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-white/10 text-left text-sm font-bold text-white cursor-pointer';
        btn.appendChild(createIcon(iconName, 18, 'text-[#b3b3b3]'));
        const span = document.createElement('span');
        span.textContent = label;
        btn.appendChild(span);
        btn.addEventListener('click', onClick);
        sheet.appendChild(btn);
      };

      const liked = isSongLiked(song.id);
      addMenuAction(liked ? 'checkCircle' : 'heart', liked ? 'Hapus dari Lagu yang Disukai' : 'Simpan ke Lagu yang Disukai', () => {
        const now = toggleLikeSong(song);
        showToast(now ? 'Disimpan ke Lagu yang Disukai.' : 'Dihapus dari Lagu yang Disukai.');
        state.trackMenuSong = null;
        syncMiniPlayer();
        renderOverlays();
        renderMainView();
      });

      addMenuAction('user', `Lihat Artis (${getPrimaryArtistName(song.artist)})`, () => {
        state.trackMenuSong = null;
        renderOverlays();
        openArtistModal(song.artist, song.thumbnail);
      });

      addMenuAction('download', 'Download Audio (MP4)', () => {
        state.trackMenuSong = null;
        renderOverlays();
        triggerDownload(song, list, index);
      });

      if (lib.playlists.length > 0) {
        const plHead = document.createElement('p');
        plHead.className = 'text-[11px] font-bold uppercase tracking-wider text-[#a7a7a7] px-3 pt-1';
        plHead.textContent = 'Tambahkan ke Playlist';
        sheet.appendChild(plHead);

        lib.playlists.forEach((pl) => {
          addMenuAction('listPlus', pl.name, () => {
            const added = addSongToPlaylist(pl.id, song);
            showToast(added ? `Ditambahkan ke "${pl.name}".` : `Sudah ada di "${pl.name}".`);
            state.trackMenuSong = null;
            renderOverlays();
            renderMainView();
          });
        });
      }

      backdrop.appendChild(sheet);
      nodes.push(backdrop);
    }

    return nodes;
  }

  function renderOverlays() {
    if (state.nowPlayingOpen && state.currentTrack) {
      if (!npRefs || npRenderedTrackId !== state.currentTrack.id) {
        refreshNowPlayingSheet({ preserveScroll: false, animate: !npRefs });
      }
    } else {
      npHost.innerHTML = '';
      npRefs = null;
      npRenderedTrackId = null;
    }

    modalsHost.innerHTML = '';
    renderModals().forEach((m) => modalsHost.appendChild(m));
    renderFullLyricsOverlay();
  }

  // Wire Mini-Player Interactions
  miniBar.addEventListener('click', () => {
    if (!state.currentTrack) return;
    state.nowPlayingOpen = true;
    renderOverlays();
  });

  miniPlayBtn.addEventListener('click', async (e) => {
    e.stopPropagation();
    if (!state.currentTrack) return;
    equalizer.ensureConnected();
    if (audio.paused) {
      try {
        await audio.play();
      } catch {
        showToast('Lagu tidak dapat diputar. Coba lagu lain.', 'error');
      }
    } else {
      audio.pause();
    }
  });

  miniNextBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    playNextTrack({ fromAutoEnd: false });
  });

  miniCloseBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    stopAndClosePlayer();
  });

  // Wire Native <audio> events
  audio.addEventListener('play', () => {
    if (isDisposed) return;
    state.isPlaying = true;
    syncMiniPlayer();
    syncNowPlayingControlsState();
    renderMainView();
    if (state.desktopPanelOpen && state.desktopPanelTab === 'queue') {
      renderDesktopSidePanel({ force: true });
    }
  });

  audio.addEventListener('pause', () => {
    if (isDisposed) return;
    state.isPlaying = false;
    syncMiniPlayer();
    syncNowPlayingControlsState();
    renderMainView();
    if (state.desktopPanelOpen && state.desktopPanelTab === 'queue') {
      renderDesktopSidePanel({ force: true });
    }
  });

  audio.addEventListener('timeupdate', () => {
    if (isDisposed) return;
    syncProgressEverywhere();
  });

  audio.addEventListener('loadedmetadata', () => {
    if (isDisposed) return;
    syncProgressEverywhere();
  });

  audio.addEventListener('durationchange', () => {
    if (isDisposed) return;
    syncProgressEverywhere();
  });

  audio.addEventListener('ended', () => {
    if (isDisposed) return;
    playNextTrack({ fromAutoEnd: true });
  });

  audio.addEventListener('error', () => {
    if (isDisposed || !state.currentTrack) return;
    state.isPlaying = false;
    syncMiniPlayer();
    syncNowPlayingControlsState();
    renderMainView();
    showToast('Lagu tidak dapat diputar. Coba lagu lain.', 'error');
  });

  const handleResize = () => {
    if (!isDisposed) syncFooterAndToastSpacing();
  };
  window.addEventListener('resize', handleResize);

  // Escape key closes top-most sheet/modal cleanly
  const handleKeyDown = (e) => {
    if (e.key !== 'Escape') return;
    if (state.fullLyricsOpen) {
      state.fullLyricsOpen = false;
      renderFullLyricsOverlay();
    } else if (state.trackMenuSong) {
      state.trackMenuSong = null;
      renderOverlays();
    } else if (state.artistModalProfile) {
      state.artistModalProfile = null;
      renderOverlays();
    } else if (state.activeModal) {
      state.activeModal = null;
      renderOverlays();
    } else if (state.nowPlayingOpen) {
      state.nowPlayingOpen = false;
      renderOverlays();
    }
  };
  window.addEventListener('keydown', handleKeyDown);

  // Full cleanup when navigating away from Music Search & Player
  const handleRouteChange = () => {
    isDisposed = true;
    if (glowRafId) {
      cancelAnimationFrame(glowRafId);
      glowRafId = null;
    }
    [searchAbort, detailAbort, lyricsAbort, translateAbort, meaningAbort, artistAbort, modalArtistAbort].forEach((c) => {
      if (c) c.abort();
    });
    if (fullLyricsScrollTimer) clearTimeout(fullLyricsScrollTimer);
    equalizer.dispose();
    audio.pause();
    audio.removeAttribute('src');
    audio.load();
    bottomDock.remove();
    overlayHost.remove();
    document.getElementById('trove-sp-full-lyrics')?.remove();
    const footerEl = document.querySelector('footer');
    if (footerEl) footerEl.style.paddingBottom = '';
    const toastEl = document.getElementById('trove-toast');
    if (toastEl) toastEl.style.bottom = '';
    window.removeEventListener('resize', handleResize);
    window.removeEventListener('keydown', handleKeyDown);
    window.removeEventListener('trove:route-change', handleRouteChange);
  };
  window.addEventListener('trove:route-change', handleRouteChange);

  // Initial render
  syncDesktopShellLayout();
  renderNavBar();
  renderMainView();
  renderDesktopSidePanel({ force: true });
  syncFooterAndToastSpacing();
  ensureHomeMixesLoaded();

  if (initialQuery) {
    queueMicrotask(() => runSearch(initialQuery, 1));
  }

  return rootWrap;
}
