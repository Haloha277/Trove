import { createIcon } from '../icons.js';
import { formatHumanFileSize } from '../api.js';
import { createInfoErrorBox, createSourceBar } from '../info/shared.js';

const TESSERACT_CDN = 'https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js';

function ensureTesseract() {
  if (typeof window !== 'undefined' && window.Tesseract) {
    return Promise.resolve(window.Tesseract);
  }
  return new Promise((resolve, reject) => {
    const existing = document.querySelector(`script[src="${TESSERACT_CDN}"]`);
    if (existing) {
      const finish = () => {
        if (window.Tesseract) resolve(window.Tesseract);
        else reject(new Error('Library Tesseract.js gagal dimuat dari CDN.'));
      };
      existing.addEventListener('load', finish, { once: true });
      existing.addEventListener(
        'error',
        () => reject(new Error('Gagal mengunduh Tesseract.js dari CDN.')),
        { once: true }
      );
      setTimeout(() => {
        if (window.Tesseract) resolve(window.Tesseract);
      }, 2500);
      return;
    }

    const script = document.createElement('script');
    script.src = TESSERACT_CDN;
    script.async = true;
    script.onload = () => {
      if (window.Tesseract) resolve(window.Tesseract);
      else reject(new Error('Library Tesseract.js tidak tersedia setelah dimuat.'));
    };
    script.onerror = () => reject(new Error('Gagal mengunduh Tesseract.js dari CDN.'));
    document.head.appendChild(script);
  });
}

function escapeXml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function readImageDimensions(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        resolve({
          img,
          width: img.naturalWidth || img.width || 1080,
          height: img.naturalHeight || img.height || 1920,
          dataUrl: String(reader.result),
        });
      };
      img.onerror = () => reject(new Error('Gagal membaca dimensi screenshot.'));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error('Gagal membaca file screenshot.'));
    reader.readAsDataURL(file);
  });
}

function buildXmlFromTemplate(templateText, ocrText, params) {
  const cleanText = (ocrText || '').trim() || 'Teks kosong';
  const escapedText = escapeXml(cleanText);

  let xml = templateText.replace('TEXT_PLACEHOLDER', escapedText);

  const parser = new DOMParser();
  const doc = parser.parseFromString(xml, 'application/xml');
  if (doc.querySelector('parsererror')) {
    throw new Error('Hasil XML tidak valid saat divalidasi.');
  }

  const scene = doc.querySelector('scene');
  if (scene) {
    scene.setAttribute('width', String(params.width));
    scene.setAttribute('height', String(params.height));
    scene.setAttribute('exportWidth', String(params.width));
    scene.setAttribute('exportHeight', String(params.height));
    scene.setAttribute('fps', String(params.fps));
    scene.setAttribute('totalTime', String(params.durationMs));
  }

  const textLayer = doc.querySelector('text#text-placeholder') || doc.querySelector('text');
  if (textLayer) {
    textLayer.setAttribute('endTime', String(params.durationMs));
    textLayer.setAttribute('size', (24 * params.fontScale).toFixed(6));
    textLayer.setAttribute('font', `googlefonts?name=${params.font}&weight=500`);
    textLayer.setAttribute('wrapWidth', String(Math.max(320, Math.round(params.width * 0.8))));
    const loc = textLayer.querySelector('location');
    if (loc) {
      loc.setAttribute(
        'value',
        `${(params.width / 2).toFixed(6)},${(params.height / 2).toFixed(6)},0.000000`
      );
    }
    const contentEl = textLayer.querySelector('content');
    if (contentEl) {
      contentEl.textContent = cleanText;
    }
  }

  const serializer = new XMLSerializer();
  let serialized = serializer.serializeToString(doc);
  if (!serialized.startsWith('<?xml')) {
    serialized = `<?xml version="1.0" encoding="utf-8"?>\n${serialized}`;
  }
  return serialized;
}

function drawOcrPreviewCanvas(imageObj, lines = []) {
  const maxW = 540;
  const scale = imageObj.width > maxW ? maxW / imageObj.width : 1;
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(imageObj.width * scale));
  canvas.height = Math.max(1, Math.round(imageObj.height * scale));
  canvas.className = 'w-full h-auto rounded-lg block';

  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  ctx.drawImage(imageObj, 0, 0, canvas.width, canvas.height);

  if (Array.isArray(lines) && lines.length > 0) {
    ctx.lineWidth = 2;
    lines.forEach((line) => {
      const b = line?.bbox;
      if (!b) return;
      const x = b.x0 * scale;
      const y = b.y0 * scale;
      const w = (b.x1 - b.x0) * scale;
      const h = (b.y1 - b.y0) * scale;
      ctx.fillStyle = 'rgba(34, 197, 94, 0.14)';
      ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = '#22c55e';
      ctx.strokeRect(x, y, w, h);
    });
  }

  return canvas;
}

/**
 * Handler khusus untuk Tool Screenshot to Alight Motion XML (Template).
 */
export function renderScreenshotToAmXmlTool({ headerCard, showToast }) {
  const wrap = document.createElement('div');
  wrap.className = 'flex flex-col gap-5';

  // PENTING: Penjelasan keterbatasan wajib di UI
  const disclaimer = document.createElement('div');
  disclaimer.className =
    'mt-1 mb-5 px-4 py-3.5 rounded-xl border-2 border-[var(--border-ink)] bg-[var(--pop-butter)] text-[#111111] flex items-start gap-2.5 text-xs sm:text-sm font-bold leading-relaxed';
  disclaimer.appendChild(createIcon('alert', 18, 'shrink-0 mt-0.5'));
  const dTxt = document.createElement('span');
  dTxt.textContent =
    'Tool ini TIDAK bisa membuat struktur layer, keyframe, atau efek otomatis seperti di video referensi. Tool ini hanya mengisi teks ke dalam template XML yang sudah disiapkan.';
  disclaimer.appendChild(dTxt);
  headerCard.appendChild(disclaimer);

  let selectedFile = null;
  let loadedImageInfo = null;
  let cachedTemplateText = null;

  const form = document.createElement('form');
  form.className = 'flex flex-col gap-4';
  form.noValidate = true;

  // Upload Screenshot
  const fileInput = document.createElement('input');
  fileInput.id = 'am-ocr-file';
  fileInput.type = 'file';
  fileInput.accept = 'image/png,image/jpeg,image/webp';
  fileInput.className = 'sr-only';

  const dropzone = document.createElement('div');
  dropzone.className =
    'rounded-2xl border-2 border-dashed border-[var(--border-ink)] bg-[var(--bg-canvas)] p-5 text-center flex flex-col items-center gap-3 transition-colors';

  const chooseBtn = document.createElement('button');
  chooseBtn.type = 'button';
  chooseBtn.className = 'trove-btn trove-btn-primary';
  chooseBtn.appendChild(createIcon('upload', 18));
  const chooseTxt = document.createElement('span');
  chooseTxt.textContent = 'Pilih Screenshot Percakapan';
  chooseBtn.appendChild(chooseTxt);

  const fileMeta = document.createElement('p');
  fileMeta.className = 'text-xs sm:text-sm font-semibold text-[var(--text-secondary)]';
  fileMeta.textContent = 'Ketuk untuk pilih atau seret screenshot (PNG, JPG, WebP) ke sini.';

  const thumbPreview = document.createElement('img');
  thumbPreview.className =
    'hidden max-h-40 rounded-xl border-2 border-[var(--border-ink)] object-contain';
  thumbPreview.alt = 'Pratinjau screenshot yang diunggah';

  dropzone.append(fileInput, chooseBtn, fileMeta, thumbPreview);

  // Parameter Controls (2-column grid terinspirasi dari tampilan referensi)
  const paramsGrid = document.createElement('div');
  paramsGrid.className = 'grid grid-cols-1 sm:grid-cols-2 gap-3.5';

  const selectClass =
    'min-h-[44px] px-3 rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-canvas)] text-sm font-bold text-[var(--text-primary)] shadow-[2px_2px_0_0_var(--shadow-ink)] focus:outline-none focus:ring-2 focus:ring-[var(--pop-yellow)] cursor-pointer';
  const inputClass =
    'min-h-[44px] px-3 rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-canvas)] text-sm font-bold text-[var(--text-primary)] shadow-[2px_2px_0_0_var(--shadow-ink)] focus:outline-none focus:ring-2 focus:ring-[var(--pop-yellow)]';

  const makeField = (id, labelText, el) => {
    const g = document.createElement('div');
    g.className = 'flex flex-col gap-1';
    const l = document.createElement('label');
    l.htmlFor = id;
    l.className = 'text-xs font-extrabold text-[var(--text-secondary)]';
    l.textContent = labelText;
    el.id = id;
    g.append(l, el);
    return g;
  };

  // Bahasa OCR
  const langSelect = document.createElement('select');
  langSelect.className = selectClass;
  [
    { v: 'ind+eng', t: 'Indonesia + Inggris (Disarankan)' },
    { v: 'ind', t: 'Bahasa Indonesia' },
    { v: 'eng', t: 'Bahasa Inggris' },
  ].forEach((o) => {
    const opt = document.createElement('option');
    opt.value = o.v;
    opt.textContent = o.t;
    langSelect.appendChild(opt);
  });

  // Font teks
  const fontSelect = document.createElement('select');
  fontSelect.className = selectClass;
  ['Montserrat', 'Roboto', 'Poppins', 'Inter'].forEach((f) => {
    const opt = document.createElement('option');
    opt.value = f;
    opt.textContent = f;
    fontSelect.appendChild(opt);
  });

  // Skala ukuran teks
  const scaleInput = document.createElement('input');
  scaleInput.type = 'number';
  scaleInput.step = '0.1';
  scaleInput.min = '0.4';
  scaleInput.max = '4';
  scaleInput.value = '1';
  scaleInput.className = inputClass;

  // Kanvas
  const canvasSelect = document.createElement('select');
  canvasSelect.className = selectClass;
  [
    { v: 'auto', t: 'Sama dengan screenshot' },
    { v: '1080x1920', t: '1080 × 1920 (9:16)' },
    { v: '1080x1080', t: '1080 × 1080 (1:1)' },
  ].forEach((o) => {
    const opt = document.createElement('option');
    opt.value = o.v;
    opt.textContent = o.t;
    canvasSelect.appendChild(opt);
  });

  // FPS
  const fpsSelect = document.createElement('select');
  fpsSelect.className = selectClass;
  [
    { v: '30', t: '30 FPS' },
    { v: '60', t: '60 FPS' },
  ].forEach((o) => {
    const opt = document.createElement('option');
    opt.value = o.v;
    opt.textContent = o.t;
    fpsSelect.appendChild(opt);
  });

  // Durasi (ms)
  const durationInput = document.createElement('input');
  durationInput.type = 'number';
  durationInput.min = '500';
  durationInput.max = '60000';
  durationInput.step = '500';
  durationInput.value = '2000';
  durationInput.className = inputClass;

  paramsGrid.append(
    makeField('am-ocr-lang', 'Bahasa OCR', langSelect),
    makeField('am-font', 'Font Teks', fontSelect),
    makeField('am-scale', 'Skala Ukuran Teks', scaleInput),
    makeField('am-canvas', 'Kanvas', canvasSelect),
    makeField('am-fps', 'FPS', fpsSelect),
    makeField('am-duration', 'Durasi (milidetik)', durationInput)
  );

  const submitBtn = document.createElement('button');
  submitBtn.type = 'submit';
  submitBtn.className = 'trove-btn trove-btn-primary w-full sm:w-auto self-start min-h-[48px] px-6';
  submitBtn.appendChild(createIcon('sparkles', 18));
  const subTxt = document.createElement('span');
  subTxt.textContent = 'Buat XML';
  submitBtn.appendChild(subTxt);

  // Panduan ringkas cara pakai
  const howTo = document.createElement('details');
  howTo.className =
    'rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-surface-muted)] overflow-hidden';
  const howSum = document.createElement('summary');
  howSum.className =
    'flex items-center justify-between gap-2 px-4 py-3 cursor-pointer font-bold text-xs sm:text-sm select-none list-none hover:bg-[var(--bg-surface)] transition-colors';
  howSum.innerHTML = '<span>Cara Pemakaian & Impor ke Alight Motion</span>';
  howSum.appendChild(createIcon('chevronDown', 16));
  const howBody = document.createElement('div');
  howBody.className =
    'border-t-2 border-[var(--border-ink)] p-4 bg-[var(--bg-surface)] text-xs sm:text-sm text-[var(--text-secondary)]';
  const ol = document.createElement('ol');
  ol.className = 'list-decimal list-inside space-y-1.5 font-medium';
  [
    'Pilih screenshot percakapan, atur font/ukuran/kanvas, lalu tekan Buat XML.',
    'Tesseract.js akan mengekstrak teks dan memasukkannya ke layer id "text-placeholder" dari template.xml.',
    'Cek atau sunting teks hasil OCR jika perlu, lalu tekan Download .xml.',
    'Buka Alight Motion, impor file .xml sebagai project baru, lalu sesuaikan posisi atau ganti background di timeline.',
  ].forEach((step) => {
    const li = document.createElement('li');
    li.textContent = step;
    ol.appendChild(li);
  });
  howBody.appendChild(ol);
  howTo.append(howSum, howBody);

  form.append(
    dropzone,
    paramsGrid,
    submitBtn,
    howTo,
    createSourceBar('Diproses 100% lokal di browser dengan Tesseract.js (OCR) & /template.xml')
  );
  headerCard.appendChild(form);

  const resultArea = document.createElement('div');
  wrap.appendChild(resultArea);

  let activeBlobUrl = null;
  const revokeBlob = () => {
    if (activeBlobUrl) {
      URL.revokeObjectURL(activeBlobUrl);
      activeBlobUrl = null;
    }
  };

  const getParams = (imgInfo) => {
    let width = imgInfo?.width || 1080;
    let height = imgInfo?.height || 1920;
    if (canvasSelect.value === '1080x1920') {
      width = 1080;
      height = 1920;
    } else if (canvasSelect.value === '1080x1080') {
      width = 1080;
      height = 1080;
    }
    const fontScale = Math.min(4, Math.max(0.4, Number(scaleInput.value) || 1));
    const fps = Number(fpsSelect.value) || 30;
    const durationMs = Math.min(60000, Math.max(500, Number(durationInput.value) || 2000));
    return {
      lang: langSelect.value || 'ind+eng',
      font: fontSelect.value || 'Montserrat',
      fontScale,
      width,
      height,
      fps,
      durationMs,
    };
  };

  const loadTemplateXml = async () => {
    if (cachedTemplateText) return cachedTemplateText;
    const res = await fetch('/template.xml');
    if (!res.ok) {
      throw new Error('Gagal membaca file template.xml dari server.');
    }
    cachedTemplateText = await res.text();
    return cachedTemplateText;
  };

  const createOcrLoadingBox = () => {
    const box = document.createElement('div');
    box.className = 'trove-surface rounded-2xl p-5 sm:p-6 trove-fade-in';
    box.setAttribute('role', 'status');
    box.setAttribute('aria-live', 'polite');

    const row = document.createElement('div');
    row.className = 'flex items-center gap-3 mb-4';
    const iconSq = document.createElement('div');
    iconSq.className = 'trove-icon-square accent-yellow';
    iconSq.appendChild(createIcon('loader', 22, 'trove-spin'));

    const textWrap = document.createElement('div');
    const title = document.createElement('p');
    title.className = 'font-extrabold text-base';
    title.textContent = 'Mengekstrak teks dari screenshot (OCR)...';
    const statusSub = document.createElement('p');
    statusSub.className = 'text-xs sm:text-sm text-[var(--text-secondary)]';
    statusSub.textContent = 'Menyiapkan engine Tesseract.js (pertama kali mengunduh data bahasa).';
    textWrap.append(title, statusSub);
    row.append(iconSq, textWrap);

    const track = document.createElement('div');
    track.className =
      'w-full h-3 rounded-full border-2 border-[var(--border-ink)] bg-[var(--bg-surface-muted)] overflow-hidden';
    const bar = document.createElement('div');
    bar.className = 'h-full bg-[var(--pop-yellow)] transition-all duration-150';
    bar.style.width = '10%';
    track.appendChild(bar);

    box.append(row, track);
    return {
      box,
      update(msg, pct) {
        if (msg) statusSub.textContent = `${msg} (${pct}%)`;
        bar.style.width = `${Math.max(8, Math.min(100, pct))}%`;
      },
    };
  };

  const runOcrAndBuildXml = async () => {
    if (!selectedFile || !loadedImageInfo) {
      revokeBlob();
      resultArea.innerHTML = '';
      resultArea.appendChild(
        createInfoErrorBox('Silakan pilih file screenshot terlebih dahulu.')
      );
      return;
    }

    submitBtn.disabled = true;
    subTxt.textContent = 'Memproses OCR...';
    revokeBlob();
    resultArea.innerHTML = '';
    const loading = createOcrLoadingBox();
    resultArea.appendChild(loading.box);

    try {
      const [Tesseract, templateText] = await Promise.all([
        ensureTesseract(),
        loadTemplateXml(),
      ]);

      const params = getParams(loadedImageInfo);
      const ocrResult = await Tesseract.recognize(selectedFile, params.lang, {
        logger: (m) => {
          if (m && typeof m.progress === 'number') {
            const pct = Math.round(m.progress * 100);
            const stageMap = {
              'loading tesseract core': 'Memuat mesin OCR',
              'initializing tesseract': 'Menginisialisasi OCR',
              'loading language traineddata': 'Mengunduh data bahasa OCR',
              'initializing api': 'Menyiapkan pengenalan teks',
              'recognizing text': 'Membaca teks dari screenshot',
            };
            loading.update(stageMap[m.status] || m.status || 'Memproses OCR', pct);
          }
        },
      });

      const extractedText = (ocrResult?.data?.text || '').trim();
      const lines = Array.isArray(ocrResult?.data?.lines) ? ocrResult.data.lines : [];
      const words = Array.isArray(ocrResult?.data?.words) ? ocrResult.data.words : [];

      let finalXml = buildXmlFromTemplate(templateText, extractedText, params);

      resultArea.innerHTML = '';
      const card = document.createElement('div');
      card.className = 'trove-surface rounded-2xl p-5 sm:p-6 trove-fade-in flex flex-col gap-5';

      // Preview 2 kolom: Visual Deteksi OCR + Editor Teks OCR
      const topGrid = document.createElement('div');
      topGrid.className = 'grid grid-cols-1 md:grid-cols-2 gap-4 items-start';

      const visualCol = document.createElement('div');
      visualCol.className = 'flex flex-col gap-2';
      const vLabel = document.createElement('p');
      vLabel.className = 'text-xs font-extrabold text-[var(--text-secondary)] tabular-nums';
      vLabel.textContent = `Pratinjau Deteksi (${lines.length} baris · ${words.length} kata)`;
      const vFrame = document.createElement('div');
      vFrame.className =
        'rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-surface-muted)] p-2 overflow-hidden max-h-[380px] overflow-y-auto';
      vFrame.appendChild(drawOcrPreviewCanvas(loadedImageInfo.img, lines));
      visualCol.append(vLabel, vFrame);

      const textCol = document.createElement('div');
      textCol.className = 'flex flex-col gap-2';
      const tLabel = document.createElement('label');
      tLabel.htmlFor = 'ocr-extracted-editor';
      tLabel.className = 'text-xs font-extrabold text-[var(--text-secondary)]';
      tLabel.textContent = 'Teks Hasil OCR (dapat disunting sebelum diunduh)';

      const ocrEditor = document.createElement('textarea');
      ocrEditor.id = 'ocr-extracted-editor';
      ocrEditor.rows = 10;
      ocrEditor.value =
        extractedText || '(Tidak ada teks terbaca — ketik teks manual di sini jika perlu)';
      ocrEditor.className =
        'w-full p-3.5 rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-canvas)] text-sm font-medium text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--pop-yellow)] resize-y';

      textCol.append(tLabel, ocrEditor);
      topGrid.append(visualCol, textCol);

      // Output XML Textarea + Actions
      const xmlWrap = document.createElement('div');
      xmlWrap.className = 'flex flex-col gap-2';

      const xmlHead = document.createElement('div');
      xmlHead.className = 'flex items-center justify-between gap-2';
      const xmlLbl = document.createElement('label');
      xmlLbl.htmlFor = 'am-xml-output';
      xmlLbl.className = 'text-sm font-extrabold';
      xmlLbl.textContent = 'Hasil File XML Alight Motion';

      const xmlSize = document.createElement('span');
      xmlSize.className = 'text-xs font-mono font-bold text-[var(--text-secondary)] tabular-nums';

      xmlHead.append(xmlLbl, xmlSize);

      const xmlOutput = document.createElement('textarea');
      xmlOutput.id = 'am-xml-output';
      xmlOutput.readOnly = true;
      xmlOutput.rows = 10;
      xmlOutput.className =
        'w-full p-3.5 rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-surface-muted)] font-mono text-xs leading-relaxed text-[var(--text-primary)] resize-y focus:outline-none';

      const actions = document.createElement('div');
      actions.className = 'flex flex-wrap items-center gap-3 pt-1';

      const dlBtn = document.createElement('a');
      const baseName = (selectedFile.name || 'screenshot').replace(/\.[^.]+$/, '');
      dlBtn.download = `${baseName}-alightmotion.xml`;
      dlBtn.className = 'trove-btn trove-btn-primary';
      dlBtn.appendChild(createIcon('download', 18));
      const dlTxt = document.createElement('span');
      dlTxt.textContent = 'Download .xml';
      dlBtn.appendChild(dlTxt);

      const copyBtn = document.createElement('button');
      copyBtn.type = 'button';
      copyBtn.className = 'trove-btn trove-btn-secondary';
      copyBtn.appendChild(createIcon('copy', 18));
      const cTxt = document.createElement('span');
      cTxt.textContent = 'Salin XML';
      copyBtn.appendChild(cTxt);
      copyBtn.addEventListener('click', async () => {
        try {
          await navigator.clipboard.writeText(xmlOutput.value);
          showToast('XML disalin ke clipboard');
        } catch {
          showToast('Gagal menyalin XML');
        }
      });

      const syncXmlOutput = (textVal) => {
        finalXml = buildXmlFromTemplate(templateText, textVal, params);
        xmlOutput.value = finalXml;
        revokeBlob();
        const blob = new Blob([finalXml], { type: 'application/xml;charset=utf-8' });
        activeBlobUrl = URL.createObjectURL(blob);
        dlBtn.href = activeBlobUrl;
        xmlSize.textContent = formatHumanFileSize(blob.size);
      };

      syncXmlOutput(ocrEditor.value);

      ocrEditor.addEventListener('input', () => {
        try {
          syncXmlOutput(ocrEditor.value);
        } catch {
          // abaikan error sementara saat mengetik
        }
      });

      actions.append(dlBtn, copyBtn);
      xmlWrap.append(xmlHead, xmlOutput, actions);

      card.append(topGrid, xmlWrap);
      resultArea.appendChild(card);
    } catch (err) {
      revokeBlob();
      resultArea.innerHTML = '';
      resultArea.appendChild(
        createInfoErrorBox(
          err instanceof Error ? err.message : 'Gagal menjalankan OCR pada screenshot.'
        )
      );
    } finally {
      submitBtn.disabled = false;
      subTxt.textContent = 'Buat XML';
    }
  };

  const handleChosenFile = async (file) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      resultArea.innerHTML = '';
      resultArea.appendChild(
        createInfoErrorBox('Format file tidak didukung. Pilih gambar PNG, JPG, atau WebP.')
      );
      return;
    }

    try {
      const info = await readImageDimensions(file);
      selectedFile = file;
      loadedImageInfo = info;
      fileMeta.textContent = `Terpilih: ${file.name} (${info.width} × ${info.height} px · ${formatHumanFileSize(
        file.size
      )})`;
      thumbPreview.src = info.dataUrl;
      thumbPreview.classList.remove('hidden');
      resultArea.innerHTML = '';
    } catch (err) {
      resultArea.innerHTML = '';
      resultArea.appendChild(
        createInfoErrorBox(err instanceof Error ? err.message : 'Gagal memuat screenshot.')
      );
    }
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

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    runOcrAndBuildXml();
  });

  return wrap;
}
