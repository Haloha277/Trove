import { createIcon } from '../icons.js';

/**
 * Helper UI bersama untuk seluruh tool kategori Info agar tetap konsisten
 * dengan gaya Neo-Pop Trove (tanpa duplikasi kode).
 */

export function createInfoDebugAccordion(rawData, openByDefault = false, showToast) {
  const details = document.createElement('details');
  details.className =
    'mt-5 rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-surface-muted)] overflow-hidden';
  if (openByDefault) details.open = true;

  const summary = document.createElement('summary');
  summary.className =
    'flex items-center justify-between gap-3 px-4 py-3 cursor-pointer font-bold text-sm select-none list-none hover:bg-[var(--bg-surface)] transition-colors';

  const left = document.createElement('span');
  left.className = 'inline-flex items-center gap-2';
  left.appendChild(createIcon('code', 16));
  const label = document.createElement('span');
  label.textContent = 'Debug: Raw Response';
  left.appendChild(label);
  summary.append(left, createIcon('chevronDown', 18));

  const body = document.createElement('div');
  body.className = 'border-t-2 border-[var(--border-ink)] p-4 bg-[var(--bg-surface)]';

  const formatted =
    typeof rawData === 'string'
      ? rawData
      : JSON.stringify(rawData ?? { info: 'Belum ada data.' }, null, 2);

  const toolbar = document.createElement('div');
  toolbar.className = 'flex items-center justify-between gap-2 mb-2 flex-wrap';
  const hint = document.createElement('span');
  hint.className = 'text-xs text-[var(--text-secondary)]';
  hint.textContent = 'Data mentah untuk inspeksi struktur respons.';

  const copyBtn = document.createElement('button');
  copyBtn.type = 'button';
  copyBtn.className =
    'inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold border-2 border-[var(--border-ink)] rounded-lg bg-[var(--bg-surface-muted)] hover:bg-[var(--pop-yellow)] hover:text-[#111111] transition-colors cursor-pointer';
  copyBtn.appendChild(createIcon('copy', 14));
  const copyTxt = document.createElement('span');
  copyTxt.textContent = 'Salin Raw';
  copyBtn.appendChild(copyTxt);
  copyBtn.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(formatted);
      showToast?.('Data debug disalin');
    } catch {
      showToast?.('Gagal menyalin');
    }
  });
  toolbar.append(hint, copyBtn);

  const pre = document.createElement('pre');
  pre.className =
    'font-mono text-xs leading-relaxed overflow-x-auto max-h-72 p-3 rounded-lg border border-[var(--border-ink)]/30 bg-[var(--bg-canvas)] text-[var(--text-primary)]';
  pre.textContent = formatted;

  body.append(toolbar, pre);
  details.append(summary, body);
  return details;
}

export function createInfoErrorBox(
  message,
  detailHint = '',
  rawData = null,
  showToast,
  actionEl = null
) {
  const box = document.createElement('div');
  box.className =
    'rounded-2xl border-2 border-[var(--state-error-border)] bg-[var(--state-error-bg)] text-[var(--state-error-text)] p-5 trove-fade-in';
  box.setAttribute('role', 'alert');

  const row = document.createElement('div');
  row.className = 'flex items-start gap-3';
  row.appendChild(createIcon('alert', 22, 'shrink-0 mt-0.5'));

  const content = document.createElement('div');
  content.className = 'flex-1 min-w-0';
  const heading = document.createElement('h3');
  heading.className = 'font-extrabold text-base mb-1';
  heading.textContent = 'Tidak dapat memuat data';

  const desc = document.createElement('p');
  desc.className = 'text-sm leading-relaxed';
  desc.textContent = message;
  content.append(heading, desc);

  if (detailHint) {
    const hint = document.createElement('p');
    hint.className = 'text-xs mt-2 opacity-90 leading-relaxed';
    hint.textContent = detailHint;
    content.appendChild(hint);
  }

  if (actionEl instanceof HTMLElement) {
    const actionWrap = document.createElement('div');
    actionWrap.className = 'mt-3 flex flex-wrap gap-2';
    actionWrap.appendChild(actionEl);
    content.appendChild(actionWrap);
  }

  row.appendChild(content);
  box.appendChild(row);

  if (rawData) {
    box.appendChild(createInfoDebugAccordion(rawData, true, showToast));
  }
  return box;
}

export function createInfoLoading(text = 'Memuat data...') {
  const box = document.createElement('div');
  box.className = 'trove-surface rounded-2xl p-5 sm:p-6 trove-fade-in';
  box.setAttribute('role', 'status');
  box.setAttribute('aria-live', 'polite');

  const row = document.createElement('div');
  row.className = 'flex items-center gap-3 mb-4';
  const iconSq = document.createElement('div');
  iconSq.className = 'trove-icon-square accent-yellow';
  iconSq.appendChild(createIcon('loader', 22, 'trove-spin'));
  const txt = document.createElement('p');
  txt.className = 'font-bold text-base';
  txt.textContent = text;
  row.append(iconSq, txt);

  const skel = document.createElement('div');
  skel.className = 'trove-skeleton h-36 rounded-xl border-2 border-[var(--border-ink)]';

  box.append(row, skel);
  return box;
}

export function createSourceBar(sourceLabel) {
  const p = document.createElement('p');
  p.className = 'text-xs font-bold text-[var(--text-secondary)] mt-2';
  p.textContent = sourceLabel;
  return p;
}
