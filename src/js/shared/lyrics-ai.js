/**
 * Shared client service & reusable UI builders for:
 * - Multi-language line-by-line lyric translation (/api/lyrics/translate)
 * - Song Meaning / Makna Lagu (/api/lyrics/meaning)
 */

export const LYRIC_LANGUAGES = [
  { code: 'id', label: 'Indonesia', nativeLabel: 'Bahasa Indonesia' },
  { code: 'en', label: 'English', nativeLabel: 'English' },
  { code: 'jv', label: 'Jawa', nativeLabel: 'Basa Jawa' },
  { code: 'su', label: 'Sunda', nativeLabel: 'Basa Sunda' },
  { code: 'ms', label: 'Melayu', nativeLabel: 'Bahasa Melayu' },
  { code: 'ja', label: 'Jepang', nativeLabel: '日本語' },
  { code: 'ko', label: 'Korea', nativeLabel: '한국어' },
  { code: 'ar', label: 'Arab', nativeLabel: 'العربية' },
  { code: 'es', label: 'Spanyol', nativeLabel: 'Español' },
  { code: 'fr', label: 'Prancis', nativeLabel: 'Français' },
  { code: 'de', label: 'Jerman', nativeLabel: 'Deutsch' },
  { code: 'zh-CN', label: 'Mandarin', nativeLabel: '简体中文' },
];

const PREFS_KEY = 'trove-lyrics-prefs-v1';
const translationCache = new Map();
const meaningCache = new Map();

export function getLyricLanguageInfo(code) {
  const norm = String(code || 'id').trim().toLowerCase();
  return (
    LYRIC_LANGUAGES.find((l) => l.code.toLowerCase() === norm) || LYRIC_LANGUAGES[0]
  );
}

export function loadLyricsPrefs() {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return { translationEnabled: false, translationLang: 'id' };
    const parsed = JSON.parse(raw);
    const lang = getLyricLanguageInfo(parsed?.translationLang || 'id').code;
    return {
      translationEnabled: Boolean(parsed?.translationEnabled),
      translationLang: lang,
    };
  } catch {
    return { translationEnabled: false, translationLang: 'id' };
  }
}

export function saveLyricsPrefs(patch) {
  const prev = loadLyricsPrefs();
  const next = {
    translationEnabled:
      typeof patch?.translationEnabled === 'boolean'
        ? patch.translationEnabled
        : prev.translationEnabled,
    translationLang: patch?.translationLang
      ? getLyricLanguageInfo(patch.translationLang).code
      : prev.translationLang,
  };
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
  return next;
}

/**
 * Translate lyric lines 1:1 with in-memory caching.
 * @param {{ trackKey: string, title: string, artist: string, lines: string[], targetLang: string, signal?: AbortSignal }} opts
 */
export async function translateLyricsLines({
  trackKey,
  title = '',
  artist = '',
  lines = [],
  targetLang = 'id',
  signal,
}) {
  const lang = getLyricLanguageInfo(targetLang).code;
  const cleanLines = Array.isArray(lines) ? lines.map((l) => String(l ?? '')) : [];
  if (cleanLines.length === 0) {
    return { translations: [], targetLang: lang, languageName: getLyricLanguageInfo(lang).label };
  }

  const cacheKey = `${trackKey || title}::${lang}::${cleanLines.length}::${cleanLines[0] || ''}`;
  if (translationCache.has(cacheKey)) {
    return translationCache.get(cacheKey);
  }

  const res = await fetch('/api/lyrics/translate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({
      title,
      artist,
      lines: cleanLines,
      targetLang: lang,
    }),
    signal,
  });

  const payload = await res.json().catch(() => null);
  if (!res.ok || !payload?.success || !Array.isArray(payload.translations)) {
    throw new Error(payload?.error || 'Gagal menerjemahkan lirik lagu.');
  }

  const result = {
    translations: payload.translations,
    targetLang: payload.targetLang || lang,
    languageName: payload.languageName || getLyricLanguageInfo(lang).label,
    provider: payload.provider || 'translate',
  };
  translationCache.set(cacheKey, result);
  return result;
}

/**
 * Fetch Song Meaning / Makna Lagu with in-memory caching.
 * @param {{ trackKey: string, title: string, artist: string, album?: string, lyricsText?: string, targetLang?: string, signal?: AbortSignal, bypassCache?: boolean }} opts
 */
export async function fetchSongMeaning({
  trackKey,
  title = '',
  artist = '',
  album = '',
  lyricsText = '',
  targetLang = 'id',
  signal,
  bypassCache = false,
}) {
  const lang = getLyricLanguageInfo(targetLang).code;
  const cacheKey = `${trackKey || `${title}::${artist}`}::${lang}`;
  if (!bypassCache && meaningCache.has(cacheKey)) {
    return meaningCache.get(cacheKey);
  }

  const res = await fetch('/api/lyrics/meaning', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({
      title,
      artist,
      album,
      lyricsText,
      targetLang: lang,
    }),
    signal,
  });

  const payload = await res.json().catch(() => null);
  if (!res.ok || !payload?.success || !payload?.meaning) {
    throw new Error(payload?.error || 'Makna lagu belum tersedia saat ini.');
  }

  meaningCache.set(cacheKey, payload.meaning);
  return payload.meaning;
}

/**
 * Find the closest synced timestamp for a quoted lyric line inside Makna Lagu.
 * @param {string} quote
 * @param {Array<{ time: number, text: string }>} syncedLines
 */
export function findMatchedLyricTime(quote, syncedLines) {
  if (!quote || !Array.isArray(syncedLines) || syncedLines.length === 0) return null;
  const norm = (s) =>
    String(s || '')
      .toLowerCase()
      .replace(/[^\p{L}\p{N}\s]/gu, ' ')
      .replace(/\s+/g, ' ')
      .trim();

  const qNorm = norm(quote);
  if (!qNorm || qNorm.length < 4) return null;
  const qWords = qNorm.split(' ').filter((w) => w.length >= 2);

  let bestScore = 0;
  let bestTime = null;

  for (const line of syncedLines) {
    const lNorm = norm(line.text);
    if (!lNorm) continue;
    if (lNorm.includes(qNorm) || qNorm.includes(lNorm)) {
      return line.time;
    }
    if (qWords.length > 0) {
      let overlap = 0;
      for (const w of qWords) {
        if (lNorm.includes(w)) overlap += 1;
      }
      const ratio = overlap / Math.max(qWords.length, 1);
      if (ratio > bestScore && ratio >= 0.55) {
        bestScore = ratio;
        bestTime = line.time;
      }
    }
  }
  return bestTime;
}

/**
 * Format seconds as m:ss for lyrics seek bar.
 */
export function formatLyricClock(sec) {
  const s = Math.max(0, Math.floor(Number(sec) || 0));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${String(rem).padStart(2, '0')}`;
}

/**
 * Synchronous cache check so UI knows if translations are already pre-warmed (0ms reveal).
 */
export function getCachedLyricsTranslation(trackKey, title, lines, targetLang = 'id') {
  const lang = getLyricLanguageInfo(targetLang).code;
  const cleanLines = Array.isArray(lines) ? lines.map((l) => String(l ?? '')) : [];
  if (cleanLines.length === 0) return null;
  const cacheKey = `${trackKey || title}::${lang}::${cleanLines.length}::${cleanLines[0] || ''}`;
  return translationCache.get(cacheKey) || null;
}

/**
 * Build single Spotify-like "文A Indonesia" translation button + language popover.
 */
export function createTranslationPillControl({
  enabled = false,
  langCode = 'id',
  loading = false,
  compact = false,
  popoverDirection = 'up',
  onToggle,
  onSelectLang,
  createIcon,
}) {
  const langInfo = getLyricLanguageInfo(langCode);
  const wrap = document.createElement('div');
  wrap.className = 'relative inline-flex items-center';

  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className =
    (compact
      ? 'min-h-[34px] px-3 py-1 text-[11px] font-extrabold'
      : 'min-h-[40px] px-4 py-1.5 text-xs sm:text-[13px] font-extrabold') +
    ' inline-flex items-center gap-2 rounded-full cursor-pointer transition-all active:scale-95 shadow-sm ' +
    (enabled
      ? 'bg-white text-[#121212] hover:bg-white/95'
      : 'bg-white/15 text-white hover:bg-white/25 backdrop-blur-md border border-white/15');
  btn.setAttribute('aria-pressed', String(enabled));
  btn.setAttribute('aria-expanded', 'false');
  btn.title = enabled
    ? `Terjemahan aktif (${langInfo.label}) — ketuk untuk ganti bahasa atau matikan`
    : `Terjemahkan lirik ke ${langInfo.label}`;

  if (loading) {
    btn.appendChild(createIcon('loader', compact ? 14 : 16, 'animate-spin'));
  } else {
    btn.appendChild(createIcon('translate', compact ? 15 : 17));
  }

  const labelSpan = document.createElement('span');
  labelSpan.textContent = langInfo.label;
  btn.appendChild(labelSpan);

  const menu = document.createElement('div');
  menu.className =
    'hidden absolute left-0 z-[95] w-56 max-h-72 overflow-y-auto rounded-2xl bg-[#181818]/95 backdrop-blur-xl border border-white/15 shadow-2xl p-1.5 text-white ' +
    (popoverDirection === 'down' ? 'top-full mt-2' : 'bottom-full mb-2');
  menu.setAttribute('role', 'menu');

  const menuHead = document.createElement('p');
  menuHead.className =
    'px-2.5 py-1.5 text-[10px] font-extrabold uppercase tracking-wider text-white/50';
  menuHead.textContent = 'Bahasa Terjemahan';
  menu.appendChild(menuHead);

  if (enabled) {
    const offBtn = document.createElement('button');
    offBtn.type = 'button';
    offBtn.className =
      'w-full text-left px-2.5 py-2 rounded-xl text-xs font-bold text-rose-300 hover:bg-white/10 flex items-center justify-between cursor-pointer';
    offBtn.textContent = 'Matikan Terjemahan';
    offBtn.addEventListener('click', () => {
      closeMenu();
      onToggle?.();
    });
    menu.appendChild(offBtn);

    const div = document.createElement('div');
    div.className = 'my-1 border-t border-white/10';
    menu.appendChild(div);
  }

  LYRIC_LANGUAGES.forEach((lang) => {
    const isSel = lang.code === langInfo.code && enabled;
    const item = document.createElement('button');
    item.type = 'button';
    item.setAttribute('role', 'menuitem');
    item.className =
      'w-full text-left px-2.5 py-2 rounded-xl text-xs flex items-center justify-between gap-2 cursor-pointer transition-colors ' +
      (isSel
        ? 'bg-white text-[#121212] font-extrabold'
        : 'text-white/90 hover:bg-white/10 font-semibold');

    const txtWrap = document.createElement('div');
    txtWrap.className = 'min-w-0 flex items-center gap-2';
    const mainL = document.createElement('span');
    mainL.textContent = lang.label;
    const natL = document.createElement('span');
    natL.className = isSel ? 'text-[10px] text-black/60' : 'text-[10px] text-white/50';
    natL.textContent = lang.nativeLabel !== lang.label ? lang.nativeLabel : '';
    txtWrap.append(mainL, natL);
    item.appendChild(txtWrap);

    if (isSel) {
      item.appendChild(createIcon('check', 14));
    }

    item.addEventListener('click', () => {
      closeMenu();
      onSelectLang?.(lang.code);
    });
    menu.appendChild(item);
  });

  let outsideHandler = null;
  function closeMenu() {
    menu.classList.add('hidden');
    btn.setAttribute('aria-expanded', 'false');
    if (outsideHandler) {
      document.removeEventListener('pointerdown', outsideHandler);
      outsideHandler = null;
    }
  }

  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    if (!enabled) {
      // Single-tap instant activation when off
      closeMenu();
      onToggle?.();
      return;
    }
    const willOpen = menu.classList.contains('hidden');
    if (!willOpen) {
      closeMenu();
      return;
    }
    menu.classList.remove('hidden');
    btn.setAttribute('aria-expanded', 'true');
    outsideHandler = (ev) => {
      if (!wrap.contains(ev.target)) {
        closeMenu();
      }
    };
    setTimeout(() => document.addEventListener('pointerdown', outsideHandler), 0);
  });

  wrap.append(btn, menu);
  return wrap;
}

/**
 * Render the "Makna Lagu" view inside a container element.
 */
export function renderSongMeaningView({
  container,
  loading = false,
  error = '',
  meaning = null,
  langCode = 'id',
  syncedLines = [],
  compact = false,
  onChangeLang,
  onRetry,
  onJumpToTime,
  createIcon,
}) {
  container.innerHTML = '';

  const root = document.createElement('div');
  root.className = compact
    ? 'flex flex-col gap-3.5 pb-6'
    : 'flex flex-col gap-4 max-w-2xl mx-auto w-full pb-20';

  // Top bar: Explanation language switcher
  const langBar = document.createElement('div');
  langBar.className = 'flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-white/10';
  const lbl = document.createElement('div');
  lbl.className = 'flex items-center gap-2 text-xs font-bold text-white/75';
  lbl.appendChild(createIcon('bookOpen', 15, 'text-emerald-300'));
  const lblTxt = document.createElement('span');
  lblTxt.textContent = 'Makna & Cerita di Balik Lagu';
  lbl.appendChild(lblTxt);

  const selectWrap = document.createElement('div');
  selectWrap.className = 'flex items-center gap-1.5';
  const selectLabel = document.createElement('span');
  selectLabel.className = 'text-[11px] font-semibold text-white/55';
  selectLabel.textContent = 'Bahasa:';
  const selectEl = document.createElement('select');
  selectEl.className =
    'rounded-full bg-white/12 hover:bg-white/20 text-white text-xs font-bold px-3 py-1.5 border border-white/15 outline-none cursor-pointer';
  selectEl.setAttribute('aria-label', 'Pilih bahasa penjelasan makna lagu');
  LYRIC_LANGUAGES.forEach((lang) => {
    const opt = document.createElement('option');
    opt.value = lang.code;
    opt.textContent = lang.label;
    opt.className = 'bg-[#181818] text-white';
    if (lang.code === langCode) opt.selected = true;
    selectEl.appendChild(opt);
  });
  selectEl.addEventListener('change', () => {
    onChangeLang?.(selectEl.value);
  });
  selectWrap.append(selectLabel, selectEl);
  langBar.append(lbl, selectWrap);
  root.appendChild(langBar);

  if (loading) {
    const skel = document.createElement('div');
    skel.className = 'flex flex-col gap-3 py-2';
    for (let i = 0; i < 4; i++) {
      const box = document.createElement('div');
      box.className =
        'rounded-2xl bg-white/[0.07] border border-white/10 p-4 flex flex-col gap-2.5 animate-pulse';
      const h = document.createElement('div');
      h.className = 'h-4 w-1/3 rounded bg-white/15';
      const p1 = document.createElement('div');
      p1.className = 'h-3.5 w-full rounded bg-white/10';
      const p2 = document.createElement('div');
      p2.className = 'h-3.5 w-4/5 rounded bg-white/10';
      box.append(h, p1, p2);
      skel.appendChild(box);
    }
    root.appendChild(skel);
    container.appendChild(root);
    return;
  }

  if (error) {
    const errBox = document.createElement('div');
    errBox.className =
      'rounded-2xl bg-white/[0.07] border border-white/12 p-6 text-center flex flex-col items-center gap-3 my-4';
    errBox.appendChild(createIcon('alert', 28, 'text-amber-300'));
    const h = document.createElement('p');
    h.className = 'text-sm sm:text-base font-extrabold text-white';
    h.textContent = 'Makna Lagu Belum Tersedia';
    const p = document.createElement('p');
    p.className = 'text-xs sm:text-sm text-white/70 max-w-md';
    p.textContent = error;
    const retry = document.createElement('button');
    retry.type = 'button';
    retry.className =
      'mt-1 min-h-[40px] px-5 py-2 rounded-full bg-white text-[#121212] text-xs font-extrabold cursor-pointer hover:scale-[1.02] transition-transform';
    retry.textContent = 'Coba Lagi';
    retry.addEventListener('click', () => onRetry?.());
    errBox.append(h, p, retry);
    root.appendChild(errBox);
    container.appendChild(root);
    return;
  }

  if (!meaning) {
    const emp = document.createElement('p');
    emp.className = 'text-xs sm:text-sm text-white/70 py-6 text-center';
    emp.textContent = 'Pilih lagu untuk melihat analisis makna lagu.';
    root.appendChild(emp);
    container.appendChild(root);
    return;
  }

  // 1. Headline & Core Meaning Card
  const heroCard = document.createElement('article');
  heroCard.className =
    'rounded-2xl bg-white/[0.08] border border-white/12 p-4 sm:p-5 flex flex-col gap-2.5';

  const kicker = document.createElement('p');
  kicker.className = 'text-[11px] font-extrabold uppercase tracking-wider text-emerald-300';
  kicker.textContent = 'Inti Makna Lagu';

  const headlineEl = document.createElement('h3');
  headlineEl.className = compact
    ? 'text-base font-extrabold text-white leading-snug'
    : 'text-lg sm:text-xl font-extrabold text-white leading-snug';
  headlineEl.textContent = meaning.headline || 'Makna Lagu';

  const summaryEl = document.createElement('p');
  summaryEl.className = compact
    ? 'text-xs sm:text-sm text-white/85 leading-relaxed whitespace-pre-line'
    : 'text-sm sm:text-[15px] text-white/85 leading-relaxed whitespace-pre-line';
  summaryEl.textContent = meaning.summary || '';

  heroCard.append(kicker, headlineEl, summaryEl);

  if (Array.isArray(meaning.themes) && meaning.themes.length > 0) {
    const themeLine = document.createElement('p');
    themeLine.className = 'pt-2 border-t border-white/10 text-xs font-bold text-white/75';
    themeLine.textContent = `Tema Utama: ${meaning.themes.join(' · ')}`;
    heroCard.appendChild(themeLine);
  }
  root.appendChild(heroCard);

  // 2. Emotional Tone & Story/Context Grid
  if (meaning.emotionalTone || meaning.storyAndContext) {
    const grid = document.createElement('div');
    grid.className = compact
      ? 'grid grid-cols-1 gap-3'
      : 'grid grid-cols-1 sm:grid-cols-2 gap-3';

    if (meaning.emotionalTone) {
      const toneCard = document.createElement('div');
      toneCard.className = 'rounded-2xl bg-white/[0.06] border border-white/10 p-4 flex flex-col gap-1.5';
      const th = document.createElement('p');
      th.className = 'text-[11px] font-extrabold uppercase tracking-wider text-white/55';
      th.textContent = 'Nuansa & Emosi';
      const tp = document.createElement('p');
      tp.className = 'text-xs sm:text-sm text-white/85 leading-relaxed';
      tp.textContent = meaning.emotionalTone;
      toneCard.append(th, tp);
      grid.appendChild(toneCard);
    }

    if (meaning.storyAndContext) {
      const ctxCard = document.createElement('div');
      ctxCard.className = 'rounded-2xl bg-white/[0.06] border border-white/10 p-4 flex flex-col gap-1.5';
      const ch = document.createElement('p');
      ch.className = 'text-[11px] font-extrabold uppercase tracking-wider text-white/55';
      ch.textContent = 'Cerita & Perspektif';
      const cp = document.createElement('p');
      cp.className = 'text-xs sm:text-sm text-white/85 leading-relaxed';
      cp.textContent = meaning.storyAndContext;
      ctxCard.append(ch, cp);

      if (meaning.wikiUrl) {
        const wLink = document.createElement('a');
        wLink.href = meaning.wikiUrl;
        wLink.target = '_blank';
        wLink.rel = 'noopener noreferrer';
        wLink.className =
          'mt-1 inline-flex items-center gap-1 text-[11px] font-bold text-emerald-300 hover:underline self-start';
        wLink.textContent = 'Baca artikel Wikipedia';
        wLink.appendChild(createIcon('externalLink', 12));
        ctxCard.appendChild(wLink);
      }

      grid.appendChild(ctxCard);
    }

    root.appendChild(grid);
  }

  // 3. Key Lyric Lines & Explanations (interactive tap to jump!)
  if (Array.isArray(meaning.keyLines) && meaning.keyLines.length > 0) {
    const linesCard = document.createElement('div');
    linesCard.className = 'rounded-2xl bg-white/[0.06] border border-white/10 p-4 sm:p-5 flex flex-col gap-3';

    const lh = document.createElement('p');
    lh.className = 'text-[11px] font-extrabold uppercase tracking-wider text-white/55';
    lh.textContent = 'Arti Bait-Bait Kunci';
    linesCard.appendChild(lh);

    meaning.keyLines.forEach((item, idx) => {
      const row = document.createElement('div');
      row.className =
        (idx > 0 ? 'pt-3 border-t border-white/10 ' : '') + 'flex flex-col gap-1.5';

      const quoteEl = document.createElement('p');
      quoteEl.className = 'text-sm sm:text-base font-extrabold text-white leading-snug';
      quoteEl.textContent = `"${item.lyric}"`;

      const expEl = document.createElement('p');
      expEl.className = 'text-xs sm:text-sm text-white/75 leading-relaxed';
      expEl.textContent = item.explanation;

      row.append(quoteEl, expEl);

      const matchedTime = findMatchedLyricTime(item.lyric, syncedLines);
      if (matchedTime !== null && typeof onJumpToTime === 'function') {
        const jumpBtn = document.createElement('button');
        jumpBtn.type = 'button';
        jumpBtn.className =
          'self-start mt-0.5 inline-flex items-center gap-1.5 text-[11px] font-extrabold text-emerald-300 hover:text-emerald-200 cursor-pointer';
        jumpBtn.appendChild(createIcon('play', 11));
        const jt = document.createElement('span');
        jt.textContent = `Putar bagian ini (${formatLyricClock(matchedTime)})`;
        jumpBtn.appendChild(jt);
        jumpBtn.addEventListener('click', () => onJumpToTime(matchedTime));
        row.appendChild(jumpBtn);
      }

      linesCard.appendChild(row);
    });

    root.appendChild(linesCard);
  }

  container.appendChild(root);
}
