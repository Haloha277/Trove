import dns from 'dns/promises';
import net from 'net';

export type LinkCategory =
  | 'direct_download'
  | 'file_hosting'
  | 'repository'
  | 'telegram'
  | 'short_url'
  | 'tutorial'
  | 'unknown';

export type VerificationStatus =
  | 'verified_direct_download'
  | 'verified_file_hosting'
  | 'verified_repository'
  | 'verified_telegram'
  | 'verified_tutorial'
  | 'short_url_unresolved'
  | 'blocked_gate'
  | 'blocked_private_network'
  | 'unverified';

export type ReplaceCertainty = 'Terverifikasi' | 'Disebutkan sumber' | 'Belum diketahui';

export interface LinkSourceOccurrence {
  location: 'description' | 'comment';
  locationLabel: string;
  authorName?: string;
  isCreatorComment?: boolean;
  contextSnippet: string;
  lineContext?: string;
}

export interface ExtractedUrlCandidate {
  originalUrl: string;
  sources: LinkSourceOccurrence[];
  foundIn: 'description' | 'comment' | 'both';
  sourceLocationLabel: string;
}

export type ReplaceCertaintyStatus = 'Explicitly Mentioned' | 'Inferred' | 'Unknown';

export interface ReplaceEvidence {
  snippet: string;
  source: string;
  authorName?: string;
}

export interface LinkReplaceInfo {
  targets: string[];
  summaryText: string;
  certaintyStatus: ReplaceCertaintyStatus;
  sourceNote: string;
  evidenceSnippet: string | null;
}

export interface AnalyzedDownloadLink {
  id: string;
  originalUrl: string;
  resolvedUrl: string | null;
  wasRedirected: boolean;
  redirectChain: string[];
  category: LinkCategory;
  categoryLabel: string;
  platformName: string;
  foundIn: 'description' | 'comment' | 'both';
  sourceLocationLabel: string;
  sources: LinkSourceOccurrence[];
  verificationStatus: VerificationStatus;
  verificationLabel: string;
  httpStatus: number | null;
  contentType: string | null;
  contentLength: number | null;
  isDownloadableDirect: boolean;
  fileName: string | null;
  fileType: string | null;
  isUnverifiedFile: boolean;
  securityLevel: 'caution' | 'blocked' | 'info';
  securityLabel: string;
  securityNote: string;
  blockedByGate: boolean;
  blockedByPrivateNetwork: boolean;
  gateReason: string | null;
  replaceInfo?: LinkReplaceInfo;
}

export interface ReplaceInfoEntry {
  targetName: string;
  heroName: string;
  heroStatus: ReplaceCertaintyStatus;
  skinName: string;
  skinStatus: ReplaceCertaintyStatus;
  heroAndSkin: string;
  fileType: string;
  effectsAndFeatures: string;
  sourceInfo: string;
  certainty: ReplaceCertainty;
  certaintyStatus: ReplaceCertaintyStatus;
  confidence: 'Tinggi' | 'Sedang' | 'Rendah';
  evidence: ReplaceEvidence[];
}

export interface CommentInput {
  authorName: string;
  authorChannelId?: string;
  text: string;
  isCreatorComment: boolean;
}

export interface AnalyzeVideoInput {
  videoId: string;
  title: string;
  description: string;
  channelTitle: string;
  channelId: string;
  tags: string[];
  comments: CommentInput[];
  contextHero?: string;
  contextSkin?: string;
}

const KNOWN_SHORTENER_HOSTS: Record<string, string> = {
  'bit.ly': 'bit.ly',
  'bitly.com': 'Bitly',
  'tinyurl.com': 'TinyURL',
  't.co': 't.co',
  's.id': 's.id',
  'cutt.ly': 'Cutt.ly',
  'rebrand.ly': 'Rebrandly',
  'shorturl.at': 'ShortURL.at',
  'rb.gy': 'RB.GY',
  'is.gd': 'is.gd',
  'v.gd': 'v.gd',
  'ow.ly': 'Ow.ly',
  'goo.gl': 'Google Shortener',
  'tiny.cc': 'Tiny.cc',
  'short.io': 'Short.io',
  'sfl.gl': 'Safelinku (sfl.gl)',
  'safelinku.com': 'Safelinku',
  'ouo.io': 'ouo.io',
  'ouo.press': 'ouo.io',
  'exe.io': 'exe.io',
  'shrinkme.io': 'ShrinkMe',
  'linkvertise.com': 'Linkvertise',
  'adf.ly': 'Adf.ly',
  'bc.vc': 'bc.vc',
  'clk.sh': 'clk.sh',
  'za.gl': 'za.gl',
  'aylink.co': 'AyLink',
  'semawur.com': 'Semawur',
  'cararegistrasi.com': 'CaraRegistrasi',
  'teknosimple.com': 'TeknoSimple',
  'bicolink.com': 'Bicolink',
  'shorte.st': 'Shorte.st',
  'sh.st': 'Shorte.st',
  'link1s.com': 'Link1s',
  'tiny.one': 'Tiny.one',
  'clck.ru': 'clck.ru',
  'dub.sh': 'Dub.sh',
  'gg.gg': 'gg.gg',
};

const FILE_HOSTING_HOSTS: Array<{ suffix: string; name: string }> = [
  { suffix: 'mediafire.com', name: 'MediaFire' },
  { suffix: 'drive.google.com', name: 'Google Drive' },
  { suffix: 'docs.google.com', name: 'Google Docs/Drive' },
  { suffix: 'mega.nz', name: 'MEGA' },
  { suffix: 'mega.co.nz', name: 'MEGA' },
  { suffix: 'dropbox.com', name: 'Dropbox' },
  { suffix: 'dl.dropboxusercontent.com', name: 'Dropbox' },
  { suffix: 'pixeldrain.com', name: 'Pixeldrain' },
  { suffix: 'gofile.io', name: 'Gofile' },
  { suffix: '1fichier.com', name: '1fichier' },
  { suffix: 'terabox.com', name: 'TeraBox' },
  { suffix: 'teraboxapp.com', name: 'TeraBox' },
  { suffix: '1024terabox.com', name: 'TeraBox' },
  { suffix: 'krakenfiles.com', name: 'KrakenFiles' },
  { suffix: 'workupload.com', name: 'Workupload' },
  { suffix: 'uploadhaven.com', name: 'UploadHaven' },
  { suffix: 'modsfire.com', name: 'ModsFire' },
  { suffix: 'sharemods.com', name: 'ShareMods' },
  { suffix: 'send.cm', name: 'Send.cm' },
  { suffix: 'buzzheavier.com', name: 'Buzzheavier' },
  { suffix: 'vikingfile.com', name: 'VikingFile' },
  { suffix: 'ranoz.gg', name: 'Ranoz' },
];

const REPOSITORY_HOSTS: Array<{ suffix: string; name: string }> = [
  { suffix: 'github.com', name: 'GitHub' },
  { suffix: 'raw.githubusercontent.com', name: 'GitHub Raw' },
  { suffix: 'gist.github.com', name: 'GitHub Gist' },
  { suffix: 'gitlab.com', name: 'GitLab' },
  { suffix: 'bitbucket.org', name: 'Bitbucket' },
  { suffix: 'codeberg.org', name: 'Codeberg' },
  { suffix: 'pastebin.com', name: 'Pastebin' },
];

const TELEGRAM_HOSTS: Array<{ suffix: string; name: string }> = [
  { suffix: 't.me', name: 'Telegram' },
  { suffix: 'telegram.me', name: 'Telegram' },
  { suffix: 'telegram.dog', name: 'Telegram' },
];

const TUTORIAL_HOSTS: Array<{ suffix: string; name: string }> = [
  { suffix: 'youtube.com', name: 'YouTube' },
  { suffix: 'youtu.be', name: 'YouTube' },
  { suffix: 'blogspot.com', name: 'Blogger' },
  { suffix: 'wordpress.com', name: 'WordPress' },
  { suffix: 'medium.com', name: 'Medium' },
  { suffix: 'fandom.com', name: 'Fandom Wiki' },
  { suffix: 'github.io', name: 'GitHub Pages' },
  { suffix: 'notion.site', name: 'Notion' },
  { suffix: 'sites.google.com', name: 'Google Sites' },
];

const NON_DOWNLOAD_SOCIAL_HOSTS = [
  'instagram.com',
  'tiktok.com',
  'facebook.com',
  'fb.com',
  'fb.gg',
  'twitter.com',
  'x.com',
  'threads.net',
  'saweria.co',
  'trakteer.id',
  'sociabuzz.com',
  'ko-fi.com',
  'patreon.com',
  'paypal.me',
  'open.spotify.com',
  'music.youtube.com',
  'soundcloud.com',
  'twitch.tv',
];

const BARE_KNOWN_HOSTS_PATTERN =
  '(?:www\\.)?(?:mediafire\\.com|drive\\.google\\.com|mega\\.nz|dropbox\\.com|github\\.com|t\\.me|telegram\\.me|pixeldrain\\.com|gofile\\.io|terabox\\.com|bit\\.ly|tinyurl\\.com|s\\.id|cutt\\.ly|rebrand\\.ly|shorturl\\.at|rb\\.gy|is\\.gd|sfl\\.gl|ouo\\.io|exe\\.io|shrinkme\\.io)';

const EXECUTABLE_OR_APK_EXTS = new Set([
  'apk',
  'xapk',
  'apks',
  'exe',
  'msi',
  'bat',
  'cmd',
  'ps1',
  'sh',
  'vbs',
  'scr',
  'jar',
  'dll',
  'com',
  'pif',
]);

const ARCHIVE_EXTS = new Set(['zip', 'rar', '7z', 'tar', 'gz', 'bz2', 'xz', 'iso', 'tgz']);

const DIRECT_FILE_EXTS = new Set([
  ...EXECUTABLE_OR_APK_EXTS,
  ...ARCHIVE_EXTS,
  'unity3d',
  'assets',
  'uasset',
  'obb',
  'json',
  'lua',
  'cfg',
  'ini',
  'xml',
  'txt',
  'pdf',
  'bin',
]);

export function hostMatchesSuffix(hostname: string, suffix: string): boolean {
  const h = hostname.toLowerCase().replace(/\.+$/, '');
  const s = suffix.toLowerCase().replace(/\.+$/, '');
  return h === s || h.endsWith(`.${s}`);
}

export function isPrivateOrBlockedIpAddress(ip: string): boolean {
  const normalized = ip.toLowerCase().trim();
  if (net.isIPv4(normalized)) {
    const parts = normalized.split('.').map(Number);
    if (parts.length !== 4 || parts.some((n) => Number.isNaN(n))) return true;
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    if (a >= 224) return true;
    return false;
  }
  if (net.isIPv6(normalized)) {
    if (normalized === '::' || normalized === '::1') return true;
    if (normalized.startsWith('fc') || normalized.startsWith('fd')) return true;
    if (
      normalized.startsWith('fe8') ||
      normalized.startsWith('fe9') ||
      normalized.startsWith('fea') ||
      normalized.startsWith('feb')
    ) {
      return true;
    }
    if (normalized.startsWith('::ffff:')) {
      const mapped = normalized.slice('::ffff:'.length);
      if (net.isIPv4(mapped)) {
        return isPrivateOrBlockedIpAddress(mapped);
      }
      const hexParts = mapped.split(':');
      if (hexParts.length === 2) {
        const hi = parseInt(hexParts[0], 16);
        const lo = parseInt(hexParts[1], 16);
        if (!Number.isNaN(hi) && !Number.isNaN(lo)) {
          const ipv4 = `${(hi >> 8) & 0xff}.${hi & 0xff}.${(lo >> 8) & 0xff}.${lo & 0xff}`;
          return isPrivateOrBlockedIpAddress(ipv4);
        }
      }
      return true;
    }
    return false;
  }
  return true;
}

export function isExplicitlyPrivateHostName(hostname: string): boolean {
  const host = hostname
    .toLowerCase()
    .replace(/^\[|\]$/g, '')
    .replace(/\.+$/, '');
  if (!host) return true;
  if (
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host.endsWith('.lan') ||
    host.endsWith('.home') ||
    host === 'metadata.google.internal'
  ) {
    return true;
  }
  if (net.isIP(host)) {
    return isPrivateOrBlockedIpAddress(host);
  }
  return false;
}

export async function validatePublicHttpUrl(
  rawUrl: string,
  lookupFn: (hostname: string) => Promise<Array<{ address: string }>> = (hostname) =>
    dns.lookup(hostname, { all: true })
): Promise<{ ok: true; url: URL } | { ok: false; privateNetwork: boolean; reason: string }> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return { ok: false, privateNetwork: false, reason: 'Format URL tidak valid.' };
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return { ok: false, privateNetwork: false, reason: 'Protokol URL harus http atau https.' };
  }

  if (parsed.username || parsed.password) {
    return { ok: false, privateNetwork: false, reason: 'URL mengandung kredensial tertanam.' };
  }

  if (parsed.port && parsed.port !== '80' && parsed.port !== '443') {
    return {
      ok: false,
      privateNetwork: true,
      reason: `Port non-standar (${parsed.port}) diblokir untuk keamanan.`,
    };
  }

  const hostname = parsed.hostname;
  if (isExplicitlyPrivateHostName(hostname)) {
    return {
      ok: false,
      privateNetwork: true,
      reason: 'Alamat host lokal atau jaringan internal diblokir.',
    };
  }

  try {
    const records = await lookupFn(hostname);
    if (!records || records.length === 0) {
      return { ok: false, privateNetwork: false, reason: 'Domain tujuan tidak dapat di-resolve.' };
    }
    if (records.some((r) => isPrivateOrBlockedIpAddress(r.address))) {
      return {
        ok: false,
        privateNetwork: true,
        reason: 'Domain mengarah ke alamat IP internal/private dan diblokir.',
      };
    }
  } catch {
    return { ok: false, privateNetwork: false, reason: 'Resolusi DNS gagal atau host tidak ditemukan.' };
  }

  return { ok: true, url: parsed };
}

function cleanMatchedUrl(raw: string): string {
  let cleaned = raw.trim();
  // Hapus tanda baca penutup di akhir URL
  while (cleaned.length > 0 && /[.,;:!?'"`>\]}]+$/.test(cleaned)) {
    cleaned = cleaned.replace(/[.,;:!?'"`>\]}]+$/, '');
  }
  // Hapus kurung tutup berlebih jika tidak berpasangan
  while (cleaned.endsWith(')')) {
    const openCount = (cleaned.match(/\(/g) || []).length;
    const closeCount = (cleaned.match(/\)/g) || []).length;
    if (closeCount > openCount) {
      cleaned = cleaned.slice(0, -1);
    } else {
      break;
    }
  }
  return cleaned;
}

function shouldIgnoreNonDownloadUrl(parsed: URL, videoId: string, contextSnippet: string): boolean {
  const host = parsed.hostname.toLowerCase();
  if (NON_DOWNLOAD_SOCIAL_HOSTS.some((s) => hostMatchesSuffix(host, s))) {
    return true;
  }

  // Abaikan link ke video YouTube ini sendiri atau link profil/subscribe channel YouTube
  if (hostMatchesSuffix(host, 'youtube.com') || hostMatchesSuffix(host, 'youtu.be')) {
    const pathLower = parsed.pathname.toLowerCase();
    const vParam = parsed.searchParams.get('v') || '';
    if (vParam === videoId || pathLower === `/${videoId.toLowerCase()}`) {
      return true;
    }
    if (
      pathLower === '/' ||
      pathLower.startsWith('/@') ||
      pathLower.startsWith('/channel/') ||
      pathLower.startsWith('/c/') ||
      pathLower.startsWith('/user/') ||
      pathLower.startsWith('/hashtag/') ||
      parsed.searchParams.has('sub_confirmation')
    ) {
      return true;
    }
    // Simpan link YouTube lain hanya jika ada indikasi tutorial / video terkait
    const looksLikeTutorial = /\b(tutorial|cara|pasang|install|ekstrak|extract|part|full|review|prev)\b/i.test(
      contextSnippet
    );
    if (!looksLikeTutorial && !pathLower.includes('/watch') && !hostMatchesSuffix(host, 'youtu.be')) {
      return true;
    }
  }

  return false;
}

function extractLineContextAroundUrl(
  text: string,
  urlStart: number,
  urlEnd: number
): string {
  const lineStart = text.lastIndexOf('\n', urlStart - 1) + 1;
  const rawLineEnd = text.indexOf('\n', urlEnd);
  const lineEnd = rawLineEnd === -1 ? text.length : rawLineEnd;

  let before = text.slice(lineStart, urlStart);
  // Jika ada URL lain di baris yang sama sebelum URL ini, ambil hanya teks setelah URL sebelumnya
  const prevUrlIdx = Math.max(before.lastIndexOf('http://'), before.lastIndexOf('https://'));
  if (prevUrlIdx >= 0) {
    const tailAfterPrev = before.slice(prevUrlIdx).replace(/^https?:\/\/\S+/, '');
    before = tailAfterPrev;
  }

  let after = text.slice(urlEnd, lineEnd);
  const nextUrlIdx = after.search(/https?:\/\//i);
  if (nextUrlIdx >= 0) {
    after = after.slice(0, nextUrlIdx);
  }

  const sameLineClean = `${before} ${after}`.replace(/\s+/g, ' ').trim();
  const alphaCount = sameLineClean.replace(/[^a-z0-9]/gi, '').length;

  // Jika baris URL hanya berisi simbol/kata sangat pendek (mis. URL ditaruh di baris baru di bawah "Replace Basic:"),
  // cek 1 baris tepat sebelumnya selama baris tersebut bukan URL.
  if (alphaCount < 3 && lineStart > 0) {
    const prevLineEnd = lineStart - 1;
    const prevLineStart = text.lastIndexOf('\n', prevLineEnd - 1) + 1;
    const prevLine = text.slice(prevLineStart, prevLineEnd).replace(/\s+/g, ' ').trim();
    if (
      prevLine &&
      !/https?:\/\//i.test(prevLine) &&
      !new RegExp(BARE_KNOWN_HOSTS_PATTERN, 'i').test(prevLine)
    ) {
      return `${prevLine} ${sameLineClean}`.trim();
    }
  }

  return sameLineClean;
}

function findUrlsInText(
  text: string
): Array<{ url: string; contextSnippet: string; lineContext: string }> {
  if (!text) return [];
  const results: Array<{ url: string; contextSnippet: string; lineContext: string }> = [];
  const occupiedRanges: Array<[number, number]> = [];

  const httpRegex = /https?:\/\/[^\s<>"'`]+/gi;
  let m: RegExpExecArray | null;
  while ((m = httpRegex.exec(text)) !== null) {
    const cleaned = cleanMatchedUrl(m[0]);
    if (!cleaned) continue;
    occupiedRanges.push([m.index, m.index + m[0].length]);
    const startCtx = Math.max(0, m.index - 60);
    const endCtx = Math.min(text.length, m.index + m[0].length + 60);
    results.push({
      url: cleaned,
      contextSnippet: text.slice(startCtx, endCtx).replace(/\s+/g, ' ').trim(),
      lineContext: extractLineContextAroundUrl(text, m.index, m.index + m[0].length),
    });
  }

  const bareRegex = new RegExp(`(^|[\\s(\\[:"'])(${BARE_KNOWN_HOSTS_PATTERN}\\/[^\\s<>"'\x60]+)`, 'gi');
  while ((m = bareRegex.exec(text)) !== null) {
    const matchStart = m.index + m[1].length;
    const matchEnd = matchStart + m[2].length;
    const overlaps = occupiedRanges.some(([s, e]) => matchStart >= s && matchStart < e);
    if (overlaps) continue;

    const cleaned = cleanMatchedUrl(m[2]);
    if (!cleaned) continue;
    const startCtx = Math.max(0, matchStart - 60);
    const endCtx = Math.min(text.length, matchEnd + 60);
    results.push({
      url: `https://${cleaned}`,
      contextSnippet: text.slice(startCtx, endCtx).replace(/\s+/g, ' ').trim(),
      lineContext: extractLineContextAroundUrl(text, matchStart, matchEnd),
    });
  }

  return results;
}

export function extractRelevantUrlsFromSources(params: {
  videoId: string;
  description: string;
  comments: CommentInput[];
  maxUrls?: number;
}): ExtractedUrlCandidate[] {
  const { videoId, description, comments, maxUrls = 20 } = params;
  const byNormalized = new Map<string, ExtractedUrlCandidate>();

  const registerCandidate = (
    rawUrl: string,
    occurrence: LinkSourceOccurrence
  ) => {
    let parsed: URL;
    try {
      parsed = new URL(rawUrl);
    } catch {
      return;
    }
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return;
    if (shouldIgnoreNonDownloadUrl(parsed, videoId, occurrence.contextSnippet)) return;

    const normKey = parsed.toString();
    const existing = byNormalized.get(normKey);
    if (existing) {
      const alreadyHasSameSource = existing.sources.some(
        (s) => s.location === occurrence.location && s.authorName === occurrence.authorName
      );
      if (!alreadyHasSameSource) {
        existing.sources.push(occurrence);
      }
      const hasDesc = existing.sources.some((s) => s.location === 'description');
      const hasComment = existing.sources.some((s) => s.location === 'comment');
      existing.foundIn = hasDesc && hasComment ? 'both' : hasDesc ? 'description' : 'comment';
      existing.sourceLocationLabel = buildSourceLocationLabel(existing.sources, existing.foundIn);
      return;
    }

    if (byNormalized.size >= maxUrls) return;

    const sources = [occurrence];
    byNormalized.set(normKey, {
      originalUrl: normKey,
      sources,
      foundIn: occurrence.location,
      sourceLocationLabel: buildSourceLocationLabel(sources, occurrence.location),
    });
  };

  for (const hit of findUrlsInText(description)) {
    registerCandidate(hit.url, {
      location: 'description',
      locationLabel: 'Deskripsi Video',
      contextSnippet: hit.contextSnippet,
      lineContext: hit.lineContext,
    });
  }

  // Prioritaskan komentar kreator terlebih dahulu
  const sortedComments = [...comments].sort(
    (a, b) => Number(Boolean(b.isCreatorComment)) - Number(Boolean(a.isCreatorComment))
  );
  for (const comment of sortedComments) {
    for (const hit of findUrlsInText(comment.text)) {
      registerCandidate(hit.url, {
        location: 'comment',
        locationLabel: comment.isCreatorComment ? 'Komentar Kreator' : 'Komentar',
        authorName: comment.authorName || undefined,
        isCreatorComment: comment.isCreatorComment,
        contextSnippet: hit.contextSnippet,
        lineContext: hit.lineContext,
      });
    }
  }

  return Array.from(byNormalized.values());
}

function buildSourceLocationLabel(
  sources: LinkSourceOccurrence[],
  foundIn: 'description' | 'comment' | 'both'
): string {
  const hasCreatorComment = sources.some((s) => s.location === 'comment' && s.isCreatorComment);
  if (foundIn === 'both') {
    return hasCreatorComment ? 'Deskripsi & Komentar Kreator' : 'Deskripsi & Komentar';
  }
  if (foundIn === 'description') return 'Deskripsi Video';
  return hasCreatorComment ? 'Komentar Kreator' : 'Komentar';
}

export function extractFileExtensionFromUrlOrDisposition(
  urlStr: string,
  contentDisposition: string | null
): { fileName: string | null; ext: string | null } {
  let fileName: string | null = null;
  if (contentDisposition) {
    const utf8Match = contentDisposition.match(/filename\*=(?:UTF-8''|utf-8'')([^;\n]+)/i);
    const plainMatch = contentDisposition.match(/filename="?([^";\n]+)"?/i);
    const rawName = utf8Match?.[1] || plainMatch?.[1] || '';
    if (rawName) {
      try {
        fileName = decodeURIComponent(rawName.trim());
      } catch {
        fileName = rawName.trim();
      }
    }
  }

  if (!fileName) {
    try {
      const parsed = new URL(urlStr);
      const lastSeg = parsed.pathname.split('/').filter(Boolean).pop() || '';
      if (lastSeg && /\.[a-z0-9]{2,8}$/i.test(lastSeg)) {
        fileName = decodeURIComponent(lastSeg);
      }
    } catch {
      // ignore
    }
  }

  if (!fileName) return { fileName: null, ext: null };
  const extMatch = fileName.match(/\.([a-z0-9]{2,8})$/i);
  return {
    fileName,
    ext: extMatch ? extMatch[1].toLowerCase() : null,
  };
}

function detectPlatformByHost(hostname: string, urlStr: string): {
  kind: 'shortener' | 'file_hosting' | 'repository' | 'telegram' | 'tutorial' | 'unknown';
  platformName: string;
} {
  const cleanHost = hostname.toLowerCase().replace(/^www\./, '');
  if (KNOWN_SHORTENER_HOSTS[cleanHost]) {
    return { kind: 'shortener', platformName: KNOWN_SHORTENER_HOSTS[cleanHost] };
  }
  for (const [suffix, name] of Object.entries(KNOWN_SHORTENER_HOSTS)) {
    if (hostMatchesSuffix(cleanHost, suffix)) {
      return { kind: 'shortener', platformName: name };
    }
  }

  for (const item of FILE_HOSTING_HOSTS) {
    if (hostMatchesSuffix(cleanHost, item.suffix)) {
      return { kind: 'file_hosting', platformName: item.name };
    }
  }

  // GitHub release / raw direct asset vs repository page
  for (const item of REPOSITORY_HOSTS) {
    if (hostMatchesSuffix(cleanHost, item.suffix)) {
      if (
        cleanHost === 'raw.githubusercontent.com' ||
        /\/releases\/download\//i.test(urlStr) ||
        /\/archive\/refs\//i.test(urlStr)
      ) {
        return { kind: 'repository', platformName: item.name };
      }
      return { kind: 'repository', platformName: item.name };
    }
  }

  for (const item of TELEGRAM_HOSTS) {
    if (hostMatchesSuffix(cleanHost, item.suffix)) {
      return { kind: 'telegram', platformName: item.name };
    }
  }

  for (const item of TUTORIAL_HOSTS) {
    if (hostMatchesSuffix(cleanHost, item.suffix)) {
      return { kind: 'tutorial', platformName: item.name };
    }
  }

  return { kind: 'unknown', platformName: cleanHost || 'Host Eksternal' };
}

function detectGateInHtmlOrUrl(urlStr: string, htmlSnippet: string): string | null {
  const lowerUrl = urlStr.toLowerCase();
  const lowerHtml = htmlSnippet.toLowerCase();

  if (
    /\b(g-recaptcha|hcaptcha|cf-turnstile|turnstile|verify you are human|are you a robot|just a moment|checking your browser|captcha)\b/i.test(
      lowerHtml
    )
  ) {
    return 'Halaman dilindungi CAPTCHA / verifikasi manusia (tidak dilewati otomatis).';
  }

  if (
    /\b(sign in to continue|login required|log in to continue|memerlukan login|access denied|request access|you need access)\b/i.test(
      lowerHtml
    )
  ) {
    return 'Halaman memerlukan login atau izin akses khusus.';
  }

  if (
    /\b(safelinku|ouo\.io|shrinkme|linkvertise|cararegistrasi|bicolink|semawur|teknosimple|adf\.ly|exe\.io|clk\.sh)\b/i.test(
      lowerUrl
    ) ||
    /\b(please wait \d+ seconds|tunggu \d+ detik|get link|lewati iklan|skip ad|adblock detected)\b/i.test(
      lowerHtml
    )
  ) {
    return 'Link berhenti di halaman iklan / interstitial shortener (tidak dilewati otomatis).';
  }

  return null;
}

const CATEGORY_LABELS: Record<LinkCategory, string> = {
  direct_download: 'Direct Download',
  file_hosting: 'File Hosting',
  repository: 'Repository',
  telegram: 'Telegram',
  short_url: 'Shortlink Video',
  tutorial: 'Tutorial',
  unknown: 'Link Video',
};

export interface ProbeResult {
  finalUrl: string | null;
  redirectChain: string[];
  httpStatus: number | null;
  contentType: string | null;
  contentLength: number | null;
  contentDisposition: string | null;
  htmlSnippet: string;
  blockedByPrivateNetwork: boolean;
  privateNetworkReason: string | null;
  errorMessage: string | null;
}

function parseContentLengthFromHeaders(headers: Headers): number | null {
  const cr = headers.get('content-range');
  if (cr) {
    const m = cr.match(/\/(\d+)$/);
    if (m?.[1]) {
      const n = Number(m[1]);
      if (Number.isFinite(n) && n >= 0) return n;
    }
  }
  const cl = headers.get('content-length');
  if (cl && /^\d+$/.test(cl.trim())) {
    const n = Number(cl.trim());
    if (Number.isFinite(n) && n >= 0) return n;
  }
  return null;
}

export type SafeProbeFn = (url: string) => Promise<ProbeResult>;

export async function defaultSafeProbeUrl(initialUrl: string): Promise<ProbeResult> {
  const redirectChain: string[] = [];
  let currentUrl = initialUrl;

  for (let hop = 0; hop < 5; hop++) {
    const check = await validatePublicHttpUrl(currentUrl);
    if (!check.ok) {
      return {
        finalUrl: null,
        redirectChain,
        httpStatus: null,
        contentType: null,
        contentLength: null,
        contentDisposition: null,
        htmlSnippet: '',
        blockedByPrivateNetwork: check.privateNetwork,
        privateNetworkReason: check.privateNetwork ? check.reason : null,
        errorMessage: check.reason,
      };
    }

    try {
      let res = await fetch(check.url.toString(), {
        method: 'HEAD',
        redirect: 'manual',
        headers: {
          'User-Agent': 'Trove-LinkInspector/1.0',
          Accept: '*/*',
        },
        signal: AbortSignal.timeout(4500),
      });

      if (res.status === 405 || res.status === 501 || res.status === 403) {
        res = await fetch(check.url.toString(), {
          method: 'GET',
          redirect: 'manual',
          headers: {
            'User-Agent': 'Trove-LinkInspector/1.0',
            Accept: 'text/html,application/xhtml+xml,*/*;q=0.8',
            Range: 'bytes=0-16383',
          },
          signal: AbortSignal.timeout(4500),
        });
      }

      if (res.status >= 300 && res.status < 400) {
        const location = res.headers.get('location');
        if (res.body) {
          await res.body.cancel().catch(() => {});
        }
        if (!location) {
          return {
            finalUrl: check.url.toString(),
            redirectChain,
            httpStatus: res.status,
            contentType: res.headers.get('content-type'),
            contentLength: parseContentLengthFromHeaders(res.headers),
            contentDisposition: res.headers.get('content-disposition'),
            htmlSnippet: '',
            blockedByPrivateNetwork: false,
            privateNetworkReason: null,
            errorMessage: 'Redirect tanpa header tujuan.',
          };
        }
        const nextResolved = new URL(location, check.url).toString();
        redirectChain.push(nextResolved);
        currentUrl = nextResolved;
        continue;
      }

      let contentType = res.headers.get('content-type');
      let contentLength = parseContentLengthFromHeaders(res.headers);
      let contentDisposition = res.headers.get('content-disposition');
      let htmlSnippet = '';

      // Jika HEAD sukses dan mengembalikan text/html, lakukan GET ringan max 16 KB untuk memeriksa halaman (tanpa unduh file biner)
      if (
        res.ok &&
        contentType &&
        contentType.toLowerCase().includes('text/html') &&
        res.body === null
      ) {
        try {
          const getRes = await fetch(check.url.toString(), {
            method: 'GET',
            redirect: 'manual',
            headers: {
              'User-Agent': 'Trove-LinkInspector/1.0',
              Accept: 'text/html,*/*;q=0.8',
              Range: 'bytes=0-16383',
            },
            signal: AbortSignal.timeout(4500),
          });
          contentType = getRes.headers.get('content-type') || contentType;
          contentLength = parseContentLengthFromHeaders(getRes.headers) ?? contentLength;
          contentDisposition = getRes.headers.get('content-disposition') || contentDisposition;
          htmlSnippet = await readSmallTextBody(getRes, 16384);
        } catch {
          // fallback: tetap gunakan hasil HEAD
        }
      } else if (contentType && contentType.toLowerCase().includes('text/html')) {
        htmlSnippet = await readSmallTextBody(res, 16384);
      } else if (res.body) {
        await res.body.cancel().catch(() => {});
      }

      return {
        finalUrl: check.url.toString(),
        redirectChain,
        httpStatus: res.status,
        contentType,
        contentLength,
        contentDisposition,
        htmlSnippet,
        blockedByPrivateNetwork: false,
        privateNetworkReason: null,
        errorMessage: null,
      };
    } catch (err: unknown) {
      return {
        finalUrl: currentUrl === initialUrl ? null : currentUrl,
        redirectChain,
        httpStatus: null,
        contentType: null,
        contentLength: null,
        contentDisposition: null,
        htmlSnippet: '',
        blockedByPrivateNetwork: false,
        privateNetworkReason: null,
        errorMessage: err instanceof Error ? err.message : 'Gagal memeriksa tujuan link.',
      };
    }
  }

  return {
    finalUrl: currentUrl,
    redirectChain,
    httpStatus: null,
    contentType: null,
    contentLength: null,
    contentDisposition: null,
    htmlSnippet: '',
    blockedByPrivateNetwork: false,
    privateNetworkReason: null,
    errorMessage: 'Melebihi batas maksimal 5 kali redirect.',
  };
}

async function readSmallTextBody(res: globalThis.Response, maxBytes: number): Promise<string> {
  if (!res.body) return '';
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let received = 0;
  try {
    while (received < maxBytes) {
      const { done, value } = await reader.read();
      if (done || !value) break;
      const slice = received + value.byteLength > maxBytes
        ? value.subarray(0, maxBytes - received)
        : value;
      chunks.push(slice);
      received += slice.byteLength;
      if (received >= maxBytes) break;
    }
  } finally {
    await reader.cancel().catch(() => {});
  }
  const merged = new Uint8Array(received);
  let offset = 0;
  for (const c of chunks) {
    merged.set(c, offset);
    offset += c.byteLength;
  }
  return new TextDecoder('utf-8', { fatal: false }).decode(merged);
}

export async function defaultOriginalLinkInspect(initialUrl: string): Promise<ProbeResult> {
  const check = await validatePublicHttpUrl(initialUrl);
  if (!check.ok) {
    return {
      finalUrl: null,
      redirectChain: [],
      httpStatus: null,
      contentType: null,
      contentLength: null,
      contentDisposition: null,
      htmlSnippet: '',
      blockedByPrivateNetwork: check.privateNetwork,
      privateNetworkReason: check.privateNetwork ? check.reason : null,
      errorMessage: check.reason,
    };
  }

  const hostInfo = detectPlatformByHost(check.url.hostname, check.url.toString());
  const { ext } = extractFileExtensionFromUrlOrDisposition(check.url.toString(), null);
  const looksDirectFile = Boolean(
    ext &&
    DIRECT_FILE_EXTS.has(ext) &&
    hostInfo.kind !== 'shortener' &&
    hostInfo.kind !== 'file_hosting'
  );

  // Hanya periksa header HEAD jika URL asli memang mengarah langsung ke ekstensi file biner/arsip.
  // Shortlink / file hosting tidak diikuti atau di-bypass: kembalikan link asli apa adanya.
  if (looksDirectFile) {
    try {
      const res = await fetch(check.url.toString(), {
        method: 'HEAD',
        redirect: 'manual',
        headers: {
          'User-Agent': 'Trove-LinkInspector/1.0',
          Accept: '*/*',
        },
        signal: AbortSignal.timeout(3500),
      });
      if (res.body) await res.body.cancel().catch(() => {});
      return {
        finalUrl: check.url.toString(),
        redirectChain: [],
        httpStatus: res.status,
        contentType: res.headers.get('content-type'),
        contentLength: parseContentLengthFromHeaders(res.headers),
        contentDisposition: res.headers.get('content-disposition'),
        htmlSnippet: '',
        blockedByPrivateNetwork: false,
        privateNetworkReason: null,
        errorMessage: null,
      };
    } catch {
      // Tetap kembalikan link asli dengan aman
    }
  }

  return {
    finalUrl: check.url.toString(),
    redirectChain: [],
    httpStatus: null,
    contentType: null,
    contentLength: null,
    contentDisposition: null,
    htmlSnippet: '',
    blockedByPrivateNetwork: false,
    privateNetworkReason: null,
    errorMessage: null,
  };
}

export function classifyAndAssessLink(
  candidate: ExtractedUrlCandidate,
  probe: ProbeResult,
  index: number
): AnalyzedDownloadLink {
  const origParsed = new URL(candidate.originalUrl);
  const origHostInfo = detectPlatformByHost(origParsed.hostname, candidate.originalUrl);

  const effectiveUrl = probe.finalUrl || candidate.originalUrl;
  let effParsed = origParsed;
  try {
    effParsed = new URL(effectiveUrl);
  } catch {
    effParsed = origParsed;
  }

  const wasRedirected =
    Boolean(probe.finalUrl) &&
    probe.finalUrl !== candidate.originalUrl &&
    probe.redirectChain.length > 0;

  if (probe.blockedByPrivateNetwork) {
    return {
      id: `link-${index + 1}`,
      originalUrl: candidate.originalUrl,
      resolvedUrl: null,
      wasRedirected: false,
      redirectChain: probe.redirectChain,
      category: 'unknown',
      categoryLabel: CATEGORY_LABELS.unknown,
      platformName: origHostInfo.platformName,
      foundIn: candidate.foundIn,
      sourceLocationLabel: candidate.sourceLocationLabel,
      sources: candidate.sources,
      verificationStatus: 'blocked_private_network',
      verificationLabel: 'Diblokir (Jaringan Internal/Private)',
      httpStatus: probe.httpStatus,
      contentType: probe.contentType,
      contentLength: null,
      isDownloadableDirect: false,
      fileName: null,
      fileType: null,
      isUnverifiedFile: true,
      securityLevel: 'blocked',
      securityLabel: 'Diblokir oleh Validasi Keamanan',
      securityNote:
        probe.privateNetworkReason || 'Link mengarah ke alamat internal/private network dan tidak diikuti.',
      blockedByGate: false,
      blockedByPrivateNetwork: true,
      gateReason: probe.privateNetworkReason,
    };
  }

  const effHostInfo = detectPlatformByHost(effParsed.hostname, effectiveUrl);
  const gateReason = probe.htmlSnippet
    ? detectGateInHtmlOrUrl(effectiveUrl, probe.htmlSnippet)
    : null;
  const { fileName, ext } = extractFileExtensionFromUrlOrDisposition(
    effectiveUrl,
    probe.contentDisposition
  );
  const ctLower = (probe.contentType || '').toLowerCase();
  const dispLower = (probe.contentDisposition || '').toLowerCase();

  const isBinaryOrAttachment =
    dispLower.includes('attachment') ||
    (Boolean(ctLower) &&
      !ctLower.includes('text/html') &&
      !ctLower.includes('application/xhtml') &&
      (ctLower.includes('application/zip') ||
        ctLower.includes('application/x-zip') ||
        ctLower.includes('application/x-rar') ||
        ctLower.includes('application/x-7z') ||
        ctLower.includes('application/octet-stream') ||
        ctLower.includes('application/vnd.android.package-archive') ||
        ctLower.includes('application/x-msdownload') ||
        ctLower.includes('application/gzip')));

  const isKnownDirectExt = Boolean(ext && DIRECT_FILE_EXTS.has(ext));
  const isExeOrApk = Boolean(ext && EXECUTABLE_OR_APK_EXTS.has(ext));
  const isArchive = Boolean(ext && ARCHIVE_EXTS.has(ext));
  const fileTypeLabel = ext ? ext.toUpperCase() : isBinaryOrAttachment ? 'File Biner' : null;

  let category: LinkCategory = 'unknown';
  let verificationStatus: VerificationStatus = 'unverified';
  let verificationLabel = 'Link Asli dari Video (Tautan Eksternal)';
  let platformName =
    wasRedirected && effHostInfo.kind !== 'shortener'
      ? `${effHostInfo.platformName} (via ${origHostInfo.platformName})`
      : effHostInfo.platformName;

  if (gateReason) {
    category =
      origHostInfo.kind !== 'shortener' && effHostInfo.kind !== 'shortener'
        ? effHostInfo.kind === 'file_hosting'
          ? 'file_hosting'
          : 'unknown'
        : 'short_url';
    verificationStatus = 'blocked_gate';
    verificationLabel = 'Access Restricted — Halaman CAPTCHA / Login / Iklan';
  } else if (effHostInfo.kind === 'shortener') {
    category = 'short_url';
    verificationStatus = 'short_url_unresolved';
    verificationLabel = 'Link Asli dari Video (Shortlink Eksternal)';
  } else if (
    (isBinaryOrAttachment || (isKnownDirectExt && probe.httpStatus !== null && probe.httpStatus >= 200 && probe.httpStatus < 400 && !ctLower.includes('text/html'))) &&
    effHostInfo.kind !== 'file_hosting'
  ) {
    category = 'direct_download';
    verificationStatus = 'verified_direct_download';
    verificationLabel = 'Terverifikasi Direct Download (Keamanan file belum diverifikasi)';
    if (effHostInfo.kind === 'unknown') {
      platformName = effParsed.hostname.replace(/^www\./, '');
    }
  } else if (effHostInfo.kind === 'file_hosting') {
    category = 'file_hosting';
    verificationStatus = 'verified_file_hosting';
    verificationLabel = 'Link Asli dari Video (Halaman File Hosting)';
  } else if (effHostInfo.kind === 'repository') {
    category = 'repository';
    verificationStatus = 'verified_repository';
    verificationLabel = 'Link Asli dari Video (Repository / Sumber Kode)';
  } else if (effHostInfo.kind === 'telegram') {
    category = 'telegram';
    verificationStatus = 'verified_telegram';
    verificationLabel = 'Link Asli dari Video (Tautan Telegram)';
  } else if (effHostInfo.kind === 'tutorial') {
    category = 'tutorial';
    verificationStatus = 'verified_tutorial';
    verificationLabel = 'Halaman Tutorial / Informasi (Bukan Download Langsung)';
  } else if (
    probe.httpStatus &&
    probe.httpStatus >= 200 &&
    probe.httpStatus < 400 &&
    ctLower.includes('text/html') &&
    /\b(tutorial|cara pasang|guide|panduan|blog|artikel|how to)\b/i.test(
      `${candidate.sources.map((s) => s.contextSnippet).join(' ')} ${probe.htmlSnippet}`
    )
  ) {
    category = 'tutorial';
    verificationStatus = 'verified_tutorial';
    verificationLabel = 'Halaman Tutorial / Informasi (Bukan Download Langsung)';
  } else {
    category = 'unknown';
    verificationStatus = 'unverified';
    verificationLabel = probe.errorMessage
      ? `Link Asli dari Video (${probe.errorMessage})`
      : 'Link Asli dari Video (Tautan Eksternal)';
  }

  // Keamanan file & pesan peringatan yang jujur
  let isUnverifiedFile = false;
  let securityLevel: 'caution' | 'blocked' | 'info' = 'info';
  let securityLabel = 'Tautan Asli dari Video';
  let securityNote =
    'Menampilkan link asli dari deskripsi/komentar video tanpa bypass perantara. Periksa sumber sebelum mengunduh.';

  if (isExeOrApk) {
    isUnverifiedFile = true;
    securityLevel = 'caution';
    securityLabel = `File ${ext?.toUpperCase()} (Executable/APK) — Belum Diverifikasi`;
    securityNote =
      'Peringatan: File APK atau executable berisiko tinggi dan status keamanannya belum diverifikasi.';
  } else if (isArchive) {
    isUnverifiedFile = true;
    securityLevel = 'caution';
    securityLabel = `File Arsip (.${ext}) — Belum Diverifikasi`;
    securityNote =
      'File arsip belum diverifikasi keamanannya. Periksa isi arsip sebelum mengekstrak.';
  } else if (category === 'file_hosting') {
    isUnverifiedFile = true;
    securityLevel = 'caution';
    securityLabel = `${effHostInfo.platformName} — Link Asli Video`;
    securityNote =
      'Link asli dari video menuju halaman file hosting eksternal. Buka langsung lewat tombol Buka Link Asli.';
  } else if (category === 'direct_download') {
    isUnverifiedFile = true;
    securityLevel = 'caution';
    securityLabel = 'Direct Download — Keamanan File Belum Diverifikasi';
    securityNote =
      'Endpoint terdeteksi sebagai file unduhan langsung, namun keamanan isi file belum diverifikasi.';
  } else if (gateReason) {
    isUnverifiedFile = true;
    securityLevel = 'caution';
    securityLabel = 'Access Restricted — Halaman Pembatasan / Verifikasi';
    securityNote = gateReason;
  } else if (category === 'short_url') {
    isUnverifiedFile = false;
    securityLevel = 'info';
    securityLabel = `${effHostInfo.platformName} — Shortlink Asli Video`;
    securityNote =
      'Tautan asli langsung dari video (tidak di-bypass otomatis). Buka langsung melalui browser.';
  } else if (category === 'unknown') {
    isUnverifiedFile = false;
    securityLevel = 'info';
    securityLabel = 'Link Asli dari Video';
    securityNote =
      'Tautan eksternal langsung dari deskripsi/komentar video. Pastikan keamanan halaman tujuan saat membukanya.';
  }

  const isDownloadableDirect =
    category === 'direct_download' &&
    !gateReason &&
    probe.httpStatus !== null &&
    probe.httpStatus >= 200 &&
    probe.httpStatus < 400 &&
    !ctLower.includes('text/html');

  return {
    id: `link-${index + 1}`,
    originalUrl: candidate.originalUrl,
    resolvedUrl: probe.finalUrl,
    wasRedirected,
    redirectChain: probe.redirectChain,
    category,
    categoryLabel: CATEGORY_LABELS[category],
    platformName,
    foundIn: candidate.foundIn,
    sourceLocationLabel: candidate.sourceLocationLabel,
    sources: candidate.sources,
    verificationStatus,
    verificationLabel,
    httpStatus: probe.httpStatus,
    contentType: probe.contentType,
    contentLength: probe.contentLength,
    isDownloadableDirect,
    fileName,
    fileType: fileTypeLabel,
    isUnverifiedFile,
    securityLevel,
    securityLabel,
    securityNote,
    blockedByGate: Boolean(gateReason),
    blockedByPrivateNetwork: false,
    gateReason,
  };
}

const STANDARD_REPLACE_TIERS: Array<{ canonical: string; regex: RegExp }> = [
  {
    canonical: 'Replace Default',
    regex: /\b(?:rep(?:lace)?(?:\s+skin)?\s+(?:default|no\s*skin|normal|ori|original|polos)|timpa\s+(?:skin\s+)?default|skin\s+default\s+to|default\s*(?:to|->|ke)\s*[a-z])/i,
  },
  {
    canonical: 'Replace Basic',
    regex: /\b(?:rep(?:lace)?(?:\s+skin)?\s+basic|timpa\s+(?:skin\s+)?basic|basic\s*(?:to|->|ke)\s*[a-z])/i,
  },
  {
    canonical: 'Replace Elite',
    regex: /\b(?:rep(?:lace)?(?:\s+skin)?\s+elite|timpa\s+(?:skin\s+)?elite|elite\s*(?:to|->|ke)\s*[a-z])/i,
  },
  {
    canonical: 'Replace Special',
    regex: /\b(?:rep(?:lace)?(?:\s+skin)?\s+(?:special|spesial)|timpa\s+(?:skin\s+)?(?:special|spesial)|(?:special|spesial)\s*(?:to|->|ke)\s*[a-z])/i,
  },
  {
    canonical: 'Replace Epic',
    regex: /\b(?:rep(?:lace)?(?:\s+skin)?\s+epic|timpa\s+(?:skin\s+)?epic|epic\s*(?:to|->|ke)\s*[a-z])/i,
  },
  {
    canonical: 'Replace Collector',
    regex: /\b(?:rep(?:lace)?(?:\s+skin)?\s+collector|timpa\s+(?:skin\s+)?collector|collector\s*(?:to|->|ke)\s*[a-z])/i,
  },
  {
    canonical: 'Replace Legend',
    regex: /\b(?:rep(?:lace)?(?:\s+skin)?\s+legend|timpa\s+(?:skin\s+)?legend|legend\s*(?:to|->|ke)\s*[a-z])/i,
  },
  {
    canonical: 'Replace Season',
    regex: /\b(?:rep(?:lace)?(?:\s+skin)?\s+(?:season|s\d{2})|timpa\s+(?:skin\s+)?season|season\s*(?:to|->|ke)\s*[a-z])/i,
  },
  {
    canonical: 'Replace Starlight',
    regex: /\b(?:rep(?:lace)?(?:\s+skin)?\s+(?:starlight|star)|timpa\s+(?:skin\s+)?starlight|starlight\s*(?:to|->|ke)\s*[a-z])/i,
  },
];

const NAMED_REPLACE_SERIES = [
  'Zodiac',
  'Lightborn',
  'Venom',
  'S.A.B.E.R',
  'KOF',
  'Aspirants',
  'Sanrio',
  'Jujutsu Kaisen',
  'Transformers',
  'Exorcist',
  'Mistbenders',
  'Neobeast',
  'Zenith',
  'Abyss',
  'Dragon Tamer',
  'Blazing',
  'Luckybox',
  'Allstar',
  'Annual Starlight',
  'MSC',
  'M1',
  'M2',
  'M3',
  'M4',
  'M5',
  'M6',
  'Valentine',
  'Summer',
  'Painted',
];

function extractCustomReplaceNames(text: string): string[] {
  const found = new Set<string>();
  const escapedSeries = NAMED_REPLACE_SERIES.map((s) =>
    s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  ).join('|');
  const seriesRegex = new RegExp(
    `\\b(?:rep(?:lace)?(?:\\s+skin)?|timpa(?:\\s+skin)?)\\s+(${escapedSeries})\\b`,
    'gi'
  );
  let m: RegExpExecArray | null;
  while ((m = seriesRegex.exec(text)) !== null) {
    const label = m[1].trim();
    if (label) found.add(`Replace ${label}`);
  }

  // Tangkap daftar berurutan setelah kata "replace/rep/timpa", misal "Replace Default, Basic, Elite, Special"
  const inlineListRegex =
    /\b(?:rep(?:lace)?(?:\s+skin)?|timpa(?:\s+skin)?)\s*[:=\-]?\s*([a-z0-9\s.,/&+\-]+?)(?=$|[\n|()[\]]|\b(?:full\s*eff|no\s*pw|no\s*password|patch|file|link|download|mlbb|mobile\s*legends)\b)/gi;
  while ((m = inlineListRegex.exec(text)) !== null) {
    const segment = m[1].trim();
    const parts = segment
      .split(/\s*(?:,|\/|&|\+|\bdan\b)\s*/i)
      .map((p) => p.trim())
      .filter(Boolean);
    if (parts.length < 2) continue;
    for (const part of parts) {
      const matchedStandard = STANDARD_REPLACE_TIERS.find((t) =>
        t.regex.test(`replace ${part}`)
      );
      if (matchedStandard) {
        found.add(matchedStandard.canonical);
        continue;
      }
      const matchedSeries = NAMED_REPLACE_SERIES.find(
        (s) => s.toLowerCase() === part.toLowerCase()
      );
      if (matchedSeries) {
        found.add(`Replace ${matchedSeries}`);
      }
    }
  }

  // Tangkap pola terstruktur seperti "Replace : Cyber Spectre" atau "Replace Skin : Shadow"
  const explicitLineRegex =
    /(?:^|\n)\s*(?:target\s+)?replace(?:\s+skin)?\s*[:=\-]\s*([^\n|]{2,48})/gi;
  while ((m = explicitLineRegex.exec(text)) !== null) {
    const rawSeg = m[1].trim();
    const parts = rawSeg.split(/[,/&]+/).map((p) => p.trim()).filter(Boolean);
    for (const part of parts) {
      if (part.length < 2 || part.length > 36) continue;
      if (/^(https?:|www\.|link|download|pw|password|no\s*pw)/i.test(part)) continue;
      const matchedStandard = STANDARD_REPLACE_TIERS.find((t) =>
        t.regex.test(`replace ${part}`)
      );
      if (matchedStandard) {
        found.add(matchedStandard.canonical);
      } else {
        const cleanTitle = part.replace(/^replace\s+/i, '').trim();
        if (cleanTitle) {
          found.add(`Replace ${cleanTitle}`);
        }
      }
    }
  }

  return Array.from(found);
}

function extractEffectsAndFeatures(
  title: string,
  description: string,
  creatorCommentsText: string
): string {
  const combined = `${title}\n${description}\n${creatorCommentsText}`;
  const featureSignals: Array<{ label: string; regex: RegExp }> = [
    { label: 'Full Effect / Efek Skill', regex: /\b(full\s*eff?e[ck]t?|full\s*efek|efek\s*skill)\b/i },
    { label: 'Efek Recall', regex: /\b(recall\s*eff?e[ck]t?|custom\s*recall|include\s*recall)\b/i },
    { label: 'Efek Spawn', regex: /\b(spawn\s*eff?e[ck]t?|custom\s*spawn)\b/i },
    { label: 'Voice / Sound Skin', regex: /\b(full\s*voice|voice\s*over|custom\s*sound|audio\s*skin)\b/i },
    { label: 'Remodel / Animasi', regex: /\b(remodel|animasi|entrance|intro)\b/i },
    { label: 'Icon / Avatar Skill', regex: /\b(icon\s*skill|avatar|loading\s*screen|border)\b/i },
    { label: 'Tanpa Password (No PW)', regex: /\b(no\s*pw|no\s*password|tanpa\s*password)\b/i },
    { label: 'Memakai Password (Cek Sumber)', regex: /\b(pw\s*[:=]|password\s*[:=]|pw\s+di\s+video|ada\s+password)\b/i },
    { label: 'Backup / Restore File', regex: /\b(backup|restore|file\s*ori)\b/i },
    { label: 'Klaim Support Patch Terbaru', regex: /\b(patch\s*terbaru|new\s*patch|work\s*all\s*device|no\s*bug|smooth)\b/i },
  ];

  const matched = featureSignals
    .filter((sig) => sig.regex.test(combined))
    .map((sig) => sig.label);

  // Cari juga baris "Fitur:" atau "Efek:" atau "Keterangan:" eksplisit dari deskripsi
  const explicitFeatureLine = description.match(
    /(?:^|\n)\s*(?:fitur|feature|efek|effect|note|catatan)\s*[:=\-]\s*([^\n]{3,100})/i
  );
  if (explicitFeatureLine?.[1]) {
    const cleanLine = explicitFeatureLine[1].trim();
    if (cleanLine && !matched.some((m) => m.toLowerCase() === cleanLine.toLowerCase())) {
      matched.unshift(cleanLine);
    }
  }

  return matched.length > 0 ? matched.slice(0, 6).join(' · ') : 'Belum diketahui';
}

function inferFileTypeSummary(
  links: AnalyzedDownloadLink[],
  combinedText: string
): string {
  const fromLinks = Array.from(
    new Set(
      links
        .map((l) => l.fileType)
        .filter((ft): ft is string => Boolean(ft && ft.trim()))
    )
  );
  if (fromLinks.length > 0) {
    return fromLinks.join(', ');
  }

  const textTypes: string[] = [];
  if (/\b(\.zip|format\s+zip|file\s+zip)\b/i.test(combinedText)) textTypes.push('ZIP');
  if (/\b(\.rar|format\s+rar|file\s+rar)\b/i.test(combinedText)) textTypes.push('RAR');
  if (/\b(\.7z|7zip)\b/i.test(combinedText)) textTypes.push('7Z');
  if (/\b(\.apk|file\s+apk)\b/i.test(combinedText)) textTypes.push('APK');
  if (/\b(\.unity3d|unity3d|assets|uasset)\b/i.test(combinedText)) textTypes.push('Asset Unity3D');

  return textTypes.length > 0 ? textTypes.join(', ') : 'Belum diketahui';
}

export function analyzeReplaceInformation(
  input: AnalyzeVideoInput,
  analyzedLinks: AnalyzedDownloadLink[]
): {
  entries: ReplaceInfoEntry[];
  detectedHeroAndSkin: string;
  detectedFileType: string;
  detectedFeatures: string;
} {
  const title = input.title || '';
  const description = input.description || '';
  const tagsText = Array.isArray(input.tags) ? input.tags.join(', ') : '';
  const creatorComments = input.comments
    .filter((c) => c.isCreatorComment)
    .map((c) => c.text)
    .join('\n');
  const otherComments = input.comments
    .filter((c) => !c.isCreatorComment)
    .map((c) => c.text)
    .join('\n');

  const allText = `${title}\n${description}\n${tagsText}\n${creatorComments}\n${otherComments}`;

  const explicitCreatorText = `${title}\n${description}\n${creatorComments}`;
  const heroExplicitRegex = input.contextHero
    ? new RegExp(`\\b${input.contextHero.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i')
    : null;
  const heroExplicit = Boolean(heroExplicitRegex && heroExplicitRegex.test(explicitCreatorText));
  const heroInTagsOrOther = Boolean(
    !heroExplicit && heroExplicitRegex && heroExplicitRegex.test(`${tagsText}\n${otherComments}`)
  );

  const skinExplicit = Boolean(
    input.contextSkin &&
    explicitCreatorText.toLowerCase().includes(input.contextSkin.toLowerCase())
  );
  const skinInTagsOrOther = Boolean(
    !skinExplicit &&
    input.contextSkin &&
    `${tagsText}\n${otherComments}`.toLowerCase().includes(input.contextSkin.toLowerCase())
  );

  const heroName =
    heroExplicit || heroInTagsOrOther ? String(input.contextHero || '') : 'Belum diketahui';
  const heroStatus: ReplaceCertaintyStatus = heroExplicit
    ? 'Explicitly Mentioned'
    : heroInTagsOrOther
    ? 'Inferred'
    : 'Unknown';

  const skinName =
    skinExplicit || skinInTagsOrOther ? String(input.contextSkin || '') : 'Belum diketahui';
  const skinStatus: ReplaceCertaintyStatus = skinExplicit
    ? 'Explicitly Mentioned'
    : skinInTagsOrOther
    ? 'Inferred'
    : 'Unknown';

  let detectedHeroAndSkin = 'Belum diketahui';
  if (heroName !== 'Belum diketahui' && skinName !== 'Belum diketahui') {
    detectedHeroAndSkin = `${heroName} — ${skinName}`;
  } else if (heroName !== 'Belum diketahui') {
    detectedHeroAndSkin = `${heroName} (Skin: Belum diketahui dari teks)`;
  } else if (skinName !== 'Belum diketahui') {
    detectedHeroAndSkin = skinName;
  }

  const detectedFileType = inferFileTypeSummary(analyzedLinks, allText);
  const detectedFeatures = extractEffectsAndFeatures(title, description, creatorComments);

  const captureEvidenceSnippet = (text: string, regexOrTerm: RegExp | string): string => {
    if (!text) return '';
    let idx = -1;
    let len = 0;
    if (typeof regexOrTerm === 'string') {
      idx = text.toLowerCase().indexOf(regexOrTerm.toLowerCase());
      len = regexOrTerm.length;
    } else {
      const copy = new RegExp(regexOrTerm.source, regexOrTerm.flags.replace('g', ''));
      const m = copy.exec(text);
      if (m) {
        idx = m.index;
        len = m[0].length;
      }
    }
    if (idx < 0) return '';
    const start = Math.max(0, idx - 45);
    const end = Math.min(text.length, idx + len + 65);
    return text.slice(start, end).replace(/\s+/g, ' ').trim();
  };

  // Kumpulkan target replace & original evidence
  const targetDataMap = new Map<
    string,
    {
      sources: Set<string>;
      isExplicitSource: boolean;
      evidence: ReplaceEvidence[];
    }
  >();

  const addTargetHit = (
    targetName: string,
    sourceBucket: string,
    isExplicitBucket: boolean,
    snippet: string,
    authorName?: string
  ) => {
    let rec = targetDataMap.get(targetName);
    if (!rec) {
      rec = { sources: new Set<string>(), isExplicitSource: false, evidence: [] };
      targetDataMap.set(targetName, rec);
    }
    rec.sources.add(sourceBucket);
    if (isExplicitBucket) rec.isExplicitSource = true;
    if (snippet && !rec.evidence.some((e) => e.snippet === snippet && e.source === sourceBucket)) {
      rec.evidence.push({ snippet, source: sourceBucket, authorName });
    }
  };

  const buckets: Array<{ label: string; text: string; isExplicit: boolean }> = [
    { label: 'Judul Video', text: title, isExplicit: true },
    { label: 'Deskripsi Video', text: description, isExplicit: true },
    { label: 'Tag Video', text: tagsText, isExplicit: false },
    { label: 'Komentar Kreator', text: creatorComments, isExplicit: true },
    { label: 'Komentar', text: otherComments, isExplicit: false },
  ];

  for (const bucket of buckets) {
    if (!bucket.text.trim()) continue;
    for (const tier of STANDARD_REPLACE_TIERS) {
      if (tier.regex.test(bucket.text)) {
        addTargetHit(
          tier.canonical,
          bucket.label,
          bucket.isExplicit,
          captureEvidenceSnippet(bucket.text, tier.regex)
        );
      }
    }
    for (const customName of extractCustomReplaceNames(bucket.text)) {
      const term = customName.replace(/^Replace\s+/i, '');
      addTargetHit(
        customName,
        bucket.label,
        bucket.isExplicit,
        captureEvidenceSnippet(bucket.text, term || customName)
      );
    }
  }

  // Tangkap indikasi "Other" bila menyebut kata "replace" atau "timpa" namun bukan tier baku
  if (targetDataMap.size === 0) {
    for (const bucket of buckets) {
      if (!bucket.text.trim()) continue;
      if (/\b(replace|timpa)\b/i.test(bucket.text)) {
        addTargetHit(
          'Other',
          bucket.label,
          bucket.isExplicit,
          captureEvidenceSnippet(bucket.text, /\b(replace|timpa)\b/i)
        );
      }
    }
  }

  if (targetDataMap.size === 0) {
    return {
      entries: [
        {
          targetName: 'Belum diketahui',
          heroName,
          heroStatus,
          skinName,
          skinStatus,
          heroAndSkin: detectedHeroAndSkin,
          fileType: detectedFileType,
          effectsAndFeatures: detectedFeatures,
          sourceInfo: 'Tidak disebutkan pada judul, deskripsi, tag, maupun komentar yang dapat diakses',
          certainty: 'Belum diketahui',
          certaintyStatus: 'Unknown',
          confidence: 'Rendah',
          evidence: [],
        },
      ],
      detectedHeroAndSkin,
      detectedFileType,
      detectedFeatures,
    };
  }

  const linkFileNames = analyzedLinks
    .map((l) => `${l.fileName || ''} ${l.originalUrl} ${l.resolvedUrl || ''}`.toLowerCase())
    .join(' ');

  const entries: ReplaceInfoEntry[] = Array.from(targetDataMap.entries()).map(
    ([targetName, info]) => {
      const sourceList = Array.from(info.sources);
      const shortKey = targetName.replace(/^Replace\s+/i, '').toLowerCase();
      const corroboratedInLink = Boolean(
        shortKey && shortKey !== 'other' && linkFileNames.includes(shortKey)
      );

      // Jangan pernah menggabungkan Inferred dengan Explicitly Mentioned
      const isExplicit = info.isExplicitSource && targetName !== 'Other';
      const certaintyStatus: ReplaceCertaintyStatus = isExplicit
        ? 'Explicitly Mentioned'
        : 'Inferred';
      const certainty: ReplaceCertainty = isExplicit ? 'Terverifikasi' : 'Disebutkan sumber';
      const confidence: 'Tinggi' | 'Sedang' | 'Rendah' =
        isExplicit && (info.sources.size >= 2 || corroboratedInLink)
          ? 'Tinggi'
          : isExplicit
          ? 'Sedang'
          : 'Rendah';

      return {
        targetName,
        heroName,
        heroStatus,
        skinName,
        skinStatus,
        heroAndSkin: detectedHeroAndSkin,
        fileType: detectedFileType,
        effectsAndFeatures: detectedFeatures,
        sourceInfo: corroboratedInLink
          ? `${sourceList.join(', ')} + Nama File/Link`
          : sourceList.join(', '),
        certainty,
        certaintyStatus,
        confidence,
        evidence: info.evidence.slice(0, 4),
      };
    }
  );

  return {
    entries,
    detectedHeroAndSkin,
    detectedFileType,
    detectedFeatures,
  };
}

const SHORT_TIER_LINE_SIGNALS: Array<{ canonical: string; regex: RegExp }> = [
  {
    canonical: 'Replace Default',
    regex: /\b(?:default|no\s*skin|normal|ori(?:ginal)?\s*skin|skin\s*polos|polos)\b/i,
  },
  { canonical: 'Replace Basic', regex: /\bbasic\b/i },
  { canonical: 'Replace Elite', regex: /\belite\b/i },
  { canonical: 'Replace Special', regex: /\b(?:special|spesial)\b/i },
  { canonical: 'Replace Epic', regex: /\bepic\b/i },
  { canonical: 'Replace Collector', regex: /\bcollector\b/i },
  { canonical: 'Replace Legend', regex: /\blegend\b/i },
  { canonical: 'Replace Starlight', regex: /\bstarlight\b/i },
  { canonical: 'Replace Season', regex: /\b(?:season|s\d{2})\b/i },
];

function extractTargetsFromLinkText(rawText: string, allowShortLabels: boolean): string[] {
  if (!rawText || !rawText.trim()) return [];
  const normalized = rawText
    .replace(/[_/|]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const found = new Set<string>();
  for (const tier of STANDARD_REPLACE_TIERS) {
    if (tier.regex.test(normalized)) {
      found.add(tier.canonical);
    }
  }
  for (const customName of extractCustomReplaceNames(normalized)) {
    found.add(customName);
  }

  // Tangkap singkatan/label baris seperti "Basic:", "No Skin:", "Default ->", atau nama file "rep_basic.zip"
  if (allowShortLabels) {
    const tokenNorm = normalized.replace(/[-.]+/g, ' ');
    const hasBackup = /\b(?:backup|restore|file\s*ori(?:ginal)?|unmod)\b/i.test(tokenNorm);
    if (hasBackup && found.size === 0) {
      found.add('File Backup / Restore Original');
    }
    for (const sig of SHORT_TIER_LINE_SIGNALS) {
      if (sig.regex.test(tokenNorm)) {
        found.add(sig.canonical);
      }
    }
  }

  return Array.from(found);
}

function resolveLinkReplaceInfo(
  link: AnalyzedDownloadLink,
  videoReplaceEntries: ReplaceInfoEntry[]
): LinkReplaceInfo {
  // 1. Cek sumber eksplisit pada baris link (Deskripsi / Komentar Kreator lebih diprioritaskan)
  const sortedSources = [...(link.sources || [])].sort((a, b) => {
    const score = (s: LinkSourceOccurrence) =>
      s.location === 'description' ? 3 : s.isCreatorComment ? 2 : 1;
    return score(b) - score(a);
  });

  for (const src of sortedSources) {
    const lineText = (src.lineContext || '').trim();
    if (!lineText) continue;
    const targets = extractTargetsFromLinkText(lineText, true);
    if (targets.length > 0) {
      const isExplicitSource = src.location === 'description' || Boolean(src.isCreatorComment);
      return {
        targets,
        summaryText: targets.join(' / '),
        certaintyStatus: isExplicitSource ? 'Explicitly Mentioned' : 'Inferred',
        sourceNote:
          src.location === 'description'
            ? 'Disebutkan langsung pada baris link di deskripsi'
            : src.isCreatorComment
              ? 'Disebutkan langsung pada baris link komentar kreator'
              : `Disebutkan pada komentar (${src.authorName || 'penanggap'})`,
        evidenceSnippet: lineText,
      };
    }
  }

  // 2. Cek nama file (Content-Disposition / filename) atau segmen path URL
  const fileAndUrlText = [link.fileName || '', link.resolvedUrl || '', link.originalUrl || '']
    .join(' ')
    .replace(/https?:\/\/[^/]+/gi, ' ');
  const fileTargets = extractTargetsFromLinkText(fileAndUrlText, true);
  if (fileTargets.length > 0) {
    return {
      targets: fileTargets,
      summaryText: fileTargets.join(' / '),
      certaintyStatus: link.fileName ? 'Explicitly Mentioned' : 'Inferred',
      sourceNote: link.fileName
        ? `Terbaca dari nama file (${link.fileName})`
        : 'Terbaca dari struktur nama URL tujuan',
      evidenceSnippet: link.fileName || link.resolvedUrl || link.originalUrl,
    };
  }

  // 3. Fallback ke hasil replace utama video (jujur menyatakan jika video punya >1 opsi replace)
  const knownVideoEntries = videoReplaceEntries.filter(
    (e) => e.certaintyStatus !== 'Unknown' && e.targetName && e.targetName !== 'Belum diketahui'
  );
  if (knownVideoEntries.length === 1) {
    const only = knownVideoEntries[0];
    return {
      targets: [only.targetName],
      summaryText: only.targetName,
      certaintyStatus: only.certaintyStatus,
      sourceNote: `Mengikuti keterangan replace utama video (${only.sourceInfo})`,
      evidenceSnippet: only.evidence?.[0]?.snippet || null,
    };
  }
  if (knownVideoEntries.length > 1) {
    const names = knownVideoEntries.map((e) => e.targetName);
    return {
      targets: names,
      summaryText: `${names.join(' / ')} (belum terpetakan per-link)`,
      certaintyStatus: 'Inferred',
      sourceNote:
        'Video mencantumkan beberapa target replace, namun baris link ini tidak menyebut mana yang spesifik',
      evidenceSnippet: null,
    };
  }

  return {
    targets: [],
    summaryText: 'Belum diketahui',
    certaintyStatus: 'Unknown',
    sourceNote: 'Tidak disebutkan keterangan replace pada baris link, nama file, maupun metadata video',
    evidenceSnippet: null,
  };
}

export async function analyzeVideoLinksAndReplace(
  input: AnalyzeVideoInput,
  probeFn: SafeProbeFn = defaultOriginalLinkInspect
): Promise<{
  links: AnalyzedDownloadLink[];
  replaceInfo: ReplaceInfoEntry[];
  detectedHeroAndSkin: string;
  detectedFileType: string;
  detectedFeatures: string;
}> {
  const candidates = extractRelevantUrlsFromSources({
    videoId: input.videoId,
    description: input.description,
    comments: input.comments,
    maxUrls: 15,
  });

  // Jalankan inspeksi URL secara paralel dengan batas aman (max 5 sekaligus)
  const links: AnalyzedDownloadLink[] = new Array(candidates.length);
  const CONCURRENCY = 5;
  let cursor = 0;

  async function worker(): Promise<void> {
    while (cursor < candidates.length) {
      const idx = cursor++;
      const candidate = candidates[idx];
      const probe = await probeFn(candidate.originalUrl);
      links[idx] = classifyAndAssessLink(candidate, probe, idx);
    }
  }

  const workerCount = Math.min(CONCURRENCY, Math.max(1, candidates.length));
  await Promise.all(Array.from({ length: workerCount }, () => worker()));

  const replaceAnalysis = analyzeReplaceInformation(input, links);

  for (const link of links) {
    link.replaceInfo = resolveLinkReplaceInfo(link, replaceAnalysis.entries);
  }

  return {
    links,
    replaceInfo: replaceAnalysis.entries,
    detectedHeroAndSkin: replaceAnalysis.detectedHeroAndSkin,
    detectedFileType: replaceAnalysis.detectedFileType,
    detectedFeatures: replaceAnalysis.detectedFeatures,
  };
}
