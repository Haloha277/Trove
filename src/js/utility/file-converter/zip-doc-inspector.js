import JSZip from 'jszip';
import { getFileExtension, replaceFileExtension, sanitizeDownloadFilename } from './shared.js';

export const OFFICE_DOC_EXTS = new Set([
  'doc',
  'docx',
  'xls',
  'xlsx',
  'ppt',
  'pptx',
  'odt',
  'ods',
  'odp',
  'rtf',
]);

export const LOCAL_DOC_EXTS = new Set(['txt', 'md', 'markdown', 'html', 'htm', 'csv', 'json']);
const IMAGE_EXTS = new Set(['png', 'jpg', 'jpeg', 'webp', 'gif', 'bmp', 'svg', 'ico', 'avif']);
const AUDIO_EXTS = new Set(['mp3', 'wav', 'ogg', 'oga', 'm4a', 'aac', 'flac', 'webm', 'opus', 'aiff', 'aif']);

function startsWithBytes(bytes, sig) {
  if (!bytes || bytes.length < sig.length) return false;
  for (let i = 0; i < sig.length; i++) {
    if (bytes[i] !== sig[i]) return false;
  }
  return true;
}

function isLikelyUtf8Text(bytes) {
  if (!bytes || bytes.length === 0) return false;
  const sampleLen = Math.min(bytes.length, 4096);
  let controlCount = 0;
  for (let i = 0; i < sampleLen; i++) {
    const b = bytes[i];
    if (b === 0) return false;
    if (b < 0x20 && b !== 0x09 && b !== 0x0a && b !== 0x0d) {
      controlCount++;
    }
  }
  return controlCount / sampleLen < 0.05;
}

function detectSignatureFromBytes(bytes) {
  if (!bytes || bytes.length === 0) return { kind: 'empty', label: 'File Kosong (0 B)' };

  if (startsWithBytes(bytes, [0x25, 0x50, 0x44, 0x46, 0x2d])) {
    return { kind: 'pdf', label: 'Dokumen PDF (.pdf)' };
  }
  if (startsWithBytes(bytes, [0x50, 0x4b, 0x03, 0x04])) {
    return { kind: 'pkzip', label: 'Kontainer ZIP / OOXML / ODF' };
  }
  if (startsWithBytes(bytes, [0xd0, 0xcf, 0x11, 0xe0])) {
    return { kind: 'ole2', label: 'Dokumen Office Legacy (OLE2)' };
  }
  if (startsWithBytes(bytes, [0x89, 0x50, 0x4e, 0x47])) {
    return { kind: 'image', label: 'Gambar PNG' };
  }
  if (startsWithBytes(bytes, [0xff, 0xd8, 0xff])) {
    return { kind: 'image', label: 'Gambar JPEG' };
  }
  if (startsWithBytes(bytes, [0x47, 0x49, 0x46, 0x38])) {
    return { kind: 'image', label: 'Gambar GIF' };
  }
  if (startsWithBytes(bytes, [0x42, 0x4d])) {
    return { kind: 'image', label: 'Gambar BMP' };
  }
  if (startsWithBytes(bytes, [0x52, 0x49, 0x46, 0x46]) && bytes.length >= 12) {
    const tag = String.fromCharCode(bytes[8], bytes[9], bytes[10], bytes[11]);
    if (tag === 'WEBP') return { kind: 'image', label: 'Gambar WebP' };
    if (tag === 'WAVE') return { kind: 'audio', label: 'Audio WAV' };
  }
  if (startsWithBytes(bytes, [0x49, 0x44, 0x33]) || startsWithBytes(bytes, [0xff, 0xfb])) {
    return { kind: 'audio', label: 'Audio MP3' };
  }
  if (startsWithBytes(bytes, [0x4f, 0x67, 0x67, 0x53])) {
    return { kind: 'audio', label: 'Audio OGG' };
  }
  if (startsWithBytes(bytes, [0x66, 0x4c, 0x61, 0x43])) {
    return { kind: 'audio', label: 'Audio FLAC' };
  }

  const headText = new TextDecoder('utf-8', { fatal: false })
    .decode(bytes.subarray(0, Math.min(bytes.length, 512)))
    .trimStart();

  if (headText.startsWith('{\\rtf')) {
    return { kind: 'rtf', label: 'Rich Text Format (.rtf)' };
  }
  if (/^<svg[\s>]/i.test(headText) || (headText.startsWith('<?xml') && /<svg[\s>]/i.test(headText))) {
    return { kind: 'image', label: 'Gambar Vektor SVG' };
  }
  if (/^<!doctype\s+html/i.test(headText) || /^<html[\s>]/i.test(headText)) {
    return { kind: 'html', label: 'Dokumen HTML' };
  }
  if (isLikelyUtf8Text(bytes)) {
    return { kind: 'text', label: 'Teks UTF-8' };
  }
  return { kind: 'binary', label: 'File Biner' };
}

function getMimeForExt(ext) {
  const map = {
    doc: 'application/msword',
    docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    xls: 'application/vnd.ms-excel',
    xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    ppt: 'application/vnd.ms-powerpoint',
    pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    odt: 'application/vnd.oasis.opendocument.text',
    ods: 'application/vnd.oasis.opendocument.spreadsheet',
    odp: 'application/vnd.oasis.opendocument.presentation',
    rtf: 'application/rtf',
  };
  return map[ext] || 'application/octet-stream';
}

export function getStemWithoutExt(filename) {
  const name = String(filename || '').trim() || 'dokumen';
  const dot = name.lastIndexOf('.');
  return dot > 0 ? name.slice(0, dot) : name;
}

export function normalizeRelPath(rawPath) {
  const parts = String(rawPath || '')
    .replace(/\\/g, '/')
    .split('/')
    .map((p) => p.trim())
    .filter((p) => p && p !== '.' && p !== '..');
  return parts.join('/');
}

export function getFolderPath(relPath) {
  const norm = normalizeRelPath(relPath);
  const idx = norm.lastIndexOf('/');
  return idx > 0 ? norm.slice(0, idx) : '';
}

export function isFolderMatch(entryFolder, targetFolder) {
  if (targetFolder === '') return entryFolder === '';
  return entryFolder === targetFolder || entryFolder.startsWith(`${targetFolder}/`);
}

export function buildOutputFileName(customStem, fallbackFileName, targetExt) {
  const rawStem = String(customStem || '').trim() || getStemWithoutExt(fallbackFileName);
  const safeStem = sanitizeDownloadFilename(rawStem, 'dokumen-trove');
  const cleanExt = String(targetExt || '').replace(/^\./, '').trim();
  return cleanExt ? `${safeStem}.${cleanExt}` : safeStem;
}

export function buildOutputZipPath(relPath, customStem, targetExt, keepFolderStructure = true) {
  const fileName = relPath.split('/').pop() || relPath;
  const outName = buildOutputFileName(customStem, fileName, targetExt);
  if (!keepFolderStructure) return outName;
  const folder = getFolderPath(relPath);
  return folder ? `${folder}/${outName}` : outName;
}

function classifyBytesEntry(relPath, bytes) {
  const cleanRel = normalizeRelPath(relPath);
  const fileName = cleanRel.split('/').pop() || cleanRel;
  const folderPath = getFolderPath(cleanRel);
  const ext = getFileExtension(fileName);
  const size = bytes.byteLength;
  const sig = detectSignatureFromBytes(bytes);

  let category = 'unsupported';
  let detectedTypeLabel = sig.label;
  let sourceExt = ext;
  let detailNote = '';
  let textContent = '';
  let officeFile = null;

  if (size === 0) {
    category = 'unsupported';
    detectedTypeLabel = 'File Kosong';
    detailNote = 'File berukuran 0 byte tidak dapat dikonversi.';
  } else if (OFFICE_DOC_EXTS.has(ext)) {
    if (ext === 'rtf' && sig.kind !== 'rtf' && sig.kind !== 'text') {
      category = 'unsupported';
      detectedTypeLabel = `Bukan RTF valid (${sig.label})`;
      detailNote = 'Ekstensi .rtf tetapi isi file tidak sesuai signature RTF.';
    } else if ((ext === 'doc' || ext === 'xls' || ext === 'ppt') && sig.kind !== 'ole2' && sig.kind !== 'rtf') {
      category = 'office';
      detectedTypeLabel = `Dokumen Office (.${ext.toUpperCase()})`;
      detailNote = 'Konversi ke PDF diproses di server Office API (memerlukan persetujuan upload).';
      officeFile = new File([bytes], fileName, { type: getMimeForExt(ext) });
    } else if (['docx', 'xlsx', 'pptx', 'odt', 'ods', 'odp'].includes(ext) && sig.kind !== 'pkzip') {
      category = 'unsupported';
      detectedTypeLabel = `Ekstensi .${ext} tidak cocok (${sig.label})`;
      detailNote = `File berekstensi .${ext} seharusnya kontainer Office (PKZIP), tetapi terdeteksi sebagai ${sig.label}.`;
    } else {
      category = 'office';
      detectedTypeLabel = `Dokumen Office (.${ext.toUpperCase()})`;
      detailNote = 'Konversi ke PDF diproses di server Railway (memerlukan persetujuan upload).';
      officeFile = new File([bytes], fileName, { type: getMimeForExt(ext) });
    }
  } else if (LOCAL_DOC_EXTS.has(ext) || (sig.kind === 'html' && !IMAGE_EXTS.has(ext) && !AUDIO_EXTS.has(ext))) {
    if (sig.kind === 'binary' || sig.kind === 'image' || sig.kind === 'audio' || sig.kind === 'pdf' || sig.kind === 'pkzip') {
      category = 'unsupported';
      detectedTypeLabel = `Isi bukan teks (${sig.label})`;
      detailNote = `Ekstensi .${ext || '?'} tidak sesuai dengan isi file (${sig.label}).`;
    } else {
      textContent = new TextDecoder('utf-8', { fatal: false }).decode(bytes);
      if (ext === 'json') {
        try {
          const parsed = JSON.parse(textContent);
          category = 'local';
          sourceExt = 'json';
          detectedTypeLabel = 'JSON (.json)';
          const itemCount = Array.isArray(parsed) ? `${parsed.length} item` : 'Objek JSON';
          detailNote = `${itemCount} · Dapat dikonversi ke CSV, HTML, Markdown, TXT, atau PDF secara lokal.`;
        } catch {
          category = 'unsupported';
          detectedTypeLabel = 'JSON Tidak Valid';
          detailNote = 'Struktur sintaks JSON rusak / gagal di-parse.';
        }
      } else if (ext === 'csv') {
        category = 'local';
        sourceExt = 'csv';
        detectedTypeLabel = 'CSV (.csv)';
        detailNote = 'Dapat dikonversi ke JSON, HTML, Markdown, TXT, atau PDF secara lokal.';
      } else if (ext === 'html' || ext === 'htm' || sig.kind === 'html') {
        category = 'local';
        sourceExt = 'html';
        detectedTypeLabel = 'Dokumen HTML (.html)';
        detailNote = 'Dapat dikonversi ke PDF, Markdown, atau Plain Text secara lokal.';
      } else if (ext === 'md' || ext === 'markdown') {
        category = 'local';
        sourceExt = 'md';
        detectedTypeLabel = 'Markdown (.md)';
        detailNote = 'Dapat dikonversi ke PDF, HTML, atau Plain Text secara lokal.';
      } else {
        category = 'local';
        sourceExt = 'txt';
        detectedTypeLabel = 'Plain Text (.txt)';
        detailNote = 'Dapat dikonversi ke PDF, HTML, atau Markdown secara lokal.';
      }
    }
  } else if (sig.kind === 'rtf') {
    category = 'office';
    sourceExt = 'rtf';
    detectedTypeLabel = 'Rich Text Format (.rtf)';
    detailNote = 'Terdeteksi dari isi file sebagai RTF · Dapat dikonversi ke PDF via server.';
    officeFile = new File([bytes], replaceFileExtension(fileName, 'rtf'), { type: 'application/rtf' });
  } else if (sig.kind === 'pdf' || ext === 'pdf') {
    category = 'pdf';
    detectedTypeLabel = 'Dokumen PDF (.pdf)';
    detailNote = 'File sudah berformat PDF.';
  } else if (sig.kind === 'image' || IMAGE_EXTS.has(ext)) {
    category = 'image';
    detectedTypeLabel = sig.kind === 'image' ? sig.label : `Gambar (.${ext.toUpperCase()})`;
    detailNote = 'File gambar — gunakan tab "Gambar" untuk konversi format gambar.';
  } else if (sig.kind === 'audio' || AUDIO_EXTS.has(ext)) {
    category = 'audio';
    detectedTypeLabel = sig.kind === 'audio' ? sig.label : `Audio (.${ext.toUpperCase()})`;
    detailNote = 'File audio — gunakan tab "Audio" untuk konversi format audio.';
  } else if (sig.kind === 'text' && !ext) {
    textContent = new TextDecoder('utf-8', { fatal: false }).decode(bytes);
    category = 'local';
    sourceExt = 'txt';
    detectedTypeLabel = 'Teks Polos (Tanpa Ekstensi)';
    detailNote = 'Terdeteksi sebagai teks UTF-8 · Dapat dikonversi ke PDF, HTML, atau Markdown.';
  } else if (sig.kind === 'text' && ['log', 'ini', 'cfg', 'conf', 'yml', 'yaml', 'xml', 'sql', 'tsv'].includes(ext)) {
    textContent = new TextDecoder('utf-8', { fatal: false }).decode(bytes);
    category = 'local';
    sourceExt = 'txt';
    detectedTypeLabel = `Dokumen Teks (.${ext.toUpperCase()})`;
    detailNote = 'Terdeteksi sebagai teks terstruktur UTF-8 · Dapat dikonversi ke PDF, HTML, atau Markdown.';
  } else {
    category = 'unsupported';
    detectedTypeLabel = ext ? `${sig.label} (.${ext})` : sig.label;
    detailNote = 'Jenis file ini tidak didukung untuk konversi dokumen.';
  }

  return {
    id: `${cleanRel}#${size}#${Math.random().toString(36).slice(2, 7)}`,
    relPath: cleanRel,
    folderPath,
    fileName,
    originalStem: getStemWithoutExt(fileName),
    ext,
    sourceExt,
    size,
    category,
    detectedTypeLabel,
    detailNote,
    textContent,
    officeFile,
  };
}

/**
 * Inspects a ZIP archive and classifies every file entry while preserving folder paths.
 */
export async function inspectZipForDocuments(zipFile) {
  const zip = await JSZip.loadAsync(zipFile);
  const rawEntries = [];
  zip.forEach((relPath, zipObj) => {
    if (zipObj.dir) return;
    const clean = normalizeRelPath(relPath);
    if (!clean) return;
    if (clean.startsWith('__MACOSX/') || clean.split('/').pop() === '.DS_Store') return;
    rawEntries.push({ relPath: clean, zipObj });
  });

  rawEntries.sort((a, b) => a.relPath.localeCompare(b.relPath));

  const inspected = [];
  for (const { relPath, zipObj } of rawEntries) {
    const bytes = await zipObj.async('uint8array');
    inspected.push(classifyBytesEntry(relPath, bytes));
  }

  return {
    sourceName: zipFile.name,
    sourceKind: 'zip',
    totalSize: zipFile.size,
    entries: inspected,
  };
}

/**
 * Inspects loose files or folder selections (File[] with optional relPath / webkitRelativePath).
 * If a single .zip file is passed, automatically inspects the ZIP contents.
 */
export async function inspectFilesOrFoldersForDocuments(fileItems) {
  const list = Array.from(fileItems || []).filter(Boolean);
  if (
    list.length === 1 &&
    (getFileExtension(list[0].name) === 'zip' || String(list[0].type || '').includes('zip'))
  ) {
    return inspectZipForDocuments(list[0]);
  }

  const inspected = [];
  let totalSize = 0;
  let detectedRootFolder = '';

  const normalized = list
    .map((item) => {
      const file = item.file || item;
      const rawRel = item.relPath || file.webkitRelativePath || file.name;
      const relPath = normalizeRelPath(rawRel);
      return { file, relPath };
    })
    .filter(({ relPath }) => {
      if (!relPath) return false;
      const base = relPath.split('/').pop();
      return !relPath.startsWith('__MACOSX/') && base !== '.DS_Store';
    })
    .sort((a, b) => a.relPath.localeCompare(b.relPath));

  for (const { file, relPath } of normalized) {
    // If a .zip file is mixed inside a folder/multi-file selection, unpack & inspect its contents under its folder
    if (getFileExtension(file.name) === 'zip') {
      try {
        const subZip = await inspectZipForDocuments(file);
        const parentDir = getFolderPath(relPath);
        const zipFolderBase = `${parentDir ? `${parentDir}/` : ''}${getStemWithoutExt(file.name)}`;
        subZip.entries.forEach((entry) => {
          const nestedRel = `${zipFolderBase}/${entry.relPath}`;
          inspected.push({
            ...entry,
            relPath: nestedRel,
            folderPath: getFolderPath(nestedRel),
          });
        });
        totalSize += file.size;
        continue;
      } catch {
        // Fall through to inspect as unsupported binary if corrupted ZIP
      }
    }

    const buf = await file.arrayBuffer();
    const bytes = new Uint8Array(buf);
    totalSize += file.size;
    inspected.push(classifyBytesEntry(relPath, bytes));
  }

  const topSegments = new Set(inspected.map((e) => e.folderPath.split('/')[0]).filter(Boolean));
  if (topSegments.size === 1 && inspected.every((e) => e.folderPath !== '')) {
    detectedRootFolder = `Folder: ${Array.from(topSegments)[0]}`;
  }

  return {
    sourceName: detectedRootFolder || `${inspected.length} File Terpilih`,
    sourceKind: 'files',
    totalSize,
    entries: inspected,
  };
}

/**
 * Recursively extracts files (preserving folder structure) from a drag-and-drop DataTransfer.
 */
export async function extractDroppedFilesWithFolders(dataTransfer) {
  const items = Array.from(dataTransfer?.items || []);
  const entries = items
    .map((it) => (typeof it.webkitGetAsEntry === 'function' ? it.webkitGetAsEntry() : null))
    .filter(Boolean);

  if (entries.length === 0) {
    return Array.from(dataTransfer?.files || []).map((file) => ({
      file,
      relPath: file.webkitRelativePath || file.name,
    }));
  }

  const out = [];

  const readAllDirEntries = (dirReader) =>
    new Promise((resolve, reject) => {
      const acc = [];
      const readBatch = () => {
        dirReader.readEntries(
          (batch) => {
            if (!batch || batch.length === 0) {
              resolve(acc);
              return;
            }
            acc.push(...batch);
            readBatch();
          },
          (err) => reject(err)
        );
      };
      readBatch();
    });

  const walkEntry = async (entry, prefix = '') => {
    if (entry.isFile) {
      const file = await new Promise((resolve, reject) => {
        entry.file(resolve, reject);
      });
      const relPath = normalizeRelPath(prefix ? `${prefix}/${entry.name}` : entry.name);
      out.push({ file, relPath });
    } else if (entry.isDirectory) {
      const nextPrefix = normalizeRelPath(prefix ? `${prefix}/${entry.name}` : entry.name);
      const reader = entry.createReader();
      const children = await readAllDirEntries(reader);
      for (const child of children) {
        await walkEntry(child, nextPrefix);
      }
    }
  };

  for (const entry of entries) {
    await walkEntry(entry, '');
  }

  return out;
}

/**
 * Summarizes every folder present in the inspected item list (including parent folders for nested subtrees).
 */
export function extractFoldersSummary(items) {
  const folderSet = new Set();
  let hasRoot = false;

  items.forEach((it) => {
    if (!it.folderPath) {
      hasRoot = true;
      return;
    }
    const parts = it.folderPath.split('/');
    for (let i = 1; i <= parts.length; i++) {
      folderSet.add(parts.slice(0, i).join('/'));
    }
  });

  const folders = Array.from(folderSet).sort((a, b) => a.localeCompare(b));
  if (hasRoot && folders.length > 0) {
    folders.unshift('');
  } else if (hasRoot && folders.length === 0) {
    folders.push('');
  }

  return folders.map((folderPath) => {
    const matching = items.filter((it) => isFolderMatch(it.folderPath, folderPath));
    const convertible = matching.filter((it) => it.category === 'local' || it.category === 'office');
    const selectedConvertible = convertible.filter((it) => it.selected && it.selectedTarget !== 'skip');
    return {
      folderPath,
      label: folderPath === '' ? '(Folder Utama / Root)' : `${folderPath}/`,
      totalCount: matching.length,
      convertibleCount: convertible.length,
      selectedCount: selectedConvertible.length,
      allSelected: convertible.length > 0 && selectedConvertible.length === convertible.length,
    };
  });
}
