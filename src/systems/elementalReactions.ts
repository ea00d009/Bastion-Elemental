import { ElementType, Faction } from '../constants';

export type ReactionId =
  | 'vaporizacion'
  | 'sobrecarga'
  | 'electrocucion'
  | 'incendio_vivo'
  | 'raiz_cristalina'
  | 'resonancia_arcana';

export type ReactionIconKey =
  | 'vapor'
  | 'overload'
  | 'electro'
  | 'wildfire'
  | 'crystal_root'
  | 'arcane_resonance';

export interface ReactionStatusEffect {
  armorShredSec?: number;
  armorShredPct?: number;
  stunSec?: number;
  slowSec?: number;
  burnDps?: number;
  burnSec?: number;
  chainCount?: number;
  allyHeal?: number;
}

export interface ReactionSpec {
  id: ReactionId;
  name: string;
  shortDescription: string;
  elements: readonly [ElementType, ElementType | 'any'];
  color: string;
  bonusDamageMult: number;
  aoeRadius: number;
  statusEffect: ReactionStatusEffect;
  iconKey: ReactionIconKey;
}

export const PRIME_WINDOW_SEC = 4.5;
export const REACTION_ICD_SEC = 1.4;
export const DEFAULT_ARMOR_SHRED_PCT = 0.3;

export const REACTION_CATALOG: Record<ReactionId, ReactionSpec> = {
  vaporizacion: {
    id: 'vaporizacion',
    name: 'Vaporización',
    shortDescription:
      'Estallido de vapor que suma daño explosivo y quiebra la armadura rival.',
    elements: ['fire', 'water'],
    color: '#22d3ee',
    bonusDamageMult: 0.65,
    aoeRadius: 68,
    statusEffect: {
      armorShredSec: 4.5,
      armorShredPct: 0.3,
    },
    iconKey: 'vapor',
  },
  sobrecarga: {
    id: 'sobrecarga',
    name: 'Sobrecarga',
    shortDescription:
      'Detonación de plasma en área que aturde brevemente a los enemigos.',
    elements: ['fire', 'lightning'],
    color: '#f97316',
    bonusDamageMult: 0.55,
    aoeRadius: 96,
    statusEffect: {
      stunSec: 1.1,
    },
    iconKey: 'overload',
  },
  electrocucion: {
    id: 'electrocucion',
    name: 'Electrocución',
    shortDescription:
      'Descarga encadenada que salta entre rivales cercanos y los ralentiza.',
    elements: ['water', 'lightning'],
    color: '#fde047',
    bonusDamageMult: 0.4,
    aoeRadius: 115,
    statusEffect: {
      chainCount: 3,
      slowSec: 2.5,
      stunSec: 0.45,
    },
    iconKey: 'electro',
  },
  incendio_vivo: {
    id: 'incendio_vivo',
    name: 'Incendio Vivo',
    shortDescription:
      'Fuego voraz que quema al objetivo de forma continua en un radio cercano.',
    elements: ['fire', 'plant'],
    color: '#ef4444',
    bonusDamageMult: 0.35,
    aoeRadius: 72,
    statusEffect: {
      burnDps: 14,
      burnSec: 4.0,
    },
    iconKey: 'wildfire',
  },
  raiz_cristalina: {
    id: 'raiz_cristalina',
    name: 'Raíz Cristalina',
    shortDescription:
      'Enraíza y ralentiza al enemigo mientras sana a las tropas aliadas cercanas.',
    elements: ['water', 'plant'],
    color: '#34d399',
    bonusDamageMult: 0.25,
    aoeRadius: 110,
    statusEffect: {
      slowSec: 3.2,
      allyHeal: 24,
    },
    iconKey: 'crystal_root',
  },
  resonancia_arcana: {
    id: 'resonancia_arcana',
    name: 'Resonancia Arcana',
    shortDescription:
      'Pulso místico que amplifica el daño en área y debilita defensas rivales.',
    elements: ['arcane', 'any'],
    color: '#c084fc',
    bonusDamageMult: 0.5,
    aoeRadius: 105,
    statusEffect: {
      armorShredSec: 3.5,
      armorShredPct: 0.25,
      stunSec: 0.5,
    },
    iconKey: 'arcane_resonance',
  },
};

export const REACTION_LIST: readonly ReactionSpec[] = [
  REACTION_CATALOG.vaporizacion,
  REACTION_CATALOG.sobrecarga,
  REACTION_CATALOG.electrocucion,
  REACTION_CATALOG.incendio_vivo,
  REACTION_CATALOG.raiz_cristalina,
  REACTION_CATALOG.resonancia_arcana,
];

export interface ElementalStatusEntry {
  primedElement: ElementType | null;
  primedTimer: number;
  primedAt: number;
  armorShredTimer: number;
  armorShredPct: number;
  burnTimer: number;
  burnDps: number;
  burnSourceFaction: Faction | null;
  stunTimer: number;
  slowTimer: number;
  reactionCooldown: number;
  lastReactionTime: number;
}

export type ElementalStatusState = Map<string, ElementalStatusEntry>;

export interface ReactionTriggerResult {
  reactionId: ReactionId;
  spec: ReactionSpec;
  targetId: string;
  primedElement: ElementType;
  triggerElement: ElementType;
  bonusDamage: number;
  aoeRadius: number;
  armorShredSec: number;
  armorShredPct: number;
  stunSec: number;
  slowSec: number;
  burnDps: number;
  burnSec: number;
  chainCount: number;
  allyHeal: number;
  color: string;
  label: string;
}

export interface ElementalHitOutcome {
  triggered: ReactionTriggerResult | null;
  primedApplied: boolean;
}

export interface BurnTickResult {
  entityId: string;
  damage: number;
  sourceFaction: Faction;
}

const PRIMABLE_ELEMENTS = new Set<ElementType>([
  'fire',
  'water',
  'plant',
  'lightning',
  'arcane',
]);

export function createElementalStatusState(): ElementalStatusState {
  return new Map<string, ElementalStatusEntry>();
}

function createEmptyEntry(): ElementalStatusEntry {
  return {
    primedElement: null,
    primedTimer: 0,
    primedAt: -Infinity,
    armorShredTimer: 0,
    armorShredPct: 0,
    burnTimer: 0,
    burnDps: 0,
    burnSourceFaction: null,
    stunTimer: 0,
    slowTimer: 0,
    reactionCooldown: 0,
    lastReactionTime: -Infinity,
  };
}

export function isPrimableElement(element: ElementType): boolean {
  return PRIMABLE_ELEMENTS.has(element);
}

/**
 * Resolves whether two elements form one of the 6 tactical elemental reactions.
 * Order-independent: (fire, water) === (water, fire).
 */
export function resolveReactionId(
  first: ElementType,
  second: ElementType,
): ReactionId | null {
  if (first === second) return null;
  if (first === 'worker' || second === 'worker') return null;

  if (first === 'arcane' || second === 'arcane') {
    return 'resonancia_arcana';
  }

  const pair =
    first < second ? `${first}+${second}` : `${second}+${first}`;

  switch (pair) {
    case 'fire+water':
      return 'vaporizacion';
    case 'fire+lightning':
      return 'sobrecarga';
    case 'lightning+water':
      return 'electrocucion';
    case 'fire+plant':
      return 'incendio_vivo';
    case 'plant+water':
      return 'raiz_cristalina';
    default:
      return null;
  }
}

function getEffectiveIcd(entry: ElementalStatusEntry, now: number): number {
  if (entry.reactionCooldown <= 0) return 0;
  if (!Number.isFinite(entry.lastReactionTime) || now < entry.lastReactionTime) {
    return entry.reactionCooldown;
  }
  const byTimestamp = Math.max(0, REACTION_ICD_SEC - (now - entry.lastReactionTime));
  return Math.min(entry.reactionCooldown, byTimestamp);
}

function hasActivePrime(entry: ElementalStatusEntry, now: number): boolean {
  if (!entry.primedElement || entry.primedTimer <= 0) return false;
  if (Number.isFinite(entry.primedAt) && now >= entry.primedAt) {
    if (now - entry.primedAt > PRIME_WINDOW_SEC) {
      return false;
    }
  }
  return true;
}

/**
 * Applies an elemental hit to a target, either priming it (4.5s window) or
 * detonating one of the 6 elemental reactions (respecting 1.4s per-target ICD).
 */
export function applyElementalHit(
  state: ElementalStatusState,
  targetId: string,
  hitElement: ElementType,
  baseDamage: number,
  now: number,
  sourceFaction: Faction = 'blue',
): ElementalHitOutcome {
  if (hitElement === 'worker') {
    return { triggered: null, primedApplied: false };
  }

  let entry = state.get(targetId);
  if (!entry) {
    entry = createEmptyEntry();
    state.set(targetId, entry);
  }

  if (!hasActivePrime(entry, now)) {
    entry.primedElement = null;
    entry.primedTimer = 0;
  }

  const existingPrime = entry.primedElement;
  const reactionId = existingPrime
    ? resolveReactionId(existingPrime, hitElement)
    : null;

  const icdRemaining = getEffectiveIcd(entry, now);

  if (reactionId && icdRemaining <= 0 && existingPrime) {
    const spec = REACTION_CATALOG[reactionId];
    const effect = spec.statusEffect;
    const safeBase = Number.isFinite(baseDamage) && baseDamage > 0 ? baseDamage : 0;
    const bonusDamage = Math.round(safeBase * spec.bonusDamageMult);

    // Consume prime & start ICD
    entry.primedElement = null;
    entry.primedTimer = 0;
    entry.primedAt = -Infinity;
    entry.reactionCooldown = REACTION_ICD_SEC;
    entry.lastReactionTime = now;

    // Apply persistent status effects on the target
    if (effect.armorShredSec && effect.armorShredSec > 0) {
      entry.armorShredTimer = Math.max(entry.armorShredTimer, effect.armorShredSec);
      entry.armorShredPct = Math.max(
        entry.armorShredPct,
        effect.armorShredPct ?? DEFAULT_ARMOR_SHRED_PCT,
      );
    }
    if (effect.stunSec && effect.stunSec > 0) {
      entry.stunTimer = Math.max(entry.stunTimer, effect.stunSec);
    }
    if (effect.slowSec && effect.slowSec > 0) {
      entry.slowTimer = Math.max(entry.slowTimer, effect.slowSec);
    }
    if (effect.burnSec && effect.burnSec > 0 && effect.burnDps && effect.burnDps > 0) {
      entry.burnTimer = Math.max(entry.burnTimer, effect.burnSec);
      entry.burnDps = Math.max(entry.burnDps, effect.burnDps);
      entry.burnSourceFaction = sourceFaction;
    }

    return {
      triggered: {
        reactionId,
        spec,
        targetId,
        primedElement: existingPrime,
        triggerElement: hitElement,
        bonusDamage,
        aoeRadius: spec.aoeRadius,
        armorShredSec: effect.armorShredSec ?? 0,
        armorShredPct: effect.armorShredPct ?? 0,
        stunSec: effect.stunSec ?? 0,
        slowSec: effect.slowSec ?? 0,
        burnDps: effect.burnDps ?? 0,
        burnSec: effect.burnSec ?? 0,
        chainCount: effect.chainCount ?? 0,
        allyHeal: effect.allyHeal ?? 0,
        color: spec.color,
        label: spec.name,
      },
      primedApplied: false,
    };
  }

  // No reaction triggered (either no complementary prime or ICD active):
  // apply/refresh prime if this hit carries a primable element.
  if (isPrimableElement(hitElement)) {
    entry.primedElement = hitElement;
    entry.primedTimer = PRIME_WINDOW_SEC;
    entry.primedAt = now;
    return { triggered: null, primedApplied: true };
  }

  // Non-primable element (e.g. siege) without arcane reaction: clean up empty entry
  if (isEntryInactive(entry)) {
    state.delete(targetId);
  }
  return { triggered: null, primedApplied: false };
}

function isEntryInactive(entry: ElementalStatusEntry): boolean {
  return (
    entry.primedElement === null &&
    entry.primedTimer <= 0 &&
    entry.armorShredTimer <= 0 &&
    entry.burnTimer <= 0 &&
    entry.stunTimer <= 0 &&
    entry.slowTimer <= 0 &&
    entry.reactionCooldown <= 0
  );
}

/**
 * Advances all active elemental timers by `dt` seconds, returning burn DoT ticks
 * and pruning expired entries so the status map never leaks memory.
 */
export function tickElementalStatuses(
  state: ElementalStatusState,
  dt: number,
): BurnTickResult[] {
  if (!Number.isFinite(dt) || dt <= 0) return [];

  const burnTicks: BurnTickResult[] = [];
  const toDelete: string[] = [];

  for (const [entityId, entry] of state.entries()) {
    if (entry.primedTimer > 0) {
      entry.primedTimer = Math.max(0, entry.primedTimer - dt);
      if (entry.primedTimer <= 0) {
        entry.primedElement = null;
        entry.primedAt = -Infinity;
      }
    }

    if (entry.armorShredTimer > 0) {
      entry.armorShredTimer = Math.max(0, entry.armorShredTimer - dt);
      if (entry.armorShredTimer <= 0) {
        entry.armorShredPct = 0;
      }
    }

    if (entry.burnTimer > 0 && entry.burnDps > 0) {
      const effectiveDt = Math.min(dt, entry.burnTimer);
      const damage = entry.burnDps * effectiveDt;
      if (damage > 0) {
        burnTicks.push({
          entityId,
          damage,
          sourceFaction: entry.burnSourceFaction ?? 'blue',
        });
      }
      entry.burnTimer = Math.max(0, entry.burnTimer - dt);
      if (entry.burnTimer <= 0) {
        entry.burnDps = 0;
        entry.burnSourceFaction = null;
      }
    }

    if (entry.stunTimer > 0) {
      entry.stunTimer = Math.max(0, entry.stunTimer - dt);
    }

    if (entry.slowTimer > 0) {
      entry.slowTimer = Math.max(0, entry.slowTimer - dt);
    }

    if (entry.reactionCooldown > 0) {
      entry.reactionCooldown = Math.max(0, entry.reactionCooldown - dt);
    }

    if (isEntryInactive(entry)) {
      toDelete.push(entityId);
    }
  }

  for (const id of toDelete) {
    state.delete(id);
  }

  return burnTicks;
}

/**
 * Returns the incoming-damage multiplier due to armor shred (1.0 when unaffected,
 * e.g. 1.30 during Vaporización).
 */
export function getArmorShredMultiplier(
  state: ElementalStatusState,
  entityId: string,
): number {
  const entry = state.get(entityId);
  if (!entry || entry.armorShredTimer <= 0) return 1;
  const pct = entry.armorShredPct > 0 ? entry.armorShredPct : DEFAULT_ARMOR_SHRED_PCT;
  return 1 + pct;
}

export function isStunned(
  state: ElementalStatusState,
  entityId: string,
): boolean {
  const entry = state.get(entityId);
  return Boolean(entry && entry.stunTimer > 0);
}

export function getPrimedElement(
  state: ElementalStatusState,
  entityId: string,
): ElementType | null {
  const entry = state.get(entityId);
  if (!entry || entry.primedTimer <= 0) return null;
  return entry.primedElement;
}

export function getEntityElementalStatus(
  state: ElementalStatusState,
  entityId: string,
): ElementalStatusEntry | undefined {
  return state.get(entityId);
}

export function removeEntityStatus(
  state: ElementalStatusState,
  entityId: string,
): void {
  state.delete(entityId);
}

export function clearElementalStatuses(state: ElementalStatusState): void {
  state.clear();
}
