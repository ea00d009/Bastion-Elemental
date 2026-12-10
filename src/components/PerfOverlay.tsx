import React, {useEffect, useState} from 'react';
import {
  perfTelemetry,
  type PerfSnapshot,
  type PerfTelemetryStore,
} from '../systems/perfEngine';

export interface PerfOverlayProps {
  /** Telemetry store to poll (defaults to the shared `perfTelemetry` singleton). */
  store?: PerfTelemetryStore;
  /** Controlled visibility flag. When omitted, component manages visibility internally via F3. */
  visible?: boolean;
  /** Initial visibility when uncontrolled (defaults to false). */
  defaultVisible?: boolean;
  /** Optional callback fired when visibility toggles via F3. */
  onToggle?: (nextVisible: boolean) => void;
  /** Corner anchor for the badge (defaults to 'top-right'). */
  position?: 'top-right' | 'top-left';
  /** Polling interval in ms while visible (defaults to 250ms / 4Hz). */
  pollIntervalMs?: number;
  /** Optional extra CSS classes. */
  className?: string;
}

function getFpsColorClass(fps: number): string {
  if (fps >= 55) return 'text-emerald-400';
  if (fps >= 35) return 'text-amber-300';
  return 'text-rose-400';
}

function getFrameTimeColorClass(ms: number): string {
  if (ms <= 18) return 'text-emerald-300';
  if (ms <= 33.4) return 'text-amber-300';
  return 'text-rose-400';
}

export const PerfOverlay: React.FC<PerfOverlayProps> = ({
  store = perfTelemetry,
  visible,
  defaultVisible = false,
  onToggle,
  position = 'top-right',
  pollIntervalMs = 250,
  className = '',
}) => {
  const [internalVisible, setInternalVisible] = useState<boolean>(defaultVisible);
  const isControlled = visible !== undefined;
  const isOpen = isControlled ? visible : internalVisible;

  const [snapshot, setSnapshot] = useState<PerfSnapshot | null>(() =>
    isOpen ? store.getSnapshot() : null,
  );

  // Global F3 shortcut to toggle overlay without interfering with text inputs
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'F3') return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }
      e.preventDefault();
      if (isControlled) {
        onToggle?.(!visible);
      } else {
        setInternalVisible((prev) => {
          const next = !prev;
          onToggle?.(next);
          return next;
        });
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isControlled, visible, onToggle]);

  // Poll telemetry at 4Hz ONLY while open -> zero timers & zero re-renders when closed
  useEffect(() => {
    if (!isOpen) return;

    setSnapshot(store.getSnapshot());
    const intervalId = window.setInterval(() => {
      setSnapshot(store.getSnapshot());
    }, Math.max(50, pollIntervalMs));

    return () => {
      window.clearInterval(intervalId);
    };
  }, [isOpen, store, pollIntervalMs]);

  if (!isOpen || !snapshot) return null;

  const fpsRounded = Math.round(snapshot.fps);
  const posClass = position === 'top-left' ? 'top-12 left-2' : 'top-12 right-2';
  const {entities, pools} = snapshot;

  return (
    <div
      data-testid="perf-overlay"
      aria-live="off"
      className={`fixed ${posClass} z-40 pointer-events-none select-none font-mono text-[10px] leading-tight text-stone-200 bg-black/75 backdrop-blur-sm border border-amber-500/30 rounded-md px-2.5 py-1.5 shadow-lg w-[228px] ${className}`}
    >
      <div className="flex items-center justify-between border-b border-stone-700/70 pb-1 mb-1">
        <span className="text-[9px] uppercase tracking-wider text-amber-300/90 font-semibold">
          PERF [F3]
        </span>
        <span
          data-testid="perf-fps"
          className={`font-bold text-xs tabular-nums ${getFpsColorClass(snapshot.fps)}`}
        >
          {fpsRounded} FPS
        </span>
      </div>

      <div className="grid grid-cols-2 gap-x-2 gap-y-0.5 tabular-nums">
        <span className="text-stone-400">Frame</span>
        <span className={`text-right ${getFrameTimeColorClass(snapshot.frameTimeMs)}`}>
          {snapshot.frameTimeMs.toFixed(1)}ms{' '}
          <span className="text-stone-500">(max {snapshot.maxFrameTimeMs.toFixed(1)})</span>
        </span>

        <span className="text-stone-400">Sim / Rnd</span>
        <span className="text-right text-sky-300">
          {snapshot.simTimeMs.toFixed(1)} / {snapshot.renderTimeMs.toFixed(1)}ms
        </span>
      </div>

      <div className="mt-1 pt-1 border-t border-stone-700/60 tabular-nums">
        <div className="flex justify-between text-stone-300">
          <span className="text-stone-400">Entidades</span>
          <span>
            U:{entities.units} B:{entities.buildings} C:{entities.culledEntities}
          </span>
        </div>
        <div className="flex justify-between text-stone-400">
          <span>FX Activos</span>
          <span className="text-stone-300">
            P:{entities.particles} Pr:{entities.projectiles} T:{entities.floatingTexts}
          </span>
        </div>
      </div>

      <div className="mt-1 pt-1 border-t border-stone-700/60 tabular-nums">
        <div className="flex justify-between text-[9px] text-amber-200/80 mb-0.5">
          <span>Pools (act/pool/rec)</span>
          <span>tot {pools.totalRecycled}</span>
        </div>
        <div className="flex justify-between text-stone-300">
          <span className="text-stone-400">Partículas</span>
          <span>
            {pools.particles.active}/{pools.particles.pooled}/{pools.particles.recycled}
          </span>
        </div>
        <div className="flex justify-between text-stone-300">
          <span className="text-stone-400">Proyectiles</span>
          <span>
            {pools.projectiles.active}/{pools.projectiles.pooled}/{pools.projectiles.recycled}
          </span>
        </div>
        <div className="flex justify-between text-stone-300">
          <span className="text-stone-400">Textos</span>
          <span>
            {pools.floatingTexts.active}/{pools.floatingTexts.pooled}/{pools.floatingTexts.recycled}
          </span>
        </div>
      </div>
    </div>
  );
};

export default PerfOverlay;
