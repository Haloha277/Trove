import { createIcon } from '../icons.js';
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
import { applyPaletteToElement, extractArtworkPalette } from './color.js';
import { fetchLyricsForTrack, findActiveLyricIndex } from './lyrics.js';
import { formatTimeSeconds, normalizeTrack, searchMusic } from './search.js';
import {
  addTrackToPlaylist,
  createPlaylist,
  getPlaylists,
  getYtSettings,
  isTrackLiked,
  isTrackPinned,
  loadPersistedQueueState,
  recordRecentlyPlayed,
  savePersistedQueueState,
  subscribeYtStore,
  toggleLikeTrack,
  togglePinShortcut,
  updateYtSettings,
} from './store.js';

const YT_IFRAME_API_SRC = 'https://www.youtube.com/iframe_api';

const persisted = loadPersistedQueueState();
const initialSettings = getYtSettings();

/**
 * Shared singleton player state (bertahan lintas perpindahan halaman Trove).
 */
const state = {
  queue: persisted.queue,
  currentIndex: persisted.currentIndex,
  isPlaying: false,
  isBuffering: false,
  currentTime: 0,
  duration: 0,
  volume: persisted.volume,
  muted: false,
  shuffle: persisted.shuffle,
  repeat: /** @type {'off' | 'all' | 'one'} */ (persisted.repeat),
  errorMessage: '',
  miniDismissed: persisted.queue.length === 0,
  expandedOpen: false,
  lyricsOpen: false,
  viewMode: /** @type {'audio' | 'video'} */ (initialSettings.preferredViewMode || 'audio'),
  activeMixChip: '',
  mixLoading: false,
};

let ytApiPromise = null;
let ytPlayer = null;
let ytPlayerReady = false;
let pendingVideoId = null;
let pendingAutoPlay = false;
let progressTimer = null;
let toastHandler = null;

let currentPalette = null;
let lastPaletteThumb = '';
let mixAbortController = null;
let lyricsAbortController = null;
let translateAbortController = null;
let meaningAbortController = null;

const stateSubscribers = new Set();

export function registerPlayerToast(fn) {
  toastHandler = fn;
}

function notifyToast(msg, variant = 'success') {
  if (typeof toastHandler === 'function') {
    toastHandler(msg, variant);
  }
}

export function subscribeYtPlayer(fn) {
  stateSubscribers.add(fn);
  return () => stateSubscribers.delete(fn);
}

export function getYtPlayerState() {
  const currentTrack =
    state.currentIndex >= 0 && state.currentIndex < state.queue.length
      ? state.queue[state.currentIndex]
      : null;
  return {
    ...state,
    currentTrack,
  };
}

function refreshTrackPalette(track) {
  if (!track?.thumbnail || track.thumbnail === lastPaletteThumb) return;
  lastPaletteThumb = track.thumbnail;
  extractArtworkPalette(track.thumbnail).then((palette) => {
    currentPalette = palette;
    if (miniRefs?.rootEl) applyPaletteToElement(miniRefs.rootEl, palette);
    if (expandedRefs?.backdropEl) applyPaletteToElement(expandedRefs.backdropEl, palette);
    if (lyricsRefs?.overlay) applyPaletteToElement(lyricsRefs.overlay, palette);
  });
}

function emitState() {
  const track =
    state.currentIndex >= 0 && state.currentIndex < state.queue.length
      ? state.queue[state.currentIndex]
      : null;
  if (track) refreshTrackPalette(track);

  syncMiniPlayerDOM();
  syncExpandedPlayerDOM();
  syncLyricsActiveLine();
  syncIframeOverlayPosition();

  stateSubscribers.forEach((fn) => {
    try {
      fn(getYtPlayerState());
    } catch {
      // abaikan subscriber error
    }
  });
}

function persistQueue() {
  savePersistedQueueState({
    queue: state.queue,
    currentIndex: state.currentIndex,
    shuffle: state.shuffle,
    repeat: state.repeat,
    volume: state.volume,
  });
}

// ---------------------------------------------------------------------------
// YouTube IFrame Player API Singleton Loader & Zero-Reload Video Overlay
// ---------------------------------------------------------------------------

function syncIframeOverlayPosition() {
  const host = document.getElementById('ytplay-iframe-host');
  if (!host) return;

  const shouldShowVideo =
    state.expandedOpen &&
    !state.lyricsOpen &&
    state.viewMode === 'video' &&
    Boolean(expandedRefs?.videoStage) &&
    Boolean(expandedRefs?.videoStage?.isConnected);

  if (shouldShowVideo) {
    const rect = expandedRefs.videoStage.getBoundingClientRect();
    if (rect.width > 24 && rect.height > 24) {
      host.setAttribute('aria-hidden', 'false');
      host.style.cssText = `position:fixed;left:${Math.round(rect.left)}px;top:${Math.round(
        rect.top
      )}px;width:${Math.round(rect.width)}px;height:${Math.round(
        rect.height
      )}px;opacity:1;pointer-events:auto;z-index:82;border-radius:16px;overflow:hidden;background:#000;`;
      const iframe = host.querySelector('iframe');
      if (iframe) {
        iframe.style.width = '100%';
        iframe.style.height = '100%';
        iframe.style.display = 'block';
        iframe.style.border = '0';
      }
      return;
    }
  }

  host.setAttribute('aria-hidden', 'true');
  host.style.cssText =
    'position:fixed;bottom:-260px;right:0;width:320px;height:180px;opacity:0.01;pointer-events:none;z-index:-1;';
}

function ensureYouTubeIframeApi() {
  if (typeof window === 'undefined') return Promise.reject(new Error('No window'));
  if (window.YT && typeof window.YT.Player === 'function') {
    return Promise.resolve(window.YT);
  }
  if (ytApiPromise) return ytApiPromise;

  ytApiPromise = new Promise((resolve, reject) => {
    const prevReady = window.onYouTubeIframeAPIReady;
    let settled = false;

    const finish = () => {
      if (settled) return;
      if (window.YT && typeof window.YT.Player === 'function') {
        settled = true;
        resolve(window.YT);
      }
    };

    window.onYouTubeIframeAPIReady = () => {
      if (typeof prevReady === 'function') {
        try {
          prevReady();
        } catch {
          // abaikan
        }
      }
      finish();
    };

    let script = document.querySelector(`script[src="${YT_IFRAME_API_SRC}"]`);
    if (!script) {
      const created = document.createElement('script');
      created.src = YT_IFRAME_API_SRC;
      created.async = true;
      created.onerror = () => {
        ytApiPromise = null;
        created.remove();
        if (!settled) {
          settled = true;
          reject(new Error('Gagal memuat YouTube IFrame Player API.'));
        }
      };
      document.head.appendChild(created);
      script = created;
    }

    const poll = setInterval(() => {
      if (window.YT && typeof window.YT.Player === 'function') {
        clearInterval(poll);
        finish();
      }
    }, 150);

    setTimeout(() => {
      clearInterval(poll);
      if (!settled) {
        ytApiPromise = null;
        if (script instanceof HTMLScriptElement) script.remove();
        settled = true;
        reject(new Error('Timeout memuat YouTube Player API.'));
      }
    }, 12000);
  });

  return ytApiPromise;
}

function stopProgressPolling() {
  if (progressTimer) {
    clearInterval(progressTimer);
    progressTimer = null;
  }
}

function startProgressPolling() {
  stopProgressPolling();
  progressTimer = setInterval(() => {
    if (!ytPlayer || !ytPlayerReady) return;
    try {
      const t = Number(ytPlayer.getCurrentTime?.()) || 0;
      const d = Number(ytPlayer.getDuration?.()) || 0;
      if (t !== state.currentTime || (d > 0 && d !== state.duration)) {
        state.currentTime = t;
        if (d > 0) state.duration = d;
        syncProgressBarsOnly();
        syncLyricsActiveLine();
        stateSubscribers.forEach((fn) => {
          try {
            fn(getYtPlayerState());
          } catch {
            // abaikan
          }
        });
      }
    } catch {
      // abaikan polling error
    }
  }, 250);
}

async function loadVideoInSingletonPlayer(videoId, autoPlay = true) {
  if (!videoId) return;
  pendingVideoId = videoId;
  pendingAutoPlay = autoPlay;

  if (ytPlayer && ytPlayerReady) {
    try {
      if (autoPlay) {
        ytPlayer.loadVideoById(videoId);
      } else {
        ytPlayer.cueVideoById(videoId);
      }
      syncIframeOverlayPosition();
      return;
    } catch {
      // jika gagal, coba re-init di bawah
    }
  }

  try {
    const YT = await ensureYouTubeIframeApi();
    if (ytPlayer) return;

    let host = document.getElementById('ytplay-iframe-host');
    if (!host) {
      host = document.createElement('div');
      host.id = 'ytplay-iframe-host';
      host.setAttribute('aria-hidden', 'true');
      host.style.cssText =
        'position:fixed;bottom:-260px;right:0;width:320px;height:180px;opacity:0.01;pointer-events:none;z-index:-1;';
      const innerTarget = document.createElement('div');
      innerTarget.id = 'ytplay-iframe-target';
      host.appendChild(innerTarget);
      document.body.appendChild(host);
    }

    ytPlayer = new YT.Player('ytplay-iframe-target', {
      width: '320',
      height: '180',
      videoId: pendingVideoId || videoId,
      playerVars: {
        autoplay: pendingAutoPlay ? 1 : 0,
        controls: 0,
        playsinline: 1,
        rel: 0,
        modestbranding: 1,
        enablejsapi: 1,
        origin: window.location.origin,
      },
      events: {
        onReady: (ev) => {
          ytPlayerReady = true;
          try {
            ev.target.setVolume(state.volume);
            if (state.muted) ev.target.mute();
            else ev.target.unMute();

            if (pendingVideoId && pendingVideoId !== videoId) {
              if (pendingAutoPlay) ev.target.loadVideoById(pendingVideoId);
              else ev.target.cueVideoById(pendingVideoId);
            } else if (pendingAutoPlay) {
              ev.target.playVideo();
            }
          } catch {
            // abaikan
          }
          syncIframeOverlayPosition();
        },
        onStateChange: (ev) => {
          const PS = window.YT?.PlayerState || {
            ENDED: 0,
            PLAYING: 1,
            PAUSED: 2,
            BUFFERING: 3,
            CUED: 5,
          };
          const code = ev.data;
          if (code === PS.PLAYING) {
            state.isPlaying = true;
            state.isBuffering = false;
            state.errorMessage = '';
            try {
              const d = Number(ev.target.getDuration?.()) || 0;
              if (d > 0) state.duration = d;
              state.currentTime = Number(ev.target.getCurrentTime?.()) || 0;
            } catch {
              // abaikan
            }
            startProgressPolling();
            emitState();
          } else if (code === PS.PAUSED) {
            state.isPlaying = false;
            state.isBuffering = false;
            stopProgressPolling();
            emitState();
          } else if (code === PS.BUFFERING) {
            state.isBuffering = true;
            emitState();
          } else if (code === PS.CUED) {
            state.isPlaying = false;
            state.isBuffering = false;
            stopProgressPolling();
            emitState();
          } else if (code === PS.ENDED) {
            state.isPlaying = false;
            state.isBuffering = false;
            stopProgressPolling();
            handleTrackEnded();
          }
        },
        onError: (ev) => {
          stopProgressPolling();
          state.isPlaying = false;
          state.isBuffering = false;
          const code = Number(ev.data);
          if (code === 101 || code === 150) {
            state.errorMessage =
              'Pemilik video tidak mengizinkan pemutaran embed. Buka di YouTube atau lewati ke lagu berikutnya.';
          } else if (code === 100) {
            state.errorMessage = 'Video tidak tersedia atau telah dihapus dari YouTube.';
          } else {
            state.errorMessage = 'Gagal memutar video ini melalui YouTube Player.';
          }
          notifyToast('Video tidak dapat diputar di embed', 'error');
          emitState();
        },
      },
    });
  } catch (err) {
    state.isPlaying = false;
    state.isBuffering = false;
    state.errorMessage =
      err instanceof Error ? err.message : 'Gagal menyiapkan YouTube Player.';
    notifyToast(state.errorMessage, 'error');
    emitState();
  }
}

// ---------------------------------------------------------------------------
// Playback, Mix & Queue Control API
// ---------------------------------------------------------------------------

function startTrackAtCurrentIndex(autoPlay = true) {
  const track = state.queue[state.currentIndex];
  if (!track) return;
  state.currentTime = 0;
  state.duration = track.durationSeconds || 0;
  state.errorMessage = '';
  state.miniDismissed = false;
  state.isBuffering = autoPlay;
  persistQueue();
  if (autoPlay) {
    recordRecentlyPlayed(track);
  }
  emitState();
  if (state.lyricsOpen) {
    loadLyricsForCurrentTrack(true);
  }
  loadVideoInSingletonPlayer(track.videoId, autoPlay);
}

function handleTrackEnded() {
  if (state.repeat === 'one') {
    if (ytPlayer && ytPlayerReady) {
      try {
        ytPlayer.seekTo(0, true);
        ytPlayer.playVideo();
        return;
      } catch {
        // fallback ke reload
      }
    }
    startTrackAtCurrentIndex(true);
    return;
  }

  const settings = getYtSettings();
  if (!settings.autoplayNext && state.repeat === 'off') {
    state.currentTime = state.duration;
    emitState();
    return;
  }

  if (state.queue.length === 0) return;

  if (state.shuffle && state.queue.length > 1) {
    const candidates = state.queue
      .map((_, i) => i)
      .filter((i) => i !== state.currentIndex);
    const pick = candidates[Math.floor(Math.random() * candidates.length)];
    state.currentIndex = pick;
    startTrackAtCurrentIndex(true);
    return;
  }

  if (state.currentIndex + 1 < state.queue.length) {
    state.currentIndex += 1;
    startTrackAtCurrentIndex(true);
  } else if (state.repeat === 'all' && state.queue.length > 0) {
    state.currentIndex = 0;
    startTrackAtCurrentIndex(true);
  } else {
    state.currentTime = state.duration;
    emitState();
  }
}

export function playTrackNow(rawTrack, contextQueue = null) {
  const track = normalizeTrack(rawTrack);
  if (!track.videoId) {
    notifyToast('Video ID lagu tidak valid', 'error');
    return;
  }

  if (Array.isArray(contextQueue) && contextQueue.length > 0) {
    const normalizedList = contextQueue
      .map((t, i) => normalizeTrack(t, i))
      .filter((t) => Boolean(t.videoId));
    const idx = normalizedList.findIndex((t) => t.videoId === track.videoId);
    state.queue = normalizedList;
    state.currentIndex = idx >= 0 ? idx : 0;
  } else {
    const existingIdx = state.queue.findIndex((t) => t.videoId === track.videoId);
    if (existingIdx >= 0) {
      state.currentIndex = existingIdx;
    } else if (state.currentIndex >= 0 && state.currentIndex < state.queue.length) {
      state.queue.splice(state.currentIndex + 1, 0, track);
      state.currentIndex += 1;
    } else {
      state.queue.push(track);
      state.currentIndex = state.queue.length - 1;
    }
  }

  startTrackAtCurrentIndex(true);
}

export function playPlaylistTracks(tracks, startIndex = 0) {
  const list = (Array.isArray(tracks) ? tracks : [])
    .map((t, i) => normalizeTrack(t, i))
    .filter((t) => Boolean(t.videoId));
  if (list.length === 0) {
    notifyToast('Playlist masih kosong', 'error');
    return;
  }
  state.queue = list;
  state.currentIndex = Math.max(0, Math.min(startIndex, list.length - 1));
  startTrackAtCurrentIndex(true);
}

export function shuffleCurrentQueue() {
  if (state.queue.length <= 1) {
    notifyToast('Tambahkan lebih dari 1 lagu untuk mengacak antrean');
    return;
  }
  const current = state.queue[state.currentIndex] || null;
  const others = state.queue.filter((_, idx) => idx !== state.currentIndex);
  for (let i = others.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [others[i], others[j]] = [others[j], others[i]];
  }
  if (current) {
    state.queue = [current, ...others];
    state.currentIndex = 0;
  } else {
    state.queue = others;
    state.currentIndex = 0;
  }
  persistQueue();
  emitState();
  notifyToast('Urutan antrean diacak');
}

export function playQueueAt(index) {
  if (index < 0 || index >= state.queue.length) return;
  state.currentIndex = index;
  startTrackAtCurrentIndex(true);
}

export function addToQueue(rawTrack) {
  const track = normalizeTrack(rawTrack);
  if (!track.videoId) return;
  if (state.queue.some((t) => t.videoId === track.videoId)) {
    notifyToast('Lagu sudah ada di antrean');
    return;
  }
  state.queue = [...state.queue, track];
  if (state.currentIndex === -1) {
    state.currentIndex = 0;
    state.miniDismissed = false;
  }
  persistQueue();
  emitState();
  notifyToast(`Ditambahkan ke antrean: ${track.title}`);
}

export function playNextInQueue(rawTrack) {
  const track = normalizeTrack(rawTrack);
  if (!track.videoId) return;

  if (state.queue.length === 0 || state.currentIndex < 0) {
    playTrackNow(track);
    return;
  }

  const currentTrack = state.queue[state.currentIndex];
  if (currentTrack && currentTrack.videoId === track.videoId) {
    notifyToast('Lagu ini sedang diputar');
    return;
  }

  const nextQueue = state.queue.filter((t) => t.videoId !== track.videoId);
  const currIdx = nextQueue.findIndex((t) => t.videoId === currentTrack?.videoId);
  const insertAt = currIdx >= 0 ? currIdx + 1 : 0;
  nextQueue.splice(insertAt, 0, track);
  state.queue = nextQueue;
  state.currentIndex = Math.max(0, currIdx);
  persistQueue();
  emitState();
  notifyToast(`Akan diputar berikutnya: ${track.title}`);
}

export function removeFromQueue(index) {
  if (index < 0 || index >= state.queue.length) return;
  const removingCurrent = index === state.currentIndex;
  const next = state.queue.filter((_, i) => i !== index);
  state.queue = next;

  if (next.length === 0) {
    state.currentIndex = -1;
    state.isPlaying = false;
    state.currentTime = 0;
    state.duration = 0;
    state.miniDismissed = true;
    stopProgressPolling();
    try {
      ytPlayer?.stopVideo?.();
    } catch {
      // abaikan
    }
    persistQueue();
    emitState();
    return;
  }

  if (index < state.currentIndex) {
    state.currentIndex -= 1;
  } else if (removingCurrent) {
    state.currentIndex = Math.min(index, next.length - 1);
    startTrackAtCurrentIndex(state.isPlaying);
    return;
  }

  persistQueue();
  emitState();
}

export function moveQueueItem(fromIndex, toIndex) {
  if (
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= state.queue.length ||
    toIndex >= state.queue.length ||
    fromIndex === toIndex
  ) {
    return;
  }
  const currentId = state.queue[state.currentIndex]?.videoId;
  const next = [...state.queue];
  const [moved] = next.splice(fromIndex, 1);
  next.splice(toIndex, 0, moved);
  state.queue = next;
  if (currentId) {
    state.currentIndex = next.findIndex((t) => t.videoId === currentId);
  }
  persistQueue();
  emitState();
}

export function clearQueue() {
  state.queue = [];
  state.currentIndex = -1;
  state.isPlaying = false;
  state.isBuffering = false;
  state.currentTime = 0;
  state.duration = 0;
  state.errorMessage = '';
  state.miniDismissed = true;
  state.expandedOpen = false;
  state.lyricsOpen = false;
  stopProgressPolling();
  try {
    ytPlayer?.stopVideo?.();
  } catch {
    // abaikan
  }
  closeLyricsView();
  closeExpandedPlayer();
  persistQueue();
  emitState();
  notifyToast('Antrean dikosongkan');
}

export function togglePlayPause() {
  const track = state.queue[state.currentIndex];
  if (!track) return;

  if (!ytPlayer || !ytPlayerReady) {
    startTrackAtCurrentIndex(true);
    return;
  }

  try {
    const playerState = ytPlayer.getPlayerState?.();
    if (playerState === 1) {
      ytPlayer.pauseVideo();
    } else if (playerState === 2 || playerState === 5 || playerState === 0) {
      ytPlayer.playVideo();
    } else {
      startTrackAtCurrentIndex(true);
    }
  } catch {
    startTrackAtCurrentIndex(true);
  }
}

export function playPrevious() {
  if (state.queue.length === 0) return;
  if (state.currentTime > 3 && ytPlayer && ytPlayerReady) {
    seekTo(0);
    return;
  }
  if (state.currentIndex > 0) {
    state.currentIndex -= 1;
    startTrackAtCurrentIndex(true);
  } else if (state.repeat === 'all') {
    state.currentIndex = state.queue.length - 1;
    startTrackAtCurrentIndex(true);
  } else {
    seekTo(0);
  }
}

export function playNext() {
  if (state.queue.length === 0) return;

  if (state.shuffle && state.queue.length > 1) {
    const candidates = state.queue
      .map((_, i) => i)
      .filter((i) => i !== state.currentIndex);
    state.currentIndex = candidates[Math.floor(Math.random() * candidates.length)];
    startTrackAtCurrentIndex(true);
    return;
  }

  if (state.currentIndex + 1 < state.queue.length) {
    state.currentIndex += 1;
    startTrackAtCurrentIndex(true);
  } else if (state.repeat === 'all') {
    state.currentIndex = 0;
    startTrackAtCurrentIndex(true);
  } else {
    notifyToast('Sudah berada di akhir antrean');
  }
}

export function seekTo(seconds) {
  const dur = state.duration || 0;
  const clamped = Math.max(0, dur > 0 ? Math.min(seconds, dur) : seconds);
  state.currentTime = clamped;
  if (ytPlayer && ytPlayerReady) {
    try {
      ytPlayer.seekTo(clamped, true);
    } catch {
      // abaikan
    }
  }
  syncProgressBarsOnly();
  syncLyricsActiveLine();
  emitState();
}

export function setPlayerVolume(vol) {
  const clamped = Math.max(0, Math.min(100, Math.round(Number(vol) || 0)));
  state.volume = clamped;
  if (clamped > 0 && state.muted) {
    state.muted = false;
    try {
      ytPlayer?.unMute?.();
    } catch {
      // abaikan
    }
  }
  if (ytPlayer && ytPlayerReady) {
    try {
      ytPlayer.setVolume(clamped);
    } catch {
      // abaikan
    }
  }
  persistQueue();
  emitState();
}

export function toggleMute() {
  state.muted = !state.muted;
  if (ytPlayer && ytPlayerReady) {
    try {
      if (state.muted) ytPlayer.mute();
      else ytPlayer.unMute();
    } catch {
      // abaikan
    }
  }
  emitState();
}

export function toggleShuffle() {
  state.shuffle = !state.shuffle;
  persistQueue();
  emitState();
  notifyToast(state.shuffle ? 'Mode acak aktif' : 'Mode acak nonaktif');
}

export function cycleRepeat() {
  const order = ['off', 'all', 'one'];
  const next = order[(order.indexOf(state.repeat) + 1) % order.length];
  state.repeat = /** @type {'off' | 'all' | 'one'} */ (next);
  persistQueue();
  emitState();
  const labels = {
    off: 'Ulangi: Mati',
    all: 'Ulangi: Semua Antrean',
    one: 'Ulangi: Lagu Ini',
  };
  notifyToast(labels[next]);
}

export function setExpandedViewMode(mode) {
  const next = mode === 'video' ? 'video' : 'audio';
  state.viewMode = next;
  updateYtSettings({ preferredViewMode: next });
  emitState();
}

export function openExpandedPlayer() {
  if (state.currentIndex < 0 || !state.queue[state.currentIndex]) return;
  state.expandedOpen = true;
  renderExpandedPlayerOverlay();
  syncIframeOverlayPosition();
}

export function closeExpandedPlayer() {
  state.expandedOpen = false;
  if (expandedRefs?.cleanupObservers) {
    expandedRefs.cleanupObservers();
  }
  expandedRefs = null;
  const el = document.getElementById('ytplay-expanded-overlay');
  if (el) el.remove();
  if (!state.lyricsOpen) {
    document.body.style.overflow = '';
  }
  syncIframeOverlayPosition();
}

export function dismissMiniPlayer() {
  state.isPlaying = false;
  state.isBuffering = false;
  state.miniDismissed = true;
  state.expandedOpen = false;
  state.lyricsOpen = false;
  stopProgressPolling();
  try {
    ytPlayer?.pauseVideo?.();
  } catch {
    // abaikan
  }
  closeLyricsView();
  closeExpandedPlayer();
  emitState();
}

/**
 * Bagikan lagu melalui Web Share API atau salin link YouTube ke clipboard.
 * @param {any} rawTrack
 */
export async function shareTrack(rawTrack) {
  const track = normalizeTrack(rawTrack);
  if (!track.videoId || !track.url) return;
  try {
    if (navigator.share) {
      await navigator.share({
        title: track.title,
        text: `${track.title} — ${track.authorName}`,
        url: track.url,
      });
      return;
    }
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') return;
  }

  try {
    await navigator.clipboard.writeText(track.url);
    notifyToast('Tautan lagu disalin ke clipboard');
  } catch {
    notifyToast('Gagal menyalin tautan lagu', 'error');
  }
}

/**
 * Bangun antrean mix nyata berdasarkan artis/judul lagu (atau chip topik) lewat YTPlay API.
 * @param {any} rawTrack
 * @param {{ topicLabel?: string, keepCurrent?: boolean }} [opts]
 */
export async function startMixForTrack(rawTrack, { topicLabel = '', keepCurrent = false } = {}) {
  const track = normalizeTrack(rawTrack);
  if (!track.videoId) return;

  if (mixAbortController) mixAbortController.abort();
  mixAbortController = new AbortController();

  const baseAuthor =
    track.authorName && track.authorName !== 'Channel YouTube' ? track.authorName : '';
  const cleanShortTitle = track.title
    .replace(/\([^)]*\)|\[[^\]]*\]/g, '')
    .split(/\s+/)
    .slice(0, 4)
    .join(' ');

  let query = '';
  if (topicLabel === 'Populer') {
    query = `${baseAuthor || cleanShortTitle} hits mix`;
  } else if (topicLabel === 'Musik Populer') {
    query = `${baseAuthor || cleanShortTitle} popular music`;
  } else if (topicLabel === 'Temukan') {
    query = `${cleanShortTitle} similar songs radio`;
  } else if (topicLabel === 'Musik Kurang Populer') {
    query = `${cleanShortTitle} indie acoustic cover`;
  } else {
    query = baseAuthor ? `${baseAuthor} mix` : `${cleanShortTitle} mix`;
  }

  state.activeMixChip = topicLabel || 'Mix';
  state.mixLoading = true;
  emitState();

  try {
    const results = await searchMusic(query, { signal: mixAbortController.signal });
    const filtered = results.filter((r) => r.videoId && r.videoId !== track.videoId);
    if (filtered.length === 0) {
      state.mixLoading = false;
      emitState();
      notifyToast('Tidak ditemukan lagu tambahan untuk mix ini', 'error');
      return;
    }

    if (keepCurrent && state.queue[state.currentIndex]?.videoId === track.videoId) {
      const existingIds = new Set(state.queue.slice(0, state.currentIndex + 1).map((t) => t.videoId));
      const upcoming = filtered.filter((t) => !existingIds.has(t.videoId)).slice(0, 12);
      state.queue = [...state.queue.slice(0, state.currentIndex + 1), ...upcoming];
      persistQueue();
      state.mixLoading = false;
      emitState();
      notifyToast(`Antrean Mix diperbarui (${upcoming.length} lagu berikutnya)`);
    } else {
      const nextQueue = [track, ...filtered.slice(0, 14)];
      state.queue = nextQueue;
      state.currentIndex = 0;
      state.mixLoading = false;
      startTrackAtCurrentIndex(true);
      notifyToast(`Memutar Mix untuk "${track.title}"`);
    }
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') return;
    state.mixLoading = false;
    emitState();
    notifyToast(err instanceof Error ? err.message : 'Gagal memuat mix lagu', 'error');
  }
}

// ---------------------------------------------------------------------------
// Add-to-Playlist Picker Modal (Dark Elevated Sheet)
// ---------------------------------------------------------------------------

export function openAddToPlaylistModal(rawTrack) {
  const track = normalizeTrack(rawTrack);
  if (!track.videoId) return;

  const existing = document.getElementById('ytplay-playlist-picker');
  if (existing) existing.remove();

  const overlay = document.createElement('div');
  overlay.id = 'ytplay-playlist-picker';
  overlay.className =
    'trove-pin-backdrop fixed inset-0 z-[98] bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4';
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute('aria-label', 'Simpan ke Playlist');

  const panel = document.createElement('div');
  panel.className =
    'trove-pin-sheet w-full max-w-md rounded-t-3xl sm:rounded-3xl border border-white/15 bg-[#1d1917] text-[#f7f4ef] shadow-2xl p-5 flex flex-col gap-4 max-h-[82vh]';

  const close = () => {
    document.removeEventListener('keydown', onKey);
    overlay.remove();
  };
  const onKey = (e) => {
    if (e.key === 'Escape') close();
  };
  document.addEventListener('keydown', onKey);
  overlay.addEventListener('pointerdown', (e) => {
    if (e.target === overlay) close();
  });

  const head = document.createElement('div');
  head.className = 'flex items-center justify-between gap-2';
  const hTitle = document.createElement('h3');
  hTitle.className = 'text-base font-extrabold truncate';
  hTitle.textContent = 'Simpan ke playlist';
  const xBtn = document.createElement('button');
  xBtn.type = 'button';
  xBtn.className =
    'w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 inline-flex items-center justify-center cursor-pointer transition';
  xBtn.setAttribute('aria-label', 'Tutup');
  xBtn.appendChild(createIcon('x', 17));
  xBtn.addEventListener('click', close);
  head.append(hTitle, xBtn);

  const trackPreview = document.createElement('div');
  trackPreview.className =
    'flex items-center gap-3 p-2.5 rounded-2xl bg-white/[0.06] border border-white/10';
  const tImg = document.createElement('img');
  tImg.src = track.thumbnail;
  tImg.alt = track.title;
  tImg.referrerPolicy = 'no-referrer';
  tImg.className = 'w-11 h-11 rounded-xl object-cover shrink-0 bg-black/40';
  const tMeta = document.createElement('div');
  tMeta.className = 'min-w-0 flex-1';
  const tTitle = document.createElement('p');
  tTitle.className = 'text-xs font-extrabold truncate';
  tTitle.textContent = track.title;
  const tArt = document.createElement('p');
  tArt.className = 'text-[11px] font-medium text-[#b6aaa3] truncate';
  tArt.textContent = track.authorName;
  tMeta.append(tTitle, tArt);
  trackPreview.append(tImg, tMeta);

  const listWrap = document.createElement('div');
  listWrap.className = 'flex flex-col gap-1.5 overflow-y-auto max-h-56';

  const renderPlaylistsList = () => {
    listWrap.innerHTML = '';
    const pls = getPlaylists();
    if (pls.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'text-xs text-[#b6aaa3] py-4 text-center';
      empty.textContent = 'Belum ada playlist. Buat playlist baru di bawah.';
      listWrap.appendChild(empty);
      return;
    }

    pls.forEach((pl) => {
      const hasTrack = pl.tracks.some((t) => t.videoId === track.videoId);
      const row = document.createElement('button');
      row.type = 'button';
      row.className =
        'w-full min-h-[48px] px-3.5 py-2.5 rounded-2xl bg-white/[0.05] hover:bg-white/[0.12] border border-white/10 flex items-center justify-between gap-2 text-left cursor-pointer transition';
      const left = document.createElement('span');
      left.className = 'min-w-0 flex items-center gap-2.5';
      left.appendChild(createIcon('listMusic', 17, 'shrink-0 text-[#f7f4ef]'));
      const nm = document.createElement('span');
      nm.className = 'text-xs sm:text-sm font-bold truncate';
      nm.textContent = pl.name;
      left.appendChild(nm);

      const right = document.createElement('span');
      right.className = hasTrack
        ? 'text-[11px] font-bold text-emerald-400 shrink-0'
        : 'text-[11px] font-semibold text-[#b6aaa3] shrink-0';
      right.textContent = hasTrack ? 'Sudah ada ✓' : `${pl.tracks.length} lagu`;

      row.append(left, right);
      row.addEventListener('click', () => {
        const res = addTrackToPlaylist(pl.id, track);
        if (res.ok) {
          notifyToast(`Ditambahkan ke "${pl.name}"`);
          close();
        } else if (res.duplicate) {
          notifyToast(`Lagu sudah ada di "${pl.name}"`);
        }
      });
      listWrap.appendChild(row);
    });
  };

  renderPlaylistsList();

  const createForm = document.createElement('form');
  createForm.className = 'flex items-center gap-2 pt-3 border-t border-white/10';
  const newInput = document.createElement('input');
  newInput.type = 'text';
  newInput.placeholder = 'Nama playlist baru...';
  newInput.maxLength = 60;
  newInput.className =
    'flex-1 min-w-0 min-h-[44px] px-3.5 rounded-full border border-white/15 bg-white/[0.07] text-xs sm:text-sm font-semibold text-white placeholder:text-white/45 focus:outline-none focus:ring-2 focus:ring-white/40';
  const addBtn = document.createElement('button');
  addBtn.type = 'submit';
  addBtn.className =
    'min-h-[44px] px-4 rounded-full bg-white text-[#120b08] text-xs font-extrabold hover:bg-white/90 cursor-pointer transition shrink-0';
  addBtn.textContent = 'Buat';
  createForm.append(newInput, addBtn);

  createForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const created = createPlaylist(newInput.value);
    if (!created) return;
    addTrackToPlaylist(created.id, track);
    notifyToast(`Playlist "${created.name}" dibuat & lagu disimpan`);
    close();
  });

  panel.append(head, trackPreview, listWrap, createForm);
  overlay.appendChild(panel);
  document.body.appendChild(overlay);
}

// ---------------------------------------------------------------------------
// Reusable Track Action Bottom Sheet (Screenshot 5 reference)
// ---------------------------------------------------------------------------

/**
 * @param {any} rawTrack
 * @param {{ contextList?: any[], onRemoveFromList?: (() => void) | null, onOpenLyrics?: (() => void) | null }} [opts]
 */
export function openTrackActionSheet(
  rawTrack,
  { contextList = null, onRemoveFromList = null, onOpenLyrics = null } = {}
) {
  const track = normalizeTrack(rawTrack);
  if (!track.videoId) return;

  const existing = document.getElementById('ytplay-action-sheet');
  if (existing) existing.remove();

  const overlay = document.createElement('div');
  overlay.id = 'ytplay-action-sheet';
  overlay.className =
    'trove-pin-backdrop fixed inset-0 z-[96] bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4';
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute('aria-label', `Opsi lagu ${track.title}`);

  const sheet = document.createElement('div');
  sheet.className =
    'trove-pin-sheet w-full max-w-md rounded-t-3xl sm:rounded-3xl bg-[#1f1b19] text-[#f7f4ef] border-t sm:border border-white/10 shadow-2xl p-5 flex flex-col gap-4 max-h-[88vh] overflow-y-auto';

  const close = () => {
    document.removeEventListener('keydown', onKey);
    overlay.remove();
  };
  const onKey = (e) => {
    if (e.key === 'Escape') close();
  };
  document.addEventListener('keydown', onKey);
  overlay.addEventListener('pointerdown', (e) => {
    if (e.target === overlay) close();
  });

  // Drag handle (mobile aesthetic)
  const handle = document.createElement('div');
  handle.className = 'w-10 h-1 rounded-full bg-white/20 mx-auto -mt-1 sm:hidden';

  // Header: Title + Artist + Like + Close
  const head = document.createElement('div');
  head.className = 'flex items-start justify-between gap-3';

  const headLeft = document.createElement('div');
  headLeft.className = 'flex items-center gap-3 min-w-0 flex-1';
  const cover = document.createElement('img');
  cover.src = track.thumbnail;
  cover.alt = track.title;
  cover.referrerPolicy = 'no-referrer';
  cover.className = 'w-12 h-12 rounded-xl object-cover shrink-0 bg-black/40';
  const meta = document.createElement('div');
  meta.className = 'min-w-0';
  const tEl = document.createElement('h3');
  tEl.className = 'text-base font-extrabold leading-tight line-clamp-2';
  tEl.textContent = track.title;
  const aEl = document.createElement('p');
  aEl.className = 'text-xs font-medium text-[#b6aaa3] truncate mt-0.5';
  aEl.textContent = track.authorName;
  meta.append(tEl, aEl);
  headLeft.append(cover, meta);

  const headRight = document.createElement('div');
  headRight.className = 'flex items-center gap-1.5 shrink-0';

  const likeBtn = document.createElement('button');
  likeBtn.type = 'button';
  likeBtn.className =
    'w-9 h-9 rounded-full hover:bg-white/10 inline-flex items-center justify-center cursor-pointer transition';
  likeBtn.setAttribute('aria-label', 'Sukai lagu');
  const renderLikeIcon = () => {
    likeBtn.innerHTML = '';
    const liked = isTrackLiked(track.videoId);
    const ic = createIcon('heart', 19, liked ? 'text-rose-400' : 'text-white/85');
    if (liked) ic.setAttribute('fill', 'currentColor');
    likeBtn.appendChild(ic);
  };
  renderLikeIcon();
  likeBtn.addEventListener('click', () => {
    const liked = toggleLikeTrack(track);
    renderLikeIcon();
    notifyToast(liked ? 'Disimpan ke Lagu Disukai' : 'Dihapus dari Lagu Disukai');
  });

  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className =
    'w-9 h-9 rounded-full hover:bg-white/10 inline-flex items-center justify-center text-white/80 cursor-pointer transition';
  closeBtn.setAttribute('aria-label', 'Tutup opsi');
  closeBtn.appendChild(createIcon('x', 19));
  closeBtn.addEventListener('click', close);

  headRight.append(likeBtn, closeBtn);
  head.append(headLeft, headRight);

  // 3 Quick Action Tiles (Putar setelah ini, Simpan ke playlist, Bagikan)
  const tiles = document.createElement('div');
  tiles.className = 'grid grid-cols-3 gap-2.5';

  const createTile = (iconName, label, onClick) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className =
      'flex flex-col items-center justify-center gap-2 p-3 rounded-2xl bg-white/[0.08] hover:bg-white/[0.14] text-center cursor-pointer transition min-h-[76px]';
    btn.appendChild(createIcon(iconName, 20, 'text-white'));
    const sp = document.createElement('span');
    sp.className = 'text-[11px] font-semibold text-white/90 leading-tight';
    sp.textContent = label;
    btn.appendChild(sp);
    btn.addEventListener('click', () => {
      close();
      onClick();
    });
    return btn;
  };

  tiles.append(
    createTile('listPlus', 'Putar setelah ini', () => playNextInQueue(track)),
    createTile('listMusic', 'Simpan ke playlist', () => openAddToPlaylistModal(track)),
    createTile('share', 'Bagikan', () => shareTrack(track))
  );

  // Vertical Action Rows
  const list = document.createElement('div');
  list.className = 'flex flex-col gap-0.5 pt-1 border-t border-white/10';

  const addActionRow = (iconName, label, onClick, { href = '', danger = false } = {}) => {
    const el = document.createElement(href ? 'a' : 'button');
    if (href) {
      /** @type {HTMLAnchorElement} */ (el).href = href;
      /** @type {HTMLAnchorElement} */ (el).target = '_blank';
      /** @type {HTMLAnchorElement} */ (el).rel = 'noopener noreferrer';
    } else {
      /** @type {HTMLButtonElement} */ (el).type = 'button';
    }
    el.className = `w-full min-h-[46px] px-2 py-2.5 rounded-xl flex items-center gap-3.5 text-left text-sm font-semibold hover:bg-white/[0.08] cursor-pointer transition ${
      danger ? 'text-rose-400' : 'text-[#f7f4ef]'
    }`;
    el.appendChild(createIcon(iconName, 19, 'shrink-0 opacity-90'));
    const span = document.createElement('span');
    span.className = 'truncate';
    span.textContent = label;
    el.appendChild(span);
    el.addEventListener('click', () => {
      close();
      if (typeof onClick === 'function') onClick();
    });
    list.appendChild(el);
  };

  addActionRow('play', 'Putar sekarang', () =>
    playTrackNow(track, Array.isArray(contextList) && contextList.length > 0 ? contextList : null)
  );
  addActionRow('radio', 'Mulai mix', () => startMixForTrack(track));
  addActionRow('plus', 'Tambahkan ke antrean', () => addToQueue(track));

  const pinned = isTrackPinned(track.videoId);
  addActionRow('pin', pinned ? 'Lepas dari Pintasan cepat' : 'Sematkan ke Pintasan cepat', () => {
    const nextPinned = togglePinShortcut(track);
    notifyToast(
      nextPinned ? 'Disematkan ke Pintasan cepat' : 'Dihapus dari Pintasan cepat'
    );
  });

  addActionRow('lyrics', 'Lihat lirik lagu', () => {
    if (typeof onOpenLyrics === 'function') {
      onOpenLyrics();
      return;
    }
    if (state.queue[state.currentIndex]?.videoId !== track.videoId) {
      playTrackNow(track, Array.isArray(contextList) && contextList.length > 0 ? contextList : null);
    }
    openLyricsView();
  });

  if (track.url) {
    addActionRow('externalLink', 'Buka di YouTube', null, { href: track.url });
  }

  if (typeof onRemoveFromList === 'function') {
    addActionRow('trash', 'Hapus dari daftar ini', onRemoveFromList, { danger: true });
  }

  sheet.append(handle, head, tiles, list);
  overlay.appendChild(sheet);
  document.body.appendChild(overlay);
}

// ---------------------------------------------------------------------------
// Lyrics View Overlay (Smooth Synced Lyrics + Translation + Makna Lagu)
// ---------------------------------------------------------------------------

let lyricsRefs = null;
const initLyricsPrefs = loadLyricsPrefs();

let lyricsSessionState = {
  trackVideoId: '',
  status: /** @type {'idle' | 'loading' | 'synced' | 'plain' | 'instrumental' | 'unavailable' | 'error'} */ ('idle'),
  lines: /** @type {Array<{ time: number, text: string }>} */ ([]),
  plainLines: /** @type {string[]} */ ([]),
  provider: /** @type {{ name?: string, url?: string } | null} */ (null),
  errorMessage: '',
  activeIdx: -1,
  userScrolling: false,
  userScrollTimer: null,
  viewTab: /** @type {'lyrics' | 'meaning'} */ ('lyrics'),
  translationEnabled: initLyricsPrefs.translationEnabled,
  translationLang: initLyricsPrefs.translationLang,
  translationLoading: false,
  translationError: '',
  translatedLines: /** @type {string[]} */ ([]),
  translatedTrackKey: '',
  meaningLoading: false,
  meaningError: '',
  meaningData: /** @type {any} */ (null),
  meaningTrackKey: '',
};

function getYtLyricSizeClasses() {
  const sizeKey = getYtSettings().lyricsFontSize || 'md';
  if (sizeKey === 'sm') {
    return { primary: 'text-lg sm:text-xl', sub: 'text-sm sm:text-[15px]' };
  }
  if (sizeKey === 'lg') {
    return { primary: 'text-2xl sm:text-3xl', sub: 'text-base sm:text-lg' };
  }
  return { primary: 'text-[21px] sm:text-2xl', sub: 'text-[14px] sm:text-base' };
}

function getYtLyricStateAttr(index, activeIdx) {
  if (activeIdx < 0) return 'upcoming';
  if (index === activeIdx) return 'active';
  if (index < activeIdx) return 'past';
  if (index === activeIdx + 1) return 'next';
  return 'upcoming';
}

function syncLyricsActiveLine() {
  if (!state.lyricsOpen || !lyricsRefs) return;
  if (lyricsSessionState.viewTab !== 'lyrics') return;
  if (lyricsSessionState.status !== 'synced' || lyricsSessionState.lines.length === 0) return;

  const idx = findActiveLyricIndex(lyricsSessionState.lines, state.currentTime);
  if (idx === lyricsSessionState.activeIdx) return;

  lyricsSessionState.activeIdx = idx;

  const rowEls = lyricsRefs.lineButtons;
  for (let i = 0; i < rowEls.length; i++) {
    const lineState = getYtLyricStateAttr(i, idx);
    rowEls[i].dataset.active = String(i === idx);
    rowEls[i].dataset.lyricState = lineState;
    const subEl = rowEls[i].querySelector('.trove-lyric-sub');
    if (subEl) {
      subEl.className =
        `trove-lyric-sub font-semibold leading-snug ${getYtLyricSizeClasses().sub} ` +
        (lineState === 'active'
          ? 'text-white/95'
          : lineState === 'next'
            ? 'text-white/75'
            : 'text-white/60');
    }
  }

  if (idx >= 0 && rowEls[idx]) {
    const settings = getYtSettings();
    if (settings.lyricsAutoScroll && !lyricsSessionState.userScrolling) {
      rowEls[idx].scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }
}

function getYtActiveRawLines() {
  if (lyricsSessionState.status === 'synced' && lyricsSessionState.lines.length > 0) {
    return lyricsSessionState.lines.map((l) => l.text);
  }
  if (lyricsSessionState.status === 'plain' && lyricsSessionState.plainLines.length > 0) {
    return lyricsSessionState.plainLines;
  }
  return [];
}

function patchYtLyricSubtitles() {
  if (!lyricsRefs || lyricsSessionState.viewTab !== 'lyrics') return;
  const track = state.queue[state.currentIndex];
  const sizes = getYtLyricSizeClasses();
  const showTrans =
    lyricsSessionState.translationEnabled &&
    lyricsSessionState.translatedLines.length > 0 &&
    lyricsSessionState.translatedTrackKey.startsWith(
      `${track?.videoId || ''}::${lyricsSessionState.translationLang}::`
    );

  if (lyricsSessionState.status === 'synced' && Array.isArray(lyricsRefs.lineButtons)) {
    lyricsRefs.lineButtons.forEach((btn, idx) => {
      const lineState = getYtLyricStateAttr(idx, lyricsSessionState.activeIdx);
      const existingSub = btn.querySelector('.trove-lyric-sub');
      const translatedText = showTrans ? lyricsSessionState.translatedLines[idx] : '';
      if (translatedText && translatedText.trim()) {
        const cls =
          `trove-lyric-sub font-semibold leading-snug ${sizes.sub} ` +
          (lineState === 'active'
            ? 'text-white/95'
            : lineState === 'next'
              ? 'text-white/75'
              : 'text-white/60');
        if (existingSub) {
          existingSub.className = cls;
          existingSub.textContent = translatedText;
        } else {
          const subSpan = document.createElement('span');
          subSpan.className = cls;
          subSpan.textContent = translatedText;
          btn.appendChild(subSpan);
        }
      } else if (existingSub) {
        existingSub.remove();
      }
    });
    return;
  }

  if (lyricsSessionState.status === 'plain' && Array.isArray(lyricsRefs.plainRows)) {
    lyricsRefs.plainRows.forEach((row, idx) => {
      const rawLine = lyricsSessionState.plainLines[idx] || '';
      const existingSub = row.querySelector('.trove-lyric-sub');
      const translatedText = showTrans ? lyricsSessionState.translatedLines[idx] : '';
      if (rawLine.trim() && translatedText && translatedText.trim()) {
        if (existingSub) {
          existingSub.className = `trove-lyric-sub font-semibold leading-snug text-white/65 ${sizes.sub}`;
          existingSub.textContent = translatedText;
        } else {
          const sub = document.createElement('p');
          sub.className = `trove-lyric-sub font-semibold leading-snug text-white/65 ${sizes.sub}`;
          sub.textContent = translatedText;
          row.appendChild(sub);
        }
      } else if (existingSub) {
        existingSub.remove();
      }
    });
  }
}

let ytPrewarmTimer = null;

function prewarmYtLyricsTranslation() {
  if (ytPrewarmTimer) {
    clearTimeout(ytPrewarmTimer);
    ytPrewarmTimer = null;
  }
  const track = state.queue[state.currentIndex];
  const rawLines = getYtActiveRawLines();
  if (!track || rawLines.length === 0) return;

  const lang = lyricsSessionState.translationLang || 'id';
  const cached = getCachedLyricsTranslation(track.videoId, track.title, rawLines, lang);
  if (cached) return;

  const trackIdSnapshot = track.videoId;
  ytPrewarmTimer = setTimeout(() => {
    ytPrewarmTimer = null;
    if (state.queue[state.currentIndex]?.videoId !== trackIdSnapshot) return;
    translateLyricsLines({
      trackKey: trackIdSnapshot,
      title: track.title,
      artist: track.authorName,
      lines: rawLines,
      targetLang: lang,
    }).catch(() => {
      // Silent background pre-warm
    });
  }, 120);
}

async function ensureYtLyricsTranslation() {
  const track = state.queue[state.currentIndex];
  const rawLines = getYtActiveRawLines();
  if (!track || !lyricsSessionState.translationEnabled || rawLines.length === 0) return;

  const key = `${track.videoId}::${lyricsSessionState.translationLang}::${rawLines.length}`;
  if (
    lyricsSessionState.translatedTrackKey === key &&
    lyricsSessionState.translatedLines.length === rawLines.length
  ) {
    patchYtLyricSubtitles();
    renderLyricsTranslationControl();
    return;
  }

  // Instant 0ms reveal from pre-warmed client cache
  const cached = getCachedLyricsTranslation(
    track.videoId,
    track.title,
    rawLines,
    lyricsSessionState.translationLang
  );
  if (cached && Array.isArray(cached.translations)) {
    lyricsSessionState.translatedLines = cached.translations;
    lyricsSessionState.translatedTrackKey = key;
    lyricsSessionState.translationLoading = false;
    patchYtLyricSubtitles();
    renderLyricsTranslationControl();
    return;
  }

  if (translateAbortController) translateAbortController.abort();
  translateAbortController = new AbortController();

  lyricsSessionState.translationLoading = true;
  lyricsSessionState.translationError = '';
  renderLyricsTranslationControl();

  try {
    const res = await translateLyricsLines({
      trackKey: track.videoId,
      title: track.title,
      artist: track.authorName,
      lines: rawLines,
      targetLang: lyricsSessionState.translationLang,
      signal: translateAbortController.signal,
    });
    if (!state.lyricsOpen || state.queue[state.currentIndex]?.videoId !== track.videoId) return;

    lyricsSessionState.translatedLines = res.translations;
    lyricsSessionState.translatedTrackKey = key;
    lyricsSessionState.translationLoading = false;
    patchYtLyricSubtitles();
    renderLyricsTranslationControl();
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') return;
    if (!state.lyricsOpen) return;
    lyricsSessionState.translationLoading = false;
    lyricsSessionState.translationError =
      err instanceof Error ? err.message : 'Gagal menerjemahkan lirik.';
    renderLyricsTranslationControl();
    notifyToast(lyricsSessionState.translationError, 'error');
  }
}

async function ensureYtSongMeaning(bypassCache = false) {
  const track = state.queue[state.currentIndex];
  if (!track) return;

  const key = `${track.videoId}::${lyricsSessionState.translationLang}`;
  if (!bypassCache && lyricsSessionState.meaningTrackKey === key && lyricsSessionState.meaningData) {
    return;
  }

  if (meaningAbortController) meaningAbortController.abort();
  meaningAbortController = new AbortController();

  lyricsSessionState.meaningLoading = true;
  lyricsSessionState.meaningError = '';
  renderLyricsBody();

  const rawLines = getYtActiveRawLines();
  const lyricsText = rawLines.join('\n');

  try {
    const meaning = await fetchSongMeaning({
      trackKey: track.videoId,
      title: track.title,
      artist: track.authorName,
      lyricsText,
      targetLang: lyricsSessionState.translationLang,
      signal: meaningAbortController.signal,
      bypassCache,
    });
    if (!state.lyricsOpen || state.queue[state.currentIndex]?.videoId !== track.videoId) return;

    lyricsSessionState.meaningData = meaning;
    lyricsSessionState.meaningTrackKey = key;
    lyricsSessionState.meaningLoading = false;
    renderLyricsBody();
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') return;
    if (!state.lyricsOpen) return;
    lyricsSessionState.meaningLoading = false;
    lyricsSessionState.meaningError =
      err instanceof Error ? err.message : 'Makna lagu belum tersedia saat ini.';
    renderLyricsBody();
  }
}

async function loadLyricsForCurrentTrack(bypassCache = false) {
  const track = state.queue[state.currentIndex];
  if (!track) return;

  if (lyricsAbortController) lyricsAbortController.abort();
  if (translateAbortController) translateAbortController.abort();
  if (meaningAbortController) meaningAbortController.abort();
  lyricsAbortController = new AbortController();

  const prevPrefs = loadLyricsPrefs();
  lyricsSessionState = {
    trackVideoId: track.videoId,
    status: 'loading',
    lines: [],
    plainLines: [],
    provider: null,
    errorMessage: '',
    activeIdx: -1,
    userScrolling: false,
    userScrollTimer: null,
    viewTab: lyricsSessionState.viewTab || 'lyrics',
    translationEnabled: prevPrefs.translationEnabled,
    translationLang: prevPrefs.translationLang,
    translationLoading: false,
    translationError: '',
    translatedLines: [],
    translatedTrackKey: '',
    meaningLoading: false,
    meaningError: '',
    meaningData: null,
    meaningTrackKey: '',
  };
  renderLyricsBody();

  if (lyricsSessionState.viewTab === 'meaning') {
    ensureYtSongMeaning(false);
  }

  try {
    const res = await fetchLyricsForTrack(track, {
      signal: lyricsAbortController.signal,
      bypassCache,
    });
    if (!state.lyricsOpen || state.queue[state.currentIndex]?.videoId !== track.videoId) return;

    lyricsSessionState.status = res.status || 'unavailable';
    lyricsSessionState.lines = Array.isArray(res.lines) ? res.lines : [];
    lyricsSessionState.plainLines = Array.isArray(res.plainLines) ? res.plainLines : [];
    lyricsSessionState.provider = res.provider || { name: 'LRCLIB', url: 'https://lrclib.net' };
    lyricsSessionState.errorMessage = res.errorMessage || '';
    lyricsSessionState.activeIdx = -1;
    renderLyricsBody();
    syncLyricsActiveLine();

    if (getYtActiveRawLines().length > 0) {
      if (lyricsSessionState.translationEnabled) {
        ensureYtLyricsTranslation();
      } else {
        prewarmYtLyricsTranslation();
      }
    }
    if (lyricsSessionState.viewTab === 'meaning' && !lyricsSessionState.meaningData && !lyricsSessionState.meaningLoading) {
      ensureYtSongMeaning(false);
    }
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') return;
    if (!state.lyricsOpen) return;
    lyricsSessionState.status = 'error';
    lyricsSessionState.errorMessage =
      err instanceof Error ? err.message : 'Gagal memuat lirik lagu.';
    renderLyricsBody();
  }
}

function renderLyricsTranslationControl() {
  if (!lyricsRefs?.translateSlot) return;
  const slot = lyricsRefs.translateSlot;
  slot.innerHTML = '';

  const hasText = getYtActiveRawLines().length > 0;
  if (!hasText || lyricsSessionState.viewTab !== 'lyrics') {
    slot.classList.add('hidden');
    return;
  }
  slot.classList.remove('hidden');

  const ctrl = createTranslationPillControl({
    enabled: lyricsSessionState.translationEnabled,
    langCode: lyricsSessionState.translationLang,
    loading: lyricsSessionState.translationLoading,
    popoverDirection: 'up',
    createIcon,
    onToggle: () => {
      const nextEnabled = !lyricsSessionState.translationEnabled;
      lyricsSessionState.translationEnabled = nextEnabled;
      saveLyricsPrefs({ translationEnabled: nextEnabled });
      if (nextEnabled) {
        ensureYtLyricsTranslation();
      } else {
        patchYtLyricSubtitles();
        renderLyricsTranslationControl();
      }
    },
    onSelectLang: (code) => {
      lyricsSessionState.translationEnabled = true;
      lyricsSessionState.translationLang = code;
      lyricsSessionState.translatedLines = [];
      lyricsSessionState.translatedTrackKey = '';
      saveLyricsPrefs({ translationEnabled: true, translationLang: code });
      ensureYtLyricsTranslation();
    },
  });

  slot.appendChild(ctrl);
}

function renderLyricsTabBar() {
  if (!lyricsRefs) return;
  const { tabLyricsBtn, tabMeaningBtn } = lyricsRefs;
  const isMeaning = lyricsSessionState.viewTab === 'meaning';

  tabLyricsBtn.className =
    'px-4 py-1.5 rounded-full text-xs font-extrabold cursor-pointer transition-all ' +
    (!isMeaning ? 'bg-white text-[#120b08] shadow' : 'text-white/75 hover:text-white');
  tabMeaningBtn.className =
    'px-4 py-1.5 rounded-full text-xs font-extrabold cursor-pointer transition-all inline-flex items-center gap-1.5 ' +
    (isMeaning ? 'bg-white text-[#120b08] shadow' : 'text-white/75 hover:text-white');
}

function renderLyricsBody() {
  if (!lyricsRefs) return;
  const { bodyEl, titleEl, artistEl, followBtn, autoScrollMenuLabel, providerEl } = lyricsRefs;
  const track = state.queue[state.currentIndex];
  if (track) {
    titleEl.textContent = track.title;
    artistEl.textContent = track.authorName;
  }

  renderLyricsTabBar();
  renderLyricsTranslationControl();

  const settings = getYtSettings();
  if (autoScrollMenuLabel) {
    autoScrollMenuLabel.textContent = settings.lyricsAutoScroll
      ? 'Auto-scroll: Aktif'
      : 'Auto-scroll: Mati';
  }

  followBtn.classList.toggle(
    'hidden',
    !(
      lyricsSessionState.viewTab === 'lyrics' &&
      lyricsSessionState.status === 'synced' &&
      lyricsSessionState.userScrolling
    )
  );

  bodyEl.innerHTML = '';
  lyricsRefs.lineButtons = [];
  lyricsRefs.plainRows = [];

  if (lyricsSessionState.viewTab === 'meaning') {
    providerEl.textContent = 'Makna Lagu · Analisis Lirik & Konteks';
    renderSongMeaningView({
      container: bodyEl,
      loading: lyricsSessionState.meaningLoading,
      error: lyricsSessionState.meaningError,
      meaning: lyricsSessionState.meaningData,
      langCode: lyricsSessionState.translationLang,
      syncedLines: lyricsSessionState.lines,
      createIcon,
      onChangeLang: (code) => {
        lyricsSessionState.translationLang = code;
        saveLyricsPrefs({ translationLang: code });
        ensureYtSongMeaning(false);
      },
      onRetry: () => ensureYtSongMeaning(true),
      onJumpToTime: (sec) => {
        lyricsSessionState.viewTab = 'lyrics';
        lyricsSessionState.userScrolling = false;
        renderLyricsBody();
        seekTo(sec);
      },
    });
    return;
  }

  const sizes = getYtLyricSizeClasses();
  const showTrans =
    lyricsSessionState.translationEnabled &&
    lyricsSessionState.translatedLines.length > 0 &&
    lyricsSessionState.translatedTrackKey.startsWith(
      `${track?.videoId || ''}::${lyricsSessionState.translationLang}::`
    );

  if (lyricsSessionState.status === 'loading') {
    const skel = document.createElement('div');
    skel.className = 'flex flex-col gap-5 py-8 max-w-2xl mx-auto w-full';
    for (let i = 0; i < 8; i++) {
      const bar = document.createElement('div');
      bar.className = `h-7 rounded-lg bg-white/10 animate-pulse ${
        i % 3 === 0 ? 'w-3/4' : i % 2 === 0 ? 'w-5/6' : 'w-2/3'
      }`;
      skel.appendChild(bar);
    }
    bodyEl.appendChild(skel);
    providerEl.textContent = 'Mencari lirik di LRCLIB...';
    return;
  }

  if (lyricsSessionState.status === 'synced' && lyricsSessionState.lines.length > 0) {
    lyricsSessionState.lines.forEach((line, idx) => {
      const lineState = getYtLyricStateAttr(idx, lyricsSessionState.activeIdx);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.dataset.lyricState = lineState;
      btn.dataset.active = String(idx === lyricsSessionState.activeIdx);
      btn.className =
        'ytplay-lyric-line text-left w-full py-2 px-1 rounded-xl font-extrabold leading-snug cursor-pointer flex flex-col gap-1';

      const mainSpan = document.createElement('span');
      mainSpan.className = `${sizes.primary} leading-[1.25]`;
      mainSpan.textContent = line.text;
      btn.appendChild(mainSpan);

      const translatedText = showTrans ? lyricsSessionState.translatedLines[idx] : '';
      if (translatedText && translatedText.trim()) {
        const subSpan = document.createElement('span');
        subSpan.className =
          `trove-lyric-sub font-semibold leading-snug ${sizes.sub} ` +
          (lineState === 'active'
            ? 'text-white/95'
            : lineState === 'next'
              ? 'text-white/75'
              : 'text-white/60');
        subSpan.textContent = translatedText;
        btn.appendChild(subSpan);
      }

      btn.addEventListener('click', () => {
        lyricsSessionState.userScrolling = false;
        followBtn.classList.add('hidden');
        seekTo(line.time);
      });
      lyricsRefs.lineButtons.push(btn);
      bodyEl.appendChild(btn);
    });
  } else if (lyricsSessionState.status === 'plain' && lyricsSessionState.plainLines.length > 0) {
    const note = document.createElement('p');
    note.className =
      'mb-3 text-xs font-semibold text-white/60';
    note.textContent = 'Lirik statis (tanpa timestamp sinkronisasi).';
    bodyEl.appendChild(note);

    lyricsSessionState.plainLines.forEach((ln, idx) => {
      const row = document.createElement('div');
      row.className = 'py-1.5 px-1 flex flex-col gap-0.5';

      const p = document.createElement('p');
      p.className = `font-extrabold leading-snug text-white/90 ${sizes.primary}`;
      p.textContent = ln.trim() ? ln : '\u00A0';
      row.appendChild(p);

      const translatedText = showTrans ? lyricsSessionState.translatedLines[idx] : '';
      if (ln.trim() && translatedText && translatedText.trim()) {
        const sub = document.createElement('p');
        sub.className = `trove-lyric-sub font-semibold leading-snug text-white/65 ${sizes.sub}`;
        sub.textContent = translatedText;
        row.appendChild(sub);
      }

      lyricsRefs.plainRows.push(row);
      bodyEl.appendChild(row);
    });
  } else if (lyricsSessionState.status === 'instrumental') {
    const box = document.createElement('div');
    box.className = 'py-16 text-center flex flex-col items-center gap-3 max-w-md mx-auto';
    box.appendChild(createIcon('music', 34, 'text-white/60'));
    const h = document.createElement('p');
    h.className = 'text-base font-extrabold';
    h.textContent = 'Track Instrumental';
    const p = document.createElement('p');
    p.className = 'text-sm text-white/65';
    p.textContent = 'Lagu ini tercatat sebagai instrumental dan tidak memiliki lirik vokal.';
    box.append(h, p);
    bodyEl.appendChild(box);
  } else if (lyricsSessionState.status === 'error') {
    const box = document.createElement('div');
    box.className = 'py-16 text-center flex flex-col items-center gap-3 max-w-md mx-auto';
    box.appendChild(createIcon('alert', 32, 'text-rose-400'));
    const h = document.createElement('p');
    h.className = 'text-base font-extrabold';
    h.textContent = 'Gagal Memuat Lirik';
    const p = document.createElement('p');
    p.className = 'text-sm text-white/65';
    p.textContent =
      lyricsSessionState.errorMessage || 'Terjadi gangguan saat menghubungi penyedia lirik.';
    const retry = document.createElement('button');
    retry.type = 'button';
    retry.className =
      'mt-2 px-5 py-2.5 rounded-full bg-white text-[#120b08] text-xs font-extrabold cursor-pointer';
    retry.textContent = 'Coba Lagi';
    retry.addEventListener('click', () => loadLyricsForCurrentTrack(true));
    box.append(h, p, retry);
    bodyEl.appendChild(box);
  } else {
    const box = document.createElement('div');
    box.className = 'py-16 text-center flex flex-col items-center gap-3 max-w-md mx-auto';
    box.appendChild(createIcon('lyrics', 34, 'text-white/50'));
    const h = document.createElement('p');
    h.className = 'text-base font-extrabold';
    h.textContent = 'Lirik belum tersedia untuk lagu ini.';
    const p = document.createElement('p');
    p.className = 'text-xs sm:text-sm text-white/60';
    p.textContent =
      'Coba muat ulang pencarian lirik atau buka tab Makna Lagu untuk membaca cerita lagu.';
    const retry = document.createElement('button');
    retry.type = 'button';
    retry.className =
      'mt-2 px-4 py-2 rounded-full bg-white/15 hover:bg-white/25 text-white text-xs font-bold cursor-pointer transition';
    retry.textContent = 'Cari Ulang Lirik';
    retry.addEventListener('click', () => loadLyricsForCurrentTrack(true));
    box.append(h, p, retry);
    bodyEl.appendChild(box);
  }

  const provName = lyricsSessionState.provider?.name || 'LRCLIB';
  providerEl.textContent = `Sumber lirik: ${provName}`;
}

export function openLyricsView() {
  const track = state.queue[state.currentIndex];
  if (!track) return;

  state.lyricsOpen = true;
  syncIframeOverlayPosition();

  const existing = document.getElementById('ytplay-lyrics-overlay');
  if (existing) existing.remove();

  const overlay = document.createElement('div');
  overlay.id = 'ytplay-lyrics-overlay';
  overlay.className =
    'ytplay-player-backdrop trove-pin-backdrop fixed inset-0 z-[88] flex flex-col overflow-hidden';
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute('aria-label', 'Tampilan Lirik YTPlay');
  if (currentPalette) applyPaletteToElement(overlay, currentPalette);

  const onKey = (e) => {
    if (e.key === 'Escape') {
      document.removeEventListener('keydown', onKey);
      closeLyricsView();
    }
  };
  document.addEventListener('keydown', onKey);
  document.body.style.overflow = 'hidden';

  // Header matching Spotify reference screenshot (Chevron down left, centered Title/Artist, ⋮ menu right)
  const header = document.createElement('div');
  header.className =
    'max-w-2xl w-full mx-auto px-4 sm:px-6 pt-4 pb-2 flex items-center justify-between gap-2 shrink-0';

  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className =
    'w-11 h-11 rounded-full hover:bg-white/10 inline-flex items-center justify-center cursor-pointer transition shrink-0';
  closeBtn.setAttribute('aria-label', 'Tutup tampilan lirik');
  closeBtn.appendChild(createIcon('chevronDown', 22));
  closeBtn.addEventListener('click', () => {
    document.removeEventListener('keydown', onKey);
    closeLyricsView();
  });

  const titleWrap = document.createElement('div');
  titleWrap.className = 'min-w-0 flex-1 text-center px-2';
  const titleEl = document.createElement('p');
  titleEl.className = 'text-sm sm:text-[15px] font-extrabold truncate text-white';
  titleEl.textContent = track.title;
  const artistEl = document.createElement('p');
  artistEl.className = 'text-xs font-medium text-white/75 truncate';
  artistEl.textContent = track.authorName;
  titleWrap.append(titleEl, artistEl);

  // More options menu (Aa font size, Auto-scroll, Reload lyrics)
  const moreWrap = document.createElement('div');
  moreWrap.className = 'relative shrink-0';
  const moreBtn = document.createElement('button');
  moreBtn.type = 'button';
  moreBtn.className =
    'w-11 h-11 rounded-full hover:bg-white/10 inline-flex items-center justify-center cursor-pointer transition';
  moreBtn.setAttribute('aria-label', 'Opsi tampilan lirik');
  moreBtn.appendChild(createIcon('moreVertical', 20));

  const moreMenu = document.createElement('div');
  moreMenu.className =
    'hidden absolute right-0 top-full mt-1.5 z-[95] w-52 rounded-2xl bg-[#181818]/95 backdrop-blur-xl border border-white/15 shadow-2xl p-1.5 text-white';

  const sizeOpt = document.createElement('button');
  sizeOpt.type = 'button';
  sizeOpt.className =
    'w-full text-left px-3 py-2.5 rounded-xl text-xs font-bold hover:bg-white/10 flex items-center justify-between cursor-pointer';
  const sizeLabel = document.createElement('span');
  sizeLabel.textContent = 'Ukuran Teks Lirik';
  const sizeBadge = document.createElement('span');
  sizeBadge.className = 'text-[11px] font-extrabold text-white/65 uppercase';
  sizeBadge.textContent = getYtSettings().lyricsFontSize || 'md';
  sizeOpt.append(sizeLabel, sizeBadge);
  sizeOpt.addEventListener('click', () => {
    const order = ['sm', 'md', 'lg'];
    const curr = getYtSettings().lyricsFontSize || 'md';
    const next = order[(order.indexOf(curr) + 1) % order.length];
    updateYtSettings({ lyricsFontSize: next });
    sizeBadge.textContent = next;
    renderLyricsBody();
    syncLyricsActiveLine();
  });

  const autoOpt = document.createElement('button');
  autoOpt.type = 'button';
  autoOpt.className =
    'w-full text-left px-3 py-2.5 rounded-xl text-xs font-bold hover:bg-white/10 flex items-center justify-between cursor-pointer';
  const autoScrollMenuLabel = document.createElement('span');
  autoScrollMenuLabel.textContent = getYtSettings().lyricsAutoScroll
    ? 'Auto-scroll: Aktif'
    : 'Auto-scroll: Mati';
  autoOpt.appendChild(autoScrollMenuLabel);
  autoOpt.addEventListener('click', () => {
    const curr = getYtSettings().lyricsAutoScroll;
    updateYtSettings({ lyricsAutoScroll: !curr });
    lyricsSessionState.userScrolling = false;
    renderLyricsBody();
    syncLyricsActiveLine();
    moreMenu.classList.add('hidden');
  });

  const reloadOpt = document.createElement('button');
  reloadOpt.type = 'button';
  reloadOpt.className =
    'w-full text-left px-3 py-2.5 rounded-xl text-xs font-bold hover:bg-white/10 flex items-center justify-between cursor-pointer';
  reloadOpt.textContent = 'Muat Ulang Lirik';
  reloadOpt.addEventListener('click', () => {
    moreMenu.classList.add('hidden');
    loadLyricsForCurrentTrack(true);
  });

  moreMenu.append(sizeOpt, autoOpt, reloadOpt);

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
  header.append(closeBtn, titleWrap, moreWrap);

  // Segmented Mode Switch: Lirik | Makna Lagu
  const modeBar = document.createElement('div');
  modeBar.className = 'px-4 pb-2 flex items-center justify-center shrink-0';
  const segWrap = document.createElement('div');
  segWrap.className =
    'inline-flex items-center p-1 rounded-full bg-black/25 border border-white/10';

  const tabLyricsBtn = document.createElement('button');
  tabLyricsBtn.type = 'button';
  tabLyricsBtn.textContent = 'Lirik';
  tabLyricsBtn.addEventListener('click', () => {
    if (lyricsSessionState.viewTab === 'lyrics') return;
    lyricsSessionState.viewTab = 'lyrics';
    renderLyricsBody();
    syncLyricsActiveLine();
  });

  const tabMeaningBtn = document.createElement('button');
  tabMeaningBtn.type = 'button';
  tabMeaningBtn.appendChild(createIcon('bookOpen', 13));
  const mSpan = document.createElement('span');
  mSpan.textContent = 'Makna Lagu';
  tabMeaningBtn.appendChild(mSpan);
  tabMeaningBtn.addEventListener('click', () => {
    if (lyricsSessionState.viewTab === 'meaning') return;
    lyricsSessionState.viewTab = 'meaning';
    renderLyricsBody();
    ensureYtSongMeaning(false);
  });

  segWrap.append(tabLyricsBtn, tabMeaningBtn);
  modeBar.appendChild(segWrap);

  // Scrollable Lyrics / Meaning Area
  const scrollWrap = document.createElement('div');
  scrollWrap.className = 'flex-1 overflow-y-auto px-5 sm:px-8 py-4 relative';

  const bodyEl = document.createElement('div');
  bodyEl.className = 'max-w-2xl mx-auto flex flex-col gap-2 pb-16';
  scrollWrap.appendChild(bodyEl);

  const followBtn = document.createElement('button');
  followBtn.type = 'button';
  followBtn.className =
    'hidden fixed bottom-44 left-1/2 -translate-x-1/2 z-[90] px-4 py-2 rounded-full bg-white text-[#120b08] text-xs font-extrabold shadow-xl cursor-pointer transition';
  followBtn.textContent = 'Ikuti Lirik';
  followBtn.addEventListener('click', () => {
    lyricsSessionState.userScrolling = false;
    followBtn.classList.add('hidden');
    const rowEls = lyricsRefs?.lineButtons || [];
    if (lyricsSessionState.activeIdx >= 0 && rowEls[lyricsSessionState.activeIdx]) {
      rowEls[lyricsSessionState.activeIdx].scrollIntoView({
        behavior: 'smooth',
        block: 'center',
      });
    }
  });

  const pauseAutoForManualScroll = () => {
    if (lyricsSessionState.status !== 'synced' || lyricsSessionState.viewTab !== 'lyrics') return;
    lyricsSessionState.userScrolling = true;
    followBtn.classList.remove('hidden');
    if (lyricsSessionState.userScrollTimer) clearTimeout(lyricsSessionState.userScrollTimer);
    lyricsSessionState.userScrollTimer = setTimeout(() => {
      lyricsSessionState.userScrolling = false;
      followBtn.classList.add('hidden');
    }, 6000);
  };
  scrollWrap.addEventListener('wheel', pauseAutoForManualScroll, { passive: true });
  scrollWrap.addEventListener('touchmove', pauseAutoForManualScroll, { passive: true });

  // Spotify-like Bottom Control Deck: Translation pill + Seek Bar + Circular Play/Pause + Share
  const footer = document.createElement('div');
  footer.className =
    'max-w-2xl w-full mx-auto px-5 sm:px-6 pt-2 pb-5 flex flex-col gap-3 shrink-0 bg-gradient-to-t from-black/45 via-black/20 to-transparent';

  const topActionRow = document.createElement('div');
  topActionRow.className = 'flex items-center justify-between gap-3 min-h-[40px]';
  const translateSlot = document.createElement('div');
  translateSlot.className = 'flex items-center';
  const providerEl = document.createElement('span');
  providerEl.className = 'text-[11px] font-semibold text-white/50 truncate';
  providerEl.textContent = 'Sumber lirik: LRCLIB';
  topActionRow.append(translateSlot, providerEl);

  const seekWrap = document.createElement('div');
  seekWrap.className = 'flex flex-col gap-1';
  const seekInput = document.createElement('input');
  seekInput.type = 'range';
  seekInput.min = '0';
  seekInput.max = String(Math.max(1, Math.floor(state.duration || 1)));
  seekInput.value = String(Math.floor(state.currentTime || 0));
  seekInput.className = 'ytplay-range w-full';
  seekInput.setAttribute('aria-label', 'Posisi waktu lagu');

  let isLyricsSeeking = false;
  seekInput.addEventListener('pointerdown', () => {
    isLyricsSeeking = true;
    if (lyricsRefs) lyricsRefs.isSeeking = true;
  });
  seekInput.addEventListener('input', () => {
    const val = Number(seekInput.value) || 0;
    const pct = state.duration > 0 ? Math.min(100, (val / state.duration) * 100) : 0;
    seekInput.style.background = `linear-gradient(to right, #ffffff ${pct}%, rgba(255,255,255,0.22) ${pct}%)`;
    currTimeEl.textContent = formatLyricClock(val);
  });
  const commitSeek = () => {
    if (!isLyricsSeeking) return;
    isLyricsSeeking = false;
    if (lyricsRefs) lyricsRefs.isSeeking = false;
    seekTo(Number(seekInput.value) || 0);
  };
  seekInput.addEventListener('change', commitSeek);
  seekInput.addEventListener('pointerup', commitSeek);

  const timeRow = document.createElement('div');
  timeRow.className = 'flex items-center justify-between text-[11px] font-bold text-white/70 tabular-nums';
  const currTimeEl = document.createElement('span');
  currTimeEl.textContent = formatLyricClock(state.currentTime);
  const durTimeEl = document.createElement('span');
  durTimeEl.textContent = formatLyricClock(state.duration);
  timeRow.append(currTimeEl, durTimeEl);
  seekWrap.append(seekInput, timeRow);

  const transportRow = document.createElement('div');
  transportRow.className = 'grid grid-cols-3 items-center pt-1';

  const leftCtrls = document.createElement('div');
  leftCtrls.className = 'flex items-center justify-start';
  const prevB = document.createElement('button');
  prevB.type = 'button';
  prevB.className =
    'w-11 h-11 rounded-full hover:bg-white/10 inline-flex items-center justify-center cursor-pointer text-white/85';
  prevB.setAttribute('aria-label', 'Lagu sebelumnya');
  prevB.appendChild(createIcon('skipBack', 20));
  prevB.addEventListener('click', playPrevious);
  leftCtrls.appendChild(prevB);

  const centerCtrls = document.createElement('div');
  centerCtrls.className = 'flex items-center justify-center';
  const playB = document.createElement('button');
  playB.type = 'button';
  playB.className =
    'w-14 h-14 rounded-full bg-white text-[#120b08] inline-flex items-center justify-center shadow-xl cursor-pointer hover:scale-105 active:scale-95 transition-transform';
  playB.setAttribute('aria-label', 'Putar atau jeda');
  playB.appendChild(createIcon(state.isPlaying ? 'pause' : 'play', 24));
  playB.addEventListener('click', togglePlayPause);
  centerCtrls.appendChild(playB);

  const rightCtrls = document.createElement('div');
  rightCtrls.className = 'flex items-center justify-end gap-1';
  const nextB = document.createElement('button');
  nextB.type = 'button';
  nextB.className =
    'w-11 h-11 rounded-full hover:bg-white/10 inline-flex items-center justify-center cursor-pointer text-white/85';
  nextB.setAttribute('aria-label', 'Lagu berikutnya');
  nextB.appendChild(createIcon('skipForward', 20));
  nextB.addEventListener('click', playNext);

  const shareB = document.createElement('button');
  shareB.type = 'button';
  shareB.className =
    'w-11 h-11 rounded-full hover:bg-white/10 inline-flex items-center justify-center cursor-pointer text-white/85';
  shareB.setAttribute('aria-label', 'Bagikan lagu');
  shareB.appendChild(createIcon('share', 19));
  shareB.addEventListener('click', () => {
    const active = state.queue[state.currentIndex];
    if (active) shareTrack(active);
  });
  rightCtrls.append(nextB, shareB);

  transportRow.append(leftCtrls, centerCtrls, rightCtrls);
  footer.append(topActionRow, seekWrap, transportRow);

  overlay.append(header, modeBar, scrollWrap, followBtn, footer);
  document.body.appendChild(overlay);

  const unsubLyricsPlay = subscribeYtPlayer((ps) => {
    if (!state.lyricsOpen) {
      unsubLyricsPlay();
      return;
    }
    playB.innerHTML = '';
    playB.appendChild(createIcon(ps.isPlaying ? 'pause' : 'play', 24));
  });

  lyricsRefs = {
    overlay,
    bodyEl,
    titleEl,
    artistEl,
    followBtn,
    autoScrollMenuLabel,
    providerEl,
    translateSlot,
    tabLyricsBtn,
    tabMeaningBtn,
    seekInput,
    currTimeEl,
    durTimeEl,
    isSeeking: false,
    lineButtons: [],
    plainRows: [],
  };

  syncProgressBarsOnly();

  if (lyricsSessionState.trackVideoId === track.videoId && lyricsSessionState.status !== 'idle') {
    renderLyricsBody();
    syncLyricsActiveLine();
    if (lyricsSessionState.translationEnabled && getYtActiveRawLines().length > 0) {
      ensureYtLyricsTranslation();
    }
  } else {
    loadLyricsForCurrentTrack(false);
  }
}

export function closeLyricsView() {
  state.lyricsOpen = false;
  if (lyricsAbortController) lyricsAbortController.abort();
  if (translateAbortController) translateAbortController.abort();
  if (meaningAbortController) meaningAbortController.abort();
  if (lyricsSessionState.userScrollTimer) clearTimeout(lyricsSessionState.userScrollTimer);
  lyricsRefs = null;
  const el = document.getElementById('ytplay-lyrics-overlay');
  if (el) el.remove();
  if (!state.expandedOpen) {
    document.body.style.overflow = '';
  }
  syncIframeOverlayPosition();
}

// ---------------------------------------------------------------------------
// Persistent Mini-Player (Dark Artwork-Adaptive Bar)
// ---------------------------------------------------------------------------

let miniRefs = null;

function ensureMiniPlayerDOM() {
  let rootEl = document.getElementById('ytplay-mini-player');
  if (rootEl && miniRefs) return miniRefs;

  rootEl = document.createElement('div');
  rootEl.id = 'ytplay-mini-player';
  rootEl.className =
    'hidden fixed bottom-2.5 sm:bottom-4 left-2.5 right-2.5 sm:left-4 sm:right-4 max-w-4xl mx-auto z-40 ytplay-mini-surface rounded-2xl overflow-hidden';
  if (currentPalette) applyPaletteToElement(rootEl, currentPalette);

  const progressTrack = document.createElement('div');
  progressTrack.className = 'w-full h-[2.5px] bg-white/15 overflow-hidden';
  const progressFill = document.createElement('div');
  progressFill.className = 'h-full bg-white transition-[width] duration-150';
  progressFill.style.width = '0%';
  progressTrack.appendChild(progressFill);

  const row = document.createElement('div');
  row.className = 'px-3 py-2 sm:px-4 sm:py-2 flex items-center justify-between gap-2.5 min-h-[58px]';

  const infoBtn = document.createElement('button');
  infoBtn.type = 'button';
  infoBtn.className =
    'flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1 text-left cursor-pointer group';
  infoBtn.setAttribute('aria-label', 'Buka pemutar penuh YTPlay');

  const thumb = document.createElement('img');
  thumb.alt = 'Artwork lagu';
  thumb.referrerPolicy = 'no-referrer';
  thumb.className =
    'w-10 h-10 rounded-lg object-cover shrink-0 bg-black/40 border border-white/15';
  thumb.addEventListener('error', () => {
    thumb.style.visibility = 'hidden';
  });

  const txtCol = document.createElement('div');
  txtCol.className = 'min-w-0 flex-1';

  const titleEl = document.createElement('p');
  titleEl.className = 'text-xs sm:text-sm font-extrabold text-white truncate group-hover:underline';

  const subEl = document.createElement('p');
  subEl.className = 'text-[11px] font-medium text-[#b6aaa3] truncate tabular-nums';

  txtCol.append(titleEl, subEl);
  infoBtn.append(thumb, txtCol);
  infoBtn.addEventListener('click', openExpandedPlayer);

  const ctrls = document.createElement('div');
  ctrls.className = 'flex items-center gap-1 shrink-0';

  const playPauseBtn = document.createElement('button');
  playPauseBtn.type = 'button';
  playPauseBtn.className =
    'w-9 h-9 rounded-full bg-white text-[#120b08] inline-flex items-center justify-center hover:scale-105 active:scale-95 cursor-pointer transition';
  playPauseBtn.setAttribute('aria-label', 'Putar atau jeda');
  playPauseBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    togglePlayPause();
  });

  const nextBtn = document.createElement('button');
  nextBtn.type = 'button';
  nextBtn.className =
    'w-9 h-9 rounded-full text-white/85 hover:bg-white/10 inline-flex items-center justify-center cursor-pointer transition';
  nextBtn.setAttribute('aria-label', 'Lagu berikutnya');
  nextBtn.appendChild(createIcon('skipForward', 17));
  nextBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    playNext();
  });

  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className =
    'w-8 h-8 rounded-full inline-flex items-center justify-center text-white/55 hover:text-white hover:bg-white/10 cursor-pointer transition';
  closeBtn.setAttribute('aria-label', 'Tutup mini player');
  closeBtn.appendChild(createIcon('x', 15));
  closeBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    dismissMiniPlayer();
  });

  ctrls.append(playPauseBtn, nextBtn, closeBtn);
  row.append(infoBtn, ctrls);
  rootEl.append(progressTrack, row);
  document.body.appendChild(rootEl);

  miniRefs = {
    rootEl,
    progressFill,
    thumb,
    titleEl,
    subEl,
    playPauseBtn,
    nextBtn,
  };
  return miniRefs;
}

function syncProgressBarsOnly() {
  const pct =
    state.duration > 0
      ? Math.max(0, Math.min(100, (state.currentTime / state.duration) * 100))
      : 0;

  if (miniRefs && !state.miniDismissed) {
    miniRefs.progressFill.style.width = `${pct}%`;
    const track = state.queue[state.currentIndex];
    if (track && !state.errorMessage) {
      const timeStr =
        state.duration > 0
          ? `${formatTimeSeconds(state.currentTime)} / ${formatTimeSeconds(state.duration)}`
          : track.durationTimestamp || '';
      miniRefs.subEl.textContent = timeStr
        ? `${track.authorName} · ${timeStr}`
        : track.authorName;
    }
  }

  if (expandedRefs && state.expandedOpen) {
    expandedRefs.seekInput.max = String(Math.max(1, Math.floor(state.duration || 1)));
    if (!expandedRefs.isSeeking) {
      expandedRefs.seekInput.value = String(Math.floor(state.currentTime || 0));
      expandedRefs.seekInput.style.background = `linear-gradient(to right, #ffffff ${pct}%, rgba(255,255,255,0.22) ${pct}%)`;
    }
    expandedRefs.currTimeEl.textContent = formatTimeSeconds(state.currentTime);
    expandedRefs.durTimeEl.textContent = formatTimeSeconds(state.duration);
  }

  if (lyricsRefs && state.lyricsOpen) {
    lyricsRefs.seekInput.max = String(Math.max(1, Math.floor(state.duration || 1)));
    if (!lyricsRefs.isSeeking) {
      lyricsRefs.seekInput.value = String(Math.floor(state.currentTime || 0));
      lyricsRefs.seekInput.style.background = `linear-gradient(to right, #ffffff ${pct}%, rgba(255,255,255,0.22) ${pct}%)`;
      lyricsRefs.currTimeEl.textContent = formatLyricClock(state.currentTime);
    }
    lyricsRefs.durTimeEl.textContent = formatLyricClock(state.duration);
  }
}

function syncMiniPlayerDOM() {
  const track =
    state.currentIndex >= 0 && state.currentIndex < state.queue.length
      ? state.queue[state.currentIndex]
      : null;

  const mainEl = document.querySelector('main');

  if (!track || state.miniDismissed) {
    const existing = document.getElementById('ytplay-mini-player');
    if (existing) existing.classList.add('hidden');
    if (mainEl) mainEl.classList.remove('pb-24');
    return;
  }

  const refs = ensureMiniPlayerDOM();
  refs.rootEl.classList.remove('hidden');
  if (mainEl) mainEl.classList.add('pb-24');

  if (refs.thumb.src !== track.thumbnail) {
    refs.thumb.style.visibility = '';
    refs.thumb.src = track.thumbnail;
  }
  refs.titleEl.textContent = track.title;

  if (state.errorMessage) {
    refs.subEl.textContent = 'Tidak bisa diputar embed — ketuk untuk opsi';
  } else {
    const timeStr =
      state.duration > 0
        ? `${formatTimeSeconds(state.currentTime)} / ${formatTimeSeconds(state.duration)}`
        : track.durationTimestamp || '';
    refs.subEl.textContent = timeStr
      ? `${track.authorName} · ${timeStr}`
      : track.authorName;
  }

  refs.playPauseBtn.innerHTML = '';
  if (state.isBuffering) {
    refs.playPauseBtn.appendChild(createIcon('loader', 16, 'trove-spin'));
  } else {
    refs.playPauseBtn.appendChild(createIcon(state.isPlaying ? 'pause' : 'play', 16));
  }

  refs.nextBtn.disabled = state.queue.length <= 1 && state.repeat !== 'all';
  syncProgressBarsOnly();
}

// ---------------------------------------------------------------------------
// Expanded Player Overlay (Screenshots 2 & 3 Cinematic Dark Streaming Player)
// ---------------------------------------------------------------------------

let expandedRefs = null;

function renderExpandedPlayerOverlay() {
  const existing = document.getElementById('ytplay-expanded-overlay');
  if (existing) existing.remove();

  const overlay = document.createElement('div');
  overlay.id = 'ytplay-expanded-overlay';
  overlay.className =
    'trove-pin-backdrop fixed inset-0 z-[80] bg-black/80 backdrop-blur-md flex items-stretch sm:items-center justify-center p-0 sm:p-4';
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute('aria-label', 'Pemutar Musik YTPlay');

  const backdropEl = document.createElement('div');
  backdropEl.className =
    'ytplay-player-backdrop trove-pin-modal w-full max-w-5xl h-full sm:h-auto sm:max-h-[92vh] sm:rounded-3xl border-0 sm:border border-white/10 shadow-2xl flex flex-col overflow-hidden';
  if (currentPalette) applyPaletteToElement(backdropEl, currentPalette);

  const closeAllHandlers = () => {
    document.removeEventListener('keydown', onKey);
    closeExpandedPlayer();
  };

  const onKey = (e) => {
    if (e.key === 'Escape') {
      if (
        document.getElementById('ytplay-playlist-picker') ||
        document.getElementById('ytplay-action-sheet') ||
        document.getElementById('ytplay-lyrics-overlay')
      ) {
        return;
      }
      closeAllHandlers();
    }
  };
  document.addEventListener('keydown', onKey);
  document.body.style.overflow = 'hidden';

  overlay.addEventListener('pointerdown', (e) => {
    if (e.target === overlay) closeAllHandlers();
  });

  // Top Bar: Minimize (v) | Segmented Audio/Video Switch | More (⋮)
  const topBar = document.createElement('div');
  topBar.className =
    'px-4 sm:px-6 pt-4 pb-2 flex items-center justify-between gap-3 shrink-0';

  const minBtn = document.createElement('button');
  minBtn.type = 'button';
  minBtn.className =
    'w-10 h-10 rounded-full hover:bg-white/10 text-white inline-flex items-center justify-center cursor-pointer transition';
  minBtn.setAttribute('aria-label', 'Perkecil pemutar');
  minBtn.appendChild(createIcon('chevronDown', 22));
  minBtn.addEventListener('click', closeAllHandlers);

  const modeSeg = document.createElement('div');
  modeSeg.className =
    'inline-flex items-center p-1 rounded-full bg-black/35 border border-white/10';
  modeSeg.setAttribute('role', 'tablist');
  modeSeg.setAttribute('aria-label', 'Mode Pemutar Audio atau Video');

  const audioModeBtn = document.createElement('button');
  audioModeBtn.type = 'button';
  audioModeBtn.className =
    'px-3.5 py-1.5 rounded-full inline-flex items-center gap-1.5 text-xs font-bold cursor-pointer transition';
  audioModeBtn.setAttribute('aria-label', 'Mode Audio');
  audioModeBtn.appendChild(createIcon('headphones', 15));
  const amTxt = document.createElement('span');
  amTxt.className = 'hidden sm:inline';
  amTxt.textContent = 'Lagu';
  audioModeBtn.appendChild(amTxt);
  audioModeBtn.addEventListener('click', () => setExpandedViewMode('audio'));

  const videoModeBtn = document.createElement('button');
  videoModeBtn.type = 'button';
  videoModeBtn.className =
    'px-3.5 py-1.5 rounded-full inline-flex items-center gap-1.5 text-xs font-bold cursor-pointer transition';
  videoModeBtn.setAttribute('aria-label', 'Mode Video');
  videoModeBtn.appendChild(createIcon('tv', 15));
  const vmTxt = document.createElement('span');
  vmTxt.className = 'hidden sm:inline';
  vmTxt.textContent = 'Video';
  videoModeBtn.appendChild(vmTxt);
  videoModeBtn.addEventListener('click', () => setExpandedViewMode('video'));

  modeSeg.append(audioModeBtn, videoModeBtn);

  const moreBtn = document.createElement('button');
  moreBtn.type = 'button';
  moreBtn.className =
    'w-10 h-10 rounded-full hover:bg-white/10 text-white inline-flex items-center justify-center cursor-pointer transition';
  moreBtn.setAttribute('aria-label', 'Opsi lagu lainnya');
  moreBtn.appendChild(createIcon('moreVertical', 20));
  moreBtn.addEventListener('click', () => {
    const t = state.queue[state.currentIndex];
    if (t) openTrackActionSheet(t, { onOpenLyrics: openLyricsView });
  });

  topBar.append(minBtn, modeSeg, moreBtn);

  // Scrollable Main Body
  const scrollArea = document.createElement('div');
  scrollArea.className =
    'flex-1 overflow-y-auto px-4 sm:px-7 pb-6 pt-2 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start';

  // Left Column: Artwork / Video Stage + Info + Action Row + Scrubber + Transport
  const leftCol = document.createElement('div');
  leftCol.className = 'lg:col-span-6 flex flex-col gap-4';

  const mediaWrap = document.createElement('div');
  mediaWrap.className = 'w-full flex items-center justify-center';

  const artStage = document.createElement('div');
  artStage.className =
    'w-full max-w-[360px] sm:max-w-[390px] aspect-square rounded-2xl overflow-hidden bg-black/40 shadow-2xl border border-white/10 relative';
  const artImg = document.createElement('img');
  artImg.alt = 'Artwork lagu';
  artImg.referrerPolicy = 'no-referrer';
  artImg.className = 'w-full h-full object-cover block';
  artImg.addEventListener('error', () => {
    artImg.style.visibility = 'hidden';
  });
  artStage.appendChild(artImg);

  const videoStage = document.createElement('div');
  videoStage.className =
    'hidden w-full aspect-video rounded-2xl overflow-hidden bg-black/80 shadow-2xl border border-white/10 relative flex items-center justify-center';
  const videoPlaceholderTxt = document.createElement('p');
  videoPlaceholderTxt.className = 'text-xs font-semibold text-white/60 px-4 text-center';
  videoPlaceholderTxt.textContent = 'Memuat video YouTube Player...';
  videoStage.appendChild(videoPlaceholderTxt);

  mediaWrap.append(artStage, videoStage);

  // Error Banner
  const errorBanner = document.createElement('div');
  errorBanner.className =
    'hidden rounded-2xl border border-rose-400/35 bg-rose-950/60 text-rose-100 p-3.5 text-xs font-semibold flex flex-col gap-2.5';
  const errorTxt = document.createElement('p');
  const errorBtns = document.createElement('div');
  errorBtns.className = 'flex flex-wrap gap-2';
  const errYtLink = document.createElement('a');
  errYtLink.target = '_blank';
  errYtLink.rel = 'noopener noreferrer';
  errYtLink.className =
    'px-3.5 py-1.5 rounded-full bg-white text-[#120b08] text-xs font-extrabold inline-flex items-center gap-1.5';
  errYtLink.appendChild(createIcon('externalLink', 13));
  const eytTxt = document.createElement('span');
  eytTxt.textContent = 'Putar di YouTube';
  errYtLink.appendChild(eytTxt);

  const errSkipBtn = document.createElement('button');
  errSkipBtn.type = 'button';
  errSkipBtn.className =
    'px-3.5 py-1.5 rounded-full bg-white/15 hover:bg-white/25 text-white text-xs font-bold cursor-pointer';
  errSkipBtn.textContent = 'Lewati Lagu';
  errSkipBtn.addEventListener('click', playNext);

  errorBtns.append(errYtLink, errSkipBtn);
  errorBanner.append(errorTxt, errorBtns);

  // Song Title (>) & Artist
  const titleRow = document.createElement('div');
  titleRow.className = 'flex items-start justify-between gap-3 pt-1';
  const metaTxt = document.createElement('div');
  metaTxt.className = 'min-w-0 flex-1';

  const titleBtn = document.createElement('button');
  titleBtn.type = 'button';
  titleBtn.className =
    'group inline-flex items-center gap-1.5 max-w-full text-left cursor-pointer';
  const trackTitleEl = document.createElement('h2');
  trackTitleEl.className =
    'text-xl sm:text-2xl font-extrabold tracking-tight text-white truncate group-hover:underline';
  titleBtn.append(trackTitleEl, createIcon('chevronRight', 20, 'shrink-0 text-white/75'));
  titleBtn.addEventListener('click', () => {
    const t = state.queue[state.currentIndex];
    if (t) openTrackActionSheet(t, { onOpenLyrics: openLyricsView });
  });

  const trackAuthorEl = document.createElement('p');
  trackAuthorEl.className = 'text-sm font-medium text-white/75 truncate mt-0.5';
  metaTxt.append(titleBtn, trackAuthorEl);

  const likeBtn = document.createElement('button');
  likeBtn.type = 'button';
  likeBtn.className =
    'w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 inline-flex items-center justify-center shrink-0 cursor-pointer transition';
  likeBtn.setAttribute('aria-label', 'Sukai lagu');
  likeBtn.addEventListener('click', () => {
    const t = state.queue[state.currentIndex];
    if (!t) return;
    const liked = toggleLikeTrack(t);
    notifyToast(liked ? 'Disimpan ke Lagu Disukai' : 'Dihapus dari Lagu Disukai');
    syncExpandedPlayerDOM();
  });

  titleRow.append(metaTxt, likeBtn);

  // Horizontal Pill Action Row (Simpan, Bagikan, Lirik, Mix, YouTube — NO fake Download)
  const pillRow = document.createElement('div');
  pillRow.className = 'flex items-center gap-2 overflow-x-auto no-scrollbar py-0.5';

  const makeActionPill = (iconName, label, onClick, href = '') => {
    const el = document.createElement(href ? 'a' : 'button');
    if (href) {
      /** @type {HTMLAnchorElement} */ (el).href = href;
      /** @type {HTMLAnchorElement} */ (el).target = '_blank';
      /** @type {HTMLAnchorElement} */ (el).rel = 'noopener noreferrer';
    } else {
      /** @type {HTMLButtonElement} */ (el).type = 'button';
    }
    el.className =
      'inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white/10 hover:bg-white/20 text-xs font-bold text-white whitespace-nowrap shrink-0 cursor-pointer transition';
    el.appendChild(createIcon(iconName, 14));
    const sp = document.createElement('span');
    sp.textContent = label;
    el.appendChild(sp);
    if (typeof onClick === 'function') {
      el.addEventListener('click', onClick);
    }
    return el;
  };

  const savePill = makeActionPill('listPlus', 'Simpan', () => {
    const t = state.queue[state.currentIndex];
    if (t) openAddToPlaylistModal(t);
  });
  const sharePill = makeActionPill('share', 'Bagikan', () => {
    const t = state.queue[state.currentIndex];
    if (t) shareTrack(t);
  });
  const lyricsPill = makeActionPill('lyrics', 'Lirik', () => openLyricsView());
  const mixPill = makeActionPill('radio', 'Mix', () => {
    const t = state.queue[state.currentIndex];
    if (t) startMixForTrack(t, { keepCurrent: true });
  });
  const ytLinkBtn = makeActionPill('externalLink', 'YouTube', null, '#');

  pillRow.append(savePill, sharePill, lyricsPill, mixPill, ytLinkBtn);

  // Seek Bar
  const seekWrap = document.createElement('div');
  seekWrap.className = 'flex flex-col gap-1.5 pt-1';
  const seekInput = document.createElement('input');
  seekInput.type = 'range';
  seekInput.min = '0';
  seekInput.max = '100';
  seekInput.value = '0';
  seekInput.setAttribute('aria-label', 'Posisi pemutaran lagu');
  seekInput.className = 'ytplay-range w-full cursor-pointer';

  const timeRow = document.createElement('div');
  timeRow.className =
    'flex items-center justify-between text-[11px] font-semibold text-white/65 tabular-nums';
  const currTimeEl = document.createElement('span');
  currTimeEl.textContent = '0:00';
  const durTimeEl = document.createElement('span');
  durTimeEl.textContent = '0:00';
  timeRow.append(currTimeEl, durTimeEl);
  seekWrap.append(seekInput, timeRow);

  seekInput.addEventListener('pointerdown', () => {
    if (expandedRefs) expandedRefs.isSeeking = true;
  });
  seekInput.addEventListener('input', () => {
    const val = Number(seekInput.value);
    const max = Math.max(1, Number(seekInput.max) || 1);
    const pct = Math.max(0, Math.min(100, (val / max) * 100));
    seekInput.style.background = `linear-gradient(to right, #ffffff ${pct}%, rgba(255,255,255,0.22) ${pct}%)`;
    currTimeEl.textContent = formatTimeSeconds(val);
  });
  seekInput.addEventListener('change', () => {
    if (expandedRefs) expandedRefs.isSeeking = false;
    seekTo(Number(seekInput.value));
  });

  // Main Transport Controls (Matching Screenshot 2 & 3: big white circle Play/Pause)
  const transportRow = document.createElement('div');
  transportRow.className = 'flex items-center justify-between gap-2 py-1';

  const shuffleBtn = document.createElement('button');
  shuffleBtn.type = 'button';
  shuffleBtn.className =
    'w-10 h-10 rounded-full inline-flex items-center justify-center cursor-pointer transition';
  shuffleBtn.setAttribute('aria-label', 'Acak antrean');
  shuffleBtn.appendChild(createIcon('shuffle', 19));
  shuffleBtn.addEventListener('click', toggleShuffle);

  const prevBtn = document.createElement('button');
  prevBtn.type = 'button';
  prevBtn.className =
    'w-12 h-12 rounded-full text-white hover:bg-white/10 inline-flex items-center justify-center cursor-pointer transition';
  prevBtn.setAttribute('aria-label', 'Lagu sebelumnya');
  prevBtn.appendChild(createIcon('skipBack', 24));
  prevBtn.addEventListener('click', playPrevious);

  const mainPlayBtn = document.createElement('button');
  mainPlayBtn.type = 'button';
  mainPlayBtn.className =
    'w-16 h-16 rounded-full bg-white text-[#120b08] inline-flex items-center justify-center shadow-xl hover:scale-105 active:scale-95 transition cursor-pointer';
  mainPlayBtn.setAttribute('aria-label', 'Putar atau jeda');
  mainPlayBtn.addEventListener('click', togglePlayPause);

  const nextBtn = document.createElement('button');
  nextBtn.type = 'button';
  nextBtn.className =
    'w-12 h-12 rounded-full text-white hover:bg-white/10 inline-flex items-center justify-center cursor-pointer transition';
  nextBtn.setAttribute('aria-label', 'Lagu berikutnya');
  nextBtn.appendChild(createIcon('skipForward', 24));
  nextBtn.addEventListener('click', playNext);

  const repeatBtn = document.createElement('button');
  repeatBtn.type = 'button';
  repeatBtn.className =
    'w-10 h-10 rounded-full relative inline-flex items-center justify-center cursor-pointer transition';
  repeatBtn.setAttribute('aria-label', 'Mode ulangi');
  repeatBtn.addEventListener('click', cycleRepeat);

  transportRow.append(shuffleBtn, prevBtn, mainPlayBtn, nextBtn, repeatBtn);

  // Volume Bar
  const volRow = document.createElement('div');
  volRow.className =
    'flex items-center gap-3 px-3.5 py-2 rounded-2xl bg-white/[0.06] border border-white/10';

  const muteBtn = document.createElement('button');
  muteBtn.type = 'button';
  muteBtn.className =
    'w-8 h-8 rounded-full inline-flex items-center justify-center text-white/85 hover:bg-white/10 cursor-pointer shrink-0';
  muteBtn.setAttribute('aria-label', 'Bisukan atau bunyikan suara');
  muteBtn.addEventListener('click', toggleMute);

  const volInput = document.createElement('input');
  volInput.type = 'range';
  volInput.min = '0';
  volInput.max = '100';
  volInput.value = String(state.volume);
  volInput.setAttribute('aria-label', 'Volume pemutar');
  volInput.className = 'ytplay-range flex-1 cursor-pointer';
  volInput.addEventListener('input', () => setPlayerVolume(Number(volInput.value)));

  const volVal = document.createElement('span');
  volVal.className = 'text-[11px] font-bold text-white/75 w-9 text-right tabular-nums';

  volRow.append(muteBtn, volInput, volVal);

  leftCol.append(
    mediaWrap,
    errorBanner,
    titleRow,
    pillRow,
    seekWrap,
    transportRow,
    volRow
  );

  // Right Column / Lower Sheet on Mobile: Mix & Queue List (Screenshot 2)
  const rightCol = document.createElement('div');
  rightCol.className =
    'lg:col-span-6 rounded-3xl bg-black/25 border border-white/10 p-4 flex flex-col gap-3 lg:max-h-[76vh]';

  const handleBar = document.createElement('div');
  handleBar.className = 'w-10 h-1 rounded-full bg-white/25 mx-auto lg:hidden';

  const qHeader = document.createElement('div');
  qHeader.className = 'flex items-center justify-between gap-2';
  const qTitle = document.createElement('h3');
  qTitle.className = 'text-base font-extrabold text-white truncate';
  const qHeaderActs = document.createElement('div');
  qHeaderActs.className = 'flex items-center gap-1.5 shrink-0';

  const qShuffleBtn = document.createElement('button');
  qShuffleBtn.type = 'button';
  qShuffleBtn.className =
    'w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white inline-flex items-center justify-center cursor-pointer transition';
  qShuffleBtn.title = 'Acak urutan antrean';
  qShuffleBtn.setAttribute('aria-label', 'Acak urutan antrean');
  qShuffleBtn.appendChild(createIcon('shuffle', 14));
  qShuffleBtn.addEventListener('click', shuffleCurrentQueue);

  const qClearBtn = document.createElement('button');
  qClearBtn.type = 'button';
  qClearBtn.className =
    'px-2.5 py-1 rounded-full text-[11px] font-bold text-rose-300 hover:bg-rose-500/15 cursor-pointer transition';
  qClearBtn.textContent = 'Kosongkan';
  qClearBtn.addEventListener('click', () => {
    clearQueue();
    document.removeEventListener('keydown', onKey);
  });

  qHeaderActs.append(qShuffleBtn, qClearBtn);
  qHeader.append(qTitle, qHeaderActs);

  // Mix topic filter chips (Screenshot 2)
  const mixChipsRow = document.createElement('div');
  mixChipsRow.className = 'flex items-center gap-2 overflow-x-auto no-scrollbar py-0.5';
  ['Populer', 'Musik Populer', 'Temukan', 'Musik Kurang Populer'].forEach((chipLabel) => {
    const cBtn = document.createElement('button');
    cBtn.type = 'button';
    cBtn.dataset.mixChip = chipLabel;
    cBtn.className =
      'px-3.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold text-white/90 whitespace-nowrap shrink-0 cursor-pointer transition';
    cBtn.textContent = chipLabel;
    cBtn.addEventListener('click', () => {
      const t = state.queue[state.currentIndex];
      if (t) startMixForTrack(t, { topicLabel: chipLabel, keepCurrent: true });
    });
    mixChipsRow.appendChild(cBtn);
  });

  const mixCaption = document.createElement('p');
  mixCaption.className = 'text-[10px] font-medium text-white/45 -mt-1';
  mixCaption.textContent = 'Topik mix mengambil hasil pencarian kata kunci dari YTPlay API.';

  const qList = document.createElement('div');
  qList.className = 'flex-1 overflow-y-auto flex flex-col gap-1.5 max-h-[380px] lg:max-h-[500px] pr-0.5';

  rightCol.append(handleBar, qHeader, mixChipsRow, mixCaption, qList);
  scrollArea.append(leftCol, rightCol);
  backdropEl.append(topBar, scrollArea);
  overlay.appendChild(backdropEl);
  document.body.appendChild(overlay);

  // Observers for zero-reload video stage alignment
  const onScrollOrResize = () => syncIframeOverlayPosition();
  scrollArea.addEventListener('scroll', onScrollOrResize, { passive: true });
  window.addEventListener('resize', onScrollOrResize);
  let resizeObs = null;
  if (typeof ResizeObserver !== 'undefined') {
    resizeObs = new ResizeObserver(onScrollOrResize);
    resizeObs.observe(videoStage);
    resizeObs.observe(backdropEl);
  }

  expandedRefs = {
    overlay,
    backdropEl,
    scrollArea,
    audioModeBtn,
    videoModeBtn,
    artStage,
    videoStage,
    ytLinkBtn,
    artImg,
    errorBanner,
    errorTxt,
    errYtLink,
    trackTitleEl,
    trackAuthorEl,
    likeBtn,
    seekInput,
    currTimeEl,
    durTimeEl,
    shuffleBtn,
    mainPlayBtn,
    repeatBtn,
    muteBtn,
    volInput,
    volVal,
    qTitle,
    mixChipsRow,
    qList,
    isSeeking: false,
    cleanupObservers: () => {
      scrollArea.removeEventListener('scroll', onScrollOrResize);
      window.removeEventListener('resize', onScrollOrResize);
      if (resizeObs) resizeObs.disconnect();
    },
  };

  syncExpandedPlayerDOM();
}

function syncExpandedPlayerDOM() {
  if (!state.expandedOpen || !expandedRefs) return;
  const track = state.queue[state.currentIndex];
  if (!track) return;

  const r = expandedRefs;
  const isVideo = state.viewMode === 'video';

  r.audioModeBtn.className = !isVideo
    ? 'px-3.5 py-1.5 rounded-full inline-flex items-center gap-1.5 text-xs font-extrabold bg-white/20 text-white cursor-pointer transition'
    : 'px-3.5 py-1.5 rounded-full inline-flex items-center gap-1.5 text-xs font-bold text-white/65 hover:text-white cursor-pointer transition';

  r.videoModeBtn.className = isVideo
    ? 'px-3.5 py-1.5 rounded-full inline-flex items-center gap-1.5 text-xs font-extrabold bg-white/20 text-white cursor-pointer transition'
    : 'px-3.5 py-1.5 rounded-full inline-flex items-center gap-1.5 text-xs font-bold text-white/65 hover:text-white cursor-pointer transition';

  r.artStage.classList.toggle('hidden', isVideo);
  r.videoStage.classList.toggle('hidden', !isVideo);

  r.ytLinkBtn.href = track.url;
  r.errYtLink.href = track.url;
  if (r.artImg.src !== track.thumbnail) {
    r.artImg.style.visibility = '';
    r.artImg.src = track.thumbnail;
  }
  r.trackTitleEl.textContent = track.title;
  r.trackAuthorEl.textContent = track.authorName;

  if (state.errorMessage) {
    r.errorBanner.classList.remove('hidden');
    r.errorTxt.textContent = state.errorMessage;
  } else {
    r.errorBanner.classList.add('hidden');
  }

  const liked = isTrackLiked(track.videoId);
  r.likeBtn.innerHTML = '';
  const hIcon = createIcon('heart', 19, liked ? 'text-rose-400' : 'text-white/85');
  if (liked) hIcon.setAttribute('fill', 'currentColor');
  r.likeBtn.appendChild(hIcon);

  r.mainPlayBtn.innerHTML = '';
  if (state.isBuffering) {
    r.mainPlayBtn.appendChild(createIcon('loader', 24, 'trove-spin'));
  } else {
    r.mainPlayBtn.appendChild(createIcon(state.isPlaying ? 'pause' : 'play', 24));
  }

  r.shuffleBtn.className = state.shuffle
    ? 'w-10 h-10 rounded-full bg-white/20 text-white inline-flex items-center justify-center cursor-pointer transition'
    : 'w-10 h-10 rounded-full text-white/60 hover:text-white inline-flex items-center justify-center cursor-pointer transition';

  r.repeatBtn.innerHTML = '';
  r.repeatBtn.appendChild(createIcon('repeat', 19));
  if (state.repeat === 'one') {
    const oneBadge = document.createElement('span');
    oneBadge.className =
      'absolute -top-0.5 -right-0.5 w-4 h-4 rounded-full bg-white text-[#120b08] text-[9px] font-extrabold inline-flex items-center justify-center';
    oneBadge.textContent = '1';
    r.repeatBtn.appendChild(oneBadge);
  }
  r.repeatBtn.className =
    state.repeat !== 'off'
      ? 'w-10 h-10 rounded-full bg-white/20 text-white relative inline-flex items-center justify-center cursor-pointer transition'
      : 'w-10 h-10 rounded-full text-white/60 hover:text-white relative inline-flex items-center justify-center cursor-pointer transition';

  r.muteBtn.innerHTML = '';
  r.muteBtn.appendChild(
    createIcon(state.muted || state.volume === 0 ? 'volumeX' : 'volume2', 17)
  );
  const effectiveVol = state.muted ? 0 : state.volume;
  r.volInput.value = String(effectiveVol);
  r.volInput.style.background = `linear-gradient(to right, #ffffff ${effectiveVol}%, rgba(255,255,255,0.22) ${effectiveVol}%)`;
  r.volVal.textContent = `${effectiveVol}%`;

  // Mix chip active styling
  r.mixChipsRow.querySelectorAll('button[data-mix-chip]').forEach((btn) => {
    const isAct = btn.getAttribute('data-mix-chip') === state.activeMixChip;
    btn.className = isAct
      ? 'px-3.5 py-1.5 rounded-xl bg-white text-[#120b08] text-xs font-extrabold whitespace-nowrap shrink-0 cursor-pointer transition'
      : 'px-3.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold text-white/90 whitespace-nowrap shrink-0 cursor-pointer transition';
  });

  // Queue Header & List
  const shortTitle = track.title.length > 26 ? `${track.title.slice(0, 26)}...` : track.title;
  r.qTitle.textContent = state.mixLoading
    ? 'Memuat Mix...'
    : `Mix ${shortTitle} (${state.queue.length})`;

  r.qList.innerHTML = '';
  state.queue.forEach((item, idx) => {
    const active = idx === state.currentIndex;
    const row = document.createElement('div');
    row.className = `p-2 rounded-2xl flex items-center gap-2.5 transition ${
      active ? 'bg-white/[0.14]' : 'hover:bg-white/[0.07]'
    }`;

    const clickArea = document.createElement('button');
    clickArea.type = 'button';
    clickArea.className = 'flex items-center gap-2.5 min-w-0 flex-1 text-left cursor-pointer';
    clickArea.addEventListener('click', () => playQueueAt(idx));

    const thumbBox = document.createElement('div');
    thumbBox.className = 'relative w-11 h-11 rounded-xl overflow-hidden bg-black/40 shrink-0';
    const qImg = document.createElement('img');
    qImg.src = item.thumbnail;
    qImg.alt = item.title;
    qImg.referrerPolicy = 'no-referrer';
    qImg.className = 'w-full h-full object-cover';
    qImg.addEventListener('error', () => {
      qImg.style.visibility = 'hidden';
    });
    thumbBox.appendChild(qImg);

    if (active) {
      const actOverlay = document.createElement('span');
      actOverlay.className =
        'absolute inset-0 bg-black/50 flex items-center justify-center text-white';
      actOverlay.appendChild(createIcon(state.isPlaying ? 'equal' : 'play', 16));
      thumbBox.appendChild(actOverlay);
    }

    const qMeta = document.createElement('div');
    qMeta.className = 'min-w-0 flex-1';
    const qt = document.createElement('p');
    qt.className = 'text-xs font-bold text-white truncate';
    qt.textContent = item.title;
    const qa = document.createElement('p');
    qa.className = 'text-[11px] font-medium text-[#b6aaa3] truncate tabular-nums';
    qa.textContent = active
      ? `${item.authorName} · Sedang diputar`
      : `${item.authorName}${item.durationTimestamp ? ` · ${item.durationTimestamp}` : ''}`;
    qMeta.append(qt, qa);
    clickArea.append(thumbBox, qMeta);

    const rowActs = document.createElement('div');
    rowActs.className = 'flex items-center gap-0.5 shrink-0';

    if (idx > 0) {
      const upBtn = document.createElement('button');
      upBtn.type = 'button';
      upBtn.className =
        'w-7 h-7 rounded-full inline-flex items-center justify-center text-white/60 hover:text-white hover:bg-white/10 cursor-pointer';
      upBtn.setAttribute('aria-label', 'Geser naik');
      upBtn.appendChild(createIcon('chevronUp', 14));
      upBtn.addEventListener('click', () => moveQueueItem(idx, idx - 1));
      rowActs.appendChild(upBtn);
    }

    if (idx < state.queue.length - 1) {
      const dnBtn = document.createElement('button');
      dnBtn.type = 'button';
      dnBtn.className =
        'w-7 h-7 rounded-full inline-flex items-center justify-center text-white/60 hover:text-white hover:bg-white/10 cursor-pointer';
      dnBtn.setAttribute('aria-label', 'Geser turun');
      dnBtn.appendChild(createIcon('chevronDown', 14));
      dnBtn.addEventListener('click', () => moveQueueItem(idx, idx + 1));
      rowActs.appendChild(dnBtn);
    }

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className =
      'w-7 h-7 rounded-full inline-flex items-center justify-center text-white/50 hover:text-rose-400 hover:bg-rose-500/15 cursor-pointer';
    delBtn.setAttribute('aria-label', 'Hapus dari antrean');
    delBtn.appendChild(createIcon('x', 14));
    delBtn.addEventListener('click', () => removeFromQueue(idx));
    rowActs.appendChild(delBtn);

    row.append(clickArea, rowActs);
    r.qList.appendChild(row);
  });

  syncProgressBarsOnly();
  syncIframeOverlayPosition();
}

subscribeYtStore(() => {
  if (state.expandedOpen) syncExpandedPlayerDOM();
});

export function initPersistentYtMiniPlayer(showToast) {
  registerPlayerToast(showToast);
  const track =
    state.currentIndex >= 0 && state.currentIndex < state.queue.length
      ? state.queue[state.currentIndex]
      : null;
  if (track) refreshTrackPalette(track);
  syncMiniPlayerDOM();
}
