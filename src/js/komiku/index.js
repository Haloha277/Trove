import { createIcon } from '../icons.js';
import { createDropdown } from '../dropdown.js';
import {
  komikuSessionState,
  komikuCoverCache,
  KOMIKU_LANGUAGE_LABELS,
  fetchKomikuHealth,
  fetchKomikuProviders,
  fetchKomikuTrending,
  fetchKomikuLatest,
  searchKomikuManga,
  fetchKomikuMangaDetail,
  fetchAllKomikuMangaChapters,
  findReadableFallbackChapters,
  fetchKomikuChapterPages,
  prefetchKomikuCovers,
  resolveKomikuImageUrl,
  getKomikuCoverProxyFallback,
  isChapterHostedReadable,
  safeExternalUrl,
  isKomikuLiked,
  toggleKomikuLike,
  getLikedKomikuList,
  getKomikuProgress,
  saveKomikuProgress,
  extractKomikuAltTitles,
  pickPrimaryAltTitle,
  formatKomikuStatus,
  formatKomikuDate,
} from './api.js';

/**
 * Helper membuat container cover manga dengan fallback proxy & placeholder jika gambar gagal dimuat.
 */
function createCoverElement(coverUrl, altText, aspectClass = 'aspect-[3/4]') {
  const frame = document.createElement('div');
  frame.className = `trove-media-cover ${aspectClass} w-full rounded-xl border-2 border-[var(--border-ink)] flex items-center justify-center shrink-0`;

  const renderFallback = () => {
    frame.innerHTML = '';
    const fb = document.createElement('div');
    fb.className =
      'w-full h-full flex flex-col items-center justify-center gap-2 p-2.5 text-center bg-[var(--bg-surface-muted)] text-[var(--text-muted)]';
    fb.appendChild(createIcon('bookOpen', 24));
    const t = document.createElement('span');
    t.className = 'text-[10px] sm:text-[11px] font-bold line-clamp-2 leading-snug';
    t.textContent = altText || 'Sampul tidak tersedia';
    fb.appendChild(t);
    frame.appendChild(fb);
  };

  const applySrc = (url) => {
    frame.innerHTML = '';
    const safeSrc = safeExternalUrl(url);
    if (!safeSrc) {
      renderFallback();
      return;
    }
    const img = document.createElement('img');
    img.src = safeSrc;
    img.alt = altText || 'Sampul manga';
    img.loading = 'lazy';
    img.decoding = 'async';
    img.referrerPolicy = 'no-referrer';
    img.className = 'w-full h-full object-cover transition-opacity duration-200';
    img.addEventListener('error', () => {
      const proxyFallback = getKomikuCoverProxyFallback(safeSrc);
      if (!img.dataset.retriedProxy && proxyFallback) {
        img.dataset.retriedProxy = '1';
        img.src = proxyFallback;
        return;
      }
      renderFallback();
    });
    frame.appendChild(img);
  };

  applySrc(coverUrl);
  frame.setCoverSrc = applySrc;
  return frame;
}

/**
 * Tombol interaktif Thumb Naik (Jempol Naik) per komik, tersimpan di localStorage.
 */
function createThumbUpButton(manga, showToast, onChange, compact = false) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = compact ? 'trove-thumb-btn !min-h-[30px] !px-2 text-[11px]' : 'trove-thumb-btn';

  const syncVisual = () => {
    const liked = isKomikuLiked(manga?.id);
    btn.dataset.liked = liked ? 'true' : 'false';
    btn.setAttribute('aria-pressed', liked ? 'true' : 'false');
    btn.title = liked ? 'Batalkan jempol naik untuk komik ini' : 'Beri jempol naik untuk komik ini';
    btn.innerHTML = '';
    btn.appendChild(createIcon('thumbsUp', compact ? 13 : 14));
    const lbl = document.createElement('span');
    lbl.textContent = liked ? 'Disukai' : 'Thumb Naik';
    btn.appendChild(lbl);
  };

  syncVisual();

  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    const nextLiked = toggleKomikuLike(manga);
    syncVisual();
    showToast?.(
      nextLiked
        ? `Memberi thumb naik untuk "${manga?.title || 'Komik'}"`
        : `Thumb naik dihapus dari "${manga?.title || 'Komik'}"`
    );
    onChange?.(nextLiked, manga);
  });

  return btn;
}

/**
 * Card Manga untuk grid Trending, Pencarian & Favorit.
 */
function createMangaCard(manga, onSelect, { showToast, onLikeChange, onQuickResume } = {}) {
  const card = document.createElement('article');
  card.className =
    'trove-list-card p-3 sm:p-3.5 flex flex-col justify-between gap-2.5 h-full';

  const topBtn = document.createElement('button');
  topBtn.type = 'button';
  topBtn.className = 'text-left flex flex-col gap-2.5 cursor-pointer group w-full';
  topBtn.addEventListener('click', () => onSelect(manga));

  const coverUrl = manga.cover || komikuCoverCache.get(manga.id) || '';
  const cover = createCoverElement(coverUrl, manga.title, 'aspect-[3/4]');
  topBtn.appendChild(cover);

  const metaLineParts = [];
  const statusLabel = formatKomikuStatus(manga.status);
  if (statusLabel) metaLineParts.push(statusLabel);
  if (manga.year) metaLineParts.push(String(manga.year));
  if (manga.originalLanguage) metaLineParts.push(String(manga.originalLanguage).toUpperCase());

  if (metaLineParts.length > 0) {
    const metaP = document.createElement('p');
    metaP.className =
      'text-[11px] font-bold text-[var(--pop-blue)] dark:text-[#93c5fd] truncate tabular-nums';
    metaP.textContent = metaLineParts.join(' · ');
    topBtn.appendChild(metaP);
  }

  const h3 = document.createElement('h3');
  h3.className =
    'text-sm sm:text-base font-extrabold text-[var(--text-primary)] leading-snug line-clamp-2 group-hover:underline';
  h3.textContent = manga.title || 'Judul Tidak Tersedia';
  topBtn.appendChild(h3);

  const altTitle = pickPrimaryAltTitle(manga);
  if (altTitle) {
    const altP = document.createElement('p');
    altP.className = 'text-xs font-medium text-[var(--text-muted)] truncate -mt-1';
    altP.textContent = altTitle;
    topBtn.appendChild(altP);
  }

  const tagNames = Array.isArray(manga.tags)
    ? manga.tags.map((t) => t?.name).filter(Boolean).slice(0, 3)
    : [];
  if (tagNames.length > 0) {
    const genresP = document.createElement('p');
    genresP.className = 'text-[11px] font-semibold text-[var(--text-secondary)] truncate';
    genresP.textContent = tagNames.join(' · ');
    topBtn.appendChild(genresP);
  }

  if (manga.description) {
    const descP = document.createElement('p');
    descP.className = 'text-xs text-[var(--text-secondary)] leading-relaxed line-clamp-2';
    descP.textContent = manga.description;
    topBtn.appendChild(descP);
  }

  const footer = document.createElement('div');
  footer.className =
    'pt-2 border-t border-[var(--border-ink)]/15 flex items-center justify-between gap-2 text-[11px] font-bold flex-wrap';

  const thumbBtn = createThumbUpButton(manga, showToast, onLikeChange, true);
  const savedProg = getKomikuProgress(manga?.id);

  const actionBtn = document.createElement('button');
  actionBtn.type = 'button';
  if (savedProg?.chapterId && typeof onQuickResume === 'function') {
    actionBtn.className =
      'inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[var(--pop-blue-soft)] text-[var(--pop-blue)] dark:text-[#93c5fd] hover:underline cursor-pointer shrink-0';
    actionBtn.appendChild(createIcon('bookOpen', 12));
    const rTxt = document.createElement('span');
    rTxt.textContent = savedProg.chapter ? `Lanjut Ch. ${savedProg.chapter}` : 'Lanjut Baca';
    actionBtn.appendChild(rTxt);
    actionBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      onQuickResume(savedProg.chapterId, manga.id);
    });
  } else {
    actionBtn.className =
      'inline-flex items-center gap-1 text-[var(--text-primary)] hover:text-[var(--pop-blue)] cursor-pointer shrink-0';
    actionBtn.textContent = 'Baca';
    actionBtn.appendChild(createIcon('bookOpen', 13));
    actionBtn.addEventListener('click', () => onSelect(manga));
  }

  footer.append(thumbBtn, actionBtn);
  card.append(topBtn, footer);
  return card;
}

function createSkeletonGrid(count = 8) {
  const grid = document.createElement('div');
  grid.className = 'grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-5';
  grid.setAttribute('role', 'status');
  grid.setAttribute('aria-label', 'Memuat daftar manga...');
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

function createErrorCard(title, message, onRetry, extraAction = null) {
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
  p.className = 'text-xs sm:text-sm text-[var(--text-secondary)] max-w-md leading-relaxed';
  p.textContent = message;

  box.append(iconBox, h, p);

  if (onRetry || extraAction) {
    const btnRow = document.createElement('div');
    btnRow.className = 'flex flex-wrap items-center justify-center gap-2.5 pt-1';
    if (onRetry) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'trove-btn trove-btn-primary text-xs sm:text-sm';
      btn.appendChild(createIcon('refresh', 15));
      const lbl = document.createElement('span');
      lbl.textContent = 'Coba Lagi';
      btn.appendChild(lbl);
      btn.addEventListener('click', onRetry);
      btnRow.appendChild(btn);
    }
    if (extraAction) {
      btnRow.appendChild(extraAction);
    }
    box.appendChild(btnRow);
  }
  return box;
}

function formatChapterLabel(ch) {
  const parts = [];
  if (ch?.volume) parts.push(`Vol. ${ch.volume}`);
  if (ch?.chapter) parts.push(`Ch. ${ch.chapter}`);
  else parts.push('Oneshot / Chapter');
  return parts.join(' · ');
}

function sortChaptersList(chapters, asc = true) {
  return [...(Array.isArray(chapters) ? chapters : [])].sort((a, b) => {
    const na = Number.parseFloat(a?.chapter);
    const nb = Number.parseFloat(b?.chapter);
    if (Number.isFinite(na) && Number.isFinite(nb) && na !== nb) {
      return asc ? na - nb : nb - na;
    }
    const da = Date.parse(a?.readableAt || 0);
    const db = Date.parse(b?.readableAt || 0);
    return asc ? da - db : db - da;
  });
}

function renderScanlationGroupsLine(groups) {
  if (!Array.isArray(groups) || groups.length === 0) return null;
  const names = groups.map((g) => g?.name).filter(Boolean);
  if (names.length === 0) return null;
  const wrap = document.createElement('span');
  wrap.className = 'inline-flex flex-wrap items-center gap-1 text-xs text-[var(--text-secondary)]';
  const prefix = document.createElement('span');
  prefix.className = 'font-semibold';
  prefix.textContent = 'Scanlation:';
  const list = document.createElement('span');
  list.className = 'font-bold';
  list.textContent = names.join(', ');
  wrap.append(prefix, list);
  return wrap;
}

/**
 * Entrypoint utama tool KOMIKU di Trove.
 */
export function renderKomikuTool({ initialParams = {}, navigate, showToast }) {
  const root = document.createElement('div');
  root.className = 'flex flex-col gap-5 trove-fade-in';

  const mangaParam = String(initialParams?.manga || '').trim();
  const chapterParam = String(initialParams?.chapter || '').trim();

  const abortControllers = new Set();
  const observers = new Set();
  const timers = new Set();
  let disposed = false;

  function makeController() {
    const c = new AbortController();
    abortControllers.add(c);
    return c;
  }

  function makeTimeout(fn, ms) {
    const t = setTimeout(() => {
      timers.delete(t);
      if (!disposed) fn();
    }, ms);
    timers.add(t);
    return t;
  }

  function cleanup() {
    disposed = true;
    abortControllers.forEach((c) => c.abort());
    abortControllers.clear();
    observers.forEach((o) => o.disconnect());
    observers.clear();
    timers.forEach((t) => clearTimeout(t));
    timers.clear();
    window.removeEventListener('trove:route-change', cleanup);
  }
  window.addEventListener('trove:route-change', cleanup);

  function goHome() {
    navigate('#/tool?tool=komiku');
  }

  function goToManga(mangaId) {
    navigate(`#/tool?tool=komiku&manga=${encodeURIComponent(mangaId)}`);
  }

  function goToReader(chapterId, mangaId = '') {
    const params = new URLSearchParams({ tool: 'komiku', chapter: chapterId });
    if (mangaId) params.set('manga', mangaId);
    navigate(`#/tool?${params.toString()}`);
  }

  function createComplianceBanner() {
    const card = document.createElement('div');
    card.className =
      'trove-surface-sm rounded-2xl p-4 sm:p-5 flex flex-col gap-3 bg-[var(--bg-surface)]';

    const topRow = document.createElement('div');
    topRow.className = 'flex flex-wrap items-center justify-between gap-2.5';

    const left = document.createElement('div');
    left.className = 'flex items-center gap-2.5 text-xs sm:text-sm font-bold text-[var(--text-primary)]';
    left.appendChild(createIcon('shieldCheck', 18, 'text-[var(--pop-blue)] shrink-0'));
    const txt = document.createElement('span');
    txt.textContent = 'Baca Langsung di KOMIKU · Sumber Katalog: MangaDex (Tanpa Iklan & Filter Aman)';
    left.appendChild(txt);

    const takedownBtn = document.createElement('button');
    takedownBtn.type = 'button';
    takedownBtn.className = 'trove-btn trove-btn-secondary !min-h-[36px] !py-1.5 !px-3 text-xs';
    takedownBtn.appendChild(createIcon('flag', 13));
    const tdSpan = document.createElement('span');
    tdSpan.textContent = 'Info Sumber & Atribusi';
    takedownBtn.appendChild(tdSpan);

    topRow.append(left, takedownBtn);

    const infoPanel = document.createElement('div');
    infoPanel.className =
      'hidden pt-3 border-t border-[var(--border-ink)]/15 text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed flex-col gap-1.5';
    const p1 = document.createElement('p');
    p1.textContent =
      'Seluruh halaman komik ditampilkan langsung di pembaca internal KOMIKU dari katalog terbuka MangaDex dengan filter usia aman (konten dewasa/eksplisit diblokir).';
    const p2 = document.createElement('p');
    p2.textContent =
      'Kredit penerjemah dan atribusi sumber MangaDex dipertahankan di setiap detail chapter yang dibaca.';
    infoPanel.append(p1, p2);

    takedownBtn.addEventListener('click', () => {
      const isHidden = infoPanel.classList.contains('hidden');
      infoPanel.classList.toggle('hidden', !isHidden);
      infoPanel.classList.toggle('flex', isHidden);
    });

    card.append(topRow, infoPanel);
    return card;
  }

  // =========================================================================
  // VIEW 3: KOMIKU IN-APP READER (VERTIKAL + PER HALAMAN + AUTO-RETRY)
  // =========================================================================
  function renderReaderView(chapterId, fallbackMangaId) {
    const wrap = document.createElement('div');
    wrap.className = 'flex flex-col gap-4 trove-fade-in';

    const state = {
      loading: true,
      error: '',
      manifest: null,
      mangaId: fallbackMangaId || '',
      mangaTitle: '',
      sortedChapters: [],
      prevChapter: null,
      nextChapter: null,
      activePageIndex: 1,
      readerMode: 'vertical', // 'vertical' | 'paged'
      readerWidth: 'normal', // 'normal' | 'wide' | 'full'
    };

    const headerHost = document.createElement('div');
    const stageHost = document.createElement('div');
    const bottomNavHost = document.createElement('div');
    wrap.append(headerHost, stageHost, bottomNavHost, createComplianceBanner());

    function handleKeyDown(e) {
      if (disposed || state.loading) return;
      const tag = e.target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
      const pages = state.manifest?.data?.pages || [];

      if (state.readerMode === 'paged' && pages.length > 0) {
        if (e.key === 'ArrowRight') {
          e.preventDefault();
          if (state.activePageIndex < pages.length) {
            state.activePageIndex += 1;
            renderNavBars();
            renderStage();
            stageHost.scrollIntoView({ behavior: 'smooth', block: 'start' });
          } else if (state.nextChapter) {
            goToReader(state.nextChapter.id, state.mangaId);
          }
        } else if (e.key === 'ArrowLeft') {
          e.preventDefault();
          if (state.activePageIndex > 1) {
            state.activePageIndex -= 1;
            renderNavBars();
            renderStage();
            stageHost.scrollIntoView({ behavior: 'smooth', block: 'start' });
          } else if (state.prevChapter) {
            goToReader(state.prevChapter.id, state.mangaId);
          }
        }
        return;
      }

      if (e.key === 'ArrowRight' && state.nextChapter) {
        e.preventDefault();
        goToReader(state.nextChapter.id, state.mangaId);
      } else if (e.key === 'ArrowLeft' && state.prevChapter) {
        e.preventDefault();
        goToReader(state.prevChapter.id, state.mangaId);
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    const cleanupKeyListener = () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('trove:route-change', cleanupKeyListener);
    };
    window.addEventListener('trove:route-change', cleanupKeyListener);

    function computeAdjacentChapters(chapters) {
      const sorted = sortChaptersList(chapters, true);
      state.sortedChapters = sorted;
      const idx = sorted.findIndex((c) => c.id === chapterId);

      const findReadable = (startIdx, step) => {
        for (let i = startIdx; i >= 0 && i < sorted.length; i += step) {
          if (isChapterHostedReadable(sorted[i])) return sorted[i];
        }
        return null;
      };

      if (idx >= 0) {
        state.prevChapter = findReadable(idx - 1, -1);
        state.nextChapter = findReadable(idx + 1, 1);
      } else {
        state.prevChapter = null;
        state.nextChapter = sorted.find((c) => isChapterHostedReadable(c)) || null;
      }
      renderNavBars();
      if (state.error) renderStage();
    }

    function applyReaderWidthClass(stackEl) {
      if (!stackEl) return;
      stackEl.classList.remove('max-w-2xl', 'max-w-3xl', 'max-w-5xl', 'max-w-none');
      if (state.readerWidth === 'full') stackEl.classList.add('max-w-none');
      else if (state.readerWidth === 'wide') stackEl.classList.add('max-w-5xl');
      else stackEl.classList.add('max-w-3xl');
    }

    function renderNavBars() {
      headerHost.innerHTML = '';
      bottomNavHost.innerHTML = '';

      const ch = state.manifest?.data;
      const attr = state.manifest?.attribution;
      const groups = attr?.scanlationGroups || ch?.scanlationGroups || [];
      const resolvedMangaId = state.mangaId || ch?.mangaId || '';

      const topCard = document.createElement('div');
      topCard.className = 'trove-surface-sm rounded-2xl p-3.5 sm:p-4 flex flex-col gap-3';

      const row1 = document.createElement('div');
      row1.className = 'flex flex-wrap items-center justify-between gap-2';

      const backBtn = document.createElement('button');
      backBtn.type = 'button';
      backBtn.className = 'trove-btn trove-btn-secondary !min-h-[38px] !py-1.5 !px-3 text-xs sm:text-sm';
      backBtn.appendChild(createIcon('arrowLeft', 15));
      const backLbl = document.createElement('span');
      backLbl.textContent = resolvedMangaId ? 'Daftar Chapter' : 'KOMIKU';
      backBtn.appendChild(backLbl);
      backBtn.addEventListener('click', () => {
        if (resolvedMangaId) goToManga(resolvedMangaId);
        else goHome();
      });

      const navGroup = document.createElement('div');
      navGroup.className = 'flex items-center gap-2 flex-wrap';

      const readableChapters = state.sortedChapters.filter((c) => isChapterHostedReadable(c));
      if (readableChapters.length > 1) {
        const chDropdown = createDropdown({
          ariaLabel: 'Pindah cepat chapter',
          value: chapterId,
          className: 'w-40 sm:w-48',
          triggerClassName: '!min-h-[38px] !py-1.5 text-xs',
          options: readableChapters.map((item) => ({
            value: item.id,
            label: `${formatChapterLabel(item)} (${String(item.language || '').toUpperCase()})`,
          })),
          onChange: (nextId) => {
            if (nextId && nextId !== chapterId) {
              goToReader(nextId, resolvedMangaId);
            }
          },
        });
        navGroup.appendChild(chDropdown);
      }

      const modeBtn = document.createElement('button');
      modeBtn.type = 'button';
      modeBtn.className = 'trove-btn trove-btn-secondary !min-h-[38px] !py-1.5 !px-3 text-xs';
      modeBtn.appendChild(createIcon('bookOpen', 14));
      const mSpan = document.createElement('span');
      mSpan.textContent = state.readerMode === 'paged' ? 'Mode: Per Halaman' : 'Mode: Vertikal';
      modeBtn.appendChild(mSpan);
      modeBtn.addEventListener('click', () => {
        state.readerMode = state.readerMode === 'vertical' ? 'paged' : 'vertical';
        renderNavBars();
        renderStage();
      });

      const widthBtn = document.createElement('button');
      widthBtn.type = 'button';
      widthBtn.className = 'trove-btn trove-btn-secondary !min-h-[38px] !py-1.5 !px-3 text-xs';
      widthBtn.appendChild(createIcon('maximize', 14));
      const wSpan = document.createElement('span');
      wSpan.textContent =
        state.readerWidth === 'full'
          ? 'Lebar: Penuh'
          : state.readerWidth === 'wide'
            ? 'Lebar: Besar'
            : 'Lebar: Standar';
      widthBtn.appendChild(wSpan);
      widthBtn.addEventListener('click', () => {
        state.readerWidth =
          state.readerWidth === 'normal'
            ? 'wide'
            : state.readerWidth === 'wide'
              ? 'full'
              : 'normal';
        const stack = stageHost.querySelector('[data-reader-stack="true"]');
        applyReaderWidthClass(stack);
        renderNavBars();
      });

      const prevBtn = document.createElement('button');
      prevBtn.type = 'button';
      prevBtn.className = 'trove-btn trove-btn-secondary !min-h-[38px] !py-1.5 !px-3 text-xs';
      prevBtn.disabled = !state.prevChapter;
      prevBtn.appendChild(createIcon('chevronLeft', 15));
      const prevSpan = document.createElement('span');
      prevSpan.textContent = state.prevChapter ? `Ch. ${state.prevChapter.chapter || 'Prev'}` : 'Awal';
      prevBtn.appendChild(prevSpan);
      if (state.prevChapter) {
        prevBtn.addEventListener('click', () => goToReader(state.prevChapter.id, resolvedMangaId));
      }

      const nextBtn = document.createElement('button');
      nextBtn.type = 'button';
      nextBtn.className = 'trove-btn trove-btn-blue !min-h-[38px] !py-1.5 !px-3 text-xs';
      nextBtn.disabled = !state.nextChapter;
      const nextSpan = document.createElement('span');
      nextSpan.textContent = state.nextChapter ? `Ch. ${state.nextChapter.chapter || 'Next'}` : 'Akhir';
      nextBtn.appendChild(nextSpan);
      nextBtn.appendChild(createIcon('chevronRight', 15));
      if (state.nextChapter) {
        nextBtn.addEventListener('click', () => goToReader(state.nextChapter.id, resolvedMangaId));
      }

      navGroup.append(modeBtn, widthBtn, prevBtn, nextBtn);
      row1.append(backBtn, navGroup);
      topCard.appendChild(row1);

      if (ch) {
        const metaRow = document.createElement('div');
        metaRow.className =
          'pt-2.5 border-t border-[var(--border-ink)]/15 flex flex-col sm:flex-row sm:items-center justify-between gap-2';

        const titleSide = document.createElement('div');
        titleSide.className = 'min-w-0';
        const h2 = document.createElement('h2');
        h2.className = 'text-base sm:text-lg font-extrabold text-[var(--text-primary)] truncate';
        h2.textContent = [
          state.mangaTitle || '',
          formatChapterLabel(ch),
          ch.title ? `— ${ch.title}` : '',
        ]
          .filter(Boolean)
          .join(' ');
        titleSide.appendChild(h2);

        const attrRow = document.createElement('div');
        attrRow.className = 'flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--text-secondary)] mt-1';
        if (ch.language) {
          const langSpan = document.createElement('span');
          langSpan.className = 'font-bold uppercase';
          langSpan.textContent = `Bahasa: ${ch.language}`;
          attrRow.appendChild(langSpan);
        }
        const totalPages = Array.isArray(ch.pages) ? ch.pages.length : 0;
        if (totalPages > 0) {
          const pgSpan = document.createElement('span');
          pgSpan.dataset.pageCounter = 'true';
          pgSpan.className = 'font-bold tabular-nums';
          pgSpan.textContent = `Halaman ${state.activePageIndex} / ${totalPages}`;
          attrRow.appendChild(pgSpan);
        }
        const groupEl = renderScanlationGroupsLine(groups);
        if (groupEl) attrRow.appendChild(groupEl);
        titleSide.appendChild(attrRow);

        const srcCredit = document.createElement('span');
        srcCredit.className = 'text-xs font-bold text-[var(--text-muted)] shrink-0';
        srcCredit.textContent = `Sumber: ${attr?.provider || 'MangaDex'}`;

        metaRow.append(titleSide, srcCredit);
        topCard.appendChild(metaRow);
      }

      headerHost.appendChild(topCard);

      if (ch && !state.loading && !state.error) {
        const bCard = document.createElement('div');
        bCard.className =
          'trove-surface-sm rounded-2xl p-4 flex flex-wrap items-center justify-between gap-2.5';

        const bPrev = document.createElement('button');
        bPrev.type = 'button';
        bPrev.className = 'trove-btn trove-btn-secondary !min-h-[40px] !py-1.5 !px-3.5 text-xs';
        bPrev.disabled = !state.prevChapter;
        bPrev.appendChild(createIcon('chevronLeft', 15));
        const bpTxt = document.createElement('span');
        bpTxt.textContent = state.prevChapter ? `Ch. ${state.prevChapter.chapter || 'Prev'}` : 'Chapter Awal';
        bPrev.appendChild(bpTxt);
        if (state.prevChapter) {
          bPrev.addEventListener('click', () => goToReader(state.prevChapter.id, resolvedMangaId));
        }

        const midGroup = document.createElement('div');
        midGroup.className = 'flex items-center gap-2';

        if (resolvedMangaId) {
          const listBtn = document.createElement('button');
          listBtn.type = 'button';
          listBtn.className = 'trove-btn trove-btn-secondary !min-h-[40px] !py-1.5 !px-3.5 text-xs';
          listBtn.textContent = 'Semua Chapter';
          listBtn.addEventListener('click', () => goToManga(resolvedMangaId));
          midGroup.appendChild(listBtn);
        }

        const topScrollBtn = document.createElement('button');
        topScrollBtn.type = 'button';
        topScrollBtn.className = 'trove-btn trove-btn-secondary !min-h-[40px] !py-1.5 !px-3.5 text-xs';
        topScrollBtn.appendChild(createIcon('arrowUp', 14));
        const tsTxt = document.createElement('span');
        tsTxt.textContent = 'Ke Atas';
        topScrollBtn.appendChild(tsTxt);
        topScrollBtn.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));
        midGroup.appendChild(topScrollBtn);

        const bNext = document.createElement('button');
        bNext.type = 'button';
        bNext.className = 'trove-btn trove-btn-blue !min-h-[40px] !py-1.5 !px-3.5 text-xs';
        bNext.disabled = !state.nextChapter;
        const bnTxt = document.createElement('span');
        bnTxt.textContent = state.nextChapter ? `Lanjut Ch. ${state.nextChapter.chapter || 'Next'}` : 'Chapter Terakhir';
        bNext.appendChild(bnTxt);
        bNext.appendChild(createIcon('chevronRight', 15));
        if (state.nextChapter) {
          bNext.addEventListener('click', () => goToReader(state.nextChapter.id, resolvedMangaId));
        }

        bCard.append(bPrev, midGroup, bNext);
        bottomNavHost.appendChild(bCard);
      }
    }

    function buildPageSlot(page, i, totalPages, isPagedMode = false) {
      const pageNum = (typeof page.index === 'number' ? page.index : i) + 1;
      const pageUrl = resolveKomikuImageUrl(page.url);

      const slot = document.createElement('div');
      slot.dataset.pageNum = String(pageNum);
      slot.className =
        'relative w-full min-h-[240px] bg-[#151821] rounded-lg overflow-hidden flex items-center justify-center';

      const placeholder = document.createElement('div');
      placeholder.className =
        'py-14 px-4 flex flex-col items-center justify-center gap-2 text-xs font-bold text-zinc-400';
      placeholder.appendChild(createIcon('loader', 20, 'trove-spin'));
      const pTxt = document.createElement('span');
      pTxt.textContent = `Memuat halaman ${pageNum} / ${totalPages}...`;
      placeholder.appendChild(pTxt);

      const errorOverlay = document.createElement('div');
      errorOverlay.className =
        'hidden py-10 px-4 flex-col items-center justify-center gap-3 text-center';
      errorOverlay.appendChild(createIcon('alert', 24, 'text-[#ff4d79]'));
      const errTxt = document.createElement('p');
      errTxt.className = 'text-xs sm:text-sm font-bold text-zinc-200';
      errTxt.textContent = `Halaman ${pageNum} gagal dimuat.`;

      const errBtns = document.createElement('div');
      errBtns.className = 'flex flex-wrap items-center justify-center gap-2';

      const retryPageBtn = document.createElement('button');
      retryPageBtn.type = 'button';
      retryPageBtn.className = 'trove-btn trove-btn-primary !min-h-[38px] !py-1.5 !px-3.5 text-xs';
      retryPageBtn.appendChild(createIcon('refresh', 14));
      const rSpan = document.createElement('span');
      rSpan.textContent = 'Muat Ulang Halaman';
      retryPageBtn.appendChild(rSpan);

      const refreshManifestBtn = document.createElement('button');
      refreshManifestBtn.type = 'button';
      refreshManifestBtn.className = 'trove-btn trove-btn-secondary !min-h-[38px] !py-1.5 !px-3.5 text-xs';
      refreshManifestBtn.textContent = 'Segarkan Halaman Chapter';
      refreshManifestBtn.addEventListener('click', () => loadChapter(true));

      errBtns.append(retryPageBtn, refreshManifestBtn);
      errorOverlay.append(errTxt, errBtns);

      if (!pageUrl) {
        placeholder.classList.add('hidden');
        errorOverlay.classList.remove('hidden');
        errorOverlay.classList.add('flex');
        errTxt.textContent = `URL halaman ${pageNum} tidak tersedia.`;
        retryPageBtn.classList.add('hidden');
        slot.append(placeholder, errorOverlay);
        return slot;
      }

      const img = document.createElement('img');
      img.src = pageUrl;
      img.alt = `Halaman ${pageNum}`;
      img.loading = isPagedMode || i < 4 ? 'eager' : 'lazy';
      img.decoding = 'async';
      img.referrerPolicy = 'no-referrer';
      img.className = `w-full h-auto block select-none ${isPagedMode ? 'cursor-pointer' : ''}`;

      if (isPagedMode) {
        img.title = 'Klik gambar untuk ke halaman berikutnya';
        img.addEventListener('click', () => {
          if (state.activePageIndex < totalPages) {
            state.activePageIndex += 1;
            renderNavBars();
            renderStage();
            stageHost.scrollIntoView({ behavior: 'smooth', block: 'start' });
          } else if (state.nextChapter) {
            goToReader(state.nextChapter.id, state.mangaId);
          }
        });
      }

      let autoRetries = 0;

      img.addEventListener('load', () => {
        autoRetries = 0;
        placeholder.classList.add('hidden');
        errorOverlay.classList.add('hidden');
        errorOverlay.classList.remove('flex');
        img.classList.remove('hidden');
        slot.classList.remove('min-h-[240px]');
      });

      img.addEventListener('error', () => {
        if (autoRetries < 2) {
          autoRetries += 1;
          const waitMs = autoRetries === 1 ? 750 : 1700;
          pTxt.textContent = `Mencoba ulang halaman ${pageNum} (${autoRetries}/2)...`;
          makeTimeout(() => {
            img.removeAttribute('src');
            requestAnimationFrame(() => {
              if (!disposed) img.src = pageUrl;
            });
          }, waitMs);
          return;
        }
        placeholder.classList.add('hidden');
        img.classList.add('hidden');
        errorOverlay.classList.remove('hidden');
        errorOverlay.classList.add('flex');
      });

      retryPageBtn.addEventListener('click', () => {
        autoRetries = 0;
        errorOverlay.classList.add('hidden');
        errorOverlay.classList.remove('flex');
        pTxt.textContent = `Memuat halaman ${pageNum} / ${totalPages}...`;
        placeholder.classList.remove('hidden');
        img.classList.remove('hidden');
        img.removeAttribute('src');
        requestAnimationFrame(() => {
          img.src = pageUrl;
        });
      });

      slot.append(placeholder, errorOverlay, img);
      return slot;
    }

    function renderStage() {
      stageHost.innerHTML = '';

      if (state.loading) {
        const skel = document.createElement('div');
        skel.className = 'trove-komiku-reader-stage rounded-2xl p-6 sm:p-10 flex flex-col items-center gap-4';
        const spinner = createIcon('loader', 28, 'trove-spin text-[var(--pop-yellow)]');
        const msg = document.createElement('p');
        msg.className = 'text-sm font-bold';
        msg.textContent = 'Memuat halaman komik langsung di KOMIKU...';
        skel.append(spinner, msg);
        stageHost.appendChild(skel);
        return;
      }

      if (state.error) {
        const extraBtns = document.createElement('div');
        extraBtns.className = 'flex flex-wrap items-center justify-center gap-2';

        if (state.nextChapter) {
          const jumpBtn = document.createElement('button');
          jumpBtn.type = 'button';
          jumpBtn.className = 'trove-btn trove-btn-blue text-xs sm:text-sm';
          jumpBtn.appendChild(createIcon('bookOpen', 15));
          const jLbl = document.createElement('span');
          jLbl.textContent = `Baca Ch. ${state.nextChapter.chapter || 'Tersedia'} (${String(state.nextChapter.language || '').toUpperCase()})`;
          jumpBtn.appendChild(jLbl);
          jumpBtn.addEventListener('click', () =>
            goToReader(state.nextChapter.id, state.mangaId)
          );
          extraBtns.appendChild(jumpBtn);
        }

        if (state.mangaId) {
          const backDetailBtn = document.createElement('button');
          backDetailBtn.type = 'button';
          backDetailBtn.className = 'trove-btn trove-btn-secondary text-xs sm:text-sm';
          backDetailBtn.textContent = 'Pilih Chapter Lain';
          backDetailBtn.addEventListener('click', () => goToManga(state.mangaId));
          extraBtns.appendChild(backDetailBtn);
        }

        stageHost.appendChild(
          createErrorCard(
            'Halaman Chapter Tidak Dapat Dimuat',
            state.error,
            () => loadChapter(true),
            extraBtns.children.length > 0 ? extraBtns : null
          )
        );
        return;
      }

      const pages = state.manifest?.data?.pages || [];
      if (!Array.isArray(pages) || pages.length === 0) {
        const extraBtns = document.createElement('div');
        extraBtns.className = 'flex flex-wrap items-center justify-center gap-2';
        if (state.nextChapter) {
          const jumpBtn = document.createElement('button');
          jumpBtn.type = 'button';
          jumpBtn.className = 'trove-btn trove-btn-blue text-xs sm:text-sm';
          jumpBtn.appendChild(createIcon('bookOpen', 15));
          const jLbl = document.createElement('span');
          jLbl.textContent = `Baca Ch. ${state.nextChapter.chapter || 'Tersedia'} di Sini`;
          jumpBtn.appendChild(jLbl);
          jumpBtn.addEventListener('click', () => goToReader(state.nextChapter.id, state.mangaId));
          extraBtns.appendChild(jumpBtn);
        }
        if (state.mangaId) {
          const backDetailBtn = document.createElement('button');
          backDetailBtn.type = 'button';
          backDetailBtn.className = 'trove-btn trove-btn-secondary text-xs sm:text-sm';
          backDetailBtn.textContent = 'Kembali ke Daftar Chapter';
          backDetailBtn.addEventListener('click', () => goToManga(state.mangaId));
          extraBtns.appendChild(backDetailBtn);
        }

        stageHost.appendChild(
          createErrorCard(
            'Halaman Tidak Tersedia di Server',
            'Chapter ini hanya berisi tautan penerbit luar sehingga gambar tidak tersedia untuk dibaca langsung di sini. Silakan pilih chapter atau bahasa lain yang tersedia.',
            null,
            extraBtns.children.length > 0 ? extraBtns : null
          )
        );
        return;
      }

      const stage = document.createElement('div');
      stage.className = 'trove-komiku-reader-stage rounded-2xl p-2 sm:p-5';

      const stack = document.createElement('div');
      stack.dataset.readerStack = 'true';
      stack.className = 'w-full mx-auto flex flex-col gap-2';
      applyReaderWidthClass(stack);

      if (state.readerMode === 'paged') {
        const safeIdx = Math.min(pages.length, Math.max(1, state.activePageIndex));
        state.activePageIndex = safeIdx;

        const pagerTop = document.createElement('div');
        pagerTop.className = 'flex items-center justify-between gap-2 pb-1 text-xs font-bold text-zinc-200';

        const prevPgBtn = document.createElement('button');
        prevPgBtn.type = 'button';
        prevPgBtn.className = 'trove-btn trove-btn-secondary !min-h-[36px] !py-1 !px-3 text-xs';
        prevPgBtn.disabled = safeIdx <= 1 && !state.prevChapter;
        prevPgBtn.appendChild(createIcon('chevronLeft', 14));
        const pLbl = document.createElement('span');
        pLbl.textContent = safeIdx > 1 ? 'Hal. Sebelumnya' : state.prevChapter ? 'Ch. Sebelumnya' : 'Awal';
        prevPgBtn.appendChild(pLbl);
        prevPgBtn.addEventListener('click', () => {
          if (safeIdx > 1) {
            state.activePageIndex -= 1;
            renderNavBars();
            renderStage();
          } else if (state.prevChapter) {
            goToReader(state.prevChapter.id, state.mangaId);
          }
        });

        const pgBadge = document.createElement('span');
        pgBadge.className = 'tabular-nums';
        pgBadge.textContent = `Halaman ${safeIdx} / ${pages.length}`;

        const nextPgBtn = document.createElement('button');
        nextPgBtn.type = 'button';
        nextPgBtn.className = 'trove-btn trove-btn-blue !min-h-[36px] !py-1 !px-3 text-xs';
        nextPgBtn.disabled = safeIdx >= pages.length && !state.nextChapter;
        const nLbl = document.createElement('span');
        nLbl.textContent = safeIdx < pages.length ? 'Hal. Berikutnya' : state.nextChapter ? 'Lanjut Chapter' : 'Selesai';
        nextPgBtn.appendChild(nLbl);
        nextPgBtn.appendChild(createIcon('chevronRight', 14));
        nextPgBtn.addEventListener('click', () => {
          if (safeIdx < pages.length) {
            state.activePageIndex += 1;
            renderNavBars();
            renderStage();
          } else if (state.nextChapter) {
            goToReader(state.nextChapter.id, state.mangaId);
          }
        });

        pagerTop.append(prevPgBtn, pgBadge, nextPgBtn);
        stack.appendChild(pagerTop);
        stack.appendChild(buildPageSlot(pages[safeIdx - 1], safeIdx - 1, pages.length, true));

        // Preload halaman berikutnya agar perpindahan mulus
        if (safeIdx < pages.length) {
          const nextUrl = resolveKomikuImageUrl(pages[safeIdx]?.url);
          if (nextUrl) {
            const preload = new Image();
            preload.referrerPolicy = 'no-referrer';
            preload.src = nextUrl;
          }
        }
      } else {
        const pageElements = [];
        pages.forEach((page, i) => {
          const slot = buildPageSlot(page, i, pages.length, false);
          stack.appendChild(slot);
          if (slot.dataset.pageNum) pageElements.push(slot);
        });

        if (typeof IntersectionObserver !== 'undefined' && pageElements.length > 0) {
          const io = new IntersectionObserver(
            (entries) => {
              for (const entry of entries) {
                if (entry.isIntersecting) {
                  const n = Number(entry.target.dataset.pageNum || 1);
                  if (n && n !== state.activePageIndex) {
                    state.activePageIndex = n;
                    const counter = headerHost.querySelector('[data-page-counter="true"]');
                    if (counter) {
                      counter.textContent = `Halaman ${n} / ${pages.length}`;
                    }
                  }
                }
              }
            },
            { threshold: 0.35 }
          );
          pageElements.forEach((el) => io.observe(el));
          observers.add(io);
        }
      }

      stage.appendChild(stack);
      stageHost.appendChild(stage);
    }

    async function loadChapterMetaAndAdjacent(resolvedMangaId, chData, ctrl) {
      if (!resolvedMangaId) return;
      const lang = chData?.language || 'en';
      const [detailRes, chapRes] = await Promise.allSettled([
        fetchKomikuMangaDetail(resolvedMangaId, { signal: ctrl.signal }),
        fetchAllKomikuMangaChapters(resolvedMangaId, {
          language: lang === 'id' || lang === 'en' ? 'all' : lang,
          signal: ctrl.signal,
          onBatch: ({ chapters }) => {
            if (disposed || !Array.isArray(chapters) || chapters.length === 0) return;
            const sameLang = chapters.filter((c) => c.language === lang);
            const listForNav =
              sameLang.some((c) => isChapterHostedReadable(c)) && sameLang.length > 1
                ? sameLang
                : chapters;
            if (listForNav.some((c) => isChapterHostedReadable(c))) {
              computeAdjacentChapters(listForNav);
            }
          },
        }),
      ]);

      if (disposed) return;

      if (detailRes.status === 'fulfilled' && detailRes.value?.data) {
        state.mangaTitle = detailRes.value.data.title || '';
        if (chData) {
          saveKomikuProgress(resolvedMangaId, chData, state.mangaTitle);
        }
      }

      if (chapRes.status === 'fulfilled' && Array.isArray(chapRes.value?.data)) {
        const allList = chapRes.value.data;
        const sameLang = allList.filter((c) => c.language === lang);
        const listForNav = sameLang.some((c) => isChapterHostedReadable(c)) && sameLang.length > 1 ? sameLang : allList;
        if (listForNav.some((c) => isChapterHostedReadable(c))) {
          computeAdjacentChapters(listForNav);
          return;
        }
      }

      // Jika di ID + EN belum ketemu chapter readable untuk navigasi/pemulihan, coba cari bahasa alternatif
      const fb = await findReadableFallbackChapters(resolvedMangaId, { signal: ctrl.signal }).catch(() => null);
      if (disposed) return;
      if (fb && fb.language) {
        const fullFb = await fetchAllKomikuMangaChapters(resolvedMangaId, {
          language: fb.language,
          signal: ctrl.signal,
        }).catch(() => fb);
        if (disposed) return;
        if (Array.isArray(fullFb?.data)) {
          computeAdjacentChapters(fullFb.data);
          return;
        }
      }
      renderNavBars();
    }

    async function loadChapter(force = false) {
      const ctrl = makeController();
      state.loading = true;
      state.error = '';
      state.activePageIndex = 1;
      renderNavBars();
      renderStage();

      try {
        const res = await fetchKomikuChapterPages(chapterId, { force, signal: ctrl.signal });
        if (disposed) return;
        state.manifest = res;
        const resolvedMangaId = state.mangaId || res?.data?.mangaId || '';
        state.mangaId = resolvedMangaId;
        state.loading = false;
        if (resolvedMangaId && res?.data) {
          saveKomikuProgress(resolvedMangaId, res.data, state.mangaTitle);
        }
        renderNavBars();
        renderStage();
        loadChapterMetaAndAdjacent(resolvedMangaId, res?.data, ctrl);
      } catch (err) {
        if (disposed || (err instanceof Error && err.name === 'AbortError')) return;
        state.loading = false;
        state.error = err instanceof Error ? err.message : 'Gagal memuat chapter.';
        if (state.mangaId) {
          loadChapterMetaAndAdjacent(state.mangaId, null, ctrl);
        }
        renderNavBars();
        renderStage();
      }
    }

    loadChapter(false);
    return wrap;
  }

  // =========================================================================
  // VIEW 2: MANGA DETAIL + SMART AUTO-LANGUAGE CHAPTER LIST
  // =========================================================================
  function renderMangaDetailView(mangaId) {
    const wrap = document.createElement('div');
    wrap.className = 'flex flex-col gap-5 trove-fade-in';

    const state = {
      detailLoading: true,
      detailError: '',
      manga: null,
      chaptersLoading: true,
      chaptersSyncingMore: false,
      chaptersExpectedTotal: 0,
      chaptersError: '',
      chapters: [],
      chaptersPagination: null,
      language: 'all',
      autoNotice: '',
      onlyReadable: true,
      sortAsc: true,
      chapterFilterQuery: '',
    };

    const topBar = document.createElement('div');
    topBar.className = 'flex items-center justify-between gap-3 flex-wrap';
    const backBtn = document.createElement('button');
    backBtn.type = 'button';
    backBtn.className = 'trove-btn trove-btn-secondary text-xs sm:text-sm';
    backBtn.appendChild(createIcon('arrowLeft', 16));
    const backTxt = document.createElement('span');
    backTxt.textContent = komikuSessionState.searchQuery
      ? `Kembali ke Hasil "${komikuSessionState.searchQuery}"`
      : 'Kembali ke Daftar KOMIKU';
    backBtn.appendChild(backTxt);
    backBtn.addEventListener('click', goHome);
    topBar.appendChild(backBtn);

    const detailHost = document.createElement('div');
    const chaptersHost = document.createElement('div');
    wrap.append(topBar, detailHost, chaptersHost, createComplianceBanner());

    function renderDetailSection() {
      detailHost.innerHTML = '';
      if (state.detailLoading) {
        const sk = document.createElement('div');
        sk.className =
          'trove-surface-sm rounded-2xl p-5 sm:p-6 grid grid-cols-1 md:grid-cols-[220px_1fr] gap-5';
        const c = document.createElement('div');
        c.className = 'aspect-[3/4] w-44 md:w-full rounded-xl trove-skeleton mx-auto md:mx-0';
        const r = document.createElement('div');
        r.className = 'flex flex-col gap-3';
        for (let i = 0; i < 4; i += 1) {
          const line = document.createElement('div');
          line.className = `${i === 0 ? 'h-7 w-2/3' : 'h-4 w-full'} rounded trove-skeleton`;
          r.appendChild(line);
        }
        sk.append(c, r);
        detailHost.appendChild(sk);
        return;
      }

      if (state.detailError || !state.manga) {
        detailHost.appendChild(
          createErrorCard(
            'Gagal Memuat Detail Manga',
            state.detailError || 'Detail manga tidak tersedia.',
            () => loadDetail(true)
          )
        );
        return;
      }

      const m = state.manga;
      const box = document.createElement('div');
      box.className =
        'trove-surface-sm rounded-2xl p-5 sm:p-6 grid grid-cols-1 md:grid-cols-[220px_1fr] gap-5 sm:gap-6';

      const coverCol = document.createElement('div');
      coverCol.className = 'w-44 sm:w-52 md:w-full mx-auto md:mx-0 flex flex-col gap-2.5';
      coverCol.appendChild(createCoverElement(m.cover, m.title, 'aspect-[3/4]'));

      // Tombol aksi cepat di bawah cover
      const readableList = sortChaptersList(
        state.chapters.filter((c) => isChapterHostedReadable(c)),
        true
      );
      const savedProg = getKomikuProgress(m.id);

      if (savedProg?.chapterId) {
        const contBtn = document.createElement('button');
        contBtn.type = 'button';
        contBtn.className = 'trove-btn trove-btn-blue w-full text-xs !min-h-[42px]';
        contBtn.appendChild(createIcon('bookOpen', 15));
        const cSpan = document.createElement('span');
        cSpan.textContent = savedProg.chapter
          ? `Lanjut Ch. ${savedProg.chapter}`
          : 'Lanjut Membaca';
        contBtn.appendChild(cSpan);
        contBtn.addEventListener('click', () => goToReader(savedProg.chapterId, m.id));
        coverCol.appendChild(contBtn);
      } else if (readableList.length > 0) {
        const firstCh = readableList[0];
        const startBtn = document.createElement('button');
        startBtn.type = 'button';
        startBtn.className = 'trove-btn trove-btn-blue w-full text-xs !min-h-[42px]';
        startBtn.appendChild(createIcon('bookOpen', 15));
        const sSpan = document.createElement('span');
        sSpan.textContent = firstCh.chapter ? `Mulai Ch. ${firstCh.chapter}` : 'Mulai Baca';
        startBtn.appendChild(sSpan);
        startBtn.addEventListener('click', () => goToReader(firstCh.id, m.id));
        coverCol.appendChild(startBtn);
      }

      const thumbBtn = createThumbUpButton(m, showToast, null, false);
      thumbBtn.classList.add('w-full', '!min-h-[40px]');
      coverCol.appendChild(thumbBtn);

      const infoCol = document.createElement('div');
      infoCol.className = 'min-w-0 flex flex-col gap-3';

      const metaParts = [];
      const st = formatKomikuStatus(m.status);
      if (st) metaParts.push(st);
      if (m.year) metaParts.push(String(m.year));
      if (m.originalLanguage) metaParts.push(`Asal: ${String(m.originalLanguage).toUpperCase()}`);
      if (m.contentRating) metaParts.push(`Rating: ${m.contentRating}`);

      if (metaParts.length > 0) {
        const metaLine = document.createElement('p');
        metaLine.className = 'text-xs font-extrabold text-[var(--pop-blue)] dark:text-[#93c5fd]';
        metaLine.textContent = metaParts.join(' · ');
        infoCol.appendChild(metaLine);
      }

      const h2 = document.createElement('h2');
      h2.className = 'text-xl sm:text-2xl font-extrabold text-[var(--text-primary)] leading-tight';
      h2.textContent = m.title || 'Judul Tidak Tersedia';
      infoCol.appendChild(h2);

      const altTitles = extractKomikuAltTitles(m);
      if (altTitles.length > 0) {
        const altP = document.createElement('p');
        altP.className = 'text-xs sm:text-sm text-[var(--text-muted)] font-medium leading-relaxed';
        altP.textContent = `Judul Alternatif: ${altTitles.slice(0, 6).join(' · ')}`;
        infoCol.appendChild(altP);
      }

      const authors = Array.isArray(m.authors) ? m.authors.map((a) => a?.name).filter(Boolean) : [];
      const artists = Array.isArray(m.artists) ? m.artists.map((a) => a?.name).filter(Boolean) : [];
      if (authors.length > 0 || artists.length > 0) {
        const creatorP = document.createElement('p');
        creatorP.className = 'text-xs sm:text-sm font-bold text-[var(--text-secondary)]';
        const parts = [];
        if (authors.length > 0) parts.push(`Penulis: ${authors.join(', ')}`);
        if (artists.length > 0) parts.push(`Ilustrator: ${artists.join(', ')}`);
        creatorP.textContent = parts.join(' · ');
        infoCol.appendChild(creatorP);
      }

      const tags = Array.isArray(m.tags) ? m.tags.map((t) => t?.name).filter(Boolean) : [];
      if (tags.length > 0) {
        const genreP = document.createElement('p');
        genreP.className = 'text-xs font-semibold text-[var(--text-secondary)] leading-relaxed';
        genreP.textContent = `Genre & Tema: ${tags.join(' · ')}`;
        infoCol.appendChild(genreP);
      }

      if (m.description) {
        const descWrap = document.createElement('div');
        descWrap.className =
          'pt-2 border-t border-[var(--border-ink)]/15 text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed flex flex-col gap-2';
        String(m.description)
          .split(/\n{2,}/)
          .map((p) => p.trim())
          .filter(Boolean)
          .forEach((para) => {
            const pEl = document.createElement('p');
            pEl.textContent = para;
            descWrap.appendChild(pEl);
          });
        infoCol.appendChild(descWrap);
      }

      box.append(coverCol, infoCol);
      detailHost.appendChild(box);
    }

    function renderChaptersSection() {
      chaptersHost.innerHTML = '';

      const box = document.createElement('div');
      box.className = 'trove-surface-sm rounded-2xl p-4 sm:p-6 flex flex-col gap-4';

      const readableCount = state.chapters.filter((c) => isChapterHostedReadable(c)).length;
      const unavailableCount = state.chapters.length - readableCount;

      const head = document.createElement('div');
      head.className = 'flex flex-col sm:flex-row sm:items-center justify-between gap-3';

      const titleSide = document.createElement('div');
      const h3 = document.createElement('h3');
      h3.className = 'text-lg sm:text-xl font-extrabold text-[var(--text-primary)]';
      h3.textContent = 'Daftar Chapter';
      const sub = document.createElement('p');
      sub.className = 'text-xs text-[var(--text-muted)] font-medium mt-0.5 tabular-nums';
      const total = state.chaptersPagination?.total || state.chaptersExpectedTotal;
      if (state.chaptersLoading && state.chapters.length === 0) {
        sub.textContent = 'Memuat seluruh chapter yang tersedia...';
      } else if (state.chaptersSyncingMore) {
        sub.textContent = `Memuat semua chapter (${state.chapters.length}${
          total > state.chapters.length ? ` / ${total}` : '+'
        })...`;
      } else {
        const countLabel = `${state.chapters.length} chapter tersedia`;
        sub.textContent =
          readableCount < state.chapters.length
            ? `${countLabel} · ${readableCount} siap dibaca langsung`
            : countLabel;
      }
      titleSide.append(h3, sub);

      const controls = document.createElement('div');
      controls.className = 'flex items-center gap-2 flex-wrap';

      const chFilterInput = document.createElement('input');
      chFilterInput.type = 'search';
      chFilterInput.value = state.chapterFilterQuery;
      chFilterInput.placeholder = 'Cari ch. (misal: 150)...';
      chFilterInput.className = 'trove-input w-40 sm:w-44 !min-h-[40px] !py-1.5 text-xs font-semibold';

      const baseLangValues = ['all', 'id', 'en', 'ms', 'pt-br', 'es', 'es-la', 'fr', 'ja'];
      if (state.language && !baseLangValues.includes(state.language)) {
        baseLangValues.push(state.language);
      }
      const langSelect = createDropdown({
        ariaLabel: 'Bahasa chapter',
        value: state.language,
        className: 'w-48',
        options: baseLangValues.map((val) => ({
          value: val,
          label: KOMIKU_LANGUAGE_LABELS[val] || val.toUpperCase(),
        })),
        onChange: (val) => {
          state.language = val || 'all';
          state.autoNotice = '';
          state.chapters = [];
          state.chaptersExpectedTotal = 0;
          loadChapters(true, false);
        },
      });

      const sortBtn = document.createElement('button');
      sortBtn.type = 'button';
      sortBtn.className = 'trove-btn trove-btn-secondary !min-h-[40px] !py-1.5 !px-3 text-xs';
      sortBtn.appendChild(createIcon(state.sortAsc ? 'arrowUp' : 'arrowDown', 14));
      const sortTxt = document.createElement('span');
      sortTxt.textContent = state.sortAsc ? 'Urut: Ch. Awal' : 'Urut: Terbaru';
      sortBtn.appendChild(sortTxt);
      sortBtn.addEventListener('click', () => {
        state.sortAsc = !state.sortAsc;
        renderChaptersSection();
      });

      controls.append(chFilterInput, langSelect, sortBtn);

      if (unavailableCount > 0 && readableCount > 0) {
        const filterBtn = document.createElement('button');
        filterBtn.type = 'button';
        filterBtn.className = state.onlyReadable
          ? 'trove-btn trove-btn-blue !min-h-[40px] !py-1.5 !px-3 text-xs'
          : 'trove-btn trove-btn-secondary !min-h-[40px] !py-1.5 !px-3 text-xs';
        filterBtn.textContent = state.onlyReadable
          ? `Siap Baca (${readableCount})`
          : `Semua (${state.chapters.length})`;
        filterBtn.addEventListener('click', () => {
          state.onlyReadable = !state.onlyReadable;
          renderChaptersSection();
        });
        controls.appendChild(filterBtn);
      }

      head.append(titleSide, controls);
      box.appendChild(head);

      if (state.autoNotice) {
        const infoBar = document.createElement('p');
        infoBar.className =
          'rounded-xl border border-[var(--border-ink)]/30 bg-[var(--pop-blue-soft)] px-3.5 py-2 text-xs font-bold text-[var(--text-primary)]';
        infoBar.textContent = state.autoNotice;
        box.appendChild(infoBar);
      }

      if (state.chaptersLoading && state.chapters.length === 0) {
        const sk = document.createElement('div');
        sk.className = 'flex flex-col gap-2.5';
        for (let i = 0; i < 6; i += 1) {
          const row = document.createElement('div');
          row.className = 'h-16 rounded-xl trove-skeleton border border-[var(--border-ink)]/15';
          sk.appendChild(row);
        }
        box.appendChild(sk);
        chaptersHost.appendChild(box);
        return;
      }

      if (state.chaptersError && state.chapters.length === 0) {
        box.appendChild(
          createErrorCard('Gagal Memuat Daftar Chapter', state.chaptersError, () =>
            loadChapters(true, false)
          )
        );
        chaptersHost.appendChild(box);
        return;
      }

      if (state.chapters.length === 0) {
        const empty = document.createElement('div');
        empty.className =
          'rounded-xl border-2 border-dashed border-[var(--border-ink)]/25 p-6 text-center flex flex-col items-center gap-2.5';
        empty.appendChild(createIcon('bookOpen', 24, 'text-[var(--text-muted)]'));
        const ep = document.createElement('p');
        ep.className = 'text-sm font-bold text-[var(--text-primary)]';
        ep.textContent =
          state.language === 'all'
            ? 'Belum ada chapter yang tersedia untuk dibaca langsung di KOMIKU pada judul ini.'
            : `Belum ada chapter untuk bahasa "${KOMIKU_LANGUAGE_LABELS[state.language] || state.language.toUpperCase()}".`;
        empty.appendChild(ep);

        const actionWrap = document.createElement('div');
        actionWrap.className = 'flex flex-wrap items-center justify-center gap-2';
        if (state.language !== 'all') {
          const switchBtn = document.createElement('button');
          switchBtn.type = 'button';
          switchBtn.className = 'trove-btn trove-btn-primary !min-h-[38px] !py-1.5 !px-3.5 text-xs';
          switchBtn.textContent = 'Cari Semua Bahasa Tersedia';
          switchBtn.addEventListener('click', () => {
            state.language = 'all';
            loadChapters(true, true);
          });
          actionWrap.appendChild(switchBtn);
        }
        empty.appendChild(actionWrap);
        box.appendChild(empty);
        chaptersHost.appendChild(box);
        return;
      }

      const listEl = document.createElement('div');
      listEl.className = 'flex flex-col gap-2.5';
      const savedProg = getKomikuProgress(mangaId);

      const renderFilteredRows = () => {
        listEl.innerHTML = '';
        const baseList =
          state.onlyReadable && readableCount > 0
            ? state.chapters.filter((c) => isChapterHostedReadable(c))
            : state.chapters;
        const q = state.chapterFilterQuery.trim().toLowerCase();
        const filtered = q
          ? baseList.filter(
              (ch) =>
                String(ch.chapter || '').toLowerCase().includes(q) ||
                String(ch.title || '').toLowerCase().includes(q)
            )
          : baseList;
        const sorted = sortChaptersList(filtered, state.sortAsc);

        if (sorted.length === 0) {
          const noMatch = document.createElement('p');
          noMatch.className = 'text-xs font-semibold text-[var(--text-muted)] py-4 text-center';
          noMatch.textContent = `Chapter "${state.chapterFilterQuery}" tidak ditemukan.`;
          listEl.appendChild(noMatch);
          return;
        }

        sorted.forEach((ch) => {
          const readable = isChapterHostedReadable(ch);
          const isLastRead = savedProg?.chapterId === ch.id;

          const row = document.createElement('div');
          row.className = `rounded-xl border-2 border-[var(--border-ink)] p-3 sm:p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
            isLastRead ? 'bg-[var(--pop-blue-soft)]' : 'bg-[var(--bg-canvas)]'
          } ${readable ? 'cursor-pointer hover:border-[var(--pop-blue)] transition-colors' : ''}`;
          if (readable) {
            row.addEventListener('click', () => goToReader(ch.id, mangaId));
          }

          const left = document.createElement('div');
          left.className = 'min-w-0 flex-1 flex flex-col gap-1';

          const titleLine = document.createElement('div');
          titleLine.className = 'flex flex-wrap items-center gap-2';
          const chNum = document.createElement('span');
          chNum.className = 'text-sm font-extrabold text-[var(--text-primary)] tabular-nums';
          chNum.textContent = formatChapterLabel(ch);
          titleLine.appendChild(chNum);

          if (isLastRead) {
            const lastSpan = document.createElement('span');
            lastSpan.className =
              'px-2 py-0.5 rounded-md border border-[var(--border-ink)] bg-[var(--pop-yellow)] text-[#111111] text-[10px] font-extrabold';
            lastSpan.textContent = 'Terakhir Dibaca';
            titleLine.appendChild(lastSpan);
          }

          if (ch.title) {
            const chTitle = document.createElement('span');
            chTitle.className = 'text-xs sm:text-sm font-semibold text-[var(--text-secondary)] truncate';
            chTitle.textContent = `— ${ch.title}`;
            titleLine.appendChild(chTitle);
          }

          const subLine = document.createElement('div');
          subLine.className = 'flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--text-muted)]';
          const infoParts = [];
          if (ch.language) infoParts.push(String(ch.language).toUpperCase());
          if (typeof ch.pages === 'number' && ch.pages > 0) infoParts.push(`${ch.pages} hal`);
          else infoParts.push('Hanya tautan penerbit luar');
          const d = formatKomikuDate(ch.readableAt);
          if (d) infoParts.push(d);
          if (infoParts.length > 0) {
            const metaSpan = document.createElement('span');
            metaSpan.className = 'font-semibold tabular-nums';
            metaSpan.textContent = infoParts.join(' · ');
            subLine.appendChild(metaSpan);
          }
          const grpLine = renderScanlationGroupsLine(ch.scanlationGroups);
          if (grpLine) subLine.appendChild(grpLine);

          left.append(titleLine, subLine);

          const right = document.createElement('div');
          right.className = 'flex items-center gap-2 shrink-0';

          if (readable) {
            const readBtn = document.createElement('button');
            readBtn.type = 'button';
            readBtn.className = 'trove-btn trove-btn-blue !min-h-[40px] !py-1.5 !px-3.5 text-xs';
            readBtn.appendChild(createIcon('bookOpen', 14));
            const rTxt = document.createElement('span');
            rTxt.textContent = 'Baca Langsung';
            readBtn.appendChild(rTxt);
            readBtn.addEventListener('click', (e) => {
              e.stopPropagation();
              goToReader(ch.id, mangaId);
            });
            right.appendChild(readBtn);
          } else {
            const unavailTag = document.createElement('span');
            unavailTag.className =
              'px-2.5 py-1 rounded-lg border border-[var(--border-ink)]/25 text-[11px] font-bold text-[var(--text-muted)]';
            unavailTag.textContent = 'Tidak Tersedia di Reader';
            right.appendChild(unavailTag);
          }

          row.append(left, right);
          listEl.appendChild(row);
        });
      };

      chFilterInput.addEventListener('input', () => {
        state.chapterFilterQuery = chFilterInput.value;
        renderFilteredRows();
      });

      renderFilteredRows();
      box.appendChild(listEl);

      chaptersHost.appendChild(box);
    }

    async function loadDetail(force = false) {
      const ctrl = makeController();
      state.detailLoading = true;
      state.detailError = '';
      renderDetailSection();
      try {
        const res = await fetchKomikuMangaDetail(mangaId, { force, signal: ctrl.signal });
        if (disposed) return;
        state.manga = res?.data || null;
        state.detailLoading = false;
        renderDetailSection();
      } catch (err) {
        if (disposed || (err instanceof Error && err.name === 'AbortError')) return;
        state.detailLoading = false;
        state.detailError = err instanceof Error ? err.message : 'Gagal memuat detail.';
        renderDetailSection();
      }
    }

    async function loadChapters(force = false, allowAutoFallback = true) {
      const ctrl = makeController();
      state.chaptersLoading = true;
      state.chaptersSyncingMore = false;
      state.chaptersError = '';
      renderChaptersSection();
      try {
        const res = await fetchAllKomikuMangaChapters(mangaId, {
          language: state.language,
          force,
          signal: ctrl.signal,
          onBatch: ({ chapters, total: batchTotal, done }) => {
            if (disposed) return;
            if (!done && Array.isArray(chapters) && chapters.length > 0) {
              state.chapters = chapters;
              state.chaptersExpectedTotal = batchTotal;
              state.chaptersLoading = false;
              state.chaptersSyncingMore = chapters.length < batchTotal;
              renderChaptersSection();
              renderDetailSection();
            }
          },
        });
        if (disposed) return;
        let incoming = Array.isArray(res?.data) ? res.data : [];
        let pagination = res?.pagination || null;

        // Auto-discovery cerdas: jika ID + EN tidak punya chapter yang siap dibaca langsung,
        // otomatis cari bahasa lain di katalog dan muat seluruh chapternya agar bisa langsung dibaca di KOMIKU.
        const hasReadableIncoming = incoming.some((c) => isChapterHostedReadable(c));
        if (allowAutoFallback && !hasReadableIncoming) {
          const fbRes = await findReadableFallbackChapters(mangaId, {
            skipLanguages: state.language === 'all' ? ['id', 'en'] : [state.language],
            limit: 100,
            force,
            signal: ctrl.signal,
          }).catch(() => null);
          if (disposed) return;
          if (fbRes && fbRes.language) {
            const fullFb = await fetchAllKomikuMangaChapters(mangaId, {
              language: fbRes.language,
              force,
              signal: ctrl.signal,
            }).catch(() => fbRes);
            if (disposed) return;
            if (Array.isArray(fullFb?.data) && fullFb.data.some((c) => isChapterHostedReadable(c))) {
              const fbLabel = KOMIKU_LANGUAGE_LABELS[fbRes.language] || fbRes.language.toUpperCase();
              state.language = fbRes.language;
              state.autoNotice = `Chapter Indonesia & Inggris belum memiliki gambar di server — otomatis menampilkan seluruh chapter bahasa ${fbLabel} agar bisa langsung dibaca di sini.`;
              incoming = fullFb.data;
              pagination = fullFb.pagination || null;
            }
          } else if (incoming.length > 0) {
            state.autoNotice =
              'Chapter yang terdaftar pada bahasa ini hanya berupa tautan penerbit eksternal yang tidak mengizinkan baca di luar situsnya.';
          }
        }

        state.chapters = incoming;
        state.chaptersPagination = pagination;
        state.chaptersExpectedTotal = pagination?.total || incoming.length;
        state.chaptersLoading = false;
        state.chaptersSyncingMore = false;
        renderChaptersSection();
        renderDetailSection();
      } catch (err) {
        if (disposed || (err instanceof Error && err.name === 'AbortError')) return;
        state.chaptersLoading = false;
        state.chaptersSyncingMore = false;
        state.chaptersError = err instanceof Error ? err.message : 'Gagal memuat daftar chapter.';
        renderChaptersSection();
      }
    }

    loadDetail(false);
    loadChapters(false, true);
    return wrap;
  }

  // =========================================================================
  // VIEW 1: KOMIKU DISCOVERY, LIKED STRIP & SEARCH HOME
  // =========================================================================
  function renderDiscoveryView() {
    const wrap = document.createElement('div');
    wrap.className = 'flex flex-col gap-5 trove-fade-in';

    const state = {
      health: null,
      providers: [],
      trendingLoading: true,
      trendingError: '',
      trending: [],
      latestLoading: true,
      latestError: '',
      latest: [],
      latestLanguage: komikuSessionState.latestLanguage || 'all',
      searchQuery: komikuSessionState.searchQuery || '',
      searchLoading: false,
      searchError: '',
      searchResults: Array.isArray(komikuSessionState.searchItems)
        ? [...komikuSessionState.searchItems]
        : [],
      searchPagination: komikuSessionState.searchPagination || null,
      searchOffset: 0,
      searchLimit: 20,
    };

    let searchSeq = 0;
    let searchAbort = null;
    let debounceTimer = null;

    // 1. Search Bar + Provider Status Card
    const searchCard = document.createElement('div');
    searchCard.className = 'trove-surface-sm rounded-2xl p-4 sm:p-5 flex flex-col gap-3.5';

    const searchForm = document.createElement('form');
    searchForm.className = 'flex flex-col sm:flex-row gap-2.5';

    const inputWrap = document.createElement('div');
    inputWrap.className = 'relative flex-1 min-w-0';

    const searchIcon = createIcon(
      'search',
      17,
      'absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] pointer-events-none'
    );

    const searchInput = document.createElement('input');
    searchInput.type = 'search';
    searchInput.value = state.searchQuery;
    searchInput.placeholder = 'Cari judul manga, manhwa, atau manhua (contoh: Naruto, Eminence, Slime)...';
    searchInput.className = 'trove-input w-full !pl-10 !pr-9 text-sm font-semibold';

    const clearBtn = document.createElement('button');
    clearBtn.type = 'button';
    clearBtn.setAttribute('aria-label', 'Bersihkan pencarian');
    clearBtn.className = `${
      state.searchQuery ? 'flex' : 'hidden'
    } absolute right-2.5 top-1/2 -translate-y-1/2 w-7 h-7 rounded-lg items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer`;
    clearBtn.appendChild(createIcon('x', 15));

    inputWrap.append(searchIcon, searchInput, clearBtn);

    const submitBtn = document.createElement('button');
    submitBtn.type = 'submit';
    submitBtn.className = 'trove-btn trove-btn-blue text-sm';
    submitBtn.appendChild(createIcon('search', 16));
    const subSpan = document.createElement('span');
    subSpan.textContent = 'Cari Manga';
    submitBtn.appendChild(subSpan);

    searchForm.append(inputWrap, submitBtn);

    const providerBar = document.createElement('div');
    providerBar.className =
      'flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-secondary)] pt-1';

    searchCard.append(searchForm, providerBar);

    const searchResultsHost = document.createElement('div');
    const likedHost = document.createElement('div');
    const discoveryHost = document.createElement('div');
    discoveryHost.className = 'flex flex-col gap-6';

    wrap.append(searchCard, searchResultsHost, likedHost, discoveryHost, createComplianceBanner());

    function renderProviderBar() {
      providerBar.innerHTML = '';
      const left = document.createElement('div');
      left.className = 'flex flex-wrap items-center gap-x-3 gap-y-1 font-semibold';

      const prov = state.providers[0];
      const provName = prov?.name || state.health?.provider || 'MangaDex';
      const statusText = state.health?.status === 'ok' ? 'Layanan aktif' : 'Sumber katalog';

      const s1 = document.createElement('span');
      s1.className = 'text-[var(--text-primary)] font-extrabold';
      s1.textContent = `${provName} · ${statusText}`;
      left.appendChild(s1);

      if (Array.isArray(prov?.formats) && prov.formats.length > 0) {
        const s2 = document.createElement('span');
        s2.className = 'text-[var(--text-muted)]';
        s2.textContent = prov.formats.map((f) => f.toUpperCase()).join(' / ');
        left.appendChild(s2);
      }

      if (prov?.note) {
        const noteP = document.createElement('p');
        noteP.className = 'text-[11px] text-[var(--text-muted)]';
        noteP.textContent = prov.note;
        providerBar.append(left, noteP);
        return;
      }

      providerBar.appendChild(left);
    }

    function renderLikedSection() {
      likedHost.innerHTML = '';
      const likedItems = getLikedKomikuList();
      if (likedItems.length === 0 || state.searchQuery.trim()) return;

      const sec = document.createElement('section');
      sec.className = 'flex flex-col gap-3';

      const head = document.createElement('div');
      head.className = 'flex items-center justify-between gap-2';
      const titleWrap = document.createElement('div');
      titleWrap.className = 'flex items-center gap-2';
      titleWrap.appendChild(createIcon('thumbsUp', 18, 'text-[var(--pop-blue)]'));
      const h2 = document.createElement('h2');
      h2.className = 'text-base sm:text-lg font-extrabold text-[var(--text-primary)]';
      h2.textContent = `Komik Thumb Naik (${likedItems.length})`;
      titleWrap.appendChild(h2);
      head.appendChild(titleWrap);
      sec.appendChild(head);

      const grid = document.createElement('div');
      grid.className = 'grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-5';
      likedItems.slice(0, 8).forEach((m) => {
        grid.appendChild(
          createMangaCard(m, (item) => goToManga(item.id), {
            showToast,
            onQuickResume: (chId, mId) => goToReader(chId, mId),
            onLikeChange: () => {
              renderLikedSection();
              renderDiscoverySections();
            },
          })
        );
      });
      sec.appendChild(grid);
      likedHost.appendChild(sec);
    }

    function renderSearchSection() {
      searchResultsHost.innerHTML = '';
      const q = state.searchQuery.trim();
      if (!q) {
        discoveryHost.classList.remove('hidden');
        renderLikedSection();
        return;
      }
      discoveryHost.classList.add('hidden');
      likedHost.innerHTML = '';

      const section = document.createElement('div');
      section.className = 'flex flex-col gap-3.5';

      const head = document.createElement('div');
      head.className = 'flex flex-wrap items-center justify-between gap-2';
      const h2 = document.createElement('h2');
      h2.className = 'text-lg sm:text-xl font-extrabold text-[var(--text-primary)]';
      const total = state.searchPagination?.total;
      h2.textContent =
        typeof total === 'number' && !state.searchLoading
          ? `Hasil Pencarian "${q}" (${total})`
          : `Hasil Pencarian "${q}"`;

      const resetBtn = document.createElement('button');
      resetBtn.type = 'button';
      resetBtn.className = 'trove-btn trove-btn-secondary !min-h-[38px] !py-1.5 !px-3 text-xs';
      resetBtn.textContent = 'Tutup Pencarian';
      resetBtn.addEventListener('click', () => clearSearch());

      head.append(h2, resetBtn);
      section.appendChild(head);

      if (state.searchLoading && state.searchResults.length === 0) {
        section.appendChild(createSkeletonGrid(8));
        searchResultsHost.appendChild(section);
        return;
      }

      if (state.searchError && state.searchResults.length === 0) {
        section.appendChild(
          createErrorCard('Pencarian Gagal', state.searchError, () =>
            runSearch(state.searchQuery, { append: false, force: true })
          )
        );
        searchResultsHost.appendChild(section);
        return;
      }

      if (!state.searchLoading && state.searchResults.length === 0) {
        const empty = document.createElement('div');
        empty.className =
          'trove-surface-sm rounded-2xl p-6 text-center flex flex-col items-center gap-3';
        empty.appendChild(createIcon('search', 26, 'text-[var(--text-muted)]'));
        const t = document.createElement('h3');
        t.className = 'text-base font-extrabold text-[var(--text-primary)]';
        t.textContent = `Tidak ditemukan manga untuk "${q}"`;
        const d = document.createElement('p');
        d.className = 'text-xs sm:text-sm text-[var(--text-secondary)] max-w-md';
        d.textContent =
          'Coba gunakan judul bahasa Inggris/Romaji atau kata kunci yang lebih singkat. Katalog mengikuti filter usia aman MangaDex.';
        empty.append(t, d);
        section.appendChild(empty);
        searchResultsHost.appendChild(section);
        return;
      }

      const grid = document.createElement('div');
      grid.className = 'grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-5';
      state.searchResults.forEach((manga) => {
        grid.appendChild(
          createMangaCard(manga, (m) => goToManga(m.id), {
            showToast,
            onQuickResume: (chId, mId) => goToReader(chId, mId),
            onLikeChange: () => renderLikedSection(),
          })
        );
      });
      section.appendChild(grid);

      if (typeof total === 'number' && state.searchResults.length < total) {
        const moreBtn = document.createElement('button');
        moreBtn.type = 'button';
        moreBtn.className = 'trove-btn trove-btn-secondary w-full text-xs sm:text-sm';
        moreBtn.disabled = state.searchLoading;
        moreBtn.textContent = state.searchLoading
          ? 'Memuat hasil berikutnya...'
          : `Muat Lebih Banyak (${state.searchResults.length} / ${total})`;
        moreBtn.addEventListener('click', () => {
          state.searchOffset += state.searchLimit;
          runSearch(state.searchQuery, { append: true });
        });
        section.appendChild(moreBtn);
      }

      searchResultsHost.appendChild(section);
    }

    function renderDiscoverySections() {
      discoveryHost.innerHTML = '';

      // A. Trending Section
      const trSec = document.createElement('section');
      trSec.className = 'flex flex-col gap-3.5';

      const trHead = document.createElement('div');
      trHead.className = 'flex items-center justify-between gap-2';
      const trTitle = document.createElement('h2');
      trTitle.className = 'text-lg sm:text-xl font-extrabold text-[var(--text-primary)]';
      trTitle.textContent = 'Manga Populer & Trending';
      const trRefresh = document.createElement('button');
      trRefresh.type = 'button';
      trRefresh.className = 'trove-btn trove-btn-secondary !min-h-[38px] !py-1.5 !px-3 text-xs';
      trRefresh.appendChild(createIcon('refresh', 14));
      const rfSpan = document.createElement('span');
      rfSpan.textContent = 'Muat Ulang';
      trRefresh.appendChild(rfSpan);
      trRefresh.addEventListener('click', () => loadTrending(true));
      trHead.append(trTitle, trRefresh);
      trSec.appendChild(trHead);

      if (state.trendingLoading) {
        trSec.appendChild(createSkeletonGrid(8));
      } else if (state.trendingError) {
        trSec.appendChild(
          createErrorCard('Gagal Memuat Trending', state.trendingError, () => loadTrending(true))
        );
      } else if (state.trending.length === 0) {
        trSec.appendChild(
          createErrorCard(
            'Katalog Trending Kosong',
            'Tidak ada data trending dari MangaDex saat ini.',
            () => loadTrending(true)
          )
        );
      } else {
        const grid = document.createElement('div');
        grid.className = 'grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-5';
        state.trending.forEach((m) => {
          grid.appendChild(
            createMangaCard(m, (item) => goToManga(item.id), {
              showToast,
              onQuickResume: (chId, mId) => goToReader(chId, mId),
              onLikeChange: () => renderLikedSection(),
            })
          );
        });
        trSec.appendChild(grid);
      }

      // B. Latest Chapters Section (dengan thumbnail sampul & thumb naik)
      const ltSec = document.createElement('section');
      ltSec.className = 'flex flex-col gap-3.5';

      const ltHead = document.createElement('div');
      ltHead.className = 'flex flex-wrap items-center justify-between gap-2.5';
      const ltTitle = document.createElement('h2');
      ltTitle.className = 'text-lg sm:text-xl font-extrabold text-[var(--text-primary)]';
      ltTitle.textContent = 'Update Chapter Terbaru';

      const ltControls = document.createElement('div');
      ltControls.className = 'flex items-center gap-2';
      const langDropdown = createDropdown({
        ariaLabel: 'Filter bahasa update terbaru',
        value: state.latestLanguage,
        className: 'w-44',
        menuAlign: 'right',
        options: [
          { value: 'all', label: 'ID + EN (Gabungan)' },
          { value: 'id', label: 'Indonesia (ID)' },
          { value: 'en', label: 'English (EN)' },
        ],
        onChange: (val) => {
          state.latestLanguage = val || 'all';
          komikuSessionState.latestLanguage = state.latestLanguage;
          loadLatest(true);
        },
      });
      ltControls.appendChild(langDropdown);
      ltHead.append(ltTitle, ltControls);
      ltSec.appendChild(ltHead);

      if (state.latestLoading) {
        const skList = document.createElement('div');
        skList.className = 'grid grid-cols-1 md:grid-cols-2 gap-3';
        for (let i = 0; i < 6; i += 1) {
          const item = document.createElement('div');
          item.className = 'h-24 rounded-xl trove-skeleton border border-[var(--border-ink)]/15';
          skList.appendChild(item);
        }
        ltSec.appendChild(skList);
      } else if (state.latestError) {
        ltSec.appendChild(
          createErrorCard('Gagal Memuat Chapter Terbaru', state.latestError, () => loadLatest(true))
        );
      } else if (state.latest.length === 0) {
        ltSec.appendChild(
          createErrorCard(
            'Belum Ada Update Chapter',
            'Tidak ada update terbaru untuk bahasa ini saat ini.',
            () => loadLatest(true)
          )
        );
      } else {
        const ltGrid = document.createElement('div');
        ltGrid.className = 'grid grid-cols-1 md:grid-cols-2 gap-3';

        const coverSlotsByMangaId = new Map();

        const readableLatest = state.latest.filter((c) => isChapterHostedReadable(c));
        const latestDisplayList = readableLatest.length > 0 ? readableLatest : state.latest;

        latestDisplayList.forEach((ch) => {
          const mangaObj = {
            id: ch.mangaId || ch?.manga?.id || '',
            title: ch?.manga?.title || 'Manga',
            cover: komikuCoverCache.get(ch.mangaId) || '',
          };

          const card = document.createElement('div');
          card.className = 'trove-list-card p-3 sm:p-3.5 flex items-stretch gap-3';

          const thumbBtn = document.createElement('button');
          thumbBtn.type = 'button';
          thumbBtn.className = 'w-16 sm:w-20 shrink-0 cursor-pointer';
          const coverEl = createCoverElement(mangaObj.cover, mangaObj.title, 'aspect-[3/4]');
          thumbBtn.appendChild(coverEl);
          if (mangaObj.id) {
            thumbBtn.addEventListener('click', () => goToManga(mangaObj.id));
            if (!coverSlotsByMangaId.has(mangaObj.id)) {
              coverSlotsByMangaId.set(mangaObj.id, []);
            }
            coverSlotsByMangaId.get(mangaObj.id).push(coverEl);
          }

          const rightCol = document.createElement('div');
          rightCol.className = 'min-w-0 flex-1 flex flex-col justify-between gap-2';

          const top = document.createElement('div');
          top.className = 'min-w-0';

          const mangaTitleBtn = document.createElement('button');
          mangaTitleBtn.type = 'button';
          mangaTitleBtn.className =
            'text-left text-sm sm:text-base font-extrabold text-[var(--text-primary)] hover:underline line-clamp-1 cursor-pointer';
          mangaTitleBtn.textContent = mangaObj.title;
          if (mangaObj.id) {
            mangaTitleBtn.addEventListener('click', () => goToManga(mangaObj.id));
          }

          const chLine = document.createElement('p');
          chLine.className =
            'text-xs font-bold text-[var(--pop-blue)] dark:text-[#93c5fd] mt-0.5 truncate';
          chLine.textContent = [formatChapterLabel(ch), ch.title || ''].filter(Boolean).join(' — ');

          const metaLine = document.createElement('div');
          metaLine.className =
            'flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] text-[var(--text-muted)] mt-1';
          const parts = [];
          if (ch.language) parts.push(String(ch.language).toUpperCase());
          if (typeof ch.pages === 'number' && ch.pages > 0) parts.push(`${ch.pages} hal`);
          const dt = formatKomikuDate(ch.readableAt);
          if (dt) parts.push(dt);
          if (parts.length > 0) {
            const sp = document.createElement('span');
            sp.className = 'font-semibold tabular-nums';
            sp.textContent = parts.join(' · ');
            metaLine.appendChild(sp);
          }
          const grpEl = renderScanlationGroupsLine(ch.scanlationGroups);
          if (grpEl) metaLine.appendChild(grpEl);

          top.append(mangaTitleBtn, chLine, metaLine);

          const actions = document.createElement('div');
          actions.className =
            'pt-2 border-t border-[var(--border-ink)]/15 flex items-center justify-between gap-2 flex-wrap';

          if (mangaObj.id) {
            actions.appendChild(
              createThumbUpButton(
                mangaObj,
                showToast,
                () => renderLikedSection(),
                true
              )
            );
          }

          if (isChapterHostedReadable(ch)) {
            const readBtn = document.createElement('button');
            readBtn.type = 'button';
            readBtn.className = 'trove-btn trove-btn-blue !min-h-[34px] !py-1 !px-3 text-xs ml-auto';
            readBtn.appendChild(createIcon('bookOpen', 13));
            const rLbl = document.createElement('span');
            rLbl.textContent = 'Baca Langsung';
            readBtn.appendChild(rLbl);
            readBtn.addEventListener('click', () => goToReader(ch.id, mangaObj.id));
            actions.appendChild(readBtn);
          } else if (mangaObj.id) {
            const detailBtn = document.createElement('button');
            detailBtn.type = 'button';
            detailBtn.className = 'trove-btn trove-btn-secondary !min-h-[34px] !py-1 !px-3 text-xs ml-auto';
            detailBtn.textContent = 'Lihat Chapter';
            detailBtn.addEventListener('click', () => goToManga(mangaObj.id));
            actions.appendChild(detailBtn);
          }

          rightCol.append(top, actions);
          card.append(thumbBtn, rightCol);
          ltGrid.appendChild(card);
        });
        ltSec.appendChild(ltGrid);

        // Lengkapi thumbnail sampul untuk setiap item update terbaru secara bertahap
        const idsToFetch = Array.from(coverSlotsByMangaId.keys());
        if (idsToFetch.length > 0) {
          const ctrl = makeController();
          prefetchKomikuCovers(idsToFetch, {
            signal: ctrl.signal,
            onResolve: (id, coverUrl) => {
              const slots = coverSlotsByMangaId.get(id) || [];
              slots.forEach((slot) => slot.setCoverSrc?.(coverUrl));
            },
          });
        }
      }

      discoveryHost.append(trSec, ltSec);
    }

    function clearSearch() {
      if (debounceTimer) clearTimeout(debounceTimer);
      if (searchAbort) searchAbort.abort();
      searchSeq += 1;
      state.searchQuery = '';
      state.searchResults = [];
      state.searchPagination = null;
      state.searchOffset = 0;
      state.searchError = '';
      state.searchLoading = false;
      searchInput.value = '';
      clearBtn.classList.add('hidden');
      clearBtn.classList.remove('flex');
      komikuSessionState.searchQuery = '';
      komikuSessionState.searchItems = [];
      komikuSessionState.searchPagination = null;
      renderSearchSection();
    }

    async function runSearch(rawQuery, { append = false, force = false } = {}) {
      const q = String(rawQuery || '').trim();
      if (!q) {
        clearSearch();
        return;
      }

      if (searchAbort) searchAbort.abort();
      searchAbort = makeController();
      const mySeq = ++searchSeq;

      state.searchQuery = q;
      if (!append) {
        state.searchOffset = 0;
        state.searchResults = [];
        state.searchPagination = null;
      }
      state.searchLoading = true;
      state.searchError = '';
      komikuSessionState.searchQuery = q;
      renderSearchSection();

      try {
        const res = await searchKomikuManga({
          q,
          limit: state.searchLimit,
          offset: state.searchOffset,
          force,
          signal: searchAbort.signal,
        });
        if (disposed || mySeq !== searchSeq) return;
        const incoming = Array.isArray(res?.data) ? res.data : [];
        if (append) {
          const seen = new Set(state.searchResults.map((m) => m.id));
          incoming.forEach((m) => {
            if (m?.id && !seen.has(m.id)) state.searchResults.push(m);
          });
        } else {
          state.searchResults = incoming;
        }
        state.searchPagination = res?.pagination || null;
        state.searchLoading = false;
        komikuSessionState.searchItems = [...state.searchResults];
        komikuSessionState.searchPagination = state.searchPagination;
        renderSearchSection();
      } catch (err) {
        if (disposed || mySeq !== searchSeq || (err instanceof Error && err.name === 'AbortError')) {
          return;
        }
        state.searchLoading = false;
        state.searchError = err instanceof Error ? err.message : 'Gagal mencari manga.';
        renderSearchSection();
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
        runSearch(val, { append: false });
      }, 380);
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
        showToast?.('Masukkan kata kunci judul manga terlebih dahulu.', 'error');
        searchInput.focus();
        return;
      }
      runSearch(q, { append: false });
    });

    async function loadTrending(force = false) {
      const ctrl = makeController();
      state.trendingLoading = true;
      state.trendingError = '';
      renderDiscoverySections();
      try {
        const res = await fetchKomikuTrending({ limit: 20, force, signal: ctrl.signal });
        if (disposed) return;
        state.trending = Array.isArray(res?.data) ? res.data : [];
        state.trendingLoading = false;
        renderDiscoverySections();
      } catch (err) {
        if (disposed || (err instanceof Error && err.name === 'AbortError')) return;
        state.trendingLoading = false;
        state.trendingError = err instanceof Error ? err.message : 'Gagal memuat trending.';
        renderDiscoverySections();
      }
    }

    async function loadLatest(force = false) {
      const ctrl = makeController();
      state.latestLoading = true;
      state.latestError = '';
      renderDiscoverySections();
      try {
        const res = await fetchKomikuLatest({
          language: state.latestLanguage,
          limit: 20,
          force,
          signal: ctrl.signal,
        });
        if (disposed) return;
        state.latest = Array.isArray(res?.data) ? res.data : [];
        state.latestLoading = false;
        renderDiscoverySections();
      } catch (err) {
        if (disposed || (err instanceof Error && err.name === 'AbortError')) return;
        state.latestLoading = false;
        state.latestError = err instanceof Error ? err.message : 'Gagal memuat chapter terbaru.';
        renderDiscoverySections();
      }
    }

    async function loadMeta() {
      const ctrl = makeController();
      const [hRes, pRes] = await Promise.allSettled([
        fetchKomikuHealth({ signal: ctrl.signal }),
        fetchKomikuProviders({ signal: ctrl.signal }),
      ]);
      if (disposed) return;
      if (hRes.status === 'fulfilled') state.health = hRes.value;
      if (pRes.status === 'fulfilled' && Array.isArray(pRes.value?.providers)) {
        state.providers = pRes.value.providers;
      }
      renderProviderBar();
    }

    renderProviderBar();
    renderLikedSection();
    renderDiscoverySections();
    renderSearchSection();
    loadMeta();
    loadTrending(false);
    loadLatest(false);

    if (state.searchQuery && state.searchResults.length === 0) {
      runSearch(state.searchQuery, { append: false });
    }

    return wrap;
  }

  if (chapterParam) {
    root.appendChild(renderReaderView(chapterParam, mangaParam));
  } else if (mangaParam) {
    root.appendChild(renderMangaDetailView(mangaParam));
  } else {
    root.appendChild(renderDiscoveryView());
  }

  return root;
}
