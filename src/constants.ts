import {SpriteConfig} from './utils/helper';

export interface ResourceCost {
  bayas: number;
  madera: number;
  piedra: number;
  polvo: number;
}

export type ResourceType = keyof ResourceCost;
export type Faction = 'blue' | 'red';
export type ElementType =
  | 'worker'
  | 'fire'
  | 'water'
  | 'plant'
  | 'lightning'
  | 'siege';

export type UnitKind =
  | 'bruto'
  | 'draconis'
  | 'aquarius'
  | 'botanicus'
  | 'sparklet'
  | 'terralith';

export type BuildingKind =
  | 'bastion'
  | 'refugio'
  | 'dojo'
  | 'laboratorio'
  | 'torre';

export type UpgradeId =
  | 'attack_up'
  | 'defense_up'
  | 'gather_up'
  | 'evo_major'
  | 'evo_rex';

/**
 * Configuration for Bastión Elemental (2D RTS).
 */
export const CONFIG = {
  playerSprite: {
    value: undefined as SpriteConfig | undefined,
    type: 'sprite',
    label: 'Player Sprite',
    group: 'Visuals',
  },

  // --- GAME ---
  title: {
    value: 'Bastión Elemental',
    type: 'string',
    label: 'Game Title',
    group: 'GAME',
  },
  baseCanvasWidth: {
    value: 1280,
    type: 'number',
    label: 'Base Canvas Width',
    group: 'GAME',
  },
  baseCanvasHeight: {
    value: 720,
    type: 'number',
    label: 'Base Canvas Height',
    group: 'GAME',
  },
  worldWidth: {
    value: 2600,
    type: 'number',
    label: 'World Width',
    group: 'WORLD',
  },
  worldHeight: {
    value: 2000,
    type: 'number',
    label: 'World Height',
    group: 'WORLD',
  },

  // --- SYSTEM ---
  targetFPS: {
    value: 60,
    type: 'number',
    label: 'Target FPS',
    group: 'SYSTEM',
  },
  stepMs: {
    value: 1000 / 60,
    type: 'number',
    label: 'Step MS',
    group: 'SYSTEM',
  },
  maxSubSteps: {
    value: 5,
    type: 'number',
    label: 'Max Sub Steps',
    group: 'SYSTEM',
  },

  // --- RULES & TUNABLE GAMEPLAY ---
  startingResources: {
    value: 220,
    type: 'number',
    label: 'Starting Resources',
    group: 'Rules',
  },
  bastionMaxHp: {
    value: 1200,
    type: 'number',
    label: 'Bastion Max HP',
    group: 'Rules',
  },
  basePopulationCap: {
    value: 10,
    type: 'number',
    label: 'Base Population Cap',
    group: 'Rules',
  },
  refugioPopBonus: {
    value: 5,
    type: 'number',
    label: 'Refugio Pop Bonus',
    group: 'Rules',
  },
  maxPopulationCap: {
    value: 45,
    type: 'number',
    label: 'Max Population Cap',
    group: 'Rules',
  },
  gatherSpeedMultiplier: {
    value: 1.0,
    type: 'number',
    label: 'Gather Speed Multiplier',
    group: 'Rules',
  },
  unitSpeedMultiplier: {
    value: 1.0,
    type: 'number',
    label: 'Unit Speed Multiplier',
    group: 'Rules',
  },
  elementalBonusMultiplier: {
    value: 1.5,
    type: 'number',
    label: 'Elemental Bonus (+50%)',
    group: 'Rules',
  },
  siegeBuildingMultiplier: {
    value: 2.5,
    type: 'number',
    label: 'Siege vs Building (2.5x)',
    group: 'Rules',
  },
  aiAggression: {
    value: 1.0,
    type: 'number',
    label: 'AI Wave Aggression',
    group: 'Rules',
  },
  fogOfWarEnabled: {
    value: true,
    type: 'boolean',
    label: 'Enable Fog of War',
    group: 'Rules',
  },
  cameraPanSpeed: {
    value: 680,
    type: 'number',
    label: 'Camera Pan Speed',
    group: 'CONTROLS',
  },
  touchHitPaddingPx: {
    value: 18,
    type: 'number',
    label: 'Touch Tap Forgiveness',
    group: 'CONTROLS',
  },

  // --- THEME ---
  backgroundColor: {
    value: '#141a14',
    type: 'color',
    label: 'Background Color',
    group: 'THEME',
  },
  primaryColor: {
    value: '#d4a84f',
    type: 'color',
    label: 'Primary Color',
    group: 'THEME',
  },
  fontFamily: {
    value: '"Silkscreen", "Chakra Petch", monospace',
    type: 'string',
    label: 'Font Family',
    group: 'THEME',
  },

  // --- AUDIO ---
  defaultMusicVolume: {
    value: 0.22,
    type: 'number',
    label: 'Default Music Volume',
    group: 'AUDIO',
  },
  defaultSfxVolume: {
    value: 0.6,
    type: 'number',
    label: 'Default SFX Volume',
    group: 'AUDIO',
  },

  // --- ASSETS (derived directly from read_assets_metadata) ---
  assetBastionAspectRatio: {
    value: 772 / 776,
    type: 'number',
    label: 'Bastion Aspect Ratio',
    group: 'ASSETS',
  },
  assetBastionWidth: {
    value: 156,
    type: 'number',
    label: 'Bastion Width',
    group: 'ASSETS',
  },
  assetBastionHeight: {
    value: Math.round(156 / (772 / 776)),
    type: 'number',
    label: 'Bastion Height',
    group: 'ASSETS',
  },
  assetRefugioAspectRatio: {
    value: 660 / 704,
    type: 'number',
    label: 'Refugio Aspect Ratio',
    group: 'ASSETS',
  },
  assetRefugioWidth: {
    value: 92,
    type: 'number',
    label: 'Refugio Width',
    group: 'ASSETS',
  },
  assetRefugioHeight: {
    value: Math.round(92 / (660 / 704)),
    type: 'number',
    label: 'Refugio Height',
    group: 'ASSETS',
  },
  assetDojoAspectRatio: {
    value: 922 / 789,
    type: 'number',
    label: 'Dojo Aspect Ratio',
    group: 'ASSETS',
  },
  assetDojoWidth: {
    value: 138,
    type: 'number',
    label: 'Dojo Width',
    group: 'ASSETS',
  },
  assetDojoHeight: {
    value: Math.round(138 / (922 / 789)),
    type: 'number',
    label: 'Dojo Height',
    group: 'ASSETS',
  },
  assetLaboratorioAspectRatio: {
    value: 628 / 843,
    type: 'number',
    label: 'Laboratorio Aspect Ratio',
    group: 'ASSETS',
  },
  assetLaboratorioWidth: {
    value: 96,
    type: 'number',
    label: 'Laboratorio Width',
    group: 'ASSETS',
  },
  assetLaboratorioHeight: {
    value: Math.round(96 / (628 / 843)),
    type: 'number',
    label: 'Laboratorio Height',
    group: 'ASSETS',
  },
  assetTorreAspectRatio: {
    value: 342 / 875,
    type: 'number',
    label: 'Torre Aspect Ratio',
    group: 'ASSETS',
  },
  assetTorreWidth: {
    value: 52,
    type: 'number',
    label: 'Torre Width',
    group: 'ASSETS',
  },
  assetTorreHeight: {
    value: Math.round(52 / (342 / 875)),
    type: 'number',
    label: 'Torre Height',
    group: 'ASSETS',
  },
  assetBerryBushAspectRatio: {
    value: 742 / 558,
    type: 'number',
    label: 'Berry Bush Aspect Ratio',
    group: 'ASSETS',
  },
  assetBerryBushWidth: {
    value: 64,
    type: 'number',
    label: 'Berry Bush Width',
    group: 'ASSETS',
  },
  assetBerryBushHeight: {
    value: Math.round(64 / (742 / 558)),
    type: 'number',
    label: 'Berry Bush Height',
    group: 'ASSETS',
  },
  assetExoticTreeAspectRatio: {
    value: 782 / 813,
    type: 'number',
    label: 'Exotic Tree Aspect Ratio',
    group: 'ASSETS',
  },
  assetExoticTreeWidth: {
    value: 82,
    type: 'number',
    label: 'Exotic Tree Width',
    group: 'ASSETS',
  },
  assetExoticTreeHeight: {
    value: Math.round(82 / (782 / 813)),
    type: 'number',
    label: 'Exotic Tree Height',
    group: 'ASSETS',
  },
  assetStoneQuarryAspectRatio: {
    value: 844 / 506,
    type: 'number',
    label: 'Stone Quarry Aspect Ratio',
    group: 'ASSETS',
  },
  assetStoneQuarryWidth: {
    value: 86,
    type: 'number',
    label: 'Stone Quarry Width',
    group: 'ASSETS',
  },
  assetStoneQuarryHeight: {
    value: Math.round(86 / (844 / 506)),
    type: 'number',
    label: 'Stone Quarry Height',
    group: 'ASSETS',
  },
  assetStardustVeinAspectRatio: {
    value: 618 / 671,
    type: 'number',
    label: 'Stardust Vein Aspect Ratio',
    group: 'ASSETS',
  },
  assetStardustVeinWidth: {
    value: 66,
    type: 'number',
    label: 'Stardust Vein Width',
    group: 'ASSETS',
  },
  assetStardustVeinHeight: {
    value: Math.round(66 / (618 / 671)),
    type: 'number',
    label: 'Stardust Vein Height',
    group: 'ASSETS',
  },
  assetTerralithAspectRatio: {
    value: 714 / 709,
    type: 'number',
    label: 'Terralith Aspect Ratio',
    group: 'ASSETS',
  },
  assetTerralithWidth: {
    value: 76,
    type: 'number',
    label: 'Terralith Width',
    group: 'ASSETS',
  },
  assetTerralithHeight: {
    value: Math.round(76 / (714 / 709)),
    type: 'number',
    label: 'Terralith Height',
    group: 'ASSETS',
  },
  assetUnitFrameSize: {
    value: 512,
    type: 'number',
    label: 'Spritesheet Frame Size',
    group: 'ASSETS',
  },
};

// Merge customized config values if present (injected by Playground)
const {playgroundConfig} = globalThis as {
  playgroundConfig?: Record<string, unknown>;
};
if (playgroundConfig) {
  for (const [key, value] of Object.entries(playgroundConfig)) {
    if (key in CONFIG) {
      Object.assign(CONFIG[key as keyof typeof CONFIG], {value});
    }
  }
}

export type ConfigKey = keyof typeof CONFIG;

export function getConfig<K extends ConfigKey>(
  key: K,
): (typeof CONFIG)[K]['value'] {
  return CONFIG[key].value;
}

export const PRESETS = {};

// ============================================================================
// THEMATIC PALETTE & GAME DATA DEFINITIONS
// ============================================================================

export const THEME = {
  bgDark: '#121611',
  panelBg: '#1c1813',
  panelSurface: '#282118',
  panelBorder: '#6e5838',
  gold: '#e8b954',
  goldLight: '#fde68a',
  blueFaction: '#38bdf8',
  blueFactionDark: '#0369a1',
  redFaction: '#f87171',
  redFactionDark: '#b91c1c',
  selectionGreen: '#4ade80',
  grassBase: '#4c7a38',
  grassMid: '#56883f',
  grassLight: '#679c49',
  grassShade: '#3d662d',
  dirtRoad: '#a68759',
  dirtEdge: '#876b44',
  bayas: '#f43f5e',
  madera: '#34d399',
  piedra: '#94a3b8',
  polvo: '#fbbf24',
  fire: '#fb923c',
  water: '#38bdf8',
  plant: '#4ade80',
  lightning: '#fde047',
  siege: '#d97706',
  worker: '#d6a66e',
};

export const TOTAL_LEVELS = 1;
export const FOG_CELL_SIZE = 50;
export const BASTION_HEAL_RADIUS = 215;
export const BASTION_HEAL_RATE = 9; // HP per second
export const WORKER_CARRY_CAPACITY = 15;
export const WORKER_GATHER_DURATION = 1.65; // seconds per load
export const BUILDING_CONSTRUCTION_RATE = 52; // HP per second per builder

export interface UnitSpec {
  kind: UnitKind;
  name: string;
  majorName: string;
  rexName: string;
  element: ElementType;
  elementLabel: string;
  role: string;
  cost: ResourceCost;
  trainTime: number;
  hp: number;
  attack: number;
  defense: number;
  range: number;
  speed: number;
  attackCooldown: number;
  vision: number;
  radius: number;
  spriteSize: number;
  eraRequired: 1 | 2 | 3;
  bonusHint: string;
}

export const UNIT_SPECS: Record<UnitKind, UnitSpec> = {
  bruto: {
    kind: 'bruto',
    name: 'Bruto',
    majorName: 'Bruto',
    rexName: 'Bruto',
    element: 'worker',
    elementLabel: 'Obrero',
    role: 'Recolector y Constructor',
    cost: {bayas: 50, madera: 0, piedra: 0, polvo: 0},
    trainTime: 4.0,
    hp: 80,
    attack: 7,
    defense: 1,
    range: 42,
    speed: 108,
    attackCooldown: 1.25,
    vision: 240,
    radius: 17,
    spriteSize: 58,
    eraRequired: 1,
    bonusHint: 'Recolecta los 4 recursos y construye',
  },
  draconis: {
    kind: 'draconis',
    name: 'Draconis',
    majorName: 'Draconis Major',
    rexName: 'Draconis Rex',
    element: 'fire',
    elementLabel: 'Fuego',
    role: 'Infantería Cuerpo a Cuerpo',
    cost: {bayas: 65, madera: 0, piedra: 0, polvo: 20},
    trainTime: 4.5,
    hp: 135,
    attack: 19,
    defense: 3,
    range: 46,
    speed: 122,
    attackCooldown: 1.05,
    vision: 265,
    radius: 18,
    spriteSize: 64,
    eraRequired: 1,
    bonusHint: '+50% daño vs Planta',
  },
  aquarius: {
    kind: 'aquarius',
    name: 'Aquarius',
    majorName: 'Aquarius Major',
    rexName: 'Aquarius Rex',
    element: 'water',
    elementLabel: 'Agua',
    role: 'Tirador a Distancia',
    cost: {bayas: 60, madera: 15, piedra: 0, polvo: 25},
    trainTime: 4.8,
    hp: 105,
    attack: 16,
    defense: 2,
    range: 195,
    speed: 112,
    attackCooldown: 1.2,
    vision: 295,
    radius: 17,
    spriteSize: 64,
    eraRequired: 1,
    bonusHint: '+50% daño vs Fuego',
  },
  botanicus: {
    kind: 'botanicus',
    name: 'Botanicus',
    majorName: 'Botanicus Major',
    rexName: 'Botanicus Rex',
    element: 'plant',
    elementLabel: 'Planta',
    role: 'Tanque Guardián',
    cost: {bayas: 75, madera: 25, piedra: 0, polvo: 15},
    trainTime: 5.2,
    hp: 205,
    attack: 14,
    defense: 6,
    range: 105,
    speed: 96,
    attackCooldown: 1.3,
    vision: 260,
    radius: 20,
    spriteSize: 68,
    eraRequired: 1,
    bonusHint: '+50% daño vs Agua',
  },
  sparklet: {
    kind: 'sparklet',
    name: 'Sparklet',
    majorName: 'Sparklet',
    rexName: 'Sparklet',
    element: 'lightning',
    elementLabel: 'Rayo',
    role: 'Explorador Veloz',
    cost: {bayas: 50, madera: 0, piedra: 0, polvo: 30},
    trainTime: 3.6,
    hp: 85,
    attack: 12,
    defense: 1,
    range: 135,
    speed: 176,
    attackCooldown: 0.72,
    vision: 440,
    radius: 16,
    spriteSize: 62,
    eraRequired: 1,
    bonusHint: 'Gran visión en Niebla de Guerra',
  },
  terralith: {
    kind: 'terralith',
    name: 'Terralith',
    majorName: 'Terralith',
    rexName: 'Terralith',
    element: 'siege',
    elementLabel: 'Asedio',
    role: 'Coloso Demoledor (Era III)',
    cost: {bayas: 110, madera: 0, piedra: 100, polvo: 85},
    trainTime: 7.2,
    hp: 360,
    attack: 34,
    defense: 9,
    range: 235,
    speed: 74,
    attackCooldown: 2.15,
    vision: 305,
    radius: 26,
    spriteSize: 76,
    eraRequired: 3,
    bonusHint: '+150% daño vs Edificios',
  },
};

export interface BuildingSpec {
  kind: BuildingKind;
  name: string;
  description: string;
  cost: ResourceCost;
  maxHp: number;
  radius: number;
  vision: number;
  eraRequired: 1 | 2 | 3;
  attackRange?: number;
  attackDamage?: number;
  attackCooldown?: number;
  popBonus?: number;
}

export const BUILDING_SPECS: Record<BuildingKind, BuildingSpec> = {
  bastion: {
    kind: 'bastion',
    name: 'Bastión Principal',
    description: 'Entrena Brutos, cura aliados cercanos y avanza de Era.',
    cost: {bayas: 0, madera: 0, piedra: 0, polvo: 0},
    maxHp: 1200,
    radius: 64,
    vision: 410,
    eraRequired: 1,
  },
  refugio: {
    kind: 'refugio',
    name: 'Refugio',
    description: 'Aumenta el límite de población en +5.',
    cost: {bayas: 0, madera: 65, piedra: 0, polvo: 0},
    maxHp: 360,
    radius: 38,
    vision: 240,
    eraRequired: 1,
    popBonus: 5,
  },
  dojo: {
    kind: 'dojo',
    name: 'Dojo Elemental',
    description: 'Entrena criaturas elementales y asedio.',
    cost: {bayas: 0, madera: 120, piedra: 35, polvo: 0},
    maxHp: 640,
    radius: 52,
    vision: 290,
    eraRequired: 1,
  },
  laboratorio: {
    kind: 'laboratorio',
    name: 'Laboratorio Académico',
    description: 'Investiga mejoras permanentes y evoluciones Major/Rex.',
    cost: {bayas: 0, madera: 130, piedra: 80, polvo: 50},
    maxHp: 560,
    radius: 44,
    vision: 280,
    eraRequired: 2,
  },
  torre: {
    kind: 'torre',
    name: 'Torre Energética',
    description: 'Dispara rayos eléctricos a enemigos cercanos.',
    cost: {bayas: 0, madera: 75, piedra: 90, polvo: 35},
    maxHp: 520,
    radius: 30,
    vision: 355,
    eraRequired: 2,
    attackRange: 305,
    attackDamage: 24,
    attackCooldown: 1.05,
  },
};

export interface EraSpec {
  era: 1 | 2 | 3;
  roman: string;
  name: string;
  cost: ResourceCost;
  unlockSummary: string;
}

export const ERA_SPECS: Record<1 | 2 | 3, EraSpec> = {
  1: {
    era: 1,
    roman: 'I',
    name: 'Pueblo Inicial',
    cost: {bayas: 0, madera: 0, piedra: 0, polvo: 0},
    unlockSummary: 'Refugio, Dojo y criaturas base',
  },
  2: {
    era: 2,
    roman: 'II',
    name: 'Era de los Desafíos',
    cost: {bayas: 240, madera: 0, piedra: 0, polvo: 160},
    unlockSummary: 'Laboratorio, Torre Energética y Evolución Major',
  },
  3: {
    era: 3,
    roman: 'III',
    name: 'Gran Torneo',
    cost: {bayas: 380, madera: 0, piedra: 180, polvo: 280},
    unlockSummary: 'Evolución Rex final y Coloso Terralith',
  },
};

export interface UpgradeSpec {
  id: UpgradeId;
  name: string;
  shortLabel: string;
  description: string;
  cost: ResourceCost;
  eraRequired: 2 | 3;
  requires?: UpgradeId;
}

export const UPGRADE_SPECS: Record<UpgradeId, UpgradeSpec> = {
  attack_up: {
    id: 'attack_up',
    name: 'Filo Elemental',
    shortLabel: '+20% ATQ',
    description: '+20% ataque a todas tus criaturas.',
    cost: {bayas: 90, madera: 0, piedra: 0, polvo: 90},
    eraRequired: 2,
  },
  defense_up: {
    id: 'defense_up',
    name: 'Coraza Rúnica',
    shortLabel: '+20% DEF',
    description: '+20% defensa y resistencia a tus criaturas.',
    cost: {bayas: 0, madera: 90, piedra: 60, polvo: 80},
    eraRequired: 2,
  },
  gather_up: {
    id: 'gather_up',
    name: 'Ritmo Obrero',
    shortLabel: '+25% REC',
    description: '+25% velocidad de recolección y construcción.',
    cost: {bayas: 75, madera: 75, piedra: 0, polvo: 0},
    eraRequired: 2,
  },
  evo_major: {
    id: 'evo_major',
    name: 'Evolución Major',
    shortLabel: 'EVO MAJOR',
    description: 'Evoluciona Draconis, Aquarius y Botanicus a forma Major (+35% PV, +30% ATQ).',
    cost: {bayas: 150, madera: 0, piedra: 0, polvo: 140},
    eraRequired: 2,
  },
  evo_rex: {
    id: 'evo_rex',
    name: 'Evolución Rex',
    shortLabel: 'EVO REX',
    description: 'Forma suprema Rex con nuevo aspecto (+75% PV, +65% ATQ).',
    cost: {bayas: 220, madera: 0, piedra: 60, polvo: 220},
    eraRequired: 3,
    requires: 'evo_major',
  },
};

export const RESOURCE_LABELS: Record<
  ResourceType,
  {name: string; short: string; color: string}
> = {
  bayas: {name: 'Bayas', short: 'Bayas', color: THEME.bayas},
  madera: {name: 'Madera Exótica', short: 'Madera', color: THEME.madera},
  piedra: {name: 'Piedra', short: 'Piedra', color: THEME.piedra},
  polvo: {name: 'Polvo Estelar', short: 'Polvo', color: THEME.polvo},
};
