/**
 * Backend service module for Trove MLBB Coach (integrated inside Tools MI).
 * Dual public API adapters:
 *   1. MLBBDex (https://mlbbdex.com/api/v1) - primary source (Mobile Legends Wiki CC BY-SA)
 *   2. Rone Arena API (https://arena.fastapicloud.dev/api) - secondary comparison source
 *
 * Strictly zero mock/dummy items, stats, or fabricated winrates.
 */

export const MLBBDEX_BASE = 'https://mlbbdex.com/api/v1';
export const MLBBDEX_ASSET_ORIGIN = 'https://mlbbdex.com';
export const RONE_ARENA_BASE = 'https://arena.fastapicloud.dev/api';

export type SupportedRank = 'all' | 'epic' | 'legend' | 'mythic' | 'honor' | 'glory';
export type CoachPlaystyle =
  | 'balanced'
  | 'max_damage'
  | 'durable'
  | 'sustain'
  | 'anti_tank'
  | 'anti_burst';

export type BuildModeId =
  | 'standard'
  | 'anti_tank'
  | 'burst_damage'
  | 'anti_heal'
  | 'anti_crit_as'
  | 'anti_magic'
  | 'survival'
  | 'full_tank';

export type EnemyCharacteristicKey =
  | 'physical_dominant'
  | 'magic_dominant'
  | 'heavy_cc'
  | 'high_burst'
  | 'high_dps'
  | 'tanky_frontline'
  | 'high_healing'
  | 'heavy_shield'
  | 'high_crit'
  | 'high_attack_speed';

export interface SourceHealthInfo {
  name: string;
  status: 'ok' | 'rate_limited' | 'stale_cache' | 'error';
  message: string;
  lastSyncedAt: string | null;
  attribution?: string;
}

export interface NormalizedPatchInfo {
  version: string | null;
  title: string | null;
  date: string | null;
  link: string | null;
  liquipedia: string | null;
  advancedServerVersion?: string | null;
  recentPatches: Array<{
    version: string;
    title: string | null;
    date: string | null;
    link: string | null;
  }>;
  fetchedAt: string;
  lastUpdated: string;
  isStale: boolean;
  source: string;
  note: string;
}

export interface NormalizedHeroSummary {
  slug: string;
  name: string;
  title: string | null;
  roles: string[];
  lanes: string[];
  specialties: string[];
  release: number | null;
  ratings: {
    offense: number | null;
    durability: number | null;
    abilityEffects: number | null;
    difficulty: number | null;
  };
  imageIcon: string;
  imagePortrait: string;
  source: string;
}

export interface NormalizedHeroSkill {
  name: string;
  description: string;
  cooldown: string | null;
  cost: string | null;
  tags: string[];
}

export interface NormalizedHeroDetail extends NormalizedHeroSummary {
  resource: string | null;
  damageType: string | null;
  attackType: string | null;
  region: string | null;
  stats: Record<string, unknown> | null;
  skills: NormalizedHeroSkill[];
  skinsCount: number;
  fetchedAt: string;
  isStale: boolean;
  attribution: {
    name: string;
    url: string;
    license: string;
  };
}

export interface ItemClassificationTags {
  antiHeal: boolean;
  antiTank: boolean;
  percentHp: boolean;
  physicalPen: boolean;
  magicPen: boolean;
  antiCrit: boolean;
  antiAttackSpeed: boolean;
  antiBurst: boolean;
  magicDef: boolean;
  physDef: boolean;
  ccTenacity: boolean;
  sustain: boolean;
  burst: boolean;
  cdr: boolean;
  attackSpeed: boolean;
  crit: boolean;
  utilityRoam: boolean;
  hpBonus: boolean;
}

export interface NormalizedItem {
  slug: string;
  name: string;
  summary: string | null;
  category: string;
  price: number | null;
  bonus: string | null;
  unique: string | null;
  passive: string | null;
  active: string | null;
  recipe: string[];
  bestFor: string | null;
  image: string;
  isTier3: boolean;
  isBoot: boolean;
  isPotion: boolean;
  tags: ItemClassificationTags;
  source: string;
}

export interface NormalizedEmblem {
  slug: string;
  name: string;
  role: string;
  description: string | null;
  bestFor: string | null;
  image: string;
  source: string;
}

export interface NormalizedSpell {
  slug: string;
  name: string;
  description: string | null;
  cooldown: number | null;
  roles: string[];
  bestFor: string | null;
  image: string;
  source: string;
}

export interface NormalizedUsageBuild {
  lane: string;
  rank: SupportedRank;
  coreItems: string[];
  emblem: string;
  talents: string[];
  spell: string;
  winRate: number | null;
  pickRate: number | null;
  source: string;
}

export interface NormalizedCounterEntry {
  slug: string;
  name: string;
  imageIcon: string;
  advantage: number | null;
}

export interface NormalizedCounterSummary {
  rank: SupportedRank;
  winRate: number | null;
  strongAgainst: NormalizedCounterEntry[];
  weakAgainst: NormalizedCounterEntry[];
  source: string;
  fetchedAt: string;
  isStale: boolean;
}

export interface BuildSlotItem {
  order: number;
  slug: string;
  name: string;
  category: string;
  price: number | null;
  bonus: string | null;
  unique: string | null;
  passive: string | null;
  active: string | null;
  summary: string | null;
  image: string;
  reason: string;
  isCoreFromUsage: boolean;
}

export interface BuildModeResult {
  modeId: BuildModeId;
  modeLabel: string;
  modeDescription: string;
  totalGold: number;
  items: BuildSlotItem[];
  emblem: {
    slug: string;
    name: string;
    role: string;
    image: string;
    reason: string;
  } | null;
  talents: string[];
  spell: {
    slug: string;
    name: string;
    cooldown: number | null;
    image: string;
    reason: string;
  } | null;
  usageBasis: {
    lane: string;
    rank: SupportedRank;
    winRate: number | null;
    pickRate: number | null;
    source: string;
  } | null;
  roleNote: string | null;
}

export interface EnemyThreatMetrics {
  physicalDamage: number;
  magicDamage: number;
  burst: number;
  dps: number;
  crowdControl: number;
  highHpDefense: number;
  healingRegen: number;
  shield: number;
  criticalDamage: number;
  attackSpeed: number;
}

export interface EnemyHeroBreakdown {
  slug: string;
  name: string;
  imageIcon: string;
  roles: string[];
  damageType: string | null;
  dataStatus: 'complete' | 'partial' | 'fallback';
  missingFields: string[];
  threatReasons: string[];
  threatLevel: 'tinggi' | 'sedang' | 'rendah';
}

export interface EnemyCompositionAnalysis {
  enemyCount: number;
  dataCompleteness: 'complete' | 'partial' | 'manual_only' | 'empty';
  needsManualConfirmation: boolean;
  incompleteMessage: string | null;
  activeCharacteristics: EnemyCharacteristicKey[];
  metrics: EnemyThreatMetrics;
  dominantDamageProfile: 'Physical' | 'Magic' | 'Campuran' | 'Belum Diketahui';
  topThreats: Array<{
    key: string;
    label: string;
    severity: 'kritis' | 'tinggi' | 'sedang';
    detail: string;
  }>;
  heroes: EnemyHeroBreakdown[];
}

export interface SituationalReplacement {
  id: string;
  priority: 'kritis' | 'tinggi' | 'sedang';
  slotOrder: number;
  condition: string;
  beforeItem: BuildSlotItem;
  afterItem: BuildSlotItem;
  replacementEffect: string;
  benefitsAndTradeoffs: string;
  whenToBuy: string;
}

export interface CoachRecommendationResponse {
  success: true;
  hero: NormalizedHeroDetail;
  lane: string;
  rank: SupportedRank;
  playstyle: CoachPlaystyle;
  playstyleLabel: string;
  availableLanes: string[];
  counters: NormalizedCounterSummary;
  enemyAnalysis: EnemyCompositionAnalysis;
  modes: Record<BuildModeId, BuildModeResult>;
  modeOrder: BuildModeId[];
  recommendedMode: BuildModeId;
  alternativeBuilds: Array<{
    lane: string;
    rank: string;
    emblem: string;
    talents: string[];
    spell: string;
    winRate: number | null;
    pickRate: number | null;
    source: string;
    items: Array<{
      slug: string;
      name: string;
      price: number | null;
      image: string;
    }>;
  }>;
  replacements: SituationalReplacement[];
  spellSuggestion: {
    recommended: NormalizedSpell | null;
    reason: string;
    alternative: NormalizedSpell | null;
    alternativeReason: string | null;
  };
  roneComparison: {
    status: SourceHealthInfo['status'];
    message: string;
    rankMeta: Record<string, unknown> | null;
  };
  metadata: {
    source: string;
    sources: {
      mlbbdex: SourceHealthInfo;
      rone: SourceHealthInfo;
    };
    attribution: {
      name: string;
      url: string;
      license: string;
    };
    patch: NormalizedPatchInfo;
    fetchedAt: string;
    lastUpdated: string;
    gameVersion: string | null;
    rank: SupportedRank;
    lane: string;
    freshnessNote: string;
  };
}

// ============================================================================
// Cache & HTTP Resilience Infrastructure
// ============================================================================

interface CacheEntry<T> {
  data: T;
  fetchedAtMs: number;
  expiresAtMs: number;
  lastUpdatedIso: string;
}

const CATALOG_TTL_MS = 60 * 60 * 1000; // 1 jam
const PATCH_TTL_MS = 30 * 60 * 1000; // 30 menit
const HERO_DETAIL_TTL_MS = 30 * 60 * 1000; // 30 menit
const RONE_RATE_LIMIT_COOLDOWN_MS = 90 * 1000; // Hindari spam jika 429

const patchCache: { entry: CacheEntry<NormalizedPatchInfo> | null } = { entry: null };
const heroesCache: { entry: CacheEntry<NormalizedHeroSummary[]> | null } = { entry: null };
const itemsCache: { entry: CacheEntry<NormalizedItem[]> | null } = { entry: null };
const emblemsCache: { entry: CacheEntry<NormalizedEmblem[]> | null } = { entry: null };
const spellsCache: { entry: CacheEntry<NormalizedSpell[]> | null } = { entry: null };

const heroDetailCache = new Map<string, CacheEntry<NormalizedHeroDetail>>();
const heroBuildsCache = new Map<string, CacheEntry<NormalizedUsageBuild[]>>();
const heroCountersCache = new Map<string, CacheEntry<Record<string, NormalizedCounterSummary>>>();

const roneRankCache: {
  entry: CacheEntry<Record<string, unknown>> | null;
  cooldownUntilMs: number;
  lastStatus: SourceHealthInfo;
} = {
  entry: null,
  cooldownUntilMs: 0,
  lastStatus: {
    name: 'Rone Arena API',
    status: 'ok',
    message: 'Siap mengambil perbandingan meta rank dari Rone Arena API.',
    lastSyncedAt: null,
  },
};

const mlbbdexHealth: SourceHealthInfo = {
  name: 'MLBBDex API (Mobile Legends Wiki)',
  status: 'ok',
  message: 'Terhubung ke sumber utama MLBBDex.',
  lastSyncedAt: null,
  attribution: 'Mobile Legends Wiki (CC BY-SA)',
};

export function getMlbbdexHealth(): SourceHealthInfo {
  return { ...mlbbdexHealth };
}

let backgroundRefreshStarted = false;

function normalizeKey(input: string): string {
  return String(input || '')
    .toLowerCase()
    .replace(/['’`]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function slugify(input: string): string {
  return String(input || '')
    .toLowerCase()
    .replace(/['’`]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function toOptNumber(val: unknown): number | null {
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (typeof val === 'string' && val.trim()) {
    const n = Number(val);
    if (Number.isFinite(n)) return n;
  }
  return null;
}

function toOptString(val: unknown): string | null {
  if (typeof val !== 'string') return null;
  const t = val.trim();
  return t ? t : null;
}

function resolveMlbbdexAssetUrl(raw: unknown, fallbackPath: string): string {
  if (typeof raw === 'string' && raw.trim()) {
    const trimmed = raw.trim();
    if (trimmed.startsWith('https://')) return trimmed;
    if (trimmed.startsWith('http://')) return `https://${trimmed.slice(7)}`;
    if (trimmed.startsWith('/')) return `${MLBBDEX_ASSET_ORIGIN}${trimmed}`;
  }
  return `${MLBBDEX_ASSET_ORIGIN}${fallbackPath}`;
}

async function fetchJsonWithRetry(
  url: string,
  timeoutMs = 9000,
  retries = 1
): Promise<{ ok: boolean; status: number; data: unknown; errorText?: string }> {
  let lastErr: unknown = null;
  for (let attempt = 0; attempt <= retries; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(url, {
        method: 'GET',
        headers: {
          Accept: 'application/json',
          'User-Agent': 'Trove-MLBB-Coach/1.0',
        },
        signal: controller.signal,
      });
      const text = await res.text();
      let parsed: unknown = null;
      try {
        parsed = text ? JSON.parse(text) : null;
      } catch {
        parsed = null;
      }
      if (res.ok && parsed !== null) {
        return { ok: true, status: res.status, data: parsed };
      }
      if (res.status === 429 || (res.status >= 400 && res.status < 500)) {
        return { ok: false, status: res.status, data: parsed, errorText: `HTTP ${res.status}` };
      }
      lastErr = new Error(`Upstream HTTP ${res.status}`);
    } catch (err) {
      lastErr = err;
    } finally {
      clearTimeout(timer);
    }
    if (attempt < retries) {
      await new Promise((r) => setTimeout(r, 350));
    }
  }
  const msg = lastErr instanceof Error ? lastErr.message : 'Network error';
  return { ok: false, status: 502, data: null, errorText: msg };
}

// ============================================================================
// MLBBDex Normalizers
// ============================================================================

function classifyItemTags(raw: {
  name: string;
  category: string;
  summary: string | null;
  bonus: string | null;
  unique: string | null;
  passive: string | null;
  active: string | null;
  bestFor: string | null;
}): ItemClassificationTags {
  const hay = [
    raw.name,
    raw.category,
    raw.summary,
    raw.bonus,
    raw.unique,
    raw.passive,
    raw.active,
    raw.bestFor,
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();

  return {
    antiHeal:
      hay.includes('lifebane') ||
      hay.includes('healing reduction') ||
      (hay.includes('shield') && hay.includes('hp regen') && hay.includes('reduce')),
    antiTank:
      hay.includes('tank killer') ||
      hay.includes('counter high hp') ||
      hay.includes('% of the target') ||
      hay.includes('physical penetration') ||
      hay.includes('magic penetration') ||
      hay.includes('magic defense reduction'),
    percentHp:
      hay.includes("target's current hp") ||
      hay.includes("target's max hp") ||
      hay.includes('max hp per second') ||
      hay.includes('counter high hp'),
    physicalPen: hay.includes('physical penetration'),
    magicPen: hay.includes('magic penetration') || hay.includes('magic defense reduction'),
    antiCrit: hay.includes('crit damage reduction') || hay.includes('bladed armor'),
    antiAttackSpeed: hay.includes('attack speed') && hay.includes('reduce'),
    antiBurst:
      hay.includes('self-resurrection') ||
      hay.includes('temporary invincibility') ||
      hay.includes('physical damage immunity') ||
      hay.includes('low-hp shield') ||
      hay.includes('excess damage') ||
      hay.includes('low-hp retaliation') ||
      hay.includes('resist burst magic damage'),
    magicDef: hay.includes('magic defense') || hay.includes('magic damage taken'),
    physDef: hay.includes('physical defense') || hay.includes("attacker's physical damage"),
    ccTenacity: hay.includes('cc and slow duration') || hay.includes('cc duration reduction') || hay.includes('cc reduction'),
    sustain:
      hay.includes('lifesteal') ||
      hay.includes('spell vamp') ||
      hay.includes('hp regen') ||
      hay.includes('recover') ||
      hay.includes('regeneration'),
    burst:
      hay.includes('highest physical attack') ||
      hay.includes('max magic power') ||
      hay.includes('best for assassins') ||
      hay.includes('best for finishers') ||
      hay.includes('splash damage') ||
      hay.includes('enhanced basic attacks') ||
      hay.includes('crit chance'),
    cdr: hay.includes('cooldown reduction') || hay.includes('cd reduction'),
    attackSpeed: hay.includes('+20% attack speed') || hay.includes('attack speed') && !hay.includes('reduce'),
    crit: hay.includes('crit chance'),
    utilityRoam: hay.includes('protect teammates') || hay.includes('ultimate cd reduction') || hay.includes('damage for tanks'),
    hpBonus: /\+\d+\s*hp\b/i.test(raw.bonus || ''),
  };
}

export async function getPatchInfo(forceRefresh = false): Promise<NormalizedPatchInfo> {
  const now = Date.now();
  if (!forceRefresh && patchCache.entry && patchCache.entry.expiresAtMs > now) {
    return patchCache.entry.data;
  }

  const res = await fetchJsonWithRetry(`${MLBBDEX_BASE}/patches`);
  if (res.ok && res.data && typeof res.data === 'object') {
    const list = Array.isArray((res.data as { data?: unknown[] }).data)
      ? ((res.data as { data: Array<Record<string, unknown>> }).data)
      : [];
    const advPatches = list.filter((p) => /advanced\s+server/i.test(String(p.title || '')));
    const livePatches = list.filter((p) => !/advanced\s+server/i.test(String(p.title || '')));
    const sortedLive = [...(livePatches.length ? livePatches : list)].sort((a, b) => {
      const da = Date.parse(String(a.date || ''));
      const db = Date.parse(String(b.date || ''));
      if (Number.isFinite(da) && Number.isFinite(db)) return db - da;
      return 0;
    });
    const latest = sortedLive[0] || list[0] || null;
    const latestAdv = advPatches[0] ? toOptString(advPatches[0].version) : null;
    const nowIso = new Date().toISOString();
    const version = latest ? toOptString(latest.version) : null;
    const date = latest ? toOptString(latest.date) : null;
    const normalized: NormalizedPatchInfo = {
      version,
      title: latest ? toOptString(latest.title) : null,
      date,
      link: latest ? toOptString(latest.link) : null,
      liquipedia: latest ? toOptString(latest.liquipedia) : null,
      advancedServerVersion: latestAdv,
      recentPatches: sortedLive.slice(0, 5).map((p) => ({
        version: String(p.version || ''),
        title: toOptString(p.title),
        date: toOptString(p.date),
        link: toOptString(p.link),
      })),
      fetchedAt: nowIso,
      lastUpdated: nowIso,
      isStale: false,
      source: 'MLBBDex /patches',
      note: version
        ? `Data mengikuti patch live terbaru ${version}${date ? ` (dirilis ${date})` : ''}${latestAdv ? ` · Advanced Server: ${latestAdv}` : ''}, disinkronkan berkala dari MLBBDex.`
        : 'Nomor patch belum tersedia dari sumber upstream.',
    };
    mlbbdexHealth.status = 'ok';
    mlbbdexHealth.lastSyncedAt = nowIso;
    mlbbdexHealth.message = 'Terhubung ke sumber utama MLBBDex.';
    patchCache.entry = {
      data: normalized,
      fetchedAtMs: now,
      expiresAtMs: now + PATCH_TTL_MS,
      lastUpdatedIso: nowIso,
    };
    return normalized;
  }

  if (patchCache.entry) {
    mlbbdexHealth.status = 'stale_cache';
    mlbbdexHealth.message = 'Menggunakan cache valid terakhir MLBBDex karena upstream sedang lambat.';
    return {
      ...patchCache.entry.data,
      isStale: true,
      fetchedAt: new Date().toISOString(),
      note: 'Menampilkan cache patch valid terakhir karena endpoint /patches upstream sedang gangguan.',
    };
  }

  const nowIso = new Date().toISOString();
  mlbbdexHealth.status = 'error';
  mlbbdexHealth.message = `Gagal mengambil data patch (${res.errorText || 'error'}).`;
  return {
    version: null,
    title: null,
    date: null,
    link: null,
    liquipedia: null,
    recentPatches: [],
    fetchedAt: nowIso,
    lastUpdated: nowIso,
    isStale: true,
    source: 'MLBBDex /patches',
    note: 'Informasi patch tidak dapat diverifikasi saat ini karena endpoint /patches gagal merespons.',
  };
}

export async function getAllHeroes(forceRefresh = false): Promise<{
  heroes: NormalizedHeroSummary[];
  fetchedAt: string;
  isStale: boolean;
}> {
  const now = Date.now();
  if (!forceRefresh && heroesCache.entry && heroesCache.entry.expiresAtMs > now) {
    return {
      heroes: heroesCache.entry.data,
      fetchedAt: heroesCache.entry.lastUpdatedIso,
      isStale: false,
    };
  }

  const res = await fetchJsonWithRetry(`${MLBBDEX_BASE}/heroes`);
  if (res.ok && res.data && typeof res.data === 'object') {
    const rawList = Array.isArray((res.data as { data?: unknown[] }).data)
      ? ((res.data as { data: Array<Record<string, unknown>> }).data)
      : [];
    const heroes: NormalizedHeroSummary[] = rawList
      .filter((h) => h && typeof h.slug === 'string' && typeof h.name === 'string')
      .map((h) => {
        const slug = String(h.slug);
        const ratingsObj = (h.ratings && typeof h.ratings === 'object' ? h.ratings : {}) as Record<string, unknown>;
        return {
          slug,
          name: String(h.name),
          title: toOptString(h.title),
          roles: Array.isArray(h.roles) ? h.roles.map(String) : [],
          lanes: Array.isArray(h.lanes) ? h.lanes.map(String) : [],
          specialties: Array.isArray(h.specialties) ? h.specialties.map(String) : [],
          release: toOptNumber(h.release),
          ratings: {
            offense: toOptNumber(ratingsObj.offense),
            durability: toOptNumber(ratingsObj.durability),
            abilityEffects: toOptNumber(ratingsObj.abilityEffects),
            difficulty: toOptNumber(ratingsObj.difficulty),
          },
          imageIcon: `${MLBBDEX_ASSET_ORIGIN}/visuels/heros/${encodeURIComponent(slug)}/icone.webp`,
          imagePortrait: `${MLBBDEX_ASSET_ORIGIN}/visuels/heros/${encodeURIComponent(slug)}/portrait.webp`,
          source: 'MLBBDex',
        };
      })
      .sort((a, b) => a.name.localeCompare(b.name));

    const nowIso = new Date().toISOString();
    mlbbdexHealth.status = 'ok';
    mlbbdexHealth.lastSyncedAt = nowIso;
    heroesCache.entry = {
      data: heroes,
      fetchedAtMs: now,
      expiresAtMs: now + CATALOG_TTL_MS,
      lastUpdatedIso: nowIso,
    };
    return { heroes, fetchedAt: nowIso, isStale: false };
  }

  if (heroesCache.entry) {
    return {
      heroes: heroesCache.entry.data,
      fetchedAt: heroesCache.entry.lastUpdatedIso,
      isStale: true,
    };
  }

  throw new Error(`Gagal mengambil daftar hero dari MLBBDex (${res.errorText || res.status}).`);
}

export async function getAllItems(forceRefresh = false): Promise<{
  items: NormalizedItem[];
  fetchedAt: string;
  isStale: boolean;
}> {
  const now = Date.now();
  if (!forceRefresh && itemsCache.entry && itemsCache.entry.expiresAtMs > now) {
    return {
      items: itemsCache.entry.data,
      fetchedAt: itemsCache.entry.lastUpdatedIso,
      isStale: false,
    };
  }

  const res = await fetchJsonWithRetry(`${MLBBDEX_BASE}/items`);
  if (res.ok && res.data && typeof res.data === 'object') {
    const rawList = Array.isArray((res.data as { data?: unknown[] }).data)
      ? ((res.data as { data: Array<Record<string, unknown>> }).data)
      : [];
    const items: NormalizedItem[] = rawList
      .filter((it) => it && typeof it.slug === 'string' && typeof it.name === 'string')
      .map((it) => {
        const slug = String(it.slug);
        const name = String(it.name);
        const category = String(it.category || 'Unknown');
        const price = toOptNumber(it.price);
        const summary = toOptString(it.summary);
        const bonus = toOptString(it.bonus);
        const unique = toOptString(it.unique);
        const passive = toOptString(it.passive);
        const active = toOptString(it.active);
        const bestFor = toOptString(it.bestFor);
        const recipe = Array.isArray(it.recipe) ? it.recipe.map(String) : [];
        const isPotion = name.toLowerCase().includes('potion');
        const isBoot = category === 'Movement' && (price === null || price >= 700);
        const isTier3 = !isPotion && (isBoot || (recipe.length > 0 && (price === null || price >= 1500)));

        return {
          slug,
          name,
          summary,
          category,
          price,
          bonus,
          unique,
          passive,
          active,
          recipe,
          bestFor,
          image: `${MLBBDEX_ASSET_ORIGIN}/visuels/objets/${encodeURIComponent(slug)}.webp`,
          isTier3,
          isBoot,
          isPotion,
          tags: classifyItemTags({ name, category, summary, bonus, unique, passive, active, bestFor }),
          source: 'MLBBDex',
        };
      });

    const nowIso = new Date().toISOString();
    mlbbdexHealth.status = 'ok';
    mlbbdexHealth.lastSyncedAt = nowIso;
    itemsCache.entry = {
      data: items,
      fetchedAtMs: now,
      expiresAtMs: now + CATALOG_TTL_MS,
      lastUpdatedIso: nowIso,
    };
    return { items, fetchedAt: nowIso, isStale: false };
  }

  if (itemsCache.entry) {
    return {
      items: itemsCache.entry.data,
      fetchedAt: itemsCache.entry.lastUpdatedIso,
      isStale: true,
    };
  }

  throw new Error(`Gagal mengambil katalog item dari MLBBDex (${res.errorText || res.status}).`);
}

export async function getAllEmblems(forceRefresh = false): Promise<{
  emblems: NormalizedEmblem[];
  fetchedAt: string;
  isStale: boolean;
}> {
  const now = Date.now();
  if (!forceRefresh && emblemsCache.entry && emblemsCache.entry.expiresAtMs > now) {
    return {
      emblems: emblemsCache.entry.data,
      fetchedAt: emblemsCache.entry.lastUpdatedIso,
      isStale: false,
    };
  }

  const res = await fetchJsonWithRetry(`${MLBBDEX_BASE}/emblems`);
  if (res.ok && res.data && typeof res.data === 'object') {
    const rawList = Array.isArray((res.data as { data?: unknown[] }).data)
      ? ((res.data as { data: Array<Record<string, unknown>> }).data)
      : [];
    const emblems: NormalizedEmblem[] = rawList
      .filter((e) => e && typeof e.slug === 'string' && typeof e.name === 'string')
      .map((e) => ({
        slug: String(e.slug),
        name: String(e.name),
        role: String(e.role || e.name),
        description: toOptString(e.description),
        bestFor: toOptString(e.bestFor),
        image: resolveMlbbdexAssetUrl(e.image, `/visuels/emblemes/${encodeURIComponent(String(e.slug))}-emblem.webp`),
        source: 'MLBBDex',
      }));

    const nowIso = new Date().toISOString();
    emblemsCache.entry = {
      data: emblems,
      fetchedAtMs: now,
      expiresAtMs: now + CATALOG_TTL_MS,
      lastUpdatedIso: nowIso,
    };
    return { emblems, fetchedAt: nowIso, isStale: false };
  }

  if (emblemsCache.entry) {
    return {
      emblems: emblemsCache.entry.data,
      fetchedAt: emblemsCache.entry.lastUpdatedIso,
      isStale: true,
    };
  }

  throw new Error(`Gagal mengambil katalog emblem dari MLBBDex (${res.errorText || res.status}).`);
}

export async function getAllSpells(forceRefresh = false): Promise<{
  spells: NormalizedSpell[];
  fetchedAt: string;
  isStale: boolean;
}> {
  const now = Date.now();
  if (!forceRefresh && spellsCache.entry && spellsCache.entry.expiresAtMs > now) {
    return {
      spells: spellsCache.entry.data,
      fetchedAt: spellsCache.entry.lastUpdatedIso,
      isStale: false,
    };
  }

  const res = await fetchJsonWithRetry(`${MLBBDEX_BASE}/spells`);
  if (res.ok && res.data && typeof res.data === 'object') {
    const rawList = Array.isArray((res.data as { data?: unknown[] }).data)
      ? ((res.data as { data: Array<Record<string, unknown>> }).data)
      : [];
    const spells: NormalizedSpell[] = rawList
      .filter((s) => s && typeof s.slug === 'string' && typeof s.name === 'string')
      .map((s) => ({
        slug: String(s.slug),
        name: String(s.name),
        description: toOptString(s.description),
        cooldown: toOptNumber(s.cooldown),
        roles: Array.isArray(s.roles) ? s.roles.map(String) : [],
        bestFor: toOptString(s.bestFor),
        image: resolveMlbbdexAssetUrl(s.image, `/visuels/sorts/${encodeURIComponent(String(s.slug))}.webp`),
        source: 'MLBBDex',
      }));

    const nowIso = new Date().toISOString();
    spellsCache.entry = {
      data: spells,
      fetchedAtMs: now,
      expiresAtMs: now + CATALOG_TTL_MS,
      lastUpdatedIso: nowIso,
    };
    return { spells, fetchedAt: nowIso, isStale: false };
  }

  if (spellsCache.entry) {
    return {
      spells: spellsCache.entry.data,
      fetchedAt: spellsCache.entry.lastUpdatedIso,
      isStale: true,
    };
  }

  throw new Error(`Gagal mengambil katalog battle spell dari MLBBDex (${res.errorText || res.status}).`);
}

export async function resolveHeroSlug(heroInput: string): Promise<string> {
  const raw = String(heroInput || '').trim();
  if (!raw) throw new Error('Nama atau slug hero wajib diisi.');
  const { heroes } = await getAllHeroes();
  const targetNorm = normalizeKey(raw);
  const targetSlug = slugify(raw);
  const exact =
    heroes.find((h) => h.slug.toLowerCase() === raw.toLowerCase()) ||
    heroes.find((h) => h.slug.toLowerCase() === targetSlug) ||
    heroes.find((h) => normalizeKey(h.name) === targetNorm);
  if (exact) return exact.slug;
  const prefix = heroes.find((h) => normalizeKey(h.name).startsWith(targetNorm) || h.slug.startsWith(targetSlug));
  if (prefix) return prefix.slug;
  throw new Error(`Hero "${raw}" tidak ditemukan di katalog MLBBDex.`);
}

function classifySkillTags(desc: string, name: string): string[] {
  const text = `${name} ${desc}`.toLowerCase();
  const tags: string[] = [];
  if (/\b(stun|airborne|knock|suppress|immobilize|freeze|petrify|taunt|terrify|pull|slow)\b/.test(text)) {
    tags.push('Crowd Control');
  }
  if (/\b(heal|recover|regen|restore|hp)\b/.test(text) && !/\benemy\b.*\bhp\b/.test(text)) {
    tags.push('Heal / Regen');
  }
  if (/\b(shield|absorb)\b/.test(text)) {
    tags.push('Shield');
  }
  if (/\b(blink|dash|charge|teleport|flicker)\b/.test(text)) {
    tags.push('Mobilitas');
  }
  if (/\b(true damage|max hp|lost hp)\b/.test(text)) {
    tags.push('True / %HP Damage');
  }
  if (/\b(burst|crit|execute)\b/.test(text)) {
    tags.push('Burst');
  }
  return tags;
}

export async function getHeroDetail(heroIdentifier: string, forceRefresh = false): Promise<NormalizedHeroDetail> {
  const slug = await resolveHeroSlug(heroIdentifier);
  const now = Date.now();
  const cached = heroDetailCache.get(slug);
  if (!forceRefresh && cached && cached.expiresAtMs > now) {
    return cached.data;
  }

  const res = await fetchJsonWithRetry(`${MLBBDEX_BASE}/heroes/${encodeURIComponent(slug)}`);
  if (res.ok && res.data && typeof res.data === 'object') {
    const payload = res.data as { data?: Record<string, unknown>; source?: Record<string, unknown> };
    const d = payload.data || {};
    const imgs = (d.images && typeof d.images === 'object' ? d.images : {}) as Record<string, unknown>;
    const ratingsObj = (d.ratings && typeof d.ratings === 'object' ? d.ratings : {}) as Record<string, unknown>;
    const rawSkills = Array.isArray(d.skills) ? (d.skills as Array<Record<string, unknown>>) : [];
    const srcMeta = payload.source || {};
    const nowIso = new Date().toISOString();

    const detail: NormalizedHeroDetail = {
      slug,
      name: String(d.name || slug),
      title: toOptString(d.title),
      roles: Array.isArray(d.roles) ? d.roles.map(String) : [],
      lanes: Array.isArray(d.lanes) ? d.lanes.map(String) : [],
      specialties: Array.isArray(d.specialties) ? d.specialties.map(String) : [],
      release: toOptNumber(d.release),
      ratings: {
        offense: toOptNumber(ratingsObj.offense),
        durability: toOptNumber(ratingsObj.durability),
        abilityEffects: toOptNumber(ratingsObj.abilityEffects),
        difficulty: toOptNumber(ratingsObj.difficulty),
      },
      imageIcon: resolveMlbbdexAssetUrl(imgs.icon, `/visuels/heros/${encodeURIComponent(slug)}/icone.webp`),
      imagePortrait: resolveMlbbdexAssetUrl(imgs.portrait, `/visuels/heros/${encodeURIComponent(slug)}/portrait.webp`),
      resource: toOptString(d.resource),
      damageType: toOptString(d.damageType),
      attackType: toOptString(d.attackType),
      region: toOptString(d.region),
      stats: d.stats && typeof d.stats === 'object' ? (d.stats as Record<string, unknown>) : null,
      skills: rawSkills.map((sk) => {
        const name = String(sk.name || 'Skill');
        const description = String(sk.description || '');
        return {
          name,
          description,
          cooldown: toOptString(sk.cooldown),
          cost: toOptString(sk.cost),
          tags: classifySkillTags(description, name),
        };
      }),
      skinsCount: Array.isArray(d.skins) ? d.skins.length : 0,
      fetchedAt: nowIso,
      isStale: false,
      source: 'MLBBDex',
      attribution: {
        name: String(srcMeta.name || 'Mobile Legends Wiki'),
        url: String(srcMeta.url || 'https://mobilelegends.fandom.com'),
        license: String(srcMeta.license || 'CC BY-SA'),
      },
    };

    heroDetailCache.set(slug, {
      data: detail,
      fetchedAtMs: now,
      expiresAtMs: now + HERO_DETAIL_TTL_MS,
      lastUpdatedIso: nowIso,
    });
    return detail;
  }

  if (cached) {
    return { ...cached.data, isStale: true };
  }

  // Fallback parsial dari daftar hero jika detail endpoint gagal sementara
  const { heroes } = await getAllHeroes();
  const base = heroes.find((h) => h.slug === slug);
  if (base) {
    return {
      ...base,
      resource: null,
      damageType: null,
      attackType: null,
      region: null,
      stats: null,
      skills: [],
      skinsCount: 0,
      fetchedAt: new Date().toISOString(),
      isStale: true,
      attribution: {
        name: 'Mobile Legends Wiki',
        url: 'https://mobilelegends.fandom.com',
        license: 'CC BY-SA',
      },
    };
  }

  throw new Error(`Gagal memuat detail hero ${slug}.`);
}

export async function getHeroBuilds(heroIdentifier: string, forceRefresh = false): Promise<{
  slug: string;
  builds: NormalizedUsageBuild[];
  fetchedAt: string;
  isStale: boolean;
}> {
  const slug = await resolveHeroSlug(heroIdentifier);
  const now = Date.now();
  const cached = heroBuildsCache.get(slug);
  if (!forceRefresh && cached && cached.expiresAtMs > now) {
    return {
      slug,
      builds: cached.data,
      fetchedAt: cached.lastUpdatedIso,
      isStale: false,
    };
  }

  const res = await fetchJsonWithRetry(`${MLBBDEX_BASE}/heroes/${encodeURIComponent(slug)}/builds`);
  if (res.ok && res.data && typeof res.data === 'object') {
    const rawMap = (res.data as { data?: Record<string, unknown> }).data || {};
    const builds: NormalizedUsageBuild[] = [];
    for (const [laneName, rankObj] of Object.entries(rawMap)) {
      if (!rankObj || typeof rankObj !== 'object') continue;
      for (const [rankName, arr] of Object.entries(rankObj as Record<string, unknown>)) {
        if (!Array.isArray(arr)) continue;
        const normRank = normalizeRank(rankName);
        for (const entry of arr as Array<Record<string, unknown>>) {
          builds.push({
            lane: laneName,
            rank: normRank,
            coreItems: Array.isArray(entry.items) ? entry.items.map(String) : [],
            emblem: String(entry.emblem || ''),
            talents: Array.isArray(entry.talents) ? entry.talents.map(String) : [],
            spell: String(entry.spell || ''),
            winRate: toOptNumber(entry.winRate),
            pickRate: toOptNumber(entry.pickRate),
            source: 'MLBBDex Usage Data',
          });
        }
      }
    }

    const nowIso = new Date().toISOString();
    heroBuildsCache.set(slug, {
      data: builds,
      fetchedAtMs: now,
      expiresAtMs: now + HERO_DETAIL_TTL_MS,
      lastUpdatedIso: nowIso,
    });
    return { slug, builds, fetchedAt: nowIso, isStale: false };
  }

  if (cached) {
    return { slug, builds: cached.data, fetchedAt: cached.lastUpdatedIso, isStale: true };
  }

  return { slug, builds: [], fetchedAt: new Date().toISOString(), isStale: true };
}

export async function getHeroCounters(
  heroIdentifier: string,
  rankInput: string = 'all',
  forceRefresh = false
): Promise<NormalizedCounterSummary> {
  const slug = await resolveHeroSlug(heroIdentifier);
  const rank = normalizeRank(rankInput);
  const now = Date.now();
  const cached = heroCountersCache.get(slug);

  let rankMap: Record<string, NormalizedCounterSummary> | null = null;
  let isStale = false;

  if (!forceRefresh && cached && cached.expiresAtMs > now) {
    rankMap = cached.data;
  } else {
    const res = await fetchJsonWithRetry(`${MLBBDEX_BASE}/heroes/${encodeURIComponent(slug)}/counters`);
    if (res.ok && res.data && typeof res.data === 'object') {
      const { heroes } = await getAllHeroes();
      const heroMap = new Map(heroes.map((h) => [h.slug, h]));
      const rawData = (res.data as { data?: Record<string, unknown> }).data || {};
      const nowIso = new Date().toISOString();
      const parsedMap: Record<string, NormalizedCounterSummary> = {};

      for (const [rKey, rVal] of Object.entries(rawData)) {
        if (!rVal || typeof rVal !== 'object') continue;
        const obj = rVal as Record<string, unknown>;
        const mapEntries = (arr: unknown): NormalizedCounterEntry[] => {
          if (!Array.isArray(arr)) return [];
          return arr
            .filter((e): e is Record<string, unknown> => Boolean(e && typeof e === 'object'))
            .map((e) => {
              const eSlug = String(e.slug || '');
              const found = heroMap.get(eSlug);
              return {
                slug: eSlug,
                name: found?.name || eSlug,
                imageIcon: found?.imageIcon || `${MLBBDEX_ASSET_ORIGIN}/visuels/heros/${encodeURIComponent(eSlug)}/icone.webp`,
                advantage: toOptNumber(e.advantage),
              };
            });
        };
        const nr = normalizeRank(rKey);
        parsedMap[nr] = {
          rank: nr,
          winRate: toOptNumber(obj.winRate),
          strongAgainst: mapEntries(obj.strong),
          weakAgainst: mapEntries(obj.weak),
          source: 'MLBBDex Counters',
          fetchedAt: nowIso,
          isStale: false,
        };
      }

      heroCountersCache.set(slug, {
        data: parsedMap,
        fetchedAtMs: now,
        expiresAtMs: now + HERO_DETAIL_TTL_MS,
        lastUpdatedIso: nowIso,
      });
      rankMap = parsedMap;
    } else if (cached) {
      rankMap = cached.data;
      isStale = true;
    }
  }

  if (rankMap) {
    const chosen = rankMap[rank] || rankMap.all || Object.values(rankMap)[0];
    if (chosen) {
      return { ...chosen, isStale };
    }
  }

  return {
    rank,
    winRate: null,
    strongAgainst: [],
    weakAgainst: [],
    source: 'MLBBDex Counters',
    fetchedAt: new Date().toISOString(),
    isStale: true,
  };
}

// ============================================================================
// Rone Arena Secondary Comparison Adapter (Graceful HTTP 429 / Timeout Fallback)
// ============================================================================

export async function getRoneRankComparison(forceRefresh = false): Promise<{
  status: SourceHealthInfo;
  rankMeta: Record<string, unknown> | null;
}> {
  const now = Date.now();
  if (!forceRefresh && roneRankCache.entry && roneRankCache.entry.expiresAtMs > now) {
    return {
      status: roneRankCache.lastStatus,
      rankMeta: roneRankCache.entry.data,
    };
  }

  if (now < roneRankCache.cooldownUntilMs) {
    return {
      status: roneRankCache.lastStatus,
      rankMeta: roneRankCache.entry?.data || null,
    };
  }

  const res = await fetchJsonWithRetry(`${RONE_ARENA_BASE}/heroes/rank`, 6000, 0);
  if (res.ok && res.data && typeof res.data === 'object') {
    const nowIso = new Date().toISOString();
    const payload = res.data as Record<string, unknown>;
    const okStatus: SourceHealthInfo = {
      name: 'Rone Arena API',
      status: 'ok',
      message: 'Statistik meta rank dari Rone Arena API aktif.',
      lastSyncedAt: nowIso,
    };
    roneRankCache.lastStatus = okStatus;
    roneRankCache.entry = {
      data: payload,
      fetchedAtMs: now,
      expiresAtMs: now + CATALOG_TTL_MS,
      lastUpdatedIso: nowIso,
    };
    return { status: okStatus, rankMeta: payload };
  }

  if (res.status === 429) {
    roneRankCache.cooldownUntilMs = now + RONE_RATE_LIMIT_COOLDOWN_MS;
    const rateStatus: SourceHealthInfo = {
      name: 'Rone Arena API',
      status: roneRankCache.entry ? 'stale_cache' : 'rate_limited',
      message: roneRankCache.entry
        ? 'Rone Arena API sedang membatasi permintaan (HTTP 429); menampilkan cache perbandingan terakhir.'
        : 'Rone Arena API sedang membatasi permintaan (HTTP 429); menggunakan data penuh MLBBDex tanpa data fiktif.',
      lastSyncedAt: roneRankCache.entry?.lastUpdatedIso || null,
    };
    roneRankCache.lastStatus = rateStatus;
    return {
      status: rateStatus,
      rankMeta: roneRankCache.entry?.data || null,
    };
  }

  const errStatus: SourceHealthInfo = {
    name: 'Rone Arena API',
    status: roneRankCache.entry ? 'stale_cache' : 'error',
    message: roneRankCache.entry
      ? `Rone Arena API gagal merespons (${res.errorText || res.status}); memakai cache terakhir.`
      : `Rone Arena API tidak tersedia sementara (${res.errorText || res.status}); seluruh rekomendasi tetap berjalan dari MLBBDex.`,
    lastSyncedAt: roneRankCache.entry?.lastUpdatedIso || null,
  };
  roneRankCache.lastStatus = errStatus;
  return {
    status: errStatus,
    rankMeta: roneRankCache.entry?.data || null,
  };
}

// ============================================================================
// Normalization & Lookup Helpers
// ============================================================================

export function normalizeRank(input: string | undefined): SupportedRank {
  const val = String(input || 'all').trim().toLowerCase();
  if (val === 'epic' || val === 'legend' || val === 'mythic' || val === 'honor' || val === 'glory') {
    return val;
  }
  return 'all';
}

export function normalizePlaystyle(input: string | undefined): CoachPlaystyle {
  const val = String(input || 'balanced').trim().toLowerCase();
  if (
    val === 'max_damage' ||
    val === 'durable' ||
    val === 'sustain' ||
    val === 'anti_tank' ||
    val === 'anti_burst'
  ) {
    return val;
  }
  return 'balanced';
}

const PLAYSTYLE_LABELS: Record<CoachPlaystyle, string> = {
  balanced: 'Balanced (Seimbang)',
  max_damage: 'Maximum Damage',
  durable: 'Durable / Tanky',
  sustain: 'Sustain / Regen',
  anti_tank: 'Anti-Tank',
  anti_burst: 'Anti-Burst',
};

const ITEM_NAME_ALIASES: Record<string, string> = {
  'athenas shield': 'valkyrie-s-shield',
  'athena shield': 'valkyrie-s-shield',
  "valkyrie's shield": 'valkyrie-s-shield',
  'valkyries shield': 'valkyrie-s-shield',
  'winter truncheon': 'winter-crown',
  'winter crown': 'winter-crown',
  'disaster truncheon': 'genius-wand',
  'necklace of durance': 'necklace-of-durance',
  'berserkers fury': 'berserker-s-fury',
  'haas claws': 'haas-claws',
  'queens wings': 'queen-s-wings',
};

export function buildItemLookup(items: NormalizedItem[]) {
  const bySlug = new Map<string, NormalizedItem>();
  const byNormName = new Map<string, NormalizedItem>();
  for (const item of items) {
    bySlug.set(item.slug, item);
    byNormName.set(normalizeKey(item.name), item);
  }
  const resolve = (nameOrSlug: string): NormalizedItem | null => {
    if (!nameOrSlug) return null;
    const directSlug = bySlug.get(nameOrSlug.toLowerCase()) || bySlug.get(slugify(nameOrSlug));
    if (directSlug) return directSlug;
    const norm = normalizeKey(nameOrSlug);
    const aliasSlug = ITEM_NAME_ALIASES[norm];
    if (aliasSlug && bySlug.has(aliasSlug)) return bySlug.get(aliasSlug)!;
    return byNormName.get(norm) || null;
  };
  return { bySlug, byNormName, resolve };
}

export function getHeroProfile(hero: NormalizedHeroDetail) {
  const roles = new Set(hero.roles.map((r) => r.toLowerCase()));
  const specs = new Set(hero.specialties.map((s) => s.toLowerCase()));
  const dmgType = (hero.damageType || '').toLowerCase();

  const isPureTank = roles.has('tank') && !roles.has('fighter') && !roles.has('assassin') && !roles.has('marksman');
  const isPureSupport = roles.has('support') && !roles.has('mage') && !roles.has('assassin') && !roles.has('marksman');
  const isFrontliner = roles.has('tank') || roles.has('support');
  const isTankOrBruiser = roles.has('tank') || roles.has('fighter');
  const isFighter = roles.has('fighter');
  const isAssassin = roles.has('assassin');
  const isMage = roles.has('mage');
  const isMarksman = roles.has('marksman');

  const isMagicDamage = dmgType.includes('magic') || isMage || isPureSupport;
  const isMixedDamage = dmgType.includes('mixed') || (roles.has('mage') && roles.has('marksman'));
  const isPhysicalDamage = !isMagicDamage || dmgType.includes('physical') || isMarksman;
  const usesBasicAttack =
    isMarksman ||
    specs.has('reap') ||
    specs.has('damage') && (isFighter || isAssassin) && (hero.attackType || '').toLowerCase() === 'ranged' ||
    hero.skills.some((s) => /basic attack/i.test(s.description));

  return {
    roles,
    specs,
    isPureTank,
    isPureSupport,
    isFrontliner,
    isTankOrBruiser,
    isFighter,
    isAssassin,
    isMage,
    isMarksman,
    isMagicDamage,
    isMixedDamage,
    isPhysicalDamage,
    usesBasicAttack,
  };
}

// ============================================================================
// Enemy Composition Analyzer (Zero Fabricated Attributes)
// ============================================================================

const CHARACTERISTIC_LABELS: Record<EnemyCharacteristicKey, string> = {
  physical_dominant: 'Mayoritas Damage Physical',
  magic_dominant: 'Mayoritas Damage Magic',
  heavy_cc: 'Banyak Crowd Control (CC)',
  high_burst: 'Ancaman Burst Tinggi',
  high_dps: 'DPS Berkelanjutan Tinggi',
  tanky_frontline: 'Lawan Tebal / HP & Defense Tinggi',
  high_healing: 'Regen / Lifesteal / Healing Tinggi',
  heavy_shield: 'Banyak Shield Tebal',
  high_crit: 'Damage Critical Tinggi',
  high_attack_speed: 'Attack Speed Tinggi',
};

const VALID_CHARACTERISTIC_KEYS = new Set<string>(Object.keys(CHARACTERISTIC_LABELS));

export async function analyzeEnemyComposition(
  userHero: NormalizedHeroDetail,
  enemyHeroInputs: string[],
  manualCharacteristicsInput: string[]
): Promise<EnemyCompositionAnalysis> {
  const uniqueEnemyInputs = Array.from(new Set(enemyHeroInputs.map((s) => String(s || '').trim()).filter(Boolean))).slice(0, 5);
  const manualChars = Array.from(
    new Set(manualCharacteristicsInput.map((c) => String(c || '').trim()).filter((c) => VALID_CHARACTERISTIC_KEYS.has(c)))
  ) as EnemyCharacteristicKey[];

  const enemyDetails = await Promise.all(
    uniqueEnemyInputs.map(async (input) => {
      try {
        return await getHeroDetail(input);
      } catch {
        return null;
      }
    })
  );

  const validEnemies = enemyDetails.filter((e): e is NormalizedHeroDetail => Boolean(e));
  const userProfile = getHeroProfile(userHero);

  const metrics: EnemyThreatMetrics = {
    physicalDamage: 0,
    magicDamage: 0,
    burst: 0,
    dps: 0,
    crowdControl: 0,
    highHpDefense: 0,
    healingRegen: 0,
    shield: 0,
    criticalDamage: 0,
    attackSpeed: 0,
  };

  let completeCount = 0;
  let partialCount = 0;
  const heroBreakdowns: EnemyHeroBreakdown[] = [];

  for (const enemy of validEnemies) {
    const missingFields: string[] = [];
    if (!enemy.damageType) missingFields.push('damageType');
    if (!enemy.skills || enemy.skills.length === 0) missingFields.push('skills');
    if (enemy.ratings.durability === null) missingFields.push('ratings');

    const status: EnemyHeroBreakdown['dataStatus'] =
      missingFields.length === 0 ? 'complete' : missingFields.length <= 2 ? 'partial' : 'fallback';
    if (status === 'complete') completeCount++;
    else partialCount++;

    const eProfile = getHeroProfile(enemy);
    const skillText = enemy.skills.map((s) => `${s.name} ${s.description}`).join(' ').toLowerCase();
    const specText = enemy.specialties.join(' ').toLowerCase();
    const reasons: string[] = [];

    // Damage profile
    const dt = (enemy.damageType || '').toLowerCase();
    if (dt.includes('mixed')) {
      metrics.physicalDamage += 14;
      metrics.magicDamage += 14;
      reasons.push('Damage Campuran (Physical & Magic)');
    } else if (dt.includes('magic') || (!dt && (eProfile.isMage || eProfile.isPureSupport))) {
      metrics.magicDamage += 22;
      reasons.push('Damage Magic');
    } else {
      metrics.physicalDamage += 22;
      reasons.push('Damage Physical');
    }

    // Burst vs DPS
    const offenseScore = enemy.ratings.offense ?? 50;
    const isBurstHero =
      specText.includes('burst') ||
      specText.includes('finisher') ||
      eProfile.isAssassin ||
      /\bburst\b|\bexecute\b|\blost hp\b/.test(skillText);
    if (isBurstHero) {
      metrics.burst += Math.round(16 + (offenseScore / 100) * 10);
      reasons.push('Potensi Burst');
    }

    const isCritOrAs =
      eProfile.isMarksman ||
      /\bcritical\b|\bcrit\b/.test(skillText) ||
      /\battack speed\b/.test(skillText);
    if (/\bcritical\b|\bcrit\b/.test(skillText) || (eProfile.isMarksman && !/\bskill\b.*\bmagic\b/.test(skillText))) {
      metrics.criticalDamage += eProfile.isMarksman ? 22 : 12;
      if (/\bcrit/.test(skillText) || eProfile.isMarksman) reasons.push('Ancaman Crit');
    }
    if (/\battack speed\b/.test(skillText) || eProfile.isMarksman) {
      metrics.attackSpeed += /\battack speed\b/.test(skillText) ? 24 : 18;
      metrics.dps += 20;
      reasons.push('DPS / Attack Speed');
    } else if (specText.includes('damage') || eProfile.isMage || eProfile.isFighter) {
      metrics.dps += 14;
    }

    // Crowd Control
    const ccMatches = skillText.match(/\b(stun|airborne|knock|suppress|immobilize|freeze|petrify|taunt|terrify|pull)\b/g);
    if (specText.includes('crowd control') || specText.includes('control') || specText.includes('initiator') || (ccMatches && ccMatches.length > 0)) {
      const ccVal = specText.includes('crowd control') || (ccMatches && ccMatches.length >= 2) ? 26 : 16;
      metrics.crowdControl += ccVal;
      reasons.push('Crowd Control');
    }

    // Tanky / High HP & Defense
    const durability = enemy.ratings.durability ?? 40;
    if (eProfile.isPureTank || durability >= 70 || specText.includes('guard')) {
      metrics.highHpDefense += eProfile.isPureTank ? 28 : 18;
      reasons.push('HP & Defense Tinggi');
    } else if (eProfile.isFighter && durability >= 50) {
      metrics.highHpDefense += 12;
    }

    // Healing / Regen
    if (
      specText.includes('regen') ||
      specText.includes('heal') ||
      /\b(heal|recover|restore|lifesteal|spell vamp|regeneration)\b/.test(skillText)
    ) {
      metrics.healingRegen += specText.includes('regen') || specText.includes('heal') || eProfile.isPureSupport ? 28 : 16;
      reasons.push('Healing / Regen');
    }

    // Shield
    if (specText.includes('guard') || /\bshield\b/.test(skillText)) {
      metrics.shield += eProfile.isPureSupport || specText.includes('guard') ? 24 : 14;
      reasons.push('Shield');
    }

    // Threat level relative to user hero
    let threatScore = reasons.length * 14;
    if (!userProfile.isTankOrBruiser && (isBurstHero || ccMatches?.length)) threatScore += 22;
    if (userProfile.isTankOrBruiser && (isCritOrAs || /\bmax hp\b|\btrue damage\b/.test(skillText))) threatScore += 20;

    heroBreakdowns.push({
      slug: enemy.slug,
      name: enemy.name,
      imageIcon: enemy.imageIcon,
      roles: enemy.roles,
      damageType: enemy.damageType,
      dataStatus: status,
      missingFields,
      threatReasons: reasons.slice(0, 4),
      threatLevel: threatScore >= 52 ? 'tinggi' : threatScore >= 28 ? 'sedang' : 'rendah',
    });
  }

  // Apply manual characteristics explicitly toggled by the user
  if (manualChars.includes('physical_dominant')) metrics.physicalDamage = Math.max(metrics.physicalDamage + 30, 70);
  if (manualChars.includes('magic_dominant')) metrics.magicDamage = Math.max(metrics.magicDamage + 30, 70);
  if (manualChars.includes('heavy_cc')) metrics.crowdControl = Math.max(metrics.crowdControl + 35, 70);
  if (manualChars.includes('high_burst')) metrics.burst = Math.max(metrics.burst + 35, 70);
  if (manualChars.includes('high_dps')) metrics.dps = Math.max(metrics.dps + 35, 70);
  if (manualChars.includes('tanky_frontline')) metrics.highHpDefense = Math.max(metrics.highHpDefense + 35, 70);
  if (manualChars.includes('high_healing')) metrics.healingRegen = Math.max(metrics.healingRegen + 40, 75);
  if (manualChars.includes('heavy_shield')) metrics.shield = Math.max(metrics.shield + 35, 70);
  if (manualChars.includes('high_crit')) metrics.criticalDamage = Math.max(metrics.criticalDamage + 40, 75);
  if (manualChars.includes('high_attack_speed')) metrics.attackSpeed = Math.max(metrics.attackSpeed + 40, 75);

  // Clamp 0..100
  (Object.keys(metrics) as Array<keyof EnemyThreatMetrics>).forEach((k) => {
    metrics[k] = Math.min(100, Math.max(0, Math.round(metrics[k])));
  });

  // Dominant damage profile
  let dominantDamageProfile: EnemyCompositionAnalysis['dominantDamageProfile'] = 'Belum Diketahui';
  if (metrics.physicalDamage > 0 || metrics.magicDamage > 0) {
    if (metrics.physicalDamage - metrics.magicDamage >= 18) dominantDamageProfile = 'Physical';
    else if (metrics.magicDamage - metrics.physicalDamage >= 18) dominantDamageProfile = 'Magic';
    else dominantDamageProfile = 'Campuran';
  }

  const topThreats: EnemyCompositionAnalysis['topThreats'] = [];
  if (metrics.healingRegen >= 45 || metrics.shield >= 45) {
    topThreats.push({
      key: 'anti_heal',
      label: 'Regen / Healing & Shield Tinggi',
      severity: metrics.healingRegen >= 65 ? 'kritis' : 'tinggi',
      detail: 'Lawan memiliki pemulihan HP atau shield signifikan — Anti-Heal (Lifebane) sangat diprioritaskan.',
    });
  }
  if (metrics.crowdControl >= 50) {
    topThreats.push({
      key: 'cc',
      label: 'Crowd Control Berat',
      severity: metrics.crowdControl >= 70 ? 'kritis' : 'tinggi',
      detail:
        userProfile.isTankOrBruiser
          ? 'Banyak efek stun/knock yang dapat memutus inisiasi — Tough Boots sangat efektif.'
          : 'Hero Anda rentan terkunci CC — pertimbangkan Tough Boots dan Battle Spell Purify.',
    });
  }
  if (metrics.highHpDefense >= 50) {
    topThreats.push({
      key: 'tanky',
      label: 'Frontline Tebal (HP & Defense)',
      severity: metrics.highHpDefense >= 70 ? 'kritis' : 'tinggi',
      detail: userProfile.isPureTank
        ? 'Lawan keras — fokus bantu tim dengan armor shred/utilitas, jangan memaksakan full damage.'
        : 'Butuh Penetration tinggi atau damage berbasis %HP agar tidak macet melawan frontline.',
    });
  }
  if (metrics.magicDamage >= 55) {
    topThreats.push({
      key: 'magic',
      label: 'Tekanan Magic Damage Dominan',
      severity: metrics.magicDamage >= 75 ? 'kritis' : 'tinggi',
      detail:
        metrics.burst >= 45
          ? 'Kombinasi Magic Burst — Valkyrie\'s Shield lebih cocok menahan ledakan skill awal.'
          : 'Magic DPS berkelanjutan — Radiant Armor lebih stabil meredam damage beruntun.',
    });
  }
  if (metrics.physicalDamage >= 55) {
    topThreats.push({
      key: 'physical',
      label: 'Tekanan Physical Damage Dominan',
      severity: metrics.physicalDamage >= 75 ? 'kritis' : 'tinggi',
      detail:
        metrics.criticalDamage >= 45 || metrics.attackSpeed >= 45
          ? 'Ancaman Basic Attack / Crit / Attack Speed tinggi — Blade Armor atau Chastise Pauldron sangat efektif.'
          : 'Dominasi skill Physical — Antique Cuirass menekan Physical Attack lawan secara konsisten.',
    });
  }
  if (metrics.burst >= 55 && !userProfile.isPureTank) {
    topThreats.push({
      key: 'burst',
      label: 'Ancaman One-Shot / Burst',
      severity: 'tinggi',
      detail: 'Siapkan item survival (Immortality, Winter Crown, Wind of Nature, atau Rose Gold Meteor) untuk mencegah tumbang instan.',
    });
  }

  let dataCompleteness: EnemyCompositionAnalysis['dataCompleteness'] = 'empty';
  let incompleteMessage: string | null = null;
  if (validEnemies.length === 0) {
    dataCompleteness = manualChars.length > 0 ? 'manual_only' : 'empty';
    if (manualChars.length === 0) {
      incompleteMessage =
        'Belum ada hero lawan dipilih. Pilih hingga 5 hero lawan atau centang karakteristik ancaman lawan secara manual untuk rekomendasi situasional spesifik.';
    }
  } else if (partialCount > 0) {
    dataCompleteness = 'partial';
    incompleteMessage =
      'Sebagian atribut detail hero lawan belum lengkap di sumber API; Anda bisa melengkapi karakteristik ancaman lawan di panel bawah agar penggantian item lebih presisi.';
  } else {
    dataCompleteness = 'complete';
  }

  return {
    enemyCount: validEnemies.length,
    dataCompleteness,
    needsManualConfirmation: validEnemies.length === 0 || partialCount > 0,
    incompleteMessage,
    activeCharacteristics: manualChars,
    metrics,
    dominantDamageProfile,
    topThreats: topThreats.slice(0, 5),
    heroes: heroBreakdowns,
  };
}

// ============================================================================
// 6-Slot Build Builder + 8 Distinct Build Modes Engine
// ============================================================================

const MODE_DEFINITIONS: Array<{ id: BuildModeId; label: string; description: string }> = [
  {
    id: 'standard',
    label: 'Standard',
    description: 'Build inti sesuai penggunaan meta rank & lane terpilih, dilengkapi slot pertahanan/penutup optimal.',
  },
  {
    id: 'anti_tank',
    label: 'Anti-Tank',
    description: 'Fokus menembus frontline ber-HP & Defense tinggi dengan Penetration/%HP sesuai role hero.',
  },
  {
    id: 'burst_damage',
    label: 'Burst Damage',
    description: 'Memaksimalkan ledakan damage atau pickoff agresif untuk menumbangkan target dengan cepat.',
  },
  {
    id: 'anti_heal',
    label: 'Anti-Heal',
    description: 'Memasukkan efek Lifebane untuk memangkas regen, lifesteal, dan shield tim lawan.',
  },
  {
    id: 'anti_crit_as',
    label: 'Anti-Crit / AS',
    description: 'Meredam Basic Attack cepat dan Critical Damage Marksman/Fighter lawan.',
  },
  {
    id: 'anti_magic',
    label: 'Anti-Magic',
    description: 'Menahan burst maupun DPS Magic lawan tanpa mengorbankan fungsi inti hero Anda.',
  },
  {
    id: 'survival',
    label: 'Survival',
    description: 'Memprioritaskan nyawa kedua, shield darurat, atau invulnerability di late game.',
  },
  {
    id: 'full_tank',
    label: 'Full Tank',
    description: 'Komposisi daya tahan penuh untuk menahan gempuran fisik & magic serta menjaga frontline.',
  },
];

function selectBestUsageBuild(
  builds: NormalizedUsageBuild[],
  preferredLane: string,
  preferredRank: SupportedRank
): NormalizedUsageBuild | null {
  if (!builds.length) return null;
  const laneNorm = preferredLane.toLowerCase();
  const scored = builds.map((b) => {
    let score = 0;
    if (b.lane.toLowerCase() === laneNorm) score += 100;
    if (b.rank === preferredRank) score += 50;
    else if (b.rank === 'all') score += 20;
    score += (b.winRate || 0) * 0.4 + (b.pickRate || 0) * 0.6;
    return { b, score };
  });
  scored.sort((a, c) => c.score - a.score);
  return scored[0]?.b || null;
}

function chooseBootsSlug(
  hero: NormalizedHeroDetail,
  mode: BuildModeId,
  enemy: EnemyCompositionAnalysis,
  playstyle: CoachPlaystyle
): { slug: string; reason: string } {
  const p = getHeroProfile(hero);
  if (mode === 'anti_magic' || enemy.metrics.crowdControl >= 50 || enemy.metrics.magicDamage >= 58) {
    return {
      slug: 'tough-boots',
      reason: 'Mengurangi durasi Crowd Control lawan hingga 25% serta menambah Magic Defense awal.',
    };
  }
  if (mode === 'anti_crit_as' || mode === 'full_tank' || enemy.metrics.physicalDamage >= 58) {
    return {
      slug: 'warrior-boots',
      reason: 'Menambah Physical Defense yang bertumpuk saat menerima serangan fisik di lane maupun teamfight.',
    };
  }
  if (mode === 'burst_damage') {
    if (p.isMagicDamage && !p.isPureSupport) {
      return {
        slug: 'arcane-boots',
        reason: 'Memberikan tambahan Magic Penetration awal agar combo skill lebih sakit.',
      };
    }
    if (p.isMarksman && p.usesBasicAttack) {
      return {
        slug: 'swift-boots',
        reason: 'Meningkatkan Attack Speed sejak early game untuk mempercepat farming dan DPS.',
      };
    }
    return {
      slug: 'magic-shoes',
      reason: 'Memberi Cooldown Reduction agar rotasi skill burst lebih cepat siap.',
    };
  }
  if (playstyle === 'durable' || p.isFrontliner) {
    return {
      slug: 'tough-boots',
      reason: 'Pilihan sepatu teraman bagi inisiator/roamer untuk menjaga momentum pergerakan dari efek CC.',
    };
  }
  if (p.isMarksman && p.usesBasicAttack) {
    return {
      slug: 'swift-boots',
      reason: 'Mendukung kebutuhan Attack Speed Marksman untuk transisi ke mid game.',
    };
  }
  if (p.isMagicDamage) {
    return {
      slug: p.isPureSupport ? 'magic-shoes' : 'arcane-boots',
      reason: p.isPureSupport
        ? 'Mempercepat cooldown skill heal/utility sejak awal pertandingan.'
        : 'Memperkuat Magic Penetration untuk menekan hero lawan sejak fase laning.',
    };
  }
  return {
    slug: 'tough-boots',
    reason: 'Memberi ketahanan CC & fleksibilitas rotasi di berbagai matchup.',
  };
}

function getPreferredPoolSlugs(
  mode: BuildModeId,
  hero: NormalizedHeroDetail,
  enemy: EnemyCompositionAnalysis
): string[] {
  const p = getHeroProfile(hero);
  const dmgPhys = p.isPhysicalDamage && !p.isMagicDamage;
  const dmgMag = p.isMagicDamage;

  if (mode === 'standard') {
    if (p.isPureTank) {
      return [
        'dominance-ice',
        'antique-cuirass',
        'valkyrie-s-shield',
        'immortality',
        'radiant-armor',
        'thunder-belt',
        'twilight-armor',
      ];
    }
    if (p.isPureSupport) {
      return [
        'flask-of-the-oasis',
        'enchanted-talisman',
        'fleeting-time',
        'dominance-ice',
        'immortality',
        'oracle',
      ];
    }
    if (dmgMag) {
      return [
        'genius-wand',
        'glowing-wand',
        'divine-glaive',
        'holy-crystal',
        'lightning-truncheon',
        'winter-crown',
        'blood-wings',
      ];
    }
    if (p.isMarksman) {
      return [
        'windtalker',
        'berserker-s-fury',
        'haas-claws',
        'malefic-roar',
        'malefic-gun',
        'wind-of-nature',
        'rose-gold-meteor',
        'demon-hunter-sword',
      ];
    }
    return [
      'war-axe',
      'hunter-strike',
      'endless-battle',
      'blade-of-despair',
      'malefic-roar',
      'immortality',
      'queen-s-wings',
      'brute-force-breastplate',
    ];
  }

  if (mode === 'anti_tank') {
    if (p.isPureTank || p.isPureSupport) {
      return [
        'dominance-ice',
        'cursed-helmet',
        'thunder-belt',
        'fleeting-time',
        'twilight-armor',
        'immortality',
      ];
    }
    if (dmgMag) {
      return [
        'wishing-lantern',
        'divine-glaive',
        'glowing-wand',
        'genius-wand',
        'holy-crystal',
        'winter-crown',
      ];
    }
    if (p.isMarksman || p.usesBasicAttack) {
      return [
        'demon-hunter-sword',
        'corrosion-scythe',
        'golden-staff',
        'malefic-roar',
        'sea-halberd',
        'malefic-gun',
      ];
    }
    return [
      'malefic-roar',
      'demon-hunter-sword',
      'war-axe',
      'sea-halberd',
      'hunter-strike',
      'blade-of-despair',
    ];
  }

  if (mode === 'burst_damage') {
    if (p.isPureTank) {
      // Tetap realistis untuk Tank: CDR inisiasi + true/burn damage utility
      return [
        'fleeting-time',
        'thunder-belt',
        'cursed-helmet',
        'dominance-ice',
        'blade-armor',
        'immortality',
      ];
    }
    if (p.isPureSupport) {
      return [
        'fleeting-time',
        'glowing-wand',
        'lightning-truncheon',
        'flask-of-the-oasis',
        'enchanted-talisman',
        'blood-wings',
      ];
    }
    if (dmgMag) {
      return [
        'holy-crystal',
        'lightning-truncheon',
        'genius-wand',
        'divine-glaive',
        'sky-piercer',
        'blood-wings',
      ];
    }
    if (p.isMarksman) {
      return [
        'berserker-s-fury',
        'blade-of-despair',
        'haas-claws',
        'great-dragon-spear',
        'malefic-gun',
        'sky-piercer',
      ];
    }
    return [
      'blade-of-the-heptaseas',
      'hunter-strike',
      'blade-of-despair',
      'sky-piercer',
      'malefic-roar',
      'endless-battle',
    ];
  }

  if (mode === 'anti_heal') {
    if (p.isPureTank || p.isPureSupport) {
      return [
        'dominance-ice',
        'oracle',
        'antique-cuirass',
        'valkyrie-s-shield',
        'immortality',
        'flask-of-the-oasis',
      ];
    }
    if (dmgMag) {
      return [
        'glowing-wand',
        'genius-wand',
        'divine-glaive',
        'holy-crystal',
        'enchanted-talisman',
        'winter-crown',
      ];
    }
    if (p.isFighter) {
      return [
        'dominance-ice',
        'sea-halberd',
        'war-axe',
        'oracle',
        'queen-s-wings',
        'immortality',
      ];
    }
    return [
      'sea-halberd',
      'malefic-roar',
      'hunter-strike',
      'blade-of-despair',
      'rose-gold-meteor',
      'wind-of-nature',
    ];
  }

  if (mode === 'anti_crit_as') {
    if (p.isTankOrBruiser || p.isPureSupport) {
      return [
        'blade-armor',
        'chastise-pauldron',
        'dominance-ice',
        'antique-cuirass',
        'twilight-armor',
        'immortality',
      ];
    }
    if (dmgMag) {
      return [
        'winter-crown',
        'chastise-pauldron',
        'blood-wings',
        'glowing-wand',
        'divine-glaive',
        'immortality',
      ];
    }
    return [
      'wind-of-nature',
      'chastise-pauldron',
      'blade-armor',
      'rose-gold-meteor',
      'malefic-roar',
      'immortality',
    ];
  }

  if (mode === 'anti_magic') {
    if (p.isTankOrBruiser || p.isPureSupport) {
      return [
        'valkyrie-s-shield',
        'radiant-armor',
        'oracle',
        'dominance-ice',
        'twilight-armor',
        'immortality',
      ];
    }
    if (dmgMag) {
      return [
        'valkyrie-s-shield',
        'radiant-armor',
        'winter-crown',
        'blood-wings',
        'divine-glaive',
        'genius-wand',
      ];
    }
    return [
      'rose-gold-meteor',
      'valkyrie-s-shield',
      'radiant-armor',
      'malefic-roar',
      'hunter-strike',
      'immortality',
    ];
  }

  if (mode === 'survival') {
    if (p.isPureTank || p.isPureSupport) {
      return [
        'immortality',
        'twilight-armor',
        'guardian-helmet',
        'dominance-ice',
        'valkyrie-s-shield',
        'queen-s-wings',
      ];
    }
    if (dmgMag) {
      return [
        'winter-crown',
        'immortality',
        'blood-wings',
        'queen-s-wings',
        'divine-glaive',
        'glowing-wand',
      ];
    }
    if (p.isMarksman) {
      return [
        'wind-of-nature',
        'rose-gold-meteor',
        'immortality',
        'haas-claws',
        'malefic-roar',
        'winter-crown',
      ];
    }
    return [
      'immortality',
      'queen-s-wings',
      'rose-gold-meteor',
      'winter-crown',
      'war-axe',
      'brute-force-breastplate',
    ];
  }

  // full_tank
  const favorMagicDef = enemy.metrics.magicDamage > enemy.metrics.physicalDamage;
  return favorMagicDef
    ? [
        'valkyrie-s-shield',
        'radiant-armor',
        'dominance-ice',
        'twilight-armor',
        'guardian-helmet',
        'immortality',
      ]
    : [
        'dominance-ice',
        'antique-cuirass',
        'blade-armor',
        'valkyrie-s-shield',
        'twilight-armor',
        'immortality',
      ];
}

function buildItemReason(item: NormalizedItem, mode: BuildModeId, isCore: boolean, enemy: EnemyCompositionAnalysis): string {
  const summary = item.summary ? `${item.summary}. ` : '';
  if (mode === 'anti_heal' && item.tags.antiHeal) {
    return `${summary}Memangkas efektivitas heal, lifesteal, dan shield lawan hingga 60%.`;
  }
  if (mode === 'anti_tank' && item.tags.antiTank) {
    return `${summary}Menembus Defense tinggi atau mengikis HP tebal frontline lawan.`;
  }
  if (mode === 'anti_crit_as' && (item.tags.antiCrit || item.tags.antiAttackSpeed || item.slug === 'wind-of-nature')) {
    return `${summary}Mengurangi ancaman Attack Speed, Critical, dan Basic Attack lawan.`;
  }
  if (mode === 'anti_magic' && item.tags.magicDef) {
    return `${summary}Menahan ledakan maupun DPS Magic lawan (${enemy.metrics.magicDamage >= 55 ? 'ancaman Magic tinggi terdeteksi' : 'proteksi magic'}).`;
  }
  if (mode === 'survival' && item.tags.antiBurst) {
    return `${summary}Menjaga peluang bertahan hidup saat terkena fokus burst atau teamfight late game.`;
  }
  if (mode === 'full_tank' && (item.tags.physDef || item.tags.magicDef || item.tags.hpBonus)) {
    return `${summary}Memaksimalkan ketahanan garis depan untuk menyerap damage tim lawan.`;
  }
  if (isCore) {
    return `${summary}Dipilih sebagai core utama dari data penggunaan meta hero pada lane ini.`;
  }
  return `${summary}Melengkapi komposisi 6 slot agar sinergi stat dan efek pasif tetap optimal.`;
}

function resolveEmblemAndSpell(
  hero: NormalizedHeroDetail,
  usage: NormalizedUsageBuild | null,
  emblems: NormalizedEmblem[],
  spells: NormalizedSpell[],
  enemy: EnemyCompositionAnalysis,
  lane: string,
  mode: BuildModeId
) {
  const p = getHeroProfile(hero);

  // Emblem
  let targetEmblemName = usage?.emblem || '';
  if (mode === 'full_tank') targetEmblemName = 'Tank';
  if (!targetEmblemName || targetEmblemName.toLowerCase() === 'all') {
    if (p.isPureTank) targetEmblemName = 'Tank';
    else if (p.isPureSupport) targetEmblemName = 'Support';
    else if (p.isMarksman) targetEmblemName = 'Marksman';
    else if (p.isMage) targetEmblemName = 'Mage';
    else if (p.isAssassin) targetEmblemName = 'Assassin';
    else targetEmblemName = 'Fighter';
  }
  const foundEmblem =
    emblems.find((e) => e.role.toLowerCase() === targetEmblemName.toLowerCase()) ||
    emblems.find((e) => e.name.toLowerCase().includes(targetEmblemName.toLowerCase())) ||
    emblems[0] ||
    null;

  // Talents
  const defaultTalents = p.isPureTank
    ? ['Vitality', 'Tenacity', 'Concussive Blast']
    : p.isPureSupport
    ? ['Inspire', 'Tenacity', 'Focusing Mark']
    : p.isMarksman
    ? ['Fatal', 'Weapons Master', 'Quantum Charge']
    : p.isMagicDamage
    ? ['Rupture', 'Bargain Hunter', 'Lethal Ignition']
    : ['Rupture', 'Festival of Blood', 'Brave Smite'];
  const talents = usage && usage.talents.length === 3 ? usage.talents : defaultTalents;

  // Battle Spell
  let spellName = usage?.spell || '';
  if (lane.toLowerCase() === 'jungle') {
    spellName = 'Retribution';
  } else if (!p.isTankOrBruiser && enemy.metrics.crowdControl >= 60) {
    spellName = 'Purify';
  } else if (!spellName) {
    spellName = p.isPureSupport ? 'Revitalize' : p.isPureTank ? 'Flicker' : 'Flicker';
  }

  const foundSpell =
    spells.find((s) => s.name.toLowerCase() === spellName.toLowerCase()) ||
    spells.find((s) => s.name.toLowerCase() === 'flicker') ||
    spells[0] ||
    null;

  const altSpell =
    enemy.metrics.crowdControl >= 50 && foundSpell?.slug !== 'purify'
      ? spells.find((s) => s.slug === 'purify') || null
      : p.isTankOrBruiser && foundSpell?.slug !== 'vengeance'
      ? spells.find((s) => s.slug === 'vengeance') || null
      : spells.find((s) => s.slug === 'flicker' && s.slug !== foundSpell?.slug) || null;

  return {
    emblem: foundEmblem
      ? {
          slug: foundEmblem.slug,
          name: foundEmblem.name,
          role: foundEmblem.role,
          image: foundEmblem.image,
          reason:
            mode === 'full_tank'
              ? 'Dipilih untuk mendukung ketahanan HP & Defense penuh.'
              : foundEmblem.bestFor || `Cocok dengan peran ${hero.roles.join(' / ')}.`,
        }
      : null,
    talents,
    spell: foundSpell
      ? {
          slug: foundSpell.slug,
          name: foundSpell.name,
          cooldown: foundSpell.cooldown,
          image: foundSpell.image,
          reason:
            foundSpell.slug === 'purify'
              ? `Direkomendasikan karena tekanan CC lawan cukup tinggi (${enemy.metrics.crowdControl}/100).`
              : foundSpell.slug === 'retribution'
              ? 'Wajib untuk Jungler guna mengamankan objektif Turtle, Lord, dan kecepatan farm.'
              : foundSpell.bestFor || `Pilihan spell utama dari pola penggunaan ${hero.name} di lane ${lane}.`,
        }
      : null,
    altSpell,
    foundSpellFull: foundSpell,
  };
}

function generateAll8BuildModes(
  hero: NormalizedHeroDetail,
  builds: NormalizedUsageBuild[],
  items: NormalizedItem[],
  emblems: NormalizedEmblem[],
  spells: NormalizedSpell[],
  lane: string,
  rank: SupportedRank,
  enemy: EnemyCompositionAnalysis,
  playstyle: CoachPlaystyle
): {
  modes: Record<BuildModeId, BuildModeResult>;
  modeOrder: BuildModeId[];
  recommendedMode: BuildModeId;
  spellSuggestion: CoachRecommendationResponse['spellSuggestion'];
} {
  const { resolve } = buildItemLookup(items);
  const tier3Pool = items.filter((i) => i.isTier3 && !i.isBoot && !i.isPotion);
  const usage = selectBestUsageBuild(builds, lane, rank);
  const usageCoreItems = (usage?.coreItems || []).map((n) => resolve(n)).filter((x): x is NormalizedItem => Boolean(x && !x.isBoot));

  const profile = getHeroProfile(hero);
  const resultModes = {} as Record<BuildModeId, BuildModeResult>;
  const seenSignatures = new Set<string>();

  for (const def of MODE_DEFINITIONS) {
    const mode = def.id;
    const bootChoice = chooseBootsSlug(hero, mode, enemy, playstyle);
    const bootItem = resolve(bootChoice.slug) || items.find((i) => i.isBoot)!;

    const chosenNonBoots: Array<{ item: NormalizedItem; isCore: boolean }> = [];
    const chosenSlugs = new Set<string>([bootItem.slug]);

    const addCandidate = (cand: NormalizedItem | null, isCore: boolean) => {
      if (!cand || cand.isBoot || cand.isPotion) return;
      if (chosenSlugs.has(cand.slug) || chosenNonBoots.length >= 5) return;
      chosenSlugs.add(cand.slug);
      chosenNonBoots.push({ item: cand, isCore });
    };

    const modePoolSlugs = getPreferredPoolSlugs(mode, hero, enemy);

    if (mode === 'standard') {
      // Gunakan 3 item inti usage terlebih dahulu, lalu lengkapi ke 5 non-boot items
      for (const uItem of usageCoreItems) addCandidate(uItem, true);
      for (const slug of modePoolSlugs) addCandidate(resolve(slug), false);
    } else if (mode === 'full_tank') {
      // Mode Full Tank memprioritaskan defense penuh sesuai ancaman musuh
      for (const slug of modePoolSlugs) addCandidate(resolve(slug), false);
    } else {
      // Mode situasional lain: ambil maksimal 2 item inti dari usage (untuk menjaga identitas hero) lalu isi 3+ item khas mode
      const keepCoreLimit = mode === 'anti_crit_as' || mode === 'anti_magic' ? 2 : 2;
      const incompatibleFilter = (it: NormalizedItem) => {
        if (mode === 'anti_tank' && !profile.isPureTank && profile.isPhysicalDamage && it.tags.burst && !it.tags.antiTank && chosenNonBoots.length >= 2) {
          return false;
        }
        return true;
      };

      // Utamakan item khas mode dulu (minimal 2 slot pertama atau setelah 1-2 core)
      const firstModeItem = resolve(modePoolSlugs[0]);
      if (firstModeItem) addCandidate(firstModeItem, false);

      let kept = 0;
      for (const uItem of usageCoreItems) {
        if (kept >= keepCoreLimit) break;
        if (incompatibleFilter(uItem)) {
          addCandidate(uItem, true);
          kept++;
        }
      }

      for (const slug of modePoolSlugs) {
        addCandidate(resolve(slug), false);
      }
    }

    // Lengkapi bila masih kurang dari 5 non-boot items dari tier3Pool
    for (const fallbackItem of tier3Pool) {
      if (chosenNonBoots.length >= 5) break;
      if (profile.isPureTank || profile.isPureSupport) {
        if (fallbackItem.category === 'Defense' || fallbackItem.tags.utilityRoam) addCandidate(fallbackItem, false);
      } else if (profile.isMagicDamage) {
        if (fallbackItem.category.includes('Magic') || fallbackItem.category === 'Defense') addCandidate(fallbackItem, false);
      } else {
        if (fallbackItem.category.includes('Attack') || fallbackItem.category === 'Defense') addCandidate(fallbackItem, false);
      }
    }

    // Pastikan setiap mode unik vs mode lain (tidak ada 2 tab dengan 6 item identik)
    let signature = [bootItem.slug, ...chosenNonBoots.map((c) => c.item.slug)].sort().join('|');
    if (seenSignatures.has(signature)) {
      for (const slug of modePoolSlugs) {
        const candidate = resolve(slug);
        if (candidate && !chosenSlugs.has(candidate.slug)) {
          // Tukar slot terakhir dengan item khas mode yang belum dipakai
          const removed = chosenNonBoots.pop();
          if (removed) chosenSlugs.delete(removed.item.slug);
          chosenSlugs.add(candidate.slug);
          chosenNonBoots.push({ item: candidate, isCore: false });
          signature = [bootItem.slug, ...chosenNonBoots.map((c) => c.item.slug)].sort().join('|');
          if (!seenSignatures.has(signature)) break;
        }
      }
    }
    seenSignatures.add(signature);

    // Susun urutan pembelian 1..6:
    // Slot 1: Sepatu -> Slot 2-4: Core / Mid-game power spike -> Slot 5-6: Pen / Late-game / Survival
    const orderedNonBoots = [...chosenNonBoots].sort((a, b) => {
      const scoreOrder = (entry: { item: NormalizedItem; isCore: boolean }) => {
        if (entry.item.slug === 'immortality' || entry.item.slug === 'winter-crown' || entry.item.slug === 'blood-wings') return 90;
        if (entry.item.slug === 'blade-of-despair' || entry.item.slug === 'holy-crystal' || entry.item.slug === 'divine-glaive' || entry.item.slug === 'malefic-roar') return 70;
        if (entry.isCore) return 20;
        if (entry.item.tags.antiHeal) return 30;
        return 50;
      };
      return scoreOrder(a) - scoreOrder(b);
    });

    const sixItems: BuildSlotItem[] = [
      {
        order: 1,
        slug: bootItem.slug,
        name: bootItem.name,
        category: bootItem.category,
        price: bootItem.price,
        bonus: bootItem.bonus,
        unique: bootItem.unique,
        passive: bootItem.passive,
        active: bootItem.active,
        summary: bootItem.summary,
        image: bootItem.image,
        reason: bootChoice.reason,
        isCoreFromUsage: false,
      },
      ...orderedNonBoots.map((entry, idx) => ({
        order: idx + 2,
        slug: entry.item.slug,
        name: entry.item.name,
        category: entry.item.category,
        price: entry.item.price,
        bonus: entry.item.bonus,
        unique: entry.item.unique,
        passive: entry.item.passive,
        active: entry.item.active,
        summary: entry.item.summary,
        image: entry.item.image,
        reason: buildItemReason(entry.item, mode, entry.isCore, enemy),
        isCoreFromUsage: entry.isCore,
      })),
    ];

    const totalGold = sixItems.reduce((sum, s) => sum + (s.price || 0), 0);
    const { emblem, talents, spell } = resolveEmblemAndSpell(hero, usage, emblems, spells, enemy, lane, mode);

    let roleNote: string | null = null;
    if (mode === 'anti_tank' && profile.isPureTank) {
      roleNote = 'Sebagai Tank murni, prioritas Anti-Tank Anda berfokus pada pengurang heal/shield (Dominance Ice) & damage area utilitas tanpa meninggalkan ketahanan frontline.';
    } else if (mode === 'burst_damage' && profile.isPureTank) {
      roleNote = 'Tank murni tidak dianjurkan memakai item pure damage Marksman/Mage; mode ini berfokus pada Cooldown Reduction ultimate & inisiasi agresif.';
    } else if (mode === 'full_tank' && !profile.isTankOrBruiser) {
      roleNote = 'Mode Full Tank adalah opsi defensif ekstrem bila tim sangat membutuhkan tambahan badan atau posisi terdesak.';
    }

    resultModes[mode] = {
      modeId: mode,
      modeLabel: def.label,
      modeDescription: def.description,
      totalGold,
      items: sixItems,
      emblem,
      talents,
      spell,
      usageBasis: usage
        ? {
            lane: usage.lane,
            rank: usage.rank,
            winRate: usage.winRate,
            pickRate: usage.pickRate,
            source: usage.source,
          }
        : null,
      roleNote,
    };
  }

  // Tentukan recommendedMode berdasarkan enemy analysis & playstyle
  let recommendedMode: BuildModeId = 'standard';
  if (playstyle === 'anti_tank' || enemy.metrics.highHpDefense >= 60) {
    recommendedMode = 'anti_tank';
  } else if (enemy.metrics.healingRegen >= 55 || enemy.metrics.shield >= 60) {
    recommendedMode = 'anti_heal';
  } else if (playstyle === 'anti_burst' || enemy.metrics.burst >= 65) {
    recommendedMode = 'survival';
  } else if (enemy.metrics.magicDamage >= 65 && enemy.metrics.magicDamage > enemy.metrics.physicalDamage) {
    recommendedMode = 'anti_magic';
  } else if (enemy.metrics.criticalDamage >= 60 || enemy.metrics.attackSpeed >= 65) {
    recommendedMode = 'anti_crit_as';
  } else if (playstyle === 'durable') {
    recommendedMode = profile.isPureTank || profile.isFighter ? 'full_tank' : 'survival';
  } else if (playstyle === 'max_damage') {
    recommendedMode = 'burst_damage';
  }

  const spellPack = resolveEmblemAndSpell(hero, usage, emblems, spells, enemy, lane, recommendedMode);

  return {
    modes: resultModes,
    modeOrder: MODE_DEFINITIONS.map((m) => m.id),
    recommendedMode,
    spellSuggestion: {
      recommended: spellPack.foundSpellFull,
      reason: spellPack.spell?.reason || 'Battle Spell disesuaikan dengan lane & ancaman lawan.',
      alternative: spellPack.altSpell,
      alternativeReason: spellPack.altSpell
        ? spellPack.altSpell.slug === 'purify'
          ? 'Gunakan jika lawan memiliki skill crowd control pengunci yang sulit dihindari.'
          : spellPack.altSpell.slug === 'vengeance'
          ? 'Efektif memantulkan DPS jika lawan banyak mengandalkan Basic Attack berkelanjutan.'
          : 'Opsi mobilitas/reposisi darurat di dalam teamfight.'
        : null,
    },
  };
}

// ============================================================================
// Situational Item Replacement Engine (ITEM SEBELUM -> ITEM PENGGANTI)
// ============================================================================

export function formatItemEffectText(item: NormalizedItem): string {
  const parts: string[] = [];
  if (item.bonus) parts.push(`Stat: ${item.bonus}`);
  if (item.unique) parts.push(`Unik: ${item.unique}`);
  if (item.passive) parts.push(`Pasif: ${item.passive}`);
  if (item.active) parts.push(`Aktif: ${item.active}`);
  return parts.join(' · ') || item.summary || 'Efek tersedia di katalog item.';
}

function toSlotItem(item: NormalizedItem, order: number, reason: string): BuildSlotItem {
  return {
    order,
    slug: item.slug,
    name: item.name,
    category: item.category,
    price: item.price,
    bonus: item.bonus,
    unique: item.unique,
    passive: item.passive,
    active: item.active,
    summary: item.summary,
    image: item.image,
    reason,
    isCoreFromUsage: false,
  };
}

function generateSituationalReplacements(
  hero: NormalizedHeroDetail,
  standardBuild: BuildModeResult,
  items: NormalizedItem[],
  enemy: EnemyCompositionAnalysis,
  playstyle: CoachPlaystyle
): SituationalReplacement[] {
  const { resolve } = buildItemLookup(items);
  const profile = getHeroProfile(hero);
  const replacements: SituationalReplacement[] = [];
  const baseItems = standardBuild.items;
  const usedAfterSlugs = new Set<string>();

  const findReplaceableSlot = (predicate: (slot: BuildSlotItem) => boolean): BuildSlotItem => {
    const reversed = [...baseItems].reverse();
    return reversed.find((s) => s.order > 1 && predicate(s)) || baseItems[baseItems.length - 1];
  };

  const pushReplacement = (cfg: {
    id: string;
    priority: SituationalReplacement['priority'];
    beforeSlot: BuildSlotItem;
    afterSlug: string;
    condition: string;
    benefitsAndTradeoffs: string;
    whenToBuy: string;
  }) => {
    const afterItem = resolve(cfg.afterSlug);
    if (!afterItem) return;
    if (cfg.beforeSlot.slug === afterItem.slug || usedAfterSlugs.has(afterItem.slug)) return;
    if (baseItems.some((b) => b.slug === afterItem.slug && b.order === cfg.beforeSlot.order)) return;
    usedAfterSlugs.add(afterItem.slug);

    replacements.push({
      id: cfg.id,
      priority: cfg.priority,
      slotOrder: cfg.beforeSlot.order,
      condition: cfg.condition,
      beforeItem: cfg.beforeSlot,
      afterItem: toSlotItem(afterItem, cfg.beforeSlot.order, cfg.condition),
      replacementEffect: formatItemEffectText(afterItem),
      benefitsAndTradeoffs: cfg.benefitsAndTradeoffs,
      whenToBuy: cfg.whenToBuy,
    });
  };

  // 1. Heavy CC -> Tough Boots
  if (enemy.metrics.crowdControl >= 50 || playstyle === 'durable') {
    const bootSlot = baseItems[0];
    if (bootSlot && bootSlot.slug !== 'tough-boots') {
      pushReplacement({
        id: 'cc-boots',
        priority: enemy.metrics.crowdControl >= 65 ? 'kritis' : 'tinggi',
        beforeSlot: bootSlot,
        afterSlug: 'tough-boots',
        condition: `Komposisi lawan memiliki Crowd Control tinggi (${enemy.metrics.crowdControl}/100) yang berisiko mengunci pergerakan Anda.`,
        benefitsAndTradeoffs:
          'Keuntungan: Mengurangi durasi stun/slow 25% + Magic Defense awal. Pengorbanan: Kehilangan stat Penetration/Cooldown/Physical Armor awal dari sepatu sebelumnya.',
        whenToBuy: 'Early Game (Slot 1, segera setelah item tier 1 sepatu).',
      });
    }
  }

  // 2. High Healing / Shield -> Anti-Heal sesuai role
  if (enemy.metrics.healingRegen >= 45 || enemy.metrics.shield >= 45) {
    const targetAntiHealSlug =
      profile.isPureTank || profile.isPureSupport || profile.isFighter
        ? 'dominance-ice'
        : profile.isMagicDamage
        ? 'glowing-wand'
        : 'sea-halberd';
    const before = findReplaceableSlot((s) => !s.isCoreFromUsage && !s.slug.includes('immortality'));
    pushReplacement({
      id: 'anti-heal-swap',
      priority: enemy.metrics.healingRegen >= 65 ? 'kritis' : 'tinggi',
      beforeSlot: before,
      afterSlug: targetAntiHealSlug,
      condition: `Lawan memiliki potensi healing/regen (${enemy.metrics.healingRegen}/100) atau shield (${enemy.metrics.shield}/100) yang kuat.`,
      benefitsAndTradeoffs:
        'Keuntungan: Memangkas pemulihan HP & shield lawan menjadi 60%. Pengorbanan: Mengganti satu slot stat defensif/burst murni demi kontrol sustain.',
      whenToBuy: 'Early–Mid Game (sebelum teamfight objektif Turtle ke-2 / perebutan Lord pertama).',
    });
  }

  // 3. Sangat Tanky -> Penetration / %HP sesuai role (jangan paksa full damage pada Tank murni)
  if (enemy.metrics.highHpDefense >= 50 || playstyle === 'anti_tank') {
    if (profile.isPureTank) {
      const before = findReplaceableSlot((s) => s.slug !== 'dominance-ice');
      pushReplacement({
        id: 'tank-vs-tanky',
        priority: 'sedang',
        beforeSlot: before,
        afterSlug: 'cursed-helmet',
        condition: `Lawan banyak memakai hero tebal (${enemy.metrics.highHpDefense}/100), sehingga duel frontline berlangsung lama.`,
        benefitsAndTradeoffs:
          'Keuntungan: Menambah HP + Magic Defense sekaligus membakar HP area di sekitar Anda dan mempercepat clear wave. Pengorbanan: Tidak memberi Physical Defense murni.',
        whenToBuy: 'Mid Game (Slot 3 atau 4).',
      });
    } else if (profile.isMagicDamage) {
      const targetAntiTank = enemy.metrics.highHpDefense >= 65 ? 'wishing-lantern' : 'divine-glaive';
      const before = findReplaceableSlot((s) => !s.slug.includes('glowing-wand'));
      pushReplacement({
        id: 'magic-anti-tank',
        priority: 'tinggi',
        beforeSlot: before,
        afterSlug: targetAntiTank,
        condition: `Frontline lawan memiliki Magic Defense & HP tebal (${enemy.metrics.highHpDefense}/100).`,
        benefitsAndTradeoffs:
          targetAntiTank === 'wishing-lantern'
            ? 'Keuntungan: Setiap 900 Magic Damage memicu serangan tambahan sebesar 8% Current HP lawan. Pengorbanan: Mengurangi burst instan pada target tipis.'
            : 'Keuntungan: Memberi hingga 60% total Magic Penetration terhadap lawan ber-defense tinggi. Pengorbanan: Base Magic Power lebih rendah dari Holy Crystal.',
        whenToBuy: 'Mid–Late Game (Slot 4 atau 5 saat frontline lawan mulai jadi item defense).',
      });
    } else {
      const targetAntiTank = profile.isMarksman || profile.usesBasicAttack ? 'demon-hunter-sword' : 'malefic-roar';
      const before = findReplaceableSlot((s) => !s.slug.includes('malefic-roar'));
      pushReplacement({
        id: 'phys-anti-tank',
        priority: 'tinggi',
        beforeSlot: before,
        afterSlug: targetAntiTank,
        condition: `Lawan memiliki komposisi hero tebal dengan HP & Physical Defense tinggi (${enemy.metrics.highHpDefense}/100).`,
        benefitsAndTradeoffs:
          targetAntiTank === 'demon-hunter-sword'
            ? 'Keuntungan: Basic Attack memberi bonus 8% dari Current HP target + Lifesteal berkelanjutan. Pengorbanan: Tidak menambah Critical Chance.'
            : 'Keuntungan: Memberi Physical Penetration persentase tinggi untuk menembus armor tebal. Pengorbanan: Tidak memberi Attack Speed maupun Lifesteal.',
        whenToBuy: 'Mid–Late Game (Slot 4 atau 5).',
      });
    }
  } else if (enemy.enemyCount > 0 && enemy.metrics.highHpDefense < 35 && !profile.isPureTank && !profile.isPureSupport) {
    // 4. Lawan Squishy -> Upgrade ke Burst / Flat Penetration (bukan untuk Tank murni)
    const burstTarget = profile.isMagicDamage ? 'genius-wand' : 'blade-of-the-heptaseas';
    const before = findReplaceableSlot((s) => s.slug === 'malefic-roar' || s.slug === 'divine-glaive' || !s.isCoreFromUsage);
    pushReplacement({
      id: 'squishy-burst-swap',
      priority: 'sedang',
      beforeSlot: before,
      afterSlug: burstTarget,
      condition: 'Komposisi lawan cenderung tipis (squishy) dan tidak menumpuk banyak item Defense.',
      benefitsAndTradeoffs:
        'Keuntungan: Flat Penetration & burst awal jauh lebih efektif menghapus HP target tipis dibanding item persentase armor. Pengorbanan: Lebih lambat menembus tank jika lawan tiba-tiba membeli armor late game.',
      whenToBuy: 'Early–Mid Game (Slot 2 atau 3 untuk snowball cepat).',
    });
  }

  // 5. Dominan Magic Damage -> Valkyrie's Shield / Radiant Armor / Rose Gold
  if (enemy.metrics.magicDamage >= 55) {
    const magicCounterSlug =
      !profile.isTankOrBruiser && profile.isPhysicalDamage
        ? 'rose-gold-meteor'
        : enemy.metrics.burst >= 45
        ? 'valkyrie-s-shield'
        : 'radiant-armor';
    const before = findReplaceableSlot((s) => s.category === 'Defense' || !s.isCoreFromUsage);
    pushReplacement({
      id: 'magic-defense-swap',
      priority: enemy.metrics.magicDamage >= 70 ? 'kritis' : 'tinggi',
      beforeSlot: before,
      afterSlug: magicCounterSlug,
      condition: `Ancaman Magic lawan dominan (${enemy.metrics.magicDamage}/100)${enemy.metrics.burst >= 45 ? ' dengan tipe burst tinggi' : ' dengan DPS magic berkelanjutan'}.`,
      benefitsAndTradeoffs:
        magicCounterSlug === 'valkyrie-s-shield'
          ? 'Keuntungan: Meredam 25% Magic Damage selama 3 detik untuk menahan skill burst pertama. Pengorbanan: Memerlukan jeda 5 detik di luar kombat untuk reset pasif.'
          : magicCounterSlug === 'radiant-armor'
          ? 'Keuntungan: Stack Magic Defense bertambah tiap menerima Magic Damage beruntun. Pengorbanan: Kurang optimal terhadap satu serangan burst instan dibanding Valkyrie\'s Shield.'
          : 'Keuntungan: Memberi shield penyelamat saat HP rendah sekaligus tambahan Physical Attack & Lifesteal. Pengorbanan: Magic Defense dasar lebih kecil dari item Tank penuh.',
      whenToBuy: 'Mid Game (Slot 3 atau 4 segera setelah Mage/Assassin Magic lawan mulai mendominasi).',
    });
  }

  // 6. Dominan Physical / Crit / Attack Speed -> Blade Armor / Chastise Pauldron / Antique Cuirass / Wind of Nature
  if (enemy.metrics.physicalDamage >= 55 || enemy.metrics.criticalDamage >= 50 || enemy.metrics.attackSpeed >= 50) {
    let physCounterSlug = 'antique-cuirass';
    if (!profile.isTankOrBruiser && profile.isMarksman) {
      physCounterSlug = 'wind-of-nature';
    } else if (enemy.metrics.criticalDamage >= 50) {
      physCounterSlug = 'blade-armor';
    } else if (enemy.metrics.attackSpeed >= 50) {
      physCounterSlug = 'chastise-pauldron';
    }

    const before = findReplaceableSlot((s) => s.category === 'Defense' || s.order === 6 || !s.isCoreFromUsage);
    pushReplacement({
      id: 'phys-defense-swap',
      priority: enemy.metrics.physicalDamage >= 70 ? 'tinggi' : 'sedang',
      beforeSlot: before,
      afterSlug: physCounterSlug,
      condition:
        physCounterSlug === 'wind-of-nature'
          ? 'Lawan didominasi Physical Burst/Basic Attack yang mengincar Marksman.'
          : physCounterSlug === 'blade-armor'
          ? `Lawan memiliki ancaman Critical tinggi (${enemy.metrics.criticalDamage}/100).`
          : physCounterSlug === 'chastise-pauldron'
          ? `Lawan mengandalkan Attack Speed tinggi (${enemy.metrics.attackSpeed}/100).`
          : `Lawan didominasi Physical Damage berbasis skill (${enemy.metrics.physicalDamage}/100).`,
      benefitsAndTradeoffs:
        physCounterSlug === 'wind-of-nature'
          ? 'Keuntungan: Aktif Wind Chant kebal 100% dari semua Physical Damage selama 2 detik (Ranged). Pengorbanan: Tetap rentan terhadap Magic/True Damage dan butuh ketepatan timing tombol aktif.'
          : physCounterSlug === 'blade-armor'
          ? 'Keuntungan: Memantulkan Basic Attack serta mengurangi Critical Damage 20%. Pengorbanan: Tidak memberi tambahan Max HP.'
          : physCounterSlug === 'chastise-pauldron'
          ? 'Keuntungan: +900 HP, memperlambat Attack Speed penyerang ke 75%, plus pemulihan darurat saat HP < 30%. Pengorbanan: Physical Defense dasar lebih rendah dari Blade Armor.'
          : 'Keuntungan: Menekan Physical Damage penyerang berbasis skill hingga 18% (3 stack). Pengorbanan: Kurang efektif terhadap Basic Attack DPS murni.',
      whenToBuy: 'Mid–Late Game (Slot 4 atau 5 saat core Physical lawan memiliki 2–3 item).',
    });
  }

  // 6b. Ancaman Burst Tinggi / Playstyle Anti-Burst -> Winter Crown / Twilight Armor / Queen's Wings / Immortality
  if (enemy.metrics.burst >= 55 || playstyle === 'anti_burst') {
    const burstCounterCandidates = profile.isPureTank
      ? ['twilight-armor', 'valkyrie-s-shield', 'immortality']
      : profile.isMagicDamage
      ? ['winter-crown', 'blood-wings', 'immortality', 'queen-s-wings']
      : profile.isMarksman
      ? ['wind-of-nature', 'rose-gold-meteor', 'immortality']
      : ['queen-s-wings', 'rose-gold-meteor', 'immortality', 'winter-crown'];
    const targetBurstSlug =
      burstCounterCandidates.find((c) => !baseItems.some((b) => b.slug === c)) || burstCounterCandidates[0];
    const before = findReplaceableSlot((s) => s.slug !== targetBurstSlug && (!s.isCoreFromUsage || s.order >= 5));
    pushReplacement({
      id: 'anti-burst-swap',
      priority: enemy.metrics.burst >= 70 ? 'kritis' : 'tinggi',
      beforeSlot: before,
      afterSlug: targetBurstSlug,
      condition: `Ancaman Burst lawan tinggi (${enemy.metrics.burst}/100) yang berisiko menumbangkan Anda dalam satu combo.`,
      benefitsAndTradeoffs:
        targetBurstSlug === 'winter-crown'
          ? 'Keuntungan: Efek aktif Frozen memberi kekebalan penuh 2 detik untuk menghindari skill burst utama lawan. Pengorbanan: Tidak bisa bergerak/menggunakan skill saat efek beku aktif.'
          : targetBurstSlug === 'twilight-armor'
          ? 'Keuntungan: Memangkas kelebihan damage instan di atas 500 poin serta memberi 1200 HP. Pengorbanan: Tidak memberi Cooldown Reduction maupun Magic Defense.'
          : targetBurstSlug === 'queen-s-wings'
          ? 'Keuntungan: Damage Reduction 30% saat HP di bawah 40% serta memulihkan HP saat tersudut. Pengorbanan: Cooldown pasif cukup lama (60 detik).'
          : 'Keuntungan: Menambah lapisan proteksi atau kesempatan kedua ketika diincar assassin/mage burst lawan. Pengorbanan: Mengganti satu slot stat ofensif/utilitas.',
      whenToBuy: 'Mid–Late Game (Slot 5 atau 6 sebelum teamfight penentuan Lord).',
    });
  }

  // 7. Pastikan selalu ada minimal 1 rekomendasi pergantian kontekstual sesuai playstyle jika belum ada swap
  if (replacements.length === 0) {
    const fallbackCandidates =
      playstyle === 'sustain'
        ? profile.isPureTank || profile.isPureSupport
          ? ['oracle', 'guardian-helmet', 'queen-s-wings']
          : profile.isMagicDamage
          ? ['concentrated-energy', 'ice-queen-wand', 'winter-crown']
          : ['haas-claws', 'endless-battle', 'queen-s-wings']
        : profile.isPureTank
        ? ['twilight-armor', 'guardian-helmet', 'oracle', 'immortality']
        : profile.isMagicDamage
        ? ['winter-crown', 'blood-wings', 'immortality', 'divine-glaive']
        : ['immortality', 'rose-gold-meteor', 'winter-crown', 'queen-s-wings'];

    const chosenFallback =
      fallbackCandidates.find((c) => !baseItems.some((b) => b.slug === c)) || fallbackCandidates[0];
    const before = findReplaceableSlot((s) => s.order >= 5 && s.slug !== chosenFallback);
    pushReplacement({
      id: playstyle === 'sustain' ? 'playstyle-sustain' : 'late-survival',
      priority: 'sedang',
      beforeSlot: before,
      afterSlug: chosenFallback,
      condition:
        playstyle === 'sustain'
          ? 'Penyesuaian gaya bermain Sustain / Regen agar tahan lebih lama di skirmish beruntun.'
          : 'Persiapan teamfight krusial Late Game (Lord & perebutan base) agar tidak langsung tersingkir saat inisiasi.',
      benefitsAndTradeoffs:
        'Keuntungan: Menambah fleksibilitas ketahanan atau daya pulih pada fase akhir pertandingan. Pengorbanan: Menukar sebagian utilitas/stat pada slot penutup demi keamanan ekstra.',
      whenToBuy: 'Mid–Late Game (Slot 5 atau 6 saat masuk fase objektif krusial).',
    });
  }

  return replacements.slice(0, 5);
}

// ============================================================================
// Public Orchestrator for /api/mlbb-coach/recommend
// ============================================================================

export async function buildCoachRecommendation(params: {
  hero: string;
  lane?: string;
  rank?: string;
  enemyHeroes?: string[];
  enemyCharacteristics?: string[];
  preferredPlaystyle?: string;
}): Promise<CoachRecommendationResponse> {
  const rank = normalizeRank(params.rank);
  const playstyle = normalizePlaystyle(params.preferredPlaystyle);

  const [heroDetail, buildsPack, itemsPack, emblemsPack, spellsPack, patchInfo, roneComp] = await Promise.all([
    getHeroDetail(params.hero),
    getHeroBuilds(params.hero),
    getAllItems(),
    getAllEmblems(),
    getAllSpells(),
    getPatchInfo(),
    getRoneRankComparison(),
  ]);

  const availableLanes = Array.from(
    new Set([
      ...heroDetail.lanes,
      ...buildsPack.builds.map((b) => b.lane),
    ].filter(Boolean))
  );
  const selectedLane =
    (params.lane && availableLanes.find((l) => l.toLowerCase() === params.lane!.trim().toLowerCase())) ||
    params.lane?.trim() ||
    availableLanes[0] ||
    'Roam';

  const [counters, enemyAnalysis] = await Promise.all([
    getHeroCounters(heroDetail.slug, rank),
    analyzeEnemyComposition(heroDetail, params.enemyHeroes || [], params.enemyCharacteristics || []),
  ]);

  const modePack = generateAll8BuildModes(
    heroDetail,
    buildsPack.builds,
    itemsPack.items,
    emblemsPack.emblems,
    spellsPack.spells,
    selectedLane,
    rank,
    enemyAnalysis,
    playstyle
  );

  const replacements = generateSituationalReplacements(
    heroDetail,
    modePack.modes.standard,
    itemsPack.items,
    enemyAnalysis,
    playstyle
  );

  // Alternative builds dari data penggunaan (dedup, hingga 3)
  const { resolve } = buildItemLookup(itemsPack.items);
  const rankMatches = buildsPack.builds.filter((b) => b.rank === rank || b.rank === 'all');
  const sortedAlt = [...(rankMatches.length ? rankMatches : buildsPack.builds)]
    .sort((a, b) => ((b.winRate || 0) + (b.pickRate || 0)) - ((a.winRate || 0) + (a.pickRate || 0)))
    .slice(0, 4);

  const alternativeBuilds = sortedAlt.map((b) => ({
    lane: b.lane,
    rank: b.rank,
    emblem: b.emblem,
    talents: b.talents,
    spell: b.spell,
    winRate: b.winRate,
    pickRate: b.pickRate,
    source: b.source,
    items: b.coreItems
      .map((n) => resolve(n))
      .filter((x): x is NormalizedItem => Boolean(x))
      .map((it) => ({
        slug: it.slug,
        name: it.name,
        price: it.price,
        image: it.image,
      })),
  }));

  const nowIso = new Date().toISOString();

  return {
    success: true,
    hero: heroDetail,
    lane: selectedLane,
    rank,
    playstyle,
    playstyleLabel: PLAYSTYLE_LABELS[playstyle],
    availableLanes,
    counters,
    enemyAnalysis,
    modes: modePack.modes,
    modeOrder: modePack.modeOrder,
    recommendedMode: modePack.recommendedMode,
    alternativeBuilds,
    replacements,
    spellSuggestion: modePack.spellSuggestion,
    roneComparison: {
      status: roneComp.status.status,
      message: roneComp.status.message,
      rankMeta: roneComp.rankMeta,
    },
    metadata: {
      source: roneComp.status.status === 'ok' ? 'MLBBDex + Rone Arena API' : 'MLBBDex (Mobile Legends Wiki)',
      sources: {
        mlbbdex: {
          ...mlbbdexHealth,
          status: heroDetail.isStale || itemsPack.isStale ? 'stale_cache' : mlbbdexHealth.status,
        },
        rone: roneComp.status,
      },
      attribution: heroDetail.attribution,
      patch: patchInfo,
      fetchedAt: nowIso,
      lastUpdated: patchInfo.lastUpdated || itemsPack.fetchedAt,
      gameVersion: patchInfo.version,
      rank,
      lane: selectedLane,
      freshnessNote: patchInfo.version
        ? `Data meta & item berasal dari katalog berkala MLBBDex (Patch ${patchInfo.version}) dan bukanlah statistik match live detik ini.`
        : 'Data berasal dari katalog berkala MLBBDex; versi patch tidak tersedia saat ini.',
    },
  };
}

export function getMlbbCoachAttribution() {
  return {
    primary: {
      name: 'MLBBDex API (Mobile Legends Wiki)',
      url: 'https://mobilelegends.fandom.com',
      apiDocs: 'https://mlbbdex.com/id/api-doc',
      license: 'CC BY-SA',
    },
    secondary: {
      name: 'Rone Arena API',
      apiDocs: 'https://arena.rone.dev/docs',
    },
  };
}

export function startMlbbCoachBackgroundSync(): void {
  if (backgroundRefreshStarted) return;
  backgroundRefreshStarted = true;

  // Warmup cache awal secara asynchronous tanpa memblokir startup server
  void Promise.allSettled([getPatchInfo(), getAllHeroes(), getAllItems(), getAllEmblems(), getAllSpells()]);

  const REFRESH_INTERVAL_MS = 6 * 60 * 60 * 1000;
  const timer = setInterval(() => {
    void Promise.allSettled([
      getPatchInfo(true),
      getAllHeroes(true),
      getAllItems(true),
      getAllEmblems(true),
      getAllSpells(true),
      getRoneRankComparison(true),
    ]);
  }, REFRESH_INTERVAL_MS);

  if (typeof timer.unref === 'function') {
    timer.unref();
  }
}
