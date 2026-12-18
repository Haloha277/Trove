import { createIcon } from '../icons.js';
import { sanitizeHttpUrl } from '../api.js';

const STORAGE_KEYS = {
  subs: 'trove-yt-subs-v1',
  likes: 'trove-yt-likes-v1',
  saved: 'trove-yt-saved-v1',
  history: 'trove-yt-history-v1',
};

const CATEGORIES = [
  { id: 'Beranda', label: 'Beranda', query: 'video populer indonesia terbaru', icon: 'home' },
  { id: 'Trending', label: 'Trending', query: 'trending youtube indonesia hari ini', icon: 'flame' },
  { id: 'Musik', label: 'Musik', query: 'lagu hits indonesia viral terbaru', icon: 'music' },
  { id: 'Gaming', label: 'Gaming', query: 'gaming indonesia terbaru walkthrough', icon: 'zap' },
  { id: 'Film', label: 'Film', query: 'trailer film terbaru subtitle indonesia', icon: 'film' },
  { id: 'Kartun', label: 'Kartun', query: 'doraemon bahasa indonesia', icon: 'tv' },
  { id: 'Podcast', label: 'Podcast', query: 'podcast indonesia populer terbaru', icon: 'radio' },
  { id: 'Berita', label: 'Berita', query: 'berita terkini indonesia hari ini', icon: 'newspaper' },
  { id: 'Live', label: 'Live', query: 'live streaming musik santai lofi', icon: 'activity' },
  { id: 'Subscription', label: 'Subscription', query: '', icon: 'heart' },
  { id: 'Saved', label: 'Tonton Nanti', query: '', icon: 'bookmark' },
];

const CHANNEL_COLORS = [
  'bg-[#C62828]',
  'bg-[#AD1457]',
  'bg-[#6A1B9A]',
  'bg-[#283593]',
  'bg-[#1565C0]',
  'bg-[#00695C]',
  'bg-[#2E7D32]',
  'bg-[#EF6C00]',
  'bg-[#D84315]',
  'bg-[#4527A0]',
];

function getChannelColor(name) {
  const str = String(name || 'YT');
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = (hash * 31 + str.charCodeAt(i)) >>> 0;
  }
  return CHANNEL_COLORS[hash % CHANNEL_COLORS.length];
}

function loadJsonStorage(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}

function saveJsonStorage(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // abaikan jika storage penuh
  }
}

function extractYouTubeId(raw) {
  if (!raw || typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) return trimmed;
  try {
    const u = new URL(trimmed);
    const v = u.searchParams.get('v');
    if (v && /^[a-zA-Z0-9_-]{11}$/.test(v)) return v;
    const m = u.pathname.match(/\/(?:embed|shorts|v)\/([a-zA-Z0-9_-]{11})/);
    if (m) return m[1];
    if (u.hostname.includes('youtu.be')) {
      const seg = u.pathname.replace(/^\/+/, '').split('/')[0];
      if (/^[a-zA-Z0-9_-]{11}$/.test(seg)) return seg;
    }
  } catch {
    // abaikan URL tidak valid
  }
  return '';
}

function formatDurationSeconds(totalSeconds) {
  const sec = Math.max(0, Math.floor(Number(totalSeconds) || 0));
  if (sec <= 0) return '';
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  const pad = (n) => String(n).padStart(2, '0');
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`;
}

function formatViewsId(rawViews) {
  const num = Number(rawViews);
  if (!Number.isFinite(num) || num <= 0) return 'Baru ditonton';
  if (num >= 1_000_000_000) return `${(num / 1_000_000_000).toFixed(1).replace(/\.0$/, '')} M x ditonton`;
  if (num >= 1_000_000) return `${(num / 1_000_000).toFixed(1).replace('.', ',').replace(/,0$/, '')} jt x ditonton`;
  if (num >= 1_000) return `${(num / 1_000).toFixed(1).replace('.', ',').replace(/,0$/, '')} rb x ditonton`;
  return `${num} x ditonton`;
}

function formatChannelHandle(name) {
  const clean = String(name || 'youtube')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
  return `@${clean || 'channel'}`;
}

function normalizeVideo(raw, idx = 0) {
  const obj = raw && typeof raw === 'object' ? raw : {};
  const playback = obj.playback && typeof obj.playback === 'object' ? obj.playback : {};
  const authorObj = obj.author && typeof obj.author === 'object' ? obj.author : {};
  const durationObj = obj.duration && typeof obj.duration === 'object' ? obj.duration : {};

  const videoId =
    extractYouTubeId(obj.videoId) ||
    extractYouTubeId(obj.id) ||
    extractYouTubeId(obj.url) ||
    extractYouTubeId(playback.embedUrl);

  if (!videoId) return null;

  const title =
    typeof obj.title === 'string' && obj.title.trim()
      ? obj.title.trim()
      : `Video YouTube #${idx + 1}`;

  const thumbnail =
    sanitizeHttpUrl(obj.thumbnail) ||
    `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;

  const durationSeconds = Number(durationObj.seconds ?? obj.seconds) || 0;
  const durationTimestamp =
    typeof durationObj.timestamp === 'string' && durationObj.timestamp.trim()
      ? durationObj.timestamp.trim()
      : typeof obj.timestamp === 'string' && obj.timestamp.trim()
        ? obj.timestamp.trim()
        : formatDurationSeconds(durationSeconds);

  const isLive =
    Boolean(obj.isLive) ||
    (durationSeconds === 0 && (!durationTimestamp || durationTimestamp === '0:00'));

  const authorName =
    typeof authorObj.name === 'string' && authorObj.name.trim()
      ? authorObj.name.trim()
      : typeof obj.author === 'string' && obj.author.trim()
        ? obj.author.trim()
        : 'Channel YouTube';

  const authorUrl = sanitizeHttpUrl(authorObj.url) || '';
  const views = Number(obj.views) || 0;
  const uploadedAt =
    typeof obj.ago === 'string' && obj.ago.trim()
      ? obj.ago.trim()
      : typeof obj.uploadedAt === 'string' && obj.uploadedAt.trim()
        ? obj.uploadedAt.trim()
        : '';

  return {
    videoId,
    title,
    thumbnail,
    durationSeconds,
    durationTimestamp: isLive ? 'LIVE' : durationTimestamp,
    isLive,
    views,
    uploadedAt,
    authorName,
    authorUrl,
    watchUrl: `https://youtu.be/${videoId}`,
  };
}

function buildOfficialEmbedUrl(videoId, { loop = false, captions = false } = {}) {
  const safeId = extractYouTubeId(videoId);
  if (!safeId) return '';
  const params = new URLSearchParams({
    autoplay: '1',
    rel: '0',
    modestbranding: '1',
    enablejsapi: '1',
  });
  if (loop) {
    params.set('loop', '1');
    params.set('playlist', safeId);
  }
  if (captions) {
    params.set('cc_load_policy', '1');
  }
  return `https://www.youtube.com/embed/${encodeURIComponent(safeId)}?${params.toString()}`;
}

async function fetchYouTubeVideos(query, { signal, timeoutMs = 15000 } = {}) {
  const cleanQuery = String(query || '').trim();
  if (!cleanQuery) return [];

  const endpoint = new URL('/api/ytplay', window.location.origin);
  endpoint.searchParams.set('q', cleanQuery.slice(0, 120));

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const onCallerAbort = () => controller.abort();
  if (signal) {
    if (signal.aborted) {
      clearTimeout(timer);
      throw new DOMException('Aborted', 'AbortError');
    }
    signal.addEventListener('abort', onCallerAbort, { once: true });
  }

  try {
    const res = await fetch(endpoint.toString(), {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    const json = await res.json().catch(() => null);
    if (!res.ok || !json || json.success === false) {
      throw new Error(json?.error || 'Gagal memuat video YouTube dari server.');
    }
    const items = Array.isArray(json.result) ? json.result : [];
    const normalized = items
      .map((item, idx) => normalizeVideo(item, idx))
      .filter(Boolean);

    // Deduplikasi videoId
    const seen = new Set();
    return normalized.filter((v) => {
      if (seen.has(v.videoId)) return false;
      seen.add(v.videoId);
      return true;
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw err;
    }
    throw new Error(
      err instanceof Error && err.message
        ? err.message
        : 'Gagal terhubung ke layanan video YouTube.'
    );
  } finally {
    clearTimeout(timer);
    if (signal) signal.removeEventListener('abort', onCallerAbort);
  }
}

function createChannelAvatar(name, sizeClass = 'w-9 h-9 text-sm') {
  const avatar = document.createElement('div');
  avatar.className = `${sizeClass} ${getChannelColor(name)} rounded-full shrink-0 flex items-center justify-center font-bold text-white select-none border border-white/10`;
  const letter = String(name || 'Y').trim().charAt(0).toUpperCase() || 'Y';
  avatar.textContent = letter;
  return avatar;
}

function createVideoThumbnail(video, { rounded = 'rounded-xl', aspect = 'aspect-video' } = {}) {
  const wrap = document.createElement('div');
  wrap.className = `relative w-full ${aspect} ${rounded} overflow-hidden bg-[#1B1B1B] shrink-0`;

  const img = document.createElement('img');
  img.src = video.thumbnail;
  img.alt = video.title;
  img.loading = 'lazy';
  img.decoding = 'async';
  img.referrerPolicy = 'no-referrer';
  img.className =
    'w-full h-full object-cover block transition-transform duration-300 group-hover:scale-[1.03]';
  img.addEventListener('error', () => {
    if (img.src !== `https://i.ytimg.com/vi/${video.videoId}/hqdefault.jpg`) {
      img.src = `https://i.ytimg.com/vi/${video.videoId}/hqdefault.jpg`;
      return;
    }
    wrap.innerHTML = '';
    const fb = document.createElement('div');
    fb.className = 'w-full h-full flex flex-col items-center justify-center gap-1.5 text-[#AAAAAA] p-3';
    fb.appendChild(createIcon('youtube', 28, 'text-[#FF0033]'));
    const txt = document.createElement('span');
    txt.className = 'text-[11px] font-medium text-center line-clamp-2';
    txt.textContent = video.title;
    fb.appendChild(txt);
    wrap.appendChild(fb);
  });

  wrap.appendChild(img);

  if (video.isLive) {
    const liveBadge = document.createElement('span');
    liveBadge.className =
      'absolute left-2 bottom-2 px-1.5 py-0.5 rounded bg-[#FF0033] text-white text-[10px] font-bold tracking-wider uppercase shadow';
    liveBadge.textContent = 'LIVE';
    wrap.appendChild(liveBadge);
  } else if (video.durationTimestamp) {
    const durBadge = document.createElement('span');
    durBadge.className =
      'absolute right-2 bottom-2 px-1.5 py-0.5 rounded bg-black/80 text-white text-[11px] font-semibold tabular-nums';
    durBadge.textContent = video.durationTimestamp;
    wrap.appendChild(durBadge);
  }

  return wrap;
}

function createSkeletonGrid(count = 8) {
  const grid = document.createElement('div');
  grid.className = 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-x-4 gap-y-7';
  grid.setAttribute('role', 'status');
  grid.setAttribute('aria-label', 'Memuat video YouTube...');

  for (let i = 0; i < count; i++) {
    const card = document.createElement('div');
    card.className = 'flex flex-col gap-3';

    const thumb = document.createElement('div');
    thumb.className = 'yt-shimmer w-full aspect-video rounded-xl';

    const row = document.createElement('div');
    row.className = 'flex items-start gap-3';
    const av = document.createElement('div');
    av.className = 'yt-shimmer w-9 h-9 rounded-full shrink-0';
    const lines = document.createElement('div');
    lines.className = 'flex-1 flex flex-col gap-2';
    const l1 = document.createElement('div');
    l1.className = 'yt-shimmer h-4 w-11/12 rounded';
    const l2 = document.createElement('div');
    l2.className = 'yt-shimmer h-3.5 w-2/3 rounded';
    lines.append(l1, l2);
    row.append(av, lines);

    card.append(thumb, row);
    grid.appendChild(card);
  }
  return grid;
}

export function renderYouTubeTool({ initialParams = {}, showToast } = {}) {
  const root = document.createElement('div');
  root.className =
    'yt-shell w-full rounded-2xl bg-[#0F0F0F] text-[#F1F1F1] border border-[#272727] shadow-2xl overflow-hidden flex flex-col min-h-[76vh] relative';

  const initialVideoId = extractYouTubeId(initialParams.v || initialParams.videoId || '');
  const initialQuery = typeof initialParams.q === 'string' ? initialParams.q.trim() : '';

  const state = {
    view: initialVideoId ? 'watch' : initialQuery ? 'search' : 'home',
    activeCategory: 'Beranda',
    sidebarOpen: typeof window !== 'undefined' ? window.innerWidth >= 1024 : true,
    mobileDrawerOpen: false,
    mobileSearchOpen: false,
    searchQuery: initialQuery,
    feedVideos: [],
    searchVideos: [],
    relatedVideos: [],
    relatedTab: 'Semua',
    currentVideo: initialVideoId
      ? {
          videoId: initialVideoId,
          title: 'Memutar Video YouTube',
          thumbnail: `https://i.ytimg.com/vi/${initialVideoId}/hqdefault.jpg`,
          durationSeconds: 0,
          durationTimestamp: '',
          isLive: false,
          views: 0,
          uploadedAt: '',
          authorName: 'YouTube',
          authorUrl: '',
          watchUrl: `https://youtu.be/${initialVideoId}`,
        }
      : null,
    loading: false,
    relatedLoading: false,
    error: null,
    descExpanded: false,
    ambientMode: true,
    theaterMode: false,
    loopVideo: false,
    captionsOn: false,
    sleepTimerMinutes: 0,
    settingsOpen: false,
    moreVideosModalOpen: false,
    notifOpen: false,
    subscribedChannels: new Set(loadJsonStorage(STORAGE_KEYS.subs, [])),
    likedVideos: new Set(loadJsonStorage(STORAGE_KEYS.likes, [])),
    dislikedVideos: new Set(),
    savedVideos: loadJsonStorage(STORAGE_KEYS.saved, []),
    watchHistory: loadJsonStorage(STORAGE_KEYS.history, []),
  };

  let activeAbort = null;
  let relatedAbort = null;
  let sleepTimerHandle = null;
  let activeIframeEl = null;
  let disposed = false;

  const clearSleepTimer = () => {
    if (sleepTimerHandle) {
      clearTimeout(sleepTimerHandle);
      sleepTimerHandle = null;
    }
  };

  const setSleepTimer = (minutes) => {
    clearSleepTimer();
    state.sleepTimerMinutes = minutes;
    if (minutes > 0) {
      sleepTimerHandle = setTimeout(() => {
        if (disposed) return;
        state.sleepTimerMinutes = 0;
        if (activeIframeEl && activeIframeEl.contentWindow) {
          try {
            activeIframeEl.contentWindow.postMessage(
              JSON.stringify({ event: 'command', func: 'pauseVideo', args: [] }),
              'https://www.youtube.com'
            );
          } catch {
            // abaikan
          }
        }
        showToast?.('Timer tidur berakhir — pemutaran dijeda.');
        render();
      }, minutes * 60 * 1000);
      showToast?.(`Timer tidur diatur ${minutes} menit.`);
    } else {
      showToast?.('Timer tidur dinonaktifkan.');
    }
  };

  const cleanup = () => {
    disposed = true;
    clearSleepTimer();
    if (activeAbort) activeAbort.abort();
    if (relatedAbort) relatedAbort.abort();
    window.removeEventListener('trove:route-change', cleanup);
  };
  window.addEventListener('trove:route-change', cleanup);

  const isSaved = (videoId) => state.savedVideos.some((v) => v.videoId === videoId);

  const toggleSaveVideo = (video) => {
    if (!video?.videoId) return;
    if (isSaved(video.videoId)) {
      state.savedVideos = state.savedVideos.filter((v) => v.videoId !== video.videoId);
      showToast?.('Dihapus dari Tonton Nanti.');
    } else {
      state.savedVideos = [video, ...state.savedVideos.filter((v) => v.videoId !== video.videoId)].slice(0, 40);
      showToast?.('Disimpan ke Tonton Nanti.');
    }
    saveJsonStorage(STORAGE_KEYS.saved, state.savedVideos);
    render();
  };

  const toggleSubscribe = (channelName) => {
    const key = String(channelName || '').trim();
    if (!key) return;
    if (state.subscribedChannels.has(key)) {
      state.subscribedChannels.delete(key);
      showToast?.(`Berhenti subscribe ${key}.`);
    } else {
      state.subscribedChannels.add(key);
      showToast?.(`Berhasil subscribe ${key}!`);
    }
    saveJsonStorage(STORAGE_KEYS.subs, Array.from(state.subscribedChannels));
    render();
  };

  const toggleLike = (videoId) => {
    if (!videoId) return;
    state.dislikedVideos.delete(videoId);
    if (state.likedVideos.has(videoId)) {
      state.likedVideos.delete(videoId);
    } else {
      state.likedVideos.add(videoId);
      showToast?.('Video disukai.');
    }
    saveJsonStorage(STORAGE_KEYS.likes, Array.from(state.likedVideos));
    render();
  };

  const toggleDislike = (videoId) => {
    if (!videoId) return;
    state.likedVideos.delete(videoId);
    saveJsonStorage(STORAGE_KEYS.likes, Array.from(state.likedVideos));
    if (state.dislikedVideos.has(videoId)) {
      state.dislikedVideos.delete(videoId);
    } else {
      state.dislikedVideos.add(videoId);
    }
    render();
  };

  const shareVideo = async (video) => {
    const url = video?.watchUrl || `https://youtu.be/${video?.videoId || ''}`;
    try {
      await navigator.clipboard.writeText(url);
      showToast?.('Tautan video YouTube disalin!');
    } catch {
      showToast?.(`Tautan: ${url}`);
    }
  };

  const recordHistory = (video) => {
    if (!video?.videoId) return;
    state.watchHistory = [
      video,
      ...state.watchHistory.filter((v) => v.videoId !== video.videoId),
    ].slice(0, 16);
    saveJsonStorage(STORAGE_KEYS.history, state.watchHistory);
  };

  async function loadCategoryFeed(categoryId = state.activeCategory) {
    state.activeCategory = categoryId;
    state.view = 'home';
    state.error = null;
    state.mobileDrawerOpen = false;
    state.notifOpen = false;

    if (categoryId === 'Saved') {
      state.loading = false;
      state.feedVideos = state.savedVideos;
      render();
      return;
    }

    if (categoryId === 'Subscription') {
      const subs = Array.from(state.subscribedChannels);
      if (subs.length === 0) {
        state.loading = false;
        state.feedVideos = [];
        render();
        return;
      }
      if (activeAbort) activeAbort.abort();
      activeAbort = new AbortController();
      state.loading = true;
      render();
      try {
        const list = await fetchYouTubeVideos(subs.slice(0, 2).join(' '), {
          signal: activeAbort.signal,
        });
        if (!disposed) {
          state.feedVideos = list;
          state.loading = false;
          render();
        }
      } catch (err) {
        if (err?.name === 'AbortError' || disposed) return;
        state.loading = false;
        state.error = err?.message || 'Gagal memuat video langganan.';
        render();
      }
      return;
    }

    const cat = CATEGORIES.find((c) => c.id === categoryId) || CATEGORIES[0];
    if (activeAbort) activeAbort.abort();
    activeAbort = new AbortController();
    state.loading = true;
    render();

    try {
      const list = await fetchYouTubeVideos(cat.query, { signal: activeAbort.signal });
      if (!disposed) {
        state.feedVideos = list;
        state.loading = false;
        render();
      }
    } catch (err) {
      if (err?.name === 'AbortError' || disposed) return;
      state.loading = false;
      state.error = err?.message || 'Gagal memuat beranda YouTube.';
      render();
    }
  }

  async function performSearch(queryText) {
    const clean = String(queryText || '').trim();
    if (!clean) {
      loadCategoryFeed('Beranda');
      return;
    }
    state.searchQuery = clean;
    state.view = 'search';
    state.error = null;
    state.mobileSearchOpen = false;
    state.mobileDrawerOpen = false;
    state.notifOpen = false;

    if (activeAbort) activeAbort.abort();
    activeAbort = new AbortController();
    state.loading = true;
    render();

    try {
      const list = await fetchYouTubeVideos(clean, { signal: activeAbort.signal });
      if (!disposed) {
        state.searchVideos = list;
        state.loading = false;
        render();
      }
    } catch (err) {
      if (err?.name === 'AbortError' || disposed) return;
      state.loading = false;
      state.error = err?.message || 'Gagal mencari video YouTube.';
      render();
    }
  }

  async function loadRelatedVideos(video) {
    if (!video?.videoId) return;
    if (relatedAbort) relatedAbort.abort();
    relatedAbort = new AbortController();

    const pool = [...state.searchVideos, ...state.feedVideos].filter(
      (v) => v.videoId !== video.videoId
    );
    if (pool.length >= 4) {
      state.relatedVideos = pool;
    }

    state.relatedLoading = true;
    const words = String(video.title || '')
      .replace(/[^\p{L}\p{N}\s]/gu, ' ')
      .trim()
      .split(/\s+/)
      .slice(0, 4)
      .join(' ');
    const query = words || video.authorName || 'video populer indonesia';

    try {
      const fetched = await fetchYouTubeVideos(query, { signal: relatedAbort.signal });
      if (disposed) return;
      const merged = [];
      const seen = new Set([video.videoId]);
      for (const item of [...fetched, ...pool]) {
        if (!item?.videoId || seen.has(item.videoId)) continue;
        seen.add(item.videoId);
        merged.push(item);
      }
      state.relatedVideos = merged;
      state.relatedLoading = false;
      render();
    } catch (err) {
      if (err?.name === 'AbortError' || disposed) return;
      state.relatedLoading = false;
      render();
    }
  }

  function openWatchVideo(video) {
    if (!video?.videoId) return;
    state.currentVideo = video;
    state.view = 'watch';
    state.descExpanded = false;
    state.settingsOpen = false;
    state.moreVideosModalOpen = false;
    state.notifOpen = false;
    recordHistory(video);
    render();
    loadRelatedVideos(video);
    root.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  // --------------------------------------------------------------------------
  // Header Builder
  // --------------------------------------------------------------------------
  function renderHeader() {
    const header = document.createElement('header');
    header.className =
      'sticky top-0 z-30 h-14 px-3 sm:px-4 bg-[#0F0F0F]/95 backdrop-blur-md border-b border-[#272727] flex items-center justify-between gap-2 sm:gap-4';

    if (state.mobileSearchOpen) {
      const mobileForm = document.createElement('form');
      mobileForm.className = 'w-full flex items-center gap-2';
      const backBtn = document.createElement('button');
      backBtn.type = 'button';
      backBtn.setAttribute('aria-label', 'Tutup pencarian');
      backBtn.className =
        'w-9 h-9 rounded-full hover:bg-[#272727] flex items-center justify-center shrink-0 cursor-pointer';
      backBtn.appendChild(createIcon('arrowLeft', 20));
      backBtn.addEventListener('click', () => {
        state.mobileSearchOpen = false;
        render();
      });

      const inputWrap = document.createElement('div');
      inputWrap.className =
        'flex-1 flex items-center bg-[#212121] rounded-full px-3.5 py-1.5 border border-[#303030] focus-within:border-[#3EA6FF]';
      const mInput = document.createElement('input');
      mInput.type = 'search';
      mInput.value = state.searchQuery;
      mInput.placeholder = 'Telusuri YouTube...';
      mInput.className =
        'w-full bg-transparent text-sm text-[#F1F1F1] placeholder:text-[#8E8E8E] outline-none';
      inputWrap.appendChild(mInput);

      const submitBtn = document.createElement('button');
      submitBtn.type = 'submit';
      submitBtn.setAttribute('aria-label', 'Cari');
      submitBtn.className =
        'w-9 h-9 rounded-full bg-[#272727] hover:bg-[#3F3F3F] flex items-center justify-center shrink-0 cursor-pointer';
      submitBtn.appendChild(createIcon('search', 18));

      mobileForm.append(backBtn, inputWrap, submitBtn);
      mobileForm.addEventListener('submit', (e) => {
        e.preventDefault();
        performSearch(mInput.value);
      });
      header.appendChild(mobileForm);
      setTimeout(() => mInput.focus(), 20);
      return header;
    }

    // Left: Hamburger + YouTube Brand
    const left = document.createElement('div');
    left.className = 'flex items-center gap-2 sm:gap-3 shrink-0';

    const menuBtn = document.createElement('button');
    menuBtn.type = 'button';
    menuBtn.setAttribute('aria-label', 'Toggle menu samping');
    menuBtn.className =
      'w-9 h-9 rounded-full hover:bg-[#272727] flex items-center justify-center text-[#F1F1F1] cursor-pointer transition-colors';
    menuBtn.appendChild(createIcon('menu', 20));
    menuBtn.addEventListener('click', () => {
      if (window.innerWidth >= 1024) {
        state.sidebarOpen = !state.sidebarOpen;
      } else {
        state.mobileDrawerOpen = !state.mobileDrawerOpen;
      }
      render();
    });

    const brandBtn = document.createElement('button');
    brandBtn.type = 'button';
    brandBtn.className = 'flex items-center gap-1.5 cursor-pointer group';
    brandBtn.addEventListener('click', () => {
      state.searchQuery = '';
      loadCategoryFeed('Beranda');
    });

    const logoPill = document.createElement('span');
    logoPill.className =
      'w-8 h-5.5 rounded-md bg-[#FF0000] text-white flex items-center justify-center shadow-sm';
    logoPill.appendChild(createIcon('play', 12, 'fill-current'));

    const wordmark = document.createElement('span');
    wordmark.className = 'text-lg font-extrabold tracking-tight text-white';
    wordmark.textContent = 'YouTube';

    brandBtn.append(logoPill, wordmark);
    left.append(menuBtn, brandBtn);

    // Center: Desktop Search Bar
    const searchForm = document.createElement('form');
    searchForm.className =
      'hidden md:flex items-center flex-1 max-w-[560px] mx-auto h-10 rounded-full overflow-hidden border border-[#303030] bg-[#121212] focus-within:border-[#3EA6FF]';

    const searchInput = document.createElement('input');
    searchInput.type = 'text';
    searchInput.value = state.searchQuery;
    searchInput.placeholder = 'Telusuri video, kartun, musik, atau channel...';
    searchInput.setAttribute('aria-label', 'Telusuri video YouTube');
    searchInput.className =
      'flex-1 h-full px-4 bg-transparent text-sm text-[#F1F1F1] placeholder:text-[#8E8E8E] outline-none';

    const clearBtn = document.createElement('button');
    clearBtn.type = 'button';
    clearBtn.setAttribute('aria-label', 'Bersihkan pencarian');
    clearBtn.className = state.searchQuery
      ? 'px-2 text-[#AAAAAA] hover:text-white cursor-pointer'
      : 'hidden';
    clearBtn.appendChild(createIcon('x', 16));
    clearBtn.addEventListener('click', () => {
      searchInput.value = '';
      state.searchQuery = '';
      clearBtn.className = 'hidden';
      searchInput.focus();
    });

    searchInput.addEventListener('input', () => {
      clearBtn.className = searchInput.value
        ? 'px-2 text-[#AAAAAA] hover:text-white cursor-pointer'
        : 'hidden';
    });

    const searchBtn = document.createElement('button');
    searchBtn.type = 'submit';
    searchBtn.setAttribute('aria-label', 'Cari');
    searchBtn.className =
      'h-full px-5 bg-[#222222] hover:bg-[#2F2F2F] border-l border-[#303030] text-[#F1F1F1] flex items-center justify-center cursor-pointer transition-colors';
    searchBtn.appendChild(createIcon('search', 18));

    searchForm.append(searchInput, clearBtn, searchBtn);
    searchForm.addEventListener('submit', (e) => {
      e.preventDefault();
      performSearch(searchInput.value);
    });

    // Right: Notifications + Mobile Search + Refresh
    const right = document.createElement('div');
    right.className = 'flex items-center gap-1.5 sm:gap-2 shrink-0 relative';

    const refreshBtn = document.createElement('button');
    refreshBtn.type = 'button';
    refreshBtn.title = 'Muat ulang feed';
    refreshBtn.setAttribute('aria-label', 'Muat ulang feed');
    refreshBtn.className =
      'hidden sm:flex w-9 h-9 rounded-full hover:bg-[#272727] items-center justify-center text-[#F1F1F1] cursor-pointer';
    refreshBtn.appendChild(createIcon('refresh', 18));
    refreshBtn.addEventListener('click', () => {
      if (state.view === 'search' && state.searchQuery) performSearch(state.searchQuery);
      else if (state.view === 'watch' && state.currentVideo) loadRelatedVideos(state.currentVideo);
      else loadCategoryFeed(state.activeCategory);
    });

    const bellBtn = document.createElement('button');
    bellBtn.type = 'button';
    bellBtn.setAttribute('aria-label', 'Notifikasi & Aktivitas');
    bellBtn.className =
      'relative w-9 h-9 rounded-full hover:bg-[#272727] flex items-center justify-center text-[#F1F1F1] cursor-pointer';
    bellBtn.appendChild(createIcon('bell', 20));
    const badgeCount = Math.min(9, state.savedVideos.length + (state.feedVideos.length > 0 ? 1 : 0));
    if (badgeCount > 0) {
      const badge = document.createElement('span');
      badge.className =
        'absolute top-1 right-1 min-w-[16px] h-4 px-1 rounded-full bg-[#FF0033] text-white text-[10px] font-bold flex items-center justify-center leading-none';
      badge.textContent = String(badgeCount);
      bellBtn.appendChild(badge);
    }
    bellBtn.addEventListener('click', () => {
      state.notifOpen = !state.notifOpen;
      render();
    });

    const mobSearchBtn = document.createElement('button');
    mobSearchBtn.type = 'button';
    mobSearchBtn.setAttribute('aria-label', 'Cari video');
    mobSearchBtn.className =
      'md:hidden w-9 h-9 rounded-full hover:bg-[#272727] flex items-center justify-center text-[#F1F1F1] cursor-pointer';
    mobSearchBtn.appendChild(createIcon('search', 20));
    mobSearchBtn.addEventListener('click', () => {
      state.mobileSearchOpen = true;
      render();
    });

    right.append(refreshBtn, bellBtn, mobSearchBtn);

    if (state.notifOpen) {
      const pop = document.createElement('div');
      pop.className =
        'absolute right-0 top-12 w-72 sm:w-80 rounded-xl bg-[#212121] border border-[#383838] shadow-2xl p-3 z-50 flex flex-col gap-2';
      const popHead = document.createElement('div');
      popHead.className = 'flex items-center justify-between border-b border-[#333333] pb-2';
      const popTitle = document.createElement('span');
      popTitle.className = 'text-sm font-bold text-white';
      popTitle.textContent = 'Aktivitas Anda';
      const popClose = document.createElement('button');
      popClose.type = 'button';
      popClose.className = 'text-[#AAAAAA] hover:text-white cursor-pointer';
      popClose.appendChild(createIcon('x', 16));
      popClose.addEventListener('click', () => {
        state.notifOpen = false;
        render();
      });
      popHead.append(popTitle, popClose);
      pop.appendChild(popHead);

      const items = [
        {
          label: `Feed "${state.activeCategory}" siap (${state.feedVideos.length} video)`,
          action: () => loadCategoryFeed(state.activeCategory),
        },
        {
          label: `Tonton Nanti: ${state.savedVideos.length} video tersimpan`,
          action: () => loadCategoryFeed('Saved'),
        },
        {
          label: `Channel di-subscribe: ${state.subscribedChannels.size}`,
          action: () => loadCategoryFeed('Subscription'),
        },
      ];
      items.forEach((it) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className =
          'w-full text-left px-2.5 py-2 rounded-lg text-xs text-[#E5E5E5] hover:bg-[#333333] cursor-pointer transition-colors';
        btn.textContent = it.label;
        btn.addEventListener('click', () => {
          state.notifOpen = false;
          it.action();
        });
        pop.appendChild(btn);
      });
      right.appendChild(pop);
    }

    header.append(left, searchForm, right);
    return header;
  }

  // --------------------------------------------------------------------------
  // Category Chips Bar
  // --------------------------------------------------------------------------
  function renderCategoryChips() {
    const bar = document.createElement('div');
    bar.className =
      'yt-no-scrollbar flex items-center gap-2 px-3 sm:px-5 py-2.5 bg-[#0F0F0F] border-b border-[#222222] overflow-x-auto';

    CATEGORIES.forEach((cat) => {
      const active = state.view === 'home' && state.activeCategory === cat.id;
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = active
        ? 'px-3.5 py-1.5 rounded-lg bg-[#F1F1F1] text-[#0F0F0F] text-xs sm:text-[13px] font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors'
        : 'px-3.5 py-1.5 rounded-lg bg-[#272727] hover:bg-[#3F3F3F] text-[#F1F1F1] text-xs sm:text-[13px] font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors';
      chip.textContent = cat.label;
      chip.addEventListener('click', () => loadCategoryFeed(cat.id));
      bar.appendChild(chip);
    });

    return bar;
  }

  // --------------------------------------------------------------------------
  // Sidebar Rail / Drawer
  // --------------------------------------------------------------------------
  function renderSidebar() {
    const navItems = [
      { id: 'Beranda', label: 'Beranda', icon: 'home' },
      { id: 'Trending', label: 'Trending', icon: 'flame' },
      { id: 'Subscription', label: 'Subscription', icon: 'heart' },
      { id: 'Saved', label: 'Tonton Nanti', icon: 'bookmark' },
      { id: 'Musik', label: 'Musik', icon: 'music' },
      { id: 'Gaming', label: 'Gaming', icon: 'zap' },
      { id: 'Film', label: 'Film', icon: 'film' },
      { id: 'Kartun', label: 'Kartun & Anime', icon: 'tv' },
      { id: 'Podcast', label: 'Podcast', icon: 'radio' },
      { id: 'Berita', label: 'Berita', icon: 'newspaper' },
    ];

    const aside = document.createElement('aside');
    const expanded = state.sidebarOpen;
    aside.className = expanded
      ? 'hidden lg:flex flex-col w-56 shrink-0 bg-[#0F0F0F] border-r border-[#222222] p-2.5 gap-1 overflow-y-auto'
      : 'hidden lg:flex flex-col w-[74px] shrink-0 bg-[#0F0F0F] border-r border-[#222222] p-2 gap-1.5 items-center';

    navItems.forEach((item, idx) => {
      if (expanded && idx === 4) {
        const divLine = document.createElement('div');
        divLine.className = 'my-2 border-t border-[#272727]';
        const secTitle = document.createElement('div');
        secTitle.className = 'px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[#AAAAAA]';
        secTitle.textContent = 'Eksplorasi';
        aside.append(divLine, secTitle);
      }

      const active = state.view === 'home' && state.activeCategory === item.id;
      const btn = document.createElement('button');
      btn.type = 'button';
      if (expanded) {
        btn.className = active
          ? 'w-full flex items-center gap-4 px-3 py-2.5 rounded-xl bg-[#272727] text-white text-sm font-semibold cursor-pointer transition-colors'
          : 'w-full flex items-center gap-4 px-3 py-2.5 rounded-xl hover:bg-[#1F1F1F] text-[#E5E5E5] text-sm font-medium cursor-pointer transition-colors';
        btn.appendChild(createIcon(item.icon, 19, active ? 'text-white shrink-0' : 'text-[#AAAAAA] shrink-0'));
        const lbl = document.createElement('span');
        lbl.className = 'truncate';
        lbl.textContent = item.label;
        btn.appendChild(lbl);
      } else {
        btn.className = active
          ? 'w-full flex flex-col items-center justify-center gap-1 py-2.5 px-1 rounded-xl bg-[#272727] text-white cursor-pointer'
          : 'w-full flex flex-col items-center justify-center gap-1 py-2.5 px-1 rounded-xl hover:bg-[#1F1F1F] text-[#CCCCCC] cursor-pointer';
        btn.appendChild(createIcon(item.icon, 19));
        const lbl = document.createElement('span');
        lbl.className = 'text-[10px] font-medium truncate max-w-full';
        lbl.textContent = item.label.split(' ')[0];
        btn.appendChild(lbl);
      }
      btn.addEventListener('click', () => loadCategoryFeed(item.id));
      aside.appendChild(btn);
    });

    return aside;
  }

  function renderMobileDrawer() {
    if (!state.mobileDrawerOpen) return null;
    const backdrop = document.createElement('div');
    backdrop.className = 'lg:hidden fixed inset-0 z-50 bg-black/70 flex';
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) {
        state.mobileDrawerOpen = false;
        render();
      }
    });

    const panel = document.createElement('div');
    panel.className =
      'w-64 max-w-[80vw] h-full bg-[#0F0F0F] border-r border-[#272727] p-3 flex flex-col gap-1 overflow-y-auto';

    const top = document.createElement('div');
    top.className = 'flex items-center justify-between px-2 py-2 mb-2 border-b border-[#272727]';
    const brand = document.createElement('div');
    brand.className = 'flex items-center gap-2';
    const logoPill = document.createElement('span');
    logoPill.className = 'w-7 h-5 rounded bg-[#FF0000] text-white flex items-center justify-center';
    logoPill.appendChild(createIcon('play', 11, 'fill-current'));
    const txt = document.createElement('span');
    txt.className = 'text-base font-extrabold text-white';
    txt.textContent = 'YouTube';
    brand.append(logoPill, txt);

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'w-8 h-8 rounded-full hover:bg-[#272727] flex items-center justify-center text-white cursor-pointer';
    closeBtn.appendChild(createIcon('x', 18));
    closeBtn.addEventListener('click', () => {
      state.mobileDrawerOpen = false;
      render();
    });
    top.append(brand, closeBtn);
    panel.appendChild(top);

    CATEGORIES.forEach((cat) => {
      const active = state.view === 'home' && state.activeCategory === cat.id;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = active
        ? 'w-full flex items-center gap-3.5 px-3 py-2.5 rounded-xl bg-[#272727] text-white text-sm font-semibold cursor-pointer'
        : 'w-full flex items-center gap-3.5 px-3 py-2.5 rounded-xl hover:bg-[#1F1F1F] text-[#E5E5E5] text-sm cursor-pointer';
      btn.appendChild(createIcon(cat.icon, 18));
      const lbl = document.createElement('span');
      lbl.textContent = cat.label;
      btn.appendChild(lbl);
      btn.addEventListener('click', () => loadCategoryFeed(cat.id));
      panel.appendChild(btn);
    });

    backdrop.appendChild(panel);
    return backdrop;
  }

  // --------------------------------------------------------------------------
  // Video Card Builders
  // --------------------------------------------------------------------------
  function createGridVideoCard(video) {
    const card = document.createElement('article');
    card.className = 'group flex flex-col gap-2.5 cursor-pointer';

    const thumb = createVideoThumbnail(video);
    thumb.addEventListener('click', () => openWatchVideo(video));

    const metaRow = document.createElement('div');
    metaRow.className = 'flex items-start gap-3';

    const avatar = createChannelAvatar(video.authorName, 'w-9 h-9 text-sm mt-0.5');
    avatar.addEventListener('click', (e) => {
      e.stopPropagation();
      performSearch(video.authorName);
    });

    const textCol = document.createElement('div');
    textCol.className = 'flex-1 min-w-0';
    textCol.addEventListener('click', () => openWatchVideo(video));

    const titleEl = document.createElement('h3');
    titleEl.className =
      'text-sm sm:text-[15px] font-semibold text-[#F1F1F1] leading-snug line-clamp-2 group-hover:text-white';
    titleEl.textContent = video.title;

    const channelEl = document.createElement('p');
    channelEl.className = 'text-xs text-[#AAAAAA] mt-1 truncate hover:text-white';
    channelEl.textContent = video.authorName;

    const statsEl = document.createElement('p');
    statsEl.className = 'text-xs text-[#AAAAAA] truncate';
    const metaParts = [formatViewsId(video.views)];
    if (video.uploadedAt) metaParts.push(video.uploadedAt);
    statsEl.textContent = metaParts.join(' · ');

    textCol.append(titleEl, channelEl, statsEl);

    const saveBtn = document.createElement('button');
    saveBtn.type = 'button';
    saveBtn.title = isSaved(video.videoId) ? 'Hapus dari Tonton Nanti' : 'Simpan ke Tonton Nanti';
    saveBtn.setAttribute('aria-label', saveBtn.title);
    saveBtn.className =
      'w-8 h-8 rounded-full hover:bg-[#272727] flex items-center justify-center shrink-0 text-[#AAAAAA] hover:text-white cursor-pointer';
    saveBtn.appendChild(
      createIcon('bookmark', 16, isSaved(video.videoId) ? 'text-[#3EA6FF] fill-current' : '')
    );
    saveBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      toggleSaveVideo(video);
    });

    metaRow.append(avatar, textCol, saveBtn);
    card.append(thumb, metaRow);
    return card;
  }

  function createSearchResultRow(video) {
    const row = document.createElement('article');
    row.className =
      'group flex flex-col md:flex-row gap-3.5 sm:gap-4 p-2 -mx-2 rounded-2xl hover:bg-[#181818] transition-colors cursor-pointer';
    row.addEventListener('click', () => openWatchVideo(video));

    const thumbBox = document.createElement('div');
    thumbBox.className = 'w-full md:w-[330px] lg:w-[360px] shrink-0';
    thumbBox.appendChild(createVideoThumbnail(video));

    const info = document.createElement('div');
    info.className = 'flex-1 min-w-0 flex flex-col gap-2 py-0.5';

    const titleEl = document.createElement('h3');
    titleEl.className = 'text-base sm:text-lg font-semibold text-[#F1F1F1] leading-snug line-clamp-2';
    titleEl.textContent = video.title;

    const statsEl = document.createElement('p');
    statsEl.className = 'text-xs text-[#AAAAAA]';
    const meta = [formatViewsId(video.views)];
    if (video.uploadedAt) meta.push(video.uploadedAt);
    statsEl.textContent = meta.join(' · ');

    const channelRow = document.createElement('div');
    channelRow.className = 'flex items-center gap-2.5 my-0.5';
    channelRow.appendChild(createChannelAvatar(video.authorName, 'w-6 h-6 text-[11px]'));
    const chName = document.createElement('span');
    chName.className = 'text-xs font-medium text-[#AAAAAA] hover:text-white';
    chName.textContent = video.authorName;
    channelRow.appendChild(chName);

    const actions = document.createElement('div');
    actions.className = 'flex flex-wrap items-center gap-2 mt-auto pt-1';

    const playChip = document.createElement('span');
    playChip.className =
      'inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#272727] group-hover:bg-[#FF0000] text-white text-xs font-semibold transition-colors';
    playChip.appendChild(createIcon('play', 12, 'fill-current'));
    const pTxt = document.createElement('span');
    pTxt.textContent = 'Putar Video';
    playChip.appendChild(pTxt);

    const saveChip = document.createElement('button');
    saveChip.type = 'button';
    saveChip.className =
      'inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#272727] hover:bg-[#3F3F3F] text-[#F1F1F1] text-xs font-medium cursor-pointer';
    saveChip.appendChild(
      createIcon('bookmark', 13, isSaved(video.videoId) ? 'text-[#3EA6FF] fill-current' : '')
    );
    const sTxt = document.createElement('span');
    sTxt.textContent = isSaved(video.videoId) ? 'Tersimpan' : 'Tonton Nanti';
    saveChip.appendChild(sTxt);
    saveChip.addEventListener('click', (e) => {
      e.stopPropagation();
      toggleSaveVideo(video);
    });

    actions.append(playChip, saveChip);
    info.append(titleEl, statsEl, channelRow, actions);
    row.append(thumbBox, info);
    return row;
  }

  function createRelatedVideoCard(video) {
    const item = document.createElement('article');
    item.className =
      'group flex gap-2.5 p-1.5 -mx-1.5 rounded-xl hover:bg-[#1F1F1F] cursor-pointer transition-colors';
    item.addEventListener('click', () => openWatchVideo(video));

    const thumbWrap = document.createElement('div');
    thumbWrap.className = 'w-40 sm:w-44 shrink-0';
    thumbWrap.appendChild(createVideoThumbnail(video, { rounded: 'rounded-lg' }));

    const info = document.createElement('div');
    info.className = 'flex-1 min-w-0 flex flex-col gap-1';

    const title = document.createElement('h4');
    title.className = 'text-xs sm:text-[13px] font-semibold text-[#F1F1F1] leading-snug line-clamp-2';
    title.textContent = video.title;

    const ch = document.createElement('p');
    ch.className = 'text-[11px] text-[#AAAAAA] truncate';
    ch.textContent = video.authorName;

    const stats = document.createElement('p');
    stats.className = 'text-[11px] text-[#AAAAAA] truncate';
    const meta = [formatViewsId(video.views)];
    if (video.uploadedAt) meta.push(video.uploadedAt);
    stats.textContent = meta.join(' · ');

    info.append(title, ch, stats);
    item.append(thumbWrap, info);
    return item;
  }

  // --------------------------------------------------------------------------
  // Views: Home, Search, Watch
  // --------------------------------------------------------------------------
  function renderErrorBanner(msg, onRetry) {
    const box = document.createElement('div');
    box.className =
      'my-6 mx-auto max-w-md rounded-2xl bg-[#1A1A1A] border border-[#303030] p-6 text-center flex flex-col items-center gap-3';
    box.appendChild(createIcon('alert', 30, 'text-[#FF0033]'));
    const title = document.createElement('p');
    title.className = 'text-sm font-bold text-white';
    title.textContent = 'Gagal Memuat Video';
    const desc = document.createElement('p');
    desc.className = 'text-xs text-[#AAAAAA]';
    desc.textContent = msg;
    const retry = document.createElement('button');
    retry.type = 'button';
    retry.className =
      'mt-1 px-4 py-2 rounded-full bg-[#F1F1F1] hover:bg-white text-[#0F0F0F] text-xs font-bold cursor-pointer';
    retry.textContent = 'Coba Lagi';
    retry.addEventListener('click', onRetry);
    box.append(title, desc, retry);
    return box;
  }

  function renderHomeView(mainArea) {
    if (state.loading) {
      mainArea.appendChild(createSkeletonGrid(8));
      return;
    }

    if (state.error) {
      mainArea.appendChild(renderErrorBanner(state.error, () => loadCategoryFeed(state.activeCategory)));
      return;
    }

    // "Tonton lagi" strip on Beranda if user has watch history (mirrors screenshot 164749)
    if (state.activeCategory === 'Beranda' && state.watchHistory.length > 0) {
      const histSection = document.createElement('section');
      histSection.className = 'mb-6';
      const histHead = document.createElement('div');
      histHead.className = 'flex items-center justify-between mb-3';
      const hTitle = document.createElement('h2');
      hTitle.className = 'text-base sm:text-lg font-bold text-white flex items-center gap-1.5';
      hTitle.textContent = 'Tonton lagi';
      hTitle.appendChild(createIcon('chevronRight', 17, 'text-[#AAAAAA]'));
      const clearHist = document.createElement('button');
      clearHist.type = 'button';
      clearHist.className = 'text-xs font-medium text-[#AAAAAA] hover:text-white cursor-pointer';
      clearHist.textContent = 'Bersihkan';
      clearHist.addEventListener('click', () => {
        state.watchHistory = [];
        saveJsonStorage(STORAGE_KEYS.history, []);
        render();
      });
      histHead.append(hTitle, clearHist);

      const strip = document.createElement('div');
      strip.className = 'yt-no-scrollbar flex gap-3.5 overflow-x-auto pb-2';
      state.watchHistory.slice(0, 6).forEach((v) => {
        const card = document.createElement('div');
        card.className = 'w-52 sm:w-56 shrink-0 group cursor-pointer flex flex-col gap-1.5';
        card.addEventListener('click', () => openWatchVideo(v));
        card.appendChild(createVideoThumbnail(v));
        const t = document.createElement('p');
        t.className = 'text-xs font-semibold text-[#F1F1F1] line-clamp-2';
        t.textContent = v.title;
        const c = document.createElement('p');
        c.className = 'text-[11px] text-[#AAAAAA] truncate';
        c.textContent = v.authorName;
        card.append(t, c);
        strip.appendChild(card);
      });

      histSection.append(histHead, strip);
      mainArea.appendChild(histSection);
    }

    if (state.feedVideos.length === 0) {
      const empty = document.createElement('div');
      empty.className =
        'my-10 mx-auto max-w-md rounded-2xl bg-[#181818] border border-[#272727] p-7 text-center flex flex-col items-center gap-3';
      empty.appendChild(
        createIcon(
          state.activeCategory === 'Subscription' ? 'heart' : 'youtube',
          32,
          'text-[#AAAAAA]'
        )
      );
      const t = document.createElement('p');
      t.className = 'text-sm font-bold text-white';
      t.textContent =
        state.activeCategory === 'Subscription'
          ? 'Belum ada channel yang di-subscribe'
          : state.activeCategory === 'Saved'
            ? 'Daftar Tonton Nanti masih kosong'
            : 'Belum ada video ditemukan';
      const s = document.createElement('p');
      s.className = 'text-xs text-[#AAAAAA]';
      s.textContent =
        state.activeCategory === 'Subscription'
          ? 'Buka video mana saja lalu tekan tombol Subscribe agar channel muncul di sini.'
          : state.activeCategory === 'Saved'
            ? 'Klik ikon simpan pada kartu atau pemutar video untuk menyimpannya di sini.'
            : 'Coba pilih kategori lain atau cari video lewat kolom pencarian.';
      const backHome = document.createElement('button');
      backHome.type = 'button';
      backHome.className =
        'mt-1 px-4 py-2 rounded-full bg-[#F1F1F1] text-[#0F0F0F] text-xs font-bold cursor-pointer';
      backHome.textContent = 'Kembali ke Beranda';
      backHome.addEventListener('click', () => loadCategoryFeed('Beranda'));
      empty.append(t, s, backHome);
      mainArea.appendChild(empty);
      return;
    }

    const grid = document.createElement('div');
    grid.className = 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-x-4 gap-y-7';
    state.feedVideos.forEach((v) => {
      grid.appendChild(createGridVideoCard(v));
    });
    mainArea.appendChild(grid);
  }

  function renderSearchView(mainArea) {
    const head = document.createElement('div');
    head.className = 'flex flex-wrap items-center justify-between gap-2 mb-4 pb-3 border-b border-[#222222]';
    const lbl = document.createElement('h2');
    lbl.className = 'text-sm sm:text-base font-semibold text-[#F1F1F1]';
    lbl.textContent = `Hasil pencarian untuk "${state.searchQuery}"`;
    const reset = document.createElement('button');
    reset.type = 'button';
    reset.className = 'text-xs font-medium text-[#3EA6FF] hover:underline cursor-pointer';
    reset.textContent = 'Kembali ke Beranda';
    reset.addEventListener('click', () => {
      state.searchQuery = '';
      loadCategoryFeed('Beranda');
    });
    head.append(lbl, reset);
    mainArea.appendChild(head);

    if (state.loading) {
      mainArea.appendChild(createSkeletonGrid(4));
      return;
    }

    if (state.error) {
      mainArea.appendChild(renderErrorBanner(state.error, () => performSearch(state.searchQuery)));
      return;
    }

    if (state.searchVideos.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'py-12 text-center text-sm text-[#AAAAAA]';
      empty.textContent = `Tidak ditemukan video untuk "${state.searchQuery}". Coba kata kunci lain.`;
      mainArea.appendChild(empty);
      return;
    }

    const list = document.createElement('div');
    list.className = 'flex flex-col gap-4 max-w-5xl';
    state.searchVideos.forEach((v) => {
      list.appendChild(createSearchResultRow(v));
    });
    mainArea.appendChild(list);
  }

  function renderSettingsSheet() {
    if (!state.settingsOpen) return null;
    const backdrop = document.createElement('div');
    backdrop.className =
      'fixed inset-0 z-50 bg-black/70 flex items-end sm:items-center justify-center p-0 sm:p-4';
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) {
        state.settingsOpen = false;
        render();
      }
    });

    const sheet = document.createElement('div');
    sheet.className =
      'w-full sm:max-w-sm rounded-t-2xl sm:rounded-2xl bg-[#212121] border border-[#383838] p-4 flex flex-col gap-1.5 text-[#F1F1F1] shadow-2xl';

    const handle = document.createElement('div');
    handle.className = 'w-10 h-1 rounded-full bg-[#555555] mx-auto mb-2 sm:hidden';
    sheet.appendChild(handle);

    const makeToggleRow = (iconName, label, active, onClick) => {
      const row = document.createElement('button');
      row.type = 'button';
      row.className =
        'w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl hover:bg-[#303030] cursor-pointer transition-colors';
      const l = document.createElement('span');
      l.className = 'flex items-center gap-3 text-sm font-medium';
      l.appendChild(createIcon(iconName, 18, 'text-[#E5E5E5]'));
      const t = document.createElement('span');
      t.textContent = label;
      l.appendChild(t);

      const pill = document.createElement('span');
      pill.className = active
        ? 'w-10 h-5.5 rounded-full bg-[#F1F1F1] p-0.5 flex justify-end transition-all'
        : 'w-10 h-5.5 rounded-full bg-[#555555] p-0.5 flex justify-start transition-all';
      const knob = document.createElement('span');
      knob.className = active
        ? 'w-4.5 h-4.5 rounded-full bg-[#0F0F0F]'
        : 'w-4.5 h-4.5 rounded-full bg-[#CCCCCC]';
      pill.appendChild(knob);

      row.append(l, pill);
      row.addEventListener('click', onClick);
      return row;
    };

    sheet.appendChild(
      makeToggleRow('repeat', 'Ulang video (Loop)', state.loopVideo, () => {
        state.loopVideo = !state.loopVideo;
        render();
      })
    );
    sheet.appendChild(
      makeToggleRow('sparkles', 'Mode pencahayaan sinematik', state.ambientMode, () => {
        state.ambientMode = !state.ambientMode;
        render();
      })
    );
    sheet.appendChild(
      makeToggleRow('captions', 'Tampilkan Teks (CC)', state.captionsOn, () => {
        state.captionsOn = !state.captionsOn;
        render();
      })
    );
    sheet.appendChild(
      makeToggleRow('monitor', 'Mode Teater (Layar Lebar)', state.theaterMode, () => {
        state.theaterMode = !state.theaterMode;
        render();
      })
    );

    const timerRow = document.createElement('div');
    timerRow.className =
      'flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl border-t border-[#333333] mt-1 pt-3';
    const tLeft = document.createElement('span');
    tLeft.className = 'flex items-center gap-3 text-sm font-medium';
    tLeft.appendChild(createIcon('clock', 18, 'text-[#E5E5E5]'));
    const tLbl = document.createElement('span');
    tLbl.textContent = 'Timer tidur';
    tLeft.appendChild(tLbl);

    const timerBtns = document.createElement('div');
    timerBtns.className = 'flex items-center gap-1';
    [0, 15, 30, 60].forEach((mins) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className =
        state.sleepTimerMinutes === mins
          ? 'px-2 py-1 rounded-lg bg-[#F1F1F1] text-[#0F0F0F] text-[11px] font-bold cursor-pointer'
          : 'px-2 py-1 rounded-lg bg-[#333333] hover:bg-[#444444] text-white text-[11px] cursor-pointer';
      b.textContent = mins === 0 ? 'Off' : `${mins}m`;
      b.addEventListener('click', () => {
        setSleepTimer(mins);
        render();
      });
      timerBtns.appendChild(b);
    });
    timerRow.append(tLeft, timerBtns);
    sheet.appendChild(timerRow);

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className =
      'mt-2 w-full py-2 rounded-xl bg-[#303030] hover:bg-[#3F3F3F] text-sm font-semibold text-white cursor-pointer';
    closeBtn.textContent = 'Tutup';
    closeBtn.addEventListener('click', () => {
      state.settingsOpen = false;
      render();
    });
    sheet.appendChild(closeBtn);

    backdrop.appendChild(sheet);
    return backdrop;
  }

  function renderMoreVideosModal() {
    if (!state.moreVideosModalOpen) return null;
    const backdrop = document.createElement('div');
    backdrop.className = 'fixed inset-0 z-50 bg-black/80 flex items-end sm:items-center justify-center sm:p-4';
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) {
        state.moreVideosModalOpen = false;
        render();
      }
    });

    const panel = document.createElement('div');
    panel.className =
      'w-full max-w-4xl max-h-[82vh] rounded-t-2xl sm:rounded-2xl bg-[#181818] border border-[#333333] p-4 flex flex-col gap-3 overflow-hidden';

    const head = document.createElement('div');
    head.className = 'flex items-center justify-between';
    const title = document.createElement('h3');
    title.className = 'text-base font-bold text-white';
    title.textContent = 'Video lainnya';
    const close = document.createElement('button');
    close.type = 'button';
    close.className = 'w-8 h-8 rounded-full hover:bg-[#2E2E2E] flex items-center justify-center text-white cursor-pointer';
    close.appendChild(createIcon('x', 18));
    close.addEventListener('click', () => {
      state.moreVideosModalOpen = false;
      render();
    });
    head.append(title, close);
    panel.appendChild(head);

    const listWrap = document.createElement('div');
    listWrap.className = 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 overflow-y-auto pr-1';
    getFilteredRelatedVideos().forEach((v) => {
      listWrap.appendChild(createGridVideoCard(v));
    });
    panel.appendChild(listWrap);

    backdrop.appendChild(panel);
    return backdrop;
  }

  function getFilteredRelatedVideos() {
    const base = state.relatedVideos;
    if (state.relatedTab === 'Terkait') {
      const ch = state.currentVideo?.authorName?.toLowerCase() || '';
      const sameOrMatch = base.filter(
        (v) =>
          v.authorName.toLowerCase() === ch ||
          v.title.toLowerCase().includes((state.currentVideo?.title || '').split(' ')[0]?.toLowerCase() || '')
      );
      return sameOrMatch.length > 0 ? sameOrMatch : base;
    }
    if (state.relatedTab === 'Untuk Anda') {
      return [...base].sort((a, b) => (b.views || 0) - (a.views || 0));
    }
    return base;
  }

  function renderWatchView(mainArea) {
    const v = state.currentVideo;
    if (!v) {
      loadCategoryFeed('Beranda');
      return;
    }

    const backBar = document.createElement('div');
    backBar.className = 'flex items-center justify-between gap-2 mb-3';
    const backBtn = document.createElement('button');
    backBtn.type = 'button';
    backBtn.className =
      'inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#272727] hover:bg-[#3F3F3F] text-xs font-semibold text-[#F1F1F1] cursor-pointer transition-colors';
    backBtn.appendChild(createIcon('arrowLeft', 15));
    const bTxt = document.createElement('span');
    bTxt.textContent = state.searchQuery ? `Kembali ke Hasil "${state.searchQuery}"` : 'Kembali ke Beranda';
    backBtn.appendChild(bTxt);
    backBtn.addEventListener('click', () => {
      if (state.searchQuery && state.searchVideos.length > 0) {
        state.view = 'search';
        render();
      } else {
        loadCategoryFeed(state.activeCategory);
      }
    });

    const rightWatchTools = document.createElement('div');
    rightWatchTools.className = 'flex items-center gap-2';

    const morePreview = state.relatedVideos[0];
    if (morePreview) {
      const moreBtn = document.createElement('button');
      moreBtn.type = 'button';
      moreBtn.className =
        'inline-flex items-center gap-2 pl-3 pr-1.5 py-1 rounded-full bg-[#272727] hover:bg-[#3F3F3F] text-xs font-semibold text-[#F1F1F1] cursor-pointer';
      const mLbl = document.createElement('span');
      mLbl.textContent = 'Video lainnya';
      const mThumb = document.createElement('img');
      mThumb.src = morePreview.thumbnail;
      mThumb.alt = '';
      mThumb.referrerPolicy = 'no-referrer';
      mThumb.className = 'w-9 h-5 rounded object-cover';
      moreBtn.append(mLbl, mThumb);
      moreBtn.addEventListener('click', () => {
        state.moreVideosModalOpen = true;
        render();
      });
      rightWatchTools.appendChild(moreBtn);
    }

    const gearBtn = document.createElement('button');
    gearBtn.type = 'button';
    gearBtn.setAttribute('aria-label', 'Pengaturan pemutar');
    gearBtn.className =
      'w-8 h-8 rounded-full bg-[#272727] hover:bg-[#3F3F3F] flex items-center justify-center text-[#F1F1F1] cursor-pointer';
    gearBtn.appendChild(createIcon('settings', 16));
    gearBtn.addEventListener('click', () => {
      state.settingsOpen = true;
      render();
    });
    rightWatchTools.appendChild(gearBtn);

    backBar.append(backBtn, rightWatchTools);
    mainArea.appendChild(backBar);

    const buildPlayerBox = () => {
      const playerOuter = document.createElement('div');
      playerOuter.className = 'relative w-full';

      if (state.ambientMode) {
        const glow = document.createElement('img');
        glow.src = v.thumbnail;
        glow.alt = '';
        glow.referrerPolicy = 'no-referrer';
        glow.setAttribute('aria-hidden', 'true');
        glow.className =
          'absolute -inset-3 w-[calc(100%+24px)] h-[calc(100%+24px)] object-cover blur-3xl opacity-35 pointer-events-none rounded-2xl';
        playerOuter.appendChild(glow);
      }

      const frameWrap = document.createElement('div');
      frameWrap.className =
        'relative z-10 w-full aspect-video max-h-[75vh] rounded-xl sm:rounded-2xl overflow-hidden bg-black border border-[#272727] shadow-2xl';

      const iframe = document.createElement('iframe');
      iframe.src = buildOfficialEmbedUrl(v.videoId, {
        loop: state.loopVideo,
        captions: state.captionsOn,
      });
      iframe.title = v.title;
      iframe.className = 'w-full h-full border-0 block';
      iframe.allow =
        'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share';
      iframe.allowFullscreen = true;
      iframe.referrerPolicy = 'strict-origin-when-cross-origin';
      activeIframeEl = iframe;

      frameWrap.appendChild(iframe);
      playerOuter.appendChild(frameWrap);
      return playerOuter;
    };

    const buildMetaColumn = () => {
      const col = document.createElement('div');
      col.className = 'flex flex-col gap-3.5 min-w-0';

      const titleEl = document.createElement('h1');
      titleEl.className = 'text-lg sm:text-xl font-bold text-white leading-snug';
      titleEl.textContent = v.title;
      col.appendChild(titleEl);

      // Channel + Subscribe + Action Pills Row
      const topActions = document.createElement('div');
      topActions.className = 'flex flex-wrap items-center justify-between gap-3';

      const channelWrap = document.createElement('div');
      channelWrap.className = 'flex items-center gap-3 min-w-0';
      const avatar = createChannelAvatar(v.authorName, 'w-10 h-10 text-base');
      const chInfo = document.createElement('div');
      chInfo.className = 'min-w-0';
      const chName = document.createElement('p');
      chName.className = 'text-sm font-bold text-white truncate cursor-pointer hover:underline';
      chName.textContent = v.authorName;
      chName.addEventListener('click', () => performSearch(v.authorName));
      const chHandle = document.createElement('p');
      chHandle.className = 'text-xs text-[#AAAAAA] truncate';
      chHandle.textContent = formatChannelHandle(v.authorName);
      chInfo.append(chName, chHandle);

      const isSub = state.subscribedChannels.has(v.authorName);
      const subBtn = document.createElement('button');
      subBtn.type = 'button';
      subBtn.className = isSub
        ? 'ml-1 px-4 py-2 rounded-full bg-[#272727] hover:bg-[#3F3F3F] text-white text-xs sm:text-[13px] font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors'
        : 'ml-1 px-4 py-2 rounded-full bg-[#F1F1F1] hover:bg-white text-[#0F0F0F] text-xs sm:text-[13px] font-bold cursor-pointer transition-colors';
      if (isSub) {
        subBtn.appendChild(createIcon('bell', 14));
      }
      const subTxt = document.createElement('span');
      subTxt.textContent = isSub ? 'Subscribed' : 'Subscribe';
      subBtn.appendChild(subTxt);
      subBtn.addEventListener('click', () => toggleSubscribe(v.authorName));

      channelWrap.append(avatar, chInfo, subBtn);

      // Action pills (Like / Dislike / Share / Save / Settings)
      const actionsScroll = document.createElement('div');
      actionsScroll.className = 'yt-no-scrollbar flex items-center gap-2 overflow-x-auto pb-0.5';

      const voteGroup = document.createElement('div');
      voteGroup.className = 'inline-flex items-center rounded-full bg-[#272727] overflow-hidden shrink-0';

      const liked = state.likedVideos.has(v.videoId);
      const likeBtn = document.createElement('button');
      likeBtn.type = 'button';
      likeBtn.className = liked
        ? 'px-3.5 py-2 flex items-center gap-1.5 text-xs font-semibold text-[#3EA6FF] hover:bg-[#3F3F3F] cursor-pointer'
        : 'px-3.5 py-2 flex items-center gap-1.5 text-xs font-semibold text-[#F1F1F1] hover:bg-[#3F3F3F] cursor-pointer';
      likeBtn.appendChild(createIcon('thumbsUp', 16, liked ? 'fill-current' : ''));
      const likeLbl = document.createElement('span');
      likeLbl.textContent = liked ? 'Disukai' : 'Suka';
      likeBtn.appendChild(likeLbl);
      likeBtn.addEventListener('click', () => toggleLike(v.videoId));

      const sep = document.createElement('span');
      sep.className = 'w-px h-5 bg-[#3F3F3F]';

      const disliked = state.dislikedVideos.has(v.videoId);
      const dislikeBtn = document.createElement('button');
      dislikeBtn.type = 'button';
      dislikeBtn.setAttribute('aria-label', 'Tidak suka');
      dislikeBtn.className = disliked
        ? 'px-3 py-2 flex items-center text-[#FF0033] hover:bg-[#3F3F3F] cursor-pointer'
        : 'px-3 py-2 flex items-center text-[#F1F1F1] hover:bg-[#3F3F3F] cursor-pointer';
      dislikeBtn.appendChild(createIcon('thumbsDown', 16, disliked ? 'fill-current' : ''));
      dislikeBtn.addEventListener('click', () => toggleDislike(v.videoId));

      voteGroup.append(likeBtn, sep, dislikeBtn);

      const makeActionPill = (iconName, text, active, onClick) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = active
          ? 'px-3.5 py-2 rounded-full bg-[#3EA6FF]/20 text-[#3EA6FF] text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 cursor-pointer'
          : 'px-3.5 py-2 rounded-full bg-[#272727] hover:bg-[#3F3F3F] text-[#F1F1F1] text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors';
        b.appendChild(createIcon(iconName, 15, active ? 'fill-current' : ''));
        const s = document.createElement('span');
        s.textContent = text;
        b.appendChild(s);
        b.addEventListener('click', onClick);
        return b;
      };

      const shareBtn = makeActionPill('share', 'Bagikan', false, () => shareVideo(v));
      const saveBtn = makeActionPill(
        'bookmark',
        isSaved(v.videoId) ? 'Tersimpan' : 'Simpan',
        isSaved(v.videoId),
        () => toggleSaveVideo(v)
      );
      const settingsPill = makeActionPill('sliders', 'Opsi', false, () => {
        state.settingsOpen = true;
        render();
      });

      actionsScroll.append(voteGroup, shareBtn, saveBtn, settingsPill);
      topActions.append(channelWrap, actionsScroll);
      col.appendChild(topActions);

      // Expandable Description Card
      const descBox = document.createElement('div');
      descBox.className =
        'rounded-xl bg-[#272727] hover:bg-[#2F2F2F] p-3.5 text-xs sm:text-[13px] text-[#F1F1F1] cursor-pointer transition-colors';
      descBox.addEventListener('click', () => {
        state.descExpanded = !state.descExpanded;
        render();
      });

      const metaLine = document.createElement('p');
      metaLine.className = 'font-semibold text-white mb-1';
      const metaParts = [formatViewsId(v.views)];
      if (v.uploadedAt) metaParts.push(v.uploadedAt);
      if (v.durationTimestamp) metaParts.push(`Durasi ${v.durationTimestamp}`);
      metaLine.textContent = metaParts.join(' · ');

      const descText = document.createElement('p');
      descText.className = 'text-[#D4D4D4] leading-relaxed';
      descText.textContent = state.descExpanded
        ? `Diputar langsung melalui pemutar resmi YouTube IFrame untuk channel ${v.authorName} (${formatChannelHandle(v.authorName)}). Mode pencahayaan sinematik: ${state.ambientMode ? 'Aktif' : 'Nonaktif'} · Ulang video: ${state.loopVideo ? 'Aktif' : 'Nonaktif'}.`
        : `${v.authorName} · Klik untuk melihat detail pemutaran... selengkapnya`;

      descBox.append(metaLine, descText);
      col.appendChild(descBox);

      return col;
    };

    const buildRelatedColumn = () => {
      const side = document.createElement('aside');
      side.className = 'flex flex-col gap-3 min-w-0';

      const head = document.createElement('div');
      head.className = 'flex items-center justify-between gap-2';
      const h = document.createElement('h2');
      h.className = 'text-sm sm:text-base font-bold text-white';
      h.textContent = 'Video lainnya';
      head.appendChild(h);
      side.appendChild(head);

      const tabs = document.createElement('div');
      tabs.className = 'flex items-center gap-2 overflow-x-auto yt-no-scrollbar';
      ['Semua', 'Terkait', 'Untuk Anda'].forEach((tabName) => {
        const active = state.relatedTab === tabName;
        const b = document.createElement('button');
        b.type = 'button';
        b.className = active
          ? 'px-3 py-1.5 rounded-lg bg-[#F1F1F1] text-[#0F0F0F] text-xs font-semibold whitespace-nowrap cursor-pointer'
          : 'px-3 py-1.5 rounded-lg bg-[#272727] hover:bg-[#3F3F3F] text-[#F1F1F1] text-xs font-medium whitespace-nowrap cursor-pointer';
        b.textContent = tabName;
        b.addEventListener('click', () => {
          state.relatedTab = tabName;
          render();
        });
        tabs.appendChild(b);
      });
      side.appendChild(tabs);

      const list = document.createElement('div');
      list.className = 'flex flex-col gap-2.5';
      const filtered = getFilteredRelatedVideos();

      if (state.relatedLoading && filtered.length === 0) {
        for (let i = 0; i < 5; i++) {
          const sk = document.createElement('div');
          sk.className = 'flex gap-2.5';
          const t = document.createElement('div');
          t.className = 'yt-shimmer w-40 aspect-video rounded-lg shrink-0';
          const info = document.createElement('div');
          info.className = 'flex-1 flex flex-col gap-2 py-1';
          const l1 = document.createElement('div');
          l1.className = 'yt-shimmer h-3.5 w-full rounded';
          const l2 = document.createElement('div');
          l2.className = 'yt-shimmer h-3 w-2/3 rounded';
          info.append(l1, l2);
          sk.append(t, info);
          list.appendChild(sk);
        }
      } else if (filtered.length === 0) {
        const empty = document.createElement('p');
        empty.className = 'text-xs text-[#AAAAAA] py-4';
        empty.textContent = 'Belum ada video terkait lainnya.';
        list.appendChild(empty);
      } else {
        filtered.slice(0, 12).forEach((rel) => {
          list.appendChild(createRelatedVideoCard(rel));
        });
      }

      side.appendChild(list);
      return side;
    };

    if (state.theaterMode) {
      const theaterWrap = document.createElement('div');
      theaterWrap.className = 'flex flex-col gap-5';
      theaterWrap.appendChild(buildPlayerBox());
      const bottomGrid = document.createElement('div');
      bottomGrid.className = 'grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_380px] gap-6 items-start';
      bottomGrid.append(buildMetaColumn(), buildRelatedColumn());
      theaterWrap.appendChild(bottomGrid);
      mainArea.appendChild(theaterWrap);
    } else {
      const watchGrid = document.createElement('div');
      watchGrid.className = 'grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_380px] gap-6 items-start';
      const primaryCol = document.createElement('div');
      primaryCol.className = 'flex flex-col gap-4 min-w-0';
      primaryCol.append(buildPlayerBox(), buildMetaColumn());
      watchGrid.append(primaryCol, buildRelatedColumn());
      mainArea.appendChild(watchGrid);
    }
  }

  // --------------------------------------------------------------------------
  // Mobile Bottom Nav (matches screenshot 164749)
  // --------------------------------------------------------------------------
  function renderMobileBottomNav() {
    const nav = document.createElement('nav');
    nav.setAttribute('aria-label', 'Navigasi cepat YouTube');
    nav.className =
      'lg:hidden sticky bottom-0 z-30 h-13 bg-[#0F0F0F]/95 backdrop-blur-md border-t border-[#272727] grid grid-cols-4';

    const tabs = [
      { id: 'Beranda', label: 'Beranda', icon: 'home' },
      { id: 'Trending', label: 'Shorts', icon: 'flame' },
      { id: 'Subscription', label: 'Subscription', icon: 'heart' },
      { id: 'Saved', label: 'Koleksi', icon: 'bookmark' },
    ];

    tabs.forEach((t) => {
      const active = state.view === 'home' && state.activeCategory === t.id;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = active
        ? 'flex flex-col items-center justify-center gap-0.5 text-white cursor-pointer'
        : 'flex flex-col items-center justify-center gap-0.5 text-[#AAAAAA] hover:text-white cursor-pointer';
      btn.appendChild(createIcon(t.icon, 18));
      const lbl = document.createElement('span');
      lbl.className = 'text-[10px] font-medium';
      lbl.textContent = t.label;
      btn.appendChild(lbl);
      btn.addEventListener('click', () => loadCategoryFeed(t.id));
      nav.appendChild(btn);
    });

    return nav;
  }

  // --------------------------------------------------------------------------
  // Root Render
  // --------------------------------------------------------------------------
  function render() {
    if (disposed) return;
    root.innerHTML = '';

    root.appendChild(renderHeader());

    const bodyShell = document.createElement('div');
    bodyShell.className = 'flex-1 flex min-h-0';

    if (state.view !== 'watch') {
      bodyShell.appendChild(renderSidebar());
    }

    const contentWrap = document.createElement('div');
    contentWrap.className = 'flex-1 min-w-0 flex flex-col';

    if (state.view !== 'watch') {
      contentWrap.appendChild(renderCategoryChips());
    }

    const mainArea = document.createElement('main');
    mainArea.className = 'flex-1 p-3.5 sm:p-5';

    if (state.view === 'watch') {
      renderWatchView(mainArea);
    } else if (state.view === 'search') {
      renderSearchView(mainArea);
    } else {
      renderHomeView(mainArea);
    }

    contentWrap.appendChild(mainArea);
    bodyShell.appendChild(contentWrap);
    root.appendChild(bodyShell);
    root.appendChild(renderMobileBottomNav());

    const mobileDrawer = renderMobileDrawer();
    if (mobileDrawer) root.appendChild(mobileDrawer);

    const settingsSheet = renderSettingsSheet();
    if (settingsSheet) root.appendChild(settingsSheet);

    const moreModal = renderMoreVideosModal();
    if (moreModal) root.appendChild(moreModal);
  }

  // Initial Boot
  if (state.view === 'watch' && state.currentVideo) {
    recordHistory(state.currentVideo);
    render();
    loadRelatedVideos(state.currentVideo);
  } else if (state.view === 'search' && state.searchQuery) {
    performSearch(state.searchQuery);
  } else {
    loadCategoryFeed('Beranda');
  }

  return root;
}
