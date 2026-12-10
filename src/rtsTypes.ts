import {
  BiomeId,
  BuildingKind,
  ElementType,
  EnemyHeroId,
  EnemyPetId,
  EraLevel,
  Faction,
  HeroId,
  MapTypeId,
  PetId,
  ResourceCost,
  ResourceType,
  UnitKind,
  UpgradeId,
} from './constants';
import {SpriteAnimationState} from './SpriteRenderer';
import type {VfxState} from './systems/vfxJuice';
import type {WorldPools} from './systems/objectPools';
import type {
  ElementalStatusState,
  ReactionId,
} from './systems/elementalReactions';
import type {WaveEventState, WaveEventType} from './systems/waveEvents';
import type {MatchStatsTracker} from './systems/playerProfile';
import type {HeroBuildConfig} from './systems/heroCustomization';

export type UnitOrder =
  | 'idle'
  | 'move'
  | 'gather'
  | 'return'
  | 'build'
  | 'attack';

export interface RTSUnit {
  id: string;
  faction: Faction;
  kind: UnitKind;
  element: ElementType;
  x: number;
  y: number;
  vx: number;
  vy: number;
  facingRight: boolean;
  hp: number;
  maxHp: number;
  attack: number;
  defense: number;
  range: number;
  speed: number;
  radius: number;
  vision: number;
  evoStage: 0 | 1 | 2 | 3 | 4; // 0 = base, 1 = Major, 2 = Rex, 3 = Omega, 4 = Apex
  order: UnitOrder;
  targetX: number;
  targetY: number;
  targetEntityId: string | null;
  targetResourceId: string | null;
  carryType: ResourceType | null;
  carryAmount: number;
  gatherTimer: number;
  attackTimer: number;
  attackAnimTimer: number;
  hitFlashTimer: number;
  healEffectTimer: number;
  slowTimer: number;
  ownerHeroId?: string | null;
  isElite?: boolean;
  primedElement?: ElementType | null;
  eliteAbilityTimer?: number;
  attackCooldownMult?: number;
  auraRadiusMult?: number;
  reactionPowerMult?: number;
  animState: SpriteAnimationState;
  bobPhase: number;
}

export interface TrainQueueItem {
  kind: UnitKind;
  remaining: number;
  total: number;
}

export interface RTSBuilding {
  id: string;
  faction: Faction;
  kind: BuildingKind;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  radius: number;
  vision: number;
  underConstruction: boolean;
  buildProgress: number; // 0..1
  queue: TrainQueueItem[];
  rallyX: number;
  rallyY: number;
  attackTimer: number;
  hitFlashTimer: number;
}

export interface ResourceNode {
  id: string;
  type: ResourceType;
  x: number;
  y: number;
  amount: number;
  maxAmount: number;
  radius: number;
  shakeTimer: number;
}

export interface Projectile {
  id: string;
  faction: Faction;
  element: ElementType;
  x: number;
  y: number;
  startX: number;
  startY: number;
  targetX: number;
  targetY: number;
  targetId: string;
  speed: number;
  damage: number;
  isSiege: boolean;
  splashRadius?: number;
  slowDuration?: number;
  chainTargets?: number;
  buildingMultiplier?: number;
  isHeal?: boolean;
  life: number;
  maxLife: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
  gravity?: number;
}

export interface FloatingText {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  scale: number;
}

export interface GroundMarker {
  x: number;
  y: number;
  color: string;
  life: number;
  maxLife: number;
}

export interface AlertPing {
  x: number;
  y: number;
  life: number;
  maxLife: number;
}

export interface FactionState {
  resources: ResourceCost;
  era: EraLevel;
  upgrades: Record<UpgradeId, boolean>;
  heroKind: HeroId | EnemyHeroId;
  petKind: PetId | EnemyPetId;
  petRespawnTimer: number;
  unitsCreated: number;
  enemiesDefeated: number;
  buildingsBuilt: number;
  buildingsDestroyed: number;
}

export interface AIControllerState {
  thinkTimer: number;
  waveTimer: number;
  waveCount: number;
  eraTimer: number;
  defendTargetId: string | null;
}

export interface RTSWorld {
  level: number;
  levelName: string;
  mapType: MapTypeId;
  mapSeed: number;
  biome: BiomeId;
  width: number;
  height: number;
  time: number;
  units: RTSUnit[];
  buildings: RTSBuilding[];
  resources: ResourceNode[];
  projectiles: Projectile[];
  particles: Particle[];
  floatingTexts: FloatingText[];
  markers: GroundMarker[];
  alertPings: AlertPing[];
  factions: Record<Faction, FactionState>;
  ai: AIControllerState;
  selectedUnitIds: string[];
  selectedBuildingId: string | null;
  placementKind: BuildingKind | null;
  camX: number;
  camY: number;
  screenShake: number;
  fogCols: number;
  fogRows: number;
  fogGrid: Uint8Array; // 0 = unexplored, 1 = explored, 2 = visible
  fogDirtyTimer: number;
  alertCooldown: number;
  score: number;
  outcome: 'none' | 'victory' | 'defeat';
  nextEntityId: number;
  statusBanner: {text: string; color: string; timer: number} | null;
  vfx: VfxState;
  pools: WorldPools;
  elementalStatus: ElementalStatusState;
  waveEvents: WaveEventState;
  matchStats: MatchStatsTracker;
  heroBuild: HeroBuildConfig;
  activeWaveEvent: {
    type: WaveEventType;
    title: string;
    subtitle: string;
    color: string;
    timer: number;
    maxTimer: number;
  } | null;
  recentReaction: {
    id: ReactionId;
    name: string;
    color: string;
    timer: number;
    maxTimer: number;
  } | null;
}

export interface SelectionSummary {
  kind: 'none' | 'building' | 'unit' | 'group';
  title: string;
  subtitle: string;
  hp?: number;
  maxHp?: number;
  attack?: number;
  defense?: number;
  element?: ElementType;
  elementLabel?: string;
  bonusHint?: string;
  buildingKind?: BuildingKind;
  underConstruction?: boolean;
  buildProgress?: number;
  queueCount?: number;
  queueProgress?: number;
  unitCount?: number;
  hasBruto?: boolean;
  isEnemy?: boolean;
}

export interface HudSnapshot {
  level: number;
  levelName: string;
  resources: ResourceCost;
  pop: number;
  maxPop: number;
  era: EraLevel;
  upgrades: Record<UpgradeId, boolean>;
  hasDojo: boolean;
  hasSantuario: boolean;
  hasLab: boolean;
  hasObelisco: boolean;
  heroKind: HeroId;
  petKind: PetId;
  heroAlive: boolean;
  petAlive: boolean;
  heroTraining: boolean;
  time: number;
  score: number;
  placementKind: BuildingKind | null;
  selection: SelectionSummary;
  statusBanner: {text: string; color: string} | null;
  stats: {
    unitsCreated: number;
    enemiesDefeated: number;
    buildingsDestroyed: number;
    eraReached: EraLevel;
    time: number;
  };
  activeWaveEvent: {
    type: WaveEventType;
    title: string;
    subtitle: string;
    color: string;
    timer: number;
    maxTimer: number;
  } | null;
  recentReaction: {
    id: ReactionId;
    name: string;
    color: string;
    timer: number;
    maxTimer: number;
  } | null;
  matchStats: {
    damageByElement: Record<ElementType, number>;
    reactionsTriggered: number;
    elitesDefeated: number;
    topReaction: {
      id: ReactionId;
      name: string;
      count: number;
      color: string;
    } | null;
  };
}
