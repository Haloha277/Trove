import JSZip from 'jszip';
import { createIcon } from '../../icons.js';
import {
  createAlertBox,
  createDropZone,
  formatBytes,
  getFileExtension,
  replaceFileExtension,
  triggerBlobDownload,
} from './shared.js';

const MAX_IMAGE_FILES = 25;
const MAX_IMAGE_BYTES = 30 * 1024 * 1024; // 30 MB
const SUPPORTED_IMAGE_EXTS = new Set(['png', 'jpg', 'jpeg', 'webp', 'gif', 'bmp', 'svg', 'ico', 'avif']);

function detectCanvasMimeSupport(mime) {
  try {
    const c = document.createElement('canvas');
    c.width = 2;
    c.height = 2;
    const url = c.toDataURL(mime);
    return url.startsWith(`data:${mime}`);
  } catch {
    return false;
  }
}

function getAvailableImageTargets() {
  const targets = [
    { value: 'png', label: 'PNG (.png) — Lossless & Transparan', mime: 'image/png', lossy: false, supportsAlpha: true },
    { value: 'jpeg', label: 'JPEG (.jpg) — Ukuran Ringkas', mime: 'image/jpeg', lossy: true, supportsAlpha: false },
  ];
  if (detectCanvasMimeSupport('image/webp')) {
    targets.push({
      value: 'webp',
      label: 'WebP (.webp) — Modern & Ringan',
      mime: 'image/webp',
      lossy: true,
      supportsAlpha: true,
    });
  }
  if (detectCanvasMimeSupport('image/avif')) {
    targets.push({
      value: 'avif',
      label: 'AVIF (.avif) — Kompresi Tinggi',
      mime: 'image/avif',
      lossy: true,
      supportsAlpha: true,
    });
  }
  targets.push(
    { value: 'bmp', label: 'BMP (.bmp) — Bitmap Tanpa Kompresi', mime: 'image/bmp', lossy: false, supportsAlpha: false },
    { value: 'ico', label: 'ICO (.ico) — Ikon / Favicon (maks 256px)', mime: 'image/x-icon', lossy: false, supportsAlpha: true }
  );
  return targets;
}

function encodeBmpFromImageData(imageData) {
  const { width, height, data } = imageData;
  const rowSize = Math.floor((24 * width + 31) / 32) * 4;
  const pixelArraySize = rowSize * height;
  const fileSize = 54 + pixelArraySize;
  const buf = new ArrayBuffer(fileSize);
  const view = new DataView(buf);

  // BITMAPFILEHEADER
  view.setUint8(0, 0x42); // 'B'
  view.setUint8(1, 0x4d); // 'M'
  view.setUint32(2, fileSize, true);
  view.setUint32(10, 54, true);

  // BITMAPINFOHEADER
  view.setUint32(14, 40, true);
  view.setInt32(18, width, true);
  view.setInt32(22, height, true);
  view.setUint16(26, 1, true);
  view.setUint16(28, 24, true);
  view.setUint32(34, pixelArraySize, true);

  const bytes = new Uint8Array(buf);
  for (let y = 0; y < height; y++) {
    const srcY = height - 1 - y;
    const dstRow = 54 + y * rowSize;
    for (let x = 0; x < width; x++) {
      const srcIdx = (srcY * width + x) * 4;
      const dstIdx = dstRow + x * 3;
      bytes[dstIdx] = data[srcIdx + 2]; // B
      bytes[dstIdx + 1] = data[srcIdx + 1]; // G
      bytes[dstIdx + 2] = data[srcIdx]; // R
    }
  }
  return new Blob([buf], { type: 'image/bmp' });
}

function canvasToBlob(canvas, mime, quality) {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error(`Browser gagal membuat file berformat ${mime}.`));
      },
      mime,
      quality
    );
  });
}

async function encodeIcoFromCanvas(sourceCanvas) {
  const size = Math.min(256, Math.max(16, Math.max(sourceCanvas.width, sourceCanvas.height)));
  const iconCanvas = document.createElement('canvas');
  iconCanvas.width = size;
  iconCanvas.height = size;
  const ctx = iconCanvas.getContext('2d');
  if (!ctx) throw new Error('Kanvas 2D tidak tersedia.');

  const scale = Math.min(size / sourceCanvas.width, size / sourceCanvas.height);
  const drawW = Math.max(1, Math.round(sourceCanvas.width * scale));
  const drawH = Math.max(1, Math.round(sourceCanvas.height * scale));
  const dx = Math.floor((size - drawW) / 2);
  const dy = Math.floor((size - drawH) / 2);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(sourceCanvas, dx, dy, drawW, drawH);

  const pngBlob = await canvasToBlob(iconCanvas, 'image/png');
  const pngBytes = new Uint8Array(await pngBlob.arrayBuffer());
  const headerSize = 6 + 16;
  const icoBuf = new ArrayBuffer(headerSize + pngBytes.byteLength);
  const view = new DataView(icoBuf);

  // ICONDIR
  view.setUint16(0, 0, true);
  view.setUint16(2, 1, true); // 1 = ICO
  view.setUint16(4, 1, true); // 1 image

  // ICONDIRENTRY
  view.setUint8(6, size >= 256 ? 0 : size);
  view.setUint8(7, size >= 256 ? 0 : size);
  view.setUint8(8, 0);
  view.setUint8(9, 0);
  view.setUint16(10, 1, true);
  view.setUint16(12, 32, true);
  view.setUint32(14, pngBytes.byteLength, true);
  view.setUint32(18, headerSize, true);

  new Uint8Array(icoBuf, headerSize).set(pngBytes);
  return new Blob([icoBuf], { type: 'image/x-icon' });
}

function loadImageElement(file) {
  return new Promise((resolve, reject) => {
    const ext = getFileExtension(file.name);
    const isSvg = ext === 'svg' || file.type === 'image/svg+xml';

    if (isSvg) {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('Gagal membaca file SVG.'));
      reader.onload = () => {
        const svgText = String(reader.result || '');
        const blob = new Blob([svgText], { type: 'image/svg+xml;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const img = new Image();
        img.onload = () => {
          URL.revokeObjectURL(url);
          const w = img.naturalWidth || 1024;
          const h = img.naturalHeight || 1024;
          resolve({ drawable: img, width: w, height: h });
        };
        img.onerror = () => {
          URL.revokeObjectURL(url);
          reject(new Error('File SVG tidak valid atau mengandung elemen yang diblokir browser.'));
        };
        img.src = url;
      };
      reader.readAsText(file);
      return;
    }

    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      if (!img.naturalWidth || !img.naturalHeight) {
        reject(new Error('Dimensi gambar tidak terbaca.'));
        return;
      }
      resolve({ drawable: img, width: img.naturalWidth, height: img.naturalHeight });
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error(`Format gambar "${file.name}" tidak dapat didekode oleh browser ini.`));
    };
    img.src = url;
  });
}

async function convertSingleImage(file, options) {
  const { drawable, width: origW, height: origH } = await loadImageElement(file);

  let targetW = origW;
  let targetH = origH;
  if (options.maxWidth > 0 && origW > options.maxWidth) {
    targetW = options.maxWidth;
    targetH = Math.max(1, Math.round((origH * targetW) / origW));
  }

  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Konteks Canvas 2D tidak tersedia.');

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  if (!options.target.supportsAlpha) {
    ctx.fillStyle = options.bgColor || '#ffffff';
    ctx.fillRect(0, 0, targetW, targetH);
  }
  ctx.drawImage(drawable, 0, 0, targetW, targetH);

  let outBlob;
  if (options.target.value === 'bmp') {
    const imgData = ctx.getImageData(0, 0, targetW, targetH);
    outBlob = encodeBmpFromImageData(imgData);
  } else if (options.target.value === 'ico') {
    outBlob = await encodeIcoFromCanvas(canvas);
  } else {
    const q = options.target.lossy ? options.quality / 100 : undefined;
    outBlob = await canvasToBlob(canvas, options.target.mime, q);
  }

  const ext = options.target.value === 'jpeg' ? 'jpg' : options.target.value;
  return {
    outputName: replaceFileExtension(file.name, ext),
    blob: outBlob,
    origWidth: origW,
    origHeight: origH,
    outWidth: options.target.value === 'ico' ? Math.min(256, Math.max(16, Math.max(targetW, targetH))) : targetW,
    outHeight: options.target.value === 'ico' ? Math.min(256, Math.max(16, Math.max(targetW, targetH))) : targetH,
  };
}

export function renderImageConverterPanel({ lifecycle, showToast }) {
  const panel = document.createElement('div');
  panel.className = 'flex flex-col gap-5';

  const targets = getAvailableImageTargets();

  /** @type {Array<{ id: string, file: File, previewUrl: string, status: 'ready' | 'converting' | 'done' | 'error', error?: string, result?: { outputName: string, blob: Blob, resultUrl: string, origWidth: number, origHeight: number, outWidth: number, outHeight: number } }>} */
  let items = [];
  let isConverting = false;

  // Controls state
  let selectedFormat = targets[0].value;
  let quality = 90;
  let maxWidth = 0; // 0 = original
  let bgColor = '#ffffff';

  // 1. Dropzone
  const { element: dropzone } = createDropZone({
    id: 'fc-image-input',
    accept: 'image/png,image/jpeg,image/webp,image/gif,image/bmp,image/svg+xml,image/x-icon,image/avif,.png,.jpg,.jpeg,.webp,.gif,.bmp,.svg,.ico,.avif',
    multiple: true,
    icon: 'image',
    accentClass: 'bg-[var(--pop-violet)] text-[#111111]',
    title: 'Pilih atau seret file gambar ke sini',
    subtitle: 'Mendukung PNG, JPG, WebP, GIF, BMP, SVG, ICO, dan AVIF. Seluruh konversi berjalan lokal di browser.',
    hint: `Maksimal ${MAX_IMAGE_FILES} file per batch · Maksimal ${formatBytes(MAX_IMAGE_BYTES)} per gambar`,
    onFiles: (files) => handleAddFiles(files),
  });

  // 2. Settings Card
  const settingsCard = document.createElement('div');
  settingsCard.className = 'trove-surface rounded-2xl p-4 sm:p-5 flex flex-col gap-4';

  const settingsGrid = document.createElement('div');
  settingsGrid.className = 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5';

  // Target Format
  const fmtWrap = document.createElement('div');
  fmtWrap.className = 'flex flex-col gap-1.5';
  const fmtLabel = document.createElement('label');
  fmtLabel.htmlFor = 'fc-img-format';
  fmtLabel.className = 'text-xs font-extrabold uppercase tracking-wider text-[var(--text-secondary)]';
  fmtLabel.textContent = 'Format Tujuan';
  const fmtSelect = document.createElement('select');
  fmtSelect.id = 'fc-img-format';
  fmtSelect.className =
    'min-h-[44px] px-3 rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-canvas)] text-sm font-bold text-[var(--text-primary)] cursor-pointer';
  targets.forEach((t) => {
    const opt = document.createElement('option');
    opt.value = t.value;
    opt.textContent = t.label;
    fmtSelect.appendChild(opt);
  });
  fmtWrap.append(fmtLabel, fmtSelect);

  // Quality Slider
  const qualWrap = document.createElement('div');
  qualWrap.className = 'flex flex-col gap-1.5';
  const qualHeader = document.createElement('div');
  qualHeader.className = 'flex items-center justify-between gap-2';
  const qualLabel = document.createElement('label');
  qualLabel.htmlFor = 'fc-img-quality';
  qualLabel.className = 'text-xs font-extrabold uppercase tracking-wider text-[var(--text-secondary)]';
  qualLabel.textContent = 'Kualitas Kompresi';
  const qualVal = document.createElement('span');
  qualVal.className = 'text-xs font-extrabold tabular-nums text-[var(--text-primary)]';
  qualVal.textContent = `${quality}%`;
  qualHeader.append(qualLabel, qualVal);

  const qualRange = document.createElement('input');
  qualRange.id = 'fc-img-quality';
  qualRange.type = 'range';
  qualRange.min = '10';
  qualRange.max = '100';
  qualRange.step = '5';
  qualRange.value = String(quality);
  qualRange.className = 'w-full min-h-[44px] accent-[#111111] dark:accent-[#FFD014] cursor-pointer';
  qualWrap.append(qualHeader, qualRange);

  // Resize Width
  const sizeWrap = document.createElement('div');
  sizeWrap.className = 'flex flex-col gap-1.5';
  const sizeLabel = document.createElement('label');
  sizeLabel.htmlFor = 'fc-img-resize';
  sizeLabel.className = 'text-xs font-extrabold uppercase tracking-wider text-[var(--text-secondary)]';
  sizeLabel.textContent = 'Resolusi Maksimal';
  const sizeSelect = document.createElement('select');
  sizeSelect.id = 'fc-img-resize';
  sizeSelect.className =
    'min-h-[44px] px-3 rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-canvas)] text-sm font-bold text-[var(--text-primary)] cursor-pointer';
  [
    { value: '0', label: 'Ukuran Asli (100%)' },
    { value: '1920', label: 'Maks Lebar 1920px (FHD)' },
    { value: '1280', label: 'Maks Lebar 1280px (HD)' },
    { value: '800', label: 'Maks Lebar 800px (Web)' },
    { value: '512', label: 'Maks Lebar 512px (Ikon)' },
  ].forEach((s) => {
    const opt = document.createElement('option');
    opt.value = s.value;
    opt.textContent = s.label;
    sizeSelect.appendChild(opt);
  });
  sizeWrap.append(sizeLabel, sizeSelect);

  // Background fill (for non-alpha formats)
  const bgWrap = document.createElement('div');
  bgWrap.className = 'flex flex-col gap-1.5';
  const bgLabel = document.createElement('label');
  bgLabel.htmlFor = 'fc-img-bg';
  bgLabel.className = 'text-xs font-extrabold uppercase tracking-wider text-[var(--text-secondary)]';
  bgLabel.textContent = 'Warna Latar (Non-Transparan)';
  const bgRow = document.createElement('div');
  bgRow.className = 'flex items-center gap-2 min-h-[44px] px-3 rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-canvas)]';
  const bgInput = document.createElement('input');
  bgInput.id = 'fc-img-bg';
  bgInput.type = 'color';
  bgInput.value = bgColor;
  bgInput.className = 'w-8 h-8 rounded border border-[var(--border-ink)] cursor-pointer bg-transparent';
  const bgHex = document.createElement('span');
  bgHex.className = 'text-xs font-mono font-bold text-[var(--text-primary)]';
  bgHex.textContent = bgColor.toUpperCase();
  bgRow.append(bgInput, bgHex);
  bgWrap.append(bgLabel, bgRow);

  settingsGrid.append(fmtWrap, qualWrap, sizeWrap, bgWrap);

  const actionRow = document.createElement('div');
  actionRow.className = 'flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[var(--border-ink)]/15';

  const queueSummary = document.createElement('p');
  queueSummary.className = 'text-xs sm:text-sm font-bold text-[var(--text-secondary)] tabular-nums';

  const btnGroup = document.createElement('div');
  btnGroup.className = 'flex flex-wrap items-center gap-2.5 w-full sm:w-auto';

  const clearBtn = document.createElement('button');
  clearBtn.type = 'button';
  clearBtn.className = 'trove-btn trove-btn-secondary !min-h-[44px] text-xs sm:text-sm';
  clearBtn.appendChild(createIcon('trash', 16));
  const clearTxt = document.createElement('span');
  clearTxt.textContent = 'Bersihkan';
  clearBtn.appendChild(clearTxt);

  const zipAllBtn = document.createElement('button');
  zipAllBtn.type = 'button';
  zipAllBtn.className = 'trove-btn trove-btn-secondary !min-h-[44px] text-xs sm:text-sm hidden';
  zipAllBtn.appendChild(createIcon('fileArchive', 16));
  const zipAllTxt = document.createElement('span');
  zipAllTxt.textContent = 'Unduh Semua (ZIP)';
  zipAllBtn.appendChild(zipAllTxt);

  const convertBtn = document.createElement('button');
  convertBtn.type = 'button';
  convertBtn.className = 'trove-btn trove-btn-primary !min-h-[44px] flex-1 sm:flex-initial justify-center';
  const convertIconSlot = document.createElement('span');
  convertIconSlot.appendChild(createIcon('refresh', 17));
  const convertTxt = document.createElement('span');
  convertTxt.textContent = 'Konversi Gambar';
  convertBtn.append(convertIconSlot, convertTxt);

  btnGroup.append(clearBtn, zipAllBtn, convertBtn);
  actionRow.append(queueSummary, btnGroup);
  settingsCard.append(settingsGrid, actionRow);

  const errorSlot = document.createElement('div');
  const listSlot = document.createElement('div');
  listSlot.className = 'flex flex-col gap-3';

  const syncControlStates = () => {
    const activeTarget = targets.find((t) => t.value === selectedFormat) || targets[0];
    qualRange.disabled = !activeTarget.lossy || isConverting;
    qualWrap.classList.toggle('opacity-50', !activeTarget.lossy);
    bgInput.disabled = activeTarget.supportsAlpha || isConverting;
    bgWrap.classList.toggle('opacity-50', activeTarget.supportsAlpha);

    fmtSelect.disabled = isConverting;
    sizeSelect.disabled = isConverting;
    clearBtn.disabled = items.length === 0 || isConverting;
    convertBtn.disabled = items.length === 0 || isConverting;

    const doneCount = items.filter((it) => it.status === 'done' && it.result).length;
    zipAllBtn.classList.toggle('hidden', doneCount < 2);
    zipAllBtn.disabled = isConverting || doneCount < 2;

    if (items.length === 0) {
      queueSummary.textContent = 'Belum ada gambar dipilih.';
    } else {
      const totalSize = items.reduce((acc, it) => acc + it.file.size, 0);
      queueSummary.textContent = `${items.length} gambar · Total ${formatBytes(totalSize)}${
        doneCount > 0 ? ` · ${doneCount} selesai` : ''
      }`;
    }
  };

  const renderList = () => {
    listSlot.innerHTML = '';
    if (items.length === 0) {
      syncControlStates();
      return;
    }

    items.forEach((item) => {
      const row = document.createElement('div');
      row.className =
        'trove-surface-sm rounded-2xl p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5';

      const left = document.createElement('div');
      left.className = 'flex items-center gap-3 min-w-0 flex-1';

      const thumbWrap = document.createElement('div');
      thumbWrap.className =
        'w-16 h-16 rounded-xl border-2 border-[var(--border-ink)] trove-checkerboard overflow-hidden shrink-0 flex items-center justify-center';
      const thumb = document.createElement('img');
      thumb.src = item.result?.resultUrl || item.previewUrl;
      thumb.alt = item.file.name;
      thumb.className = 'w-full h-full object-contain';
      thumbWrap.appendChild(thumb);

      const meta = document.createElement('div');
      meta.className = 'min-w-0 flex flex-col gap-1';

      const nameEl = document.createElement('p');
      nameEl.className = 'text-sm font-extrabold text-[var(--text-primary)] truncate';
      nameEl.textContent = item.result ? item.result.outputName : item.file.name;

      const detailEl = document.createElement('p');
      detailEl.className = 'text-xs font-semibold text-[var(--text-secondary)] tabular-nums';

      if (item.status === 'ready') {
        detailEl.textContent = `Asli: ${formatBytes(item.file.size)} · Siap dikonversi ke ${selectedFormat.toUpperCase()}`;
      } else if (item.status === 'converting') {
        detailEl.textContent = 'Sedang memproses di browser...';
      } else if (item.status === 'error') {
        detailEl.className = 'text-xs font-bold text-[var(--state-error-text)]';
        detailEl.textContent = item.error || 'Gagal mengonversi gambar.';
      } else if (item.status === 'done' && item.result) {
        const diff = item.result.blob.size - item.file.size;
        const pct = item.file.size > 0 ? Math.round((diff / item.file.size) * 100) : 0;
        const pctLabel = pct === 0 ? '0%' : pct < 0 ? `${pct}%` : `+${pct}%`;
        detailEl.textContent = `${formatBytes(item.file.size)} → ${formatBytes(item.result.blob.size)} (${pctLabel}) · ${item.result.outWidth}×${item.result.outHeight}px`;
      }

      meta.append(nameEl, detailEl);
      left.append(thumbWrap, meta);

      const right = document.createElement('div');
      right.className = 'flex items-center gap-2 shrink-0 justify-end';

      if (item.status === 'done' && item.result) {
        const dlBtn = document.createElement('button');
        dlBtn.type = 'button';
        dlBtn.className = 'trove-btn trove-btn-primary !min-h-[40px] !px-3.5 text-xs';
        dlBtn.appendChild(createIcon('download', 15));
        const dlTxt = document.createElement('span');
        dlTxt.textContent = 'Unduh';
        dlBtn.appendChild(dlTxt);
        dlBtn.addEventListener('click', () => {
          triggerBlobDownload(item.result.blob, item.result.outputName);
        });
        right.appendChild(dlBtn);
      }

      const removeBtn = document.createElement('button');
      removeBtn.type = 'button';
      removeBtn.className = 'trove-icon-btn !min-w-[40px] !min-h-[40px]';
      removeBtn.setAttribute('aria-label', `Hapus ${item.file.name}`);
      removeBtn.disabled = isConverting;
      removeBtn.appendChild(createIcon('x', 16));
      removeBtn.addEventListener('click', () => {
        lifecycle.revokeUrl(item.previewUrl);
        if (item.result?.resultUrl) lifecycle.revokeUrl(item.result.resultUrl);
        items = items.filter((it) => it.id !== item.id);
        renderList();
      });
      right.appendChild(removeBtn);

      row.append(left, right);
      listSlot.appendChild(row);
    });

    syncControlStates();
  };

  const handleAddFiles = (incomingFiles) => {
    errorSlot.innerHTML = '';
    const rejected = [];
    const accepted = [];

    for (const file of incomingFiles) {
      if (items.length + accepted.length >= MAX_IMAGE_FILES) {
        rejected.push(`${file.name} (batas ${MAX_IMAGE_FILES} gambar per batch tercapai)`);
        continue;
      }
      const ext = getFileExtension(file.name);
      const validType = file.type.startsWith('image/') || SUPPORTED_IMAGE_EXTS.has(ext);
      if (!validType) {
        rejected.push(`${file.name} (format bukan gambar yang didukung)`);
        continue;
      }
      if (file.size === 0) {
        rejected.push(`${file.name} (file kosong)`);
        continue;
      }
      if (file.size > MAX_IMAGE_BYTES) {
        rejected.push(`${file.name} (melebihi batas ${formatBytes(MAX_IMAGE_BYTES)})`);
        continue;
      }
      accepted.push({
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        file,
        previewUrl: lifecycle.trackUrl(URL.createObjectURL(file)),
        status: 'ready',
      });
    }

    if (accepted.length > 0) {
      items = [...items, ...accepted];
      renderList();
    }

    if (rejected.length > 0) {
      errorSlot.appendChild(
        createAlertBox({
          tone: 'error',
          title: 'Sebagian file tidak dapat ditambahkan',
          message: rejected.slice(0, 3).join('; ') + (rejected.length > 3 ? ` (+${rejected.length - 3} lainnya)` : ''),
        })
      );
    }
  };

  fmtSelect.addEventListener('change', () => {
    selectedFormat = fmtSelect.value;
    items = items.map((it) => {
      if (it.result?.resultUrl) lifecycle.revokeUrl(it.result.resultUrl);
      return { id: it.id, file: it.file, previewUrl: it.previewUrl, status: 'ready' };
    });
    renderList();
  });

  qualRange.addEventListener('input', () => {
    quality = Number(qualRange.value) || 90;
    qualVal.textContent = `${quality}%`;
  });

  sizeSelect.addEventListener('change', () => {
    maxWidth = Number(sizeSelect.value) || 0;
  });

  bgInput.addEventListener('input', () => {
    bgColor = bgInput.value;
    bgHex.textContent = bgColor.toUpperCase();
  });

  clearBtn.addEventListener('click', () => {
    items.forEach((it) => {
      lifecycle.revokeUrl(it.previewUrl);
      if (it.result?.resultUrl) lifecycle.revokeUrl(it.result.resultUrl);
    });
    items = [];
    errorSlot.innerHTML = '';
    renderList();
  });

  convertBtn.addEventListener('click', async () => {
    if (isConverting || items.length === 0) return;
    isConverting = true;
    errorSlot.innerHTML = '';
    convertIconSlot.innerHTML = '';
    convertIconSlot.appendChild(createIcon('loader', 17, 'trove-spin'));
    convertTxt.textContent = 'Mengonversi...';
    syncControlStates();

    const target = targets.find((t) => t.value === selectedFormat) || targets[0];
    let successCount = 0;

    for (const item of items) {
      item.status = 'converting';
      if (item.result?.resultUrl) lifecycle.revokeUrl(item.result.resultUrl);
      delete item.result;
      delete item.error;
      renderList();

      try {
        const converted = await convertSingleImage(item.file, {
          target,
          quality,
          maxWidth,
          bgColor,
        });
        item.status = 'done';
        item.result = {
          ...converted,
          resultUrl: lifecycle.trackUrl(URL.createObjectURL(converted.blob)),
        };
        successCount += 1;
      } catch (err) {
        item.status = 'error';
        item.error = err instanceof Error ? err.message : 'Gagal mengonversi gambar.';
      }
      renderList();
    }

    isConverting = false;
    convertIconSlot.innerHTML = '';
    convertIconSlot.appendChild(createIcon('refresh', 17));
    convertTxt.textContent = 'Konversi Gambar';
    syncControlStates();

    if (successCount > 0) {
      showToast(`${successCount} gambar berhasil dikonversi ke ${target.value.toUpperCase()}`);
    } else {
      showToast('Gagal mengonversi gambar yang dipilih', 'error');
    }
  });

  zipAllBtn.addEventListener('click', async () => {
    const doneItems = items.filter((it) => it.status === 'done' && it.result);
    if (doneItems.length === 0 || isConverting) return;

    zipAllBtn.disabled = true;
    zipAllTxt.textContent = 'Menyiapkan ZIP...';
    try {
      const zip = new JSZip();
      const usedNames = new Map();
      doneItems.forEach((it) => {
        let name = it.result.outputName;
        const count = usedNames.get(name) || 0;
        usedNames.set(name, count + 1);
        if (count > 0) {
          const dot = name.lastIndexOf('.');
          name = dot > 0 ? `${name.slice(0, dot)}_${count + 1}${name.slice(dot)}` : `${name}_${count + 1}`;
        }
        zip.file(name, it.result.blob);
      });
      const blob = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE', compressionOptions: { level: 6 } });
      triggerBlobDownload(blob, `trove-images-${selectedFormat}-${doneItems.length}.zip`);
      showToast('Semua hasil gambar berhasil diunduh sebagai ZIP');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal membuat ZIP hasil gambar.', 'error');
    } finally {
      zipAllTxt.textContent = 'Unduh Semua (ZIP)';
      syncControlStates();
    }
  });

  syncControlStates();
  panel.append(dropzone, settingsCard, errorSlot, listSlot);
  return panel;
}
