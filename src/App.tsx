// tslint:disable
/* eslint-disable */
import {
  ChevronLeft,
  ChevronRight,
  HelpCircle,
  Menu,
  Pause,
  Play,
  Settings,
  Shield,
  Sparkles,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import React, {useCallback, useEffect, useRef, useState} from 'react';
import {HeroConfigModal} from './components/HeroConfigModal';
import {MatchSummaryModal} from './components/MatchSummaryModal';
import {PerfOverlay} from './components/PerfOverlay';
import {SettingsPauseModal} from './components/SettingsPauseModal';
import {
  SynergyBanner,
  type SynergyBannerIconKind,
} from './components/SynergyBanner';
import {
  SynergyTooltip,
  type SynergyGuideEntry,
} from './components/SynergyTooltip';
import {TrailingHealthBar} from './components/TrailingHealthBar';
import {
  BUILDING_SPECS,
  BuildingKind,
  ElementType,
  ERA_SPECS,
  EraLevel,
  getConfig,
  getLevelSpec,
  HERO_REVIVE_COST,
  HeroId,
  isHeroUnitKind,
  isPetUnitKind,
  MAP_TYPE_SPECS,
  MapTypeId,
  PetId,
  PLAYER_HERO_IDS,
  PLAYER_PET_IDS,
  RESOURCE_LABELS,
  ResourceCost,
  THEME,
  TOTAL_LEVELS,
  UNIT_SPECS,
  UnitKind,
  UPGRADE_SPECS,
  UpgradeId,
} from './constants';
import {
  advanceFactionEra,
  ASSETS_MANIFEST,
  buildHudSnapshot,
  canAfford,
  createInitialWorld,
  createSpriteRenderers,
  createTerrainCanvas,
  findBuildingAt,
  findUnitAt,
  getFogStateAt,
  issueContextualOrder,
  placeBuildingAt,
  queueUnitTraining,
  releaseWorldResources,
  renderBattlefield,
  renderMinimap,
  researchFactionUpgrade,
  reviveFactionHero,
  selectVisibleUnitsOfKind,
  updateWorld,
} from './rtsEngine';
import {HudSnapshot, RTSWorld} from './rtsTypes';
import {SpriteRenderer} from './SpriteRenderer';
import {type AudioPrefs, sfxEngine} from './systems/audioSfx';
import {REACTION_LIST} from './systems/elementalReactions';
import {
  type HeroBuildConfig,
  sanitizeHeroBuild,
} from './systems/heroCustomization';
import {FrameLoopController, perfTelemetry} from './systems/perfEngine';
import {
  commitMatchToProfile,
  loadPlayerProfile,
  updatePlayerPrefs,
} from './systems/playerProfile';
import {setVfxPreferences} from './systems/vfxJuice';
import type {WaveEventType} from './systems/waveEvents';
import {createTouchState, useTouchMode, useTouchReset} from './TouchControls';
import BackgroundMusic from './utils/BackgroundMusic';
import {
  clamp,
  gameAudio,
  GameState,
  MenuOverlay,
  prepareCanvas,
  useAssets,
  useAutoFocus,
  useInput,
  useIsMobile,
} from './utils/helper';
import {
  usePlayground,
  usePlaygroundGameLifecycle,
  usePlaygroundResume,
  useRpc,
} from './utils/usePlayground';

const BACKGROUND_MUSIC_URL = 'assets/audio/bgm_battlefield.mp3';
const BEST_SCORE_STORAGE_KEY = 'bastion_elemental_best_score_v1';
const COMPLETED_LEVELS_STORAGE_KEY = 'bastion_elemental_completed_levels_v1';

const ELEMENT_FORMULA_LABELS: Record<ElementType | 'any', string> = {
  fire: 'Fuego',
  water: 'Agua',
  plant: 'Planta',
  lightning: 'Rayo',
  siege: 'Asedio',
  arcane: 'Arcano',
  worker: 'Constructor',
  any: 'Elemento',
};

const SYNERGY_GUIDE_ITEMS: SynergyGuideEntry[] = REACTION_LIST.map((rx) => ({
  id: rx.id,
  name: rx.name,
  elements: [rx.elements[0], rx.elements[1]],
  formula: `${ELEMENT_FORMULA_LABELS[rx.elements[0]]} + ${ELEMENT_FORMULA_LABELS[rx.elements[1]]}`,
  effect: rx.shortDescription,
  color: rx.color,
}));

function getWaveEventIcon(type: WaveEventType): SynergyBannerIconKind {
  switch (type) {
    case 'tormenta_eclipse':
      return 'storm';
    case 'asalto_elite':
      return 'elite';
    case 'lluvia_polvo':
      return 'polvo';
    case 'campeon_abisal':
      return 'boss';
    default:
      return 'spark';
  }
}

const CONSTRUCTIBLE_BUILDINGS: BuildingKind[] = [
  'refugio',
  'almacen',
  'dojo',
  'muralla',
  'santuario',
  'laboratorio',
  'torre',
  'torre_infernal',
  'obelisco',
];

const SELECTABLE_MAP_TYPES: MapTypeId[] = [
  'random',
  'bosque',
  'rios',
  'hielo',
  'volcan',
  'pantano',
];

interface CustomWindow extends Window {
  canHandleBackKey?: boolean;
}

function formatCostShort(cost: ResourceCost): string {
  const parts: string[] = [];
  if (cost.bayas > 0) parts.push(`${cost.bayas}B`);
  if (cost.madera > 0) parts.push(`${cost.madera}M`);
  if (cost.piedra > 0) parts.push(`${cost.piedra}P`);
  if (cost.polvo > 0) parts.push(`${cost.polvo}E`);
  return parts.join(' ');
}

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const minimapRef = useRef<HTMLCanvasElement>(null);
  const frameLoopRef = useRef<FrameLoopController | null>(null);
  const terrainCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const fogCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const spriteRenderersRef = useRef<Record<string, SpriteRenderer> | null>(
    null,
  );
  const worldRef = useRef<RTSWorld | null>(null);
  const initialProfileRef = useRef(loadPlayerProfile());

  // --- GLOBAL PAUSE / MENU / SPEED / AUDIO / ACCESSIBILITY STATE ---
  const lastCancelRef = useRef(false);
  const matchCommittedRef = useRef(false);
  const [isGameMenuOpen, setIsGameMenuOpen] = useState(false);
  const [isHowToPlayOpen, setIsHowToPlayOpen] = useState(false);
  const [isHeroConfigOpen, setIsHeroConfigOpen] = useState(false);
  const [isSimPaused, setIsSimPaused] = useState(false);
  const [simSpeed, setSimSpeed] = useState<1 | 2>(
    () => initialProfileRef.current.prefs.defaultSpeed,
  );
  const [audioPrefs, setAudioPrefs] = useState<AudioPrefs>(() =>
    sfxEngine.getPrefs(),
  );
  const [reduceMotion, setReduceMotion] = useState<boolean>(
    () => initialProfileRef.current.prefs.reduceMotion,
  );
  const [reduceParticles, setReduceParticles] = useState<boolean>(
    () => initialProfileRef.current.prefs.reduceParticles,
  );
  const [assistOn, setAssistOn] = useState(false);
  const [touchBoxMode, setTouchBoxMode] = useState(false);
  const [bestScore, setBestScore] = useState<number>(() => {
    const profileBest = initialProfileRef.current.bestScore;
    try {
      const saved = window.localStorage.getItem(BEST_SCORE_STORAGE_KEY);
      const legacyBest = saved ? Math.max(0, Number(saved) || 0) : 0;
      return Math.max(profileBest, legacyBest);
    } catch {
      return profileBest;
    }
  });
  const [matchSummaryMeta, setMatchSummaryMeta] = useState<{
    isNewRecord: boolean;
    bestScore: number;
  }>({isNewRecord: false, bestScore: initialProfileRef.current.bestScore});
  const [completedLevels, setCompletedLevels] = useState<number[]>(() => {
    try {
      const raw = window.localStorage.getItem(COMPLETED_LEVELS_STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed)
        ? parsed.filter((n) => typeof n === 'number')
        : [];
    } catch {
      return [];
    }
  });

  const isGameMenuOpenRef = useRef(isGameMenuOpen);
  isGameMenuOpenRef.current = isGameMenuOpen;
  const isHowToPlayOpenRef = useRef(isHowToPlayOpen);
  isHowToPlayOpenRef.current = isHowToPlayOpen;
  const isHeroConfigOpenRef = useRef(isHeroConfigOpen);
  isHeroConfigOpenRef.current = isHeroConfigOpen;
  const isSimPausedRef = useRef(isSimPaused);
  isSimPausedRef.current = isSimPaused;
  const simSpeedRef = useRef(simSpeed);
  simSpeedRef.current = simSpeed;
  const reduceMotionRef = useRef(reduceMotion);
  reduceMotionRef.current = reduceMotion;
  const reduceParticlesRef = useRef(reduceParticles);
  reduceParticlesRef.current = reduceParticles;
  const bestScoreRef = useRef(bestScore);
  bestScoreRef.current = bestScore;
  const assistOnRef = useRef(assistOn);
  assistOnRef.current = assistOn;
  const touchBoxModeRef = useRef(touchBoxMode);
  touchBoxModeRef.current = touchBoxMode;

  // --- PLAYGROUND SDK INTEGRATION ---
  const {sdk, isReady} = usePlayground();
  const [exitChat] = useRpc<Record<string, unknown>, void>('ExitChat');

  // --- ASSETS ---
  const {assets, isReady: assetsReady} = useAssets(ASSETS_MANIFEST);

  const canvasWidth = getConfig('baseCanvasWidth') as number;
  const canvasHeight = getConfig('baseCanvasHeight') as number;

  if (!frameLoopRef.current) {
    frameLoopRef.current = new FrameLoopController({
      maxDt: 0.05,
      fixedStepSec: getConfig('stepMs') / 1000,
      maxSubSteps: getConfig('maxSubSteps'),
    });
  }
  if (!spriteRenderersRef.current) {
    spriteRenderersRef.current = createSpriteRenderers();
  }

  // Load distinctive pixel-fantasy Google Fonts
  useEffect(() => {
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href =
      'https://fonts.googleapis.com/css2?family=Chakra+Petch:wght@500;600;700&family=Silkscreen:wght@400;700&display=swap';
    document.head.appendChild(link);
    return () => {
      document.head.removeChild(link);
    };
  }, []);

  // Subscribe to persistent procedural audio preferences & unlock Web Audio on first gesture
  useEffect(() => {
    const unsubscribe = sfxEngine.subscribe((next) => {
      setAudioPrefs(next);
    });
    const unlockOnce = () => {
      sfxEngine.unlock();
    };
    window.addEventListener('pointerdown', unlockOnce, {
      once: true,
      passive: true,
    });
    window.addEventListener('keydown', unlockOnce, {
      once: true,
      passive: true,
    });
    return () => {
      unsubscribe();
      window.removeEventListener('pointerdown', unlockOnce);
      window.removeEventListener('keydown', unlockOnce);
    };
  }, []);

  // Keep world VFX accessibility preferences in sync whenever toggled
  useEffect(() => {
    if (worldRef.current) {
      setVfxPreferences(worldRef.current.vfx, {
        reduceMotion,
        reduceParticles,
      });
    }
  }, [reduceMotion, reduceParticles]);

  // Responsive layout hint (never used to gate touch controls or keyboard)
  const isMobileLayout = useIsMobile();

  // Touch input modality tracking (active input, never gated by useIsMobile)
  const touchRef = useRef(createTouchState());
  const showTouchControls = useTouchMode(touchRef);

  // Do not remove: Playground save/resume
  const {initialLevel, initialScore, persistenceEnabled, autoStartPending} =
    usePlaygroundResume({
      isReady,
      assetsReady,
      onAutoStart: () => {
        if (gameStateRef.current.status === 'START') {
          initGame();
        }
      },
    });

  const startLevel = Math.min(initialLevel, TOTAL_LEVELS);
  const startScore = initialScore;
  const [selectedLevel, setSelectedLevel] = useState<number>(startLevel);
  const selectedLevelRef = useRef(selectedLevel);
  selectedLevelRef.current = selectedLevel;
  const [selectedMapType, setSelectedMapType] = useState<MapTypeId>(() => {
    const saved = initialProfileRef.current.prefs.lastMap as
      | MapTypeId
      | undefined;
    return saved && SELECTABLE_MAP_TYPES.includes(saved) ? saved : 'bosque';
  });
  const selectedMapTypeRef = useRef<MapTypeId>(selectedMapType);
  selectedMapTypeRef.current = selectedMapType;
  const [selectedHero, setSelectedHero] = useState<HeroId>(() => {
    const saved = initialProfileRef.current.prefs.lastHero as HeroId | undefined;
    return saved && PLAYER_HERO_IDS.includes(saved) ? saved : 'ignis';
  });
  const selectedHeroRef = useRef<HeroId>(selectedHero);
  selectedHeroRef.current = selectedHero;
  const [selectedHeroBuild, setSelectedHeroBuild] = useState<HeroBuildConfig>(
    () => sanitizeHeroBuild(initialProfileRef.current.prefs.heroBuild),
  );
  const selectedHeroBuildRef = useRef<HeroBuildConfig>(selectedHeroBuild);
  selectedHeroBuildRef.current = selectedHeroBuild;
  const [selectedPet, setSelectedPet] = useState<PetId>(() => {
    const saved = initialProfileRef.current.prefs.lastPet as PetId | undefined;
    return saved && PLAYER_PET_IDS.includes(saved) ? saved : 'fenix_brasita';
  });
  const selectedPetRef = useRef<PetId>(selectedPet);
  selectedPetRef.current = selectedPet;

  const levelStartScoreRef = useRef(startScore);
  const prevLevelRef = useRef(startLevel);
  const runWonRef = useRef(false);

  const [gameState, setGameState] = useState<GameState>({
    status: 'START',
    score: startScore,
    level: startLevel,
  });

  const gameStateRef = useRef(gameState);
  gameStateRef.current = gameState;

  useTouchReset(touchRef, gameState.status, showTouchControls, isGameMenuOpen);

  // HUD snapshot state synced at ~10Hz (never per-frame React re-render)
  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const hudSyncTimerRef = useRef(0);
  const actionDockRef = useRef<HTMLDivElement>(null);
  const [dockScroll, setDockScroll] = useState({left: false, right: false});

  const updateDockScroll = useCallback(() => {
    const el = actionDockRef.current;
    if (!el) {
      setDockScroll((prev) =>
        prev.left || prev.right ? {left: false, right: false} : prev,
      );
      return;
    }
    const left = el.scrollLeft > 4;
    const right = el.scrollLeft + el.clientWidth < el.scrollWidth - 4;
    setDockScroll((prev) =>
      prev.left === left && prev.right === right ? prev : {left, right},
    );
  }, []);

  const scrollActionDock = useCallback(
    (direction: -1 | 1) => {
      const el = actionDockRef.current;
      if (!el) return;
      const step = Math.max(160, Math.round(el.clientWidth * 0.65));
      el.scrollBy({left: direction * step, behavior: 'smooth'});
      gameAudio.playCrispClick();
    },
    [],
  );

  useEffect(() => {
    const el = actionDockRef.current;
    if (!el) return;
    updateDockScroll();
    const rafId = window.requestAnimationFrame(updateDockScroll);
    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(updateDockScroll);
      ro.observe(el);
    }
    window.addEventListener('resize', updateDockScroll);
    return () => {
      window.cancelAnimationFrame(rafId);
      ro?.disconnect();
      window.removeEventListener('resize', updateDockScroll);
    };
  }, [
    updateDockScroll,
    gameState.status,
    hud?.selection.kind,
    hud?.selection.buildingKind,
    hud?.selection.hasBruto,
    hud?.era,
    showTouchControls,
  ]);

  // Pointer interaction refs for canvas RTS controls
  const dragRef = useRef<{
    active: boolean;
    mode: 'select' | 'pan' | 'none';
    pointerId: number | null;
    startX: number;
    startY: number;
    currX: number;
    currY: number;
    camStartX: number;
    camStartY: number;
    moved: boolean;
  }>({
    active: false,
    mode: 'none',
    pointerId: null,
    startX: 0,
    startY: 0,
    currX: 0,
    currY: 0,
    camStartX: 0,
    camStartY: 0,
    moved: false,
  });
  const hoverWorldRef = useRef<{x: number; y: number} | null>(null);
  const pointerCanvasPosRef = useRef<{x: number; y: number; inside: boolean}>({
    x: canvasWidth / 2,
    y: canvasHeight / 2,
    inside: false,
  });
  const minimapDragRef = useRef(false);
  const lastUnitClickRef = useRef<{
    unitId: string;
    kind: UnitKind;
    time: number;
  }>({unitId: '', kind: 'bruto', time: 0});

  // Build world & terrain for selected level + map type + Hero + Pet + Hero Build
  const resetWorldState = useCallback(
    (
      levelToLoad?: number,
      mapTypeOverride?: MapTypeId,
      heroOverride?: HeroId,
      petOverride?: PetId,
      heroBuildOverride?: HeroBuildConfig,
    ) => {
      const targetLevel = levelToLoad ?? selectedLevelRef.current;
      const targetMap = mapTypeOverride ?? selectedMapTypeRef.current;
      const targetHero = heroOverride ?? selectedHeroRef.current;
      const targetPet = petOverride ?? selectedPetRef.current;
      const targetHeroBuild =
        heroBuildOverride ?? selectedHeroBuildRef.current;
      if (worldRef.current) {
        releaseWorldResources(worldRef.current);
      }
      const world = createInitialWorld(
        canvasWidth,
        canvasHeight,
        targetLevel,
        targetMap,
        undefined,
        targetHero,
        targetPet,
        targetHeroBuild,
      );
      setVfxPreferences(world.vfx, {
        reduceMotion: reduceMotionRef.current,
        reduceParticles: reduceParticlesRef.current,
      });
      worldRef.current = world;
      terrainCanvasRef.current = createTerrainCanvas(
        world.width,
        world.height,
        world.biome,
        world.mapSeed,
      );
      if (!fogCanvasRef.current) {
        const fc = document.createElement('canvas');
        fc.width = world.fogCols;
        fc.height = world.fogRows;
        fogCanvasRef.current = fc;
      } else {
        fogCanvasRef.current.width = world.fogCols;
        fogCanvasRef.current.height = world.fogRows;
      }
      setHud(buildHudSnapshot(world));
    },
    [canvasWidth, canvasHeight],
  );

  useEffect(() => {
    if (!worldRef.current) {
      resetWorldState();
    }
    return () => {
      if (worldRef.current) {
        releaseWorldResources(worldRef.current);
        worldRef.current = null;
      }
    };
  }, [resetWorldState]);

  useEffect(() => {
    if (gameState.level !== prevLevelRef.current) {
      prevLevelRef.current = gameState.level;
      levelStartScoreRef.current = gameStateRef.current.score;
    }
  }, [gameState.level]);

  useEffect(() => {
    if (gameState.status === 'VICTORY' || gameState.status === 'LEVEL_COMPLETE') {
      runWonRef.current = true;
      gameAudio.playVictoryFanfare();
      const cleared = gameState.level;
      setCompletedLevels((prev) => {
        if (prev.includes(cleared)) return prev;
        const next = [...prev, cleared].sort((a, b) => a - b);
        try {
          window.localStorage.setItem(
            COMPLETED_LEVELS_STORAGE_KEY,
            JSON.stringify(next),
          );
        } catch {
          // Ignore storage errors
        }
        return next;
      });
    } else if (gameState.status === 'GAME_OVER') {
      gameAudio.playDefeatMotif();
    }
    if (
      (gameState.status === 'VICTORY' ||
        gameState.status === 'LEVEL_COMPLETE' ||
        gameState.status === 'GAME_OVER') &&
      gameState.score > bestScore
    ) {
      setBestScore(gameState.score);
      try {
        window.localStorage.setItem(
          BEST_SCORE_STORAGE_KEY,
          String(gameState.score),
        );
      } catch {
        // Ignore storage errors
      }
    }
  }, [gameState.status, gameState.score, gameState.level, bestScore]);

  useEffect(() => {
    const canHandleBackKey =
      gameState.status !== 'START' ||
      isGameMenuOpen ||
      isHowToPlayOpen ||
      isHeroConfigOpen;
    (window as CustomWindow).canHandleBackKey = canHandleBackKey;
    if (window.parent && window.parent !== window) {
      window.parent.postMessage(
        {
          type: 'PLAYGROUND_CAN_HANDLE_BACK_KEY',
          value: canHandleBackKey,
        },
        '*',
      );
    }
  }, [gameState.status, isGameMenuOpen, isHowToPlayOpen, isHeroConfigOpen]);

  const inputRef = useInput(canvasRef, true, {
    width: canvasWidth,
    height: canvasHeight,
  });

  // --- Core Game Lifecycle ---
  const startRun = useCallback(
    (level: number, score: number) => {
      const clampedLevel = clamp(level, 1, TOTAL_LEVELS);
      levelStartScoreRef.current = score;
      prevLevelRef.current = clampedLevel;
      runWonRef.current = false;
      matchCommittedRef.current = false;
      frameLoopRef.current?.reset();
      setMatchSummaryMeta({isNewRecord: false, bestScore: bestScoreRef.current});
      setSelectedLevel(clampedLevel);
      setIsGameMenuOpen(false);
      setIsHowToPlayOpen(false);
      setIsHeroConfigOpen(false);
      setIsSimPaused(false);
      setTouchBoxMode(false);
      resetWorldState(clampedLevel);
      if (worldRef.current) {
        worldRef.current.score = score;
      }
      setGameState((prev) => ({
        ...prev,
        status: 'PLAYING',
        level: clampedLevel,
        score,
      }));
      gameAudio.playConfirmSelect();
      if (sdk) {
        sdk.startGame();
      }
    },
    [sdk, resetWorldState],
  );

  const initGame = useCallback(() => {
    if (persistenceEnabled && !runWonRef.current) {
      startRun(gameStateRef.current.level, levelStartScoreRef.current);
    } else {
      startRun(selectedLevelRef.current, 0);
    }
  }, [startRun, persistenceEnabled]);

  const startNextLevel = useCallback(() => {
    const nextLvl = Math.min(TOTAL_LEVELS, gameStateRef.current.level + 1);
    startRun(nextLvl, gameStateRef.current.score);
  }, [startRun]);

  const resetGame = useCallback(() => {
    startRun(1, 0);
  }, [startRun]);

  usePlaygroundGameLifecycle(gameState, sdk);

  // Auto-start when ?autoplay is in the URL
  const hasAutoplayed = useRef(false);
  useEffect(() => {
    if (
      !hasAutoplayed.current &&
      new URLSearchParams(window.location.search).has('autoplay')
    ) {
      hasAutoplayed.current = true;
      initGame();
    }
  }, [initGame]);

  // --- Camera Helpers ---
  const centerCameraOn = useCallback(
    (wx: number, wy: number) => {
      const world = worldRef.current;
      if (!world) return;
      world.camX = clamp(
        wx - canvasWidth / 2,
        0,
        Math.max(0, world.width - canvasWidth),
      );
      world.camY = clamp(
        wy - canvasHeight / 2,
        0,
        Math.max(0, world.height - canvasHeight),
      );
    },
    [canvasWidth, canvasHeight],
  );

  const centerOnBastion = useCallback(() => {
    const world = worldRef.current;
    if (!world) return;
    const bastion = world.buildings.find(
      (b) => b.faction === 'blue' && b.kind === 'bastion',
    );
    if (bastion) {
      centerCameraOn(bastion.x, bastion.y);
      world.selectedBuildingId = bastion.id;
      world.selectedUnitIds = [];
      world.placementKind = null;
      setHud(buildHudSnapshot(world));
      gameAudio.playCrispClick();
    }
  }, [centerCameraOn]);

  const selectHeroAndPet = useCallback(() => {
    const world = worldRef.current;
    if (!world) return;
    const hero = world.units.find(
      (u) => u.faction === 'blue' && isHeroUnitKind(u.kind),
    );
    if (!hero) {
      gameAudio.playErrorBuzz();
      return;
    }
    const pet = world.units.find(
      (u) => u.faction === 'blue' && isPetUnitKind(u.kind),
    );
    world.selectedUnitIds = pet ? [hero.id, pet.id] : [hero.id];
    world.selectedBuildingId = null;
    world.placementKind = null;
    centerCameraOn(hero.x, hero.y);
    setHud(buildHudSnapshot(world));
    gameAudio.playCrispClick();
  }, [centerCameraOn]);

  const handleReviveHero = () => {
    const world = worldRef.current;
    if (!world) return;
    reviveFactionHero(world, 'blue');
    setHud(buildHudSnapshot(world));
  };

  // Keyboard shortcuts for Space (quick pause), V (1x/2x speed), H (home base), Q (hero)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (gameStateRef.current.status !== 'PLAYING') return;
      if (isGameMenuOpenRef.current || isHowToPlayOpenRef.current) return;

      if (e.code === 'Space') {
        e.preventDefault();
        setIsSimPaused((p) => {
          if (p) frameLoopRef.current?.reset();
          return !p;
        });
        gameAudio.playCrispClick();
      } else if (e.key === 'v' || e.key === 'V') {
        setSimSpeed((s) => {
          const next: 1 | 2 = s === 1 ? 2 : 1;
          updatePlayerPrefs({defaultSpeed: next});
          return next;
        });
        gameAudio.playCrispClick();
      } else if (e.key === 'h' || e.key === 'H') {
        centerOnBastion();
      } else if (e.key === 'q' || e.key === 'Q') {
        selectHeroAndPet();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [centerOnBastion, selectHeroAndPet]);

  const selectAllCombatUnits = useCallback(() => {
    const world = worldRef.current;
    if (!world) return;
    const fighters = world.units.filter(
      (u) => u.faction === 'blue' && u.kind !== 'bruto',
    );
    if (fighters.length === 0) {
      gameAudio.playErrorBuzz();
      return;
    }
    world.selectedUnitIds = fighters.map((u) => u.id);
    world.selectedBuildingId = null;
    world.placementKind = null;
    centerCameraOn(fighters[0].x, fighters[0].y);
    setHud(buildHudSnapshot(world));
    gameAudio.playCrispClick();
  }, [centerCameraOn]);

  const selectBuildingByKind = useCallback(
    (kind: BuildingKind) => {
      const world = worldRef.current;
      if (!world) return;
      const b = world.buildings.find(
        (item) =>
          item.faction === 'blue' &&
          item.kind === kind &&
          !item.underConstruction,
      );
      if (!b) {
        gameAudio.playErrorBuzz();
        return;
      }
      world.selectedBuildingId = b.id;
      world.selectedUnitIds = [];
      world.placementKind = null;
      centerCameraOn(b.x, b.y);
      setHud(buildHudSnapshot(world));
      gameAudio.playCrispClick();
    },
    [centerCameraOn],
  );

  // --- Coordinate Mapping ---
  const clientToCanvas = useCallback(
    (clientX: number, clientY: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return {x: 0, y: 0};
      const rect = canvas.getBoundingClientRect();
      return {
        x: ((clientX - rect.left) / Math.max(1, rect.width)) * canvasWidth,
        y: ((clientY - rect.top) / Math.max(1, rect.height)) * canvasHeight,
      };
    },
    [canvasWidth, canvasHeight],
  );

  // --- Canvas Pointer Interaction (Desktop Mouse + Direct Mobile Touch) ---
  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (gameStateRef.current.status !== 'PLAYING') return;
    if (isGameMenuOpenRef.current || isHowToPlayOpenRef.current) return;
    const world = worldRef.current;
    if (!world) return;

    const pt = clientToCanvas(e.clientX, e.clientY);
    const wx = pt.x + world.camX;
    const wy = pt.y + world.camY;
    hoverWorldRef.current = {x: wx, y: wy};

    const isTouch = e.pointerType === 'touch' || e.pointerType === 'pen';

    // Right click on desktop -> cancel placement OR contextual order
    if (e.button === 2) {
      if (world.placementKind) {
        world.placementKind = null;
        gameAudio.playCrispClick();
        setHud(buildHudSnapshot(world));
        return;
      }
      issueContextualOrder(world, wx, wy, 0);
      setHud(buildHudSnapshot(world));
      return;
    }

    // Middle mouse button -> pan camera
    if (e.button === 1) {
      dragRef.current = {
        active: true,
        mode: 'pan',
        pointerId: e.pointerId,
        startX: pt.x,
        startY: pt.y,
        currX: pt.x,
        currY: pt.y,
        camStartX: world.camX,
        camStartY: world.camY,
        moved: false,
      };
      return;
    }

    // Building placement click/tap
    if (world.placementKind) {
      placeBuildingAt(world, 'blue', world.placementKind, wx, wy);
      setHud(buildHudSnapshot(world));
      return;
    }

    // Decide drag mode: Desktop left-drag draws selection box;
    // Touch drag pans camera UNLESS touchBoxMode is enabled!
    const mode: 'select' | 'pan' =
      isTouch && !touchBoxModeRef.current ? 'pan' : 'select';

    dragRef.current = {
      active: true,
      mode,
      pointerId: e.pointerId,
      startX: pt.x,
      startY: pt.y,
      currX: pt.x,
      currY: pt.y,
      camStartX: world.camX,
      camStartY: world.camY,
      moved: false,
    };

    try {
      if (e.currentTarget.isConnected) {
        e.currentTarget.setPointerCapture(e.pointerId);
      }
    } catch {
      // Ignore capture errors
    }
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const world = worldRef.current;
    if (!world) return;
    const pt = clientToCanvas(e.clientX, e.clientY);
    pointerCanvasPosRef.current = {x: pt.x, y: pt.y, inside: true};
    hoverWorldRef.current = {x: pt.x + world.camX, y: pt.y + world.camY};

    const drag = dragRef.current;
    if (!drag.active || drag.pointerId !== e.pointerId) return;
    drag.currX = pt.x;
    drag.currY = pt.y;
    const dist = Math.hypot(pt.x - drag.startX, pt.y - drag.startY);
    if (dist > 10) {
      drag.moved = true;
    }
    if (drag.mode === 'pan' && drag.moved) {
      world.camX = clamp(
        drag.camStartX - (pt.x - drag.startX),
        0,
        Math.max(0, world.width - canvasWidth),
      );
      world.camY = clamp(
        drag.camStartY - (pt.y - drag.startY),
        0,
        Math.max(0, world.height - canvasHeight),
      );
    }
  };

  const handleCanvasPointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const world = worldRef.current;
    const drag = dragRef.current;
    if (!world || !drag.active || drag.pointerId !== e.pointerId) return;

    const pt = clientToCanvas(e.clientX, e.clientY);
    const wx = pt.x + world.camX;
    const wy = pt.y + world.camY;
    const isTouch = e.pointerType === 'touch' || e.pointerType === 'pen';
    const hitPad = isTouch ? getConfig('touchHitPaddingPx') : 0;

    if (drag.mode === 'select' && drag.moved) {
      // Finalize green marquee box selection
      const x1 = Math.min(drag.startX, pt.x) + world.camX;
      const y1 = Math.min(drag.startY, pt.y) + world.camY;
      const x2 = Math.max(drag.startX, pt.x) + world.camX;
      const y2 = Math.max(drag.startY, pt.y) + world.camY;
      const picked = world.units.filter(
        (u) =>
          u.faction === 'blue' &&
          u.x >= x1 &&
          u.x <= x2 &&
          u.y >= y1 &&
          u.y <= y2,
      );
      if (picked.length > 0) {
        world.selectedUnitIds = picked.map((u) => u.id);
        world.selectedBuildingId = null;
        gameAudio.playCrispClick();
      }
      if (touchBoxModeRef.current) {
        setTouchBoxMode(false);
      }
    } else if (!drag.moved) {
      // Single click or tap
      const allyUnit = findUnitAt(world, wx, wy, 'blue', hitPad);
      const allyBld = !allyUnit
        ? findBuildingAt(world, wx, wy, 'blue', hitPad)
        : null;

      if (allyUnit) {
        const now = performance.now();
        const prevClick = lastUnitClickRef.current;
        const isDoubleClick =
          prevClick.kind === allyUnit.kind &&
          now - prevClick.time <= 380 &&
          (prevClick.unitId === allyUnit.id ||
            world.selectedUnitIds.includes(allyUnit.id));

        if (isDoubleClick) {
          selectVisibleUnitsOfKind(world, allyUnit.kind, canvasWidth, canvasHeight);
          lastUnitClickRef.current = {unitId: '', kind: allyUnit.kind, time: 0};
          gameAudio.playConfirmSelect();
        } else {
          world.selectedUnitIds = [allyUnit.id];
          world.selectedBuildingId = null;
          lastUnitClickRef.current = {
            unitId: allyUnit.id,
            kind: allyUnit.kind,
            time: now,
          };
          gameAudio.playCrispClick();
        }
      } else if (allyBld) {
        // On touch, if Bruto workers are selected and tap an under-construction/damaged building -> build it!
        const hasSelectedBruto = world.units.some(
          (u) =>
            u.faction === 'blue' &&
            u.kind === 'bruto' &&
            world.selectedUnitIds.includes(u.id),
        );
        if (
          isTouch &&
          hasSelectedBruto &&
          (allyBld.underConstruction || allyBld.hp < allyBld.maxHp)
        ) {
          issueContextualOrder(world, wx, wy, hitPad);
        } else {
          world.selectedBuildingId = allyBld.id;
          world.selectedUnitIds = [];
          gameAudio.playCrispClick();
        }
      } else if (isTouch && world.selectedUnitIds.length > 0) {
        // Touch contextual tap: attack enemy / gather resource / move to ground!
        issueContextualOrder(world, wx, wy, hitPad);
      } else {
        // Inspect visible enemy unit/building or clear selection
        const enemyUnit = findUnitAt(world, wx, wy, 'red', hitPad);
        const enemyBld = !enemyUnit
          ? findBuildingAt(world, wx, wy, 'red', hitPad)
          : null;
        if (enemyUnit && getFogStateAt(world, enemyUnit.x, enemyUnit.y) === 2) {
          world.selectedUnitIds = [enemyUnit.id];
          world.selectedBuildingId = null;
          gameAudio.playCrispClick();
        } else if (
          enemyBld &&
          getFogStateAt(world, enemyBld.x, enemyBld.y) >= 1
        ) {
          world.selectedBuildingId = enemyBld.id;
          world.selectedUnitIds = [];
          gameAudio.playCrispClick();
        } else {
          world.selectedUnitIds = [];
          world.selectedBuildingId = null;
        }
      }
    }

    drag.active = false;
    drag.pointerId = null;
    drag.mode = 'none';
    setHud(buildHudSnapshot(world));
  };

  const handleMinimapPointer = (
    e: React.PointerEvent<HTMLCanvasElement>,
    isDown: boolean,
  ) => {
    const mm = minimapRef.current;
    const world = worldRef.current;
    if (!mm || !world) return;
    if (isDown) {
      minimapDragRef.current = true;
      try {
        if (e.currentTarget.isConnected) {
          e.currentTarget.setPointerCapture(e.pointerId);
        }
      } catch {
        // ignore
      }
    }
    if (!minimapDragRef.current) return;
    const rect = mm.getBoundingClientRect();
    const rx = clamp((e.clientX - rect.left) / Math.max(1, rect.width), 0, 1);
    const ry = clamp((e.clientY - rect.top) / Math.max(1, rect.height), 0, 1);
    centerCameraOn(rx * world.width, ry * world.height);
  };

  // --- Action Dock Handlers ---
  const handleStartPlacement = (kind: BuildingKind) => {
    const world = worldRef.current;
    if (!world) return;
    const spec = BUILDING_SPECS[kind];
    const blue = world.factions.blue;
    if (blue.era < spec.eraRequired) {
      gameAudio.playErrorBuzz();
      world.statusBanner = {
        text: `Requiere Era ${ERA_SPECS[spec.eraRequired].roman} para ${spec.name}.`,
        color: THEME.gold,
        timer: 3,
      };
      setHud(buildHudSnapshot(world));
      return;
    }
    if (!canAfford(blue.resources, spec.cost)) {
      gameAudio.playErrorBuzz();
      world.statusBanner = {
        text: `Recursos insuficientes para ${spec.name}.`,
        color: THEME.redFaction,
        timer: 2.5,
      };
      setHud(buildHudSnapshot(world));
      return;
    }
    world.placementKind = world.placementKind === kind ? null : kind;
    gameAudio.playCrispClick();
    setHud(buildHudSnapshot(world));
  };

  const handleTrainUnit = (kind: UnitKind) => {
    const world = worldRef.current;
    if (!world) return;
    const desiredKind = UNIT_SPECS[kind].trainedAt;
    const selectedMatch = world.buildings.find(
      (b) =>
        b.id === world.selectedBuildingId &&
        b.faction === 'blue' &&
        !b.underConstruction &&
        b.kind === desiredKind,
    );
    const targetBldId =
      selectedMatch?.id ??
      world.buildings.find(
        (b) =>
          b.faction === 'blue' &&
          !b.underConstruction &&
          b.kind === desiredKind,
      )?.id;
    if (!targetBldId) return;
    queueUnitTraining(world, 'blue', targetBldId, kind);
    setHud(buildHudSnapshot(world));
  };

  const handleAdvanceEra = () => {
    const world = worldRef.current;
    if (!world) return;
    advanceFactionEra(world, 'blue');
    setHud(buildHudSnapshot(world));
  };

  const handleResearchUpgrade = (id: UpgradeId) => {
    const world = worldRef.current;
    if (!world) return;
    researchFactionUpgrade(world, 'blue', id, assistOnRef.current);
    setHud(buildHudSnapshot(world));
  };

  // --- Main Fixed-Timestep Update & Render ---
  const update = (deltaTime: number) => {
    const world = worldRef.current;
    if (!world) return;

    const status = gameStateRef.current.status;
    if (status === 'START') {
      // Gentle scenic camera drift over live village on Start screen
      const blueBx = 370;
      const blueBy = world.height - 370;
      world.time += deltaTime;
      world.camX = clamp(
        blueBx - canvasWidth * 0.42 + Math.sin(world.time * 0.35) * 90,
        0,
        Math.max(0, world.width - canvasWidth),
      );
      world.camY = clamp(
        blueBy - canvasHeight * 0.56 + Math.cos(world.time * 0.28) * 55,
        0,
        Math.max(0, world.height - canvasHeight),
      );
      return;
    }

    if (
      status !== 'PLAYING' ||
      isGameMenuOpenRef.current ||
      isHowToPlayOpenRef.current
    ) {
      return;
    }

    // Camera panning via keyboard (WASD / Arrow keys) ALWAYS active
    const input = inputRef.current;
    const panSpd = getConfig('cameraPanSpeed');
    let camDx = 0;
    let camDy = 0;
    if (input.actions.left) camDx -= 1;
    if (input.actions.right) camDx += 1;
    if (input.actions.up) camDy -= 1;
    if (input.actions.down) camDy += 1;

    // Subtle desktop edge-scrolling when mouse is near canvas border (never on touch)
    if (!touchRef.current.usingTouch && pointerCanvasPosRef.current.inside && !dragRef.current.active) {
      const margin = 22;
      const px = pointerCanvasPosRef.current.x;
      const py = pointerCanvasPosRef.current.y;
      if (px < margin) camDx -= 0.75;
      else if (px > canvasWidth - margin) camDx += 0.75;
      if (py < margin) camDy -= 0.75;
      else if (py > canvasHeight - margin) camDy += 0.75;
    }

    if (camDx !== 0 || camDy !== 0) {
      const len = Math.hypot(camDx, camDy);
      world.camX = clamp(
        world.camX + (camDx / len) * panSpd * deltaTime,
        0,
        Math.max(0, world.width - canvasWidth),
      );
      world.camY = clamp(
        world.camY + (camDy / len) * panSpd * deltaTime,
        0,
        Math.max(0, world.height - canvasHeight),
      );
    }

    if (isSimPausedRef.current) return;

    // Advance RTS simulation (1x or 2x speed)
    const simDt = deltaTime * simSpeedRef.current;
    if (spriteRenderersRef.current) {
      updateWorld(world, simDt, spriteRenderersRef.current, assistOnRef.current);
    }

    // Check Victory / Level Complete / Defeat
    if (world.outcome === 'victory') {
      const finalScore = Math.floor(world.score);
      if (!matchCommittedRef.current) {
        matchCommittedRef.current = true;
        const commit = commitMatchToProfile(
          world.matchStats,
          finalScore,
          true,
          world.time,
        );
        const nextBest = Math.max(bestScoreRef.current, commit.profile.bestScore, finalScore);
        setMatchSummaryMeta({
          isNewRecord: commit.isNewRecord,
          bestScore: nextBest,
        });
        if (nextBest > bestScoreRef.current) {
          setBestScore(nextBest);
        }
      }
      setHud(buildHudSnapshot(world));
      setGameState((prev) => ({
        ...prev,
        score: finalScore,
        status: world.level < TOTAL_LEVELS ? 'LEVEL_COMPLETE' : 'VICTORY',
      }));
      return;
    }
    if (world.outcome === 'defeat') {
      const finalScore = Math.floor(world.score);
      if (!matchCommittedRef.current) {
        matchCommittedRef.current = true;
        const commit = commitMatchToProfile(
          world.matchStats,
          finalScore,
          false,
          world.time,
        );
        const nextBest = Math.max(bestScoreRef.current, commit.profile.bestScore, finalScore);
        setMatchSummaryMeta({
          isNewRecord: commit.isNewRecord,
          bestScore: nextBest,
        });
        if (nextBest > bestScoreRef.current) {
          setBestScore(nextBest);
        }
      }
      setHud(buildHudSnapshot(world));
      setGameState((prev) => ({
        ...prev,
        score: finalScore,
        status: 'GAME_OVER',
      }));
      return;
    }

    // Throttle React HUD sync (~8 times per second) to prevent 60 FPS re-renders
    hudSyncTimerRef.current += deltaTime;
    if (hudSyncTimerRef.current >= 0.12) {
      hudSyncTimerRef.current = 0;
      const snap = buildHudSnapshot(world);
      setHud(snap);
      if (snap.score !== gameStateRef.current.score) {
        setGameState((prev) => ({...prev, score: snap.score}));
      }
    }
  };

  const draw = (ctx: CanvasRenderingContext2D) => {
    prepareCanvas(ctx, canvasWidth, canvasHeight);
    const world = worldRef.current;
    if (!world || !spriteRenderersRef.current) return;

    const drag = dragRef.current;
    const selectionBox =
      drag.active && drag.mode === 'select' && drag.moved
        ? {x1: drag.startX, y1: drag.startY, x2: drag.currX, y2: drag.currY}
        : null;

    renderBattlefield(
      ctx,
      world,
      canvasWidth,
      canvasHeight,
      terrainCanvasRef.current,
      fogCanvasRef.current,
      assets,
      spriteRenderersRef.current,
      selectionBox,
      hoverWorldRef.current,
    );

    const mmCtx = minimapRef.current?.getContext('2d');
    if (mmCtx) {
      renderMinimap(mmCtx, world, canvasWidth, canvasHeight);
    }
  };

  // --- Ref-Cached Game Loop ---
  const updateRef = useRef(update);
  const drawRef = useRef(draw);
  updateRef.current = update;
  drawRef.current = draw;

  useEffect(() => {
    let raf = 0;
    const frameLoop =
      frameLoopRef.current ??
      new FrameLoopController({
        maxDt: 0.05,
        fixedStepSec: getConfig('stepMs') / 1000,
        maxSubSteps: getConfig('maxSubSteps'),
      });
    frameLoopRef.current = frameLoop;
    const detachVisibility = frameLoop.attachVisibilityListener();

    const loop = (time: number) => {
      // --- GLOBAL ESCAPE / BACK KEY HANDLING ---
      if (inputRef.current) {
        const cancelPressed = inputRef.current.actions.cancel;
        if (cancelPressed && !lastCancelRef.current) {
          const currentStatus = gameStateRef.current.status;
          if (worldRef.current?.placementKind) {
            worldRef.current.placementKind = null;
            setHud(buildHudSnapshot(worldRef.current));
          } else if (isHowToPlayOpenRef.current) {
            setIsHowToPlayOpen(false);
          } else if (isHeroConfigOpenRef.current) {
            setIsHeroConfigOpen(false);
          } else if (currentStatus === 'PLAYING') {
            setIsGameMenuOpen((open) => {
              if (open) frameLoop.reset();
              return !open;
            });
          } else if (currentStatus === 'START') {
            exitChat({}).catch(() => {});
          } else if (
            ['GAME_OVER', 'VICTORY', 'LEVEL_COMPLETE'].includes(currentStatus)
          ) {
            setGameState((prev) => ({...prev, status: 'START'}));
          }
        }
        lastCancelRef.current = cancelPressed;
      }

      const step = frameLoop.advance(time);

      const simStart = performance.now();
      if (step.dt > 0) {
        updateRef.current(step.dt);
      }
      const simMs = performance.now() - simStart;

      const renderStart = performance.now();
      const ctx = canvasRef.current?.getContext('2d');
      if (ctx) drawRef.current(ctx);
      const renderMs = performance.now() - renderStart;

      if (step.frameTimeMs > 0) {
        perfTelemetry.recordFrame(step.frameTimeMs, simMs, renderMs);
      }

      raf = requestAnimationFrame(loop);
    };

    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      detachVisibility();
    };
  }, []);

  const isMusicPlaying =
    gameState.status === 'PLAYING' && !isGameMenuOpen && !isSimPaused;

  const startBtnRef = useAutoFocus<HTMLButtonElement>(
    gameState.status === 'START' &&
      !autoStartPending &&
      assetsReady &&
      !isHowToPlayOpen &&
      !isHeroConfigOpen,
  );

  // Contextual actions renderer for bottom-left RTS panel
  const renderContextualActions = () => {
    if (!hud) return null;
    const sel = hud.selection;
    const res = hud.resources;

    const btnBase =
      'px-2 py-1 rounded border text-left transition-colors flex flex-col justify-between min-w-[68px] sm:min-w-[82px] shrink-0 active:scale-95';

    // 1. Bastión Principal selected -> Train Bruto + Advance Era (I -> V) + Quick Build
    if (sel.kind === 'building' && sel.buildingKind === 'bastion' && !sel.isEnemy) {
      const nextEra = hud.era < 5 ? ((hud.era + 1) as EraLevel) : null;
      const nextEraSpec = nextEra ? ERA_SPECS[nextEra] : null;
      const canEra = nextEraSpec ? canAfford(res, nextEraSpec.cost) : false;
      const brutoCost = UNIT_SPECS.bruto.cost;
      const canBruto = canAfford(res, brutoCost) && hud.pop < hud.maxPop;

      return (
        <>
          <button
            onClick={() => handleTrainUnit('bruto')}
            className={`${btnBase} ${
              canBruto
                ? 'bg-[#2e2418] border-amber-500/80 hover:bg-[#3f3120] text-amber-50'
                : 'bg-[#1c1712] border-stone-700 text-stone-400'
            }`}>
            <span className="text-[10px] sm:text-xs font-bold leading-tight">
              + Bruto
            </span>
            <span className="text-[9px] text-rose-300">
              {formatCostShort(brutoCost)}
            </span>
          </button>

          {nextEraSpec ? (
            <button
              onClick={handleAdvanceEra}
              className={`${btnBase} ${
                canEra
                  ? 'bg-amber-900/70 border-amber-400 hover:bg-amber-800/80 text-amber-100'
                  : 'bg-[#1c1712] border-stone-700 text-stone-400'
              }`}>
              <span className="text-[10px] sm:text-xs font-bold leading-tight flex items-center gap-1">
                <Sparkles size={11} /> Era {nextEraSpec.roman}
              </span>
              <span className="text-[9px] text-amber-200">
                {formatCostShort(nextEraSpec.cost)}
              </span>
            </button>
          ) : (
            <div className="px-2 py-1 rounded border border-amber-500/40 bg-amber-950/40 text-amber-300 text-[10px] font-bold flex items-center shrink-0">
              Era Máxima (V)
            </div>
          )}

          {!hud.heroAlive && (
            <button
              onClick={handleReviveHero}
              disabled={hud.heroTraining}
              data-testid="revive-hero-button"
              className={`${btnBase} ${
                hud.heroTraining
                  ? 'bg-amber-950/60 border-amber-500/60 text-amber-300'
                  : canAfford(res, HERO_REVIVE_COST)
                    ? 'bg-amber-900/80 border-yellow-300 hover:bg-amber-800 text-yellow-100'
                    : 'bg-[#1c1712] border-stone-700 text-stone-400'
              }`}>
              <span className="text-[10px] sm:text-xs font-bold leading-tight">
                {hud.heroTraining
                  ? 'Reviviendo...'
                  : `Revivir ${UNIT_SPECS[hud.heroKind].name}`}
              </span>
              <span className="text-[9px] text-amber-200">
                {hud.heroTraining ? 'En cola' : formatCostShort(HERO_REVIVE_COST)}
              </span>
            </button>
          )}

          {/* Quick Build buttons right from Bastión too for smooth RTS ergonomics */}
          {CONSTRUCTIBLE_BUILDINGS.map((bk) => {
            const spec = BUILDING_SPECS[bk];
            const locked = hud.era < spec.eraRequired;
            const affordable = !locked && canAfford(res, spec.cost);
            const active = hud.placementKind === bk;
            return (
              <button
                key={bk}
                onClick={() => handleStartPlacement(bk)}
                className={`${btnBase} ${
                  active
                    ? 'bg-emerald-800 border-emerald-300 text-white'
                    : affordable
                      ? 'bg-[#262018] border-amber-700/80 hover:bg-[#362c20] text-amber-50'
                      : 'bg-[#181410] border-stone-800 text-stone-500'
                }`}>
                <span className="text-[10px] sm:text-xs font-bold leading-tight">
                  {spec.shortName}
                </span>
                <span className="text-[9px] text-amber-200/80">
                  {locked
                    ? `Era ${ERA_SPECS[spec.eraRequired].roman}`
                    : formatCostShort(spec.cost)}
                </span>
              </button>
            );
          })}
        </>
      );
    }

    // 2. Dojo Elemental selected -> Train martial & siege creatures
    if (
      sel.kind === 'building' &&
      sel.buildingKind === 'dojo' &&
      !sel.isEnemy &&
      !sel.underConstruction
    ) {
      const units: UnitKind[] = [
        'draconis',
        'aquarius',
        'botanicus',
        'sparklet',
        'pyroclast',
        'terralith',
      ];
      return units.map((uk) => {
        const spec = UNIT_SPECS[uk];
        const locked = hud.era < spec.eraRequired;
        const affordable =
          !locked && canAfford(res, spec.cost) && hud.pop < hud.maxPop;
        const colorDot =
          spec.element === 'fire'
            ? THEME.fire
            : spec.element === 'water'
              ? THEME.water
              : spec.element === 'plant'
                ? THEME.plant
                : spec.element === 'lightning'
                  ? THEME.lightning
                  : THEME.siege;
        return (
          <button
            key={uk}
            onClick={() => handleTrainUnit(uk)}
            className={`${btnBase} ${
              affordable
                ? 'bg-[#282118] border-amber-500/75 hover:bg-[#382e21] text-amber-50'
                : 'bg-[#191511] border-stone-800 text-stone-500'
            }`}>
            <span className="text-[10px] sm:text-xs font-bold leading-tight flex items-center gap-1">
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{backgroundColor: colorDot}}
              />
              {spec.name}
            </span>
            <span className="text-[9px] text-amber-200/85">
              {locked
                ? `Era ${ERA_SPECS[spec.eraRequired].roman}`
                : formatCostShort(spec.cost)}
            </span>
          </button>
        );
      });
    }

    // 2b. Santuario Arcano selected -> Train arcane, support & Titan creatures
    if (
      sel.kind === 'building' &&
      sel.buildingKind === 'santuario' &&
      !sel.isEnemy &&
      !sel.underConstruction
    ) {
      const units: UnitKind[] = [
        'cryomancer',
        'floramage',
        'voltstriker',
        'aetherion',
      ];
      return units.map((uk) => {
        const spec = UNIT_SPECS[uk];
        const locked = hud.era < spec.eraRequired;
        const affordable =
          !locked && canAfford(res, spec.cost) && hud.pop < hud.maxPop;
        const colorDot =
          spec.element === 'water'
            ? THEME.water
            : spec.element === 'plant'
              ? THEME.plant
              : spec.element === 'lightning'
                ? THEME.lightning
                : THEME.arcane;
        return (
          <button
            key={uk}
            onClick={() => handleTrainUnit(uk)}
            className={`${btnBase} ${
              affordable
                ? 'bg-indigo-950/75 border-purple-400/80 hover:bg-indigo-900/85 text-purple-50'
                : 'bg-[#191511] border-stone-800 text-stone-500'
            }`}>
            <span className="text-[10px] sm:text-xs font-bold leading-tight flex items-center gap-1">
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{backgroundColor: colorDot}}
              />
              {spec.name}
            </span>
            <span className="text-[9px] text-purple-200/85">
              {locked
                ? `Era ${ERA_SPECS[spec.eraRequired].roman}`
                : formatCostShort(spec.cost)}
            </span>
          </button>
        );
      });
    }

    // 3. Laboratorio Académico selected -> Upgrades & Major / Rex / Omega / Apex Evolutions
    if (
      sel.kind === 'building' &&
      sel.buildingKind === 'laboratorio' &&
      !sel.isEnemy &&
      !sel.underConstruction
    ) {
      const list: UpgradeId[] = [
        'attack_up',
        'attack_up_2',
        'defense_up',
        'defense_up_2',
        'gather_up',
        'swift_march',
        'fortify_walls',
        'evo_major',
        'evo_rex',
        'evo_omega',
        'evo_apex',
      ];
      return list.map((uid) => {
        const spec = UPGRADE_SPECS[uid];
        const done = hud.upgrades[uid];
        const missingReq = spec.requires ? !hud.upgrades[spec.requires] : false;
        const locked = hud.era < spec.eraRequired || missingReq;
        const affordable = !done && !locked && canAfford(res, spec.cost);
        return (
          <button
            key={uid}
            disabled={done}
            onClick={() => handleResearchUpgrade(uid)}
            className={`${btnBase} ${
              done
                ? 'bg-emerald-950/70 border-emerald-500/60 text-emerald-300'
                : affordable
                  ? 'bg-indigo-950/80 border-amber-400 hover:bg-indigo-900 text-amber-100'
                  : 'bg-[#191511] border-stone-800 text-stone-500'
            }`}>
            <span className="text-[10px] sm:text-xs font-bold leading-tight">
              {spec.shortLabel}
            </span>
            <span className="text-[9px]">
              {done
                ? 'Listo ✓'
                : locked
                  ? missingReq && spec.requires
                    ? `Req. ${UPGRADE_SPECS[spec.requires].shortLabel}`
                    : `Era ${ERA_SPECS[spec.eraRequired].roman}`
                  : formatCostShort(spec.cost)}
            </span>
          </button>
        );
      });
    }

    // 4. Bruto selected -> Build all structures
    if ((sel.kind === 'unit' || sel.kind === 'group') && sel.hasBruto && !sel.isEnemy) {
      return CONSTRUCTIBLE_BUILDINGS.map((bk) => {
        const spec = BUILDING_SPECS[bk];
        const locked = hud.era < spec.eraRequired;
        const affordable = !locked && canAfford(res, spec.cost);
        const active = hud.placementKind === bk;
        return (
          <button
            key={bk}
            onClick={() => handleStartPlacement(bk)}
            className={`${btnBase} ${
              active
                ? 'bg-emerald-800 border-emerald-300 text-white'
                : affordable
                  ? 'bg-[#2a2117] border-amber-500/80 hover:bg-[#3c2f20] text-amber-50'
                  : 'bg-[#181410] border-stone-800 text-stone-500'
            }`}>
            <span className="text-[10px] sm:text-xs font-bold leading-tight">
              {spec.shortName}
            </span>
            <span className="text-[9px] text-amber-200/85">
              {locked
                ? `Era ${ERA_SPECS[spec.eraRequired].roman}`
                : formatCostShort(spec.cost)}
            </span>
          </button>
        );
      });
    }

    // 5. Default Quick Command Shortcuts (always useful!)
    return (
      <>
        <button
          onClick={centerOnBastion}
          className={`${btnBase} bg-[#282118] border-sky-500/70 hover:bg-[#342a1e] text-sky-100`}>
          <span className="text-[10px] sm:text-xs font-bold">Bastión</span>
          <span className="text-[9px] text-sky-300">Base / Era</span>
        </button>
        <button
          onClick={() =>
            hud.hasDojo
              ? selectBuildingByKind('dojo')
              : handleStartPlacement('dojo')
          }
          className={`${btnBase} bg-[#282118] border-amber-500/70 hover:bg-[#342a1e] text-amber-100`}>
          <span className="text-[10px] sm:text-xs font-bold">
            {hud.hasDojo ? 'Ir al Dojo' : '+ Dojo'}
          </span>
          <span className="text-[9px] text-amber-300">
            {hud.hasDojo ? 'Entrenar' : formatCostShort(BUILDING_SPECS.dojo.cost)}
          </span>
        </button>
        <button
          onClick={() =>
            hud.hasSantuario
              ? selectBuildingByKind('santuario')
              : handleStartPlacement('santuario')
          }
          className={`${btnBase} bg-[#251c2e] border-purple-500/70 hover:bg-[#32253f] text-purple-100`}>
          <span className="text-[10px] sm:text-xs font-bold">
            {hud.hasSantuario ? 'Santuario' : '+ Santuario'}
          </span>
          <span className="text-[9px] text-purple-300">
            {hud.hasSantuario
              ? 'Arcanos'
              : hud.era < 2
                ? 'Era II'
                : formatCostShort(BUILDING_SPECS.santuario.cost)}
          </span>
        </button>
        <button
          onClick={() =>
            hud.hasLab
              ? selectBuildingByKind('laboratorio')
              : handleStartPlacement('laboratorio')
          }
          className={`${btnBase} bg-[#282118] border-teal-500/70 hover:bg-[#342a1e] text-teal-100`}>
          <span className="text-[10px] sm:text-xs font-bold">
            {hud.hasLab ? 'Ir al Lab' : '+ Lab'}
          </span>
          <span className="text-[9px] text-teal-300">
            {hud.hasLab
              ? 'Evolución'
              : hud.era < 2
                ? 'Era II'
                : formatCostShort(BUILDING_SPECS.laboratorio.cost)}
          </span>
        </button>
        <button
          onClick={selectHeroAndPet}
          className={`${btnBase} bg-[#2b2210] border-yellow-400/80 hover:bg-[#3d3015] text-yellow-100`}>
          <span className="text-[10px] sm:text-xs font-bold">
            {UNIT_SPECS[hud.heroKind].name}
          </span>
          <span className="text-[9px] text-yellow-300">
            {hud.heroAlive ? 'Héroe (Q)' : 'Caído'}
          </span>
        </button>
        <button
          onClick={selectAllCombatUnits}
          className={`${btnBase} bg-[#2a1d19] border-orange-500/75 hover:bg-[#3d2922] text-orange-100`}>
          <span className="text-[10px] sm:text-xs font-bold flex items-center gap-1">
            <Shield size={11} /> Ejército
          </span>
          <span className="text-[9px] text-orange-300">Selec. todos</span>
        </button>
      </>
    );
  };

  return (
    <div
      className="fixed inset-0 overflow-hidden touch-none flex flex-col bg-[#121611] text-amber-50 select-none"
      style={{fontFamily: '"Chakra Petch", monospace'}}>
      {!assetsReady && (
        <div className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-[#121611] text-amber-200 gap-3">
          <div
            className="text-lg sm:text-2xl font-bold tracking-wider"
            style={{fontFamily: '"Silkscreen", monospace'}}>
            CARGANDO BASTIÓN ELEMENTAL...
          </div>
          <div className="w-48 h-2 bg-stone-800 rounded overflow-hidden border border-amber-700/60">
            <div className="h-full w-2/3 bg-amber-400 animate-pulse" />
          </div>
        </div>
      )}

      <BackgroundMusic
        url={BACKGROUND_MUSIC_URL}
        isPlaying={isMusicPlaying}
        isMuted={audioPrefs.musicMuted || audioPrefs.muted}
        volume={clamp(audioPrefs.masterVolume * audioPrefs.musicVolume, 0, 1)}
      />

      <PerfOverlay position="top-left" />

      {/* COMPACT TOP HEADER HUD (fits 360px & short landscape; Menu strictly top-right) */}
      <header className="w-full max-w-full overflow-x-hidden flex flex-wrap items-center justify-between gap-x-1.5 gap-y-1 px-2 sm:px-3 py-1 bg-[#1b1611] border-b-2 border-[#6e5838] z-20 shrink-0">
        {/* Resources & Status Group */}
        <div className="flex flex-wrap items-center gap-1 sm:gap-1.5 min-w-0">
          {hud && (
            <>
              <div
                className="flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#282017] border border-rose-500/40 text-[10px] sm:text-xs font-bold whitespace-nowrap"
                title="Bayas (Comida)">
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{backgroundColor: RESOURCE_LABELS.bayas.color}}
                />
                <span>{hud.resources.bayas}</span>
                <span className="max-[480px]:hidden text-[10px] text-rose-200/80 font-normal">
                  Bay
                </span>
              </div>
              <div
                className="flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#282017] border border-emerald-500/40 text-[10px] sm:text-xs font-bold whitespace-nowrap"
                title="Madera Exótica">
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{backgroundColor: RESOURCE_LABELS.madera.color}}
                />
                <span>{hud.resources.madera}</span>
                <span className="max-[480px]:hidden text-[10px] text-emerald-200/80 font-normal">
                  Mad
                </span>
              </div>
              <div
                className="flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#282017] border border-slate-400/40 text-[10px] sm:text-xs font-bold whitespace-nowrap"
                title="Piedra">
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{backgroundColor: RESOURCE_LABELS.piedra.color}}
                />
                <span>{hud.resources.piedra}</span>
                <span className="max-[480px]:hidden text-[10px] text-slate-300/80 font-normal">
                  Pie
                </span>
              </div>
              <div
                className="flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#282017] border border-amber-400/50 text-[10px] sm:text-xs font-bold whitespace-nowrap"
                title="Polvo Estelar">
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{backgroundColor: RESOURCE_LABELS.polvo.color}}
                />
                <span>{hud.resources.polvo}</span>
                <span className="max-[480px]:hidden text-[10px] text-amber-200/80 font-normal">
                  Pol
                </span>
              </div>

              <div className="flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#20262c] border border-sky-400/40 text-[10px] sm:text-xs font-bold whitespace-nowrap text-sky-200">
                <span>
                  {hud.pop}/{hud.maxPop}
                </span>
                <span className="max-[400px]:hidden text-[10px] text-sky-300/75 font-normal">
                  Pob
                </span>
              </div>

              <div
                className="flex items-center gap-1 px-1.5 py-0.5 rounded bg-purple-950/70 border border-purple-400/50 text-[10px] sm:text-xs font-bold whitespace-nowrap text-purple-200"
                title={hud.levelName}>
                <span>Nv. {hud.level}</span>
              </div>

              <div className="flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-950/70 border border-amber-400/60 text-[10px] sm:text-xs font-bold whitespace-nowrap text-amber-200">
                <span>Era {ERA_SPECS[hud.era].roman}</span>
              </div>

              {hud.hasObelisco && (
                <div
                  className="hidden sm:flex items-center gap-1 px-1.5 py-0.5 rounded bg-yellow-950/80 border border-yellow-400/70 text-[10px] font-bold whitespace-nowrap text-yellow-200"
                  title="Obelisco Solar activo (+15% ATQ global y regeneración)">
                  <Sparkles size={10} />
                  <span>Solar</span>
                </div>
              )}
            </>
          )}

          {gameState.status === 'PLAYING' && (
            <div className="flex flex-wrap items-center gap-1 min-w-0">
              <button
                onClick={() => {
                  setIsSimPaused((p) => {
                    if (p) frameLoopRef.current?.reset();
                    return !p;
                  });
                  gameAudio.playCrispClick();
                }}
                aria-label={isSimPaused ? 'Reanudar simulación' : 'Pausar simulación'}
                className={`px-1.5 py-0.5 rounded border text-[10px] sm:text-xs font-bold whitespace-nowrap flex items-center gap-1 transition-colors ${
                  isSimPaused
                    ? 'bg-amber-500 text-stone-950 border-amber-200'
                    : 'bg-[#282017] text-amber-100 border-[#6e5838] hover:bg-[#382d20]'
                }`}>
                {isSimPaused ? <Play size={11} /> : <Pause size={11} />}
                <span className="max-[520px]:hidden">
                  {isSimPaused ? 'Pausa' : 'Activo'}
                </span>
              </button>
              <button
                onClick={() => {
                  setSimSpeed((s) => {
                    const next: 1 | 2 = s === 1 ? 2 : 1;
                    updatePlayerPrefs({defaultSpeed: next});
                    return next;
                  });
                  gameAudio.playCrispClick();
                }}
                aria-label="Cambiar velocidad"
                className={`px-1.5 py-0.5 rounded border text-[10px] sm:text-xs font-bold whitespace-nowrap flex items-center gap-0.5 transition-colors ${
                  simSpeed === 2
                    ? 'bg-emerald-600 text-white border-emerald-300'
                    : 'bg-[#282017] text-amber-100 border-[#6e5838] hover:bg-[#382d20]'
                }`}>
                <Zap size={11} />
                {simSpeed}x
              </button>
            </div>
          )}
        </div>

        {/* Dedicated Top-Right Menu Button */}
        <button
          onClick={() => {
            gameAudio.playCrispClick();
            if (gameState.status === 'PLAYING') {
              setIsGameMenuOpen((open) => !open);
            } else {
              setIsHowToPlayOpen(true);
            }
          }}
          className="shrink-0 flex items-center gap-1 px-2.5 py-1 rounded bg-[#2e2418] hover:bg-[#413322] border border-amber-400/70 text-amber-100 text-xs font-bold transition-colors ml-1">
          <Menu size={14} />
          <span>Menu</span>
        </button>
      </header>

      {/* PLAYABLE BATTLEFIELD VIEWPORT */}
      <div className="flex-1 w-full min-h-0 flex items-center justify-center bg-[#121611] relative overflow-hidden">
        {assetsReady && (
          <canvas
            ref={canvasRef}
            width={canvasWidth}
            height={canvasHeight}
            onContextMenu={(e) => e.preventDefault()}
            onPointerDown={handleCanvasPointerDown}
            onPointerMove={handleCanvasPointerMove}
            onPointerUp={handleCanvasPointerUp}
            onPointerCancel={handleCanvasPointerUp}
            onPointerLeave={() => {
              pointerCanvasPosRef.current.inside = false;
            }}
            style={{
              aspectRatio: `${canvasWidth} / ${canvasHeight}`,
              width: `min(100%, calc(100vh * ${canvasWidth} / ${canvasHeight}))`,
            }}
            className="h-auto max-w-full max-h-full block cursor-crosshair"
          />
        )}

        {/* Transient Non-Blocking Event / Synergy / Placement Banner */}
        {gameState.status === 'PLAYING' &&
          (hud?.placementKind ||
            hud?.statusBanner ||
            hud?.activeWaveEvent ||
            hud?.recentReaction ||
            isSimPaused) && (
            <div className="absolute top-2 inset-x-0 z-10 pointer-events-none flex flex-col items-center gap-1 px-2">
              {hud?.placementKind ? (
                <div className="pointer-events-auto flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-950/90 border border-emerald-400 text-emerald-100 text-xs font-bold shadow-lg">
                  <span>
                    Colocando {BUILDING_SPECS[hud.placementKind].name} — Toca el
                    terreno libre
                  </span>
                  <button
                    onClick={() => {
                      if (worldRef.current) {
                        worldRef.current.placementKind = null;
                        setHud(buildHudSnapshot(worldRef.current));
                      }
                    }}
                    className="px-2 py-0.5 rounded bg-rose-700 hover:bg-rose-600 text-white text-[10px]">
                    Cancelar
                  </button>
                </div>
              ) : isSimPaused ? (
                <div className="px-3 py-1 rounded-full bg-amber-950/90 border border-amber-400 text-amber-200 text-xs font-bold shadow-lg">
                  {isMobileLayout
                    ? 'PAUSA — Toca el botón superior para reanudar'
                    : 'BATALLA EN PAUSA — Pulsa Espacio o Activo para continuar'}
                </div>
              ) : null}

              <SynergyBanner
                waveEvent={
                  hud?.activeWaveEvent
                    ? {
                        id: hud.activeWaveEvent.type,
                        title: hud.activeWaveEvent.title,
                        subtitle: hud.activeWaveEvent.subtitle,
                        color: hud.activeWaveEvent.color,
                        icon: getWaveEventIcon(hud.activeWaveEvent.type),
                      }
                    : null
                }
                reactionCallout={
                  hud?.recentReaction
                    ? {
                        id: hud.recentReaction.id,
                        name: hud.recentReaction.name,
                        color: hud.recentReaction.color,
                      }
                    : null
                }
                statusMessage={
                  !hud?.placementKind && !isSimPaused
                    ? hud?.statusBanner ?? null
                    : null
                }
                reduceMotion={reduceMotion}
              />
            </div>
          )}

        {/* Non-Intrusive Top-Right Elemental Synergy & Unit Inspector Popover */}
        {gameState.status === 'PLAYING' && hud && (
          <div className="absolute top-2 right-2 z-30">
            <SynergyTooltip
              selection={hud.selection}
              reactions={SYNERGY_GUIDE_ITEMS}
              mode="combined"
              align="right"
              placement="bottom"
              onInteractSound={() => sfxEngine.playUi('click')}
            />
          </div>
        )}

        {/* COMPACT 3-BLOCK RTS COMMAND DOCK & INTERACTIVE MINIMAP */}
        {gameState.status === 'PLAYING' && hud && (
          <div className="absolute bottom-1.5 inset-x-1.5 sm:inset-x-2 z-20 pointer-events-none flex items-end justify-between gap-1.5">
            {/* Block 1 & 2: Contextual Actions + Selection Summary */}
            <div className="pointer-events-auto flex items-stretch gap-1.5 bg-[#1b1611]/92 border-2 border-[#6e5838] rounded-lg p-1.5 shadow-xl min-w-0 max-w-[calc(100%-118px)] sm:max-w-[calc(100%-164px)] backdrop-blur-sm">
              {/* Touch Multi-Select Box Toggle (shown only in touch mode) */}
              {showTouchControls && (
                <button
                  onClick={() => {
                    setTouchBoxMode((v) => !v);
                    gameAudio.playCrispClick();
                  }}
                  className={`px-2 py-1 rounded border text-[10px] font-bold shrink-0 flex flex-col items-center justify-center min-w-[48px] min-h-[48px] transition-colors ${
                    touchBoxMode
                      ? 'bg-emerald-600 border-emerald-200 text-white'
                      : 'bg-[#282017] border-amber-600/70 text-amber-100'
                  }`}>
                  <span>Caja</span>
                  <span className="text-[9px] opacity-80">
                    {touchBoxMode ? 'ON' : 'OFF'}
                  </span>
                </button>
              )}

              {/* Selection Info (Center Block) */}
              <div className="hidden md:flex flex-col justify-center px-2 border-r border-[#54432b] min-w-[155px] max-w-[195px] shrink-0">
                <div className="text-xs font-bold text-amber-200 truncate">
                  {hud.selection.title}
                </div>
                <div className="text-[10px] text-amber-100/75 truncate">
                  {hud.selection.bonusHint ?? hud.selection.subtitle}
                </div>
                {typeof hud.selection.hp === 'number' &&
                  typeof hud.selection.maxHp === 'number' && (
                    <TrailingHealthBar
                      hp={hud.selection.hp}
                      maxHp={hud.selection.maxHp}
                      entityKey={`${hud.selection.kind}:${hud.selection.title}:${hud.selection.isEnemy ? 'e' : 'a'}`}
                      element={hud.selection.element}
                      elementLabel={hud.selection.elementLabel}
                      size="compact"
                      isEnemy={hud.selection.isEnemy}
                      reduceMotion={reduceMotion}
                      className="mt-1"
                    />
                  )}
                {typeof hud.selection.queueCount === 'number' &&
                  hud.selection.queueCount > 0 && (
                    <div className="mt-0.5 flex items-center gap-1">
                      <div className="flex-1 h-1 bg-stone-800 rounded overflow-hidden">
                        <div
                          className="h-full bg-amber-400"
                          style={{
                            width: `${Math.round(
                              (hud.selection.queueProgress ?? 0) * 100,
                            )}%`,
                          }}
                        />
                      </div>
                      <span className="text-[9px] text-amber-300">
                        Cola: {hud.selection.queueCount}
                      </span>
                    </div>
                  )}
              </div>

              {/* Contextual Action Buttons with large edge navigation arrows (no scrollbar) */}
              <div className="relative flex items-stretch min-w-0 flex-1">
                {dockScroll.left && (
                  <button
                    type="button"
                    data-testid="dock-scroll-left"
                    aria-label="Desplazar acciones a la izquierda"
                    onClick={() => scrollActionDock(-1)}
                    className="shrink-0 mr-1 px-1 min-w-[34px] rounded border-2 border-amber-400/90 bg-gradient-to-b from-[#3d2f1e] to-[#231a10] hover:from-[#523e27] hover:to-[#2f2316] text-amber-300 flex items-center justify-center shadow-lg active:scale-95 transition-all">
                    <ChevronLeft size={26} strokeWidth={3} />
                  </button>
                )}

                <div
                  ref={actionDockRef}
                  onScroll={updateDockScroll}
                  onWheel={(e) => {
                    if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
                      e.currentTarget.scrollLeft += e.deltaY;
                      updateDockScroll();
                    }
                  }}
                  className="rts-no-scrollbar flex items-stretch gap-1 overflow-x-auto touch-auto min-w-0 flex-1 py-0.5 scroll-smooth">
                  {renderContextualActions()}
                </div>

                {dockScroll.right && (
                  <button
                    type="button"
                    data-testid="dock-scroll-right"
                    aria-label="Desplazar acciones a la derecha"
                    onClick={() => scrollActionDock(1)}
                    className="shrink-0 ml-1 px-1 min-w-[34px] rounded border-2 border-amber-400/90 bg-gradient-to-b from-[#3d2f1e] to-[#231a10] hover:from-[#523e27] hover:to-[#2f2316] text-amber-300 flex items-center justify-center shadow-lg active:scale-95 transition-all">
                    <ChevronRight size={26} strokeWidth={3} />
                  </button>
                )}
              </div>
            </div>

            {/* Block 3: Interactive Minimap */}
            <div className="pointer-events-auto bg-[#1b1611]/95 border-2 border-[#8c7046] rounded-lg p-1 shadow-xl shrink-0">
              <canvas
                ref={minimapRef}
                width={144}
                height={110}
                onPointerDown={(e) => handleMinimapPointer(e, true)}
                onPointerMove={(e) => handleMinimapPointer(e, false)}
                onPointerUp={() => {
                  minimapDragRef.current = false;
                }}
                onPointerCancel={() => {
                  minimapDragRef.current = false;
                }}
                className="w-[104px] h-[78px] sm:w-[144px] sm:h-[110px] [@media(max-height:450px)]:w-[96px] [@media(max-height:450px)]:h-[66px] rounded block cursor-pointer touch-none"
              />
            </div>
          </div>
        )}
      </div>

      {/* ==================================================================== */}
      {/* ROOT OVERLAYS (START, GAME MENU, HOW TO PLAY, VICTORY, GAME OVER)     */}
      {/* ==================================================================== */}

      {/* START SCREEN */}
      {gameState.status === 'START' && !autoStartPending && assetsReady && (
        <MenuOverlay tone="neutral" zIndex={40}>
          <div className="w-full max-w-md max-h-[calc(100dvh-16px)] overflow-y-auto rts-scroll flex flex-col items-center bg-[#1c1712] border-2 border-[#c99b49] rounded-xl p-5 [@media(max-height:450px)]:p-3 gap-3 [@media(max-height:450px)]:gap-1.5 shadow-2xl">
            <div className="px-2.5 py-0.5 rounded-full bg-amber-950/90 border border-amber-500/60 text-amber-300 text-[10px] font-bold tracking-widest uppercase [@media(max-height:450px)]:hidden">
              Estrategia Elemental en Tiempo Real
            </div>
            <h1
              className="text-3xl sm:text-4xl [@media(max-height:450px)]:text-2xl leading-tight font-bold text-amber-300 text-center tracking-wide drop-shadow"
              style={{fontFamily: '"Silkscreen", monospace'}}>
              BASTIÓN ELEMENTAL
            </h1>

            {/* Primary CTA ALWAYS above secondary info */}
            <div className="w-full grid grid-cols-1 [@media(max-height:450px)]:grid-cols-2 gap-2">
              <button
                ref={startBtnRef}
                autoFocus
                data-testid="start-button"
                onClick={initGame}
                className="w-full min-h-[48px] bg-gradient-to-b from-amber-400 to-amber-600 hover:from-amber-300 hover:to-amber-500 text-stone-950 px-4 py-2.5 [@media(max-height:450px)]:py-2 rounded-lg font-extrabold text-base sm:text-lg [@media(max-height:450px)]:text-sm transition-all flex items-center justify-center gap-2 border-2 border-amber-200 shadow-lg">
                <Play size={20} />
                INICIAR BATALLA
              </button>
              <button
                onClick={() => {
                  gameAudio.playCrispClick();
                  setIsHowToPlayOpen(true);
                }}
                className="w-full min-h-[48px] bg-[#2a2218] hover:bg-[#3a2f21] text-amber-100 px-4 py-2.5 [@media(max-height:450px)]:py-2 rounded-lg font-bold text-sm sm:text-base [@media(max-height:450px)]:text-sm transition-colors flex items-center justify-center gap-2 border border-[#8c7046]">
                <HelpCircle size={18} />
                Cómo Jugar
              </button>
            </div>

            {/* Hero & Companion Pet Explicit Selectors (never random) */}
            <div className="w-full bg-[#14110d] border border-[#54432b] rounded-lg p-2 flex flex-col gap-1.5">
              <div className="flex items-center justify-between gap-1.5 text-[11px]">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="font-bold text-amber-300 uppercase tracking-wider shrink-0">
                    Héroe
                  </span>
                  <span className="text-amber-200/80 font-semibold truncate">
                    {UNIT_SPECS[selectedHero].role}
                  </span>
                </div>
                <button
                  type="button"
                  data-testid="open-hero-config"
                  onClick={() => {
                    gameAudio.playCrispClick();
                    setIsHeroConfigOpen(true);
                  }}
                  className="shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded bg-gradient-to-b from-amber-400/95 to-amber-600/95 hover:from-amber-300 hover:to-amber-500 text-stone-950 border border-amber-200 text-[10px] font-extrabold shadow-sm transition-all active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-200">
                  <Settings size={11} />
                  <span>Atributos</span>
                </button>
              </div>
              <div className="flex items-center justify-between gap-1 px-1.5 py-0.5 rounded bg-[#1d1710] border border-[#4a3a24]/80 text-[10px] text-amber-200/85">
                <span
                  data-testid="hero-build-summary"
                  className="font-bold tracking-wide tabular-nums truncate">
                  FUE {selectedHeroBuild.fuerza} · VEL{' '}
                  {selectedHeroBuild.velocidad} · VIT{' '}
                  {selectedHeroBuild.vitalidad} · MAE{' '}
                  {selectedHeroBuild.maestria}
                </span>
                <span className="text-[9px] text-amber-300/75 uppercase font-semibold shrink-0">
                  Personalizable
                </span>
              </div>
              <div className="grid grid-cols-4 gap-1">
                {PLAYER_HERO_IDS.map((hid) => {
                  const spec = UNIT_SPECS[hid];
                  const active = selectedHero === hid;
                  return (
                    <button
                      key={hid}
                      type="button"
                      data-testid={`hero-select-${hid}`}
                      onClick={() => {
                        setSelectedHero(hid);
                        selectedHeroRef.current = hid;
                        updatePlayerPrefs({lastHero: hid});
                        resetWorldState(
                          selectedLevelRef.current,
                          selectedMapTypeRef.current,
                          hid,
                          selectedPetRef.current,
                        );
                        gameAudio.playCrispClick();
                      }}
                      className={`py-1 px-1 rounded border text-[10px] font-bold transition-colors flex flex-col items-center justify-center gap-0.5 ${
                        active
                          ? 'bg-amber-500 text-stone-950 border-amber-200'
                          : 'bg-[#241d15] text-amber-100 border-[#6e5838] hover:bg-[#342a1e]'
                      }`}>
                      <img
                        src={`./assets/images/hero_${hid}.png`}
                        alt={spec.name}
                        className="w-7 h-7 object-contain drop-shadow"
                      />
                      <span className="leading-none">{spec.name}</span>
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center justify-between text-[11px] pt-1 border-t border-stone-800/80">
                <span className="font-bold text-emerald-300 uppercase tracking-wider">
                  Mascota
                </span>
                <span className="text-emerald-200/80 font-semibold truncate ml-2">
                  {UNIT_SPECS[selectedPet].role}
                </span>
              </div>
              <div className="grid grid-cols-4 gap-1">
                {PLAYER_PET_IDS.map((pid) => {
                  const spec = UNIT_SPECS[pid];
                  const active = selectedPet === pid;
                  const shortPet = spec.name.split(' ')[0];
                  return (
                    <button
                      key={pid}
                      type="button"
                      data-testid={`pet-select-${pid}`}
                      onClick={() => {
                        setSelectedPet(pid);
                        selectedPetRef.current = pid;
                        updatePlayerPrefs({lastPet: pid});
                        resetWorldState(
                          selectedLevelRef.current,
                          selectedMapTypeRef.current,
                          selectedHeroRef.current,
                          pid,
                        );
                        gameAudio.playCrispClick();
                      }}
                      className={`py-1 px-1 rounded border text-[10px] font-bold transition-colors flex flex-col items-center justify-center gap-0.5 ${
                        active
                          ? 'bg-emerald-500 text-stone-950 border-emerald-200'
                          : 'bg-[#1c241d] text-emerald-100 border-emerald-800/80 hover:bg-[#253327]'
                      }`}>
                      <img
                        src={`./assets/images/pet_${pid}.png`}
                        alt={spec.name}
                        className="w-7 h-7 object-contain drop-shadow"
                      />
                      <span className="leading-none">{shortPet}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Map Type Selector (procedural randomized terrain & resources) */}
            <div className="w-full bg-[#14110d] border border-[#54432b] rounded-lg p-2 flex flex-col gap-1.5">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-bold text-amber-300 uppercase tracking-wider">
                  Mapa
                </span>
                <span className="text-amber-200/80 font-semibold truncate ml-2">
                  {MAP_TYPE_SPECS[selectedMapType].label}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-1">
                {SELECTABLE_MAP_TYPES.map((mt) => {
                  const spec = MAP_TYPE_SPECS[mt];
                  const active = selectedMapType === mt;
                  return (
                    <button
                      key={mt}
                      type="button"
                      data-testid={`map-select-${mt}`}
                      onClick={() => {
                        setSelectedMapType(mt);
                        selectedMapTypeRef.current = mt;
                        updatePlayerPrefs({lastMap: mt});
                        resetWorldState(selectedLevelRef.current, mt);
                        gameAudio.playCrispClick();
                      }}
                      className={`py-1 px-1.5 rounded border text-[11px] font-bold transition-colors ${
                        active
                          ? 'bg-amber-500 text-stone-950 border-amber-200'
                          : 'bg-[#241d15] text-amber-100 border-[#6e5838] hover:bg-[#342a1e]'
                      }`}>
                      {spec.shortLabel}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Quick Options (Audio / SFX / Assist) right from Start screen */}
            <div className="w-full grid grid-cols-3 gap-1.5">
              <button
                type="button"
                data-testid="start-sfx-toggle"
                onClick={() => {
                  const next = sfxEngine.toggleMute();
                  if (!next) gameAudio.playCrispClick();
                }}
                className={`min-h-[40px] px-2 py-1.5 rounded-lg font-bold text-xs border flex items-center justify-center gap-1 transition-colors ${
                  audioPrefs.muted
                    ? 'bg-[#191511] border-stone-700 text-stone-400 hover:bg-[#241e18]'
                    : 'bg-[#2a2218] hover:bg-[#3b2f21] border-[#7c643e] text-amber-100'
                }`}>
                {audioPrefs.muted ? <VolumeX size={14} /> : <Volume2 size={14} />}
                <span>SFX: {audioPrefs.muted ? 'Off' : 'On'}</span>
              </button>

              <button
                type="button"
                data-testid="start-music-toggle"
                onClick={() => {
                  sfxEngine.toggleMusicMute();
                  gameAudio.playCrispClick();
                }}
                className={`min-h-[40px] px-2 py-1.5 rounded-lg font-bold text-xs border flex items-center justify-center gap-1 transition-colors ${
                  audioPrefs.musicMuted
                    ? 'bg-[#191511] border-stone-700 text-stone-400 hover:bg-[#241e18]'
                    : 'bg-[#2a2218] hover:bg-[#3b2f21] border-[#7c643e] text-amber-100'
                }`}>
                {audioPrefs.musicMuted ? (
                  <VolumeX size={14} />
                ) : (
                  <Volume2 size={14} />
                )}
                <span>Música: {audioPrefs.musicMuted ? 'Off' : 'On'}</span>
              </button>

              <button
                type="button"
                data-testid="start-assist-toggle"
                onClick={() => {
                  setAssistOn((a) => !a);
                  gameAudio.playCrispClick();
                }}
                className={`min-h-[40px] px-2 py-1.5 rounded-lg font-bold text-xs border flex items-center justify-center gap-1 transition-colors ${
                  assistOn
                    ? 'bg-sky-900/80 border-sky-400 text-sky-100'
                    : 'bg-[#2a2218] hover:bg-[#3b2f21] border-[#7c643e] text-amber-100'
                }`}>
                <Shield size={14} />
                <span>Assist: {assistOn ? 'On' : 'Off'}</span>
              </button>
            </div>

            <div className="w-full text-center text-[11px] [@media(max-height:450px)]:text-[10px] text-amber-200/75 tracking-wide pt-1.5 border-t border-[#54432b]/70">
              Desarrollado por <span className="font-bold text-amber-300">EA00D009</span>
            </div>
          </div>
        </MenuOverlay>
      )}

      {/* HERO ATTRIBUTE CUSTOMIZATION MODAL (Start Screen) */}
      <HeroConfigModal
        isOpen={gameState.status === 'START' && isHeroConfigOpen}
        heroKind={selectedHero}
        build={selectedHeroBuild}
        onChange={(nextBuild) => {
          const safe = sanitizeHeroBuild(nextBuild);
          setSelectedHeroBuild(safe);
          selectedHeroBuildRef.current = safe;
          updatePlayerPrefs({heroBuild: safe});
          resetWorldState(
            selectedLevelRef.current,
            selectedMapTypeRef.current,
            selectedHeroRef.current,
            selectedPetRef.current,
            safe,
          );
        }}
        onClose={() => setIsHeroConfigOpen(false)}
        onUiClick={() => sfxEngine.playUi('click')}
      />

      {/* GAME MENU / PAUSE OVERLAY (zIndex 40, keeps gameState.status === 'PLAYING') */}
      <SettingsPauseModal
        isOpen={gameState.status === 'PLAYING' && isGameMenuOpen}
        suspendFocus={isHowToPlayOpen}
        masterVolume={audioPrefs.masterVolume}
        musicVolume={audioPrefs.musicVolume}
        sfxVolume={audioPrefs.sfxVolume}
        isSfxMuted={audioPrefs.muted}
        isMusicMuted={audioPrefs.musicMuted}
        reduceMotion={reduceMotion}
        reduceParticles={reduceParticles}
        assistOn={assistOn}
        onMasterVolumeChange={(v) => sfxEngine.setMasterVolume(v)}
        onMusicVolumeChange={(v) => sfxEngine.setMusicVolume(v)}
        onSfxVolumeChange={(v) => sfxEngine.setSfxVolume(v)}
        onToggleSfxMute={() => {
          const next = sfxEngine.toggleMute();
          if (!next) sfxEngine.playUi('click');
        }}
        onToggleMusicMute={() => {
          sfxEngine.toggleMusicMute();
        }}
        onToggleReduceMotion={() => {
          setReduceMotion((prev) => {
            const next = !prev;
            updatePlayerPrefs({reduceMotion: next});
            return next;
          });
        }}
        onToggleReduceParticles={() => {
          setReduceParticles((prev) => {
            const next = !prev;
            updatePlayerPrefs({reduceParticles: next});
            return next;
          });
        }}
        onToggleAssist={() => {
          setAssistOn((a) => !a);
        }}
        onResume={() => {
          frameLoopRef.current?.reset();
          setIsGameMenuOpen(false);
        }}
        onRestart={() => {
          setIsGameMenuOpen(false);
          startRun(gameStateRef.current.level, levelStartScoreRef.current);
        }}
        onHowToPlay={() => {
          setIsHowToPlayOpen(true);
        }}
        onExitToStart={() => {
          setIsGameMenuOpen(false);
          setIsHowToPlayOpen(false);
          setIsSimPaused(false);
          setGameState((prev) => ({...prev, status: 'START'}));
        }}
        onUiClick={() => sfxEngine.playUi('click')}
      />

      {/* HOW TO PLAY OVERLAY (zIndex 50, dims Game Menu / Start behind it) */}
      {isHowToPlayOpen && (
        <MenuOverlay tone="neutral" zIndex={50}>
          <div className="w-full max-w-md max-h-[calc(100dvh-16px)] overflow-y-auto rts-scroll flex flex-col items-center bg-[#19140f] border-2 border-amber-400 rounded-xl p-5 [@media(max-height:450px)]:p-3 gap-3 [@media(max-height:450px)]:gap-2 shadow-2xl">
            <h2
              className="text-xl sm:text-2xl font-bold text-amber-300 text-center"
              style={{fontFamily: '"Silkscreen", monospace'}}>
              CÓMO JUGAR
            </h2>

            <div className="w-full space-y-2 text-xs sm:text-sm text-amber-100/95 leading-snug">
              <div className="bg-[#251e16] border border-[#5d4a30] rounded-lg p-2.5">
                <div className="font-bold text-amber-300 mb-1">
                  Campaña (5 Niveles) y 5 Eras
                </div>
                <p>
                  Destruye el <strong>Bastión Rojo</strong> a lo largo de 5
                  biomas. Construye <strong>Almacenes</strong> para entregas
                  cercanas, <strong>Murallas</strong>,{' '}
                  <strong>Dojo Elemental</strong>,{' '}
                  <strong>Santuario Arcano</strong>,{' '}
                  <strong>Torres Infernales</strong> y el{' '}
                  <strong>Obelisco Solar</strong>. Avanza hasta{' '}
                  <strong>Era V</strong> para desbloquear evoluciones{' '}
                  <strong>Major → Rex → Omega → Apex</strong> y al Titán{' '}
                  <strong>Aetherion</strong>.
                </p>
              </div>

              <div className="bg-[#251e16] border border-[#5d4a30] rounded-lg p-2.5">
                <div className="font-bold text-amber-300 mb-1">Controles</div>
                <ul className="list-disc pl-4 space-y-0.5 text-xs">
                  <li>
                    <strong>Seleccionar:</strong> Clic izquierdo / Tap en unidad
                    o edificio; <strong>doble clic / doble tap</strong> en una
                    unidad selecciona todas las del mismo tipo visibles en
                    pantalla; arrastra (o activa <em>Caja</em> en táctil) para
                    seleccionar escuadrones.
                  </li>
                  <li>
                    <strong>Orden Contextual:</strong> Clic derecho / Tap con
                    unidades seleccionadas para mover, recolectar, construir o
                    atacar.
                  </li>
                  <li>
                    <strong>Cámara:</strong> WASD, Flechas, arrastrar mapa en
                    táctil o tocar el minimapa.
                  </li>
                  <li>
                    <strong>Ritmo:</strong> Espacio (Pausa rápida) y V (1x/2x).
                  </li>
                </ul>
              </div>

              <div className="bg-[#251e16] border border-[#5d4a30] rounded-lg p-2.5">
                <div className="font-bold text-amber-300 mb-1 flex items-center gap-1">
                  <Zap size={14} /> Ventajas Elementales
                </div>
                <p className="text-xs">
                  <span className="text-orange-400 font-bold">
                    Draconis / Pyroclast
                  </span>{' '}
                  +50% vs Planta ·{' '}
                  <span className="text-emerald-400 font-bold">
                    Botanicus / Floramage (Sanador)
                  </span>{' '}
                  +50% vs Agua ·{' '}
                  <span className="text-sky-400 font-bold">
                    Aquarius / Cryomancer (Hielo)
                  </span>{' '}
                  +50% vs Fuego ·{' '}
                  <span className="text-yellow-300 font-bold">
                    Voltstriker (Cadena)
                  </span>{' '}
                  ·{' '}
                  <span className="text-amber-400 font-bold">Terralith</span>{' '}
                  +150% y{' '}
                  <span className="text-purple-300 font-bold">Aetherion</span>{' '}
                  +75% vs Edificios.
                </p>
              </div>
            </div>

            <button
              autoFocus
              onClick={() => {
                gameAudio.playCrispClick();
                setIsHowToPlayOpen(false);
              }}
              className="w-full min-h-[48px] bg-amber-400 hover:bg-amber-300 text-stone-950 px-4 py-2.5 rounded-lg font-extrabold text-base transition-colors">
              Cerrar
            </button>
          </div>
        </MenuOverlay>
      )}

      {/* LEVEL COMPLETE / VICTORY / GAME OVER SUMMARY MODAL */}
      {(gameState.status === 'LEVEL_COMPLETE' ||
        gameState.status === 'VICTORY' ||
        gameState.status === 'GAME_OVER') && (
        <MatchSummaryModal
          outcome={
            gameState.status === 'LEVEL_COMPLETE'
              ? 'level_complete'
              : gameState.status === 'VICTORY'
                ? 'victory'
                : 'defeat'
          }
          score={gameState.score}
          isNewRecord={matchSummaryMeta.isNewRecord}
          bestScore={Math.max(bestScore, matchSummaryMeta.bestScore)}
          durationSec={hud?.stats.time ?? 0}
          level={gameState.level}
          levelName={getLevelSpec(gameState.level).name}
          nextLevel={Math.min(TOTAL_LEVELS, gameState.level + 1)}
          nextLevelName={
            getLevelSpec(Math.min(TOTAL_LEVELS, gameState.level + 1)).name
          }
          eraReached={hud?.stats.eraReached}
          unitsCreated={hud?.stats.unitsCreated ?? 0}
          enemiesDefeated={hud?.stats.enemiesDefeated ?? 0}
          elitesDefeated={hud?.matchStats.elitesDefeated ?? 0}
          damageByElement={hud?.matchStats.damageByElement}
          reactionsTriggered={hud?.matchStats.reactionsTriggered ?? 0}
          topReaction={hud?.matchStats.topReaction ?? null}
          onNextLevel={
            gameState.status === 'LEVEL_COMPLETE' ? startNextLevel : undefined
          }
          onPlayAgain={
            gameState.status === 'GAME_OVER' ? initGame : resetGame
          }
          onExitToStart={() => {
            setIsGameMenuOpen(false);
            setIsHowToPlayOpen(false);
            setIsSimPaused(false);
            setGameState((prev) => ({...prev, status: 'START'}));
          }}
          onUiClick={() => sfxEngine.playUi('click')}
        />
      )}
    </div>
  );
}
