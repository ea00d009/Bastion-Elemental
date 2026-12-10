import {BIOME_PALETTES, BiomeId} from './constants';

/**
 * Refined, fine-grain 2D fantasy RTS terrain renderer (cached once per level
 * onto an offscreen canvas for zero runtime FPS overhead).
 *
 * Matches the crisp pixel-art micro-detail scale of the game's sprites (~2px craft),
 * featuring organic biome variation, lakes & rivers with pixel-art mini-barrancas
 * (vertical northern embankments + grassy overhanging lips), multi-band water depth
 * shading, shoreline transitions, biome water accents, subtle elevated land ridges,
 * smooth worn roads, and weathered stone courtyards.
 */

interface BiomeDetailTheme {
  stoneMain: string;
  stoneLight: string;
  stoneDark: string;
  stoneCrack: string;
  roadHighlight: string;
  roadTrack: string;
  // Shoreline & mini-barranca embankment palette
  bankTopLip: string;
  bankLipContour: string;
  bankFaceTop: string;
  bankFaceMid: string;
  bankFaceDark: string;
  shoreSand: string;
  shoreWet: string;
  // Multi-band water depth palette
  poolShallow: string;
  poolMid: string;
  poolDeep: string;
  poolSparkle: string;
  poolFoam: string;
  // Biome flora / grain accents
  accentA: string;
  accentB: string;
  reedColor: string;
  reedTip: string;
  runeColor: string;
  grainDark: string;
  grainLight: string;
}

const BIOME_DETAILS: Record<BiomeId, BiomeDetailTheme> = {
  meadow: {
    stoneMain: '#8e8878',
    stoneLight: '#aba593',
    stoneDark: '#666155',
    stoneCrack: '#423f37',
    roadHighlight: '#be9f6f',
    roadTrack: '#917449',
    bankTopLip: '#6ca44c',
    bankLipContour: '#243c1a',
    bankFaceTop: '#8f6c47',
    bankFaceMid: '#6e5034',
    bankFaceDark: '#473320',
    shoreSand: '#b89f6e',
    shoreWet: '#8b744b',
    poolShallow: '#48b2c0',
    poolMid: '#287e96',
    poolDeep: '#184e66',
    poolSparkle: '#e0f7ff',
    poolFoam: '#cfeff5',
    accentA: '#fef08a',
    accentB: '#fda4af',
    reedColor: '#36682c',
    reedTip: '#7c4a26',
    runeColor: 'rgba(232, 185, 84, 0.52)',
    grainDark: 'rgba(24, 46, 18, 0.24)',
    grainLight: 'rgba(154, 212, 108, 0.18)',
  },
  rivers: {
    stoneMain: '#878b82',
    stoneLight: '#a6aba0',
    stoneDark: '#5b6157',
    stoneCrack: '#3a3f38',
    roadHighlight: '#c6aa7d',
    roadTrack: '#967c52',
    bankTopLip: '#62a467',
    bankLipContour: '#1d3a24',
    bankFaceTop: '#8a6c4c',
    bankFaceMid: '#674f38',
    bankFaceDark: '#413123',
    shoreSand: '#bfa67a',
    shoreWet: '#8c7752',
    poolShallow: '#42c4d6',
    poolMid: '#1f83a8',
    poolDeep: '#125170',
    poolSparkle: '#e6f7ff',
    poolFoam: '#d6f4ff',
    accentA: '#fde68a',
    accentB: '#93c5fd',
    reedColor: '#2d683b',
    reedTip: '#85532b',
    runeColor: 'rgba(125, 211, 252, 0.58)',
    grainDark: 'rgba(18, 44, 24, 0.24)',
    grainLight: 'rgba(140, 216, 140, 0.18)',
  },
  ice: {
    stoneMain: '#7d93a6',
    stoneLight: '#a4bacd',
    stoneDark: '#556a7d',
    stoneCrack: '#364654',
    roadHighlight: '#aebfcc',
    roadTrack: '#758b9e',
    bankTopLip: '#ebf6fc',
    bankLipContour: '#425d73',
    bankFaceTop: '#7f9cb3',
    bankFaceMid: '#5a7891',
    bankFaceDark: '#385066',
    shoreSand: '#9fb9cc',
    shoreWet: '#6e8ea6',
    poolShallow: '#9adcf7',
    poolMid: '#4f9dc4',
    poolDeep: '#2a658a',
    poolSparkle: '#ffffff',
    poolFoam: '#eef9ff',
    accentA: '#e0f2fe',
    accentB: '#bae6fd',
    reedColor: '#6d94ad',
    reedTip: '#e0f2fe',
    runeColor: 'rgba(56, 189, 248, 0.58)',
    grainDark: 'rgba(65, 96, 122, 0.2)',
    grainLight: 'rgba(255, 255, 255, 0.35)',
  },
  ash: {
    stoneMain: '#5f5551',
    stoneLight: '#7a6d68',
    stoneDark: '#413936',
    stoneCrack: '#241e1c',
    roadHighlight: '#b08f74',
    roadTrack: '#6e5340',
    bankTopLip: '#7d5f4c',
    bankLipContour: '#1d120e',
    bankFaceTop: '#544038',
    bankFaceMid: '#3a2b26',
    bankFaceDark: '#211715',
    shoreSand: '#523b31',
    shoreWet: '#32221c',
    // Volcanic pools: cooled dark basalt rim -> searing magma -> molten bright core
    poolShallow: '#7c2d12',
    poolMid: '#c2410c',
    poolDeep: '#f97316',
    poolSparkle: '#fde047',
    poolFoam: '#fb923c',
    accentA: '#fb923c',
    accentB: '#fca5a5',
    reedColor: '#4a3730',
    reedTip: '#f97316',
    runeColor: 'rgba(251, 146, 60, 0.55)',
    grainDark: 'rgba(32, 18, 12, 0.26)',
    grainLight: 'rgba(168, 126, 98, 0.16)',
  },
  swamp: {
    stoneMain: '#596d67',
    stoneLight: '#738c84',
    stoneDark: '#3c4c47',
    stoneCrack: '#232e2b',
    roadHighlight: '#8da193',
    roadTrack: '#52665b',
    bankTopLip: '#4b8574',
    bankLipContour: '#142923',
    bankFaceTop: '#55614d',
    bankFaceMid: '#3c4538',
    bankFaceDark: '#232b24',
    shoreSand: '#536b5f',
    shoreWet: '#324840',
    poolShallow: '#38c7b3',
    poolMid: '#15756c',
    poolDeep: '#0c4340',
    poolSparkle: '#ccfbf1',
    poolFoam: '#99f6e4',
    accentA: '#5eead4',
    accentB: '#bef264',
    reedColor: '#255244',
    reedTip: '#5eead4',
    runeColor: 'rgba(94, 234, 212, 0.52)',
    grainDark: 'rgba(12, 32, 28, 0.28)',
    grainLight: 'rgba(110, 190, 168, 0.16)',
  },
  storm: {
    stoneMain: '#646b78',
    stoneLight: '#808896',
    stoneDark: '#464b56',
    stoneCrack: '#272b33',
    roadHighlight: '#9a9a94',
    roadTrack: '#5b5d61',
    bankTopLip: '#5d687d',
    bankLipContour: '#181c26',
    bankFaceTop: '#5b606e',
    bankFaceMid: '#414552',
    bankFaceDark: '#282b36',
    shoreSand: '#686d78',
    shoreWet: '#464b57',
    poolShallow: '#5893cf',
    poolMid: '#2a5a91',
    poolDeep: '#183459',
    poolSparkle: '#dbeafe',
    poolFoam: '#bfdbfe',
    accentA: '#fde047',
    accentB: '#cbd5e1',
    reedColor: '#3f4b5e',
    reedTip: '#93c5fd',
    runeColor: 'rgba(253, 224, 71, 0.5)',
    grainDark: 'rgba(18, 22, 32, 0.26)',
    grainLight: 'rgba(148, 163, 184, 0.15)',
  },
  eclipse: {
    stoneMain: '#544559',
    stoneLight: '#6f5c75',
    stoneDark: '#372c3b',
    stoneCrack: '#1d1620',
    roadHighlight: '#967c8c',
    roadTrack: '#574352',
    bankTopLip: '#624869',
    bankLipContour: '#190f1f',
    bankFaceTop: '#563f5c',
    bankFaceMid: '#3d2b42',
    bankFaceDark: '#241729',
    shoreSand: '#59425c',
    shoreWet: '#39273d',
    poolShallow: '#a962e0',
    poolMid: '#6e289e',
    poolDeep: '#3d135e',
    poolSparkle: '#f5d0fe',
    poolFoam: '#e9d5ff',
    accentA: '#e879f9',
    accentB: '#fb7185',
    reedColor: '#3b2542',
    reedTip: '#e879f9',
    runeColor: 'rgba(216, 180, 254, 0.55)',
    grainDark: 'rgba(16, 8, 22, 0.28)',
    grainLight: 'rgba(168, 120, 190, 0.16)',
  },
};

interface PoolBounds {
  cx: number;
  cy: number;
  rx: number;
  ry: number;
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

  // Helper: pixel-art boulder with cast shadow, mid stone, and 2px highlight
  const drawPixelBoulder = (bx: number, by: number, size: number) => {
    const x = Math.round(bx);
    const y = Math.round(by);
    const w = Math.max(5, Math.round(size * 1.35));
    const h = Math.max(4, Math.round(size * 0.85));
    ctx.fillStyle = 'rgba(0, 0, 0, 0.26)';
    ctx.fillRect(x - Math.floor(w * 0.45) + 2, y + Math.floor(h * 0.35), w, Math.max(2, Math.floor(h * 0.5)));
    ctx.fillStyle = detail.stoneCrack;
    ctx.fillRect(x - Math.floor(w * 0.5), y - Math.floor(h * 0.5), w, h);
    ctx.fillStyle = detail.stoneDark;
    ctx.fillRect(x - Math.floor(w * 0.5) + 1, y - Math.floor(h * 0.5) + 1, w - 2, h - 2);
    ctx.fillStyle = detail.stoneMain;
    ctx.fillRect(x - Math.floor(w * 0.5) + 1, y - Math.floor(h * 0.5) + 1, w - 3, Math.max(2, h - 3));
    ctx.fillStyle = detail.stoneLight;
    ctx.fillRect(x - Math.floor(w * 0.5) + 2, y - Math.floor(h * 0.5) + 1, Math.max(2, w - 5), 2);
  };

  // Helper: pixel-art reed / cattail cluster along watery banks
  const drawReedCluster = (rx: number, ry: number) => {
    const x = Math.round(rx);
    const y = Math.round(ry);
    const stalks = 3 + Math.floor(rand() * 3);
    for (let s = 0; s < stalks; s++) {
      const ox = x + (s - Math.floor(stalks / 2)) * 3 + Math.round((rand() - 0.5) * 2);
      const h = 7 + Math.floor(rand() * 6);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
      ctx.fillRect(ox + 1, y, 2, 2);
      ctx.fillStyle = detail.reedColor;
      ctx.fillRect(ox, y - h, 2, h);
      if (s % 2 === 0) {
        ctx.fillStyle = detail.reedTip;
        ctx.fillRect(ox, y - h - 2, 2, 3);
      }
    }
  };

  // Helper: pixel-art lilypad (for meadow/rivers/swamp lakes)
  const drawLilypad = (lx: number, ly: number, r: number) => {
    const x = Math.round(lx);
    const y = Math.round(ly);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.24)';
    ctx.beginPath();
    ctx.ellipse(x + 1, y + 2, r, r * 0.72, 0, 0.25, Math.PI * 2 - 0.25);
    ctx.fill();

    ctx.fillStyle = biome === 'swamp' ? '#1f7a5c' : '#3a8c3f';
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.ellipse(x, y, r, r * 0.7, 0, 0.25, Math.PI * 2 - 0.25);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = biome === 'swamp' ? '#4ade80' : '#65b858';
    ctx.fillRect(x - Math.floor(r * 0.5), y - Math.floor(r * 0.35), Math.max(2, Math.floor(r * 0.6)), 2);

    if (rand() > 0.62) {
      // Tiny lotus blossom pixel
      ctx.fillStyle = biome === 'swamp' ? '#5eead4' : '#fda4af';
      ctx.fillRect(x - 2, y - 2, 4, 3);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x - 1, y - 2, 2, 1);
    }
  };

  // Helper: pixel-art horizontal water wave glint
  const drawWaterGlint = (gx: number, gy: number, len: number, alpha = 0.62) => {
    const x = Math.round(gx - len * 0.5);
    const y = Math.round(gy);
    const w = Math.max(6, Math.round(len));
    ctx.save();
    // Subtle dark ripple trough underneath
    ctx.globalAlpha = alpha * 0.35;
    ctx.fillStyle = detail.poolDeep;
    ctx.fillRect(x + 1, y + 2, w - 2, 2);
    // Main crisp 2px glint
    ctx.globalAlpha = alpha;
    ctx.fillStyle = detail.poolSparkle;
    ctx.fillRect(x, y, w, 2);
    // Tiny specular cap
    ctx.globalAlpha = Math.min(1, alpha + 0.25);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x + Math.floor(w * 0.25), y, Math.max(2, Math.floor(w * 0.35)), 1);
    ctx.restore();
  };

  // 1. Rich organic painted ground base (soft layered biome washes)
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

  // Fine micro-grain (2px-3px organic soil/foliage stippling — never chunky blocks)
  for (let i = 0; i < 9500; i++) {
    const gx = Math.floor(rand() * worldWidth);
    const gy = Math.floor(rand() * worldHeight);
    ctx.fillStyle = i % 2 === 0 ? detail.grainDark : detail.grainLight;
    ctx.fillRect(gx, gy, i % 5 === 0 ? 3 : 2, 2);
  }

  // 2. Organic scenic biome lakes/ponds with pixel-art mini-barrancas (northern cliffs)
  //    and smooth sandy/pebbly southern shore transitions
  const poolBounds: PoolBounds[] = [];

  const drawOrganicPool = (cx: number, cy: number, rx: number, ry: number) => {
    poolBounds.push({cx, cy, rx: rx * 1.18, ry: ry * 1.18});

    const pts = 44;
    const sampleBlobPoint = (
      i: number,
      scaleX: number,
      scaleY: number,
      offsetY = 0,
    ) => {
      const ang = (i / pts) * Math.PI * 2;
      const n =
        1 +
        Math.sin(ang * 3 + cx * 0.011) * 0.11 +
        Math.cos(ang * 5 + cy * 0.013) * 0.06 +
        Math.sin(ang * 7 + (cx + cy) * 0.007) * 0.025;
      return {
        ang,
        x: cx + Math.cos(ang) * rx * scaleX * n,
        y: cy + Math.sin(ang) * ry * scaleY * n + offsetY,
      };
    };

    const traceBlob = (scaleX: number, scaleY: number, offsetY = 0) => {
      ctx.beginPath();
      for (let i = 0; i <= pts; i++) {
        const p = sampleBlobPoint(i % pts, scaleX, scaleY, offsetY);
        if (i === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      }
      ctx.closePath();
    };

    const rimPts = Array.from({length: pts}, (_, i) => sampleBlobPoint(i, 1, 1, 0));
    const maxCliffH = Math.round(Math.min(16, Math.max(10, ry * 0.2)));

    ctx.save();

    // 2a. Smooth lower/southern shore transition: grass -> sandy shore -> damp wet sand
    traceBlob(1.14, 1.16, 4);
    ctx.fillStyle = detail.shoreSand;
    ctx.fill();

    // Organic pixel-dithered sandy transition flecks along lower/outer shore
    for (let i = 0; i < pts; i++) {
      const p = rimPts[i];
      if (Math.sin(p.ang) > -0.15) {
        const sx = Math.round(cx + (p.x - cx) * 1.15);
        const sy = Math.round(cy + (p.y - cy) * 1.16 + 4);
        ctx.fillStyle = i % 2 === 0 ? detail.shoreSand : palette.grassShade;
        ctx.fillRect(sx - 2, sy, 4, 2);
      }
    }

    // Damp darker shoreline rim right before waterline
    traceBlob(1.06, 1.07, 2);
    ctx.fillStyle = detail.shoreWet;
    ctx.fill();

    // 2b. Water basin clipped cleanly inside the pond contour
    ctx.save();
    traceBlob(1.0, 1.0, 0);
    ctx.clip();

    // Shallow luminous outer rim
    ctx.fillStyle = detail.poolShallow;
    ctx.fillRect(cx - rx * 1.3, cy - ry * 1.3, rx * 2.6, ry * 2.6);

    // Mid-depth water band (shifted slightly south so shallow rim shows below northern cliff)
    traceBlob(0.84, 0.8, maxCliffH * 0.32);
    ctx.fillStyle = detail.poolMid;
    ctx.fill();

    // Deep core water band
    traceBlob(0.58, 0.54, maxCliffH * 0.42);
    ctx.fillStyle = detail.poolDeep;
    ctx.fill();

    // Submerged pebbles visible through the shallow turquoise rim
    ctx.save();
    ctx.globalAlpha = biome === 'ash' ? 0.35 : 0.32;
    for (let sp = 0; sp < 14; sp++) {
      const ang = rand() * Math.PI * 2;
      const distFrac = 0.84 + rand() * 0.12;
      const sx = Math.round(cx + Math.cos(ang) * rx * distFrac);
      const sy = Math.round(cy + Math.sin(ang) * ry * distFrac + 4);
      ctx.fillStyle = detail.stoneDark;
      ctx.fillRect(sx, sy, 4, 3);
      ctx.fillStyle = detail.stoneLight;
      ctx.fillRect(sx, sy, 2, 1);
    }
    ctx.restore();

    // Biome-specific water surface craft (before northern cliff so cliff sits on top!)
    if (biome === 'ice') {
      // Cracked ice floes & frost shelves floating near edges
      for (let f = 0; f < 4; f++) {
        const fx = cx + (rand() - 0.5) * rx * 1.1;
        const fy = cy + (rand() - 0.25) * ry * 0.9;
        const fw = 16 + rand() * 20;
        const fh = 8 + rand() * 10;
        ctx.fillStyle = 'rgba(224, 242, 254, 0.62)';
        ctx.beginPath();
        ctx.moveTo(fx - fw * 0.5, fy);
        ctx.lineTo(fx - fw * 0.2, fy - fh * 0.5);
        ctx.lineTo(fx + fw * 0.45, fy - fh * 0.3);
        ctx.lineTo(fx + fw * 0.5, fy + fh * 0.4);
        ctx.lineTo(fx - fw * 0.3, fy + fh * 0.5);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
    } else if (biome === 'ash') {
      // Dark obsidian rock shelves & glowing magma veins
      for (let s = 0; s < 3; s++) {
        const sx = cx + (rand() - 0.5) * rx * 1.05;
        const sy = cy + (rand() - 0.2) * ry * 0.8;
        ctx.fillStyle = '#261b18';
        ctx.beginPath();
        ctx.ellipse(sx, sy, 14 + rand() * 10, 7 + rand() * 5, rand(), 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#fb923c';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
    } else if (biome === 'meadow' || biome === 'rivers' || biome === 'swamp') {
      // Pixel-art lilypads nestled in calmer bays
      const padCount = biome === 'swamp' ? 6 : 4;
      for (let l = 0; l < padCount; l++) {
        const ang = 0.2 + rand() * (Math.PI - 0.4); // southern/side calmer zones
        const distF = 0.52 + rand() * 0.34;
        drawLilypad(
          cx + Math.cos(ang) * rx * distF,
          cy + Math.sin(ang) * ry * distF,
          5 + rand() * 4,
        );
      }
    }

    // Crisp pixel-art horizontal wave glints across water
    const glintCount = Math.max(7, Math.round(rx / 13));
    for (let k = 0; k < glintCount; k++) {
      const ox = cx + (rand() - 0.5) * rx * 1.15;
      const oy = cy + (rand() - 0.32) * ry * 0.95 + maxCliffH * 0.3;
      const len = 10 + rand() * 18;
      drawWaterGlint(ox, oy, len, biome === 'ash' ? 0.72 : 0.6);
    }

    // Shoreline foam flecks along the gentle southern/eastern/western waterline
    ctx.fillStyle = detail.poolFoam;
    for (let i = 0; i < pts; i++) {
      const p = rimPts[i];
      if (Math.sin(p.ang) >= -0.05 && i % 2 === 0) {
        const fx = Math.round(cx + (p.x - cx) * 0.95);
        const fy = Math.round(cy + (p.y - cy) * 0.94);
        ctx.globalAlpha = 0.52;
        ctx.fillRect(fx - 3, fy, 6, 2);
      }
    }
    ctx.globalAlpha = 1;

    // 2c. Northern Mini-Barranca (vertical striated earthen/rocky cliff face)
    //     projected downward from the upper rim into the shallow basin
    for (let i = 0; i < pts; i++) {
      const p0 = rimPts[i];
      const p1 = rimPts[(i + 1) % pts];
      const sin0 = Math.sin(p0.ang);
      const sin1 = Math.sin(p1.ang);
      if (sin0 >= -0.02 && sin1 >= -0.02) continue;

      const h0 =
        sin0 < 0
          ? maxCliffH *
            Math.pow(-sin0, 0.72) *
            (0.9 + 0.16 * Math.sin(p0.ang * 9 + cx * 0.03))
          : 0;
      const h1 =
        sin1 < 0
          ? maxCliffH *
            Math.pow(-sin1, 0.72) *
            (0.9 + 0.16 * Math.sin(p1.ang * 9 + cx * 0.03))
          : 0;

      // Cast shadow onto shallow water directly below the vertical bank
      ctx.fillStyle = 'rgba(6, 16, 22, 0.32)';
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y + h0);
      ctx.lineTo(p1.x, p1.y + h1);
      ctx.lineTo(p1.x, p1.y + h1 + 5);
      ctx.lineTo(p0.x, p0.y + h0 + 5);
      ctx.closePath();
      ctx.fill();

      // Upper striated soil/stone layer (0%..42%)
      ctx.fillStyle = detail.bankFaceTop;
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.lineTo(p1.x, p1.y);
      ctx.lineTo(p1.x, p1.y + h1 * 0.45);
      ctx.lineTo(p0.x, p0.y + h0 * 0.45);
      ctx.closePath();
      ctx.fill();

      // Mid vertical bank layer (42%..78%)
      ctx.fillStyle = detail.bankFaceMid;
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y + h0 * 0.42);
      ctx.lineTo(p1.x, p1.y + h1 * 0.42);
      ctx.lineTo(p1.x, p1.y + h1 * 0.8);
      ctx.lineTo(p0.x, p0.y + h0 * 0.8);
      ctx.closePath();
      ctx.fill();

      // Damp shadowed base at waterline (78%..100%)
      ctx.fillStyle = detail.bankFaceDark;
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y + h0 * 0.78);
      ctx.lineTo(p1.x, p1.y + h1 * 0.78);
      ctx.lineTo(p1.x, p1.y + h1);
      ctx.lineTo(p0.x, p0.y + h0);
      ctx.closePath();
      ctx.fill();

      // Pixel-art vertical rock/soil striations & waterline lap foam
      const mx = Math.round((p0.x + p1.x) * 0.5);
      const my = Math.round((p0.y + p1.y) * 0.5);
      const mh = Math.round((h0 + h1) * 0.5);
      if (mh >= 5) {
        ctx.fillStyle = detail.bankFaceDark;
        ctx.fillRect(mx, my + 2, 2, Math.max(2, mh - 4));
        if (i % 2 === 0) {
          ctx.fillStyle = detail.stoneLight;
          ctx.globalAlpha = 0.28;
          ctx.fillRect(mx - 2, my + 3, 2, Math.max(2, Math.floor(mh * 0.45)));
          ctx.globalAlpha = 1;
        }
        // Crisp 2px shoreline foam lapping against the cliff foot
        ctx.fillStyle = detail.poolFoam;
        ctx.globalAlpha = 0.62;
        ctx.fillRect(mx - 3, my + mh, 6, 2);
        ctx.globalAlpha = 1;
      }
    }

    ctx.restore(); // End water basin clip

    // 2d. Grassy overhanging lip & crisp dark contour along the northern mini-barranca rim
    for (let i = 0; i < pts; i++) {
      const p0 = rimPts[i];
      const p1 = rimPts[(i + 1) % pts];
      if (Math.sin(p0.ang) >= -0.02 && Math.sin(p1.ang) >= -0.02) continue;

      // Dark pixel contour under the grass overhang
      ctx.strokeStyle = detail.bankLipContour;
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y + 1);
      ctx.lineTo(p1.x, p1.y + 1);
      ctx.stroke();

      // Brighter grassy overhanging turf lip
      ctx.strokeStyle = detail.bankTopLip;
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y - 1.5);
      ctx.lineTo(p1.x, p1.y - 1.5);
      ctx.stroke();

      // Scalloped 2px overhanging turf tufts
      const mx = Math.round((p0.x + p1.x) * 0.5);
      const my = Math.round((p0.y + p1.y) * 0.5);
      ctx.fillStyle = detail.bankTopLip;
      ctx.fillRect(mx - 2, my - 2, 4, 3);
      if (i % 2 === 0) {
        ctx.fillStyle = palette.grassLight;
        ctx.fillRect(mx - 1, my - 3, 2, 2);
      }
    }

    // 2e. Bank boulders & shoreline reeds around the lake
    const boulderCount = 9;
    for (let b = 0; b < boulderCount; b++) {
      const ang = (b / boulderCount) * Math.PI * 2 + rand() * 0.45;
      const isNorth = Math.sin(ang) < -0.1;
      const radMult = isNorth ? 1.04 : 1.09;
      const bx = cx + Math.cos(ang) * rx * radMult;
      const by = cy + Math.sin(ang) * ry * radMult + (isNorth ? -2 : 2);
      drawPixelBoulder(bx, by, 4 + rand() * 4);
    }

    if (biome === 'meadow' || biome === 'rivers' || biome === 'swamp') {
      for (let r = 0; r < 6; r++) {
        const ang = rand() * Math.PI * 2;
        const rMult = Math.sin(ang) < 0 ? 1.05 : 1.07;
        drawReedCluster(
          cx + Math.cos(ang) * rx * rMult,
          cy + Math.sin(ang) * ry * rMult,
        );
      }
    }

    ctx.restore();
  };

  // Randomized pool positions (keeping safe clearance from bases)
  const poolScale = biome === 'rivers' || biome === 'swamp' ? 1.25 : 1.0;
  const jitter = (amt: number) => (rand() - 0.5) * amt;
  drawOrganicPool(
    worldWidth * 0.25 + jitter(160),
    worldHeight * 0.2 + jitter(110),
    102 * poolScale,
    62 * poolScale,
  );
  drawOrganicPool(
    worldWidth * 0.75 + jitter(160),
    worldHeight * 0.8 + jitter(110),
    108 * poolScale,
    66 * poolScale,
  );
  drawOrganicPool(
    worldWidth * 0.63 + jitter(130),
    worldHeight * 0.26 + jitter(90),
    74 * poolScale,
    46 * poolScale,
  );
  drawOrganicPool(
    worldWidth * 0.37 + jitter(130),
    worldHeight * 0.74 + jitter(90),
    74 * poolScale,
    46 * poolScale,
  );

  // Winding river with northern mini-barranca embankment, southern sandy shore,
  // multi-band depth, ripples, and biome accents on "rivers" and "ice"
  const riverPts: Array<{x: number; y: number}> = [];
  if (biome === 'rivers' || biome === 'ice') {
    const riverSteps = 56;
    const riverPhase = rand() * Math.PI * 2;
    for (let i = 0; i <= riverSteps; i++) {
      const t = i / riverSteps;
      const sway = Math.sin(t * Math.PI * 3.5 + riverPhase) * 95;
      riverPts.push({
        x: worldWidth * (0.14 + t * 0.72) + sway,
        y: worldHeight * (0.04 + t * 0.92) - sway * 0.4,
      });
    }

    // Compute upper (north-facing onto water) and lower (south) bank edges
    const halfWaterW = 46;
    const upperBank: Array<{x: number; y: number}> = [];
    const lowerBank: Array<{x: number; y: number}> = [];
    for (let i = 0; i < riverPts.length; i++) {
      const prev = riverPts[Math.max(0, i - 1)];
      const next = riverPts[Math.min(riverPts.length - 1, i + 1)];
      const tx = next.x - prev.x;
      const ty = next.y - prev.y;
      const len = Math.max(1, Math.hypot(tx, ty));
      // Pick the normal with smaller y as the upper/northern bank
      let nx = -ty / len;
      let ny = tx / len;
      if (ny > 0) {
        nx = -nx;
        ny = -ny;
      }
      const wVar = 1 + Math.sin(i * 0.45 + riverPhase) * 0.08;
      upperBank.push({
        x: riverPts[i].x + nx * halfWaterW * wVar,
        y: riverPts[i].y + ny * halfWaterW * wVar,
      });
      lowerBank.push({
        x: riverPts[i].x - nx * halfWaterW * wVar,
        y: riverPts[i].y - ny * halfWaterW * wVar,
      });
    }

    const drawRiverStroke = (
      w: number,
      color: string,
      alpha = 1,
      offsetY = 0,
    ) => {
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = color;
      ctx.lineWidth = w;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      for (let i = 0; i < riverPts.length; i++) {
        const p = riverPts[i];
        if (i === 0) ctx.moveTo(p.x, p.y + offsetY);
        else ctx.lineTo(p.x, p.y + offsetY);
      }
      ctx.stroke();
      ctx.restore();
    };

    // Smooth southern/outer sandy shore transition
    drawRiverStroke(118, detail.shoreSand, 0.9, 5);
    drawRiverStroke(102, detail.shoreWet, 0.94, 2);

    // Multi-band river water depth (shallow rim -> mid -> deep channel)
    drawRiverStroke(92, detail.poolShallow, 0.98, 0);
    drawRiverStroke(68, detail.poolMid, 0.96, 3);
    drawRiverStroke(38, detail.poolDeep, 0.92, 4);

    // Submerged pebbles & shoreline foam flecks along lower gentle bank
    for (let i = 1; i < lowerBank.length - 1; i++) {
      const lb = lowerBank[i];
      if (i % 2 === 0) {
        ctx.fillStyle = detail.poolFoam;
        ctx.globalAlpha = 0.5;
        ctx.fillRect(Math.round(lb.x - 4), Math.round(lb.y - 3), 7, 2);
      }
      if (i % 3 === 0) {
        ctx.fillStyle = detail.stoneDark;
        ctx.globalAlpha = 0.28;
        ctx.fillRect(Math.round(lb.x - 2), Math.round(lb.y - 6), 4, 3);
      }
    }
    ctx.globalAlpha = 1;

    // Pixel-art current ripples or frozen river cracks & frost shelves
    for (let i = 2; i < riverPts.length - 2; i += 2) {
      const p = riverPts[i];
      const ox = p.x + (rand() - 0.5) * 34;
      const oy = p.y + (rand() - 0.5) * 18 + 3;
      if (biome === 'ice') {
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(ox - 12, oy - 3);
        ctx.lineTo(ox, oy + 1);
        ctx.lineTo(ox + 10, oy - 2);
        ctx.stroke();
      } else {
        drawWaterGlint(ox, oy, 10 + rand() * 14, 0.58);
      }
    }

    // Northern river mini-barranca embankment along `upperBank`
    const riverCliffH = 11;
    for (let i = 0; i < upperBank.length - 1; i++) {
      const a = upperBank[i];
      const b = upperBank[i + 1];
      const hA = riverCliffH + Math.sin(i * 0.9) * 2;
      const hB = riverCliffH + Math.sin((i + 1) * 0.9) * 2;

      // Cast shadow onto shallow river water
      ctx.fillStyle = 'rgba(6, 16, 22, 0.3)';
      ctx.beginPath();
      ctx.moveTo(a.x, a.y + hA);
      ctx.lineTo(b.x, b.y + hB);
      ctx.lineTo(b.x, b.y + hB + 5);
      ctx.lineTo(a.x, a.y + hA + 5);
      ctx.closePath();
      ctx.fill();

      // Upper striated face
      ctx.fillStyle = detail.bankFaceTop;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.lineTo(b.x, b.y + hB * 0.46);
      ctx.lineTo(a.x, a.y + hA * 0.46);
      ctx.closePath();
      ctx.fill();

      // Mid striated face
      ctx.fillStyle = detail.bankFaceMid;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y + hA * 0.44);
      ctx.lineTo(b.x, b.y + hB * 0.44);
      ctx.lineTo(b.x, b.y + hB * 0.8);
      ctx.lineTo(a.x, a.y + hA * 0.8);
      ctx.closePath();
      ctx.fill();

      // Dark damp bank foot
      ctx.fillStyle = detail.bankFaceDark;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y + hA * 0.78);
      ctx.lineTo(b.x, b.y + hB * 0.78);
      ctx.lineTo(b.x, b.y + hB);
      ctx.lineTo(a.x, a.y + hA);
      ctx.closePath();
      ctx.fill();

      // Pixel striation + foam fleck at base
      const mx = Math.round((a.x + b.x) * 0.5);
      const my = Math.round((a.y + b.y) * 0.5);
      const mh = Math.round((hA + hB) * 0.5);
      ctx.fillStyle = detail.bankFaceDark;
      ctx.fillRect(mx, my + 2, 2, Math.max(2, mh - 4));
      if (i % 2 === 0) {
        ctx.fillStyle = detail.poolFoam;
        ctx.globalAlpha = 0.58;
        ctx.fillRect(mx - 3, my + mh, 6, 2);
        ctx.globalAlpha = 1;
      }

      // Grassy/frosty overhanging top lip + dark contour
      ctx.strokeStyle = detail.bankLipContour;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y + 1);
      ctx.lineTo(b.x, b.y + 1);
      ctx.stroke();

      ctx.strokeStyle = detail.bankTopLip;
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y - 1.5);
      ctx.lineTo(b.x, b.y - 1.5);
      ctx.stroke();
    }

    // Scattered riverbank boulders & reeds along both banks
    for (let i = 3; i < upperBank.length - 3; i += 4) {
      if (rand() > 0.35) {
        drawPixelBoulder(upperBank[i].x, upperBank[i].y - 3, 4 + rand() * 3.5);
      }
      if (rand() > 0.45) {
        drawPixelBoulder(lowerBank[i].x, lowerBank[i].y + 5, 3.5 + rand() * 3.5);
      }
      if (biome === 'rivers' && rand() > 0.48) {
        drawReedCluster(lowerBank[i].x + (rand() - 0.5) * 10, lowerBank[i].y + 4);
      }
    }
  }

  // Helper: check if point falls inside any water body or river
  const isPointInWater = (x: number, y: number, pad = 6): boolean => {
    for (let i = 0; i < poolBounds.length; i++) {
      const pb = poolBounds[i];
      if (Math.hypot((x - pb.cx) / (pb.rx + pad), (y - pb.cy) / (pb.ry + pad)) < 1.0) {
        return true;
      }
    }
    if (riverPts.length > 0) {
      const riverPadSq = (56 + pad) * (56 + pad);
      for (let i = 0; i < riverPts.length; i += 2) {
        const dx = x - riverPts[i].x;
        const dy = y - riverPts[i].y;
        if (dx * dx + dy * dy < riverPadSq) return true;
      }
    }
    return false;
  };

  // 2.5. Subtle non-blocking land micro-terraces / small grassy rocky ridges
  //      in open terrain margins for layered handcrafted depth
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
      const t = i / segs; // 0..1
      const arch = Math.sin(t * Math.PI);
      pts.push({
        x: cx - width * 0.5 + width * t,
        y: cy - arch * arcLift + Math.sin(t * Math.PI * 3 + cx * 0.02) * 2,
        h: maxHeight * Math.pow(arch, 0.7),
      });
    }

    ctx.save();
    // Subtle sunlit elevation tint directly behind (north of) the terrace lip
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
    ctx.ellipse(cx, cy - arcLift * 0.7, width * 0.52, arcLift * 1.1 + 14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;

    // Vertical striated mini-ridge face + ground shadow
    for (let i = 0; i < segs; i++) {
      const a = pts[i];
      const b = pts[i + 1];
      if (a.h < 0.8 && b.h < 0.8) continue;

      // Ground cast shadow below the micro-cliff
      ctx.fillStyle = 'rgba(0, 0, 0, 0.18)';
      ctx.beginPath();
      ctx.moveTo(a.x, a.y + a.h);
      ctx.lineTo(b.x, b.y + b.h);
      ctx.lineTo(b.x + 2, b.y + b.h + 4);
      ctx.lineTo(a.x + 2, a.y + a.h + 4);
      ctx.closePath();
      ctx.fill();

      // Upper rocky/earthen face
      ctx.fillStyle = detail.bankFaceTop;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.lineTo(b.x, b.y + b.h * 0.55);
      ctx.lineTo(a.x, a.y + a.h * 0.55);
      ctx.closePath();
      ctx.fill();

      // Lower shadowed face
      ctx.fillStyle = detail.bankFaceDark;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y + a.h * 0.52);
      ctx.lineTo(b.x, b.y + b.h * 0.52);
      ctx.lineTo(b.x, b.y + b.h);
      ctx.lineTo(a.x, a.y + a.h);
      ctx.closePath();
      ctx.fill();

      // Subtle vertical rock striation
      const mx = Math.round((a.x + b.x) * 0.5);
      const my = Math.round((a.y + b.y) * 0.5);
      const mh = Math.round((a.h + b.h) * 0.5);
      if (mh >= 4) {
        ctx.fillStyle = detail.stoneCrack;
        ctx.globalAlpha = 0.45;
        ctx.fillRect(mx, my + 1, 2, Math.max(2, mh - 2));
        ctx.globalAlpha = 1;
      }

      // Grassy overhanging lip & dark contour
      ctx.strokeStyle = detail.bankLipContour;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y + 0.5);
      ctx.lineTo(b.x, b.y + 0.5);
      ctx.stroke();

      ctx.strokeStyle = detail.bankTopLip;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y - 1.5);
      ctx.lineTo(b.x, b.y - 1.5);
      ctx.stroke();
    }

    // 2 small accent stones tucked at ridge ends
    drawPixelBoulder(pts[2].x, pts[2].y + pts[2].h + 1, 3.5);
    drawPixelBoulder(pts[segs - 2].x, pts[segs - 2].y + pts[segs - 2].h + 1, 3.5);
    ctx.restore();
  };

  // Place 7–8 subtle micro-terraces in open perimeter/margin areas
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
    const tx = terraceCandidates[i][0] + jitter(90);
    const ty = terraceCandidates[i][1] + jitter(60);
    if (
      Math.hypot(tx - blueBx, ty - blueBy) < 280 ||
      Math.hypot(tx - redBx, ty - redBy) < 280 ||
      Math.hypot(tx - midX, ty - midY) < 270 ||
      isPointInWater(tx, ty, 54)
    ) {
      continue;
    }
    drawLandMicroTerrace(tx, ty, 78 + rand() * 44, 12 + rand() * 8, 6 + rand() * 3);
  }

  // 3. Smooth winding packed-earth & flagstone roads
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

    // Soft earthy border -> main packed dirt -> sunlit central path
    strokePath(roadWidth + 18, palette.dirtEdge, 0.55);
    strokePath(roadWidth + 6, palette.dirtEdge, 0.9);
    strokePath(roadWidth - 4, palette.dirtRoad, 1);
    strokePath(roadWidth * 0.48, detail.roadHighlight, 0.65);

    // Subtle wheel tracks & fine roadside pebbles/stones
    for (let i = 1; i < pts.length - 1; i++) {
      const p = pts[i];
      // Fine dirt grain along road
      for (let g = 0; g < 4; g++) {
        const rx = p.x + (rand() - 0.5) * roadWidth * 0.95;
        const ry = p.y + (rand() - 0.5) * roadWidth * 0.95;
        ctx.fillStyle = g % 2 === 0 ? detail.roadTrack : detail.roadHighlight;
        ctx.fillRect(Math.round(rx), Math.round(ry), 2, 2);
      }
      // Occasional small inlaid road cobblestones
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

  // 4. Refined flagstone courtyards (Central Ancient Arena + Blue/Red Bases)
  const drawStonePlaza = (
    cx: number,
    cy: number,
    rx: number,
    ry: number,
    trimColor: string,
    isCenter = false,
  ) => {
    ctx.save();
    // Clip cleanly to an elliptical stone courtyard so edges are smooth, not jagged blocks
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.save();
    ctx.clip();

    // Base mortar fill
    ctx.fillStyle = detail.stoneCrack;
    ctx.fillRect(cx - rx - 4, cy - ry - 4, rx * 2 + 8, ry * 2 + 8);

    // Finely laid staggered stone slabs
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
        // Subtle 1px highlight & shade
        ctx.fillStyle = 'rgba(255,255,255,0.12)';
        ctx.fillRect(px + 1, py + 1, slabW - 2, 1);
        ctx.fillStyle = 'rgba(0,0,0,0.16)';
        ctx.fillRect(px + 1, py + slabH - 2, slabW - 2, 1);
        // Occasional hairline crack or tiny moss corner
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

    // Outer stone curb border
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
      // Engraved ancient elemental compass star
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

  // 5. Delicate grass blade tufts, clover clusters, tiny flowers & scattered pebbles (2px-3px craft)
  for (let i = 0; i < 2400; i++) {
    const tx = Math.round(rand() * (worldWidth - 90) + 45);
    const ty = Math.round(rand() * (worldHeight - 90) + 45);

    // Keep courtyards and water bodies uncluttered
    if (
      Math.hypot((tx - blueBx) / 162, (ty - blueBy) / 124) < 0.96 ||
      Math.hypot((tx - redBx) / 162, (ty - redBy) / 124) < 0.96 ||
      Math.hypot((tx - midX) / 196, (ty - midY) / 150) < 0.96 ||
      isPointInWater(tx, ty, 6)
    ) {
      continue;
    }

    if (i % 24 === 0) {
      // Fine small mossy ground stone
      ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
      ctx.fillRect(tx + 2, ty + 3, 6, 3);
      ctx.fillStyle = detail.stoneMain;
      ctx.fillRect(tx, ty, 6, 4);
      ctx.fillStyle = detail.stoneLight;
      ctx.fillRect(tx + 1, ty, 3, 1);
    } else {
      // Delicate 2px grass blades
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

  // 6. Subtle natural dark border framing the map perimeter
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
