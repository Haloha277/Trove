import JSZip from 'jszip';
import { jsPDF } from 'jspdf';
import { createIcon } from '../../icons.js';
import {
  createAlertBox,
  createDropZone,
  formatBytes,
  getFileExtension,
  replaceFileExtension,
  sanitizeDownloadFilename,
  triggerBlobDownload,
} from './shared.js';
import {
  buildOutputFileName,
  buildOutputZipPath,
  extractDroppedFilesWithFolders,
  extractFoldersSummary,
  getStemWithoutExt,
  inspectFilesOrFoldersForDocuments,
  inspectZipForDocuments,
  isFolderMatch,
} from './zip-doc-inspector.js';

const DIRECT_RAILWAY_BASE = 'https://file-converter-api-production-968b0524.up.railway.app';
const PROXY_BASE = '/api/file-converter';

const OFFICE_EXTS = new Set(['doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx', 'odt', 'ods', 'odp', 'rtf']);
const LOCAL_DOC_EXTS = new Set(['txt', 'md', 'markdown', 'html', 'htm', 'csv', 'json']);

const MAX_OFFICE_BYTES = 25 * 1024 * 1024; // 25 MB
const MAX_LOCAL_DOC_BYTES = 10 * 1024 * 1024; // 10 MB
const MAX_BATCH_BYTES = 120 * 1024 * 1024; // 120 MB

/* ============================================================================
 * Backend Health & Office -> PDF Client (Proxy-first with Direct fallback)
 * ============================================================================ */

async function checkOfficeBackendHealth() {
  const tryEndpoint = async (url) => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 9000);
    try {
      const res = await fetch(url, {
        method: 'GET',
        headers: { Accept: 'application/json' },
        signal: controller.signal,
      });
      const ct = (res.headers.get('content-type') || '').toLowerCase();
      if (!ct.includes('application/json')) return { unreachableProxy: true };
      const data = await res.json().catch(() => null);
      if (res.ok && data?.ok) {
        return {
          ok: true,
          service: data.service || 'file-converter-office-fallback',
          via: url.startsWith('/') ? 'proxy' : 'direct',
        };
      }
      return {
        ok: false,
        error: data?.error || `Server merespons HTTP ${res.status}`,
      };
    } catch (err) {
      return {
        ok: false,
        networkError: true,
        error: err instanceof Error && err.name === 'AbortError' ? 'Timeout memeriksa server.' : 'Tidak dapat terhubung ke server.',
      };
    } finally {
      clearTimeout(timer);
    }
  };

  const proxyResult = await tryEndpoint(`${PROXY_BASE}/health`);
  if (!proxyResult.unreachableProxy) return proxyResult;

  const directResult = await tryEndpoint(`${DIRECT_RAILWAY_BASE}/health`);
  return directResult;
}

function convertOfficeViaXhr(file, { consentApproved, customOutputStem = '', onProgress, registerAbort }) {
  return new Promise((resolve, reject) => {
    if (consentApproved !== true) {
      reject(new Error('Persetujuan upload eksplisit wajib dicentang sebelum mengunggah file.'));
      return;
    }

    const sendToUrl = (targetUrl, allowDirectFallback) => {
      const xhr = new XMLHttpRequest();
      let settled = false;
      registerAbort(() => {
        if (!settled) {
          settled = true;
          xhr.abort();
        }
      });

      xhr.open('POST', targetUrl, true);
      xhr.responseType = 'blob';
      xhr.timeout = 65000;
      xhr.setRequestHeader('X-File-Upload-Consent', 'true');

      xhr.upload.onprogress = (evt) => {
        if (evt.lengthComputable && evt.total > 0) {
          const pct = Math.min(95, Math.round((evt.loaded / evt.total) * 100));
          onProgress({ phase: 'uploading', percent: pct });
        }
      };

      xhr.upload.onload = () => {
        onProgress({ phase: 'converting', percent: 100 });
      };

      xhr.onload = async () => {
        if (settled) return;

        const respBlob = xhr.response instanceof Blob ? xhr.response : new Blob();
        const respCt = (xhr.getResponseHeader('content-type') || respBlob.type || '').toLowerCase();
        if (allowDirectFallback && xhr.status === 404 && !respCt.includes('application/json')) {
          sendToUrl(`${DIRECT_RAILWAY_BASE}/api/convert/office`, false);
          return;
        }

        settled = true;
        if (xhr.status >= 200 && xhr.status < 300) {
          if (respBlob.size === 0 || (!respCt.includes('pdf') && respCt.includes('json'))) {
            reject(new Error('Server tidak mengembalikan file PDF yang valid.'));
            return;
          }
          const pdfBlob =
            respBlob.type === 'application/pdf'
              ? respBlob
              : new Blob([respBlob], { type: 'application/pdf' });
          resolve({
            blob: pdfBlob,
            engine: xhr.getResponseHeader('x-conversion-engine') || 'LibreOffice',
            outputName: buildOutputFileName(customOutputStem, file.name, 'pdf'),
          });
          return;
        }

        let serverMessage = '';
        if (respCt.includes('json') || respCt.includes('text')) {
          try {
            const text = await respBlob.text();
            const parsed = JSON.parse(text);
            if (typeof parsed?.error === 'string' && parsed.error.trim()) {
              serverMessage = parsed.error.trim();
            }
          } catch {
            // ignore
          }
        }

        if (xhr.status === 428) {
          reject(new Error(serverMessage || 'Persetujuan upload eksplisit diperlukan oleh server.'));
        } else if (xhr.status === 429) {
          reject(new Error(serverMessage || 'Batas permintaan server tercapai (rate limit). Tunggu beberapa menit lalu coba lagi.'));
        } else if (xhr.status === 413) {
          reject(new Error(serverMessage || 'Ukuran file melebihi batas maksimal server (25 MB).'));
        } else {
          reject(new Error(serverMessage || `Konversi gagal di server (HTTP ${xhr.status}).`));
        }
      };

      xhr.onerror = () => {
        if (settled) return;
        if (allowDirectFallback) {
          sendToUrl(`${DIRECT_RAILWAY_BASE}/api/convert/office`, false);
          return;
        }
        settled = true;
        reject(new Error('Gagal terhubung ke server konversi. Periksa koneksi internet atau batas CORS browser.'));
      };

      xhr.ontimeout = () => {
        if (settled) return;
        settled = true;
        reject(new Error('Proses konversi Office → PDF melewati batas waktu (65 detik).'));
      };

      xhr.onabort = () => {
        if (settled) return;
        settled = true;
        reject(new Error('Upload dibatalkan oleh pengguna.'));
      };

      const formData = new FormData();
      formData.append('file', file, file.name);
      xhr.send(formData);
    };

    sendToUrl(`${PROXY_BASE}/office`, true);
  });
}

/* ============================================================================
 * Local Browser Document Parsers & Converters (TXT, MD, HTML, CSV, JSON, PDF)
 * ============================================================================ */

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function parseCsvRows(text) {
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;
  const input = String(text || '').replace(/^\uFEFF/, '');

  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    if (inQuotes) {
      if (ch === '"') {
        if (input[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\r') {
      if (input[i + 1] === '\n') i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else if (ch === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((r) => r.some((cell) => cell.trim() !== ''));
}

function csvCellEscape(val) {
  const str = val === null || val === undefined ? '' : typeof val === 'object' ? JSON.stringify(val) : String(val);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function csvRowsToObjects(rows) {
  if (rows.length === 0) return [];
  const headers = rows[0].map((h, idx) => h.trim() || `kolom_${idx + 1}`);
  return rows.slice(1).map((r) => {
    /** @type {Record<string, string>} */
    const obj = {};
    headers.forEach((h, idx) => {
      obj[h] = r[idx] ?? '';
    });
    return obj;
  });
}

function jsonToCsvText(rawText) {
  const parsed = JSON.parse(rawText);
  const arr = Array.isArray(parsed)
    ? parsed
    : parsed && typeof parsed === 'object'
      ? [parsed]
      : null;

  if (!arr || arr.length === 0) {
    throw new Error('JSON harus berupa array objek atau objek tunggal agar dapat dikonversi ke CSV.');
  }

  const keySet = new Set();
  for (const item of arr) {
    if (item && typeof item === 'object' && !Array.isArray(item)) {
      Object.keys(item).forEach((k) => keySet.add(k));
    }
  }

  if (keySet.size === 0) {
    return arr
      .map((item) => (Array.isArray(item) ? item.map(csvCellEscape).join(',') : csvCellEscape(item)))
      .join('\n');
  }

  const headers = Array.from(keySet);
  const lines = [headers.map(csvCellEscape).join(',')];
  for (const item of arr) {
    const row = headers.map((h) => (item && typeof item === 'object' ? csvCellEscape(item[h]) : ''));
    lines.push(row.join(','));
  }
  return lines.join('\n');
}

function inlineMdToHtml(text) {
  let s = escapeHtml(text);
  s = s.replace(/`([^`]+)`/g, '<code>$1</code>');
  s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  s = s.replace(/\*([^*]+)\*/g, '<em>$1</em>');
  s = s.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');
  return s;
}

function markdownToHtmlBody(md) {
  const lines = String(md || '').replace(/\r\n?/g, '\n').split('\n');
  const out = [];
  let inList = false;
  let inCode = false;
  let codeLines = [];

  const closeList = () => {
    if (inList) {
      out.push('</ul>');
      inList = false;
    }
  };

  for (const line of lines) {
    if (line.trim().startsWith('```')) {
      closeList();
      if (!inCode) {
        inCode = true;
        codeLines = [];
      } else {
        out.push(`<pre><code>${escapeHtml(codeLines.join('\n'))}</code></pre>`);
        inCode = false;
      }
      continue;
    }
    if (inCode) {
      codeLines.push(line);
      continue;
    }

    const trimmed = line.trim();
    if (!trimmed) {
      closeList();
      continue;
    }

    const hMatch = /^(#{1,6})\s+(.+)$/.exec(trimmed);
    if (hMatch) {
      closeList();
      const lvl = hMatch[1].length;
      out.push(`<h${lvl}>${inlineMdToHtml(hMatch[2])}</h${lvl}>`);
      continue;
    }

    if (/^[-*_]{3,}$/.test(trimmed)) {
      closeList();
      out.push('<hr />');
      continue;
    }

    if (trimmed.startsWith('> ')) {
      closeList();
      out.push(`<blockquote>${inlineMdToHtml(trimmed.slice(2))}</blockquote>`);
      continue;
    }

    const liMatch = /^[-*+]\s+(.+)$/.exec(trimmed);
    if (liMatch) {
      if (!inList) {
        out.push('<ul>');
        inList = true;
      }
      out.push(`<li>${inlineMdToHtml(liMatch[1])}</li>`);
      continue;
    }

    closeList();
    out.push(`<p>${inlineMdToHtml(trimmed)}</p>`);
  }

  closeList();
  if (inCode) {
    out.push(`<pre><code>${escapeHtml(codeLines.join('\n'))}</code></pre>`);
  }
  return out.join('\n');
}

function wrapStandaloneHtml(title, bodyHtml) {
  return `<!doctype html>
<html lang="id">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>${escapeHtml(title)}</title>
<style>
  body { font-family: system-ui, -apple-system, sans-serif; line-height: 1.65; color: #18181b; max-width: 820px; margin: 2.5rem auto; padding: 0 1.25rem; }
  h1, h2, h3 { line-height: 1.25; margin-top: 1.5rem; }
  pre { background: #f4f4f5; padding: 1rem; border-radius: 8px; overflow-x: auto; }
  code { font-family: ui-monospace, monospace; background: #f4f4f5; padding: 0.12rem 0.35rem; border-radius: 4px; }
  pre code { background: none; padding: 0; }
  blockquote { border-left: 4px solid #d4d4d8; margin: 1rem 0; padding-left: 1rem; color: #52525b; }
  table { width: 100%; border-collapse: collapse; margin: 1rem 0; font-size: 0.9rem; }
  th, td { border: 1px solid #d4d4d8; padding: 0.5rem 0.75rem; text-align: left; }
  th { background: #f4f4f5; font-weight: 700; }
</style>
</head>
<body>
${bodyHtml}
</body>
</html>`;
}

function htmlToPlainText(htmlStr) {
  const parser = new DOMParser();
  const doc = parser.parseFromString(String(htmlStr || ''), 'text/html');
  doc.querySelectorAll('script, style, noscript').forEach((el) => el.remove());
  return (doc.body?.textContent || '').replace(/\n{3,}/g, '\n\n').trim();
}

function htmlToMarkdown(htmlStr) {
  const parser = new DOMParser();
  const doc = parser.parseFromString(String(htmlStr || ''), 'text/html');
  doc.querySelectorAll('script, style, noscript').forEach((el) => el.remove());

  const walk = (node) => {
    if (node.nodeType === Node.TEXT_NODE) {
      return node.textContent || '';
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return '';
    const el = /** @type {HTMLElement} */ (node);
    const tag = el.tagName.toLowerCase();
    const inner = Array.from(el.childNodes).map(walk).join('');

    if (tag === 'h1') return `\n# ${inner.trim()}\n\n`;
    if (tag === 'h2') return `\n## ${inner.trim()}\n\n`;
    if (tag === 'h3') return `\n### ${inner.trim()}\n\n`;
    if (tag === 'h4' || tag === 'h5' || tag === 'h6') return `\n#### ${inner.trim()}\n\n`;
    if (tag === 'p') return `${inner.trim()}\n\n`;
    if (tag === 'br') return '\n';
    if (tag === 'hr') return '\n---\n\n';
    if (tag === 'strong' || tag === 'b') return `**${inner.trim()}**`;
    if (tag === 'em' || tag === 'i') return `*${inner.trim()}*`;
    if (tag === 'code' && el.parentElement?.tagName.toLowerCase() !== 'pre') return `\`${inner}\``;
    if (tag === 'pre') return `\n\`\`\`\n${el.textContent || ''}\n\`\`\`\n\n`;
    if (tag === 'blockquote') return `\n> ${inner.trim().replace(/\n/g, '\n> ')}\n\n`;
    if (tag === 'li') return `- ${inner.trim()}\n`;
    if (tag === 'ul' || tag === 'ol') return `\n${inner}\n`;
    if (tag === 'a') {
      const href = el.getAttribute('href') || '';
      return href ? `[${inner.trim()}](${href})` : inner;
    }
    return inner;
  };

  return walk(doc.body || doc.documentElement)
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function rowsToHtmlTable(rows) {
  if (rows.length === 0) return '<p>Data kosong.</p>';
  const [header, ...body] = rows;
  const ths = header.map((h) => `<th>${escapeHtml(h)}</th>`).join('');
  const trs = body
    .map((r) => `<tr>${header.map((_, idx) => `<td>${escapeHtml(r[idx] ?? '')}</td>`).join('')}</tr>`)
    .join('\n');
  return `<table><thead><tr>${ths}</tr></thead><tbody>\n${trs}\n</tbody></table>`;
}

function rowsToMarkdownTable(rows) {
  if (rows.length === 0) return '';
  const [header, ...body] = rows;
  const esc = (s) => String(s ?? '').replace(/\|/g, '\\|').replace(/\r?\n/g, ' ');
  const hLine = `| ${header.map(esc).join(' | ')} |`;
  const sepLine = `| ${header.map(() => '---').join(' | ')} |`;
  const bLines = body.map((r) => `| ${header.map((_, idx) => esc(r[idx] ?? '')).join(' | ')} |`);
  return [hLine, sepLine, ...bLines].join('\n');
}

function textToPdfBlob(textContent, { title, monospace = false }) {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 44;
  const maxWidth = pageWidth - margin * 2;
  let y = 52;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  const titleLines = doc.splitTextToSize(title || 'Dokumen Trove', maxWidth);
  doc.text(titleLines, margin, y);
  y += titleLines.length * 17 + 8;

  doc.setDrawColor(200);
  doc.line(margin, y, pageWidth - margin, y);
  y += 18;

  doc.setFont(monospace ? 'courier' : 'helvetica', 'normal');
  doc.setFontSize(monospace ? 9.5 : 10.5);
  const lineHeight = monospace ? 13 : 15;

  const paragraphs = String(textContent || '').replace(/\r\n?/g, '\n').split('\n');
  for (const para of paragraphs) {
    const wrapped = para === '' ? [''] : doc.splitTextToSize(para, maxWidth);
    for (const line of wrapped) {
      if (y + lineHeight > pageHeight - margin) {
        doc.addPage();
        y = margin;
      }
      if (line !== '') {
        doc.text(line, margin, y);
      }
      y += lineHeight;
    }
  }

  return doc.output('blob');
}

function getLocalTargetsForExt(ext) {
  if (ext === 'md' || ext === 'markdown') {
    return [
      { value: 'pdf', label: 'PDF (.pdf) — Dokumen Cetak Lokal' },
      { value: 'html', label: 'HTML (.html) — Halaman Web Mandiri' },
      { value: 'txt', label: 'Plain Text (.txt)' },
    ];
  }
  if (ext === 'html' || ext === 'htm') {
    return [
      { value: 'pdf', label: 'PDF (.pdf) — Dokumen Cetak Lokal' },
      { value: 'md', label: 'Markdown (.md)' },
      { value: 'txt', label: 'Plain Text (.txt)' },
    ];
  }
  if (ext === 'csv') {
    return [
      { value: 'json', label: 'JSON (.json) — Array Objek' },
      { value: 'html', label: 'HTML (.html) — Tabel Rapi' },
      { value: 'md', label: 'Markdown (.md) — Tabel Markdown' },
      { value: 'txt', label: 'Plain Text (.txt) — Tabel Teks' },
      { value: 'pdf', label: 'PDF (.pdf) — Dokumen Lokal' },
    ];
  }
  if (ext === 'json') {
    return [
      { value: 'csv', label: 'CSV (.csv) — Untuk Spreadsheet' },
      { value: 'json', label: 'Pretty JSON (.json) — Format Rapi' },
      { value: 'html', label: 'HTML (.html) — Pratinjau Kode' },
      { value: 'md', label: 'Markdown (.md) — Blok Kode JSON' },
      { value: 'txt', label: 'Plain Text (.txt) — Teks JSON' },
      { value: 'pdf', label: 'PDF (.pdf) — Dokumen Lokal' },
    ];
  }
  // txt default
  return [
    { value: 'pdf', label: 'PDF (.pdf) — Dokumen Cetak Lokal' },
    { value: 'html', label: 'HTML (.html) — Halaman Web' },
    { value: 'md', label: 'Markdown (.md)' },
  ];
}

function runLocalDocumentConversion(fileName, sourceExt, rawText, targetExt, customOutputStem = '') {
  const outputName = buildOutputFileName(customOutputStem, fileName, targetExt);
  const title = getStemWithoutExt(outputName);
  let outText = '';
  let outBlob = null;
  let previewText = '';

  if (sourceExt === 'md' || sourceExt === 'markdown') {
    if (targetExt === 'html') {
      outText = wrapStandaloneHtml(title, markdownToHtmlBody(rawText));
      outBlob = new Blob([outText], { type: 'text/html;charset=utf-8' });
      previewText = outText;
    } else if (targetExt === 'txt') {
      outText = htmlToPlainText(markdownToHtmlBody(rawText));
      outBlob = new Blob([outText], { type: 'text/plain;charset=utf-8' });
      previewText = outText;
    } else if (targetExt === 'pdf') {
      const cleanTxt = htmlToPlainText(markdownToHtmlBody(rawText));
      outBlob = textToPdfBlob(cleanTxt, { title, monospace: false });
      previewText = cleanTxt;
    }
  } else if (sourceExt === 'html' || sourceExt === 'htm') {
    if (targetExt === 'txt') {
      outText = htmlToPlainText(rawText);
      outBlob = new Blob([outText], { type: 'text/plain;charset=utf-8' });
      previewText = outText;
    } else if (targetExt === 'md') {
      outText = htmlToMarkdown(rawText);
      outBlob = new Blob([outText], { type: 'text/markdown;charset=utf-8' });
      previewText = outText;
    } else if (targetExt === 'pdf') {
      const cleanTxt = htmlToPlainText(rawText);
      outBlob = textToPdfBlob(cleanTxt, { title, monospace: false });
      previewText = cleanTxt;
    }
  } else if (sourceExt === 'csv') {
    const rows = parseCsvRows(rawText);
    if (rows.length === 0) throw new Error('File CSV kosong atau tidak memiliki baris valid.');
    if (targetExt === 'json') {
      outText = JSON.stringify(csvRowsToObjects(rows), null, 2);
      outBlob = new Blob([outText], { type: 'application/json;charset=utf-8' });
      previewText = outText;
    } else if (targetExt === 'html') {
      outText = wrapStandaloneHtml(title, rowsToHtmlTable(rows));
      outBlob = new Blob([outText], { type: 'text/html;charset=utf-8' });
      previewText = outText;
    } else if (targetExt === 'md') {
      outText = rowsToMarkdownTable(rows);
      outBlob = new Blob([outText], { type: 'text/markdown;charset=utf-8' });
      previewText = outText;
    } else if (targetExt === 'txt') {
      outText = rows.map((r) => r.join('\t')).join('\n');
      outBlob = new Blob([outText], { type: 'text/plain;charset=utf-8' });
      previewText = outText;
    } else if (targetExt === 'pdf') {
      const tableTxt = rowsToMarkdownTable(rows);
      outBlob = textToPdfBlob(tableTxt, { title, monospace: true });
      previewText = tableTxt;
    }
  } else if (sourceExt === 'json') {
    const parsed = JSON.parse(rawText);
    if (targetExt === 'csv') {
      outText = jsonToCsvText(rawText);
      outBlob = new Blob([outText], { type: 'text/csv;charset=utf-8' });
      previewText = outText;
    } else if (targetExt === 'json') {
      outText = JSON.stringify(parsed, null, 2);
      outBlob = new Blob([outText], { type: 'application/json;charset=utf-8' });
      previewText = outText;
    } else if (targetExt === 'html') {
      const pretty = JSON.stringify(parsed, null, 2);
      outText = wrapStandaloneHtml(title, `<h1>${escapeHtml(title)}</h1><pre><code>${escapeHtml(pretty)}</code></pre>`);
      outBlob = new Blob([outText], { type: 'text/html;charset=utf-8' });
      previewText = outText;
    } else if (targetExt === 'md') {
      const pretty = JSON.stringify(parsed, null, 2);
      outText = `# ${title}\n\n\`\`\`json\n${pretty}\n\`\`\``;
      outBlob = new Blob([outText], { type: 'text/markdown;charset=utf-8' });
      previewText = outText;
    } else if (targetExt === 'txt') {
      outText = JSON.stringify(parsed, null, 2);
      outBlob = new Blob([outText], { type: 'text/plain;charset=utf-8' });
      previewText = outText;
    } else if (targetExt === 'pdf') {
      const pretty = JSON.stringify(parsed, null, 2);
      outBlob = textToPdfBlob(pretty, { title, monospace: true });
      previewText = pretty;
    }
  } else {
    if (targetExt === 'html') {
      const paragraphs = String(rawText || '')
        .replace(/\r\n?/g, '\n')
        .split(/\n{2,}/)
        .map((p) => `<p>${escapeHtml(p).replace(/\n/g, '<br />')}</p>`)
        .join('\n');
      outText = wrapStandaloneHtml(title, paragraphs);
      outBlob = new Blob([outText], { type: 'text/html;charset=utf-8' });
      previewText = outText;
    } else if (targetExt === 'md') {
      outText = String(rawText || '').trim();
      outBlob = new Blob([outText], { type: 'text/markdown;charset=utf-8' });
      previewText = outText;
    } else if (targetExt === 'pdf') {
      outBlob = textToPdfBlob(rawText, { title, monospace: false });
      previewText = rawText;
    }
  }

  if (!outBlob) {
    throw new Error(`Konversi dari .${sourceExt} ke .${targetExt} tidak tersedia.`);
  }

  return {
    outputName,
    blob: outBlob,
    previewText,
  };
}

/* ============================================================================
 * Rename All Engine (Custom Name, Placeholders, Prefix, Suffix, Replace)
 * ============================================================================ */

function expandRenamePattern(pattern, item, index, totalCount) {
  const numStr = String(index + 1);
  const padWidth = Math.max(2, String(totalCount).length);
  const padded = numStr.padStart(padWidth, '0');
  const folderLeaf = item.folderPath ? item.folderPath.split('/').pop() : 'root';
  return String(pattern || '')
    .replace(/\{01\}/gi, padded)
    .replace(/\{n2\}/gi, padded)
    .replace(/\{n\}/gi, numStr)
    .replace(/\{name\}/gi, item.originalStem)
    .replace(/\{nama\}/gi, item.originalStem)
    .replace(/\{folder\}/gi, folderLeaf || 'root')
    .replace(/\{ext\}/gi, item.sourceExt || item.ext || '');
}

export function computeRenamedStem(item, index, totalCount, { mode, text, findText = '', replaceText = '' }) {
  const rawInput = String(text || '').trim();
  const currentStem = item.customStem || item.originalStem;

  if (mode === 'numbered') {
    if (!rawInput) return item.originalStem;
    const hasPlaceholder = /\{(01|n2|n|name|nama|folder)\}/i.test(rawInput);
    const base = hasPlaceholder ? expandRenamePattern(rawInput, item, index, totalCount) : rawInput;
    if (hasPlaceholder || totalCount <= 1) {
      return sanitizeDownloadFilename(base, item.originalStem);
    }
    const padWidth = Math.max(2, String(totalCount).length);
    const suffixNum = String(index + 1).padStart(padWidth, '0');
    return sanitizeDownloadFilename(`${base}_${suffixNum}`, item.originalStem);
  }

  if (mode === 'exact') {
    if (!rawInput) return item.originalStem;
    const expanded = expandRenamePattern(rawInput, item, index, totalCount);
    return sanitizeDownloadFilename(expanded, item.originalStem);
  }

  if (mode === 'prefix') {
    if (!rawInput) return currentStem;
    const expanded = expandRenamePattern(rawInput, item, index, totalCount);
    return sanitizeDownloadFilename(`${expanded}${currentStem}`, item.originalStem);
  }

  if (mode === 'suffix') {
    if (!rawInput) return currentStem;
    const expanded = expandRenamePattern(rawInput, item, index, totalCount);
    return sanitizeDownloadFilename(`${currentStem}${expanded}`, item.originalStem);
  }

  if (mode === 'replace') {
    const targetFind = String(findText || '');
    if (!targetFind) return currentStem;
    const replaced = currentStem.split(targetFind).join(String(replaceText || ''));
    return sanitizeDownloadFilename(replaced || item.originalStem, item.originalStem);
  }

  return item.originalStem;
}

/* ============================================================================
 * Main Document Panel Renderer
 * ============================================================================ */

export function renderDocumentConverterPanel({ lifecycle, showToast }) {
  const panel = document.createElement('div');
  panel.className = 'flex flex-col gap-5';

  // Mode Switcher: Office -> PDF | Dokumen Lokal | Upload ZIP / Folder -> Cek, Rename All & Konversi
  let activeLane = 'office'; // 'office' | 'local' | 'zip'

  const laneBar = document.createElement('div');
  laneBar.className = 'grid grid-cols-1 md:grid-cols-3 gap-3';

  const makeLaneBtn = (id, title, sub, iconName) => {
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
    return { btn, ic, id };
  };

  const officeLaneBtn = makeLaneBtn(
    'office',
    'Office → PDF (Server API)',
    'DOC, DOCX, XLS, XLSX, PPT, PPTX, ODT, ODS, ODP, RTF → PDF (dengan persetujuan upload)',
    'server'
  );
  const localLaneBtn = makeLaneBtn(
    'local',
    'Dokumen Teks & Data (Lokal)',
    'TXT, Markdown, HTML, CSV ↔ JSON, serta ekspor ke PDF langsung di browser',
    'fileText'
  );
  const zipLaneBtn = makeLaneBtn(
    'zip',
    'Upload ZIP / Folder → Cek & Konversi',
    'Periksa jenis file dalam ZIP atau folder, pilih per folder, Rename All, lalu konversi massal',
    'fileArchive'
  );

  laneBar.append(officeLaneBtn.btn, localLaneBtn.btn, zipLaneBtn.btn);

  const laneViewport = document.createElement('div');
  laneViewport.className = 'flex flex-col gap-4';

  /* --------------------------------------------------------------------------
     LANE 1: OFFICE -> PDF (RAILWAY API WITH EXPLICIT CONSENT)
     -------------------------------------------------------------------------- */
  const officeWrap = document.createElement('div');
  officeWrap.className = 'flex flex-col gap-4';

  const serverCard = document.createElement('div');
  serverCard.className =
    'trove-surface-sm rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3';

  const serverLeft = document.createElement('div');
  serverLeft.className = 'flex items-center gap-2.5 min-w-0';
  const serverDot = document.createElement('span');
  serverDot.className = 'w-3 h-3 rounded-full border border-[var(--border-ink)] bg-[var(--pop-butter)] shrink-0';
  const serverTxt = document.createElement('p');
  serverTxt.className = 'text-xs sm:text-sm font-bold text-[var(--text-primary)]';
  serverTxt.textContent = 'Memeriksa ketersediaan server Office → PDF...';
  serverLeft.append(serverDot, serverTxt);

  const checkServerBtn = document.createElement('button');
  checkServerBtn.type = 'button';
  checkServerBtn.className = 'trove-btn trove-btn-secondary !min-h-[38px] !px-3.5 text-xs';
  checkServerBtn.appendChild(createIcon('refresh', 14));
  const checkServerTxt = document.createElement('span');
  checkServerTxt.textContent = 'Cek Server';
  checkServerBtn.appendChild(checkServerTxt);

  serverCard.append(serverLeft, checkServerBtn);

  let serverOnline = null;
  const runHealthCheck = async (manual = false) => {
    checkServerBtn.disabled = true;
    serverDot.className = 'w-3 h-3 rounded-full border border-[var(--border-ink)] bg-[var(--pop-butter)] shrink-0';
    serverTxt.textContent = 'Memeriksa server konversi Office (GET /health)...';
    const res = await checkOfficeBackendHealth();
    checkServerBtn.disabled = false;
    if (res.ok) {
      serverOnline = true;
      serverDot.className = 'w-3 h-3 rounded-full border border-[var(--border-ink)] bg-[var(--pop-green)] shrink-0';
      serverTxt.textContent = `Server Office → PDF aktif (${res.service})`;
      if (manual) showToast('Server konversi Office siap digunakan');
    } else {
      serverOnline = false;
      serverDot.className = 'w-3 h-3 rounded-full border border-[var(--border-ink)] bg-[var(--pop-coral)] shrink-0';
      serverTxt.textContent = `Server Office tidak terjangkau: ${res.error || 'Gangguan jaringan'}`;
      if (manual) showToast('Gagal terhubung ke server Office', 'error');
    }
  };

  checkServerBtn.addEventListener('click', () => runHealthCheck(true));

  /** @type {File | null} */
  let officeFile = null;
  let officeCustomStem = '';
  let officeConsent = false;
  let officeUploading = false;
  let abortOfficeUpload = null;
  let officeResult = null;

  lifecycle.onDispose(() => {
    if (typeof abortOfficeUpload === 'function') abortOfficeUpload();
  });

  const officeErrorSlot = document.createElement('div');

  const { element: officeDrop } = createDropZone({
    id: 'fc-office-input',
    accept: '.doc,.docx,.xls,.xlsx,.ppt,.pptx,.odt,.ods,.odp,.rtf',
    multiple: false,
    icon: 'fileText',
    accentClass: 'bg-[var(--pop-blue)] text-white',
    title: 'Pilih file Office untuk dikonversi ke PDF',
    subtitle: 'Mendukung .doc, .docx, .xls, .xlsx, .ppt, .pptx, .odt, .ods, .odp, dan .rtf.',
    hint: `Maksimal ${formatBytes(MAX_OFFICE_BYTES)} · File hanya diunggah setelah Anda menyetujui pengiriman ke server`,
    onFiles: (files) => {
      const picked = files[0];
      if (!picked) return;
      officeErrorSlot.innerHTML = '';
      const ext = getFileExtension(picked.name);
      if (!OFFICE_EXTS.has(ext)) {
        officeErrorSlot.appendChild(
          createAlertBox({
            tone: 'error',
            title: 'Format file tidak didukung untuk Office → PDF',
            message: `Ekstensi ".${ext || '?'}" tidak termasuk format Office yang didukung (.doc, .docx, .xls, .xlsx, .ppt, .pptx, .odt, .ods, .odp, .rtf). Untuk TXT/MD/HTML/CSV/JSON, gunakan mode Dokumen Lokal.`,
          })
        );
        return;
      }
      if (picked.size === 0) {
        officeErrorSlot.appendChild(
          createAlertBox({ tone: 'error', message: 'File yang dipilih kosong (0 byte).' })
        );
        return;
      }
      if (picked.size > MAX_OFFICE_BYTES) {
        officeErrorSlot.appendChild(
          createAlertBox({
            tone: 'error',
            message: `Ukuran file (${formatBytes(picked.size)}) melebihi batas maksimal ${formatBytes(MAX_OFFICE_BYTES)}.`,
          })
        );
        return;
      }

      if (officeResult?.previewUrl) lifecycle.revokeUrl(officeResult.previewUrl);
      officeResult = null;
      officeFile = picked;
      officeCustomStem = getStemWithoutExt(picked.name);
      officeConsent = false;
      renderOfficeState();
    },
  });

  const officeControlCard = document.createElement('div');
  officeControlCard.className = 'trove-surface rounded-2xl p-4 sm:p-5 flex flex-col gap-4 hidden';

  const officeResultSlot = document.createElement('div');

  const renderOfficeState = () => {
    officeControlCard.innerHTML = '';
    officeResultSlot.innerHTML = '';

    if (!officeFile) {
      officeControlCard.classList.add('hidden');
      return;
    }

    officeControlCard.classList.remove('hidden');

    const fileRow = document.createElement('div');
    fileRow.className =
      'flex items-center justify-between gap-3 pb-3 border-b border-[var(--border-ink)]/15';

    const fMeta = document.createElement('div');
    fMeta.className = 'flex items-center gap-3 min-w-0';
    const extTag = document.createElement('span');
    extTag.className =
      'px-2.5 py-1 rounded-lg border-2 border-[var(--border-ink)] bg-[var(--pop-yellow)] text-[#111111] text-xs font-extrabold uppercase shrink-0';
    extTag.textContent = getFileExtension(officeFile.name) || 'DOC';

    const fTexts = document.createElement('div');
    fTexts.className = 'min-w-0';
    const fName = document.createElement('p');
    fName.className = 'text-sm font-extrabold text-[var(--text-primary)] truncate';
    fName.textContent = officeFile.name;
    const fSize = document.createElement('p');
    fSize.className = 'text-xs font-semibold text-[var(--text-secondary)] tabular-nums';
    fSize.textContent = `${formatBytes(officeFile.size)} → Target: PDF (.pdf)`;
    fTexts.append(fName, fSize);
    fMeta.append(extTag, fTexts);

    const clearOfficeBtn = document.createElement('button');
    clearOfficeBtn.type = 'button';
    clearOfficeBtn.className = 'trove-icon-btn !min-w-[40px] !min-h-[40px]';
    clearOfficeBtn.setAttribute('aria-label', 'Hapus file Office');
    clearOfficeBtn.disabled = officeUploading;
    clearOfficeBtn.appendChild(createIcon('x', 16));
    clearOfficeBtn.addEventListener('click', () => {
      if (officeUploading) return;
      if (officeResult?.previewUrl) lifecycle.revokeUrl(officeResult.previewUrl);
      officeResult = null;
      officeFile = null;
      officeCustomStem = '';
      officeConsent = false;
      officeErrorSlot.innerHTML = '';
      renderOfficeState();
    });

    fileRow.append(fMeta, clearOfficeBtn);

    // Custom Rename Field for Office PDF
    const renameRow = document.createElement('div');
    renameRow.className = 'flex flex-col gap-1.5';
    const rnLbl = document.createElement('label');
    rnLbl.htmlFor = 'fc-office-rename';
    rnLbl.className = 'text-xs font-extrabold text-[var(--text-secondary)]';
    rnLbl.textContent = 'Nama File Hasil (Terserah Anda)';
    const rnWrap = document.createElement('div');
    rnWrap.className = 'flex items-center gap-2';
    const rnInput = document.createElement('input');
    rnInput.id = 'fc-office-rename';
    rnInput.type = 'text';
    rnInput.value = officeCustomStem;
    rnInput.disabled = officeUploading;
    rnInput.placeholder = getStemWithoutExt(officeFile.name);
    rnInput.className =
      'flex-1 min-w-0 min-h-[42px] px-3.5 rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-canvas)] text-sm font-bold text-[var(--text-primary)]';
    rnInput.addEventListener('input', () => {
      officeCustomStem = rnInput.value;
      if (officeResult) {
        officeResult.outputName = buildOutputFileName(officeCustomStem, officeFile.name, 'pdf');
      }
    });
    const rnExtBadge = document.createElement('span');
    rnExtBadge.className =
      'min-h-[42px] px-3 rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-surface-muted)] flex items-center text-xs font-extrabold text-[var(--text-secondary)] shrink-0';
    rnExtBadge.textContent = '.pdf';
    rnWrap.append(rnInput, rnExtBadge);
    renameRow.append(rnLbl, rnWrap);

    // Explicit Consent Box
    const consentBox = document.createElement('div');
    consentBox.className =
      'rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-surface-muted)] p-3.5 sm:p-4 flex flex-col gap-2.5';

    const consentHead = document.createElement('div');
    consentHead.className = 'flex items-center gap-2 text-xs sm:text-sm font-extrabold text-[var(--text-primary)]';
    consentHead.appendChild(createIcon('shieldCheck', 17, 'shrink-0'));
    const cHeadTxt = document.createElement('span');
    cHeadTxt.textContent = 'Persetujuan Upload File ke Server Diperlukan';
    consentHead.appendChild(cHeadTxt);

    const consentDesc = document.createElement('p');
    consentDesc.className = 'text-xs text-[var(--text-secondary)] leading-relaxed';
    consentDesc.textContent =
      'Konversi dokumen Office menjadi PDF diproses di server Railway (LibreOffice). File Anda tidak akan dikirim sebelum Anda memberikan persetujuan eksplisit di bawah ini.';

    const consentLabel = document.createElement('label');
    consentLabel.className =
      'flex items-start gap-2.5 cursor-pointer select-none pt-1 text-xs sm:text-sm font-bold text-[var(--text-primary)]';
    const consentCheck = document.createElement('input');
    consentCheck.type = 'checkbox';
    consentCheck.checked = officeConsent;
    consentCheck.disabled = officeUploading;
    consentCheck.className = 'mt-0.5 w-5 h-5 shrink-0 accent-[#111111] dark:accent-[#FFD014] cursor-pointer';
    const consentSpan = document.createElement('span');
    consentSpan.textContent = `Saya menyetujui "${officeFile.name}" diunggah ke File Converter API untuk dikonversi ke PDF.`;
    consentLabel.append(consentCheck, consentSpan);

    consentBox.append(consentHead, consentDesc, consentLabel);

    const progWrap = document.createElement('div');
    progWrap.className = officeUploading ? 'flex flex-col gap-1.5' : 'hidden flex flex-col gap-1.5';
    const progTxt = document.createElement('p');
    progTxt.className = 'text-xs font-bold text-[var(--text-secondary)] tabular-nums';
    progTxt.textContent = 'Menyiapkan unggahan...';
    const progTrack = document.createElement('div');
    progTrack.className =
      'w-full h-3 rounded-full border-2 border-[var(--border-ink)] bg-[var(--bg-canvas)] overflow-hidden';
    const progFill = document.createElement('div');
    progFill.className = 'h-full bg-[var(--pop-yellow)] transition-all duration-150';
    progFill.style.width = '0%';
    progTrack.appendChild(progFill);
    progWrap.append(progTxt, progTrack);

    const actRow = document.createElement('div');
    actRow.className = 'flex flex-wrap items-center justify-end gap-2.5';

    const cancelUploadBtn = document.createElement('button');
    cancelUploadBtn.type = 'button';
    cancelUploadBtn.className = `trove-btn trove-btn-secondary !min-h-[44px] ${officeUploading ? '' : 'hidden'}`;
    cancelUploadBtn.appendChild(createIcon('x', 16));
    const cancelTxt = document.createElement('span');
    cancelTxt.textContent = 'Batalkan';
    cancelUploadBtn.appendChild(cancelTxt);
    cancelUploadBtn.addEventListener('click', () => {
      if (typeof abortOfficeUpload === 'function') abortOfficeUpload();
    });

    const convertOfficeBtn = document.createElement('button');
    convertOfficeBtn.type = 'button';
    convertOfficeBtn.className = 'trove-btn trove-btn-primary !min-h-[44px] w-full sm:w-auto justify-center';
    convertOfficeBtn.disabled = !officeConsent || officeUploading;
    const convIc = document.createElement('span');
    convIc.appendChild(createIcon(officeUploading ? 'loader' : 'upload', 17, officeUploading ? 'trove-spin' : ''));
    const convTxt = document.createElement('span');
    convTxt.textContent = officeUploading ? 'Mengonversi di Server...' : 'Unggah & Konversi ke PDF';
    convertOfficeBtn.append(convIc, convTxt);

    consentCheck.addEventListener('change', () => {
      officeConsent = consentCheck.checked;
      convertOfficeBtn.disabled = !officeConsent || officeUploading;
    });

    convertOfficeBtn.addEventListener('click', async () => {
      if (!officeFile || !officeConsent || officeUploading) return;
      officeErrorSlot.innerHTML = '';
      if (officeResult?.previewUrl) lifecycle.revokeUrl(officeResult.previewUrl);
      officeResult = null;
      officeUploading = true;
      renderOfficeState();

      try {
        const res = await convertOfficeViaXhr(officeFile, {
          consentApproved: officeConsent,
          customOutputStem: officeCustomStem,
          registerAbort: (fn) => {
            abortOfficeUpload = fn;
          },
          onProgress: ({ phase, percent }) => {
            progWrap.classList.remove('hidden');
            if (phase === 'uploading') {
              progTxt.textContent = `Mengunggah file ke server (${percent}%)...`;
              progFill.style.width = `${percent}%`;
            } else {
              progTxt.textContent = 'Mengonversi dokumen Office ke PDF di server (LibreOffice)...';
              progFill.style.width = '100%';
            }
          },
        });
        officeResult = {
          ...res,
          previewUrl: lifecycle.trackUrl(URL.createObjectURL(res.blob)),
        };
        showToast('Dokumen Office berhasil dikonversi ke PDF');
      } catch (err) {
        officeErrorSlot.appendChild(
          createAlertBox({
            tone: 'error',
            title: 'Konversi Office → PDF gagal',
            message: err instanceof Error ? err.message : 'Terjadi kesalahan saat mengonversi file.',
          })
        );
      } finally {
        officeUploading = false;
        abortOfficeUpload = null;
        renderOfficeState();
      }
    });

    actRow.append(cancelUploadBtn, convertOfficeBtn);
    officeControlCard.append(fileRow, renameRow, consentBox, progWrap, actRow);

    if (officeResult) {
      const resCard = document.createElement('div');
      resCard.className = 'trove-surface rounded-2xl p-4 sm:p-5 flex flex-col gap-4 trove-fade-in';

      const resTop = document.createElement('div');
      resTop.className = 'flex flex-col sm:flex-row sm:items-center justify-between gap-3';

      const resMeta = document.createElement('div');
      resMeta.className = 'flex items-center gap-3 min-w-0';
      const okIc = document.createElement('div');
      okIc.className =
        'w-11 h-11 rounded-xl border-2 border-[var(--border-ink)] bg-[var(--pop-green)] text-[#111111] flex items-center justify-center shrink-0';
      okIc.appendChild(createIcon('checkCircle', 20));
      const resTexts = document.createElement('div');
      resTexts.className = 'min-w-0';
      const rName = document.createElement('p');
      rName.className = 'text-sm sm:text-base font-extrabold text-[var(--text-primary)] truncate';
      rName.textContent = buildOutputFileName(officeCustomStem, officeFile.name, 'pdf');
      const rInfo = document.createElement('p');
      rInfo.className = 'text-xs font-semibold text-[var(--text-secondary)] tabular-nums';
      rInfo.textContent = `Ukuran PDF: ${formatBytes(officeResult.blob.size)} · Engine: ${officeResult.engine}`;
      resTexts.append(rName, rInfo);
      resMeta.append(okIc, resTexts);

      const resBtns = document.createElement('div');
      resBtns.className = 'flex flex-wrap items-center gap-2';

      const previewToggleBtn = document.createElement('button');
      previewToggleBtn.type = 'button';
      previewToggleBtn.className = 'trove-btn trove-btn-secondary !min-h-[44px] text-xs sm:text-sm';
      previewToggleBtn.appendChild(createIcon('eye', 16));
      const pTxt = document.createElement('span');
      pTxt.textContent = 'Pratinjau PDF';
      previewToggleBtn.appendChild(pTxt);

      const dlPdfBtn = document.createElement('button');
      dlPdfBtn.type = 'button';
      dlPdfBtn.className = 'trove-btn trove-btn-primary !min-h-[44px] text-xs sm:text-sm';
      dlPdfBtn.appendChild(createIcon('download', 16));
      const dTxt = document.createElement('span');
      dTxt.textContent = 'Unduh PDF';
      dlPdfBtn.appendChild(dTxt);
      dlPdfBtn.addEventListener('click', () => {
        const finalName = buildOutputFileName(officeCustomStem, officeFile.name, 'pdf');
        triggerBlobDownload(officeResult.blob, finalName);
      });

      resBtns.append(previewToggleBtn, dlPdfBtn);
      resTop.append(resMeta, resBtns);

      const pdfFrameWrap = document.createElement('div');
      pdfFrameWrap.className = 'hidden rounded-xl border-2 border-[var(--border-ink)] overflow-hidden bg-white';
      const pdfFrame = document.createElement('iframe');
      pdfFrame.title = officeResult.outputName;
      pdfFrame.className = 'w-full h-[460px] border-0';
      pdfFrameWrap.appendChild(pdfFrame);

      let frameVisible = false;
      previewToggleBtn.addEventListener('click', () => {
        frameVisible = !frameVisible;
        if (frameVisible && !pdfFrame.src) {
          pdfFrame.src = officeResult.previewUrl;
        }
        pdfFrameWrap.classList.toggle('hidden', !frameVisible);
        pTxt.textContent = frameVisible ? 'Tutup Pratinjau' : 'Pratinjau PDF';
      });

      resCard.append(resTop, pdfFrameWrap);
      officeResultSlot.appendChild(resCard);
    }
  };

  officeWrap.append(serverCard, officeDrop, officeErrorSlot, officeControlCard, officeResultSlot);

  /* --------------------------------------------------------------------------
     LANE 2: LOCAL DOCUMENT CONVERTER (TXT, MD, HTML, CSV, JSON -> PDF/ETC)
     -------------------------------------------------------------------------- */
  const localWrap = document.createElement('div');
  localWrap.className = 'flex flex-col gap-4';

  const localErrorSlot = document.createElement('div');
  const localWorkCard = document.createElement('div');
  localWorkCard.className = 'trove-surface rounded-2xl p-4 sm:p-5 flex flex-col gap-4 hidden';
  const localResultSlot = document.createElement('div');

  /** @type {{ name: string, ext: string, size: number, text: string, customStem: string } | null} */
  let localDoc = null;
  let localTargetExt = 'pdf';
  let localResult = null;

  const { element: localDrop } = createDropZone({
    id: 'fc-localdoc-input',
    accept: '.txt,.md,.markdown,.html,.htm,.csv,.json,text/plain,text/markdown,text/html,text/csv,application/json',
    multiple: false,
    icon: 'fileCode',
    accentClass: 'bg-[var(--pop-green)] text-[#111111]',
    title: 'Pilih file teks, Markdown, HTML, CSV, atau JSON',
    subtitle: 'Diproses 100% lokal di browser tanpa mengirim file ke server mana pun.',
    hint: `Maksimal ${formatBytes(MAX_LOCAL_DOC_BYTES)} · Mendukung konversi ke PDF, HTML, Markdown, CSV, JSON, dan TXT`,
    onFiles: async (files) => {
      const picked = files[0];
      if (!picked) return;
      localErrorSlot.innerHTML = '';
      const ext = getFileExtension(picked.name);
      if (!LOCAL_DOC_EXTS.has(ext)) {
        localErrorSlot.appendChild(
          createAlertBox({
            tone: 'error',
            title: 'Format tidak didukung di mode Dokumen Lokal',
            message: OFFICE_EXTS.has(ext)
              ? `File ".${ext}" adalah dokumen Office. Beralihlah ke mode "Office → PDF (Server API)" di atas.`
              : `Format ".${ext || '?'}" tidak didukung. Pilih .txt, .md, .html, .csv, atau .json.`,
          })
        );
        return;
      }
      if (picked.size === 0) {
        localErrorSlot.appendChild(
          createAlertBox({ tone: 'error', message: 'File dokumen kosong (0 byte).' })
        );
        return;
      }
      if (picked.size > MAX_LOCAL_DOC_BYTES) {
        localErrorSlot.appendChild(
          createAlertBox({
            tone: 'error',
            message: `Ukuran dokumen (${formatBytes(picked.size)}) melebihi batas ${formatBytes(MAX_LOCAL_DOC_BYTES)}.`,
          })
        );
        return;
      }

      try {
        const text = await picked.text();
        localDoc = {
          name: picked.name,
          ext,
          size: picked.size,
          text,
          customStem: getStemWithoutExt(picked.name),
        };
        const targets = getLocalTargetsForExt(ext);
        localTargetExt = targets[0].value;
        localResult = null;
        renderLocalDocState();
      } catch {
        localErrorSlot.appendChild(
          createAlertBox({ tone: 'error', message: 'Gagal membaca isi teks dokumen.' })
        );
      }
    },
  });

  const renderLocalDocState = () => {
    localWorkCard.innerHTML = '';
    localResultSlot.innerHTML = '';

    if (!localDoc) {
      localWorkCard.classList.add('hidden');
      return;
    }

    localWorkCard.classList.remove('hidden');
    const targets = getLocalTargetsForExt(localDoc.ext);
    if (!targets.some((t) => t.value === localTargetExt)) {
      localTargetExt = targets[0].value;
    }

    const headRow = document.createElement('div');
    headRow.className = 'flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[var(--border-ink)]/15';

    const meta = document.createElement('div');
    meta.className = 'flex items-center gap-3 min-w-0';
    const badge = document.createElement('span');
    badge.className =
      'px-2.5 py-1 rounded-lg border-2 border-[var(--border-ink)] bg-[var(--pop-green)] text-[#111111] text-xs font-extrabold uppercase shrink-0';
    badge.textContent = localDoc.ext;
    const txts = document.createElement('div');
    txts.className = 'min-w-0';
    const fn = document.createElement('p');
    fn.className = 'text-sm font-extrabold truncate';
    fn.textContent = localDoc.name;
    const fs = document.createElement('p');
    fs.className = 'text-xs font-semibold text-[var(--text-secondary)] tabular-nums';
    fs.textContent = `${formatBytes(localDoc.size)} · ${localDoc.text.length.toLocaleString('id-ID')} karakter`;
    txts.append(fn, fs);
    meta.append(badge, txts);

    const clearBtn = document.createElement('button');
    clearBtn.type = 'button';
    clearBtn.className = 'trove-icon-btn !min-w-[40px] !min-h-[40px]';
    clearBtn.setAttribute('aria-label', 'Hapus dokumen lokal');
    clearBtn.appendChild(createIcon('x', 16));
    clearBtn.addEventListener('click', () => {
      localDoc = null;
      localResult = null;
      localErrorSlot.innerHTML = '';
      renderLocalDocState();
    });
    headRow.append(meta, clearBtn);

    const ctrlRow = document.createElement('div');
    ctrlRow.className = 'grid grid-cols-1 md:grid-cols-2 gap-3';

    const selWrap = document.createElement('div');
    selWrap.className = 'flex flex-col gap-1.5';
    const selLabel = document.createElement('label');
    selLabel.htmlFor = 'fc-localdoc-target';
    selLabel.className = 'text-xs font-extrabold text-[var(--text-secondary)]';
    selLabel.textContent = 'Format Tujuan';
    const sel = document.createElement('select');
    sel.id = 'fc-localdoc-target';
    sel.className =
      'min-h-[44px] px-3 rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-canvas)] text-sm font-bold text-[var(--text-primary)] cursor-pointer';
    targets.forEach((t) => {
      const opt = document.createElement('option');
      opt.value = t.value;
      opt.textContent = t.label;
      if (t.value === localTargetExt) opt.selected = true;
      sel.appendChild(opt);
    });
    sel.addEventListener('change', () => {
      localTargetExt = sel.value;
      localResult = null;
      renderLocalDocState();
    });
    selWrap.append(selLabel, sel);

    const renameWrap = document.createElement('div');
    renameWrap.className = 'flex flex-col gap-1.5';
    const renameLbl = document.createElement('label');
    renameLbl.htmlFor = 'fc-localdoc-rename';
    renameLbl.className = 'text-xs font-extrabold text-[var(--text-secondary)]';
    renameLbl.textContent = 'Nama File Hasil (Terserah Anda)';
    const renameRow = document.createElement('div');
    renameRow.className = 'flex items-center gap-2';
    const renameInput = document.createElement('input');
    renameInput.id = 'fc-localdoc-rename';
    renameInput.type = 'text';
    renameInput.value = localDoc.customStem;
    renameInput.placeholder = getStemWithoutExt(localDoc.name);
    renameInput.className =
      'flex-1 min-w-0 min-h-[44px] px-3.5 rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-canvas)] text-sm font-bold text-[var(--text-primary)]';
    renameInput.addEventListener('input', () => {
      if (localDoc) localDoc.customStem = renameInput.value;
    });
    const extBadge = document.createElement('span');
    extBadge.className =
      'min-h-[44px] px-3 rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-surface-muted)] flex items-center text-xs font-extrabold text-[var(--text-secondary)] shrink-0';
    extBadge.textContent = `.${localTargetExt}`;
    renameRow.append(renameInput, extBadge);
    renameWrap.append(renameLbl, renameRow);

    ctrlRow.append(selWrap, renameWrap);

    const convRow = document.createElement('div');
    convRow.className = 'flex justify-end';
    const convBtn = document.createElement('button');
    convBtn.type = 'button';
    convBtn.className = 'trove-btn trove-btn-primary !min-h-[44px] w-full sm:w-auto justify-center';
    convBtn.appendChild(createIcon('refresh', 17));
    const cTxt = document.createElement('span');
    cTxt.textContent = 'Konversi Dokumen';
    convBtn.appendChild(cTxt);
    convBtn.addEventListener('click', () => {
      if (!localDoc) return;
      localErrorSlot.innerHTML = '';
      try {
        localResult = runLocalDocumentConversion(
          localDoc.name,
          localDoc.ext,
          localDoc.text,
          localTargetExt,
          localDoc.customStem
        );
        showToast(`Berhasil dikonversi ke .${localTargetExt.toUpperCase()}`);
        renderLocalDocState();
      } catch (err) {
        localErrorSlot.appendChild(
          createAlertBox({
            tone: 'error',
            title: 'Konversi dokumen gagal',
            message: err instanceof Error ? err.message : 'Format isi dokumen tidak valid.',
          })
        );
      }
    });
    convRow.appendChild(convBtn);

    localWorkCard.append(headRow, ctrlRow, convRow);

    if (localResult) {
      const resCard = document.createElement('div');
      resCard.className = 'trove-surface rounded-2xl p-4 sm:p-5 flex flex-col gap-3.5 trove-fade-in';

      const resHead = document.createElement('div');
      resHead.className = 'flex flex-wrap items-center justify-between gap-3';

      const rLeft = document.createElement('div');
      rLeft.className = 'min-w-0';
      const rName = document.createElement('p');
      rName.className = 'text-sm sm:text-base font-extrabold truncate';
      rName.textContent = localResult.outputName;
      const rSize = document.createElement('p');
      rSize.className = 'text-xs font-semibold text-[var(--text-secondary)] tabular-nums';
      rSize.textContent = `Ukuran hasil: ${formatBytes(localResult.blob.size)} · Diproses lokal di browser`;
      rLeft.append(rName, rSize);

      const rBtns = document.createElement('div');
      rBtns.className = 'flex flex-wrap items-center gap-2';

      if (localTargetExt !== 'pdf') {
        const copyBtn = document.createElement('button');
        copyBtn.type = 'button';
        copyBtn.className = 'trove-btn trove-btn-secondary !min-h-[42px] text-xs sm:text-sm';
        copyBtn.appendChild(createIcon('copy', 15));
        const cpTxt = document.createElement('span');
        cpTxt.textContent = 'Salin Teks';
        copyBtn.appendChild(cpTxt);
        copyBtn.addEventListener('click', async () => {
          try {
            await navigator.clipboard.writeText(localResult.previewText);
            showToast('Hasil teks disalin ke clipboard');
          } catch {
            showToast('Gagal menyalin ke clipboard', 'error');
          }
        });
        rBtns.appendChild(copyBtn);
      }

      const dlBtn = document.createElement('button');
      dlBtn.type = 'button';
      dlBtn.className = 'trove-btn trove-btn-primary !min-h-[42px] text-xs sm:text-sm';
      dlBtn.appendChild(createIcon('download', 16));
      const dlTxt = document.createElement('span');
      dlTxt.textContent = `Unduh .${localTargetExt.toUpperCase()}`;
      dlBtn.appendChild(dlTxt);
      dlBtn.addEventListener('click', () => {
        triggerBlobDownload(localResult.blob, localResult.outputName);
      });
      rBtns.appendChild(dlBtn);

      resHead.append(rLeft, rBtns);

      const previewPre = document.createElement('pre');
      previewPre.className =
        'max-h-[280px] overflow-auto rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-canvas)] p-3.5 text-xs font-mono text-[var(--text-primary)] whitespace-pre-wrap break-words';
      previewPre.textContent =
        localResult.previewText.length > 12000
          ? `${localResult.previewText.slice(0, 12000)}\n\n... (pratinjau dipotong, unduh file untuk hasil lengkap)`
          : localResult.previewText;

      resCard.append(resHead, previewPre);
      localResultSlot.appendChild(resCard);
    }
  };

  localWrap.append(localDrop, localErrorSlot, localWorkCard, localResultSlot);

  /* --------------------------------------------------------------------------
     LANE 3: UPLOAD ZIP / FOLDER -> INSPECT TYPES, SELECT BY FOLDER, RENAME ALL & CONVERT
     -------------------------------------------------------------------------- */
  const zipWrap = document.createElement('div');
  zipWrap.className = 'flex flex-col gap-4';

  const zipErrorSlot = document.createElement('div');
  const zipInspectCard = document.createElement('div');
  zipInspectCard.className = 'trove-surface rounded-2xl p-4 sm:p-5 flex flex-col gap-4 hidden';
  const zipResultSlot = document.createElement('div');

  /** @type {{ sourceName: string, sourceKind: string, totalSize: number, items: Array<any> } | null} */
  let zipReport = null;
  let zipFilter = 'all'; // 'all' | 'selected' | 'convertible' | 'local' | 'office' | 'other'
  let zipFolderFilter = null; // null | string ('' for root, or 'Folder/Sub')
  let zipKeepFolderStructure = true;
  let zipOfficeConsent = false;
  let zipConverting = false;
  let zipCancelRequested = false;
  let zipBatchProgress = null; // { current, total, percent, label }
  let zipListScrollTop = 0;
  let abortActiveZipOfficeXhr = null;

  // Rename All UI state
  let renameMode = 'numbered'; // 'numbered' | 'exact' | 'prefix' | 'suffix' | 'replace'
  let renameText = '';
  let renameFindText = '';
  let renameReplaceText = '';

  lifecycle.onDispose(() => {
    if (typeof abortActiveZipOfficeXhr === 'function') abortActiveZipOfficeXhr();
  });

  const ingestBatchSelection = async (inputItems, sourceLabel = '') => {
    zipErrorSlot.innerHTML = '';
    zipResultSlot.innerHTML = '';

    const items = Array.from(inputItems || []).filter(Boolean);
    if (items.length === 0) return;

    const totalBytes = items.reduce((sum, it) => sum + ((it.file || it).size || 0), 0);
    if (totalBytes === 0) {
      zipErrorSlot.appendChild(createAlertBox({ tone: 'error', message: 'File atau folder yang dipilih kosong (0 byte).' }));
      return;
    }
    if (totalBytes > MAX_BATCH_BYTES) {
      zipErrorSlot.appendChild(
        createAlertBox({
          tone: 'error',
          message: `Total ukuran (${formatBytes(totalBytes)}) melebihi batas maksimal ${formatBytes(MAX_BATCH_BYTES)}.`,
        })
      );
      return;
    }

    zipInspectCard.classList.remove('hidden');
    zipInspectCard.innerHTML = '';
    const loadRow = document.createElement('div');
    loadRow.className = 'flex items-center gap-3 py-4 text-sm font-bold text-[var(--text-secondary)]';
    loadRow.appendChild(createIcon('loader', 18, 'trove-spin'));
    const loadTxt = document.createElement('span');
    loadTxt.textContent = `Memeriksa jenis & struktur folder dari ${sourceLabel || `${items.length} item`}...`;
    loadRow.appendChild(loadTxt);
    zipInspectCard.appendChild(loadRow);

    try {
      const inspected =
        items.length === 1 &&
        !items[0].relPath &&
        (getFileExtension(items[0].name) === 'zip' || String(items[0].type || '').includes('zip'))
          ? await inspectZipForDocuments(items[0])
          : await inspectFilesOrFoldersForDocuments(items);

      zipOfficeConsent = false;
      zipFilter = 'all';
      zipFolderFilter = null;
      zipListScrollTop = 0;

      const enriched = inspected.entries.map((entry) => {
        let availableTargets = [];
        let selectedTarget = 'skip';
        const isConvertible = entry.category === 'local' || entry.category === 'office';
        if (entry.category === 'local') {
          availableTargets = getLocalTargetsForExt(entry.sourceExt);
          selectedTarget = availableTargets[0]?.value || 'pdf';
        } else if (entry.category === 'office') {
          availableTargets = [{ value: 'pdf', label: 'PDF (.pdf) — via Server Office API' }];
          selectedTarget = 'pdf';
        }
        return {
          ...entry,
          customStem: entry.originalStem,
          selected: isConvertible,
          availableTargets,
          defaultTarget: selectedTarget,
          selectedTarget,
          status: isConvertible ? 'ready' : 'unsupported',
          error: '',
          result: null,
        };
      });

      zipReport = {
        sourceName: inspected.sourceName,
        sourceKind: inspected.sourceKind,
        totalSize: inspected.totalSize,
        items: enriched,
      };
      renderZipDocState();
    } catch {
      zipReport = null;
      zipInspectCard.classList.add('hidden');
      zipErrorSlot.appendChild(
        createAlertBox({
          tone: 'error',
          title: 'Gagal memeriksa berkas atau arsip ZIP',
          message: 'Arsip ZIP mungkin rusak, terenkripsi password, atau file tidak dapat dibaca oleh browser.',
        })
      );
    }
  };

  // Custom Dropzone supporting BOTH .zip, folders (drag & drop / webkitdirectory), and multiple files
  const zipDropWrap = document.createElement('div');
  zipDropWrap.className =
    'rounded-2xl border-2 border-dashed border-[var(--border-ink)] bg-[var(--bg-surface-muted)]/60 hover:bg-[var(--bg-surface-muted)] p-5 sm:p-7 text-center transition-colors flex flex-col items-center justify-center gap-3 focus-within:ring-2 focus-within:ring-[var(--pop-yellow)]';

  const zipInput = document.createElement('input');
  zipInput.id = 'fc-zipdoc-input';
  zipInput.type = 'file';
  zipInput.accept =
    '.zip,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.odt,.ods,.odp,.rtf,.txt,.md,.markdown,.html,.htm,.csv,.json,application/zip,application/x-zip-compressed';
  zipInput.multiple = true;
  zipInput.className = 'sr-only';

  const folderInput = document.createElement('input');
  folderInput.id = 'fc-folderdoc-input';
  folderInput.type = 'file';
  folderInput.multiple = true;
  folderInput.setAttribute('webkitdirectory', '');
  folderInput.setAttribute('directory', '');
  folderInput.className = 'sr-only';

  const zipIconBox = document.createElement('div');
  zipIconBox.className =
    'w-12 h-12 rounded-2xl border-2 border-[var(--border-ink)] bg-[var(--pop-violet)] text-[#111111] flex items-center justify-center shadow-[3px_3px_0_0_var(--shadow-ink)]';
  zipIconBox.appendChild(createIcon('fileArchive', 22));

  const zipDropTitle = document.createElement('p');
  zipDropTitle.className = 'text-sm sm:text-base font-extrabold text-[var(--text-primary)]';
  zipDropTitle.textContent = 'Unggah ZIP, pilih Folder, atau seret beberapa file dokumen';

  const zipDropSub = document.createElement('p');
  zipDropSub.className = 'text-xs sm:text-sm text-[var(--text-secondary)] max-w-2xl';
  zipDropSub.textContent =
    'Setiap file diperiksa jenis aslinya secara otomatis. Jika berisi folder, Anda dapat memilih semua file per folder, me-rename semua file sesuka hati, lalu mengonversinya.';

  const zipPickerBtns = document.createElement('div');
  zipPickerBtns.className = 'flex flex-wrap items-center justify-center gap-2.5 mt-1';

  const pickZipFilesBtn = document.createElement('button');
  pickZipFilesBtn.type = 'button';
  pickZipFilesBtn.className = 'trove-btn trove-btn-secondary !min-h-[44px] !px-4 text-xs sm:text-sm';
  pickZipFilesBtn.appendChild(createIcon('fileArchive', 16));
  const pzfTxt = document.createElement('span');
  pzfTxt.textContent = 'Pilih ZIP / File';
  pickZipFilesBtn.appendChild(pzfTxt);
  pickZipFilesBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    zipInput.click();
  });

  const pickFolderBtn = document.createElement('button');
  pickFolderBtn.type = 'button';
  pickFolderBtn.className = 'trove-btn trove-btn-primary !min-h-[44px] !px-4 text-xs sm:text-sm';
  pickFolderBtn.appendChild(createIcon('folderOpen', 16));
  const pfTxt = document.createElement('span');
  pfTxt.textContent = 'Pilih Folder';
  pickFolderBtn.appendChild(pfTxt);
  pickFolderBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    folderInput.click();
  });

  zipPickerBtns.append(pickZipFilesBtn, pickFolderBtn);

  const zipDropHint = document.createElement('p');
  zipDropHint.className = 'text-[11px] font-semibold text-[var(--text-muted)]';
  zipDropHint.textContent = `Maksimal ${formatBytes(MAX_BATCH_BYTES)} · Seret folder atau .zip ke kotak ini · Teks/data lokal, Office → PDF butuh persetujuan upload`;

  zipDropWrap.append(zipInput, folderInput, zipIconBox, zipDropTitle, zipDropSub, zipPickerBtns, zipDropHint);

  zipInput.addEventListener('change', () => {
    const picked = Array.from(zipInput.files || []).filter(Boolean);
    zipInput.value = '';
    if (picked.length > 0) {
      ingestBatchSelection(picked, picked.length === 1 ? picked[0].name : `${picked.length} file`);
    }
  });

  folderInput.addEventListener('change', () => {
    const picked = Array.from(folderInput.files || []).filter(Boolean);
    folderInput.value = '';
    if (picked.length > 0) {
      const rootFolder = picked[0]?.webkitRelativePath?.split('/')[0] || 'Folder';
      ingestBatchSelection(picked, `Folder "${rootFolder}"`);
    }
  });

  zipDropWrap.addEventListener('dragover', (e) => {
    e.preventDefault();
    zipDropWrap.classList.add('ring-2', 'ring-[var(--pop-yellow)]', 'bg-[var(--bg-surface)]');
  });

  zipDropWrap.addEventListener('dragleave', () => {
    zipDropWrap.classList.remove('ring-2', 'ring-[var(--pop-yellow)]', 'bg-[var(--bg-surface)]');
  });

  zipDropWrap.addEventListener('drop', async (e) => {
    e.preventDefault();
    zipDropWrap.classList.remove('ring-2', 'ring-[var(--pop-yellow)]', 'bg-[var(--bg-surface)]');
    const extracted = await extractDroppedFilesWithFolders(e.dataTransfer);
    if (extracted.length === 1 && getFileExtension(extracted[0].file.name) === 'zip') {
      ingestBatchSelection([extracted[0].file], extracted[0].file.name);
    } else if (extracted.length > 0) {
      ingestBatchSelection(extracted, `${extracted.length} berkas`);
    }
  });

  const getCategoryBadgeStyle = (category) => {
    if (category === 'local') return 'bg-[var(--pop-green)] text-[#111111]';
    if (category === 'office') return 'bg-[var(--pop-blue)] text-white';
    if (category === 'image') return 'bg-[var(--pop-violet)] text-[#111111]';
    if (category === 'audio') return 'bg-[var(--pop-coral)] text-[#111111]';
    if (category === 'pdf') return 'bg-[var(--pop-butter)] text-[#111111]';
    return 'bg-[var(--bg-surface-muted)] text-[var(--text-secondary)]';
  };

  const renderZipDocState = () => {
    const prevListEl = zipInspectCard.querySelector('[data-zip-list="1"]');
    if (prevListEl) zipListScrollTop = prevListEl.scrollTop;
    zipInspectCard.innerHTML = '';
    zipResultSlot.innerHTML = '';

    if (!zipReport) {
      zipInspectCard.classList.add('hidden');
      return;
    }

    zipInspectCard.classList.remove('hidden');
    const items = zipReport.items;
    const convertibleItems = items.filter((i) => i.category === 'local' || i.category === 'office');
    const selectedItems = convertibleItems.filter((i) => i.selected);
    const localCount = items.filter((i) => i.category === 'local').length;
    const officeCount = items.filter((i) => i.category === 'office').length;
    const otherCount = items.length - localCount - officeCount;
    const queuedItems = convertibleItems.filter((i) => i.selected && i.selectedTarget !== 'skip');
    const queuedOfficeItems = queuedItems.filter((i) => i.category === 'office' && i.selectedTarget === 'pdf');
    const doneItems = items.filter((i) => i.status === 'done' && i.result);
    const folders = extractFoldersSummary(items);

    // 1. Header & Close
    const headRow = document.createElement('div');
    headRow.className = 'flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[var(--border-ink)]/15';

    const meta = document.createElement('div');
    meta.className = 'min-w-0';
    const titleEl = document.createElement('p');
    titleEl.className = 'text-sm sm:text-base font-extrabold text-[var(--text-primary)] truncate';
    titleEl.textContent = zipReport.sourceName;
    const subEl = document.createElement('p');
    subEl.className = 'text-xs font-semibold text-[var(--text-secondary)] tabular-nums';
    subEl.textContent = `${items.length} file ditemukan (${formatBytes(zipReport.totalSize)}) · ${localCount} Dokumen Lokal · ${officeCount} Office · ${otherCount} Lainnya`;
    meta.append(titleEl, subEl);

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'trove-icon-btn !min-w-[40px] !min-h-[40px]';
    closeBtn.setAttribute('aria-label', 'Tutup daftar berkas');
    closeBtn.disabled = zipConverting;
    closeBtn.appendChild(createIcon('x', 16));
    closeBtn.addEventListener('click', () => {
      if (zipConverting) return;
      zipReport = null;
      zipOfficeConsent = false;
      zipFolderFilter = null;
      zipErrorSlot.innerHTML = '';
      renderZipDocState();
    });
    headRow.append(meta, closeBtn);

    if (items.length === 0) {
      const emptyBox = createAlertBox({
        tone: 'warning',
        title: 'Tidak ada file ditemukan',
        message: 'Arsip ZIP atau folder yang diunggah tidak memiliki file dokumen.',
      });
      zipInspectCard.append(headRow, emptyBox);
      return;
    }

    // 2. Folder Selection Panel (shown whenever folders exist)
    const hasFolders = folders.some((f) => f.folderPath !== '');
    const folderSection = document.createElement('div');
    if (hasFolders) {
      folderSection.className =
        'rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-surface-muted)]/60 p-3.5 flex flex-col gap-2.5';

      const fHead = document.createElement('div');
      fHead.className = 'flex flex-wrap items-center justify-between gap-2';

      const fTitle = document.createElement('div');
      fTitle.className = 'flex items-center gap-2 text-xs sm:text-sm font-extrabold text-[var(--text-primary)]';
      fTitle.appendChild(createIcon('folderOpen', 16, 'shrink-0'));
      const ftSpan = document.createElement('span');
      ftSpan.textContent = `Folder Terdeteksi (${folders.length})`;
      fTitle.appendChild(ftSpan);

      const fRightHint = document.createElement('div');
      fRightHint.className = 'flex flex-wrap items-center gap-1.5';
      if (zipFolderFilter !== null) {
        const resetFilterBtn = document.createElement('button');
        resetFilterBtn.type = 'button';
        resetFilterBtn.className = 'px-2.5 min-h-[30px] rounded-lg border-2 border-[var(--border-ink)] bg-[var(--pop-yellow)] text-[#111111] text-[11px] font-extrabold cursor-pointer';
        resetFilterBtn.textContent = 'Tampilkan Semua Folder';
        resetFilterBtn.addEventListener('click', () => {
          zipFolderFilter = null;
          renderZipDocState();
        });
        fRightHint.appendChild(resetFilterBtn);
      }

      fHead.append(fTitle, fRightHint);

      const folderGrid = document.createElement('div');
      folderGrid.className = 'max-h-[190px] overflow-y-auto grid grid-cols-1 lg:grid-cols-2 gap-2';

      folders.forEach((f) => {
        const card = document.createElement('div');
        const isViewing = zipFolderFilter === f.folderPath;
        card.className = `rounded-xl border-2 border-[var(--border-ink)] px-3 py-2 flex flex-wrap items-center justify-between gap-2 ${
          isViewing ? 'bg-[var(--pop-yellow)]/30' : 'bg-[var(--bg-surface)]'
        }`;

        const leftInfo = document.createElement('div');
        leftInfo.className = 'min-w-0 flex items-center gap-2 flex-1';
        leftInfo.appendChild(createIcon('folder', 15, 'shrink-0'));
        const txtDiv = document.createElement('div');
        txtDiv.className = 'min-w-0';
        const fName = document.createElement('p');
        fName.className = 'text-xs font-extrabold text-[var(--text-primary)] truncate';
        fName.textContent = f.label;
        const fMeta = document.createElement('p');
        fMeta.className = 'text-[11px] font-semibold text-[var(--text-secondary)] tabular-nums';
        fMeta.textContent =
          f.convertibleCount > 0
            ? `${f.selectedCount}/${f.convertibleCount} siap konversi (${f.totalCount} total)`
            : `${f.totalCount} file (non-dokumen)`;
        txtDiv.append(fName, fMeta);
        leftInfo.appendChild(txtDiv);

        const acts = document.createElement('div');
        acts.className = 'flex items-center gap-1.5 shrink-0';

        if (f.convertibleCount > 0) {
          const selectFolderBtn = document.createElement('button');
          selectFolderBtn.type = 'button';
          selectFolderBtn.disabled = zipConverting;
          selectFolderBtn.className = `px-2.5 min-h-[32px] rounded-lg border-2 border-[var(--border-ink)] text-[11px] font-extrabold cursor-pointer whitespace-nowrap ${
            f.allSelected
              ? 'bg-[var(--pop-green)] text-[#111111]'
              : 'bg-[var(--bg-canvas)] text-[var(--text-primary)] hover:bg-[var(--pop-yellow)] hover:text-[#111111]'
          }`;
          selectFolderBtn.textContent = f.allSelected ? 'Terpilih Semua ✓' : 'Select All Folder';
          selectFolderBtn.addEventListener('click', () => {
            const targetState = !f.allSelected;
            let count = 0;
            zipReport.items.forEach((it) => {
              if ((it.category === 'local' || it.category === 'office') && isFolderMatch(it.folderPath, f.folderPath)) {
                it.selected = targetState;
                if (targetState && it.selectedTarget === 'skip') {
                  it.selectedTarget = it.defaultTarget;
                }
                count += 1;
              }
            });
            renderZipDocState();
            showToast(
              targetState
                ? `Semua file (${count}) di "${f.label}" dipilih`
                : `Pilihan file di "${f.label}" dibatalkan`
            );
          });

          const onlyFolderBtn = document.createElement('button');
          onlyFolderBtn.type = 'button';
          onlyFolderBtn.disabled = zipConverting;
          onlyFolderBtn.className =
            'px-2.5 min-h-[32px] rounded-lg border-2 border-[var(--border-ink)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-surface-muted)] text-[11px] font-bold text-[var(--text-primary)] cursor-pointer whitespace-nowrap';
          onlyFolderBtn.textContent = 'Hanya Ini';
          onlyFolderBtn.title = `Pilih hanya file di ${f.label} dan batalkan folder lain`;
          onlyFolderBtn.addEventListener('click', () => {
            let count = 0;
            zipReport.items.forEach((it) => {
              if (it.category === 'local' || it.category === 'office') {
                const match = isFolderMatch(it.folderPath, f.folderPath);
                it.selected = match;
                if (match) {
                  if (it.selectedTarget === 'skip') it.selectedTarget = it.defaultTarget;
                  count += 1;
                }
              }
            });
            zipFolderFilter = f.folderPath;
            renderZipDocState();
            showToast(`Hanya ${count} file di "${f.label}" yang dipilih`);
          });

          acts.append(selectFolderBtn, onlyFolderBtn);
        }

        const viewBtn = document.createElement('button');
        viewBtn.type = 'button';
        viewBtn.className = `px-2.5 min-h-[32px] rounded-lg border-2 border-[var(--border-ink)] text-[11px] font-bold cursor-pointer whitespace-nowrap ${
          isViewing
            ? 'bg-[var(--pop-yellow)] text-[#111111]'
            : 'bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
        }`;
        viewBtn.textContent = isViewing ? 'Aktif' : 'Lihat';
        viewBtn.addEventListener('click', () => {
          zipFolderFilter = isViewing ? null : f.folderPath;
          renderZipDocState();
        });
        acts.appendChild(viewBtn);

        card.append(leftInfo, acts);
        folderGrid.appendChild(card);
      });

      folderSection.append(fHead, folderGrid);
    }

    // 3. Rename All Panel (Custom User Naming)
    const renameSection = document.createElement('div');
    renameSection.className =
      'rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-surface-muted)]/60 p-3.5 flex flex-col gap-3';

    const renameHead = document.createElement('div');
    renameHead.className = 'flex flex-wrap items-center justify-between gap-2';
    const rnTitle = document.createElement('div');
    rnTitle.className = 'flex items-center gap-2 text-xs sm:text-sm font-extrabold text-[var(--text-primary)]';
    rnTitle.appendChild(createIcon('edit', 16, 'shrink-0'));
    const rnTitleTxt = document.createElement('span');
    rnTitleTxt.textContent = 'Rename All (Ganti Nama Semua File Terserah Anda)';
    rnTitle.appendChild(rnTitleTxt);

    const rnScope = document.createElement('span');
    rnScope.className = 'text-xs font-bold text-[var(--text-secondary)] tabular-nums';
    rnScope.textContent =
      selectedItems.length > 0
        ? `Target: ${selectedItems.length} file terpilih`
        : 'Pilih minimal 1 file untuk di-rename';
    renameHead.append(rnTitle, rnScope);

    const renameControls = document.createElement('div');
    renameControls.className = 'grid grid-cols-1 md:grid-cols-12 gap-2.5 items-end';

    const modeCol = document.createElement('div');
    modeCol.className = 'md:col-span-4 flex flex-col gap-1';
    const modeLbl = document.createElement('label');
    modeLbl.htmlFor = 'fc-zip-rename-mode';
    modeLbl.className = 'text-[11px] font-bold text-[var(--text-secondary)]';
    modeLbl.textContent = 'Mode Penamaan';
    const modeSel = document.createElement('select');
    modeSel.id = 'fc-zip-rename-mode';
    modeSel.disabled = zipConverting;
    modeSel.className =
      'min-h-[40px] px-3 rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-surface)] text-xs font-bold text-[var(--text-primary)] cursor-pointer';
    [
      { value: 'numbered', label: 'Nama Baru + Nomor Urut (nama_01, 02)' },
      { value: 'exact', label: 'Pola Bebas / Nama Sama ({name}, {n}, {folder})' },
      { value: 'prefix', label: 'Tambah Awalan (Prefix)' },
      { value: 'suffix', label: 'Tambah Akhiran (Suffix)' },
      { value: 'replace', label: 'Cari & Ganti Teks Nama File' },
    ].forEach((m) => {
      const opt = document.createElement('option');
      opt.value = m.value;
      opt.textContent = m.label;
      if (renameMode === m.value) opt.selected = true;
      modeSel.appendChild(opt);
    });
    modeCol.append(modeLbl, modeSel);

    const inputCol = document.createElement('div');
    inputCol.className = 'md:col-span-5 flex flex-col gap-1';

    const previewEl = document.createElement('p');
    previewEl.className = 'text-[11px] font-semibold text-[var(--text-secondary)] truncate';

    const updateRenamePreview = () => {
      const sample = selectedItems[0] || convertibleItems[0];
      if (!sample) {
        previewEl.textContent = 'Pratinjau akan muncul jika ada dokumen yang dapat dikonversi.';
        return;
      }
      const nextStem = computeRenamedStem(sample, 0, Math.max(selectedItems.length, 1), {
        mode: renameMode,
        text: renameText,
        findText: renameFindText,
        replaceText: renameReplaceText,
      });
      const extOut = sample.selectedTarget === 'skip' ? sample.defaultTarget : sample.selectedTarget;
      previewEl.textContent = `Pratinjau: "${sample.fileName}" → "${nextStem}.${extOut}"`;
    };

    if (renameMode === 'replace') {
      const pairLbl = document.createElement('span');
      pairLbl.className = 'text-[11px] font-bold text-[var(--text-secondary)]';
      pairLbl.textContent = 'Cari Teks → Ganti Menjadi';
      const pairRow = document.createElement('div');
      pairRow.className = 'grid grid-cols-2 gap-2';

      const findInput = document.createElement('input');
      findInput.type = 'text';
      findInput.value = renameFindText;
      findInput.disabled = zipConverting;
      findInput.placeholder = 'Teks dicari...';
      findInput.className =
        'min-h-[40px] px-3 rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-surface)] text-xs font-bold text-[var(--text-primary)]';
      findInput.addEventListener('input', () => {
        renameFindText = findInput.value;
        updateRenamePreview();
      });

      const repInput = document.createElement('input');
      repInput.type = 'text';
      repInput.value = renameReplaceText;
      repInput.disabled = zipConverting;
      repInput.placeholder = 'Pengganti...';
      repInput.className =
        'min-h-[40px] px-3 rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-surface)] text-xs font-bold text-[var(--text-primary)]';
      repInput.addEventListener('input', () => {
        renameReplaceText = repInput.value;
        updateRenamePreview();
      });

      pairRow.append(findInput, repInput);
      inputCol.append(pairLbl, pairRow);
    } else {
      const txtLbl = document.createElement('label');
      txtLbl.htmlFor = 'fc-zip-rename-text';
      txtLbl.className = 'text-[11px] font-bold text-[var(--text-secondary)]';
      txtLbl.textContent =
        renameMode === 'prefix'
          ? 'Teks Awalan (contoh: FINAL_)'
          : renameMode === 'suffix'
            ? 'Teks Akhiran (contoh: _revisi)'
            : 'Nama Baru / Pola (contoh: Laporan_2026 atau {folder}_{n})';

      const txtInput = document.createElement('input');
      txtInput.id = 'fc-zip-rename-text';
      txtInput.type = 'text';
      txtInput.value = renameText;
      txtInput.disabled = zipConverting;
      txtInput.placeholder =
        renameMode === 'prefix'
          ? 'FINAL_'
          : renameMode === 'suffix'
            ? '_v2'
            : 'Ketik nama baru bebas...';
      txtInput.className =
        'min-h-[40px] px-3 rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-surface)] text-xs font-bold text-[var(--text-primary)]';
      txtInput.addEventListener('input', () => {
        renameText = txtInput.value;
        updateRenamePreview();
      });

      inputCol.append(txtLbl, txtInput);
    }

    const btnCol = document.createElement('div');
    btnCol.className = 'md:col-span-3 flex items-center gap-2';

    const applyRenameBtn = document.createElement('button');
    applyRenameBtn.type = 'button';
    applyRenameBtn.disabled = zipConverting || selectedItems.length === 0;
    applyRenameBtn.className = 'trove-btn trove-btn-primary !min-h-[40px] !px-3.5 text-xs flex-1 justify-center whitespace-nowrap';
    applyRenameBtn.textContent = 'Terapkan Rename All';
    applyRenameBtn.addEventListener('click', () => {
      if (selectedItems.length === 0) return;
      if (renameMode !== 'replace' && !renameText.trim()) {
        showToast('Ketik nama atau teks rename terlebih dahulu', 'error');
        return;
      }
      if (renameMode === 'replace' && !renameFindText) {
        showToast('Ketik teks yang ingin dicari pada nama file', 'error');
        return;
      }
      selectedItems.forEach((it, idx) => {
        it.customStem = computeRenamedStem(it, idx, selectedItems.length, {
          mode: renameMode,
          text: renameText,
          findText: renameFindText,
          replaceText: renameReplaceText,
        });
        if (it.status === 'done' && it.result) {
          const extOut = getFileExtension(it.result.outputName) || it.selectedTarget;
          it.result.outputName = buildOutputFileName(it.customStem, it.fileName, extOut);
          it.result.outputPath = buildOutputZipPath(it.relPath, it.customStem, extOut, zipKeepFolderStructure);
        }
      });
      renderZipDocState();
      showToast(`${selectedItems.length} file berhasil di-rename`);
    });

    const resetRenameBtn = document.createElement('button');
    resetRenameBtn.type = 'button';
    resetRenameBtn.disabled = zipConverting || convertibleItems.length === 0;
    resetRenameBtn.className = 'trove-btn trove-btn-secondary !min-h-[40px] !px-3 text-xs whitespace-nowrap';
    resetRenameBtn.textContent = 'Reset';
    resetRenameBtn.title = 'Kembalikan nama semua file ke nama asli';
    resetRenameBtn.addEventListener('click', () => {
      const targetReset = selectedItems.length > 0 ? selectedItems : convertibleItems;
      targetReset.forEach((it) => {
        it.customStem = it.originalStem;
        if (it.status === 'done' && it.result) {
          const extOut = getFileExtension(it.result.outputName) || it.selectedTarget;
          it.result.outputName = buildOutputFileName(it.customStem, it.fileName, extOut);
          it.result.outputPath = buildOutputZipPath(it.relPath, it.customStem, extOut, zipKeepFolderStructure);
        }
      });
      renderZipDocState();
      showToast('Nama file dikembalikan ke nama asli');
    });

    modeSel.addEventListener('change', () => {
      renameMode = modeSel.value;
      renderZipDocState();
    });

    btnCol.append(applyRenameBtn, resetRenameBtn);
    renameControls.append(modeCol, inputCol, btnCol);
    updateRenamePreview();

    renameSection.append(renameHead, renameControls, previewEl);

    // 4. Batch Format Preset Bar + Global Selection + Filter Chips
    const toolbar = document.createElement('div');
    toolbar.className =
      'rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-surface-muted)]/60 p-3.5 flex flex-col gap-3';

    const presetRow = document.createElement('div');
    presetRow.className = 'flex flex-col lg:flex-row lg:items-center justify-between gap-2.5';

    const selectAllControls = document.createElement('div');
    selectAllControls.className = 'flex flex-wrap items-center gap-2';

    const selectAllBtn = document.createElement('button');
    selectAllBtn.type = 'button';
    selectAllBtn.disabled = zipConverting || convertibleItems.length === 0;
    selectAllBtn.className =
      'px-3 min-h-[38px] rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-surface)] hover:bg-[var(--pop-green)] hover:text-[#111111] text-xs font-extrabold cursor-pointer whitespace-nowrap';
    selectAllBtn.textContent = `Select All (${convertibleItems.length})`;
    selectAllBtn.addEventListener('click', () => {
      zipReport.items.forEach((it) => {
        if (it.category === 'local' || it.category === 'office') {
          it.selected = true;
          if (it.selectedTarget === 'skip') it.selectedTarget = it.defaultTarget;
        }
      });
      renderZipDocState();
    });

    const unselectAllBtn = document.createElement('button');
    unselectAllBtn.type = 'button';
    unselectAllBtn.disabled = zipConverting || selectedItems.length === 0;
    unselectAllBtn.className =
      'px-3 min-h-[38px] rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-muted)] text-xs font-bold text-[var(--text-secondary)] cursor-pointer whitespace-nowrap';
    unselectAllBtn.textContent = 'Batal Pilih Semua';
    unselectAllBtn.addEventListener('click', () => {
      zipReport.items.forEach((it) => {
        it.selected = false;
      });
      renderZipDocState();
    });

    selectAllControls.append(selectAllBtn, unselectAllBtn);

    const presetControls = document.createElement('div');
    presetControls.className = 'flex flex-wrap items-center gap-2';

    const presetSelect = document.createElement('select');
    presetSelect.className =
      'min-h-[38px] px-3 rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-surface)] text-xs sm:text-sm font-bold text-[var(--text-primary)] cursor-pointer';
    presetSelect.disabled = zipConverting;
    [
      { value: 'pdf', label: 'Terpilih → PDF (.pdf)' },
      { value: 'html', label: 'Terpilih → HTML (.html)' },
      { value: 'md', label: 'Terpilih → Markdown (.md)' },
      { value: 'txt', label: 'Terpilih → Plain Text (.txt)' },
      { value: 'json', label: 'Terpilih → JSON (.json)' },
      { value: 'csv', label: 'Terpilih → CSV (.csv)' },
    ].forEach((p) => {
      const opt = document.createElement('option');
      opt.value = p.value;
      opt.textContent = p.label;
      presetSelect.appendChild(opt);
    });

    const applyPresetBtn = document.createElement('button');
    applyPresetBtn.type = 'button';
    applyPresetBtn.className = 'trove-btn trove-btn-secondary !min-h-[38px] !px-3.5 text-xs';
    applyPresetBtn.disabled = zipConverting;
    applyPresetBtn.textContent = 'Terapkan Format';
    applyPresetBtn.addEventListener('click', () => {
      const desired = presetSelect.value;
      const scope = selectedItems.length > 0 ? selectedItems : convertibleItems;
      let changed = 0;
      scope.forEach((it) => {
        if (it.availableTargets.some((t) => t.value === desired)) {
          it.selectedTarget = desired;
          it.selected = true;
          it.status = 'ready';
          it.error = '';
          it.result = null;
          changed += 1;
        }
      });
      renderZipDocState();
      if (changed > 0) {
        showToast(`Format ${desired.toUpperCase()} diterapkan ke ${changed} file yang kompatibel`);
      } else {
        showToast(`Tidak ada file terpilih yang mendukung target .${desired.toUpperCase()}`, 'error');
      }
    });

    presetControls.append(presetSelect, applyPresetBtn);
    presetRow.append(selectAllControls, presetControls);

    // Filter tabs
    const filterRow = document.createElement('div');
    filterRow.className = 'flex flex-wrap items-center gap-1.5 pt-2 border-t border-[var(--border-ink)]/15';
    [
      { id: 'all', label: `Semua (${items.length})` },
      { id: 'selected', label: `Terpilih (${selectedItems.length})` },
      { id: 'convertible', label: `Dapat Dikonversi (${localCount + officeCount})` },
      { id: 'local', label: `Dokumen Lokal (${localCount})` },
      { id: 'office', label: `Office (${officeCount})` },
      { id: 'other', label: `Lainnya (${otherCount})` },
    ].forEach((f) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      const active = zipFilter === f.id;
      btn.className = `px-3 min-h-[34px] rounded-xl border-2 border-[var(--border-ink)] text-xs font-extrabold cursor-pointer transition-colors ${
        active
          ? 'bg-[var(--pop-yellow)] text-[#111111]'
          : 'bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-muted)]'
      }`;
      btn.textContent = f.label;
      btn.addEventListener('click', () => {
        zipFilter = f.id;
        renderZipDocState();
      });
      filterRow.appendChild(btn);
    });

    toolbar.append(presetRow, filterRow);

    // 5. Inspected File List
    const listWrap = document.createElement('div');
    listWrap.dataset.zipList = '1';
    listWrap.className =
      'max-h-[440px] overflow-y-auto rounded-xl border-2 border-[var(--border-ink)] divide-y divide-[var(--border-ink)]/15 bg-[var(--bg-canvas)]';

    const visibleItems = items.filter((it) => {
      if (zipFolderFilter !== null && !isFolderMatch(it.folderPath, zipFolderFilter)) return false;
      if (zipFilter === 'selected') return it.selected;
      if (zipFilter === 'convertible') return it.category === 'local' || it.category === 'office';
      if (zipFilter === 'local') return it.category === 'local';
      if (zipFilter === 'office') return it.category === 'office';
      if (zipFilter === 'other') return it.category !== 'local' && it.category !== 'office';
      return true;
    });

    if (visibleItems.length === 0) {
      const emptyMsg = document.createElement('p');
      emptyMsg.className = 'p-5 text-center text-xs sm:text-sm font-semibold text-[var(--text-muted)]';
      emptyMsg.textContent = 'Tidak ada file pada filter atau folder yang dipilih.';
      listWrap.appendChild(emptyMsg);
    } else {
      visibleItems.forEach((item) => {
        const isConvertible = item.category === 'local' || item.category === 'office';
        const row = document.createElement('div');
        row.className = `p-3.5 flex flex-col gap-2.5 ${
          isConvertible && !item.selected ? 'opacity-65' : ''
        }`;

        const topRow = document.createElement('div');
        topRow.className = 'flex flex-col lg:flex-row lg:items-center justify-between gap-3';

        const left = document.createElement('div');
        left.className = 'min-w-0 flex-1 flex items-start gap-2.5';

        if (isConvertible) {
          const check = document.createElement('input');
          check.type = 'checkbox';
          check.checked = item.selected;
          check.disabled = zipConverting;
          check.setAttribute('aria-label', `Pilih ${item.relPath}`);
          check.className = 'mt-1 w-5 h-5 shrink-0 accent-[#111111] dark:accent-[#FFD014] cursor-pointer';
          check.addEventListener('change', () => {
            item.selected = check.checked;
            if (item.selected && item.selectedTarget === 'skip') {
              item.selectedTarget = item.defaultTarget;
            }
            renderZipDocState();
          });
          left.appendChild(check);
        }

        const infoCol = document.createElement('div');
        infoCol.className = 'min-w-0 flex-1 flex flex-col gap-1';

        const topLine = document.createElement('div');
        topLine.className = 'flex flex-wrap items-center gap-2';

        const badge = document.createElement('span');
        badge.className = `px-2 py-0.5 rounded-md border border-[var(--border-ink)] text-[10px] font-extrabold uppercase shrink-0 ${getCategoryBadgeStyle(
          item.category
        )}`;
        badge.textContent = item.detectedTypeLabel;

        const pathEl = document.createElement('p');
        pathEl.className = 'text-xs sm:text-sm font-extrabold text-[var(--text-primary)] break-all';
        pathEl.textContent = item.relPath;

        const sizeEl = document.createElement('span');
        sizeEl.className = 'text-[11px] font-semibold text-[var(--text-muted)] tabular-nums shrink-0';
        sizeEl.textContent = formatBytes(item.size);

        topLine.append(badge, pathEl, sizeEl);

        const noteEl = document.createElement('p');
        noteEl.className =
          item.status === 'error'
            ? 'text-xs font-bold text-[var(--state-error-text)]'
            : item.status === 'done'
              ? 'text-xs font-bold text-[var(--state-success-text)]'
              : 'text-xs font-medium text-[var(--text-secondary)]';

        if (item.status === 'converting') {
          noteEl.textContent =
            item.category === 'office'
              ? 'Sedang mengunggah & mengonversi ke PDF di server...'
              : 'Sedang mengonversi secara lokal di browser...';
        } else if (item.status === 'error') {
          noteEl.textContent = `Gagal: ${item.error || 'Terjadi kesalahan saat konversi.'}`;
        } else if (item.status === 'done' && item.result) {
          noteEl.textContent = `Selesai → ${item.result.outputName} (${formatBytes(item.result.blob.size)})`;
        } else {
          noteEl.textContent = item.detailNote;
        }

        infoCol.append(topLine, noteEl);
        left.appendChild(infoCol);

        const right = document.createElement('div');
        right.className = 'flex flex-wrap items-center gap-2 shrink-0 justify-end';

        if (item.availableTargets.length > 0) {
          // Editable inline output name (rename per file or preview Rename All)
          const activeTargetExt = item.selectedTarget === 'skip' ? item.defaultTarget : item.selectedTarget;
          const nameEditWrap = document.createElement('div');
          nameEditWrap.className = 'flex items-center rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-surface)] overflow-hidden';
          const nameInput = document.createElement('input');
          nameInput.type = 'text';
          nameInput.value = item.customStem;
          nameInput.disabled = zipConverting;
          nameInput.placeholder = item.originalStem;
          nameInput.setAttribute('aria-label', `Nama hasil untuk ${item.fileName}`);
          nameInput.className =
            'min-h-[36px] w-[140px] sm:w-[175px] px-2.5 bg-transparent text-xs font-bold text-[var(--text-primary)] focus:outline-none';
          nameInput.addEventListener('input', () => {
            item.customStem = nameInput.value;
            if (item.status === 'done' && item.result) {
              const extOut = getFileExtension(item.result.outputName) || activeTargetExt;
              item.result.outputName = buildOutputFileName(item.customStem, item.fileName, extOut);
              item.result.outputPath = buildOutputZipPath(item.relPath, item.customStem, extOut, zipKeepFolderStructure);
            }
          });
          const extPill = document.createElement('span');
          extPill.className =
            'min-h-[36px] px-2 bg-[var(--bg-surface-muted)] border-l border-[var(--border-ink)]/25 flex items-center text-[11px] font-extrabold text-[var(--text-secondary)]';
          extPill.textContent = `.${activeTargetExt}`;
          nameEditWrap.append(nameInput, extPill);

          const targetSelect = document.createElement('select');
          targetSelect.className =
            'min-h-[40px] px-2.5 rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-surface)] text-xs font-bold text-[var(--text-primary)] cursor-pointer max-w-[215px]';
          targetSelect.disabled = zipConverting;
          targetSelect.setAttribute('aria-label', `Format tujuan untuk ${item.fileName}`);

          item.availableTargets.forEach((t) => {
            const opt = document.createElement('option');
            opt.value = t.value;
            opt.textContent = `→ ${t.label}`;
            if (item.selectedTarget === t.value) opt.selected = true;
            targetSelect.appendChild(opt);
          });

          const skipOpt = document.createElement('option');
          skipOpt.value = 'skip';
          skipOpt.textContent = 'Lewati file ini';
          if (item.selectedTarget === 'skip') skipOpt.selected = true;
          targetSelect.appendChild(skipOpt);

          targetSelect.addEventListener('change', () => {
            item.selectedTarget = targetSelect.value;
            if (targetSelect.value === 'skip') {
              item.selected = false;
            } else {
              item.selected = true;
            }
            item.status = 'ready';
            item.error = '';
            item.result = null;
            renderZipDocState();
          });

          right.append(nameEditWrap, targetSelect);
        }

        if (item.status === 'done' && item.result) {
          const dlOneBtn = document.createElement('button');
          dlOneBtn.type = 'button';
          dlOneBtn.className = 'trove-btn trove-btn-primary !min-h-[40px] !px-3 text-xs';
          dlOneBtn.appendChild(createIcon('download', 14));
          const dlOneTxt = document.createElement('span');
          dlOneTxt.textContent = 'Unduh';
          dlOneBtn.appendChild(dlOneTxt);
          dlOneBtn.addEventListener('click', () => {
            const extOut = getFileExtension(item.result.outputName) || item.selectedTarget;
            triggerBlobDownload(item.result.blob, buildOutputFileName(item.customStem, item.fileName, extOut));
          });
          right.appendChild(dlOneBtn);
        }

        topRow.append(left, right);
        row.appendChild(topRow);
        listWrap.appendChild(row);
      });
    }

    // 6. Conditional Explicit Upload Consent (ONLY when selected Office files are queued for PDF conversion)
    const needsConsent = queuedOfficeItems.length > 0;
    const consentBox = document.createElement('div');
    if (needsConsent) {
      consentBox.className =
        'rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-surface-muted)] p-3.5 sm:p-4 flex flex-col gap-2';

      const cHead = document.createElement('div');
      cHead.className = 'flex items-center gap-2 text-xs sm:text-sm font-extrabold text-[var(--text-primary)]';
      cHead.appendChild(createIcon('shieldCheck', 17, 'shrink-0'));
      const cHeadTxt = document.createElement('span');
      cHeadTxt.textContent = `Persetujuan Upload untuk ${queuedOfficeItems.length} File Office`;
      cHead.appendChild(cHeadTxt);

      const cDesc = document.createElement('p');
      cDesc.className = 'text-xs text-[var(--text-secondary)] leading-relaxed';
      cDesc.textContent =
        'Dokumen teks/data dikonversi 100% lokal, sedangkan file Office (.doc, .docx, .xls, .xlsx, .ppt, .pptx, .odt, .ods, .odp, .rtf) diproses ke PDF via server Railway.';

      const cLabel = document.createElement('label');
      cLabel.className =
        'flex items-start gap-2.5 cursor-pointer select-none pt-1 text-xs sm:text-sm font-bold text-[var(--text-primary)]';
      const cCheck = document.createElement('input');
      cCheck.type = 'checkbox';
      cCheck.checked = zipOfficeConsent;
      cCheck.disabled = zipConverting;
      cCheck.className = 'mt-0.5 w-5 h-5 shrink-0 accent-[#111111] dark:accent-[#FFD014] cursor-pointer';
      const cSpan = document.createElement('span');
      cSpan.textContent = `Saya menyetujui ${queuedOfficeItems.length} file Office terpilih dari "${zipReport.sourceName}" diunggah ke File Converter API untuk dikonversi menjadi PDF.`;
      cCheck.addEventListener('change', () => {
        zipOfficeConsent = cCheck.checked;
        syncZipConvertBtn();
      });
      cLabel.append(cCheck, cSpan);

      consentBox.append(cHead, cDesc, cLabel);
    }

    // 7. Progress Bar & Footer Actions
    const progWrap = document.createElement('div');
    progWrap.className = zipConverting && zipBatchProgress ? 'flex flex-col gap-1.5' : 'hidden flex flex-col gap-1.5';
    const progTxt = document.createElement('p');
    progTxt.className = 'text-xs font-bold text-[var(--text-secondary)] tabular-nums';
    progTxt.textContent = zipBatchProgress?.label || '';
    const progTrack = document.createElement('div');
    progTrack.className =
      'w-full h-3 rounded-full border-2 border-[var(--border-ink)] bg-[var(--bg-canvas)] overflow-hidden';
    const progFill = document.createElement('div');
    progFill.className = 'h-full bg-[var(--pop-yellow)] transition-all duration-150';
    progFill.style.width = `${zipBatchProgress?.percent ?? 0}%`;
    progTrack.appendChild(progFill);
    progWrap.append(progTxt, progTrack);

    const footerRow = document.createElement('div');
    footerRow.className = 'flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1';

    const leftFooter = document.createElement('div');
    leftFooter.className = 'flex flex-col gap-1';

    const queueNote = document.createElement('p');
    queueNote.className = 'text-xs sm:text-sm font-bold text-[var(--text-secondary)] tabular-nums';
    queueNote.textContent = `${queuedItems.length} file siap dikonversi${
      doneItems.length > 0 ? ` · ${doneItems.length} selesai` : ''
    }`;
    leftFooter.appendChild(queueNote);

    if (hasFolders) {
      const keepDirLabel = document.createElement('label');
      keepDirLabel.className = 'inline-flex items-center gap-2 text-xs font-semibold text-[var(--text-secondary)] cursor-pointer select-none';
      const keepDirCheck = document.createElement('input');
      keepDirCheck.type = 'checkbox';
      keepDirCheck.checked = zipKeepFolderStructure;
      keepDirCheck.disabled = zipConverting;
      keepDirCheck.className = 'w-4 h-4 accent-[#111111] dark:accent-[#FFD014] cursor-pointer';
      keepDirCheck.addEventListener('change', () => {
        zipKeepFolderStructure = keepDirCheck.checked;
      });
      const keepDirSpan = document.createElement('span');
      keepDirSpan.textContent = 'Pertahankan struktur folder saat mengunduh ZIP hasil';
      keepDirLabel.append(keepDirCheck, keepDirSpan);
      leftFooter.appendChild(keepDirLabel);
    }

    const btnGroup = document.createElement('div');
    btnGroup.className = 'flex flex-wrap items-center gap-2.5 w-full sm:w-auto justify-end';

    const cancelBatchBtn = document.createElement('button');
    cancelBatchBtn.type = 'button';
    cancelBatchBtn.className = `trove-btn trove-btn-secondary !min-h-[44px] ${zipConverting ? '' : 'hidden'}`;
    cancelBatchBtn.appendChild(createIcon('x', 16));
    const cbTxt = document.createElement('span');
    cbTxt.textContent = 'Batalkan';
    cancelBatchBtn.appendChild(cbTxt);
    cancelBatchBtn.addEventListener('click', () => {
      zipCancelRequested = true;
      if (typeof abortActiveZipOfficeXhr === 'function') abortActiveZipOfficeXhr();
    });

    const downloadAllZipBtn = document.createElement('button');
    downloadAllZipBtn.type = 'button';
    downloadAllZipBtn.className = `trove-btn trove-btn-secondary !min-h-[44px] ${
      doneItems.length > 0 ? '' : 'hidden'
    }`;
    downloadAllZipBtn.disabled = zipConverting || doneItems.length === 0;
    downloadAllZipBtn.appendChild(createIcon('fileArchive', 16));
    const dazTxt = document.createElement('span');
    dazTxt.textContent = `Unduh Semua Hasil ZIP (${doneItems.length})`;
    downloadAllZipBtn.appendChild(dazTxt);
    downloadAllZipBtn.addEventListener('click', async () => {
      const currentDone = zipReport?.items.filter((i) => i.status === 'done' && i.result) || [];
      if (currentDone.length === 0 || zipConverting) return;
      downloadAllZipBtn.disabled = true;
      dazTxt.textContent = 'Mengemas ZIP...';
      try {
        const outZip = new JSZip();
        const usedPaths = new Set();
        currentDone.forEach((it) => {
          const extOut = getFileExtension(it.result.outputName) || it.selectedTarget;
          let outPath = buildOutputZipPath(it.relPath, it.customStem, extOut, zipKeepFolderStructure);
          if (usedPaths.has(outPath)) {
            const dot = outPath.lastIndexOf('.');
            let n = 2;
            let candidate = dot > 0 ? `${outPath.slice(0, dot)}_${n}${outPath.slice(dot)}` : `${outPath}_${n}`;
            while (usedPaths.has(candidate)) {
              n += 1;
              candidate = dot > 0 ? `${outPath.slice(0, dot)}_${n}${outPath.slice(dot)}` : `${outPath}_${n}`;
            }
            outPath = candidate;
          }
          usedPaths.add(outPath);
          outZip.file(outPath, it.result.blob);
        });
        const zipBlob = await outZip.generateAsync({
          type: 'blob',
          compression: 'DEFLATE',
          compressionOptions: { level: 6 },
        });
        const cleanBase = sanitizeDownloadFilename(
          zipReport.sourceName.replace(/\.zip$/i, '').replace(/^Folder:\s*/i, ''),
          'dokumen'
        );
        const outZipName = `hasil-${cleanBase}.zip`;
        triggerBlobDownload(zipBlob, outZipName);
        showToast(`${outZipName} berhasil diunduh`);
      } catch {
        showToast('Gagal mengemas hasil konversi ke ZIP', 'error');
      } finally {
        dazTxt.textContent = `Unduh Semua Hasil ZIP (${currentDone.length})`;
        downloadAllZipBtn.disabled = false;
      }
    });

    const convertBatchBtn = document.createElement('button');
    convertBatchBtn.type = 'button';
    convertBatchBtn.className = 'trove-btn trove-btn-primary !min-h-[44px] flex-1 sm:flex-initial justify-center';
    convertBatchBtn.appendChild(createIcon(zipConverting ? 'loader' : 'refresh', 17, zipConverting ? 'trove-spin' : ''));
    const cbbTxt = document.createElement('span');
    cbbTxt.textContent = zipConverting ? 'Mengonversi...' : 'Konversi Dokumen Terpilih';
    convertBatchBtn.appendChild(cbbTxt);

    const syncZipConvertBtn = () => {
      convertBatchBtn.disabled =
        zipConverting || queuedItems.length === 0 || (needsConsent && !zipOfficeConsent);
    };
    syncZipConvertBtn();

    convertBatchBtn.addEventListener('click', async () => {
      if (!zipReport || zipConverting || queuedItems.length === 0) return;
      if (needsConsent && !zipOfficeConsent) return;

      zipConverting = true;
      zipCancelRequested = false;
      zipErrorSlot.innerHTML = '';

      const targets = zipReport.items.filter(
        (i) => (i.category === 'local' || i.category === 'office') && i.selected && i.selectedTarget !== 'skip'
      );
      zipBatchProgress = {
        current: 0,
        total: targets.length,
        percent: 0,
        label: `Menyiapkan ${targets.length} file...`,
      };
      renderZipDocState();

      let okCount = 0;
      let failCount = 0;

      for (let idx = 0; idx < targets.length; idx++) {
        if (zipCancelRequested) break;
        const item = targets[idx];
        item.status = 'converting';
        item.error = '';
        item.result = null;
        zipBatchProgress = {
          current: idx + 1,
          total: targets.length,
          percent: Math.round((idx / targets.length) * 100),
          label: `Mengonversi (${idx + 1}/${targets.length}): ${item.fileName}`,
        };
        renderZipDocState();

        try {
          if (item.category === 'local') {
            if (item.size > MAX_LOCAL_DOC_BYTES) {
              throw new Error(`Ukuran file melebihi batas dokumen lokal (${formatBytes(MAX_LOCAL_DOC_BYTES)}).`);
            }
            const converted = runLocalDocumentConversion(
              item.fileName,
              item.sourceExt,
              item.textContent,
              item.selectedTarget,
              item.customStem
            );
            item.status = 'done';
            item.result = {
              blob: converted.blob,
              outputName: converted.outputName,
              outputPath: buildOutputZipPath(item.relPath, item.customStem, item.selectedTarget, zipKeepFolderStructure),
            };
            okCount += 1;
          } else if (item.category === 'office' && item.officeFile) {
            if (item.officeFile.size > MAX_OFFICE_BYTES) {
              throw new Error(`Ukuran file Office melebihi batas server (${formatBytes(MAX_OFFICE_BYTES)}).`);
            }
            const res = await convertOfficeViaXhr(item.officeFile, {
              consentApproved: zipOfficeConsent,
              customOutputStem: item.customStem,
              registerAbort: (fn) => {
                abortActiveZipOfficeXhr = fn;
              },
              onProgress: ({ phase, percent }) => {
                const base = (idx / targets.length) * 100;
                const slice = (1 / targets.length) * 100;
                const overall = Math.min(
                  99,
                  Math.round(base + slice * (phase === 'converting' ? 0.9 : (percent / 100) * 0.7))
                );
                const label =
                  phase === 'uploading'
                    ? `Mengunggah (${idx + 1}/${targets.length}): ${item.fileName} (${percent}%)`
                    : `Memproses Office → PDF (${idx + 1}/${targets.length}): ${item.fileName}`;
                zipBatchProgress = { current: idx + 1, total: targets.length, percent: overall, label };
                progWrap.classList.remove('hidden');
                progTxt.textContent = label;
                progFill.style.width = `${overall}%`;
              },
            });
            item.status = 'done';
            item.result = {
              blob: res.blob,
              outputName: res.outputName,
              outputPath: buildOutputZipPath(item.relPath, item.customStem, 'pdf', zipKeepFolderStructure),
            };
            okCount += 1;
          }
        } catch (err) {
          item.status = 'error';
          item.error = err instanceof Error ? err.message : 'Gagal mengonversi file.';
          failCount += 1;
        } finally {
          abortActiveZipOfficeXhr = null;
        }
      }

      zipConverting = false;
      zipBatchProgress = null;
      renderZipDocState();

      if (zipCancelRequested) {
        showToast(`Konversi dibatalkan (${okCount} file berhasil diproses)`, 'error');
      } else if (okCount > 0 && failCount === 0) {
        showToast(`${okCount} dokumen berhasil dikonversi`);
      } else if (okCount > 0) {
        showToast(`${okCount} berhasil, ${failCount} gagal dikonversi`, 'error');
      } else if (failCount > 0) {
        showToast('Gagal mengonversi dokumen terpilih', 'error');
      }
    });

    btnGroup.append(cancelBatchBtn, downloadAllZipBtn, convertBatchBtn);
    footerRow.append(leftFooter, btnGroup);

    zipInspectCard.append(headRow);
    if (hasFolders) zipInspectCard.appendChild(folderSection);
    zipInspectCard.append(renameSection, toolbar, listWrap);
    if (needsConsent) zipInspectCard.appendChild(consentBox);
    zipInspectCard.append(progWrap, footerRow);
    if (zipListScrollTop > 0) listWrap.scrollTop = zipListScrollTop;
  };

  zipWrap.append(zipDropWrap, zipErrorSlot, zipInspectCard, zipResultSlot);

  /* --------------------------------------------------------------------------
     Lane Switcher Wiring
     -------------------------------------------------------------------------- */
  const syncLaneUI = () => {
    const laneConfigs = [
      { id: 'office', obj: officeLaneBtn, activeIcBg: 'bg-white text-[#111111]', idleIcBg: 'bg-[var(--pop-blue)] text-white' },
      { id: 'local', obj: localLaneBtn, activeIcBg: 'bg-white text-[#111111]', idleIcBg: 'bg-[var(--pop-green)] text-[#111111]' },
      { id: 'zip', obj: zipLaneBtn, activeIcBg: 'bg-white text-[#111111]', idleIcBg: 'bg-[var(--pop-violet)] text-[#111111]' },
    ];

    laneConfigs.forEach(({ id, obj, activeIcBg, idleIcBg }) => {
      const isSelected = activeLane === id;
      obj.btn.className = `text-left rounded-2xl border-2 border-[var(--border-ink)] p-4 flex items-start gap-3 cursor-pointer transition-all min-h-[72px] ${
        isSelected
          ? 'bg-[var(--pop-yellow)] text-[#111111] shadow-[4px_4px_0_0_var(--shadow-ink)]'
          : 'bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-muted)]'
      }`;
      obj.ic.className = `w-10 h-10 rounded-xl border-2 border-[var(--border-ink)] flex items-center justify-center shrink-0 ${
        isSelected ? activeIcBg : idleIcBg
      }`;
    });

    laneViewport.innerHTML = '';
    if (activeLane === 'office') laneViewport.appendChild(officeWrap);
    else if (activeLane === 'local') laneViewport.appendChild(localWrap);
    else laneViewport.appendChild(zipWrap);
  };

  officeLaneBtn.btn.addEventListener('click', () => {
    activeLane = 'office';
    syncLaneUI();
    if (serverOnline === null) runHealthCheck(false);
  });

  localLaneBtn.btn.addEventListener('click', () => {
    activeLane = 'local';
    syncLaneUI();
  });

  zipLaneBtn.btn.addEventListener('click', () => {
    activeLane = 'zip';
    syncLaneUI();
  });

  syncLaneUI();
  runHealthCheck(false);

  panel.append(laneBar, laneViewport);
  return panel;
}
