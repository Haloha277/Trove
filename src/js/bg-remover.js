/**
 * ============================================================================
 * Trove Client-Side Background Remover (src/js/bg-remover.js)
 * ============================================================================
 * Memproses gambar langsung di browser dari File lokal (tanpa perlu URL
 * publik):
 * 1. Mode AI (`ai`): Memakai @imgly/background-removal (ONNX/WASM di browser)
 *    untuk memisahkan subjek pada foto kompleks maupun polos.
 * 2. Mode Cepat (`canvas`): Edge-connected flood-fill + feathering instan
 *    untuk gambar dengan latar polos atau jika mode AI terkendala jaringan.
 * ============================================================================
 */

function loadImageElementFromFile(file) {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('File gambar tidak dapat dibaca oleh browser.'));
    };
    img.src = objectUrl;
  });
}

function colorDistance(r1, g1, b1, r2, g2, b2) {
  const dr = r1 - r2;
  const dg = g1 - g2;
  const db = b1 - b2;
  return Math.sqrt(dr * dr + dg * dg + db * db);
}

/**
 * Menghapus background polos secara instan melalui edge flood-fill + anti-alias feathering.
 * @param {File} file
 * @param {number} [tolerance=35]
 * @returns {Promise<{ blob: Blob, width: number, height: number, method: string, durationMs: number }>}
 */
export async function removeBackgroundCanvas(file, tolerance = 35) {
  const start = performance.now();
  const img = await loadImageElementFromFile(file);

  const maxDim = 2000;
  let width = img.naturalWidth || img.width;
  let height = img.naturalHeight || img.height;
  if (width > maxDim || height > maxDim) {
    const ratio = Math.min(maxDim / width, maxDim / height);
    width = Math.round(width * ratio);
    height = Math.round(height * ratio);
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('Konteks Canvas 2D tidak tersedia.');

  ctx.drawImage(img, 0, 0, width, height);
  const imgData = ctx.getImageData(0, 0, width, height);
  const data = imgData.data;

  // Hitung rata-rata warna dari empat sudut untuk acuan latar awal
  const corners = [
    0,
    (width - 1) * 4,
    (height - 1) * width * 4,
    ((height - 1) * width + (width - 1)) * 4,
  ];

  // BFS flood-fill dari seluruh piksel tepi yang sudah transparan atau mirip warna sudut
  const totalPixels = width * height;
  const visited = new Uint8Array(totalPixels);
  const bgMask = new Uint8Array(totalPixels);
  const queue = new Int32Array(totalPixels);
  let head = 0;
  let tail = 0;

  const threshold = Math.max(8, Math.min(130, tolerance * 1.45));

  // Ambil warna acuan paling dominan dari piksel tepi
  const seedColors = corners.map((idx) => [data[idx], data[idx + 1], data[idx + 2]]);

  const matchesSeed = (pixelIdx) => {
    const off = pixelIdx * 4;
    if (data[off + 3] < 20) return true;
    const r = data[off];
    const g = data[off + 1];
    const b = data[off + 2];
    for (let i = 0; i < seedColors.length; i++) {
      const [sr, sg, sb] = seedColors[i];
      if (colorDistance(r, g, b, sr, sg, sb) <= threshold) return true;
    }
    return false;
  };

  const enqueue = (idx) => {
    if (visited[idx]) return;
    visited[idx] = 1;
    if (matchesSeed(idx)) {
      bgMask[idx] = 1;
      queue[tail++] = idx;
    }
  };

  // Seed semua tepi atas, bawah, kiri, kanan
  for (let x = 0; x < width; x++) {
    enqueue(x);
    enqueue((height - 1) * width + x);
  }
  for (let y = 1; y < height - 1; y++) {
    enqueue(y * width);
    enqueue(y * width + (width - 1));
  }

  while (head < tail) {
    const curr = queue[head++];
    const cx = curr % width;
    const cy = (curr - cx) / width;
    const coff = curr * 4;
    const cr = data[coff];
    const cg = data[coff + 1];
    const cb = data[coff + 2];

    const neighbors = [];
    if (cx > 0) neighbors.push(curr - 1);
    if (cx < width - 1) neighbors.push(curr + 1);
    if (cy > 0) neighbors.push(curr - width);
    if (cy < height - 1) neighbors.push(curr + width);

    for (let i = 0; i < neighbors.length; i++) {
      const nIdx = neighbors[i];
      if (visited[nIdx]) continue;
      const noff = nIdx * 4;
      const distNeighbor = colorDistance(cr, cg, cb, data[noff], data[noff + 1], data[noff + 2]);
      if (data[noff + 3] < 20 || (distNeighbor <= threshold * 0.55 && matchesSeed(nIdx))) {
        visited[nIdx] = 1;
        bgMask[nIdx] = 1;
        queue[tail++] = nIdx;
      }
    }
  }

  // Terapkan alpha = 0 pada piksel background, dan feather halus di perbatasan
  for (let i = 0; i < totalPixels; i++) {
    if (bgMask[i]) {
      data[i * 4 + 3] = 0;
    } else {
      const x = i % width;
      const y = (i - x) / width;
      let bgNeighbors = 0;
      if (x > 0 && bgMask[i - 1]) bgNeighbors++;
      if (x < width - 1 && bgMask[i + 1]) bgNeighbors++;
      if (y > 0 && bgMask[i - width]) bgNeighbors++;
      if (y < height - 1 && bgMask[i + width]) bgNeighbors++;
      if (bgNeighbors > 0) {
        data[i * 4 + 3] = Math.round(data[i * 4 + 3] * (1 - bgNeighbors * 0.16));
      }
    }
  }

  ctx.putImageData(imgData, 0, 0);

  const blob = await new Promise((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('Gagal mengekspor gambar PNG.'))),
      'image/png',
      1
    );
  });

  return {
    blob,
    width,
    height,
    method: 'canvas-flood-fill',
    durationMs: Math.round(performance.now() - start),
  };
}

/**
 * Menghapus background gambar lokal memakai AI di browser (@imgly/background-removal),
 * dengan opsi fallback otomatis ke Canvas Flood-Fill bila model AI gagal dimuat.
 *
 * @param {File} file
 * @param {{
 *   mode?: 'ai' | 'canvas',
 *   tolerance?: number,
 *   onProgress?: (info: { stage: string, percent: number }) => void
 * }} [options]
 */
export async function removeImageBackground(file, options = {}) {
  const mode = options.mode || 'ai';
  const tolerance = Number(options.tolerance ?? 35);
  const onProgress = options.onProgress;

  if (mode === 'canvas') {
    onProgress?.({ stage: 'Menghapus latar polos...', percent: 60 });
    const res = await removeBackgroundCanvas(file, tolerance);
    onProgress?.({ stage: 'Selesai', percent: 100 });
    return res;
  }

  const start = performance.now();
  try {
    onProgress?.({ stage: 'Menyiapkan mesin AI di browser...', percent: 10 });
    const { removeBackground } = await import('@imgly/background-removal');

    const img = await loadImageElementFromFile(file);
    const width = img.naturalWidth || img.width;
    const height = img.naturalHeight || img.height;

    const blob = await removeBackground(file, {
      model: 'isnet_quint8',
      output: { format: 'image/png', quality: 1 },
      progress: (key, current, total) => {
        if (!total || total <= 0) return;
        const pct = Math.min(99, Math.max(5, Math.round((current / total) * 100)));
        const stage = key.includes('fetch')
          ? 'Mengunduh model AI (sekali saja)...'
          : 'Memisahkan subjek & latar...';
        onProgress?.({ stage, percent: pct });
      },
    });

    onProgress?.({ stage: 'Selesai', percent: 100 });
    return {
      blob,
      width,
      height,
      method: 'ai-isnet-quint8',
      durationMs: Math.round(performance.now() - start),
    };
  } catch (aiErr) {
    // Fallback otomatis ke Canvas agar pengguna tetap mendapat hasil
    onProgress?.({
      stage: 'Mode AI tidak tersedia, beralih ke pemrosesan lokal cepat...',
      percent: 65,
    });
    const fallback = await removeBackgroundCanvas(file, tolerance);
    return {
      ...fallback,
      method: 'canvas-fallback',
      fallbackReason: aiErr instanceof Error ? aiErr.message : String(aiErr),
    };
  }
}
