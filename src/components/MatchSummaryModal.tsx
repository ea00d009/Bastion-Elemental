import {
  Award,
  Clock,
  Crown,
  Flame,
  Home,
  Play,
  RotateCw,
  Skull,
  Sparkles,
  Swords,
  Trophy,
  Users,
} from 'lucide-react';
import React from 'react';
import {ElementType, ERA_SPECS, EraLevel, THEME} from '../constants';
import {formatTime, MenuOverlay, useAutoFocus} from '../utils/helper';

export type MatchOutcome = 'victory' | 'level_complete' | 'defeat';

export interface TopReactionInfo {
  id?: string;
  name: string;
  count: number;
  color?: string;
}

export interface MatchSummaryModalProps {
  /** Match end state. */
  outcome: MatchOutcome;
  /** Final score for this match/campaign. */
  score: number;
  /** True when the player beat their previous all-time best score. */
  isNewRecord?: boolean;
  /** Best recorded score (optional display). */
  bestScore?: number;
  /** Match duration in seconds. */
  durationSec: number;
  /** Current level number (1..5). */
  level?: number;
  /** Current level display name. */
  levelName?: string;
  /** Next level number (for level_complete). */
  nextLevel?: number;
  /** Next level display name (for level_complete). */
  nextLevelName?: string;
  /** Highest Era reached during the match. */
  eraReached?: EraLevel;
  /** Total player units trained/created. */
  unitsCreated: number;
  /** Total enemy units defeated. */
  enemiesDefeated: number;
  /** Total elite / boss enemies defeated. */
  elitesDefeated?: number;
  /** Breakdown of elemental damage dealt across the match. */
  damageByElement?: Partial<Record<ElementType, number>>;
  /** Total elemental reactions triggered. */
  reactionsTriggered?: number;
  /** Most frequently triggered elemental reaction badge. */
  topReaction?: TopReactionInfo | null;
  /** Handler for advancing to the next campaign level (shown on level_complete). */
  onNextLevel?: () => void;
  /** Handler for replaying / starting again. */
  onPlayAgain: () => void;
  /** Handler for returning to the Start Screen. */
  onExitToStart: () => void;
  /** Optional click sound callback. */
  onUiClick?: () => void;
}

const ELEMENT_DAMAGE_BARS: Array<{
  key: Exclude<ElementType, 'worker'>;
  label: string;
  color: string;
}> = [
  {key: 'fire', label: 'Fuego', color: THEME.fire},
  {key: 'water', label: 'Agua', color: THEME.water},
  {key: 'plant', label: 'Planta', color: THEME.plant},
  {key: 'lightning', label: 'Rayo', color: THEME.lightning},
  {key: 'siege', label: 'Asedio', color: THEME.siege},
  {key: 'arcane', label: 'Arcano', color: THEME.arcane},
];

function formatCompactDamage(value: number): string {
  const safe = Math.max(0, Math.round(value));
  if (safe >= 10000) return `${(safe / 1000).toFixed(1)}k`;
  return safe.toLocaleString('es-AR');
}

export const MatchSummaryModal: React.FC<MatchSummaryModalProps> = ({
  outcome,
  score,
  isNewRecord = false,
  bestScore,
  durationSec,
  level = 1,
  levelName,
  nextLevel,
  nextLevelName,
  eraReached,
  unitsCreated,
  enemiesDefeated,
  elitesDefeated = 0,
  damageByElement,
  reactionsTriggered = 0,
  topReaction,
  onNextLevel,
  onPlayAgain,
  onExitToStart,
  onUiClick,
}) => {
  const primaryBtnRef = useAutoFocus<HTMLButtonElement>(true);

  const isDefeat = outcome === 'defeat';
  const isLevelComplete = outcome === 'level_complete';
  const overlayTone = isDefeat ? 'danger' : 'victory';

  const cardThemeClass = isDefeat
    ? 'bg-[#241313] border-rose-400 text-rose-50'
    : 'bg-[#132219] border-emerald-400 text-emerald-50';
  const subPanelClass = isDefeat
    ? 'bg-[#170c0c] border-rose-800/70'
    : 'bg-[#0c1711] border-emerald-800/70';

  const titleText = isDefeat
    ? 'DERROTA'
    : isLevelComplete
      ? `¡NIVEL ${level} COMPLETADO!`
      : '¡VICTORIA!';

  const titleColorClass = isDefeat ? 'text-rose-300' : 'text-emerald-300';

  const subtitleNode = isDefeat ? (
    <span>
      Tu Bastión Principal fue destruido. ¡Reorganizá tus sinergias elementales
      y volvé a intentarlo!
    </span>
  ) : isLevelComplete ? (
    <span>
      {levelName ? `${levelName} conquistado.` : `Nivel ${level} superado.`}{' '}
      {nextLevelName && (
        <>
          Próximo destino:{' '}
          <strong className="text-amber-300">{nextLevelName}</strong>.
        </>
      )}
    </span>
  ) : (
    <span>
      El Bastión Rojo cayó ante tu ejército. ¡Tu imperio elemental reina
      supremo!
    </span>
  );

  // Compute max elemental damage for horizontal bar scaling
  const elementEntries = ELEMENT_DAMAGE_BARS.map((el) => ({
    ...el,
    amount: Math.max(0, Math.round(damageByElement?.[el.key] ?? 0)),
  }));
  const maxElementDamage = elementEntries.reduce(
    (max, item) => Math.max(max, item.amount),
    0,
  );

  return (
    <MenuOverlay tone={overlayTone} zIndex={45}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="match-summary-title"
        data-testid="match-summary-modal"
        className={`w-full max-w-lg max-h-[calc(100dvh-16px)] overflow-y-auto rts-scroll flex flex-col items-center border-2 rounded-xl p-4 sm:p-5 [@media(max-height:450px)]:p-3 gap-2.5 [@media(max-height:450px)]:gap-1.5 shadow-2xl ${cardThemeClass}`}>
        {/* Emblem + Title */}
        <div className="flex flex-col items-center gap-1 text-center">
          <div className="flex items-center gap-2">
            {isDefeat ? (
              <Skull
                size={28}
                className="text-rose-400 [@media(max-height:450px)]:hidden"
              />
            ) : (
              <Trophy
                size={30}
                className="text-amber-300 [@media(max-height:450px)]:hidden"
              />
            )}
            <h1
              id="match-summary-title"
              className={`text-2xl sm:text-3xl [@media(max-height:450px)]:text-xl leading-tight font-bold ${titleColorClass}`}
              style={{fontFamily: '"Silkscreen", monospace'}}>
              {titleText}
            </h1>
          </div>

          <p className="text-xs sm:text-sm opacity-90 max-w-md leading-snug">
            {subtitleNode}
          </p>
        </div>

        {/* Score Banner + New Record Badge */}
        <div
          className={`w-full rounded-lg border px-3 py-2 flex flex-wrap items-center justify-between gap-2 ${subPanelClass}`}>
          <div className="flex items-center gap-2">
            <Award size={18} className="text-amber-300 shrink-0" />
            <div>
              <div className="text-[10px] uppercase tracking-wider text-amber-200/75 font-bold">
                Puntuación Final
              </div>
              <div className="text-lg sm:text-xl font-extrabold text-amber-300 tabular-nums leading-tight">
                {score.toLocaleString('es-AR')}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {isNewRecord && (
              <span
                data-testid="new-record-badge"
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-gradient-to-r from-amber-400 to-yellow-300 text-stone-950 text-[11px] font-extrabold shadow border border-amber-100 animate-pulse">
                <Crown size={12} />
                ¡Nuevo Récord!
              </span>
            )}
            {typeof bestScore === 'number' && !isNewRecord && bestScore > 0 && (
              <div className="text-right">
                <div className="text-[9px] uppercase text-amber-200/65 font-bold">
                  Mejor Récord
                </div>
                <div className="text-xs font-bold text-amber-200 tabular-nums">
                  {bestScore.toLocaleString('es-AR')}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Core Stats Grid */}
        <div
          className={`w-full grid grid-cols-2 sm:grid-cols-4 [@media(max-height:450px)]:grid-cols-4 gap-1.5 rounded-lg border p-2 text-xs ${subPanelClass}`}>
          <div className="flex flex-col items-center justify-center rounded bg-black/25 px-1.5 py-1">
            <span className="text-[9px] uppercase tracking-wide opacity-75 flex items-center gap-1">
              <Clock size={10} /> Duración
            </span>
            <strong className="text-xs sm:text-sm tabular-nums text-amber-100">
              {formatTime(durationSec)}
            </strong>
          </div>

          <div className="flex flex-col items-center justify-center rounded bg-black/25 px-1.5 py-1">
            <span className="text-[9px] uppercase tracking-wide opacity-75 flex items-center gap-1">
              <Users size={10} /> Creadas
            </span>
            <strong className="text-xs sm:text-sm tabular-nums text-sky-200">
              {unitsCreated}
            </strong>
          </div>

          <div className="flex flex-col items-center justify-center rounded bg-black/25 px-1.5 py-1">
            <span className="text-[9px] uppercase tracking-wide opacity-75 flex items-center gap-1">
              <Swords size={10} /> Derrotados
            </span>
            <strong className="text-xs sm:text-sm tabular-nums text-orange-300">
              {enemiesDefeated}
            </strong>
          </div>

          <div className="flex flex-col items-center justify-center rounded bg-black/25 px-1.5 py-1">
            <span className="text-[9px] uppercase tracking-wide opacity-75 flex items-center gap-1">
              <Crown size={10} /> Élites
            </span>
            <strong className="text-xs sm:text-sm tabular-nums text-purple-300">
              {elitesDefeated}
            </strong>
          </div>
        </div>

        {/* Elemental Damage Bars + Synergies Triggered */}
        <div className="w-full grid grid-cols-1 sm:grid-cols-5 [@media(max-height:450px)]:grid-cols-5 gap-2">
          {/* Daño por Elemento */}
          <div
            className={`sm:col-span-3 [@media(max-height:450px)]:col-span-3 rounded-lg border p-2.5 flex flex-col gap-1.5 ${subPanelClass}`}>
            <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-amber-300">
              <span className="flex items-center gap-1">
                <Flame size={11} /> Daño por Elemento
              </span>
              {eraReached && (
                <span className="text-amber-200/80">
                  Era {ERA_SPECS[eraReached].roman}
                </span>
              )}
            </div>

            <div className="space-y-1">
              {elementEntries.map((item) => {
                const widthPct =
                  maxElementDamage > 0
                    ? Math.max(
                        item.amount > 0 ? 6 : 0,
                        Math.round((item.amount / maxElementDamage) * 100),
                      )
                    : 0;
                return (
                  <div
                    key={item.key}
                    className="grid grid-cols-[54px_1fr_42px] items-center gap-1.5 text-[10px]">
                    <span
                      className="font-bold truncate"
                      style={{color: item.color}}>
                      {item.label}
                    </span>
                    <div className="h-2 rounded-sm bg-[#19140f] border border-[#54432b]/80 overflow-hidden">
                      <div
                        className="h-full rounded-sm transition-[width] duration-500 ease-out"
                        style={{
                          width: `${widthPct}%`,
                          backgroundColor: item.color,
                        }}
                      />
                    </div>
                    <span className="text-right font-bold tabular-nums text-amber-100/90">
                      {formatCompactDamage(item.amount)}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Sinergias Elementales Activadas */}
          <div
            className={`sm:col-span-2 [@media(max-height:450px)]:col-span-2 rounded-lg border p-2.5 flex flex-col justify-between gap-2 ${subPanelClass}`}>
            <div className="text-[10px] font-bold uppercase tracking-wider text-amber-300 flex items-center gap-1">
              <Sparkles size={11} /> Sinergias
            </div>

            <div className="flex flex-col items-center justify-center py-1 text-center">
              <div
                data-testid="summary-reactions-count"
                className="text-2xl sm:text-3xl font-extrabold text-amber-200 tabular-nums leading-none">
                {reactionsTriggered}
              </div>
              <div className="text-[10px] opacity-80 mt-0.5 leading-tight">
                Reacciones activadas
              </div>
            </div>

            {topReaction && topReaction.count > 0 ? (
              <div
                data-testid="summary-top-reaction"
                className="rounded-md bg-black/35 border px-2 py-1 text-center"
                style={{
                  borderColor: `${topReaction.color ?? THEME.gold}88`,
                }}>
                <div className="text-[9px] uppercase opacity-75 font-bold">
                  Reacción Destacada
                </div>
                <div
                  className="text-[11px] font-extrabold truncate"
                  style={{color: topReaction.color ?? THEME.goldLight}}>
                  {topReaction.name} ×{topReaction.count}
                </div>
              </div>
            ) : (
              <div className="rounded-md bg-black/25 border border-stone-700/60 px-2 py-1 text-center text-[10px] opacity-75">
                Combiná elementos para activar reacciones
              </div>
            )}
          </div>
        </div>

        {/* Action Buttons */}
        <div className="w-full flex flex-col sm:flex-row gap-2 pt-0.5">
          {isLevelComplete && onNextLevel && (
            <button
              ref={primaryBtnRef}
              type="button"
              autoFocus
              data-testid="next-level-button"
              onClick={() => {
                onUiClick?.();
                onNextLevel();
              }}
              className="flex-1 min-h-[46px] bg-gradient-to-b from-amber-400 to-amber-600 hover:from-amber-300 hover:to-amber-500 text-stone-950 px-4 py-2 rounded-lg font-extrabold text-sm sm:text-base flex items-center justify-center gap-2 border-2 border-amber-200 shadow-lg transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-200 active:scale-[0.98]">
              <Play size={18} />
              <span>
                Siguiente Nivel{nextLevel ? ` (Nv. ${nextLevel})` : ''}
              </span>
            </button>
          )}

          <button
            ref={isLevelComplete && onNextLevel ? undefined : primaryBtnRef}
            type="button"
            autoFocus={!(isLevelComplete && onNextLevel)}
            data-testid={
              isLevelComplete && onNextLevel
                ? 'replay-level-button'
                : 'start-button'
            }
            onClick={() => {
              onUiClick?.();
              onPlayAgain();
            }}
            className={`${
              isLevelComplete && onNextLevel
                ? 'bg-[#2a2218] hover:bg-[#3b2f21] text-amber-100 border border-[#7c643e]'
                : isDefeat
                  ? 'flex-1 bg-gradient-to-b from-amber-400 to-amber-600 hover:from-amber-300 hover:to-amber-500 text-stone-950 border-2 border-amber-200 shadow-lg'
                  : 'flex-1 bg-gradient-to-b from-emerald-400 to-emerald-600 hover:from-emerald-300 hover:to-emerald-500 text-stone-950 border-2 border-emerald-200 shadow-lg'
            } min-h-[46px] px-4 py-2 rounded-lg font-extrabold text-sm sm:text-base flex items-center justify-center gap-1.5 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-200 active:scale-[0.98]`}>
            <RotateCw size={16} />
            <span>{isDefeat ? 'Jugar de Nuevo' : 'Jugar de Nuevo'}</span>
          </button>

          <button
            type="button"
            data-testid="summary-exit-button"
            onClick={() => {
              onUiClick?.();
              onExitToStart();
            }}
            className="min-h-[46px] bg-[#1f1913] hover:bg-[#30261c] text-amber-100 px-3.5 py-2 rounded-lg font-bold text-xs sm:text-sm border border-[#7c643e] flex items-center justify-center gap-1.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 active:scale-[0.98]">
            <Home size={15} />
            <span>Volver al Inicio</span>
          </button>
        </div>
      </div>
    </MenuOverlay>
  );
};

export default MatchSummaryModal;
