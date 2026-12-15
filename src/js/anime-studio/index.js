import { createIcon } from '../icons.js';
import { createDropdown } from '../dropdown.js';
import {
  ANIME_SEASONS,
  ANIME_FORMATS,
  ANIME_STATUSES,
  ANIME_SORTS,
  animeSessionState,
  fetchAnimeHealth,
  fetchSourcesStatus,
  fetchDiscoverTrending,
  searchDiscoverAnime,
  fetchKitsuDetail,
  fetchYoutubeLatest,
  searchYoutubeVideos,
  fetchAnimeGenres,
  browseAnime,
  fetchAnimeAiring,
  fetchAnimeDetail,
  fetchAnimeSupplement,
  extractOfficialYouTubeEmbeds,
  loadYouTubeIframeApi,
  resolveAnimeRecordRoute,
  pickAnimePoster,
  pickAnimeBanner,
  pickAnimeSynopsis,
  pickAnimeScoreOutOfTen,
  pickAnimeEpisodeCount,
  pickAnimeDuration,
  formatProviderLabel,
  getAnimeCoverProxyFallback,
  isAnimeSubscribed,
  toggleAnimeSubscription,
  getAnimeSubscriptionList,
  getAnimeEpisodeProgress,
  setAnimeEpisodeProgress,
  safeExternalUrl,
  sanitizeAnimeDescriptionToParagraphs,
  pickAnimeTitle,
  formatAnimeFormat,
  formatAnimeStatus,
  formatRelationType,
  formatAnimeSeason,
  getCurrentAnimeSeason,
  formatFuzzyDate,
  formatLocalAiringTime,
  formatCountdown,
} from './api.js';

const SEASON_LABELS = {
  WINTER: 'Winter',
  SPRING: 'Spring',
  SUMMER: 'Summer',
  FALL: 'Fall',
};

const FORMAT_LABELS = {
  TV: 'TV Series',
  TV_SHORT: 'TV Short',
  MOVIE: 'Movie',
  SPECIAL: 'Special',
  OVA: 'OVA',
  ONA: 'ONA',
  MUSIC: 'Music',
};

const STATUS_LABELS = {
  FINISHED: 'Selesai',
  CURRENT: 'Sedang Tayang',
  RELEASING: 'Sedang Tayang',
  NOT_YET_RELEASED: 'Belum Tayang',
  UPCOMING: 'Segera Tayang',
  TBA: 'Segera',
  CANCELLED: 'Dibatalkan',
  HIATUS: 'Hiatus',
};

const SORT_LABELS = {
  TRENDING_DESC: 'Sedang Trending',
  POPULARITY_DESC: 'Paling Populer',
  SCORE_DESC: 'Skor Tertinggi',
  START_DATE_DESC: 'Rilis Terbaru',
  FAVOURITES_DESC: 'Terfavorit',
};

function formatIsoDateShort(isoStr) {
  if (!isoStr || typeof isoStr !== 'string') return '';
  const ms = Date.parse(isoStr);
  if (!Number.isFinite(ms)) return '';
  try {
    return new Intl.DateTimeFormat('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    }).format(new Date(ms));
  } catch {
    return isoStr.slice(0, 10);
  }
}

function createAnimeCover(itemOrUrl, altText, aspectClass = 'aspect-[3/4]') {
  const frame = document.createElement('div');
  frame.className = `trove-media-cover ${aspectClass} w-full rounded-xl border-2 border-[var(--border-ink)] flex items-center justify-center shrink-0 overflow-hidden bg-[var(--bg-surface-muted)]`;

  const renderFallback = () => {
    frame.innerHTML = '';
    const fb = document.createElement('div');
    fb.className =
      'w-full h-full flex flex-col items-center justify-center gap-2 p-3 text-center bg-[var(--bg-surface-muted)] text-[var(--text-muted)]';
    fb.appendChild(createIcon('tv', 26));
    const t = document.createElement('span');
    t.className = 'text-[11px] font-bold line-clamp-2 leading-snug';
    t.textContent = altText || 'Poster tidak tersedia';
    fb.appendChild(t);
    frame.appendChild(fb);
  };

  let src = '';
  if (typeof itemOrUrl === 'string') {
    src = safeExternalUrl(itemOrUrl);
  } else if (itemOrUrl && typeof itemOrUrl === 'object') {
    if ('extraLarge' in itemOrUrl || 'large' in itemOrUrl || 'medium' in itemOrUrl) {
      src = safeExternalUrl(itemOrUrl.extraLarge || itemOrUrl.large || itemOrUrl.medium || '');
    } else {
      src = pickAnimePoster(itemOrUrl);
    }
  }

  if (!src) {
    renderFallback();
    return frame;
  }

  const img = document.createElement('img');
  img.src = src;
  img.alt = altText || 'Poster anime';
  img.loading = 'lazy';
  img.decoding = 'async';
  img.referrerPolicy = 'no-referrer';
  img.className = 'w-full h-full object-cover';
  img.addEventListener('error', () => {
    const proxy = getAnimeCoverProxyFallback(src);
    if (!img.dataset.retriedProxy && proxy) {
      img.dataset.retriedProxy = '1';
      img.src = proxy;
      return;
    }
    renderFallback();
  });
  frame.appendChild(img);
  return frame;
}

function createProviderBadgesRow(providers = []) {
  const list = Array.isArray(providers) ? providers.filter(Boolean) : [];
  if (list.length === 0) return null;
  const row = document.createElement('div');
  row.className = 'flex flex-wrap items-center gap-1';
  list.slice(0, 3).forEach((prov) => {
    const badge = document.createElement('span');
    const key = String(prov).toLowerCase();
    badge.className =
      key === 'anilist'
        ? 'px-1.5 py-0.5 rounded border border-[var(--border-ink)] bg-[var(--pop-blue-soft)] text-[var(--text-primary)] text-[10px] font-extrabold tracking-tight'
        : 'px-1.5 py-0.5 rounded border border-[var(--border-ink)] bg-[var(--bg-surface-muted)] text-[var(--text-primary)] text-[10px] font-extrabold tracking-tight';
    badge.textContent = formatProviderLabel(key);
    row.appendChild(badge);
  });
  return row;
}

function createSkeletonGrid(count = 8) {
  const grid = document.createElement('div');
  grid.className = 'grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-5';
  grid.setAttribute('role', 'status');
  grid.setAttribute('aria-label', 'Memuat katalog anime...');
  for (let i = 0; i < count; i += 1) {
    const card = document.createElement('div');
    card.className = 'trove-surface-sm rounded-2xl p-3.5 flex flex-col gap-2.5';
    const cover = document.createElement('div');
    cover.className = 'aspect-[3/4] w-full rounded-xl trove-skeleton';
    const l1 = document.createElement('div');
    l1.className = 'h-4 w-4/5 rounded trove-skeleton';
    const l2 = document.createElement('div');
    l2.className = 'h-3 w-1/2 rounded trove-skeleton';
    card.append(cover, l1, l2);
    grid.appendChild(card);
  }
  return grid;
}

function createErrorCard(title, message, onRetry) {
  const box = document.createElement('div');
  box.className =
    'trove-surface-sm rounded-2xl p-6 flex flex-col items-center text-center gap-3';
  const iconBox = document.createElement('div');
  iconBox.className =
    'w-11 h-11 rounded-xl border-2 border-[var(--border-ink)] bg-[var(--pop-coral)] text-[#111111] flex items-center justify-center';
  iconBox.appendChild(createIcon('alert', 22));

  const h = document.createElement('h3');
  h.className = 'text-base font-extrabold text-[var(--text-primary)]';
  h.textContent = title;

  const p = document.createElement('p');
  p.className = 'text-xs sm:text-sm text-[var(--text-secondary)] max-w-md';
  p.textContent = message;

  box.append(iconBox, h, p);

  if (onRetry) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'trove-btn trove-btn-primary text-xs sm:text-sm';
    btn.appendChild(createIcon('refresh', 15));
    const lbl = document.createElement('span');
    lbl.textContent = 'Coba Lagi';
    btn.appendChild(lbl);
    btn.addEventListener('click', onRetry);
    box.appendChild(btn);
  }
  return box;
}

function createDegradedWarningBanner(text) {
  const bar = document.createElement('div');
  bar.className =
    'rounded-xl border-2 border-[var(--border-ink)] bg-[var(--pop-butter)] text-[#111111] px-3.5 py-2.5 flex items-start sm:items-center gap-2 text-xs font-bold';
  bar.appendChild(createIcon('alert', 16, 'shrink-0 mt-0.5 sm:mt-0'));
  const span = document.createElement('span');
  span.textContent = text;
  bar.appendChild(span);
  return bar;
}

/**
 * Controller Pemutar Video Resmi menggunakan Official YouTube IFrame Player API (`YT.Player`).
 * Diload secara lazy saat video diputar, membersihkan instance sebelum mengganti video,
 * dan menangani error embed/pembatasan wilayah dengan tautan resmi ke YouTube.
 */
function createOfficialYouTubePlayerController({ onClose } = {}) {
  const container = document.createElement('div');
  container.className =
    'trove-surface-sm rounded-2xl p-3.5 sm:p-4 flex flex-col gap-3 hidden border-2 border-[var(--border-ink)]';

  let activePlayer = null;
  let playReqSeq = 0;
  let isDestroyed = false;

  const headerRow = document.createElement('div');
  headerRow.className = 'flex items-start justify-between gap-3';

  const titleWrap = document.createElement('div');
  titleWrap.className = 'min-w-0 flex-1';
  const badgeEl = document.createElement('span');
  badgeEl.className =
    'inline-block px-2 py-0.5 rounded border border-[var(--border-ink)] bg-[var(--pop-blue)] text-white text-[10px] font-extrabold mb-1';
  const titleEl = document.createElement('h4');
  titleEl.className = 'text-sm sm:text-base font-extrabold text-[var(--text-primary)] line-clamp-2';
  const subEl = document.createElement('p');
  subEl.className = 'text-xs font-semibold text-[var(--text-muted)] mt-0.5';
  titleWrap.append(badgeEl, titleEl, subEl);

  const actionsTop = document.createElement('div');
  actionsTop.className = 'flex items-center gap-2 shrink-0';

  const extAnchor = document.createElement('a');
  extAnchor.target = '_blank';
  extAnchor.rel = 'noopener noreferrer';
  extAnchor.className = 'trove-btn trove-btn-secondary !min-h-[34px] !py-1 !px-2.5 text-xs';
  const extLbl = document.createElement('span');
  extLbl.textContent = 'Tonton di YouTube';
  extAnchor.append(extLbl, createIcon('externalLink', 13));

  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.setAttribute('aria-label', 'Tutup pemutar video');
  closeBtn.className = 'trove-btn trove-btn-secondary !min-h-[34px] !py-1 !px-2.5 text-xs';
  closeBtn.appendChild(createIcon('x', 14));
  closeBtn.addEventListener('click', () => {
    stopAndHide();
    onClose?.();
  });

  actionsTop.append(extAnchor, closeBtn);
  headerRow.append(titleWrap, actionsTop);

  const stageWrap = document.createElement('div');
  stageWrap.className =
    'relative w-full aspect-video rounded-xl border-2 border-[var(--border-ink)] bg-[#090b10] overflow-hidden';

  const mountHost = document.createElement('div');
  mountHost.className = 'w-full h-full';

  const overlay = document.createElement('div');
  overlay.className =
    'absolute inset-0 z-10 flex flex-col items-center justify-center gap-2.5 p-4 text-center bg-[#090b10] text-white';

  stageWrap.append(mountHost, overlay);
  container.append(headerRow, stageWrap);

  function destroyPlayerInstance() {
    if (activePlayer) {
      try {
        activePlayer.destroy();
      } catch {
        // abaikan jika iframe sudah terlepas
      }
      activePlayer = null;
    }
    mountHost.innerHTML = '';
  }

  function showOverlayLoading(labelText) {
    overlay.innerHTML = '';
    overlay.classList.remove('hidden');
    overlay.appendChild(createIcon('loader', 24, 'trove-spin text-[#93c5fd]'));
    const p = document.createElement('p');
    p.className = 'text-xs sm:text-sm font-bold text-slate-200';
    p.textContent = labelText || 'Memuat pemutar YouTube resmi...';
    overlay.appendChild(p);
  }

  function showOverlayError(message, watchUrl) {
    overlay.innerHTML = '';
    overlay.classList.remove('hidden');
    overlay.appendChild(createIcon('alert', 24, 'text-[#fbbf24]'));
    const h = document.createElement('p');
    h.className = 'text-xs sm:text-sm font-extrabold text-white max-w-md';
    h.textContent = message;
    overlay.appendChild(h);

    if (watchUrl) {
      const a = document.createElement('a');
      a.href = watchUrl;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.className = 'trove-btn trove-btn-blue !min-h-[38px] !py-1.5 !px-3.5 text-xs';
      const s = document.createElement('span');
      s.textContent = 'Tonton di YouTube';
      a.append(s, createIcon('externalLink', 13));
      overlay.appendChild(a);
    }
  }

  function mapYouTubePlayerError(code) {
    if (code === 101 || code === 150) {
      return 'Pemilik hak siar menonaktifkan pemutaran tersemat atau membatasi wilayah video ini. Buka langsung di YouTube untuk menonton.';
    }
    if (code === 100) {
      return 'Video YouTube tidak ditemukan atau bersifat privat.';
    }
    if (code === 2 || code === 5) {
      return 'Pemutar YouTube tidak dapat memproses video ini di browser.';
    }
    return 'Video tidak dapat diputar di dalam pemutar tersemat.';
  }

  async function playVideo(video) {
    if (isDestroyed || !video) return;
    const reqId = ++playReqSeq;

    const watchUrl =
      safeExternalUrl(video.watchUrl || video.externalUrl) ||
      (video.videoId
        ? `https://www.youtube.com/watch?v=${encodeURIComponent(video.videoId)}`
        : '');

    badgeEl.textContent = video.channelTitle || (video.kind === 'trailer' ? 'Trailer Resmi' : 'YouTube Resmi');
    titleEl.textContent = video.title || video.label || 'Video Resmi YouTube';
    subEl.textContent = video.publishedAt
      ? `Dipublikasikan ${formatIsoDateShort(video.publishedAt)}`
      : 'Pemutar Resmi YouTube IFrame API';

    if (watchUrl) {
      extAnchor.href = watchUrl;
      extAnchor.classList.remove('hidden');
    } else {
      extAnchor.classList.add('hidden');
    }

    container.classList.remove('hidden');
    destroyPlayerInstance();
    showOverlayLoading('Menyiapkan pemutar resmi YouTube...');

    try {
      const YT = await loadYouTubeIframeApi();
      if (isDestroyed || reqId !== playReqSeq) return;

      const targetEl = document.createElement('div');
      targetEl.id = `trove-yt-frame-${Date.now()}-${reqId}`;
      targetEl.className = 'w-full h-full';
      mountHost.innerHTML = '';
      mountHost.appendChild(targetEl);

      const playerOpts = {
        width: '100%',
        height: '100%',
        host: 'https://www.youtube-nocookie.com',
        playerVars: {
          autoplay: 1,
          rel: 0,
          modestbranding: 1,
          playsinline: 1,
        },
        events: {
          onReady: () => {
            if (isDestroyed || reqId !== playReqSeq) return;
            overlay.classList.add('hidden');
          },
          onError: (ev) => {
            if (isDestroyed || reqId !== playReqSeq) return;
            showOverlayError(mapYouTubePlayerError(ev?.data), watchUrl);
          },
        },
      };

      if (video.listId) {
        playerOpts.playerVars.listType = 'playlist';
        playerOpts.playerVars.list = video.listId;
      } else if (video.videoId) {
        playerOpts.videoId = video.videoId;
      } else {
        showOverlayError('ID video YouTube resmi tidak tersedia.', watchUrl);
        return;
      }

      activePlayer = new YT.Player(targetEl.id, playerOpts);
    } catch (err) {
      if (isDestroyed || reqId !== playReqSeq) return;
      showOverlayError(
        err instanceof Error ? err.message : 'Gagal memuat YouTube IFrame Player.',
        watchUrl
      );
    }
  }

  function stopAndHide() {
    playReqSeq += 1;
    destroyPlayerInstance();
    container.classList.add('hidden');
  }

  function destroy() {
    isDestroyed = true;
    playReqSeq += 1;
    destroyPlayerInstance();
  }

  return {
    element: container,
    playVideo,
    stopAndHide,
    destroy,
  };
}

/**
 * Kartu Video YouTube Resmi (Muse Indonesia / Ani-One Indonesia).
 */
function createOfficialVideoCard(video, onPlay, activeVideoId) {
  const card = document.createElement('article');
  const isPlaying = Boolean(activeVideoId && activeVideoId === video.videoId);
  card.className = `trove-list-card p-3 flex flex-col justify-between gap-2.5 h-full ${
    isPlaying ? 'bg-[var(--pop-blue-soft)]' : ''
  }`;

  const topWrap = document.createElement('div');
  topWrap.className = 'flex flex-col gap-2';

  const thumbBtn = document.createElement('button');
  thumbBtn.type = 'button';
  thumbBtn.className =
    'relative w-full aspect-video rounded-xl border-2 border-[var(--border-ink)] overflow-hidden bg-[#090b10] group cursor-pointer';
  thumbBtn.addEventListener('click', () => onPlay(video));

  const thumbUrl = safeExternalUrl(video.thumbnailUrl);
  if (thumbUrl) {
    const img = document.createElement('img');
    img.src = thumbUrl;
    img.alt = video.title || 'Thumbnail video anime resmi';
    img.loading = 'lazy';
    img.referrerPolicy = 'no-referrer';
    img.className = 'w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-200';
    img.addEventListener('error', () => img.remove(), { once: true });
    thumbBtn.appendChild(img);
  }

  const playBadge = document.createElement('span');
  playBadge.className =
    'absolute bottom-2 right-2 inline-flex items-center gap-1 px-2 py-1 rounded-lg border-2 border-[var(--border-ink)] bg-[var(--pop-blue)] text-white text-[11px] font-extrabold shadow-[2px_2px_0_0_var(--shadow-ink)]';
  playBadge.appendChild(createIcon('play', 11));
  const pTxt = document.createElement('span');
  pTxt.textContent = isPlaying ? 'Diputar' : 'Putar';
  playBadge.appendChild(pTxt);
  thumbBtn.appendChild(playBadge);

  const metaLine = document.createElement('p');
  metaLine.className =
    'text-[11px] font-extrabold text-[var(--pop-blue)] dark:text-[#93c5fd] truncate';
  const dt = formatIsoDateShort(video.publishedAt);
  metaLine.textContent = [video.channelTitle || 'YouTube Resmi', dt].filter(Boolean).join(' · ');

  const titleEl = document.createElement('h3');
  titleEl.className = 'text-xs sm:text-sm font-extrabold text-[var(--text-primary)] line-clamp-2 leading-snug';
  titleEl.textContent = video.title || 'Video Anime Resmi';

  topWrap.append(thumbBtn, metaLine, titleEl);

  const actions = document.createElement('div');
  actions.className =
    'pt-2 border-t border-[var(--border-ink)]/15 flex items-center justify-between gap-2';

  const playBtn = document.createElement('button');
  playBtn.type = 'button';
  playBtn.className = isPlaying
    ? 'trove-btn trove-btn-primary !min-h-[34px] !py-1 !px-2.5 text-xs flex-1'
    : 'trove-btn trove-btn-blue !min-h-[34px] !py-1 !px-2.5 text-xs flex-1';
  playBtn.appendChild(createIcon('play', 13));
  const pbTxt = document.createElement('span');
  pbTxt.textContent = isPlaying ? 'Sedang Diputar' : 'Putar di Sini';
  playBtn.appendChild(pbTxt);
  playBtn.addEventListener('click', () => onPlay(video));

  const watchUrl = safeExternalUrl(video.watchUrl);
  if (watchUrl) {
    const ext = document.createElement('a');
    ext.href = watchUrl;
    ext.target = '_blank';
    ext.rel = 'noopener noreferrer';
    ext.title = 'Tonton di YouTube';
    ext.setAttribute('aria-label', 'Tonton di YouTube');
    ext.className = 'trove-btn trove-btn-secondary !min-h-[34px] !py-1 !px-2.5 text-xs shrink-0';
    ext.appendChild(createIcon('externalLink', 13));
    actions.append(playBtn, ext);
  } else {
    actions.appendChild(playBtn);
  }

  card.append(topWrap, actions);
  return card;
}

/**
 * Kartu Anime Multi-Provider (menangani schema AniList, Kitsu, dan Unified Discover).
 */
function createAnimeCard(media, onSelect) {
  const card = document.createElement('article');
  card.className = 'trove-list-card p-3 sm:p-3.5 flex flex-col justify-between gap-2.5 h-full';

  const route = resolveAnimeRecordRoute(media);
  const primaryTitle = pickAnimeTitle(media);
  const secondaryTitle =
    media?.title?.romaji && media.title.romaji !== primaryTitle
      ? media.title.romaji
      : media?.title?.english && media.title.english !== primaryTitle
        ? media.title.english
        : '';

  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'text-left flex flex-col gap-2.5 cursor-pointer group w-full';
  btn.addEventListener('click', () => onSelect(media, route));

  btn.appendChild(createAnimeCover(media, primaryTitle, 'aspect-[3/4]'));

  const provRow = createProviderBadgesRow(route.sourceProviders);
  if (provRow) btn.appendChild(provRow);

  const topMeta = [];
  const fmt = formatAnimeFormat(media.format);
  if (fmt) topMeta.push(fmt);
  const yr =
    media.seasonYear ||
    (typeof media?.startDate === 'object' ? media?.startDate?.year : '') ||
    (typeof media?.startDate === 'string' ? media.startDate.slice(0, 4) : '');
  if (yr) topMeta.push(String(yr));
  const epCount = pickAnimeEpisodeCount(media);
  if (epCount) topMeta.push(`${epCount} Ep`);

  if (topMeta.length > 0) {
    const mP = document.createElement('p');
    mP.className =
      'text-[11px] font-bold text-[var(--pop-blue)] dark:text-[#93c5fd] truncate tabular-nums';
    mP.textContent = topMeta.join(' · ');
    btn.appendChild(mP);
  }

  const h3 = document.createElement('h3');
  h3.className =
    'text-sm sm:text-base font-extrabold text-[var(--text-primary)] leading-snug line-clamp-2 group-hover:underline';
  h3.textContent = primaryTitle;
  btn.appendChild(h3);

  if (secondaryTitle) {
    const subT = document.createElement('p');
    subT.className = 'text-xs font-medium text-[var(--text-muted)] truncate -mt-1';
    subT.textContent = secondaryTitle;
    btn.appendChild(subT);
  }

  const genres = Array.isArray(media.genres) ? media.genres.filter(Boolean).slice(0, 3) : [];
  if (genres.length > 0) {
    const gP = document.createElement('p');
    gP.className = 'text-[11px] font-semibold text-[var(--text-secondary)] truncate';
    gP.textContent = genres.join(' · ');
    btn.appendChild(gP);
  }

  const foot = document.createElement('div');
  foot.className =
    'pt-2 border-t border-[var(--border-ink)]/15 flex items-center justify-between gap-2 text-[11px] font-bold';

  const leftSpan = document.createElement('span');
  leftSpan.className = 'inline-flex items-center gap-1 text-[var(--text-primary)] tabular-nums';
  const score10 = pickAnimeScoreOutOfTen(media);
  if (score10) {
    leftSpan.appendChild(createIcon('star', 12, 'text-[var(--pop-blue)]'));
    const sTxt = document.createElement('span');
    sTxt.textContent = score10;
    leftSpan.appendChild(sTxt);
  } else {
    leftSpan.className = 'text-[var(--text-muted)] truncate';
    leftSpan.textContent = formatAnimeStatus(media.status) || 'Detail';
  }

  const rightSpan = document.createElement('span');
  rightSpan.className = 'inline-flex items-center gap-1 text-[var(--text-secondary)] shrink-0';
  const stText =
    score10 && media.status ? formatAnimeStatus(media.status) : 'Lihat Detail';
  rightSpan.textContent = stText;
  rightSpan.appendChild(createIcon('arrowUpRight', 12));

  foot.append(leftSpan, rightSpan);
  card.append(btn, foot);
  return card;
}

function createPaginationBar({ currentPage, hasNextPage, loading, onPageChange }) {
  const bar = document.createElement('div');
  bar.className = 'flex items-center justify-between gap-3 pt-2 flex-wrap';

  const prevBtn = document.createElement('button');
  prevBtn.type = 'button';
  prevBtn.className = 'trove-btn trove-btn-secondary !min-h-[40px] !py-1.5 !px-3.5 text-xs';
  prevBtn.disabled = loading || currentPage <= 1;
  prevBtn.appendChild(createIcon('chevronLeft', 15));
  const pTxt = document.createElement('span');
  pTxt.textContent = 'Sebelumnya';
  prevBtn.appendChild(pTxt);
  prevBtn.addEventListener('click', () => onPageChange(Math.max(1, currentPage - 1)));

  const info = document.createElement('span');
  info.className = 'text-xs font-extrabold text-[var(--text-secondary)] tabular-nums';
  info.textContent = `Halaman ${currentPage}`;

  const nextBtn = document.createElement('button');
  nextBtn.type = 'button';
  nextBtn.className = 'trove-btn trove-btn-blue !min-h-[40px] !py-1.5 !px-3.5 text-xs';
  nextBtn.disabled = loading || !hasNextPage;
  const nTxt = document.createElement('span');
  nTxt.textContent = 'Berikutnya';
  nextBtn.appendChild(nTxt);
  nextBtn.appendChild(createIcon('chevronRight', 15));
  nextBtn.addEventListener('click', () => onPageChange(currentPage + 1));

  bar.append(prevBtn, info, nextBtn);
  return bar;
}

export function renderAnimeStudioTool({ initialParams = {}, navigate, showToast }) {
  const root = document.createElement('div');
  root.className = 'flex flex-col gap-5 trove-fade-in';

  const animeParam = String(initialParams?.anime || '').trim();
  const providerParam = String(initialParams?.provider || 'anilist').toLowerCase().trim() || 'anilist';
  const abortControllers = new Set();
  const activePlayers = new Set();
  let disposed = false;

  function makeController() {
    const c = new AbortController();
    abortControllers.add(c);
    return c;
  }

  function cleanup() {
    disposed = true;
    abortControllers.forEach((c) => c.abort());
    abortControllers.clear();
    activePlayers.forEach((p) => p.destroy());
    activePlayers.clear();
    window.removeEventListener('trove:route-change', cleanup);
  }
  window.addEventListener('trove:route-change', cleanup);

  function goHome() {
    navigate('#/tool?tool=anime-studio');
  }

  function goToAnime(itemOrRoute) {
    const route =
      itemOrRoute && typeof itemOrRoute === 'object' && 'provider' in itemOrRoute && 'id' in itemOrRoute
        ? itemOrRoute
        : typeof itemOrRoute === 'object'
          ? resolveAnimeRecordRoute(itemOrRoute)
          : { provider: 'anilist', id: String(itemOrRoute) };

    if (!route?.id) return;
    if (route.provider === 'anilist') {
      navigate(`#/tool?tool=anime-studio&anime=${encodeURIComponent(String(route.id))}`);
    } else {
      navigate(
        `#/tool?tool=anime-studio&provider=${encodeURIComponent(route.provider)}&anime=${encodeURIComponent(String(route.id))}`
      );
    }
  }

  function createDisclaimerBanner(healthData) {
    const box = document.createElement('div');
    box.className =
      'trove-surface-sm rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-[var(--text-secondary)]';
    const left = document.createElement('div');
    left.className = 'flex items-start sm:items-center gap-2 font-semibold';
    left.appendChild(createIcon('info', 16, 'text-[var(--pop-blue)] shrink-0 mt-0.5 sm:mt-0'));
    const msg = document.createElement('span');
    msg.textContent =
      'Katalog multi-provider (AniList & Kitsu) ramah usia. Video YouTube distributor resmi (Muse Indonesia & Ani-One) & trailer resmi diputar lewat YouTube IFrame Player API; platform berlisensi lain dibuka di penyedia resminya.';
    left.appendChild(msg);

    const right = document.createElement('span');
    right.className = 'text-[11px] font-bold text-[var(--text-muted)] shrink-0';
    right.textContent = healthData?.ok
      ? `${healthData.service || 'Anime Studio API'} v${healthData.version || '2.0'} · Aktif`
      : 'AniList · Kitsu · YouTube Resmi';

    box.append(left, right);
    return box;
  }

  // =========================================================================
  // VIEW 2: ANIME DETAIL PAGE (ANILIST + KITSU + INLINE FALLBACK + YT PLAYER)
  // =========================================================================
  function renderDetailView(animeId, routeProvider) {
    const wrap = document.createElement('div');
    wrap.className = 'flex flex-col gap-5 trove-fade-in';

    const state = {
      loading: true,
      error: '',
      media: null,
      supplement: null,
      youtubeVideos: [],
      youtubeWarning: '',
      activeVideoKey: '',
      epFilterQuery: '',
      epPage: 1,
      epPerPage: 24,
    };

    const playerCtrl = createOfficialYouTubePlayerController({
      onClose: () => {
        state.activeVideoKey = '';
      },
    });
    activePlayers.add(playerCtrl);

    const bodyHost = document.createElement('div');
    bodyHost.className = 'flex flex-col gap-5';
    wrap.append(bodyHost, createDisclaimerBanner(null));

    function renderBody() {
      bodyHost.innerHTML = '';

      if (state.loading) {
        const sk = document.createElement('div');
        sk.className = 'trove-surface-sm rounded-2xl p-5 flex flex-col gap-4';
        const banner = document.createElement('div');
        banner.className = 'h-64 sm:h-80 w-full rounded-xl trove-skeleton';
        const lines = document.createElement('div');
        lines.className = 'flex flex-col gap-3';
        for (let i = 0; i < 4; i += 1) {
          const l = document.createElement('div');
          l.className = `${i === 0 ? 'h-7 w-2/3' : 'h-4 w-full'} rounded trove-skeleton`;
          lines.appendChild(l);
        }
        sk.append(banner, lines);
        bodyHost.appendChild(sk);
        return;
      }

      if (state.error || !state.media) {
        const backFallback = document.createElement('button');
        backFallback.type = 'button';
        backFallback.className = 'trove-btn trove-btn-secondary text-xs sm:text-sm self-start';
        backFallback.appendChild(createIcon('arrowLeft', 16));
        const bfTxt = document.createElement('span');
        bfTxt.textContent = 'Kembali ke ANIME STUDIO';
        backFallback.appendChild(bfTxt);
        backFallback.addEventListener('click', goHome);
        bodyHost.appendChild(backFallback);
        bodyHost.appendChild(
          createErrorCard(
            'Gagal Memuat Detail Anime',
            state.error || 'Data anime tidak tersedia.',
            () => loadDetail(true)
          )
        );
        return;
      }

      const m = state.media;
      const route = resolveAnimeRecordRoute({ ...m, provider: routeProvider, id: m.id || animeId });
      const primaryTitle = pickAnimeTitle(m);
      const ytEmbeds = extractOfficialYouTubeEmbeds(m, state.supplement);

      const extLinks = (Array.isArray(m.externalLinks) ? m.externalLinks : [])
        .map((l) => ({ ...l, safeUrl: safeExternalUrl(l?.url) }))
        .filter((l) => l.safeUrl);
      const streamingLinks = extLinks.filter(
        (l) => String(l.type || '').toUpperCase() === 'STREAMING'
      );
      const streamEps = (Array.isArray(m.streamingEpisodes) ? m.streamingEpisodes : [])
        .map((ep, idx) => ({
          ...ep,
          epNum: idx + 1,
          safeUrl: safeExternalUrl(ep?.url),
          safeThumb: safeExternalUrl(ep?.thumbnail),
        }))
        .filter((ep) => ep.safeUrl);

      const officialUploads = Array.isArray(state.youtubeVideos) ? state.youtubeVideos : [];
      const savedEpProgress = getAnimeEpisodeProgress(m.id || animeId, routeProvider);

      // 1. HERO CARD (NEO-BRUTALIST BLACK / WHITE / BLUE)
      const hero = document.createElement('section');
      hero.className = 'trove-anime-hero rounded-2xl';

      const backdropUrl = pickAnimeBanner(m);
      if (backdropUrl) {
        const bgWrap = document.createElement('div');
        bgWrap.className = 'absolute inset-0 pointer-events-none';
        const bgImg = document.createElement('img');
        bgImg.src = backdropUrl;
        bgImg.alt = '';
        bgImg.referrerPolicy = 'no-referrer';
        bgImg.className = 'w-full h-full object-cover opacity-35';
        bgImg.addEventListener('error', () => bgWrap.remove(), { once: true });
        bgWrap.appendChild(bgImg);
        hero.appendChild(bgWrap);
      }

      const scrim = document.createElement('div');
      scrim.className =
        'relative z-10 p-4 sm:p-6 md:p-7 flex flex-col justify-between min-h-[320px] sm:min-h-[370px] gap-5 bg-gradient-to-t from-[#090b10] via-[#090b10]/85 to-[#090b10]/45';

      const heroTopRow = document.createElement('div');
      heroTopRow.className = 'flex items-center justify-between gap-3 flex-wrap';

      const backBtn = document.createElement('button');
      backBtn.type = 'button';
      backBtn.className =
        'inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-black/75 hover:bg-black text-white border-2 border-white/30 text-xs sm:text-sm font-bold cursor-pointer transition-colors';
      backBtn.appendChild(createIcon('arrowLeft', 16));
      const bLbl = document.createElement('span');
      bLbl.textContent = animeSessionState.searchQuery
        ? `Kembali ("${animeSessionState.searchQuery}")`
        : 'Kembali';
      backBtn.appendChild(bLbl);
      backBtn.addEventListener('click', goHome);

      const rightChips = document.createElement('div');
      rightChips.className = 'flex items-center gap-2 flex-wrap';

      const srcBadge = document.createElement('span');
      srcBadge.className =
        'px-2.5 py-1 rounded-lg bg-[var(--pop-blue)] text-white border border-white/35 text-xs font-extrabold';
      srcBadge.textContent = `Sumber: ${formatProviderLabel(routeProvider)}`;
      rightChips.appendChild(srcBadge);

      if (m.status) {
        const stChip = document.createElement('span');
        stChip.className = 'trove-anime-hero-chip';
        stChip.textContent = formatAnimeStatus(m.status);
        rightChips.appendChild(stChip);
      }

      heroTopRow.append(backBtn, rightChips);

      const heroBottom = document.createElement('div');
      heroBottom.className = 'flex flex-col gap-3.5';

      // Next Airing Episode (hanya jika benar-benar ada dari AniList)
      if (m.nextAiringEpisode && m.nextAiringEpisode.episode) {
        const airBox = document.createElement('div');
        airBox.className =
          'self-start max-w-full rounded-xl border-2 border-white/30 bg-black/75 px-3.5 py-2.5 flex items-center gap-3';
        const calBadge = document.createElement('div');
        calBadge.className =
          'w-9 h-9 rounded-lg bg-[var(--pop-blue)] border border-white/30 text-white flex items-center justify-center shrink-0';
        calBadge.appendChild(createIcon('calendar', 16));

        const airInfo = document.createElement('div');
        airInfo.className = 'min-w-0';
        const localSchedule = formatLocalAiringTime(m.nextAiringEpisode.airingAt);
        const airTitle = document.createElement('p');
        airTitle.className = 'text-xs sm:text-sm font-extrabold text-white truncate';
        airTitle.textContent = localSchedule
          ? `Jadwal Rilis: ${localSchedule}`
          : `Episode ${m.nextAiringEpisode.episode} Segera Tayang`;

        const airSub = document.createElement('p');
        airSub.className = 'text-[11px] font-semibold text-blue-200 tabular-nums';
        const cd = formatCountdown(
          m.nextAiringEpisode.airingAt,
          m.nextAiringEpisode.timeUntilAiring
        );
        airSub.textContent = `Episode ${m.nextAiringEpisode.episode}${cd ? ` dalam ${cd}` : ''}`;

        airInfo.append(airTitle, airSub);
        airBox.append(calBadge, airInfo);
        heroBottom.appendChild(airBox);
      }

      const heroIdentity = document.createElement('div');
      heroIdentity.className = 'flex flex-col sm:flex-row sm:items-end gap-4';

      const miniPoster = document.createElement('div');
      miniPoster.className = 'w-28 sm:w-32 md:w-36 shrink-0';
      miniPoster.appendChild(createAnimeCover(m, primaryTitle, 'aspect-[3/4]'));

      const titleBlock = document.createElement('div');
      titleBlock.className = 'min-w-0 flex-1 flex flex-col gap-2.5';

      const h2 = document.createElement('h2');
      h2.className = 'text-2xl sm:text-3xl font-extrabold text-white leading-tight';
      h2.textContent = primaryTitle;
      titleBlock.appendChild(h2);

      const altTitleParts = [m?.title?.romaji, m?.title?.english, m?.title?.native]
        .filter((t) => t && t !== primaryTitle)
        .filter((t, i, arr) => arr.indexOf(t) === i);
      if (altTitleParts.length > 0) {
        const altP = document.createElement('p');
        altP.className = 'text-xs sm:text-sm text-slate-300 font-semibold -mt-1';
        altP.textContent = altTitleParts.join(' · ');
        titleBlock.appendChild(altP);
      }

      const metaChips = document.createElement('div');
      metaChips.className = 'flex flex-wrap items-center gap-2';

      const score10 = pickAnimeScoreOutOfTen(m);
      if (score10) {
        const scSpan = document.createElement('span');
        scSpan.className =
          'inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white text-[#111111] text-xs sm:text-sm font-extrabold tabular-nums';
        scSpan.appendChild(createIcon('star', 13, 'text-[var(--pop-blue)]'));
        const sTxt = document.createElement('span');
        sTxt.textContent = `${score10} / 10`;
        scSpan.appendChild(sTxt);
        metaChips.appendChild(scSpan);
      }

      const studios = Array.isArray(m?.studios?.nodes)
        ? m.studios.nodes.map((s) => s?.name).filter(Boolean)
        : [];
      const chipValues = [];
      if (studios.length > 0) chipValues.push(studios[0]);
      const startDt = formatFuzzyDate(m.startDate);
      if (startDt) chipValues.push(startDt);
      else if (m.seasonYear) chipValues.push(formatAnimeSeason(m.season, m.seasonYear));
      if (m.format) chipValues.push(formatAnimeFormat(m.format));
      const epTotal = pickAnimeEpisodeCount(m);
      if (epTotal) chipValues.push(`${epTotal} Eps`);
      const epDur = pickAnimeDuration(m);
      if (epDur) chipValues.push(`${epDur} mnt`);
      if (m.ageRating) chipValues.push(m.ageRating);

      chipValues.forEach((val) => {
        const chip = document.createElement('span');
        chip.className = 'trove-anime-hero-chip';
        chip.textContent = val;
        metaChips.appendChild(chip);
      });
      if (metaChips.children.length > 0) titleBlock.appendChild(metaChips);

      const genres = Array.isArray(m.genres) ? m.genres.filter(Boolean) : [];
      if (genres.length > 0) {
        const genreRow = document.createElement('div');
        genreRow.className = 'flex flex-wrap items-center gap-1.5';
        genres.forEach((g) => {
          const gBtn = document.createElement('button');
          gBtn.type = 'button';
          gBtn.className =
            'px-2.5 py-1 rounded-lg text-xs font-bold border border-white/30 bg-white/10 text-white hover:bg-[var(--pop-blue)] hover:border-white transition-colors cursor-pointer';
          gBtn.textContent = g;
          gBtn.addEventListener('click', () => {
            animeSessionState.browseFilters = {
              ...animeSessionState.browseFilters,
              genre: g,
            };
            animeSessionState.activeTab = 'browse';
            goHome();
          });
          genreRow.appendChild(gBtn);
        });
        titleBlock.appendChild(genreRow);
      }

      heroIdentity.append(miniPoster, titleBlock);
      heroBottom.appendChild(heroIdentity);

      const ctaRow = document.createElement('div');
      ctaRow.className = 'grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1';

      const watchSectionId = `anime-watch-area-${routeProvider}-${animeId}`;

      const primaryCta = document.createElement('button');
      primaryCta.type = 'button';
      primaryCta.className =
        'trove-btn trove-anime-cta-primary !min-h-[46px] text-sm font-extrabold justify-center';
      primaryCta.appendChild(createIcon('play', 16));
      const pCtaTxt = document.createElement('span');
      if (savedEpProgress > 0) {
        pCtaTxt.textContent = `Lanjut Eps ${savedEpProgress}`;
      } else if (officialUploads.length > 0) {
        pCtaTxt.textContent = `Tonton Video Resmi (${officialUploads.length})`;
      } else if (ytEmbeds.length > 0) {
        pCtaTxt.textContent = 'Putar Trailer / Video Resmi';
      } else if (streamEps.length > 0) {
        pCtaTxt.textContent = `Lihat ${streamEps.length} Episode Resmi`;
      } else if (streamingLinks.length > 0) {
        pCtaTxt.textContent = `Tonton di ${streamingLinks[0].site || 'Penyedia Resmi'}`;
      } else {
        pCtaTxt.textContent = 'Lihat Info & Tautan Resmi';
      }
      primaryCta.appendChild(pCtaTxt);
      primaryCta.addEventListener('click', () => {
        const target = document.getElementById(watchSectionId);
        if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        if (officialUploads.length > 0) {
          state.activeVideoKey = officialUploads[0].videoId;
          playerCtrl.playVideo(officialUploads[0]);
        } else if (ytEmbeds.length > 0) {
          state.activeVideoKey = ytEmbeds[0].id;
          playerCtrl.playVideo(ytEmbeds[0]);
        }
      });

      const subBtn = document.createElement('button');
      subBtn.type = 'button';
      const syncSubBtn = () => {
        const subscribed = isAnimeSubscribed(m.id || animeId, routeProvider);
        subBtn.className = subscribed
          ? 'trove-btn !min-h-[46px] text-sm font-extrabold justify-center bg-[var(--pop-yellow)] text-[#111111]'
          : 'trove-btn !min-h-[46px] text-sm font-extrabold justify-center bg-white/15 hover:bg-white/25 text-white border-white/30';
        subBtn.innerHTML = '';
        subBtn.appendChild(createIcon(subscribed ? 'check' : 'bell', 16));
        const sLbl = document.createElement('span');
        sLbl.textContent = subscribed ? 'Mengikuti (Tersimpan)' : 'Subscribe / Ikuti';
        subBtn.appendChild(sLbl);
      };
      syncSubBtn();
      subBtn.addEventListener('click', () => {
        const nextSub = toggleAnimeSubscription({ ...m, id: m.id || animeId }, routeProvider);
        syncSubBtn();
        showToast?.(
          nextSub
            ? `Berhasil mengikuti "${primaryTitle}"`
            : `Berhenti mengikuti "${primaryTitle}"`
        );
      });

      ctaRow.append(primaryCta, subBtn);
      heroBottom.appendChild(ctaRow);

      scrim.append(heroTopRow, heroBottom);
      hero.appendChild(scrim);
      bodyHost.appendChild(hero);

      // Provider Attribution Card
      const srcUrl = safeExternalUrl(m.sourceUrl || route.sourceUrl);
      if (srcUrl) {
        const attrBar = document.createElement('div');
        attrBar.className =
          'trove-surface-sm rounded-2xl p-3.5 sm:p-4 flex flex-wrap items-center justify-between gap-2.5 text-xs';
        const attrLeft = document.createElement('div');
        attrLeft.className = 'flex flex-wrap items-center gap-2 font-bold text-[var(--text-secondary)]';
        attrLeft.appendChild(createIcon('database', 15, 'text-[var(--pop-blue)]'));
        const aTxt = document.createElement('span');
        aTxt.textContent = `Atribusi Sumber Data: ${formatProviderLabel(routeProvider)}${
          m.ageRatingGuide ? ` · Klasifikasi: ${m.ageRatingGuide}` : ''
        }`;
        attrLeft.appendChild(aTxt);

        const attrLink = document.createElement('a');
        attrLink.href = srcUrl;
        attrLink.target = '_blank';
        attrLink.rel = 'noopener noreferrer';
        attrLink.className = 'trove-btn trove-btn-secondary !min-h-[34px] !py-1 !px-3 text-xs';
        const alTxt = document.createElement('span');
        alTxt.textContent = `Buka Halaman ${formatProviderLabel(routeProvider)}`;
        attrLink.append(alTxt, createIcon('externalLink', 13));

        attrBar.append(attrLeft, attrLink);
        bodyHost.appendChild(attrBar);
      }

      // 2. SYNOPSIS CARD
      const descParagraphs = sanitizeAnimeDescriptionToParagraphs(pickAnimeSynopsis(m));
      if (descParagraphs.length > 0) {
        const synCard = document.createElement('section');
        synCard.className = 'trove-surface-sm rounded-2xl p-5 sm:p-6 flex flex-col gap-3';
        const synH = document.createElement('h3');
        synH.className = 'text-lg font-extrabold text-[var(--text-primary)]';
        synH.textContent = 'Sinopsis';
        const dWrap = document.createElement('div');
        dWrap.className = 'text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed flex flex-col gap-2';
        descParagraphs.forEach((txt) => {
          const p = document.createElement('p');
          p.textContent = txt;
          dWrap.appendChild(p);
        });
        synCard.append(synH, dWrap);
        bodyHost.appendChild(synCard);
      }

      // 3. WATCH AREA (IN-PAGE YOUTUBE IFRAME API PLAYER + OFFICIAL DISTRIBUTOR VIDEOS + EPISODES)
      const watchCard = document.createElement('section');
      watchCard.id = watchSectionId;
      watchCard.className = 'trove-surface-sm rounded-2xl p-5 sm:p-6 flex flex-col gap-4';

      const wHead = document.createElement('div');
      wHead.className = 'flex flex-wrap items-center justify-between gap-2';
      const wTitleWrap = document.createElement('div');
      const wH3 = document.createElement('h3');
      wH3.className = 'text-lg font-extrabold text-[var(--text-primary)]';
      wH3.textContent =
        officialUploads.length > 0 || ytEmbeds.length > 0
          ? 'Pemutar Video Resmi (YouTube IFrame Player API)'
          : 'Daftar Episode & Penyedia Resmi';
      const wSub = document.createElement('p');
      wSub.className = 'text-xs text-[var(--text-secondary)] mt-0.5';
      wSub.textContent =
        'Klik video resmi atau trailer di bawah untuk memutar langsung lewat pemutar YouTube resmi. Video berlisensi penuh lain tersedia melalui tautan platform resmi.';
      wTitleWrap.append(wH3, wSub);
      wHead.appendChild(wTitleWrap);
      watchCard.appendChild(wHead);

      // Mount lazy YT.Player stage inside watchCard
      watchCard.appendChild(playerCtrl.element);

      // AniList Trailer & Official YT Playlist buttons
      if (ytEmbeds.length > 0) {
        const trRow = document.createElement('div');
        trRow.className = 'flex flex-col gap-2';
        const trLbl = document.createElement('p');
        trLbl.className = 'text-xs font-extrabold text-[var(--text-primary)]';
        trLbl.textContent = 'Trailer & Kanal YouTube Resmi Terkait:';
        const trBtns = document.createElement('div');
        trBtns.className = 'flex flex-wrap items-center gap-2';
        ytEmbeds.forEach((emb) => {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'trove-btn trove-btn-blue !min-h-[38px] !py-1.5 !px-3 text-xs';
          btn.appendChild(createIcon('play', 13));
          const lbl = document.createElement('span');
          lbl.textContent = emb.label;
          btn.appendChild(lbl);
          btn.addEventListener('click', () => {
            state.activeVideoKey = emb.id;
            playerCtrl.playVideo(emb);
          });
          trBtns.appendChild(btn);
        });
        trRow.append(trLbl, trBtns);
        watchCard.appendChild(trRow);
      }

      // Matching Official Distributor Videos from /api/sources/youtube/search
      if (officialUploads.length > 0) {
        const ytWrap = document.createElement('div');
        ytWrap.className = 'pt-3 border-t border-[var(--border-ink)]/15 flex flex-col gap-3';
        const ytHead = document.createElement('div');
        ytHead.className = 'flex flex-wrap items-center justify-between gap-2';
        const ytH4 = document.createElement('h4');
        ytH4.className = 'text-sm sm:text-base font-extrabold text-[var(--text-primary)]';
        ytH4.textContent = `Unggahan Resmi Muse Indonesia & Ani-One (${officialUploads.length} Video)`;
        const ytNote = document.createElement('span');
        ytNote.className = 'text-[11px] font-semibold text-[var(--text-muted)]';
        ytNote.textContent = 'Dari RSS publik kanal distributor resmi';
        ytHead.append(ytH4, ytNote);

        const ytGrid = document.createElement('div');
        ytGrid.className = 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3';
        officialUploads.forEach((vid) => {
          ytGrid.appendChild(
            createOfficialVideoCard(
              vid,
              (v) => {
                state.activeVideoKey = v.videoId;
                playerCtrl.playVideo(v);
              },
              state.activeVideoKey
            )
          );
        });

        ytWrap.append(ytHead, ytGrid);
        watchCard.appendChild(ytWrap);
      }

      // Official External Provider Links
      if (extLinks.length > 0) {
        const linkWrap = document.createElement('div');
        linkWrap.className = 'pt-3 border-t border-[var(--border-ink)]/15 flex flex-col gap-2';
        const linkLabel = document.createElement('p');
        linkLabel.className = 'text-xs font-extrabold text-[var(--text-primary)]';
        linkLabel.textContent = 'Platform Streaming & Tautan Resmi:';
        const linkGrid = document.createElement('div');
        linkGrid.className = 'flex flex-wrap gap-2';
        extLinks.forEach((lnk) => {
          const a = document.createElement('a');
          a.href = lnk.safeUrl;
          a.target = '_blank';
          a.rel = 'noopener noreferrer';
          const isStream = String(lnk.type || '').toUpperCase() === 'STREAMING';
          a.className = isStream
            ? 'trove-btn trove-btn-blue !min-h-[38px] !py-1.5 !px-3.5 text-xs'
            : 'trove-btn trove-btn-secondary !min-h-[38px] !py-1.5 !px-3.5 text-xs';
          a.textContent = isStream ? `Tonton di ${lnk.site || 'Streaming'}` : lnk.site || 'Tautan';
          a.appendChild(createIcon('externalLink', 13));
          linkGrid.appendChild(a);
        });
        linkWrap.append(linkLabel, linkGrid);
        watchCard.appendChild(linkWrap);
      }

      // AniList streamingEpisodes list (jika ada)
      if (streamEps.length > 0) {
        const epSection = document.createElement('div');
        epSection.className = 'pt-3 border-t border-[var(--border-ink)]/15 flex flex-col gap-3';

        const epHeader = document.createElement('div');
        epHeader.className = 'flex flex-col sm:flex-row sm:items-center justify-between gap-2.5';

        const epHeading = document.createElement('h4');
        epHeading.className = 'text-sm sm:text-base font-extrabold text-[var(--text-primary)]';
        epHeading.textContent = `Daftar Episode Terindeks (${streamEps.length} Episode)`;

        const epFilterInput = document.createElement('input');
        epFilterInput.type = 'search';
        epFilterInput.value = state.epFilterQuery;
        epFilterInput.placeholder = 'Cari nomor atau judul episode (misal: 50)...';
        epFilterInput.className = 'trove-input w-full sm:w-64 !min-h-[38px] !py-1.5 text-xs font-semibold';

        epHeader.append(epHeading, epFilterInput);
        epSection.appendChild(epHeader);

        const epGridHost = document.createElement('div');
        const epPagerHost = document.createElement('div');
        epSection.append(epGridHost, epPagerHost);

        const renderEpisodesList = () => {
          epGridHost.innerHTML = '';
          epPagerHost.innerHTML = '';

          const q = state.epFilterQuery.trim().toLowerCase();
          const filtered = q
            ? streamEps.filter(
                (ep) =>
                  String(ep.epNum).includes(q) ||
                  String(ep.title || '').toLowerCase().includes(q)
              )
            : streamEps;

          if (filtered.length === 0) {
            const emp = document.createElement('p');
            emp.className = 'text-xs font-semibold text-[var(--text-muted)] py-3 text-center';
            emp.textContent = `Episode "${state.epFilterQuery}" tidak ditemukan.`;
            epGridHost.appendChild(emp);
            return;
          }

          const totalPages = Math.max(1, Math.ceil(filtered.length / state.epPerPage));
          if (state.epPage > totalPages) state.epPage = totalPages;
          const startIdx = (state.epPage - 1) * state.epPerPage;
          const visible = filtered.slice(startIdx, startIdx + state.epPerPage);
          const currentSaved = getAnimeEpisodeProgress(m.id || animeId, routeProvider);

          const epGrid = document.createElement('div');
          epGrid.className = 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3';

          visible.forEach((ep) => {
            const isWatched = currentSaved > 0 && ep.epNum <= currentSaved;
            const epCard = document.createElement('div');
            epCard.className = `trove-list-card p-2.5 flex flex-col gap-2 ${
              isWatched ? 'bg-[var(--pop-blue-soft)]' : ''
            }`;

            const mainRow = document.createElement('a');
            mainRow.href = ep.safeUrl;
            mainRow.target = '_blank';
            mainRow.rel = 'noopener noreferrer';
            mainRow.className = 'flex items-center gap-3 text-left group';
            mainRow.addEventListener('click', () => {
              setAnimeEpisodeProgress(m.id || animeId, ep.epNum, routeProvider);
            });

            if (ep.safeThumb) {
              const tBox = document.createElement('div');
              tBox.className =
                'w-24 h-14 rounded-lg border border-[var(--border-ink)] overflow-hidden shrink-0 bg-[var(--bg-surface-muted)] relative';
              const tImg = document.createElement('img');
              tImg.src = ep.safeThumb;
              tImg.alt = ep.title || `Episode ${ep.epNum}`;
              tImg.loading = 'lazy';
              tImg.referrerPolicy = 'no-referrer';
              tImg.className = 'w-full h-full object-cover';
              tImg.addEventListener('error', () => tBox.remove(), { once: true });
              tBox.appendChild(tImg);
              mainRow.appendChild(tBox);
            }

            const info = document.createElement('div');
            info.className = 'min-w-0 flex-1';
            const t = document.createElement('p');
            t.className =
              'text-xs font-extrabold text-[var(--text-primary)] line-clamp-2 group-hover:underline';
            t.textContent = ep.title || `Episode ${ep.epNum}`;
            const s = document.createElement('p');
            s.className =
              'inline-flex items-center gap-1 text-[11px] font-bold text-[var(--pop-blue)] mt-1';
            s.textContent = `Tonton di ${ep.site || 'Penyedia'}`;
            s.appendChild(createIcon('externalLink', 11));
            info.append(t, s);
            mainRow.appendChild(info);

            const epFoot = document.createElement('div');
            epFoot.className =
              'flex items-center justify-between gap-2 pt-1.5 border-t border-[var(--border-ink)]/10 text-[11px]';

            const numSpan = document.createElement('span');
            numSpan.className = 'font-extrabold text-[var(--text-muted)] tabular-nums';
            numSpan.textContent = `Eps ${ep.epNum}`;

            const markBtn = document.createElement('button');
            markBtn.type = 'button';
            markBtn.className = isWatched
              ? 'font-extrabold text-[var(--pop-blue)] cursor-pointer'
              : 'font-bold text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer';
            markBtn.textContent = isWatched ? '✓ Ditonton' : 'Tandai Terakhir';
            markBtn.addEventListener('click', () => {
              setAnimeEpisodeProgress(m.id || animeId, ep.epNum, routeProvider);
              renderBody();
              showToast?.(`Progres ditandai sampai Episode ${ep.epNum}`);
            });

            epFoot.append(numSpan, markBtn);
            epCard.append(mainRow, epFoot);
            epGrid.appendChild(epCard);
          });

          epGridHost.appendChild(epGrid);

          if (totalPages > 1) {
            epPagerHost.appendChild(
              createPaginationBar({
                currentPage: state.epPage,
                hasNextPage: state.epPage < totalPages,
                loading: false,
                onPageChange: (np) => {
                  state.epPage = np;
                  renderEpisodesList();
                },
              })
            );
          }
        };

        epFilterInput.addEventListener('input', () => {
          state.epFilterQuery = epFilterInput.value;
          state.epPage = 1;
          renderEpisodesList();
        });

        renderEpisodesList();
        watchCard.appendChild(epSection);
      } else if (ytEmbeds.length === 0 && officialUploads.length === 0 && extLinks.length === 0) {
        const noRef = document.createElement('p');
        noRef.className =
          'rounded-xl border-2 border-dashed border-[var(--border-ink)]/25 p-4 text-xs sm:text-sm font-semibold text-[var(--text-muted)] text-center';
        noRef.textContent =
          'Belum ada video YouTube resmi atau tautan penyedia yang terindeks untuk judul ini.';
        watchCard.appendChild(noRef);
      }

      bodyHost.appendChild(watchCard);

      // 4. ANIME TERKAIT (AniList Relations)
      const relations = Array.isArray(state.supplement?.relations)
        ? state.supplement.relations
        : [];
      if (relations.length > 0) {
        const relSec = document.createElement('section');
        relSec.className = 'trove-surface-sm rounded-2xl p-5 sm:p-6 flex flex-col gap-4';

        const relHead = document.createElement('div');
        const relH3 = document.createElement('h3');
        relH3.className = 'text-lg font-extrabold text-[var(--text-primary)]';
        relH3.textContent = 'Anime Terkait';
        const relSub = document.createElement('p');
        relSub.className = 'text-xs text-[var(--text-muted)] font-semibold mt-0.5';
        relSub.textContent = 'Prekuel, sekuel, movie, dan seri lain dalam waralaba yang sama.';
        relHead.append(relH3, relSub);
        relSec.appendChild(relHead);

        const relGrid = document.createElement('div');
        relGrid.className = 'grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-4';

        relations.slice(0, 12).forEach((rel) => {
          const rTitle = pickAnimeTitle(rel);
          const rCard = document.createElement('button');
          rCard.type = 'button';
          rCard.className =
            'trove-list-card p-2.5 flex flex-col gap-2 text-left cursor-pointer group';
          rCard.addEventListener('click', () => goToAnime({ provider: 'anilist', id: String(rel.id) }));

          const posterWrap = document.createElement('div');
          posterWrap.className = 'relative w-full';
          posterWrap.appendChild(createAnimeCover(rel.coverImage, rTitle, 'aspect-[3/4]'));

          const rScore = pickAnimeScoreOutOfTen(rel);
          if (rScore) {
            const scBadge = document.createElement('span');
            scBadge.className =
              'absolute top-2 right-2 px-1.5 py-0.5 rounded-md bg-black/80 text-white text-[11px] font-extrabold inline-flex items-center gap-1 tabular-nums';
            scBadge.appendChild(createIcon('star', 10, 'text-[var(--pop-yellow)]'));
            const sTxt = document.createElement('span');
            sTxt.textContent = rScore;
            scBadge.appendChild(sTxt);
            posterWrap.appendChild(scBadge);
          }

          const epOrFmt =
            typeof rel.episodes === 'number' && rel.episodes > 0
              ? `Eps ${rel.episodes}`
              : formatAnimeFormat(rel.format);
          if (epOrFmt) {
            const epBadge = document.createElement('span');
            epBadge.className =
              'absolute bottom-2 left-2 px-2 py-0.5 rounded-md bg-black/80 text-white text-[11px] font-extrabold tabular-nums';
            epBadge.textContent = epOrFmt;
            posterWrap.appendChild(epBadge);
          }

          const relTypeP = document.createElement('p');
          relTypeP.className =
            'text-[11px] font-extrabold text-[var(--pop-blue)] dark:text-[#93c5fd] truncate';
          relTypeP.textContent = [formatRelationType(rel.relationType), formatAnimeFormat(rel.format)]
            .filter(Boolean)
            .join(' · ');

          const relTitleEl = document.createElement('h4');
          relTitleEl.className =
            'text-xs sm:text-sm font-extrabold text-[var(--text-primary)] line-clamp-2 group-hover:underline leading-snug';
          relTitleEl.textContent = rTitle;

          rCard.append(posterWrap, relTypeP, relTitleEl);
          relGrid.appendChild(rCard);
        });

        relSec.appendChild(relGrid);
        bodyHost.appendChild(relSec);
      }
    }

    async function loadDetail(force = false) {
      const ctrl = makeController();
      state.loading = true;
      state.error = '';
      renderBody();
      try {
        let media = null;
        let supplement = null;

        if (routeProvider === 'kitsu') {
          media = await fetchKitsuDetail(animeId, { force, signal: ctrl.signal });
        } else if (routeProvider === 'anilist') {
          const [aniMedia, aniSupp] = await Promise.all([
            fetchAnimeDetail(animeId, { force, signal: ctrl.signal }),
            fetchAnimeSupplement(animeId, { signal: ctrl.signal }),
          ]);
          media = aniMedia;
          supplement = aniSupp;
        } else {
          // Fallback inline untuk provider tanpa endpoint detail khusus
          const inlineKey = `${routeProvider}:${animeId}`;
          media = animeSessionState.discoveredItems.get(inlineKey) || null;
          if (!media) {
            throw new Error(`Detail lengkap untuk provider ${formatProviderLabel(routeProvider)} tidak tersedia di sesi ini.`);
          }
        }

        if (disposed) return;
        state.media = media;
        state.supplement = supplement;
        state.loading = false;
        renderBody();

        // Fail-safe lookup video resmi di kanal YouTube distributor (Muse Indonesia / Ani-One)
        const titleForYt = pickAnimeTitle(media);
        if (titleForYt && titleForYt !== 'Judul Tidak Diketahui') {
          searchYoutubeVideos({ q: titleForYt, limit: 6, signal: ctrl.signal })
            .then((ytRes) => {
              if (disposed) return;
              state.youtubeVideos = Array.isArray(ytRes?.results) ? ytRes.results : [];
              state.youtubeWarning = ytRes?.warning || '';
              if (state.youtubeVideos.length > 0) {
                renderBody();
              }
            })
            .catch(() => {});
        }
      } catch (err) {
        if (disposed || (err instanceof Error && err.name === 'AbortError')) return;
        state.loading = false;
        state.error = err instanceof Error ? err.message : 'Gagal memuat detail anime.';
        renderBody();
      }
    }

    loadDetail(false);
    return wrap;
  }

  // =========================================================================
  // VIEW 1: ANIME STUDIO HOME, MULTI-PROVIDER DISCOVERY, VIDEOS & FILTERS
  // =========================================================================
  function renderCatalogueView() {
    const wrap = document.createElement('div');
    wrap.className = 'flex flex-col gap-5 trove-fade-in';

    const curSeason = getCurrentAnimeSeason();
    const state = {
      health: null,
      sourcesStatus: animeSessionState.sourcesStatus || null,
      genres: [],
      activeTab: animeSessionState.activeTab || 'trending',
      searchQuery: animeSessionState.searchQuery || '',
      searchLoading: false,
      searchError: '',
      searchResults: Array.isArray(animeSessionState.searchResults)
        ? [...animeSessionState.searchResults]
        : [],
      searchProviders: Array.isArray(animeSessionState.searchProviders)
        ? [...animeSessionState.searchProviders]
        : [],
      searchHasNextPage: Boolean(animeSessionState.searchHasNextPage),
      searchDegraded: Boolean(animeSessionState.searchDegraded),
      searchPage: animeSessionState.searchPage || 1,
      trendingLoading: true,
      trendingError: '',
      trendingResults: [],
      trendingProviders: [],
      trendingDegraded: false,
      ytLoaded: false,
      ytLoading: false,
      ytError: '',
      ytQuery: animeSessionState.youtubeQuery || '',
      ytVideos: [],
      ytChannels: [],
      ytWarning: '',
      ytActiveVideoId: '',
      popularLoaded: false,
      popularLoading: false,
      popularError: '',
      popularResults: [],
      popularPageInfo: null,
      popularPage: 1,
      seasonalLoaded: false,
      seasonalLoading: false,
      seasonalError: '',
      seasonalResults: [],
      seasonalPageInfo: null,
      seasonalPage: 1,
      seasonalPick: curSeason.season,
      seasonalYearPick: curSeason.seasonYear,
      browseLoaded: false,
      browseLoading: false,
      browseError: '',
      browseResults: [],
      browsePageInfo: null,
      browsePage: 1,
      filters: { ...animeSessionState.browseFilters },
      airingLoaded: false,
      airingLoading: false,
      airingError: '',
      airingResults: [],
    };

    const ytTabPlayer = createOfficialYouTubePlayerController({
      onClose: () => {
        state.ytActiveVideoId = '';
        if (state.activeTab === 'videos') renderActiveTabView();
      },
    });
    activePlayers.add(ytTabPlayer);

    let searchSeq = 0;
    let searchAbort = null;
    let debounceTimer = null;
    let ytSearchSeq = 0;
    let ytAbort = null;
    let ytDebounce = null;

    // 1. TOP CARD: SEARCH + PROVIDER STATUS STRIP + NAVIGATION TABS
    const topCard = document.createElement('div');
    topCard.className = 'trove-surface-sm rounded-2xl p-4 sm:p-5 flex flex-col gap-3.5';

    const searchForm = document.createElement('form');
    searchForm.className = 'flex flex-col sm:flex-row gap-2.5';

    const inputWrap = document.createElement('div');
    inputWrap.className = 'relative flex-1 min-w-0';
    inputWrap.appendChild(
      createIcon(
        'search',
        17,
        'absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] pointer-events-none'
      )
    );

    const searchInput = document.createElement('input');
    searchInput.type = 'search';
    searchInput.value = state.searchQuery;
    searchInput.placeholder = 'Cari judul anime multi-provider (contoh: Black Clover, Frieren, Naruto)...';
    searchInput.className = 'trove-input w-full !pl-10 !pr-9 text-sm font-semibold';

    const clearBtn = document.createElement('button');
    clearBtn.type = 'button';
    clearBtn.setAttribute('aria-label', 'Bersihkan pencarian');
    clearBtn.className = `${
      state.searchQuery ? 'flex' : 'hidden'
    } absolute right-2.5 top-1/2 -translate-y-1/2 w-7 h-7 rounded-lg items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer`;
    clearBtn.appendChild(createIcon('x', 15));

    inputWrap.append(searchInput, clearBtn);

    const searchBtn = document.createElement('button');
    searchBtn.type = 'submit';
    searchBtn.className = 'trove-btn trove-btn-blue text-sm';
    searchBtn.appendChild(createIcon('search', 16));
    const sLbl = document.createElement('span');
    sLbl.textContent = 'Cari Anime';
    searchBtn.appendChild(sLbl);

    searchForm.append(inputWrap, searchBtn);

    const statusBarHost = document.createElement('div');
    statusBarHost.className =
      'flex flex-wrap items-center justify-between gap-2 text-xs pt-1 border-t border-[var(--border-ink)]/10';

    const tabBar = document.createElement('div');
    tabBar.className = 'flex items-center gap-2 overflow-x-auto pb-1';
    const TABS = [
      { id: 'trending', label: 'Trending', icon: 'zap' },
      { id: 'videos', label: 'Video Resmi', icon: 'play' },
      { id: 'popular', label: 'Populer', icon: 'star' },
      { id: 'seasonal', label: 'Musiman', icon: 'calendar' },
      { id: 'browse', label: 'Jelajah & Filter', icon: 'slidersHorizontal' },
      { id: 'airing', label: 'Jadwal Tayang', icon: 'clock' },
    ];

    function renderProviderStatusBar() {
      statusBarHost.innerHTML = '';
      const providers = Array.isArray(state.sourcesStatus?.providers)
        ? state.sourcesStatus.providers
        : [];

      const leftGroup = document.createElement('div');
      leftGroup.className = 'flex flex-wrap items-center gap-1.5';

      const lbl = document.createElement('span');
      lbl.className = 'text-[11px] font-extrabold text-[var(--text-muted)] mr-1';
      lbl.textContent = 'Sumber:';
      leftGroup.appendChild(lbl);

      if (providers.length === 0) {
        const loadingChip = document.createElement('span');
        loadingChip.className = 'text-[11px] font-semibold text-[var(--text-muted)]';
        loadingChip.textContent = 'Memeriksa status provider...';
        leftGroup.appendChild(loadingChip);
      } else {
        providers.forEach((p) => {
          const st = String(p?.status || '').toLowerCase();
          const ok = p?.configured === true && st === 'ok';
          const notCfg = st === 'not_configured' || p?.configured === false;
          const chip = document.createElement('span');
          chip.className = ok
            ? 'inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-[var(--border-ink)] bg-[#dcfce7] text-[#14532d] text-[11px] font-extrabold'
            : notCfg
              ? 'inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-[var(--border-ink)]/35 bg-[var(--bg-surface-muted)] text-[var(--text-muted)] text-[11px] font-bold'
              : 'inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-[var(--border-ink)] bg-[var(--pop-butter)] text-[#111111] text-[11px] font-extrabold';

          const statusWord = ok ? 'Aktif' : notCfg ? 'Belum Dikonfigurasi' : 'Terganggu';
          chip.textContent = `${p.name || formatProviderLabel(p.id)} · ${statusWord}`;
          leftGroup.appendChild(chip);
        });
      }

      const rightNote = document.createElement('span');
      rightNote.className = 'text-[11px] font-bold text-[var(--text-muted)]';
      rightNote.textContent = 'Katalog aman & terverifikasi';

      statusBarHost.append(leftGroup, rightNote);
    }

    function renderTabs() {
      tabBar.innerHTML = '';
      TABS.forEach((tab) => {
        const active = state.activeTab === tab.id;
        const b = document.createElement('button');
        b.type = 'button';
        b.className = active
          ? 'trove-btn trove-btn-blue !min-h-[38px] !py-1.5 !px-3.5 text-xs whitespace-nowrap shrink-0'
          : 'trove-btn trove-btn-secondary !min-h-[38px] !py-1.5 !px-3.5 text-xs whitespace-nowrap shrink-0';
        b.appendChild(createIcon(tab.icon, 14));
        const lbl = document.createElement('span');
        lbl.textContent = tab.label;
        b.appendChild(lbl);
        b.addEventListener('click', () => switchTab(tab.id));
        tabBar.appendChild(b);
      });
    }

    topCard.append(searchForm, statusBarHost, tabBar);

    const searchHost = document.createElement('div');
    const subsHost = document.createElement('div');
    const viewHost = document.createElement('div');
    const genreStripHost = document.createElement('div');
    const recentHost = document.createElement('div');
    const disclaimerHost = document.createElement('div');

    wrap.append(topCard, searchHost, subsHost, viewHost, genreStripHost, recentHost, disclaimerHost);

    function renderSubscriptionsStrip() {
      subsHost.innerHTML = '';
      const subs = getAnimeSubscriptionList();
      if (subs.length === 0 || state.searchQuery.trim()) return;

      const sec = document.createElement('section');
      sec.className = 'flex flex-col gap-3';
      const head = document.createElement('div');
      head.className = 'flex items-center gap-2';
      head.appendChild(createIcon('bell', 18, 'text-[var(--pop-blue)]'));
      const h2 = document.createElement('h2');
      h2.className = 'text-base sm:text-lg font-extrabold text-[var(--text-primary)]';
      h2.textContent = `Langganan Saya (${subs.length})`;
      head.appendChild(h2);
      sec.appendChild(head);

      const grid = document.createElement('div');
      grid.className = 'grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-5';
      subs.slice(0, 8).forEach((m) => {
        grid.appendChild(createAnimeCard(m, (item, route) => goToAnime(route)));
      });
      sec.appendChild(grid);
      subsHost.appendChild(sec);
    }

    function createFeaturedSection(items) {
      if (!Array.isArray(items) || items.length === 0) return null;
      const featured =
        items.find((item) => pickAnimePoster(item) && pickAnimeSynopsis(item)) || items[0];
      if (!featured) return null;

      const route = resolveAnimeRecordRoute(featured);
      const title = pickAnimeTitle(featured);
      const synopsis = sanitizeAnimeDescriptionToParagraphs(pickAnimeSynopsis(featured))[0] || '';
      const score10 = pickAnimeScoreOutOfTen(featured);
      const epCount = pickAnimeEpisodeCount(featured);

      const box = document.createElement('section');
      box.className =
        'trove-anime-hero rounded-2xl p-4 sm:p-6 grid grid-cols-1 sm:grid-cols-[150px_1fr] md:grid-cols-[175px_1fr] gap-4 sm:gap-5 items-center';

      const posterCol = document.createElement('div');
      posterCol.className = 'w-36 sm:w-full mx-auto sm:mx-0';
      posterCol.appendChild(createAnimeCover(featured, title, 'aspect-[3/4]'));

      const infoCol = document.createElement('div');
      infoCol.className = 'min-w-0 flex flex-col gap-2.5';

      const topTagRow = document.createElement('div');
      topTagRow.className = 'flex flex-wrap items-center gap-2';

      const featBadge = document.createElement('span');
      featBadge.className =
        'px-2.5 py-0.5 rounded-md border border-white/40 bg-[var(--pop-blue)] text-white text-[11px] font-extrabold uppercase tracking-wide';
      featBadge.textContent = 'Anime Pilihan Trending';
      topTagRow.appendChild(featBadge);

      route.sourceProviders.forEach((p) => {
        const sp = document.createElement('span');
        sp.className = 'trove-anime-hero-chip';
        sp.textContent = formatProviderLabel(p);
        topTagRow.appendChild(sp);
      });

      const h2 = document.createElement('h2');
      h2.className = 'text-xl sm:text-2xl font-extrabold text-white leading-tight';
      h2.textContent = title;

      const metaRow = document.createElement('div');
      metaRow.className = 'flex flex-wrap items-center gap-2 text-xs font-bold text-slate-200';
      if (score10) {
        const sc = document.createElement('span');
        sc.className =
          'inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white text-[#111111] font-extrabold tabular-nums';
        sc.appendChild(createIcon('star', 12, 'text-[var(--pop-blue)]'));
        const t = document.createElement('span');
        t.textContent = score10;
        sc.appendChild(t);
        metaRow.appendChild(sc);
      }
      if (featured.format) {
        const f = document.createElement('span');
        f.className = 'trove-anime-hero-chip';
        f.textContent = formatAnimeFormat(featured.format);
        metaRow.appendChild(f);
      }
      if (epCount) {
        const e = document.createElement('span');
        e.className = 'trove-anime-hero-chip';
        e.textContent = `${epCount} Episode`;
        metaRow.appendChild(e);
      }
      if (featured.seasonYear) {
        const y = document.createElement('span');
        y.className = 'trove-anime-hero-chip';
        y.textContent = formatAnimeSeason(featured.season, featured.seasonYear);
        metaRow.appendChild(y);
      }

      infoCol.append(topTagRow, h2);
      if (metaRow.children.length > 0) infoCol.appendChild(metaRow);

      if (synopsis) {
        const synP = document.createElement('p');
        synP.className = 'text-xs sm:text-sm text-slate-300 line-clamp-3 leading-relaxed';
        synP.textContent = synopsis;
        infoCol.appendChild(synP);
      }

      const btnRow = document.createElement('div');
      btnRow.className = 'flex flex-wrap items-center gap-2.5 pt-1';

      const detailBtn = document.createElement('button');
      detailBtn.type = 'button';
      detailBtn.className = 'trove-btn trove-anime-cta-primary !min-h-[42px] text-xs sm:text-sm';
      detailBtn.appendChild(createIcon('play', 15));
      const dTxt = document.createElement('span');
      dTxt.textContent = 'Lihat Detail & Video';
      detailBtn.appendChild(dTxt);
      detailBtn.addEventListener('click', () => goToAnime(route));

      const subBtn = document.createElement('button');
      subBtn.type = 'button';
      const syncBtn = () => {
        const subbed = isAnimeSubscribed(featured);
        subBtn.className = subbed
          ? 'trove-btn !min-h-[42px] text-xs sm:text-sm bg-[var(--pop-yellow)] text-[#111111]'
          : 'trove-btn !min-h-[42px] text-xs sm:text-sm bg-white/15 hover:bg-white/25 text-white border-white/30';
        subBtn.innerHTML = '';
        subBtn.appendChild(createIcon(subbed ? 'check' : 'bell', 15));
        const l = document.createElement('span');
        l.textContent = subbed ? 'Mengikuti' : 'Subscribe';
        subBtn.appendChild(l);
      };
      syncBtn();
      subBtn.addEventListener('click', () => {
        const nxt = toggleAnimeSubscription(featured);
        syncBtn();
        renderSubscriptionsStrip();
        showToast?.(nxt ? `Mengikuti "${title}"` : `Berhenti mengikuti "${title}"`);
      });

      btnRow.append(detailBtn, subBtn);
      infoCol.appendChild(btnRow);
      box.append(posterCol, infoCol);
      return box;
    }

    function renderSearchSection() {
      searchHost.innerHTML = '';
      const q = state.searchQuery.trim();
      if (!q) {
        viewHost.classList.remove('hidden');
        renderSubscriptionsStrip();
        return;
      }
      viewHost.classList.add('hidden');
      subsHost.innerHTML = '';

      const sec = document.createElement('section');
      sec.className = 'flex flex-col gap-3.5';

      const head = document.createElement('div');
      head.className = 'flex flex-wrap items-center justify-between gap-2';
      const titleWrap = document.createElement('div');
      const h2 = document.createElement('h2');
      h2.className = 'text-lg sm:text-xl font-extrabold text-[var(--text-primary)]';
      h2.textContent = `Hasil Pencarian "${q}"`;
      const sub = document.createElement('p');
      sub.className = 'text-xs font-semibold text-[var(--text-muted)] mt-0.5';
      const activeSearchProvs = (state.searchProviders || [])
        .filter((p) => String(p?.status || '').toLowerCase() === 'ok')
        .map((p) => formatProviderLabel(p.id));
      sub.textContent =
        activeSearchProvs.length > 0
          ? `Digabungkan dari: ${activeSearchProvs.join(' & ')}`
          : 'Pencarian katalog multi-provider';
      titleWrap.append(h2, sub);

      const closeBtn = document.createElement('button');
      closeBtn.type = 'button';
      closeBtn.className = 'trove-btn trove-btn-secondary !min-h-[38px] !py-1.5 !px-3 text-xs';
      closeBtn.textContent = 'Tutup Pencarian';
      closeBtn.addEventListener('click', clearSearch);
      head.append(titleWrap, closeBtn);
      sec.appendChild(head);

      if (state.searchLoading) {
        sec.appendChild(createSkeletonGrid(8));
        searchHost.appendChild(sec);
        return;
      }

      if (state.searchError) {
        sec.appendChild(
          createErrorCard('Pencarian Anime Gagal', state.searchError, () =>
            runSearch(state.searchQuery, state.searchPage, true)
          )
        );
        searchHost.appendChild(sec);
        return;
      }

      if (state.searchDegraded) {
        const failedNames = (state.searchProviders || [])
          .filter((p) => {
            const st = String(p?.status || '').toLowerCase();
            return st !== 'ok' && st !== 'not_configured';
          })
          .map((p) => formatProviderLabel(p.id));
        sec.appendChild(
          createDegradedWarningBanner(
            failedNames.length > 0
              ? `Sebagian penyedia (${failedNames.join(', ')}) sedang gangguan sementara. Menampilkan hasil dari penyedia yang aktif.`
              : 'Sebagian penyedia sedang gangguan sementara. Menampilkan hasil yang berhasil dimuat.'
          )
        );
      }

      if (state.searchResults.length === 0) {
        const empty = document.createElement('div');
        empty.className =
          'trove-surface-sm rounded-2xl p-6 text-center flex flex-col items-center gap-2.5';
        empty.appendChild(createIcon('search', 26, 'text-[var(--text-muted)]'));
        const t = document.createElement('h3');
        t.className = 'text-base font-extrabold text-[var(--text-primary)]';
        t.textContent = `Anime "${q}" tidak ditemukan`;
        const d = document.createElement('p');
        d.className = 'text-xs sm:text-sm text-[var(--text-secondary)]';
        d.textContent = 'Coba kata kunci lain atau jelajahi tab Trending, Video Resmi, dan Filter.';
        empty.append(t, d);
        sec.appendChild(empty);
        searchHost.appendChild(sec);
        return;
      }

      const grid = document.createElement('div');
      grid.className = 'grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-5';
      state.searchResults.forEach((m) => {
        grid.appendChild(createAnimeCard(m, (item, route) => goToAnime(route)));
      });
      sec.appendChild(grid);

      if (state.searchPage > 1 || state.searchHasNextPage) {
        sec.appendChild(
          createPaginationBar({
            currentPage: state.searchPage,
            hasNextPage: Boolean(state.searchHasNextPage),
            loading: state.searchLoading,
            onPageChange: (nextPage) => runSearch(state.searchQuery, nextPage, false),
          })
        );
      }

      searchHost.appendChild(sec);
    }

    function renderGridTab({
      title,
      subtitle,
      loading,
      error,
      results,
      pageInfo,
      page,
      onRetry,
      onPageChange,
      extraControls,
      degradedWarning,
      showPagination = true,
      topSection = null,
      bottomSection = null,
    }) {
      const sec = document.createElement('section');
      sec.className = 'flex flex-col gap-4';

      if (topSection) sec.appendChild(topSection);

      const head = document.createElement('div');
      head.className = 'flex flex-wrap items-center justify-between gap-3';
      const titleBox = document.createElement('div');
      const h2 = document.createElement('h2');
      h2.className = 'text-lg sm:text-xl font-extrabold text-[var(--text-primary)]';
      h2.textContent = title;
      titleBox.appendChild(h2);
      if (subtitle) {
        const subP = document.createElement('p');
        subP.className = 'text-xs text-[var(--text-muted)] font-semibold mt-0.5';
        subP.textContent = subtitle;
        titleBox.appendChild(subP);
      }
      head.appendChild(titleBox);
      if (extraControls) head.appendChild(extraControls);
      sec.appendChild(head);

      if (degradedWarning) {
        sec.appendChild(createDegradedWarningBanner(degradedWarning));
      }

      if (loading) {
        sec.appendChild(createSkeletonGrid(8));
        return sec;
      }
      if (error) {
        sec.appendChild(createErrorCard(`Gagal Memuat ${title}`, error, onRetry));
        return sec;
      }
      if (!results || results.length === 0) {
        sec.appendChild(
          createErrorCard(
            'Tidak Ada Anime yang Cocok',
            'Tidak ada hasil yang ditemukan untuk filter atau halaman ini.',
            onRetry
          )
        );
        return sec;
      }

      const grid = document.createElement('div');
      grid.className = 'grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-5';
      results.forEach((m) => {
        grid.appendChild(createAnimeCard(m, (item, route) => goToAnime(route)));
      });
      sec.appendChild(grid);

      if (showPagination && onPageChange) {
        sec.appendChild(
          createPaginationBar({
            currentPage: pageInfo?.currentPage || page,
            hasNextPage: Boolean(pageInfo?.hasNextPage),
            loading,
            onPageChange,
          })
        );
      }

      if (bottomSection) sec.appendChild(bottomSection);

      return sec;
    }

    function renderVideosTab() {
      const sec = document.createElement('section');
      sec.className = 'flex flex-col gap-4';

      const head = document.createElement('div');
      head.className = 'flex flex-col sm:flex-row sm:items-center justify-between gap-3';

      const titleBox = document.createElement('div');
      const h2 = document.createElement('h2');
      h2.className = 'text-lg sm:text-xl font-extrabold text-[var(--text-primary)]';
      h2.textContent = state.ytQuery.trim()
        ? `Video Resmi "${state.ytQuery.trim()}"`
        : 'Video Resmi Anime (YouTube Distributor)';
      const sub = document.createElement('p');
      sub.className = 'text-xs text-[var(--text-muted)] font-semibold mt-0.5';
      sub.textContent =
        'Muse Indonesia & Ani-One Indonesia · Putar langsung via YouTube IFrame Player API';
      titleBox.append(h2, sub);

      const ytForm = document.createElement('form');
      ytForm.className = 'flex items-center gap-2 w-full sm:w-auto';
      const ytInput = document.createElement('input');
      ytInput.type = 'search';
      ytInput.value = state.ytQuery;
      ytInput.placeholder = 'Cari video resmi (misal: Black Clover)...';
      ytInput.className = 'trove-input w-full sm:w-64 !min-h-[38px] !py-1.5 text-xs font-semibold';
      const ytBtn = document.createElement('button');
      ytBtn.type = 'submit';
      ytBtn.className = 'trove-btn trove-btn-blue !min-h-[38px] !py-1.5 !px-3 text-xs shrink-0';
      ytBtn.appendChild(createIcon('search', 14));
      const yLbl = document.createElement('span');
      yLbl.textContent = 'Cari';
      ytBtn.appendChild(yLbl);
      ytForm.append(ytInput, ytBtn);

      ytInput.addEventListener('input', () => {
        const val = ytInput.value;
        state.ytQuery = val;
        animeSessionState.youtubeQuery = val;
        if (ytDebounce) clearTimeout(ytDebounce);
        ytDebounce = setTimeout(() => {
          loadYoutubeVideos(val, false);
        }, 420);
      });

      ytForm.addEventListener('submit', (e) => {
        e.preventDefault();
        if (ytDebounce) clearTimeout(ytDebounce);
        loadYoutubeVideos(ytInput.value, true);
      });

      head.append(titleBox, ytForm);
      sec.appendChild(head);

      // Notice keterbatasan RSS publik distributor
      const rssNotice = document.createElement('div');
      rssNotice.className =
        'rounded-xl border-2 border-[var(--border-ink)] bg-[var(--pop-blue-soft)] px-3.5 py-2.5 flex items-start sm:items-center gap-2 text-xs font-bold text-[var(--text-primary)]';
      rssNotice.appendChild(createIcon('info', 16, 'text-[var(--pop-blue)] shrink-0 mt-0.5 sm:mt-0'));
      const rssTxt = document.createElement('span');
      rssTxt.textContent =
        state.ytWarning ||
        'Sumber video menggunakan feed RSS publik kanal distributor resmi (Muse Indonesia & Ani-One Indonesia). Jika suatu video tidak mengizinkan embed atau dibatasi wilayah, gunakan tombol "Tonton di YouTube".';
      rssNotice.appendChild(rssTxt);
      sec.appendChild(rssNotice);

      // Player stage (hidden until video clicked)
      sec.appendChild(ytTabPlayer.element);

      if (state.ytLoading) {
        sec.appendChild(createSkeletonGrid(8));
        return sec;
      }

      if (state.ytError) {
        sec.appendChild(
          createErrorCard('Gagal Memuat Video Resmi', state.ytError, () =>
            loadYoutubeVideos(state.ytQuery, true)
          )
        );
        return sec;
      }

      if (!state.ytVideos || state.ytVideos.length === 0) {
        sec.appendChild(
          createErrorCard(
            'Video Resmi Tidak Ditemukan',
            state.ytQuery.trim()
              ? `Tidak ada video unggahan terbaru di feed RSS Muse Indonesia / Ani-One yang cocok dengan "${state.ytQuery.trim()}".`
              : 'Feed RSS video resmi sedang kosong.',
            () => loadYoutubeVideos('', true)
          )
        );
        return sec;
      }

      const grid = document.createElement('div');
      grid.className = 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-4';
      state.ytVideos.forEach((vid) => {
        grid.appendChild(
          createOfficialVideoCard(
            vid,
            (v) => {
              state.ytActiveVideoId = v.videoId;
              ytTabPlayer.playVideo(v);
              ytTabPlayer.element.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
            },
            state.ytActiveVideoId
          )
        );
      });
      sec.appendChild(grid);
      return sec;
    }

    function renderBrowseTab() {
      const sec = document.createElement('section');
      sec.className = 'flex flex-col gap-4';

      const filterBox = document.createElement('form');
      filterBox.className = 'trove-surface-sm rounded-2xl p-4 sm:p-5 flex flex-col gap-4';

      const fHead = document.createElement('div');
      fHead.className = 'flex items-center justify-between gap-2 flex-wrap';
      const fTitle = document.createElement('h2');
      fTitle.className = 'text-base sm:text-lg font-extrabold text-[var(--text-primary)]';
      fTitle.textContent = 'Filter Katalog Anime (AniList)';
      fHead.appendChild(fTitle);

      const controlsGrid = document.createElement('div');
      controlsGrid.className = 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3';

      const wrapField = (label, el) => {
        const d = document.createElement('div');
        d.className = 'flex flex-col gap-1';
        const l = document.createElement('span');
        l.className = 'text-xs font-bold text-[var(--text-secondary)]';
        l.textContent = label;
        d.append(l, el);
        return d;
      };

      const genreOpts = [
        { value: '', label: 'Semua Genre' },
        ...state.genres.map((g) => ({ value: g, label: g })),
      ];
      const genreDd = createDropdown({
        ariaLabel: 'Pilih genre anime',
        options: genreOpts,
        value: state.filters.genre,
        onChange: (v) => {
          state.filters.genre = v || '';
        },
      });

      const seasonDd = createDropdown({
        ariaLabel: 'Pilih musim tayang',
        options: [
          { value: '', label: 'Semua Musim' },
          ...ANIME_SEASONS.map((s) => ({ value: s, label: SEASON_LABELS[s] || s })),
        ],
        value: state.filters.season,
        onChange: (v) => {
          state.filters.season = v || '';
        },
      });

      const yearNow = new Date().getFullYear() + 1;
      const yearOpts = [{ value: '', label: 'Semua Tahun' }];
      for (let y = yearNow; y >= 1980; y -= 1) {
        yearOpts.push({ value: String(y), label: String(y) });
      }
      const yearDd = createDropdown({
        ariaLabel: 'Pilih tahun rilis',
        options: yearOpts,
        value: String(state.filters.seasonYear || ''),
        onChange: (v) => {
          state.filters.seasonYear = v || '';
        },
      });

      const formatDd = createDropdown({
        ariaLabel: 'Pilih format anime',
        options: [
          { value: '', label: 'Semua Format' },
          ...ANIME_FORMATS.map((f) => ({ value: f, label: FORMAT_LABELS[f] || f })),
        ],
        value: state.filters.format,
        onChange: (v) => {
          state.filters.format = v || '';
        },
      });

      const statusDd = createDropdown({
        ariaLabel: 'Pilih status penayangan',
        options: [
          { value: '', label: 'Semua Status' },
          ...ANIME_STATUSES.map((s) => ({ value: s, label: STATUS_LABELS[s] || s })),
        ],
        value: state.filters.status,
        onChange: (v) => {
          state.filters.status = v || '';
        },
      });

      const sortDd = createDropdown({
        ariaLabel: 'Urutkan anime',
        options: ANIME_SORTS.map((s) => ({ value: s, label: SORT_LABELS[s] || s })),
        value: state.filters.sort || 'POPULARITY_DESC',
        onChange: (v) => {
          state.filters.sort = v || 'POPULARITY_DESC';
        },
      });

      controlsGrid.append(
        wrapField('Genre', genreDd),
        wrapField('Musim', seasonDd),
        wrapField('Tahun', yearDd),
        wrapField('Format', formatDd),
        wrapField('Status', statusDd),
        wrapField('Urutan', sortDd)
      );

      const btnRow = document.createElement('div');
      btnRow.className = 'flex items-center gap-2.5 flex-wrap pt-1';

      const applyBtn = document.createElement('button');
      applyBtn.type = 'submit';
      applyBtn.className = 'trove-btn trove-btn-blue text-xs sm:text-sm';
      applyBtn.appendChild(createIcon('sliders', 15));
      const aLbl = document.createElement('span');
      aLbl.textContent = 'Terapkan Filter';
      applyBtn.appendChild(aLbl);

      const resetBtn = document.createElement('button');
      resetBtn.type = 'button';
      resetBtn.className = 'trove-btn trove-btn-secondary text-xs sm:text-sm';
      resetBtn.textContent = 'Reset Filter';
      resetBtn.addEventListener('click', () => {
        state.filters = {
          genre: '',
          season: '',
          seasonYear: '',
          format: '',
          status: '',
          sort: 'POPULARITY_DESC',
        };
        animeSessionState.browseFilters = { ...state.filters };
        state.browsePage = 1;
        loadBrowse(true);
      });

      btnRow.append(applyBtn, resetBtn);
      filterBox.append(fHead, controlsGrid, btnRow);

      filterBox.addEventListener('submit', (e) => {
        e.preventDefault();
        animeSessionState.browseFilters = { ...state.filters };
        state.browsePage = 1;
        loadBrowse(true);
      });

      sec.appendChild(filterBox);

      sec.appendChild(
        renderGridTab({
          title: 'Hasil Jelajah Katalog',
          subtitle:
            [
              state.filters.genre,
              state.filters.season ? SEASON_LABELS[state.filters.season] : '',
              state.filters.seasonYear,
              state.filters.format ? FORMAT_LABELS[state.filters.format] : '',
              state.filters.status ? STATUS_LABELS[state.filters.status] : '',
            ]
              .filter(Boolean)
              .join(' · ') || 'Menampilkan katalog sesuai urutan pilihan',
          loading: state.browseLoading,
          error: state.browseError,
          results: state.browseResults,
          pageInfo: state.browsePageInfo,
          page: state.browsePage,
          onRetry: () => loadBrowse(true),
          onPageChange: (nextPage) => {
            state.browsePage = nextPage;
            loadBrowse(false);
          },
        })
      );

      return sec;
    }

    function renderAiringTab() {
      const sec = document.createElement('section');
      sec.className = 'flex flex-col gap-4';

      const head = document.createElement('div');
      head.className = 'flex flex-wrap items-center justify-between gap-2.5';
      const titleBox = document.createElement('div');
      const h2 = document.createElement('h2');
      h2.className = 'text-lg sm:text-xl font-extrabold text-[var(--text-primary)]';
      h2.textContent = 'Jadwal Tayang Anime Terbaru';
      const sub = document.createElement('p');
      sub.className = 'text-xs text-[var(--text-muted)] font-semibold mt-0.5';
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Waktu Lokal';
      sub.textContent = `Ditampilkan sesuai zona waktu perangkat Anda (${tz}).`;
      titleBox.append(h2, sub);

      const refreshBtn = document.createElement('button');
      refreshBtn.type = 'button';
      refreshBtn.className = 'trove-btn trove-btn-secondary !min-h-[38px] !py-1.5 !px-3 text-xs';
      refreshBtn.appendChild(createIcon('refresh', 14));
      const rSpan = document.createElement('span');
      rSpan.textContent = 'Perbarui Jadwal';
      refreshBtn.appendChild(rSpan);
      refreshBtn.addEventListener('click', () => loadAiring(true));

      head.append(titleBox, refreshBtn);
      sec.appendChild(head);

      if (state.airingLoading) {
        const sk = document.createElement('div');
        sk.className = 'grid grid-cols-1 md:grid-cols-2 gap-3';
        for (let i = 0; i < 6; i += 1) {
          const item = document.createElement('div');
          item.className = 'h-24 rounded-xl trove-skeleton border border-[var(--border-ink)]/15';
          sk.appendChild(item);
        }
        sec.appendChild(sk);
        return sec;
      }

      if (state.airingError) {
        sec.appendChild(
          createErrorCard('Gagal Memuat Jadwal Tayang', state.airingError, () => loadAiring(true))
        );
        return sec;
      }

      if (!state.airingResults || state.airingResults.length === 0) {
        sec.appendChild(
          createErrorCard(
            'Jadwal Tayang Tidak Tersedia',
            'Belum ada jadwal tayang aktif dari AniList untuk rentang waktu saat ini.',
            () => loadAiring(true)
          )
        );
        return sec;
      }

      const grid = document.createElement('div');
      grid.className = 'grid grid-cols-1 md:grid-cols-2 gap-3.5';

      state.airingResults.forEach((slot) => {
        const media = slot?.media;
        if (!media) return;
        const title = pickAnimeTitle(media);

        const card = document.createElement('button');
        card.type = 'button';
        card.className = 'trove-list-card p-3.5 flex items-center gap-3.5 text-left cursor-pointer';
        card.addEventListener('click', () => goToAnime({ provider: 'anilist', id: String(media.id) }));

        const thumbWrap = createAnimeCover(media.coverImage, title, 'w-16 h-22 aspect-[3/4]');
        thumbWrap.classList.remove('w-full');
        thumbWrap.classList.add('w-16', 'shrink-0');

        const info = document.createElement('div');
        info.className = 'min-w-0 flex-1 flex flex-col gap-1';

        const epLine = document.createElement('p');
        epLine.className =
          'text-[11px] font-extrabold text-[var(--pop-blue)] dark:text-[#93c5fd] tabular-nums';
        const epLabel = typeof slot.episode === 'number' ? `Episode ${slot.episode}` : 'Jadwal Episode';
        const fmt = formatAnimeFormat(media.format);
        epLine.textContent = [epLabel, fmt].filter(Boolean).join(' · ');

        const h3 = document.createElement('h3');
        h3.className = 'text-sm sm:text-base font-extrabold text-[var(--text-primary)] line-clamp-2';
        h3.textContent = title;

        const timeP = document.createElement('p');
        timeP.className = 'text-xs font-semibold text-[var(--text-secondary)] tabular-nums';
        const localTime = formatLocalAiringTime(slot.airingAt);
        const cd = formatCountdown(slot.airingAt, slot.timeUntilAiring);
        timeP.textContent = localTime
          ? `${localTime}${cd ? ` · ${cd}` : ''}`
          : 'Waktu tayang belum diketahui';

        info.append(epLine, h3, timeP);
        card.append(thumbWrap, info);
        grid.appendChild(card);
      });

      sec.appendChild(grid);
      return sec;
    }

    function createTrendingOfficialVideosPreview() {
      if (!state.ytVideos || state.ytVideos.length === 0) return null;
      const box = document.createElement('section');
      box.className = 'trove-surface-sm rounded-2xl p-4 sm:p-5 flex flex-col gap-3.5 mt-2';

      const head = document.createElement('div');
      head.className = 'flex flex-wrap items-center justify-between gap-2';
      const titleWrap = document.createElement('div');
      const h3 = document.createElement('h3');
      h3.className = 'text-base sm:text-lg font-extrabold text-[var(--text-primary)]';
      h3.textContent = 'Video Resmi Terbaru (YouTube)';
      const sub = document.createElement('p');
      sub.className = 'text-xs text-[var(--text-muted)] font-semibold';
      sub.textContent = 'Muse Indonesia & Ani-One Indonesia — tonton langsung di TROVE';
      titleWrap.append(h3, sub);

      const seeAllBtn = document.createElement('button');
      seeAllBtn.type = 'button';
      seeAllBtn.className = 'trove-btn trove-btn-blue !min-h-[36px] !py-1 !px-3 text-xs';
      seeAllBtn.appendChild(createIcon('play', 13));
      const sTxt = document.createElement('span');
      sTxt.textContent = 'Lihat Semua Video';
      seeAllBtn.appendChild(sTxt);
      seeAllBtn.addEventListener('click', () => switchTab('videos'));

      head.append(titleWrap, seeAllBtn);
      box.appendChild(head);

      const grid = document.createElement('div');
      grid.className = 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3';
      state.ytVideos.slice(0, 4).forEach((vid) => {
        grid.appendChild(
          createOfficialVideoCard(
            vid,
            (v) => {
              state.ytActiveVideoId = v.videoId;
              switchTab('videos');
              ytTabPlayer.playVideo(v);
            },
            state.ytActiveVideoId
          )
        );
      });
      box.appendChild(grid);
      return box;
    }

    function renderActiveTabView() {
      viewHost.innerHTML = '';

      if (state.activeTab === 'trending') {
        const refBtn = document.createElement('button');
        refBtn.type = 'button';
        refBtn.className = 'trove-btn trove-btn-secondary !min-h-[38px] !py-1.5 !px-3 text-xs';
        refBtn.appendChild(createIcon('refresh', 14));
        const rTxt = document.createElement('span');
        rTxt.textContent = 'Muat Ulang';
        refBtn.appendChild(rTxt);
        refBtn.addEventListener('click', () => loadTrending(true));

        const degradedNames = (state.trendingProviders || [])
          .filter((p) => {
            const st = String(p?.status || '').toLowerCase();
            return st !== 'ok' && st !== 'not_configured';
          })
          .map((p) => formatProviderLabel(p.id));

        const trendingSection = renderGridTab({
          title: 'Anime Trending Multi-Provider',
          subtitle: 'Katalog tren gabungan langsung dari AniList & Kitsu',
          loading: state.trendingLoading,
          error: state.trendingError,
          results: state.trendingResults,
          showPagination: false,
          onRetry: () => loadTrending(true),
          extraControls: refBtn,
          degradedWarning: state.trendingDegraded
            ? degradedNames.length > 0
              ? `Sebagian penyedia (${degradedNames.join(', ')}) sedang gangguan sementara. Menampilkan hasil dari sumber yang aktif.`
              : 'Sebagian penyedia trending sedang gangguan sementara.'
            : '',
          topSection: !state.trendingLoading ? createFeaturedSection(state.trendingResults) : null,
          bottomSection: !state.trendingLoading ? createTrendingOfficialVideosPreview() : null,
        });
        viewHost.appendChild(trendingSection);
      } else if (state.activeTab === 'videos') {
        viewHost.appendChild(renderVideosTab());
      } else if (state.activeTab === 'popular') {
        viewHost.appendChild(
          renderGridTab({
            title: 'Anime Paling Populer',
            subtitle: 'Diurutkan berdasarkan popularitas tertinggi di AniList',
            loading: state.popularLoading,
            error: state.popularError,
            results: state.popularResults,
            pageInfo: state.popularPageInfo,
            page: state.popularPage,
            onRetry: () => loadPopular(true),
            onPageChange: (nextPage) => {
              state.popularPage = nextPage;
              loadPopular(false);
            },
          })
        );
      } else if (state.activeTab === 'seasonal') {
        const sznControls = document.createElement('div');
        sznControls.className = 'flex items-center gap-2 flex-wrap';
        const sznDd = createDropdown({
          ariaLabel: 'Pilih musim',
          className: 'w-36',
          options: ANIME_SEASONS.map((s) => ({ value: s, label: SEASON_LABELS[s] || s })),
          value: state.seasonalPick,
          onChange: (v) => {
            state.seasonalPick = v || curSeason.season;
            state.seasonalPage = 1;
            loadSeasonal(true);
          },
        });
        const yNow = new Date().getFullYear() + 1;
        const yrOpts = [];
        for (let y = yNow; y >= 1995; y -= 1) yrOpts.push({ value: String(y), label: String(y) });
        const yrDd = createDropdown({
          ariaLabel: 'Pilih tahun musim',
          className: 'w-28',
          options: yrOpts,
          value: String(state.seasonalYearPick),
          onChange: (v) => {
            state.seasonalYearPick = Number(v) || curSeason.seasonYear;
            state.seasonalPage = 1;
            loadSeasonal(true);
          },
        });
        sznControls.append(sznDd, yrDd);

        viewHost.appendChild(
          renderGridTab({
            title: `Anime Musim ${SEASON_LABELS[state.seasonalPick] || state.seasonalPick} ${state.seasonalYearPick}`,
            subtitle: 'Katalog musiman langsung dari AniList',
            loading: state.seasonalLoading,
            error: state.seasonalError,
            results: state.seasonalResults,
            pageInfo: state.seasonalPageInfo,
            page: state.seasonalPage,
            onRetry: () => loadSeasonal(true),
            onPageChange: (nextPage) => {
              state.seasonalPage = nextPage;
              loadSeasonal(false);
            },
            extraControls: sznControls,
          })
        );
      } else if (state.activeTab === 'browse') {
        viewHost.appendChild(renderBrowseTab());
      } else if (state.activeTab === 'airing') {
        viewHost.appendChild(renderAiringTab());
      }
    }

    function renderGenreStrip() {
      genreStripHost.innerHTML = '';
      if (!state.genres || state.genres.length === 0) return;

      const box = document.createElement('section');
      box.className = 'trove-surface-sm rounded-2xl p-4 sm:p-5 flex flex-col gap-3';

      const h3 = document.createElement('h3');
      h3.className = 'text-base font-extrabold text-[var(--text-primary)]';
      h3.textContent = 'Jelajahi Berdasarkan Genre';

      const btnGrid = document.createElement('div');
      btnGrid.className = 'flex flex-wrap gap-2';

      state.genres.forEach((genre) => {
        const b = document.createElement('button');
        b.type = 'button';
        const isSelected = state.activeTab === 'browse' && state.filters.genre === genre;
        b.className = isSelected
          ? 'trove-btn trove-btn-blue !min-h-[36px] !py-1 !px-3 text-xs'
          : 'trove-btn trove-btn-secondary !min-h-[36px] !py-1 !px-3 text-xs';
        b.textContent = genre;
        b.addEventListener('click', () => {
          state.filters.genre = genre;
          animeSessionState.browseFilters = { ...state.filters };
          state.browsePage = 1;
          clearSearch();
          switchTab('browse', true);
        });
        btnGrid.appendChild(b);
      });

      box.append(h3, btnGrid);
      genreStripHost.appendChild(box);
    }

    function renderRecentDiscovered() {
      recentHost.innerHTML = '';
      const ids = animeSessionState.discoveredIds || [];
      if (ids.length === 0) return;

      const items = ids
        .map((id) => animeSessionState.discoveredItems.get(id))
        .filter(Boolean)
        .slice(0, 4);
      if (items.length === 0) return;

      const sec = document.createElement('section');
      sec.className = 'flex flex-col gap-3';

      const h3 = document.createElement('h3');
      h3.className = 'text-base sm:text-lg font-extrabold text-[var(--text-primary)]';
      h3.textContent = 'Ditemukan di Katalog Sesi Ini';

      const grid = document.createElement('div');
      grid.className = 'grid grid-cols-2 sm:grid-cols-4 gap-3.5';
      items.forEach((m) => {
        grid.appendChild(createAnimeCard(m, (item, route) => goToAnime(route)));
      });

      sec.append(h3, grid);
      recentHost.appendChild(sec);
    }

    function clearSearch() {
      if (debounceTimer) clearTimeout(debounceTimer);
      if (searchAbort) searchAbort.abort();
      searchSeq += 1;
      state.searchQuery = '';
      state.searchResults = [];
      state.searchProviders = [];
      state.searchHasNextPage = false;
      state.searchDegraded = false;
      state.searchPage = 1;
      state.searchError = '';
      state.searchLoading = false;
      searchInput.value = '';
      clearBtn.classList.add('hidden');
      clearBtn.classList.remove('flex');
      animeSessionState.searchQuery = '';
      animeSessionState.searchResults = [];
      animeSessionState.searchProviders = [];
      animeSessionState.searchHasNextPage = false;
      animeSessionState.searchDegraded = false;
      animeSessionState.searchPage = 1;
      renderSearchSection();
    }

    async function runSearch(rawQuery, page = 1, force = false) {
      const q = String(rawQuery || '').trim();
      if (!q) {
        clearSearch();
        return;
      }

      if (searchAbort) searchAbort.abort();
      searchAbort = makeController();
      const mySeq = ++searchSeq;

      state.searchQuery = q;
      state.searchPage = page;
      state.searchLoading = true;
      state.searchError = '';
      animeSessionState.searchQuery = q;
      animeSessionState.searchPage = page;
      renderSearchSection();

      try {
        const res = await searchDiscoverAnime({
          q,
          page,
          perPage: 20,
          force,
          signal: searchAbort.signal,
        });
        if (disposed || mySeq !== searchSeq) return;
        state.searchResults = res.results || [];
        state.searchProviders = res.providers || [];
        state.searchHasNextPage = Boolean(res.hasNextPage);
        state.searchDegraded = Boolean(res.degraded);
        state.searchLoading = false;
        animeSessionState.searchResults = [...state.searchResults];
        animeSessionState.searchProviders = [...state.searchProviders];
        animeSessionState.searchHasNextPage = state.searchHasNextPage;
        animeSessionState.searchDegraded = state.searchDegraded;
        renderSearchSection();
        renderRecentDiscovered();
      } catch (err) {
        if (disposed || mySeq !== searchSeq || (err instanceof Error && err.name === 'AbortError')) {
          return;
        }
        state.searchLoading = false;
        state.searchError = err instanceof Error ? err.message : 'Gagal mencari anime.';
        renderSearchSection();
      }
    }

    async function loadTrending(force = false) {
      const ctrl = makeController();
      state.trendingLoading = true;
      state.trendingError = '';
      renderActiveTabView();
      try {
        const res = await fetchDiscoverTrending({
          perPage: 20,
          force,
          signal: ctrl.signal,
        });
        if (disposed) return;
        state.trendingResults = res.results || [];
        state.trendingProviders = res.providers || [];
        state.trendingDegraded = Boolean(res.degraded);
        state.trendingLoading = false;
        renderActiveTabView();
        renderRecentDiscovered();
      } catch (err) {
        if (disposed || (err instanceof Error && err.name === 'AbortError')) return;
        state.trendingLoading = false;
        state.trendingError = err instanceof Error ? err.message : 'Gagal memuat anime trending.';
        renderActiveTabView();
      }
    }

    async function loadYoutubeVideos(rawQuery = state.ytQuery, force = false) {
      if (ytAbort) ytAbort.abort();
      ytAbort = makeController();
      const mySeq = ++ytSearchSeq;
      const q = String(rawQuery || '').trim();

      state.ytLoading = true;
      state.ytError = '';
      if (state.activeTab === 'videos') renderActiveTabView();

      try {
        const res = q
          ? await searchYoutubeVideos({ q, limit: 12, force, signal: ytAbort.signal })
          : await fetchYoutubeLatest({ limit: 20, force, signal: ytAbort.signal });
        if (disposed || mySeq !== ytSearchSeq) return;
        state.ytVideos = Array.isArray(res?.results) ? res.results : [];
        state.ytChannels = Array.isArray(res?.channels) ? res.channels : [];
        state.ytWarning = res?.warning || '';
        state.ytLoaded = true;
        state.ytLoading = false;
        if (state.activeTab === 'videos' || state.activeTab === 'trending') {
          renderActiveTabView();
        }
      } catch (err) {
        if (disposed || mySeq !== ytSearchSeq || (err instanceof Error && err.name === 'AbortError')) {
          return;
        }
        state.ytLoading = false;
        state.ytError = err instanceof Error ? err.message : 'Gagal memuat video YouTube resmi.';
        if (state.activeTab === 'videos') renderActiveTabView();
      }
    }

    async function loadPopular(force = false) {
      const ctrl = makeController();
      state.popularLoading = true;
      state.popularError = '';
      renderActiveTabView();
      try {
        const res = await browseAnime(
          { sort: 'POPULARITY_DESC', page: state.popularPage, perPage: 20 },
          { force, signal: ctrl.signal }
        );
        if (disposed) return;
        state.popularResults = res.results || [];
        state.popularPageInfo = res.pageInfo || null;
        state.popularLoaded = true;
        state.popularLoading = false;
        renderActiveTabView();
      } catch (err) {
        if (disposed || (err instanceof Error && err.name === 'AbortError')) return;
        state.popularLoading = false;
        state.popularError = err instanceof Error ? err.message : 'Gagal memuat anime populer.';
        renderActiveTabView();
      }
    }

    async function loadSeasonal(force = false) {
      const ctrl = makeController();
      state.seasonalLoading = true;
      state.seasonalError = '';
      renderActiveTabView();
      try {
        const res = await browseAnime(
          {
            season: state.seasonalPick,
            seasonYear: state.seasonalYearPick,
            sort: 'POPULARITY_DESC',
            page: state.seasonalPage,
            perPage: 20,
          },
          { force, signal: ctrl.signal }
        );
        if (disposed) return;
        state.seasonalResults = res.results || [];
        state.seasonalPageInfo = res.pageInfo || null;
        state.seasonalLoaded = true;
        state.seasonalLoading = false;
        renderActiveTabView();
      } catch (err) {
        if (disposed || (err instanceof Error && err.name === 'AbortError')) return;
        state.seasonalLoading = false;
        state.seasonalError = err instanceof Error ? err.message : 'Gagal memuat anime musiman.';
        renderActiveTabView();
      }
    }

    async function loadBrowse(force = false) {
      const ctrl = makeController();
      state.browseLoading = true;
      state.browseError = '';
      renderActiveTabView();
      try {
        const res = await browseAnime(
          { ...state.filters, page: state.browsePage, perPage: 20 },
          { force, signal: ctrl.signal }
        );
        if (disposed) return;
        state.browseResults = res.results || [];
        state.browsePageInfo = res.pageInfo || null;
        state.browseLoaded = true;
        state.browseLoading = false;
        renderActiveTabView();
      } catch (err) {
        if (disposed || (err instanceof Error && err.name === 'AbortError')) return;
        state.browseLoading = false;
        state.browseError = err instanceof Error ? err.message : 'Gagal menerapkan filter anime.';
        renderActiveTabView();
      }
    }

    async function loadAiring(force = false) {
      const ctrl = makeController();
      state.airingLoading = true;
      state.airingError = '';
      renderActiveTabView();
      try {
        const res = await fetchAnimeAiring({ force, signal: ctrl.signal });
        if (disposed) return;
        state.airingResults = res.results || [];
        state.airingLoaded = true;
        state.airingLoading = false;
        renderActiveTabView();
      } catch (err) {
        if (disposed || (err instanceof Error && err.name === 'AbortError')) return;
        state.airingLoading = false;
        state.airingError = err instanceof Error ? err.message : 'Gagal memuat jadwal tayang.';
        renderActiveTabView();
      }
    }

    function switchTab(tabId, forceReload = false) {
      if (state.activeTab === 'videos' && tabId !== 'videos') {
        ytTabPlayer.stopAndHide();
        state.ytActiveVideoId = '';
      }
      state.activeTab = tabId;
      animeSessionState.activeTab = tabId;
      renderTabs();
      renderActiveTabView();
      renderGenreStrip();

      if (tabId === 'videos' && (!state.ytLoaded || forceReload)) {
        loadYoutubeVideos(state.ytQuery, forceReload);
      } else if (tabId === 'popular' && (!state.popularLoaded || forceReload)) {
        loadPopular(forceReload);
      } else if (tabId === 'seasonal' && (!state.seasonalLoaded || forceReload)) {
        loadSeasonal(forceReload);
      } else if (tabId === 'browse' && (!state.browseLoaded || forceReload)) {
        loadBrowse(forceReload);
      } else if (tabId === 'airing' && (!state.airingLoaded || forceReload)) {
        loadAiring(forceReload);
      }
    }

    searchInput.addEventListener('input', () => {
      const val = searchInput.value;
      const hasVal = Boolean(val.trim());
      clearBtn.classList.toggle('hidden', !hasVal);
      clearBtn.classList.toggle('flex', hasVal);

      if (debounceTimer) clearTimeout(debounceTimer);
      if (!hasVal) {
        clearSearch();
        return;
      }
      debounceTimer = setTimeout(() => {
        runSearch(val, 1, false);
      }, 420);
    });

    clearBtn.addEventListener('click', () => {
      clearSearch();
      searchInput.focus();
    });

    searchForm.addEventListener('submit', (e) => {
      e.preventDefault();
      if (debounceTimer) clearTimeout(debounceTimer);
      const q = searchInput.value.trim();
      if (!q) {
        showToast?.('Masukkan judul anime terlebih dahulu.', 'error');
        searchInput.focus();
        return;
      }
      runSearch(q, 1, false);
    });

    async function loadBootstrap() {
      const ctrl = makeController();
      fetchSourcesStatus({ signal: ctrl.signal })
        .then((s) => {
          if (disposed) return;
          state.sourcesStatus = s;
          renderProviderStatusBar();
        })
        .catch(() => {});

      fetchAnimeHealth({ signal: ctrl.signal })
        .then((h) => {
          if (disposed) return;
          state.health = h;
          disclaimerHost.innerHTML = '';
          disclaimerHost.appendChild(createDisclaimerBanner(h));
        })
        .catch(() => {});

      fetchAnimeGenres({ signal: ctrl.signal })
        .then((g) => {
          if (disposed) return;
          state.genres = g.genres || [];
          renderGenreStrip();
          if (state.activeTab === 'browse') renderActiveTabView();
        })
        .catch(() => {});
    }

    renderProviderStatusBar();
    renderTabs();
    disclaimerHost.appendChild(createDisclaimerBanner(null));
    renderSubscriptionsStrip();
    renderSearchSection();
    renderRecentDiscovered();

    loadTrending(false);
    loadYoutubeVideos(state.ytQuery, false);
    if (state.activeTab !== 'trending') {
      switchTab(state.activeTab, false);
    } else {
      renderActiveTabView();
    }
    loadBootstrap();

    if (state.searchQuery && state.searchResults.length === 0) {
      runSearch(state.searchQuery, state.searchPage, false);
    }

    return wrap;
  }

  if (animeParam) {
    root.appendChild(renderDetailView(animeParam, providerParam));
  } else {
    root.appendChild(renderCatalogueView());
  }

  return root;
}
