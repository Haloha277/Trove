import { createIcon } from '../icons.js';
import { ApiError, fetchJson } from '../api.js';
import { createDropdown } from '../dropdown.js';
import {
  createInfoDebugAccordion,
  createInfoErrorBox,
  createInfoLoading,
  createSourceBar,
} from './shared.js';

const NUMBERS_ENDPOINT = 'http://numbersapi.com/random/trivia?json';
const ADVICE_ENDPOINT = 'https://api.adviceslip.com/advice';

/**
 * Handler khusus untuk Tool Random Facts & Advice.
 */
export function renderRandomFactsTool({ headerCard, showToast }) {
  const wrap = document.createElement('div');
  wrap.className = 'flex flex-col gap-5';

  let activeMode = 'advice'; // 'advice' | 'numbers'

  // Dropdown Sumber & Tombol Ambil Lagi tunggal
  const controls = document.createElement('div');
  controls.className = 'mt-2 flex flex-wrap items-center justify-between gap-3';

  const modeDropdown = createDropdown({
    ariaLabel: 'Pilih sumber fakta atau kata bijak',
    className: 'w-full sm:w-64',
    value: activeMode,
    options: [
      { value: 'advice', label: 'Kata Bijak (Advice Slip)', icon: 'lightbulb' },
      { value: 'numbers', label: 'Fakta Angka (Numbers API)', icon: 'sparkles' },
    ],
    onChange: (val) => {
      activeMode = val;
      loadFact();
    },
  });

  const fetchBtn = document.createElement('button');
  fetchBtn.type = 'button';
  fetchBtn.className = 'trove-btn trove-btn-primary';
  fetchBtn.appendChild(createIcon('refresh', 18));
  const fetchTxt = document.createElement('span');
  fetchTxt.textContent = 'Ambil Lagi';
  fetchBtn.appendChild(fetchTxt);

  const resultArea = document.createElement('div');

  const loadFact = async () => {
    fetchBtn.disabled = true;
    fetchTxt.textContent = 'Mengambil...';
    resultArea.innerHTML = '';
    resultArea.appendChild(
      createInfoLoading(
        activeMode === 'numbers'
          ? 'Mengambil fakta angka dari Numbers API...'
          : 'Mengambil kata bijak dari Advice Slip...'
      )
    );

    const endpoint = activeMode === 'numbers' ? NUMBERS_ENDPOINT : ADVICE_ENDPOINT;

    try {
      const rawJson = await fetchJson(endpoint);
      let mainText = '';
      let metaBadge = '';

      if (activeMode === 'numbers') {
        mainText = typeof rawJson?.text === 'string' ? rawJson.text.trim() : '';
        if (rawJson?.number !== undefined) {
          metaBadge = `Angka #${rawJson.number}`;
        }
      } else {
        mainText =
          typeof rawJson?.slip?.advice === 'string' ? rawJson.slip.advice.trim() : '';
        if (rawJson?.slip?.id !== undefined) {
          metaBadge = `Slip #${rawJson.slip.id}`;
        }
      }

      if (!mainText) {
        resultArea.innerHTML = '';
        resultArea.appendChild(
          createInfoErrorBox(
            'Teks fakta atau nasihat tidak ditemukan pada respons API.',
            '',
            rawJson,
            showToast
          )
        );
        return;
      }

      resultArea.innerHTML = '';
      const card = document.createElement('div');
      card.className = 'trove-surface rounded-2xl p-5 sm:p-7 trove-fade-in';

      if (metaBadge) {
        const meta = document.createElement('p');
        meta.className = 'text-xs font-bold text-[var(--text-muted)] mb-2 tabular-nums';
        meta.textContent =
          activeMode === 'numbers'
            ? `Numbers API · ${metaBadge}`
            : `Advice Slip · ${metaBadge}`;
        card.appendChild(meta);
      }

      const quote = document.createElement('blockquote');
      quote.className =
        'text-lg sm:text-2xl font-extrabold leading-snug text-[var(--text-primary)] mb-5';
      quote.textContent = `“${mainText}”`;
      card.appendChild(quote);

      const copyBtn = document.createElement('button');
      copyBtn.type = 'button';
      copyBtn.className = 'trove-btn trove-btn-secondary';
      copyBtn.appendChild(createIcon('copy', 18));
      const cTxt = document.createElement('span');
      cTxt.textContent = 'Salin Teks';
      copyBtn.appendChild(cTxt);
      copyBtn.addEventListener('click', async () => {
        try {
          await navigator.clipboard.writeText(mainText);
          showToast('Teks disalin ke clipboard');
        } catch {
          showToast('Gagal menyalin teks');
        }
      });

      card.append(
        copyBtn,
        createSourceBar(
          activeMode === 'numbers'
            ? 'Sumber: Numbers API (numbersapi.com)'
            : 'Sumber: Advice Slip (adviceslip.com)'
        ),
        createInfoDebugAccordion(rawJson, false, showToast)
      );
      resultArea.appendChild(card);
    } catch (err) {
      resultArea.innerHTML = '';
      const hint =
        activeMode === 'numbers' && window.location.protocol === 'https:'
          ? 'Numbers API menggunakan HTTP sehingga browser di halaman HTTPS dapat memblokirnya (Mixed Content). Coba beralih ke Kata Bijak (Advice Slip) yang mendukung HTTPS.'
          : '';
      resultArea.appendChild(
        createInfoErrorBox(
          err instanceof ApiError ? err.message : 'Gagal mengambil data, coba lagi.',
          hint,
          err instanceof ApiError ? err.raw : null,
          showToast
        )
      );
    } finally {
      fetchBtn.disabled = false;
      fetchTxt.textContent = 'Ambil Lagi';
    }
  };

  fetchBtn.addEventListener('click', loadFact);

  controls.append(modeDropdown, fetchBtn);
  headerCard.append(controls, createSourceBar('Sumber: Numbers API & Advice Slip'));
  wrap.appendChild(resultArea);

  loadFact();
  return wrap;
}
