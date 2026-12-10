import { describe, expect, it, vi } from 'vitest';
import {
  PRIME_WINDOW_SEC,
  REACTION_CATALOG,
  REACTION_ICD_SEC,
  REACTION_LIST,
  ReactionId,
  applyElementalHit,
  createElementalStatusState,
  getArmorShredMultiplier,
  getEntityElementalStatus,
  getPrimedElement,
  isStunned,
  removeEntityStatus,
  resolveReactionId,
  tickElementalStatuses,
} from '../systems/elementalReactions';
import {
  WAVE_EVENT_CATALOG,
  WAVE_EVENT_EARLY_GRACE_SEC,
  WAVE_EVENT_FIRST_TRIGGER_SEC,
  WAVE_EVENT_MAX_INTERVAL_SEC,
  WAVE_EVENT_MIN_INTERVAL_SEC,
  computeWaveEventPressure,
  createWaveEventState,
  getFirstWaveEventTime,
  renderTelegraphs,
  spawnTelegraph,
  tickTelegraphs,
  updateWaveEvents,
} from '../systems/waveEvents';
import {
  DEFAULT_HERO_BUILD,
  HERO_BUILD_PRESETS,
  HERO_STAT_MAX_PER_ATTR,
  HERO_STAT_META,
  HERO_STAT_POINT_BUDGET,
  computeHeroStats,
  getHeroBuildPointsUsed,
  sanitizeHeroBuild,
} from '../systems/heroCustomization';
import {
  KEYBOARD_SHORTCUTS,
  PROFILE_STORAGE_KEY,
  StorageLike,
  commitMatchToProfile,
  createMatchStats,
  getTopReaction,
  loadPlayerProfile,
  recordDamage,
  recordEliteKill,
  recordReaction,
  resetPlayerProfile,
  updatePlayerPrefs,
} from '../systems/playerProfile';

function createMemoryStorage(): StorageLike & { store: Map<string, string> } {
  const store = new Map<string, string>();
  return {
    store,
    getItem(key: string) {
      return store.has(key) ? store.get(key)! : null;
    },
    setItem(key: string, value: string) {
      store.set(key, value);
    },
    removeItem(key: string) {
      store.delete(key);
    },
  };
}

describe('Sistema de Reacciones Elementales (elementalReactions)', () => {
  it('expone las 6 reacciones con metadatos completos en español', () => {
    const expectedIds: ReactionId[] = [
      'vaporizacion',
      'sobrecarga',
      'electrocucion',
      'incendio_vivo',
      'raiz_cristalina',
      'resonancia_arcana',
    ];
    expect(REACTION_LIST).toHaveLength(6);
    for (const id of expectedIds) {
      const spec = REACTION_CATALOG[id];
      expect(spec).toBeDefined();
      expect(spec.name.length).toBeGreaterThan(3);
      expect(spec.shortDescription.length).toBeGreaterThan(10);
      expect(spec.color.startsWith('#')).toBe(true);
      expect(spec.bonusDamageMult).toBeGreaterThan(0);
      expect(spec.aoeRadius).toBeGreaterThan(0);
    }
  });

  it('detona las 6 reacciones elementales (incluyendo simetría de orden y Arcano+cualquiera)', () => {
    const pairs: Array<{
      first: 'fire' | 'water' | 'plant' | 'lightning' | 'arcane';
      second: 'fire' | 'water' | 'plant' | 'lightning' | 'arcane' | 'siege';
      expected: ReactionId;
    }> = [
      { first: 'fire', second: 'water', expected: 'vaporizacion' },
      { first: 'water', second: 'fire', expected: 'vaporizacion' },
      { first: 'fire', second: 'lightning', expected: 'sobrecarga' },
      { first: 'water', second: 'lightning', expected: 'electrocucion' },
      { first: 'fire', second: 'plant', expected: 'incendio_vivo' },
      { first: 'water', second: 'plant', expected: 'raiz_cristalina' },
      { first: 'arcane', second: 'fire', expected: 'resonancia_arcana' },
      { first: 'plant', second: 'arcane', expected: 'resonancia_arcana' },
      { first: 'arcane', second: 'siege', expected: 'resonancia_arcana' },
    ];

    for (const { first, second, expected } of pairs) {
      expect(resolveReactionId(first, second)).toBe(expected);

      const state = createElementalStatusState();
      const firstHit = applyElementalHit(state, 'enemy_1', first, 40, 10, 'blue');
      expect(firstHit.triggered).toBeNull();
      expect(firstHit.primedApplied).toBe(true);
      expect(getPrimedElement(state, 'enemy_1')).toBe(first);

      const secondHit = applyElementalHit(state, 'enemy_1', second, 50, 10.4, 'blue');
      expect(secondHit.triggered).not.toBeNull();
      expect(secondHit.triggered!.reactionId).toBe(expected);
      expect(secondHit.triggered!.bonusDamage).toBe(
        Math.round(50 * REACTION_CATALOG[expected].bonusDamageMult),
      );
      expect(getPrimedElement(state, 'enemy_1')).toBeNull();
    }
  });

  it('no reacciona con el mismo elemento y respeta la ventana de cebado de 4.5s', () => {
    const state = createElementalStatusState();
    const h1 = applyElementalHit(state, 'u1', 'fire', 30, 1.0);
    expect(h1.primedApplied).toBe(true);

    // Mismo elemento refresca el cebado sin detonar reacción
    const h2 = applyElementalHit(state, 'u1', 'fire', 30, 2.0);
    expect(h2.triggered).toBeNull();
    expect(h2.primedApplied).toBe(true);

    // Transcurre más de PRIME_WINDOW_SEC (4.5s) -> expira el cebado
    tickElementalStatuses(state, PRIME_WINDOW_SEC + 0.1);
    expect(getPrimedElement(state, 'u1')).toBeNull();

    const h3 = applyElementalHit(state, 'u1', 'water', 30, 7.0);
    expect(h3.triggered).toBeNull();
    expect(h3.primedApplied).toBe(true);
    expect(getPrimedElement(state, 'u1')).toBe('water');
  });

  it('aplica enfriamiento interno por objetivo (ICD 1.4s) para evitar spam infinito', () => {
    const state = createElementalStatusState();

    // Primera reacción en t = 5.0
    applyElementalHit(state, 'boss', 'fire', 40, 4.8);
    const r1 = applyElementalHit(state, 'boss', 'water', 40, 5.0);
    expect(r1.triggered?.reactionId).toBe('vaporizacion');

    // Dentro de la ventana ICD (< 1.4s), se puede cebar pero NO detonar otra reacción
    const primeDuringIcd = applyElementalHit(state, 'boss', 'fire', 40, 5.4);
    expect(primeDuringIcd.triggered).toBeNull();
    expect(primeDuringIcd.primedApplied).toBe(true);

    const blockedReaction = applyElementalHit(state, 'boss', 'lightning', 40, 5.8);
    expect(blockedReaction.triggered).toBeNull();

    // Avanzar más allá del ICD (1.4s) y volver a detonar
    tickElementalStatuses(state, REACTION_ICD_SEC + 0.1);
    const r2 = applyElementalHit(state, 'boss', 'fire', 40, 6.6);
    expect(r2.triggered?.reactionId).toBe('sobrecarga');
  });

  it('aplica quemadura DoT (Incendio Vivo), reducción de armadura (Vaporización) y aturdimiento (Sobrecarga)', () => {
    const state = createElementalStatusState();

    // 1) Incendio Vivo -> Burn DoT
    applyElementalHit(state, 'target_burn', 'plant', 30, 1.0, 'blue');
    const burnTrigger = applyElementalHit(state, 'target_burn', 'fire', 30, 1.2, 'blue');
    expect(burnTrigger.triggered?.reactionId).toBe('incendio_vivo');

    let totalBurnDamage = 0;
    for (let i = 0; i < 10; i++) {
      const ticks = tickElementalStatuses(state, 0.5);
      for (const t of ticks) {
        if (t.entityId === 'target_burn') {
          expect(t.sourceFaction).toBe('blue');
          totalBurnDamage += t.damage;
        }
      }
    }
    const burnSpec = REACTION_CATALOG.incendio_vivo.statusEffect;
    expect(totalBurnDamage).toBeCloseTo(
      (burnSpec.burnDps ?? 0) * (burnSpec.burnSec ?? 0),
      1,
    );
    // Después de 5s (burnSec=4s) la quemadura expiró y el entry se limpió
    expect(getEntityElementalStatus(state, 'target_burn')).toBeUndefined();

    // 2) Vaporización -> Armor Shred multiplier
    applyElementalHit(state, 'target_shred', 'fire', 40, 10.0);
    applyElementalHit(state, 'target_shred', 'water', 40, 10.1);
    expect(getArmorShredMultiplier(state, 'target_shred')).toBeCloseTo(1.3, 2);
    tickElementalStatuses(state, 5.0);
    expect(getArmorShredMultiplier(state, 'target_shred')).toBe(1);

    // 3) Sobrecarga -> Stun
    applyElementalHit(state, 'target_stun', 'fire', 40, 20.0);
    applyElementalHit(state, 'target_stun', 'lightning', 40, 20.1);
    expect(isStunned(state, 'target_stun')).toBe(true);
    tickElementalStatuses(state, 0.5);
    expect(isStunned(state, 'target_stun')).toBe(true);
    tickElementalStatuses(state, 1.0);
    expect(isStunned(state, 'target_stun')).toBe(false);

    // Limpieza manual al morir una entidad
    applyElementalHit(state, 'dying_unit', 'water', 20, 30.0);
    removeEntityStatus(state, 'dying_unit');
    expect(getEntityElementalStatus(state, 'dying_unit')).toBeUndefined();
  });
});

describe('Eventos de Oleada y Zonas Telegrafiadas (waveEvents)', () => {
  it('dispara eventos especiales periódicos después de los 65s cada 85-110s sin repetir consecutivo', () => {
    const state = createWaveEventState(4242);

    // Antes de 65s no se activa ningún evento
    const early = updateWaveEvents(state, WAVE_EVENT_FIRST_TRIGGER_SEC - 1, 1, 1);
    expect(early.triggeredEvent).toBeNull();
    expect(early.announcement).toBeNull();

    // A los 65s se dispara el primer evento con anuncio en español
    const first = updateWaveEvents(state, WAVE_EVENT_FIRST_TRIGGER_SEC, 2, 0.5);
    expect(first.triggeredEvent).not.toBeNull();
    expect(first.announcement).not.toBeNull();
    expect(first.announcement!.text.length).toBeGreaterThan(10);
    expect(WAVE_EVENT_CATALOG[first.triggeredEvent!.type]).toBeDefined();

    const firstType = first.triggeredEvent!.type;
    const nextDelta = state.nextEventTime - WAVE_EVENT_FIRST_TRIGGER_SEC;
    expect(nextDelta).toBeGreaterThanOrEqual(WAVE_EVENT_MIN_INTERVAL_SEC);
    expect(nextDelta).toBeLessThanOrEqual(WAVE_EVENT_MAX_INTERVAL_SEC);

    // Terminamos el evento activo
    const endRes = updateWaveEvents(
      state,
      WAVE_EVENT_FIRST_TRIGGER_SEC + first.triggeredEvent!.duration + 1,
      2,
      first.triggeredEvent!.duration + 1,
    );
    expect(endRes.activeEventEnded).toBe(firstType);
    expect(state.activeEvent).toBeNull();

    // Al llegar al siguiente horario programado se dispara un evento distinto
    const second = updateWaveEvents(state, state.nextEventTime + 0.1, 3, 0.5);
    expect(second.triggeredEvent).not.toBeNull();
    expect(second.triggeredEvent!.type).not.toBe(firstType);
    expect(state.eventCount).toBe(2);
  });

  it('otorga mayor margen inicial en Era 1 con poca población y acelera al avanzar Era o habitantes', () => {
    const lowPopFirst = getFirstWaveEventTime(1, 6);
    const midPopFirst = getFirstWaveEventTime(1, 20);
    const era2First = getFirstWaveEventTime(2, 10);

    expect(lowPopFirst).toBe(WAVE_EVENT_EARLY_GRACE_SEC);
    expect(lowPopFirst).toBeGreaterThanOrEqual(90);
    expect(midPopFirst).toBeLessThan(lowPopFirst);
    expect(era2First).toBe(WAVE_EVENT_FIRST_TRIGGER_SEC);

    expect(computeWaveEventPressure(1, 6)).toBeLessThan(
      computeWaveEventPressure(1, 24),
    );
    expect(computeWaveEventPressure(1, 24)).toBeLessThan(
      computeWaveEventPressure(3, 24),
    );

    // En Era 1 con 6 habitantes no debe dispararse a los 70s, sí al pasar la ventana de gracia
    const state = createWaveEventState(3030);
    const at70 = updateWaveEvents(state, 70, 1, 0.5, 6);
    expect(at70.triggeredEvent).toBeNull();

    const atGrace = updateWaveEvents(state, WAVE_EVENT_EARLY_GRACE_SEC, 1, 0.5, 6);
    expect(atGrace.triggeredEvent).not.toBeNull();
  });

  it('controla cuenta regresiva y detonación exacta de TelegraphZone', () => {
    const state = createWaveEventState(99);
    const zone = spawnTelegraph(state, {
      x: 500,
      y: 400,
      radius: 85,
      kind: 'meteor',
      damage: 75,
      duration: 1.5,
      faction: 'red',
    });

    expect(zone.resolved).toBe(false);
    expect(state.telegraphs).toHaveLength(1);

    // Tras 1.0s todavía no detona
    const mid = tickTelegraphs(state, 1.0);
    expect(mid).toHaveLength(0);
    expect(zone.elapsed).toBeCloseTo(1.0, 4);
    expect(zone.resolved).toBe(false);

    // Tras otros 0.6s detona y se retira de activos
    const end = tickTelegraphs(state, 0.6);
    expect(end).toHaveLength(1);
    expect(end[0].id).toBe(zone.id);
    expect(end[0].resolved).toBe(true);
    expect(end[0].damage).toBe(75);
    expect(state.telegraphs).toHaveLength(0);
  });

  it('renderTelegraphs dibuja zonas visibles y descarta zonas fuera de cámara sin errores', () => {
    const state = createWaveEventState(7);
    spawnTelegraph(state, {
      x: 300,
      y: 250,
      radius: 70,
      kind: 'nova',
      damage: 50,
    });
    spawnTelegraph(state, {
      x: 2400,
      y: 1900,
      radius: 70,
      kind: 'shockslam',
      damage: 60,
    });
    tickTelegraphs(state, 0.4);

    const mockCtx = {
      save: vi.fn(),
      restore: vi.fn(),
      beginPath: vi.fn(),
      arc: vi.fn(),
      fill: vi.fn(),
      stroke: vi.fn(),
      moveTo: vi.fn(),
      lineTo: vi.fn(),
      setLineDash: vi.fn(),
      fillText: vi.fn(),
      fillStyle: '',
      strokeStyle: '',
      lineWidth: 1,
      globalAlpha: 1,
      font: '',
      textAlign: 'left',
      textBaseline: 'alphabetic',
    } as unknown as CanvasRenderingContext2D;

    renderTelegraphs(mockCtx, state, 0, 0, 1280, 720);
    expect(mockCtx.save).toHaveBeenCalledTimes(1);
    expect(mockCtx.restore).toHaveBeenCalledTimes(1);
    // Solo 1 zona visible: 4 arcos (fill, inner, dashed outer, countdown ring)
    expect(mockCtx.arc).toHaveBeenCalledTimes(4);
  });
});

describe('Perfil Persistente y Telemetría de Partida (playerProfile)', () => {
  it('es seguro en entornos Node/SSR sin localStorage y tolera JSON corrupto', () => {
    const fallback = loadPlayerProfile(null);
    expect(fallback.bestScore).toBe(0);
    expect(fallback.totalMatches).toBe(0);
    expect(fallback.prefs.defaultSpeed).toBe(1);

    const corruptStore = createMemoryStorage();
    corruptStore.setItem(PROFILE_STORAGE_KEY, '{not valid json!!!');
    const recovered = loadPlayerProfile(corruptStore);
    expect(recovered.bestScore).toBe(0);
    expect(recovered.damageByElement.fire).toBe(0);
  });

  it('persiste estadísticas de partida, detecta récords y acumula totales por elemento', () => {
    const storage = createMemoryStorage();
    resetPlayerProfile(storage);

    const match1 = createMatchStats();
    recordDamage(match1, 'fire', 420);
    recordDamage(match1, 'water', 310);
    recordDamage(match1, 'fire', 80);
    recordReaction(match1, 'vaporizacion');
    recordReaction(match1, 'vaporizacion');
    recordReaction(match1, 'sobrecarga');
    recordEliteKill(match1);

    expect(getTopReaction(match1)).toEqual({ id: 'vaporizacion', count: 2 });

    const res1 = commitMatchToProfile(match1, 1850, true, 240.4, storage);
    expect(res1.isNewRecord).toBe(true);
    expect(res1.profile.bestScore).toBe(1850);
    expect(res1.profile.totalMatches).toBe(1);
    expect(res1.profile.totalWins).toBe(1);
    expect(res1.profile.fastestVictorySec).toBe(240.4);
    expect(res1.profile.totalReactions).toBe(3);
    expect(res1.profile.totalElitesDefeated).toBe(1);
    expect(res1.profile.damageByElement.fire).toBe(500);
    expect(res1.profile.damageByElement.water).toBe(310);

    // Segunda partida con menor puntaje (derrota): NO es nuevo récord ni altera fastestVictorySec
    const match2 = createMatchStats();
    recordDamage(match2, 'lightning', 250);
    recordReaction(match2, 'electrocucion');
    const res2 = commitMatchToProfile(match2, 1200, false, 95, storage);
    expect(res2.isNewRecord).toBe(false);
    expect(res2.profile.bestScore).toBe(1850);
    expect(res2.profile.totalMatches).toBe(2);
    expect(res2.profile.totalWins).toBe(1);
    expect(res2.profile.fastestVictorySec).toBe(240.4);
    expect(res2.profile.totalReactions).toBe(4);
    expect(res2.profile.damageByElement.lightning).toBe(250);

    // Tercera partida con mayor puntaje y victoria más rápida
    const match3 = createMatchStats();
    recordEliteKill(match3);
    recordEliteKill(match3);
    const res3 = commitMatchToProfile(match3, 2600, true, 180.2, storage);
    expect(res3.isNewRecord).toBe(true);
    expect(res3.profile.bestScore).toBe(2600);
    expect(res3.profile.totalWins).toBe(2);
    expect(res3.profile.fastestVictorySec).toBe(180.2);
    expect(res3.profile.totalElitesDefeated).toBe(3);

    // Verificar persistencia real en storage
    const reloaded = loadPlayerProfile(storage);
    expect(reloaded.bestScore).toBe(2600);
    expect(reloaded.damageByElement.fire).toBe(500);
    expect(reloaded.damageByElement.lightning).toBe(250);
  });

  it('guarda y recupera preferencias de accesibilidad, velocidad y última selección', () => {
    const storage = createMemoryStorage();
    const updated = updatePlayerPrefs(
      {
        reduceMotion: true,
        reduceParticles: true,
        defaultSpeed: 2,
        lastHero: 'nerida',
        lastPet: 'lobo_glacial',
        lastMap: 'hielo',
      },
      storage,
    );

    expect(updated.prefs).toEqual({
      reduceMotion: true,
      reduceParticles: true,
      defaultSpeed: 2,
      lastHero: 'nerida',
      lastPet: 'lobo_glacial',
      lastMap: 'hielo',
    });

    const reloaded = loadPlayerProfile(storage);
    expect(reloaded.prefs).toEqual(updated.prefs);
  });

  it('define todos los atajos de teclado clave en español', () => {
    const keys = KEYBOARD_SHORTCUTS.map((s) => s.keys);
    expect(keys).toContain('Espacio');
    expect(keys).toContain('V');
    expect(keys).toContain('Q');
    expect(keys).toContain('H');
    expect(keys).toContain('F3');
    expect(keys).toContain('Doble clic');
    expect(keys).toContain('WASD / Flechas');
    expect(keys).toContain('Esc');
  });
});

describe('Personalización de Atributos de Héroe (heroCustomization)', () => {
  it('define metadatos en español, presupuesto de 6 puntos y 4 presets válidos', () => {
    expect(HERO_STAT_POINT_BUDGET).toBe(6);
    expect(HERO_STAT_MAX_PER_ATTR).toBe(5);
    expect(HERO_STAT_META).toHaveLength(4);
    expect(HERO_BUILD_PRESETS).toHaveLength(4);
    expect(getHeroBuildPointsUsed(DEFAULT_HERO_BUILD)).toBe(6);

    for (const preset of HERO_BUILD_PRESETS) {
      expect(getHeroBuildPointsUsed(preset.build)).toBe(HERO_STAT_POINT_BUDGET);
      expect(sanitizeHeroBuild(preset.build)).toEqual(preset.build);
    }
  });

  it('sanitiza presupuestos excedidos, valores negativos/decimales y entradas nulas', () => {
    expect(sanitizeHeroBuild(null)).toEqual(DEFAULT_HERO_BUILD);
    expect(sanitizeHeroBuild(undefined)).toEqual(DEFAULT_HERO_BUILD);
    expect(sanitizeHeroBuild({})).toEqual(DEFAULT_HERO_BUILD);

    const trimmed = sanitizeHeroBuild({
      fuerza: 5,
      velocidad: 5,
      vitalidad: 5,
      maestria: 5,
    });
    expect(getHeroBuildPointsUsed(trimmed)).toBe(HERO_STAT_POINT_BUDGET);
    expect(trimmed).toEqual({
      fuerza: 5,
      velocidad: 1,
      vitalidad: 0,
      maestria: 0,
    });

    const clamped = sanitizeHeroBuild({
      fuerza: -3,
      velocidad: 9.7,
      vitalidad: 1.9,
      maestria: Number.NaN,
    });
    expect(clamped).toEqual({
      fuerza: 0,
      velocidad: 5,
      vitalidad: 1,
      maestria: 0,
    });
  });

  it('calcula multiplicadores exactos para Fuerza, Velocidad, Vitalidad y Maestría', () => {
    const base = computeHeroStats('ignis', {
      fuerza: 0,
      velocidad: 0,
      vitalidad: 0,
      maestria: 0,
    });
    const assault = computeHeroStats('ignis', {
      fuerza: 4,
      velocidad: 2,
      vitalidad: 0,
      maestria: 0,
    });
    const tankMaster = computeHeroStats('ignis', {
      fuerza: 0,
      velocidad: 0,
      vitalidad: 4,
      maestria: 2,
    });

    expect(assault.attack).toBeGreaterThan(base.attack);
    expect(assault.speed).toBeGreaterThan(base.speed);
    expect(assault.attackCooldown).toBeLessThan(base.attackCooldown);

    expect(tankMaster.maxHp).toBeGreaterThan(base.maxHp);
    expect(tankMaster.defense).toBe(base.defense + 4);
    expect(tankMaster.range).toBeGreaterThan(base.range);
    expect(tankMaster.auraRadiusMult).toBeCloseTo(1.16, 3);
    expect(tankMaster.reactionPowerMult).toBeCloseTo(1.3, 3);
  });

  it('persiste y sanitiza heroBuild dentro de playerProfile prefs', () => {
    const storage = createMemoryStorage();
    const updated = updatePlayerPrefs(
      {
        heroBuild: { fuerza: 4, velocidad: 2, vitalidad: 3, maestria: 3 },
      },
      storage,
    );
    expect(getHeroBuildPointsUsed(updated.prefs.heroBuild!)).toBe(6);

    const reloaded = loadPlayerProfile(storage);
    expect(reloaded.prefs.heroBuild).toEqual({
      fuerza: 4,
      velocidad: 2,
      vitalidad: 0,
      maestria: 0,
    });
  });
});
