import { createIcon } from '../icons.js';
import { fetchJson, sanitizeHttpUrl } from '../api.js';

const PINTEREST_SEARCH_API = 'https://pinterest-search-api-tau.vercel.app/api/pinterest/search';

const STORAGE_KEYS = {
  saved: 'trove_pin_saved_v1',
  collage: 'trove_pin_collage_v1',
  likes: 'trove_pin_likes_v1',
  comments: 'trove_pin_comments_v1',
  following: 'trove_pin_following_v1',
  hidden: 'trove_pin_hidden_v1',
  aiFlags: 'trove_pin_ai_flags_v1',
  reports: 'trove_pin_reports_v1',
};

function readStorage(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}

function writeStorage(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    window.dispatchEvent(new CustomEvent('trove-pin-store-updated', { detail: { key } }));
  } catch {
    // abaikan quota/storage errors
  }
}

/**
 * Normalisasi objek gambar/pin dari sumber mana pun di Trove.
 * @param {any} raw
 * @param {number} idx
 */
export function normalizePinItem(raw, idx = 0) {
  if (!raw || typeof raw !== 'object') {
    return {
      id: `pin-${idx}`,
      title: 'Gambar Trove',
      image_url: '',
      original_url: '',
      author: 'Trove',
      width: 0,
      height: 0,
      source: 'Trove',
    };
  }
  const imageUrl = String(raw.image_url || raw.url || raw.src || '').trim();
  const originalUrl = String(raw.original_url || raw.link || imageUrl).trim();
  const title =
    typeof raw.title === 'string' && raw.title.trim()
      ? raw.title.trim()
      : 'Inspirasi Visual';
  const author =
    typeof raw.author === 'string' && raw.author.trim()
      ? raw.author.trim()
      : typeof raw.source === 'string' && raw.source.trim()
        ? raw.source.trim()
        : 'Trove';
  const id = String(raw.id || imageUrl || `pin-${idx}`);
  return {
    id,
    title,
    image_url: imageUrl,
    original_url: originalUrl,
    author,
    width: Number(raw.width) || 0,
    height: Number(raw.height) || 0,
    source: typeof raw.source === 'string' ? raw.source.trim() : '',
  };
}

// ---------------------------------------------------------------------------
// Persistent Store Actions
// ---------------------------------------------------------------------------

export function getSavedPins() {
  const arr = readStorage(STORAGE_KEYS.saved, []);
  return Array.isArray(arr) ? arr : [];
}

export function isPinSaved(id) {
  return getSavedPins().some((p) => p.id === id);
}

export function togglePinSaved(item) {
  const norm = normalizePinItem(item);
  const list = getSavedPins();
  const exists = list.some((p) => p.id === norm.id);
  const next = exists
    ? list.filter((p) => p.id !== norm.id)
    : [{ ...norm, savedAt: Date.now() }, ...list];
  writeStorage(STORAGE_KEYS.saved, next);
  return !exists;
}

export function getCollagePins() {
  const arr = readStorage(STORAGE_KEYS.collage, []);
  return Array.isArray(arr) ? arr : [];
}

export function isPinInCollage(id) {
  return getCollagePins().some((p) => p.id === id);
}

export function togglePinCollage(item) {
  const norm = normalizePinItem(item);
  const list = getCollagePins();
  const exists = list.some((p) => p.id === norm.id);
  const next = exists
    ? list.filter((p) => p.id !== norm.id)
    : [{ ...norm, addedAt: Date.now() }, ...list];
  writeStorage(STORAGE_KEYS.collage, next);
  return !exists;
}

export function getHiddenPinIds() {
  const arr = readStorage(STORAGE_KEYS.hidden, []);
  return Array.isArray(arr) ? arr : [];
}

export function hidePinId(id) {
  const list = getHiddenPinIds();
  if (!list.includes(id)) {
    writeStorage(STORAGE_KEYS.hidden, [...list, id]);
  }
}

export function isAuthorFollowed(author) {
  const key = (author || '').trim().toLowerCase();
  if (!key) return false;
  const list = readStorage(STORAGE_KEYS.following, []);
  return Array.isArray(list) && list.includes(key);
}

export function toggleFollowAuthor(author) {
  const key = (author || '').trim().toLowerCase();
  if (!key) return false;
  const list = readStorage(STORAGE_KEYS.following, []);
  const arr = Array.isArray(list) ? list : [];
  const exists = arr.includes(key);
  const next = exists ? arr.filter((a) => a !== key) : [...arr, key];
  writeStorage(STORAGE_KEYS.following, next);
  return !exists;
}

export function getPinLikeState(id) {
  const map = readStorage(STORAGE_KEYS.likes, {});
  const entry = map && typeof map === 'object' ? map[id] : null;
  return {
    liked: Boolean(entry?.liked),
    count: Number(entry?.count) || 0,
  };
}

export function togglePinLike(id, forceLiked = null) {
  const map = readStorage(STORAGE_KEYS.likes, {});
  const safeMap = map && typeof map === 'object' ? { ...map } : {};
  const curr = safeMap[id] || { liked: false, count: 0 };
  const nextLiked = forceLiked !== null ? forceLiked : !curr.liked;
  if (nextLiked === Boolean(curr.liked)) {
    return { liked: nextLiked, count: Number(curr.count) || 0 };
  }
  const nextCount = Math.max(0, (Number(curr.count) || 0) + (nextLiked ? 1 : -1));
  safeMap[id] = { liked: nextLiked, count: nextCount };
  writeStorage(STORAGE_KEYS.likes, safeMap);
  return safeMap[id];
}

export function getPinComments(id) {
  const map = readStorage(STORAGE_KEYS.comments, {});
  const list = map && typeof map === 'object' ? map[id] : [];
  return Array.isArray(list) ? list : [];
}

export function addPinComment(id, text) {
  const clean = (text || '').trim();
  if (!clean) return getPinComments(id);
  const map = readStorage(STORAGE_KEYS.comments, {});
  const safeMap = map && typeof map === 'object' ? { ...map } : {};
  const curr = Array.isArray(safeMap[id]) ? safeMap[id] : [];
  const next = [
    ...curr,
    {
      id: `c-${Date.now()}`,
      author: 'Anda',
      text: clean,
      createdAt: Date.now(),
    },
  ];
  safeMap[id] = next;
  writeStorage(STORAGE_KEYS.comments, safeMap);
  return next;
}

export function isPinFlaggedAi(id) {
  const list = readStorage(STORAGE_KEYS.aiFlags, []);
  return Array.isArray(list) && list.includes(id);
}

export function togglePinFlaggedAi(id) {
  const list = readStorage(STORAGE_KEYS.aiFlags, []);
  const arr = Array.isArray(list) ? list : [];
  const exists = arr.includes(id);
  const next = exists ? arr.filter((x) => x !== id) : [...arr, id];
  writeStorage(STORAGE_KEYS.aiFlags, next);
  return !exists;
}

export function reportPin(id, reason) {
  const map = readStorage(STORAGE_KEYS.reports, {});
  const safeMap = map && typeof map === 'object' ? { ...map } : {};
  safeMap[id] = { reason, reportedAt: Date.now() };
  writeStorage(STORAGE_KEYS.reports, safeMap);
}

// ---------------------------------------------------------------------------
// Network & File Utilities
// ---------------------------------------------------------------------------

export async function downloadPinImage(item, showToast) {
  const url = item?.image_url;
  if (!url) {
    showToast?.('Tautan gambar tidak tersedia', 'error');
    return false;
  }

  const slug =
    (item.title || 'pin')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 32) || 'pin';
  const filename = `trove-${slug}.jpg`;

  if (url.startsWith('blob:') || url.startsWith('data:')) {
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    showToast?.('Gambar berhasil diunduh');
    return true;
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 14000);
    const res = await fetch(url, { mode: 'cors', signal: controller.signal });
    clearTimeout(timer);
    if (res.ok) {
      const blob = await res.blob();
      if (blob && blob.size > 0 && !blob.type.includes('html')) {
        const objUrl = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = objUrl;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(objUrl), 5000);
        showToast?.('Gambar berhasil diunduh');
        return true;
      }
    }
  } catch {
    // Fallback ke unduhan langsung jika CORS diblokir
  }

  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.target = '_blank';
  a.rel = 'noopener noreferrer';
  document.body.appendChild(a);
  a.click();
  a.remove();
  showToast?.('Membuka gambar untuk diunduh');
  return true;
}

async function sharePinItem(item, showToast) {
  const targetUrl = item.original_url || item.image_url;
  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      await navigator.share({
        title: item.title || 'Pin Trove',
        text: item.title || 'Lihat gambar ini di Trove',
        url: targetUrl,
      });
      return;
    } catch (err) {
      if (err && err.name === 'AbortError') return;
    }
  }

  try {
    await navigator.clipboard.writeText(targetUrl);
    showToast?.('Tautan dibagikan (disalin ke clipboard)');
  } catch {
    showToast?.('Gagal menyalin tautan', 'error');
  }
}

async function fetchRelatedPins(keyword, excludeId = '') {
  const cleanKw = (keyword || '').trim() || 'aesthetic art';
  const url = `${PINTEREST_SEARCH_API}?query=${encodeURIComponent(cleanKw)}&limit=12`;
  const raw = await fetchJson(url);
  const root = raw && typeof raw === 'object' ? raw : {};
  const data = root.data && typeof root.data === 'object' ? root.data : root;
  const list = Array.isArray(data.images)
    ? data.images
    : Array.isArray(data.results)
      ? data.results
      : [];

  const hidden = new Set(getHiddenPinIds());
  const out = [];
  for (let i = 0; i < list.length; i++) {
    const entry = list[i];
    if (!entry || typeof entry !== 'object') continue;
    const imgUrl = sanitizeHttpUrl(entry.image_url || entry.url || entry.src);
    if (!imgUrl) continue;
    const norm = normalizePinItem({ ...entry, image_url: imgUrl }, i);
    if (norm.id === excludeId || hidden.has(norm.id)) continue;
    out.push(norm);
  }
  return out;
}

function deriveSearchKeyword(item, fallbackQuery = '') {
  if (fallbackQuery && fallbackQuery.trim()) return fallbackQuery.trim();
  const title = (item?.title || '').trim();
  const genericTitles = [
    'gambar pinterest',
    'inspirasi visual',
    'gambar trove',
    'pratinjau instagram',
    'hasil brat sticker',
    'hasil brat sticker v2',
  ];
  const lower = title.toLowerCase();
  if (!title || genericTitles.some((g) => lower.startsWith(g))) {
    return item?.author && item.author !== 'Trove' ? item.author : 'aesthetic wallpaper';
  }
  const words = title
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 2)
    .slice(0, 4);
  return words.join(' ') || 'aesthetic art';
}

// ---------------------------------------------------------------------------
// Bottom Sheet Menu ("···" sesuai Screenshot 2)
// ---------------------------------------------------------------------------

/**
 * Membuka Bottom Sheet menu aksi Pin (ikon titik tiga).
 */
export function openPinActionSheet({
  item: rawItem,
  searchQuery = '',
  showToast,
  onSeeMore,
  onHideItem,
  onStateSync,
  onSelectForZip,
  isZipSelected,
  onOpenCollage,
}) {
  const existing = document.getElementById('trove-pin-sheet-overlay');
  if (existing) existing.remove();

  const item = normalizePinItem(rawItem);

  const overlay = document.createElement('div');
  overlay.id = 'trove-pin-sheet-overlay';
  overlay.className =
    'trove-pin-backdrop fixed inset-0 z-[90] bg-black/60 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4';
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute('aria-label', `Opsi untuk ${item.title}`);

  const sheet = document.createElement('div');
  sheet.className =
    'trove-pin-sheet relative w-full max-w-lg rounded-t-[28px] sm:rounded-[28px] bg-[#ffffff] dark:bg-[#232328] text-[#111111] dark:text-[#f5f5f7] border-t border-black/10 dark:border-white/10 sm:border shadow-2xl px-4 sm:px-5 pb-6 pt-3';

  const closeSheet = () => {
    document.removeEventListener('keydown', onKeyDown);
    overlay.remove();
  };

  const onKeyDown = (e) => {
    if (e.key === 'Escape') {
      e.stopPropagation();
      closeSheet();
    }
  };
  document.addEventListener('keydown', onKeyDown);

  overlay.addEventListener('pointerdown', (e) => {
    if (e.target === overlay) closeSheet();
  });

  // Floating overlapping thumbnail at top center (matching Screenshot 2)
  const thumbFloat = document.createElement('div');
  thumbFloat.className =
    'pointer-events-none mx-auto -mt-14 mb-2 w-24 h-28 sm:w-28 sm:h-32 rounded-2xl overflow-hidden bg-zinc-200 dark:bg-zinc-900 border-2 border-white/80 dark:border-white/20 shadow-[0_14px_30px_rgba(0,0,0,0.45)] flex items-center justify-center';
  const thumbImg = document.createElement('img');
  thumbImg.src = item.image_url;
  thumbImg.alt = item.title;
  thumbImg.referrerPolicy = 'no-referrer';
  thumbImg.className = 'w-full h-full object-cover block';
  thumbImg.addEventListener('error', () => {
    thumbImg.remove();
    thumbFloat.appendChild(createIcon('image', 24, 'text-zinc-400'));
  });
  thumbFloat.appendChild(thumbImg);

  // Top header row inside sheet (left X close button)
  const topHeader = document.createElement('div');
  topHeader.className = 'flex items-center justify-between -mt-12 mb-5';

  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className =
    'w-11 h-11 rounded-full inline-flex items-center justify-center text-[#111111] dark:text-white hover:bg-black/8 dark:hover:bg-white/10 active:scale-95 transition cursor-pointer';
  closeBtn.setAttribute('aria-label', 'Tutup menu');
  closeBtn.appendChild(createIcon('x', 22));
  closeBtn.addEventListener('click', closeSheet);
  topHeader.appendChild(closeBtn);

  const bodySlot = document.createElement('div');
  bodySlot.className = 'flex flex-col gap-3';

  const renderMainActions = () => {
    bodySlot.innerHTML = '';

    // Two side-by-side quick cards: "Lihat lainnya" & "Lihat lebih sedikit"
    const quickGrid = document.createElement('div');
    quickGrid.className = 'grid grid-cols-2 gap-2.5';

    const seeMoreBtn = document.createElement('button');
    seeMoreBtn.type = 'button';
    seeMoreBtn.className =
      'min-h-[68px] px-3 py-3 rounded-2xl bg-[#f1f1f4] dark:bg-[#323239] hover:bg-[#e5e5ea] dark:hover:bg-[#3e3e47] flex flex-col items-center justify-center gap-1.5 text-xs sm:text-sm font-bold transition active:scale-[0.98] cursor-pointer';
    seeMoreBtn.appendChild(createIcon('heart', 19));
    const smTxt = document.createElement('span');
    smTxt.textContent = 'Lihat lainnya';
    seeMoreBtn.appendChild(smTxt);
    seeMoreBtn.addEventListener('click', () => {
      closeSheet();
      if (typeof onSeeMore === 'function') {
        onSeeMore(item, deriveSearchKeyword(item, searchQuery));
      } else {
        openPinDetailModal({
          item,
          searchQuery: deriveSearchKeyword(item, searchQuery),
          showToast,
          autoFetchRelated: true,
        });
      }
    });

    const seeLessBtn = document.createElement('button');
    seeLessBtn.type = 'button';
    seeLessBtn.className =
      'min-h-[68px] px-3 py-3 rounded-2xl bg-[#f1f1f4] dark:bg-[#323239] hover:bg-[#e5e5ea] dark:hover:bg-[#3e3e47] flex flex-col items-center justify-center gap-1.5 text-xs sm:text-sm font-bold transition active:scale-[0.98] cursor-pointer';
    seeLessBtn.appendChild(createIcon('eyeOff', 19));
    const slTxt = document.createElement('span');
    slTxt.textContent = 'Lihat lebih sedikit';
    seeLessBtn.appendChild(slTxt);
    seeLessBtn.addEventListener('click', () => {
      hidePinId(item.id);
      closeSheet();
      onHideItem?.(item);
      onStateSync?.();
      showToast?.('Pin disembunyikan dari tampilan');
    });

    quickGrid.append(seeMoreBtn, seeLessBtn);
    bodySlot.appendChild(quickGrid);

    // List of action rows (matching Screenshot 2)
    const listWrap = document.createElement('div');
    listWrap.className = 'flex flex-col divide-y divide-black/5 dark:divide-white/5 mt-1';

    const createSheetRow = (iconName, labelText, onClick, extraRight = '') => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className =
        'w-full min-h-[48px] px-2.5 py-2.5 rounded-xl flex items-center justify-between gap-3 text-left text-sm sm:text-[15px] font-semibold hover:bg-black/5 dark:hover:bg-white/8 active:scale-[0.99] transition cursor-pointer';

      const left = document.createElement('span');
      left.className = 'flex items-center gap-3.5 min-w-0';
      const ic = createIcon(iconName, 20, 'shrink-0 opacity-90');
      const lbl = document.createElement('span');
      lbl.className = 'truncate';
      lbl.textContent = labelText;
      left.append(ic, lbl);

      btn.appendChild(left);
      if (extraRight) {
        const badge = document.createElement('span');
        badge.className = 'text-xs font-bold text-[#E60023] dark:text-[#ff6b81] shrink-0';
        badge.textContent = extraRight;
        btn.appendChild(badge);
      }

      btn.addEventListener('click', () => onClick(btn, lbl));
      return btn;
    };

    const authorLabel = item.author || 'kreator ini';
    const followed = isAuthorFollowed(authorLabel);

    // 1. Ikuti Author
    listWrap.appendChild(
      createSheetRow(
        followed ? 'userCheck' : 'userPlus',
        followed ? `Mengikuti ${authorLabel}` : `Ikuti ${authorLabel}`,
        () => {
          const nowFollowing = toggleFollowAuthor(authorLabel);
          onStateSync?.();
          showToast?.(
            nowFollowing ? `Mulai mengikuti ${authorLabel}` : `Berhenti mengikuti ${authorLabel}`
          );
          renderMainActions();
        },
        followed ? 'Aktif' : ''
      )
    );

    // 2. Bagikan
    listWrap.appendChild(
      createSheetRow('share', 'Bagikan', () => {
        sharePinItem(item, showToast);
      })
    );

    // 3. Salin tautan
    listWrap.appendChild(
      createSheetRow('link', 'Salin tautan', async () => {
        const target = item.original_url || item.image_url;
        try {
          await navigator.clipboard.writeText(target);
          showToast?.('Tautan berhasil disalin');
          closeSheet();
        } catch {
          showToast?.('Gagal menyalin tautan', 'error');
        }
      })
    );

    // 4. Unduh gambar
    listWrap.appendChild(
      createSheetRow('download', 'Unduh gambar', async (_btn, lbl) => {
        const prev = lbl.textContent;
        lbl.textContent = 'Mengunduh gambar...';
        await downloadPinImage(item, showToast);
        lbl.textContent = prev;
      })
    );

    // 5. Tambahkan ke kolase
    const inCollage = isPinInCollage(item.id);
    listWrap.appendChild(
      createSheetRow(
        'layers',
        inCollage ? 'Hapus dari kolase' : 'Tambahkan ke kolase',
        () => {
          const added = togglePinCollage(item);
          onStateSync?.();
          showToast?.(
            added ? 'Ditambahkan ke kolase Anda' : 'Dihapus dari kolase'
          );
          renderMainActions();
        },
        inCollage ? 'Di kolase' : ''
      )
    );

    // Quick row: Lihat Kolase jika ada isi atau callback tersedia
    if (getCollagePins().length > 0 || getSavedPins().length > 0) {
      listWrap.appendChild(
        createSheetRow(
          'bookmark',
          `Buka Koleksi & Kolase (${getSavedPins().length + getCollagePins().length})`,
          () => {
            closeSheet();
            if (typeof onOpenCollage === 'function') {
              onOpenCollage();
            } else {
              openSavedCollectionModal({ showToast });
            }
          }
        )
      );
    }

    // Optional ZIP selection row jika berada di Pinterest Downloader
    if (typeof onSelectForZip === 'function') {
      const picked = typeof isZipSelected === 'function' ? isZipSelected(item.id) : false;
      listWrap.appendChild(
        createSheetRow(
          'checkSquare',
          picked ? 'Hapus dari pilihan ZIP' : 'Pilih untuk unduh ZIP',
          () => {
            onSelectForZip(item);
            renderMainActions();
          },
          picked ? 'Terpilih' : ''
        )
      );
    }

    // 6. Tandai sebagai konten AI
    const aiMarked = isPinFlaggedAi(item.id);
    listWrap.appendChild(
      createSheetRow(
        'alert',
        aiMarked ? 'Batalkan tanda konten AI' : 'Tandai sebagai konten AI',
        () => {
          const nowMarked = togglePinFlaggedAi(item.id);
          onStateSync?.();
          showToast?.(
            nowMarked
              ? 'Ditandai sebagai konten buatan AI'
              : 'Tanda konten AI dihapus'
          );
          renderMainActions();
        },
        aiMarked ? 'AI' : ''
      )
    );

    // 7. Laporkan
    listWrap.appendChild(
      createSheetRow('flag', 'Laporkan', () => {
        renderReportMenu();
      })
    );

    bodySlot.appendChild(listWrap);
  };

  const renderReportMenu = () => {
    bodySlot.innerHTML = '';

    const head = document.createElement('div');
    head.className = 'flex items-center justify-between gap-2 pb-2 border-b border-black/10 dark:border-white/10';
    const title = document.createElement('h3');
    title.className = 'text-base font-extrabold';
    title.textContent = 'Laporkan Pin ini';
    const backBtn = document.createElement('button');
    backBtn.type = 'button';
    backBtn.className =
      'text-xs font-bold px-3 py-1.5 rounded-full bg-black/8 dark:bg-white/10 hover:bg-black/15 dark:hover:bg-white/20 cursor-pointer';
    backBtn.textContent = 'Kembali';
    backBtn.addEventListener('click', renderMainActions);
    head.append(title, backBtn);

    const reasons = [
      'Spam atau tautan berbahaya',
      'Pelanggaran hak cipta atau kepemilikan',
      'Konten tidak pantas atau sensitif',
      'Informasi salah atau menyesatkan',
    ];

    const list = document.createElement('div');
    list.className = 'flex flex-col gap-1.5 pt-1';

    reasons.forEach((reason) => {
      const rBtn = document.createElement('button');
      rBtn.type = 'button';
      rBtn.className =
        'w-full min-h-[46px] px-3.5 py-2.5 rounded-xl bg-[#f4f4f6] dark:bg-[#2d2d34] hover:bg-[#eaeaf0] dark:hover:bg-[#383842] text-left text-sm font-semibold flex items-center justify-between gap-2 cursor-pointer transition';
      const txt = document.createElement('span');
      txt.textContent = reason;
      rBtn.append(txt, createIcon('chevronRight', 16, 'opacity-60'));
      rBtn.addEventListener('click', () => {
        reportPin(item.id, reason);
        hidePinId(item.id);
        closeSheet();
        onHideItem?.(item);
        onStateSync?.();
        showToast?.('Laporan diterima. Pin disembunyikan.');
      });
      list.appendChild(rBtn);
    });

    bodySlot.append(head, list);
  };

  renderMainActions();
  sheet.append(thumbFloat, topHeader, bodySlot);
  overlay.appendChild(sheet);
  document.body.appendChild(overlay);
}

// ---------------------------------------------------------------------------
// Pin Detail Modal (sesuai Screenshot 1)
// ---------------------------------------------------------------------------

/**
 * Membuka tampilan Detail Pin bergaya Pinterest saat gambar mana pun diklik.
 */
export function openPinDetailModal({
  item: initialItem,
  relatedItems = [],
  searchQuery = '',
  showToast,
  onHideItem,
  onSelectForZip,
  isZipSelected,
  autoFetchRelated = false,
}) {
  const existing = document.getElementById('trove-pin-detail-overlay');
  if (existing) existing.remove();

  const historyStack = [];
  let currentItem = normalizePinItem(initialItem);
  let poolRelated = Array.isArray(relatedItems)
    ? relatedItems.map((r, i) => normalizePinItem(r, i))
    : [];
  let isFetchingRelated = false;
  let commentsOpen = false;

  const overlay = document.createElement('div');
  overlay.id = 'trove-pin-detail-overlay';
  overlay.className =
    'trove-pin-backdrop fixed inset-0 z-[75] bg-black/75 backdrop-blur-sm overflow-y-auto flex justify-center items-start sm:py-5 sm:px-4';
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute('aria-label', 'Detail Gambar Pinterest');

  const panel = document.createElement('div');
  panel.className =
    'trove-pin-modal w-full max-w-[540px] sm:max-w-[600px] min-h-screen sm:min-h-0 sm:rounded-[28px] bg-[#ffffff] dark:bg-[#0b0b0d] text-[#111111] dark:text-[#f5f5f7] shadow-2xl border-0 sm:border border-black/10 dark:border-white/10 overflow-hidden flex flex-col pb-8';

  const closeModal = () => {
    document.removeEventListener('keydown', onKeyDown);
    document.body.style.overflow = prevBodyOverflow;
    overlay.remove();
  };

  const prevBodyOverflow = document.body.style.overflow;
  document.body.style.overflow = 'hidden';

  const onKeyDown = (e) => {
    if (e.key === 'Escape') {
      const sheetOverlay = document.getElementById('trove-pin-sheet-overlay');
      if (sheetOverlay) return;
      if (historyStack.length > 0) {
        currentItem = historyStack.pop();
        commentsOpen = false;
        renderDetail();
      } else {
        closeModal();
      }
    }
  };
  document.addEventListener('keydown', onKeyDown);

  overlay.addEventListener('pointerdown', (e) => {
    if (e.target === overlay) closeModal();
  });

  // Dynamic slots inside panel
  const contentRoot = document.createElement('div');
  contentRoot.className = 'flex flex-col';
  panel.appendChild(contentRoot);
  overlay.appendChild(panel);
  document.body.appendChild(overlay);

  const navigateToPin = (nextPin) => {
    historyStack.push(currentItem);
    currentItem = normalizePinItem(nextPin);
    commentsOpen = false;
    renderDetail();
    overlay.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const loadSimilarPins = async (kw, scrollTargetEl = null) => {
    if (isFetchingRelated) return;
    isFetchingRelated = true;
    renderExploreSection();
    if (scrollTargetEl) {
      scrollTargetEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    try {
      const fetched = await fetchRelatedPins(kw, currentItem.id);
      if (fetched.length > 0) {
        const seen = new Set([currentItem.id]);
        const merged = [];
        for (const it of [...fetched, ...poolRelated]) {
          if (!seen.has(it.id)) {
            seen.add(it.id);
            merged.push(it);
          }
        }
        poolRelated = merged;
      } else {
        showToast?.('Tidak ada gambar serupa tambahan ditemukan');
      }
    } catch {
      showToast?.('Gagal memuat gambar serupa', 'error');
    } finally {
      isFetchingRelated = false;
      renderExploreSection();
    }
  };

  let exploreGridSlot = null;
  let exploreSectionEl = null;

  const renderExploreSection = () => {
    if (!exploreGridSlot) return;
    exploreGridSlot.innerHTML = '';

    const hiddenSet = new Set(getHiddenPinIds());
    const visibleRelated = poolRelated.filter(
      (p) => p.id !== currentItem.id && !hiddenSet.has(p.id) && p.image_url
    );

    if (isFetchingRelated) {
      const skGrid = document.createElement('div');
      skGrid.className = 'grid grid-cols-2 gap-3 mb-3';
      for (let i = 0; i < 4; i++) {
        const sk = document.createElement('div');
        sk.className = 'trove-skeleton rounded-2xl aspect-[3/4] w-full';
        skGrid.appendChild(sk);
      }
      exploreGridSlot.appendChild(skGrid);
    }

    if (visibleRelated.length === 0 && !isFetchingRelated) {
      const emptyBox = document.createElement('div');
      emptyBox.className =
        'rounded-2xl bg-black/[0.04] dark:bg-white/[0.05] p-5 text-center flex flex-col items-center gap-3';
      const emptyTxt = document.createElement('p');
      emptyTxt.className = 'text-xs sm:text-sm font-semibold opacity-75';
      emptyTxt.textContent = 'Belum ada gambar terkait yang dimuat.';
      const findBtn = document.createElement('button');
      findBtn.type = 'button';
      findBtn.className =
        'min-h-[42px] px-4 rounded-full bg-[#111111] dark:bg-white text-white dark:text-[#111111] text-xs sm:text-sm font-bold inline-flex items-center gap-2 cursor-pointer transition active:scale-95';
      findBtn.appendChild(createIcon('visualSearch', 16));
      const fTxt = document.createElement('span');
      fTxt.textContent = 'Cari Gambar Serupa';
      findBtn.appendChild(fTxt);
      findBtn.addEventListener('click', () => {
        loadSimilarPins(deriveSearchKeyword(currentItem, searchQuery));
      });
      emptyBox.append(emptyTxt, findBtn);
      exploreGridSlot.appendChild(emptyBox);
      return;
    }

    const masonry = document.createElement('div');
    masonry.className = 'columns-2 gap-3';

    visibleRelated.slice(0, 24).forEach((rel) => {
      const tile = document.createElement('div');
      tile.className = 'break-inside-avoid mb-3 flex flex-col gap-1.5 group';

      const imgWrap = document.createElement('button');
      imgWrap.type = 'button';
      imgWrap.className =
        'w-full rounded-2xl overflow-hidden bg-black/5 dark:bg-white/5 block cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E60023]';
      imgWrap.setAttribute('aria-label', `Lihat ${rel.title}`);

      const img = document.createElement('img');
      img.src = rel.image_url;
      img.alt = rel.title;
      img.referrerPolicy = 'no-referrer';
      img.loading = 'lazy';
      img.className =
        'w-full h-auto block object-cover transition-transform duration-200 group-hover:scale-[1.02]';
      img.addEventListener('error', () => {
        tile.remove();
      });
      imgWrap.appendChild(img);
      imgWrap.addEventListener('click', () => navigateToPin(rel));

      const foot = document.createElement('div');
      foot.className = 'flex items-center justify-between gap-1 px-1';

      const caption = document.createElement('span');
      caption.className = 'text-[11px] font-semibold opacity-75 truncate';
      caption.textContent = rel.author || rel.title;

      const dotsBtn = document.createElement('button');
      dotsBtn.type = 'button';
      dotsBtn.className =
        'w-8 h-8 rounded-full inline-flex items-center justify-center opacity-75 hover:opacity-100 hover:bg-black/8 dark:hover:bg-white/10 shrink-0 cursor-pointer transition';
      dotsBtn.setAttribute('aria-label', `Menu lainnya untuk ${rel.title}`);
      dotsBtn.appendChild(createIcon('moreHorizontal', 17));
      dotsBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        openPinActionSheet({
          item: rel,
          searchQuery,
          showToast,
          onSeeMore: (target, kw) => {
            navigateToPin(target);
            loadSimilarPins(kw);
          },
          onHideItem: (hiddenItem) => {
            onHideItem?.(hiddenItem);
            renderExploreSection();
          },
          onStateSync: renderExploreSection,
          onSelectForZip,
          isZipSelected,
          onOpenCollage: () => openSavedCollectionModal({ showToast, onOpenPin: navigateToPin }),
        });
      });

      foot.append(caption, dotsBtn);
      tile.append(imgWrap, foot);
      masonry.appendChild(tile);
    });

    exploreGridSlot.appendChild(masonry);

    // Tombol Muat lebih banyak ide di bawah masonry
    if (!isFetchingRelated) {
      const moreWrap = document.createElement('div');
      moreWrap.className = 'mt-4 flex justify-center';
      const moreBtn = document.createElement('button');
      moreBtn.type = 'button';
      moreBtn.className =
        'min-h-[42px] px-5 rounded-full bg-black/6 dark:bg-white/10 hover:bg-black/12 dark:hover:bg-white/16 text-xs sm:text-sm font-bold inline-flex items-center gap-2 cursor-pointer transition';
      moreBtn.appendChild(createIcon('plus', 16));
      const mTxt = document.createElement('span');
      mTxt.textContent = 'Muat ide serupa lainnya';
      moreBtn.appendChild(mTxt);
      moreBtn.addEventListener('click', () => {
        loadSimilarPins(deriveSearchKeyword(currentItem, searchQuery));
      });
      moreWrap.appendChild(moreBtn);
      exploreGridSlot.appendChild(moreWrap);
    }
  };

  const renderDetail = () => {
    contentRoot.innerHTML = '';

    // 1. IMAGE STAGE (with floating Top-Left Back "<" & Bottom-Right Visual Search Lens)
    const stageWrap = document.createElement('div');
    stageWrap.className = 'relative p-2.5 sm:p-3';

    const mediaFrame = document.createElement('div');
    mediaFrame.className =
      'relative rounded-2xl sm:rounded-3xl overflow-hidden bg-black/5 dark:bg-zinc-900 flex items-center justify-center min-h-[260px] max-h-[72vh] select-none';

    const mainImg = document.createElement('img');
    mainImg.src = currentItem.image_url;
    mainImg.alt = currentItem.title;
    mainImg.referrerPolicy = 'no-referrer';
    mainImg.className = 'w-full max-h-[72vh] object-contain block mx-auto';

    // Double-tap heart burst overlay
    const heartBurst = document.createElement('div');
    heartBurst.className =
      'hidden pointer-events-none absolute inset-0 flex items-center justify-center z-20 text-[#E60023] drop-shadow-[0_6px_20px_rgba(0,0,0,0.45)]';
    const burstIcon = createIcon('heart', 72);
    burstIcon.setAttribute('fill', '#E60023');
    heartBurst.appendChild(burstIcon);

    // Floating Back Button (Top-Left)
    const backBtn = document.createElement('button');
    backBtn.type = 'button';
    backBtn.className =
      'absolute top-3 left-3 z-20 w-11 h-11 rounded-full bg-black/60 hover:bg-black/80 text-white backdrop-blur-md inline-flex items-center justify-center shadow-lg transition active:scale-90 cursor-pointer';
    backBtn.setAttribute(
      'aria-label',
      historyStack.length > 0 ? 'Kembali ke pin sebelumnya' : 'Tutup pratinjau'
    );
    backBtn.appendChild(createIcon('chevronLeft', 24));
    backBtn.addEventListener('click', () => {
      if (historyStack.length > 0) {
        currentItem = historyStack.pop();
        commentsOpen = false;
        renderDetail();
      } else {
        closeModal();
      }
    });

    // Floating Visual Search Lens Button (Bottom-Right, matching Screenshot 1)
    const lensBtn = document.createElement('button');
    lensBtn.type = 'button';
    lensBtn.className =
      'absolute bottom-3 right-3 z-20 w-11 h-11 rounded-full bg-black/65 hover:bg-black/85 text-white backdrop-blur-md inline-flex items-center justify-center shadow-lg transition active:scale-90 cursor-pointer';
    lensBtn.setAttribute('aria-label', 'Cari gambar serupa');
    lensBtn.title = 'Cari gambar serupa';
    lensBtn.appendChild(createIcon('visualSearch', 21));
    lensBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      loadSimilarPins(deriveSearchKeyword(currentItem, searchQuery), exploreSectionEl);
    });

    mediaFrame.append(mainImg, heartBurst, backBtn, lensBtn);
    stageWrap.appendChild(mediaFrame);

    // 2. ACTION BAR (Heart + count, Comment, Share, Three-dots | Simpan button)
    const actionBar = document.createElement('div');
    actionBar.className =
      'px-4 sm:px-5 pt-2 pb-2 flex items-center justify-between gap-2';

    const leftActions = document.createElement('div');
    leftActions.className = 'flex items-center gap-1 sm:gap-2';

    // Like button
    const likeState = getPinLikeState(currentItem.id);
    const likeBtn = document.createElement('button');
    likeBtn.type = 'button';
    likeBtn.className =
      'min-h-[44px] px-2.5 rounded-full inline-flex items-center gap-1.5 hover:bg-black/5 dark:hover:bg-white/10 transition active:scale-95 cursor-pointer';
    likeBtn.setAttribute('aria-pressed', String(likeState.liked));
    likeBtn.setAttribute('aria-label', likeState.liked ? 'Batal suka' : 'Suka pin ini');

    const likeIconWrap = document.createElement('span');
    likeIconWrap.className = 'inline-flex items-center justify-center';
    const likeCountEl = document.createElement('span');
    likeCountEl.className = 'text-sm font-bold tabular-nums';

    const syncLikeUI = (st) => {
      likeIconWrap.innerHTML = '';
      const ic = createIcon(
        'heart',
        22,
        st.liked ? 'text-[#E60023]' : 'text-current'
      );
      if (st.liked) ic.setAttribute('fill', '#E60023');
      likeIconWrap.appendChild(ic);
      likeCountEl.textContent = String(st.count);
      likeBtn.setAttribute('aria-pressed', String(st.liked));
    };
    syncLikeUI(likeState);

    likeBtn.append(likeIconWrap, likeCountEl);
    likeBtn.addEventListener('click', () => {
      const next = togglePinLike(currentItem.id);
      syncLikeUI(next);
    });

    // Double-click / double-tap on image to Like
    let lastTap = 0;
    mediaFrame.addEventListener('click', (e) => {
      if (e.target === backBtn || e.target === lensBtn) return;
      const now = Date.now();
      if (now - lastTap < 320) {
        const next = togglePinLike(currentItem.id, true);
        syncLikeUI(next);
        heartBurst.classList.remove('hidden', 'trove-heart-burst');
        void heartBurst.offsetWidth;
        heartBurst.classList.add('trove-heart-burst');
        setTimeout(() => heartBurst.classList.add('hidden'), 650);
      }
      lastTap = now;
    });

    // Comment button
    const commentsList = getPinComments(currentItem.id);
    const commentBtn = document.createElement('button');
    commentBtn.type = 'button';
    commentBtn.className =
      'min-h-[44px] min-w-[44px] px-2.5 rounded-full inline-flex items-center justify-center gap-1.5 hover:bg-black/5 dark:hover:bg-white/10 transition active:scale-95 cursor-pointer';
    commentBtn.setAttribute('aria-label', 'Komentar');
    commentBtn.appendChild(createIcon('messageCircle', 21));
    const commentCountSpan = document.createElement('span');
    commentCountSpan.className = `text-sm font-bold tabular-nums ${
      commentsList.length > 0 ? '' : 'hidden'
    }`;
    commentCountSpan.textContent = String(commentsList.length);
    commentBtn.appendChild(commentCountSpan);

    // Share button
    const shareBtn = document.createElement('button');
    shareBtn.type = 'button';
    shareBtn.className =
      'min-h-[44px] min-w-[44px] rounded-full inline-flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10 transition active:scale-95 cursor-pointer';
    shareBtn.setAttribute('aria-label', 'Bagikan pin');
    shareBtn.appendChild(createIcon('share', 20));
    shareBtn.addEventListener('click', () => sharePinItem(currentItem, showToast));

    // Three dots button ("···") -> opens Screenshot 2's Bottom Sheet!
    const moreBtn = document.createElement('button');
    moreBtn.type = 'button';
    moreBtn.className =
      'min-h-[44px] min-w-[44px] rounded-full inline-flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10 transition active:scale-95 cursor-pointer';
    moreBtn.setAttribute('aria-label', 'Opsi lainnya');
    moreBtn.appendChild(createIcon('moreHorizontal', 22));
    moreBtn.addEventListener('click', () => {
      openPinActionSheet({
        item: currentItem,
        searchQuery,
        showToast,
        onSeeMore: (_target, kw) => {
          loadSimilarPins(kw, exploreSectionEl);
        },
        onHideItem: (hiddenItem) => {
          onHideItem?.(hiddenItem);
          if (historyStack.length > 0) {
            currentItem = historyStack.pop();
            renderDetail();
          } else {
            closeModal();
          }
        },
        onStateSync: renderDetail,
        onSelectForZip,
        isZipSelected,
        onOpenCollage: () => openSavedCollectionModal({ showToast, onOpenPin: navigateToPin }),
      });
    });

    leftActions.append(likeBtn, commentBtn, shareBtn, moreBtn);

    // Right side: Signature Red "Simpan" button (matching Screenshot 1)
    const saveBtn = document.createElement('button');
    saveBtn.type = 'button';
    const syncSaveUI = (saved) => {
      saveBtn.className = saved
        ? 'min-h-[44px] px-5 rounded-full bg-[#111111] dark:bg-white text-white dark:text-[#111111] font-bold text-sm inline-flex items-center justify-center gap-1.5 shadow-sm transition active:scale-95 cursor-pointer whitespace-nowrap'
        : 'min-h-[44px] px-5 rounded-full bg-[#E60023] hover:bg-[#c8001f] text-white font-bold text-sm inline-flex items-center justify-center gap-1.5 shadow-sm transition active:scale-95 cursor-pointer whitespace-nowrap';
      saveBtn.innerHTML = '';
      if (saved) saveBtn.appendChild(createIcon('check', 16));
      const sTxt = document.createElement('span');
      sTxt.textContent = saved ? 'Tersimpan' : 'Simpan';
      saveBtn.appendChild(sTxt);
    };
    syncSaveUI(isPinSaved(currentItem.id));

    saveBtn.addEventListener('click', () => {
      const nowSaved = togglePinSaved(currentItem);
      syncSaveUI(nowSaved);
      showToast?.(
        nowSaved ? 'Disimpan ke Koleksi Saya' : 'Dihapus dari Koleksi Saya'
      );
    });

    actionBar.append(leftActions, saveBtn);

    // 3. AUTHOR & PIN INFO ROW
    const metaSection = document.createElement('div');
    metaSection.className = 'px-4 sm:px-5 pt-1 pb-3 flex flex-col gap-2.5';

    const authorRow = document.createElement('div');
    authorRow.className = 'flex items-center justify-between gap-3';

    const authorLeft = document.createElement('div');
    authorLeft.className = 'flex items-center gap-2.5 min-w-0';

    const avatar = document.createElement('div');
    avatar.className =
      'w-8 h-8 rounded-full bg-gradient-to-br from-[#ff4d79] to-[#ffd014] text-[#111111] font-extrabold text-xs inline-flex items-center justify-center shrink-0 uppercase';
    avatar.textContent = (currentItem.author || 'T').slice(0, 1);

    const authorName = document.createElement('span');
    authorName.className = 'text-sm font-bold truncate';
    authorName.textContent = currentItem.author || 'Trove';

    authorLeft.append(avatar, authorName);

    if (isAuthorFollowed(currentItem.author)) {
      const fStatus = document.createElement('span');
      fStatus.className = 'text-xs font-semibold opacity-65 shrink-0';
      fStatus.textContent = '· Mengikuti';
      authorLeft.appendChild(fStatus);
    }

    // Quick ZIP toggle or Unduh button
    const quickRight = document.createElement('div');
    quickRight.className = 'flex items-center gap-2 shrink-0';

    if (typeof onSelectForZip === 'function') {
      const picked = typeof isZipSelected === 'function' ? isZipSelected(currentItem.id) : false;
      const zipBtn = document.createElement('button');
      zipBtn.type = 'button';
      zipBtn.className = picked
        ? 'min-h-[34px] px-3 rounded-full bg-[#ffd014] text-[#111111] text-xs font-extrabold inline-flex items-center gap-1 cursor-pointer transition'
        : 'min-h-[34px] px-3 rounded-full bg-black/8 dark:bg-white/10 text-xs font-bold inline-flex items-center gap-1 cursor-pointer transition hover:bg-black/15 dark:hover:bg-white/18';
      zipBtn.appendChild(createIcon(picked ? 'check' : 'plus', 14));
      const zTxt = document.createElement('span');
      zTxt.textContent = picked ? 'Terpilih ZIP' : 'Pilih ZIP';
      zipBtn.appendChild(zTxt);
      zipBtn.addEventListener('click', () => {
        onSelectForZip(currentItem);
        renderDetail();
      });
      quickRight.appendChild(zipBtn);
    } else {
      const quickDlBtn = document.createElement('button');
      quickDlBtn.type = 'button';
      quickDlBtn.className =
        'min-h-[34px] px-3 rounded-full bg-black/8 dark:bg-white/10 hover:bg-black/15 dark:hover:bg-white/18 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition';
      quickDlBtn.appendChild(createIcon('download', 14));
      const qTxt = document.createElement('span');
      qTxt.textContent = 'Unduh';
      quickDlBtn.appendChild(qTxt);
      quickDlBtn.addEventListener('click', () => downloadPinImage(currentItem, showToast));
      quickRight.appendChild(quickDlBtn);
    }

    authorRow.append(authorLeft, quickRight);
    metaSection.appendChild(authorRow);

    if (currentItem.title) {
      const titleRow = document.createElement('p');
      titleRow.className = 'text-xs sm:text-sm opacity-80 leading-snug';
      const parts = [currentItem.title];
      if (currentItem.width > 0 && currentItem.height > 0) {
        parts.push(`${currentItem.width}×${currentItem.height}`);
      }
      if (isPinFlaggedAi(currentItem.id)) {
        parts.push('Ditandai konten AI');
      }
      titleRow.textContent = parts.join(' · ');
      metaSection.appendChild(titleRow);
    }

    // 4. COLLAPSIBLE COMMENTS SECTION
    const commentsBox = document.createElement('div');
    commentsBox.className = `${
      commentsOpen ? 'flex' : 'hidden'
    } mx-4 sm:mx-5 mb-4 p-3.5 rounded-2xl bg-black/[0.04] dark:bg-white/[0.06] flex-col gap-3`;

    const renderCommentsContent = () => {
      commentsBox.innerHTML = '';
      const latestComments = getPinComments(currentItem.id);
      commentCountSpan.textContent = String(latestComments.length);
      commentCountSpan.classList.toggle('hidden', latestComments.length === 0);

      const cHead = document.createElement('div');
      cHead.className = 'flex items-center justify-between';
      const cTitle = document.createElement('p');
      cTitle.className = 'text-xs font-extrabold';
      cTitle.textContent = `Komentar (${latestComments.length})`;
      cHead.appendChild(cTitle);

      const cList = document.createElement('div');
      cList.className = 'flex flex-col gap-2 max-h-40 overflow-y-auto';
      if (latestComments.length === 0) {
        const emptyC = document.createElement('p');
        emptyC.className = 'text-xs opacity-65';
        emptyC.textContent = 'Belum ada komentar. Jadilah yang pertama menulis catatan.';
        cList.appendChild(emptyC);
      } else {
        latestComments.forEach((c) => {
          const row = document.createElement('div');
          row.className = 'text-xs leading-relaxed';
          const who = document.createElement('span');
          who.className = 'font-extrabold mr-1.5';
          who.textContent = c.author;
          const body = document.createElement('span');
          body.className = 'opacity-85';
          body.textContent = c.text;
          row.append(who, body);
          cList.appendChild(row);
        });
      }

      const cForm = document.createElement('form');
      cForm.className = 'flex items-center gap-2';
      const cInput = document.createElement('input');
      cInput.type = 'text';
      cInput.placeholder = 'Tambahkan komentar...';
      cInput.className =
        'flex-1 min-w-0 min-h-[40px] px-3.5 rounded-full bg-white dark:bg-[#1a1a1f] border border-black/12 dark:border-white/15 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#E60023]';
      const cSend = document.createElement('button');
      cSend.type = 'submit';
      cSend.className =
        'min-h-[40px] px-4 rounded-full bg-[#E60023] text-white text-xs font-bold cursor-pointer active:scale-95 transition';
      cSend.textContent = 'Kirim';
      cForm.append(cInput, cSend);
      cForm.addEventListener('submit', (e) => {
        e.preventDefault();
        if (!cInput.value.trim()) return;
        addPinComment(currentItem.id, cInput.value);
        cInput.value = '';
        renderCommentsContent();
      });

      commentsBox.append(cHead, cList, cForm);
    };

    renderCommentsContent();
    commentBtn.addEventListener('click', () => {
      commentsOpen = !commentsOpen;
      commentsBox.classList.toggle('hidden', !commentsOpen);
      commentsBox.classList.toggle('flex', commentsOpen);
      if (commentsOpen) {
        const inp = commentsBox.querySelector('input');
        inp?.focus();
      }
    });

    // 5. "LAINNYA UNTUK DIJELAJAHI" MASONRY GRID (matching Screenshot 1)
    exploreSectionEl = document.createElement('div');
    exploreSectionEl.className = 'px-4 sm:px-5 pt-2 flex flex-col gap-3';

    const exploreHeader = document.createElement('div');
    exploreHeader.className = 'flex items-center justify-between gap-2';

    const exploreHeading = document.createElement('h3');
    exploreHeading.className = 'text-base sm:text-lg font-extrabold tracking-tight';
    exploreHeading.textContent = 'Lainnya untuk dijelajahi';

    const collectionShortcut = document.createElement('button');
    collectionShortcut.type = 'button';
    collectionShortcut.className =
      'text-xs font-bold opacity-75 hover:opacity-100 inline-flex items-center gap-1 cursor-pointer';
    collectionShortcut.appendChild(createIcon('bookmark', 14));
    const colTxt = document.createElement('span');
    colTxt.textContent = `Koleksi (${getSavedPins().length + getCollagePins().length})`;
    collectionShortcut.appendChild(colTxt);
    collectionShortcut.addEventListener('click', () => {
      openSavedCollectionModal({ showToast, onOpenPin: navigateToPin });
    });

    exploreHeader.append(exploreHeading, collectionShortcut);

    exploreGridSlot = document.createElement('div');
    exploreSectionEl.append(exploreHeader, exploreGridSlot);

    contentRoot.append(stageWrap, actionBar, metaSection, commentsBox, exploreSectionEl);
    renderExploreSection();
  };

  renderDetail();

  if (autoFetchRelated) {
    loadSimilarPins(deriveSearchKeyword(currentItem, searchQuery));
  }
}

// ---------------------------------------------------------------------------
// Saved Pins & Collage Board Modal (agar Simpan & Kolase benar-benar berfungsi)
// ---------------------------------------------------------------------------

export function openSavedCollectionModal({ showToast, onOpenPin } = {}) {
  const existing = document.getElementById('trove-collection-modal');
  if (existing) existing.remove();

  let activeTab = 'saved'; // 'saved' | 'collage'
  let isExporting = false;

  const overlay = document.createElement('div');
  overlay.id = 'trove-collection-modal';
  overlay.className =
    'trove-pin-backdrop fixed inset-0 z-[85] bg-black/70 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5';
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute('aria-label', 'Koleksi Tersimpan dan Kolase');

  const panel = document.createElement('div');
  panel.className =
    'trove-pin-modal w-full max-w-2xl max-h-[88vh] rounded-3xl bg-[var(--bg-surface)] text-[var(--text-primary)] border-2 border-[var(--border-ink)] shadow-[6px_6px_0_0_var(--shadow-ink)] flex flex-col overflow-hidden';

  const close = () => {
    document.removeEventListener('keydown', onKeyDown);
    overlay.remove();
  };

  const onKeyDown = (e) => {
    if (e.key === 'Escape') close();
  };
  document.addEventListener('keydown', onKeyDown);

  overlay.addEventListener('pointerdown', (e) => {
    if (e.target === overlay) close();
  });

  const header = document.createElement('div');
  header.className =
    'px-5 py-4 border-b-2 border-[var(--border-ink)] flex items-center justify-between gap-3 bg-[var(--bg-canvas)]';

  const title = document.createElement('h2');
  title.className = 'text-base sm:text-lg font-extrabold tracking-tight';
  title.textContent = 'Koleksi & Kolase Saya';

  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'trove-icon-btn !min-w-[40px] !min-h-[40px]';
  closeBtn.setAttribute('aria-label', 'Tutup koleksi');
  closeBtn.appendChild(createIcon('x', 18));
  closeBtn.addEventListener('click', close);
  header.append(title, closeBtn);

  const tabBar = document.createElement('div');
  tabBar.className =
    'px-5 pt-3 pb-2 flex items-center gap-2 border-b border-[var(--border-ink)]/15 bg-[var(--bg-surface)]';

  const body = document.createElement('div');
  body.className = 'flex-1 overflow-y-auto p-4 sm:p-5 flex flex-col gap-4';

  const exportCollagePng = async (pins) => {
    if (isExporting || pins.length === 0) return;
    isExporting = true;
    showToast?.('Menyusun kolase PNG...');

    try {
      const sample = pins.slice(0, 6);
      const loadedImgs = [];
      for (const p of sample) {
        try {
          const res = await fetch(p.image_url, { mode: 'cors' });
          if (!res.ok) continue;
          const blob = await res.blob();
          const objUrl = URL.createObjectURL(blob);
          const img = await new Promise((resolve, reject) => {
            const im = new Image();
            im.onload = () => resolve(im);
            im.onerror = reject;
            im.src = objUrl;
          });
          loadedImgs.push({ img, objUrl });
        } catch {
          // Lewati gambar yang diblokir CORS
        }
      }

      if (loadedImgs.length === 0) {
        showToast?.(
          'Gambar diblokir CORS oleh server sumber sehingga tidak bisa digabung ke kanvas kolase.',
          'error'
        );
        return;
      }

      const cols = loadedImgs.length === 1 ? 1 : loadedImgs.length <= 4 ? 2 : 3;
      const rows = Math.ceil(loadedImgs.length / cols);
      const cellW = 480;
      const cellH = 600;
      const gap = 24;
      const canvas = document.createElement('canvas');
      canvas.width = cols * cellW + (cols + 1) * gap;
      canvas.height = rows * cellH + (rows + 1) * gap;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#111111';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      loadedImgs.forEach(({ img }, idx) => {
        const col = idx % cols;
        const row = Math.floor(idx / cols);
        const x = gap + col * (cellW + gap);
        const y = gap + row * (cellH + gap);

        const scale = Math.max(cellW / img.width, cellH / img.height);
        const drawW = img.width * scale;
        const drawH = img.height * scale;
        const dx = x + (cellW - drawW) / 2;
        const dy = y + (cellH - drawH) / 2;

        ctx.save();
        ctx.beginPath();
        ctx.roundRect(x, y, cellW, cellH, 24);
        ctx.clip();
        ctx.drawImage(img, dx, dy, drawW, drawH);
        ctx.restore();
      });

      loadedImgs.forEach(({ objUrl }) => URL.revokeObjectURL(objUrl));

      const dataUrl = canvas.toDataURL('image/png');
      const a = document.createElement('a');
      a.href = dataUrl;
      a.download = `trove-kolase-${loadedImgs.length}.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      showToast?.(`Kolase PNG (${loadedImgs.length} foto) berhasil diunduh`);
    } finally {
      isExporting = false;
    }
  };

  const renderContent = () => {
    const saved = getSavedPins();
    const collage = getCollagePins();

    tabBar.innerHTML = '';
    [
      { id: 'saved', label: `Tersimpan (${saved.length})` },
      { id: 'collage', label: `Kolase (${collage.length})` },
    ].forEach((t) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      const active = activeTab === t.id;
      btn.className = active
        ? 'min-h-[38px] px-4 rounded-full bg-[var(--border-ink)] text-[var(--bg-canvas)] text-xs sm:text-sm font-extrabold cursor-pointer'
        : 'min-h-[38px] px-4 rounded-full bg-[var(--bg-surface-muted)] text-[var(--text-secondary)] text-xs sm:text-sm font-bold hover:text-[var(--text-primary)] cursor-pointer';
      btn.textContent = t.label;
      btn.addEventListener('click', () => {
        activeTab = t.id;
        renderContent();
      });
      tabBar.appendChild(btn);
    });

    body.innerHTML = '';
    const items = activeTab === 'saved' ? saved : collage;

    if (activeTab === 'collage' && items.length > 0) {
      const bar = document.createElement('div');
      bar.className = 'flex flex-wrap items-center justify-between gap-2 pb-1';
      const info = document.createElement('p');
      info.className = 'text-xs font-semibold text-[var(--text-secondary)]';
      info.textContent = 'Gabungkan hingga 6 foto pertama menjadi satu gambar kolase PNG.';
      const dlColBtn = document.createElement('button');
      dlColBtn.type = 'button';
      dlColBtn.className = 'trove-btn trove-btn-primary !min-h-[40px] !px-4 text-xs';
      dlColBtn.appendChild(createIcon('download', 15));
      const dTxt = document.createElement('span');
      dTxt.textContent = 'Download Kolase PNG';
      dlColBtn.appendChild(dTxt);
      dlColBtn.addEventListener('click', () => exportCollagePng(items));
      bar.append(info, dlColBtn);
      body.appendChild(bar);
    }

    if (items.length === 0) {
      const empty = document.createElement('div');
      empty.className =
        'py-10 text-center flex flex-col items-center gap-2 text-xs sm:text-sm text-[var(--text-secondary)]';
      empty.appendChild(createIcon('bookmark', 28, 'opacity-50'));
      const p = document.createElement('p');
      p.className = 'font-bold';
      p.textContent =
        activeTab === 'saved'
          ? 'Belum ada Pin tersimpan.'
          : 'Kolase masih kosong.';
      const sub = document.createElement('p');
      sub.className = 'text-xs text-[var(--text-muted)] max-w-xs';
      sub.textContent =
        activeTab === 'saved'
          ? 'Klik gambar apa pun lalu tekan tombol Simpan.'
          : 'Tekan ikon titik tiga (···) pada gambar lalu pilih Tambahkan ke kolase.';
      empty.append(p, sub);
      body.appendChild(empty);
      return;
    }

    const grid = document.createElement('div');
    grid.className = 'grid grid-cols-2 sm:grid-cols-3 gap-3';

    items.forEach((item) => {
      const card = document.createElement('div');
      card.className =
        'rounded-2xl border-2 border-[var(--border-ink)] bg-[var(--bg-canvas)] overflow-hidden flex flex-col';

      const imgBtn = document.createElement('button');
      imgBtn.type = 'button';
      imgBtn.className =
        'aspect-[3/4] w-full bg-[var(--bg-surface-muted)] overflow-hidden cursor-pointer';
      const img = document.createElement('img');
      img.src = item.image_url;
      img.alt = item.title;
      img.referrerPolicy = 'no-referrer';
      img.className = 'w-full h-full object-cover block';
      imgBtn.appendChild(img);
      imgBtn.addEventListener('click', () => {
        close();
        if (typeof onOpenPin === 'function') {
          onOpenPin(item);
        } else {
          openPinDetailModal({ item, relatedItems: items, showToast });
        }
      });

      const foot = document.createElement('div');
      foot.className =
        'p-2 border-t border-[var(--border-ink)]/20 flex items-center justify-between gap-1.5';
      const tEl = document.createElement('span');
      tEl.className = 'text-[11px] font-bold truncate';
      tEl.textContent = item.title;

      const rmBtn = document.createElement('button');
      rmBtn.type = 'button';
      rmBtn.className =
        'w-7 h-7 rounded-lg inline-flex items-center justify-center hover:bg-red-500/15 text-[var(--text-secondary)] hover:text-red-500 cursor-pointer shrink-0';
      rmBtn.setAttribute('aria-label', 'Hapus item');
      rmBtn.appendChild(createIcon('x', 14));
      rmBtn.addEventListener('click', () => {
        if (activeTab === 'saved') togglePinSaved(item);
        else togglePinCollage(item);
        renderContent();
      });

      foot.append(tEl, rmBtn);
      card.append(imgBtn, foot);
      grid.appendChild(card);
    });

    body.appendChild(grid);
  };

  renderContent();
  panel.append(header, tabBar, body);
  overlay.appendChild(panel);
  document.body.appendChild(overlay);
}

/**
 * Helper cepat agar gambar mana pun di Trove langsung mendukung klik untuk membuka
 * Pinterest Pin Detail Viewer + tombol menu titik tiga opsional.
 */
export function makeImagePinInteractive(
  imgEl,
  item,
  { relatedItems = [], searchQuery = '', showToast } = {}
) {
  if (!imgEl || !item?.image_url) return;
  imgEl.classList.add('cursor-zoom-in');
  imgEl.title = 'Klik untuk melihat detail & opsi (gaya Pinterest)';
  imgEl.addEventListener('click', (e) => {
    e.stopPropagation();
    openPinDetailModal({
      item,
      relatedItems,
      searchQuery,
      showToast,
    });
  });
}
