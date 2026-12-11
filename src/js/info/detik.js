import { createIcon } from '../icons.js';
import { ApiError, fetchHtml, sanitizeHttpUrl } from '../api.js';
import { createDropdown } from '../dropdown.js';
import {
  createInfoDebugAccordion,
  createInfoErrorBox,
  createInfoLoading,
  createSourceBar,
} from './shared.js';

const DETIK_INDEKS_URL = 'https://news.detik.com/indeks';
const DETIK_RSS_URL = 'https://news.detik.com/rss';

function parseDetikIndeksHtml(html) {
  const parser = new DOMParser();
  const doc = parser.parseFromString(html, 'text/html');

  const articles = Array.from(
    doc.querySelectorAll('article.list-content__item, article')
  );

  const items = [];
  const seenLinks = new Set();

  for (const art of articles) {
    const titleLink =
      art.querySelector('.media__title a') ||
      art.querySelector('h3 a') ||
      art.querySelector('h2 a') ||
      art.querySelector('a[href]');

    const headingEl = art.querySelector('h3, h2, .media__title');
    const title = (headingEl?.textContent || titleLink?.textContent || '').trim();
    const rawHref = titleLink?.getAttribute('href') || '';
    const link = sanitizeHttpUrl(
      rawHref.startsWith('//') ? `https:${rawHref}` : rawHref
    );

    if (!title || !link || seenLinks.has(link)) continue;
    seenLinks.add(link);

    const dateEl =
      art.querySelector('.media__date span[title]') ||
      art.querySelector('.media__date') ||
      art.querySelector('time');
    const publishedAt =
      dateEl?.getAttribute('title')?.trim() || dateEl?.textContent?.trim() || '';

    items.push({ title, link, publishedAt });
  }

  return items;
}

function parseDetikRssXml(xmlText) {
  const parser = new DOMParser();
  const xml = parser.parseFromString(xmlText, 'application/xml');
  const itemNodes = Array.from(xml.querySelectorAll('item'));
  const items = [];

  for (const node of itemNodes) {
    const title = node.querySelector('title')?.textContent?.trim() || '';
    const link = sanitizeHttpUrl(node.querySelector('link')?.textContent?.trim() || '');
    const publishedAt = node.querySelector('pubDate')?.textContent?.trim() || '';
    if (title && link) {
      items.push({ title, link, publishedAt });
    }
  }
  return items;
}

/**
 * Handler khusus untuk Tool Detik News (Scraping Indeks HTML + fallback RSS).
 */
export function renderDetikTool({ headerCard, showToast }) {
  const wrap = document.createElement('div');
  wrap.className = 'flex flex-col gap-5';

  let mode = 'indeks'; // 'indeks' | 'rss'

  const controls = document.createElement('div');
  controls.className = 'flex flex-col gap-3 mt-2';

  const topBar = document.createElement('div');
  topBar.className = 'flex flex-wrap items-center justify-between gap-3';

  const modeDropdown = createDropdown({
    ariaLabel: 'Pilih sumber berita DetikNews',
    className: 'w-full sm:w-56',
    value: mode,
    options: [
      { value: 'indeks', label: 'Sumber: Indeks HTML', icon: 'newspaper' },
      { value: 'rss', label: 'Sumber: RSS Feed', icon: 'globe' },
    ],
    onChange: (val) => {
      mode = val;
      loadNews();
    },
  });

  const refreshBtn = document.createElement('button');
  refreshBtn.type = 'button';
  refreshBtn.className = 'trove-btn trove-btn-primary text-sm';
  refreshBtn.appendChild(createIcon('refresh', 16));
  const rTxt = document.createElement('span');
  rTxt.textContent = 'Muat Berita';
  refreshBtn.appendChild(rTxt);

  topBar.append(modeDropdown, refreshBtn);

  // Opsional: custom proxy prefix untuk testing mandiri
  const advDetails = document.createElement('details');
  advDetails.className =
    'rounded-xl border border-[var(--border-ink)]/40 bg-[var(--bg-surface-muted)] px-3.5 py-2 text-xs';
  const advSum = document.createElement('summary');
  advSum.className = 'cursor-pointer font-bold text-[var(--text-secondary)]';
  advSum.textContent = 'Opsi Proxy CORS (Opsional untuk testing)';
  const advBody = document.createElement('div');
  advBody.className = 'pt-2.5 pb-1 flex flex-col gap-1.5';
  const proxyInput = document.createElement('input');
  proxyInput.type = 'url';
  proxyInput.placeholder = 'Contoh: https://proxy-sendiri.workers.dev/?url=';
  proxyInput.className =
    'w-full px-3 py-2 rounded-lg border border-[var(--border-ink)]/50 bg-[var(--bg-canvas)] font-mono text-xs';
  const proxyNote = document.createElement('p');
  proxyNote.className = 'text-[11px] text-[var(--text-muted)]';
  proxyNote.textContent =
    'Kosongkan untuk fetch langsung. Untuk stabilitas di produksi, disarankan menjalankan proxy milik Anda sendiri.';
  advBody.append(proxyInput, proxyNote);
  advDetails.append(advSum, advBody);

  controls.append(
    topBar,
    advDetails,
    createSourceBar('Sumber: DetikNews (news.detik.com/indeks & /rss)')
  );
  headerCard.appendChild(controls);

  const resultArea = document.createElement('div');
  wrap.appendChild(resultArea);

  const loadNews = async () => {
    refreshBtn.disabled = true;
    resultArea.innerHTML = '';
    resultArea.appendChild(createInfoLoading('Mengambil headline terbaru dari DetikNews...'));

    try {
      const targetUrl = mode === 'rss' ? DETIK_RSS_URL : DETIK_INDEKS_URL;
      const res = await fetchHtml(targetUrl, {
        customProxyPrefix: proxyInput.value,
      });

      let items =
        mode === 'rss'
          ? parseDetikRssXml(res.html)
          : parseDetikIndeksHtml(res.html);

      let usedSource = mode;

      // Fallback otomatis ke RSS jika scraping HTML indeks tidak menemukan elemen
      if (items.length === 0 && mode === 'indeks') {
        try {
          const rssRes = await fetchHtml(DETIK_RSS_URL, {
            customProxyPrefix: proxyInput.value,
          });
          items = parseDetikRssXml(rssRes.html);
          if (items.length > 0) usedSource = 'rss-fallback';
        } catch {
          // Abaikan jika fallback juga gagal
        }
      }

      if (items.length === 0) {
        resultArea.innerHTML = '';
        resultArea.appendChild(
          createInfoErrorBox(
            'Tidak ada artikel headline yang dapat diurai dari halaman DetikNews.',
            'Struktur HTML mungkin berubah. Coba alihkan ke tab RSS Feed atau lihat Raw Response di bawah.',
            { source: usedSource, preview: res.html.slice(0, 1400) },
            showToast
          )
        );
        return;
      }

      resultArea.innerHTML = '';
      const card = document.createElement('div');
      card.className = 'trove-surface rounded-2xl p-5 sm:p-6 trove-fade-in';

      const head = document.createElement('div');
      head.className = 'flex items-center justify-between gap-2 mb-4';
      const h2 = document.createElement('h2');
      h2.className = 'text-lg font-extrabold';
      h2.textContent = `Headline Terbaru (${items.length})`;
      const tag = document.createElement('span');
      tag.className = 'text-xs font-bold text-[var(--text-secondary)]';
      tag.textContent = usedSource === 'indeks' ? 'Indeks HTML' : 'RSS Feed';
      head.append(h2, tag);

      const list = document.createElement('div');
      list.className = 'flex flex-col divide-y divide-[var(--border-ink)]/15';

      items.slice(0, 25).forEach((item, idx) => {
        const a = document.createElement('a');
        a.href = item.link;
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        a.className =
          'py-3.5 first:pt-1 last:pb-1 flex items-start justify-between gap-3 group hover:bg-[var(--bg-surface-muted)]/60 rounded-lg px-2 -mx-2 transition-colors';

        const left = document.createElement('div');
        left.className = 'min-w-0 flex-1';

        const title = document.createElement('h3');
        title.className =
          'text-sm sm:text-base font-bold text-[var(--text-primary)] group-hover:underline leading-snug';
        title.textContent = `${idx + 1}. ${item.title}`;

        left.appendChild(title);

        if (item.publishedAt) {
          const time = document.createElement('p');
          time.className = 'text-xs text-[var(--text-muted)] mt-1';
          time.textContent = item.publishedAt;
          left.appendChild(time);
        }

        const icon = createIcon(
          'externalLink',
          16,
          'shrink-0 mt-1 text-[var(--text-muted)] group-hover:text-[var(--text-primary)]'
        );
        a.append(left, icon);
        list.appendChild(a);
      });

      card.append(
        head,
        list,
        createSourceBar('Sumber: DetikNews (news.detik.com)'),
        createInfoDebugAccordion(
          {
            usedSource,
            count: items.length,
            sample: items.slice(0, 5),
          },
          false,
          showToast
        )
      );
      resultArea.appendChild(card);
    } catch (err) {
      resultArea.innerHTML = '';
      if (err instanceof ApiError && err.code === 'NETWORK_OR_CORS') {
        resultArea.appendChild(
          createInfoErrorBox(
            'DetikNews memblokir akses langsung dari browser. Gunakan proxy CORS publik untuk testing, atau lewati tool ini dulu.',
            'Untuk penggunaan yang lebih stabil, jalankan proxy server milik Anda sendiri lalu isi pada Opsi Proxy CORS.',
            null,
            showToast
          )
        );
      } else {
        resultArea.appendChild(
          createInfoErrorBox(
            err instanceof ApiError ? err.message : 'Gagal memuat berita DetikNews.',
            '',
            err instanceof ApiError ? err.raw : null,
            showToast
          )
        );
      }
    } finally {
      refreshBtn.disabled = false;
    }
  };

  refreshBtn.addEventListener('click', loadNews);
  wrap.appendChild(resultArea);

  queueMicrotask(loadNews);
  return wrap;
}
