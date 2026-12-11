import { createIcon } from './icons.js';
import {
  ApiError,
  fetchJson,
  fetchJsonPost,
  fetchBlob,
  getSetting,
  normalizeInputUrl,
  formatHumanFileSize,
  formatStatNumber,
  parseTroveTikTokResponse,
  parseRandomImageResponse,
  parseRandomAnimeResponse,
  parseMediaResponse,
  parseInstagramResponse,
  parseMediafireResponse,
  parseBypassResponse,
} from './api.js';
import { createDropdown } from './dropdown.js';
import { removeImageBackground } from './bg-remover.js';
import { getCategoryById, getToolById } from './tools-config.js';
import { renderBmkgTool } from './info/bmkg.js';
import { renderCuacaTool } from './info/cuaca.js';
import { renderWhatsappTool } from './info/whatsapp.js';
import { renderDetikTool } from './info/detik.js';
import { renderBeritaIndonesiaTool } from './info/berita.js';
import { renderRandomFactsTool } from './info/facts.js';
import { renderIpPhoneOsintTool } from './osint/ip-phone.js';
import { renderScreenshotXmlTool } from './editing/screenshot-xml.js';
import { renderPinterestTool } from './downloader/pinterest.js';
import { renderPasswordGeneratorTool } from './tools/password-generator.js';
import { renderQuoteMakerTool } from './editing/quote-maker.js';
import { renderWindowsQuotesTool } from './editing/windows-quotes.js';
import { renderYtPlayTool } from './ytplay/index.js';
import { renderEarthquakeV2Tool } from './earthquake-v2/index.js';
import { renderWorldGeographyTool } from './world-geography/index.js';
import { renderWikiscopeTool } from './wikiscope/index.js';
import { renderBioscopeTool } from './bioscope/index.js';
import { renderSolarSystemTool } from './solar-system/index.js';
import { renderRoadmapTool } from './roadmap/index.js';
import { makeImagePinInteractive, openPinDetailModal } from './components/pin-viewer.js';

const HISTORY_PREFIX = 'trove-history-';
const MAX_HISTORY_ITEMS = 3;

function saveHistory(toolId, value) {
  if (!value) return;
  try {
    const key = `${HISTORY_PREFIX}${toolId}`;
    const existing = JSON.parse(localStorage.getItem(key) || '[]');
    const list = Array.isArray(existing) ? existing.filter((i) => i !== value) : [];
    list.unshift(value);
    localStorage.setItem(key, JSON.stringify(list.slice(0, MAX_HISTORY_ITEMS)));
  } catch {
    // abaikan
  }
}

function loadHistory(toolId) {
  try {
    const key = `${HISTORY_PREFIX}${toolId}`;
    const parsed = JSON.parse(localStorage.getItem(key) || '[]');
    return Array.isArray(parsed) ? parsed.filter((v) => typeof v === 'string') : [];
  } catch {
    return [];
  }
}

function createLoadingSkeleton(labelText = 'Sedang memproses permintaan...', showProgress = false) {
  const wrap = document.createElement('div');
  wrap.className = 'trove-surface rounded-2xl p-5 sm:p-6 trove-fade-in';
  wrap.setAttribute('role', 'status');
  wrap.setAttribute('aria-live', 'polite');

  const header = document.createElement('div');
  header.className = 'flex items-center gap-3 mb-4';

  const spinnerBox = document.createElement('div');
  spinnerBox.className = 'trove-icon-square accent-yellow';
  spinnerBox.appendChild(createIcon('loader', 22, 'trove-spin'));

  const textWrap = document.createElement('div');
  textWrap.className = 'min-w-0 flex-1';
  const title = document.createElement('p');
  title.className = 'font-bold text-base';
  title.textContent = labelText;
  const sub = document.createElement('p');
  sub.className = 'text-sm text-[var(--text-secondary)]';
  sub.textContent = 'Mohon tunggu sebentar, proses sedang berjalan.';
  textWrap.append(title, sub);
  header.append(spinnerBox, textWrap);

  wrap.appendChild(header);

  let progressBarFill = null;
  if (showProgress) {
    const barTrack = document.createElement('div');
    barTrack.className =
      'w-full h-3 rounded-full border-2 border-[var(--border-ink)] bg-[var(--bg-surface-muted)] overflow-hidden mb-4';
    progressBarFill = document.createElement('div');
    progressBarFill.className = 'h-full bg-[var(--pop-yellow)] transition-all duration-200';
    progressBarFill.style.width = '12%';
    barTrack.appendChild(progressBarFill);
    wrap.appendChild(barTrack);
  }

  const grid = document.createElement('div');
  grid.className = 'grid grid-cols-1 sm:grid-cols-2 gap-4';

  const box1 = document.createElement('div');
  box1.className = 'trove-skeleton rounded-xl border-2 border-[var(--border-ink)] h-44 w-full';
  const box2 = document.createElement('div');
  box2.className = 'trove-skeleton rounded-xl border-2 border-[var(--border-ink)] h-44 w-full';
  grid.append(box1, box2);
  wrap.appendChild(grid);

  wrap.updateProgress = (stage, percent) => {
    if (stage) sub.textContent = `${stage} (${percent}%)`;
    if (progressBarFill) progressBarFill.style.width = `${Math.max(8, percent)}%`;
  };

  return wrap;
}

/**
 * Area Debug yang bisa dibuka-tutup pada setiap halaman tool.
 */
function createDebugAccordion(rawData, openByDefault = false, showToast) {
  const details = document.createElement('details');
  details.className =
    'mt-5 rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-surface-muted)] overflow-hidden';
  if (openByDefault) details.open = true;

  const summary = document.createElement('summary');
  summary.className =
    'flex items-center justify-between gap-3 px-4 py-3 cursor-pointer font-bold text-sm select-none list-none hover:bg-[var(--bg-surface)] transition-colors';

  const left = document.createElement('span');
  left.className = 'inline-flex items-center gap-2';
  left.appendChild(createIcon('code', 16));
  const label = document.createElement('span');
  label.textContent = 'Lihat Raw JSON';
  left.appendChild(label);

  summary.append(left, createIcon('chevronDown', 18));

  const body = document.createElement('div');
  body.className = 'border-t-2 border-[var(--border-ink)] p-4 bg-[var(--bg-surface)]';

  const toolbar = document.createElement('div');
  toolbar.className = 'flex items-center justify-between gap-2 mb-2 flex-wrap';
  const hint = document.createElement('span');
  hint.className = 'text-xs text-[var(--text-secondary)]';
  hint.textContent = 'Informasi teknis atau respons mentah dari proses.';

  const formatted =
    typeof rawData === 'string'
      ? rawData
      : JSON.stringify(rawData ?? { info: 'Belum ada data respons.' }, null, 2);

  const copyBtn = document.createElement('button');
  copyBtn.type = 'button';
  copyBtn.className =
    'inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold border-2 border-[var(--border-ink)] rounded-lg bg-[var(--bg-surface-muted)] hover:bg-[var(--pop-yellow)] hover:text-[#111111] transition-colors cursor-pointer';
  copyBtn.appendChild(createIcon('copy', 14));
  const copyTxt = document.createElement('span');
  copyTxt.textContent = 'Salin Raw';
  copyBtn.appendChild(copyTxt);

  copyBtn.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(formatted);
      showToast?.('Data debug disalin ke clipboard');
    } catch {
      showToast?.('Gagal menyalin data debug');
    }
  });

  toolbar.append(hint, copyBtn);

  const pre = document.createElement('pre');
  pre.className =
    'font-mono text-xs leading-relaxed overflow-x-auto max-h-72 p-3 rounded-lg border border-[var(--border-ink)]/30 bg-[var(--bg-canvas)] text-[var(--text-primary)]';
  pre.textContent = formatted;

  body.append(toolbar, pre);
  details.append(summary, body);
  return details;
}

function createErrorBox(message, rawData = null, showToast, actionBtn = null) {
  const box = document.createElement('div');
  box.className =
    'rounded-2xl border-2 border-[var(--state-error-border)] bg-[var(--state-error-bg)] text-[var(--state-error-text)] p-5 trove-fade-in';
  box.setAttribute('role', 'alert');

  const row = document.createElement('div');
  row.className = 'flex items-start gap-3';

  const iconWrap = document.createElement('div');
  iconWrap.className = 'mt-0.5 shrink-0';
  iconWrap.appendChild(createIcon('alert', 22));

  const content = document.createElement('div');
  content.className = 'flex-1 min-w-0';

  const heading = document.createElement('h3');
  heading.className = 'font-extrabold text-base mb-1';
  heading.textContent = 'Permintaan tidak dapat diproses';

  const desc = document.createElement('p');
  desc.className = 'text-sm leading-relaxed';
  desc.textContent = message;

  content.append(heading, desc);
  if (actionBtn) {
    const actionWrap = document.createElement('div');
    actionWrap.className = 'mt-3';
    actionWrap.appendChild(actionBtn);
    content.appendChild(actionWrap);
  }
  row.append(iconWrap, content);
  box.appendChild(row);

  if (rawData) {
    box.appendChild(createDebugAccordion(rawData, true, showToast));
  }

  return box;
}

function createStatusBadgeEl(statusBadge) {
  if (!statusBadge) return null;
  const badge = document.createElement('span');
  const styleMap = {
    Siap: 'bg-[#dcfce7] text-[#14532d]',
    'Butuh Key': 'bg-[#fef08a] text-[#111111]',
    Lokal: 'bg-[#93c5fd] text-[#111111]',
    'Sebagian Lokal': 'bg-[#bae6fd] text-[#111111]',
    '⚡ Powered by Trove API':
      'bg-[var(--pop-yellow)] text-[#111111] shadow-[2px_2px_0_0_var(--shadow-ink)]',
    '⚡ Trove · Nexa':
      'bg-[var(--pop-yellow)] text-[#111111] shadow-[2px_2px_0_0_var(--shadow-ink)]',
  };
  badge.className = `inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg border-2 border-[var(--border-ink)] text-[11px] font-extrabold whitespace-nowrap ${
    styleMap[statusBadge] || 'bg-[var(--bg-surface-muted)] text-[var(--text-primary)]'
  }`;
  badge.textContent = statusBadge;
  return badge;
}

/* ==========================================================================
   Renderer Hasil per Tipe Tool
   ========================================================================== */

async function triggerFileDownload(url, filename, showToast) {
  const safeName = filename || 'trove-download';
  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error('HTTP error');
    const blob = await res.blob();
    const objUrl = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = objUrl;
    a.download = safeName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(objUrl), 5000);
    showToast?.(`Mengunduh ${safeName}`);
  } catch {
    const a = document.createElement('a');
    a.href = url;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    a.setAttribute('download', safeName);
    document.body.appendChild(a);
    a.click();
    a.remove();
    showToast?.('Membuka unduhan di tab baru...');
  }
}

function renderTroveTikTokResult(rawJson, showToast, sourceKey = 'trove') {
  const parsed = parseTroveTikTokResponse(rawJson, sourceKey);

  if (!parsed.success || !parsed.data) {
    return createErrorBox(
      'Gagal mengambil data. Pastikan link TikTok valid atau coba lagi nanti.',
      rawJson,
      showToast
    );
  }

  const d = parsed.data;
  const wrapper = document.createElement('div');
  wrapper.className = 'flex flex-col gap-5 trove-fade-in';

  const card = document.createElement('div');
  card.className = 'trove-surface rounded-2xl p-5 sm:p-6 flex flex-col gap-5';

  // 1. HEADER: Cover Image (kiri) + Username & Caption (kanan)
  const header = document.createElement('div');
  header.className = 'flex flex-col sm:flex-row gap-4 items-start';

  if (d.cover) {
    const coverBox = document.createElement('div');
    coverBox.className =
      'w-28 sm:w-32 aspect-[3/4] rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-surface-muted)] overflow-hidden shrink-0 flex items-center justify-center shadow-[3px_3px_0_0_var(--shadow-ink)]';
    const coverImg = document.createElement('img');
    coverImg.src = d.cover;
    coverImg.alt = d.title || 'Cover video TikTok';
    coverImg.referrerPolicy = 'no-referrer';
    coverImg.className = 'w-full h-full object-cover block';
    coverImg.addEventListener('error', () => {
      coverBox.innerHTML = '';
      coverBox.appendChild(createIcon('video', 28, 'text-[var(--text-muted)]'));
    });
    coverBox.appendChild(coverImg);
    header.appendChild(coverBox);
  }

  const headerInfo = document.createElement('div');
  headerInfo.className = 'min-w-0 flex-1 flex flex-col gap-2';

  const metaRow = document.createElement('div');
  metaRow.className = 'flex flex-wrap items-center gap-2';

  if (d.author) {
    const cleanAuthor = d.author.startsWith('@') ? d.author : `@${d.author}`;
    const authorEl = document.createElement('h2');
    authorEl.className = 'text-base sm:text-lg font-extrabold text-[var(--text-primary)] break-words';
    authorEl.textContent = cleanAuthor;
    metaRow.appendChild(authorEl);
  }

  const sourceTag = document.createElement('span');
  sourceTag.className =
    'px-2 py-0.5 rounded-md border border-[var(--border-ink)] bg-[var(--bg-surface-muted)] text-[11px] font-bold text-[var(--text-secondary)]';
  sourceTag.textContent = sourceKey === 'nexa' ? 'Sumber: By nexa' : 'Sumber: Trove API';
  metaRow.appendChild(sourceTag);
  headerInfo.appendChild(metaRow);

  if (d.title) {
    const captionEl = document.createElement('p');
    captionEl.className =
      'text-sm text-[var(--text-secondary)] leading-relaxed break-words line-clamp-3';
    captionEl.textContent = d.title;
    headerInfo.appendChild(captionEl);

    if (d.title.length > 120 || d.title.includes('\n')) {
      let expanded = false;
      const toggleBtn = document.createElement('button');
      toggleBtn.type = 'button';
      toggleBtn.className =
        'self-start text-xs font-extrabold text-[var(--text-primary)] underline cursor-pointer py-0.5';
      toggleBtn.textContent = 'Baca Selengkapnya';
      toggleBtn.addEventListener('click', () => {
        expanded = !expanded;
        captionEl.classList.toggle('line-clamp-3', !expanded);
        toggleBtn.textContent = expanded ? 'Tutup' : 'Baca Selengkapnya';
      });
      headerInfo.appendChild(toggleBtn);
    }
  } else {
    const fallbackTitle = document.createElement('p');
    fallbackTitle.className = 'text-sm text-[var(--text-secondary)]';
    fallbackTitle.textContent =
      d.slides.length > 0
        ? `Postingan slide TikTok (${d.slides.length} gambar) siap dilihat dan diunduh.`
        : 'Video TikTok siap ditonton dan diunduh tanpa watermark.';
    headerInfo.appendChild(fallbackTitle);
  }

  header.appendChild(headerInfo);
  card.appendChild(header);

  // 2. PRATINJAU VIDEO LANGSUNG (jika berbentuk video)
  const videoOptions = [];
  if (d.videoHd) {
    videoOptions.push({ key: 'hd', label: 'Kualitas HD (No Watermark)', url: d.videoHd });
  }
  if (d.videoNoWatermark) {
    videoOptions.push({
      key: 'nowm',
      label: d.videoHd ? 'Standar (No Watermark)' : 'Video No Watermark',
      url: d.videoNoWatermark,
    });
  }
  if (d.videoWatermark && videoOptions.length === 0) {
    videoOptions.push({ key: 'wm', label: 'Video (Dengan Watermark)', url: d.videoWatermark });
  }

  if (videoOptions.length > 0) {
    const previewWrap = document.createElement('div');
    previewWrap.className =
      'rounded-xl border-2 border-[var(--border-ink)] bg-[#0f0f12] overflow-hidden';

    const previewVideo = document.createElement('video');
    previewVideo.controls = true;
    previewVideo.playsInline = true;
    previewVideo.preload = 'metadata';
    previewVideo.className = 'w-full max-h-[420px] object-contain mx-auto block';
    previewVideo.src = videoOptions[0].url;
    if (d.cover) previewVideo.poster = d.cover;

    const previewErr = document.createElement('p');
    previewErr.className = 'hidden px-4 py-3 text-xs text-white/80 text-center';
    previewErr.textContent =
      'Pratinjau video tidak dapat diputar langsung oleh browser. Gunakan tombol Download Video di bawah.';
    previewVideo.addEventListener('error', () => previewErr.classList.remove('hidden'));

    previewWrap.append(previewVideo, previewErr);
    card.appendChild(previewWrap);
  }

  // 3. GALERI & PILIH SLIDE (jika postingan slide/foto carousel)
  if (d.slides.length > 0) {
    const slideSection = document.createElement('div');
    slideSection.className = 'flex flex-col gap-3';

    const selectedIndices = new Set(d.slides.map((_, i) => i));

    const slideToolbar = document.createElement('div');
    slideToolbar.className =
      'flex flex-wrap items-center justify-between gap-2.5 p-3 rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-surface-muted)]';

    const slideMeta = document.createElement('div');
    slideMeta.className = 'flex items-center gap-2 text-xs sm:text-sm font-extrabold';
    slideMeta.appendChild(createIcon('image', 16));
    const slideTitleTxt = document.createElement('span');
    slideMeta.appendChild(slideTitleTxt);

    const slideActions = document.createElement('div');
    slideActions.className = 'flex flex-wrap items-center gap-2';

    const toggleAllBtn = document.createElement('button');
    toggleAllBtn.type = 'button';
    toggleAllBtn.className = 'trove-btn trove-btn-secondary !min-h-[38px] !px-3 text-xs';

    const dlSelectedBtn = document.createElement('button');
    dlSelectedBtn.type = 'button';
    dlSelectedBtn.className = 'trove-btn trove-btn-primary !min-h-[38px] !px-3.5 text-xs';
    dlSelectedBtn.appendChild(createIcon('download', 15));
    const dlSelectedTxt = document.createElement('span');
    dlSelectedBtn.appendChild(dlSelectedTxt);

    slideActions.append(toggleAllBtn, dlSelectedBtn);
    slideToolbar.append(slideMeta, slideActions);

    const slideGrid = document.createElement('div');
    slideGrid.className = 'grid grid-cols-2 sm:grid-cols-3 gap-3';

    const checkboxes = [];
    const cardBoxes = [];

    const syncSlideUI = () => {
      const count = selectedIndices.size;
      slideTitleTxt.textContent = `${d.slides.length} Slide · ${count} dipilih`;
      toggleAllBtn.textContent = count === d.slides.length ? 'Batal Pilih' : 'Pilih Semua';
      dlSelectedTxt.textContent = count > 0 ? `Download ${count} Slide` : 'Pilih Slide Dulu';
      dlSelectedBtn.disabled = count === 0;
      cardBoxes.forEach((box, idx) => {
        const active = selectedIndices.has(idx);
        box.classList.toggle('ring-2', active);
        box.classList.toggle('ring-[var(--pop-yellow)]', active);
      });
    };

    d.slides.forEach((slideUrl, idx) => {
      const itemCard = document.createElement('div');
      itemCard.className =
        'rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-canvas)] overflow-hidden flex flex-col transition-all';

      const imgWrap = document.createElement('div');
      imgWrap.className =
        'aspect-[3/4] bg-[var(--bg-surface-muted)] overflow-hidden cursor-pointer relative';
      const img = document.createElement('img');
      img.src = slideUrl;
      img.alt = `Slide TikTok #${idx + 1}`;
      img.referrerPolicy = 'no-referrer';
      img.loading = 'lazy';
      img.className = 'w-full h-full object-cover block';
      imgWrap.appendChild(img);

      const foot = document.createElement('div');
      foot.className =
        'p-2 border-t-2 border-[var(--border-ink)] flex items-center justify-between gap-2 bg-[var(--bg-surface)]';

      const cbLabel = document.createElement('label');
      cbLabel.className = 'inline-flex items-center gap-1.5 text-xs font-extrabold cursor-pointer select-none';
      const cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.checked = true;
      cb.className = 'w-4 h-4 accent-[#111111] dark:accent-[#FFD014] cursor-pointer';
      const cbSpan = document.createElement('span');
      cbSpan.textContent = `Slide ${idx + 1}`;
      cbLabel.append(cb, cbSpan);

      const singleDlBtn = document.createElement('button');
      singleDlBtn.type = 'button';
      singleDlBtn.className =
        'p-1.5 rounded-lg border border-[var(--border-ink)] bg-[var(--bg-surface-muted)] hover:bg-[var(--pop-yellow)] hover:text-[#111111] cursor-pointer transition-colors';
      singleDlBtn.title = `Download Slide ${idx + 1}`;
      singleDlBtn.setAttribute('aria-label', `Download Slide ${idx + 1}`);
      singleDlBtn.appendChild(createIcon('download', 14));
      singleDlBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        triggerFileDownload(slideUrl, `tiktok-slide-${idx + 1}.jpg`, showToast);
      });

      const toggleItem = (checked) => {
        if (checked) selectedIndices.add(idx);
        else selectedIndices.delete(idx);
        cb.checked = checked;
        syncSlideUI();
      };

      cb.addEventListener('change', () => toggleItem(cb.checked));
      imgWrap.addEventListener('click', () => {
        const slideItems = d.slides.map((sUrl, sIdx) => ({
          id: `tiktok-slide-${sIdx}-${sUrl}`,
          title: `${d.title || 'Slide TikTok'} #${sIdx + 1}`,
          image_url: sUrl,
          original_url: sUrl,
          author: d.author || 'TikTok',
        }));
        openPinDetailModal({
          item: slideItems[idx],
          relatedItems: slideItems,
          searchQuery: d.author || 'tiktok aesthetic',
          showToast,
        });
      });

      checkboxes.push(cb);
      cardBoxes.push(itemCard);
      foot.append(cbLabel, singleDlBtn);
      itemCard.append(imgWrap, foot);
      slideGrid.appendChild(itemCard);
    });

    toggleAllBtn.addEventListener('click', () => {
      const selectAll = selectedIndices.size !== d.slides.length;
      d.slides.forEach((_, idx) => {
        if (selectAll) selectedIndices.add(idx);
        else selectedIndices.delete(idx);
        checkboxes[idx].checked = selectAll;
      });
      syncSlideUI();
    });

    dlSelectedBtn.addEventListener('click', async () => {
      const picked = Array.from(selectedIndices).sort((a, b) => a - b);
      if (picked.length === 0) return;
      showToast(`Menyiapkan unduhan ${picked.length} slide...`);
      for (const idx of picked) {
        await triggerFileDownload(d.slides[idx], `tiktok-slide-${idx + 1}.jpg`);
      }
    });

    syncSlideUI();
    slideSection.append(slideToolbar, slideGrid);
    card.appendChild(slideSection);
  }

  // 4. BARIS STATISTIK
  const statsBar = document.createElement('div');
  statsBar.className =
    'grid grid-cols-2 sm:grid-cols-4 gap-3 px-4 py-3 rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-surface-muted)] tabular-nums';

  [
    { icon: 'play', label: 'Putar', val: d.stats.plays },
    { icon: 'heart', label: 'Likes', val: d.stats.likes },
    { icon: 'messageCircle', label: 'Comments', val: d.stats.comments },
    { icon: 'share', label: 'Shares', val: d.stats.shares },
  ].forEach((st) => {
    const cell = document.createElement('div');
    cell.className = 'flex items-center gap-2 min-w-0';
    cell.appendChild(createIcon(st.icon, 16, 'shrink-0 text-[var(--text-secondary)]'));
    const txtWrap = document.createElement('div');
    txtWrap.className = 'min-w-0';
    const numEl = document.createElement('p');
    numEl.className = 'text-sm font-extrabold text-[var(--text-primary)] truncate';
    numEl.textContent = formatStatNumber(st.val ?? 0);
    const lblEl = document.createElement('p');
    lblEl.className = 'text-[11px] font-semibold text-[var(--text-muted)]';
    lblEl.textContent = st.label;
    txtWrap.append(numEl, lblEl);
    cell.appendChild(txtWrap);
    statsBar.appendChild(cell);
  });

  card.appendChild(statsBar);

  // 5. INFORMASI MUSIK
  if (d.musicUrl) {
    const musicBar = document.createElement('a');
    musicBar.href = d.musicUrl;
    musicBar.target = '_blank';
    musicBar.rel = 'noopener noreferrer';
    musicBar.setAttribute('download', '');
    musicBar.className =
      'flex items-center justify-between gap-3 px-4 py-3 rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-surface-muted)] transition-colors text-xs sm:text-sm font-bold';

    const mLeft = document.createElement('span');
    mLeft.className = 'inline-flex items-center gap-2 min-w-0';
    mLeft.appendChild(createIcon('music', 16, 'shrink-0'));
    const mTxt = document.createElement('span');
    mTxt.className = 'truncate';
    mTxt.textContent = 'Musik Asli — Download Audio (MP3)';
    mLeft.appendChild(mTxt);

    musicBar.append(mLeft, createIcon('download', 16, 'shrink-0'));
    card.appendChild(musicBar);
  }

  // 6. TOMBOL AKSI UTAMA + CARD DOWNLOAD VIDEO (dengan opsi HD)
  const actionRow = document.createElement('div');
  actionRow.className = 'flex flex-col sm:flex-row items-stretch gap-3';

  const videoDownloadSlot = document.createElement('div');

  if (videoOptions.length > 0) {
    let activeVideoOpt = videoOptions[0];

    const openDlCardBtn = document.createElement('button');
    openDlCardBtn.type = 'button';
    openDlCardBtn.className =
      'trove-btn trove-btn-primary flex-1 justify-center min-h-[48px] text-sm sm:text-base';
    openDlCardBtn.appendChild(createIcon('download', 18));
    const vTxt = document.createElement('span');
    vTxt.textContent = d.videoHd ? 'Download Video (HD / No Watermark)' : 'Download Video';
    openDlCardBtn.appendChild(vTxt);

    const renderDedicatedVideoCard = () => {
      videoDownloadSlot.innerHTML = '';

      const dlCard = document.createElement('div');
      dlCard.className =
        'trove-surface rounded-2xl p-5 sm:p-6 trove-fade-in flex flex-col gap-4';

      const dlHead = document.createElement('div');
      dlHead.className = 'flex flex-wrap items-center justify-between gap-3';

      const dlTitleWrap = document.createElement('div');
      dlTitleWrap.className = 'flex items-center gap-2';
      dlTitleWrap.appendChild(createIcon('video', 18));
      const dlHeading = document.createElement('h3');
      dlHeading.className = 'text-base sm:text-lg font-extrabold';
      dlHeading.textContent = 'Video Siap Diunduh';
      dlTitleWrap.appendChild(dlHeading);
      dlHead.appendChild(dlTitleWrap);

      if (videoOptions.length > 1) {
        const qualityDropdown = createDropdown({
          ariaLabel: 'Pilih kualitas video',
          className: 'w-full sm:w-64',
          menuAlign: 'right',
          value: '0',
          options: videoOptions.map((opt, idx) => ({
            value: String(idx),
            label: opt.label,
            icon: 'video',
          })),
          onChange: (val) => {
            activeVideoOpt = videoOptions[Number(val)] || videoOptions[0];
            dlPlayer.src = activeVideoOpt.url;
            dlNowTxt.textContent = `Download ${activeVideoOpt.label}`;
          },
        });
        dlHead.appendChild(qualityDropdown);
      } else {
        const qBadge = document.createElement('span');
        qBadge.className =
          'px-2.5 py-1 rounded-lg border-2 border-[var(--border-ink)] bg-[var(--pop-yellow)] text-[#111111] text-xs font-extrabold';
        qBadge.textContent = activeVideoOpt.label;
        dlHead.appendChild(qBadge);
      }

      const dlPlayerFrame = document.createElement('div');
      dlPlayerFrame.className =
        'rounded-xl border-2 border-[var(--border-ink)] bg-[#0f0f12] overflow-hidden';
      const dlPlayer = document.createElement('video');
      dlPlayer.controls = true;
      dlPlayer.playsInline = true;
      dlPlayer.preload = 'metadata';
      dlPlayer.className = 'w-full max-h-[440px] object-contain mx-auto block';
      dlPlayer.src = activeVideoOpt.url;
      if (d.cover) dlPlayer.poster = d.cover;
      dlPlayerFrame.appendChild(dlPlayer);

      const dlActionsRow = document.createElement('div');
      dlActionsRow.className = 'flex items-stretch gap-2.5';

      const dlNowBtn = document.createElement('button');
      dlNowBtn.type = 'button';
      dlNowBtn.className = 'trove-btn trove-btn-primary flex-1 justify-center min-h-[48px]';
      dlNowBtn.appendChild(createIcon('download', 18));
      const dlNowTxt = document.createElement('span');
      dlNowTxt.textContent = `Download ${activeVideoOpt.label}`;
      dlNowBtn.appendChild(dlNowTxt);
      dlNowBtn.addEventListener('click', () => {
        triggerFileDownload(
          activeVideoOpt.url,
          `tiktok-${activeVideoOpt.key}.mp4`,
          showToast
        );
      });

      const copyVideoBtn = document.createElement('button');
      copyVideoBtn.type = 'button';
      copyVideoBtn.className = 'trove-icon-btn shrink-0';
      copyVideoBtn.setAttribute('aria-label', 'Salin link video');
      copyVideoBtn.appendChild(createIcon('copy', 18));
      copyVideoBtn.addEventListener('click', async () => {
        try {
          await navigator.clipboard.writeText(activeVideoOpt.url);
          showToast('Tautan video disalin');
        } catch {
          showToast('Gagal menyalin tautan');
        }
      });

      dlActionsRow.append(dlNowBtn, copyVideoBtn);
      dlCard.append(dlHead, dlPlayerFrame, dlActionsRow);
      videoDownloadSlot.appendChild(dlCard);
      dlCard.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    };

    openDlCardBtn.addEventListener('click', renderDedicatedVideoCard);
    actionRow.appendChild(openDlCardBtn);
  }

  if (d.cover) {
    const dlCoverBtn = document.createElement('button');
    dlCoverBtn.type = 'button';
    dlCoverBtn.className = 'trove-btn trove-btn-secondary justify-center min-h-[48px] px-5';
    dlCoverBtn.appendChild(createIcon('image', 18));
    const cTxt = document.createElement('span');
    cTxt.textContent = 'Download Cover';
    dlCoverBtn.appendChild(cTxt);
    dlCoverBtn.addEventListener('click', () => {
      triggerFileDownload(d.cover, 'tiktok-cover.jpg', showToast);
    });
    actionRow.appendChild(dlCoverBtn);
  }

  if (actionRow.children.length > 0) {
    card.appendChild(actionRow);
  }

  card.appendChild(createDebugAccordion(rawJson, false, showToast));
  wrapper.append(card, videoDownloadSlot);
  return wrapper;
}

function renderMediaResult(rawJson, tool, showToast, sourceKey = '') {
  const result = parseMediaResponse(rawJson, tool.id);

  if (result.mediaItems.length === 0) {
    return createErrorBox(
      'Tidak ada tautan media yang berhasil diurai dari respons API. Periksa data mentah di bawah.',
      rawJson,
      showToast
    );
  }

  const container = document.createElement('div');
  container.className = 'trove-surface rounded-2xl p-5 sm:p-6 trove-fade-in';

  const grid = document.createElement('div');
  grid.className = 'grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] gap-6 items-start';

  const previewCol = document.createElement('div');
  previewCol.className = 'flex flex-col gap-3';

  const videoItem = result.mediaItems.find((m) => m.type === 'video');
  const imageItems = result.mediaItems.filter((m) => m.type === 'image');
  const audioItem = result.mediaItems.find((m) => m.type === 'audio');

  if (videoItem) {
    const frame = document.createElement('div');
    frame.className = 'rounded-xl border-2 border-[var(--border-ink)] bg-[#0f0f12] overflow-hidden';

    const video = document.createElement('video');
    video.controls = true;
    video.playsInline = true;
    video.preload = 'metadata';
    video.className = 'w-full max-h-[420px] object-contain mx-auto block';
    video.src = videoItem.url;
    if (result.thumbnail) video.poster = result.thumbnail;

    const note = document.createElement('p');
    note.className = 'hidden px-4 py-3 text-xs text-white/80 text-center';
    note.textContent =
      'Pratinjau video tidak dapat diputar langsung. Gunakan tombol unduh di samping.';
    video.addEventListener('error', () => note.classList.remove('hidden'));

    frame.append(video, note);
    previewCol.appendChild(frame);
  } else if (imageItems.length > 0) {
    const wrap = document.createElement('div');
    wrap.className =
      'rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-surface-muted)] overflow-hidden';

    const img = document.createElement('img');
    img.src = imageItems[0].url;
    img.alt = result.title || 'Pratinjau gambar';
    img.referrerPolicy = 'no-referrer';
    img.className = 'w-full max-h-[420px] object-contain mx-auto block cursor-zoom-in';
    img.title = 'Klik untuk melihat detail & opsi (gaya Pinterest)';
    const mediaPinList = imageItems.map((mItem, mIdx) => ({
      id: `media-${mIdx}-${mItem.url}`,
      title: result.title || `Gambar #${mIdx + 1}`,
      image_url: mItem.url,
      original_url: mItem.url,
      author: result.username || result.author || tool.nama,
    }));
    img.addEventListener('click', (e) => {
      e.stopPropagation();
      const activePin =
        mediaPinList.find((p) => p.image_url === img.src) || mediaPinList[0];
      openPinDetailModal({
        item: activePin,
        relatedItems: mediaPinList,
        searchQuery: result.title || tool.nama,
        showToast,
      });
    });
    wrap.appendChild(img);
    previewCol.appendChild(wrap);

    if (imageItems.length > 1) {
      const slideDropdown = createDropdown({
        ariaLabel: 'Pilih pratinjau slide gambar',
        className: 'w-full',
        value: imageItems[0].url,
        options: imageItems.map((item, idx) => ({
          value: item.url,
          label: `Pratinjau Gambar #${idx + 1}`,
          icon: 'image',
        })),
        onChange: (val) => {
          img.src = val;
        },
      });
      previewCol.appendChild(slideDropdown);
    }
  } else if (audioItem) {
    const audioBox = document.createElement('div');
    audioBox.className =
      'rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-surface-muted)] p-5 flex flex-col gap-3';
    const audio = document.createElement('audio');
    audio.controls = true;
    audio.src = audioItem.url;
    audio.className = 'w-full';
    audioBox.appendChild(audio);
    previewCol.appendChild(audioBox);
  }

  const infoCol = document.createElement('div');
  infoCol.className = 'flex flex-col gap-4 min-w-0';

  if (result.thumbnail || result.username || result.author) {
    const profileRow = document.createElement('div');
    profileRow.className = 'flex items-center gap-3';

    if (result.thumbnail) {
      const thumbBox = document.createElement('div');
      thumbBox.className =
        'w-14 h-14 rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-surface-muted)] overflow-hidden shrink-0';
      const thumbImg = document.createElement('img');
      thumbImg.src = result.thumbnail;
      thumbImg.alt = result.title || 'Cover media';
      thumbImg.referrerPolicy = 'no-referrer';
      thumbImg.className = 'w-full h-full object-cover block';
      thumbImg.addEventListener('error', () => thumbBox.remove());
      thumbBox.appendChild(thumbImg);
      profileRow.appendChild(thumbBox);
    }

    const authorCol = document.createElement('div');
    authorCol.className = 'min-w-0 flex-1';

    const cleanHandle = (result.username || result.author || '').replace(/^@/, '');
    if (cleanHandle) {
      const authorEl = document.createElement('p');
      authorEl.className = 'text-sm sm:text-base font-extrabold text-[var(--text-primary)] truncate';
      authorEl.textContent = `@${cleanHandle}`;
      authorCol.appendChild(authorEl);
    }

    const metaLine = document.createElement('p');
    metaLine.className = 'text-xs font-semibold text-[var(--text-secondary)]';
    const metaParts = [];
    if (tool.id === 'instagram-downloader') {
      metaParts.push(sourceKey === 'nexa' ? 'Versi Nexa' : 'Versi Trove');
    }
    metaParts.push(`${result.mediaItems.length} media tersedia`);
    metaLine.textContent = metaParts.join(' · ');
    authorCol.appendChild(metaLine);

    profileRow.appendChild(authorCol);
    infoCol.appendChild(profileRow);
  } else {
    const metaLine = document.createElement('p');
    metaLine.className = 'text-xs font-semibold text-[var(--text-secondary)]';
    const metaParts = [];
    if (tool.id === 'instagram-downloader') {
      metaParts.push(sourceKey === 'nexa' ? 'Versi Nexa' : 'Versi Trove');
    }
    metaParts.push(`${result.mediaItems.length} tautan ditemukan`);
    metaLine.textContent = metaParts.join(' · ');
    infoCol.appendChild(metaLine);
  }

  const titleEl = document.createElement('h2');
  titleEl.className = 'text-base sm:text-lg font-extrabold leading-snug break-words line-clamp-3';
  titleEl.textContent = result.title || 'Media siap diunduh';

  const actionControls = document.createElement('div');
  actionControls.className = 'flex flex-col gap-2.5';

  let activeItem = result.mediaItems[0];

  if (result.mediaItems.length > 1) {
    const mediaDropdown = createDropdown({
      ariaLabel: 'Pilih format atau berkas unduhan',
      className: 'w-full',
      value: '0',
      options: result.mediaItems.map((item, idx) => ({
        value: String(idx),
        label: `${idx + 1}. ${item.label}`,
        icon: item.type === 'audio' ? 'music' : item.type === 'image' ? 'image' : 'video',
      })),
      onChange: (val) => {
        activeItem = result.mediaItems[Number(val)] || result.mediaItems[0];
        syncDownloadTarget();
      },
    });
    actionControls.appendChild(mediaDropdown);
  }

  const btnRow = document.createElement('div');
  btnRow.className = 'flex items-stretch gap-2';

  const dl = document.createElement('a');
  dl.target = '_blank';
  dl.rel = 'noopener noreferrer';
  dl.setAttribute('download', '');
  dl.className = 'trove-btn trove-btn-primary flex-1 justify-between';

  const left = document.createElement('span');
  left.className = 'inline-flex items-center gap-2 min-w-0 truncate';
  left.appendChild(createIcon('download', 18));
  const lbl = document.createElement('span');
  lbl.className = 'truncate';
  left.appendChild(lbl);
  dl.append(left, createIcon('externalLink', 16));

  const copyBtn = document.createElement('button');
  copyBtn.type = 'button';
  copyBtn.className = 'trove-icon-btn shrink-0';
  copyBtn.setAttribute('aria-label', 'Salin tautan media');
  copyBtn.appendChild(createIcon('copy', 18));
  copyBtn.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(activeItem.url);
      showToast('Tautan disalin');
    } catch {
      showToast('Gagal menyalin');
    }
  });

  const syncDownloadTarget = () => {
    dl.href = activeItem.url;
    lbl.textContent =
      tool.id === 'instagram-downloader' && result.mediaItems.length === 1
        ? 'Download Media'
        : activeItem.label;
  };
  syncDownloadTarget();

  btnRow.append(dl, copyBtn);
  actionControls.appendChild(btnRow);

  const note = document.createElement('p');
  note.className = 'text-xs text-[var(--text-muted)]';
  note.textContent =
    'Catatan: Tautan CDN pihak ketiga dapat kedaluwarsa setelah beberapa menit.';

  infoCol.append(titleEl, actionControls, note);
  grid.append(previewCol, infoCol);
  container.append(grid, createDebugAccordion(rawJson, false, showToast));
  return container;
}

function renderInstagramResult(
  rawJson,
  tool,
  showToast,
  sourceKey = 'trove',
  originalInputUrl = ''
) {
  const parsed = parseInstagramResponse(rawJson, originalInputUrl);

  if (!parsed.success || parsed.mediaItems.length === 0) {
    return createErrorBox(
      'Tidak ada media Instagram yang berhasil diurai dari respons API. Pastikan akun bersifat publik atau coba ganti versi API.',
      rawJson,
      showToast
    );
  }

  const card = document.createElement('div');
  card.className = 'trove-surface rounded-2xl p-5 sm:p-6 trove-fade-in flex flex-col gap-5';

  let currentIndex = 0;
  const total = parsed.mediaItems.length;

  // 1. PREVIEW MEDIA UTAMA (Video / Foto)
  const previewFrame = document.createElement('div');
  previewFrame.className =
    'rounded-xl border-2 border-[var(--border-ink)] bg-[#0f0f12] overflow-hidden';

  const mediaStage = document.createElement('div');
  mediaStage.className = 'w-full flex items-center justify-center min-h-[220px]';
  previewFrame.appendChild(mediaStage);

  const renderActivePreview = () => {
    const item = parsed.mediaItems[currentIndex];
    mediaStage.innerHTML = '';

    if (item.type === 'video') {
      previewFrame.className =
        'rounded-xl border-2 border-[var(--border-ink)] bg-[#0f0f12] overflow-hidden';

      const video = document.createElement('video');
      video.controls = true;
      video.playsInline = true;
      video.preload = 'metadata';
      video.className = 'w-full max-h-[460px] object-contain mx-auto block';
      video.src = item.url;
      if (item.thumbnail) video.poster = item.thumbnail;

      const note = document.createElement('p');
      note.className = 'hidden px-4 py-3 text-xs text-white/80 text-center';
      note.textContent =
        'Pratinjau video tidak dapat diputar langsung oleh browser. Gunakan tombol Download Media di bawah.';
      video.addEventListener('error', () => note.classList.remove('hidden'));

      mediaStage.append(video, note);
    } else {
      previewFrame.className =
        'rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-surface-muted)] overflow-hidden';

      const img = document.createElement('img');
      img.src = item.url;
      img.alt = `Pratinjau Instagram ${currentIndex + 1}`;
      img.referrerPolicy = 'no-referrer';
      img.className = 'w-full max-h-[460px] object-contain mx-auto block';

      const igPhotoItems = parsed.mediaItems
        .filter((m) => m.type === 'image')
        .map((m, idx) => ({
          id: `ig-img-${idx}-${m.url}`,
          title: `Instagram Media #${idx + 1}`,
          image_url: m.url,
          original_url: originalInputUrl || m.url,
          author: parsed.source || 'Instagram',
        }));
      makeImagePinInteractive(
        img,
        {
          id: `ig-img-${currentIndex}-${item.url}`,
          title: `Instagram Media #${currentIndex + 1}`,
          image_url: item.url,
          original_url: originalInputUrl || item.url,
          author: parsed.source || 'Instagram',
        },
        { relatedItems: igPhotoItems, searchQuery: 'instagram aesthetic', showToast }
      );

      img.addEventListener('error', () => {
        mediaStage.innerHTML = '';
        const errTxt = document.createElement('p');
        errTxt.className = 'p-6 text-xs font-semibold text-[var(--text-secondary)] text-center';
        errTxt.textContent =
          'Pratinjau gambar tidak dapat dimuat langsung. Gunakan tombol Download Media di bawah.';
        mediaStage.appendChild(errTxt);
      });

      mediaStage.appendChild(img);
    }
  };

  card.appendChild(previewFrame);

  // 2. KONTROL CAROUSEL (hanya tampil jika all_media > 1)
  let indicatorTxt = null;
  if (total > 1) {
    const carouselBar = document.createElement('div');
    carouselBar.className =
      'flex items-center justify-between gap-3 px-3 py-2 rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-surface-muted)]';

    const prevBtn = document.createElement('button');
    prevBtn.type = 'button';
    prevBtn.className =
      'trove-icon-btn !min-w-[40px] !min-h-[40px] !rounded-lg';
    prevBtn.setAttribute('aria-label', 'Media sebelumnya');
    prevBtn.appendChild(createIcon('chevronLeft', 18));

    const centerWrap = document.createElement('div');
    centerWrap.className = 'flex items-center gap-2 text-xs sm:text-sm font-extrabold tabular-nums';
    indicatorTxt = document.createElement('span');
    centerWrap.appendChild(indicatorTxt);

    const nextBtn = document.createElement('button');
    nextBtn.type = 'button';
    nextBtn.className =
      'trove-icon-btn !min-w-[40px] !min-h-[40px] !rounded-lg';
    nextBtn.setAttribute('aria-label', 'Media berikutnya');
    nextBtn.appendChild(createIcon('chevronRight', 18));

    const updateCarouselIndicator = () => {
      const active = parsed.mediaItems[currentIndex];
      const kindLabel = active.type === 'video' ? 'Video' : 'Foto';
      if (indicatorTxt) {
        indicatorTxt.textContent = `${currentIndex + 1} / ${total} · ${kindLabel}`;
      }
    };

    prevBtn.addEventListener('click', () => {
      currentIndex = (currentIndex - 1 + total) % total;
      renderActivePreview();
      updateCarouselIndicator();
    });

    nextBtn.addEventListener('click', () => {
      currentIndex = (currentIndex + 1) % total;
      renderActivePreview();
      updateCarouselIndicator();
    });

    carouselBar.append(prevBtn, centerWrap, nextBtn);
    card.appendChild(carouselBar);
    updateCarouselIndicator();
  }

  renderActivePreview();

  // 3. SECTION METADATA (Author, Music, Statistik, Caption + Salin Caption)
  const metaPanel = document.createElement('div');
  metaPanel.className =
    'rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-surface-muted)] p-4 flex flex-col gap-3.5';

  // Author & Music header
  const identityRow = document.createElement('div');
  identityRow.className = 'flex flex-wrap items-start justify-between gap-2.5';

  const identityLeft = document.createElement('div');
  identityLeft.className = 'flex flex-col gap-1.5 min-w-0 flex-1';

  const authorRow = document.createElement('div');
  authorRow.className = 'flex items-center gap-2 min-w-0';
  authorRow.appendChild(createIcon('user', 16, 'shrink-0 text-[var(--text-secondary)]'));
  const authorEl = document.createElement('p');
  authorEl.className = 'text-sm font-extrabold text-[var(--text-primary)] truncate';
  authorEl.textContent = `Author: ${parsed.authorDisplay}`;
  authorRow.appendChild(authorEl);

  const musicRow = document.createElement('div');
  musicRow.className = 'flex items-center gap-2 min-w-0';
  musicRow.appendChild(createIcon('music', 15, 'shrink-0 text-[var(--text-secondary)]'));
  const musicEl = document.createElement('p');
  musicEl.className = 'text-xs sm:text-sm font-semibold text-[var(--text-secondary)] truncate';
  musicEl.textContent = `Music: ${parsed.musicTitle}`;
  musicRow.appendChild(musicEl);

  identityLeft.append(authorRow, musicRow);

  const sourceTag = document.createElement('span');
  sourceTag.className =
    'px-2.5 py-1 rounded-lg border border-[var(--border-ink)] bg-[var(--bg-surface)] text-[11px] font-bold text-[var(--text-secondary)] shrink-0';
  sourceTag.textContent = sourceKey === 'nexa' ? 'Versi Nexa' : 'Versi Trove';

  identityRow.append(identityLeft, sourceTag);
  metaPanel.appendChild(identityRow);

  // Statistik (Likes, Komentar, Share)
  const statsGrid = document.createElement('div');
  statsGrid.className =
    'grid grid-cols-3 gap-2.5 pt-3 border-t border-[var(--border-ink)]/15 tabular-nums';

  [
    { icon: 'heart', label: 'Likes', val: parsed.stats.likes },
    { icon: 'messageCircle', label: 'Komentar', val: parsed.stats.comments },
    { icon: 'share', label: 'Share', val: parsed.stats.shares },
  ].forEach((st) => {
    const cell = document.createElement('div');
    cell.className = 'flex items-center gap-2 min-w-0';
    cell.appendChild(createIcon(st.icon, 16, 'shrink-0 text-[var(--text-secondary)]'));
    const txtWrap = document.createElement('div');
    txtWrap.className = 'min-w-0';
    const numEl = document.createElement('p');
    numEl.className = 'text-sm font-extrabold text-[var(--text-primary)] truncate';
    numEl.textContent = st.val !== null ? formatStatNumber(st.val) : '-';
    const lblEl = document.createElement('p');
    lblEl.className = 'text-[11px] font-semibold text-[var(--text-muted)]';
    lblEl.textContent = st.label;
    txtWrap.append(numEl, lblEl);
    cell.appendChild(txtWrap);
    statsGrid.appendChild(cell);
  });

  metaPanel.appendChild(statsGrid);

  // Caption (read-only) + Tombol Salin Caption
  const captionBlock = document.createElement('div');
  captionBlock.className = 'pt-3 border-t border-[var(--border-ink)]/15 flex flex-col gap-2';

  const captionTop = document.createElement('div');
  captionTop.className = 'flex items-center justify-between gap-2';

  const captionLabel = document.createElement('label');
  captionLabel.htmlFor = `ig-caption-${tool.id}`;
  captionLabel.className = 'text-xs font-extrabold text-[var(--text-secondary)]';
  captionLabel.textContent = 'Caption';

  const copyCaptionBtn = document.createElement('button');
  copyCaptionBtn.type = 'button';
  copyCaptionBtn.className =
    'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-[var(--border-ink)] bg-[var(--bg-surface)] hover:bg-[var(--pop-yellow)] hover:text-[#111111] text-xs font-bold transition-colors cursor-pointer';
  copyCaptionBtn.appendChild(createIcon('copy', 13));
  const copyCaptionTxt = document.createElement('span');
  copyCaptionTxt.textContent = 'Salin Caption';
  copyCaptionBtn.appendChild(copyCaptionTxt);

  const captionText = parsed.hasCaption ? parsed.caption : 'Caption belum tersedia';

  const captionInput = document.createElement('input');
  captionInput.id = `ig-caption-${tool.id}`;
  captionInput.type = 'text';
  captionInput.readOnly = true;
  captionInput.value = captionText;
  captionInput.className = `w-full px-3 py-2.5 rounded-xl border-2 border-[var(--border-ink)]/40 bg-[var(--bg-canvas)] text-xs sm:text-sm font-medium focus:outline-none select-all ${
    parsed.hasCaption
      ? 'text-[var(--text-primary)]'
      : 'text-[var(--text-muted)] italic'
  }`;

  copyCaptionBtn.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(captionInput.value);
      showToast(parsed.hasCaption ? 'Caption disalin ke clipboard' : 'Teks caption disalin');
    } catch {
      showToast('Gagal menyalin caption', 'error');
    }
  });

  captionTop.append(captionLabel, copyCaptionBtn);
  captionBlock.append(captionTop, captionInput);
  metaPanel.appendChild(captionBlock);

  card.appendChild(metaPanel);

  // 4. BARIS AKSI BAWAH: Download Media + Salin Link + Buka di Instagram
  const actionRow = document.createElement('div');
  actionRow.className = 'flex flex-col sm:flex-row items-stretch gap-2.5';

  const dlRowLeft = document.createElement('div');
  dlRowLeft.className = 'flex items-stretch gap-2 flex-1';

  const dlBtn = document.createElement('button');
  dlBtn.type = 'button';
  dlBtn.className = 'trove-btn trove-btn-primary flex-1 justify-center min-h-[48px]';
  dlBtn.appendChild(createIcon('download', 18));
  const dlTxt = document.createElement('span');
  dlTxt.textContent = 'Download Media';
  dlBtn.appendChild(dlTxt);
  dlBtn.addEventListener('click', () => {
    const active = parsed.mediaItems[currentIndex];
    const ext = active.type === 'video' ? 'mp4' : 'jpg';
    const suffix = total > 1 ? `-${currentIndex + 1}` : '';
    triggerFileDownload(active.url, `instagram-media${suffix}.${ext}`, showToast);
  });

  const copyUrlBtn = document.createElement('button');
  copyUrlBtn.type = 'button';
  copyUrlBtn.className = 'trove-icon-btn shrink-0 min-h-[48px] min-w-[48px]';
  copyUrlBtn.setAttribute('aria-label', 'Salin tautan media');
  copyUrlBtn.title = 'Salin tautan media';
  copyUrlBtn.appendChild(createIcon('copy', 18));
  copyUrlBtn.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(parsed.mediaItems[currentIndex].url);
      showToast('Tautan media disalin');
    } catch {
      showToast('Gagal menyalin tautan', 'error');
    }
  });

  dlRowLeft.append(dlBtn, copyUrlBtn);
  actionRow.appendChild(dlRowLeft);

  if (parsed.originalUrl) {
    const openIgLink = document.createElement('a');
    openIgLink.href = parsed.originalUrl;
    openIgLink.target = '_blank';
    openIgLink.rel = 'noopener noreferrer';
    openIgLink.className =
      'trove-btn trove-btn-secondary justify-center min-h-[48px] px-5';
    openIgLink.appendChild(createIcon('instagram', 17));
    const igTxt = document.createElement('span');
    igTxt.textContent = 'Buka di Instagram';
    openIgLink.appendChild(igTxt);
    openIgLink.appendChild(createIcon('externalLink', 15));
    actionRow.appendChild(openIgLink);
  }

  card.append(actionRow, createDebugAccordion(rawJson, false, showToast));
  return card;
}

function renderMediafireResult(rawJson, showToast) {
  const parsed = parseMediafireResponse(rawJson);

  if (!parsed.downloadUrl) {
    return createErrorBox(
      'Direct download link Mediafire tidak ditemukan dari respons API. Periksa Debug di bawah.',
      rawJson,
      showToast
    );
  }

  const card = document.createElement('div');
  card.className = 'trove-surface rounded-2xl p-5 sm:p-6 trove-fade-in';

  const header = document.createElement('div');
  header.className = 'flex items-start gap-4 mb-5';

  const iconSq = document.createElement('div');
  iconSq.className = 'trove-icon-square accent-green';
  iconSq.appendChild(createIcon('fileArchive', 24));

  const info = document.createElement('div');
  info.className = 'min-w-0 flex-1';

  const heading = document.createElement('h2');
  heading.className = 'text-lg sm:text-xl font-extrabold break-all';
  heading.textContent = parsed.filename || 'File Mediafire Siap Diunduh';

  const sub = document.createElement('p');
  sub.className = 'text-xs text-[var(--text-secondary)] mt-1';
  sub.textContent = 'Direct link berhasil diekstrak.';

  info.append(heading, sub);
  header.append(iconSq, info);

  const metaGrid = document.createElement('div');
  metaGrid.className =
    'grid grid-cols-1 sm:grid-cols-3 gap-3 p-4 rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-surface-muted)] mb-5';

  const addField = (label, val) => {
    const item = document.createElement('div');
    item.className = 'min-w-0';
    const l = document.createElement('p');
    l.className = 'text-xs font-bold text-[var(--text-muted)]';
    l.textContent = label;
    const v = document.createElement('p');
    v.className = 'text-sm font-bold text-[var(--text-primary)] truncate mt-0.5 tabular-nums';
    v.textContent = val || '-';
    v.title = val || '-';
    item.append(l, v);
    metaGrid.appendChild(item);
  };

  addField('Nama File', parsed.filename || 'Tidak diketahui');
  addField('Ukuran File', parsed.filesize || 'Tidak diketahui');
  addField('Tipe MIME', parsed.mimetype || 'application/octet-stream');

  const actions = document.createElement('div');
  actions.className = 'flex flex-wrap items-center gap-3';

  const dlBtn = document.createElement('a');
  dlBtn.href = parsed.downloadUrl;
  dlBtn.target = '_blank';
  dlBtn.rel = 'noopener noreferrer';
  dlBtn.setAttribute('download', parsed.filename || '');
  dlBtn.className = 'trove-btn trove-btn-primary flex-1 sm:flex-none';
  dlBtn.appendChild(createIcon('download', 18));
  const dlTxt = document.createElement('span');
  dlTxt.textContent = 'Download';
  dlBtn.appendChild(dlTxt);

  const copyBtn = document.createElement('button');
  copyBtn.type = 'button';
  copyBtn.className = 'trove-btn trove-btn-secondary';
  copyBtn.appendChild(createIcon('copy', 18));
  const copyTxt = document.createElement('span');
  copyTxt.textContent = 'Salin Direct Link';
  copyBtn.appendChild(copyTxt);
  copyBtn.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(parsed.downloadUrl);
      showToast('Direct link disalin');
    } catch {
      showToast('Gagal menyalin link');
    }
  });

  actions.append(dlBtn, copyBtn);
  card.append(header, metaGrid, actions, createDebugAccordion(rawJson, false, showToast));
  return card;
}

function renderBypassResult(rawJson, originalUrl, showToast) {
  const parsed = parseBypassResponse(rawJson, originalUrl);

  if (!parsed.bypassedUrl) {
    return createErrorBox(
      'Link tujuan tidak ditemukan dari respons API. Buka area Debug di bawah untuk melihat JSON mentah.',
      rawJson,
      showToast
    );
  }

  const card = document.createElement('div');
  card.className = 'trove-surface rounded-2xl p-5 sm:p-6 trove-fade-in';

  const label = document.createElement('p');
  label.className = 'text-xs font-bold text-[var(--text-muted)] mb-2';
  label.textContent = 'Link Tujuan Asli';

  const urlBox = document.createElement('div');
  urlBox.className =
    'p-3.5 rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-surface-muted)] font-mono text-xs sm:text-sm break-all mb-4 select-all';
  urlBox.textContent = parsed.bypassedUrl;

  const actions = document.createElement('div');
  actions.className = 'flex flex-wrap items-center gap-3';

  const copyBtn = document.createElement('button');
  copyBtn.type = 'button';
  copyBtn.className = 'trove-btn trove-btn-secondary';
  copyBtn.appendChild(createIcon('copy', 18));
  const copyTxt = document.createElement('span');
  copyTxt.textContent = 'Copy';
  copyBtn.appendChild(copyTxt);
  copyBtn.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(parsed.bypassedUrl);
      showToast('Link hasil bypass disalin');
    } catch {
      showToast('Gagal menyalin link');
    }
  });

  const openLink = document.createElement('a');
  openLink.href = parsed.bypassedUrl;
  openLink.target = '_blank';
  openLink.rel = 'noopener noreferrer';
  openLink.className = 'trove-btn trove-btn-primary';
  openLink.appendChild(createIcon('externalLink', 18));
  const openTxt = document.createElement('span');
  openTxt.textContent = 'Buka';
  openLink.appendChild(openTxt);

  actions.append(openLink, copyBtn);
  card.append(label, urlBox, actions, createDebugAccordion(rawJson, false, showToast));
  return card;
}

function renderStatusJsonResult(rawJson, tool, showToast) {
  const card = document.createElement('div');
  card.className = 'trove-surface rounded-2xl p-5 sm:p-6 trove-fade-in';

  const isSuccess =
    rawJson?.status === true ||
    rawJson?.success === true ||
    rawJson?.ok === true ||
    (rawJson && !rawJson.error && rawJson.status !== false && rawJson.success !== false);

  const head = document.createElement('div');
  head.className = 'flex items-center gap-3 mb-4';

  const badgeIcon = document.createElement('div');
  badgeIcon.className = `trove-icon-square ${isSuccess ? 'accent-green' : 'accent-coral'}`;
  badgeIcon.appendChild(createIcon(isSuccess ? 'check' : 'alert', 22));

  const titleWrap = document.createElement('div');
  const h2 = document.createElement('h2');
  h2.className = 'text-lg font-extrabold';
  h2.textContent = isSuccess ? `${tool.shortName} berhasil diproses` : 'Status respons API';

  const msgText =
    rawJson?.message ||
    rawJson?.msg ||
    rawJson?.result?.message ||
    (typeof rawJson?.result === 'string' ? rawJson.result : '') ||
    'Permintaan telah dikirim ke server.';
  const p = document.createElement('p');
  p.className = 'text-sm text-[var(--text-secondary)] mt-0.5';
  p.textContent = String(msgText);

  titleWrap.append(h2, p);
  head.append(badgeIcon, titleWrap);
  card.appendChild(head);

  const listCandidate =
    rawJson?.results ||
    rawJson?.logs ||
    rawJson?.data?.results ||
    rawJson?.data?.logs ||
    (Array.isArray(rawJson?.data) ? rawJson.data : null) ||
    (Array.isArray(rawJson?.result) ? rawJson.result : null);

  if (Array.isArray(listCandidate) && listCandidate.length > 0) {
    const listWrap = document.createElement('div');
    listWrap.className =
      'rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-surface-muted)] divide-y divide-[var(--border-ink)]/15 max-h-64 overflow-y-auto';

    listCandidate.forEach((entry, idx) => {
      const row = document.createElement('div');
      row.className = 'px-4 py-2.5 flex items-center justify-between gap-3 text-xs sm:text-sm';

      const left = document.createElement('span');
      left.className = 'font-bold tabular-nums';
      left.textContent = `Pesan #${idx + 1}`;

      const right = document.createElement('span');
      right.className = 'font-mono text-xs text-[var(--text-secondary)] truncate max-w-[70%]';
      right.textContent =
        typeof entry === 'string'
          ? entry
          : entry?.status || entry?.message || JSON.stringify(entry);

      row.append(left, right);
      listWrap.appendChild(row);
    });
    card.appendChild(listWrap);
  } else if (rawJson && typeof rawJson === 'object') {
    const summaryGrid = document.createElement('div');
    summaryGrid.className =
      'grid grid-cols-1 sm:grid-cols-2 gap-3 p-4 rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-surface-muted)]';

    const entries = Object.entries(rawJson)
      .filter(([, v]) => v !== null && typeof v !== 'object')
      .slice(0, 6);

    if (entries.length > 0) {
      entries.forEach(([k, v]) => {
        const cell = document.createElement('div');
        const kEl = document.createElement('p');
        kEl.className = 'text-xs font-bold text-[var(--text-muted)]';
        kEl.textContent = k;
        const vEl = document.createElement('p');
        vEl.className = 'text-sm font-bold break-all mt-0.5';
        vEl.textContent = String(v);
        cell.append(kEl, vEl);
        summaryGrid.appendChild(cell);
      });
      card.appendChild(summaryGrid);
    }
  }

  card.appendChild(createDebugAccordion(rawJson, false, showToast));
  return card;
}

function renderBinaryImageResult(blobInfo, tool, showToast) {
  const objectUrl = URL.createObjectURL(blobInfo.blob);

  const card = document.createElement('div');
  card.className = 'trove-surface rounded-2xl p-5 sm:p-6 trove-fade-in';
  card.dataset.blobUrls = JSON.stringify([objectUrl]);

  const singleWrap = document.createElement('div');
  singleWrap.className =
    'rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-surface-muted)] overflow-hidden p-4 mb-5 flex items-center justify-center';
  const img = document.createElement('img');
  img.src = objectUrl;
  img.alt = `Hasil ${tool.nama}`;
  img.className = 'max-h-[380px] max-w-full object-contain rounded-lg';
  makeImagePinInteractive(
    img,
    {
      id: `${tool.id}-${blobInfo.requestUrl || objectUrl}`,
      title: `Hasil ${tool.nama}`,
      image_url: objectUrl,
      original_url: blobInfo.requestUrl || objectUrl,
      author: tool.nama,
    },
    { searchQuery: tool.nama, showToast }
  );
  singleWrap.appendChild(img);
  card.appendChild(singleWrap);

  const footerRow = document.createElement('div');
  footerRow.className = 'flex flex-wrap items-center justify-between gap-3';

  const meta = document.createElement('p');
  meta.className = 'text-xs font-semibold text-[var(--text-secondary)] tabular-nums';
  meta.textContent = `${blobInfo.contentType} · ${formatHumanFileSize(blobInfo.size)}`;

  const dlBtn = document.createElement('a');
  dlBtn.href = objectUrl;
  dlBtn.download =
    tool.id === 'qr-code-maker'
      ? 'trove-qrcode.png'
      : tool.id === 'brat-sticker-v2'
        ? 'trove-brat-v2.png'
        : 'trove-brat.png';
  dlBtn.className = 'trove-btn trove-btn-primary';
  dlBtn.appendChild(createIcon('download', 18));
  const dlTxt = document.createElement('span');
  dlTxt.textContent = tool.downloadLabel || 'Download PNG';
  dlBtn.appendChild(dlTxt);

  footerRow.append(meta, dlBtn);
  card.append(
    footerRow,
    createDebugAccordion(
      {
        type: 'binary-blob',
        contentType: blobInfo.contentType,
        sizeBytes: blobInfo.size,
        sizeReadable: formatHumanFileSize(blobInfo.size),
        requestUrl: blobInfo.requestUrl,
      },
      false,
      showToast
    )
  );

  return card;
}

function renderDirectImageRedirectResult(requestUrl, tool, showToast) {
  const card = document.createElement('div');
  card.className = 'trove-surface rounded-2xl p-5 sm:p-6 trove-fade-in';

  const singleWrap = document.createElement('div');
  singleWrap.className =
    'relative rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-surface-muted)] overflow-hidden p-4 mb-5 flex items-center justify-center min-h-[220px]';

  const loaderOverlay = document.createElement('div');
  loaderOverlay.className = 'flex flex-col items-center gap-2 text-xs font-bold text-[var(--text-secondary)]';
  loaderOverlay.appendChild(createIcon('loader', 22, 'trove-spin'));
  const lTxt = document.createElement('span');
  lTxt.textContent = 'Memuat pratinjau gambar...';
  loaderOverlay.appendChild(lTxt);

  const img = document.createElement('img');
  img.src = requestUrl;
  img.alt = `Hasil ${tool.nama}`;
  img.referrerPolicy = 'no-referrer';
  img.className = 'hidden max-h-[380px] max-w-full object-contain rounded-lg';

  img.addEventListener('load', () => {
    loaderOverlay.remove();
    img.classList.remove('hidden');
    makeImagePinInteractive(
      img,
      {
        id: `${tool.id}-${requestUrl}`,
        title: `Hasil ${tool.nama}`,
        image_url: requestUrl,
        original_url: requestUrl,
        author: tool.nama,
      },
      { searchQuery: 'brat aesthetic', showToast }
    );
  });
  img.addEventListener('error', () => {
    loaderOverlay.innerHTML = '';
    const errTxt = document.createElement('p');
    errTxt.className = 'text-xs font-semibold text-[var(--state-error-text)] text-center';
    errTxt.textContent = 'Gambar gagal dimuat. Periksa teks atau coba tekan Generate ulang.';
    loaderOverlay.appendChild(errTxt);
  });

  singleWrap.append(loaderOverlay, img);
  card.appendChild(singleWrap);

  const footerRow = document.createElement('div');
  footerRow.className = 'flex flex-wrap items-center justify-between gap-3';

  const meta = document.createElement('p');
  meta.className = 'text-xs font-semibold text-[var(--text-secondary)]';
  meta.textContent = 'Pratinjau langsung (Image Redirect)';

  const dlBtn = document.createElement('button');
  dlBtn.type = 'button';
  dlBtn.className = 'trove-btn trove-btn-primary';
  dlBtn.appendChild(createIcon('download', 18));
  const dlTxt = document.createElement('span');
  dlTxt.textContent = tool.downloadLabel || 'Download Gambar';
  dlBtn.appendChild(dlTxt);
  dlBtn.addEventListener('click', () => {
    triggerFileDownload(requestUrl, `${tool.id}.png`, showToast);
  });

  footerRow.append(meta, dlBtn);
  card.append(
    footerRow,
    createDebugAccordion(
      {
        type: 'direct-image-redirect',
        requestUrl,
      },
      false,
      showToast
    )
  );

  return card;
}

function renderBinaryVideoResult(blobInfo, tool, showToast) {
  const objectUrl = URL.createObjectURL(blobInfo.blob);

  const card = document.createElement('div');
  card.className = 'trove-surface rounded-2xl p-5 sm:p-6 trove-fade-in';
  card.dataset.blobUrls = JSON.stringify([objectUrl]);

  const videoWrap = document.createElement('div');
  videoWrap.className =
    'rounded-xl border-2 border-[var(--border-ink)] bg-[#0f0f12] overflow-hidden mb-5';
  const video = document.createElement('video');
  video.controls = true;
  video.playsInline = true;
  video.autoplay = true;
  video.loop = true;
  video.src = objectUrl;
  video.className = 'max-h-[420px] max-w-full mx-auto block';
  videoWrap.appendChild(video);
  card.appendChild(videoWrap);

  const footerRow = document.createElement('div');
  footerRow.className = 'flex flex-wrap items-center justify-between gap-3';

  const meta = document.createElement('p');
  meta.className = 'text-xs font-semibold text-[var(--text-secondary)] tabular-nums';
  meta.textContent = `${blobInfo.contentType} · ${formatHumanFileSize(blobInfo.size)}`;

  const dlBtn = document.createElement('a');
  dlBtn.href = objectUrl;
  dlBtn.download = `${tool.id}.mp4`;
  dlBtn.className = 'trove-btn trove-btn-primary';
  dlBtn.appendChild(createIcon('download', 18));
  const dlTxt = document.createElement('span');
  dlTxt.textContent = 'Download Video';
  dlBtn.appendChild(dlTxt);

  footerRow.append(meta, dlBtn);
  card.append(
    footerRow,
    createDebugAccordion(
      {
        type: 'binary-video',
        contentType: blobInfo.contentType,
        sizeBytes: blobInfo.size,
        sizeReadable: formatHumanFileSize(blobInfo.size),
        requestUrl: blobInfo.requestUrl,
      },
      false,
      showToast
    )
  );

  return card;
}

function renderRandomImageResult(rawJson, tool, showToast, onRefresh) {
  const parsed = parseRandomImageResponse(rawJson);

  if (!parsed.imageUrl) {
    return createErrorBox(
      'Tautan gambar tidak ditemukan dari respons API. Periksa data mentah di bawah.',
      rawJson,
      showToast
    );
  }

  const card = document.createElement('div');
  card.className = 'trove-surface rounded-2xl p-5 sm:p-6 trove-fade-in flex flex-col gap-5';

  const imgBox = document.createElement('div');
  imgBox.className =
    'rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-surface-muted)] overflow-hidden p-3 flex items-center justify-center min-h-[220px]';
  const img = document.createElement('img');
  img.src = parsed.imageUrl;
  img.alt = `Gambar ${tool.nama}`;
  img.referrerPolicy = 'no-referrer';
  img.className = 'max-h-[460px] max-w-full object-contain rounded-lg block';
  makeImagePinInteractive(
    img,
    {
      id: `${tool.id}-${parsed.imageUrl}`,
      title: `Gambar ${tool.nama}`,
      image_url: parsed.imageUrl,
      original_url: parsed.imageUrl,
      author: tool.sourceName || tool.nama,
    },
    { searchQuery: 'anime art aesthetic', showToast }
  );
  img.addEventListener('error', () => {
    imgBox.innerHTML = '';
    const errTxt = document.createElement('p');
    errTxt.className = 'text-xs font-semibold text-[var(--text-secondary)] text-center p-4';
    errTxt.textContent = 'Gambar gagal dimuat langsung. Coba ambil gambar lain.';
    imgBox.appendChild(errTxt);
  });
  imgBox.appendChild(img);

  const actions = document.createElement('div');
  actions.className = 'flex flex-col sm:flex-row items-stretch sm:items-center gap-3';

  const nextBtn = document.createElement('button');
  nextBtn.type = 'button';
  nextBtn.className = 'trove-btn trove-btn-primary flex-1 justify-center min-h-[46px]';
  nextBtn.appendChild(createIcon('refresh', 18));
  const nextTxt = document.createElement('span');
  nextTxt.textContent = 'Ambil Gambar Lain';
  nextBtn.appendChild(nextTxt);
  nextBtn.addEventListener('click', () => onRefresh?.());

  const dlBtn = document.createElement('button');
  dlBtn.type = 'button';
  dlBtn.className = 'trove-btn trove-btn-secondary justify-center min-h-[46px]';
  dlBtn.appendChild(createIcon('download', 18));
  const dlTxt = document.createElement('span');
  dlTxt.textContent = 'Download Gambar';
  dlBtn.appendChild(dlTxt);
  dlBtn.addEventListener('click', () => {
    triggerFileDownload(parsed.imageUrl, 'random-anime.jpg', showToast);
  });

  actions.append(nextBtn, dlBtn);
  card.append(imgBox, actions, createDebugAccordion(rawJson, false, showToast));
  return card;
}

function renderRandomAnimeResult(rawJson, tool, showToast, onRefresh) {
  const parsed = parseRandomAnimeResponse(rawJson);

  if (!parsed.success || !parsed.imageUrl) {
    const retryBtn = document.createElement('button');
    retryBtn.type = 'button';
    retryBtn.className = 'trove-btn trove-btn-primary text-xs';
    retryBtn.appendChild(createIcon('refresh', 16));
    const rTxt = document.createElement('span');
    rTxt.textContent = 'Ganti Anime';
    retryBtn.appendChild(rTxt);
    retryBtn.addEventListener('click', () => onRefresh?.());
    return createErrorBox('Gagal mengambil gambar. Coba lagi.', rawJson, showToast, retryBtn);
  }

  const card = document.createElement('div');
  card.className = 'trove-surface rounded-2xl p-5 sm:p-6 trove-fade-in flex flex-col gap-5';

  const imgBox = document.createElement('div');
  imgBox.className =
    'relative rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-surface-muted)] overflow-hidden p-3 sm:p-4 flex items-center justify-center min-h-[260px]';

  const imgLoading = document.createElement('div');
  imgLoading.className =
    'absolute inset-0 flex flex-col items-center justify-center gap-2 bg-[var(--bg-surface-muted)] z-10';
  imgLoading.appendChild(createIcon('loader', 24, 'trove-spin text-[var(--text-secondary)]'));
  const imgLoadingTxt = document.createElement('span');
  imgLoadingTxt.className = 'text-xs font-bold text-[var(--text-secondary)]';
  imgLoadingTxt.textContent = 'Loading...';
  imgLoading.appendChild(imgLoadingTxt);

  const img = document.createElement('img');
  img.src = parsed.imageUrl;
  img.alt = `Gambar ${tool.nama}`;
  img.referrerPolicy = 'no-referrer';
  img.className =
    'max-h-[480px] w-auto max-w-full object-contain rounded-lg block mx-auto opacity-0 transition-opacity duration-200';

  img.addEventListener('load', () => {
    imgLoading.remove();
    img.classList.remove('opacity-0');
    makeImagePinInteractive(
      img,
      {
        id: `anime-${parsed.imageUrl}`,
        title: `Anime (${parsed.source || 'Random Anime'})`,
        image_url: parsed.imageUrl,
        original_url: parsed.imageUrl,
        author: parsed.source || 'Random Anime',
      },
      { searchQuery: 'anime aesthetic illustration', showToast }
    );
  });
  img.addEventListener('error', () => {
    imgLoading.remove();
    imgBox.innerHTML = '';
    const errTxt = document.createElement('p');
    errTxt.className = 'text-sm font-bold text-[var(--state-error-text)] text-center p-4';
    errTxt.textContent = 'Gagal mengambil gambar. Coba lagi.';
    imgBox.appendChild(errTxt);
  });

  imgBox.append(imgLoading, img);

  if (parsed.source) {
    const srcCorner = document.createElement('span');
    srcCorner.className =
      'absolute bottom-2.5 right-2.5 z-20 px-2.5 py-1 rounded-lg border border-[var(--border-ink)] bg-[var(--bg-surface)]/95 text-[11px] font-bold text-[var(--text-secondary)] shadow-[2px_2px_0_0_var(--shadow-ink)]';
    srcCorner.textContent = `Sumber: ${parsed.source}`;
    imgBox.appendChild(srcCorner);
  }

  const actions = document.createElement('div');
  actions.className = 'flex flex-col sm:flex-row items-stretch sm:items-center gap-3';

  const nextBtn = document.createElement('button');
  nextBtn.type = 'button';
  nextBtn.className = 'trove-btn trove-btn-primary flex-1 justify-center min-h-[48px]';
  nextBtn.appendChild(createIcon('refresh', 18));
  const nextTxt = document.createElement('span');
  nextTxt.textContent = 'Ganti Anime';
  nextBtn.appendChild(nextTxt);
  nextBtn.addEventListener('click', () => onRefresh?.());

  const dlBtn = document.createElement('a');
  dlBtn.href = parsed.imageUrl;
  dlBtn.target = '_blank';
  dlBtn.rel = 'noopener noreferrer';
  dlBtn.setAttribute('download', 'random-anime.png');
  dlBtn.className = 'trove-btn trove-btn-secondary flex-1 sm:flex-none justify-center min-h-[48px] px-5';
  dlBtn.appendChild(createIcon('download', 18));
  const dlTxt = document.createElement('span');
  dlTxt.textContent = 'Download Gambar';
  dlBtn.appendChild(dlTxt);
  dlBtn.addEventListener('click', (e) => {
    e.preventDefault();
    let ext = 'png';
    try {
      const m = new URL(parsed.imageUrl).pathname.match(/\.(png|jpe?g|webp|gif)$/i);
      if (m) ext = m[1].toLowerCase();
    } catch {
      // abaikan
    }
    triggerFileDownload(parsed.imageUrl, `random-anime.${ext}`, showToast);
  });

  actions.append(nextBtn, dlBtn);
  card.append(imgBox, actions, createDebugAccordion(rawJson, false, showToast));
  return card;
}

/**
 * Merender perbandingan Sebelum vs Sesudah untuk Background Remover lokal.
 */
function renderLocalBgRemoverResult(result, sourceFile, showToast) {
  const beforeUrl = URL.createObjectURL(sourceFile);
  const afterUrl = URL.createObjectURL(result.blob);

  const card = document.createElement('div');
  card.className = 'trove-surface rounded-2xl p-5 sm:p-6 trove-fade-in';
  card.dataset.blobUrls = JSON.stringify([beforeUrl, afterUrl]);

  const grid = document.createElement('div');
  grid.className = 'grid grid-cols-1 sm:grid-cols-2 gap-4 mb-5';

  // Kiri: Sebelum (Asli)
  const beforeCol = document.createElement('div');
  beforeCol.className = 'flex flex-col gap-2';
  const beforeLabel = document.createElement('p');
  beforeLabel.className = 'text-xs font-bold text-[var(--text-secondary)]';
  beforeLabel.textContent = 'Sebelum (Gambar Asli)';
  const beforeFrame = document.createElement('div');
  beforeFrame.className =
    'rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-surface-muted)] overflow-hidden h-64 sm:h-72 flex items-center justify-center p-2';
  const beforeImg = document.createElement('img');
  beforeImg.src = beforeUrl;
  beforeImg.alt = 'Gambar asli sebelum dihapus latar belakangnya';
  beforeImg.className = 'max-h-full max-w-full object-contain rounded-lg';
  beforeFrame.appendChild(beforeImg);
  beforeCol.append(beforeLabel, beforeFrame);

  // Kanan: Sesudah (PNG Transparan)
  const afterCol = document.createElement('div');
  afterCol.className = 'flex flex-col gap-2';
  const afterLabel = document.createElement('p');
  afterLabel.className = 'text-xs font-bold text-[var(--text-secondary)]';
  afterLabel.textContent = 'Sesudah (PNG Transparan)';
  const afterFrame = document.createElement('div');
  afterFrame.className =
    'rounded-xl border-2 border-[var(--border-ink)] trove-checkerboard overflow-hidden h-64 sm:h-72 flex items-center justify-center p-2';
  const afterImg = document.createElement('img');
  afterImg.src = afterUrl;
  afterImg.alt = 'Hasil gambar tanpa background';
  afterImg.className = 'max-h-full max-w-full object-contain rounded-lg';
  makeImagePinInteractive(
    afterImg,
    {
      id: `nobg-${sourceFile.name}-${result.width}x${result.height}`,
      title: `${sourceFile.name} (Tanpa Background)`,
      image_url: afterUrl,
      original_url: afterUrl,
      author: 'Background Remover',
      width: result.width,
      height: result.height,
    },
    { searchQuery: 'transparent sticker aesthetic', showToast }
  );
  afterFrame.appendChild(afterImg);
  afterCol.append(afterLabel, afterFrame);

  grid.append(beforeCol, afterCol);
  card.appendChild(grid);

  const footerRow = document.createElement('div');
  footerRow.className = 'flex flex-wrap items-center justify-between gap-3';

  const meta = document.createElement('p');
  meta.className = 'text-xs font-semibold text-[var(--text-secondary)] tabular-nums';
  meta.textContent = `${result.width} × ${result.height} px · ${formatHumanFileSize(
    result.blob.size
  )} · ${result.durationMs} ms`;

  const baseName = (sourceFile.name || 'gambar').replace(/\.[^.]+$/, '');
  const dlBtn = document.createElement('a');
  dlBtn.href = afterUrl;
  dlBtn.download = `${baseName}-nobg.png`;
  dlBtn.className = 'trove-btn trove-btn-primary w-full sm:w-auto';
  dlBtn.appendChild(createIcon('download', 18));
  const dlTxt = document.createElement('span');
  dlTxt.textContent = 'Download Hasil PNG';
  dlBtn.appendChild(dlTxt);

  footerRow.append(meta, dlBtn);
  card.appendChild(footerRow);

  card.appendChild(
    createDebugAccordion(
      {
        fileName: sourceFile.name,
        originalSize: formatHumanFileSize(sourceFile.size),
        outputSize: formatHumanFileSize(result.blob.size),
        dimensions: `${result.width}x${result.height}`,
        method: result.method,
        durationMs: result.durationMs,
        ...(result.fallbackReason ? { fallbackReason: result.fallbackReason } : {}),
      },
      false,
      showToast
    )
  );

  return card;
}

/* ==========================================================================
   Halaman Tool Generik (membaca konfigurasi dari tools-config.js)
   ========================================================================== */

export function renderGenericToolPage({ tool, initialParams = {}, navigate, showToast }) {
  const category = getCategoryById(tool.kategori);
  const isScience = tool.kategori === 'science';
  const section = document.createElement('section');
  section.className = `${tool.wideLayout ? 'max-w-6xl' : 'max-w-4xl'} ${isScience ? 'trove-science-scope' : ''} mx-auto w-full flex flex-col gap-5 trove-fade-in`;

  // Top row: Back button + Breadcrumb
  const topRow = document.createElement('div');
  topRow.className = 'flex items-center justify-between gap-3 flex-wrap';

  const backBtn = document.createElement('button');
  backBtn.type = 'button';
  backBtn.className = isScience
    ? 'sci-btn text-xs sm:text-sm'
    : 'trove-btn trove-btn-secondary text-sm';
  backBtn.appendChild(createIcon('arrowLeft', 17));
  const backLabel = document.createElement('span');
  backLabel.textContent = `Kembali ke ${category ? category.nama : 'Beranda'}`;
  backBtn.appendChild(backLabel);
  backBtn.addEventListener('click', () =>
    navigate(category ? category.route : '#/')
  );

  const breadcrumb = document.createElement('nav');
  breadcrumb.setAttribute('aria-label', 'Breadcrumb');
  breadcrumb.className =
    'flex items-center gap-2 text-xs sm:text-sm font-medium text-[var(--text-secondary)]';

  const bcHome = document.createElement('a');
  bcHome.href = '#/';
  bcHome.className = 'hover:underline';
  bcHome.textContent = 'Beranda';

  const sep1 = document.createElement('span');
  sep1.textContent = '/';

  const bcCat = document.createElement('a');
  bcCat.href = category ? category.route : '#/';
  bcCat.className = 'hover:underline';
  bcCat.textContent = category ? category.nama : tool.kategori;

  const sep2 = document.createElement('span');
  sep2.textContent = '/';

  const bcCurr = document.createElement('span');
  bcCurr.className = 'font-bold text-[var(--text-primary)]';
  bcCurr.textContent = tool.shortName;

  breadcrumb.append(bcHome, sep1, bcCat, sep2, bcCurr);
  topRow.append(backBtn, breadcrumb);

  // Main Header Container (Editorial sleek card for Science, Folder card for Neo-brutalist categories)
  const cardWrap = document.createElement('div');
  cardWrap.className = isScience ? '' : 'trove-folder-wrap';

  const tab = document.createElement('div');
  if (!isScience) {
    tab.className = `trove-folder-tab accent-${tool.accent}`;
  }

  const card = document.createElement('div');
  card.className = isScience
    ? 'sci-card p-5 sm:p-6'
    : 'trove-folder-card p-5 sm:p-7';

  const toolHeader = document.createElement('div');
  toolHeader.className = isScience ? 'flex items-start gap-4' : 'flex items-start gap-4 mb-5';

  const iconSq = document.createElement('div');
  iconSq.className = isScience
    ? 'w-12 h-12 rounded-xl bg-[var(--sci-accent-soft)] text-[var(--sci-accent)] border border-[var(--sci-border)] flex items-center justify-center shrink-0'
    : `trove-icon-square accent-${tool.accent}`;
  iconSq.appendChild(createIcon(tool.icon, 24));

  const titleGroup = document.createElement('div');
  titleGroup.className = 'min-w-0 flex-1';

  const titleRow = document.createElement('div');
  titleRow.className = 'flex flex-wrap items-center gap-2.5';

  const h1 = document.createElement('h1');
  h1.className = isScience
    ? 'text-xl sm:text-2xl font-bold tracking-tight text-[var(--sci-text)]'
    : 'text-2xl sm:text-3xl font-extrabold tracking-tight';
  h1.textContent = tool.nama;
  titleRow.appendChild(h1);

  if (isScience && tool.sourceName) {
    const srcNote = document.createElement('span');
    srcNote.className = 'text-xs font-medium text-[var(--sci-text-muted)]';
    srcNote.textContent = `· ${tool.sourceName}`;
    titleRow.appendChild(srcNote);
  } else {
    const badgeEl = createStatusBadgeEl(tool.statusBadge || 'Siap');
    if (badgeEl) titleRow.appendChild(badgeEl);
  }

  const desc = document.createElement('p');
  desc.className = isScience
    ? 'text-xs sm:text-sm text-[var(--sci-text-secondary)] mt-1 leading-relaxed'
    : 'text-sm sm:text-base text-[var(--text-secondary)] mt-1.5 leading-relaxed';
  desc.textContent = tool.deskripsi;

  titleGroup.append(titleRow, desc);
  toolHeader.append(iconSq, titleGroup);
  card.appendChild(toolHeader);

  // Jika tool memiliki handler khusus
  if (tool.customRenderer) {
    if (isScience) {
      cardWrap.appendChild(card);
    } else {
      cardWrap.append(tab, card);
    }
    const customHandlers = {
      bmkg: renderBmkgTool,
      cuaca: renderCuacaTool,
      whatsapp: renderWhatsappTool,
      detik: renderDetikTool,
      beritaIndonesia: renderBeritaIndonesiaTool,
      randomFacts: renderRandomFactsTool,
      osint: renderIpPhoneOsintTool,
      screenshotXml: renderScreenshotXmlTool,
      pinterest: renderPinterestTool,
      passwordGenerator: renderPasswordGeneratorTool,
      quoteMaker: renderQuoteMakerTool,
      windowsQuotes: renderWindowsQuotesTool,
      ytplay: renderYtPlayTool,
      earthquakeV2: renderEarthquakeV2Tool,
      worldGeography: renderWorldGeographyTool,
      wikiscope: renderWikiscopeTool,
      bioscope: renderBioscopeTool,
      solarSystem: renderSolarSystemTool,
      roadmap: renderRoadmapTool,
    };
    const handler = customHandlers[tool.customRenderer];
    if (handler) {
      const customContent = handler({
        tool,
        initialParams,
        headerCard: card,
        navigate,
        showToast,
      });
      section.append(topRow, cardWrap, customContent);
      return section;
    }
  }

  /** @type {Record<string, HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>} */
  const fieldInputs = {};

  if (tool.notice) {
    const noticeBox = document.createElement('div');
    noticeBox.className =
      'mb-5 px-4 py-3 rounded-xl border-2 border-[var(--border-ink)] bg-[var(--pop-butter)] text-[#111111] flex items-start gap-2.5 text-xs sm:text-sm font-bold';
    noticeBox.appendChild(createIcon('alert', 18, 'shrink-0 mt-0.5'));
    const noticeText = document.createElement('span');
    noticeText.textContent = tool.notice;
    noticeBox.appendChild(noticeText);
    card.appendChild(noticeBox);
  }

  // Banner pengingat API Key jika wajib diisi di Pengaturan
  if (tool.requiresSettingKey && !getSetting(tool.requiresSettingKey, '')) {
    const keyAlert = document.createElement('div');
    keyAlert.className =
      'mb-5 p-4 rounded-xl border-2 border-[var(--border-ink)] bg-[#fef08a] text-[#111111] flex flex-wrap items-center justify-between gap-3';
    const left = document.createElement('div');
    left.className = 'flex items-center gap-2.5 text-xs sm:text-sm font-extrabold';
    left.appendChild(createIcon('key', 18, 'shrink-0'));
    const txt = document.createElement('span');
    txt.textContent = tool.missingKeyMessage || 'Isi API Key terlebih dahulu di Pengaturan.';
    left.appendChild(txt);

    const goSettings = document.createElement('button');
    goSettings.type = 'button';
    goSettings.className =
      'px-3 py-1.5 rounded-lg border-2 border-[var(--border-ink)] bg-[var(--bg-surface)] text-[var(--text-primary)] text-xs font-extrabold cursor-pointer hover:bg-[var(--bg-surface-muted)]';
    goSettings.textContent = 'Buka Pengaturan';
    goSettings.addEventListener('click', () => navigate('#/pengaturan'));

    keyAlert.append(left, goSettings);
    card.appendChild(keyAlert);
  }

  // Petunjuk deployment collapsible (misal StdAPI lokal)
  if (tool.deploymentGuide) {
    const guideDetails = document.createElement('details');
    guideDetails.className =
      'mb-5 rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-surface-muted)] overflow-hidden';

    const gSummary = document.createElement('summary');
    gSummary.className =
      'flex items-center justify-between gap-3 px-4 py-3 cursor-pointer font-extrabold text-xs sm:text-sm select-none list-none hover:bg-[var(--bg-surface)] transition-colors';
    const gLeft = document.createElement('span');
    gLeft.className = 'inline-flex items-center gap-2';
    gLeft.appendChild(createIcon('terminal', 16));
    const gLabel = document.createElement('span');
    gLabel.textContent = `Cara Menjalankan — ${tool.deploymentGuide.title}`;
    gLeft.appendChild(gLabel);
    gSummary.append(gLeft, createIcon('chevronDown', 18));

    const gBody = document.createElement('div');
    gBody.className =
      'border-t-2 border-[var(--border-ink)] p-4 bg-[var(--bg-surface)] flex flex-col gap-2.5 text-xs sm:text-sm';

    const ol = document.createElement('ol');
    ol.className = 'list-decimal list-inside flex flex-col gap-1.5 font-medium';
    tool.deploymentGuide.steps.forEach((step) => {
      const li = document.createElement('li');
      li.textContent = step;
      ol.appendChild(li);
    });

    const settingsRow = document.createElement('div');
    settingsRow.className = 'pt-1 flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-secondary)]';
    const currentUrlTxt = document.createElement('span');
    currentUrlTxt.className = 'font-mono';
    currentUrlTxt.textContent = `Target aktif: ${getSetting('stdapi_base_url', 'http://localhost:8000')}${getSetting('stdapi_extract_path', '/extract')}`;

    const cfgBtn = document.createElement('button');
    cfgBtn.type = 'button';
    cfgBtn.className = 'font-bold underline text-[var(--text-primary)] cursor-pointer';
    cfgBtn.textContent = 'Ubah Base URL di Pengaturan';
    cfgBtn.addEventListener('click', () => navigate('#/pengaturan'));

    settingsRow.append(currentUrlTxt, cfgBtn);
    gBody.append(ol, settingsRow);
    guideDetails.append(gSummary, gBody);
    card.appendChild(guideDetails);
  }

  // Dynamic Form Builder
  const form = document.createElement('form');
  form.className = 'flex flex-col gap-4';
  form.noValidate = true;

  /** @type {Record<string, string>} */
  const fieldValues = {};
  /** @type {Record<string, File | null>} */
  const fieldFiles = {};
  /** @type {Array<() => void>} */
  const conditionalUpdaters = [];

  const standardFields = tool.fields.filter((f) => !f.advanced);
  const advancedFields = tool.fields.filter((f) => f.advanced);

  const renderField = (field) => {
    const group = document.createElement('div');
    group.className = 'flex flex-col gap-1.5';

    const labelRow = document.createElement('div');
    labelRow.className = 'flex items-center justify-between gap-2';

    const labelEl = document.createElement('label');
    labelEl.htmlFor = `field-${tool.id}-${field.name}`;
    labelEl.className = 'text-sm font-bold text-[var(--text-primary)]';
    labelEl.textContent = field.label;
    labelRow.appendChild(labelEl);

    const initialVal =
      initialParams[field.name] !== undefined
        ? initialParams[field.name]
        : field.defaultValue ?? '';
    fieldValues[field.name] = initialVal;

    if (field.type === 'file') {
      const fileInput = document.createElement('input');
      fileInput.id = `field-${tool.id}-${field.name}`;
      fileInput.type = 'file';
      fileInput.accept = field.accept || 'image/*';
      fileInput.className = 'sr-only';

      const dropzone = document.createElement('div');
      dropzone.className =
        'rounded-2xl border-2 border-dashed border-[var(--border-ink)] bg-[var(--bg-canvas)] p-5 text-center flex flex-col items-center gap-3 transition-colors';

      const chooseBtn = document.createElement('button');
      chooseBtn.type = 'button';
      chooseBtn.className = 'trove-btn trove-btn-primary';
      chooseBtn.appendChild(createIcon('image', 18));
      const chooseTxt = document.createElement('span');
      chooseTxt.textContent = 'Choose File / Pilih Gambar';
      chooseBtn.appendChild(chooseTxt);

      const fileMeta = document.createElement('p');
      fileMeta.className = 'text-xs sm:text-sm font-semibold text-[var(--text-secondary)]';
      fileMeta.textContent = 'Belum ada file dipilih. Seret gambar ke area ini atau klik tombol di atas.';

      const handleChosenFile = (file) => {
        if (!file) return;
        fieldFiles[field.name] = file;
        fileMeta.textContent = `Terpilih: ${file.name} (${formatHumanFileSize(file.size)})`;
        // Langsung proses otomatis saat user memilih gambar!
        executeSubmit();
      };

      chooseBtn.addEventListener('click', () => fileInput.click());
      fileInput.addEventListener('change', () => {
        const f = fileInput.files?.[0];
        if (f) handleChosenFile(f);
      });

      dropzone.addEventListener('dragover', (e) => {
        e.preventDefault();
        dropzone.classList.add('bg-[var(--pop-butter)]/30');
      });
      dropzone.addEventListener('dragleave', () => {
        dropzone.classList.remove('bg-[var(--pop-butter)]/30');
      });
      dropzone.addEventListener('drop', (e) => {
        e.preventDefault();
        dropzone.classList.remove('bg-[var(--pop-butter)]/30');
        const f = e.dataTransfer?.files?.[0];
        if (f) handleChosenFile(f);
      });

      dropzone.append(fileInput, chooseBtn, fileMeta);
      group.append(labelRow, dropzone);
    } else if (field.type === 'segmented') {
      const dropdown = createDropdown({
        id: `field-${tool.id}-${field.name}`,
        ariaLabel: field.label,
        className: 'w-full sm:w-64',
        value: fieldValues[field.name],
        options: (field.options || []).map((opt) => ({
          value: opt.value,
          label: opt.label,
        })),
        onChange: (val) => {
          fieldValues[field.name] = val;
          conditionalUpdaters.forEach((fn) => fn());
          if (fieldFiles.file) {
            executeSubmit();
          }
        },
      });

      fieldInputs[field.name] = dropdown;
      group.append(labelRow, dropdown);
    } else if (field.type === 'select') {
      const dropdown = createDropdown({
        id: `field-${tool.id}-${field.name}`,
        ariaLabel: field.label,
        className: 'w-full sm:w-72',
        value: fieldValues[field.name],
        options: (field.options || []).map((opt) => ({
          value: opt.value,
          label: opt.label,
        })),
        onChange: (val) => {
          fieldValues[field.name] = val;
        },
      });

      fieldInputs[field.name] = dropdown;
      group.append(labelRow, dropdown);
    } else if (field.type === 'range') {
      const valBadge = document.createElement('span');
      valBadge.className = 'text-xs font-mono font-bold text-[var(--text-primary)] tabular-nums';
      valBadge.textContent = String(initialVal);
      labelRow.appendChild(valBadge);

      const range = document.createElement('input');
      range.id = `field-${tool.id}-${field.name}`;
      range.type = 'range';
      range.min = String(field.min ?? 0);
      range.max = String(field.max ?? 100);
      range.value = String(initialVal);
      range.className = 'w-full accent-[#111111] dark:accent-[#FFD014] cursor-pointer';

      range.addEventListener('input', () => {
        fieldValues[field.name] = range.value;
        valBadge.textContent = range.value;
      });
      range.addEventListener('change', () => {
        if (fieldFiles.file) {
          executeSubmit();
        }
      });

      fieldInputs[field.name] = range;
      group.append(labelRow, range);
    } else if (field.type === 'textarea') {
      let counterEl = null;
      if (field.maxLength) {
        counterEl = document.createElement('span');
        counterEl.className = 'text-xs font-mono text-[var(--text-muted)] tabular-nums';
        counterEl.textContent = `${initialVal.length} / ${field.maxLength}`;
        labelRow.appendChild(counterEl);
      }

      const textarea = document.createElement('textarea');
      textarea.id = `field-${tool.id}-${field.name}`;
      textarea.name = field.name;
      textarea.rows = field.rows || 3;
      textarea.placeholder = field.placeholder || '';
      textarea.value = initialVal;
      if (field.maxLength) textarea.maxLength = field.maxLength;
      textarea.className =
        'w-full p-3.5 rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-canvas)] text-sm sm:text-base font-medium text-[var(--text-primary)] placeholder:text-[var(--text-muted)] shadow-[3px_3px_0_0_var(--shadow-ink)] focus:outline-none focus:ring-2 focus:ring-[var(--pop-yellow)] resize-y';

      textarea.addEventListener('input', () => {
        fieldValues[field.name] = textarea.value;
        if (counterEl) {
          counterEl.textContent = `${textarea.value.length} / ${field.maxLength}`;
        }
      });

      fieldInputs[field.name] = textarea;
      group.append(labelRow, textarea);
    } else if (field.type === 'emoji-select') {
      const wrap = document.createElement('div');
      wrap.className = 'flex flex-col sm:flex-row gap-2';

      const input = document.createElement('input');
      input.id = `field-${tool.id}-${field.name}`;
      input.type = 'text';
      input.name = field.name;
      input.placeholder = field.placeholder || '';
      input.value = initialVal;
      input.className =
        'flex-1 px-3.5 min-h-[48px] rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-canvas)] text-sm sm:text-base font-medium text-[var(--text-primary)] shadow-[3px_3px_0_0_var(--shadow-ink)] focus:outline-none focus:ring-2 focus:ring-[var(--pop-yellow)]';
      input.addEventListener('input', () => {
        fieldValues[field.name] = input.value;
      });

      if (Array.isArray(field.presets) && field.presets.length > 0) {
        const presetDropdown = createDropdown({
          ariaLabel: 'Pilih preset emoji',
          placeholder: 'Preset Emoji...',
          value: '',
          alwaysEmitOnSelect: true,
          className: 'w-full sm:w-48',
          menuAlign: 'right',
          triggerClassName: '!min-h-[48px] !bg-[var(--bg-surface-muted)]',
          options: field.presets.map((emoji) => ({
            value: emoji,
            label: `${emoji} Reaction`,
          })),
          onChange: (val) => {
            if (val) {
              input.value = val;
              fieldValues[field.name] = val;
            }
          },
        });
        wrap.append(input, presetDropdown);
      } else {
        wrap.appendChild(input);
      }

      fieldInputs[field.name] = input;
      group.append(labelRow, wrap);
    } else {
      const inputBox = document.createElement('div');
      inputBox.className =
        'flex items-center gap-2 px-3.5 min-h-[50px] rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-canvas)] shadow-[3px_3px_0_0_var(--shadow-ink)] focus-within:ring-2 focus-within:ring-[var(--pop-yellow)]';

      const input = document.createElement('input');
      input.id = `field-${tool.id}-${field.name}`;
      input.type = field.type || 'text';
      input.name = field.name;
      input.placeholder = field.placeholder || '';
      input.value = initialVal;
      input.autocomplete = 'off';
      input.spellcheck = false;
      if (field.min !== undefined) input.min = String(field.min);
      if (field.max !== undefined) input.max = String(field.max);
      input.className =
        'flex-1 min-w-0 bg-transparent text-sm sm:text-base font-medium text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none';
      input.addEventListener('input', () => {
        fieldValues[field.name] = input.value;
      });

      inputBox.appendChild(input);

      if (field.pasteButton) {
        const clearBtn = document.createElement('button');
        clearBtn.type = 'button';
        clearBtn.className =
          'p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer ' +
          (initialVal ? '' : 'hidden');
        clearBtn.setAttribute('aria-label', 'Bersihkan input');
        clearBtn.appendChild(createIcon('x', 16));

        const pasteBtn = document.createElement('button');
        pasteBtn.type = 'button';
        pasteBtn.className =
          'inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-bold border border-[var(--border-ink)]/30 bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-muted)] cursor-pointer shrink-0';
        pasteBtn.setAttribute('aria-label', 'Tempel dari clipboard');
        pasteBtn.appendChild(createIcon('clipboard', 14));
        const pasteTxt = document.createElement('span');
        pasteTxt.textContent = 'Tempel';
        pasteBtn.appendChild(pasteTxt);

        input.addEventListener('input', () => {
          clearBtn.classList.toggle('hidden', !input.value.trim());
        });
        clearBtn.addEventListener('click', () => {
          input.value = '';
          fieldValues[field.name] = '';
          clearBtn.classList.add('hidden');
          input.focus();
        });
        pasteBtn.addEventListener('click', async () => {
          try {
            const clip = await navigator.clipboard.readText();
            if (clip && clip.trim()) {
              input.value = clip.trim();
              fieldValues[field.name] = clip.trim();
              clearBtn.classList.remove('hidden');
              showToast('Ditempel dari clipboard');
            } else {
              showToast('Clipboard kosong');
            }
          } catch {
            showToast('Silakan tempel manual (Ctrl+V)');
            input.focus();
          }
        });

        inputBox.append(clearBtn, pasteBtn);
      }

      fieldInputs[field.name] = input;
      group.append(labelRow, inputBox);
    }

    if (field.helpText) {
      const help = document.createElement('p');
      help.className = 'text-xs text-[var(--text-muted)]';
      help.textContent = field.helpText;
      group.appendChild(help);
    }

    if (field.showWhenField) {
      const syncVisibility = () => {
        const visible = fieldValues[field.showWhenField] === field.showWhenValue;
        group.classList.toggle('hidden', !visible);
      };
      conditionalUpdaters.push(syncVisibility);
      syncVisibility();
    }

    return group;
  };

  standardFields.forEach((f) => form.appendChild(renderField(f)));

  if (advancedFields.length > 0) {
    const advDetails = document.createElement('details');
    advDetails.className =
      'rounded-xl border-2 border-[var(--border-ink)]/50 bg-[var(--bg-surface-muted)] px-4 py-2.5';
    const advSummary = document.createElement('summary');
    advSummary.className =
      'cursor-pointer text-xs sm:text-sm font-bold text-[var(--text-secondary)] select-none flex items-center justify-between';
    const advLabel = document.createElement('span');
    advLabel.textContent = 'Advanced options (Opsi Lanjutan)';
    advSummary.append(advLabel, createIcon('chevronDown', 16));
    const advBody = document.createElement('div');
    advBody.className = 'pt-3 pb-1 flex flex-col gap-3';
    advancedFields.forEach((f) => advBody.appendChild(renderField(f)));
    advDetails.append(advSummary, advBody);
    form.appendChild(advDetails);
  }

  const warningBanner = document.createElement('p');
  warningBanner.className =
    'hidden text-xs font-semibold px-3 py-2 rounded-lg border border-[var(--border-ink)] bg-[var(--pop-butter)] text-[#111111]';
  form.appendChild(warningBanner);

  const submitBtn = document.createElement('button');
  submitBtn.type = 'submit';
  submitBtn.className =
    'trove-btn trove-btn-primary w-full sm:w-auto sm:self-start min-h-[50px] px-6';
  submitBtn.appendChild(createIcon(tool.icon, 18));
  const submitTxt = document.createElement('span');
  submitTxt.textContent = tool.submitLabel || 'Proses';
  submitBtn.appendChild(submitTxt);
  if (tool.parserKind !== 'random-anime') {
    form.appendChild(submitBtn);
  }

  // History dropdown untuk tool yang punya field `url`
  const historyWrap = document.createElement('div');
  const renderHistoryBar = () => {
    historyWrap.innerHTML = '';
    if (!fieldInputs.url) return;
    const items = loadHistory(tool.id);
    if (items.length === 0) return;

    historyWrap.className = 'mt-4 pt-4 border-t border-[var(--border-ink)]/15 flex items-center gap-2';
    const histDropdown = createDropdown({
      ariaLabel: 'Riwayat tautan terakhir',
      placeholder: 'Riwayat terakhir...',
      value: '',
      alwaysEmitOnSelect: true,
      className: 'w-full sm:w-80 max-w-full',
      triggerClassName: '!min-h-[40px] !bg-[var(--bg-surface-muted)] font-mono !text-xs',
      options: items.map((histUrl) => ({
        value: histUrl,
        label: histUrl.replace(/^https?:\/\//, '').slice(0, 56),
        icon: 'link',
      })),
      onChange: (val) => {
        if (!val) return;
        fieldInputs.url.value = val;
        fieldValues.url = val;
        executeSubmit();
      },
    });

    historyWrap.appendChild(histDropdown);
  };

  card.append(form, historyWrap);
  if (tool.sourceName && tool.parserKind !== 'random-anime') {
    const srcFooter = document.createElement('p');
    srcFooter.className = 'mt-3 text-[11px] font-semibold text-[var(--text-muted)]';
    srcFooter.textContent = `Sumber: ${tool.sourceName}`;
    card.appendChild(srcFooter);
  }
  cardWrap.append(tab, card);

  // Result Area + Blob URL Cleanup
  const resultArea = document.createElement('div');
  resultArea.id = 'tool-result-area';

  /** @type {string[]} */
  let activeBlobUrls = [];
  const clearResultArea = () => {
    activeBlobUrls.forEach((u) => URL.revokeObjectURL(u));
    activeBlobUrls = [];
    resultArea.innerHTML = '';
  };
  const cleanupToolBlobs = () => {
    activeBlobUrls.forEach((u) => URL.revokeObjectURL(u));
    activeBlobUrls = [];
    window.removeEventListener('trove:route-change', cleanupToolBlobs);
  };
  window.addEventListener('trove:route-change', cleanupToolBlobs);

  let isLoading = false;

  const executeSubmit = async () => {
    if (isLoading) return;

    // Sinkronkan nilai terbaru dari seluruh input DOM
    for (const [key, inputEl] of Object.entries(fieldInputs)) {
      fieldValues[key] = inputEl.value;
    }

    if (tool.requiresSettingKey && !getSetting(tool.requiresSettingKey, '')) {
      clearResultArea();
      const goBtn = document.createElement('button');
      goBtn.type = 'button';
      goBtn.className = 'trove-btn trove-btn-primary text-xs';
      goBtn.appendChild(createIcon('settings', 16));
      const gTxt = document.createElement('span');
      gTxt.textContent = 'Buka Pengaturan';
      goBtn.appendChild(gTxt);
      goBtn.addEventListener('click', () => navigate('#/pengaturan'));

      resultArea.appendChild(
        createErrorBox(
          tool.missingKeyMessage || 'Isi API Key terlebih dahulu di Pengaturan.',
          null,
          showToast,
          goBtn
        )
      );
      return;
    }

    const validation = tool.validate(fieldValues, fieldFiles);
    warningBanner.classList.add('hidden');

    if (!validation.valid) {
      clearResultArea();
      resultArea.appendChild(createErrorBox(validation.error || 'Input tidak valid.'));
      return;
    }

    if (validation.warning) {
      warningBanner.textContent = validation.warning;
      warningBanner.classList.remove('hidden');
    }

    isLoading = true;
    submitBtn.disabled = true;
    submitTxt.textContent = 'Memproses...';
    clearResultArea();

    const skeleton = createLoadingSkeleton(
      tool.parserKind === 'random-anime'
        ? 'Loading...'
        : tool.tipe === 'local-image'
          ? 'Menghapus background gambar...'
          : tool.tipe === 'binary'
            ? tool.mediaKind === 'video'
              ? 'Sedang membuat video...'
              : 'Sedang memproses gambar...'
            : 'Sedang mengambil data dari API...',
      tool.tipe === 'local-image'
    );
    resultArea.appendChild(skeleton);

    try {
      if (tool.tipe === 'local-image' && tool.parserKind === 'local-bg-remover') {
        const sourceFile = fieldFiles.file;
        const result = await removeImageBackground(sourceFile, {
          mode: fieldValues.mode === 'canvas' ? 'canvas' : 'ai',
          tolerance: Number(fieldValues.tolerance || 35),
          onProgress: ({ stage, percent }) => skeleton.updateProgress?.(stage, percent),
        });
        clearResultArea();
        const node = renderLocalBgRemoverResult(result, sourceFile, showToast);
        if (node.dataset.blobUrls) {
          activeBlobUrls = JSON.parse(node.dataset.blobUrls);
        }
        resultArea.appendChild(node);
      } else if (tool.tipe === 'binary') {
        const requestUrl = tool.buildRequestUrl(fieldValues);
        const isVideo = tool.mediaKind === 'video' || tool.parserKind === 'blob-video';
        try {
          const blobInfo = await fetchBlob(requestUrl, {
            mediaKind: isVideo ? 'video' : 'image',
            invalidImageMessage: isVideo
              ? 'Gagal membuat video Brat. Coba ubah teks atau ulangi beberapa saat.'
              : tool.id === 'qr-code-maker'
                ? 'Gagal membuat QR code. Periksa koneksi atau teks yang dimasukkan.'
                : 'Gagal membuat gambar stiker. Coba ubah teks atau ulangi beberapa saat.',
          });
          clearResultArea();
          const node = isVideo
            ? renderBinaryVideoResult(blobInfo, tool, showToast)
            : renderBinaryImageResult(blobInfo, tool, showToast);
          if (node.dataset.blobUrls) {
            activeBlobUrls = JSON.parse(node.dataset.blobUrls);
          }
          resultArea.appendChild(node);
        } catch (blobErr) {
          if (
            !isVideo &&
            tool.allowDirectImageFallback &&
            blobErr instanceof ApiError &&
            blobErr.code === 'NETWORK_OR_CORS'
          ) {
            clearResultArea();
            resultArea.appendChild(
              renderDirectImageRedirectResult(requestUrl, tool, showToast)
            );
          } else {
            throw blobErr;
          }
        }
      } else {
        const headers = tool.buildRequestHeaders ? tool.buildRequestHeaders() : {};
        const rawJson =
          tool.method === 'POST'
            ? await fetchJsonPost(
                tool.buildRequestUrl(fieldValues),
                tool.buildRequestBody ? tool.buildRequestBody(fieldValues) : {},
                headers
              )
            : await fetchJson(tool.buildRequestUrl(fieldValues), { headers });
        if (fieldValues.url) saveHistory(tool.id, normalizeInputUrl(fieldValues.url));
        renderHistoryBar();
        clearResultArea();

        let rendered;
        if (tool.parserKind === 'trove-tiktok') {
          rendered = renderTroveTikTokResult(
            rawJson,
            showToast,
            fieldValues.source === 'nexa' ? 'nexa' : 'trove'
          );
        } else if (tool.parserKind === 'random-anime') {
          rendered = renderRandomAnimeResult(rawJson, tool, showToast, executeSubmit);
        } else if (tool.parserKind === 'random-image') {
          rendered = renderRandomImageResult(rawJson, tool, showToast, executeSubmit);
        } else if (tool.parserKind === 'media' && tool.id === 'instagram-downloader') {
          rendered = renderInstagramResult(
            rawJson,
            tool,
            showToast,
            fieldValues.source || 'trove',
            normalizeInputUrl(fieldValues.url || '')
          );
        } else if (tool.parserKind === 'media') {
          rendered = renderMediaResult(rawJson, tool, showToast, fieldValues.source || '');
        } else if (tool.parserKind === 'mediafire') {
          rendered = renderMediafireResult(rawJson, showToast);
        } else if (tool.parserKind === 'bypass') {
          rendered = renderBypassResult(
            rawJson,
            normalizeInputUrl(fieldValues.url || ''),
            showToast
          );
        } else {
          rendered = renderStatusJsonResult(rawJson, tool, showToast);
        }
        resultArea.appendChild(rendered);
      }
    } catch (err) {
      let msg =
        tool.parserKind === 'random-anime'
          ? 'Gagal mengambil gambar. Coba lagi.'
          : tool.parserKind === 'trove-tiktok'
            ? 'Gagal mengambil data. Pastikan link TikTok valid atau coba lagi nanti.'
            : err instanceof ApiError
              ? err.message
              : err instanceof Error
                ? err.message
                : 'Gagal memproses permintaan, coba lagi beberapa saat.';
      if (
        tool.id === 'stdapi-downloader' &&
        err instanceof ApiError &&
        err.code === 'NETWORK_OR_CORS'
      ) {
        msg =
          'Layanan StdAPI belum berjalan. Ikuti petunjuk di atas untuk menjalankannya di komputer/server kamu.';
      }
      const raw = err instanceof ApiError ? err.raw : null;
      clearResultArea();
      let retryAction = null;
      if (tool.parserKind === 'random-anime') {
        retryAction = document.createElement('button');
        retryAction.type = 'button';
        retryAction.className = 'trove-btn trove-btn-primary text-xs';
        retryAction.appendChild(createIcon('refresh', 16));
        const rTxt = document.createElement('span');
        rTxt.textContent = 'Ganti Anime';
        retryAction.appendChild(rTxt);
        retryAction.addEventListener('click', () => executeSubmit());
      }
      resultArea.appendChild(createErrorBox(msg, raw, showToast, retryAction));
    } finally {
      isLoading = false;
      submitBtn.disabled = false;
      submitTxt.textContent = tool.submitLabel || 'Proses';
    }
  };

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    executeSubmit();
  });

  renderHistoryBar();
  section.append(topRow, cardWrap, resultArea);

  if ((initialParams.url && fieldInputs.url) || tool.autoFetch) {
    queueMicrotask(() => executeSubmit());
  }

  return section;
}
