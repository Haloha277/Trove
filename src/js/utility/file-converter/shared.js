import { createIcon } from '../../icons.js';

/**
 * Utility helpers shared across File Converter sub-engines.
 */

export function formatBytes(bytes) {
  if (typeof bytes !== 'number' || !Number.isFinite(bytes) || bytes < 0) return '0 B';
  if (bytes === 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const exp = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const val = bytes / 1024 ** exp;
  return `${val >= 100 || exp === 0 ? Math.round(val) : val.toFixed(val >= 10 ? 1 : 2)} ${units[exp]}`;
}

export function formatDuration(seconds) {
  if (typeof seconds !== 'number' || !Number.isFinite(seconds) || seconds < 0) return '00:00';
  const total = Math.round(seconds);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function getFileExtension(filename) {
  const name = String(filename || '').trim();
  const lastDot = name.lastIndexOf('.');
  if (lastDot <= 0 || lastDot === name.length - 1) return '';
  return name.slice(lastDot + 1).toLowerCase();
}

export function replaceFileExtension(filename, newExt) {
  const cleanExt = String(newExt || '').replace(/^\./, '').trim();
  const base = String(filename || 'hasil').trim() || 'hasil';
  const lastDot = base.lastIndexOf('.');
  const stem = lastDot > 0 ? base.slice(0, lastDot) : base;
  return cleanExt ? `${stem}.${cleanExt}` : stem;
}

export function sanitizeDownloadFilename(name, fallback = 'file-trove') {
  const clean = String(name || '')
    .replace(/[\\/:*?"<>|\u0000-\u001f]+/g, '_')
    .trim();
  return clean || fallback;
}

export function triggerBlobDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = sanitizeDownloadFilename(filename);
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 8000);
}

/**
 * Creates a reusable lifecycle registry so ObjectURLs, AbortControllers,
 * and AudioContexts are cleaned up when navigating away from the tool.
 */
export function createLifecycleTracker() {
  /** @type {Set<string>} */
  const objectUrls = new Set();
  /** @type {Set<() => void>} */
  const disposers = new Set();

  return {
    trackUrl(url) {
      if (url) objectUrls.add(url);
      return url;
    },
    revokeUrl(url) {
      if (url && objectUrls.has(url)) {
        try {
          URL.revokeObjectURL(url);
        } catch {
          // ignore
        }
        objectUrls.delete(url);
      }
    },
    onDispose(fn) {
      if (typeof fn === 'function') disposers.add(fn);
    },
    disposeAll() {
      objectUrls.forEach((url) => {
        try {
          URL.revokeObjectURL(url);
        } catch {
          // ignore
        }
      });
      objectUrls.clear();
      disposers.forEach((fn) => {
        try {
          fn();
        } catch {
          // ignore
        }
      });
      disposers.clear();
    },
  };
}

/**
 * Reusable accessible Dropzone matching Trove's Neo-Pop surface style.
 */
export function createDropZone({
  id,
  accept = '',
  multiple = false,
  title,
  subtitle,
  hint = '',
  icon = 'upload',
  accentClass = 'bg-[var(--pop-yellow)] text-[#111111]',
  onFiles,
}) {
  const zone = document.createElement('div');
  zone.className =
    'rounded-2xl border-2 border-dashed border-[var(--border-ink)] bg-[var(--bg-surface-muted)]/60 hover:bg-[var(--bg-surface-muted)] p-5 sm:p-7 text-center transition-colors cursor-pointer flex flex-col items-center justify-center gap-3 focus-within:ring-2 focus-within:ring-[var(--pop-yellow)]';
  zone.setAttribute('role', 'button');
  zone.tabIndex = 0;
  zone.setAttribute('aria-label', title);

  const input = document.createElement('input');
  input.id = id;
  input.type = 'file';
  if (accept) input.accept = accept;
  input.multiple = Boolean(multiple);
  input.className = 'sr-only';

  const iconBox = document.createElement('div');
  iconBox.className = `w-12 h-12 rounded-2xl border-2 border-[var(--border-ink)] ${accentClass} flex items-center justify-center shadow-[3px_3px_0_0_var(--shadow-ink)]`;
  iconBox.appendChild(createIcon(icon, 22));

  const titleEl = document.createElement('p');
  titleEl.className = 'text-sm sm:text-base font-extrabold text-[var(--text-primary)]';
  titleEl.textContent = title;

  const subEl = document.createElement('p');
  subEl.className = 'text-xs sm:text-sm text-[var(--text-secondary)] max-w-lg';
  subEl.textContent = subtitle;

  const pickBtn = document.createElement('span');
  pickBtn.className = 'trove-btn trove-btn-secondary !min-h-[40px] !px-4 text-xs sm:text-sm mt-1';
  pickBtn.appendChild(createIcon('folderOpen', 16));
  const pickTxt = document.createElement('span');
  pickTxt.textContent = multiple ? 'Pilih File (Bisa Banyak)' : 'Pilih File dari Perangkat';
  pickBtn.appendChild(pickTxt);

  zone.append(input, iconBox, titleEl, subEl, pickBtn);

  if (hint) {
    const hintEl = document.createElement('p');
    hintEl.className = 'text-[11px] font-semibold text-[var(--text-muted)]';
    hintEl.textContent = hint;
    zone.appendChild(hintEl);
  }

  const dispatchFiles = (fileList) => {
    const files = Array.from(fileList || []).filter(Boolean);
    if (files.length > 0) {
      onFiles(files);
    }
    input.value = '';
  };

  zone.addEventListener('click', (e) => {
    if (e.target === input) return;
    input.click();
  });

  zone.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      input.click();
    }
  });

  input.addEventListener('change', () => dispatchFiles(input.files));

  zone.addEventListener('dragover', (e) => {
    e.preventDefault();
    zone.classList.add('ring-2', 'ring-[var(--pop-yellow)]', 'bg-[var(--bg-surface)]');
  });

  zone.addEventListener('dragleave', () => {
    zone.classList.remove('ring-2', 'ring-[var(--pop-yellow)]', 'bg-[var(--bg-surface)]');
  });

  zone.addEventListener('drop', (e) => {
    e.preventDefault();
    zone.classList.remove('ring-2', 'ring-[var(--pop-yellow)]', 'bg-[var(--bg-surface)]');
    dispatchFiles(e.dataTransfer?.files);
  });

  return { element: zone, input };
}

export function createAlertBox({ tone = 'error', title = '', message, action = null }) {
  const styles =
    tone === 'error'
      ? 'bg-[var(--state-error-bg)] border-[var(--state-error-border)] text-[var(--state-error-text)]'
      : tone === 'success'
        ? 'bg-[var(--state-success-bg)] border-[var(--border-ink)] text-[var(--state-success-text)]'
        : tone === 'warning'
          ? 'bg-[var(--pop-butter)] border-[var(--border-ink)] text-[#111111]'
          : 'bg-[var(--bg-surface-muted)] border-[var(--border-ink)] text-[var(--text-primary)]';

  const box = document.createElement('div');
  box.className = `rounded-xl border-2 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${styles}`;
  box.setAttribute('role', tone === 'error' ? 'alert' : 'status');

  const left = document.createElement('div');
  left.className = 'flex items-start gap-2.5 min-w-0';
  const iconName =
    tone === 'error' ? 'alert' : tone === 'success' ? 'checkCircle' : tone === 'warning' ? 'alert' : 'info';
  left.appendChild(createIcon(iconName, 18, 'shrink-0 mt-0.5'));

  const textCol = document.createElement('div');
  textCol.className = 'min-w-0 flex flex-col gap-0.5';
  if (title) {
    const t = document.createElement('p');
    t.className = 'text-xs sm:text-sm font-extrabold';
    t.textContent = title;
    textCol.appendChild(t);
  }
  const msg = document.createElement('p');
  msg.className = 'text-xs sm:text-sm font-medium leading-relaxed break-words';
  msg.textContent = message;
  textCol.appendChild(msg);
  left.appendChild(textCol);
  box.appendChild(left);

  if (action) {
    box.appendChild(action);
  }
  return box;
}
