import { createIcon } from '../icons.js';
import { createDropdown } from '../dropdown.js';
import { fetchRoadmaps } from './api.js';
import {
  explainSelectedText,
  fetchLiveSourceExcerpt,
  enrichTopicWithPuterAi,
  signInPuterForRoadmap,
} from './content-engine.js';

const PROGRESS_STORAGE_KEY = 'trove_roadmap_done_v1';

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

function loadCompletedMap() {
  try {
    const raw = localStorage.getItem(PROGRESS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function saveCompletedMap(map) {
  try {
    localStorage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // abaikan kuota penuh
  }
}

function getRoadmapProgress(roadmap, completedMap) {
  const phases = Array.isArray(roadmap?.phases) ? roadmap.phases : [];
  let stage1Total = 0;
  let stage1Done = 0;
  let perdalamTotal = 0;
  let perdalamDone = 0;

  phases.forEach((ph) => {
    const isPerdalam = Boolean(ph?.isPerdalam || ph?.id === 'perdalam');
    const topics = Array.isArray(ph?.topics) ? ph.topics : [];
    topics.forEach((t) => {
      const key = `${roadmap.id}::${t.id}`;
      const done = Boolean(completedMap[key]);
      if (isPerdalam) {
        perdalamTotal += 1;
        if (done) perdalamDone += 1;
      } else {
        stage1Total += 1;
        if (done) stage1Done += 1;
      }
    });
  });

  return {
    stage1Total,
    stage1Done,
    stage1Finished: stage1Total > 0 && stage1Done >= stage1Total,
    perdalamTotal,
    perdalamDone,
    total: stage1Total + perdalamTotal,
    done: stage1Done + perdalamDone,
  };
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

/**
 * Memecah ringkasan menjadi paragraf, kalimat, dan token kata agar mode "Select"
 * bekerja mulus di mobile touch maupun desktop mouse (pilih 1 kata, banyak kata,
 * kalimat, atau semua sekaligus).
 */
function tokenizeSummary(summaryText) {
  const paragraphs = String(summaryText || '')
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);

  const tokens = [];
  const sentences = [];
  let tokenCounter = 0;

  paragraphs.forEach((para, pIdx) => {
    // Pecah kalimat untuk mendukung tombol "Perluas 1 Kalimat"
    const rawSentences = para.split(/(?<=[.!?])\s+/).filter(Boolean);
    rawSentences.forEach((sent) => {
      const sIdx = sentences.length;
      const startIdx = tokenCounter;
      const words = sent.split(/\s+/).filter(Boolean);
      words.forEach((word) => {
        tokens.push({
          idx: tokenCounter,
          word,
          paragraphIdx: pIdx,
          sentenceIdx: sIdx,
        });
        tokenCounter += 1;
      });
      const endIdx = tokenCounter - 1;
      sentences.push({
        sentenceIdx: sIdx,
        paragraphIdx: pIdx,
        text: sent,
        startIdx,
        endIdx,
      });
    });
  });

  return { paragraphs, tokens, sentences };
}

export function renderRoadmapTool({ initialParams, showToast } = {}) {
  const root = document.createElement('div');
  root.className = 'flex flex-col gap-5 trove-fade-in';

  const initialRoadmapId =
    typeof initialParams?.get === 'function'
      ? initialParams.get('roadmap')
      : initialParams?.roadmap || null;
  const initialTopicId =
    typeof initialParams?.get === 'function'
      ? initialParams.get('topic')
      : initialParams?.topic || null;

  const state = {
    loading: true,
    error: null,
    catalog: null,
    searchQuery: '',
    selectedCategory: 'all',
    selectedRoadmapId: initialRoadmapId ? String(initialRoadmapId).trim() : null,
    selectedTopicId: initialTopicId ? String(initialTopicId).trim() : null,
    activeTopicSection: 'all',
    completedMap: loadCompletedMap(),
  };

  function syncRoadmapHashUrl(roadmapId, topicId = null) {
    try {
      let nextHash = '#/tool?tool=roadmap';
      if (roadmapId) {
        nextHash += `&roadmap=${encodeURIComponent(roadmapId)}`;
        if (topicId) {
          nextHash += `&topic=${encodeURIComponent(topicId)}`;
        }
      }
      if (window.location.hash !== nextHash) {
        window.history.replaceState(null, '', window.location.pathname + nextHash);
      }
    } catch {
      // abaikan
    }
  }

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
      if (state.selectedRoadmapId) {
        const matchedRm = data.roadmaps.find((r) => r.id === state.selectedRoadmapId);
        if (!matchedRm) {
          state.selectedRoadmapId = null;
          state.selectedTopicId = null;
        } else if (state.selectedTopicId) {
          const hasTopic = (matchedRm.phases || []).some((ph) =>
            (ph.topics || []).some((t) => t.id === state.selectedTopicId)
          );
          if (!hasTopic) {
            state.selectedTopicId = null;
          }
        }
      } else {
        state.selectedTopicId = null;
      }
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') return;
      state.error = err instanceof Error ? err.message : 'Gagal memuat daftar roadmap.';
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
    bar.className = 'trove-surface-sm rounded-2xl p-4 sm:p-5 h-24 trove-skeleton';
    wrap.appendChild(bar);

    const grid = document.createElement('div');
    grid.className = 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4';
    for (let i = 0; i < 6; i += 1) {
      const card = document.createElement('div');
      card.className = 'trove-surface-sm rounded-2xl p-5 h-48 trove-skeleton';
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

    // === Control Bar: Pencarian + Filter Kategori + Quick Pills ===
    const filterCard = document.createElement('div');
    filterCard.className = 'trove-surface-sm rounded-2xl p-4 sm:p-5 flex flex-col gap-3.5';

    const filterForm = document.createElement('form');
    filterForm.className =
      'grid grid-cols-1 md:grid-cols-[minmax(0,1fr)_270px_auto] gap-3 items-stretch';
    filterForm.addEventListener('submit', (e) => e.preventDefault());

    const searchWrap = document.createElement('div');
    searchWrap.className = 'relative';
    const searchIcon = document.createElement('span');
    searchIcon.className =
      'pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)]';
    searchIcon.appendChild(createIcon('search', 17));

    const searchInput = document.createElement('input');
    searchInput.type = 'search';
    searchInput.className = 'trove-input pl-10 pr-10';
    searchInput.placeholder =
      'Cari bidang atau topik (mis. Python, AI, Cybersecurity, Jepang, SQL, Biologi)...';
    searchInput.value = state.searchQuery;
    searchInput.setAttribute('aria-label', 'Cari roadmap');

    const clearSearchBtn = document.createElement('button');
    clearSearchBtn.type = 'button';
    clearSearchBtn.setAttribute('aria-label', 'Bersihkan pencarian');
    clearSearchBtn.className = `${
      state.searchQuery ? 'flex' : 'hidden'
    } absolute right-2.5 top-1/2 -translate-y-1/2 w-7 h-7 rounded-lg items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer`;
    clearSearchBtn.appendChild(createIcon('x', 15));
    clearSearchBtn.addEventListener('click', () => {
      state.searchQuery = '';
      searchInput.value = '';
      clearSearchBtn.classList.add('hidden');
      clearSearchBtn.classList.remove('flex');
      renderGroups();
      searchInput.focus();
    });

    searchWrap.append(searchIcon, searchInput, clearSearchBtn);

    const chipButtons = new Map();
    const syncChipStyles = () => {
      chipButtons.forEach((btn, id) => {
        const active = state.selectedCategory === id;
        btn.className = active
          ? 'shrink-0 px-3 py-1.5 rounded-xl border-2 border-[var(--border-ink)] bg-[var(--pop-yellow)] text-[#111111] text-xs font-extrabold shadow-[2px_2px_0_0_var(--shadow-ink)] cursor-pointer transition-colors'
          : 'shrink-0 px-3 py-1.5 rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-surface-muted)] hover:bg-[var(--pop-butter)] hover:text-[#111111] text-xs font-bold text-[var(--text-primary)] cursor-pointer transition-colors';
        btn.setAttribute('aria-pressed', String(active));
      });
    };

    const catDropWrap = document.createElement('div');
    const catDropdown = createDropdown({
      ariaLabel: 'Filter kategori pembelajaran',
      value: state.selectedCategory,
      options: [
        { value: 'all', label: `Semua Bidang (${roadmaps.length})` },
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
        syncChipStyles();
        renderGroups();
      },
    });
    catDropWrap.appendChild(catDropdown);

    const resetBtn = document.createElement('button');
    resetBtn.type = 'button';
    resetBtn.className = 'trove-btn trove-btn-secondary text-xs sm:text-sm shrink-0';
    resetBtn.appendChild(createIcon('refresh', 15));
    const resetLbl = document.createElement('span');
    resetLbl.textContent = 'Reset Filter';
    resetBtn.appendChild(resetLbl);

    filterForm.append(searchWrap, catDropWrap, resetBtn);

    // Quick Horizontal Category Chips
    const chipRow = document.createElement('div');
    chipRow.className = 'flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar';
    const makeChip = (id, label) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = label;
      btn.addEventListener('click', () => {
        state.selectedCategory = id;
        catDropdown.setValue(id, false);
        syncChipStyles();
        renderGroups();
      });
      chipButtons.set(id, btn);
      return btn;
    };
    chipRow.appendChild(makeChip('all', `Semua (${roadmaps.length})`));
    categories.forEach((c) => {
      const cnt = roadmaps.filter((r) => r.categoryId === c.id).length;
      if (cnt > 0) chipRow.appendChild(makeChip(c.id, `${c.name} (${cnt})`));
    });
    syncChipStyles();

    const metaRow = document.createElement('div');
    metaRow.className =
      'flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-[var(--text-secondary)]';
    const countText = document.createElement('span');
    const sourceInfo = document.createElement('span');
    sourceInfo.className = 'font-mono text-[11px] text-[var(--text-muted)]';
    const totalAllTopics = roadmaps.reduce((s, r) => s + countTopicsInRoadmap(r), 0);
    sourceInfo.textContent = `${categories.length} bidang · ${roadmaps.length} roadmap · ${totalAllTopics} materi + tahap Perdalam`;
    metaRow.append(countText, sourceInfo);

    filterCard.append(filterForm, chipRow, metaRow);
    wrap.appendChild(filterCard);

    const groupsHost = document.createElement('div');
    groupsHost.className = 'flex flex-col gap-6';
    wrap.appendChild(groupsHost);

    function renderGroups() {
      groupsHost.innerHTML = '';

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
          : `Semua ${roadmaps.length} roadmap siap dipelajari (lengkap dengan Ringkasan, Contoh, Latihan Soal & Select Kata)`;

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
          ? `Tidak ada roadmap yang cocok dengan "${q}" pada filter bidang saat ini.`
          : 'Tidak ada roadmap pada bidang yang dipilih.';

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

      const activeCategories = categories.filter((c) =>
        filteredRoadmaps.some((r) => r.categoryId === c.id)
      );
      const knownCatIds = new Set(categories.map((c) => c.id));
      const uncategorized = filteredRoadmaps.filter((r) => !knownCatIds.has(r.categoryId));

      const sections = activeCategories.map((cat, idx) => ({
        cat,
        idx: categoryMap.get(cat.id)?.idx ?? idx,
        items: filteredRoadmaps.filter((r) => r.categoryId === cat.id),
      }));

      if (uncategorized.length > 0) {
        sections.push({
          cat: { id: 'other', name: 'Bidang Lainnya', description: '' },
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
          const prog = getRoadmapProgress(rm, state.completedMap);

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
          countMeta.textContent = `${phasesCount} fase · ${topicsCount} materi`;

          badgeRow.append(lvlBadge, countMeta);

          const h3 = document.createElement('h3');
          h3.className =
            'text-base sm:text-lg font-extrabold text-[var(--text-primary)] leading-snug';
          h3.textContent = rm.title;

          const summary = document.createElement('p');
          summary.className =
            'text-xs sm:text-sm font-medium text-[var(--text-secondary)] leading-relaxed line-clamp-3';
          summary.textContent = rm.summary || '';

          const extraTags = document.createElement('div');
          extraTags.className = 'flex flex-wrap items-center gap-1.5 pt-0.5';

          const perdalamTag = document.createElement('span');
          perdalamTag.className =
            'inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-[var(--border-ink)] bg-[var(--pop-violet)]/40 text-[10px] font-extrabold text-[var(--text-primary)]';
          perdalamTag.textContent = '+ Tahap Perdalam';
          extraTags.appendChild(perdalamTag);

          if (prog.done > 0) {
            const pTag = document.createElement('span');
            pTag.className =
              'inline-flex items-center px-2 py-0.5 rounded-md border border-[var(--border-ink)] bg-[var(--pop-green)] text-[#111111] text-[10px] font-extrabold font-mono';
            pTag.textContent = `${prog.done}/${prog.total} selesai`;
            extraTags.appendChild(pTag);
          }

          top.append(badgeRow, h3, summary, extraTags);

          const openBtn = document.createElement('button');
          openBtn.type = 'button';
          openBtn.className =
            'trove-btn trove-btn-primary text-xs sm:text-sm w-full justify-between';
          const btnText = document.createElement('span');
          btnText.textContent = 'Buka Roadmap & Materi';
          openBtn.append(btnText, createIcon('arrowRight', 16));
          openBtn.addEventListener('click', () => {
            state.selectedRoadmapId = rm.id;
            state.selectedTopicId = null;
            state.activeTopicSection = 'all';
            syncRoadmapHashUrl(rm.id, null);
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
      const hasVal = state.searchQuery.length > 0;
      clearSearchBtn.classList.toggle('hidden', !hasVal);
      clearSearchBtn.classList.toggle('flex', hasVal);
      renderGroups();
    });

    resetBtn.addEventListener('click', () => {
      const hadFilter = Boolean(state.searchQuery.trim()) || state.selectedCategory !== 'all';
      state.searchQuery = '';
      state.selectedCategory = 'all';
      render();
      if (hadFilter) {
        showToast?.('Filter roadmap direset');
      } else {
        showToast?.('Menampilkan semua bidang & topik');
      }
    });

    renderGroups();
    return wrap;
  }

  function buildOrderedTopicEntries(roadmap) {
    const phases = Array.isArray(roadmap?.phases) ? roadmap.phases : [];
    const entries = [];
    const byId = new Map();
    phases.forEach((phase, phaseIdx) => {
      const topics = Array.isArray(phase?.topics) ? phase.topics : [];
      topics.forEach((topic, topicIdx) => {
        const entry = {
          topic,
          phase,
          phaseIdx,
          topicIdx,
          globalIdx: entries.length,
        };
        entries.push(entry);
        if (topic?.id) byId.set(topic.id, entry);
      });
    });
    return { entries, byId };
  }

  function openTopicWorkspace(roadmap, topicId, section = 'all') {
    state.selectedRoadmapId = roadmap.id;
    state.selectedTopicId = topicId;
    state.activeTopicSection = section;
    syncRoadmapHashUrl(roadmap.id, topicId);
    render();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  /**
   * Tampilan fokus untuk 1 materi yang dipilih user, terbagi jelas menjadi 3 bagian:
   * 1. Sumber untuk Belajar
   * 2. Ringkasan Inti (detail, spesifik, lengkap + tombol Select + Contoh + Perdalam AI)
   * 3. Soal (latihan interaktif + pembahasan benar/salah + Soal AI)
   */
  function renderSelectedTopicView(roadmap, entry, ordered) {
    const { topic, phase, phaseIdx, topicIdx, globalIdx } = entry;
    const isPerdalam = Boolean(phase?.isPerdalam || phase?.id === 'perdalam');
    const prevEntry = globalIdx > 0 ? ordered.entries[globalIdx - 1] : null;
    const nextEntry =
      globalIdx < ordered.entries.length - 1 ? ordered.entries[globalIdx + 1] : null;
    const doneKey = `${roadmap.id}::${topic.id}`;

    const wrap = document.createElement('div');
    wrap.className = 'flex flex-col gap-4';

    // === Top Bar: Kembali ke Daftar Materi + Navigasi Sebelumnya/Berikutnya ===
    const topBar = document.createElement('div');
    topBar.className =
      'trove-surface-sm rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-2.5';

    const backBtn = document.createElement('button');
    backBtn.type = 'button';
    backBtn.className = 'trove-btn trove-btn-secondary text-xs sm:text-sm';
    backBtn.appendChild(createIcon('arrowLeft', 16));
    const backLbl = document.createElement('span');
    backLbl.textContent = `Daftar Materi (${roadmap.title})`;
    backBtn.appendChild(backLbl);
    backBtn.addEventListener('click', () => {
      state.selectedTopicId = null;
      state.activeTopicSection = 'all';
      syncRoadmapHashUrl(roadmap.id, null);
      render();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });

    const navRight = document.createElement('div');
    navRight.className = 'flex flex-wrap items-center gap-2';

    const prevBtn = document.createElement('button');
    prevBtn.type = 'button';
    prevBtn.disabled = !prevEntry;
    prevBtn.className = prevEntry
      ? 'trove-btn trove-btn-secondary text-xs py-1.5 px-3'
      : 'trove-btn trove-btn-secondary text-xs py-1.5 px-3 opacity-45 cursor-not-allowed';
    prevBtn.appendChild(createIcon('arrowLeft', 14));
    const prevTxt = document.createElement('span');
    prevTxt.textContent = 'Sebelumnya';
    prevBtn.appendChild(prevTxt);
    prevBtn.addEventListener('click', () => {
      if (prevEntry) openTopicWorkspace(roadmap, prevEntry.topic.id, state.activeTopicSection);
    });

    const nextBtn = document.createElement('button');
    nextBtn.type = 'button';
    nextBtn.disabled = !nextEntry;
    nextBtn.className = nextEntry
      ? 'trove-btn trove-btn-secondary text-xs py-1.5 px-3'
      : 'trove-btn trove-btn-secondary text-xs py-1.5 px-3 opacity-45 cursor-not-allowed';
    const nextTxt = document.createElement('span');
    nextTxt.textContent = 'Berikutnya';
    nextBtn.append(nextTxt, createIcon('arrowRight', 14));
    nextBtn.addEventListener('click', () => {
      if (nextEntry) openTopicWorkspace(roadmap, nextEntry.topic.id, state.activeTopicSection);
    });

    const doneBtn = document.createElement('button');
    doneBtn.type = 'button';
    const syncDoneBtn = () => {
      const isDone = Boolean(state.completedMap[doneKey]);
      doneBtn.className = isDone
        ? 'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border-2 border-[var(--border-ink)] bg-[var(--pop-green)] text-[#111111] text-xs font-extrabold cursor-pointer shadow-[2px_2px_0_0_var(--shadow-ink)]'
        : 'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-surface)] hover:bg-[var(--pop-butter)] hover:text-[#111111] text-xs font-bold cursor-pointer';
      doneBtn.innerHTML = '';
      doneBtn.appendChild(createIcon(isDone ? 'checkCircle' : 'check', 14));
      const txt = document.createElement('span');
      txt.textContent = isDone ? 'Selesai' : 'Tandai Selesai';
      doneBtn.appendChild(txt);
      doneBtn.setAttribute('aria-pressed', String(isDone));
    };
    syncDoneBtn();
    doneBtn.addEventListener('click', () => {
      state.completedMap[doneKey] = !state.completedMap[doneKey];
      saveCompletedMap(state.completedMap);
      syncDoneBtn();
      showToast?.(
        state.completedMap[doneKey]
          ? `Materi "${topic.title}" ditandai selesai`
          : `Status selesai "${topic.title}" dibatalkan`
      );
    });

    navRight.append(prevBtn, nextBtn, doneBtn);
    topBar.append(backBtn, navRight);
    wrap.appendChild(topBar);

    // === Header Materi Terpilih ===
    const topicHero = document.createElement('section');
    topicHero.className = 'trove-surface-sm rounded-2xl p-5 sm:p-6 flex flex-col gap-3';

    const metaBadges = document.createElement('div');
    metaBadges.className = 'flex flex-wrap items-center gap-2';

    const phBadge = document.createElement('span');
    phBadge.className = isPerdalam
      ? 'inline-flex items-center px-2.5 py-0.5 rounded-lg border-2 border-[var(--border-ink)] bg-[var(--pop-violet)] text-[#111111] text-[11px] font-extrabold'
      : 'inline-flex items-center px-2.5 py-0.5 rounded-lg border-2 border-[var(--border-ink)] bg-[var(--pop-yellow)] text-[#111111] text-[11px] font-extrabold';
    phBadge.textContent = isPerdalam
      ? `★ Perdalam · Materi ${topicIdx + 1}`
      : `Fase ${phaseIdx + 1}: ${phase.title} · Materi ${topicIdx + 1}`;

    const lvlBadge = document.createElement('span');
    lvlBadge.className = `inline-flex items-center px-2.5 py-0.5 rounded-lg border-2 border-[var(--border-ink)] text-[11px] font-extrabold ${getLevelBadgeClass(topic.level)}`;
    lvlBadge.textContent = topic.level || 'Beginner';

    const stepCount = document.createElement('span');
    stepCount.className =
      'inline-flex items-center px-2.5 py-0.5 rounded-lg border-2 border-[var(--border-ink)] bg-[var(--bg-surface-muted)] text-[var(--text-primary)] text-[11px] font-extrabold font-mono';
    stepCount.textContent = `${globalIdx + 1} / ${ordered.entries.length}`;

    metaBadges.append(phBadge, lvlBadge, stepCount);

    const h2 = document.createElement('h2');
    h2.className = 'text-xl sm:text-2xl font-extrabold text-[var(--text-primary)] leading-snug';
    h2.textContent = topic.title || '-';

    topicHero.append(metaBadges, h2);

    if (topic.description) {
      const descP = document.createElement('p');
      descP.className = 'text-xs sm:text-sm font-medium text-[var(--text-secondary)] leading-relaxed';
      descP.textContent = topic.description;
      topicHero.appendChild(descP);
    }

    const prereqs = Array.isArray(topic.prerequisites) ? topic.prerequisites : [];
    if (prereqs.length > 0) {
      const preRow = document.createElement('div');
      preRow.className = 'flex flex-wrap items-center gap-1.5 text-xs pt-0.5';
      const preLbl = document.createElement('span');
      preLbl.className = 'font-extrabold text-[var(--text-muted)] mr-0.5';
      preLbl.textContent = 'Prasyarat:';
      preRow.appendChild(preLbl);

      prereqs.forEach((pid) => {
        const targetEntry = ordered.byId.get(pid);
        const label = targetEntry?.topic?.title || pid;
        const pBtn = document.createElement('button');
        pBtn.type = 'button';
        pBtn.className =
          'px-2.5 py-0.5 rounded-md border border-[var(--border-ink)] bg-[var(--bg-surface-muted)] hover:bg-[var(--pop-butter)] hover:text-[#111111] text-[11px] font-bold cursor-pointer transition-colors';
        pBtn.textContent = label;
        pBtn.addEventListener('click', () => {
          if (targetEntry) {
            openTopicWorkspace(roadmap, targetEntry.topic.id, 'all');
          } else {
            showToast?.(`Prasyarat: ${label}`);
          }
        });
        preRow.appendChild(pBtn);
      });
      topicHero.appendChild(preRow);
    }

    // === Pemilih 3 Bagian Utama (Semua | Sumber | Ringkasan | Soal) ===
    const sectionTabsRow = document.createElement('div');
    sectionTabsRow.className =
      'flex flex-wrap items-center gap-2 pt-2 border-t-2 border-[var(--border-ink)]/15';

    const sectionDefs = [
      { id: 'all', label: 'Semua (3 Bagian)' },
      { id: 'sources', label: '1. Sumber untuk Belajar' },
      { id: 'summary', label: '2. Ringkasan Inti' },
      { id: 'quiz', label: '3. Soal' },
    ];

    const sectionPanelsHost = document.createElement('div');
    sectionPanelsHost.className = 'flex flex-col gap-5';

    const sectionEls = {};
    const tabButtons = new Map();

    function applySectionFilter(activeId) {
      state.activeTopicSection = activeId;
      tabButtons.forEach((btn, id) => {
        const isActive = id === activeId;
        btn.className = isActive
          ? 'px-3 py-1.5 rounded-xl border-2 border-[var(--border-ink)] bg-[var(--pop-yellow)] text-[#111111] text-xs font-extrabold shadow-[2px_2px_0_0_var(--shadow-ink)] cursor-pointer transition-colors'
          : 'px-3 py-1.5 rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-surface-muted)] hover:bg-[var(--pop-butter)] hover:text-[#111111] text-xs font-bold text-[var(--text-primary)] cursor-pointer transition-colors';
        btn.setAttribute('aria-pressed', String(isActive));
      });
      Object.entries(sectionEls).forEach(([key, el]) => {
        const show = activeId === 'all' || activeId === key;
        el.classList.toggle('hidden', !show);
      });
    }

    sectionDefs.forEach((def) => {
      const tBtn = document.createElement('button');
      tBtn.type = 'button';
      tBtn.textContent = def.label;
      tBtn.addEventListener('click', () => applySectionFilter(def.id));
      tabButtons.set(def.id, tBtn);
      sectionTabsRow.appendChild(tBtn);
    });

    topicHero.appendChild(sectionTabsRow);
    wrap.appendChild(topicHero);

    // =========================================================================
    // BAGIAN 1: SUMBER UNTUK BELAJAR
    // =========================================================================
    const sourcesCard = document.createElement('section');
    sourcesCard.className = 'trove-surface-sm rounded-2xl p-5 flex flex-col gap-3.5';

    const srcHead = document.createElement('div');
    srcHead.className = 'flex flex-wrap items-center justify-between gap-2 pb-2 border-b-2 border-[var(--border-ink)]/15';

    const srcTitleWrap = document.createElement('div');
    srcTitleWrap.className = 'flex items-center gap-2';
    const srcNum = document.createElement('span');
    srcNum.className =
      'px-2 py-0.5 rounded-md border-2 border-[var(--border-ink)] bg-[var(--pop-green)] text-[#111111] text-[11px] font-extrabold';
    srcNum.textContent = 'Bagian 1';
    const srcTitle = document.createElement('h3');
    srcTitle.className = 'text-sm sm:text-base font-extrabold text-[var(--text-primary)]';
    srcTitle.textContent = 'Sumber untuk Belajar';
    srcTitleWrap.append(srcNum, srcTitle);

    const fetchSourceBtn = document.createElement('button');
    fetchSourceBtn.type = 'button';
    fetchSourceBtn.className =
      'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-surface-muted)] hover:bg-[var(--pop-butter)] hover:text-[#111111] text-xs font-extrabold cursor-pointer transition-colors';
    fetchSourceBtn.appendChild(createIcon('globe', 13));
    const fsTxt = document.createElement('span');
    fsTxt.textContent = 'Muat Referensi Asli (Wikipedia)';
    fetchSourceBtn.appendChild(fsTxt);

    srcHead.append(srcTitleWrap, fetchSourceBtn);
    sourcesCard.appendChild(srcHead);

    const resources = Array.isArray(topic.resources)
      ? topic.resources.filter((res) => isSafeHttpUrl(res?.url))
      : [];
    if (resources.length > 0) {
      const resLinks = document.createElement('div');
      resLinks.className = 'flex flex-wrap gap-2.5';

      resources.forEach((res) => {
        const a = document.createElement('a');
        a.href = res.url.trim();
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        a.className =
          'inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-surface-muted)] hover:bg-[var(--pop-green)] hover:text-[#111111] text-xs sm:text-sm font-extrabold shadow-[2px_2px_0_0_var(--shadow-ink)] transition-colors';

        const tSpan = document.createElement('span');
        tSpan.textContent = res.title || res.url;

        const typeSpan = document.createElement('span');
        typeSpan.className =
          'px-2 py-0.5 rounded bg-[var(--bg-surface)] text-[10px] font-bold text-[var(--text-secondary)] border border-[var(--border-ink)]/30';
        typeSpan.textContent = formatResourceType(res.type);

        a.append(tSpan, typeSpan, createIcon('externalLink', 14, 'shrink-0'));
        resLinks.appendChild(a);
      });

      sourcesCard.appendChild(resLinks);
    } else {
      const noSrc = document.createElement('p');
      noSrc.className = 'text-xs font-medium text-[var(--text-secondary)]';
      noSrc.textContent =
        'Gunakan tombol "Muat Referensi Asli (Wikipedia)" di kanan atas atau pelajari ringkasan lengkap di Bagian 2.';
      sourcesCard.appendChild(noSrc);
    }

    const sourceExcerptSlot = document.createElement('div');
    sourceExcerptSlot.className = 'hidden';
    sourcesCard.appendChild(sourceExcerptSlot);

    fetchSourceBtn.addEventListener('click', async () => {
      fetchSourceBtn.disabled = true;
      fsTxt.textContent = 'Memuat...';
      sourceExcerptSlot.classList.remove('hidden');
      sourceExcerptSlot.className =
        'rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-surface-muted)] p-3.5 text-xs sm:text-sm leading-relaxed';
      sourceExcerptSlot.textContent = 'Mengambil kutipan referensi sumber asli...';

      try {
        const excerpt = await fetchLiveSourceExcerpt(topic);
        sourceExcerptSlot.innerHTML = '';
        const head = document.createElement('div');
        head.className = 'flex items-center justify-between gap-2 mb-2';
        const badge = document.createElement('span');
        badge.className =
          'px-2 py-0.5 rounded bg-[var(--pop-green)] text-[#111111] text-[10px] font-extrabold border border-[var(--border-ink)]';
        badge.textContent = `Referensi Wikipedia (${excerpt.lang}): ${excerpt.title}`;

        const closeSrc = document.createElement('button');
        closeSrc.type = 'button';
        closeSrc.className = 'text-[11px] font-bold underline cursor-pointer';
        closeSrc.textContent = 'Sembunyikan';
        closeSrc.addEventListener('click', () => sourceExcerptSlot.classList.add('hidden'));
        head.append(badge, closeSrc);

        const bodyP = document.createElement('p');
        bodyP.className = 'text-[var(--text-primary)]';
        bodyP.textContent = excerpt.extract;

        const linkA = document.createElement('a');
        linkA.href = excerpt.url;
        linkA.target = '_blank';
        linkA.rel = 'noopener noreferrer';
        linkA.className = 'inline-flex items-center gap-1 mt-2 text-xs font-extrabold underline';
        linkA.textContent = 'Baca artikel sumber lengkap';
        linkA.appendChild(createIcon('externalLink', 12));

        sourceExcerptSlot.append(head, bodyP, linkA);
      } catch (err) {
        sourceExcerptSlot.innerHTML = '';
        const msg = document.createElement('p');
        msg.className = 'text-[var(--text-secondary)] font-semibold';
        msg.textContent =
          err instanceof Error ? err.message : 'Gagal memuat ringkasan sumber.';
        sourceExcerptSlot.appendChild(msg);
      } finally {
        fetchSourceBtn.disabled = false;
        fsTxt.textContent = 'Muat Referensi Asli (Wikipedia)';
      }
    });

    sectionEls.sources = sourcesCard;

    // =========================================================================
    // BAGIAN 2: RINGKASAN INTI (Detail, Spesifik, Lengkap + Select + Contoh)
    // =========================================================================
    const summaryCard = document.createElement('section');
    summaryCard.className = 'trove-surface-sm rounded-2xl p-5 flex flex-col gap-3.5';

    const sumHeader = document.createElement('div');
    sumHeader.className =
      'flex flex-wrap items-center justify-between gap-2 pb-2 border-b-2 border-[var(--border-ink)]/15';

    const sumTitleWrap = document.createElement('div');
    sumTitleWrap.className = 'flex items-center gap-2';
    const sumNum = document.createElement('span');
    sumNum.className =
      'px-2 py-0.5 rounded-md border-2 border-[var(--border-ink)] bg-[var(--pop-yellow)] text-[#111111] text-[11px] font-extrabold';
    sumNum.textContent = 'Bagian 2';
    const sumTitle = document.createElement('h3');
    sumTitle.className = 'text-sm sm:text-base font-extrabold text-[var(--text-primary)]';
    sumTitle.textContent = 'Ringkasan Inti (Detail & Spesifik)';
    sumTitleWrap.append(sumNum, sumTitle);

    const sumActions = document.createElement('div');
    sumActions.className = 'flex flex-wrap items-center gap-2';

    let selectMode = false;
    const selectedTokenIndices = new Set();
    let activeDragText = '';
    const currentSummaryText = topic.summary || '';
    let tokenized = tokenizeSummary(currentSummaryText);

    const selectToggleBtn = document.createElement('button');
    selectToggleBtn.type = 'button';
    selectToggleBtn.setAttribute('data-role', 'select-toggle');

    const aiDeepenBtn = document.createElement('button');
    aiDeepenBtn.type = 'button';
    aiDeepenBtn.className =
      'inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border-2 border-[var(--border-ink)] bg-[var(--pop-violet)]/40 hover:bg-[var(--pop-yellow)] text-[#111111] dark:text-[var(--text-primary)] hover:text-[#111111] text-xs font-extrabold cursor-pointer transition-colors';
    aiDeepenBtn.appendChild(createIcon('sparkles', 13));
    const adTxt = document.createElement('span');
    adTxt.textContent = 'Perdalam AI';
    aiDeepenBtn.appendChild(adTxt);

    sumActions.append(selectToggleBtn, aiDeepenBtn);
    sumHeader.append(sumTitleWrap, sumActions);

    const selectToolbar = document.createElement('div');
    selectToolbar.className =
      'hidden rounded-xl border-2 border-[var(--border-ink)] bg-[var(--pop-yellow)]/20 px-3 py-2.5 flex flex-wrap items-center justify-between gap-2';

    const selectHint = document.createElement('span');
    selectHint.className = 'text-xs font-bold text-[var(--text-primary)]';
    selectHint.textContent =
      'Mode Select aktif: ketuk kata mana pun, atau pilih kalimat/paragraf/semua.';

    const selectToolbarBtns = document.createElement('div');
    selectToolbarBtns.className = 'flex flex-wrap items-center gap-1.5';

    const selectSentenceBtn = document.createElement('button');
    selectSentenceBtn.type = 'button';
    selectSentenceBtn.className =
      'px-2.5 py-1 rounded-lg border border-[var(--border-ink)] bg-[var(--bg-surface)] hover:bg-[var(--pop-yellow)] hover:text-[#111111] text-[11px] font-extrabold cursor-pointer';
    selectSentenceBtn.textContent = 'Pilih 1 Kalimat';

    const selectParaBtn = document.createElement('button');
    selectParaBtn.type = 'button';
    selectParaBtn.className =
      'px-2.5 py-1 rounded-lg border border-[var(--border-ink)] bg-[var(--bg-surface)] hover:bg-[var(--pop-butter)] hover:text-[#111111] text-[11px] font-extrabold cursor-pointer';
    selectParaBtn.textContent = 'Pilih 1 Paragraf';

    const selectAllBtn = document.createElement('button');
    selectAllBtn.type = 'button';
    selectAllBtn.className =
      'px-2.5 py-1 rounded-lg border border-[var(--border-ink)] bg-[var(--bg-surface)] hover:bg-[var(--pop-green)] hover:text-[#111111] text-[11px] font-extrabold cursor-pointer';
    selectAllBtn.textContent = 'Pilih Semua';

    const clearSelBtn = document.createElement('button');
    clearSelBtn.type = 'button';
    clearSelBtn.className =
      'px-2.5 py-1 rounded-lg border border-[var(--border-ink)] bg-[var(--bg-surface)] hover:bg-[var(--pop-coral)] hover:text-[#111111] text-[11px] font-extrabold cursor-pointer';
    clearSelBtn.textContent = 'Bersihkan';

    selectToolbarBtns.append(selectSentenceBtn, selectParaBtn, selectAllBtn, clearSelBtn);
    selectToolbar.append(selectHint, selectToolbarBtns);

    const summaryBody = document.createElement('div');
    summaryBody.className =
      'text-xs sm:text-sm leading-[1.8] text-[var(--text-primary)] flex flex-col gap-3 select-text';

    const dragTriggerBar = document.createElement('div');
    dragTriggerBar.className = 'hidden flex items-center justify-between gap-2 pt-1';
    const dragTriggerBtn = document.createElement('button');
    dragTriggerBtn.type = 'button';
    dragTriggerBtn.className = 'trove-btn trove-btn-primary text-xs py-1.5 px-3';
    dragTriggerBtn.appendChild(createIcon('sparkles', 13));
    const dragBtnTxt = document.createElement('span');
    dragBtnTxt.textContent = 'Bahas Teks yang Diblok';
    dragTriggerBtn.appendChild(dragBtnTxt);
    dragTriggerBar.appendChild(dragTriggerBtn);

    const explanationPanel = document.createElement('div');
    explanationPanel.className =
      'hidden rounded-xl border-2 border-[var(--border-ink)] bg-[var(--pop-butter)]/35 p-3.5 sm:p-4 flex flex-col gap-2.5';

    const aiExtraSlot = document.createElement('div');
    aiExtraSlot.className = 'hidden';

    function syncSelectToggleUi() {
      selectToggleBtn.className = selectMode
        ? 'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border-2 border-[var(--border-ink)] bg-[var(--pop-yellow)] text-[#111111] text-xs font-extrabold cursor-pointer shadow-[2px_2px_0_0_var(--shadow-ink)]'
        : 'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-surface-muted)] hover:bg-[var(--pop-yellow)] hover:text-[#111111] text-xs font-extrabold cursor-pointer transition-colors';
      selectToggleBtn.innerHTML = '';
      selectToggleBtn.appendChild(createIcon('mousePointer', 13));
      const lbl = document.createElement('span');
      lbl.textContent = selectMode ? 'Selesai Select' : 'Select';
      selectToggleBtn.appendChild(lbl);
      selectToggleBtn.setAttribute('aria-pressed', String(selectMode));

      selectToolbar.classList.toggle('hidden', !selectMode);
    }

    function getSelectedTextFromTokens() {
      if (selectedTokenIndices.size === 0) return activeDragText;
      const sorted = Array.from(selectedTokenIndices).sort((a, b) => a - b);
      return sorted
        .map((idx) => tokenized.tokens[idx]?.word || '')
        .filter(Boolean)
        .join(' ');
    }

    function renderExplanationPanel() {
      const textToExplain = getSelectedTextFromTokens().trim();
      if (!textToExplain) {
        explanationPanel.classList.add('hidden');
        explanationPanel.innerHTML = '';
        return;
      }

      const info = explainSelectedText({
        selectedText: textToExplain,
        fullSummary: currentSummaryText,
        topic,
        roadmap,
      });
      if (!info) {
        explanationPanel.classList.add('hidden');
        return;
      }

      explanationPanel.classList.remove('hidden');
      explanationPanel.innerHTML = '';

      const expTop = document.createElement('div');
      expTop.className = 'flex flex-wrap items-center justify-between gap-2';

      const expBadges = document.createElement('div');
      expBadges.className = 'flex flex-wrap items-center gap-1.5';

      const kindBadge = document.createElement('span');
      kindBadge.className =
        'px-2 py-0.5 rounded-md border border-[var(--border-ink)] bg-[var(--pop-yellow)] text-[#111111] text-[10px] font-extrabold';
      kindBadge.textContent = `Pembahasan · ${info.kindLabel}`;
      expBadges.appendChild(kindBadge);

      const countBadge = document.createElement('span');
      countBadge.className =
        'px-2 py-0.5 rounded-md border border-[var(--border-ink)] bg-[var(--bg-surface)] text-[10px] font-bold font-mono';
      countBadge.textContent = `${info.wordCount} kata dipilih`;
      expBadges.appendChild(countBadge);

      const closeExpBtn = document.createElement('button');
      closeExpBtn.type = 'button';
      closeExpBtn.className =
        'inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-[var(--border-ink)] bg-[var(--bg-surface)] hover:bg-[var(--pop-coral)] hover:text-[#111111] text-[10px] font-extrabold cursor-pointer';
      closeExpBtn.appendChild(createIcon('x', 11));
      const cTxt = document.createElement('span');
      cTxt.textContent = 'Tutup';
      closeExpBtn.appendChild(cTxt);
      closeExpBtn.addEventListener('click', () => {
        selectedTokenIndices.clear();
        activeDragText = '';
        renderSummaryBody();
        renderExplanationPanel();
      });

      expTop.append(expBadges, closeExpBtn);

      const quoteBox = document.createElement('p');
      quoteBox.className =
        'text-xs font-extrabold text-[var(--text-primary)] bg-[var(--bg-surface)]/80 border border-[var(--border-ink)]/30 rounded-lg px-3 py-2 italic line-clamp-3';
      quoteBox.textContent = `"${info.selectedText}"`;

      const meaningP = document.createElement('p');
      meaningP.className =
        'text-xs sm:text-sm font-medium text-[var(--text-primary)] leading-relaxed';
      meaningP.textContent = info.meaning;

      explanationPanel.append(expTop, quoteBox, meaningP);

      if (info.contextSentence && info.wordCount < 7) {
        const ctxP = document.createElement('p');
        ctxP.className =
          'text-[11px] sm:text-xs font-medium text-[var(--text-secondary)] bg-[var(--bg-surface)]/65 rounded-lg px-3 py-1.5 border border-[var(--border-ink)]/20';
        ctxP.textContent = `Konteks kalimat: "${info.contextSentence}"`;
        explanationPanel.appendChild(ctxP);
      }

      if (info.matchedTerms.length > 0) {
        const termsWrap = document.createElement('div');
        termsWrap.className = 'flex flex-col gap-1.5 pt-1';
        const termsLbl = document.createElement('span');
        termsLbl.className =
          'text-[10px] font-extrabold uppercase tracking-wider text-[var(--text-muted)]';
        termsLbl.textContent = 'Kamus Istilah dalam Pilihan Anda';
        termsWrap.appendChild(termsLbl);

        info.matchedTerms.forEach((mt) => {
          const item = document.createElement('div');
          item.className =
            'rounded-lg border border-[var(--border-ink)]/40 bg-[var(--bg-surface)] px-3 py-2 text-xs leading-relaxed';
          const strong = document.createElement('strong');
          strong.className = 'font-extrabold text-[var(--text-primary)] mr-1';
          strong.textContent = `${mt.term}:`;
          const defSpan = document.createElement('span');
          defSpan.className = 'text-[var(--text-secondary)]';
          defSpan.textContent = mt.definition;
          item.append(strong, defSpan);
          termsWrap.appendChild(item);
        });
        explanationPanel.appendChild(termsWrap);
      }

      if (info.practicalTip) {
        const tipP = document.createElement('p');
        tipP.className =
          'text-xs font-semibold text-[var(--text-secondary)] bg-[var(--bg-surface)]/70 rounded-lg px-3 py-2 border-l-4 border-[var(--pop-green)]';
        tipP.textContent = info.practicalTip;
        explanationPanel.appendChild(tipP);
      }

      const aiSelRow = document.createElement('div');
      aiSelRow.className = 'flex flex-wrap items-center gap-2 pt-1';

      const aiSelBtn = document.createElement('button');
      aiSelBtn.type = 'button';
      aiSelBtn.className = 'trove-btn trove-btn-secondary text-xs py-1.5 px-3';
      aiSelBtn.appendChild(createIcon('sparkles', 13));
      const aiSelTxt = document.createElement('span');
      aiSelTxt.textContent = 'Jelaskan Lebih Dalam dengan AI';
      aiSelBtn.appendChild(aiSelTxt);

      const aiSelResult = document.createElement('div');
      aiSelResult.className =
        'hidden w-full rounded-lg border border-[var(--border-ink)] bg-[var(--bg-surface)] p-3 text-xs leading-relaxed flex flex-col gap-2';

      aiSelBtn.addEventListener('click', async () => {
        aiSelBtn.disabled = true;
        aiSelTxt.textContent = 'Menyiapkan penjelasan AI...';
        aiSelResult.classList.remove('hidden');
        aiSelResult.textContent = 'Menghubungi Puter AI...';

        const res = await enrichTopicWithPuterAi({
          mode: 'explain-selection',
          topic,
          roadmap,
          selectedText: info.selectedText,
        });
        aiSelBtn.disabled = false;
        aiSelTxt.textContent = 'Jelaskan Lebih Dalam dengan AI';
        aiSelResult.innerHTML = '';

        if (res.ok) {
          const p = document.createElement('p');
          p.className = 'whitespace-pre-wrap text-[var(--text-primary)]';
          p.textContent = res.text;
          aiSelResult.appendChild(p);
        } else {
          const errP = document.createElement('p');
          errP.className = 'font-bold text-[var(--state-error-text)]';
          errP.textContent = res.error;
          aiSelResult.appendChild(errP);
          if (res.needsAuth) {
            const loginBtn = document.createElement('button');
            loginBtn.type = 'button';
            loginBtn.className = 'trove-btn trove-btn-primary text-xs py-1 px-3 self-start';
            loginBtn.textContent = 'Masuk Akun Puter Gratis';
            loginBtn.addEventListener('click', async () => {
              try {
                await signInPuterForRoadmap();
                showToast?.('Berhasil masuk Puter! Klik lagi untuk penjelasan AI.');
              } catch (e) {
                showToast?.(e instanceof Error ? e.message : 'Login gagal', 'error');
              }
            });
            aiSelResult.appendChild(loginBtn);
          }
        }
      });

      aiSelRow.append(aiSelBtn, aiSelResult);
      explanationPanel.appendChild(aiSelRow);
    }

    function renderSummaryBody() {
      summaryBody.innerHTML = '';
      tokenized = tokenizeSummary(currentSummaryText);

      if (!selectMode) {
        tokenized.paragraphs.forEach((para) => {
          const p = document.createElement('p');
          p.textContent = para;
          summaryBody.appendChild(p);
        });
        return;
      }

      tokenized.paragraphs.forEach((_, pIdx) => {
        const pWrap = document.createElement('div');
        pWrap.className = 'flex flex-wrap items-baseline gap-x-1 gap-y-1 leading-relaxed';
        const paraTokens = tokenized.tokens.filter((tk) => tk.paragraphIdx === pIdx);
        paraTokens.forEach((tk) => {
          const wBtn = document.createElement('button');
          wBtn.type = 'button';
          const isPicked = selectedTokenIndices.has(tk.idx);
          wBtn.className = isPicked
            ? 'px-1.5 py-0.5 rounded-md border border-[var(--border-ink)] bg-[var(--pop-yellow)] text-[#111111] font-extrabold cursor-pointer transition-colors'
            : 'px-1 py-0.5 rounded-md border border-transparent hover:border-[var(--border-ink)]/50 hover:bg-[var(--pop-butter)]/50 text-[var(--text-primary)] cursor-pointer transition-colors';
          wBtn.textContent = tk.word;
          wBtn.setAttribute('aria-pressed', String(isPicked));
          wBtn.addEventListener('click', () => {
            activeDragText = '';
            if (selectedTokenIndices.has(tk.idx)) {
              selectedTokenIndices.delete(tk.idx);
            } else {
              selectedTokenIndices.add(tk.idx);
            }
            renderSummaryBody();
            renderExplanationPanel();
          });
          pWrap.appendChild(wBtn);
        });
        summaryBody.appendChild(pWrap);
      });
    }

    const syncNativeTextSelection = () => {
      if (selectMode) return;
      const nativeSel = window.getSelection();
      const sel = nativeSel?.toString()?.trim() || '';
      const anchor = nativeSel?.anchorNode || null;
      if (sel.length >= 2 && anchor && summaryBody.contains(anchor)) {
        activeDragText = sel;
        dragTriggerBar.classList.remove('hidden');
      } else if (!activeDragText) {
        dragTriggerBar.classList.add('hidden');
      }
    };
    summaryBody.addEventListener('mouseup', syncNativeTextSelection);
    summaryBody.addEventListener('touchend', () => setTimeout(syncNativeTextSelection, 60));

    dragTriggerBtn.addEventListener('click', () => {
      const sel = window.getSelection()?.toString()?.trim() || activeDragText;
      if (!sel) return;
      activeDragText = sel;
      dragTriggerBar.classList.add('hidden');
      renderExplanationPanel();
    });

    selectToggleBtn.addEventListener('click', () => {
      selectMode = !selectMode;
      dragTriggerBar.classList.add('hidden');
      if (!selectMode) {
        selectedTokenIndices.clear();
        activeDragText = '';
        renderExplanationPanel();
      }
      syncSelectToggleUi();
      renderSummaryBody();
    });

    let sentenceCursor = 0;
    selectSentenceBtn.addEventListener('click', () => {
      if (tokenized.sentences.length === 0) return;
      const firstPicked = Array.from(selectedTokenIndices)[0];
      let targetSent = null;
      if (typeof firstPicked === 'number' && tokenized.tokens[firstPicked]) {
        const sIdx = tokenized.tokens[firstPicked].sentenceIdx;
        const currentSent = tokenized.sentences[sIdx];
        const sentLen = currentSent ? currentSent.endIdx - currentSent.startIdx + 1 : 0;
        const alreadyFullSentence =
          currentSent &&
          selectedTokenIndices.size === sentLen &&
          Array.from(selectedTokenIndices).every(
            (i) => i >= currentSent.startIdx && i <= currentSent.endIdx
          );
        const nextIdx = alreadyFullSentence ? (sIdx + 1) % tokenized.sentences.length : sIdx;
        targetSent = tokenized.sentences[nextIdx];
        sentenceCursor = nextIdx + 1;
      } else {
        targetSent = tokenized.sentences[sentenceCursor % tokenized.sentences.length];
        sentenceCursor += 1;
      }
      if (!targetSent) return;
      selectedTokenIndices.clear();
      activeDragText = '';
      for (let i = targetSent.startIdx; i <= targetSent.endIdx; i += 1) {
        selectedTokenIndices.add(i);
      }
      renderSummaryBody();
      renderExplanationPanel();
    });

    let paraCursor = 0;
    selectParaBtn.addEventListener('click', () => {
      if (tokenized.paragraphs.length === 0) return;
      const firstPicked = Array.from(selectedTokenIndices)[0];
      let targetParaIdx = 0;
      if (typeof firstPicked === 'number' && tokenized.tokens[firstPicked]) {
        const pIdx = tokenized.tokens[firstPicked].paragraphIdx;
        const pTokens = tokenized.tokens.filter((tk) => tk.paragraphIdx === pIdx);
        const alreadyFullPara =
          pTokens.length > 0 &&
          selectedTokenIndices.size === pTokens.length &&
          pTokens.every((tk) => selectedTokenIndices.has(tk.idx));
        targetParaIdx = alreadyFullPara ? (pIdx + 1) % tokenized.paragraphs.length : pIdx;
        paraCursor = targetParaIdx + 1;
      } else {
        targetParaIdx = paraCursor % tokenized.paragraphs.length;
        paraCursor += 1;
      }
      selectedTokenIndices.clear();
      activeDragText = '';
      tokenized.tokens
        .filter((tk) => tk.paragraphIdx === targetParaIdx)
        .forEach((tk) => selectedTokenIndices.add(tk.idx));
      renderSummaryBody();
      renderExplanationPanel();
    });

    selectAllBtn.addEventListener('click', () => {
      selectedTokenIndices.clear();
      activeDragText = '';
      tokenized.tokens.forEach((tk) => selectedTokenIndices.add(tk.idx));
      renderSummaryBody();
      renderExplanationPanel();
    });

    clearSelBtn.addEventListener('click', () => {
      selectedTokenIndices.clear();
      activeDragText = '';
      renderSummaryBody();
      renderExplanationPanel();
    });

    aiDeepenBtn.addEventListener('click', async () => {
      aiDeepenBtn.disabled = true;
      adTxt.textContent = 'Memproses...';
      aiExtraSlot.classList.remove('hidden');
      aiExtraSlot.className =
        'rounded-xl border-2 border-[var(--border-ink)] bg-[var(--pop-violet)]/15 p-3.5 text-xs leading-relaxed flex flex-col gap-2';
      aiExtraSlot.textContent = 'AI sedang menyusun analogi dan tips tambahan...';

      const res = await enrichTopicWithPuterAi({
        mode: 'deepen-summary',
        topic,
        roadmap,
      });

      aiDeepenBtn.disabled = false;
      adTxt.textContent = 'Perdalam AI';
      aiExtraSlot.innerHTML = '';

      if (res.ok) {
        const top = document.createElement('div');
        top.className = 'flex items-center justify-between gap-2';
        const tag = document.createElement('span');
        tag.className =
          'px-2 py-0.5 rounded bg-[var(--pop-violet)] text-[#111111] text-[10px] font-extrabold border border-[var(--border-ink)]';
        tag.textContent = 'Pendalaman AI (Analogi & Jebakan Pemula)';
        const hideBtn = document.createElement('button');
        hideBtn.type = 'button';
        hideBtn.className = 'text-[10px] font-bold underline cursor-pointer';
        hideBtn.textContent = 'Tutup';
        hideBtn.addEventListener('click', () => aiExtraSlot.classList.add('hidden'));
        top.append(tag, hideBtn);

        const txtP = document.createElement('p');
        txtP.className = 'whitespace-pre-wrap text-[var(--text-primary)]';
        txtP.textContent = res.text;

        aiExtraSlot.append(top, txtP);
      } else {
        const errP = document.createElement('p');
        errP.className = 'font-bold text-[var(--state-error-text)]';
        errP.textContent = res.error;
        aiExtraSlot.appendChild(errP);

        if (res.needsAuth) {
          const loginBtn = document.createElement('button');
          loginBtn.type = 'button';
          loginBtn.className = 'trove-btn trove-btn-primary text-xs py-1 px-3 self-start';
          loginBtn.textContent = 'Masuk Puter Gratis';
          loginBtn.addEventListener('click', async () => {
            try {
              await signInPuterForRoadmap();
              showToast?.('Berhasil masuk Puter! Klik Perdalam AI lagi.');
            } catch (e) {
              showToast?.(e instanceof Error ? e.message : 'Login gagal', 'error');
            }
          });
          aiExtraSlot.appendChild(loginBtn);
        }
      }
    });

    syncSelectToggleUi();
    renderSummaryBody();

    summaryCard.append(
      sumHeader,
      selectToolbar,
      summaryBody,
      dragTriggerBar,
      explanationPanel,
      aiExtraSlot
    );

    // Contoh Penerapan tertata rapi di dalam Bagian 2 (Ringkasan Inti)
    if (topic.example) {
      const exBox = document.createElement('div');
      exBox.className =
        'rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-surface-muted)] p-4 flex flex-col gap-2.5 mt-1';

      const exHead = document.createElement('div');
      exHead.className = 'flex items-center justify-between gap-2';

      const exTitleWrap = document.createElement('div');
      exTitleWrap.className = 'flex items-center gap-2';
      exTitleWrap.appendChild(createIcon('code', 15));
      const exTitle = document.createElement('span');
      exTitle.className = 'text-xs sm:text-sm font-extrabold text-[var(--text-primary)]';
      exTitle.textContent = topic.exampleTitle || 'Contoh Penerapan';
      exTitleWrap.appendChild(exTitle);

      const copyExBtn = document.createElement('button');
      copyExBtn.type = 'button';
      copyExBtn.className =
        'inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[var(--border-ink)] bg-[var(--bg-surface)] hover:bg-[var(--pop-yellow)] hover:text-[#111111] text-[11px] font-bold cursor-pointer transition-colors';
      copyExBtn.appendChild(createIcon('copy', 12));
      const copyExTxt = document.createElement('span');
      copyExTxt.textContent = 'Salin Contoh';
      copyExBtn.appendChild(copyExTxt);
      copyExBtn.addEventListener('click', async () => {
        try {
          await navigator.clipboard.writeText(topic.example);
          copyExTxt.textContent = 'Disalin!';
          showToast?.('Contoh disalin ke clipboard');
          setTimeout(() => {
            copyExTxt.textContent = 'Salin Contoh';
          }, 1600);
        } catch {
          showToast?.('Gagal menyalin contoh', 'error');
        }
      });

      exHead.append(exTitleWrap, copyExBtn);

      const exPre = document.createElement('pre');
      exPre.className =
        'rounded-lg border border-[var(--border-ink)]/30 bg-[var(--bg-canvas)] p-3 overflow-x-auto font-mono text-xs leading-relaxed text-[var(--text-primary)] whitespace-pre-wrap';
      exPre.textContent = topic.example;

      exBox.append(exHead, exPre);
      summaryCard.appendChild(exBox);
    }

    sectionEls.summary = summaryCard;

    // =========================================================================
    // BAGIAN 3: SOAL LATIHAN & PEMBAHASAN BENAR / SALAH
    // =========================================================================
    const quizCard = document.createElement('section');
    quizCard.className = 'trove-surface-sm rounded-2xl p-5 flex flex-col gap-3.5';

    const quizList = Array.isArray(topic.quizzes) ? [...topic.quizzes] : [];
    let quizIdx = 0;
    let pickedOptionIdx = null;

    const renderQuiz = () => {
      quizCard.innerHTML = '';

      const qHead = document.createElement('div');
      qHead.className =
        'flex flex-wrap items-center justify-between gap-2 pb-2 border-b-2 border-[var(--border-ink)]/15';

      const qTitleWrap = document.createElement('div');
      qTitleWrap.className = 'flex items-center gap-2';
      const qNum = document.createElement('span');
      qNum.className =
        'px-2 py-0.5 rounded-md border-2 border-[var(--border-ink)] bg-[var(--pop-coral)] text-[#111111] text-[11px] font-extrabold';
      qNum.textContent = 'Bagian 3';
      const qTitle = document.createElement('h3');
      qTitle.className = 'text-sm sm:text-base font-extrabold text-[var(--text-primary)]';
      qTitle.textContent = 'Soal & Pembahasan';
      qTitleWrap.append(qNum, qTitle);

      const qCount = document.createElement('span');
      qCount.className =
        'px-2.5 py-0.5 rounded-md border border-[var(--border-ink)] bg-[var(--bg-surface-muted)] text-[11px] font-extrabold font-mono';
      qCount.textContent =
        quizList.length > 0
          ? `Soal ${(quizIdx % quizList.length) + 1} / ${quizList.length}`
          : '0 Soal';

      qHead.append(qTitleWrap, qCount);
      quizCard.appendChild(qHead);

      if (quizList.length === 0) {
        const emptyQ = document.createElement('p');
        emptyQ.className = 'text-xs text-[var(--text-secondary)]';
        emptyQ.textContent = 'Belum ada soal bawaan untuk materi ini.';
        quizCard.appendChild(emptyQ);
        return;
      }

      const currentQ = quizList[quizIdx % quizList.length];

      const qPrompt = document.createElement('p');
      qPrompt.className = 'text-xs sm:text-sm font-bold text-[var(--text-primary)] leading-snug';
      qPrompt.textContent = currentQ.question;

      const optsCol = document.createElement('div');
      optsCol.className = 'grid grid-cols-1 gap-2';

      const letters = ['A', 'B', 'C', 'D'];
      (currentQ.options || []).forEach((optText, optIdx) => {
        const oBtn = document.createElement('button');
        oBtn.type = 'button';
        const answered = pickedOptionIdx !== null;
        const isCorrect = optIdx === currentQ.correctIndex;
        const isChosen = optIdx === pickedOptionIdx;

        let btnClass =
          'w-full text-left px-3.5 py-2.5 rounded-xl border-2 border-[var(--border-ink)] text-xs sm:text-sm font-semibold flex items-start gap-2.5 transition-colors cursor-pointer ';
        if (!answered) {
          btnClass +=
            'bg-[var(--bg-surface-muted)] hover:bg-[var(--pop-yellow)] hover:text-[#111111] text-[var(--text-primary)]';
        } else if (isCorrect) {
          btnClass += 'bg-[var(--pop-green)] text-[#111111] font-extrabold';
        } else if (isChosen && !isCorrect) {
          btnClass += 'bg-[var(--pop-coral)] text-[#111111] font-extrabold';
        } else {
          btnClass += 'bg-[var(--bg-surface-muted)] opacity-60 text-[var(--text-secondary)]';
        }
        oBtn.className = btnClass;

        const badge = document.createElement('span');
        badge.className =
          'w-6 h-6 rounded-md border border-[var(--border-ink)] bg-[var(--bg-surface)] text-[#111111] dark:text-[var(--text-primary)] text-[11px] font-extrabold flex items-center justify-center shrink-0';
        badge.textContent = letters[optIdx] || String(optIdx + 1);

        const txt = document.createElement('span');
        txt.className = 'flex-1 leading-snug';
        txt.textContent = optText;

        oBtn.append(badge, txt);
        oBtn.addEventListener('click', () => {
          pickedOptionIdx = optIdx;
          renderQuiz();
        });
        optsCol.appendChild(oBtn);
      });

      quizCard.append(qPrompt, optsCol);

      if (pickedOptionIdx !== null) {
        const isRight = pickedOptionIdx === currentQ.correctIndex;
        const fbBox = document.createElement('div');
        fbBox.className = isRight
          ? 'rounded-xl border-2 border-[var(--border-ink)] bg-[var(--pop-green)]/30 p-3.5 flex flex-col gap-1.5 text-xs sm:text-sm'
          : 'rounded-xl border-2 border-[var(--border-ink)] bg-[var(--pop-coral)]/25 p-3.5 flex flex-col gap-1.5 text-xs sm:text-sm';

        const fbHead = document.createElement('div');
        fbHead.className = 'flex items-center gap-1.5 font-extrabold text-[var(--text-primary)]';
        fbHead.appendChild(createIcon(isRight ? 'checkCircle' : 'alert', 16));
        const fbStatus = document.createElement('span');
        fbStatus.textContent = isRight
          ? 'Jawaban Kamu Benar!'
          : `Kurang Tepat (Jawaban Benar: ${letters[currentQ.correctIndex] || 'A'})`;
        fbHead.appendChild(fbStatus);
        fbBox.appendChild(fbHead);

        if (!isRight) {
          const specificWrong =
            Array.isArray(currentQ.wrongExplanations) &&
            currentQ.wrongExplanations[pickedOptionIdx]
              ? currentQ.wrongExplanations[pickedOptionIdx]
              : `Pilihan ${letters[pickedOptionIdx]} bukan konsep inti yang tepat untuk pertanyaan ini.`;
          const wP = document.createElement('p');
          wP.className = 'text-xs font-semibold text-[var(--text-primary)] leading-relaxed';
          wP.textContent = `Mengapa pilihanmu salah: ${specificWrong}`;
          fbBox.appendChild(wP);
        }

        const cP = document.createElement('p');
        cP.className = 'text-xs font-medium text-[var(--text-primary)] leading-relaxed';
        cP.textContent = `Pembahasan Benar: ${currentQ.correctExplanation}`;
        fbBox.appendChild(cP);

        quizCard.appendChild(fbBox);
      }

      const qFooter = document.createElement('div');
      qFooter.className = 'flex flex-wrap items-center gap-2 pt-1';

      const retryQBtn = document.createElement('button');
      retryQBtn.type = 'button';
      retryQBtn.className = 'trove-btn trove-btn-secondary text-xs py-1.5 px-3';
      retryQBtn.appendChild(createIcon('refresh', 13));
      const rqTxt = document.createElement('span');
      rqTxt.textContent = 'Ulangi Soal';
      retryQBtn.appendChild(rqTxt);
      retryQBtn.addEventListener('click', () => {
        pickedOptionIdx = null;
        renderQuiz();
      });
      qFooter.appendChild(retryQBtn);

      if (quizList.length > 1) {
        const nextQBtn = document.createElement('button');
        nextQBtn.type = 'button';
        nextQBtn.className = 'trove-btn trove-btn-primary text-xs py-1.5 px-3';
        const nqTxt = document.createElement('span');
        nqTxt.textContent = 'Soal Berikutnya';
        nextQBtn.append(nqTxt, createIcon('arrowRight', 13));
        nextQBtn.addEventListener('click', () => {
          quizIdx = (quizIdx + 1) % quizList.length;
          pickedOptionIdx = null;
          renderQuiz();
        });
        qFooter.appendChild(nextQBtn);
      }

      const quizAuthSlot = document.createElement('div');
      quizAuthSlot.className =
        'hidden rounded-lg border border-[var(--border-ink)] bg-[var(--bg-surface-muted)] p-3 text-xs flex flex-wrap items-center justify-between gap-2';

      const genAiQBtn = document.createElement('button');
      genAiQBtn.type = 'button';
      genAiQBtn.className =
        'ml-auto inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border-2 border-[var(--border-ink)] bg-[var(--pop-violet)]/35 hover:bg-[var(--pop-yellow)] text-[#111111] dark:text-[var(--text-primary)] hover:text-[#111111] text-[11px] font-extrabold cursor-pointer transition-colors';
      genAiQBtn.appendChild(createIcon('sparkles', 12));
      const gqTxt = document.createElement('span');
      gqTxt.textContent = '+ Soal AI';
      genAiQBtn.appendChild(gqTxt);
      genAiQBtn.addEventListener('click', async () => {
        genAiQBtn.disabled = true;
        gqTxt.textContent = 'Membuat soal...';
        quizAuthSlot.classList.add('hidden');
        quizAuthSlot.innerHTML = '';
        const res = await enrichTopicWithPuterAi({
          mode: 'extra-quiz',
          topic,
          roadmap,
        });
        genAiQBtn.disabled = false;
        gqTxt.textContent = '+ Soal AI';
        if (res.ok && res.quiz) {
          quizList.push(res.quiz);
          quizIdx = quizList.length - 1;
          pickedOptionIdx = null;
          renderQuiz();
          showToast?.('Soal latihan baru ditambahkan oleh AI!');
        } else {
          showToast?.(res.error || 'Gagal membuat soal AI', 'error');
          if (res.needsAuth) {
            quizAuthSlot.classList.remove('hidden');
            const msg = document.createElement('span');
            msg.className = 'font-bold text-[var(--state-error-text)]';
            msg.textContent = res.error;
            const loginBtn = document.createElement('button');
            loginBtn.type = 'button';
            loginBtn.className = 'trove-btn trove-btn-primary text-xs py-1 px-3';
            loginBtn.textContent = 'Masuk Puter Gratis';
            loginBtn.addEventListener('click', async () => {
              try {
                await signInPuterForRoadmap();
                quizAuthSlot.classList.add('hidden');
                showToast?.('Berhasil masuk Puter! Klik + Soal AI lagi.');
              } catch (e) {
                showToast?.(e instanceof Error ? e.message : 'Login gagal', 'error');
              }
            });
            quizAuthSlot.append(msg, loginBtn);
          }
        }
      });
      qFooter.appendChild(genAiQBtn);

      quizCard.append(qFooter, quizAuthSlot);
    };

    renderQuiz();
    sectionEls.quiz = quizCard;

    sectionPanelsHost.append(sourcesCard, summaryCard, quizCard);
    applySectionFilter(state.activeTopicSection || 'all');
    wrap.appendChild(sectionPanelsHost);

    return wrap;
  }

  function renderDetailView(roadmap) {
    const ordered = buildOrderedTopicEntries(roadmap);
    if (state.selectedTopicId) {
      const selectedEntry = ordered.byId.get(state.selectedTopicId);
      if (selectedEntry) {
        return renderSelectedTopicView(roadmap, selectedEntry, ordered);
      }
      state.selectedTopicId = null;
    }

    const catalog = state.catalog;
    const categories = Array.isArray(catalog?.categories) ? catalog.categories : [];
    const category = categories.find((c) => c.id === roadmap.categoryId);
    const phases = Array.isArray(roadmap?.phases) ? roadmap.phases : [];
    const totalTopics = countTopicsInRoadmap(roadmap);

    const topicTitleMap = new Map();
    ordered.entries.forEach(({ topic }) => {
      if (topic?.id) topicTitleMap.set(topic.id, topic.title || topic.id);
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
      state.selectedTopicId = null;
      syncRoadmapHashUrl(null, null);
      render();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });

    const rightNavInfo = document.createElement('div');
    rightNavInfo.className = 'flex flex-wrap items-center gap-2';

    const crumb = document.createElement('span');
    crumb.className = 'text-xs font-bold text-[var(--text-secondary)]';
    crumb.textContent = category ? `Kategori: ${category.name}` : 'Detail Roadmap';

    const progressPill = document.createElement('span');
    progressPill.className =
      'px-2.5 py-1 rounded-lg border-2 border-[var(--border-ink)] bg-[var(--pop-butter)] text-[#111111] text-xs font-extrabold font-mono';

    rightNavInfo.append(crumb, progressPill);
    navCard.append(backBtn, rightNavInfo);
    wrap.appendChild(navCard);

    // Roadmap Hero Card
    const hero = document.createElement('section');
    hero.className = 'trove-surface-sm rounded-2xl p-5 sm:p-6 flex flex-col gap-3.5';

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
    lBadge.textContent = roadmap.level || 'Beginner → Advanced';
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

    // Progress Bar Tahap 1 & Status Perdalam
    const progressWrap = document.createElement('div');
    progressWrap.className =
      'rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-surface-muted)] p-3 flex flex-col gap-2';

    const progressTop = document.createElement('div');
    progressTop.className = 'flex flex-wrap items-center justify-between gap-2 text-xs font-extrabold';
    const progressLabel = document.createElement('span');
    const progressPct = document.createElement('span');
    progressPct.className = 'font-mono';
    progressTop.append(progressLabel, progressPct);

    const barTrack = document.createElement('div');
    barTrack.className =
      'w-full h-2.5 rounded-full border-2 border-[var(--border-ink)] bg-[var(--bg-surface)] overflow-hidden';
    const barFill = document.createElement('div');
    barFill.className = 'h-full bg-[var(--pop-green)] transition-all duration-300';
    barTrack.appendChild(barFill);

    const perdalamBanner = document.createElement('div');
    perdalamBanner.className =
      'hidden mt-1 rounded-xl border-2 border-[var(--border-ink)] bg-[var(--pop-green)]/30 px-3.5 py-2 flex flex-wrap items-center justify-between gap-2';
    const pbTxt = document.createElement('span');
    pbTxt.className = 'text-xs font-extrabold text-[var(--text-primary)]';
    pbTxt.textContent =
      'Tahap 1 selesai! Lanjutkan ke bagian "Perdalam (Jika Tahap 1 Sudah Selesai)" di bawah.';
    const pbJump = document.createElement('button');
    pbJump.type = 'button';
    pbJump.className = 'trove-btn trove-btn-primary text-xs py-1 px-3';
    pbJump.textContent = 'Lompat ke Perdalam';
    pbJump.addEventListener('click', () => {
      const target = wrap.querySelector('[data-phase-perdalam="true"]');
      if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
    perdalamBanner.append(pbTxt, pbJump);

    progressWrap.append(progressTop, barTrack, perdalamBanner);

    const syncProgressUi = () => {
      const p = getRoadmapProgress(roadmap, state.completedMap);
      const pct = p.stage1Total > 0 ? Math.round((p.stage1Done / p.stage1Total) * 100) : 0;
      progressPill.textContent = `Progres: ${p.done}/${p.total} materi`;
      progressLabel.textContent = `Progres Tahap 1: ${p.stage1Done} / ${p.stage1Total} materi`;
      progressPct.textContent = `${pct}%`;
      barFill.style.width = `${pct}%`;
      perdalamBanner.classList.toggle('hidden', !p.stage1Finished);
    };
    syncProgressUi();

    hero.append(badges, h2, sum, progressWrap);

    if (phases.length > 0) {
      const jumpWrap = document.createElement('div');
      jumpWrap.className =
        'flex flex-wrap items-center gap-2 pt-2 border-t-2 border-[var(--border-ink)]/15';
      const jumpLbl = document.createElement('span');
      jumpLbl.className = 'text-xs font-extrabold text-[var(--text-muted)]';
      jumpLbl.textContent = 'Urutan Fase:';
      jumpWrap.appendChild(jumpLbl);

      phases.forEach((ph, idx) => {
        const isP = Boolean(ph.isPerdalam || ph.id === 'perdalam');
        const jBtn = document.createElement('button');
        jBtn.type = 'button';
        jBtn.className = isP
          ? 'px-3 py-1 rounded-lg border-2 border-[var(--border-ink)] bg-[var(--pop-violet)] text-[#111111] hover:bg-[var(--pop-yellow)] text-xs font-extrabold cursor-pointer transition-colors shadow-[2px_2px_0_0_var(--shadow-ink)]'
          : 'px-2.5 py-1 rounded-lg border-2 border-[var(--border-ink)] bg-[var(--bg-surface-muted)] hover:bg-[var(--pop-yellow)] hover:text-[#111111] text-xs font-bold cursor-pointer transition-colors';
        jBtn.textContent = isP ? `★ ${ph.title}` : `${idx + 1}. ${ph.title}`;
        jBtn.addEventListener('click', () => {
          const target = wrap.querySelector(
            `[data-phase-id="${CSS.escape(ph.id || String(idx))}"]`
          );
          if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        });
        jumpWrap.appendChild(jBtn);
      });
      hero.appendChild(jumpWrap);
    }

    wrap.appendChild(hero);

    // === Daftar Fase & Kartu Topik Ringkas (seperti versi screenshot — klik materi untuk buka 3 bagian) ===
    const phasesList = document.createElement('div');
    phasesList.className = 'flex flex-col gap-5';

    phases.forEach((phase, pIdx) => {
      const isPerdalam = Boolean(phase.isPerdalam || phase.id === 'perdalam');
      const topics = Array.isArray(phase?.topics) ? phase.topics : [];
      const phaseCard = document.createElement('section');
      phaseCard.className = isPerdalam
        ? 'trove-surface-sm rounded-2xl p-4 sm:p-6 flex flex-col gap-3.5 scroll-mt-24 border-2 border-[var(--border-ink)] bg-[var(--pop-violet)]/12'
        : 'trove-surface-sm rounded-2xl p-4 sm:p-6 flex flex-col gap-3.5 scroll-mt-24';
      phaseCard.setAttribute('data-phase-id', phase.id || String(pIdx));
      if (isPerdalam) phaseCard.setAttribute('data-phase-perdalam', 'true');

      const phaseHeader = document.createElement('div');
      phaseHeader.className = 'flex flex-col gap-1.5 pb-2.5 border-b-2 border-[var(--border-ink)]';

      const phaseTopLine = document.createElement('div');
      phaseTopLine.className = 'flex flex-wrap items-center justify-between gap-2';

      const phaseTitleRow = document.createElement('div');
      phaseTitleRow.className = 'flex flex-wrap items-center gap-2.5';

      const phaseNum = document.createElement('span');
      phaseNum.className = isPerdalam
        ? 'inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg border-2 border-[var(--border-ink)] bg-[var(--pop-violet)] text-[#111111] text-xs font-extrabold shadow-[2px_2px_0_0_var(--shadow-ink)]'
        : 'inline-flex items-center px-2.5 py-0.5 rounded-lg border-2 border-[var(--border-ink)] bg-[var(--pop-yellow)] text-[#111111] text-xs font-extrabold shadow-[2px_2px_0_0_var(--shadow-ink)]';
      phaseNum.textContent = isPerdalam ? '★ Perdalam' : `Fase ${pIdx + 1}`;

      const phaseTitle = document.createElement('h3');
      phaseTitle.className = 'text-base sm:text-lg font-extrabold text-[var(--text-primary)]';
      phaseTitle.textContent = phase.title || `Fase ${pIdx + 1}`;

      phaseTitleRow.append(phaseNum, phaseTitle);

      const topicCountBadge = document.createElement('span');
      topicCountBadge.className = 'text-xs font-bold font-mono text-[var(--text-muted)]';
      topicCountBadge.textContent = `${topics.length} materi`;

      phaseTopLine.append(phaseTitleRow, topicCountBadge);
      phaseHeader.appendChild(phaseTopLine);

      if (phase.description) {
        const phDesc = document.createElement('p');
        phDesc.className = 'text-xs sm:text-sm font-medium text-[var(--text-secondary)]';
        phDesc.textContent = phase.description;
        phaseHeader.appendChild(phDesc);
      }

      phaseCard.appendChild(phaseHeader);

      const topicsStack = document.createElement('div');
      topicsStack.className = 'flex flex-col gap-3';

      topics.forEach((topic, tIdx) => {
        const tCard = document.createElement('article');
        tCard.className =
          'rounded-2xl border-2 border-[var(--border-ink)] bg-[var(--bg-surface-muted)] p-4 flex flex-col gap-2.5 scroll-mt-24 hover:bg-[var(--bg-surface)] transition-colors';
        if (topic.id) tCard.setAttribute('data-topic-id', topic.id);

        const doneKey = `${roadmap.id}::${topic.id}`;

        const tTop = document.createElement('div');
        tTop.className = 'flex items-start justify-between gap-2.5';

        const tLeft = document.createElement('div');
        tLeft.className = 'flex items-start gap-2.5 min-w-0 flex-1';

        const seq = document.createElement('span');
        seq.className =
          'w-7 h-7 rounded-lg border-2 border-[var(--border-ink)] bg-[var(--bg-surface)] text-xs font-extrabold font-mono flex items-center justify-center shrink-0 mt-0.5';
        seq.textContent = String(tIdx + 1);

        const tTitleBlock = document.createElement('div');
        tTitleBlock.className = 'min-w-0 flex-1';

        const tTitleBtn = document.createElement('button');
        tTitleBtn.type = 'button';
        tTitleBtn.className =
          'text-left text-sm sm:text-base font-extrabold text-[var(--text-primary)] hover:underline leading-snug cursor-pointer';
        tTitleBtn.textContent = topic.title || '-';
        tTitleBtn.addEventListener('click', () => openTopicWorkspace(roadmap, topic.id, 'all'));
        tTitleBlock.appendChild(tTitleBtn);

        if (topic.description) {
          const tDesc = document.createElement('p');
          tDesc.className =
            'text-xs sm:text-sm font-medium text-[var(--text-secondary)] leading-relaxed mt-0.5';
          tDesc.textContent = topic.description;
          tTitleBlock.appendChild(tDesc);
        }

        tLeft.append(seq, tTitleBlock);

        const tLvl = document.createElement('span');
        tLvl.className = `inline-flex items-center px-2 py-0.5 rounded-md border-2 border-[var(--border-ink)] text-[11px] font-extrabold shrink-0 ${getLevelBadgeClass(topic.level)}`;
        tLvl.textContent = topic.level || 'Beginner';

        tTop.append(tLeft, tLvl);
        tCard.appendChild(tTop);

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
              } else {
                openTopicWorkspace(roadmap, pid, 'all');
              }
            });
            preRow.appendChild(pBtn);
          });
          tCard.appendChild(preRow);
        }

        const resources = Array.isArray(topic.resources)
          ? topic.resources.filter((res) => isSafeHttpUrl(res?.url))
          : [];
        if (resources.length > 0) {
          const resWrap = document.createElement('div');
          resWrap.className = 'flex flex-col gap-1.5';

          const resLbl = document.createElement('span');
          resLbl.className =
            'text-[10px] font-extrabold uppercase tracking-wider text-[var(--text-muted)]';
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
              'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-surface)] hover:bg-[var(--pop-green)] hover:text-[#111111] text-xs font-extrabold transition-colors';

            const tSpan = document.createElement('span');
            tSpan.textContent = res.title || res.url;

            const typeSpan = document.createElement('span');
            typeSpan.className =
              'px-1.5 py-0.5 rounded bg-[var(--bg-surface-muted)] text-[10px] font-bold text-[var(--text-secondary)] border border-[var(--border-ink)]/30';
            typeSpan.textContent = formatResourceType(res.type);

            a.append(tSpan, typeSpan, createIcon('externalLink', 12, 'shrink-0'));
            resLinks.appendChild(a);
          });

          resWrap.appendChild(resLinks);
          tCard.appendChild(resWrap);
        }

        // Baris Aksi Ringkas: Buka 3 Bagian Materi + Tandai Selesai
        const cardActions = document.createElement('div');
        cardActions.className =
          'flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--border-ink)]/15';

        const openTopicBtn = document.createElement('button');
        openTopicBtn.type = 'button';
        openTopicBtn.className = 'trove-btn trove-btn-primary text-xs py-1.5 px-3';
        const otLbl = document.createElement('span');
        otLbl.textContent = 'Buka Materi (Sumber · Ringkasan · Soal)';
        openTopicBtn.append(otLbl, createIcon('arrowRight', 14));
        openTopicBtn.addEventListener('click', () => openTopicWorkspace(roadmap, topic.id, 'all'));

        const doneBtn = document.createElement('button');
        doneBtn.type = 'button';
        const syncDoneBtn = () => {
          const isDone = Boolean(state.completedMap[doneKey]);
          doneBtn.className = isDone
            ? 'inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border-2 border-[var(--border-ink)] bg-[var(--pop-green)] text-[#111111] text-[11px] font-extrabold cursor-pointer shadow-[2px_2px_0_0_var(--shadow-ink)]'
            : 'inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-surface)] hover:bg-[var(--pop-butter)] hover:text-[#111111] text-[11px] font-bold cursor-pointer';
          doneBtn.innerHTML = '';
          doneBtn.appendChild(createIcon(isDone ? 'checkCircle' : 'check', 13));
          const txt = document.createElement('span');
          txt.textContent = isDone ? 'Selesai' : 'Tandai Selesai';
          doneBtn.appendChild(txt);
          doneBtn.setAttribute('aria-pressed', String(isDone));
        };
        syncDoneBtn();
        doneBtn.addEventListener('click', () => {
          state.completedMap[doneKey] = !state.completedMap[doneKey];
          saveCompletedMap(state.completedMap);
          syncDoneBtn();
          syncProgressUi();
          showToast?.(
            state.completedMap[doneKey]
              ? `Materi "${topic.title}" ditandai selesai`
              : `Status selesai "${topic.title}" dibatalkan`
          );
        });

        cardActions.append(openTopicBtn, doneBtn);
        tCard.appendChild(cardActions);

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
      state.selectedTopicId = null;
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
