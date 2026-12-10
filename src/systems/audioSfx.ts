import type {ElementType} from '../constants';

export const AUDIO_PREFS_STORAGE_KEY = 'bastion_audio_prefs_v1';
export const AUDIO_PREFS_VERSION = 2;
const LEGACY_V1_DEFAULT_MUSIC_VOLUME = 0.22;
export const DEFAULT_MAX_VOICES = 10;
export const DEFAULT_PITCH_SPREAD = 0.11; // ±11% -> [0.89, 1.11] (within ±8–12%)

export type UiSfxKind = 'click' | 'hover' | 'select' | 'order' | 'error';

export interface AudioPrefs {
  muted: boolean;
  masterVolume: number;
  sfxVolume: number;
  musicMuted: boolean;
  musicVolume: number;
}

export type AudioPrefsListener = (prefs: AudioPrefs) => void;

export const DEFAULT_AUDIO_PREFS: Readonly<AudioPrefs> = Object.freeze({
  muted: false,
  masterVolume: 0.85,
  sfxVolume: 0.65,
  musicMuted: false,
  musicVolume: 0.1,
});

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export interface ProceduralAudioEngineOptions {
  /** Custom AudioContext factory (useful for testing). */
  audioContextFactory?: () => AudioContext | null;
  /** Custom storage backend (defaults to window/globalThis.localStorage when available). */
  storage?: StorageLike | null;
  /** Storage key for audio preferences (defaults to 'bastion_audio_prefs_v1'). */
  storageKey?: string;
  /** Clock provider in ms for throttling & voice expiration (defaults to Date.now). */
  nowMs?: () => number;
  /** PRNG in [0, 1) for pitch variation (defaults to Math.random). */
  random?: () => number;
  /** Maximum concurrent active gameplay/UI voices (defaults to 10). */
  maxVoices?: number;
  /** Whether to auto-attach first-gesture unlock listeners in browser environments (defaults to true). */
  autoAttachUnlock?: boolean;
}

interface SynthSession {
  ctx: AudioContext;
  out: GainNode;
  now: number;
  pitch: number;
}

interface ActiveVoice {
  id: number;
  endAtMs: number;
  released: boolean;
}

interface BlipOptions {
  freq: number;
  freqTo?: number;
  dur: number;
  type?: OscillatorType;
  gain?: number;
  glide?: 'exp' | 'lin';
  attack?: number;
  filterFreq?: number;
  filterTo?: number;
  filterType?: BiquadFilterType;
  filterQ?: number;
}

interface NoiseOptions {
  dur: number;
  gain?: number;
  from?: number;
  to?: number;
  filterType?: BiquadFilterType;
  filterQ?: number;
}

const CATEGORY_COOLDOWNS_MS: Readonly<Record<string, number>> = {
  attack: 55,
  hit: 45,
  hit_crit: 50,
  reaction: 75,
  death: 65,
  death_boss: 80,
  upgrade: 80,
  evolution: 80,
  build: 70,
  wave: 80,
  victory: 80,
  defeat: 80,
  ui_click: 45,
  ui_hover: 50,
  ui_select: 45,
  ui_order: 45,
  ui_error: 60,
  tone: 45,
};

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(1, value));
}

function setParamValueSafe(
  param: AudioParam | undefined,
  value: number,
  time: number,
): void {
  if (!param || !Number.isFinite(value)) return;
  const safeTime = Number.isFinite(time) ? Math.max(0, time) : 0;
  if (typeof param.setValueAtTime === 'function') {
    param.setValueAtTime(value, safeTime);
  } else {
    param.value = value;
  }
}

function getDefaultStorage(): StorageLike | null {
  try {
    const candidate =
      typeof globalThis !== 'undefined'
        ? (globalThis as {localStorage?: StorageLike}).localStorage
        : undefined;
    if (
      candidate &&
      typeof candidate.getItem === 'function' &&
      typeof candidate.setItem === 'function'
    ) {
      return candidate;
    }
  } catch {
    // Storage access can throw in restricted contexts / private mode.
  }
  return null;
}

function resolveAudioContextCtor(): (new () => AudioContext) | null {
  const g = globalThis as unknown as {
    AudioContext?: new () => AudioContext;
    webkitAudioContext?: new () => AudioContext;
    window?: {
      AudioContext?: new () => AudioContext;
      webkitAudioContext?: new () => AudioContext;
    };
  };
  return (
    g.AudioContext ??
    g.webkitAudioContext ??
    g.window?.AudioContext ??
    g.window?.webkitAudioContext ??
    null
  );
}

/**
 * Pure Web Audio API procedural SFX engine for Bastión Elemental.
 *
 * Features:
 * - Zero external audio dependencies; graceful no-op in SSR / headless Node.
 * - Clean user-gesture AudioContext unlock & safe resume.
 * - Master Gain -> SFX Gain -> DynamicsCompressorNode safety limiter -> destination.
 * - Randomized micro pitch variation (±11%, range 0.89..1.11) on gameplay SFX.
 * - Per-category anti-spam cooldowns (45–80ms) + global active voice cap (default 10).
 * - Persistent audio preferences in localStorage ('bastion_audio_prefs_v1') with subscriptions.
 */
export class ProceduralAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private limiter: DynamicsCompressorNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private prefs: AudioPrefs;
  private readonly listeners = new Set<AudioPrefsListener>();
  private readonly storage: StorageLike | null;
  private readonly storageKey: string;
  private readonly audioContextFactory: (() => AudioContext | null) | null;
  private readonly nowMs: () => number;
  private readonly random: () => number;
  private readonly maxVoices: number;

  private readonly lastPlayedByCategory = new Map<string, number>();
  private readonly activeVoices: ActiveVoice[] = [];
  private nextVoiceId = 1;

  private unlockAttached = false;
  private unlockHandler: (() => void) | null = null;
  private playgroundMuteHandler: ((event: Event) => void) | null = null;

  constructor(options: ProceduralAudioEngineOptions = {}) {
    this.storage =
      options.storage !== undefined ? options.storage : getDefaultStorage();
    this.storageKey = options.storageKey ?? AUDIO_PREFS_STORAGE_KEY;
    this.audioContextFactory = options.audioContextFactory ?? null;
    this.nowMs = options.nowMs ?? (() => Date.now());
    this.random = options.random ?? (() => Math.random());
    this.maxVoices = Math.max(
      1,
      Math.floor(options.maxVoices ?? DEFAULT_MAX_VOICES),
    );

    this.prefs = this.loadPrefs();

    if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
      this.playgroundMuteHandler = (event: Event) => {
        const customEvent = event as CustomEvent<{muted?: boolean}>;
        if (typeof customEvent.detail?.muted === 'boolean') {
          this.setMuted(customEvent.detail.muted);
        }
      };
      window.addEventListener('playground-mute', this.playgroundMuteHandler);

      if (options.autoAttachUnlock !== false) {
        this.attachUnlockListeners();
      }
    }
  }

  // ---------------------------------------------------------------------------
  // Lifecycle & AudioContext Unlock
  // ---------------------------------------------------------------------------

  /**
   * Unlocks/resumes the AudioContext cleanly on user interaction without throwing.
   * Safe to call from any pointer/key handler or during SSR/headless runs.
   */
  unlock(): boolean {
    this.attachUnlockListeners();
    const ctx = this.ensureContext();
    if (!ctx) return false;
    try {
      if (ctx.state === 'suspended' && typeof ctx.resume === 'function') {
        const res = ctx.resume();
        if (res && typeof res.catch === 'function') {
          void res.catch(() => {});
        }
      }
      if (ctx.state === 'running') {
        this.detachUnlockListeners();
      }
      return true;
    } catch {
      return false;
    }
  }

  /** Clean up window listeners (useful in tests or hot reload). */
  dispose(): void {
    this.detachUnlockListeners();
    if (
      this.playgroundMuteHandler &&
      typeof window !== 'undefined' &&
      typeof window.removeEventListener === 'function'
    ) {
      window.removeEventListener('playground-mute', this.playgroundMuteHandler);
      this.playgroundMuteHandler = null;
    }
    this.listeners.clear();
    this.activeVoices.length = 0;
    this.lastPlayedByCategory.clear();
  }

  private attachUnlockListeners(): void {
    if (this.unlockAttached) return;
    if (
      typeof window === 'undefined' ||
      typeof window.addEventListener !== 'function'
    ) {
      return;
    }
    this.unlockAttached = true;
    this.unlockHandler = () => {
      const ctx = this.ensureContext();
      if (ctx && ctx.state === 'suspended' && typeof ctx.resume === 'function') {
        try {
          const res = ctx.resume();
          if (res && typeof res.catch === 'function') {
            void res.catch(() => {});
          }
        } catch {
          // Ignore resume errors on restricted platforms.
        }
      }
      this.detachUnlockListeners();
    };
    window.addEventListener('pointerdown', this.unlockHandler, {passive: true});
    window.addEventListener('keydown', this.unlockHandler, {passive: true});
    window.addEventListener('touchstart', this.unlockHandler, {passive: true});
  }

  private detachUnlockListeners(): void {
    if (!this.unlockAttached || !this.unlockHandler) return;
    if (
      typeof window !== 'undefined' &&
      typeof window.removeEventListener === 'function'
    ) {
      window.removeEventListener('pointerdown', this.unlockHandler);
      window.removeEventListener('keydown', this.unlockHandler);
      window.removeEventListener('touchstart', this.unlockHandler);
    }
    this.unlockHandler = null;
    this.unlockAttached = false;
  }

  private ensureContext(): AudioContext | null {
    if (this.ctx) return this.ctx;

    let ctx: AudioContext | null = null;
    try {
      if (this.audioContextFactory) {
        ctx = this.audioContextFactory();
      } else {
        const Ctor = resolveAudioContextCtor();
        if (!Ctor) return null;
        ctx = new Ctor();
      }
    } catch {
      return null;
    }

    if (!ctx) return null;
    this.ctx = ctx;

    try {
      const masterGain = ctx.createGain();
      const sfxGain = ctx.createGain();
      let limiter: DynamicsCompressorNode | null = null;

      if (typeof ctx.createDynamicsCompressor === 'function') {
        limiter = ctx.createDynamicsCompressor();
        const now = Number.isFinite(ctx.currentTime) ? ctx.currentTime : 0;
        setParamValueSafe(limiter.threshold, -12, now);
        setParamValueSafe(limiter.knee, 12, now);
        setParamValueSafe(limiter.ratio, 6, now);
        setParamValueSafe(limiter.attack, 0.003, now);
        setParamValueSafe(limiter.release, 0.12, now);
      }

      // Signal graph: voice -> masterGain -> sfxGain -> limiter -> destination
      masterGain.connect(sfxGain);
      if (limiter) {
        sfxGain.connect(limiter);
        limiter.connect(ctx.destination);
      } else {
        sfxGain.connect(ctx.destination);
      }

      this.masterGain = masterGain;
      this.sfxGain = sfxGain;
      this.limiter = limiter;
      this.applyGainPreferences();
    } catch {
      this.ctx = null;
      this.masterGain = null;
      this.sfxGain = null;
      this.limiter = null;
      return null;
    }

    return this.ctx;
  }

  private applyGainPreferences(): void {
    if (!this.ctx || !this.masterGain || !this.sfxGain) return;
    const now = Number.isFinite(this.ctx.currentTime)
      ? Math.max(0, this.ctx.currentTime)
      : 0;
    const effectiveMaster = this.prefs.muted ? 0 : this.prefs.masterVolume;
    const effectiveSfx = this.prefs.muted ? 0 : this.prefs.sfxVolume;
    setParamValueSafe(this.masterGain.gain, effectiveMaster, now);
    setParamValueSafe(this.sfxGain.gain, effectiveSfx, now);
  }

  // ---------------------------------------------------------------------------
  // Preferences & Subscriptions
  // ---------------------------------------------------------------------------

  private loadPrefs(): AudioPrefs {
    const base: AudioPrefs = {...DEFAULT_AUDIO_PREFS};
    if (!this.storage) return base;
    try {
      const raw = this.storage.getItem(this.storageKey);
      if (!raw) return base;
      const parsed = JSON.parse(raw) as Partial<
        Record<keyof AudioPrefs | 'prefsVersion', unknown>
      >;
      if (!parsed || typeof parsed !== 'object') return base;
      if (typeof parsed.muted === 'boolean') base.muted = parsed.muted;
      if (typeof parsed.masterVolume === 'number' && Number.isFinite(parsed.masterVolume)) {
        base.masterVolume = clamp01(parsed.masterVolume);
      }
      if (typeof parsed.sfxVolume === 'number' && Number.isFinite(parsed.sfxVolume)) {
        base.sfxVolume = clamp01(parsed.sfxVolume);
      }
      if (typeof parsed.musicMuted === 'boolean') {
        base.musicMuted = parsed.musicMuted;
      }
      if (typeof parsed.musicVolume === 'number' && Number.isFinite(parsed.musicVolume)) {
        base.musicVolume = clamp01(parsed.musicVolume);
      }

      // One-time v1 -> v2 migration: lower untouched legacy 0.22 default music volume to 0.10
      // while preserving explicit user overrides and all other saved preferences.
      const storedVersion =
        typeof parsed.prefsVersion === 'number' && Number.isFinite(parsed.prefsVersion)
          ? parsed.prefsVersion
          : 1;
      if (
        storedVersion < AUDIO_PREFS_VERSION &&
        typeof parsed.musicVolume === 'number' &&
        Math.abs(parsed.musicVolume - LEGACY_V1_DEFAULT_MUSIC_VOLUME) < 1e-6
      ) {
        base.musicVolume = DEFAULT_AUDIO_PREFS.musicVolume;
        try {
          this.storage.setItem(
            this.storageKey,
            JSON.stringify({...base, prefsVersion: AUDIO_PREFS_VERSION}),
          );
        } catch {
          // Ignore storage write errors during migration.
        }
      }
    } catch {
      // Ignore malformed storage data and fall back to defaults.
    }
    return base;
  }

  private persistAndNotify(): void {
    this.applyGainPreferences();
    if (this.storage) {
      try {
        this.storage.setItem(
          this.storageKey,
          JSON.stringify({...this.prefs, prefsVersion: AUDIO_PREFS_VERSION}),
        );
      } catch {
        // Ignore quota / security errors.
      }
    }
    const snapshot = this.getPrefs();
    for (const listener of this.listeners) {
      try {
        listener(snapshot);
      } catch {
        // Never allow a subscriber error to break audio state updates.
      }
    }
  }

  getPrefs(): AudioPrefs {
    return {...this.prefs};
  }

  setMasterVolume(v: number): void {
    if (!Number.isFinite(v)) return;
    const next = clamp01(v);
    if (next === this.prefs.masterVolume) return;
    this.prefs.masterVolume = next;
    this.persistAndNotify();
  }

  setSfxVolume(v: number): void {
    if (!Number.isFinite(v)) return;
    const next = clamp01(v);
    if (next === this.prefs.sfxVolume) return;
    this.prefs.sfxVolume = next;
    this.persistAndNotify();
  }

  setMusicVolume(v: number): void {
    if (!Number.isFinite(v)) return;
    const next = clamp01(v);
    if (next === this.prefs.musicVolume) return;
    this.prefs.musicVolume = next;
    this.persistAndNotify();
  }

  setMuted(muted: boolean): void {
    const next = Boolean(muted);
    if (next === this.prefs.muted) return;
    this.prefs.muted = next;
    this.persistAndNotify();
  }

  toggleMute(): boolean {
    this.setMuted(!this.prefs.muted);
    return this.prefs.muted;
  }

  setMusicMuted(muted: boolean): void {
    const next = Boolean(muted);
    if (next === this.prefs.musicMuted) return;
    this.prefs.musicMuted = next;
    this.persistAndNotify();
  }

  toggleMusicMute(): boolean {
    this.setMusicMuted(!this.prefs.musicMuted);
    return this.prefs.musicMuted;
  }

  subscribe(listener: AudioPrefsListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  // ---------------------------------------------------------------------------
  // Voice Cap, Throttling & Pitch Variation
  // ---------------------------------------------------------------------------

  getMaxVoices(): number {
    return this.maxVoices;
  }

  getActiveVoiceCount(): number {
    this.pruneExpiredVoices();
    return this.activeVoices.length;
  }

  /**
   * Computes randomized pitch multiplier within [1 - spread, 1 + spread].
   * Default spread is 0.11 (±11% -> 0.89..1.11).
   */
  computePitchMultiplier(spread = DEFAULT_PITCH_SPREAD): number {
    const r = Math.max(0, Math.min(1, this.random()));
    return 1 + (r * 2 - 1) * spread;
  }

  private pruneExpiredVoices(): void {
    const now = this.nowMs();
    for (let i = this.activeVoices.length - 1; i >= 0; i--) {
      const voice = this.activeVoices[i];
      if (voice.released || now >= voice.endAtMs) {
        this.activeVoices.splice(i, 1);
      }
    }
  }

  private releaseVoice(voiceId: number): void {
    for (let i = this.activeVoices.length - 1; i >= 0; i--) {
      if (this.activeVoices[i].id === voiceId) {
        this.activeVoices[i].released = true;
        this.activeVoices.splice(i, 1);
        return;
      }
    }
  }

  private beginVoice(
    categoryKey: string,
    cooldownMs: number,
    durationSec: number,
    pitchSpread = DEFAULT_PITCH_SPREAD,
  ): {session: SynthSession; voiceId: number} | null {
    if (
      this.prefs.muted ||
      this.prefs.masterVolume <= 0 ||
      this.prefs.sfxVolume <= 0
    ) {
      return null;
    }

    const nowMs = this.nowMs();
    const lastMs = this.lastPlayedByCategory.get(categoryKey);
    if (lastMs !== undefined && nowMs - lastMs < cooldownMs) {
      return null;
    }

    this.pruneExpiredVoices();
    if (this.activeVoices.length >= this.maxVoices) {
      return null;
    }

    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return null;

    if (ctx.state === 'suspended' && typeof ctx.resume === 'function') {
      try {
        const res = ctx.resume();
        if (res && typeof res.catch === 'function') {
          void res.catch(() => {});
        }
      } catch {
        // Ignore resume rejection prior to gesture.
      }
    }

    const voiceId = this.nextVoiceId++;
    const safeDurSec = Math.max(0.02, durationSec);
    this.activeVoices.push({
      id: voiceId,
      endAtMs: nowMs + Math.ceil(safeDurSec * 1000),
      released: false,
    });
    this.lastPlayedByCategory.set(categoryKey, nowMs);

    const ctxNow = Number.isFinite(ctx.currentTime)
      ? Math.max(0, ctx.currentTime)
      : 0;

    return {
      voiceId,
      session: {
        ctx,
        out: this.masterGain,
        now: ctxNow,
        pitch: this.computePitchMultiplier(pitchSpread),
      },
    };
  }

  // ---------------------------------------------------------------------------
  // Low-Level Synthesis Primitives
  // ---------------------------------------------------------------------------

  private getOrCreateNoiseBuffer(ctx: AudioContext): AudioBuffer | null {
    if (this.noiseBuffer) return this.noiseBuffer;
    if (typeof ctx.createBuffer !== 'function') return null;
    try {
      const sampleRate =
        Number.isFinite(ctx.sampleRate) && ctx.sampleRate > 0
          ? ctx.sampleRate
          : 44100;
      const length = Math.max(128, Math.floor(sampleRate * 1.0));
      const buffer = ctx.createBuffer(1, length, sampleRate);
      if (buffer && typeof buffer.getChannelData === 'function') {
        const data = buffer.getChannelData(0);
        if (data) {
          for (let i = 0; i < data.length; i++) {
            data[i] = Math.random() * 2 - 1;
          }
        }
      }
      this.noiseBuffer = buffer;
      return buffer;
    } catch {
      return null;
    }
  }

  private scheduleOsc(
    session: SynthSession,
    at: number,
    o: BlipOptions,
    onPrimaryEnded?: () => void,
  ): void {
    if (!Number.isFinite(at) || !Number.isFinite(o.freq) || o.dur <= 0) return;
    const {ctx, out} = session;
    const startAt = Math.max(0, at);
    const dur = Math.max(0.005, o.dur);
    const isLinear = (o.glide ?? 'exp') === 'lin';
    const startFreq = isLinear ? o.freq : Math.max(1, o.freq);

    const osc = ctx.createOscillator();
    const gainNode = ctx.createGain();

    osc.type = o.type ?? 'sine';
    osc.frequency.setValueAtTime(startFreq, startAt);
    if (o.freqTo !== undefined && Number.isFinite(o.freqTo)) {
      if (isLinear) {
        osc.frequency.linearRampToValueAtTime(o.freqTo, startAt + dur);
      } else {
        osc.frequency.exponentialRampToValueAtTime(
          Math.max(1, o.freqTo),
          startAt + dur,
        );
      }
    }

    const peak =
      o.gain !== undefined && Number.isFinite(o.gain)
        ? Math.max(0.0001, o.gain)
        : 0.14;
    const attack = Math.min(dur * 0.35, Math.max(0, o.attack ?? 0.004));
    if (attack > 0.001) {
      gainNode.gain.setValueAtTime(0.0001, startAt);
      gainNode.gain.linearRampToValueAtTime(peak, startAt + attack);
    } else {
      gainNode.gain.setValueAtTime(peak, startAt);
    }
    gainNode.gain.exponentialRampToValueAtTime(0.0001, startAt + dur);

    if (o.filterFreq !== undefined && typeof ctx.createBiquadFilter === 'function') {
      const filter = ctx.createBiquadFilter();
      filter.type = o.filterType ?? 'lowpass';
      if (o.filterQ !== undefined) {
        setParamValueSafe(filter.Q, o.filterQ, startAt);
      }
      filter.frequency.setValueAtTime(Math.max(20, o.filterFreq), startAt);
      if (o.filterTo !== undefined && Number.isFinite(o.filterTo)) {
        filter.frequency.exponentialRampToValueAtTime(
          Math.max(20, o.filterTo),
          startAt + dur,
        );
      }
      osc.connect(filter);
      filter.connect(gainNode);
    } else {
      osc.connect(gainNode);
    }

    gainNode.connect(out);
    if (onPrimaryEnded) {
      osc.onended = onPrimaryEnded;
    }
    osc.start(startAt);
    osc.stop(startAt + dur + 0.015);
  }

  private scheduleNoise(
    session: SynthSession,
    at: number,
    o: NoiseOptions,
    onPrimaryEnded?: () => void,
  ): boolean {
    if (!Number.isFinite(at) || o.dur <= 0) return false;
    const {ctx, out} = session;
    if (typeof ctx.createBufferSource !== 'function') return false;

    const buffer = this.getOrCreateNoiseBuffer(ctx);
    if (!buffer) return false;

    const startAt = Math.max(0, at);
    const dur = Math.max(0.01, o.dur);
    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const gainNode = ctx.createGain();
    const peak =
      o.gain !== undefined && Number.isFinite(o.gain)
        ? Math.max(0.0001, o.gain)
        : 0.12;
    gainNode.gain.setValueAtTime(peak, startAt);
    gainNode.gain.exponentialRampToValueAtTime(0.0001, startAt + dur);

    if (typeof ctx.createBiquadFilter === 'function') {
      const filter = ctx.createBiquadFilter();
      filter.type = o.filterType ?? 'lowpass';
      if (o.filterQ !== undefined) {
        setParamValueSafe(filter.Q, o.filterQ, startAt);
      }
      const fromFreq = Math.max(20, o.from ?? 1400);
      const toFreq = Math.max(20, o.to ?? 120);
      filter.frequency.setValueAtTime(fromFreq, startAt);
      filter.frequency.exponentialRampToValueAtTime(toFreq, startAt + dur);
      src.connect(filter);
      filter.connect(gainNode);
    } else {
      src.connect(gainNode);
    }

    gainNode.connect(out);
    if (onPrimaryEnded) {
      src.onended = onPrimaryEnded;
    }
    src.start(startAt);
    src.stop(startAt + dur + 0.01);
    return true;
  }

  // ---------------------------------------------------------------------------
  // Gameplay & UI Procedural SFX Library
  // ---------------------------------------------------------------------------

  /** Distinct short crisp synth per element. */
  playElementalAttack(element: ElementType): boolean {
    const durationByElement: Record<ElementType, number> = {
      fire: 0.14,
      water: 0.13,
      plant: 0.12,
      lightning: 0.11,
      siege: 0.2,
      arcane: 0.16,
      worker: 0.08,
    };
    const dur = durationByElement[element] ?? 0.12;
    const handle = this.beginVoice(
      `attack:${element}`,
      CATEGORY_COOLDOWNS_MS.attack,
      dur,
    );
    if (!handle) return false;
    const {session, voiceId} = handle;
    const {now, pitch} = session;
    const release = () => this.releaseVoice(voiceId);

    switch (element) {
      case 'fire': {
        // Fire crackle / warm whoosh
        const attached = this.scheduleNoise(
          session,
          now,
          {
            dur: 0.13,
            gain: 0.13,
            from: 1600 * pitch,
            to: 360 * pitch,
            filterType: 'bandpass',
            filterQ: 1.8,
          },
          release,
        );
        this.scheduleOsc(
          session,
          now,
          {
            type: 'sawtooth',
            freq: 270 * pitch,
            freqTo: 105 * pitch,
            dur: 0.1,
            gain: 0.11,
            filterFreq: 1100 * pitch,
            filterTo: 280 * pitch,
          },
          attached ? undefined : release,
        );
        break;
      }

      case 'water':
        // Splash + crystalline droplet
        this.scheduleOsc(
          session,
          now,
          {
            type: 'sine',
            freq: 560 * pitch,
            freqTo: 980 * pitch,
            dur: 0.075,
            gain: 0.12,
          },
          release,
        );
        this.scheduleOsc(session, now + 0.035, {
          type: 'triangle',
          freq: 1240 * pitch,
          freqTo: 860 * pitch,
          dur: 0.09,
          gain: 0.08,
        });
        this.scheduleNoise(session, now, {
          dur: 0.085,
          gain: 0.07,
          from: 2400 * pitch,
          to: 950 * pitch,
          filterType: 'bandpass',
          filterQ: 2.2,
        });
        break;

      case 'plant':
        // Crisp woody snap + botanical chime
        this.scheduleOsc(
          session,
          now,
          {
            type: 'triangle',
            freq: 340 * pitch,
            freqTo: 540 * pitch,
            dur: 0.07,
            gain: 0.13,
          },
          release,
        );
        this.scheduleOsc(session, now + 0.025, {
          type: 'sine',
          freq: 880 * pitch,
          freqTo: 720 * pitch,
          dur: 0.095,
          gain: 0.08,
        });
        this.scheduleNoise(session, now, {
          dur: 0.05,
          gain: 0.06,
          from: 2200 * pitch,
          to: 1100 * pitch,
          filterType: 'highpass',
        });
        break;

      case 'lightning':
        // High-energy electric zap
        this.scheduleOsc(
          session,
          now,
          {
            type: 'sawtooth',
            freq: 2100 * pitch,
            freqTo: 240 * pitch,
            dur: 0.095,
            gain: 0.11,
            filterFreq: 3200 * pitch,
            filterTo: 420 * pitch,
            filterQ: 4,
          },
          release,
        );
        this.scheduleOsc(session, now + 0.015, {
          type: 'square',
          freq: 1450 * pitch,
          freqTo: 380 * pitch,
          dur: 0.065,
          gain: 0.055,
        });
        break;

      case 'siege':
        // Heavy stone/cannon thud
        this.scheduleOsc(
          session,
          now,
          {
            type: 'triangle',
            freq: 150 * pitch,
            freqTo: 38 * pitch,
            dur: 0.18,
            gain: 0.22,
          },
          release,
        );
        this.scheduleNoise(session, now, {
          dur: 0.16,
          gain: 0.15,
          from: 520 * pitch,
          to: 75 * pitch,
          filterType: 'lowpass',
        });
        break;

      case 'arcane':
        // Ethereal dual-harmonic shimmer
        this.scheduleOsc(
          session,
          now,
          {
            type: 'sine',
            freq: 660 * pitch,
            freqTo: 1180 * pitch,
            dur: 0.14,
            gain: 0.1,
          },
          release,
        );
        this.scheduleOsc(session, now + 0.02, {
          type: 'triangle',
          freq: 990 * pitch,
          freqTo: 1480 * pitch,
          dur: 0.13,
          gain: 0.075,
        });
        break;

      case 'worker':
      default:
        // Light wooden chop / mallet tap
        this.scheduleOsc(
          session,
          now,
          {
            type: 'triangle',
            freq: 280 * pitch,
            freqTo: 135 * pitch,
            dur: 0.065,
            gain: 0.12,
          },
          release,
        );
        this.scheduleNoise(session, now, {
          dur: 0.035,
          gain: 0.05,
          from: 1100 * pitch,
          to: 320 * pitch,
          filterType: 'bandpass',
        });
        break;
    }
    return true;
  }

  /** Tactile impact punch + resonant harmonic ping on critical hit. */
  playHit(element: ElementType, isCrit = false): boolean {
    const categoryKey = isCrit ? 'hit:crit' : `hit:${element}`;
    const cooldown = isCrit
      ? CATEGORY_COOLDOWNS_MS.hit_crit
      : CATEGORY_COOLDOWNS_MS.hit;
    const dur = isCrit ? 0.2 : 0.11;

    const handle = this.beginVoice(categoryKey, cooldown, dur);
    if (!handle) return false;
    const {session, voiceId} = handle;
    const {now, pitch} = session;
    const release = () => this.releaseVoice(voiceId);

    const basePunchFreq =
      element === 'siege' ? 125 : element === 'lightning' ? 210 : 175;
    const punchGain = isCrit ? 0.2 : 0.15;

    // Core tactile impact punch
    this.scheduleOsc(
      session,
      now,
      {
        type: 'triangle',
        freq: basePunchFreq * pitch,
        freqTo: 48 * pitch,
        dur: isCrit ? 0.13 : 0.095,
        gain: punchGain,
      },
      isCrit ? undefined : release,
    );

    // Elemental texture layer
    const noiseFrom =
      element === 'fire'
        ? 1800
        : element === 'water' || element === 'arcane'
          ? 2400
          : element === 'lightning'
            ? 3200
            : element === 'siege'
              ? 650
              : 1200;
    this.scheduleNoise(session, now, {
      dur: 0.065,
      gain: isCrit ? 0.12 : 0.085,
      from: noiseFrom * pitch,
      to: 140 * pitch,
      filterType: 'lowpass',
    });

    if (isCrit) {
      // Resonant harmonic ping on critical hit
      this.scheduleOsc(
        session,
        now + 0.01,
        {
          type: 'sine',
          freq: 1320 * pitch,
          freqTo: 1180 * pitch,
          dur: 0.18,
          gain: 0.13,
        },
        release,
      );
      this.scheduleOsc(session, now + 0.015, {
        type: 'sine',
        freq: 1980 * pitch,
        freqTo: 1760 * pitch,
        dur: 0.14,
        gain: 0.08,
      });
    }

    return true;
  }

  /** Unmistakable elemental synergy chime / burst tailored per reactionId. */
  playReaction(reactionId: string): boolean {
    const normalized = reactionId.toLowerCase();
    const handle = this.beginVoice(
      `reaction:${normalized}`,
      CATEGORY_COOLDOWNS_MS.reaction,
      0.34,
    );
    if (!handle) return false;
    const {session, voiceId} = handle;
    const {now, pitch} = session;
    const release = () => this.releaseVoice(voiceId);

    switch (normalized) {
      case 'vaporizacion':
        // Pressurized steam burst + bright ascending crystal fifth
        this.scheduleNoise(session, now, {
          dur: 0.24,
          gain: 0.14,
          from: 3400 * pitch,
          to: 850 * pitch,
          filterType: 'bandpass',
          filterQ: 1.5,
        });
        [587.33, 880, 1174.66].forEach((freq, idx) => {
          this.scheduleOsc(
            session,
            now + idx * 0.045,
            {
              type: 'sine',
              freq: freq * pitch,
              dur: 0.2,
              gain: 0.11,
            },
            idx === 2 ? release : undefined,
          );
        });
        break;

      case 'sobrecarga':
        // Punchy overload boom + high electric crackle
        this.scheduleOsc(session, now, {
          type: 'triangle',
          freq: 185 * pitch,
          freqTo: 40 * pitch,
          dur: 0.24,
          gain: 0.22,
        });
        this.scheduleNoise(session, now, {
          dur: 0.22,
          gain: 0.16,
          from: 1800 * pitch,
          to: 110 * pitch,
          filterType: 'lowpass',
        });
        this.scheduleOsc(
          session,
          now + 0.03,
          {
            type: 'sawtooth',
            freq: 1560 * pitch,
            freqTo: 520 * pitch,
            dur: 0.22,
            gain: 0.1,
            filterFreq: 2600 * pitch,
            filterTo: 500 * pitch,
          },
          release,
        );
        break;

      case 'electrocucion':
        // Snappy chain-lightning arpeggio + spark burst
        this.scheduleNoise(session, now, {
          dur: 0.14,
          gain: 0.1,
          from: 4200 * pitch,
          to: 1200 * pitch,
          filterType: 'highpass',
        });
        [987.77, 1479.98, 1975.53].forEach((freq, idx) => {
          this.scheduleOsc(
            session,
            now + idx * 0.04,
            {
              type: idx === 1 ? 'square' : 'sine',
              freq: freq * pitch,
              freqTo: freq * 0.85 * pitch,
              dur: 0.15,
              gain: idx === 1 ? 0.07 : 0.11,
            },
            idx === 2 ? release : undefined,
          );
        });
        break;

      case 'incendio_vivo':
        // Warm blooming flame chord + roaring rush
        this.scheduleNoise(session, now, {
          dur: 0.26,
          gain: 0.15,
          from: 700 * pitch,
          to: 2400 * pitch,
          filterType: 'bandpass',
          filterQ: 1.4,
        });
        [440, 554.37, 659.25].forEach((freq, idx) => {
          this.scheduleOsc(
            session,
            now + idx * 0.035,
            {
              type: 'triangle',
              freq: freq * pitch,
              dur: 0.24,
              gain: 0.1,
            },
            idx === 2 ? release : undefined,
          );
        });
        break;

      case 'raiz_cristalina':
        // Grounded pulse + crystalline bell triad
        this.scheduleOsc(session, now, {
          type: 'triangle',
          freq: 220 * pitch,
          freqTo: 110 * pitch,
          dur: 0.18,
          gain: 0.14,
        });
        [659.25, 880, 1318.51].forEach((freq, idx) => {
          this.scheduleOsc(
            session,
            now + idx * 0.045,
            {
              type: 'sine',
              freq: freq * pitch,
              dur: 0.24,
              gain: 0.1,
            },
            idx === 2 ? release : undefined,
          );
        });
        break;

      case 'resonancia_arcana':
        // Mystical arcane harmonic cascade
        [523.25, 783.99, 1046.5, 1567.98].forEach((freq, idx) => {
          this.scheduleOsc(
            session,
            now + idx * 0.04,
            {
              type: idx % 2 === 0 ? 'sine' : 'triangle',
              freq: freq * pitch,
              dur: 0.24,
              gain: 0.095,
            },
            idx === 3 ? release : undefined,
          );
        });
        break;

      default:
        // Generic bright elemental synergy burst
        this.scheduleNoise(session, now, {
          dur: 0.16,
          gain: 0.1,
          from: 2400 * pitch,
          to: 500 * pitch,
          filterType: 'bandpass',
        });
        [523.25, 783.99, 1046.5].forEach((freq, idx) => {
          this.scheduleOsc(
            session,
            now + idx * 0.04,
            {
              type: 'sine',
              freq: freq * pitch,
              dur: 0.18,
              gain: 0.11,
            },
            idx === 2 ? release : undefined,
          );
        });
        break;
    }

    return true;
  }

  /** Short descending thud for regular units, deeper dramatic echo for hero/boss. */
  playUnitDeath(isHeroOrBoss = false): boolean {
    const categoryKey = isHeroOrBoss ? 'death:boss' : 'death:unit';
    const cooldown = isHeroOrBoss
      ? CATEGORY_COOLDOWNS_MS.death_boss
      : CATEGORY_COOLDOWNS_MS.death;
    const dur = isHeroOrBoss ? 0.56 : 0.2;

    const handle = this.beginVoice(categoryKey, cooldown, dur);
    if (!handle) return false;
    const {session, voiceId} = handle;
    const {now, pitch} = session;
    const release = () => this.releaseVoice(voiceId);

    if (!isHeroOrBoss) {
      this.scheduleOsc(
        session,
        now,
        {
          type: 'triangle',
          freq: 190 * pitch,
          freqTo: 48 * pitch,
          dur: 0.18,
          gain: 0.16,
        },
        release,
      );
      this.scheduleNoise(session, now, {
        dur: 0.14,
        gain: 0.09,
        from: 540 * pitch,
        to: 90 * pitch,
        filterType: 'lowpass',
      });
      return true;
    }

    // Hero / Boss dramatic death toll with deep sub drop & delayed echo
    this.scheduleOsc(session, now, {
      type: 'triangle',
      freq: 145 * pitch,
      freqTo: 32 * pitch,
      dur: 0.4,
      gain: 0.24,
    });
    this.scheduleNoise(session, now, {
      dur: 0.36,
      gain: 0.16,
      from: 800 * pitch,
      to: 75 * pitch,
      filterType: 'lowpass',
    });
    const toll = [293.66, 220, 146.83];
    toll.forEach((freq, idx) => {
      this.scheduleOsc(session, now + idx * 0.085, {
        type: 'sawtooth',
        freq: freq * pitch,
        dur: 0.24,
        gain: 0.085,
        filterFreq: 900 * pitch,
        filterTo: 220 * pitch,
      });
    });
    // Echo tail
    this.scheduleOsc(
      session,
      now + 0.26,
      {
        type: 'sine',
        freq: 146.83 * pitch,
        freqTo: 98 * pitch,
        dur: 0.28,
        gain: 0.1,
      },
      release,
    );
    return true;
  }

  /** Uplifting 4-note major arpeggio for upgrades & tech completions. */
  playUpgrade(): boolean {
    const handle = this.beginVoice(
      'upgrade',
      CATEGORY_COOLDOWNS_MS.upgrade,
      0.42,
    );
    if (!handle) return false;
    const {session, voiceId} = handle;
    const {now, pitch} = session;
    const release = () => this.releaseVoice(voiceId);

    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      const start = now + idx * 0.055;
      this.scheduleOsc(
        session,
        start,
        {
          type: 'triangle',
          freq: freq * pitch,
          dur: idx === notes.length - 1 ? 0.24 : 0.14,
          gain: 0.11,
        },
        idx === notes.length - 1 ? release : undefined,
      );
      this.scheduleOsc(session, start, {
        type: 'sine',
        freq: freq * 2 * pitch,
        dur: 0.1,
        gain: 0.04,
      });
    });
    return true;
  }

  /** Grand ascending arpeggio + sparkle shimmer for Era / Unit evolutions. */
  playEvolution(): boolean {
    const handle = this.beginVoice(
      'evolution',
      CATEGORY_COOLDOWNS_MS.evolution,
      0.72,
    );
    if (!handle) return false;
    const {session, voiceId} = handle;
    const {now, pitch} = session;
    const release = () => this.releaseVoice(voiceId);

    const notes = [261.63, 329.63, 392, 523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      const start = now + idx * 0.06;
      this.scheduleOsc(session, start, {
        type: 'sine',
        freq: freq * pitch,
        dur: 0.24,
        gain: 0.095,
      });
      this.scheduleOsc(session, start, {
        type: 'triangle',
        freq: freq * 0.5 * pitch,
        dur: 0.18,
        gain: 0.045,
      });
    });

    const tail = now + notes.length * 0.06;
    this.scheduleNoise(session, tail, {
      dur: 0.28,
      gain: 0.055,
      from: 2400 * pitch,
      to: 5200 * pitch,
      filterType: 'bandpass',
      filterQ: 2,
    });
    this.scheduleOsc(
      session,
      tail,
      {
        type: 'sine',
        freq: 1567.98 * pitch,
        dur: 0.28,
        gain: 0.08,
      },
      release,
    );
    return true;
  }

  /** Woody/stone confirm thump + bright completion chime. */
  playBuildComplete(): boolean {
    const handle = this.beginVoice('build', CATEGORY_COOLDOWNS_MS.build, 0.3);
    if (!handle) return false;
    const {session, voiceId} = handle;
    const {now, pitch} = session;
    const release = () => this.releaseVoice(voiceId);

    // Woody/stone thump
    this.scheduleOsc(session, now, {
      type: 'triangle',
      freq: 165 * pitch,
      freqTo: 65 * pitch,
      dur: 0.11,
      gain: 0.18,
    });
    this.scheduleNoise(session, now, {
      dur: 0.065,
      gain: 0.085,
      from: 950 * pitch,
      to: 220 * pitch,
      filterType: 'lowpass',
    });
    // Two-note confirm chime
    this.scheduleOsc(session, now + 0.06, {
      type: 'sine',
      freq: 523.25 * pitch,
      dur: 0.11,
      gain: 0.095,
    });
    this.scheduleOsc(
      session,
      now + 0.13,
      {
        type: 'sine',
        freq: 783.99 * pitch,
        dur: 0.16,
        gain: 0.11,
      },
      release,
    );
    return true;
  }

  /** Subtle, clean tactile UI feedback. */
  playUi(kind: UiSfxKind): boolean {
    const cooldownKey = `ui_${kind}`;
    const cooldown = CATEGORY_COOLDOWNS_MS[cooldownKey] ?? 45;
    const durationByKind: Record<UiSfxKind, number> = {
      click: 0.04,
      hover: 0.03,
      select: 0.16,
      order: 0.14,
      error: 0.2,
    };
    // Subtle ±3% pitch variation for UI so controls feel consistent and crisp
    const handle = this.beginVoice(
      `ui:${kind}`,
      cooldown,
      durationByKind[kind],
      0.03,
    );
    if (!handle) return false;
    const {session, voiceId} = handle;
    const {now, pitch} = session;
    const release = () => this.releaseVoice(voiceId);

    switch (kind) {
      case 'click':
        this.scheduleOsc(
          session,
          now,
          {
            type: 'sine',
            freq: 1180 * pitch,
            freqTo: 860 * pitch,
            dur: 0.025,
            gain: 0.09,
          },
          release,
        );
        break;

      case 'hover':
        this.scheduleOsc(
          session,
          now,
          {
            type: 'sine',
            freq: 820 * pitch,
            freqTo: 940 * pitch,
            dur: 0.02,
            gain: 0.035,
          },
          release,
        );
        break;

      case 'select':
        this.scheduleOsc(session, now, {
          type: 'sine',
          freq: 523.25 * pitch,
          dur: 0.075,
          gain: 0.08,
        });
        this.scheduleOsc(
          session,
          now + 0.06,
          {
            type: 'sine',
            freq: 783.99 * pitch,
            dur: 0.1,
            gain: 0.095,
          },
          release,
        );
        break;

      case 'order':
        this.scheduleOsc(session, now, {
          type: 'triangle',
          freq: 659.25 * pitch,
          dur: 0.06,
          gain: 0.085,
        });
        this.scheduleOsc(
          session,
          now + 0.05,
          {
            type: 'sine',
            freq: 987.77 * pitch,
            dur: 0.09,
            gain: 0.09,
          },
          release,
        );
        break;

      case 'error':
        this.scheduleOsc(session, now, {
          type: 'sawtooth',
          freq: 175 * pitch,
          dur: 0.09,
          gain: 0.08,
          filterFreq: 550,
          filterTo: 280,
        });
        this.scheduleOsc(
          session,
          now + 0.085,
          {
            type: 'sawtooth',
            freq: 142 * pitch,
            dur: 0.11,
            gain: 0.085,
            filterFreq: 480,
            filterTo: 220,
          },
          release,
        );
        break;
    }

    return true;
  }

  /** Tense war-horn / warning pulse for incoming waves and bosses. */
  playWaveAlert(isBoss = false): boolean {
    const dur = isBoss ? 0.82 : 0.56;
    const handle = this.beginVoice(
      isBoss ? 'wave:boss' : 'wave:normal',
      CATEGORY_COOLDOWNS_MS.wave,
      dur,
    );
    if (!handle) return false;
    const {session, voiceId} = handle;
    const {now, pitch} = session;
    const release = () => this.releaseVoice(voiceId);

    if (!isBoss) {
      // Two tense brass war-horn pulses
      [0, 0.24].forEach((offset, idx) => {
        this.scheduleOsc(
          session,
          now + offset,
          {
            type: 'sawtooth',
            freq: 196 * pitch,
            freqTo: 207.65 * pitch,
            dur: 0.22,
            gain: 0.11,
            attack: 0.03,
            filterFreq: 780 * pitch,
            filterTo: 420 * pitch,
          },
          idx === 1 ? release : undefined,
        );
        this.scheduleOsc(session, now + offset, {
          type: 'triangle',
          freq: 293.66 * pitch,
          dur: 0.22,
          gain: 0.07,
          attack: 0.03,
        });
      });
      return true;
    }

    // Deep ominous boss war-horn + sub rumble
    this.scheduleOsc(session, now, {
      type: 'sawtooth',
      freq: 130.81 * pitch,
      freqTo: 123.47 * pitch,
      dur: 0.72,
      gain: 0.14,
      attack: 0.05,
      filterFreq: 680 * pitch,
      filterTo: 280 * pitch,
    });
    this.scheduleOsc(session, now + 0.04, {
      type: 'sawtooth',
      freq: 185 * pitch,
      freqTo: 174.61 * pitch,
      dur: 0.65,
      gain: 0.09,
      attack: 0.05,
      filterFreq: 720 * pitch,
      filterTo: 300 * pitch,
    });
    this.scheduleOsc(
      session,
      now,
      {
        type: 'triangle',
        freq: 65.41 * pitch,
        dur: 0.76,
        gain: 0.16,
        attack: 0.04,
      },
      release,
    );
    return true;
  }

  /** Short celebratory melodic fanfare. */
  playVictory(): boolean {
    const handle = this.beginVoice(
      'victory',
      CATEGORY_COOLDOWNS_MS.victory,
      0.95,
    );
    if (!handle) return false;
    const {session, voiceId} = handle;
    const {now, pitch} = session;
    const release = () => this.releaseVoice(voiceId);

    const melody = [261.63, 329.63, 392, 523.25];
    melody.forEach((freq, idx) => {
      const at = now + idx * 0.095;
      this.scheduleOsc(session, at, {
        type: 'sawtooth',
        freq: freq * pitch,
        dur: 0.28,
        gain: 0.075,
        filterFreq: 1600 * pitch,
        filterTo: 700 * pitch,
      });
      this.scheduleOsc(session, at, {
        type: 'sine',
        freq: freq * 2 * pitch,
        dur: 0.22,
        gain: 0.045,
      });
    });

    const chordAt = now + melody.length * 0.095;
    const chord = [261.63, 329.63, 392, 523.25];
    chord.forEach((freq, idx) => {
      this.scheduleOsc(
        session,
        chordAt,
        {
          type: 'triangle',
          freq: freq * pitch,
          dur: 0.52,
          gain: 0.08,
          attack: 0.02,
        },
        idx === chord.length - 1 ? release : undefined,
      );
    });
    return true;
  }

  /** Short somber descending minor cadence. */
  playDefeat(): boolean {
    const handle = this.beginVoice('defeat', CATEGORY_COOLDOWNS_MS.defeat, 0.8);
    if (!handle) return false;
    const {session, voiceId} = handle;
    const {now, pitch} = session;
    const release = () => this.releaseVoice(voiceId);

    const notes = [311.13, 261.63, 246.94, 196];
    notes.forEach((freq, idx) => {
      const at = now + idx * 0.14;
      const isLast = idx === notes.length - 1;
      this.scheduleOsc(
        session,
        at,
        {
          type: 'sawtooth',
          freq: freq * pitch,
          dur: isLast ? 0.36 : 0.24,
          gain: 0.08,
          filterFreq: 920 * pitch,
          filterTo: 300 * pitch,
        },
        isLast ? release : undefined,
      );
      this.scheduleOsc(session, at, {
        type: 'sine',
        freq: freq * 0.5 * pitch,
        dur: isLast ? 0.38 : 0.26,
        gain: 0.07,
      });
    });
    return true;
  }

  /** Generic tone escape hatch for legacy compatibility. */
  playTone(o: {
    type?: OscillatorType;
    freq: number;
    freqTo?: number;
    dur?: number;
    gain?: number;
  }): boolean {
    const dur = Math.max(0.02, o.dur ?? 0.15);
    const handle = this.beginVoice('tone', CATEGORY_COOLDOWNS_MS.tone, dur);
    if (!handle) return false;
    const {session, voiceId} = handle;
    const release = () => this.releaseVoice(voiceId);

    this.scheduleOsc(
      session,
      session.now,
      {
        type: o.type ?? 'sine',
        freq: o.freq * session.pitch,
        freqTo: o.freqTo !== undefined ? o.freqTo * session.pitch : undefined,
        dur,
        gain: o.gain ?? 0.12,
      },
      release,
    );
    return true;
  }
}

export interface LegacyGameAudioAdapter {
  playCrispClick(): void;
  playConfirmSelect(): void;
  playErrorBuzz(): void;
  playSwordClash(): void;
  playArcadeLaser(): void;
  playMeleePunch(): void;
  playExplosion(): void;
  playChiptuneExplosion(): void;
  playCoinPickup(): void;
  playPowerUp(): void;
  playPowerupChime(): void;
  playLevelUpStinger(): void;
  playHit(element?: ElementType, isCrit?: boolean): void;
  playVictory(): void;
  playVictoryFanfare(): void;
  playDefeat(): void;
  playDefeatMotif(): void;
  playTone(o: {
    type?: OscillatorType;
    freq: number;
    freqTo?: number;
    dur?: number;
    gain?: number;
  }): void;
  setVolume(v: number): void;
  setMuted(muted: boolean): void;
  toggleMute(): boolean;
  isMuted(): boolean;
  getMuteState(): boolean;
  resume(): void;
}

/**
 * Wraps a ProceduralAudioEngine with the backwards-compatible `gameAudio` API
 * so existing callers in `rtsEngine.ts`, `App.tsx`, and `helper.tsx` can swap effortlessly.
 */
export function createLegacyGameAudioAdapter(
  engine: ProceduralAudioEngine,
): LegacyGameAudioAdapter {
  return {
    playCrispClick: () => {
      engine.playUi('click');
    },
    playConfirmSelect: () => {
      engine.playUi('select');
    },
    playErrorBuzz: () => {
      engine.playUi('error');
    },
    playSwordClash: () => {
      engine.playHit('siege', false);
    },
    playArcadeLaser: () => {
      engine.playElementalAttack('lightning');
    },
    playMeleePunch: () => {
      engine.playHit('worker', false);
    },
    playExplosion: () => {
      engine.playUnitDeath(false);
    },
    playChiptuneExplosion: () => {
      engine.playUnitDeath(false);
    },
    playCoinPickup: () => {
      engine.playUi('order');
    },
    playPowerUp: () => {
      engine.playUpgrade();
    },
    playPowerupChime: () => {
      engine.playUpgrade();
    },
    playLevelUpStinger: () => {
      engine.playEvolution();
    },
    playHit: (element: ElementType = 'worker', isCrit = false) => {
      engine.playHit(element, isCrit);
    },
    playVictory: () => {
      engine.playVictory();
    },
    playVictoryFanfare: () => {
      engine.playVictory();
    },
    playDefeat: () => {
      engine.playDefeat();
    },
    playDefeatMotif: () => {
      engine.playDefeat();
    },
    playTone: (o) => {
      engine.playTone(o);
    },
    setVolume: (v: number) => {
      engine.setSfxVolume(v);
    },
    setMuted: (muted: boolean) => {
      engine.setMuted(muted);
    },
    toggleMute: () => engine.toggleMute(),
    isMuted: () => engine.getPrefs().muted,
    getMuteState: () => engine.getPrefs().muted,
    resume: () => {
      engine.unlock();
    },
  };
}

/** Shared procedural SFX engine singleton. */
export const sfxEngine = new ProceduralAudioEngine();

/** Drop-in backwards-compatible adapter matching legacy `gameAudio`. */
export const legacyGameAudioAdapter = createLegacyGameAudioAdapter(sfxEngine);
