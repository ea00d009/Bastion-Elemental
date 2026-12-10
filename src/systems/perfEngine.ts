import {createEmptyPoolTelemetry, type PoolTelemetry} from './objectPools';

// ============================================================================
// FRAME LOOP CONTROLLER (DeltaTime Clamping, Fixed Accumulator, Visibility)
// ============================================================================

export interface FrameLoopOptions {
  /** Maximum delta time in seconds per frame (default 0.05s / 50ms). */
  maxDt?: number;
  /** Fixed simulation timestep in seconds for accumulator helpers (default 1/60s). */
  fixedStepSec?: number;
  /** Maximum sub-steps allowed in a single frame for fixed stepping (default 4). */
  maxSubSteps?: number;
  /** Smoothing factor (0..1) for EMA smoothed deltaTime (default 0.15). */
  smoothingAlpha?: number;
}

export interface FrameStepResult {
  /** Clamped delta time in seconds (0 on first frame after start/reset). */
  dt: number;
  /** Raw unclamped delta time in milliseconds. */
  rawDtMs: number;
  /** Clamped frame time in milliseconds. */
  frameTimeMs: number;
  /** True when the raw delta exceeded `maxDt` (e.g. tab switch or hitch). */
  clamped: boolean;
}

/**
 * High-precision RAF timing controller that clamps deltaTime spikes (tab switch, GC hitches),
 * natively preserves 120Hz/144Hz/240Hz variable frame deltas, and provides optional fixed-step
 * accumulation and visibilitychange reset handling.
 */
export class FrameLoopController {
  readonly maxDt: number;
  readonly fixedStepSec: number;
  readonly maxSubSteps: number;
  private readonly smoothingAlpha: number;

  private lastTimestampMs: number | null = null;
  private accumulatorSec = 0;
  private smoothedDtSec = 1 / 60;
  private totalFrames = 0;
  private clampedFrames = 0;

  constructor(options: FrameLoopOptions = {}) {
    this.maxDt = Math.max(0.001, options.maxDt ?? 0.05);
    this.fixedStepSec = Math.max(0.001, options.fixedStepSec ?? 1 / 60);
    this.maxSubSteps = Math.max(1, Math.floor(options.maxSubSteps ?? 4));
    this.smoothingAlpha = Math.min(1, Math.max(0.01, options.smoothingAlpha ?? 0.15));
    this.smoothedDtSec = this.fixedStepSec;
  }

  /**
   * Advances timing given a high-resolution timestamp in milliseconds (e.g. RAF `now` or `performance.now()`).
   */
  advance(nowMs: number): FrameStepResult {
    if (this.lastTimestampMs === null) {
      this.lastTimestampMs = nowMs;
      return {
        dt: 0,
        rawDtMs: 0,
        frameTimeMs: 0,
        clamped: false,
      };
    }

    const rawDtMs = Math.max(0, nowMs - this.lastTimestampMs);
    this.lastTimestampMs = nowMs;

    const rawDtSec = rawDtMs / 1000;
    const clamped = rawDtSec > this.maxDt;
    const dt = clamped ? this.maxDt : rawDtSec;

    this.totalFrames++;
    if (clamped) {
      this.clampedFrames++;
    }

    if (dt > 0) {
      this.smoothedDtSec =
        this.smoothedDtSec * (1 - this.smoothingAlpha) + dt * this.smoothingAlpha;
    }

    return {
      dt,
      rawDtMs,
      frameTimeMs: dt * 1000,
      clamped,
    };
  }

  /**
   * Optional fixed-timestep accumulator helper.
   * Feeds clamped `dt` into the accumulator and invokes `stepFn(fixedStepSec)` up to `maxSubSteps` times.
   */
  consumeFixedSteps(dt: number, stepFn: (fixedDt: number) => void): number {
    if (dt <= 0) return 0;

    const maxAccum = this.fixedStepSec * this.maxSubSteps;
    this.accumulatorSec = Math.min(this.accumulatorSec + dt, maxAccum);

    let steps = 0;
    while (this.accumulatorSec >= this.fixedStepSec && steps < this.maxSubSteps) {
      stepFn(this.fixedStepSec);
      this.accumulatorSec -= this.fixedStepSec;
      steps++;
    }

    // Drop excess backlog if simulation fell behind maxSubSteps
    if (steps >= this.maxSubSteps && this.accumulatorSec >= this.fixedStepSec) {
      this.accumulatorSec = 0;
    }

    return steps;
  }

  /** Returns normalized [0, 1] interpolation alpha for fixed-step rendering. */
  getInterpolationAlpha(): number {
    return Math.min(1, Math.max(0, this.accumulatorSec / this.fixedStepSec));
  }

  /** Returns exponentially smoothed deltaTime in seconds. */
  getSmoothedDt(): number {
    return this.smoothedDtSec;
  }

  getTotalFrames(): number {
    return this.totalFrames;
  }

  getClampedFrames(): number {
    return this.clampedFrames;
  }

  /**
   * Resets the clock and accumulator (call on tab visibility change, pause resume, or level restart).
   */
  reset(): void {
    this.lastTimestampMs = null;
    this.accumulatorSec = 0;
  }

  /**
   * Automatically resets the controller when the browser tab is hidden or becomes visible again.
   * Returns an unsubscribe cleanup callback.
   */
  attachVisibilityListener(
    doc: Pick<Document, 'visibilityState' | 'addEventListener' | 'removeEventListener'> | undefined =
      typeof document !== 'undefined' ? document : undefined,
  ): () => void {
    if (!doc) return () => {};
    const onVisibilityChange = () => {
      this.reset();
    };
    doc.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      doc.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }
}

// ============================================================================
// PERF TELEMETRY STORE (60-Sample Ring Buffer, Zero React Re-Renders / Frame)
// ============================================================================

export interface EntityCounts {
  units: number;
  buildings: number;
  projectiles: number;
  particles: number;
  floatingTexts: number;
  culledEntities: number;
}

export interface PerfSnapshot {
  fps: number;
  frameTimeMs: number;
  simTimeMs: number;
  renderTimeMs: number;
  maxFrameTimeMs: number;
  sampleCount: number;
  entities: EntityCounts;
  pools: PoolTelemetry;
}

export type PerfListener = (snapshot: PerfSnapshot) => void;

const DEFAULT_WINDOW_SIZE = 60;

/**
 * Pure ref/listener-based telemetry store backed by fixed-size Float64Array ring buffers.
 * Recording frames and entity counts performs zero heap allocations and triggers zero
 * React re-renders; UI overlays poll `getSnapshot()` at 4Hz only when visible.
 */
export class PerfTelemetryStore {
  private readonly windowSize: number;
  private readonly frameSamples: Float64Array;
  private readonly simSamples: Float64Array;
  private readonly renderSamples: Float64Array;

  private writeIndex = 0;
  private sampleCount = 0;
  private frameSum = 0;
  private simSum = 0;
  private renderSum = 0;

  private readonly entities: EntityCounts = {
    units: 0,
    buildings: 0,
    projectiles: 0,
    particles: 0,
    floatingTexts: 0,
    culledEntities: 0,
  };

  private pools: PoolTelemetry = createEmptyPoolTelemetry();
  private readonly listeners = new Set<PerfListener>();

  constructor(windowSize = DEFAULT_WINDOW_SIZE) {
    this.windowSize = Math.max(1, Math.floor(windowSize));
    this.frameSamples = new Float64Array(this.windowSize);
    this.simSamples = new Float64Array(this.windowSize);
    this.renderSamples = new Float64Array(this.windowSize);
  }

  /**
   * Records one frame's timings in milliseconds into the rolling ring buffer.
   * Zero allocations, zero React state updates.
   */
  recordFrame(frameTimeMs: number, simTimeMs = 0, renderTimeMs = 0): void {
    const safeFrame = Number.isFinite(frameTimeMs) && frameTimeMs >= 0 ? frameTimeMs : 0;
    const safeSim = Number.isFinite(simTimeMs) && simTimeMs >= 0 ? simTimeMs : 0;
    const safeRender = Number.isFinite(renderTimeMs) && renderTimeMs >= 0 ? renderTimeMs : 0;

    if (this.sampleCount >= this.windowSize) {
      this.frameSum -= this.frameSamples[this.writeIndex];
      this.simSum -= this.simSamples[this.writeIndex];
      this.renderSum -= this.renderSamples[this.writeIndex];
    } else {
      this.sampleCount++;
    }

    this.frameSamples[this.writeIndex] = safeFrame;
    this.simSamples[this.writeIndex] = safeSim;
    this.renderSamples[this.writeIndex] = safeRender;

    this.frameSum += safeFrame;
    this.simSum += safeSim;
    this.renderSum += safeRender;

    this.writeIndex = (this.writeIndex + 1) % this.windowSize;
  }

  /** Updates entity counts in place without allocations. */
  recordEntities(counts: Partial<EntityCounts>): void {
    if (counts.units !== undefined) this.entities.units = counts.units;
    if (counts.buildings !== undefined) this.entities.buildings = counts.buildings;
    if (counts.projectiles !== undefined) this.entities.projectiles = counts.projectiles;
    if (counts.particles !== undefined) this.entities.particles = counts.particles;
    if (counts.floatingTexts !== undefined) this.entities.floatingTexts = counts.floatingTexts;
    if (counts.culledEntities !== undefined) this.entities.culledEntities = counts.culledEntities;
  }

  /** Updates pool telemetry reference. */
  recordPools(telemetry: PoolTelemetry): void {
    this.pools = telemetry;
  }

  /**
   * Computes a consistent telemetry snapshot from the rolling ring buffer.
   * Intended to be polled infrequently (e.g. 4Hz while PerfOverlay is open).
   */
  getSnapshot(): PerfSnapshot {
    const n = this.sampleCount;
    const avgFrame = n > 0 ? this.frameSum / n : 0;
    const avgSim = n > 0 ? this.simSum / n : 0;
    const avgRender = n > 0 ? this.renderSum / n : 0;

    let maxFrame = 0;
    for (let i = 0; i < n; i++) {
      const val = this.frameSamples[i];
      if (val > maxFrame) maxFrame = val;
    }

    const fps = avgFrame > 0.0001 ? 1000 / avgFrame : 0;

    return {
      fps,
      frameTimeMs: avgFrame,
      simTimeMs: avgSim,
      renderTimeMs: avgRender,
      maxFrameTimeMs: maxFrame,
      sampleCount: n,
      entities: {
        units: this.entities.units,
        buildings: this.entities.buildings,
        projectiles: this.entities.projectiles,
        particles: this.entities.particles,
        floatingTexts: this.entities.floatingTexts,
        culledEntities: this.entities.culledEntities,
      },
      pools: {
        particles: {...this.pools.particles},
        projectiles: {...this.pools.projectiles},
        floatingTexts: {...this.pools.floatingTexts},
        totalActive: this.pools.totalActive,
        totalPooled: this.pools.totalPooled,
        totalRecycled: this.pools.totalRecycled,
      },
    };
  }

  /**
   * Registers an opt-in listener that fires ONLY when `notify()` is explicitly invoked.
   * `recordFrame()` intentionally never calls `notify()` so 60+ FPS loops stay 0-re-render.
   */
  subscribe(listener: PerfListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  /** Explicitly pushes a snapshot to subscribed listeners (e.g. from a throttled timer). */
  notify(): void {
    if (this.listeners.size === 0) return;
    const snap = this.getSnapshot();
    this.listeners.forEach((listener) => listener(snap));
  }

  reset(): void {
    this.frameSamples.fill(0);
    this.simSamples.fill(0);
    this.renderSamples.fill(0);
    this.writeIndex = 0;
    this.sampleCount = 0;
    this.frameSum = 0;
    this.simSum = 0;
    this.renderSum = 0;
    this.entities.units = 0;
    this.entities.buildings = 0;
    this.entities.projectiles = 0;
    this.entities.particles = 0;
    this.entities.floatingTexts = 0;
    this.entities.culledEntities = 0;
    this.pools = createEmptyPoolTelemetry();
  }
}

/** Shared default telemetry store for the game loop and PerfOverlay. */
export const perfTelemetry = new PerfTelemetryStore(DEFAULT_WINDOW_SIZE);

// ============================================================================
// VIEWPORT CULLER
// ============================================================================

/**
 * Reusable zero-allocation viewport culling helper for 2D world rendering.
 */
export class ViewportCuller {
  camX = 0;
  camY = 0;
  width = 0;
  height = 0;

  private visibleCount = 0;
  private culledCount = 0;

  constructor(camX = 0, camY = 0, width = 1280, height = 720) {
    this.camX = camX;
    this.camY = camY;
    this.width = width;
    this.height = height;
  }

  /** Updates viewport bounds for the current frame and resets visibility counters. */
  update(camX: number, camY: number, width: number, height: number): void {
    this.camX = camX;
    this.camY = camY;
    this.width = width;
    this.height = height;
    this.visibleCount = 0;
    this.culledCount = 0;
  }

  /** Point/radius visibility check against the current camera rectangle plus `pad`. */
  isInView(x: number, y: number, pad = 0): boolean {
    return (
      x >= this.camX - pad &&
      x <= this.camX + this.width + pad &&
      y >= this.camY - pad &&
      y <= this.camY + this.height + pad
    );
  }

  /** Axis-aligned rectangle visibility check against the current camera viewport plus `pad`. */
  isRectInView(x: number, y: number, w: number, h: number, pad = 0): boolean {
    return (
      x + w >= this.camX - pad &&
      x <= this.camX + this.width + pad &&
      y + h >= this.camY - pad &&
      y <= this.camY + this.height + pad
    );
  }

  /** Evaluates visibility and updates frame counters for PerfTelemetryStore. */
  testAndTrack(x: number, y: number, pad = 0): boolean {
    if (this.isInView(x, y, pad)) {
      this.visibleCount++;
      return true;
    }
    this.culledCount++;
    return false;
  }

  resetFrameCounters(): void {
    this.visibleCount = 0;
    this.culledCount = 0;
  }

  getVisibleCount(): number {
    return this.visibleCount;
  }

  getCulledCount(): number {
    return this.culledCount;
  }
}

// ============================================================================
// OFFSCREEN LAYER CACHE
// ============================================================================

export interface OffscreenLayerStats {
  width: number;
  height: number;
  dirty: boolean;
  redraws: number;
  hits: number;
}

export type CanvasFactory = (width: number, height: number) => HTMLCanvasElement | null;

function defaultCanvasFactory(width: number, height: number): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

/**
 * Caches static or expensive Canvas 2D layers (e.g. procedural terrain, fog, minimap base)
 * on an offscreen canvas and only redraws when dimensions change or `invalidate()` is called.
 */
export class OffscreenLayerCache {
  private canvas: HTMLCanvasElement | null = null;
  private ctx: CanvasRenderingContext2D | null = null;
  private width = 0;
  private height = 0;
  private dirty = true;
  private redraws = 0;
  private hits = 0;
  private readonly createCanvas: CanvasFactory;

  constructor(canvasFactory: CanvasFactory = defaultCanvasFactory) {
    this.createCanvas = canvasFactory;
  }

  /**
   * Ensures the cached canvas matches `(width, height)`.
   * Marks the layer dirty when newly created or resized.
   */
  ensureSize(width: number, height: number): boolean {
    const w = Math.max(1, Math.floor(width));
    const h = Math.max(1, Math.floor(height));

    if (!this.canvas) {
      this.canvas = this.createCanvas(w, h);
      if (!this.canvas) return false;
      this.ctx = this.canvas.getContext('2d');
      this.width = w;
      this.height = h;
      this.dirty = true;
      return true;
    }

    if (this.width !== w || this.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
      this.width = w;
      this.height = h;
      this.dirty = true;
    }

    return true;
  }

  invalidate(): void {
    this.dirty = true;
  }

  isDirty(): boolean {
    return this.dirty;
  }

  getCanvas(): HTMLCanvasElement | null {
    return this.canvas;
  }

  /**
   * Redraws the offscreen canvas only if dirty (or resized), otherwise returns the cached canvas directly.
   */
  renderIfNeeded(
    width: number,
    height: number,
    drawFn: (ctx: CanvasRenderingContext2D, width: number, height: number) => void,
  ): HTMLCanvasElement | null {
    if (!this.ensureSize(width, height) || !this.canvas || !this.ctx) {
      return null;
    }

    if (this.dirty) {
      drawFn(this.ctx, this.width, this.height);
      this.dirty = false;
      this.redraws++;
    } else {
      this.hits++;
    }

    return this.canvas;
  }

  getStats(): OffscreenLayerStats {
    return {
      width: this.width,
      height: this.height,
      dirty: this.dirty,
      redraws: this.redraws,
      hits: this.hits,
    };
  }

  /** Releases backing canvas storage cleanly. */
  dispose(): void {
    if (this.canvas) {
      this.canvas.width = 0;
      this.canvas.height = 0;
    }
    this.canvas = null;
    this.ctx = null;
    this.width = 0;
    this.height = 0;
    this.dirty = true;
  }
}
