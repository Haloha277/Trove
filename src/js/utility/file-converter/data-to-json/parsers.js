import JSZip from 'jszip';
import { load as yamlLoad, loadAll as yamlLoadAll } from 'js-yaml';
import Papa from 'papaparse';
import { XMLParser, XMLValidator } from 'fast-xml-parser';
import { getFileExtension } from '../shared.js';
import {
  countRecordsInData,
  decodeBytesToText,
  inferScalarValue,
} from './type-inference.js';

/* ============================================================================
 * Modular Format Parser Registry
 * ============================================================================ */

function getDomParser() {
  if (typeof DOMParser !== 'undefined') {
    return new DOMParser();
  }
  return null;
}

function stripJsonCommentsAndTrailingCommas(text) {
  // Simple, safe state-machine stripper for JSONC comments & trailing commas
  let out = '';
  let inString = false;
  let escaped = false;
  let inLineComment = false;
  let inBlockComment = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];

    if (inLineComment) {
      if (ch === '\n') {
        inLineComment = false;
        out += ch;
      }
      continue;
    }
    if (inBlockComment) {
      if (ch === '*' && next === '/') {
        inBlockComment = false;
        i++;
      }
      continue;
    }
    if (inString) {
      out += ch;
      if (escaped) {
        escaped = false;
      } else if (ch === '\\') {
        escaped = true;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }

    if (ch === '"') {
      inString = true;
      out += ch;
      continue;
    }
    if (ch === '/' && next === '/') {
      inLineComment = true;
      i++;
      continue;
    }
    if (ch === '/' && next === '*') {
      inBlockComment = true;
      i++;
      continue;
    }
    out += ch;
  }

  return out.replace(/,\s*([}\]])/g, '$1');
}

function parseJsonOrJsonl(text, ext) {
  const trimmed = String(text || '').replace(/^\uFEFF/, '').trim();
  if (!trimmed) {
    throw new Error('File JSON kosong.');
  }
  const warnings = [];

  // 1. Try strict JSON
  try {
    const data = JSON.parse(trimmed);
    return {
      formatId: 'json',
      formatLabel: 'JSON',
      confidence: 1,
      data,
      warnings,
      structureMeta: { syntaxValid: true, isArray: Array.isArray(data) },
    };
  } catch (strictErr) {
    // 2. Try JSONL / NDJSON
    const lines = trimmed
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length > 1 || ext === 'jsonl' || ext === 'ndjson') {
      const records = [];
      const badLines = [];
      lines.forEach((line, idx) => {
        try {
          records.push(JSON.parse(line));
        } catch {
          badLines.push(idx + 1);
        }
      });
      if (records.length > 0 && badLines.length === 0) {
        return {
          formatId: 'jsonl',
          formatLabel: 'JSON Lines (NDJSON)',
          confidence: 0.96,
          data: records,
          warnings: [],
          structureMeta: { lineCount: lines.length },
        };
      }
      if (records.length > 0 && badLines.length < lines.length / 2) {
        warnings.push(`${badLines.length} baris JSONL tidak valid (baris: ${badLines.slice(0, 5).join(', ')}).`);
        return {
          formatId: 'jsonl',
          formatLabel: 'JSON Lines (Parsial)',
          confidence: 0.8,
          data: records,
          warnings,
          structureMeta: { lineCount: lines.length, invalidLines: badLines },
        };
      }
    }

    // 3. Try JSONC / trailing commas
    try {
      const cleaned = stripJsonCommentsAndTrailingCommas(trimmed);
      const data = JSON.parse(cleaned);
      warnings.push('JSON mengandung komentar atau trailing comma dan telah dibersihkan agar valid.');
      return {
        formatId: 'json',
        formatLabel: 'JSONC / JSON Longgar',
        confidence: 0.9,
        data,
        warnings,
        structureMeta: { cleanedCommentsOrTrailingCommas: true },
      };
    } catch {
      const msg = strictErr instanceof Error ? strictErr.message : 'Sintaks JSON tidak valid.';
      throw new Error(`JSON tidak valid: ${msg}`);
    }
  }
}

function detectDelimiterHeuristic(text) {
  const sampleLines = String(text || '')
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .slice(0, 12);

  if (sampleLines.length === 0) return null;

  const candidates = [',', '\t', ';', '|'];
  let bestDelim = null;
  let bestScore = 0;

  for (const delim of candidates) {
    const counts = sampleLines.map((line) => {
      let count = 0;
      let inQuotes = false;
      for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        if (ch === '"') inQuotes = !inQuotes;
        else if (!inQuotes && ch === delim) count++;
      }
      return count;
    });
    const nonZero = counts.filter((c) => c > 0);
    if (nonZero.length < Math.min(2, sampleLines.length)) continue;
    const avg = nonZero.reduce((a, b) => a + b, 0) / nonZero.length;
    const consistent = nonZero.filter((c) => c === counts[0]).length / sampleLines.length;
    const score = avg * (0.5 + consistent);
    if (counts[0] > 0 && score > bestScore) {
      bestScore = score;
      bestDelim = delim;
    }
  }

  return bestDelim;
}

function parseCsvOrTsv(text, ext, options = {}) {
  const input = String(text || '').replace(/^\uFEFF/, '').trim();
  if (!input) throw new Error('File CSV/TSV kosong.');

  const warnings = [];
  const forcedDelim = ext === 'tsv' ? '\t' : undefined;
  const detectedDelim = forcedDelim || detectDelimiterHeuristic(input) || ',';

  const parsed = Papa.parse(input, {
    delimiter: detectedDelim,
    skipEmptyLines: 'greedy',
  });

  if (parsed.errors && parsed.errors.length > 0) {
    const firstErr = parsed.errors[0];
    if (!parsed.data || parsed.data.length === 0) {
      throw new Error(`Gagal mem-parse CSV/TSV: ${firstErr.message}`);
    }
    warnings.push(`Peringatan parsing pada baris ${firstErr.row ?? '?'}: ${firstErr.message}`);
  }

  const rows = (parsed.data || []).filter((r) => Array.isArray(r) && r.some((c) => String(c || '').trim() !== ''));
  if (rows.length === 0) throw new Error('Tidak ada baris data yang ditemukan dalam CSV/TSV.');

  // Header heuristic: row 0 has unique non-numeric/non-empty labels, OR row 1 contains numbers/booleans/dates while row 0 does not
  const row0 = rows[0].map((c) => String(c ?? '').trim());
  const row0LooksLikeValues =
    rows.length > 1 &&
    row0.some((c) => /^-?\d+(?:\.\d+)?$/.test(c) || /^(true|false)$/i.test(c)) &&
    !row0.every((c) => isNaN(Number(c)));
  const hasDuplicatesInRow0 = new Set(row0.filter(Boolean)).size < row0.filter(Boolean).length;
  const hasHeader = rows.length >= 2 && !row0LooksLikeValues && !hasDuplicatesInRow0;

  let headers;
  let dataRows;
  if (hasHeader) {
    const used = new Set();
    headers = row0.map((h, idx) => {
      let base = h || `kolom_${idx + 1}`;
      if (used.has(base)) {
        let n = 2;
        while (used.has(`${base}_${n}`)) n++;
        base = `${base}_${n}`;
      }
      used.add(base);
      return base;
    });
    dataRows = rows.slice(1);
  } else {
    const maxCols = Math.max(...rows.map((r) => r.length));
    headers = Array.from({ length: maxCols }, (_, i) => `kolom_${i + 1}`);
    dataRows = rows;
    if (rows.length > 1) {
      warnings.push('Header tabel tidak terdeteksi secara jelas; menggunakan nama kolom otomatis (kolom_1, kolom_2, ...).');
    }
  }

  let mismatchedRowCount = 0;
  const records = dataRows.map((row) => {
    if (row.length !== headers.length) mismatchedRowCount++;
    const obj = {};
    const limit = Math.max(headers.length, row.length);
    for (let i = 0; i < limit; i++) {
      const key = headers[i] || `extra_${i + 1}`;
      obj[key] = inferScalarValue(row[i] ?? '', {
        emptyAsNull: options.emptyAsNull ?? false,
        inferTypes: options.inferTypes ?? true,
      });
    }
    return obj;
  });

  if (mismatchedRowCount > 0) {
    warnings.push(`${mismatchedRowCount} baris memiliki jumlah kolom berbeda dari header.`);
  }

  const delimLabel =
    detectedDelim === '\t' ? 'TSV (Tab)' : detectedDelim === ';' ? 'CSV (Semicolon)' : detectedDelim === '|' ? 'Pipe-Delimited' : 'CSV (Comma)';

  return {
    formatId: detectedDelim === '\t' ? 'tsv' : 'csv',
    formatLabel: delimLabel,
    confidence: 0.95,
    data: records,
    warnings,
    structureMeta: { delimiter: detectedDelim, headers, rowCount: records.length },
  };
}

function parseXmlText(text) {
  const trimmed = String(text || '').replace(/^\uFEFF/, '').trim();
  if (!trimmed) throw new Error('File XML kosong.');

  const validation = XMLValidator.validate(trimmed, { allowBooleanAttributes: true });
  if (validation !== true) {
    const err = validation.err || {};
    throw new Error(`XML tidak valid pada baris ${err.line ?? '?'}, kolom ${err.col ?? '?'}: ${err.msg || 'Syntax error'}`);
  }

  const parser = new XMLParser({
    ignoreAttributes: false,
    attributeNamePrefix: '@_',
    textNodeName: '#text',
    parseAttributeValue: true,
    parseTagValue: true,
    trimValues: true,
  });

  const data = parser.parse(trimmed);
  if (data && typeof data === 'object' && '?xml' in data) {
    delete data['?xml'];
  }

  return {
    formatId: 'xml',
    formatLabel: 'XML',
    confidence: 0.96,
    data,
    warnings: [],
    structureMeta: { rootKeys: Object.keys(data || {}) },
  };
}

function parseYamlText(text) {
  const trimmed = String(text || '').replace(/^\uFEFF/, '').trim();
  if (!trimmed) throw new Error('File YAML kosong.');

  const docs = [];
  yamlLoadAll(trimmed, (doc) => {
    if (doc !== undefined) docs.push(doc);
  });

  if (docs.length === 0) {
    throw new Error('YAML tidak menghasilkan data (hanya komentar atau kosong).');
  }

  const data = docs.length === 1 ? docs[0] : docs;
  if (typeof data !== 'object' || data === null) {
    throw new Error('Konten YAML bukan struktur key-value atau array yang terstruktur.');
  }

  return {
    formatId: 'yaml',
    formatLabel: docs.length > 1 ? 'YAML (Multi-Document)' : 'YAML',
    confidence: 0.95,
    data,
    warnings: docs.length > 1 ? [`Terdeteksi ${docs.length} dokumen YAML; digabung menjadi array JSON.`] : [],
    structureMeta: { documentCount: docs.length },
  };
}

function parseHtmlText(text, options = {}) {
  const parser = getDomParser();
  if (!parser) {
    throw new Error('DOMParser browser tidak tersedia untuk ekstraksi HTML.');
  }
  const doc = parser.parseFromString(String(text || ''), 'text/html');
  const warnings = [];
  const result = {};

  const title = (doc.querySelector('title')?.textContent || '').trim();
  if (title) result.title = title;

  // 1. JSON-LD embedded structured data
  const jsonLd = [];
  doc.querySelectorAll('script[type="application/ld+json"]').forEach((sc) => {
    try {
      jsonLd.push(JSON.parse(sc.textContent || ''));
    } catch {
      warnings.push('Terdapat blok JSON-LD di HTML yang gagal di-parse.');
    }
  });
  if (jsonLd.length > 0) result.jsonLd = jsonLd;

  // 2. Meta tags
  const metaTags = {};
  doc.querySelectorAll('meta[name], meta[property]').forEach((m) => {
    const key = m.getAttribute('name') || m.getAttribute('property');
    const val = m.getAttribute('content');
    if (key && val !== null) metaTags[key] = val;
  });
  if (Object.keys(metaTags).length > 0) result.meta = metaTags;

  // 3. Netscape Bookmark HTML detection (Chrome/Firefox/Edge exports)
  const bookmarkAnchors = Array.from(doc.querySelectorAll('dl dt a[href]'));
  if (/NETSCAPE-Bookmark-file/i.test(text) || bookmarkAnchors.length >= 3) {
    const bookmarks = bookmarkAnchors.map((a) => ({
      title: (a.textContent || '').trim(),
      url: a.getAttribute('href') || '',
      addDate: a.getAttribute('add_date') ? Number(a.getAttribute('add_date')) : undefined,
    }));
    if (bookmarks.length > 0) {
      return {
        formatId: 'html-bookmarks',
        formatLabel: 'HTML Bookmarks Export',
        confidence: 0.95,
        data: bookmarks,
        warnings,
        structureMeta: { bookmarkCount: bookmarks.length },
      };
    }
  }

  // 4. Tables -> arrays of objects
  const tables = [];
  doc.querySelectorAll('table').forEach((tbl) => {
    const rows = Array.from(tbl.querySelectorAll('tr')).map((tr) =>
      Array.from(tr.querySelectorAll('th, td')).map((cell) => (cell.textContent || '').trim())
    );
    const nonEmpty = rows.filter((r) => r.some(Boolean));
    if (nonEmpty.length === 0) return;

    const firstTrHasTh = tbl.querySelector('thead th, tr:first-child th') !== null;
    if (firstTrHasTh && nonEmpty.length > 1) {
      const headers = nonEmpty[0].map((h, i) => h || `kolom_${i + 1}`);
      const recs = nonEmpty.slice(1).map((r) => {
        const obj = {};
        headers.forEach((h, i) => {
          obj[h] = inferScalarValue(r[i] ?? '', { inferTypes: options.inferTypes ?? true });
        });
        return obj;
      });
      tables.push(recs);
    } else {
      tables.push(nonEmpty);
    }
  });
  if (tables.length === 1 && Array.isArray(tables[0]) && !title && jsonLd.length === 0) {
    return {
      formatId: 'html-table',
      formatLabel: 'HTML Table',
      confidence: 0.92,
      data: tables[0],
      warnings,
      structureMeta: { tableCount: 1 },
    };
  }
  if (tables.length > 0) result.tables = tables;

  // 5. Definition lists (<dl>)
  const definitionLists = [];
  doc.querySelectorAll('dl').forEach((dl) => {
    const obj = {};
    let lastTerm = '';
    Array.from(dl.children).forEach((child) => {
      const tag = child.tagName.toLowerCase();
      if (tag === 'dt') lastTerm = (child.textContent || '').trim();
      else if (tag === 'dd' && lastTerm) {
        obj[lastTerm] = inferScalarValue((child.textContent || '').trim(), { inferTypes: options.inferTypes ?? true });
      }
    });
    if (Object.keys(obj).length > 0) definitionLists.push(obj);
  });
  if (definitionLists.length > 0) result.definitionLists = definitionLists;

  // 6. Lists & sections fallback if no tables/jsonLd
  const lists = [];
  doc.querySelectorAll('ul, ol').forEach((listEl) => {
    if (listEl.closest('nav')) return;
    const items = Array.from(listEl.children)
      .filter((li) => li.tagName.toLowerCase() === 'li')
      .map((li) => (li.textContent || '').trim())
      .filter(Boolean);
    if (items.length > 0) lists.push(items);
  });
  if (lists.length > 0) result.lists = lists;

  if (tables.length === 0 && definitionLists.length === 0 && jsonLd.length === 0) {
    doc.querySelectorAll('script, style, noscript').forEach((el) => el.remove());
    const sections = [];
    let current = { heading: title || 'Konten Utama', level: 1, paragraphs: [] };
    doc.body?.querySelectorAll('h1, h2, h3, h4, p').forEach((el) => {
      const tag = el.tagName.toLowerCase();
      const txt = (el.textContent || '').trim();
      if (!txt) return;
      if (tag.startsWith('h')) {
        if (current.paragraphs.length > 0 || current.heading !== 'Konten Utama') {
          sections.push(current);
        }
        current = { heading: txt, level: Number(tag[1]), paragraphs: [] };
      } else {
        current.paragraphs.push(txt);
      }
    });
    if (current.paragraphs.length > 0) sections.push(current);
    if (sections.length > 0) result.sections = sections;
    if (sections.length === 0 && lists.length === 0) {
      warnings.push('HTML tidak memiliki tabel atau struktur semantik yang jelas.');
    }
  }

  return {
    formatId: 'html',
    formatLabel: 'HTML Terstruktur',
    confidence: 0.88,
    data: result,
    warnings,
    structureMeta: { tableCount: tables.length, listCount: lists.length },
  };
}

function parseMarkdownText(text, options = {}) {
  const input = String(text || '').replace(/\r\n?/g, '\n');
  const warnings = [];
  let body = input;
  let frontmatter = null;

  // Frontmatter YAML
  const fmMatch = /^---\n([\s\S]*?)\n---\n?/.exec(input);
  if (fmMatch) {
    try {
      frontmatter = yamlLoad(fmMatch[1]);
      body = input.slice(fmMatch[0].length);
    } catch {
      warnings.push('Frontmatter Markdown gagal di-parse sebagai YAML.');
    }
  }

  const lines = body.split('\n');
  const sections = [];
  const tables = [];
  const codeBlocks = [];
  let current = { heading: 'Pendahuluan', level: 0, paragraphs: [], listItems: [] };

  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    // Fenced code block
    if (trimmed.startsWith('```')) {
      const lang = trimmed.slice(3).trim() || 'text';
      const codeLines = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i]);
        i++;
      }
      codeBlocks.push({ language: lang, code: codeLines.join('\n') });
      i++;
      continue;
    }

    // Markdown Table detection
    if (
      trimmed.includes('|') &&
      i + 1 < lines.length &&
      /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)+\|?\s*$/.test(lines[i + 1])
    ) {
      const splitPipeRow = (r) =>
        r
          .trim()
          .replace(/^\|/, '')
          .replace(/\|$/, '')
          .split('|')
          .map((c) => c.trim());

      const headers = splitPipeRow(trimmed);
      i += 2; // skip header & separator
      const rows = [];
      while (i < lines.length && lines[i].includes('|') && lines[i].trim() !== '') {
        const cells = splitPipeRow(lines[i]);
        const rec = {};
        headers.forEach((h, idx) => {
          rec[h || `kolom_${idx + 1}`] = inferScalarValue(cells[idx] ?? '', {
            inferTypes: options.inferTypes ?? true,
          });
        });
        rows.push(rec);
        i++;
      }
      if (rows.length > 0) tables.push(rows);
      continue;
    }

    // Heading
    const hMatch = /^(#{1,6})\s+(.+)$/.exec(trimmed);
    if (hMatch) {
      if (current.paragraphs.length > 0 || current.listItems.length > 0 || current.level > 0) {
        sections.push(current);
      }
      current = { heading: hMatch[2].trim(), level: hMatch[1].length, paragraphs: [], listItems: [] };
      i++;
      continue;
    }

    // Task or bullet list
    const taskMatch = /^[-*+]\s+\[([ xX])\]\s+(.+)$/.exec(trimmed);
    if (taskMatch) {
      current.listItems.push({ checked: taskMatch[1].toLowerCase() === 'x', text: taskMatch[2].trim() });
      i++;
      continue;
    }
    const liMatch = /^(?:[-*+]|\d+\.)\s+(.+)$/.exec(trimmed);
    if (liMatch) {
      current.listItems.push(liMatch[1].trim());
      i++;
      continue;
    }

    if (trimmed) {
      current.paragraphs.push(trimmed);
    }
    i++;
  }

  if (current.paragraphs.length > 0 || current.listItems.length > 0 || current.level > 0) {
    sections.push(current);
  }

  // If Markdown is essentially a single table + optional frontmatter, surface clean table
  if (!frontmatter && tables.length === 1 && sections.every((s) => s.paragraphs.length === 0 && s.listItems.length === 0)) {
    return {
      formatId: 'markdown-table',
      formatLabel: 'Markdown Table',
      confidence: 0.94,
      data: tables[0],
      warnings,
      structureMeta: { tableCount: 1 },
    };
  }

  const out = {};
  if (frontmatter) out.frontmatter = frontmatter;
  if (sections.length > 0) out.sections = sections;
  if (tables.length > 0) out.tables = tables;
  if (codeBlocks.length > 0) out.codeBlocks = codeBlocks;

  return {
    formatId: 'markdown',
    formatLabel: 'Markdown',
    confidence: 0.9,
    data: out,
    warnings,
    structureMeta: { sectionCount: sections.length, tableCount: tables.length },
  };
}

const APACHE_LOG_RE =
  /^(\S+)\s+(\S+)\s+(\S+)\s+\[([^\]]+)\]\s+"([A-Z]+)\s+(\S+)(?:\s+([^"]+))?"\s+(\d{3})\s+(\S+)(?:\s+"([^"]*)"\s+"([^"]*)")?/;
const ISO_APP_LOG_RE =
  /^\[?(\d{4}-\d{2}-\d{2}[T\s]\d{2}:\d{2}:\d{2}(?:[.,]\d+)?(?:Z|[+-]\d{2}:?\d{2})?)\]?\s+(?:\[?([A-Z]{3,7})\]?\s+)?(?:\[([^\]]+)\]\s+)?(.+)$/;
const LOGFMT_PAIR_RE = /([A-Za-z_][A-Za-z0-9_.-]*)=("([^"]*)"|[^\s]+)/g;

function extractLogfmtPairs(str, inferTypes) {
  const pairs = {};
  let matchCount = 0;
  let m;
  LOGFMT_PAIR_RE.lastIndex = 0;
  while ((m = LOGFMT_PAIR_RE.exec(str)) !== null) {
    const val = m[3] !== undefined ? m[3] : m[2];
    pairs[m[1]] = inferScalarValue(val, { inferTypes });
    matchCount++;
  }
  return matchCount > 0 ? { pairs, matchCount } : null;
}

function parseLogText(text, options = {}) {
  const lines = String(text || '')
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length === 0) throw new Error('File log kosong.');

  const inferTypes = options.inferTypes ?? true;
  const records = [];
  const unparsedLines = [];

  lines.forEach((line, idx) => {
    // 1. JSON log line
    if (line.startsWith('{') && line.endsWith('}')) {
      try {
        records.push(JSON.parse(line));
        return;
      } catch {
        // continue
      }
    }

    // 2. Apache/Nginx access log
    const ap = APACHE_LOG_RE.exec(line);
    if (ap) {
      records.push({
        ip: ap[1],
        ident: ap[2] === '-' ? null : ap[2],
        user: ap[3] === '-' ? null : ap[3],
        timestamp: ap[4],
        method: ap[5],
        path: ap[6],
        protocol: ap[7] || null,
        status: Number(ap[8]),
        bytes: ap[9] === '-' ? 0 : Number(ap[9]),
        ...(ap[10] !== undefined ? { referer: ap[10] === '-' ? null : ap[10] } : {}),
        ...(ap[11] !== undefined ? { userAgent: ap[11] } : {}),
      });
      return;
    }

    // 3. Timestamped application log
    const iso = ISO_APP_LOG_RE.exec(line);
    if (iso) {
      const msgPart = iso[4].trim();
      const kv = extractLogfmtPairs(msgPart, inferTypes);
      records.push({
        timestamp: iso[1],
        level: iso[2] || 'INFO',
        ...(iso[3] ? { component: iso[3] } : {}),
        message: msgPart,
        ...(kv && kv.matchCount >= 2 ? { fields: kv.pairs } : {}),
      });
      return;
    }

    // 4. Pure key=value logfmt
    const kvOnly = extractLogfmtPairs(line, inferTypes);
    if (kvOnly && kvOnly.matchCount >= 2) {
      records.push(kvOnly.pairs);
      return;
    }

    unparsedLines.push({ lineNumber: idx + 1, raw: line });
  });

  if (records.length === 0) {
    throw new Error('Format log tidak dikenali sebagai log terstruktur (JSON, Apache/Nginx, timestamped, atau key=value).');
  }

  const warnings = [];
  if (unparsedLines.length > 0) {
    warnings.push(
      `${unparsedLines.length} dari ${lines.length} baris log tidak cocok pola standar (contoh baris ${unparsedLines[0].lineNumber}).`
    );
  }

  return {
    formatId: 'log',
    formatLabel: 'Structured Log',
    confidence: unparsedLines.length === 0 ? 0.94 : 0.82,
    data: records,
    warnings,
    structureMeta: { totalLines: lines.length, parsedLines: records.length, unparsedLines: unparsedLines.slice(0, 20) },
  };
}

function parseIniOrEnvConfig(text, ext, options = {}) {
  const lines = String(text || '').replace(/^\uFEFF/, '').split(/\r?\n/);
  const root = {};
  let currentSection = null;
  let parsedPairs = 0;
  const warnings = [];
  const inferTypes = options.inferTypes ?? true;

  for (let i = 0; i < lines.length; i++) {
    const rawLine = lines[i].trim();
    if (!rawLine || rawLine.startsWith('#') || rawLine.startsWith(';')) continue;

    const secMatch = /^\[([^\]]+)\]$/.exec(rawLine);
    if (secMatch) {
      currentSection = secMatch[1].trim();
      if (!root[currentSection]) root[currentSection] = {};
      continue;
    }

    const eqIdx = rawLine.indexOf('=');
    const colonIdx = rawLine.indexOf(':');
    let sepIdx = -1;
    if (eqIdx > 0 && (colonIdx === -1 || eqIdx < colonIdx)) sepIdx = eqIdx;
    else if (colonIdx > 0 && ext !== 'env') sepIdx = colonIdx;

    if (sepIdx > 0) {
      let key = rawLine.slice(0, sepIdx).trim();
      if (ext === 'env' && key.startsWith('export ')) key = key.slice(7).trim();
      let valStr = rawLine.slice(sepIdx + 1).trim();

      // Remove matching outer quotes
      if (
        (valStr.startsWith('"') && valStr.endsWith('"')) ||
        (valStr.startsWith("'") && valStr.endsWith("'"))
      ) {
        valStr = valStr.slice(1, -1);
      }

      let val;
      if (valStr.startsWith('[') && valStr.endsWith(']') && ext !== 'env') {
        try {
          val = JSON.parse(valStr);
        } catch {
          val = valStr
            .slice(1, -1)
            .split(',')
            .map((s) => inferScalarValue(s.trim().replace(/^["']|["']$/g, ''), { inferTypes }));
        }
      } else {
        val = inferScalarValue(valStr, { inferTypes });
      }

      if (currentSection) root[currentSection][key] = val;
      else root[key] = val;
      parsedPairs++;
    } else {
      warnings.push(`Baris ${i + 1} diabaikan karena bukan pasangan key=value.`);
    }
  }

  if (parsedPairs === 0) {
    throw new Error('File konfigurasi tidak memiliki pasangan key=value yang valid.');
  }

  return {
    formatId: ext || 'config',
    formatLabel: ext === 'env' ? 'Environment (.env)' : 'Config (INI/CONF/Properties)',
    confidence: 0.92,
    data: root,
    warnings,
    structureMeta: { keyCount: parsedPairs },
  };
}

const WHATSAPP_LINE_RE =
  /^\[?(\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4}),?\s+(\d{1,2}[:.]\d{2}(?:[:.]\d{2})?(?:\s*[AP]M)?)\]?(?:\s+-\s+|\s+)([^:]+?):\s(.*)$/i;
const WHATSAPP_SYS_RE =
  /^\[?(\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4}),?\s+(\d{1,2}[:.]\d{2}(?:[:.]\d{2})?(?:\s*[AP]M)?)\]?(?:\s+-\s+|\s+)(.+)$/i;

function parseWhatsAppChat(text) {
  const lines = String(text || '').replace(/^\uFEFF/, '').split(/\r?\n/);
  const messages = [];
  let current = null;

  for (const line of lines) {
    const m = WHATSAPP_LINE_RE.exec(line);
    if (m) {
      if (current) messages.push(current);
      current = {
        date: m[1],
        time: m[2].replace(/\./g, ':'),
        sender: m[3].trim(),
        message: m[4],
        isSystem: false,
      };
      continue;
    }
    const sys = WHATSAPP_SYS_RE.exec(line);
    if (sys && messages.length > 0) {
      if (current) messages.push(current);
      current = {
        date: sys[1],
        time: sys[2].replace(/\./g, ':'),
        sender: null,
        message: sys[3],
        isSystem: true,
      };
      continue;
    }
    if (current && line.trim() !== '') {
      current.message += `\n${line}`;
    }
  }
  if (current) messages.push(current);

  if (messages.length < 2) return null;

  return {
    formatId: 'whatsapp-txt',
    formatLabel: 'WhatsApp Chat Export',
    confidence: 0.95,
    data: messages,
    warnings: [],
    structureMeta: { messageCount: messages.length },
  };
}

function parseKeyValueTextBlocks(text, options = {}) {
  const blocks = String(text || '')
    .replace(/^\uFEFF/, '')
    .trim()
    .split(/\r?\n\s*\r?\n+/);
  const inferTypes = options.inferTypes ?? true;

  const records = [];
  let kvLinesTotal = 0;
  let totalNonEmptyLines = 0;

  for (const block of blocks) {
    const lines = block
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length === 0) continue;
    totalNonEmptyLines += lines.length;

    const obj = {};
    let blockKv = 0;
    for (const line of lines) {
      const m = /^([A-Za-z0-9 _./-]{1,48}):\s*(.*)$/.exec(line);
      if (m) {
        const key = m[1].trim();
        const val = inferScalarValue(m[2].trim(), { inferTypes });
        if (key in obj) {
          if (Array.isArray(obj[key])) obj[key].push(val);
          else obj[key] = [obj[key], val];
        } else {
          obj[key] = val;
        }
        blockKv++;
        kvLinesTotal++;
      }
    }
    if (blockKv > 0) {
      records.push(obj);
    }
  }

  if (records.length === 0 || kvLinesTotal < 2 || kvLinesTotal / Math.max(totalNonEmptyLines, 1) < 0.55) {
    return null;
  }

  return {
    formatId: 'kv-blocks',
    formatLabel: 'Structured Key-Value Text',
    confidence: 0.87,
    data: records.length === 1 ? records[0] : records,
    warnings: [],
    structureMeta: { recordCount: records.length },
  };
}

function parsePlainTextSmart(text, ext, options = {}) {
  const trimmed = String(text || '').replace(/^\uFEFF/, '').trim();
  if (!trimmed) throw new Error('File teks kosong.');

  // 1. Sniff JSON / JSONL
  if ((trimmed.startsWith('{') || trimmed.startsWith('[')) && ext !== 'md') {
    try {
      return parseJsonOrJsonl(trimmed, ext);
    } catch {
      // fall through
    }
  }

  // 2. Sniff XML / HTML
  if (trimmed.startsWith('<?xml') || (/^<[a-zA-Z][\w:-]*[\s>]/.test(trimmed) && !/^<!doctype\s+html/i.test(trimmed) && !/^<html/i.test(trimmed))) {
    try {
      return parseXmlText(trimmed);
    } catch {
      // fall through
    }
  }
  if (/^<!doctype\s+html/i.test(trimmed) || /^<html[\s>]/i.test(trimmed)) {
    try {
      return parseHtmlText(trimmed, options);
    } catch {
      // fall through
    }
  }

  // 3. Sniff WhatsApp Chat Export
  const wa = parseWhatsAppChat(trimmed);
  if (wa) return wa;

  // 4. Sniff Delimited Table (CSV/TSV/Pipe)
  const delim = detectDelimiterHeuristic(trimmed);
  if (delim) {
    try {
      const csvRes = parseCsvOrTsv(trimmed, delim === '\t' ? 'tsv' : 'csv', options);
      csvRes.warnings.unshift(`Teks terdeteksi sebagai data tabular berpemisah "${delim === '\t' ? 'TAB' : delim}".`);
      return csvRes;
    } catch {
      // fall through
    }
  }

  // 5. Sniff Key-Value Blocks (common in TikTok/platform TXT exports like "Date: ...\nLink: ...")
  const kvBlocks = parseKeyValueTextBlocks(trimmed, options);
  if (kvBlocks) return kvBlocks;

  // 6. Sniff Structured Log
  try {
    const logRes = parseLogText(trimmed, options);
    if (logRes.data.length >= 2) return logRes;
  } catch {
    // fall through
  }

  // 7. Sniff YAML if consistent key: value structure
  if (/^[A-Za-z0-9_-]+:\s+/m.test(trimmed) && trimmed.split(/\r?\n/).length >= 2) {
    try {
      const yml = parseYamlText(trimmed);
      if (yml && typeof yml.data === 'object') {
        yml.warnings.push('File .txt terdeteksi memiliki struktur YAML.');
        return yml;
      }
    } catch {
      // fall through
    }
  }

  // 7b. Sniff INI / ENV key=value configuration blocks
  const eqLines = trimmed.split(/\r?\n/).filter((l) => /^[A-Za-z_][A-Za-z0-9_.-]*\s*=/.test(l.trim()));
  if (eqLines.length >= 2) {
    try {
      const cfgRes = parseIniOrEnvConfig(trimmed, 'env', options);
      cfgRes.warnings.push('Teks terdeteksi sebagai konfigurasi key=value.');
      return cfgRes;
    } catch {
      // fall through
    }
  }

  // 8. Structured Paragraph / List Fallback (never silently claim tabular if unstructured)
  const lines = trimmed.split(/\r?\n/);
  const nonEmptyLines = lines.map((l) => l.trim()).filter(Boolean);
  const paragraphs = trimmed
    .split(/\r?\n\s*\r?\n+/)
    .map((p) => p.trim())
    .filter(Boolean);

  const listMatches = nonEmptyLines.filter((l) => /^(?:[-*•]|\d+[.)])\s+/.test(l));
  if (listMatches.length >= 2 && listMatches.length >= nonEmptyLines.length * 0.6) {
    const items = nonEmptyLines.map((l, idx) => ({
      index: idx + 1,
      item: inferScalarValue(l.replace(/^(?:[-*•]|\d+[.)])\s+/, '').trim(), {
        inferTypes: options.inferTypes ?? true,
      }),
    }));
    return {
      formatId: 'txt-list',
      formatLabel: 'Plain Text (Daftar Item)',
      confidence: 0.78,
      data: items,
      warnings: ['Teks polos dideteksi sebagai daftar berurutan/bullet dan dikonversi menjadi array item.'],
      structureMeta: { itemCount: items.length },
    };
  }

  const structuredParagraphs = paragraphs.map((p, idx) => ({
    index: idx + 1,
    lines: p.split(/\r?\n/).map((l) => l.trim()).filter(Boolean),
    text: p,
  }));

  return {
    formatId: 'txt-paragraphs',
    formatLabel: 'Plain Text (Paragraf)',
    confidence: 0.65,
    data: {
      detectedStructure: 'unstructured-text',
      lineCount: nonEmptyLines.length,
      paragraphCount: structuredParagraphs.length,
      paragraphs: structuredParagraphs,
    },
    warnings: [
      'Teks polos tidak memiliki delimiter/header/key-value yang jelas; diekstrak menjadi struktur paragraf dan baris.',
    ],
    structureMeta: { paragraphCount: structuredParagraphs.length, lineCount: nonEmptyLines.length },
  };
}

/* ============================================================================
 * Local Office (OOXML / ODF / RTF) & PDF Extractors
 * ============================================================================ */

function colLettersToIndex(letters) {
  let idx = 0;
  for (let i = 0; i < letters.length; i++) {
    idx = idx * 26 + (letters.charCodeAt(i) - 64);
  }
  return idx - 1;
}

async function parseOfficeBytesLocally(bytes, ext, options = {}) {
  if (ext === 'doc' || ext === 'xls' || ext === 'ppt') {
    throw new Error(
      `Format Office biner lawas (.${ext}) tidak didukung untuk ekstraksi lokal di browser. Konversi ke .${ext}x atau gunakan PDF terlebih dahulu.`
    );
  }

  if (ext === 'rtf') {
    const raw = new TextDecoder('utf-8', { fatal: false }).decode(bytes);
    if (!raw.trimStart().startsWith('{\\rtf')) {
      throw new Error('Isi file .rtf tidak valid.');
    }
    const stripped = raw
      .replace(/\\par[d]?/g, '\n')
      .replace(/\\tab/g, '\t')
      .replace(/\\'[0-9a-fA-F]{2}/g, '')
      .replace(/\\[a-zA-Z]+-?\d* ?/g, '')
      .replace(/[{}]/g, '')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
    const res = parsePlainTextSmart(stripped, 'txt', options);
    res.formatId = 'rtf';
    res.formatLabel = 'Rich Text Format (.rtf)';
    res.warnings.unshift('Teks diekstrak dari RTF secara lokal di browser.');
    return res;
  }

  const parser = getDomParser();
  if (!parser) {
    throw new Error('DOMParser browser diperlukan untuk mengekstrak file Office OOXML/ODF.');
  }

  const zip = await JSZip.loadAsync(bytes);

  if (ext === 'docx') {
    const docEntry = zip.file('word/document.xml');
    if (!docEntry) throw new Error('Struktur .docx tidak memiliki word/document.xml.');
    const xmlStr = await docEntry.async('string');
    const xmlDoc = parser.parseFromString(xmlStr, 'application/xml');

    const paragraphs = [];
    xmlDoc.querySelectorAll('p').forEach((p) => {
      // Skip paragraphs nested inside table cells to avoid duplication if extracting tables separately
      if (p.closest('tbl')) return;
      const txt = Array.from(p.querySelectorAll('t'))
        .map((t) => t.textContent || '')
        .join('')
        .trim();
      if (txt) paragraphs.push(txt);
    });

    const tables = [];
    xmlDoc.querySelectorAll('tbl').forEach((tbl) => {
      const rows = Array.from(tbl.querySelectorAll('tr')).map((tr) =>
        Array.from(tr.querySelectorAll('tc')).map((tc) =>
          Array.from(tc.querySelectorAll('t'))
            .map((t) => t.textContent || '')
            .join('')
            .trim()
        )
      );
      if (rows.length > 1) {
        const headers = rows[0].map((h, i) => h || `kolom_${i + 1}`);
        const recs = rows.slice(1).map((r) => {
          const obj = {};
          headers.forEach((h, i) => {
            obj[h] = inferScalarValue(r[i] ?? '', { inferTypes: options.inferTypes ?? true });
          });
          return obj;
        });
        tables.push(recs);
      } else if (rows.length === 1) {
        tables.push(rows);
      }
    });

    const data = tables.length === 1 && paragraphs.length === 0 ? tables[0] : { paragraphs, ...(tables.length > 0 ? { tables } : {}) };
    return {
      formatId: 'docx',
      formatLabel: 'Word Document (.docx)',
      confidence: 0.85,
      data,
      warnings: ['Teks & tabel diekstrak secara lokal dari DOCX (gambar/komentar/formatting visual tidak disertakan).'],
      structureMeta: { paragraphCount: paragraphs.length, tableCount: tables.length },
    };
  }

  if (ext === 'xlsx') {
    const sharedStrings = [];
    const ssEntry = zip.file('xl/sharedStrings.xml');
    if (ssEntry) {
      const ssXml = await ssEntry.async('string');
      const ssDoc = parser.parseFromString(ssXml, 'application/xml');
      ssDoc.querySelectorAll('si').forEach((si) => {
        const txt = Array.from(si.querySelectorAll('t'))
          .map((t) => t.textContent || '')
          .join('');
        sharedStrings.push(txt);
      });
    }

    const sheetNames = [];
    const wbEntry = zip.file('xl/workbook.xml');
    if (wbEntry) {
      const wbXml = await wbEntry.async('string');
      const wbDoc = parser.parseFromString(wbXml, 'application/xml');
      wbDoc.querySelectorAll('sheet').forEach((s) => {
        sheetNames.push(s.getAttribute('name') || `Sheet${sheetNames.length + 1}`);
      });
    }

    const sheetFiles = Object.keys(zip.files)
      .filter((k) => /^xl\/worksheets\/sheet\d+\.xml$/i.test(k))
      .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));

    if (sheetFiles.length === 0) throw new Error('Workbook .xlsx tidak memiliki worksheet.');

    const sheets = {};
    for (let sIdx = 0; sIdx < sheetFiles.length; sIdx++) {
      const sXml = await zip.file(sheetFiles[sIdx]).async('string');
      const sDoc = parser.parseFromString(sXml, 'application/xml');
      const rawRows = [];
      sDoc.querySelectorAll('row').forEach((rowEl) => {
        const rowArr = [];
        rowEl.querySelectorAll('c').forEach((cell) => {
          const ref = cell.getAttribute('r') || '';
          const colMatch = /^([A-Z]+)/.exec(ref);
          const colIdx = colMatch ? colLettersToIndex(colMatch[1]) : rowArr.length;
          const type = cell.getAttribute('t') || '';
          let val = '';
          if (type === 's') {
            const idx = Number(cell.querySelector('v')?.textContent || '0');
            val = sharedStrings[idx] ?? '';
          } else if (type === 'inlineStr') {
            val = Array.from(cell.querySelectorAll('t')).map((t) => t.textContent || '').join('');
          } else if (type === 'b') {
            val = cell.querySelector('v')?.textContent === '1' ? 'true' : 'false';
          } else {
            val = cell.querySelector('v')?.textContent || '';
          }
          rowArr[colIdx] = val;
        });
        if (rowArr.some((v) => v !== undefined && String(v).trim() !== '')) {
          rawRows.push(rowArr);
        }
      });

      const sheetName = sheetNames[sIdx] || `Sheet${sIdx + 1}`;
      if (rawRows.length > 1) {
        const headers = rawRows[0].map((h, idx) => String(h || '').trim() || `kolom_${idx + 1}`);
        sheets[sheetName] = rawRows.slice(1).map((r) => {
          const obj = {};
          headers.forEach((h, idx) => {
            obj[h] = inferScalarValue(r[idx] ?? '', { inferTypes: options.inferTypes ?? true });
          });
          return obj;
        });
      } else {
        sheets[sheetName] = rawRows;
      }
    }

    const keys = Object.keys(sheets);
    const data = keys.length === 1 ? sheets[keys[0]] : sheets;
    return {
      formatId: 'xlsx',
      formatLabel: 'Excel Spreadsheet (.xlsx)',
      confidence: 0.9,
      data,
      warnings: ['Data sel & sheet diekstrak secara lokal dari XLSX (formula hanya mengambil nilai cached jika tersedia).'],
      structureMeta: { sheetCount: keys.length, sheets: keys },
    };
  }

  if (ext === 'pptx') {
    const slideFiles = Object.keys(zip.files)
      .filter((k) => /^ppt\/slides\/slide\d+\.xml$/i.test(k))
      .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
    if (slideFiles.length === 0) throw new Error('File .pptx tidak memiliki slide yang dapat diekstrak.');

    const slides = [];
    for (let i = 0; i < slideFiles.length; i++) {
      const sXml = await zip.file(slideFiles[i]).async('string');
      const sDoc = parser.parseFromString(sXml, 'application/xml');
      const lines = Array.from(sDoc.querySelectorAll('p'))
        .map((p) =>
          Array.from(p.querySelectorAll('t'))
            .map((t) => t.textContent || '')
            .join('')
            .trim()
        )
        .filter(Boolean);
      slides.push({ slide: i + 1, lines });
    }
    return {
      formatId: 'pptx',
      formatLabel: 'PowerPoint (.pptx)',
      confidence: 0.85,
      data: slides,
      warnings: ['Teks per slide diekstrak secara lokal dari PPTX.'],
      structureMeta: { slideCount: slides.length },
    };
  }

  if (ext === 'odt' || ext === 'ods' || ext === 'odp') {
    const contentEntry = zip.file('content.xml');
    if (!contentEntry) throw new Error(`File .${ext} tidak memiliki content.xml.`);
    const xmlStr = await contentEntry.async('string');
    const xmlDoc = parser.parseFromString(xmlStr, 'application/xml');
    const paragraphs = Array.from(xmlDoc.querySelectorAll('p'))
      .map((p) => (p.textContent || '').trim())
      .filter(Boolean);
    return {
      formatId: ext,
      formatLabel: `OpenDocument (.${ext})`,
      confidence: 0.8,
      data: { paragraphs },
      warnings: [`Teks paragraf diekstrak secara lokal dari .${ext}.`],
      structureMeta: { paragraphCount: paragraphs.length },
    };
  }

  throw new Error(`Format Office .${ext} tidak didukung untuk ekstraksi lokal.`);
}

async function parsePdfBytesLocally(bytes) {
  if (typeof window === 'undefined') {
    throw new Error('Ekstraksi teks PDF lokal hanya berjalan di lingkungan browser.');
  }
  const pdfjs = await import('pdfjs-dist');
  const workerMod = await import('pdfjs-dist/build/pdf.worker.min.mjs?url');
  if (pdfjs.GlobalWorkerOptions && workerMod?.default) {
    pdfjs.GlobalWorkerOptions.workerSrc = workerMod.default;
  }

  const loadingTask = pdfjs.getDocument({ data: bytes.slice(0) });
  const pdf = await loadingTask.promise;
  const pages = [];
  let totalChars = 0;

  for (let p = 1; p <= pdf.numPages; p++) {
    const page = await pdf.getPage(p);
    const content = await page.getTextContent();
    const lines = [];
    let currentLine = '';
    let lastY = null;

    for (const item of content.items) {
      if (!('str' in item)) continue;
      const y = Array.isArray(item.transform) ? Math.round(item.transform[5]) : null;
      if (lastY !== null && y !== null && Math.abs(y - lastY) > 4) {
        if (currentLine.trim()) lines.push(currentLine.trim());
        currentLine = item.str;
      } else {
        currentLine += (currentLine && item.str ? ' ' : '') + item.str;
      }
      lastY = y;
    }
    if (currentLine.trim()) lines.push(currentLine.trim());

    const joined = lines.join('\n');
    totalChars += joined.length;
    pages.push({ page: p, lineCount: lines.length, lines, text: joined });
  }

  if (totalChars === 0) {
    throw new Error(
      'PDF tidak memiliki lapisan teks yang dapat diekstrak (kemungkinan PDF berisi gambar hasil scan tanpa OCR).'
    );
  }

  return {
    formatId: 'pdf',
    formatLabel: 'PDF (Ekstraksi Teks Lokal)',
    confidence: 0.82,
    data: { pageCount: pdf.numPages, pages },
    warnings: [
      'Ekstraksi PDF hanya membaca teks per halaman secara lokal; tata letak visual atau tabel kompleks mungkin berubah.',
    ],
    structureMeta: { pageCount: pdf.numPages },
  };
}

/* ============================================================================
 * Main Format Detection & Parsing Dispatcher
 * ============================================================================ */

function startsWithSig(bytes, sig) {
  if (!bytes || bytes.length < sig.length) return false;
  for (let i = 0; i < sig.length; i++) {
    if (bytes[i] !== sig[i]) return false;
  }
  return true;
}

export async function parseBytesToStructuredJson({ fileName, relPath = '', bytes, options = {} }) {
  const ext = getFileExtension(fileName);
  const warnings = [];

  if (!bytes || bytes.byteLength === 0) {
    throw new Error('File kosong (0 byte).');
  }

  // Binary / Signature Checks
  if (startsWithSig(bytes, [0x25, 0x50, 0x44, 0x46, 0x2d]) || ext === 'pdf') {
    const res = await parsePdfBytesLocally(bytes);
    return { ...res, recordCount: countRecordsInData(res.data) };
  }

  if (['docx', 'xlsx', 'pptx', 'odt', 'ods', 'odp', 'rtf', 'doc', 'xls', 'ppt'].includes(ext)) {
    const res = await parseOfficeBytesLocally(bytes, ext, options);
    return { ...res, recordCount: countRecordsInData(res.data) };
  }

  const decoded = decodeBytesToText(bytes);
  if (decoded.isLikelyBinary) {
    throw new Error(
      `File "${fileName}" terdeteksi sebagai data biner bukan teks (ekstensi .${ext || '?'}), tidak dapat diubah ke JSON terstruktur.`
    );
  }

  const text = decoded.text;
  const effectiveExt = /^\.env(\..+)?$/i.test(String(fileName || '').trim()) ? 'env' : ext;
  let result;

  if (effectiveExt === 'json' || effectiveExt === 'jsonl' || effectiveExt === 'ndjson') {
    result = parseJsonOrJsonl(text, effectiveExt);
  } else if (effectiveExt === 'csv' || effectiveExt === 'tsv') {
    result = parseCsvOrTsv(text, effectiveExt, options);
  } else if (effectiveExt === 'xml' || effectiveExt === 'rss' || effectiveExt === 'atom' || effectiveExt === 'svg') {
    result = parseXmlText(text);
  } else if (effectiveExt === 'yaml' || effectiveExt === 'yml') {
    result = parseYamlText(text);
  } else if (effectiveExt === 'html' || effectiveExt === 'htm' || effectiveExt === 'xhtml') {
    result = parseHtmlText(text, options);
  } else if (effectiveExt === 'md' || effectiveExt === 'markdown') {
    result = parseMarkdownText(text, options);
  } else if (effectiveExt === 'log') {
    try {
      result = parseLogText(text, options);
    } catch {
      result = parsePlainTextSmart(text, effectiveExt, options);
      result.warnings.unshift('Baris log tidak mengikuti pola standar; diproses dengan parser teks pintar.');
    }
  } else if (['ini', 'conf', 'cfg', 'env', 'properties', 'toml'].includes(effectiveExt)) {
    result = parseIniOrEnvConfig(text, effectiveExt, options);
  } else {
    result = parsePlainTextSmart(text, effectiveExt, options);
  }

  return {
    ...result,
    encoding: decoded.encoding,
    relPath: relPath || fileName,
    recordCount: countRecordsInData(result.data),
    warnings: [...warnings, ...(result.warnings || [])],
  };
}
