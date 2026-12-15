import { createIcon } from '../../../icons.js';
import { detectValueType } from './type-inference.js';

/**
 * Interactive, safe JSON Tree Viewer with lazy branch rendering
 * so huge datasets stay crisp and responsive without DOM lag.
 */
export function renderJsonTreeViewer(data, { searchQuery = '', onCopyPath } = {}) {
  const rootWrap = document.createElement('div');
  rootWrap.className =
    'max-h-[480px] overflow-auto rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg-canvas)] p-3 sm:p-4 font-mono text-xs leading-relaxed';

  const q = String(searchQuery || '').trim().toLowerCase();

  const MAX_INITIAL_KEYS = 80;

  const valueColorClass = (type) => {
    if (type === 'string') return 'text-emerald-700 dark:text-emerald-300';
    if (type === 'number') return 'text-blue-700 dark:text-blue-300';
    if (type === 'boolean') return 'text-purple-700 dark:text-purple-300';
    if (type === 'null') return 'text-rose-600 dark:text-rose-400 italic';
    return 'text-[var(--text-primary)]';
  };

  const renderPrimitiveSpan = (val, type) => {
    const span = document.createElement('span');
    span.className = `${valueColorClass(type)} break-all`;
    if (type === 'string') {
      const str = val.length > 260 ? `${val.slice(0, 260)}…` : val;
      span.textContent = JSON.stringify(str);
    } else if (type === 'null') {
      span.textContent = 'null';
    } else {
      span.textContent = String(val);
    }
    return span;
  };

  const buildNode = (keyLabel, val, pathStr, depth = 0) => {
    const type = detectValueType(val);
    const isBranch = type === 'object' || type === 'array';
    const rowWrap = document.createElement('div');
    rowWrap.className = 'flex flex-col';

    const line = document.createElement('div');
    line.className =
      'flex items-start gap-1.5 py-0.5 px-1.5 rounded-md hover:bg-[var(--bg-surface-muted)]/80 group';

    if (q) {
      const keyHit = keyLabel !== null && String(keyLabel).toLowerCase().includes(q);
      const valHit = !isBranch && String(val).toLowerCase().includes(q);
      if (keyHit || valHit) {
        line.classList.add('bg-[var(--pop-yellow)]/25');
      }
    }

    if (!isBranch) {
      const spacer = document.createElement('span');
      spacer.className = 'w-4 shrink-0 inline-block';
      line.appendChild(spacer);

      if (keyLabel !== null) {
        const kSpan = document.createElement('span');
        kSpan.className = 'font-bold text-[var(--text-primary)] shrink-0';
        kSpan.textContent = `${keyLabel}:`;
        line.appendChild(kSpan);
      }

      line.appendChild(renderPrimitiveSpan(val, type));

      const tTag = document.createElement('span');
      tTag.className = 'ml-1.5 text-[10px] text-[var(--text-muted)] opacity-75 shrink-0';
      tTag.textContent = `(${type})`;
      line.appendChild(tTag);

      if (onCopyPath) {
        const cpBtn = document.createElement('button');
        cpBtn.type = 'button';
        cpBtn.title = `Salin path: ${pathStr}`;
        cpBtn.className =
          'ml-auto opacity-0 group-hover:opacity-100 focus:opacity-100 px-1.5 py-0.5 rounded border border-[var(--border-ink)]/30 bg-[var(--bg-surface)] text-[10px] font-sans font-bold cursor-pointer shrink-0';
        cpBtn.textContent = 'Salin';
        cpBtn.addEventListener('click', () => onCopyPath(pathStr, val));
        line.appendChild(cpBtn);
      }

      rowWrap.appendChild(line);
      return rowWrap;
    }

    const entries = type === 'array' ? val.map((v, i) => [String(i), v]) : Object.entries(val);
    let expanded = depth < 2 && entries.length <= 40;
    let childrenMounted = false;

    const toggleBtn = document.createElement('button');
    toggleBtn.type = 'button';
    toggleBtn.className =
      'w-4 h-4 mt-0.5 flex items-center justify-center rounded hover:bg-[var(--bg-surface)] text-[var(--text-secondary)] cursor-pointer shrink-0';
    toggleBtn.setAttribute('aria-expanded', String(expanded));
    toggleBtn.appendChild(createIcon(expanded ? 'chevronDown' : 'chevronRight', 13));

    line.appendChild(toggleBtn);

    if (keyLabel !== null) {
      const kSpan = document.createElement('span');
      kSpan.className = 'font-bold text-[var(--text-primary)]';
      kSpan.textContent = `${keyLabel}:`;
      line.appendChild(kSpan);
    }

    const summary = document.createElement('span');
    summary.className = 'text-[var(--text-secondary)] font-semibold';
    summary.textContent =
      type === 'array' ? `Array[${entries.length}]` : `Object{${entries.length}}`;
    line.appendChild(summary);

    if (onCopyPath) {
      const cpBtn = document.createElement('button');
      cpBtn.type = 'button';
      cpBtn.title = `Salin JSON pada ${pathStr}`;
      cpBtn.className =
        'ml-auto opacity-0 group-hover:opacity-100 focus:opacity-100 px-1.5 py-0.5 rounded border border-[var(--border-ink)]/30 bg-[var(--bg-surface)] text-[10px] font-sans font-bold cursor-pointer shrink-0';
      cpBtn.textContent = 'Salin';
      cpBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        onCopyPath(pathStr, val);
      });
      line.appendChild(cpBtn);
    }

    const childrenBox = document.createElement('div');
    childrenBox.className = `pl-4 ml-2 border-l border-[var(--border-ink)]/20 ${expanded ? '' : 'hidden'}`;

    const mountChildren = () => {
      if (childrenMounted) return;
      childrenMounted = true;
      const limit = Math.min(entries.length, MAX_INITIAL_KEYS);
      for (let i = 0; i < limit; i++) {
        const [ck, cv] = entries[i];
        const nextPath = type === 'array' ? `${pathStr}[${ck}]` : `${pathStr}.${ck}`;
        childrenBox.appendChild(buildNode(ck, cv, nextPath, depth + 1));
      }
      if (entries.length > limit) {
        const moreBtn = document.createElement('button');
        moreBtn.type = 'button';
        moreBtn.className =
          'my-1 px-2.5 py-1 rounded-lg border border-[var(--border-ink)] bg-[var(--bg-surface)] text-[11px] font-sans font-bold cursor-pointer';
        moreBtn.textContent = `Tampilkan semua sisa (${entries.length - limit} item lagi)`;
        moreBtn.addEventListener('click', () => {
          moreBtn.remove();
          for (let i = limit; i < entries.length; i++) {
            const [ck, cv] = entries[i];
            const nextPath = type === 'array' ? `${pathStr}[${ck}]` : `${pathStr}.${ck}`;
            childrenBox.appendChild(buildNode(ck, cv, nextPath, depth + 1));
          }
        });
        childrenBox.appendChild(moreBtn);
      }
    };

    if (expanded) mountChildren();

    const toggleExpand = () => {
      expanded = !expanded;
      toggleBtn.setAttribute('aria-expanded', String(expanded));
      toggleBtn.innerHTML = '';
      toggleBtn.appendChild(createIcon(expanded ? 'chevronDown' : 'chevronRight', 13));
      if (expanded) mountChildren();
      childrenBox.classList.toggle('hidden', !expanded);
    };

    toggleBtn.addEventListener('click', toggleExpand);
    summary.classList.add('cursor-pointer');
    summary.addEventListener('click', toggleExpand);

    rowWrap.append(line, childrenBox);
    return rowWrap;
  };

  rootWrap.appendChild(buildNode('root', data, '$', 0));
  return rootWrap;
}
