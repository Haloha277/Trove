import { createIcon } from '../icons.js';
import { formatHumanFileSize } from '../api.js';
import { createInfoErrorBox, createSourceBar } from '../info/shared.js';
import { createDropdown } from '../dropdown.js';

const TESSERACT_CDN = 'https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js';
const MAX_FILE_BYTES = 25 * 1024 * 1024; // 25 MB

function ensureTesseract() {
  if (typeof window !== 'undefined' && window.Tesseract) {
    return Promise.resolve(window.Tesseract);
  }
  return new Promise((resolve, reject) => {
    const existing = document.querySelector(`script[src="${TESSERACT_CDN}"]`);
    if (existing) {
      const check = () => {
        if (window.Tesseract) {
          resolve(window.Tesseract);
        }
      };
      existing.addEventListener('load', check, { once: true });
      existing.addEventListener(
        'error',
        () => reject(new Error('Gagal mengunduh library Tesseract.js dari CDN.')),
        { once: true }
      );
      setTimeout(() => {
        if (window.Tesseract) resolve(window.Tesseract);
        else reject(new Error('Library Tesseract.js belum siap. Coba muat ulang halaman.'));
      }, 4000);
      return;
    }

    const script = document.createElement('script');
    script.src = TESSERACT_CDN;
    script.async = true;
    script.onload = () => {
      if (window.Tesseract) resolve(window.Tesseract);
      else reject(new Error('Tesseract.js gagal diinisialisasi.'));
    };
    script.onerror = () => reject(new Error('Gagal mengunduh library Tesseract.js dari CDN.'));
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

function rgbToAlightArgb(r, g, b, a = 255) {
  const hex = (n) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0');
  return `#${hex(a)}${hex(r)}${hex(g)}${hex(b)}`;
}

function medianChannel(arr) {
  if (!arr.length) return 0;
  const sorted = [...arr].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
}

function readImageFile(file) {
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
      img.onerror = () => reject(new Error('Gagal memuat screenshot yang dipilih.'));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error('Gagal membaca file screenshot.'));
    reader.readAsDataURL(file);
  });
}

/**
 * Mengambil sampel warna latar (median perimeter luar), warna tinta teks (median kontras),
 * serta tinggi tinta aktual huruf di dalam bounding box.
 */
function sampleBoxColors(ctx, width, height, bbox) {
  const pad = 3;
  const rx0 = Math.max(0, Math.floor(bbox.x0) - pad);
  const ry0 = Math.max(0, Math.floor(bbox.y0) - pad);
  const rx1 = Math.min(width, Math.ceil(bbox.x1) + pad);
  const ry1 = Math.min(height, Math.ceil(bbox.y1) + pad);
  const rw = Math.max(1, rx1 - rx0);
  const rh = Math.max(1, ry1 - ry0);

  const ringData = ctx.getImageData(rx0, ry0, rw, rh).data;
  const bgRs = [];
  const bgGs = [];
  const bgBs = [];

  for (let x = 0; x < rw; x += 2) {
    const topI = x * 4;
    const botI = ((rh - 1) * rw + x) * 4;
    bgRs.push(ringData[topI], ringData[botI]);
    bgGs.push(ringData[topI + 1], ringData[botI + 1]);
    bgBs.push(ringData[topI + 2], ringData[botI + 2]);
  }
  for (let y = 0; y < rh; y += 2) {
    const leftI = y * rw * 4;
    const rightI = (y * rw + (rw - 1)) * 4;
    bgRs.push(ringData[leftI], ringData[rightI]);
    bgGs.push(ringData[leftI + 1], ringData[rightI + 1]);
    bgBs.push(ringData[leftI + 2], ringData[rightI + 2]);
  }

  const meanBgR = bgRs.length ? medianChannel(bgRs) : 18;
  const meanBgG = bgGs.length ? medianChannel(bgGs) : 18;
  const meanBgB = bgBs.length ? medianChannel(bgBs) : 22;

  const x0 = Math.max(0, Math.floor(bbox.x0));
  const y0 = Math.max(0, Math.floor(bbox.y0));
  const x1 = Math.min(width, Math.ceil(bbox.x1));
  const y1 = Math.min(height, Math.ceil(bbox.y1));
  const w = Math.max(1, x1 - x0);
  const h = Math.max(1, y1 - y0);
  const innerData = ctx.getImageData(x0, y0, w, h).data;

  const fgRs = [];
  const fgGs = [];
  const fgBs = [];
  let minInkY = h;
  let maxInkY = 0;
  const stepY = h > 60 ? 2 : 1;
  const stepX = w > 240 ? 2 : 1;

  for (let y = 0; y < h; y += stepY) {
    for (let x = 0; x < w; x += stepX) {
      const idx = (y * w + x) * 4;
      const dist =
        Math.abs(innerData[idx] - meanBgR) +
        Math.abs(innerData[idx + 1] - meanBgG) +
        Math.abs(innerData[idx + 2] - meanBgB);
      if (dist > 45) {
        fgRs.push(innerData[idx]);
        fgGs.push(innerData[idx + 1]);
        fgBs.push(innerData[idx + 2]);
        if (y < minInkY) minInkY = y;
        if (y > maxInkY) maxInkY = y;
      }
    }
  }

  let textHex = '#ffffffff';
  if (fgRs.length > 0) {
    textHex = rgbToAlightArgb(medianChannel(fgRs), medianChannel(fgGs), medianChannel(fgBs));
  } else {
    const lum = 0.299 * meanBgR + 0.587 * meanBgG + 0.114 * meanBgB;
    textHex = lum > 128 ? '#ff111111' : '#ffffffff';
  }

  const inkHeight = maxInkY >= minInkY ? maxInkY - minInkY + 1 : h * 0.72;

  return {
    bgColor: rgbToAlightArgb(meanBgR, meanBgG, meanBgB),
    textColor: textHex,
    inkHeight,
  };
}

function isNoiseWord(word, imgW, imgH, minWordConf) {
  const txt = (word.text || '').trim();
  if (!txt) return true;
  const b = word.bbox;
  if (!b) return true;
  const bw = b.x1 - b.x0;
  const bh = b.y1 - b.y0;
  if (bw < 2 || bh < 3) return true;

  const conf = typeof word.confidence === 'number' ? word.confidence : 80;
  if (conf < minWordConf) return true;

  if (bh > imgH * 0.048 && txt.length <= 4 && conf < 88) return true;
  if (b.y0 > imgH * 0.945) return true;
  if (b.y0 > imgH * 0.89 && (!/[a-zA-Z]{2,}/.test(txt) || conf < 80)) return true;
  if (b.y1 < imgH * 0.048 && conf < 92) return true;

  const hasAlnum = /[a-zA-Z0-9]/.test(txt);
  if (!hasAlnum) {
    const allowedPunct = /^[&+\-/?!.,:()%]+$/.test(txt);
    if (!allowedPunct || (txt.length === 1 && !['&', '+', '-', '/', '?'].includes(txt) && conf < 88)) {
      return true;
    }
  }

  if (txt.length === 1 && !/[a-zA-Z0-9&?!]/.test(txt) && conf < 90) return true;
  if (txt.length <= 2 && !/^\d{1,2}$/.test(txt) && !/^[a-zA-Z]{2}$/.test(txt) && conf < 90) return true;
  if (/^[|[\]{}()<>~*^_=`\\©®™•@]+$/.test(txt)) return true;

  return false;
}

function extractCleanTextLines(ocrData, ctx, imgW, imgH, precision, filterNoise) {
  const minLineConf = precision === 'Tinggi' ? 18 : precision === 'Rendah' ? 48 : 30;
  const minWordConf = precision === 'Tinggi' ? 24 : precision === 'Rendah' ? 54 : 38;
  const rawLines = Array.isArray(ocrData?.lines) ? ocrData.lines : [];
  const segments = [];

  for (const line of rawLines) {
    if (!line || !line.bbox) continue;
    const words = Array.isArray(line.words) ? line.words : [];

    if (words.length > 0) {
      const keptWords = words
        .filter((w) => {
          if (!w || !w.bbox || !(w.text || '').trim()) return false;
          return filterNoise ? !isNoiseWord(w, imgW, imgH, minWordConf) : (w.confidence ?? 80) >= minLineConf;
        })
        .sort((a, b) => a.bbox.x0 - b.bbox.x0);

      if (keptWords.length === 0) continue;

      const groups = [];
      let current = [keptWords[0]];
      const lineH = Math.max(12, line.bbox.y1 - line.bbox.y0);

      for (let i = 1; i < keptWords.length; i++) {
        const prev = current[current.length - 1];
        const curr = keptWords[i];
        const gap = curr.bbox.x0 - prev.bbox.x1;

        const prevTxt = (prev.text || '').trim();
        const currTxt = (curr.text || '').trim();
        const prevIsTime = /^\d{1,2}[.:]\d{2}$/.test(prevTxt);

        // Saring ikon centang WhatsApp di sebelah jam (mis. "11.24" + "4" / "/" / "W")
        if (filterNoise && prevIsTime && currTxt.length <= 2) {
          continue;
        }

        if (gap > Math.max(lineH * 1.45, 28)) {
          groups.push(current);
          current = [curr];
        } else {
          current.push(curr);
        }
      }
      groups.push(current);

      for (const grp of groups) {
        const x0 = Math.min(...grp.map((w) => w.bbox.x0));
        const y0 = Math.min(...grp.map((w) => w.bbox.y0));
        const x1 = Math.max(...grp.map((w) => w.bbox.x1));
        const y1 = Math.max(...grp.map((w) => w.bbox.y1));

        let joined = grp
          .map((w) => w.text.trim())
          .join(' ')
          .replace(/\s+/g, ' ')
          .trim();

        if (filterNoise) {
          joined = joined
            .replace(/^[@©®○◯|[\]{}<>=*~_]+\s+/, '')
            .replace(/\s+[|[\]{}<>=*~_©®○◯]+$/, '')
            .replace(/\b(\d{1,2}[.:]\d{2})\s*[4VvYyWw/\\✓✔]+\b/g, '$1')
            .replace(/(\d{1,2}[.:]\d{2})\s+\S{1,2}$/, '$1')
            .trim();

          if (y0 > imgH * 0.88) {
            joined = joined
              .replace(/^[@©®○◯Q]+\s+/, '')
              .replace(/\s+[0-9©®○◯Q]{1,3}$/, '')
              .trim();
          }
        }

        if (!joined) continue;
        if (filterNoise && !/[a-zA-Z0-9]{1,}/.test(joined)) continue;
        if (filterNoise && joined.length <= 2 && !/^\d{1,2}$/.test(joined)) {
          const avgConf = grp.reduce((s, w) => s + (w.confidence ?? 0), 0) / grp.length;
          if (avgConf < 88) continue;
        }

        const colors = sampleBoxColors(ctx, imgW, imgH, { x0, y0, x1, y1 });
        segments.push({
          text: joined,
          bbox: { x0, y0, x1, y1 },
          textColor: colors.textColor,
          bgColor: colors.bgColor,
          inkHeight: colors.inkHeight,
        });
      }
    } else if (typeof line.text === 'string' && line.text.trim()) {
      const conf = typeof line.confidence === 'number' ? line.confidence : 80;
      if (conf < minLineConf) continue;
      const txt = line.text.trim();
      if (filterNoise && !/[a-zA-Z0-9]/.test(txt)) continue;
      const colors = sampleBoxColors(ctx, imgW, imgH, line.bbox);
      segments.push({
        text: txt,
        bbox: line.bbox,
        textColor: colors.textColor,
        bgColor: colors.bgColor,
        inkHeight: colors.inkHeight,
      });
    }
  }

  return segments;
}

function detectGraphicRegions(ctx, width, height, textBoxes, precision) {
  const cellSize = precision === 'Tinggi' ? 24 : precision === 'Rendah' ? 48 : 34;
  const varianceThreshold = precision === 'Tinggi' ? 20 : precision === 'Rendah' ? 36 : 26;

  const cols = Math.ceil(width / cellSize);
  const rows = Math.ceil(height / cellSize);
  const imgData = ctx.getImageData(0, 0, width, height).data;

  const samplePoints = [
    [4, Math.floor(height * 0.2)],
    [4, Math.floor(height * 0.5)],
    [width - 5, Math.floor(height * 0.35)],
  ];
  const baseRs = [];
  const baseGs = [];
  const baseBs = [];
  samplePoints.forEach(([sx, sy]) => {
    const i = (Math.min(height - 1, Math.max(0, sy)) * width + Math.min(width - 1, Math.max(0, sx))) * 4;
    baseRs.push(imgData[i]);
    baseGs.push(imgData[i + 1]);
    baseBs.push(imgData[i + 2]);
  });
  const baseR = medianChannel(baseRs);
  const baseG = medianChannel(baseGs);
  const baseB = medianChannel(baseBs);

  const overlapsText = (x0, y0, x1, y1) =>
    textBoxes.some(
      (tb) => x0 < tb.x1 + 4 && x1 > tb.x0 - 4 && y0 < tb.y1 + 4 && y1 > tb.y0 - 4
    );

  const active = Array.from({ length: rows }, () => new Uint8Array(cols));

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x0 = c * cellSize;
      const y0 = r * cellSize;
      const x1 = Math.min(width, x0 + cellSize);
      const y1 = Math.min(height, y0 + cellSize);

      if (overlapsText(x0, y0, x1, y1)) continue;

      let diffSum = 0;
      let count = 0;
      let minLum = 255;
      let maxLum = 0;

      for (let y = y0; y < y1; y += 3) {
        for (let x = x0; x < x1; x += 3) {
          const i = (y * width + x) * 4;
          const dr = Math.abs(imgData[i] - baseR);
          const dg = Math.abs(imgData[i + 1] - baseG);
          const db = Math.abs(imgData[i + 2] - baseB);
          const lum = 0.299 * imgData[i] + 0.587 * imgData[i + 1] + 0.114 * imgData[i + 2];
          if (lum < minLum) minLum = lum;
          if (lum > maxLum) maxLum = lum;
          diffSum += (dr + dg + db) / 3;
          count++;
        }
      }

      const avgDiff = count ? diffSum / count : 0;
      const contrastRange = maxLum - minLum;
      if (avgDiff > varianceThreshold || contrastRange > varianceThreshold * 2.5) {
        active[r][c] = 1;
      }
    }
  }

  const visited = Array.from({ length: rows }, () => new Uint8Array(cols));
  const regions = [];
  const dirs = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (!active[r][c] || visited[r][c]) continue;
      const queue = [[r, c]];
      visited[r][c] = 1;
      let minR = r;
      let maxR = r;
      let minC = c;
      let maxC = c;

      while (queue.length > 0) {
        const [cr, cc] = queue.shift();
        if (cr < minR) minR = cr;
        if (cr > maxR) maxR = cr;
        if (cc < minC) minC = cc;
        if (cc > maxC) maxC = cc;

        for (const [dr, dc] of dirs) {
          const nr = cr + dr;
          const nc = cc + dc;
          if (nr >= 0 && nr < rows && nc >= 0 && nc < cols && active[nr][nc] && !visited[nr][nc]) {
            visited[nr][nc] = 1;
            queue.push([nr, nc]);
          }
        }
      }

      const bx0 = minC * cellSize;
      const by0 = minR * cellSize;
      const bx1 = Math.min(width, (maxC + 1) * cellSize);
      const by1 = Math.min(height, (maxR + 1) * cellSize);
      const bw = bx1 - bx0;
      const bh = by1 - by0;

      if (bw >= 34 && bh >= 34) {
        const rs = [];
        const gs = [];
        const bs = [];
        for (let y = by0; y < by1; y += 6) {
          for (let x = bx0; x < bx1; x += 6) {
            const ci = (y * width + x) * 4;
            rs.push(imgData[ci]);
            gs.push(imgData[ci + 1]);
            bs.push(imgData[ci + 2]);
          }
        }
        regions.push({
          x0: bx0,
          y0: by0,
          x1: bx1,
          y1: by1,
          color: rgbToAlightArgb(medianChannel(rs), medianChannel(gs), medianChannel(bs)),
        });
      }
    }
  }

  return {
    sceneBgColor: rgbToAlightArgb(baseR, baseG, baseB),
    regions,
  };
}

function drawPreviewCanvas(imageObj, textLines, imageRegions, mode) {
  const maxW = 540;
  const scale = imageObj.width > maxW ? maxW / imageObj.width : 1;
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(imageObj.width * scale));
  canvas.height = Math.max(1, Math.round(imageObj.height * scale));
  canvas.className = 'w-full h-auto rounded-lg block';

  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  ctx.drawImage(imageObj, 0, 0, canvas.width, canvas.height);

  if (mode === 'gambar') {
    ctx.lineWidth = 1.5;
    imageRegions.forEach((reg) => {
      const x = reg.x0 * scale;
      const y = reg.y0 * scale;
      const w = (reg.x1 - reg.x0) * scale;
      const h = (reg.y1 - reg.y0) * scale;
      ctx.fillStyle = 'rgba(20, 184, 166, 0.12)';
      ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = '#14b8a6';
      ctx.strokeRect(x, y, w, h);
    });
  }

  if (mode !== 'gambar') {
    ctx.lineWidth = 2;
    textLines.forEach((line) => {
      const b = line.bbox;
      const x = b.x0 * scale;
      const y = b.y0 * scale;
      const w = (b.x1 - b.x0) * scale;
      const h = (b.y1 - b.y0) * scale;
      ctx.fillStyle = 'rgba(34, 197, 94, 0.18)';
      ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = '#22c55e';
      ctx.strokeRect(x, y, w, h);
    });
  }

  return canvas;
}

function buildAlightMotionXml(
  templateText,
  { textLines, imageRegions, sceneBgColor, sourceW, sourceH, fileName, fileMime, params }
) {
  const parser = new DOMParser();
  const baseDoc = parser.parseFromString(templateText, 'application/xml');
  if (baseDoc.querySelector('parsererror')) {
    throw new Error('File template.xml dasar tidak valid.');
  }

  const targetW = params.width;
  const targetH = params.height;
  const scaleX = targetW / Math.max(1, sourceW);
  const scaleY = targetH / Math.max(1, sourceH);

  // Alight Motion <text size="18"> pada <scale value="1,1"> menghasilkan tinggi huruf kapital ~12.6px per unit pada lebar kanvas 1080px
  const baseTextSize = 18;
  const amCapPxPerUnit = 12.6 * (targetW / 1080);

  const safeName = escapeXml(fileName || 'screenshot.png');
  const safeMime = escapeXml(fileMime || 'image/png');
  const mediaUri = 'content://media/external/images/media/1';

  const mediaNodes = [];
  const layers = [];

  if (params.mode !== 'teks') {
    mediaNodes.push(
      `  <media uri="${mediaUri}" filename="${safeName}" title="${safeName}" type="${safeMime}" width="${sourceW}" height="${sourceH}" />`
    );

    layers.push(
      `  <shape id="1001" label="Screenshot Asli (Ganti Media)" startTime="0" endTime="${params.durationMs}" fillType="media" fillImage="${mediaUri}" mediaFillMode="fill" s=".rect">\n` +
        `    <transform>\n` +
        `      <location value="${(targetW / 2).toFixed(6)},${(targetH / 2).toFixed(6)},0.000000" />\n` +
        `      <scale value="1.000000,1.000000" />\n` +
        `    </transform>\n` +
        `    <property name="size" type="vec2" value="${(targetW / 2).toFixed(6)},${(targetH / 2).toFixed(6)}" />\n` +
        `  </shape>`
    );

    if (params.mode === 'gambar') {
      const sortedRegions = [...imageRegions]
        .sort((a, b) => (b.x1 - b.x0) * (b.y1 - b.y0) - (a.x1 - a.x0) * (a.y1 - a.y0))
        .slice(0, 24);

      sortedRegions.forEach((reg, idx) => {
        const rw = Math.max(12, (reg.x1 - reg.x0) * scaleX);
        const rh = Math.max(12, (reg.y1 - reg.y0) * scaleY);
        const cx = ((reg.x0 + reg.x1) / 2) * scaleX;
        const cy = ((reg.y0 + reg.y1) / 2) * scaleY;
        layers.push(
          `  <shape id="${2000 + idx}" label="Bagian Gambar #${idx + 1}" startTime="0" endTime="${params.durationMs}" fillType="color" s=".roundrect">\n` +
            `    <transform>\n` +
            `      <location value="${cx.toFixed(6)},${cy.toFixed(6)},0.000000" />\n` +
            `      <scale value="1.000000,1.000000" />\n` +
            `    </transform>\n` +
            `    <fillColor value="${reg.color}" />\n` +
            `    <property name="size" type="vec2" value="${(rw / 2).toFixed(6)},${(rh / 2).toFixed(6)}" />\n` +
            `    <property name="cornerRadius" type="float" value="12.000000" />\n` +
            `  </shape>`
        );
      });
    }
  }

  if (params.mode !== 'gambar') {
    const activeLines =
      textLines.length > 0
        ? textLines
        : [
            {
              text: 'TEXT_PLACEHOLDER',
              bbox: {
                x0: sourceW * 0.15,
                y0: sourceH * 0.45,
                x1: sourceW * 0.85,
                y1: sourceH * 0.55,
              },
              textColor: '#ffffffff',
              bgColor: '#ff202c33',
              inkHeight: sourceH * 0.04,
            },
          ];

    if (params.mode === 'teks-gambar' && params.includeTextPatches && textLines.length > 0) {
      activeLines.forEach((line, idx) => {
        const b = line.bbox;
        const pw = Math.max(24, (b.x1 - b.x0) * scaleX + 14);
        const ph = Math.max(16, (b.y1 - b.y0) * scaleY + 10);
        const cx = ((b.x0 + b.x1) / 2) * scaleX;
        const cy = ((b.y0 + b.y1) / 2) * scaleY;
        const cleanLabel = escapeXml((line.text || `Patch #${idx + 1}`).replace(/\s+/g, ' ').slice(0, 22));
        layers.push(
          `  <shape id="${4000 + idx}" label="Patch: ${cleanLabel}" startTime="0" endTime="${params.durationMs}" fillType="color" s=".roundrect">\n` +
            `    <transform>\n` +
            `      <location value="${cx.toFixed(6)},${cy.toFixed(6)},0.000000" />\n` +
            `      <scale value="1.000000,1.000000" />\n` +
            `    </transform>\n` +
            `    <fillColor value="${line.bgColor || sceneBgColor || '#ff121216'}" />\n` +
            `    <property name="size" type="vec2" value="${(pw / 2).toFixed(6)},${(ph / 2).toFixed(6)}" />\n` +
            `    <property name="cornerRadius" type="float" value="8.000000" />\n` +
            `  </shape>`
        );
      });
    }

    activeLines.forEach((line, idx) => {
      const b = line.bbox;
      const boxW = Math.max(28, (b.x1 - b.x0) * scaleX);
      const boxH = Math.max(14, (b.y1 - b.y0) * scaleY);
      const scaledInk = (line.inkHeight || boxH * 0.72) * scaleY;
      const desiredCapPx = Math.max(11, Math.min(boxH * 0.88, scaledInk * 1.05)) * params.fontScale;

      const layerScale = Math.max(0.06, Math.min(1.8, desiredCapPx / (baseTextSize * amCapPxPerUnit)));
      const desiredWrapPx = Math.min(
        targetW * 0.94,
        Math.max(boxW * 1.45, boxW + 84)
      );
      const wrapW = Math.max(120, Math.round(desiredWrapPx / layerScale));
      const leftEdgeX = b.x0 * scaleX;
      const locX = Math.max(
        desiredWrapPx / 2,
        Math.min(targetW - desiredWrapPx / 2, leftEdgeX + desiredWrapPx / 2)
      );
      const locY = ((b.y0 + b.y1) / 2) * scaleY;

      const idAttr = idx === 0 ? 'text-placeholder' : String(3000 + idx);
      const cleanLabel = escapeXml((line.text || `Teks #${idx + 1}`).replace(/\s+/g, ' ').slice(0, 28));

      layers.push(
        `  <text id="${idAttr}" label="${cleanLabel}" startTime="0" endTime="${params.durationMs}" fillType="color" mediaFillMode="fill" size="${baseTextSize.toFixed(
          6
        )}" font="googlefonts?name=${escapeXml(params.font)}&amp;weight=500" wrapWidth="${wrapW}" align="left">\n` +
          `    <transform>\n` +
          `      <location value="${locX.toFixed(6)},${locY.toFixed(6)},0.000000" />\n` +
          `      <scale value="${layerScale.toFixed(6)},${layerScale.toFixed(6)}" />\n` +
          `    </transform>\n` +
          `    <fillColor value="${line.textColor || '#ffffffff'}" />\n` +
          `    <content>${escapeXml(line.text)}</content>\n` +
          `  </text>`
      );
    });
  }

  const xmlBody = [...mediaNodes, ...layers].join('\n');
  const xmlString =
    `<?xml version="1.0" encoding="utf-8"?>\n` +
    `<scene title="Trove Screenshot XML" width="${targetW}" height="${targetH}" exportWidth="${targetW}" exportHeight="${targetH}" precompose="dynamicResolution" bgcolor="${
      sceneBgColor || '#ff121216'
    }" totalTime="${params.durationMs}" fps="${params.fps}">\n` +
    `${xmlBody}\n` +
    `</scene>\n`;

  const checkDoc = parser.parseFromString(xmlString, 'application/xml');
  if (checkDoc.querySelector('parsererror')) {
    throw new Error('XML yang dihasilkan gagal melewati validasi struktur.');
  }
  return xmlString;
}

/**
 * Handler khusus untuk Tool Screenshot -> XML (Alight Motion).
 */
export function renderScreenshotXmlTool({ headerCard, showToast }) {
  const wrap = document.createElement('div');
  wrap.className = 'flex flex-col gap-5';

  let selectedFile = null;
  let loadedImage = null;
  let cachedTemplate = null;

  const form = document.createElement('form');
  form.className = 'flex flex-col gap-4';
  form.noValidate = true;

  const fileGroup = document.createElement('div');
  fileGroup.className = 'flex flex-col gap-1.5';

  const fileLabel = document.createElement('span');
  fileLabel.className = 'text-xs font-extrabold text-[var(--text-secondary)]';
  fileLabel.textContent = '1. Pilih Screenshot';

  const fileInput = document.createElement('input');
  fileInput.id = 'ss-xml-file';
  fileInput.type = 'file';
  fileInput.accept = 'image/png,image/jpeg,image/webp';
  fileInput.className = 'sr-only';

  const dropzone = document.createElement('button');
  dropzone.type = 'button';
  dropzone.className =
    'w-full rounded-2xl border-2 border-dashed border-[var(--border-ink)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-surface-muted)] p-5 text-center flex flex-col items-center gap-2 transition-colors cursor-pointer';

  const upIcon = document.createElement('div');
  upIcon.className = 'trove-icon-square accent-coral !w-11 !h-11';
  upIcon.appendChild(createIcon('upload', 20));

  const upTitle = document.createElement('p');
  upTitle.className = 'text-sm font-extrabold text-[var(--text-primary)]';
  upTitle.textContent = 'Ketuk untuk pilih atau seret screenshot ke sini';

  const upSub = document.createElement('p');
  upSub.className = 'text-xs font-semibold text-[var(--text-secondary)]';
  upSub.textContent = 'PNG, JPG, WebP, maks 25 MB · Pengaturan otomatis siap pakai';

  const thumb = document.createElement('img');
  thumb.className = 'hidden mt-2 max-h-40 rounded-xl border-2 border-[var(--border-ink)] object-contain';
  thumb.alt = 'Pratinjau screenshot terpilih';

  dropzone.append(upIcon, upTitle, upSub, thumb);
  fileGroup.append(fileLabel, fileInput, dropzone);

  const quickGrid = document.createElement('div');
  quickGrid.className = 'grid grid-cols-2 sm:grid-cols-4 gap-3';

  const fieldCls =
    'min-h-[42px] px-3 rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-canvas)] text-xs sm:text-sm font-bold text-[var(--text-primary)] shadow-[2px_2px_0_0_var(--shadow-ink)] focus:outline-none focus:ring-2 focus:ring-[var(--pop-yellow)]';

  const addParam = (id, lblText, el) => {
    const g = document.createElement('div');
    g.className = 'flex flex-col gap-1';
    const l = document.createElement('label');
    l.htmlFor = id;
    l.className = 'text-[11px] sm:text-xs font-extrabold text-[var(--text-secondary)]';
    l.textContent = lblText;
    if (!el.classList.contains('trove-dropdown')) {
      el.id = id;
    }
    g.append(l, el);
    return g;
  };

  const ddTriggerCls =
    '!min-h-[42px] !px-3 !bg-[var(--bg-canvas)] !text-xs sm:!text-sm';

  const modeSelect = createDropdown({
    id: 'ss-mode',
    ariaLabel: 'Mode',
    value: 'teks-gambar',
    triggerClassName: ddTriggerCls,
    menuMinWidthClass: 'min-w-[180px]',
    options: [
      { value: 'teks-gambar', label: 'Teks + gambar' },
      { value: 'teks', label: 'Teks saja' },
      { value: 'gambar', label: 'Gambar saja' },
    ],
  });

  const fontSelect = createDropdown({
    id: 'ss-font',
    ariaLabel: 'Font teks',
    value: 'Roboto',
    triggerClassName: ddTriggerCls,
    menuAlign: 'right',
    menuMinWidthClass: 'min-w-[170px]',
    options: ['Roboto', 'Montserrat', 'Poppins', 'Inter', 'Open Sans'].map((f) => ({
      value: f,
      label: f,
    })),
  });

  const canvasSelect = createDropdown({
    id: 'ss-canvas',
    ariaLabel: 'Kanvas',
    value: 'auto',
    triggerClassName: ddTriggerCls,
    menuMinWidthClass: 'min-w-[195px]',
    options: [
      { value: 'auto', label: 'Otomatis (asli)' },
      { value: '1080x1920', label: '1080 × 1920 (9:16)' },
      { value: '1080x1080', label: '1080 × 1080 (1:1)' },
      { value: '1920x1080', label: '1920 × 1080 (16:9)' },
    ],
  });

  const precisionSelect = createDropdown({
    id: 'ss-precision',
    ariaLabel: 'Ketelitian',
    value: 'Normal',
    triggerClassName: ddTriggerCls,
    menuAlign: 'right',
    menuMinWidthClass: 'min-w-[150px]',
    options: [
      { value: 'Normal', label: 'Normal' },
      { value: 'Tinggi', label: 'Tinggi' },
      { value: 'Rendah', label: 'Rendah' },
    ],
  });

  quickGrid.append(
    addParam('ss-mode', 'Mode', modeSelect),
    addParam('ss-font', 'Font teks', fontSelect),
    addParam('ss-canvas', 'Kanvas', canvasSelect),
    addParam('ss-precision', 'Ketelitian', precisionSelect)
  );

  const advDetails = document.createElement('details');
  advDetails.className =
    'rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-surface-muted)] overflow-visible';

  const advSum = document.createElement('summary');
  advSum.className =
    'flex items-center justify-between gap-2 px-4 py-2.5 cursor-pointer font-bold text-xs select-none list-none rounded-xl hover:bg-[var(--bg-surface)] transition-colors';
  advSum.textContent = 'Opsi Lanjutan (Skala Font, FPS, Durasi, Patch Teks)';
  advSum.appendChild(createIcon('chevronDown', 15));

  const advBody = document.createElement('div');
  advBody.className =
    'border-t-2 border-[var(--border-ink)] p-3.5 rounded-b-xl bg-[var(--bg-surface)] flex flex-col gap-3';

  const advGrid = document.createElement('div');
  advGrid.className = 'grid grid-cols-2 sm:grid-cols-4 gap-3';

  const scaleInput = document.createElement('input');
  scaleInput.type = 'number';
  scaleInput.step = '0.1';
  scaleInput.min = '0.4';
  scaleInput.max = '4';
  scaleInput.value = '1';
  scaleInput.className = fieldCls;

  const fpsSelect = createDropdown({
    id: 'ss-fps',
    ariaLabel: 'FPS',
    value: '30',
    triggerClassName: ddTriggerCls,
    menuAlign: 'right',
    options: ['30', '60', '24'].map((v) => ({ value: v, label: `${v} FPS` })),
  });

  const durationInput = document.createElement('input');
  durationInput.type = 'number';
  durationInput.min = '500';
  durationInput.max = '60000';
  durationInput.step = '500';
  durationInput.value = '2000';
  durationInput.className = fieldCls;

  const langSelect = createDropdown({
    id: 'ss-lang',
    ariaLabel: 'Bahasa OCR',
    value: 'ind+eng',
    triggerClassName: ddTriggerCls,
    menuAlign: 'right',
    menuMinWidthClass: 'min-w-[190px]',
    options: [
      { value: 'ind+eng', label: 'Indonesia + Inggris' },
      { value: 'ind', label: 'Indonesia' },
      { value: 'eng', label: 'Inggris' },
    ],
  });

  advGrid.append(
    addParam('ss-scale', 'Skala ukuran teks', scaleInput),
    addParam('ss-fps', 'FPS', fpsSelect),
    addParam('ss-duration', 'Durasi (ms)', durationInput),
    addParam('ss-lang', 'Bahasa OCR', langSelect)
  );

  const togglesRow = document.createElement('div');
  togglesRow.className = 'flex flex-col sm:flex-row gap-3 pt-1';

  const makeCheck = (id, label, checked = true) => {
    const lbl = document.createElement('label');
    lbl.htmlFor = id;
    lbl.className = 'inline-flex items-center gap-2 text-xs font-bold text-[var(--text-primary)] cursor-pointer select-none';
    const cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.id = id;
    cb.checked = checked;
    cb.className = 'w-4 h-4 accent-[var(--pop-coral)] cursor-pointer';
    const span = document.createElement('span');
    span.textContent = label;
    lbl.append(cb, span);
    return { lbl, cb };
  };

  const patchOpt = makeCheck('ss-patch', 'Tutup teks asli dengan warna bubble (Patch)', true);
  const noiseOpt = makeCheck('ss-noise', 'Saring otomatis ikon, stiker, & bar navigasi', true);
  togglesRow.append(patchOpt.lbl, noiseOpt.lbl);

  advBody.append(advGrid, togglesRow);
  advDetails.append(advSum, advBody);

  const submitBtn = document.createElement('button');
  submitBtn.type = 'submit';
  submitBtn.className = 'trove-btn trove-btn-primary w-full justify-center min-h-[48px] text-base';
  submitBtn.appendChild(createIcon('sparkles', 18));
  const subTxt = document.createElement('span');
  subTxt.textContent = 'Buat XML';
  submitBtn.appendChild(subTxt);

  const guide = document.createElement('details');
  guide.open = true;
  guide.className = 'trove-surface rounded-2xl overflow-hidden';

  const gSum = document.createElement('summary');
  gSum.className =
    'flex items-center justify-between gap-2 px-4 py-3 cursor-pointer font-extrabold text-xs sm:text-sm select-none list-none hover:bg-[var(--bg-surface)] transition-colors';
  const gLeft = document.createElement('span');
  gLeft.className = 'inline-flex items-center gap-2';
  gLeft.appendChild(createIcon('fileCode', 16));
  const gLbl = document.createElement('span');
  gLbl.textContent = 'CARA PEMAKAIAN';
  gLeft.appendChild(gLbl);
  gSum.append(gLeft, createIcon('chevronDown', 16));

  const gBody = document.createElement('div');
  gBody.className = 'border-t-2 border-[var(--border-ink)] p-4 sm:p-5 bg-[var(--bg-surface)] flex flex-col gap-3';

  const introNote = document.createElement('p');
  introNote.className = 'text-xs sm:text-sm font-semibold text-[var(--text-secondary)] leading-relaxed';
  introNote.textContent =
    'File .xml tidak menyimpan gambar secara langsung. Setelah impor .xml ke Alight Motion, ikuti langkah berikut agar latar, stiker, dan teks tampil rapi:';

  const stepsList = document.createElement('ol');
  stepsList.className = 'list-decimal list-inside flex flex-col gap-2 text-xs sm:text-sm text-[var(--text-primary)] leading-relaxed';

  const tutorialSteps = [
    {
      title: 'Unduh & Impor File .xml:',
      desc: 'Klik Unduh XML, lalu buka atau bagikan file .xml tersebut ke aplikasi Alight Motion.',
    },
    {
      title: 'Pilih Layer Terbawah di Timeline:',
      desc: 'Buka proyek hasil impor, geser timeline ke paling bawah, lalu ketuk layer "Screenshot Asli (Ganti Media)".',
    },
    {
      title: 'Ganti Media dengan Screenshot Asli:',
      desc: 'Buka menu Color & Fill → pilih Ganti media → pilih screenshot asli dari galeri agar stiker, bubble, dan latar muncul.',
    },
    {
      title: 'Sunting Teks atau Tambah Animasi:',
      desc: 'Setiap baris teks sudah terpisah sesuai posisi dan ukuran aslinya. Ketuk layer teks mana saja jika ingin mengubah isi atau memberi animasi.',
    },
  ];

  tutorialSteps.forEach((st) => {
    const li = document.createElement('li');
    li.className = 'font-medium text-[var(--text-secondary)]';
    const strong = document.createElement('strong');
    strong.className = 'font-extrabold text-[var(--text-primary)]';
    strong.textContent = `${st.title} `;
    li.append(strong, document.createTextNode(st.desc));
    stepsList.appendChild(li);
  });

  gBody.append(introNote, stepsList);
  guide.append(gSum, gBody);

  form.append(
    fileGroup,
    quickGrid,
    advDetails,
    submitBtn,
    createSourceBar('Diproses lokal di browser · Tesseract.js OCR + Analisis Kanvas')
  );
  headerCard.appendChild(form);

  const resultArea = document.createElement('div');
  wrap.append(resultArea, guide);

  let activeBlobUrl = null;
  const revokeBlob = () => {
    if (activeBlobUrl) {
      URL.revokeObjectURL(activeBlobUrl);
      activeBlobUrl = null;
    }
  };

  const loadTemplate = async () => {
    if (cachedTemplate) return cachedTemplate;
    const res = await fetch('/template.xml');
    if (!res.ok) throw new Error('Gagal memuat file template.xml.');
    cachedTemplate = await res.text();
    return cachedTemplate;
  };

  const createProgressCard = () => {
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
    title.textContent = 'Menganalisis screenshot & membuat XML...';
    const sub = document.createElement('p');
    sub.className = 'text-xs sm:text-sm text-[var(--text-secondary)]';
    sub.textContent = 'Menyiapkan engine OCR dan pemotongan layer.';
    textWrap.append(title, sub);
    row.append(iconSq, textWrap);

    const track = document.createElement('div');
    track.className =
      'w-full h-3 rounded-full border-2 border-[var(--border-ink)] bg-[var(--bg-surface-muted)] overflow-hidden';
    const fill = document.createElement('div');
    fill.className = 'h-full bg-[var(--pop-yellow)] transition-all duration-150';
    fill.style.width = '10%';
    track.appendChild(fill);

    box.append(row, track);
    return {
      box,
      update(msg, pct) {
        if (msg) sub.textContent = `${msg} (${pct}%)`;
        fill.style.width = `${Math.max(10, Math.min(100, pct))}%`;
      },
    };
  };

  const runProcess = async () => {
    if (!selectedFile || !loadedImage) {
      revokeBlob();
      resultArea.innerHTML = '';
      resultArea.appendChild(
        createInfoErrorBox('Silakan pilih file screenshot terlebih dahulu.')
      );
      return;
    }

    submitBtn.disabled = true;
    subTxt.textContent = 'Memproses...';
    revokeBlob();
    resultArea.innerHTML = '';
    const progress = createProgressCard();
    resultArea.appendChild(progress.box);

    try {
      const mode = modeSelect.value;
      const precision = precisionSelect.value;
      const font = fontSelect.value;
      const fontScale = Math.min(4, Math.max(0.4, Number(scaleInput.value) || 1));
      const fps = Number(fpsSelect.value) || 30;
      const durationMs = Math.min(60000, Math.max(500, Number(durationInput.value) || 2000));
      const lang = langSelect.value || 'ind+eng';
      const includeTextPatches = patchOpt.cb.checked;
      const filterNoise = noiseOpt.cb.checked;

      let targetW = loadedImage.width;
      let targetH = loadedImage.height;
      if (canvasSelect.value === '1080x1920') {
        targetW = 1080;
        targetH = 1920;
      } else if (canvasSelect.value === '1080x1080') {
        targetW = 1080;
        targetH = 1080;
      } else if (canvasSelect.value === '1920x1080') {
        targetW = 1920;
        targetH = 1080;
      }

      const params = {
        mode,
        precision,
        font,
        fontScale,
        width: targetW,
        height: targetH,
        fps,
        durationMs,
        includeTextPatches,
      };

      const analysisCanvas = document.createElement('canvas');
      analysisCanvas.width = loadedImage.width;
      analysisCanvas.height = loadedImage.height;
      const ctx = analysisCanvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) throw new Error('Canvas 2D tidak didukung browser.');
      ctx.drawImage(loadedImage.img, 0, 0, loadedImage.width, loadedImage.height);

      const templateText = await loadTemplate();

      let textLines = [];
      if (mode !== 'gambar') {
        const Tesseract = await ensureTesseract();
        const ocrRes = await Tesseract.recognize(selectedFile, lang, {
          logger: (m) => {
            if (m && typeof m.progress === 'number') {
              const pct = Math.round(m.progress * 100);
              const stageMap = {
                'loading tesseract core': 'Memuat mesin OCR',
                'initializing tesseract': 'Menginisialisasi OCR',
                'loading language traineddata': 'Mengunduh data bahasa',
                'initializing api': 'Menyiapkan pembacaan teks',
                'recognizing text': 'Mendeteksi baris teks',
              };
              progress.update(stageMap[m.status] || m.status || 'Memproses OCR', pct);
            }
          },
        });

        textLines = extractCleanTextLines(
          ocrRes?.data,
          ctx,
          loadedImage.width,
          loadedImage.height,
          precision,
          filterNoise
        );
      } else {
        progress.update('Menganalisis bagian gambar', 75);
      }

      let sceneBgColor = '#ff121216';
      let imageRegions = [];
      if (mode !== 'teks') {
        progress.update('Memetakan bagian gambar', 92);
        const seg = detectGraphicRegions(
          ctx,
          loadedImage.width,
          loadedImage.height,
          textLines.map((t) => t.bbox),
          precision
        );
        sceneBgColor = seg.sceneBgColor;
        imageRegions = seg.regions;
      }

      let xmlString = buildAlightMotionXml(templateText, {
        textLines,
        imageRegions,
        sceneBgColor,
        sourceW: loadedImage.width,
        sourceH: loadedImage.height,
        fileName: selectedFile.name,
        fileMime: selectedFile.type,
        params,
      });

      resultArea.innerHTML = '';
      const card = document.createElement('div');
      card.className = 'trove-surface rounded-2xl p-5 sm:p-6 trove-fade-in flex flex-col gap-5';

      const previewWrap = document.createElement('div');
      previewWrap.className =
        'rounded-xl border-2 border-[var(--border-ink)] bg-[#0f0f12] p-2.5 overflow-hidden max-w-md mx-auto w-full';
      previewWrap.appendChild(
        drawPreviewCanvas(loadedImage.img, textLines, imageRegions, mode)
      );

      const statsText = document.createElement('p');
      statsText.className =
        'text-center text-xs sm:text-sm font-extrabold text-[var(--text-secondary)] tabular-nums';
      const parts = [];
      if (mode === 'gambar') parts.push(`${imageRegions.length} bagian gambar`);
      else if (mode === 'teks-gambar') parts.push('1 layer media latar');
      if (mode !== 'gambar') parts.push(`${textLines.length} baris teks bersih`);
      statsText.textContent = parts.join(', ');

      card.append(previewWrap, statsText);

      const actionRow = document.createElement('div');
      actionRow.className = 'flex flex-col sm:flex-row items-stretch sm:items-center gap-3';

      const baseName = (selectedFile.name || 'screenshot').replace(/\.[^.]+$/, '');
      const dlBtn = document.createElement('a');
      dlBtn.download = `${baseName}-alightmotion.xml`;
      dlBtn.className = 'trove-btn trove-btn-primary flex-1 justify-center min-h-[48px]';
      dlBtn.appendChild(createIcon('download', 18));
      const dlTxt = document.createElement('span');
      dlTxt.textContent = 'Unduh XML';
      dlBtn.appendChild(dlTxt);

      const copyBtn = document.createElement('button');
      copyBtn.type = 'button';
      copyBtn.className = 'trove-btn trove-btn-secondary justify-center min-h-[48px]';
      copyBtn.appendChild(createIcon('copy', 18));
      const cTxt = document.createElement('span');
      cTxt.textContent = 'Salin XML';
      copyBtn.appendChild(cTxt);
      copyBtn.addEventListener('click', async () => {
        try {
          await navigator.clipboard.writeText(xmlOutput.value);
          showToast('Kode XML disalin ke clipboard');
        } catch {
          showToast('Gagal menyalin XML');
        }
      });

      actionRow.append(dlBtn, copyBtn);

      const xmlOutput = document.createElement('textarea');
      xmlOutput.readOnly = true;
      xmlOutput.rows = 10;
      xmlOutput.className =
        'w-full p-3.5 rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-canvas)] font-mono text-xs leading-relaxed text-[var(--text-primary)] resize-y focus:outline-none';

      const syncXmlBlob = (newXml) => {
        xmlString = newXml;
        xmlOutput.value = xmlString;
        revokeBlob();
        const blob = new Blob([xmlString], { type: 'application/xml;charset=utf-8' });
        activeBlobUrl = URL.createObjectURL(blob);
        dlBtn.href = activeBlobUrl;
      };

      syncXmlBlob(xmlString);
      card.appendChild(actionRow);

      if (mode !== 'gambar' && textLines.length > 0) {
        const editDetails = document.createElement('details');
        editDetails.className =
          'rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-surface-muted)] overflow-hidden';

        const eSum = document.createElement('summary');
        eSum.className =
          'flex items-center justify-between gap-2 px-4 py-3 cursor-pointer font-bold text-xs sm:text-sm select-none list-none hover:bg-[var(--bg-surface)] transition-colors';
        eSum.textContent = `Sunting atau Hapus Baris Teks (${textLines.length} baris)`;
        eSum.appendChild(createIcon('chevronDown', 16));

        const eBody = document.createElement('div');
        eBody.className =
          'border-t-2 border-[var(--border-ink)] p-4 bg-[var(--bg-surface)] flex flex-col gap-2.5 max-h-72 overflow-y-auto';

        const rebuildFromLines = () => {
          try {
            syncXmlBlob(
              buildAlightMotionXml(templateText, {
                textLines,
                imageRegions,
                sceneBgColor,
                sourceW: loadedImage.width,
                sourceH: loadedImage.height,
                fileName: selectedFile.name,
                fileMime: selectedFile.type,
                params,
              })
            );
          } catch {
            // abaikan error sementara
          }
        };

        textLines.forEach((line, idx) => {
          const row = document.createElement('div');
          row.className = 'flex items-center gap-2';
          const num = document.createElement('span');
          num.className =
            'text-xs font-mono font-bold text-[var(--text-muted)] w-6 shrink-0 tabular-nums';
          num.textContent = `#${idx + 1}`;
          const inp = document.createElement('input');
          inp.type = 'text';
          inp.value = line.text;
          inp.className =
            'flex-1 min-w-0 px-3 py-2 rounded-lg border-2 border-[var(--border-ink)] bg-[var(--bg-canvas)] text-xs sm:text-sm font-medium text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--pop-yellow)]';
          inp.addEventListener('input', () => {
            line.text = inp.value;
            rebuildFromLines();
          });
          const delRowBtn = document.createElement('button');
          delRowBtn.type = 'button';
          delRowBtn.title = 'Hapus baris ini';
          delRowBtn.className =
            'px-2.5 py-2 rounded-lg border-2 border-[var(--border-ink)] bg-[var(--bg-surface-muted)] hover:bg-[var(--pop-coral)] hover:text-white text-xs font-extrabold cursor-pointer transition-colors';
          delRowBtn.textContent = '×';
          delRowBtn.addEventListener('click', () => {
            const targetIdx = textLines.indexOf(line);
            if (targetIdx !== -1) {
              textLines.splice(targetIdx, 1);
              row.remove();
              rebuildFromLines();
              showToast('Baris teks dihapus dari XML');
            }
          });
          row.append(num, inp, delRowBtn);
          eBody.appendChild(row);
        });

        editDetails.append(eSum, eBody);
        card.appendChild(editDetails);
      }

      const codeDetails = document.createElement('details');
      codeDetails.className =
        'rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-surface-muted)] overflow-hidden';
      const cSum = document.createElement('summary');
      cSum.className =
        'flex items-center justify-between gap-2 px-4 py-3 cursor-pointer font-bold text-xs sm:text-sm select-none list-none hover:bg-[var(--bg-surface)] transition-colors';
      const cLeft = document.createElement('span');
      cLeft.className = 'inline-flex items-center gap-2';
      cLeft.appendChild(createIcon('code', 16));
      const cLbl = document.createElement('span');
      cLbl.textContent = 'Lihat Kode XML Alight Motion';
      cLeft.appendChild(cLbl);
      cSum.append(cLeft, createIcon('chevronDown', 16));

      const cBody = document.createElement('div');
      cBody.className = 'border-t-2 border-[var(--border-ink)] p-4 bg-[var(--bg-surface)]';
      cBody.appendChild(xmlOutput);
      codeDetails.append(cSum, cBody);

      card.appendChild(codeDetails);
      resultArea.appendChild(card);
    } catch (err) {
      revokeBlob();
      resultArea.innerHTML = '';
      resultArea.appendChild(
        createInfoErrorBox(
          err instanceof Error ? err.message : 'Gagal membuat file XML dari screenshot.'
        )
      );
    } finally {
      submitBtn.disabled = false;
      subTxt.textContent = 'Buat XML';
    }
  };

  const handleFile = async (file) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      resultArea.innerHTML = '';
      resultArea.appendChild(
        createInfoErrorBox('Format file tidak didukung. Pilih gambar PNG, JPG, atau WebP.')
      );
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      resultArea.innerHTML = '';
      resultArea.appendChild(
        createInfoErrorBox('Ukuran file melebihi batas 25 MB. Pilih screenshot yang lebih kecil.')
      );
      return;
    }

    try {
      const info = await readImageFile(file);
      selectedFile = file;
      loadedImage = info;
      upTitle.textContent = file.name;
      upSub.textContent = `${info.width} × ${info.height} px · ${formatHumanFileSize(file.size)}`;
      thumb.src = info.dataUrl;
      thumb.classList.remove('hidden');
      resultArea.innerHTML = '';
    } catch (err) {
      resultArea.innerHTML = '';
      resultArea.appendChild(
        createInfoErrorBox(err instanceof Error ? err.message : 'Gagal membaca screenshot.')
      );
    }
  };

  dropzone.addEventListener('click', () => fileInput.click());
  fileInput.addEventListener('change', () => {
    const f = fileInput.files?.[0];
    if (f) handleFile(f);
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
    if (f) handleFile(f);
  });

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    runProcess();
  });

  return wrap;
}
