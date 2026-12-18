/**
 * 5-Band Web Audio Equalizer & Energy Analyser for Music Search & Player.
 * Safely attaches to an HTMLAudioElement with CORS enabled and gracefully falls back
 * if Web Audio API is unavailable or restricted.
 */

export const EQ_BANDS = [
  { id: '60', label: '60 Hz', short: '60', freq: 60, type: 'lowshelf', q: 0.7 },
  { id: '230', label: '230 Hz', short: '230', freq: 230, type: 'peaking', q: 1.0 },
  { id: '910', label: '910 Hz', short: '910', freq: 910, type: 'peaking', q: 1.0 },
  { id: '3600', label: '3.6 kHz', short: '3.6k', freq: 3600, type: 'peaking', q: 1.0 },
  { id: '14000', label: '14 kHz', short: '14k', freq: 14000, type: 'highshelf', q: 0.7 },
];

export const EQ_PRESETS = [
  { id: 'flat', label: 'Flat', bands: [0, 0, 0, 0, 0] },
  { id: 'bass', label: 'Bass Boost', bands: [6.5, 4.0, -0.5, 0.5, 1.5] },
  { id: 'pop', label: 'Pop', bands: [-1.5, 2.0, 4.5, 3.0, -1.0] },
  { id: 'vocal', label: 'Vocal', bands: [-3.0, -1.5, 4.5, 5.0, 1.5] },
  { id: 'rock', label: 'Rock', bands: [4.0, 2.0, -1.5, 3.0, 4.5] },
];

/**
 * Create a 5-band Equalizer controller around an HTMLAudioElement.
 * @param {HTMLAudioElement} audioEl
 * @param {{ enabled?: boolean, bands?: number[] }} [initial]
 */
export function createAudioEqualizer(audioEl, initial = {}) {
  let enabled = typeof initial.enabled === 'boolean' ? initial.enabled : true;
  let bands =
    Array.isArray(initial.bands) && initial.bands.length === 5
      ? initial.bands.map((v) => clampGain(v))
      : [0, 0, 0, 0, 0];

  /** @type {AudioContext | null} */
  let ctx = null;
  /** @type {MediaElementAudioSourceNode | null} */
  let source = null;
  /** @type {BiquadFilterNode[]} */
  let filters = [];
  /** @type {AnalyserNode | null} */
  let analyser = null;
  /** @type {Uint8Array | null} */
  let freqData = null;

  let status = 'idle'; // 'idle' | 'ready' | 'fallback'

  function clampGain(val) {
    const n = Number(val);
    if (!Number.isFinite(n)) return 0;
    return Math.max(-12, Math.min(12, Math.round(n * 2) / 2));
  }

  function applyGainsToNodes() {
    if (!ctx || filters.length !== 5) return;
    const now = ctx.currentTime;
    filters.forEach((filter, idx) => {
      const targetGain = enabled ? clampGain(bands[idx]) : 0;
      try {
        filter.gain.setTargetAtTime(targetGain, now, 0.025);
      } catch {
        filter.gain.value = targetGain;
      }
    });
  }

  function ensureConnected() {
    if (status === 'fallback') return false;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx || !audioEl) {
      status = 'fallback';
      return false;
    }

    if (!ctx) {
      try {
        ctx = new AudioCtx();
        source = ctx.createMediaElementSource(audioEl);
        filters = EQ_BANDS.map((def) => {
          const node = ctx.createBiquadFilter();
          node.type = def.type;
          node.frequency.value = def.freq;
          node.Q.value = def.q;
          node.gain.value = enabled ? clampGain(bands[EQ_BANDS.indexOf(def)]) : 0;
          return node;
        });

        analyser = ctx.createAnalyser();
        analyser.fftSize = 64;
        analyser.smoothingTimeConstant = 0.82;
        freqData = new Uint8Array(analyser.frequencyBinCount);

        let chain = source;
        filters.forEach((f) => {
          chain.connect(f);
          chain = f;
        });
        chain.connect(analyser);
        analyser.connect(ctx.destination);
        status = 'ready';
      } catch {
        status = 'fallback';
        filters = [];
        analyser = null;
        return false;
      }
    }

    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    applyGainsToNodes();
    return true;
  }

  function setEnabled(nextEnabled) {
    enabled = Boolean(nextEnabled);
    applyGainsToNodes();
  }

  function setBands(nextBands) {
    if (!Array.isArray(nextBands) || nextBands.length !== 5) return;
    bands = nextBands.map((v) => clampGain(v));
    applyGainsToNodes();
  }

  function setBand(index, gainDb) {
    if (index < 0 || index >= 5) return;
    bands[index] = clampGain(gainDb);
    applyGainsToNodes();
  }

  function getStatus() {
    return status;
  }

  /**
   * Normalized 0..1 audio energy (mainly low/mid bins) for subtle ambient glow reactivity.
   * Returns 0 cleanly when paused or in fallback mode.
   */
  function getAudioEnergy() {
    if (status !== 'ready' || !analyser || !freqData || audioEl.paused) return 0;
    try {
      analyser.getByteFrequencyData(freqData);
      let sum = 0;
      const sampleCount = Math.min(10, freqData.length);
      for (let i = 0; i < sampleCount; i++) {
        sum += freqData[i];
      }
      return Math.min(1, sum / (sampleCount * 255));
    } catch {
      return 0;
    }
  }

  /**
   * Full normalized spectrum bands (bass, mid, treble, overall, bins[0..1])
   * for Weyv radial ring visualizer & kinetic typography beat reactivity.
   */
  function getSpectrumBands() {
    if (status !== 'ready' || !analyser || !freqData || audioEl.paused) {
      return { overall: 0, bass: 0, mid: 0, treble: 0, bins: [] };
    }
    try {
      analyser.getByteFrequencyData(freqData);
      const len = freqData.length;
      const bins = new Array(Math.min(24, len));
      let bassSum = 0;
      let bassCount = 0;
      let midSum = 0;
      let midCount = 0;
      let trebleSum = 0;
      let trebleCount = 0;
      let allSum = 0;

      for (let i = 0; i < len; i++) {
        const val = freqData[i] / 255;
        allSum += val;
        if (i < bins.length) bins[i] = val;
        if (i <= 3) {
          bassSum += val;
          bassCount++;
        } else if (i <= 11) {
          midSum += val;
          midCount++;
        } else {
          trebleSum += val;
          trebleCount++;
        }
      }

      return {
        overall: len > 0 ? allSum / len : 0,
        bass: bassCount > 0 ? bassSum / bassCount : 0,
        mid: midCount > 0 ? midSum / midCount : 0,
        treble: trebleCount > 0 ? trebleSum / trebleCount : 0,
        bins,
      };
    } catch {
      return { overall: 0, bass: 0, mid: 0, treble: 0, bins: [] };
    }
  }

  function dispose() {
    if (ctx) {
      ctx.close().catch(() => {});
      ctx = null;
    }
    source = null;
    filters = [];
    analyser = null;
    freqData = null;
    status = 'idle';
  }

  return {
    ensureConnected,
    setEnabled,
    setBands,
    setBand,
    getStatus,
    getAudioEnergy,
    getSpectrumBands,
    dispose,
  };
}
