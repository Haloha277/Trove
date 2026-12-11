import { createIcon } from '../icons.js';
import { ApiError, fetchJson, sanitizeHttpUrl } from '../api.js';
import { createDropdown } from '../dropdown.js';
import {
  createInfoDebugAccordion,
  createInfoErrorBox,
  createSourceBar,
} from './shared.js';

const PORTAL_SOURCES = [
  {
    value: 'cnn',
    label: 'CNN Indonesia',
    endpoint: 'https://berita-indo-api.vercel.app/v1/cnn-news',
  },
  {
    value: 'cnbc',
    label: 'CNBC Indonesia',
    endpoint: 'https://berita-indo-api.vercel.app/v1/cnbc-news',
  },
];

function formatIndonesianDate(isoString) {
  if (!isoString) return '';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return String(isoString);
  try {
    return new Intl.DateTimeFormat('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(date);
  } catch {
    return date.toLocaleDateString('id-ID');
  }
}

function extractArticleImage(rawImage) {
  if (!rawImage) return null;
  if (typeof rawImage === 'string') return sanitizeHttpUrl(rawImage);
  if (typeof rawImage === 'object') {
    return (
      sanitizeHttpUrl(rawImage.large) ||
      sanitizeHttpUrl(rawImage.small) ||
      sanitizeHttpUrl(rawImage.url) ||
      sanitizeHttpUrl(rawImage.src) ||
      null
    );
  }
  return null;
}

function parseBeritaResponse(rawJson) {
  if (!rawJson || typeof rawJson !== 'object') return [];
  const rawList = Array.isArray(rawJson.data)
    ? rawJson.data
    : Array.isArray(rawJson.posts)
      ? rawJson.posts
      : Array.isArray(rawJson)
        ? rawJson
        : [];

  const items = [];
  for (const item of rawList) {
    if (!item || typeof item !== 'object') continue;
    const title = typeof item.title === 'string' ? item.title.trim() : '';
    const link = sanitizeHttpUrl(item.link || item.url);
    if (!title || !link) continue;

    items.push({
      title,
      link,
      isoDate: item.isoDate || item.pubDate || item.date || '',
      snippet:
        typeof item.contentSnippet === 'string'
          ? item.contentSnippet.trim()
          : typeof item.description === 'string'
            ? item.description.trim()
            : '',
      image: extractArticleImage(item.image || item.thumbnail),
    });
  }
  return items;
}

function createNewsSkeletonGrid() {
  const wrap = document.createElement('div');
  wrap.className = 'flex flex-col gap-3 trove-fade-in';
  wrap.setAttribute('role', 'status');
  wrap.setAttribute('aria-live', 'polite');

  for (let i = 0; i < 5; i++) {
    const row = document.createElement('div');
    row.className = 'trove-list-card p-3.5 sm:p-4 flex items-start gap-3.5';

    const thumb = document.createElement('div');
    thumb.className =
      'trove-skeleton w-24 h-20 sm:w-32 sm:h-24 rounded-xl border-2 border-[var(--border-ink)]/20 shrink-0';

    const lines = document.createElement('div');
    lines.className = 'flex-1 min-w-0 flex flex-col gap-2 py-0.5';

    const l1 = document.createElement('div');
    l1.className = 'trove-skeleton h-4 w-11/12 rounded-md';
    const l2 = document.createElement('div');
    l2.className = 'trove-skeleton h-4 w-3/4 rounded-md';
    const l3 = document.createElement('div');
    l3.className = 'trove-skeleton h-3 w-1/3 rounded-md mt-1';

    lines.append(l1, l2, l3);
    row.append(thumb, lines);
    wrap.appendChild(row);
  }
  return wrap;
}

/**
 * Handler khusus untuk Tool Berita Indonesia (CNN Indonesia & CNBC Indonesia).
 */
export function renderBeritaIndonesiaTool({ headerCard, showToast }) {
  const wrap = document.createElement('div');
  wrap.className = 'flex flex-col gap-5';

  let activePortal = PORTAL_SOURCES[0];
  let cachedItems = [];
  let cachedRaw = null;

  const controls = document.createElement('div');
  controls.className = 'flex flex-col gap-3 mt-2';

  const topBar = document.createElement('div');
  topBar.className = 'flex flex-wrap items-center gap-2.5';

  const portalDropdown = createDropdown({
    ariaLabel: 'Pilih portal berita Indonesia',
    className: 'w-full sm:w-56',
    value: activePortal.value,
    options: PORTAL_SOURCES.map((p) => ({
      value: p.value,
      label: p.label,
      icon: 'newspaper',
    })),
    onChange: (val) => {
      activePortal = PORTAL_SOURCES.find((p) => p.value === val) || PORTAL_SOURCES[0];
      loadNews();
    },
  });

  const searchBox = document.createElement('div');
  searchBox.className =
    'flex-1 min-w-[200px] flex items-center gap-2 px-3 min-h-[44px] rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-canvas)] focus-within:ring-2 focus-within:ring-[var(--pop-yellow)]';
  searchBox.appendChild(createIcon('search', 16, 'shrink-0 text-[var(--text-muted)]'));

  const searchInput = document.createElement('input');
  searchInput.type = 'search';
  searchInput.placeholder = 'Cari judul berita...';
  searchInput.autocomplete = 'off';
  searchInput.className =
    'flex-1 min-w-0 bg-transparent text-xs sm:text-sm font-semibold text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none';
  searchBox.appendChild(searchInput);

  const refreshBtn = document.createElement('button');
  refreshBtn.type = 'button';
  refreshBtn.className = 'trove-btn trove-btn-primary text-sm';
  refreshBtn.appendChild(createIcon('refresh', 16));
  const rTxt = document.createElement('span');
  rTxt.textContent = 'Muat Ulang';
  refreshBtn.appendChild(rTxt);

  topBar.append(portalDropdown, searchBox, refreshBtn);
  controls.append(topBar, createSourceBar('Sumber: Berita Indo API (CNN & CNBC Indonesia)'));
  headerCard.appendChild(controls);

  const resultArea = document.createElement('div');
  wrap.appendChild(resultArea);

  const renderNewsList = () => {
    const q = searchInput.value.trim().toLowerCase();
    const filtered = q
      ? cachedItems.filter(
          (item) =>
            item.title.toLowerCase().includes(q) ||
            item.snippet.toLowerCase().includes(q)
        )
      : cachedItems;

    resultArea.innerHTML = '';

    const container = document.createElement('div');
    container.className = 'trove-surface rounded-2xl p-4 sm:p-6 trove-fade-in flex flex-col gap-4';

    const head = document.createElement('div');
    head.className = 'flex flex-wrap items-center justify-between gap-2';

    const h2 = document.createElement('h2');
    h2.className = 'text-base sm:text-lg font-extrabold tracking-tight';
    h2.textContent = `${activePortal.label} (${filtered.length} berita)`;

    const meta = document.createElement('span');
    meta.className = 'text-xs font-semibold text-[var(--text-secondary)]';
    meta.textContent = q ? `Filter: "${searchInput.value.trim()}"` : 'Update real-time';

    head.append(h2, meta);
    container.appendChild(head);

    if (filtered.length === 0) {
      const empty = document.createElement('div');
      empty.className =
        'p-6 rounded-xl border-2 border-[var(--border-ink)]/30 bg-[var(--bg-surface-muted)] text-center text-sm font-semibold text-[var(--text-secondary)]';
      empty.textContent = q
        ? `Tidak ada berita yang cocok dengan "${searchInput.value.trim()}".`
        : 'Belum ada berita tersedia saat ini.';
      container.appendChild(empty);
    } else {
      const list = document.createElement('div');
      list.className = 'flex flex-col gap-3';

      filtered.slice(0, 30).forEach((item) => {
        const card = document.createElement('a');
        card.href = item.link;
        card.target = '_blank';
        card.rel = 'noopener noreferrer';
        card.className =
          'trove-list-card p-3.5 sm:p-4 flex items-start gap-3.5 group text-left';

        const thumbWrap = document.createElement('div');
        thumbWrap.className =
          'w-24 h-20 sm:w-32 sm:h-24 rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-surface-muted)] overflow-hidden shrink-0 flex items-center justify-center';

        if (item.image) {
          const img = document.createElement('img');
          img.src = item.image;
          img.alt = item.title;
          img.referrerPolicy = 'no-referrer';
          img.loading = 'lazy';
          img.className = 'w-full h-full object-cover block';
          img.addEventListener('error', () => {
            thumbWrap.innerHTML = '';
            thumbWrap.appendChild(createIcon('newspaper', 24, 'text-[var(--text-muted)]'));
          });
          thumbWrap.appendChild(img);
        } else {
          thumbWrap.appendChild(createIcon('newspaper', 24, 'text-[var(--text-muted)]'));
        }

        const body = document.createElement('div');
        body.className = 'flex-1 min-w-0 flex flex-col gap-1.5';

        const title = document.createElement('h3');
        title.className =
          'text-sm sm:text-base font-extrabold text-[var(--text-primary)] leading-snug line-clamp-2 group-hover:underline';
        title.textContent = item.title;
        body.appendChild(title);

        if (item.snippet) {
          const snippet = document.createElement('p');
          snippet.className =
            'text-xs text-[var(--text-secondary)] leading-relaxed line-clamp-2 hidden sm:block';
          snippet.textContent = item.snippet;
          body.appendChild(snippet);
        }

        const foot = document.createElement('div');
        foot.className =
          'flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] sm:text-xs font-semibold text-[var(--text-muted)]';

        const dateSpan = document.createElement('span');
        dateSpan.className = 'inline-flex items-center gap-1.5 tabular-nums';
        dateSpan.appendChild(createIcon('calendar', 13));
        const dateTxt = document.createElement('span');
        dateTxt.textContent = formatIndonesianDate(item.isoDate) || 'Terbaru';
        dateSpan.appendChild(dateTxt);

        const readSpan = document.createElement('span');
        readSpan.className =
          'inline-flex items-center gap-1 font-extrabold text-[var(--text-primary)]';
        const readTxt = document.createElement('span');
        readTxt.textContent = 'Baca Berita';
        readSpan.append(readTxt, createIcon('arrowUpRight', 13));

        foot.append(dateSpan, readSpan);
        body.appendChild(foot);

        card.append(thumbWrap, body);
        list.appendChild(card);
      });

      container.appendChild(list);
    }

    container.append(
      createSourceBar(`Sumber: ${activePortal.label} via Berita Indo API`),
      createInfoDebugAccordion(
        {
          portal: activePortal.label,
          endpoint: activePortal.endpoint,
          totalItems: cachedItems.length,
          sample: cachedItems.slice(0, 3),
          rawMeta: cachedRaw && typeof cachedRaw === 'object' ? { status: cachedRaw.status, messages: cachedRaw.messages } : null,
        },
        false,
        showToast
      )
    );
    resultArea.appendChild(container);
  };

  const loadNews = async () => {
    refreshBtn.disabled = true;
    resultArea.innerHTML = '';
    resultArea.appendChild(createNewsSkeletonGrid());

    try {
      const json = await fetchJson(activePortal.endpoint);
      cachedRaw = json;
      cachedItems = parseBeritaResponse(json);

      if (cachedItems.length === 0) {
        resultArea.innerHTML = '';
        resultArea.appendChild(
          createInfoErrorBox(
            `Daftar berita dari ${activePortal.label} kosong atau tidak dapat diurai.`,
            'Silakan coba muat ulang atau ganti sumber portal berita.',
            json,
            showToast
          )
        );
        return;
      }

      renderNewsList();
    } catch (err) {
      resultArea.innerHTML = '';
      resultArea.appendChild(
        createInfoErrorBox(
          err instanceof ApiError ? err.message : `Gagal memuat berita dari ${activePortal.label}.`,
          'Periksa koneksi internet Anda atau coba pindah ke portal lain.',
          err instanceof ApiError ? err.raw : null,
          showToast
        )
      );
    } finally {
      refreshBtn.disabled = false;
    }
  };

  searchInput.addEventListener('input', () => {
    if (cachedItems.length > 0) {
      renderNewsList();
    }
  });
  refreshBtn.addEventListener('click', loadNews);

  queueMicrotask(loadNews);
  return wrap;
}
