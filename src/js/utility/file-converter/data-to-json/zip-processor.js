import JSZip from 'jszip';
import { getFileExtension } from '../shared.js';
import { detectBestAdapter } from './adapters.js';
import { parseBytesToStructuredJson } from './parsers.js';

export const ZIP_LIMITS = {
  MAX_ZIP_FILE_BYTES: 150 * 1024 * 1024, // 150 MB compressed input
  LARGE_ZIP_WARN_BYTES: 35 * 1024 * 1024, // 35 MB warning threshold
  MAX_ENTRY_COUNT: 2500,
  MAX_ENTRY_BYTES: 35 * 1024 * 1024, // 35 MB per file
  MAX_TOTAL_UNCOMPRESSED_BYTES: 180 * 1024 * 1024, // 180 MB cumulative budget
  SUSPICIOUS_COMPRESSION_RATIO: 100,
};

const SUPPORTED_DATA_EXTS = new Set([
  'txt',
  'text',
  'csv',
  'tsv',
  'xml',
  'rss',
  'atom',
  'yaml',
  'yml',
  'json',
  'jsonl',
  'ndjson',
  'html',
  'htm',
  'xhtml',
  'log',
  'md',
  'markdown',
  'ini',
  'conf',
  'cfg',
  'env',
  'properties',
  'toml',
  'pdf',
  'docx',
  'xlsx',
  'pptx',
  'odt',
  'ods',
  'odp',
  'rtf',
]);

const KNOWN_BINARY_EXTS = new Set([
  'png',
  'jpg',
  'jpeg',
  'webp',
  'gif',
  'bmp',
  'ico',
  'avif',
  'mp3',
  'wav',
  'ogg',
  'm4a',
  'flac',
  'mp4',
  'mov',
  'avi',
  'mkv',
  'webm',
  'exe',
  'dll',
  'so',
  'dylib',
  'bin',
  'woff',
  'woff2',
  'ttf',
  'otf',
  'zip',
  'rar',
  '7z',
  'tar',
  'gz',
  'doc',
  'xls',
  'ppt',
]);

function yieldToMainThread() {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

export function isUnsafeZipPath(rawPath) {
  const s = String(rawPath || '');
  if (!s || s.includes('\0')) return true;
  if (/^[a-zA-Z]:[\\/]/.test(s) || s.startsWith('/') || s.startsWith('\\')) return true;
  const parts = s.replace(/\\/g, '/').split('/');
  return parts.some((p) => p === '..');
}

export function sanitizeRelativePath(rawPath) {
  return String(rawPath || '')
    .replace(/\\/g, '/')
    .split('/')
    .map((p) => p.trim())
    .filter((p) => p && p !== '.' && p !== '..')
    .join('/');
}

function getFolderFromPath(relPath) {
  const idx = relPath.lastIndexOf('/');
  return idx > 0 ? relPath.slice(0, idx) : '(Root)';
}

function detectQuickFormatLabel(ext) {
  if (!ext) return 'Teks / Tanpa Ekstensi';
  const map = {
    json: 'JSON',
    jsonl: 'JSON Lines',
    ndjson: 'JSON Lines',
    csv: 'CSV',
    tsv: 'TSV',
    xml: 'XML',
    rss: 'RSS XML',
    atom: 'Atom XML',
    yaml: 'YAML',
    yml: 'YAML',
    html: 'HTML',
    htm: 'HTML',
    md: 'Markdown',
    markdown: 'Markdown',
    log: 'Log File',
    txt: 'Plain Text',
    ini: 'INI Config',
    conf: 'Config',
    cfg: 'Config',
    env: 'ENV Config',
    properties: 'Properties',
    toml: 'TOML Config',
    pdf: 'PDF Document',
    docx: 'Word (.docx)',
    xlsx: 'Excel (.xlsx)',
    pptx: 'PowerPoint (.pptx)',
    odt: 'OpenDocument Text',
    ods: 'OpenDocument Sheet',
    odp: 'OpenDocument Slide',
    rtf: 'Rich Text (.rtf)',
  };
  return map[ext] || (KNOWN_BINARY_EXTS.has(ext) ? `Biner (.${ext})` : `Teks (.${ext})`);
}

/**
 * Safely inspects a ZIP archive without decompressing oversized/malicious entries eagerly.
 */
export async function inspectInputForDataToJson(inputItems, { signal, onProgress } = {}) {
  const items = Array.from(inputItems || []).filter(Boolean);
  if (items.length === 0) {
    throw new Error('Tidak ada file yang dipilih.');
  }

  const securityWarnings = [];
  const entries = [];

  const singleFile = items.length === 1 ? (items[0].file || items[0]) : null;
  const isSingleZip =
    singleFile &&
    (getFileExtension(singleFile.name) === 'zip' || String(singleFile.type || '').includes('zip'));

  if (isSingleZip) {
    if (singleFile.size > ZIP_LIMITS.MAX_ZIP_FILE_BYTES) {
      throw new Error(
        `Ukuran arsip ZIP (${Math.round(singleFile.size / (1024 * 1024))} MB) melebihi batas aman browser (${Math.round(
          ZIP_LIMITS.MAX_ZIP_FILE_BYTES / (1024 * 1024)
        )} MB).`
      );
    }
    if (singleFile.size >= ZIP_LIMITS.LARGE_ZIP_WARN_BYTES) {
      securityWarnings.push(
        `Arsip ZIP berukuran besar (${(singleFile.size / (1024 * 1024)).toFixed(
          1
        )} MB). Pemrosesan berjalan lokal di browser dan mungkin membutuhkan waktu beberapa saat.`
      );
    }

    const zip = await JSZip.loadAsync(singleFile);
    const rawNames = Object.keys(zip.files);
    if (rawNames.length > ZIP_LIMITS.MAX_ENTRY_COUNT) {
      securityWarnings.push(
        `ZIP berisi ${rawNames.length} entri (melebihi batas aman ${ZIP_LIMITS.MAX_ENTRY_COUNT}). Hanya ${ZIP_LIMITS.MAX_ENTRY_COUNT} entri pertama yang diinspeksi untuk mencegah browser hang.`
      );
    }

    let declaredUncompressedSum = 0;
    let inspectedCount = 0;

    for (const rawName of rawNames) {
      if (signal?.aborted) throw new Error('Proses dibatalkan oleh pengguna.');
      if (inspectedCount >= ZIP_LIMITS.MAX_ENTRY_COUNT) break;

      const zipObj = zip.files[rawName];
      if (!zipObj || zipObj.dir) continue;

      if (isUnsafeZipPath(rawName)) {
        securityWarnings.push(`Entri berbahaya diblokir (path traversal / path absolut): "${rawName}".`);
        continue;
      }

      const relPath = sanitizeRelativePath(rawName);
      if (!relPath || relPath.startsWith('__MACOSX/') || relPath.split('/').pop() === '.DS_Store') {
        continue;
      }

      const fileName = relPath.split('/').pop() || relPath;
      const ext = getFileExtension(fileName);
      const declaredSize = Number(zipObj._data?.uncompressedSize || 0);
      const compressedSize = Number(zipObj._data?.compressedSize || 0);

      let blockedReason = '';
      if (declaredSize > ZIP_LIMITS.MAX_ENTRY_BYTES) {
        blockedReason = `Melebihi batas ukuran per file (${Math.round(ZIP_LIMITS.MAX_ENTRY_BYTES / (1024 * 1024))} MB).`;
      } else if (
        compressedSize > 0 &&
        declaredSize > 1024 * 1024 &&
        declaredSize / compressedSize > ZIP_LIMITS.SUSPICIOUS_COMPRESSION_RATIO
      ) {
        blockedReason = `Rasio kompresi mencurigakan (${Math.round(
          declaredSize / compressedSize
        )}x) — diblokir untuk perlindungan ZIP bomb.`;
      }

      if (declaredSize > 0) declaredUncompressedSum += declaredSize;
      if (declaredUncompressedSum > ZIP_LIMITS.MAX_TOTAL_UNCOMPRESSED_BYTES && !blockedReason) {
        blockedReason = 'Total ukuran dekompresi ZIP melebihi batas aman memori (180 MB).';
      }

      const supported = !blockedReason && (!KNOWN_BINARY_EXTS.has(ext) || SUPPORTED_DATA_EXTS.has(ext));
      if (blockedReason) {
        securityWarnings.push(`${relPath}: ${blockedReason}`);
      }

      entries.push({
        id: `${relPath}#${inspectedCount}`,
        relPath,
        folderPath: getFolderFromPath(relPath),
        fileName,
        ext,
        quickFormat: detectQuickFormatLabel(ext),
        size: declaredSize,
        compressedSize,
        supported,
        selected: supported,
        blockedReason,
        sourceType: 'zip-entry',
        zipObj,
        file: null,
      });

      inspectedCount++;
      if (inspectedCount % 50 === 0) {
        if (onProgress) onProgress({ phase: 'inspect', current: inspectedCount, total: rawNames.length });
        await yieldToMainThread();
      }
    }

    entries.sort((a, b) => a.relPath.localeCompare(b.relPath));
    const adapterMatch = detectBestAdapter(entries);
    entries.forEach((e) => {
      e.categoryKey = adapterMatch.adapter.categorizeEntry(e);
    });

    return {
      sourceKind: 'zip',
      sourceName: singleFile.name,
      totalInputBytes: singleFile.size,
      adapterMatch,
      securityWarnings,
      entries,
    };
  }

  // Loose files or folder selection
  let count = 0;
  for (const item of items) {
    if (signal?.aborted) throw new Error('Proses dibatalkan oleh pengguna.');
    const file = item.file || item;
    const rawRel = item.relPath || file.webkitRelativePath || file.name;
    const relPath = sanitizeRelativePath(rawRel) || file.name;
    if (relPath.startsWith('__MACOSX/') || relPath.split('/').pop() === '.DS_Store') continue;

    const ext = getFileExtension(file.name);
    if (ext === 'zip' && items.length > 1) {
      // Unpack nested ZIP inside multi-file selection safely
      try {
        const sub = await inspectInputForDataToJson([file], { signal });
        sub.securityWarnings.forEach((w) => securityWarnings.push(`[${file.name}] ${w}`));
        const prefix = sanitizeRelativePath(file.name.replace(/\.zip$/i, ''));
        sub.entries.forEach((se) => {
          const nextRel = `${prefix}/${se.relPath}`;
          entries.push({
            ...se,
            id: `${nextRel}#${entries.length}`,
            relPath: nextRel,
            folderPath: getFolderFromPath(nextRel),
          });
        });
        continue;
      } catch (err) {
        securityWarnings.push(`Gagal membuka arsip ${file.name}: ${err instanceof Error ? err.message : 'ZIP rusak'}`);
        continue;
      }
    }

    let blockedReason = '';
    if (file.size > ZIP_LIMITS.MAX_ENTRY_BYTES) {
      blockedReason = `Ukuran file (${(file.size / (1024 * 1024)).toFixed(1)} MB) melebihi batas aman per file (35 MB).`;
    }
    const supported = !blockedReason && (!KNOWN_BINARY_EXTS.has(ext) || SUPPORTED_DATA_EXTS.has(ext));

    entries.push({
      id: `${relPath}#${count}`,
      relPath,
      folderPath: getFolderFromPath(relPath),
      fileName: file.name,
      ext,
      quickFormat: detectQuickFormatLabel(ext),
      size: file.size,
      compressedSize: file.size,
      supported,
      selected: supported,
      blockedReason,
      sourceType: 'file',
      zipObj: null,
      file,
    });
    count++;
    if (count % 30 === 0) await yieldToMainThread();
  }

  entries.sort((a, b) => a.relPath.localeCompare(b.relPath));
  const adapterMatch = detectBestAdapter(entries);
  entries.forEach((e) => {
    e.categoryKey = adapterMatch.adapter.categorizeEntry(e);
  });

  const totalInputBytes = entries.reduce((sum, e) => sum + (e.size || 0), 0);
  if (totalInputBytes >= ZIP_LIMITS.LARGE_ZIP_WARN_BYTES) {
    securityWarnings.push(
      `Total ukuran input besar (${(totalInputBytes / (1024 * 1024)).toFixed(1)} MB). Pemrosesan dilakukan secara bertahap agar browser tetap responsif.`
    );
  }

  return {
    sourceKind: entries.length > 1 ? 'batch' : 'single',
    sourceName: entries.length === 1 ? entries[0].fileName : `${entries.length} Berkas Terpilih`,
    totalInputBytes,
    adapterMatch,
    securityWarnings,
    entries,
  };
}

/**
 * Parses selected entries into structured JSON records safely with ZIP bomb memory budget tracking.
 */
export async function processEntriesToJson(
  entries,
  {
    adapter,
    mode = 'merge', // 'convert-all' | 'convert-selected' | 'merge' | 'separate' | 'advanced'
    groupByFolder = true,
    parseOptions = {},
    signal,
    onProgress,
  }
) {
  const targetEntries =
    mode === 'convert-all'
      ? entries.filter((e) => e.supported)
      : entries.filter((e) => e.selected && e.supported);

  if (targetEntries.length === 0) {
    throw new Error('Tidak ada file yang didukung atau dipilih untuk dikonversi ke JSON.');
  }

  const processed = [];
  const errors = [];
  const warnings = [];
  let cumulativeBytes = 0;

  for (let i = 0; i < targetEntries.length; i++) {
    if (signal?.aborted) {
      throw new Error('Proses konversi dibatalkan oleh pengguna.');
    }

    const entry = targetEntries[i];
    if (onProgress) {
      onProgress({
        current: i + 1,
        total: targetEntries.length,
        percent: Math.round(((i + 0.2) / targetEntries.length) * 100),
        fileName: entry.relPath,
      });
    }

    try {
      let bytes;
      if (entry.sourceType === 'zip-entry' && entry.zipObj) {
        bytes = await entry.zipObj.async('uint8array');
      } else if (entry.file) {
        bytes = new Uint8Array(await entry.file.arrayBuffer());
      } else {
        throw new Error('Sumber data file tidak tersedia.');
      }

      if (bytes.byteLength > ZIP_LIMITS.MAX_ENTRY_BYTES) {
        throw new Error(
          `Ukuran hasil dekompresi (${(bytes.byteLength / (1024 * 1024)).toFixed(1)} MB) melebihi batas aman 35 MB.`
        );
      }

      cumulativeBytes += bytes.byteLength;
      if (cumulativeBytes > ZIP_LIMITS.MAX_TOTAL_UNCOMPRESSED_BYTES) {
        throw new Error('Batas aman memori (180 MB total dekompresi) terlampaui untuk mencegah browser crash.');
      }

      const parsed = await parseBytesToStructuredJson({
        fileName: entry.fileName,
        relPath: entry.relPath,
        bytes,
        options: parseOptions,
      });

      if (parsed.warnings && parsed.warnings.length > 0) {
        parsed.warnings.forEach((w) => {
          warnings.push({ file: entry.relPath, message: w });
        });
      }

      processed.push({
        id: entry.id,
        relPath: entry.relPath,
        folderPath: entry.folderPath,
        fileName: entry.fileName,
        categoryKey: entry.categoryKey || 'root',
        formatId: parsed.formatId,
        formatLabel: parsed.formatLabel,
        confidence: parsed.confidence,
        recordCount: parsed.recordCount,
        encoding: parsed.encoding || 'utf-8',
        warnings: parsed.warnings || [],
        data: parsed.data,
      });
    } catch (err) {
      errors.push({
        file: entry.relPath,
        reason: err instanceof Error ? err.message : 'Gagal membaca atau mem-parse struktur file.',
      });
    }

    // Cooperative yield to keep UI responsive across large batches
    if (i % 4 === 3) {
      await yieldToMainThread();
    }
  }

  // Also record blocked/unsupported entries in the error/skip report if user attempted convert-all or selected them
  entries
    .filter((e) => !e.supported && (mode === 'convert-all' || e.selected))
    .forEach((e) => {
      errors.push({
        file: e.relPath,
        reason: e.blockedReason || `Format "${e.quickFormat}" adalah file biner yang tidak dapat diubah menjadi JSON terstruktur.`,
      });
    });

  if (processed.length === 0) {
    const firstReason = errors[0]?.reason || 'Semua file gagal diproses.';
    throw new Error(`Tidak ada file yang berhasil dikonversi. ${firstReason}`);
  }

  const mergedData = adapter.mergeResults(processed, { groupByFolder });

  return {
    processed,
    mergedData,
    errors,
    warnings,
    stats: {
      detectedCount: entries.length,
      attemptedCount: targetEntries.length,
      successCount: processed.length,
      failedCount: errors.length,
      totalBytesRead: cumulativeBytes,
    },
  };
}
