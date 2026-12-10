import {BIOME_PALETTES, BiomeId} from './constants';

/**
 * Hand-crafted pixel-art 2D fantasy RTS terrain renderer (cached once per level
 * onto an offscreen canvas for zero runtime FPS overhead).
 *
 * Renders organic lakes, ponds, and meandering rivers on a crisp 4px pixel-art
 * cell grid with ordered Bayer 4x4 dithering, multi-depth water palettes,
 * underwater caustics, curved pixel wave crests, submerged river rocks, frothy
 * foam rings, chunky 12-20px vertical northern mini-barrancas (earthen/rocky
 * cliffs with overhanging grass/moss lips), lush shore reeds & lilypads, stone
 * culvert river crossings, subtle land micro-terraces, and weathered stone plazas.
 */

type RGB = readonly [number, number, number];

interface BiomeDetailTheme {
  stoneMain: string;
  stoneLight: string;
  stoneDark: string;
  stoneCrack: string;
  roadHighlight: string;
  roadTrack: string;
  // Embankment & shoreline strings (for 2px pixel-art props & micro-terraces)
  bankTopLip: string;
  bankLipContour: string;
  bankFaceTop: string;
  bankFaceMid: string;
  bankFaceDark: string;
  shoreSand: string;
  shoreWet: string;
  poolFoam: string;
  poolSparkle: string;
  // 4px pixel-art grid RGB palettes (zero string parsing in hot loop)
  waterTones: readonly [RGB, RGB, RGB, RGB]; // [0: shallow rim, 1: teal, 2: mid, 3: deep]
  waterCausticRgb: RGB;
  waterCrestRgb: RGB;
  waterTroughRgb: RGB;
  foamRgb: RGB;
  shoreSandRgb: RGB;
  shoreWetRgb: RGB;
  shorePebbleRgb: RGB;
  cliffLipLightRgb: RGB;
  cliffLipRgb: RGB;
  cliffContourRgb: RGB;
  cliffTopRgb: RGB;
  cliffMidRgb: RGB;
  cliffDarkRgb: RGB;
  cliffRockRgb: RGB;
  cliffVineRgb: RGB;
  // Biome flora / grain accents
  accentA: string;
  accentB: string;
  reedDark: string;
  reedMid: string;
  reedLight: string;
  reedTip: string;
  lilyDark: string;
  lilyMid: string;
  lilyLight: string;
  lilyFlower: string;
  fishColor: string;
  runeColor: string;
  grainDark: string;
  grainLight: string;
}

const BIOME_DETAILS: Record<BiomeId, BiomeDetailTheme> = {
  meadow: {
    stoneMain: '#8e8878',
    stoneLight: '#b3ad9b',
    stoneDark: '#635e52',
    stoneCrack: '#3b3830',
    roadHighlight: '#be9f6f',
    roadTrack: '#917449',
    bankTopLip: '#6ca64c',
    bankLipContour: '#213818',
    bankFaceTop: '#946f48',
    bankFaceMid: '#705134',
    bankFaceDark: '#47321f',
    shoreSand: '#bfa471',
    shoreWet: '#8d754c',
    poolFoam: '#e4f8fa',
    poolSparkle: '#daf6ff',
    waterTones: [
      [104, 206, 198], // sunlit shallow turquoise rim
      [52, 166, 186],  // vibrant teal
      [30, 118, 152],  // rich cerulean mid
      [20, 74, 110],   // deep indigo core
    ],
    waterCausticRgb: [158, 232, 224],
    waterCrestRgb: [204, 245, 250],
    waterTroughRgb: [18, 66, 98],
    foamRgb: [232, 250, 252],
    shoreSandRgb: [188, 162, 112],
    shoreWetRgb: [132, 110, 74],
    shorePebbleRgb: [110, 102, 88],
    cliffLipLightRgb: [126, 186, 84],
    cliffLipRgb: [94, 152, 66],
    cliffContourRgb: [30, 52, 24],
    cliffTopRgb: [152, 112, 72],
    cliffMidRgb: [114, 82, 52],
    cliffDarkRgb: [72, 50, 32],
    cliffRockRgb: [138, 130, 114],
    cliffVineRgb: [62, 108, 44],
    accentA: '#fef08a',
    accentB: '#fda4af',
    reedDark: '#1f441c',
    reedMid: '#377030',
    reedLight: '#63a84a',
    reedTip: '#7c4724',
    lilyDark: '#1d5426',
    lilyMid: '#368a3e',
    lilyLight: '#68c45e',
    lilyFlower: '#fda4af',
    fishColor: 'rgba(14, 46, 72, 0.42)',
    runeColor: 'rgba(232, 185, 84, 0.52)',
    grainDark: 'rgba(24, 46, 18, 0.24)',
    grainLight: 'rgba(154, 212, 108, 0.18)',
  },
  rivers: {
    stoneMain: '#888e84',
    stoneLight: '#adb5a8',
    stoneDark: '#596157',
    stoneCrack: '#343b33',
    roadHighlight: '#c6aa7d',
    roadTrack: '#967c52',
    bankTopLip: '#62a868',
    bankLipContour: '#1a3822',
    bankFaceTop: '#8f6e4c',
    bankFaceMid: '#6a4f36',
    bankFaceDark: '#423020',
    shoreSand: '#c4aa7c',
    shoreWet: '#8f7954',
    poolFoam: '#e6f9ff',
    poolSparkle: '#e0f7ff',
    waterTones: [
      [108, 214, 214], // translucent crystal shallow rim
      [48, 174, 204],  // bright turquoise-cyan
      [26, 120, 166],  // rich river cerulean
      [17, 74, 118],   // deep channel indigo
    ],
    waterCausticRgb: [168, 240, 242],
    waterCrestRgb: [216, 248, 255],
    waterTroughRgb: [16, 68, 108],
    foamRgb: [238, 252, 255],
    shoreSandRgb: [194, 168, 122],
    shoreWetRgb: [138, 116, 80],
    shorePebbleRgb: [112, 114, 104],
    cliffLipLightRgb: [116, 184, 112],
    cliffLipRgb: [82, 148, 86],
    cliffContourRgb: [24, 52, 32],
    cliffTopRgb: [148, 112, 76],
    cliffMidRgb: [108, 80, 54],
    cliffDarkRgb: [68, 48, 34],
    cliffRockRgb: [134, 138, 128],
    cliffVineRgb: [52, 112, 62],
    accentA: '#fde68a',
    accentB: '#93c5fd',
    reedDark: '#194524',
    reedMid: '#2f723e',
    reedLight: '#5eb066',
    reedTip: '#854d27',
    lilyDark: '#1b5732',
    lilyMid: '#32924c',
    lilyLight: '#6ad178',
    lilyFlower: '#fbcfe8',
    fishColor: 'rgba(12, 44, 78, 0.44)',
    runeColor: 'rgba(125, 211, 252, 0.58)',
    grainDark: 'rgba(18, 44, 24, 0.24)',
    grainLight: 'rgba(140, 216, 140, 0.18)',
  },
  ice: {
    stoneMain: '#7d93a6',
    stoneLight: '#a9c0d4',
    stoneDark: '#52687b',
    stoneCrack: '#314252',
    roadHighlight: '#aebfcc',
    roadTrack: '#758b9e',
    bankTopLip: '#eef8ff',
    bankLipContour: '#3c5870',
    bankFaceTop: '#87a6bf',
    bankFaceMid: '#5f809c',
    bankFaceDark: '#39526b',
    shoreSand: '#a5c0d4',
    shoreWet: '#6e90ab',
    poolFoam: '#f5fbff',
    poolSparkle: '#ffffff',
    waterTones: [
      [182, 232, 252], // frosted glacial shallow shelf
      [112, 194, 234], // icy cyan
      [62, 138, 186],  // glacial mid blue
      [34, 84, 128],   // deep freezing core
    ],
    waterCausticRgb: [222, 246, 255],
    waterCrestRgb: [246, 252, 255],
    waterTroughRgb: [32, 78, 118],
    foamRgb: [244, 252, 255],
    shoreSandRgb: [168, 196, 216],
    shoreWetRgb: [112, 146, 172],
    shorePebbleRgb: [108, 130, 148],
    cliffLipLightRgb: [244, 252, 255],
    cliffLipRgb: [212, 234, 248],
    cliffContourRgb: [60, 88, 112],
    cliffTopRgb: [142, 174, 198],
    cliffMidRgb: [96, 130, 158],
    cliffDarkRgb: [58, 84, 110],
    cliffRockRgb: [164, 188, 206],
    cliffVineRgb: [194, 228, 246],
    accentA: '#e0f2fe',
    accentB: '#bae6fd',
    reedDark: '#476880',
    reedMid: '#729ab5',
    reedLight: '#c4e4f7',
    reedTip: '#ffffff',
    lilyDark: '#5b8aa8',
    lilyMid: '#9fd4f0',
    lilyLight: '#e0f4ff',
    lilyFlower: '#ffffff',
    fishColor: 'rgba(20, 58, 92, 0.35)',
    runeColor: 'rgba(56, 189, 248, 0.58)',
    grainDark: 'rgba(65, 96, 122, 0.2)',
    grainLight: 'rgba(255, 255, 255, 0.35)',
  },
  ash: {
    stoneMain: '#5f5551',
    stoneLight: '#7d706b',
    stoneDark: '#3f3734',
    stoneCrack: '#211b19',
    roadHighlight: '#b08f74',
    roadTrack: '#6e5340',
    bankTopLip: '#7f614d',
    bankLipContour: '#1b110d',
    bankFaceTop: '#59433a',
    bankFaceMid: '#3d2d27',
    bankFaceDark: '#211714',
    shoreSand: '#543c32',
    shoreWet: '#30201a',
    poolFoam: '#fde047',
    poolSparkle: '#fef08a',
    // Volcanic magma pools: cooled obsidian crust -> dark crimson -> molten orange -> white-gold core
    waterTones: [
      [82, 34, 24],    // cooled slag rim
      [158, 46, 16],   // glowing red-orange magma
      [226, 98, 18],   // searing molten orange
      [252, 178, 42],  // incandescent core
    ],
    waterCausticRgb: [254, 220, 96],
    waterCrestRgb: [254, 238, 146],
    waterTroughRgb: [96, 26, 16],
    foamRgb: [252, 164, 52],
    shoreSandRgb: [86, 62, 52],
    shoreWetRgb: [48, 34, 28],
    shorePebbleRgb: [64, 54, 50],
    cliffLipLightRgb: [134, 102, 82],
    cliffLipRgb: [104, 78, 62],
    cliffContourRgb: [26, 16, 14],
    cliffTopRgb: [88, 66, 56],
    cliffMidRgb: [60, 44, 38],
    cliffDarkRgb: [34, 24, 20],
    cliffRockRgb: [104, 88, 82],
    cliffVineRgb: [194, 72, 24],
    accentA: '#fb923c',
    accentB: '#fca5a5',
    reedDark: '#2b1e1a',
    reedMid: '#4f3932',
    reedLight: '#855846',
    reedTip: '#fb923c',
    lilyDark: '#261b18',
    lilyMid: '#3e2f2b',
    lilyLight: '#664d44',
    lilyFlower: '#fb923c',
    fishColor: 'rgba(42, 16, 10, 0.35)',
    runeColor: 'rgba(251, 146, 60, 0.55)',
    grainDark: 'rgba(32, 18, 12, 0.26)',
    grainLight: 'rgba(168, 126, 98, 0.16)',
  },
  swamp: {
    stoneMain: '#596d67',
    stoneLight: '#758f87',
    stoneDark: '#3b4a45',
    stoneCrack: '#202b28',
    roadHighlight: '#8da193',
    roadTrack: '#52665b',
    bankTopLip: '#4c8876',
    bankLipContour: '#122620',
    bankFaceTop: '#56634e',
    bankFaceMid: '#3b4638',
    bankFaceDark: '#212b23',
    shoreSand: '#516a5e',
    shoreWet: '#30473f',
    poolFoam: '#a7f3d0',
    poolSparkle: '#ccfbf1',
    waterTones: [
      [82, 204, 178],  // bioluminescent shallow emerald-teal
      [34, 146, 134],  // murky teal
      [19, 98, 92],    // deep bog jade
      [11, 58, 58],    // abyssal mire core
    ],
    waterCausticRgb: [134, 242, 214],
    waterCrestRgb: [178, 250, 234],
    waterTroughRgb: [10, 52, 52],
    foamRgb: [172, 246, 224],
    shoreSandRgb: [82, 106, 94],
    shoreWetRgb: [48, 70, 62],
    shorePebbleRgb: [72, 90, 84],
    cliffLipLightRgb: [92, 152, 128],
    cliffLipRgb: [64, 118, 98],
    cliffContourRgb: [18, 38, 32],
    cliffTopRgb: [88, 98, 76],
    cliffMidRgb: [60, 70, 56],
    cliffDarkRgb: [34, 44, 36],
    cliffRockRgb: [96, 114, 108],
    cliffVineRgb: [56, 148, 114],
    accentA: '#5eead4',
    accentB: '#bef264',
    reedDark: '#16382c',
    reedMid: '#26614e',
    reedLight: '#499e7e',
    reedTip: '#5eead4',
    lilyDark: '#144736',
    lilyMid: '#23785a',
    lilyLight: '#4ade80',
    lilyFlower: '#5eead4',
    fishColor: 'rgba(6, 36, 36, 0.45)',
    runeColor: 'rgba(94, 234, 212, 0.52)',
    grainDark: 'rgba(12, 32, 28, 0.28)',
    grainLight: 'rgba(110, 190, 168, 0.16)',
  },
  storm: {
    stoneMain: '#646b78',
    stoneLight: '#848d9c',
    stoneDark: '#444954',
    stoneCrack: '#242830',
    roadHighlight: '#9a9a94',
    roadTrack: '#5b5d61',
    bankTopLip: '#5f6a80',
    bankLipContour: '#161a24',
    bankFaceTop: '#5e6473',
    bankFaceMid: '#424754',
    bankFaceDark: '#272b36',
    shoreSand: '#686e7a',
    shoreWet: '#454b57',
    poolFoam: '#dbeafe',
    poolSparkle: '#e0f2fe',
    waterTones: [
      [112, 166, 216], // stormy slate-blue rim
      [62, 118, 176],  // steel cerulean
      [38, 78, 134],   // dark storm mid
      [22, 46, 86],    // deep thunder core
    ],
    waterCausticRgb: [158, 204, 244],
    waterCrestRgb: [214, 234, 254],
    waterTroughRgb: [20, 42, 78],
    foamRgb: [222, 238, 254],
    shoreSandRgb: [106, 112, 124],
    shoreWetRgb: [68, 74, 86],
    shorePebbleRgb: [92, 98, 110],
    cliffLipLightRgb: [110, 122, 144],
    cliffLipRgb: [86, 96, 116],
    cliffContourRgb: [22, 26, 36],
    cliffTopRgb: [96, 102, 116],
    cliffMidRgb: [68, 72, 86],
    cliffDarkRgb: [40, 44, 56],
    cliffRockRgb: [122, 130, 144],
    cliffVineRgb: [72, 94, 118],
    accentA: '#fde047',
    accentB: '#cbd5e1',
    reedDark: '#263040',
    reedMid: '#45546b',
    reedLight: '#7689a3',
    reedTip: '#93c5fd',
    lilyDark: '#2a3a52',
    lilyMid: '#456082',
    lilyLight: '#789bc2',
    lilyFlower: '#fde047',
    fishColor: 'rgba(14, 28, 56, 0.42)',
    runeColor: 'rgba(253, 224, 71, 0.5)',
    grainDark: 'rgba(18, 22, 32, 0.26)',
    grainLight: 'rgba(148, 163, 184, 0.15)',
  },
  eclipse: {
    stoneMain: '#544559',
    stoneLight: '#725f78',
    stoneDark: '#362b3a',
    stoneCrack: '#1b141e',
    roadHighlight: '#967c8c',
    roadTrack: '#574352',
    bankTopLip: '#644a6b',
    bankLipContour: '#170d1c',
    bankFaceTop: '#58415e',
    bankFaceMid: '#3d2b42',
    bankFaceDark: '#231628',
    shoreSand: '#59425c',
    shoreWet: '#38263c',
    poolFoam: '#f3e8ff',
    poolSparkle: '#f5d0fe',
    waterTones: [
      [182, 114, 232], // glowing twilight rim
      [130, 62, 184],  // vibrant arcane violet
      [88, 34, 134],   // deep amethyst
      [50, 16, 82],    // eclipse void core
    ],
    waterCausticRgb: [224, 168, 252],
    waterCrestRgb: [244, 212, 255],
    waterTroughRgb: [44, 14, 72],
    foamRgb: [240, 212, 254],
    shoreSandRgb: [90, 66, 94],
    shoreWetRgb: [56, 38, 60],
    shorePebbleRgb: [82, 66, 88],
    cliffLipLightRgb: [118, 88, 126],
    cliffLipRgb: [92, 68, 98],
    cliffContourRgb: [24, 14, 28],
    cliffTopRgb: [90, 66, 96],
    cliffMidRgb: [62, 44, 68],
    cliffDarkRgb: [36, 22, 40],
    cliffRockRgb: [108, 88, 114],
    cliffVineRgb: [148, 72, 186],
    accentA: '#e879f9',
    accentB: '#fb7185',
    reedDark: '#28172e',
    reedMid: '#4b2d57',
    reedLight: '#824e94',
    reedTip: '#e879f9',
    lilyDark: '#361942',
    lilyMid: '#632e78',
    lilyLight: '#a855f7',
    lilyFlower: '#f5d0fe',
    fishColor: 'rgba(32, 8, 52, 0.42)',
    runeColor: 'rgba(216, 180, 254, 0.55)',
    grainDark: 'rgba(16, 8, 22, 0.28)',
    grainLight: 'rgba(168, 120, 190, 0.16)',
  },
};

// ============================================================================
// FAST DETERMINISTIC NOISE & ORDERED BAYER 4x4 DITHERING
// ============================================================================

const PIXEL_CELL = 4;

const BAYER_4X4 = new Float32Array([
   0,  8,  2, 10,
  12,  4, 14,  6,
   3, 11,  1,  9,
  15,  7, 13,  5,
]).map((v) => (v + 0.5) / 16 - 0.5);

function hash2D(ix: number, iy: number, seed: number): number {
  let h =
    (Math.imul(ix, 374761393) +
      Math.imul(iy, 668265263) +
      Math.imul(seed, 1442695041)) |
    0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h = h ^ (h >>> 16);
  return (h >>> 0) / 4294967296;
}

function valueNoise2D(x: number, y: number, seed: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const n00 = hash2D(ix, iy, seed);
  const n10 = hash2D(ix + 1, iy, seed);
  const n01 = hash2D(ix, iy + 1, seed);
  const n11 = hash2D(ix + 1, iy + 1, seed);
  const nx0 = n00 + (n10 - n00) * ux;
  const nx1 = n01 + (n11 - n01) * ux;
  return nx0 + (nx1 - nx0) * uy;
}

function fbm2D(x: number, y: number, seed: number): number {
  return (
    valueNoise2D(x, y, seed) * 0.62 +
    valueNoise2D(x * 2.03 + 17.1, y * 2.03 - 9.4, seed + 101) * 0.28 +
    valueNoise2D(x * 4.11 - 5.3, y * 4.11 + 23.7, seed + 211) * 0.1
  );
}

interface PoolSpec {
  cx: number;
  cy: number;
  rx: number;
  ry: number;
  phase: number;
}

interface RiverNode {
  x: number;
  y: number;
  halfW: number;
}

interface IsletSpec {
  x: number;
  y: number;
  r: number;
}

export function renderDetailedTerrainCanvas(
  worldWidth: number,
  worldHeight: number,
  biome: BiomeId = 'meadow',
  mapSeed = 421337,
): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = worldWidth;
  c.height = worldHeight;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const palette = BIOME_PALETTES[biome] ?? BIOME_PALETTES.meadow;
  const detail = BIOME_DETAILS[biome] ?? BIOME_DETAILS.meadow;

  let seed =
    (mapSeed ^ (biome.charCodeAt(0) * 1337 + biome.charCodeAt(1) * 97)) >>> 0;
  if (seed === 0) seed = 421337;
  const noiseSeed = seed;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  const blueBx = 370;
  const blueBy = worldHeight - 370;
  const redBx = worldWidth - 370;
  const redBy = 370;
  const midX = worldWidth * 0.5;
  const midY = worldHeight * 0.5;

  // Snap coordinate to crisp 2px pixel-art subgrid
  const snap2 = (v: number) => Math.round(v * 0.5) * 2;

  // Helper: rich multi-shade pixel-art boulder (optional mossy crown)
  const drawPixelBoulder = (
    bx: number,
    by: number,
    size: number,
    mossy = false,
  ) => {
    const x = snap2(bx);
    const y = snap2(by);
    const w = Math.max(8, snap2(size * 1.55));
    const h = Math.max(6, snap2(size * 1.0));
    const lx = x - Math.floor(w * 0.5);
    const ty = y - Math.floor(h * 0.5);

    // Cast shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
    ctx.fillRect(lx + 2, ty + h - 2, w, 4);
    // Dark pixel-art silhouette contour (rounded corners)
    ctx.fillStyle = detail.stoneCrack;
    ctx.fillRect(lx + 2, ty, w - 4, h);
    ctx.fillRect(lx, ty + 2, w, h - 4);
    // Lower shaded facet
    ctx.fillStyle = detail.stoneDark;
    ctx.fillRect(lx + 2, ty + 2, w - 4, h - 4);
    // Main stone body
    ctx.fillStyle = detail.stoneMain;
    ctx.fillRect(lx + 2, ty + 2, w - 6, Math.max(2, h - 6));
    // Crisp sunlit top highlight
    ctx.fillStyle = detail.stoneLight;
    ctx.fillRect(lx + 4, ty + 2, Math.max(2, w - 8), 2);
    // Optional vibrant moss cap
    if (mossy && biome !== 'ash' && biome !== 'ice') {
      ctx.fillStyle = detail.lilyMid;
      ctx.fillRect(lx + 4, ty, Math.max(2, Math.floor(w * 0.45)), 2);
      ctx.fillStyle = detail.lilyLight;
      ctx.fillRect(lx + 4, ty, Math.max(2, Math.floor(w * 0.28)), 2);
    }
  };

  // Helper: emerging river boulder with white pixel-art foam ring & wake
  const drawWaterBoulder = (bx: number, by: number, size: number) => {
    const x = snap2(bx);
    const y = snap2(by);
    const w = Math.max(10, snap2(size * 1.6));
    const h = Math.max(8, snap2(size * 1.05));
    const lx = x - Math.floor(w * 0.5);
    const ty = y - Math.floor(h * 0.5);

    // Underwater submerged shadow halo
    ctx.fillStyle = 'rgba(10, 32, 48, 0.34)';
    ctx.fillRect(lx - 2, ty + h - 4, w + 4, 8);
    // Frothy pixel-art foam ring lapping around boulder base
    ctx.fillStyle = detail.poolFoam;
    ctx.globalAlpha = 0.85;
    ctx.fillRect(lx - 4, ty + h - 4, w + 8, 2);
    ctx.fillRect(lx - 2, ty + h - 2, w + 4, 2);
    ctx.fillRect(lx - 4, ty + h - 6, 4, 2);
    ctx.fillRect(lx + w, ty + h - 6, 4, 2);
    // Trailing white water foam flecks
    ctx.globalAlpha = 0.58;
    ctx.fillRect(lx + 2, ty + h + 2, Math.max(4, w - 6), 2);
    ctx.globalAlpha = 1;

    drawPixelBoulder(x, y, size, true);
  };

  // Helper: lush pixel-art cattail reeds (totoras)
  const drawReedCluster = (rx: number, ry: number, count = 5) => {
    const x = snap2(rx);
    const y = snap2(ry);
    for (let s = 0; s < count; s++) {
      const ox = x + (s - Math.floor(count * 0.5)) * 4 + snap2((rand() - 0.5) * 4);
      const oy = y + snap2((rand() - 0.5) * 4);
      const h = 10 + Math.floor(rand() * 10);
      const lean = s < count * 0.5 ? -2 : 2;

      // Ground/water base shadow
      ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
      ctx.fillRect(ox - 1, oy, 4, 2);
      // Dark outline & stem
      ctx.fillStyle = detail.reedDark;
      ctx.fillRect(ox, oy - h, 4, h);
      // Vibrant blade interior
      ctx.fillStyle = s % 2 === 0 ? detail.reedMid : detail.reedLight;
      ctx.fillRect(ox, oy - h, 2, h - 2);
      // Curved leaf tip
      ctx.fillStyle = detail.reedLight;
      ctx.fillRect(ox + lean, oy - h - 2, 2, 4);
      // Iconic cylindrical cattail head (totora) on taller stalks
      if (s % 2 === 0 && h >= 12) {
        ctx.fillStyle = detail.reedDark;
        ctx.fillRect(ox - 1, oy - h - 4, 4, 6);
        ctx.fillStyle = detail.reedTip;
        ctx.fillRect(ox, oy - h - 3, 2, 4);
      }
    }
  };

  // Helper: crisp pixel-art floating lilypad with optional lotus blossom
  const drawLilypad = (lx: number, ly: number, r: number, withFlower = false) => {
    const x = snap2(lx);
    const y = snap2(ly);
    const rx = Math.max(6, snap2(r));
    const ry = Math.max(4, snap2(r * 0.72));

    // Cast shadow on water surface
    ctx.fillStyle = 'rgba(8, 28, 38, 0.34)';
    ctx.fillRect(x - rx + 2, y - ry + 4, rx * 2 - 2, ry * 2 - 2);

    // Pixelated circular silhouette with V-notch on right
    for (let dy = -ry; dy <= ry; dy += 2) {
      for (let dx = -rx; dx <= rx; dx += 2) {
        const nd = (dx * dx) / (rx * rx) + (dy * dy) / (ry * ry);
        if (nd > 1.0) continue;
        // Characteristic lilypad wedge notch
        if (dx > 0 && Math.abs(dy) <= Math.max(1, dx * 0.32)) continue;
        const isEdge = nd > 0.68;
        const isLit = dy < 0 && dx < rx * 0.25 && !isEdge;
        ctx.fillStyle = isEdge
          ? detail.lilyDark
          : isLit
            ? detail.lilyLight
            : detail.lilyMid;
        ctx.fillRect(x + dx, y + dy, 2, 2);
      }
    }

    if (withFlower) {
      ctx.fillStyle = detail.lilyDark;
      ctx.fillRect(x - 4, y - 4, 8, 6);
      ctx.fillStyle = detail.lilyFlower;
      ctx.fillRect(x - 2, y - 4, 4, 4);
      ctx.fillRect(x - 4, y - 2, 8, 2);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x - 2, y - 2, 2, 2);
    }
  };

  // Helper: subtle underwater pixel-art pond fish silhouette
  const drawSubmergedFish = (fx: number, fy: number, dirRight: boolean) => {
    const x = snap2(fx);
    const y = snap2(fy);
    const d = dirRight ? 1 : -1;
    ctx.fillStyle = detail.fishColor;
    // Body
    ctx.fillRect(x - 2, y - 2, 6, 4);
    ctx.fillRect(x + d * 4, y - 1, 2, 2);
    // Tail fin
    ctx.fillRect(x - d * 4, y - 2, 2, 2);
    ctx.fillRect(x - d * 4, y + 2, 2, 2);
    ctx.fillRect(x - d * 6, y - 3, 2, 2);
    ctx.fillRect(x - d * 6, y + 3, 2, 2);
  };

  // ============================================================================
  // 1. RICH ORGANIC PAINTED GROUND BASE (soft biome washes + fine stipple)
  // ============================================================================
  ctx.fillStyle = palette.grassBase;
  ctx.fillRect(0, 0, worldWidth, worldHeight);

  for (let i = 0; i < 190; i++) {
    const px = rand() * worldWidth;
    const py = rand() * worldHeight;
    const r = 90 + rand() * 190;
    const tint =
      i % 3 === 0
        ? palette.grassLight
        : i % 3 === 1
          ? palette.grassShade
          : palette.grassMid;
    const grad = ctx.createRadialGradient(px, py, r * 0.12, px, py, r);
    grad.addColorStop(0, tint);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.save();
    ctx.globalAlpha = 0.34;
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(px, py, r * 1.15, r * 0.85, rand() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  for (let i = 0; i < 9500; i++) {
    const gx = Math.floor(rand() * worldWidth);
    const gy = Math.floor(rand() * worldHeight);
    ctx.fillStyle = i % 2 === 0 ? detail.grainDark : detail.grainLight;
    ctx.fillRect(gx, gy, i % 5 === 0 ? 3 : 2, 2);
  }

  // ============================================================================
  // 2. TRUE PIXEL-ART LAKES & RIVERS ON 4PX CELL GRID (fBM + BAYER DITHERING)
  // ============================================================================
  const poolScale = biome === 'rivers' || biome === 'swamp' ? 1.24 : 1.02;
  const jitter = (amt: number) => (rand() - 0.5) * amt;

  const pools: PoolSpec[] = [
    {
      cx: worldWidth * 0.25 + jitter(150),
      cy: worldHeight * 0.2 + jitter(105),
      rx: 108 * poolScale,
      ry: 68 * poolScale,
      phase: rand() * Math.PI * 2,
    },
    {
      cx: worldWidth * 0.75 + jitter(150),
      cy: worldHeight * 0.8 + jitter(105),
      rx: 112 * poolScale,
      ry: 70 * poolScale,
      phase: rand() * Math.PI * 2,
    },
    {
      cx: worldWidth * 0.63 + jitter(125),
      cy: worldHeight * 0.26 + jitter(85),
      rx: 80 * poolScale,
      ry: 52 * poolScale,
      phase: rand() * Math.PI * 2,
    },
    {
      cx: worldWidth * 0.37 + jitter(125),
      cy: worldHeight * 0.74 + jitter(85),
      rx: 80 * poolScale,
      ry: 52 * poolScale,
      phase: rand() * Math.PI * 2,
    },
  ];

  const riverNodes: RiverNode[] = [];
  const riverIslets: IsletSpec[] = [];
  if (biome === 'rivers' || biome === 'ice') {
    const riverSteps = 60;
    const riverPhase = rand() * Math.PI * 2;
    for (let i = 0; i <= riverSteps; i++) {
      const t = i / riverSteps;
      const sway =
        Math.sin(t * Math.PI * 2.9 + riverPhase) * 112 +
        Math.sin(t * Math.PI * 6.4 + riverPhase * 1.7) * 34;
      const halfW =
        46 +
        Math.sin(t * Math.PI * 5.2 + riverPhase * 0.8) * 11 +
        Math.cos(t * Math.PI * 11.0 + riverPhase) * 5;
      riverNodes.push({
        x: worldWidth * (0.14 + t * 0.72) + sway,
        y: worldHeight * (0.04 + t * 0.92) - sway * 0.42,
        halfW,
      });
    }

    // Add 2 organic mossy rocky islets in wider bends (clear of central stone plaza)
    for (const frac of [0.28, 0.72]) {
      const idx = Math.floor(frac * riverSteps);
      const rn = riverNodes[idx];
      if (rn && Math.hypot(rn.x - midX, rn.y - midY) > 255) {
        riverIslets.push({
          x: rn.x + (rand() - 0.5) * 14,
          y: rn.y + (rand() - 0.5) * 10,
          r: 16 + rand() * 6,
        });
      }
    }
  }

  // 4px grid dimensions (~650x500 for 2600x2000)
  const gridW = Math.ceil(worldWidth / PIXEL_CELL);
  const gridH = Math.ceil(worldHeight / PIXEL_CELL);
  const totalCells = gridW * gridH;

  // Signed distance field (in world px): <0 = water, >=0 = land
  const sdfGrid = new Float32Array(totalCells);
  sdfGrid.fill(999);

  // Track active bounding cells so we only touch ~15% of the map
  const activeMask = new Uint8Array(totalCells);
  const marginPx = 76;

  // 2a. Stamp organic fBM-perturbed lakes into sdfGrid
  for (let pIdx = 0; pIdx < pools.length; pIdx++) {
    const p = pools[pIdx];
    const avgR = (p.rx + p.ry) * 0.5;
    const minGX = Math.max(0, Math.floor((p.cx - p.rx * 1.45 - marginPx) / PIXEL_CELL));
    const maxGX = Math.min(gridW - 1, Math.ceil((p.cx + p.rx * 1.45 + marginPx) / PIXEL_CELL));
    const minGY = Math.max(0, Math.floor((p.cy - p.ry * 1.45 - marginPx) / PIXEL_CELL));
    const maxGY = Math.min(gridH - 1, Math.ceil((p.cy + p.ry * 1.45 + marginPx) / PIXEL_CELL));

    for (let gy = minGY; gy <= maxGY; gy++) {
      const wy = gy * PIXEL_CELL + PIXEL_CELL * 0.5;
      const dyNorm = (wy - p.cy) / p.ry;
      const rowOff = gy * gridW;
      for (let gx = minGX; gx <= maxGX; gx++) {
        const wx = gx * PIXEL_CELL + PIXEL_CELL * 0.5;
        const dxNorm = (wx - p.cx) / p.rx;
        const rawNormSq = dxNorm * dxNorm + dyNorm * dyNorm;
        if (rawNormSq > 3.2) continue;

        const rawNorm = Math.sqrt(rawNormSq);
        const ang = Math.atan2(dyNorm, dxNorm);
        // Multi-scale organic shoreline bays, coves, and inlets
        const lobe =
          Math.sin(ang * 3 + p.phase) * 0.14 +
          Math.cos(ang * 5 - p.phase * 1.3) * 0.08 +
          (fbm2D(wx * 0.015, wy * 0.015, noiseSeed + pIdx * 37) - 0.5) * 0.34;
        const d = (rawNorm - (1.0 + lobe)) * avgR;
        const idx = rowOff + gx;
        if (d < sdfGrid[idx]) {
          sdfGrid[idx] = d;
        }
        if (d < marginPx) {
          activeMask[idx] = 1;
        }
      }
    }
  }

  // 2b. Stamp meandering fBM-perturbed river into sdfGrid (only inside segment bboxes)
  if (riverNodes.length > 1) {
    // Pass 2b: Stamp meandering river raw distance first (ZERO noise calls inside segment loop!),
    // then apply fBM organic bank perturbation ONCE per active river cell for 4x faster generation!
    const riverRawDist = new Float32Array(totalCells);
    riverRawDist.fill(999);

    for (let s = 0; s < riverNodes.length - 1; s++) {
      const a = riverNodes[s];
      const b = riverNodes[s + 1];
      const maxHW = Math.max(a.halfW, b.halfW) + 26;
      const pad = maxHW + marginPx;
      const minGX = Math.max(0, Math.floor((Math.min(a.x, b.x) - pad) / PIXEL_CELL));
      const maxGX = Math.min(gridW - 1, Math.ceil((Math.max(a.x, b.x) + pad) / PIXEL_CELL));
      const minGY = Math.max(0, Math.floor((Math.min(a.y, b.y) - pad) / PIXEL_CELL));
      const maxGY = Math.min(gridH - 1, Math.ceil((Math.max(a.y, b.y) + pad) / PIXEL_CELL));

      const abx = b.x - a.x;
      const aby = b.y - a.y;
      const abLenSq = Math.max(1, abx * abx + aby * aby);

      for (let gy = minGY; gy <= maxGY; gy++) {
        const wy = gy * PIXEL_CELL + PIXEL_CELL * 0.5;
        const rowOff = gy * gridW;
        for (let gx = minGX; gx <= maxGX; gx++) {
          const wx = gx * PIXEL_CELL + PIXEL_CELL * 0.5;
          let t = ((wx - a.x) * abx + (wy - a.y) * aby) / abLenSq;
          if (t < 0) t = 0;
          else if (t > 1) t = 1;
          const dx = wx - (a.x + abx * t);
          const dy = wy - (a.y + aby * t);
          const localHW = a.halfW + (b.halfW - a.halfW) * t;
          const maxR = localHW + marginPx + 24;
          const distSq = dx * dx + dy * dy;
          if (distSq > maxR * maxR) continue;

          const rawD = Math.sqrt(distSq) - localHW;
          const idx = rowOff + gx;
          if (rawD < riverRawDist[idx]) {
            riverRawDist[idx] = rawD;
          }
        }
      }
    }

    // Apply organic multi-scale shoreline perturbation ONCE per cell near river
    for (let gy = 0; gy < gridH; gy++) {
      const wy = gy * PIXEL_CELL + PIXEL_CELL * 0.5;
      const rowOff = gy * gridW;
      for (let gx = 0; gx < gridW; gx++) {
        const idx = rowOff + gx;
        const rawD = riverRawDist[idx];
        if (rawD > marginPx + 22) continue;
        const wx = gx * PIXEL_CELL + PIXEL_CELL * 0.5;
        const bankNoise =
          (fbm2D(wx * 0.017, wy * 0.017, noiseSeed + 701) - 0.5) * 32 +
          (valueNoise2D(wx * 0.055, wy * 0.055, noiseSeed + 919) - 0.5) * 10;
        const d = rawD - bankNoise;
        if (d < sdfGrid[idx]) {
          sdfGrid[idx] = d;
        }
        if (d < marginPx) {
          activeMask[idx] = 1;
        }
      }
    }

    // Carve small rocky sandbar islets inside wide bends
    for (let k = 0; k < riverIslets.length; k++) {
      const isl = riverIslets[k];
      const pad = isl.r + 22;
      const minGX = Math.max(0, Math.floor((isl.x - pad) / PIXEL_CELL));
      const maxGX = Math.min(gridW - 1, Math.ceil((isl.x + pad) / PIXEL_CELL));
      const minGY = Math.max(0, Math.floor((isl.y - pad) / PIXEL_CELL));
      const maxGY = Math.min(gridH - 1, Math.ceil((isl.y + pad) / PIXEL_CELL));
      for (let gy = minGY; gy <= maxGY; gy++) {
        const wy = gy * PIXEL_CELL + PIXEL_CELL * 0.5;
        const rowOff = gy * gridW;
        for (let gx = minGX; gx <= maxGX; gx++) {
          const wx = gx * PIXEL_CELL + PIXEL_CELL * 0.5;
          const n = (valueNoise2D(wx * 0.08, wy * 0.08, noiseSeed + 1231 + k * 19) - 0.5) * 8;
          const dIsl = isl.r + n - Math.hypot(wx - isl.x, wy - isl.y);
          if (dIsl > -10) {
            const idx = rowOff + gx;
            if (dIsl > sdfGrid[idx]) {
              sdfGrid[idx] = dIsl;
            }
          }
        }
      }
    }
  }

  // 2c. Rasterize the 4px pixel-art water, dithered depth, caustics, waves,
  //     sandy shores, and chunky northern vertical mini-barrancas into ImageData!
  const waterCanvas = document.createElement('canvas');
  waterCanvas.width = gridW;
  waterCanvas.height = gridH;
  const wCtx = waterCanvas.getContext('2d');

  // Record cliff rim & shore cells for 2px pixel-art prop placement
  const propBankSpots: Array<{x: number; y: number; isNorth: boolean}> = [];
  const submergedRockSpots: Array<{x: number; y: number}> = [];
  const waterBoulderSpots: Array<{x: number; y: number}> = [];
  const deepWaterSpots: Array<{x: number; y: number}> = [];

  if (wCtx && typeof wCtx.createImageData === 'function') {
    const imgData = wCtx.createImageData(gridW, gridH);
    const data = imgData.data;

    const putPx = (idx: number, rgb: RGB, alpha = 255) => {
      const p = idx << 2;
      data[p] = rgb[0];
      data[p + 1] = rgb[1];
      data[p + 2] = rgb[2];
      data[p + 3] = alpha;
    };

    const blendPx = (idx: number, rgb: RGB, t: number) => {
      const p = idx << 2;
      if (data[p + 3] === 0) {
        data[p] = rgb[0];
        data[p + 1] = rgb[1];
        data[p + 2] = rgb[2];
        data[p + 3] = Math.round(t * 255);
        return;
      }
      const inv = 1 - t;
      data[p] = Math.round(data[p] * inv + rgb[0] * t);
      data[p + 1] = Math.round(data[p + 1] * inv + rgb[1] * t);
      data[p + 2] = Math.round(data[p + 2] * inv + rgb[2] * t);
    };

    // Pass 1: Water interior (dithered 4-tone depth, caustics, curved waves, foam)
    //         and smooth southern/sloping sandy/pebbly shoreline transitions
    for (let gy = 1; gy < gridH - 1; gy++) {
      const rowOff = gy * gridW;
      const wy = gy * PIXEL_CELL + 2;
      const bayerRow = (gy & 3) << 2;

      for (let gx = 1; gx < gridW - 1; gx++) {
        const idx = rowOff + gx;
        if (!activeMask[idx]) continue;

        const d = sdfGrid[idx];
        const bayer = BAYER_4X4[bayerRow | (gx & 3)];
        const wx = gx * PIXEL_CELL + 2;

        if (d < 0) {
          // --- WATER PIXEL ---
          const bedNoise =
            (fbm2D(wx * 0.032, wy * 0.032, noiseSeed + 1501) - 0.5) * 9;
          const depth = -d + bedNoise;

          // Continuous tone 0..3 across [0..46px] depth with Bayer 4x4 dithering
          let toneF: number;
          if (depth < 9) {
            toneF = (depth / 9) * 0.9;
          } else if (depth < 22) {
            toneF = 0.9 + ((depth - 9) / 13) * 1.1;
          } else if (depth < 38) {
            toneF = 2.0 + ((depth - 22) / 16) * 1.0;
          } else {
            toneF = 3.0;
          }

          let toneIdx = Math.floor(toneF + bayer * 0.78 + 0.5);
          if (toneIdx < 0) toneIdx = 0;
          else if (toneIdx > 3) toneIdx = 3;

          let rgb: RGB = detail.waterTones[toneIdx];
          putPx(idx, rgb, 255);

          // Delicate organic underwater caustic light web in shallow & mid water
          if (depth > 4 && depth < 26) {
            const c1 = Math.abs(
              valueNoise2D(wx * 0.058 + wy * 0.015, wy * 0.072, noiseSeed + 2003) -
                0.5,
            );
            const c2 = Math.abs(
              valueNoise2D(
                wx * 0.052 - wy * 0.02 + 13.7,
                wy * 0.068 + 8.3,
                noiseSeed + 2111,
              ) - 0.5,
            );
            if (c1 < 0.036 || c2 < 0.036) {
              blendPx(
                idx,
                toneIdx <= 1
                  ? detail.waterCausticRgb
                  : detail.waterTones[Math.max(0, toneIdx - 1)],
                toneIdx <= 1 ? 0.52 : 0.65,
              );
            }
          }

          // Curved multi-pixel organic wave crests & dark troughs (softly blended)
          if (depth > 8) {
            const patch = valueNoise2D(wx * 0.022, wy * 0.026, noiseSeed + 2609);
            if (patch > 0.45) {
              const warp =
                Math.sin(wx * 0.042 + wy * 0.012) * 2.2 +
                valueNoise2D(wx * 0.04, wy * 0.04, noiseSeed + 2713) * 2.6;
              const phase = wy * 0.165 + warp;
              const wave = Math.sin(phase);
              if (wave > 0.89 && hash2D(gx >> 1, gy, noiseSeed + 2801) > 0.3) {
                blendPx(idx, detail.waterCrestRgb, 0.72);
              } else if (wave < -0.84 && toneIdx >= 1) {
                blendPx(idx, detail.waterTroughRgb, 0.55);
              }
            }
          }

          // Delicate shoreline foam flecks right along gentle edges
          if (-d < 4.2) {
            const foamN = valueNoise2D(wx * 0.12, wy * 0.12, noiseSeed + 3109);
            if (foamN + bayer * 0.35 > 0.62) {
              blendPx(idx, detail.foamRgb, 0.76);
            }
          }

          // Sample candidate spots for submerged rocks, emerging boulders, and fish
          if (-d > 6 && -d < 20 && (gx & 7) === 3 && (gy & 7) === 3) {
            if (hash2D(gx, gy, noiseSeed + 4111) > 0.66) {
              submergedRockSpots.push({x: wx, y: wy});
            } else if (hash2D(gx, gy, noiseSeed + 4217) > 0.86) {
              waterBoulderSpots.push({x: wx, y: wy});
            }
          } else if (-d > 20 && (gx & 15) === 7 && (gy & 15) === 7) {
            if (hash2D(gx, gy, noiseSeed + 4339) > 0.65) {
              deepWaterSpots.push({x: wx, y: wy});
            }
          }
        } else if (d < 17) {
          // --- GENTLE SHORELINE TRANSITION (wet damp rim -> sandy shore -> grass) ---
          // Check whether this shore cell is on a northern rim (water directly south);
          // northern rims will get the overhanging grassy cliff lip in Pass 2.
          const southIsWater = sdfGrid[idx + gridW] < 0;
          const south2IsWater =
            gy + 2 < gridH && sdfGrid[idx + gridW * 2] < 0;
          if (southIsWater || south2IsWater) {
            continue;
          }

          const shoreNoise =
            (valueNoise2D(wx * 0.09, wy * 0.09, noiseSeed + 3511) - 0.5) * 4.5;
          const effD = d + shoreNoise;

          if (effD < 4.2) {
            const isPebble = hash2D(gx, gy, noiseSeed + 3607) > 0.86;
            putPx(idx, isPebble ? detail.shorePebbleRgb : detail.shoreWetRgb, 245);
          } else if (effD < 11.5) {
            const blend = (effD - 4.2) / 7.3;
            const useSand = blend + bayer * 0.55 > 0.22;
            const isPebble = hash2D(gx, gy, noiseSeed + 3671) > 0.9;
            if (isPebble) {
              putPx(idx, detail.shorePebbleRgb, 235);
            } else if (useSand) {
              putPx(idx, detail.shoreSandRgb, effD > 9 ? 195 : 235);
            } else {
              putPx(idx, detail.shoreWetRgb, 225);
            }
          } else if (effD < 15.5) {
            // Bayer-dithered feather into surrounding biome grass
            const fade = (effD - 11.5) / 4.0;
            if (fade + bayer * 0.65 < 0.42) {
              putPx(idx, detail.shoreSandRgb, 155);
            }
          }

          if (d > 2 && d < 10 && (gx & 7) === 2 && (gy & 7) === 5) {
            if (hash2D(gx, gy, noiseSeed + 4447) > 0.62) {
              propBankSpots.push({x: wx, y: wy, isNorth: false});
            }
          }
        }
      }
    }

    // Pass 2: Chunky 12-20px Pixel-Art Northern Mini-Barrancas (Vertical Cliffs)
    // For every northern rim cell where land sits directly above water, project
    // an overhanging mossy turf lip + striated earthen/rocky cliff face + water shadow + foam!
    const cliffMaxCells = 5;
    for (let gy = 2; gy < gridH - cliffMaxCells - 3; gy++) {
      const rowOff = gy * gridW;
      const wy = gy * PIXEL_CELL + 2;
      for (let gx = 2; gx < gridW - 2; gx++) {
        const idx = rowOff + gx;
        if (!activeMask[idx]) continue;

        // Rim condition: land at (gx, gy), water immediately south at (gx, gy + 1)
        const dHere = sdfGrid[idx];
        const dSouth = sdfGrid[idx + gridW];
        if (dHere < 0 || dSouth >= 0) continue;

        const wx = gx * PIXEL_CELL + 2;
        // Measure how strongly south-facing the bank normal is
        const gradX = sdfGrid[idx + 1] - sdfGrid[idx - 1];
        const gradY = sdfGrid[idx - gridW] - dSouth; // positive when land is north, water is south
        const gradLen = Math.max(0.01, Math.hypot(gradX, gradY));
        const northFacing = gradY / gradLen;
        if (northFacing < 0.16) continue;

        // Organic height variation: 3 to 5 cells = 12px to 20px vertical cliff!
        const cliffNoise = fbm2D(wx * 0.025, wy * 0.025, noiseSeed + 5101);
        const cliffCells = Math.max(
          2,
          Math.min(
            cliffMaxCells,
            Math.round((2.6 + cliffNoise * 2.5) * Math.min(1, northFacing * 1.18)),
          ),
        );

        // Overhanging irregular grassy/mossy lip (top rim + bright crest)
        const lipJut = hash2D(gx, gy, noiseSeed + 5209) > 0.62 ? 1 : 0;
        const rimHighlight = hash2D(gx, gy - 1, noiseSeed + 5233) > 0.45;
        putPx(idx - gridW, rimHighlight ? detail.cliffLipLightRgb : detail.cliffLipRgb, 235);
        putPx(idx, detail.cliffLipRgb, 255);

        // Dark crisp contour directly below the grassy overhang
        const contourRow = gy + 1 + lipJut;
        if (lipJut === 1) {
          putPx((gy + 1) * gridW + gx, detail.cliffLipRgb, 255);
        }
        putPx(contourRow * gridW + gx, detail.cliffContourRgb, 255);

        // Column-specific vertical crevice/rock pattern for chiseled pixel craft
        const colRand = hash2D(gx, gy >> 2, noiseSeed + 5303);
        const isCreviceCol = colRand < 0.22;
        const hasRockEmbed = colRand > 0.72;
        const hasHangingVine = colRand > 0.56 && colRand <= 0.66;

        // Vertical striated earthen & rocky bank face
        for (let step = 1; step <= cliffCells; step++) {
          const cy = contourRow + step;
          if (cy >= gridH - 2) break;
          const cIdx = cy * gridW + gx;
          // Stop if cliff runs back onto land (very narrow bay)
          if (sdfGrid[cIdx] >= 2) break;

          const frac = step / cliffCells;
          let faceRgb: RGB;
          if (hasHangingVine && step <= 2) {
            faceRgb = detail.cliffVineRgb;
          } else if (isCreviceCol && step > 1) {
            faceRgb = detail.cliffDarkRgb;
          } else if (hasRockEmbed && step >= 2 && step < cliffCells) {
            faceRgb = detail.cliffRockRgb;
          } else if (frac <= 0.4) {
            faceRgb = detail.cliffTopRgb;
          } else if (frac <= 0.78) {
            faceRgb = detail.cliffMidRgb;
          } else {
            faceRgb = detail.cliffDarkRgb;
          }

          putPx(cIdx, faceRgb, 255);
        }

        // Cast shadow & frothy pixel foam lapping on water at cliff foot
        const footY = contourRow + cliffCells + 1;
        if (footY < gridH - 1) {
          const fIdx = footY * gridW + gx;
          if (sdfGrid[fIdx] < 0) {
            const foamPulse = valueNoise2D(wx * 0.12, wy * 0.12, noiseSeed + 5641);
            if (foamPulse > 0.54) {
              putPx(fIdx, detail.foamRgb, 240);
            } else {
              blendPx(fIdx, detail.waterTroughRgb, 0.52);
            }
          }
          if (footY + 1 < gridH - 1) {
            const fIdx2 = (footY + 1) * gridW + gx;
            if (sdfGrid[fIdx2] < 0) {
              blendPx(fIdx2, detail.waterTroughRgb, 0.3);
            }
          }
        }

        if ((gx & 7) === 1 && hash2D(gx, gy, noiseSeed + 5807) > 0.72) {
          propBankSpots.push({x: wx, y: wy - 4, isNorth: true});
        }
      }
    }

    wCtx.putImageData(imgData, 0, 0);

    // Blit crisp 4px pixel-art water/cliff canvas onto main terrain with ZERO blur!
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(
      waterCanvas,
      0,
      0,
      gridW,
      gridH,
      0,
      0,
      gridW * PIXEL_CELL,
      gridH * PIXEL_CELL,
    );
    ctx.restore();
  }

  // Fast water-membership query directly against our exact perturbed sdfGrid!
  const getWaterSdfAt = (wx: number, wy: number): number => {
    const gx = Math.floor(wx / PIXEL_CELL);
    const gy = Math.floor(wy / PIXEL_CELL);
    if (gx < 0 || gy < 0 || gx >= gridW || gy >= gridH) return 999;
    return sdfGrid[gy * gridW + gx];
  };

  // ============================================================================
  // 2.5. HAND-CRAFTED 2PX PIXEL-ART WATER & BANK PROPS
  // ============================================================================

  // Submerged mossy river rocks visible under shallow translucent water
  ctx.save();
  ctx.globalAlpha = biome === 'ash' ? 0.45 : 0.42;
  for (let i = 0; i < submergedRockSpots.length; i++) {
    const sr = submergedRockSpots[i];
    const x = snap2(sr.x);
    const y = snap2(sr.y);
    const w = 6 + Math.floor(rand() * 3) * 2;
    const h = 4 + Math.floor(rand() * 2) * 2;
    ctx.fillStyle = detail.stoneCrack;
    ctx.fillRect(x - 2, y, w, h);
    ctx.fillStyle = detail.stoneMain;
    ctx.fillRect(x, y, w - 4, h - 2);
  }
  ctx.restore();

  // Emerging mossy boulders with frothy white foam rings
  for (let i = 0; i < waterBoulderSpots.length; i++) {
    const wb = waterBoulderSpots[i];
    if (Math.hypot(wb.x - midX, wb.y - midY) < 208) continue;
    drawWaterBoulder(wb.x, wb.y, 5.5 + rand() * 3.5);
  }

  // Mossy boulders & reeds atop river islets
  for (let i = 0; i < riverIslets.length; i++) {
    const isl = riverIslets[i];
    drawWaterBoulder(isl.x - 4, isl.y - 2, 7.5);
    drawPixelBoulder(isl.x + 8, isl.y + 4, 4.5, true);
    if (biome === 'rivers') {
      drawReedCluster(isl.x + 2, isl.y - 4, 4);
    }
  }

  // Biome-specific water surface accents: lilypads, pond fish, ice floes, obsidian plates
  if (biome === 'meadow' || biome === 'rivers' || biome === 'swamp') {
    // Floating lilypad clusters in calm bays
    const lilyClusterSpots = submergedRockSpots.filter((_, idx) => idx % 3 === 0);
    for (let i = 0; i < lilyClusterSpots.length; i++) {
      const sp = lilyClusterSpots[i];
      if (Math.hypot(sp.x - midX, sp.y - midY) < 205) continue;
      if (getWaterSdfAt(sp.x, sp.y) > -6) continue;
      const pads = biome === 'swamp' ? 3 : 2;
      for (let p = 0; p < pads; p++) {
        const px = sp.x + (rand() - 0.5) * 24;
        const py = sp.y + (rand() - 0.5) * 16;
        if (getWaterSdfAt(px, py) < -5) {
          drawLilypad(px, py, 5 + rand() * 4.5, p === 0 && rand() > 0.45);
        }
      }
    }

    // Subtle dark silhouettes of tiny pond fish in wider deep water
    for (let i = 0; i < deepWaterSpots.length; i++) {
      const ds = deepWaterSpots[i];
      if (Math.hypot(ds.x - midX, ds.y - midY) < 205) continue;
      drawSubmergedFish(ds.x, ds.y, rand() > 0.5);
      if (rand() > 0.5) {
        drawSubmergedFish(ds.x + 14, ds.y + 8, rand() > 0.5);
      }
    }
  } else if (biome === 'ice') {
    // Angular cracked pixel-art ice floes & frost shelves
    for (let i = 0; i < deepWaterSpots.length; i++) {
      const ds = deepWaterSpots[i];
      if (Math.hypot(ds.x - midX, ds.y - midY) < 205) continue;
      const x = snap2(ds.x);
      const y = snap2(ds.y);
      const w = 16 + Math.floor(rand() * 8) * 2;
      const h = 8 + Math.floor(rand() * 4) * 2;
      ctx.fillStyle = 'rgba(30, 74, 114, 0.45)';
      ctx.fillRect(x - w * 0.5 + 2, y - h * 0.5 + 4, w, h);
      ctx.fillStyle = '#c8ecfc';
      ctx.fillRect(x - w * 0.5, y - h * 0.5, w, h);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x - w * 0.5 + 2, y - h * 0.5, w - 6, 2);
      // Glacial fracture crack
      ctx.fillStyle = '#4e91bd';
      ctx.fillRect(x - 2, y - h * 0.5 + 2, 2, Math.max(2, h - 4));
      ctx.fillRect(x, y, 6, 2);
    }
  } else if (biome === 'ash') {
    // Cooled jagged obsidian rock rafts floating on glowing magma
    for (let i = 0; i < deepWaterSpots.length; i++) {
      const ds = deepWaterSpots[i];
      if (Math.hypot(ds.x - midX, ds.y - midY) < 205) continue;
      const x = snap2(ds.x);
      const y = snap2(ds.y);
      const w = 16 + Math.floor(rand() * 6) * 2;
      const h = 10 + Math.floor(rand() * 3) * 2;
      ctx.fillStyle = '#fde047';
      ctx.fillRect(x - w * 0.5 - 2, y - h * 0.5 - 2, w + 4, h + 4);
      ctx.fillStyle = '#241a17';
      ctx.fillRect(x - w * 0.5, y - h * 0.5, w, h);
      ctx.fillStyle = '#4a3832';
      ctx.fillRect(x - w * 0.5 + 2, y - h * 0.5 + 2, w - 6, 2);
    }
  }

  // Bank boulders & lush cattail reed clusters around shores and mini-barrancas
  for (let i = 0; i < propBankSpots.length; i++) {
    const bp = propBankSpots[i];
    if (
      Math.hypot(bp.x - midX, bp.y - midY) < 205 ||
      Math.hypot(bp.x - blueBx, bp.y - blueBy) < 175 ||
      Math.hypot(bp.x - redBx, bp.y - redBy) < 175
    ) {
      continue;
    }
    const roll = rand();
    if (roll < 0.52) {
      drawPixelBoulder(bp.x, bp.y, 4.5 + rand() * 4, true);
    } else if (
      !bp.isNorth &&
      (biome === 'meadow' || biome === 'rivers' || biome === 'swamp')
    ) {
      drawReedCluster(bp.x, bp.y, 4 + Math.floor(rand() * 3));
    } else if (bp.isNorth) {
      drawPixelBoulder(bp.x, bp.y, 4 + rand() * 3.5, true);
    }
  }

  // ============================================================================
  // 2.8. SUBTLE NON-BLOCKING LAND MICRO-TERRACES (GRASSY ROCKY RIDGES)
  // ============================================================================
  const drawLandMicroTerrace = (
    cx: number,
    cy: number,
    width: number,
    arcLift: number,
    maxHeight: number,
  ) => {
    const segs = 14;
    const pts: Array<{x: number; y: number; h: number}> = [];
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const arch = Math.sin(t * Math.PI);
      pts.push({
        x: snap2(cx - width * 0.5 + width * t),
        y: snap2(cy - arch * arcLift + Math.sin(t * Math.PI * 3 + cx * 0.02) * 2),
        h: Math.round(maxHeight * Math.pow(arch, 0.7)),
      });
    }

    ctx.save();
    const elevGrad = ctx.createRadialGradient(
      cx,
      cy - arcLift * 0.85,
      6,
      cx,
      cy - arcLift * 0.85,
      width * 0.56,
    );
    elevGrad.addColorStop(0, palette.grassLight);
    elevGrad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = 0.22;
    ctx.fillStyle = elevGrad;
    ctx.beginPath();
    ctx.ellipse(
      cx,
      cy - arcLift * 0.7,
      width * 0.52,
      arcLift * 1.1 + 14,
      0,
      0,
      Math.PI * 2,
    );
    ctx.fill();
    ctx.globalAlpha = 1;

    for (let i = 0; i < segs; i++) {
      const a = pts[i];
      const b = pts[i + 1];
      if (a.h < 2 && b.h < 2) continue;

      const x0 = Math.min(a.x, b.x);
      const w = Math.max(4, Math.abs(b.x - a.x) + 2);
      const y = Math.round((a.y + b.y) * 0.5);
      const h = Math.round((a.h + b.h) * 0.5);

      // Stepped pixel-art ground shadow
      ctx.fillStyle = 'rgba(0, 0, 0, 0.2)';
      ctx.fillRect(x0 + 2, y + h, w, 4);
      // Upper earth/rock face
      ctx.fillStyle = detail.bankFaceTop;
      ctx.fillRect(x0, y, w, Math.max(2, Math.round(h * 0.55)));
      // Lower shadowed face
      ctx.fillStyle = detail.bankFaceDark;
      ctx.fillRect(x0, y + Math.round(h * 0.5), w, Math.max(2, Math.ceil(h * 0.5)));
      // Vertical rock crevice striation
      if (h >= 4 && i % 2 === 0) {
        ctx.fillStyle = detail.stoneCrack;
        ctx.fillRect(x0 + 2, y + 2, 2, Math.max(2, h - 2));
      }
      // Overhanging grassy lip & dark outline
      ctx.fillStyle = detail.bankLipContour;
      ctx.fillRect(x0, y, w, 2);
      ctx.fillStyle = detail.bankTopLip;
      ctx.fillRect(x0, y - 2, w, 2);
    }

    drawPixelBoulder(pts[2].x, pts[2].y + pts[2].h + 2, 4, true);
    drawPixelBoulder(pts[segs - 2].x, pts[segs - 2].y + pts[segs - 2].h + 2, 4, true);
    ctx.restore();
  };

  const terraceCandidates: Array<[number, number]> = [
    [worldWidth * 0.14, worldHeight * 0.45],
    [worldWidth * 0.86, worldHeight * 0.55],
    [worldWidth * 0.44, worldHeight * 0.14],
    [worldWidth * 0.56, worldHeight * 0.86],
    [worldWidth * 0.19, worldHeight * 0.63],
    [worldWidth * 0.81, worldHeight * 0.37],
    [worldWidth * 0.35, worldHeight * 0.88],
    [worldWidth * 0.65, worldHeight * 0.12],
  ];
  for (let i = 0; i < terraceCandidates.length; i++) {
    const tx = terraceCandidates[i][0] + jitter(85);
    const ty = terraceCandidates[i][1] + jitter(55);
    if (
      Math.hypot(tx - blueBx, ty - blueBy) < 280 ||
      Math.hypot(tx - redBx, ty - redBy) < 280 ||
      Math.hypot(tx - midX, ty - midY) < 270 ||
      getWaterSdfAt(tx, ty) < 58
    ) {
      continue;
    }
    drawLandMicroTerrace(tx, ty, 80 + rand() * 44, 12 + rand() * 8, 6 + rand() * 4);
  }

  // ============================================================================
  // 3. SMOOTH WINDING PACKED-EARTH & FLAGSTONE ROADS (WITH RIVER BRIDGE CULVERTS)
  // ============================================================================
  const drawWindingRoad = (
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    roadWidth: number,
    secondary = false,
  ) => {
    const dist = Math.hypot(x2 - x1, y2 - y1);
    const steps = Math.max(24, Math.floor(dist / 16));
    const pts: Array<{x: number; y: number}> = [];
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const wobble = Math.sin(t * Math.PI * 3) * (secondary ? 22 : 30);
      pts.push({
        x: x1 + (x2 - x1) * t + wobble * 0.5,
        y: y1 + (y2 - y1) * t - wobble * 0.5,
      });
    }

    const strokePath = (width: number, color: string, alpha = 1) => {
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      pts.forEach((p, idx) => {
        if (idx === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      });
      ctx.stroke();
      ctx.restore();
    };

    strokePath(roadWidth + 18, palette.dirtEdge, 0.55);
    strokePath(roadWidth + 6, palette.dirtEdge, 0.9);
    strokePath(roadWidth - 4, palette.dirtRoad, 1);
    strokePath(roadWidth * 0.48, detail.roadHighlight, 0.65);

    for (let i = 1; i < pts.length - 1; i++) {
      const p = pts[i];
      const overWater = getWaterSdfAt(p.x, p.y) < 4;

      if (overWater) {
        // Tangent-aligned pixel-art stone bridge deck & twin parapet walls over water
        const prev = pts[i - 1];
        const next = pts[i + 1];
        const ang = Math.atan2(next.y - prev.y, next.x - prev.x);
        const halfR = roadWidth * 0.5 + 4;

        ctx.save();
        ctx.translate(snap2(p.x), snap2(p.y));
        ctx.rotate(ang);

        // Dark bridge underside shadow cast onto water below
        ctx.fillStyle = 'rgba(6, 18, 28, 0.36)';
        ctx.fillRect(-10, -halfR + 4, 20, halfR * 2 + 4);

        // Cobblestone bridge surface slab
        ctx.fillStyle = detail.stoneDark;
        ctx.fillRect(-9, -halfR + 3, 18, halfR * 2 - 6);
        ctx.fillStyle = detail.stoneMain;
        ctx.fillRect(-7, -halfR + 5, 14, halfR * 2 - 10);
        // Subtle transverse plank/flagstone joint highlight
        ctx.fillStyle = detail.stoneLight;
        ctx.fillRect(-7, -halfR + 5, 4, halfR * 2 - 10);

        // Twin weathered stone parapet walls along bridge edges
        for (const side of [-1, 1]) {
          const py = side < 0 ? -halfR - 1 : halfR - 5;
          ctx.fillStyle = detail.stoneCrack;
          ctx.fillRect(-9, py, 18, 6);
          ctx.fillStyle = detail.stoneMain;
          ctx.fillRect(-7, py + 1, 14, 4);
          ctx.fillStyle = detail.stoneLight;
          ctx.fillRect(-7, py + 1, 12, 2);
        }

        ctx.restore();
        continue;
      }

      for (let g = 0; g < 4; g++) {
        const rx = p.x + (rand() - 0.5) * roadWidth * 0.95;
        const ry = p.y + (rand() - 0.5) * roadWidth * 0.95;
        ctx.fillStyle = g % 2 === 0 ? detail.roadTrack : detail.roadHighlight;
        ctx.fillRect(Math.round(rx), Math.round(ry), 2, 2);
      }
      if (!secondary && i % 3 === 0) {
        const sx = Math.round(p.x + (rand() - 0.5) * roadWidth * 0.55);
        const sy = Math.round(p.y + (rand() - 0.5) * roadWidth * 0.55);
        const sw = 7 + Math.floor(rand() * 5);
        const sh = 5 + Math.floor(rand() * 3);
        ctx.fillStyle = detail.stoneDark;
        ctx.fillRect(sx, sy + 1, sw, sh);
        ctx.fillStyle = detail.stoneMain;
        ctx.fillRect(sx, sy, sw - 1, sh - 1);
        ctx.fillStyle = detail.stoneLight;
        ctx.fillRect(sx + 1, sy, sw - 3, 2);
      }
    }
  };

  drawWindingRoad(midX, midY, 520, 480, 42, true);
  drawWindingRoad(midX, midY, worldWidth - 520, worldHeight - 480, 42, true);
  drawWindingRoad(blueBx, blueBy, midX, midY, 76, false);
  drawWindingRoad(midX, midY, redBx, redBy, 76, false);

  // ============================================================================
  // 4. REFINED FLAGSTONE COURTYARDS + STONE CULVERT ARCHES AT RIVER CROSSINGS
  // ============================================================================
  const drawStonePlaza = (
    cx: number,
    cy: number,
    rx: number,
    ry: number,
    trimColor: string,
    isCenter = false,
  ) => {
    ctx.save();

    // If the plaza bridges across water, draw dark culvert arch shadows & frothy
    // foam streaks emerging from beneath the outer stone wall!
    if (isCenter && riverNodes.length > 0) {
      const steps = 64;
      for (let i = 0; i < steps; i++) {
        const ang = (i / steps) * Math.PI * 2;
        const ex = cx + Math.cos(ang) * (rx + 4);
        const ey = cy + Math.sin(ang) * (ry + 4);
        if (getWaterSdfAt(ex, ey) < -2) {
          const ox = snap2(ex);
          const oy = snap2(ey);
          // Dark bridge-arch shadow onto water
          ctx.fillStyle = 'rgba(6, 18, 28, 0.48)';
          ctx.fillRect(ox - 6, oy - 2, 12, 10);
          // Frothy white foam rushing out from culvert edge
          if (Math.sin(ang) > -0.2) {
            ctx.fillStyle = detail.poolFoam;
            ctx.globalAlpha = 0.78;
            ctx.fillRect(ox - 4, oy + 6, 8, 2);
            ctx.globalAlpha = 0.45;
            ctx.fillRect(ox - 2, oy + 10, 6, 2);
            ctx.globalAlpha = 1;
          }
          // Stone culvert coping block
          ctx.fillStyle = detail.stoneCrack;
          ctx.fillRect(ox - 6, oy - 6, 12, 8);
          ctx.fillStyle = detail.stoneLight;
          ctx.fillRect(ox - 4, oy - 4, 8, 4);
        }
      }
    }

    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.save();
    ctx.clip();

    ctx.fillStyle = detail.stoneCrack;
    ctx.fillRect(cx - rx - 4, cy - ry - 4, rx * 2 + 8, ry * 2 + 8);

    const slabW = 22;
    const slabH = 16;
    let row = 0;
    for (let y = cy - ry - slabH; y <= cy + ry + slabH; y += slabH) {
      row++;
      const offset = (row & 1) * (slabW / 2);
      for (let x = cx - rx - slabW; x <= cx + rx + slabW; x += slabW) {
        const px = Math.round(x + offset);
        const py = Math.round(y);
        const r = rand();
        ctx.fillStyle =
          r > 0.72
            ? detail.stoneLight
            : r < 0.26
              ? detail.stoneDark
              : detail.stoneMain;
        ctx.fillRect(px + 1, py + 1, slabW - 2, slabH - 2);
        ctx.fillStyle = 'rgba(255,255,255,0.12)';
        ctx.fillRect(px + 1, py + 1, slabW - 2, 1);
        ctx.fillStyle = 'rgba(0,0,0,0.16)';
        ctx.fillRect(px + 1, py + slabH - 2, slabW - 2, 1);
        if (r > 0.88) {
          ctx.fillStyle = detail.stoneCrack;
          ctx.fillRect(px + 8, py + 4, 1, 5);
          ctx.fillRect(px + 9, py + 8, 4, 1);
        } else if (r < 0.08) {
          ctx.fillStyle = palette.grassBase;
          ctx.fillRect(px + 2, py + slabH - 4, 4, 2);
        }
      }
    }
    ctx.restore();

    ctx.strokeStyle = detail.stoneDark;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = trimColor;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx * 0.9, ry * 0.9, 0, 0, Math.PI * 2);
    ctx.stroke();

    if (isCenter) {
      ctx.strokeStyle = detail.runeColor;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx * 0.5, ry * 0.5, 0, 0, Math.PI * 2);
      ctx.stroke();
      for (let i = 0; i < 8; i++) {
        const ang = (i / 8) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(ang) * 26, cy + Math.sin(ang) * 18);
        ctx.lineTo(
          cx + Math.cos(ang) * (rx * 0.86),
          cy + Math.sin(ang) * (ry * 0.86),
        );
        ctx.stroke();
      }
    }
    ctx.restore();
  };

  drawStonePlaza(midX, midY, 192, 146, detail.runeColor, true);
  drawStonePlaza(blueBx, blueBy + 14, 158, 120, 'rgba(56, 189, 248, 0.55)', false);
  drawStonePlaza(redBx, redBy + 14, 158, 120, 'rgba(248, 113, 113, 0.55)', false);

  // ============================================================================
  // 5. DELICATE GRASS BLADE TUFTS, FLOWERS & SCATTERED PEBBLES (SKIPPING WATER)
  // ============================================================================
  for (let i = 0; i < 2400; i++) {
    const tx = Math.round(rand() * (worldWidth - 90) + 45);
    const ty = Math.round(rand() * (worldHeight - 90) + 45);

    if (
      Math.hypot((tx - blueBx) / 162, (ty - blueBy) / 124) < 0.96 ||
      Math.hypot((tx - redBx) / 162, (ty - redBy) / 124) < 0.96 ||
      Math.hypot((tx - midX) / 196, (ty - midY) / 150) < 0.96 ||
      getWaterSdfAt(tx, ty) < 14
    ) {
      continue;
    }

    if (i % 24 === 0) {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
      ctx.fillRect(tx + 2, ty + 3, 6, 3);
      ctx.fillStyle = detail.stoneMain;
      ctx.fillRect(tx, ty, 6, 4);
      ctx.fillStyle = detail.stoneLight;
      ctx.fillRect(tx + 1, ty, 3, 1);
    } else {
      ctx.fillStyle = palette.grassShade;
      ctx.fillRect(tx, ty + 1, 2, 3);
      ctx.fillStyle = palette.grassLight;
      ctx.fillRect(tx + 2, ty - 2, 2, 4);
      ctx.fillRect(tx - 2, ty - 1, 2, 3);
      if (i % 18 === 0) {
        ctx.fillStyle = i % 36 === 0 ? detail.accentA : detail.accentB;
        ctx.fillRect(tx + 1, ty - 3, 3, 3);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(tx + 2, ty - 2, 1, 1);
      }
    }
  }

  // ============================================================================
  // 6. SUBTLE NATURAL DARK BORDER FRAMING THE MAP PERIMETER
  // ============================================================================
  ctx.save();
  ctx.strokeStyle = palette.border;
  ctx.lineWidth = 22;
  ctx.strokeRect(11, 11, worldWidth - 22, worldHeight - 22);
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.25)';
  ctx.lineWidth = 8;
  ctx.strokeRect(24, 24, worldWidth - 48, worldHeight - 48);
  ctx.restore();

  return c;
}
