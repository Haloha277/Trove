import { createIcon } from '../icons.js';

const CHESS_DAILY_PUZZLE_URL = 'https://www.chess.com/daily_puzzle';
const LOAD_TIMEOUT_MS = 7000;

/**
 * Chess Daily Puzzle (Komponen Terpisah)
 * Menampilkan puzzle harian resmi dari Chess.com menggunakan iframe responsif
 * tanpa melakukan fetch JavaScript lintas domain (CORS-safe).
 */
export function renderChessDailyPuzzleTool({ showToast } = {}) {
  const wrap = document.createElement('div');
  wrap.className = 'flex flex-col gap-4';

  const card = document.createElement('div');
  card.className = 'trove-card p-4 sm:p-6 flex flex-col gap-4';

  // Area Iframe Puzzle
  const frameShell = document.createElement('div');
  frameShell.className =
    'relative w-full rounded-2xl border-2 border-[var(--border-ink)] bg-[var(--bg-surface-muted)] shadow-[4px_4px_0_0_var(--shadow-ink)] overflow-hidden';

  const loadingOverlay = document.createElement('div');
  loadingOverlay.className =
    'absolute inset-0 z-10 flex flex-col items-center justify-center gap-2.5 bg-[var(--bg-surface-muted)] px-4 text-center';
  loadingOverlay.setAttribute('role', 'status');
  loadingOverlay.appendChild(createIcon('loader', 24, 'animate-spin text-[var(--text-primary)]'));
  const loadingTxt = document.createElement('p');
  loadingTxt.className = 'text-xs sm:text-sm font-bold text-[var(--text-secondary)]';
  loadingTxt.textContent = 'Memuat puzzle harian dari Chess.com...';
  loadingOverlay.appendChild(loadingTxt);

  const iframe = document.createElement('iframe');
  iframe.id = 'trove-chess-puzzle-iframe';
  iframe.src = CHESS_DAILY_PUZZLE_URL;
  iframe.title = 'Chess Daily Puzzle - Chess.com';
  iframe.className = 'block w-full h-[500px] sm:h-[540px] md:h-[70vh] min-h-[460px] max-h-[720px] border-0 bg-white';
  iframe.setAttribute('frameborder', '0');
  iframe.setAttribute('loading', 'eager');
  iframe.setAttribute('referrerpolicy', 'no-referrer-when-downgrade');

  frameShell.append(loadingOverlay, iframe);

  // Banner Error / Fallback (di bawah iframe)
  const errorBanner = document.createElement('div');
  errorBanner.id = 'trove-chess-puzzle-error';
  errorBanner.className =
    'hidden rounded-xl border-2 border-[var(--border-ink)] bg-[#FFF2F4] dark:bg-[#2a151b] px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3';
  errorBanner.setAttribute('role', 'alert');

  const errLeft = document.createElement('div');
  errLeft.className = 'flex items-start gap-2.5';
  errLeft.appendChild(createIcon('alert', 18, 'text-rose-600 dark:text-rose-400 shrink-0 mt-0.5'));
  const errMsg = document.createElement('p');
  errMsg.className = 'text-xs sm:text-sm font-bold text-rose-900 dark:text-rose-100';
  errMsg.textContent = 'Puzzle tidak dapat dimuat. Buka langsung di Chess.com.';
  errLeft.appendChild(errMsg);

  const errOpenLink = document.createElement('a');
  errOpenLink.href = CHESS_DAILY_PUZZLE_URL;
  errOpenLink.target = '_blank';
  errOpenLink.rel = 'noopener noreferrer';
  errOpenLink.className = 'trove-btn trove-btn-primary text-xs shrink-0 self-start sm:self-center';
  errOpenLink.appendChild(createIcon('externalLink', 14));
  const errOpenTxt = document.createElement('span');
  errOpenTxt.textContent = 'Buka di Chess.com';
  errOpenLink.appendChild(errOpenTxt);

  errorBanner.append(errLeft, errOpenLink);

  let loadTimer = null;
  let isResettingBlank = false;

  const hideLoading = () => {
    loadingOverlay.classList.add('hidden');
  };

  const showErrorFallback = () => {
    if (loadTimer) {
      clearTimeout(loadTimer);
      loadTimer = null;
    }
    hideLoading();
    errorBanner.classList.remove('hidden');
  };

  const resetAndWatchFrame = () => {
    if (loadTimer) clearTimeout(loadTimer);
    loadingOverlay.classList.remove('hidden');
    errorBanner.classList.add('hidden');
    loadTimer = setTimeout(() => {
      showErrorFallback();
    }, LOAD_TIMEOUT_MS);
  };

  iframe.addEventListener('load', () => {
    if (isResettingBlank) return;
    if (loadTimer) {
      clearTimeout(loadTimer);
      loadTimer = null;
    }
    hideLoading();
    try {
      const doc = iframe.contentDocument;
      if (doc && (!doc.body || doc.body.innerHTML.trim() === '')) {
        showErrorFallback();
      }
    } catch {
      // Cross-origin frame loaded; jika browser memblokir frame secara diam-diam,
      // pengguna juga tetap memiliki tombol "Kotak putih / tidak tampil?" dan "Buka di Chess.com".
    }
  });

  iframe.addEventListener('error', () => {
    if (isResettingBlank) return;
    showErrorFallback();
  });

  // Tombol Aksi di bawah iframe
  const actionRow = document.createElement('div');
  actionRow.className = 'flex flex-wrap items-center justify-between gap-3 pt-1';

  const btnGroup = document.createElement('div');
  btnGroup.className = 'flex flex-wrap items-center gap-2.5';

  const openDirectBtn = document.createElement('a');
  openDirectBtn.href = CHESS_DAILY_PUZZLE_URL;
  openDirectBtn.target = '_blank';
  openDirectBtn.rel = 'noopener noreferrer';
  openDirectBtn.className = 'trove-btn trove-btn-primary text-xs sm:text-sm';
  openDirectBtn.appendChild(createIcon('externalLink', 15));
  const openLbl = document.createElement('span');
  openLbl.textContent = 'Buka di Chess.com';
  openDirectBtn.appendChild(openLbl);

  const reloadBtn = document.createElement('button');
  reloadBtn.type = 'button';
  reloadBtn.id = 'trove-chess-reload-btn';
  reloadBtn.className = 'trove-btn trove-btn-secondary text-xs sm:text-sm';
  reloadBtn.appendChild(createIcon('refresh', 15));
  const reloadLbl = document.createElement('span');
  reloadLbl.textContent = 'Muat Ulang Puzzle';
  reloadBtn.appendChild(reloadLbl);
  reloadBtn.addEventListener('click', () => {
    isResettingBlank = true;
    resetAndWatchFrame();
    iframe.src = 'about:blank';
    setTimeout(() => {
      isResettingBlank = false;
      iframe.src = CHESS_DAILY_PUZZLE_URL;
    }, 30);
    showToast?.('Memuat ulang Chess Daily Puzzle...');
  });

  btnGroup.append(openDirectBtn, reloadBtn);

  const blankHelpBtn = document.createElement('button');
  blankHelpBtn.type = 'button';
  blankHelpBtn.className =
    'text-xs font-bold text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:underline cursor-pointer';
  blankHelpBtn.textContent = 'Kotak putih / tidak tampil?';
  blankHelpBtn.addEventListener('click', () => {
    showErrorFallback();
  });

  actionRow.append(btnGroup, blankHelpBtn);

  card.append(frameShell, errorBanner, actionRow);
  wrap.appendChild(card);

  resetAndWatchFrame();

  const cleanup = () => {
    if (loadTimer) {
      clearTimeout(loadTimer);
      loadTimer = null;
    }
    window.removeEventListener('trove:route-change', cleanup);
  };
  window.addEventListener('trove:route-change', cleanup);

  return wrap;
}
