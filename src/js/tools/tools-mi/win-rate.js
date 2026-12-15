import { createIcon } from '../../icons.js';

/**
 * Mengurai input angka fleksibel (mendukung tanda koma "," maupun titik ".").
 * @param {string | number} raw
 * @returns {number} NaN bila format tidak valid
 */
export function parseFlexibleNumber(raw) {
  if (typeof raw === 'number') return Number.isFinite(raw) ? raw : NaN;
  const cleaned = String(raw ?? '')
    .trim()
    .replace(/\s+/g, '')
    .replace(/%/g, '');
  if (!cleaned) return NaN;

  // Tolak format selain angka desimal valid (misal teks acak atau lebih dari satu pemisah desimal)
  const normalized = cleaned.replace(/,/g, '.');
  if (!/^[+-]?\d+(?:\.\d+)?$/.test(normalized)) return NaN;
  const num = Number(normalized);
  return Number.isFinite(num) ? num : NaN;
}

/**
 * Format angka Indonesia (maksimal N desimal, hilangkan nol trailing bila bilangan bulat).
 * @param {number} val
 * @param {number} decimals
 * @returns {string}
 */
export function formatIdDecimal(val, decimals = 2) {
  if (!Number.isFinite(val)) return '0';
  const rounded = Number(val.toFixed(decimals));
  return rounded.toLocaleString('id-ID', {
    minimumFractionDigits: Number.isInteger(rounded) ? 0 : Math.min(2, decimals),
    maximumFractionDigits: decimals,
  });
}

/**
 * Menghitung kebutuhan kemenangan beruntun untuk mencapai target Win Rate.
 * @param {{ totalMatchesRaw: string | number, currentWrRaw: string | number, targetWrRaw: string | number }} params
 */
export function calculateWinRateResult({ totalMatchesRaw, currentWrRaw, targetWrRaw }) {
  const totalRawStr = String(totalMatchesRaw ?? '').trim();
  const currentRawStr = String(currentWrRaw ?? '').trim();
  const targetRawStr = String(targetWrRaw ?? '').trim();

  if (!totalRawStr) {
    return { ok: false, error: 'Total Pertandingan wajib diisi.' };
  }
  if (!currentRawStr) {
    return { ok: false, error: 'Win Rate Saat Ini (%) wajib diisi.' };
  }
  if (!targetRawStr) {
    return { ok: false, error: 'Target Win Rate (%) wajib diisi.' };
  }

  const totalMatches = parseFlexibleNumber(totalRawStr);
  if (!Number.isFinite(totalMatches) || !Number.isInteger(totalMatches) || totalMatches <= 0) {
    return {
      ok: false,
      error: 'Total Pertandingan harus berupa bilangan bulat positif lebih dari 0.',
    };
  }

  if (totalMatches > 10000000) {
    return {
      ok: false,
      error: 'Total Pertandingan terlalu besar (maksimal 10.000.000 pertandingan).',
    };
  }

  const currentWrPct = parseFlexibleNumber(currentRawStr);
  if (!Number.isFinite(currentWrPct) || currentWrPct < 0 || currentWrPct > 100) {
    return {
      ok: false,
      error: 'Win Rate Saat Ini harus berada di antara 0% sampai 100%.',
    };
  }

  const targetWrPct = parseFlexibleNumber(targetRawStr);
  if (!Number.isFinite(targetWrPct) || targetWrPct < 0 || targetWrPct > 100) {
    return {
      ok: false,
      error: 'Target Win Rate harus berada di antara 0% sampai 100%.',
    };
  }

  const estimatedCurrentWins = Math.round((totalMatches * currentWrPct) / 100);
  const currentEstimatedLosses = Math.max(0, totalMatches - estimatedCurrentWins);
  const targetRatio = targetWrPct / 100;

  // Kasus 1: Target sudah tercapai atau terlampaui
  if (currentWrPct >= targetWrPct) {
    const exactCurrentWr = (estimatedCurrentWins / totalMatches) * 100;
    return {
      ok: true,
      status: 'already-reached',
      totalMatches,
      currentWrPct,
      targetWrPct,
      targetRatio,
      estimatedCurrentWins,
      currentEstimatedLosses,
      neededWins: 0,
      newTotalMatches: totalMatches,
      newTotalWins: estimatedCurrentWins,
      finalWrPct: exactCurrentWr,
      rawNeeded: 0,
      roundedAlreadyMeetsTarget: false,
    };
  }

  // Kasus 2: Target 100% tidak mungkin dicapai jika sudah ada kekalahan (WR < 100%)
  if (targetWrPct >= 100) {
    return {
      ok: true,
      status: 'impossible-100',
      totalMatches,
      currentWrPct,
      targetWrPct: 100,
      targetRatio: 1,
      estimatedCurrentWins,
      currentEstimatedLosses,
      neededWins: null,
      newTotalMatches: null,
      newTotalWins: null,
      finalWrPct: null,
      rawNeeded: Infinity,
      roundedAlreadyMeetsTarget: false,
    };
  }

  // Kasus 3: Target > Current dan Target < 100%
  // Gunakan skala persen (targetWrPct * N - 100 * W) / (100 - targetWrPct) untuk meminimalkan galat floating point
  const numerator = targetWrPct * totalMatches - 100 * estimatedCurrentWins;
  const denominator = 100 - targetWrPct;
  const rawNeeded = numerator / denominator;
  const neededWins = rawNeeded <= 0 ? 0 : Math.max(0, Math.ceil(rawNeeded - 1e-11));

  const newTotalMatches = totalMatches + neededWins;
  const newTotalWins = estimatedCurrentWins + neededWins;
  const finalWrPct = (newTotalWins / newTotalMatches) * 100;

  return {
    ok: true,
    status: neededWins === 0 ? 'already-reached' : 'need-wins',
    roundedAlreadyMeetsTarget: neededWins === 0,
    totalMatches,
    currentWrPct,
    targetWrPct,
    targetRatio,
    estimatedCurrentWins,
    currentEstimatedLosses,
    neededWins,
    newTotalMatches,
    newTotalWins,
    finalWrPct,
    rawNeeded: Math.max(0, rawNeeded),
  };
}

function createInputCard({ id, label, placeholder, hint, inputMode = 'decimal' }) {
  const fieldWrap = document.createElement('div');
  fieldWrap.className = 'flex flex-col gap-1.5';

  const labelEl = document.createElement('label');
  labelEl.htmlFor = id;
  labelEl.className = 'text-xs sm:text-sm font-extrabold text-[var(--text-primary)]';
  labelEl.textContent = label;

  const inputEl = document.createElement('input');
  inputEl.id = id;
  inputEl.type = 'text';
  inputEl.inputMode = inputMode;
  inputEl.autocomplete = 'off';
  inputEl.placeholder = placeholder;
  inputEl.className =
    'trove-input w-full px-3.5 py-3 text-sm sm:text-base font-bold tabular-nums min-h-[46px]';

  const hintEl = document.createElement('p');
  hintEl.className = 'text-[11px] sm:text-xs font-medium text-[var(--text-muted)] leading-snug';
  hintEl.textContent = hint;

  fieldWrap.append(labelEl, inputEl, hintEl);
  return { fieldWrap, inputEl };
}

function createStatTile(label, value, subtext = '', accentClass = 'bg-[var(--bg-canvas)]') {
  const tile = document.createElement('div');
  tile.className = `rounded-xl border-2 border-[var(--border-ink)] ${accentClass} p-3.5 flex flex-col gap-1`;

  const lbl = document.createElement('span');
  lbl.className = 'text-[11px] font-extrabold uppercase tracking-wide opacity-75';
  lbl.textContent = label;

  const val = document.createElement('span');
  val.className = 'text-lg sm:text-xl font-black tabular-nums leading-tight';
  val.textContent = value;

  tile.append(lbl, val);
  if (subtext) {
    const sub = document.createElement('span');
    sub.className = 'text-[11px] font-semibold opacity-80 leading-snug';
    sub.textContent = subtext;
    tile.appendChild(sub);
  }
  return tile;
}

/**
 * Panel Tab 2: Kalkulator Win Rate MLBB.
 */
export function renderWinRateCalculatorPanel({ showToast } = {}) {
  const root = document.createElement('div');
  root.className = 'flex flex-col gap-5';

  // Form Card (3 Input Utama)
  const formCard = document.createElement('form');
  formCard.className = 'trove-surface rounded-2xl p-5 sm:p-6 flex flex-col gap-5';
  formCard.noValidate = true;

  const formHeader = document.createElement('div');
  formHeader.className = 'flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2';

  const headingWrap = document.createElement('div');
  const h2 = document.createElement('h2');
  h2.className = 'text-lg sm:text-xl font-extrabold tracking-tight';
  h2.textContent = 'Kalkulator Target Win Rate';
  const sub = document.createElement('p');
  sub.className = 'text-xs sm:text-sm text-[var(--text-secondary)] mt-0.5';
  sub.textContent =
    'Hitung perkiraan jumlah kemenangan beruntun tanpa kalah untuk menaikkan win rate ke target yang kamu inginkan.';
  headingWrap.append(h2, sub);

  formHeader.appendChild(headingWrap);
  formCard.appendChild(formHeader);

  const inputsGrid = document.createElement('div');
  inputsGrid.className = 'grid grid-cols-1 md:grid-cols-3 gap-4';

  const matchesField = createInputCard({
    id: 'tools-mi-wr-total-matches',
    label: 'Total Pertandingan',
    placeholder: 'Contoh: 500',
    hint: 'Jumlah seluruh pertandingan yang sudah dimainkan (bilangan bulat > 0).',
    inputMode: 'numeric',
  });

  const currentWrField = createInputCard({
    id: 'tools-mi-wr-current',
    label: 'Win Rate Saat Ini (%)',
    placeholder: 'Contoh: 52 atau 52,5',
    hint: 'Rentang 0% sampai 100% (mendukung titik atau koma).',
    inputMode: 'decimal',
  });

  const targetWrField = createInputCard({
    id: 'tools-mi-wr-target',
    label: 'Target Win Rate (%)',
    placeholder: 'Contoh: 60',
    hint: 'Rentang 0% sampai 100% yang ingin dicapai.',
    inputMode: 'decimal',
  });

  inputsGrid.append(
    matchesField.fieldWrap,
    currentWrField.fieldWrap,
    targetWrField.fieldWrap
  );
  formCard.appendChild(inputsGrid);

  const inlineErrorBox = document.createElement('div');
  inlineErrorBox.className =
    'hidden px-4 py-3 rounded-xl border-2 border-[var(--border-ink)] bg-[var(--pop-coral)] text-[#111111] flex items-start gap-2.5 text-xs sm:text-sm font-bold';
  inlineErrorBox.setAttribute('role', 'alert');

  const actionsRow = document.createElement('div');
  actionsRow.className = 'flex flex-wrap items-center gap-3 pt-1';

  const calcBtn = document.createElement('button');
  calcBtn.type = 'submit';
  calcBtn.className =
    'trove-btn trove-btn-primary !min-h-[48px] !px-6 text-sm sm:text-base font-black tracking-wide whitespace-nowrap';
  calcBtn.append(createIcon('target', 18), document.createTextNode('HITUNG WIN RATE'));

  const resetBtn = document.createElement('button');
  resetBtn.type = 'button';
  resetBtn.className =
    'trove-btn trove-btn-secondary !min-h-[48px] !px-4 text-xs sm:text-sm font-bold whitespace-nowrap';
  resetBtn.append(createIcon('refresh', 16), document.createTextNode('Reset'));

  actionsRow.append(calcBtn, resetBtn);
  formCard.append(inlineErrorBox, actionsRow);

  const resultHost = document.createElement('div');
  resultHost.className = 'flex flex-col gap-4';

  const showValidationError = (msg) => {
    inlineErrorBox.innerHTML = '';
    inlineErrorBox.appendChild(createIcon('alert', 18, 'shrink-0 mt-0.5'));
    const span = document.createElement('span');
    span.textContent = msg;
    inlineErrorBox.appendChild(span);
    inlineErrorBox.classList.remove('hidden');
  };

  const hideValidationError = () => {
    inlineErrorBox.classList.add('hidden');
    inlineErrorBox.innerHTML = '';
  };

  const renderCalculationResult = (res) => {
    resultHost.innerHTML = '';
    const card = document.createElement('div');
    card.className = 'trove-surface rounded-2xl p-5 sm:p-6 flex flex-col gap-5 trove-fade-in';

    if (res.status === 'impossible-100') {
      const alertBanner = document.createElement('div');
      alertBanner.className =
        'rounded-xl border-2 border-[var(--border-ink)] bg-[var(--pop-coral)] text-[#111111] p-4 sm:p-5 flex flex-col gap-2 shadow-[3px_3px_0_0_var(--shadow-ink)]';

      const titleRow = document.createElement('div');
      titleRow.className = 'flex items-center gap-2 font-black text-base sm:text-lg';
      titleRow.append(
        createIcon('alert', 20, 'shrink-0'),
        document.createTextNode('Target 100% Tidak Dapat Dicapai Secara Matematis')
      );

      const explain = document.createElement('p');
      explain.className = 'text-xs sm:text-sm font-semibold leading-relaxed';
      explain.textContent = `Dengan ${res.totalMatches.toLocaleString('id-ID')} pertandingan dan win rate saat ini ${formatIdDecimal(res.currentWrPct)}% (diperkirakan ${res.estimatedCurrentWins.toLocaleString('id-ID')} menang dan ${res.currentEstimatedLosses.toLocaleString('id-ID')} kalah), penyebut rumus (1 - T) bernilai 0 saat target = 100%. Selama sudah pernah kalah minimal 1 kali, win rate tidak dapat kembali menjadi tepat 100% walaupun menang terus tanpa batas.`;

      alertBanner.append(titleRow, explain);
      card.appendChild(alertBanner);
    } else if (res.status === 'already-reached') {
      const heroBanner = document.createElement('div');
      heroBanner.className =
        'rounded-xl border-2 border-[var(--border-ink)] bg-[var(--pop-green)] text-[#111111] p-4 sm:p-5 flex flex-col gap-1.5 shadow-[3px_3px_0_0_var(--shadow-ink)]';

      const headline = document.createElement('p');
      headline.className = 'text-2xl sm:text-3xl font-black tracking-tight tabular-nums';
      headline.textContent = '0 KEMENANGAN BERUNTUN';

      const sentence = document.createElement('p');
      sentence.className = 'text-sm sm:text-base font-bold leading-snug';
      sentence.textContent = res.roundedAlreadyMeetsTarget
        ? `Berdasarkan estimasi pembulatan kemenangan saat ini (${res.estimatedCurrentWins.toLocaleString('id-ID')}/${res.totalMatches.toLocaleString('id-ID')} = ${formatIdDecimal(res.finalWrPct)}%), target WR ${formatIdDecimal(res.targetWrPct)}% sudah terpenuhi tanpa tambahan win streak.`
        : `Win rate kamu saat ini (${formatIdDecimal(res.currentWrPct)}%) sudah mencapai atau melampaui target WR ${formatIdDecimal(res.targetWrPct)}%.`;

      heroBanner.append(headline, sentence);
      card.appendChild(heroBanner);
    } else {
      const heroBanner = document.createElement('div');
      heroBanner.className =
        'rounded-xl border-2 border-[var(--border-ink)] bg-[var(--pop-yellow)] text-[#111111] p-4 sm:p-5 flex flex-col gap-1.5 shadow-[3px_3px_0_0_var(--shadow-ink)]';

      const kTag = document.createElement('span');
      kTag.className = 'text-[11px] font-black uppercase tracking-wider opacity-80';
      kTag.textContent = 'Hasil Estimasi Perhitungan';

      const headline = document.createElement('p');
      headline.className = 'text-2xl sm:text-3xl font-black tracking-tight tabular-nums';
      headline.textContent = `${res.neededWins.toLocaleString('id-ID')} KEMENANGAN BERUNTUN`;

      const sentence = document.createElement('p');
      sentence.className = 'text-sm sm:text-base font-bold leading-snug';
      sentence.textContent = `Kamu membutuhkan sekitar ${res.neededWins.toLocaleString('id-ID')} kemenangan tanpa kekalahan untuk mencapai target WR ${formatIdDecimal(res.targetWrPct)}%.`;

      heroBanner.append(kTag, headline, sentence);
      card.appendChild(heroBanner);
    }

    // Ringkasan metrik (tabular-nums)
    const statsGrid = document.createElement('div');
    statsGrid.className = 'grid grid-cols-2 lg:grid-cols-4 gap-3';

    statsGrid.appendChild(
      createStatTile(
        'Estimasi Menang Awal',
        `${res.estimatedCurrentWins.toLocaleString('id-ID')} Win`,
        `Dari ${res.totalMatches.toLocaleString('id-ID')} pertandingan`,
        'bg-[var(--bg-canvas)]'
      )
    );

    if (res.status !== 'impossible-100') {
      statsGrid.append(
        createStatTile(
          'Total Match Setelah Target',
          `${res.newTotalMatches.toLocaleString('id-ID')} Match`,
          `${res.totalMatches.toLocaleString('id-ID')} + ${res.neededWins.toLocaleString('id-ID')} streak`,
          'bg-[var(--bg-canvas)]'
        ),
        createStatTile(
          'Total Menang Setelah Target',
          `${res.newTotalWins.toLocaleString('id-ID')} Win`,
          `${res.estimatedCurrentWins.toLocaleString('id-ID')} + ${res.neededWins.toLocaleString('id-ID')} streak`,
          'bg-[var(--bg-canvas)]'
        ),
        createStatTile(
          'Perkiraan Win Rate Akhir',
          `${formatIdDecimal(res.finalWrPct, 2)}%`,
          `Target diminta: ${formatIdDecimal(res.targetWrPct)}%`,
          'bg-[var(--pop-butter)] text-[#111111]'
        )
      );
    } else {
      statsGrid.append(
        createStatTile(
          'Estimasi Kalah Awal',
          `${res.currentEstimatedLosses.toLocaleString('id-ID')} Lose`,
          'Menyebabkan WR tidak bisa kembali 100%',
          'bg-[var(--bg-canvas)]'
        ),
        createStatTile(
          'Win Rate Saat Ini',
          `${formatIdDecimal(res.currentWrPct)}%`,
          'Gunakan target < 100% (misal 99%)',
          'bg-[var(--bg-canvas)]'
        ),
        createStatTile(
          'Target Diminta',
          '100%',
          'Tidak tercapai jika sudah pernah kalah',
          'bg-[var(--pop-butter)] text-[#111111]'
        )
      );
    }

    card.appendChild(statsGrid);

    // Asumsi Perhitungan & Disclaimer Matematis
    const notesBox = document.createElement('div');
    notesBox.className =
      'rounded-xl border-2 border-[var(--border-ink)]/70 bg-[var(--bg-canvas)] p-4 flex flex-col gap-2 text-xs text-[var(--text-secondary)] leading-relaxed';

    const notesTitle = document.createElement('p');
    notesTitle.className = 'font-extrabold text-[var(--text-primary)] flex items-center gap-1.5';
    notesTitle.append(
      createIcon('info', 15, 'shrink-0'),
      document.createTextNode('Asumsi Perhitungan & Disclaimer')
    );

    const notesList = document.createElement('ul');
    notesList.className = 'list-disc pl-5 space-y-1';
    const noteItems = [
      `Pembulatan In-Game: Estimasi kemenangan saat ini (W) dihitung dengan round(${res.totalMatches.toLocaleString('id-ID')} × ${formatIdDecimal(res.currentWrPct)}% / 100) = ${res.estimatedCurrentWins.toLocaleString('id-ID')} karena tampilan win rate di dalam game umumnya dibulatkan.`,
      'Sensitivitas Kekalahan: Perhitungan mengasumsikan seluruh pertandingan berikutnya dimenangkan beruntun. Jika kamu kalah satu kali saja, kebutuhan kemenangan bertambah dan perlu dihitung ulang.',
      'Disclaimer: Kalkulator ini hanya melakukan perhitungan matematis murni dan tidak menjanjikan atau menjamin kemenangan dalam pertandingan.',
    ];
    noteItems.forEach((text) => {
      const li = document.createElement('li');
      li.textContent = text;
      notesList.appendChild(li);
    });

    notesBox.append(notesTitle, notesList);
    card.appendChild(notesBox);

    // Expandable "Bagaimana cara menghitungnya?"
    const details = document.createElement('details');
    details.className =
      'rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-surface)] overflow-hidden';

    const summary = document.createElement('summary');
    summary.className =
      'px-4 py-3.5 cursor-pointer select-none font-extrabold text-xs sm:text-sm flex items-center justify-between gap-2 hover:bg-[var(--bg-surface-muted)] transition-colors';
    const summaryLeft = document.createElement('span');
    summaryLeft.className = 'flex items-center gap-2';
    summaryLeft.append(
      createIcon('code', 16, 'shrink-0'),
      document.createTextNode('Bagaimana cara menghitungnya?')
    );
    const summaryHint = document.createElement('span');
    summaryHint.className = 'text-[11px] font-bold text-[var(--text-muted)]';
    summaryHint.textContent = 'Lihat rumus & substitusi';
    summary.append(summaryLeft, summaryHint);

    const stepsBody = document.createElement('div');
    stepsBody.className =
      'p-4 border-t-2 border-[var(--border-ink)]/20 bg-[var(--bg-canvas)] flex flex-col gap-3 text-xs sm:text-sm';

    const N = res.totalMatches;
    const R = res.currentWrPct;
    const W = res.estimatedCurrentWins;
    const Tpct = res.targetWrPct;
    const T = res.targetRatio;

    const steps = [
      {
        title: '1. Estimasi jumlah kemenangan saat ini (W)',
        formula: 'W = round(N × R / 100)',
        sub: `W = round(${N.toLocaleString('id-ID')} × ${formatIdDecimal(R)} / 100) = ${W.toLocaleString('id-ID')} kemenangan`,
      },
      {
        title: '2. Ubah target Win Rate ke bentuk desimal (T)',
        formula: 'T = Target WR / 100',
        sub: `T = ${formatIdDecimal(Tpct)} / 100 = ${T.toFixed(4).replace(/\.?0+$/, '')}`,
      },
      {
        title: '3. Susun persamaan target kemenangan beruntun (x)',
        formula: '(W + x) / (N + x) ≥ T   →   x ≥ (T × N − W) / (1 − T)',
        sub:
          res.status === 'impossible-100'
            ? `Karena T = 1 (100%), nilai (1 − T) = 0 sehingga persamaan tidak memiliki solusi berhingga saat W (${W}) < N (${N}).`
            : res.status === 'already-reached' && !res.roundedAlreadyMeetsTarget
              ? `Win rate saat ini (${formatIdDecimal(R)}%) sudah ≥ target (${formatIdDecimal(Tpct)}%), sehingga x = 0.`
              : `x ≥ (${T.toFixed(4).replace(/\.?0+$/, '')} × ${N.toLocaleString('id-ID')} − ${W.toLocaleString('id-ID')}) / (1 − ${T.toFixed(4).replace(/\.?0+$/, '')}) = ${res.rawNeeded.toFixed(2)}`,
      },
      {
        title: '4. Pembulatan ke atas & verifikasi Win Rate akhir',
        formula: 'x = ceil((T × N − W) / (1 − T)), lalu WR Akhir = ((W + x) / (N + x)) × 100%',
        sub:
          res.status === 'impossible-100'
            ? 'Silakan gunakan target di bawah 100% (misalnya 95% atau 99%) untuk mendapatkan angka yang realistis.'
            : `Dibutuhkan x = ${res.neededWins.toLocaleString('id-ID')} kemenangan beruntun → WR Akhir = (${res.newTotalWins.toLocaleString('id-ID')} / ${res.newTotalMatches.toLocaleString('id-ID')}) × 100% = ${formatIdDecimal(res.finalWrPct, 2)}%`,
      },
    ];

    steps.forEach((step) => {
      const box = document.createElement('div');
      box.className =
        'rounded-lg border border-[var(--border-ink)]/30 bg-[var(--bg-surface)] p-3 flex flex-col gap-1';

      const stTitle = document.createElement('p');
      stTitle.className = 'font-extrabold text-[var(--text-primary)]';
      stTitle.textContent = step.title;

      const stFormula = document.createElement('p');
      stFormula.className =
        'font-mono text-[11px] sm:text-xs font-bold text-[var(--text-secondary)] bg-[var(--bg-canvas)] px-2.5 py-1.5 rounded border border-[var(--border-ink)]/20';
      stFormula.textContent = step.formula;

      const stSub = document.createElement('p');
      stSub.className = 'text-xs font-semibold text-[var(--text-primary)] tabular-nums mt-0.5';
      stSub.textContent = step.sub;

      box.append(stTitle, stFormula, stSub);
      stepsBody.appendChild(box);
    });

    details.append(summary, stepsBody);
    card.appendChild(details);
    resultHost.appendChild(card);
  };

  formCard.addEventListener('submit', (e) => {
    e.preventDefault();
    hideValidationError();

    const result = calculateWinRateResult({
      totalMatchesRaw: matchesField.inputEl.value,
      currentWrRaw: currentWrField.inputEl.value,
      targetWrRaw: targetWrField.inputEl.value,
    });

    if (!result.ok) {
      resultHost.innerHTML = '';
      showValidationError(result.error);
      if (typeof showToast === 'function') {
        showToast(result.error, 'error');
      }
      return;
    }

    renderCalculationResult(result);
  });

  resetBtn.addEventListener('click', () => {
    matchesField.inputEl.value = '';
    currentWrField.inputEl.value = '';
    targetWrField.inputEl.value = '';
    hideValidationError();
    resultHost.innerHTML = '';
    matchesField.inputEl.focus();
  });

  root.append(formCard, resultHost);
  return root;
}
