import { createIcon } from '../icons.js';
import { ApiError, fetchJson } from '../api.js';
import {
  createInfoDebugAccordion,
  createInfoErrorBox,
  createInfoLoading,
  createSourceBar,
} from '../info/shared.js';

const PASSWORD_API_BASE = 'https://password-generator-api-ten.vercel.app/api';

const TABS = [
  { id: 'password', label: 'Password', icon: 'key' },
  { id: 'pin', label: 'PIN', icon: 'qrCode' },
  { id: 'passphrase', label: 'Passphrase', icon: 'type' },
  { id: 'strength', label: 'Cek Kekuatan', icon: 'shieldCheck' },
];

function createCheckboxRow(id, labelText, checked = true) {
  const label = document.createElement('label');
  label.htmlFor = id;
  label.className =
    'flex items-center gap-2.5 px-3 py-2.5 rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-surface-muted)] transition-colors cursor-pointer select-none text-xs sm:text-sm font-bold';

  const input = document.createElement('input');
  input.id = id;
  input.type = 'checkbox';
  input.checked = checked;
  input.className = 'w-4 h-4 accent-[#111111] dark:accent-[#FFD014] cursor-pointer shrink-0';

  const span = document.createElement('span');
  span.textContent = labelText;
  label.append(input, span);
  return { label, input };
}

function normalizeStrengthResult(rawJson, inputPassword) {
  const root = rawJson && typeof rawJson === 'object' ? rawJson : {};
  const data = root.data && typeof root.data === 'object' ? root.data : root;

  const length = Number(data.length ?? inputPassword.length) || inputPassword.length;
  const rawLabel = String(
    data.strength || data.label || data.level || data.rating || data.status || ''
  )
    .trim()
    .toLowerCase();

  let rawScore = data.score ?? data.strengthScore ?? data.points;
  let percent = 0;

  if (typeof rawScore === 'number' && Number.isFinite(rawScore)) {
    if (rawScore <= 4) {
      percent = Math.round(((rawScore + (rawScore === 0 ? 0.4 : 0)) / 4) * 100);
      if (rawScore === 0) percent = 15;
    } else if (rawScore <= 5) {
      percent = Math.round((rawScore / 5) * 100);
    } else if (rawScore <= 10) {
      percent = Math.round((rawScore / 10) * 100);
    } else {
      percent = Math.min(100, Math.max(0, Math.round(rawScore)));
    }
  } else {
    if (rawLabel.includes('very strong') || rawLabel.includes('sangat kuat')) percent = 100;
    else if (rawLabel.includes('strong') || rawLabel.includes('kuat')) percent = 80;
    else if (
      rawLabel.includes('medium') ||
      rawLabel.includes('fair') ||
      rawLabel.includes('moderate') ||
      rawLabel.includes('sedang')
    )
      percent = 58;
    else if (rawLabel.includes('very weak') || rawLabel.includes('sangat lemah')) percent = 18;
    else if (rawLabel.includes('weak') || rawLabel.includes('lemah')) percent = 35;
    else percent = Math.min(100, Math.max(15, length * 6));
  }

  let labelId = 'Sedang';
  let tier = 'yellow'; // 'red' | 'yellow' | 'green'

  if (rawLabel.includes('very weak') || rawLabel.includes('sangat lemah') || percent < 25) {
    labelId = 'Sangat Lemah';
    tier = 'red';
  } else if (rawLabel.includes('weak') || rawLabel.includes('lemah') || percent < 45) {
    labelId = 'Lemah';
    tier = 'red';
  } else if (
    rawLabel.includes('very strong') ||
    rawLabel.includes('sangat kuat') ||
    percent >= 85
  ) {
    labelId = 'Sangat Kuat';
    tier = 'green';
  } else if (rawLabel.includes('strong') || rawLabel.includes('kuat') || percent >= 68) {
    labelId = 'Kuat';
    tier = 'green';
  } else {
    labelId = 'Sedang';
    tier = 'yellow';
  }

  const suggestions = Array.isArray(data.suggestions)
    ? data.suggestions
    : Array.isArray(data.feedback?.suggestions)
      ? data.feedback.suggestions
      : [];

  return {
    percent: Math.max(10, Math.min(100, percent)),
    labelId,
    tier,
    length,
    suggestions: suggestions.filter((s) => typeof s === 'string' && s.trim()),
  };
}

/**
 * Tool 2: Password & Passphrase Generator (4 Tab dalam 1 halaman).
 */
export function renderPasswordGeneratorTool({ headerCard, showToast }) {
  const wrap = document.createElement('div');
  wrap.className = 'flex flex-col gap-5';

  let activeTab = 'password';

  // Tab Bar (horizontally scrollable di mobile)
  const tabBar = document.createElement('div');
  tabBar.className = 'mt-3 flex items-center gap-2 overflow-x-auto no-scrollbar pb-1';
  tabBar.setAttribute('role', 'tablist');
  tabBar.setAttribute('aria-label', 'Mode Generator Password');

  /** @type {Record<string, HTMLButtonElement>} */
  const tabButtons = {};
  /** @type {Record<string, HTMLElement>} */
  const tabPanels = {};

  const panelHost = document.createElement('div');
  panelHost.className = 'mt-4 pt-4 border-t border-[var(--border-ink)]/15';

  const resultArea = document.createElement('div');

  const setActiveTab = (tabId) => {
    activeTab = tabId;
    for (const t of TABS) {
      const btn = tabButtons[t.id];
      const panel = tabPanels[t.id];
      const selected = t.id === tabId;
      btn.setAttribute('aria-selected', selected ? 'true' : 'false');
      btn.className = `trove-btn !min-h-[42px] !px-3.5 text-xs sm:text-sm whitespace-nowrap shrink-0 ${
        selected ? 'trove-btn-primary' : 'trove-btn-secondary'
      }`;
      panel.classList.toggle('hidden', !selected);
    }
    resultArea.innerHTML = '';
  };

  TABS.forEach((t) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.role = 'tab';
    btn.className = 'trove-btn trove-btn-secondary !min-h-[42px] !px-3.5 text-xs sm:text-sm';
    btn.appendChild(createIcon(t.icon, 16));
    const span = document.createElement('span');
    span.textContent = t.label;
    btn.appendChild(span);
    btn.addEventListener('click', () => setActiveTab(t.id));
    tabButtons[t.id] = btn;
    tabBar.appendChild(btn);
  });

  const renderCopyListCard = (title, items, rawJson) => {
    resultArea.innerHTML = '';
    const card = document.createElement('div');
    card.className = 'trove-surface rounded-2xl p-5 sm:p-6 trove-fade-in flex flex-col gap-4';

    const head = document.createElement('div');
    head.className = 'flex items-center justify-between gap-2 flex-wrap';
    const h2 = document.createElement('h2');
    h2.className = 'text-base sm:text-lg font-extrabold';
    h2.textContent = title;
    head.appendChild(h2);

    if (items.length > 1) {
      const copyAllBtn = document.createElement('button');
      copyAllBtn.type = 'button';
      copyAllBtn.className = 'trove-btn trove-btn-secondary !min-h-[38px] !px-3 text-xs';
      copyAllBtn.appendChild(createIcon('copy', 14));
      const caTxt = document.createElement('span');
      caTxt.textContent = 'Salin Semua';
      copyAllBtn.appendChild(caTxt);
      copyAllBtn.addEventListener('click', async () => {
        try {
          await navigator.clipboard.writeText(items.join('\n'));
          showToast(`${items.length} hasil disalin ke clipboard`);
        } catch {
          showToast('Gagal menyalin', 'error');
        }
      });
      head.appendChild(copyAllBtn);
    }

    const list = document.createElement('div');
    list.className = 'flex flex-col gap-2.5';

    items.forEach((value) => {
      const row = document.createElement('div');
      row.className =
        'flex items-center justify-between gap-3 p-3.5 rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-surface-muted)]';

      const code = document.createElement('code');
      code.className =
        'font-mono text-sm sm:text-base font-bold text-[var(--text-primary)] break-all select-all min-w-0 flex-1';
      code.textContent = value;

      const copyBtn = document.createElement('button');
      copyBtn.type = 'button';
      copyBtn.className = 'trove-btn trove-btn-primary !min-h-[38px] !px-3.5 text-xs shrink-0';
      copyBtn.appendChild(createIcon('copy', 15));
      const cTxt = document.createElement('span');
      cTxt.textContent = 'Copy';
      copyBtn.appendChild(cTxt);
      copyBtn.addEventListener('click', async () => {
        try {
          await navigator.clipboard.writeText(value);
          showToast('Disalin ke clipboard');
        } catch {
          showToast('Gagal menyalin', 'error');
        }
      });

      row.append(code, copyBtn);
      list.appendChild(row);
    });

    card.append(head, list, createInfoDebugAccordion(rawJson, false, showToast));
    resultArea.appendChild(card);
  };

  // =========================================================================
  // TAB 1: PASSWORD
  // =========================================================================
  const pwPanel = document.createElement('form');
  pwPanel.className = 'flex flex-col gap-4';
  pwPanel.noValidate = true;

  const lenRow = document.createElement('div');
  lenRow.className = 'flex flex-col gap-2';
  const lenHead = document.createElement('div');
  lenHead.className = 'flex items-center justify-between gap-3';
  const lenLabel = document.createElement('label');
  lenLabel.htmlFor = 'pw-length-range';
  lenLabel.className = 'text-sm font-bold text-[var(--text-primary)]';
  lenLabel.textContent = 'Panjang Karakter (4–128)';

  const lenNumber = document.createElement('input');
  lenNumber.type = 'number';
  lenNumber.min = '4';
  lenNumber.max = '128';
  lenNumber.value = '16';
  lenNumber.setAttribute('aria-label', 'Angka Panjang Karakter');
  lenNumber.className =
    'w-20 px-2.5 py-1.5 rounded-lg border-2 border-[var(--border-ink)] bg-[var(--bg-canvas)] font-mono text-sm font-bold text-center tabular-nums';

  const lenRange = document.createElement('input');
  lenRange.id = 'pw-length-range';
  lenRange.type = 'range';
  lenRange.min = '4';
  lenRange.max = '128';
  lenRange.value = '16';
  lenRange.className = 'w-full accent-[#111111] dark:accent-[#FFD014] cursor-pointer';

  lenRange.addEventListener('input', () => {
    lenNumber.value = lenRange.value;
  });
  lenNumber.addEventListener('input', () => {
    const v = Math.max(4, Math.min(128, Number(lenNumber.value) || 16));
    lenRange.value = String(v);
  });

  lenHead.append(lenLabel, lenNumber);
  lenRow.append(lenHead, lenRange);

  const cbGrid = document.createElement('div');
  cbGrid.className = 'grid grid-cols-2 sm:grid-cols-4 gap-2.5';
  const cbUpper = createCheckboxRow('pw-upper', 'Huruf Besar', true);
  const cbLower = createCheckboxRow('pw-lower', 'Huruf Kecil', true);
  const cbNumbers = createCheckboxRow('pw-numbers', 'Angka', true);
  const cbSymbols = createCheckboxRow('pw-symbols', 'Simbol', true);
  cbGrid.append(cbUpper.label, cbLower.label, cbNumbers.label, cbSymbols.label);

  const optsRow = document.createElement('div');
  optsRow.className = 'grid grid-cols-1 sm:grid-cols-[1fr_140px] gap-3 items-end';

  const cbSimilar = createCheckboxRow(
    'pw-similar',
    'Hindari karakter mirip (I, l, 1, O, 0)',
    false
  );

  const countGroup = document.createElement('div');
  countGroup.className = 'flex flex-col gap-1';
  const countLabel = document.createElement('label');
  countLabel.htmlFor = 'pw-count';
  countLabel.className = 'text-xs font-bold text-[var(--text-secondary)]';
  countLabel.textContent = 'Jumlah (1–10)';
  const countInput = document.createElement('input');
  countInput.id = 'pw-count';
  countInput.type = 'number';
  countInput.min = '1';
  countInput.max = '10';
  countInput.value = '1';
  countInput.className =
    'w-full px-3 min-h-[44px] rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-canvas)] font-mono text-sm font-bold tabular-nums';
  countGroup.append(countLabel, countInput);

  optsRow.append(cbSimilar.label, countGroup);

  const pwSubmitBtn = document.createElement('button');
  pwSubmitBtn.type = 'submit';
  pwSubmitBtn.className = 'trove-btn trove-btn-primary w-full sm:w-auto sm:self-start min-h-[48px] px-6';
  pwSubmitBtn.appendChild(createIcon('key', 18));
  const pwSubmitTxt = document.createElement('span');
  pwSubmitTxt.textContent = 'Generate Password';
  pwSubmitBtn.appendChild(pwSubmitTxt);

  pwPanel.append(lenRow, cbGrid, optsRow, pwSubmitBtn);

  pwPanel.addEventListener('submit', async (e) => {
    e.preventDefault();
    const uppercase = cbUpper.input.checked;
    const lowercase = cbLower.input.checked;
    const numbers = cbNumbers.input.checked;
    const symbols = cbSymbols.input.checked;

    if (!uppercase && !lowercase && !numbers && !symbols) {
      resultArea.innerHTML = '';
      resultArea.appendChild(
        createInfoErrorBox(
          'Pilih minimal satu jenis karakter (Huruf Besar, Huruf Kecil, Angka, atau Simbol).',
          '',
          null,
          showToast
        )
      );
      return;
    }

    const length = Math.max(4, Math.min(128, Number(lenNumber.value) || 16));
    const count = Math.max(1, Math.min(10, Number(countInput.value) || 1));
    lenNumber.value = String(length);
    lenRange.value = String(length);
    countInput.value = String(count);

    pwSubmitBtn.disabled = true;
    pwSubmitTxt.textContent = 'Membuat...';
    resultArea.innerHTML = '';
    resultArea.appendChild(createInfoLoading('Membuat password acak...'));

    try {
      const qs = new URLSearchParams({
        length: String(length),
        count: String(count),
        uppercase: String(uppercase),
        lowercase: String(lowercase),
        numbers: String(numbers),
        symbols: String(symbols),
        excludeSimilar: String(cbSimilar.input.checked),
      });
      const rawJson = await fetchJson(`${PASSWORD_API_BASE}/password?${qs.toString()}`);
      const d = rawJson?.data && typeof rawJson.data === 'object' ? rawJson.data : rawJson;
      const passwords = Array.isArray(d?.passwords)
        ? d.passwords.filter((p) => typeof p === 'string')
        : typeof d?.password === 'string'
          ? [d.password]
          : [];

      if (passwords.length === 0) {
        resultArea.innerHTML = '';
        resultArea.appendChild(
          createInfoErrorBox(
            'API tidak mengembalikan password yang valid.',
            '',
            rawJson,
            showToast
          )
        );
        return;
      }

      renderCopyListCard(
        `Password Dihasilkan (${passwords.length} × ${length} karakter)`,
        passwords,
        rawJson
      );
    } catch (err) {
      resultArea.innerHTML = '';
      resultArea.appendChild(
        createInfoErrorBox(
          err instanceof ApiError ? err.message : 'Gagal membuat password.',
          '',
          err instanceof ApiError ? err.raw : null,
          showToast
        )
      );
    } finally {
      pwSubmitBtn.disabled = false;
      pwSubmitTxt.textContent = 'Generate Password';
    }
  });

  // =========================================================================
  // TAB 2: PIN
  // =========================================================================
  const pinPanel = document.createElement('form');
  pinPanel.className = 'hidden flex flex-col gap-4';
  pinPanel.noValidate = true;

  const pinHead = document.createElement('div');
  pinHead.className = 'flex items-center justify-between';
  const pinLabel = document.createElement('label');
  pinLabel.htmlFor = 'pin-length-range';
  pinLabel.className = 'text-sm font-bold text-[var(--text-primary)]';
  pinLabel.textContent = 'Panjang PIN (4–12 digit)';
  const pinBadge = document.createElement('span');
  pinBadge.className = 'font-mono text-sm font-extrabold tabular-nums';
  pinBadge.textContent = '6 digit';
  pinHead.append(pinLabel, pinBadge);

  const pinRange = document.createElement('input');
  pinRange.id = 'pin-length-range';
  pinRange.type = 'range';
  pinRange.min = '4';
  pinRange.max = '12';
  pinRange.value = '6';
  pinRange.className = 'w-full accent-[#111111] dark:accent-[#FFD014] cursor-pointer';
  pinRange.addEventListener('input', () => {
    pinBadge.textContent = `${pinRange.value} digit`;
  });

  const pinSubmitBtn = document.createElement('button');
  pinSubmitBtn.type = 'submit';
  pinSubmitBtn.className = 'trove-btn trove-btn-primary w-full sm:w-auto sm:self-start min-h-[48px] px-6';
  pinSubmitBtn.appendChild(createIcon('qrCode', 18));
  const pinSubmitTxt = document.createElement('span');
  pinSubmitTxt.textContent = 'Generate PIN';
  pinSubmitBtn.appendChild(pinSubmitTxt);

  pinPanel.append(pinHead, pinRange, pinSubmitBtn);

  pinPanel.addEventListener('submit', async (e) => {
    e.preventDefault();
    const length = Math.max(4, Math.min(12, Number(pinRange.value) || 6));
    pinSubmitBtn.disabled = true;
    pinSubmitTxt.textContent = 'Membuat...';
    resultArea.innerHTML = '';
    resultArea.appendChild(createInfoLoading('Membuat PIN acak...'));

    try {
      const rawJson = await fetchJson(`${PASSWORD_API_BASE}/pin?length=${length}`);
      const d = rawJson?.data && typeof rawJson.data === 'object' ? rawJson.data : rawJson;
      const pinVal =
        (typeof d?.pin === 'string' || typeof d?.pin === 'number' ? String(d.pin) : '') ||
        (Array.isArray(d?.pins) && d.pins[0] !== undefined ? String(d.pins[0]) : '') ||
        (Array.isArray(d?.passwords) && d.passwords[0] !== undefined
          ? String(d.passwords[0])
          : '') ||
        (typeof d?.value === 'string' ? d.value : '');

      if (!pinVal) {
        resultArea.innerHTML = '';
        resultArea.appendChild(
          createInfoErrorBox('PIN tidak ditemukan pada respons API.', '', rawJson, showToast)
        );
        return;
      }

      renderCopyListCard(`PIN Acak (${length} digit)`, [pinVal], rawJson);
    } catch (err) {
      resultArea.innerHTML = '';
      resultArea.appendChild(
        createInfoErrorBox(
          err instanceof ApiError ? err.message : 'Gagal membuat PIN.',
          '',
          err instanceof ApiError ? err.raw : null,
          showToast
        )
      );
    } finally {
      pinSubmitBtn.disabled = false;
      pinSubmitTxt.textContent = 'Generate PIN';
    }
  });

  // =========================================================================
  // TAB 3: PASSPHRASE
  // =========================================================================
  const phrasePanel = document.createElement('form');
  phrasePanel.className = 'hidden flex flex-col gap-4';
  phrasePanel.noValidate = true;

  const wordsHead = document.createElement('div');
  wordsHead.className = 'flex items-center justify-between';
  const wordsLabel = document.createElement('label');
  wordsLabel.htmlFor = 'phrase-words-range';
  wordsLabel.className = 'text-sm font-bold text-[var(--text-primary)]';
  wordsLabel.textContent = 'Jumlah Kata (2–10)';
  const wordsBadge = document.createElement('span');
  wordsBadge.className = 'font-mono text-sm font-extrabold tabular-nums';
  wordsBadge.textContent = '4 kata';
  wordsHead.append(wordsLabel, wordsBadge);

  const wordsRange = document.createElement('input');
  wordsRange.id = 'phrase-words-range';
  wordsRange.type = 'range';
  wordsRange.min = '2';
  wordsRange.max = '10';
  wordsRange.value = '4';
  wordsRange.className = 'w-full accent-[#111111] dark:accent-[#FFD014] cursor-pointer';
  wordsRange.addEventListener('input', () => {
    wordsBadge.textContent = `${wordsRange.value} kata`;
  });

  const sepGroup = document.createElement('div');
  sepGroup.className = 'flex flex-col gap-1.5';
  const sepLabel = document.createElement('label');
  sepLabel.htmlFor = 'phrase-separator';
  sepLabel.className = 'text-sm font-bold text-[var(--text-primary)]';
  sepLabel.textContent = 'Separator';
  const sepInput = document.createElement('input');
  sepInput.id = 'phrase-separator';
  sepInput.type = 'text';
  sepInput.value = '-';
  sepInput.maxLength = 5;
  sepInput.placeholder = '-';
  sepInput.className =
    'w-full sm:w-48 px-3.5 min-h-[46px] rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-canvas)] font-mono text-sm font-bold shadow-[3px_3px_0_0_var(--shadow-ink)] focus:outline-none focus:ring-2 focus:ring-[var(--pop-yellow)]';
  sepGroup.append(sepLabel, sepInput);

  const phraseSubmitBtn = document.createElement('button');
  phraseSubmitBtn.type = 'submit';
  phraseSubmitBtn.className = 'trove-btn trove-btn-primary w-full sm:w-auto sm:self-start min-h-[48px] px-6';
  phraseSubmitBtn.appendChild(createIcon('type', 18));
  const phraseSubmitTxt = document.createElement('span');
  phraseSubmitTxt.textContent = 'Generate Passphrase';
  phraseSubmitBtn.appendChild(phraseSubmitTxt);

  phrasePanel.append(wordsHead, wordsRange, sepGroup, phraseSubmitBtn);

  phrasePanel.addEventListener('submit', async (e) => {
    e.preventDefault();
    const words = Math.max(2, Math.min(10, Number(wordsRange.value) || 4));
    const separator = sepInput.value !== '' ? sepInput.value : '-';

    phraseSubmitBtn.disabled = true;
    phraseSubmitTxt.textContent = 'Membuat...';
    resultArea.innerHTML = '';
    resultArea.appendChild(createInfoLoading('Membuat passphrase...'));

    try {
      const qs = new URLSearchParams({
        words: String(words),
        separator,
      });
      const rawJson = await fetchJson(`${PASSWORD_API_BASE}/passphrase?${qs.toString()}`);
      const d = rawJson?.data && typeof rawJson.data === 'object' ? rawJson.data : rawJson;
      const phraseVal =
        (typeof d?.passphrase === 'string' && d.passphrase) ||
        (Array.isArray(d?.passphrases) && typeof d.passphrases[0] === 'string'
          ? d.passphrases[0]
          : '') ||
        (typeof d?.phrase === 'string' && d.phrase) ||
        (typeof d?.password === 'string' && d.password) ||
        (typeof d?.value === 'string' && d.value) ||
        '';

      if (!phraseVal) {
        resultArea.innerHTML = '';
        resultArea.appendChild(
          createInfoErrorBox(
            'Passphrase tidak ditemukan pada respons API.',
            '',
            rawJson,
            showToast
          )
        );
        return;
      }

      renderCopyListCard(`Passphrase (${words} kata)`, [phraseVal], rawJson);
    } catch (err) {
      resultArea.innerHTML = '';
      resultArea.appendChild(
        createInfoErrorBox(
          err instanceof ApiError ? err.message : 'Gagal membuat passphrase.',
          '',
          err instanceof ApiError ? err.raw : null,
          showToast
        )
      );
    } finally {
      phraseSubmitBtn.disabled = false;
      phraseSubmitTxt.textContent = 'Generate Passphrase';
    }
  });

  // =========================================================================
  // TAB 4: CEK KEKUATAN
  // =========================================================================
  const strengthPanel = document.createElement('form');
  strengthPanel.className = 'hidden flex flex-col gap-4';
  strengthPanel.noValidate = true;

  const strLabel = document.createElement('label');
  strLabel.htmlFor = 'strength-password-input';
  strLabel.className = 'text-sm font-bold text-[var(--text-primary)]';
  strLabel.textContent = 'Masukkan Password';

  const strRow = document.createElement('div');
  strRow.className = 'flex flex-col sm:flex-row items-stretch gap-2.5';

  const strInputWrap = document.createElement('div');
  strInputWrap.className =
    'flex-1 flex items-center gap-2 px-3.5 min-h-[48px] rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-canvas)] shadow-[3px_3px_0_0_var(--shadow-ink)] focus-within:ring-2 focus-within:ring-[var(--pop-yellow)]';

  const strInput = document.createElement('input');
  strInput.id = 'strength-password-input';
  strInput.type = 'text';
  strInput.placeholder = 'Ketik atau tempel password yang ingin dicek...';
  strInput.autocomplete = 'off';
  strInput.spellcheck = false;
  strInput.className =
    'flex-1 min-w-0 bg-transparent font-mono text-sm sm:text-base font-medium text-[var(--text-primary)] placeholder:text-[var(--text-muted)] placeholder:font-sans focus:outline-none';
  strInputWrap.appendChild(strInput);

  const strSubmitBtn = document.createElement('button');
  strSubmitBtn.type = 'submit';
  strSubmitBtn.className = 'trove-btn trove-btn-primary min-h-[48px] px-6 justify-center';
  strSubmitBtn.appendChild(createIcon('shieldCheck', 18));
  const strSubmitTxt = document.createElement('span');
  strSubmitTxt.textContent = 'Cek';
  strSubmitBtn.appendChild(strSubmitTxt);

  strRow.append(strInputWrap, strSubmitBtn);
  strengthPanel.append(strLabel, strRow);

  strengthPanel.addEventListener('submit', async (e) => {
    e.preventDefault();
    const pwd = strInput.value;
    if (!pwd) {
      resultArea.innerHTML = '';
      resultArea.appendChild(
        createInfoErrorBox('Silakan masukkan password terlebih dahulu.', '', null, showToast)
      );
      strInput.focus();
      return;
    }

    strSubmitBtn.disabled = true;
    strSubmitTxt.textContent = 'Mengecek...';
    resultArea.innerHTML = '';
    resultArea.appendChild(createInfoLoading('Menganalisis kekuatan password...'));

    try {
      const rawJson = await fetchJson(
        `${PASSWORD_API_BASE}/strength?password=${encodeURIComponent(pwd)}`
      );
      const parsed = normalizeStrengthResult(rawJson, pwd);

      resultArea.innerHTML = '';
      const card = document.createElement('div');
      card.className = 'trove-surface rounded-2xl p-5 sm:p-6 trove-fade-in flex flex-col gap-4';

      const topInfo = document.createElement('div');
      topInfo.className = 'flex flex-wrap items-center justify-between gap-2';

      const scoreHeading = document.createElement('div');
      scoreHeading.className = 'flex items-center gap-2.5';
      const badgeColor =
        parsed.tier === 'green'
          ? 'bg-[#22c55e] text-[#111111]'
          : parsed.tier === 'yellow'
            ? 'bg-[#ffd014] text-[#111111]'
            : 'bg-[#ff4d79] text-white';

      const scoreBadge = document.createElement('span');
      scoreBadge.className = `px-3 py-1 rounded-lg border-2 border-[var(--border-ink)] text-xs sm:text-sm font-extrabold ${badgeColor}`;
      scoreBadge.textContent = parsed.labelId;

      const pctTxt = document.createElement('span');
      pctTxt.className = 'font-mono text-sm font-extrabold tabular-nums';
      pctTxt.textContent = `${parsed.percent}%`;

      scoreHeading.append(scoreBadge, pctTxt);

      const lenInfo = document.createElement('span');
      lenInfo.className = 'text-xs sm:text-sm font-bold text-[var(--text-secondary)] tabular-nums';
      lenInfo.textContent = `Panjang: ${parsed.length} karakter`;

      topInfo.append(scoreHeading, lenInfo);

      const barTrack = document.createElement('div');
      barTrack.className =
        'w-full h-4 rounded-full border-2 border-[var(--border-ink)] bg-[var(--bg-surface-muted)] overflow-hidden';
      const barFill = document.createElement('div');
      const fillColor =
        parsed.tier === 'green'
          ? 'bg-[#22c55e]'
          : parsed.tier === 'yellow'
            ? 'bg-[#ffd014]'
            : 'bg-[#ff4d79]';
      barFill.className = `h-full ${fillColor} transition-all duration-300`;
      barFill.style.width = `${parsed.percent}%`;
      barTrack.appendChild(barFill);

      card.append(topInfo, barTrack);

      if (parsed.suggestions.length > 0) {
        const sugBox = document.createElement('div');
        sugBox.className =
          'p-3.5 rounded-xl border-2 border-[var(--border-ink)]/30 bg-[var(--bg-surface-muted)] text-xs sm:text-sm flex flex-col gap-1';
        const sugTitle = document.createElement('p');
        sugTitle.className = 'font-extrabold text-[var(--text-primary)]';
        sugTitle.textContent = 'Saran Perbaikan:';
        const ul = document.createElement('ul');
        ul.className = 'list-disc list-inside text-[var(--text-secondary)] space-y-0.5';
        parsed.suggestions.forEach((s) => {
          const li = document.createElement('li');
          li.textContent = s;
          ul.appendChild(li);
        });
        sugBox.append(sugTitle, ul);
        card.appendChild(sugBox);
      }

      card.appendChild(createInfoDebugAccordion(rawJson, false, showToast));
      resultArea.appendChild(card);
    } catch (err) {
      resultArea.innerHTML = '';
      resultArea.appendChild(
        createInfoErrorBox(
          err instanceof ApiError ? err.message : 'Gagal mengecek kekuatan password.',
          '',
          err instanceof ApiError ? err.raw : null,
          showToast
        )
      );
    } finally {
      strSubmitBtn.disabled = false;
      strSubmitTxt.textContent = 'Cek';
    }
  });

  tabPanels.password = pwPanel;
  tabPanels.pin = pinPanel;
  tabPanels.passphrase = phrasePanel;
  tabPanels.strength = strengthPanel;

  panelHost.append(pwPanel, pinPanel, phrasePanel, strengthPanel);
  headerCard.append(
    tabBar,
    panelHost,
    createSourceBar('Sumber: Password Generator API (password-generator-api-ten.vercel.app)')
  );

  setActiveTab(activeTab);
  wrap.appendChild(resultArea);
  return wrap;
}
