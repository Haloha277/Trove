import Hls from 'hls.js';
import { buildProxyUrl } from 'aetherly-stream-proxy';
import { createIcon } from '../icons.js';

function formatClock(sec) {
  if (!Number.isFinite(sec) || sec < 0) return '00:00';
  const total = Math.floor(sec);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const pad = (n) => String(n).padStart(2, '0');
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
}

/**
 * Custom HTML5 Video Player backed by bundled hls.js & aetherly-stream-proxy.
 * Zero <iframe> embeds; cleans up hls.js instance on destroy().
 */
export function createAnimeVideoPlayer({
  stream,
  poster = '',
  title = 'Pemutar Video',
  hasPrevEpisode = false,
  hasNextEpisode = false,
  onPrevEpisode,
  onNextEpisode,
  onRetry,
  onFatalError,
} = {}) {
  const container = document.createElement('div');
  container.className =
    'relative w-full aspect-video max-h-[76vh] min-h-[260px] rounded-2xl border-2 border-[var(--border-ink)] bg-[#0b0d13] shadow-[4px_4px_0_0_var(--shadow-ink)] overflow-hidden select-none group';

  let hlsInstance = null;
  let destroyed = false;
  let isSeeking = false;

  if (!stream || !stream.url) {
    const emptyBox = document.createElement('div');
    emptyBox.className =
      'w-full h-full flex flex-col items-center justify-center gap-3 p-6 text-center text-white';
    emptyBox.appendChild(createIcon('alert', 34, 'text-[var(--pop-yellow)]'));
    const msg = document.createElement('p');
    msg.className = 'text-sm sm:text-base font-extrabold';
    msg.textContent = 'Sumber tidak tersedia';
    const sub = document.createElement('p');
    sub.className = 'text-xs text-white/75 max-w-md';
    sub.textContent =
      'Stream langsung (.m3u8 / .mp4) untuk episode ini belum tersedia. Coba ubah Sub/Dub atau muat ulang.';
    emptyBox.append(msg, sub);

    if (typeof onRetry === 'function') {
      const retryBtn = document.createElement('button');
      retryBtn.type = 'button';
      retryBtn.className = 'trove-btn trove-btn-primary text-xs mt-1';
      retryBtn.appendChild(createIcon('refresh', 14));
      const t = document.createElement('span');
      t.textContent = 'Coba Ekstrak Ulang';
      retryBtn.appendChild(t);
      retryBtn.addEventListener('click', () => onRetry());
      emptyBox.appendChild(retryBtn);
    }

    container.appendChild(emptyBox);
    return {
      element: container,
      destroy: () => {
        destroyed = true;
      },
    };
  }

  const proxiedStreamUrl = buildProxyUrl(
    stream.url,
    stream.headers && typeof stream.headers === 'object' ? stream.headers : {},
    '/api/media-proxy'
  );

  const video = document.createElement('video');
  video.className = 'w-full h-full object-contain bg-black block';
  video.playsInline = true;
  video.preload = 'metadata';
  video.crossOrigin = 'anonymous';
  video.setAttribute('aria-label', title);
  if (poster) {
    video.poster = poster;
  }

  // Attach subtitle tracks via proxy so CORS does not block VTT loading
  const subtitles = Array.isArray(stream.subtitles) ? stream.subtitles : [];
  subtitles.forEach((sub, idx) => {
    if (!sub?.url) return;
    const track = document.createElement('track');
    track.kind = 'subtitles';
    track.label = sub.lang || `Subtitle ${idx + 1}`;
    track.srclang = (sub.lang || 'en').slice(0, 2).toLowerCase();
    track.src = buildProxyUrl(
      sub.url,
      stream.headers && typeof stream.headers === 'object' ? stream.headers : {},
      '/api/media-proxy'
    );
    if (idx === 0) track.default = true;
    video.appendChild(track);
  });

  // Loading overlay
  const loadingOverlay = document.createElement('div');
  loadingOverlay.className =
    'absolute inset-0 z-10 flex flex-col items-center justify-center gap-2.5 bg-[#0b0d13]/75 text-white pointer-events-none transition-opacity';
  loadingOverlay.appendChild(createIcon('loader', 28, 'trove-spin text-[var(--pop-yellow)]'));
  const loadTxt = document.createElement('span');
  loadTxt.className = 'text-xs font-bold tracking-wide';
  loadTxt.textContent = 'Menyiapkan stream video...';
  loadingOverlay.appendChild(loadTxt);

  // Error overlay
  const errorOverlay = document.createElement('div');
  errorOverlay.className =
    'hidden absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 bg-[#0b0d13]/95 text-white text-center p-6';
  errorOverlay.appendChild(createIcon('alert', 32, 'text-red-400'));
  const errTitle = document.createElement('p');
  errTitle.className = 'text-sm sm:text-base font-extrabold';
  errTitle.textContent = 'Stream tidak tersedia';
  const errDesc = document.createElement('p');
  errDesc.className = 'text-xs text-white/75 max-w-md';
  errDesc.textContent = 'Stream HLS/MP4 terputus atau ditolak server upstream.';
  const errActions = document.createElement('div');
  errActions.className = 'flex flex-wrap items-center justify-center gap-2';
  if (typeof onRetry === 'function') {
    const retryBtn = document.createElement('button');
    retryBtn.type = 'button';
    retryBtn.className = 'trove-btn trove-btn-primary text-xs';
    retryBtn.appendChild(createIcon('refresh', 14));
    const rTxt = document.createElement('span');
    rTxt.textContent = 'Muat Ulang Stream';
    retryBtn.appendChild(rTxt);
    retryBtn.addEventListener('click', () => onRetry());
    errActions.appendChild(retryBtn);
  }
  errorOverlay.append(errTitle, errDesc, errActions);

  // Skip intro button (shown when stream.intro range is active)
  const skipIntroBtn = document.createElement('button');
  skipIntroBtn.type = 'button';
  skipIntroBtn.className =
    'hidden absolute right-4 bottom-20 z-20 px-3.5 py-2 rounded-xl border-2 border-[var(--border-ink)] bg-[var(--pop-yellow)] text-[#111111] text-xs font-extrabold shadow-[3px_3px_0_0_#000] cursor-pointer hover:scale-[1.03] transition-transform';
  skipIntroBtn.textContent = 'Lewati Intro →';
  skipIntroBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    if (stream.intro && Number.isFinite(stream.intro.end)) {
      video.currentTime = stream.intro.end;
    }
  });

  // Custom Control Bar
  const controlsBar = document.createElement('div');
  controlsBar.className =
    'absolute inset-x-0 bottom-0 z-20 bg-gradient-to-t from-black/95 via-black/75 to-transparent px-3 sm:px-4 pt-8 pb-3 flex flex-col gap-2 text-white';

  const seekRow = document.createElement('div');
  seekRow.className = 'flex items-center gap-2.5';

  const seekRange = document.createElement('input');
  seekRange.type = 'range';
  seekRange.min = '0';
  seekRange.max = '100';
  seekRange.step = '0.1';
  seekRange.value = '0';
  seekRange.setAttribute('aria-label', 'Posisi pemutaran video');
  seekRange.className = 'w-full h-1.5 accent-[var(--pop-yellow)] cursor-pointer';

  seekRow.appendChild(seekRange);

  const btnRow = document.createElement('div');
  btnRow.className = 'flex items-center justify-between gap-2 flex-wrap';

  const leftBtns = document.createElement('div');
  leftBtns.className = 'flex items-center gap-1.5 sm:gap-2';

  const playPauseBtn = document.createElement('button');
  playPauseBtn.type = 'button';
  playPauseBtn.setAttribute('aria-label', 'Putar / Jeda');
  playPauseBtn.className =
    'w-8 h-8 rounded-lg bg-white/15 hover:bg-[var(--pop-yellow)] hover:text-[#111111] flex items-center justify-center transition-colors cursor-pointer';
  const syncPlayIcon = () => {
    playPauseBtn.innerHTML = '';
    playPauseBtn.appendChild(createIcon(video.paused ? 'play' : 'pause', 16));
  };
  syncPlayIcon();

  if (hasPrevEpisode && typeof onPrevEpisode === 'function') {
    const prevBtn = document.createElement('button');
    prevBtn.type = 'button';
    prevBtn.title = 'Episode Sebelumnya';
    prevBtn.setAttribute('aria-label', 'Episode Sebelumnya');
    prevBtn.className =
      'w-8 h-8 rounded-lg bg-white/10 hover:bg-white/25 flex items-center justify-center transition-colors cursor-pointer';
    prevBtn.appendChild(createIcon('skipBack', 15));
    prevBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      onPrevEpisode();
    });
    leftBtns.appendChild(prevBtn);
  }

  leftBtns.appendChild(playPauseBtn);

  if (hasNextEpisode && typeof onNextEpisode === 'function') {
    const nextBtn = document.createElement('button');
    nextBtn.type = 'button';
    nextBtn.title = 'Episode Berikutnya';
    nextBtn.setAttribute('aria-label', 'Episode Berikutnya');
    nextBtn.className =
      'w-8 h-8 rounded-lg bg-white/10 hover:bg-white/25 flex items-center justify-center transition-colors cursor-pointer';
    nextBtn.appendChild(createIcon('skipForward', 15));
    nextBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      onNextEpisode();
    });
    leftBtns.appendChild(nextBtn);
  }

  // Volume controls
  const muteBtn = document.createElement('button');
  muteBtn.type = 'button';
  muteBtn.setAttribute('aria-label', 'Bisukan / Suarakan');
  muteBtn.className =
    'w-8 h-8 rounded-lg bg-white/10 hover:bg-white/25 flex items-center justify-center transition-colors cursor-pointer';
  const syncVolumeIcon = () => {
    muteBtn.innerHTML = '';
    muteBtn.appendChild(createIcon(video.muted || video.volume === 0 ? 'volumeX' : 'volume2', 15));
  };
  syncVolumeIcon();

  const volRange = document.createElement('input');
  volRange.type = 'range';
  volRange.min = '0';
  volRange.max = '1';
  volRange.step = '0.05';
  volRange.value = '1';
  volRange.setAttribute('aria-label', 'Volume');
  volRange.className = 'hidden sm:block w-16 h-1 accent-[var(--pop-yellow)] cursor-pointer';

  const timeLabel = document.createElement('span');
  timeLabel.className = 'text-[11px] font-bold tabular-nums text-white/90 ml-1';
  timeLabel.textContent = '00:00 / 00:00';

  leftBtns.append(muteBtn, volRange, timeLabel);

  const rightBtns = document.createElement('div');
  rightBtns.className = 'flex items-center gap-1.5';

  // Subtitle selector
  if (subtitles.length > 0) {
    const subSelect = document.createElement('select');
    subSelect.setAttribute('aria-label', 'Pilih Subtitle');
    subSelect.className =
      'px-2 py-1 rounded-lg bg-white/15 text-white text-[11px] font-bold border border-white/20 cursor-pointer outline-none';
    const offOpt = document.createElement('option');
    offOpt.value = '-1';
    offOpt.textContent = 'CC: Off';
    offOpt.className = 'text-black';
    subSelect.appendChild(offOpt);
    subtitles.forEach((s, idx) => {
      const opt = document.createElement('option');
      opt.value = String(idx);
      opt.textContent = `CC: ${s.lang}`;
      opt.className = 'text-black';
      if (idx === 0) opt.selected = true;
      subSelect.appendChild(opt);
    });
    subSelect.addEventListener('change', () => {
      const selectedIdx = Number(subSelect.value);
      for (let i = 0; i < video.textTracks.length; i++) {
        video.textTracks[i].mode = i === selectedIdx ? 'showing' : 'disabled';
      }
    });
    rightBtns.appendChild(subSelect);
  }

  // Quality selector placeholder (populated once HLS manifest parses levels)
  const qualitySelect = document.createElement('select');
  qualitySelect.setAttribute('aria-label', 'Pilih Kualitas Video');
  qualitySelect.className =
    'hidden px-2 py-1 rounded-lg bg-white/15 text-white text-[11px] font-bold border border-white/20 cursor-pointer outline-none';
  rightBtns.appendChild(qualitySelect);

  const fsBtn = document.createElement('button');
  fsBtn.type = 'button';
  fsBtn.title = 'Layar Penuh';
  fsBtn.setAttribute('aria-label', 'Layar Penuh');
  fsBtn.className =
    'w-8 h-8 rounded-lg bg-white/10 hover:bg-white/25 flex items-center justify-center transition-colors cursor-pointer';
  fsBtn.appendChild(createIcon('maximize', 15));
  fsBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    } else if (container.requestFullscreen) {
      container.requestFullscreen().catch(() => {});
    }
  });
  rightBtns.appendChild(fsBtn);

  btnRow.append(leftBtns, rightBtns);
  controlsBar.append(seekRow, btnRow);

  const togglePlay = () => {
    if (video.paused) {
      video.play().catch(() => {});
    } else {
      video.pause();
    }
  };

  video.addEventListener('click', togglePlay);
  playPauseBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    togglePlay();
  });

  muteBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    video.muted = !video.muted;
    syncVolumeIcon();
  });

  volRange.addEventListener('input', () => {
    const val = Number(volRange.value);
    video.volume = Number.isFinite(val) ? val : 1;
    video.muted = val === 0;
    syncVolumeIcon();
  });

  seekRange.addEventListener('input', () => {
    isSeeking = true;
    const duration = video.duration;
    if (Number.isFinite(duration) && duration > 0) {
      const target = (Number(seekRange.value) / 100) * duration;
      timeLabel.textContent = `${formatClock(target)} / ${formatClock(duration)}`;
    }
  });

  seekRange.addEventListener('change', () => {
    const duration = video.duration;
    if (Number.isFinite(duration) && duration > 0) {
      video.currentTime = (Number(seekRange.value) / 100) * duration;
    }
    isSeeking = false;
  });

  const showErrorState = (detailMsg) => {
    if (destroyed) return;
    loadingOverlay.classList.add('hidden');
    if (detailMsg) errDesc.textContent = detailMsg;
    errorOverlay.classList.remove('hidden');
  };

  video.addEventListener('play', syncPlayIcon);
  video.addEventListener('pause', syncPlayIcon);
  video.addEventListener('waiting', () => {
    if (!destroyed) loadingOverlay.classList.remove('hidden');
  });
  video.addEventListener('playing', () => {
    if (!destroyed) loadingOverlay.classList.add('hidden');
  });
  video.addEventListener('canplay', () => {
    if (!destroyed) loadingOverlay.classList.add('hidden');
  });
  video.addEventListener('loadedmetadata', () => {
    if (video.textTracks.length > 0) {
      video.textTracks[0].mode = 'showing';
    }
    if (Number.isFinite(video.duration)) {
      timeLabel.textContent = `${formatClock(video.currentTime)} / ${formatClock(video.duration)}`;
    }
  });
  video.addEventListener('timeupdate', () => {
    const dur = video.duration;
    const cur = video.currentTime;
    if (!isSeeking && Number.isFinite(dur) && dur > 0) {
      seekRange.value = String((cur / dur) * 100);
      timeLabel.textContent = `${formatClock(cur)} / ${formatClock(dur)}`;
    }
    if (
      stream.intro &&
      Number.isFinite(stream.intro.start) &&
      Number.isFinite(stream.intro.end) &&
      cur >= stream.intro.start &&
      cur < stream.intro.end
    ) {
      skipIntroBtn.classList.remove('hidden');
    } else {
      skipIntroBtn.classList.add('hidden');
    }
  });

  // Initialize HLS or MP4 stream
  if (stream.type === 'hls') {
    if (Hls.isSupported()) {
      hlsInstance = new Hls({
        enableWorker: true,
        lowLatencyMode: false,
        maxBufferLength: 30,
      });
      hlsInstance.loadSource(proxiedStreamUrl);
      hlsInstance.attachMedia(video);

      hlsInstance.on(Hls.Events.MANIFEST_PARSED, (_event, data) => {
        if (destroyed) return;
        loadingOverlay.classList.add('hidden');
        const levels = Array.isArray(data?.levels) ? data.levels : [];
        if (levels.length > 1) {
          qualitySelect.innerHTML = '';
          const autoOpt = document.createElement('option');
          autoOpt.value = '-1';
          autoOpt.textContent = 'Auto';
          autoOpt.className = 'text-black';
          qualitySelect.appendChild(autoOpt);
          levels.forEach((lvl, idx) => {
            const opt = document.createElement('option');
            opt.value = String(idx);
            opt.textContent = lvl.height ? `${lvl.height}p` : `Level ${idx + 1}`;
            opt.className = 'text-black';
            qualitySelect.appendChild(opt);
          });
          qualitySelect.classList.remove('hidden');
          qualitySelect.addEventListener('change', () => {
            if (hlsInstance) {
              hlsInstance.currentLevel = Number(qualitySelect.value);
            }
          });
        }
        video.play().catch(() => {});
      });

      hlsInstance.on(Hls.Events.ERROR, (_event, data) => {
        console.error('HLS error:', data?.type, data?.details, data?.frag?.url, data?.response?.code);
        if (destroyed || !data?.fatal) return;
        if (hlsInstance) {
          try {
            hlsInstance.destroy();
          } catch {
            // ignore
          }
          hlsInstance = null;
        }
        if (typeof onFatalError === 'function' && onFatalError(data)) {
          return;
        }
        showErrorState(
          data.type === Hls.ErrorTypes.NETWORK_ERROR
            ? 'Gagal mengunduh segmen HLS (.m3u8) melalui proxy.'
            : 'Gagal mendekode aliran video HLS.'
        );
      });
    } else if (video.canPlayType('application/vnd.apple.mpegurl')) {
      video.src = proxiedStreamUrl;
      video.addEventListener('error', () => {
        if (typeof onFatalError === 'function' && onFatalError({ fatal: true })) return;
        showErrorState('Pemutaran HLS bawaan gagal memuat stream.');
      });
      video.play().catch(() => {});
    } else {
      showErrorState('Browser ini tidak mendukung pemutaran HLS.');
    }
  } else {
    video.src = proxiedStreamUrl;
    video.addEventListener('error', () => {
      if (typeof onFatalError === 'function' && onFatalError({ fatal: true })) return;
      showErrorState('File video MP4 tidak dapat dimuat.');
    });
    video.play().catch(() => {});
  }

  container.append(video, loadingOverlay, errorOverlay, skipIntroBtn, controlsBar);

  return {
    element: container,
    destroy: () => {
      if (destroyed) return;
      destroyed = true;
      if (hlsInstance) {
        try {
          hlsInstance.destroy();
        } catch {
          // ignore
        }
        hlsInstance = null;
      }
      try {
        video.pause();
        video.removeAttribute('src');
        video.load();
      } catch {
        // ignore
      }
    },
  };
}
