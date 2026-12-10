import {
  Droplets,
  Flame,
  Heart,
  Info,
  Leaf,
  Mountain,
  Shield,
  Sparkles,
  Swords,
  X,
  Zap,
} from 'lucide-react';
import React, {useEffect, useRef, useState} from 'react';
import {ElementType, THEME} from '../constants';
import {SelectionSummary} from '../rtsTypes';

export interface SynergyGuideEntry {
  id: string;
  name: string;
  elements: [ElementType, ElementType | 'any'];
  formula: string;
  effect: string;
  color: string;
}

export const DEFAULT_SYNERGY_GUIDE: SynergyGuideEntry[] = [
  {
    id: 'vaporizacion',
    name: 'Vaporización',
    elements: ['fire', 'water'],
    formula: 'Fuego + Agua',
    effect: 'Explosión de vapor con daño extra y reducción de armadura.',
    color: '#38bdf8',
  },
  {
    id: 'sobrecarga',
    name: 'Sobrecarga',
    elements: ['fire', 'lightning'],
    formula: 'Fuego + Rayo',
    effect: 'Detonación en área que empuja y aturde brevemente.',
    color: '#fb923c',
  },
  {
    id: 'electrocucion',
    name: 'Electrocución',
    elements: ['water', 'lightning'],
    formula: 'Agua + Rayo',
    effect: 'Arco eléctrico en cadena entre enemigos cercanos.',
    color: '#fde047',
  },
  {
    id: 'incendio_vivo',
    name: 'Incendio Vivo',
    elements: ['fire', 'plant'],
    formula: 'Fuego + Planta',
    effect: 'Quemadura continua que consume al objetivo durante varios segundos.',
    color: '#f97316',
  },
  {
    id: 'raiz_cristalina',
    name: 'Raíz Cristalina',
    elements: ['water', 'plant'],
    formula: 'Agua + Planta',
    effect: 'Ralentiza al enemigo y restaura vida a aliados cercanos.',
    color: '#4ade80',
  },
  {
    id: 'resonancia_arcana',
    name: 'Resonancia Arcana',
    elements: ['arcane', 'any'],
    formula: 'Arcano + Elemento',
    effect: 'Amplifica el golpe con pulso arcano perforante en área.',
    color: '#c084fc',
  },
];

export interface UnitTooltipStats {
  title: string;
  subtitle?: string;
  hp?: number;
  maxHp?: number;
  attack?: number;
  defense?: number;
  element?: ElementType;
  elementLabel?: string;
  bonusHint?: string;
  isEnemy?: boolean;
}

export interface SynergyTooltipProps {
  /** Selected unit or building summary from HUD (optional). */
  selection?: SelectionSummary | null;
  /** Explicit unit stats override if caller doesn't pass full SelectionSummary. */
  unitStats?: UnitTooltipStats | null;
  /** Optional custom reactions list (defaults to the 6 core Elemental Reactions). */
  reactions?: SynergyGuideEntry[];
  /** Display mode: unit stats, synergy guide, or both with clean tabs/sections. */
  mode?: 'combined' | 'synergies' | 'unit';
  /** Anchor alignment so the popover hugs the edge and never covers the center canvas. */
  align?: 'left' | 'right';
  /** Vertical placement relative to trigger button. */
  placement?: 'top' | 'bottom';
  /** Trigger button label (compact on mobile). */
  triggerLabel?: string;
  /** Optional click sound callback. */
  onInteractSound?: () => void;
  /** Extra classes for the wrapper. */
  className?: string;
}

const ELEMENT_META: Record<
  ElementType,
  {label: string; color: string; advantage: string}
> = {
  fire: {
    label: 'Fuego',
    color: THEME.fire,
    advantage: '+50% vs Planta · Débil vs Agua',
  },
  water: {
    label: 'Agua',
    color: THEME.water,
    advantage: '+50% vs Fuego · Débil vs Planta',
  },
  plant: {
    label: 'Planta',
    color: THEME.plant,
    advantage: '+50% vs Agua · Débil vs Fuego',
  },
  lightning: {
    label: 'Rayo',
    color: THEME.lightning,
    advantage: 'Daño en cadena y gran sinergia con Agua/Fuego',
  },
  siege: {
    label: 'Asedio',
    color: THEME.siege,
    advantage: '+150% daño contra Edificios y Murallas',
  },
  arcane: {
    label: 'Arcano',
    color: THEME.arcane,
    advantage: '+75% vs Edificios · Activa Resonancia con cualquier elemento',
  },
  worker: {
    label: 'Constructor',
    color: THEME.worker,
    advantage: 'Recolecta recursos y construye estructuras',
  },
};

function renderElementIcon(element: ElementType | 'any', size = 12) {
  switch (element) {
    case 'fire':
      return <Flame size={size} style={{color: THEME.fire}} />;
    case 'water':
      return <Droplets size={size} style={{color: THEME.water}} />;
    case 'plant':
      return <Leaf size={size} style={{color: THEME.plant}} />;
    case 'lightning':
      return <Zap size={size} style={{color: THEME.lightning}} />;
    case 'siege':
      return <Mountain size={size} style={{color: THEME.siege}} />;
    case 'arcane':
    case 'any':
      return <Sparkles size={size} style={{color: THEME.arcane}} />;
    default:
      return <Shield size={size} style={{color: THEME.worker}} />;
  }
}

export const SynergyTooltip: React.FC<SynergyTooltipProps> = ({
  selection,
  unitStats,
  reactions = DEFAULT_SYNERGY_GUIDE,
  mode = 'combined',
  align = 'right',
  placement = 'bottom',
  triggerLabel = 'Sinergias',
  onInteractSound,
  className = '',
}) => {
  const [isPinnedOpen, setIsPinnedOpen] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const [activeTab, setActiveTab] = useState<'synergies' | 'unit'>('synergies');
  const containerRef = useRef<HTMLDivElement>(null);

  const resolvedUnit: UnitTooltipStats | null =
    unitStats ??
    (selection && selection.kind !== 'none'
      ? {
          title: selection.title,
          subtitle: selection.subtitle,
          hp: selection.hp,
          maxHp: selection.maxHp,
          attack: selection.attack,
          defense: selection.defense,
          element: selection.element,
          elementLabel: selection.elementLabel,
          bonusHint: selection.bonusHint,
          isEnemy: selection.isEnemy,
        }
      : null);

  const hasUnitStats =
    resolvedUnit !== null &&
    (typeof resolvedUnit.hp === 'number' ||
      typeof resolvedUnit.attack === 'number' ||
      typeof resolvedUnit.defense === 'number' ||
      resolvedUnit.element !== undefined);

  const isOpen = isPinnedOpen || isHovered;

  // Close on outside click or Escape key
  useEffect(() => {
    if (!isPinnedOpen) return;

    const handlePointerDown = (e: PointerEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setIsPinnedOpen(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsPinnedOpen(false);
      }
    };

    window.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isPinnedOpen]);

  // If mode is 'unit' or no unit stats exist, keep activeTab consistent
  const effectiveTab: 'synergies' | 'unit' =
    mode === 'synergies'
      ? 'synergies'
      : mode === 'unit'
        ? 'unit'
        : hasUnitStats
          ? activeTab
          : 'synergies';

  const positionClass =
    placement === 'top' ? 'bottom-full mb-1.5' : 'top-full mt-1.5';
  const alignClass = align === 'left' ? 'left-0' : 'right-0';

  const elementMeta = resolvedUnit?.element
    ? ELEMENT_META[resolvedUnit.element]
    : null;

  return (
    <div
      ref={containerRef}
      className={`relative inline-flex ${className}`}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}>
      <button
        type="button"
        data-testid="synergy-tooltip-trigger"
        aria-expanded={isOpen}
        aria-haspopup="dialog"
        aria-label="Guía de Sinergias Elementales e información de unidad"
        onClick={() => {
          setIsPinnedOpen((prev) => !prev);
          onInteractSound?.();
        }}
        className={`inline-flex items-center gap-1 px-2 py-1 rounded border text-[10px] sm:text-xs font-bold whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 active:scale-95 ${
          isOpen
            ? 'bg-amber-500 text-stone-950 border-amber-200 shadow-md'
            : 'bg-[#282017] hover:bg-[#382d20] border-[#7c643e] text-amber-100'
        }`}>
        <Sparkles size={12} className="shrink-0" />
        <span className="max-[460px]:hidden">{triggerLabel}</span>
        <Info size={11} className="sm:hidden opacity-85 shrink-0" />
      </button>

      {isOpen && (
        <div
          role="dialog"
          aria-label="Panel de Sinergias Elementales"
          data-testid="synergy-tooltip-popover"
          className={`absolute ${positionClass} ${alignClass} z-30 w-[272px] sm:w-[310px] max-w-[calc(100vw-16px)] max-h-[min(70dvh,380px)] [@media(max-height:450px)]:max-h-[min(212px,calc(100dvh-176px))] overflow-y-auto rts-scroll rounded-xl bg-[#19140f]/95 border-2 border-[#c99b49] shadow-2xl p-2.5 text-amber-50 backdrop-blur-sm`}>
          {/* Header */}
          <div className="flex items-center justify-between gap-2 pb-1.5 mb-2 border-b border-[#54432b]">
            <div className="flex items-center gap-1.5 min-w-0">
              <Sparkles size={14} className="text-amber-300 shrink-0" />
              <span
                className="text-xs font-bold text-amber-300 truncate tracking-wide"
                style={{fontFamily: '"Silkscreen", monospace'}}>
                {effectiveTab === 'unit'
                  ? 'FICHA TÁCTICA'
                  : 'SINERGIAS ELEMENTALES'}
              </span>
            </div>

            <button
              type="button"
              aria-label="Cerrar panel de sinergias"
              onClick={() => {
                setIsPinnedOpen(false);
                setIsHovered(false);
                onInteractSound?.();
              }}
              className="p-0.5 rounded text-amber-200/80 hover:text-amber-100 hover:bg-[#2c2319] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-amber-300">
              <X size={14} />
            </button>
          </div>

          {/* Optional switcher when combined & a unit is selected */}
          {mode === 'combined' && hasUnitStats && (
            <div className="grid grid-cols-2 gap-1 mb-2">
              <button
                type="button"
                onClick={() => {
                  setActiveTab('unit');
                  setIsPinnedOpen(true);
                  onInteractSound?.();
                }}
                className={`px-2 py-1 rounded border text-[10px] font-bold transition-colors ${
                  effectiveTab === 'unit'
                    ? 'bg-amber-500 text-stone-950 border-amber-200'
                    : 'bg-[#241d15] text-amber-100 border-[#5d4a30] hover:bg-[#32281c]'
                }`}>
                Unidad Seleccionada
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveTab('synergies');
                  setIsPinnedOpen(true);
                  onInteractSound?.();
                }}
                className={`px-2 py-1 rounded border text-[10px] font-bold transition-colors ${
                  effectiveTab === 'synergies'
                    ? 'bg-amber-500 text-stone-950 border-amber-200'
                    : 'bg-[#241d15] text-amber-100 border-[#5d4a30] hover:bg-[#32281c]'
                }`}>
                6 Reacciones
              </button>
            </div>
          )}

          {/* Selected Unit Tactical Card */}
          {effectiveTab === 'unit' && resolvedUnit && (
            <div className="space-y-2 text-xs">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-bold text-amber-200 truncate">
                    {resolvedUnit.title}
                  </div>
                  {resolvedUnit.subtitle && (
                    <div className="text-[10px] text-amber-100/75 truncate">
                      {resolvedUnit.subtitle}
                    </div>
                  )}
                </div>
                {resolvedUnit.element && elementMeta && (
                  <span
                    className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-[#241c14] border text-[10px] font-bold shrink-0"
                    style={{
                      borderColor: `${elementMeta.color}88`,
                      color: elementMeta.color,
                    }}>
                    {renderElementIcon(resolvedUnit.element, 11)}
                    {resolvedUnit.elementLabel ?? elementMeta.label}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-3 gap-1.5">
                {typeof resolvedUnit.hp === 'number' && (
                  <div className="rounded bg-[#241d15] border border-[#54432b] px-2 py-1 flex flex-col items-center">
                    <span className="text-[9px] text-emerald-300/80 flex items-center gap-0.5 uppercase font-bold">
                      <Heart size={10} /> HP
                    </span>
                    <span className="text-xs font-bold text-emerald-200 tabular-nums">
                      {Math.round(resolvedUnit.hp)}
                      {typeof resolvedUnit.maxHp === 'number'
                        ? `/${Math.round(resolvedUnit.maxHp)}`
                        : ''}
                    </span>
                  </div>
                )}

                {typeof resolvedUnit.attack === 'number' && (
                  <div className="rounded bg-[#241d15] border border-[#54432b] px-2 py-1 flex flex-col items-center">
                    <span className="text-[9px] text-orange-300/80 flex items-center gap-0.5 uppercase font-bold">
                      <Swords size={10} /> ATQ
                    </span>
                    <span className="text-xs font-bold text-orange-200 tabular-nums">
                      {resolvedUnit.attack}
                    </span>
                  </div>
                )}

                {typeof resolvedUnit.defense === 'number' && (
                  <div className="rounded bg-[#241d15] border border-[#54432b] px-2 py-1 flex flex-col items-center">
                    <span className="text-[9px] text-sky-300/80 flex items-center gap-0.5 uppercase font-bold">
                      <Shield size={10} /> DEF
                    </span>
                    <span className="text-xs font-bold text-sky-200 tabular-nums">
                      {resolvedUnit.defense}
                    </span>
                  </div>
                )}
              </div>

              {(resolvedUnit.bonusHint || elementMeta?.advantage) && (
                <div className="rounded-lg bg-[#251e16] border border-[#6e5838] px-2 py-1.5 text-[11px] text-amber-100/90 leading-snug">
                  <span className="font-bold text-amber-300">
                    Ventaja elemental:{' '}
                  </span>
                  {resolvedUnit.bonusHint ?? elementMeta?.advantage}
                </div>
              )}
            </div>
          )}

          {/* 6 Elemental Reactions Guide */}
          {effectiveTab === 'synergies' && (
            <div className="space-y-1.5">
              <p className="text-[10px] text-amber-200/80 leading-snug">
                Combiná dos elementos distintos sobre un mismo enemigo para
                detonar una reacción táctica:
              </p>

              <ul className="space-y-1.5">
                {reactions.map((rx) => (
                  <li
                    key={rx.id}
                    className="rounded-lg bg-[#241d15] border border-[#54432b] px-2 py-1.5">
                    <div className="flex items-center justify-between gap-1.5">
                      <div className="flex items-center gap-1 min-w-0">
                        {renderElementIcon(rx.elements[0], 12)}
                        <span className="text-[9px] text-amber-300/70">+</span>
                        {renderElementIcon(rx.elements[1], 12)}
                        <span
                          className="text-[11px] font-bold truncate"
                          style={{color: rx.color}}>
                          {rx.name}
                        </span>
                      </div>
                      <span className="text-[9px] font-semibold text-amber-200/75 whitespace-nowrap">
                        {rx.formula}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[10px] text-amber-100/85 leading-tight">
                      {rx.effect}
                    </p>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default SynergyTooltip;
