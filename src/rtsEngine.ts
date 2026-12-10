import {
  BASTION_HEAL_RADIUS,
  BASTION_HEAL_RATE,
  BIOME_PALETTES,
  BiomeId,
  BUILDING_CONSTRUCTION_RATE,
  BUILDING_SPECS,
  BuildingKind,
  ElementType,
  EnemyHeroId,
  EnemyPetId,
  ERA_SPECS,
  EraLevel,
  Faction,
  FOG_CELL_SIZE,
  getConfig,
  getLevelSpec,
  HERO_REVIVE_COST,
  HeroId,
  isHeroUnitKind,
  isPetUnitKind,
  MAP_TYPE_SPECS,
  MapTypeId,
  PET_RESPAWN_TIME,
  PetId,
  RESOURCE_LABELS,
  ResourceCost,
  ResourceType,
  THEME,
  UNIT_SPECS,
  UnitKind,
  UPGRADE_SPECS,
  UpgradeId,
  WORKER_CARRY_CAPACITY,
  WORKER_GATHER_DURATION,
} from './constants';
import {
  drawProceduralBuilding,
  drawProceduralUnit,
  isProceduralUnitKind,
} from './ProceduralPixelArt';
import {
  drawProjectedSilhouetteShadow,
  drawStaticSpriteShadow,
} from './ShadowRenderer';
import {renderDetailedTerrainCanvas} from './TerrainRenderer';
import {
  FloatingText,
  RTSBuilding,
  RTSUnit,
  RTSWorld,
  HudSnapshot,
  Particle,
  Projectile,
  ResourceNode,
  SelectionSummary,
} from './rtsTypes';
import {SpriteActionConfig, SpriteRenderer} from './SpriteRenderer';
import {clamp, drawAsset, gameAudio} from './utils/helper';
import {createWorldPools} from './systems/objectPools';
import {ViewportCuller, perfTelemetry} from './systems/perfEngine';
import {
  HIT_STOP_PRESETS,
  addScreenTrauma,
  consumeHitStop,
  createVfxState,
  drawContactShadow,
  emitElementalImpact,
  emitProjectileTrail,
  emitReactionVfx,
  formatDamagePopup,
  getUnitJuiceTransform,
  renderBattlefieldAtmosphere,
  renderProjectileWithTrail,
  renderVfxLayer,
  resetVfxState,
  spawnLightningBolt,
  spawnShockwaveRing,
  triggerHitStop,
  updateScreenShake,
  updateVfx,
} from './systems/vfxJuice';
import {sfxEngine} from './systems/audioSfx';
import {
  REACTION_CATALOG,
  applyElementalHit,
  clearElementalStatuses,
  createElementalStatusState,
  getArmorShredMultiplier,
  getPrimedElement,
  isStunned,
  removeEntityStatus,
  tickElementalStatuses,
} from './systems/elementalReactions';
import {
  createWaveEventState,
  renderTelegraphs,
  spawnTelegraph,
  tickTelegraphs,
  updateWaveEvents,
} from './systems/waveEvents';
import {
  createMatchStats,
  getTopReaction,
  recordDamage,
  recordEliteKill,
  recordReaction,
} from './systems/playerProfile';
import {
  HeroBuildConfig,
  computeHeroStats,
  getHeroAttackCooldownMult,
  sanitizeHeroBuild,
} from './systems/heroCustomization';

// Lightweight per-projectile reactionPowerMult lookup (avoids mutating pooled Projectile schema)
const projectileReactionMult = new Map<string, number>();

// ============================================================================
// PERF ENGINE SCRATCH BUFFERS (ZERO PER-FRAME ALLOCATIONS)
// ============================================================================

const isParticleExpired = (p: Particle): boolean => p.life <= 0;
const isFloatingTextExpired = (t: FloatingText): boolean => t.life <= 0;
const isProjectileExpired = (p: Projectile): boolean => p.life <= 0;

const battlefieldCuller = new ViewportCuller();
const scratchAliveUnitIds = new Set<string>();
const scratchSelectedUnitIds = new Set<string>();

type RenderEntryKind = 0 | 1 | 2; // 0 = resource, 1 = building, 2 = unit
interface RenderEntry {
  y: number;
  kind: RenderEntryKind;
  resource: ResourceNode | null;
  building: RTSBuilding | null;
  unit: RTSUnit | null;
  selected: boolean;
  stunned: boolean;
}

const scratchDrawPool: RenderEntry[] = [];
const scratchDrawList: RenderEntry[] = [];

function compareRenderEntryY(a: RenderEntry, b: RenderEntry): number {
  return a.y - b.y;
}

function acquireRenderEntry(index: number): RenderEntry {
  let entry = scratchDrawPool[index];
  if (!entry) {
    entry = {
      y: 0,
      kind: 0,
      resource: null,
      building: null,
      unit: null,
      selected: false,
      stunned: false,
    };
    scratchDrawPool[index] = entry;
  }
  return entry;
}

const fogGridVersionMap = new WeakMap<Uint8Array, number>();
const fogCanvasCacheMap = new WeakMap<
  HTMLCanvasElement,
  {grid: Uint8Array; version: number; cols: number; rows: number}
>();

let activeParticleWorld: RTSWorld | null = null;
const boundSpawnPooledParticle = (p: Particle): void => {
  if (activeParticleWorld) {
    spawnPooledParticle(activeParticleWorld, p);
  }
};

function bindParticleSpawner(world: RTSWorld): (p: Particle) => void {
  activeParticleWorld = world;
  return boundSpawnPooledParticle;
}

/**
 * Cleanly releases all pooled world entities (particles, projectiles, floating texts)
 * and clears transient VFX/status buffers on match reset or teardown.
 */
export function releaseWorldResources(world: RTSWorld): void {
  for (let i = 0; i < world.projectiles.length; i++) {
    projectileReactionMult.delete(world.projectiles[i].id);
  }
  world.pools.releaseAll({
    particles: world.particles,
    projectiles: world.projectiles,
    floatingTexts: world.floatingTexts,
  });
  resetVfxState(world.vfx);
  clearElementalStatuses(world.elementalStatus);
  if (activeParticleWorld === world) {
    activeParticleWorld = null;
  }
}

// ============================================================================
// ASSETS MANIFEST & SPRITE RENDERERS
// ============================================================================

export const ASSETS_MANIFEST: Record<string, string> = {
  // Static buildings & resources & siege unit
  bastion_principal: 'assets/images/bastion_principal.png',
  refugio_house: 'assets/images/refugio_house.png',
  almacen_elemental: 'assets/images/almacen_elemental.png',
  dojo_elemental: 'assets/images/dojo_elemental.png',
  muralla_runica: 'assets/images/muralla_runica.png',
  santuario_arcano: 'assets/images/santuario_arcano.png',
  laboratorio_academico: 'assets/images/laboratorio_academico.png',
  torre_energetica: 'assets/images/torre_energetica.png',
  torre_infernal: 'assets/images/torre_infernal.png',
  obelisco_solar: 'assets/images/obelisco_solar.png',
  berry_bush: 'assets/images/berry_bush.png',
  exotic_tree: 'assets/images/exotic_tree.png',
  stone_quarry: 'assets/images/stone_quarry.png',
  stardust_vein: 'assets/images/stardust_vein.png',
  terralith_siege: 'assets/images/terralith_siege.png',
  // Expanded detailed pixel-art troops
  pyroclast: 'assets/images/pyroclast.png',
  cryomancer: 'assets/images/cryomancer.png',
  floramage: 'assets/images/floramage.png',
  voltstriker: 'assets/images/voltstriker.png',
  aetherion: 'assets/images/aetherion.png',
  // Selectable Player Heroes & Companion Pets
  hero_ignis: 'assets/images/hero_ignis.png',
  hero_nerida: 'assets/images/hero_nerida.png',
  hero_sylvan: 'assets/images/hero_sylvan.png',
  hero_zephyr: 'assets/images/hero_zephyr.png',
  pet_fenix_brasita: 'assets/images/pet_fenix_brasita.png',
  pet_lobo_glacial: 'assets/images/pet_lobo_glacial.png',
  pet_brote_espinoso: 'assets/images/pet_brote_espinoso.png',
  pet_halcon_voltio: 'assets/images/pet_halcon_voltio.png',
  // Legión del Eclipse (AI exclusive bosses, pets & troops)
  enemy_malakor: 'assets/images/enemy_malakor.png',
  enemy_vespera: 'assets/images/enemy_vespera.png',
  enemy_korgath: 'assets/images/enemy_korgath.png',
  enemy_cuervo_sombra: 'assets/images/enemy_cuervo_sombra.png',
  enemy_sabueso_ceniza: 'assets/images/enemy_sabueso_ceniza.png',
  enemy_espectro_hielo: 'assets/images/enemy_espectro_hielo.png',
  enemy_imp_sombrio: 'assets/images/enemy_imp_sombrio.png',
  enemy_acechador_abismo: 'assets/images/enemy_acechador_abismo.png',
  enemy_caballero_eclipse: 'assets/images/enemy_caballero_eclipse.png',
  // Animated spritesheets (8192x512 -> 16 frames of 512x512)
  bruto_worker_idle: 'assets/images/bruto_worker_idle.png',
  bruto_worker_walk: 'assets/images/bruto_worker_walk.png',
  bruto_worker_attack: 'assets/images/bruto_worker_attack.png',
  draconis_unit_idle: 'assets/images/draconis_unit_idle.png',
  draconis_unit_run: 'assets/images/draconis_unit_run.png',
  draconis_unit_sword_attack: 'assets/images/draconis_unit_sword_attack.png',
  draconis_rex_idle: 'assets/images/draconis_rex_idle.png',
  draconis_rex_run: 'assets/images/draconis_rex_run.png',
  draconis_rex_sword_attack: 'assets/images/draconis_rex_sword_attack.png',
  aquarius_unit_idle: 'assets/images/aquarius_unit_idle.png',
  aquarius_unit_walk: 'assets/images/aquarius_unit_walk.png',
  aquarius_unit_shoot: 'assets/images/aquarius_unit_shoot.png',
  aquarius_rex_idle: 'assets/images/aquarius_rex_idle.png',
  aquarius_rex_walk: 'assets/images/aquarius_rex_walk.png',
  aquarius_rex_shoot: 'assets/images/aquarius_rex_shoot.png',
  botanicus_unit_idle: 'assets/images/botanicus_unit_idle.png',
  botanicus_unit_walk: 'assets/images/botanicus_unit_walk.png',
  botanicus_unit_attack: 'assets/images/botanicus_unit_attack.png',
  botanicus_rex_idle: 'assets/images/botanicus_rex_idle.png',
  botanicus_rex_walk: 'assets/images/botanicus_rex_walk.png',
  botanicus_rex_attack: 'assets/images/botanicus_rex_attack.png',
  sparklet_scout_quad_idle: 'assets/images/sparklet_scout_quad_idle.png',
  sparklet_scout_quad_running: 'assets/images/sparklet_scout_quad_running.png',
};

export function createSpriteRenderers(): Record<string, SpriteRenderer> {
  const f = getConfig('assetUnitFrameSize');
  const make = (
    idleUrl: string,
    moveUrl: string,
    atkUrl: string,
    moveFps = 10,
    atkFps = 16,
  ): SpriteRenderer => {
    const cfg: Record<string, SpriteActionConfig> = {
      idle: {
        imageUrl: idleUrl,
        totalFrames: 16,
        frameWidth: f,
        frameHeight: f,
        fps: 8,
        loop: true,
      },
      move: {
        imageUrl: moveUrl,
        totalFrames: 16,
        frameWidth: f,
        frameHeight: f,
        fps: moveFps,
        loop: true,
      },
      attack: {
        imageUrl: atkUrl,
        totalFrames: 16,
        frameWidth: f,
        frameHeight: f,
        fps: atkFps,
        loop: true,
      },
    };
    return new SpriteRenderer(cfg);
  };

  return {
    bruto: make(
      'bruto_worker_idle',
      'bruto_worker_walk',
      'bruto_worker_attack',
      9,
      16,
    ),
    draconis: make(
      'draconis_unit_idle',
      'draconis_unit_run',
      'draconis_unit_sword_attack',
      15,
      16,
    ),
    draconis_rex: make(
      'draconis_rex_idle',
      'draconis_rex_run',
      'draconis_rex_sword_attack',
      15,
      16,
    ),
    aquarius: make(
      'aquarius_unit_idle',
      'aquarius_unit_walk',
      'aquarius_unit_shoot',
      10,
      16,
    ),
    aquarius_rex: make(
      'aquarius_rex_idle',
      'aquarius_rex_walk',
      'aquarius_rex_shoot',
      10,
      16,
    ),
    botanicus: make(
      'botanicus_unit_idle',
      'botanicus_unit_walk',
      'botanicus_unit_attack',
      9,
      15,
    ),
    botanicus_rex: make(
      'botanicus_rex_idle',
      'botanicus_rex_walk',
      'botanicus_rex_attack',
      9,
      15,
    ),
    sparklet: make(
      'sparklet_scout_quad_idle',
      'sparklet_scout_quad_running',
      'sparklet_scout_quad_running',
      16,
      18,
    ),
  };
}

// ============================================================================
// UTILITY HELPERS
// ============================================================================

export function canAfford(res: ResourceCost, cost: ResourceCost): boolean {
  return (
    res.bayas >= cost.bayas &&
    res.madera >= cost.madera &&
    res.piedra >= cost.piedra &&
    res.polvo >= cost.polvo
  );
}

export function spendResources(res: ResourceCost, cost: ResourceCost): void {
  res.bayas -= cost.bayas;
  res.madera -= cost.madera;
  res.piedra -= cost.piedra;
  res.polvo -= cost.polvo;
}

export function getFactionPop(
  world: RTSWorld,
  faction: Faction,
): {pop: number; maxPop: number} {
  let pop = 0;
  for (const u of world.units) {
    if (u.faction === faction && !isPetUnitKind(u.kind)) pop++;
  }
  for (const b of world.buildings) {
    if (b.faction === faction && !b.underConstruction) {
      pop += b.queue.length;
    }
  }
  let maxPop = getConfig('basePopulationCap');
  for (const b of world.buildings) {
    if (b.faction === faction && !b.underConstruction && b.kind === 'refugio') {
      maxPop += getConfig('refugioPopBonus');
    }
  }
  return {pop, maxPop: Math.min(getConfig('maxPopulationCap'), maxPop)};
}

export function getElementalMultiplier(
  attacker: ElementType,
  defender: ElementType,
  isTargetBuilding: boolean,
  customBuildingMult?: number,
): {mult: number; label: string | null} {
  if (isTargetBuilding) {
    if (customBuildingMult && customBuildingMult > 1) {
      const pct = Math.round((customBuildingMult - 1) * 100);
      return {
        mult: customBuildingMult,
        label: attacker === 'siege' ? `ASEDIO +${pct}%!` : `TITÁN +${pct}%!`,
      };
    }
    if (attacker === 'siege') {
      return {
        mult: getConfig('siegeBuildingMultiplier'),
        label: 'ASEDIO +150%!',
      };
    }
  }
  const bonus = getConfig('elementalBonusMultiplier');
  if (
    (attacker === 'fire' && defender === 'plant') ||
    (attacker === 'water' && defender === 'fire') ||
    (attacker === 'plant' && defender === 'water')
  ) {
    return {mult: bonus, label: '+50%!'};
  }
  return {mult: 1.0, label: null};
}

function nextId(world: RTSWorld, prefix: string): string {
  world.nextEntityId += 1;
  return `${prefix}_${world.nextEntityId}`;
}

export function getEvoStageForUnit(
  world: RTSWorld,
  faction: Faction,
  kind: UnitKind,
): 0 | 1 | 2 | 3 | 4 {
  if (kind === 'bruto') return 0;
  const up = world.factions[faction].upgrades;
  if (kind === 'terralith' || kind === 'aetherion') {
    if (up.evo_apex) return 4;
    if (up.evo_omega) return 3;
    return 0;
  }
  if (up.evo_apex) return 4;
  if (up.evo_omega) return 3;
  if (up.evo_rex) return 2;
  if (up.evo_major) return 1;
  return 0;
}

export function getUnitDisplayName(kind: UnitKind, evoStage: 0 | 1 | 2 | 3 | 4): string {
  const spec = UNIT_SPECS[kind];
  if (evoStage === 4) return spec.apexName;
  if (evoStage === 3) return spec.omegaName;
  if (evoStage === 2) return spec.rexName;
  if (evoStage === 1) return spec.majorName;
  return spec.name;
}

export function computeUnitStats(
  world: RTSWorld,
  faction: Faction,
  kind: UnitKind,
  evoStage: 0 | 1 | 2 | 3 | 4,
  assistOn: boolean,
): {maxHp: number; attack: number; defense: number; speed: number} {
  const spec = UNIT_SPECS[kind];
  const up = world.factions[faction].upgrades;
  const isPlayerHero = faction === 'blue' && isHeroUnitKind(kind);
  const heroCustom = isPlayerHero
    ? computeHeroStats(kind as HeroId, world.heroBuild)
    : null;
  const baseHp = heroCustom ? heroCustom.maxHp : spec.hp;
  const baseAtk = heroCustom ? heroCustom.attack : spec.attack;
  const baseDef = heroCustom ? heroCustom.defense : spec.defense;
  const baseSpeed = heroCustom ? heroCustom.speed : spec.speed;

  const hpEvo =
    evoStage === 4
      ? 2.85
      : evoStage === 3
        ? 2.25
        : evoStage === 2
          ? 1.75
          : evoStage === 1
            ? 1.35
            : 1.0;
  const atkEvo =
    evoStage === 4
      ? 2.6
      : evoStage === 3
        ? 2.1
        : evoStage === 2
          ? 1.65
          : evoStage === 1
            ? 1.3
            : 1.0;
  const atkBonus = (up.attack_up ? 1.2 : 1.0) * (up.attack_up_2 ? 1.25 : 1.0);
  const defBonus = (up.defense_up ? 1.2 : 1.0) * (up.defense_up_2 ? 1.25 : 1.0);
  const hpTechBonus = up.defense_up_2 ? 1.15 : 1.0;
  const speedTechBonus = up.swift_march ? 1.18 : 1.0;
  const assistScale = assistOn && faction === 'red' ? 0.85 : 1.0;

  return {
    maxHp: Math.round(baseHp * hpEvo * hpTechBonus * assistScale),
    attack: Math.round(baseAtk * atkEvo * atkBonus * assistScale),
    defense: Math.round((baseDef + evoStage * 2) * defBonus),
    speed: baseSpeed * getConfig('unitSpeedMultiplier') * speedTechBonus,
  };
}

export function spawnUnit(
  world: RTSWorld,
  faction: Faction,
  kind: UnitKind,
  x: number,
  y: number,
  assistOn = false,
): RTSUnit {
  const spec = UNIT_SPECS[kind];
  const evoStage = getEvoStageForUnit(world, faction, kind);
  const stats = computeUnitStats(world, faction, kind, evoStage, assistOn);
  const isPlayerHero = faction === 'blue' && isHeroUnitKind(kind);
  const heroCustom = isPlayerHero
    ? computeHeroStats(kind as HeroId, world.heroBuild)
    : null;
  const u: RTSUnit = {
    id: nextId(world, 'u'),
    faction,
    kind,
    element: spec.element,
    x: clamp(x, 40, world.width - 40),
    y: clamp(y, 40, world.height - 40),
    vx: 0,
    vy: 0,
    facingRight: faction === 'blue',
    hp: stats.maxHp,
    maxHp: stats.maxHp,
    attack: stats.attack,
    defense: stats.defense,
    range: heroCustom ? heroCustom.range : spec.range,
    speed: stats.speed,
    radius: spec.radius,
    vision: spec.vision,
    evoStage,
    order: 'idle',
    targetX: x,
    targetY: y,
    targetEntityId: null,
    targetResourceId: null,
    carryType: null,
    carryAmount: 0,
    gatherTimer: 0,
    attackTimer: 0,
    attackAnimTimer: 0,
    hitFlashTimer: 0,
    healEffectTimer: 0,
    slowTimer: 0,
    ...(heroCustom
      ? {
          attackCooldownMult: getHeroAttackCooldownMult(world.heroBuild),
          auraRadiusMult: heroCustom.auraRadiusMult,
          reactionPowerMult: heroCustom.reactionPowerMult,
        }
      : {}),
    animState: {currentAction: 'idle', currentFrame: 0, timer: 0},
    bobPhase: Math.random() * Math.PI * 2,
  };
  world.units.push(u);
  world.factions[faction].unitsCreated += 1;
  return u;
}

export function spawnBuilding(
  world: RTSWorld,
  faction: Faction,
  kind: BuildingKind,
  x: number,
  y: number,
  underConstruction: boolean,
): RTSBuilding {
  const spec = BUILDING_SPECS[kind];
  const fortifyMult = world.factions[faction].upgrades.fortify_walls ? 1.35 : 1.0;
  const baseMaxHp = kind === 'bastion' ? getConfig('bastionMaxHp') : spec.maxHp;
  const maxHp = Math.round(baseMaxHp * fortifyMult);
  const rallyOffsetX = faction === 'blue' ? 95 : -95;
  const rallyOffsetY = faction === 'blue' ? -60 : 60;
  const b: RTSBuilding = {
    id: nextId(world, 'b'),
    faction,
    kind,
    x,
    y,
    hp: underConstruction ? Math.max(30, Math.round(maxHp * 0.12)) : maxHp,
    maxHp,
    radius: spec.radius,
    vision: spec.vision,
    underConstruction,
    buildProgress: underConstruction ? 0.08 : 1,
    queue: [],
    rallyX: clamp(x + rallyOffsetX, 80, world.width - 80),
    rallyY: clamp(y + rallyOffsetY, 80, world.height - 80),
    attackTimer: 0,
    hitFlashTimer: 0,
  };
  world.buildings.push(b);
  if (!underConstruction) {
    world.factions[faction].buildingsBuilt += 1;
  }
  return b;
}

// ============================================================================
// WORLD CREATION & PROCEDURAL PIXEL-ART TERRAIN CACHE
// ============================================================================

export function getEnemyHeroAndPetForLevel(level: number): {
  hero: EnemyHeroId;
  pet: EnemyPetId;
} {
  const table: Array<{hero: EnemyHeroId; pet: EnemyPetId}> = [
    {hero: 'malakor', pet: 'cuervo_sombra'},
    {hero: 'vespera', pet: 'sabueso_ceniza'},
    {hero: 'korgath', pet: 'espectro_hielo'},
    {hero: 'vespera', pet: 'cuervo_sombra'},
    {hero: 'malakor', pet: 'sabueso_ceniza'},
  ];
  const idx = clamp(Math.floor(level || 1) - 1, 0, table.length - 1);
  return table[idx];
}

export function createInitialWorld(
  viewportW: number,
  viewportH: number,
  level = 1,
  mapType?: MapTypeId,
  explicitSeed?: number,
  heroKind: HeroId = 'ignis',
  petKind: PetId = 'fenix_brasita',
  heroBuild?: HeroBuildConfig,
): RTSWorld {
  const sanitizedHeroBuild = sanitizeHeroBuild(heroBuild);
  const levelSpec = getLevelSpec(level);
  const enemyLead = getEnemyHeroAndPetForLevel(levelSpec.level);
  const mapSeed =
    typeof explicitSeed === 'number'
      ? Math.abs(Math.floor(explicitSeed)) || 1
      : Math.floor(Math.random() * 900_000_000) + 100_000;

  // Deterministic seeded PRNG for symmetric procedural resource & biome variation
  let rngState = mapSeed >>> 0;
  const mapRand = () => {
    rngState = (rngState * 1664525 + 1013904223) >>> 0;
    return rngState / 4294967296;
  };

  const randomBiomes: BiomeId[] = ['meadow', 'rivers', 'ice', 'ash', 'swamp', 'storm', 'eclipse'];
  const effectiveMapType: MapTypeId = mapType ?? 'random';
  const selectedBiome: BiomeId =
    mapType === undefined
      ? levelSpec.biome
      : mapType === 'random'
        ? randomBiomes[Math.floor(mapRand() * randomBiomes.length)]
        : (MAP_TYPE_SPECS[mapType]?.biome ?? levelSpec.biome);

  const width = levelSpec.worldWidth;
  const height = levelSpec.worldHeight;
  const startRes = getConfig('startingResources') + levelSpec.playerStartBonus;
  const redStartRes =
    getConfig('startingResources') + (levelSpec.level - 1) * 85;
  const fogCols = Math.ceil(width / FOG_CELL_SIZE);
  const fogRows = Math.ceil(height / FOG_CELL_SIZE);

  const emptyUpgrades = (): Record<UpgradeId, boolean> => ({
    attack_up: false,
    attack_up_2: false,
    defense_up: false,
    defense_up_2: false,
    gather_up: false,
    swift_march: false,
    fortify_walls: false,
    evo_major: false,
    evo_rex: false,
    evo_omega: false,
    evo_apex: false,
  });

  const mapLabel =
    mapType !== undefined
      ? (MAP_TYPE_SPECS[effectiveMapType]?.label ?? levelSpec.name)
      : levelSpec.name;

  const world: RTSWorld = {
    level: levelSpec.level,
    levelName: levelSpec.name,
    mapType: effectiveMapType,
    mapSeed,
    biome: selectedBiome,
    width,
    height,
    time: 0,
    units: [],
    buildings: [],
    resources: [],
    projectiles: [],
    particles: [],
    floatingTexts: [],
    markers: [],
    alertPings: [],
    factions: {
      blue: {
        resources: {
          bayas: startRes,
          madera: startRes,
          piedra: Math.round(startRes * 0.55),
          polvo: Math.round(startRes * 0.55),
        },
        era: 1,
        upgrades: emptyUpgrades(),
        heroKind,
        petKind,
        petRespawnTimer: 0,
        unitsCreated: 0,
        enemiesDefeated: 0,
        buildingsBuilt: 0,
        buildingsDestroyed: 0,
      },
      red: {
        resources: {
          bayas: redStartRes,
          madera: redStartRes,
          piedra: Math.round(redStartRes * 0.65),
          polvo: Math.round(redStartRes * 0.65),
        },
        era: levelSpec.aiStartingEra,
        upgrades: emptyUpgrades(),
        heroKind: enemyLead.hero,
        petKind: enemyLead.pet,
        petRespawnTimer: 0,
        unitsCreated: 0,
        enemiesDefeated: 0,
        buildingsBuilt: 0,
        buildingsDestroyed: 0,
      },
    },
    ai: {
      thinkTimer: 1.5,
      waveTimer: Math.max(30, 44 - (levelSpec.level - 1) * 2.5),
      waveCount: 0,
      eraTimer: Math.max(85, 118 - (levelSpec.level - 1) * 6),
      defendTargetId: null,
    },
    selectedUnitIds: [],
    selectedBuildingId: null,
    placementKind: null,
    camX: 0,
    camY: Math.max(0, height - viewportH),
    screenShake: 0,
    fogCols,
    fogRows,
    fogGrid: new Uint8Array(fogCols * fogRows),
    fogDirtyTimer: 0,
    alertCooldown: 0,
    score: 0,
    outcome: 'none',
    nextEntityId: 1,
    statusBanner: {
      text: `NIVEL ${levelSpec.level} (${mapLabel.toUpperCase()}) — ¡Expande tu imperio hasta Era V!`,
      color: THEME.gold,
      timer: 5.5,
    },
    vfx: createVfxState(),
    pools: createWorldPools(),
    elementalStatus: createElementalStatusState(),
    waveEvents: createWaveEventState(mapSeed),
    matchStats: createMatchStats(),
    heroBuild: sanitizedHeroBuild,
    activeWaveEvent: null,
    recentReaction: null,
  };

  // --- BLUE BASE (Southwest) ---
  const blueBx = 370;
  const blueBy = height - 370;
  const blueBastion = spawnBuilding(world, 'blue', 'bastion', blueBx, blueBy, false);
  world.selectedBuildingId = blueBastion.id;

  const b1 = spawnUnit(world, 'blue', 'bruto', blueBx + 95, blueBy + 30);
  const b2 = spawnUnit(world, 'blue', 'bruto', blueBx + 60, blueBy + 85);
  const b3 = spawnUnit(world, 'blue', 'bruto', blueBx - 85, blueBy + 55);
  // Start with 1 friendly Sparklet scout so players can immediately explore!
  spawnUnit(world, 'blue', 'sparklet', blueBx + 125, blueBy - 85);

  // Spawn Player's chosen Hero + Companion Pet from second 0!
  const blueHero = spawnUnit(world, 'blue', heroKind, blueBx + 145, blueBy - 15);
  const bluePet = spawnUnit(world, 'blue', petKind, blueBx + 178, blueBy - 45);
  bluePet.ownerHeroId = blueHero.id;

  // --- RED BASE (Northeast — Legión del Eclipse) ---
  const redBx = width - 370;
  const redBy = 370;
  const redBastion = spawnBuilding(world, 'red', 'bastion', redBx, redBy, false);
  redBastion.maxHp = levelSpec.enemyBastionHp;
  redBastion.hp = levelSpec.enemyBastionHp;

  const r1 = spawnUnit(world, 'red', 'bruto', redBx - 95, redBy - 25);
  const r2 = spawnUnit(world, 'red', 'bruto', redBx - 55, redBy - 85);
  const r3 = spawnUnit(world, 'red', 'bruto', redBx + 85, redBy - 45);

  // Spawn Exclusive AI Boss Hero + Shadow Pet
  const redHero = spawnUnit(world, 'red', enemyLead.hero, redBx - 145, redBy + 20);
  const redPet = spawnUnit(world, 'red', enemyLead.pet, redBx - 178, redBy + 50);
  redPet.ownerHeroId = redHero.id;

  // Spawn level-specific enemy starting fortifications & buildings
  const buildingOffsets: Array<[number, number]> = [
    [-210, 150],
    [-250, 30],
    [-110, 230],
    [-290, 165],
    [-165, 290],
    [-335, 95],
    [-265, 250],
    [-320, 200],
  ];
  levelSpec.enemyStartingBuildings.forEach((bKind, idx) => {
    const [ox, oy] = buildingOffsets[idx % buildingOffsets.length];
    spawnBuilding(
      world,
      'red',
      bKind,
      clamp(redBx + ox, 120, width - 120),
      clamp(redBy + oy, 120, height - 120),
      false,
    );
  });

  // Spawn level-specific Legión del Eclipse garrison (using exclusive AI troops!)
  const eclipseMap: Partial<Record<UnitKind, UnitKind>> = {
    draconis: 'imp_sombrio',
    aquarius: 'acechador_abismo',
    botanicus: 'caballero_eclipse',
  };
  levelSpec.enemyStartingArmy.forEach((uKind, idx) => {
    const mapped = eclipseMap[uKind] ?? uKind;
    const angle = (idx / Math.max(1, levelSpec.enemyStartingArmy.length)) * Math.PI * 0.9 + Math.PI * 0.55;
    const dist = 145 + (idx % 2) * 38;
    spawnUnit(
      world,
      'red',
      mapped,
      redBx + Math.cos(angle) * dist,
      redBy + Math.sin(angle) * dist,
    );
  });

  // --- RESOURCE CLUSTERS ---
  const addNode = (type: ResourceType, x: number, y: number, amount: number) => {
    const rMap: Record<ResourceType, number> = {
      bayas: 24,
      madera: 28,
      piedra: 30,
      polvo: 26,
    };
    world.resources.push({
      id: nextId(world, 'res'),
      type,
      x: clamp(x, 70, width - 70),
      y: clamp(y, 70, height - 70),
      amount,
      maxAmount: amount,
      radius: rMap[type],
      shakeTimer: 0,
    });
  };

  // Blue starting resources (easy to spot right away)
  addNode('bayas', blueBx + 175, blueBy + 90, 420);
  addNode('bayas', blueBx + 230, blueBy + 130, 420);
  addNode('bayas', blueBx + 145, blueBy + 150, 420);

  addNode('madera', blueBx - 195, blueBy - 60, 480);
  addNode('madera', blueBx - 240, blueBy + 15, 480);
  addNode('madera', blueBx - 210, blueBy + 95, 480);
  addNode('madera', blueBx - 155, blueBy - 135, 480);

  addNode('piedra', blueBx - 135, blueBy + 215, 520);
  addNode('piedra', blueBx - 45, blueBy + 245, 520);

  addNode('polvo', blueBx + 25, blueBy - 210, 560);
  addNode('polvo', blueBx + 105, blueBy - 225, 560);

  // Red starting resources (symmetric)
  addNode('bayas', redBx - 175, redBy - 90, 420);
  addNode('bayas', redBx - 230, redBy - 130, 420);
  addNode('bayas', redBx - 145, redBy - 150, 420);

  addNode('madera', redBx + 195, redBy + 60, 480);
  addNode('madera', redBx + 240, redBy - 15, 480);
  addNode('madera', redBx + 210, redBy - 95, 480);
  addNode('madera', redBx + 155, redBy + 135, 480);

  addNode('piedra', redBx + 135, redBy - 215, 520);
  addNode('piedra', redBx + 45, redBy - 245, 520);

  addNode('polvo', redBx - 25, redBy + 210, 560);
  addNode('polvo', redBx - 105, redBy + 225, 560);

  // Central rich contested Stardust & Stone plaza
  const cx = width * 0.5;
  const cy = height * 0.5;
  addNode('polvo', cx - 65, cy - 55, 700);
  addNode('polvo', cx + 65, cy + 55, 700);
  addNode('piedra', cx - 145, cy + 80, 620);
  addNode('piedra', cx + 145, cy - 80, 620);
  addNode('bayas', cx - 175, cy - 135, 480);
  addNode('bayas', cx + 175, cy + 135, 480);

  // Forest groves & outer expansion deposits (NW and SE)
  const nwX = 520;
  const nwY = 480;
  addNode('polvo', nwX, nwY, 640);
  addNode('piedra', nwX + 85, nwY - 55, 580);
  addNode('bayas', nwX - 75, nwY + 65, 450);
  addNode('madera', nwX - 150, nwY - 80, 500);
  addNode('madera', nwX - 80, nwY - 140, 500);
  addNode('madera', nwX + 160, nwY + 60, 500);

  const seX = width - 520;
  const seY = height - 480;
  addNode('polvo', seX, seY, 640);
  addNode('piedra', seX - 85, seY + 55, 580);
  addNode('bayas', seX + 75, seY - 65, 450);
  addNode('madera', seX + 150, seY + 80, 500);
  addNode('madera', seX + 80, seY + 140, 500);
  addNode('madera', seX - 160, seY - 60, 500);

  // Natural randomized symmetric mid-map pockets tailored to the biome
  const addSymmetricPair = (type: ResourceType, x: number, y: number, amount: number) => {
    addNode(type, x, y, amount);
    addNode(type, width - x, height - y, amount);
  };

  const extraWoodCount = selectedBiome === 'meadow' ? 8 : selectedBiome === 'rivers' ? 5 : 4;
  for (let i = 0; i < extraWoodCount; i++) {
    const fx = 650 + mapRand() * (width * 0.42 - 200);
    const fy = 450 + mapRand() * (height - 900);
    addSymmetricPair('madera', fx, fy, 460);
  }

  // Biome-specific randomized rich deposits (always symmetric for fairness)
  const biomeSpecialty: ResourceType =
    selectedBiome === 'ice'
      ? 'polvo'
      : selectedBiome === 'ash'
        ? 'piedra'
        : selectedBiome === 'swamp'
          ? 'bayas'
          : selectedBiome === 'rivers'
            ? 'polvo'
            : 'madera';
  for (let i = 0; i < 3; i++) {
    const rx = 560 + mapRand() * (width * 0.4 - 160);
    const ry = 360 + mapRand() * (height - 720);
    addSymmetricPair(biomeSpecialty, rx, ry, 620);
  }

  // Assign initial workers automatically so economy starts humming immediately!
  assignWorkerToNearest(world, b1, 'bayas');
  assignWorkerToNearest(world, b2, 'madera');
  assignWorkerToNearest(world, b3, 'polvo');

  assignWorkerToNearest(world, r1, 'bayas');
  assignWorkerToNearest(world, r2, 'madera');
  assignWorkerToNearest(world, r3, 'polvo');

  // Center camera cleanly on Blue Bastion
  world.camX = clamp(blueBx - viewportW * 0.42, 0, Math.max(0, width - viewportW));
  world.camY = clamp(blueBy - viewportH * 0.56, 0, Math.max(0, height - viewportH));

  updateFogOfWar(world);
  return world;
}

export function createTerrainCanvas(
  worldWidth: number,
  worldHeight: number,
  biome: BiomeId = 'meadow',
  mapSeed = 421337,
): HTMLCanvasElement {
  return renderDetailedTerrainCanvas(worldWidth, worldHeight, biome, mapSeed);
}

// ============================================================================
// FOG OF WAR
// ============================================================================

export function updateFogOfWar(world: RTSWorld): void {
  const {fogCols, fogRows, fogGrid} = world;
  const enabled = getConfig('fogOfWarEnabled');
  if (!enabled) {
    fogGrid.fill(2);
    fogGridVersionMap.set(fogGrid, (fogGridVersionMap.get(fogGrid) ?? 0) + 1);
    return;
  }

  // Demote currently visible (2) -> explored (1)
  for (let i = 0; i < fogGrid.length; i++) {
    if (fogGrid[i] === 2) fogGrid[i] = 1;
  }

  const revealCircle = (wx: number, wy: number, radius: number) => {
    const rCells = Math.ceil(radius / FOG_CELL_SIZE);
    const cx = Math.floor(wx / FOG_CELL_SIZE);
    const cy = Math.floor(wy / FOG_CELL_SIZE);
    const rSq = radius * radius;
    const minY = Math.max(0, cy - rCells);
    const maxY = Math.min(fogRows - 1, cy + rCells);
    const minX = Math.max(0, cx - rCells);
    const maxX = Math.min(fogCols - 1, cx + rCells);

    for (let gy = minY; gy <= maxY; gy++) {
      const py = (gy + 0.5) * FOG_CELL_SIZE;
      const dy = py - wy;
      const dySq = dy * dy;
      const rowOffset = gy * fogCols;
      for (let gx = minX; gx <= maxX; gx++) {
        const px = (gx + 0.5) * FOG_CELL_SIZE;
        const dx = px - wx;
        if (dx * dx + dySq <= rSq) {
          fogGrid[rowOffset + gx] = 2;
        }
      }
    }
  };

  for (const b of world.buildings) {
    if (b.faction === 'blue') {
      revealCircle(b.x, b.y, b.vision);
    }
  }
  for (const u of world.units) {
    if (u.faction === 'blue') {
      revealCircle(u.x, u.y, u.vision);
    }
  }
  fogGridVersionMap.set(fogGrid, (fogGridVersionMap.get(fogGrid) ?? 0) + 1);
}

export function getFogStateAt(world: RTSWorld, wx: number, wy: number): number {
  if (!getConfig('fogOfWarEnabled')) return 2;
  const gx = clamp(Math.floor(wx / FOG_CELL_SIZE), 0, world.fogCols - 1);
  const gy = clamp(Math.floor(wy / FOG_CELL_SIZE), 0, world.fogRows - 1);
  return world.fogGrid[gy * world.fogCols + gx] ?? 0;
}

// ============================================================================
// PARTICLES, VFX & ALERTS
// ============================================================================

function spawnPooledParticle(world: RTSWorld, p: Particle): void {
  world.pools.acquireParticle(
    world.particles,
    p.x,
    p.y,
    p.vx,
    p.vy,
    p.size,
    p.color,
    p.life,
    p.gravity,
  );
}

function spawnProjectile(
  world: RTSWorld,
  init: (proj: Projectile) => void,
): Projectile | null {
  return world.pools.acquireProjectile(world.projectiles, init);
}

function emitParticles(
  world: RTSWorld,
  x: number,
  y: number,
  color: string,
  count: number,
  speed = 85,
  size = 5,
  life = 0.45,
) {
  const effectiveCount = world.vfx.prefs.reduceParticles
    ? Math.max(1, Math.round(count * 0.35))
    : count;
  for (let i = 0; i < effectiveCount; i++) {
    const ang = Math.random() * Math.PI * 2;
    const spd = speed * (0.35 + Math.random() * 0.8);
    const created = world.pools.acquireParticle(
      world.particles,
      x,
      y,
      Math.cos(ang) * spd,
      Math.sin(ang) * spd - 20,
      size * (0.65 + Math.random() * 0.6),
      color,
      life,
      90,
    );
    if (!created) break;
  }
}

function addFloatingText(
  world: RTSWorld,
  x: number,
  y: number,
  text: string,
  color: string,
  scale = 1,
  life = 1.05,
) {
  if (world.floatingTexts.length >= 60) {
    world.pools.floatingTexts.releaseAtSwapRemove(world.floatingTexts, 0);
  }
  world.pools.acquireFloatingText(
    world.floatingTexts,
    x,
    y,
    text,
    color,
    life,
    scale,
  );
}

function addGroundMarker(world: RTSWorld, x: number, y: number, color: string) {
  world.markers.push({x, y, color, life: 0.55, maxLife: 0.55});
}

function triggerUnderAttackAlert(world: RTSWorld, x: number, y: number) {
  if (world.alertCooldown > 0) return;
  world.alertCooldown = 6.5;
  world.alertPings.push({x, y, life: 3.5, maxLife: 3.5});
  world.statusBanner = {
    text: '¡ALERTA! ¡Tus fuerzas están siendo atacadas!',
    color: THEME.redFaction,
    timer: 3.2,
  };
  gameAudio.playErrorBuzz();
}

// ============================================================================
// PLAYER COMMANDS & BUILDING PLACEMENT
// ============================================================================

export function assignWorkerToNearest(
  world: RTSWorld,
  worker: RTSUnit,
  preferredType?: ResourceType,
): void {
  let best: ResourceNode | null = null;
  let bestDist = Infinity;
  for (const r of world.resources) {
    if (r.amount <= 0) continue;
    if (preferredType && r.type !== preferredType) continue;
    const d = Math.hypot(r.x - worker.x, r.y - worker.y);
    if (d < bestDist) {
      bestDist = d;
      best = r;
    }
  }
  if (!best && preferredType) {
    assignWorkerToNearest(world, worker);
    return;
  }
  if (best) {
    worker.order = 'gather';
    worker.targetResourceId = best.id;
    worker.targetEntityId = null;
    worker.targetX = best.x;
    worker.targetY = best.y;
  }
}

export function isPlacementValid(
  world: RTSWorld,
  kind: BuildingKind,
  x: number,
  y: number,
  faction: Faction,
): boolean {
  const spec = BUILDING_SPECS[kind];
  const r = spec.radius;
  if (x < r + 45 || x > world.width - r - 45) return false;
  if (y < r + 45 || y > world.height - r - 45) return false;
  if (faction === 'blue' && getFogStateAt(world, x, y) === 0) return false;

  for (const b of world.buildings) {
    if (Math.hypot(b.x - x, b.y - y) < r + b.radius + 26) return false;
  }
  for (const res of world.resources) {
    if (res.amount <= 0) continue;
    if (Math.hypot(res.x - x, res.y - y) < r + res.radius + 20) return false;
  }
  return true;
}

export function placeBuildingAt(
  world: RTSWorld,
  faction: Faction,
  kind: BuildingKind,
  x: number,
  y: number,
): boolean {
  const fState = world.factions[faction];
  const spec = BUILDING_SPECS[kind];
  if (fState.era < spec.eraRequired) {
    if (faction === 'blue') {
      gameAudio.playErrorBuzz();
      world.statusBanner = {
        text: `Requiere Era ${ERA_SPECS[spec.eraRequired].roman} para construir ${spec.name}.`,
        color: THEME.gold,
        timer: 3,
      };
    }
    return false;
  }
  if (!canAfford(fState.resources, spec.cost)) {
    if (faction === 'blue') {
      gameAudio.playErrorBuzz();
      world.statusBanner = {
        text: `Recursos insuficientes para ${spec.name}.`,
        color: THEME.redFaction,
        timer: 2.5,
      };
    }
    return false;
  }
  if (!isPlacementValid(world, kind, x, y, faction)) {
    if (faction === 'blue') {
      gameAudio.playErrorBuzz();
    }
    return false;
  }

  spendResources(fState.resources, spec.cost);
  const b = spawnBuilding(world, faction, kind, x, y, true);

  // Dispatch selected Bruto(s) or nearest allied Bruto to build it
  let builders = world.units.filter(
    (u) =>
      u.faction === faction &&
      u.kind === 'bruto' &&
      (faction === 'blue' ? world.selectedUnitIds.includes(u.id) : false),
  );
  if (builders.length === 0) {
    let closest: RTSUnit | null = null;
    let bestD = Infinity;
    for (const u of world.units) {
      if (u.faction === faction && u.kind === 'bruto') {
        const d = Math.hypot(u.x - x, u.y - y);
        if (d < bestD) {
          bestD = d;
          closest = u;
        }
      }
    }
    if (closest) builders = [closest];
  }
  for (const w of builders) {
    w.order = 'build';
    w.targetEntityId = b.id;
    w.targetResourceId = null;
    w.targetX = b.x;
    w.targetY = b.y;
  }

  if (faction === 'blue') {
    world.placementKind = null;
    addGroundMarker(world, x, y, THEME.selectionGreen);
    gameAudio.playConfirmSelect();
  }
  return true;
}

export function queueUnitTraining(
  world: RTSWorld,
  faction: Faction,
  buildingId: string,
  kind: UnitKind,
): boolean {
  const b = world.buildings.find(
    (item) => item.id === buildingId && item.faction === faction && !item.underConstruction,
  );
  if (!b) return false;
  if (b.queue.length >= 5) {
    if (faction === 'blue') gameAudio.playErrorBuzz();
    return false;
  }
  const fState = world.factions[faction];
  const spec = UNIT_SPECS[kind];
  if (fState.era < spec.eraRequired) {
    if (faction === 'blue') {
      gameAudio.playErrorBuzz();
      world.statusBanner = {
        text: `${spec.name} se desbloquea en Era ${ERA_SPECS[spec.eraRequired].roman}.`,
        color: THEME.gold,
        timer: 3,
      };
    }
    return false;
  }
  const {pop, maxPop} = getFactionPop(world, faction);
  if (pop >= maxPop) {
    if (faction === 'blue') {
      gameAudio.playErrorBuzz();
      world.statusBanner = {
        text: '¡Población llena! Construye un Refugio (+5).',
        color: THEME.gold,
        timer: 3,
      };
    }
    return false;
  }
  if (!canAfford(fState.resources, spec.cost)) {
    if (faction === 'blue') {
      gameAudio.playErrorBuzz();
      world.statusBanner = {
        text: `Recursos insuficientes para entrenar ${spec.name}.`,
        color: THEME.redFaction,
        timer: 2.5,
      };
    }
    return false;
  }

  const trainTime = fState.upgrades.swift_march
    ? spec.trainTime * 0.85
    : spec.trainTime;
  spendResources(fState.resources, spec.cost);
  b.queue.push({kind, remaining: trainTime, total: trainTime});
  if (faction === 'blue') {
    gameAudio.playConfirmSelect();
  }
  return true;
}

export function reviveFactionHero(
  world: RTSWorld,
  faction: Faction,
): boolean {
  const fState = world.factions[faction];
  const heroAlive = world.units.some(
    (u) => u.faction === faction && isHeroUnitKind(u.kind),
  );
  if (heroAlive) return false;

  const bastion = world.buildings.find(
    (b) => b.faction === faction && b.kind === 'bastion' && !b.underConstruction,
  );
  if (!bastion) return false;
  if (bastion.queue.some((q) => isHeroUnitKind(q.kind))) return false;

  if (!canAfford(fState.resources, HERO_REVIVE_COST)) {
    if (faction === 'blue') {
      gameAudio.playErrorBuzz();
      world.statusBanner = {
        text: `Recursos insuficientes para revivir a ${UNIT_SPECS[fState.heroKind].name}.`,
        color: THEME.redFaction,
        timer: 2.5,
      };
    }
    return false;
  }

  return queueUnitTraining(world, faction, bastion.id, fState.heroKind);
}

export function advanceFactionEra(
  world: RTSWorld,
  faction: Faction,
): boolean {
  const fState = world.factions[faction];
  if (fState.era >= 5) return false;
  const nextEra = (fState.era + 1) as EraLevel;
  const spec = ERA_SPECS[nextEra];
  if (!canAfford(fState.resources, spec.cost)) {
    if (faction === 'blue') {
      gameAudio.playErrorBuzz();
      world.statusBanner = {
        text: `Necesitas más recursos para ${spec.name}.`,
        color: THEME.redFaction,
        timer: 2.8,
      };
    }
    return false;
  }

  spendResources(fState.resources, spec.cost);
  fState.era = nextEra;

  const bastion = world.buildings.find(
    (b) => b.faction === faction && b.kind === 'bastion',
  );
  if (bastion) {
    emitParticles(world, bastion.x, bastion.y - 30, THEME.gold, 28, 130, 6, 0.9);
    addFloatingText(
      world,
      bastion.x,
      bastion.y - 60,
      `¡ERA ${spec.roman}!`,
      THEME.goldLight,
      1.35,
    );
  }

  if (faction === 'blue') {
    world.score += nextEra * 180;
    sfxEngine.playEvolution();
    world.statusBanner = {
      text: `¡AVANCE A ERA ${spec.roman}: ${spec.name.toUpperCase()}! (${spec.unlockSummary})`,
      color: THEME.goldLight,
      timer: 5.5,
    };
  }
  return true;
}

export function researchFactionUpgrade(
  world: RTSWorld,
  faction: Faction,
  upgradeId: UpgradeId,
  assistOn = false,
): boolean {
  const fState = world.factions[faction];
  if (fState.upgrades[upgradeId]) return false;
  const spec = UPGRADE_SPECS[upgradeId];
  if (fState.era < spec.eraRequired) {
    if (faction === 'blue') gameAudio.playErrorBuzz();
    return false;
  }
  if (spec.requires && !fState.upgrades[spec.requires]) {
    if (faction === 'blue') {
      gameAudio.playErrorBuzz();
      world.statusBanner = {
        text: `Investiga primero ${UPGRADE_SPECS[spec.requires].name}.`,
        color: THEME.gold,
        timer: 3,
      };
    }
    return false;
  }
  if (!canAfford(fState.resources, spec.cost)) {
    if (faction === 'blue') {
      gameAudio.playErrorBuzz();
      world.statusBanner = {
        text: `Recursos insuficientes para ${spec.name}.`,
        color: THEME.redFaction,
        timer: 2.5,
      };
    }
    return false;
  }

  spendResources(fState.resources, spec.cost);
  fState.upgrades[upgradeId] = true;

  // Apply stat & evolution upgrades retroactively to all living units of this faction!
  for (const u of world.units) {
    if (u.faction !== faction) continue;
    const prevMax = u.maxHp;
    const newEvo = getEvoStageForUnit(world, faction, u.kind);
    const stats = computeUnitStats(world, faction, u.kind, newEvo, assistOn);
    const evoChanged = newEvo > u.evoStage;
    u.evoStage = newEvo;
    u.maxHp = stats.maxHp;
    u.hp = Math.min(u.maxHp, u.hp + Math.max(0, stats.maxHp - prevMax));
    u.attack = stats.attack;
    u.defense = stats.defense;
    u.speed = stats.speed;
    if (evoChanged) {
      const evoLabel =
        newEvo === 4
          ? '¡EVOLUCIÓN APEX!'
          : newEvo === 3
            ? '¡EVOLUCIÓN OMEGA!'
            : newEvo === 2
              ? '¡EVOLUCIÓN REX!'
              : '¡EVOLUCIÓN MAJOR!';
      const evoColor =
        newEvo === 4
          ? '#f0abfc'
          : newEvo === 3
            ? '#67e8f9'
            : THEME.goldLight;
      emitParticles(world, u.x, u.y - 14, evoColor, 18, 100, 5, 0.75);
      addFloatingText(world, u.x, u.y - 32, evoLabel, evoColor, 1.15);
    }
  }

  // Apply building fortification retroactively
  if (upgradeId === 'fortify_walls') {
    for (const b of world.buildings) {
      if (b.faction !== faction) continue;
      const bonus = Math.round(b.maxHp * 0.35);
      b.maxHp += bonus;
      if (!b.underConstruction) {
        b.hp = Math.min(b.maxHp, b.hp + bonus);
      }
    }
  }

  if (faction === 'blue') {
    world.score += upgradeId.startsWith('evo') ? 350 : 200;
    if (upgradeId.startsWith('evo')) {
      sfxEngine.playEvolution();
    } else {
      sfxEngine.playUpgrade();
    }
    world.statusBanner = {
      text: `¡Investigación completada: ${spec.name}!`,
      color: THEME.goldLight,
      timer: 4.0,
    };
  }
  return true;
}

export function issueContextualOrder(
  world: RTSWorld,
  wx: number,
  wy: number,
  hitPadding = 0,
): boolean {
  const selected = world.units.filter(
    (u) => u.faction === 'blue' && world.selectedUnitIds.includes(u.id),
  );
  if (selected.length === 0) return false;

  // 1. Check enemy unit
  const enemyUnit = findUnitAt(world, wx, wy, 'red', hitPadding);
  if (enemyUnit && getFogStateAt(world, enemyUnit.x, enemyUnit.y) === 2) {
    for (const u of selected) {
      u.order = 'attack';
      u.targetEntityId = enemyUnit.id;
      u.targetResourceId = null;
      u.targetX = enemyUnit.x;
      u.targetY = enemyUnit.y;
    }
    addGroundMarker(world, enemyUnit.x, enemyUnit.y, THEME.redFaction);
    gameAudio.playConfirmSelect();
    return true;
  }

  // 2. Check enemy building
  const enemyBuilding = findBuildingAt(world, wx, wy, 'red', hitPadding);
  if (enemyBuilding && getFogStateAt(world, enemyBuilding.x, enemyBuilding.y) >= 1) {
    for (const u of selected) {
      u.order = 'attack';
      u.targetEntityId = enemyBuilding.id;
      u.targetResourceId = null;
      u.targetX = enemyBuilding.x;
      u.targetY = enemyBuilding.y;
    }
    addGroundMarker(world, enemyBuilding.x, enemyBuilding.y, THEME.redFaction);
    gameAudio.playConfirmSelect();
    return true;
  }

  // 3. Check allied building under construction or damaged (for Bruto workers)
  const allyBuilding = findBuildingAt(world, wx, wy, 'blue', hitPadding);
  if (allyBuilding && (allyBuilding.underConstruction || allyBuilding.hp < allyBuilding.maxHp)) {
    const workers = selected.filter((u) => u.kind === 'bruto');
    if (workers.length > 0) {
      for (const w of workers) {
        w.order = 'build';
        w.targetEntityId = allyBuilding.id;
        w.targetResourceId = null;
        w.targetX = allyBuilding.x;
        w.targetY = allyBuilding.y;
      }
      addGroundMarker(world, allyBuilding.x, allyBuilding.y, THEME.selectionGreen);
      gameAudio.playConfirmSelect();
      return true;
    }
  }

  // 4. Check resource node (for Bruto workers)
  const resource = findResourceAt(world, wx, wy, hitPadding);
  if (resource) {
    const workers = selected.filter((u) => u.kind === 'bruto');
    if (workers.length > 0) {
      for (const w of workers) {
        w.order = 'gather';
        w.targetResourceId = resource.id;
        w.targetEntityId = null;
        w.targetX = resource.x;
        w.targetY = resource.y;
      }
      addGroundMarker(world, resource.x, resource.y, THEME.gold);
      gameAudio.playConfirmSelect();
      return true;
    }
  }

  // 5. Move in clean grid formation
  const cols = Math.ceil(Math.sqrt(selected.length));
  const spacing = 42;
  selected.forEach((u, idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    const ox = (col - (cols - 1) / 2) * spacing;
    const oy = (row - (Math.ceil(selected.length / cols) - 1) / 2) * spacing;
    u.order = 'move';
    u.targetEntityId = null;
    u.targetResourceId = null;
    u.targetX = clamp(wx + ox, 40, world.width - 40);
    u.targetY = clamp(wy + oy, 40, world.height - 40);
  });
  addGroundMarker(world, wx, wy, THEME.selectionGreen);
  gameAudio.playConfirmSelect();
  return true;
}

export function findUnitAt(
  world: RTSWorld,
  wx: number,
  wy: number,
  faction?: Faction,
  padding = 0,
): RTSUnit | null {
  let best: RTSUnit | null = null;
  let bestDist = Infinity;
  for (const u of world.units) {
    if (faction && u.faction !== faction) continue;
    const hitR = u.radius + 14 + padding;
    const d = Math.hypot(u.x - wx, u.y - 8 - wy);
    if (d <= hitR && d < bestDist) {
      bestDist = d;
      best = u;
    }
  }
  return best;
}

export function selectVisibleUnitsOfKind(
  world: RTSWorld,
  kind: UnitKind,
  viewW: number,
  viewH: number,
): RTSUnit[] {
  const minX = world.camX;
  const maxX = world.camX + viewW;
  const minY = world.camY;
  const maxY = world.camY + viewH;
  const visibleSameKind = world.units.filter(
    (u) =>
      u.faction === 'blue' &&
      u.kind === kind &&
      u.x >= minX - u.radius &&
      u.x <= maxX + u.radius &&
      u.y >= minY - u.radius &&
      u.y <= maxY + u.radius,
  );
  if (visibleSameKind.length > 0) {
    world.selectedUnitIds = visibleSameKind.map((u) => u.id);
    world.selectedBuildingId = null;
  }
  return visibleSameKind;
}

export function findBuildingAt(
  world: RTSWorld,
  wx: number,
  wy: number,
  faction?: Faction,
  padding = 0,
): RTSBuilding | null {
  for (const b of world.buildings) {
    if (faction && b.faction !== faction) continue;
    const hitR = b.radius + 12 + padding;
    if (Math.hypot(b.x - wx, b.y - wy) <= hitR) {
      return b;
    }
  }
  return null;
}

export function findResourceAt(
  world: RTSWorld,
  wx: number,
  wy: number,
  padding = 0,
): ResourceNode | null {
  for (const r of world.resources) {
    if (r.amount <= 0) continue;
    if (Math.hypot(r.x - wx, r.y - wy) <= r.radius + 12 + padding) {
      return r;
    }
  }
  return null;
}

// ============================================================================
// SIMULATION UPDATE LOOP
// ============================================================================

export function spawnEliteUnit(
  world: RTSWorld,
  faction: Faction,
  kind: UnitKind,
  x: number,
  y: number,
  assistOn = false,
  championScale = 1.0,
): RTSUnit {
  const u = spawnUnit(world, faction, kind, x, y, assistOn);
  const hpMult = 1.55 * championScale;
  const atkMult = 1.28 * Math.sqrt(championScale);
  u.isElite = true;
  u.maxHp = Math.round(u.maxHp * hpMult);
  u.hp = u.maxHp;
  u.attack = Math.round(u.attack * atkMult);
  u.defense = Math.round(u.defense + 4);
  u.radius = Math.round(u.radius * 1.15);
  u.eliteAbilityTimer = 3.2;
  return u;
}

function handleUnitDeath(
  world: RTSWorld,
  unitId: string,
  attackerFaction: Faction,
): void {
  const uIdx = world.units.findIndex((u) => u.id === unitId);
  if (uIdx === -1) return;
  const target = world.units[uIdx];
  removeEntityStatus(world.elementalStatus, target.id);

  const visible =
    target.faction === 'blue' || getFogStateAt(world, target.x, target.y) >= 1;
  const isHeroOrBoss = isHeroUnitKind(target.kind) || Boolean(target.isElite);

  emitParticles(
    world,
    target.x,
    target.y - 10,
    isHeroOrBoss ? THEME.goldLight : '#f8fafc',
    isHeroOrBoss ? 22 : 12,
    isHeroOrBoss ? 145 : 110,
    isHeroOrBoss ? 6 : 5,
    isHeroOrBoss ? 0.62 : 0.48,
  );

  if (isHeroOrBoss) {
    spawnShockwaveRing(
      world.vfx,
      target.x,
      target.y - 8,
      92,
      target.faction === 'red' ? '#f43f5e' : '#38bdf8',
      {duration: 0.48, lineWidth: 4.2},
    );
    if (visible) {
      triggerHitStop(world.vfx, HIT_STOP_PRESETS.bossDeath, 3);
      addScreenTrauma(world.vfx, 0.55);
    }
  }

  if (visible) {
    sfxEngine.playUnitDeath(isHeroOrBoss);
  }

  world.units.splice(uIdx, 1);
  world.factions[attackerFaction].enemiesDefeated += 1;
  if (attackerFaction === 'blue') {
    if (target.isElite) {
      recordEliteKill(world.matchStats);
      world.score += 220;
      addFloatingText(
        world,
        target.x,
        target.y - 36,
        '¡ÉLITE DERROTADO! +220',
        THEME.goldLight,
        1.2,
        1.35,
      );
    } else {
      world.score += 60;
    }
  }
}

/**
 * Smooth progression factor [0.0 .. 1.25] driven by player Era (1..5) and
 * population (5..60+). Keeps early Era 1 / small village noticeably gentler
 * while smoothly ramping AI pressure, wave size, and special events as the
 * player advances Eras or grows their village.
 */
export function getPlayerProgressPressure(world: RTSWorld): number {
  const blueEra = world.factions.blue.era;
  const bluePop = getFactionPop(world, 'blue').pop;
  const eraNorm = clamp((blueEra - 1) / 4, 0, 1);
  const popNorm = clamp((bluePop - 6) / 44, 0, 1.15);
  return clamp(eraNorm * 0.58 + popNorm * 0.52, 0, 1.25);
}

function triggerWaveEventEffects(
  world: RTSWorld,
  assistOn: boolean,
  dt: number,
): void {
  const blueEra = world.factions.blue.era;
  const bluePop = getFactionPop(world, 'blue').pop;
  const pressure = getPlayerProgressPressure(world);
  const evRes = updateWaveEvents(
    world.waveEvents,
    world.time,
    blueEra,
    dt,
    bluePop,
  );

  if (evRes.triggeredEvent && evRes.announcement) {
    const ev = evRes.triggeredEvent;
    world.activeWaveEvent = {
      type: ev.type,
      title: ev.title,
      subtitle: evRes.announcement.text,
      color: ev.color,
      timer: ev.remaining,
      maxTimer: ev.duration,
    };
    world.statusBanner = {
      text: evRes.announcement.text,
      color: ev.color,
      timer: 5.0,
    };

    const isThreatEvent =
      ev.type === 'campeon_abisal' ||
      ev.type === 'asalto_elite' ||
      ev.type === 'tormenta_eclipse';
    sfxEngine.playWaveAlert(
      ev.type === 'campeon_abisal' || ev.type === 'asalto_elite',
    );
    if (isThreatEvent) {
      addScreenTrauma(world.vfx, 0.25);
    }

    const blueBastion = world.buildings.find(
      (b) => b.faction === 'blue' && b.kind === 'bastion',
    );
    const redBastion = world.buildings.find(
      (b) => b.faction === 'red' && b.kind === 'bastion',
    );

    if (ev.type === 'lluvia_polvo') {
      const bonus = 75 + blueEra * 25;
      world.factions.blue.resources.polvo += bonus;
      if (blueBastion) {
        spawnShockwaveRing(world.vfx, blueBastion.x, blueBastion.y, 130, '#fbbf24', {
          duration: 0.65,
          lineWidth: 4,
        });
        emitParticles(world, blueBastion.x, blueBastion.y - 24, '#fbbf24', 24, 120, 5, 0.85);
        addFloatingText(
          world,
          blueBastion.x,
          blueBastion.y - 68,
          `+${bonus} POLVO ESTELAR!`,
          '#fde047',
          1.25,
          1.5,
        );
      }
    } else if (ev.type === 'asalto_elite' && redBastion) {
      const kinds: UnitKind[] =
        pressure < 0.25
          ? ['imp_sombrio']
          : pressure < 0.65
            ? blueEra >= 3
              ? ['caballero_eclipse', 'acechador_abismo']
              : ['caballero_eclipse', 'imp_sombrio']
            : ['caballero_eclipse', 'acechador_abismo', 'caballero_eclipse'];
      const eliteScale = 0.85 + pressure * 0.28;
      kinds.forEach((k, idx) => {
        const elite = spawnEliteUnit(
          world,
          'red',
          k,
          redBastion.x - 130 - idx * 45,
          redBastion.y + 110 + idx * 35,
          assistOn,
          eliteScale,
        );
        if (blueBastion) {
          elite.order = 'attack';
          elite.targetEntityId = blueBastion.id;
          elite.targetX = blueBastion.x;
          elite.targetY = blueBastion.y;
        }
      });
    } else if (ev.type === 'campeon_abisal' && redBastion) {
      const champScale = 1.05 + pressure * 0.35;
      const champ = spawnEliteUnit(
        world,
        'red',
        'caballero_eclipse',
        redBastion.x - 140,
        redBastion.y + 125,
        assistOn,
        champScale,
      );
      if (blueBastion) {
        champ.order = 'attack';
        champ.targetEntityId = blueBastion.id;
        champ.targetX = blueBastion.x;
        champ.targetY = blueBastion.y;
      }
    } else if (ev.type === 'tormenta_eclipse') {
      spawnEclipseStormMeteor(world);
    }
  } else if (world.waveEvents.activeEvent) {
    const active = world.waveEvents.activeEvent;
    world.activeWaveEvent = {
      type: active.type,
      title: active.title,
      subtitle: active.announcement,
      color: active.color,
      timer: Math.max(0, active.remaining),
      maxTimer: active.duration,
    };
  } else {
    world.activeWaveEvent = null;
  }

  if (
    evRes.shouldSpawnHazardPulse &&
    world.waveEvents.activeEvent?.type === 'tormenta_eclipse'
  ) {
    spawnEclipseStormMeteor(world);
  }

  // Resolve detonated telegraph zones
  const detonated = tickTelegraphs(world.waveEvents, dt);
  for (const zone of detonated) {
    const elem: ElementType =
      zone.kind === 'meteor'
        ? 'fire'
        : zone.kind === 'nova'
          ? 'arcane'
          : 'siege';
    spawnShockwaveRing(world.vfx, zone.x, zone.y, zone.radius, zone.color, {
      duration: 0.45,
      lineWidth: 4.2,
    });
    emitElementalImpact(
      world.vfx,
      bindParticleSpawner(world),
      zone.x,
      zone.y,
      elem,
      1.7,
    );
    if (getFogStateAt(world, zone.x, zone.y) >= 1) {
      addScreenTrauma(world.vfx, 0.38);
      sfxEngine.playHit(elem, true);
    }

    const victimIds = world.units
      .filter(
        (u) =>
          u.faction !== zone.faction &&
          Math.hypot(u.x - zone.x, u.y - zone.y) <= zone.radius + u.radius * 0.5,
      )
      .map((u) => u.id);
    for (const vid of victimIds) {
      applyDamage(
        world,
        zone.faction,
        elem,
        zone.damage,
        vid,
        zone.kind === 'shockslam',
        undefined,
        undefined,
        true,
      );
    }
  }
}

function spawnEclipseStormMeteor(world: RTSWorld): void {
  const blueUnits = world.units.filter(
    (u) => u.faction === 'blue' && u.kind !== 'bruto',
  );
  const anchor =
    blueUnits.length > 0
      ? blueUnits[Math.floor(Math.random() * blueUnits.length)]
      : world.buildings.find((b) => b.faction === 'blue' && b.kind === 'bastion');
  if (!anchor) return;

  const pressure = getPlayerProgressPressure(world);
  const angle = Math.random() * Math.PI * 2;
  const offset = 28 + Math.random() * 58;
  const tx = clamp(anchor.x + Math.cos(angle) * offset, 90, world.width - 90);
  const ty = clamp(anchor.y + Math.sin(angle) * offset, 90, world.height - 90);
  spawnTelegraph(world.waveEvents, {
    x: tx,
    y: ty,
    radius: 74,
    kind: 'meteor',
    damage: Math.round(28 + world.factions.blue.era * 8 + pressure * 24),
    duration: clamp(1.7 - pressure * 0.2, 1.45, 1.7),
    faction: 'red',
    label: 'Meteorito',
  });
}

export function updateWorld(
  world: RTSWorld,
  dt: number,
  spriteRenderers: Record<string, SpriteRenderer>,
  assistOn: boolean,
): void {
  if (world.outcome !== 'none') return;

  // Always update exponential screen shake & VFX rings/bolts even during micro hit-stop
  updateScreenShake(world.vfx, dt);
  updateVfx(world.vfx, dt);
  world.screenShake = Math.max(0, world.screenShake - dt * 18);

  const simDt = consumeHitStop(world.vfx, dt);
  if (simDt <= 0) return;

  world.time += simDt;
  world.alertCooldown = Math.max(0, world.alertCooldown - simDt);

  if (world.statusBanner) {
    world.statusBanner.timer -= simDt;
    if (world.statusBanner.timer <= 0) world.statusBanner = null;
  }

  if (world.recentReaction) {
    world.recentReaction.timer -= simDt;
    if (world.recentReaction.timer <= 0) world.recentReaction = null;
  }

  // 0. Tick Elemental Reactions status effects (burn DoT, armor shred, stun, primes)
  const burnTicks = tickElementalStatuses(world.elementalStatus, simDt);
  for (const tick of burnTicks) {
    const target = world.units.find((u) => u.id === tick.entityId);
    if (!target) continue;
    target.hp -= tick.damage;
    if (tick.sourceFaction === 'blue') {
      recordDamage(world.matchStats, 'fire', tick.damage);
    }
    if (Math.random() < simDt * 5) {
      emitParticles(world, target.x, target.y - 12, THEME.fire, 2, 35, 3, 0.25);
    }
    if (target.hp <= 0) {
      handleUnitDeath(world, target.id, tick.sourceFaction);
    }
  }
  for (const u of world.units) {
    u.primedElement = getPrimedElement(world.elementalStatus, u.id);
  }

  // 1. Update buildings (training, bastion healing aura, tower attacks)
  updateBuildings(world, simDt, assistOn);

  // 2. Update units (orders, gathering, building, combat, steering, animations)
  updateUnits(world, simDt, spriteRenderers, assistOn);

  // 3. Update projectiles
  updateProjectiles(world, simDt);

  // 4. Update AI rival faction & special wave events / telegraphs
  updateAI(world, simDt, assistOn);
  triggerWaveEventEffects(world, assistOn, simDt);

  // 4b. Auto-respawn fallen companion Pets while their Hero is alive
  for (const faction of ['blue', 'red'] as Faction[]) {
    const fState = world.factions[faction];
    const hero = world.units.find(
      (u) => u.faction === faction && isHeroUnitKind(u.kind),
    );
    const pet = world.units.find(
      (u) => u.faction === faction && isPetUnitKind(u.kind),
    );
    if (hero && !pet) {
      if (fState.petRespawnTimer <= 0) {
        fState.petRespawnTimer = PET_RESPAWN_TIME;
      } else {
        fState.petRespawnTimer -= simDt;
        if (fState.petRespawnTimer <= 0) {
          fState.petRespawnTimer = 0;
          const newPet = spawnUnit(
            world,
            faction,
            fState.petKind,
            hero.x + (faction === 'blue' ? 32 : -32),
            hero.y - 24,
            assistOn,
          );
          newPet.ownerHeroId = hero.id;
          emitParticles(world, newPet.x, newPet.y, THEME.goldLight, 14, 85, 5, 0.55);
          if (faction === 'blue') {
            addFloatingText(
              world,
              newPet.x,
              newPet.y - 28,
              `¡${UNIT_SPECS[fState.petKind].name} volvió!`,
              THEME.goldLight,
              0.95,
            );
          }
        }
      }
    } else if (pet) {
      fState.petRespawnTimer = 0;
    }
  }

  // 5. Update pooled particles, floating texts, markers, pings, resource shake
  for (let i = 0; i < world.particles.length; i++) {
    const p = world.particles[i];
    p.life -= simDt;
    if (p.life > 0) {
      p.x += p.vx * simDt;
      p.y += p.vy * simDt;
      if (p.gravity) p.vy += p.gravity * simDt;
    }
  }
  world.pools.particles.releaseWhere(world.particles, isParticleExpired);

  for (let i = 0; i < world.floatingTexts.length; i++) {
    const t = world.floatingTexts[i];
    t.life -= simDt;
    t.y -= 28 * simDt;
  }
  world.pools.floatingTexts.releaseWhere(world.floatingTexts, isFloatingTextExpired);

  for (let i = world.markers.length - 1; i >= 0; i--) {
    world.markers[i].life -= simDt;
    if (world.markers[i].life <= 0) world.markers.splice(i, 1);
  }

  for (let i = world.alertPings.length - 1; i >= 0; i--) {
    world.alertPings[i].life -= simDt;
    if (world.alertPings[i].life <= 0) world.alertPings.splice(i, 1);
  }

  for (const r of world.resources) {
    if (r.shakeTimer > 0) r.shakeTimer = Math.max(0, r.shakeTimer - simDt);
  }

  // 6. Periodic Fog of War refresh (every 0.14s for high performance)
  world.fogDirtyTimer -= simDt;
  if (world.fogDirtyTimer <= 0) {
    world.fogDirtyTimer = 0.14;
    updateFogOfWar(world);
  }

  // 7. Prune selection of dead entities in-place (zero per-frame array/Set allocations)
  if (world.selectedUnitIds.length > 0) {
    scratchAliveUnitIds.clear();
    for (let i = 0; i < world.units.length; i++) {
      scratchAliveUnitIds.add(world.units[i].id);
    }
    let writeIdx = 0;
    for (let i = 0; i < world.selectedUnitIds.length; i++) {
      const id = world.selectedUnitIds[i];
      if (scratchAliveUnitIds.has(id)) {
        world.selectedUnitIds[writeIdx++] = id;
      }
    }
    world.selectedUnitIds.length = writeIdx;
    scratchAliveUnitIds.clear();
  }
  if (
    world.selectedBuildingId &&
    !world.buildings.some((b) => b.id === world.selectedBuildingId)
  ) {
    world.selectedBuildingId = null;
  }
  activeParticleWorld = null;

  // 8. Check win / loss conditions
  const blueBastion = world.buildings.find(
    (b) => b.faction === 'blue' && b.kind === 'bastion',
  );
  const redBastion = world.buildings.find(
    (b) => b.faction === 'red' && b.kind === 'bastion',
  );

  if (!redBastion) {
    world.outcome = 'victory';
    world.score += 1500 + Math.max(0, Math.round(900 - world.time));
    sfxEngine.playVictory();
  } else if (!blueBastion) {
    world.outcome = 'defeat';
    sfxEngine.playDefeat();
  }
}

function updateBuildings(world: RTSWorld, dt: number, assistOn: boolean) {
  for (const b of world.buildings) {
    if (b.hitFlashTimer > 0) b.hitFlashTimer = Math.max(0, b.hitFlashTimer - dt);
    if (b.underConstruction) continue;

    // Training queue
    if (b.queue.length > 0) {
      const current = b.queue[0];
      current.remaining -= dt;
      if (current.remaining <= 0) {
        b.queue.shift();
        const angle = Math.atan2(b.rallyY - b.y, b.rallyX - b.x);
        const sx = b.x + Math.cos(angle) * (b.radius + 26);
        const sy = b.y + Math.sin(angle) * (b.radius + 26);
        const u = spawnUnit(world, b.faction, current.kind, sx, sy, assistOn);
        if (current.kind === 'bruto') {
          assignWorkerToNearest(world, u);
        } else {
          u.order = 'move';
          u.targetX = b.rallyX + (Math.random() - 0.5) * 40;
          u.targetY = b.rallyY + (Math.random() - 0.5) * 40;
        }
        // When a Hero revives, also summon its companion Pet if not alive
        if (isHeroUnitKind(current.kind)) {
          const fState = world.factions[b.faction];
          const existingPet = world.units.find(
            (item) => item.faction === b.faction && isPetUnitKind(item.kind),
          );
          if (existingPet) {
            existingPet.ownerHeroId = u.id;
          } else {
            const p = spawnUnit(
              world,
              b.faction,
              fState.petKind,
              sx + 28,
              sy - 18,
              assistOn,
            );
            p.ownerHeroId = u.id;
          }
          if (b.faction === 'blue') {
            world.statusBanner = {
              text: `¡${UNIT_SPECS[current.kind].name} ha regresado a la batalla!`,
              color: THEME.goldLight,
              timer: 3.5,
            };
          }
        }
        emitParticles(
          world,
          u.x,
          u.y,
          b.faction === 'blue' ? THEME.blueFaction : THEME.redFaction,
          10,
          70,
          4,
          0.4,
        );
        if (b.faction === 'blue') {
          world.score += 25;
          gameAudio.playPowerupChime();
        }
      }
    }

    // Passive income for Almacén Elemental and Obelisco Solar
    const bSpec = BUILDING_SPECS[b.kind];
    if (bSpec.passiveIncome) {
      const fRes = world.factions[b.faction].resources;
      if (bSpec.passiveIncome.bayas) fRes.bayas += bSpec.passiveIncome.bayas * dt;
      if (bSpec.passiveIncome.madera) fRes.madera += bSpec.passiveIncome.madera * dt;
      if (bSpec.passiveIncome.piedra) fRes.piedra += bSpec.passiveIncome.piedra * dt;
      if (bSpec.passiveIncome.polvo) fRes.polvo += bSpec.passiveIncome.polvo * dt;
    }

    // Obelisco Solar global gentle regeneration aura
    if (b.kind === 'obelisco') {
      for (const u of world.units) {
        if (u.faction === b.faction && u.hp < u.maxHp) {
          u.hp = Math.min(u.maxHp, u.hp + 2.5 * dt);
        }
      }
    }

    // Bastion Healing Aura
    if (b.kind === 'bastion') {
      for (const u of world.units) {
        if (u.faction === b.faction && u.hp < u.maxHp) {
          if (Math.hypot(u.x - b.x, u.y - b.y) <= BASTION_HEAL_RADIUS) {
            u.hp = Math.min(u.maxHp, u.hp + BASTION_HEAL_RATE * dt);
            u.healEffectTimer -= dt;
            if (u.healEffectTimer <= 0) {
              u.healEffectTimer = 0.65;
              emitParticles(world, u.x, u.y - 12, '#4ade80', 3, 35, 4, 0.55);
            }
          }
        }
      }
    }

    // Torre Energética & Torre Infernal automated defense
    if (b.kind === 'torre' || b.kind === 'torre_infernal') {
      const spec = BUILDING_SPECS[b.kind];
      b.attackTimer = Math.max(0, b.attackTimer - dt);
      if (b.attackTimer <= 0 && spec.attackRange && spec.attackDamage) {
        let target: RTSUnit | null = null;
        let bestD = spec.attackRange;
        for (const u of world.units) {
          if (u.faction === b.faction) continue;
          const d = Math.hypot(u.x - b.x, u.y - b.y);
          if (d <= bestD) {
            bestD = d;
            target = u;
          }
        }
        if (target) {
          b.attackTimer = spec.attackCooldown ?? 1.05;
          const towerDmgMult = world.factions[b.faction].upgrades.fortify_walls
            ? 1.25
            : 1.0;
          const isInfernal = b.kind === 'torre_infernal';
          const towerElem: ElementType = isInfernal ? 'fire' : 'lightning';
          spawnProjectile(world, (proj) => {
            proj.id = nextId(world, 'p');
            proj.faction = b.faction;
            proj.element = towerElem;
            proj.x = b.x;
            proj.y = b.y - (isInfernal ? 66 : 44);
            proj.startX = b.x;
            proj.startY = b.y - (isInfernal ? 66 : 44);
            proj.targetX = target!.x;
            proj.targetY = target!.y - 10;
            proj.targetId = target!.id;
            proj.speed = isInfernal ? 390 : 580;
            proj.damage = Math.round(spec.attackDamage! * towerDmgMult);
            proj.isSiege = false;
            proj.splashRadius = spec.splashRadius;
            proj.life = 1.2;
            proj.maxLife = 1.2;
          });
          if (b.faction === 'blue' || getFogStateAt(world, b.x, b.y) === 2) {
            sfxEngine.playElementalAttack(towerElem);
          }
        }
      }
    }
  }
}

function updateUnits(
  world: RTSWorld,
  dt: number,
  spriteRenderers: Record<string, SpriteRenderer>,
  assistOn: boolean,
) {
  const gatherGlobal = getConfig('gatherSpeedMultiplier');

  for (const u of world.units) {
    u.attackTimer = Math.max(0, u.attackTimer - dt);
    u.attackAnimTimer = Math.max(0, u.attackAnimTimer - dt);
    u.hitFlashTimer = Math.max(0, u.hitFlashTimer - dt);
    u.slowTimer = Math.max(0, u.slowTimer - dt);
    u.vx = 0;
    u.vy = 0;

    const speedHeroNearby = world.units.some(
      (h) =>
        h.faction === u.faction &&
        h.id !== u.id &&
        UNIT_SPECS[h.kind].heroAura === 'speed' &&
        Math.hypot(h.x - u.x, h.y - u.y) <= 220 * (h.auraRadiusMult ?? 1),
    );
    const baseSpeed = speedHeroNearby ? u.speed * 1.12 : u.speed;
    const effSpeed = u.slowTimer > 0 ? baseSpeed * 0.6 : baseSpeed;
    let desiredAction: 'idle' | 'move' | 'attack' = 'idle';

    // Stunned units cannot move or attack until stun expires
    const stunned = isStunned(world.elementalStatus, u.id);
    if (stunned) {
      continue;
    }

    // Hero Healing Aura (Sylvan)
    if (UNIT_SPECS[u.kind].heroAura === 'heal') {
      const auraMult = u.auraRadiusMult ?? 1;
      const auraRange = 220 * auraMult;
      const healRate = 6 * auraMult;
      for (const ally of world.units) {
        if (
          ally.faction === u.faction &&
          ally.hp < ally.maxHp &&
          Math.hypot(ally.x - u.x, ally.y - u.y) <= auraRange
        ) {
          ally.hp = Math.min(ally.maxHp, ally.hp + healRate * dt);
        }
      }
    }

    // Companion Pet AI: follows its Hero, heals Hero (if healer pet), and fights alongside Hero!
    if (isPetUnitKind(u.kind)) {
      const hero = world.units.find(
        (h) =>
          h.faction === u.faction &&
          (u.ownerHeroId ? h.id === u.ownerHeroId : isHeroUnitKind(h.kind)),
      );
      if (hero) {
        u.ownerHeroId = hero.id;
        const petSpec = UNIT_SPECS[u.kind];
        const distToHero = Math.hypot(hero.x - u.x, hero.y - u.y);

        // Healing pet (Brote Espinoso) prioritizes healing its wounded Hero
        if (
          petSpec.healPower &&
          hero.hp < hero.maxHp * 0.92 &&
          distToHero <= u.range + 40 &&
          u.attackTimer <= 0
        ) {
          u.facingRight = hero.x >= u.x;
          u.attackTimer = petSpec.attackCooldown;
          u.attackAnimTimer = 0.4;
          desiredAction = 'attack';
          const healAmt = Math.round(
            petSpec.healPower * (1 + u.evoStage * 0.28),
          );
          spawnProjectile(world, (proj) => {
            proj.id = nextId(world, 'p');
            proj.faction = u.faction;
            proj.element = 'plant';
            proj.x = u.x;
            proj.y = u.y - 12;
            proj.startX = u.x;
            proj.startY = u.y - 12;
            proj.targetX = hero.x;
            proj.targetY = hero.y - 10;
            proj.targetId = hero.id;
            proj.speed = 420;
            proj.damage = healAmt;
            proj.isSiege = false;
            proj.isHeal = true;
            proj.life = 1.1;
            proj.maxLife = 1.1;
          });
        } else if (distToHero > 240) {
          // Stay tethered near Hero when Hero moves far away
          u.order = 'move';
          u.targetEntityId = null;
          u.targetX = hero.x + (u.faction === 'blue' ? 36 : -36);
          u.targetY = hero.y - 22;
        } else if (hero.order === 'attack' && hero.targetEntityId) {
          u.order = 'attack';
          u.targetEntityId = hero.targetEntityId;
        } else if (u.order === 'idle' && distToHero > 105) {
          u.order = 'move';
          u.targetX = hero.x + (u.faction === 'blue' ? 36 : -36);
          u.targetY = hero.y - 22;
        }
      }
    }

    // Floramage auto-heals nearby wounded allies when idle
    if (u.kind === 'floramage' && u.order === 'idle') {
      const spec = UNIT_SPECS.floramage;
      let wounded: RTSUnit | null = null;
      let lowestRatio = 0.96;
      for (const ally of world.units) {
        if (ally.faction !== u.faction || ally.id === u.id) continue;
        if (ally.hp >= ally.maxHp) continue;
        const d = Math.hypot(ally.x - u.x, ally.y - u.y);
        if (d <= u.range + 95) {
          const r = ally.hp / Math.max(1, ally.maxHp);
          if (r < lowestRatio) {
            lowestRatio = r;
            wounded = ally;
          }
        }
      }
      if (wounded) {
        const d = Math.hypot(wounded.x - u.x, wounded.y - u.y);
        if (d > u.range) {
          u.vx = ((wounded.x - u.x) / d) * effSpeed;
          u.vy = ((wounded.y - u.y) / d) * effSpeed;
          desiredAction = 'move';
        } else if (u.attackTimer <= 0) {
          u.facingRight = wounded.x >= u.x;
          u.attackTimer = spec.attackCooldown;
          u.attackAnimTimer = 0.42;
          desiredAction = 'attack';
          const healAmt = Math.round(
            (spec.healPower ?? 20) * (1 + u.evoStage * 0.3),
          );
          spawnProjectile(world, (proj) => {
            proj.id = nextId(world, 'p');
            proj.faction = u.faction;
            proj.element = 'plant';
            proj.x = u.x;
            proj.y = u.y - 16;
            proj.startX = u.x;
            proj.startY = u.y - 16;
            proj.targetX = wounded!.x;
            proj.targetY = wounded!.y - 10;
            proj.targetId = wounded!.id;
            proj.speed = 410;
            proj.damage = healAmt;
            proj.isSiege = false;
            proj.isHeal = true;
            proj.life = 1.2;
            proj.maxLife = 1.2;
          });
        }
      }
    }

    // Auto-acquire nearby enemies when idle (combat units + close self-defense for Brutos)
    if (u.order === 'idle' && desiredAction === 'idle') {
      const aggroRange = u.kind === 'bruto' ? 135 : Math.max(220, u.range + 95);
      const nearestEnemy = findNearestHostile(world, u.faction, u.x, u.y, aggroRange);
      if (nearestEnemy) {
        u.order = 'attack';
        u.targetEntityId = nearestEnemy.id;
      }
    }

    // --- HANDLE ORDERS ---
    if (u.order === 'move') {
      const dx = u.targetX - u.x;
      const dy = u.targetY - u.y;
      const dist = Math.hypot(dx, dy);
      if (dist <= 12) {
        u.order = 'idle';
      } else {
        u.vx = (dx / dist) * effSpeed;
        u.vy = (dy / dist) * effSpeed;
        desiredAction = 'move';
      }
    } else if (u.order === 'gather' && u.kind === 'bruto') {
      const res = world.resources.find(
        (r) => r.id === u.targetResourceId && r.amount > 0,
      );
      if (!res) {
        assignWorkerToNearest(world, u, u.carryType ?? undefined);
        if (!u.targetResourceId) u.order = 'idle';
      } else {
        const dist = Math.hypot(res.x - u.x, res.y - u.y);
        const reach = res.radius + u.radius + 14;
        if (dist > reach) {
          u.vx = ((res.x - u.x) / dist) * effSpeed;
          u.vy = ((res.y - u.y) / dist) * effSpeed;
          desiredAction = 'move';
        } else {
          u.facingRight = res.x >= u.x;
          desiredAction = 'attack';
          const upMult = world.factions[u.faction].upgrades.gather_up ? 1.25 : 1.0;
          const assistBoost = assistOn && u.faction === 'blue' ? 1.15 : 1.0;
          u.gatherTimer += dt * gatherGlobal * upMult * assistBoost;
          if (Math.random() < dt * 4.5) {
            res.shakeTimer = 0.14;
            emitParticles(
              world,
              res.x + (Math.random() - 0.5) * 20,
              res.y - 8,
              RESOURCE_LABELS[res.type].color,
              2,
              50,
              4,
              0.35,
            );
          }
          if (u.gatherTimer >= WORKER_GATHER_DURATION) {
            u.gatherTimer = 0;
            const take = Math.min(WORKER_CARRY_CAPACITY, res.amount);
            res.amount -= take;
            u.carryType = res.type;
            u.carryAmount = take;
            u.order = 'return';
          }
        }
      }
    } else if (u.order === 'return' && u.kind === 'bruto') {
      // Find nearest completed dropoff building (Bastión Principal or Almacén Elemental)
      let dropoff: RTSBuilding | null = null;
      let bestDropD = Infinity;
      for (const b of world.buildings) {
        if (
          b.faction === u.faction &&
          !b.underConstruction &&
          BUILDING_SPECS[b.kind].isDropoff
        ) {
          const d = Math.hypot(b.x - u.x, b.y - u.y);
          if (d < bestDropD) {
            bestDropD = d;
            dropoff = b;
          }
        }
      }
      if (!dropoff) {
        u.order = 'idle';
      } else {
        const dist = Math.hypot(dropoff.x - u.x, dropoff.y - u.y);
        const reach = dropoff.radius + u.radius + 18;
        if (dist > reach) {
          u.vx = ((dropoff.x - u.x) / dist) * effSpeed;
          u.vy = ((dropoff.y - u.y) / dist) * effSpeed;
          desiredAction = 'move';
        } else {
          if (u.carryType && u.carryAmount > 0) {
            world.factions[u.faction].resources[u.carryType] += u.carryAmount;
            if (u.faction === 'blue') {
              world.score += Math.round(u.carryAmount * 0.5);
              addFloatingText(
                world,
                dropoff.x + (Math.random() - 0.5) * 35,
                dropoff.y - 45,
                `+${u.carryAmount} ${RESOURCE_LABELS[u.carryType].short}`,
                RESOURCE_LABELS[u.carryType].color,
                0.85,
              );
              gameAudio.playCoinPickup();
            }
          }
          u.carryAmount = 0;
          if (u.targetResourceId) {
            u.order = 'gather';
          } else {
            assignWorkerToNearest(world, u, u.carryType ?? undefined);
          }
        }
      }
    } else if (u.order === 'build' && u.kind === 'bruto') {
      const b = world.buildings.find(
        (item) => item.id === u.targetEntityId && item.faction === u.faction,
      );
      if (!b || (!b.underConstruction && b.hp >= b.maxHp)) {
        u.order = 'idle';
        u.targetEntityId = null;
        assignWorkerToNearest(world, u);
      } else {
        const dist = Math.hypot(b.x - u.x, b.y - u.y);
        const reach = b.radius + u.radius + 18;
        if (dist > reach) {
          u.vx = ((b.x - u.x) / dist) * effSpeed;
          u.vy = ((b.y - u.y) / dist) * effSpeed;
          desiredAction = 'move';
        } else {
          u.facingRight = b.x >= u.x;
          desiredAction = 'attack';
          const upMult = world.factions[u.faction].upgrades.gather_up ? 1.25 : 1.0;
          const work = BUILDING_CONSTRUCTION_RATE * upMult * dt;
          b.hp = Math.min(b.maxHp, b.hp + work);
          if (b.underConstruction) {
            b.buildProgress = clamp(b.hp / b.maxHp, 0, 1);
            if (Math.random() < dt * 6) {
              emitParticles(world, b.x + (Math.random() - 0.5) * 40, b.y, THEME.gold, 2, 55, 4, 0.35);
            }
            if (b.hp >= b.maxHp) {
              b.underConstruction = false;
              b.buildProgress = 1;
              world.factions[b.faction].buildingsBuilt += 1;
              emitParticles(world, b.x, b.y - 16, THEME.goldLight, 18, 95, 5, 0.65);
              if (b.faction === 'blue') {
                world.score += 100;
                addFloatingText(
                  world,
                  b.x,
                  b.y - 50,
                  `¡${BUILDING_SPECS[b.kind].name} listo!`,
                  THEME.goldLight,
                  1.05,
                );
                sfxEngine.playBuildComplete();
              }
            }
          }
        }
      }
    } else if (u.order === 'attack') {
      const targetUnit = world.units.find(
        (other) => other.id === u.targetEntityId && other.faction !== u.faction,
      );
      const targetBuilding = !targetUnit
        ? world.buildings.find(
            (b) => b.id === u.targetEntityId && b.faction !== u.faction,
          )
        : undefined;

      const tx = targetUnit?.x ?? targetBuilding?.x;
      const ty = targetUnit?.y ?? targetBuilding?.y;
      const tRadius = targetUnit?.radius ?? targetBuilding?.radius ?? 0;

      if (tx === undefined || ty === undefined) {
        const nextTarget = findNearestHostile(world, u.faction, u.x, u.y, 320);
        if (nextTarget) {
          u.targetEntityId = nextTarget.id;
        } else {
          u.order = 'idle';
          u.targetEntityId = null;
        }
      } else {
        const dist = Math.hypot(tx - u.x, ty - u.y);
        // Elite units cast telegraphed AoE abilities during combat (scaled gently with Era/pop)
        if (u.isElite && dist <= 240) {
          u.eliteAbilityTimer = (u.eliteAbilityTimer ?? 4.8) - dt;
          if (u.eliteAbilityTimer <= 0) {
            const pressure = getPlayerProgressPressure(world);
            u.eliteAbilityTimer = clamp(7.8 - pressure * 2.2, 5.2, 7.8);
            const spec = UNIT_SPECS[u.kind];
            spawnTelegraph(world.waveEvents, {
              x: tx,
              y: ty,
              radius: 74,
              kind: spec.isRanged ? 'nova' : 'shockslam',
              damage: Math.round(u.attack * (1.25 + pressure * 0.35)),
              duration: clamp(1.6 - pressure * 0.18, 1.38, 1.6),
              faction: u.faction,
              label: spec.isRanged ? 'Nova Élite' : 'Onda Sísmica',
            });
          }
        }
        const effRange = u.range + tRadius;
        if (dist > effRange) {
          u.vx = ((tx - u.x) / dist) * effSpeed;
          u.vy = ((ty - u.y) / dist) * effSpeed;
          desiredAction = 'move';
        } else {
          u.facingRight = tx >= u.x;
          desiredAction = u.attackAnimTimer > 0 ? 'attack' : 'idle';
          if (u.attackTimer <= 0) {
            const spec = UNIT_SPECS[u.kind];
            u.attackTimer = spec.attackCooldown * (u.attackCooldownMult ?? 1);
            u.attackAnimTimer = 0.42;
            desiredAction = 'attack';
            performUnitAttack(world, u, targetUnit, targetBuilding);
          }
        }
      }
    }

    // --- BOIDS SEPARATION (smooth anti-overlap) ---
    let sepX = 0;
    let sepY = 0;
    for (const other of world.units) {
      if (other.id === u.id) continue;
      const dx = u.x - other.x;
      const dy = u.y - other.y;
      const dist = Math.hypot(dx, dy);
      const minDist = u.radius + other.radius + 4;
      if (dist > 0.01 && dist < minDist) {
        const push = ((minDist - dist) / minDist) * 115;
        sepX += (dx / dist) * push;
        sepY += (dy / dist) * push;
      } else if (dist <= 0.01) {
        sepX += (Math.random() - 0.5) * 40;
        sepY += (Math.random() - 0.5) * 40;
      }
    }

    // Gentle building push-out
    for (const b of world.buildings) {
      const dx = u.x - b.x;
      const dy = u.y - b.y;
      const dist = Math.hypot(dx, dy);
      const minDist = u.radius + b.radius + 4;
      if (dist < minDist) {
        const nx = dist > 0.01 ? dx / dist : 1;
        const ny = dist > 0.01 ? dy / dist : 0;
        const push = (minDist - dist) * 6;
        sepX += nx * push;
        sepY += ny * push;
      }
    }

    u.x = clamp(u.x + (u.vx + sepX) * dt, 35, world.width - 35);
    u.y = clamp(u.y + (u.vy + sepY) * dt, 35, world.height - 35);

    if (Math.abs(u.vx) > 2) {
      u.facingRight = u.vx > 0;
    }

    if (desiredAction === 'move') {
      u.bobPhase += dt * 9;
    }

    // Advance sprite animation state
    const rendererKey =
      u.evoStage >= 2 &&
      (u.kind === 'draconis' || u.kind === 'aquarius' || u.kind === 'botanicus')
        ? `${u.kind}_rex`
        : u.kind;
    const renderer = spriteRenderers[rendererKey];
    if (renderer) {
      if (u.animState.currentAction !== desiredAction) {
        u.animState = {
          currentAction: desiredAction,
          currentFrame: 0,
          timer: 0,
        };
      }
      u.animState = renderer.getNextState(u.animState, dt);
    }
  }
}

function findNearestHostile(
  world: RTSWorld,
  myFaction: Faction,
  x: number,
  y: number,
  maxDist: number,
): {id: string; x: number; y: number} | null {
  let best: {id: string; x: number; y: number} | null = null;
  let bestD = maxDist;
  for (const u of world.units) {
    if (u.faction === myFaction) continue;
    const d = Math.hypot(u.x - x, u.y - y);
    if (d < bestD) {
      bestD = d;
      best = u;
    }
  }
  if (best) return best;
  for (const b of world.buildings) {
    if (b.faction === myFaction) continue;
    const d = Math.hypot(b.x - x, b.y - y);
    if (d < bestD) {
      bestD = d;
      best = b;
    }
  }
  return best;
}

function performUnitAttack(
  world: RTSWorld,
  attacker: RTSUnit,
  targetUnit?: RTSUnit,
  targetBuilding?: RTSBuilding,
) {
  const spec = UNIT_SPECS[attacker.kind];
  const isRanged = Boolean(spec.isRanged);
  const tx = targetUnit?.x ?? targetBuilding?.x ?? attacker.x;
  const ty = targetUnit?.y ?? targetBuilding?.y ?? attacker.y;
  const targetId = targetUnit?.id ?? targetBuilding?.id ?? '';
  const visible =
    attacker.faction === 'blue' || getFogStateAt(world, attacker.x, attacker.y) === 2;
  const hasObelisco = world.buildings.some(
    (b) => b.faction === attacker.faction && b.kind === 'obelisco' && !b.underConstruction,
  );
  const hasHeroAtkAura = world.units.some(
    (h) =>
      h.faction === attacker.faction &&
      h.id !== attacker.id &&
      UNIT_SPECS[h.kind].heroAura === 'attack' &&
      Math.hypot(h.x - attacker.x, h.y - attacker.y) <= 220 * (h.auraRadiusMult ?? 1),
  );
  const dmgMult = (hasObelisco ? 1.15 : 1.0) * (hasHeroAtkAura ? 1.12 : 1.0);
  const effectiveAttack = Math.round(attacker.attack * dmgMult);

  if (isRanged) {
    const speedMap: Partial<Record<UnitKind, number>> = {
      bruto: 320,
      draconis: 320,
      aquarius: 430,
      botanicus: 370,
      sparklet: 600,
      pyroclast: 340,
      cryomancer: 460,
      floramage: 390,
      voltstriker: 640,
      terralith: 290,
      aetherion: 420,
      nerida: 460,
      sylvan: 390,
      zephyr: 640,
      fenix_brasita: 380,
      brote_espinoso: 410,
      halcon_voltio: 650,
      vespera: 370,
      korgath: 320,
      cuervo_sombra: 620,
      espectro_hielo: 450,
      acechador_abismo: 490,
    };
    const proj = spawnProjectile(world, (proj) => {
      proj.id = nextId(world, 'p');
      proj.faction = attacker.faction;
      proj.element = attacker.element;
      proj.x = attacker.x;
      proj.y = attacker.y - 16;
      proj.startX = attacker.x;
      proj.startY = attacker.y - 16;
      proj.targetX = tx;
      proj.targetY = ty - 10;
      proj.targetId = targetId;
      proj.speed = speedMap[attacker.kind] ?? 430;
      proj.damage = effectiveAttack;
      proj.isSiege =
        attacker.kind === 'terralith' ||
        attacker.kind === 'aetherion' ||
        attacker.kind === 'korgath';
      proj.splashRadius = spec.splashRadius;
      proj.slowDuration = spec.slowDuration;
      proj.chainTargets = spec.chainTargets;
      proj.buildingMultiplier = spec.buildingMultiplier;
      proj.life = 1.5;
      proj.maxLife = 1.5;
    });
    if (proj && attacker.reactionPowerMult && attacker.reactionPowerMult !== 1) {
      projectileReactionMult.set(proj.id, attacker.reactionPowerMult);
    }
    if (visible) {
      sfxEngine.playElementalAttack(attacker.element);
    }
  } else {
    // Immediate melee hit (also applies melee slowDuration e.g. Lobo Glacial)
    applyDamage(
      world,
      attacker.faction,
      attacker.element,
      effectiveAttack,
      targetId,
      false,
      spec.slowDuration,
      spec.buildingMultiplier,
      false,
      attacker.reactionPowerMult ?? 1,
    );
    if (visible) {
      sfxEngine.playElementalAttack(attacker.element);
    }
  }
}

function updateProjectiles(world: RTSWorld, dt: number) {
  const count = world.projectiles.length;
  for (let i = 0; i < count; i++) {
    const p = world.projectiles[i];
    if (p.life <= 0) continue;
    p.life -= dt;
    if (p.life <= 0) {
      projectileReactionMult.delete(p.id);
      continue;
    }

    // Track target slightly for crisp hit feel
    const tUnit = world.units.find((u) => u.id === p.targetId);
    const tBld = !tUnit
      ? world.buildings.find((b) => b.id === p.targetId)
      : undefined;
    if (tUnit) {
      p.targetX = tUnit.x;
      p.targetY = tUnit.y - 10;
    } else if (tBld) {
      p.targetX = tBld.x;
      p.targetY = tBld.y - 10;
    }

    const dx = p.targetX - p.x;
    const dy = p.targetY - p.y;
    const dist = Math.hypot(dx, dy);
    const step = p.speed * dt;
    if (dist <= step + 14) {
      if (p.isHeal) {
        if (tUnit && tUnit.faction === p.faction) {
          tUnit.hp = Math.min(tUnit.maxHp, tUnit.hp + p.damage);
          emitElementalImpact(
            world.vfx,
            bindParticleSpawner(world),
            tUnit.x,
            tUnit.y - 12,
            'plant',
            0.7,
          );
          if (tUnit.faction === 'blue') {
            const healPopup = formatDamagePopup(p.damage, 'plant', {isHeal: true});
            addFloatingText(
              world,
              tUnit.x,
              tUnit.y - 28,
              healPopup.text,
              healPopup.color,
              healPopup.scale,
              healPopup.maxLife,
            );
          }
        }
        p.life = 0;
        continue;
      }

      const impactX = p.targetX;
      const impactY = p.targetY;
      const projReactionMult = projectileReactionMult.get(p.id) ?? 1;
      projectileReactionMult.delete(p.id);
      applyDamage(
        world,
        p.faction,
        p.element,
        p.damage,
        p.targetId,
        p.isSiege,
        p.slowDuration,
        p.buildingMultiplier,
        false,
        projReactionMult,
      );

      // Area splash damage (Pyroclast, Torre Infernal, Aetherion)
      if (p.splashRadius && p.splashRadius > 0) {
        const splashColor = p.element === 'arcane' ? THEME.arcane : THEME.fire;
        spawnShockwaveRing(world.vfx, impactX, impactY, p.splashRadius, splashColor, {
          duration: 0.32,
          lineWidth: 2.8,
        });
        emitElementalImpact(
          world.vfx,
          bindParticleSpawner(world),
          impactX,
          impactY,
          p.element,
          1.25,
        );
        const splashTargets = world.units
          .filter(
            (u) =>
              u.faction !== p.faction &&
              u.id !== p.targetId &&
              Math.hypot(u.x - impactX, u.y - impactY) <= p.splashRadius!,
          )
          .map((u) => u.id);
        for (const sid of splashTargets) {
          applyDamage(
            world,
            p.faction,
            p.element,
            Math.round(p.damage * 0.6),
            sid,
            false,
            p.slowDuration,
          );
        }
      }

      // Chain lightning jumps (Voltstriker)
      if (p.chainTargets && p.chainTargets > 0) {
        const nearbyUnits = world.units
          .filter(
            (u) =>
              u.faction !== p.faction &&
              u.id !== p.targetId &&
              Math.hypot(u.x - impactX, u.y - impactY) <= 145,
          )
          .sort(
            (a, b) =>
              Math.hypot(a.x - impactX, a.y - impactY) -
              Math.hypot(b.x - impactX, b.y - impactY),
          )
          .slice(0, p.chainTargets);
        let prevX = impactX;
        let prevY = impactY;
        const nearbyIds = nearbyUnits.map((u) => {
          spawnLightningBolt(world.vfx, prevX, prevY, u.x, u.y - 10, {
            color: '#fef9c3',
            glowColor: THEME.lightning,
            width: 2.4,
            duration: 0.18,
          });
          prevX = u.x;
          prevY = u.y - 10;
          return u.id;
        });
        for (const cid of nearbyIds) {
          applyDamage(
            world,
            p.faction,
            'lightning',
            Math.round(p.damage * 0.65),
            cid,
            false,
          );
        }
      }

      p.life = 0;
    } else {
      const vx = (dx / dist) * p.speed;
      const vy = (dy / dist) * p.speed;
      p.x += (dx / dist) * step;
      p.y += (dy / dist) * step;
      if (!p.isHeal && (p.faction === 'blue' || getFogStateAt(world, p.x, p.y) === 2)) {
        emitProjectileTrail(
          world.vfx,
          bindParticleSpawner(world),
          p.x,
          p.y,
          vx,
          vy,
          p.element,
        );
      }
    }
  }
  world.pools.projectiles.releaseWhere(world.projectiles, isProjectileExpired);
}

function applyDamage(
  world: RTSWorld,
  attackerFaction: Faction,
  attackerElement: ElementType,
  rawDamage: number,
  targetId: string,
  isSiege: boolean,
  slowDuration?: number,
  buildingMultiplier?: number,
  fromReaction = false,
  reactionPowerMult = 1,
) {
  const uIdx = world.units.findIndex((u) => u.id === targetId);
  if (uIdx !== -1) {
    const target = world.units[uIdx];
    const tx = target.x;
    const ty = target.y;
    const targetVisible =
      target.faction === 'blue' || getFogStateAt(world, tx, ty) === 2;

    const {mult, label} = getElementalMultiplier(
      attackerElement,
      target.element,
      false,
    );
    const shredMult = getArmorShredMultiplier(world.elementalStatus, target.id);
    const isCrit =
      !fromReaction &&
      attackerElement !== 'worker' &&
      (Math.random() < 0.12 || (mult > 1.0 && Math.random() < 0.2));
    const critMult = isCrit ? 1.35 : 1.0;

    const dmg = Math.max(
      2,
      Math.round((rawDamage * mult * shredMult - target.defense * 0.45) * critMult),
    );
    target.hp -= dmg;
    target.hitFlashTimer = 0.14;
    if (slowDuration && slowDuration > 0) {
      target.slowTimer = Math.max(target.slowTimer, slowDuration);
    }

    if (attackerFaction === 'blue') {
      recordDamage(world.matchStats, attackerElement, dmg);
    }

    // Evaluate Elemental Reactions (priming + 6 tactical combos with ICD)
    const reactionOutcome = !fromReaction
      ? applyElementalHit(
          world.elementalStatus,
          target.id,
          attackerElement,
          dmg,
          world.time,
          attackerFaction,
        )
      : {triggered: null, primedApplied: false};

    const triggered = reactionOutcome.triggered;
    if (triggered) {
      if (reactionPowerMult !== 1 && triggered.bonusDamage > 0) {
        triggered.bonusDamage = Math.round(
          triggered.bonusDamage * reactionPowerMult,
        );
      }
      target.primedElement = null;
      if (triggered.bonusDamage > 0) {
        target.hp -= triggered.bonusDamage;
        if (attackerFaction === 'blue') {
          recordDamage(world.matchStats, attackerElement, triggered.bonusDamage);
        }
      }
      if (triggered.slowSec > 0) {
        target.slowTimer = Math.max(target.slowTimer, triggered.slowSec);
      }
      if (attackerFaction === 'blue') {
        recordReaction(world.matchStats, triggered.reactionId);
        world.score += 35;
      }
      world.recentReaction = {
        id: triggered.reactionId,
        name: triggered.label,
        color: triggered.color,
        timer: 3.4,
        maxTimer: 3.4,
      };
      emitReactionVfx(
        world.vfx,
        bindParticleSpawner(world),
        tx,
        ty - 10,
        triggered.reactionId,
        triggered.color,
        triggered.aoeRadius,
      );
      if (targetVisible || attackerFaction === 'blue') {
        const popup = formatDamagePopup(
          dmg + triggered.bonusDamage,
          attackerElement,
          {isCrit, reactionLabel: triggered.label},
        );
        addFloatingText(
          world,
          tx,
          ty - 38,
          popup.text,
          triggered.color,
          popup.scale,
          popup.maxLife,
        );
        triggerHitStop(world.vfx, HIT_STOP_PRESETS.reaction, 2);
        addScreenTrauma(world.vfx, 0.32);
        sfxEngine.playReaction(triggered.reactionId);
      }
    } else {
      target.primedElement = getPrimedElement(world.elementalStatus, target.id);
      emitElementalImpact(
        world.vfx,
        bindParticleSpawner(world),
        tx,
        ty - 12,
        attackerElement,
        isCrit ? 1.35 : 0.85,
      );
      if (targetVisible) {
        if (isCrit || label) {
          const popup = formatDamagePopup(dmg, attackerElement, {isCrit});
          addFloatingText(
            world,
            tx,
            ty - 34,
            label ? `${popup.text} ${label}` : popup.text,
            popup.color,
            popup.scale,
            popup.maxLife,
          );
        } else if (attackerFaction === 'blue' || target.faction === 'blue') {
          const popup = formatDamagePopup(dmg, attackerElement);
          addFloatingText(
            world,
            tx + (Math.random() - 0.5) * 14,
            ty - 26,
            popup.text,
            popup.color,
            popup.scale * 0.9,
            popup.maxLife,
          );
        }
        if (isCrit) {
          triggerHitStop(world.vfx, HIT_STOP_PRESETS.crit, 1);
          addScreenTrauma(world.vfx, 0.16);
        }
        sfxEngine.playHit(attackerElement, isCrit);
      }
    }

    if (target.faction === 'blue') {
      triggerUnderAttackAlert(world, tx, ty);
    } else if (target.faction === 'red') {
      world.ai.defendTargetId =
        findNearestHostile(world, 'red', tx, ty, 260)?.id ?? null;
    }

    // Bruto workers automatically fight back at close range when struck (unless ordered to move/build)
    if (
      target.hp > 0 &&
      target.kind === 'bruto' &&
      (target.order === 'idle' || target.order === 'gather')
    ) {
      const attackerNear = findNearestHostile(
        world,
        target.faction,
        tx,
        ty,
        175,
      );
      if (attackerNear) {
        target.order = 'attack';
        target.targetEntityId = attackerNear.id;
      }
    }

    if (target.hp <= 0) {
      handleUnitDeath(world, target.id, attackerFaction);
    }

    // Apply secondary reaction AoE, lightning chains, and ally healing safely after primary resolution
    if (triggered) {
      if (triggered.chainCount > 0) {
        const chainTargets = world.units
          .filter(
            (u) =>
              u.faction !== attackerFaction &&
              u.id !== targetId &&
              Math.hypot(u.x - tx, u.y - ty) <= triggered.aoeRadius,
          )
          .sort(
            (a, b) =>
              Math.hypot(a.x - tx, a.y - ty) - Math.hypot(b.x - tx, b.y - ty),
          )
          .slice(0, triggered.chainCount);
        let px = tx;
        let py = ty - 10;
        const chainIds = chainTargets.map((u) => {
          spawnLightningBolt(world.vfx, px, py, u.x, u.y - 10, {
            color: '#e0f2fe',
            glowColor: triggered.color,
            width: 2.6,
            duration: 0.22,
          });
          px = u.x;
          py = u.y - 10;
          return u.id;
        });
        for (const cid of chainIds) {
          applyDamage(
            world,
            attackerFaction,
            'lightning',
            Math.max(8, Math.round(triggered.bonusDamage * 0.75)),
            cid,
            false,
            triggered.slowSec > 0 ? triggered.slowSec : undefined,
            undefined,
            true,
          );
        }
      } else if (
        triggered.aoeRadius > 0 &&
        triggered.bonusDamage > 0 &&
        triggered.allyHeal === 0
      ) {
        const aoeIds = world.units
          .filter(
            (u) =>
              u.faction !== attackerFaction &&
              u.id !== targetId &&
              Math.hypot(u.x - tx, u.y - ty) <= triggered.aoeRadius,
          )
          .map((u) => u.id);
        for (const aid of aoeIds) {
          applyDamage(
            world,
            attackerFaction,
            attackerElement,
            Math.max(6, Math.round(triggered.bonusDamage * 0.65)),
            aid,
            false,
            triggered.slowSec > 0 ? triggered.slowSec : undefined,
            undefined,
            true,
          );
        }
      }

      if (triggered.allyHeal > 0) {
        for (const ally of world.units) {
          if (
            ally.faction === attackerFaction &&
            ally.hp < ally.maxHp &&
            Math.hypot(ally.x - tx, ally.y - ty) <= triggered.aoeRadius
          ) {
            ally.hp = Math.min(ally.maxHp, ally.hp + triggered.allyHeal);
            emitParticles(world, ally.x, ally.y - 12, '#34d399', 4, 45, 4, 0.45);
            if (ally.faction === 'blue') {
              const healPop = formatDamagePopup(triggered.allyHeal, 'plant', {
                isHeal: true,
              });
              addFloatingText(
                world,
                ally.x,
                ally.y - 26,
                healPop.text,
                healPop.color,
                healPop.scale,
                healPop.maxLife,
              );
            }
          }
        }
      }
    }
    return;
  }

  const bIdx = world.buildings.findIndex((b) => b.id === targetId);
  if (bIdx !== -1) {
    const b = world.buildings[bIdx];
    const {mult, label} = getElementalMultiplier(
      attackerElement,
      'worker',
      true,
      buildingMultiplier,
    );
    const dmg = Math.max(4, Math.round(rawDamage * mult));
    b.hp -= dmg;
    b.hitFlashTimer = 0.14;

    if (attackerFaction === 'blue') {
      recordDamage(world.matchStats, attackerElement, dmg);
    }

    emitElementalImpact(
      world.vfx,
      bindParticleSpawner(world),
      b.x + (Math.random() - 0.5) * 30,
      b.y - 14,
      attackerElement,
      isSiege ? 1.5 : 0.9,
    );
    if (isSiege) {
      world.screenShake = Math.max(world.screenShake, 6);
      addScreenTrauma(world.vfx, 0.34);
      if (getFogStateAt(world, b.x, b.y) >= 1) {
        sfxEngine.playHit('siege', true);
      }
    } else if (getFogStateAt(world, b.x, b.y) >= 1) {
      sfxEngine.playHit(attackerElement, false);
    }
    if (label && getFogStateAt(world, b.x, b.y) >= 1) {
      addFloatingText(world, b.x, b.y - 52, label, THEME.goldLight, 1.15);
    }

    if (b.faction === 'blue') {
      triggerUnderAttackAlert(world, b.x, b.y);
    } else if (b.faction === 'red') {
      world.ai.defendTargetId =
        findNearestHostile(world, 'red', b.x, b.y, 380)?.id ?? null;
    }

    if (b.hp <= 0) {
      emitParticles(world, b.x, b.y - 10, '#fb923c', 28, 165, 7, 0.85);
      emitParticles(world, b.x, b.y - 10, '#fef08a', 16, 130, 5, 0.65);
      spawnShockwaveRing(world.vfx, b.x, b.y - 8, 120, '#fb923c', {
        duration: 0.55,
        lineWidth: 4.5,
      });
      world.screenShake = Math.max(world.screenShake, 11);
      addScreenTrauma(world.vfx, 0.65);
      triggerHitStop(world.vfx, HIT_STOP_PRESETS.bossDeath, 3);
      sfxEngine.playUnitDeath(true);
      world.buildings.splice(bIdx, 1);
      world.factions[attackerFaction].buildingsDestroyed += 1;
      if (attackerFaction === 'blue') {
        world.score += b.kind === 'bastion' ? 1200 : 250;
      }
    }
  }
}

// ============================================================================
// AUTONOMOUS RIVAL AI (RED FACTION)
// ============================================================================

function updateAI(world: RTSWorld, dt: number, assistOn: boolean) {
  const ai = world.ai;
  const red = world.factions.red;
  const blue = world.factions.blue;
  const levelSpec = getLevelSpec(world.level);
  const pressure = getPlayerProgressPressure(world);
  const baseAggression =
    getConfig('aiAggression') * levelSpec.aiAggression * (assistOn ? 0.8 : 1.0);
  // Gentler in Era 1 / low pop (~0.58x), ramping smoothly to ~1.35x in Era 5 / large army
  const progressMult = 0.58 + pressure * 0.62;
  const aggression = baseAggression * progressMult;
  const trickleScale = 0.52 + pressure * 0.68;
  const trickle = baseAggression * levelSpec.aiResourceTrickleMult * trickleScale;
  const redBastion = world.buildings.find(
    (b) => b.faction === 'red' && b.kind === 'bastion',
  );
  if (!redBastion) return;

  // Small steady resource trickle so AI stays competitive even if a node depletes
  red.resources.bayas += dt * 4.5 * trickle;
  red.resources.madera += dt * 4.5 * trickle;
  red.resources.piedra += dt * 2.8 * trickle;
  red.resources.polvo += dt * 3.4 * trickle;

  ai.thinkTimer -= dt;
  ai.waveTimer -= dt * aggression;
  ai.eraTimer -= dt * aggression;

  if (ai.thinkTimer <= 0) {
    // Slower AI cadence in Era 1 / small village (4.2s), tightening to 2.0s as player expands
    ai.thinkTimer = clamp(4.2 - pressure * 2.0, 2.0, 4.2);

    // 1. Keep workers busy
    const redWorkers = world.units.filter(
      (u) => u.faction === 'red' && u.kind === 'bruto',
    );
    const desiredOrder: ResourceType[] = ['bayas', 'madera', 'polvo', 'piedra'];
    redWorkers.forEach((w, idx) => {
      if (w.order === 'idle') {
        assignWorkerToNearest(world, w, desiredOrder[idx % desiredOrder.length]);
      }
    });

    // 2. Train workers progressively (4 in early game -> 6 in mid/late) & revive Boss Hero
    const maxWorkers = pressure < 0.2 ? 4 : pressure < 0.5 ? 5 : 6;
    const redHeroAlive = world.units.some(
      (u) => u.faction === 'red' && isHeroUnitKind(u.kind),
    );
    if (!redHeroAlive && redBastion.queue.length === 0) {
      reviveFactionHero(world, 'red');
    } else if (redWorkers.length < maxWorkers && redBastion.queue.length === 0) {
      queueUnitTraining(world, 'red', redBastion.id, 'bruto');
    }

    // 3. Build structures progressively around Red Base
    const redDojo = world.buildings.find(
      (b) => b.faction === 'red' && b.kind === 'dojo',
    );
    const redAlmacen = world.buildings.find(
      (b) => b.faction === 'red' && b.kind === 'almacen',
    );
    const redSantuario = world.buildings.find(
      (b) => b.faction === 'red' && b.kind === 'santuario',
    );
    const redLab = world.buildings.find(
      (b) => b.faction === 'red' && b.kind === 'laboratorio',
    );
    const redTowers = world.buildings.filter(
      (b) => b.faction === 'red' && b.kind === 'torre',
    );
    const redInfernals = world.buildings.filter(
      (b) => b.faction === 'red' && b.kind === 'torre_infernal',
    );
    const redObelisco = world.buildings.find(
      (b) => b.faction === 'red' && b.kind === 'obelisco',
    );
    const {pop, maxPop} = getFactionPop(world, 'red');

    const tryBuildNearBase = (kind: BuildingKind, ox: number, oy: number) => {
      for (let attempt = 0; attempt < 10; attempt++) {
        const angle = (attempt / 10) * Math.PI * 2;
        const bx = redBastion.x + ox + Math.cos(angle) * (attempt * 36);
        const by = redBastion.y + oy + Math.sin(angle) * (attempt * 36);
        if (isPlacementValid(world, kind, bx, by, 'red')) {
          return placeBuildingAt(world, 'red', kind, bx, by);
        }
      }
      return false;
    };

    if (pop >= maxPop - 2 && maxPop < 55) {
      tryBuildNearBase('refugio', -185, 110);
    }
    if (!redDojo) {
      tryBuildNearBase('dojo', -205, 165);
    }
    if (!redAlmacen && world.time > 35) {
      tryBuildNearBase('almacen', 140, 120);
    }
    if (red.era >= 2 && !redSantuario) {
      tryBuildNearBase('santuario', -260, 195);
    }
    if (red.era >= 2 && !redLab) {
      tryBuildNearBase('laboratorio', -95, 220);
    }
    if (red.era >= 2 && redTowers.length < 3) {
      tryBuildNearBase(
        'torre',
        redTowers.length === 0 ? -245 : redTowers.length === 1 ? -130 : -310,
        redTowers.length === 0 ? 40 : redTowers.length === 1 ? 250 : 120,
      );
    }
    if (red.era >= 4 && redInfernals.length < 2) {
      tryBuildNearBase(
        'torre_infernal',
        redInfernals.length === 0 ? -295 : -190,
        redInfernals.length === 0 ? 220 : 295,
      );
    }
    if (red.era >= 5 && !redObelisco) {
      tryBuildNearBase('obelisco', -115, 315);
    }

    // 4. Advance Era (I -> V) & research upgrades (avoid rushing far ahead of Era 1 / small village)
    const canAdvanceEra =
      red.era < 5 &&
      (red.era <= blue.era || pressure >= 0.35 || world.time >= 240);
    if (ai.eraTimer <= 0 && canAdvanceEra) {
      if (advanceFactionEra(world, 'red')) {
        ai.eraTimer = Math.max(80, 128 - world.level * 6 - pressure * 24);
      }
    }
    if (redLab && !redLab.underConstruction) {
      if (!red.upgrades.evo_major && red.era >= 2) {
        researchFactionUpgrade(world, 'red', 'evo_major', assistOn);
      } else if (!red.upgrades.attack_up && red.era >= 2) {
        researchFactionUpgrade(world, 'red', 'attack_up', assistOn);
      } else if (!red.upgrades.defense_up && red.era >= 2) {
        researchFactionUpgrade(world, 'red', 'defense_up', assistOn);
      } else if (!red.upgrades.evo_rex && red.era >= 3) {
        researchFactionUpgrade(world, 'red', 'evo_rex', assistOn);
      } else if (!red.upgrades.fortify_walls && red.era >= 3) {
        researchFactionUpgrade(world, 'red', 'fortify_walls', assistOn);
      } else if (!red.upgrades.evo_omega && red.era >= 4) {
        researchFactionUpgrade(world, 'red', 'evo_omega', assistOn);
      } else if (!red.upgrades.attack_up_2 && red.era >= 4) {
        researchFactionUpgrade(world, 'red', 'attack_up_2', assistOn);
      } else if (!red.upgrades.evo_apex && red.era >= 5) {
        researchFactionUpgrade(world, 'red', 'evo_apex', assistOn);
      }
    }

    // 5. Train differentiated Legión del Eclipse army at Dojo & Santuario (slower queue in early game)
    const maxTrainQueue = pressure < 0.25 ? 1 : 2;
    if (
      redDojo &&
      !redDojo.underConstruction &&
      redDojo.queue.length < maxTrainQueue
    ) {
      const pool: UnitKind[] =
        red.era >= 3
          ? [
              'imp_sombrio',
              'imp_sombrio',
              'acechador_abismo',
              'acechador_abismo',
              'pyroclast',
              'terralith',
            ]
          : red.era >= 2
            ? [
                'imp_sombrio',
                'imp_sombrio',
                'acechador_abismo',
                'acechador_abismo',
                'pyroclast',
              ]
            : ['imp_sombrio', 'imp_sombrio', 'draconis', 'sparklet'];
      const pick = pool[Math.floor(Math.random() * pool.length)];
      queueUnitTraining(world, 'red', redDojo.id, pick);
    }
    if (
      redSantuario &&
      !redSantuario.underConstruction &&
      redSantuario.queue.length < maxTrainQueue
    ) {
      const arcanePool: UnitKind[] =
        red.era >= 5
          ? [
              'caballero_eclipse',
              'caballero_eclipse',
              'acechador_abismo',
              'voltstriker',
              'aetherion',
            ]
          : red.era >= 3
            ? [
                'caballero_eclipse',
                'caballero_eclipse',
                'acechador_abismo',
                'cryomancer',
                'voltstriker',
              ]
            : ['acechador_abismo', 'cryomancer'];
      const pick = arcanePool[Math.floor(Math.random() * arcanePool.length)];
      queueUnitTraining(world, 'red', redSantuario.id, pick);
    }

    // 6. Base defense if attacked
    if (ai.defendTargetId) {
      const threat =
        world.units.find((u) => u.id === ai.defendTargetId) ??
        world.buildings.find((b) => b.id === ai.defendTargetId);
      if (!threat) {
        ai.defendTargetId = null;
      } else {
        for (const u of world.units) {
          if (u.faction === 'red' && u.kind !== 'bruto' && u.order === 'idle') {
            u.order = 'attack';
            u.targetEntityId = threat.id;
          }
        }
      }
    }
  }

  // Launch tactical attack waves toward Blue Bastion (gentler early, scaling with Era & population)
  if (ai.waveTimer <= 0) {
    const redFighters = world.units.filter(
      (u) => u.faction === 'red' && u.kind !== 'bruto' && u.order !== 'attack',
    );
    const blueBastion = world.buildings.find(
      (b) => b.faction === 'blue' && b.kind === 'bastion',
    );
    const minWaveSize =
      pressure < 0.2
        ? 2
        : Math.min(
            8,
            2 +
              Math.floor(ai.waveCount * 0.7) +
              Math.floor(pressure * 4) +
              Math.floor((world.level - 1) / 2),
          );
    const maxWaveSquad = Math.max(
      minWaveSize,
      Math.round(
        2 + pressure * 9 + Math.min(4, ai.waveCount) + (world.level - 1),
      ),
    );
    if (blueBastion && redFighters.length >= minWaveSize) {
      ai.waveCount += 1;
      ai.waveTimer = Math.max(22, 52 - pressure * 16 - ai.waveCount * 2.0);
      const squad = redFighters.slice(0, maxWaveSquad);
      for (const u of squad) {
        u.order = 'attack';
        u.targetEntityId = blueBastion.id;
        u.targetX = blueBastion.x;
        u.targetY = blueBastion.y;
      }
    } else {
      ai.waveTimer = pressure < 0.2 ? 12 : 8;
    }
  }
}

// ============================================================================
// HUD SNAPSHOT BUILDER
// ============================================================================

export function buildHudSnapshot(world: RTSWorld): HudSnapshot {
  const blue = world.factions.blue;
  const {pop, maxPop} = getFactionPop(world, 'blue');
  const hasDojo = world.buildings.some(
    (b) => b.faction === 'blue' && b.kind === 'dojo' && !b.underConstruction,
  );
  const hasSantuario = world.buildings.some(
    (b) => b.faction === 'blue' && b.kind === 'santuario' && !b.underConstruction,
  );
  const hasLab = world.buildings.some(
    (b) =>
      b.faction === 'blue' &&
      b.kind === 'laboratorio' &&
      !b.underConstruction,
  );
  const hasObelisco = world.buildings.some(
    (b) => b.faction === 'blue' && b.kind === 'obelisco' && !b.underConstruction,
  );
  const heroAlive = world.units.some(
    (u) => u.faction === 'blue' && isHeroUnitKind(u.kind),
  );
  const petAlive = world.units.some(
    (u) => u.faction === 'blue' && isPetUnitKind(u.kind),
  );
  const heroTraining = world.buildings.some(
    (b) =>
      b.faction === 'blue' &&
      b.kind === 'bastion' &&
      b.queue.some((q) => isHeroUnitKind(q.kind)),
  );

  let selection: SelectionSummary = {
    kind: 'none',
    title: 'Sin Selección',
    subtitle: 'Toca una unidad o edificio para dar órdenes',
  };

  if (world.selectedUnitIds.length === 1) {
    const u = world.units.find((item) => item.id === world.selectedUnitIds[0]);
    if (u) {
      const spec = UNIT_SPECS[u.kind];
      const name = getUnitDisplayName(u.kind, u.evoStage);
      selection = {
        kind: 'unit',
        title: name,
        subtitle: spec.role,
        hp: Math.ceil(u.hp),
        maxHp: u.maxHp,
        attack: u.attack,
        defense: u.defense,
        element: u.element,
        elementLabel: spec.elementLabel,
        bonusHint: spec.bonusHint,
        hasBruto: u.kind === 'bruto',
        isEnemy: u.faction === 'red',
      };
    }
  } else if (world.selectedUnitIds.length > 1) {
    const units = world.units.filter((u) => world.selectedUnitIds.includes(u.id));
    const hasBruto = units.some((u) => u.kind === 'bruto');
    const hpSum = units.reduce((acc, u) => acc + u.hp, 0);
    const maxSum = units.reduce((acc, u) => acc + u.maxHp, 0);
    selection = {
      kind: 'group',
      title: `Escuadrón (${units.length})`,
      subtitle: hasBruto
        ? 'Incluye Brutos constructores'
        : 'Listo para moverse o atacar',
      hp: Math.ceil(hpSum),
      maxHp: Math.ceil(maxSum),
      unitCount: units.length,
      hasBruto,
    };
  } else if (world.selectedBuildingId) {
    const b = world.buildings.find((item) => item.id === world.selectedBuildingId);
    if (b) {
      const spec = BUILDING_SPECS[b.kind];
      const q = b.queue[0];
      selection = {
        kind: 'building',
        title: spec.name,
        subtitle: b.underConstruction
          ? `En construcción (${Math.round(b.buildProgress * 100)}%)`
          : spec.description,
        hp: Math.ceil(b.hp),
        maxHp: b.maxHp,
        buildingKind: b.kind,
        underConstruction: b.underConstruction,
        buildProgress: b.buildProgress,
        queueCount: b.queue.length,
        queueProgress: q ? clamp(1 - q.remaining / q.total, 0, 1) : 0,
        isEnemy: b.faction === 'red',
      };
    }
  }

  const topReact = getTopReaction(world.matchStats);
  const topReactionInfo = topReact
    ? {
        id: topReact.id,
        name: REACTION_CATALOG[topReact.id].name,
        count: topReact.count,
        color: REACTION_CATALOG[topReact.id].color,
      }
    : null;

  return {
    level: world.level,
    levelName: world.levelName,
    resources: {
      bayas: Math.floor(blue.resources.bayas),
      madera: Math.floor(blue.resources.madera),
      piedra: Math.floor(blue.resources.piedra),
      polvo: Math.floor(blue.resources.polvo),
    },
    pop,
    maxPop,
    era: blue.era,
    upgrades: {...blue.upgrades},
    hasDojo,
    hasSantuario,
    hasLab,
    hasObelisco,
    heroKind: blue.heroKind as HeroId,
    petKind: blue.petKind as PetId,
    heroAlive,
    petAlive,
    heroTraining,
    time: world.time,
    score: Math.floor(world.score),
    placementKind: world.placementKind,
    selection,
    statusBanner: world.statusBanner
      ? {text: world.statusBanner.text, color: world.statusBanner.color}
      : null,
    stats: {
      unitsCreated: blue.unitsCreated,
      enemiesDefeated: blue.enemiesDefeated,
      buildingsDestroyed: blue.buildingsDestroyed,
      eraReached: blue.era,
      time: world.time,
    },
    activeWaveEvent: world.activeWaveEvent ? {...world.activeWaveEvent} : null,
    recentReaction: world.recentReaction ? {...world.recentReaction} : null,
    matchStats: {
      damageByElement: {...world.matchStats.damageByElement},
      reactionsTriggered: world.matchStats.reactionsTriggered,
      elitesDefeated: world.matchStats.elitesDefeated,
      topReaction: topReactionInfo,
    },
  };
}

// ============================================================================
// MAIN CANVAS & MINIMAP RENDERER
// ============================================================================

export function renderBattlefield(
  ctx: CanvasRenderingContext2D,
  world: RTSWorld,
  viewW: number,
  viewH: number,
  terrainCanvas: HTMLCanvasElement | null,
  fogCanvas: HTMLCanvasElement | null,
  assets: Record<string, HTMLImageElement | null>,
  spriteRenderers: Record<string, SpriteRenderer>,
  selectionBox: {x1: number; y1: number; x2: number; y2: number} | null,
  hoverWorld: {x: number; y: number} | null,
) {
  ctx.clearRect(0, 0, viewW, viewH);
  ctx.imageSmoothingEnabled = false;

  const shakeX = world.vfx.prefs.reduceMotion ? 0 : world.vfx.shakeOffsetX;
  const shakeY = world.vfx.prefs.reduceMotion ? 0 : world.vfx.shakeOffsetY;
  const camX = Math.round(world.camX + shakeX);
  const camY = Math.round(world.camY + shakeY);

  battlefieldCuller.update(camX, camY, viewW, viewH);

  // Seamless biome ground backdrop when screen shake peeks past map boundaries
  if (
    !terrainCanvas ||
    camX < 0 ||
    camY < 0 ||
    camX + viewW > world.width ||
    camY + viewH > world.height
  ) {
    const palette = BIOME_PALETTES[world.biome] ?? BIOME_PALETTES.meadow;
    ctx.fillStyle = palette.grassShade ?? THEME.grassBase;
    ctx.fillRect(0, 0, viewW, viewH);
  }

  ctx.save();
  ctx.translate(-camX, -camY);

  // 1. Cached terrain layer
  if (terrainCanvas) {
    const sx = clamp(camX, 0, Math.max(0, world.width - 1));
    const sy = clamp(camY, 0, Math.max(0, world.height - 1));
    const right = Math.min(world.width, camX + viewW + 4);
    const bottom = Math.min(world.height, camY + viewH + 4);
    const sw = right - sx;
    const sh = bottom - sy;
    if (sw > 0 && sh > 0) {
      ctx.drawImage(terrainCanvas, sx, sy, sw, sh, sx, sy, sw, sh);
    }
  }

  // 2. Bastion healing aura ring (subtle emerald pulse, viewport-culled)
  for (let i = 0; i < world.buildings.length; i++) {
    const b = world.buildings[i];
    if (
      b.kind === 'bastion' &&
      !b.underConstruction &&
      b.faction === 'blue' &&
      battlefieldCuller.isInView(b.x, b.y, BASTION_HEAL_RADIUS + 16)
    ) {
      const pulse = 0.5 + 0.5 * Math.sin(world.time * 2.5);
      ctx.save();
      ctx.strokeStyle = `rgba(74, 222, 128, ${0.14 + pulse * 0.1})`;
      ctx.lineWidth = 2;
      ctx.setLineDash([8, 8]);
      ctx.beginPath();
      ctx.arc(b.x, b.y, Math.max(0, BASTION_HEAL_RADIUS), 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  // 3. Ground order markers (viewport-culled)
  for (let i = 0; i < world.markers.length; i++) {
    const m = world.markers[i];
    if (!battlefieldCuller.isInView(m.x, m.y, 48)) continue;
    const t = 1 - m.life / m.maxLife;
    const r = Math.max(2, 8 + t * 24);
    ctx.save();
    ctx.globalAlpha = clamp(m.life / m.maxLife, 0, 1);
    ctx.strokeStyle = m.color;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(m.x, m.y, r, r * 0.65, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // 3b. Telegraphed AoE danger zones (ground warning circles + countdown ring)
  if (world.waveEvents.telegraphs.length > 0) {
    ctx.save();
    ctx.translate(camX, camY);
    renderTelegraphs(ctx, world.waveEvents, camX, camY, viewW, viewH);
    ctx.restore();
  }

  // 4. Depth-sorted entities (Resources, Buildings, Units) via zero-alloc scratch list
  scratchDrawList.length = 0;
  let drawCount = 0;

  scratchSelectedUnitIds.clear();
  for (let i = 0; i < world.selectedUnitIds.length; i++) {
    scratchSelectedUnitIds.add(world.selectedUnitIds[i]);
  }

  // Resources
  for (let i = 0; i < world.resources.length; i++) {
    const res = world.resources[i];
    if (res.amount <= 0) continue;
    if (!battlefieldCuller.testAndTrack(res.x, res.y, 120)) continue;
    if (getFogStateAt(world, res.x, res.y) === 0) continue;
    const entry = acquireRenderEntry(drawCount++);
    entry.y = res.y;
    entry.kind = 0;
    entry.resource = res;
    entry.building = null;
    entry.unit = null;
    scratchDrawList.push(entry);
  }

  // Buildings
  for (let i = 0; i < world.buildings.length; i++) {
    const b = world.buildings[i];
    if (!battlefieldCuller.testAndTrack(b.x, b.y, 180)) continue;
    const fog = getFogStateAt(world, b.x, b.y);
    if (b.faction === 'red' && fog === 0) continue;
    const entry = acquireRenderEntry(drawCount++);
    entry.y = b.y;
    entry.kind = 1;
    entry.resource = null;
    entry.building = b;
    entry.unit = null;
    entry.selected = world.selectedBuildingId === b.id;
    scratchDrawList.push(entry);
  }

  // Units
  for (let i = 0; i < world.units.length; i++) {
    const u = world.units[i];
    if (!battlefieldCuller.testAndTrack(u.x, u.y, 120)) continue;
    if (u.faction === 'red' && getFogStateAt(world, u.x, u.y) < 2) continue;
    const entry = acquireRenderEntry(drawCount++);
    entry.y = u.y;
    entry.kind = 2;
    entry.resource = null;
    entry.building = null;
    entry.unit = u;
    entry.selected = scratchSelectedUnitIds.has(u.id);
    entry.stunned = isStunned(world.elementalStatus, u.id);
    scratchDrawList.push(entry);
  }

  scratchDrawList.sort(compareRenderEntryY);
  const reduceMotion = world.vfx.prefs.reduceMotion;
  for (let i = 0; i < drawCount; i++) {
    const entry = scratchDrawList[i];
    if (entry.kind === 0 && entry.resource) {
      drawResourceNode(ctx, entry.resource, assets);
    } else if (entry.kind === 1 && entry.building) {
      drawBuildingEntity(ctx, entry.building, assets, entry.selected, world.time);
    } else if (entry.kind === 2 && entry.unit) {
      drawUnitEntity(
        ctx,
        entry.unit,
        assets,
        spriteRenderers,
        entry.selected,
        world.time,
        reduceMotion,
        entry.stunned,
      );
    }
    // Clear references so dead entities are never retained in scratch pool
    entry.resource = null;
    entry.building = null;
    entry.unit = null;
  }
  scratchDrawList.length = 0;
  scratchSelectedUnitIds.clear();

  // 5. Projectiles (with directional elemental trails, viewport-culled)
  for (let i = 0; i < world.projectiles.length; i++) {
    const p = world.projectiles[i];
    if (!battlefieldCuller.testAndTrack(p.x, p.y, 100)) continue;
    if (p.faction === 'red' && getFogStateAt(world, p.x, p.y) < 2) continue;
    renderProjectileWithTrail(ctx, p);
  }

  // 6. Particles (single batched ctx.save/restore) & Elemental VFX Layer
  if (world.particles.length > 0) {
    ctx.save();
    let lastColor = '';
    for (let i = 0; i < world.particles.length; i++) {
      const pt = world.particles[i];
      if (!battlefieldCuller.testAndTrack(pt.x, pt.y, 60)) continue;
      ctx.globalAlpha = clamp(pt.life / pt.maxLife, 0, 1);
      if (pt.color !== lastColor) {
        ctx.fillStyle = pt.color;
        lastColor = pt.color;
      }
      const half = pt.size * 0.5;
      ctx.fillRect(pt.x - half, pt.y - half, pt.size, pt.size);
    }
    ctx.restore();
  }
  renderVfxLayer(ctx, world.vfx, camX, camY, viewW, viewH);

  // 7. Fog of War overlay
  if (getConfig('fogOfWarEnabled') && fogCanvas) {
    drawFogLayer(ctx, world, fogCanvas, camX, camY, viewW, viewH);
  }

  // 8. Building Placement Ghost Preview (drawn above Fog for clear affordance)
  if (world.placementKind && hoverWorld) {
    const valid = isPlacementValid(
      world,
      world.placementKind,
      hoverWorld.x,
      hoverWorld.y,
      'blue',
    );
    const spec = BUILDING_SPECS[world.placementKind];
    ctx.save();
    ctx.fillStyle = valid
      ? 'rgba(74, 222, 128, 0.28)'
      : 'rgba(248, 113, 113, 0.34)';
    ctx.strokeStyle = valid ? '#4ade80' : '#f87171';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(
      hoverWorld.x,
      hoverWorld.y,
      Math.max(4, spec.radius),
      Math.max(4, spec.radius * 0.72),
      0,
      0,
      Math.PI * 2,
    );
    ctx.fill();
    ctx.stroke();

    ctx.globalAlpha = 0.65;
    drawBuildingSpriteOnly(
      ctx,
      world.placementKind,
      hoverWorld.x,
      hoverWorld.y,
      assets,
      world.time,
    );
    ctx.restore();
  }

  // 9. Floating combat/resource texts (viewport-culled, cached font size)
  if (world.floatingTexts.length > 0) {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#090d0a';
    let lastFontPx = -1;
    for (let i = 0; i < world.floatingTexts.length; i++) {
      const ft = world.floatingTexts[i];
      if (!battlefieldCuller.testAndTrack(ft.x, ft.y, 120)) continue;
      ctx.globalAlpha = clamp(ft.life / ft.maxLife, 0, 1);
      const fontPx = Math.round(13 * ft.scale);
      if (fontPx !== lastFontPx) {
        ctx.font = `bold ${fontPx}px "Chakra Petch", monospace`;
        lastFontPx = fontPx;
      }
      ctx.strokeText(ft.text, ft.x, ft.y);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
    }
    ctx.restore();
  }

  ctx.restore(); // End world camera transform

  // 9b. Subtle cached biome atmospheric edge vignette (screen-space, no double camera offset)
  renderBattlefieldAtmosphere(
    ctx,
    viewW,
    viewH,
    world.biome,
    world.time,
    reduceMotion,
  );

  // 10. Screen-space Selection Marquee Box
  if (selectionBox) {
    const bx = Math.min(selectionBox.x1, selectionBox.x2);
    const by = Math.min(selectionBox.y1, selectionBox.y2);
    const bw = Math.abs(selectionBox.x2 - selectionBox.x1);
    const bh = Math.abs(selectionBox.y2 - selectionBox.y1);
    if (bw > 4 || bh > 4) {
      ctx.save();
      ctx.fillStyle = 'rgba(74, 222, 128, 0.18)';
      ctx.strokeStyle = '#4ade80';
      ctx.lineWidth = 2;
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeRect(bx, by, bw, bh);
      ctx.restore();
    }
  }

  // 11. Report live culling & pool telemetry (zero React re-renders)
  perfTelemetry.recordEntities({
    units: world.units.length,
    buildings: world.buildings.length,
    projectiles: world.projectiles.length,
    particles: world.particles.length,
    floatingTexts: world.floatingTexts.length,
    culledEntities: battlefieldCuller.getCulledCount(),
  });
  perfTelemetry.recordPools(world.pools.getTelemetry());
}

function drawResourceNode(
  ctx: CanvasRenderingContext2D,
  res: ResourceNode,
  assets: Record<string, HTMLImageElement | null>,
) {
  const shakeX = res.shakeTimer > 0 ? Math.sin(res.shakeTimer * 55) * 3 : 0;

  const imgKeyMap: Record<ResourceType, string> = {
    bayas: 'berry_bush',
    madera: 'exotic_tree',
    piedra: 'stone_quarry',
    polvo: 'stardust_vein',
  };
  const dimMap: Record<ResourceType, {w: number; h: number}> = {
    bayas: {
      w: getConfig('assetBerryBushWidth'),
      h: getConfig('assetBerryBushHeight'),
    },
    madera: {
      w: getConfig('assetExoticTreeWidth'),
      h: getConfig('assetExoticTreeHeight'),
    },
    piedra: {
      w: getConfig('assetStoneQuarryWidth'),
      h: getConfig('assetStoneQuarryHeight'),
    },
    polvo: {
      w: getConfig('assetStardustVeinWidth'),
      h: getConfig('assetStardustVeinHeight'),
    },
  };

  const {w, h} = dimMap[res.type];
  const dx = res.x - w / 2 + shakeX;
  const dy = res.y - h * 0.72;
  const spriteImg = assets[imgKeyMap[res.type]];

  // Directional silhouette-matched shadow (exact tree/bush/quarry/crystal shape)
  drawStaticSpriteShadow(
    ctx,
    spriteImg,
    res.x + shakeX,
    res.y + h * 0.24,
    w,
    h,
    0.34,
    h * 0.04,
  );

  drawAsset(ctx, spriteImg, dx, dy, w, h, (fCtx) => {
    fCtx.fillStyle = RESOURCE_LABELS[res.type].color;
    fCtx.beginPath();
    fCtx.arc(res.x, res.y, Math.max(4, res.radius), 0, Math.PI * 2);
    fCtx.fill();
  });

  // Remaining quantity bar if partially harvested
  if (res.amount < res.maxAmount) {
    const bw = 34;
    const bh = 4;
    const ratio = clamp(res.amount / res.maxAmount, 0, 1);
    ctx.fillStyle = 'rgba(0,0,0,0.7)';
    ctx.fillRect(res.x - bw / 2, res.y + res.radius * 0.55, bw, bh);
    ctx.fillStyle = RESOURCE_LABELS[res.type].color;
    ctx.fillRect(res.x - bw / 2, res.y + res.radius * 0.55, bw * ratio, bh);
  }
}

function getStaticBuildingSpriteInfo(
  kind: BuildingKind,
): {key: string; w: number; h: number; anchorY: number} | null {
  const map: Partial<
    Record<BuildingKind, {key: string; w: number; h: number; anchorY: number}>
  > = {
    bastion: {
      key: 'bastion_principal',
      w: getConfig('assetBastionWidth'),
      h: getConfig('assetBastionHeight'),
      anchorY: 0.68,
    },
    refugio: {
      key: 'refugio_house',
      w: getConfig('assetRefugioWidth'),
      h: getConfig('assetRefugioHeight'),
      anchorY: 0.68,
    },
    almacen: {
      key: 'almacen_elemental',
      w: 102,
      h: 104,
      anchorY: 0.68,
    },
    dojo: {
      key: 'dojo_elemental',
      w: getConfig('assetDojoWidth'),
      h: getConfig('assetDojoHeight'),
      anchorY: 0.65,
    },
    muralla: {
      key: 'muralla_runica',
      w: 68,
      h: 82,
      anchorY: 0.68,
    },
    santuario: {
      key: 'santuario_arcano',
      w: 124,
      h: 114,
      anchorY: 0.66,
    },
    laboratorio: {
      key: 'laboratorio_academico',
      w: getConfig('assetLaboratorioWidth'),
      h: getConfig('assetLaboratorioHeight'),
      anchorY: 0.72,
    },
    torre: {
      key: 'torre_energetica',
      w: getConfig('assetTorreWidth'),
      h: getConfig('assetTorreHeight'),
      anchorY: 0.82,
    },
    torre_infernal: {
      key: 'torre_infernal',
      w: 64,
      h: 152,
      anchorY: 0.82,
    },
    obelisco: {
      key: 'obelisco_solar',
      w: 78,
      h: 146,
      anchorY: 0.8,
    },
  };
  return map[kind] ?? null;
}

const STATIC_UNIT_SPRITE_KEYS: Partial<Record<UnitKind, string>> = {
  pyroclast: 'pyroclast',
  cryomancer: 'cryomancer',
  floramage: 'floramage',
  voltstriker: 'voltstriker',
  aetherion: 'aetherion',
  ignis: 'hero_ignis',
  nerida: 'hero_nerida',
  sylvan: 'hero_sylvan',
  zephyr: 'hero_zephyr',
  fenix_brasita: 'pet_fenix_brasita',
  lobo_glacial: 'pet_lobo_glacial',
  brote_espinoso: 'pet_brote_espinoso',
  halcon_voltio: 'pet_halcon_voltio',
  malakor: 'enemy_malakor',
  vespera: 'enemy_vespera',
  korgath: 'enemy_korgath',
  cuervo_sombra: 'enemy_cuervo_sombra',
  sabueso_ceniza: 'enemy_sabueso_ceniza',
  espectro_hielo: 'enemy_espectro_hielo',
  imp_sombrio: 'enemy_imp_sombrio',
  acechador_abismo: 'enemy_acechador_abismo',
  caballero_eclipse: 'enemy_caballero_eclipse',
};

const FLOATING_UNIT_KINDS = new Set<UnitKind>([
  'aetherion',
  'fenix_brasita',
  'halcon_voltio',
  'malakor',
  'cuervo_sombra',
  'espectro_hielo',
]);

function getStaticUnitDrawDims(
  img: HTMLImageElement | null | undefined,
  drawSize: number,
): {w: number; h: number} {
  const box = Math.round(drawSize * 1.06);
  if (img && img.complete && img.naturalWidth > 0 && img.naturalHeight > 0) {
    const aspect = img.naturalWidth / img.naturalHeight;
    if (aspect >= 1) {
      return {w: box, h: Math.max(12, Math.round(box / aspect))};
    }
    return {w: Math.max(12, Math.round(box * aspect)), h: box};
  }
  return {w: box, h: box};
}

function drawBuildingSpriteOnly(
  ctx: CanvasRenderingContext2D,
  kind: BuildingKind,
  x: number,
  y: number,
  assets: Record<string, HTMLImageElement | null>,
  time = 0,
) {
  const info = getStaticBuildingSpriteInfo(kind);
  if (!info) {
    drawProceduralBuilding(ctx, kind, x, y, time);
    return;
  }
  drawAsset(
    ctx,
    assets[info.key],
    x - info.w / 2,
    y - info.h * info.anchorY,
    info.w,
    info.h,
    (fCtx) => {
      if (!drawProceduralBuilding(fCtx, kind, x, y, time)) {
        fCtx.fillStyle = '#64748b';
        fCtx.fillRect(x - info.w / 2, y - info.h / 2, info.w, info.h);
      }
    },
  );
}

function drawBuildingEntity(
  ctx: CanvasRenderingContext2D,
  b: RTSBuilding,
  assets: Record<string, HTMLImageElement | null>,
  isSelected: boolean,
  time: number,
) {
  // Silhouette-matched architectural ground shadow
  const shadowAlpha = b.underConstruction
    ? 0.2 + b.buildProgress * 0.16
    : 0.36;
  const staticInfo = getStaticBuildingSpriteInfo(b.kind);
  if (staticInfo) {
    drawStaticSpriteShadow(
      ctx,
      assets[staticInfo.key],
      b.x,
      b.y + staticInfo.h * (1 - staticInfo.anchorY) - staticInfo.h * 0.05,
      staticInfo.w,
      staticInfo.h,
      shadowAlpha,
      staticInfo.h * 0.04,
    );
  } else {
    // Procedural pixel-art building shadow (exact roof, spires, battlements, obelisk)
    drawProjectedSilhouetteShadow(
      ctx,
      b.x,
      b.y + 14,
      110,
      135,
      0.88,
      (sCtx, ox, oy) => {
        drawProceduralBuilding(sCtx, b.kind, ox, oy - 14, time);
      },
      shadowAlpha,
    );
  }

  // Ground contact shadow + faction base ring
  drawContactShadow(ctx, b.x, b.y + b.radius * 0.35, b.radius * 0.95, 0.24);
  ctx.strokeStyle =
    b.faction === 'blue'
      ? 'rgba(56, 189, 248, 0.7)'
      : 'rgba(248, 113, 113, 0.85)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(
    b.x,
    b.y + b.radius * 0.35,
    Math.max(6, b.radius * 1.04),
    Math.max(6, b.radius * 0.58),
    0,
    0,
    Math.PI * 2,
  );
  ctx.stroke();

  // Selection ring
  if (isSelected) {
    const pulse = 1 + Math.sin(time * 6) * 0.04;
    ctx.strokeStyle = THEME.selectionGreen;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.ellipse(
      b.x,
      b.y + b.radius * 0.35,
      Math.max(6, b.radius * 1.18 * pulse),
      Math.max(6, b.radius * 0.68 * pulse),
      0,
      0,
      Math.PI * 2,
    );
    ctx.stroke();
  }

  ctx.save();
  if (b.underConstruction) {
    ctx.globalAlpha = 0.5 + b.buildProgress * 0.45;
  }
  drawBuildingSpriteOnly(ctx, b.kind, b.x, b.y, assets, time);
  if (b.hitFlashTimer > 0) {
    ctx.globalCompositeOperation = 'source-atop';
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.fillRect(b.x - b.radius, b.y - b.radius * 1.5, b.radius * 2, b.radius * 2);
  }
  ctx.restore();

  // Construction scaffolding lines
  if (b.underConstruction) {
    ctx.strokeStyle = '#d4a84f';
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 4]);
    ctx.strokeRect(
      b.x - b.radius * 0.85,
      b.y - b.radius * 0.85,
      b.radius * 1.7,
      b.radius * 1.25,
    );
    ctx.setLineDash([]);
  }

  // Fluttering Faction Pennant Flag on building
  const flagX = b.x + b.radius * 0.62;
  const flagY = b.y - b.radius * 0.92;
  const wave = Math.sin(time * 5 + b.x * 0.05) * 3;
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(flagX, flagY + 26);
  ctx.lineTo(flagX, flagY);
  ctx.stroke();

  ctx.fillStyle = b.faction === 'blue' ? THEME.blueFaction : THEME.redFaction;
  ctx.beginPath();
  ctx.moveTo(flagX, flagY);
  ctx.lineTo(flagX + 18, flagY + 5 + wave);
  ctx.lineTo(flagX, flagY + 12);
  ctx.closePath();
  ctx.fill();

  // Health Bar (always shown when damaged, selected, or under construction)
  if (b.hp < b.maxHp || isSelected || b.underConstruction) {
    const bw = Math.max(54, b.radius * 1.35);
    const bh = 7;
    const bx = b.x - bw / 2;
    const by = b.y - b.radius * 1.25;
    const ratio = clamp(b.hp / b.maxHp, 0, 1);
    ctx.fillStyle = 'rgba(10, 14, 12, 0.85)';
    ctx.fillRect(bx - 1, by - 1, bw + 2, bh + 2);
    ctx.fillStyle =
      b.underConstruction
        ? THEME.gold
        : b.faction === 'blue'
          ? ratio > 0.35
            ? '#4ade80'
            : '#f59e0b'
          : '#ef4444';
    ctx.fillRect(bx, by, bw * ratio, bh);
  }
}

function drawUnitEntity(
  ctx: CanvasRenderingContext2D,
  u: RTSUnit,
  assets: Record<string, HTMLImageElement | null>,
  spriteRenderers: Record<string, SpriteRenderer>,
  isSelected: boolean,
  time: number,
  reduceMotion = false,
  stunned = false,
) {
  const spec = UNIT_SPECS[u.kind];
  const scaleMult =
    u.evoStage === 4
      ? 1.32
      : u.evoStage === 3
        ? 1.25
        : u.evoStage === 2
          ? 1.18
          : u.evoStage === 1
            ? 1.09
            : 1.0;
  const drawSize = Math.round(spec.spriteSize * scaleMult);
  const staticUnitKey = STATIC_UNIT_SPRITE_KEYS[u.kind];
  const isFloating = FLOATING_UNIT_KINDS.has(u.kind);
  const isMoving = Math.hypot(u.vx, u.vy) > 5;
  const bob = isFloating
    ? Math.sin(time * 4.6 + u.bobPhase) * 4.5 + 5
    : (u.kind === 'terralith' || Boolean(staticUnitKey)) && isMoving
      ? Math.abs(Math.sin(u.bobPhase)) * 3.8
      : 0;
  const attackLunge =
    (u.kind === 'terralith' || Boolean(staticUnitKey)) && u.attackAnimTimer > 0
      ? Math.sin(clamp(u.attackAnimTimer / 0.42, 0, 1) * Math.PI) *
        5.5 *
        (u.facingRight ? 1 : -1)
      : 0;

  // Live animated silhouette ground shadow matching exact pose & facing direction
  if (u.kind === 'terralith') {
    const w = Math.round(
      getConfig('assetTerralithWidth') * (drawSize / UNIT_SPECS.terralith.spriteSize),
    );
    const h = Math.round(
      getConfig('assetTerralithHeight') * (drawSize / UNIT_SPECS.terralith.spriteSize),
    );
    drawStaticSpriteShadow(
      ctx,
      assets['terralith_siege'],
      u.x,
      u.y + 8,
      w,
      h,
      0.35,
      h * 0.08,
      !u.facingRight,
    );
  } else if (staticUnitKey && assets[staticUnitKey]) {
    const img = assets[staticUnitKey];
    const {w, h} = getStaticUnitDrawDims(img, drawSize);
    drawStaticSpriteShadow(
      ctx,
      img,
      u.x,
      u.y + 6,
      w,
      h,
      isFloating ? 0.25 : 0.34,
      h * 0.05,
      !u.facingRight,
    );
  } else {
    drawProjectedSilhouetteShadow(
      ctx,
      u.x,
      u.y + 6,
      drawSize,
      drawSize,
      0.86,
      (sCtx, ox, oy) => {
        sCtx.save();
        if (!u.facingRight) {
          sCtx.translate(ox, oy - drawSize * 0.86);
          sCtx.scale(-1, 1);
          renderUnitSpriteGraphic(
            sCtx,
            u,
            -drawSize / 2,
            0,
            drawSize,
            assets,
            spriteRenderers,
            time,
          );
        } else {
          renderUnitSpriteGraphic(
            sCtx,
            u,
            ox - drawSize / 2,
            oy - drawSize * 0.86,
            drawSize,
            assets,
            spriteRenderers,
            time,
          );
        }
        sCtx.restore();
      },
      0.34,
    );
  }

  // Subtle dark contact shadow anchoring unit onto terrain
  drawContactShadow(ctx, u.x, u.y + 5, u.radius * 0.96, isFloating ? 0.2 : 0.3);

  // Faction ring under feet
  ctx.strokeStyle =
    u.faction === 'blue' ? THEME.blueFaction : THEME.redFaction;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.ellipse(
    u.x,
    u.y + 5,
    Math.max(4, u.radius * 0.92),
    Math.max(3, u.radius * 0.5),
    0,
    0,
    Math.PI * 2,
  );
  ctx.stroke();

  // Evolution aura for Major (1), Rex (2), Omega (3), Apex (4)
  if (u.evoStage > 0) {
    const pulse = 0.5 + 0.5 * Math.sin(time * 4.5 + u.bobPhase);
    ctx.strokeStyle =
      u.evoStage === 4
        ? `rgba(240, 171, 252, ${0.65 + pulse * 0.35})`
        : u.evoStage === 3
          ? `rgba(103, 232, 249, ${0.55 + pulse * 0.35})`
          : u.evoStage === 2
            ? `rgba(253, 224, 71, ${0.45 + pulse * 0.35})`
            : `rgba(232, 185, 84, ${0.35 + pulse * 0.25})`;
    ctx.lineWidth = u.evoStage >= 3 ? 3.0 : u.evoStage === 2 ? 2.6 : 1.8;
    ctx.beginPath();
    ctx.ellipse(
      u.x,
      u.y + 5,
      Math.max(4, u.radius * (1.16 + u.evoStage * 0.04)),
      Math.max(3, u.radius * (0.62 + u.evoStage * 0.02)),
      0,
      0,
      Math.PI * 2,
    );
    ctx.stroke();

    if (u.evoStage === 4) {
      ctx.strokeStyle = `rgba(253, 224, 71, ${0.5 + pulse * 0.4})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(
        u.x,
        u.y + 5,
        Math.max(4, u.radius * 1.44),
        Math.max(3, u.radius * 0.78),
        0,
        0,
        Math.PI * 2,
      );
      ctx.stroke();
    }
  }

  // Cryomancer frost slow indicator
  if (u.slowTimer > 0) {
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.9)';
    ctx.lineWidth = 2.5;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.ellipse(
      u.x,
      u.y + 5,
      Math.max(4, u.radius * 1.08),
      Math.max(3, u.radius * 0.56),
      0,
      0,
      Math.PI * 2,
    );
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Hero regal aura ring + crown badge
  if (spec.isHero) {
    const pulse = 0.5 + 0.5 * Math.sin(time * 5 + u.bobPhase);
    ctx.strokeStyle =
      u.faction === 'blue'
        ? `rgba(251, 191, 36, ${0.7 + pulse * 0.3})`
        : `rgba(244, 63, 94, ${0.75 + pulse * 0.25})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(
      u.x,
      u.y + 5,
      Math.max(5, u.radius * 1.32),
      Math.max(4, u.radius * 0.72),
      0,
      0,
      Math.PI * 2,
    );
    ctx.stroke();
  }

  // Elite unit pulsing golden/crimson aura ring
  if (u.isElite) {
    const pulse = 0.5 + 0.5 * Math.sin(time * 6.2 + u.bobPhase);
    ctx.strokeStyle =
      u.faction === 'red'
        ? `rgba(251, 146, 60, ${0.72 + pulse * 0.28})`
        : `rgba(250, 204, 21, ${0.72 + pulse * 0.28})`;
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.ellipse(
      u.x,
      u.y + 5,
      Math.max(6, u.radius * (1.34 + pulse * 0.06)),
      Math.max(4, u.radius * (0.74 + pulse * 0.04)),
      0,
      0,
      Math.PI * 2,
    );
    ctx.stroke();
  }

  // Green selection ring
  if (isSelected) {
    const pulse = 1 + Math.sin(time * 7) * 0.06;
    ctx.strokeStyle = THEME.selectionGreen;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.ellipse(
      u.x,
      u.y + 5,
      Math.max(4, u.radius * 1.24 * pulse),
      Math.max(3, u.radius * 0.68 * pulse),
      0,
      0,
      Math.PI * 2,
    );
    ctx.stroke();
  }

  // Draw sprite with subtle breathing / attack squash-stretch micro-animations
  const juice = getUnitJuiceTransform(u, time, reduceMotion);
  const drawX = u.x + attackLunge - drawSize / 2;
  const drawY = u.y - drawSize * 0.78 - bob + juice.offsetY;
  const pivotX = u.x + attackLunge;
  const pivotY = u.y + 4 - bob + juice.offsetY;

  ctx.save();
  ctx.translate(pivotX, pivotY);
  if (juice.tiltRad !== 0) {
    ctx.rotate(u.facingRight ? juice.tiltRad : -juice.tiltRad);
  }
  ctx.scale((u.facingRight ? 1 : -1) * juice.scaleX, juice.scaleY);
  renderUnitSpriteGraphic(
    ctx,
    u,
    -drawSize / 2,
    drawY - pivotY,
    drawSize,
    assets,
    spriteRenderers,
    time,
  );
  ctx.restore();
  void drawX;

  // Primed elemental aura badge (shows enemy is primed for an Elemental Reaction!)
  if (u.primedElement && u.primedElement !== 'worker') {
    const primePulse = 0.75 + 0.25 * Math.sin(time * 9 + u.bobPhase);
    ctx.save();
    ctx.globalAlpha = primePulse;
    drawElementBadge(
      ctx,
      u.x - u.radius * 0.85,
      u.y - drawSize * 0.56,
      u.primedElement,
    );
    ctx.restore();
  }

  // Stunned orbiting sparks indicator
  if (stunned) {
    ctx.save();
    const sy = u.y - drawSize * 0.78 - 10;
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(u.x, sy, 11, 4.5, 0, 0, Math.PI * 2);
    ctx.stroke();
    const sx1 = u.x + Math.cos(time * 8) * 11;
    const sy1 = sy + Math.sin(time * 8) * 4.5;
    ctx.fillStyle = '#fef9c3';
    ctx.beginPath();
    ctx.arc(sx1, sy1, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Hit flash ring
  if (u.hitFlashTimer > 0) {
    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(u.x, u.y - 12, Math.max(4, u.radius * 0.9), 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Worker carrying resource sack indicator
  if (u.kind === 'bruto' && u.carryAmount > 0 && u.carryType) {
    ctx.fillStyle = RESOURCE_LABELS[u.carryType].color;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(u.x + (u.facingRight ? 12 : -12), u.y - 16, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Geometric elemental badge (colorblind accessibility + instant readability)
  drawElementBadge(ctx, u.x + u.radius * 0.85, u.y - drawSize * 0.56, u.element);

  // Hero golden/crimson star crown above unit
  if (spec.isHero) {
    ctx.save();
    ctx.fillStyle = u.faction === 'blue' ? '#fde047' : '#f43f5e';
    ctx.strokeStyle = '#090d0a';
    ctx.lineWidth = 1.5;
    const cy = u.y - drawSize * 0.78 - 17;
    ctx.beginPath();
    ctx.moveTo(u.x - 7, cy + 4);
    ctx.lineTo(u.x - 5, cy - 3);
    ctx.lineTo(u.x - 1, cy + 1);
    ctx.lineTo(u.x, cy - 5);
    ctx.lineTo(u.x + 1, cy + 1);
    ctx.lineTo(u.x + 5, cy - 3);
    ctx.lineTo(u.x + 7, cy + 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Health bar (shown when damaged or selected)
  if (u.hp < u.maxHp || isSelected) {
    const bw = Math.max(32, u.radius * 1.9);
    const bh = 5;
    const bx = u.x - bw / 2;
    const by = u.y - drawSize * 0.76 - 9;
    const ratio = clamp(u.hp / u.maxHp, 0, 1);
    ctx.fillStyle = 'rgba(10, 14, 12, 0.82)';
    ctx.fillRect(bx - 1, by - 1, bw + 2, bh + 2);
    ctx.fillStyle =
      u.faction === 'blue'
        ? ratio > 0.4
          ? '#4ade80'
          : '#facc15'
        : '#ef4444';
    ctx.fillRect(bx, by, bw * ratio, bh);
  }
}

function renderUnitSpriteGraphic(
  ctx: CanvasRenderingContext2D,
  u: RTSUnit,
  x: number,
  y: number,
  size: number,
  assets: Record<string, HTMLImageElement | null>,
  spriteRenderers: Record<string, SpriteRenderer>,
  time = 0,
) {
  const staticKey = STATIC_UNIT_SPRITE_KEYS[u.kind];
  if (staticKey) {
    const img = assets[staticKey];
    const {w, h} = getStaticUnitDrawDims(img, size);
    const ox = x + (size - w) / 2;
    const oy = y + size * 0.86 - h;
    drawAsset(ctx, img, ox, oy, w, h, (fCtx) => {
      if (isProceduralUnitKind(u.kind)) {
        drawProceduralUnit(fCtx, u, x, y, size, time);
      } else {
        fCtx.fillStyle = u.faction === 'blue' ? THEME.blueFaction : THEME.redFaction;
        fCtx.fillRect(x + 8, y + 8, size - 16, size - 16);
      }
    });
    return;
  }

  if (isProceduralUnitKind(u.kind)) {
    drawProceduralUnit(ctx, u, x, y, size, time);
    return;
  }

  if (u.kind === 'terralith') {
    const w = Math.round(getConfig('assetTerralithWidth') * (size / UNIT_SPECS.terralith.spriteSize));
    const h = Math.round(getConfig('assetTerralithHeight') * (size / UNIT_SPECS.terralith.spriteSize));
    drawAsset(ctx, assets['terralith_siege'], x, y, w, h, (fCtx) => {
      fCtx.fillStyle = THEME.siege;
      fCtx.fillRect(x + 8, y + 8, w - 16, h - 16);
    });
    return;
  }

  const rendererKey =
    u.evoStage >= 2 &&
    (u.kind === 'draconis' || u.kind === 'aquarius' || u.kind === 'botanicus')
      ? `${u.kind}_rex`
      : u.kind;
  const renderer = spriteRenderers[rendererKey];
  if (renderer) {
    renderer.draw(ctx, u.animState, x, y, size, size, assets);
  }
}

function drawElementBadge(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  element: ElementType,
) {
  if (element === 'worker') return;
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = '#090d0a';
  ctx.lineWidth = 1.5;

  if (element === 'fire') {
    ctx.fillStyle = THEME.fire;
    ctx.beginPath();
    ctx.moveTo(0, -6);
    ctx.lineTo(5.5, 4.5);
    ctx.lineTo(-5.5, 4.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (element === 'water') {
    ctx.fillStyle = THEME.water;
    ctx.beginPath();
    ctx.arc(0, 0, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (element === 'plant') {
    ctx.fillStyle = THEME.plant;
    ctx.beginPath();
    ctx.moveTo(0, -6);
    ctx.lineTo(5.5, 0);
    ctx.lineTo(0, 6);
    ctx.lineTo(-5.5, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (element === 'lightning') {
    ctx.fillStyle = THEME.lightning;
    ctx.beginPath();
    ctx.moveTo(2, -6);
    ctx.lineTo(-4, 1);
    ctx.lineTo(0, 1);
    ctx.lineTo(-2, 6);
    ctx.lineTo(4, -1);
    ctx.lineTo(0, -1);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (element === 'siege') {
    ctx.fillStyle = THEME.siege;
    ctx.fillRect(-5, -5, 10, 10);
    ctx.strokeRect(-5, -5, 10, 10);
  } else if (element === 'arcane') {
    ctx.fillStyle = THEME.arcane;
    ctx.beginPath();
    ctx.moveTo(0, -6.5);
    ctx.lineTo(2.5, -2);
    ctx.lineTo(6.5, 0);
    ctx.lineTo(2.5, 2);
    ctx.lineTo(0, 6.5);
    ctx.lineTo(-2.5, 2);
    ctx.lineTo(-6.5, 0);
    ctx.lineTo(-2.5, -2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

function drawFogLayer(
  ctx: CanvasRenderingContext2D,
  world: RTSWorld,
  fogCanvas: HTMLCanvasElement,
  camX: number,
  camY: number,
  viewW: number,
  viewH: number,
) {
  const fCtx = fogCanvas.getContext('2d');
  if (!fCtx) return;

  const fogVersion = fogGridVersionMap.get(world.fogGrid) ?? 0;
  const cached = fogCanvasCacheMap.get(fogCanvas);
  const needsResize =
    fogCanvas.width !== world.fogCols || fogCanvas.height !== world.fogRows;
  const needsRedraw =
    needsResize ||
    !cached ||
    cached.grid !== world.fogGrid ||
    cached.version !== fogVersion ||
    cached.cols !== world.fogCols ||
    cached.rows !== world.fogRows;

  if (needsResize) {
    fogCanvas.width = world.fogCols;
    fogCanvas.height = world.fogRows;
  }

  if (needsRedraw) {
    fCtx.clearRect(0, 0, world.fogCols, world.fogRows);
    let lastStyle = '';
    for (let gy = 0; gy < world.fogRows; gy++) {
      const rowOff = gy * world.fogCols;
      for (let gx = 0; gx < world.fogCols; gx++) {
        const state = world.fogGrid[rowOff + gx];
        if (state === 0) {
          if (lastStyle !== 'rgba(8, 12, 10, 0.96)') {
            lastStyle = 'rgba(8, 12, 10, 0.96)';
            fCtx.fillStyle = lastStyle;
          }
          fCtx.fillRect(gx, gy, 1, 1);
        } else if (state === 1) {
          if (lastStyle !== 'rgba(10, 15, 13, 0.52)') {
            lastStyle = 'rgba(10, 15, 13, 0.52)';
            fCtx.fillStyle = lastStyle;
          }
          fCtx.fillRect(gx, gy, 1, 1);
        }
      }
    }
    fogCanvasCacheMap.set(fogCanvas, {
      grid: world.fogGrid,
      version: fogVersion,
      cols: world.fogCols,
      rows: world.fogRows,
    });
  }

  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(fogCanvas, 0, 0, world.width, world.height);
  ctx.restore();
  void camX;
  void camY;
  void viewW;
  void viewH;
}

export function renderMinimap(
  ctx: CanvasRenderingContext2D,
  world: RTSWorld,
  viewW: number,
  viewH: number,
) {
  const mw = ctx.canvas.width;
  const mh = ctx.canvas.height;
  const sx = mw / world.width;
  const sy = mh / world.height;

  const palette = BIOME_PALETTES[world.biome] ?? BIOME_PALETTES.meadow;
  ctx.fillStyle = palette.minimapBg;
  ctx.fillRect(0, 0, mw, mh);

  if (world.biome === 'rivers' || world.biome === 'ice') {
    ctx.strokeStyle =
      world.biome === 'ice' ? 'rgba(186, 230, 253, 0.7)' : 'rgba(56, 189, 248, 0.65)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(mw * 0.16, mh * 0.05);
    ctx.lineTo(mw * 0.84, mh * 0.95);
    ctx.stroke();
  }

  // Road diagonal hint
  ctx.strokeStyle = 'rgba(166, 135, 89, 0.45)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(370 * sx, (world.height - 370) * sy);
  ctx.lineTo((world.width - 370) * sx, 370 * sy);
  ctx.stroke();

  // Resources
  for (const r of world.resources) {
    if (r.amount <= 0) continue;
    if (getFogStateAt(world, r.x, r.y) === 0) continue;
    ctx.fillStyle = RESOURCE_LABELS[r.type].color;
    ctx.fillRect(r.x * sx - 1.5, r.y * sy - 1.5, 3, 3);
  }

  // Buildings
  for (const b of world.buildings) {
    if (b.faction === 'red' && getFogStateAt(world, b.x, b.y) === 0) continue;
    ctx.fillStyle = b.faction === 'blue' ? '#38bdf8' : '#ef4444';
    const sz = b.kind === 'bastion' ? 7 : 5;
    ctx.fillRect(b.x * sx - sz / 2, b.y * sy - sz / 2, sz, sz);
  }

  // Units
  for (const u of world.units) {
    if (u.faction === 'red' && getFogStateAt(world, u.x, u.y) < 2) continue;
    ctx.fillStyle = u.faction === 'blue' ? '#7dd3fc' : '#f87171';
    ctx.fillRect(u.x * sx - 1.5, u.y * sy - 1.5, 3, 3);
  }

  // Fog on minimap
  if (getConfig('fogOfWarEnabled')) {
    const cw = mw / world.fogCols;
    const ch = mh / world.fogRows;
    for (let gy = 0; gy < world.fogRows; gy++) {
      const off = gy * world.fogCols;
      for (let gx = 0; gx < world.fogCols; gx++) {
        const st = world.fogGrid[off + gx];
        if (st === 0) {
          ctx.fillStyle = 'rgba(5, 9, 7, 0.92)';
          ctx.fillRect(gx * cw, gy * ch, cw + 0.5, ch + 0.5);
        } else if (st === 1) {
          ctx.fillStyle = 'rgba(5, 9, 7, 0.42)';
          ctx.fillRect(gx * cw, gy * ch, cw + 0.5, ch + 0.5);
        }
      }
    }
  }

  // Attack alert pings
  for (const ping of world.alertPings) {
    const pulse = (Math.sin(world.time * 12) + 1) * 0.5;
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(ping.x * sx, ping.y * sy, 5 + pulse * 8, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Camera viewport rectangle
  ctx.strokeStyle = '#fef08a';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(
    world.camX * sx,
    world.camY * sy,
    viewW * sx,
    viewH * sy,
  );
}
