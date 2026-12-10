import { HeroId, UNIT_SPECS } from '../constants';

export type HeroStatKey = 'fuerza' | 'velocidad' | 'vitalidad' | 'maestria';

export interface HeroBuildConfig {
  fuerza: number;
  velocidad: number;
  vitalidad: number;
  maestria: number;
}

export const HERO_STAT_POINT_BUDGET = 6;
export const HERO_STAT_MAX_PER_ATTR = 5;

export const DEFAULT_HERO_BUILD: HeroBuildConfig = {
  fuerza: 2,
  velocidad: 2,
  vitalidad: 1,
  maestria: 1,
};

export interface HeroStatMeta {
  key: HeroStatKey;
  label: string;
  shortLabel: string;
  description: string;
  color: string;
}

export const HERO_STAT_META: HeroStatMeta[] = [
  {
    key: 'fuerza',
    label: 'Fuerza',
    shortLabel: 'FUE',
    description: '+8% ATQ / pto',
    color: '#fb923c',
  },
  {
    key: 'velocidad',
    label: 'Velocidad',
    shortLabel: 'VEL',
    description: '+7% Vel. y -4% enfriamiento / pto',
    color: '#fde047',
  },
  {
    key: 'vitalidad',
    label: 'Vitalidad',
    shortLabel: 'VIT',
    description: '+10% PV y +1 DEF / pto',
    color: '#4ade80',
  },
  {
    key: 'maestria',
    label: 'Maestría',
    shortLabel: 'MAE',
    description: '+8% Alcance/Aura y +15% poder elemental / pto',
    color: '#c084fc',
  },
];

export interface HeroBuildPreset {
  id: string;
  label: string;
  build: HeroBuildConfig;
}

export const HERO_BUILD_PRESETS: HeroBuildPreset[] = [
  {
    id: 'equilibrado',
    label: 'Equilibrado',
    build: { fuerza: 2, velocidad: 2, vitalidad: 1, maestria: 1 },
  },
  {
    id: 'asalto',
    label: 'Asalto',
    build: { fuerza: 4, velocidad: 2, vitalidad: 0, maestria: 0 },
  },
  {
    id: 'tanque',
    label: 'Tanque',
    build: { fuerza: 1, velocidad: 0, vitalidad: 4, maestria: 1 },
  },
  {
    id: 'relampago',
    label: 'Relámpago',
    build: { fuerza: 1, velocidad: 4, vitalidad: 0, maestria: 1 },
  },
];

export interface ComputedHeroStats {
  maxHp: number;
  attack: number;
  defense: number;
  speed: number;
  range: number;
  attackCooldown: number;
  auraRadiusMult: number;
  reactionPowerMult: number;
}

const STAT_KEYS: readonly HeroStatKey[] = [
  'fuerza',
  'velocidad',
  'vitalidad',
  'maestria',
];

const TRIM_ORDER: readonly HeroStatKey[] = [
  'maestria',
  'vitalidad',
  'velocidad',
  'fuerza',
];

function clampAttr(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(HERO_STAT_MAX_PER_ATTR, Math.floor(value)));
}

export function getHeroBuildPointsUsed(build: HeroBuildConfig): number {
  return (
    clampAttr(build.fuerza) +
    clampAttr(build.velocidad) +
    clampAttr(build.vitalidad) +
    clampAttr(build.maestria)
  );
}

/**
 * Sanitizes a raw/partial hero build: clamps each attribute to integer [0..5]
 * and trims excess points deterministically if the total exceeds the 6-point budget.
 */
export function sanitizeHeroBuild(
  raw?: Partial<HeroBuildConfig> | null,
): HeroBuildConfig {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_HERO_BUILD };
  }

  const hasAnyNumericKey = STAT_KEYS.some(
    (k) => typeof raw[k] === 'number' && Number.isFinite(raw[k]),
  );
  if (!hasAnyNumericKey) {
    return { ...DEFAULT_HERO_BUILD };
  }

  const sanitized: HeroBuildConfig = {
    fuerza: clampAttr(raw.fuerza),
    velocidad: clampAttr(raw.velocidad),
    vitalidad: clampAttr(raw.vitalidad),
    maestria: clampAttr(raw.maestria),
  };

  let excess = getHeroBuildPointsUsed(sanitized) - HERO_STAT_POINT_BUDGET;
  if (excess > 0) {
    for (const key of TRIM_ORDER) {
      if (excess <= 0) break;
      const take = Math.min(sanitized[key], excess);
      sanitized[key] -= take;
      excess -= take;
    }
  }

  return sanitized;
}

export function getHeroAttackCooldownMult(build: HeroBuildConfig): number {
  const b = sanitizeHeroBuild(build);
  return Math.max(0.6, Number((1 - b.velocidad * 0.04).toFixed(4)));
}

/**
 * Computes effective stats for a player Hero given its base UNIT_SPECS entry
 * and customized HeroBuildConfig.
 */
export function computeHeroStats(
  heroKind: HeroId,
  build: HeroBuildConfig,
): ComputedHeroStats {
  const spec = UNIT_SPECS[heroKind];
  const b = sanitizeHeroBuild(build);

  const attackMult = 1 + b.fuerza * 0.08;
  const speedMult = 1 + b.velocidad * 0.07;
  const cooldownMult = Math.max(0.6, 1 - b.velocidad * 0.04);
  const hpMult = 1 + b.vitalidad * 0.1;
  const auraRadiusMult = Number((1 + b.maestria * 0.08).toFixed(4));
  const reactionPowerMult = Number((1 + b.maestria * 0.15).toFixed(4));

  return {
    maxHp: Math.round(spec.hp * hpMult),
    attack: Math.round(spec.attack * attackMult),
    defense: spec.defense + b.vitalidad,
    speed: Math.round(spec.speed * speedMult),
    range: Math.round(spec.range * auraRadiusMult),
    attackCooldown: Number((spec.attackCooldown * cooldownMult).toFixed(3)),
    auraRadiusMult,
    reactionPowerMult,
  };
}
