import { createIcon } from './icons.js';

/**
 * ============================================================================
 * Trove Smooth Animated Dropdown Component (src/js/dropdown.js)
 * ============================================================================
 * Menggantikan elemen <select> native agar tidak memunculkan dialog multi-action
 * bawaan OS di perangkat seluler. Selalu terbuka ke bawah dengan animasi halus,
 * rotasi chevron, dukungan keyboard, dan kompatibilitas `.value` + event `change`.
 * ============================================================================
 */

let globalListenersBound = false;

function ensureGlobalDropdownListeners() {
  if (globalListenersBound) return;
  globalListenersBound = true;

  document.addEventListener('pointerdown', (e) => {
    const target = e.target;
    document.querySelectorAll('.trove-dropdown[data-open="true"]').forEach((dd) => {
      if (target instanceof Node && !dd.contains(target)) {
        dd._closeMenu?.();
      }
    });
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      document.querySelectorAll('.trove-dropdown[data-open="true"]').forEach((dd) => {
        dd._closeMenu?.(true);
      });
    }
  });
}

function normalizeOptions(options = []) {
  return options.map((opt) => {
    if (typeof opt === 'string' || typeof opt === 'number') {
      return { value: String(opt), label: String(opt) };
    }
    return {
      value: String(opt.value ?? ''),
      label: String(opt.label ?? opt.value ?? ''),
      icon: opt.icon || '',
      badge: opt.badge !== undefined && opt.badge !== null ? String(opt.badge) : '',
      description: opt.description || '',
      disabled: Boolean(opt.disabled),
    };
  });
}

/**
 * Membuat komponen dropdown kustom yang membuka ke bawah secara halus.
 *
 * @param {{
 *   id?: string,
 *   options: Array<string | { value: string, label: string, icon?: string, badge?: string|number, description?: string, disabled?: boolean }>,
 *   value?: string,
 *   placeholder?: string,
 *   ariaLabel?: string,
 *   className?: string,
 *   triggerClassName?: string,
 *   menuAlign?: 'left' | 'right',
 *   menuMinWidthClass?: string,
 *   onChange?: (value: string, option: { value: string, label: string }) => void,
 * }} config
 */
export function createDropdown(config) {
  ensureGlobalDropdownListeners();

  let options = normalizeOptions(config.options || []);
  let currentValue =
    config.value !== undefined
      ? String(config.value)
      : options.length > 0
        ? options[0].value
        : '';

  const wrapper = document.createElement('div');
  wrapper.className = `trove-dropdown relative ${config.className || ''}`.trim();
  wrapper.dataset.open = 'false';

  const trigger = document.createElement('button');
  trigger.type = 'button';
  if (config.id) trigger.id = config.id;
  trigger.className = `trove-dropdown-trigger ${config.triggerClassName || ''}`.trim();
  trigger.setAttribute('aria-haspopup', 'listbox');
  trigger.setAttribute('aria-expanded', 'false');
  if (config.ariaLabel) {
    trigger.setAttribute('aria-label', config.ariaLabel);
  }

  const triggerLeft = document.createElement('span');
  triggerLeft.className = 'inline-flex items-center gap-2 min-w-0 flex-1 text-left';

  const triggerIconSlot = document.createElement('span');
  triggerIconSlot.className = 'shrink-0 hidden items-center text-[var(--text-secondary)]';

  const triggerLabel = document.createElement('span');
  triggerLabel.className = 'truncate';

  const triggerBadge = document.createElement('span');
  triggerBadge.className =
    'hidden shrink-0 px-1.5 py-0.5 rounded-md border border-[var(--border-ink)]/40 bg-[var(--bg-surface-muted)] text-[10px] font-extrabold tabular-nums';

  triggerLeft.append(triggerIconSlot, triggerLabel, triggerBadge);

  const chevronWrap = document.createElement('span');
  chevronWrap.className = 'trove-dropdown-chevron shrink-0 inline-flex items-center text-[var(--text-secondary)]';
  chevronWrap.appendChild(createIcon('chevronDown', 16));

  trigger.append(triggerLeft, chevronWrap);

  const menu = document.createElement('div');
  menu.className = `trove-dropdown-menu ${
    config.menuAlign === 'right' ? 'right-0' : 'left-0'
  } ${config.menuMinWidthClass || 'min-w-full'}`.trim();
  menu.setAttribute('role', 'listbox');
  if (config.ariaLabel) {
    menu.setAttribute('aria-label', config.ariaLabel);
  }

  let optionButtons = [];
  let highlightedIndex = -1;

  const syncTriggerView = () => {
    const selected = options.find((o) => o.value === currentValue);
    if (selected) {
      triggerLabel.textContent = selected.label;
      triggerLabel.classList.remove('text-[var(--text-muted)]');
      if (selected.icon) {
        triggerIconSlot.innerHTML = '';
        triggerIconSlot.appendChild(createIcon(selected.icon, 15));
        triggerIconSlot.classList.remove('hidden');
        triggerIconSlot.classList.add('inline-flex');
      } else {
        triggerIconSlot.classList.add('hidden');
        triggerIconSlot.classList.remove('inline-flex');
      }
      if (selected.badge) {
        triggerBadge.textContent = selected.badge;
        triggerBadge.classList.remove('hidden');
      } else {
        triggerBadge.classList.add('hidden');
      }
    } else {
      triggerLabel.textContent = config.placeholder || 'Pilih opsi...';
      triggerLabel.classList.add('text-[var(--text-muted)]');
      triggerIconSlot.classList.add('hidden');
      triggerIconSlot.classList.remove('inline-flex');
      triggerBadge.classList.add('hidden');
    }
  };

  const syncOptionStates = () => {
    optionButtons.forEach((btn, idx) => {
      const opt = options[idx];
      const isSelected = opt && opt.value === currentValue;
      const isHighlighted = idx === highlightedIndex;
      btn.setAttribute('aria-selected', isSelected ? 'true' : 'false');
      btn.dataset.selected = isSelected ? 'true' : 'false';
      btn.dataset.highlighted = isHighlighted ? 'true' : 'false';
      const checkEl = btn.querySelector('[data-dd-check]');
      if (checkEl) {
        checkEl.classList.toggle('opacity-0', !isSelected);
        checkEl.classList.toggle('scale-75', !isSelected);
      }
    });
  };

  const openMenu = () => {
    document.querySelectorAll('.trove-dropdown[data-open="true"]').forEach((other) => {
      if (other !== wrapper) other._closeMenu?.();
    });

    wrapper.dataset.open = 'true';
    trigger.setAttribute('aria-expanded', 'true');
    const selectedIdx = options.findIndex((o) => o.value === currentValue && !o.disabled);
    highlightedIndex =
      selectedIdx >= 0 ? selectedIdx : options.findIndex((o) => !o.disabled);
    syncOptionStates();

    if (highlightedIndex >= 0 && optionButtons[highlightedIndex]) {
      optionButtons[highlightedIndex].scrollIntoView({ block: 'nearest' });
    }
  };

  const closeMenu = (restoreFocus = false) => {
    if (wrapper.dataset.open !== 'true') return;
    wrapper.dataset.open = 'false';
    trigger.setAttribute('aria-expanded', 'false');
    highlightedIndex = -1;
    syncOptionStates();
    if (restoreFocus) {
      trigger.focus();
    }
  };

  wrapper._closeMenu = closeMenu;

  const selectOption = (opt) => {
    if (!opt || opt.disabled) return;
    const prevValue = currentValue;
    currentValue = opt.value;
    syncTriggerView();
    closeMenu(true);

    if (prevValue !== currentValue || config.alwaysEmitOnSelect) {
      config.onChange?.(currentValue, opt);
      wrapper.dispatchEvent(new Event('change', { bubbles: true }));
    }
  };

  const buildMenuItems = () => {
    menu.innerHTML = '';
    optionButtons = [];

    options.forEach((opt, idx) => {
      const item = document.createElement('button');
      item.type = 'button';
      item.role = 'option';
      item.className = 'trove-dropdown-item';
      item.disabled = opt.disabled;

      const left = document.createElement('span');
      left.className = 'inline-flex items-center gap-2.5 min-w-0 flex-1 text-left';

      if (opt.icon) {
        const ic = document.createElement('span');
        ic.className = 'shrink-0 inline-flex items-center text-[var(--text-secondary)]';
        ic.appendChild(createIcon(opt.icon, 15));
        left.appendChild(ic);
      }

      const txtCol = document.createElement('span');
      txtCol.className = 'min-w-0 flex-1';

      const lbl = document.createElement('span');
      lbl.className = 'block truncate font-bold';
      lbl.textContent = opt.label;
      txtCol.appendChild(lbl);

      if (opt.description) {
        const desc = document.createElement('span');
        desc.className = 'block text-[11px] font-medium text-[var(--text-muted)] truncate';
        desc.textContent = opt.description;
        txtCol.appendChild(desc);
      }

      left.appendChild(txtCol);

      const right = document.createElement('span');
      right.className = 'inline-flex items-center gap-1.5 shrink-0';

      if (opt.badge) {
        const badge = document.createElement('span');
        badge.className =
          'px-1.5 py-0.5 rounded-md border border-[var(--border-ink)]/30 bg-[var(--bg-surface)] text-[10px] font-extrabold text-[var(--text-secondary)] tabular-nums';
        badge.textContent = opt.badge;
        right.appendChild(badge);
      }

      const checkWrap = document.createElement('span');
      checkWrap.dataset.ddCheck = 'true';
      checkWrap.className =
        'inline-flex items-center justify-center w-5 h-5 rounded-md bg-[var(--pop-yellow)] text-[#111111] border border-[var(--border-ink)] transition-all duration-150';
      checkWrap.appendChild(createIcon('check', 12));
      right.appendChild(checkWrap);

      item.append(left, right);

      item.addEventListener('click', (e) => {
        e.stopPropagation();
        selectOption(opt);
      });

      item.addEventListener('pointerenter', () => {
        if (opt.disabled) return;
        highlightedIndex = idx;
        syncOptionStates();
      });

      optionButtons.push(item);
      menu.appendChild(item);
    });

    syncTriggerView();
    syncOptionStates();
  };

  trigger.addEventListener('click', (e) => {
    e.stopPropagation();
    if (wrapper.dataset.open === 'true') {
      closeMenu(false);
    } else {
      openMenu();
    }
  });

  const moveHighlight = (delta) => {
    if (options.length === 0) return;
    let next = highlightedIndex;
    for (let step = 0; step < options.length; step++) {
      next = (next + delta + options.length) % options.length;
      if (!options[next].disabled) {
        highlightedIndex = next;
        syncOptionStates();
        optionButtons[next]?.scrollIntoView({ block: 'nearest' });
        return;
      }
    }
  };

  wrapper.addEventListener('keydown', (e) => {
    const isOpen = wrapper.dataset.open === 'true';
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (!isOpen) openMenu();
      else moveHighlight(1);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (!isOpen) openMenu();
      else moveHighlight(-1);
    } else if (e.key === 'Home' && isOpen) {
      e.preventDefault();
      highlightedIndex = options.findIndex((o) => !o.disabled);
      syncOptionStates();
    } else if (e.key === 'End' && isOpen) {
      e.preventDefault();
      for (let i = options.length - 1; i >= 0; i--) {
        if (!options[i].disabled) {
          highlightedIndex = i;
          break;
        }
      }
      syncOptionStates();
    } else if ((e.key === 'Enter' || e.key === ' ') && isOpen) {
      e.preventDefault();
      if (highlightedIndex >= 0 && options[highlightedIndex]) {
        selectOption(options[highlightedIndex]);
      }
    } else if (e.key === 'Escape' && isOpen) {
      e.preventDefault();
      closeMenu(true);
    }
  });

  buildMenuItems();
  wrapper.append(trigger, menu);

  Object.defineProperty(wrapper, 'value', {
    get() {
      return currentValue;
    },
    set(val) {
      currentValue = String(val ?? '');
      syncTriggerView();
      syncOptionStates();
    },
  });

  wrapper.setValue = (val, emit = false) => {
    const str = String(val ?? '');
    const opt = options.find((o) => o.value === str);
    currentValue = str;
    syncTriggerView();
    syncOptionStates();
    if (emit && opt) {
      config.onChange?.(currentValue, opt);
      wrapper.dispatchEvent(new Event('change', { bubbles: true }));
    }
  };

  wrapper.setOptions = (newOptions, nextValue) => {
    options = normalizeOptions(newOptions || []);
    if (nextValue !== undefined) {
      currentValue = String(nextValue);
    } else if (!options.some((o) => o.value === currentValue)) {
      currentValue = options[0]?.value ?? '';
    }
    buildMenuItems();
  };

  wrapper.focus = () => trigger.focus();

  return wrapper;
}
