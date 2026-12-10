import {BIOME_PALETTES, BiomeId} from './constants';

/**
 * Refined, fine-grain 2D fantasy RTS terrain renderer (cached once per level
 * onto an offscreen canvas for zero runtime FPS overhead).
 *
 * Matches the crisp micro-detail scale of the game's sprites (~2px detail),
 * avoiding coarse checkerboard blocks while delivering organic biome variation,
 * smooth worn roads, reflective biome pools, and weathered stone courtyards.
 */

interface BiomeDetailTheme {
  stoneMain: string;
  stoneLight: string;
  stoneDark: string;
  stoneCrack: string;
  roadHighlight: string;
  roadTrack: string;
  poolBank: string;
  poolOuter: string;
  poolInner: string;
  poolSparkle: string;
  accentA: string;
  accentB: string;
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
    poolBank: '#7e6d4b',
    poolOuter: '#276678',
    poolInner: '#3b9ab2',
    poolSparkle: '#d8f3ff',
    accentA: '#fef08a',
    accentB: '#fda4af',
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
    poolBank: '#7c704e',
    poolOuter: '#1d6f8a',
    poolInner: '#38bdf8',
    poolSparkle: '#e0f2fe',
    accentA: '#fde68a',
    accentB: '#93c5fd',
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
    poolBank: '#7695ad',
    poolOuter: '#3b82a6',
    poolInner: '#7dd3fc',
    poolSparkle: '#ffffff',
    accentA: '#e0f2fe',
    accentB: '#bae6fd',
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
    poolBank: '#3b2822',
    poolOuter: '#9a3412',
    poolInner: '#f97316',
    poolSparkle: '#fde047',
    accentA: '#fb923c',
    accentB: '#fca5a5',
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
    poolBank: '#263f38',
    poolOuter: '#115e59',
    poolInner: '#2dd4bf',
    poolSparkle: '#ccfbf1',
    accentA: '#5eead4',
    accentB: '#bef264',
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
    poolBank: '#363d49',
    poolOuter: '#1e3a5f',
    poolInner: '#3b82f6',
    poolSparkle: '#dbeafe',
    accentA: '#fde047',
    accentB: '#cbd5e1',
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
    poolBank: '#2a1a30',
    poolOuter: '#581c87',
    poolInner: '#a855f7',
    poolSparkle: '#f0abfc',
    accentA: '#e879f9',
    accentB: '#fb7185',
    runeColor: 'rgba(216, 180, 254, 0.55)',
    grainDark: 'rgba(16, 8, 22, 0.28)',
    grainLight: 'rgba(168, 120, 190, 0.16)',
  },
};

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

  // 2. Organic scenic biome pools (smooth shores, depth layers & fine ripples)
  const drawOrganicPool = (cx: number, cy: number, rx: number, ry: number) => {
    const buildBlobPath = (scale: number) => {
      const pts = 20;
      ctx.beginPath();
      for (let i = 0; i <= pts; i++) {
        const ang = (i / pts) * Math.PI * 2;
        const n =
          1 +
          Math.sin(ang * 3 + cx * 0.01) * 0.12 +
          Math.cos(ang * 5 + cy * 0.01) * 0.07;
        const x = cx + Math.cos(ang) * rx * scale * n;
        const y = cy + Math.sin(ang) * ry * scale * n;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
    };

    ctx.save();
    // Muddy/rocky shoreline bank
    buildBlobPath(1.13);
    ctx.fillStyle = detail.poolBank;
    ctx.fill();

    // Shallow water rim
    buildBlobPath(1.0);
    ctx.fillStyle = detail.poolOuter;
    ctx.fill();

    // Deeper water center
    buildBlobPath(0.76);
    ctx.fillStyle = detail.poolInner;
    ctx.fill();

    // Fine water highlights / surface ripples (2px crisp strokes)
    ctx.strokeStyle = detail.poolSparkle;
    ctx.globalAlpha = 0.55;
    ctx.lineWidth = 2;
    for (let k = 0; k < 5; k++) {
      const ox = cx + (rand() - 0.5) * rx * 0.85;
      const oy = cy + (rand() - 0.5) * ry * 0.7;
      const len = 10 + rand() * 16;
      ctx.beginPath();
      ctx.moveTo(ox - len / 2, oy);
      ctx.lineTo(ox + len / 2, oy);
      ctx.stroke();
    }

    // Small shore pebbles
    ctx.globalAlpha = 1;
    for (let p = 0; p < 12; p++) {
      const ang = (p / 12) * Math.PI * 2 + rand() * 0.35;
      const px = cx + Math.cos(ang) * rx * 1.07;
      const py = cy + Math.sin(ang) * ry * 1.07;
      ctx.fillStyle = detail.stoneDark;
      ctx.fillRect(Math.round(px), Math.round(py) + 1, 5, 3);
      ctx.fillStyle = detail.stoneLight;
      ctx.fillRect(Math.round(px), Math.round(py), 4, 2);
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

  // Winding river with shallow fords / bridges on "rivers" and frozen river on "ice"
  if (biome === 'rivers' || biome === 'ice') {
    const riverSteps = 44;
    const riverPhase = rand() * Math.PI * 2;
    const riverPts: Array<{x: number; y: number}> = [];
    for (let i = 0; i <= riverSteps; i++) {
      const t = i / riverSteps;
      const sway = Math.sin(t * Math.PI * 3.5 + riverPhase) * 95;
      riverPts.push({
        x: worldWidth * (0.14 + t * 0.72) + sway,
        y: worldHeight * (0.04 + t * 0.92) - sway * 0.4,
      });
    }
    const drawRiverStroke = (w: number, color: string, alpha = 1) => {
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = color;
      ctx.lineWidth = w;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      riverPts.forEach((p, idx) => {
        if (idx === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      });
      ctx.stroke();
      ctx.restore();
    };
    drawRiverStroke(112, detail.poolBank, 0.85);
    drawRiverStroke(88, detail.poolOuter, 0.95);
    drawRiverStroke(58, detail.poolInner, 0.92);
    if (biome === 'ice') {
      // Crisp glacial crack highlights along frozen river
      drawRiverStroke(6, '#ffffff', 0.5);
    } else {
      drawRiverStroke(14, detail.poolSparkle, 0.25);
    }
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

  const blueBx = 370;
  const blueBy = worldHeight - 370;
  const redBx = worldWidth - 370;
  const redBy = 370;
  const midX = worldWidth * 0.5;
  const midY = worldHeight * 0.5;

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

    // Keep courtyards uncluttered
    if (
      Math.hypot((tx - blueBx) / 162, (ty - blueBy) / 124) < 0.96 ||
      Math.hypot((tx - redBx) / 162, (ty - redBy) / 124) < 0.96 ||
      Math.hypot((tx - midX) / 196, (ty - midY) / 150) < 0.96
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
