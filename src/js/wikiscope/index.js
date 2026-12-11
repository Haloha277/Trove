import { createIcon } from '../icons.js';
import { createDropdown } from '../dropdown.js';
import { wikiscopeApi } from './api.js';
import { sanitizeAndRenderArticleHtml } from './sanitize-article.js';

const WIKIDATA_PROP_LABELS = {
  P31: 'Jenis / Kategori',
  P279: 'Subkelas dari',
  P17: 'Negara',
  P131: 'Lokasi administratif',
  P36: 'Ibu kota',
  P37: 'Bahasa resmi',
  P112: 'Pendiri',
  P571: 'Didirikan',
  P576: 'Dibubarkan',
  P569: 'Tanggal lahir',
  P570: 'Tanggal wafat',
  P27: 'Kewarganegaraan',
  P106: 'Pekerjaan / Bidang',
  P1082: 'Populasi',
  P2046: 'Luas wilayah',
  P856: 'Situs resmi',
  P18: 'Berkas gambar',
  P154: 'Logo',
  P276: 'Lokasi',
  P495: 'Negara asal',
  P136: 'Genre',
  P50: 'Penulis / Pencipta',
  P61: 'Penemu',
  P138: 'Dinamai menurut',
  P361: 'Bagian dari',
  P527: 'Terdiri dari',
  P155: 'Didahului oleh',
  P156: 'Diikuti oleh',
};

function stripHtmlText(raw) {
  if (!raw || typeof raw !== 'string') return '';
  if (!raw.includes('<') && !raw.includes('&')) return raw.trim();
  const doc = new DOMParser().parseFromString(raw, 'text/html');
  return (doc.body.textContent || '').replace(/\s+/g, ' ').trim();
}

function extractLastSegment(uriOrId) {
  const s = String(uriOrId || '').trim();
  if (!s) return '-';
  const parts = s.split('/');
  return parts[parts.length - 1] || s;
}

function normalizeImageUrl(url) {
  if (!url || typeof url !== 'string') return '';
  if (url.startsWith('//')) return `https:${url}`;
  return url;
}

export function renderWikiscopeTool() {
  const root = document.createElement('div');
  root.className = 'flex flex-col gap-5 trove-fade-in';

  const state = {
    lang: 'id',
    languages: [
      { code: 'id', name: 'Bahasa Indonesia' },
      { code: 'en', name: 'English' },
      { code: 'ja', name: '日本語' },
      { code: 'de', name: 'Deutsch' },
      { code: 'fr', name: 'Français' },
      { code: 'es', name: 'Español' },
      { code: 'ar', name: 'العربية' },
      { code: 'zh', name: '中文' },
    ],

    // View state: Home Discovery -> Unified Search -> Unified Article Reader (or Inline Entity)
    searchQuery: '',
    searchLoading: false,
    searchError: null,
    searchArticles: [],
    searchLeadSummary: null,
    searchMedia: [],
    searchEntities: [],

    activeTitle: null,
    articleLoading: false,
    articleError: null,
    articleData: {
      summary: null,
      full: null,
      sections: [],
      related: [],
      categories: [],
      media: [],
      wikidata: null,
      wikidataRelations: [],
      history: null,
      pageviews: null,
    },

    activeEntityQid: null,
    entityLoading: false,
    entityError: null,
    entityDetail: null,
    entityRelations: [],

    homeLoading: false,
    homeData: {
      featured: null,
      random: null,
      trending: [],
    },
  };

  let activeController = new AbortController();
  let homeController = new AbortController();

  // ==================== LIGHTBOX MODAL UNTUK GAMBAR COMMONS / ARTIKEL ====================
  function openMediaLightbox(item) {
    const existing = document.getElementById('wikiscope-lightbox');
    if (existing) existing.remove();

    const overlay = document.createElement('div');
    overlay.id = 'wikiscope-lightbox';
    overlay.className =
      'fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');

    const modal = document.createElement('div');
    modal.className =
      'w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-2xl border border-slate-700/60 bg-slate-900 text-slate-100 shadow-2xl p-4 sm:p-6 flex flex-col gap-4';

    const head = document.createElement('div');
    head.className = 'flex items-start justify-between gap-3';
    const titleEl = document.createElement('h3');
    titleEl.className = 'text-sm sm:text-base font-bold text-white leading-snug';
    titleEl.textContent = stripHtmlText(item.title || 'Wikimedia Commons Media');

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className =
      'w-9 h-9 rounded-lg border border-slate-700 bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center justify-center shrink-0 cursor-pointer';
    closeBtn.setAttribute('aria-label', 'Tutup preview');
    closeBtn.appendChild(createIcon('x', 18));

    const close = () => {
      document.removeEventListener('keydown', onKey);
      overlay.remove();
    };
    const onKey = (ev) => {
      if (ev.key === 'Escape') close();
    };
    document.addEventListener('keydown', onKey);
    closeBtn.addEventListener('click', close);
    overlay.addEventListener('click', (ev) => {
      if (ev.target === overlay) close();
    });

    head.append(titleEl, closeBtn);

    const imgWrap = document.createElement('div');
    imgWrap.className =
      'rounded-xl overflow-hidden bg-slate-950 border border-slate-800 flex items-center justify-center max-h-[60vh]';
    const img = document.createElement('img');
    img.src = normalizeImageUrl(item.url || item.thumbnail || item.thumbnailUrl);
    img.alt = titleEl.textContent;
    img.referrerPolicy = 'no-referrer';
    img.className = 'max-h-[58vh] w-auto max-w-full object-contain';
    imgWrap.appendChild(img);

    const metaBox = document.createElement('div');
    metaBox.className = 'flex flex-col gap-1.5 text-xs text-slate-300';
    const descClean = stripHtmlText(item.description || '');
    if (descClean) {
      const p = document.createElement('p');
      p.className = 'text-slate-200 leading-relaxed';
      p.textContent = descClean;
      metaBox.appendChild(p);
    }

    const detailsRow = document.createElement('div');
    detailsRow.className = 'flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-slate-400 pt-1';
    const artistClean = stripHtmlText(item.artist || '');
    if (artistClean) {
      const sp = document.createElement('span');
      sp.textContent = `Pembuat: ${artistClean}`;
      detailsRow.appendChild(sp);
    }
    if (item.license) {
      const sp = document.createElement('span');
      sp.textContent = `Lisensi: ${item.license}`;
      detailsRow.appendChild(sp);
    }
    if (item.width && item.height) {
      const sp = document.createElement('span');
      sp.textContent = `Resolusi: ${item.width} × ${item.height}`;
      detailsRow.appendChild(sp);
    }
    if (detailsRow.childElementCount > 0) {
      metaBox.appendChild(detailsRow);
    }

    const foot = document.createElement('div');
    foot.className = 'flex flex-wrap items-center justify-end gap-2 pt-1';
    if (item.descriptionUrl || item.url) {
      const link = document.createElement('a');
      link.href = item.descriptionUrl || item.url;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.className =
        'inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-teal-600 hover:bg-teal-500 text-white text-xs font-semibold';
      link.appendChild(createIcon('externalLink', 14));
      const sp = document.createElement('span');
      sp.textContent = 'Buka di Wikimedia Commons';
      link.appendChild(sp);
      foot.appendChild(link);
    }

    modal.append(head, imgWrap, metaBox, foot);
    overlay.appendChild(modal);
    document.body.appendChild(overlay);

    // Enrich with full metadata in background if title looks like File:...
    if (item.title && /^File:/i.test(item.title)) {
      wikiscopeApi
        .mediaMetadata(item.title)
        .then((res) => {
          const m = res?.data;
          if (!m || !overlay.isConnected) return;
          if (m.url && img.src !== m.url) img.src = normalizeImageUrl(m.url);
          const extra = [];
          if (m.artist) extra.push(`Pembuat: ${stripHtmlText(m.artist)}`);
          if (m.license) extra.push(`Lisensi: ${m.license}`);
          if (m.attribution) extra.push(`Atribusi: ${stripHtmlText(m.attribution)}`);
          if (extra.length > 0) {
            detailsRow.innerHTML = '';
            extra.forEach((txt) => {
              const s = document.createElement('span');
              s.textContent = txt;
              detailsRow.appendChild(s);
            });
            if (!detailsRow.parentNode) metaBox.appendChild(detailsRow);
          }
        })
        .catch(() => {});
    }
  }

  // ==================== HEADER PENCARIAN TERPADU (ALA WIKIPEDIA) ====================
  const searchHeader = document.createElement('div');
  searchHeader.className = 'sci-card p-4 sm:p-5 flex flex-col gap-3.5';

  const topRow = document.createElement('div');
  topRow.className = 'flex flex-col lg:flex-row lg:items-center gap-3';

  const searchForm = document.createElement('form');
  searchForm.className = 'flex-1 flex flex-col sm:flex-row gap-2.5';

  const searchInputWrap = document.createElement('div');
  searchInputWrap.className = 'relative flex-1';
  const searchInput = document.createElement('input');
  searchInput.type = 'search';
  searchInput.placeholder =
    'Cari artikel Wikipedia, gambar Commons, atau entitas Wikidata (mis. Borobudur, Alan Turing, DNA)...';
  searchInput.value = state.searchQuery;
  searchInput.className = 'sci-input pl-10';

  const searchIconHolder = document.createElement('span');
  searchIconHolder.className =
    'pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--sci-text-muted)]';
  searchIconHolder.appendChild(createIcon('search', 16));
  searchInputWrap.append(searchIconHolder, searchInput);

  const searchBtn = document.createElement('button');
  searchBtn.type = 'submit';
  searchBtn.className = 'sci-btn sci-btn-primary text-xs sm:text-sm shrink-0';
  searchBtn.appendChild(createIcon('search', 16));
  const searchBtnText = document.createElement('span');
  searchBtnText.textContent = 'Cari';
  searchBtn.appendChild(searchBtnText);

  searchForm.append(searchInputWrap, searchBtn);

  const controlsRight = document.createElement('div');
  controlsRight.className = 'flex flex-wrap items-center gap-2 shrink-0';

  const langDropHost = document.createElement('div');
  langDropHost.className = 'w-full sm:w-48';

  const homeBtn = document.createElement('button');
  homeBtn.type = 'button';
  homeBtn.className = 'sci-btn text-xs';
  homeBtn.appendChild(createIcon('home', 15));
  const homeLbl = document.createElement('span');
  homeLbl.textContent = 'Halaman Utama';
  homeBtn.appendChild(homeLbl);
  homeBtn.addEventListener('click', () => {
    activeController.abort();
    state.activeTitle = null;
    state.activeEntityQid = null;
    state.searchQuery = '';
    state.searchError = null;
    state.searchArticles = [];
    state.searchLeadSummary = null;
    state.searchMedia = [];
    state.searchEntities = [];
    searchInput.value = '';
    renderBody();
  });

  const randomBtn = document.createElement('button');
  randomBtn.type = 'button';
  randomBtn.className = 'sci-btn text-xs';
  randomBtn.appendChild(createIcon('sparkles', 15));
  const rndLbl = document.createElement('span');
  rndLbl.textContent = 'Artikel Acak';
  randomBtn.appendChild(rndLbl);
  randomBtn.addEventListener('click', async () => {
    randomBtn.disabled = true;
    rndLbl.textContent = 'Memilih...';
    try {
      const res = await wikiscopeApi.discoverRandom(state.lang);
      const t = res?.data?.title;
      if (t) await openArticle(t);
    } catch {
      // ignore
    } finally {
      randomBtn.disabled = false;
      rndLbl.textContent = 'Artikel Acak';
    }
  });

  controlsRight.append(langDropHost, homeBtn, randomBtn);
  topRow.append(searchForm, controlsRight);

  // Quick topic bar
  const quickRow = document.createElement('div');
  quickRow.className = 'flex flex-wrap items-center gap-2 text-xs';
  const quickLbl = document.createElement('span');
  quickLbl.className = 'font-medium text-[var(--sci-text-muted)]';
  quickLbl.textContent = 'Jelajahi cepat:';
  quickRow.appendChild(quickLbl);

  ['Borobudur', 'Alan Turing', 'Tata Surya', 'DNA', 'Indonesia'].forEach((topic) => {
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'sci-chip';
    chip.textContent = topic;
    chip.addEventListener('click', () => openArticle(topic));
    quickRow.appendChild(chip);
  });

  searchHeader.append(topRow, quickRow);

  const bodyHost = document.createElement('div');
  bodyHost.className = 'flex flex-col gap-5';

  function renderLangDropdown() {
    langDropHost.innerHTML = '';
    const drop = createDropdown({
      ariaLabel: 'Bahasa Wikipedia',
      value: state.lang,
      options: state.languages.slice(0, 140).map((l) => ({
        value: l.code,
        label: `${String(l.code).toUpperCase()} — ${l.name}`,
      })),
      onChange: (val) => {
        state.lang = val;
        if (state.activeTitle) {
          openArticle(state.activeTitle, val);
        } else if (state.searchQuery) {
          runUnifiedSearch(state.searchQuery);
        } else {
          loadHomeDiscovery();
        }
      },
    });
    langDropHost.appendChild(drop);
  }
  renderLangDropdown();

  // ==================== ACTIONS ====================
  async function runUnifiedSearch(queryText) {
    const q = String(queryText || '').trim();
    if (!q) return;

    // Setiap pencarian baru langsung keluar dari artikel/entitas sebelumnya & buka halaman hasil pencarian
    activeController.abort();
    activeController = new AbortController();
    const signal = activeController.signal;

    state.activeTitle = null;
    state.activeEntityQid = null;
    state.articleError = null;
    state.articleLoading = false;
    state.entityError = null;
    state.entityLoading = false;

    state.searchQuery = q;
    searchInput.value = q;

    // Jika user langsung mengetik QID Wikidata (mis. Q42798)
    if (/^Q\d+$/i.test(q)) {
      openEntity(q.toUpperCase());
      return;
    }

    state.searchLoading = true;
    state.searchError = null;
    state.searchArticles = [];
    state.searchLeadSummary = null;
    state.searchMedia = [];
    state.searchEntities = [];
    renderBody();

    try {
      const [artRes, mediaRes, entRes] = await Promise.allSettled([
        wikiscopeApi.searchArticles(q, state.lang, 14, signal),
        wikiscopeApi.mediaSearch(q, 9, signal),
        wikiscopeApi.entitySearch(q, state.lang, 6, signal),
      ]);

      if (signal.aborted) return;

      const articles =
        artRes.status === 'fulfilled' ? artRes.value?.data?.results || [] : [];
      const media =
        mediaRes.status === 'fulfilled'
          ? mediaRes.value?.data?.results || mediaRes.value?.data?.items || []
          : [];
      const entities =
        entRes.status === 'fulfilled' ? entRes.value?.data?.results || [] : [];

      if (
        artRes.status === 'rejected' &&
        mediaRes.status === 'rejected' &&
        entRes.status === 'rejected'
      ) {
        throw new Error(
          artRes.reason?.message || 'Gagal memuat hasil pencarian dari Wikimedia.'
        );
      }

      state.searchArticles = articles;
      state.searchMedia = media;
      state.searchEntities = entities;
      state.searchLoading = false;
      renderBody();

      // Ambil ringkasan + foto untuk hasil artikel #1 agar tampil seperti Wikipedia Knowledge Box
      if (articles[0]?.title) {
        wikiscopeApi
          .articleSummary(state.lang, articles[0].title, signal)
          .then((sumRes) => {
            if (signal.aborted || state.activeTitle || state.searchQuery !== q) return;
            state.searchLeadSummary = sumRes?.data || null;
            renderBody();
          })
          .catch(() => {});
      }
    } catch (err) {
      if (signal.aborted) return;
      state.searchError = err instanceof Error ? err.message : 'Gagal mencari di WikiScope.';
      state.searchLoading = false;
      renderBody();
    }
  }

  searchForm.addEventListener('submit', (e) => {
    e.preventDefault();
    runUnifiedSearch(searchInput.value);
  });

  async function openArticle(title, langOverride) {
    if (!title) return;
    if (langOverride && langOverride !== state.lang) {
      state.lang = langOverride;
      renderLangDropdown();
    }

    activeController.abort();
    activeController = new AbortController();
    const signal = activeController.signal;

    state.activeEntityQid = null;
    state.activeTitle = title;
    state.articleLoading = true;
    state.articleError = null;
    state.articleData = {
      summary: null,
      full: null,
      sections: [],
      related: [],
      categories: [],
      media: [],
      wikidata: null,
      wikidataRelations: [],
      history: null,
      pageviews: null,
    };
    renderBody();

    try {
      const [sumRes, fullRes, secRes, relRes, catRes, mediaRes] = await Promise.allSettled([
        wikiscopeApi.articleSummary(state.lang, title, signal),
        wikiscopeApi.articleFull(state.lang, title, signal),
        wikiscopeApi.articleSections(state.lang, title, signal),
        wikiscopeApi.articleRelated(state.lang, title, signal),
        wikiscopeApi.articleCategories(state.lang, title, signal),
        wikiscopeApi.mediaSearch(title, 9, signal),
      ]);

      if (signal.aborted) return;

      const summary = sumRes.status === 'fulfilled' ? sumRes.value?.data : null;
      const full = fullRes.status === 'fulfilled' ? fullRes.value?.data : null;

      if (!summary && !full) {
        throw new Error(
          sumRes.status === 'rejected'
            ? sumRes.reason?.message
            : `Artikel "${title}" tidak ditemukan pada Wikipedia (${state.lang.toUpperCase()}).`
        );
      }

      state.articleData.summary = summary;
      state.articleData.full = full;
      state.articleData.sections =
        (secRes.status === 'fulfilled' ? secRes.value?.data?.sections : null) ||
        full?.sections ||
        [];
      state.articleData.related =
        (relRes.status === 'fulfilled'
          ? relRes.value?.data?.related || relRes.value?.data?.pages
          : null) || [];
      state.articleData.categories =
        (catRes.status === 'fulfilled' ? catRes.value?.data?.categories : null) ||
        full?.categories ||
        [];
      state.articleData.media =
        (mediaRes.status === 'fulfilled'
          ? mediaRes.value?.data?.results || mediaRes.value?.data?.items
          : null) || [];

      state.articleLoading = false;
      renderBody();

      // Enrichment non-blocking: Wikidata Infobox, Pageviews 30 hari, & Riwayat Revisi
      const qid = summary?.wikibaseItem;
      if (qid) {
        Promise.allSettled([
          wikiscopeApi.entityDetail(qid, state.lang, signal),
          wikiscopeApi.entityRelations(qid, signal),
        ]).then(([entR, relR]) => {
          if (signal.aborted || state.activeTitle !== title) return;
          state.articleData.wikidata =
            entR.status === 'fulfilled' ? entR.value?.data || null : null;
          state.articleData.wikidataRelations =
            relR.status === 'fulfilled' ? relR.value?.data?.relations || [] : [];
          renderBody();
        });
      }

      wikiscopeApi
        .articlePageviews(state.lang, title, 30, signal)
        .then((pvRes) => {
          if (signal.aborted || state.activeTitle !== title) return;
          state.articleData.pageviews = pvRes?.data || null;
          renderBody();
        })
        .catch(() => {
          if (signal.aborted || state.activeTitle !== title) return;
          state.articleData.pageviews = { unavailable: true };
        });

      wikiscopeApi
        .articleHistory(state.lang, title, 8, signal)
        .then((histRes) => {
          if (signal.aborted || state.activeTitle !== title) return;
          state.articleData.history = histRes?.data || null;
          renderBody();
        })
        .catch(() => {});
    } catch (err) {
      if (signal.aborted) return;
      state.articleError = err instanceof Error ? err.message : 'Gagal memuat artikel.';
      state.articleLoading = false;
      renderBody();
    }
  }

  async function openEntity(qid) {
    if (!qid) return;
    activeController.abort();
    activeController = new AbortController();
    const signal = activeController.signal;

    state.activeTitle = null;
    state.activeEntityQid = qid;
    state.entityLoading = true;
    state.entityError = null;
    state.entityDetail = null;
    state.entityRelations = [];
    renderBody();

    try {
      const [detRes, relRes] = await Promise.all([
        wikiscopeApi.entityDetail(qid, state.lang, signal),
        wikiscopeApi.entityRelations(qid, signal).catch(() => ({ data: { relations: [] } })),
      ]);
      if (signal.aborted) return;
      state.entityDetail = detRes?.data || null;
      state.entityRelations = relRes?.data?.relations || [];
    } catch (err) {
      if (signal.aborted) return;
      state.entityError =
        err instanceof Error ? err.message : 'Gagal memuat entitas Wikidata.';
    } finally {
      if (!signal.aborted) {
        state.entityLoading = false;
        renderBody();
      }
    }
  }

  async function loadHomeDiscovery() {
    homeController.abort();
    homeController = new AbortController();
    const signal = homeController.signal;

    state.homeLoading = true;
    if (!state.activeTitle && !state.activeEntityQid && !state.searchQuery) {
      renderBody();
    }

    try {
      const [ftRes, rndRes, trRes] = await Promise.allSettled([
        wikiscopeApi.discoverFeatured(state.lang, signal),
        wikiscopeApi.discoverRandom(state.lang, signal),
        wikiscopeApi.trending(state.lang, signal),
      ]);
      if (signal.aborted) return;

      const featuredRaw = ftRes.status === 'fulfilled' ? ftRes.value?.data : null;
      const randomRaw = rndRes.status === 'fulfilled' ? rndRes.value?.data : null;
      const trendingRaw = trRes.status === 'fulfilled' ? trRes.value?.data : null;

      let randomSummary = null;
      if (randomRaw?.title) {
        try {
          const s = await wikiscopeApi.articleSummary(state.lang, randomRaw.title, signal);
          randomSummary = s?.data || null;
        } catch {
          // ignore
        }
      }

      if (signal.aborted) return;

      const trendingList =
        trendingRaw?.articles ||
        trendingRaw?.mostread?.articles ||
        featuredRaw?.mostread?.articles ||
        [];

      state.homeData = {
        featured: featuredRaw?.tfa || null,
        random: randomSummary || randomRaw || null,
        trending: Array.isArray(trendingList) ? trendingList : [],
      };
    } catch {
      // silent fallback
    } finally {
      if (!signal.aborted) {
        state.homeLoading = false;
        if (!state.activeTitle && !state.activeEntityQid && !state.searchQuery) {
          renderBody();
        }
      }
    }
  }

  // ==================== RENDERERS ====================

  // 1. HALAMAN UTAMA (Wikipedia Portal / Discovery)
  function renderHomeView() {
    const wrap = document.createElement('div');
    wrap.className = 'flex flex-col gap-5';

    if (state.homeLoading && !state.homeData.featured && !state.homeData.random) {
      const skel = document.createElement('div');
      skel.className = 'grid grid-cols-1 md:grid-cols-2 gap-4';
      for (let i = 0; i < 2; i += 1) {
        const c = document.createElement('div');
        c.className = 'sci-card p-6 h-48 trove-skeleton';
        skel.appendChild(c);
      }
      wrap.appendChild(skel);
      return wrap;
    }

    const heroGrid = document.createElement('div');
    heroGrid.className = 'grid grid-cols-1 lg:grid-cols-2 gap-4';

    // Featured Article Card
    if (state.homeData.featured) {
      const f = state.homeData.featured;
      const title = f.titles?.normalized || f.normalizedtitle || f.title;
      const card = document.createElement('article');
      card.className = 'sci-card p-5 sm:p-6 flex flex-col justify-between gap-4';

      const top = document.createElement('div');
      top.className = 'flex flex-col gap-3';
      const badge = document.createElement('span');
      badge.className =
        'inline-flex items-center gap-1.5 self-start text-[11px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-lg bg-[var(--sci-accent-soft)] text-[var(--sci-accent)]';
      badge.appendChild(createIcon('sparkles', 13));
      const bTxt = document.createElement('span');
      bTxt.textContent = `Artikel Pilihan (${state.lang.toUpperCase()})`;
      badge.appendChild(bTxt);

      const contentRow = document.createElement('div');
      contentRow.className = 'flex flex-col sm:flex-row gap-4 items-start';
      const thumbSrc = normalizeImageUrl(f.thumbnail?.source || f.thumbnail);
      if (thumbSrc) {
        const im = document.createElement('img');
        im.src = thumbSrc;
        im.alt = title;
        im.referrerPolicy = 'no-referrer';
        im.className =
          'w-full sm:w-28 h-36 sm:h-28 object-cover rounded-xl border border-[var(--sci-border)] shrink-0';
        im.addEventListener('error', () => im.remove());
        contentRow.appendChild(im);
      }

      const txtCol = document.createElement('div');
      txtCol.className = 'min-w-0 flex-1';
      const h3 = document.createElement('h3');
      h3.className = 'text-lg font-bold text-[var(--sci-text)] leading-snug';
      h3.textContent = title;
      const p = document.createElement('p');
      p.className = 'text-xs sm:text-sm text-[var(--sci-text-secondary)] mt-1.5 line-clamp-4 leading-relaxed';
      p.textContent = f.extract || f.description || '';
      txtCol.append(h3, p);
      contentRow.appendChild(txtCol);
      top.append(badge, contentRow);

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'sci-btn sci-btn-primary text-xs self-start';
      btn.textContent = 'Baca Artikel Lengkap →';
      btn.addEventListener('click', () => openArticle(f.title || title));
      card.append(top, btn);
      heroGrid.appendChild(card);
    }

    // Random Discovery Card
    if (state.homeData.random) {
      const r = state.homeData.random;
      const card = document.createElement('article');
      card.className = 'sci-card p-5 sm:p-6 flex flex-col justify-between gap-4';

      const top = document.createElement('div');
      top.className = 'flex flex-col gap-3';

      const headRow = document.createElement('div');
      headRow.className = 'flex items-center justify-between gap-2';
      const badge = document.createElement('span');
      badge.className =
        'inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-lg bg-[var(--sci-surface-alt)] border border-[var(--sci-border)] text-[var(--sci-text-secondary)]';
      badge.textContent = 'Penemuan Acak';

      const refreshBtn = document.createElement('button');
      refreshBtn.type = 'button';
      refreshBtn.className = 'sci-chip text-[11px]';
      refreshBtn.appendChild(createIcon('refresh', 12));
      const rLbl = document.createElement('span');
      rLbl.textContent = 'Acak Lagi';
      refreshBtn.appendChild(rLbl);
      refreshBtn.addEventListener('click', () => loadHomeDiscovery());
      headRow.append(badge, refreshBtn);

      const contentRow = document.createElement('div');
      contentRow.className = 'flex flex-col sm:flex-row gap-4 items-start';
      const thumbSrc = normalizeImageUrl(r.thumbnail?.source || r.thumbnail);
      if (thumbSrc) {
        const im = document.createElement('img');
        im.src = thumbSrc;
        im.alt = r.title;
        im.referrerPolicy = 'no-referrer';
        im.className =
          'w-full sm:w-28 h-36 sm:h-28 object-cover rounded-xl border border-[var(--sci-border)] shrink-0';
        im.addEventListener('error', () => im.remove());
        contentRow.appendChild(im);
      }

      const txtCol = document.createElement('div');
      txtCol.className = 'min-w-0 flex-1';
      const h3 = document.createElement('h3');
      h3.className = 'text-lg font-bold text-[var(--sci-text)] leading-snug';
      h3.textContent = r.title;
      const p = document.createElement('p');
      p.className = 'text-xs sm:text-sm text-[var(--sci-text-secondary)] mt-1.5 line-clamp-4 leading-relaxed';
      p.textContent =
        r.extract || r.description || 'Jelajahi artikel ensiklopedia acak langsung dari Wikipedia.';
      txtCol.append(h3, p);
      contentRow.appendChild(txtCol);
      top.append(headRow, contentRow);

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'sci-btn text-xs self-start';
      btn.textContent = 'Baca Artikel Ini →';
      btn.addEventListener('click', () => openArticle(r.title));
      card.append(top, btn);
      heroGrid.appendChild(card);
    }

    if (heroGrid.childElementCount > 0) {
      wrap.appendChild(heroGrid);
    }

    // Trending Wikipedia (jika tersedia dari upstream)
    if (state.homeData.trending.length > 0) {
      const tCard = document.createElement('section');
      tCard.className = 'sci-card p-5 sm:p-6 flex flex-col gap-3.5';
      const h3 = document.createElement('h3');
      h3.className = 'text-base font-bold text-[var(--sci-text)]';
      h3.textContent = `Populer Hari Ini di Wikipedia (${state.lang.toUpperCase()})`;

      const grid = document.createElement('div');
      grid.className = 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3';
      state.homeData.trending.slice(0, 9).forEach((art, idx) => {
        const title = art.normalizedtitle || art.titles?.normalized || art.title || '';
        if (!title) return;
        const item = document.createElement('button');
        item.type = 'button';
        item.className =
          'sci-subcard p-3.5 text-left hover:border-[var(--sci-accent)] cursor-pointer transition-colors flex flex-col gap-1';
        const topMeta = document.createElement('span');
        topMeta.className = 'text-[11px] font-mono text-[var(--sci-text-muted)]';
        topMeta.textContent = `#${idx + 1}${art.views ? ` · ${new Intl.NumberFormat('id-ID').format(art.views)} tayangan` : ''}`;
        const tEl = document.createElement('p');
        tEl.className = 'text-sm font-bold text-[var(--sci-text)] line-clamp-1';
        tEl.textContent = title.replace(/_/g, ' ');
        const desc = document.createElement('p');
        desc.className = 'text-xs text-[var(--sci-text-secondary)] line-clamp-2';
        desc.textContent = art.description || art.extract || '';
        item.append(topMeta, tEl);
        if (desc.textContent) item.appendChild(desc);
        item.addEventListener('click', () => openArticle(art.title || title));
        grid.appendChild(item);
      });
      tCard.append(h3, grid);
      wrap.appendChild(tCard);
    }

    // Panduan Eksplorasi Terpadu
    const curatedCard = document.createElement('section');
    curatedCard.className = 'sci-card p-5 sm:p-6 flex flex-col gap-3.5';
    const cHead = document.createElement('div');
    const cTitle = document.createElement('h3');
    cTitle.className = 'text-base font-bold text-[var(--sci-text)]';
    cTitle.textContent = 'Topik Ensiklopedia Pilihan';
    const cSub = document.createElement('p');
    cSub.className = 'text-xs text-[var(--sci-text-secondary)] mt-0.5';
    cSub.textContent =
      'Pilih topik di bawah atau cari kata kunci apa saja untuk melihat artikel lengkap, ringkasan, galeri foto Wikimedia Commons, dan fakta Wikidata dalam satu halaman.';
    cHead.append(cTitle, cSub);

    const curatedTopics = [
      { title: 'Candi Prambanan', tag: 'Sejarah & Arsitektur' },
      { title: 'Mekanika kuantum', tag: 'Fisika Modern' },
      { title: 'Kecerdasan buatan', tag: 'Ilmu Komputer' },
      { title: 'Terumbu karang', tag: 'Biologi Laut' },
      { title: 'Galaksi Bima Sakti', tag: 'Astronomi' },
      { title: 'Marie Curie', tag: 'Tokoh Sains' },
    ];

    const cGrid = document.createElement('div');
    cGrid.className = 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5';
    curatedTopics.forEach((item) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className =
        'sci-subcard p-3.5 text-left hover:border-[var(--sci-accent)] cursor-pointer transition-colors flex items-center justify-between gap-2';
      const left = document.createElement('div');
      const tag = document.createElement('span');
      tag.className = 'text-[10px] font-semibold uppercase tracking-wider text-[var(--sci-accent)]';
      tag.textContent = item.tag;
      const nm = document.createElement('p');
      nm.className = 'text-sm font-bold text-[var(--sci-text)] mt-0.5';
      nm.textContent = item.title;
      left.append(tag, nm);
      btn.append(left, createIcon('arrowRight', 15, 'text-[var(--sci-text-muted)] shrink-0'));
      btn.addEventListener('click', () => openArticle(item.title));
      cGrid.appendChild(btn);
    });

    curatedCard.append(cHead, cGrid);
    wrap.appendChild(curatedCard);

    return wrap;
  }

  // 2. HALAMAN HASIL PENCARIAN TERPADU (Artikel + Galeri Gambar + Entitas)
  function renderSearchView() {
    const wrap = document.createElement('div');
    wrap.className = 'flex flex-col gap-5';

    if (state.searchLoading) {
      const skel = document.createElement('div');
      skel.className = 'flex flex-col gap-3';
      const leadSkel = document.createElement('div');
      leadSkel.className = 'sci-card p-6 h-36 trove-skeleton';
      skel.appendChild(leadSkel);
      const gridSkel = document.createElement('div');
      gridSkel.className = 'grid grid-cols-1 md:grid-cols-2 gap-3';
      for (let i = 0; i < 4; i += 1) {
        const b = document.createElement('div');
        b.className = 'sci-card p-5 h-24 trove-skeleton';
        gridSkel.appendChild(b);
      }
      skel.appendChild(gridSkel);
      wrap.appendChild(skel);
      return wrap;
    }

    if (state.searchError) {
      const err = document.createElement('div');
      err.className = 'sci-card p-5 flex flex-wrap items-center justify-between gap-3';
      const msg = document.createElement('p');
      msg.className = 'text-xs sm:text-sm font-semibold text-rose-600';
      msg.textContent = state.searchError;
      const retry = document.createElement('button');
      retry.type = 'button';
      retry.className = 'sci-btn text-xs';
      retry.textContent = 'Coba Lagi';
      retry.addEventListener('click', () => runUnifiedSearch(state.searchQuery));
      err.append(msg, retry);
      wrap.appendChild(err);
      return wrap;
    }

    const totalFound =
      state.searchArticles.length + state.searchMedia.length + state.searchEntities.length;

    if (totalFound === 0) {
      const empty = document.createElement('div');
      empty.className = 'sci-card p-8 text-center flex flex-col items-center gap-2';
      const h3 = document.createElement('h3');
      h3.className = 'text-base font-bold text-[var(--sci-text)]';
      h3.textContent = `Tidak ada hasil untuk "${state.searchQuery}"`;
      const p = document.createElement('p');
      p.className = 'text-xs sm:text-sm text-[var(--sci-text-secondary)] max-w-md';
      p.textContent =
        'Coba kata kunci lain atau ubah bahasa Wikipedia (misalnya ke EN untuk istilah internasional).';
      empty.append(h3, p);
      wrap.appendChild(empty);
      return wrap;
    }

    // Ringkasan Cepat hasil terbaik (Wikipedia Knowledge Card)
    if (state.searchLeadSummary) {
      const sum = state.searchLeadSummary;
      const lead = document.createElement('section');
      lead.className =
        'sci-card p-5 sm:p-6 flex flex-col sm:flex-row gap-5 items-start';

      const thumbSrc = normalizeImageUrl(
        sum.thumbnail?.source || sum.thumbnail || sum.originalImage
      );
      if (thumbSrc) {
        const im = document.createElement('img');
        im.src = thumbSrc;
        im.alt = sum.title || state.searchQuery;
        im.referrerPolicy = 'no-referrer';
        im.className =
          'w-full sm:w-36 h-44 sm:h-36 object-cover rounded-xl border border-[var(--sci-border)] shrink-0 cursor-pointer';
        im.addEventListener('error', () => im.remove());
        im.addEventListener('click', () =>
          openMediaLightbox({
            title: sum.title,
            url: normalizeImageUrl(sum.originalImage || thumbSrc),
            description: sum.extract,
            descriptionUrl: sum.pageUrl,
          })
        );
        lead.appendChild(im);
      }

      const info = document.createElement('div');
      info.className = 'min-w-0 flex-1 flex flex-col gap-2';
      const pill = document.createElement('span');
      pill.className =
        'self-start text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-md bg-[var(--sci-accent-soft)] text-[var(--sci-accent)]';
      pill.textContent = `Ringkasan Teratas · ${state.lang.toUpperCase()}`;

      const h2 = document.createElement('h2');
      h2.className = 'text-xl font-bold text-[var(--sci-text)]';
      h2.textContent = sum.title;

      if (sum.description) {
        const sub = document.createElement('p');
        sub.className = 'text-xs font-medium text-[var(--sci-text-muted)]';
        sub.textContent = sum.description;
        info.appendChild(sub);
      }

      const extract = document.createElement('p');
      extract.className =
        'text-xs sm:text-sm text-[var(--sci-text-secondary)] leading-relaxed line-clamp-4';
      extract.textContent = sum.extract || '';

      const actions = document.createElement('div');
      actions.className = 'flex flex-wrap items-center gap-2 pt-1';
      const readBtn = document.createElement('button');
      readBtn.type = 'button';
      readBtn.className = 'sci-btn sci-btn-primary text-xs';
      readBtn.textContent = 'Baca Artikel Lengkap →';
      readBtn.addEventListener('click', () => openArticle(sum.title));
      actions.appendChild(readBtn);

      if (sum.wikibaseItem) {
        const qBtn = document.createElement('button');
        qBtn.type = 'button';
        qBtn.className = 'sci-btn text-xs';
        qBtn.textContent = `Fakta Wikidata (${sum.wikibaseItem})`;
        qBtn.addEventListener('click', () => openEntity(sum.wikibaseItem));
        actions.appendChild(qBtn);
      }

      info.prepend(pill, h2);
      info.append(extract, actions);
      lead.appendChild(info);
      wrap.appendChild(lead);
    }

    // Galeri Gambar Wikimedia Commons (langsung tampil di hasil pencarian!)
    if (state.searchMedia.length > 0) {
      const mediaSec = document.createElement('section');
      mediaSec.className = 'sci-card p-5 flex flex-col gap-3';

      const mHead = document.createElement('div');
      mHead.className = 'flex items-center justify-between gap-2';
      const mTitle = document.createElement('h3');
      mTitle.className = 'text-sm sm:text-base font-bold text-[var(--sci-text)]';
      mTitle.textContent = `Gambar Wikimedia Commons (${state.searchMedia.length})`;
      const mHint = document.createElement('span');
      mHint.className = 'text-[11px] text-[var(--sci-text-muted)]';
      mHint.textContent = 'Klik foto untuk perbesar';
      mHead.append(mTitle, mHint);

      const mGrid = document.createElement('div');
      mGrid.className = 'grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3';
      state.searchMedia.slice(0, 8).forEach((m) => {
        const src = normalizeImageUrl(m.thumbnail || m.thumbnailUrl || m.url);
        if (!src) return;
        const fig = document.createElement('button');
        fig.type = 'button';
        fig.className =
          'sci-subcard p-2 text-left flex flex-col gap-1.5 hover:border-[var(--sci-accent)] cursor-pointer transition-colors overflow-hidden';

        const im = document.createElement('img');
        im.src = src;
        im.alt = stripHtmlText(m.title || state.searchQuery);
        im.loading = 'lazy';
        im.referrerPolicy = 'no-referrer';
        im.className = 'w-full h-28 sm:h-32 object-cover rounded-lg';
        im.addEventListener('error', () => fig.remove());

        const cap = document.createElement('span');
        cap.className = 'text-[11px] font-medium text-[var(--sci-text-secondary)] line-clamp-1';
        cap.textContent = stripHtmlText(m.title || '').replace(/^File:/i, '');
        fig.append(im, cap);
        fig.addEventListener('click', () => openMediaLightbox(m));
        mGrid.appendChild(fig);
      });

      mediaSec.append(mHead, mGrid);
      wrap.appendChild(mediaSec);
    }

    // Daftar Artikel Wikipedia
    if (state.searchArticles.length > 0) {
      const artSec = document.createElement('section');
      artSec.className = 'flex flex-col gap-3';

      const aHead = document.createElement('h3');
      aHead.className = 'text-sm sm:text-base font-bold text-[var(--sci-text)] px-1';
      aHead.textContent = `Artikel Wikipedia untuk "${state.searchQuery}" (${state.searchArticles.length})`;

      const resGrid = document.createElement('div');
      resGrid.className = 'grid grid-cols-1 md:grid-cols-2 gap-3';
      state.searchArticles.forEach((item) => {
        const card = document.createElement('button');
        card.type = 'button';
        card.className =
          'sci-card-interactive p-4 sm:p-5 text-left flex flex-col justify-between gap-2 cursor-pointer';

        const top = document.createElement('div');
        const h4 = document.createElement('h4');
        h4.className = 'text-sm sm:text-base font-bold text-[var(--sci-text)]';
        h4.textContent = item.title;

        const snip = document.createElement('p');
        snip.className =
          'text-xs text-[var(--sci-text-secondary)] line-clamp-3 mt-1.5 leading-relaxed';
        snip.textContent = stripHtmlText(item.description || item.snippet || '');
        top.append(h4, snip);

        const foot = document.createElement('div');
        foot.className = 'flex items-center justify-between gap-2 pt-1 text-[11px]';
        const readLbl = document.createElement('span');
        readLbl.className = 'font-semibold text-[var(--sci-accent)]';
        readLbl.textContent = 'Baca Artikel →';
        const wc = document.createElement('span');
        wc.className = 'text-[var(--sci-text-muted)]';
        wc.textContent = item.wordCount
          ? `${new Intl.NumberFormat('id-ID').format(item.wordCount)} kata`
          : '';
        foot.append(readLbl, wc);

        card.append(top, foot);
        card.addEventListener('click', () => openArticle(item.title));
        resGrid.appendChild(card);
      });

      artSec.append(aHead, resGrid);
      wrap.appendChild(artSec);
    }

    // Entitas Wikidata Terkait Pencarian
    if (state.searchEntities.length > 0) {
      const entSec = document.createElement('section');
      entSec.className = 'sci-card p-5 flex flex-col gap-3';
      const eHead = document.createElement('h3');
      eHead.className = 'text-sm sm:text-base font-bold text-[var(--sci-text)]';
      eHead.textContent = `Entitas Wikidata (${state.searchEntities.length})`;

      const eGrid = document.createElement('div');
      eGrid.className = 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5';
      state.searchEntities.forEach((ent) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className =
          'sci-subcard p-3 text-left hover:border-[var(--sci-accent)] cursor-pointer transition-colors flex flex-col gap-1';
        const qBadge = document.createElement('span');
        qBadge.className = 'text-[10px] font-mono font-bold text-[var(--sci-accent)]';
        qBadge.textContent = ent.id;
        const lbl = document.createElement('p');
        lbl.className = 'text-xs font-bold text-[var(--sci-text)]';
        lbl.textContent = ent.label || ent.id;
        const desc = document.createElement('p');
        desc.className = 'text-[11px] text-[var(--sci-text-secondary)] line-clamp-2';
        desc.textContent = ent.description || '';
        b.append(qBadge, lbl);
        if (desc.textContent) b.appendChild(desc);
        b.addEventListener('click', () => openEntity(ent.id));
        eGrid.appendChild(b);
      });

      entSec.append(eHead, eGrid);
      wrap.appendChild(entSec);
    }

    return wrap;
  }

  // 3. HALAMAN PEMBACA ARTIKEL TERPADU (ALA WIKIPEDIA)
  function renderArticleView() {
    const wrap = document.createElement('div');
    wrap.className = 'flex flex-col gap-4';

    if (state.articleLoading) {
      const load = document.createElement('div');
      load.className = 'sci-card p-6 sm:p-8 flex flex-col gap-4';
      load.innerHTML = `
        <div class="h-7 w-2/3 rounded-lg trove-skeleton"></div>
        <div class="h-4 w-1/2 rounded-lg trove-skeleton"></div>
        <div class="grid grid-cols-1 lg:grid-cols-[1fr_300px] gap-6 pt-2">
          <div class="flex flex-col gap-3">
            <div class="h-28 rounded-xl trove-skeleton"></div>
            <div class="h-64 rounded-xl trove-skeleton"></div>
          </div>
          <div class="h-72 rounded-xl trove-skeleton"></div>
        </div>
      `;
      wrap.appendChild(load);
      return wrap;
    }

    if (state.articleError) {
      const err = document.createElement('div');
      err.className = 'sci-card p-6 flex flex-col items-center text-center gap-3';
      const p = document.createElement('p');
      p.className = 'text-sm font-semibold text-rose-600';
      p.textContent = state.articleError;
      const btns = document.createElement('div');
      btns.className = 'flex flex-wrap gap-2';
      const back = document.createElement('button');
      back.type = 'button';
      back.className = 'sci-btn text-xs';
      back.textContent = '← Kembali';
      back.addEventListener('click', () => {
        state.activeTitle = null;
        renderBody();
      });
      const retry = document.createElement('button');
      retry.type = 'button';
      retry.className = 'sci-btn sci-btn-primary text-xs';
      retry.textContent = 'Coba Lagi';
      retry.addEventListener('click', () => openArticle(state.activeTitle));
      btns.append(back, retry);
      err.append(p, btns);
      wrap.appendChild(err);
      return wrap;
    }

    const sum = state.articleData.summary;
    const full = state.articleData.full;
    const sections = state.articleData.sections || [];
    const mediaList = state.articleData.media || [];
    const relatedList = state.articleData.related || [];
    const catList = state.articleData.categories || [];
    const wd = state.articleData.wikidata;
    const wdRels = state.articleData.wikidataRelations || [];
    const pv = state.articleData.pageviews;
    const hist = state.articleData.history;

    const articleTitle = sum?.title || full?.title || state.activeTitle;

    // Top Navigation Bar inside Reader
    const navBar = document.createElement('div');
    navBar.className =
      'sci-card px-4 py-3 flex flex-wrap items-center justify-between gap-2.5';

    const leftNav = document.createElement('div');
    leftNav.className = 'flex flex-wrap items-center gap-2';

    const backHome = document.createElement('button');
    backHome.type = 'button';
    backHome.className = 'sci-btn text-xs';
    backHome.textContent = '← Halaman Utama';
    backHome.addEventListener('click', () => {
      state.activeTitle = null;
      state.searchQuery = '';
      searchInput.value = '';
      renderBody();
    });
    leftNav.appendChild(backHome);

    if (state.searchQuery && state.searchArticles.length > 0) {
      const backSearch = document.createElement('button');
      backSearch.type = 'button';
      backSearch.className = 'sci-btn text-xs';
      backSearch.textContent = `← Hasil "${state.searchQuery}"`;
      backSearch.addEventListener('click', () => {
        state.activeTitle = null;
        renderBody();
      });
      leftNav.appendChild(backSearch);
    }

    const rightNav = document.createElement('div');
    rightNav.className = 'flex flex-wrap items-center gap-2';
    const langTag = document.createElement('span');
    langTag.className =
      'text-[11px] font-mono font-semibold px-2.5 py-1 rounded-md bg-[var(--sci-surface-alt)] border border-[var(--sci-border)] text-[var(--sci-text-secondary)]';
    langTag.textContent = `Wikipedia ${state.lang.toUpperCase()}`;
    rightNav.appendChild(langTag);

    const wikiUrl =
      sum?.urls?.desktop ||
      sum?.pageUrl ||
      `https://${encodeURIComponent(state.lang)}.wikipedia.org/wiki/${encodeURIComponent(articleTitle.replace(/ /g, '_'))}`;
    const ext = document.createElement('a');
    ext.href = wikiUrl;
    ext.target = '_blank';
    ext.rel = 'noopener noreferrer';
    ext.className = 'sci-btn text-xs';
    ext.appendChild(createIcon('externalLink', 14));
    const extTxt = document.createElement('span');
    extTxt.textContent = 'Buka di Wikipedia';
    ext.appendChild(extTxt);
    rightNav.appendChild(ext);

    navBar.append(leftNav, rightNav);
    wrap.appendChild(navBar);

    // 2-Column Wikipedia Reading Layout: Main Content + Right Infobox/TOC Sidebar
    const grid = document.createElement('div');
    grid.className =
      'grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_320px] gap-5 items-start';

    // === MAIN COLUMN ===
    const mainCol = document.createElement('div');
    mainCol.className = 'flex flex-col gap-5 min-w-0';

    const articleCard = document.createElement('article');
    articleCard.className = 'sci-card p-5 sm:p-7 flex flex-col gap-5';

    // Article Heading
    const headBlock = document.createElement('header');
    headBlock.className = 'border-b border-[var(--sci-border)] pb-4';
    const h1 = document.createElement('h1');
    h1.className =
      'text-2xl sm:text-3xl font-extrabold tracking-tight text-[var(--sci-text)]';
    h1.textContent = articleTitle;
    headBlock.appendChild(h1);

    if (sum?.description) {
      const desc = document.createElement('p');
      desc.className = 'text-xs sm:text-sm text-[var(--sci-text-secondary)] mt-1';
      desc.textContent = sum.description;
      headBlock.appendChild(desc);
    }
    articleCard.appendChild(headBlock);

    // Lead / Ringkasan Wikipedia
    if (sum?.extract) {
      const summaryBox = document.createElement('div');
      summaryBox.className = 'sci-subcard p-4 sm:p-5 flex flex-col gap-2';
      const sLbl = document.createElement('span');
      sLbl.className =
        'text-[11px] font-bold uppercase tracking-wider text-[var(--sci-accent)]';
      sLbl.textContent = 'Ringkasan Artikel';
      const sText = document.createElement('p');
      sText.className =
        'text-sm text-[var(--sci-text)] leading-relaxed font-medium';
      sText.textContent = sum.extract;
      summaryBox.append(sLbl, sText);
      articleCard.appendChild(summaryBox);
    }

    // Helper: scroll to section inside article
    const scrollToSectionAnchor = (anchor) => {
      if (!anchor) return;
      const target =
        articleCard.querySelector(`[id="${CSS.escape(anchor)}"]`) ||
        document.getElementById(anchor);
      if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    };

    // Mobile Table of Contents (collapsible)
    if (sections.length > 0) {
      const mobileToc = document.createElement('details');
      mobileToc.className =
        'lg:hidden rounded-xl border border-[var(--sci-border)] bg-[var(--sci-surface-alt)] overflow-hidden';
      const mSum = document.createElement('summary');
      mSum.className =
        'px-4 py-3 text-xs font-bold cursor-pointer select-none flex items-center justify-between';
      mSum.textContent = `Daftar Isi (${sections.length} bagian)`;
      const mBody = document.createElement('div');
      mBody.className =
        'px-4 pb-3 pt-1 flex flex-col gap-1 max-h-60 overflow-y-auto border-t border-[var(--sci-border)]';
      sections.forEach((sec) => {
        const label = stripHtmlText(sec.line || sec.title || sec.anchor || '');
        if (!label) return;
        const link = document.createElement('button');
        link.type = 'button';
        link.className =
          'text-left text-xs py-1 hover:text-[var(--sci-accent)] cursor-pointer text-[var(--sci-text-secondary)]';
        link.style.paddingLeft = `${Math.max(0, (Number(sec.toclevel || 1) - 1) * 12)}px`;
        link.textContent = `${sec.number ? `${sec.number} ` : ''}${label}`;
        link.addEventListener('click', () => {
          mobileToc.open = false;
          scrollToSectionAnchor(sec.anchor || sec.linkAnchor);
        });
        mBody.appendChild(link);
      });
      mobileToc.append(mSum, mBody);
      articleCard.appendChild(mobileToc);
    }

    // Full Sanitized Article HTML
    if (full?.html) {
      const renderedHtml = sanitizeAndRenderArticleHtml({
        html: full.html,
        htmlSanitized: full.htmlSanitized,
        lang: state.lang,
      });
      articleCard.appendChild(renderedHtml);
    }

    mainCol.appendChild(articleCard);

    // Galeri Gambar Wikimedia Commons Terkait Artikel (Langsung tergabung di halaman artikel!)
    if (mediaList.length > 0) {
      const galleryCard = document.createElement('section');
      galleryCard.className = 'sci-card p-5 sm:p-6 flex flex-col gap-3.5';
      const gHead = document.createElement('div');
      gHead.className = 'flex items-center justify-between gap-2';
      const gTitle = document.createElement('h3');
      gTitle.className = 'text-base font-bold text-[var(--sci-text)]';
      gTitle.textContent = `Galeri Gambar Terkait (${mediaList.length})`;
      const gSub = document.createElement('span');
      gSub.className = 'text-[11px] text-[var(--sci-text-muted)]';
      gSub.textContent = 'Wikimedia Commons · Klik untuk detail';
      gHead.append(gTitle, gSub);

      const gGrid = document.createElement('div');
      gGrid.className = 'grid grid-cols-2 sm:grid-cols-3 gap-3';
      mediaList.slice(0, 9).forEach((m) => {
        const src = normalizeImageUrl(m.thumbnail || m.thumbnailUrl || m.url);
        if (!src) return;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className =
          'sci-subcard p-2 text-left flex flex-col gap-1.5 hover:border-[var(--sci-accent)] cursor-pointer transition-colors';
        const im = document.createElement('img');
        im.src = src;
        im.alt = stripHtmlText(m.title || articleTitle);
        im.loading = 'lazy';
        im.referrerPolicy = 'no-referrer';
        im.className = 'w-full h-32 object-cover rounded-lg';
        im.addEventListener('error', () => btn.remove());
        const cap = document.createElement('span');
        cap.className = 'text-[11px] font-medium text-[var(--sci-text-secondary)] line-clamp-1';
        cap.textContent = stripHtmlText(m.title || '').replace(/^File:/i, '');
        btn.append(im, cap);
        btn.addEventListener('click', () => openMediaLightbox(m));
        gGrid.appendChild(btn);
      });

      galleryCard.append(gHead, gGrid);
      mainCol.appendChild(galleryCard);
    }

    // Artikel Terkait & Kategori (di bawah artikel seperti Wikipedia)
    if (relatedList.length > 0 || catList.length > 0) {
      const relCard = document.createElement('section');
      relCard.className = 'sci-card p-5 sm:p-6 flex flex-col gap-4';

      if (relatedList.length > 0) {
        const rHead = document.createElement('h3');
        rHead.className = 'text-base font-bold text-[var(--sci-text)]';
        rHead.textContent = 'Artikel Terkait';
        const rGrid = document.createElement('div');
        rGrid.className = 'grid grid-cols-1 sm:grid-cols-2 gap-2.5';
        relatedList.slice(0, 8).forEach((p) => {
          const t = p.displaytitle ? stripHtmlText(p.displaytitle) : p.title;
          if (!p.title) return;
          const b = document.createElement('button');
          b.type = 'button';
          b.className =
            'sci-subcard p-3.5 text-left hover:border-[var(--sci-accent)] cursor-pointer transition-colors flex items-center justify-between gap-2';
          const left = document.createElement('div');
          left.className = 'min-w-0';
          const nm = document.createElement('p');
          nm.className = 'text-xs sm:text-sm font-bold text-[var(--sci-text)] truncate';
          nm.textContent = t;
          left.appendChild(nm);
          if (p.description || p.extract) {
            const sub = document.createElement('p');
            sub.className = 'text-[11px] text-[var(--sci-text-secondary)] line-clamp-1 mt-0.5';
            sub.textContent = p.description || p.extract;
            left.appendChild(sub);
          }
          b.append(left, createIcon('arrowRight', 14, 'text-[var(--sci-text-muted)] shrink-0'));
          b.addEventListener('click', () => openArticle(p.title));
          rGrid.appendChild(b);
        });
        relCard.append(rHead, rGrid);
      }

      if (catList.length > 0) {
        const cHead = document.createElement('h4');
        cHead.className = 'text-xs font-bold uppercase tracking-wider text-[var(--sci-text-muted)] pt-1';
        cHead.textContent = `Kategori (${catList.length})`;
        const cWrap = document.createElement('div');
        cWrap.className = 'flex flex-wrap gap-1.5';
        catList.slice(0, 20).forEach((c) => {
          const txt = typeof c === 'string' ? c : c.title || '';
          if (!txt) return;
          const sp = document.createElement('span');
          sp.className =
            'px-2.5 py-1 rounded-md border border-[var(--sci-border)] bg-[var(--sci-surface-alt)] text-[11px] text-[var(--sci-text-secondary)]';
          sp.textContent = txt.replace(/^Kategori:|^Category:/i, '');
          cWrap.appendChild(sp);
        });
        relCard.append(cHead, cWrap);
      }

      mainCol.appendChild(relCard);
    }

    // === RIGHT SIDEBAR (Infobox + TOC + Wikidata + Statistik) ===
    const sideCol = document.createElement('aside');
    sideCol.className = 'flex flex-col gap-4 lg:sticky lg:top-24';

    // Infobox Foto Utama
    const mainThumb = normalizeImageUrl(
      sum?.originalImage || sum?.thumbnail?.source || sum?.thumbnail
    );
    if (mainThumb) {
      const photoCard = document.createElement('div');
      photoCard.className = 'sci-card p-3 flex flex-col gap-2';
      const im = document.createElement('img');
      im.src = mainThumb;
      im.alt = articleTitle;
      im.referrerPolicy = 'no-referrer';
      im.className =
        'w-full max-h-64 object-cover rounded-xl border border-[var(--sci-border)] cursor-pointer';
      im.addEventListener('error', () => photoCard.remove());
      im.addEventListener('click', () =>
        openMediaLightbox({
          title: articleTitle,
          url: mainThumb,
          description: sum?.description || sum?.extract || '',
          descriptionUrl: wikiUrl,
        })
      );
      const cap = document.createElement('span');
      cap.className = 'text-[11px] text-center text-[var(--sci-text-muted)]';
      cap.textContent = `${articleTitle} · Klik untuk perbesar`;
      photoCard.append(im, cap);
      sideCol.appendChild(photoCard);
    }

    // Daftar Isi Desktop (Interactive Anchor Scroll)
    if (sections.length > 0) {
      const tocCard = document.createElement('div');
      tocCard.className = 'hidden lg:flex sci-card p-4 flex-col gap-2.5';
      const tocTitle = document.createElement('h3');
      tocTitle.className =
        'text-xs font-bold uppercase tracking-wider text-[var(--sci-text-muted)]';
      tocTitle.textContent = 'Daftar Isi';

      const tocList = document.createElement('nav');
      tocList.className = 'flex flex-col gap-1 max-h-64 overflow-y-auto pr-1';
      sections.forEach((sec) => {
        const label = stripHtmlText(sec.line || sec.title || sec.anchor || '');
        if (!label) return;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className =
          'text-left text-xs py-1 px-2 rounded-md hover:bg-[var(--sci-surface-alt)] hover:text-[var(--sci-accent)] text-[var(--sci-text-secondary)] cursor-pointer transition-colors';
        btn.style.paddingLeft = `${8 + Math.max(0, (Number(sec.toclevel || 1) - 1) * 10)}px`;
        btn.textContent = `${sec.number ? `${sec.number} ` : ''}${label}`;
        btn.addEventListener('click', () =>
          scrollToSectionAnchor(sec.anchor || sec.linkAnchor)
        );
        tocList.appendChild(btn);
      });

      tocCard.append(tocTitle, tocList);
      sideCol.appendChild(tocCard);
    }

    // Infobox Wikidata Ringkas
    if (sum?.wikibaseItem) {
      const qid = sum.wikibaseItem;
      const wdCard = document.createElement('div');
      wdCard.className = 'sci-card p-4 flex flex-col gap-2.5';
      const wdHead = document.createElement('div');
      wdHead.className = 'flex items-center justify-between gap-2';
      const wdTitle = document.createElement('h3');
      wdTitle.className =
        'text-xs font-bold uppercase tracking-wider text-[var(--sci-text-muted)]';
      wdTitle.textContent = 'Fakta Wikidata';
      const qLink = document.createElement('button');
      qLink.type = 'button';
      qLink.className =
        'text-[11px] font-mono font-bold px-2 py-0.5 rounded bg-[var(--sci-accent-soft)] text-[var(--sci-accent)] cursor-pointer hover:underline';
      qLink.textContent = qid;
      qLink.addEventListener('click', () => openEntity(qid));
      wdHead.append(wdTitle, qLink);
      wdCard.appendChild(wdHead);

      if (wd?.aliases?.length > 0) {
        const al = document.createElement('p');
        al.className = 'text-[11px] text-[var(--sci-text-secondary)]';
        al.textContent = `Nama lain: ${wd.aliases.slice(0, 4).join(', ')}`;
        wdCard.appendChild(al);
      }

      if (wdRels.length > 0) {
        const relRows = document.createElement('div');
        relRows.className = 'flex flex-col gap-1.5 pt-1';
        wdRels.slice(0, 8).forEach((r) => {
          const pid = extractLastSegment(r.property);
          const val = extractLastSegment(r.value);
          const propName = r.propertyLabel || WIKIDATA_PROP_LABELS[pid] || pid;
          const row = document.createElement('div');
          row.className =
            'flex items-center justify-between gap-2 text-xs py-1 border-b border-[var(--sci-border)] last:border-b-0';
          const k = document.createElement('span');
          k.className = 'text-[var(--sci-text-muted)] truncate';
          k.textContent = propName;

          if (/^Q\d+$/.test(val)) {
            const vb = document.createElement('button');
            vb.type = 'button';
            vb.className =
              'font-mono font-semibold text-[var(--sci-accent)] hover:underline cursor-pointer shrink-0';
            vb.textContent = r.valueLabel || val;
            vb.addEventListener('click', () => openEntity(val));
            row.append(k, vb);
          } else {
            const vs = document.createElement('span');
            vs.className = 'font-medium text-[var(--sci-text)] truncate max-w-[150px]';
            vs.textContent = val;
            row.append(k, vs);
          }
          relRows.appendChild(row);
        });
        wdCard.appendChild(relRows);
      } else {
        const btnAll = document.createElement('button');
        btnAll.type = 'button';
        btnAll.className = 'sci-btn text-xs w-full';
        btnAll.textContent = `Lihat Detail Entitas ${qid}`;
        btnAll.addEventListener('click', () => openEntity(qid));
        wdCard.appendChild(btnAll);
      }

      sideCol.appendChild(wdCard);
    }

    // Statistik Kunjungan & Riwayat Revisi (ringkas di sidebar)
    if ((pv && !pv.unavailable) || hist?.revisions?.length > 0) {
      const statCard = document.createElement('div');
      statCard.className = 'sci-card p-4 flex flex-col gap-2.5';
      const stTitle = document.createElement('h3');
      stTitle.className =
        'text-xs font-bold uppercase tracking-wider text-[var(--sci-text-muted)]';
      stTitle.textContent = 'Statistik & Riwayat';
      statCard.appendChild(stTitle);

      if (pv && !pv.unavailable) {
        const items = pv.items || pv.daily || [];
        const total = pv.totalViews ?? items.reduce((a, b) => a + Number(b.views || 0), 0);
        const pvRow = document.createElement('div');
        pvRow.className = 'sci-subcard p-3 flex items-center justify-between gap-2';
        const lbl = document.createElement('span');
        lbl.className = 'text-xs text-[var(--sci-text-secondary)]';
        lbl.textContent = 'Kunjungan 30 hari';
        const num = document.createElement('strong');
        num.className = 'text-sm font-bold text-[var(--sci-text)]';
        num.textContent = new Intl.NumberFormat('id-ID').format(total);
        pvRow.append(lbl, num);
        statCard.appendChild(pvRow);
      }

      if (hist?.revisions?.length > 0) {
        const det = document.createElement('details');
        det.className = 'text-xs';
        const dSum = document.createElement('summary');
        dSum.className =
          'cursor-pointer font-semibold text-[var(--sci-accent)] py-1 select-none';
        dSum.textContent = `Lihat ${hist.revisions.length} revisi terbaru`;
        const revList = document.createElement('div');
        revList.className = 'flex flex-col gap-1.5 pt-2 max-h-52 overflow-y-auto';
        hist.revisions.forEach((r) => {
          const rr = document.createElement('div');
          rr.className = 'sci-subcard p-2 text-[11px]';
          const meta = document.createElement('p');
          meta.className = 'font-semibold text-[var(--sci-text)]';
          meta.textContent = `${r.user || 'Anonim'} · ${r.timestamp ? new Date(r.timestamp).toLocaleDateString('id-ID') : '-'}`;
          const cm = document.createElement('p');
          cm.className = 'text-[var(--sci-text-secondary)] line-clamp-2';
          cm.textContent = r.comment || 'Suntingan artikel';
          rr.append(meta, cm);
          revList.appendChild(rr);
        });
        det.append(dSum, revList);
        statCard.appendChild(det);
      }

      sideCol.appendChild(statCard);
    }

    grid.append(mainCol, sideCol);
    wrap.appendChild(grid);
    return wrap;
  }

  // 4. INLINE WIKIDATA ENTITY DETAIL VIEW
  function renderEntityView() {
    const wrap = document.createElement('div');
    wrap.className = 'flex flex-col gap-4';

    const navBar = document.createElement('div');
    navBar.className = 'sci-card px-4 py-3 flex flex-wrap items-center justify-between gap-2';
    const left = document.createElement('div');
    left.className = 'flex flex-wrap gap-2';
    const backHome = document.createElement('button');
    backHome.type = 'button';
    backHome.className = 'sci-btn text-xs';
    backHome.textContent = '← Halaman Utama';
    backHome.addEventListener('click', () => {
      state.activeEntityQid = null;
      state.searchQuery = '';
      searchInput.value = '';
      renderBody();
    });
    left.appendChild(backHome);

    if (state.searchQuery) {
      const backSearch = document.createElement('button');
      backSearch.type = 'button';
      backSearch.className = 'sci-btn text-xs';
      backSearch.textContent = `← Hasil "${state.searchQuery}"`;
      backSearch.addEventListener('click', () => {
        state.activeEntityQid = null;
        renderBody();
      });
      left.appendChild(backSearch);
    }

    const ext = document.createElement('a');
    ext.href = `https://www.wikidata.org/wiki/${encodeURIComponent(state.activeEntityQid)}`;
    ext.target = '_blank';
    ext.rel = 'noopener noreferrer';
    ext.className = 'sci-btn text-xs';
    ext.textContent = 'Buka di Wikidata ↗';

    navBar.append(left, ext);
    wrap.appendChild(navBar);

    if (state.entityLoading) {
      const sk = document.createElement('div');
      sk.className = 'sci-card p-6 h-48 trove-skeleton';
      wrap.appendChild(sk);
      return wrap;
    }

    if (state.entityError) {
      const er = document.createElement('div');
      er.className = 'sci-card p-5 text-sm font-semibold text-rose-600';
      er.textContent = state.entityError;
      wrap.appendChild(er);
      return wrap;
    }

    const ent = state.entityDetail;
    if (!ent) return wrap;

    const card = document.createElement('div');
    card.className = 'sci-card p-5 sm:p-6 flex flex-col gap-4';

    const head = document.createElement('div');
    const qSpan = document.createElement('span');
    qSpan.className =
      'text-xs font-mono font-bold px-2.5 py-0.5 rounded bg-[var(--sci-accent-soft)] text-[var(--sci-accent)]';
    qSpan.textContent = ent.id || state.activeEntityQid;
    const h2 = document.createElement('h2');
    h2.className = 'text-xl sm:text-2xl font-bold mt-2 text-[var(--sci-text)]';
    h2.textContent = ent.label || ent.id || state.activeEntityQid;
    const desc = document.createElement('p');
    desc.className = 'text-xs sm:text-sm text-[var(--sci-text-secondary)] mt-1';
    desc.textContent = ent.description || 'Entitas basis pengetahuan Wikidata.';
    head.append(qSpan, h2, desc);
    card.appendChild(head);

    // Sitelinks: buka langsung artikel Wikipedia dalam WikiScope!
    const sitelinks = Array.isArray(ent.sitelinks) ? ent.sitelinks : [];
    const wikiLinks = sitelinks.filter((s) => /wiki$/.test(s.site) && !/commonswiki|wikidatawiki/.test(s.site));
    if (wikiLinks.length > 0) {
      const slWrap = document.createElement('div');
      slWrap.className = 'flex flex-wrap items-center gap-2 pt-1';
      const preferred = ['idwiki', 'enwiki', `${state.lang}wiki`];
      const sorted = [...wikiLinks].sort((a, b) => {
        const ai = preferred.indexOf(a.site);
        const bi = preferred.indexOf(b.site);
        return (ai === -1 ? 99 : ai) - (bi === -1 ? 99 : bi);
      });
      sorted.slice(0, 6).forEach((s) => {
        const langCode = s.site.replace(/wiki$/, '');
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className =
          s.site === `${state.lang}wiki` ? 'sci-btn sci-btn-primary text-xs' : 'sci-btn text-xs';
        btn.textContent = `Baca Wikipedia (${langCode.toUpperCase()}): ${s.title}`;
        btn.addEventListener('click', () => openArticle(s.title, langCode));
        slWrap.appendChild(btn);
      });
      card.appendChild(slWrap);
    }

    if (state.entityRelations.length > 0) {
      const rTitle = document.createElement('h3');
      rTitle.className =
        'text-xs sm:text-sm font-bold pt-3 border-t border-[var(--sci-border)] text-[var(--sci-text)]';
      rTitle.textContent = `Properti & Relasi (${state.entityRelations.length})`;
      card.appendChild(rTitle);

      const rGrid = document.createElement('div');
      rGrid.className = 'grid grid-cols-1 md:grid-cols-2 gap-2 max-h-80 overflow-y-auto';
      state.entityRelations.slice(0, 40).forEach((r) => {
        const pid = extractLastSegment(r.property);
        const val = extractLastSegment(r.value);
        const row = document.createElement('div');
        row.className = 'sci-subcard p-3 text-xs flex items-center justify-between gap-2';
        const left = document.createElement('span');
        left.className = 'font-medium text-[var(--sci-text-secondary)]';
        left.textContent = r.propertyLabel || WIKIDATA_PROP_LABELS[pid] || pid;
        row.appendChild(left);

        if (/^Q\d+$/.test(val)) {
          const qb = document.createElement('button');
          qb.type = 'button';
          qb.className =
            'font-mono font-bold text-[var(--sci-accent)] hover:underline cursor-pointer';
          qb.textContent = r.valueLabel ? `${r.valueLabel} (${val})` : val;
          qb.addEventListener('click', () => openEntity(val));
          row.appendChild(qb);
        } else {
          const vs = document.createElement('span');
          vs.className = 'font-mono text-[var(--sci-text)] truncate max-w-[200px]';
          vs.textContent = val;
          row.appendChild(vs);
        }
        rGrid.appendChild(row);
      });
      card.appendChild(rGrid);
    }

    wrap.appendChild(card);
    return wrap;
  }

  function renderBody() {
    bodyHost.innerHTML = '';
    if (state.activeTitle) {
      bodyHost.appendChild(renderArticleView());
    } else if (state.activeEntityQid) {
      bodyHost.appendChild(renderEntityView());
    } else if (state.searchQuery) {
      bodyHost.appendChild(renderSearchView());
    } else {
      bodyHost.appendChild(renderHomeView());
    }
  }

  wikiscopeApi
    .languages(homeController.signal)
    .then((res) => {
      const list = res?.data?.languages;
      if (Array.isArray(list) && list.length > 0) {
        state.languages = list;
        renderLangDropdown();
      }
    })
    .catch(() => {});

  loadHomeDiscovery();
  renderBody();
  root.append(searchHeader, bodyHost);

  const cleanup = () => {
    activeController.abort();
    homeController.abort();
    const lb = document.getElementById('wikiscope-lightbox');
    if (lb) lb.remove();
    window.removeEventListener('trove:route-change', cleanup);
  };
  window.addEventListener('trove:route-change', cleanup);

  return root;
}
