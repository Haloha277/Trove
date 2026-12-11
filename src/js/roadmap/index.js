import { createIcon } from '../icons.js';
import { createDropdown } from '../dropdown.js';
import { fetchRoadmaps } from './api.js';

const CATEGORY_ACCENTS = [
  'bg-[var(--pop-yellow)] text-[#111111]',
  'bg-[var(--pop-green)] text-[#111111]',
  'bg-[var(--pop-violet)] text-[#111111]',
  'bg-[var(--pop-coral)] text-[#111111]',
  'bg-[var(--pop-butter)] text-[#111111]',
];

function isSafeHttpUrl(url) {
  if (!url || typeof url !== 'string') return false;
  try {
    const parsed = new URL(url.trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function getLevelBadgeClass(levelText) {
  const lower = String(levelText || '').toLowerCase();
  if (lower.includes('advanced')) {
    return 'bg-[var(--pop-coral)] text-[#111111]';
  }
  if (lower.includes('intermediate')) {
    return 'bg-[var(--pop-yellow)] text-[#111111]';
  }
  return 'bg-[var(--pop-green)] text-[#111111]';
}

function formatResourceType(type) {
  const t = String(type || '').trim().toLowerCase();
  const map = {
    documentation: 'Dokumentasi',
    docs: 'Dokumentasi',
    guide: 'Panduan',
    tutorial: 'Tutorial',
    course: 'Kursus',
    video: 'Video',
    book: 'Buku',
    article: 'Artikel',
    reference: 'Referensi',
    interactive: 'Interaktif',
  };
  return map[t] || (t ? t.charAt(0).toUpperCase() + t.slice(1) : 'Sumber');
}

function countTopicsInRoadmap(roadmap) {
  const phases = Array.isArray(roadmap?.phases) ? roadmap.phases : [];
  return phases.reduce(
    (sum, phase) => sum + (Array.isArray(phase?.topics) ? phase.topics.length : 0),
    0
  );
}

function matchesSearch(roadmap, category, query) {
  if (!query) return true;
  const q = query.toLowerCase();
  if (String(roadmap.title || '').toLowerCase().includes(q)) return true;
  if (String(roadmap.summary || '').toLowerCase().includes(q)) return true;
  if (String(roadmap.level || '').toLowerCase().includes(q)) return true;
  if (category) {
    if (String(category.name || '').toLowerCase().includes(q)) return true;
    if (String(category.description || '').toLowerCase().includes(q)) return true;
  }
  const phases = Array.isArray(roadmap.phases) ? roadmap.phases : [];
  return phases.some((phase) => {
    if (String(phase.title || '').toLowerCase().includes(q)) return true;
    const topics = Array.isArray(phase.topics) ? phase.topics : [];
    return topics.some(
      (topic) =>
        String(topic.title || '').toLowerCase().includes(q) ||
        String(topic.description || '').toLowerCase().includes(q)
    );
  });
}

export function renderRoadmapTool({ initialParams } = {}) {
  const root = document.createElement('div');
  root.className = 'flex flex-col gap-5 trove-fade-in';

  const state = {
    loading: true,
    error: null,
    catalog: null,
    searchQuery: '',
    selectedCategory: 'all',
    selectedRoadmapId: initialParams?.get?.('roadmap') || null,
  };

  let controller = new AbortController();

  const bodyHost = document.createElement('div');
  bodyHost.className = 'flex flex-col gap-5';

  async function loadCatalog(force = false) {
    controller.abort();
    controller = new AbortController();
    state.loading = true;
    state.error = null;
    render();

    try {
      const data = await fetchRoadmaps({ force, signal: controller.signal });
      state.catalog = data;
      // Jika parameter ?roadmap=... tidak ada di katalog, tampilkan daftar utama
      if (
        state.selectedRoadmapId &&
        !data.roadmaps.some((r) => r.id === state.selectedRoadmapId)
      ) {
        state.selectedRoadmapId = null;
      }
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') return;
      state.error =
        err instanceof Error ? err.message : 'Gagal memuat daftar roadmap.';
    } finally {
      state.loading = false;
      render();
    }
  }

  function renderLoadingSkeleton() {
    const wrap = document.createElement('div');
    wrap.className = 'flex flex-col gap-5';
    wrap.setAttribute('role', 'status');
    wrap.setAttribute('aria-label', 'Memuat direktori roadmap...');

    const bar = document.createElement('div');
    bar.className = 'trove-surface-sm rounded-2xl p-4 sm:p-5 h-20 trove-skeleton';
    wrap.appendChild(bar);

    const grid = document.createElement('div');
    grid.className = 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4';
    for (let i = 0; i < 6; i += 1) {
      const card = document.createElement('div');
      card.className = 'trove-surface-sm rounded-2xl p-5 h-44 trove-skeleton';
      grid.appendChild(card);
    }
    wrap.appendChild(grid);
    return wrap;
  }

  function renderErrorState() {
    const box = document.createElement('div');
    box.className =
      'trove-surface-sm rounded-2xl p-6 sm:p-8 flex flex-col items-center text-center gap-3.5';

    const iconWrap = document.createElement('div');
    iconWrap.className =
      'w-12 h-12 rounded-xl border-2 border-[var(--border-ink)] bg-[var(--pop-coral)] text-[#111111] flex items-center justify-center shadow-[3px_3px_0_0_var(--shadow-ink)]';
    iconWrap.appendChild(createIcon('alert', 24));

    const h3 = document.createElement('h3');
    h3.className = 'text-base sm:text-lg font-extrabold text-[var(--text-primary)]';
    h3.textContent = 'Gagal Memuat Katalog Roadmap';

    const p = document.createElement('p');
    p.className = 'text-xs sm:text-sm font-medium text-[var(--text-secondary)] max-w-md';
    p.textContent =
      state.error || 'Terjadi kendala saat mengambil data dari Trove Roadmap API.';

    const retryBtn = document.createElement('button');
    retryBtn.type = 'button';
    retryBtn.className = 'trove-btn trove-btn-primary text-xs sm:text-sm';
    retryBtn.appendChild(createIcon('refresh', 16));
    const lbl = document.createElement('span');
    lbl.textContent = 'Coba Lagi';
    retryBtn.appendChild(lbl);
    retryBtn.addEventListener('click', () => loadCatalog(true));

    box.append(iconWrap, h3, p, retryBtn);
    return box;
  }

  function renderMainDirectory() {
    const catalog = state.catalog;
    const categories = Array.isArray(catalog?.categories) ? catalog.categories : [];
    const roadmaps = Array.isArray(catalog?.roadmaps) ? catalog.roadmaps : [];

    const categoryMap = new Map(categories.map((cat, idx) => [cat.id, { ...cat, idx }]));

    const wrap = document.createElement('div');
    wrap.className = 'flex flex-col gap-5';

    // === Control Bar: Pencarian + Filter Kategori ===
    const filterCard = document.createElement('div');
    filterCard.className = 'trove-surface-sm rounded-2xl p-4 sm:p-5 flex flex-col gap-3.5';

    const filterForm = document.createElement('form');
    filterForm.className = 'grid grid-cols-1 md:grid-cols-[minmax(0,1fr)_260px_auto] gap-3 items-stretch';
    filterForm.addEventListener('submit', (e) => e.preventDefault());

    // Input Pencarian
    const searchWrap = document.createElement('div');
    searchWrap.className = 'relative';
    const searchIcon = document.createElement('span');
    searchIcon.className =
      'pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)]';
    searchIcon.appendChild(createIcon('search', 17));

    const searchInput = document.createElement('input');
    searchInput.type = 'search';
    searchInput.className = 'trove-input pl-10';
    searchInput.placeholder =
      'Cari roadmap, bidang keahlian, atau topik (mis. Python, UI/UX, Matematika)...';
    searchInput.value = state.searchQuery;
    searchInput.setAttribute('aria-label', 'Cari roadmap');

    searchWrap.append(searchIcon, searchInput);

    // Filter Kategori (Trove Dropdown)
    const catDropWrap = document.createElement('div');
    const catDropdown = createDropdown({
      ariaLabel: 'Filter kategori pembelajaran',
      value: state.selectedCategory,
      options: [
        { value: 'all', label: `Semua Kategori (${roadmaps.length})` },
        ...categories.map((c) => {
          const cnt = roadmaps.filter((r) => r.categoryId === c.id).length;
          return {
            value: c.id,
            label: `${c.name} (${cnt})`,
          };
        }),
      ],
      onChange: (val) => {
        state.selectedCategory = val;
        renderGroups();
      },
    });
    catDropWrap.appendChild(catDropdown);

    // Tombol Reset Filter
    const resetBtn = document.createElement('button');
    resetBtn.type = 'button';
    resetBtn.className = 'trove-btn trove-btn-secondary text-xs sm:text-sm shrink-0';
    resetBtn.appendChild(createIcon('x', 15));
    const resetLbl = document.createElement('span');
    resetLbl.textContent = 'Reset';
    resetBtn.appendChild(resetLbl);

    filterForm.append(searchWrap, catDropWrap, resetBtn);

    // Ringkasan Katalog
    const metaRow = document.createElement('div');
    metaRow.className =
      'flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-[var(--text-secondary)]';
    const countText = document.createElement('span');
    const sourceInfo = document.createElement('span');
    sourceInfo.className = 'font-mono text-[11px] text-[var(--text-muted)]';
    sourceInfo.textContent = catalog?.lastReviewed
      ? `${categories.length} kategori · ${roadmaps.length} roadmap · Diperbarui ${catalog.lastReviewed}`
      : `${categories.length} kategori · ${roadmaps.length} roadmap`;
    metaRow.append(countText, sourceInfo);

    filterCard.append(filterForm, metaRow);
    wrap.appendChild(filterCard);

    const groupsHost = document.createElement('div');
    groupsHost.className = 'flex flex-col gap-6';
    wrap.appendChild(groupsHost);

    function syncResetVisibility() {
      const hasFilter =
        Boolean(state.searchQuery.trim()) || state.selectedCategory !== 'all';
      resetBtn.disabled = !hasFilter;
      resetBtn.classList.toggle('opacity-50', !hasFilter);
    }

    function renderGroups() {
      groupsHost.innerHTML = '';
      syncResetVisibility();

      const q = state.searchQuery.trim();
      const filteredRoadmaps = roadmaps.filter((r) => {
        if (state.selectedCategory !== 'all' && r.categoryId !== state.selectedCategory) {
          return false;
        }
        const cat = categoryMap.get(r.categoryId);
        return matchesSearch(r, cat, q);
      });

      countText.textContent =
        q || state.selectedCategory !== 'all'
          ? `Menampilkan ${filteredRoadmaps.length} dari ${roadmaps.length} roadmap`
          : `Menampilkan ${roadmaps.length} roadmap dalam ${categories.length} kategori`;

      if (filteredRoadmaps.length === 0) {
        const empty = document.createElement('div');
        empty.className =
          'trove-surface-sm rounded-2xl p-8 text-center flex flex-col items-center gap-3';
        const iconBox = document.createElement('div');
        iconBox.className =
          'w-12 h-12 rounded-xl border-2 border-[var(--border-ink)] bg-[var(--pop-butter)] text-[#111111] flex items-center justify-center shadow-[3px_3px_0_0_var(--shadow-ink)]';
        iconBox.appendChild(createIcon('search', 22));

        const h3 = document.createElement('h3');
        h3.className = 'text-base sm:text-lg font-extrabold text-[var(--text-primary)]';
        h3.textContent = 'Roadmap Tidak Ditemukan';

        const desc = document.createElement('p');
        desc.className = 'text-xs sm:text-sm font-medium text-[var(--text-secondary)] max-w-md';
        desc.textContent = q
          ? `Tidak ada roadmap yang cocok dengan "${q}" pada filter kategori saat ini.`
          : 'Tidak ada roadmap pada kategori yang dipilih.';

        const clrBtn = document.createElement('button');
        clrBtn.type = 'button';
        clrBtn.className = 'trove-btn trove-btn-primary text-xs sm:text-sm';
        clrBtn.textContent = 'Tampilkan Semua Roadmap';
        clrBtn.addEventListener('click', () => {
          state.searchQuery = '';
          state.selectedCategory = 'all';
          render();
        });

        empty.append(iconBox, h3, desc, clrBtn);
        groupsHost.appendChild(empty);
        return;
      }

      // Kelompokkan roadmap berdasarkan urutan kategori dari API
      const activeCategories = categories.filter((c) =>
        filteredRoadmaps.some((r) => r.categoryId === c.id)
      );

      // Tangani jika ada roadmap yang categoryId-nya tidak terdaftar di categories
      const knownCatIds = new Set(categories.map((c) => c.id));
      const uncategorized = filteredRoadmaps.filter((r) => !knownCatIds.has(r.categoryId));

      const sections = activeCategories.map((cat, idx) => ({
        cat,
        idx: categoryMap.get(cat.id)?.idx ?? idx,
        items: filteredRoadmaps.filter((r) => r.categoryId === cat.id),
      }));

      if (uncategorized.length > 0) {
        sections.push({
          cat: { id: 'other', name: 'Lainnya', description: '' },
          idx: sections.length,
          items: uncategorized,
        });
      }

      sections.forEach(({ cat, idx, items }) => {
        const sec = document.createElement('section');
        sec.className = 'flex flex-col gap-3.5';

        const secHead = document.createElement('div');
        secHead.className =
          'flex flex-wrap items-end justify-between gap-2 pb-2 border-b-2 border-[var(--border-ink)]';

        const titleSide = document.createElement('div');
        titleSide.className = 'flex flex-wrap items-center gap-2.5';

        const catBadge = document.createElement('span');
        catBadge.className = `inline-flex items-center px-2.5 py-0.5 rounded-lg border-2 border-[var(--border-ink)] text-[11px] font-extrabold shadow-[2px_2px_0_0_var(--shadow-ink)] ${CATEGORY_ACCENTS[idx % CATEGORY_ACCENTS.length]}`;
        catBadge.textContent = `${items.length} Jalur`;

        const h2 = document.createElement('h2');
        h2.className = 'text-lg sm:text-xl font-extrabold tracking-tight text-[var(--text-primary)]';
        h2.textContent = cat.name;

        titleSide.append(h2, catBadge);

        secHead.appendChild(titleSide);
        if (cat.description) {
          const cDesc = document.createElement('p');
          cDesc.className = 'text-xs sm:text-sm font-medium text-[var(--text-secondary)]';
          cDesc.textContent = cat.description;
          secHead.appendChild(cDesc);
        }

        const grid = document.createElement('div');
        grid.className = 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4';

        items.forEach((rm) => {
          const phasesCount = Array.isArray(rm.phases) ? rm.phases.length : 0;
          const topicsCount = countTopicsInRoadmap(rm);

          const card = document.createElement('article');
          card.className =
            'trove-surface-sm rounded-2xl p-5 flex flex-col justify-between gap-4 hover:-translate-y-0.5 transition-transform';

          const top = document.createElement('div');
          top.className = 'flex flex-col gap-2.5';

          const badgeRow = document.createElement('div');
          badgeRow.className = 'flex flex-wrap items-center justify-between gap-2';

          const lvlBadge = document.createElement('span');
          lvlBadge.className = `inline-flex items-center px-2.5 py-0.5 rounded-md border-2 border-[var(--border-ink)] text-[11px] font-extrabold ${getLevelBadgeClass(rm.level)}`;
          lvlBadge.textContent = rm.level || 'Beginner';

          const countMeta = document.createElement('span');
          countMeta.className = 'text-[11px] font-bold font-mono text-[var(--text-muted)]';
          countMeta.textContent = `${phasesCount} fase · ${topicsCount} topik`;

          badgeRow.append(lvlBadge, countMeta);

          const h3 = document.createElement('h3');
          h3.className = 'text-base sm:text-lg font-extrabold text-[var(--text-primary)] leading-snug';
          h3.textContent = rm.title;

          const summary = document.createElement('p');
          summary.className =
            'text-xs sm:text-sm font-medium text-[var(--text-secondary)] leading-relaxed line-clamp-3';
          summary.textContent = rm.summary || '';

          top.append(badgeRow, h3, summary);

          const openBtn = document.createElement('button');
          openBtn.type = 'button';
          openBtn.className =
            'trove-btn trove-btn-primary text-xs sm:text-sm w-full justify-between';
          const btnText = document.createElement('span');
          btnText.textContent = 'Lihat Jalur Belajar';
          openBtn.append(btnText, createIcon('arrowRight', 16));
          openBtn.addEventListener('click', () => {
            state.selectedRoadmapId = rm.id;
            render();
            window.scrollTo({ top: 0, behavior: 'smooth' });
          });

          card.append(top, openBtn);
          grid.appendChild(card);
        });

        sec.append(secHead, grid);
        groupsHost.appendChild(sec);
      });
    }

    searchInput.addEventListener('input', () => {
      state.searchQuery = searchInput.value;
      renderGroups();
    });

    resetBtn.addEventListener('click', () => {
      state.searchQuery = '';
      state.selectedCategory = 'all';
      render();
    });

    renderGroups();
    return wrap;
  }

  function renderDetailView(roadmap) {
    const catalog = state.catalog;
    const categories = Array.isArray(catalog?.categories) ? catalog.categories : [];
    const category = categories.find((c) => c.id === roadmap.categoryId);
    const phases = Array.isArray(roadmap?.phases) ? roadmap.phases : [];
    const totalTopics = countTopicsInRoadmap(roadmap);

    // Peta ID topik -> judul topik untuk menampilkan prasyarat secara manusiawi
    const topicTitleMap = new Map();
    phases.forEach((phase) => {
      const topics = Array.isArray(phase?.topics) ? phase.topics : [];
      topics.forEach((topic) => {
        if (topic?.id) {
          topicTitleMap.set(topic.id, topic.title || topic.id);
        }
      });
    });

    const wrap = document.createElement('div');
    wrap.className = 'flex flex-col gap-5';

    // Top Navigation Bar
    const navCard = document.createElement('div');
    navCard.className =
      'trove-surface-sm rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3';

    const backBtn = document.createElement('button');
    backBtn.type = 'button';
    backBtn.className = 'trove-btn trove-btn-secondary text-xs sm:text-sm';
    backBtn.appendChild(createIcon('arrowLeft', 16));
    const backLbl = document.createElement('span');
    backLbl.textContent = 'Kembali ke Daftar Roadmap';
    backBtn.appendChild(backLbl);
    backBtn.addEventListener('click', () => {
      state.selectedRoadmapId = null;
      render();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });

    const crumb = document.createElement('span');
    crumb.className = 'text-xs font-bold text-[var(--text-secondary)]';
    crumb.textContent = category ? `Kategori: ${category.name}` : 'Detail Roadmap';

    navCard.append(backBtn, crumb);
    wrap.appendChild(navCard);

    // Roadmap Header Summary Card
    const hero = document.createElement('section');
    hero.className = 'trove-surface-sm rounded-2xl p-5 sm:p-7 flex flex-col gap-3.5';

    const badges = document.createElement('div');
    badges.className = 'flex flex-wrap items-center gap-2';

    if (category) {
      const cBadge = document.createElement('span');
      cBadge.className =
        'inline-flex items-center px-2.5 py-0.5 rounded-lg border-2 border-[var(--border-ink)] bg-[var(--pop-butter)] text-[#111111] text-[11px] font-extrabold shadow-[2px_2px_0_0_var(--shadow-ink)]';
      cBadge.textContent = category.name;
      badges.appendChild(cBadge);
    }

    const lBadge = document.createElement('span');
    lBadge.className = `inline-flex items-center px-2.5 py-0.5 rounded-lg border-2 border-[var(--border-ink)] text-[11px] font-extrabold shadow-[2px_2px_0_0_var(--shadow-ink)] ${getLevelBadgeClass(roadmap.level)}`;
    lBadge.textContent = roadmap.level || 'Beginner';
    badges.appendChild(lBadge);

    const statsBadge = document.createElement('span');
    statsBadge.className =
      'inline-flex items-center px-2.5 py-0.5 rounded-lg border-2 border-[var(--border-ink)] bg-[var(--bg-surface-muted)] text-[var(--text-primary)] text-[11px] font-extrabold font-mono';
    statsBadge.textContent = `${phases.length} Fase · ${totalTopics} Topik`;
    badges.appendChild(statsBadge);

    const h2 = document.createElement('h2');
    h2.className = 'text-2xl sm:text-3xl font-extrabold tracking-tight text-[var(--text-primary)]';
    h2.textContent = roadmap.title;

    const sum = document.createElement('p');
    sum.className = 'text-sm sm:text-base font-medium text-[var(--text-secondary)] leading-relaxed';
    sum.textContent = roadmap.summary || '';

    // Quick Phase Jump Strip
    if (phases.length > 1) {
      const jumpWrap = document.createElement('div');
      jumpWrap.className =
        'flex flex-wrap items-center gap-2 pt-2 border-t-2 border-[var(--border-ink)]/15';
      const jumpLbl = document.createElement('span');
      jumpLbl.className = 'text-xs font-extrabold text-[var(--text-muted)]';
      jumpLbl.textContent = 'Urutan Fase:';
      jumpWrap.appendChild(jumpLbl);

      phases.forEach((ph, idx) => {
        const jBtn = document.createElement('button');
        jBtn.type = 'button';
        jBtn.className =
          'px-2.5 py-1 rounded-lg border-2 border-[var(--border-ink)] bg-[var(--bg-surface-muted)] hover:bg-[var(--pop-yellow)] hover:text-[#111111] text-xs font-bold cursor-pointer transition-colors';
        jBtn.textContent = `${idx + 1}. ${ph.title}`;
        jBtn.addEventListener('click', () => {
          const target = wrap.querySelector(`[data-phase-id="${CSS.escape(ph.id || String(idx))}"]`);
          if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        });
        jumpWrap.appendChild(jBtn);
      });
      hero.append(badges, h2, sum, jumpWrap);
    } else {
      hero.append(badges, h2, sum);
    }

    wrap.appendChild(hero);

    // Ordered Phases & Topics
    const phasesList = document.createElement('div');
    phasesList.className = 'flex flex-col gap-6';

    phases.forEach((phase, pIdx) => {
      const topics = Array.isArray(phase?.topics) ? phase.topics : [];
      const phaseCard = document.createElement('section');
      phaseCard.className = 'trove-surface-sm rounded-2xl p-5 sm:p-6 flex flex-col gap-4 scroll-mt-24';
      phaseCard.setAttribute('data-phase-id', phase.id || String(pIdx));

      const phaseHeader = document.createElement('div');
      phaseHeader.className =
        'flex flex-wrap items-center justify-between gap-2 pb-3 border-b-2 border-[var(--border-ink)]';

      const phaseTitleRow = document.createElement('div');
      phaseTitleRow.className = 'flex flex-wrap items-center gap-2.5';

      const phaseNum = document.createElement('span');
      phaseNum.className =
        'inline-flex items-center px-2.5 py-1 rounded-lg border-2 border-[var(--border-ink)] bg-[var(--pop-yellow)] text-[#111111] text-xs font-extrabold shadow-[2px_2px_0_0_var(--shadow-ink)]';
      phaseNum.textContent = `Fase ${pIdx + 1}`;

      const phaseTitle = document.createElement('h3');
      phaseTitle.className = 'text-lg sm:text-xl font-extrabold text-[var(--text-primary)]';
      phaseTitle.textContent = phase.title || `Tahap ${pIdx + 1}`;

      phaseTitleRow.append(phaseNum, phaseTitle);

      const topicCountBadge = document.createElement('span');
      topicCountBadge.className = 'text-xs font-bold font-mono text-[var(--text-muted)]';
      topicCountBadge.textContent = `${topics.length} materi`;

      phaseHeader.append(phaseTitleRow, topicCountBadge);
      phaseCard.appendChild(phaseHeader);

      const topicsStack = document.createElement('div');
      topicsStack.className = 'flex flex-col gap-3.5';

      topics.forEach((topic, tIdx) => {
        const tCard = document.createElement('article');
        tCard.className =
          'rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-surface-muted)] p-4 sm:p-5 flex flex-col gap-3 scroll-mt-24 transition-shadow';
        if (topic.id) tCard.setAttribute('data-topic-id', topic.id);

        // Topic Header
        const tTop = document.createElement('div');
        tTop.className = 'flex flex-wrap items-start justify-between gap-2';

        const tLeft = document.createElement('div');
        tLeft.className = 'flex items-start gap-2.5 min-w-0 flex-1';

        const seq = document.createElement('span');
        seq.className =
          'w-7 h-7 rounded-lg border-2 border-[var(--border-ink)] bg-[var(--bg-surface)] text-xs font-extrabold font-mono flex items-center justify-center shrink-0 mt-0.5';
        seq.textContent = String(tIdx + 1);

        const tTitle = document.createElement('h4');
        tTitle.className = 'text-sm sm:text-base font-extrabold text-[var(--text-primary)] leading-snug';
        tTitle.textContent = topic.title || '-';

        tLeft.append(seq, tTitle);

        const tLvl = document.createElement('span');
        tLvl.className = `inline-flex items-center px-2 py-0.5 rounded-md border-2 border-[var(--border-ink)] text-[11px] font-extrabold shrink-0 ${getLevelBadgeClass(topic.level)}`;
        tLvl.textContent = topic.level || 'Beginner';

        tTop.append(tLeft, tLvl);
        tCard.appendChild(tTop);

        // Topic Description
        if (topic.description) {
          const tDesc = document.createElement('p');
          tDesc.className =
            'text-xs sm:text-sm font-medium text-[var(--text-secondary)] leading-relaxed';
          tDesc.textContent = topic.description;
          tCard.appendChild(tDesc);
        }

        // Prerequisites (if any)
        const prereqs = Array.isArray(topic.prerequisites) ? topic.prerequisites : [];
        if (prereqs.length > 0) {
          const preRow = document.createElement('div');
          preRow.className = 'flex flex-wrap items-center gap-1.5 text-xs';

          const preLbl = document.createElement('span');
          preLbl.className = 'font-extrabold text-[var(--text-muted)] mr-0.5';
          preLbl.textContent = 'Prasyarat:';
          preRow.appendChild(preLbl);

          prereqs.forEach((pid) => {
            const label = topicTitleMap.get(pid) || pid;
            const hasTarget = topicTitleMap.has(pid);
            if (hasTarget) {
              const pBtn = document.createElement('button');
              pBtn.type = 'button';
              pBtn.className =
                'px-2 py-0.5 rounded-md border border-[var(--border-ink)] bg-[var(--bg-surface)] hover:bg-[var(--pop-butter)] hover:text-[#111111] text-[11px] font-bold cursor-pointer transition-colors';
              pBtn.textContent = label;
              pBtn.addEventListener('click', () => {
                const targetEl = wrap.querySelector(`[data-topic-id="${CSS.escape(pid)}"]`);
                if (targetEl) {
                  targetEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
                  targetEl.classList.add('ring-2', 'ring-[var(--border-ink)]');
                  setTimeout(() => {
                    targetEl.classList.remove('ring-2', 'ring-[var(--border-ink)]');
                  }, 1400);
                }
              });
              preRow.appendChild(pBtn);
            } else {
              const pSpan = document.createElement('span');
              pSpan.className =
                'px-2 py-0.5 rounded-md border border-[var(--border-ink)] bg-[var(--bg-surface)] text-[11px] font-bold';
              pSpan.textContent = label;
              preRow.appendChild(pSpan);
            }
          });

          tCard.appendChild(preRow);
        }

        // External Resources
        const resources = Array.isArray(topic.resources)
          ? topic.resources.filter((res) => isSafeHttpUrl(res?.url))
          : [];
        if (resources.length > 0) {
          const resWrap = document.createElement('div');
          resWrap.className = 'flex flex-col gap-2 pt-1';

          const resLbl = document.createElement('span');
          resLbl.className = 'text-[11px] font-extrabold uppercase tracking-wider text-[var(--text-muted)]';
          resLbl.textContent = 'Sumber Belajar Eksternal';
          resWrap.appendChild(resLbl);

          const resLinks = document.createElement('div');
          resLinks.className = 'flex flex-wrap gap-2';

          resources.forEach((res) => {
            const a = document.createElement('a');
            a.href = res.url.trim();
            a.target = '_blank';
            a.rel = 'noopener noreferrer';
            a.className =
              'inline-flex items-center gap-2 px-3 py-2 rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-surface)] hover:bg-[var(--pop-green)] hover:text-[#111111] text-xs font-extrabold shadow-[2px_2px_0_0_var(--shadow-ink)] transition-colors';

            const tSpan = document.createElement('span');
            tSpan.textContent = res.title || res.url;

            const typeSpan = document.createElement('span');
            typeSpan.className =
              'px-1.5 py-0.5 rounded bg-[var(--bg-surface-muted)] text-[10px] font-bold text-[var(--text-secondary)] border border-[var(--border-ink)]/30';
            typeSpan.textContent = formatResourceType(res.type);

            a.append(tSpan, typeSpan, createIcon('externalLink', 14, 'shrink-0'));
            resLinks.appendChild(a);
          });

          resWrap.appendChild(resLinks);
          tCard.appendChild(resWrap);
        }

        topicsStack.appendChild(tCard);
      });

      phaseCard.appendChild(topicsStack);
      phasesList.appendChild(phaseCard);
    });

    wrap.appendChild(phasesList);
    return wrap;
  }

  function render() {
    bodyHost.innerHTML = '';

    if (state.loading) {
      bodyHost.appendChild(renderLoadingSkeleton());
      return;
    }

    if (state.error || !state.catalog) {
      bodyHost.appendChild(renderErrorState());
      return;
    }

    if (state.selectedRoadmapId) {
      const found = state.catalog.roadmaps.find((r) => r.id === state.selectedRoadmapId);
      if (found) {
        bodyHost.appendChild(renderDetailView(found));
        return;
      }
      state.selectedRoadmapId = null;
    }

    bodyHost.appendChild(renderMainDirectory());
  }

  root.appendChild(bodyHost);
  loadCatalog();

  const cleanup = () => {
    controller.abort();
    window.removeEventListener('trove:route-change', cleanup);
  };
  window.addEventListener('trove:route-change', cleanup);

  return root;
}
