import JSZip from 'jszip';
import { createIcon } from '../../../icons.js';
import {
  createAlertBox,
  formatBytes,
  replaceFileExtension,
  sanitizeDownloadFilename,
  triggerBlobDownload,
} from '../shared.js';
import { GENERIC_UNIVERSAL_ADAPTER } from './adapters.js';
import { renderJsonTreeViewer } from './tree-viewer.js';
import {
  applyKeyRenames,
  collectFieldKeys,
  convertJsonToCsv,
  convertJsonToJsonl,
  countRecordsInData,
  detectDuplicatesInData,
  generateJsonSchema,
  normalizeDatesInData,
  redactSensitiveData,
  removeDuplicatesFromData,
  searchAndFilterData,
} from './type-inference.js';
import {
  inspectInputForDataToJson,
  processEntriesToJson,
  sanitizeRelativePath,
} from './zip-processor.js';

const CONVERSION_MODES = [
  { id: 'merge', label: 'Merge JSON', hint: 'Gabungkan menjadi satu JSON terstruktur' },
  { id: 'separate', label: 'Separate JSON', hint: 'Hasil JSON terpisah per berkas (ekspor ZIP/individu)' },
  { id: 'convert-all', label: 'Convert All', hint: 'Proses semua berkas yang didukung' },
  { id: 'convert-selected', label: 'Convert Selected', hint: 'Hanya proses berkas/folder yang dicentang' },
  { id: 'advanced', label: 'Advanced Conversion', hint: 'Atur normalisasi tanggal, tipe data & pemformatan' },
];

const WORKSPACE_TABS = [
  { id: 'preview', label: 'JSON Preview & Editor', icon: 'code' },
  { id: 'tree', label: 'Tree Viewer', icon: 'layers' },
  { id: 'schema', label: 'JSON Schema', icon: 'fileCode' },
  { id: 'transform', label: 'Filter, Dedupe & Redact', icon: 'sliders' },
  { id: 'report', label: 'Laporan Error & Peringatan', icon: 'alert' },
];

const TIMEZONE_OPTIONS = [
  { value: 'UTC', label: 'UTC (ISO 8601 Z)' },
  { value: 'Asia/Jakarta', label: 'Asia/Jakarta (WIB +07:00)' },
  { value: 'Asia/Makassar', label: 'Asia/Makassar (WITA +08:00)' },
  { value: 'Asia/Jayapura', label: 'Asia/Jayapura (WIT +09:00)' },
  { value: 'Asia/Singapore', label: 'Asia/Singapore (+08:00)' },
  { value: 'Europe/London', label: 'Europe/London' },
  { value: 'America/New_York', label: 'America/New_York' },
  { value: 'local', label: 'Zona Waktu Browser Lokal' },
];

const RAW_PASTE_PRESETS = {
  csv: {
    ext: 'csv',
    text: 'id,nama,tanggal_daftar,aktif,skor\n1,Aulia Rahma,2026-01-12 08:30:00,true,94.5\n2,Budi Santoso,14/02/2026 19:15,false,81\n3,Aulia Rahma,2026-01-12 08:30:00,true,94.5',
  },
  log: {
    ext: 'log',
    text: '2026-03-10T10:15:22Z INFO auth-service user_id=402 ip=192.168.1.44 email=andi@example.com action=login\n2026-03-10T10:16:01Z WARN billing-api user_id=108 ip=10.0.0.15 message="Timeout gateway"\n2026-03-10T10:17:45Z ERROR worker-node job_id=991 status=500 reason="Connection reset"',
  },
  xml: {
    ext: 'xml',
    text: '<?xml version="1.0" encoding="UTF-8"?>\n<catalog>\n  <item id="101" available="true">\n    <name>Sensor Suhu</name>\n    <price>125000</price>\n  </item>\n  <item id="102" available="false">\n    <name>Relay Modul</name>\n    <price>45000</price>\n  </item>\n</catalog>',
  },
  kv: {
    ext: 'txt',
    text: 'Date: 2026-05-01 14:20:00\nUsername: @contoh_user\nLink: https://example.com/video/1\n\nDate: 2026-05-02 09:10:00\nUsername: @contoh_user\nLink: https://example.com/video/2',
  },
};

function readDirectoryEntries(reader) {
  return new Promise((resolve) => {
    const all = [];
    const step = () => {
      reader.readEntries(
        (batch) => {
          if (!batch || batch.length === 0) {
            resolve(all);
          } else {
            all.push(...batch);
            step();
          }
        },
        () => resolve(all)
      );
    };
    step();
  });
}

function readEntryFile(fileEntry) {
  return new Promise((resolve, reject) => {
    fileEntry.file(resolve, reject);
  });
}

async function traverseWebkitEntry(entry, prefix = '', acc = []) {
  if (!entry) return acc;
  if (entry.isFile) {
    try {
      const file = await readEntryFile(entry);
      const relPath = sanitizeRelativePath(prefix ? `${prefix}/${file.name}` : file.name);
      acc.push({ file, relPath });
    } catch {
      // skip unreadable file
    }
    return acc;
  }
  if (entry.isDirectory) {
    const reader = entry.createReader();
    const children = await readDirectoryEntries(reader);
    const nextPrefix = prefix ? `${prefix}/${entry.name}` : entry.name;
    for (const child of children) {
      await traverseWebkitEntry(child, nextPrefix, acc);
    }
  }
  return acc;
}

async function extractDroppedItemsWithFolders(dataTransfer) {
  const items = Array.from(dataTransfer?.items || []);
  const hasEntryApi = items.some((it) => typeof it.webkitGetAsEntry === 'function');
  if (!hasEntryApi) {
    return Array.from(dataTransfer?.files || []).map((file) => ({
      file,
      relPath: sanitizeRelativePath(file.webkitRelativePath || file.name),
    }));
  }

  const acc = [];
  for (const item of items) {
    if (item.kind !== 'file') continue;
    const entry = item.webkitGetAsEntry();
    if (entry) {
      await traverseWebkitEntry(entry, '', acc);
    } else {
      const f = item.getAsFile();
      if (f) acc.push({ file: f, relPath: sanitizeRelativePath(f.name) });
    }
  }
  return acc;
}

function cloneJsonSafe(val) {
  try {
    return structuredClone(val);
  } catch {
    return JSON.parse(JSON.stringify(val));
  }
}

function formatJsonText(data, indentMode = '2') {
  if (indentMode === 'minify') return JSON.stringify(data);
  const spaces = indentMode === '4' ? 4 : 2;
  return JSON.stringify(data, null, spaces);
}

/**
 * Universal Data to JSON Converter Workbench Panel.
 * Runs 100% locally in the browser with no external uploads or API keys.
 */
export function renderDataToJsonPanel({ lifecycle, showToast }) {
  const root = document.createElement('div');
  root.className = 'flex flex-col gap-5';

  let activeAbortController = null;
  lifecycle.onDispose(() => {
    if (activeAbortController) {
      activeAbortController.abort();
      activeAbortController = null;
    }
  });

  const state = {
    inspection: null, // result of inspectInputForDataToJson
    selectedAdapterId: 'auto', // 'auto' | 'universal-generic'
    folderFilter: 'ALL',
    mode: 'merge', // 'merge' | 'separate' | 'convert-all' | 'convert-selected' | 'advanced'
    showAdvancedOptions: false,
    parseOptions: {
      inferTypes: true,
      emptyAsNull: false,
      groupByFolder: true,
    },
    normalizeDates: false,
    timezone: 'UTC',
    indentMode: '2', // '2' | '4' | 'minify'
    isInspecting: false,
    isProcessing: false,
    progress: { current: 0, total: 0, percent: 0, fileName: '' },
    conversionResult: null, // { processed, mergedData, errors, warnings, stats }
    baseMergedOverride: null, // when user edits JSON or removes duplicates in merged view
    baseItemOverrides: new Map(), // id -> edited/deduped data for separate items
    activeItemId: '__merged__', // '__merged__' or processed[i].id
    activeWorkspaceTab: 'preview',
    transforms: {
      query: '',
      filterKey: '',
      filterOp: 'contains',
      filterValue: '',
      dateFrom: '',
      dateTo: '',
      renameRules: [], // [{ from, to }]
      redaction: {
        enabled: false,
        maskEmails: true,
        maskPhones: true,
        maskIps: true,
        maskTokens: true,
        customSensitiveKeys: '',
      },
    },
    treeSearchQuery: '',
    customExportName: 'trove-data',
    preserveZipFolders: true,
    showPasteBox: false,
    pasteExt: 'csv',
    pasteText: '',
    bannerError: '',
  };

  /* ------------------------------------------------------------------------
   * Helper: Compute Active Base & Transformed Data Non-Destructively
   * ------------------------------------------------------------------------ */
  const getRawBaseData = () => {
    if (!state.conversionResult) return null;
    if (state.mode !== 'separate' || state.activeItemId === '__merged__') {
      return state.baseMergedOverride !== null
        ? state.baseMergedOverride
        : state.conversionResult.mergedData;
    }
    if (state.baseItemOverrides.has(state.activeItemId)) {
      return state.baseItemOverrides.get(state.activeItemId);
    }
    const found = state.conversionResult.processed.find((p) => p.id === state.activeItemId);
    return found ? found.data : state.conversionResult.mergedData;
  };

  const applyTransformsToValue = (rawVal) => {
    if (rawVal === null || rawVal === undefined) return rawVal;
    let current = rawVal;

    if (state.normalizeDates) {
      current = normalizeDatesInData(current, state.timezone);
    }
    if (state.transforms.renameRules.length > 0) {
      current = applyKeyRenames(current, state.transforms.renameRules);
    }
    if (state.transforms.redaction.enabled) {
      current = redactSensitiveData(current, state.transforms.redaction);
    }
    const { query, filterKey, filterOp, filterValue, dateFrom, dateTo } = state.transforms;
    if (query || filterKey || dateFrom || dateTo) {
      current = searchAndFilterData(current, {
        query,
        filterKey,
        filterOp,
        filterValue,
        dateFrom,
        dateTo,
      });
    }
    return current;
  };

  const getActiveTransformedData = () => applyTransformsToValue(getRawBaseData());

  /* ------------------------------------------------------------------------
   * Sections (DOM containers updated selectively to preserve smooth focus)
   * ------------------------------------------------------------------------ */
  const topBannerSlot = document.createElement('div');
  const inputCard = document.createElement('section');
  inputCard.className = 'trove-surface p-4 sm:p-5 flex flex-col gap-4';

  const inspectionSection = document.createElement('section');
  const workbenchSection = document.createElement('section');

  root.append(topBannerSlot, inputCard, inspectionSection, workbenchSection);

  /* ------------------------------------------------------------------------
   * Input Card (Dropzone, File/ZIP/Folder Pickers, Raw Text Paste)
   * ------------------------------------------------------------------------ */
  const hiddenFileInput = document.createElement('input');
  hiddenFileInput.type = 'file';
  hiddenFileInput.multiple = true;
  hiddenFileInput.className = 'sr-only';
  hiddenFileInput.accept =
    '.zip,.txt,.text,.csv,.tsv,.xml,.rss,.atom,.yaml,.yml,.json,.jsonl,.ndjson,.html,.htm,.xhtml,.log,.md,.markdown,.ini,.conf,.cfg,.env,.properties,.toml,.pdf,.docx,.xlsx,.pptx,.odt,.ods,.odp,.rtf';

  const hiddenFolderInput = document.createElement('input');
  hiddenFolderInput.type = 'file';
  hiddenFolderInput.multiple = true;
  hiddenFolderInput.setAttribute('webkitdirectory', '');
  hiddenFolderInput.setAttribute('directory', '');
  hiddenFolderInput.className = 'sr-only';

  const handleIncomingFiles = async (items) => {
    const arr = Array.from(items || []).filter(Boolean);
    if (arr.length === 0) return;

    if (activeAbortController) {
      activeAbortController.abort();
    }
    activeAbortController = new AbortController();
    state.isInspecting = true;
    state.bannerError = '';
    state.conversionResult = null;
    state.baseMergedOverride = null;
    state.baseItemOverrides.clear();
    state.activeItemId = '__merged__';
    renderTopBanner();
    renderInspectionAndControls();
    renderWorkbench();

    try {
      const inspection = await inspectInputForDataToJson(arr, {
        signal: activeAbortController.signal,
      });
      state.inspection = inspection;
      state.selectedAdapterId = 'auto';
      state.folderFilter = 'ALL';
      const stem = inspection.sourceName
        .replace(/\.(zip|csv|tsv|txt|xml|ya?ml|json[lc]?|html?|log|md|pdf|docx|xlsx|pptx)$/i, '')
        .trim();
      state.customExportName = sanitizeDownloadFilename(stem || 'trove-data', 'trove-data');
      // Default to Separate JSON if ZIP contains multiple unrelated files under Universal Adapter, else Merge
      state.mode = inspection.entries.length > 1 ? 'merge' : 'merge';
      showToast(`Terdeteksi ${inspection.entries.length} berkas (${inspection.adapterMatch.adapter.name}).`, 'success');
    } catch (err) {
      state.inspection = null;
      state.bannerError = err instanceof Error ? err.message : 'Gagal membaca file atau arsip ZIP.';
    } finally {
      state.isInspecting = false;
      activeAbortController = null;
      renderTopBanner();
      renderInspectionAndControls();
      renderWorkbench();
    }
  };

  hiddenFileInput.addEventListener('change', () => {
    if (hiddenFileInput.files?.length) {
      handleIncomingFiles(hiddenFileInput.files);
      hiddenFileInput.value = '';
    }
  });

  hiddenFolderInput.addEventListener('change', () => {
    if (hiddenFolderInput.files?.length) {
      const mapped = Array.from(hiddenFolderInput.files).map((file) => ({
        file,
        relPath: sanitizeRelativePath(file.webkitRelativePath || file.name),
      }));
      handleIncomingFiles(mapped);
      hiddenFolderInput.value = '';
    }
  });

  const buildInputCard = () => {
    inputCard.innerHTML = '';

    const headRow = document.createElement('div');
    headRow.className = 'flex flex-col sm:flex-row sm:items-center justify-between gap-3';

    const titleCol = document.createElement('div');
    const h2 = document.createElement('h2');
    h2.className = 'text-base sm:text-lg font-extrabold text-[var(--text-primary)] flex items-center gap-2';
    h2.appendChild(createIcon('database', 20));
    const h2Txt = document.createElement('span');
    h2Txt.textContent = 'Universal Data → JSON Converter';
    h2.appendChild(h2Txt);

    const desc = document.createElement('p');
    desc.className = 'text-xs sm:text-sm text-[var(--text-secondary)] mt-1';
    desc.textContent =
      'Ubah TXT, CSV/TSV, XML, YAML, JSON/JSONL, HTML, Log, Markdown, Config, Dokumen Teks (DOCX/XLSX/PDF lokal), serta arsip ZIP (TikTok Export & lainnya) menjadi JSON terstruktur — 100% lokal di browser.';
    titleCol.append(h2, desc);

    const privacyTag = document.createElement('div');
    privacyTag.className =
      'inline-flex items-center gap-1.5 rounded-xl border-2 border-[var(--border-ink)] bg-[var(--pop-green)] text-[#111111] px-3 py-1.5 text-xs font-extrabold shrink-0 self-start';
    privacyTag.appendChild(createIcon('shieldCheck', 15));
    const pTxt = document.createElement('span');
    pTxt.textContent = '100% Lokal · Tanpa Upload';
    privacyTag.appendChild(pTxt);

    headRow.append(titleCol, privacyTag);

    // Dropzone
    const dropZone = document.createElement('div');
    dropZone.className =
      'rounded-2xl border-2 border-dashed border-[var(--border-ink)] bg-[var(--bg-surface-muted)]/60 hover:bg-[var(--bg-surface-muted)] p-5 sm:p-6 text-center transition-colors flex flex-col items-center justify-center gap-3';

    const iconBox = document.createElement('div');
    iconBox.className =
      'w-12 h-12 rounded-2xl border-2 border-[var(--border-ink)] bg-[var(--pop-blue)] text-[#111111] flex items-center justify-center shadow-[3px_3px_0_0_var(--shadow-ink)]';
    iconBox.appendChild(createIcon('upload', 22));

    const dzTitle = document.createElement('p');
    dzTitle.className = 'text-sm sm:text-base font-extrabold text-[var(--text-primary)]';
    dzTitle.textContent = 'Tarik & lepas file, banyak file, folder, atau arsip ZIP ke sini';

    const dzSub = document.createElement('p');
    dzSub.className = 'text-xs text-[var(--text-secondary)] max-w-2xl';
    dzSub.textContent =
      'Mendukung TXT, CSV, TSV, XML, YAML, JSON/JSONL, HTML, Log, Markdown, INI/ENV, PDF/DOCX/XLSX/PPTX lokal, serta ZIP ekspor platform (TikTok, Instagram, Discord, GitHub, dll).';

    const btnRow = document.createElement('div');
    btnRow.className = 'flex flex-wrap items-center justify-center gap-2.5 mt-1';

    const pickFilesBtn = document.createElement('button');
    pickFilesBtn.type = 'button';
    pickFilesBtn.className = 'trove-btn trove-btn-primary !min-h-[44px] !px-4 text-xs sm:text-sm whitespace-nowrap';
    pickFilesBtn.appendChild(createIcon('fileCode', 16));
    pickFilesBtn.appendChild(document.createTextNode('Pilih File / ZIP'));
    pickFilesBtn.addEventListener('click', () => hiddenFileInput.click());

    const pickFolderBtn = document.createElement('button');
    pickFolderBtn.type = 'button';
    pickFolderBtn.className = 'trove-btn trove-btn-secondary !min-h-[44px] !px-4 text-xs sm:text-sm whitespace-nowrap';
    pickFolderBtn.appendChild(createIcon('folderOpen', 16));
    pickFolderBtn.appendChild(document.createTextNode('Pilih Folder'));
    pickFolderBtn.addEventListener('click', () => hiddenFolderInput.click());

    const togglePasteBtn = document.createElement('button');
    togglePasteBtn.type = 'button';
    togglePasteBtn.className = 'trove-btn trove-btn-secondary !min-h-[44px] !px-4 text-xs sm:text-sm whitespace-nowrap';
    togglePasteBtn.appendChild(createIcon('edit', 16));
    togglePasteBtn.appendChild(
      document.createTextNode(state.showPasteBox ? 'Tutup Input Teks' : 'Tempel Teks / Raw Data')
    );
    togglePasteBtn.addEventListener('click', () => {
      state.showPasteBox = !state.showPasteBox;
      buildInputCard();
    });

    btnRow.append(pickFilesBtn, pickFolderBtn, togglePasteBtn);
    dropZone.append(iconBox, dzTitle, dzSub, btnRow);

    dropZone.addEventListener('dragover', (e) => {
      e.preventDefault();
      dropZone.classList.add('ring-2', 'ring-[var(--pop-yellow)]', 'bg-[var(--bg-surface)]');
    });
    dropZone.addEventListener('dragleave', () => {
      dropZone.classList.remove('ring-2', 'ring-[var(--pop-yellow)]', 'bg-[var(--bg-surface)]');
    });
    dropZone.addEventListener('drop', async (e) => {
      e.preventDefault();
      dropZone.classList.remove('ring-2', 'ring-[var(--pop-yellow)]', 'bg-[var(--bg-surface)]');
      const items = await extractDroppedItemsWithFolders(e.dataTransfer);
      if (items.length > 0) handleIncomingFiles(items);
    });

    inputCard.append(hiddenFileInput, hiddenFolderInput, headRow, dropZone);

    if (state.showPasteBox) {
      const pastePanel = document.createElement('div');
      pastePanel.className =
        'rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-canvas)] p-3.5 sm:p-4 flex flex-col gap-3';

      const pTop = document.createElement('div');
      pTop.className = 'flex flex-wrap items-center justify-between gap-2';

      const fmtLabel = document.createElement('label');
      fmtLabel.className = 'flex items-center gap-2 text-xs font-extrabold text-[var(--text-primary)]';
      fmtLabel.textContent = 'Petunjuk Format:';

      const fmtSel = document.createElement('select');
      fmtSel.className =
        'rounded-lg border-2 border-[var(--border-ink)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs font-bold';
      [
        ['txt', 'Auto-Detect (.txt)'],
        ['csv', 'CSV (.csv)'],
        ['tsv', 'TSV (.tsv)'],
        ['xml', 'XML (.xml)'],
        ['yaml', 'YAML (.yaml)'],
        ['json', 'JSON / JSONC (.json)'],
        ['jsonl', 'JSON Lines (.jsonl)'],
        ['html', 'HTML (.html)'],
        ['log', 'Log File (.log)'],
        ['md', 'Markdown (.md)'],
        ['ini', 'INI / Config (.ini)'],
        ['env', 'ENV (.env)'],
      ].forEach(([val, txt]) => {
        const opt = document.createElement('option');
        opt.value = val;
        opt.textContent = txt;
        if (val === state.pasteExt) opt.selected = true;
        fmtSel.appendChild(opt);
      });
      fmtSel.addEventListener('change', () => {
        state.pasteExt = fmtSel.value;
      });
      fmtLabel.appendChild(fmtSel);

      const presetRow = document.createElement('div');
      presetRow.className = 'flex flex-wrap items-center gap-1.5';
      [
        ['csv', 'Contoh CSV'],
        ['log', 'Contoh Log'],
        ['xml', 'Contoh XML'],
        ['kv', 'Contoh Key-Value'],
      ].forEach(([key, label]) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className =
          'px-2.5 py-1 rounded-lg border border-[var(--border-ink)] bg-[var(--bg-surface)] hover:bg-[var(--pop-yellow)] text-[11px] font-bold cursor-pointer';
        b.textContent = label;
        b.addEventListener('click', () => {
          const p = RAW_PASTE_PRESETS[key];
          state.pasteExt = p.ext;
          state.pasteText = p.text;
          buildInputCard();
        });
        presetRow.appendChild(b);
      });

      pTop.append(fmtLabel, presetRow);

      const ta = document.createElement('textarea');
      ta.rows = 6;
      ta.className =
        'w-full rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-surface)] p-3 font-mono text-xs text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--pop-yellow)]';
      ta.placeholder = 'Tempel CSV, TSV, XML, YAML, JSON, log server, atau teks terstruktur di sini...';
      ta.value = state.pasteText;
      ta.addEventListener('input', () => {
        state.pasteText = ta.value;
      });

      const pActions = document.createElement('div');
      pActions.className = 'flex items-center justify-end gap-2';

      const loadPasteBtn = document.createElement('button');
      loadPasteBtn.type = 'button';
      loadPasteBtn.className = 'trove-btn trove-btn-primary !min-h-[40px] !px-4 text-xs whitespace-nowrap';
      loadPasteBtn.appendChild(createIcon('checkCircle', 15));
      loadPasteBtn.appendChild(document.createTextNode('Muat Teks ke Inspeksi'));
      loadPasteBtn.addEventListener('click', () => {
        const content = state.pasteText.trim();
        if (!content) {
          showToast('Teks input masih kosong.', 'error');
          return;
        }
        const fileName = `input-teks.${state.pasteExt || 'txt'}`;
        const file = new File([state.pasteText], fileName, { type: 'text/plain;charset=utf-8' });
        handleIncomingFiles([file]);
      });

      pActions.appendChild(loadPasteBtn);
      pastePanel.append(pTop, ta, pActions);
      inputCard.appendChild(pastePanel);
    }
  };

  /* ------------------------------------------------------------------------
   * Banner & Security Alerts
   * ------------------------------------------------------------------------ */
  const renderTopBanner = () => {
    topBannerSlot.innerHTML = '';
    if (state.isInspecting) {
      topBannerSlot.appendChild(
        createAlertBox({
          tone: 'info',
          title: 'Memeriksa struktur data...',
          message: 'Membaca daftar berkas, format, dan keamanan jalur arsip secara lokal.',
        })
      );
      return;
    }
    if (state.bannerError) {
      topBannerSlot.appendChild(
        createAlertBox({
          tone: 'error',
          title: 'Gagal Memproses Input',
          message: state.bannerError,
        })
      );
    }
  };

  /* ------------------------------------------------------------------------
   * Execution Trigger
   * ------------------------------------------------------------------------ */
  const runConversion = async () => {
    if (!state.inspection || state.isProcessing) return;

    if (activeAbortController) activeAbortController.abort();
    activeAbortController = new AbortController();

    state.isProcessing = true;
    state.bannerError = '';
    state.progress = { current: 0, total: state.inspection.entries.length, percent: 0, fileName: '' };
    state.conversionResult = null;
    state.baseMergedOverride = null;
    state.baseItemOverrides.clear();
    state.activeItemId = '__merged__';
    renderTopBanner();
    renderInspectionAndControls();
    renderWorkbench();

    try {
      const adapter =
        state.selectedAdapterId === 'universal-generic'
          ? GENERIC_UNIVERSAL_ADAPTER
          : state.inspection.adapterMatch.adapter;

      const effectiveMode = state.mode === 'advanced' ? 'merge' : state.mode;

      const result = await processEntriesToJson(state.inspection.entries, {
        adapter,
        mode: effectiveMode,
        groupByFolder: state.parseOptions.groupByFolder,
        parseOptions: {
          inferTypes: state.parseOptions.inferTypes,
          emptyAsNull: state.parseOptions.emptyAsNull,
        },
        signal: activeAbortController.signal,
        onProgress: (prog) => {
          state.progress = prog;
          const bar = inspectionSection.querySelector('[data-progress-fill]');
          const lbl = inspectionSection.querySelector('[data-progress-label]');
          if (bar) bar.style.width = `${prog.percent}%`;
          if (lbl) lbl.textContent = `${prog.current}/${prog.total} (${prog.percent}%) · ${prog.fileName}`;
        },
      });

      state.conversionResult = result;
      if (state.mode === 'separate' && result.processed.length > 0) {
        state.activeItemId = result.processed[0].id;
      } else {
        state.activeItemId = '__merged__';
      }

      if (result.errors.length > 0) {
        showToast(
          `Konversi selesai: ${result.stats.successCount} berhasil, ${result.stats.failedCount} gagal/dilewati.`,
          'warning'
        );
      } else {
        showToast(`Berhasil mengonversi ${result.stats.successCount} berkas ke JSON.`, 'success');
      }
    } catch (err) {
      state.bannerError = err instanceof Error ? err.message : 'Konversi dibatalkan atau gagal.';
      showToast(state.bannerError, 'error');
    } finally {
      state.isProcessing = false;
      activeAbortController = null;
      renderTopBanner();
      renderInspectionAndControls();
      renderWorkbench();
    }
  };

  /* ------------------------------------------------------------------------
   * Inspection & Mode Controls Section
   * ------------------------------------------------------------------------ */
  const renderInspectionAndControls = () => {
    inspectionSection.innerHTML = '';
    if (!state.inspection) return;

    const insp = state.inspection;
    const card = document.createElement('div');
    card.className = 'trove-surface p-4 sm:p-5 flex flex-col gap-4';

    // Header: Source summary + Adapter Switch
    const topBar = document.createElement('div');
    topBar.className = 'flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3 border-b border-[var(--border-ink)]/20';

    const infoCol = document.createElement('div');
    infoCol.className = 'min-w-0';
    const srcTitle = document.createElement('h3');
    srcTitle.className = 'text-sm sm:text-base font-extrabold text-[var(--text-primary)] truncate';
    srcTitle.textContent = `Sumber Terdeteksi: ${insp.sourceName}`;

    const srcMeta = document.createElement('p');
    srcMeta.className = 'text-xs text-[var(--text-secondary)] mt-0.5 tabular-nums';
    const supportedCount = insp.entries.filter((e) => e.supported).length;
    const selectedCount = insp.entries.filter((e) => e.selected && e.supported).length;
    srcMeta.textContent = `${insp.entries.length} berkas terdeteksi · ${supportedCount} didukung · ${selectedCount} dipilih · Total ${formatBytes(
      insp.totalInputBytes
    )}`;
    infoCol.append(srcTitle, srcMeta);

    const adapterCol = document.createElement('div');
    adapterCol.className = 'flex flex-col sm:flex-row sm:items-center gap-2 shrink-0';

    const adapterLbl = document.createElement('span');
    adapterLbl.className = 'text-xs font-extrabold text-[var(--text-secondary)]';
    adapterLbl.textContent = 'Strategi Adapter:';

    const adapterSelect = document.createElement('select');
    adapterSelect.className =
      'rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-canvas)] px-3 py-2 text-xs font-bold text-[var(--text-primary)] min-h-[40px]';
    const detectedOpt = document.createElement('option');
    detectedOpt.value = 'auto';
    detectedOpt.textContent = `${insp.adapterMatch.adapter.name} (Terdeteksi)`;
    adapterSelect.appendChild(detectedOpt);

    if (insp.adapterMatch.adapter.id !== 'universal-generic') {
      const genericOpt = document.createElement('option');
      genericOpt.value = 'universal-generic';
      genericOpt.textContent = 'Universal Format Adapter (Struktur Folder Umum)';
      adapterSelect.appendChild(genericOpt);
    }
    adapterSelect.value = state.selectedAdapterId;
    adapterSelect.addEventListener('change', () => {
      state.selectedAdapterId = adapterSelect.value;
    });

    adapterCol.append(adapterLbl, adapterSelect);
    topBar.append(infoCol, adapterCol);
    card.appendChild(topBar);

    if (insp.adapterMatch.matchReason) {
      const reasonLine = document.createElement('p');
      reasonLine.className = 'text-xs font-semibold text-[var(--text-secondary)]';
      reasonLine.textContent = `Deteksi otomatis: ${insp.adapterMatch.matchReason}`;
      card.appendChild(reasonLine);
    }

    if (insp.securityWarnings && insp.securityWarnings.length > 0) {
      card.appendChild(
        createAlertBox({
          tone: 'warning',
          title: `Peringatan Keamanan / Ukuran (${insp.securityWarnings.length})`,
          message: insp.securityWarnings.slice(0, 3).join(' · ') + (insp.securityWarnings.length > 3 ? ' ...' : ''),
        })
      );
    }

    // Folder Filter & Selection Toolbar
    const folders = Array.from(new Set(insp.entries.map((e) => e.folderPath)));
    const selBar = document.createElement('div');
    selBar.className = 'flex flex-wrap items-center justify-between gap-2.5';

    const leftSel = document.createElement('div');
    leftSel.className = 'flex flex-wrap items-center gap-2';

    if (folders.length > 1) {
      const fSel = document.createElement('select');
      fSel.className =
        'rounded-lg border-2 border-[var(--border-ink)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-xs font-bold max-w-[260px]';
      const allOpt = document.createElement('option');
      allOpt.value = 'ALL';
      allOpt.textContent = `Semua Folder (${folders.length})`;
      fSel.appendChild(allOpt);
      folders.forEach((f) => {
        const opt = document.createElement('option');
        opt.value = f;
        const cnt = insp.entries.filter((e) => e.folderPath === f).length;
        opt.textContent = `${f} (${cnt})`;
        fSel.appendChild(opt);
      });
      fSel.value = state.folderFilter;
      fSel.addEventListener('change', () => {
        state.folderFilter = fSel.value;
        renderInspectionAndControls();
      });
      leftSel.appendChild(fSel);

      if (state.folderFilter !== 'ALL') {
        const pickFolderOnlyBtn = document.createElement('button');
        pickFolderOnlyBtn.type = 'button';
        pickFolderOnlyBtn.className =
          'px-2.5 py-1.5 rounded-lg border-2 border-[var(--border-ink)] bg-[var(--pop-butter)] text-[#111111] text-xs font-extrabold cursor-pointer whitespace-nowrap';
        pickFolderOnlyBtn.textContent = 'Pilih Folder Ini Saja';
        pickFolderOnlyBtn.addEventListener('click', () => {
          insp.entries.forEach((e) => {
            e.selected = e.supported && e.folderPath === state.folderFilter;
          });
          renderInspectionAndControls();
        });
        leftSel.appendChild(pickFolderOnlyBtn);
      }
    }

    const selectAllBtn = document.createElement('button');
    selectAllBtn.type = 'button';
    selectAllBtn.className =
      'px-2.5 py-1.5 rounded-lg border border-[var(--border-ink)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-surface-muted)] text-xs font-bold cursor-pointer whitespace-nowrap';
    selectAllBtn.textContent = state.folderFilter === 'ALL' ? 'Pilih Semua' : 'Centang Folder Ini';
    selectAllBtn.addEventListener('click', () => {
      insp.entries.forEach((e) => {
        if (!e.supported) return;
        if (state.folderFilter === 'ALL' || e.folderPath === state.folderFilter) {
          e.selected = true;
        }
      });
      renderInspectionAndControls();
    });

    const clearSelBtn = document.createElement('button');
    clearSelBtn.type = 'button';
    clearSelBtn.className =
      'px-2.5 py-1.5 rounded-lg border border-[var(--border-ink)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-surface-muted)] text-xs font-bold cursor-pointer whitespace-nowrap';
    clearSelBtn.textContent = 'Batal Pilih';
    clearSelBtn.addEventListener('click', () => {
      insp.entries.forEach((e) => {
        if (state.folderFilter === 'ALL' || e.folderPath === state.folderFilter) {
          e.selected = false;
        }
      });
      renderInspectionAndControls();
    });

    leftSel.append(selectAllBtn, clearSelBtn);
    selBar.appendChild(leftSel);
    card.appendChild(selBar);

    // File Checklist Table (capped height, safe textContent)
    const visibleEntries =
      state.folderFilter === 'ALL'
        ? insp.entries
        : insp.entries.filter((e) => e.folderPath === state.folderFilter);

    const listBox = document.createElement('div');
    listBox.className =
      'max-h-[260px] overflow-auto rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-canvas)] divide-y divide-[var(--border-ink)]/15';

    const renderCap = 300;
    visibleEntries.slice(0, renderCap).forEach((entry) => {
      const row = document.createElement('label');
      row.className = `flex items-center gap-3 px-3 py-2 text-xs cursor-pointer hover:bg-[var(--bg-surface-muted)]/60 ${
        !entry.supported ? 'opacity-60 cursor-not-allowed' : ''
      }`;

      const cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.checked = entry.selected;
      cb.disabled = !entry.supported;
      cb.className = 'w-4 h-4 accent-[var(--border-ink)] shrink-0';
      cb.addEventListener('change', () => {
        entry.selected = cb.checked;
        srcMeta.textContent = `${insp.entries.length} berkas terdeteksi · ${supportedCount} didukung · ${
          insp.entries.filter((e) => e.selected && e.supported).length
        } dipilih · Total ${formatBytes(insp.totalInputBytes)}`;
      });

      const nameCol = document.createElement('div');
      nameCol.className = 'min-w-0 flex-1 flex flex-col';
      const fn = document.createElement('span');
      fn.className = 'font-bold text-[var(--text-primary)] truncate';
      fn.textContent = entry.relPath;
      nameCol.appendChild(fn);

      if (entry.blockedReason) {
        const br = document.createElement('span');
        br.className = 'text-[11px] font-semibold text-rose-600 dark:text-rose-400';
        br.textContent = entry.blockedReason;
        nameCol.appendChild(br);
      } else if (entry.categoryKey && entry.categoryKey !== 'root') {
        const cat = document.createElement('span');
        cat.className = 'text-[11px] text-[var(--text-muted)]';
        cat.textContent = `Kategori: ${entry.categoryKey}`;
        nameCol.appendChild(cat);
      }

      const fmtCell = document.createElement('span');
      fmtCell.className = 'text-[11px] font-bold text-[var(--text-secondary)] shrink-0 hidden sm:inline';
      fmtCell.textContent = entry.quickFormat;

      const sizeCell = document.createElement('span');
      sizeCell.className = 'text-[11px] font-bold text-[var(--text-secondary)] tabular-nums shrink-0 w-16 text-right';
      sizeCell.textContent = entry.size > 0 ? formatBytes(entry.size) : '—';

      row.append(cb, nameCol, fmtCell, sizeCell);
      listBox.appendChild(row);
    });

    if (visibleEntries.length > renderCap) {
      const moreNote = document.createElement('p');
      moreNote.className = 'p-2.5 text-center text-[11px] font-semibold text-[var(--text-secondary)]';
      moreNote.textContent = `Menampilkan ${renderCap} dari ${visibleEntries.length} berkas untuk menjaga kelancaran tampilan. Semua berkas yang dipilih tetap ikut diproses.`;
      listBox.appendChild(moreNote);
    }

    card.appendChild(listBox);

    // Conversion Modes Grid
    const modeHeading = document.createElement('p');
    modeHeading.className = 'text-xs font-extrabold uppercase tracking-wide text-[var(--text-secondary)] mt-1';
    modeHeading.textContent = 'Mode Konversi & Pengaturan Struktur';
    card.appendChild(modeHeading);

    const modesGrid = document.createElement('div');
    modesGrid.className = 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2';

    CONVERSION_MODES.forEach((m) => {
      const active = state.mode === m.id;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `rounded-xl border-2 border-[var(--border-ink)] p-2.5 text-left cursor-pointer transition-all ${
        active
          ? 'bg-[var(--pop-yellow)] text-[#111111] shadow-[2px_2px_0_0_var(--shadow-ink)]'
          : 'bg-[var(--bg-canvas)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-muted)]'
      }`;
      const t = document.createElement('div');
      t.className = 'text-xs font-extrabold leading-tight';
      t.textContent = m.label;
      const h = document.createElement('div');
      h.className = 'text-[11px] opacity-80 leading-snug mt-0.5';
      h.textContent = m.hint;
      btn.append(t, h);
      btn.addEventListener('click', () => {
        state.mode = m.id;
        if (m.id === 'advanced') state.showAdvancedOptions = true;
        renderInspectionAndControls();
        if (state.conversionResult) {
          if (m.id === 'separate' && state.conversionResult.processed.length > 0 && state.activeItemId === '__merged__') {
            state.activeItemId = state.conversionResult.processed[0].id;
          } else if (m.id !== 'separate') {
            state.activeItemId = '__merged__';
          }
          renderWorkbench();
        }
      });
      modesGrid.appendChild(btn);
    });
    card.appendChild(modesGrid);

    // Collapsible / Active Advanced Options
    const advToggleRow = document.createElement('div');
    advToggleRow.className = 'flex items-center justify-between';
    const advBtn = document.createElement('button');
    advBtn.type = 'button';
    advBtn.className =
      'inline-flex items-center gap-1.5 text-xs font-extrabold text-[var(--text-primary)] hover:underline cursor-pointer';
    advBtn.appendChild(createIcon('sliders', 14));
    advBtn.appendChild(
      document.createTextNode(
        state.showAdvancedOptions || state.mode === 'advanced'
          ? 'Sembunyikan Opsi Lanjutan (Tipe Data, Tanggal, Grouping)'
          : 'Tampilkan Opsi Lanjutan (Tipe Data, Tanggal, Grouping)'
      )
    );
    advBtn.addEventListener('click', () => {
      state.showAdvancedOptions = !state.showAdvancedOptions;
      renderInspectionAndControls();
    });
    advToggleRow.appendChild(advBtn);
    card.appendChild(advToggleRow);

    if (state.showAdvancedOptions || state.mode === 'advanced') {
      const advBox = document.createElement('div');
      advBox.className =
        'rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-canvas)] p-3.5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs';

      const makeCheck = (checked, label, onChange) => {
        const lbl = document.createElement('label');
        lbl.className = 'flex items-start gap-2 cursor-pointer font-semibold text-[var(--text-primary)]';
        const cb = document.createElement('input');
        cb.type = 'checkbox';
        cb.checked = checked;
        cb.className = 'w-4 h-4 mt-0.5 accent-[var(--border-ink)] shrink-0';
        cb.addEventListener('change', () => onChange(cb.checked));
        const sp = document.createElement('span');
        sp.textContent = label;
        lbl.append(cb, sp);
        return lbl;
      };

      advBox.appendChild(
        makeCheck(state.parseOptions.inferTypes, 'Deteksi tipe otomatis (Angka, Boolean, Null)', (v) => {
          state.parseOptions.inferTypes = v;
        })
      );
      advBox.appendChild(
        makeCheck(state.parseOptions.emptyAsNull, 'Ubah sel/field kosong menjadi null', (v) => {
          state.parseOptions.emptyAsNull = v;
        })
      );
      advBox.appendChild(
        makeCheck(state.parseOptions.groupByFolder, 'Kelompokkan hasil Merge sesuai struktur folder', (v) => {
          state.parseOptions.groupByFolder = v;
        })
      );

      const tzWrap = document.createElement('div');
      tzWrap.className = 'flex flex-col gap-1.5 sm:col-span-2';
      const tzCheck = makeCheck(state.normalizeDates, 'Normalisasi format tanggal ke ISO 8601 + Zona Waktu:', (v) => {
        state.normalizeDates = v;
        if (state.conversionResult) renderWorkbench();
      });
      const tzSel = document.createElement('select');
      tzSel.className =
        'rounded-lg border-2 border-[var(--border-ink)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs font-bold';
      TIMEZONE_OPTIONS.forEach((optItem) => {
        const o = document.createElement('option');
        o.value = optItem.value;
        o.textContent = optItem.label;
        if (optItem.value === state.timezone) o.selected = true;
        tzSel.appendChild(o);
      });
      tzSel.addEventListener('change', () => {
        state.timezone = tzSel.value;
        if (state.conversionResult && state.normalizeDates) renderWorkbench();
      });
      tzWrap.append(tzCheck, tzSel);

      const indentWrap = document.createElement('div');
      indentWrap.className = 'flex flex-col gap-1.5';
      const indentLbl = document.createElement('span');
      indentLbl.className = 'font-extrabold text-[var(--text-primary)]';
      indentLbl.textContent = 'Format Indentasi JSON:';
      const indentSel = document.createElement('select');
      indentSel.className =
        'rounded-lg border-2 border-[var(--border-ink)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs font-bold';
      [
        ['2', 'Rapi (2 Spasi)'],
        ['4', 'Lebar (4 Spasi)'],
        ['minify', 'Minify (1 Baris Padat)'],
      ].forEach(([v, txt]) => {
        const o = document.createElement('option');
        o.value = v;
        o.textContent = txt;
        if (v === state.indentMode) o.selected = true;
        indentSel.appendChild(o);
      });
      indentSel.addEventListener('change', () => {
        state.indentMode = indentSel.value;
        if (state.conversionResult) renderWorkbench();
      });
      indentWrap.append(indentLbl, indentSel);

      advBox.append(tzWrap, indentWrap);
      card.appendChild(advBox);
    }

    // Action Buttons & Progress Bar
    const actionRow = document.createElement('div');
    actionRow.className = 'flex flex-wrap items-center gap-2.5 pt-1';

    const convertBtn = document.createElement('button');
    convertBtn.type = 'button';
    convertBtn.disabled = state.isProcessing;
    convertBtn.className =
      'trove-btn trove-btn-primary !min-h-[44px] !px-5 text-xs sm:text-sm whitespace-nowrap disabled:opacity-60';
    convertBtn.appendChild(createIcon(state.isProcessing ? 'loader' : 'zap', 17, state.isProcessing ? 'animate-spin' : ''));
    convertBtn.appendChild(
      document.createTextNode(state.isProcessing ? 'Memproses Data...' : 'Proses & Konversi ke JSON')
    );
    convertBtn.addEventListener('click', runConversion);
    actionRow.appendChild(convertBtn);

    if (state.isProcessing) {
      const cancelBtn = document.createElement('button');
      cancelBtn.type = 'button';
      cancelBtn.className =
        'trove-btn !min-h-[44px] !px-4 bg-[var(--pop-coral)] text-[#111111] text-xs sm:text-sm whitespace-nowrap';
      cancelBtn.appendChild(createIcon('x', 16));
      cancelBtn.appendChild(document.createTextNode('Batalkan'));
      cancelBtn.addEventListener('click', () => {
        if (activeAbortController) activeAbortController.abort();
      });
      actionRow.appendChild(cancelBtn);
    }

    const resetAllBtn = document.createElement('button');
    resetAllBtn.type = 'button';
    resetAllBtn.className = 'trove-btn trove-btn-secondary !min-h-[44px] !px-4 text-xs sm:text-sm whitespace-nowrap';
    resetAllBtn.appendChild(createIcon('refresh', 15));
    resetAllBtn.appendChild(document.createTextNode('Ganti Input'));
    resetAllBtn.addEventListener('click', () => {
      if (activeAbortController) activeAbortController.abort();
      state.inspection = null;
      state.conversionResult = null;
      state.baseMergedOverride = null;
      state.baseItemOverrides.clear();
      state.bannerError = '';
      renderTopBanner();
      renderInspectionAndControls();
      renderWorkbench();
    });
    actionRow.appendChild(resetAllBtn);
    card.appendChild(actionRow);

    if (state.isProcessing) {
      const progWrap = document.createElement('div');
      progWrap.className = 'flex flex-col gap-1.5';
      const progLbl = document.createElement('p');
      progLbl.setAttribute('data-progress-label', '');
      progLbl.className = 'text-xs font-bold text-[var(--text-secondary)] tabular-nums truncate';
      progLbl.textContent = `${state.progress.current}/${state.progress.total} (${state.progress.percent}%) · Memulai...`;

      const progTrack = document.createElement('div');
      progTrack.className = 'h-3 w-full rounded-full border-2 border-[var(--border-ink)] bg-[var(--bg-canvas)] overflow-hidden';
      const progFill = document.createElement('div');
      progFill.setAttribute('data-progress-fill', '');
      progFill.className = 'h-full bg-[var(--pop-green)] transition-all duration-150';
      progFill.style.width = `${state.progress.percent}%`;
      progTrack.appendChild(progFill);
      progWrap.append(progLbl, progTrack);
      card.appendChild(progWrap);
    }

    inspectionSection.appendChild(card);
  };

  /* ------------------------------------------------------------------------
   * Results Workbench (Metrics, 5 Sub-Tabs, Separate Switcher, Exports)
   * ------------------------------------------------------------------------ */
  const renderWorkbench = () => {
    workbenchSection.innerHTML = '';
    if (!state.conversionResult) return;

    const res = state.conversionResult;
    const activeData = getActiveTransformedData();
    const formattedJson = formatJsonText(activeData, state.indentMode);
    const jsonByteSize = new Blob([formattedJson]).size;
    const recordCount = countRecordsInData(activeData);

    const card = document.createElement('div');
    card.className = 'trove-surface p-4 sm:p-5 flex flex-col gap-4';

    // 1. Metrics Strip (tabular-nums)
    const metricsGrid = document.createElement('div');
    metricsGrid.className = 'grid grid-cols-2 sm:grid-cols-5 gap-2.5';
    [
      ['Berkas Terdeteksi', String(res.stats.detectedCount)],
      ['Berhasil', String(res.stats.successCount)],
      ['Gagal / Dilewati', String(res.stats.failedCount)],
      ['Record Aktif', String(recordCount)],
      ['Ukuran Output JSON', formatBytes(jsonByteSize)],
    ].forEach(([label, val]) => {
      const m = document.createElement('div');
      m.className = 'rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-canvas)] p-2.5';
      const l = document.createElement('div');
      l.className = 'text-[11px] font-bold text-[var(--text-secondary)]';
      l.textContent = label;
      const v = document.createElement('div');
      v.className = 'text-base sm:text-lg font-extrabold text-[var(--text-primary)] tabular-nums mt-0.5';
      v.textContent = val;
      m.append(l, v);
      metricsGrid.appendChild(m);
    });
    card.appendChild(metricsGrid);

    // 2. Active File Switcher (in Separate mode or multi-file batch)
    if (res.processed.length > 1) {
      const switchBar = document.createElement('div');
      switchBar.className =
        'rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-surface-muted)]/60 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5';

      const swLbl = document.createElement('span');
      swLbl.className = 'text-xs font-extrabold text-[var(--text-primary)]';
      swLbl.textContent =
        state.mode === 'separate'
          ? 'Berkas JSON Terpisah yang Sedang Diinspeksi:'
          : 'Inspeksi Hasil (Gabungan atau Per Berkas):';

      const swSel = document.createElement('select');
      swSel.className =
        'rounded-lg border-2 border-[var(--border-ink)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs font-bold max-w-full sm:max-w-md';
      const mergedOpt = document.createElement('option');
      mergedOpt.value = '__merged__';
      mergedOpt.textContent = `Hasil Gabungan (${res.processed.length} berkas)`;
      swSel.appendChild(mergedOpt);

      res.processed.forEach((item) => {
        const opt = document.createElement('option');
        opt.value = item.id;
        opt.textContent = `${item.relPath} [${item.formatLabel} · ${item.recordCount} rec]`;
        swSel.appendChild(opt);
      });
      swSel.value = state.activeItemId;
      swSel.addEventListener('change', () => {
        state.activeItemId = swSel.value;
        renderWorkbench();
      });

      switchBar.append(swLbl, swSel);
      card.appendChild(switchBar);
    }

    // 3. Workspace Sub-Tabs Navigation
    const tabsRow = document.createElement('div');
    tabsRow.className = 'flex flex-wrap gap-2 border-b-2 border-[var(--border-ink)]/20 pb-3';

    WORKSPACE_TABS.forEach((tab) => {
      const isSelected = state.activeWorkspaceTab === tab.id;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `inline-flex items-center gap-1.5 rounded-xl border-2 border-[var(--border-ink)] px-3 py-2 text-xs font-extrabold cursor-pointer transition-all whitespace-nowrap ${
        isSelected
          ? 'bg-[var(--pop-yellow)] text-[#111111] shadow-[2px_2px_0_0_var(--shadow-ink)]'
          : 'bg-[var(--bg-canvas)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-muted)]'
      }`;
      btn.appendChild(createIcon(tab.icon, 15));
      let labelText = tab.label;
      if (tab.id === 'report') {
        const totalAlerts = res.errors.length + res.warnings.length;
        if (totalAlerts > 0) labelText += ` (${totalAlerts})`;
      }
      btn.appendChild(document.createTextNode(labelText));
      btn.addEventListener('click', () => {
        state.activeWorkspaceTab = tab.id;
        renderWorkbench();
      });
      tabsRow.appendChild(btn);
    });
    card.appendChild(tabsRow);

    // 4. Active Workspace Tab Body
    const tabBody = document.createElement('div');
    tabBody.className = 'flex flex-col gap-3';

    if (state.activeWorkspaceTab === 'preview') {
      const toolbar = document.createElement('div');
      toolbar.className = 'flex flex-wrap items-center justify-between gap-2';

      const statusBadge = document.createElement('span');
      statusBadge.className =
        'inline-flex items-center gap-1.5 rounded-lg border-2 border-[var(--border-ink)] bg-[var(--pop-green)] text-[#111111] px-2.5 py-1 text-xs font-extrabold';
      statusBadge.appendChild(createIcon('checkCircle', 14));
      const statusTxt = document.createElement('span');
      statusTxt.textContent = 'JSON Valid';
      statusBadge.appendChild(statusTxt);

      const fmtBtns = document.createElement('div');
      fmtBtns.className = 'flex flex-wrap items-center gap-1.5';
      [
        ['2', '2 Spasi'],
        ['4', '4 Spasi'],
        ['minify', 'Minify'],
      ].forEach(([modeKey, lbl]) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = `px-2.5 py-1.5 rounded-lg border border-[var(--border-ink)] text-xs font-bold cursor-pointer ${
          state.indentMode === modeKey
            ? 'bg-[var(--pop-blue)] text-[#111111]'
            : 'bg-[var(--bg-canvas)] text-[var(--text-primary)]'
        }`;
        b.textContent = lbl;
        b.addEventListener('click', () => {
          state.indentMode = modeKey;
          renderWorkbench();
        });
        fmtBtns.appendChild(b);
      });

      const applyEditBtn = document.createElement('button');
      applyEditBtn.type = 'button';
      applyEditBtn.className =
        'px-3 py-1.5 rounded-lg border-2 border-[var(--border-ink)] bg-[var(--pop-yellow)] text-[#111111] text-xs font-extrabold cursor-pointer whitespace-nowrap';
      applyEditBtn.textContent = 'Terapkan Edit';

      const copyBtn = document.createElement('button');
      copyBtn.type = 'button';
      copyBtn.className =
        'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border-2 border-[var(--border-ink)] bg-[var(--bg-canvas)] text-xs font-extrabold cursor-pointer whitespace-nowrap';
      copyBtn.appendChild(createIcon('copy', 14));
      copyBtn.appendChild(document.createTextNode('Salin JSON'));

      fmtBtns.append(applyEditBtn, copyBtn);
      toolbar.append(statusBadge, fmtBtns);

      const editorErrorSlot = document.createElement('div');
      const editorTa = document.createElement('textarea');
      editorTa.rows = 16;
      editorTa.spellcheck = false;
      editorTa.className =
        'w-full rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-canvas)] p-3.5 font-mono text-xs leading-relaxed text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--pop-yellow)]';
      const MAX_EDITOR_CHARS = 350000;
      const truncated = formattedJson.length > MAX_EDITOR_CHARS;
      editorTa.value = truncated
        ? `${formattedJson.slice(0, MAX_EDITOR_CHARS)}\n\n/* ... Output besar (${formatBytes(
            jsonByteSize
          )}) dipotong pada pratinjau editor agar tetap ringan. Gunakan Tree Viewer atau unduh file untuk melihat seluruh data. */`
        : formattedJson;
      editorTa.readOnly = truncated;

      if (!truncated) {
        editorTa.addEventListener('input', () => {
          try {
            JSON.parse(editorTa.value);
            statusBadge.className =
              'inline-flex items-center gap-1.5 rounded-lg border-2 border-[var(--border-ink)] bg-[var(--pop-green)] text-[#111111] px-2.5 py-1 text-xs font-extrabold';
            statusTxt.textContent = 'JSON Valid';
            editorErrorSlot.innerHTML = '';
          } catch (e) {
            statusBadge.className =
              'inline-flex items-center gap-1.5 rounded-lg border-2 border-[var(--border-ink)] bg-[var(--pop-coral)] text-[#111111] px-2.5 py-1 text-xs font-extrabold';
            statusTxt.textContent = 'Sintaks JSON Error';
            editorErrorSlot.innerHTML = '';
            editorErrorSlot.appendChild(
              createAlertBox({
                tone: 'error',
                message: e instanceof Error ? e.message : 'Sintaks JSON tidak valid.',
              })
            );
          }
        });
      }

      applyEditBtn.disabled = truncated;
      applyEditBtn.addEventListener('click', () => {
        try {
          const parsedEdit = JSON.parse(editorTa.value);
          if (state.mode !== 'separate' || state.activeItemId === '__merged__') {
            state.baseMergedOverride = parsedEdit;
          } else {
            state.baseItemOverrides.set(state.activeItemId, parsedEdit);
          }
          showToast('Perubahan JSON manual diterapkan.', 'success');
          renderWorkbench();
        } catch (e) {
          showToast(`JSON tidak valid: ${e instanceof Error ? e.message : 'Periksa sintaks.'}`, 'error');
        }
      });

      copyBtn.addEventListener('click', async () => {
        try {
          await navigator.clipboard.writeText(truncated ? formattedJson : editorTa.value);
          showToast('JSON disalin ke clipboard.', 'success');
        } catch {
          showToast('Gagal menyalin ke clipboard.', 'error');
        }
      });

      tabBody.append(toolbar, editorErrorSlot, editorTa);
    } else if (state.activeWorkspaceTab === 'tree') {
      const searchRow = document.createElement('div');
      searchRow.className = 'flex items-center gap-2';

      const sInput = document.createElement('input');
      sInput.type = 'search';
      sInput.value = state.treeSearchQuery;
      sInput.placeholder = 'Cari key atau nilai di dalam pohon JSON...';
      sInput.className =
        'flex-1 rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-canvas)] px-3 py-2 text-xs font-semibold text-[var(--text-primary)]';

      const treeHost = document.createElement('div');
      const mountTree = () => {
        treeHost.innerHTML = '';
        treeHost.appendChild(
          renderJsonTreeViewer(activeData, {
            searchQuery: state.treeSearchQuery,
            onCopyPath: async (pathStr, val) => {
              try {
                const payload = typeof val === 'string' ? val : JSON.stringify(val, null, 2);
                await navigator.clipboard.writeText(payload);
                showToast(`Disalin dari ${pathStr}`, 'success');
              } catch {
                showToast('Gagal menyalin nilai.', 'error');
              }
            },
          })
        );
      };

      sInput.addEventListener('input', () => {
        state.treeSearchQuery = sInput.value;
        mountTree();
      });

      searchRow.appendChild(sInput);
      mountTree();
      tabBody.append(searchRow, treeHost);
    } else if (state.activeWorkspaceTab === 'schema') {
      const schemaObj = generateJsonSchema(activeData, `${state.customExportName || 'Trove'} Schema`);
      const schemaStr = JSON.stringify(schemaObj, null, 2);

      const sBar = document.createElement('div');
      sBar.className = 'flex flex-wrap items-center justify-between gap-2';
      const sInfo = document.createElement('p');
      sInfo.className = 'text-xs font-semibold text-[var(--text-secondary)]';
      sInfo.textContent = 'JSON Schema Draft 2020-12 dihasilkan otomatis dari struktur data aktif.';

      const sBtns = document.createElement('div');
      sBtns.className = 'flex items-center gap-2';

      const copySchemaBtn = document.createElement('button');
      copySchemaBtn.type = 'button';
      copySchemaBtn.className =
        'px-3 py-1.5 rounded-lg border-2 border-[var(--border-ink)] bg-[var(--bg-canvas)] text-xs font-extrabold cursor-pointer';
      copySchemaBtn.textContent = 'Salin Schema';
      copySchemaBtn.addEventListener('click', async () => {
        await navigator.clipboard.writeText(schemaStr);
        showToast('JSON Schema disalin.', 'success');
      });

      const dlSchemaBtn = document.createElement('button');
      dlSchemaBtn.type = 'button';
      dlSchemaBtn.className =
        'px-3 py-1.5 rounded-lg border-2 border-[var(--border-ink)] bg-[var(--pop-yellow)] text-[#111111] text-xs font-extrabold cursor-pointer';
      dlSchemaBtn.textContent = 'Unduh .schema.json';
      dlSchemaBtn.addEventListener('click', () => {
        triggerBlobDownload(
          new Blob([schemaStr], { type: 'application/json;charset=utf-8' }),
          `${sanitizeDownloadFilename(state.customExportName)}.schema.json`
        );
      });

      sBtns.append(copySchemaBtn, dlSchemaBtn);
      sBar.append(sInfo, sBtns);

      const pre = document.createElement('pre');
      pre.className =
        'max-h-[420px] overflow-auto rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-canvas)] p-3.5 font-mono text-xs text-[var(--text-primary)]';
      pre.textContent = schemaStr;

      tabBody.append(sBar, pre);
    } else if (state.activeWorkspaceTab === 'transform') {
      const tf = state.transforms;
      const baseDataForDedupe = getRawBaseData();
      const dupReport = detectDuplicatesInData(baseDataForDedupe);
      const fieldKeys = collectFieldKeys(baseDataForDedupe);

      // A. Search & Filter Card
      const filterCard = document.createElement('div');
      filterCard.className = 'rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-canvas)] p-3.5 flex flex-col gap-3';
      const fTitle = document.createElement('h4');
      fTitle.className = 'text-xs sm:text-sm font-extrabold text-[var(--text-primary)]';
      fTitle.textContent = '1. Pencarian & Filter Data';

      const fGrid = document.createElement('div');
      fGrid.className = 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs';

      const qIn = document.createElement('input');
      qIn.type = 'search';
      qIn.placeholder = 'Cari kata kunci di semua field...';
      qIn.value = tf.query;
      qIn.className = 'rounded-lg border-2 border-[var(--border-ink)] bg-[var(--bg-surface)] px-2.5 py-2 font-semibold';
      qIn.addEventListener('input', () => {
        tf.query = qIn.value;
      });

      const keySel = document.createElement('select');
      keySel.className = 'rounded-lg border-2 border-[var(--border-ink)] bg-[var(--bg-surface)] px-2.5 py-2 font-bold';
      const anyKeyOpt = document.createElement('option');
      anyKeyOpt.value = '';
      anyKeyOpt.textContent = '-- Pilih Field Filter (Opsional) --';
      keySel.appendChild(anyKeyOpt);
      fieldKeys.forEach((k) => {
        const o = document.createElement('option');
        o.value = k;
        o.textContent = k;
        if (k === tf.filterKey) o.selected = true;
        keySel.appendChild(o);
      });
      keySel.addEventListener('change', () => {
        tf.filterKey = keySel.value;
      });

      const opSel = document.createElement('select');
      opSel.className = 'rounded-lg border-2 border-[var(--border-ink)] bg-[var(--bg-surface)] px-2.5 py-2 font-bold';
      [
        ['contains', 'Mengandung (contains)'],
        ['equals', 'Sama persis (equals)'],
        ['gt', 'Lebih besar (>)'],
        ['lt', 'Lebih kecil (<)'],
        ['not_empty', 'Tidak kosong'],
        ['is_empty', 'Kosong / Null'],
      ].forEach(([v, txt]) => {
        const o = document.createElement('option');
        o.value = v;
        o.textContent = txt;
        if (v === tf.filterOp) o.selected = true;
        opSel.appendChild(o);
      });
      opSel.addEventListener('change', () => {
        tf.filterOp = opSel.value;
      });

      const valIn = document.createElement('input');
      valIn.type = 'text';
      valIn.placeholder = 'Nilai pembanding filter...';
      valIn.value = tf.filterValue;
      valIn.className = 'rounded-lg border-2 border-[var(--border-ink)] bg-[var(--bg-surface)] px-2.5 py-2 font-semibold';
      valIn.addEventListener('input', () => {
        tf.filterValue = valIn.value;
      });

      const fromIn = document.createElement('input');
      fromIn.type = 'date';
      fromIn.value = tf.dateFrom;
      fromIn.title = 'Tanggal Mulai';
      fromIn.className = 'rounded-lg border-2 border-[var(--border-ink)] bg-[var(--bg-surface)] px-2.5 py-2 font-semibold';
      fromIn.addEventListener('change', () => {
        tf.dateFrom = fromIn.value;
      });

      const toIn = document.createElement('input');
      toIn.type = 'date';
      toIn.value = tf.dateTo;
      toIn.title = 'Tanggal Akhir';
      toIn.className = 'rounded-lg border-2 border-[var(--border-ink)] bg-[var(--bg-surface)] px-2.5 py-2 font-semibold';
      toIn.addEventListener('change', () => {
        tf.dateTo = toIn.value;
      });

      fGrid.append(qIn, keySel, opSel, valIn, fromIn, toIn);

      const fActions = document.createElement('div');
      fActions.className = 'flex flex-wrap items-center gap-2';
      const applyFilterBtn = document.createElement('button');
      applyFilterBtn.type = 'button';
      applyFilterBtn.className =
        'px-3 py-1.5 rounded-lg border-2 border-[var(--border-ink)] bg-[var(--pop-yellow)] text-[#111111] text-xs font-extrabold cursor-pointer';
      applyFilterBtn.textContent = 'Terapkan Filter';
      applyFilterBtn.addEventListener('click', () => {
        showToast(`Filter diterapkan (${countRecordsInData(getActiveTransformedData())} record cocok).`, 'success');
        renderWorkbench();
      });

      const resetTfBtn = document.createElement('button');
      resetTfBtn.type = 'button';
      resetTfBtn.className =
        'px-3 py-1.5 rounded-lg border-2 border-[var(--border-ink)] bg-[var(--bg-surface)] text-xs font-bold cursor-pointer';
      resetTfBtn.textContent = 'Reset Semua Transformasi';
      resetTfBtn.addEventListener('click', () => {
        state.baseMergedOverride = null;
        state.baseItemOverrides.clear();
        state.normalizeDates = false;
        tf.query = '';
        tf.filterKey = '';
        tf.filterOp = 'contains';
        tf.filterValue = '';
        tf.dateFrom = '';
        tf.dateTo = '';
        tf.renameRules = [];
        tf.redaction.enabled = false;
        tf.redaction.customSensitiveKeys = '';
        showToast('Semua filter & transformasi dikembalikan ke hasil parsing asli.', 'success');
        renderInspectionAndControls();
        renderWorkbench();
      });
      fActions.append(applyFilterBtn, resetTfBtn);
      filterCard.append(fTitle, fGrid, fActions);

      // B. Duplicate Detection Card
      const dedupeCard = document.createElement('div');
      dedupeCard.className = 'rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-canvas)] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3';
      const dLeft = document.createElement('div');
      const dTitle = document.createElement('h4');
      dTitle.className = 'text-xs sm:text-sm font-extrabold text-[var(--text-primary)]';
      dTitle.textContent = '2. Deteksi & Penghapusan Duplikat (Non-Destruktif)';
      const dDesc = document.createElement('p');
      dDesc.className = 'text-xs text-[var(--text-secondary)] mt-0.5 tabular-nums';
      dDesc.textContent =
        dupReport.totalDuplicates > 0
          ? `Terdeteksi ${dupReport.totalDuplicates} record duplikat persis pada ${dupReport.groups.length} array.`
          : 'Tidak ada record duplikat persis yang terdeteksi pada data aktif.';
      dLeft.append(dTitle, dDesc);

      const dedupeBtn = document.createElement('button');
      dedupeBtn.type = 'button';
      dedupeBtn.disabled = dupReport.totalDuplicates === 0;
      dedupeBtn.className =
        'px-3 py-2 rounded-lg border-2 border-[var(--border-ink)] bg-[var(--pop-coral)] text-[#111111] text-xs font-extrabold cursor-pointer disabled:opacity-45 shrink-0 whitespace-nowrap';
      dedupeBtn.textContent = `Hapus ${dupReport.totalDuplicates} Duplikat`;
      dedupeBtn.addEventListener('click', () => {
        const resDedupe = removeDuplicatesFromData(cloneJsonSafe(baseDataForDedupe));
        if (state.mode !== 'separate' || state.activeItemId === '__merged__') {
          state.baseMergedOverride = resDedupe.data;
        } else {
          state.baseItemOverrides.set(state.activeItemId, resDedupe.data);
        }
        showToast(`${resDedupe.removedCount} record duplikat dihapus (dapat di-reset kapan saja).`, 'success');
        renderWorkbench();
      });
      dedupeCard.append(dLeft, dedupeBtn);

      // C. Key Renaming Card
      const renameCard = document.createElement('div');
      renameCard.className = 'rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-canvas)] p-3.5 flex flex-col gap-2.5';
      const rTitle = document.createElement('h4');
      rTitle.className = 'text-xs sm:text-sm font-extrabold text-[var(--text-primary)]';
      rTitle.textContent = '3. Ubah Nama Key / Properti (Key Renaming)';

      const rRow = document.createElement('div');
      rRow.className = 'flex flex-wrap items-center gap-2 text-xs';
      const fromKeyIn = document.createElement('input');
      fromKeyIn.type = 'text';
      fromKeyIn.placeholder = 'Nama key asal (mis. user_name)';
      fromKeyIn.className = 'flex-1 min-w-[140px] rounded-lg border-2 border-[var(--border-ink)] bg-[var(--bg-surface)] px-2.5 py-1.5 font-mono';
      const toKeyIn = document.createElement('input');
      toKeyIn.type = 'text';
      toKeyIn.placeholder = 'Nama key baru (mis. username)';
      toKeyIn.className = 'flex-1 min-w-[140px] rounded-lg border-2 border-[var(--border-ink)] bg-[var(--bg-surface)] px-2.5 py-1.5 font-mono';
      const addRenameBtn = document.createElement('button');
      addRenameBtn.type = 'button';
      addRenameBtn.className =
        'px-3 py-1.5 rounded-lg border-2 border-[var(--border-ink)] bg-[var(--pop-blue)] text-[#111111] text-xs font-extrabold cursor-pointer whitespace-nowrap';
      addRenameBtn.textContent = '+ Tambah Aturan';
      addRenameBtn.addEventListener('click', () => {
        const f = fromKeyIn.value.trim();
        const t = toKeyIn.value.trim();
        if (!f || !t) {
          showToast('Isi nama key asal dan key baru.', 'error');
          return;
        }
        tf.renameRules.push({ from: f, to: t });
        renderWorkbench();
      });
      rRow.append(fromKeyIn, toKeyIn, addRenameBtn);
      renameCard.append(rTitle, rRow);

      if (tf.renameRules.length > 0) {
        const rulesList = document.createElement('div');
        rulesList.className = 'flex flex-wrap gap-2';
        tf.renameRules.forEach((rule, idx) => {
          const item = document.createElement('span');
          item.className =
            'inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-ink)] bg-[var(--bg-surface)] px-2.5 py-1 font-mono text-xs';
          item.textContent = `${rule.from} → ${rule.to}`;
          const rm = document.createElement('button');
          rm.type = 'button';
          rm.className = 'font-sans font-extrabold text-rose-600 cursor-pointer';
          rm.textContent = '×';
          rm.addEventListener('click', () => {
            tf.renameRules.splice(idx, 1);
            renderWorkbench();
          });
          item.appendChild(rm);
          rulesList.appendChild(item);
        });
        renameCard.appendChild(rulesList);
      }

      // D. Data Redaction Card
      const redactCard = document.createElement('div');
      redactCard.className = 'rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-canvas)] p-3.5 flex flex-col gap-2.5 text-xs';
      const redHead = document.createElement('label');
      redHead.className = 'flex items-center gap-2 font-extrabold text-[var(--text-primary)] cursor-pointer';
      const redCb = document.createElement('input');
      redCb.type = 'checkbox';
      redCb.checked = tf.redaction.enabled;
      redCb.className = 'w-4 h-4 accent-[var(--border-ink)]';
      redCb.addEventListener('change', () => {
        tf.redaction.enabled = redCb.checked;
        renderWorkbench();
      });
      redHead.append(redCb, document.createTextNode('4. Aktifkan Redaksi / Sensor Data Sensitif (Lokal)'));

      const redOpts = document.createElement('div');
      redOpts.className = 'flex flex-wrap gap-3';
      [
        ['maskEmails', 'Email'],
        ['maskPhones', 'Nomor Telepon'],
        ['maskIps', 'Alamat IP'],
        ['maskTokens', 'Token / Password / JWT'],
      ].forEach(([k, lbl]) => {
        const l = document.createElement('label');
        l.className = 'flex items-center gap-1.5 font-semibold cursor-pointer';
        const c = document.createElement('input');
        c.type = 'checkbox';
        c.checked = tf.redaction[k];
        c.className = 'w-3.5 h-3.5 accent-[var(--border-ink)]';
        c.addEventListener('change', () => {
          tf.redaction[k] = c.checked;
          if (tf.redaction.enabled) renderWorkbench();
        });
        l.append(c, document.createTextNode(lbl));
        redOpts.appendChild(l);
      });

      const customRedIn = document.createElement('input');
      customRedIn.type = 'text';
      customRedIn.placeholder = 'Key sensitif tambahan (pisahkan koma, mis: nik, gaji, alamat)';
      customRedIn.value = tf.redaction.customSensitiveKeys;
      customRedIn.className = 'rounded-lg border-2 border-[var(--border-ink)] bg-[var(--bg-surface)] px-2.5 py-1.5 font-semibold';
      customRedIn.addEventListener('change', () => {
        tf.redaction.customSensitiveKeys = customRedIn.value;
        if (tf.redaction.enabled) renderWorkbench();
      });

      redactCard.append(redHead, redOpts, customRedIn);
      tabBody.append(filterCard, dedupeCard, renameCard, redactCard);
    } else if (state.activeWorkspaceTab === 'report') {
      if (res.errors.length === 0 && res.warnings.length === 0) {
        tabBody.appendChild(
          createAlertBox({
            tone: 'success',
            title: 'Tidak Ada Error atau Peringatan',
            message: 'Seluruh berkas berhasil di-parse dan terstruktur tanpa kendala.',
          })
        );
      } else {
        if (res.errors.length > 0) {
          const errTitle = document.createElement('h4');
          errTitle.className = 'text-xs font-extrabold text-rose-700 dark:text-rose-300';
          errTitle.textContent = `Berkas Gagal / Diblokir (${res.errors.length})`;
          tabBody.appendChild(errTitle);
          res.errors.forEach((e) => {
            tabBody.appendChild(
              createAlertBox({
                tone: 'error',
                title: e.file,
                message: e.reason,
              })
            );
          });
        }
        if (res.warnings.length > 0) {
          const warnTitle = document.createElement('h4');
          warnTitle.className = 'text-xs font-extrabold text-[var(--text-primary)] mt-2';
          warnTitle.textContent = `Peringatan Struktur & Parsing (${res.warnings.length})`;
          tabBody.appendChild(warnTitle);
          const warnList = document.createElement('ul');
          warnList.className =
            'rounded-xl border-2 border-[var(--border-ink)] bg-[var(--pop-butter)] text-[#111111] p-3 flex flex-col gap-1.5 text-xs';
          res.warnings.forEach((w) => {
            const li = document.createElement('li');
            li.textContent = `[${w.file}] ${w.message}`;
            warnList.appendChild(li);
          });
          tabBody.appendChild(warnList);
        }
      }
    }

    card.appendChild(tabBody);

    // 5. Export Bar (.json, .jsonl, .csv, .zip)
    const exportBar = document.createElement('div');
    exportBar.className =
      'pt-3 border-t-2 border-[var(--border-ink)]/20 flex flex-col gap-3';

    const expConfigRow = document.createElement('div');
    expConfigRow.className = 'flex flex-col sm:flex-row sm:items-center justify-between gap-2.5';

    const fnWrap = document.createElement('label');
    fnWrap.className = 'flex items-center gap-2 text-xs font-extrabold text-[var(--text-primary)] flex-1';
    fnWrap.textContent = 'Nama File Ekspor:';
    const fnIn = document.createElement('input');
    fnIn.type = 'text';
    fnIn.value = state.customExportName;
    fnIn.className =
      'flex-1 max-w-xs rounded-lg border-2 border-[var(--border-ink)] bg-[var(--bg-canvas)] px-2.5 py-1.5 font-mono text-xs';
    fnIn.addEventListener('input', () => {
      state.customExportName = fnIn.value;
    });
    fnWrap.appendChild(fnIn);

    const zipFolderCheck = document.createElement('label');
    zipFolderCheck.className = 'flex items-center gap-2 text-xs font-semibold text-[var(--text-primary)] cursor-pointer';
    const zCb = document.createElement('input');
    zCb.type = 'checkbox';
    zCb.checked = state.preserveZipFolders;
    zCb.className = 'w-4 h-4 accent-[var(--border-ink)]';
    zCb.addEventListener('change', () => {
      state.preserveZipFolders = zCb.checked;
    });
    zipFolderCheck.append(zCb, document.createTextNode('Pertahankan struktur folder di ZIP'));

    expConfigRow.append(fnWrap, zipFolderCheck);

    const expBtns = document.createElement('div');
    expBtns.className = 'flex flex-wrap items-center gap-2.5';

    const baseName = sanitizeDownloadFilename(state.customExportName || 'trove-data', 'trove-data');

    const dlJsonBtn = document.createElement('button');
    dlJsonBtn.type = 'button';
    dlJsonBtn.className = 'trove-btn trove-btn-primary !min-h-[42px] !px-4 text-xs whitespace-nowrap';
    dlJsonBtn.appendChild(createIcon('download', 15));
    dlJsonBtn.appendChild(document.createTextNode('Unduh .json'));
    dlJsonBtn.addEventListener('click', () => {
      triggerBlobDownload(
        new Blob([formattedJson], { type: 'application/json;charset=utf-8' }),
        `${baseName}.json`
      );
    });

    const dlJsonlBtn = document.createElement('button');
    dlJsonlBtn.type = 'button';
    dlJsonlBtn.className = 'trove-btn trove-btn-secondary !min-h-[42px] !px-4 text-xs whitespace-nowrap';
    dlJsonlBtn.appendChild(createIcon('download', 15));
    dlJsonlBtn.appendChild(document.createTextNode('Unduh .jsonl'));
    dlJsonlBtn.addEventListener('click', () => {
      const jsonl = convertJsonToJsonl(activeData);
      triggerBlobDownload(
        new Blob([jsonl], { type: 'application/x-ndjson;charset=utf-8' }),
        `${baseName}.jsonl`
      );
    });

    const dlCsvBtn = document.createElement('button');
    dlCsvBtn.type = 'button';
    dlCsvBtn.className = 'trove-btn trove-btn-secondary !min-h-[42px] !px-4 text-xs whitespace-nowrap';
    dlCsvBtn.appendChild(createIcon('download', 15));
    dlCsvBtn.appendChild(document.createTextNode('Unduh .csv'));
    dlCsvBtn.addEventListener('click', () => {
      try {
        const csvStr = convertJsonToCsv(activeData);
        triggerBlobDownload(
          new Blob([`\uFEFF${csvStr}`], { type: 'text/csv;charset=utf-8' }),
          `${baseName}.csv`
        );
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Struktur tidak kompatibel dengan CSV.', 'error');
      }
    });

    const dlZipBtn = document.createElement('button');
    dlZipBtn.type = 'button';
    dlZipBtn.className =
      'trove-btn !min-h-[42px] !px-4 bg-[var(--pop-green)] text-[#111111] text-xs whitespace-nowrap';
    dlZipBtn.appendChild(createIcon('fileArchive', 15));
    dlZipBtn.appendChild(document.createTextNode('Unduh .zip (Semua JSON)'));
    dlZipBtn.addEventListener('click', async () => {
      const zip = new JSZip();
      const usedPaths = new Set();

      for (const item of res.processed) {
        const rawItemData = state.baseItemOverrides.has(item.id)
          ? state.baseItemOverrides.get(item.id)
          : item.data;
        const transformedItem = applyTransformsToValue(rawItemData);
        const text = formatJsonText(transformedItem, state.indentMode);

        let targetPath = state.preserveZipFolders
          ? replaceFileExtension(item.relPath, 'json')
          : replaceFileExtension(item.fileName, 'json');

        if (usedPaths.has(targetPath)) {
          let n = 2;
          const stem = targetPath.replace(/\.json$/i, '');
          while (usedPaths.has(`${stem}_${n}.json`)) n++;
          targetPath = `${stem}_${n}.json`;
        }
        usedPaths.add(targetPath);
        zip.file(targetPath, text);
      }

      if (res.errors.length > 0 || res.warnings.length > 0) {
        zip.file(
          '_conversion_report.json',
          JSON.stringify({ stats: res.stats, errors: res.errors, warnings: res.warnings }, null, 2)
        );
      }

      const zipBlob = await zip.generateAsync({ type: 'blob' });
      triggerBlobDownload(zipBlob, `${baseName}-json.zip`);
      showToast('Arsip ZIP berisi semua hasil JSON siap diunduh.', 'success');
    });

    expBtns.append(dlJsonBtn, dlJsonlBtn, dlCsvBtn, dlZipBtn);
    exportBar.append(expConfigRow, expBtns);
    card.appendChild(exportBar);

    workbenchSection.appendChild(card);
  };

  buildInputCard();
  return root;
}
