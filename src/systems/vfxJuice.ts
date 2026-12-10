import {BiomeId, ElementType, THEME} from '../constants';
import type {Particle, Projectile, RTSUnit} from '../rtsTypes';

// ============================================================================
// CONSTANTS & TYPES
// ============================================================================

export const HIT_STOP_MIN_SEC = 0.035;
export const HIT_STOP_MAX_SEC = 0.065;
export const HIT_STOP_COOLDOWN_SEC = 0.28;

export const HIT_STOP_PRESETS = {
  crit: 0.038,
  reaction: 0.048,
  bossDeath: 0.062,
} as const;

export const REDUCED_PARTICLE_SCALE = 0.35;
export const MAX_SHOCKWAVE_RINGS = 32;
export const MAX_LIGHTNING_BOLTS = 24;
export const DEFAULT_SHAKE_DECAY = 5.4;
export const DEFAULT_MAX_SHAKE_PX = 14;

export interface VfxPreferences {
  reduceMotion: boolean;
  reduceParticles: boolean;
}

export interface ShakeOffset {
  offsetX: number;
  offsetY: number;
}

export interface ShockwaveRing {
  active: boolean;
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  color: string;
  secondaryColor: string;
  lineWidth: number;
  life: number;
  maxLife: number;
  fillAlpha: number;
}

export interface LightningBolt {
  active: boolean;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: string;
  glowColor: string;
  width: number;
  life: number;
  maxLife: number;
  seed: number;
  segments: number;
}

export interface VfxState {
  prefs: VfxPreferences;
  // Hit-stop state
  hitStopRemaining: number;
  hitStopCooldown: number;
  hitStopPriority: number;
  // Screen shake state
  shakeTrauma: number;
  shakeTime: number;
  shakeOffsetX: number;
  shakeOffsetY: number;
  shakeDecay: number;
  maxShakePx: number;
  // Pooled capped VFX buffers
  rings: ShockwaveRing[];
  ringCursor: number;
  bolts: LightningBolt[];
  boltCursor: number;
  // Deterministic lightweight counters (zero global state)
  trailCounter: number;
  seedCounter: number;
}

export type ParticleSpawner = (p: Particle) => void;

export interface DamagePopupOptions {
  isCrit?: boolean;
  isHeal?: boolean;
  reactionLabel?: string;
}

export interface DamagePopupStyle {
  text: string;
  color: string;
  scale: number;
  maxLife: number;
}

export interface UnitJuiceTransform {
  scaleX: number;
  scaleY: number;
  offsetY: number;
  tiltRad: number;
}

interface ElementVfxPalette {
  primary: string;
  secondary: string;
  bright: string;
  crit: string;
  trail: string;
}

const ELEMENT_PALETTES: Record<ElementType, ElementVfxPalette> = {
  fire: {
    primary: THEME.fire,
    secondary: '#ef4444',
    bright: '#fef08a',
    crit: '#fde047',
    trail: 'rgba(251, 146, 60, 0.72)',
  },
  water: {
    primary: THEME.water,
    secondary: '#0ea5e9',
    bright: '#e0f2fe',
    crit: '#7dd3fc',
    trail: 'rgba(56, 189, 248, 0.7)',
  },
  plant: {
    primary: THEME.plant,
    secondary: '#a3e635',
    bright: '#dcfce7',
    crit: '#86efac',
    trail: 'rgba(74, 222, 128, 0.68)',
  },
  lightning: {
    primary: THEME.lightning,
    secondary: '#7dd3fc',
    bright: '#fef9c3',
    crit: '#fef08a',
    trail: 'rgba(253, 224, 71, 0.8)',
  },
  siege: {
    primary: '#f59e0b',
    secondary: '#94a3b8',
    bright: '#fde68a',
    crit: '#fbbf24',
    trail: 'rgba(245, 158, 11, 0.65)',
  },
  arcane: {
    primary: THEME.arcane,
    secondary: '#e879f9',
    bright: '#f5d0fe',
    crit: '#f0abfc',
    trail: 'rgba(192, 132, 252, 0.75)',
  },
  worker: {
    primary: THEME.worker,
    secondary: '#cbd5e1',
    bright: '#f8fafc',
    crit: '#fef08a',
    trail: 'rgba(214, 166, 110, 0.6)',
  },
};

interface BiomeAtmosphereStyle {
  vignetteEdge: string;
  tintColor: string;
  tintAlpha: number;
  cornerGlow?: string;
  pulseStorm?: boolean;
}

const BIOME_ATMOSPHERE: Record<BiomeId, BiomeAtmosphereStyle> = {
  meadow: {
    vignetteEdge: 'rgba(12, 24, 12, 0.24)',
    tintColor: 'rgba(253, 224, 130, 0.045)',
    tintAlpha: 0.045,
    cornerGlow: 'rgba(254, 240, 138, 0.08)',
  },
  rivers: {
    vignetteEdge: 'rgba(10, 28, 34, 0.25)',
    tintColor: 'rgba(125, 211, 252, 0.045)',
    tintAlpha: 0.045,
    cornerGlow: 'rgba(186, 230, 253, 0.07)',
  },
  ice: {
    vignetteEdge: 'rgba(22, 42, 62, 0.24)',
    tintColor: 'rgba(224, 242, 254, 0.06)',
    tintAlpha: 0.06,
    cornerGlow: 'rgba(186, 230, 253, 0.09)',
  },
  ash: {
    vignetteEdge: 'rgba(28, 14, 10, 0.28)',
    tintColor: 'rgba(251, 146, 60, 0.05)',
    tintAlpha: 0.05,
    cornerGlow: 'rgba(249, 115, 22, 0.085)',
  },
  swamp: {
    vignetteEdge: 'rgba(8, 26, 22, 0.27)',
    tintColor: 'rgba(45, 212, 191, 0.045)',
    tintAlpha: 0.045,
    cornerGlow: 'rgba(52, 211, 153, 0.075)',
  },
  storm: {
    vignetteEdge: 'rgba(14, 18, 32, 0.28)',
    tintColor: 'rgba(129, 140, 248, 0.045)',
    tintAlpha: 0.045,
    cornerGlow: 'rgba(165, 180, 252, 0.07)',
    pulseStorm: true,
  },
  eclipse: {
    vignetteEdge: 'rgba(20, 8, 28, 0.30)',
    tintColor: 'rgba(192, 132, 252, 0.055)',
    tintAlpha: 0.055,
    cornerGlow: 'rgba(217, 70, 239, 0.08)',
  },
};

// WeakMap keyed by target CanvasRenderingContext2D so caches are automatically
// garbage-collected with canvases and never leak across resets or tests.
interface AtmosphereCacheEntry {
  canvas: HTMLCanvasElement;
  viewW: number;
  viewH: number;
  biome: BiomeId;
}

const atmosphereCacheMap = new WeakMap<
  CanvasRenderingContext2D,
  AtmosphereCacheEntry
>();

// ============================================================================
// INTERNAL HELPERS
// ============================================================================

function clampVal(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

function easeOutCubic(t: number): number {
  const inv = 1 - clampVal(t, 0, 1);
  return 1 - inv * inv * inv;
}

function makeEmptyRing(): ShockwaveRing {
  return {
    active: false,
    x: 0,
    y: 0,
    radius: 0,
    maxRadius: 1,
    color: '#ffffff',
    secondaryColor: '#ffffff',
    lineWidth: 3,
    life: 0,
    maxLife: 0.35,
    fillAlpha: 0.14,
  };
}

function makeEmptyBolt(): LightningBolt {
  return {
    active: false,
    x1: 0,
    y1: 0,
    x2: 0,
    y2: 0,
    color: '#fef9c3',
    glowColor: '#fde047',
    width: 2.2,
    life: 0,
    maxLife: 0.18,
    seed: 1,
    segments: 5,
  };
}

function nextSeededRandom(seed: number): number {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

function scaleParticleCount(
  vfx: VfxState,
  baseCount: number,
  minWhenReduced = 1,
): number {
  if (baseCount <= 0) return 0;
  if (!vfx.prefs.reduceParticles) {
    return Math.max(1, Math.round(baseCount));
  }
  return Math.max(minWhenReduced, Math.round(baseCount * REDUCED_PARTICLE_SCALE));
}

// ============================================================================
// STATE LIFECYCLE
// ============================================================================

export function createVfxState(prefs?: Partial<VfxPreferences>): VfxState {
  const rings: ShockwaveRing[] = new Array(MAX_SHOCKWAVE_RINGS);
  for (let i = 0; i < MAX_SHOCKWAVE_RINGS; i++) {
    rings[i] = makeEmptyRing();
  }
  const bolts: LightningBolt[] = new Array(MAX_LIGHTNING_BOLTS);
  for (let i = 0; i < MAX_LIGHTNING_BOLTS; i++) {
    bolts[i] = makeEmptyBolt();
  }

  return {
    prefs: {
      reduceMotion: Boolean(prefs?.reduceMotion),
      reduceParticles: Boolean(prefs?.reduceParticles),
    },
    hitStopRemaining: 0,
    hitStopCooldown: 0,
    hitStopPriority: 0,
    shakeTrauma: 0,
    shakeTime: 0,
    shakeOffsetX: 0,
    shakeOffsetY: 0,
    shakeDecay: DEFAULT_SHAKE_DECAY,
    maxShakePx: DEFAULT_MAX_SHAKE_PX,
    rings,
    ringCursor: 0,
    bolts,
    boltCursor: 0,
    trailCounter: 0,
    seedCounter: 1,
  };
}

export function resetVfxState(vfx: VfxState): void {
  vfx.hitStopRemaining = 0;
  vfx.hitStopCooldown = 0;
  vfx.hitStopPriority = 0;
  vfx.shakeTrauma = 0;
  vfx.shakeTime = 0;
  vfx.shakeOffsetX = 0;
  vfx.shakeOffsetY = 0;
  vfx.ringCursor = 0;
  vfx.boltCursor = 0;
  vfx.trailCounter = 0;
  for (let i = 0; i < vfx.rings.length; i++) {
    vfx.rings[i].active = false;
    vfx.rings[i].life = 0;
  }
  for (let i = 0; i < vfx.bolts.length; i++) {
    vfx.bolts[i].active = false;
    vfx.bolts[i].life = 0;
  }
}

export function setVfxPreferences(
  vfx: VfxState,
  prefs: Partial<VfxPreferences>,
): void {
  if (typeof prefs.reduceMotion === 'boolean') {
    vfx.prefs.reduceMotion = prefs.reduceMotion;
    if (prefs.reduceMotion) {
      vfx.hitStopRemaining = 0;
      vfx.shakeTrauma = 0;
      vfx.shakeOffsetX = 0;
      vfx.shakeOffsetY = 0;
    }
  }
  if (typeof prefs.reduceParticles === 'boolean') {
    vfx.prefs.reduceParticles = prefs.reduceParticles;
  }
}

// ============================================================================
// HIT-STOP CONTROLLER
// ============================================================================

/**
 * Requests a micro hit-stop (clamped to 0.035s–0.065s) with a 0.28s cooldown.
 * Higher-priority events (e.g. hero/boss death priority 3) can preempt lower-priority
 * cooldowns or active freezes. Disabled automatically when `reduceMotion` is true.
 */
export function triggerHitStop(
  vfx: VfxState,
  durationSec: number,
  priority = 1,
): boolean {
  if (vfx.prefs.reduceMotion) {
    vfx.hitStopRemaining = 0;
    return false;
  }
  if (!Number.isFinite(durationSec) || durationSec <= 0) {
    return false;
  }

  const clampedDur = clampVal(durationSec, HIT_STOP_MIN_SEC, HIT_STOP_MAX_SEC);

  if (vfx.hitStopRemaining > 0) {
    if (priority <= vfx.hitStopPriority) {
      return false;
    }
    vfx.hitStopRemaining = Math.max(vfx.hitStopRemaining, clampedDur);
    vfx.hitStopPriority = priority;
    vfx.hitStopCooldown = HIT_STOP_COOLDOWN_SEC;
    return true;
  }

  if (vfx.hitStopCooldown > 0 && priority <= vfx.hitStopPriority) {
    return false;
  }

  vfx.hitStopRemaining = clampedDur;
  vfx.hitStopCooldown = HIT_STOP_COOLDOWN_SEC;
  vfx.hitStopPriority = priority;
  return true;
}

/**
 * Advances hit-stop timers by `dt` and returns the effective simulation delta time:
 * - `0` while simulation is frozen in hit-stop
 * - leftover `dt` on the frame hit-stop ends
 * - full `dt` normally or when `reduceMotion` is enabled
 */
export function consumeHitStop(vfx: VfxState, dt: number): number {
  const safeDt = Number.isFinite(dt) && dt > 0 ? dt : 0;

  if (vfx.hitStopCooldown > 0) {
    vfx.hitStopCooldown = Math.max(0, vfx.hitStopCooldown - safeDt);
  }

  if (vfx.prefs.reduceMotion) {
    vfx.hitStopRemaining = 0;
    if (vfx.hitStopCooldown <= 0) {
      vfx.hitStopPriority = 0;
    }
    return safeDt;
  }

  if (vfx.hitStopRemaining > 0) {
    if (safeDt < vfx.hitStopRemaining) {
      vfx.hitStopRemaining -= safeDt;
      return 0;
    }
    const leftover = safeDt - vfx.hitStopRemaining;
    vfx.hitStopRemaining = 0;
    if (vfx.hitStopCooldown <= 0) {
      vfx.hitStopPriority = 0;
    }
    return leftover;
  }

  if (vfx.hitStopCooldown <= 0) {
    vfx.hitStopPriority = 0;
  }
  return safeDt;
}

// ============================================================================
// EXPONENTIAL SCREEN SHAKE
// ============================================================================

export function addScreenTrauma(vfx: VfxState, amount: number): void {
  if (vfx.prefs.reduceMotion) {
    vfx.shakeTrauma = 0;
    vfx.shakeOffsetX = 0;
    vfx.shakeOffsetY = 0;
    return;
  }
  if (!Number.isFinite(amount) || amount <= 0) return;
  vfx.shakeTrauma = clampVal(vfx.shakeTrauma + amount, 0, 1);
}

/**
 * Updates screen shake using exponential trauma decay (`Math.exp(-dt * decay)`)
 * and quadratic intensity (`trauma * trauma`). Returns `{ offsetX: 0, offsetY: 0 }`
 * whenever `reduceMotion` is true.
 */
export function updateScreenShake(vfx: VfxState, dt: number): ShakeOffset {
  if (vfx.prefs.reduceMotion) {
    vfx.shakeTrauma = 0;
    vfx.shakeOffsetX = 0;
    vfx.shakeOffsetY = 0;
    return {offsetX: 0, offsetY: 0};
  }

  const safeDt = Number.isFinite(dt) && dt > 0 ? dt : 0;
  if (safeDt > 0 && vfx.shakeTrauma > 0) {
    vfx.shakeTrauma *= Math.exp(-safeDt * vfx.shakeDecay);
    if (vfx.shakeTrauma < 0.002) {
      vfx.shakeTrauma = 0;
    }
  }
  vfx.shakeTime += safeDt;

  if (vfx.shakeTrauma <= 0) {
    vfx.shakeOffsetX = 0;
    vfx.shakeOffsetY = 0;
    return {offsetX: 0, offsetY: 0};
  }

  const intensity = vfx.shakeTrauma * vfx.shakeTrauma;
  const maxPx = intensity * vfx.maxShakePx;
  const t = vfx.shakeTime;
  const nx = Math.sin(t * 47.3) * 0.65 + Math.cos(t * 89.7 + 1.3) * 0.35;
  const ny = Math.cos(t * 53.1 + 0.7) * 0.65 + Math.sin(t * 97.1 + 2.1) * 0.35;

  vfx.shakeOffsetX = nx * maxPx;
  vfx.shakeOffsetY = ny * maxPx;

  return {
    offsetX: vfx.shakeOffsetX,
    offsetY: vfx.shakeOffsetY,
  };
}

// ============================================================================
// SHOCKWAVE RINGS & LIGHTNING ARCS (CAPPED POOLS)
// ============================================================================

export function spawnShockwaveRing(
  vfx: VfxState,
  x: number,
  y: number,
  maxRadius: number,
  color: string,
  opts?: {
    duration?: number;
    lineWidth?: number;
    secondaryColor?: string;
    fillAlpha?: number;
  },
): ShockwaveRing {
  let slot: ShockwaveRing | null = null;
  for (let i = 0; i < vfx.rings.length; i++) {
    if (!vfx.rings[i].active) {
      slot = vfx.rings[i];
      break;
    }
  }
  if (!slot) {
    slot = vfx.rings[vfx.ringCursor % vfx.rings.length];
    vfx.ringCursor = (vfx.ringCursor + 1) % vfx.rings.length;
  }

  const maxLife = clampVal(opts?.duration ?? 0.38, 0.12, 1.5);
  slot.active = true;
  slot.x = x;
  slot.y = y;
  slot.radius = Math.max(6, maxRadius * 0.14);
  slot.maxRadius = Math.max(14, maxRadius);
  slot.color = color;
  slot.secondaryColor = opts?.secondaryColor ?? '#ffffff';
  slot.lineWidth = opts?.lineWidth ?? 3.4;
  slot.life = maxLife;
  slot.maxLife = maxLife;
  slot.fillAlpha = clampVal(opts?.fillAlpha ?? 0.14, 0, 0.35);
  return slot;
}

export function spawnLightningBolt(
  vfx: VfxState,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  opts?: {
    color?: string;
    glowColor?: string;
    width?: number;
    duration?: number;
    segments?: number;
  },
): LightningBolt {
  let slot: LightningBolt | null = null;
  for (let i = 0; i < vfx.bolts.length; i++) {
    if (!vfx.bolts[i].active) {
      slot = vfx.bolts[i];
      break;
    }
  }
  if (!slot) {
    slot = vfx.bolts[vfx.boltCursor % vfx.bolts.length];
    vfx.boltCursor = (vfx.boltCursor + 1) % vfx.bolts.length;
  }

  const maxLife = clampVal(opts?.duration ?? 0.18, 0.06, 0.8);
  vfx.seedCounter = (vfx.seedCounter + 1) % 100000;

  slot.active = true;
  slot.x1 = x1;
  slot.y1 = y1;
  slot.x2 = x2;
  slot.y2 = y2;
  slot.color = opts?.color ?? '#fef9c3';
  slot.glowColor = opts?.glowColor ?? '#fde047';
  slot.width = opts?.width ?? 2.4;
  slot.life = maxLife;
  slot.maxLife = maxLife;
  slot.seed = vfx.seedCounter;
  slot.segments = clampVal(Math.round(opts?.segments ?? 5), 3, 9);
  return slot;
}

export function updateVfx(vfx: VfxState, dt: number): void {
  const safeDt = Number.isFinite(dt) && dt > 0 ? dt : 0;
  if (safeDt <= 0) return;

  for (let i = 0; i < vfx.rings.length; i++) {
    const r = vfx.rings[i];
    if (!r.active) continue;
    r.life -= safeDt;
    if (r.life <= 0) {
      r.active = false;
      r.life = 0;
      continue;
    }
    const progress = 1 - r.life / r.maxLife;
    r.radius = Math.max(6, r.maxRadius * (0.14 + 0.86 * easeOutCubic(progress)));
  }

  for (let i = 0; i < vfx.bolts.length; i++) {
    const b = vfx.bolts[i];
    if (!b.active) continue;
    b.life -= safeDt;
    if (b.life <= 0) {
      b.active = false;
      b.life = 0;
    }
  }
}

export function renderVfxLayer(
  ctx: CanvasRenderingContext2D,
  vfx: VfxState,
  camX: number,
  camY: number,
  viewW: number,
  viewH: number,
): void {
  const pad = 48;
  const minX = camX - pad;
  const maxX = camX + viewW + pad;
  const minY = camY - pad;
  const maxY = camY + viewH + pad;

  // 1. Expanding elemental shockwave rings (layered rings instead of heavy shadowBlur)
  for (let i = 0; i < vfx.rings.length; i++) {
    const r = vfx.rings[i];
    if (!r.active) continue;
    if (
      r.x + r.maxRadius < minX ||
      r.x - r.maxRadius > maxX ||
      r.y + r.maxRadius < minY ||
      r.y - r.maxRadius > maxY
    ) {
      continue;
    }

    const alpha = clampVal(r.life / r.maxLife, 0, 1);
    const fade = alpha * alpha;
    const strokeW = Math.max(1, r.lineWidth * (0.45 + 0.55 * alpha));

    ctx.save();
    // Faint inner flash wash
    if (r.fillAlpha > 0 && fade > 0.05) {
      ctx.globalAlpha = r.fillAlpha * fade;
      ctx.fillStyle = r.color;
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.radius, 0, Math.PI * 2);
      ctx.fill();
    }

    // Soft translucent outer glow halo
    ctx.globalAlpha = 0.34 * alpha;
    ctx.strokeStyle = r.color;
    ctx.lineWidth = strokeW * 2.8;
    ctx.beginPath();
    ctx.arc(r.x, r.y, r.radius, 0, Math.PI * 2);
    ctx.stroke();

    // Main elemental ring
    ctx.globalAlpha = 0.88 * alpha;
    ctx.strokeStyle = r.color;
    ctx.lineWidth = strokeW;
    ctx.beginPath();
    ctx.arc(r.x, r.y, r.radius, 0, Math.PI * 2);
    ctx.stroke();

    // Crisp bright inner core highlight
    ctx.globalAlpha = 0.65 * fade;
    ctx.strokeStyle = r.secondaryColor;
    ctx.lineWidth = Math.max(0.8, strokeW * 0.42);
    ctx.beginPath();
    ctx.arc(r.x, r.y, Math.max(2, r.radius - strokeW * 0.4), 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // 2. Jagged lightning / arcane arcs
  for (let i = 0; i < vfx.bolts.length; i++) {
    const b = vfx.bolts[i];
    if (!b.active) continue;
    const bxMin = Math.min(b.x1, b.x2);
    const bxMax = Math.max(b.x1, b.x2);
    const byMin = Math.min(b.y1, b.y2);
    const byMax = Math.max(b.y1, b.y2);
    if (bxMax < minX || bxMin > maxX || byMax < minY || byMin > maxY) {
      continue;
    }

    const alpha = clampVal(b.life / b.maxLife, 0, 1);
    const dx = b.x2 - b.x1;
    const dy = b.y2 - b.y1;
    const dist = Math.max(1, Math.hypot(dx, dy));
    const nx = -dy / dist;
    const ny = dx / dist;
    const jitterAmp = Math.min(18, dist * 0.16);
    const flickerStep = Math.floor((1 - alpha) * 4);

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const tracePath = () => {
      ctx.beginPath();
      ctx.moveTo(b.x1, b.y1);
      for (let s = 1; s < b.segments; s++) {
        const t = s / b.segments;
        const rnd = nextSeededRandom(b.seed * 31 + s * 17 + flickerStep * 7) - 0.5;
        const envelope = Math.sin(t * Math.PI);
        const offset = rnd * 2 * jitterAmp * envelope;
        ctx.lineTo(b.x1 + dx * t + nx * offset, b.y1 + dy * t + ny * offset);
      }
      ctx.lineTo(b.x2, b.y2);
    };

    // Outer translucent glow pass
    ctx.globalAlpha = 0.36 * alpha;
    ctx.strokeStyle = b.glowColor;
    ctx.lineWidth = b.width * 3.1;
    tracePath();
    ctx.stroke();

    // Inner bright core pass
    ctx.globalAlpha = 0.95 * alpha;
    ctx.strokeStyle = b.color;
    ctx.lineWidth = Math.max(1, b.width * 0.9);
    tracePath();
    ctx.stroke();

    ctx.restore();
  }
}

// ============================================================================
// CONTEXTUAL ELEMENTAL PARTICLES
// ============================================================================

/**
 * Emits contextual elemental impact particles through the caller's pooled spawner.
 * Scales particle count by 0.35x when `vfx.prefs.reduceParticles` is enabled.
 * Returns the number of particles emitted.
 */
export function emitElementalImpact(
  vfx: VfxState,
  spawnParticle: ParticleSpawner,
  x: number,
  y: number,
  element: ElementType,
  intensity = 1,
): number {
  const clampedIntensity = clampVal(intensity, 0.4, 2.5);
  const pal = ELEMENT_PALETTES[element] ?? ELEMENT_PALETTES.worker;
  const baseCount = Math.round(10 * clampedIntensity);
  const count = scaleParticleCount(vfx, baseCount, 1);

  for (let i = 0; i < count; i++) {
    const angle =
      (Math.PI * 2 * i) / Math.max(1, count) + (Math.random() - 0.5) * 0.55;
    const pick = i % 3;
    const color =
      pick === 0 ? pal.primary : pick === 1 ? pal.bright : pal.secondary;

    if (element === 'fire') {
      // Rising embers & bright sparks
      const speed = (48 + Math.random() * 88) * clampedIntensity;
      const life = 0.28 + Math.random() * 0.3;
      spawnParticle({
        x: x + (Math.random() - 0.5) * 6,
        y: y + (Math.random() - 0.5) * 6,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 34,
        size: 2.2 + Math.random() * 2.8,
        color,
        life,
        maxLife: life,
        gravity: -75,
      });
    } else if (element === 'water') {
      // Frost shards & arcing droplets
      const speed = (52 + Math.random() * 82) * clampedIntensity;
      const life = 0.26 + Math.random() * 0.26;
      spawnParticle({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 28,
        size: 2.0 + Math.random() * 2.6,
        color,
        life,
        maxLife: life,
        gravity: 190,
      });
    } else if (element === 'plant') {
      // Drifting petals & luminous spores
      const speed = (28 + Math.random() * 54) * clampedIntensity;
      const life = 0.42 + Math.random() * 0.34;
      spawnParticle({
        x: x + (Math.random() - 0.5) * 8,
        y: y + (Math.random() - 0.5) * 8,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 18,
        size: 2.5 + Math.random() * 2.4,
        color,
        life,
        maxLife: life,
        gravity: -22,
      });
    } else if (element === 'lightning') {
      // High-velocity electric sparks
      const speed = (95 + Math.random() * 130) * clampedIntensity;
      const life = 0.14 + Math.random() * 0.16;
      spawnParticle({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        size: 1.8 + Math.random() * 2.0,
        color,
        life,
        maxLife: life,
        gravity: 0,
      });
    } else if (element === 'siege') {
      // Heavy stone dust & molten chunks
      const speed = (40 + Math.random() * 95) * clampedIntensity;
      const life = 0.36 + Math.random() * 0.32;
      spawnParticle({
        x: x + (Math.random() - 0.5) * 10,
        y: y + (Math.random() - 0.5) * 6,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 48,
        size: 3.2 + Math.random() * 3.4,
        color,
        life,
        maxLife: life,
        gravity: 260,
      });
    } else if (element === 'arcane') {
      // Swirling arcane stars
      const speed = (45 + Math.random() * 78) * clampedIntensity;
      const swirlAngle = angle + 0.45;
      const life = 0.34 + Math.random() * 0.32;
      spawnParticle({
        x,
        y,
        vx: Math.cos(swirlAngle) * speed,
        vy: Math.sin(swirlAngle) * speed - 14,
        size: 2.2 + Math.random() * 2.6,
        color,
        life,
        maxLife: life,
        gravity: -30,
      });
    } else {
      // Worker dust / wood chips
      const speed = (32 + Math.random() * 58) * clampedIntensity;
      const life = 0.24 + Math.random() * 0.22;
      spawnParticle({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 22,
        size: 2.0 + Math.random() * 2.0,
        color,
        life,
        maxLife: life,
        gravity: 160,
      });
    }
  }

  // Subtle accent arc or ring on intense impacts
  if (element === 'lightning' && clampedIntensity >= 1.15) {
    const a = Math.random() * Math.PI * 2;
    const len = 18 + 16 * clampedIntensity;
    spawnLightningBolt(
      vfx,
      x,
      y,
      x + Math.cos(a) * len,
      y + Math.sin(a) * len,
      {
        color: '#fef9c3',
        glowColor: THEME.lightning,
        width: 1.8,
        duration: 0.14,
        segments: 4,
      },
    );
  } else if (element === 'siege' && clampedIntensity >= 1.2) {
    spawnShockwaveRing(vfx, x, y, 28 * clampedIntensity, '#f59e0b', {
      duration: 0.3,
      lineWidth: 2.6,
      secondaryColor: '#fde68a',
      fillAlpha: 0.08,
    });
  }

  return count;
}

/**
 * Emits an expanding elemental reaction shockwave + themed burst (and electric/arcane
 * arcs for appropriate reactions). Scales particles by 0.35x under `reduceParticles`.
 */
export function emitReactionVfx(
  vfx: VfxState,
  spawnParticle: ParticleSpawner,
  x: number,
  y: number,
  reactionId: string,
  color: string,
  radius: number,
): number {
  const safeRadius = Math.max(36, radius);
  const ringSecondary =
    reactionId === 'vaporizacion'
      ? '#e0f2fe'
      : reactionId === 'electrocucion'
        ? '#fef9c3'
        : reactionId === 'raiz_cristalina'
          ? '#dcfce7'
          : '#fef08a';

  spawnShockwaveRing(vfx, x, y, safeRadius, color, {
    duration: 0.44,
    lineWidth: 4.0,
    secondaryColor: ringSecondary,
    fillAlpha: 0.16,
  });

  if (!vfx.prefs.reduceParticles) {
    spawnShockwaveRing(vfx, x, y, safeRadius * 0.62, ringSecondary, {
      duration: 0.3,
      lineWidth: 2.2,
      secondaryColor: '#ffffff',
      fillAlpha: 0.08,
    });
  }

  // Reaction-specific themed particle palettes & motion
  let colors: [string, string, string] = [color, '#fef08a', '#ffffff'];
  let gravity = -20;
  let speedBase = 75;
  let baseCount = 18;

  if (reactionId === 'vaporizacion') {
    colors = ['#e0f2fe', '#fb923c', '#f8fafc'];
    gravity = -95; // billowing steam rises
    speedBase = 68;
    baseCount = 20;
  } else if (reactionId === 'sobrecarga') {
    colors = ['#fb923c', '#fde047', '#f43f5e'];
    gravity = 45;
    speedBase = 125;
    baseCount = 22;
    const boltCount = vfx.prefs.reduceParticles ? 2 : 4;
    for (let b = 0; b < boltCount; b++) {
      const ang = (Math.PI * 2 * b) / boltCount + Math.random() * 0.5;
      const dist = safeRadius * (0.65 + Math.random() * 0.35);
      spawnLightningBolt(vfx, x, y, x + Math.cos(ang) * dist, y + Math.sin(ang) * dist, {
        color: '#fef08a',
        glowColor: '#fb923c',
        width: 2.4,
        duration: 0.22,
        segments: 5,
      });
    }
  } else if (reactionId === 'electrocucion') {
    colors = ['#fde047', '#38bdf8', '#e0f2fe'];
    gravity = 30;
    speedBase = 105;
    baseCount = 18;
    const boltCount = vfx.prefs.reduceParticles ? 2 : 5;
    for (let b = 0; b < boltCount; b++) {
      const ang = (Math.PI * 2 * b) / boltCount + Math.random() * 0.4;
      const dist = safeRadius * (0.7 + Math.random() * 0.3);
      spawnLightningBolt(vfx, x, y, x + Math.cos(ang) * dist, y + Math.sin(ang) * dist, {
        color: '#e0f2fe',
        glowColor: '#fde047',
        width: 2.5,
        duration: 0.24,
        segments: 6,
      });
    }
  } else if (reactionId === 'incendio_vivo') {
    colors = ['#fb923c', '#4ade80', '#fde047'];
    gravity = -65;
    speedBase = 62;
    baseCount = 20;
  } else if (reactionId === 'raiz_cristalina') {
    colors = ['#4ade80', '#38bdf8', '#dcfce7'];
    gravity = -40;
    speedBase = 55;
    baseCount = 18;
  } else if (reactionId === 'resonancia_arcana') {
    colors = ['#c084fc', '#f0abfc', '#fde047'];
    gravity = -35;
    speedBase = 92;
    baseCount = 22;
    const boltCount = vfx.prefs.reduceParticles ? 1 : 3;
    for (let b = 0; b < boltCount; b++) {
      const ang = (Math.PI * 2 * b) / boltCount + Math.random() * 0.6;
      const dist = safeRadius * 0.85;
      spawnLightningBolt(vfx, x, y, x + Math.cos(ang) * dist, y + Math.sin(ang) * dist, {
        color: '#f5d0fe',
        glowColor: '#c084fc',
        width: 2.2,
        duration: 0.24,
        segments: 5,
      });
    }
  }

  const count = scaleParticleCount(vfx, baseCount, 2);
  for (let i = 0; i < count; i++) {
    const angle =
      (Math.PI * 2 * i) / Math.max(1, count) + (Math.random() - 0.5) * 0.35;
    const speed = speedBase * (0.55 + Math.random() * 0.75);
    const life = 0.32 + Math.random() * 0.34;
    spawnParticle({
      x: x + Math.cos(angle) * (4 + Math.random() * 6),
      y: y + Math.sin(angle) * (4 + Math.random() * 6),
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 18,
      size: 2.6 + Math.random() * 3.0,
      color: colors[i % colors.length],
      life,
      maxLife: life,
      gravity,
    });
  }

  return count;
}

/**
 * Emits lightweight trailing sparks behind a moving projectile.
 * Throttles deterministically to ~35% density when `reduceParticles` is true.
 */
export function emitProjectileTrail(
  vfx: VfxState,
  spawnParticle: ParticleSpawner,
  x: number,
  y: number,
  vx: number,
  vy: number,
  element: ElementType,
): number {
  vfx.trailCounter = (vfx.trailCounter + 1) % 10000;
  if (vfx.prefs.reduceParticles) {
    // Emit roughly 35% of calls deterministically (7 out of every 20 calls)
    if ((vfx.trailCounter * 7) % 20 >= 7) {
      return 0;
    }
  }

  const pal = ELEMENT_PALETTES[element] ?? ELEMENT_PALETTES.worker;
  const speed = Math.hypot(vx, vy);
  const invLen = speed > 0.001 ? 1 / speed : 0;
  const backX = -vx * invLen;
  const backY = -vy * invLen;

  const life = element === 'lightning' ? 0.12 : 0.22;
  const drift = 14 + Math.random() * 18;
  const perpX = -backY;
  const perpY = backX;
  const spread = (Math.random() - 0.5) * 18;

  spawnParticle({
    x: x + backX * 4 + (Math.random() - 0.5) * 3,
    y: y + backY * 4 + (Math.random() - 0.5) * 3,
    vx: backX * drift + perpX * spread,
    vy: backY * drift + perpY * spread,
    size: element === 'siege' ? 3.2 : 2.1,
    color: vfx.trailCounter % 2 === 0 ? pal.primary : pal.bright,
    life,
    maxLife: life,
    gravity: element === 'fire' ? -35 : element === 'siege' ? 40 : 0,
  });

  return 1;
}

// ============================================================================
// STYLED DAMAGE NUMBERS
// ============================================================================

export function formatDamagePopup(
  amount: number,
  element: ElementType,
  opts?: DamagePopupOptions,
): DamagePopupStyle {
  const pal = ELEMENT_PALETTES[element] ?? ELEMENT_PALETTES.worker;
  const rounded = Math.max(0, Math.round(Math.abs(amount)));
  const isCrit = Boolean(opts?.isCrit);
  const isHeal = Boolean(opts?.isHeal);
  const reactionLabel = opts?.reactionLabel?.trim();

  if (isHeal) {
    const val = Math.max(1, rounded);
    return {
      text: reactionLabel ? `${reactionLabel} +${val}` : `+${val}`,
      color: '#4ade80',
      scale: isCrit ? 1.22 : 0.98,
      maxLife: 0.95,
    };
  }

  if (reactionLabel) {
    const dmgSuffix = rounded > 0 ? ` -${rounded}` : '';
    return {
      text: isCrit
        ? `${reactionLabel}!${dmgSuffix}!`
        : `${reactionLabel}!${dmgSuffix}`,
      color: isCrit ? '#fde047' : pal.bright,
      scale: isCrit ? 1.44 : 1.3,
      maxLife: 1.32,
    };
  }

  const val = Math.max(1, rounded);
  if (isCrit) {
    return {
      text: `-${val}!`,
      color: pal.crit,
      scale: 1.32,
      maxLife: 1.15,
    };
  }

  return {
    text: `-${val}`,
    color: pal.primary,
    scale: val >= 45 ? 1.06 : 0.95,
    maxLife: 0.85,
  };
}

// ============================================================================
// SUBTLE ENTITY MICRO-ANIMATIONS & CONTACT SHADOWS
// ============================================================================

/**
 * Computes subtle procedural squash-stretch & idle breathing transforms for a unit:
 * - Idle breathing: ±2.5% gentle squash/stretch
 * - Attack anticipation & strike snap when `attackAnimTimer > 0`
 * - Subtle impact compression when `hitFlashTimer > 0`
 */
export function getUnitJuiceTransform(
  u: Pick<RTSUnit, 'attackAnimTimer' | 'bobPhase' | 'vx' | 'vy' | 'hitFlashTimer'>,
  time: number,
  reduceMotion = false,
): UnitJuiceTransform {
  if (reduceMotion) {
    return {scaleX: 1, scaleY: 1, offsetY: 0, tiltRad: 0};
  }

  // Gentle idle breathing (±2.5%)
  const breath = Math.sin(time * 3.4 + u.bobPhase) * 0.025;
  let scaleX = 1 - breath;
  let scaleY = 1 + breath;
  let offsetY = 0;
  let tiltRad = 0;

  // Subtle movement stride bounce
  const speed = Math.hypot(u.vx, u.vy);
  if (speed > 5) {
    const stride = Math.sin(time * 11 + u.bobPhase);
    scaleX += stride * 0.02;
    scaleY -= stride * 0.02;
    offsetY -= Math.abs(stride) * 1.4;
  }

  // Attack anticipation -> strike stretch -> follow-through
  if (u.attackAnimTimer > 0) {
    const t = clampVal(u.attackAnimTimer / 0.42, 0, 1);
    if (t > 0.65) {
      // Windup anticipation crouch
      const wind = (t - 0.65) / 0.35;
      scaleX += 0.06 * wind;
      scaleY -= 0.06 * wind;
      tiltRad -= 0.06 * wind;
    } else if (t > 0.2) {
      // Snappy forward strike stretch
      const snap = Math.sin(((t - 0.2) / 0.45) * Math.PI);
      scaleX += 0.095 * snap;
      scaleY -= 0.075 * snap;
      offsetY -= 1.8 * snap;
      tiltRad += 0.08 * snap;
    } else {
      // Smooth settle
      const settle = t / 0.2;
      scaleX -= 0.02 * settle;
      scaleY += 0.02 * settle;
    }
  }

  // Tactile recoil micro-squash on hit
  if (u.hitFlashTimer > 0) {
    const recoil = clampVal(u.hitFlashTimer / 0.18, 0, 1);
    scaleX += 0.055 * recoil;
    scaleY -= 0.055 * recoil;
  }

  return {
    scaleX: clampVal(scaleX, 0.86, 1.16),
    scaleY: clampVal(scaleY, 0.86, 1.16),
    offsetY,
    tiltRad,
  };
}

/**
 * Draws a subtle two-layered dark contact ellipse directly under a unit/building's
 * feet/base to ground it cleanly onto terrain alongside directional silhouette shadows.
 */
export function drawContactShadow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  alpha = 0.32,
): void {
  const safeRadius = Math.max(4, radius);
  const safeAlpha = clampVal(alpha, 0.05, 0.65);
  const rx = safeRadius * 0.92;
  const ry = Math.max(2.5, safeRadius * 0.42);

  ctx.save();
  // Soft outer penumbra
  ctx.fillStyle = `rgba(8, 12, 10, ${(safeAlpha * 0.45).toFixed(3)})`;
  ctx.beginPath();
  ctx.ellipse(x, y, rx * 1.18, ry * 1.18, 0, 0, Math.PI * 2);
  ctx.fill();

  // Grounded dark contact core
  ctx.fillStyle = `rgba(6, 10, 8, ${safeAlpha.toFixed(3)})`;
  ctx.beginPath();
  ctx.ellipse(x, y, rx * 0.82, ry * 0.78, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/**
 * Renders a projectile with a crisp glowing directional trail tailored to its element.
 * Avoids expensive `shadowBlur` by layering translucent glow shapes for 60+ FPS performance.
 */
export function renderProjectileWithTrail(
  ctx: CanvasRenderingContext2D,
  p: Projectile,
): void {
  let dx = p.targetX - p.startX;
  let dy = p.targetY - p.startY;
  let dist = Math.hypot(dx, dy);
  if (dist < 0.001) {
    dx = p.targetX - p.x;
    dy = p.targetY - p.y;
    dist = Math.max(1, Math.hypot(dx, dy));
  }
  const dirX = dx / dist;
  const dirY = dy / dist;
  const traveled = Math.hypot(p.x - p.startX, p.y - p.startY);

  const pal = ELEMENT_PALETTES[p.element] ?? ELEMENT_PALETTES.worker;
  const maxTrailLen =
    p.element === 'lightning'
      ? 34
      : p.element === 'arcane'
        ? 30
        : p.element === 'siege'
          ? 28
          : 24;
  const trailLen = Math.min(Math.max(8, traveled), maxTrailLen);

  ctx.save();

  if (p.isHeal) {
    const tailX = p.x - dirX * trailLen;
    const tailY = p.y - dirY * trailLen;
    ctx.strokeStyle = 'rgba(74, 222, 128, 0.45)';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(tailX, tailY);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();

    ctx.fillStyle = 'rgba(74, 222, 128, 0.42)';
    ctx.beginPath();
    ctx.arc(p.x, p.y, 9, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#dcfce7';
    ctx.beginPath();
    ctx.arc(p.x, p.y, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  if (p.element === 'siege') {
    const prog = clampVal(1 - p.life / Math.max(0.01, p.maxLife), 0, 1);
    const arcLift = Math.sin(prog * Math.PI) * 34;
    const py = p.y - arcLift;

    // Ground shadow directly beneath arcing boulder
    ctx.fillStyle = 'rgba(6, 10, 8, 0.28)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 4, 10, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Molten arc trail
    const tailX = p.x - dirX * trailLen;
    const tailY = py - dirY * trailLen + Math.cos(prog * Math.PI) * 7;
    ctx.strokeStyle = 'rgba(245, 158, 11, 0.42)';
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(tailX, tailY);
    ctx.lineTo(p.x, py);
    ctx.stroke();

    ctx.fillStyle = '#475569';
    ctx.beginPath();
    ctx.arc(p.x, py, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.fillStyle = '#fde68a';
    ctx.beginPath();
    ctx.arc(p.x - 2.5, py - 2.5, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  const tailX = p.x - dirX * trailLen;
  const tailY = p.y - dirY * trailLen;

  if (p.element === 'lightning') {
    const midX = (tailX + p.x) * 0.5;
    const midY = (tailY + p.y) * 0.5;
    const jitter = ((Math.round(p.x + p.y) % 5) - 2) * 3.2;
    const perpX = -dirY;
    const perpY = dirX;

    // Outer glow stroke
    ctx.strokeStyle = 'rgba(253, 224, 71, 0.42)';
    ctx.lineWidth = 7.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(tailX, tailY);
    ctx.lineTo(midX + perpX * jitter, midY + perpY * jitter);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();

    // Bright electric bolt
    ctx.strokeStyle = '#fef9c3';
    ctx.lineWidth = 2.6;
    ctx.stroke();

    ctx.fillStyle = '#e0f2fe';
    ctx.beginPath();
    ctx.arc(p.x, p.y, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  // Tapered ribbon trail (outer halo + inner bright streak)
  ctx.lineCap = 'round';
  ctx.strokeStyle = pal.trail;
  ctx.lineWidth = p.element === 'arcane' ? 9 : 6.5;
  ctx.beginPath();
  ctx.moveTo(tailX, tailY);
  ctx.lineTo(p.x, p.y);
  ctx.stroke();

  ctx.strokeStyle = pal.bright;
  ctx.lineWidth = p.element === 'arcane' ? 3.2 : 2.4;
  ctx.beginPath();
  ctx.moveTo(p.x - dirX * (trailLen * 0.55), p.y - dirY * (trailLen * 0.55));
  ctx.lineTo(p.x, p.y);
  ctx.stroke();

  if (p.element === 'arcane') {
    ctx.fillStyle = 'rgba(192, 132, 252, 0.45)';
    ctx.beginPath();
    ctx.arc(p.x, p.y, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f5d0fe';
    ctx.beginPath();
    ctx.arc(p.x, p.y, 5.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 1.8;
    ctx.stroke();
  } else if (p.element === 'plant') {
    const ang = Math.atan2(dirY, dirX);
    ctx.translate(p.x, p.y);
    ctx.rotate(ang);
    ctx.fillStyle = THEME.plant;
    ctx.beginPath();
    ctx.ellipse(0, 0, 9.5, 4.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#14532d';
    ctx.lineWidth = 1.4;
    ctx.stroke();
  } else if (p.element === 'water') {
    ctx.fillStyle = THEME.water;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e0f2fe';
    ctx.beginPath();
    ctx.arc(p.x - 1.5, p.y - 1.5, 2.5, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Fire & default comet head
    ctx.fillStyle = pal.primary;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 6.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = pal.bright;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 3.0, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

// ============================================================================
// BATTLEFIELD ATMOSPHERE (CACHED LIGHTWEIGHT EDGE VIGNETTE & BIOME TINT)
// ============================================================================

function drawAtmosphereOntoContext(
  targetCtx: CanvasRenderingContext2D,
  viewW: number,
  viewH: number,
  style: BiomeAtmosphereStyle,
): void {
  const cx = viewW * 0.5;
  const cy = viewH * 0.5;
  const innerR = Math.min(viewW, viewH) * 0.36;
  const outerR = Math.hypot(cx, cy) * 1.04;

  // Clear center -> subtle dark/biome-tinted outer edge vignette
  const grad = targetCtx.createRadialGradient(cx, cy, innerR, cx, cy, outerR);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0)');
  grad.addColorStop(0.62, 'rgba(0, 0, 0, 0)');
  grad.addColorStop(0.86, style.tintColor);
  grad.addColorStop(1, style.vignetteEdge);

  targetCtx.fillStyle = grad;
  targetCtx.fillRect(0, 0, viewW, viewH);

  // Subtle corner atmospheric glow for depth (keeps playable center untouched)
  if (style.cornerGlow) {
    const cornerR = Math.max(viewW, viewH) * 0.42;
    const cornerGrad = targetCtx.createRadialGradient(
      viewW * 0.92,
      viewH * 0.08,
      0,
      viewW * 0.92,
      viewH * 0.08,
      cornerR,
    );
    cornerGrad.addColorStop(0, style.cornerGlow);
    cornerGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    targetCtx.fillStyle = cornerGrad;
    targetCtx.fillRect(0, 0, viewW, viewH);
  }
}

/**
 * Renders a lightweight cached screen-space edge vignette & soft biome tint.
 * Playable center stays completely clear to preserve unit readability.
 */
export function renderBattlefieldAtmosphere(
  ctx: CanvasRenderingContext2D,
  viewW: number,
  viewH: number,
  biome: BiomeId,
  time: number,
  reduceMotion: boolean,
): void {
  if (viewW <= 0 || viewH <= 0) return;

  const style = BIOME_ATMOSPHERE[biome] ?? BIOME_ATMOSPHERE.meadow;
  const w = Math.round(viewW);
  const h = Math.round(viewH);

  ctx.save();
  if (typeof document !== 'undefined' && typeof document.createElement === 'function') {
    let cached = atmosphereCacheMap.get(ctx);
    if (!cached || cached.viewW !== w || cached.viewH !== h || cached.biome !== biome) {
      const offscreen = document.createElement('canvas');
      offscreen.width = w;
      offscreen.height = h;
      const offCtx = offscreen.getContext('2d');
      if (offCtx) {
        drawAtmosphereOntoContext(offCtx, w, h, style);
        cached = {canvas: offscreen, viewW: w, viewH: h, biome};
        atmosphereCacheMap.set(ctx, cached);
      }
    }
    if (cached) {
      ctx.drawImage(cached.canvas, 0, 0, viewW, viewH);
    } else {
      drawAtmosphereOntoContext(ctx, viewW, viewH, style);
    }
  } else {
    drawAtmosphereOntoContext(ctx, viewW, viewH, style);
  }

  // Very subtle distant storm sheen pulse on storm biome (disabled when reduceMotion)
  if (!reduceMotion && style.pulseStorm) {
    const wave = Math.pow(Math.max(0, Math.sin(time * 0.55) * Math.sin(time * 2.9)), 12);
    if (wave > 0.02) {
      ctx.fillStyle = `rgba(199, 210, 254, ${(wave * 0.08).toFixed(3)})`;
      ctx.fillRect(0, 0, viewW, viewH);
    }
  }

  ctx.restore();
}
