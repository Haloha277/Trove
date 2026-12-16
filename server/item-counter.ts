/**
 * Backend mechanical counter-item analyzer for Tools MI — Item Counter.
 * Reuses cached MLBBDex catalog & patch service from ./mlbb-coach.ts.
 *
 * Strictly zero mock/dummy items, zero fabricated win rates or percentages.
 */

import {
  buildItemLookup,
  formatItemEffectText,
  getAllItems,
  getHeroDetail,
  getMlbbCoachAttribution,
  getMlbbdexHealth,
  getHeroProfile,
  getPatchInfo,
  getRoneRankComparison,
  type NormalizedHeroDetail,
  type NormalizedItem,
  type NormalizedPatchInfo,
} from './mlbb-coach.ts';

export type ItemCounterMode = 'full_build' | 'specific_item';
export type CounterPriority = 'High' | 'Medium' | 'Low';

export interface ItemCounterRequest {
  hero: string;
  mode?: string;
  enemyHeroes?: string[];
  enemyItems?: string[];
}

export interface CounterItemSnapshot {
  slug: string;
  name: string;
  image: string;
  price: number | null;
  category: string;
  bonus: string | null;
  unique: string | null;
  passive: string | null;
  active: string | null;
  summary: string | null;
}

export interface ItemCounterCard {
  rank: number;
  item: CounterItemSnapshot;
  counterTargets: string[];
  counterEffect: string;
  whyRecommended: string;
  priority: CounterPriority;
  priorityReason: string;
  advantages: string;
  limitations: string;
  alternative: {
    item: CounterItemSnapshot;
    tradeOff: string;
  } | null;
}

export interface CounterMappingEntry {
  targetType: 'enemy_item' | 'enemy_hero';
  targetSlug: string;
  targetName: string;
  targetImage: string;
  targetMeta: string;
  detectedThreats: string[];
  recommendedItems: Array<{
    slug: string;
    name: string;
    image: string;
    priority: CounterPriority;
    effectShort: string;
  }>;
}

export interface PurchasePriorityTier {
  tier: 1 | 2 | 3;
  title: string;
  subtitle: string;
  items: Array<{
    slug: string;
    name: string;
    image: string;
    price: number | null;
    priority: CounterPriority;
    timingHint: string;
    reason: string;
  }>;
}

export interface AlternativeCounterEntry {
  item: CounterItemSnapshot;
  replacesOrPairsWith: string;
  whenToPick: string;
  tradeOff: string;
}

export interface DetectedThreatSummary {
  key: string;
  label: string;
  severity: CounterPriority;
  sources: string[];
  mechanicalNote: string;
}

export interface ItemCounterResponse {
  success: true;
  mode: ItemCounterMode;
  modeLabel: string;
  userHero: {
    slug: string;
    name: string;
    roles: string[];
    lanes: string[];
    damageType: string | null;
    attackType: string | null;
    imageIcon: string;
    imagePortrait: string;
  };
  enemyHeroes: Array<{
    slug: string;
    name: string;
    roles: string[];
    damageType: string | null;
    imageIcon: string;
    detectedTraits: string[];
  }>;
  enemyItems: Array<CounterItemSnapshot & { detectedTraits: string[] }>;
  detectedThreats: DetectedThreatSummary[];
  bestCounters: ItemCounterCard[];
  counterMapping: CounterMappingEntry[];
  purchasePriority: PurchasePriorityTier[];
  alternativeItems: AlternativeCounterEntry[];
  analysisExplanation: {
    heroContext: string;
    threatSummary: string;
    buildBalanceAdvice: string;
  };
  patchInfo: NormalizedPatchInfo & {
    freshnessNote: string;
  };
  metadata: {
    source: string;
    attribution: ReturnType<typeof getMlbbCoachAttribution>;
    mlbbdexStatus: ReturnType<typeof getMlbbdexHealth>;
    roneStatus: Awaited<ReturnType<typeof getRoneRankComparison>>['status'];
    fetchedAt: string;
  };
}

type ThreatKey =
  | 'healing_lifesteal'
  | 'heavy_shield'
  | 'physical_burst'
  | 'magic_burst'
  | 'magic_dps'
  | 'attack_speed_onhit'
  | 'critical_damage'
  | 'high_phys_armor'
  | 'high_magic_res'
  | 'high_hp_stacking'
  | 'heavy_cc'
  | 'physical_immunity'
  | 'stasis_or_revive'
  | 'basic_attack_reflect';

interface ThreatAccumulator {
  key: ThreatKey;
  label: string;
  score: number;
  sources: Set<string>;
  sourceDetails: Map<string, string[]>;
  mechanicalNote: string;
}

interface TargetVector {
  targetType: 'enemy_item' | 'enemy_hero';
  targetSlug: string;
  targetName: string;
  targetImage: string;
  targetMeta: string;
  threats: ThreatKey[];
  traitLabels: string[];
}

// Legacy/superseded Wiki items kept in MLBBDex /items should not be recommended as counter picks
// when active current-patch equivalents exist (e.g. Glowing Wand replaced Necklace of Durance).
const SUPERSEDED_RECOMMENDATION_SLUGS = new Set([
  'necklace-of-durance',
  'bloodlust-axe',
  'scarlet-phantom',
  'calamity-reaper',
  'shadow-twinblades',
]);

function toSnapshot(item: NormalizedItem): CounterItemSnapshot {
  return {
    slug: item.slug,
    name: item.name,
    image: item.image,
    price: item.price,
    category: item.category,
    bonus: item.bonus,
    unique: item.unique,
    passive: item.passive,
    active: item.active,
    summary: item.summary,
  };
}

function getItemHaystack(item: NormalizedItem): string {
  return [item.name, item.category, item.summary, item.bonus, item.unique, item.passive, item.active, item.bestFor]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
}

function parseStatNumber(text: string | null, regex: RegExp): number {
  if (!text) return 0;
  const m = text.match(regex);
  if (!m) return 0;
  const n = Number(m[1]);
  return Number.isFinite(n) ? n : 0;
}

function extractEnemyItemThreats(item: NormalizedItem): {
  threats: Array<{ key: ThreatKey; weight: number; reason: string }>;
  traitLabels: string[];
} {
  const hay = getItemHaystack(item);
  const bonus = (item.bonus || '').toLowerCase();
  const unique = (item.unique || '').toLowerCase();
  const passive = (item.passive || '').toLowerCase();
  const active = (item.active || '').toLowerCase();
  const threats: Array<{ key: ThreatKey; weight: number; reason: string }> = [];
  const traitLabels: string[] = [];

  const physAtk = parseStatNumber(item.bonus, /\+(\d+)\s*physical\s*attack/i);
  const magicPow = parseStatNumber(item.bonus, /\+(\d+)\s*magic\s*power/i);
  const physDef = parseStatNumber(item.bonus, /\+(\d+)\s*physical\s*defense/i);
  const magicDef = parseStatNumber(item.bonus, /\+(\d+)\s*magic\s*defense/i);
  const hpBonus = parseStatNumber(item.bonus, /\+(\d+)\s*hp\b/i);
  const atkSpeed = parseStatNumber(item.bonus, /\+(\d+)%\s*attack\s*speed/i);
  const critChance = parseStatNumber(item.bonus, /\+(\d+)%\s*crit\s*chance/i);

  // 1. Healing / Lifesteal / Spell Vamp / HP Regen
  if (
    /lifesteal|spell vamp|hp regen|regeneration|recover\s+\d|recovers\s+\d|healing/i.test(hay) &&
    !/reduce.*hp regen/i.test(hay)
  ) {
    const isStrongSustain =
      /lifesteal|spell vamp|oracle|guardian-helmet|redemption|bless/i.test(hay) ||
      /lifesteal|spell vamp/i.test(unique);
    threats.push({
      key: 'healing_lifesteal',
      weight: isStrongSustain ? 36 : 22,
      reason: `Memberi pemulihan HP/Lifesteal (${item.unique || item.bonus || item.passive || item.name})`,
    });
    traitLabels.push('Lifesteal / Regen');
  }

  // 2. Shield Generation / Shield Boost
  if (
    (/\bshield\b.*(absorb|lasts|gain|below|cooldown|grants)/i.test(passive + ' ' + active) ||
      /received shield.*increased/i.test(passive)) &&
    !/reduce.*shield/i.test(passive)
  ) {
    threats.push({
      key: 'heavy_shield',
      weight: 30,
      reason: `Menghasilkan atau memperkuat Shield (${item.passive || item.name})`,
    });
    traitLabels.push('Shield');
  }

  // 3. Physical Immunity (Wind of Nature)
  if (/immune to all physical damage/i.test(hay)) {
    threats.push({
      key: 'physical_immunity',
      weight: 42,
      reason: 'Memberi efek aktif kebal Physical Damage (Wind Chant)',
    });
    traitLabels.push('Kebal Physical (Aktif)');
  }

  // 4. Stasis / Resurrect (Winter Crown / Immortality)
  if (/resurrect|untargetable.*immune to damage|self-resurrection/i.test(hay)) {
    threats.push({
      key: 'stasis_or_revive',
      weight: 28,
      reason: 'Memberi kebangkitan ulang atau stasis kebal serangan',
    });
    traitLabels.push('Revive / Stasis');
  }

  // 5. Basic Attack Reflection + Anti-Crit (Blade Armor)
  if (/when struck by a basic attack.*deals physical damage/i.test(passive) || /crit damage reduction/i.test(unique)) {
    threats.push({
      key: 'basic_attack_reflect',
      weight: 32,
      reason: 'Memantulkan Basic Attack & mengurangi Critical Damage',
    });
    traitLabels.push('Reflect Basic Attack');
  }

  // 6. Critical Strike (exclude anti-crit reduction items like Blade Armor)
  if (
    (critChance > 0 || /crit damage|critical strikes/i.test(unique + ' ' + passive)) &&
    !/crit damage reduction/i.test(unique + ' ' + passive)
  ) {
    threats.push({
      key: 'critical_damage',
      weight: 34,
      reason: `Meningkatkan Critical (${item.bonus || item.unique || item.name})`,
    });
    traitLabels.push('Critical');
  }

  // 7. Attack Speed & On-Hit Basic Attack (exclude AS-reduction defense items like Chastise Pauldron)
  if (
    !/reduce.*attack speed/i.test(passive) &&
    (atkSpeed >= 15 ||
      /basic attack.*current hp|attack speed cap|basic attack will hit|extra.*attack speed/i.test(passive))
  ) {
    threats.push({
      key: 'attack_speed_onhit',
      weight: /current hp|500%|impulse/i.test(passive) ? 36 : 26,
      reason: `Memperkuat Attack Speed / efek Basic Attack (${item.bonus || item.passive || item.name})`,
    });
    traitLabels.push('Attack Speed / On-Hit');
  }

  // 8. Physical Burst & Penetration
  if (
    physAtk >= 60 ||
    /physical penetration/i.test(unique + ' ' + passive) ||
    /lethality|despair|ambush|retribution/i.test(passive)
  ) {
    threats.push({
      key: 'physical_burst',
      weight: physAtk >= 70 || /despair|ambush|lethality/i.test(passive) ? 36 : 26,
      reason: `Physical Burst / Penetration tinggi (${item.bonus || item.unique || item.name})`,
    });
    traitLabels.push('Physical Burst / Pen');
  }

  // 9. Magic Burst
  if (
    magicPow >= 70 ||
    /resonate|mystery|assassination|calamity|crisis/i.test(passive) ||
    (item.slug === 'divine-glaive' || item.slug === 'genius-wand')
  ) {
    threats.push({
      key: 'magic_burst',
      weight: magicPow >= 90 || /resonate|mystery|magic penetration/i.test(hay) ? 36 : 26,
      reason: `Magic Burst / Magic Penetration tinggi (${item.bonus || item.unique || item.name})`,
    });
    traitLabels.push('Magic Burst');
  }

  // 10. Magic DPS / Continuous Burn / %HP Magic
  if (
    /scorch|affliction|butterfly goddess|burning soul|recharge|ice bound/i.test(passive) ||
    (/magic damage/i.test(passive) && /per second|stacks|each basic attack/i.test(passive))
  ) {
    threats.push({
      key: 'magic_dps',
      weight: 34,
      reason: `Magic Damage berkelanjutan / burn (${item.passive || item.name})`,
    });
    traitLabels.push('Magic DPS / Burn');
  }

  // 11. High Physical Defense
  if (physDef >= 20 || /hybrid defense|physical defense/i.test(bonus + ' ' + passive)) {
    threats.push({
      key: 'high_phys_armor',
      weight: physDef >= 40 ? 38 : 24,
      reason: `Physical Defense tinggi (${item.bonus || item.passive || item.name})`,
    });
    traitLabels.push('Armor Physical Tinggi');
  }

  // 12. High Magic Defense
  if (
    magicDef >= 20 ||
    /reduces magic damage taken|magic defense.*stack|hybrid defense/i.test(passive)
  ) {
    threats.push({
      key: 'high_magic_res',
      weight: magicDef >= 40 || /25%.*magic/i.test(passive) ? 38 : 24,
      reason: `Magic Defense / reduksi Magic tinggi (${item.bonus || item.passive || item.name})`,
    });
    traitLabels.push('Magic Defense Tinggi');
  }

  // 13. High HP Stacking
  if (hpBonus >= 600) {
    threats.push({
      key: 'high_hp_stacking',
      weight: hpBonus >= 1000 ? 38 : 26,
      reason: `Penambah Max HP besar (+${hpBonus} HP)`,
    });
    traitLabels.push('Max HP Tebal');
  }

  // 14. Slow / CC Utility (exclude defensive reflection slow when struck)
  if (/slow.*by\s+\d+%|cc and slow duration/i.test(passive) && !/when struck by a basic attack/i.test(passive)) {
    threats.push({
      key: 'heavy_cc',
      weight: 20,
      reason: `Efek slow/kontrol pergerakan (${item.passive || item.name})`,
    });
    traitLabels.push('Efek Slow / Kontrol');
  }

  // Fallback if a basic/movement item has smaller stats
  if (threats.length === 0) {
    if (item.category === 'Attack' || physAtk > 0) {
      threats.push({
        key: 'physical_burst',
        weight: 18,
        reason: `Item ofensif Physical (${item.bonus || item.category})`,
      });
      traitLabels.push('Ofensif Physical');
    } else if (item.category === 'Magic' || magicPow > 0) {
      threats.push({
        key: 'magic_burst',
        weight: 18,
        reason: `Item ofensif Magic (${item.bonus || item.category})`,
      });
      traitLabels.push('Ofensif Magic');
    } else if (item.category === 'Defense' || hpBonus > 0) {
      threats.push({
        key: 'high_hp_stacking',
        weight: 18,
        reason: `Item pertahanan (${item.bonus || item.category})`,
      });
      traitLabels.push('Pertahanan');
    }
  }

  return { threats, traitLabels: Array.from(new Set(traitLabels)) };
}

function extractEnemyHeroThreats(enemy: NormalizedHeroDetail): {
  threats: Array<{ key: ThreatKey; weight: number; reason: string }>;
  traitLabels: string[];
} {
  const eProfile = getHeroProfile(enemy);
  const skillText = enemy.skills.map((s) => `${s.name} ${s.description}`).join(' ').toLowerCase();
  const specText = enemy.specialties.join(' ').toLowerCase();
  const dt = (enemy.damageType || '').toLowerCase();

  const threats: Array<{ key: ThreatKey; weight: number; reason: string }> = [];
  const traitLabels: string[] = [];

  if (dt.includes('mixed')) {
    threats.push({ key: 'physical_burst', weight: 18, reason: 'Damage campuran Physical & Magic' });
    threats.push({ key: 'magic_dps', weight: 18, reason: 'Damage campuran Physical & Magic' });
    traitLabels.push('Mixed Damage');
  } else if (dt.includes('magic') || (!dt && (eProfile.isMage || eProfile.isPureSupport))) {
    if (specText.includes('burst') || specText.includes('finisher') || eProfile.isAssassin) {
      threats.push({ key: 'magic_burst', weight: 28, reason: 'Hero bertipe Magic Burst' });
      traitLabels.push('Magic Burst');
    } else {
      threats.push({ key: 'magic_dps', weight: 24, reason: 'Hero bertipe Magic Damage berkelanjutan' });
      traitLabels.push('Magic Damage');
    }
  } else {
    if (specText.includes('burst') || specText.includes('finisher') || eProfile.isAssassin) {
      threats.push({ key: 'physical_burst', weight: 28, reason: 'Hero bertipe Physical Burst' });
      traitLabels.push('Physical Burst');
    } else {
      threats.push({ key: 'physical_burst', weight: 18, reason: 'Hero bertipe Physical Damage' });
      traitLabels.push('Physical Damage');
    }
  }

  if (eProfile.isMarksman || /\battack speed\b/.test(skillText)) {
    threats.push({
      key: 'attack_speed_onhit',
      weight: /\battack speed\b/.test(skillText) ? 28 : 22,
      reason: 'Mengandalkan Basic Attack & Attack Speed',
    });
    traitLabels.push('Attack Speed');
  }

  if (/\bcritical\b|\bcrit\b/.test(skillText)) {
    threats.push({ key: 'critical_damage', weight: 24, reason: 'Memiliki mekanik Critical pada skill/pasif' });
    traitLabels.push('Critical');
  }

  if (
    specText.includes('regen') ||
    specText.includes('heal') ||
    enemy.skills.some((s) => s.tags.includes('Heal / Regen')) ||
    /\b(heal|lifesteal|spell vamp|regeneration)\b/.test(skillText)
  ) {
    threats.push({
      key: 'healing_lifesteal',
      weight: specText.includes('regen') || specText.includes('heal') || eProfile.isPureSupport ? 32 : 20,
      reason: 'Skill hero memiliki Heal / Regen / Sustain',
    });
    traitLabels.push('Heal / Regen');
  }

  if (specText.includes('guard') || enemy.skills.some((s) => s.tags.includes('Shield')) || /\bshield\b/.test(skillText)) {
    threats.push({
      key: 'heavy_shield',
      weight: specText.includes('guard') || eProfile.isPureSupport ? 26 : 18,
      reason: 'Memiliki kemampuan menghasilkan Shield',
    });
    traitLabels.push('Shield');
  }

  const durability = enemy.ratings.durability ?? 45;
  if (eProfile.isPureTank || durability >= 70) {
    threats.push({ key: 'high_hp_stacking', weight: 28, reason: 'Base durability / HP tinggi' });
    threats.push({ key: 'high_phys_armor', weight: 22, reason: 'Frontliner keras yang menumpuk defense' });
    threats.push({ key: 'high_magic_res', weight: 18, reason: 'Frontliner berpotensi menumpuk Magic Defense' });
    traitLabels.push('Frontline Tebal');
  } else if (eProfile.isFighter && durability >= 50) {
    threats.push({ key: 'high_hp_stacking', weight: 16, reason: 'Fighter dengan daya tahan menengah-tinggi' });
    traitLabels.push('Bruiser');
  }

  if (
    specText.includes('crowd control') ||
    specText.includes('control') ||
    specText.includes('initiator') ||
    enemy.skills.some((s) => s.tags.includes('Crowd Control'))
  ) {
    threats.push({
      key: 'heavy_cc',
      weight: specText.includes('crowd control') ? 28 : 18,
      reason: 'Memiliki Crowd Control pengganggu posisi',
    });
    traitLabels.push('Crowd Control');
  }

  return { threats, traitLabels: Array.from(new Set(traitLabels)) };
}

const THREAT_META: Record<ThreatKey, { label: string; mechanicalNote: string }> = {
  healing_lifesteal: {
    label: 'Healing, Lifesteal & Regen',
    mechanicalNote: 'Efek Lifebane memotong pemulihan HP dan Shield lawan ke 60% dari nilai normal.',
  },
  heavy_shield: {
    label: 'Shield Tebal & Penyelamat',
    mechanicalNote: 'Lifebane mengurangi perolehan shield baru; Penetration / burst membantu menembus shield aktif.',
  },
  physical_burst: {
    label: 'Physical Burst & Skill Damage',
    mechanicalNote: 'Reduksi Physical Attack penyerang, shield darurat, atau Wind Chant/Frozen menetralkan combo satu kali serang.',
  },
  magic_burst: {
    label: 'Magic Burst Tinggi',
    mechanicalNote: 'Reduksi Magic Damage instan, Magic Defense besar, atau stasis mencegah tumbang dalam satu rotasi skill.',
  },
  magic_dps: {
    label: 'Magic DPS & Burn Berkelanjutan',
    mechanicalNote: 'Magic Defense bertumpuk (stacking) lebih stabil menahan serangan Magic beruntun dibanding shield ber-cooldown.',
  },
  attack_speed_onhit: {
    label: 'Attack Speed & Basic Attack On-Hit',
    mechanicalNote: 'Item penekan Attack Speed & Physical Defense tinggi memangkas output Basic Attack dan %HP on-hit lawan.',
  },
  critical_damage: {
    label: 'Critical Damage Tinggi',
    mechanicalNote: 'Reduksi Critical Damage serta pantulan Basic Attack membalikkan risiko ke penyerang Crit.',
  },
  high_phys_armor: {
    label: 'Physical Defense / Armor Tebal',
    mechanicalNote: 'Physical Penetration persentase & True Damage menembus tumpukan Physical Defense frontline.',
  },
  high_magic_res: {
    label: 'Magic Defense Tinggi',
    mechanicalNote: 'Magic Penetration persentase & pengurang Magic Defense menjaga damage Magic tetap menembus frontline.',
  },
  high_hp_stacking: {
    label: 'Max HP Sangat Tebal',
    mechanicalNote: 'Damage berbasis persentase HP (% Current/Max HP) dan efek Punish menghukum target ber-HP besar.',
  },
  heavy_cc: {
    label: 'Crowd Control & Slow Berat',
    mechanicalNote: 'Control Duration Reduction mengurangi durasi stun, slow, dan efek pengunci posisi.',
  },
  physical_immunity: {
    label: 'Kebal Physical Damage (Wind Chant)',
    mechanicalNote: 'Wind of Nature tidak memblokir Magic/True Damage serta memberi jeda 2 detik — siapkan stasis atau True Damage.',
  },
  stasis_or_revive: {
    label: 'Revive / Stasis (Immortality / Winter Crown)',
    mechanicalNote: 'Lawan memiliki nyawa kedua/stasis; butuh burst penutup cepat atau item ketahanan agar tidak kalah tempo.',
  },
  basic_attack_reflect: {
    label: 'Pantulan Basic Attack (Blade Armor)',
    mechanicalNote: 'Pantulan damage Basic Attack perlu diimbangi Lifesteal atau Armor Penetration agar HP Anda tidak terkuras sendiri.',
  },
};

interface EvaluatedCandidate {
  item: NormalizedItem;
  score: number;
  matchedThreats: ThreatKey[];
  matchedTargets: string[];
  counterEffect: string;
  whyRecommended: string;
  advantages: string;
  limitations: string;
  roleGroup: string;
  preferredAltSlugs: string[];
}

function evaluateCandidateCounters(
  userHero: NormalizedHeroDetail,
  items: NormalizedItem[],
  threats: Map<ThreatKey, ThreatAccumulator>,
  targets: TargetVector[]
): EvaluatedCandidate[] {
  const profile = getHeroProfile(userHero);
  const isPureMagicCaster = profile.isMagicDamage && !profile.isPhysicalDamage && !profile.isMixedDamage;
  const isPurePhysicalCarry =
    (profile.isMarksman || (profile.isAssassin && !profile.isMagicDamage)) && !profile.isTankOrBruiser;

  const activePool = items.filter(
    (it) => it.isTier3 && !it.isPotion && !SUPERSEDED_RECOMMENDATION_SLUGS.has(it.slug)
  );

  const threatVal = (k: ThreatKey) => threats.get(k)?.score || 0;
  const results: EvaluatedCandidate[] = [];

  for (const item of activePool) {
    const hay = getItemHaystack(item);
    const matchedThreats: ThreatKey[] = [];
    let mechScore = 0;
    const effectBits: string[] = [];
    const reasonBits: string[] = [];
    let roleGroup = item.category;
    let preferredAltSlugs: string[] = [];
    let advantages = '';
    let limitations = '';

    // ------------------------------------------------------------------
    // Evaluate each item strictly via its REAL MLBBDex attributes/tags
    // ------------------------------------------------------------------

    // 1. ANTI-HEAL & ANTI-SHIELD (Lifebane items)
    if (item.tags.antiHeal) {
      const healScore = threatVal('healing_lifesteal');
      const shieldScore = threatVal('heavy_shield');
      const combined = healScore + shieldScore * 0.85;
      if (combined > 0) {
        let fitMult = 0;
        if (item.slug === 'sea-halberd') {
          fitMult = isPureMagicCaster || profile.isPureTank || profile.isPureSupport ? 0.1 : profile.isMarksman || profile.isAssassin || profile.isFighter ? 1.25 : 0.7;
          preferredAltSlugs = ['dominance-ice', 'malefic-roar'];
          advantages = `${item.bonus || '+80 Physical Attack, +20% Attack Speed'} + efek Punish (+8% damage ke lawan ber-HP ekstra lebih tinggi) sekaligus Lifebane.`;
          limitations = 'Tidak memberi Physical Defense maupun HP tambahan, sehingga tetap butuh positioning aman.';
        } else if (item.slug === 'glowing-wand') {
          fitMult = profile.isMagicDamage || profile.isPureSupport ? 1.3 : 0.1;
          preferredAltSlugs = ['divine-glaive', 'wishing-lantern'];
          advantages = `${item.bonus || '+60 Magic Power, +300 HP'} + efek burn 1% Max HP/detik dan Lifebane pada seluruh skill Magic.`;
          limitations = 'Memerlukan serangan Magic yang mengenai target tiap 3 detik untuk menjaga Lifebane tetap aktif.';
        } else if (item.slug === 'dominance-ice') {
          fitMult = profile.isPureTank || profile.isPureSupport ? 1.35 : profile.isFighter ? 1.15 : isPureMagicCaster || profile.isMarksman ? 0.35 : 0.65;
          preferredAltSlugs = ['sea-halberd', 'glowing-wand', 'chastise-pauldron'];
          advantages = `${item.bonus || '+40 Physical & +40 Magic Defense'} + aura Lifebane otomatis di area sekitar serta Fortress Shield hingga +40 Hybrid Defense.`;
          limitations = 'Aura Lifebane hanya bekerja dalam jarak 5 unit (dekat), kurang efektif jika hero Anda selalu bermain di jarak jauh.';
        }

        if (fitMult >= 0.6) {
          mechScore += combined * fitMult + (item.slug === 'sea-halberd' && threatVal('high_hp_stacking') > 0 ? threatVal('high_hp_stacking') * 0.45 : 0);
          if (healScore > 0) matchedThreats.push('healing_lifesteal');
          if (shieldScore > 0) matchedThreats.push('heavy_shield');
          if (item.slug === 'sea-halberd' && threatVal('high_hp_stacking') > 0) matchedThreats.push('high_hp_stacking');
          effectBits.push(item.passive || 'Lifebane: memangkas Shield & HP Regen lawan ke 60%.');
          reasonBits.push(
            `Hero Anda (${userHero.name}) cocok memakai ${item.name} untuk menerapkan Lifebane guna menekan pemulihan HP/Shield lawan.`
          );
          roleGroup = 'anti_heal';
        }
      }
    }

    // 2. ANTI-CRIT & BASIC ATTACK REFLECT -> Blade Armor
    if (item.slug === 'blade-armor') {
      const crit = threatVal('critical_damage');
      const as = threatVal('attack_speed_onhit');
      const phys = threatVal('physical_burst');
      const raw = crit * 1.4 + as * 0.95 + phys * 0.35;
      if (raw > 0) {
        const fitMult = profile.isPureTank || profile.isFighter ? 1.25 : profile.isPureSupport ? 0.85 : 0.25;
        if (fitMult >= 0.65) {
          mechScore += raw * fitMult;
          if (crit > 0) matchedThreats.push('critical_damage');
          if (as > 0) matchedThreats.push('attack_speed_onhit');
          if (phys > 0) matchedThreats.push('physical_burst');
          effectBits.push(`${item.bonus || '+80 Physical Defense'} · ${item.unique || '+20% Crit Damage Reduction'} · memantulkan Basic Attack & slow 15%.`);
          reasonBits.push(`Physical Defense tertinggi (+80) dan pengurang 20% Crit Damage sangat efektif meredam Basic Attack Crit lawan di garis depan.`);
          preferredAltSlugs = ['chastise-pauldron', 'antique-cuirass'];
          advantages = 'Armor Physical tertinggi di katalog serta memantulkan damage Basic Attack sekaligus memperlambat penyerang 15%.';
          limitations = 'Tidak memberi tambahan Max HP ataupun Magic Defense, sehingga rentan terhadap Magic Burst dan True Damage.';
          roleGroup = 'phys_def_aa';
        }
      }
    }

    // 3. ANTI-ATTACK SPEED -> Chastise Pauldron
    if (item.slug === 'chastise-pauldron') {
      const as = threatVal('attack_speed_onhit');
      const crit = threatVal('critical_damage');
      const phys = threatVal('physical_burst');
      const raw = as * 1.4 + crit * 0.85 + phys * 0.45;
      if (raw > 0) {
        const fitMult = profile.isPureTank || profile.isFighter ? 1.28 : profile.isPureSupport ? 0.9 : 0.3;
        if (fitMult >= 0.65) {
          mechScore += raw * fitMult;
          if (as > 0) matchedThreats.push('attack_speed_onhit');
          if (crit > 0) matchedThreats.push('critical_damage');
          if (phys > 0) matchedThreats.push('physical_burst');
          effectBits.push(`${item.bonus || '+900 HP, +40 Physical Defense'} · memangkas Attack Speed & batas AS penyerang menjadi 75%, plus pemulihan 20% Max HP saat HP < 30%.`);
          reasonBits.push(`Menurunkan Attack Speed & batas kecepatan serang penyerang ke 75% sekaligus memberi +900 HP dan regen darurat.`);
          preferredAltSlugs = ['blade-armor', 'antique-cuirass', 'dominance-ice'];
          advantages = 'Memberi +900 HP tebal, menekan kecepatan serangan DPS berbasis Basic Attack/on-hit, dan punya efek pemulihan darurat Redemption.';
          limitations = 'Physical Defense dasar (+40) lebih rendah dari Blade Armor (+80), dan efek Redemption memiliki cooldown 60 detik.';
          roleGroup = 'phys_def_as';
        }
      }
    }

    // 4. ANTI-PHYSICAL SKILL BURST -> Antique Cuirass
    if (item.slug === 'antique-cuirass') {
      const phys = threatVal('physical_burst');
      const as = threatVal('attack_speed_onhit');
      const raw = phys * 1.3 + as * 0.4;
      if (raw > 0) {
        const fitMult = profile.isPureTank || profile.isFighter || profile.isPureSupport ? 1.25 : 0.68;
        mechScore += raw * fitMult;
        if (phys > 0) matchedThreats.push('physical_burst');
        if (as > 0) matchedThreats.push('attack_speed_onhit');
        effectBits.push(`${item.bonus || '+920 HP, +40 Physical Defense'} · pasif Deter mengurangi Physical Damage penyerang berbasis skill hingga 18% (3 stack).`);
        reasonBits.push(`Setiap terkena skill Physical lawan, pasif Deter memotong Physical Damage mereka hingga 18% sambil menambah +920 HP.`);
        preferredAltSlugs = ['blade-armor', 'chastise-pauldron', 'twilight-armor'];
        advantages = 'Kombinasi HP besar (+920) dan pengurangan Physical Damage berbasis stack sangat konsisten melawan Assassin/Fighter skill burst.';
        limitations = 'Pasif Deter hanya terpicu oleh skill, kurang optimal dibanding Blade Armor/Chastise Pauldron melawan Basic Attack murni.';
        roleGroup = 'phys_def_skill';
      }
    }

    // 5. ANTI-MAGIC BURST -> Valkyrie's Shield (Athena's Shield)
    if (item.slug === 'valkyrie-s-shield') {
      const magBurst = threatVal('magic_burst');
      const magDps = threatVal('magic_dps');
      const raw = magBurst * 1.4 + magDps * 0.75;
      if (raw > 0) {
        const fitMult = profile.isTankOrBruiser || profile.isPureSupport ? 1.3 : 0.85;
        mechScore += raw * fitMult;
        if (magBurst > 0) matchedThreats.push('magic_burst');
        if (magDps > 0) matchedThreats.push('magic_dps');
        effectBits.push(`${item.bonus || '+900 HP, +48 Magic Defense'} · meredam 25% seluruh Magic Damage selama 3 detik saat menerima serangan Magic pertama.`);
        reasonBits.push(`Reduksi instan 25% Magic Damage + 48 Magic Defense melindungi ${userHero.name} dari satu rotasi combo Magic Burst.`);
        preferredAltSlugs = ['radiant-armor', 'rose-gold-meteor', 'oracle'];
        advantages = 'Reduksi 25% langsung aktif pada serangan Magic pertama sehingga sangat kuat mencegah one-shot combo Mage.';
        limitations = 'Efek peredam hanya bertahan 3 detik dan butuh 5 detik di luar kombat untuk aktif kembali; kurang tahan pada poke DPS panjang.';
        roleGroup = 'magic_def_burst';
      }
    }

    // 6. ANTI-MAGIC DPS -> Radiant Armor
    if (item.slug === 'radiant-armor') {
      const magDps = threatVal('magic_dps');
      const magBurst = threatVal('magic_burst');
      const raw = magDps * 1.4 + magBurst * 0.7;
      if (raw > 0) {
        const fitMult = profile.isTankOrBruiser || profile.isPureSupport ? 1.28 : 0.72;
        mechScore += raw * fitMult;
        if (magDps > 0) matchedThreats.push('magic_dps');
        if (magBurst > 0) matchedThreats.push('magic_burst');
        effectBits.push(`${item.bonus || '+950 HP, +40 Magic Defense'} · pasif Holy Blessing menumpuk tambahan Magic Defense hingga 6 stack saat menerima Magic Damage beruntun.`);
        reasonBits.push(`Magic Defense bertumpuk hingga 6 stack paling efektif menahan Magic Damage beruntun/burn tanpa jeda out-of-combat.`);
        preferredAltSlugs = ['valkyrie-s-shield', 'oracle', 'tough-boots'];
        advantages = 'Semakin kuat seiring serangan Magic beruntun mengenai Anda, dengan +950 HP tinggi dan tanpa syarat keluar kombat.';
        limitations = 'Pada hantaman Magic Burst instan pertama sebelum stack terkumpul, peredamannya kalah dari Valkyrie\'s Shield.';
        roleGroup = 'magic_def_dps';
      }
    }

    // 7. ANTI-ONE-SHOT / HEAVY HP TANK DEFENSE -> Twilight Armor
    if (item.slug === 'twilight-armor') {
      const phys = threatVal('physical_burst');
      const mag = threatVal('magic_burst');
      const crit = threatVal('critical_damage');
      const raw = (phys + mag + crit) * 0.72;
      if (raw > 20 && (profile.isPureTank || profile.isFighter || profile.isPureSupport)) {
        mechScore += raw * 1.1;
        if (phys > 0) matchedThreats.push('physical_burst');
        if (mag > 0) matchedThreats.push('magic_burst');
        if (crit > 0) matchedThreats.push('critical_damage');
        effectBits.push(`${item.bonus || '+1200 HP, +15 Physical Defense'} · memangkas kelebihan damage di atas 500 per serangan + memulihkan 20% Max HP saat HP < 30%.`);
        reasonBits.push(`Memotong ledakan damage tunggal besar (termasuk True/Crit/Burst di atas 500) serta memberi +1200 HP.`);
        preferredAltSlugs = ['antique-cuirass', 'immortality', 'guardian-helmet'];
        advantages = 'Melindungi dari ledakan damage besar bertipe apa pun di atas 500 poin sekaligus memberi pemulihan 20% Max HP.';
        limitations = 'Tidak memiliki Magic Defense maupun Cooldown Reduction, dan Physical Defense dasarnya kecil (+15).';
        roleGroup = 'anti_burst_tank';
      }
    }

    // 8. MARKSMAN / PHYSICAL CARRY ANTI-PHYSICAL IMMUNITY -> Wind of Nature
    if (item.slug === 'wind-of-nature') {
      const phys = threatVal('physical_burst');
      const crit = threatVal('critical_damage');
      const as = threatVal('attack_speed_onhit');
      const raw = phys * 1.25 + crit * 1.15 + as * 1.05;
      if (raw > 0) {
        const fitMult = profile.isMarksman ? 1.38 : profile.isPhysicalDamage && !profile.isTankOrBruiser ? 0.85 : 0.1;
        if (fitMult >= 0.7) {
          mechScore += raw * fitMult;
          if (phys > 0) matchedThreats.push('physical_burst');
          if (crit > 0) matchedThreats.push('critical_damage');
          if (as > 0) matchedThreats.push('attack_speed_onhit');
          effectBits.push(`${item.bonus || '+30 Physical Attack, +20% Attack Speed, +10% Lifesteal'} · Aktif Wind Chant: kebal 100% Physical Damage selama 2 detik (setengah durasi untuk non-Marksman).`);
          reasonBits.push(
            profile.isMarksman
              ? `Sebagai Marksman, ${userHero.name} mendapat durasi penuh 2 detik kebal semua Physical Damage tanpa mengorbankan Attack Speed & Lifesteal.`
              : `Memberi jendela kebal Physical Damage 1 detik (non-Marksman) untuk selamat dari dive/duel Physical burst.`
          );
          preferredAltSlugs = ['rose-gold-meteor', 'immortality', 'winter-crown'];
          advantages = 'Memberi kekebalan penuh terhadap semua serangan Physical (Basic Attack maupun Skill) sembari tetap memberi Lifesteal & Attack Speed.';
          limitations = 'Sama sekali tidak menahan Magic Damage, True Damage, atau Crowd Control; durasi terpotong 50% pada hero non-Marksman.';
          roleGroup = 'carry_survival_phys';
        }
      }
    }

    // 9. MARKSMAN / FIGHTER / ASSASSIN ANTI-MAGIC & BURST -> Rose Gold Meteor
    if (item.slug === 'rose-gold-meteor') {
      const mag = threatVal('magic_burst') + threatVal('magic_dps') * 0.85;
      const phys = threatVal('physical_burst') * 0.45;
      const raw = mag * 1.15 + phys;
      if (raw > 0) {
        const fitMult =
          (profile.isFighter && profile.isPhysicalDamage) ? 1.3
          : profile.isMarksman || (profile.isAssassin && profile.isPhysicalDamage) ? 1.18
          : 0.1;
        if (fitMult >= 0.7) {
          mechScore += raw * fitMult;
          if (threatVal('magic_burst') > 0) matchedThreats.push('magic_burst');
          if (threatVal('magic_dps') > 0) matchedThreats.push('magic_dps');
          if (threatVal('physical_burst') > 0) matchedThreats.push('physical_burst');
          effectBits.push(`${item.bonus || '+30 Physical Attack, +20% AS, +10% Lifesteal'} · Dragon Scale memberi Hybrid Defense + Shield darurat Lifeline saat HP < 30%.`);
          reasonBits.push(
            profile.isFighter
              ? `Fighter mendapat efek penuh Dragon Scale (hingga +50 Hybrid Defense) plus shield penyelamat Lifeline dan Lifesteal tanpa kehilangan output serangan.`
              : `Memberi shield Lifeline saat HP kritis di bawah 30% serta tambahan Hybrid Defense, Attack Speed, dan Lifesteal untuk duel.`
          );
          preferredAltSlugs = ['valkyrie-s-shield', 'wind-of-nature', 'immortality'];
          advantages = 'Tetap memberi Physical Attack, Attack Speed, dan Lifesteal sambil menambah Hybrid Defense dan shield otomatis saat HP kritis.';
          limitations = 'Shield Lifeline memiliki cooldown 60 detik, dan bonus Dragon Scale dipotong setengah jika role utama bukan Fighter.';
          roleGroup = 'carry_survival_hybrid';
        }
      }
    }

    // 10. ANTI-BURST / STASIS -> Winter Crown
    if (item.slug === 'winter-crown') {
      const burst = threatVal('physical_burst') + threatVal('magic_burst') + threatVal('physical_immunity') * 0.75;
      if (burst > 20) {
        const fitMult = isPureMagicCaster ? 1.22 : !profile.isPureTank ? 0.92 : 0.25;
        if (fitMult >= 0.65) {
          mechScore += burst * 0.88 * fitMult;
          if (threatVal('physical_burst') > 0) matchedThreats.push('physical_burst');
          if (threatVal('magic_burst') > 0) matchedThreats.push('magic_burst');
          if (threatVal('physical_immunity') > 0) matchedThreats.push('physical_immunity');
          effectBits.push(`${item.bonus || '+45 Adaptive Attack, +400 HP, +5% CDR'} · Aktif Frozen: kebal semua damage dan untargetable 2 detik tanpa memutus skill yang sudah aktif.`);
          reasonBits.push(`Stat Adaptive Attack cocok untuk ${userHero.name}, dan tombol Frozen membatalkan combo burst/ulti pengunci lawan selama 2 detik.`);
          preferredAltSlugs = ['immortality', 'blood-wings', 'wind-of-nature'];
          advantages = 'Menahan seluruh jenis damage (Physical, Magic, maupun True Damage) sekaligus tetap mempertahankan skill/aura yang sudah terlanjur aktif.';
          limitations = 'Hero tidak bisa bergerak atau memakai skill lain selama 2 detik beku (cooldown aktif 100 detik).';
          roleGroup = 'survival_stasis';
        }
      }
    }

    // 11. FIGHTER ANTI-BURST -> Queen's Wings
    if (item.slug === 'queen-s-wings') {
      const burst = threatVal('physical_burst') + threatVal('magic_burst') + threatVal('critical_damage') * 0.5;
      if (burst > 20 && (profile.isFighter || profile.isPureTank)) {
        const fitMult = profile.isFighter ? 1.25 : 0.75;
        mechScore += burst * 0.85 * fitMult;
        if (threatVal('physical_burst') > 0) matchedThreats.push('physical_burst');
        if (threatVal('magic_burst') > 0) matchedThreats.push('magic_burst');
        effectBits.push(`${item.bonus || '+750 HP, +30 Adaptive Attack, +10% CDR, +10% Spell Vamp'} · Demonize memberi 30% Damage Reduction saat HP < 40% & memangkas cooldown skill 2 detik.`);
        reasonBits.push(`Pasif Demonize memberi 30% Damage Reduction saat sekarat sekaligus menambah Adaptive Attack, CDR, dan Spell Vamp untuk bertahan di tengah war.`);
        preferredAltSlugs = ['rose-gold-meteor', 'antique-cuirass', 'immortality'];
        advantages = 'Meredam seluruh tipe damage sebesar 30% saat HP di bawah 40% sekaligus memperkuat damage hingga +15% ketika HP berkurang.';
        limitations = 'Cooldown Demonize selama 60 detik, dan tidak memberi armor/magic defense dasar langsung.';
        roleGroup = 'bruiser_survival';
      }
    }

    // 12. ANTI-PHYSICAL ARMOR -> Malefic Roar & Malefic Gun
    if (item.slug === 'malefic-roar') {
      const armor = threatVal('high_phys_armor');
      const hp = threatVal('high_hp_stacking');
      const raw = armor * 1.45 + hp * 0.45;
      if (raw > 0 && profile.isPhysicalDamage && !isPureMagicCaster && !profile.isPureTank && !profile.isPureSupport) {
        mechScore += raw * 1.22;
        if (armor > 0) matchedThreats.push('high_phys_armor');
        if (hp > 0) matchedThreats.push('high_hp_stacking');
        effectBits.push(`${item.bonus || '+60 Physical Attack'} · +30% Physical Penetration + hingga 30% penetrasi ekstra proporsional terhadap Physical Defense lawan.`);
        reasonBits.push(`Sebagai hero Physical, ${userHero.name} mendapat hingga 60% total Physical Penetration untuk menembus tumpukan Armor lawan.`);
        preferredAltSlugs = ['malefic-gun', 'demon-hunter-sword', 'sea-halberd'];
        advantages = 'Efektivitas penetrasi meningkat otomatis mengikuti tingginya Physical Defense lawan (hingga total 60%).';
        limitations = 'Tidak memberi Attack Speed, Lifesteal, maupun HP sehingga kurang berdampak terhadap target squishy tanpa item Armor.';
        roleGroup = 'phys_pen';
      }
    }

    if (item.slug === 'malefic-gun') {
      const armor = threatVal('high_phys_armor');
      const reflect = threatVal('basic_attack_reflect');
      const raw = armor * 1.2 + reflect * 0.5;
      if (raw > 0 && profile.isMarksman) {
        mechScore += raw * 1.18;
        if (armor > 0) matchedThreats.push('high_phys_armor');
        if (reflect > 0) matchedThreats.push('basic_attack_reflect');
        effectBits.push(`${item.bonus || '+40 Physical Attack, +20% Attack Speed'} · +30% Physical Penetration & +12% jarak Basic Attack untuk kiting aman.`);
        reasonBits.push(`Menembus Physical Defense sekaligus memperpanjang jarak Basic Attack +12% agar ${userHero.name} bisa menjaga jarak dari frontline/Blade Armor.`);
        preferredAltSlugs = ['malefic-roar', 'demon-hunter-sword', 'sea-halberd'];
        advantages = 'Menambah jarak tembak Basic Attack +12%, Attack Speed +20%, serta 30% Physical Penetration untuk kiting lebih aman.';
        limitations = 'Total penetrasi maksimalnya (30%) lebih rendah dari Malefic Roar (hingga 60%) saat melawan tank dengan 3+ item Armor.';
        roleGroup = 'phys_pen_range';
      }
    }

    // 13. ANTI-HIGH HP / TANK -> Demon Hunter Sword (Physical Basic Attack)
    if (item.slug === 'demon-hunter-sword') {
      const hp = threatVal('high_hp_stacking');
      const armor = threatVal('high_phys_armor');
      const raw = hp * 1.4 + armor * 0.35;
      if (raw > 0 && (profile.isMarksman || (profile.isPhysicalDamage && profile.usesBasicAttack)) && !profile.isPureTank) {
        mechScore += raw * 1.2;
        if (hp > 0) matchedThreats.push('high_hp_stacking');
        if (armor > 0) matchedThreats.push('high_phys_armor');
        effectBits.push(`${item.bonus || '+35 Physical Attack, +20% Attack Speed'} · Basic Attack memberi 8% dari Current HP target sebagai extra Physical Damage + Lifesteal per serangan.`);
        reasonBits.push(`Memanfaatkan Attack Speed Basic Attack ${userHero.name} untuk menggerus lawan ber-HP tebal lewat 8% Current HP damage.`);
        preferredAltSlugs = ['malefic-roar', 'sea-halberd', 'war-axe'];
        advantages = 'Sangat cepat mengikis HP tank/fighter tebal di awal kombat sekaligus memberi pemulihan HP setiap Basic Attack.';
        limitations = 'Damage bonusnya berjenis Physical sehingga tetap berkurang jika tidak diimbangi Physical Penetration saat lawan menumpuk Armor tinggi (seperti Blade Armor).';
        roleGroup = 'phys_hp_shred';
      }
    }

    // 14. FIGHTER TRUE DAMAGE ANTI-TANK & ANTI-WIND -> War Axe
    if (item.slug === 'war-axe') {
      const armor = threatVal('high_phys_armor');
      const hp = threatVal('high_hp_stacking');
      const wind = threatVal('physical_immunity');
      const raw = armor * 0.95 + hp * 0.75 + wind * 0.8;
      if (raw > 0 && (profile.isFighter || (profile.isAssassin && profile.isPhysicalDamage))) {
        mechScore += raw * 1.15;
        if (armor > 0) matchedThreats.push('high_phys_armor');
        if (hp > 0) matchedThreats.push('high_hp_stacking');
        if (wind > 0) matchedThreats.push('physical_immunity');
        effectBits.push(`${item.bonus || '+35 Physical Attack, +400 HP, +10% CDR, +8% Hybrid Lifesteal'} · Fighting Spirit memberi 10% ekstra True Damage di stack penuh.`);
        reasonBits.push(`Tambahan 10% True Damage di stack penuh menembus Armor maupun mitigasi Physical, selaras dengan daya tahan duel ${userHero.name}.`);
        preferredAltSlugs = ['malefic-roar', 'endless-battle', 'sea-halberd'];
        advantages = 'Memberi paket lengkap HP, CDR, Hybrid Lifesteal, dan 10% True Damage yang tidak bisa ditahan Physical Defense.';
        limitations = 'Butuh 6 stack (6 detik kombat) untuk memaksimalkan efek True Damage, dan efeknya terpotong 50% bagi Marksman/Mage/Support.';
        roleGroup = 'fighter_true_dmg';
      }
    }

    // 15. ANTI-MAGIC DEFENSE -> Divine Glaive & Genius Wand
    if (item.slug === 'divine-glaive') {
      const mRes = threatVal('high_magic_res');
      const shield = threatVal('heavy_shield');
      const raw = mRes * 1.48 + shield * 0.35;
      if (raw > 0 && (profile.isMagicDamage || profile.isMixedDamage) && !profile.isPureTank) {
        mechScore += raw * 1.25;
        if (mRes > 0) matchedThreats.push('high_magic_res');
        if (shield > 0) matchedThreats.push('heavy_shield');
        effectBits.push(`${item.bonus || '+65 Magic Power'} · ${item.unique || '+40% Magic Penetration'} + Spellbreaker hingga 20% penetrasi ekstra terhadap target ber-Magic Defense tinggi.`);
        reasonBits.push(`Menjaga combo Magic ${userHero.name} tetap menembus meski lawan membeli Valkyrie's Shield atau Radiant Armor.`);
        preferredAltSlugs = ['genius-wand', 'wishing-lantern', 'glowing-wand'];
        advantages = 'Total Magic Penetration hingga 60% melawan target dengan Magic Defense tebal.';
        limitations = 'Hanya menambah +65 Magic Power tanpa HP, CDR, atau pasif bertahan hidup.';
        roleGroup = 'magic_pen_pct';
      }
    }

    if (item.slug === 'genius-wand') {
      const mRes = threatVal('high_magic_res');
      const raw = mRes * 0.95;
      if (raw > 0 && (profile.isMagicDamage || profile.isMixedDamage) && !profile.isPureTank) {
        mechScore += raw * 1.05;
        matchedThreats.push('high_magic_res');
        effectBits.push(`${item.bonus || '+75 Magic Power, +5% Movement Speed'} · mengurangi Magic Defense lawan per hit (hingga 3 stack) sehingga membantu seluruh damage Magic tim.`);
        reasonBits.push(`Mengikis Magic Defense lawan secara bertahap dan juga memperbesar damage rekan tim bertipe Magic.`);
        preferredAltSlugs = ['divine-glaive', 'wishing-lantern', 'glowing-wand'];
        advantages = 'Efek pengurangan Magic Defense berlaku untuk seluruh tim dan memberi +5% Movement Speed untuk rotasi.';
        limitations = 'Flat penetration kalah efektif dibanding Divine Glaive jika lawan sudah menumpuk 2+ item Magic Defense besar.';
        roleGroup = 'magic_pen_flat';
      }
    }

    // 16. ANTI-HIGH HP FOR MAGES -> Wishing Lantern
    if (item.slug === 'wishing-lantern') {
      const hp = threatVal('high_hp_stacking');
      const mRes = threatVal('high_magic_res');
      const raw = hp * 1.38 + mRes * 0.45;
      if (raw > 0 && (profile.isMagicDamage || profile.isMixedDamage) && !profile.isPureTank && !profile.isPureSupport) {
        mechScore += raw * 1.22;
        if (hp > 0) matchedThreats.push('high_hp_stacking');
        if (mRes > 0) matchedThreats.push('high_magic_res');
        effectBits.push(`${item.bonus || '+75 Magic Power, +400 Mana, +10% CDR'} · Butterfly Goddess memicu Magic Damage tambahan sebesar 8% Current HP target tiap 900 Magic Damage.`);
        reasonBits.push(`Memberi damage tambahan 8% Current HP setiap 900 Magic Damage yang sangat efektif melelehkan tank/fighter ber-HP tebal.`);
        preferredAltSlugs = ['glowing-wand', 'divine-glaive'];
        advantages = 'Skala damage berbasis % Current HP menghukum hero ber-HP besar sambil tetap memberi CDR dan Mana.';
        limitations = 'Tetap butuh Magic Penetration (Divine Glaive/Genius Wand) jika lawan juga menumpuk Magic Defense tinggi.';
        roleGroup = 'magic_hp_shred';
      }
    }

    // 17. ANTI-CC -> Tough Boots & Brute Force Breastplate
    if (item.slug === 'tough-boots') {
      const cc = threatVal('heavy_cc');
      const mag = threatVal('magic_burst') + threatVal('magic_dps');
      const raw = cc * 1.45 + mag * 0.35;
      if (raw > 20) {
        mechScore += raw * 1.05;
        if (cc > 0) matchedThreats.push('heavy_cc');
        if (threatVal('magic_burst') > 0) matchedThreats.push('magic_burst');
        if (threatVal('magic_dps') > 0) matchedThreats.push('magic_dps');
        effectBits.push(`${item.bonus || '+40 Movement Speed, +18 Magic Defense'} · pasif Fortitude memangkas durasi Crowd Control dan Slow hingga 25%.`);
        reasonBits.push(`Pilihan slot sepatu paling efisien untuk memangkas durasi CC & slow lawan 25% tanpa mengorbankan slot item inti.`);
        preferredAltSlugs = ['brute-force-breastplate', 'warrior-boots'];
        advantages = 'Harga murah (720 Gold), tidak memakan slot damage/defense utama, dan mengurangi seluruh durasi stun/slow 25%.';
        limitations = 'Tidak bisa menghilangkan efek Suppress (seperti Franco/Kaja) dan tidak memberi Physical Defense.';
        roleGroup = 'boots_cc';
      }
    }

    if (item.slug === 'warrior-boots') {
      const phys = threatVal('physical_burst');
      const as = threatVal('attack_speed_onhit');
      const raw = (phys + as) * 0.45;
      if (raw > 22 && (profile.isTankOrBruiser || profile.isPureSupport)) {
        mechScore += raw * 0.9;
        if (phys > 0) matchedThreats.push('physical_burst');
        if (as > 0) matchedThreats.push('attack_speed_onhit');
        effectBits.push(`${item.bonus || '+40 Movement Speed, +18 Physical Defense'} · pasif Valor menambah hingga +20 Physical Defense saat menerima serangan fisik.`);
        reasonBits.push(`Memberi hingga 38 Physical Defense murah sejak early game untuk bertahan di lane melawan tekanan Physical.`);
        preferredAltSlugs = ['tough-boots', 'antique-cuirass'];
        advantages = 'Armor awal sangat efisien di slot sepatu (720 Gold) tanpa menunda item inti.';
        limitations = 'Tidak mengurangi durasi Crowd Control; jika CC lawan berat, Tough Boots tetap lebih aman.';
        roleGroup = 'boots_phys';
      }
    }

    if (item.slug === 'brute-force-breastplate') {
      const cc = threatVal('heavy_cc');
      const phys = threatVal('physical_burst');
      const raw = cc * 1.15 + phys * 0.55;
      if (raw > 24 && (profile.isFighter || profile.isPureTank)) {
        mechScore += raw * 1.05;
        if (cc > 0) matchedThreats.push('heavy_cc');
        if (phys > 0) matchedThreats.push('physical_burst');
        effectBits.push(`${item.bonus || '+800 HP, +20 Physical Defense, +10% CDR'} · memberi Adaptive Attack & +25% Control Duration Reduction di stack penuh.`);
        reasonBits.push(`Menggabungkan ketahanan HP/Armor, Adaptive Attack, dan +25% CC Reduction saat stack penuh untuk fighter/initiator.`);
        preferredAltSlugs = ['tough-boots', 'antique-cuirass', 'queen-s-wings'];
        advantages = 'Efek Control Duration Reduction bisa ditumpuk dengan Tough Boots serta menambah damage & Movement Speed saat bertarung.';
        limitations = 'Butuh 6 stack setelah memberi damage agar efek +25% pengurang CC aktif.';
        roleGroup = 'bruiser_cc';
      }
    }

    // 18. LATE-GAME REVIVE / SAFETY -> Immortality
    if (item.slug === 'immortality') {
      const burst = threatVal('physical_burst') + threatVal('magic_burst') + threatVal('stasis_or_revive') * 0.8;
      if (burst > 25) {
        const fitMult = profile.isPureTank || profile.isPureSupport ? 1.05 : 0.88;
        mechScore += burst * 0.68 * fitMult;
        if (threatVal('physical_burst') > 0) matchedThreats.push('physical_burst');
        if (threatVal('magic_burst') > 0) matchedThreats.push('magic_burst');
        if (threatVal('stasis_or_revive') > 0) matchedThreats.push('stasis_or_revive');
        effectBits.push(`${item.bonus || '+850 HP, +15 Physical Defense'} · membangkitkan kembali hero 2.5 detik setelah tumbang beserta 16% Max HP dan Shield.`);
        reasonBits.push(`Memberi nyawa kedua di teamfight late game agar ${userHero.name} tidak langsung tersingkir saat diincar combo burst lawan.`);
        preferredAltSlugs = ['winter-crown', 'twilight-armor', 'rose-gold-meteor'];
        advantages = 'Kesempatan bangkit kembali sering menentukan hasil perebutan Lord atau defense base di late game.';
        limitations = 'Cooldown sangat lama (210 detik) dan statistik pertahanannya tipis dibanding item defense spesialis.';
        roleGroup = 'revive';
      }
    }

    // 19. ANTI-LIFESTEAL/REFLECT SUSTAIN OFFSET -> Haas' Claws / Endless Battle / Oracle
    if (
      item.slug === 'haas-claws' &&
      threatVal('basic_attack_reflect') > 0 &&
      (profile.isMarksman || (profile.isPhysicalDamage && profile.usesBasicAttack))
    ) {
      mechScore += threatVal('basic_attack_reflect') * 1.1;
      matchedThreats.push('basic_attack_reflect');
      effectBits.push(`${item.bonus || '+40 Physical Attack, +15% AS, +20% Crit Chance'} · ${item.unique || '+20% Lifesteal'} menambal HP yang terpantul oleh Blade Armor.`);
      reasonBits.push(`Lifesteal +20% menahan damage pantulan Blade Armor agar HP ${userHero.name} tidak habis saat menyerang balik.`);
      preferredAltSlugs = ['malefic-roar', 'wind-of-nature', 'endless-battle'];
      advantages = 'Memulihkan HP setiap Basic Attack sehingga duel melawan pemilik Blade Armor tetap bertahan.';
      limitations = 'Tetap perlu Physical Penetration (Malefic Roar/Gun) agar damage menembus +80 Physical Defense.';
      roleGroup = 'carry_sustain';
    }

    if (
      item.slug === 'endless-battle' &&
      (threatVal('high_phys_armor') > 0 || threatVal('physical_immunity') > 0) &&
      profile.isPhysicalDamage &&
      !profile.isPureTank
    ) {
      mechScore += (threatVal('high_phys_armor') * 0.55 + threatVal('physical_immunity') * 0.85);
      if (threatVal('high_phys_armor') > 0) matchedThreats.push('high_phys_armor');
      if (threatVal('physical_immunity') > 0) matchedThreats.push('physical_immunity');
      effectBits.push(`${item.bonus || '+60 Physical Attack, +250 HP, +10% CDR'} · Divine Justice memberi True Damage + pemulihan HP setelah memakai skill.`);
      reasonBits.push(`True Damage dari Divine Justice menembus Armor maupun mitigasi Physical sekaligus memulihkan HP saat duel.`);
      preferredAltSlugs = ['war-axe', 'malefic-roar', 'haas-claws'];
      advantages = 'Memberi True Damage setiap jeda skill, CDR, HP, dan pemulihan HP sekaligus.';
      limitations = 'Bergantung pada rotasi skill setiap 1.5 detik agar Divine Justice terus aktif.';
      roleGroup = 'phys_true_sustain';
    }

    if (item.slug === 'oracle') {
      const mDmg = threatVal('magic_burst') + threatVal('magic_dps');
      if (mDmg > 20 && (profile.isPureTank || profile.isFighter || profile.isPureSupport)) {
        // Especially strong if user hero also has healing/shield OR facing enemy Dominance Ice
        const userHasRegen = userHero.skills.some((s) => s.tags.includes('Heal / Regen') || s.tags.includes('Shield'));
        if (userHasRegen || threatVal('high_magic_res') > 0) {
          mechScore += mDmg * 0.72 + (userHasRegen ? 22 : 0);
          if (threatVal('magic_burst') > 0) matchedThreats.push('magic_burst');
          if (threatVal('magic_dps') > 0) matchedThreats.push('magic_dps');
          effectBits.push(`${item.bonus || '+850 HP, +20 Phys & Magic Defense, +10% CDR'} · Bless meningkatkan Shield dan HP Regen yang diterima sebesar 25%.`);
          reasonBits.push(`Menambah Hybrid Defense + CDR sekaligus memperkuat efek heal/shield ${userHero.name} sebesar 25% untuk mengimbangi tekanan Magic/anti-heal.`);
          preferredAltSlugs = ['radiant-armor', 'valkyrie-s-shield'];
          advantages = 'Memberi keseimbangan HP, Physical & Magic Defense, CDR, dan penguatan 25% Shield/HP Regen.';
          limitations = 'Magic Defense (+20) lebih kecil dibanding item spesialis seperti Valkyrie\'s Shield (+48) atau Radiant Armor (+40 + stack).';
          roleGroup = 'hybrid_sustain_def';
        }
      }
    }

    // 20. MAGE ANTI-SHIELD/BURST SURVIVAL -> Blood Wings
    if (item.slug === 'blood-wings' && isPureMagicCaster) {
      const burst = threatVal('physical_burst') + threatVal('magic_burst');
      if (burst > 25) {
        mechScore += burst * 0.78;
        if (threatVal('physical_burst') > 0) matchedThreats.push('physical_burst');
        if (threatVal('magic_burst') > 0) matchedThreats.push('magic_burst');
        effectBits.push(`${item.bonus || '+90 Magic Power'} · Guard memberi Shield besar (800 + 100% Magic Power) dan bonus Movement Speed untuk kabur atau kite.`);
        reasonBits.push(`Memberi Shield tebal berskala Magic Power plus bonus Movement Speed agar ${userHero.name} selamat dari burst tanpa kehilangan Magic Power.`);
        preferredAltSlugs = ['winter-crown', 'immortality'];
        advantages = 'Tetap menambah +90 Magic Power tinggi sambil memberi Shield penyerap segala jenis damage plus speed boost.';
        limitations = 'Shield baru terisi ulang 20 detik setelah menerima damage; jika terkena poke terus-menerus, shield sulit aktif ulang.';
        roleGroup = 'mage_shield';
      }
    }

    // 21. TANK ANTI-TANK UTILITY -> Cursed Helmet / Thunder Belt
    if (item.slug === 'cursed-helmet' && (profile.isPureTank || profile.isFighter)) {
      const tanky = threatVal('high_hp_stacking') + threatVal('high_magic_res');
      if (tanky > 30) {
        mechScore += tanky * 0.65;
        if (threatVal('high_hp_stacking') > 0) matchedThreats.push('high_hp_stacking');
        if (threatVal('high_magic_res') > 0) matchedThreats.push('high_magic_res');
        effectBits.push(`${item.bonus || '+1200 HP, +20 Magic Defense'} · Burning Soul membakar 1.2% Total HP per detik dan menurunkan Hybrid Defense target hingga 9 poin.`);
        reasonBits.push(`Membantu tim melelehkan frontline tebal lewat burn area %HP sekaligus menurunkan Hybrid Defense lawan.`);
        preferredAltSlugs = ['thunder-belt', 'dominance-ice'];
        advantages = 'Memberi +1200 HP, Magic Defense, clear wave cepat, dan pengurangan Hybrid Defense area untuk membantu carry tim.';
        limitations = 'Pengurangan defense-nya kecil (maks 9 poin) dan hanya bekerja pada jarak sangat dekat.';
        roleGroup = 'tank_shred_utility';
      }
    }

    if (item.slug === 'thunder-belt' && (profile.isPureTank || profile.isFighter || profile.isPureSupport)) {
      const physMag = threatVal('high_hp_stacking') + threatVal('physical_burst') + threatVal('magic_burst');
      if (physMag > 30) {
        mechScore += physMag * 0.52;
        if (threatVal('high_hp_stacking') > 0) matchedThreats.push('high_hp_stacking');
        if (threatVal('physical_burst') > 0) matchedThreats.push('physical_burst');
        effectBits.push(`${item.bonus || '+600 HP, +15 Phys & Magic Defense, +20 MS'} · Thunderbolt memberi True Damage area, slow 99%, dan stack Hybrid Defense permanen.`);
        reasonBits.push(`Menumpuk Hybrid Defense permanen sepanjang match untuk menahan damage campuran sambil memberi True Damage & slow kontrol.`);
        preferredAltSlugs = ['dominance-ice', 'antique-cuirass', 'valkyrie-s-shield'];
        advantages = 'Sangat fleksibel melawan ancaman campuran Physical + Magic berkat Hybrid Defense permanen yang terus bertambah.';
        limitations = 'Butuh waktu mengumpulkan stack sejak early/mid game; di late game instan, item defense besar langsung terasa lebih tebal.';
        roleGroup = 'hybrid_scaling_def';
      }
    }

    if (mechScore <= 0 || matchedThreats.length === 0) continue;

    // Collect exact enemy hero/item target names matched to these threats
    const matchedTargetsSet = new Set<string>();
    for (const t of targets) {
      if (t.threats.some((tk) => matchedThreats.includes(tk))) {
        matchedTargetsSet.add(t.targetName);
      }
    }
    const matchedTargets = Array.from(matchedTargetsSet);

    results.push({
      item,
      score: Math.round(mechScore),
      matchedThreats: Array.from(new Set(matchedThreats)),
      matchedTargets,
      counterEffect: effectBits[0] || formatItemEffectText(item),
      whyRecommended: reasonBits[0] || `${item.name} meredam ancaman utama lawan sesuai role ${userHero.name}.`,
      advantages: advantages || formatItemEffectText(item),
      limitations: limitations || 'Gunakan hanya bila ancaman terkait aktif mengincar hero Anda agar build inti tetap seimbang.',
      roleGroup,
      preferredAltSlugs,
    });
  }

  results.sort((a, b) => b.score - a.score);
  return results;
}

export async function analyzeItemCounter(input: ItemCounterRequest): Promise<ItemCounterResponse> {
  const mode: ItemCounterMode = input.mode === 'specific_item' ? 'specific_item' : 'full_build';
  const heroQuery = String(input.hero || '').trim();
  if (!heroQuery) {
    throw new Error('Pilih hero Anda terlebih dahulu sebelum melakukan analisis counter.');
  }

  const rawEnemyHeroes = Array.from(
    new Set((input.enemyHeroes || []).map((s) => String(s || '').trim()).filter(Boolean))
  ).slice(0, 5);

  const rawEnemyItems = Array.from(
    new Set((input.enemyItems || []).map((s) => String(s || '').trim()).filter(Boolean))
  ).slice(0, mode === 'specific_item' ? 1 : 6);

  if (mode === 'specific_item' && rawEnemyItems.length === 0) {
    throw new Error('Pilih 1 item musuh yang ingin di-counter pada mode Specific Item Counter.');
  }
  if (mode === 'full_build' && rawEnemyHeroes.length === 0 && rawEnemyItems.length === 0) {
    throw new Error('Pilih minimal 1 hero lawan atau 1 item musuh untuk melakukan analisis Full Build.');
  }

  // Fetch cached catalog, user hero, patch, and Rone status in parallel
  const [userHero, itemsPack, patchInfo, roneComp] = await Promise.all([
    getHeroDetail(heroQuery),
    getAllItems(),
    getPatchInfo(),
    getRoneRankComparison(),
  ]);

  const { resolve } = buildItemLookup(itemsPack.items);

  // Resolve enemy items strictly against live MLBBDex catalog
  const resolvedEnemyItems: NormalizedItem[] = [];
  for (const rawItem of rawEnemyItems) {
    const found = resolve(rawItem);
    if (!found) {
      throw new Error(`Item musuh "${rawItem}" tidak ditemukan dalam katalog MLBBDex.`);
    }
    if (!resolvedEnemyItems.some((x) => x.slug === found.slug)) {
      resolvedEnemyItems.push(found);
    }
  }

  // Resolve enemy heroes in parallel
  const resolvedEnemyHeroes = await Promise.all(
    rawEnemyHeroes.map(async (eh) => {
      try {
        return await getHeroDetail(eh);
      } catch {
        throw new Error(`Hero lawan "${eh}" tidak ditemukan dalam katalog MLBBDex.`);
      }
    })
  );

  // Build unified Threat Accumulator & Target Vectors
  const threats = new Map<ThreatKey, ThreatAccumulator>();
  const targetVectors: TargetVector[] = [];

  const registerThreat = (key: ThreatKey, weight: number, sourceName: string, reason: string) => {
    const meta = THREAT_META[key];
    let acc = threats.get(key);
    if (!acc) {
      acc = {
        key,
        label: meta.label,
        score: 0,
        sources: new Set<string>(),
        sourceDetails: new Map<string, string[]>(),
        mechanicalNote: meta.mechanicalNote,
      };
      threats.set(key, acc);
    }
    acc.score += weight;
    acc.sources.add(sourceName);
    const list = acc.sourceDetails.get(sourceName) || [];
    list.push(reason);
    acc.sourceDetails.set(sourceName, list);
  };

  const enemyItemSummaries: ItemCounterResponse['enemyItems'] = [];
  for (const item of resolvedEnemyItems) {
    const { threats: itemThreats, traitLabels } = extractEnemyItemThreats(item);
    // In specific_item mode, enemy item carries full priority weight
    const mult = mode === 'specific_item' ? 1.5 : 1.15;
    for (const t of itemThreats) {
      registerThreat(t.key, Math.round(t.weight * mult), item.name, t.reason);
    }
    enemyItemSummaries.push({
      ...toSnapshot(item),
      detectedTraits: traitLabels,
    });
    targetVectors.push({
      targetType: 'enemy_item',
      targetSlug: item.slug,
      targetName: item.name,
      targetImage: item.image,
      targetMeta: item.bonus || item.category,
      threats: Array.from(new Set(itemThreats.map((t) => t.key))),
      traitLabels,
    });
  }

  const enemyHeroSummaries: ItemCounterResponse['enemyHeroes'] = [];
  for (const eh of resolvedEnemyHeroes) {
    const { threats: heroThreats, traitLabels } = extractEnemyHeroThreats(eh);
    // In specific_item mode, enemy hero provides supporting context (lower weight than the target item)
    const mult = mode === 'specific_item' ? 0.45 : 1.0;
    for (const t of heroThreats) {
      registerThreat(t.key, Math.round(t.weight * mult), eh.name, t.reason);
    }
    enemyHeroSummaries.push({
      slug: eh.slug,
      name: eh.name,
      roles: eh.roles,
      damageType: eh.damageType,
      imageIcon: eh.imageIcon,
      detectedTraits: traitLabels,
    });
    targetVectors.push({
      targetType: 'enemy_hero',
      targetSlug: eh.slug,
      targetName: eh.name,
      targetImage: eh.imageIcon,
      targetMeta: `${eh.roles.join(' / ')}${eh.damageType ? ` · ${eh.damageType}` : ''}`,
      threats: Array.from(new Set(heroThreats.map((t) => t.key))),
      traitLabels,
    });
  }

  // Evaluate candidate counter items
  const allCandidates = evaluateCandidateCounters(userHero, itemsPack.items, threats, targetVectors);

  // Diversify top picks so we don't stack redundant counters (e.g. two boots or two pure anti-heal items)
  // and never force 6 counter items that ruin core build balance.
  const maxBestCounters = mode === 'specific_item' ? 4 : 5;
  const selectedBest: EvaluatedCandidate[] = [];
  const usedGroups = new Set<string>();
  const usedSlugs = new Set<string>();

  for (const cand of allCandidates) {
    if (selectedBest.length >= maxBestCounters) break;
    // Allow at most 1 boots item and at most 1 item per narrow mechanical group
    const groupKey =
      cand.roleGroup.startsWith('boots_')
        ? 'boots'
        : cand.roleGroup === 'anti_heal'
        ? 'anti_heal'
        : cand.roleGroup;
    if (usedGroups.has(groupKey)) continue;

    // Require high-fit or strong score after top 2 picks
    if (selectedBest.length >= 2 && cand.score < 28) continue;

    usedGroups.add(groupKey);
    usedSlugs.add(cand.item.slug);
    selectedBest.push(cand);
  }

  // Assign Priority tiers & alternatives
  const topScore = selectedBest[0]?.score || 1;
  const { bySlug } = buildItemLookup(itemsPack.items);

  const bestCounters: ItemCounterCard[] = selectedBest.map((cand, idx) => {
    const ratio = cand.score / topScore;
    let priority: CounterPriority = 'Low';
    let priorityReason = 'Situasional untuk fase late game atau penyesuaian jika target terkait mendominasi.';
    if (idx === 0 || (idx === 1 && ratio >= 0.72)) {
      priority = 'High';
      priorityReason =
        'Menangkal sumber ancaman terbesar yang terdeteksi dari kombinasi hero/item musuh saat ini.';
    } else if (idx <= 2 || ratio >= 0.5) {
      priority = 'Medium';
      priorityReason =
        'Melengkapi pertahanan atau penetrasi pada fase mid game saat komposisi lawan mulai lengkap.';
    }

    // Resolve alternative item from preferredAltSlugs or next best unused candidate
    let altEntry: ItemCounterCard['alternative'] = null;
    for (const altSlug of cand.preferredAltSlugs) {
      const altItem = bySlug.get(altSlug);
      if (altItem && !usedSlugs.has(altItem.slug)) {
        const matchedCand = allCandidates.find((c) => c.item.slug === altSlug);
        altEntry = {
          item: toSnapshot(altItem),
          tradeOff:
            matchedCand?.advantages ||
            formatItemEffectText(altItem),
        };
        break;
      }
    }
    if (!altEntry && cand.preferredAltSlugs.length > 0) {
      const altItem = bySlug.get(cand.preferredAltSlugs[0]);
      if (altItem && altItem.slug !== cand.item.slug) {
        altEntry = {
          item: toSnapshot(altItem),
          tradeOff: formatItemEffectText(altItem),
        };
      }
    }

    return {
      rank: idx + 1,
      item: toSnapshot(cand.item),
      counterTargets: cand.matchedTargets.length > 0 ? cand.matchedTargets : ['Komposisi Lawan'],
      counterEffect: cand.counterEffect,
      whyRecommended: cand.whyRecommended,
      priority,
      priorityReason,
      advantages: cand.advantages,
      limitations: cand.limitations,
      alternative: altEntry,
    };
  });

  // Build explicit Counter Mapping: Enemy Item / Enemy Hero -> Recommended Counter Items
  const counterMapping: CounterMappingEntry[] = targetVectors.map((tv) => {
    const matchingCards = bestCounters
      .filter((bc) => {
        const cand = selectedBest.find((s) => s.item.slug === bc.item.slug);
        return cand && cand.matchedThreats.some((tk) => tv.threats.includes(tk));
      })
      .slice(0, 3)
      .map((bc) => ({
        slug: bc.item.slug,
        name: bc.item.name,
        image: bc.item.image,
        priority: bc.priority,
        effectShort: bc.counterEffect,
      }));

    // Fallback to top counter candidate if target had mild generic stats
    if (matchingCards.length === 0 && bestCounters[0]) {
      matchingCards.push({
        slug: bestCounters[0].item.slug,
        name: bestCounters[0].item.name,
        image: bestCounters[0].item.image,
        priority: bestCounters[0].priority,
        effectShort: bestCounters[0].counterEffect,
      });
    }

    return {
      targetType: tv.targetType,
      targetSlug: tv.targetSlug,
      targetName: tv.targetName,
      targetImage: tv.targetImage,
      targetMeta: tv.targetMeta,
      detectedThreats: tv.traitLabels,
      recommendedItems: matchingCards,
    };
  });

  // Build 3 Purchase Priority Tiers
  const highItems = bestCounters.filter((c) => c.priority === 'High');
  const medItems = bestCounters.filter((c) => c.priority === 'Medium');
  const lowItems = bestCounters.filter((c) => c.priority === 'Low');

  const purchasePriority: PurchasePriorityTier[] = (
    [
      {
        tier: 1 as const,
        title: '1. Prioritas Utama — Threat Kritis',
        subtitle: 'Ambil lebih awal (setelah sepatu atau 1 item inti) untuk meredam sumber masalah terbesar.',
        items: highItems.map((c) => ({
          slug: c.item.slug,
          name: c.item.name,
          image: c.item.image,
          price: c.item.price,
          priority: c.priority,
          timingHint: c.item.category === 'Movement' ? 'Slot 1 (Sepatu)' : 'Slot 2–3 (Early–Mid Game)',
          reason: c.whyRecommended,
        })),
      },
      {
        tier: 2 as const,
        title: '2. Prioritas Kedua — Pendukung Komposisi',
        subtitle: 'Dibeli di mid game untuk menutup ancaman sekunder atau menembus pertahanan lawan yang mulai jadi.',
        items: medItems.map((c) => ({
          slug: c.item.slug,
          name: c.item.name,
          image: c.item.image,
          price: c.item.price,
          priority: c.priority,
          timingHint: 'Slot 4–5 (Mid Game)',
          reason: c.whyRecommended,
        })),
      },
      {
        tier: 3 as const,
        title: '3. Situasional — Late Game & Penyesuaian',
        subtitle: 'Opsional pada slot penutup; jangan mengganti seluruh item inti hero Anda jika tidak dibutuhkan.',
        items: lowItems.map((c) => ({
          slug: c.item.slug,
          name: c.item.name,
          image: c.item.image,
          price: c.item.price,
          priority: c.priority,
          timingHint: 'Slot 5–6 (Late Game / Swap)',
          reason: c.whyRecommended,
        })),
      },
    ] satisfies PurchasePriorityTier[]
  ).filter((t) => t.items.length > 0);

  // Build Alternative Items (unused strong candidates + paired alternatives)
  const alternativeItems: AlternativeCounterEntry[] = [];
  const altSeen = new Set<string>();
  for (const cand of allCandidates) {
    if (usedSlugs.has(cand.item.slug) || altSeen.has(cand.item.slug)) continue;
    if (alternativeItems.length >= 4) break;
    altSeen.add(cand.item.slug);
    const primaryMatch = bestCounters.find((bc) =>
      selectedBest.find((s) => s.item.slug === bc.item.slug)?.matchedThreats.some((t) => cand.matchedThreats.includes(t))
    );
    alternativeItems.push({
      item: toSnapshot(cand.item),
      replacesOrPairsWith: primaryMatch ? primaryMatch.item.name : bestCounters[0]?.item.name || '-',
      whenToPick: cand.whyRecommended,
      tradeOff: cand.limitations,
    });
  }

  // Detected Threats ordered by severity
  const detectedThreatsList: DetectedThreatSummary[] = Array.from(threats.values())
    .sort((a, b) => b.score - a.score)
    .slice(0, 6)
    .map((t, idx) => ({
      key: t.key,
      label: t.label,
      severity: idx === 0 || t.score >= 55 ? 'High' : t.score >= 30 ? 'Medium' : 'Low',
      sources: Array.from(t.sources),
      mechanicalNote: t.mechanicalNote,
    }));

  const profile = getHeroProfile(userHero);
  const roleLabel = userHero.roles.join(' / ') || 'Fleksibel';
  const dmgLabel = userHero.damageType || (profile.isMagicDamage ? 'Magic' : 'Physical');

  const heroContext = `${userHero.name} berperan sebagai ${roleLabel} dengan profil serangan utama ${dmgLabel}${
    userHero.attackType ? ` (${userHero.attackType})` : ''
  }. Seluruh rekomendasi counter disaring agar selaras dengan stat dan mekanik skill ${userHero.name}.`;

  const threatSummary =
    detectedThreatsList.length > 0
      ? `Ancaman terbesar yang terdeteksi berasal dari ${detectedThreatsList
          .slice(0, 3)
          .map((t) => `${t.label} (${t.sources.slice(0, 3).join(', ')})`)
          .join('; ')}.`
      : 'Belum ada ancaman ekstrem yang mendominasi; prioritaskan keseimbangan build inti dengan satu slot pengaman.';

  const buildBalanceAdvice = profile.isPureTank || profile.isPureSupport
    ? 'Sebagai Tank/Support, Anda dapat memprioritaskan 3–5 item pertahanan counter sesuai komposisi lawan dengan tetap menjaga satu slot sepatu situasional dan item aura tim.'
    : 'Jangan memaksa seluruh 6 slot diisi item counter. Pertahankan 3–4 item damage/core utama hero Anda dan sisipkan maksimal 1–2 item counter kritis (ditambah sepatu situasional) agar damage output tetap relevan di late game.';

  const nowIso = new Date().toISOString();

  return {
    success: true,
    mode,
    modeLabel: mode === 'specific_item' ? 'Specific Item Counter' : 'Full Build Analysis',
    userHero: {
      slug: userHero.slug,
      name: userHero.name,
      roles: userHero.roles,
      lanes: userHero.lanes,
      damageType: userHero.damageType,
      attackType: userHero.attackType,
      imageIcon: userHero.imageIcon,
      imagePortrait: userHero.imagePortrait,
    },
    enemyHeroes: enemyHeroSummaries,
    enemyItems: enemyItemSummaries,
    detectedThreats: detectedThreatsList,
    bestCounters,
    counterMapping,
    purchasePriority,
    alternativeItems,
    analysisExplanation: {
      heroContext,
      threatSummary,
      buildBalanceAdvice,
    },
    patchInfo: {
      ...patchInfo,
      freshnessNote: patchInfo.version
        ? `Atribut item, pasif, dan profil hero mengikuti Patch Live ${patchInfo.version}${patchInfo.date ? ` (${patchInfo.date})` : ''} dari katalog MLBBDex.`
        : 'Data item dan hero diambil dari katalog live MLBBDex.',
    },
    metadata: {
      source: 'MLBBDex Live Item & Hero Mechanics Engine',
      attribution: getMlbbCoachAttribution(),
      mlbbdexStatus: {
        ...getMlbbdexHealth(),
        status: userHero.isStale || itemsPack.isStale ? 'stale_cache' : getMlbbdexHealth().status,
      },
      roneStatus: roneComp.status,
      fetchedAt: nowIso,
    },
  };
}
