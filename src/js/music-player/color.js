/**
 * Dynamic Album Artwork Color Extractor for Music Search & Player (Spotify-inspired ambient gradients).
 */

const DEFAULT_PALETTE = {
  top: '#1e3264',
  mid: '#162038',
  bottom: '#121212',
  miniBg: '#1c2b4f',
  accent: '#1ed760',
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
 * Extract rich ambient dark palette from album artwork URL.
 * @param {string} imageUrl
 * @returns {Promise<typeof DEFAULT_PALETTE>}
 */
export function extractSpotifyPalette(imageUrl) {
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

    let finished = false;
    const done = (palette) => {
      if (finished) return;
      finished = true;
      paletteCache.set(imageUrl, palette);
      resolve(palette);
    };

    const timer = setTimeout(() => done(DEFAULT_PALETTE), 2200);

    img.onload = () => {
      clearTimeout(timer);
      try {
        const size = 18;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) {
          done(DEFAULT_PALETTE);
          return;
        }
        ctx.drawImage(img, 0, 0, size, size);
        const { data } = ctx.getImageData(0, 0, size, size);

        let rSum = 0;
        let gSum = 0;
        let bSum = 0;
        let wSum = 0;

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
          if (lum < 0.08 || lum > 0.92) continue;

          const w = 1 + sat * 3.5;
          rSum += r * w;
          gSum += g * w;
          bSum += b * w;
          wSum += w;
        }

        if (wSum === 0) {
          done(DEFAULT_PALETTE);
          return;
        }

        const [hue, sat] = rgbToHsl(
          Math.round(rSum / wSum),
          Math.round(gSum / wSum),
          Math.round(bSum / wSum)
        );

        const safeHue = sat < 10 ? 215 : hue;
        const safeSat = sat < 10 ? 28 : Math.max(26, Math.min(64, sat));

        done({
          top: `hsl(${safeHue}, ${safeSat}%, 26%)`,
          mid: `hsl(${safeHue}, ${Math.max(20, safeSat - 8)}%, 14%)`,
          bottom: '#121212',
          miniBg: `hsl(${safeHue}, ${Math.max(24, safeSat)}%, 20%)`,
          accent: '#1ed760',
        });
      } catch {
        done(DEFAULT_PALETTE);
      }
    };

    img.onerror = () => {
      clearTimeout(timer);
      done(DEFAULT_PALETTE);
    };

    img.src = imageUrl;
  });
}
