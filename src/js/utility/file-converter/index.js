import { createIcon } from '../../icons.js';
import { createLifecycleTracker } from './shared.js';
import { renderImageConverterPanel } from './image-engine.js';
import { renderDocumentConverterPanel } from './document-engine.js';
import { renderAudioConverterPanel } from './audio-engine.js';
import { renderArchiveConverterPanel } from './archive-engine.js';
import { renderDataToJsonPanel } from './data-to-json/index.js';

const CONVERTER_TABS = [
  {
    id: 'image',
    label: 'Gambar',
    subtitle: 'PNG, JPG, WebP, BMP, ICO, SVG (Lokal)',
    icon: 'image',
    accent: 'bg-[var(--pop-violet)] text-[#111111]',
  },
  {
    id: 'document',
    label: 'Dokumen',
    subtitle: 'Office → PDF (Server) & TXT/MD/CSV/JSON/PDF',
    icon: 'fileText',
    accent: 'bg-[var(--pop-green)] text-[#111111]',
  },
  {
    id: 'audio',
    label: 'Audio',
    subtitle: 'MP3, OGG, M4A, FLAC → WAV & AIFF (Lokal)',
    icon: 'music',
    accent: 'bg-[var(--pop-coral)] text-[#111111]',
  },
  {
    id: 'archive',
    label: 'Arsip ZIP',
    subtitle: 'Buat, ekstrak & kelola file ZIP (Lokal)',
    icon: 'fileArchive',
    accent: 'bg-[var(--pop-yellow)] text-[#111111]',
  },
  {
    id: 'data-json',
    label: 'Data → JSON',
    subtitle: 'TXT, CSV, XML, YAML, Log, ZIP → JSON',
    icon: 'database',
    accent: 'bg-[var(--pop-blue)] text-[#111111]',
  },
];

/**
 * Trove File Converter — 5-in-1 tool (Image, Document + Railway Office->PDF, Audio, ZIP Archive, Universal Data -> JSON).
 */
export function renderFileConverterTool({ initialParams, headerCard, showToast }) {
  const wrap = document.createElement('div');
  wrap.className = 'flex flex-col gap-5';

  const lifecycle = createLifecycleTracker();
  const onRouteChange = () => {
    lifecycle.disposeAll();
    window.removeEventListener('trove:route-change', onRouteChange);
  };
  window.addEventListener('trove:route-change', onRouteChange);

  const validTabIds = new Set(CONVERTER_TABS.map((t) => t.id));
  const paramTab = initialParams?.get?.('tab') || '';
  let activeTab = validTabIds.has(paramTab) ? paramTab : 'image';

  // Category switcher placed neatly inside headerCard
  const tabsGrid = document.createElement('div');
  tabsGrid.className = 'mt-4 grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-2.5';
  tabsGrid.setAttribute('role', 'tablist');
  tabsGrid.setAttribute('aria-label', 'Kategori File Converter');

  /** @type {Map<string, HTMLButtonElement>} */
  const tabButtons = new Map();

  // Lazily instantiate panels so switching tabs preserves user files & state
  /** @type {Map<string, HTMLElement>} */
  const panelCache = new Map();
  const stage = document.createElement('div');
  stage.className = 'w-full';

  const getOrCreatePanel = (tabId) => {
    if (panelCache.has(tabId)) return panelCache.get(tabId);
    let node;
    if (tabId === 'image') {
      node = renderImageConverterPanel({ lifecycle, showToast });
    } else if (tabId === 'document') {
      node = renderDocumentConverterPanel({ lifecycle, showToast });
    } else if (tabId === 'audio') {
      node = renderAudioConverterPanel({ lifecycle, showToast });
    } else if (tabId === 'data-json') {
      node = renderDataToJsonPanel({ lifecycle, showToast });
    } else {
      node = renderArchiveConverterPanel({ lifecycle, showToast });
    }
    panelCache.set(tabId, node);
    return node;
  };

  const syncTabs = () => {
    tabButtons.forEach((btn, id) => {
      const selected = id === activeTab;
      btn.setAttribute('aria-selected', String(selected));
      btn.className = `rounded-xl border-2 border-[var(--border-ink)] p-3 text-left flex items-center gap-2.5 cursor-pointer transition-all min-h-[56px] ${
        selected
          ? 'bg-[var(--pop-yellow)] text-[#111111] shadow-[3px_3px_0_0_var(--shadow-ink)]'
          : 'bg-[var(--bg-canvas)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-muted)]'
      }`;
    });

    stage.innerHTML = '';
    const panel = getOrCreatePanel(activeTab);
    panel.classList.add('trove-fade-in');
    stage.appendChild(panel);
  };

  CONVERTER_TABS.forEach((tab) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.setAttribute('role', 'tab');
    btn.setAttribute('aria-selected', String(tab.id === activeTab));

    const iconWrap = document.createElement('span');
    iconWrap.className = `w-9 h-9 rounded-lg border-2 border-[var(--border-ink)] ${tab.accent} flex items-center justify-center shrink-0`;
    iconWrap.appendChild(createIcon(tab.icon, 18));

    const txtCol = document.createElement('div');
    txtCol.className = 'min-w-0 flex flex-col';
    const lbl = document.createElement('span');
    lbl.className = 'text-xs sm:text-sm font-extrabold leading-tight truncate';
    lbl.textContent = tab.label;
    const sub = document.createElement('span');
    sub.className = 'text-[10px] sm:text-[11px] font-semibold opacity-80 leading-tight truncate mt-0.5';
    sub.textContent = tab.subtitle;
    txtCol.append(lbl, sub);

    btn.append(iconWrap, txtCol);
    btn.addEventListener('click', () => {
      if (activeTab === tab.id) return;
      activeTab = tab.id;
      syncTabs();
    });

    tabButtons.set(tab.id, btn);
    tabsGrid.appendChild(btn);
  });

  headerCard.appendChild(tabsGrid);
  syncTabs();

  wrap.appendChild(stage);
  return wrap;
}
