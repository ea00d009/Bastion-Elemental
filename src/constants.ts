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
  | 'siege'
  | 'arcane';

export type EraLevel = 1 | 2 | 3 | 4 | 5;

export type HeroId = 'ignis' | 'nerida' | 'sylvan' | 'zephyr';
export type EnemyHeroId = 'malakor' | 'vespera' | 'korgath';
export type PetId = 'fenix_brasita' | 'lobo_glacial' | 'brote_espinoso' | 'halcon_voltio';
export type EnemyPetId = 'cuervo_sombra' | 'sabueso_ceniza' | 'espectro_hielo';

export type UnitKind =
  | 'bruto'
  | 'draconis'
  | 'aquarius'
  | 'botanicus'
  | 'sparklet'
  | 'pyroclast'
  | 'cryomancer'
  | 'floramage'
  | 'voltstriker'
  | 'terralith'
  | 'aetherion'
  // Player Heroes
  | HeroId
  // Player Pets
  | PetId
  // Exclusive Enemy (Legión del Eclipse) Heroes, Pets & Troops
  | EnemyHeroId
  | EnemyPetId
  | 'imp_sombrio'
  | 'acechador_abismo'
  | 'caballero_eclipse';

export type BuildingKind =
  | 'bastion'
  | 'refugio'
  | 'almacen'
  | 'muralla'
  | 'dojo'
  | 'santuario'
  | 'laboratorio'
  | 'torre'
  | 'torre_infernal'
  | 'obelisco';

export type UpgradeId =
  | 'attack_up'
  | 'attack_up_2'
  | 'defense_up'
  | 'defense_up_2'
  | 'gather_up'
  | 'swift_march'
  | 'fortify_walls'
  | 'evo_major'
  | 'evo_rex'
  | 'evo_omega'
  | 'evo_apex';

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
    value: 80,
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
  arcane: '#c084fc',
  worker: '#d6a66e',
};

export const TOTAL_LEVELS = 5;
export const FOG_CELL_SIZE = 50;
export const BASTION_HEAL_RADIUS = 215;
export const BASTION_HEAL_RATE = 9; // HP per second
export const WORKER_CARRY_CAPACITY = 15;
export const WORKER_GATHER_DURATION = 1.65; // seconds per load
export const BUILDING_CONSTRUCTION_RATE = 52; // HP per second per builder

export type BiomeId = 'meadow' | 'rivers' | 'ice' | 'ash' | 'swamp' | 'storm' | 'eclipse';

export type MapTypeId = 'random' | 'bosque' | 'rios' | 'hielo' | 'volcan' | 'pantano';

export interface MapTypeSpec {
  id: MapTypeId;
  label: string;
  shortLabel: string;
  biome: BiomeId | null; // null = pick randomly on each match
  description: string;
}

export const MAP_TYPE_SPECS: Record<MapTypeId, MapTypeSpec> = {
  random: {
    id: 'random',
    label: 'Aleatorio',
    shortLabel: 'Aleatorio',
    biome: null,
    description: 'Bioma y distribución aleatorios en cada batalla.',
  },
  bosque: {
    id: 'bosque',
    label: 'Bosque Antiguo',
    shortLabel: 'Bosque',
    biome: 'meadow',
    description: 'Praderas frondosas con bosquecillos densos y abundante madera.',
  },
  rios: {
    id: 'rios',
    label: 'Ríos y Lagos',
    shortLabel: 'Ríos/Lagos',
    biome: 'rivers',
    description: 'Cauces de agua, lagos cristalinos y puentes tácticos.',
  },
  hielo: {
    id: 'hielo',
    label: 'Tundra Helada',
    shortLabel: 'Hielo',
    biome: 'ice',
    description: 'Llanuras nevadas, lagos congelados y ricas vetas de Polvo Estelar.',
  },
  volcan: {
    id: 'volcan',
    label: 'Cañón Volcánico',
    shortLabel: 'Volcán',
    biome: 'ash',
    description: 'Tierras de basalto, charcos de lava y abundantes canteras.',
  },
  pantano: {
    id: 'pantano',
    label: 'Pantano de Cristal',
    shortLabel: 'Pantano',
    biome: 'swamp',
    description: 'Ciénagas esmeralda con lagunas bioluminiscentes y recursos disputados.',
  },
};

export interface BiomePalette {
  grassBase: string;
  grassMid: string;
  grassLight: string;
  grassShade: string;
  dirtRoad: string;
  dirtEdge: string;
  minimapBg: string;
  border: string;
}

export const BIOME_PALETTES: Record<BiomeId, BiomePalette> = {
  meadow: {
    grassBase: '#4c7a38',
    grassMid: '#56883f',
    grassLight: '#679c49',
    grassShade: '#3d662d',
    dirtRoad: '#a68759',
    dirtEdge: '#876b44',
    minimapBg: '#2d4b23',
    border: '#253b1c',
  },
  rivers: {
    grassBase: '#3f7648',
    grassMid: '#4b8653',
    grassLight: '#5d9b62',
    grassShade: '#315e39',
    dirtRoad: '#b09468',
    dirtEdge: '#8b724b',
    minimapBg: '#234a34',
    border: '#1c3b2a',
  },
  ice: {
    grassBase: '#b8d0df',
    grassMid: '#c8dce8',
    grassLight: '#e2eff6',
    grassShade: '#96b4c8',
    dirtRoad: '#8ca1b3',
    dirtEdge: '#6b8094',
    minimapBg: '#6c8da3',
    border: '#476173',
  },
  ash: {
    grassBase: '#5c4638',
    grassMid: '#6b5140',
    grassLight: '#7c5d49',
    grassShade: '#4a372c',
    dirtRoad: '#9a7b63',
    dirtEdge: '#735845',
    minimapBg: '#3e2d24',
    border: '#2e1f19',
  },
  swamp: {
    grassBase: '#2f5a4f',
    grassMid: '#37685b',
    grassLight: '#447b6c',
    grassShade: '#24473e',
    dirtRoad: '#76897c',
    dirtEdge: '#54665b',
    minimapBg: '#1e3c35',
    border: '#172d28',
  },
  storm: {
    grassBase: '#3f4756',
    grassMid: '#495264',
    grassLight: '#586277',
    grassShade: '#313845',
    dirtRoad: '#83827d',
    dirtEdge: '#60605d',
    minimapBg: '#272d38',
    border: '#1d222b',
  },
  eclipse: {
    grassBase: '#3a2b3d',
    grassMid: '#46334a',
    grassLight: '#563f5b',
    grassShade: '#2c202f',
    dirtRoad: '#7c6573',
    dirtEdge: '#584552',
    minimapBg: '#251a28',
    border: '#1b121e',
  },
};

export interface LevelSpec {
  level: number;
  name: string;
  subtitle: string;
  biome: BiomeId;
  worldWidth: number;
  worldHeight: number;
  aiAggression: number;
  aiStartingEra: EraLevel;
  enemyBastionHp: number;
  aiResourceTrickleMult: number;
  playerStartBonus: number;
  enemyStartingBuildings: BuildingKind[];
  enemyStartingArmy: UnitKind[];
  palette: BiomePalette;
}

export const LEVEL_SPECS: Record<number, LevelSpec> = {
  1: {
    level: 1,
    name: 'Pradera del Alba',
    subtitle: 'Escaramuza equilibrada para forjar tu aldea y dominar las Eras.',
    biome: 'meadow',
    worldWidth: 2600,
    worldHeight: 2000,
    aiAggression: 1.0,
    aiStartingEra: 1,
    enemyBastionHp: 1200,
    aiResourceTrickleMult: 1.0,
    playerStartBonus: 0,
    enemyStartingBuildings: [],
    enemyStartingArmy: ['draconis'],
    palette: {
      grassBase: '#4c7a38',
      grassMid: '#56883f',
      grassLight: '#679c49',
      grassShade: '#3d662d',
      dirtRoad: '#a68759',
      dirtEdge: '#876b44',
      minimapBg: '#2d4b23',
      border: '#253b1c',
    },
  },
  2: {
    level: 2,
    name: 'Cañón de Ceniza',
    subtitle: 'Tierras volcánicas con un Dojo rival activo y primera torre defensiva.',
    biome: 'ash',
    worldWidth: 2800,
    worldHeight: 2100,
    aiAggression: 1.12,
    aiStartingEra: 1,
    enemyBastionHp: 1550,
    aiResourceTrickleMult: 1.15,
    playerStartBonus: 40,
    enemyStartingBuildings: ['dojo', 'torre'],
    enemyStartingArmy: ['draconis', 'aquarius'],
    palette: {
      grassBase: '#5c4638',
      grassMid: '#6b5140',
      grassLight: '#7c5d49',
      grassShade: '#4a372c',
      dirtRoad: '#9a7b63',
      dirtEdge: '#735845',
      minimapBg: '#3e2d24',
      border: '#2e1f19',
    },
  },
  3: {
    level: 3,
    name: 'Pantano de Cristal',
    subtitle: 'El rival arranca en Era II con Laboratorio y doble torre energética.',
    biome: 'swamp',
    worldWidth: 3000,
    worldHeight: 2200,
    aiAggression: 1.22,
    aiStartingEra: 2,
    enemyBastionHp: 1950,
    aiResourceTrickleMult: 1.3,
    playerStartBonus: 80,
    enemyStartingBuildings: ['dojo', 'laboratorio', 'torre', 'torre'],
    enemyStartingArmy: ['draconis', 'aquarius', 'botanicus', 'cryomancer'],
    palette: {
      grassBase: '#2f5a4f',
      grassMid: '#37685b',
      grassLight: '#447b6c',
      grassShade: '#24473e',
      dirtRoad: '#76897c',
      dirtEdge: '#54665b',
      minimapBg: '#1e3c35',
      border: '#172d28',
    },
  },
  4: {
    level: 4,
    name: 'Meseta de Tormentas',
    subtitle: 'Fortaleza enemiga con Santuario Arcano, Murallas y oleadas combinadas.',
    biome: 'storm',
    worldWidth: 3200,
    worldHeight: 2300,
    aiAggression: 1.32,
    aiStartingEra: 2,
    enemyBastionHp: 2450,
    aiResourceTrickleMult: 1.45,
    playerStartBonus: 130,
    enemyStartingBuildings: ['dojo', 'santuario', 'torre', 'torre', 'muralla', 'muralla'],
    enemyStartingArmy: ['draconis', 'pyroclast', 'cryomancer', 'botanicus', 'voltstriker'],
    palette: {
      grassBase: '#3f4756',
      grassMid: '#495264',
      grassLight: '#586277',
      grassShade: '#313845',
      dirtRoad: '#83827d',
      dirtEdge: '#60605d',
      minimapBg: '#272d38',
      border: '#1d222b',
    },
  },
  5: {
    level: 5,
    name: 'Ciudadela del Eclipse',
    subtitle: 'Batalla final en Era V: destruye la fortaleza suprema del Imperio Rojo.',
    biome: 'eclipse',
    worldWidth: 3400,
    worldHeight: 2400,
    aiAggression: 1.45,
    aiStartingEra: 3,
    enemyBastionHp: 3200,
    aiResourceTrickleMult: 1.65,
    playerStartBonus: 200,
    enemyStartingBuildings: [
      'dojo',
      'santuario',
      'laboratorio',
      'torre',
      'torre',
      'torre_infernal',
      'muralla',
      'muralla',
    ],
    enemyStartingArmy: [
      'draconis',
      'pyroclast',
      'cryomancer',
      'botanicus',
      'floramage',
      'voltstriker',
      'terralith',
    ],
    palette: {
      grassBase: '#3a2b3d',
      grassMid: '#46334a',
      grassLight: '#563f5b',
      grassShade: '#2c202f',
      dirtRoad: '#7c6573',
      dirtEdge: '#584552',
      minimapBg: '#251a28',
      border: '#1b121e',
    },
  },
};

export function getLevelSpec(level: number): LevelSpec {
  const clamped = Math.max(1, Math.min(TOTAL_LEVELS, Math.floor(level || 1)));
  return LEVEL_SPECS[clamped] ?? LEVEL_SPECS[1];
}

export const PLAYER_HERO_IDS: HeroId[] = ['ignis', 'nerida', 'sylvan', 'zephyr'];
export const PLAYER_PET_IDS: PetId[] = [
  'fenix_brasita',
  'lobo_glacial',
  'brote_espinoso',
  'halcon_voltio',
];
export const HERO_REVIVE_COST: ResourceCost = {
  bayas: 120,
  madera: 0,
  piedra: 40,
  polvo: 90,
};
export const PET_RESPAWN_TIME = 12; // seconds after pet falls if hero is alive

export function isHeroUnitKind(kind: UnitKind): boolean {
  return (
    kind === 'ignis' ||
    kind === 'nerida' ||
    kind === 'sylvan' ||
    kind === 'zephyr' ||
    kind === 'malakor' ||
    kind === 'vespera' ||
    kind === 'korgath'
  );
}

export function isPetUnitKind(kind: UnitKind): boolean {
  return (
    kind === 'fenix_brasita' ||
    kind === 'lobo_glacial' ||
    kind === 'brote_espinoso' ||
    kind === 'halcon_voltio' ||
    kind === 'cuervo_sombra' ||
    kind === 'sabueso_ceniza' ||
    kind === 'espectro_hielo'
  );
}

export interface UnitSpec {
  kind: UnitKind;
  name: string;
  majorName: string;
  rexName: string;
  omegaName: string;
  apexName: string;
  element: ElementType;
  elementLabel: string;
  role: string;
  trainedAt: 'bastion' | 'dojo' | 'santuario';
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
  eraRequired: EraLevel;
  bonusHint: string;
  isRanged?: boolean;
  isHero?: boolean;
  isPet?: boolean;
  heroAura?: 'attack' | 'heal' | 'speed';
  splashRadius?: number;
  slowDuration?: number;
  chainTargets?: number;
  healPower?: number;
  buildingMultiplier?: number;
}

export const UNIT_SPECS: Record<UnitKind, UnitSpec> = {
  bruto: {
    kind: 'bruto',
    name: 'Bruto',
    majorName: 'Bruto',
    rexName: 'Bruto',
    omegaName: 'Bruto',
    apexName: 'Bruto',
    element: 'worker',
    elementLabel: 'Obrero',
    role: 'Recolector y Constructor',
    trainedAt: 'bastion',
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
    bonusHint: 'Recolecta, construye y ataca en defensa (daño leve)',
  },
  draconis: {
    kind: 'draconis',
    name: 'Draconis',
    majorName: 'Draconis Major',
    rexName: 'Draconis Rex',
    omegaName: 'Draconis Omega',
    apexName: 'Draconis Apex',
    element: 'fire',
    elementLabel: 'Fuego',
    role: 'Infantería Cuerpo a Cuerpo',
    trainedAt: 'dojo',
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
    omegaName: 'Aquarius Omega',
    apexName: 'Aquarius Apex',
    element: 'water',
    elementLabel: 'Agua',
    role: 'Tirador a Distancia',
    trainedAt: 'dojo',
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
    isRanged: true,
  },
  botanicus: {
    kind: 'botanicus',
    name: 'Botanicus',
    majorName: 'Botanicus Major',
    rexName: 'Botanicus Rex',
    omegaName: 'Botanicus Omega',
    apexName: 'Botanicus Apex',
    element: 'plant',
    elementLabel: 'Planta',
    role: 'Tanque Guardián',
    trainedAt: 'dojo',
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
    isRanged: true,
  },
  sparklet: {
    kind: 'sparklet',
    name: 'Sparklet',
    majorName: 'Sparklet Major',
    rexName: 'Sparklet Rex',
    omegaName: 'Sparklet Omega',
    apexName: 'Sparklet Apex',
    element: 'lightning',
    elementLabel: 'Rayo',
    role: 'Explorador Veloz',
    trainedAt: 'dojo',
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
    isRanged: true,
  },
  pyroclast: {
    kind: 'pyroclast',
    name: 'Pyroclast',
    majorName: 'Pyroclast Major',
    rexName: 'Pyroclast Rex',
    omegaName: 'Pyroclast Omega',
    apexName: 'Pyroclast Apex',
    element: 'fire',
    elementLabel: 'Fuego',
    role: 'Artillero de Magma (Área)',
    trainedAt: 'dojo',
    cost: {bayas: 85, madera: 20, piedra: 30, polvo: 45},
    trainTime: 5.6,
    hp: 150,
    attack: 23,
    defense: 4,
    range: 210,
    speed: 96,
    attackCooldown: 1.65,
    vision: 300,
    radius: 19,
    spriteSize: 66,
    eraRequired: 2,
    bonusHint: 'Explosión de magma en área (+50% vs Planta)',
    isRanged: true,
    splashRadius: 72,
  },
  cryomancer: {
    kind: 'cryomancer',
    name: 'Cryomancer',
    majorName: 'Cryomancer Major',
    rexName: 'Cryomancer Rex',
    omegaName: 'Cryomancer Omega',
    apexName: 'Cryomancer Apex',
    element: 'water',
    elementLabel: 'Agua',
    role: 'Mago Glacial (Control)',
    trainedAt: 'santuario',
    cost: {bayas: 70, madera: 25, piedra: 0, polvo: 55},
    trainTime: 5.2,
    hp: 125,
    attack: 17,
    defense: 3,
    range: 225,
    speed: 108,
    attackCooldown: 1.35,
    vision: 315,
    radius: 17,
    spriteSize: 64,
    eraRequired: 2,
    bonusHint: 'Congela y ralentiza enemigos -40% (+50% vs Fuego)',
    isRanged: true,
    slowDuration: 2.8,
  },
  floramage: {
    kind: 'floramage',
    name: 'Floramage',
    majorName: 'Floramage Major',
    rexName: 'Floramage Rex',
    omegaName: 'Floramage Omega',
    apexName: 'Floramage Apex',
    element: 'plant',
    elementLabel: 'Planta',
    role: 'Druida Sanador (Soporte)',
    trainedAt: 'santuario',
    cost: {bayas: 95, madera: 45, piedra: 0, polvo: 60},
    trainTime: 5.5,
    hp: 155,
    attack: 11,
    defense: 4,
    range: 205,
    speed: 106,
    attackCooldown: 1.15,
    vision: 310,
    radius: 18,
    spriteSize: 64,
    eraRequired: 3,
    bonusHint: 'Cura aliados heridos automáticamente en combate',
    isRanged: true,
    healPower: 22,
  },
  voltstriker: {
    kind: 'voltstriker',
    name: 'Voltstriker',
    majorName: 'Voltstriker Major',
    rexName: 'Voltstriker Rex',
    omegaName: 'Voltstriker Omega',
    apexName: 'Voltstriker Apex',
    element: 'lightning',
    elementLabel: 'Rayo',
    role: 'Asesino Relámpago (Cadena)',
    trainedAt: 'santuario',
    cost: {bayas: 85, madera: 0, piedra: 25, polvo: 75},
    trainTime: 5.0,
    hp: 145,
    attack: 22,
    defense: 3,
    range: 175,
    speed: 158,
    attackCooldown: 0.95,
    vision: 360,
    radius: 17,
    spriteSize: 64,
    eraRequired: 3,
    bonusHint: 'Rayo en cadena que salta a 2 enemigos extra',
    isRanged: true,
    chainTargets: 2,
  },
  terralith: {
    kind: 'terralith',
    name: 'Terralith',
    majorName: 'Terralith',
    rexName: 'Terralith',
    omegaName: 'Terralith Omega',
    apexName: 'Terralith Apex',
    element: 'siege',
    elementLabel: 'Asedio',
    role: 'Coloso Demoledor (Era III)',
    trainedAt: 'dojo',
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
    isRanged: true,
    buildingMultiplier: 2.5,
  },
  aetherion: {
    kind: 'aetherion',
    name: 'Aetherion',
    majorName: 'Aetherion',
    rexName: 'Aetherion',
    omegaName: 'Aetherion Omega',
    apexName: 'Aetherion Apex',
    element: 'arcane',
    elementLabel: 'Arcano',
    role: 'Titán Elemental Supremo (Era V)',
    trainedAt: 'santuario',
    cost: {bayas: 200, madera: 90, piedra: 140, polvo: 190},
    trainTime: 9.0,
    hp: 620,
    attack: 48,
    defense: 12,
    range: 255,
    speed: 98,
    attackCooldown: 1.45,
    vision: 390,
    radius: 28,
    spriteSize: 82,
    eraRequired: 5,
    bonusHint: 'Titán con explosión arcana en área y +75% vs Edificios',
    isRanged: true,
    splashRadius: 95,
    buildingMultiplier: 1.75,
  },

  // --- PLAYER HEROES (4 selectable from Start screen) ---
  ignis: {
    kind: 'ignis',
    name: 'Ignis',
    majorName: 'Ignis, Campeón Ígneo',
    rexName: 'Ignis, Señor de la Llama',
    omegaName: 'Ignis Omega',
    apexName: 'Ignis Apex',
    element: 'fire',
    elementLabel: 'Héroe Fuego',
    role: 'Héroe Guerrero · Aura +12% ATQ',
    trainedAt: 'bastion',
    cost: HERO_REVIVE_COST,
    trainTime: 6.0,
    hp: 340,
    attack: 30,
    defense: 7,
    range: 56,
    speed: 132,
    attackCooldown: 0.95,
    vision: 350,
    radius: 22,
    spriteSize: 74,
    eraRequired: 1,
    bonusHint: 'Héroe: alto daño cuerpo a cuerpo + aura +12% ATQ cercano',
    isHero: true,
    heroAura: 'attack',
  },
  nerida: {
    kind: 'nerida',
    name: 'Nerida',
    majorName: 'Nerida, Maestra Glacial',
    rexName: 'Nerida, Guardiana de Mareas',
    omegaName: 'Nerida Omega',
    apexName: 'Nerida Apex',
    element: 'water',
    elementLabel: 'Héroe Agua',
    role: 'Héroe Maga · Control Glacial',
    trainedAt: 'bastion',
    cost: HERO_REVIVE_COST,
    trainTime: 6.0,
    hp: 290,
    attack: 26,
    defense: 5,
    range: 235,
    speed: 124,
    attackCooldown: 1.05,
    vision: 375,
    radius: 21,
    spriteSize: 72,
    eraRequired: 1,
    bonusHint: 'Héroe: orbes glaciales en área que ralentizan -40%',
    isRanged: true,
    isHero: true,
    splashRadius: 64,
    slowDuration: 3.0,
  },
  sylvan: {
    kind: 'sylvan',
    name: 'Sylvan',
    majorName: 'Sylvan, Guardián Verde',
    rexName: 'Sylvan, Warden Ancestral',
    omegaName: 'Sylvan Omega',
    apexName: 'Sylvan Apex',
    element: 'plant',
    elementLabel: 'Héroe Planta',
    role: 'Héroe Tanque · Aura Curativa',
    trainedAt: 'bastion',
    cost: HERO_REVIVE_COST,
    trainTime: 6.0,
    hp: 430,
    attack: 22,
    defense: 10,
    range: 125,
    speed: 112,
    attackCooldown: 1.15,
    vision: 345,
    radius: 23,
    spriteSize: 76,
    eraRequired: 1,
    bonusHint: 'Héroe: tanque ancestral con aura de curación a aliados',
    isRanged: true,
    isHero: true,
    heroAura: 'heal',
  },
  zephyr: {
    kind: 'zephyr',
    name: 'Zephyr',
    majorName: 'Zephyr, Filo Relámpago',
    rexName: 'Zephyr, Señor del Trueno',
    omegaName: 'Zephyr Omega',
    apexName: 'Zephyr Apex',
    element: 'lightning',
    elementLabel: 'Héroe Rayo',
    role: 'Héroe Asesino · Rayo en Cadena',
    trainedAt: 'bastion',
    cost: HERO_REVIVE_COST,
    trainTime: 6.0,
    hp: 280,
    attack: 27,
    defense: 5,
    range: 195,
    speed: 170,
    attackCooldown: 0.8,
    vision: 460,
    radius: 20,
    spriteSize: 72,
    eraRequired: 1,
    bonusHint: 'Héroe: veloz, gran visión y rayo en cadena (2 rebotes)',
    isRanged: true,
    isHero: true,
    heroAura: 'speed',
    chainTargets: 2,
  },

  // --- PLAYER COMPANION PETS (4 selectable from Start screen) ---
  fenix_brasita: {
    kind: 'fenix_brasita',
    name: 'Fénix Brasita',
    majorName: 'Fénix Brasita',
    rexName: 'Fénix Solar',
    omegaName: 'Fénix Omega',
    apexName: 'Fénix Apex',
    element: 'fire',
    elementLabel: 'Mascota Fuego',
    role: 'Mascota · Fuego Explosivo',
    trainedAt: 'bastion',
    cost: {bayas: 0, madera: 0, piedra: 0, polvo: 0},
    trainTime: 1,
    hp: 160,
    attack: 15,
    defense: 3,
    range: 185,
    speed: 156,
    attackCooldown: 1.35,
    vision: 300,
    radius: 14,
    spriteSize: 50,
    eraRequired: 1,
    bonusHint: 'Mascota: acompaña al Héroe y dispara bolas de fuego en área',
    isRanged: true,
    isPet: true,
    splashRadius: 62,
  },
  lobo_glacial: {
    kind: 'lobo_glacial',
    name: 'Lobo Glacial',
    majorName: 'Lobo Glacial',
    rexName: 'Lobo Alfa',
    omegaName: 'Lobo Omega',
    apexName: 'Lobo Apex',
    element: 'water',
    elementLabel: 'Mascota Hielo',
    role: 'Mascota · Mordisco Congelante',
    trainedAt: 'bastion',
    cost: {bayas: 0, madera: 0, piedra: 0, polvo: 0},
    trainTime: 1,
    hp: 195,
    attack: 16,
    defense: 4,
    range: 48,
    speed: 168,
    attackCooldown: 0.9,
    vision: 290,
    radius: 15,
    spriteSize: 50,
    eraRequired: 1,
    bonusHint: 'Mascota: muerde rápido y congela enemigos (-40% velocidad)',
    isPet: true,
    slowDuration: 2.6,
  },
  brote_espinoso: {
    kind: 'brote_espinoso',
    name: 'Brote Espinoso',
    majorName: 'Brote Espinoso',
    rexName: 'Brote Guardián',
    omegaName: 'Brote Omega',
    apexName: 'Brote Apex',
    element: 'plant',
    elementLabel: 'Mascota Planta',
    role: 'Mascota · Espinas y Curación',
    trainedAt: 'bastion',
    cost: {bayas: 0, madera: 0, piedra: 0, polvo: 0},
    trainTime: 1,
    hp: 185,
    attack: 13,
    defense: 5,
    range: 155,
    speed: 148,
    attackCooldown: 1.15,
    vision: 280,
    radius: 14,
    spriteSize: 50,
    eraRequired: 1,
    bonusHint: 'Mascota: cura al Héroe herido y dispara espinas',
    isRanged: true,
    isPet: true,
    healPower: 16,
  },
  halcon_voltio: {
    kind: 'halcon_voltio',
    name: 'Halcón Voltio',
    majorName: 'Halcón Voltio',
    rexName: 'Halcón Tormenta',
    omegaName: 'Halcón Omega',
    apexName: 'Halcón Apex',
    element: 'lightning',
    elementLabel: 'Mascota Rayo',
    role: 'Mascota · Rayos en Cadena',
    trainedAt: 'bastion',
    cost: {bayas: 0, madera: 0, piedra: 0, polvo: 0},
    trainTime: 1,
    hp: 150,
    attack: 14,
    defense: 3,
    range: 205,
    speed: 182,
    attackCooldown: 0.92,
    vision: 380,
    radius: 14,
    spriteSize: 50,
    eraRequired: 1,
    bonusHint: 'Mascota: descargas rápidas en cadena (salta a 1 enemigo extra)',
    isRanged: true,
    isPet: true,
    chainTargets: 1,
  },

  // --- EXCLUSIVE AI ENEMY HEROES (Legión del Eclipse) ---
  malakor: {
    kind: 'malakor',
    name: 'Malakor del Eclipse',
    majorName: 'Malakor del Eclipse',
    rexName: 'Malakor Supremo',
    omegaName: 'Malakor Omega',
    apexName: 'Malakor Apex',
    element: 'arcane',
    elementLabel: 'Jefe Eclipse',
    role: 'Héroe IA · Señor Sombrío',
    trainedAt: 'bastion',
    cost: HERO_REVIVE_COST,
    trainTime: 7.0,
    hp: 360,
    attack: 30,
    defense: 7,
    range: 64,
    speed: 128,
    attackCooldown: 1.0,
    vision: 360,
    radius: 23,
    spriteSize: 76,
    eraRequired: 1,
    bonusHint: 'Jefe de la Legión del Eclipse: aura oscura +12% ATQ',
    isHero: true,
    heroAura: 'attack',
  },
  vespera: {
    kind: 'vespera',
    name: 'Vespera Ceniza',
    majorName: 'Vespera Ceniza',
    rexName: 'Vespera Infernal',
    omegaName: 'Vespera Omega',
    apexName: 'Vespera Apex',
    element: 'fire',
    elementLabel: 'Jefe Eclipse',
    role: 'Héroe IA · Bruja de Ceniza',
    trainedAt: 'bastion',
    cost: HERO_REVIVE_COST,
    trainTime: 7.0,
    hp: 310,
    attack: 27,
    defense: 6,
    range: 225,
    speed: 120,
    attackCooldown: 1.25,
    vision: 360,
    radius: 21,
    spriteSize: 74,
    eraRequired: 1,
    bonusHint: 'Jefe de la Legión del Eclipse: hechizos explosivos en área',
    isRanged: true,
    isHero: true,
    splashRadius: 72,
  },
  korgath: {
    kind: 'korgath',
    name: 'Korgath Abisal',
    majorName: 'Korgath Abisal',
    rexName: 'Korgath Titán',
    omegaName: 'Korgath Omega',
    apexName: 'Korgath Apex',
    element: 'siege',
    elementLabel: 'Jefe Eclipse',
    role: 'Héroe IA · Coloso Abisal',
    trainedAt: 'bastion',
    cost: HERO_REVIVE_COST,
    trainTime: 7.0,
    hp: 450,
    attack: 29,
    defense: 9,
    range: 145,
    speed: 102,
    attackCooldown: 1.35,
    vision: 340,
    radius: 24,
    spriteSize: 78,
    eraRequired: 1,
    bonusHint: 'Jefe de la Legión del Eclipse: +75% daño vs Edificios',
    isRanged: true,
    isHero: true,
    buildingMultiplier: 1.75,
  },

  // --- EXCLUSIVE AI ENEMY PETS (Legión del Eclipse) ---
  cuervo_sombra: {
    kind: 'cuervo_sombra',
    name: 'Cuervo Sombrío',
    majorName: 'Cuervo Sombrío',
    rexName: 'Cuervo Sombrío',
    omegaName: 'Cuervo Omega',
    apexName: 'Cuervo Apex',
    element: 'arcane',
    elementLabel: 'Mascota Eclipse',
    role: 'Mascota IA · Rayo Sombrío',
    trainedAt: 'bastion',
    cost: {bayas: 0, madera: 0, piedra: 0, polvo: 0},
    trainTime: 1,
    hp: 155,
    attack: 14,
    defense: 3,
    range: 195,
    speed: 174,
    attackCooldown: 1.0,
    vision: 350,
    radius: 14,
    spriteSize: 50,
    eraRequired: 1,
    bonusHint: 'Mascota sombría: ataques en cadena contra objetivos cercanos',
    isRanged: true,
    isPet: true,
    chainTargets: 1,
  },
  sabueso_ceniza: {
    kind: 'sabueso_ceniza',
    name: 'Sabueso de Ceniza',
    majorName: 'Sabueso de Ceniza',
    rexName: 'Sabueso de Ceniza',
    omegaName: 'Sabueso Omega',
    apexName: 'Sabueso Apex',
    element: 'fire',
    elementLabel: 'Mascota Eclipse',
    role: 'Mascota IA · Furia Ígnea',
    trainedAt: 'bastion',
    cost: {bayas: 0, madera: 0, piedra: 0, polvo: 0},
    trainTime: 1,
    hp: 185,
    attack: 16,
    defense: 4,
    range: 52,
    speed: 166,
    attackCooldown: 0.92,
    vision: 300,
    radius: 15,
    spriteSize: 50,
    eraRequired: 1,
    bonusHint: 'Mascota sombría: asalto rápido de fuego',
    isPet: true,
  },
  espectro_hielo: {
    kind: 'espectro_hielo',
    name: 'Espectro Helado',
    majorName: 'Espectro Helado',
    rexName: 'Espectro Helado',
    omegaName: 'Espectro Omega',
    apexName: 'Espectro Apex',
    element: 'water',
    elementLabel: 'Mascota Eclipse',
    role: 'Mascota IA · Escarcha Abisal',
    trainedAt: 'bastion',
    cost: {bayas: 0, madera: 0, piedra: 0, polvo: 0},
    trainTime: 1,
    hp: 165,
    attack: 14,
    defense: 3,
    range: 180,
    speed: 154,
    attackCooldown: 1.2,
    vision: 310,
    radius: 14,
    spriteSize: 50,
    eraRequired: 1,
    bonusHint: 'Mascota sombría: ralentiza enemigos -40%',
    isRanged: true,
    isPet: true,
    slowDuration: 2.5,
  },

  // --- EXCLUSIVE AI ENEMY TROOPS (Legión del Eclipse) ---
  imp_sombrio: {
    kind: 'imp_sombrio',
    name: 'Diablillo Sombrío',
    majorName: 'Diablillo Mayor',
    rexName: 'Diablillo Rex',
    omegaName: 'Diablillo Omega',
    apexName: 'Diablillo Apex',
    element: 'fire',
    elementLabel: 'Eclipse Fuego',
    role: 'Legión del Eclipse · Hostigador Veloz',
    trainedAt: 'dojo',
    cost: {bayas: 55, madera: 0, piedra: 0, polvo: 15},
    trainTime: 3.6,
    hp: 105,
    attack: 16,
    defense: 2,
    range: 46,
    speed: 148,
    attackCooldown: 0.85,
    vision: 270,
    radius: 16,
    spriteSize: 58,
    eraRequired: 1,
    bonusHint: 'Tropa exclusiva IA: rápido y agresivo en manada (+50% vs Planta)',
  },
  acechador_abismo: {
    kind: 'acechador_abismo',
    name: 'Acechador Abisal',
    majorName: 'Acechador Mayor',
    rexName: 'Acechador Rex',
    omegaName: 'Acechador Omega',
    apexName: 'Acechador Apex',
    element: 'water',
    elementLabel: 'Eclipse Sombra',
    role: 'Legión del Eclipse · Francotirador',
    trainedAt: 'dojo',
    cost: {bayas: 70, madera: 20, piedra: 0, polvo: 35},
    trainTime: 4.8,
    hp: 120,
    attack: 19,
    defense: 2,
    range: 225,
    speed: 118,
    attackCooldown: 1.25,
    vision: 325,
    radius: 17,
    spriteSize: 64,
    eraRequired: 2,
    bonusHint: 'Tropa exclusiva IA: disparos oscuros de largo alcance que ralentizan',
    isRanged: true,
    slowDuration: 1.8,
  },
  caballero_eclipse: {
    kind: 'caballero_eclipse',
    name: 'Caballero del Eclipse',
    majorName: 'Caballero Mayor',
    rexName: 'Caballero Rex',
    omegaName: 'Caballero Omega',
    apexName: 'Caballero Apex',
    element: 'arcane',
    elementLabel: 'Eclipse Élite',
    role: 'Legión del Eclipse · Guardia Blindado',
    trainedAt: 'santuario',
    cost: {bayas: 115, madera: 30, piedra: 55, polvo: 75},
    trainTime: 5.8,
    hp: 265,
    attack: 28,
    defense: 8,
    range: 54,
    speed: 112,
    attackCooldown: 1.1,
    vision: 300,
    radius: 21,
    spriteSize: 70,
    eraRequired: 3,
    bonusHint: 'Tropa exclusiva IA: guerrero carmesí blindado con alta resistencia',
  },
};

export interface BuildingSpec {
  kind: BuildingKind;
  name: string;
  shortName: string;
  description: string;
  cost: ResourceCost;
  maxHp: number;
  radius: number;
  vision: number;
  eraRequired: EraLevel;
  attackRange?: number;
  attackDamage?: number;
  attackCooldown?: number;
  splashRadius?: number;
  popBonus?: number;
  isDropoff?: boolean;
  passiveIncome?: Partial<ResourceCost>;
}

export const BUILDING_SPECS: Record<BuildingKind, BuildingSpec> = {
  bastion: {
    kind: 'bastion',
    name: 'Bastión Principal',
    shortName: 'Bastión',
    description: 'Entrena Brutos, cura aliados cercanos y avanza de Era.',
    cost: {bayas: 0, madera: 0, piedra: 0, polvo: 0},
    maxHp: 1200,
    radius: 64,
    vision: 410,
    eraRequired: 1,
    isDropoff: true,
  },
  refugio: {
    kind: 'refugio',
    name: 'Refugio',
    shortName: 'Refugio',
    description: 'Aumenta el límite de población en +5.',
    cost: {bayas: 0, madera: 65, piedra: 0, polvo: 0},
    maxHp: 360,
    radius: 38,
    vision: 240,
    eraRequired: 1,
    popBonus: 5,
  },
  almacen: {
    kind: 'almacen',
    name: 'Almacén Elemental',
    shortName: 'Almacén',
    description: 'Punto de entrega cercano para Brutos y genera +1.5/s Bayas y Madera.',
    cost: {bayas: 0, madera: 95, piedra: 25, polvo: 0},
    maxHp: 460,
    radius: 40,
    vision: 260,
    eraRequired: 1,
    isDropoff: true,
    passiveIncome: {bayas: 1.5, madera: 1.5},
  },
  dojo: {
    kind: 'dojo',
    name: 'Dojo Elemental',
    shortName: 'Dojo',
    description: 'Entrena infantería elemental, Pyroclast y coloso Terralith.',
    cost: {bayas: 0, madera: 120, piedra: 35, polvo: 0},
    maxHp: 640,
    radius: 52,
    vision: 290,
    eraRequired: 1,
  },
  muralla: {
    kind: 'muralla',
    name: 'Muralla Rúnica',
    shortName: 'Muralla',
    description: 'Bastión defensivo de alta resistencia (950 PV) para frenar oleadas.',
    cost: {bayas: 0, madera: 20, piedra: 55, polvo: 0},
    maxHp: 950,
    radius: 30,
    vision: 190,
    eraRequired: 2,
  },
  santuario: {
    kind: 'santuario',
    name: 'Santuario Arcano',
    shortName: 'Santuario',
    description: 'Entrena Cryomancer, Floramage, Voltstriker y el Titán Aetherion.',
    cost: {bayas: 0, madera: 140, piedra: 90, polvo: 80},
    maxHp: 680,
    radius: 48,
    vision: 330,
    eraRequired: 2,
  },
  laboratorio: {
    kind: 'laboratorio',
    name: 'Laboratorio Académico',
    shortName: 'Lab',
    description: 'Investiga tecnologías y evoluciones Major, Rex, Omega y Apex.',
    cost: {bayas: 0, madera: 130, piedra: 80, polvo: 50},
    maxHp: 560,
    radius: 44,
    vision: 280,
    eraRequired: 2,
  },
  torre: {
    kind: 'torre',
    name: 'Torre Energética',
    shortName: 'Torre',
    description: 'Dispara rayos eléctricos rápidos a enemigos cercanos.',
    cost: {bayas: 0, madera: 75, piedra: 90, polvo: 35},
    maxHp: 520,
    radius: 30,
    vision: 355,
    eraRequired: 2,
    attackRange: 305,
    attackDamage: 24,
    attackCooldown: 1.05,
  },
  torre_infernal: {
    kind: 'torre_infernal',
    name: 'Torre Infernal',
    shortName: 'T. Infernal',
    description: 'Cañón de magma de largo alcance con daño explosivo en área.',
    cost: {bayas: 0, madera: 110, piedra: 140, polvo: 95},
    maxHp: 740,
    radius: 34,
    vision: 410,
    eraRequired: 4,
    attackRange: 365,
    attackDamage: 38,
    attackCooldown: 1.75,
    splashRadius: 82,
  },
  obelisco: {
    kind: 'obelisco',
    name: 'Obelisco Solar',
    shortName: 'Obelisco',
    description: 'Maravilla: genera +4/s Polvo y Piedra, revela gran área y da +15% ATQ global.',
    cost: {bayas: 120, madera: 220, piedra: 260, polvo: 240},
    maxHp: 1400,
    radius: 48,
    vision: 540,
    eraRequired: 5,
    passiveIncome: {piedra: 4.0, polvo: 4.0},
  },
};

export interface EraSpec {
  era: EraLevel;
  roman: string;
  name: string;
  cost: ResourceCost;
  unlockSummary: string;
}

export const ERA_SPECS: Record<EraLevel, EraSpec> = {
  1: {
    era: 1,
    roman: 'I',
    name: 'Pueblo Inicial',
    cost: {bayas: 0, madera: 0, piedra: 0, polvo: 0},
    unlockSummary: 'Refugio, Almacén, Dojo y criaturas base',
  },
  2: {
    era: 2,
    roman: 'II',
    name: 'Era de los Desafíos',
    cost: {bayas: 240, madera: 0, piedra: 0, polvo: 160},
    unlockSummary: 'Laboratorio, Santuario, Muralla, Torre, Pyroclast, Cryomancer y Major',
  },
  3: {
    era: 3,
    roman: 'III',
    name: 'Gran Torneo',
    cost: {bayas: 380, madera: 0, piedra: 180, polvo: 280},
    unlockSummary: 'Evolución Rex, Floramage, Voltstriker y Coloso Terralith',
  },
  4: {
    era: 4,
    roman: 'IV',
    name: 'Era de los Titanes',
    cost: {bayas: 520, madera: 260, piedra: 300, polvo: 420},
    unlockSummary: 'Evolución Omega, Torre Infernal y mejoras de combate II',
  },
  5: {
    era: 5,
    roman: 'V',
    name: 'Ascensión Elemental',
    cost: {bayas: 750, madera: 350, piedra: 450, polvo: 650},
    unlockSummary: 'Evolución Apex suprema, Obelisco Solar y Titán Aetherion',
  },
};

export interface UpgradeSpec {
  id: UpgradeId;
  name: string;
  shortLabel: string;
  description: string;
  cost: ResourceCost;
  eraRequired: EraLevel;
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
  attack_up_2: {
    id: 'attack_up_2',
    name: 'Furia Elemental II',
    shortLabel: '+25% ATQ II',
    description: '+25% ataque adicional a todas tus criaturas.',
    cost: {bayas: 180, madera: 0, piedra: 100, polvo: 190},
    eraRequired: 4,
    requires: 'attack_up',
  },
  defense_up: {
    id: 'defense_up',
    name: 'Coraza Rúnica',
    shortLabel: '+20% DEF',
    description: '+20% defensa y resistencia a tus criaturas.',
    cost: {bayas: 0, madera: 90, piedra: 60, polvo: 80},
    eraRequired: 2,
  },
  defense_up_2: {
    id: 'defense_up_2',
    name: 'Égida Titánica II',
    shortLabel: '+25% DEF II',
    description: '+25% defensa y +15% PV máximos a tus criaturas.',
    cost: {bayas: 0, madera: 170, piedra: 160, polvo: 160},
    eraRequired: 4,
    requires: 'defense_up',
  },
  gather_up: {
    id: 'gather_up',
    name: 'Ritmo Obrero',
    shortLabel: '+25% REC',
    description: '+25% velocidad de recolección y construcción.',
    cost: {bayas: 75, madera: 75, piedra: 0, polvo: 0},
    eraRequired: 2,
  },
  swift_march: {
    id: 'swift_march',
    name: 'Vientos de Guerra',
    shortLabel: '+18% VEL',
    description: '+18% velocidad de movimiento y entrenamiento más rápido.',
    cost: {bayas: 120, madera: 80, piedra: 0, polvo: 110},
    eraRequired: 3,
  },
  fortify_walls: {
    id: 'fortify_walls',
    name: 'Arquitectura Rúnica',
    shortLabel: '+35% ESTRUCT',
    description: '+35% PV a todos tus edificios y +25% daño en torres.',
    cost: {bayas: 0, madera: 130, piedra: 150, polvo: 90},
    eraRequired: 3,
  },
  evo_major: {
    id: 'evo_major',
    name: 'Evolución Major',
    shortLabel: 'EVO MAJOR',
    description: 'Evoluciona tus criaturas elementales a forma Major (+35% PV, +30% ATQ).',
    cost: {bayas: 150, madera: 0, piedra: 0, polvo: 140},
    eraRequired: 2,
  },
  evo_rex: {
    id: 'evo_rex',
    name: 'Evolución Rex',
    shortLabel: 'EVO REX',
    description: 'Forma Rex (+75% PV, +65% ATQ) con nuevos sprites evolucionados.',
    cost: {bayas: 220, madera: 0, piedra: 60, polvo: 220},
    eraRequired: 3,
    requires: 'evo_major',
  },
  evo_omega: {
    id: 'evo_omega',
    name: 'Evolución Omega',
    shortLabel: 'EVO OMEGA',
    description: 'Forma Omega (+125% PV, +110% ATQ) con aura arcana para todo el ejército.',
    cost: {bayas: 320, madera: 120, piedra: 140, polvo: 340},
    eraRequired: 4,
    requires: 'evo_rex',
  },
  evo_apex: {
    id: 'evo_apex',
    name: 'Evolución Apex',
    shortLabel: 'EVO APEX',
    description: 'Ascensión final Apex (+185% PV, +160% ATQ) con corona de energía suprema.',
    cost: {bayas: 460, madera: 180, piedra: 220, polvo: 520},
    eraRequired: 5,
    requires: 'evo_omega',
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
