import {BuildingKind, UnitKind} from './constants';
import {RTSUnit} from './rtsTypes';

/**
 * Crisp pixel-art procedural renderers for newly added buildings and creatures
 * so every entity has a distinctive silhouette, animations, and elemental glow
 * with zero missing assets or 404s.
 */

function pxRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string,
  outline?: string,
) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  if (outline) {
    ctx.strokeStyle = outline;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  }
}

export function drawProceduralBuilding(
  ctx: CanvasRenderingContext2D,
  kind: BuildingKind,
  x: number,
  y: number,
  time: number,
): boolean {
  const pulse = 0.5 + 0.5 * Math.sin(time * 3.2 + x * 0.03);

  if (kind === 'almacen') {
    // Timber & stone elemental granary / depot with crates and berry sacks
    pxRect(ctx, x - 34, y - 24, 68, 38, '#7c5334', '#2b1b10');
    pxRect(ctx, x - 30, y - 10, 60, 22, '#9a6b42');
    // Pitched roof
    ctx.fillStyle = '#b45309';
    ctx.strokeStyle = '#3b1d08';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x - 40, y - 22);
    ctx.lineTo(x, y - 48);
    ctx.lineTo(x + 40, y - 22);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Wooden crossbeams & open arch
    pxRect(ctx, x - 12, y - 10, 24, 24, '#291a10', '#4a301d');
    // Crates & resource sacks outside
    pxRect(ctx, x - 30, y + 4, 12, 10, '#d97706', '#451a03');
    pxRect(ctx, x + 18, y + 3, 12, 11, '#f43f5e', '#4c0519');
    pxRect(ctx, x + 12, y + 8, 9, 8, '#34d399', '#064e3b');
    // Golden emblem on gable
    pxRect(ctx, x - 5, y - 34, 10, 8, '#fbbf24', '#451a03');
    return true;
  }

  if (kind === 'muralla') {
    // Runic stone bastion wall segment with glowing cyan/gold rune core
    pxRect(ctx, x - 28, y - 26, 56, 38, '#64748b', '#1e293b');
    // Battlements / crenelations
    pxRect(ctx, x - 30, y - 36, 14, 12, '#94a3b8', '#1e293b');
    pxRect(ctx, x - 7, y - 36, 14, 12, '#94a3b8', '#1e293b');
    pxRect(ctx, x + 16, y - 36, 14, 12, '#94a3b8', '#1e293b');
    // Stone brick lines
    pxRect(ctx, x - 24, y - 14, 20, 8, '#475569');
    pxRect(ctx, x + 4, y - 14, 20, 8, '#475569');
    pxRect(ctx, x - 16, y - 2, 32, 10, '#475569');
    // Central glowing rune
    ctx.fillStyle = `rgba(251, 191, 36, ${0.65 + pulse * 0.35})`;
    ctx.beginPath();
    ctx.moveTo(x, y - 18);
    ctx.lineTo(x + 7, y - 8);
    ctx.lineTo(x, y + 2);
    ctx.lineTo(x - 7, y - 8);
    ctx.closePath();
    ctx.fill();
    return true;
  }

  if (kind === 'santuario') {
    // Arcane Elemental Sanctuary: tiered stone temple + floating amethyst crystal
    pxRect(ctx, x - 44, y - 8, 88, 22, '#475569', '#1e1b4b');
    pxRect(ctx, x - 36, y - 26, 72, 20, '#312e81', '#1e1b4b');
    // Four mystic pillars
    pxRect(ctx, x - 38, y - 46, 10, 38, '#cbd5e1', '#1e293b');
    pxRect(ctx, x + 28, y - 46, 10, 38, '#cbd5e1', '#1e293b');
    pxRect(ctx, x - 18, y - 42, 8, 32, '#94a3b8', '#1e293b');
    pxRect(ctx, x + 10, y - 42, 8, 32, '#94a3b8', '#1e293b');
    // Floating pulsing crystal
    const floatY = y - 54 + Math.sin(time * 3.5) * 4;
    ctx.fillStyle = `rgba(192, 132, 252, ${0.3 + pulse * 0.35})`;
    ctx.beginPath();
    ctx.arc(x, floatY, 17, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#c084fc';
    ctx.strokeStyle = '#3b0764';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, floatY - 15);
    ctx.lineTo(x + 11, floatY);
    ctx.lineTo(x, floatY + 15);
    ctx.lineTo(x - 11, floatY);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Glowing portal door
    pxRect(ctx, x - 10, y - 18, 20, 24, '#38bdf8', '#1e1b4b');
    return true;
  }

  if (kind === 'torre_infernal') {
    // Obsidian magma artillery spire with molten brazier at top
    pxRect(ctx, x - 24, y - 14, 48, 26, '#334155', '#0f172a');
    pxRect(ctx, x - 18, y - 58, 36, 46, '#1e293b', '#0f172a');
    // Glowing magma cracks
    pxRect(ctx, x - 4, y - 48, 8, 30, '#ea580c');
    pxRect(ctx, x - 2, y - 44, 4, 22, '#fde047');
    // Crown horns
    pxRect(ctx, x - 24, y - 70, 10, 16, '#475569', '#0f172a');
    pxRect(ctx, x + 14, y - 70, 10, 16, '#475569', '#0f172a');
    // Pulsing molten orb
    const orbR = 11 + pulse * 3;
    ctx.fillStyle = 'rgba(249, 115, 22, 0.45)';
    ctx.beginPath();
    ctx.arc(x, y - 70, orbR + 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fb923c';
    ctx.beginPath();
    ctx.arc(x, y - 70, orbR, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(x - 2, y - 72, orbR * 0.45, 0, Math.PI * 2);
    ctx.fill();
    return true;
  }

  if (kind === 'obelisco') {
    // Monumental Solar Obelisk Wonder with rotating energy rings
    pxRect(ctx, x - 44, y - 8, 88, 22, '#78350f', '#291506');
    pxRect(ctx, x - 34, y - 20, 68, 14, '#b45309', '#451a03');
    // Tall golden obelisk shaft
    ctx.fillStyle = '#f59e0b';
    ctx.strokeStyle = '#451a03';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(x - 18, y - 20);
    ctx.lineTo(x - 11, y - 88);
    ctx.lineTo(x, y - 108);
    ctx.lineTo(x + 11, y - 88);
    ctx.lineTo(x + 18, y - 20);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Inner glowing energy core
    pxRect(ctx, x - 4, y - 82, 8, 56, '#fef08a');
    // Solar halo rings
    ctx.save();
    ctx.strokeStyle = `rgba(253, 224, 71, ${0.55 + pulse * 0.4})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(x, y - 88, 28 + pulse * 4, 10, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = `rgba(250, 204, 21, ${0.22 + pulse * 0.2})`;
    ctx.beginPath();
    ctx.arc(x, y - 92, 22 + pulse * 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return true;
  }

  return false;
}

export function isProceduralUnitKind(kind: UnitKind): boolean {
  return (
    kind === 'pyroclast' ||
    kind === 'cryomancer' ||
    kind === 'floramage' ||
    kind === 'voltstriker' ||
    kind === 'aetherion'
  );
}

export function drawProceduralUnit(
  ctx: CanvasRenderingContext2D,
  u: RTSUnit,
  x: number,
  y: number,
  size: number,
  time: number,
): void {
  const cx = x + size * 0.5;
  const cy = y + size * 0.58;
  const moving = Math.hypot(u.vx, u.vy) > 6;
  const bob = moving ? Math.abs(Math.sin(u.bobPhase * 1.4)) * 4 : Math.sin(time * 3 + u.bobPhase) * 1.5;
  const recoil = u.attackAnimTimer > 0 ? 4 : 0;
  const s = size / 64;

  ctx.save();
  ctx.translate(cx + recoil * s, cy - bob);
  ctx.scale(s, s);

  if (u.kind === 'pyroclast') {
    // Stocky volcanic artillery golem carrying a magma mortar cannon
    pxRect(ctx, -14, 6, 10, 12, '#451a03', '#1c0a00');
    pxRect(ctx, 4, 6, 10, 12, '#451a03', '#1c0a00');
    pxRect(ctx, -17, -14, 34, 24, '#7c2d12', '#1c0a00');
    // Glowing lava chest plate
    pxRect(ctx, -10, -8, 20, 12, '#f97316');
    pxRect(ctx, -5, -5, 10, 6, '#fef08a');
    // Horned helm
    pxRect(ctx, -12, -26, 24, 14, '#57534e', '#1c1917');
    pxRect(ctx, -15, -31, 6, 8, '#fb923c', '#451a03');
    pxRect(ctx, 9, -31, 6, 8, '#fb923c', '#451a03');
    pxRect(ctx, 2, -21, 5, 4, '#fef08a');
    // Shoulder magma cannon
    pxRect(ctx, 6, -24, 18, 12, '#292524', '#0c0a09');
    pxRect(ctx, 20, -22, 6, 8, '#fb923c');
  } else if (u.kind === 'cryomancer') {
    // Glacial wizard in frost robes holding an ice crystal staff
    ctx.fillStyle = '#0284c7';
    ctx.strokeStyle = '#082f49';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-14, 16);
    ctx.lineTo(-9, -12);
    ctx.lineTo(9, -12);
    ctx.lineTo(14, 16);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Frost trim & shoulder pads
    pxRect(ctx, -14, -12, 28, 6, '#bae6fd', '#0369a1');
    // Hooded head & glowing ice eyes
    pxRect(ctx, -10, -26, 20, 15, '#0369a1', '#082f49');
    pxRect(ctx, -6, -22, 13, 8, '#0f172a');
    pxRect(ctx, 1, -20, 4, 3, '#7dd3fc');
    // Ice crystal staff
    pxRect(ctx, 14, -26, 4, 40, '#7dd3fc', '#0369a1');
    ctx.fillStyle = '#e0f2fe';
    ctx.beginPath();
    ctx.moveTo(16, -36);
    ctx.lineTo(22, -26);
    ctx.lineTo(16, -18);
    ctx.lineTo(10, -26);
    ctx.closePath();
    ctx.fill();
  } else if (u.kind === 'floramage') {
    // Sylvan healing druid with leafy cloak, flower crown & glowing green orb
    ctx.fillStyle = '#15803d';
    ctx.strokeStyle = '#052e16';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-14, 16);
    ctx.lineTo(-10, -10);
    ctx.lineTo(10, -10);
    ctx.lineTo(14, 16);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Leaf mantle
    pxRect(ctx, -15, -13, 30, 8, '#4ade80', '#14532d');
    // Head & blossom crest
    pxRect(ctx, -9, -25, 18, 13, '#fef3c7', '#422006');
    pxRect(ctx, 1, -20, 4, 3, '#166534');
    pxRect(ctx, -11, -30, 22, 6, '#22c55e', '#14532d');
    pxRect(ctx, -3, -34, 6, 6, '#f472b6', '#831843');
    // Healing staff with pulsing emerald orb
    pxRect(ctx, 14, -22, 4, 36, '#713f12', '#422006');
    ctx.fillStyle = 'rgba(74, 222, 128, 0.45)';
    ctx.beginPath();
    ctx.arc(16, -26, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#86efac';
    ctx.beginPath();
    ctx.arc(16, -26, 5, 0, Math.PI * 2);
    ctx.fill();
  } else if (u.kind === 'voltstriker') {
    // Sleek cyber-lightning assassin with dual electric blades
    pxRect(ctx, -11, 5, 8, 12, '#1e293b', '#020617');
    pxRect(ctx, 3, 5, 8, 12, '#1e293b', '#020617');
    pxRect(ctx, -13, -13, 26, 20, '#334155', '#0f172a');
    // Lightning core chevron
    pxRect(ctx, -6, -9, 12, 10, '#facc15');
    // Visor head with electric crest
    pxRect(ctx, -10, -26, 20, 14, '#1e293b', '#020617');
    pxRect(ctx, -2, -22, 11, 5, '#38bdf8');
    // Electric lightning blades
    ctx.fillStyle = '#fde047';
    ctx.strokeStyle = '#a16207';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(12, -8);
    ctx.lineTo(28, -16);
    ctx.lineTo(22, -4);
    ctx.lineTo(29, -2);
    ctx.lineTo(12, 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (u.kind === 'aetherion') {
    // Supreme Elemental Titan: floating armored colossus with arcane wings & solar halo
    const hover = Math.sin(time * 4) * 3;
    ctx.translate(0, hover);
    // Arcane energy wings
    ctx.fillStyle = 'rgba(192, 132, 252, 0.85)';
    ctx.strokeStyle = '#4c1d95';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-12, -8);
    ctx.lineTo(-34, -26);
    ctx.lineTo(-28, 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(12, -8);
    ctx.lineTo(34, -26);
    ctx.lineTo(28, 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Floating armored torso
    pxRect(ctx, -18, -16, 36, 28, '#3b0764', '#1e1b4b');
    pxRect(ctx, -12, -12, 24, 18, '#a855f7');
    pxRect(ctx, -6, -8, 12, 10, '#fef08a');
    // Golden gauntlets
    pxRect(ctx, -26, -6, 10, 14, '#f59e0b', '#451a03');
    pxRect(ctx, 16, -6, 10, 14, '#f59e0b', '#451a03');
    // Crowned helm & halo
    pxRect(ctx, -13, -32, 26, 17, '#f59e0b', '#451a03');
    pxRect(ctx, -8, -26, 16, 6, '#38bdf8');
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(0, -37, 16, 5, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.restore();
}
