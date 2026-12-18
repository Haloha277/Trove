import { normalizeTrack } from './search.js';

const KEYS = {
  recentlyPlayed: 'trove_ytplay_recently_played_v1',
  liked: 'trove_ytplay_liked_v1',
  playlists: 'trove_ytplay_playlists_v1',
  searchHistory: 'trove_ytplay_search_history_v1',
  queueState: 'trove_ytplay_queue_state_v1',
  pinnedShortcuts: 'trove_ytplay_pinned_v1',
  settings: 'trove_ytplay_settings_v1',
};

const IDB_NAME = 'trove_ytplay_db';
const IDB_STORE = 'collections';
const IDB_VERSION = 1;

export const DEFAULT_YT_SETTINGS = {
  autoplayNext: true,
  defaultShuffle: false,
  defaultRepeat: /** @type {'off' | 'all' | 'one'} */ ('off'),
  lyricsAutoScroll: true,
  lyricsFontSize: /** @type {'sm' | 'md' | 'lg'} */ ('md'),
  preferredViewMode: /** @type {'audio' | 'video'} */ ('audio'),
  lyricAnimStyle: /** @type {'word' | 'line'} */ ('word'),
  kineticLyrics: true,
  weyvMode: false,
};

const listeners = new Set();
const warningListeners = new Set();
const memoryStore = new Map();

let idbPromise = null;
let lastStorageWarning = '';

function notifyStore() {
  listeners.forEach((fn) => {
    try {
      fn();
    } catch {
      // abaikan listener error
    }
  });
}

function emitStorageWarning(message) {
  if (!message || message === lastStorageWarning) return;
  lastStorageWarning = message;
  warningListeners.forEach((fn) => {
    try {
      fn(message);
    } catch {
      // abaikan listener error
    }
  });
}

export function subscribeYtStore(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function subscribeStorageWarning(fn) {
  warningListeners.add(fn);
  return () => warningListeners.delete(fn);
}

function openIdb() {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  if (idbPromise) return idbPromise;

  idbPromise = new Promise((resolve) => {
    try {
      const req = indexedDB.open(IDB_NAME, IDB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
  return idbPromise;
}

async function idbWrite(key, value) {
  const db = await openIdb();
  if (!db) return false;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(value, key);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}

async function idbReadAll() {
  const db = await openIdb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const store = tx.objectStore(IDB_STORE);
      const out = {};
      const req = store.openCursor();
      req.onsuccess = () => {
        const cursor = req.result;
        if (cursor) {
          out[String(cursor.key)] = cursor.value;
          cursor.continue();
        } else {
          resolve(out);
        }
      };
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

function readJson(key, fallback) {
  if (memoryStore.has(key)) {
    return memoryStore.get(key);
  }
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    const val = parsed ?? fallback;
    memoryStore.set(key, val);
    return val;
  } catch {
    return fallback;
  }
}

function writeJson(key, value) {
  memoryStore.set(key, value);
  let lsOk = true;
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    lsOk = false;
  }

  idbWrite(key, value).then((idbOk) => {
    if (!lsOk && !idbOk) {
      emitStorageWarning(
        'Penyimpanan browser penuh atau diblokir. Perubahan hanya tersimpan sementara di sesi ini.'
      );
    }
  });

  notifyStore();
}

// Sinkronisasi awal IndexedDB -> localStorage/memory (berguna bila localStorage dibersihkan/terbatas)
async function hydrateFromIndexedDb() {
  const data = await idbReadAll();
  if (!data) return;
  let hydratedAny = false;
  for (const key of Object.values(KEYS)) {
    if (data[key] !== undefined) {
      let hasLocal = false;
      try {
        hasLocal = localStorage.getItem(key) !== null;
      } catch {
        hasLocal = false;
      }
      if (!hasLocal && !memoryStore.has(key)) {
        memoryStore.set(key, data[key]);
        try {
          localStorage.setItem(key, JSON.stringify(data[key]));
        } catch {
          // abaikan
        }
        hydratedAny = true;
      }
    }
  }
  if (hydratedAny) {
    notifyStore();
  }
}

if (typeof window !== 'undefined') {
  hydrateFromIndexedDb();
}

function sanitizeTrackList(raw, { preservePlayedAt = false } = {}) {
  if (!Array.isArray(raw)) return [];
  const seen = new Set();
  const out = [];
  for (let i = 0; i < raw.length; i++) {
    const item = raw[i];
    const t = normalizeTrack(item, i);
    if (!t.videoId || seen.has(t.videoId)) continue;
    seen.add(t.videoId);
    if (preservePlayedAt && item && typeof item === 'object' && Number(item.playedAt) > 0) {
      out.push({ ...t, playedAt: Number(item.playedAt) });
    } else {
      out.push(t);
    }
  }
  return out;
}

// ---------------------------------------------------------------------------
// Recently Played (with timestamp)
// ---------------------------------------------------------------------------

export function getRecentlyPlayed() {
  return sanitizeTrackList(readJson(KEYS.recentlyPlayed, []), { preservePlayedAt: true });
}

export function recordRecentlyPlayed(track) {
  const norm = normalizeTrack(track);
  if (!norm.videoId) return;
  const entry = { ...norm, playedAt: Date.now() };
  const list = getRecentlyPlayed().filter((t) => t.videoId !== norm.videoId);
  writeJson(KEYS.recentlyPlayed, [entry, ...list].slice(0, 30));
}

export function clearRecentlyPlayed() {
  writeJson(KEYS.recentlyPlayed, []);
}

// ---------------------------------------------------------------------------
// Search History
// ---------------------------------------------------------------------------

export function getSearchHistory() {
  const arr = readJson(KEYS.searchHistory, []);
  if (!Array.isArray(arr)) return [];
  return arr.filter((q) => typeof q === 'string' && q.trim()).slice(0, 10);
}

export function recordSearchHistory(query) {
  const clean = (query || '').trim();
  if (!clean) return;
  const existing = getSearchHistory().filter(
    (q) => q.toLowerCase() !== clean.toLowerCase()
  );
  writeJson(KEYS.searchHistory, [clean, ...existing].slice(0, 10));
}

export function removeSearchHistoryItem(query) {
  const clean = (query || '').trim().toLowerCase();
  if (!clean) return;
  const next = getSearchHistory().filter((q) => q.toLowerCase() !== clean);
  writeJson(KEYS.searchHistory, next);
}

export function clearSearchHistory() {
  writeJson(KEYS.searchHistory, []);
}

// ---------------------------------------------------------------------------
// Pinned Quick Shortcuts ("Pintasan cepat")
// ---------------------------------------------------------------------------

export function getPinnedShortcuts() {
  return sanitizeTrackList(readJson(KEYS.pinnedShortcuts, []));
}

export function isTrackPinned(videoId) {
  if (!videoId) return false;
  return getPinnedShortcuts().some((t) => t.videoId === videoId);
}

export function togglePinShortcut(track) {
  const norm = normalizeTrack(track);
  if (!norm.videoId) return false;
  const curr = getPinnedShortcuts();
  const exists = curr.some((t) => t.videoId === norm.videoId);
  const next = exists
    ? curr.filter((t) => t.videoId !== norm.videoId)
    : [norm, ...curr].slice(0, 18);
  writeJson(KEYS.pinnedShortcuts, next);
  return !exists;
}

// ---------------------------------------------------------------------------
// Liked Songs
// ---------------------------------------------------------------------------

export function getLikedSongs() {
  return sanitizeTrackList(readJson(KEYS.liked, []));
}

export function isTrackLiked(videoId) {
  if (!videoId) return false;
  return getLikedSongs().some((t) => t.videoId === videoId);
}

export function toggleLikeTrack(track) {
  const norm = normalizeTrack(track);
  if (!norm.videoId) return false;
  const curr = getLikedSongs();
  const exists = curr.some((t) => t.videoId === norm.videoId);
  const next = exists
    ? curr.filter((t) => t.videoId !== norm.videoId)
    : [norm, ...curr];
  writeJson(KEYS.liked, next);
  return !exists;
}

// ---------------------------------------------------------------------------
// Playlists CRUD + Reorder
// ---------------------------------------------------------------------------

function sanitizePlaylist(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const id = typeof raw.id === 'string' && raw.id.trim() ? raw.id.trim() : '';
  const name = typeof raw.name === 'string' && raw.name.trim() ? raw.name.trim() : '';
  if (!id || !name) return null;
  return {
    id,
    name,
    createdAt: Number(raw.createdAt) || Date.now(),
    tracks: sanitizeTrackList(raw.tracks),
  };
}

export function getPlaylists() {
  const arr = readJson(KEYS.playlists, []);
  if (!Array.isArray(arr)) return [];
  return arr.map(sanitizePlaylist).filter(Boolean);
}

export function getPlaylistById(id) {
  return getPlaylists().find((p) => p.id === id) || null;
}

export function createPlaylist(name) {
  const clean = (name || '').trim();
  if (!clean) return null;
  const list = getPlaylists();
  const newPl = {
    id: `pl-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name: clean.slice(0, 60),
    createdAt: Date.now(),
    tracks: [],
  };
  writeJson(KEYS.playlists, [newPl, ...list]);
  return newPl;
}

export function renamePlaylist(playlistId, newName) {
  const clean = (newName || '').trim();
  if (!clean) return false;
  const list = getPlaylists();
  let changed = false;
  const next = list.map((p) => {
    if (p.id === playlistId) {
      changed = true;
      return { ...p, name: clean.slice(0, 60) };
    }
    return p;
  });
  if (changed) writeJson(KEYS.playlists, next);
  return changed;
}

export function deletePlaylist(playlistId) {
  const list = getPlaylists();
  const next = list.filter((p) => p.id !== playlistId);
  writeJson(KEYS.playlists, next);
}

export function addTrackToPlaylist(playlistId, track) {
  const norm = normalizeTrack(track);
  if (!norm.videoId) return { ok: false, reason: 'invalid' };
  const list = getPlaylists();
  let added = false;
  let duplicate = false;
  const next = list.map((p) => {
    if (p.id !== playlistId) return p;
    if (p.tracks.some((t) => t.videoId === norm.videoId)) {
      duplicate = true;
      return p;
    }
    added = true;
    return { ...p, tracks: [...p.tracks, norm] };
  });
  if (added) writeJson(KEYS.playlists, next);
  return { ok: added, duplicate };
}

export function removeTrackFromPlaylist(playlistId, videoId) {
  const list = getPlaylists();
  const next = list.map((p) => {
    if (p.id !== playlistId) return p;
    return { ...p, tracks: p.tracks.filter((t) => t.videoId !== videoId) };
  });
  writeJson(KEYS.playlists, next);
}

export function reorderPlaylistTracks(playlistId, fromIndex, toIndex) {
  const list = getPlaylists();
  let changed = false;
  const next = list.map((p) => {
    if (p.id !== playlistId) return p;
    if (
      fromIndex < 0 ||
      toIndex < 0 ||
      fromIndex >= p.tracks.length ||
      toIndex >= p.tracks.length ||
      fromIndex === toIndex
    ) {
      return p;
    }
    const updated = [...p.tracks];
    const [moved] = updated.splice(fromIndex, 1);
    updated.splice(toIndex, 0, moved);
    changed = true;
    return { ...p, tracks: updated };
  });
  if (changed) writeJson(KEYS.playlists, next);
  return changed;
}

// ---------------------------------------------------------------------------
// YTPlay Settings
// ---------------------------------------------------------------------------

export function getYtSettings() {
  const raw = readJson(KEYS.settings, null);
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_YT_SETTINGS };
  }
  return {
    autoplayNext:
      typeof raw.autoplayNext === 'boolean' ? raw.autoplayNext : DEFAULT_YT_SETTINGS.autoplayNext,
    defaultShuffle:
      typeof raw.defaultShuffle === 'boolean'
        ? raw.defaultShuffle
        : DEFAULT_YT_SETTINGS.defaultShuffle,
    defaultRepeat: ['off', 'all', 'one'].includes(raw.defaultRepeat)
      ? raw.defaultRepeat
      : DEFAULT_YT_SETTINGS.defaultRepeat,
    lyricsAutoScroll:
      typeof raw.lyricsAutoScroll === 'boolean'
        ? raw.lyricsAutoScroll
        : DEFAULT_YT_SETTINGS.lyricsAutoScroll,
    lyricsFontSize: ['sm', 'md', 'lg'].includes(raw.lyricsFontSize)
      ? raw.lyricsFontSize
      : DEFAULT_YT_SETTINGS.lyricsFontSize,
    preferredViewMode: ['audio', 'video'].includes(raw.preferredViewMode)
      ? raw.preferredViewMode
      : DEFAULT_YT_SETTINGS.preferredViewMode,
    lyricAnimStyle: raw.lyricAnimStyle === 'line' ? 'line' : DEFAULT_YT_SETTINGS.lyricAnimStyle,
    kineticLyrics:
      typeof raw.kineticLyrics === 'boolean'
        ? raw.kineticLyrics
        : DEFAULT_YT_SETTINGS.kineticLyrics,
    weyvMode: typeof raw.weyvMode === 'boolean' ? raw.weyvMode : DEFAULT_YT_SETTINGS.weyvMode,
  };
}

export function updateYtSettings(patch) {
  const current = getYtSettings();
  const merged = {
    ...current,
    ...(patch && typeof patch === 'object' ? patch : {}),
  };
  const sanitized = {
    autoplayNext: Boolean(merged.autoplayNext),
    defaultShuffle: Boolean(merged.defaultShuffle),
    defaultRepeat: ['off', 'all', 'one'].includes(merged.defaultRepeat)
      ? merged.defaultRepeat
      : 'off',
    lyricsAutoScroll: Boolean(merged.lyricsAutoScroll),
    lyricsFontSize: ['sm', 'md', 'lg'].includes(merged.lyricsFontSize)
      ? merged.lyricsFontSize
      : 'md',
    preferredViewMode: ['audio', 'video'].includes(merged.preferredViewMode)
      ? merged.preferredViewMode
      : 'audio',
    lyricAnimStyle: merged.lyricAnimStyle === 'line' ? 'line' : 'word',
    kineticLyrics: Boolean(merged.kineticLyrics),
    weyvMode: Boolean(merged.weyvMode),
  };
  writeJson(KEYS.settings, sanitized);
  return sanitized;
}

export function clearAllLibraryData() {
  writeJson(KEYS.liked, []);
  writeJson(KEYS.playlists, []);
  writeJson(KEYS.recentlyPlayed, []);
  writeJson(KEYS.searchHistory, []);
  writeJson(KEYS.pinnedShortcuts, []);
}

// ---------------------------------------------------------------------------
// Queue Persistence (optional restore across refresh)
// ---------------------------------------------------------------------------

export function savePersistedQueueState({ queue, currentIndex, shuffle, repeat, volume }) {
  writeJson(KEYS.queueState, {
    queue: sanitizeTrackList(queue).slice(0, 100),
    currentIndex: Number.isInteger(currentIndex) ? currentIndex : -1,
    shuffle: Boolean(shuffle),
    repeat: ['off', 'all', 'one'].includes(repeat) ? repeat : 'off',
    volume: Number.isFinite(volume) ? Math.max(0, Math.min(100, volume)) : 80,
  });
}

export function loadPersistedQueueState() {
  const raw = readJson(KEYS.queueState, null);
  const settings = getYtSettings();
  if (!raw || typeof raw !== 'object') {
    return {
      queue: [],
      currentIndex: -1,
      shuffle: settings.defaultShuffle,
      repeat: settings.defaultRepeat,
      volume: 80,
    };
  }
  const queue = sanitizeTrackList(raw.queue);
  const idx = Number(raw.currentIndex);
  const currentIndex = idx >= 0 && idx < queue.length ? idx : queue.length > 0 ? 0 : -1;
  return {
    queue,
    currentIndex,
    shuffle: typeof raw.shuffle === 'boolean' ? raw.shuffle : settings.defaultShuffle,
    repeat: ['off', 'all', 'one'].includes(raw.repeat) ? raw.repeat : settings.defaultRepeat,
    volume: Number.isFinite(Number(raw.volume))
      ? Math.max(0, Math.min(100, Number(raw.volume)))
      : 80,
  };
}
