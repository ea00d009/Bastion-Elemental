import {describe, expect, it, vi} from 'vitest';
import {ObjectPool, createWorldPools} from '../systems/objectPools';
import {
  FrameLoopController,
  OffscreenLayerCache,
  PerfTelemetryStore,
  ViewportCuller,
} from '../systems/perfEngine';
import type {FloatingText, Particle, Projectile} from '../rtsTypes';

describe('FrameLoopController — deltaTime clamping & variable refresh rates', () => {
  it('returns dt = 0 on initial frame and preserves 144Hz (~6.9ms) deltas accurately', () => {
    const loop = new FrameLoopController({maxDt: 0.05});

    const first = loop.advance(1000);
    expect(first.dt).toBe(0);
    expect(first.clamped).toBe(false);

    const frame144Hz = loop.advance(1006.9);
    expect(frame144Hz.clamped).toBe(false);
    expect(frame144Hz.rawDtMs).toBeCloseTo(6.9, 5);
    expect(frame144Hz.dt).toBeCloseTo(0.0069, 6);
    expect(frame144Hz.frameTimeMs).toBeCloseTo(6.9, 4);

    // 120Hz monitor (~8.33ms)
    const frame120Hz = loop.advance(1015.23);
    expect(frame120Hz.clamped).toBe(false);
    expect(frame120Hz.dt).toBeCloseTo(0.00833, 5);
  });

  it('clamps tab-switch spikes (5000ms) to <= 50ms (0.05s)', () => {
    const loop = new FrameLoopController({maxDt: 0.05});
    loop.advance(2000);

    const afterTabSwitch = loop.advance(7000); // 5000ms jump
    expect(afterTabSwitch.clamped).toBe(true);
    expect(afterTabSwitch.rawDtMs).toBe(5000);
    expect(afterTabSwitch.dt).toBeLessThanOrEqual(0.05);
    expect(afterTabSwitch.dt).toBe(0.05);
    expect(afterTabSwitch.frameTimeMs).toBe(50);
    expect(loop.getClampedFrames()).toBe(1);
  });

  it('handles negative/out-of-order timestamps safely without negative dt', () => {
    const loop = new FrameLoopController();
    loop.advance(500);
    const jitter = loop.advance(490);
    expect(jitter.dt).toBe(0);
    expect(jitter.rawDtMs).toBe(0);
    expect(jitter.clamped).toBe(false);
  });

  it('resets cleanly on visibilitychange so returning to tab produces no dt jump', () => {
    const loop = new FrameLoopController({maxDt: 0.05});
    const listeners = new Map<string, Set<() => void>>();
    const fakeDoc = {
      visibilityState: 'visible' as DocumentVisibilityState,
      addEventListener: (type: string, cb: EventListenerOrEventListenerObject) => {
        const set = listeners.get(type) ?? new Set();
        set.add(cb as () => void);
        listeners.set(type, set);
      },
      removeEventListener: (type: string, cb: EventListenerOrEventListenerObject) => {
        listeners.get(type)?.delete(cb as () => void);
      },
    };

    const detach = loop.attachVisibilityListener(fakeDoc);
    loop.advance(1000);
    loop.advance(1016);

    // Simulate hiding and coming back 10 seconds later
    fakeDoc.visibilityState = 'hidden';
    listeners.get('visibilitychange')?.forEach((fn) => fn());
    fakeDoc.visibilityState = 'visible';
    listeners.get('visibilitychange')?.forEach((fn) => fn());

    const firstAfterReturn = loop.advance(11016);
    expect(firstAfterReturn.dt).toBe(0);
    expect(firstAfterReturn.clamped).toBe(false);

    const normalNext = loop.advance(11032.6);
    expect(normalNext.dt).toBeCloseTo(0.0166, 4);

    detach();
    expect(listeners.get('visibilitychange')?.size).toBe(0);
  });

  it('supports fixed-step accumulation capped by maxSubSteps', () => {
    const loop = new FrameLoopController({
      fixedStepSec: 1 / 60,
      maxSubSteps: 3,
    });

    const dts: number[] = [];
    // 0.05s = 3 exact 1/60s steps
    const executed = loop.consumeFixedSteps(0.05, (dt) => dts.push(dt));
    expect(executed).toBe(3);
    expect(dts).toHaveLength(3);
    expect(dts[0]).toBeCloseTo(1 / 60, 6);

    // Large input cannot exceed maxSubSteps
    const cappedSteps = loop.consumeFixedSteps(0.25, () => {});
    expect(cappedSteps).toBe(3);
    expect(loop.getInterpolationAlpha()).toBeGreaterThanOrEqual(0);
    expect(loop.getInterpolationAlpha()).toBeLessThanOrEqual(1);
  });
});

describe('ObjectPool & WorldPools — reuse, zero-leak, hard cap & in-place compaction', () => {
  it('reuses released objects without extra allocations and enforces hard capacity cap', () => {
    let factoryCalls = 0;
    const pool = new ObjectPool<{id: number; alive: boolean}>({
      factory: () => {
        factoryCalls++;
        return {id: factoryCalls, alive: false};
      },
      reset: (item) => {
        item.alive = false;
      },
      capacity: 3,
      initialSize: 0,
    });

    const a = pool.acquire((it) => {
      it.alive = true;
    });
    const b = pool.acquire((it) => {
      it.alive = true;
    });
    const c = pool.acquire((it) => {
      it.alive = true;
    });
    // Hard capacity cap reached -> returns null instead of allocating
    const overflow = pool.acquire();

    expect(a).not.toBeNull();
    expect(b).not.toBeNull();
    expect(c).not.toBeNull();
    expect(overflow).toBeNull();
    expect(factoryCalls).toBe(3);

    expect(pool.getStats()).toEqual({
      active: 3,
      pooled: 0,
      capacity: 3,
      peak: 3,
      created: 3,
      recycled: 0,
    });

    // Release b and double-release b (double-release must be ignored!)
    expect(pool.release(b!)).toBe(true);
    expect(pool.release(b!)).toBe(false);
    expect(b!.alive).toBe(false);

    // Re-acquiring must return the exact same recycled instance with zero new allocations
    const reused = pool.acquire((it) => {
      it.alive = true;
    });
    expect(reused).toBe(b);
    expect(factoryCalls).toBe(3);

    const stats = pool.getStats();
    expect(stats.active).toBe(3);
    expect(stats.pooled).toBe(0);
    expect(stats.created).toBe(3);
    expect(stats.recycled).toBe(1);
  });

  it('compacts arrays in-place via releaseWhere without creating garbage arrays (zero leaks)', () => {
    const pools = createWorldPools({
      particleCapacity: 10,
      particlePrewarm: 4,
      projectileCapacity: 5,
      projectilePrewarm: 2,
      floatingTextCapacity: 4,
      floatingTextPrewarm: 1,
    });

    const particles: Particle[] = [];
    const originalRef = particles;

    for (let i = 0; i < 6; i++) {
      pools.acquireParticle(particles, i * 10, i * 5, 1, 2, 4, '#ff9900', i % 2 === 0 ? 0 : 1);
    }
    expect(particles).toHaveLength(6);
    expect(pools.particles.getStats().active).toBe(6);

    // Swap-remove dead particles (life <= 0) in place
    const removed = pools.particles.releaseWhere(particles, (p) => p.life <= 0);
    expect(removed).toBe(3);
    expect(particles).toBe(originalRef); // exact same array instance
    expect(particles).toHaveLength(3);
    expect(particles.every((p) => p.life > 0)).toBe(true);
    expect(pools.particles.getStats().active).toBe(3);
    expect(pools.particles.getStats().pooled).toBe(3);

    // Re-acquire 3 particles -> 100% recycled, 0 newly created
    const createdBefore = pools.particles.getStats().created;
    for (let i = 0; i < 3; i++) {
      pools.acquireParticle(particles, 0, 0, 0, 0, 3, '#00ffff', 0.5);
    }
    expect(pools.particles.getStats().created).toBe(createdBefore);
    expect(pools.particles.getStats().recycled).toBeGreaterThanOrEqual(3);

    // releaseAll returns everything cleanly back to pool with 0 active
    pools.releaseAll({particles});
    expect(particles).toHaveLength(0);
    expect(pools.particles.getStats().active).toBe(0);
    expect(pools.particles.getStats().pooled).toBe(6);
  });

  it('resets optional Projectile modifiers on recycle and supports stable compaction for FloatingText', () => {
    const pools = createWorldPools({
      particlePrewarm: 0,
      projectileCapacity: 4,
      projectilePrewarm: 0,
      floatingTextCapacity: 4,
      floatingTextPrewarm: 0,
    });

    const projectiles: Projectile[] = [];
    const p1 = pools.acquireProjectile(projectiles, (p) => {
      p.id = 'proj-1';
      p.faction = 'blue';
      p.element = 'fire';
      p.splashRadius = 75;
      p.slowDuration = 2;
      p.chainTargets = 3;
      p.isHeal = true;
      p.life = 1;
      p.maxLife = 1;
    });
    expect(p1).not.toBeNull();

    pools.projectiles.releaseAtSwapRemove(projectiles, 0);
    expect(projectiles).toHaveLength(0);

    const p2 = pools.acquireProjectile(projectiles, (p) => {
      p.id = 'proj-2';
      p.life = 1;
      p.maxLife = 1;
    });
    expect(p2).toBe(p1);
    expect(p2!.splashRadius).toBeUndefined();
    expect(p2!.slowDuration).toBeUndefined();
    expect(p2!.chainTargets).toBeUndefined();
    expect(p2!.isHeal).toBeUndefined();

    // Stable in-place compaction preserves ordering for FloatingText
    const texts: FloatingText[] = [];
    pools.acquireFloatingText(texts, 0, 0, 'A', '#fff', 1);
    pools.acquireFloatingText(texts, 0, 0, 'B', '#fff', 0);
    pools.acquireFloatingText(texts, 0, 0, 'C', '#fff', 1);
    pools.acquireFloatingText(texts, 0, 0, 'D', '#fff', 0);

    const removed = pools.floatingTexts.releaseWhere(texts, (t) => t.life <= 0, true);
    expect(removed).toBe(2);
    expect(texts.map((t) => t.text)).toEqual(['A', 'C']);

    const telemetry = pools.getTelemetry();
    expect(telemetry.totalActive).toBe(3); // 1 projectile + 2 texts
    expect(telemetry.totalPooled).toBe(2); // 2 released texts
  });
});

describe('PerfTelemetryStore, ViewportCuller & OffscreenLayerCache', () => {
  it('computes rolling 60-sample FPS, averages, max spike, entities, and pool telemetry without firing listeners per frame', () => {
    const store = new PerfTelemetryStore(60);
    const listener = vi.fn();
    const unsub = store.subscribe(listener);

    // Record 60 frames at ~16.6667ms (60 FPS)
    for (let i = 0; i < 60; i++) {
      store.recordFrame(16.6667, 2.5, 4.0);
    }

    // Zero React/listener notifications during 60 FPS recording!
    expect(listener).not.toHaveBeenCalled();

    store.recordEntities({
      units: 42,
      buildings: 12,
      projectiles: 9,
      particles: 85,
      floatingTexts: 5,
      culledEntities: 18,
    });

    const pools = createWorldPools({particlePrewarm: 5});
    store.recordPools(pools.getTelemetry());

    const snap = store.getSnapshot();
    expect(snap.sampleCount).toBe(60);
    expect(snap.fps).toBeCloseTo(60, 1);
    expect(snap.frameTimeMs).toBeCloseTo(16.6667, 3);
    expect(snap.simTimeMs).toBeCloseTo(2.5, 4);
    expect(snap.renderTimeMs).toBeCloseTo(4.0, 4);
    expect(snap.maxFrameTimeMs).toBeCloseTo(16.6667, 3);
    expect(snap.entities).toEqual({
      units: 42,
      buildings: 12,
      projectiles: 9,
      particles: 85,
      floatingTexts: 5,
      culledEntities: 18,
    });
    expect(snap.pools.particles.pooled).toBe(5);

    // Add a single 40ms spike -> rolls out one 16.6667ms sample and updates maxFrameTimeMs
    store.recordFrame(40, 10, 12);
    const afterSpike = store.getSnapshot();
    expect(afterSpike.sampleCount).toBe(60);
    expect(afterSpike.maxFrameTimeMs).toBe(40);
    expect(afterSpike.frameTimeMs).toBeGreaterThan(16.7);

    // Explicit notify pushes snapshot to subscribers
    store.notify();
    expect(listener).toHaveBeenCalledTimes(1);

    unsub();
    store.notify();
    expect(listener).toHaveBeenCalledTimes(1);

    store.reset();
    expect(store.getSnapshot().sampleCount).toBe(0);
    expect(store.getSnapshot().fps).toBe(0);
  });

  it('culls out-of-view coordinates and tracks visible vs culled counts', () => {
    const culler = new ViewportCuller(100, 200, 800, 600);
    expect(culler.isInView(500, 400)).toBe(true);
    expect(culler.isInView(50, 400)).toBe(false);
    expect(culler.isInView(50, 400, 60)).toBe(true); // within pad
    expect(culler.isRectInView(880, 780, 50, 50)).toBe(true);
    expect(culler.isRectInView(950, 850, 20, 20)).toBe(false);

    culler.update(0, 0, 1280, 720);
    expect(culler.testAndTrack(640, 360, 32)).toBe(true);
    expect(culler.testAndTrack(1400, 360, 32)).toBe(false);
    expect(culler.getVisibleCount()).toBe(1);
    expect(culler.getCulledCount()).toBe(1);
  });

  it('caches static layer draws in OffscreenLayerCache and only redraws on resize or invalidate', () => {
    const fakeCtx = {} as CanvasRenderingContext2D;
    const fakeCanvasFactory = (w: number, h: number) =>
      ({
        width: w,
        height: h,
        getContext: () => fakeCtx,
      }) as unknown as HTMLCanvasElement;

    const cache = new OffscreenLayerCache(fakeCanvasFactory);
    const drawFn = vi.fn();

    // First draw -> redraws = 1
    const c1 = cache.renderIfNeeded(512, 512, drawFn);
    expect(c1).not.toBeNull();
    expect(drawFn).toHaveBeenCalledTimes(1);
    expect(cache.getStats().redraws).toBe(1);
    expect(cache.getStats().hits).toBe(0);

    // Second draw same size -> cache hit, no redraw
    cache.renderIfNeeded(512, 512, drawFn);
    expect(drawFn).toHaveBeenCalledTimes(1);
    expect(cache.getStats().hits).toBe(1);

    // Invalidate -> redraws = 2
    cache.invalidate();
    cache.renderIfNeeded(512, 512, drawFn);
    expect(drawFn).toHaveBeenCalledTimes(2);

    // Resize -> redraws = 3
    cache.renderIfNeeded(1024, 512, drawFn);
    expect(drawFn).toHaveBeenCalledTimes(3);
    expect(cache.getStats().width).toBe(1024);

    cache.dispose();
    expect(cache.getCanvas()).toBeNull();
    expect(cache.isDirty()).toBe(true);
  });
});
