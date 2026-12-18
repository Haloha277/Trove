/**
 * Scoped localStorage store for Music Search & Player (Likes, Playlists, Followed Artists, History, Stats).
 * Completely isolated from YTPlay.
 */

const STORAGE_KEY = 'trove_music_player_library_v1';

const DEFAULT_PREFS = {
  coverMode: 'hd', // 'hd' | 'vinyl'
  eqEnabled: true,
  eqPreset: 'flat', // 'flat' | 'bass' | 'pop' | 'vocal' | 'rock' | 'custom'
  eqBands: [0, 0, 0, 0, 0],
  desktopPanelOpen: true,
  desktopPanelTab: 'now', // 'now' | 'lyrics' | 'queue' | 'eq'
  lyricAnimStyle: 'word', // 'word' | 'line'
  kineticLyrics: true,
  weyvMode: false,
};

const DEFAULT_DATA = {
  likedSongs: [],
  playlists: [],
  followedArtists: [],
  recentPlayed: [],
  stats: {
    totalPlays: 0,
    lastPlayedAt: 0,
  },
  preferences: { ...DEFAULT_PREFS },
};

function normalizePreferences(raw) {
  const bands =
    Array.isArray(raw?.eqBands) && raw.eqBands.length === 5
      ? raw.eqBands.map((v) => {
          const n = Number(v);
          return Number.isFinite(n) ? Math.max(-12, Math.min(12, n)) : 0;
        })
      : [...DEFAULT_PREFS.eqBands];
  const validPresets = new Set(['flat', 'bass', 'pop', 'vocal', 'rock', 'custom']);
  const validTabs = new Set(['now', 'lyrics', 'queue', 'eq']);
  return {
    coverMode: raw?.coverMode === 'vinyl' ? 'vinyl' : 'hd',
    eqEnabled: typeof raw?.eqEnabled === 'boolean' ? raw.eqEnabled : true,
    eqPreset: validPresets.has(raw?.eqPreset) ? raw.eqPreset : 'flat',
    eqBands: bands,
    desktopPanelOpen: typeof raw?.desktopPanelOpen === 'boolean' ? raw.desktopPanelOpen : true,
    desktopPanelTab: validTabs.has(raw?.desktopPanelTab) ? raw.desktopPanelTab : 'now',
    lyricAnimStyle: raw?.lyricAnimStyle === 'line' ? 'line' : 'word',
    kineticLyrics: typeof raw?.kineticLyrics === 'boolean' ? raw.kineticLyrics : true,
    weyvMode: typeof raw?.weyvMode === 'boolean' ? raw.weyvMode : false,
  };
}

function readStore() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return structuredClone(DEFAULT_DATA);
    const parsed = JSON.parse(raw);
    return {
      likedSongs: Array.isArray(parsed?.likedSongs) ? parsed.likedSongs : [],
      playlists: Array.isArray(parsed?.playlists) ? parsed.playlists : [],
      followedArtists: Array.isArray(parsed?.followedArtists) ? parsed.followedArtists : [],
      recentPlayed: Array.isArray(parsed?.recentPlayed) ? parsed.recentPlayed : [],
      stats: {
        totalPlays: Number(parsed?.stats?.totalPlays || 0),
        lastPlayedAt: Number(parsed?.stats?.lastPlayedAt || 0),
      },
      preferences: normalizePreferences(parsed?.preferences),
    };
  } catch {
    return structuredClone(DEFAULT_DATA);
  }
}

function writeStore(data) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // ignore quota errors
  }
}

export function getPlayerPreferences() {
  return readStore().preferences;
}

export function updatePlayerPreferences(patch) {
  const store = readStore();
  store.preferences = normalizePreferences({
    ...store.preferences,
    ...(patch || {}),
  });
  writeStore(store);
  return store.preferences;
}

export function getLibrarySnapshot() {
  return readStore();
}

export function isSongLiked(songId) {
  if (!songId) return false;
  return readStore().likedSongs.some((s) => s.id === songId);
}

export function toggleLikeSong(song) {
  if (!song?.id) return false;
  const store = readStore();
  const idx = store.likedSongs.findIndex((s) => s.id === song.id);
  let liked = false;
  if (idx >= 0) {
    store.likedSongs.splice(idx, 1);
    liked = false;
  } else {
    store.likedSongs.unshift({
      id: song.id,
      title: song.title || 'Tanpa Judul',
      artist: song.artist || 'Artis Tidak Diketahui',
      album: song.album || '',
      duration: Number(song.duration || 0),
      thumbnail: song.thumbnail || '',
      download_url: song.download_url || null,
      language: song.language || '',
      year: song.year || '',
      likedAt: Date.now(),
    });
    liked = true;
  }
  writeStore(store);
  return liked;
}

export function isArtistFollowed(artistName) {
  const clean = String(artistName || '').trim().toLowerCase();
  if (!clean) return false;
  return readStore().followedArtists.some((a) => a.name.toLowerCase() === clean);
}

export function toggleFollowArtist(artistInfo) {
  const name = String(artistInfo?.name || '').trim();
  if (!name) return false;
  const store = readStore();
  const idx = store.followedArtists.findIndex((a) => a.name.toLowerCase() === name.toLowerCase());
  let followed = false;
  if (idx >= 0) {
    store.followedArtists.splice(idx, 1);
    followed = false;
  } else {
    store.followedArtists.unshift({
      name,
      image: artistInfo?.image || '',
      genre: artistInfo?.genre || '',
      followedAt: Date.now(),
    });
    followed = true;
  }
  writeStore(store);
  return followed;
}

export function recordRecentPlay(song) {
  if (!song?.id) return;
  const store = readStore();
  store.recentPlayed = store.recentPlayed.filter((s) => s.id !== song.id);
  store.recentPlayed.unshift({
    id: song.id,
    title: song.title || 'Tanpa Judul',
    artist: song.artist || 'Artis Tidak Diketahui',
    album: song.album || '',
    duration: Number(song.duration || 0),
    thumbnail: song.thumbnail || '',
    download_url: song.download_url || null,
    language: song.language || '',
    year: song.year || '',
    playedAt: Date.now(),
  });
  store.recentPlayed = store.recentPlayed.slice(0, 24);
  store.stats.totalPlays = (store.stats.totalPlays || 0) + 1;
  store.stats.lastPlayedAt = Date.now();
  writeStore(store);
}

export function removeRecentPlay(songId) {
  const store = readStore();
  store.recentPlayed = store.recentPlayed.filter((s) => s.id !== songId);
  writeStore(store);
}

export function clearRecentPlays() {
  const store = readStore();
  store.recentPlayed = [];
  writeStore(store);
}

export function createUserPlaylist(name, description = '') {
  const cleanName = String(name || '').trim();
  if (!cleanName) return null;
  const store = readStore();
  const playlist = {
    id: `pl_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    name: cleanName.slice(0, 60),
    description: String(description || '').trim().slice(0, 140),
    songs: [],
    createdAt: Date.now(),
  };
  store.playlists.unshift(playlist);
  writeStore(store);
  return playlist;
}

export function deleteUserPlaylist(playlistId) {
  const store = readStore();
  store.playlists = store.playlists.filter((p) => p.id !== playlistId);
  writeStore(store);
}

export function addSongToPlaylist(playlistId, song) {
  if (!playlistId || !song?.id) return false;
  const store = readStore();
  const pl = store.playlists.find((p) => p.id === playlistId);
  if (!pl) return false;
  if (!Array.isArray(pl.songs)) pl.songs = [];
  if (pl.songs.some((s) => s.id === song.id)) return false;
  pl.songs.push({
    id: song.id,
    title: song.title || 'Tanpa Judul',
    artist: song.artist || 'Artis Tidak Diketahui',
    album: song.album || '',
    duration: Number(song.duration || 0),
    thumbnail: song.thumbnail || '',
    download_url: song.download_url || null,
    language: song.language || '',
    year: song.year || '',
  });
  writeStore(store);
  return true;
}

export function removeSongFromPlaylist(playlistId, songId) {
  const store = readStore();
  const pl = store.playlists.find((p) => p.id === playlistId);
  if (!pl || !Array.isArray(pl.songs)) return;
  pl.songs = pl.songs.filter((s) => s.id !== songId);
  writeStore(store);
}
