import {
  Check,
  Heart,
  Minus,
  Plus,
  RotateCcw,
  Sparkles,
  Swords,
  X,
  Zap,
} from 'lucide-react';
import React from 'react';
import {HeroId, THEME, UNIT_SPECS} from '../constants';
import {
  computeHeroStats,
  DEFAULT_HERO_BUILD,
  getHeroBuildPointsUsed,
  HERO_BUILD_PRESETS,
  HERO_STAT_MAX_PER_ATTR,
  HERO_STAT_META,
  HERO_STAT_POINT_BUDGET,
  sanitizeHeroBuild,
  type HeroBuildConfig,
  type HeroStatKey,
} from '../systems/heroCustomization';
import {MenuOverlay, useAutoFocus} from '../utils/helper';

export interface HeroConfigModalProps {
  isOpen: boolean;
  heroKind: HeroId;
  build: HeroBuildConfig;
  onChange: (next: HeroBuildConfig) => void;
  onClose: () => void;
  onUiClick?: () => void;
}

function isSameBuild(a: HeroBuildConfig, b: HeroBuildConfig): boolean {
  return (
    a.fuerza === b.fuerza &&
    a.velocidad === b.velocidad &&
    a.vitalidad === b.vitalidad &&
    a.maestria === b.maestria
  );
}

function renderStatIcon(key: HeroStatKey, color: string) {
  const props = {size: 13, className: 'shrink-0', style: {color}};
  switch (key) {
    case 'fuerza':
      return <Swords {...props} />;
    case 'velocidad':
      return <Zap {...props} />;
    case 'vitalidad':
      return <Heart {...props} />;
    case 'maestria':
    default:
      return <Sparkles {...props} />;
  }
}

export const HeroConfigModal: React.FC<HeroConfigModalProps> = ({
  isOpen,
  heroKind,
  build,
  onChange,
  onClose,
  onUiClick,
}) => {
  const doneBtnRef = useAutoFocus<HTMLButtonElement>(isOpen);

  if (!isOpen) return null;

  const spec = UNIT_SPECS[heroKind];
  const elementColor =
    spec.element === 'fire'
      ? THEME.fire
      : spec.element === 'water'
        ? THEME.water
        : spec.element === 'plant'
          ? THEME.plant
          : spec.element === 'lightning'
            ? THEME.lightning
            : THEME.gold;

  const safeBuild = sanitizeHeroBuild(build);
  const pointsUsed = getHeroBuildPointsUsed(safeBuild);
  const pointsRemaining = Math.max(0, HERO_STAT_POINT_BUDGET - pointsUsed);
  const computed = computeHeroStats(heroKind, safeBuild);

  const adjustStat = (key: HeroStatKey, delta: -1 | 1) => {
    const current = safeBuild[key];
    if (delta === -1 && current <= 0) return;
    if (
      delta === 1 &&
      (current >= HERO_STAT_MAX_PER_ATTR || pointsRemaining <= 0)
    ) {
      return;
    }
    onUiClick?.();
    onChange(
      sanitizeHeroBuild({
        ...safeBuild,
        [key]: current + delta,
      }),
    );
  };

  const statChips = [
    {
      label: 'PV',
      value: Math.round(computed.maxHp),
      delta: Math.round(computed.maxHp) - spec.hp,
      colorClass: 'text-emerald-200',
    },
    {
      label: 'ATQ',
      value: Math.round(computed.attack),
      delta: Math.round(computed.attack) - spec.attack,
      colorClass: 'text-orange-200',
    },
    {
      label: 'DEF',
      value: Math.round(computed.defense),
      delta: Math.round(computed.defense) - spec.defense,
      colorClass: 'text-sky-200',
    },
    {
      label: 'VEL',
      value: Math.round(computed.speed),
      delta: Math.round(computed.speed) - Math.round(spec.speed),
      colorClass: 'text-yellow-200',
    },
    {
      label: 'ALC',
      value: Math.round(computed.range),
      delta: Math.round(computed.range) - Math.round(spec.range),
      colorClass: 'text-purple-200',
    },
  ];

  return (
    <MenuOverlay tone="neutral" zIndex={50}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="hero-config-title"
        data-testid="hero-config-modal"
        className="w-full max-w-lg max-h-[calc(100dvh-16px)] overflow-y-auto rts-scroll flex flex-col bg-[#19140f] border-2 border-[#c99b49] rounded-xl p-4 sm:p-5 [@media(max-height:450px)]:p-2.5 gap-2.5 [@media(max-height:450px)]:gap-1.5 shadow-2xl text-amber-50">
        {/* Header: Hero Portrait + Name + Points Badge + Close */}
        <div className="flex items-center justify-between gap-2 pb-2 [@media(max-height:450px)]:pb-1.5 border-b border-[#54432b]">
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className="w-11 h-11 [@media(max-height:450px)]:w-9 [@media(max-height:450px)]:h-9 rounded-lg bg-[#282118] border-2 flex items-center justify-center shrink-0 shadow-inner"
              style={{borderColor: elementColor}}>
              <img
                src={`./assets/images/hero_${heroKind}.png`}
                alt={spec.name}
                className="w-9 h-9 [@media(max-height:450px)]:w-7 [@media(max-height:450px)]:h-7 object-contain drop-shadow"
              />
            </div>
            <div className="min-w-0">
              <h2
                id="hero-config-title"
                className="text-base sm:text-lg [@media(max-height:450px)]:text-sm font-bold text-amber-300 leading-tight truncate"
                style={{fontFamily: '"Silkscreen", monospace'}}>
                {spec.name.toUpperCase()}
              </h2>
              <p className="text-[11px] [@media(max-height:450px)]:text-[10px] text-amber-200/80 font-semibold truncate">
                {spec.role}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <span
              data-testid="hero-points-remaining"
              className={`px-2 py-1 rounded-full border text-[10px] sm:text-xs font-extrabold tabular-nums whitespace-nowrap ${
                pointsRemaining > 0
                  ? 'bg-amber-950/90 border-amber-400 text-amber-200'
                  : 'bg-emerald-950/80 border-emerald-400/80 text-emerald-200'
              }`}>
              Puntos: {pointsRemaining}/{HERO_STAT_POINT_BUDGET}
            </span>
            <button
              type="button"
              aria-label="Cerrar configuración de héroe"
              onClick={() => {
                onUiClick?.();
                onClose();
              }}
              className="w-7 h-7 rounded-md bg-[#2a2218] hover:bg-[#3b2f21] border border-[#7c643e] text-amber-200 flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 active:scale-95">
              <X size={15} />
            </button>
          </div>
        </div>

        {/* Live Calculated Stats Strip */}
        <div
          data-testid="hero-live-stats"
          className="grid grid-cols-5 gap-1 bg-[#120e0a] border border-[#54432b] rounded-lg p-1.5 [@media(max-height:450px)]:p-1">
          {statChips.map((chip) => (
            <div
              key={chip.label}
              className="flex flex-col items-center justify-center rounded bg-[#1f1912] border border-[#433522] px-1 py-1 [@media(max-height:450px)]:py-0.5">
              <span className="text-[9px] uppercase font-bold tracking-wider text-amber-200/70 leading-none">
                {chip.label}
              </span>
              <span
                className={`text-xs sm:text-sm [@media(max-height:450px)]:text-xs font-extrabold tabular-nums leading-tight mt-0.5 ${chip.colorClass}`}>
                {chip.value}
              </span>
              <span
                className={`text-[9px] font-bold tabular-nums leading-none ${
                  chip.delta > 0 ? 'text-emerald-400' : 'text-stone-500'
                }`}>
                {chip.delta > 0 ? `+${chip.delta}` : 'base'}
              </span>
            </div>
          ))}
        </div>

        {/* 4 Attribute Rows (2x2 on short landscape viewports for zero scroll) */}
        <div className="grid grid-cols-1 [@media(max-height:450px)]:grid-cols-2 gap-1.5">
          {HERO_STAT_META.map((stat) => {
            const val = safeBuild[stat.key];
            const canDec = val > 0;
            const canInc = val < HERO_STAT_MAX_PER_ATTR && pointsRemaining > 0;

            return (
              <div
                key={stat.key}
                className="rounded-lg bg-[#221b13] border border-[#5d4a30] px-2.5 py-2 [@media(max-height:450px)]:px-2 [@media(max-height:450px)]:py-1 flex flex-col gap-1 [@media(max-height:450px)]:gap-0.5">
                <div className="flex items-center justify-between gap-1.5 [@media(max-height:450px)]:flex-col [@media(max-height:450px)]:items-start [@media(max-height:450px)]:gap-0">
                  <div className="flex items-center justify-between gap-1.5 shrink-0 [@media(max-height:450px)]:w-full">
                    <div className="flex items-center gap-1.5 shrink-0">
                      {renderStatIcon(stat.key, stat.color)}
                      <span className="text-xs font-bold text-amber-100 whitespace-nowrap">
                        {stat.label}
                      </span>
                    </div>
                    <span
                      className="text-[10px] font-extrabold tabular-nums shrink-0"
                      style={{color: stat.color}}>
                      {val}/{HERO_STAT_MAX_PER_ATTR}
                    </span>
                  </div>
                  <span
                    className="text-[10px] [@media(max-height:450px)]:text-[9px] leading-tight text-amber-200/75 truncate max-w-full [@media(max-height:450px)]:w-full"
                    title={stat.description}>
                    {stat.description}
                  </span>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    data-testid={`hero-stat-${stat.key}-dec`}
                    aria-label={`Restar ${stat.label}`}
                    disabled={!canDec}
                    onClick={() => adjustStat(stat.key, -1)}
                    className="w-7 h-7 [@media(max-height:450px)]:w-6 [@media(max-height:450px)]:h-6 rounded border border-[#7c643e] bg-[#2e2418] hover:bg-[#3f3120] disabled:opacity-35 disabled:cursor-not-allowed text-amber-100 flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 active:scale-95 shrink-0">
                    <Minus size={13} />
                  </button>

                  {/* 5 Pip Segments */}
                  <div className="flex-1 grid grid-cols-5 gap-1">
                    {Array.from({length: HERO_STAT_MAX_PER_ATTR}).map(
                      (_, idx) => {
                        const filled = idx < val;
                        return (
                          <div
                            key={idx}
                            className="h-2.5 [@media(max-height:450px)]:h-2 rounded-sm border transition-colors"
                            style={{
                              backgroundColor: filled ? stat.color : '#14100c',
                              borderColor: filled ? '#fde68a88' : '#4a3b26',
                              boxShadow: filled
                                ? `0 0 6px ${stat.color}55`
                                : undefined,
                            }}
                          />
                        );
                      },
                    )}
                  </div>

                  <button
                    type="button"
                    data-testid={`hero-stat-${stat.key}-inc`}
                    aria-label={`Sumar ${stat.label}`}
                    disabled={!canInc}
                    onClick={() => adjustStat(stat.key, 1)}
                    className="w-7 h-7 [@media(max-height:450px)]:w-6 [@media(max-height:450px)]:h-6 rounded border border-amber-400/80 bg-[#3a2c1b] hover:bg-[#4e3b24] disabled:opacity-35 disabled:cursor-not-allowed text-amber-100 flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 active:scale-95 shrink-0">
                    <Plus size={13} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* 1-Click Presets */}
        <div className="flex flex-wrap items-center gap-1">
          <span className="text-[10px] font-bold uppercase tracking-wider text-amber-300/85 mr-1">
            Perfiles:
          </span>
          {HERO_BUILD_PRESETS.map((preset) => {
            const active = isSameBuild(safeBuild, preset.build);
            return (
              <button
                key={preset.id}
                type="button"
                data-testid={`hero-preset-${preset.id}`}
                onClick={() => {
                  onUiClick?.();
                  onChange({...preset.build});
                }}
                className={`px-2 py-1 rounded border text-[10px] sm:text-[11px] font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 active:scale-95 ${
                  active
                    ? 'bg-amber-500 text-stone-950 border-amber-200'
                    : 'bg-[#261f16] hover:bg-[#352b1e] text-amber-100 border-[#6e5838]'
                }`}>
                {preset.label}
              </button>
            );
          })}
        </div>

        {/* Footer Actions: Reset + Listo */}
        <div className="grid grid-cols-3 gap-2 pt-0.5">
          <button
            type="button"
            data-testid="hero-config-reset"
            onClick={() => {
              onUiClick?.();
              onChange({...DEFAULT_HERO_BUILD});
            }}
            className="min-h-[42px] [@media(max-height:450px)]:min-h-[36px] bg-[#2a2218] hover:bg-[#3b2f21] text-amber-100 px-3 py-1.5 rounded-lg font-bold text-xs sm:text-sm border border-[#7c643e] flex items-center justify-center gap-1.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 active:scale-[0.98]">
            <RotateCcw size={14} />
            <span>Reset</span>
          </button>

          <button
            ref={doneBtnRef}
            type="button"
            autoFocus
            data-testid="hero-config-done"
            onClick={() => {
              onUiClick?.();
              onClose();
            }}
            className="col-span-2 min-h-[42px] [@media(max-height:450px)]:min-h-[36px] bg-gradient-to-b from-amber-400 to-amber-600 hover:from-amber-300 hover:to-amber-500 text-stone-950 px-4 py-1.5 rounded-lg font-extrabold text-sm sm:text-base border-2 border-amber-200 shadow-lg flex items-center justify-center gap-1.5 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-200 active:scale-[0.98]">
            <Check size={17} />
            <span>Listo</span>
          </button>
        </div>
      </div>
    </MenuOverlay>
  );
};

export default HeroConfigModal;
