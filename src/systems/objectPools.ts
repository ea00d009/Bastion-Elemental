import type {FloatingText, Particle, Projectile} from '../rtsTypes';

export interface PoolStats {
  active: number;
  pooled: number;
  capacity: number;
  peak: number;
  created: number;
  recycled: number;
}

export interface ObjectPoolOptions<T extends object> {
  factory: () => T;
  reset: (item: T) => void;
  capacity: number;
  initialSize?: number;
}

/**
 * Generic zero-GC-friendly ObjectPool with hard capacity cap,
 * double-release protection, and in-place array compaction helpers.
 */
export class ObjectPool<T extends object> {
  private readonly factory: () => T;
  private readonly resetFn: (item: T) => void;
  private readonly capacity: number;
  private readonly freeList: T[] = [];
  private pooledSet: WeakSet<T> = new WeakSet<T>();

  private activeCount = 0;
  private peakCount = 0;
  private createdCount = 0;
  private recycledCount = 0;

  constructor(options: ObjectPoolOptions<T>) {
    this.factory = options.factory;
    this.resetFn = options.reset;
    this.capacity = Math.max(1, Math.floor(options.capacity));

    const prewarm = Math.min(
      this.capacity,
      Math.max(0, Math.floor(options.initialSize ?? 0)),
    );
    for (let i = 0; i < prewarm; i++) {
      const item = this.factory();
      this.resetFn(item);
      this.freeList.push(item);
      this.pooledSet.add(item);
      this.createdCount++;
    }
  }

  /**
   * Acquires an instance from the pool or allocates one if below the hard capacity cap.
   * Returns `null` when `active >= capacity` to prevent runaway allocations.
   */
  acquire(init?: (item: T) => void): T | null {
    if (this.activeCount >= this.capacity) {
      return null;
    }

    let item: T;
    if (this.freeList.length > 0) {
      item = this.freeList.pop() as T;
      this.pooledSet.delete(item);
      this.recycledCount++;
    } else {
      item = this.factory();
      this.createdCount++;
    }

    this.activeCount++;
    if (this.activeCount > this.peakCount) {
      this.peakCount = this.activeCount;
    }

    if (init) {
      init(item);
    }

    return item;
  }

  /**
   * Acquires an item, initializes it, and pushes it onto `targetList`.
   * Returns the item, or `null` if the pool is at hard capacity.
   */
  acquireInto(targetList: T[], init?: (item: T) => void): T | null {
    const item = this.acquire(init);
    if (item !== null) {
      targetList.push(item);
    }
    return item;
  }

  /**
   * Releases an instance back into the pool. Safe against double-release.
   */
  release(item: T): boolean {
    if (!item || this.pooledSet.has(item)) {
      return false;
    }

    this.resetFn(item);

    if (this.activeCount > 0) {
      this.activeCount--;
    }

    if (this.freeList.length < this.capacity) {
      this.freeList.push(item);
      this.pooledSet.add(item);
      return true;
    }

    return false;
  }

  /**
   * Removes `list[index]` via O(1) swap-remove and releases it back to the pool.
   */
  releaseAtSwapRemove(list: T[], index: number): boolean {
    const lastIdx = list.length - 1;
    if (index < 0 || index > lastIdx) {
      return false;
    }
    const item = list[index];
    if (index !== lastIdx) {
      list[index] = list[lastIdx];
    }
    list.pop();
    return this.release(item);
  }

  /**
   * In-place compaction that releases every element matching `predicate` back into
   * the pool without allocating any temporary arrays.
   *
   * - `preserveOrder = false` (default): O(1) swap-remove per dead item.
   * - `preserveOrder = true`: stable two-pointer in-place compaction.
   */
  releaseWhere(
    list: T[],
    predicate: (item: T) => boolean,
    preserveOrder = false,
  ): number {
    let released = 0;

    if (!preserveOrder) {
      let i = 0;
      while (i < list.length) {
        const item = list[i];
        if (predicate(item)) {
          this.release(item);
          const lastIdx = list.length - 1;
          if (i !== lastIdx) {
            list[i] = list[lastIdx];
          }
          list.pop();
          released++;
        } else {
          i++;
        }
      }
      return released;
    }

    let writeIdx = 0;
    for (let readIdx = 0; readIdx < list.length; readIdx++) {
      const item = list[readIdx];
      if (predicate(item)) {
        this.release(item);
        released++;
      } else {
        if (writeIdx !== readIdx) {
          list[writeIdx] = item;
        }
        writeIdx++;
      }
    }
    list.length = writeIdx;
    return released;
  }

  /**
   * Releases every element currently in `list` back to the pool and truncates `list` in place.
   */
  releaseAllFrom(list: T[]): number {
    let released = 0;
    for (let i = list.length - 1; i >= 0; i--) {
      if (this.release(list[i])) {
        released++;
      }
    }
    list.length = 0;
    return released;
  }

  /**
   * Clears all pooled entries and resets active count.
   * Pass `resetStats = true` to also clear cumulative peak/created/recycled counters.
   */
  clear(resetStats = false): void {
    this.freeList.length = 0;
    this.pooledSet = new WeakSet<T>();
    this.activeCount = 0;
    if (resetStats) {
      this.peakCount = 0;
      this.createdCount = 0;
      this.recycledCount = 0;
    }
  }

  getCapacity(): number {
    return this.capacity;
  }

  getStats(): PoolStats {
    return {
      active: this.activeCount,
      pooled: this.freeList.length,
      capacity: this.capacity,
      peak: this.peakCount,
      created: this.createdCount,
      recycled: this.recycledCount,
    };
  }
}

// ============================================================================
// RTS WORLD POOLS (Particle, Projectile, FloatingText)
// ============================================================================

export interface PoolTelemetry {
  particles: PoolStats;
  projectiles: PoolStats;
  floatingTexts: PoolStats;
  totalActive: number;
  totalPooled: number;
  totalRecycled: number;
}

export interface WorldPoolOptions {
  particleCapacity?: number;
  particlePrewarm?: number;
  projectileCapacity?: number;
  projectilePrewarm?: number;
  floatingTextCapacity?: number;
  floatingTextPrewarm?: number;
}

export interface WorldPoolArrays {
  particles?: Particle[];
  projectiles?: Projectile[];
  floatingTexts?: FloatingText[];
}

export interface WorldPools {
  particles: ObjectPool<Particle>;
  projectiles: ObjectPool<Projectile>;
  floatingTexts: ObjectPool<FloatingText>;
  acquireParticle: (
    list: Particle[],
    x: number,
    y: number,
    vx: number,
    vy: number,
    size: number,
    color: string,
    life: number,
    gravity?: number,
  ) => Particle | null;
  acquireProjectile: (
    list: Projectile[],
    init: (proj: Projectile) => void,
  ) => Projectile | null;
  acquireFloatingText: (
    list: FloatingText[],
    x: number,
    y: number,
    text: string,
    color: string,
    life?: number,
    scale?: number,
  ) => FloatingText | null;
  releaseAll: (arrays?: WorldPoolArrays) => void;
  clear: (resetStats?: boolean) => void;
  getTelemetry: () => PoolTelemetry;
}

function createEmptyParticle(): Particle {
  return {
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    size: 0,
    color: '#ffffff',
    life: 0,
    maxLife: 1,
    gravity: undefined,
  };
}

function resetParticle(p: Particle): void {
  p.x = 0;
  p.y = 0;
  p.vx = 0;
  p.vy = 0;
  p.size = 0;
  p.color = '#ffffff';
  p.life = 0;
  p.maxLife = 1;
  p.gravity = undefined;
}

function createEmptyProjectile(): Projectile {
  return {
    id: '',
    faction: 'blue',
    element: 'arcane',
    x: 0,
    y: 0,
    startX: 0,
    startY: 0,
    targetX: 0,
    targetY: 0,
    targetId: '',
    speed: 0,
    damage: 0,
    isSiege: false,
    splashRadius: undefined,
    slowDuration: undefined,
    chainTargets: undefined,
    buildingMultiplier: undefined,
    isHeal: undefined,
    life: 0,
    maxLife: 1,
  };
}

function resetProjectile(p: Projectile): void {
  p.id = '';
  p.faction = 'blue';
  p.element = 'arcane';
  p.x = 0;
  p.y = 0;
  p.startX = 0;
  p.startY = 0;
  p.targetX = 0;
  p.targetY = 0;
  p.targetId = '';
  p.speed = 0;
  p.damage = 0;
  p.isSiege = false;
  p.splashRadius = undefined;
  p.slowDuration = undefined;
  p.chainTargets = undefined;
  p.buildingMultiplier = undefined;
  p.isHeal = undefined;
  p.life = 0;
  p.maxLife = 1;
}

function createEmptyFloatingText(): FloatingText {
  return {
    x: 0,
    y: 0,
    text: '',
    color: '#ffffff',
    life: 0,
    maxLife: 1,
    scale: 1,
  };
}

function resetFloatingText(t: FloatingText): void {
  t.x = 0;
  t.y = 0;
  t.text = '';
  t.color = '#ffffff';
  t.life = 0;
  t.maxLife = 1;
  t.scale = 1;
}

export function createEmptyPoolTelemetry(): PoolTelemetry {
  const emptyStats = (): PoolStats => ({
    active: 0,
    pooled: 0,
    capacity: 0,
    peak: 0,
    created: 0,
    recycled: 0,
  });
  return {
    particles: emptyStats(),
    projectiles: emptyStats(),
    floatingTexts: emptyStats(),
    totalActive: 0,
    totalPooled: 0,
    totalRecycled: 0,
  };
}

export function createWorldPools(options: WorldPoolOptions = {}): WorldPools {
  const particles = new ObjectPool<Particle>({
    factory: createEmptyParticle,
    reset: resetParticle,
    capacity: options.particleCapacity ?? 320,
    initialSize: options.particlePrewarm ?? 64,
  });

  const projectiles = new ObjectPool<Projectile>({
    factory: createEmptyProjectile,
    reset: resetProjectile,
    capacity: options.projectileCapacity ?? 160,
    initialSize: options.projectilePrewarm ?? 32,
  });

  const floatingTexts = new ObjectPool<FloatingText>({
    factory: createEmptyFloatingText,
    reset: resetFloatingText,
    capacity: options.floatingTextCapacity ?? 80,
    initialSize: options.floatingTextPrewarm ?? 16,
  });

  const acquireParticle = (
    list: Particle[],
    x: number,
    y: number,
    vx: number,
    vy: number,
    size: number,
    color: string,
    life: number,
    gravity?: number,
  ): Particle | null => {
    const p = particles.acquire();
    if (!p) return null;
    p.x = x;
    p.y = y;
    p.vx = vx;
    p.vy = vy;
    p.size = size;
    p.color = color;
    p.life = life;
    p.maxLife = life;
    p.gravity = gravity;
    list.push(p);
    return p;
  };

  const acquireProjectile = (
    list: Projectile[],
    init: (proj: Projectile) => void,
  ): Projectile | null => {
    return projectiles.acquireInto(list, init);
  };

  const acquireFloatingText = (
    list: FloatingText[],
    x: number,
    y: number,
    text: string,
    color: string,
    life = 1.05,
    scale = 1,
  ): FloatingText | null => {
    let ft = floatingTexts.acquire();
    // When full, recycle the oldest floating text in-place rather than dropping critical callouts
    if (!ft && list.length > 0) {
      const oldest = list[0];
      // Shift in-place only when recycling oldest at cap (rare)
      for (let i = 1; i < list.length; i++) {
        list[i - 1] = list[i];
      }
      list.pop();
      floatingTexts.release(oldest);
      ft = floatingTexts.acquire();
    }
    if (!ft) return null;
    ft.x = x;
    ft.y = y;
    ft.text = text;
    ft.color = color;
    ft.life = life;
    ft.maxLife = life;
    ft.scale = scale;
    list.push(ft);
    return ft;
  };

  const releaseAll = (arrays?: WorldPoolArrays): void => {
    if (arrays) {
      if (arrays.particles) particles.releaseAllFrom(arrays.particles);
      if (arrays.projectiles) projectiles.releaseAllFrom(arrays.projectiles);
      if (arrays.floatingTexts) floatingTexts.releaseAllFrom(arrays.floatingTexts);
    } else {
      particles.clear(false);
      projectiles.clear(false);
      floatingTexts.clear(false);
    }
  };

  const clear = (resetStats = false): void => {
    particles.clear(resetStats);
    projectiles.clear(resetStats);
    floatingTexts.clear(resetStats);
  };

  const getTelemetry = (): PoolTelemetry => {
    const pStats = particles.getStats();
    const projStats = projectiles.getStats();
    const ftStats = floatingTexts.getStats();
    return {
      particles: pStats,
      projectiles: projStats,
      floatingTexts: ftStats,
      totalActive: pStats.active + projStats.active + ftStats.active,
      totalPooled: pStats.pooled + projStats.pooled + ftStats.pooled,
      totalRecycled: pStats.recycled + projStats.recycled + ftStats.recycled,
    };
  };

  return {
    particles,
    projectiles,
    floatingTexts,
    acquireParticle,
    acquireProjectile,
    acquireFloatingText,
    releaseAll,
    clear,
    getTelemetry,
  };
}

/** Shared default pool manager for the active RTS world. */
export const worldPools: WorldPools = createWorldPools();
