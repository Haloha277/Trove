import JSZip from 'jszip';
import { createIcon } from '../../icons.js';
import {
  createAlertBox,
  createDropZone,
  formatBytes,
  getFileExtension,
  sanitizeDownloadFilename,
  triggerBlobDownload,
} from './shared.js';

const MAX_ZIP_INPUT_BYTES = 120 * 1024 * 1024; // 120 MB
const MAX_PACK_TOTAL_BYTES = 150 * 1024 * 1024; // 150 MB

export function renderArchiveConverterPanel({ showToast }) {
  const panel = document.createElement('div');
  panel.className = 'flex flex-col gap-5';

  let mode = 'create'; // 'create' | 'manage'

  const modeBar = document.createElement('div');
  modeBar.className = 'grid grid-cols-1 sm:grid-cols-2 gap-3';

  const makeModeBtn = (title, sub, iconName) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className =
      'text-left rounded-2xl border-2 border-[var(--border-ink)] p-4 flex items-start gap-3 cursor-pointer transition-all min-h-[72px]';
    const ic = document.createElement('div');
    ic.className =
      'w-10 h-10 rounded-xl border-2 border-[var(--border-ink)] flex items-center justify-center shrink-0';
    ic.appendChild(createIcon(iconName, 19));

    const txtCol = document.createElement('div');
    txtCol.className = 'min-w-0 flex flex-col gap-0.5';
    const tEl = document.createElement('p');
    tEl.className = 'text-sm font-extrabold';
    tEl.textContent = title;
    const sEl = document.createElement('p');
    sEl.className = 'text-xs font-medium opacity-85 leading-snug';
    sEl.textContent = sub;
    txtCol.append(tEl, sEl);
    btn.append(ic, txtCol);
    return { btn, ic };
  };

  const createBtnObj = makeModeBtn(
    'Buat Arsip ZIP Baru',
    'Gabungkan banyak file menjadi satu file .zip dengan pilihan tingkat kompresi.',
    'plus'
  );
  const manageBtnObj = makeModeBtn(
    'Buka, Ekstrak & Kelola ZIP',
    'Lihat isi arsip .zip, ekstrak file satuan, hapus item, atau tambahkan file baru lalu simpan ulang.',
    'folderOpen'
  );
  modeBar.append(createBtnObj.btn, manageBtnObj.btn);

  const viewport = document.createElement('div');
  viewport.className = 'flex flex-col gap-4';

  /* ==========================================================================
     MODE 1: CREATE ZIP
     ========================================================================== */
  const createWrap = document.createElement('div');
  createWrap.className = 'flex flex-col gap-4';

  /** @type {Array<{ id: string, file: File, path: string }>} */
  let packItems = [];
  let isPacking = false;
  let compressionLevel = '6';
  let archiveBaseName = 'arsip-trove';

  const createErrorSlot = document.createElement('div');
  const createCard = document.createElement('div');
  createCard.className = 'trove-surface rounded-2xl p-4 sm:p-5 flex flex-col gap-4 hidden';
  const createResultSlot = document.createElement('div');

  const { element: createDrop } = createDropZone({
    id: 'fc-zip-create-input',
    accept: '',
    multiple: true,
    icon: 'fileArchive',
    accentClass: 'bg-[var(--pop-yellow)] text-[#111111]',
    title: 'Pilih atau seret file untuk dimasukkan ke ZIP',
    subtitle: 'Bisa menambah file bertahap dari berbagai folder. Seluruh kompresi berjalan lokal di browser.',
    hint: `Total kapasitas gabungan hingga ${formatBytes(MAX_PACK_TOTAL_BYTES)}`,
    onFiles: (files) => {
      createErrorSlot.innerHTML = '';
      const currentTotal = packItems.reduce((sum, it) => sum + it.file.size, 0);
      let addedBytes = 0;
      const next = [];
      const rejected = [];

      const existingPaths = new Set(packItems.map((it) => it.path));

      for (const file of files) {
        if (currentTotal + addedBytes + file.size > MAX_PACK_TOTAL_BYTES) {
          rejected.push(`${file.name} (total arsip melebihi batas ${formatBytes(MAX_PACK_TOTAL_BYTES)})`);
          continue;
        }
        let targetPath = file.webkitRelativePath || file.name;
        if (existingPaths.has(targetPath)) {
          const dot = targetPath.lastIndexOf('.');
          let n = 2;
          let candidate = dot > 0 ? `${targetPath.slice(0, dot)}_${n}${targetPath.slice(dot)}` : `${targetPath}_${n}`;
          while (existingPaths.has(candidate)) {
            n += 1;
            candidate = dot > 0 ? `${targetPath.slice(0, dot)}_${n}${targetPath.slice(dot)}` : `${targetPath}_${n}`;
          }
          targetPath = candidate;
        }
        existingPaths.add(targetPath);
        addedBytes += file.size;
        next.push({
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          file,
          path: targetPath,
        });
      }

      if (next.length > 0) {
        packItems = [...packItems, ...next];
        renderCreateState();
      }
      if (rejected.length > 0) {
        createErrorSlot.appendChild(
          createAlertBox({
            tone: 'error',
            title: 'Sebagian file dilewati',
            message: rejected.slice(0, 3).join('; '),
          })
        );
      }
    },
  });

  const renderCreateState = () => {
    createCard.innerHTML = '';
    if (packItems.length === 0) {
      createCard.classList.add('hidden');
      return;
    }

    createCard.classList.remove('hidden');

    const topSettings = document.createElement('div');
    topSettings.className = 'grid grid-cols-1 sm:grid-cols-2 gap-3.5';

    const nameWrap = document.createElement('div');
    nameWrap.className = 'flex flex-col gap-1.5';
    const nameLbl = document.createElement('label');
    nameLbl.htmlFor = 'fc-zip-name';
    nameLbl.className = 'text-xs font-extrabold uppercase tracking-wider text-[var(--text-secondary)]';
    nameLbl.textContent = 'Nama File Arsip (.zip)';
    const nameInput = document.createElement('input');
    nameInput.id = 'fc-zip-name';
    nameInput.type = 'text';
    nameInput.value = archiveBaseName;
    nameInput.placeholder = 'arsip-trove';
    nameInput.className =
      'min-h-[44px] px-3.5 rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-canvas)] text-sm font-bold text-[var(--text-primary)]';
    nameInput.addEventListener('input', () => {
      archiveBaseName = nameInput.value;
    });
    nameWrap.append(nameLbl, nameInput);

    const compWrap = document.createElement('div');
    compWrap.className = 'flex flex-col gap-1.5';
    const compLbl = document.createElement('label');
    compLbl.htmlFor = 'fc-zip-comp';
    compLbl.className = 'text-xs font-extrabold uppercase tracking-wider text-[var(--text-secondary)]';
    compLbl.textContent = 'Tingkat Kompresi';
    const compSelect = document.createElement('select');
    compSelect.id = 'fc-zip-comp';
    compSelect.className =
      'min-h-[44px] px-3 rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-canvas)] text-sm font-bold text-[var(--text-primary)] cursor-pointer';
    [
      { value: '6', label: 'Seimbang — DEFLATE Level 6 (Rekomendasi)' },
      { value: '9', label: 'Maksimal — DEFLATE Level 9 (Paling Kecil)' },
      { value: '1', label: 'Cepat — DEFLATE Level 1' },
      { value: '0', label: 'Tanpa Kompresi (STORE)' },
    ].forEach((optItem) => {
      const opt = document.createElement('option');
      opt.value = optItem.value;
      opt.textContent = optItem.label;
      if (optItem.value === compressionLevel) opt.selected = true;
      compSelect.appendChild(opt);
    });
    compSelect.addEventListener('change', () => {
      compressionLevel = compSelect.value;
    });
    compWrap.append(compLbl, compSelect);
    topSettings.append(nameWrap, compWrap);

    // File list
    const listWrap = document.createElement('div');
    listWrap.className =
      'max-h-[260px] overflow-y-auto rounded-xl border-2 border-[var(--border-ink)] divide-y divide-[var(--border-ink)]/15 bg-[var(--bg-canvas)]';

    packItems.forEach((entry) => {
      const row = document.createElement('div');
      row.className = 'px-3.5 py-2.5 flex items-center justify-between gap-3';
      const left = document.createElement('div');
      left.className = 'min-w-0 flex items-center gap-2.5';
      const extTag = document.createElement('span');
      extTag.className =
        'px-2 py-0.5 rounded-md border border-[var(--border-ink)] bg-[var(--bg-surface-muted)] text-[10px] font-extrabold uppercase shrink-0';
      extTag.textContent = getFileExtension(entry.path) || 'FILE';
      const pEl = document.createElement('span');
      pEl.className = 'text-xs sm:text-sm font-bold text-[var(--text-primary)] truncate';
      pEl.textContent = entry.path;
      left.append(extTag, pEl);

      const right = document.createElement('div');
      right.className = 'flex items-center gap-2.5 shrink-0';
      const sEl = document.createElement('span');
      sEl.className = 'text-xs font-semibold text-[var(--text-secondary)] tabular-nums';
      sEl.textContent = formatBytes(entry.file.size);
      const rmBtn = document.createElement('button');
      rmBtn.type = 'button';
      rmBtn.className =
        'w-8 h-8 rounded-lg border border-[var(--border-ink)]/30 hover:bg-[var(--state-error-bg)] flex items-center justify-center cursor-pointer';
      rmBtn.setAttribute('aria-label', `Hapus ${entry.path}`);
      rmBtn.disabled = isPacking;
      rmBtn.appendChild(createIcon('x', 14));
      rmBtn.addEventListener('click', () => {
        packItems = packItems.filter((it) => it.id !== entry.id);
        renderCreateState();
      });
      right.append(sEl, rmBtn);

      row.append(left, right);
      listWrap.appendChild(row);
    });

    // Progress bar
    const progWrap = document.createElement('div');
    progWrap.className = isPacking ? 'flex flex-col gap-1.5' : 'hidden flex flex-col gap-1.5';
    const progTxt = document.createElement('p');
    progTxt.className = 'text-xs font-bold text-[var(--text-secondary)] tabular-nums';
    const progTrack = document.createElement('div');
    progTrack.className =
      'w-full h-3 rounded-full border-2 border-[var(--border-ink)] bg-[var(--bg-surface-muted)] overflow-hidden';
    const progFill = document.createElement('div');
    progFill.className = 'h-full bg-[var(--pop-yellow)] transition-all duration-150';
    progFill.style.width = '0%';
    progTrack.appendChild(progFill);
    progWrap.append(progTxt, progTrack);

    const totalSize = packItems.reduce((sum, it) => sum + it.file.size, 0);
    const footerRow = document.createElement('div');
    footerRow.className = 'flex flex-wrap items-center justify-between gap-3 pt-1';

    const sumEl = document.createElement('p');
    sumEl.className = 'text-xs sm:text-sm font-bold text-[var(--text-secondary)] tabular-nums';
    sumEl.textContent = `${packItems.length} file · Total asli ${formatBytes(totalSize)}`;

    const btnGroup = document.createElement('div');
    btnGroup.className = 'flex flex-wrap items-center gap-2.5 w-full sm:w-auto';

    const clearAllBtn = document.createElement('button');
    clearAllBtn.type = 'button';
    clearAllBtn.className = 'trove-btn trove-btn-secondary !min-h-[44px] text-xs sm:text-sm';
    clearAllBtn.disabled = isPacking;
    clearAllBtn.appendChild(createIcon('trash', 16));
    const clTxt = document.createElement('span');
    clTxt.textContent = 'Kosongkan';
    clearAllBtn.appendChild(clTxt);
    clearAllBtn.addEventListener('click', () => {
      packItems = [];
      createResultSlot.innerHTML = '';
      renderCreateState();
    });

    const packBtn = document.createElement('button');
    packBtn.type = 'button';
    packBtn.className = 'trove-btn trove-btn-primary !min-h-[44px] flex-1 sm:flex-initial justify-center';
    packBtn.disabled = isPacking;
    packBtn.appendChild(createIcon(isPacking ? 'loader' : 'download', 17, isPacking ? 'trove-spin' : ''));
    const pkTxt = document.createElement('span');
    pkTxt.textContent = isPacking ? 'Membuat ZIP...' : 'Buat & Unduh ZIP';
    packBtn.appendChild(pkTxt);

    packBtn.addEventListener('click', async () => {
      if (isPacking || packItems.length === 0) return;
      isPacking = true;
      createErrorSlot.innerHTML = '';
      createResultSlot.innerHTML = '';
      progWrap.classList.remove('hidden');
      progTxt.textContent = 'Mengemas file ke dalam arsip ZIP (0%)...';
      progFill.style.width = '5%';

      try {
        const zip = new JSZip();
        packItems.forEach((entry) => {
          zip.file(entry.path, entry.file);
        });
        const lvl = Number(compressionLevel);
        const blob = await zip.generateAsync(
          {
            type: 'blob',
            compression: lvl === 0 ? 'STORE' : 'DEFLATE',
            compressionOptions: lvl === 0 ? undefined : { level: lvl },
          },
          (meta) => {
            const pct = Math.round(meta.percent);
            progTxt.textContent = `Mengompres arsip ZIP (${pct}%)...`;
            progFill.style.width = `${Math.max(5, pct)}%`;
          }
        );

        const cleanBase = sanitizeDownloadFilename(archiveBaseName.replace(/\.zip$/i, ''), 'arsip-trove');
        const outName = `${cleanBase}.zip`;
        triggerBlobDownload(blob, outName);

        const savedPct = totalSize > 0 ? Math.round(((totalSize - blob.size) / totalSize) * 100) : 0;
        createResultSlot.appendChild(
          createAlertBox({
            tone: 'success',
            title: `Arsip "${outName}" berhasil dibuat`,
            message: `${packItems.length} file dikemas: ${formatBytes(totalSize)} → ${formatBytes(blob.size)} (${
              savedPct >= 0 ? `hemat ${savedPct}%` : `+${Math.abs(savedPct)}%`
            }).`,
          })
        );
        showToast(`${outName} berhasil diunduh`);
      } catch (err) {
        createErrorSlot.appendChild(
          createAlertBox({
            tone: 'error',
            title: 'Gagal membuat arsip ZIP',
            message: err instanceof Error ? err.message : 'Terjadi kesalahan saat mengompres file.',
          })
        );
      } finally {
        isPacking = false;
        renderCreateState();
      }
    });

    btnGroup.append(clearAllBtn, packBtn);
    footerRow.append(sumEl, btnGroup);
    createCard.append(topSettings, listWrap, progWrap, footerRow);
  };

  createWrap.append(createDrop, createErrorSlot, createCard, createResultSlot);

  /* ==========================================================================
     MODE 2: INSPECT, EXTRACT & EDIT EXISTING ZIP
     ========================================================================== */
  const manageWrap = document.createElement('div');
  manageWrap.className = 'flex flex-col gap-4';

  const manageErrorSlot = document.createElement('div');
  const manageCard = document.createElement('div');
  manageCard.className = 'trove-surface rounded-2xl p-4 sm:p-5 flex flex-col gap-4 hidden';

  /** @type {{ name: string, size: number, zip: JSZip, entries: Array<{ path: string, dir: boolean, uncompressedSize: number, compressedSize: number }> } | null} */
  let loadedZip = null;
  let searchFilter = '';
  let isBusyManage = false;

  const refreshLoadedEntries = () => {
    if (!loadedZip) return;
    /** @type {Array<{ path: string, dir: boolean, uncompressedSize: number, compressedSize: number }>} */
    const list = [];
    loadedZip.zip.forEach((relPath, zipObj) => {
      const dataObj = /** @type {any} */ (zipObj);
      const uSize = Number(dataObj?._data?.uncompressedSize) || 0;
      const cSize = Number(dataObj?._data?.compressedSize) || 0;
      list.push({
        path: relPath,
        dir: Boolean(zipObj.dir),
        uncompressedSize: uSize,
        compressedSize: cSize,
      });
    });
    list.sort((a, b) => {
      if (a.dir !== b.dir) return a.dir ? -1 : 1;
      return a.path.localeCompare(b.path);
    });
    loadedZip.entries = list;
  };

  const { element: manageDrop } = createDropZone({
    id: 'fc-zip-open-input',
    accept: '.zip,application/zip,application/x-zip-compressed',
    multiple: false,
    icon: 'folderOpen',
    accentClass: 'bg-[var(--pop-violet)] text-[#111111]',
    title: 'Pilih atau seret file .zip untuk dibuka',
    subtitle: 'Periksa daftar file di dalam ZIP, ekstrak file tertentu, hapus atau tambah file, lalu simpan ulang.',
    hint: `Maksimal ${formatBytes(MAX_ZIP_INPUT_BYTES)} · Diproses 100% lokal di browser`,
    onFiles: async (files) => {
      const picked = files[0];
      if (!picked) return;
      manageErrorSlot.innerHTML = '';

      const ext = getFileExtension(picked.name);
      if (ext !== 'zip' && !picked.type.includes('zip')) {
        manageErrorSlot.appendChild(
          createAlertBox({
            tone: 'error',
            title: 'Bukan file ZIP',
            message: `File "${picked.name}" bukan arsip .zip yang valid.`,
          })
        );
        return;
      }
      if (picked.size > MAX_ZIP_INPUT_BYTES) {
        manageErrorSlot.appendChild(
          createAlertBox({
            tone: 'error',
            message: `Ukuran ZIP (${formatBytes(picked.size)}) melebihi batas ${formatBytes(MAX_ZIP_INPUT_BYTES)}.`,
          })
        );
        return;
      }

      try {
        const zip = await JSZip.loadAsync(picked);
        loadedZip = { name: picked.name, size: picked.size, zip, entries: [] };
        searchFilter = '';
        refreshLoadedEntries();
        renderManageState();
      } catch {
        manageErrorSlot.appendChild(
          createAlertBox({
            tone: 'error',
            title: 'Gagal membaca file ZIP',
            message: 'Arsip ZIP mungkin rusak, terenkripsi password, atau formatnya tidak valid.',
          })
        );
      }
    },
  });

  // Hidden input for adding extra files into loaded ZIP
  const addExtraInput = document.createElement('input');
  addExtraInput.type = 'file';
  addExtraInput.multiple = true;
  addExtraInput.className = 'sr-only';
  addExtraInput.addEventListener('change', () => {
    if (!loadedZip || !addExtraInput.files?.length) return;
    const files = Array.from(addExtraInput.files);
    files.forEach((f) => {
      loadedZip.zip.file(f.name, f);
    });
    addExtraInput.value = '';
    refreshLoadedEntries();
    renderManageState();
    showToast(`${files.length} file ditambahkan ke arsip`);
  });

  const renderManageState = () => {
    manageCard.innerHTML = '';
    if (!loadedZip) {
      manageCard.classList.add('hidden');
      return;
    }
    manageCard.classList.remove('hidden');

    const fileEntries = loadedZip.entries.filter((e) => !e.dir);
    const totalUncompressed = fileEntries.reduce((acc, e) => acc + e.uncompressedSize, 0);

    const headRow = document.createElement('div');
    headRow.className = 'flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[var(--border-ink)]/15';

    const meta = document.createElement('div');
    meta.className = 'min-w-0';
    const titleEl = document.createElement('p');
    titleEl.className = 'text-sm sm:text-base font-extrabold truncate';
    titleEl.textContent = loadedZip.name;
    const subEl = document.createElement('p');
    subEl.className = 'text-xs font-semibold text-[var(--text-secondary)] tabular-nums';
    subEl.textContent = `${fileEntries.length} file · Ukuran ZIP ${formatBytes(loadedZip.size)} · Total isi ${formatBytes(totalUncompressed)}`;
    meta.append(titleEl, subEl);

    const headBtns = document.createElement('div');
    headBtns.className = 'flex flex-wrap items-center gap-2';

    const addFileBtn = document.createElement('button');
    addFileBtn.type = 'button';
    addFileBtn.className = 'trove-btn trove-btn-secondary !min-h-[40px] !px-3.5 text-xs';
    addFileBtn.disabled = isBusyManage;
    addFileBtn.appendChild(createIcon('plus', 15));
    const afTxt = document.createElement('span');
    afTxt.textContent = 'Tambah File';
    addFileBtn.appendChild(afTxt);
    addFileBtn.addEventListener('click', () => addExtraInput.click());

    const repackBtn = document.createElement('button');
    repackBtn.type = 'button';
    repackBtn.className = 'trove-btn trove-btn-primary !min-h-[40px] !px-3.5 text-xs';
    repackBtn.disabled = isBusyManage || fileEntries.length === 0;
    repackBtn.appendChild(createIcon('download', 15));
    const rpTxt = document.createElement('span');
    rpTxt.textContent = 'Simpan Ulang (.zip)';
    repackBtn.appendChild(rpTxt);
    repackBtn.addEventListener('click', async () => {
      if (!loadedZip || isBusyManage) return;
      isBusyManage = true;
      rpTxt.textContent = 'Menyimpan...';
      try {
        const blob = await loadedZip.zip.generateAsync({
          type: 'blob',
          compression: 'DEFLATE',
          compressionOptions: { level: 6 },
        });
        const outName = loadedZip.name.replace(/\.zip$/i, '') + '-edited.zip';
        triggerBlobDownload(blob, outName);
        showToast(`Arsip "${outName}" berhasil disimpan`);
      } catch {
        showToast('Gagal menyimpan ulang arsip ZIP', 'error');
      } finally {
        isBusyManage = false;
        renderManageState();
      }
    });

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'trove-icon-btn !min-w-[40px] !min-h-[40px]';
    closeBtn.setAttribute('aria-label', 'Tutup arsip ZIP');
    closeBtn.appendChild(createIcon('x', 16));
    closeBtn.addEventListener('click', () => {
      loadedZip = null;
      renderManageState();
    });

    headBtns.append(addFileBtn, repackBtn, closeBtn);
    headRow.append(meta, headBtns);

    // Search filter
    const searchWrap = document.createElement('div');
    searchWrap.className =
      'flex items-center gap-2 px-3 min-h-[42px] rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-canvas)]';
    searchWrap.appendChild(createIcon('search', 16, 'text-[var(--text-muted)] shrink-0'));
    const searchInput = document.createElement('input');
    searchInput.type = 'search';
    searchInput.value = searchFilter;
    searchInput.placeholder = 'Cari nama file di dalam arsip ZIP...';
    searchInput.className =
      'flex-1 min-w-0 bg-transparent text-xs sm:text-sm font-medium text-[var(--text-primary)] focus:outline-none';
    searchWrap.appendChild(searchInput);

    const entriesList = document.createElement('div');
    entriesList.className =
      'max-h-[320px] overflow-y-auto rounded-xl border-2 border-[var(--border-ink)] divide-y divide-[var(--border-ink)]/15 bg-[var(--bg-canvas)]';

    const renderEntries = () => {
      entriesList.innerHTML = '';
      const q = searchFilter.trim().toLowerCase();
      const visible = loadedZip.entries.filter((e) => !e.dir && (!q || e.path.toLowerCase().includes(q)));

      if (visible.length === 0) {
        const empty = document.createElement('p');
        empty.className = 'p-4 text-center text-xs sm:text-sm font-semibold text-[var(--text-muted)]';
        empty.textContent = q ? 'Tidak ada file yang cocok dengan pencarian.' : 'Arsip ZIP tidak memiliki file.';
        entriesList.appendChild(empty);
        return;
      }

      visible.forEach((entry) => {
        const row = document.createElement('div');
        row.className = 'px-3.5 py-2.5 flex items-center justify-between gap-3';

        const left = document.createElement('div');
        left.className = 'min-w-0 flex-1';
        const pEl = document.createElement('p');
        pEl.className = 'text-xs sm:text-sm font-bold text-[var(--text-primary)] truncate';
        pEl.textContent = entry.path;
        const sEl = document.createElement('p');
        sEl.className = 'text-[11px] font-semibold text-[var(--text-secondary)] tabular-nums';
        sEl.textContent =
          entry.uncompressedSize > 0
            ? `${formatBytes(entry.uncompressedSize)} (terkompresi ${formatBytes(entry.compressedSize)})`
            : 'File baru / belum dikompresi ulang';
        left.append(pEl, sEl);

        const right = document.createElement('div');
        right.className = 'flex items-center gap-1.5 shrink-0';

        const extractBtn = document.createElement('button');
        extractBtn.type = 'button';
        extractBtn.className = 'trove-btn trove-btn-secondary !min-h-[36px] !px-3 text-xs';
        extractBtn.appendChild(createIcon('download', 14));
        const exTxt = document.createElement('span');
        exTxt.textContent = 'Ekstrak';
        extractBtn.appendChild(exTxt);
        extractBtn.addEventListener('click', async () => {
          const zipEntry = loadedZip?.zip.file(entry.path);
          if (!zipEntry) return;
          extractBtn.disabled = true;
          try {
            const blob = await zipEntry.async('blob');
            const baseName = entry.path.split('/').pop() || entry.path;
            triggerBlobDownload(blob, baseName);
          } catch {
            showToast(`Gagal mengekstrak ${entry.path}`, 'error');
          } finally {
            extractBtn.disabled = false;
          }
        });

        const delBtn = document.createElement('button');
        delBtn.type = 'button';
        delBtn.className =
          'w-9 h-9 rounded-xl border-2 border-[var(--border-ink)] hover:bg-[var(--state-error-bg)] flex items-center justify-center cursor-pointer';
        delBtn.setAttribute('aria-label', `Hapus ${entry.path} dari ZIP`);
        delBtn.appendChild(createIcon('trash', 14));
        delBtn.addEventListener('click', () => {
          if (!loadedZip) return;
          loadedZip.zip.remove(entry.path);
          refreshLoadedEntries();
          renderManageState();
          showToast(`${entry.path} dihapus dari arsip`);
        });

        right.append(extractBtn, delBtn);
        row.append(left, right);
        entriesList.appendChild(row);
      });
    };

    searchInput.addEventListener('input', () => {
      searchFilter = searchInput.value;
      renderEntries();
    });

    renderEntries();
    manageCard.append(addExtraInput, headRow, searchWrap, entriesList);
  };

  manageWrap.append(manageDrop, manageErrorSlot, manageCard);

  /* ==========================================================================
     MODE SWITCHING
     ========================================================================== */
  const syncModeUI = () => {
    const isCreate = mode === 'create';
    createBtnObj.btn.className = `text-left rounded-2xl border-2 border-[var(--border-ink)] p-4 flex items-start gap-3 cursor-pointer transition-all min-h-[72px] ${
      isCreate
        ? 'bg-[var(--pop-yellow)] text-[#111111] shadow-[4px_4px_0_0_var(--shadow-ink)]'
        : 'bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-muted)]'
    }`;
    createBtnObj.ic.className = `w-10 h-10 rounded-xl border-2 border-[var(--border-ink)] flex items-center justify-center shrink-0 ${
      isCreate ? 'bg-white text-[#111111]' : 'bg-[var(--pop-yellow)] text-[#111111]'
    }`;

    manageBtnObj.btn.className = `text-left rounded-2xl border-2 border-[var(--border-ink)] p-4 flex items-start gap-3 cursor-pointer transition-all min-h-[72px] ${
      !isCreate
        ? 'bg-[var(--pop-yellow)] text-[#111111] shadow-[4px_4px_0_0_var(--shadow-ink)]'
        : 'bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-muted)]'
    }`;
    manageBtnObj.ic.className = `w-10 h-10 rounded-xl border-2 border-[var(--border-ink)] flex items-center justify-center shrink-0 ${
      !isCreate ? 'bg-white text-[#111111]' : 'bg-[var(--pop-violet)] text-[#111111]'
    }`;

    viewport.innerHTML = '';
    viewport.appendChild(isCreate ? createWrap : manageWrap);
  };

  createBtnObj.btn.addEventListener('click', () => {
    mode = 'create';
    syncModeUI();
  });

  manageBtnObj.btn.addEventListener('click', () => {
    mode = 'manage';
    syncModeUI();
  });

  syncModeUI();
  panel.append(modeBar, viewport);
  return panel;
}
