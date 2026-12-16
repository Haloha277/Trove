import { createIcon } from '../../icons.js';
import { renderHeroSkinExplorerPanel } from './hero-skin-explorer.js';
import { renderWinRateCalculatorPanel } from './win-rate.js';
import { renderMlbbCoachPanel } from './mlbb-coach.js';
import { renderItemCounterPanel } from './item-counter.js';

const TOOLS_MI_TABS = [
  {
    id: 'hero-skin',
    label: 'Hero & Skin',
    subtitle: 'Cari hero MLBB, galeri skin asli & preset API',
    icon: 'search',
    accent: 'bg-[var(--pop-blue)] text-[#111111]',
  },
  {
    id: 'win-rate',
    label: 'Hitung Win Rate',
    subtitle: 'Simulasi kemenangan beruntun & rumus detail',
    icon: 'target',
    accent: 'bg-[var(--pop-green)] text-[#111111]',
  },
  {
    id: 'mlbb-coach',
    label: 'MLBB Coach',
    subtitle: 'Build advisor, 8 mode item & counter lawan',
    icon: 'shieldCheck',
    accent: 'bg-[var(--pop-coral)] text-[#111111]',
  },
  {
    id: 'item-counter',
    label: 'Item Counter',
    subtitle: 'Analisis item musuh & prioritas counter hero',
    icon: 'shield',
    accent: 'bg-[var(--pop-yellow)] text-[#111111]',
  },
];

function createSimpleLifecycle() {
  const disposers = new Set();
  return {
    add(fn) {
      if (typeof fn === 'function') disposers.add(fn);
    },
    disposeAll() {
      disposers.forEach((fn) => {
        try {
          fn();
        } catch {
          // abaikan cleanup error
        }
      });
      disposers.clear();
    },
  };
}

/**
 * Tools MI — Integrated MLBB Hero & Skin Explorer, Win Rate Calculator, MLBB Coach, and Item Counter.
 */
export function renderToolsMiTool({ initialParams, headerCard, showToast }) {
  const wrap = document.createElement('div');
  wrap.className = 'flex flex-col gap-5';

  const lifecycle = createSimpleLifecycle();
  const onRouteChange = () => {
    lifecycle.disposeAll();
    window.removeEventListener('trove:route-change', onRouteChange);
  };
  window.addEventListener('trove:route-change', onRouteChange);

  const validTabIds = new Set(TOOLS_MI_TABS.map((t) => t.id));
  const paramTab = initialParams?.get?.('tab') || '';
  let activeTab = validTabIds.has(paramTab) ? paramTab : 'hero-skin';

  const tabsGrid = document.createElement('div');
  tabsGrid.className = 'mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5';
  tabsGrid.setAttribute('role', 'tablist');
  tabsGrid.setAttribute('aria-label', 'Mode Tools MI');

  /** @type {Map<string, HTMLButtonElement>} */
  const tabButtons = new Map();
  /** @type {Map<string, HTMLElement>} */
  const panelCache = new Map();

  const stage = document.createElement('div');
  stage.className = 'w-full';

  const getOrCreatePanel = (tabId) => {
    if (panelCache.has(tabId)) return panelCache.get(tabId);
    const node =
      tabId === 'win-rate'
        ? renderWinRateCalculatorPanel({ showToast })
        : tabId === 'mlbb-coach'
        ? renderMlbbCoachPanel({ lifecycle, showToast })
        : tabId === 'item-counter'
        ? renderItemCounterPanel({ lifecycle, showToast })
        : renderHeroSkinExplorerPanel({ lifecycle, showToast });
    panelCache.set(tabId, node);
    return node;
  };

  const syncTabs = () => {
    tabButtons.forEach((btn, id) => {
      const selected = id === activeTab;
      btn.setAttribute('aria-selected', String(selected));
      btn.className = `rounded-xl border-2 border-[var(--border-ink)] p-3.5 text-left flex items-center gap-3 cursor-pointer transition-all min-h-[58px] ${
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

  TOOLS_MI_TABS.forEach((tab) => {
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
    lbl.className = 'text-sm font-extrabold leading-tight truncate';
    lbl.textContent = tab.label;
    const sub = document.createElement('span');
    sub.className = 'text-[11px] font-semibold opacity-80 leading-tight truncate mt-0.5';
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
