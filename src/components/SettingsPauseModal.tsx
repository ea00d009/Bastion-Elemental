import {
  Eye,
  HelpCircle,
  Keyboard,
  Music,
  Play,
  RotateCw,
  Shield,
  SlidersHorizontal,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import React from 'react';
import {MenuOverlay, useAutoFocus} from '../utils/helper';

export interface KeyboardShortcutBadge {
  key: string;
  label: string;
}

export const DEFAULT_PAUSE_SHORTCUTS: KeyboardShortcutBadge[] = [
  {key: 'Espacio', label: 'Pausa'},
  {key: 'V', label: '1x / 2x'},
  {key: 'Q', label: 'Héroe'},
  {key: 'F3', label: 'FPS / Debug'},
  {key: 'Esc', label: 'Menú'},
];

export interface SettingsPauseModalProps {
  /** Whether the modal is currently visible. */
  isOpen: boolean;
  /** Disable autoFocus when a higher modal (e.g. How To Play) sits above it. */
  suspendFocus?: boolean;
  /** Master audio volume (0..1). */
  masterVolume: number;
  /** Background music volume (0..1). */
  musicVolume: number;
  /** SFX volume (0..1). */
  sfxVolume: number;
  /** Whether SFX are muted. */
  isSfxMuted: boolean;
  /** Whether background music is muted. */
  isMusicMuted: boolean;
  /** Accessibility: reduce screen shake & hit-stop effects. */
  reduceMotion: boolean;
  /** Accessibility: reduce particle density. */
  reduceParticles: boolean;
  /** Optional Assist mode toggle (preserved from classic pause menu). */
  assistOn?: boolean;
  /** Optional keyboard shortcuts override. */
  shortcuts?: KeyboardShortcutBadge[];
  onMasterVolumeChange: (volume: number) => void;
  onMusicVolumeChange: (volume: number) => void;
  onSfxVolumeChange: (volume: number) => void;
  onToggleSfxMute: () => void;
  onToggleMusicMute: () => void;
  onToggleReduceMotion: () => void;
  onToggleReduceParticles: () => void;
  onToggleAssist?: () => void;
  onResume: () => void;
  onRestart: () => void;
  onHowToPlay: () => void;
  onExitToStart: () => void;
  /** Optional sound callback on UI interactions. */
  onUiClick?: () => void;
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, Number.isFinite(v) ? v : 0));
}

export const SettingsPauseModal: React.FC<SettingsPauseModalProps> = ({
  isOpen,
  suspendFocus = false,
  masterVolume,
  musicVolume,
  sfxVolume,
  isSfxMuted,
  isMusicMuted,
  reduceMotion,
  reduceParticles,
  assistOn,
  shortcuts = DEFAULT_PAUSE_SHORTCUTS,
  onMasterVolumeChange,
  onMusicVolumeChange,
  onSfxVolumeChange,
  onToggleSfxMute,
  onToggleMusicMute,
  onToggleReduceMotion,
  onToggleReduceParticles,
  onToggleAssist,
  onResume,
  onRestart,
  onHowToPlay,
  onExitToStart,
  onUiClick,
}) => {
  const resumeBtnRef = useAutoFocus<HTMLButtonElement>(isOpen && !suspendFocus);

  if (!isOpen) return null;

  const masterPct = Math.round(clamp01(masterVolume) * 100);
  const musicPct = Math.round(clamp01(musicVolume) * 100);
  const sfxPct = Math.round(clamp01(sfxVolume) * 100);

  return (
    <MenuOverlay tone="neutral" zIndex={40}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="settings-pause-title"
        data-testid="settings-pause-modal"
        className="w-full max-w-md max-h-[calc(100dvh-16px)] overflow-y-auto rts-scroll flex flex-col items-center bg-[#1c1712] border-2 border-[#c99b49] rounded-xl p-4 sm:p-5 [@media(max-height:450px)]:p-3 gap-3 [@media(max-height:450px)]:gap-2 shadow-2xl text-amber-50">
        {/* Title */}
        <div className="w-full flex items-center justify-between gap-2">
          <div className="w-7" aria-hidden="true" />
          <h2
            id="settings-pause-title"
            className="text-xl sm:text-2xl [@media(max-height:450px)]:text-lg leading-tight font-bold text-amber-300 text-center tracking-wide"
            style={{fontFamily: '"Silkscreen", monospace'}}>
            MENÚ DE BATALLA
          </h2>
          <button
            type="button"
            aria-label="Cerrar menú"
            onClick={() => {
              onUiClick?.();
              onResume();
            }}
            className="w-7 h-7 rounded-md bg-[#2a2218] hover:bg-[#3b2f21] border border-[#7c643e] text-amber-200 flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 active:scale-95">
            <X size={15} />
          </button>
        </div>

        {/* Full-width Primary Resume CTA */}
        <button
          ref={resumeBtnRef}
          type="button"
          autoFocus={!suspendFocus}
          data-testid="pause-resume-button"
          onClick={() => {
            onUiClick?.();
            onResume();
          }}
          className="w-full min-h-[46px] [@media(max-height:450px)]:min-h-[40px] bg-gradient-to-b from-emerald-400 to-emerald-600 hover:from-emerald-300 hover:to-emerald-500 text-stone-950 px-4 py-2 rounded-lg font-extrabold text-sm sm:text-base transition-all flex items-center justify-center gap-2 border-2 border-emerald-200 shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-200 active:scale-[0.98]">
          <Play size={18} />
          Reanudar Batalla
        </button>

        {/* Audio Section */}
        <section
          aria-label="Ajustes de audio"
          className="w-full bg-[#14110d] border border-[#54432b] rounded-lg p-2.5 [@media(max-height:450px)]:p-2 flex flex-col gap-2">
          <div className="flex items-center justify-between text-[11px] font-bold text-amber-300 uppercase tracking-wider">
            <span className="flex items-center gap-1.5">
              <SlidersHorizontal size={12} /> Audio
            </span>
            <span className="text-[10px] text-amber-200/70 font-semibold normal-case">
              {isSfxMuted && isMusicMuted ? 'Silenciado' : 'Activo'}
            </span>
          </div>

          {/* Sliders */}
          <div className="grid grid-cols-1 [@media(max-height:450px)]:grid-cols-3 gap-2">
            <label className="flex flex-col gap-1">
              <div className="flex items-center justify-between text-[11px] text-amber-100">
                <span className="font-semibold">Volumen Maestro</span>
                <span className="font-bold tabular-nums text-amber-300">
                  {masterPct}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                step={1}
                value={masterPct}
                aria-label="Volumen Maestro"
                data-testid="master-volume-slider"
                onChange={(e) =>
                  onMasterVolumeChange(clamp01(Number(e.target.value) / 100))
                }
                className="w-full h-2 rounded-lg appearance-none cursor-pointer bg-[#2a2218] accent-amber-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
              />
            </label>

            <label className="flex flex-col gap-1">
              <div className="flex items-center justify-between text-[11px] text-amber-100">
                <span className="font-semibold">Volumen de Música</span>
                <span
                  data-testid="settings-music-volume-value"
                  className="font-bold tabular-nums text-amber-300">
                  {musicPct}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                step={1}
                value={musicPct}
                aria-label="Volumen de Música"
                data-testid="settings-music-volume"
                onChange={(e) =>
                  onMusicVolumeChange(clamp01(Number(e.target.value) / 100))
                }
                className={`w-full h-2 rounded-lg appearance-none cursor-pointer bg-[#2a2218] accent-amber-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 ${
                  isMusicMuted ? 'opacity-55' : ''
                }`}
              />
            </label>

            <label className="flex flex-col gap-1">
              <div className="flex items-center justify-between text-[11px] text-amber-100">
                <span className="font-semibold">Volumen SFX</span>
                <span className="font-bold tabular-nums text-amber-300">
                  {sfxPct}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                step={1}
                value={sfxPct}
                disabled={isSfxMuted}
                aria-label="Volumen de efectos de sonido"
                data-testid="sfx-volume-slider"
                onChange={(e) =>
                  onSfxVolumeChange(clamp01(Number(e.target.value) / 100))
                }
                className="w-full h-2 rounded-lg appearance-none cursor-pointer bg-[#2a2218] accent-amber-400 disabled:opacity-45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
              />
            </label>
          </div>

          {/* Mute toggles (+ optional Assist) */}
          <div
            className={`grid gap-1.5 ${
              onToggleAssist ? 'grid-cols-3' : 'grid-cols-2'
            }`}>
            <button
              type="button"
              data-testid="pause-sfx-toggle"
              aria-pressed={!isSfxMuted}
              onClick={() => {
                onToggleSfxMute();
              }}
              className={`min-h-[38px] px-2 py-1.5 rounded-lg font-bold text-[11px] sm:text-xs border flex items-center justify-center gap-1 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 active:scale-[0.98] ${
                isSfxMuted
                  ? 'bg-[#191511] border-stone-700 text-stone-400 hover:bg-[#241e18]'
                  : 'bg-[#2a2218] hover:bg-[#3b2f21] border-[#7c643e] text-amber-100'
              }`}>
              {isSfxMuted ? <VolumeX size={14} /> : <Volume2 size={14} />}
              <span>SFX: {isSfxMuted ? 'Off' : 'On'}</span>
            </button>

            <button
              type="button"
              data-testid="pause-music-toggle"
              aria-pressed={!isMusicMuted}
              onClick={() => {
                onUiClick?.();
                onToggleMusicMute();
              }}
              className={`min-h-[38px] px-2 py-1.5 rounded-lg font-bold text-[11px] sm:text-xs border flex items-center justify-center gap-1 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 active:scale-[0.98] ${
                isMusicMuted
                  ? 'bg-[#191511] border-stone-700 text-stone-400 hover:bg-[#241e18]'
                  : 'bg-[#2a2218] hover:bg-[#3b2f21] border-[#7c643e] text-amber-100'
              }`}>
              {isMusicMuted ? <VolumeX size={14} /> : <Music size={14} />}
              <span>Música: {isMusicMuted ? 'Off' : 'On'}</span>
            </button>

            {onToggleAssist && (
              <button
                type="button"
                data-testid="pause-assist-toggle"
                aria-pressed={Boolean(assistOn)}
                onClick={() => {
                  onUiClick?.();
                  onToggleAssist();
                }}
                className={`min-h-[38px] px-2 py-1.5 rounded-lg font-bold text-[11px] sm:text-xs border flex items-center justify-center gap-1 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-300 active:scale-[0.98] ${
                  assistOn
                    ? 'bg-sky-900/80 border-sky-400 text-sky-100'
                    : 'bg-[#2a2218] hover:bg-[#3b2f21] border-[#7c643e] text-amber-100'
                }`}>
                <Shield size={14} />
                <span>Assist: {assistOn ? 'On' : 'Off'}</span>
              </button>
            )}
          </div>
        </section>

        {/* Accessibility Section */}
        <section
          aria-label="Accesibilidad"
          className="w-full bg-[#14110d] border border-[#54432b] rounded-lg p-2.5 [@media(max-height:450px)]:p-2 flex flex-col gap-1.5">
          <div className="flex items-center gap-1.5 text-[11px] font-bold text-amber-300 uppercase tracking-wider">
            <Eye size={12} /> Accesibilidad
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 [@media(max-height:450px)]:grid-cols-2 gap-1.5">
            <button
              type="button"
              role="switch"
              aria-checked={reduceMotion}
              data-testid="toggle-reduce-motion"
              onClick={() => {
                onUiClick?.();
                onToggleReduceMotion();
              }}
              className={`min-h-[40px] px-2.5 py-1.5 rounded-lg border text-left transition-colors flex items-center justify-between gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 active:scale-[0.98] ${
                reduceMotion
                  ? 'bg-emerald-950/80 border-emerald-400 text-emerald-100'
                  : 'bg-[#241d15] hover:bg-[#32281c] border-[#6e5838] text-amber-100'
              }`}>
              <span className="text-[11px] font-bold leading-tight">
                Reducir Screen Shake / Hit-Stop
              </span>
              <span
                className={`px-1.5 py-0.5 rounded text-[9px] font-extrabold uppercase shrink-0 ${
                  reduceMotion
                    ? 'bg-emerald-400 text-stone-950'
                    : 'bg-stone-800 text-stone-300'
                }`}>
                {reduceMotion ? 'ON' : 'OFF'}
              </span>
            </button>

            <button
              type="button"
              role="switch"
              aria-checked={reduceParticles}
              data-testid="toggle-reduce-particles"
              onClick={() => {
                onUiClick?.();
                onToggleReduceParticles();
              }}
              className={`min-h-[40px] px-2.5 py-1.5 rounded-lg border text-left transition-colors flex items-center justify-between gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 active:scale-[0.98] ${
                reduceParticles
                  ? 'bg-emerald-950/80 border-emerald-400 text-emerald-100'
                  : 'bg-[#241d15] hover:bg-[#32281c] border-[#6e5838] text-amber-100'
              }`}>
              <span className="text-[11px] font-bold leading-tight flex items-center gap-1">
                <Sparkles size={11} className="shrink-0 opacity-80" />
                Reducir Partículas
              </span>
              <span
                className={`px-1.5 py-0.5 rounded text-[9px] font-extrabold uppercase shrink-0 ${
                  reduceParticles
                    ? 'bg-emerald-400 text-stone-950'
                    : 'bg-stone-800 text-stone-300'
                }`}>
                {reduceParticles ? 'ON' : 'OFF'}
              </span>
            </button>
          </div>
        </section>

        {/* Compact Keyboard Shortcuts Strip */}
        <section
          aria-label="Atajos de teclado"
          className="w-full bg-[#14110d] border border-[#54432b] rounded-lg px-2.5 py-1.5 flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1">
          <span className="text-[10px] font-bold text-amber-300/90 uppercase flex items-center gap-1">
            <Keyboard size={11} /> Atajos:
          </span>
          {shortcuts.map((sc) => (
            <span
              key={sc.key}
              className="inline-flex items-center gap-1 text-[10px] text-amber-100/90">
              <kbd className="px-1.5 py-0.5 rounded bg-[#282118] border border-[#7c643e] text-amber-200 font-mono text-[9px] font-bold shadow-sm">
                {sc.key}
              </kbd>
              <span>{sc.label}</span>
            </span>
          ))}
        </section>

        {/* Secondary Actions Grid */}
        <div className="w-full grid grid-cols-3 gap-1.5">
          <button
            type="button"
            data-testid="pause-restart-button"
            onClick={() => {
              onUiClick?.();
              onRestart();
            }}
            className="min-h-[42px] bg-[#2a2218] hover:bg-[#3b2f21] text-amber-100 px-2 py-1.5 rounded-lg font-bold text-xs border border-[#7c643e] flex items-center justify-center gap-1 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 active:scale-[0.98]">
            <RotateCw size={14} />
            <span>Reiniciar</span>
          </button>

          <button
            type="button"
            data-testid="pause-howtoplay-button"
            onClick={() => {
              onUiClick?.();
              onHowToPlay();
            }}
            className="min-h-[42px] bg-[#2a2218] hover:bg-[#3b2f21] text-amber-100 px-2 py-1.5 rounded-lg font-bold text-xs border border-[#7c643e] flex items-center justify-center gap-1 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 active:scale-[0.98]">
            <HelpCircle size={14} />
            <span>Cómo Jugar</span>
          </button>

          <button
            type="button"
            data-testid="pause-exit-button"
            onClick={() => {
              onUiClick?.();
              onExitToStart();
            }}
            className="min-h-[42px] bg-rose-950/80 hover:bg-rose-900 text-rose-100 px-2 py-1.5 rounded-lg font-bold text-xs border border-rose-500/60 flex items-center justify-center gap-1 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-300 active:scale-[0.98]">
            <X size={14} />
            <span>Salir al Inicio</span>
          </button>
        </div>

        <div className="w-full text-center text-[11px] [@media(max-height:450px)]:text-[10px] text-amber-200/75 tracking-wide pt-1 border-t border-[#54432b]/70">
          Desarrollado por{' '}
          <span className="font-bold text-amber-300">EA00D009</span>
        </div>
      </div>
    </MenuOverlay>
  );
};

export default SettingsPauseModal;
