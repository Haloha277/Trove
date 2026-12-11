/**
 * Adaptasi warna dinamis berbasis artwork untuk YTPlay.
 * Mengambil sampel piksel dari gambar sampul (dengan fallback cokelat/espresso hangat)
 * dan menjamin kontras gelap yang aman untuk teks putih (>= 7:1).
 */

const DEFAULT_PALETTE = {
  top: '#442211',
  mid: '#25130a',
  bottom: '#120b08',
  accent: '#d97745',
  accentText: '#ffffff',
};

/** @type {Map<string, typeof DEFAULT_PALETTE>} */
const paletteCache = new Map();

function rgbToHsl(r, g, b) {
  r /= 255;
  g /= 255;
  b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r:
        h = (g - b) / d + (g < b ? 6 : 0);
        break;
      case g:
        h = (b - r) / d + 2;
        break;
      case b:
        h = (r - g) / d + 4;
        break;
    }
    h /= 6;
  }

  return [Math.round(h * 360), Math.round(s * 100), Math.round(l * 100)];
}

/**
 * Ekstrak palet gelap sinematik dari URL artwork lagu.
 * @param {string} imageUrl
 * @returns {Promise<typeof DEFAULT_PALETTE>}
 */
export function extractArtworkPalette(imageUrl) {
  if (!imageUrl || typeof window === 'undefined') {
    return Promise.resolve(DEFAULT_PALETTE);
  }
  if (paletteCache.has(imageUrl)) {
    return Promise.resolve(paletteCache.get(imageUrl));
  }

  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.referrerPolicy = 'no-referrer';

    let done = false;
    const finish = (palette) => {
      if (done) return;
      done = true;
      paletteCache.set(imageUrl, palette);
      resolve(palette);
    };

    const timeout = setTimeout(() => finish(DEFAULT_PALETTE), 2500);

    img.onload = () => {
      clearTimeout(timeout);
      try {
        const size = 16;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) {
          finish(DEFAULT_PALETTE);
          return;
        }
        ctx.drawImage(img, 0, 0, size, size);
        const { data } = ctx.getImageData(0, 0, size, size);

        let rSum = 0;
        let gSum = 0;
        let bSum = 0;
        let weightSum = 0;

        for (let i = 0; i < data.length; i += 4) {
          const r = data[i];
          const g = data[i + 1];
          const b = data[i + 2];
          const a = data[i + 3];
          if (a < 120) continue;

          const max = Math.max(r, g, b);
          const min = Math.min(r, g, b);
          const sat = max === 0 ? 0 : (max - min) / max;
          const lum = (r * 0.299 + g * 0.587 + b * 0.114) / 255;
          // Utamakan warna yang cukup kaya namun tidak terlalu putih/hitam pekat
          if (lum < 0.08 || lum > 0.92) continue;
          const w = 1 + sat * 3;
          rSum += r * w;
          gSum += g * w;
          bSum += b * w;
          weightSum += w;
        }

        if (weightSum === 0) {
          finish(DEFAULT_PALETTE);
          return;
        }

        const avgR = Math.round(rSum / weightSum);
        const avgG = Math.round(gSum / weightSum);
        const avgB = Math.round(bSum / weightSum);
        const [hue, sat] = rgbToHsl(avgR, avgG, avgB);

        // Jika sangat netral/abu-abu, arahkan ke cokelat hangat khas referensi
        const finalHue = sat < 12 ? 22 : hue;
        const finalSat = sat < 12 ? 32 : Math.max(24, Math.min(62, sat));

        finish({
          top: `hsl(${finalHue}, ${finalSat}%, 22%)`,
          mid: `hsl(${finalHue}, ${Math.max(18, finalSat - 6)}%, 13%)`,
          bottom: `hsl(${finalHue}, ${Math.max(14, finalSat - 10)}%, 7%)`,
          accent: `hsl(${finalHue}, ${Math.min(72, finalSat + 12)}%, 56%)`,
          accentText: '#ffffff',
        });
      } catch {
        finish(DEFAULT_PALETTE);
      }
    };

    img.onerror = () => {
      clearTimeout(timeout);
      finish(DEFAULT_PALETTE);
    };

    img.src = imageUrl;
  });
}

/**
 * Terapkan token palet ke elemen container YTPlay.
 * @param {HTMLElement | null} el
 * @param {typeof DEFAULT_PALETTE} palette
 */
export function applyPaletteToElement(el, palette) {
  if (!el || !palette) return;
  el.style.setProperty('--yt-bg-top', palette.top);
  el.style.setProperty('--yt-bg-mid', palette.mid);
  el.style.setProperty('--yt-bg-bottom', palette.bottom);
  el.style.setProperty('--yt-accent', palette.accent);
}
