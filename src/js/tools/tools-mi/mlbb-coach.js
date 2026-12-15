import { createIcon } from '../../icons.js';

const ROLES = ['All', 'Tank', 'Fighter', 'Assassin', 'Mage', 'Marksman', 'Support'];

const RANK_OPTIONS = [
  { id: 'all', label: 'Semua Rank' },
  { id: 'epic', label: 'Epic' },
  { id: 'legend', label: 'Legend' },
  { id: 'mythic', label: 'Mythic' },
  { id: 'honor', label: 'Mythical Honor' },
  { id: 'glory', label: 'Mythical Glory' },
];

const PLAYSTYLE_OPTIONS = [
  { id: 'balanced', label: 'Balanced (Seimbang)' },
  { id: 'max_damage', label: 'Maximum Damage' },
  { id: 'durable', label: 'Durable / Tanky' },
  { id: 'sustain', label: 'Sustain / Regen' },
  { id: 'anti_tank', label: 'Anti-Tank' },
  { id: 'anti_burst', label: 'Anti-Burst' },
];

const ENEMY_CHARACTERISTIC_OPTIONS = [
  { id: 'physical_dominant', label: 'Physical Dominan' },
  { id: 'magic_dominant', label: 'Magic Dominan' },
  { id: 'heavy_cc', label: 'Banyak CC' },
  { id: 'high_burst', label: 'Burst Tinggi' },
  { id: 'high_dps', label: 'DPS Beruntun' },
  { id: 'tanky_frontline', label: 'Lawan Tebal / Tanky' },
  { id: 'high_healing', label: 'Healing / Lifesteal' },
  { id: 'heavy_shield', label: 'Banyak Shield' },
  { id: 'high_crit', label: 'Critical Tinggi' },
  { id: 'high_attack_speed', label: 'Attack Speed Tinggi' },
];

const METRIC_LABELS = [
  { key: 'physicalDamage', label: 'Physical Damage' },
  { key: 'magicDamage', label: 'Magic Damage' },
  { key: 'burst', label: 'Burst' },
  { key: 'dps', label: 'DPS' },
  { key: 'crowdControl', label: 'Crowd Control' },
  { key: 'highHpDefense', label: 'HP / Defense Tinggi' },
  { key: 'healingRegen', label: 'Healing / Regen' },
  { key: 'shield', label: 'Shield' },
  { key: 'criticalDamage', label: 'Critical Damage' },
  { key: 'attackSpeed', label: 'Attack Speed' },
];

const RESULT_SECTIONS = [
  { id: 'saran-build', label: 'Saran Build', icon: 'layers' },
  { id: 'penggantian-item', label: 'Penggantian Item', icon: 'refresh' },
  { id: 'analisis-lawan', label: 'Analisis Lawan', icon: 'activity' },
  { id: 'alternatif-counter', label: 'Alternatif & Counter', icon: 'barChart' },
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

function createSkeletonCard(labelText) {
  const wrap = document.createElement('div');
  wrap.className = 'trove-surface rounded-2xl p-5 flex flex-col gap-4';
  const row = document.createElement('div');
  row.className = 'flex items-center gap-3';
  const spin = document.createElement('div');
  spin.className = 'trove-icon-square accent-yellow';
  spin.appendChild(createIcon('loader', 20, 'trove-spin'));
  const txt = document.createElement('div');
  const t = document.createElement('p');
  t.className = 'font-extrabold text-sm';
  t.textContent = labelText;
  const sub = document.createElement('p');
  sub.className = 'text-xs font-semibold text-[var(--text-secondary)]';
  sub.textContent = 'Mengambil data patch terbaru, hero, item, emblem, spell, dan komposisi lawan...';
  txt.append(t, sub);
  row.append(spin, txt);

  const grid = document.createElement('div');
  grid.className = 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3';
  for (let i = 0; i < 6; i++) {
    const sk = document.createElement('div');
    sk.className = 'trove-skeleton h-28 rounded-xl border-2 border-[var(--border-ink)]';
    grid.appendChild(sk);
  }
  wrap.append(row, grid);
  return wrap;
}

/**
 * Panel Utama MLBB Coach — Companion & Build Advisor.
 */
export function renderMlbbCoachPanel({ lifecycle, showToast }) {
  const root = document.createElement('div');
  root.className = 'flex flex-col gap-5';

  const state = {
    heroes: [],
    patch: null,
    sources: null,
    heroQuery: '',
    heroRoleFilter: 'All',
    selectedHeroSlug: '',
    selectedHeroDetail: null,
    lane: '',
    rank: 'mythic',
    playstyle: 'balanced',
    enemyQuery: '',
    enemyRoleFilter: 'All',
    enemyPickerOpen: true,
    activeEnemySlotTarget: null,
    enemyHeroes: [],
    enemyCharacteristics: new Set(),
    activeBuildMode: 'standard',
    activeResultSection: 'saran-build',
    recommendation: null,
    isLoadingCatalog: true,
    isRefreshingPatch: false,
    isLoadingDetail: false,
    isAnalyzing: false,
    catalogError: '',
    analyzeError: '',
  };

  let abortCtrl = null;
  if (lifecycle && typeof lifecycle.add === 'function') {
    lifecycle.add(() => {
      if (abortCtrl) abortCtrl.abort();
    });
  }

  // 1. Freshness & Attribution Bar
  const freshnessCard = document.createElement('div');
  freshnessCard.className = 'trove-surface rounded-2xl p-4 flex flex-col gap-2';
  root.appendChild(freshnessCard);

  // 2. Hero Selection + Configurator Grid
  const topControlCard = document.createElement('div');
  topControlCard.className = 'trove-surface rounded-2xl p-5 flex flex-col gap-5';
  root.appendChild(topControlCard);

  // 3. Enemy Composition Card (Searchable + Landscape Hero Cards + Interactive Slots)
  const enemyCard = document.createElement('div');
  enemyCard.className = 'trove-surface rounded-2xl p-5 flex flex-col gap-4';
  root.appendChild(enemyCard);

  // 4. Primary Action Row (ANALISIS BUILD SAYA)
  const actionWrap = document.createElement('div');
  actionWrap.className = 'flex flex-col sm:flex-row sm:items-center justify-between gap-3';
  const analyzeBtn = document.createElement('button');
  analyzeBtn.type = 'button';
  analyzeBtn.className =
    'trove-btn px-6 py-3.5 rounded-xl bg-[var(--pop-yellow)] text-[#111111] font-black text-sm sm:text-base tracking-wide flex items-center justify-center gap-2.5 cursor-pointer w-full sm:w-auto';
  const actionHint = document.createElement('p');
  actionHint.className = 'text-xs font-semibold text-[var(--text-secondary)]';
  actionHint.textContent = 'Hasil analisis dibagi ke dalam tab Saran Build, Penggantian Item, Analisis Lawan, dan Alternatif & Counter.';
  actionWrap.append(analyzeBtn, actionHint);
  root.appendChild(actionWrap);

  // 5. Results Container
  const resultHost = document.createElement('div');
  resultHost.className = 'flex flex-col gap-5';
  root.appendChild(resultHost);

  const syncAnalyzeBtn = () => {
    analyzeBtn.innerHTML = '';
    if (state.isAnalyzing) {
      analyzeBtn.disabled = true;
      analyzeBtn.append(createIcon('loader', 18, 'trove-spin'));
      const lbl = document.createElement('span');
      lbl.textContent = 'MENGANALISIS BUILD...';
      analyzeBtn.appendChild(lbl);
    } else {
      analyzeBtn.disabled = !state.selectedHeroSlug;
      analyzeBtn.append(createIcon('sparkles', 18));
      const lbl = document.createElement('span');
      lbl.textContent = 'ANALISIS BUILD SAYA';
      analyzeBtn.appendChild(lbl);
    }
  };

  const refreshLatestPatch = async () => {
    if (state.isRefreshingPatch) return;
    state.isRefreshingPatch = true;
    renderFreshnessBar();
    try {
      const res = await fetch('/api/mlbb-coach/patch?refresh=1');
      const json = await res.json();
      if (res.ok && json?.patch) {
        state.patch = json.patch;
        state.sources = json.sources || state.sources;
        showToast?.(`Patch terbaru disinkronkan: ${json.patch.version || 'terkini'}`, 'success');
      }
    } catch {
      showToast?.('Gagal menyegarkan patch terbaru.', 'error');
    } finally {
      state.isRefreshingPatch = false;
      renderFreshnessBar();
    }
  };

  const renderFreshnessBar = () => {
    freshnessCard.innerHTML = '';
    const row = document.createElement('div');
    row.className = 'flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2.5';

    const left = document.createElement('div');
    left.className = 'flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-bold text-[var(--text-primary)]';

    const patchSpan = document.createElement('span');
    patchSpan.className = 'inline-flex items-center gap-1.5';
    patchSpan.appendChild(createIcon('database', 14));
    const patchTxt = document.createElement('span');
    patchTxt.className = 'tabular-nums';
    patchTxt.textContent = state.patch?.version
      ? `Patch Live ${state.patch.version}${state.patch.date ? ` (${state.patch.date})` : ''}`
      : 'Versi Patch: Memuat / Tidak Tersedia';
    patchSpan.appendChild(patchTxt);

    const sep1 = document.createElement('span');
    sep1.className = 'text-[var(--text-secondary)]';
    sep1.textContent = '·';

    const syncSpan = document.createElement('span');
    syncSpan.className = 'text-[var(--text-secondary)] font-semibold tabular-nums';
    syncSpan.textContent = `Sinkron: ${formatTimestampId(state.patch?.lastUpdated)}`;

    const syncBtn = document.createElement('button');
    syncBtn.type = 'button';
    syncBtn.disabled = state.isRefreshingPatch;
    syncBtn.className =
      'inline-flex items-center gap-1 text-[11px] font-extrabold underline underline-offset-2 cursor-pointer text-[var(--text-primary)] hover:opacity-75 disabled:opacity-50';
    syncBtn.append(
      createIcon('refresh', 12, state.isRefreshingPatch ? 'trove-spin' : ''),
      document.createTextNode(state.isRefreshingPatch ? 'Menyegarkan...' : 'Perbarui Patch')
    );
    syncBtn.addEventListener('click', () => void refreshLatestPatch());

    left.append(patchSpan, sep1, syncSpan, syncBtn);

    const right = document.createElement('div');
    right.className = 'flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-semibold text-[var(--text-secondary)]';

    const mlbbSrc = document.createElement('span');
    mlbbSrc.textContent = `Sumber: ${state.sources?.mlbbdex?.status === 'stale_cache' ? 'MLBBDex (Cache)' : 'MLBBDex API'}`;

    const attrLink = document.createElement('a');
    attrLink.href = 'https://mobilelegends.fandom.com';
    attrLink.target = '_blank';
    attrLink.rel = 'noopener noreferrer';
    attrLink.className = 'underline hover:text-[var(--text-primary)]';
    attrLink.textContent = 'MLBB Wiki (CC BY-SA)';

    const sep2 = document.createElement('span');
    sep2.textContent = '·';

    const roneSpan = document.createElement('span');
    const roneSt = state.sources?.rone;
    roneSpan.textContent =
      roneSt?.status === 'ok'
        ? 'Pembanding: Rone Arena Aktif'
        : roneSt?.status === 'rate_limited'
        ? 'Pembanding: Rone Arena limit (429)'
        : 'Pembanding: Rone Arena fallback MLBBDex';

    right.append(mlbbSrc, attrLink, sep2, roneSpan);
    row.append(left, right);
    freshnessCard.appendChild(row);

    if (state.patch?.note) {
      const note = document.createElement('p');
      note.className = 'text-[11px] font-medium text-[var(--text-secondary)]';
      note.textContent = state.patch.note;
      freshnessCard.appendChild(note);
    }
  };

  const loadHeroDetail = async (slug) => {
    if (!slug) return;
    state.selectedHeroSlug = slug;
    state.isLoadingDetail = true;
    renderHeroSection();
    syncAnalyzeBtn();

    try {
      const res = await fetch(`/api/mlbb-coach/heroes/${encodeURIComponent(slug)}`);
      const json = await res.json();
      if (!res.ok || !json?.success) {
        throw new Error(json?.error || 'Gagal memuat detail hero.');
      }
      state.selectedHeroDetail = json.hero;
      const lanes = json.hero?.lanes || [];
      if (lanes.length > 0 && !lanes.includes(state.lane)) {
        state.lane = lanes[0];
      }
    } catch (err) {
      showToast?.(err instanceof Error ? err.message : 'Gagal memuat detail hero.', 'error');
    } finally {
      state.isLoadingDetail = false;
      renderHeroSection();
      syncAnalyzeBtn();
    }
  };

  const renderHeroSection = () => {
    topControlCard.innerHTML = '';
    topControlCard.appendChild(
      createSectionTitle('target', '1. Pilih Hero & Preferensi Bermain', 'Cari hero, tentukan lane/posisi, rank acuan, dan gaya bermain.')
    );

    if (state.isLoadingCatalog) {
      const sk = document.createElement('div');
      sk.className = 'grid grid-cols-2 sm:grid-cols-4 gap-3';
      for (let i = 0; i < 8; i++) {
        const b = document.createElement('div');
        b.className = 'trove-skeleton h-14 rounded-xl border-2 border-[var(--border-ink)]';
        sk.appendChild(b);
      }
      topControlCard.appendChild(sk);
      return;
    }

    if (state.catalogError) {
      const errBox = document.createElement('div');
      errBox.className = 'rounded-xl border-2 border-[var(--border-ink)] bg-[var(--pop-coral)]/20 p-4 flex items-center justify-between gap-3';
      const msg = document.createElement('p');
      msg.className = 'text-sm font-bold text-[var(--text-primary)]';
      msg.textContent = state.catalogError;
      const retryBtn = document.createElement('button');
      retryBtn.type = 'button';
      retryBtn.className = 'trove-btn px-3.5 py-2 rounded-lg bg-[var(--bg-surface)] text-xs font-extrabold cursor-pointer';
      retryBtn.textContent = 'Coba Muat Ulang';
      retryBtn.addEventListener('click', () => void loadInitialCatalog());
      errBox.append(msg, retryBtn);
      topControlCard.appendChild(errBox);
      return;
    }

    // Search + Role tabs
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
    searchInput.placeholder = 'Cari hero Anda (mis. Tigreal, Chou, Gusion, Kagura, Layla, Estes)...';
    searchInput.className = 'trove-input w-full pl-10 pr-4 py-2.5 rounded-xl text-sm font-semibold';
    searchInput.addEventListener('input', (e) => {
      state.heroQuery = e.target.value;
      renderHeroPickerGrid();
    });
    searchWrap.append(searchIcon, searchInput);

    const roleBar = document.createElement('div');
    roleBar.className = 'flex flex-wrap gap-1.5';
    ROLES.forEach((role) => {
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
        renderHeroSection();
      });
      roleBar.appendChild(btn);
    });

    searchRow.append(searchWrap, roleBar);
    topControlCard.appendChild(searchRow);

    const heroGridWrap = document.createElement('div');
    heroGridWrap.className = 'grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2.5 max-h-60 overflow-y-auto pr-1';
    topControlCard.appendChild(heroGridWrap);

    const renderHeroPickerGrid = () => {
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

      filtered.slice(0, 60).forEach((h) => {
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
        rl.textContent = `${h.roles.join('/')} · ${h.lanes.join('/')}`;
        col.append(nm, rl);

        btn.appendChild(col);
        btn.addEventListener('click', () => {
          void loadHeroDetail(h.slug);
        });
        heroGridWrap.appendChild(btn);
      });
    };
    renderHeroPickerGrid();

    // Selected Hero Card & Configuration Controls
    const hero = state.selectedHeroDetail;
    if (state.isLoadingDetail) {
      const sk = document.createElement('div');
      sk.className = 'trove-skeleton h-32 rounded-xl border-2 border-[var(--border-ink)]';
      topControlCard.appendChild(sk);
      return;
    }

    if (hero) {
      const detailBox = document.createElement('div');
      detailBox.className = 'rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-canvas)] p-4 flex flex-col gap-4';

      const header = document.createElement('div');
      header.className = 'flex flex-col sm:flex-row sm:items-center justify-between gap-3';

      const heroIdRow = document.createElement('div');
      heroIdRow.className = 'flex items-center gap-3.5';
      heroIdRow.appendChild(createSafeThumb(hero.imagePortrait || hero.imageIcon, hero.name, hero.name, 'w-16 h-16', 'rounded-xl'));

      const heroMeta = document.createElement('div');
      const titleRow = document.createElement('h4');
      titleRow.className = 'text-lg font-black text-[var(--text-primary)] leading-tight';
      titleRow.textContent = hero.title ? `${hero.name} — ${hero.title}` : hero.name;

      const subMeta = document.createElement('p');
      subMeta.className = 'text-xs font-bold text-[var(--text-secondary)] mt-1';
      subMeta.textContent = [
        hero.roles.join(' / '),
        `Lane: ${hero.lanes.join(', ') || 'Fleksibel'}`,
        hero.damageType ? `Damage: ${hero.damageType}` : null,
        hero.attackType ? `Serangan: ${hero.attackType}` : null,
      ]
        .filter(Boolean)
        .join(' · ');

      const specLine = document.createElement('p');
      specLine.className = 'text-[11px] font-semibold text-[var(--text-secondary)] mt-0.5';
      specLine.textContent = hero.specialties.length
        ? `Spesialisasi: ${hero.specialties.join(' · ')}`
        : 'Spesialisasi tidak tercatat.';

      heroMeta.append(titleRow, subMeta, specLine);
      heroIdRow.appendChild(heroMeta);
      header.appendChild(heroIdRow);
      detailBox.appendChild(header);

      const configGrid = document.createElement('div');
      configGrid.className = 'grid grid-cols-1 md:grid-cols-3 gap-3';

      const makeSelectField = (labelText, value, options, onChange) => {
        const field = document.createElement('label');
        field.className = 'flex flex-col gap-1';
        const lbl = document.createElement('span');
        lbl.className = 'text-xs font-extrabold text-[var(--text-primary)]';
        lbl.textContent = labelText;
        const sel = document.createElement('select');
        sel.className = 'trove-input px-3 py-2 rounded-xl text-xs font-bold cursor-pointer';
        options.forEach((opt) => {
          const o = document.createElement('option');
          o.value = opt.id;
          o.textContent = opt.label;
          if (opt.id === value) o.selected = true;
          sel.appendChild(o);
        });
        sel.addEventListener('change', (e) => onChange(e.target.value));
        field.append(lbl, sel);
        return field;
      };

      const laneChoices = Array.from(new Set([...(hero.lanes || []), 'Roam', 'EXP', 'Mid', 'Jungle', 'Gold'])).map((l) => ({
        id: l,
        label: l,
      }));
      configGrid.append(
        makeSelectField('Posisi / Lane', state.lane || laneChoices[0]?.id || 'Roam', laneChoices, (v) => {
          state.lane = v;
        }),
        makeSelectField('Acuan Rank', state.rank, RANK_OPTIONS, (v) => {
          state.rank = v;
        }),
        makeSelectField('Gaya Bermain', state.playstyle, PLAYSTYLE_OPTIONS, (v) => {
          state.playstyle = v;
        })
      );
      detailBox.appendChild(configGrid);

      if (Array.isArray(hero.skills) && hero.skills.length > 0) {
        const skDetails = document.createElement('details');
        skDetails.className = 'rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-surface-muted)] px-3.5 py-2.5';
        const skSum = document.createElement('summary');
        skSum.className = 'text-xs font-extrabold cursor-pointer select-none flex items-center justify-between';
        const sumLeft = document.createElement('span');
        sumLeft.textContent = `Ringkasan Skill ${hero.name} (${hero.skills.length} skill)`;
        skSum.append(sumLeft, createIcon('chevronDown', 15));
        skDetails.appendChild(skSum);

        const skList = document.createElement('div');
        skList.className = 'mt-3 grid grid-cols-1 md:grid-cols-2 gap-2.5';
        hero.skills.forEach((sk) => {
          const item = document.createElement('div');
          item.className = 'rounded-lg border border-[var(--border-ink)]/40 bg-[var(--bg-surface)] p-2.5';
          const nm = document.createElement('p');
          nm.className = 'text-xs font-black text-[var(--text-primary)]';
          nm.textContent = sk.name;
          const meta = document.createElement('p');
          meta.className = 'text-[10px] font-bold text-[var(--text-secondary)] mt-0.5 tabular-nums';
          meta.textContent = [
            sk.cooldown ? `CD: ${sk.cooldown}` : null,
            sk.cost ? `Cost: ${sk.cost}` : null,
            sk.tags?.length ? sk.tags.join(', ') : null,
          ]
            .filter(Boolean)
            .join(' · ') || 'Pasif / Skill aktif';
          const desc = document.createElement('p');
          desc.className = 'text-[11px] text-[var(--text-secondary)] mt-1 leading-relaxed line-clamp-3';
          desc.textContent = sk.description;
          item.append(nm, meta, desc);
          skList.appendChild(item);
        });
        skDetails.appendChild(skList);
        detailBox.appendChild(skDetails);
      }

      topControlCard.appendChild(detailBox);
    }
  };

  const renderEnemySection = () => {
    enemyCard.innerHTML = '';
    const headRow = document.createElement('div');
    headRow.className = 'flex flex-col sm:flex-row sm:items-center justify-between gap-2';
    headRow.appendChild(
      createSectionTitle(
        'shield',
        '2. Komposisi Lawan & Karakteristik Ancaman',
        'Klik slot lawan atau cari langsung dari daftar hero di bawah (maks. 5 hero).'
      )
    );

    const toggleBrowserBtn = document.createElement('button');
    toggleBrowserBtn.type = 'button';
    toggleBrowserBtn.className =
      'trove-btn trove-btn-secondary !min-h-[38px] !px-3.5 text-xs font-extrabold whitespace-nowrap self-start sm:self-auto cursor-pointer';
    toggleBrowserBtn.append(
      createIcon(state.enemyPickerOpen ? 'chevronUp' : 'search', 14),
      document.createTextNode(state.enemyPickerOpen ? 'Tutup Daftar Hero Lawan' : 'Buka Daftar Hero Lawan')
    );
    toggleBrowserBtn.addEventListener('click', () => {
      state.enemyPickerOpen = !state.enemyPickerOpen;
      renderEnemySection();
    });
    headRow.appendChild(toggleBrowserBtn);
    enemyCard.appendChild(headRow);

    // 5 Interactive Enemy Slots
    const slotsRow = document.createElement('div');
    slotsRow.className = 'grid grid-cols-1 sm:grid-cols-5 gap-2.5';
    for (let idx = 0; idx < 5; idx++) {
      const slug = state.enemyHeroes[idx];
      const heroObj = slug ? state.heroes.find((h) => h.slug === slug) : null;
      const isTarget = !heroObj && state.activeEnemySlotTarget === idx;

      const slot = document.createElement('div');
      slot.className = `rounded-xl border-2 border-[var(--border-ink)] p-2.5 flex items-center justify-between gap-2 min-h-[58px] transition-all ${
        heroObj
          ? 'bg-[var(--pop-coral)]/20 text-[var(--text-primary)]'
          : isTarget
          ? 'bg-[var(--pop-yellow)] text-[#111111] shadow-[2px_2px_0_0_var(--shadow-ink)]'
          : 'bg-[var(--bg-canvas)] text-[var(--text-primary)]'
      }`;

      if (heroObj) {
        const left = document.createElement('div');
        left.className = 'flex items-center gap-2 min-w-0';
        left.appendChild(createSafeThumb(heroObj.imageIcon, heroObj.name, heroObj.name, 'w-9 h-9', 'rounded-lg'));
        const txtCol = document.createElement('div');
        txtCol.className = 'min-w-0';
        const nm = document.createElement('p');
        nm.className = 'text-xs font-black truncate';
        nm.textContent = heroObj.name;
        const rl = document.createElement('p');
        rl.className = 'text-[10px] font-bold text-[var(--text-secondary)] truncate';
        rl.textContent = heroObj.roles.join('/');
        txtCol.append(nm, rl);
        left.appendChild(txtCol);

        const rmBtn = document.createElement('button');
        rmBtn.type = 'button';
        rmBtn.title = `Hapus ${heroObj.name}`;
        rmBtn.className = 'p-1.5 rounded-lg hover:bg-[var(--bg-surface-muted)] cursor-pointer shrink-0';
        rmBtn.appendChild(createIcon('x', 14));
        rmBtn.addEventListener('click', () => {
          state.enemyHeroes = state.enemyHeroes.filter((s) => s !== heroObj.slug);
          renderEnemySection();
        });
        slot.append(left, rmBtn);
      } else {
        const chooseBtn = document.createElement('button');
        chooseBtn.type = 'button';
        chooseBtn.className = 'w-full h-full flex items-center justify-between gap-2 text-left cursor-pointer';
        const lbl = document.createElement('span');
        lbl.className = 'text-xs font-extrabold';
        lbl.textContent = `Slot Lawan ${idx + 1}`;
        const sub = document.createElement('span');
        sub.className = 'text-[10px] font-bold opacity-75 inline-flex items-center gap-1';
        sub.append(createIcon('plus', 12), document.createTextNode('Pilih'));
        chooseBtn.append(lbl, sub);
        chooseBtn.addEventListener('click', () => {
          state.activeEnemySlotTarget = idx;
          state.enemyPickerOpen = true;
          renderEnemySection();
          const inputEl = enemyCard.querySelector('#mlbb-coach-enemy-search');
          if (inputEl instanceof HTMLInputElement) {
            inputEl.focus();
          }
        });
        slot.appendChild(chooseBtn);
      }
      slotsRow.appendChild(slot);
    }
    enemyCard.appendChild(slotsRow);

    // Searchable Landscape Hero Picker List
    if (state.enemyPickerOpen) {
      const pickerBox = document.createElement('div');
      pickerBox.className = 'rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-surface-muted)] p-3.5 flex flex-col gap-3';

      const controlsRow = document.createElement('div');
      controlsRow.className = 'flex flex-col md:flex-row gap-2.5';

      const searchWrap = document.createElement('div');
      searchWrap.className = 'relative flex-1';
      const sIcon = document.createElement('span');
      sIcon.className = 'absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-secondary)] pointer-events-none';
      sIcon.appendChild(createIcon('search', 15));

      const eInput = document.createElement('input');
      eInput.id = 'mlbb-coach-enemy-search';
      eInput.type = 'search';
      eInput.value = state.enemyQuery;
      eInput.placeholder =
        state.enemyHeroes.length >= 5
          ? 'Maksimal 5 hero lawan sudah dipilih. Hapus salah satu slot untuk mengganti.'
          : 'Ketik nama hero lawan, role, atau lane (mis. Estes, Miya, Tigreal, Fanny)...';
      eInput.disabled = state.isLoadingCatalog;
      eInput.className = 'trove-input w-full pl-9 pr-3.5 py-2 rounded-xl text-xs font-bold';
      searchWrap.append(sIcon, eInput);

      const eRoleRow = document.createElement('div');
      eRoleRow.className = 'flex flex-wrap gap-1.5';
      ROLES.forEach((role) => {
        const b = document.createElement('button');
        b.type = 'button';
        const active = state.enemyRoleFilter === role;
        b.className = `px-2.5 py-1.5 rounded-lg border-2 border-[var(--border-ink)] text-[11px] font-extrabold cursor-pointer ${
          active
            ? 'bg-[var(--pop-blue)] text-[#111111]'
            : 'bg-[var(--bg-canvas)] text-[var(--text-primary)] hover:bg-[var(--bg-surface)]'
        }`;
        b.textContent = role === 'All' ? 'Semua' : role;
        b.addEventListener('click', () => {
          state.enemyRoleFilter = role;
          renderEnemyLandscapeCards();
          renderEnemySection();
        });
        eRoleRow.appendChild(b);
      });

      controlsRow.append(searchWrap, eRoleRow);
      pickerBox.appendChild(controlsRow);

      const landscapeGrid = document.createElement('div');
      landscapeGrid.className = 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-72 overflow-y-auto pr-1';
      pickerBox.appendChild(landscapeGrid);

      const renderEnemyLandscapeCards = () => {
        landscapeGrid.innerHTML = '';
        if (state.isLoadingCatalog) {
          const loadingP = document.createElement('p');
          loadingP.className = 'col-span-full text-xs font-semibold text-[var(--text-secondary)] py-3 text-center';
          loadingP.textContent = 'Memuat daftar hero...';
          landscapeGrid.appendChild(loadingP);
          return;
        }

        const q = state.enemyQuery.trim().toLowerCase();
        const list = state.heroes
          .filter((h) => h.slug !== state.selectedHeroSlug)
          .filter((h) => {
            const roleOk =
              state.enemyRoleFilter === 'All' ||
              h.roles.some((r) => r.toLowerCase() === state.enemyRoleFilter.toLowerCase());
            if (!roleOk) return false;
            if (!q) return true;
            return (
              h.name.toLowerCase().includes(q) ||
              h.slug.toLowerCase().includes(q) ||
              h.roles.some((r) => r.toLowerCase().includes(q)) ||
              h.lanes.some((l) => l.toLowerCase().includes(q)) ||
              (h.title || '').toLowerCase().includes(q)
            );
          });

        if (list.length === 0) {
          const empty = document.createElement('p');
          empty.className = 'col-span-full text-xs font-semibold text-[var(--text-secondary)] py-4 text-center';
          empty.textContent = 'Hero lawan tidak ditemukan dengan kata kunci tersebut.';
          landscapeGrid.appendChild(empty);
          return;
        }

        list.slice(0, 48).forEach((h) => {
          const alreadyAdded = state.enemyHeroes.includes(h.slug);
          const slotsFull = state.enemyHeroes.length >= 5;

          // Landscape Hero Card: [Portrait/Icon] + [Name, Title, Roles · Lanes] + [Add / Selected Button]
          const lCard = document.createElement('div');
          lCard.className = `rounded-xl border-2 border-[var(--border-ink)] p-2.5 flex items-center justify-between gap-3 transition-all ${
            alreadyAdded
              ? 'bg-[var(--pop-green)]/25 text-[var(--text-primary)]'
              : 'bg-[var(--bg-canvas)] text-[var(--text-primary)]'
          }`;

          const leftInfo = document.createElement('div');
          leftInfo.className = 'flex items-center gap-2.5 min-w-0 flex-1';
          leftInfo.appendChild(createSafeThumb(h.imagePortrait || h.imageIcon, h.name, h.name, 'w-12 h-12', 'rounded-xl'));

          const metaCol = document.createElement('div');
          metaCol.className = 'min-w-0 flex-1';
          const nm = document.createElement('p');
          nm.className = 'text-xs sm:text-sm font-black truncate leading-tight';
          nm.textContent = h.name;
          const titleEl = document.createElement('p');
          titleEl.className = 'text-[10px] font-bold text-[var(--text-secondary)] truncate mt-0.5';
          titleEl.textContent = `${h.roles.join(' / ')} · ${h.lanes.join(', ') || 'Fleksibel'}`;
          const specEl = document.createElement('p');
          specEl.className = 'text-[10px] font-medium text-[var(--text-muted)] truncate';
          specEl.textContent = h.specialties?.length ? h.specialties.join(' · ') : h.title || 'Hero MLBB';
          metaCol.append(nm, titleEl, specEl);
          leftInfo.appendChild(metaCol);

          const actionBtn = document.createElement('button');
          actionBtn.type = 'button';
          if (alreadyAdded) {
            actionBtn.className =
              'px-2.5 py-1.5 rounded-lg border-2 border-[var(--border-ink)] bg-[var(--pop-coral)] text-[#111111] text-[11px] font-black shrink-0 cursor-pointer';
            actionBtn.textContent = 'Hapus';
            actionBtn.addEventListener('click', () => {
              state.enemyHeroes = state.enemyHeroes.filter((s) => s !== h.slug);
              renderEnemySection();
            });
          } else {
            actionBtn.disabled = slotsFull;
            actionBtn.className = `px-3 py-1.5 rounded-lg border-2 border-[var(--border-ink)] text-[11px] font-black shrink-0 inline-flex items-center gap-1 ${
              slotsFull
                ? 'bg-[var(--bg-surface-muted)] text-[var(--text-secondary)] opacity-50 cursor-not-allowed'
                : 'bg-[var(--pop-green)] text-[#111111] hover:brightness-95 cursor-pointer'
            }`;
            actionBtn.append(createIcon('plus', 12), document.createTextNode('Add'));
            actionBtn.addEventListener('click', () => {
              if (state.enemyHeroes.length < 5 && !state.enemyHeroes.includes(h.slug)) {
                state.enemyHeroes.push(h.slug);
                state.activeEnemySlotTarget = null;
                renderEnemySection();
              }
            });
          }

          lCard.append(leftInfo, actionBtn);
          landscapeGrid.appendChild(lCard);
        });
      };

      eInput.addEventListener('input', (e) => {
        state.enemyQuery = e.target.value;
        renderEnemyLandscapeCards();
      });

      renderEnemyLandscapeCards();
      enemyCard.appendChild(pickerBox);
    }

    // Manual Enemy Characteristics Toggles
    const charBox = document.createElement('div');
    charBox.className = 'flex flex-col gap-2 pt-1';
    const charLabel = document.createElement('p');
    charLabel.className = 'text-xs font-extrabold text-[var(--text-primary)]';
    charLabel.textContent = 'Karakteristik Lawan Tambahan (opsional, atau saat data hero lawan belum lengkap):';
    const charGrid = document.createElement('div');
    charGrid.className = 'flex flex-wrap gap-1.5';
    ENEMY_CHARACTERISTIC_OPTIONS.forEach((opt) => {
      const selected = state.enemyCharacteristics.has(opt.id);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.setAttribute('aria-pressed', String(selected));
      btn.className = `px-3 py-1.5 rounded-lg border-2 border-[var(--border-ink)] text-[11px] font-extrabold cursor-pointer transition-colors ${
        selected
          ? 'bg-[var(--pop-coral)] text-[#111111]'
          : 'bg-[var(--bg-canvas)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-muted)]'
      }`;
      btn.textContent = opt.label;
      btn.addEventListener('click', () => {
        if (state.enemyCharacteristics.has(opt.id)) {
          state.enemyCharacteristics.delete(opt.id);
        } else {
          state.enemyCharacteristics.add(opt.id);
        }
        renderEnemySection();
      });
      charGrid.appendChild(btn);
    });
    charBox.append(charLabel, charGrid);
    enemyCard.appendChild(charBox);
  };

  const renderResults = () => {
    resultHost.innerHTML = '';

    if (state.isAnalyzing) {
      resultHost.appendChild(
        createSkeletonCard(`Menyusun 8 mode build & analisis situasional untuk ${state.selectedHeroDetail?.name || state.selectedHeroSlug}...`)
      );
      return;
    }

    if (state.analyzeError) {
      const err = document.createElement('div');
      err.className = 'trove-surface rounded-2xl p-5 flex items-center justify-between gap-3 bg-[var(--pop-coral)]/15';
      const p = document.createElement('p');
      p.className = 'text-sm font-bold text-[var(--text-primary)]';
      p.textContent = state.analyzeError;
      const retry = document.createElement('button');
      retry.type = 'button';
      retry.className = 'trove-btn px-4 py-2 rounded-xl bg-[var(--pop-yellow)] text-[#111111] text-xs font-black cursor-pointer';
      retry.textContent = 'Coba Lagi';
      retry.addEventListener('click', () => void runAnalyze());
      err.append(p, retry);
      resultHost.appendChild(err);
      return;
    }

    const rec = state.recommendation;
    if (!rec) {
      const empty = document.createElement('div');
      empty.className = 'trove-surface rounded-2xl p-6 text-center flex flex-col items-center gap-2';
      empty.appendChild(createIcon('lightbulb', 26));
      const t = document.createElement('p');
      t.className = 'text-sm font-black text-[var(--text-primary)]';
      t.textContent = 'Siap Menganalisis Build Anda';
      const sub = document.createElement('p');
      sub.className = 'text-xs font-semibold text-[var(--text-secondary)] max-w-xl';
      sub.textContent =
        'Klik tombol ANALISIS BUILD SAYA di atas. Hasil analisis akan terbagi rapi ke dalam bagian Saran Build, Penggantian Item, Analisis Lawan, serta Alternatif & Counter.';
      empty.append(t, sub);
      resultHost.appendChild(empty);
      return;
    }

    // Ringkasan cepat di atas tab hasil (Patch + Hero + Profil Lawan + Rekomendasi Mode)
    const quickSummary = document.createElement('div');
    quickSummary.className = 'trove-surface rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3';
    const qsLeft = document.createElement('div');
    const qsTitle = document.createElement('p');
    qsTitle.className = 'text-sm font-black text-[var(--text-primary)]';
    qsTitle.textContent = `${rec.hero.name} (${rec.lane} · ${rec.rank.toUpperCase()}) — Mode Disarankan: ${
      rec.modes[rec.recommendedMode]?.modeLabel || 'Standard'
    }`;
    const qsSub = document.createElement('p');
    qsSub.className = 'text-xs font-semibold text-[var(--text-secondary)] mt-0.5';
    qsSub.textContent = `Patch ${rec.metadata.gameVersion || 'Terkini'} · Lawan: ${rec.enemyAnalysis.dominantDamageProfile} · ${rec.replacements.length} saran penggantian item`;
    qsLeft.append(qsTitle, qsSub);
    quickSummary.appendChild(qsLeft);
    resultHost.appendChild(quickSummary);

    // Tab Navigasi Pecahan Hasil Analisis (4 Bagian Rapi)
    const sectionTabsBar = document.createElement('div');
    sectionTabsBar.className = 'grid grid-cols-2 lg:grid-cols-4 gap-2.5';
    sectionTabsBar.setAttribute('role', 'tablist');
    sectionTabsBar.setAttribute('aria-label', 'Bagian Hasil Analisis MLBB Coach');

    const sectionStage = document.createElement('div');
    sectionStage.className = 'flex flex-col gap-5';

    const renderActiveSection = () => {
      sectionTabsBar.innerHTML = '';
      RESULT_SECTIONS.forEach((sec) => {
        const active = state.activeResultSection === sec.id;
        let countLabel = '';
        if (sec.id === 'saran-build') countLabel = '8 Mode · 6 Slot';
        else if (sec.id === 'penggantian-item') countLabel = `${rec.replacements.length} Opsi`;
        else if (sec.id === 'analisis-lawan') countLabel = `${rec.enemyAnalysis.enemyCount} Hero`;
        else if (sec.id === 'alternatif-counter') countLabel = `${rec.alternativeBuilds?.length || 0} Meta`;

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.setAttribute('role', 'tab');
        btn.setAttribute('aria-selected', String(active));
        btn.className = `rounded-xl border-2 border-[var(--border-ink)] p-3 text-left flex items-center gap-2.5 cursor-pointer transition-all ${
          active
            ? 'bg-[var(--pop-yellow)] text-[#111111] shadow-[3px_3px_0_0_var(--shadow-ink)]'
            : 'bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-muted)]'
        }`;
        btn.appendChild(createIcon(sec.icon, 16, 'shrink-0'));
        const txt = document.createElement('div');
        txt.className = 'min-w-0';
        const l = document.createElement('p');
        l.className = 'text-xs sm:text-sm font-black truncate leading-tight';
        l.textContent = sec.label;
        const c = document.createElement('p');
        c.className = 'text-[10px] font-bold opacity-75 tabular-nums';
        c.textContent = countLabel;
        txt.append(l, c);
        btn.appendChild(txt);

        btn.addEventListener('click', () => {
          state.activeResultSection = sec.id;
          renderActiveSection();
        });
        sectionTabsBar.appendChild(btn);
      });

      sectionStage.innerHTML = '';

      if (state.activeResultSection === 'saran-build') {
        const buildSection = document.createElement('div');
        buildSection.className = 'trove-surface rounded-2xl p-5 flex flex-col gap-4 trove-fade-in';
        buildSection.appendChild(
          createSectionTitle(
            'layers',
            `Saran Build 6 Slot — ${rec.hero.name}`,
            `Lane: ${rec.lane} · Rank: ${rec.rank.toUpperCase()} · Patch ${rec.metadata.gameVersion || 'Terkini'} · Sumber: ${rec.metadata.source}`
          )
        );

        const modeTabsRow = document.createElement('div');
        modeTabsRow.className = 'grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2';
        modeTabsRow.setAttribute('role', 'tablist');

        const modeContentHost = document.createElement('div');
        modeContentHost.className = 'flex flex-col gap-4';

        const renderSelectedMode = () => {
          modeTabsRow.innerHTML = '';
          rec.modeOrder.forEach((modeId) => {
            const modeObj = rec.modes[modeId];
            if (!modeObj) return;
            const active = state.activeBuildMode === modeId;
            const isRec = rec.recommendedMode === modeId;
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.setAttribute('role', 'tab');
            btn.setAttribute('aria-selected', String(active));
            btn.className = `px-2.5 py-2.5 rounded-xl border-2 border-[var(--border-ink)] text-left cursor-pointer transition-all flex flex-col justify-between min-h-[54px] ${
              active
                ? 'bg-[var(--pop-yellow)] text-[#111111] shadow-[2px_2px_0_0_var(--shadow-ink)]'
                : 'bg-[var(--bg-canvas)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-muted)]'
            }`;
            const lbl = document.createElement('span');
            lbl.className = 'text-xs font-black leading-tight';
            lbl.textContent = modeObj.modeLabel;
            btn.appendChild(lbl);
            if (isRec) {
              const recTxt = document.createElement('span');
              recTxt.className = 'text-[10px] font-extrabold underline mt-0.5';
              recTxt.textContent = 'Disarankan';
              btn.appendChild(recTxt);
            }
            btn.addEventListener('click', () => {
              state.activeBuildMode = modeId;
              renderSelectedMode();
            });
            modeTabsRow.appendChild(btn);
          });

          modeContentHost.innerHTML = '';
          const activeMode = rec.modes[state.activeBuildMode] || rec.modes.standard;
          if (!activeMode) return;

          const summaryBar = document.createElement('div');
          summaryBar.className = 'rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-canvas)] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2';
          const desc = document.createElement('p');
          desc.className = 'text-xs font-bold text-[var(--text-primary)]';
          desc.textContent = activeMode.modeDescription;
          const goldMeta = document.createElement('p');
          goldMeta.className = 'text-xs font-black text-[var(--text-primary)] tabular-nums shrink-0';
          const usagePart =
            activeMode.usageBasis?.winRate !== null && activeMode.usageBasis?.winRate !== undefined
              ? `WR Meta: ${activeMode.usageBasis.winRate}% · `
              : '';
          goldMeta.textContent = `${usagePart}Total Harga: ${formatGold(activeMode.totalGold)}`;
          summaryBar.append(desc, goldMeta);
          modeContentHost.appendChild(summaryBar);

          if (activeMode.roleNote) {
            const rn = document.createElement('div');
            rn.className = 'rounded-xl border-2 border-[var(--border-ink)] bg-[var(--pop-blue)]/20 p-3 text-xs font-bold text-[var(--text-primary)]';
            rn.textContent = activeMode.roleNote;
            modeContentHost.appendChild(rn);
          }

          const itemsGrid = document.createElement('div');
          itemsGrid.className = 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3';
          activeMode.items.forEach((item) => {
            const card = document.createElement('div');
            card.className = 'rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-canvas)] p-3.5 flex flex-col gap-2.5';

            const top = document.createElement('div');
            top.className = 'flex items-start gap-3';
            top.appendChild(createSafeThumb(item.image, item.name, item.name, 'w-12 h-12', 'rounded-xl'));

            const headTxt = document.createElement('div');
            headTxt.className = 'min-w-0 flex-1';
            const orderPrice = document.createElement('p');
            orderPrice.className = 'text-[11px] font-extrabold text-[var(--text-secondary)] tabular-nums';
            orderPrice.textContent = `Urutan #${item.order} · ${item.category} · ${formatGold(item.price)}${item.isCoreFromUsage ? ' · Inti Meta' : ''}`;
            const nameEl = document.createElement('h4');
            nameEl.className = 'text-sm font-black text-[var(--text-primary)] leading-tight mt-0.5';
            nameEl.textContent = item.name;
            headTxt.append(orderPrice, nameEl);
            top.appendChild(headTxt);
            card.appendChild(top);

            if (item.bonus || item.unique) {
              const statEl = document.createElement('p');
              statEl.className = 'text-xs font-bold text-[var(--text-primary)] leading-snug';
              statEl.textContent = [item.bonus, item.unique].filter(Boolean).join(' · ');
              card.appendChild(statEl);
            }

            if (item.passive || item.active) {
              const passEl = document.createElement('p');
              passEl.className = 'text-[11px] text-[var(--text-secondary)] leading-relaxed';
              passEl.textContent = [item.passive, item.active].filter(Boolean).join(' ');
              card.appendChild(passEl);
            }

            const reasonEl = document.createElement('p');
            reasonEl.className = 'text-[11px] font-bold text-[var(--text-primary)] bg-[var(--bg-surface-muted)] rounded-lg p-2 mt-auto';
            reasonEl.textContent = `Alasan: ${item.reason}`;
            card.appendChild(reasonEl);

            itemsGrid.appendChild(card);
          });
          modeContentHost.appendChild(itemsGrid);

          const loadOutGrid = document.createElement('div');
          loadOutGrid.className = 'grid grid-cols-1 md:grid-cols-2 gap-3';

          if (activeMode.emblem) {
            const embCard = document.createElement('div');
            embCard.className = 'rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-canvas)] p-4 flex flex-col gap-2.5';
            const top = document.createElement('div');
            top.className = 'flex items-center gap-3';
            top.appendChild(createSafeThumb(activeMode.emblem.image, activeMode.emblem.name, activeMode.emblem.role, 'w-12 h-12', 'rounded-xl'));
            const txt = document.createElement('div');
            const lbl = document.createElement('p');
            lbl.className = 'text-[11px] font-extrabold text-[var(--text-secondary)]';
            lbl.textContent = 'Emblem Utama & 3 Talent';
            const nm = document.createElement('h4');
            nm.className = 'text-sm font-black text-[var(--text-primary)]';
            nm.textContent = activeMode.emblem.name;
            txt.append(lbl, nm);
            top.appendChild(txt);

            const talentsP = document.createElement('p');
            talentsP.className = 'text-xs font-extrabold text-[var(--text-primary)]';
            talentsP.textContent = `Talents: ${activeMode.talents.join(' → ')}`;

            const reasonP = document.createElement('p');
            reasonP.className = 'text-xs text-[var(--text-secondary)]';
            reasonP.textContent = activeMode.emblem.reason;

            embCard.append(top, talentsP, reasonP);
            loadOutGrid.appendChild(embCard);
          }

          if (activeMode.spell) {
            const splCard = document.createElement('div');
            splCard.className = 'rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-canvas)] p-4 flex flex-col gap-2.5';
            const top = document.createElement('div');
            top.className = 'flex items-center gap-3';
            top.appendChild(createSafeThumb(activeMode.spell.image, activeMode.spell.name, activeMode.spell.name, 'w-12 h-12', 'rounded-xl'));
            const txt = document.createElement('div');
            const lbl = document.createElement('p');
            lbl.className = 'text-[11px] font-extrabold text-[var(--text-secondary)] tabular-nums';
            lbl.textContent = `Battle Spell${activeMode.spell.cooldown ? ` · CD ${activeMode.spell.cooldown}d` : ''}`;
            const nm = document.createElement('h4');
            nm.className = 'text-sm font-black text-[var(--text-primary)]';
            nm.textContent = activeMode.spell.name;
            txt.append(lbl, nm);
            top.appendChild(txt);

            const reasonP = document.createElement('p');
            reasonP.className = 'text-xs font-semibold text-[var(--text-primary)]';
            reasonP.textContent = rec.spellSuggestion?.reason || activeMode.spell.reason;
            splCard.appendChild(top, reasonP);

            if (rec.spellSuggestion?.alternative) {
              const altP = document.createElement('p');
              altP.className = 'text-[11px] text-[var(--text-secondary)]';
              altP.textContent = `Alternatif: ${rec.spellSuggestion.alternative.name} — ${rec.spellSuggestion.alternativeReason || ''}`;
              splCard.appendChild(altP);
            }
            loadOutGrid.appendChild(splCard);
          }
          modeContentHost.appendChild(loadOutGrid);
        };

        renderSelectedMode();
        buildSection.append(modeTabsRow, modeContentHost);
        sectionStage.appendChild(buildSection);
      } else if (state.activeResultSection === 'penggantian-item') {
        const replaceSection = document.createElement('div');
        replaceSection.className = 'trove-surface rounded-2xl p-5 flex flex-col gap-4 trove-fade-in';
        replaceSection.appendChild(
          createSectionTitle(
            'refresh',
            'Penggantian Item Situasional (Sebelum → Pengganti)',
            'Penyesuaian spesifik terhadap komposisi lawan dan gaya bermain Anda.'
          )
        );

        const replaceList = document.createElement('div');
        replaceList.className = 'flex flex-col gap-3';
        rec.replacements.forEach((rep) => {
          const card = document.createElement('div');
          card.className = 'rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-canvas)] p-4 flex flex-col gap-3';

          const compareRow = document.createElement('div');
          compareRow.className = 'grid grid-cols-1 md:grid-cols-[1fr_auto_1fr] items-center gap-3';

          const makeItemMini = (label, itemObj, bgClass) => {
            const box = document.createElement('div');
            box.className = `rounded-xl border-2 border-[var(--border-ink)] ${bgClass} p-3 flex items-center gap-3`;
            box.appendChild(createSafeThumb(itemObj.image, itemObj.name, itemObj.name, 'w-11 h-11', 'rounded-lg'));
            const txt = document.createElement('div');
            txt.className = 'min-w-0';
            const tag = document.createElement('p');
            tag.className = 'text-[10px] font-black uppercase tracking-wide opacity-80 tabular-nums';
            tag.textContent = `${label} · Slot #${rep.slotOrder}`;
            const nm = document.createElement('p');
            nm.className = 'text-sm font-black truncate';
            nm.textContent = itemObj.name;
            const pr = document.createElement('p');
            pr.className = 'text-[11px] font-bold opacity-80 tabular-nums';
            pr.textContent = formatGold(itemObj.price);
            txt.append(tag, nm, pr);
            box.appendChild(txt);
            return box;
          };

          const arrowBox = document.createElement('div');
          arrowBox.className = 'flex items-center justify-center';
          const arrowCircle = document.createElement('span');
          arrowCircle.className = 'w-9 h-9 rounded-full border-2 border-[var(--border-ink)] bg-[var(--pop-yellow)] text-[#111111] flex items-center justify-center';
          arrowCircle.appendChild(createIcon('arrowRight', 16));
          arrowBox.appendChild(arrowCircle);

          compareRow.append(
            makeItemMini('ITEM SEBELUM', rep.beforeItem, 'bg-[var(--bg-surface-muted)] text-[var(--text-primary)]'),
            arrowBox,
            makeItemMini('ITEM PENGGANTI', rep.afterItem, 'bg-[var(--pop-green)] text-[#111111]')
          );
          card.appendChild(compareRow);

          const infoGrid = document.createElement('div');
          infoGrid.className = 'grid grid-cols-1 md:grid-cols-2 gap-2.5 text-xs';

          const makeDetailCell = (heading, textVal) => {
            const d = document.createElement('div');
            d.className = 'rounded-lg bg-[var(--bg-surface-muted)] p-2.5';
            const h = document.createElement('p');
            h.className = 'text-[11px] font-black text-[var(--text-primary)]';
            h.textContent = heading;
            const p = document.createElement('p');
            p.className = 'text-xs text-[var(--text-secondary)] mt-0.5 leading-relaxed';
            p.textContent = textVal;
            d.append(h, p);
            return d;
          };

          infoGrid.append(
            makeDetailCell(`Kondisi (${rep.priority.toUpperCase()})`, rep.condition),
            makeDetailCell('Waktu Pembelian', rep.whenToBuy),
            makeDetailCell('Efek Item Pengganti', rep.replacementEffect),
            makeDetailCell('Keuntungan & Pengorbanan', rep.benefitsAndTradeoffs)
          );
          card.appendChild(infoGrid);
          replaceList.appendChild(card);
        });
        replaceSection.appendChild(replaceList);
        sectionStage.appendChild(replaceSection);
      } else if (state.activeResultSection === 'analisis-lawan') {
        const enemySection = document.createElement('div');
        enemySection.className = 'trove-surface rounded-2xl p-5 flex flex-col gap-4 trove-fade-in';
        enemySection.appendChild(
          createSectionTitle(
            'activity',
            'Analisis Komposisi Lawan',
            `Profil Damage Dominan: ${rec.enemyAnalysis.dominantDamageProfile} · Gaya Main: ${rec.playstyleLabel}`
          )
        );

        if (rec.enemyAnalysis.incompleteMessage) {
          const notice = document.createElement('div');
          notice.className = 'rounded-xl border-2 border-[var(--border-ink)] bg-[var(--pop-yellow)]/25 p-3 text-xs font-bold text-[var(--text-primary)]';
          notice.textContent = rec.enemyAnalysis.incompleteMessage;
          enemySection.appendChild(notice);
        }

        if (rec.enemyAnalysis.heroes.length > 0) {
          const eHeroRow = document.createElement('div');
          eHeroRow.className = 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5';
          rec.enemyAnalysis.heroes.forEach((eh) => {
            const card = document.createElement('div');
            card.className = 'rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-canvas)] p-3 flex flex-col gap-1.5';
            const top = document.createElement('div');
            top.className = 'flex items-center gap-2.5';
            top.appendChild(createSafeThumb(eh.imageIcon, eh.name, eh.name, 'w-9 h-9', 'rounded-lg'));
            const info = document.createElement('div');
            info.className = 'min-w-0';
            const nm = document.createElement('p');
            nm.className = 'text-xs font-black truncate';
            nm.textContent = eh.name;
            const meta = document.createElement('p');
            meta.className = 'text-[10px] font-bold text-[var(--text-secondary)] truncate';
            meta.textContent = `${eh.roles.join('/')} · ${eh.damageType || 'Tipe ?'} · Ancaman ${eh.threatLevel}`;
            info.append(nm, meta);
            top.appendChild(info);
            card.appendChild(top);

            const reasons = document.createElement('p');
            reasons.className = 'text-[11px] font-semibold text-[var(--text-secondary)] leading-snug';
            reasons.textContent = eh.threatReasons.join(' · ') || 'Data skill dasar';
            card.appendChild(reasons);
            eHeroRow.appendChild(card);
          });
          enemySection.appendChild(eHeroRow);
        }

        const metricsGrid = document.createElement('div');
        metricsGrid.className = 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3';
        METRIC_LABELS.forEach((m) => {
          const val = rec.enemyAnalysis.metrics[m.key] ?? 0;
          const cell = document.createElement('div');
          cell.className = 'rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-canvas)] p-2.5 flex flex-col gap-1.5';
          const top = document.createElement('div');
          top.className = 'flex items-center justify-between gap-2 text-[11px] font-extrabold';
          const lbl = document.createElement('span');
          lbl.textContent = m.label;
          const num = document.createElement('span');
          num.className = 'tabular-nums';
          num.textContent = `${val}/100`;
          top.append(lbl, num);

          const track = document.createElement('div');
          track.className = 'w-full h-2 rounded-full border border-[var(--border-ink)] bg-[var(--bg-surface-muted)] overflow-hidden';
          const fill = document.createElement('div');
          fill.className = `h-full ${
            val >= 65 ? 'bg-[var(--pop-coral)]' : val >= 35 ? 'bg-[var(--pop-yellow)]' : 'bg-[var(--pop-green)]'
          }`;
          fill.style.width = `${Math.max(4, val)}%`;
          track.appendChild(fill);
          cell.append(top, track);
          metricsGrid.appendChild(cell);
        });
        enemySection.appendChild(metricsGrid);

        if (rec.enemyAnalysis.topThreats.length > 0) {
          const threatList = document.createElement('div');
          threatList.className = 'grid grid-cols-1 md:grid-cols-2 gap-2.5';
          rec.enemyAnalysis.topThreats.forEach((t) => {
            const box = document.createElement('div');
            box.className = 'rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-surface-muted)] p-3';
            const title = document.createElement('p');
            title.className = 'text-xs font-black text-[var(--text-primary)]';
            title.textContent = `[${t.severity.toUpperCase()}] ${t.label}`;
            const detail = document.createElement('p');
            detail.className = 'text-xs font-semibold text-[var(--text-secondary)] mt-1 leading-relaxed';
            detail.textContent = t.detail;
            box.append(title, detail);
            threatList.appendChild(box);
          });
          enemySection.appendChild(threatList);
        }
        sectionStage.appendChild(enemySection);
      } else {
        const extraGrid = document.createElement('div');
        extraGrid.className = 'grid grid-cols-1 lg:grid-cols-2 gap-5 trove-fade-in';

        if (rec.alternativeBuilds && rec.alternativeBuilds.length > 0) {
          const altCard = document.createElement('div');
          altCard.className = 'trove-surface rounded-2xl p-5 flex flex-col gap-3';
          altCard.appendChild(createSectionTitle('copy', 'Varian Build Alternatif (Data Meta)', 'Opsi kombinasi inti berdasarkan lane & rank.'));
          rec.alternativeBuilds.forEach((ab, i) => {
            const box = document.createElement('div');
            box.className = 'rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-canvas)] p-3 flex flex-col gap-2';
            const top = document.createElement('p');
            top.className = 'text-xs font-black tabular-nums';
            top.textContent = `Opsi #${i + 1} · ${ab.lane} (${ab.rank.toUpperCase()}) · Emblem ${ab.emblem} · Spell ${ab.spell}${
              ab.winRate !== null ? ` · WR ${ab.winRate}%` : ''
            }`;
            const row = document.createElement('div');
            row.className = 'flex flex-wrap gap-2';
            ab.items.forEach((it) => {
              const chip = document.createElement('div');
              chip.className = 'flex items-center gap-1.5 text-[11px] font-bold';
              chip.appendChild(createSafeThumb(it.image, it.name, it.name, 'w-7 h-7', 'rounded-md'));
              const nm = document.createElement('span');
              nm.textContent = it.name;
              chip.appendChild(nm);
              row.appendChild(chip);
            });
            box.append(top, row);
            altCard.appendChild(box);
          });
          extraGrid.appendChild(altCard);
        }

        if (rec.counters) {
          const cntCard = document.createElement('div');
          cntCard.className = 'trove-surface rounded-2xl p-5 flex flex-col gap-3';
          cntCard.appendChild(
            createSectionTitle(
              'barChart',
              `Matchup Counter ${rec.hero.name}`,
              rec.counters.winRate !== null
                ? `Win Rate hero pada rank ${rec.counters.rank.toUpperCase()}: ${rec.counters.winRate}%`
                : `Data matchup pada rank ${rec.counters.rank.toUpperCase()}`
            )
          );

          const makeCounterGroup = (title, list) => {
            const box = document.createElement('div');
            box.className = 'rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-canvas)] p-3 flex flex-col gap-2';
            const h = document.createElement('p');
            h.className = 'text-xs font-black text-[var(--text-primary)]';
            h.textContent = title;
            box.appendChild(h);
            if (!list || list.length === 0) {
              const empty = document.createElement('p');
              empty.className = 'text-[11px] text-[var(--text-secondary)]';
              empty.textContent = 'Belum ada data matchup tercatat.';
              box.appendChild(empty);
            } else {
              const row = document.createElement('div');
              row.className = 'flex flex-wrap gap-2.5';
              list.slice(0, 5).forEach((c) => {
                const item = document.createElement('div');
                item.className = 'flex items-center gap-1.5 text-[11px] font-bold tabular-nums';
                item.appendChild(createSafeThumb(c.imageIcon, c.name, c.name, 'w-7 h-7', 'rounded-md'));
                const lbl = document.createElement('span');
                lbl.textContent = `${c.name}${c.advantage !== null ? ` (${c.advantage > 0 ? '+' : ''}${c.advantage}%)` : ''}`;
                item.appendChild(lbl);
                row.appendChild(item);
              });
              box.appendChild(row);
            }
            return box;
          };

          cntCard.append(
            makeCounterGroup('Kuat Melawan', rec.counters.strongAgainst),
            makeCounterGroup('Perlu Waspada Terhadap', rec.counters.weakAgainst)
          );
          extraGrid.appendChild(cntCard);
        }

        sectionStage.appendChild(extraGrid);
      }
    };

    renderActiveSection();
    resultHost.append(sectionTabsBar, sectionStage);
  };

  const runAnalyze = async () => {
    if (!state.selectedHeroSlug || state.isAnalyzing) return;
    if (abortCtrl) abortCtrl.abort();
    abortCtrl = new AbortController();

    state.isAnalyzing = true;
    state.analyzeError = '';
    syncAnalyzeBtn();
    renderResults();

    try {
      const res = await fetch('/api/mlbb-coach/recommend', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          hero: state.selectedHeroSlug,
          lane: state.lane,
          rank: state.rank,
          preferredPlaystyle: state.playstyle,
          enemyHeroes: state.enemyHeroes,
          enemyCharacteristics: Array.from(state.enemyCharacteristics),
        }),
        signal: abortCtrl.signal,
      });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        throw new Error(json?.error || 'Gagal menyusun analisis build.');
      }
      state.recommendation = json;
      state.activeBuildMode = json.recommendedMode || 'standard';
      state.activeResultSection = 'saran-build';
      state.patch = json.metadata?.patch || state.patch;
      state.sources = json.metadata?.sources || state.sources;
      renderFreshnessBar();
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') return;
      state.analyzeError = err instanceof Error ? err.message : 'Terjadi kesalahan saat menganalisis build.';
      showToast?.(state.analyzeError, 'error');
    } finally {
      state.isAnalyzing = false;
      syncAnalyzeBtn();
      renderResults();
    }
  };

  analyzeBtn.addEventListener('click', () => {
    void runAnalyze();
  });

  const loadInitialCatalog = async () => {
    state.isLoadingCatalog = true;
    state.catalogError = '';
    renderHeroSection();
    renderEnemySection();
    syncAnalyzeBtn();

    try {
      const [heroesRes, patchRes] = await Promise.all([
        fetch('/api/mlbb-coach/heroes').then((r) => r.json()),
        fetch('/api/mlbb-coach/patch?refresh=1').then((r) => r.json()),
      ]);
      if (!heroesRes?.success || !Array.isArray(heroesRes.heroes)) {
        throw new Error(heroesRes?.error || 'Gagal mengambil daftar hero MLBB.');
      }
      state.heroes = heroesRes.heroes;
      state.patch = patchRes?.patch || null;
      state.sources = patchRes?.sources || null;

      if (state.heroes.length > 0 && !state.selectedHeroSlug) {
        const defaultHero = state.heroes.find((h) => h.slug === 'tigreal') || state.heroes[0];
        state.selectedHeroSlug = defaultHero.slug;
        state.lane = defaultHero.lanes?.[0] || 'Roam';
        void loadHeroDetail(defaultHero.slug);
      }
    } catch (err) {
      state.catalogError = err instanceof Error ? err.message : 'Gagal memuat katalog MLBB Coach.';
    } finally {
      state.isLoadingCatalog = false;
      renderFreshnessBar();
      renderHeroSection();
      renderEnemySection();
      syncAnalyzeBtn();
    }
  };

  renderFreshnessBar();
  syncAnalyzeBtn();
  renderResults();
  void loadInitialCatalog();

  return root;
}
