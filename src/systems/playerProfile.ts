import { ElementType } from '../constants';
import { ReactionId } from './elementalReactions';
import {
  HeroBuildConfig,
  sanitizeHeroBuild,
} from './heroCustomization';

export const PROFILE_STORAGE_KEY = 'bastion_profile_v1';

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem?(key: string): void;
}

export interface PlayerPreferences {
  reduceMotion: boolean;
  reduceParticles: boolean;
  defaultSpeed: 1 | 2;
  lastHero?: string;
  lastPet?: string;
  lastMap?: string;
  heroBuild?: HeroBuildConfig;
}

export interface PlayerProfile {
  version: 1;
  bestScore: number;
  totalMatches: number;
  totalWins: number;
  fastestVictorySec: number | null;
  totalReactions: number;
  totalElitesDefeated: number;
  damageByElement: Record<ElementType, number>;
  prefs: PlayerPreferences;
}

export interface MatchStatsTracker {
  damageByElement: Record<ElementType, number>;
  reactionsTriggered: number;
  reactionsById: Record<ReactionId, number>;
  elitesDefeated: number;
}

export interface CommitMatchResult {
  isNewRecord: boolean;
  profile: PlayerProfile;
}

export interface KeyboardShortcutSpec {
  keys: string;
  label: string;
  category: 'camara' | 'combate' | 'sistema';
}

export const KEYBOARD_SHORTCUTS: readonly KeyboardShortcutSpec[] = [
  { keys: 'Espacio', label: 'Pausa / Reanudar', category: 'sistema' },
  { keys: 'V', label: 'Velocidad 1x / 2x', category: 'sistema' },
  { keys: 'Q', label: 'Héroe + Mascota', category: 'combate' },
  { keys: 'H', label: 'Centrar en Bastión', category: 'camara' },
  { keys: 'F3', label: 'Monitor FPS / Debug', category: 'sistema' },
  {
    keys: 'Doble clic',
    label: 'Seleccionar visibles del mismo tipo',
    category: 'combate',
  },
  { keys: 'WASD / Flechas', label: 'Mover cámara', category: 'camara' },
  { keys: 'Esc', label: 'Menú / Cancelar', category: 'sistema' },
];

const ALL_ELEMENTS: readonly ElementType[] = [
  'worker',
  'fire',
  'water',
  'plant',
  'lightning',
  'siege',
  'arcane',
];

const ALL_REACTIONS: readonly ReactionId[] = [
  'vaporizacion',
  'sobrecarga',
  'electrocucion',
  'incendio_vivo',
  'raiz_cristalina',
  'resonancia_arcana',
];

export function createEmptyDamageByElement(): Record<ElementType, number> {
  return {
    worker: 0,
    fire: 0,
    water: 0,
    plant: 0,
    lightning: 0,
    siege: 0,
    arcane: 0,
  };
}

export function createDefaultProfile(): PlayerProfile {
  return {
    version: 1,
    bestScore: 0,
    totalMatches: 0,
    totalWins: 0,
    fastestVictorySec: null,
    totalReactions: 0,
    totalElitesDefeated: 0,
    damageByElement: createEmptyDamageByElement(),
    prefs: {
      reduceMotion: false,
      reduceParticles: false,
      defaultSpeed: 1,
    },
  };
}

function resolveStorage(explicit?: StorageLike | null): StorageLike | null {
  if (explicit !== undefined) return explicit;
  try {
    if (typeof globalThis !== 'undefined' && 'localStorage' in globalThis) {
      const candidate = (globalThis as { localStorage?: StorageLike })
        .localStorage;
      if (
        candidate &&
        typeof candidate.getItem === 'function' &&
        typeof candidate.setItem === 'function'
      ) {
        return candidate;
      }
    }
  } catch {
    return null;
  }
  return null;
}

function toSafeNonNegNumber(val: unknown, fallback = 0): number {
  return typeof val === 'number' && Number.isFinite(val) && val >= 0
    ? val
    : fallback;
}

function sanitizeProfile(raw: unknown): PlayerProfile {
  const base = createDefaultProfile();
  if (!raw || typeof raw !== 'object') return base;
  const obj = raw as Record<string, unknown>;

  base.bestScore = Math.round(toSafeNonNegNumber(obj.bestScore, 0));
  base.totalMatches = Math.floor(toSafeNonNegNumber(obj.totalMatches, 0));
  base.totalWins = Math.floor(toSafeNonNegNumber(obj.totalWins, 0));
  base.totalReactions = Math.floor(toSafeNonNegNumber(obj.totalReactions, 0));
  base.totalElitesDefeated = Math.floor(
    toSafeNonNegNumber(obj.totalElitesDefeated, 0),
  );

  if (
    typeof obj.fastestVictorySec === 'number' &&
    Number.isFinite(obj.fastestVictorySec) &&
    obj.fastestVictorySec > 0
  ) {
    base.fastestVictorySec = obj.fastestVictorySec;
  }

  if (obj.damageByElement && typeof obj.damageByElement === 'object') {
    const dmg = obj.damageByElement as Record<string, unknown>;
    for (const el of ALL_ELEMENTS) {
      base.damageByElement[el] = Math.round(toSafeNonNegNumber(dmg[el], 0));
    }
  }

  if (obj.prefs && typeof obj.prefs === 'object') {
    const p = obj.prefs as Record<string, unknown>;
    base.prefs.reduceMotion = Boolean(p.reduceMotion);
    base.prefs.reduceParticles = Boolean(p.reduceParticles);
    base.prefs.defaultSpeed = p.defaultSpeed === 2 ? 2 : 1;
    if (typeof p.lastHero === 'string' && p.lastHero.length > 0) {
      base.prefs.lastHero = p.lastHero;
    }
    if (typeof p.lastPet === 'string' && p.lastPet.length > 0) {
      base.prefs.lastPet = p.lastPet;
    }
    if (typeof p.lastMap === 'string' && p.lastMap.length > 0) {
      base.prefs.lastMap = p.lastMap;
    }
    if (p.heroBuild && typeof p.heroBuild === 'object') {
      base.prefs.heroBuild = sanitizeHeroBuild(
        p.heroBuild as Partial<HeroBuildConfig>,
      );
    }
  }

  return base;
}

export function loadPlayerProfile(
  storage?: StorageLike | null,
): PlayerProfile {
  const store = resolveStorage(storage);
  if (!store) return createDefaultProfile();

  try {
    const raw = store.getItem(PROFILE_STORAGE_KEY);
    if (!raw) return createDefaultProfile();
    const parsed: unknown = JSON.parse(raw);
    return sanitizeProfile(parsed);
  } catch {
    return createDefaultProfile();
  }
}

export function savePlayerProfile(
  profile: PlayerProfile,
  storage?: StorageLike | null,
): boolean {
  const store = resolveStorage(storage);
  if (!store) return false;
  try {
    store.setItem(PROFILE_STORAGE_KEY, JSON.stringify(profile));
    return true;
  } catch {
    return false;
  }
}

export function updatePlayerPrefs(
  patch: Partial<PlayerPreferences>,
  storage?: StorageLike | null,
): PlayerProfile {
  const profile = loadPlayerProfile(storage);
  const nextHeroBuild =
    patch.heroBuild !== undefined
      ? sanitizeHeroBuild(patch.heroBuild)
      : profile.prefs.heroBuild;
  profile.prefs = {
    ...profile.prefs,
    ...patch,
    defaultSpeed:
      patch.defaultSpeed === 2
        ? 2
        : patch.defaultSpeed === 1
          ? 1
          : profile.prefs.defaultSpeed,
    ...(nextHeroBuild ? { heroBuild: nextHeroBuild } : {}),
  };
  savePlayerProfile(profile, storage);
  return profile;
}

export function resetPlayerProfile(
  storage?: StorageLike | null,
): PlayerProfile {
  const fresh = createDefaultProfile();
  savePlayerProfile(fresh, storage);
  return fresh;
}

export function createMatchStats(): MatchStatsTracker {
  const reactionsById = {} as Record<ReactionId, number>;
  for (const id of ALL_REACTIONS) {
    reactionsById[id] = 0;
  }
  return {
    damageByElement: createEmptyDamageByElement(),
    reactionsTriggered: 0,
    reactionsById,
    elitesDefeated: 0,
  };
}

export function recordDamage(
  stats: MatchStatsTracker,
  element: ElementType,
  amount: number,
): void {
  if (!Number.isFinite(amount) || amount <= 0) return;
  stats.damageByElement[element] =
    (stats.damageByElement[element] ?? 0) + amount;
}

export function recordReaction(
  stats: MatchStatsTracker,
  reactionId: ReactionId,
): void {
  stats.reactionsTriggered += 1;
  stats.reactionsById[reactionId] =
    (stats.reactionsById[reactionId] ?? 0) + 1;
}

export function recordEliteKill(stats: MatchStatsTracker): void {
  stats.elitesDefeated += 1;
}

export function getTopReaction(
  stats: MatchStatsTracker,
): { id: ReactionId; count: number } | null {
  let bestId: ReactionId | null = null;
  let bestCount = 0;
  for (const id of ALL_REACTIONS) {
    const count = stats.reactionsById[id] ?? 0;
    if (count > bestCount) {
      bestCount = count;
      bestId = id;
    }
  }
  return bestId ? { id: bestId, count: bestCount } : null;
}

/**
 * Merges finished-match telemetry into the persistent player profile,
 * detects new high scores, and saves back to `localStorage`.
 */
export function commitMatchToProfile(
  stats: MatchStatsTracker,
  score: number,
  won: boolean,
  durationSec: number,
  storage?: StorageLike | null,
): CommitMatchResult {
  const profile = loadPlayerProfile(storage);
  const safeScore = Math.round(toSafeNonNegNumber(score, 0));
  const safeDuration = toSafeNonNegNumber(durationSec, 0);

  const isNewRecord = safeScore > 0 && safeScore > profile.bestScore;
  if (isNewRecord) {
    profile.bestScore = safeScore;
  }

  profile.totalMatches += 1;
  if (won) {
    profile.totalWins += 1;
    if (
      safeDuration > 0 &&
      (profile.fastestVictorySec === null ||
        safeDuration < profile.fastestVictorySec)
    ) {
      profile.fastestVictorySec = Math.round(safeDuration * 10) / 10;
    }
  }

  profile.totalReactions += Math.max(0, Math.floor(stats.reactionsTriggered));
  profile.totalElitesDefeated += Math.max(0, Math.floor(stats.elitesDefeated));

  for (const el of ALL_ELEMENTS) {
    const dealt = toSafeNonNegNumber(stats.damageByElement[el], 0);
    profile.damageByElement[el] = Math.round(
      (profile.damageByElement[el] ?? 0) + dealt,
    );
  }

  savePlayerProfile(profile, storage);
  return { isNewRecord, profile };
}
