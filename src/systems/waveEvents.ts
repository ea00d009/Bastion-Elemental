import { EraLevel, Faction } from '../constants';

export type WaveEventType =
  | 'tormenta_eclipse'
  | 'asalto_elite'
  | 'lluvia_polvo'
  | 'campeon_abisal';

export type TelegraphKind = 'meteor' | 'nova' | 'shockslam';

export interface TelegraphZone {
  id: string;
  x: number;
  y: number;
  radius: number;
  elapsed: number;
  duration: number;
  color: string;
  label: string;
  faction: Faction;
  kind: TelegraphKind;
  damage: number;
  resolved: boolean;
}

export interface WaveEventSpec {
  type: WaveEventType;
  title: string;
  announcement: string;
  description: string;
  color: string;
  durationSec: number;
  pulseIntervalSec: number;
  minEra: EraLevel;
}

export const WAVE_EVENT_FIRST_TRIGGER_SEC = 65;
export const WAVE_EVENT_EARLY_GRACE_SEC = 98;
export const WAVE_EVENT_MIN_INTERVAL_SEC = 85;
export const WAVE_EVENT_MAX_INTERVAL_SEC = 110;

/**
 * Computes a normalized progression pressure in [0, 1.2] from player Era (1..5)
 * and population (e.g. 5..60+). Used to keep Era 1 / small villages gentler
 * and ramp wave event cadence as the player expands.
 */
export function computeWaveEventPressure(
  era: EraLevel,
  playerPop?: number,
): number {
  const eraNorm = Math.max(0, Math.min(1, (era - 1) / 4));
  if (playerPop === undefined || !Number.isFinite(playerPop)) {
    return eraNorm;
  }
  const popNorm = Math.max(0, Math.min(1.15, (playerPop - 6) / 44));
  return Math.max(0, Math.min(1.2, eraNorm * 0.58 + popNorm * 0.52));
}

/**
 * Returns the first-event trigger time in seconds: gentler (~90–98s) while still
 * in Era 1 with a small village, accelerating smoothly toward 65s as Era or
 * population grows.
 */
export function getFirstWaveEventTime(
  era: EraLevel,
  playerPop?: number,
): number {
  if (era >= 2) return WAVE_EVENT_FIRST_TRIGGER_SEC;
  if (playerPop === undefined || !Number.isFinite(playerPop)) {
    return WAVE_EVENT_EARLY_GRACE_SEC;
  }
  const popRamp = Math.max(0, Math.min(1, (playerPop - 8) / 18));
  return Math.round(
    WAVE_EVENT_EARLY_GRACE_SEC -
      popRamp * (WAVE_EVENT_EARLY_GRACE_SEC - WAVE_EVENT_FIRST_TRIGGER_SEC),
  );
}

export const WAVE_EVENT_CATALOG: Record<WaveEventType, WaveEventSpec> = {
  tormenta_eclipse: {
    type: 'tormenta_eclipse',
    title: 'Tormenta del Eclipse',
    announcement:
      '⚡ ¡Tormenta del Eclipse! Esquivá los meteoritos marcados en el suelo.',
    description:
      'Lluvia de impactos telegrafiados del Eclipse sobre el campo de batalla.',
    color: '#c084fc',
    durationSec: 14,
    pulseIntervalSec: 2.8,
    minEra: 1,
  },
  asalto_elite: {
    type: 'asalto_elite',
    title: 'Asalto de Élite',
    announcement:
      '🔥 ¡Asalto de Élite! Tropas reforzadas de la Legión avanzan hacia tu Bastión.',
    description:
      'Escuadra de élite enemiga con golpes de área telegrafiados.',
    color: '#f97316',
    durationSec: 12,
    pulseIntervalSec: 4.0,
    minEra: 1,
  },
  lluvia_polvo: {
    type: 'lluvia_polvo',
    title: 'Lluvia de Polvo Estelar',
    announcement:
      '✨ ¡Lluvia de Polvo Estelar! Cristales arcanos potencian tu reserva.',
    description:
      'Inyección táctica de Polvo Estelar y destellos de energía sobre el mapa.',
    color: '#fbbf24',
    durationSec: 10,
    pulseIntervalSec: 3.5,
    minEra: 1,
  },
  campeon_abisal: {
    type: 'campeon_abisal',
    title: 'Campeón Abisal',
    announcement:
      '💀 ¡Un Campeón Abisal irrumpe en la arena! Cuidá tus filas de sus ondas sísmicas.',
    description:
      'Enemigo campeón de alto valor con ataques sísmicos telegrafiados.',
    color: '#ef4444',
    durationSec: 16,
    pulseIntervalSec: 3.2,
    minEra: 2,
  },
};

export interface ActiveWaveEvent {
  id: string;
  type: WaveEventType;
  title: string;
  announcement: string;
  color: string;
  startedAt: number;
  remaining: number;
  duration: number;
  era: EraLevel;
  pulseTimer: number;
}

export interface WaveEventState {
  nextEventTime: number;
  eventCount: number;
  lastEventType: WaveEventType | null;
  activeEvent: ActiveWaveEvent | null;
  telegraphs: TelegraphZone[];
  nextTelegraphSeq: number;
  rngState: number;
}

export interface WaveEventUpdateResult {
  triggeredEvent: ActiveWaveEvent | null;
  announcement: {
    text: string;
    title: string;
    color: string;
    eventType: WaveEventType;
  } | null;
  activeEventEnded: WaveEventType | null;
  shouldSpawnHazardPulse: boolean;
  activeEvent: ActiveWaveEvent | null;
}

export interface SpawnTelegraphOptions {
  x: number;
  y: number;
  radius: number;
  kind: TelegraphKind;
  damage: number;
  duration?: number;
  color?: string;
  label?: string;
  faction?: Faction;
}

const DEFAULT_TELEGRAPH_DEFAULTS: Record<
  TelegraphKind,
  { duration: number; color: string; label: string }
> = {
  meteor: {
    duration: 1.5,
    color: '#ef4444',
    label: 'Meteorito',
  },
  nova: {
    duration: 1.65,
    color: '#c084fc',
    label: 'Nova Arcana',
  },
  shockslam: {
    duration: 1.35,
    color: '#f97316',
    label: 'Onda Sísmica',
  },
};

const ALL_EVENT_TYPES: readonly WaveEventType[] = [
  'tormenta_eclipse',
  'asalto_elite',
  'lluvia_polvo',
  'campeon_abisal',
];

function nextRng(state: WaveEventState): number {
  let t = (state.rngState + 0x6d2b79f5) | 0;
  state.rngState = t;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export function createWaveEventState(seed = 202605): WaveEventState {
  return {
    nextEventTime: WAVE_EVENT_FIRST_TRIGGER_SEC,
    eventCount: 0,
    lastEventType: null,
    activeEvent: null,
    telegraphs: [],
    nextTelegraphSeq: 1,
    rngState: seed >>> 0,
  };
}

function pickNextEventType(
  state: WaveEventState,
  era: EraLevel,
  playerPop?: number,
): WaveEventType {
  const pressure = computeWaveEventPressure(era, playerPop);
  const eligible = ALL_EVENT_TYPES.filter((type) => {
    const spec = WAVE_EVENT_CATALOG[type];
    const eraUnlocked =
      era >= spec.minEra || (state.eventCount >= 2 && pressure >= 0.3);
    // Avoid spawning heavy elite assaults as the very first event for a tiny Era 1 village
    if (
      type === 'asalto_elite' &&
      state.eventCount === 0 &&
      era === 1 &&
      pressure < 0.15
    ) {
      return false;
    }
    return eraUnlocked && type !== state.lastEventType;
  });

  const pool = eligible.length > 0 ? eligible : ALL_EVENT_TYPES;
  const idx = Math.floor(nextRng(state) * pool.length) % pool.length;
  return pool[idx];
}

/**
 * Updates periodic special wave events.
 * Grants a gentler initial grace period (~98s) in Era 1 / low population and
 * accelerates smoothly to 65s initial + 85–110s periodic cadence as Era or
 * population rises.
 */
export function updateWaveEvents(
  state: WaveEventState,
  worldTime: number,
  era: EraLevel,
  dt: number,
  playerPop?: number,
): WaveEventUpdateResult {
  let triggeredEvent: ActiveWaveEvent | null = null;
  let announcement: WaveEventUpdateResult['announcement'] = null;
  let activeEventEnded: WaveEventType | null = null;
  let shouldSpawnHazardPulse = false;

  const safeDt = Number.isFinite(dt) && dt > 0 ? dt : 0;
  const pressure = computeWaveEventPressure(era, playerPop);

  if (state.activeEvent) {
    state.activeEvent.remaining -= safeDt;
    state.activeEvent.pulseTimer -= safeDt;

    if (state.activeEvent.pulseTimer <= 0 && state.activeEvent.remaining > 0) {
      const spec = WAVE_EVENT_CATALOG[state.activeEvent.type];
      // Slightly gentler meteor/hazard cadence in early Era 1
      const pulseScale = 1.2 - Math.min(0.3, pressure * 0.28);
      state.activeEvent.pulseTimer += spec.pulseIntervalSec * pulseScale;
      shouldSpawnHazardPulse = true;
    }

    if (state.activeEvent.remaining <= 0) {
      activeEventEnded = state.activeEvent.type;
      state.activeEvent = null;
    }
  }

  const effectiveNextTime =
    state.eventCount === 0
      ? Math.max(state.nextEventTime, getFirstWaveEventTime(era, playerPop))
      : state.nextEventTime;

  if (!state.activeEvent && worldTime >= effectiveNextTime) {
    const type = pickNextEventType(state, era, playerPop);
    const spec = WAVE_EVENT_CATALOG[type];
    state.eventCount += 1;
    state.lastEventType = type;

    // Gentler spacing in Era 1 / small village (~105–130s), tightening to 85–110s at Era 2+ / growing pop
    const earlyIntervalPad = Math.max(0, (0.25 - pressure) * 80);
    const interval =
      WAVE_EVENT_MIN_INTERVAL_SEC +
      earlyIntervalPad +
      nextRng(state) *
        (WAVE_EVENT_MAX_INTERVAL_SEC - WAVE_EVENT_MIN_INTERVAL_SEC);
    state.nextEventTime = worldTime + interval;

    triggeredEvent = {
      id: `event_${state.eventCount}_${type}`,
      type,
      title: spec.title,
      announcement: spec.announcement,
      color: spec.color,
      startedAt: worldTime,
      remaining: spec.durationSec,
      duration: spec.durationSec,
      era,
      pulseTimer: Math.min(1.4, spec.pulseIntervalSec),
    };
    state.activeEvent = triggeredEvent;

    announcement = {
      text: spec.announcement,
      title: spec.title,
      color: spec.color,
      eventType: type,
    };
  }

  return {
    triggeredEvent,
    announcement,
    activeEventEnded,
    shouldSpawnHazardPulse,
    activeEvent: state.activeEvent,
  };
}

/**
 * Spawns a visually telegraphed AoE danger zone (default 1.35s–1.65s warning
 * before impact so players can micro units out of harm's way).
 */
export function spawnTelegraph(
  state: WaveEventState,
  options: SpawnTelegraphOptions,
): TelegraphZone {
  const defaults = DEFAULT_TELEGRAPH_DEFAULTS[options.kind];
  const duration =
    options.duration !== undefined && Number.isFinite(options.duration)
      ? Math.max(0.1, options.duration)
      : defaults.duration;

  const telegraph: TelegraphZone = {
    id: `telegraph_${state.nextTelegraphSeq++}`,
    x: options.x,
    y: options.y,
    radius: Math.max(12, options.radius),
    elapsed: 0,
    duration,
    color: options.color ?? defaults.color,
    label: options.label ?? defaults.label,
    faction: options.faction ?? 'red',
    kind: options.kind,
    damage: Math.max(0, options.damage),
    resolved: false,
  };

  state.telegraphs.push(telegraph);
  return telegraph;
}

/**
 * Advances all active telegraph zones by `dt` seconds and returns newly
 * detonated zones (removing them from the active list to prevent leaks).
 */
export function tickTelegraphs(
  state: WaveEventState,
  dt: number,
): TelegraphZone[] {
  if (!Number.isFinite(dt) || dt <= 0 || state.telegraphs.length === 0) {
    return [];
  }

  const detonated: TelegraphZone[] = [];
  let writeIdx = 0;

  for (let i = 0; i < state.telegraphs.length; i++) {
    const zone = state.telegraphs[i];
    if (zone.resolved) continue;

    zone.elapsed += dt;
    if (zone.elapsed >= zone.duration) {
      zone.elapsed = zone.duration;
      zone.resolved = true;
      detonated.push(zone);
    } else {
      state.telegraphs[writeIdx++] = zone;
    }
  }

  state.telegraphs.length = writeIdx;
  return detonated;
}

/**
 * Renders animated ground warning circles and radial countdown rings for
 * active telegraph zones inside the current camera viewport.
 */
export function renderTelegraphs(
  ctx: CanvasRenderingContext2D,
  state: WaveEventState,
  camX: number,
  camY: number,
  viewW: number,
  viewH: number,
): void {
  if (state.telegraphs.length === 0) return;

  ctx.save();
  for (let i = 0; i < state.telegraphs.length; i++) {
    const zone = state.telegraphs[i];
    if (zone.resolved) continue;

    const pad = zone.radius + 24;
    if (
      zone.x + pad < camX ||
      zone.x - pad > camX + viewW ||
      zone.y + pad < camY ||
      zone.y - pad > camY + viewH
    ) {
      continue;
    }

    const progress = Math.max(0, Math.min(1, zone.elapsed / zone.duration));
    const sx = zone.x - camX;
    const sy = zone.y - camY;
    const pulse = 0.85 + 0.15 * Math.sin(zone.elapsed * 18);

    // 1. Danger fill area
    ctx.beginPath();
    ctx.arc(sx, sy, zone.radius, 0, Math.PI * 2);
    ctx.fillStyle = zone.color;
    ctx.globalAlpha = 0.1 + progress * 0.22;
    ctx.fill();

    // 2. Growing inner fill indicating impending impact
    const innerRadius = Math.max(3, zone.radius * progress);
    ctx.beginPath();
    ctx.arc(sx, sy, innerRadius, 0, Math.PI * 2);
    ctx.fillStyle = zone.color;
    ctx.globalAlpha = 0.14 + progress * 0.24;
    ctx.fill();

    // 3. Outer dashed perimeter ring
    ctx.beginPath();
    ctx.arc(sx, sy, zone.radius, 0, Math.PI * 2);
    ctx.strokeStyle = zone.color;
    ctx.lineWidth = 2.2;
    ctx.globalAlpha = (0.65 + progress * 0.3) * pulse;
    if (typeof ctx.setLineDash === 'function') {
      ctx.setLineDash([8, 5]);
    }
    ctx.stroke();
    if (typeof ctx.setLineDash === 'function') {
      ctx.setLineDash([]);
    }

    // 4. Solid radial countdown ring
    ctx.beginPath();
    ctx.arc(
      sx,
      sy,
      Math.max(4, zone.radius - 3),
      -Math.PI / 2,
      -Math.PI / 2 + Math.PI * 2 * progress,
    );
    ctx.strokeStyle = progress > 0.78 ? '#fef08a' : '#ffffff';
    ctx.lineWidth = 3;
    ctx.globalAlpha = 0.85;
    ctx.stroke();

    // 5. Center impact reticle
    const cross = Math.min(10, zone.radius * 0.22);
    ctx.beginPath();
    ctx.moveTo(sx - cross, sy);
    ctx.lineTo(sx + cross, sy);
    ctx.moveTo(sx, sy - cross);
    ctx.lineTo(sx, sy + cross);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.6;
    ctx.globalAlpha = 0.8;
    ctx.stroke();

    // 6. Optional label for larger zones
    if (zone.label && zone.radius >= 38) {
      ctx.globalAlpha = 0.92;
      ctx.font = 'bold 11px "Chakra Petch", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#0f172a';
      ctx.fillText(zone.label, sx + 1, sy - zone.radius - 9);
      ctx.fillStyle = '#fef3c7';
      ctx.fillText(zone.label, sx, sy - zone.radius - 10);
    }
  }
  ctx.restore();
}
