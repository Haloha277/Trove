import { createIcon } from '../icons.js';
import { buildTimedLinesFromPlain, findActiveLyricIndex, parseLrc } from '../ytplay/lyrics.js';
import {
  buildProxiedAudioUrl,
  inspectAudioFileMetadata,
  loadCorsSafeImage,
  pickSupportedRecorderMime,
  searchSongsCatalog,
  resolveSongLyricsAndCovers,
} from './windows-quotes-media.js';

const YT_IFRAME_API_SRC = 'https://www.youtube.com/iframe_api';

const ASPECT_PRESETS = {
  '10:7': { id: '10:7', width: 1200, height: 840, label: 'Klasik 10:7' },
  '9:16': { id: '9:16', width: 1080, height: 1920, label: 'Video 9:16' },
  '1:1': { id: '1:1', width: 1080, height: 1080, label: 'Persegi 1:1' },
  '16:9': { id: '16:9', width: 1280, height: 720, label: 'Lanskap 16:9' },
};

const FONT_STACKS = {
  Arial: 'Arial, "Plus Jakarta Sans", Helvetica, sans-serif',
  Impact: 'Impact, "Anton", "Arial Black", sans-serif',
  Serif: 'Georgia, "Times New Roman", Times, serif',
  Jakarta: '"Plus Jakarta Sans", Inter, system-ui, sans-serif',
};

/**
 * Menggambar kapsul / segmen 3D halus berisi volume & rim shadow untuk karakter stickman.
 */
function drawCapsuleLimb(ctx, x1, y1, x2, y2, radius) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy) || 1;
  const nx = (-dy / len) * radius;
  const ny = (dx / len) * radius;

  const grad = ctx.createLinearGradient(x1 + nx, y1 + ny, x1 - nx, y1 - ny);
  grad.addColorStop(0, '#f7f9ff');
  grad.addColorStop(0.28, '#e1e7f7');
  grad.addColorStop(0.68, '#b4bedb');
  grad.addColorStop(1, '#6e789c');

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.lineWidth = radius * 2;
  ctx.strokeStyle = grad;
  ctx.stroke();

  ctx.lineWidth = 1.6;
  ctx.strokeStyle = 'rgba(62, 70, 102, 0.36)';
  ctx.beginPath();
  ctx.moveTo(x1 + nx * 0.94, y1 + ny * 0.94);
  ctx.lineTo(x2 + nx * 0.94, y2 + ny * 0.94);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(x1 - nx * 0.94, y1 - ny * 0.94);
  ctx.lineTo(x2 - nx * 0.94, y2 - ny * 0.94);
  ctx.stroke();
  ctx.restore();
}

/**
 * Karakter stickman 3D bervolume penuh (clay-3D figurine) sedang shrug.
 */
function drawShrugStickman3D(ctx, cx, cy, scale = 1) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  const floorShadow = ctx.createRadialGradient(0, 198, 8, 0, 198, 96);
  floorShadow.addColorStop(0, 'rgba(32, 39, 70, 0.34)');
  floorShadow.addColorStop(0.55, 'rgba(32, 39, 70, 0.14)');
  floorShadow.addColorStop(1, 'rgba(32, 39, 70, 0)');
  ctx.fillStyle = floorShadow;
  ctx.beginPath();
  ctx.ellipse(0, 198, 96, 23, 0, 0, Math.PI * 2);
  ctx.fill();

  drawCapsuleLimb(ctx, -24, 72, -32, 178, 21);
  drawCapsuleLimb(ctx, 24, 72, 32, 178, 21);

  const drawFoot = (fx, fy, angle) => {
    ctx.save();
    ctx.translate(fx, fy);
    ctx.rotate(angle);
    const fGrad = ctx.createRadialGradient(-7, -7, 3, 0, 0, 32);
    fGrad.addColorStop(0, '#ffffff');
    fGrad.addColorStop(0.32, '#e2e7f7');
    fGrad.addColorStop(0.7, '#b2bcd9');
    fGrad.addColorStop(1, '#6c7699');
    ctx.fillStyle = fGrad;
    ctx.beginPath();
    ctx.ellipse(0, 0, 30, 15, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = 'rgba(62, 70, 102, 0.42)';
    ctx.stroke();
    ctx.restore();
  };
  drawFoot(-42, 185, -0.14);
  drawFoot(42, 185, 0.14);

  drawCapsuleLimb(ctx, -38, -28, -82, 16, 18);
  drawCapsuleLimb(ctx, -82, 16, -118, -14, 16);

  drawCapsuleLimb(ctx, 38, -28, 82, 16, 18);
  drawCapsuleLimb(ctx, 82, 16, 118, -14, 16);

  const drawPalm = (px, py, dir) => {
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(dir * -0.24);
    const hGrad = ctx.createRadialGradient(-4, -5, 2, 0, 0, 26);
    hGrad.addColorStop(0, '#ffffff');
    hGrad.addColorStop(0.5, '#d7def3');
    hGrad.addColorStop(1, '#757fa2');
    ctx.fillStyle = hGrad;
    ctx.beginPath();
    ctx.ellipse(0, 0, 21, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.ellipse(dir * (17 + Math.abs(i) * 2), i * 6.5, 10, 4.4, dir * i * 0.22, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  };
  drawPalm(-124, -20, -1);
  drawPalm(124, -20, 1);

  const torsoGrad = ctx.createLinearGradient(-44, -44, 48, 92);
  torsoGrad.addColorStop(0, '#ffffff');
  torsoGrad.addColorStop(0.24, '#e5eaf9');
  torsoGrad.addColorStop(0.62, '#bcc6e3');
  torsoGrad.addColorStop(1, '#6f799d');
  ctx.fillStyle = torsoGrad;
  ctx.beginPath();
  ctx.roundRect(-44, -44, 88, 134, 42);
  ctx.fill();
  ctx.lineWidth = 1.8;
  ctx.strokeStyle = 'rgba(62, 70, 102, 0.36)';
  ctx.stroke();

  const chestGlow = ctx.createRadialGradient(-15, -14, 4, -8, -4, 44);
  chestGlow.addColorStop(0, 'rgba(255, 255, 255, 0.78)');
  chestGlow.addColorStop(0.6, 'rgba(255, 255, 255, 0.18)');
  chestGlow.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = chestGlow;
  ctx.beginPath();
  ctx.ellipse(-8, -4, 30, 44, -0.1, 0, Math.PI * 2);
  ctx.fill();

  drawCapsuleLimb(ctx, 0, -40, 0, -64, 17);
  const chinAo = ctx.createRadialGradient(0, -60, 2, 0, -60, 24);
  chinAo.addColorStop(0, 'rgba(56, 64, 96, 0.35)');
  chinAo.addColorStop(1, 'rgba(56, 64, 96, 0)');
  ctx.fillStyle = chinAo;
  ctx.beginPath();
  ctx.ellipse(0, -58, 24, 12, 0, 0, Math.PI * 2);
  ctx.fill();

  const headGrad = ctx.createRadialGradient(-24, -142, 8, 0, -118, 72);
  headGrad.addColorStop(0, '#ffffff');
  headGrad.addColorStop(0.24, '#eef1fc');
  headGrad.addColorStop(0.66, '#b7c1de');
  headGrad.addColorStop(0.92, '#7c86aa');
  headGrad.addColorStop(1, '#687296');
  ctx.fillStyle = headGrad;
  ctx.beginPath();
  ctx.arc(0, -118, 64, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 1.9;
  ctx.strokeStyle = 'rgba(62, 70, 102, 0.38)';
  ctx.stroke();

  const browShine = ctx.createRadialGradient(-22, -146, 2, -22, -146, 26);
  browShine.addColorStop(0, 'rgba(255, 255, 255, 0.92)');
  browShine.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = browShine;
  ctx.beginPath();
  ctx.arc(-22, -146, 26, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

/**
 * Memecah teks multi-baris menjadi baris yang muat dalam maxWidth.
 */
function wrapTextLines(ctx, text, maxWidth) {
  const paragraphs = String(text || '').replace(/\r\n/g, '\n').split('\n');
  const lines = [];

  for (const para of paragraphs) {
    const trimmed = para.trim();
    if (!trimmed) {
      lines.push('');
      continue;
    }
    const words = trimmed.split(/\s+/);
    let currentLine = '';

    for (const word of words) {
      const candidate = currentLine ? `${currentLine} ${word}` : word;
      if (ctx.measureText(candidate).width <= maxWidth) {
        currentLine = candidate;
        continue;
      }

      if (currentLine) {
        lines.push(currentLine);
        currentLine = '';
      }

      if (ctx.measureText(word).width > maxWidth) {
        let chunk = '';
        for (const ch of word) {
          if (ctx.measureText(chunk + ch).width <= maxWidth) {
            chunk += ch;
          } else {
            if (chunk) lines.push(chunk);
            chunk = ch;
          }
        }
        currentLine = chunk;
      } else {
        currentLine = word;
      }
    }
    if (currentLine) lines.push(currentLine);
  }

  return lines.length > 0 ? lines : [''];
}

/**
 * Menghitung ukuran font otomatis dan menggambar teks kutipan (mendukung animasi kemunculan bertahap).
 */
function drawAutoFittedQuoteText(
  ctx,
  quote,
  box,
  {
    fontFamily = 'Arial',
    textColor = '#0e0e11',
    hasShadow = false,
    revealProgress = 1,
    revealMode = 'word',
    align = 'center',
  } = {}
) {
  const fontStack = FONT_STACKS[fontFamily] || FONT_STACKS.Arial;
  const maxWidth = Math.max(120, box.w - box.padX * 2);
  const maxHeight = Math.max(90, box.h - box.padY * 2);

  let chosenSize = box.maxFont || 88;
  let chosenLines = [quote];
  let chosenLineHeight = chosenSize * 1.18;

  for (let size = chosenSize; size >= (box.minFont || 20); size -= 2) {
    ctx.font = `800 ${size}px ${fontStack}`;
    const lines = wrapTextLines(ctx, quote, maxWidth);
    const lineHeight = size * 1.18;
    const totalHeight = lines.length * lineHeight;

    let widest = 0;
    for (const line of lines) {
      const w = ctx.measureText(line).width;
      if (w > widest) widest = w;
    }

    if (totalHeight <= maxHeight && widest <= maxWidth) {
      chosenSize = size;
      chosenLines = lines;
      chosenLineHeight = lineHeight;
      break;
    }

    chosenSize = size;
    chosenLines = lines;
    chosenLineHeight = lineHeight;
  }

  const p = Math.max(0, Math.min(1, Number(revealProgress) ?? 1));
  const blockHeight = chosenLines.length * chosenLineHeight;
  const anchorX = align === 'left' ? box.x + box.padX : box.x + box.w / 2;
  const startY = box.y + (box.h - blockHeight) / 2 + chosenLineHeight / 2;

  ctx.save();
  ctx.font = `800 ${chosenSize}px ${fontStack}`;
  ctx.fillStyle = textColor;
  ctx.textBaseline = 'middle';
  if (hasShadow) {
    ctx.shadowColor = 'rgba(0, 0, 0, 0.78)';
    ctx.shadowBlur = 12;
    ctx.shadowOffsetY = 3;
  }

  if (p >= 0.999) {
    ctx.textAlign = align;
    chosenLines.forEach((line, idx) => {
      ctx.fillText(line, anchorX, startY + idx * chosenLineHeight);
    });
    ctx.restore();
    return;
  }

  if (revealMode === 'fade') {
    ctx.textAlign = align;
    ctx.globalAlpha = Math.pow(p, 0.85);
    const slideOffset = (1 - p) * 18;
    chosenLines.forEach((line, idx) => {
      ctx.fillText(line, anchorX, startY + idx * chosenLineHeight + slideOffset);
    });
    ctx.restore();
    return;
  }

  if (revealMode === 'typewriter') {
    ctx.textAlign = align;
    const fullChars = chosenLines.reduce((acc, l) => acc + l.length, 0) || 1;
    let remaining = Math.floor(p * fullChars);
    chosenLines.forEach((line, idx) => {
      if (remaining <= 0) return;
      const slice = line.slice(0, remaining);
      remaining -= line.length;
      ctx.fillText(slice, anchorX, startY + idx * chosenLineHeight);
    });
    ctx.restore();
    return;
  }

  const lineWords = chosenLines.map((line) => {
    const tokens = line.split(/(\s+)/).filter((t) => t.length > 0);
    const wordsOnly = tokens.filter((t) => !/^\s+$/.test(t));
    return { line, tokens, wordCount: wordsOnly.length };
  });
  const totalWords = Math.max(1, lineWords.reduce((s, lw) => s + lw.wordCount, 0));
  let wordGlobalIdx = 0;

  ctx.textAlign = 'left';
  chosenLines.forEach((line, idx) => {
    const lineW = ctx.measureText(line).width;
    let cursorX = align === 'left' ? anchorX : anchorX - lineW / 2;
    const y = startY + idx * chosenLineHeight;
    const tokens = lineWords[idx].tokens;

    for (const token of tokens) {
      const tokenW = ctx.measureText(token).width;
      if (/^\s+$/.test(token)) {
        cursorX += tokenW;
        continue;
      }
      const startAt = (wordGlobalIdx / totalWords) * 0.72;
      const span = 0.28;
      const localP = Math.max(0, Math.min(1, (p - startAt) / span));
      if (localP > 0.01) {
        ctx.save();
        ctx.globalAlpha = localP;
        ctx.fillText(token, cursorX, y + (1 - localP) * 14);
        ctx.restore();
      }
      wordGlobalIdx++;
      cursorX += tokenW;
    }
  });

  ctx.restore();
}

/**
 * Gambar elemen media (video atau image) dalam kotak target dengan mode cover.
 */
function drawCoverMediaInRect(ctx, media, rx, ry, rw, rh) {
  const mw = media.videoWidth || media.naturalWidth || media.width || 0;
  const mh = media.videoHeight || media.naturalHeight || media.height || 0;
  if (!mw || !mh) return;

  const scale = Math.max(rw / mw, rh / mh);
  const drawW = mw * scale;
  const drawH = mh * scale;
  const dx = rx + (rw - drawW) / 2;
  const dy = ry + (rh - drawH) / 2;

  ctx.save();
  ctx.beginPath();
  ctx.rect(rx, ry, rw, rh);
  ctx.clip();
  ctx.drawImage(media, dx, dy, drawW, drawH);
  ctx.restore();
}

/**
 * Gambar custom uploaded overlay elements di dalam area konten.
 */
function drawCustomOverlays(ctx, overlays, contentBox) {
  if (!Array.isArray(overlays) || overlays.length === 0) return;
  ctx.save();
  ctx.beginPath();
  ctx.rect(contentBox.x, contentBox.y, contentBox.w, contentBox.h);
  ctx.clip();

  for (const item of overlays) {
    if (!item || !item.img || !item.visible) continue;
    const iw = item.img.naturalWidth || item.img.width || 100;
    const ih = item.img.naturalHeight || item.img.height || 100;
    const targetW = (contentBox.w * (item.scalePct ?? 26)) / 100;
    const targetH = targetW * (ih / iw);
    const cx = contentBox.x + (contentBox.w * (item.xPct ?? 76)) / 100;
    const cy = contentBox.y + (contentBox.h * (item.yPct ?? 52)) / 100;

    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, (item.opacityPct ?? 100) / 100));
    ctx.translate(cx, cy);
    ctx.rotate(((item.rotationDeg ?? 0) * Math.PI) / 180);
    ctx.drawImage(item.img, -targetW / 2, -targetH / 2, targetW, targetH);
    ctx.restore();
  }

  ctx.restore();
}

/**
 * Gambar visual album: mode 'spin' (piringan hitam / reel kaset berputar mulus) atau 'square' (foto kotak tajam).
 */
function drawAlbumVisual(ctx, cx, cy, size, albumImg, { effect = 'spin', currentTime = 0, radius = 16 } = {}) {
  ctx.save();
  ctx.translate(cx, cy);

  if (effect === 'spin') {
    const outerR = size / 2;
    const innerCoverR = outerR * 0.84;
    const angle = (Number(currentTime) || 0) * 1.15;

    ctx.shadowColor = 'rgba(0, 0, 0, 0.58)';
    ctx.shadowBlur = Math.max(16, size * 0.1);
    ctx.shadowOffsetY = Math.max(6, size * 0.04);

    // Piringan vinyl / reel kaset gelap berputar
    ctx.save();
    ctx.rotate(angle);

    const discGrad = ctx.createRadialGradient(0, 0, innerCoverR * 0.3, 0, 0, outerR);
    discGrad.addColorStop(0, '#232838');
    discGrad.addColorStop(0.82, '#111520');
    discGrad.addColorStop(1, '#06080d');
    ctx.fillStyle = discGrad;
    ctx.beginPath();
    ctx.arc(0, 0, outerR, 0, Math.PI * 2);
    ctx.fill();

    // Reset shadow sebelum detail garis alur & foto
    ctx.shadowColor = 'transparent';
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;

    // Alur groove konsentris vinyl
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.lineWidth = 1.4;
    for (let g = 0.87; g <= 0.96; g += 0.045) {
      ctx.beginPath();
      ctx.arc(0, 0, outerR * g, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Kilau specular miring supaya rotasi terlihat sangat jelas bahkan saat gambar simetris
    const sheen = ctx.createLinearGradient(-outerR, -outerR, outerR, outerR);
    sheen.addColorStop(0, 'rgba(255,255,255,0.22)');
    sheen.addColorStop(0.45, 'rgba(255,255,255,0)');
    sheen.addColorStop(0.55, 'rgba(255,255,255,0)');
    sheen.addColorStop(1, 'rgba(255,255,255,0.16)');
    ctx.fillStyle = sheen;
    ctx.beginPath();
    ctx.arc(0, 0, outerR, 0, Math.PI * 2);
    ctx.fill();

    // Foto album bulat di tengah piringan
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, innerCoverR, 0, Math.PI * 2);
    ctx.clip();
    if (albumImg) {
      const iw = albumImg.naturalWidth || albumImg.width || 1;
      const ih = albumImg.naturalHeight || albumImg.height || 1;
      const sc = Math.max((innerCoverR * 2) / iw, (innerCoverR * 2) / ih);
      ctx.drawImage(albumImg, -(iw * sc) / 2, -(ih * sc) / 2, iw * sc, ih * sc);
    } else {
      const phGrad = ctx.createLinearGradient(-innerCoverR, -innerCoverR, innerCoverR, innerCoverR);
      phGrad.addColorStop(0, '#334155');
      phGrad.addColorStop(1, '#1e293b');
      ctx.fillStyle = phGrad;
      ctx.fillRect(-innerCoverR, -innerCoverR, innerCoverR * 2, innerCoverR * 2);
    }
    ctx.restore();

    // Gerigi kaset / aksen 6 titik label di sekitar poros
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.lineWidth = Math.max(1.5, size * 0.01);
    ctx.beginPath();
    ctx.arc(0, 0, innerCoverR, 0, Math.PI * 2);
    ctx.stroke();

    const hubR = Math.max(12, outerR * 0.19);
    ctx.fillStyle = 'rgba(15, 19, 30, 0.86)';
    ctx.beginPath();
    ctx.arc(0, 0, hubR, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
    ctx.stroke();

    for (let k = 0; k < 6; k++) {
      const a = (k * Math.PI) / 3;
      const tx = Math.cos(a) * (hubR * 0.66);
      const ty = Math.sin(a) * (hubR * 0.66);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.beginPath();
      ctx.arc(tx, ty, Math.max(1.8, size * 0.011), 0, Math.PI * 2);
      ctx.fill();
    }

    // Lubang poros tengah (spindle hole)
    ctx.fillStyle = '#090b10';
    ctx.beginPath();
    ctx.arc(0, 0, Math.max(4.5, hubR * 0.34), 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();

    // Bingkai luar tipis statis
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.beginPath();
    ctx.arc(0, 0, outerR, 0, Math.PI * 2);
    ctx.stroke();

    ctx.restore();
    return;
  }

  // Mode 'square': foto kotak bersih tanpa efek mengembang/bernapas
  ctx.shadowColor = 'rgba(0, 0, 0, 0.52)';
  ctx.shadowBlur = Math.max(14, size * 0.08);
  ctx.shadowOffsetY = Math.max(4, size * 0.025);

  ctx.fillStyle = '#181c28';
  ctx.beginPath();
  ctx.roundRect(-size / 2, -size / 2, size, size, radius);
  ctx.fill();

  ctx.shadowColor = 'transparent';
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;

  if (albumImg) {
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(-size / 2, -size / 2, size, size, radius);
    ctx.clip();
    const iw = albumImg.naturalWidth || albumImg.width || 1;
    const ih = albumImg.naturalHeight || albumImg.height || 1;
    const sc = Math.max(size / iw, size / ih);
    ctx.drawImage(albumImg, -(iw * sc) / 2, -(ih * sc) / 2, iw * sc, ih * sc);
    ctx.restore();
  } else {
    ctx.strokeStyle = 'rgba(255,255,255,0.3)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, size * 0.24, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.beginPath();
    ctx.arc(0, 0, Math.max(6, size * 0.04), 0, Math.PI * 2);
    ctx.fill();
  }

  if (radius > 6) {
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
    ctx.beginPath();
    ctx.roundRect(-size / 2, -size / 2, size, size, radius);
    ctx.stroke();
  }

  ctx.restore();
}

/**
 * Menghitung baris lirik aktif + progres fade masuk/keluar per baris.
 */
function resolveActiveLyricFrame(lyricsData, currentTime, duration, lyricOffsetSec = 0) {
  const syncTime = Math.max(0, (Number(currentTime) || 0) + (Number(lyricOffsetSec) || 0));

  if (lyricsData?.status === 'synced' && Array.isArray(lyricsData.lines) && lyricsData.lines.length > 0) {
    const timed = lyricsData.lines;
    let activeIdx = findActiveLyricIndex(timed, syncTime);
    if (activeIdx < 0) activeIdx = 0;
    const curLine = timed[activeIdx];
    const nextLine = timed[activeIdx + 1] || null;
    const startT = Number(curLine?.time) || 0;
    const endT = nextLine ? Number(nextLine.time) : Math.max(startT + 4, duration || startT + 4);
    const span = Math.max(0.6, endT - startT);
    const elapsedInLine = Math.max(0, syncTime - startT);
    const remainingInLine = Math.max(0, endT - syncTime);

    const fadeIn = Math.min(1, elapsedInLine / Math.min(0.28, span * 0.3));
    const fadeOut = nextLine ? Math.min(1, remainingInLine / Math.min(0.2, span * 0.22)) : 1;
    const lineAlpha = Math.max(0.18, Math.min(1, Math.min(fadeIn, fadeOut)));

    return {
      lines: timed.map((l) => l.text),
      activeIdx,
      activeText: curLine?.text || '',
      lineAlpha,
      slideLift: (1 - fadeIn) * 10,
    };
  }

  const rawPlain = Array.isArray(lyricsData?.plainLines)
    ? lyricsData.plainLines.filter((x) => String(x || '').trim())
    : [];
  if (rawPlain.length > 0) {
    const timed = buildTimedLinesFromPlain(rawPlain, duration > 5 ? duration : 180);
    let activeIdx = findActiveLyricIndex(timed, syncTime);
    if (activeIdx < 0) activeIdx = 0;
    const curLine = timed[activeIdx];
    const nextLine = timed[activeIdx + 1] || null;
    const startT = Number(curLine?.time) || 0;
    const endT = nextLine ? Number(nextLine.time) : startT + 3.5;
    const elapsedInLine = Math.max(0, syncTime - startT);
    const fadeIn = Math.min(1, elapsedInLine / 0.28);
    return {
      lines: timed.map((l) => l.text),
      activeIdx,
      activeText: curLine?.text || '',
      lineAlpha: Math.max(0.2, fadeIn),
      slideLift: (1 - fadeIn) * 8,
    };
  }

  return { lines: [], activeIdx: -1, activeText: '', lineAlpha: 1, slideLift: 0 };
}

/**
 * Render mode Lagu & Lirik bergaya YTPlay di dalam kotak konten (Player WMP & Polos).
 */
function drawSongModeStage(ctx, contentBox, songState) {
  const {
    albumImg,
    trackTitle,
    artistName,
    lyricsData,
    currentTime,
    duration,
    lyricOffsetSec = 0,
    hasVideoBg = false,
    coverSource = '',
    albumEffect = 'spin',
    fontFamily = 'Jakarta',
    lyricLowercase = false,
  } = songState;

  ctx.save();
  ctx.beginPath();
  ctx.rect(contentBox.x, contentBox.y, contentBox.w, contentBox.h);
  ctx.clip();

  if (!hasVideoBg) {
    const bgGrad = ctx.createLinearGradient(
      contentBox.x,
      contentBox.y,
      contentBox.x + contentBox.w,
      contentBox.y + contentBox.h
    );
    bgGrad.addColorStop(0, '#101528');
    bgGrad.addColorStop(0.55, '#19223f');
    bgGrad.addColorStop(1, '#0b1020');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(contentBox.x, contentBox.y, contentBox.w, contentBox.h);

    if (albumImg) {
      ctx.save();
      ctx.globalAlpha = 0.22;
      drawCoverMediaInRect(ctx, albumImg, contentBox.x, contentBox.y, contentBox.w, contentBox.h);
      ctx.fillStyle = 'rgba(10, 14, 28, 0.72)';
      ctx.fillRect(contentBox.x, contentBox.y, contentBox.w, contentBox.h);
      ctx.restore();
    }
  }

  const isPortrait = contentBox.h > contentBox.w * 1.1;
  const fontStack = FONT_STACKS[fontFamily] || FONT_STACKS.Jakarta;
  const resolved = resolveActiveLyricFrame(lyricsData, currentTime, duration, lyricOffsetSec);
  const lines = lyricLowercase ? resolved.lines.map((l) => l.toLowerCase()) : resolved.lines;

  if (isPortrait) {
    const artSize = Math.min(Math.round(contentBox.w * 0.48), Math.round(contentBox.h * 0.27));
    const artCx = contentBox.x + contentBox.w / 2;
    const artCy = contentBox.y + artSize / 2 + Math.round(contentBox.h * 0.07);

    drawAlbumVisual(ctx, artCx, artCy, artSize, albumImg, {
      effect: albumEffect,
      currentTime,
      radius: 18,
    });

    const titleY = artCy + artSize / 2 + 26;
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillStyle = '#ffffff';
    ctx.font = `800 ${Math.round(contentBox.w * 0.042)}px "Plus Jakarta Sans", Arial, sans-serif`;
    let tLine = trackTitle || 'Lagu & Lirik';
    const maxW = contentBox.w - 80;
    while (tLine.length > 4 && ctx.measureText(tLine).width > maxW) {
      tLine = `${tLine.slice(0, -2)}…`;
    }
    ctx.fillText(tLine, artCx, titleY);

    ctx.fillStyle = 'rgba(216, 226, 255, 0.8)';
    ctx.font = `600 ${Math.round(contentBox.w * 0.028)}px "Plus Jakarta Sans", Arial, sans-serif`;
    let aLine = artistName || 'Artis';
    while (aLine.length > 4 && ctx.measureText(aLine).width > maxW) {
      aLine = `${aLine.slice(0, -2)}…`;
    }
    ctx.fillText(aLine, artCx, titleY + Math.round(contentBox.w * 0.055));
    ctx.restore();

    const lyrTop = titleY + Math.round(contentBox.w * 0.125);
    const lyrH = contentBox.y + contentBox.h - lyrTop - 28;
    const centerLyricY = lyrTop + lyrH * 0.45;
    const lyrW = contentBox.w - 72;

    ctx.save();
    ctx.beginPath();
    ctx.rect(contentBox.x + 28, lyrTop, contentBox.w - 56, lyrH);
    ctx.clip();

    if (lines.length === 0) {
      ctx.fillStyle = 'rgba(255,255,255,0.72)';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `700 ${Math.round(contentBox.w * 0.032)}px ${fontStack}`;
      ctx.fillText(
        lyricsData?.status === 'instrumental'
          ? 'Musik Instrumental — Nikmati Iramanya'
          : 'Lirik belum tersedia untuk lagu ini.',
        artCx,
        centerLyricY
      );
    } else {
      const slotStep = Math.round(contentBox.h * 0.068);
      for (let offset = -2; offset <= 2; offset++) {
        const idx = resolved.activeIdx + offset;
        if (idx < 0 || idx >= lines.length) continue;
        const isCurrent = offset === 0;
        const dist = Math.abs(offset);
        const alpha = isCurrent ? 1 : dist === 1 ? 0.52 : 0.24;
        const fSize = isCurrent ? Math.round(contentBox.w * 0.044) : Math.round(contentBox.w * 0.032);
        ctx.save();
        ctx.font = `${isCurrent ? 800 : 600} ${fSize}px ${fontStack}`;
        ctx.fillStyle = isCurrent ? `rgba(255,255,255,${alpha})` : `rgba(205,218,255,${alpha})`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        if (isCurrent) {
          ctx.shadowColor = 'rgba(255, 255, 255, 0.35)';
          ctx.shadowBlur = 12;
        }
        const wrapped = wrapTextLines(ctx, lines[idx], lyrW).slice(0, 2);
        const baseY = centerLyricY + offset * slotStep;
        wrapped.forEach((wLine, wIdx) => {
          const lineOffset = wrapped.length > 1 ? (wIdx === 0 ? -fSize * 0.62 : fSize * 0.62) : 0;
          ctx.fillText(wLine, artCx, baseY + lineOffset);
        });
        ctx.restore();
      }
    }
    ctx.restore();
    ctx.restore();
    return;
  }

  // Layout Horizontal / Klasik
  const pad = Math.round(contentBox.w * 0.032);
  const artSize = Math.min(Math.round(contentBox.w * 0.25), Math.round(contentBox.h * 0.52));
  const artX = contentBox.x + pad + 8;
  const artY = contentBox.y + Math.round((contentBox.h - artSize - 84) / 2);

  drawAlbumVisual(ctx, artX + artSize / 2, artY + artSize / 2, artSize, albumImg, {
    effect: albumEffect,
    currentTime,
    radius: 18,
  });

  const infoX = artX;
  const infoMaxW = artSize + 20;
  ctx.save();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 22px "Plus Jakarta Sans", Arial, sans-serif';

  let titleLine = trackTitle || 'Cari Lagu & Lirik';
  while (titleLine.length > 4 && ctx.measureText(titleLine).width > infoMaxW) {
    titleLine = `${titleLine.slice(0, -2)}…`;
  }
  ctx.fillText(titleLine, infoX, artY + artSize + 18);

  ctx.fillStyle = 'rgba(216, 226, 255, 0.8)';
  ctx.font = '600 16px "Plus Jakarta Sans", Arial, sans-serif';
  let artistLine = artistName || 'Tanpa perlu upload MP3';
  while (artistLine.length > 4 && ctx.measureText(artistLine).width > infoMaxW) {
    artistLine = `${artistLine.slice(0, -2)}…`;
  }
  ctx.fillText(artistLine, infoX, artY + artSize + 48);

  if (coverSource) {
    ctx.fillStyle = 'rgba(255, 208, 20, 0.9)';
    ctx.font = '700 12px "Plus Jakarta Sans", Arial, sans-serif';
    ctx.fillText(`Foto: ${coverSource}`, infoX, artY + artSize + 74);
  }
  ctx.restore();

  const lyricsX = artX + artSize + 46;
  const lyricsW = contentBox.x + contentBox.w - lyricsX - 36;
  const lyricsY = contentBox.y + 30;
  const lyricsH = contentBox.h - 60;
  const centerLyricY = lyricsY + lyricsH * 0.48;

  ctx.save();
  ctx.beginPath();
  ctx.rect(lyricsX - 8, lyricsY, lyricsW + 16, lyricsH);
  ctx.clip();

  if (lines.length === 0) {
    ctx.fillStyle = 'rgba(255,255,255,0.72)';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.font = `700 24px ${fontStack}`;
    ctx.fillText(
      lyricsData?.status === 'instrumental'
        ? 'Musik Instrumental — Nikmati Iramanya'
        : 'Lirik belum tersedia untuk lagu ini.',
      lyricsX,
      centerLyricY
    );
  } else {
    const slotStep = 76;
    for (let offset = -3; offset <= 3; offset++) {
      const idx = resolved.activeIdx + offset;
      if (idx < 0 || idx >= lines.length) continue;

      const isCurrent = offset === 0;
      const dist = Math.abs(offset);
      const alpha = isCurrent ? 1 : dist === 1 ? 0.56 : dist === 2 ? 0.3 : 0.14;
      const fontSize = isCurrent ? 30 : dist === 1 ? 22 : 19;
      const fontWeight = isCurrent ? 800 : 600;

      ctx.save();
      ctx.font = `${fontWeight} ${fontSize}px ${fontStack}`;
      ctx.fillStyle = isCurrent
        ? `rgba(255, 255, 255, ${alpha})`
        : `rgba(205, 218, 255, ${alpha})`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      if (isCurrent) {
        ctx.shadowColor = 'rgba(0, 0, 0, 0.65)';
        ctx.shadowBlur = 10;
      }

      const wrapped = wrapTextLines(ctx, lines[idx], lyricsW - 10).slice(0, 2);
      const baseY = centerLyricY + offset * slotStep;

      if (isCurrent) {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
        ctx.beginPath();
        ctx.roundRect(lyricsX - 10, baseY - 30, lyricsW + 10, 60, 12);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
      }

      wrapped.forEach((wLine, wIdx) => {
        const lineOffset = wrapped.length > 1 ? (wIdx === 0 ? -15 : 15) : 0;
        ctx.fillText(wLine, lyricsX + 4, baseY + lineOffset);
      });
      ctx.restore();
    }
  }
  ctx.restore();
  ctx.restore();
}

/**
 * Menggambar Style 3 (Lyric Card Video) persis seperti referensi video TikTok Blank Space:
 * Latar hitam bersih, foto kotak kiri (atau piringan berputar jika dipilih), judul tebal kanan,
 * nama artis + ikon jam biru + timestamp dot-formatted, dan lirik serif putih bercahaya lembut.
 */
function drawLyricCardStyle(ctx, width, height, options) {
  const {
    quote,
    fontFamily = 'Serif',
    overlays = [],
    videoEl = null,
    videoDimPct = 48,
    revealProgress = 1,
    revealMode = 'fade',
    songState = null,
    cardBgTheme = 'black', // 'black' | 'dark' | 'blur'
    albumEffect = 'square', // 'square' | 'spin'
    photoImg = null,
    cardTitle = '',
    cardSubtitle = '',
    timestampMode = 'custom', // 'custom' | 'live'
    customTimestampText = '00.01.01',
    lyricLowercase = true,
  } = options;

  ctx.clearRect(0, 0, width, height);

  // 1. Latar Belakang (Hitam Pekat #000000 default seperti video referensi)
  ctx.fillStyle = cardBgTheme === 'dark' ? '#0b0d14' : '#000000';
  ctx.fillRect(0, 0, width, height);

  const activePhoto = songState?.albumImg || photoImg || null;
  const hasVideoFrame =
    Boolean(videoEl) &&
    typeof videoEl.readyState === 'number' &&
    videoEl.readyState >= 2 &&
    videoEl.videoWidth > 0;

  if (hasVideoFrame) {
    drawCoverMediaInRect(ctx, videoEl, 0, 0, width, height);
    const dimAlpha = Math.max(0.15, Math.min(0.9, (videoDimPct ?? 48) / 100));
    ctx.fillStyle = `rgba(0, 0, 0, ${dimAlpha})`;
    ctx.fillRect(0, 0, width, height);
  } else if (cardBgTheme === 'blur' && activePhoto) {
    ctx.save();
    ctx.globalAlpha = 0.24;
    drawCoverMediaInRect(ctx, activePhoto, 0, 0, width, height);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.74)';
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  }

  const contentBox = { x: 0, y: 0, w: width, h: height };
  const isPortrait = height > width * 1.15;

  // Proporsi persis video referensi (foto kiri + teks kanan terpusat vertikal)
  const artSize = isPortrait
    ? Math.round(width * 0.425)
    : Math.min(Math.round(height * 0.56), Math.round(width * 0.36));

  const artX = isPortrait ? 12 : Math.round(width * 0.085);
  const artY = Math.round((height - artSize) * (isPortrait ? 0.44 : 0.5));

  drawAlbumVisual(ctx, artX + artSize / 2, artY + artSize / 2, artSize, activePhoto, {
    effect: albumEffect,
    currentTime: songState?.currentTime || 0,
    radius: albumEffect === 'square' ? 3 : 16,
  });

  // Kolom Kanan: Judul + Artis/Clock + Lirik Fokus
  const rightGap = Math.round(width * (isPortrait ? 0.044 : 0.045));
  const rightPad = isPortrait ? 28 : Math.round(width * 0.08);
  const rightX = artX + artSize + rightGap;
  const rightW = Math.max(180, width - rightX - rightPad);

  const titleText =
    (songState ? songState.trackTitle : cardTitle) ||
    (songState ? 'Blank Space' : 'Quote Estetik');
  const artistText =
    (songState ? songState.artistName : cardSubtitle) ||
    (songState ? 'Taylor Swift' : 'Windows Quotes');

  // Hitung timestamp format 00.mm.ss
  const curSec = Math.max(0, Math.floor(Number(songState?.currentTime) || 0));
  const liveMm = String(Math.floor(curSec / 60)).padStart(2, '0');
  const liveSs = String(curSec % 60).padStart(2, '0');
  const stampText =
    timestampMode === 'live'
      ? `00.${liveMm}.${liveSs}`
      : (String(customTimestampText || '00.01.01').trim() || '00.01.01');

  const baseScale = width / 1080;
  let titleSize = Math.round((isPortrait ? 58 : 48) * baseScale);
  ctx.save();
  for (; titleSize >= Math.round(28 * baseScale); titleSize -= 2) {
    ctx.font = `700 ${titleSize}px "Plus Jakarta Sans", Arial, sans-serif`;
    const wrappedT = wrapTextLines(ctx, titleText, rightW);
    if (wrappedT.length <= 2 && wrappedT.every((l) => ctx.measureText(l).width <= rightW)) {
      break;
    }
  }
  ctx.font = `700 ${titleSize}px "Plus Jakarta Sans", Arial, sans-serif`;
  const titleLines = wrapTextLines(ctx, titleText, rightW).slice(0, 2);
  const titleLineH = titleSize * 1.14;

  const metaSize = Math.round((isPortrait ? 25 : 22) * baseScale);
  const lyricSize = Math.round((isPortrait ? 31 : 27) * baseScale);
  const lyricStack = FONT_STACKS[fontFamily] || FONT_STACKS.Serif;

  // Tentukan teks aktif (Lirik lagu atau Quote)
  let displayLyric = '';
  let lyricAlpha = 1;
  let lyricSlideY = 0;

  if (songState) {
    const resolved = resolveActiveLyricFrame(
      songState.lyricsData,
      songState.currentTime,
      songState.duration,
      songState.lyricOffsetSec
    );
    displayLyric = resolved.activeText;
    lyricAlpha = resolved.lineAlpha;
    lyricSlideY = resolved.slideLift;

    if (!displayLyric) {
      displayLyric =
        songState.lyricsData?.status === 'instrumental'
          ? '♪ instrumental ♪'
          : 'cari lagu untuk menampilkan lirik...';
    }
  } else {
    displayLyric = quote || '';
    const p = Math.max(0, Math.min(1, Number(revealProgress) ?? 1));
    lyricAlpha = revealMode === 'fade' ? Math.pow(p, 0.85) : 1;
    lyricSlideY = (1 - p) * 12;
  }

  if (lyricLowercase && displayLyric) {
    displayLyric = displayLyric.toLowerCase();
  }

  // Posisi vertikal kolom kanan: sejajar bagian tengah-atas foto seperti video referensi
  const contentTopY = artY + Math.round(artSize * 0.2);

  // Gambar Judul
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  titleLines.forEach((line, idx) => {
    ctx.fillText(line, rightX, contentTopY + idx * titleLineH);
  });

  // Baris Artis + Ikon Jam Biru + Timestamp (00.01.01)
  const metaY = contentTopY + titleLines.length * titleLineH + Math.round(12 * baseScale);
  ctx.font = `500 ${metaSize}px "Plus Jakarta Sans", Arial, sans-serif`;
  ctx.fillStyle = 'rgba(235, 240, 250, 0.86)';
  ctx.textBaseline = 'middle';
  const metaMidY = metaY + metaSize * 0.55;

  let truncatedArtist = artistText;
  const maxArtistW = Math.max(80, rightW - Math.round(150 * baseScale));
  while (truncatedArtist.length > 3 && ctx.measureText(truncatedArtist).width > maxArtistW) {
    truncatedArtist = `${truncatedArtist.slice(0, -2)}…`;
  }
  ctx.fillText(truncatedArtist, rightX, metaMidY);
  const artistWidth = ctx.measureText(truncatedArtist).width;

  // Badge Jam Biru Bulat (#5b8df5) persis video
  const badgeR = Math.max(8, Math.round(metaSize * 0.43));
  const badgeCx = rightX + artistWidth + Math.round(16 * baseScale) + badgeR;
  ctx.save();
  ctx.fillStyle = '#5b8df5';
  ctx.beginPath();
  ctx.arc(badgeCx, metaMidY, badgeR, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = Math.max(1.5, badgeR * 0.16);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(badgeCx, metaMidY - badgeR * 0.46);
  ctx.lineTo(badgeCx, metaMidY);
  ctx.lineTo(badgeCx + badgeR * 0.36, metaMidY + badgeR * 0.24);
  ctx.stroke();
  ctx.restore();

  // Timestamp teks
  const tsX = badgeCx + badgeR + Math.round(10 * baseScale);
  ctx.font = `500 ${metaSize}px "Plus Jakarta Sans", Arial, sans-serif`;
  ctx.fillStyle = 'rgba(235, 240, 250, 0.88)';
  ctx.fillText(stampText, tsX, metaMidY);

  // Lirik Fokus di bawah baris artis (Editorial serif bercahaya lembut)
  const lyricStartY = metaY + metaSize + Math.round(40 * baseScale);
  ctx.save();
  ctx.globalAlpha = lyricAlpha;
  ctx.font = `400 ${lyricSize}px ${lyricStack}`;
  ctx.fillStyle = '#f8fafc';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.shadowColor = 'rgba(255, 255, 255, 0.42)';
  ctx.shadowBlur = Math.max(8, Math.round(12 * baseScale));

  const lyricLines = wrapTextLines(ctx, displayLyric, rightW).slice(0, 4);
  const lyricLineH = lyricSize * 1.32;
  lyricLines.forEach((lLine, lIdx) => {
    ctx.fillText(lLine, rightX, lyricStartY + lyricSlideY + lIdx * lyricLineH);
  });
  ctx.restore();
  ctx.restore();

  drawCustomOverlays(ctx, overlays, contentBox);
  return contentBox;
}

/**
 * Menggambar bingkai Windows Media Player XP (Style 1) lengkap + dukungan video latar, overlays, dan song mode.
 */
function drawWindowsMediaPlayerStyle(ctx, width, height, options) {
  const {
    quote,
    fontFamily,
    showStickman = true,
    overlays = [],
    videoEl = null,
    videoDimPct = 38,
    textColor = '#0e0e11',
    revealProgress = 1,
    revealMode = 'word',
    progressRatio = 0.14,
    isPlaying = false,
    songState = null,
    photoImg = null,
    albumEffect = 'spin',
  } = options;

  ctx.clearRect(0, 0, width, height);

  const outerGrad = ctx.createLinearGradient(0, 0, 0, height);
  outerGrad.addColorStop(0, '#0a4be0');
  outerGrad.addColorStop(0.5, '#0038b8');
  outerGrad.addColorStop(1, '#032882');
  ctx.fillStyle = outerGrad;
  ctx.beginPath();
  ctx.roundRect(0, 0, width, height, 18);
  ctx.fill();

  const titleBarH = 62;
  const titleGrad = ctx.createLinearGradient(0, 0, 0, titleBarH);
  titleGrad.addColorStop(0, '#3a8cff');
  titleGrad.addColorStop(0.18, '#0b5ef0');
  titleGrad.addColorStop(0.85, '#0246cb');
  titleGrad.addColorStop(1, '#00309c');
  ctx.fillStyle = titleGrad;
  ctx.beginPath();
  ctx.roundRect(4, 4, width - 8, titleBarH, [14, 14, 0, 0]);
  ctx.fill();

  ctx.save();
  const orbGrad = ctx.createRadialGradient(34, 30, 3, 38, 35, 18);
  orbGrad.addColorStop(0, '#ffffff');
  orbGrad.addColorStop(0.35, '#4fc3ff');
  orbGrad.addColorStop(1, '#083aa3');
  ctx.fillStyle = orbGrad;
  ctx.beginPath();
  ctx.arc(38, 35, 16, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#ff9d2e';
  ctx.beginPath();
  ctx.arc(38, 35, 16, -0.4, 2.2);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(34, 28);
  ctx.lineTo(46, 35);
  ctx.lineTo(34, 42);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 26px Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
  ctx.shadowBlur = 3;
  ctx.shadowOffsetY = 1;
  ctx.fillText('Windows Media Player', 66, 36);
  ctx.restore();

  const drawWinBtn = (bx, by, type) => {
    const s = 38;
    ctx.save();
    const bGrad = ctx.createLinearGradient(bx, by, bx, by + s);
    if (type === 'close') {
      bGrad.addColorStop(0, '#ff8f7a');
      bGrad.addColorStop(0.35, '#e83e25');
      bGrad.addColorStop(1, '#a9190b');
    } else {
      bGrad.addColorStop(0, '#6ba8ff');
      bGrad.addColorStop(0.4, '#1b65e6');
      bGrad.addColorStop(1, '#0c3da3');
    }
    ctx.fillStyle = bGrad;
    ctx.beginPath();
    ctx.roundRect(bx, by, s, s, 7);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.stroke();

    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    if (type === 'min') {
      ctx.beginPath();
      ctx.moveTo(bx + 10, by + 27);
      ctx.lineTo(bx + 26, by + 27);
      ctx.stroke();
    } else if (type === 'max') {
      ctx.strokeRect(bx + 9, by + 10, 20, 18);
      ctx.beginPath();
      ctx.moveTo(bx + 9, by + 13);
      ctx.lineTo(bx + 29, by + 13);
      ctx.stroke();
    } else if (type === 'close') {
      ctx.beginPath();
      ctx.moveTo(bx + 11, by + 11);
      ctx.lineTo(bx + 27, by + 27);
      ctx.moveTo(bx + 27, by + 11);
      ctx.lineTo(bx + 11, by + 27);
      ctx.stroke();
    }
    ctx.restore();
  };

  drawWinBtn(width - 144, 15, 'min');
  drawWinBtn(width - 100, 15, 'max');
  drawWinBtn(width - 56, 15, 'close');

  const menuY = titleBarH + 4;
  const menuH = 42;
  ctx.fillStyle = '#f2efe6';
  ctx.fillRect(10, menuY, width - 20, menuH);
  ctx.fillStyle = '#d4d0c8';
  ctx.fillRect(10, menuY + menuH - 2, width - 20, 2);

  ctx.save();
  ctx.fillStyle = '#1d1d1f';
  ctx.font = '500 20px Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  let mx = 34;
  ['File', 'View', 'Play', 'Tools', 'Help'].forEach((label) => {
    ctx.fillText(label, mx, menuY + menuH / 2);
    mx += ctx.measureText(label).width + 36;
  });
  ctx.restore();

  const subBarY = menuY + menuH;
  const subBarH = 32;
  const subGrad = ctx.createLinearGradient(0, subBarY, 0, subBarY + subBarH);
  subGrad.addColorStop(0, '#d8dff2');
  subGrad.addColorStop(0.5, '#b6c4e8');
  subGrad.addColorStop(1, '#294899');
  ctx.fillStyle = subGrad;
  ctx.fillRect(10, subBarY, width - 20, subBarH);

  const rightBarGrad = ctx.createLinearGradient(width - 280, subBarY, width - 10, subBarY + subBarH);
  rightBarGrad.addColorStop(0, '#3658b3');
  rightBarGrad.addColorStop(1, '#1a347c');
  ctx.fillStyle = rightBarGrad;
  ctx.fillRect(width - 260, subBarY + 2, 248, subBarH - 4);
  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(width - 210, subBarY + 8, 22, 16);
  ctx.strokeRect(width - 140, subBarY + 8, 22, 16);
  ctx.strokeRect(width - 70, subBarY + 8, 22, 16);

  const contentX = 24;
  const contentY = subBarY + subBarH + 8;
  const contentW = width - 48;
  const footerH = 114;
  const contentH = height - contentY - footerH - 12;
  const contentBox = { x: contentX, y: contentY, w: contentW, h: contentH };

  ctx.save();
  ctx.fillStyle = '#071c57';
  ctx.fillRect(contentX - 4, contentY - 4, contentW + 8, contentH + 8);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(contentX, contentY, contentW, contentH);
  ctx.restore();

  const hasVideoFrame =
    Boolean(videoEl) &&
    typeof videoEl.readyState === 'number' &&
    videoEl.readyState >= 2 &&
    videoEl.videoWidth > 0;

  if (hasVideoFrame) {
    drawCoverMediaInRect(ctx, videoEl, contentX, contentY, contentW, contentH);
    const dimAlpha = Math.max(0, Math.min(0.85, (videoDimPct ?? 38) / 100));
    if (dimAlpha > 0) {
      ctx.fillStyle = `rgba(8, 12, 24, ${dimAlpha})`;
      ctx.fillRect(contentX, contentY, contentW, contentH);
    }
  } else if (photoImg && !songState) {
    drawCoverMediaInRect(ctx, photoImg, contentX, contentY, contentW, contentH);
    const dimAlpha = Math.max(0.15, Math.min(0.82, (videoDimPct ?? 38) / 100));
    ctx.fillStyle = `rgba(8, 12, 24, ${dimAlpha})`;
    ctx.fillRect(contentX, contentY, contentW, contentH);
  }

  if (songState) {
    drawSongModeStage(ctx, contentBox, {
      ...songState,
      hasVideoBg: hasVideoFrame,
      isPlaying,
      albumEffect,
    });
    drawCustomOverlays(ctx, overlays, contentBox);
  } else {
    if (showStickman) {
      const stickCenterX = contentX + contentW * 0.79;
      const stickCenterY = contentY + contentH * 0.54;
      drawShrugStickman3D(ctx, stickCenterX, stickCenterY, Math.min(contentH / 460, 1.06));
    }

    drawCustomOverlays(ctx, overlays, contentBox);

    const hasPhotoBg = Boolean(photoImg) || hasVideoFrame;
    const quoteBox = {
      x: contentX + 26,
      y: contentY + 20,
      w: showStickman ? contentW * 0.59 : contentW - 52,
      h: contentH - 40,
      padX: 22,
      padY: 22,
      maxFont: 90,
      minFont: 22,
    };
    drawAutoFittedQuoteText(ctx, quote, quoteBox, {
      fontFamily,
      textColor: hasPhotoBg && textColor === '#0e0e11' ? '#ffffff' : textColor,
      hasShadow: hasPhotoBg || textColor !== '#0e0e11',
      revealProgress,
      revealMode,
    });
  }

  const barY = height - footerH;
  const barGrad = ctx.createLinearGradient(0, barY, 0, height);
  barGrad.addColorStop(0, '#3668d4');
  barGrad.addColorStop(0.22, '#2252be');
  barGrad.addColorStop(0.85, '#12338a');
  barGrad.addColorStop(1, '#091f5c');
  ctx.fillStyle = barGrad;
  ctx.beginPath();
  ctx.roundRect(6, barY, width - 12, footerH - 6, [0, 0, 14, 14]);
  ctx.fill();

  const clampedProg = Math.max(0, Math.min(1, Number(progressRatio) || 0));
  const seekX = 128;
  const seekY = barY + 24;
  const seekW = width - 220;
  ctx.fillStyle = '#0c1f57';
  ctx.beginPath();
  ctx.roundRect(seekX, seekY, seekW, 10, 5);
  ctx.fill();
  ctx.fillStyle = '#4f86f7';
  ctx.beginPath();
  ctx.roundRect(seekX, seekY + 1, Math.max(12, seekW * clampedProg), 6, 3);
  ctx.fill();

  const thumbX = seekX + Math.max(0, seekW - 16) * clampedProg;
  ctx.fillStyle = '#7dff5e';
  ctx.strokeStyle = '#d9ffe0';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(thumbX, seekY - 6, 16, 22, 4);
  ctx.fill();
  ctx.stroke();

  const playCx = 78;
  const playCy = barY + 58;
  const playOuter = ctx.createRadialGradient(playCx - 8, playCy - 10, 4, playCx, playCy, 40);
  playOuter.addColorStop(0, '#ffffff');
  playOuter.addColorStop(0.55, '#cad6f5');
  playOuter.addColorStop(1, '#4c6bbd');
  ctx.fillStyle = playOuter;
  ctx.beginPath();
  ctx.arc(playCx, playCy, 38, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = '#0d2568';
  ctx.stroke();

  ctx.fillStyle = '#122e7a';
  if (isPlaying) {
    ctx.fillRect(playCx - 10, playCy - 14, 7, 28);
    ctx.fillRect(playCx + 3, playCy - 14, 7, 28);
  } else {
    ctx.beginPath();
    ctx.moveTo(playCx - 9, playCy - 16);
    ctx.lineTo(playCx + 18, playCy);
    ctx.lineTo(playCx - 9, playCy + 16);
    ctx.closePath();
    ctx.fill();
  }

  const drawSmallOrbBtn = (cx, cy, r, drawGlyph) => {
    const g = ctx.createRadialGradient(cx - 4, cy - 5, 2, cx, cy, r);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.65, '#c8d5f5');
    g.addColorStop(1, '#5572c2');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#0d2568';
    ctx.stroke();
    ctx.fillStyle = '#15317f';
    drawGlyph(cx, cy);
  };

  drawSmallOrbBtn(146, playCy + 8, 22, (cx, cy) => {
    ctx.fillRect(cx - 7, cy - 7, 14, 14);
  });

  drawSmallOrbBtn(212, playCy + 10, 20, (cx, cy) => {
    ctx.fillRect(cx - 8, cy - 6, 3, 12);
    ctx.beginPath();
    ctx.moveTo(cx + 8, cy - 6);
    ctx.lineTo(cx - 3, cy);
    ctx.lineTo(cx + 8, cy + 6);
    ctx.closePath();
    ctx.fill();
  });

  drawSmallOrbBtn(266, playCy + 10, 20, (cx, cy) => {
    ctx.fillRect(cx + 5, cy - 6, 3, 12);
    ctx.beginPath();
    ctx.moveTo(cx - 8, cy - 6);
    ctx.lineTo(cx + 3, cy);
    ctx.lineTo(cx - 8, cy + 6);
    ctx.closePath();
    ctx.fill();
  });

  const volX = 336;
  const volY = playCy + 10;
  ctx.fillStyle = '#dce6ff';
  ctx.beginPath();
  ctx.moveTo(volX - 10, volY - 5);
  ctx.lineTo(volX - 3, volY - 5);
  ctx.lineTo(volX + 6, volY - 12);
  ctx.lineTo(volX + 6, volY + 12);
  ctx.lineTo(volX - 3, volY + 5);
  ctx.lineTo(volX - 10, volY + 5);
  ctx.closePath();
  ctx.fill();

  const barVolX = 382;
  ctx.fillStyle = '#0d225c';
  ctx.beginPath();
  ctx.moveTo(barVolX, volY + 7);
  ctx.lineTo(barVolX + 110, volY - 6);
  ctx.lineTo(barVolX + 110, volY + 7);
  ctx.closePath();
  ctx.fill();

  const volGreen = ctx.createLinearGradient(barVolX, 0, barVolX + 95, 0);
  volGreen.addColorStop(0, '#3be245');
  volGreen.addColorStop(1, '#9bff6e');
  ctx.fillStyle = volGreen;
  ctx.beginPath();
  ctx.moveTo(barVolX, volY + 7);
  ctx.lineTo(barVolX + 86, volY - 3);
  ctx.lineTo(barVolX + 86, volY + 7);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#e8eefc';
  ctx.strokeStyle = '#15317f';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(barVolX + 82, volY - 12, 14, 24, 3);
  ctx.fill();
  ctx.stroke();

  return contentBox;
}

/**
 * Menggambar Style 2 (Polos).
 */
function drawPolosStyle(ctx, width, height, options) {
  const {
    quote,
    fontFamily,
    overlays = [],
    videoEl = null,
    videoDimPct = 38,
    textColor = '#0e0e11',
    revealProgress = 1,
    revealMode = 'word',
    songState = null,
    photoImg = null,
    albumEffect = 'spin',
  } = options;

  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);

  const contentBox = { x: 0, y: 0, w: width, h: height };
  const hasVideoFrame =
    Boolean(videoEl) &&
    typeof videoEl.readyState === 'number' &&
    videoEl.readyState >= 2 &&
    videoEl.videoWidth > 0;

  if (hasVideoFrame) {
    drawCoverMediaInRect(ctx, videoEl, 0, 0, width, height);
    const dimAlpha = Math.max(0, Math.min(0.85, (videoDimPct ?? 38) / 100));
    if (dimAlpha > 0) {
      ctx.fillStyle = `rgba(8, 12, 24, ${dimAlpha})`;
      ctx.fillRect(0, 0, width, height);
    }
  } else if (photoImg && !songState) {
    drawCoverMediaInRect(ctx, photoImg, 0, 0, width, height);
    const dimAlpha = Math.max(0.15, Math.min(0.82, (videoDimPct ?? 38) / 100));
    ctx.fillStyle = `rgba(8, 12, 24, ${dimAlpha})`;
    ctx.fillRect(0, 0, width, height);
  }

  if (songState) {
    drawSongModeStage(ctx, contentBox, {
      ...songState,
      hasVideoBg: hasVideoFrame,
      albumEffect,
    });
    drawCustomOverlays(ctx, overlays, contentBox);
  } else {
    drawCustomOverlays(ctx, overlays, contentBox);
    const hasPhotoBg = Boolean(photoImg) || hasVideoFrame;
    const quoteBox = {
      x: 70,
      y: 70,
      w: width - 140,
      h: height - 140,
      padX: 36,
      padY: 36,
      maxFont: 96,
      minFont: 22,
    };
    drawAutoFittedQuoteText(ctx, quote, quoteBox, {
      fontFamily,
      textColor: hasPhotoBg && textColor === '#0e0e11' ? '#ffffff' : textColor,
      hasShadow: hasPhotoBg || textColor !== '#0e0e11',
      revealProgress,
      revealMode,
    });
  }

  return contentBox;
}

/**
 * Render Windows Quotes ke elemen Canvas (mendukung gambar statis, animasi teks, video latar, overlays, lagu, dan Lyric Card Video).
 */
export function renderWindowsQuoteToCanvas(canvas, options) {
  const preset = ASPECT_PRESETS[options?.aspectRatio] || ASPECT_PRESETS['10:7'];
  const w = canvas.width || preset.width;
  const h = canvas.height || preset.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Konteks HTML Canvas 2D tidak tersedia.');

  const cleanQuote = String(options?.quote || '').trim();
  const merged = {
    ...options,
    quote: cleanQuote,
  };

  if (options?.style === 'lyric-card') {
    return drawLyricCardStyle(ctx, w, h, merged);
  }
  if (options?.style === 'polos') {
    return drawPolosStyle(ctx, w, h, merged);
  }
  return drawWindowsMediaPlayerStyle(ctx, w, h, merged);
}

/**
 * Format detik ke mm:ss.
 */
function fmtMmSs(seconds) {
  const s = Math.max(0, Math.floor(Number(seconds) || 0));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${String(rem).padStart(2, '0')}`;
}

let ytApiLoadPromise = null;
function loadYouTubeIframeApiShared() {
  if (typeof window === 'undefined') return Promise.reject(new Error('Window unavailable'));
  if (window.YT && typeof window.YT.Player === 'function') {
    return Promise.resolve(window.YT);
  }
  if (ytApiLoadPromise) return ytApiLoadPromise;

  ytApiLoadPromise = new Promise((resolve, reject) => {
    const prevReady = window.onYouTubeIframeAPIReady;
    let settled = false;

    const finish = () => {
      if (settled) return;
      if (window.YT && typeof window.YT.Player === 'function') {
        settled = true;
        resolve(window.YT);
      }
    };

    window.onYouTubeIframeAPIReady = () => {
      if (typeof prevReady === 'function') {
        try {
          prevReady();
        } catch {
          // ignore
        }
      }
      finish();
    };

    if (!document.querySelector(`script[src="${YT_IFRAME_API_SRC}"]`)) {
      const s = document.createElement('script');
      s.src = YT_IFRAME_API_SRC;
      s.async = true;
      s.onerror = () => {
        ytApiLoadPromise = null;
        if (!settled) {
          settled = true;
          reject(new Error('Gagal memuat YouTube Player API.'));
        }
      };
      document.head.appendChild(s);
    }

    const poll = setInterval(() => {
      if (window.YT && typeof window.YT.Player === 'function') {
        clearInterval(poll);
        finish();
      }
    }, 150);

    setTimeout(() => {
      clearInterval(poll);
      if (!settled) {
        ytApiLoadPromise = null;
        settled = true;
        reject(new Error('Timeout memuat YouTube Player API.'));
      }
    }, 12000);
  });

  return ytApiLoadPromise;
}

/**
 * Tool Windows Quotes Generator terintegrasi di dalam Trove.
 */
export function renderWindowsQuotesTool({ headerCard, showToast }) {
  const wrap = document.createElement('div');
  wrap.className = 'flex flex-col gap-5';

  // --- Core Studio State ---
  let activeMode = 'image'; // 'image' | 'video' | 'song'
  let selectedStyle = 'player'; // 'player' | 'polos' | 'lyric-card'
  let selectedAspect = '10:7'; // '10:7' | '9:16' | '1:1' | '16:9'
  let userPickedAspect = false;
  let selectedFont = 'Arial';
  let showStickman = true;
  let textColor = '#0e0e11';

  // Lyric Card & Visual Customization State
  let albumEffect = 'spin'; // 'spin' (berputar kaset/vinyl) | 'square' (foto kotak)
  let cardBgTheme = 'black'; // 'black' | 'dark' | 'blur'
  let timestampMode = 'custom'; // 'custom' | 'live'
  let customTimestampText = '00.01.01';
  let lyricLowercase = true;
  let customTitleOverride = '';
  let customSubtitleOverride = '';

  // Custom Uploaded Photo (terpisah agar tetap terjaga meski ganti lagu)
  let customPhotoUrl = '';
  /** @type {HTMLImageElement | null} */
  let customPhotoImg = null;
  let customPhotoName = '';

  // Custom Overlay Images
  let overlaySeq = 1;
  /** @type {Array<{ id: string, name: string, url: string, img: HTMLImageElement, xPct: number, yPct: number, scalePct: number, rotationDeg: number, opacityPct: number, visible: boolean }>} */
  let overlays = [];
  let selectedOverlayId = '';

  // Video & Animation State
  let revealMode = 'word'; // 'word' | 'fade' | 'typewriter'
  let revealDurationSec = 4;
  let videoTotalDurationSec = 8;
  let videoDimPct = 42;
  let bgVideoUrl = '';
  const bgVideoEl = document.createElement('video');
  bgVideoEl.muted = true;
  bgVideoEl.loop = true;
  bgVideoEl.playsInline = true;
  bgVideoEl.preload = 'auto';

  let isPlayingPreview = false;
  let videoTimelineSec = 0;
  let lastFrameTs = 0;
  let rafId = 0;

  // Song & Audio Sources (Clip Online / YouTube Full Track / Opsional MP3 Lokal)
  let audioSourceMode = 'none'; // 'none' | 'preview' | 'local' | 'youtube'
  let audioFileUrl = '';
  let previewAudioRawUrl = '';
  let previewAudioProxyUrl = '';
  let ytVideoId = '';
  const audioEl = document.createElement('audio');
  audioEl.preload = 'auto';
  audioEl.crossOrigin = 'anonymous';
  let audioCtx = null;
  let audioMediaSource = null;

  let songTitle = '';
  let songArtist = '';
  let songDuration = 0;
  let lyricOffsetSec = 0;
  let lyricsData = { status: 'unavailable', lines: [], plainLines: [] };
  /** @type {Array<{ url: string, title: string, source: string }>} */
  let coverCandidates = [];
  let activeCoverUrl = '';
  let activeCoverSource = '';
  /** @type {HTMLImageElement | null} */
  let activeCoverImg = null;
  let songLookupAbort = null;
  let catalogSearchAbort = null;
  let songSearchResults = [];

  // Isolated YouTube Full-Track Player (#winquote-yt-host)
  let ytPlayer = null;
  let ytReady = false;
  let ytTimeSec = 0;
  let ytDurationSec = 0;
  let ytPollTimer = 0;
  let pendingYtId = '';

  // Export & Lifecycle
  let activeDownloadUrl = '';
  let activeRecorder = null;
  let isExportingVideo = false;
  let isDisposed = false;
  const managedObjectUrls = new Set();

  const trackUrl = (u) => {
    if (u && u.startsWith('blob:')) managedObjectUrls.add(u);
    return u;
  };

  const revokeActiveDownload = () => {
    if (activeDownloadUrl) {
      URL.revokeObjectURL(activeDownloadUrl);
      managedObjectUrls.delete(activeDownloadUrl);
      activeDownloadUrl = '';
    }
  };

  const getCurrentSongTime = () => {
    if (audioSourceMode === 'youtube') return ytTimeSec || 0;
    if (audioSourceMode === 'preview' || audioSourceMode === 'local') return audioEl.currentTime || 0;
    return videoTimelineSec || 0;
  };

  const getCurrentSongDuration = () => {
    if (audioSourceMode === 'youtube') return ytDurationSec || songDuration || 180;
    if (audioSourceMode === 'preview' || audioSourceMode === 'local') {
      return audioEl.duration && Number.isFinite(audioEl.duration) ? audioEl.duration : songDuration || 30;
    }
    return songDuration || videoTotalDurationSec || 30;
  };

  const stopPlaybackLoop = () => {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
    if (ytPollTimer) {
      clearInterval(ytPollTimer);
      ytPollTimer = 0;
    }
    isPlayingPreview = false;
    lastFrameTs = 0;
    try {
      bgVideoEl.pause();
    } catch {
      // ignore
    }
    try {
      audioEl.pause();
    } catch {
      // ignore
    }
    try {
      if (ytPlayer && ytReady) ytPlayer.pauseVideo?.();
    } catch {
      // ignore
    }
  };

  const applyCanvasDimensions = () => {
    const preset = ASPECT_PRESETS[selectedAspect] || ASPECT_PRESETS['10:7'];
    if (outputCanvas.width !== preset.width || outputCanvas.height !== preset.height) {
      outputCanvas.width = preset.width;
      outputCanvas.height = preset.height;
    }
  };

  const getContentBoxForNormalized = () => {
    const w = outputCanvas.width || 1200;
    const h = outputCanvas.height || 840;
    if (selectedStyle === 'polos' || selectedStyle === 'lyric-card') {
      return { x: 0, y: 0, w, h };
    }
    const contentX = 24;
    const contentY = 62 + 4 + 42 + 32 + 8;
    const contentW = w - 48;
    const contentH = h - contentY - 114 - 12;
    return { x: contentX, y: contentY, w: contentW, h: contentH };
  };

  const renderCurrentCanvasFrame = () => {
    if (isDisposed) return;
    applyCanvasDimensions();
    const quoteText = textArea.value.trim() || (activeMode === 'video' ? 'Tulis quote kamu' : 'ANJAY');

    let revealProgress = 1;
    let progressRatio = 0.14;
    let songState = null;

    if (activeMode === 'video') {
      const rDur = Math.max(0.5, revealDurationSec);
      revealProgress = Math.min(1, videoTimelineSec / rDur);
      progressRatio = videoTotalDurationSec > 0 ? Math.min(1, videoTimelineSec / videoTotalDurationSec) : 0;
    } else if (activeMode === 'song') {
      const cur = getCurrentSongTime();
      const dur = getCurrentSongDuration();
      progressRatio = dur > 0 ? Math.min(1, cur / dur) : 0;
      const effectiveCoverImg = customPhotoImg || activeCoverImg;
      const effectiveSource = customPhotoImg ? 'Foto Kamu' : activeCoverSource;
      songState = {
        albumImg: effectiveCoverImg,
        trackTitle: songTitle || 'Blank Space',
        artistName: songArtist || 'Taylor Swift',
        lyricsData,
        currentTime: cur,
        duration: dur,
        lyricOffsetSec,
        coverSource: effectiveSource,
        fontFamily: selectedFont,
        lyricLowercase,
      };
    }

    try {
      renderWindowsQuoteToCanvas(outputCanvas, {
        quote: quoteText,
        style: selectedStyle,
        aspectRatio: selectedAspect,
        fontFamily: selectedFont,
        showStickman,
        overlays,
        videoEl: bgVideoUrl ? bgVideoEl : null,
        videoDimPct,
        textColor,
        revealProgress,
        revealMode,
        progressRatio,
        isPlaying: isPlayingPreview,
        songState,
        photoImg: customPhotoImg || activeCoverImg,
        albumEffect,
        cardBgTheme,
        timestampMode,
        customTimestampText,
        lyricLowercase,
        cardTitle: customTitleOverride,
        cardSubtitle: customSubtitleOverride,
      });
    } catch {
      // Abaikan jika Canvas 2D tidak tersedia pada test environment
    }
  };

  // =========================================================================
  // YOUTUBE ISOLATED PLAYER HELPERS (#winquote-yt-host)
  // =========================================================================
  const ensureWinquoteYtPlayer = async (videoId, autoPlay = true) => {
    if (!videoId) return;
    pendingYtId = videoId;

    if (ytPlayer && ytReady) {
      try {
        if (autoPlay) ytPlayer.loadVideoById(videoId);
        else ytPlayer.cueVideoById(videoId);
        return;
      } catch {
        // re-init below
      }
    }

    const YT = await loadYouTubeIframeApiShared();
    if (isDisposed || ytPlayer) return;

    let host = document.getElementById('winquote-yt-host');
    if (!host) {
      host = document.createElement('div');
      host.id = 'winquote-yt-host';
      host.setAttribute('aria-hidden', 'true');
      host.style.cssText =
        'position:fixed;bottom:-300px;right:0;width:240px;height:135px;opacity:0.01;pointer-events:none;z-index:-1;';
      const target = document.createElement('div');
      target.id = 'winquote-yt-target';
      host.appendChild(target);
      document.body.appendChild(host);
    }

    ytPlayer = new YT.Player('winquote-yt-target', {
      width: '240',
      height: '135',
      videoId: pendingYtId || videoId,
      playerVars: {
        autoplay: autoPlay ? 1 : 0,
        controls: 0,
        playsinline: 1,
        rel: 0,
        modestbranding: 1,
        enablejsapi: 1,
        origin: window.location.origin,
      },
      events: {
        onReady: (ev) => {
          if (isDisposed) return;
          ytReady = true;
          try {
            ev.target.setVolume(100);
            ev.target.unMute();
            if (pendingYtId && pendingYtId !== videoId) {
              if (autoPlay) ev.target.loadVideoById(pendingYtId);
              else ev.target.cueVideoById(pendingYtId);
            } else if (autoPlay) {
              ev.target.playVideo();
            }
          } catch {
            // ignore
          }
        },
        onStateChange: (ev) => {
          if (isDisposed) return;
          const PS = window.YT?.PlayerState || { ENDED: 0, PLAYING: 1, PAUSED: 2 };
          if (ev.data === PS.PLAYING) {
            try {
              const d = Number(ev.target.getDuration?.()) || 0;
              if (d > 0) {
                ytDurationSec = d;
                songDuration = d;
              }
              ytTimeSec = Number(ev.target.getCurrentTime?.()) || 0;
            } catch {
              // ignore
            }
          } else if (ev.data === PS.ENDED) {
            if (audioSourceMode === 'youtube') {
              stopPlaybackLoop();
              syncPlayBtnUI();
              renderCurrentCanvasFrame();
            }
          }
        },
        onError: () => {
          if (audioSourceMode === 'youtube' && previewAudioProxyUrl) {
            audioSourceMode = 'preview';
            audioEl.src = previewAudioProxyUrl;
            syncAudioSourceButtons();
            showToast?.('YouTube tidak mengizinkan embed lagu ini, beralih ke Audio Clip.', 'error');
          }
        },
      },
    });
  };

  // =========================================================================
  // 1. FORM & KONTROL STUDIO
  // =========================================================================
  const form = document.createElement('form');
  form.className = 'mt-3 flex flex-col gap-5';
  form.noValidate = true;

  // Mode Switcher (Gambar / Video Teks / Lagu & Lirik)
  const modeBar = document.createElement('div');
  modeBar.className = 'flex flex-col gap-2';
  const modeLabel = document.createElement('span');
  modeLabel.className = 'text-sm font-extrabold text-[var(--text-primary)]';
  modeLabel.textContent = 'Pilih Mode Studio';

  const modeSeg = document.createElement('div');
  modeSeg.className =
    'grid grid-cols-3 gap-1.5 p-1.5 rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-surface-muted)]';

  const modeButtons = {};
  [
    { id: 'image', label: 'Gambar', icon: 'image' },
    { id: 'video', label: 'Video Teks', icon: 'video' },
    { id: 'song', label: 'Lagu & Lirik', icon: 'music' },
  ].forEach((m) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.dataset.modeChoice = m.id;
    btn.appendChild(createIcon(m.icon, 16));
    const span = document.createElement('span');
    span.textContent = m.label;
    btn.appendChild(span);
    btn.addEventListener('click', () => {
      if (activeMode === m.id) return;
      stopPlaybackLoop();
      activeMode = m.id;
      syncPlayBtnUI();
      syncModeUI();
      showPreviewArea();
      renderCurrentCanvasFrame();
      if (activeMode === 'image') exportCanvasToPngBlob();
    });
    modeButtons[m.id] = btn;
    modeSeg.appendChild(btn);
  });
  modeBar.append(modeLabel, modeSeg);

  // Pilih Style (Style 1 Player, Style 2 Polos, Style 3 Lyric Card Video)
  const styleSection = document.createElement('div');
  styleSection.className = 'flex flex-col gap-2.5';

  const styleTitle = document.createElement('span');
  styleTitle.className = 'text-sm font-extrabold text-[var(--text-primary)]';
  styleTitle.textContent = 'Pilih Style (Bebas di Semua Mode)';

  const styleGrid = document.createElement('div');
  styleGrid.className = 'grid grid-cols-1 sm:grid-cols-3 gap-3';
  const styleButtons = {};

  const buildStyleCard = (styleKey, labelText) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.dataset.styleChoice = styleKey;
    btn.className =
      'group flex flex-col gap-2 p-2.5 rounded-2xl border-2 text-left transition-all cursor-pointer bg-[var(--bg-canvas)]';

    const thumbBox = document.createElement('div');
    thumbBox.className =
      'w-full aspect-[10/7] rounded-xl overflow-hidden border border-[var(--border-ink)]/30 bg-black flex items-center justify-center';

    const miniCanvas = document.createElement('canvas');
    miniCanvas.width = 400;
    miniCanvas.height = 280;
    miniCanvas.className = 'w-full h-full object-cover block';
    try {
      if (styleKey === 'lyric-card') {
        renderWindowsQuoteToCanvas(miniCanvas, {
          style: 'lyric-card',
          aspectRatio: '10:7',
          fontFamily: 'Serif',
          cardBgTheme: 'black',
          albumEffect: 'square',
          timestampMode: 'custom',
          customTimestampText: '00.01.01',
          songState: {
            albumImg: null,
            trackTitle: 'Blank Space',
            artistName: 'Taylor Swift',
            lyricsData: {
              status: 'synced',
              lines: [{ time: 0, text: 'i can make all the tables turn' }],
              plainLines: [],
            },
            currentTime: 0.4,
            duration: 10,
            lyricLowercase: true,
          },
        });
      } else {
        renderWindowsQuoteToCanvas(miniCanvas, {
          quote: styleKey === 'player' ? 'ANJAY' : 'Quote Polos',
          style: styleKey,
          aspectRatio: '10:7',
          fontFamily: 'Arial',
          showStickman: true,
        });
      }
    } catch {
      // ignore if canvas unavailable
    }
    thumbBox.appendChild(miniCanvas);

    const lbl = document.createElement('span');
    lbl.className = 'text-xs sm:text-sm font-extrabold text-center text-[var(--text-primary)]';
    lbl.textContent = labelText;

    btn.append(thumbBox, lbl);
    btn.addEventListener('click', () => {
      selectedStyle = styleKey;
      if (styleKey === 'lyric-card') {
        albumEffect = 'square';
        selectedFont = 'Serif';
        if (!userPickedAspect) selectedAspect = '9:16';
      } else {
        albumEffect = 'spin';
        if (selectedFont === 'Serif') selectedFont = 'Arial';
        if (!userPickedAspect) selectedAspect = '10:7';
      }
      syncStyleSelection();
      syncFontSelection();
      syncAspectSelection();
      syncAlbumEffectButtons();
      syncLyricCardControlsVisibility();
      showPreviewArea();
      renderCurrentCanvasFrame();
      if (activeMode === 'image') exportCanvasToPngBlob();
    });
    styleButtons[styleKey] = btn;
    return btn;
  };

  styleGrid.append(
    buildStyleCard('player', 'Style 1 · Player WMP'),
    buildStyleCard('polos', 'Style 2 · Polos'),
    buildStyleCard('lyric-card', 'Style 3 · Lyric Card (Video)')
  );
  styleSection.append(styleTitle, styleGrid);

  const syncStyleSelection = () => {
    Object.entries(styleButtons).forEach(([key, btn]) => {
      const active = key === selectedStyle;
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
      btn.className = active
        ? 'group flex flex-col gap-2 p-2.5 rounded-2xl border-2 border-[var(--border-ink)] ring-2 ring-[var(--pop-yellow)] bg-[var(--bg-surface)] shadow-[3px_3px_0_0_var(--shadow-ink)] text-left transition-all cursor-pointer'
        : 'group flex flex-col gap-2 p-2.5 rounded-2xl border-2 border-[var(--border-ink)]/35 hover:border-[var(--border-ink)] bg-[var(--bg-canvas)] text-left transition-all cursor-pointer opacity-85 hover:opacity-100';
    });
  };
  syncStyleSelection();

  // Baris Rasio Kanvas & Efek Album (Putar Kaset vs Foto Kotak) — bebas di semua mode
  const canvasControlGrid = document.createElement('div');
  canvasControlGrid.className = 'grid grid-cols-1 md:grid-cols-2 gap-3';

  const aspectSection = document.createElement('div');
  aspectSection.className = 'flex flex-col gap-1.5';
  const aspectLabel = document.createElement('span');
  aspectLabel.className = 'text-sm font-extrabold text-[var(--text-primary)]';
  aspectLabel.textContent = 'Ukuran & Rasio Kanvas';

  const aspectSeg = document.createElement('div');
  aspectSeg.className = 'flex flex-wrap items-center gap-1.5';
  const aspectBtns = {};

  Object.values(ASPECT_PRESETS).forEach((preset) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.dataset.aspectChoice = preset.id;
    b.textContent = preset.label;
    b.addEventListener('click', () => {
      userPickedAspect = true;
      selectedAspect = preset.id;
      syncAspectSelection();
      showPreviewArea();
      renderCurrentCanvasFrame();
      if (activeMode === 'image') exportCanvasToPngBlob();
    });
    aspectBtns[preset.id] = b;
    aspectSeg.appendChild(b);
  });

  const syncAspectSelection = () => {
    Object.entries(aspectBtns).forEach(([id, b]) => {
      const active = id === selectedAspect;
      b.setAttribute('aria-pressed', active ? 'true' : 'false');
      b.className = active
        ? 'px-3 py-1.5 rounded-xl text-xs font-extrabold bg-[var(--pop-yellow)] text-[#111111] border-2 border-[var(--border-ink)] shadow-[2px_2px_0_0_var(--shadow-ink)] cursor-pointer'
        : 'px-3 py-1.5 rounded-xl text-xs font-bold bg-[var(--bg-surface-muted)] text-[var(--text-secondary)] border-2 border-[var(--border-ink)]/40 hover:border-[var(--border-ink)] cursor-pointer';
    });
  };
  syncAspectSelection();
  aspectSection.append(aspectLabel, aspectSeg);

  const albumEffectSection = document.createElement('div');
  albumEffectSection.className = 'flex flex-col gap-1.5';
  const albumEffectLabel = document.createElement('span');
  albumEffectLabel.className = 'text-sm font-extrabold text-[var(--text-primary)]';
  albumEffectLabel.textContent = 'Efek Tampilan Foto / Album';

  const albumEffectSeg = document.createElement('div');
  albumEffectSeg.className = 'flex flex-wrap items-center gap-1.5';
  const albumEffectBtns = {};

  [
    { id: 'spin', label: 'Putar Kaset / Vinyl', icon: 'rotateCw' },
    { id: 'square', label: 'Foto Kotak Bersih', icon: 'image' },
  ].forEach((eff) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.dataset.albumEffect = eff.id;
    b.appendChild(createIcon(eff.icon, 14));
    const sp = document.createElement('span');
    sp.textContent = eff.label;
    b.appendChild(sp);
    b.addEventListener('click', () => {
      albumEffect = eff.id;
      syncAlbumEffectButtons();
      showPreviewArea();
      renderCurrentCanvasFrame();
      if (activeMode === 'image') exportCanvasToPngBlob();
    });
    albumEffectBtns[eff.id] = b;
    albumEffectSeg.appendChild(b);
  });

  const syncAlbumEffectButtons = () => {
    Object.entries(albumEffectBtns).forEach(([id, b]) => {
      const active = id === albumEffect;
      b.setAttribute('aria-pressed', active ? 'true' : 'false');
      b.className = active
        ? 'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-extrabold bg-[var(--pop-green)] text-[#111111] border-2 border-[var(--border-ink)] shadow-[2px_2px_0_0_var(--shadow-ink)] cursor-pointer'
        : 'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-[var(--bg-surface-muted)] text-[var(--text-secondary)] border-2 border-[var(--border-ink)]/40 hover:border-[var(--border-ink)] cursor-pointer';
    });
  };
  syncAlbumEffectButtons();
  albumEffectSection.append(albumEffectLabel, albumEffectSeg);

  canvasControlGrid.append(aspectSection, albumEffectSection);

  // Panel Upload Foto Pribadi (Bebas dipakai di Lyric Card, Lagu & Lirik, maupun Quote)
  const photoUploadBar = document.createElement('div');
  photoUploadBar.className =
    'rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-surface-muted)] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3';

  const photoInput = document.createElement('input');
  photoInput.id = 'winquote-photo-input';
  photoInput.type = 'file';
  photoInput.accept = 'image/png,image/jpeg,image/webp,image/gif';
  photoInput.className = 'sr-only';

  const photoInfoCol = document.createElement('div');
  photoInfoCol.className = 'flex items-center gap-3 min-w-0';

  const photoThumb = document.createElement('div');
  photoThumb.className =
    'w-12 h-12 rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-canvas)] flex items-center justify-center overflow-hidden shrink-0';
  photoThumb.appendChild(createIcon('image', 20, 'text-[var(--text-muted)]'));

  const photoTextCol = document.createElement('div');
  photoTextCol.className = 'min-w-0';
  const photoTitle = document.createElement('p');
  photoTitle.className = 'text-xs sm:text-sm font-extrabold text-[var(--text-primary)]';
  photoTitle.textContent = 'Foto / Sampul Sendiri (Bebas)';
  const photoSub = document.createElement('p');
  photoSub.className = 'text-[11px] font-semibold text-[var(--text-secondary)] truncate';
  photoSub.textContent = 'Upload foto pilihanmu untuk dijadikan foto album, kaset putar, atau latar.';
  photoTextCol.append(photoTitle, photoSub);
  photoInfoCol.append(photoThumb, photoTextCol);

  const photoBtnGroup = document.createElement('div');
  photoBtnGroup.className = 'flex flex-wrap items-center gap-2 shrink-0';

  const photoUploadBtn = document.createElement('button');
  photoUploadBtn.type = 'button';
  photoUploadBtn.id = 'winquote-photo-btn';
  photoUploadBtn.className = 'trove-btn trove-btn-secondary !min-h-[38px] !px-3.5 text-xs';
  photoUploadBtn.appendChild(createIcon('upload', 14));
  const phBtnTxt = document.createElement('span');
  phBtnTxt.textContent = 'Upload Foto';
  photoUploadBtn.appendChild(phBtnTxt);
  photoUploadBtn.addEventListener('click', () => photoInput.click());

  const photoClearBtn = document.createElement('button');
  photoClearBtn.type = 'button';
  photoClearBtn.className =
    'hidden px-3 py-1.5 rounded-lg border-2 border-[var(--border-ink)] bg-[var(--state-error-bg)] text-[var(--state-error-text)] text-xs font-extrabold cursor-pointer';
  photoClearBtn.textContent = 'Pakai Cover Lagu';

  photoBtnGroup.append(photoUploadBtn, photoClearBtn);
  photoUploadBar.append(photoInput, photoInfoCol, photoBtnGroup);

  const updatePhotoThumb = (url) => {
    photoThumb.innerHTML = '';
    if (url) {
      const im = document.createElement('img');
      im.src = url;
      im.alt = customPhotoName || 'Foto diunggah';
      im.className = 'w-full h-full object-cover block';
      photoThumb.appendChild(im);
    } else {
      photoThumb.appendChild(createIcon('image', 20, 'text-[var(--text-muted)]'));
    }
  };

  photoInput.addEventListener('change', () => {
    const f = photoInput.files?.[0];
    if (!f) return;
    if (!f.type.startsWith('image/')) {
      showToast?.('Pilih file foto PNG, JPG, atau WebP.', 'error');
      return;
    }
    if (customPhotoUrl) {
      URL.revokeObjectURL(customPhotoUrl);
      managedObjectUrls.delete(customPhotoUrl);
    }
    const objUrl = trackUrl(URL.createObjectURL(f));
    const img = new Image();
    img.onload = () => {
      if (isDisposed) return;
      customPhotoUrl = objUrl;
      customPhotoImg = img;
      customPhotoName = f.name;
      photoSub.textContent = `Foto aktif: ${f.name}`;
      updatePhotoThumb(objUrl);
      photoClearBtn.classList.remove('hidden');
      showPreviewArea();
      renderCurrentCanvasFrame();
      if (activeMode === 'image') exportCanvasToPngBlob();
      showToast?.(`Foto "${f.name}" terpasang!`);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objUrl);
      managedObjectUrls.delete(objUrl);
      showToast?.('Gagal membaca file foto.', 'error');
    };
    img.src = objUrl;
    photoInput.value = '';
  });

  photoClearBtn.addEventListener('click', () => {
    if (customPhotoUrl) {
      URL.revokeObjectURL(customPhotoUrl);
      managedObjectUrls.delete(customPhotoUrl);
    }
    customPhotoUrl = '';
    customPhotoImg = null;
    customPhotoName = '';
    updatePhotoThumb('');
    photoClearBtn.classList.add('hidden');
    photoSub.textContent = 'Upload foto pilihanmu untuk dijadikan foto album, kaset putar, atau latar.';
    renderCurrentCanvasFrame();
    if (activeMode === 'image') exportCanvasToPngBlob();
  });

  // Pengaturan Khusus Style 3 (Lyric Card Video): Latar, Timestamp, Huruf Kecil, Judul Custom
  const lyricCardPanel = document.createElement('div');
  lyricCardPanel.className =
    'hidden rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-surface-muted)] p-3.5 flex flex-col gap-3';

  const lcHead = document.createElement('div');
  lcHead.className = 'flex items-center justify-between gap-2 flex-wrap';
  const lcTitle = document.createElement('span');
  lcTitle.className = 'text-xs sm:text-sm font-extrabold text-[var(--text-primary)] inline-flex items-center gap-2';
  lcTitle.appendChild(createIcon('sparkles', 15));
  const lcTitleSpan = document.createElement('span');
  lcTitleSpan.textContent = 'Kustomisasi Lyric Card (Gaya Video)';
  lcTitle.appendChild(lcTitleSpan);

  const lowerToggleBtn = document.createElement('button');
  lowerToggleBtn.type = 'button';
  const syncLowerToggleBtn = () => {
    lowerToggleBtn.setAttribute('aria-pressed', lyricLowercase ? 'true' : 'false');
    lowerToggleBtn.textContent = lyricLowercase ? 'Gaya Lirik: huruf kecil' : 'Gaya Lirik: Normal';
    lowerToggleBtn.className = lyricLowercase
      ? 'px-3 py-1.5 rounded-lg border-2 border-[var(--border-ink)] bg-[var(--pop-yellow)] text-[#111111] text-xs font-extrabold cursor-pointer'
      : 'px-3 py-1.5 rounded-lg border-2 border-[var(--border-ink)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] text-xs font-bold cursor-pointer';
  };
  lowerToggleBtn.addEventListener('click', () => {
    lyricLowercase = !lyricLowercase;
    syncLowerToggleBtn();
    renderCurrentCanvasFrame();
    if (activeMode === 'image') exportCanvasToPngBlob();
  });
  syncLowerToggleBtn();
  lcHead.append(lcTitle, lowerToggleBtn);

  const lcGrid = document.createElement('div');
  lcGrid.className = 'grid grid-cols-1 sm:grid-cols-3 gap-2.5';

  const makeSelectControl = (lbl, optionsList, initialVal, onChange) => {
    const g = document.createElement('label');
    g.className = 'flex flex-col gap-1 text-xs font-bold text-[var(--text-secondary)]';
    const sp = document.createElement('span');
    sp.textContent = lbl;
    const sel = document.createElement('select');
    sel.className =
      'min-h-[38px] px-2.5 rounded-lg border-2 border-[var(--border-ink)] bg-[var(--bg-canvas)] text-xs font-extrabold text-[var(--text-primary)]';
    optionsList.forEach((o) => {
      const opt = document.createElement('option');
      opt.value = o.v;
      opt.textContent = o.t;
      if (o.v === initialVal) opt.selected = true;
      sel.appendChild(opt);
    });
    sel.addEventListener('change', () => onChange(sel.value));
    g.append(sp, sel);
    return g;
  };

  const customTsWrap = document.createElement('label');
  customTsWrap.className = 'flex flex-col gap-1 text-xs font-bold text-[var(--text-secondary)]';
  const customTsLbl = document.createElement('span');
  customTsLbl.textContent = 'Teks Jam (cth: 00.01.01)';
  const customTsInp = document.createElement('input');
  customTsInp.type = 'text';
  customTsInp.maxLength = 16;
  customTsInp.value = customTimestampText;
  customTsInp.className =
    'min-h-[38px] px-2.5 rounded-lg border-2 border-[var(--border-ink)] bg-[var(--bg-canvas)] text-xs font-extrabold text-[var(--text-primary)]';
  customTsInp.addEventListener('input', () => {
    customTimestampText = customTsInp.value;
    renderCurrentCanvasFrame();
  });
  customTsWrap.append(customTsLbl, customTsInp);

  lcGrid.append(
    makeSelectControl(
      'Latar Lyric Card',
      [
        { v: 'black', t: 'Hitam Pekat (#000000)' },
        { v: 'dark', t: 'Gelap Studio (#0b0d14)' },
        { v: 'blur', t: 'Nuansa Foto Redup' },
      ],
      cardBgTheme,
      (v) => {
        cardBgTheme = v;
        renderCurrentCanvasFrame();
        if (activeMode === 'image') exportCanvasToPngBlob();
      }
    ),
    makeSelectControl(
      'Mode Timestamp Jam Biru',
      [
        { v: 'custom', t: 'Estetik Tetap (00.01.01)' },
        { v: 'live', t: 'Berjalan Live (00.mm.ss)' },
      ],
      timestampMode,
      (v) => {
        timestampMode = v;
        customTsWrap.classList.toggle('opacity-50', v === 'live');
        customTsInp.disabled = v === 'live';
        renderCurrentCanvasFrame();
        if (activeMode === 'image') exportCanvasToPngBlob();
      }
    ),
    customTsWrap
  );

  // Label Judul & Subjudul khusus jika dipakai di Mode Gambar / Video (bukan Song)
  const cardQuoteMetaRow = document.createElement('div');
  cardQuoteMetaRow.className = 'grid grid-cols-1 sm:grid-cols-2 gap-2.5';

  const makeSmallTextInp = (lbl, ph, onVal) => {
    const g = document.createElement('label');
    g.className = 'flex flex-col gap-1 text-xs font-bold text-[var(--text-secondary)]';
    const sp = document.createElement('span');
    sp.textContent = lbl;
    const inp = document.createElement('input');
    inp.type = 'text';
    inp.placeholder = ph;
    inp.className =
      'min-h-[36px] px-2.5 rounded-lg border-2 border-[var(--border-ink)] bg-[var(--bg-canvas)] text-xs font-bold text-[var(--text-primary)]';
    inp.addEventListener('input', () => {
      onVal(inp.value);
      renderCurrentCanvasFrame();
    });
    g.append(sp, inp);
    return g;
  };
  cardQuoteMetaRow.append(
    makeSmallTextInp('Judul Kartu (Mode Gambar/Video)', 'Misal: Blank Space / Catatan Malam', (v) => {
      customTitleOverride = v;
    }),
    makeSmallTextInp('Subjudul / Artis', 'Misal: Taylor Swift', (v) => {
      customSubtitleOverride = v;
    })
  );

  lyricCardPanel.append(lcHead, lcGrid, cardQuoteMetaRow);

  const syncLyricCardControlsVisibility = () => {
    const isCard = selectedStyle === 'lyric-card';
    lyricCardPanel.classList.toggle('hidden', !isCard);
    cardQuoteMetaRow.classList.toggle('hidden', activeMode === 'song');
    characterSection.classList.toggle('hidden', activeMode === 'song' || isCard);
  };

  // Pilihan Font (tersedia di semua mode) & Stickman/Warna Teks
  const fontRow = document.createElement('div');
  fontRow.className = 'grid grid-cols-1 sm:grid-cols-2 gap-3';

  const fontSection = document.createElement('div');
  fontSection.className = 'flex flex-col gap-1.5';
  const fontLabel = document.createElement('span');
  fontLabel.className = 'text-sm font-extrabold text-[var(--text-primary)]';
  fontLabel.textContent = 'Pilihan Font';

  const fontSeg = document.createElement('div');
  fontSeg.className =
    'inline-flex flex-wrap items-center gap-1 p-1 rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-surface-muted)] self-start';

  const fontBtns = {};
  ['Arial', 'Impact', 'Serif', 'Jakarta'].forEach((fontName) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.dataset.fontChoice = fontName;
    b.textContent = fontName === 'Serif' ? 'Editorial Serif' : fontName;
    b.style.fontFamily = FONT_STACKS[fontName];
    b.addEventListener('click', () => {
      selectedFont = fontName;
      syncFontSelection();
      if (!previewContainer.classList.contains('hidden')) {
        renderCurrentCanvasFrame();
        if (activeMode === 'image') exportCanvasToPngBlob();
      }
    });
    fontBtns[fontName] = b;
    fontSeg.appendChild(b);
  });

  const syncFontSelection = () => {
    Object.entries(fontBtns).forEach(([name, b]) => {
      const active = name === selectedFont;
      b.setAttribute('aria-pressed', active ? 'true' : 'false');
      b.className = active
        ? 'px-3 py-1.5 rounded-lg text-xs font-extrabold bg-[var(--pop-yellow)] text-[#111111] border border-[var(--border-ink)] shadow-[2px_2px_0_0_var(--shadow-ink)] cursor-pointer whitespace-nowrap'
        : 'px-3 py-1.5 rounded-lg text-xs font-bold text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer whitespace-nowrap';
    });
  };
  syncFontSelection();
  fontSection.append(fontLabel, fontSeg);

  const characterSection = document.createElement('div');
  characterSection.className = 'flex flex-col gap-1.5';
  const charSecLabel = document.createElement('span');
  charSecLabel.className = 'text-sm font-extrabold text-[var(--text-primary)]';
  charSecLabel.textContent = 'Karakter & Warna Teks';

  const charBtnRow = document.createElement('div');
  charBtnRow.className = 'flex flex-wrap items-center gap-2';

  const stickmanToggleBtn = document.createElement('button');
  stickmanToggleBtn.type = 'button';
  const syncStickmanBtn = () => {
    stickmanToggleBtn.setAttribute('aria-pressed', showStickman ? 'true' : 'false');
    stickmanToggleBtn.textContent = showStickman ? 'Stickman 3D: Aktif' : 'Stickman 3D: Sembunyi';
    stickmanToggleBtn.className = showStickman
      ? 'px-3.5 py-2 rounded-xl border-2 border-[var(--border-ink)] bg-[var(--pop-green)] text-[#111111] text-xs font-extrabold shadow-[2px_2px_0_0_var(--shadow-ink)] cursor-pointer'
      : 'px-3.5 py-2 rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-surface-muted)] text-[var(--text-secondary)] text-xs font-bold cursor-pointer';
  };
  stickmanToggleBtn.addEventListener('click', () => {
    showStickman = !showStickman;
    syncStickmanBtn();
    if (!previewContainer.classList.contains('hidden')) {
      renderCurrentCanvasFrame();
      if (activeMode === 'image') exportCanvasToPngBlob();
    }
  });
  syncStickmanBtn();

  const textColorToggleBtn = document.createElement('button');
  textColorToggleBtn.type = 'button';
  const syncTextColorBtn = () => {
    const isWhite = textColor === '#ffffff';
    textColorToggleBtn.textContent = isWhite ? 'Teks: Putih' : 'Teks: Hitam';
    textColorToggleBtn.className = isWhite
      ? 'px-3.5 py-2 rounded-xl border-2 border-[var(--border-ink)] bg-[#18181b] text-white text-xs font-extrabold shadow-[2px_2px_0_0_var(--shadow-ink)] cursor-pointer'
      : 'px-3.5 py-2 rounded-xl border-2 border-[var(--border-ink)] bg-white text-[#111111] text-xs font-extrabold shadow-[2px_2px_0_0_var(--shadow-ink)] cursor-pointer';
  };
  textColorToggleBtn.addEventListener('click', () => {
    textColor = textColor === '#0e0e11' ? '#ffffff' : '#0e0e11';
    syncTextColorBtn();
    if (!previewContainer.classList.contains('hidden')) {
      renderCurrentCanvasFrame();
      if (activeMode === 'image') exportCanvasToPngBlob();
    }
  });
  syncTextColorBtn();

  charBtnRow.append(stickmanToggleBtn, textColorToggleBtn);
  characterSection.append(charSecLabel, charBtnRow);
  fontRow.append(fontSection, characterSection);

  // Textarea Quote (Mode Gambar & Video)
  const textGroup = document.createElement('div');
  textGroup.className = 'flex flex-col gap-1.5';

  const labelRow = document.createElement('div');
  labelRow.className = 'flex items-center justify-between gap-2';

  const textLabel = document.createElement('label');
  textLabel.htmlFor = 'winquote-text-input';
  textLabel.className = 'text-sm font-extrabold text-[var(--text-primary)]';
  textLabel.textContent = 'Tulis quote kamu';

  const charCount = document.createElement('span');
  charCount.className = 'text-xs font-mono text-[var(--text-muted)] tabular-nums';
  charCount.textContent = '0 / 320';
  labelRow.append(textLabel, charCount);

  const textArea = document.createElement('textarea');
  textArea.id = 'winquote-text-input';
  textArea.rows = 3;
  textArea.maxLength = 320;
  textArea.placeholder = 'Contoh: kalo ga ganteng minimal jangan bikin kecewa';
  textArea.className =
    'w-full p-3.5 rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-canvas)] text-sm sm:text-base font-semibold text-[var(--text-primary)] placeholder:text-[var(--text-muted)] shadow-[3px_3px_0_0_var(--shadow-ink)] focus:outline-none focus:ring-2 focus:ring-[var(--pop-yellow)] resize-y';

  const validationMsg = document.createElement('p');
  validationMsg.id = 'winquote-error-msg';
  validationMsg.className = 'hidden text-xs font-bold text-[var(--state-error-text)]';
  validationMsg.setAttribute('role', 'alert');

  textArea.addEventListener('input', () => {
    charCount.textContent = `${textArea.value.length} / 320`;
    if (textArea.value.trim()) {
      validationMsg.classList.add('hidden');
      validationMsg.textContent = '';
    }
    if (!previewContainer.classList.contains('hidden')) {
      renderCurrentCanvasFrame();
    }
  });
  textGroup.append(labelRow, textArea, validationMsg);

  // =========================================================================
  // 2. UPLOAD ELEMEN / STIKER KE KANVAS
  // =========================================================================
  const overlayPanel = document.createElement('details');
  overlayPanel.className =
    'rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-surface-muted)] overflow-hidden';

  const overlaySum = document.createElement('summary');
  overlaySum.className =
    'flex items-center justify-between gap-3 px-4 py-3 cursor-pointer font-extrabold text-xs sm:text-sm select-none list-none hover:bg-[var(--bg-surface)] transition-colors';
  const ovSumLeft = document.createElement('span');
  ovSumLeft.className = 'inline-flex items-center gap-2';
  ovSumLeft.appendChild(createIcon('layers', 16));
  const ovSumTxt = document.createElement('span');
  ovSumTxt.textContent = 'Tambah Stiker / Elemen Bebas ke Kanvas';
  ovSumLeft.appendChild(ovSumTxt);
  overlaySum.append(ovSumLeft, createIcon('chevronDown', 16));

  const overlayBody = document.createElement('div');
  overlayBody.className = 'border-t-2 border-[var(--border-ink)] p-4 bg-[var(--bg-surface)] flex flex-col gap-3';

  const overlayUploadInput = document.createElement('input');
  overlayUploadInput.type = 'file';
  overlayUploadInput.accept = 'image/png,image/jpeg,image/webp,image/gif';
  overlayUploadInput.multiple = true;
  overlayUploadInput.className = 'sr-only';

  const ovUploadRow = document.createElement('div');
  ovUploadRow.className = 'flex flex-wrap items-center justify-between gap-2';

  const ovUploadBtn = document.createElement('button');
  ovUploadBtn.type = 'button';
  ovUploadBtn.className = 'trove-btn trove-btn-secondary !min-h-[40px] !px-3.5 text-xs';
  ovUploadBtn.appendChild(createIcon('upload', 15));
  const ovBtnSpan = document.createElement('span');
  ovBtnSpan.textContent = 'Upload Stiker / Elemen';
  ovUploadBtn.appendChild(ovBtnSpan);
  ovUploadBtn.addEventListener('click', () => overlayUploadInput.click());

  const ovHint = document.createElement('span');
  ovHint.className = 'text-[11px] font-semibold text-[var(--text-muted)]';
  ovHint.textContent = 'Seret langsung elemen di atas kanvas untuk mengatur posisi.';
  ovUploadRow.append(ovUploadBtn, ovHint);

  const overlayListEl = document.createElement('div');
  overlayListEl.className = 'flex flex-col gap-2.5';

  const renderOverlayControls = () => {
    overlayListEl.innerHTML = '';
    ovSumTxt.textContent =
      overlays.length > 0
        ? `Stiker / Elemen Kanvas (${overlays.length})`
        : 'Tambah Stiker / Elemen Bebas ke Kanvas';

    if (overlays.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'text-xs text-[var(--text-muted)]';
      empty.textContent = 'Belum ada elemen tambahan. Unggah PNG/JPG/WEBP untuk ditempel bebas ke kanvas.';
      overlayListEl.appendChild(empty);
      return;
    }

    overlays.forEach((ov) => {
      const itemBox = document.createElement('div');
      const isSelected = ov.id === selectedOverlayId;
      itemBox.className = isSelected
        ? 'rounded-xl border-2 border-[var(--border-ink)] ring-2 ring-[var(--pop-yellow)] bg-[var(--bg-canvas)] p-3 flex flex-col gap-2.5'
        : 'rounded-xl border-2 border-[var(--border-ink)]/40 bg-[var(--bg-canvas)] p-3 flex flex-col gap-2.5';

      const top = document.createElement('div');
      top.className = 'flex items-center justify-between gap-2';

      const nameBtn = document.createElement('button');
      nameBtn.type = 'button';
      nameBtn.className = 'flex items-center gap-2 min-w-0 text-left cursor-pointer';
      const thumb = document.createElement('img');
      thumb.src = ov.url;
      thumb.alt = ov.name;
      thumb.className = 'w-8 h-8 rounded-md object-contain border border-[var(--border-ink)]/30 bg-white shrink-0';
      const nameLbl = document.createElement('span');
      nameLbl.className = 'text-xs font-extrabold truncate text-[var(--text-primary)]';
      nameLbl.textContent = ov.name;
      nameBtn.append(thumb, nameLbl);
      nameBtn.addEventListener('click', () => {
        selectedOverlayId = ov.id;
        renderOverlayControls();
      });

      const actBtns = document.createElement('div');
      actBtns.className = 'flex items-center gap-1.5 shrink-0';

      const visBtn = document.createElement('button');
      visBtn.type = 'button';
      visBtn.className = 'p-1.5 rounded-lg border border-[var(--border-ink)]/40 bg-[var(--bg-surface-muted)] cursor-pointer';
      visBtn.setAttribute('aria-label', ov.visible ? 'Sembunyikan elemen' : 'Tampilkan elemen');
      visBtn.appendChild(createIcon(ov.visible ? 'eye' : 'eyeOff', 14));
      visBtn.addEventListener('click', () => {
        ov.visible = !ov.visible;
        renderOverlayControls();
        renderCurrentCanvasFrame();
        if (activeMode === 'image') exportCanvasToPngBlob();
      });

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'p-1.5 rounded-lg border border-[var(--border-ink)]/40 bg-[var(--state-error-bg)] text-[var(--state-error-text)] cursor-pointer';
      delBtn.setAttribute('aria-label', 'Hapus elemen');
      delBtn.appendChild(createIcon('trash', 14));
      delBtn.addEventListener('click', () => {
        URL.revokeObjectURL(ov.url);
        managedObjectUrls.delete(ov.url);
        overlays = overlays.filter((x) => x.id !== ov.id);
        if (selectedOverlayId === ov.id) selectedOverlayId = overlays[0]?.id || '';
        renderOverlayControls();
        renderCurrentCanvasFrame();
        if (activeMode === 'image') exportCanvasToPngBlob();
      });

      actBtns.append(visBtn, delBtn);
      top.append(nameBtn, actBtns);

      const sliders = document.createElement('div');
      sliders.className = 'grid grid-cols-2 sm:grid-cols-3 gap-2 text-[11px] font-bold';

      const makeMiniRange = (lbl, min, max, val, suffix, onVal) => {
        const g = document.createElement('label');
        g.className = 'flex flex-col gap-1';
        const row = document.createElement('span');
        row.className = 'flex items-center justify-between text-[var(--text-secondary)]';
        const t = document.createElement('span');
        t.textContent = lbl;
        const vSpan = document.createElement('span');
        vSpan.className = 'font-mono tabular-nums';
        vSpan.textContent = `${val}${suffix}`;
        row.append(t, vSpan);

        const inp = document.createElement('input');
        inp.type = 'range';
        inp.min = String(min);
        inp.max = String(max);
        inp.value = String(val);
        inp.className = 'w-full accent-[#111111] dark:accent-[#FFD014] cursor-pointer';
        inp.addEventListener('input', () => {
          const num = Number(inp.value);
          vSpan.textContent = `${num}${suffix}`;
          onVal(num);
          showPreviewArea();
          renderCurrentCanvasFrame();
        });
        inp.addEventListener('change', () => {
          if (activeMode === 'image') exportCanvasToPngBlob();
        });
        g.append(row, inp);
        return g;
      };

      sliders.append(
        makeMiniRange('Posisi X', 5, 95, ov.xPct, '%', (n) => (ov.xPct = n)),
        makeMiniRange('Posisi Y', 5, 95, ov.yPct, '%', (n) => (ov.yPct = n)),
        makeMiniRange('Ukuran', 6, 85, ov.scalePct, '%', (n) => (ov.scalePct = n)),
        makeMiniRange('Rotasi', -180, 180, ov.rotationDeg, '°', (n) => (ov.rotationDeg = n)),
        makeMiniRange('Opasitas', 10, 100, ov.opacityPct, '%', (n) => (ov.opacityPct = n))
      );

      itemBox.append(top, sliders);
      overlayListEl.appendChild(itemBox);
    });
  };

  overlayUploadInput.addEventListener('change', () => {
    const files = Array.from(overlayUploadInput.files || []);
    files.forEach((f) => {
      if (!f.type.startsWith('image/')) return;
      const objUrl = trackUrl(URL.createObjectURL(f));
      const img = new Image();
      img.onload = () => {
        if (isDisposed) return;
        const entry = {
          id: `ov-${overlaySeq++}`,
          name: f.name,
          url: objUrl,
          img,
          xPct: 76,
          yPct: 50,
          scalePct: 28,
          rotationDeg: 0,
          opacityPct: 100,
          visible: true,
        };
        overlays.push(entry);
        selectedOverlayId = entry.id;
        overlayPanel.open = true;
        renderOverlayControls();
        showPreviewArea();
        renderCurrentCanvasFrame();
        if (activeMode === 'image') exportCanvasToPngBlob();
        showToast?.(`Elemen "${f.name}" ditambahkan`);
      };
      img.onerror = () => {
        URL.revokeObjectURL(objUrl);
        managedObjectUrls.delete(objUrl);
        showToast?.('Gagal memuat file gambar elemen.', 'error');
      };
      img.src = objUrl;
    });
    overlayUploadInput.value = '';
  });

  overlayBody.append(overlayUploadInput, ovUploadRow, overlayListEl);
  overlayPanel.append(overlaySum, overlayBody);
  renderOverlayControls();

  // =========================================================================
  // 3. PANEL BACKGROUND VIDEO & ANIMASI TEKS
  // =========================================================================
  const videoBgSection = document.createElement('div');
  videoBgSection.className =
    'hidden rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-surface-muted)] p-4 flex flex-col gap-3.5';

  const vHead = document.createElement('div');
  vHead.className = 'flex items-center justify-between gap-2 flex-wrap';
  const vTitle = document.createElement('span');
  vTitle.className = 'text-xs sm:text-sm font-extrabold text-[var(--text-primary)] inline-flex items-center gap-2';
  vTitle.appendChild(createIcon('video', 16));
  const vTitleSpan = document.createElement('span');
  vTitleSpan.textContent = 'Background Video & Animasi';
  vTitle.appendChild(vTitleSpan);

  const bgVidInput = document.createElement('input');
  bgVidInput.type = 'file';
  bgVidInput.accept = 'video/mp4,video/webm,video/quicktime';
  bgVidInput.className = 'sr-only';

  const bgVidBtns = document.createElement('div');
  bgVidBtns.className = 'flex flex-wrap items-center gap-2';

  const uploadVidBtn = document.createElement('button');
  uploadVidBtn.type = 'button';
  uploadVidBtn.className = 'trove-btn trove-btn-secondary !min-h-[38px] !px-3 text-xs';
  uploadVidBtn.appendChild(createIcon('upload', 14));
  const uvSpan = document.createElement('span');
  uvSpan.textContent = 'Upload Video Latar';
  uploadVidBtn.appendChild(uvSpan);
  uploadVidBtn.addEventListener('click', () => bgVidInput.click());

  const clearVidBtn = document.createElement('button');
  clearVidBtn.type = 'button';
  clearVidBtn.className = 'hidden px-3 py-1.5 rounded-lg border-2 border-[var(--border-ink)] bg-[var(--state-error-bg)] text-[var(--state-error-text)] text-xs font-extrabold cursor-pointer';
  clearVidBtn.textContent = 'Hapus Video';

  bgVidBtns.append(uploadVidBtn, clearVidBtn);
  vHead.append(vTitle, bgVidBtns);

  const bgVidStatus = document.createElement('p');
  bgVidStatus.className = 'text-xs font-semibold text-[var(--text-secondary)]';
  bgVidStatus.textContent = 'Opsional: unggah MP4/WebM untuk dijadikan latar video bergerak di belakang kutipan atau lirik.';

  bgVidInput.addEventListener('change', () => {
    const f = bgVidInput.files?.[0];
    if (!f) return;
    if (!f.type.startsWith('video/')) {
      showToast?.('Pilih file video MP4 atau WebM yang valid.', 'error');
      return;
    }
    if (bgVideoUrl) {
      URL.revokeObjectURL(bgVideoUrl);
      managedObjectUrls.delete(bgVideoUrl);
    }
    bgVideoUrl = trackUrl(URL.createObjectURL(f));
    bgVideoEl.src = bgVideoUrl;
    bgVideoEl.onloadeddata = () => {
      if (isDisposed) return;
      bgVidStatus.textContent = `Video aktif: ${f.name} (${bgVideoEl.videoWidth}×${bgVideoEl.videoHeight})`;
      clearVidBtn.classList.remove('hidden');
      if (activeMode === 'video' && textColor === '#0e0e11') {
        textColor = '#ffffff';
        syncTextColorBtn();
      }
      showPreviewArea();
      renderCurrentCanvasFrame();
    };
    bgVidInput.value = '';
  });

  clearVidBtn.addEventListener('click', () => {
    try {
      bgVideoEl.pause();
      bgVideoEl.removeAttribute('src');
      bgVideoEl.load();
    } catch {
      // ignore
    }
    if (bgVideoUrl) {
      URL.revokeObjectURL(bgVideoUrl);
      managedObjectUrls.delete(bgVideoUrl);
      bgVideoUrl = '';
    }
    clearVidBtn.classList.add('hidden');
    bgVidStatus.textContent = 'Opsional: unggah MP4/WebM untuk dijadikan latar video bergerak.';
    renderCurrentCanvasFrame();
  });

  const makeRangeControl = (lbl, min, max, step, val, suffix, onChange) => {
    const g = document.createElement('label');
    g.className = 'flex flex-col gap-1 text-xs font-bold text-[var(--text-secondary)]';
    const top = document.createElement('span');
    top.className = 'flex items-center justify-between';
    const t = document.createElement('span');
    t.textContent = lbl;
    const v = document.createElement('span');
    v.className = 'font-mono tabular-nums text-[var(--text-primary)]';
    v.textContent = `${val}${suffix}`;
    top.append(t, v);

    const inp = document.createElement('input');
    inp.type = 'range';
    inp.min = String(min);
    inp.max = String(max);
    inp.step = String(step);
    inp.value = String(val);
    inp.className = 'w-full accent-[#111111] dark:accent-[#FFD014] cursor-pointer';
    inp.addEventListener('input', () => {
      const n = Number(inp.value);
      v.textContent = `${n}${suffix}`;
      onChange(n);
      renderCurrentCanvasFrame();
    });
    g.append(top, inp);
    return { g, inp, v };
  };

  const videoAnimControls = document.createElement('div');
  videoAnimControls.className = 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-1';

  videoAnimControls.append(
    makeSelectControl(
      'Efek Muncul Teks',
      [
        { v: 'word', t: 'Per Kata Perlahan' },
        { v: 'fade', t: 'Fade Halus' },
        { v: 'typewriter', t: 'Ketikan Halus' },
      ],
      revealMode,
      (v) => {
        revealMode = v;
        renderCurrentCanvasFrame();
      }
    ),
    makeRangeControl('Durasi Muncul Teks', 1, 10, 0.5, revealDurationSec, 'd', (n) => {
      revealDurationSec = n;
    }).g,
    makeRangeControl('Total Durasi Video', 3, 20, 1, videoTotalDurationSec, 'd', (n) => {
      videoTotalDurationSec = n;
      videoScrub.max = String(n);
    }).g,
    makeRangeControl('Gelap Video Latar', 0, 80, 2, videoDimPct, '%', (n) => {
      videoDimPct = n;
    }).g
  );

  const songDimControlWrap = document.createElement('div');
  songDimControlWrap.className = 'hidden pt-1 max-w-xs';
  songDimControlWrap.appendChild(
    makeRangeControl('Gelap Video Latar', 0, 80, 2, videoDimPct, '%', (n) => {
      videoDimPct = n;
    }).g
  );

  videoBgSection.append(bgVidInput, vHead, bgVidStatus, videoAnimControls, songDimControlWrap);

  // =========================================================================
  // 4. PANEL KHUSUS MODE LAGU & LIRIK (CARI LANGSUNG TANPA WAJIB UPLOAD MP3)
  // =========================================================================
  const songSection = document.createElement('div');
  songSection.className =
    'hidden rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-surface-muted)] p-4 flex flex-col gap-4';

  const mp3Input = document.createElement('input');
  mp3Input.id = 'winquote-mp3-input';
  mp3Input.type = 'file';
  mp3Input.accept = 'audio/*,.mp3,.m4a,.wav,.ogg';
  mp3Input.className = 'sr-only';

  // Baris Pencarian Lagu Langsung (Tanpa Upload MP3)
  const searchHeaderRow = document.createElement('div');
  searchHeaderRow.className = 'flex flex-col sm:flex-row sm:items-center justify-between gap-2';

  const searchTitleCol = document.createElement('div');
  searchTitleCol.className = 'flex flex-col gap-0.5';
  const searchHeading = document.createElement('span');
  searchHeading.className = 'text-sm font-extrabold text-[var(--text-primary)] inline-flex items-center gap-2';
  searchHeading.appendChild(createIcon('music', 16));
  const sHeadSpan = document.createElement('span');
  sHeadSpan.textContent = 'Cari Lagu & Lirik (Tanpa Wajib Upload MP3)';
  searchHeading.appendChild(sHeadSpan);

  const searchSub = document.createElement('p');
  searchSub.className = 'text-xs font-semibold text-[var(--text-secondary)]';
  searchSub.textContent =
    'Cari judul lagu & artis, pilih hasilnya, langsung putar audio + lirik otomatis. Upload MP3 hanya opsional.';
  searchTitleCol.append(searchHeading, searchSub);

  const mp3UploadBtn = document.createElement('button');
  mp3UploadBtn.type = 'button';
  mp3UploadBtn.id = 'winquote-mp3-btn';
  mp3UploadBtn.className = 'trove-btn trove-btn-secondary !min-h-[38px] !px-3.5 text-xs shrink-0';
  mp3UploadBtn.appendChild(createIcon('upload', 14));
  const mp3BtnTxt = document.createElement('span');
  mp3BtnTxt.textContent = 'Upload MP3 (Opsional)';
  mp3UploadBtn.appendChild(mp3BtnTxt);
  mp3UploadBtn.addEventListener('click', () => mp3Input.click());

  searchHeaderRow.append(searchTitleCol, mp3UploadBtn);

  // Input Pencarian Katalog Lagu
  const songSearchBar = document.createElement('div');
  songSearchBar.className = 'flex flex-col sm:flex-row items-stretch sm:items-center gap-2';

  const songSearchInput = document.createElement('input');
  songSearchInput.id = 'winquote-song-search-input';
  songSearchInput.type = 'text';
  songSearchInput.placeholder = 'Ketik judul lagu & artis, misal: Blank Space Taylor Swift';
  songSearchInput.className =
    'flex-1 min-w-0 min-h-[42px] px-3.5 rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-canvas)] text-xs sm:text-sm font-bold text-[var(--text-primary)] shadow-[2px_2px_0_0_var(--shadow-ink)] focus:outline-none focus:ring-2 focus:ring-[var(--pop-yellow)]';

  const songSearchBtn = document.createElement('button');
  songSearchBtn.type = 'button';
  songSearchBtn.id = 'winquote-song-search-btn';
  songSearchBtn.className = 'trove-btn trove-btn-primary !min-h-[42px] !px-4 text-xs sm:text-sm shrink-0 justify-center';
  songSearchBtn.appendChild(createIcon('search', 16));
  const ssBtnTxt = document.createElement('span');
  ssBtnTxt.textContent = 'Cari Lagu';
  songSearchBtn.appendChild(ssBtnTxt);

  songSearchBar.append(songSearchInput, songSearchBtn);

  // Daftar Hasil Pencarian Lagu
  const songResultsWrap = document.createElement('div');
  songResultsWrap.className = 'hidden flex flex-col gap-2 max-h-64 overflow-y-auto pr-1';

  // Pengalih Sumber Audio (Clip Audio Siap Export vs Lagu Penuh YouTube vs MP3 Lokal)
  const audioSourceBar = document.createElement('div');
  audioSourceBar.className = 'hidden flex flex-wrap items-center gap-2';
  const audioSourceLabel = document.createElement('span');
  audioSourceLabel.className = 'text-xs font-extrabold text-[var(--text-secondary)] mr-1';
  audioSourceLabel.textContent = 'Sumber Suara:';

  const srcPreviewBtn = document.createElement('button');
  srcPreviewBtn.type = 'button';
  const srcYtBtn = document.createElement('button');
  srcYtBtn.type = 'button';
  const srcLocalBtn = document.createElement('button');
  srcLocalBtn.type = 'button';

  const syncAudioSourceButtons = () => {
    srcPreviewBtn.classList.toggle('hidden', !previewAudioProxyUrl);
    srcYtBtn.classList.toggle('hidden', !ytVideoId);
    srcLocalBtn.classList.toggle('hidden', !audioFileUrl);

    const anyAvailable = Boolean(previewAudioProxyUrl || ytVideoId || audioFileUrl);
    audioSourceBar.classList.toggle('hidden', !anyAvailable);

    const applyChipStyle = (btn, active) => {
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
      btn.className = active
        ? 'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border-2 border-[var(--border-ink)] bg-[var(--pop-yellow)] text-[#111111] text-xs font-extrabold shadow-[2px_2px_0_0_var(--shadow-ink)] cursor-pointer'
        : 'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border-2 border-[var(--border-ink)]/45 bg-[var(--bg-canvas)] text-[var(--text-secondary)] text-xs font-bold cursor-pointer hover:border-[var(--border-ink)]';
    };

    applyChipStyle(srcPreviewBtn, audioSourceMode === 'preview');
    applyChipStyle(srcYtBtn, audioSourceMode === 'youtube');
    applyChipStyle(srcLocalBtn, audioSourceMode === 'local');
  };

  srcPreviewBtn.append(createIcon('radio', 13), (() => { const s = document.createElement('span'); s.textContent = 'Clip Audio (Bisa Export Video)'; return s; })());
  srcYtBtn.append(createIcon('play', 13), (() => { const s = document.createElement('span'); s.textContent = 'Lagu Penuh (YouTube)'; return s; })());
  srcLocalBtn.append(createIcon('music', 13), (() => { const s = document.createElement('span'); s.textContent = 'MP3 Lokal'; return s; })());

  srcPreviewBtn.addEventListener('click', () => {
    if (!previewAudioProxyUrl) return;
    stopPlaybackLoop();
    audioSourceMode = 'preview';
    audioEl.src = previewAudioProxyUrl;
    audioEl.load();
    syncAudioSourceButtons();
    syncPlayBtnUI();
    syncTimeDisplay();
    renderCurrentCanvasFrame();
  });

  srcYtBtn.addEventListener('click', async () => {
    if (!ytVideoId) return;
    stopPlaybackLoop();
    audioSourceMode = 'youtube';
    syncAudioSourceButtons();
    syncPlayBtnUI();
    await ensureWinquoteYtPlayer(ytVideoId, false);
    syncTimeDisplay();
    renderCurrentCanvasFrame();
  });

  srcLocalBtn.addEventListener('click', () => {
    if (!audioFileUrl) return;
    stopPlaybackLoop();
    audioSourceMode = 'local';
    audioEl.src = audioFileUrl;
    audioEl.load();
    syncAudioSourceButtons();
    syncPlayBtnUI();
    syncTimeDisplay();
    renderCurrentCanvasFrame();
  });

  audioSourceBar.append(audioSourceLabel, srcPreviewBtn, srcYtBtn, srcLocalBtn);

  // Input Judul & Artis Editable + Ambil Lirik Ulang
  const songMetaGrid = document.createElement('div');
  songMetaGrid.className = 'grid grid-cols-1 sm:grid-cols-[1fr_1fr_auto] gap-2.5 items-end';

  const makeTextField = (id, lbl, ph) => {
    const g = document.createElement('div');
    g.className = 'flex flex-col gap-1';
    const l = document.createElement('label');
    l.htmlFor = id;
    l.className = 'text-xs font-extrabold text-[var(--text-secondary)]';
    l.textContent = lbl;
    const inp = document.createElement('input');
    inp.id = id;
    inp.type = 'text';
    inp.placeholder = ph;
    inp.className =
      'min-h-[40px] px-3 rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-canvas)] text-xs sm:text-sm font-bold text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--pop-yellow)]';
    g.append(l, inp);
    return { g, inp };
  };

  const titleField = makeTextField('winquote-song-title', 'Judul Lagu', 'Misal: Blank Space');
  const artistField = makeTextField('winquote-song-artist', 'Artis', 'Misal: Taylor Swift');

  const refetchBtn = document.createElement('button');
  refetchBtn.type = 'button';
  refetchBtn.className = 'trove-btn trove-btn-secondary !min-h-[40px] !px-4 text-xs';
  refetchBtn.appendChild(createIcon('refresh', 15));
  const rfTxt = document.createElement('span');
  rfTxt.textContent = 'Cari Lirik & Cover';
  refetchBtn.appendChild(rfTxt);

  titleField.inp.addEventListener('input', () => {
    songTitle = titleField.inp.value;
    renderCurrentCanvasFrame();
  });
  artistField.inp.addEventListener('input', () => {
    songArtist = artistField.inp.value;
    renderCurrentCanvasFrame();
  });

  songMetaGrid.append(titleField.g, artistField.g, refetchBtn);

  const songStatusBanner = document.createElement('div');
  songStatusBanner.className =
    'hidden rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-surface)] px-3.5 py-2.5 text-xs font-bold text-[var(--text-primary)] flex items-center gap-2';

  // Pemilih Cover Album (Album Cover + YTPlay + Pinterest)
  const coverPickerWrap = document.createElement('div');
  coverPickerWrap.className = 'hidden flex flex-col gap-2';
  const coverPickerTitle = document.createElement('span');
  coverPickerTitle.className = 'text-xs font-extrabold text-[var(--text-secondary)]';
  coverPickerTitle.textContent = 'Pilih Cover Lagu (atau gunakan tombol Upload Foto di atas)';
  const coverThumbStrip = document.createElement('div');
  coverThumbStrip.className = 'flex items-center gap-2.5 overflow-x-auto pb-1';
  coverPickerWrap.append(coverPickerTitle, coverThumbStrip);

  // Sinkronisasi Offset & Daftar Lirik Interaktif
  const offsetRangeCtrl = makeRangeControl(
    'Geser Sinkronisasi Lirik (detik)',
    -60,
    240,
    0.5,
    lyricOffsetSec,
    'd',
    (n) => {
      lyricOffsetSec = n;
    }
  );

  const interactiveLyricsWrap = document.createElement('div');
  interactiveLyricsWrap.className = 'hidden flex flex-col gap-1.5';
  const ilHeader = document.createElement('div');
  ilHeader.className = 'flex items-center justify-between gap-2 flex-wrap';
  const ilTitle = document.createElement('span');
  ilTitle.className = 'text-xs font-extrabold text-[var(--text-secondary)]';
  ilTitle.textContent = 'Klik baris lirik untuk melompat atau menyamakan timing Clip Audio:';
  const ilResetBtn = document.createElement('button');
  ilResetBtn.type = 'button';
  ilResetBtn.className =
    'text-[11px] font-extrabold px-2.5 py-1 rounded-lg border border-[var(--border-ink)] bg-[var(--bg-canvas)] cursor-pointer hover:bg-[var(--pop-yellow)]';
  ilResetBtn.textContent = 'Reset Offset (0d)';
  ilResetBtn.addEventListener('click', () => {
    lyricOffsetSec = 0;
    offsetRangeCtrl.inp.value = '0';
    offsetRangeCtrl.v.textContent = '0d';
    renderCurrentCanvasFrame();
  });
  ilHeader.append(ilTitle, ilResetBtn);

  const interactiveLyricsList = document.createElement('div');
  interactiveLyricsList.className =
    'max-h-44 overflow-y-auto rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-canvas)] p-2 flex flex-col gap-1';

  interactiveLyricsWrap.append(ilHeader, interactiveLyricsList);

  const lrcDetails = document.createElement('details');
  lrcDetails.className =
    'rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-surface)] overflow-hidden';
  const lrcSum = document.createElement('summary');
  lrcSum.className =
    'px-3.5 py-2.5 text-xs font-extrabold cursor-pointer select-none flex items-center justify-between';
  lrcSum.innerHTML = '<span>Lihat / Sunting Teks Lirik & Timestamp LRC</span>';
  lrcSum.appendChild(createIcon('chevronDown', 15));

  const lrcBody = document.createElement('div');
  lrcBody.className = 'border-t-2 border-[var(--border-ink)] p-3 flex flex-col gap-2';
  const lrcTextarea = document.createElement('textarea');
  lrcTextarea.rows = 5;
  lrcTextarea.placeholder = '[00:12.00] Contoh baris lirik tersinkronisasi\natau tempel lirik biasa per baris';
  lrcTextarea.className =
    'w-full p-2.5 rounded-lg border border-[var(--border-ink)] bg-[var(--bg-canvas)] font-mono text-xs text-[var(--text-primary)] focus:outline-none';
  lrcTextarea.addEventListener('input', () => {
    const val = lrcTextarea.value.trim();
    const parsedLrc = parseLrc(val);
    if (parsedLrc.length > 0) {
      lyricsData = {
        ...lyricsData,
        status: 'synced',
        lines: parsedLrc,
        plainLines: parsedLrc.map((l) => l.text),
      };
    } else if (val) {
      const pLines = val.split(/\r?\n/).filter((x) => x.trim());
      lyricsData = {
        ...lyricsData,
        status: 'synced',
        isEstimatedTiming: true,
        lines: buildTimedLinesFromPlain(pLines, songDuration || 180),
        plainLines: pLines,
      };
    } else {
      lyricsData = { status: 'unavailable', lines: [], plainLines: [] };
    }
    renderInteractiveLyricsList();
    renderCurrentCanvasFrame();
  });
  lrcBody.appendChild(lrcTextarea);
  lrcDetails.append(lrcSum, lrcBody);

  songSection.append(
    mp3Input,
    searchHeaderRow,
    songSearchBar,
    songResultsWrap,
    audioSourceBar,
    songMetaGrid,
    songStatusBanner,
    coverPickerWrap,
    offsetRangeCtrl.g,
    interactiveLyricsWrap,
    lrcDetails
  );

  const renderInteractiveLyricsList = () => {
    interactiveLyricsList.innerHTML = '';
    const lines =
      Array.isArray(lyricsData?.lines) && lyricsData.lines.length > 0
        ? lyricsData.lines
        : [];
    if (lines.length === 0) {
      interactiveLyricsWrap.classList.add('hidden');
      return;
    }
    interactiveLyricsWrap.classList.remove('hidden');

    lines.slice(0, 120).forEach((ln) => {
      const row = document.createElement('div');
      row.className =
        'flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg hover:bg-[var(--bg-surface-muted)] text-xs';

      const jumpBtn = document.createElement('button');
      jumpBtn.type = 'button';
      jumpBtn.className = 'flex items-center gap-2 min-w-0 flex-1 text-left cursor-pointer';
      const tsBadge = document.createElement('span');
      tsBadge.className =
        'font-mono text-[11px] font-extrabold text-[var(--text-muted)] shrink-0 tabular-nums';
      tsBadge.textContent = fmtMmSs(ln.time);
      const txtSpan = document.createElement('span');
      txtSpan.className = 'font-bold text-[var(--text-primary)] truncate';
      txtSpan.textContent = ln.text;
      jumpBtn.append(tsBadge, txtSpan);

      jumpBtn.addEventListener('click', () => {
        if (audioSourceMode === 'youtube' && ytPlayer && ytReady) {
          ytTimeSec = ln.time;
          try {
            ytPlayer.seekTo(ln.time, true);
          } catch {
            // ignore
          }
        } else if (audioSourceMode === 'local' && audioFileUrl) {
          audioEl.currentTime = Math.min(ln.time, audioEl.duration || ln.time);
        } else {
          // Pada Clip Audio 30d, klik baris menyinkronkan lirik agar mulai dari baris ini pada 0:00
          lyricOffsetSec = Math.round(ln.time * 10) / 10;
          offsetRangeCtrl.inp.value = String(lyricOffsetSec);
          offsetRangeCtrl.v.textContent = `${lyricOffsetSec}d`;
          showToast?.(`Lirik disinkronkan mulai "${ln.text}"`);
        }
        syncTimeDisplay();
        renderCurrentCanvasFrame();
      });

      const syncHereBtn = document.createElement('button');
      syncHereBtn.type = 'button';
      syncHereBtn.className =
        'px-2 py-0.5 rounded-md border border-[var(--border-ink)]/50 bg-[var(--bg-surface)] text-[10px] font-extrabold text-[var(--text-primary)] hover:bg-[var(--pop-yellow)] cursor-pointer shrink-0';
      syncHereBtn.textContent = 'Mulai di sini';
      syncHereBtn.addEventListener('click', () => {
        const curAudioT = getCurrentSongTime();
        lyricOffsetSec = Math.round((ln.time - curAudioT) * 10) / 10;
        offsetRangeCtrl.inp.value = String(Math.max(-60, Math.min(240, lyricOffsetSec)));
        offsetRangeCtrl.v.textContent = `${lyricOffsetSec}d`;
        renderCurrentCanvasFrame();
        showToast?.(`Baris "${ln.text.slice(0, 28)}..." disamakan ke detik sekarang`);
      });

      row.append(jumpBtn, syncHereBtn);
      interactiveLyricsList.appendChild(row);
    });
  };

  const selectAlbumCover = async (coverObj) => {
    if (!coverObj || !coverObj.url) return;
    activeCoverUrl = coverObj.url;
    activeCoverSource = coverObj.source || '';
    renderCoverStrip();
    const img = await loadCorsSafeImage(coverObj.url);
    if (isDisposed) return;
    if (activeCoverUrl === coverObj.url) {
      activeCoverImg = img;
      renderCurrentCanvasFrame();
    }
  };

  const renderCoverStrip = () => {
    coverThumbStrip.innerHTML = '';
    if (coverCandidates.length === 0) {
      coverPickerWrap.classList.add('hidden');
      return;
    }
    coverPickerWrap.classList.remove('hidden');
    coverCandidates.forEach((c) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      const isSelected = c.url === activeCoverUrl;
      btn.className = isSelected
        ? 'shrink-0 flex flex-col items-center gap-1 p-1.5 rounded-xl border-2 border-[var(--border-ink)] ring-2 ring-[var(--pop-yellow)] bg-[var(--bg-surface)] cursor-pointer'
        : 'shrink-0 flex flex-col items-center gap-1 p-1.5 rounded-xl border-2 border-[var(--border-ink)]/30 bg-[var(--bg-canvas)] opacity-75 hover:opacity-100 cursor-pointer';

      const img = document.createElement('img');
      img.src = c.url;
      img.alt = c.title;
      img.referrerPolicy = 'no-referrer';
      img.className = 'w-14 h-14 rounded-lg object-cover block';

      const badge = document.createElement('span');
      badge.className = 'text-[10px] font-extrabold text-[var(--text-primary)]';
      badge.textContent = c.source;

      btn.append(img, badge);
      btn.addEventListener('click', () => {
        if (customPhotoImg) {
          showToast?.('Cover dipilih! Klik "Pakai Cover Lagu" di atas jika ingin mengganti fotomu.');
        }
        selectAlbumCover(c);
      });
      coverThumbStrip.appendChild(btn);
    });
  };

  const bindAudioEvents = () => {
    audioEl.onloadedmetadata = () => {
      if (isDisposed) return;
      if (Number.isFinite(audioEl.duration) && audioEl.duration > 0) {
        songDuration = audioEl.duration;
        songScrub.max = String(Math.max(1, songDuration));
      }
      syncTimeDisplay();
      renderCurrentCanvasFrame();
    };
    audioEl.onended = () => {
      stopPlaybackLoop();
      syncPlayBtnUI();
      renderCurrentCanvasFrame();
    };
  };
  bindAudioEvents();

  const runSongLookup = async ({
    embeddedCoverUrl = '',
    preferredCoverUrl = '',
    preserveAudioSource = false,
  } = {}) => {
    const t = titleField.inp.value.trim();
    const a = artistField.inp.value.trim();
    songTitle = t;
    songArtist = a;
    if (!t && !a) {
      showToast?.('Isi judul lagu atau cari lagu terlebih dahulu.', 'error');
      return;
    }

    if (songLookupAbort) songLookupAbort.abort();
    songLookupAbort = new AbortController();

    songStatusBanner.classList.remove('hidden');
    songStatusBanner.innerHTML = '';
    songStatusBanner.appendChild(createIcon('loader', 15, 'trove-spin shrink-0'));
    const loadTxt = document.createElement('span');
    loadTxt.textContent = `Mengambil lirik lengkap & audio untuk "${[a, t].filter(Boolean).join(' - ')}"...`;
    songStatusBanner.appendChild(loadTxt);

    try {
      const res = await resolveSongLyricsAndCovers(
        {
          title: t,
          artist: a,
          durationSeconds: songDuration,
          embeddedCoverUrl,
          preferredCoverUrl,
        },
        { signal: songLookupAbort.signal }
      );
      if (isDisposed) return;

      lyricsData = res.lyrics || { status: 'unavailable', lines: [], plainLines: [] };
      if (lyricsData.status === 'synced' && Array.isArray(lyricsData.lines)) {
        lrcTextarea.value = lyricsData.lines
          .map((l) => {
            const m = Math.floor(l.time / 60);
            const s = (l.time % 60).toFixed(2).padStart(5, '0');
            return `[${String(m).padStart(2, '0')}:${s}] ${l.text}`;
          })
          .join('\n');
      } else if (Array.isArray(lyricsData.plainLines) && lyricsData.plainLines.length > 0) {
        lrcTextarea.value = lyricsData.plainLines.join('\n');
      } else {
        lrcTextarea.value = '';
      }

      if (res.matchedTitle && !t) {
        songTitle = res.matchedTitle;
        titleField.inp.value = songTitle;
      }
      if (res.matchedArtist && !a) {
        songArtist = res.matchedArtist;
        artistField.inp.value = songArtist;
      }

      if (res.previewAudioUrl && !previewAudioRawUrl) {
        previewAudioRawUrl = res.previewAudioUrl;
        previewAudioProxyUrl = buildProxiedAudioUrl(res.previewAudioUrl);
      }
      if (res.ytVideoId && !ytVideoId) {
        ytVideoId = res.ytVideoId;
      }
      if (!preserveAudioSource && audioSourceMode === 'none') {
        if (previewAudioProxyUrl) {
          audioSourceMode = 'preview';
          audioEl.src = previewAudioProxyUrl;
          audioEl.load();
        } else if (ytVideoId) {
          audioSourceMode = 'youtube';
        }
      }
      if (!songDuration && res.matchedDuration) {
        songDuration = res.matchedDuration;
      }
      syncAudioSourceButtons();

      coverCandidates = res.covers || [];
      renderCoverStrip();
      if (res.primaryCover) {
        await selectAlbumCover(res.primaryCover);
      } else {
        activeCoverUrl = '';
        activeCoverSource = '';
        activeCoverImg = null;
      }

      renderInteractiveLyricsList();

      const lyricStatusLabel =
        lyricsData.status === 'synced'
          ? lyricsData.isEstimatedTiming
            ? `Lirik siap (${lyricsData.lines.length} baris · auto-timing)`
            : `Lirik tersinkronisasi (${lyricsData.lines.length} baris)`
          : 'Lirik belum ditemukan (bisa isi manual di bawah)';
      const audioReadyLabel =
        audioSourceMode === 'local'
          ? 'Audio MP3 lokal'
          : previewAudioProxyUrl
            ? 'Audio siap putar & export'
            : ytVideoId
              ? 'Audio YouTube siap putar'
              : 'Tanpa audio (visual lirik tetap jalan)';

      songStatusBanner.innerHTML = '';
      songStatusBanner.appendChild(createIcon('checkCircle', 15, 'shrink-0 text-[#15803d]'));
      const doneTxt = document.createElement('span');
      doneTxt.textContent = `${lyricStatusLabel} · ${audioReadyLabel}`;
      songStatusBanner.appendChild(doneTxt);

      showPreviewArea();
      renderCurrentCanvasFrame();
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      songStatusBanner.innerHTML = '';
      songStatusBanner.appendChild(createIcon('alert', 15, 'shrink-0'));
      const errTxt = document.createElement('span');
      errTxt.textContent = 'Sebagian pencarian lirik/cover gagal. Kamu tetap bisa edit lirik manual atau putar audio.';
      songStatusBanner.appendChild(errTxt);
    }
  };

  const selectCatalogSong = async (track) => {
    stopPlaybackLoop();
    syncPlayBtnUI();

    songTitle = track.title;
    songArtist = track.artist;
    titleField.inp.value = track.title;
    artistField.inp.value = track.artist;
    songDuration = track.durationSeconds || 30;
    lyricOffsetSec = 0;
    offsetRangeCtrl.inp.value = '0';
    offsetRangeCtrl.v.textContent = '0d';

    previewAudioRawUrl = track.previewUrl || '';
    previewAudioProxyUrl = track.previewUrl ? buildProxiedAudioUrl(track.previewUrl) : '';
    ytVideoId = track.ytVideoId || '';
    ytTimeSec = 0;
    ytDurationSec = track.durationSeconds || 0;

    if (previewAudioProxyUrl) {
      audioSourceMode = 'preview';
      audioEl.src = previewAudioProxyUrl;
      audioEl.load();
    } else if (ytVideoId) {
      audioSourceMode = 'youtube';
      ensureWinquoteYtPlayer(ytVideoId, false).catch(() => {});
    } else if (audioFileUrl) {
      audioSourceMode = 'local';
    } else {
      audioSourceMode = 'none';
    }
    syncAudioSourceButtons();

    songResultsWrap.classList.add('hidden');
    showPreviewArea();
    renderCurrentCanvasFrame();

    await runSongLookup({
      preferredCoverUrl: track.coverUrl || '',
      preserveAudioSource: true,
    });
  };

  const renderSongSearchResults = () => {
    songResultsWrap.innerHTML = '';
    if (songSearchResults.length === 0) {
      songResultsWrap.classList.add('hidden');
      return;
    }
    songResultsWrap.classList.remove('hidden');

    songSearchResults.forEach((item) => {
      const card = document.createElement('button');
      card.type = 'button';
      card.className =
        'w-full p-2.5 rounded-xl border-2 border-[var(--border-ink)]/50 hover:border-[var(--border-ink)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-surface)] flex items-center gap-3 text-left cursor-pointer transition-all';

      const img = document.createElement('img');
      img.src = item.coverThumbUrl || item.coverUrl || '';
      img.alt = item.title;
      img.referrerPolicy = 'no-referrer';
      img.className = 'w-12 h-12 rounded-lg object-cover border border-[var(--border-ink)]/30 shrink-0 bg-black/20';

      const meta = document.createElement('div');
      meta.className = 'min-w-0 flex-1';
      const tEl = document.createElement('p');
      tEl.className = 'text-xs sm:text-sm font-extrabold text-[var(--text-primary)] truncate';
      tEl.textContent = item.title;
      const aEl = document.createElement('p');
      aEl.className = 'text-[11px] font-semibold text-[var(--text-secondary)] truncate';
      aEl.textContent = [item.artist, item.album].filter(Boolean).join(' · ');
      meta.append(tEl, aEl);

      const right = document.createElement('div');
      right.className = 'flex flex-col items-end gap-1 shrink-0';
      const srcBadge = document.createElement('span');
      srcBadge.className = item.previewUrl
        ? 'px-2 py-0.5 rounded-md bg-[var(--pop-green)] text-[#111111] border border-[var(--border-ink)] text-[10px] font-extrabold'
        : 'px-2 py-0.5 rounded-md bg-[var(--pop-yellow)] text-[#111111] border border-[var(--border-ink)] text-[10px] font-extrabold';
      srcBadge.textContent = item.source;
      const pickTxt = document.createElement('span');
      pickTxt.className = 'text-[11px] font-extrabold text-[var(--text-primary)]';
      pickTxt.textContent = 'Pilih →';
      right.append(srcBadge, pickTxt);

      card.append(img, meta, right);
      card.addEventListener('click', () => selectCatalogSong(item));
      songResultsWrap.appendChild(card);
    });
  };

  const runCatalogSongSearch = async () => {
    const q = songSearchInput.value.trim() || [artistField.inp.value.trim(), titleField.inp.value.trim()].filter(Boolean).join(' ').trim();
    if (!q) {
      showToast?.('Ketik judul lagu atau nama artis yang ingin dicari.', 'error');
      songSearchInput.focus();
      return;
    }

    if (catalogSearchAbort) catalogSearchAbort.abort();
    catalogSearchAbort = new AbortController();

    songSearchBtn.disabled = true;
    ssBtnTxt.textContent = 'Mencari...';
    songStatusBanner.classList.remove('hidden');
    songStatusBanner.innerHTML = '';
    songStatusBanner.appendChild(createIcon('loader', 15, 'trove-spin shrink-0'));
    const txt = document.createElement('span');
    txt.textContent = `Mencari lagu "${q}"...`;
    songStatusBanner.appendChild(txt);

    try {
      const results = await searchSongsCatalog(q, { signal: catalogSearchAbort.signal });
      if (isDisposed) return;
      songSearchResults = results;
      renderSongSearchResults();

      songStatusBanner.innerHTML = '';
      if (results.length === 0) {
        songStatusBanner.appendChild(createIcon('alert', 15, 'shrink-0'));
        const noTxt = document.createElement('span');
        noTxt.textContent = 'Lagu tidak ditemukan di katalog, coba ketik judul lagu & artis di kolom bawah lalu klik Cari Lirik & Cover.';
        songStatusBanner.appendChild(noTxt);
      } else {
        songStatusBanner.appendChild(createIcon('checkCircle', 15, 'shrink-0 text-[#15803d]'));
        const okTxt = document.createElement('span');
        okTxt.textContent = `Ditemukan ${results.length} lagu. Klik salah satu untuk memuat audio & lirik otomatis.`;
        songStatusBanner.appendChild(okTxt);
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      songStatusBanner.innerHTML = '';
      songStatusBanner.appendChild(createIcon('alert', 15, 'shrink-0'));
      const errTxt = document.createElement('span');
      errTxt.textContent = 'Pencarian lagu gagal. Coba lagi sebentar.';
      songStatusBanner.appendChild(errTxt);
    } finally {
      songSearchBtn.disabled = false;
      ssBtnTxt.textContent = 'Cari Lagu';
    }
  };

  songSearchBtn.addEventListener('click', runCatalogSongSearch);
  songSearchInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      runCatalogSongSearch();
    }
  });

  refetchBtn.addEventListener('click', () => runSongLookup());

  mp3Input.addEventListener('change', async () => {
    const file = mp3Input.files?.[0];
    if (!file) return;
    stopPlaybackLoop();

    if (audioFileUrl) {
      URL.revokeObjectURL(audioFileUrl);
      managedObjectUrls.delete(audioFileUrl);
    }
    audioFileUrl = trackUrl(URL.createObjectURL(file));
    audioSourceMode = 'local';
    audioEl.src = audioFileUrl;
    audioEl.load();
    syncAudioSourceButtons();

    const meta = await inspectAudioFileMetadata(file);
    if (isDisposed) return;
    if (meta.embeddedCoverUrl) trackUrl(meta.embeddedCoverUrl);
    songTitle = meta.title;
    songArtist = meta.artist;
    titleField.inp.value = meta.title;
    artistField.inp.value = meta.artist;
    searchSub.textContent = `MP3 Lokal: ${file.name} · "${meta.title}"${meta.artist ? ` — ${meta.artist}` : ''}`;

    showPreviewArea();
    renderCurrentCanvasFrame();
    await runSongLookup({ embeddedCoverUrl: meta.embeddedCoverUrl, preserveAudioSource: true });
    mp3Input.value = '';
  });

  // Tombol Generate / Putar Utama
  const generateBtn = document.createElement('button');
  generateBtn.type = 'submit';
  generateBtn.id = 'winquote-generate-btn';
  generateBtn.className =
    'trove-btn trove-btn-primary w-full min-h-[52px] text-sm sm:text-base justify-center';
  generateBtn.appendChild(createIcon('zap', 19));
  const genTxt = document.createElement('span');
  genTxt.textContent = 'Generate Quote';
  generateBtn.appendChild(genTxt);

  form.append(
    modeBar,
    styleSection,
    canvasControlGrid,
    photoUploadBar,
    lyricCardPanel,
    fontRow,
    textGroup,
    overlayPanel,
    videoBgSection,
    songSection,
    generateBtn
  );
  headerCard.appendChild(form);

  // =========================================================================
  // 5. AREA PRATINJAU INTERAKTIF, TRANSPORT VIDEO/LAGU, & EKSPOR
  // =========================================================================
  const outputCard = document.createElement('div');
  outputCard.className = 'trove-surface rounded-2xl p-5 sm:p-6 flex flex-col gap-4';

  const emptyState = document.createElement('div');
  emptyState.id = 'winquote-empty-state';
  emptyState.className =
    'rounded-xl border-2 border-dashed border-[var(--border-ink)]/40 bg-[var(--bg-surface-muted)] px-5 py-10 text-center flex flex-col items-center gap-3';

  const emptyIcon = document.createElement('div');
  emptyIcon.className = 'trove-icon-square accent-yellow';
  emptyIcon.appendChild(createIcon('monitor', 22));

  const emptyTitle = document.createElement('h2');
  emptyTitle.className = 'text-base sm:text-lg font-extrabold text-[var(--text-primary)]';
  emptyTitle.textContent = 'Pratinjau Quote Belum Dibuat';

  const emptyDesc = document.createElement('p');
  emptyDesc.className = 'text-xs sm:text-sm text-[var(--text-secondary)] max-w-md leading-relaxed';
  emptyDesc.textContent =
    'Pilih mode Gambar, Video Teks, atau Lagu & Lirik (cari lagu langsung tanpa perlu upload MP3!), atau coba Style 3 Lyric Card Video.';

  const emptyBtnRow = document.createElement('div');
  emptyBtnRow.className = 'flex flex-wrap items-center justify-center gap-2 mt-1';

  const sampleBtn = document.createElement('button');
  sampleBtn.type = 'button';
  sampleBtn.className = 'trove-btn trove-btn-secondary text-xs sm:text-sm';
  sampleBtn.appendChild(createIcon('sparkles', 16));
  const sampleTxt = document.createElement('span');
  sampleTxt.textContent = 'Contoh Quote "ANJAY"';
  sampleBtn.appendChild(sampleTxt);
  sampleBtn.addEventListener('click', () => {
    textArea.value = 'ANJAY';
    charCount.textContent = '5 / 320';
    validationMsg.classList.add('hidden');
    generateQuoteOutput();
  });

  const sampleLyricCardBtn = document.createElement('button');
  sampleLyricCardBtn.type = 'button';
  sampleLyricCardBtn.className = 'trove-btn trove-btn-primary text-xs sm:text-sm';
  sampleLyricCardBtn.appendChild(createIcon('music', 16));
  const slcTxt = document.createElement('span');
  slcTxt.textContent = 'Coba Lyric Card Video';
  sampleLyricCardBtn.appendChild(slcTxt);
  sampleLyricCardBtn.addEventListener('click', async () => {
    activeMode = 'song';
    selectedStyle = 'lyric-card';
    selectedAspect = '9:16';
    albumEffect = 'square';
    selectedFont = 'Serif';
    userPickedAspect = false;
    songSearchInput.value = 'Blank Space Taylor Swift';
    titleField.inp.value = 'Blank Space';
    artistField.inp.value = 'Taylor Swift';
    syncStyleSelection();
    syncAspectSelection();
    syncAlbumEffectButtons();
    syncFontSelection();
    syncModeUI();
    showPreviewArea();
    renderCurrentCanvasFrame();
    await runCatalogSongSearch();
    if (songSearchResults.length > 0) {
      await selectCatalogSong(songSearchResults[0]);
    } else {
      await runSongLookup();
    }
  });

  emptyBtnRow.append(sampleBtn, sampleLyricCardBtn);
  emptyState.append(emptyIcon, emptyTitle, emptyDesc, emptyBtnRow);

  const previewContainer = document.createElement('div');
  previewContainer.id = 'winquote-preview-area';
  previewContainer.className = 'hidden flex flex-col gap-4 trove-fade-in';

  const canvasBox = document.createElement('div');
  canvasBox.className =
    'rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-surface-muted)] p-2.5 sm:p-4 flex items-center justify-center overflow-hidden';

  const outputCanvas = document.createElement('canvas');
  outputCanvas.id = 'winquote-output-canvas';
  outputCanvas.width = ASPECT_PRESETS[selectedAspect].width;
  outputCanvas.height = ASPECT_PRESETS[selectedAspect].height;
  outputCanvas.className =
    'max-h-[70vh] w-auto max-w-full rounded-lg block mx-auto shadow-sm touch-none';
  outputCanvas.setAttribute('aria-label', 'Hasil gambar/video Windows Quotes');
  canvasBox.appendChild(outputCanvas);

  // Drag langsung elemen stiker/overlay pada canvas pratinjau
  let draggingOvId = '';
  const mapClientToCanvas = (clientX, clientY) => {
    const rect = outputCanvas.getBoundingClientRect();
    const scaleX = (outputCanvas.width || 1200) / (rect.width || 1);
    const scaleY = (outputCanvas.height || 840) / (rect.height || 1);
    return {
      x: (clientX - rect.left) * scaleX,
      y: (clientY - rect.top) * scaleY,
    };
  };

  outputCanvas.addEventListener('pointerdown', (e) => {
    if (overlays.length === 0) return;
    const pt = mapClientToCanvas(e.clientX, e.clientY);
    const box = getContentBoxForNormalized();
    for (let i = overlays.length - 1; i >= 0; i--) {
      const ov = overlays[i];
      if (!ov.visible) continue;
      const cx = box.x + (box.w * ov.xPct) / 100;
      const cy = box.y + (box.h * ov.yPct) / 100;
      const halfW = (box.w * ov.scalePct) / 200;
      const iw = ov.img.naturalWidth || 1;
      const ih = ov.img.naturalHeight || 1;
      const halfH = halfW * (ih / iw);
      if (Math.abs(pt.x - cx) <= Math.max(40, halfW) && Math.abs(pt.y - cy) <= Math.max(40, halfH)) {
        draggingOvId = ov.id;
        selectedOverlayId = ov.id;
        outputCanvas.setPointerCapture?.(e.pointerId);
        renderOverlayControls();
        break;
      }
    }
  });

  outputCanvas.addEventListener('pointermove', (e) => {
    if (!draggingOvId) return;
    const ov = overlays.find((x) => x.id === draggingOvId);
    if (!ov) return;
    const pt = mapClientToCanvas(e.clientX, e.clientY);
    const box = getContentBoxForNormalized();
    ov.xPct = Math.round(Math.max(5, Math.min(95, ((pt.x - box.x) / box.w) * 100)));
    ov.yPct = Math.round(Math.max(5, Math.min(95, ((pt.y - box.y) / box.h) * 100)));
    renderCurrentCanvasFrame();
  });

  const endDrag = () => {
    if (!draggingOvId) return;
    draggingOvId = '';
    renderOverlayControls();
    if (activeMode === 'image') exportCanvasToPngBlob();
  };
  outputCanvas.addEventListener('pointerup', endDrag);
  outputCanvas.addEventListener('pointercancel', endDrag);

  // Playback Bar (khusus Video & Song Mode)
  const transportBar = document.createElement('div');
  transportBar.className =
    'hidden rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-surface-muted)] px-4 py-3 flex flex-col sm:flex-row items-stretch sm:items-center gap-3';

  const playPauseBtn = document.createElement('button');
  playPauseBtn.type = 'button';
  playPauseBtn.className = 'trove-btn trove-btn-primary !min-h-[40px] !px-4 text-xs justify-center shrink-0';

  const restartBtn = document.createElement('button');
  restartBtn.type = 'button';
  restartBtn.className = 'trove-btn trove-btn-secondary !min-h-[40px] !px-3 text-xs justify-center shrink-0';
  restartBtn.appendChild(createIcon('refresh', 14));
  const rstTxt = document.createElement('span');
  rstTxt.textContent = 'Ulangi';
  restartBtn.appendChild(rstTxt);

  const videoScrub = document.createElement('input');
  videoScrub.type = 'range';
  videoScrub.min = '0';
  videoScrub.max = String(videoTotalDurationSec);
  videoScrub.step = '0.05';
  videoScrub.value = '0';
  videoScrub.className = 'flex-1 accent-[#111111] dark:accent-[#FFD014] cursor-pointer';

  const songScrub = document.createElement('input');
  songScrub.type = 'range';
  songScrub.min = '0';
  songScrub.max = '100';
  songScrub.step = '0.1';
  songScrub.value = '0';
  songScrub.className = 'hidden flex-1 accent-[#111111] dark:accent-[#FFD014] cursor-pointer';

  const timeLabel = document.createElement('span');
  timeLabel.className = 'text-xs font-mono font-bold text-[var(--text-primary)] tabular-nums shrink-0 text-right';
  timeLabel.textContent = '0:00 / 0:08';

  transportBar.append(playPauseBtn, restartBtn, videoScrub, songScrub, timeLabel);

  const syncPlayBtnUI = () => {
    playPauseBtn.innerHTML = '';
    playPauseBtn.appendChild(createIcon(isPlayingPreview ? 'pause' : 'play', 15));
    const sp = document.createElement('span');
    sp.textContent = isPlayingPreview ? 'Jeda' : 'Putar';
    playPauseBtn.appendChild(sp);
  };
  syncPlayBtnUI();

  const syncTimeDisplay = () => {
    if (activeMode === 'video') {
      videoScrub.value = String(videoTimelineSec);
      timeLabel.textContent = `${fmtMmSs(videoTimelineSec)} / ${fmtMmSs(videoTotalDurationSec)}`;
    } else if (activeMode === 'song') {
      const dur = getCurrentSongDuration();
      const cur = getCurrentSongTime();
      songScrub.max = String(Math.max(1, dur));
      songScrub.value = String(Math.min(dur, cur));
      timeLabel.textContent = `${fmtMmSs(cur)} / ${fmtMmSs(dur)}`;
    }
  };

  const runPlaybackLoop = () => {
    if (isDisposed || !isPlayingPreview) return;

    if (audioSourceMode === 'youtube' && !ytPollTimer) {
      ytPollTimer = setInterval(() => {
        if (isDisposed || !isPlayingPreview || !ytPlayer || !ytReady) return;
        try {
          const t = Number(ytPlayer.getCurrentTime?.()) || 0;
          const d = Number(ytPlayer.getDuration?.()) || 0;
          if (d > 0) ytDurationSec = d;
          ytTimeSec = t;
        } catch {
          // ignore
        }
      }, 100);
    }

    const tick = (now) => {
      if (isDisposed || !isPlayingPreview) return;
      if (!lastFrameTs) lastFrameTs = now;
      const dt = Math.min(0.1, (now - lastFrameTs) / 1000);
      lastFrameTs = now;

      if (activeMode === 'video') {
        videoTimelineSec += dt;
        if (videoTimelineSec >= videoTotalDurationSec) {
          videoTimelineSec = 0;
          if (bgVideoUrl) {
            try {
              bgVideoEl.currentTime = 0;
            } catch {
              // ignore
            }
          }
        }
      } else if (activeMode === 'song' && audioSourceMode === 'none') {
        // Timer visual lirik mulus bila lagu tanpa sumber audio
        videoTimelineSec += dt;
        const maxDur = getCurrentSongDuration();
        if (videoTimelineSec >= maxDur) videoTimelineSec = 0;
      }

      renderCurrentCanvasFrame();
      syncTimeDisplay();
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
  };

  const startPlayback = async () => {
    isPlayingPreview = true;
    lastFrameTs = 0;
    syncPlayBtnUI();

    if (bgVideoUrl) {
      try {
        await bgVideoEl.play();
      } catch {
        // ignore autoplay block
      }
    }
    if (activeMode === 'song') {
      if ((audioSourceMode === 'preview' && previewAudioProxyUrl) || (audioSourceMode === 'local' && audioFileUrl)) {
        try {
          await audioEl.play();
        } catch {
          showToast?.('Browser memblokir pemutaran otomatis audio, klik Putar sekali lagi.', 'error');
        }
      } else if (audioSourceMode === 'youtube' && ytVideoId) {
        try {
          await ensureWinquoteYtPlayer(ytVideoId, true);
          if (ytPlayer && ytReady) ytPlayer.playVideo?.();
        } catch {
          showToast?.('Gagal memutar audio YouTube, mencoba mode visual.', 'error');
        }
      }
    }
    runPlaybackLoop();
  };

  playPauseBtn.addEventListener('click', () => {
    if (isPlayingPreview) {
      stopPlaybackLoop();
      syncPlayBtnUI();
      renderCurrentCanvasFrame();
    } else {
      startPlayback();
    }
  });

  restartBtn.addEventListener('click', () => {
    if (activeMode === 'video' || (activeMode === 'song' && audioSourceMode === 'none')) {
      videoTimelineSec = 0;
    } else if (activeMode === 'song') {
      if (audioSourceMode === 'youtube') {
        ytTimeSec = 0;
        try {
          ytPlayer?.seekTo?.(0, true);
        } catch {
          // ignore
        }
      } else {
        try {
          audioEl.currentTime = 0;
        } catch {
          // ignore
        }
      }
    }
    if (bgVideoUrl) {
      try {
        bgVideoEl.currentTime = 0;
      } catch {
        // ignore
      }
    }
    syncTimeDisplay();
    renderCurrentCanvasFrame();
    if (!isPlayingPreview) startPlayback();
  });

  videoScrub.addEventListener('input', () => {
    videoTimelineSec = Number(videoScrub.value) || 0;
    syncTimeDisplay();
    renderCurrentCanvasFrame();
  });

  songScrub.addEventListener('input', () => {
    const val = Number(songScrub.value) || 0;
    if (audioSourceMode === 'youtube') {
      ytTimeSec = val;
      try {
        ytPlayer?.seekTo?.(val, true);
      } catch {
        // ignore
      }
    } else if (audioSourceMode === 'none') {
      videoTimelineSec = val;
    } else {
      try {
        audioEl.currentTime = val;
      } catch {
        // ignore
      }
    }
    syncTimeDisplay();
    renderCurrentCanvasFrame();
  });

  const exportErrorBanner = document.createElement('div');
  exportErrorBanner.className =
    'hidden rounded-xl border-2 border-[var(--state-error-border)] bg-[var(--state-error-bg)] text-[var(--state-error-text)] px-4 py-3 text-xs sm:text-sm font-bold';
  exportErrorBanner.setAttribute('role', 'alert');

  const actionRow = document.createElement('div');
  actionRow.className = 'flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3';

  const closePreviewBtn = document.createElement('button');
  closePreviewBtn.type = 'button';
  closePreviewBtn.className = 'trove-btn trove-btn-secondary justify-center text-sm';
  closePreviewBtn.textContent = 'Tutup';
  closePreviewBtn.addEventListener('click', () => {
    stopPlaybackLoop();
    syncPlayBtnUI();
    revokeActiveDownload();
    previewContainer.classList.add('hidden');
    emptyState.classList.remove('hidden');
    exportErrorBanner.classList.add('hidden');
  });

  const downloadBtn = document.createElement('a');
  downloadBtn.id = 'winquote-download-btn';
  downloadBtn.download = 'windows-quote.png';
  downloadBtn.href = '#';
  downloadBtn.className =
    'trove-btn trove-btn-primary flex-1 sm:flex-none sm:min-w-[220px] justify-center text-sm';
  downloadBtn.appendChild(createIcon('download', 18));
  const dlSpan = document.createElement('span');
  dlSpan.textContent = 'Download Gambar';
  downloadBtn.appendChild(dlSpan);

  const exportVideoBtn = document.createElement('button');
  exportVideoBtn.type = 'button';
  exportVideoBtn.id = 'winquote-export-video-btn';
  exportVideoBtn.className =
    'hidden trove-btn trove-btn-primary flex-1 sm:flex-none sm:min-w-[240px] justify-center text-sm';
  exportVideoBtn.appendChild(createIcon('video', 18));
  const exVidSpan = document.createElement('span');
  exVidSpan.textContent = 'Export Video (.webm)';
  exportVideoBtn.appendChild(exVidSpan);

  downloadBtn.addEventListener('click', (e) => {
    if (activeMode === 'image') {
      if (!activeDownloadUrl || downloadBtn.getAttribute('href') === '#') {
        e.preventDefault();
        exportCanvasToPngBlob();
      } else {
        showToast?.('Mengunduh windows-quote.png');
      }
    }
  });

  exportVideoBtn.addEventListener('click', async () => {
    if (isExportingVideo) {
      if (activeRecorder && activeRecorder.state === 'recording') {
        activeRecorder.stop();
      }
      return;
    }

    if (typeof outputCanvas.captureStream !== 'function' || typeof MediaRecorder === 'undefined') {
      exportErrorBanner.textContent = 'Browser ini tidak mendukung perekaman video Canvas (MediaRecorder / captureStream).';
      exportErrorBanner.classList.remove('hidden');
      return;
    }

    // Jika sedang mode YouTube saat klik Export, pindah ke Audio Clip bila tersedia supaya suara ikut terekam!
    if (activeMode === 'song' && audioSourceMode === 'youtube' && previewAudioProxyUrl) {
      audioSourceMode = 'preview';
      audioEl.src = previewAudioProxyUrl;
      audioEl.load();
      syncAudioSourceButtons();
      showToast?.('Menggunakan Clip Audio agar suara ikut terekam ke .webm');
    }

    exportErrorBanner.classList.add('hidden');
    isExportingVideo = true;
    stopPlaybackLoop();

    const wantAudio =
      activeMode === 'song' &&
      ((audioSourceMode === 'preview' && Boolean(previewAudioProxyUrl)) ||
        (audioSourceMode === 'local' && Boolean(audioFileUrl)));

    const mimeType = pickSupportedRecorderMime(wantAudio);
    if (!mimeType) {
      isExportingVideo = false;
      exportErrorBanner.textContent = 'Codec WebM tidak didukung oleh browser ini.';
      exportErrorBanner.classList.remove('hidden');
      return;
    }

    try {
      const canvasStream = outputCanvas.captureStream(30);
      const tracks = [...canvasStream.getVideoTracks()];

      if (wantAudio) {
        if (!audioCtx) {
          const AudioContextCtor = window.AudioContext || window.webkitAudioContext;
          audioCtx = new AudioContextCtor();
        }
        if (audioCtx.state === 'suspended') {
          await audioCtx.resume();
        }
        if (!audioMediaSource) {
          audioMediaSource = audioCtx.createMediaElementSource(audioEl);
          audioMediaSource.connect(audioCtx.destination);
        }
        const destNode = audioCtx.createMediaStreamDestination();
        audioMediaSource.connect(destNode);
        destNode.stream.getAudioTracks().forEach((t) => tracks.push(t));
      }

      const combinedStream = new MediaStream(tracks);
      const chunks = [];
      const recorder = new MediaRecorder(combinedStream, { mimeType });
      activeRecorder = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunks.push(ev.data);
      };

      recorder.onstop = () => {
        isExportingVideo = false;
        activeRecorder = null;
        stopPlaybackLoop();
        syncPlayBtnUI();
        exVidSpan.textContent = 'Export Video (.webm)';

        if (isDisposed || chunks.length === 0) return;
        const blob = new Blob(chunks, { type: mimeType.split(';')[0] || 'video/webm' });
        revokeActiveDownload();
        activeDownloadUrl = trackUrl(URL.createObjectURL(blob));
        const a = document.createElement('a');
        a.href = activeDownloadUrl;
        a.download = activeMode === 'song' ? 'windows-lyric-video.webm' : 'windows-quote.webm';
        document.body.appendChild(a);
        a.click();
        a.remove();
        showToast?.('Video WebM berhasil diekspor!');
      };

      if (activeMode === 'video' || (activeMode === 'song' && audioSourceMode === 'none')) {
        videoTimelineSec = 0;
        if (bgVideoUrl) bgVideoEl.currentTime = 0;
      } else if (activeMode === 'song') {
        audioEl.currentTime = 0;
        if (bgVideoUrl) bgVideoEl.currentTime = 0;
      }

      recorder.start(250);
      await startPlayback();

      const maxRecordMs =
        activeMode === 'video'
          ? Math.round(videoTotalDurationSec * 1000)
          : wantAudio
            ? Math.min(180000, Math.round(((audioEl.duration || songDuration || 30) + 0.3) * 1000))
            : 20000;

      exVidSpan.textContent =
        activeMode === 'song' ? 'Merekam Video... (Klik untuk Selesai)' : `Merekam (${videoTotalDurationSec}d)...`;

      const stopTimer = setTimeout(() => {
        if (recorder.state === 'recording') recorder.stop();
      }, maxRecordMs);

      if (activeMode === 'song' && wantAudio) {
        const onSongFinish = () => {
          clearTimeout(stopTimer);
          if (recorder.state === 'recording') recorder.stop();
        };
        audioEl.addEventListener('ended', onSongFinish, { once: true });
      }
    } catch (err) {
      isExportingVideo = false;
      activeRecorder = null;
      stopPlaybackLoop();
      syncPlayBtnUI();
      exVidSpan.textContent = 'Export Video (.webm)';
      exportErrorBanner.textContent =
        err instanceof Error ? `Gagal ekspor video: ${err.message}` : 'Gagal mengekspor video.';
      exportErrorBanner.classList.remove('hidden');
    }
  });

  actionRow.append(closePreviewBtn, downloadBtn, exportVideoBtn);
  previewContainer.append(canvasBox, transportBar, exportErrorBanner, actionRow);
  outputCard.append(emptyState, previewContainer);
  wrap.appendChild(outputCard);

  function showPreviewArea() {
    emptyState.classList.add('hidden');
    previewContainer.classList.remove('hidden');
  }

  function exportCanvasToPngBlob() {
    exportErrorBanner.classList.add('hidden');
    try {
      outputCanvas.toBlob(
        (blob) => {
          if (isDisposed) return;
          if (!blob) {
            exportErrorBanner.textContent = 'Gagal mengekspor gambar PNG dari Canvas.';
            exportErrorBanner.classList.remove('hidden');
            showToast?.('Gagal mengekspor PNG', 'error');
            return;
          }
          revokeActiveDownload();
          activeDownloadUrl = trackUrl(URL.createObjectURL(blob));
          downloadBtn.href = activeDownloadUrl;
          downloadBtn.download = 'windows-quote.png';
        },
        'image/png',
        1.0
      );
    } catch (err) {
      exportErrorBanner.textContent =
        err instanceof Error ? `Gagal ekspor PNG: ${err.message}` : 'Gagal mengekspor PNG.';
      exportErrorBanner.classList.remove('hidden');
      showToast?.('Gagal mengekspor PNG', 'error');
    }
  }

  function syncModeUI() {
    Object.entries(modeButtons).forEach(([id, btn]) => {
      const active = id === activeMode;
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
      btn.className = active
        ? 'inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg text-xs sm:text-sm font-extrabold bg-[var(--pop-yellow)] text-[#111111] border border-[var(--border-ink)] shadow-[2px_2px_0_0_var(--shadow-ink)] cursor-pointer'
        : 'inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg text-xs sm:text-sm font-bold text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer';
    });

    const isImg = activeMode === 'image';
    const isVid = activeMode === 'video';
    const isSong = activeMode === 'song';

    textGroup.classList.toggle('hidden', isSong);
    videoBgSection.classList.toggle('hidden', isImg);
    videoAnimControls.classList.toggle('hidden', !isVid);
    songDimControlWrap.classList.toggle('hidden', !isSong);
    songSection.classList.toggle('hidden', !isSong);

    transportBar.classList.toggle('hidden', isImg);
    videoScrub.classList.toggle('hidden', !isVid);
    songScrub.classList.toggle('hidden', !isSong);
    downloadBtn.classList.toggle('hidden', !isImg);
    exportVideoBtn.classList.toggle('hidden', isImg);

    syncLyricCardControlsVisibility();

    if (isImg) {
      genTxt.textContent = 'Generate Quote';
    } else if (isVid) {
      genTxt.textContent = 'Putar Pratinjau Video';
      syncTimeDisplay();
    } else {
      genTxt.textContent = 'Putar Lagu & Lirik';
      syncTimeDisplay();
    }
  }
  syncModeUI();

  const generateQuoteOutput = async () => {
    if (activeMode === 'song') {
      if (!songTitle && !audioFileUrl && !previewAudioProxyUrl && !ytVideoId) {
        if (songSearchInput.value.trim()) {
          await runCatalogSongSearch();
          return;
        }
        showToast?.('Cari judul lagu atau tulis judul lagu terlebih dahulu.', 'error');
        songSearchInput.focus();
        return;
      }
      if (songTitle && lyricsData.status === 'unavailable' && audioSourceMode === 'none') {
        await runSongLookup();
      }
      showPreviewArea();
      renderCurrentCanvasFrame();
      startPlayback();
      return;
    }

    const raw = textArea.value.trim();
    if (!raw) {
      validationMsg.textContent = 'Silakan tulis quote terlebih dahulu sebelum membuat gambar.';
      validationMsg.classList.remove('hidden');
      textArea.focus();
      showToast?.('Quote tidak boleh kosong', 'error');
      return;
    }

    validationMsg.classList.add('hidden');
    exportErrorBanner.classList.add('hidden');
    showPreviewArea();

    if (activeMode === 'video') {
      videoTimelineSec = 0;
      if (bgVideoUrl) {
        try {
          bgVideoEl.currentTime = 0;
        } catch {
          // ignore
        }
      }
      renderCurrentCanvasFrame();
      syncTimeDisplay();
      startPlayback();
      showToast?.('Memutar pratinjau video teks!');
      return;
    }

    try {
      renderCurrentCanvasFrame();
      exportCanvasToPngBlob();
      showToast?.('Quote berhasil dibuat!');
    } catch (err) {
      exportErrorBanner.textContent =
        err instanceof Error ? `Gagal merender canvas: ${err.message}` : 'Gagal merender canvas.';
      exportErrorBanner.classList.remove('hidden');
    }
  };

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    generateQuoteOutput();
  });

  const handleCleanup = () => {
    isDisposed = true;
    if (songLookupAbort) songLookupAbort.abort();
    if (catalogSearchAbort) catalogSearchAbort.abort();
    if (activeRecorder && activeRecorder.state === 'recording') {
      try {
        activeRecorder.stop();
      } catch {
        // ignore
      }
    }
    stopPlaybackLoop();
    try {
      ytPlayer?.destroy?.();
    } catch {
      // ignore
    }
    ytPlayer = null;
    ytReady = false;
    const ytHost = document.getElementById('winquote-yt-host');
    if (ytHost) ytHost.remove();

    try {
      audioCtx?.close();
    } catch {
      // ignore
    }
    managedObjectUrls.forEach((u) => URL.revokeObjectURL(u));
    managedObjectUrls.clear();
    activeDownloadUrl = '';
    window.removeEventListener('trove:route-change', handleCleanup);
  };
  window.addEventListener('trove:route-change', handleCleanup);

  return wrap;
}
