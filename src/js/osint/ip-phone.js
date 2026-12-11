import { createIcon } from '../icons.js';
import { createDropdown } from '../dropdown.js';
import {
  ApiError,
  fetchJson,
  fetchJsonPost,
  getSetting,
} from '../api.js';
import {
  createInfoDebugAccordion,
  createInfoErrorBox,
  createInfoLoading,
  createSourceBar,
} from '../info/shared.js';

function isValidIpQuery(val) {
  const s = (val || '').trim();
  if (!s) return false;
  // IPv4 atau IPv6 sederhana
  const ipv4 =
    /^(25[0-5]|2[0-4]\d|1?\d?\d)(\.(25[0-5]|2[0-4]\d|1?\d?\d)){3}$/;
  const ipv6 = /^[0-9a-fA-F:]+$/;
  return ipv4.test(s) || (s.includes(':') && ipv6.test(s));
}

function isValidE164Phone(val) {
  const clean = (val || '').replace(/[\s\-()]/g, '').trim();
  return /^\+?[1-9]\d{6,15}$/.test(clean);
}

/**
 * Handler khusus untuk Tool IP & Phone OSINT.
 * Bagian 1: IP Lookup (http://ip-api.com/json/<IP>)
 * Bagian 2: Phone Lookup (PhoneInfoga lokal)
 */
export function renderIpPhoneOsintTool({ headerCard, navigate, showToast }) {
  const wrap = document.createElement('div');
  wrap.className = 'flex flex-col gap-5';

  let activeTab = 'ip'; // 'ip' | 'phone'

  // Peringatan wajib di UI
  const warningBox = document.createElement('div');
  warningBox.className =
    'mt-1 mb-4 px-4 py-3 rounded-xl border-2 border-[var(--border-ink)] bg-[var(--pop-butter)] text-[#111111] flex items-start gap-2.5 text-xs sm:text-sm font-bold';
  warningBox.appendChild(createIcon('alert', 18, 'shrink-0 mt-0.5'));
  const wTxt = document.createElement('span');
  wTxt.textContent =
    'PhoneInfoga hanya membaca informasi publik dari nomor (format, negara, operator). Tidak bisa melacak lokasi real-time atau identitas pemilik.';
  warningBox.appendChild(wTxt);
  headerCard.appendChild(warningBox);

  // Dropdown Pilih Jenis OSINT
  const modeWrap = document.createElement('div');
  modeWrap.className = 'flex flex-col gap-1.5 mb-5';

  const modeLabel = document.createElement('label');
  modeLabel.htmlFor = 'osint-mode-select';
  modeLabel.className = 'text-xs font-extrabold text-[var(--text-secondary)]';
  modeLabel.textContent = 'Jenis Pengecekan';

  const modeDropdown = createDropdown({
    id: 'osint-mode-select',
    ariaLabel: 'Jenis Pengecekan',
    className: 'w-full sm:w-72',
    value: activeTab,
    options: [
      { value: 'ip', label: 'IP Lookup (Langsung)', icon: 'globe' },
      { value: 'phone', label: 'Phone Lookup (PhoneInfoga Lokal)', icon: 'phone' },
    ],
    onChange: (val) => {
      if (activeTab === val) return;
      activeTab = val;
      resultArea.innerHTML = '';
      renderActivePanel();
    },
  });

  modeWrap.append(modeLabel, modeDropdown);

  const bodyHost = document.createElement('div');
  const resultArea = document.createElement('div');
  wrap.appendChild(resultArea);

  /* -------------------- BAGIAN 1: IP LOOKUP -------------------- */
  const renderIpPanel = () => {
    bodyHost.innerHTML = '';
    const form = document.createElement('form');
    form.className = 'flex flex-col gap-3';
    form.noValidate = true;

    const label = document.createElement('label');
    label.htmlFor = 'osint-ip-input';
    label.className = 'text-sm font-bold text-[var(--text-primary)]';
    label.textContent = 'Alamat IP Publik (IPv4 / IPv6)';

    const row = document.createElement('div');
    row.className = 'flex flex-col sm:flex-row gap-2.5';

    const inputBox = document.createElement('div');
    inputBox.className =
      'flex-1 flex items-center gap-2 px-3.5 min-h-[48px] rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-canvas)] shadow-[3px_3px_0_0_var(--shadow-ink)] focus-within:ring-2 focus-within:ring-[var(--pop-yellow)]';

    const input = document.createElement('input');
    input.id = 'osint-ip-input';
    input.type = 'text';
    input.placeholder = 'Contoh: 8.8.8.8 atau 1.1.1.1';
    input.autocomplete = 'off';
    input.spellcheck = false;
    input.className =
      'flex-1 min-w-0 bg-transparent font-mono text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none';
    inputBox.appendChild(input);

    const submitBtn = document.createElement('button');
    submitBtn.type = 'submit';
    submitBtn.className = 'trove-btn trove-btn-primary min-h-[48px] px-6';
    submitBtn.appendChild(createIcon('search', 18));
    const sTxt = document.createElement('span');
    sTxt.textContent = 'Cek IP';
    submitBtn.appendChild(sTxt);

    row.append(inputBox, submitBtn);

    const help = document.createElement('p');
    help.className = 'text-xs text-[var(--text-muted)]';
    help.textContent = 'Gratis tanpa API Key (rate limit 45 request/menit).';

    form.append(label, row, help, createSourceBar('Sumber: ip-api.com'));

    const runIpLookup = async (rawIp) => {
      const ip = rawIp.trim();
      if (!isValidIpQuery(ip)) {
        resultArea.innerHTML = '';
        resultArea.appendChild(
          createInfoErrorBox('Alamat IP tidak valid. Masukkan alamat IPv4 atau IPv6 yang benar (contoh: 8.8.8.8).')
        );
        return;
      }

      submitBtn.disabled = true;
      sTxt.textContent = 'Memeriksa...';
      resultArea.innerHTML = '';
      resultArea.appendChild(createInfoLoading(`Mengambil informasi IP ${ip}...`));

      try {
        const endpoint = `http://ip-api.com/json/${encodeURIComponent(ip)}`;
        const rawJson = await fetchJson(endpoint);

        if (rawJson?.status === 'fail') {
          resultArea.innerHTML = '';
          resultArea.appendChild(
            createInfoErrorBox(
              rawJson.message || 'Gagal mengambil informasi alamat IP.',
              '',
              rawJson,
              showToast
            )
          );
          return;
        }

        resultArea.innerHTML = '';
        const card = document.createElement('div');
        card.className = 'trove-surface rounded-2xl p-5 sm:p-6 trove-fade-in';

        const heading = document.createElement('h2');
        heading.className = 'text-lg sm:text-xl font-extrabold mb-4 font-mono';
        heading.textContent = rawJson?.query || ip;
        card.appendChild(heading);

        const grid = document.createElement('div');
        grid.className =
          'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 p-4 rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-surface-muted)]';

        const addItem = (k, v) => {
          const cell = document.createElement('div');
          const kl = document.createElement('p');
          kl.className = 'text-xs font-bold text-[var(--text-muted)]';
          kl.textContent = k;
          const vl = document.createElement('p');
          vl.className = 'text-sm font-extrabold text-[var(--text-primary)] mt-0.5 break-words';
          vl.textContent = v || '-';
          cell.append(kl, vl);
          grid.appendChild(cell);
        };

        addItem('Negara (Country)', rawJson?.country);
        addItem('Wilayah (Region)', rawJson?.regionName);
        addItem('Kota (City)', rawJson?.city);
        addItem('ISP', rawJson?.isp);
        addItem('Organisasi (Org)', rawJson?.org);
        addItem('Zona Waktu (Timezone)', rawJson?.timezone);

        card.append(
          grid,
          createSourceBar('Sumber: ip-api.com (gratis tanpa API key, batas 45 req/menit)'),
          createInfoDebugAccordion(rawJson, false, showToast)
        );
        resultArea.appendChild(card);
      } catch (err) {
        resultArea.innerHTML = '';
        const hint =
          window.location.protocol === 'https:'
            ? 'Endpoint gratis ip-api.com menggunakan HTTP sehingga browser pada halaman HTTPS dapat memblokirnya (Mixed Content).'
            : '';
        resultArea.appendChild(
          createInfoErrorBox(
            err instanceof ApiError ? err.message : 'Gagal menghubungi layanan ip-api.com.',
            hint,
            err instanceof ApiError ? err.raw : null,
            showToast
          )
        );
      } finally {
        submitBtn.disabled = false;
        sTxt.textContent = 'Cek IP';
      }
    };

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      runIpLookup(input.value);
    });

    bodyHost.appendChild(form);
  };

  /* -------------------- BAGIAN 2: PHONE LOOKUP (PHONEINFOGA) -------------------- */
  const renderPhonePanel = () => {
    bodyHost.innerHTML = '';

    // Collapsible Petunjuk Deployment
    const guide = document.createElement('details');
    guide.className =
      'mb-5 rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-surface-muted)] overflow-hidden';

    const gSum = document.createElement('summary');
    gSum.className =
      'flex items-center justify-between gap-2 px-4 py-3 cursor-pointer font-bold text-xs sm:text-sm select-none list-none hover:bg-[var(--bg-surface)] transition-colors';
    const gLeft = document.createElement('span');
    gLeft.className = 'inline-flex items-center gap-2';
    gLeft.appendChild(createIcon('terminal', 16));
    const gTxt = document.createElement('span');
    gTxt.textContent = 'Cara Menjalankan Layanan PhoneInfoga (Lokal)';
    gLeft.appendChild(gTxt);
    gSum.append(gLeft, createIcon('chevronDown', 16));

    const gBody = document.createElement('div');
    gBody.className =
      'border-t-2 border-[var(--border-ink)] p-4 bg-[var(--bg-surface)] text-xs sm:text-sm flex flex-col gap-2.5';

    const ol = document.createElement('ol');
    ol.className = 'list-decimal list-inside space-y-1.5 font-medium text-[var(--text-secondary)]';

    const li1 = document.createElement('li');
    li1.textContent = 'Jalankan via Docker: ';
    const code1 = document.createElement('code');
    code1.className =
      'font-mono font-bold px-1.5 py-0.5 rounded bg-[var(--bg-surface-muted)] text-[var(--text-primary)]';
    code1.textContent = 'docker run -p 5000:5000 sundowndev/phoneinfoga serve';
    li1.appendChild(code1);

    const li2 = document.createElement('li');
    li2.textContent = 'Atau jalankan dari binary/source sesuai dokumentasi resmi PhoneInfoga.';

    const li3 = document.createElement('li');
    li3.textContent = `Pastikan server aktif di ${getSetting('phoneinfoga_base_url')} (dapat diubah di Pengaturan).`;

    ol.append(li1, li2, li3);

    const cfgBtn = document.createElement('button');
    cfgBtn.type = 'button';
    cfgBtn.className = 'self-start text-xs font-bold underline cursor-pointer';
    cfgBtn.textContent = 'Ubah Base URL & Path PhoneInfoga di Pengaturan';
    cfgBtn.addEventListener('click', () => navigate('#/pengaturan'));

    gBody.append(ol, cfgBtn);
    guide.append(gSum, gBody);

    const form = document.createElement('form');
    form.className = 'flex flex-col gap-3';
    form.noValidate = true;

    const label = document.createElement('label');
    label.htmlFor = 'osint-phone-input';
    label.className = 'text-sm font-bold text-[var(--text-primary)]';
    label.textContent = 'Nomor Telepon (Format E.164)';

    const row = document.createElement('div');
    row.className = 'flex flex-col sm:flex-row gap-2.5';

    const inputBox = document.createElement('div');
    inputBox.className =
      'flex-1 flex items-center gap-2 px-3.5 min-h-[48px] rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-canvas)] shadow-[3px_3px_0_0_var(--shadow-ink)] focus-within:ring-2 focus-within:ring-[var(--pop-yellow)]';

    const input = document.createElement('input');
    input.id = 'osint-phone-input';
    input.type = 'tel';
    input.placeholder = '+6281234567890';
    input.autocomplete = 'off';
    input.spellcheck = false;
    input.className =
      'flex-1 min-w-0 bg-transparent font-mono text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none';
    inputBox.appendChild(input);

    const submitBtn = document.createElement('button');
    submitBtn.type = 'submit';
    submitBtn.className = 'trove-btn trove-btn-primary min-h-[48px] px-6';
    submitBtn.appendChild(createIcon('phone', 18));
    const sTxt = document.createElement('span');
    sTxt.textContent = 'Cek Nomor';
    submitBtn.appendChild(sTxt);

    row.append(inputBox, submitBtn);

    const baseUrl = getSetting('phoneinfoga_base_url').replace(/\/+$/, '');
    let scanPath = getSetting('phoneinfoga_scan_path').trim() || '/api/v2/scanners/local/run';
    if (!scanPath.startsWith('/')) scanPath = `/${scanPath}`;

    form.append(
      label,
      row,
      createSourceBar(`Sumber: PhoneInfoga Lokal (${baseUrl}${scanPath})`)
    );

    const runPhoneLookup = async (rawPhone) => {
      const clean = rawPhone.replace(/[\s\-()]/g, '').trim();
      if (!isValidE164Phone(clean)) {
        resultArea.innerHTML = '';
        resultArea.appendChild(
          createInfoErrorBox(
            'Format nomor tidak valid. Gunakan format E.164 internasional, contoh: +6281234567890.'
          )
        );
        return;
      }

      const formattedNumber = clean.startsWith('+') ? clean : `+${clean}`;
      submitBtn.disabled = true;
      sTxt.textContent = 'Memeriksa...';
      resultArea.innerHTML = '';
      resultArea.appendChild(createInfoLoading('Menghubungi layanan PhoneInfoga lokal...'));

      try {
        const endpoint = `${baseUrl}${scanPath}`;
        const rawJson = await fetchJsonPost(endpoint, { number: formattedNumber });

        const root = rawJson && typeof rawJson === 'object' ? rawJson : {};
        const info =
          (root.result && typeof root.result === 'object' && root.result) ||
          (root.data && typeof root.data === 'object' && root.data) ||
          root;

        resultArea.innerHTML = '';
        const card = document.createElement('div');
        card.className = 'trove-surface rounded-2xl p-5 sm:p-6 trove-fade-in';

        const heading = document.createElement('h2');
        heading.className = 'text-lg sm:text-xl font-extrabold mb-4 font-mono';
        heading.textContent = info.international || info.E164 || formattedNumber;
        card.appendChild(heading);

        const grid = document.createElement('div');
        grid.className =
          'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 p-4 rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-surface-muted)]';

        const addField = (lbl, val) => {
          const cell = document.createElement('div');
          const kl = document.createElement('p');
          kl.className = 'text-xs font-bold text-[var(--text-muted)]';
          kl.textContent = lbl;
          const vl = document.createElement('p');
          vl.className = 'text-sm font-extrabold text-[var(--text-primary)] mt-0.5 break-words';
          vl.textContent = val !== undefined && val !== null && val !== '' ? String(val) : '-';
          cell.append(kl, vl);
          grid.appendChild(cell);
        };

        addField('Format Internasional', info.international || info.E164 || formattedNumber);
        addField('Format Lokal', info.local || info.national);
        addField('Negara', info.country || info.countryCode);
        addField('Operator / Carrier', info.carrier);
        addField('Tipe Nomor', info.lineType || info.type);
        addField(
          'Status Valid',
          typeof info.valid === 'boolean' ? (info.valid ? 'Valid' : 'Tidak Valid') : info.valid
        );

        card.append(
          grid,
          createSourceBar('Sumber: PhoneInfoga (Layanan Lokal)'),
          createInfoDebugAccordion(rawJson, false, showToast)
        );
        resultArea.appendChild(card);
      } catch (err) {
        resultArea.innerHTML = '';
        if (err instanceof ApiError && err.code === 'NETWORK_OR_CORS') {
          resultArea.appendChild(
            createInfoErrorBox(
              'Layanan PhoneInfoga belum berjalan. Ikuti petunjuk di atas.',
              `Target aktif: ${baseUrl}${scanPath}`,
              null,
              showToast
            )
          );
        } else {
          resultArea.appendChild(
            createInfoErrorBox(
              err instanceof ApiError ? err.message : 'Gagal menghubungi layanan PhoneInfoga.',
              '',
              err instanceof ApiError ? err.raw : null,
              showToast
            )
          );
        }
      } finally {
        submitBtn.disabled = false;
        sTxt.textContent = 'Cek Nomor';
      }
    };

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      runPhoneLookup(input.value);
    });

    bodyHost.append(guide, form);
  };

  const renderActivePanel = () => {
    if (activeTab === 'ip') {
      renderIpPanel();
    } else {
      renderPhonePanel();
    }
  };

  renderActivePanel();
  headerCard.append(modeWrap, bodyHost);

  return wrap;
}
