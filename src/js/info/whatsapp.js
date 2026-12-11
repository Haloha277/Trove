import { createIcon } from '../icons.js';
import {
  ApiError,
  fetchHtml,
  isValidWhatsAppChannelUrl,
  normalizeInputUrl,
  sanitizeHttpUrl,
} from '../api.js';
import {
  createInfoDebugAccordion,
  createInfoErrorBox,
  createInfoLoading,
  createSourceBar,
} from './shared.js';

function parseWhatsAppOgMeta(html) {
  const parser = new DOMParser();
  const doc = parser.parseFromString(html, 'text/html');

  const getMeta = (prop) => {
    const el =
      doc.querySelector(`meta[property="${prop}"]`) ||
      doc.querySelector(`meta[name="${prop}"]`);
    return el?.getAttribute('content')?.trim() || '';
  };

  const title = getMeta('og:title') || doc.title?.trim() || '';
  const description = getMeta('og:description') || getMeta('description') || '';
  const image = sanitizeHttpUrl(getMeta('og:image'));

  // Coba ekstrak jumlah follower jika tercantum di deskripsi/teks halaman
  const bodyText = doc.body?.textContent || '';
  const followerMatch =
    `${description} ${bodyText}`.match(
      /([\d.,]+\s*[KMBkmbjtJT]*\s*(?:followers?|pengikut))/i
    );
  const followers = followerMatch ? followerMatch[1].trim() : '';

  return { title, description, image, followers };
}

/**
 * Handler khusus untuk Tool Metadata Channel WhatsApp (client-side OG scraping).
 */
export function renderWhatsappTool({ initialParams = {}, headerCard, showToast }) {
  const wrap = document.createElement('div');
  wrap.className = 'flex flex-col gap-5';

  // Disclaimer wajib
  const disclaimer = document.createElement('div');
  disclaimer.className =
    'mt-2 mb-4 px-4 py-3 rounded-xl border-2 border-[var(--border-ink)] bg-[var(--pop-butter)] text-[#111111] flex items-start gap-2.5 text-xs sm:text-sm font-bold';
  disclaimer.appendChild(createIcon('alert', 18, 'shrink-0 mt-0.5'));
  const dTxt = document.createElement('span');
  dTxt.textContent =
    'Ini hanya membaca metadata publik yang terlihat oleh siapa pun. Tidak mengakses data privat.';
  disclaimer.appendChild(dTxt);
  headerCard.appendChild(disclaimer);

  const form = document.createElement('form');
  form.className = 'flex flex-col gap-3';
  form.noValidate = true;

  const label = document.createElement('label');
  label.htmlFor = 'wa-channel-url';
  label.className = 'text-sm font-bold text-[var(--text-primary)]';
  label.textContent = 'URL Channel WhatsApp';

  const row = document.createElement('div');
  row.className = 'flex flex-col sm:flex-row gap-2.5';

  const inputBox = document.createElement('div');
  inputBox.className =
    'flex-1 flex items-center gap-2 px-3.5 min-h-[48px] rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-canvas)] shadow-[3px_3px_0_0_var(--shadow-ink)] focus-within:ring-2 focus-within:ring-[var(--pop-yellow)]';

  const hash = document.createElement('span');
  hash.className = 'font-mono font-bold text-[var(--text-muted)]';
  hash.textContent = '#';
  hash.setAttribute('aria-hidden', 'true');

  const input = document.createElement('input');
  input.id = 'wa-channel-url';
  input.type = 'url';
  input.placeholder = 'https://www.whatsapp.com/channel/0029Va...';
  input.value = initialParams.url || '';
  input.autocomplete = 'off';
  input.className =
    'flex-1 min-w-0 bg-transparent text-sm sm:text-base font-medium text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none';

  const pasteBtn = document.createElement('button');
  pasteBtn.type = 'button';
  pasteBtn.className =
    'inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-bold border border-[var(--border-ink)]/30 bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-muted)] cursor-pointer shrink-0';
  pasteBtn.appendChild(createIcon('clipboard', 14));
  const pTxt = document.createElement('span');
  pTxt.textContent = 'Tempel';
  pasteBtn.appendChild(pTxt);
  pasteBtn.addEventListener('click', async () => {
    try {
      const clip = await navigator.clipboard.readText();
      if (clip && clip.trim()) {
        input.value = clip.trim();
        showToast('URL ditempel');
      }
    } catch {
      showToast('Tempel manual dengan Ctrl+V');
      input.focus();
    }
  });

  inputBox.append(hash, input, pasteBtn);

  const submitBtn = document.createElement('button');
  submitBtn.type = 'submit';
  submitBtn.className = 'trove-btn trove-btn-primary min-h-[48px] px-6';
  submitBtn.appendChild(createIcon('messageCircle', 18));
  const sTxt = document.createElement('span');
  sTxt.textContent = 'Ambil Metadata';
  submitBtn.appendChild(sTxt);

  row.append(inputBox, submitBtn);

  // Opsional: custom CORS proxy untuk testing mandiri (tanpa hardcode proxy pihak ketiga)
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
    'Kosongkan untuk fetch langsung. Untuk penggunaan produksi yang stabil, disarankan menjalankan proxy milik sendiri.';
  advBody.append(proxyInput, proxyNote);
  advDetails.append(advSum, advBody);

  form.append(
    label,
    row,
    advDetails,
    createSourceBar('Sumber: Halaman Publik WhatsApp (Open Graph Metadata)')
  );
  headerCard.appendChild(form);

  const resultArea = document.createElement('div');
  wrap.appendChild(resultArea);

  const runScrape = async (rawUrl) => {
    const clean = normalizeInputUrl(rawUrl);
    if (!clean || !isValidWhatsAppChannelUrl(clean)) {
      resultArea.innerHTML = '';
      resultArea.appendChild(
        createInfoErrorBox(
          'URL Channel WhatsApp tidak valid. Gunakan format https://www.whatsapp.com/channel/<CHANNEL_ID>.'
        )
      );
      return;
    }

    submitBtn.disabled = true;
    sTxt.textContent = 'Mengambil...';
    resultArea.innerHTML = '';
    resultArea.appendChild(createInfoLoading('Mengambil metadata publik Channel WhatsApp...'));

    try {
      const res = await fetchHtml(clean, {
        customProxyPrefix: proxyInput.value,
      });
      const parsed = parseWhatsAppOgMeta(res.html);

      if (!parsed.title && !parsed.description && !parsed.image) {
        resultArea.innerHTML = '';
        resultArea.appendChild(
          createInfoErrorBox(
            'Metadata Open Graph tidak ditemukan pada halaman tersebut.',
            'Pastikan URL channel aktif dan dapat dibuka secara publik.',
            { status: res.status, htmlSnippet: res.html.slice(0, 1200) },
            showToast
          )
        );
        return;
      }

      resultArea.innerHTML = '';
      const card = document.createElement('div');
      card.className = 'trove-surface rounded-2xl p-5 sm:p-6 trove-fade-in';

      const profileRow = document.createElement('div');
      profileRow.className = 'flex items-start gap-4';

      const avatarBox = document.createElement('div');
      avatarBox.className =
        'w-20 h-20 rounded-2xl border-2 border-[var(--border-ink)] bg-[var(--bg-surface-muted)] overflow-hidden shrink-0 flex items-center justify-center';
      if (parsed.image) {
        const img = document.createElement('img');
        img.src = parsed.image;
        img.alt = parsed.title || 'Avatar Channel WhatsApp';
        img.referrerPolicy = 'no-referrer';
        img.className = 'w-full h-full object-cover';
        img.addEventListener('error', () => {
          avatarBox.innerHTML = '';
          avatarBox.appendChild(createIcon('messageCircle', 28));
        });
        avatarBox.appendChild(img);
      } else {
        avatarBox.appendChild(createIcon('messageCircle', 28));
      }

      const infoCol = document.createElement('div');
      infoCol.className = 'flex-1 min-w-0';

      const chName = document.createElement('h2');
      chName.className = 'text-xl font-extrabold break-words';
      chName.textContent = parsed.title || 'Channel WhatsApp';

      if (parsed.followers) {
        const fol = document.createElement('p');
        fol.className = 'text-xs font-bold text-[var(--text-secondary)] mt-1 tabular-nums';
        fol.textContent = parsed.followers;
        infoCol.append(chName, fol);
      } else {
        infoCol.appendChild(chName);
      }

      const desc = document.createElement('p');
      desc.className = 'text-sm text-[var(--text-secondary)] mt-2 leading-relaxed break-words';
      desc.textContent = parsed.description || 'Tidak ada deskripsi publik.';
      infoCol.appendChild(desc);

      profileRow.append(avatarBox, infoCol);
      card.append(
        profileRow,
        createSourceBar('Sumber: Halaman Publik WhatsApp (www.whatsapp.com)'),
        createInfoDebugAccordion(
          {
            parsed,
            status: res.status,
            htmlSnippet: res.html.slice(0, 1200),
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
            'WhatsApp memblokir akses langsung dari browser. Gunakan proxy CORS publik untuk testing, atau lewati tool ini dulu.',
            'Untuk hasil yang lebih stabil di produksi, jalankan proxy server milik Anda sendiri lalu masukkan prefix-nya di Opsi Proxy CORS.',
            null,
            showToast
          )
        );
      } else {
        resultArea.appendChild(
          createInfoErrorBox(
            err instanceof ApiError ? err.message : 'Gagal mengambil metadata WhatsApp Channel.',
            '',
            err instanceof ApiError ? err.raw : null,
            showToast
          )
        );
      }
    } finally {
      submitBtn.disabled = false;
      sTxt.textContent = 'Ambil Metadata';
    }
  };

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    runScrape(input.value);
  });

  if (initialParams.url) {
    queueMicrotask(() => runScrape(initialParams.url));
  }

  return wrap;
}
