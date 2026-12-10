import {Crown, Flame, Skull, Sparkles, Zap} from 'lucide-react';
import React, {useEffect, useState} from 'react';
import {THEME} from '../constants';

export type SynergyBannerIconKind =
  | 'storm'
  | 'elite'
  | 'polvo'
  | 'boss'
  | 'fire'
  | 'spark';

export interface WaveEventBannerData {
  id?: string | number;
  title: string;
  subtitle?: string;
  color?: string;
  icon?: SynergyBannerIconKind;
}

export interface ReactionCalloutData {
  id?: string | number;
  name: string;
  detail?: string;
  color?: string;
  count?: number;
}

export interface SynergyBannerProps {
  /** Active special wave event announcement (e.g. "⚡ Tormenta del Eclipse"). */
  waveEvent?: WaveEventBannerData | null;
  /** Most recent elemental reaction callout pill. */
  reactionCallout?: ReactionCalloutData | null;
  /** Optional fallback status banner message. */
  statusMessage?: {text: string; color?: string} | null;
  /** Respect accessibility reduced-motion preference. */
  reduceMotion?: boolean;
  /** Optional extra classes on the outer container. */
  className?: string;
}

function renderBannerIcon(icon: SynergyBannerIconKind | undefined, color: string) {
  const props = {size: 13, className: 'shrink-0', style: {color}};
  switch (icon) {
    case 'storm':
      return <Zap {...props} />;
    case 'elite':
      return <Skull {...props} />;
    case 'boss':
      return <Crown {...props} />;
    case 'fire':
      return <Flame {...props} />;
    case 'polvo':
    case 'spark':
    default:
      return <Sparkles {...props} />;
  }
}

export const SynergyBanner: React.FC<SynergyBannerProps> = ({
  waveEvent,
  reactionCallout,
  statusMessage,
  reduceMotion = false,
  className = '',
}) => {
  const [pulseWave, setPulseWave] = useState(false);
  const [pulseReaction, setPulseReaction] = useState(false);

  const waveKey = waveEvent ? `${waveEvent.id ?? ''}:${waveEvent.title}` : '';
  const reactionKey = reactionCallout
    ? `${reactionCallout.id ?? ''}:${reactionCallout.name}:${reactionCallout.count ?? 1}`
    : '';

  useEffect(() => {
    if (!waveKey || reduceMotion) return;
    setPulseWave(true);
    const id = window.setTimeout(() => setPulseWave(false), 260);
    return () => window.clearTimeout(id);
  }, [waveKey, reduceMotion]);

  useEffect(() => {
    if (!reactionKey || reduceMotion) return;
    setPulseReaction(true);
    const id = window.setTimeout(() => setPulseReaction(false), 220);
    return () => window.clearTimeout(id);
  }, [reactionKey, reduceMotion]);

  if (!waveEvent && !reactionCallout && !statusMessage) {
    return null;
  }

  const waveColor = waveEvent?.color ?? THEME.lightning;
  const reactionColor = reactionCallout?.color ?? THEME.goldLight;
  const statusColor = statusMessage?.color ?? THEME.gold;

  return (
    <div
      aria-live="polite"
      aria-atomic="false"
      data-testid="synergy-banner"
      className={`pointer-events-none flex flex-col items-center gap-1 px-2 max-w-[92vw] sm:max-w-lg ${className}`}>
      {/* Special Wave Event Pill */}
      {waveEvent && (
        <div
          data-testid="synergy-banner-wave"
          className={`flex items-center gap-1.5 px-3 py-1 [@media(max-height:450px)]:py-0.5 rounded-full bg-[#19140f]/92 border shadow-lg backdrop-blur-sm ${
            reduceMotion
              ? ''
              : 'transition-all duration-300 ease-out transform'
          } ${pulseWave ? 'scale-105 opacity-100' : 'scale-100 opacity-95'}`}
          style={{
            borderColor: waveColor,
            boxShadow: `0 0 14px ${waveColor}33, 0 4px 10px rgba(0,0,0,0.45)`,
          }}>
          {renderBannerIcon(waveEvent.icon, waveColor)}
          <span
            className="text-[11px] sm:text-xs font-extrabold tracking-wide leading-tight truncate"
            style={{color: waveColor}}>
            {waveEvent.title}
          </span>
          {waveEvent.subtitle && (
            <span className="hidden sm:inline text-[10px] text-amber-100/85 font-semibold truncate max-w-[200px]">
              · {waveEvent.subtitle}
            </span>
          )}
        </div>
      )}

      {/* Elemental Reaction Callout Pill */}
      {reactionCallout && (
        <div
          data-testid="synergy-banner-reaction"
          className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#1c1610]/90 border shadow-md backdrop-blur-sm ${
            reduceMotion
              ? ''
              : 'transition-all duration-200 ease-out transform'
          } ${pulseReaction ? 'scale-105 opacity-100' : 'scale-100 opacity-95'}`}
          style={{
            borderColor: `${reactionColor}cc`,
            boxShadow: `0 0 10px ${reactionColor}28`,
          }}>
          <Sparkles size={11} className="shrink-0" style={{color: reactionColor}} />
          <span
            className="text-[10px] sm:text-[11px] font-extrabold tracking-wide leading-tight"
            style={{color: reactionColor}}>
            {reactionCallout.name}
          </span>
          {reactionCallout.detail && (
            <span className="text-[10px] text-amber-100/85 font-semibold hidden min-[420px]:inline truncate max-w-[190px]">
              {reactionCallout.detail}
            </span>
          )}
          {typeof reactionCallout.count === 'number' &&
            reactionCallout.count > 1 && (
              <span
                className="px-1.5 py-0.2 rounded-full text-[9px] font-extrabold text-stone-950 leading-tight"
                style={{backgroundColor: reactionColor}}>
                ×{reactionCallout.count}
              </span>
            )}
        </div>
      )}

      {/* Generic Status Banner Pill (shown when no wave event occupies the slot) */}
      {!waveEvent && statusMessage && (
        <div
          data-testid="synergy-banner-status"
          className="px-3 py-1 [@media(max-height:450px)]:py-0.5 rounded-full bg-[#181410]/90 border text-[11px] sm:text-xs font-bold shadow-lg text-center max-w-full truncate backdrop-blur-sm"
          style={{
            borderColor: statusColor,
            color: statusColor,
          }}>
          {statusMessage.text}
        </div>
      )}
    </div>
  );
};

export default SynergyBanner;
