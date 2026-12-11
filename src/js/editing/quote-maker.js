import { createIcon } from '../icons.js';
import { createInfoDebugAccordion, createInfoErrorBox, createSourceBar } from '../info/shared.js';
import { makeImagePinInteractive } from '../components/pin-viewer.js';

const QUOTE_API_BASE = 'https://quote-maker-api.vercel.app/api/quote';

/**
 * Tool 3: Quote Maker (PNG langsung via <img src> & <a download="quote.png">).
 */
export function renderQuoteMakerTool({ headerCard, showToast }) {
  const wrap = document.createElement('div');
  wrap.className = 'flex flex-col gap-5';

  const form = document.createElement('form');
  form.className = 'mt-3 flex flex-col gap-4';
  form.noValidate = true;

  // 1. Textarea Quote Text (wajib)
  const textGroup = document.createElement('div');
  textGroup.className = 'flex flex-col gap-1.5';
  const textLabelRow = document.createElement('div');
  textLabelRow.className = 'flex items-center justify-between gap-2';
  const textLabel = document.createElement('label');
  textLabel.htmlFor = 'quote-text-input';
  textLabel.className = 'text-sm font-bold text-[var(--text-primary)]';
  textLabel.textContent = 'Quote Text';

  const charCount = document.createElement('span');
  charCount.className = 'text-xs font-mono text-[var(--text-muted)] tabular-nums';
  charCount.textContent = '0 / 500';
  textLabelRow.append(textLabel, charCount);

  const textArea = document.createElement('textarea');
  textArea.id = 'quote-text-input';
  textArea.rows = 3;
  textArea.maxLength = 500;
  textArea.placeholder = 'Tulis kutipan atau kata-kata favoritmu di sini...';
  textArea.className =
    'w-full p-3.5 rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-canvas)] text-sm sm:text-base font-medium text-[var(--text-primary)] placeholder:text-[var(--text-muted)] shadow-[3px_3px_0_0_var(--shadow-ink)] focus:outline-none focus:ring-2 focus:ring-[var(--pop-yellow)] resize-y';
  textArea.addEventListener('input', () => {
    charCount.textContent = `${textArea.value.length} / 500`;
  });

  textGroup.append(textLabelRow, textArea);

  // 2. Username & Display Name
  const identityGrid = document.createElement('div');
  identityGrid.className = 'grid grid-cols-1 sm:grid-cols-2 gap-3';

  const userGroup = document.createElement('div');
  userGroup.className = 'flex flex-col gap-1.5';
  const userLabel = document.createElement('label');
  userLabel.htmlFor = 'quote-username-input';
  userLabel.className = 'text-sm font-bold text-[var(--text-primary)]';
  userLabel.textContent = 'Username (Opsional)';
  const userInput = document.createElement('input');
  userInput.id = 'quote-username-input';
  userInput.type = 'text';
  userInput.value = 'trove_user';
  userInput.placeholder = 'trove_user';
  userInput.autocomplete = 'off';
  userInput.className =
    'w-full px-3.5 min-h-[48px] rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-canvas)] text-sm sm:text-base font-medium text-[var(--text-primary)] placeholder:text-[var(--text-muted)] shadow-[3px_3px_0_0_var(--shadow-ink)] focus:outline-none focus:ring-2 focus:ring-[var(--pop-yellow)]';
  userGroup.append(userLabel, userInput);

  const nameGroup = document.createElement('div');
  nameGroup.className = 'flex flex-col gap-1.5';
  const nameLabel = document.createElement('label');
  nameLabel.htmlFor = 'quote-displayname-input';
  nameLabel.className = 'text-sm font-bold text-[var(--text-primary)]';
  nameLabel.textContent = 'Display Name (Opsional)';
  const nameInput = document.createElement('input');
  nameInput.id = 'quote-displayname-input';
  nameInput.type = 'text';
  nameInput.placeholder = 'Nama tampilan (misal: Trove Creator)';
  nameInput.autocomplete = 'off';
  nameInput.className =
    'w-full px-3.5 min-h-[48px] rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-canvas)] text-sm sm:text-base font-medium text-[var(--text-primary)] placeholder:text-[var(--text-muted)] shadow-[3px_3px_0_0_var(--shadow-ink)] focus:outline-none focus:ring-2 focus:ring-[var(--pop-yellow)]';
  nameGroup.append(nameLabel, nameInput);

  identityGrid.append(userGroup, nameGroup);

  const submitBtn = document.createElement('button');
  submitBtn.type = 'submit';
  submitBtn.className = 'trove-btn trove-btn-primary w-full sm:w-auto sm:self-start min-h-[50px] px-6';
  submitBtn.appendChild(createIcon('quote', 18));
  const submitTxt = document.createElement('span');
  submitTxt.textContent = 'Generate Quote';
  submitBtn.appendChild(submitTxt);

  form.append(textGroup, identityGrid, submitBtn);
  headerCard.append(form, createSourceBar('Sumber: Quote Maker API (quote-maker-api.vercel.app)'));

  const resultArea = document.createElement('div');
  wrap.appendChild(resultArea);

  const generateQuote = () => {
    const cleanText = textArea.value.trim();
    if (!cleanText) {
      resultArea.innerHTML = '';
      resultArea.appendChild(
        createInfoErrorBox('Quote Text tidak boleh kosong.', '', null, showToast)
      );
      textArea.focus();
      return;
    }

    const cleanUsername = userInput.value.trim() || 'trove_user';
    const cleanDisplayName = nameInput.value.trim();

    const params = new URLSearchParams({
      text: cleanText,
      username: cleanUsername,
      displayName: cleanDisplayName,
    });
    const quoteUrl = `${QUOTE_API_BASE}?${params.toString()}`;

    submitBtn.disabled = true;
    submitTxt.textContent = 'Membuat...';
    resultArea.innerHTML = '';

    const card = document.createElement('div');
    card.className = 'trove-surface rounded-2xl p-5 sm:p-6 trove-fade-in flex flex-col gap-5';

    const previewBox = document.createElement('div');
    previewBox.className =
      'relative rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-surface-muted)] overflow-hidden p-3 sm:p-5 flex items-center justify-center min-h-[260px]';

    // Skeleton image saat loading
    const skeletonWrap = document.createElement('div');
    skeletonWrap.className = 'w-full flex flex-col items-center gap-3';
    skeletonWrap.setAttribute('role', 'status');
    skeletonWrap.setAttribute('aria-live', 'polite');

    const skeletonImg = document.createElement('div');
    skeletonImg.className =
      'trove-skeleton w-full max-w-md h-60 sm:h-72 rounded-xl border-2 border-[var(--border-ink)]/25';
    const skeletonTxt = document.createElement('p');
    skeletonTxt.className = 'text-xs sm:text-sm font-bold text-[var(--text-secondary)]';
    skeletonTxt.textContent = 'Membuat gambar quote...';
    skeletonWrap.append(skeletonImg, skeletonTxt);

    const img = document.createElement('img');
    img.src = quoteUrl;
    img.alt = `Quote oleh ${cleanDisplayName || cleanUsername}`;
    img.className = 'hidden max-w-full h-auto max-h-[540px] mx-auto rounded-lg object-contain';

    const actionsRow = document.createElement('div');
    actionsRow.className = 'hidden flex flex-wrap items-center justify-between gap-3';

    const meta = document.createElement('p');
    meta.className = 'text-xs font-semibold text-[var(--text-secondary)]';
    meta.textContent = `Format PNG · @${cleanUsername.replace(/^@/, '')}`;

    const dlLink = document.createElement('a');
    dlLink.href = quoteUrl;
    dlLink.setAttribute('download', 'quote.png');
    dlLink.target = '_blank';
    dlLink.rel = 'noopener noreferrer';
    dlLink.className = 'trove-btn trove-btn-primary w-full sm:w-auto justify-center';
    dlLink.appendChild(createIcon('download', 18));
    const dlTxt = document.createElement('span');
    dlTxt.textContent = 'Download PNG';
    dlLink.appendChild(dlTxt);

    actionsRow.append(meta, dlLink);

    img.addEventListener('load', () => {
      skeletonWrap.remove();
      img.classList.remove('hidden');
      actionsRow.classList.remove('hidden');
      submitBtn.disabled = false;
      submitTxt.textContent = 'Generate Quote';
      makeImagePinInteractive(
        img,
        {
          id: `quote-${quoteUrl}`,
          title: cleanText,
          image_url: quoteUrl,
          original_url: quoteUrl,
          author: cleanDisplayName || `@${cleanUsername.replace(/^@/, '')}`,
        },
        { searchQuery: 'quote aesthetic', showToast }
      );
    });

    img.addEventListener('error', () => {
      submitBtn.disabled = false;
      submitTxt.textContent = 'Generate Quote';
      resultArea.innerHTML = '';
      resultArea.appendChild(
        createInfoErrorBox(
          'Gagal membuat quote. Coba lagi.',
          '',
          { quoteUrl },
          showToast
        )
      );
    });

    previewBox.append(skeletonWrap, img);
    card.append(
      previewBox,
      actionsRow,
      createInfoDebugAccordion({ endpoint: quoteUrl }, false, showToast)
    );
    resultArea.appendChild(card);
  };

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    generateQuote();
  });

  return wrap;
}
