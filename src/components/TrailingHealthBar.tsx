import React, {useEffect, useRef, useState} from 'react';
import {ElementType, THEME} from '../constants';

export interface TrailingHealthBarProps {
  /** Current hit points. */
  hp: number;
  /** Maximum hit points. */
  maxHp: number;
  /**
   * Optional unique key for the entity being tracked.
   * When this changes (e.g. selecting a different unit), the trailing bar snaps
   * immediately instead of animating from the previous entity's HP ratio.
   */
  entityKey?: string | number;
  /** Optional elemental affinity to display as an accent dot/badge. */
  element?: ElementType;
  /** Optional custom Spanish label for the element badge. */
  elementLabel?: string;
  /** Show the element badge pill alongside the bar (default false). */
  showElementBadge?: boolean;
  /** Visual size preset. */
  size?: 'compact' | 'standard';
  /** Render numeric HP (`hp/maxHp`) next to or above the bar. */
  showText?: boolean;
  /** Optional prefix label (e.g. "HP" or unit name). */
  label?: string;
  /** Tint the bar for enemy targets. */
  isEnemy?: boolean;
  /** Respect accessibility reduced-motion preference. */
  reduceMotion?: boolean;
  /** Optional extra Tailwind classes on the root wrapper. */
  className?: string;
}

const ELEMENT_META: Record<ElementType, {label: string; color: string}> = {
  fire: {label: 'Fuego', color: THEME.fire},
  water: {label: 'Agua', color: THEME.water},
  plant: {label: 'Planta', color: THEME.plant},
  lightning: {label: 'Rayo', color: THEME.lightning},
  siege: {label: 'Asedio', color: THEME.siege},
  arcane: {label: 'Arcano', color: THEME.arcane},
  worker: {label: 'Constructor', color: THEME.worker},
};

function clampPercent(hp: number, maxHp: number): number {
  if (maxHp <= 0) return 0;
  return Math.max(0, Math.min(100, (hp / maxHp) * 100));
}

export const TrailingHealthBar: React.FC<TrailingHealthBarProps> = ({
  hp,
  maxHp,
  entityKey,
  element,
  elementLabel,
  showElementBadge = false,
  size = 'standard',
  showText = true,
  label,
  isEnemy = false,
  reduceMotion = false,
  className = '',
}) => {
  const safeMax = Math.max(1, Math.round(maxHp));
  const safeHp = Math.max(0, Math.round(hp));
  const currentPct = clampPercent(hp, maxHp);

  const [trailPct, setTrailPct] = useState<number>(currentPct);
  const prevEntityKeyRef = useRef<string | number | undefined>(entityKey);
  const prevPctRef = useRef<number>(currentPct);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }

    const entityChanged = prevEntityKeyRef.current !== entityKey;
    prevEntityKeyRef.current = entityKey;

    if (entityChanged || reduceMotion || currentPct >= prevPctRef.current) {
      // Snap immediately when switching targets, healing, or motion is reduced
      setTrailPct(currentPct);
    } else {
      // Hold briefly so the amber/white damage delta flashes clearly, then smoothly catch up
      timerRef.current = window.setTimeout(() => {
        setTrailPct(currentPct);
        timerRef.current = null;
      }, 110);
    }

    prevPctRef.current = currentPct;

    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [currentPct, entityKey, reduceMotion]);

  const fillClass = isEnemy
    ? currentPct > 45
      ? 'bg-gradient-to-r from-rose-600 to-rose-400'
      : 'bg-gradient-to-r from-red-700 to-orange-500'
    : currentPct > 55
      ? 'bg-gradient-to-r from-emerald-600 to-emerald-400'
      : currentPct > 25
        ? 'bg-gradient-to-r from-amber-600 to-amber-400'
        : 'bg-gradient-to-r from-rose-700 to-rose-500';

  const textColorClass = isEnemy
    ? 'text-rose-200'
    : currentPct > 55
      ? 'text-emerald-200'
      : currentPct > 25
        ? 'text-amber-200'
        : 'text-rose-300';

  const elementInfo = element ? ELEMENT_META[element] : null;
  const resolvedElementLabel = elementLabel ?? elementInfo?.label;
  const isCompact = size === 'compact';

  return (
    <div
      className={`w-full flex flex-col ${isCompact ? 'gap-0.5' : 'gap-1'} ${className}`}
      role="progressbar"
      aria-label={label ? `${label} vida` : 'Barra de vida'}
      aria-valuemin={0}
      aria-valuemax={safeMax}
      aria-valuenow={safeHp}>
      {(label || (showElementBadge && elementInfo)) && (
        <div className="flex items-center justify-between gap-1.5 min-w-0">
          <div className="flex items-center gap-1 min-w-0">
            {elementInfo && !showElementBadge && (
              <span
                className="w-2 h-2 rounded-full shrink-0 ring-1 ring-black/60"
                style={{backgroundColor: elementInfo.color}}
                title={resolvedElementLabel}
              />
            )}
            {label && (
              <span
                className={`font-bold text-amber-100 truncate ${
                  isCompact ? 'text-[10px]' : 'text-xs'
                }`}>
                {label}
              </span>
            )}
          </div>

          {showElementBadge && elementInfo && resolvedElementLabel && (
            <span
              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-[#19140f] border text-[9px] font-bold uppercase tracking-wide shrink-0"
              style={{
                borderColor: `${elementInfo.color}88`,
                color: elementInfo.color,
              }}>
              <span
                className="w-1.5 h-1.5 rounded-full shrink-0"
                style={{backgroundColor: elementInfo.color}}
              />
              {resolvedElementLabel}
            </span>
          )}
        </div>
      )}

      <div className="flex items-center gap-1.5 min-w-0">
        {elementInfo && !label && !showElementBadge && (
          <span
            className="w-2 h-2 rounded-full shrink-0 ring-1 ring-black/60"
            style={{backgroundColor: elementInfo.color}}
            title={resolvedElementLabel}
          />
        )}

        <div
          className={`relative flex-1 rounded-sm overflow-hidden bg-[#19140f] border border-[#7c643e] shadow-inner ${
            isCompact ? 'h-2' : 'h-3'
          }`}>
          {/* Subtle inner wood/stone sheen */}
          <div className="absolute inset-0 bg-gradient-to-b from-black/35 via-transparent to-black/25 pointer-events-none" />

          {/* Delayed trailing damage bar */}
          <div
            data-testid="trailing-hp-ghost"
            className={`absolute inset-y-0 left-0 bg-gradient-to-r from-amber-300 via-amber-100 to-white ${
              reduceMotion ? '' : 'transition-[width] duration-500 ease-out'
            }`}
            style={{width: `${Math.max(currentPct, trailPct)}%`}}
          />

          {/* Primary current HP fill */}
          <div
            data-testid="trailing-hp-fill"
            className={`absolute inset-y-0 left-0 ${fillClass} ${
              reduceMotion ? '' : 'transition-[width] duration-150 ease-out'
            }`}
            style={{width: `${currentPct}%`}}>
            {/* Crisp specular highlight along top edge */}
            <div className="w-full h-[35%] bg-white/25" />
          </div>
        </div>

        {showText && (
          <span
            className={`font-bold tabular-nums shrink-0 leading-none ${textColorClass} ${
              isCompact ? 'text-[9px]' : 'text-[11px]'
            }`}>
            {safeHp}/{safeMax}
          </span>
        )}
      </div>
    </div>
  );
};

export default TrailingHealthBar;
