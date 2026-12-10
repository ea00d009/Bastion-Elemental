import {describe, expect, it, vi} from 'vitest';
import {getConfig, type ElementType} from '../constants';
import {
  AUDIO_PREFS_STORAGE_KEY,
  AUDIO_PREFS_VERSION,
  DEFAULT_AUDIO_PREFS,
  DEFAULT_MAX_VOICES,
  ProceduralAudioEngine,
  createLegacyGameAudioAdapter,
  type StorageLike,
} from '../systems/audioSfx';

interface MockAudioParam {
  value: number;
  setCalls: Array<{value: number; time: number}>;
  expCalls: Array<{value: number; time: number}>;
  linCalls: Array<{value: number; time: number}>;
  setValueAtTime: (value: number, time: number) => void;
  exponentialRampToValueAtTime: (value: number, time: number) => void;
  linearRampToValueAtTime: (value: number, time: number) => void;
}

function createMockAudioParam(initial = 0): MockAudioParam {
  const param: MockAudioParam = {
    value: initial,
    setCalls: [],
    expCalls: [],
    linCalls: [],
    setValueAtTime(value: number, time: number) {
      param.value = value;
      param.setCalls.push({value, time});
    },
    exponentialRampToValueAtTime(value: number, time: number) {
      param.value = value;
      param.expCalls.push({value, time});
    },
    linearRampToValueAtTime(value: number, time: number) {
      param.value = value;
      param.linCalls.push({value, time});
    },
  };
  return param;
}

interface MockNode {
  kind: string;
  connectedTo: MockNode[];
  connect: (dest: MockNode) => MockNode;
}

interface MockGainNode extends MockNode {
  kind: 'gain';
  gain: MockAudioParam;
}

interface MockCompressorNode extends MockNode {
  kind: 'compressor';
  threshold: MockAudioParam;
  knee: MockAudioParam;
  ratio: MockAudioParam;
  attack: MockAudioParam;
  release: MockAudioParam;
}

interface MockOscillatorNode extends MockNode {
  kind: 'oscillator';
  type: OscillatorType;
  frequency: MockAudioParam;
  startedAt: number | null;
  stoppedAt: number | null;
  onended: (() => void) | null;
  start: (when?: number) => void;
  stop: (when?: number) => void;
}

interface MockBufferSourceNode extends MockNode {
  kind: 'bufferSource';
  buffer: AudioBuffer | null;
  startedAt: number | null;
  stoppedAt: number | null;
  onended: (() => void) | null;
  start: (when?: number) => void;
  stop: (when?: number) => void;
}

interface MockBiquadFilterNode extends MockNode {
  kind: 'filter';
  type: BiquadFilterType;
  frequency: MockAudioParam;
  Q: MockAudioParam;
}

class MockAudioContext {
  state: AudioContextState = 'suspended';
  currentTime = 0;
  sampleRate = 44100;
  destination: MockNode;
  gains: MockGainNode[] = [];
  compressors: MockCompressorNode[] = [];
  oscillators: MockOscillatorNode[] = [];
  bufferSources: MockBufferSourceNode[] = [];
  filters: MockBiquadFilterNode[] = [];
  buffersCreated = 0;
  resumeCalls = 0;
  failResume = false;

  constructor(initialState: AudioContextState = 'running') {
    this.state = initialState;
    this.destination = {
      kind: 'destination',
      connectedTo: [],
      connect(dest) {
        this.connectedTo.push(dest);
        return dest;
      },
    };
  }

  resume(): Promise<void> {
    this.resumeCalls += 1;
    if (this.failResume) {
      return Promise.reject(new Error('NotAllowedError'));
    }
    this.state = 'running';
    return Promise.resolve();
  }

  createGain(): MockGainNode {
    const node: MockGainNode = {
      kind: 'gain',
      gain: createMockAudioParam(1),
      connectedTo: [],
      connect(dest) {
        node.connectedTo.push(dest);
        return dest;
      },
    };
    this.gains.push(node);
    return node;
  }

  createDynamicsCompressor(): MockCompressorNode {
    const node: MockCompressorNode = {
      kind: 'compressor',
      threshold: createMockAudioParam(-24),
      knee: createMockAudioParam(30),
      ratio: createMockAudioParam(12),
      attack: createMockAudioParam(0.003),
      release: createMockAudioParam(0.25),
      connectedTo: [],
      connect(dest) {
        node.connectedTo.push(dest);
        return dest;
      },
    };
    this.compressors.push(node);
    return node;
  }

  createOscillator(): MockOscillatorNode {
    const node: MockOscillatorNode = {
      kind: 'oscillator',
      type: 'sine',
      frequency: createMockAudioParam(440),
      startedAt: null,
      stoppedAt: null,
      onended: null,
      connectedTo: [],
      connect(dest) {
        node.connectedTo.push(dest);
        return dest;
      },
      start(when = 0) {
        node.startedAt = when;
      },
      stop(when = 0) {
        node.stoppedAt = when;
      },
    };
    this.oscillators.push(node);
    return node;
  }

  createBuffer(_channels: number, length: number, sampleRate: number): AudioBuffer {
    this.buffersCreated += 1;
    const channelData = new Float32Array(length);
    return {
      length,
      sampleRate,
      numberOfChannels: 1,
      duration: length / sampleRate,
      getChannelData: () => channelData,
    } as unknown as AudioBuffer;
  }

  createBufferSource(): MockBufferSourceNode {
    const node: MockBufferSourceNode = {
      kind: 'bufferSource',
      buffer: null,
      startedAt: null,
      stoppedAt: null,
      onended: null,
      connectedTo: [],
      connect(dest) {
        node.connectedTo.push(dest);
        return dest;
      },
      start(when = 0) {
        node.startedAt = when;
      },
      stop(when = 0) {
        node.stoppedAt = when;
      },
    };
    this.bufferSources.push(node);
    return node;
  }

  createBiquadFilter(): MockBiquadFilterNode {
    const node: MockBiquadFilterNode = {
      kind: 'filter',
      type: 'lowpass',
      frequency: createMockAudioParam(1000),
      Q: createMockAudioParam(1),
      connectedTo: [],
      connect(dest) {
        node.connectedTo.push(dest);
        return dest;
      },
    };
    this.filters.push(node);
    return node;
  }
}

function createMemoryStorage(initial: Record<string, string> = {}): StorageLike & {
  data: Map<string, string>;
} {
  const data = new Map<string, string>(Object.entries(initial));
  return {
    data,
    getItem(key: string) {
      return data.has(key) ? data.get(key)! : null;
    },
    setItem(key: string, value: string) {
      data.set(key, value);
    },
  };
}

describe('ProceduralAudioEngine (src/systems/audioSfx.ts)', () => {
  it('is SSR/Node-safe and gracefully no-ops when AudioContext is unavailable', () => {
    const engine = new ProceduralAudioEngine({
      audioContextFactory: () => null,
      storage: null,
      autoAttachUnlock: false,
    });

    expect(() => engine.unlock()).not.toThrow();
    expect(engine.unlock()).toBe(false);
    expect(engine.playElementalAttack('fire')).toBe(false);
    expect(engine.playHit('water', true)).toBe(false);
    expect(engine.playReaction('vaporizacion')).toBe(false);
    expect(engine.playUnitDeath(true)).toBe(false);
    expect(engine.playUpgrade()).toBe(false);
    expect(engine.playEvolution()).toBe(false);
    expect(engine.playBuildComplete()).toBe(false);
    expect(engine.playUi('click')).toBe(false);
    expect(engine.playWaveAlert(true)).toBe(false);
    expect(engine.playVictory()).toBe(false);
    expect(engine.playDefeat()).toBe(false);
  });

  it('routes Master Gain -> SFX Gain -> DynamicsCompressorNode -> destination and unlocks cleanly', () => {
    const mockCtx = new MockAudioContext('suspended');
    const engine = new ProceduralAudioEngine({
      audioContextFactory: () => mockCtx as unknown as AudioContext,
      storage: createMemoryStorage(),
      autoAttachUnlock: false,
    });

    expect(engine.unlock()).toBe(true);
    expect(mockCtx.resumeCalls).toBe(1);
    expect(mockCtx.state).toBe('running');

    // Bus topology verification
    expect(mockCtx.gains.length).toBeGreaterThanOrEqual(2);
    expect(mockCtx.compressors).toHaveLength(1);
    const [masterGain, sfxGain] = mockCtx.gains;
    const [limiter] = mockCtx.compressors;
    expect(masterGain.connectedTo).toContain(sfxGain);
    expect(sfxGain.connectedTo).toContain(limiter);
    expect(limiter.connectedTo).toContain(mockCtx.destination);
    expect(limiter.threshold.value).toBe(-12);
    expect(limiter.ratio.value).toBe(6);

    // Rejected resume never throws
    const failingCtx = new MockAudioContext('suspended');
    failingCtx.failResume = true;
    const engine2 = new ProceduralAudioEngine({
      audioContextFactory: () => failingCtx as unknown as AudioContext,
      storage: createMemoryStorage(),
      autoAttachUnlock: false,
    });
    expect(() => engine2.unlock()).not.toThrow();
    expect(failingCtx.resumeCalls).toBe(1);
  });

  it('persists preferences to localStorage, reloads them, and notifies subscribers', () => {
    const storage = createMemoryStorage();
    const mockCtx = new MockAudioContext('running');
    const engine = new ProceduralAudioEngine({
      audioContextFactory: () => mockCtx as unknown as AudioContext,
      storage,
      autoAttachUnlock: false,
    });

    expect(engine.getPrefs()).toEqual(DEFAULT_AUDIO_PREFS);
    expect(DEFAULT_AUDIO_PREFS.musicVolume).toBe(0.1);
    expect(getConfig('defaultMusicVolume')).toBe(0.1);

    const listener = vi.fn();
    const unsub = engine.subscribe(listener);

    engine.setMasterVolume(0.5);
    engine.setSfxVolume(0.4);
    engine.setMusicVolume(0.3);
    engine.setMusicMuted(true);
    expect(engine.toggleMute()).toBe(true);

    expect(listener).toHaveBeenCalledTimes(5);
    expect(listener).toHaveBeenLastCalledWith({
      muted: true,
      masterVolume: 0.5,
      sfxVolume: 0.4,
      musicMuted: true,
      musicVolume: 0.3,
    });

    // Stored under bastion_audio_prefs_v1 with prefsVersion
    const raw = storage.getItem(AUDIO_PREFS_STORAGE_KEY);
    expect(raw).not.toBeNull();
    expect(JSON.parse(raw!)).toEqual({
      muted: true,
      masterVolume: 0.5,
      sfxVolume: 0.4,
      musicMuted: true,
      musicVolume: 0.3,
      prefsVersion: AUDIO_PREFS_VERSION,
    });

    // Unsubscribe stops notifications
    unsub();
    engine.setMuted(false);
    expect(listener).toHaveBeenCalledTimes(5);

    // New engine instance hydrates saved preferences
    const reloaded = new ProceduralAudioEngine({
      audioContextFactory: () => new MockAudioContext('running') as unknown as AudioContext,
      storage,
      autoAttachUnlock: false,
    });
    expect(reloaded.getPrefs()).toEqual({
      muted: false,
      masterVolume: 0.5,
      sfxVolume: 0.4,
      musicMuted: true,
      musicVolume: 0.3,
    });
  });

  it('migrates legacy v1 untouched 0.22 musicVolume to 0.10 once while preserving explicit user overrides', () => {
    // 1. Legacy v1 record with untouched 0.22 default migrates to 0.10, preserving other settings
    const legacyStorage = createMemoryStorage({
      [AUDIO_PREFS_STORAGE_KEY]: JSON.stringify({
        muted: false,
        masterVolume: 0.7,
        sfxVolume: 0.55,
        musicMuted: true,
        musicVolume: 0.22,
      }),
    });
    const migrated = new ProceduralAudioEngine({
      audioContextFactory: () => new MockAudioContext('running') as unknown as AudioContext,
      storage: legacyStorage,
      autoAttachUnlock: false,
    });
    expect(migrated.getPrefs()).toEqual({
      muted: false,
      masterVolume: 0.7,
      sfxVolume: 0.55,
      musicMuted: true,
      musicVolume: 0.1,
    });
    expect(JSON.parse(legacyStorage.getItem(AUDIO_PREFS_STORAGE_KEY)!)).toEqual({
      muted: false,
      masterVolume: 0.7,
      sfxVolume: 0.55,
      musicMuted: true,
      musicVolume: 0.1,
      prefsVersion: 2,
    });

    // 2. If user explicitly sets musicVolume back to 0.22 after migration, v2 keeps it
    migrated.setMusicVolume(0.22);
    const reloadedExplicit = new ProceduralAudioEngine({
      audioContextFactory: () => new MockAudioContext('running') as unknown as AudioContext,
      storage: legacyStorage,
      autoAttachUnlock: false,
    });
    expect(reloadedExplicit.getPrefs().musicVolume).toBe(0.22);

    // 3. Legacy v1 record with explicit custom musicVolume (e.g. 0.75) is untouched
    const customLegacyStorage = createMemoryStorage({
      [AUDIO_PREFS_STORAGE_KEY]: JSON.stringify({
        muted: false,
        masterVolume: 0.85,
        sfxVolume: 0.65,
        musicMuted: false,
        musicVolume: 0.75,
      }),
    });
    const preserved = new ProceduralAudioEngine({
      audioContextFactory: () => new MockAudioContext('running') as unknown as AudioContext,
      storage: customLegacyStorage,
      autoAttachUnlock: false,
    });
    expect(preserved.getPrefs().musicVolume).toBe(0.75);
  });

  it('clamps volumes strictly to [0, 1] and ignores non-finite values or corrupt storage', () => {
    const storage = createMemoryStorage({
      [AUDIO_PREFS_STORAGE_KEY]: '{not-valid-json',
    });
    const mockCtx = new MockAudioContext('running');
    const engine = new ProceduralAudioEngine({
      audioContextFactory: () => mockCtx as unknown as AudioContext,
      storage,
      autoAttachUnlock: false,
    });

    // Falls back cleanly on corrupt JSON
    expect(engine.getPrefs()).toEqual(DEFAULT_AUDIO_PREFS);

    engine.setMasterVolume(2.5);
    expect(engine.getPrefs().masterVolume).toBe(1);
    engine.setMasterVolume(-0.4);
    expect(engine.getPrefs().masterVolume).toBe(0);
    engine.setMasterVolume(Number.NaN);
    expect(engine.getPrefs().masterVolume).toBe(0);
    engine.setMasterVolume(Number.POSITIVE_INFINITY);
    expect(engine.getPrefs().masterVolume).toBe(0);

    engine.setSfxVolume(1.8);
    expect(engine.getPrefs().sfxVolume).toBe(1);
    engine.setSfxVolume(-5);
    expect(engine.getPrefs().sfxVolume).toBe(0);

    engine.setMusicVolume(99);
    expect(engine.getPrefs().musicVolume).toBe(1);
    engine.setMusicVolume(-1);
    expect(engine.getPrefs().musicVolume).toBe(0);

    // Zero volume suppresses sound synthesis
    expect(engine.playUi('click')).toBe(false);
    expect(mockCtx.oscillators).toHaveLength(0);
  });

  it('suppresses all SFX when muted and restores audio when unmuted', () => {
    const mockCtx = new MockAudioContext('running');
    let now = 1000;
    const engine = new ProceduralAudioEngine({
      audioContextFactory: () => mockCtx as unknown as AudioContext,
      storage: createMemoryStorage(),
      nowMs: () => now,
      autoAttachUnlock: false,
    });

    engine.unlock();
    engine.setMuted(true);
    expect(mockCtx.gains[0].gain.value).toBe(0);
    expect(mockCtx.gains[1].gain.value).toBe(0);

    expect(engine.playElementalAttack('lightning')).toBe(false);
    expect(engine.playHit('fire', true)).toBe(false);
    expect(engine.playReaction('sobrecarga')).toBe(false);
    expect(engine.playVictory()).toBe(false);
    expect(mockCtx.oscillators).toHaveLength(0);
    expect(mockCtx.bufferSources).toHaveLength(0);

    // Unmute restores gain and allows sounds to play
    expect(engine.toggleMute()).toBe(false);
    expect(mockCtx.gains[0].gain.value).toBe(DEFAULT_AUDIO_PREFS.masterVolume);
    expect(mockCtx.gains[1].gain.value).toBe(DEFAULT_AUDIO_PREFS.sfxVolume);

    now += 200;
    expect(engine.playElementalAttack('lightning')).toBe(true);
    expect(mockCtx.oscillators.length).toBeGreaterThan(0);
  });

  it('enforces per-event cooldown throttling (45–80ms) without blocking unrelated categories', () => {
    const mockCtx = new MockAudioContext('running');
    let now = 5000;
    const engine = new ProceduralAudioEngine({
      audioContextFactory: () => mockCtx as unknown as AudioContext,
      storage: createMemoryStorage(),
      nowMs: () => now,
      autoAttachUnlock: false,
    });

    // First fire attack plays
    expect(engine.playElementalAttack('fire')).toBe(true);
    const oscCountAfterFirst = mockCtx.oscillators.length;

    // Repeated within 30ms is throttled
    now += 30;
    expect(engine.playElementalAttack('fire')).toBe(false);
    expect(mockCtx.oscillators.length).toBe(oscCountAfterFirst);

    // Different element is NOT blocked by fire cooldown
    expect(engine.playElementalAttack('water')).toBe(true);
    expect(mockCtx.oscillators.length).toBeGreaterThan(oscCountAfterFirst);

    // After cooldown window (>= 55ms from first fire), fire can play again
    now += 30; // total 60ms since first fire
    expect(engine.playElementalAttack('fire')).toBe(true);

    // Hit cooldown (45ms)
    expect(engine.playHit('plant', false)).toBe(true);
    now += 20;
    expect(engine.playHit('plant', false)).toBe(false);
    now += 30;
    expect(engine.playHit('plant', false)).toBe(true);
  });

  it('enforces global active voice cap (maxVoices = 10) and frees slots on completion', () => {
    const mockCtx = new MockAudioContext('running');
    let now = 10_000;
    const engine = new ProceduralAudioEngine({
      audioContextFactory: () => mockCtx as unknown as AudioContext,
      storage: createMemoryStorage(),
      nowMs: () => now,
      maxVoices: DEFAULT_MAX_VOICES,
      autoAttachUnlock: false,
    });

    expect(engine.getMaxVoices()).toBe(10);

    // Play 10 distinct long-enough categories at the same timestamp
    const triggers = [
      () => engine.playElementalAttack('fire'),
      () => engine.playElementalAttack('water'),
      () => engine.playElementalAttack('plant'),
      () => engine.playElementalAttack('lightning'),
      () => engine.playElementalAttack('siege'),
      () => engine.playElementalAttack('arcane'),
      () => engine.playReaction('vaporizacion'),
      () => engine.playReaction('sobrecarga'),
      () => engine.playUpgrade(),
      () => engine.playWaveAlert(false),
    ];

    for (const trigger of triggers) {
      expect(trigger()).toBe(true);
    }
    expect(engine.getActiveVoiceCount()).toBe(10);

    // 11th concurrent voice MUST be rejected
    const oscBeforeCap = mockCtx.oscillators.length;
    expect(engine.playReaction('electrocucion')).toBe(false);
    expect(mockCtx.oscillators.length).toBe(oscBeforeCap);
    expect(engine.getActiveVoiceCount()).toBe(10);

    // Releasing one voice via onended frees a slot immediately
    const endedNode = mockCtx.oscillators.find((o) => o.onended !== null);
    expect(endedNode).toBeDefined();
    endedNode!.onended!();
    expect(engine.getActiveVoiceCount()).toBe(9);
    expect(engine.playReaction('electrocucion')).toBe(true);
    expect(engine.getActiveVoiceCount()).toBe(10);

    // Advancing clock beyond all voice durations clears expired voices
    now += 1500;
    expect(engine.getActiveVoiceCount()).toBe(0);
    expect(engine.playVictory()).toBe(true);
  });

  it('applies micro pitch variation strictly within ±8–12% (0.89..1.11) on gameplay SFX', () => {
    // Test deterministic min/mid/max boundaries on a known base frequency (arcane starts at 660Hz)
    const testAtRandom = (r: number) => {
      const mockCtx = new MockAudioContext('running');
      const engine = new ProceduralAudioEngine({
        audioContextFactory: () => mockCtx as unknown as AudioContext,
        storage: createMemoryStorage(),
        random: () => r,
        autoAttachUnlock: false,
      });
      expect(engine.playElementalAttack('arcane')).toBe(true);
      return mockCtx.oscillators[0].frequency.setCalls[0].value;
    };

    const baseFreq = 660;
    const minFreq = testAtRandom(0);
    const midFreq = testAtRandom(0.5);
    const maxFreq = testAtRandom(1);

    expect(midFreq).toBeCloseTo(baseFreq, 5);
    expect(minFreq / baseFreq).toBeCloseTo(0.89, 5);
    expect(maxFreq / baseFreq).toBeCloseTo(1.11, 5);

    // Verify 100 varied samples stay strictly within [0.89, 1.11] and span ±8–12%
    const mockCtx = new MockAudioContext('running');
    let now = 0;
    let seed = 42;
    const prng = () => {
      seed = (seed * 1664525 + 1013904223) % 0x100000000;
      return seed / 0x100000000;
    };
    const engine = new ProceduralAudioEngine({
      audioContextFactory: () => mockCtx as unknown as AudioContext,
      storage: createMemoryStorage(),
      nowMs: () => now,
      random: prng,
      autoAttachUnlock: false,
    });

    const ratios: number[] = [];
    for (let i = 0; i < 100; i++) {
      now += 250;
      const prevCount = mockCtx.oscillators.length;
      expect(engine.playElementalAttack('lightning')).toBe(true);
      const startFreq = mockCtx.oscillators[prevCount].frequency.setCalls[0].value;
      const ratio = startFreq / 2100;
      expect(ratio).toBeGreaterThanOrEqual(0.8899);
      expect(ratio).toBeLessThanOrEqual(1.1101);
      ratios.push(ratio);
    }
    const minRatio = Math.min(...ratios);
    const maxRatio = Math.max(...ratios);
    expect(minRatio).toBeLessThan(0.92); // at least -8% reach
    expect(maxRatio).toBeGreaterThan(1.08); // at least +8% reach
  });

  it('synthesizes distinct procedural sounds for every element, reaction, death, UI, and fanfare', () => {
    const mockCtx = new MockAudioContext('running');
    let now = 0;
    const engine = new ProceduralAudioEngine({
      audioContextFactory: () => mockCtx as unknown as AudioContext,
      storage: createMemoryStorage(),
      nowMs: () => now,
      autoAttachUnlock: false,
    });

    const elements: ElementType[] = [
      'worker',
      'fire',
      'water',
      'plant',
      'lightning',
      'siege',
      'arcane',
    ];
    for (const el of elements) {
      now += 300;
      expect(engine.playElementalAttack(el)).toBe(true);
      now += 300;
      expect(engine.playHit(el, false)).toBe(true);
    }

    // Critical hit adds resonant harmonic ping oscillators compared to non-crit
    now += 300;
    const beforeNormalHit = mockCtx.oscillators.length;
    engine.playHit('fire', false);
    const normalHitOscs = mockCtx.oscillators.length - beforeNormalHit;

    now += 300;
    const beforeCritHit = mockCtx.oscillators.length;
    engine.playHit('fire', true);
    const critHitOscs = mockCtx.oscillators.length - beforeCritHit;
    expect(critHitOscs).toBeGreaterThan(normalHitOscs);

    const reactions = [
      'vaporizacion',
      'sobrecarga',
      'electrocucion',
      'incendio_vivo',
      'raiz_cristalina',
      'resonancia_arcana',
      'custom_reaction',
    ];
    for (const r of reactions) {
      now += 500;
      expect(engine.playReaction(r)).toBe(true);
    }

    now += 600;
    expect(engine.playUnitDeath(false)).toBe(true);
    now += 600;
    expect(engine.playUnitDeath(true)).toBe(true);
    now += 700;
    expect(engine.playUpgrade()).toBe(true);
    now += 900;
    expect(engine.playEvolution()).toBe(true);
    now += 500;
    expect(engine.playBuildComplete()).toBe(true);

    for (const uiKind of ['click', 'hover', 'select', 'order', 'error'] as const) {
      now += 300;
      expect(engine.playUi(uiKind)).toBe(true);
    }

    now += 900;
    expect(engine.playWaveAlert(false)).toBe(true);
    now += 1000;
    expect(engine.playWaveAlert(true)).toBe(true);
    now += 1200;
    expect(engine.playVictory()).toBe(true);
    now += 1200;
    expect(engine.playDefeat()).toBe(true);

    // Cached white-noise buffer allocated only once across all noise bursts
    expect(mockCtx.buffersCreated).toBe(1);
  });

  it('exposes a backwards-compatible legacyGameAudioAdapter matching existing gameAudio methods', () => {
    const mockCtx = new MockAudioContext('running');
    let now = 0;
    const engine = new ProceduralAudioEngine({
      audioContextFactory: () => mockCtx as unknown as AudioContext,
      storage: createMemoryStorage(),
      nowMs: () => now,
      autoAttachUnlock: false,
    });
    const adapter = createLegacyGameAudioAdapter(engine);

    expect(adapter.isMuted()).toBe(false);
    expect(adapter.getMuteState()).toBe(false);

    adapter.setVolume(0.55);
    expect(engine.getPrefs().sfxVolume).toBeCloseTo(0.55, 5);

    const before = mockCtx.oscillators.length;
    adapter.playCrispClick();
    now += 150;
    adapter.playArcadeLaser();
    now += 250;
    adapter.playExplosion();
    now += 350;
    adapter.playPowerUp();
    now += 500;
    adapter.playHit('fire', true);
    now += 300;
    adapter.playConfirmSelect();
    now += 250;
    adapter.playErrorBuzz();
    now += 300;
    adapter.playLevelUpStinger();
    now += 900;
    adapter.playVictory();
    now += 1200;
    adapter.playDefeat();
    expect(mockCtx.oscillators.length).toBeGreaterThan(before);

    expect(adapter.toggleMute()).toBe(true);
    expect(adapter.isMuted()).toBe(true);
    expect(adapter.getMuteState()).toBe(true);
    adapter.setMuted(false);
    expect(adapter.isMuted()).toBe(false);
  });
});
