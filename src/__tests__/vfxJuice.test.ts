import {describe, expect, it, vi} from 'vitest';
import type {BiomeId, ElementType} from '../constants';
import type {Particle, Projectile} from '../rtsTypes';
import {
  DEFAULT_SHAKE_DECAY,
  HIT_STOP_COOLDOWN_SEC,
  HIT_STOP_MAX_SEC,
  HIT_STOP_MIN_SEC,
  MAX_LIGHTNING_BOLTS,
  MAX_SHOCKWAVE_RINGS,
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
  setVfxPreferences,
  spawnLightningBolt,
  spawnShockwaveRing,
  triggerHitStop,
  updateScreenShake,
  updateVfx,
} from '../systems/vfxJuice';

function createMockCtx() {
  const grad = {addColorStop: vi.fn()};
  return {
    save: vi.fn(),
    restore: vi.fn(),
    beginPath: vi.fn(),
    arc: vi.fn(),
    ellipse: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    stroke: vi.fn(),
    fill: vi.fn(),
    fillRect: vi.fn(),
    translate: vi.fn(),
    rotate: vi.fn(),
    drawImage: vi.fn(),
    createRadialGradient: vi.fn(() => grad),
    globalAlpha: 1,
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    lineCap: 'butt',
    lineJoin: 'miter',
  } as unknown as CanvasRenderingContext2D;
}

describe('vfxJuice — Hit-Stop Controller', () => {
  it('freezes simulation during micro hit-stop and returns leftover dt on thaw', () => {
    const vfx = createVfxState();
    const triggered = triggerHitStop(vfx, 0.045);
    expect(triggered).toBe(true);
    expect(vfx.hitStopRemaining).toBeCloseTo(0.045, 5);

    // First 16ms frame is fully consumed
    expect(consumeHitStop(vfx, 0.016)).toBe(0);
    expect(vfx.hitStopRemaining).toBeCloseTo(0.029, 5);

    // Next 16ms frame is still frozen
    expect(consumeHitStop(vfx, 0.016)).toBe(0);
    expect(vfx.hitStopRemaining).toBeCloseTo(0.013, 5);

    // Third 16ms frame thaws with 3ms leftover
    const leftover = consumeHitStop(vfx, 0.016);
    expect(leftover).toBeCloseTo(0.003, 5);
    expect(vfx.hitStopRemaining).toBe(0);

    // Subsequent frames pass full dt
    expect(consumeHitStop(vfx, 0.016)).toBeCloseTo(0.016, 5);
  });

  it('clamps hit-stop duration to [0.035s, 0.065s]', () => {
    const vfx = createVfxState();
    triggerHitStop(vfx, 0.01);
    expect(vfx.hitStopRemaining).toBe(HIT_STOP_MIN_SEC);

    resetVfxState(vfx);
    triggerHitStop(vfx, 0.5);
    expect(vfx.hitStopRemaining).toBe(HIT_STOP_MAX_SEC);
  });

  it('enforces 0.28s cooldown for equal priority but allows higher priority override', () => {
    const vfx = createVfxState();
    expect(triggerHitStop(vfx, 0.04, 1)).toBe(true);

    // Finish hit-stop (0.04s elapsed, ~0.24s cooldown left)
    consumeHitStop(vfx, 0.04);
    expect(vfx.hitStopRemaining).toBe(0);
    expect(vfx.hitStopCooldown).toBeGreaterThan(0.2);

    // Same priority during cooldown is blocked
    expect(triggerHitStop(vfx, 0.04, 1)).toBe(false);

    // Higher priority (e.g. boss death) can override cooldown
    expect(triggerHitStop(vfx, 0.06, 3)).toBe(true);
    expect(vfx.hitStopRemaining).toBeCloseTo(0.06, 5);

    // After full cooldown passes, normal priority works again
    consumeHitStop(vfx, HIT_STOP_COOLDOWN_SEC + 0.02);
    expect(vfx.hitStopCooldown).toBe(0);
    expect(triggerHitStop(vfx, 0.04, 1)).toBe(true);
  });

  it('completely bypasses hit-stop when reduceMotion is true', () => {
    const vfx = createVfxState({reduceMotion: true});
    expect(triggerHitStop(vfx, 0.05, 3)).toBe(false);
    expect(vfx.hitStopRemaining).toBe(0);
    expect(consumeHitStop(vfx, 0.016)).toBeCloseTo(0.016, 5);

    // Turning reduceMotion on mid-freeze clears immediately
    const vfx2 = createVfxState({reduceMotion: false});
    triggerHitStop(vfx2, 0.06, 2);
    setVfxPreferences(vfx2, {reduceMotion: true});
    expect(vfx2.hitStopRemaining).toBe(0);
    expect(consumeHitStop(vfx2, 0.016)).toBeCloseTo(0.016, 5);
  });
});

describe('vfxJuice — Exponential Screen Shake', () => {
  it('decays trauma exponentially and scales offset quadratically', () => {
    const vfx = createVfxState();
    addScreenTrauma(vfx, 0.8);
    expect(vfx.shakeTrauma).toBeCloseTo(0.8, 5);

    // Clamp at 1.0
    addScreenTrauma(vfx, 0.9);
    expect(vfx.shakeTrauma).toBe(1);

    const dt = 0.1;
    const expectedTrauma = Math.exp(-dt * DEFAULT_SHAKE_DECAY);
    const offset1 = updateScreenShake(vfx, dt);
    expect(vfx.shakeTrauma).toBeCloseTo(expectedTrauma, 5);

    const mag1 = Math.hypot(offset1.offsetX, offset1.offsetY);
    expect(mag1).toBeGreaterThan(0);
    expect(mag1).toBeLessThanOrEqual(
      expectedTrauma * expectedTrauma * vfx.maxShakePx * Math.SQRT2 + 0.01,
    );

    // After another 0.4s, trauma should be much smaller
    const prevTrauma = vfx.shakeTrauma;
    updateScreenShake(vfx, 0.4);
    expect(vfx.shakeTrauma).toBeLessThan(prevTrauma * 0.2);

    // After sufficient time, trauma settles cleanly to 0
    for (let i = 0; i < 20; i++) {
      updateScreenShake(vfx, 0.1);
    }
    expect(vfx.shakeTrauma).toBe(0);
    expect(updateScreenShake(vfx, 0.016)).toEqual({offsetX: 0, offsetY: 0});
  });

  it('attenuates screen shake to 0 when reduceMotion is true', () => {
    const vfx = createVfxState({reduceMotion: true});
    addScreenTrauma(vfx, 1.0);
    expect(vfx.shakeTrauma).toBe(0);
    expect(updateScreenShake(vfx, 0.016)).toEqual({offsetX: 0, offsetY: 0});

    // Disabling mid-shake zeros out offsets immediately
    const vfx2 = createVfxState();
    addScreenTrauma(vfx2, 0.9);
    updateScreenShake(vfx2, 0.016);
    setVfxPreferences(vfx2, {reduceMotion: true});
    expect(vfx2.shakeTrauma).toBe(0);
    expect(vfx2.shakeOffsetX).toBe(0);
    expect(vfx2.shakeOffsetY).toBe(0);
    expect(updateScreenShake(vfx2, 0.016)).toEqual({offsetX: 0, offsetY: 0});
  });
});

describe('vfxJuice — Contextual Particles & reduceParticles', () => {
  it('reduces elemental impact particle count to ~35% when reduceParticles is true', () => {
    const elements: ElementType[] = [
      'fire',
      'water',
      'plant',
      'lightning',
      'siege',
      'arcane',
      'worker',
    ];

    for (const el of elements) {
      const fullVfx = createVfxState({reduceParticles: false});
      const reducedVfx = createVfxState({reduceParticles: true});

      const fullParticles: Particle[] = [];
      const reducedParticles: Particle[] = [];

      const fullCount = emitElementalImpact(
        fullVfx,
        (p) => fullParticles.push(p),
        100,
        200,
        el,
        1.5,
      );
      const reducedCount = emitElementalImpact(
        reducedVfx,
        (p) => reducedParticles.push(p),
        100,
        200,
        el,
        1.5,
      );

      expect(fullCount).toBe(fullParticles.length);
      expect(reducedCount).toBe(reducedParticles.length);
      expect(fullCount).toBeGreaterThanOrEqual(10);
      expect(reducedCount).toBeLessThan(fullCount * 0.5);
      expect(reducedCount).toBeGreaterThanOrEqual(1);
    }
  });

  it('emits shockwave rings + themed particles for reactions and scales down with reduceParticles', () => {
    const fullVfx = createVfxState({reduceParticles: false});
    const reducedVfx = createVfxState({reduceParticles: true});

    const fullList: Particle[] = [];
    const reducedList: Particle[] = [];

    emitReactionVfx(
      fullVfx,
      (p) => fullList.push(p),
      300,
      400,
      'sobrecarga',
      '#fb923c',
      90,
    );
    emitReactionVfx(
      reducedVfx,
      (p) => reducedList.push(p),
      300,
      400,
      'sobrecarga',
      '#fb923c',
      90,
    );

    expect(fullList.length).toBeGreaterThanOrEqual(18);
    expect(reducedList.length).toBeLessThan(fullList.length * 0.5);
    expect(fullVfx.rings.filter((r) => r.active).length).toBe(2);
    expect(reducedVfx.rings.filter((r) => r.active).length).toBe(1);
    expect(fullVfx.bolts.filter((b) => b.active).length).toBe(4);
    expect(reducedVfx.bolts.filter((b) => b.active).length).toBe(2);
  });

  it('throttles projectile trails to ~35% under reduceParticles', () => {
    const fullVfx = createVfxState({reduceParticles: false});
    const reducedVfx = createVfxState({reduceParticles: true});
    let fullEmitted = 0;
    let reducedEmitted = 0;

    for (let i = 0; i < 40; i++) {
      fullEmitted += emitProjectileTrail(
        fullVfx,
        () => {},
        100,
        100,
        200,
        0,
        'fire',
      );
      reducedEmitted += emitProjectileTrail(
        reducedVfx,
        () => {},
        100,
        100,
        200,
        0,
        'fire',
      );
    }

    expect(fullEmitted).toBe(40);
    expect(reducedEmitted).toBe(14); // exact 35% of 40
  });
});

describe('vfxJuice — Damage Popups', () => {
  it('formats distinct elemental colors, crit emphasis, heals, and reaction callouts', () => {
    const fireNormal = formatDamagePopup(24, 'fire');
    const waterNormal = formatDamagePopup(24, 'water');
    const arcaneNormal = formatDamagePopup(24, 'arcane');

    expect(fireNormal.text).toBe('-24');
    expect(fireNormal.color).not.toBe(waterNormal.color);
    expect(waterNormal.color).not.toBe(arcaneNormal.color);

    const fireCrit = formatDamagePopup(48, 'fire', {isCrit: true});
    expect(fireCrit.text).toBe('-48!');
    expect(fireCrit.scale).toBeGreaterThan(fireNormal.scale);
    expect(fireCrit.maxLife).toBeGreaterThan(fireNormal.maxLife);

    const heal = formatDamagePopup(18, 'plant', {isHeal: true});
    expect(heal.text).toBe('+18');
    expect(heal.color).toBe('#4ade80');

    const reaction = formatDamagePopup(62, 'lightning', {
      reactionLabel: 'SOBRECARGA',
      isCrit: true,
    });
    expect(reaction.text).toContain('SOBRECARGA');
    expect(reaction.text).toContain('62');
    expect(reaction.scale).toBeGreaterThan(fireCrit.scale);
    expect(reaction.maxLife).toBeGreaterThan(fireCrit.maxLife);
  });
});

describe('vfxJuice — Pooled Rings/Bolts, Micro-Animations & Renderers', () => {
  it('caps ring and bolt pools, updates lifecycles, and resets cleanly', () => {
    const vfx = createVfxState();
    for (let i = 0; i < MAX_SHOCKWAVE_RINGS + 15; i++) {
      spawnShockwaveRing(vfx, i * 10, 50, 60, '#fb923c', {duration: 0.3});
    }
    for (let i = 0; i < MAX_LIGHTNING_BOLTS + 10; i++) {
      spawnLightningBolt(vfx, 0, 0, 40, 40, {duration: 0.15});
    }

    expect(vfx.rings.length).toBe(MAX_SHOCKWAVE_RINGS);
    expect(vfx.bolts.length).toBe(MAX_LIGHTNING_BOLTS);

    const initialRadius = vfx.rings[0].radius;
    updateVfx(vfx, 0.1);
    expect(vfx.rings[0].radius).toBeGreaterThan(initialRadius);

    // Expire all bolts (0.15s) while rings (0.3s) remain active
    updateVfx(vfx, 0.1);
    expect(vfx.bolts.filter((b) => b.active).length).toBe(0);
    expect(vfx.rings.filter((r) => r.active).length).toBe(MAX_SHOCKWAVE_RINGS);

    // Reset clears everything with zero leaks
    resetVfxState(vfx);
    expect(vfx.rings.filter((r) => r.active).length).toBe(0);
    expect(vfx.bolts.filter((b) => b.active).length).toBe(0);
  });

  it('computes subtle unit idle breathing (±2.5%) and attack squash-stretch', () => {
    const idleUnit = {
      attackAnimTimer: 0,
      bobPhase: 0,
      vx: 0,
      vy: 0,
      hitFlashTimer: 0,
    };

    for (let t = 0; t < 4; t += 0.25) {
      const tr = getUnitJuiceTransform(idleUnit, t, false);
      expect(tr.scaleX).toBeGreaterThanOrEqual(0.974);
      expect(tr.scaleX).toBeLessThanOrEqual(1.026);
      expect(tr.scaleY).toBeGreaterThanOrEqual(0.974);
      expect(tr.scaleY).toBeLessThanOrEqual(1.026);
    }

    const attackingUnit = {...idleUnit, attackAnimTimer: 0.18};
    const atkTr = getUnitJuiceTransform(attackingUnit, 0, false);
    expect(atkTr.scaleX).toBeGreaterThan(1.04);
    expect(atkTr.scaleY).toBeLessThan(0.96);

    // reduceMotion disables micro-animations cleanly
    const reducedTr = getUnitJuiceTransform(attackingUnit, 1.2, true);
    expect(reducedTr).toEqual({scaleX: 1, scaleY: 1, offsetY: 0, tiltRad: 0});
  });

  it('renders VFX layer, contact shadows, projectiles, and biome atmosphere cleanly', () => {
    const ctx = createMockCtx();
    const vfx = createVfxState();
    spawnShockwaveRing(vfx, 200, 200, 75, '#38bdf8');
    spawnLightningBolt(vfx, 180, 180, 260, 220);

    renderVfxLayer(ctx, vfx, 0, 0, 1280, 720);
    drawContactShadow(ctx, 200, 200, 18, 0.35);

    const elements: ElementType[] = [
      'fire',
      'water',
      'plant',
      'lightning',
      'siege',
      'arcane',
      'worker',
    ];
    for (const element of elements) {
      const p: Projectile = {
        id: `p_${element}`,
        faction: 'blue',
        element,
        x: 240,
        y: 220,
        startX: 180,
        startY: 200,
        targetX: 340,
        targetY: 260,
        targetId: 't1',
        speed: 320,
        damage: 20,
        isSiege: element === 'siege',
        life: 0.5,
        maxLife: 1.0,
      };
      renderProjectileWithTrail(ctx, p);
    }

    const biomes: BiomeId[] = [
      'meadow',
      'rivers',
      'ice',
      'ash',
      'swamp',
      'storm',
      'eclipse',
    ];
    for (const biome of biomes) {
      renderBattlefieldAtmosphere(ctx, 1280, 720, biome, 12.5, false);
    }

    expect(ctx.save).toHaveBeenCalled();
    expect(ctx.restore).toHaveBeenCalled();
    expect(ctx.stroke).toHaveBeenCalled();
    expect(ctx.fill).toHaveBeenCalled();
  });
});
