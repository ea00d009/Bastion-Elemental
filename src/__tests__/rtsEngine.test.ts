import {describe, expect, it} from 'vitest';
import {
  BASTION_HEAL_RADIUS,
  BUILDING_SPECS,
  ERA_SPECS,
  PET_RESPAWN_TIME,
  TOTAL_LEVELS,
  UNIT_SPECS,
  UPGRADE_SPECS,
  getConfig,
  getLevelSpec,
  isHeroUnitKind,
  isPetUnitKind,
} from '../constants';
import {
  advanceFactionEra,
  buildHudSnapshot,
  canAfford,
  computeUnitStats,
  createInitialWorld,
  createSpriteRenderers,
  getElementalMultiplier,
  getFactionPop,
  getFogStateAt,
  getPlayerProgressPressure,
  getUnitDisplayName,
  isPlacementValid,
  issueContextualOrder,
  placeBuildingAt,
  queueUnitTraining,
  researchFactionUpgrade,
  reviveFactionHero,
  selectVisibleUnitsOfKind,
  spawnBuilding,
  spawnEliteUnit,
  spawnUnit,
  spendResources,
  updateFogOfWar,
  updateWorld,
} from '../rtsEngine';
import type {RTSWorld} from '../rtsTypes';
import {spawnTelegraph} from '../systems/waveEvents';
import {
  DEFAULT_HERO_BUILD,
  computeHeroStats,
} from '../systems/heroCustomization';

function stepWorld(
  world: RTSWorld,
  seconds: number,
  dt = 0.1,
  assistOn = false,
) {
  const renderers = createSpriteRenderers();
  const steps = Math.ceil(seconds / dt);
  for (let i = 0; i < steps; i++) {
    updateWorld(world, dt, renderers, assistOn);
    if (world.outcome !== 'none') break;
  }
}

function findValidSpotNear(
  world: RTSWorld,
  kind: 'refugio' | 'dojo' | 'laboratorio' | 'torre',
  originX: number,
  originY: number,
  faction: 'blue' | 'red' = 'blue',
): {x: number; y: number} {
  for (let radius = 120; radius <= 380; radius += 25) {
    for (let angle = 0; angle < Math.PI * 2; angle += Math.PI / 8) {
      const x = Math.round(originX + Math.cos(angle) * radius);
      const y = Math.round(originY + Math.sin(angle) * radius);
      if (isPlacementValid(world, kind, x, y, faction)) {
        return {x, y};
      }
    }
  }
  throw new Error(`No valid placement spot found for ${kind}`);
}

describe('Bastión Elemental — Motor RTS (rtsEngine)', () => {
  describe('Inicialización del mundo y Niebla de Guerra', () => {
    it('crea ambos bastiones, tropas iniciales y asigna obreros automáticamente', () => {
      const world = createInitialWorld(1280, 720);

      const blueBastion = world.buildings.find(
        (b) => b.faction === 'blue' && b.kind === 'bastion',
      );
      const redBastion = world.buildings.find(
        (b) => b.faction === 'red' && b.kind === 'bastion',
      );

      expect(blueBastion).toBeDefined();
      expect(redBastion).toBeDefined();
      expect(blueBastion!.hp).toBe(getConfig('bastionMaxHp'));
      expect(redBastion!.hp).toBe(getConfig('bastionMaxHp'));
      expect(world.selectedBuildingId).toBe(blueBastion!.id);

      const blueUnits = world.units.filter((u) => u.faction === 'blue');
      const redUnits = world.units.filter((u) => u.faction === 'red');
      expect(blueUnits).toHaveLength(6); // 3 Brutos + 1 Sparklet + 1 Héroe + 1 Mascota
      expect(redUnits).toHaveLength(6); // 3 Brutos + 1 Diablillo Sombrío + 1 Jefe IA + 1 Mascota IA

      const blueWorkers = blueUnits.filter((u) => u.kind === 'bruto');
      expect(blueWorkers).toHaveLength(3);
      for (const worker of blueWorkers) {
        expect(worker.order).toBe('gather');
        expect(worker.targetResourceId).not.toBeNull();
      }

      // Niebla de guerra: base azul visible (2), base roja sin explorar (0)
      expect(getFogStateAt(world, blueBastion!.x, blueBastion!.y)).toBe(2);
      expect(getFogStateAt(world, redBastion!.x, redBastion!.y)).toBe(0);
    });

    it('genera un HudSnapshot coherente desde el inicio', () => {
      const world = createInitialWorld(1280, 720);
      const hud = buildHudSnapshot(world);

      expect(hud.era).toBe(1);
      expect(hud.pop).toBe(5); // 3 Brutos + 1 Sparklet + 1 Héroe (la Mascota no ocupa población)
      expect(hud.maxPop).toBe(getConfig('basePopulationCap'));
      expect(hud.heroAlive).toBe(true);
      expect(hud.petAlive).toBe(true);
      expect(hud.hasDojo).toBe(false);
      expect(hud.hasLab).toBe(false);
      expect(hud.selection.kind).toBe('building');
      expect(hud.selection.buildingKind).toBe('bastion');
    });
  });

  describe('Economía, recursos y población', () => {
    it('evalúa y descuenta los 4 recursos correctamente', () => {
      const pool = {bayas: 100, madera: 80, piedra: 50, polvo: 40};
      expect(canAfford(pool, {bayas: 100, madera: 80, piedra: 50, polvo: 40})).toBe(true);
      expect(canAfford(pool, {bayas: 101, madera: 0, piedra: 0, polvo: 0})).toBe(false);

      spendResources(pool, {bayas: 35, madera: 20, piedra: 10, polvo: 15});
      expect(pool).toEqual({bayas: 65, madera: 60, piedra: 40, polvo: 25});
    });

    it('los Brutos recolectan y depositan recursos en el Bastión Azul al avanzar el tiempo', () => {
      const world = createInitialWorld(1280, 720);
      const initialTotal =
        world.factions.blue.resources.bayas +
        world.factions.blue.resources.madera +
        world.factions.blue.resources.piedra +
        world.factions.blue.resources.polvo;

      stepWorld(world, 15, 0.1);

      const afterTotal =
        world.factions.blue.resources.bayas +
        world.factions.blue.resources.madera +
        world.factions.blue.resources.piedra +
        world.factions.blue.resources.polvo;

      expect(afterTotal).toBeGreaterThan(initialTotal);
      expect(world.score).toBeGreaterThan(0);
    });

    it('construir un Refugio aumenta el tope de población en +5 solo al finalizar', () => {
      const world = createInitialWorld(1280, 720);
      const blueBastion = world.buildings.find(
        (b) => b.faction === 'blue' && b.kind === 'bastion',
      )!;
      const baseMax = getFactionPop(world, 'blue').maxPop;

      const spot = findValidSpotNear(world, 'refugio', blueBastion.x, blueBastion.y);
      expect(placeBuildingAt(world, 'blue', 'refugio', spot.x, spot.y)).toBe(true);

      // Mientras está en construcción aún no suma capacidad
      expect(getFactionPop(world, 'blue').maxPop).toBe(baseMax);

      // Simulamos hasta que el Bruto termine el Refugio
      stepWorld(world, 15, 0.1);
      const refugio = world.buildings.find(
        (b) => b.faction === 'blue' && b.kind === 'refugio',
      )!;
      expect(refugio.underConstruction).toBe(false);
      expect(getFactionPop(world, 'blue').maxPop).toBe(
        baseMax + getConfig('refugioPopBonus'),
      );
    });
  });

  describe('Colocación de edificios, Eras y Evoluciones', () => {
    it('impide construir en niebla sin explorar o edificios bloqueados por Era', () => {
      const world = createInitialWorld(1280, 720);
      const blueBastion = world.buildings.find(
        (b) => b.faction === 'blue' && b.kind === 'bastion',
      )!;
      const redBastion = world.buildings.find(
        (b) => b.faction === 'red' && b.kind === 'bastion',
      )!;

      // En niebla sin explorar (cerca de base roja)
      expect(isPlacementValid(world, 'refugio', redBastion.x - 150, redBastion.y + 150, 'blue')).toBe(
        false,
      );

      // Laboratorio requiere Era II
      world.factions.blue.resources = {bayas: 999, madera: 999, piedra: 999, polvo: 999};
      const spot = findValidSpotNear(world, 'laboratorio', blueBastion.x, blueBastion.y);
      expect(placeBuildingAt(world, 'blue', 'laboratorio', spot.x, spot.y)).toBe(false);
    });

    it('permite avanzar de Era I -> V e investigar Evoluciones Major, Rex, Omega y Apex retroactivamente', () => {
      const world = createInitialWorld(1280, 720);
      world.factions.blue.resources = {bayas: 6000, madera: 6000, piedra: 6000, polvo: 6000};

      const draconis = spawnUnit(world, 'blue', 'draconis', 500, 1500);
      const bruto = world.units.find((u) => u.faction === 'blue' && u.kind === 'bruto')!;
      const baseHp = draconis.maxHp;
      const baseAtk = draconis.attack;

      // En Era I no se puede investigar evo_major ni evo_rex
      expect(researchFactionUpgrade(world, 'blue', 'evo_major')).toBe(false);

      // Avance a Era II
      expect(advanceFactionEra(world, 'blue')).toBe(true);
      expect(world.factions.blue.era).toBe(2);

      // No se puede saltar directo a evo_rex sin evo_major (ni en Era II)
      expect(researchFactionUpgrade(world, 'blue', 'evo_rex')).toBe(false);

      // Investigar Evolución Major
      expect(researchFactionUpgrade(world, 'blue', 'evo_major')).toBe(true);
      expect(draconis.evoStage).toBe(1);
      expect(draconis.maxHp).toBeGreaterThan(baseHp);
      expect(draconis.attack).toBeGreaterThan(baseAtk);
      expect(bruto.evoStage).toBe(0); // Bruto no evoluciona

      // Avance a Era III e investigación de Evolución Rex
      expect(advanceFactionEra(world, 'blue')).toBe(true);
      expect(world.factions.blue.era).toBe(3);

      const majorHp = draconis.maxHp;
      expect(researchFactionUpgrade(world, 'blue', 'evo_rex')).toBe(true);
      expect(draconis.evoStage).toBe(2);
      expect(draconis.maxHp).toBeGreaterThan(majorHp);

      // Avance a Era IV -> Omega y Era V -> Apex
      expect(advanceFactionEra(world, 'blue')).toBe(true);
      expect(world.factions.blue.era).toBe(4);
      expect(researchFactionUpgrade(world, 'blue', 'evo_omega')).toBe(true);
      expect(draconis.evoStage).toBe(3);
      expect(getUnitDisplayName('draconis', draconis.evoStage)).toBe('Draconis Omega');

      expect(advanceFactionEra(world, 'blue')).toBe(true);
      expect(world.factions.blue.era).toBe(5);
      expect(advanceFactionEra(world, 'blue')).toBe(false); // Ya está en Era máxima (V)

      const omegaHp = draconis.maxHp;
      expect(researchFactionUpgrade(world, 'blue', 'evo_apex')).toBe(true);
      expect(draconis.evoStage).toBe(4);
      expect(draconis.maxHp).toBeGreaterThan(omegaHp);
      expect(getUnitDisplayName('draconis', draconis.evoStage)).toBe('Draconis Apex');

      const expectedStats = computeUnitStats(world, 'blue', 'draconis', 4, false);
      expect(draconis.maxHp).toBe(expectedStats.maxHp);
      expect(draconis.attack).toBe(expectedStats.attack);
    });

    it('respeta la Era requerida y el límite de cola (5) al entrenar unidades', () => {
      const world = createInitialWorld(1280, 720);
      world.factions.blue.resources = {bayas: 2000, madera: 2000, piedra: 2000, polvo: 2000};

      const dojo = spawnBuilding(world, 'blue', 'dojo', 620, 1550, false);

      // Terralith bloqueado en Era I
      expect(queueUnitTraining(world, 'blue', dojo.id, 'terralith')).toBe(false);

      // Encolar hasta 5 unidades (pop inicial 4 + 5 = 9 <= 10)
      for (let i = 0; i < 5; i++) {
        expect(queueUnitTraining(world, 'blue', dojo.id, 'draconis')).toBe(true);
      }
      // 6ta en cola rechazada por límite de cola = 5
      expect(queueUnitTraining(world, 'blue', dojo.id, 'draconis')).toBe(false);

      // Al avanzar el tiempo del entrenamiento, aparece al menos un Draconis
      stepWorld(world, UNIT_SPECS.draconis.trainTime + 0.5, 0.1);
      const blueDraconis = world.units.filter(
        (u) => u.faction === 'blue' && u.kind === 'draconis',
      );
      expect(blueDraconis.length).toBeGreaterThanOrEqual(1);
    });
  });

  describe('Combate, Triángulo Elemental, Torres y Curación', () => {
    it('calcula correctamente los multiplicadores del triángulo elemental y asedio', () => {
      expect(getElementalMultiplier('fire', 'plant', false).mult).toBe(1.5);
      expect(getElementalMultiplier('water', 'fire', false).mult).toBe(1.5);
      expect(getElementalMultiplier('plant', 'water', false).mult).toBe(1.5);
      expect(getElementalMultiplier('fire', 'water', false).mult).toBe(1.0);
      expect(getElementalMultiplier('lightning', 'fire', false).mult).toBe(1.0);
      expect(getElementalMultiplier('siege', 'worker', true).mult).toBe(2.5);
      expect(getElementalMultiplier('siege', 'fire', false).mult).toBe(1.0);
    });

    it('el Bastión cura unidades aliadas heridas dentro de su radio', () => {
      const world = createInitialWorld(1280, 720);
      const blueBastion = world.buildings.find(
        (b) => b.faction === 'blue' && b.kind === 'bastion',
      )!;
      const wounded = spawnUnit(
        world,
        'blue',
        'draconis',
        blueBastion.x + BASTION_HEAL_RADIUS * 0.5,
        blueBastion.y,
      );
      wounded.hp = 50;

      stepWorld(world, 3, 0.1);
      expect(wounded.hp).toBeGreaterThan(50);
    });

    it('la Torre Energética ataca automáticamente a enemigos en rango', () => {
      const world = createInitialWorld(1280, 720);
      const tower = spawnBuilding(world, 'blue', 'torre', 1200, 1000, false);
      const enemy = spawnUnit(world, 'red', 'draconis', 1320, 1000);
      const startHp = enemy.hp;

      stepWorld(world, 2.5, 0.05);
      expect(enemy.hp).toBeLessThan(startHp);
      expect(tower.hp).toBeGreaterThan(0);
    });

    it('issueContextualOrder emite órdenes de ataque, movimiento y recolección', () => {
      const world = createInitialWorld(1280, 720);
      const scout = world.units.find(
        (u) => u.faction === 'blue' && u.kind === 'sparklet',
      )!;
      world.selectedUnitIds = [scout.id];

      // Orden de movimiento a terreno despejado
      expect(issueContextualOrder(world, scout.x + 120, scout.y - 60)).toBe(true);
      expect(scout.order).toBe('move');

      // Colocar enemigo visible al lado y ordenar ataque
      const enemy = spawnUnit(world, 'red', 'draconis', scout.x + 50, scout.y);
      updateFogOfWar(world);
      expect(issueContextualOrder(world, enemy.x, enemy.y)).toBe(true);
      expect(scout.order).toBe('attack');
      expect(scout.targetEntityId).toBe(enemy.id);
    });
  });

  describe('Condiciones de Victoria/Derrota y Simulación Headless de la IA', () => {
    it('detecta victoria cuando cae el Bastión Rojo y derrota cuando cae el Azul', () => {
      const worldWin = createInitialWorld(1280, 720);
      const redBastion = worldWin.buildings.find(
        (b) => b.faction === 'red' && b.kind === 'bastion',
      )!;
      // Colocamos Terraliths azules golpeando al Bastión Rojo casi destruido
      redBastion.hp = 20;
      const siege = spawnUnit(
        worldWin,
        'blue',
        'terralith',
        redBastion.x - 100,
        redBastion.y,
      );
      siege.order = 'attack';
      siege.targetEntityId = redBastion.id;

      stepWorld(worldWin, 3, 0.05);
      expect(worldWin.outcome).toBe('victory');
      expect(worldWin.score).toBeGreaterThanOrEqual(1500);

      // Escenario derrota
      const worldLose = createInitialWorld(1280, 720);
      const blueBastion = worldLose.buildings.find(
        (b) => b.faction === 'blue' && b.kind === 'bastion',
      )!;
      blueBastion.hp = 15;
      const attacker = spawnUnit(
        worldLose,
        'red',
        'draconis',
        blueBastion.x + 70,
        blueBastion.y,
      );
      attacker.order = 'attack';
      attacker.targetEntityId = blueBastion.id;

      stepWorld(worldLose, 3, 0.05);
      expect(worldLose.outcome).toBe('defeat');
    });

    it('simula 120 segundos headless: la IA Roja construye su Dojo, entrena tropas y mantiene el mundo estable', () => {
      const world = createInitialWorld(1280, 720);

      // 120 segundos simulados en ~1200 ticks sin UI
      stepWorld(world, 120, 0.1);

      // La IA Roja debe haber expandido su economía y construido su Dojo
      const redDojo = world.buildings.find(
        (b) => b.faction === 'red' && b.kind === 'dojo',
      );
      expect(redDojo).toBeDefined();
      expect(world.factions.red.unitsCreated).toBeGreaterThan(4);
      expect(world.ai.waveCount).toBeGreaterThanOrEqual(1);

      // Integridad numérica: ninguna entidad con NaN ni fuera de límites
      for (const u of world.units) {
        expect(Number.isFinite(u.x)).toBe(true);
        expect(Number.isFinite(u.y)).toBe(true);
        expect(Number.isFinite(u.hp)).toBe(true);
        expect(u.x).toBeGreaterThanOrEqual(0);
        expect(u.x).toBeLessThanOrEqual(world.width);
        expect(u.y).toBeGreaterThanOrEqual(0);
        expect(u.y).toBeLessThanOrEqual(world.height);
      }

      // Verificación de consistencia de costos de configuración
      expect(ERA_SPECS[2].cost.bayas).toBeGreaterThan(0);
      expect(ERA_SPECS[5].cost.polvo).toBeGreaterThan(ERA_SPECS[3].cost.polvo);
      expect(BUILDING_SPECS.dojo.cost.madera).toBeGreaterThan(0);
      expect(UPGRADE_SPECS.evo_rex.requires).toBe('evo_major');
      expect(UPGRADE_SPECS.evo_omega.requires).toBe('evo_rex');
      expect(UPGRADE_SPECS.evo_apex.requires).toBe('evo_omega');
    });
  });

  describe('Expansión: 5 Niveles, Nuevas Tropas, Edificios y Tecnologías', () => {
    it('genera 5 niveles de campaña con biomas distintos y dificultad creciente', () => {
      expect(TOTAL_LEVELS).toBe(5);
      const biomes = new Set<string>();
      for (let lvl = 1; lvl <= TOTAL_LEVELS; lvl++) {
        const w = createInitialWorld(1280, 720, lvl);
        biomes.add(w.biome);
        expect(w.level).toBe(lvl);
        expect(w.width).toBe(getLevelSpec(lvl).worldWidth);
      }
      expect(biomes.size).toBe(5);

      const w5 = createInitialWorld(1280, 720, 5);
      const redBastion = w5.buildings.find(
        (b) => b.faction === 'red' && b.kind === 'bastion',
      )!;
      expect(redBastion.maxHp).toBe(3200);
      expect(w5.factions.red.era).toBe(3);
      expect(
        w5.buildings.some((b) => b.faction === 'red' && b.kind === 'santuario'),
      ).toBe(true);
      expect(
        w5.buildings.some(
          (b) => b.faction === 'red' && b.kind === 'torre_infernal',
        ),
      ).toBe(true);
    });

    it('Almacén y Obelisco Solar generan recursos pasivos y fortify_walls refuerza edificios', () => {
      const world = createInitialWorld(1280, 720, 1);
      world.factions.blue.era = 5;
      world.factions.blue.resources = {bayas: 1000, madera: 1000, piedra: 1000, polvo: 1000};

      // Pausar obreros para aislar ingreso pasivo
      for (const u of world.units) {
        if (u.faction === 'blue') u.order = 'idle';
      }

      spawnBuilding(world, 'blue', 'almacen', 700, 1500, false);
      const obelisco = spawnBuilding(world, 'blue', 'obelisco', 850, 1500, false);
      const baseObeliscoHp = obelisco.maxHp;

      const beforePolvo = world.factions.blue.resources.polvo;
      const beforeBayas = world.factions.blue.resources.bayas;
      stepWorld(world, 5, 0.1);

      expect(world.factions.blue.resources.polvo).toBeGreaterThan(beforePolvo);
      expect(world.factions.blue.resources.bayas).toBeGreaterThan(beforeBayas);

      expect(researchFactionUpgrade(world, 'blue', 'fortify_walls')).toBe(true);
      expect(obelisco.maxHp).toBeGreaterThan(baseObeliscoHp);
    });

    it('Santuario entrena Cryomancer/Floramage/Voltstriker/Aetherion y sus habilidades funcionan', () => {
      const world = createInitialWorld(1280, 720, 1);
      world.factions.blue.era = 5;
      world.factions.blue.resources = {bayas: 4000, madera: 4000, piedra: 4000, polvo: 4000};

      const santuario = spawnBuilding(world, 'blue', 'santuario', 680, 1500, false);
      expect(queueUnitTraining(world, 'blue', santuario.id, 'cryomancer')).toBe(true);
      expect(queueUnitTraining(world, 'blue', santuario.id, 'floramage')).toBe(true);
      expect(queueUnitTraining(world, 'blue', santuario.id, 'voltstriker')).toBe(true);
      expect(queueUnitTraining(world, 'blue', santuario.id, 'aetherion')).toBe(true);

      // 1) Cryomancer ralentiza enemigos (slowTimer > 0)
      const cryo = spawnUnit(world, 'blue', 'cryomancer', 1100, 1100);
      const target1 = spawnUnit(world, 'red', 'botanicus', 1220, 1100);
      cryo.order = 'attack';
      cryo.targetEntityId = target1.id;
      stepWorld(world, 2, 0.05);
      expect(target1.slowTimer).toBeGreaterThan(0);

      // 2) Pyroclast hace daño en área (splash) a enemigos agrupados
      const pyro = spawnUnit(world, 'blue', 'pyroclast', 1100, 1400);
      const eA = spawnUnit(world, 'red', 'botanicus', 1240, 1400);
      const eB = spawnUnit(world, 'red', 'botanicus', 1265, 1410);
      const eBHpStart = eB.hp;
      pyro.order = 'attack';
      pyro.targetEntityId = eA.id;
      stepWorld(world, 2, 0.05);
      expect(eB.hp).toBeLessThan(eBHpStart);

      // 3) Floramage cura automáticamente a un aliado herido cercano
      const healer = spawnUnit(world, 'blue', 'floramage', 750, 950);
      const woundedAlly = spawnUnit(world, 'blue', 'draconis', 820, 950);
      woundedAlly.hp = 40;
      healer.order = 'idle';
      stepWorld(world, 2.5, 0.05);
      expect(woundedAlly.hp).toBeGreaterThan(40);

      // 4) Voltstriker encadena daño a un segundo enemigo cercano
      const volt = spawnUnit(world, 'blue', 'voltstriker', 1600, 1400);
      const v1 = spawnUnit(world, 'red', 'botanicus', 1700, 1400);
      const v2 = spawnUnit(world, 'red', 'botanicus', 1760, 1420);
      const v2Start = v2.hp;
      volt.order = 'attack';
      volt.targetEntityId = v1.id;
      stepWorld(world, 1.8, 0.05);
      expect(v2.hp).toBeLessThan(v2Start);

      // 5) Aetherion tiene multiplicador de daño contra edificios (+75%)
      const mult = getElementalMultiplier('arcane', 'worker', true, 1.75);
      expect(mult.mult).toBe(1.75);
    });

    it('selectVisibleUnitsOfKind selecciona todas las unidades aliadas del mismo tipo visibles en cámara', () => {
      const world = createInitialWorld(1280, 720, 1);
      // Cámara inicial enfocada en base azul (SW)
      const offscreenBruto = spawnUnit(world, 'blue', 'bruto', world.width - 120, 120);
      const visibleDraconis1 = spawnUnit(world, 'blue', 'draconis', world.camX + 200, world.camY + 200);
      const visibleDraconis2 = spawnUnit(world, 'blue', 'draconis', world.camX + 450, world.camY + 320);
      const offscreenDraconis = spawnUnit(world, 'blue', 'draconis', world.width - 150, 150);
      // Enemigo del mismo tipo dentro de cámara no debe seleccionarse
      const enemyDraconis = spawnUnit(world, 'red', 'draconis', world.camX + 300, world.camY + 250);

      // Doble clic en Bruto -> selecciona los 3 Brutos visibles, no el offscreen
      const pickedBrutos = selectVisibleUnitsOfKind(world, 'bruto', 1280, 720);
      expect(pickedBrutos).toHaveLength(3);
      expect(world.selectedUnitIds).not.toContain(offscreenBruto.id);
      expect(world.selectedBuildingId).toBeNull();

      // Doble clic en Draconis -> selecciona solo los 2 Draconis aliados visibles
      const pickedDraconis = selectVisibleUnitsOfKind(world, 'draconis', 1280, 720);
      expect(pickedDraconis.map((u) => u.id).sort()).toEqual(
        [visibleDraconis1.id, visibleDraconis2.id].sort(),
      );
      expect(world.selectedUnitIds).not.toContain(offscreenDraconis.id);
      expect(world.selectedUnitIds).not.toContain(enemyDraconis.id);
    });

    it('los Brutos atacan con daño leve al recibir orden o al defenderse de enemigos cercanos', () => {
      const world = createInitialWorld(1280, 720, 1);
      const bruto = spawnUnit(world, 'blue', 'bruto', 1200, 1200);
      const enemy = spawnUnit(world, 'red', 'sparklet', 1255, 1200);
      const startHp = enemy.hp;

      // Bruto inactivo detecta y ataca automáticamente en rango cercano de autodefensa
      bruto.order = 'idle';
      stepWorld(world, 2.5, 0.05);

      expect(bruto.attack).toBeLessThan(UNIT_SPECS.draconis.attack);
      expect(enemy.hp).toBeLessThan(startHp);
    });

    it('genera mapas aleatorios por semilla y respeta los tipos Bosque, Ríos/Lagos y Hielo', () => {
      const wIce = createInitialWorld(1280, 720, 1, 'hielo', 12345);
      const wRivers = createInitialWorld(1280, 720, 1, 'rios', 12345);
      const wForestA = createInitialWorld(1280, 720, 1, 'bosque', 11111);
      const wForestB = createInitialWorld(1280, 720, 1, 'bosque', 99999);

      expect(wIce.biome).toBe('ice');
      expect(wRivers.biome).toBe('rivers');
      expect(wForestA.biome).toBe('meadow');
      expect(wForestA.mapSeed).toBe(11111);
      expect(wForestB.mapSeed).toBe(99999);

      // Distinta semilla genera posiciones distintas en los recursos exteriores
      const lastA = wForestA.resources[wForestA.resources.length - 1];
      const lastB = wForestB.resources[wForestB.resources.length - 1];
      expect(lastA.x !== lastB.x || lastA.y !== lastB.y).toBe(true);
    });

    it('inicia con el Héroe y Mascota elegidos (no aleatorios), IA con Jefe/Mascota y tropas exclusivas', () => {
      const world = createInitialWorld(
        1280,
        720,
        1,
        'bosque',
        4242,
        'nerida',
        'lobo_glacial',
      );

      const blueHero = world.units.find(
        (u) => u.faction === 'blue' && isHeroUnitKind(u.kind),
      );
      const bluePet = world.units.find(
        (u) => u.faction === 'blue' && isPetUnitKind(u.kind),
      );
      const redHero = world.units.find(
        (u) => u.faction === 'red' && isHeroUnitKind(u.kind),
      );
      const redPet = world.units.find(
        (u) => u.faction === 'red' && isPetUnitKind(u.kind),
      );

      expect(blueHero?.kind).toBe('nerida');
      expect(bluePet?.kind).toBe('lobo_glacial');
      expect(bluePet?.ownerHeroId).toBe(blueHero?.id);

      // La IA tiene Héroe Jefe, Mascota Sombría y tropas exclusivas distintas al jugador
      expect(redHero?.kind).toBe('malakor');
      expect(redPet?.kind).toBe('cuervo_sombra');
      expect(
        world.units.some((u) => u.faction === 'red' && u.kind === 'imp_sombrio'),
      ).toBe(true);

      // Si cae la Mascota mientras el Héroe sigue vivo, reaparece tras PET_RESPAWN_TIME
      world.units = world.units.filter((u) => u.id !== bluePet!.id);
      stepWorld(world, PET_RESPAWN_TIME + 1.5, 0.2);
      const respawnedPet = world.units.find(
        (u) => u.faction === 'blue' && isPetUnitKind(u.kind),
      );
      expect(respawnedPet?.kind).toBe('lobo_glacial');

      // Si cae el Héroe, puede revivirse desde el Bastión
      world.factions.blue.resources = {bayas: 500, madera: 500, piedra: 500, polvo: 500};
      world.units = world.units.filter((u) => u.id !== blueHero!.id);
      expect(reviveFactionHero(world, 'blue')).toBe(true);
      stepWorld(world, UNIT_SPECS.nerida.trainTime + 1, 0.1);
      expect(
        world.units.some((u) => u.faction === 'blue' && u.kind === 'nerida'),
      ).toBe(true);
    });

    it('la mascota Brote Espinoso cura automáticamente a su Héroe herido', () => {
      const world = createInitialWorld(
        1280,
        720,
        1,
        'bosque',
        1010,
        'sylvan',
        'brote_espinoso',
      );
      const hero = world.units.find(
        (u) => u.faction === 'blue' && u.kind === 'sylvan',
      )!;
      hero.hp = 120;
      stepWorld(world, 2.5, 0.05);
      expect(hero.hp).toBeGreaterThan(120);
    });
  });

  describe('Integración Wave 2A: Reacciones Elementales, Telegraphs, Élites y Object Pools', () => {
    it('detona Reacciones Elementales en combate real dentro de updateWorld y actualiza HudSnapshot', () => {
      const world = createInitialWorld(1280, 720, 1, 'bosque', 7777);
      world.vfx.prefs.reduceMotion = true; // desactiva hit-stop para timing determinista

      const enemy = spawnUnit(world, 'red', 'caballero_eclipse', 1300, 1100);
      enemy.maxHp = 800;
      enemy.hp = 800;
      enemy.order = 'idle';

      const fireUnit = spawnUnit(world, 'blue', 'draconis', 1260, 1100);
      const waterUnit = spawnUnit(world, 'blue', 'aquarius', 1180, 1100);
      fireUnit.order = 'attack';
      fireUnit.targetEntityId = enemy.id;
      waterUnit.order = 'attack';
      waterUnit.targetEntityId = enemy.id;

      stepWorld(world, 2.6, 0.05);

      expect(world.matchStats.reactionsTriggered).toBeGreaterThanOrEqual(1);
      expect(world.matchStats.damageByElement.fire).toBeGreaterThan(0);
      expect(world.matchStats.damageByElement.water).toBeGreaterThan(0);
      expect(world.recentReaction?.id).toBe('vaporizacion');

      const hud = buildHudSnapshot(world);
      expect(hud.matchStats.reactionsTriggered).toBeGreaterThanOrEqual(1);
      expect(hud.matchStats.topReaction?.id).toBe('vaporizacion');
      expect(hud.recentReaction?.id).toBe('vaporizacion');
    });

    it('resuelve zonas telegrafiadas (TelegraphZone), ataques de Élites y registra élites derrotados', () => {
      const world = createInitialWorld(1280, 720, 1, 'bosque', 8888);
      world.vfx.prefs.reduceMotion = true;

      const victim = spawnUnit(world, 'blue', 'draconis', 1200, 1200);
      victim.maxHp = 400;
      victim.hp = 400;
      const startHp = victim.hp;

      spawnTelegraph(world.waveEvents, {
        x: victim.x,
        y: victim.y,
        radius: 80,
        kind: 'meteor',
        damage: 90,
        duration: 0.6,
        faction: 'red',
      });
      expect(world.waveEvents.telegraphs).toHaveLength(1);

      stepWorld(world, 0.8, 0.05);
      expect(world.waveEvents.telegraphs).toHaveLength(0);
      expect(victim.hp).toBeLessThan(startHp);

      // Enemigo Élite lanza habilidades telegrafiadas y suma elitesDefeated al caer
      const elite = spawnEliteUnit(world, 'red', 'caballero_eclipse', 1350, 1200);
      elite.eliteAbilityTimer = 0.2;
      elite.order = 'attack';
      elite.targetEntityId = victim.id;
      stepWorld(world, 0.4, 0.05);
      expect(world.waveEvents.telegraphs.length).toBeGreaterThanOrEqual(1);

      // Derrotar al Élite con tropas azules
      elite.hp = 5;
      const killer = spawnUnit(world, 'blue', 'draconis', elite.x - 30, elite.y);
      killer.order = 'attack';
      killer.targetEntityId = elite.id;
      stepWorld(world, 1.5, 0.05);
      expect(world.matchStats.elitesDefeated).toBeGreaterThanOrEqual(1);
    });

    it('usa ObjectPools del mundo para reciclar partículas, proyectiles y textos flotantes sin fugas', () => {
      const world = createInitialWorld(1280, 720, 1, 'bosque', 9999);
      world.vfx.prefs.reduceMotion = true;

      const archer = spawnUnit(world, 'blue', 'aquarius', 1100, 1100);
      const target = spawnUnit(world, 'red', 'botanicus', 1210, 1100);
      target.maxHp = 500;
      target.hp = 500;
      archer.order = 'attack';
      archer.targetEntityId = target.id;

      stepWorld(world, 4.0, 0.05);

      const telemetry = world.pools.getTelemetry();
      expect(telemetry.particles.recycled).toBeGreaterThan(0);
      expect(telemetry.projectiles.recycled).toBeGreaterThan(0);
      expect(telemetry.particles.active).toBe(world.particles.length);
      expect(telemetry.projectiles.active).toBe(world.projectiles.length);
      expect(telemetry.floatingTexts.active).toBe(world.floatingTexts.length);
    });

    it('escala suavemente la dificultad de la IA según la Era y la población del jugador', () => {
      const earlyWorld = createInitialWorld(1280, 720, 1, 'bosque', 5151);
      const midWorld = createInitialWorld(1280, 720, 1, 'bosque', 5151);
      const lateWorld = createInitialWorld(1280, 720, 1, 'bosque', 5151);

      // midWorld: jugador creció en población (Era 1, +16 unidades)
      for (let i = 0; i < 16; i++) {
        spawnUnit(midWorld, 'blue', 'draconis', 420 + (i % 4) * 35, 1450 + Math.floor(i / 4) * 35);
      }

      // lateWorld: jugador avanzó a Era 4 y tiene población alta
      lateWorld.factions.blue.era = 4;
      for (let i = 0; i < 24; i++) {
        spawnUnit(lateWorld, 'blue', 'draconis', 420 + (i % 6) * 32, 1400 + Math.floor(i / 6) * 32);
      }

      const pEarly = getPlayerProgressPressure(earlyWorld);
      const pMid = getPlayerProgressPressure(midWorld);
      const pLate = getPlayerProgressPressure(lateWorld);

      expect(pEarly).toBeLessThan(0.1);
      expect(pMid).toBeGreaterThan(pEarly);
      expect(pLate).toBeGreaterThan(pMid);
      expect(pLate).toBeGreaterThan(0.7);

      // Comparamos ritmo de descenso del waveTimer e ingreso pasivo tras 10s (aislando obreros rojos)
      for (const w of [earlyWorld, lateWorld]) {
        w.vfx.prefs.reduceMotion = true;
        w.units = w.units.filter((u) => !(u.faction === 'red' && u.kind === 'bruto'));
        w.factions.red.resources = {bayas: 0, madera: 0, piedra: 0, polvo: 0};
      }

      const earlyWaveBefore = earlyWorld.ai.waveTimer;
      const lateWaveBefore = lateWorld.ai.waveTimer;
      stepWorld(earlyWorld, 10, 0.1);
      stepWorld(lateWorld, 10, 0.1);

      const earlyWaveDelta = earlyWaveBefore - earlyWorld.ai.waveTimer;
      const lateWaveDelta = lateWaveBefore - lateWorld.ai.waveTimer;
      expect(lateWaveDelta).toBeGreaterThan(earlyWaveDelta * 1.4);
      expect(lateWorld.factions.red.resources.polvo).toBeGreaterThan(
        earlyWorld.factions.red.resources.polvo * 1.5,
      );
      // También verificamos que el thinkTimer en lateWorld es más rápido que en earlyWorld
      expect(lateWorld.ai.thinkTimer).toBeLessThanOrEqual(4.2);
    });

    it('aplica HeroBuildConfig personalizado al Héroe al inicio, al revivir y conserva compatibilidad por defecto', () => {
      // 1) Compatibilidad por defecto sin heroBuild explícito -> usa DEFAULT_HERO_BUILD
      const defaultWorld = createInitialWorld(
        1280,
        720,
        1,
        'bosque',
        6060,
        'ignis',
        'fenix_brasita',
      );
      expect(defaultWorld.heroBuild).toEqual(DEFAULT_HERO_BUILD);
      const defaultHero = defaultWorld.units.find(
        (u) => u.faction === 'blue' && u.kind === 'ignis',
      )!;
      const expectedDefault = computeHeroStats('ignis', DEFAULT_HERO_BUILD);
      expect(defaultHero.maxHp).toBe(expectedDefault.maxHp);
      expect(defaultHero.attack).toBe(expectedDefault.attack);
      expect(defaultHero.defense).toBe(expectedDefault.defense);
      expect(defaultHero.range).toBe(expectedDefault.range);

      // 2) Build personalizado (Tanque + Maestría) al inicio y al revivir desde el Bastión
      const customBuild = {fuerza: 0, velocidad: 1, vitalidad: 3, maestria: 2};
      const customWorld = createInitialWorld(
        1280,
        720,
        1,
        'bosque',
        6060,
        'nerida',
        'lobo_glacial',
        customBuild,
      );
      customWorld.vfx.prefs.reduceMotion = true;
      const expectedCustom = computeHeroStats('nerida', customBuild);
      const customHero = customWorld.units.find(
        (u) => u.faction === 'blue' && u.kind === 'nerida',
      )!;

      expect(customHero.maxHp).toBe(expectedCustom.maxHp);
      expect(customHero.attack).toBe(expectedCustom.attack);
      expect(customHero.defense).toBe(expectedCustom.defense);
      expect(customHero.range).toBe(expectedCustom.range);
      expect(customHero.auraRadiusMult).toBeCloseTo(expectedCustom.auraRadiusMult, 3);
      expect(customHero.reactionPowerMult).toBeCloseTo(
        expectedCustom.reactionPowerMult,
        3,
      );
      expect(customHero.attackCooldownMult).toBeCloseTo(0.96, 3);

      // Matar al héroe y revivirlo desde el Bastión -> mantiene los atributos personalizados
      customWorld.factions.blue.resources = {
        bayas: 800,
        madera: 800,
        piedra: 800,
        polvo: 800,
      };
      customWorld.units = customWorld.units.filter((u) => u.id !== customHero.id);
      expect(reviveFactionHero(customWorld, 'blue')).toBe(true);
      stepWorld(customWorld, UNIT_SPECS.nerida.trainTime + 1, 0.1);

      const revivedHero = customWorld.units.find(
        (u) => u.faction === 'blue' && u.kind === 'nerida',
      );
      expect(revivedHero).toBeDefined();
      expect(revivedHero!.maxHp).toBe(expectedCustom.maxHp);
      expect(revivedHero!.defense).toBe(expectedCustom.defense);
      expect(revivedHero!.range).toBe(expectedCustom.range);
      expect(revivedHero!.reactionPowerMult).toBeCloseTo(
        expectedCustom.reactionPowerMult,
        3,
      );
    });
  });
});
