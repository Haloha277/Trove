import { createIcon } from '../../icons.js';

const HERO_ROLES = ['All', 'Tank', 'Fighter', 'Assassin', 'Mage', 'Marksman', 'Support'];
const ITEM_CATEGORIES = ['All', 'Attack', 'Magic', 'Defense', 'Movement'];

const ITEM_SEARCH_ALIASES = {
  athena: 'valkyrie',
  'athenas shield': "valkyrie's shield",
  'winter truncheon': 'winter crown',
  bod: 'blade of despair',
  dhs: 'demon hunter sword',
  dom: 'dominance ice',
  'dominance': 'dominance ice',
  won: 'wind of nature',
  rgm: 'rose gold meteor',
  'rose gold': 'rose gold meteor',
  glowing: 'glowing wand',
  sea: 'sea halberd',
  malefic: 'malefic',
  antique: 'antique cuirass',
  radiant: 'radiant armor',
  blade: 'blade armor',
  chastise: 'chastise pauldron',
};

const RESULT_VIEWS = [
  { id: 'all', label: 'Semua Hasil', icon: 'layers' },
  { id: 'best-counters', label: 'Best Counter Items', icon: 'shieldCheck' },
  { id: 'counter-mapping', label: 'Counter Mapping', icon: 'target' },
  { id: 'purchase-priority', label: 'Purchase Priority', icon: 'barChart' },
  { id: 'alternatives', label: 'Alternatif & Penjelasan', icon: 'bookOpen' },
];

function sanitizeHttpUrl(rawUrl) {
  if (typeof rawUrl !== 'string') return '';
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return '';
  } catch {
    return '';
  }
}

function formatGold(price) {
  if (typeof price !== 'number' || !Number.isFinite(price)) return 'Harga tidak tersedia';
  return `${price.toLocaleString('id-ID')} Gold`;
}

function formatTimestampId(iso) {
  if (!iso) return 'Belum tersedia';
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return iso;
  return new Date(ms).toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function createSafeThumb(src, altText, fallbackText, sizeClass = 'w-12 h-12', roundedClass = 'rounded-xl') {
  const box = document.createElement('div');
  box.className = `${sizeClass} ${roundedClass} border-2 border-[var(--border-ink)] bg-[var(--bg-surface-muted)] overflow-hidden flex items-center justify-center shrink-0 relative`;

  const initial = document.createElement('span');
  initial.className = 'text-xs font-black text-[var(--text-secondary)] uppercase select-none';
  initial.textContent = String(fallbackText || altText || '?').slice(0, 2);

  const safeUrl = sanitizeHttpUrl(src);
  if (!safeUrl) {
    box.appendChild(initial);
    return box;
  }

  const img = document.createElement('img');
  img.src = safeUrl;
  img.alt = altText || '';
  img.loading = 'lazy';
  img.referrerPolicy = 'no-referrer';
  img.className = 'w-full h-full object-cover';
  img.addEventListener('error', () => {
    img.remove();
    box.appendChild(initial);
  });
  box.appendChild(img);
  return box;
}

function createSectionTitle(iconName, title, subtitle) {
  const head = document.createElement('div');
  head.className = 'flex items-start justify-between gap-3 flex-wrap';

  const left = document.createElement('div');
  left.className = 'flex items-center gap-2.5';
  const iconBox = document.createElement('span');
  iconBox.className =
    'w-8 h-8 rounded-lg border-2 border-[var(--border-ink)] bg-[var(--pop-yellow)] text-[#111111] flex items-center justify-center shrink-0';
  iconBox.appendChild(createIcon(iconName, 17));

  const txt = document.createElement('div');
  const h = document.createElement('h3');
  h.className = 'text-base sm:text-lg font-black tracking-tight text-[var(--text-primary)]';
  h.textContent = title;
  txt.appendChild(h);
  if (subtitle) {
    const p = document.createElement('p');
    p.className = 'text-xs font-semibold text-[var(--text-secondary)] mt-0.5';
    p.textContent = subtitle;
    txt.appendChild(p);
  }
  left.append(iconBox, txt);
  head.appendChild(left);
  return head;
}

function getPriorityBadgeStyle(priority) {
  if (priority === 'High') return 'bg-[var(--pop-coral)] text-[#111111]';
  if (priority === 'Medium') return 'bg-[var(--pop-yellow)] text-[#111111]';
  return 'bg-[var(--pop-blue)] text-[#111111]';
}

function createPriorityBadge(priority) {
  const badge = document.createElement('span');
  badge.className = `inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md border-2 border-[var(--border-ink)] text-[11px] font-black uppercase tracking-wide ${getPriorityBadgeStyle(
    priority
  )}`;
  badge.textContent = `Priority: ${priority}`;
  return badge;
}

function createSkeletonResult() {
  const wrap = document.createElement('div');
  wrap.className = 'trove-surface rounded-2xl p-5 flex flex-col gap-4';

  const row = document.createElement('div');
  row.className = 'flex items-center gap-3';
  const spin = document.createElement('div');
  spin.className = 'trove-icon-square accent-yellow';
  spin.appendChild(createIcon('loader', 20, 'trove-spin'));
  const txt = document.createElement('div');
  const t = document.createElement('p');
  t.className = 'font-extrabold text-sm text-[var(--text-primary)]';
  t.textContent = 'Menganalisis Counter Item & Mekanik Hero...';
  const sub = document.createElement('p');
  sub.className = 'text-xs font-semibold text-[var(--text-secondary)]';
  sub.textContent = 'Mengevaluasi atribut item musuh, profil damage, pasif skill, dan patch MLBB aktif...';
  txt.append(t, sub);
  row.append(spin, txt);

  const grid = document.createElement('div');
  grid.className = 'grid grid-cols-1 md:grid-cols-2 gap-3';
  for (let i = 0; i < 4; i++) {
    const sk = document.createElement('div');
    sk.className = 'trove-skeleton h-32 rounded-xl border-2 border-[var(--border-ink)]';
    grid.appendChild(sk);
  }
  wrap.append(row, grid);
  return wrap;
}

/**
 * Panel Utama Item Counter — Analisis & Rekomendasi Item Counter MLBB.
 */
export function renderItemCounterPanel({ lifecycle, showToast }) {
  const root = document.createElement('div');
  root.className = 'flex flex-col gap-5';

  const state = {
    mode: 'full_build', // 'full_build' | 'specific_item'
    heroes: [],
    items: [],
    patch: null,
    sources: null,

    heroQuery: '',
    heroRoleFilter: 'All',
    selectedHeroSlug: '',

    enemyHeroQuery: '',
    enemyHeroRoleFilter: 'All',
    enemyHeroPickerOpen: true,
    selectedEnemyHeroSlugs: [],

    itemQuery: '',
    itemCategoryFilter: 'All',
    itemDisplayLimit: 30,
    selectedEnemyItemSlugs: [],

    activeResultView: 'all',
    analysisResult: null,

    isLoadingCatalog: true,
    isRefreshingPatch: false,
    isAnalyzing: false,
    catalogError: '',
    validationError: '',
    analyzeError: '',
  };

  let abortCtrl = null;
  if (lifecycle && typeof lifecycle.add === 'function') {
    lifecycle.add(() => {
      if (abortCtrl) abortCtrl.abort();
    });
  }

  // 1. Patch & Data Freshness Strip
  const freshnessCard = document.createElement('div');
  freshnessCard.className = 'trove-surface rounded-2xl p-4 flex flex-col gap-2';
  root.appendChild(freshnessCard);

  // 2. Analysis Mode Card
  const modeCard = document.createElement('div');
  modeCard.className = 'trove-surface rounded-2xl p-4 sm:p-5 flex flex-col gap-3';
  root.appendChild(modeCard);

  // 3. Your Hero Card
  const yourHeroCard = document.createElement('div');
  yourHeroCard.className = 'trove-surface rounded-2xl p-5 flex flex-col gap-4';
  root.appendChild(yourHeroCard);

  // 4. Enemy Heroes Card (up to 5)
  const enemyHeroCard = document.createElement('div');
  enemyHeroCard.className = 'trove-surface rounded-2xl p-5 flex flex-col gap-4';
  root.appendChild(enemyHeroCard);

  // 5. Enemy Items Card (1 to 6)
  const enemyItemCard = document.createElement('div');
  enemyItemCard.className = 'trove-surface rounded-2xl p-5 flex flex-col gap-4';
  root.appendChild(enemyItemCard);

  // 6. Validation / Error + Analyze CTA
  const actionCard = document.createElement('div');
  actionCard.className = 'flex flex-col gap-3';
  const validationBox = document.createElement('div');
  const actionRow = document.createElement('div');
  actionRow.className = 'flex flex-col sm:flex-row sm:items-center justify-between gap-3';

  const analyzeBtn = document.createElement('button');
  analyzeBtn.type = 'button';
  analyzeBtn.className =
    'trove-btn px-6 py-3.5 rounded-xl bg-[var(--pop-yellow)] text-[#111111] font-black text-sm sm:text-base tracking-wide flex items-center justify-center gap-2.5 cursor-pointer w-full sm:w-auto';

  const resetBtn = document.createElement('button');
  resetBtn.type = 'button';
  resetBtn.className =
    'trove-btn trove-btn-secondary px-4 py-3 rounded-xl text-xs font-extrabold flex items-center justify-center gap-2 cursor-pointer w-full sm:w-auto';
  resetBtn.append(createIcon('refresh', 15), document.createTextNode('Reset Pilihan'));

  const btnGroup = document.createElement('div');
  btnGroup.className = 'flex flex-col sm:flex-row gap-2.5 w-full sm:w-auto';
  btnGroup.append(analyzeBtn, resetBtn);

  const actionHint = document.createElement('p');
  actionHint.className = 'text-xs font-semibold text-[var(--text-secondary)]';
  actionRow.append(btnGroup, actionHint);
  actionCard.append(validationBox, actionRow);
  root.appendChild(actionCard);

  // 7. Results Host
  const resultHost = document.createElement('div');
  resultHost.className = 'flex flex-col gap-5';
  root.appendChild(resultHost);

  const getMaxEnemyItems = () => (state.mode === 'specific_item' ? 1 : 6);

  const syncActionBar = () => {
    analyzeBtn.innerHTML = '';
    if (state.isAnalyzing) {
      analyzeBtn.disabled = true;
      analyzeBtn.append(createIcon('loader', 18, 'trove-spin'));
      const lbl = document.createElement('span');
      lbl.textContent = 'MENGANALISIS COUNTER...';
      analyzeBtn.appendChild(lbl);
    } else {
      analyzeBtn.disabled = state.isLoadingCatalog;
      analyzeBtn.append(createIcon('shieldCheck', 18));
      const lbl = document.createElement('span');
      lbl.textContent = 'ANALYZE COUNTER';
      analyzeBtn.appendChild(lbl);
    }

    actionHint.textContent =
      state.mode === 'specific_item'
        ? 'Mode Specific Item Counter: Wajib pilih Hero Anda dan 1 Item Musuh (Hero lawan opsional).'
        : 'Mode Full Build Analysis: Wajib pilih Hero Anda + minimal 1 Hero Lawan atau 1 Item Musuh (maks. 5 hero & 6 item).';

    validationBox.innerHTML = '';
    const msg = state.validationError || state.analyzeError;
    if (msg) {
      const box = document.createElement('div');
      box.className =
        'rounded-xl border-2 border-[var(--border-ink)] bg-[var(--pop-coral)]/20 px-4 py-3 flex items-start gap-2.5';
      const ic = createIcon('alert', 17, 'shrink-0 mt-0.5 text-[var(--text-primary)]');
      const txt = document.createElement('p');
      txt.className = 'text-xs sm:text-sm font-bold text-[var(--text-primary)]';
      txt.textContent = msg;
      box.append(ic, txt);
      validationBox.appendChild(box);
    }
  };

  const renderFreshnessBar = () => {
    freshnessCard.innerHTML = '';

    const row = document.createElement('div');
    row.className = 'flex flex-col md:flex-row md:items-center justify-between gap-3';

    const left = document.createElement('div');
    left.className = 'flex flex-wrap items-center gap-2';

    const patchBadge = document.createElement('span');
    patchBadge.className =
      'inline-flex items-center gap-1.5 px-3 py-1 rounded-lg border-2 border-[var(--border-ink)] bg-[var(--pop-yellow)] text-[#111111] text-xs font-black';
    patchBadge.append(
      createIcon('zap', 13),
      document.createTextNode(
        state.patch?.version
          ? `Patch Live ${state.patch.version}${state.patch.date ? ` · ${state.patch.date}` : ''}`
          : state.isLoadingCatalog
          ? 'Memuat Patch Live...'
          : 'Patch belum tersedia'
      )
    );

    const statusBadge = document.createElement('span');
    const isStale = Boolean(state.patch?.isStale);
    statusBadge.className = `inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border-2 border-[var(--border-ink)] text-[11px] font-extrabold ${
      isStale ? 'bg-[var(--pop-coral)]/25 text-[var(--text-primary)]' : 'bg-[var(--pop-green)] text-[#111111]'
    }`;
    statusBadge.textContent = isStale
      ? 'Cache Cadangan Aktif'
      : `Katalog Live (${state.heroes.length} Hero · ${state.items.length} Item)`;

    const syncLabel = document.createElement('span');
    syncLabel.className = 'text-xs font-semibold text-[var(--text-secondary)]';
    syncLabel.textContent = `Diperbarui: ${formatTimestampId(state.patch?.lastUpdated)}`;

    left.append(patchBadge, statusBadge, syncLabel);

    const right = document.createElement('div');
    right.className = 'flex items-center gap-2';
    const refreshBtn = document.createElement('button');
    refreshBtn.type = 'button';
    refreshBtn.disabled = state.isRefreshingPatch || state.isLoadingCatalog;
    refreshBtn.className =
      'trove-btn trove-btn-secondary !min-h-[36px] !px-3 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer';
    refreshBtn.append(
      createIcon(state.isRefreshingPatch ? 'loader' : 'refresh', 14, state.isRefreshingPatch ? 'trove-spin' : ''),
      document.createTextNode(state.isRefreshingPatch ? 'Memperbarui...' : 'Perbarui Patch & Data')
    );
    refreshBtn.addEventListener('click', () => void refreshCatalogAndPatch());
    right.appendChild(refreshBtn);

    row.append(left, right);
    freshnessCard.appendChild(row);

    if (state.patch?.note) {
      const note = document.createElement('p');
      note.className = 'text-[11px] font-medium text-[var(--text-secondary)]';
      note.textContent = state.patch.note;
      freshnessCard.appendChild(note);
    }
  };

  const renderModeSection = () => {
    modeCard.innerHTML = '';
    modeCard.appendChild(
      createSectionTitle('sliders', 'Mode Analisis Item Counter', 'Pilih analisis komposisi penuh atau fokus counter 1 item spesifik musuh.')
    );

    const grid = document.createElement('div');
    grid.className = 'grid grid-cols-1 md:grid-cols-2 gap-3';

    const modes = [
      {
        id: 'full_build',
        title: 'Full Build Analysis',
        desc: 'Analisis hero Anda terhadap hingga 5 hero lawan dan 1–6 item musuh untuk prioritas counter menyeluruh.',
        icon: 'layers',
      },
      {
        id: 'specific_item',
        title: 'Specific Item Counter',
        desc: 'Fokus men-counter 1 item spesifik musuh tanpa harus memilih seluruh hero lawan.',
        icon: 'target',
      },
    ];

    modes.forEach((m) => {
      const active = state.mode === m.id;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `rounded-xl border-2 border-[var(--border-ink)] p-3.5 text-left flex items-start gap-3 cursor-pointer transition-all ${
        active
          ? 'bg-[var(--pop-yellow)] text-[#111111] shadow-[3px_3px_0_0_var(--shadow-ink)]'
          : 'bg-[var(--bg-canvas)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-muted)]'
      }`;

      const ic = document.createElement('span');
      ic.className = `w-9 h-9 rounded-lg border-2 border-[var(--border-ink)] flex items-center justify-center shrink-0 ${
        active ? 'bg-[#111111] text-[var(--pop-yellow)]' : 'bg-[var(--bg-surface-muted)] text-[var(--text-primary)]'
      }`;
      ic.appendChild(createIcon(m.icon, 17));

      const txt = document.createElement('div');
      txt.className = 'min-w-0';
      const title = document.createElement('p');
      title.className = 'text-sm font-black leading-tight';
      title.textContent = m.title;
      const desc = document.createElement('p');
      desc.className = 'text-xs font-semibold opacity-85 mt-1 leading-snug';
      desc.textContent = m.desc;
      txt.append(title, desc);

      btn.append(ic, txt);
      btn.addEventListener('click', () => {
        if (state.mode === m.id) return;
        state.mode = m.id;
        state.validationError = '';
        if (state.mode === 'specific_item' && state.selectedEnemyItemSlugs.length > 1) {
          state.selectedEnemyItemSlugs = [state.selectedEnemyItemSlugs[0]];
          showToast?.('Mode Specific Item aktif: mempertahankan 1 item target utama.', 'info');
        }
        renderModeSection();
        renderEnemyHeroSection();
        renderEnemyItemSection();
        syncActionBar();
      });
      grid.appendChild(btn);
    });

    modeCard.appendChild(grid);
  };

  const renderYourHeroSection = () => {
    yourHeroCard.innerHTML = '';
    yourHeroCard.appendChild(
      createSectionTitle('userCheck', '1. Your Hero (Hero Anda)', 'Wajib dipilih agar sistem menyesuaikan counter berdasarkan role dan tipe damage Anda.')
    );

    if (state.isLoadingCatalog) {
      const sk = document.createElement('div');
      sk.className = 'grid grid-cols-2 sm:grid-cols-4 gap-3';
      for (let i = 0; i < 8; i++) {
        const b = document.createElement('div');
        b.className = 'trove-skeleton h-14 rounded-xl border-2 border-[var(--border-ink)]';
        sk.appendChild(b);
      }
      yourHeroCard.appendChild(sk);
      return;
    }

    if (state.catalogError) {
      const errBox = document.createElement('div');
      errBox.className = 'rounded-xl border-2 border-[var(--border-ink)] bg-[var(--pop-coral)]/20 p-4 flex items-center justify-between gap-3 flex-wrap';
      const msg = document.createElement('p');
      msg.className = 'text-sm font-bold text-[var(--text-primary)]';
      msg.textContent = state.catalogError;
      const retryBtn = document.createElement('button');
      retryBtn.type = 'button';
      retryBtn.className = 'trove-btn px-3.5 py-2 rounded-lg bg-[var(--bg-surface)] text-xs font-extrabold cursor-pointer';
      retryBtn.textContent = 'Coba Muat Ulang';
      retryBtn.addEventListener('click', () => void loadCatalog());
      errBox.append(msg, retryBtn);
      yourHeroCard.appendChild(errBox);
      return;
    }

    // Selected Hero Banner (if chosen)
    const selectedHero = state.heroes.find((h) => h.slug === state.selectedHeroSlug) || null;
    if (selectedHero) {
      const selCard = document.createElement('div');
      selCard.className =
        'rounded-xl border-2 border-[var(--border-ink)] bg-[var(--pop-yellow)]/20 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3';

      const left = document.createElement('div');
      left.className = 'flex items-center gap-3 min-w-0';
      left.appendChild(createSafeThumb(selectedHero.imagePortrait || selectedHero.imageIcon, selectedHero.name, selectedHero.name, 'w-14 h-14', 'rounded-xl'));
      const meta = document.createElement('div');
      meta.className = 'min-w-0';
      const lbl = document.createElement('span');
      lbl.className = 'text-[10px] font-black uppercase tracking-wider text-[var(--text-secondary)]';
      lbl.textContent = 'Hero Terpilih';
      const nm = document.createElement('h4');
      nm.className = 'text-base sm:text-lg font-black text-[var(--text-primary)] truncate';
      nm.textContent = selectedHero.title ? `${selectedHero.name} — ${selectedHero.title}` : selectedHero.name;
      const rl = document.createElement('p');
      rl.className = 'text-xs font-bold text-[var(--text-secondary)] truncate';
      rl.textContent = `${selectedHero.roles.join(' / ')}${selectedHero.lanes?.length ? ` · Lane: ${selectedHero.lanes.join(', ')}` : ''}`;
      meta.append(lbl, nm, rl);
      left.appendChild(meta);

      const clearBtn = document.createElement('button');
      clearBtn.type = 'button';
      clearBtn.className = 'trove-btn trove-btn-secondary !min-h-[36px] !px-3 text-xs font-extrabold cursor-pointer self-start sm:self-auto';
      clearBtn.append(createIcon('x', 14), document.createTextNode('Ganti Hero'));
      clearBtn.addEventListener('click', () => {
        state.selectedHeroSlug = '';
        state.validationError = '';
        renderYourHeroSection();
        syncActionBar();
      });

      selCard.append(left, clearBtn);
      yourHeroCard.appendChild(selCard);
    }

    // Search + Role Filter
    const searchRow = document.createElement('div');
    searchRow.className = 'flex flex-col md:flex-row gap-3';

    const searchWrap = document.createElement('div');
    searchWrap.className = 'relative flex-1';
    const searchIcon = document.createElement('span');
    searchIcon.className = 'absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-secondary)] pointer-events-none';
    searchIcon.appendChild(createIcon('search', 16));
    const searchInput = document.createElement('input');
    searchInput.type = 'search';
    searchInput.value = state.heroQuery;
    searchInput.placeholder = 'Cari hero Anda (mis. Layla, Kagura, Tigreal, Chou, Ling)...';
    searchInput.className = 'trove-input w-full pl-10 pr-4 py-2.5 rounded-xl text-sm font-semibold';
    searchWrap.append(searchIcon, searchInput);

    const roleBar = document.createElement('div');
    roleBar.className = 'flex flex-wrap gap-1.5';
    HERO_ROLES.forEach((role) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      const active = state.heroRoleFilter === role;
      btn.className = `px-3 py-2 rounded-lg border-2 border-[var(--border-ink)] text-xs font-extrabold cursor-pointer transition-colors ${
        active
          ? 'bg-[var(--pop-blue)] text-[#111111]'
          : 'bg-[var(--bg-canvas)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-muted)]'
      }`;
      btn.textContent = role === 'All' ? 'Semua' : role;
      btn.addEventListener('click', () => {
        state.heroRoleFilter = role;
        renderYourHeroSection();
      });
      roleBar.appendChild(btn);
    });

    searchRow.append(searchWrap, roleBar);
    yourHeroCard.appendChild(searchRow);

    const heroGridWrap = document.createElement('div');
    heroGridWrap.className = 'grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2.5 max-h-60 overflow-y-auto pr-1';
    yourHeroCard.appendChild(heroGridWrap);

    const renderGrid = () => {
      heroGridWrap.innerHTML = '';
      const q = state.heroQuery.trim().toLowerCase();
      const filtered = state.heroes.filter((h) => {
        const roleOk =
          state.heroRoleFilter === 'All' ||
          h.roles.some((r) => r.toLowerCase() === state.heroRoleFilter.toLowerCase());
        if (!roleOk) return false;
        if (!q) return true;
        return (
          h.name.toLowerCase().includes(q) ||
          h.slug.toLowerCase().includes(q) ||
          h.roles.some((r) => r.toLowerCase().includes(q))
        );
      });

      if (filtered.length === 0) {
        const empty = document.createElement('p');
        empty.className = 'col-span-full text-xs font-semibold text-[var(--text-secondary)] py-4 text-center';
        empty.textContent = 'Tidak ada hero yang cocok dengan pencarian Anda.';
        heroGridWrap.appendChild(empty);
        return;
      }

      filtered.slice(0, 80).forEach((h) => {
        const isSel = h.slug === state.selectedHeroSlug;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `rounded-xl border-2 border-[var(--border-ink)] p-2 flex items-center gap-2 text-left cursor-pointer transition-all ${
          isSel
            ? 'bg-[var(--pop-yellow)] text-[#111111] shadow-[2px_2px_0_0_var(--shadow-ink)]'
            : 'bg-[var(--bg-canvas)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-muted)]'
        }`;
        btn.appendChild(createSafeThumb(h.imageIcon, h.name, h.name, 'w-9 h-9', 'rounded-lg'));

        const col = document.createElement('div');
        col.className = 'min-w-0 flex-1';
        const nm = document.createElement('p');
        nm.className = 'text-xs font-extrabold truncate';
        nm.textContent = h.name;
        const rl = document.createElement('p');
        rl.className = 'text-[10px] font-semibold opacity-75 truncate';
        rl.textContent = h.roles.join('/');
        col.append(nm, rl);

        btn.appendChild(col);
        btn.addEventListener('click', () => {
          state.selectedHeroSlug = h.slug;
          state.validationError = '';
          renderYourHeroSection();
          syncActionBar();
        });
        heroGridWrap.appendChild(btn);
      });
    };

    searchInput.addEventListener('input', (e) => {
      state.heroQuery = e.target.value;
      renderGrid();
    });
    renderGrid();
  };

  const renderEnemyHeroSection = () => {
    enemyHeroCard.innerHTML = '';

    const headRow = document.createElement('div');
    headRow.className = 'flex flex-col sm:flex-row sm:items-center justify-between gap-2';
    headRow.appendChild(
      createSectionTitle(
        'shield',
        state.mode === 'specific_item'
          ? '2. Hero Musuh (Opsional di Mode Specific Item)'
          : '2. Hero Musuh (Pilih 1 hingga 5 Hero)',
        state.mode === 'specific_item'
          ? 'Opsional — tambahkan hero pemegang item jika ingin konteks counter lebih spesifik.'
          : 'Bisa pilih 1 hero (duel 1v1) atau hingga 5 hero (komposisi tim lawan).'
      )
    );

    const toggleBtn = document.createElement('button');
    toggleBtn.type = 'button';
    toggleBtn.className =
      'trove-btn trove-btn-secondary !min-h-[36px] !px-3.5 text-xs font-extrabold whitespace-nowrap self-start sm:self-auto cursor-pointer';
    toggleBtn.append(
      createIcon(state.enemyHeroPickerOpen ? 'chevronUp' : 'search', 14),
      document.createTextNode(state.enemyHeroPickerOpen ? 'Tutup Daftar Hero Lawan' : 'Pilih Hero Lawan')
    );
    toggleBtn.addEventListener('click', () => {
      state.enemyHeroPickerOpen = !state.enemyHeroPickerOpen;
      renderEnemyHeroSection();
    });
    headRow.appendChild(toggleBtn);
    enemyHeroCard.appendChild(headRow);

    // 5 Enemy Slots
    const slotsRow = document.createElement('div');
    slotsRow.className = 'grid grid-cols-1 sm:grid-cols-5 gap-2.5';
    for (let idx = 0; idx < 5; idx++) {
      const slug = state.selectedEnemyHeroSlugs[idx];
      const heroObj = slug ? state.heroes.find((h) => h.slug === slug) : null;
      const slot = document.createElement('div');
      slot.className = `rounded-xl border-2 border-[var(--border-ink)] p-2.5 flex items-center justify-between gap-2 min-h-[56px] ${
        heroObj ? 'bg-[var(--pop-coral)]/20 text-[var(--text-primary)]' : 'bg-[var(--bg-canvas)] text-[var(--text-secondary)]'
      }`;

      if (heroObj) {
        const left = document.createElement('div');
        left.className = 'flex items-center gap-2 min-w-0';
        left.appendChild(createSafeThumb(heroObj.imageIcon, heroObj.name, heroObj.name, 'w-9 h-9', 'rounded-lg'));
        const txtCol = document.createElement('div');
        txtCol.className = 'min-w-0';
        const nm = document.createElement('p');
        nm.className = 'text-xs font-black text-[var(--text-primary)] truncate';
        nm.textContent = heroObj.name;
        const rl = document.createElement('p');
        rl.className = 'text-[10px] font-bold text-[var(--text-secondary)] truncate';
        rl.textContent = heroObj.roles.join('/');
        txtCol.append(nm, rl);
        left.appendChild(txtCol);

        const rmBtn = document.createElement('button');
        rmBtn.type = 'button';
        rmBtn.title = `Hapus ${heroObj.name}`;
        rmBtn.className = 'p-1.5 rounded-lg hover:bg-[var(--bg-surface-muted)] cursor-pointer shrink-0 text-[var(--text-primary)]';
        rmBtn.appendChild(createIcon('x', 14));
        rmBtn.addEventListener('click', () => {
          state.selectedEnemyHeroSlugs = state.selectedEnemyHeroSlugs.filter((s) => s !== heroObj.slug);
          state.validationError = '';
          renderEnemyHeroSection();
          syncActionBar();
        });
        slot.append(left, rmBtn);
      } else {
        const emptyLbl = document.createElement('span');
        emptyLbl.className = 'text-xs font-bold opacity-75';
        emptyLbl.textContent = `Lawan ${idx + 1} (Kosong)`;
        const addBtn = document.createElement('button');
        addBtn.type = 'button';
        addBtn.className = 'text-[11px] font-extrabold text-[var(--text-primary)] inline-flex items-center gap-1 cursor-pointer';
        addBtn.append(createIcon('plus', 12), document.createTextNode('Tambah'));
        addBtn.addEventListener('click', () => {
          state.enemyHeroPickerOpen = true;
          renderEnemyHeroSection();
          const inputEl = enemyHeroCard.querySelector('#item-counter-enemy-hero-search');
          if (inputEl instanceof HTMLInputElement) inputEl.focus();
        });
        slot.append(emptyLbl, addBtn);
      }
      slotsRow.appendChild(slot);
    }
    enemyHeroCard.appendChild(slotsRow);

    if (state.enemyHeroPickerOpen && !state.isLoadingCatalog && !state.catalogError) {
      const pickerBox = document.createElement('div');
      pickerBox.className = 'rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-surface-muted)] p-3.5 flex flex-col gap-3';

      const controls = document.createElement('div');
      controls.className = 'flex flex-col md:flex-row gap-2.5';

      const searchWrap = document.createElement('div');
      searchWrap.className = 'relative flex-1';
      const sIcon = document.createElement('span');
      sIcon.className = 'absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-secondary)] pointer-events-none';
      sIcon.appendChild(createIcon('search', 15));
      const eInput = document.createElement('input');
      eInput.id = 'item-counter-enemy-hero-search';
      eInput.type = 'search';
      eInput.value = state.enemyHeroQuery;
      eInput.placeholder =
        state.selectedEnemyHeroSlugs.length >= 5
          ? 'Maksimal 5 hero lawan sudah dipilih. Hapus salah satu slot untuk mengganti.'
          : 'Cari hero lawan (mis. Estes, Uranus, Miya, Fanny, Eudora)...';
      eInput.className = 'trove-input w-full pl-9 pr-3.5 py-2 rounded-xl text-xs font-bold';
      searchWrap.append(sIcon, eInput);

      const roleBar = document.createElement('div');
      roleBar.className = 'flex flex-wrap gap-1.5';
      HERO_ROLES.forEach((role) => {
        const b = document.createElement('button');
        b.type = 'button';
        const active = state.enemyHeroRoleFilter === role;
        b.className = `px-2.5 py-1.5 rounded-lg border-2 border-[var(--border-ink)] text-[11px] font-extrabold cursor-pointer ${
          active
            ? 'bg-[var(--pop-blue)] text-[#111111]'
            : 'bg-[var(--bg-canvas)] text-[var(--text-primary)] hover:bg-[var(--bg-surface)]'
        }`;
        b.textContent = role === 'All' ? 'Semua' : role;
        b.addEventListener('click', () => {
          state.enemyHeroRoleFilter = role;
          renderEnemyHeroSection();
        });
        roleBar.appendChild(b);
      });

      controls.append(searchWrap, roleBar);
      pickerBox.appendChild(controls);

      const grid = document.createElement('div');
      grid.className = 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-64 overflow-y-auto pr-1';
      pickerBox.appendChild(grid);

      const renderEnemyGrid = () => {
        grid.innerHTML = '';
        const q = state.enemyHeroQuery.trim().toLowerCase();
        const filtered = state.heroes.filter((h) => {
          const roleOk =
            state.enemyHeroRoleFilter === 'All' ||
            h.roles.some((r) => r.toLowerCase() === state.enemyHeroRoleFilter.toLowerCase());
          if (!roleOk) return false;
          if (!q) return true;
          return (
            h.name.toLowerCase().includes(q) ||
            h.slug.toLowerCase().includes(q) ||
            h.roles.some((r) => r.toLowerCase().includes(q))
          );
        });

        if (filtered.length === 0) {
          const empty = document.createElement('p');
          empty.className = 'col-span-full text-xs font-semibold text-[var(--text-secondary)] py-3 text-center';
          empty.textContent = 'Tidak ada hero lawan yang cocok.';
          grid.appendChild(empty);
          return;
        }

        filtered.slice(0, 60).forEach((h) => {
          const isPicked = state.selectedEnemyHeroSlugs.includes(h.slug);
          const isFull = state.selectedEnemyHeroSlugs.length >= 5;

          const card = document.createElement('button');
          card.type = 'button';
          card.disabled = !isPicked && isFull;
          card.className = `rounded-xl border-2 border-[var(--border-ink)] p-2.5 flex items-center justify-between gap-2.5 text-left transition-all ${
            isPicked
              ? 'bg-[var(--pop-coral)]/25 text-[var(--text-primary)] cursor-pointer shadow-[2px_2px_0_0_var(--shadow-ink)]'
              : isFull
              ? 'bg-[var(--bg-canvas)] opacity-55 cursor-not-allowed text-[var(--text-secondary)]'
              : 'bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-canvas)] cursor-pointer'
          }`;

          const left = document.createElement('div');
          left.className = 'flex items-center gap-2.5 min-w-0';
          left.appendChild(createSafeThumb(h.imageIcon, h.name, h.name, 'w-10 h-10', 'rounded-lg'));
          const info = document.createElement('div');
          info.className = 'min-w-0';
          const nm = document.createElement('p');
          nm.className = 'text-xs font-black truncate';
          nm.textContent = h.name;
          const rl = document.createElement('p');
          rl.className = 'text-[10px] font-semibold text-[var(--text-secondary)] truncate';
          rl.textContent = `${h.roles.join('/')} · ${h.lanes.join('/')}`;
          info.append(nm, rl);
          left.appendChild(info);

          const actionBadge = document.createElement('span');
          actionBadge.className = `px-2 py-1 rounded-lg border border-[var(--border-ink)] text-[10px] font-black shrink-0 inline-flex items-center gap-1 ${
            isPicked ? 'bg-[var(--pop-coral)] text-[#111111]' : 'bg-[var(--pop-green)] text-[#111111]'
          }`;
          actionBadge.append(
            createIcon(isPicked ? 'x' : 'plus', 11),
            document.createTextNode(isPicked ? 'Hapus' : 'Add')
          );

          card.append(left, actionBadge);
          card.addEventListener('click', () => {
            if (isPicked) {
              state.selectedEnemyHeroSlugs = state.selectedEnemyHeroSlugs.filter((s) => s !== h.slug);
            } else if (state.selectedEnemyHeroSlugs.length < 5) {
              state.selectedEnemyHeroSlugs = [...state.selectedEnemyHeroSlugs, h.slug];
            }
            state.validationError = '';
            renderEnemyHeroSection();
            syncActionBar();
          });

          grid.appendChild(card);
        });
      };

      eInput.addEventListener('input', (e) => {
        state.enemyHeroQuery = e.target.value;
        renderEnemyGrid();
      });
      renderEnemyGrid();
      enemyHeroCard.appendChild(pickerBox);
    }
  };

  const renderEnemyItemSection = () => {
    enemyItemCard.innerHTML = '';
    const maxItems = getMaxEnemyItems();

    const headRow = document.createElement('div');
    headRow.className = 'flex flex-col sm:flex-row sm:items-center justify-between gap-2';
    headRow.appendChild(
      createSectionTitle(
        'zap',
        state.mode === 'specific_item'
          ? '3. Item Musuh Target (Pilih 1 Item)'
          : '3. Item yang Digunakan Musuh (1–6 Item)',
        state.mode === 'specific_item'
          ? 'Pilih 1 item spesifik musuh yang ingin Anda cari counter terbaiknya.'
          : 'Pilih 1 hingga 6 item musuh (mis. Haas\' Claws, Valkyrie\'s/Athena\'s Shield, Blade Armor, Wind of Nature).'
      )
    );

    if (state.selectedEnemyItemSlugs.length > 0) {
      const clearBtn = document.createElement('button');
      clearBtn.type = 'button';
      clearBtn.className = 'trove-btn trove-btn-secondary !min-h-[34px] !px-3 text-xs font-extrabold cursor-pointer self-start sm:self-auto';
      clearBtn.append(createIcon('trash', 13), document.createTextNode('Kosongkan Item'));
      clearBtn.addEventListener('click', () => {
        state.selectedEnemyItemSlugs = [];
        state.validationError = '';
        renderEnemyItemSection();
        syncActionBar();
      });
      headRow.appendChild(clearBtn);
    }
    enemyItemCard.appendChild(headRow);

    // Selected Item Slots
    const slotsGrid = document.createElement('div');
    slotsGrid.className =
      maxItems === 1
        ? 'grid grid-cols-1 sm:grid-cols-2 gap-2.5'
        : 'grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5';

    for (let idx = 0; idx < maxItems; idx++) {
      const slug = state.selectedEnemyItemSlugs[idx];
      const itemObj = slug ? state.items.find((it) => it.slug === slug) : null;

      const slot = document.createElement('div');
      slot.className = `rounded-xl border-2 border-[var(--border-ink)] p-2.5 flex items-center justify-between gap-2 min-h-[60px] ${
        itemObj ? 'bg-[var(--pop-yellow)]/25 text-[var(--text-primary)]' : 'bg-[var(--bg-canvas)] text-[var(--text-secondary)]'
      }`;

      if (itemObj) {
        const left = document.createElement('div');
        left.className = 'flex items-center gap-2 min-w-0';
        left.appendChild(createSafeThumb(itemObj.image, itemObj.name, itemObj.name, 'w-10 h-10', 'rounded-lg'));
        const txt = document.createElement('div');
        txt.className = 'min-w-0';
        const nm = document.createElement('p');
        nm.className = 'text-xs font-black text-[var(--text-primary)] truncate';
        nm.textContent = itemObj.name;
        const cat = document.createElement('p');
        cat.className = 'text-[10px] font-bold text-[var(--text-secondary)] truncate';
        cat.textContent = `${itemObj.category}${itemObj.price ? ` · ${itemObj.price}G` : ''}`;
        txt.append(nm, cat);
        left.appendChild(txt);

        const rmBtn = document.createElement('button');
        rmBtn.type = 'button';
        rmBtn.title = `Hapus ${itemObj.name}`;
        rmBtn.className = 'p-1.5 rounded-lg hover:bg-[var(--bg-surface-muted)] cursor-pointer shrink-0 text-[var(--text-primary)]';
        rmBtn.appendChild(createIcon('x', 14));
        rmBtn.addEventListener('click', () => {
          state.selectedEnemyItemSlugs = state.selectedEnemyItemSlugs.filter((s) => s !== itemObj.slug);
          state.validationError = '';
          renderEnemyItemSection();
          syncActionBar();
        });
        slot.append(left, rmBtn);
      } else {
        const lbl = document.createElement('span');
        lbl.className = 'text-xs font-bold opacity-75';
        lbl.textContent = maxItems === 1 ? 'Slot Target Item (Kosong)' : `Item Musuh ${idx + 1}`;
        slot.appendChild(lbl);
      }
      slotsGrid.appendChild(slot);
    }
    enemyItemCard.appendChild(slotsGrid);

    if (state.isLoadingCatalog) {
      const sk = document.createElement('div');
      sk.className = 'grid grid-cols-2 sm:grid-cols-4 gap-2.5';
      for (let i = 0; i < 8; i++) {
        const b = document.createElement('div');
        b.className = 'trove-skeleton h-16 rounded-xl border-2 border-[var(--border-ink)]';
        sk.appendChild(b);
      }
      enemyItemCard.appendChild(sk);
      return;
    }

    if (state.catalogError) return;

    // Search + Category Filter
    const filterRow = document.createElement('div');
    filterRow.className = 'flex flex-col md:flex-row gap-2.5';

    const searchWrap = document.createElement('div');
    searchWrap.className = 'relative flex-1';
    const sIcon = document.createElement('span');
    sIcon.className = 'absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-secondary)] pointer-events-none';
    sIcon.appendChild(createIcon('search', 15));
    const itemInput = document.createElement('input');
    itemInput.type = 'search';
    itemInput.value = state.itemQuery;
    itemInput.placeholder = 'Cari item MLBB (mis. Haas\' Claws, Athena / Valkyrie, Blade Armor, Malefic Roar)...';
    itemInput.className = 'trove-input w-full pl-10 pr-4 py-2 rounded-xl text-xs sm:text-sm font-semibold';
    searchWrap.append(sIcon, itemInput);

    const catBar = document.createElement('div');
    catBar.className = 'flex flex-wrap gap-1.5';
    ITEM_CATEGORIES.forEach((cat) => {
      const b = document.createElement('button');
      b.type = 'button';
      const active = state.itemCategoryFilter === cat;
      b.className = `px-3 py-1.5 rounded-lg border-2 border-[var(--border-ink)] text-xs font-extrabold cursor-pointer ${
        active
          ? 'bg-[var(--pop-blue)] text-[#111111]'
          : 'bg-[var(--bg-canvas)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-muted)]'
      }`;
      b.textContent = cat === 'All' ? 'Semua' : cat;
      b.addEventListener('click', () => {
        state.itemCategoryFilter = cat;
        state.itemDisplayLimit = 30;
        renderEnemyItemSection();
      });
      catBar.appendChild(b);
    });

    filterRow.append(searchWrap, catBar);
    enemyItemCard.appendChild(filterRow);

    const itemsGrid = document.createElement('div');
    itemsGrid.className = 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-80 overflow-y-auto pr-1';
    enemyItemCard.appendChild(itemsGrid);

    const moreWrap = document.createElement('div');
    moreWrap.className = 'flex items-center justify-between gap-2 flex-wrap';
    enemyItemCard.appendChild(moreWrap);

    const renderItemsCatalog = () => {
      itemsGrid.innerHTML = '';
      moreWrap.innerHTML = '';

      const rawQ = state.itemQuery.trim().toLowerCase();
      const aliasQ = ITEM_SEARCH_ALIASES[rawQ] || rawQ;

      const filtered = state.items
        .filter((it) => !it.isPotion)
        .filter((it) => {
          if (state.itemCategoryFilter === 'All') return true;
          return it.category.toLowerCase().includes(state.itemCategoryFilter.toLowerCase());
        })
        .filter((it) => {
          if (!rawQ) return true;
          const hay = [it.name, it.slug, it.category, it.bonus, it.unique, it.passive, it.active, it.summary]
            .filter(Boolean)
            .join(' ')
            .toLowerCase();
          return hay.includes(rawQ) || hay.includes(aliasQ);
        })
        .sort((a, b) => {
          if (a.isTier3 !== b.isTier3) return a.isTier3 ? -1 : 1;
          return a.name.localeCompare(b.name);
        });

      if (filtered.length === 0) {
        const empty = document.createElement('p');
        empty.className = 'col-span-full text-xs font-semibold text-[var(--text-secondary)] py-4 text-center';
        empty.textContent = 'Tidak ada item yang cocok dengan pencarian Anda.';
        itemsGrid.appendChild(empty);
        return;
      }

      const visible = filtered.slice(0, state.itemDisplayLimit);
      visible.forEach((it) => {
        const isSel = state.selectedEnemyItemSlugs.includes(it.slug);
        const isFull = state.selectedEnemyItemSlugs.length >= maxItems;

        const card = document.createElement('button');
        card.type = 'button';
        card.disabled = !isSel && isFull && maxItems > 1;
        card.className = `rounded-xl border-2 border-[var(--border-ink)] p-2.5 flex items-center justify-between gap-2.5 text-left transition-all ${
          isSel
            ? 'bg-[var(--pop-yellow)] text-[#111111] shadow-[2px_2px_0_0_var(--shadow-ink)] cursor-pointer'
            : isFull && maxItems > 1
            ? 'bg-[var(--bg-canvas)] opacity-55 cursor-not-allowed text-[var(--text-secondary)]'
            : 'bg-[var(--bg-canvas)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-muted)] cursor-pointer'
        }`;

        const left = document.createElement('div');
        left.className = 'flex items-center gap-2.5 min-w-0 flex-1';
        left.appendChild(createSafeThumb(it.image, it.name, it.name, 'w-10 h-10', 'rounded-lg'));

        const info = document.createElement('div');
        info.className = 'min-w-0 flex-1';
        const nm = document.createElement('p');
        nm.className = 'text-xs font-black truncate';
        nm.textContent = it.name;
        const meta = document.createElement('p');
        meta.className = 'text-[10px] font-bold opacity-80 truncate';
        meta.textContent = `${it.category} · ${formatGold(it.price)}`;
        const bonus = document.createElement('p');
        bonus.className = 'text-[10px] font-medium opacity-80 truncate';
        bonus.textContent = it.bonus || it.summary || it.passive || '-';
        info.append(nm, meta, bonus);
        left.appendChild(info);

        const badge = document.createElement('span');
        badge.className = `px-2 py-1 rounded-lg border border-[var(--border-ink)] text-[10px] font-black shrink-0 ${
          isSel ? 'bg-[#111111] text-[var(--pop-yellow)]' : 'bg-[var(--bg-surface)] text-[var(--text-primary)]'
        }`;
        badge.textContent = isSel ? 'Dipilih' : maxItems === 1 ? 'Target' : '+ Pilih';

        card.append(left, badge);
        card.addEventListener('click', () => {
          if (isSel) {
            state.selectedEnemyItemSlugs = state.selectedEnemyItemSlugs.filter((s) => s !== it.slug);
          } else if (maxItems === 1) {
            state.selectedEnemyItemSlugs = [it.slug];
          } else if (state.selectedEnemyItemSlugs.length < maxItems) {
            state.selectedEnemyItemSlugs = [...state.selectedEnemyItemSlugs, it.slug];
          }
          state.validationError = '';
          renderEnemyItemSection();
          syncActionBar();
        });

        itemsGrid.appendChild(card);
      });

      const countTxt = document.createElement('span');
      countTxt.className = 'text-xs font-semibold text-[var(--text-secondary)]';
      countTxt.textContent = `Menampilkan ${visible.length} dari ${filtered.length} item MLBBDex`;
      moreWrap.appendChild(countTxt);

      if (filtered.length > visible.length) {
        const moreBtn = document.createElement('button');
        moreBtn.type = 'button';
        moreBtn.className = 'trove-btn trove-btn-secondary !min-h-[34px] !px-3 text-xs font-extrabold cursor-pointer';
        moreBtn.textContent = `Tampilkan Lebih Banyak (+30)`;
        moreBtn.addEventListener('click', () => {
          state.itemDisplayLimit += 30;
          renderItemsCatalog();
        });
        moreWrap.appendChild(moreBtn);
      }
    };

    itemInput.addEventListener('input', (e) => {
      state.itemQuery = e.target.value;
      state.itemDisplayLimit = 30;
      renderItemsCatalog();
    });
    renderItemsCatalog();
  };

  const renderResults = () => {
    resultHost.innerHTML = '';

    if (state.isAnalyzing) {
      resultHost.appendChild(createSkeletonResult());
      return;
    }

    if (state.analyzeError && !state.analysisResult) {
      const err = document.createElement('div');
      err.className = 'trove-surface rounded-2xl p-5 border-2 border-[var(--border-ink)] bg-[var(--pop-coral)]/15 flex items-center justify-between gap-3 flex-wrap';
      const p = document.createElement('p');
      p.className = 'text-sm font-bold text-[var(--text-primary)]';
      p.textContent = state.analyzeError;
      const retry = document.createElement('button');
      retry.type = 'button';
      retry.className = 'trove-btn px-4 py-2 rounded-xl bg-[var(--pop-yellow)] text-[#111111] text-xs font-black cursor-pointer';
      retry.textContent = 'Coba Analisis Ulang';
      retry.addEventListener('click', () => void runAnalysis());
      err.append(p, retry);
      resultHost.appendChild(err);
      return;
    }

    const res = state.analysisResult;
    if (!res) return;

    // 0. Results Summary Header + View Tabs
    const summaryCard = document.createElement('div');
    summaryCard.className = 'trove-surface rounded-2xl p-5 flex flex-col gap-4';

    const topRow = document.createElement('div');
    topRow.className = 'flex flex-col md:flex-row md:items-center justify-between gap-3';

    const heroStrip = document.createElement('div');
    heroStrip.className = 'flex items-center gap-3';
    heroStrip.appendChild(createSafeThumb(res.userHero.imageIcon, res.userHero.name, res.userHero.name, 'w-12 h-12', 'rounded-xl'));
    const hInfo = document.createElement('div');
    const hTitle = document.createElement('h3');
    hTitle.className = 'text-base sm:text-lg font-black text-[var(--text-primary)]';
    hTitle.textContent = `Hasil Item Counter — ${res.userHero.name} (${res.modeLabel})`;
    const hMeta = document.createElement('p');
    hMeta.className = 'text-xs font-bold text-[var(--text-secondary)]';
    hMeta.textContent = `${res.userHero.roles.join(' / ')} · Damage: ${res.userHero.damageType || 'Fleksibel'} · Patch ${
      res.patchInfo?.version || 'Live'
    }`;
    hInfo.append(hTitle, hMeta);
    heroStrip.appendChild(hInfo);

    topRow.appendChild(heroStrip);
    summaryCard.appendChild(topRow);

    // Threat Summary Pills
    if (Array.isArray(res.detectedThreats) && res.detectedThreats.length > 0) {
      const threatGrid = document.createElement('div');
      threatGrid.className = 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5';
      res.detectedThreats.forEach((t) => {
        const card = document.createElement('div');
        card.className = 'rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-canvas)] p-3 flex flex-col gap-1';
        const head = document.createElement('div');
        head.className = 'flex items-center justify-between gap-2';
        const nm = document.createElement('span');
        nm.className = 'text-xs font-black text-[var(--text-primary)]';
        nm.textContent = t.label;
        const sev = document.createElement('span');
        sev.className = `px-2 py-0.5 rounded border border-[var(--border-ink)] text-[10px] font-black ${getPriorityBadgeStyle(
          t.severity
        )}`;
        sev.textContent = t.severity;
        head.append(nm, sev);
        const src = document.createElement('p');
        src.className = 'text-[11px] font-bold text-[var(--text-secondary)]';
        src.textContent = `Sumber: ${t.sources.join(', ')}`;
        const note = document.createElement('p');
        note.className = 'text-[11px] text-[var(--text-secondary)] leading-snug';
        note.textContent = t.mechanicalNote;
        card.append(head, src, note);
        threatGrid.appendChild(card);
      });
      summaryCard.appendChild(threatGrid);
    }

    // View Filter Tabs
    const viewBar = document.createElement('div');
    viewBar.className = 'flex flex-wrap gap-2 pt-1';
    RESULT_VIEWS.forEach((v) => {
      const active = state.activeResultView === v.id;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `px-3 py-2 rounded-xl border-2 border-[var(--border-ink)] text-xs font-extrabold flex items-center gap-1.5 cursor-pointer transition-all ${
        active
          ? 'bg-[var(--pop-yellow)] text-[#111111] shadow-[2px_2px_0_0_var(--shadow-ink)]'
          : 'bg-[var(--bg-canvas)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-muted)]'
      }`;
      btn.append(createIcon(v.icon, 14), document.createTextNode(v.label));
      btn.addEventListener('click', () => {
        state.activeResultView = v.id;
        renderResults();
      });
      viewBar.appendChild(btn);
    });
    summaryCard.appendChild(viewBar);
    resultHost.appendChild(summaryCard);

    const showSection = (id) => state.activeResultView === 'all' || state.activeResultView === id;

    // 1. BEST COUNTER ITEMS
    if (showSection('best-counters')) {
      const sec = document.createElement('div');
      sec.className = 'trove-surface rounded-2xl p-5 flex flex-col gap-4';
      sec.appendChild(
        createSectionTitle(
          'shieldCheck',
          'Best Counter Items',
          'Rekomendasi item counter terbaik sesuai atribut item lawan, pasif hero, dan keseimbangan build hero Anda.'
        )
      );

      if (!res.bestCounters || res.bestCounters.length === 0) {
        const empty = document.createElement('p');
        empty.className = 'text-xs font-semibold text-[var(--text-secondary)]';
        empty.textContent = 'Belum ada rekomendasi item counter spesifik yang cocok; pertimbangkan build inti standar hero Anda.';
        sec.appendChild(empty);
      } else {
        const cardsGrid = document.createElement('div');
        cardsGrid.className = 'grid grid-cols-1 lg:grid-cols-2 gap-4';

        res.bestCounters.forEach((cardData) => {
          const item = cardData.item;
          const card = document.createElement('div');
          card.className =
            'rounded-2xl border-2 border-[var(--border-ink)] bg-[var(--bg-canvas)] p-4 flex flex-col gap-3 shadow-[3px_3px_0_0_var(--shadow-ink)]';

          // Header with Icon + Name + Price + Priority
          const head = document.createElement('div');
          head.className = 'flex items-start justify-between gap-3';

          const left = document.createElement('div');
          left.className = 'flex items-center gap-3 min-w-0';
          left.appendChild(createSafeThumb(item.image, item.name, item.name, 'w-14 h-14', 'rounded-xl'));
          const titleCol = document.createElement('div');
          titleCol.className = 'min-w-0';
          const nm = document.createElement('h4');
          nm.className = 'text-base font-black text-[var(--text-primary)] leading-tight';
          nm.textContent = `#${cardData.rank} ${item.name}`;
          const sub = document.createElement('p');
          sub.className = 'text-xs font-bold text-[var(--text-secondary)] mt-0.5';
          sub.textContent = `${item.category} · ${formatGold(item.price)}`;
          titleCol.append(nm, sub);
          left.appendChild(titleCol);

          head.append(left, createPriorityBadge(cardData.priority));
          card.appendChild(head);

          // Main Attributes
          if (item.bonus) {
            const attrBox = document.createElement('div');
            attrBox.className = 'rounded-lg border border-[var(--border-ink)]/40 bg-[var(--bg-surface-muted)] px-3 py-2';
            const attrLbl = document.createElement('span');
            attrLbl.className = 'text-[10px] font-black uppercase tracking-wider text-[var(--text-secondary)] block';
            attrLbl.textContent = 'Atribut Utama';
            const attrVal = document.createElement('p');
            attrVal.className = 'text-xs font-extrabold text-[var(--text-primary)] mt-0.5';
            attrVal.textContent = item.bonus;
            attrBox.append(attrLbl, attrVal);
            card.appendChild(attrBox);
          }

          // Counter Target + Counter Effect
          const targetRow = document.createElement('div');
          targetRow.className = 'flex flex-wrap items-center gap-1.5';
          const tLbl = document.createElement('span');
          tLbl.className = 'text-[11px] font-black text-[var(--text-secondary)] mr-1';
          tLbl.textContent = 'Counter Target:';
          targetRow.appendChild(tLbl);
          cardData.counterTargets.forEach((tg) => {
            const pill = document.createElement('span');
            pill.className =
              'px-2 py-0.5 rounded-md border border-[var(--border-ink)] bg-[var(--pop-coral)]/20 text-[11px] font-extrabold text-[var(--text-primary)]';
            pill.textContent = tg;
            targetRow.appendChild(pill);
          });
          card.appendChild(targetRow);

          const makeDetailBlock = (label, text) => {
            const box = document.createElement('div');
            const l = document.createElement('p');
            l.className = 'text-[11px] font-black uppercase tracking-wide text-[var(--text-secondary)]';
            l.textContent = label;
            const p = document.createElement('p');
            p.className = 'text-xs font-semibold text-[var(--text-primary)] mt-0.5 leading-relaxed';
            p.textContent = text;
            box.append(l, p);
            return box;
          };

          card.append(
            makeDetailBlock('Efek Counter', cardData.counterEffect),
            makeDetailBlock('Alasan Direkomendasikan', cardData.whyRecommended)
          );

          // Advantages & Limitations
          const prosConsGrid = document.createElement('div');
          prosConsGrid.className = 'grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1';
          const pros = document.createElement('div');
          pros.className = 'rounded-lg border border-[var(--border-ink)]/40 bg-[var(--pop-green)]/15 p-2.5';
          const pHead = document.createElement('p');
          pHead.className = 'text-[10px] font-black uppercase text-[var(--text-primary)]';
          pHead.textContent = 'Kelebihan';
          const pTxt = document.createElement('p');
          pTxt.className = 'text-[11px] font-medium text-[var(--text-primary)] mt-0.5 leading-snug';
          pTxt.textContent = cardData.advantages;
          pros.append(pHead, pTxt);

          const cons = document.createElement('div');
          cons.className = 'rounded-lg border border-[var(--border-ink)]/40 bg-[var(--pop-coral)]/12 p-2.5';
          const cHead = document.createElement('p');
          cHead.className = 'text-[10px] font-black uppercase text-[var(--text-primary)]';
          cHead.textContent = 'Keterbatasan';
          const cTxt = document.createElement('p');
          cTxt.className = 'text-[11px] font-medium text-[var(--text-primary)] mt-0.5 leading-snug';
          cTxt.textContent = cardData.limitations;
          cons.append(cHead, cTxt);

          prosConsGrid.append(pros, cons);
          card.appendChild(prosConsGrid);

          // Paired Alternative
          if (cardData.alternative?.item) {
            const altBox = document.createElement('div');
            altBox.className =
              'rounded-xl border border-[var(--border-ink)]/60 bg-[var(--bg-surface-muted)] p-2.5 flex items-center gap-2.5';
            altBox.appendChild(
              createSafeThumb(
                cardData.alternative.item.image,
                cardData.alternative.item.name,
                cardData.alternative.item.name,
                'w-9 h-9',
                'rounded-lg'
              )
            );
            const altTxt = document.createElement('div');
            altTxt.className = 'min-w-0';
            const altTitle = document.createElement('p');
            altTitle.className = 'text-[11px] font-black text-[var(--text-primary)]';
            altTitle.textContent = `Alternatif: ${cardData.alternative.item.name} (${formatGold(cardData.alternative.item.price)})`;
            const altDesc = document.createElement('p');
            altDesc.className = 'text-[10px] font-semibold text-[var(--text-secondary)] line-clamp-2';
            altDesc.textContent = cardData.alternative.tradeOff;
            altTxt.append(altTitle, altDesc);
            altBox.appendChild(altTxt);
            card.appendChild(altBox);
          }

          cardsGrid.appendChild(card);
        });

        sec.appendChild(cardsGrid);
      }

      resultHost.appendChild(sec);
    }

    // 2. COUNTER MAPPING
    if (showSection('counter-mapping')) {
      const sec = document.createElement('div');
      sec.className = 'trove-surface rounded-2xl p-5 flex flex-col gap-4';
      sec.appendChild(
        createSectionTitle(
          'target',
          'Counter Mapping (Target Lawan → Item Counter)',
          'Pemetaan langsung setiap item musuh dan hero lawan ke item counter paling relevan.'
        )
      );

      const mapList = document.createElement('div');
      mapList.className = 'flex flex-col gap-3';

      (res.counterMapping || []).forEach((m) => {
        const row = document.createElement('div');
        row.className =
          'rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-canvas)] p-3.5 grid grid-cols-1 lg:grid-cols-12 gap-3 items-center';

        // Left: Target (Hero or Enemy Item)
        const targetCol = document.createElement('div');
        targetCol.className = 'lg:col-span-5 flex items-center gap-3 min-w-0';
        targetCol.appendChild(createSafeThumb(m.targetImage, m.targetName, m.targetName, 'w-11 h-11', 'rounded-xl'));
        const tInfo = document.createElement('div');
        tInfo.className = 'min-w-0';
        const kind = document.createElement('span');
        kind.className = 'text-[10px] font-black uppercase tracking-wider text-[var(--text-secondary)]';
        kind.textContent = m.targetType === 'enemy_item' ? 'Item Musuh' : 'Hero Musuh';
        const tName = document.createElement('p');
        tName.className = 'text-sm font-black text-[var(--text-primary)] truncate';
        tName.textContent = m.targetName;
        const tMeta = document.createElement('p');
        tMeta.className = 'text-[11px] font-semibold text-[var(--text-secondary)] truncate';
        tMeta.textContent = m.detectedThreats?.length ? m.detectedThreats.join(' · ') : m.targetMeta;
        tInfo.append(kind, tName, tMeta);
        targetCol.appendChild(tInfo);

        // Middle Arrow
        const arrowCol = document.createElement('div');
        arrowCol.className = 'lg:col-span-1 flex items-center justify-start lg:justify-center';
        const arrowBadge = document.createElement('span');
        arrowBadge.className =
          'w-8 h-8 rounded-lg border-2 border-[var(--border-ink)] bg-[var(--pop-yellow)] text-[#111111] flex items-center justify-center';
        arrowBadge.appendChild(createIcon('arrowRight', 15));
        arrowCol.appendChild(arrowBadge);

        // Right: Recommended Counter Items
        const recCol = document.createElement('div');
        recCol.className = 'lg:col-span-6 flex flex-wrap gap-2';
        (m.recommendedItems || []).forEach((ri) => {
          const pill = document.createElement('div');
          pill.className =
            'rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-surface)] px-2.5 py-2 flex items-center gap-2';
          pill.appendChild(createSafeThumb(ri.image, ri.name, ri.name, 'w-8 h-8', 'rounded-lg'));
          const riTxt = document.createElement('div');
          const riNm = document.createElement('p');
          riNm.className = 'text-xs font-black text-[var(--text-primary)]';
          riNm.textContent = ri.name;
          const riPr = document.createElement('p');
          riPr.className = 'text-[10px] font-bold text-[var(--text-secondary)]';
          riPr.textContent = `Priority ${ri.priority}`;
          riTxt.append(riNm, riPr);
          pill.appendChild(riTxt);
          recCol.appendChild(pill);
        });

        row.append(targetCol, arrowCol, recCol);
        mapList.appendChild(row);
      });

      sec.appendChild(mapList);
      resultHost.appendChild(sec);
    }

    // 3. PURCHASE PRIORITY
    if (showSection('purchase-priority')) {
      const sec = document.createElement('div');
      sec.className = 'trove-surface rounded-2xl p-5 flex flex-col gap-4';
      sec.appendChild(
        createSectionTitle(
          'barChart',
          'Purchase Priority (Urutan Pembelian Disarankan)',
          'Urutan pembelian berdasarkan urgensi ancaman tanpa mengorbankan item inti hero Anda.'
        )
      );

      const tierWrap = document.createElement('div');
      tierWrap.className = 'flex flex-col gap-3';

      (res.purchasePriority || []).forEach((tier) => {
        const box = document.createElement('div');
        box.className = 'rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-canvas)] p-4 flex flex-col gap-3';

        const tHead = document.createElement('div');
        const tTitle = document.createElement('h4');
        tTitle.className = 'text-sm font-black text-[var(--text-primary)]';
        tTitle.textContent = tier.title;
        const tSub = document.createElement('p');
        tSub.className = 'text-xs font-semibold text-[var(--text-secondary)] mt-0.5';
        tSub.textContent = tier.subtitle;
        tHead.append(tTitle, tSub);
        box.appendChild(tHead);

        const list = document.createElement('div');
        list.className = 'grid grid-cols-1 md:grid-cols-2 gap-2.5';
        tier.items.forEach((it) => {
          const card = document.createElement('div');
          card.className = 'rounded-xl border border-[var(--border-ink)]/50 bg-[var(--bg-surface)] p-3 flex items-start gap-3';
          card.appendChild(createSafeThumb(it.image, it.name, it.name, 'w-11 h-11', 'rounded-lg'));
          const info = document.createElement('div');
          info.className = 'min-w-0';
          const row = document.createElement('div');
          row.className = 'flex items-center gap-2 flex-wrap';
          const nm = document.createElement('span');
          nm.className = 'text-xs font-black text-[var(--text-primary)]';
          nm.textContent = `${it.name} (${formatGold(it.price)})`;
          const timing = document.createElement('span');
          timing.className = 'px-2 py-0.5 rounded bg-[var(--pop-blue)]/25 text-[10px] font-extrabold text-[var(--text-primary)]';
          timing.textContent = it.timingHint;
          row.append(nm, timing);
          const reason = document.createElement('p');
          reason.className = 'text-[11px] font-medium text-[var(--text-secondary)] mt-1 leading-snug';
          reason.textContent = it.reason;
          info.append(row, reason);
          card.appendChild(info);
          list.appendChild(card);
        });
        box.appendChild(list);
        tierWrap.appendChild(box);
      });

      sec.appendChild(tierWrap);
      resultHost.appendChild(sec);
    }

    // 4. ALTERNATIVE ITEMS & ANALYSIS EXPLANATION + PATCH INFO
    if (showSection('alternatives')) {
      if (Array.isArray(res.alternativeItems) && res.alternativeItems.length > 0) {
        const altSec = document.createElement('div');
        altSec.className = 'trove-surface rounded-2xl p-5 flex flex-col gap-4';
        altSec.appendChild(
          createSectionTitle(
            'refresh',
            'Alternative Items (Opsi Pengganti & Trade-Off)',
            'Item alternatif jika butuh penyesuaian statistik atau kondisi gold/komposisi berubah.'
          )
        );

        const altGrid = document.createElement('div');
        altGrid.className = 'grid grid-cols-1 md:grid-cols-2 gap-3';
        res.alternativeItems.forEach((alt) => {
          const card = document.createElement('div');
          card.className = 'rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-canvas)] p-3.5 flex items-start gap-3';
          card.appendChild(createSafeThumb(alt.item.image, alt.item.name, alt.item.name, 'w-11 h-11', 'rounded-xl'));
          const info = document.createElement('div');
          info.className = 'min-w-0 flex flex-col gap-1';
          const nm = document.createElement('p');
          nm.className = 'text-xs sm:text-sm font-black text-[var(--text-primary)]';
          nm.textContent = `${alt.item.name} · ${formatGold(alt.item.price)}`;
          const pair = document.createElement('p');
          pair.className = 'text-[11px] font-bold text-[var(--text-secondary)]';
          pair.textContent = `Opsi pengganti / pendamping: ${alt.replacesOrPairsWith}`;
          const when = document.createElement('p');
          when.className = 'text-[11px] font-semibold text-[var(--text-primary)] leading-snug';
          when.textContent = alt.whenToPick;
          const trade = document.createElement('p');
          trade.className = 'text-[11px] font-medium text-[var(--text-secondary)] leading-snug';
          trade.textContent = `Catatan trade-off: ${alt.tradeOff}`;
          info.append(nm, pair, when, trade);
          card.appendChild(info);
          altGrid.appendChild(card);
        });
        altSec.appendChild(altGrid);
        resultHost.appendChild(altSec);
      }

      // Explanation + Patch Info
      const expSec = document.createElement('div');
      expSec.className = 'trove-surface rounded-2xl p-5 flex flex-col gap-4';
      expSec.appendChild(
        createSectionTitle(
          'bookOpen',
          'Analysis Explanation & Patch Info',
          'Konteks keseimbangan build hero Anda dan status sinkronisasi patch MLBB terbaru.'
        )
      );

      const expGrid = document.createElement('div');
      expGrid.className = 'grid grid-cols-1 md:grid-cols-3 gap-3';
      const blocks = [
        { title: 'Profil Hero Anda', text: res.analysisExplanation?.heroContext },
        { title: 'Ringkasan Ancaman Lawan', text: res.analysisExplanation?.threatSummary },
        { title: 'Keseimbangan Build (Wajib)', text: res.analysisExplanation?.buildBalanceAdvice },
      ];
      blocks.forEach((b) => {
        const box = document.createElement('div');
        box.className = 'rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-canvas)] p-3.5';
        const h = document.createElement('h4');
        h.className = 'text-xs font-black uppercase tracking-wide text-[var(--text-primary)]';
        h.textContent = b.title;
        const p = document.createElement('p');
        p.className = 'text-xs font-semibold text-[var(--text-secondary)] mt-1.5 leading-relaxed';
        p.textContent = b.text || '-';
        box.append(h, p);
        expGrid.appendChild(box);
      });
      expSec.appendChild(expGrid);

      const patchBox = document.createElement('div');
      patchBox.className =
        'rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-surface-muted)] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2';
      const pText = document.createElement('p');
      pText.className = 'text-xs font-bold text-[var(--text-primary)]';
      pText.textContent = res.patchInfo?.freshnessNote || 'Data katalog MLBBDex aktif.';
      const pDate = document.createElement('span');
      pDate.className = 'text-[11px] font-semibold text-[var(--text-secondary)] shrink-0';
      pDate.textContent = `Sinkronisasi: ${formatTimestampId(res.patchInfo?.lastUpdated)}`;
      patchBox.append(pText, pDate);
      expSec.appendChild(patchBox);

      resultHost.appendChild(expSec);
    }
  };

  const runAnalysis = async () => {
    state.validationError = '';
    state.analyzeError = '';

    if (!state.selectedHeroSlug) {
      state.validationError = 'Pilih hero Anda terlebih dahulu pada langkah 1 sebelum menekan Analyze Counter.';
      syncActionBar();
      showToast?.(state.validationError, 'error');
      return;
    }

    if (state.mode === 'specific_item' && state.selectedEnemyItemSlugs.length === 0) {
      state.validationError = 'Pilih 1 item musuh pada langkah 3 untuk dianalisis dalam mode Specific Item Counter.';
      syncActionBar();
      showToast?.(state.validationError, 'error');
      return;
    }

    if (
      state.mode === 'full_build' &&
      state.selectedEnemyHeroSlugs.length === 0 &&
      state.selectedEnemyItemSlugs.length === 0
    ) {
      state.validationError = 'Pilih minimal 1 hero lawan atau 1 item musuh untuk melakukan analisis Full Build.';
      syncActionBar();
      showToast?.(state.validationError, 'error');
      return;
    }

    if (abortCtrl) abortCtrl.abort();
    abortCtrl = new AbortController();

    state.isAnalyzing = true;
    syncActionBar();
    renderResults();

    try {
      const response = await fetch('/api/mlbb-coach/item-counter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: abortCtrl.signal,
        body: JSON.stringify({
          hero: state.selectedHeroSlug,
          mode: state.mode,
          enemyHeroes: state.selectedEnemyHeroSlugs,
          enemyItems: state.selectedEnemyItemSlugs,
        }),
      });
      const json = await response.json();
      if (!response.ok || !json?.success) {
        throw new Error(json?.error || 'Gagal menyusun analisis item counter.');
      }
      state.analysisResult = json;
      state.patch = json.patchInfo || state.patch;
      renderFreshnessBar();
    } catch (err) {
      if (err && err.name === 'AbortError') return;
      state.analyzeError = err instanceof Error ? err.message : 'Gagal menganalisis item counter.';
      showToast?.(state.analyzeError, 'error');
    } finally {
      state.isAnalyzing = false;
      syncActionBar();
      renderResults();
    }
  };

  const loadCatalog = async () => {
    state.isLoadingCatalog = true;
    state.catalogError = '';
    renderFreshnessBar();
    renderYourHeroSection();
    renderEnemyHeroSection();
    renderEnemyItemSection();
    syncActionBar();

    try {
      const [heroesRes, itemsRes, patchRes] = await Promise.all([
        fetch('/api/mlbb-coach/heroes'),
        fetch('/api/mlbb-coach/items'),
        fetch('/api/mlbb-coach/patch'),
      ]);

      const [heroesJson, itemsJson, patchJson] = await Promise.all([
        heroesRes.json(),
        itemsRes.json(),
        patchRes.json(),
      ]);

      if (!heroesRes.ok || !heroesJson?.success) {
        throw new Error(heroesJson?.error || 'Gagal memuat daftar hero MLBB.');
      }
      if (!itemsRes.ok || !itemsJson?.success) {
        throw new Error(itemsJson?.error || 'Gagal memuat katalog item MLBB.');
      }

      state.heroes = Array.isArray(heroesJson.heroes) ? heroesJson.heroes : [];
      state.items = Array.isArray(itemsJson.items) ? itemsJson.items : [];
      if (patchRes.ok && patchJson?.success) {
        state.patch = patchJson.patch;
        state.sources = patchJson.sources;
      }
    } catch (err) {
      state.catalogError = err instanceof Error ? err.message : 'Gagal memuat katalog hero & item MLBB.';
    } finally {
      state.isLoadingCatalog = false;
      renderFreshnessBar();
      renderYourHeroSection();
      renderEnemyHeroSection();
      renderEnemyItemSection();
      syncActionBar();
    }
  };

  const refreshCatalogAndPatch = async () => {
    state.isRefreshingPatch = true;
    renderFreshnessBar();
    try {
      const [patchRes, heroesRes, itemsRes] = await Promise.all([
        fetch('/api/mlbb-coach/patch?refresh=1'),
        fetch('/api/mlbb-coach/heroes'),
        fetch('/api/mlbb-coach/items'),
      ]);
      const [patchJson, heroesJson, itemsJson] = await Promise.all([
        patchRes.json(),
        heroesRes.json(),
        itemsRes.json(),
      ]);
      if (!patchRes.ok || !patchJson?.success) {
        throw new Error(patchJson?.error || 'Gagal memperbarui patch MLBB.');
      }
      state.patch = patchJson.patch;
      state.sources = patchJson.sources;
      if (heroesRes.ok && heroesJson?.success) state.heroes = heroesJson.heroes || state.heroes;
      if (itemsRes.ok && itemsJson?.success) state.items = itemsJson.items || state.items;
      showToast?.(
        state.patch?.version
          ? `Patch & katalog diperbarui (Patch ${state.patch.version}).`
          : 'Katalog MLBB diperbarui.',
        'success'
      );
    } catch (err) {
      showToast?.(err instanceof Error ? err.message : 'Gagal memperbarui patch.', 'error');
    } finally {
      state.isRefreshingPatch = false;
      renderFreshnessBar();
    }
  };

  analyzeBtn.addEventListener('click', () => void runAnalysis());
  resetBtn.addEventListener('click', () => {
    state.selectedHeroSlug = '';
    state.selectedEnemyHeroSlugs = [];
    state.selectedEnemyItemSlugs = [];
    state.analysisResult = null;
    state.validationError = '';
    state.analyzeError = '';
    renderYourHeroSection();
    renderEnemyHeroSection();
    renderEnemyItemSection();
    syncActionBar();
    renderResults();
  });

  renderModeSection();
  void loadCatalog();
  return root;
}
