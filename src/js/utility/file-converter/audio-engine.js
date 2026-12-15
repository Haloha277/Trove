import { createIcon } from '../../icons.js';
import {
  createAlertBox,
  createDropZone,
  formatBytes,
  formatDuration,
  getFileExtension,
  replaceFileExtension,
  triggerBlobDownload,
} from './shared.js';

const MAX_AUDIO_BYTES = 50 * 1024 * 1024; // 50 MB
const SUPPORTED_AUDIO_EXTS = new Set(['mp3', 'wav', 'ogg', 'oga', 'm4a', 'aac', 'flac', 'webm', 'opus', 'aiff', 'aif']);

function getAudioContextCtor() {
  return window.AudioContext || /** @type {any} */ (window).webkitAudioContext;
}

function getOfflineAudioContextCtor() {
  return window.OfflineAudioContext || /** @type {any} */ (window).webkitOfflineAudioContext;
}

async function decodeAudioFile(file) {
  const Ctor = getAudioContextCtor();
  if (!Ctor) {
    throw new Error('Browser ini tidak mendukung Web Audio API untuk memproses audio.');
  }
  const ctx = new Ctor();
  try {
    const arrBuf = await file.arrayBuffer();
    const audioBuffer = await ctx.decodeAudioData(arrBuf);
    return audioBuffer;
  } catch {
    throw new Error(
      `Browser tidak dapat mendekode "${file.name}". Pastikan file audio valid dan formatnya didukung (MP3, WAV, OGG, M4A, AAC, FLAC, WebM).`
    );
  } finally {
    try {
      await ctx.close();
    } catch {
      // ignore
    }
  }
}

async function resampleAndMixAudioBuffer(sourceBuffer, targetSampleRate, targetChannels, normalizePeak) {
  const channels = targetChannels === 0 ? sourceBuffer.numberOfChannels : targetChannels;
  const sampleRate = targetSampleRate === 0 ? sourceBuffer.sampleRate : targetSampleRate;
  const needsResample = sampleRate !== sourceBuffer.sampleRate || channels !== sourceBuffer.numberOfChannels;

  let processed = sourceBuffer;
  if (needsResample) {
    const OfflineCtor = getOfflineAudioContextCtor();
    if (!OfflineCtor) {
      throw new Error('OfflineAudioContext tidak tersedia untuk resampling audio.');
    }
    const frameCount = Math.max(1, Math.ceil(sourceBuffer.duration * sampleRate));
    const offline = new OfflineCtor(channels, frameCount, sampleRate);
    const srcNode = offline.createBufferSource();
    srcNode.buffer = sourceBuffer;
    srcNode.connect(offline.destination);
    srcNode.start(0);
    processed = await offline.startRendering();
  }

  // Extract channel arrays
  const channelData = [];
  let maxPeak = 0;
  for (let ch = 0; ch < processed.numberOfChannels; ch++) {
    const copy = new Float32Array(processed.getChannelData(ch));
    if (normalizePeak) {
      for (let i = 0; i < copy.length; i++) {
        const abs = Math.abs(copy[i]);
        if (abs > maxPeak) maxPeak = abs;
      }
    }
    channelData.push(copy);
  }

  if (normalizePeak && maxPeak > 0.0001) {
    // Normalize to -1 dBFS (~0.89125)
    const gain = 0.89125 / maxPeak;
    for (let ch = 0; ch < channelData.length; ch++) {
      const arr = channelData[ch];
      for (let i = 0; i < arr.length; i++) {
        arr[i] = Math.max(-1, Math.min(1, arr[i] * gain));
      }
    }
  }

  return {
    sampleRate: processed.sampleRate,
    numberOfChannels: processed.numberOfChannels,
    length: processed.length,
    duration: processed.duration,
    channelData,
  };
}

function writeAscii(view, offset, str) {
  for (let i = 0; i < str.length; i++) {
    view.setUint8(offset + i, str.charCodeAt(i));
  }
}

function encodeWavBlob(audio, bitDepth) {
  const numChannels = audio.numberOfChannels;
  const sampleRate = audio.sampleRate;
  const numFrames = audio.length;
  const bytesPerSample = bitDepth / 8;
  const blockAlign = numChannels * bytesPerSample;
  const byteRate = sampleRate * blockAlign;
  const dataSize = numFrames * blockAlign;
  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);

  writeAscii(view, 0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeAscii(view, 8, 'WAVE');
  writeAscii(view, 12, 'fmt ');
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, bitDepth === 32 ? 3 : 1, true); // 3 = IEEE float, 1 = PCM
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, byteRate, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, bitDepth, true);
  writeAscii(view, 36, 'data');
  view.setUint32(40, dataSize, true);

  let offset = 44;
  for (let i = 0; i < numFrames; i++) {
    for (let ch = 0; ch < numChannels; ch++) {
      const sample = Math.max(-1, Math.min(1, audio.channelData[ch][i] || 0));
      if (bitDepth === 16) {
        view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
      } else if (bitDepth === 24) {
        const val = Math.round(sample < 0 ? sample * 0x800000 : sample * 0x7fffff);
        view.setUint8(offset, val & 0xff);
        view.setUint8(offset + 1, (val >> 8) & 0xff);
        view.setUint8(offset + 2, (val >> 16) & 0xff);
      } else {
        view.setFloat32(offset, sample, true);
      }
      offset += bytesPerSample;
    }
  }

  return new Blob([buffer], { type: 'audio/wav' });
}

function writeExtended80(view, offset, sampleRate) {
  // IEEE 754 80-bit extended precision float for AIFF sample rate
  if (sampleRate <= 0) {
    for (let i = 0; i < 10; i++) view.setUint8(offset + i, 0);
    return;
  }
  let exp = 16383 + 31;
  let mant = Math.round(sampleRate);
  while ((mant & 0x80000000) === 0) {
    mant <<= 1;
    exp--;
  }
  view.setUint16(offset, exp, false);
  view.setUint32(offset + 2, mant >>> 0, false);
  view.setUint32(offset + 6, 0, false);
}

function encodeAiff16Blob(audio) {
  const numChannels = audio.numberOfChannels;
  const sampleRate = audio.sampleRate;
  const numFrames = audio.length;
  const bytesPerSample = 2;
  const soundDataBytes = numFrames * numChannels * bytesPerSample;
  const ssndSize = 8 + soundDataBytes;
  const totalSize = 12 + 26 + 8 + ssndSize; // FORM + COMM + SSND
  const buffer = new ArrayBuffer(totalSize);
  const view = new DataView(buffer);

  writeAscii(view, 0, 'FORM');
  view.setUint32(4, totalSize - 8, false);
  writeAscii(view, 8, 'AIFF');

  // COMM chunk
  writeAscii(view, 12, 'COMM');
  view.setUint32(16, 18, false);
  view.setInt16(20, numChannels, false);
  view.setUint32(22, numFrames, false);
  view.setInt16(26, 16, false);
  writeExtended80(view, 28, sampleRate);

  // SSND chunk
  writeAscii(view, 38, 'SSND');
  view.setUint32(42, ssndSize, false);
  view.setUint32(46, 0, false); // offset
  view.setUint32(50, 0, false); // blockSize

  let offset = 54;
  for (let i = 0; i < numFrames; i++) {
    for (let ch = 0; ch < numChannels; ch++) {
      const sample = Math.max(-1, Math.min(1, audio.channelData[ch][i] || 0));
      view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, false);
      offset += 2;
    }
  }

  return new Blob([buffer], { type: 'audio/aiff' });
}

function drawWaveform(canvas, audioBuffer) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const width = canvas.width;
  const height = canvas.height;
  ctx.clearRect(0, 0, width, height);

  const data = audioBuffer.getChannelData(0);
  const step = Math.max(1, Math.floor(data.length / width));
  const mid = height / 2;

  ctx.fillStyle = '#ffd014';
  ctx.strokeStyle = '#171717';
  ctx.lineWidth = 1;

  for (let x = 0; x < width; x += 3) {
    let min = 1;
    let max = -1;
    const start = x * step;
    for (let j = 0; j < step; j++) {
      const val = data[start + j] || 0;
      if (val < min) min = val;
      if (val > max) max = val;
    }
    const barTop = Math.max(2, mid + min * (mid - 4));
    const barBottom = Math.min(height - 2, mid + max * (mid - 4));
    const barHeight = Math.max(3, barBottom - barTop);
    ctx.fillRect(x, barTop, 2, barHeight);
  }
}

export function renderAudioConverterPanel({ lifecycle, showToast }) {
  const panel = document.createElement('div');
  panel.className = 'flex flex-col gap-5';

  /** @type {{ file: File, sourceUrl: string, buffer: AudioBuffer } | null} */
  let loadedAudio = null;
  let isProcessing = false;
  let targetCodec = 'wav16';
  let targetSampleRate = 0; // 0 = original
  let targetChannels = 0; // 0 = original
  let normalizePeak = false;
  let resultAudio = null; // { blob, outputName, url, sampleRate, channels, bitLabel }

  const errorSlot = document.createElement('div');

  const { element: dropzone } = createDropZone({
    id: 'fc-audio-input',
    accept: 'audio/*,.mp3,.wav,.ogg,.m4a,.aac,.flac,.webm,.aiff',
    multiple: false,
    icon: 'music',
    accentClass: 'bg-[var(--pop-coral)] text-[#111111]',
    title: 'Pilih atau seret file audio ke sini',
    subtitle: 'Mendukung MP3, WAV, OGG, M4A, AAC, FLAC, WebM. Didekode dan dikonversi 100% lokal di browser.',
    hint: `Maksimal ${formatBytes(MAX_AUDIO_BYTES)} · Output lossless WAV (16/24/32-bit) & AIFF`,
    onFiles: async (files) => {
      const picked = files[0];
      if (!picked) return;
      errorSlot.innerHTML = '';
      const ext = getFileExtension(picked.name);
      if (!picked.type.startsWith('audio/') && !SUPPORTED_AUDIO_EXTS.has(ext)) {
        errorSlot.appendChild(
          createAlertBox({
            tone: 'error',
            title: 'Format audio tidak dikenali',
            message: `File "${picked.name}" bukan format audio yang didukung.`,
          })
        );
        return;
      }
      if (picked.size === 0) {
        errorSlot.appendChild(createAlertBox({ tone: 'error', message: 'File audio kosong (0 byte).' }));
        return;
      }
      if (picked.size > MAX_AUDIO_BYTES) {
        errorSlot.appendChild(
          createAlertBox({
            tone: 'error',
            message: `Ukuran file (${formatBytes(picked.size)}) melebihi batas maksimal ${formatBytes(MAX_AUDIO_BYTES)}.`,
          })
        );
        return;
      }

      if (loadedAudio?.sourceUrl) lifecycle.revokeUrl(loadedAudio.sourceUrl);
      if (resultAudio?.url) lifecycle.revokeUrl(resultAudio.url);
      resultAudio = null;
      loadedAudio = null;

      workCard.classList.remove('hidden');
      workCard.innerHTML = '';
      const loadingRow = document.createElement('div');
      loadingRow.className = 'flex items-center gap-3 py-4 text-sm font-bold text-[var(--text-secondary)]';
      loadingRow.appendChild(createIcon('loader', 18, 'trove-spin'));
      const lt = document.createElement('span');
      lt.textContent = `Membaca & mendekode "${picked.name}"...`;
      loadingRow.appendChild(lt);
      workCard.appendChild(loadingRow);

      try {
        const buffer = await decodeAudioFile(picked);
        loadedAudio = {
          file: picked,
          sourceUrl: lifecycle.trackUrl(URL.createObjectURL(picked)),
          buffer,
        };
        renderWorkspace();
      } catch (err) {
        workCard.classList.add('hidden');
        errorSlot.appendChild(
          createAlertBox({
            tone: 'error',
            title: 'Gagal membaca audio',
            message: err instanceof Error ? err.message : 'Terjadi kesalahan saat mendekode audio.',
          })
        );
      }
    },
  });

  const workCard = document.createElement('div');
  workCard.className = 'trove-surface rounded-2xl p-4 sm:p-5 flex flex-col gap-4 hidden';
  const resultSlot = document.createElement('div');

  const renderWorkspace = () => {
    workCard.innerHTML = '';
    resultSlot.innerHTML = '';
    if (!loadedAudio) {
      workCard.classList.add('hidden');
      return;
    }

    workCard.classList.remove('hidden');
    const { file, sourceUrl, buffer } = loadedAudio;

    // Header + File info
    const topRow = document.createElement('div');
    topRow.className = 'flex items-start justify-between gap-3';

    const meta = document.createElement('div');
    meta.className = 'min-w-0 flex flex-col gap-1';
    const titleEl = document.createElement('p');
    titleEl.className = 'text-sm sm:text-base font-extrabold text-[var(--text-primary)] truncate';
    titleEl.textContent = file.name;
    const specEl = document.createElement('p');
    specEl.className = 'text-xs font-semibold text-[var(--text-secondary)] tabular-nums';
    specEl.textContent = `${formatBytes(file.size)} · Durasi ${formatDuration(buffer.duration)} · ${buffer.sampleRate} Hz · ${
      buffer.numberOfChannels === 1 ? 'Mono' : `${buffer.numberOfChannels} Channel`
    }`;
    meta.append(titleEl, specEl);

    const clearBtn = document.createElement('button');
    clearBtn.type = 'button';
    clearBtn.className = 'trove-icon-btn !min-w-[40px] !min-h-[40px]';
    clearBtn.setAttribute('aria-label', 'Hapus audio');
    clearBtn.disabled = isProcessing;
    clearBtn.appendChild(createIcon('x', 16));
    clearBtn.addEventListener('click', () => {
      if (isProcessing) return;
      lifecycle.revokeUrl(loadedAudio.sourceUrl);
      if (resultAudio?.url) lifecycle.revokeUrl(resultAudio.url);
      loadedAudio = null;
      resultAudio = null;
      errorSlot.innerHTML = '';
      renderWorkspace();
    });
    topRow.append(meta, clearBtn);

    // Waveform Canvas + Source Player
    const waveWrap = document.createElement('div');
    waveWrap.className =
      'rounded-xl border-2 border-[var(--border-ink)] bg-[#14151b] p-3 flex flex-col gap-2.5';
    const canvas = document.createElement('canvas');
    canvas.width = 720;
    canvas.height = 68;
    canvas.className = 'w-full h-[68px] block';
    drawWaveform(canvas, buffer);

    const srcAudioEl = document.createElement('audio');
    srcAudioEl.controls = true;
    srcAudioEl.src = sourceUrl;
    srcAudioEl.className = 'w-full h-9';
    waveWrap.append(canvas, srcAudioEl);

    // Conversion Options
    const optGrid = document.createElement('div');
    optGrid.className = 'grid grid-cols-1 sm:grid-cols-3 gap-3.5';

    // Format
    const fWrap = document.createElement('div');
    fWrap.className = 'flex flex-col gap-1.5';
    const fLabel = document.createElement('label');
    fLabel.htmlFor = 'fc-audio-format';
    fLabel.className = 'text-xs font-extrabold uppercase tracking-wider text-[var(--text-secondary)]';
    fLabel.textContent = 'Format Tujuan';
    const fSelect = document.createElement('select');
    fSelect.id = 'fc-audio-format';
    fSelect.className =
      'min-h-[44px] px-3 rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-canvas)] text-sm font-bold text-[var(--text-primary)] cursor-pointer';
    [
      { value: 'wav16', label: 'WAV — 16-bit PCM (Universal)' },
      { value: 'wav24', label: 'WAV — 24-bit PCM (Studio)' },
      { value: 'wav32', label: 'WAV — 32-bit Float (Master)' },
      { value: 'aiff16', label: 'AIFF — 16-bit PCM (Apple/DAW)' },
    ].forEach((o) => {
      const opt = document.createElement('option');
      opt.value = o.value;
      opt.textContent = o.label;
      if (o.value === targetCodec) opt.selected = true;
      fSelect.appendChild(opt);
    });
    fSelect.addEventListener('change', () => {
      targetCodec = fSelect.value;
    });
    fWrap.append(fLabel, fSelect);

    // Sample Rate
    const srWrap = document.createElement('div');
    srWrap.className = 'flex flex-col gap-1.5';
    const srLabel = document.createElement('label');
    srLabel.htmlFor = 'fc-audio-sr';
    srLabel.className = 'text-xs font-extrabold uppercase tracking-wider text-[var(--text-secondary)]';
    srLabel.textContent = 'Sample Rate';
    const srSelect = document.createElement('select');
    srSelect.id = 'fc-audio-sr';
    srSelect.className =
      'min-h-[44px] px-3 rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-canvas)] text-sm font-bold text-[var(--text-primary)] cursor-pointer';
    [
      { value: '0', label: `Asli (${buffer.sampleRate} Hz)` },
      { value: '48000', label: '48.000 Hz (Video/Studio)' },
      { value: '44100', label: '44.100 Hz (Standar CD)' },
      { value: '22050', label: '22.050 Hz (Ringan)' },
      { value: '16000', label: '16.000 Hz (Suara/Voice)' },
    ].forEach((o) => {
      const opt = document.createElement('option');
      opt.value = o.value;
      opt.textContent = o.label;
      if (Number(o.value) === targetSampleRate) opt.selected = true;
      srSelect.appendChild(opt);
    });
    srSelect.addEventListener('change', () => {
      targetSampleRate = Number(srSelect.value) || 0;
    });
    srWrap.append(srLabel, srSelect);

    // Channels
    const chWrap = document.createElement('div');
    chWrap.className = 'flex flex-col gap-1.5';
    const chLabel = document.createElement('label');
    chLabel.htmlFor = 'fc-audio-ch';
    chLabel.className = 'text-xs font-extrabold uppercase tracking-wider text-[var(--text-secondary)]';
    chLabel.textContent = 'Channel Audio';
    const chSelect = document.createElement('select');
    chSelect.id = 'fc-audio-ch';
    chSelect.className =
      'min-h-[44px] px-3 rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-canvas)] text-sm font-bold text-[var(--text-primary)] cursor-pointer';
    [
      { value: '0', label: `Asli (${buffer.numberOfChannels} ch)` },
      { value: '2', label: 'Stereo (2 Channel)' },
      { value: '1', label: 'Mono (1 Channel — Ukuran 50%)' },
    ].forEach((o) => {
      const opt = document.createElement('option');
      opt.value = o.value;
      opt.textContent = o.label;
      if (Number(o.value) === targetChannels) opt.selected = true;
      chSelect.appendChild(opt);
    });
    chSelect.addEventListener('change', () => {
      targetChannels = Number(chSelect.value) || 0;
    });
    chWrap.append(chLabel, chSelect);

    optGrid.append(fWrap, srWrap, chWrap);

    const footerRow = document.createElement('div');
    footerRow.className = 'flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[var(--border-ink)]/15';

    const normLabel = document.createElement('label');
    normLabel.className = 'inline-flex items-center gap-2 cursor-pointer select-none text-xs sm:text-sm font-bold';
    const normCheck = document.createElement('input');
    normCheck.type = 'checkbox';
    normCheck.checked = normalizePeak;
    normCheck.className = 'w-4 h-4 accent-[#111111] dark:accent-[#FFD014] cursor-pointer';
    normCheck.addEventListener('change', () => {
      normalizePeak = normCheck.checked;
    });
    const normTxt = document.createElement('span');
    normTxt.textContent = 'Normalisasi volume puncak (-1 dBFS)';
    normLabel.append(normCheck, normTxt);

    const convertBtn = document.createElement('button');
    convertBtn.type = 'button';
    convertBtn.className = 'trove-btn trove-btn-primary !min-h-[44px] w-full sm:w-auto justify-center';
    convertBtn.disabled = isProcessing;
    convertBtn.appendChild(createIcon(isProcessing ? 'loader' : 'refresh', 17, isProcessing ? 'trove-spin' : ''));
    const cTxt = document.createElement('span');
    cTxt.textContent = isProcessing ? 'Mengonversi Audio...' : 'Konversi Audio';
    convertBtn.appendChild(cTxt);

    convertBtn.addEventListener('click', async () => {
      if (!loadedAudio || isProcessing) return;
      isProcessing = true;
      errorSlot.innerHTML = '';
      renderWorkspace();

      try {
        const rendered = await resampleAndMixAudioBuffer(
          loadedAudio.buffer,
          targetSampleRate,
          targetChannels,
          normalizePeak
        );

        let blob;
        let outExt = 'wav';
        let bitLabel = 'WAV 16-bit PCM';
        if (targetCodec === 'wav24') {
          blob = encodeWavBlob(rendered, 24);
          bitLabel = 'WAV 24-bit PCM';
        } else if (targetCodec === 'wav32') {
          blob = encodeWavBlob(rendered, 32);
          bitLabel = 'WAV 32-bit Float';
        } else if (targetCodec === 'aiff16') {
          blob = encodeAiff16Blob(rendered);
          outExt = 'aiff';
          bitLabel = 'AIFF 16-bit PCM';
        } else {
          blob = encodeWavBlob(rendered, 16);
        }

        if (resultAudio?.url) lifecycle.revokeUrl(resultAudio.url);
        resultAudio = {
          blob,
          outputName: replaceFileExtension(loadedAudio.file.name, outExt),
          url: lifecycle.trackUrl(URL.createObjectURL(blob)),
          sampleRate: rendered.sampleRate,
          channels: rendered.numberOfChannels,
          bitLabel,
        };
        showToast(`Audio berhasil dikonversi ke ${bitLabel}`);
      } catch (err) {
        errorSlot.appendChild(
          createAlertBox({
            tone: 'error',
            title: 'Konversi audio gagal',
            message: err instanceof Error ? err.message : 'Gagal mengonversi audio.',
          })
        );
      } finally {
        isProcessing = false;
        renderWorkspace();
      }
    });

    footerRow.append(normLabel, convertBtn);
    workCard.append(topRow, waveWrap, optGrid, footerRow);

    // Result card
    if (resultAudio) {
      const resCard = document.createElement('div');
      resCard.className = 'trove-surface rounded-2xl p-4 sm:p-5 flex flex-col gap-3.5 trove-fade-in';

      const rHead = document.createElement('div');
      rHead.className = 'flex flex-col sm:flex-row sm:items-center justify-between gap-3';

      const rLeft = document.createElement('div');
      rLeft.className = 'min-w-0';
      const rTitle = document.createElement('p');
      rTitle.className = 'text-sm sm:text-base font-extrabold truncate';
      rTitle.textContent = resultAudio.outputName;
      const rSub = document.createElement('p');
      rSub.className = 'text-xs font-semibold text-[var(--text-secondary)] tabular-nums';
      rSub.textContent = `${resultAudio.bitLabel} · ${resultAudio.sampleRate} Hz · ${
        resultAudio.channels === 1 ? 'Mono' : 'Stereo'
      } · ${formatBytes(resultAudio.blob.size)}`;
      rLeft.append(rTitle, rSub);

      const dlBtn = document.createElement('button');
      dlBtn.type = 'button';
      dlBtn.className = 'trove-btn trove-btn-primary !min-h-[44px] w-full sm:w-auto justify-center';
      dlBtn.appendChild(createIcon('download', 17));
      const dlTxt = document.createElement('span');
      dlTxt.textContent = 'Unduh Audio';
      dlBtn.appendChild(dlTxt);
      dlBtn.addEventListener('click', () => {
        triggerBlobDownload(resultAudio.blob, resultAudio.outputName);
      });

      rHead.append(rLeft, dlBtn);

      const outPlayer = document.createElement('audio');
      outPlayer.controls = true;
      outPlayer.src = resultAudio.url;
      outPlayer.className = 'w-full h-10';

      resCard.append(rHead, outPlayer);
      resultSlot.appendChild(resCard);
    }
  };

  panel.append(dropzone, errorSlot, workCard, resultSlot);
  return panel;
}
