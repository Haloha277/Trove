import { createIcon } from '../icons.js';

const PUTER_SDK_URL = 'https://js.puter.com/v2/';

const AI_MODELS = [
  {
    value: 'gpt-4o',
    label: 'gpt-4o',
    provider: 'OpenAI',
    description: 'Model serbaguna, cepat & akurat',
  },
  {
    value: 'claude-3-5-sonnet',
    label: 'claude-3-5-sonnet',
    provider: 'Anthropic',
    description: 'Unggul untuk coding, penulisan & analisis',
  },
  {
    value: 'gemini-1.5-pro',
    label: 'gemini-1.5-pro',
    provider: 'Google',
    description: 'Pemahaman konteks panjang & mendalam',
  },
];

const QUICK_PROMPTS = [
  {
    title: 'Buat Desain & Kode UI',
    subtitle: 'Contoh komponen card dark mode dengan HTML & Tailwind',
    prompt: 'Buatkan contoh card UI modern dark mode dengan kode HTML dan Tailwind CSS yang rapi.',
  },
  {
    title: 'Jelaskan Konsep Teknis',
    subtitle: 'Perbedaan async/await dan Promise di JavaScript',
    prompt: 'Jelaskan perbedaan async/await dan Promise di JavaScript beserta contoh kodenya.',
  },
  {
    title: 'Ringkas & Susun Rencana',
    subtitle: 'Checklist produktif untuk proyek aplikasi web',
    prompt: 'Buatkan checklist terstruktur untuk meluncurkan aplikasi web modern dari nol hingga produksi.',
  },
  {
    title: 'Bantu Tulis & Edit Teks',
    subtitle: 'Draft pesan profesional yang singkat dan jelas',
    prompt: 'Buatkan contoh pesan pembaruan progres proyek yang profesional, singkat, dan sopan.',
  },
];

function ensurePuterSdk() {
  if (typeof window !== 'undefined' && window.puter?.ai?.chat) {
    return Promise.resolve(window.puter);
  }
  return new Promise((resolve, reject) => {
    const existing = document.querySelector(`script[src="${PUTER_SDK_URL}"]`);
    if (existing) {
      const checkReady = () => {
        if (window.puter?.ai?.chat) {
          resolve(window.puter);
          return true;
        }
        return false;
      };
      if (checkReady()) return;
      existing.addEventListener(
        'load',
        () => {
          if (!checkReady()) {
            reject(new Error('SDK Puter.js dimuat tetapi puter.ai.chat tidak tersedia.'));
          }
        },
        { once: true }
      );
      existing.addEventListener(
        'error',
        () => reject(new Error('Gagal memuat Puter.js. Periksa koneksi internet Anda.')),
        { once: true }
      );
      setTimeout(() => {
        if (!checkReady()) {
          reject(new Error('Puter.js belum siap. Muat ulang halaman atau cek koneksi Anda.'));
        }
      }, 6500);
      return;
    }

    const script = document.createElement('script');
    script.src = PUTER_SDK_URL;
    script.async = true;
    script.onload = () => {
      if (window.puter?.ai?.chat) resolve(window.puter);
      else reject(new Error('SDK Puter.js tidak menginisialisasi puter.ai.chat.'));
    };
    script.onerror = () => {
      script.remove();
      reject(new Error('Gagal mengunduh Puter.js. Periksa koneksi internet Anda.'));
    };
    document.head.appendChild(script);
  });
}

function extractPuterReplyText(response) {
  if (typeof response === 'string') return response.trim();
  if (!response || typeof response !== 'object') return '';

  const msgContent = response.message?.content;
  if (typeof msgContent === 'string' && msgContent.trim()) {
    return msgContent.trim();
  }
  if (Array.isArray(msgContent)) {
    const joined = msgContent
      .map((part) => (typeof part === 'string' ? part : part?.text || part?.content || ''))
      .join('')
      .trim();
    if (joined) return joined;
  }

  const choiceContent = response.choices?.[0]?.message?.content;
  if (typeof choiceContent === 'string' && choiceContent.trim()) {
    return choiceContent.trim();
  }
  if (typeof response.text === 'string' && response.text.trim()) {
    return response.text.trim();
  }
  if (typeof response.output_text === 'string' && response.output_text.trim()) {
    return response.output_text.trim();
  }

  if (typeof response.toString === 'function') {
    const str = String(response);
    if (str && str !== '[object Object]') return str.trim();
  }
  return '';
}

function classifyPuterError(err) {
  const rawMsg =
    typeof err === 'string'
      ? err
      : err?.error?.message || err?.message || err?.statusText || '';
  const lower = String(rawMsg).toLowerCase();

  const isAuthError =
    err?.status === 401 ||
    err?.code === 401 ||
    lower.includes('auth') ||
    lower.includes('sign in') ||
    lower.includes('signin') ||
    lower.includes('login') ||
    lower.includes('logged in') ||
    lower.includes('unauthorized') ||
    lower.includes('token') ||
    lower.includes('whoami');

  if (isAuthError) {
    return {
      isAuth: true,
      message:
        'Kamu belum login ke akun Puter. Klik tombol "Masuk Puter" di bawah untuk mengaktifkan chat gratis tanpa API key.',
    };
  }

  if (lower.includes('popup') || lower.includes('blocked')) {
    return {
      isAuth: true,
      message:
        'Jendela login Puter diblokir oleh browser. Izinkan popup lalu klik "Masuk Puter" di bawah.',
    };
  }

  if (lower.includes('rate') || lower.includes('limit') || err?.status === 429) {
    return {
      isAuth: false,
      message: 'Permintaan terlalu cepat (rate limit). Tunggu beberapa detik lalu coba lagi.',
    };
  }

  return {
    isAuth: false,
    message: rawMsg
      ? `Gagal terhubung ke AI: ${rawMsg}`
      : 'Terjadi kesalahan jaringan saat menghubungi Puter.js. Silakan coba lagi.',
  };
}

/**
 * Inline Markdown parser (aman tanpa innerHTML: mendukung **bold**, *italic*, `inline code`).
 */
function appendInlineFormattedText(targetEl, rawText) {
  const tokenRegex = /(`[^`]+`|\*\*[^*]+\*\*|\*[^*]+\*)/g;
  let lastIdx = 0;
  let match;

  while ((match = tokenRegex.exec(rawText)) !== null) {
    if (match.index > lastIdx) {
      targetEl.appendChild(document.createTextNode(rawText.slice(lastIdx, match.index)));
    }
    const token = match[0];
    if (token.startsWith('`') && token.endsWith('`') && token.length >= 2) {
      const code = document.createElement('code');
      code.className =
        'px-1.5 py-0.5 mx-0.5 rounded-md bg-[#26272D] border border-white/10 font-mono text-[13px] text-[#E5E7EB]';
      code.textContent = token.slice(1, -1);
      targetEl.appendChild(code);
    } else if (token.startsWith('**') && token.endsWith('**') && token.length >= 4) {
      const strong = document.createElement('strong');
      strong.className = 'font-bold text-white';
      strong.textContent = token.slice(2, -2);
      targetEl.appendChild(strong);
    } else if (token.startsWith('*') && token.endsWith('*') && token.length >= 2) {
      const em = document.createElement('em');
      em.className = 'italic text-[#E5E7EB]';
      em.textContent = token.slice(1, -1);
      targetEl.appendChild(em);
    }
    lastIdx = tokenRegex.lastIndex;
  }

  if (lastIdx < rawText.length) {
    targetEl.appendChild(document.createTextNode(rawText.slice(lastIdx)));
  }
}

/**
 * Membangun blok kode bergaya ChatGPT gelap (header nama bahasa + tombol Copy di kanan + body monospace).
 */
function buildCodeBlockCard(language, codeText, showToast) {
  const card = document.createElement('div');
  card.className =
    'my-2 rounded-2xl border border-white/10 bg-[#17181D] overflow-hidden shadow-[0_4px_16px_rgba(0,0,0,0.35)]';

  const header = document.createElement('div');
  header.className =
    'flex items-center justify-between gap-3 px-4 py-2.5 border-b border-white/10 bg-[#1E2026]';

  const langLbl = document.createElement('span');
  langLbl.className = 'text-xs font-semibold text-[#9CA3AF] tracking-wide';
  langLbl.textContent = language || 'Code';

  const copyBtn = document.createElement('button');
  copyBtn.type = 'button';
  copyBtn.className =
    'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg hover:bg-white/10 text-xs font-semibold text-[#D1D5DB] hover:text-white transition-colors cursor-pointer';
  copyBtn.appendChild(createIcon('copy', 13));
  const copyTxt = document.createElement('span');
  copyTxt.textContent = 'Salin';
  copyBtn.appendChild(copyTxt);
  copyBtn.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(codeText);
      copyTxt.textContent = 'Disalin';
      showToast?.('Kode disalin ke clipboard');
      setTimeout(() => {
        copyTxt.textContent = 'Salin';
      }, 1800);
    } catch {
      showToast?.('Gagal menyalin kode', 'error');
    }
  });

  header.append(langLbl, copyBtn);

  const pre = document.createElement('pre');
  pre.className =
    'p-4 overflow-x-auto font-mono text-[13px] leading-[1.6] text-[#E5E7EB]';
  const codeEl = document.createElement('code');
  codeEl.textContent = codeText;
  pre.appendChild(codeEl);

  card.append(header, pre);
  return card;
}

/**
 * Renderer Markdown aman (tanpa innerHTML) mengikuti gaya tipografi pada gambar/video referensi:
 * Heading, Bold, Italic, Inline Code, Code Block, List, Blockquote, dan Tabel.
 */
function renderRichMarkdown(markdownText, showToast) {
  const container = document.createElement('div');
  container.className = 'flex flex-col gap-2.5 text-[15px] leading-[1.7] text-[#ECEEF2] break-words';

  const segments = String(markdownText || '').split(/(```[\s\S]*?```)/g);

  for (const segment of segments) {
    if (!segment) continue;

    if (segment.startsWith('```') && segment.endsWith('```') && segment.length >= 6) {
      const inner = segment.slice(3, -3);
      const newlineIdx = inner.indexOf('\n');
      const lang = newlineIdx !== -1 ? inner.slice(0, newlineIdx).trim() : '';
      const codeBody = (newlineIdx !== -1 ? inner.slice(newlineIdx + 1) : inner).replace(/\n$/, '');
      container.appendChild(buildCodeBlockCard(lang, codeBody, showToast));
      continue;
    }

    const lines = segment.split(/\r?\n/);
    let i = 0;

    while (i < lines.length) {
      const line = lines[i];
      const trimmed = line.trim();

      if (!trimmed) {
        i++;
        continue;
      }

      // Headings (# / ## / ###)
      const headingMatch = trimmed.match(/^(#{1,3})\s+(.+)$/);
      if (headingMatch) {
        const level = headingMatch[1].length;
        const h = document.createElement(level === 1 ? 'h2' : level === 2 ? 'h3' : 'h4');
        h.className =
          level === 1
            ? 'text-[19px] sm:text-[21px] font-bold text-white tracking-tight mt-1.5'
            : level === 2
              ? 'text-[17px] sm:text-[18px] font-bold text-white tracking-tight mt-1'
              : 'text-[15.5px] font-bold text-white mt-0.5';
        appendInlineFormattedText(h, headingMatch[2]);
        container.appendChild(h);
        i++;
        continue;
      }

      // Markdown Table (| a | b |)
      if (trimmed.startsWith('|') && i + 1 < lines.length && /^\|?[\s:-]+\|/.test(lines[i + 1].trim())) {
        const parseCells = (row) =>
          row
            .trim()
            .replace(/^\|/, '')
            .replace(/\|$/, '')
            .split('|')
            .map((c) => c.trim());

        const headers = parseCells(trimmed);
        i += 2; // lewati baris header + separator
        const rows = [];
        while (i < lines.length && lines[i].trim().startsWith('|')) {
          rows.push(parseCells(lines[i]));
          i++;
        }

        const tableWrap = document.createElement('div');
        tableWrap.className = 'my-1 overflow-x-auto rounded-xl border border-white/10 bg-[#15161B]';
        const table = document.createElement('table');
        table.className = 'w-full text-left border-collapse text-[13.5px]';

        const thead = document.createElement('thead');
        thead.className = 'border-b border-white/10 bg-white/[0.03]';
        const trH = document.createElement('tr');
        headers.forEach((hText) => {
          const th = document.createElement('th');
          th.className = 'px-3.5 py-2.5 font-bold text-white';
          appendInlineFormattedText(th, hText);
          trH.appendChild(th);
        });
        thead.appendChild(trH);

        const tbody = document.createElement('tbody');
        rows.forEach((rCells) => {
          const tr = document.createElement('tr');
          tr.className = 'border-b border-white/[0.06] last:border-b-0';
          headers.forEach((_, colIdx) => {
            const td = document.createElement('td');
            td.className = 'px-3.5 py-2.5 text-[#D1D5DB]';
            appendInlineFormattedText(td, rCells[colIdx] || '');
            tr.appendChild(td);
          });
          tbody.appendChild(tr);
        });

        table.append(thead, tbody);
        tableWrap.appendChild(table);
        container.appendChild(tableWrap);
        continue;
      }

      // Bullet List (- / *)
      if (/^[-*•]\s+/.test(trimmed)) {
        const ul = document.createElement('ul');
        ul.className = 'list-disc pl-5 flex flex-col gap-1.5 text-[15px] text-[#E5E7EB]';
        while (i < lines.length && /^[-*•]\s+/.test(lines[i].trim())) {
          const li = document.createElement('li');
          li.className = 'leading-[1.65]';
          appendInlineFormattedText(li, lines[i].trim().replace(/^[-*•]\s+/, ''));
          ul.appendChild(li);
          i++;
        }
        container.appendChild(ul);
        continue;
      }

      // Numbered List (1. )
      if (/^\d+[.)]\s+/.test(trimmed)) {
        const ol = document.createElement('ol');
        ol.className = 'list-decimal pl-5 flex flex-col gap-1.5 text-[15px] text-[#E5E7EB]';
        while (i < lines.length && /^\d+[.)]\s+/.test(lines[i].trim())) {
          const li = document.createElement('li');
          li.className = 'leading-[1.65]';
          appendInlineFormattedText(li, lines[i].trim().replace(/^\d+[.)]\s+/, ''));
          ol.appendChild(li);
          i++;
        }
        container.appendChild(ol);
        continue;
      }

      // Blockquote (> )
      if (trimmed.startsWith('>')) {
        const bq = document.createElement('blockquote');
        bq.className =
          'border-l-2 border-[#3B82F6] pl-3.5 py-1 text-[14.5px] text-[#CBD5E1] italic bg-white/[0.02] rounded-r-lg';
        const quoteLines = [];
        while (i < lines.length && lines[i].trim().startsWith('>')) {
          quoteLines.push(lines[i].trim().replace(/^>\s?/, ''));
          i++;
        }
        appendInlineFormattedText(bq, quoteLines.join(' '));
        container.appendChild(bq);
        continue;
      }

      // Regular paragraph lines grouped until blank or structural marker
      const paraLines = [];
      while (i < lines.length) {
        const cur = lines[i].trim();
        if (
          !cur ||
          /^(#{1,3})\s+/.test(cur) ||
          /^[-*•]\s+/.test(cur) ||
          /^\d+[.)]\s+/.test(cur) ||
          cur.startsWith('>') ||
          (cur.startsWith('|') && i + 1 < lines.length && /^\|?[\s:-]+\|/.test(lines[i + 1].trim()))
        ) {
          break;
        }
        paraLines.push(cur);
        i++;
      }
      if (paraLines.length > 0) {
        const p = document.createElement('p');
        p.className = 'text-[15px] leading-[1.7] text-[#ECEEF2]';
        appendInlineFormattedText(p, paraLines.join('\n'));
        container.appendChild(p);
      }
    }
  }

  return container;
}

/**
 * Trove AI — Sleek Dark ChatGPT-Inspired Multi-Model Chat via Puter.js v2
 */
export function renderTroveAiTool({ showToast } = {}) {
  const root = document.createElement('div');
  root.className =
    'relative rounded-[24px] border border-white/10 bg-[#0D0E11] text-[#F3F4F6] shadow-[0_18px_48px_rgba(0,0,0,0.45)] overflow-hidden flex flex-col h-[76vh] min-h-[540px] max-h-[820px] trove-fade-in';

  /** @type {{ role: 'user' | 'assistant' | 'error', text: string, model?: string, isAuth?: boolean, promptRef?: string }[]} */
  const messages = [];

  const state = {
    selectedModel: AI_MODELS[0].value,
    isSending: false,
    signedInUser: null,
    modelMenuOpen: false,
  };

  let disposed = false;
  let reqSeq = 0;

  const closeMenusOnOutsideClick = (e) => {
    if (state.modelMenuOpen && !modelWrap.contains(e.target)) {
      state.modelMenuOpen = false;
      syncModelMenu();
    }
  };
  document.addEventListener('pointerdown', closeMenusOnOutsideClick);

  const cleanup = () => {
    disposed = true;
    document.removeEventListener('pointerdown', closeMenusOnOutsideClick);
    window.removeEventListener('trove:route-change', cleanup);
  };
  window.addEventListener('trove:route-change', cleanup);

  // --------------------------------------------------------------------------
  // 1. Sleek Top Header (Model Pill Dropdown + Auth & New Chat Pill)
  // --------------------------------------------------------------------------
  const header = document.createElement('header');
  header.className =
    'shrink-0 px-3.5 sm:px-5 py-3 border-b border-white/[0.08] bg-[#121318]/95 backdrop-blur flex items-center justify-between gap-2.5 z-20';

  // Left: Custom Sleek Dark Model Dropdown Pill
  const modelWrap = document.createElement('div');
  modelWrap.className = 'relative';

  const modelTrigger = document.createElement('button');
  modelTrigger.type = 'button';
  modelTrigger.id = 'trove-ai-model-dropdown';
  modelTrigger.className =
    'inline-flex items-center gap-2 px-3.5 py-2 rounded-full border border-white/12 bg-[#1A1C22] hover:bg-[#22252E] text-xs sm:text-sm font-bold text-white transition-colors cursor-pointer';
  modelTrigger.setAttribute('aria-haspopup', 'listbox');
  modelTrigger.setAttribute('aria-expanded', 'false');

  const modelDot = document.createElement('span');
  modelDot.className = 'w-2 h-2 rounded-full bg-[#10B981] shrink-0';
  const modelLabel = document.createElement('span');
  modelLabel.className = 'truncate max-w-[155px] sm:max-w-[220px]';
  modelLabel.textContent = state.selectedModel;
  const modelChevron = createIcon('chevronDown', 15, 'text-[#9CA3AF] transition-transform duration-150');

  modelTrigger.append(modelDot, modelLabel, modelChevron);

  const modelMenu = document.createElement('div');
  modelMenu.className =
    'hidden absolute left-0 top-full mt-2 w-72 rounded-2xl border border-white/12 bg-[#1B1D24] shadow-[0_14px_36px_rgba(0,0,0,0.6)] p-1.5 z-30 flex-col gap-1';
  modelMenu.setAttribute('role', 'listbox');

  const syncModelMenu = () => {
    modelTrigger.setAttribute('aria-expanded', state.modelMenuOpen ? 'true' : 'false');
    modelMenu.classList.toggle('hidden', !state.modelMenuOpen);
    modelMenu.classList.toggle('flex', state.modelMenuOpen);
    modelChevron.style.transform = state.modelMenuOpen ? 'rotate(180deg)' : 'rotate(0deg)';

    Array.from(modelMenu.children).forEach((itemEl) => {
      const active = itemEl.dataset.model === state.selectedModel;
      itemEl.classList.toggle('bg-white/10', active);
      const checkSlot = itemEl.querySelector('[data-check]');
      if (checkSlot) checkSlot.classList.toggle('opacity-0', !active);
    });
  };

  AI_MODELS.forEach((m) => {
    const opt = document.createElement('button');
    opt.type = 'button';
    opt.role = 'option';
    opt.dataset.model = m.value;
    opt.className =
      'w-full text-left px-3 py-2.5 rounded-xl hover:bg-white/[0.07] transition-colors flex items-center justify-between gap-2 cursor-pointer';

    const left = document.createElement('div');
    left.className = 'min-w-0 flex-1';
    const topLine = document.createElement('div');
    topLine.className = 'flex items-center gap-2';
    const nameEl = document.createElement('span');
    nameEl.className = 'text-xs sm:text-sm font-bold text-white';
    nameEl.textContent = m.label;
    const provBadge = document.createElement('span');
    provBadge.className =
      'px-1.5 py-0.5 rounded bg-white/10 text-[10px] font-semibold text-[#D1D5DB]';
    provBadge.textContent = m.provider;
    topLine.append(nameEl, provBadge);

    const descEl = document.createElement('p');
    descEl.className = 'text-[11px] text-[#9CA3AF] truncate mt-0.5';
    descEl.textContent = m.description;
    left.append(topLine, descEl);

    const checkSlot = document.createElement('span');
    checkSlot.dataset.check = '1';
    checkSlot.className = 'text-[#3B82F6] shrink-0 transition-opacity';
    checkSlot.appendChild(createIcon('check', 16));

    opt.append(left, checkSlot);
    opt.addEventListener('click', () => {
      state.selectedModel = m.value;
      modelLabel.textContent = m.value;
      state.modelMenuOpen = false;
      syncModelMenu();
      showToast?.(`Model dipilih: ${m.value}`);
    });
    modelMenu.appendChild(opt);
  });

  modelTrigger.addEventListener('click', (e) => {
    e.stopPropagation();
    state.modelMenuOpen = !state.modelMenuOpen;
    syncModelMenu();
  });

  modelWrap.append(modelTrigger, modelMenu);
  syncModelMenu();

  // Right: Pill Action Cluster (Puter Sign-in + New Chat icon buttons like reference)
  const rightActions = document.createElement('div');
  rightActions.className =
    'inline-flex items-center gap-1 p-1 rounded-full border border-white/12 bg-[#1A1C22]';

  const authBtn = document.createElement('button');
  authBtn.type = 'button';
  authBtn.className =
    'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full hover:bg-white/10 text-xs font-semibold text-[#E5E7EB] transition-colors cursor-pointer';

  const syncAuthUi = async () => {
    try {
      const puter = await ensurePuterSdk();
      if (disposed) return;
      const isSignedIn = puter.auth?.isSignedIn ? Boolean(puter.auth.isSignedIn()) : false;
      if (isSignedIn && puter.auth?.getUser) {
        const user = await puter.auth.getUser().catch(() => null);
        state.signedInUser = user?.username || 'Puter';
      } else {
        state.signedInUser = isSignedIn ? 'Puter' : null;
      }
    } catch {
      state.signedInUser = null;
    }

    authBtn.innerHTML = '';
    if (state.signedInUser) {
      authBtn.appendChild(createIcon('userCheck', 14, 'text-[#10B981]'));
      const txt = document.createElement('span');
      txt.className = 'max-w-[90px] truncate';
      txt.textContent = state.signedInUser;
      authBtn.appendChild(txt);
      authBtn.title = 'Klik untuk keluar dari Puter';
    } else {
      authBtn.appendChild(createIcon('userPlus', 14, 'text-[#9CA3AF]'));
      const txt = document.createElement('span');
      txt.textContent = 'Masuk';
      authBtn.appendChild(txt);
      authBtn.title = 'Masuk dengan akun Puter gratis';
    }
  };

  const triggerPuterSignIn = async () => {
    try {
      const puter = await ensurePuterSdk();
      if (!puter.auth?.signIn) {
        showToast?.('Login Puter belum tersedia saat ini.', 'error');
        return false;
      }
      await puter.auth.signIn();
      await syncAuthUi();
      showToast?.('Berhasil masuk ke akun Puter!');
      return true;
    } catch {
      showToast?.('Login Puter dibatalkan atau gagal.', 'error');
      return false;
    }
  };

  authBtn.addEventListener('click', async () => {
    try {
      const puter = await ensurePuterSdk();
      if (state.signedInUser && puter.auth?.signOut) {
        await puter.auth.signOut();
        state.signedInUser = null;
        await syncAuthUi();
        showToast?.('Keluar dari akun Puter.');
      } else {
        await triggerPuterSignIn();
      }
    } catch (err) {
      showToast?.(err instanceof Error ? err.message : 'Puter.js belum siap.', 'error');
    }
  });

  const newChatBtn = document.createElement('button');
  newChatBtn.type = 'button';
  newChatBtn.className =
    'w-8 h-8 rounded-full inline-flex items-center justify-center hover:bg-white/10 text-[#E5E7EB] transition-colors cursor-pointer';
  newChatBtn.setAttribute('aria-label', 'Obrolan baru');
  newChatBtn.title = 'Obrolan baru';
  newChatBtn.appendChild(createIcon('edit', 15));
  newChatBtn.addEventListener('click', () => {
    reqSeq += 1;
    state.isSending = false;
    textarea.disabled = false;
    messages.length = 0;
    syncComposerState();
    renderMessages();
    textarea.focus();
    showToast?.('Obrolan baru dimulai');
  });

  rightActions.append(authBtn, newChatBtn);
  header.append(modelWrap, rightActions);

  // --------------------------------------------------------------------------
  // 2. Scrollable Chat Messages Area
  // --------------------------------------------------------------------------
  const scrollWrap = document.createElement('div');
  scrollWrap.className = 'relative flex-1 min-h-0 flex flex-col';

  const messageList = document.createElement('div');
  messageList.id = 'trove-ai-messages';
  messageList.className =
    'flex-1 overflow-y-auto px-3.5 sm:px-6 py-5 flex flex-col gap-6 scroll-smooth';
  messageList.setAttribute('aria-live', 'polite');

  // Floating Scroll-to-Bottom Pill Button (seperti tombol panah bawah di referensi)
  const scrollBottomBtn = document.createElement('button');
  scrollBottomBtn.type = 'button';
  scrollBottomBtn.className =
    'hidden absolute bottom-3 left-1/2 -translate-x-1/2 z-10 w-9 h-9 rounded-full border border-white/15 bg-[#1D1E24]/95 hover:bg-[#272932] text-white shadow-[0_6px_20px_rgba(0,0,0,0.5)] items-center justify-center cursor-pointer transition-all';
  scrollBottomBtn.setAttribute('aria-label', 'Gulir ke pesan terbaru');
  scrollBottomBtn.appendChild(createIcon('arrowDown', 16));
  scrollBottomBtn.addEventListener('click', () => {
    messageList.scrollTo({ top: messageList.scrollHeight, behavior: 'smooth' });
  });

  messageList.addEventListener('scroll', () => {
    const distanceFromBottom =
      messageList.scrollHeight - messageList.scrollTop - messageList.clientHeight;
    const shouldShow = distanceFromBottom > 120;
    scrollBottomBtn.classList.toggle('hidden', !shouldShow);
    scrollBottomBtn.classList.toggle('inline-flex', shouldShow);
  });

  scrollWrap.append(messageList, scrollBottomBtn);

  function renderMessages() {
    messageList.innerHTML = '';

    if (messages.length === 0 && !state.isSending) {
      const welcome = document.createElement('div');
      welcome.className =
        'my-auto mx-auto w-full max-w-2xl flex flex-col items-center text-center gap-5 py-6';

      const logoCircle = document.createElement('div');
      logoCircle.className =
        'w-14 h-14 rounded-2xl border border-white/15 bg-gradient-to-br from-[#1D4ED8] to-[#2563EB] flex items-center justify-center shadow-[0_10px_28px_rgba(37,99,235,0.35)] text-white';
      logoCircle.appendChild(createIcon('sparkles', 26));

      const titleBlock = document.createElement('div');
      titleBlock.className = 'flex flex-col gap-1.5';
      const h2 = document.createElement('h2');
      h2.className = 'text-xl sm:text-2xl font-bold text-white tracking-tight';
      h2.textContent = 'Ada yang bisa Trove AI bantu?';
      const sub = document.createElement('p');
      sub.className = 'text-[14px] text-[#9CA3AF] max-w-md mx-auto leading-relaxed';
      sub.textContent =
        'Didukung Puter.js tanpa API key. Pilih model di kiri atas dan mulai obrolan.';
      titleBlock.append(h2, sub);

      // Bento-style Suggestion Cards matching dark card style in reference
      const bento = document.createElement('div');
      bento.className = 'grid grid-cols-1 sm:grid-cols-2 gap-2.5 w-full text-left';
      QUICK_PROMPTS.forEach((item) => {
        const card = document.createElement('button');
        card.type = 'button';
        card.className =
          'p-3.5 rounded-2xl border border-white/10 bg-[#17181E] hover:bg-[#1F2129] hover:border-white/20 transition-all flex flex-col gap-1 cursor-pointer';
        const t = document.createElement('span');
        t.className = 'text-[14px] font-bold text-white';
        t.textContent = item.title;
        const s = document.createElement('span');
        s.className = 'text-[12.5px] text-[#9CA3AF] line-clamp-2 leading-snug';
        s.textContent = item.subtitle;
        card.append(t, s);
        card.addEventListener('click', () => sendMessage(item.prompt));
        bento.appendChild(card);
      });

      welcome.append(logoCircle, titleBlock, bento);
      messageList.appendChild(welcome);
      return;
    }

    const threadCol = document.createElement('div');
    threadCol.className = 'w-full max-w-3xl mx-auto flex flex-col gap-6';

    messages.forEach((msg) => {
      if (msg.role === 'user') {
        // Bubble kanan biru kobalt persis seperti referensi 01:02
        const row = document.createElement('div');
        row.className = 'flex justify-end items-end gap-2.5';

        const bubble = document.createElement('div');
        bubble.className =
          'max-w-[85%] sm:max-w-[74%] rounded-[22px] rounded-br-md bg-[#1D4ED8] text-white border border-white/10 shadow-[0_6px_20px_rgba(29,78,216,0.28)] px-4 py-3 text-[15px] leading-[1.6] whitespace-pre-wrap break-words';
        bubble.textContent = msg.text;

        row.appendChild(bubble);
        threadCol.appendChild(row);
      } else if (msg.role === 'assistant') {
        // Balasan AI kiri dengan avatar + bubble/card rapi + action bar di bawah (seperti screenshot 21:32)
        const row = document.createElement('div');
        row.className = 'flex items-start gap-3 sm:gap-3.5';

        const avatar = document.createElement('div');
        avatar.className =
          'w-8 h-8 rounded-full border border-white/15 bg-[#1B1D24] flex items-center justify-center shrink-0 mt-0.5 text-[#60A5FA] shadow-sm';
        avatar.appendChild(createIcon('sparkles', 15));

        const bodyCol = document.createElement('div');
        bodyCol.className = 'flex-1 min-w-0 flex flex-col gap-2.5';

        const bubbleCard = document.createElement('div');
        bubbleCard.className =
          'rounded-2xl border border-white/[0.08] bg-[#14151A] px-4 py-3.5 shadow-[0_4px_18px_rgba(0,0,0,0.25)]';
        bubbleCard.appendChild(renderRichMarkdown(msg.text, showToast));

        // Action row di bawah balasan AI (model tag + Salin + Ulangi)
        const actionBar = document.createElement('div');
        actionBar.className = 'flex items-center gap-2 px-1 text-[#9CA3AF]';

        const copyBtn = document.createElement('button');
        copyBtn.type = 'button';
        copyBtn.className =
          'inline-flex items-center gap-1.5 px-2 py-1 rounded-lg hover:bg-white/10 hover:text-white text-xs font-medium transition-colors cursor-pointer';
        copyBtn.appendChild(createIcon('copy', 14));
        const copyLbl = document.createElement('span');
        copyLbl.textContent = 'Salin';
        copyBtn.appendChild(copyLbl);
        copyBtn.addEventListener('click', async () => {
          try {
            await navigator.clipboard.writeText(msg.text);
            showToast?.('Jawaban AI disalin');
          } catch {
            showToast?.('Gagal menyalin teks', 'error');
          }
        });

        actionBar.appendChild(copyBtn);

        if (msg.promptRef) {
          const regenBtn = document.createElement('button');
          regenBtn.type = 'button';
          regenBtn.className =
            'inline-flex items-center gap-1.5 px-2 py-1 rounded-lg hover:bg-white/10 hover:text-white text-xs font-medium transition-colors cursor-pointer';
          regenBtn.appendChild(createIcon('refresh', 13));
          const regLbl = document.createElement('span');
          regLbl.textContent = 'Jawab Ulang';
          regenBtn.appendChild(regLbl);
          regenBtn.addEventListener('click', () => {
            if (state.isSending) {
              showToast?.('Tunggu balasan selesai atau klik obrolan baru');
              return;
            }
            sendMessage(msg.promptRef);
          });
          actionBar.appendChild(regenBtn);
        }

        const modelTag = document.createElement('span');
        modelTag.className =
          'ml-auto text-[11px] font-medium text-[#6B7280]';
        modelTag.textContent = msg.model || state.selectedModel;
        actionBar.appendChild(modelTag);

        bodyCol.append(bubbleCard, actionBar);
        row.append(avatar, bodyCol);
        threadCol.appendChild(row);
      } else {
        // Error Bubble di dalam area chat (tidak memakai alert browser)
        const row = document.createElement('div');
        row.className = 'flex items-start gap-3';

        const avatar = document.createElement('div');
        avatar.className =
          'w-8 h-8 rounded-full border border-rose-500/40 bg-rose-500/15 flex items-center justify-center shrink-0 mt-0.5 text-rose-400';
        avatar.appendChild(createIcon('alert', 16));

        const errCard = document.createElement('div');
        errCard.className =
          'flex-1 min-w-0 rounded-2xl border border-rose-500/35 bg-[#221318] px-4 py-3.5 text-[14.5px] leading-relaxed text-rose-100 flex flex-col gap-3';
        errCard.setAttribute('role', 'alert');

        const errTxt = document.createElement('p');
        errTxt.textContent = msg.text;
        errCard.appendChild(errTxt);

        const btnRow = document.createElement('div');
        btnRow.className = 'flex flex-wrap items-center gap-2';

        if (msg.isAuth) {
          const loginBtn = document.createElement('button');
          loginBtn.type = 'button';
          loginBtn.className =
            'inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white text-[#111111] hover:bg-white/90 text-xs font-bold transition-colors cursor-pointer';
          loginBtn.appendChild(createIcon('userPlus', 14));
          const lTxt = document.createElement('span');
          lTxt.textContent = 'Masuk Puter';
          loginBtn.appendChild(lTxt);
          loginBtn.addEventListener('click', triggerPuterSignIn);
          btnRow.appendChild(loginBtn);
        }

        if (msg.promptRef) {
          const retryBtn = document.createElement('button');
          retryBtn.type = 'button';
          retryBtn.className =
            'inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-white/15 bg-white/10 hover:bg-white/15 text-xs font-bold text-white transition-colors cursor-pointer';
          retryBtn.appendChild(createIcon('refresh', 13));
          const rTxt = document.createElement('span');
          rTxt.textContent = 'Coba Kirim Ulang';
          retryBtn.appendChild(rTxt);
          retryBtn.addEventListener('click', () => {
            if (state.isSending) {
              showToast?.('Tunggu balasan selesai atau klik obrolan baru');
              return;
            }
            sendMessage(msg.promptRef);
          });
          btnRow.appendChild(retryBtn);
        }

        if (btnRow.childNodes.length > 0) errCard.appendChild(btnRow);
        row.append(avatar, errCard);
        threadCol.appendChild(row);
      }
    });

    if (state.isSending) {
      const row = document.createElement('div');
      row.className = 'flex items-start gap-3';

      const avatar = document.createElement('div');
      avatar.className =
        'w-8 h-8 rounded-full border border-white/15 bg-[#1B1D24] flex items-center justify-center shrink-0 text-[#60A5FA]';
      avatar.appendChild(createIcon('sparkles', 15));

      const typingBubble = document.createElement('div');
      typingBubble.className =
        'rounded-2xl border border-white/[0.08] bg-[#14151A] px-4 py-3 inline-flex items-center gap-3 text-[14px] font-medium text-[#D1D5DB]';
      typingBubble.setAttribute('role', 'status');

      const dotsWrap = document.createElement('span');
      dotsWrap.className = 'inline-flex items-center gap-1';
      [0, 150, 300].forEach((delay) => {
        const dot = document.createElement('span');
        dot.className = 'w-1.5 h-1.5 rounded-full bg-[#60A5FA] animate-bounce';
        dot.style.animationDelay = `${delay}ms`;
        dotsWrap.appendChild(dot);
      });

      const txt = document.createElement('span');
      txt.textContent = 'Trove AI sedang mengetik...';

      typingBubble.append(dotsWrap, txt);
      row.append(avatar, typingBubble);
      threadCol.appendChild(row);
    }

    messageList.appendChild(threadCol);

    requestAnimationFrame(() => {
      messageList.scrollTop = messageList.scrollHeight;
    });
  }

  // --------------------------------------------------------------------------
  // 3. Floating Pill Composer Input Area (Bottom)
  // --------------------------------------------------------------------------
  const composerDock = document.createElement('div');
  composerDock.className =
    'shrink-0 px-3 sm:px-5 pb-3.5 pt-2 bg-gradient-to-t from-[#0D0E11] via-[#0D0E11] to-transparent';

  const composerForm = document.createElement('form');
  composerForm.className =
    'max-w-3xl mx-auto rounded-[28px] border border-white/12 bg-[#1D1F25] shadow-[0_8px_28px_rgba(0,0,0,0.5)] px-2.5 py-2 flex items-end gap-2 focus-within:border-white/25 transition-colors';
  composerForm.noValidate = true;

  const plusBtn = document.createElement('button');
  plusBtn.type = 'button';
  plusBtn.className =
    'w-9 h-9 rounded-full bg-white/[0.06] hover:bg-white/[0.12] text-[#E5E7EB] inline-flex items-center justify-center shrink-0 transition-colors cursor-pointer';
  plusBtn.setAttribute('aria-label', 'Reset obrolan');
  plusBtn.title = 'Bersihkan obrolan';
  plusBtn.appendChild(createIcon('plus', 18));
  plusBtn.addEventListener('click', () => {
    reqSeq += 1;
    state.isSending = false;
    textarea.disabled = false;
    messages.length = 0;
    syncComposerState();
    renderMessages();
    textarea.focus();
    showToast?.('Obrolan dibersihkan');
  });

  const textarea = document.createElement('textarea');
  textarea.id = 'trove-ai-prompt-input';
  textarea.rows = 1;
  textarea.placeholder = 'Balas ke Trove AI';
  textarea.setAttribute('aria-label', 'Balas ke Trove AI');
  textarea.className =
    'flex-1 min-w-0 bg-transparent text-[15px] leading-[1.5] text-white placeholder:text-[#8E929B] resize-none py-1.5 px-1 max-h-[140px] focus:outline-none';

  const sendBtn = document.createElement('button');
  sendBtn.type = 'submit';
  sendBtn.setAttribute('aria-label', 'Kirim pesan');
  sendBtn.className =
    'w-9 h-9 rounded-full bg-white text-[#111111] hover:bg-[#E5E7EB] disabled:bg-white/20 disabled:text-white/40 inline-flex items-center justify-center shrink-0 transition-colors cursor-pointer';
  sendBtn.appendChild(createIcon('arrowUp', 17));

  const syncComposerState = () => {
    textarea.style.height = 'auto';
    textarea.style.height = `${Math.min(textarea.scrollHeight, 140)}px`;
    const hasText = textarea.value.trim().length > 0;
    sendBtn.disabled = state.isSending || !hasText;
  };
  textarea.addEventListener('input', syncComposerState);

  composerForm.append(plusBtn, textarea, sendBtn);
  composerDock.appendChild(composerForm);

  // --------------------------------------------------------------------------
  // 4. Send Message Flow via puter.ai.chat()
  // --------------------------------------------------------------------------
  async function sendMessage(overrideText = null) {
    if (state.isSending) return;
    const text = (overrideText !== null ? overrideText : textarea.value).trim();
    if (!text) {
      textarea.focus();
      return;
    }

    const activeModel = state.selectedModel;
    const seq = ++reqSeq;

    if (overrideText === null) {
      textarea.value = '';
    }
    state.isSending = true;
    textarea.disabled = true;
    syncComposerState();

    messages.push({ role: 'user', text });
    renderMessages();

    try {
      const puter = await ensurePuterSdk();
      if (disposed || seq !== reqSeq) return;

      const reply = await puter.ai.chat(text, { model: activeModel });
      if (disposed || seq !== reqSeq) return;

      const replyText = extractPuterReplyText(reply);
      if (!replyText) {
        throw new Error('Model AI tidak mengembalikan teks balasan.');
      }

      messages.push({
        role: 'assistant',
        text: replyText,
        model: activeModel,
        promptRef: text,
      });
      syncAuthUi();
    } catch (err) {
      if (disposed || seq !== reqSeq) return;
      const classified = classifyPuterError(err);
      messages.push({
        role: 'error',
        text: classified.message,
        isAuth: classified.isAuth,
        promptRef: text,
      });
    } finally {
      if (!disposed && seq === reqSeq) {
        state.isSending = false;
        textarea.disabled = false;
        syncComposerState();
        renderMessages();
        textarea.focus();
      }
    }
  }

  composerForm.addEventListener('submit', (e) => {
    e.preventDefault();
    sendMessage();
  });

  textarea.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  });

  root.append(header, scrollWrap, composerDock);

  syncComposerState();
  renderMessages();
  syncAuthUi();

  return root;
}
