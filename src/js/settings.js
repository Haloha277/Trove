import { createIcon } from './icons.js';
import {
  SETTING_DEFAULTS,
  getSetting,
  setSetting,
  resetAllSettings,
  isValidHttpUrl,
} from './api.js';

/**
 * Halaman Pengaturan Trove (#/pengaturan)
 * Menyimpan API Key & Base URL layanan lokal di localStorage browser.
 */
export function renderSettingsPage({ navigate, showToast }) {
  const section = document.createElement('section');
  section.className = 'max-w-3xl mx-auto w-full flex flex-col gap-6 trove-fade-in';

  // Top bar: Back + Breadcrumb
  const topRow = document.createElement('div');
  topRow.className = 'flex items-center justify-between gap-3 flex-wrap';

  const backBtn = document.createElement('button');
  backBtn.type = 'button';
  backBtn.className = 'trove-btn trove-btn-secondary text-sm';
  backBtn.appendChild(createIcon('arrowLeft', 18));
  const bTxt = document.createElement('span');
  bTxt.textContent = 'Kembali ke Beranda';
  backBtn.appendChild(bTxt);
  backBtn.addEventListener('click', () => navigate('#/'));

  const breadcrumb = document.createElement('nav');
  breadcrumb.setAttribute('aria-label', 'Breadcrumb');
  breadcrumb.className = 'flex items-center gap-2 text-xs sm:text-sm font-medium text-[var(--text-secondary)]';
  const bcHome = document.createElement('a');
  bcHome.href = '#/';
  bcHome.className = 'hover:underline';
  bcHome.textContent = 'Beranda';
  bcHome.addEventListener('click', (e) => {
    e.preventDefault();
    navigate('#/');
  });
  const sep = document.createElement('span');
  sep.textContent = '/';
  const bcCurr = document.createElement('span');
  bcCurr.className = 'font-bold text-[var(--text-primary)]';
  bcCurr.textContent = 'Pengaturan';
  breadcrumb.append(bcHome, sep, bcCurr);

  topRow.append(backBtn, breadcrumb);

  // Main Folder Card
  const cardWrap = document.createElement('div');
  cardWrap.className = 'trove-folder-wrap';

  const tab = document.createElement('div');
  tab.className = 'trove-folder-tab accent-yellow';

  const card = document.createElement('div');
  card.className = 'trove-folder-card p-5 sm:p-7';

  const header = document.createElement('div');
  header.className = 'flex items-start gap-4 mb-6';

  const iconSq = document.createElement('div');
  iconSq.className = 'trove-icon-square accent-yellow';
  iconSq.appendChild(createIcon('settings', 24));

  const titleGroup = document.createElement('div');
  const h1 = document.createElement('h1');
  h1.className = 'text-2xl sm:text-3xl font-extrabold tracking-tight';
  h1.textContent = 'Pengaturan';
  const desc = document.createElement('p');
  desc.className = 'text-sm sm:text-base text-[var(--text-secondary)] mt-1 leading-relaxed';
  desc.textContent =
    'Kelola API Key dan alamat server lokal (Zapi, StdAPI, & PhoneInfoga). Semua nilai disimpan lokal di browser (localStorage) perangkatmu.';
  titleGroup.append(h1, desc);
  header.append(iconSq, titleGroup);

  const form = document.createElement('form');
  form.className = 'flex flex-col gap-5';
  form.noValidate = true;

  const fieldsMeta = [
    {
      key: 'zapi_api_key',
      label: 'Zapi API Key (Link Bypass V2)',
      type: 'password',
      placeholder: 'Masukkan Zapi API Key (x-api-key)...',
      help: 'Wajib untuk tool Link Bypass V2 (api.zapi.ink). Disimpan aman di localStorage perangkatmu.',
    },
    {
      key: 'stdapi_base_url',
      label: 'Base URL StdAPI (Layanan Lokal)',
      type: 'url',
      placeholder: SETTING_DEFAULTS.stdapi_base_url,
      help: 'Default: http://localhost:8000',
    },
    {
      key: 'stdapi_extract_path',
      label: 'Path Endpoint Ekstraksi StdAPI',
      type: 'text',
      placeholder: SETTING_DEFAULTS.stdapi_extract_path,
      help: 'Default: /extract (digabungkan menjadi <Base URL><Path>?url=...)',
    },
    {
      key: 'phoneinfoga_base_url',
      label: 'Base URL PhoneInfoga (Layanan Lokal OSINT)',
      type: 'url',
      placeholder: SETTING_DEFAULTS.phoneinfoga_base_url,
      help: 'Default: http://localhost:5000',
    },
    {
      key: 'phoneinfoga_scan_path',
      label: 'Path Endpoint Scan PhoneInfoga',
      type: 'text',
      placeholder: SETTING_DEFAULTS.phoneinfoga_scan_path,
      help: 'Default: /api/v2/scanners/local/run (POST {"number": "..."})',
    },
  ];

  /** @type {Record<string, HTMLInputElement>} */
  const inputs = {};

  fieldsMeta.forEach((f) => {
    const group = document.createElement('div');
    group.className = 'flex flex-col gap-1.5';

    const label = document.createElement('label');
    label.htmlFor = `setting-${f.key}`;
    label.className = 'text-sm font-bold text-[var(--text-primary)]';
    label.textContent = f.label;

    const box = document.createElement('div');
    box.className =
      'flex items-center gap-2 px-3.5 min-h-[48px] rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-canvas)] shadow-[3px_3px_0_0_var(--shadow-ink)] focus-within:ring-2 focus-within:ring-[var(--pop-yellow)]';

    const input = document.createElement('input');
    input.id = `setting-${f.key}`;
    input.type = f.type;
    input.placeholder = f.placeholder;
    input.value = getSetting(f.key, SETTING_DEFAULTS[f.key]);
    input.autocomplete = 'off';
    input.spellcheck = false;
    input.className =
      'flex-1 min-w-0 bg-transparent font-mono text-xs sm:text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none';
    box.appendChild(input);

    if (f.type === 'password') {
      const toggleVis = document.createElement('button');
      toggleVis.type = 'button';
      toggleVis.className =
        'px-2.5 py-1 rounded-lg text-xs font-bold border border-[var(--border-ink)]/30 bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-muted)] cursor-pointer shrink-0';
      toggleVis.textContent = 'Lihat';
      toggleVis.addEventListener('click', () => {
        const show = input.type === 'password';
        input.type = show ? 'text' : 'password';
        toggleVis.textContent = show ? 'Sembunyi' : 'Lihat';
      });
      box.appendChild(toggleVis);
    }

    const help = document.createElement('p');
    help.className = 'text-xs text-[var(--text-muted)]';
    help.textContent = f.help;

    inputs[f.key] = input;
    group.append(label, box, help);
    form.appendChild(group);
  });

  const errorBanner = document.createElement('p');
  errorBanner.className =
    'hidden text-xs sm:text-sm font-bold px-4 py-3 rounded-xl border-2 border-[var(--state-error-border)] bg-[var(--state-error-bg)] text-[var(--state-error-text)]';
  errorBanner.setAttribute('role', 'alert');

  const actions = document.createElement('div');
  actions.className = 'flex flex-wrap items-center gap-3 pt-2';

  const saveBtn = document.createElement('button');
  saveBtn.type = 'submit';
  saveBtn.className = 'trove-btn trove-btn-primary';
  saveBtn.appendChild(createIcon('check', 18));
  const saveTxt = document.createElement('span');
  saveTxt.textContent = 'Simpan Pengaturan';
  saveBtn.appendChild(saveTxt);

  const resetBtn = document.createElement('button');
  resetBtn.type = 'button';
  resetBtn.className = 'trove-btn trove-btn-secondary';
  resetBtn.appendChild(createIcon('refresh', 18));
  const resetTxt = document.createElement('span');
  resetTxt.textContent = 'Reset ke default';
  resetBtn.appendChild(resetTxt);

  actions.append(saveBtn, resetBtn);
  form.append(errorBanner, actions);

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    errorBanner.classList.add('hidden');

    const stdBase = inputs.stdapi_base_url.value.trim() || SETTING_DEFAULTS.stdapi_base_url;
    const phoneBase =
      inputs.phoneinfoga_base_url.value.trim() || SETTING_DEFAULTS.phoneinfoga_base_url;

    if (!isValidHttpUrl(stdBase) || !isValidHttpUrl(phoneBase)) {
      errorBanner.textContent =
        'Base URL StdAPI dan PhoneInfoga harus berupa URL valid (diawali http:// atau https://).';
      errorBanner.classList.remove('hidden');
      return;
    }

    let stdPath = inputs.stdapi_extract_path.value.trim() || SETTING_DEFAULTS.stdapi_extract_path;
    if (!stdPath.startsWith('/')) stdPath = `/${stdPath}`;

    let phonePath =
      inputs.phoneinfoga_scan_path.value.trim() || SETTING_DEFAULTS.phoneinfoga_scan_path;
    if (!phonePath.startsWith('/')) phonePath = `/${phonePath}`;

    setSetting('zapi_api_key', inputs.zapi_api_key.value.trim());
    setSetting('stdapi_base_url', stdBase.replace(/\/+$/, ''));
    setSetting('stdapi_extract_path', stdPath);
    setSetting('phoneinfoga_base_url', phoneBase.replace(/\/+$/, ''));
    setSetting('phoneinfoga_scan_path', phonePath);

    inputs.zapi_api_key.value = getSetting('zapi_api_key');
    inputs.stdapi_base_url.value = getSetting('stdapi_base_url');
    inputs.stdapi_extract_path.value = getSetting('stdapi_extract_path');
    inputs.phoneinfoga_base_url.value = getSetting('phoneinfoga_base_url');
    inputs.phoneinfoga_scan_path.value = getSetting('phoneinfoga_scan_path');

    showToast('Pengaturan berhasil disimpan');
  });

  resetBtn.addEventListener('click', () => {
    resetAllSettings();
    fieldsMeta.forEach((f) => {
      inputs[f.key].value = SETTING_DEFAULTS[f.key];
    });
    errorBanner.classList.add('hidden');
    showToast('Pengaturan dikembalikan ke default');
  });

  card.append(header, form);
  cardWrap.append(tab, card);
  section.append(topRow, cardWrap);
  return section;
}
