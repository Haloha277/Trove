import '../css/style.css';
import { createIcon } from './icons.js';
import { detectToolFromUrl, normalizeInputUrl } from './api.js';
import {
  CATEGORIES_CONFIG,
  TOOLS_CONFIG,
  getCategoryById,
  getToolsByCategory,
  getToolById,
} from './tools-config.js';
import { renderGenericToolPage } from './tool-page.js';
import { renderSettingsPage } from './settings.js';
import { createDropdown } from './dropdown.js';
import { initPersistentYtMiniPlayer } from './ytplay/player.js';

/**
 * ============================================================================
 * Trove Application Shell & Router (src/js/app.js)
 * ============================================================================
 * Mendukung:
 * - Hash routes: #/, #/kategori/<id>, #/tool?tool=<id>
 * - Query root langsung: ?tool=<id> (contoh: /?tool=tiktok-downloader)
 * - Alias lama: #/downloader, #/downloader/tiktok, #/downloader/instagram
 * - Tata letak grid menyamping (2 kolom pada mobile, 3-4 kolom pada desktop)
 * ============================================================================
 */

const root = document.getElementById('app');

let toastTimer = null;
let homeCategoryFilter = 'all';

function showToast(message, variant = 'success') {
  let toast = document.getElementById('trove-toast');
  if (!toast) {
    toast = document.createElement('div');
    toast.id = 'trove-toast';
    toast.setAttribute('role', 'status');
    toast.setAttribute('aria-live', 'polite');
    toast.className =
      'trove-toast fixed bottom-5 right-4 sm:right-6 z-50 px-4 py-3 rounded-xl text-xs sm:text-sm font-bold max-w-xs sm:max-w-sm flex items-center gap-2.5';
    toast.dataset.visible = 'false';
    document.body.appendChild(toast);
  }
  toast.innerHTML = '';
  toast.appendChild(
    createIcon(
      variant === 'error' ? 'alert' : 'checkCircle',
      17,
      variant === 'error' ? 'shrink-0 text-[#ff4d79]' : 'shrink-0 text-[var(--pop-yellow)]'
    )
  );
  const msgSpan = document.createElement('span');
  msgSpan.textContent = message;
  toast.appendChild(msgSpan);

  requestAnimationFrame(() => {
    toast.dataset.visible = 'true';
  });

  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toast.dataset.visible = 'false';
  }, 2600);
}

function getTheme() {
  return document.documentElement.classList.contains('dark') ? 'dark' : 'light';
}

function toggleTheme() {
  const isDark = document.documentElement.classList.toggle('dark');
  try {
    localStorage.setItem('trove-theme', isDark ? 'dark' : 'light');
  } catch {
    // abaikan
  }
  updateThemeButtonIcons();
}

function updateThemeButtonIcons() {
  const isDark = getTheme() === 'dark';
  document.querySelectorAll('[data-theme-toggle]').forEach((btn) => {
    btn.innerHTML = '';
    btn.appendChild(createIcon(isDark ? 'sun' : 'moon', 20));
    btn.setAttribute(
      'aria-label',
      isDark ? 'Aktifkan tema terang' : 'Aktifkan tema gelap'
    );
    btn.title = isDark ? 'Tema Terang' : 'Tema Gelap';
  });
}

function navigate(hash) {
  // Jika sebelumnya ada ?tool= di window.location.search, bersihkan ke hash route
  if (window.location.search) {
    const cleanBase = window.location.pathname + hash;
    window.history.replaceState(null, '', cleanBase);
    renderApp();
    return;
  }
  if (window.location.hash === hash) {
    renderApp();
  } else {
    window.location.hash = hash;
  }
}

function parseRoute() {
  const searchParams = new URLSearchParams(window.location.search || '');
  const rootTool = searchParams.get('tool');
  if (rootTool && !window.location.hash) {
    const paramsObj = {};
    searchParams.forEach((v, k) => {
      paramsObj[k] = v;
    });
    return { path: '/tool', params: searchParams, paramsObj };
  }

  const rawHash = window.location.hash || '#/';
  const [pathPart, queryPart] = rawHash.replace(/^#/, '').split('?');
  const cleanPath = pathPart.replace(/\/+$/, '') || '/';
  const params = new URLSearchParams(queryPart || '');
  const paramsObj = {};
  params.forEach((v, k) => {
    paramsObj[k] = v;
  });

  return { path: cleanPath, params, paramsObj };
}

function createCompactFolderCard({
  title,
  metaText,
  description,
  icon,
  accent,
  footerLeft = 'Siap digunakan',
  footerRight = 'Buka',
  onClick,
}) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'trove-folder-wrap trove-folder-interactive text-left w-full h-full cursor-pointer';

  const tab = document.createElement('div');
  tab.className = `trove-folder-tab accent-${accent} !w-14 sm:!w-[74px] !h-3`;

  const card = document.createElement('div');
  card.className =
    'trove-folder-card !p-3.5 sm:!p-4 flex flex-col justify-between gap-3 h-full';

  // Top: Icon square + category label + title
  const top = document.createElement('div');
  top.className = 'flex items-start gap-2.5 sm:gap-3';

  const iconSq = document.createElement('div');
  iconSq.className = `trove-icon-square accent-${accent} !w-9 !h-9 sm:!w-11 sm:!h-11 !rounded-lg sm:!rounded-xl`;
  iconSq.appendChild(createIcon(icon, 18));

  const titleWrap = document.createElement('div');
  titleWrap.className = 'min-w-0 flex-1';

  const meta = document.createElement('p');
  meta.className =
    'text-[11px] sm:text-xs font-semibold text-[var(--text-secondary)] truncate tabular-nums';
  meta.textContent = metaText;

  const h3 = document.createElement('h3');
  h3.className =
    'text-sm sm:text-base font-extrabold tracking-tight text-[var(--text-primary)] leading-snug line-clamp-2 mt-0.5';
  h3.textContent = title;

  titleWrap.append(meta, h3);
  top.append(iconSq, titleWrap);

  // Middle: Deskripsi ringkas
  const desc = document.createElement('p');
  desc.className =
    'text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed line-clamp-2';
  desc.textContent = description;

  // Bottom: Footer mini card
  const bottom = document.createElement('div');
  bottom.className =
    'pt-2 border-t border-[var(--border-ink)]/15 flex items-center justify-between gap-2 text-[11px] sm:text-xs font-bold';

  const leftEl = document.createElement('span');
  leftEl.className = 'text-[var(--text-muted)] truncate';
  leftEl.textContent = footerLeft;

  const rightEl = document.createElement('span');
  rightEl.className = 'inline-flex items-center gap-1 text-[var(--text-primary)] shrink-0';
  const rTxt = document.createElement('span');
  rTxt.textContent = footerRight;
  rightEl.append(rTxt, createIcon('arrowUpRight', 13, 'trove-card-arrow'));

  bottom.append(leftEl, rightEl);
  card.append(top, desc, bottom);
  btn.append(tab, card);

  if (onClick) {
    btn.addEventListener('click', onClick);
  }
  return btn;
}

function closeQuickFind() {
  const existing = document.getElementById('trove-quickfind-overlay');
  if (existing) existing.remove();
}

function openQuickFind() {
  const existing = document.getElementById('trove-quickfind-overlay');
  if (existing) {
    existing.remove();
    return;
  }

  const overlay = document.createElement('div');
  overlay.id = 'trove-quickfind-overlay';
  overlay.className = 'fixed inset-0 z-50 bg-black/25 backdrop-blur-[1px]';
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute('aria-label', 'Quick Find — Cari Tool');

  const panel = document.createElement('div');
  panel.className =
    'trove-quickfind-panel fixed top-16 sm:top-[68px] left-3 right-3 sm:left-auto sm:right-6 sm:w-[440px] rounded-2xl border-2 border-[var(--border-ink)] bg-[var(--bg-surface)] shadow-[6px_6px_0_0_var(--shadow-ink)] overflow-hidden flex flex-col max-h-[75vh]';

  const searchBar = document.createElement('div');
  searchBar.className =
    'flex items-center gap-2.5 px-3.5 py-2.5 border-b-2 border-[var(--border-ink)] bg-[var(--bg-canvas)]';
  searchBar.appendChild(createIcon('search', 18, 'shrink-0 text-[var(--text-secondary)]'));

  const input = document.createElement('input');
  input.type = 'search';
  input.placeholder = 'Quick Find: cari tool atau kategori...';
  input.autocomplete = 'off';
  input.spellcheck = false;
  input.className =
    'flex-1 min-w-0 bg-transparent text-sm font-bold text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none';

  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className =
    'p-1.5 rounded-lg border border-[var(--border-ink)]/30 bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-muted)] text-[var(--text-secondary)] cursor-pointer shrink-0';
  closeBtn.setAttribute('aria-label', 'Tutup Quick Find');
  closeBtn.appendChild(createIcon('x', 15));
  closeBtn.addEventListener('click', closeQuickFind);

  searchBar.append(input, closeBtn);

  const listWrap = document.createElement('div');
  listWrap.className = 'overflow-y-auto p-2 flex flex-col gap-1';

  const footerHint = document.createElement('div');
  footerHint.className =
    'px-3.5 py-2 border-t border-[var(--border-ink)]/15 bg-[var(--bg-surface-muted)] flex items-center justify-between text-[11px] font-semibold text-[var(--text-muted)]';
  const fLeft = document.createElement('span');
  fLeft.textContent = '↑↓ pilih · Enter buka · Esc tutup';
  const fRight = document.createElement('span');
  fRight.className = 'font-mono';
  fRight.textContent = `${TOOLS_CONFIG.length} tools`;
  footerHint.append(fLeft, fRight);

  let activeIndex = 0;
  let currentEntries = [];
  let itemButtons = [];

  const syncHighlight = () => {
    itemButtons.forEach((btn, idx) => {
      const active = idx === activeIndex;
      btn.classList.toggle('bg-[var(--pop-yellow)]/25', active);
      btn.classList.toggle('border-[var(--border-ink)]', active);
      btn.classList.toggle('border-transparent', !active);
    });
    if (itemButtons[activeIndex]) {
      itemButtons[activeIndex].scrollIntoView({ block: 'nearest' });
    }
  };

  const renderResults = (rawQuery) => {
    const q = (rawQuery || '').trim().toLowerCase();
    listWrap.innerHTML = '';
    itemButtons = [];
    currentEntries = [];
    activeIndex = 0;

    const toolMatches = TOOLS_CONFIG.filter((t) => {
      if (!q) return true;
      const cat = getCategoryById(t.kategori);
      const hay = `${t.nama} ${t.shortName} ${t.deskripsi} ${t.kategori} ${cat?.nama || ''} ${t.sourceName || ''}`.toLowerCase();
      return hay.includes(q);
    });

    const catMatches = CATEGORIES_CONFIG.filter((c) => {
      if (!q) return false;
      return `${c.nama} ${c.deskripsi}`.toLowerCase().includes(q);
    });

    if (toolMatches.length === 0 && catMatches.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'px-4 py-8 text-center text-xs sm:text-sm font-semibold text-[var(--text-muted)]';
      empty.textContent = `Tidak ada tool atau kategori yang cocok dengan "${rawQuery.trim()}".`;
      listWrap.appendChild(empty);
      return;
    }

    const addSectionLabel = (text) => {
      const lbl = document.createElement('p');
      lbl.className = 'px-2.5 pt-1.5 pb-1 text-[11px] font-extrabold uppercase tracking-wider text-[var(--text-muted)]';
      lbl.textContent = text;
      listWrap.appendChild(lbl);
    };

    const addRowButton = (entry) => {
      const idx = currentEntries.length;
      currentEntries.push(entry);

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className =
        'w-full flex items-center gap-3 px-2.5 py-2 rounded-xl border-2 border-transparent text-left transition-colors cursor-pointer hover:bg-[var(--bg-surface-muted)]';

      const icBox = document.createElement('span');
      icBox.className = `trove-icon-square accent-${entry.accent} !w-9 !h-9 !rounded-lg shrink-0`;
      icBox.appendChild(createIcon(entry.icon, 17));

      const txtCol = document.createElement('span');
      txtCol.className = 'min-w-0 flex-1';

      const topLine = document.createElement('span');
      topLine.className = 'flex items-center gap-2';
      const nameEl = document.createElement('span');
      nameEl.className = 'font-extrabold text-xs sm:text-sm text-[var(--text-primary)] truncate';
      nameEl.textContent = entry.title;

      const catBadge = document.createElement('span');
      catBadge.className =
        'px-1.5 py-0.5 rounded-md border border-[var(--border-ink)]/30 bg-[var(--bg-surface-muted)] text-[10px] font-bold text-[var(--text-secondary)] shrink-0';
      catBadge.textContent = entry.badge;
      topLine.append(nameEl, catBadge);

      const subEl = document.createElement('span');
      subEl.className = 'block text-[11px] text-[var(--text-muted)] truncate mt-0.5';
      subEl.textContent = entry.subtitle;

      txtCol.append(topLine, subEl);
      btn.append(icBox, txtCol, createIcon('arrowRight', 15, 'shrink-0 text-[var(--text-muted)]'));

      btn.addEventListener('pointerenter', () => {
        activeIndex = idx;
        syncHighlight();
      });
      btn.addEventListener('click', () => {
        closeQuickFind();
        navigate(entry.route);
      });

      itemButtons.push(btn);
      listWrap.appendChild(btn);
    };

    if (toolMatches.length > 0) {
      addSectionLabel(q ? `Tools (${toolMatches.length})` : 'Semua Tools');
      toolMatches.forEach((t) => {
        const cat = getCategoryById(t.kategori);
        addRowButton({
          title: t.nama,
          badge: cat ? cat.nama : t.kategori,
          subtitle: t.deskripsi,
          icon: t.icon,
          accent: t.accent,
          route: `#/tool?tool=${encodeURIComponent(t.id)}`,
        });
      });
    }

    if (catMatches.length > 0) {
      addSectionLabel(`Kategori (${catMatches.length})`);
      catMatches.forEach((c) => {
        addRowButton({
          title: c.nama,
          badge: `${getToolsByCategory(c.id).length} tools`,
          subtitle: c.deskripsi,
          icon: c.icon,
          accent: c.accent,
          route: c.route,
        });
      });
    }

    syncHighlight();
  };

  input.addEventListener('input', () => renderResults(input.value));
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      closeQuickFind();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (currentEntries.length > 0) {
        activeIndex = (activeIndex + 1) % currentEntries.length;
        syncHighlight();
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (currentEntries.length > 0) {
        activeIndex = (activeIndex - 1 + currentEntries.length) % currentEntries.length;
        syncHighlight();
      }
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const picked = currentEntries[activeIndex];
      if (picked) {
        closeQuickFind();
        navigate(picked.route);
      }
    }
  });

  overlay.addEventListener('pointerdown', (e) => {
    if (e.target === overlay) closeQuickFind();
  });

  renderResults('');
  panel.append(searchBar, listWrap, footerHint);
  overlay.appendChild(panel);
  document.body.appendChild(overlay);
  requestAnimationFrame(() => input.focus());
}

/**
 * Navigasi Atas (3-Zone Contract).
 */
function createHeader(currentPath) {
  const header = document.createElement('header');
  header.className =
    'sticky top-0 z-30 border-b-2 border-[var(--border-ink)] trove-glass-header';

  const inner = document.createElement('div');
  inner.className =
    'max-w-6xl mx-auto px-3.5 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-3 sm:gap-4';

  // Zone 1: Brand
  const brand = document.createElement('a');
  brand.href = '#/';
  brand.className =
    'group inline-flex items-center gap-2 text-lg sm:text-xl font-extrabold tracking-tight whitespace-nowrap shrink-0';
  brand.addEventListener('click', (e) => {
    e.preventDefault();
    navigate('#/');
  });

  const brandMark = document.createElement('span');
  brandMark.className =
    'w-8 h-8 rounded-lg border-2 border-[var(--border-ink)] bg-[var(--pop-yellow)] text-[#111111] inline-flex items-center justify-center shadow-[2px_2px_0_0_var(--shadow-ink)] transition-transform duration-150 group-hover:-translate-y-0.5';
  brandMark.appendChild(createIcon('layers', 17));

  const brandText = document.createElement('span');
  brandText.textContent = 'Trove';
  brand.append(brandMark, brandText);

  // Zone 2: Horizontal Category Links (compact & single-line)
  const nav = document.createElement('nav');
  nav.setAttribute('aria-label', 'Navigasi Kategori');
  nav.className =
    'flex items-center gap-4 sm:gap-6 text-xs sm:text-sm font-bold overflow-x-auto no-scrollbar py-1';

  const navItems = [
    { label: 'Beranda', hash: '#/', match: (p) => p === '/' },
    ...CATEGORIES_CONFIG.map((cat) => ({
      label: cat.nama,
      hash: cat.route,
      match: (p) =>
        p === `/kategori/${cat.id}` || (cat.id === 'downloader' && p === '/downloader'),
    })),
  ];

  navItems.forEach((item) => {
    const a = document.createElement('a');
    a.href = item.hash;
    const active = item.match(currentPath);
    a.className = `whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
      active
        ? 'border-[var(--border-ink)] text-[var(--text-primary)]'
        : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
    }`;
    a.textContent = item.label;
    a.addEventListener('click', (e) => {
      e.preventDefault();
      navigate(item.hash);
    });
    nav.appendChild(a);
  });

  // Zone 3: Quick Find + Settings + Theme Toggle
  const actions = document.createElement('div');
  actions.className = 'flex items-center gap-1.5 sm:gap-2 shrink-0';

  const quickFindBtn = document.createElement('button');
  quickFindBtn.type = 'button';
  quickFindBtn.className =
    'trove-icon-btn !min-w-[40px] !min-h-[40px] sm:!min-h-[44px] sm:!px-3 sm:gap-2 !bg-[var(--bg-surface)] hover:!bg-[var(--pop-yellow)] hover:!text-[#111111]';
  quickFindBtn.setAttribute('aria-label', 'Quick Find — Cari Tool');
  quickFindBtn.title = 'Quick Find (Ctrl+K)';
  quickFindBtn.appendChild(createIcon('search', 18));
  const qfTxt = document.createElement('span');
  qfTxt.className = 'hidden md:inline text-xs font-extrabold';
  qfTxt.textContent = 'Cari';
  quickFindBtn.appendChild(qfTxt);
  quickFindBtn.addEventListener('click', openQuickFind);

  const settingsBtn = document.createElement('button');
  settingsBtn.type = 'button';
  settingsBtn.className = `trove-icon-btn !min-w-[40px] !min-h-[40px] sm:!min-w-[44px] sm:!min-h-[44px] ${
    currentPath === '/pengaturan' ? '!bg-[var(--pop-yellow)] !text-[#111111]' : ''
  }`;
  settingsBtn.setAttribute('aria-label', 'Pengaturan');
  settingsBtn.title = 'Pengaturan';
  settingsBtn.appendChild(createIcon('settings', 19));
  settingsBtn.addEventListener('click', () => navigate('#/pengaturan'));

  const themeBtn = document.createElement('button');
  themeBtn.type = 'button';
  themeBtn.dataset.themeToggle = 'true';
  themeBtn.className = 'trove-icon-btn !min-w-[40px] !min-h-[40px] sm:!min-w-[44px] sm:!min-h-[44px]';
  themeBtn.addEventListener('click', toggleTheme);
  actions.append(quickFindBtn, settingsBtn, themeBtn);

  inner.append(brand, nav, actions);
  header.appendChild(inner);
  return header;
}

/**
 * Halaman Beranda: Hero + Quick Paste + Kategori + Grid Semua Tools (menyamping 2 kolom di mobile).
 */
function renderHomePage() {
  const container = document.createElement('div');
  container.className = 'max-w-6xl mx-auto w-full flex flex-col gap-9 sm:gap-11 trove-fade-in';

  // --- HERO & QUICK PASTE BAR ---
  const hero = document.createElement('section');
  hero.className = 'flex flex-col gap-5';

  const heroText = document.createElement('div');
  heroText.className = 'max-w-2xl';

  const h1 = document.createElement('h1');
  h1.className =
    'text-3xl sm:text-5xl font-extrabold tracking-tight leading-[1.08] text-[var(--text-primary)]';
  h1.style.textWrap = 'balance';
  h1.textContent = 'Semua tools. Satu tempat.';

  const subtitle = document.createElement('p');
  subtitle.className = 'mt-2.5 text-sm sm:text-base text-[var(--text-secondary)] leading-relaxed';
  subtitle.textContent =
    'Semua tools yang kamu butuhkan, dalam satu tempat. Pilih kategori atau tempel tautan langsung.';

  heroText.append(h1, subtitle);

  // Quick Paste Bar
  const quickForm = document.createElement('form');
  quickForm.className = 'max-w-2xl flex flex-col gap-2';
  quickForm.noValidate = true;

  const quickLabel = document.createElement('label');
  quickLabel.htmlFor = 'hero-quick-url';
  quickLabel.className = 'sr-only';
  quickLabel.textContent = 'Tempel tautan TikTok, Instagram, Mediafire, atau NGL';

  const barRow = document.createElement('div');
  barRow.className = 'flex items-stretch gap-2.5';

  const inputWrap = document.createElement('div');
  inputWrap.className =
    'flex-1 flex items-center gap-2 px-3.5 min-h-[48px] rounded-2xl border-2 border-[var(--border-ink)] bg-[var(--bg-surface)] shadow-[0_8px_20px_-10px_var(--shadow-soft),3px_3px_0_0_var(--shadow-ink)] transition-shadow duration-150 focus-within:ring-2 focus-within:ring-[var(--pop-yellow)]';

  const quickInput = document.createElement('input');
  quickInput.id = 'hero-quick-url';
  quickInput.type = 'url';
  quickInput.placeholder = 'Tempel link TikTok, IG, Mediafire, NGL, atau WA Channel...';
  quickInput.autocomplete = 'off';
  quickInput.className =
    'flex-1 min-w-0 bg-transparent text-sm font-medium text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none';

  const quickPasteBtn = document.createElement('button');
  quickPasteBtn.type = 'button';
  quickPasteBtn.className =
    'p-1.5 rounded-xl text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-muted)] cursor-pointer shrink-0';
  quickPasteBtn.setAttribute('aria-label', 'Tempel dari clipboard');
  quickPasteBtn.appendChild(createIcon('clipboard', 18));

  inputWrap.append(quickInput, quickPasteBtn);

  const quickSubmit = document.createElement('button');
  quickSubmit.type = 'submit';
  quickSubmit.className = 'trove-btn trove-btn-primary min-w-[48px] min-h-[48px] px-4 rounded-2xl';
  quickSubmit.setAttribute('aria-label', 'Buka tool yang sesuai');
  quickSubmit.appendChild(createIcon('plus', 20));
  const submitTxt = document.createElement('span');
  submitTxt.className = 'hidden sm:inline';
  submitTxt.textContent = 'Buka';
  quickSubmit.appendChild(submitTxt);

  barRow.append(inputWrap, quickSubmit);

  const quickError = document.createElement('p');
  quickError.className = 'hidden text-xs font-semibold text-[var(--state-error-text)]';
  quickError.setAttribute('role', 'alert');

  quickForm.append(quickLabel, barRow, quickError);

  quickPasteBtn.addEventListener('click', async () => {
    try {
      const clip = await navigator.clipboard.readText();
      if (clip && clip.trim()) {
        quickInput.value = clip.trim();
        quickError.classList.add('hidden');
        showToast('Tautan ditempel');
      } else {
        showToast('Clipboard kosong');
      }
    } catch {
      showToast('Tempel manual dengan Ctrl+V');
      quickInput.focus();
    }
  });

  quickForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const normalized = normalizeInputUrl(quickInput.value);
    const detectedToolId = detectToolFromUrl(normalized);
    if (!normalized) {
      quickError.textContent = 'Tempel tautan terlebih dahulu atau pilih salah satu tool di bawah.';
      quickError.classList.remove('hidden');
      quickInput.focus();
      return;
    }
    if (!detectedToolId) {
      quickError.textContent =
        'Tautan belum dikenali otomatis. Pilih tool yang sesuai pada daftar di bawah.';
      quickError.classList.remove('hidden');
      return;
    }
    quickError.classList.add('hidden');
    navigate(`#/tool?tool=${encodeURIComponent(detectedToolId)}&url=${encodeURIComponent(normalized)}`);
  });

  hero.append(heroText, quickForm);

  // --- SECTION: KATEGORI (2 kolom mobile, 3 kolom desktop) ---
  const catSection = document.createElement('section');
  catSection.setAttribute('aria-labelledby', 'heading-categories');

  const catHead = document.createElement('div');
  catHead.className = 'flex items-baseline justify-between gap-3 mb-4';
  const catH2 = document.createElement('h2');
  catH2.id = 'heading-categories';
  catH2.className = 'text-lg sm:text-2xl font-extrabold tracking-tight';
  catH2.textContent = 'Kategori';
  const catMeta = document.createElement('span');
  catMeta.className = 'text-xs sm:text-sm font-semibold text-[var(--text-secondary)] tabular-nums';
  catMeta.textContent = `${CATEGORIES_CONFIG.length} kategori · ${TOOLS_CONFIG.length} tools`;
  catHead.append(catH2, catMeta);

  const catGrid = document.createElement('div');
  catGrid.className = 'grid grid-cols-2 md:grid-cols-3 gap-3 sm:gap-5';

  CATEGORIES_CONFIG.forEach((cat) => {
    const count = getToolsByCategory(cat.id).length;
    catGrid.appendChild(
      createCompactFolderCard({
        title: cat.nama,
        metaText: `${count} tools`,
        description: cat.deskripsi,
        icon: cat.icon,
        accent: cat.accent,
        footerLeft: 'Kategori aktif',
        footerRight: 'Lihat',
        onClick: () => navigate(cat.route),
      })
    );
  });

  catSection.append(catHead, catGrid);

  // --- SECTION: SEMUA TOOLS (Side-by-side 2 kolom mobile, 3-4 kolom desktop) ---
  const toolsSection = document.createElement('section');
  toolsSection.setAttribute('aria-labelledby', 'heading-all-tools');

  const toolsHead = document.createElement('div');
  toolsHead.className = 'flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4';

  const toolsH2 = document.createElement('h2');
  toolsH2.id = 'heading-all-tools';
  toolsH2.className = 'text-lg sm:text-2xl font-extrabold tracking-tight';
  toolsH2.textContent = 'Semua Tools';

  // Dropdown Filter Kategori (Custom Smooth Animated Dropdown)
  const filterOptions = [
    {
      value: 'all',
      label: 'Semua Kategori',
      icon: 'layers',
      badge: TOOLS_CONFIG.length,
    },
    ...CATEGORIES_CONFIG.map((c) => ({
      value: c.id,
      label: c.nama,
      icon: c.icon,
      badge: getToolsByCategory(c.id).length,
    })),
  ];

  const toolsGrid = document.createElement('div');
  toolsGrid.className = 'grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-5';

  const renderToolsGrid = () => {
    toolsGrid.innerHTML = '';
    const filtered =
      homeCategoryFilter === 'all'
        ? TOOLS_CONFIG
        : getToolsByCategory(homeCategoryFilter);

    filtered.forEach((tool) => {
      const cat = getCategoryById(tool.kategori);
      toolsGrid.appendChild(
        createCompactFolderCard({
          title: tool.nama,
          metaText: cat ? cat.nama : tool.kategori,
          description: tool.deskripsi,
          icon: tool.icon,
          accent: tool.accent,
          footerLeft:
            tool.sourceName ||
            (tool.tipe === 'binary' || tool.tipe === 'local-image'
              ? 'Diproses lokal'
              : 'Siap pakai'),
          footerRight: 'Buka',
          onClick: () => navigate(`#/tool?tool=${encodeURIComponent(tool.id)}`),
        })
      );
    });
  };

  const filterDropdown = createDropdown({
    ariaLabel: 'Filter tools berdasarkan kategori',
    options: filterOptions,
    value: homeCategoryFilter,
    className: 'w-full sm:w-64',
    menuAlign: 'right',
    onChange: (val) => {
      homeCategoryFilter = val || 'all';
      renderToolsGrid();
    },
  });

  renderToolsGrid();

  toolsHead.append(toolsH2, filterDropdown);
  toolsSection.append(toolsHead, toolsGrid);

  container.append(hero, catSection, toolsSection);
  return container;
}

/**
 * Halaman Kategori Dinamis (#/kategori/<id>).
 */
function renderCategoryPage(categoryId) {
  const category = getCategoryById(categoryId);
  if (!category) return renderNotFound();

  const tools = getToolsByCategory(categoryId);
  const isScience = category.id === 'science';
  const container = document.createElement('div');
  container.className = `${isScience ? 'max-w-6xl trove-science-scope' : 'max-w-5xl'} mx-auto w-full flex flex-col gap-6 trove-fade-in`;

  const topRow = document.createElement('div');
  topRow.className = 'flex items-center justify-between gap-3 flex-wrap';

  const backBtn = document.createElement('button');
  backBtn.type = 'button';
  backBtn.className = isScience
    ? 'sci-btn text-xs sm:text-sm'
    : 'trove-btn trove-btn-secondary text-sm';
  backBtn.appendChild(createIcon('arrowLeft', 17));
  const backLabel = document.createElement('span');
  backLabel.textContent = 'Semua Kategori';
  backBtn.appendChild(backLabel);
  backBtn.addEventListener('click', () => navigate('#/'));

  const breadcrumb = document.createElement('nav');
  breadcrumb.setAttribute('aria-label', 'Breadcrumb');
  breadcrumb.className =
    'flex items-center gap-2 text-xs sm:text-sm font-medium text-[var(--text-secondary)]';
  const bcHome = document.createElement('a');
  bcHome.href = '#/';
  bcHome.className = 'hover:underline';
  bcHome.textContent = 'Beranda';
  bcHome.addEventListener('click', (e) => {
    e.preventDefault();
    navigate('#/');
  });
  const sep = document.createElement('span');
  sep.textContent = '/';
  const bcCurr = document.createElement('span');
  bcCurr.className = 'font-bold text-[var(--text-primary)]';
  bcCurr.textContent = category.nama;
  breadcrumb.append(bcHome, sep, bcCurr);

  topRow.append(backBtn, breadcrumb);

  if (isScience) {
    const headerBox = document.createElement('div');
    headerBox.className =
      'sci-card p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-5';

    const left = document.createElement('div');
    left.className = 'flex items-start gap-4 max-w-2xl';

    const iconSq = document.createElement('div');
    iconSq.className =
      'w-12 h-12 rounded-xl bg-[var(--sci-accent-soft)] text-[var(--sci-accent)] flex items-center justify-center shrink-0 border border-[var(--sci-border)]';
    iconSq.appendChild(createIcon(category.icon, 24));

    const titleWrap = document.createElement('div');
    const eyebrow = document.createElement('p');
    eyebrow.className =
      'text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--sci-accent)]';
    eyebrow.textContent = 'Observatorium & Ensiklopedia Terbuka';

    const h1 = document.createElement('h1');
    h1.className = 'text-2xl sm:text-3xl font-bold tracking-tight text-[var(--sci-text)] mt-1';
    h1.textContent = category.nama;

    const p = document.createElement('p');
    p.className = 'text-sm text-[var(--sci-text-secondary)] mt-1.5 leading-relaxed';
    p.textContent = category.deskripsi;

    titleWrap.append(eyebrow, h1, p);
    left.append(iconSq, titleWrap);

    const countBox = document.createElement('div');
    countBox.className = 'sci-subcard px-4 py-3 text-left sm:text-right shrink-0';
    countBox.innerHTML = `
      <span class="block text-[11px] font-medium text-[var(--sci-text-muted)]">Instrumen Tersedia</span>
      <span class="text-lg font-bold text-[var(--sci-text)] tabular-nums">${tools.length} Modul Sains</span>
    `;

    headerBox.append(left, countBox);

    const grid = document.createElement('div');
    grid.className = 'grid grid-cols-1 sm:grid-cols-2 gap-4';

    tools.forEach((tool) => {
      const card = document.createElement('button');
      card.type = 'button';
      card.className =
        'sci-card-interactive p-5 sm:p-6 text-left flex flex-col justify-between gap-4 cursor-pointer';

      const top = document.createElement('div');
      top.className = 'flex items-start gap-3.5';

      const tIcon = document.createElement('div');
      tIcon.className =
        'w-11 h-11 rounded-xl bg-[var(--sci-surface-alt)] border border-[var(--sci-border)] text-[var(--sci-accent)] flex items-center justify-center shrink-0';
      tIcon.appendChild(createIcon(tool.icon, 21));

      const tMeta = document.createElement('div');
      tMeta.className = 'min-w-0 flex-1';
      const srcLine = document.createElement('p');
      srcLine.className = 'text-[11px] font-semibold text-[var(--sci-text-muted)]';
      srcLine.textContent = tool.sourceName || 'Open Science Data';
      const h2 = document.createElement('h2');
      h2.className = 'text-base sm:text-lg font-bold text-[var(--sci-text)] mt-0.5';
      h2.textContent = tool.nama;
      const desc = document.createElement('p');
      desc.className = 'text-xs sm:text-sm text-[var(--sci-text-secondary)] mt-1.5 leading-relaxed';
      desc.textContent = tool.deskripsi;
      tMeta.append(srcLine, h2, desc);

      top.append(tIcon, tMeta);

      const foot = document.createElement('div');
      foot.className =
        'pt-3 border-t border-[var(--sci-border)] flex items-center justify-between text-xs font-semibold';
      const fLeft = document.createElement('span');
      fLeft.className = 'text-[var(--sci-text-muted)]';
      fLeft.textContent = 'Data real-time terverifikasi';
      const fRight = document.createElement('span');
      fRight.className = 'inline-flex items-center gap-1 text-[var(--sci-accent)]';
      fRight.textContent = 'Buka Eksplorasi';
      fRight.appendChild(createIcon('arrowUpRight', 14));
      foot.append(fLeft, fRight);

      card.append(top, foot);
      card.addEventListener('click', () =>
        navigate(`#/tool?tool=${encodeURIComponent(tool.id)}`)
      );
      grid.appendChild(card);
    });

    container.append(topRow, headerBox, grid);
    return container;
  }

  const headerBox = document.createElement('div');
  headerBox.className = 'trove-surface rounded-2xl p-5 sm:p-6 flex items-start gap-4';

  const iconSq = document.createElement('div');
  iconSq.className = `trove-icon-square accent-${category.accent}`;
  iconSq.appendChild(createIcon(category.icon, 24));

  const titleWrap = document.createElement('div');
  const h1 = document.createElement('h1');
  h1.className = 'text-2xl sm:text-3xl font-extrabold tracking-tight';
  h1.textContent = category.nama;

  const p = document.createElement('p');
  p.className = 'text-sm sm:text-base text-[var(--text-secondary)] mt-1 leading-relaxed';
  p.textContent = category.deskripsi;

  const count = document.createElement('p');
  count.className = 'text-xs font-semibold text-[var(--text-muted)] mt-2 tabular-nums';
  count.textContent = `${tools.length} tool tersedia`;

  titleWrap.append(h1, p, count);
  headerBox.append(iconSq, titleWrap);

  // Grid menyamping 2 kolom di mobile, 3 kolom di desktop
  const grid = document.createElement('div');
  grid.className = 'grid grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-5';

  tools.forEach((tool) => {
    grid.appendChild(
      createCompactFolderCard({
        title: tool.nama,
        metaText: category.nama,
        description: tool.deskripsi,
        icon: tool.icon,
        accent: tool.accent,
        footerLeft:
          tool.sourceName ||
          (tool.tipe === 'binary' || tool.tipe === 'local-image'
            ? 'Diproses lokal'
            : 'Siap pakai'),
        footerRight: 'Buka',
        onClick: () => navigate(`#/tool?tool=${encodeURIComponent(tool.id)}`),
      })
    );
  });

  container.append(topRow, headerBox, grid);
  return container;
}

function renderNotFound() {
  const box = document.createElement('div');
  box.className =
    'max-w-lg mx-auto trove-surface rounded-2xl p-7 text-center flex flex-col items-center gap-4 trove-fade-in';

  const icon = document.createElement('div');
  icon.className = 'trove-icon-square accent-yellow';
  icon.appendChild(createIcon('alert', 24));

  const h1 = document.createElement('h1');
  h1.className = 'text-2xl font-extrabold';
  h1.textContent = 'Halaman tidak ditemukan';

  const p = document.createElement('p');
  p.className = 'text-sm text-[var(--text-secondary)]';
  p.textContent = 'Tool atau kategori yang kamu buka belum tersedia di Trove.';

  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'trove-btn trove-btn-primary';
  btn.textContent = 'Kembali ke Beranda';
  btn.addEventListener('click', () => navigate('#/'));

  box.append(icon, h1, p, btn);
  return box;
}

function createFooter() {
  const footer = document.createElement('footer');
  footer.className = 'border-t-2 border-[var(--border-ink)] mt-auto bg-[var(--bg-surface)]';

  const inner = document.createElement('div');
  inner.className =
    'max-w-6xl mx-auto px-4 sm:px-6 py-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs sm:text-sm text-[var(--text-secondary)]';

  const copy = document.createElement('p');
  copy.className = 'font-medium';
  copy.textContent = `© ${new Date().getFullYear()} Trove — Semua tools yang kamu butuhkan, dalam satu tempat.`;

  const links = document.createElement('div');
  links.className = 'flex items-center gap-4 font-bold flex-wrap';

  [
    { label: 'Beranda', hash: '#/' },
    ...CATEGORIES_CONFIG.map((cat) => ({ label: cat.nama, hash: cat.route })),
    { label: 'Pengaturan', hash: '#/pengaturan' },
  ].forEach((item) => {
    const a = document.createElement('a');
    a.href = item.hash;
    a.className = 'hover:text-[var(--text-primary)] hover:underline whitespace-nowrap';
    a.textContent = item.label;
    a.addEventListener('click', (e) => {
      e.preventDefault();
      navigate(item.hash);
    });
    links.appendChild(a);
  });

  inner.append(copy, links);
  footer.appendChild(inner);
  return footer;
}

function renderApp() {
  if (!root) return;
  closeQuickFind();
  window.dispatchEvent(new CustomEvent('trove:route-change'));
  ['trove-pin-detail-overlay', 'trove-pin-sheet', 'trove-collection-modal'].forEach((id) => {
    document.getElementById(id)?.remove();
  });
  if (!document.getElementById('ytplay-expanded-overlay')) {
    document.body.style.overflow = '';
  }
  const { path, params, paramsObj } = parseRoute();

  const shell = document.createElement('div');
  shell.className = 'min-h-screen flex flex-col relative overflow-x-hidden';

  const decoYellow = document.createElement('div');
  decoYellow.setAttribute('aria-hidden', 'true');
  decoYellow.className =
    'pointer-events-none fixed -top-24 -right-24 w-72 h-72 rounded-full trove-geo-yellow -z-10';

  const decoViolet = document.createElement('div');
  decoViolet.setAttribute('aria-hidden', 'true');
  decoViolet.className =
    'pointer-events-none fixed -bottom-24 -left-20 w-80 h-80 rounded-full trove-geo-violet -z-10';

  const header = createHeader(path);

  const main = document.createElement('main');
  main.className = 'flex-1 px-3.5 sm:px-6 py-6 sm:py-10';

  if (path === '/') {
    main.appendChild(renderHomePage());
  } else if (path === '/pengaturan') {
    main.appendChild(renderSettingsPage({ navigate, showToast }));
  } else if (path === '/downloader') {
    main.appendChild(renderCategoryPage('downloader'));
  } else if (path.startsWith('/kategori/')) {
    const catId = path.replace('/kategori/', '');
    main.appendChild(renderCategoryPage(catId));
  } else if (path === '/tool') {
    const toolId = params.get('tool') || '';
    const tool = getToolById(toolId);
    if (tool) {
      main.appendChild(
        renderGenericToolPage({
          tool,
          initialParams: paramsObj,
          navigate,
          showToast,
        })
      );
    } else {
      main.appendChild(renderNotFound());
    }
  } else if (path.startsWith('/downloader/')) {
    // Kompatibilitas alias lama #/downloader/tiktok & #/downloader/instagram
    const short = path.replace('/downloader/', '');
    const aliasMap = {
      tiktok: 'tiktok-downloader',
      instagram: 'instagram-downloader',
      mediafire: 'mediafire-downloader',
    };
    const tool = getToolById(aliasMap[short] || short);
    if (tool) {
      main.appendChild(
        renderGenericToolPage({
          tool,
          initialParams: paramsObj,
          navigate,
          showToast,
        })
      );
    } else {
      main.appendChild(renderNotFound());
    }
  } else {
    main.appendChild(renderNotFound());
  }

  const footer = createFooter();

  shell.append(decoYellow, decoViolet, header, main, footer);
  root.innerHTML = '';
  root.appendChild(shell);
  updateThemeButtonIcons();
  initPersistentYtMiniPlayer(showToast);
  window.scrollTo({ top: 0, behavior: 'auto' });
}

window.addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault();
    openQuickFind();
  }
});

window.addEventListener('hashchange', renderApp);
if (document.readyState === 'loading') {
  window.addEventListener('DOMContentLoaded', renderApp, { once: true });
} else {
  renderApp();
}
