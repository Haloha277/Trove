import { getFileExtension } from '../shared.js';

/**
 * Extensible Platform & Dataset Adapter Registry.
 * New platform adapters can be registered via `registerAdapter(...)` without modifying core parser or UI code.
 */

const ADAPTER_REGISTRY = [];

export function registerAdapter(adapter) {
  if (!adapter || !adapter.id || typeof adapter.match !== 'function') {
    throw new Error('Adapter tidak valid.');
  }
  ADAPTER_REGISTRY.push(adapter);
}

function getFolderCategoryFromPath(relPath) {
  const parts = String(relPath || '').split('/').filter(Boolean);
  if (parts.length <= 1) return 'root';
  return parts[0];
}

function toSafePropertyKey(name) {
  return String(name || 'item')
    .replace(/\.[^.]+$/, '')
    .trim()
    .replace(/[^\w.-]+/g, '_')
    .replace(/^_+|_+$/g, '') || 'item';
}

/* ============================================================================
 * Built-in Platform Adapters (Optional Specializers on Top of Format Parsers)
 * ============================================================================ */

// 1. TikTok Data Export Adapter
registerAdapter({
  id: 'tiktok-export',
  name: 'TikTok Data Export',
  description: 'Mengenali struktur ekspor data TikTok (JSON maupun arsip ZIP berisi TXT/JSON per kategori aktivitas).',
  priority: 90,
  match(entries) {
    const paths = entries.map((e) => e.relPath.toLowerCase());
    if (paths.some((p) => p.endsWith('user_data_tiktok.json') || p.includes('tiktok_data'))) {
      return { score: 0.99, reason: 'Ditemukan file user_data_tiktok.json khas ekspor TikTok.' };
    }
    const tiktokSignals = [
      'activity/following.txt',
      'activity/follower',
      'activity/like list.txt',
      'activity/video browsing history.txt',
      'activity/search history.txt',
      'activity/login history.txt',
      'direct messages/',
      'likes and favorites/',
      'profile/profile information.txt',
      'video/videos.txt',
      'comment/comments.txt',
    ];
    const hits = tiktokSignals.filter((sig) => paths.some((p) => p.includes(sig))).length;
    if (hits >= 2) {
      return { score: 0.95, reason: `Terdeteksi ${hits} struktur folder/file khas TikTok Data Export.` };
    }
    return null;
  },
  categorizeEntry(entry) {
    const p = entry.relPath.toLowerCase();
    if (p.includes('profile')) return 'profile';
    if (p.includes('direct message') || p.includes('chat')) return 'direct_messages';
    if (p.includes('comment')) return 'comments';
    if (p.includes('like') || p.includes('favorite')) return 'likes_and_favorites';
    if (p.includes('video')) return 'videos';
    if (p.includes('follow') || p.includes('friend')) return 'connections';
    if (p.includes('activity') || p.includes('history') || p.includes('search')) return 'activity';
    if (p.includes('shop') || p.includes('order')) return 'tiktok_shop';
    return getFolderCategoryFromPath(entry.relPath);
  },
  mergeResults(processedEntries) {
    const grouped = {};
    for (const item of processedEntries) {
      const cat = item.categoryKey || 'other';
      if (!grouped[cat]) grouped[cat] = {};
      const key = toSafePropertyKey(item.fileName);
      if (key in grouped[cat]) {
        const existing = grouped[cat][key];
        grouped[cat][key] = Array.isArray(existing) && Array.isArray(item.data) ? [...existing, ...item.data] : [existing, item.data];
      } else {
        grouped[cat][key] = item.data;
      }
    }
    return {
      platform: 'TikTok Data Export',
      categories: grouped,
    };
  },
});

// 2. Instagram / Meta Data Export Adapter
registerAdapter({
  id: 'instagram-export',
  name: 'Instagram / Meta Export',
  description: 'Mengelompokkan arsip ekspor Instagram/Meta (pesan inbox, pengikut, aktivitas, konten).',
  priority: 85,
  match(entries) {
    const paths = entries.map((e) => e.relPath.toLowerCase());
    const igSignals = [
      'followers_and_following/',
      'your_instagram_activity/',
      'messages/inbox/',
      'personal_information/',
      'logged_information/',
      'connections/followers_and_following/',
    ];
    const hits = igSignals.filter((sig) => paths.some((p) => p.includes(sig))).length;
    if (hits >= 2 || (hits === 1 && paths.some((p) => p.includes('instagram')))) {
      return { score: 0.94, reason: 'Terdeteksi struktur direktori khas ekspor Instagram / Meta.' };
    }
    return null;
  },
  categorizeEntry(entry) {
    const p = entry.relPath.toLowerCase();
    if (p.includes('messages')) return 'messages';
    if (p.includes('followers_and_following')) return 'connections';
    if (p.includes('personal_information')) return 'profile';
    if (p.includes('likes') || p.includes('comments') || p.includes('activity')) return 'activity';
    if (p.includes('content') || p.includes('posts') || p.includes('stories')) return 'content';
    return getFolderCategoryFromPath(entry.relPath);
  },
  mergeResults(processedEntries) {
    const grouped = {};
    for (const item of processedEntries) {
      const cat = item.categoryKey || 'other';
      if (!grouped[cat]) grouped[cat] = {};
      const key = toSafePropertyKey(item.relPath.replace(/^[^/]+\//, ''));
      grouped[cat][key] = item.data;
    }
    return {
      platform: 'Instagram Data Export',
      categories: grouped,
    };
  },
});

// 3. Discord Data Package Adapter
registerAdapter({
  id: 'discord-export',
  name: 'Discord Data Package',
  description: 'Mengenali arsip Discord (akun, channel pesan CSV + metadata, server, dan aktivitas).',
  priority: 85,
  match(entries) {
    const paths = entries.map((e) => e.relPath.toLowerCase());
    const hasAccount = paths.some((p) => p.endsWith('account/user.json'));
    const hasMessages = paths.some((p) => /messages\/c\d+\/messages\.(csv|json)$/.test(p));
    const hasServers = paths.some((p) => p.includes('servers/') && p.endsWith('guild.json'));
    if ((hasAccount && hasMessages) || (hasMessages && hasServers)) {
      return { score: 0.96, reason: 'Terdeteksi struktur Discord Data Package (account, messages, servers).' };
    }
    return null;
  },
  categorizeEntry(entry) {
    const p = entry.relPath.toLowerCase();
    if (p.startsWith('account/')) return 'account';
    if (p.startsWith('messages/')) return 'messages';
    if (p.startsWith('servers/')) return 'servers';
    if (p.startsWith('activity/')) return 'activity';
    return getFolderCategoryFromPath(entry.relPath);
  },
  mergeResults(processedEntries) {
    const grouped = {};
    for (const item of processedEntries) {
      const cat = item.categoryKey || 'other';
      if (!grouped[cat]) grouped[cat] = [];
      grouped[cat].push({
        file: item.relPath,
        data: item.data,
      });
    }
    return {
      platform: 'Discord Data Package',
      categories: grouped,
    };
  },
});

// 4. GitHub Data Export Adapter
registerAdapter({
  id: 'github-export',
  name: 'GitHub Data Export',
  description: 'Mengenali arsip ekspor GitHub (repositories, issues, pull requests, users).',
  priority: 80,
  match(entries) {
    const names = entries.map((e) => e.fileName.toLowerCase());
    const ghMatches = names.filter((n) =>
      /^(repositories|issues|pull_requests|users|organizations|teams|releases)_\d+\.json$/.test(n)
    ).length;
    if (ghMatches >= 2) {
      return { score: 0.93, reason: `Terdeteksi ${ghMatches} file dataset ekspor GitHub.` };
    }
    return null;
  },
  categorizeEntry(entry) {
    const m = /^([a-z_]+)_\d+\./i.exec(entry.fileName);
    return m ? m[1].toLowerCase() : getFolderCategoryFromPath(entry.relPath);
  },
  mergeResults(processedEntries) {
    const grouped = {};
    for (const item of processedEntries) {
      const cat = item.categoryKey || 'datasets';
      if (Array.isArray(item.data)) {
        grouped[cat] = [...(grouped[cat] || []), ...item.data];
      } else {
        grouped[cat] = item.data;
      }
    }
    return {
      platform: 'GitHub Data Export',
      datasets: grouped,
    };
  },
});

// 5. Browser History / Bookmarks Adapter
registerAdapter({
  id: 'browser-export',
  name: 'Browser History / Bookmarks',
  description: 'Mengenali ekspor riwayat penjelajahan atau bookmark browser (HTML, JSON, CSV).',
  priority: 70,
  match(entries) {
    const hasBookmarkHtml = entries.some(
      (e) =>
        (getFileExtension(e.fileName) === 'html' || getFileExtension(e.fileName) === 'htm') &&
        /bookmark/i.test(e.fileName)
    );
    const hasHistory = entries.some((e) => /browser\s*history|chrome.*history|takeout.*history/i.test(e.relPath));
    if (hasBookmarkHtml || hasHistory) {
      return { score: 0.85, reason: 'Terdeteksi file riwayat atau bookmark browser.' };
    }
    return null;
  },
  categorizeEntry(entry) {
    if (/bookmark/i.test(entry.fileName)) return 'bookmarks';
    if (/history/i.test(entry.fileName)) return 'history';
    return getFolderCategoryFromPath(entry.relPath);
  },
  mergeResults(processedEntries) {
    if (processedEntries.length === 1) return processedEntries[0].data;
    const out = {};
    for (const it of processedEntries) {
      out[toSafePropertyKey(it.fileName)] = it.data;
    }
    return out;
  },
});

// 6. Universal Generic Adapter (Default Fallback for ANY file/ZIP/dataset)
export const GENERIC_UNIVERSAL_ADAPTER = {
  id: 'universal-generic',
  name: 'Universal Format Adapter',
  description: 'Adapter umum berbasis format & struktur folder untuk semua jenis data, dokumen, dan dataset.',
  priority: 1,
  match() {
    return { score: 0.5, reason: 'Menggunakan deteksi format universal otomatis.' };
  },
  categorizeEntry(entry) {
    return getFolderCategoryFromPath(entry.relPath);
  },
  mergeResults(processedEntries, { groupByFolder = true } = {}) {
    if (processedEntries.length === 0) return [];
    if (processedEntries.length === 1) {
      return processedEntries[0].data;
    }

    // If all entries parsed into arrays of objects, offer clean merged structure or grouped by folder
    const allArrays = processedEntries.every((it) => Array.isArray(it.data));
    if (!groupByFolder && allArrays) {
      return processedEntries.flatMap((it) =>
        it.data.map((row) =>
          row && typeof row === 'object' && !Array.isArray(row)
            ? { _sourceFile: it.relPath, ...row }
            : { _sourceFile: it.relPath, value: row }
        )
      );
    }

    if (groupByFolder) {
      const hasMultipleFolders = new Set(processedEntries.map((it) => it.categoryKey || 'root')).size > 1;
      if (hasMultipleFolders) {
        const grouped = {};
        for (const it of processedEntries) {
          const folderKey = it.categoryKey || 'root';
          if (!grouped[folderKey]) grouped[folderKey] = {};
          const fileKey = toSafePropertyKey(it.fileName);
          if (fileKey in grouped[folderKey]) {
            const uniqueKey = `${fileKey}_${toSafePropertyKey(it.formatId || 'alt')}`;
            grouped[folderKey][uniqueKey] = it.data;
          } else {
            grouped[folderKey][fileKey] = it.data;
          }
        }
        return grouped;
      }
    }

    // Flat file-keyed object
    const mergedObj = {};
    for (const it of processedEntries) {
      let key = toSafePropertyKey(it.relPath.replace(/\//g, '_'));
      if (key in mergedObj) {
        let n = 2;
        while (`${key}_${n}` in mergedObj) n++;
        key = `${key}_${n}`;
      }
      mergedObj[key] = it.data;
    }
    return mergedObj;
  },
};

export function detectBestAdapter(entries) {
  if (!entries || entries.length === 0) {
    return { adapter: GENERIC_UNIVERSAL_ADAPTER, matchReason: 'Tidak ada file.' };
  }

  const sorted = [...ADAPTER_REGISTRY].sort((a, b) => (b.priority || 0) - (a.priority || 0));
  let best = null;

  for (const adapter of sorted) {
    try {
      const m = adapter.match(entries);
      if (m && (!best || m.score > best.score)) {
        best = { adapter, score: m.score, matchReason: m.reason };
      }
    } catch {
      // ignore failing matcher
    }
  }

  if (best) return best;
  return {
    adapter: GENERIC_UNIVERSAL_ADAPTER,
    score: 0.5,
    matchReason: 'Menggunakan parser berbasis format universal.',
  };
}

export function listRegisteredAdapters() {
  return [...ADAPTER_REGISTRY, GENERIC_UNIVERSAL_ADAPTER].map((a) => ({
    id: a.id,
    name: a.name,
    description: a.description,
  }));
}
