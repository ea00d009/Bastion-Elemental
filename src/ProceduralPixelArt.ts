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
    kind === 'aetherion' ||
    kind === 'ignis' ||
    kind === 'nerida' ||
    kind === 'sylvan' ||
    kind === 'zephyr' ||
    kind === 'fenix_brasita' ||
    kind === 'lobo_glacial' ||
    kind === 'brote_espinoso' ||
    kind === 'halcon_voltio' ||
    kind === 'malakor' ||
    kind === 'vespera' ||
    kind === 'korgath' ||
    kind === 'cuervo_sombra' ||
    kind === 'sabueso_ceniza' ||
    kind === 'espectro_hielo' ||
    kind === 'imp_sombrio' ||
    kind === 'acechador_abismo' ||
    kind === 'caballero_eclipse'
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
  } else if (u.kind === 'ignis') {
    // Player Hero: Flame Warlord Knight with blazing greatsword & golden crown
    pxRect(ctx, -18, -12, 12, 26, '#991b1b', '#450a0a'); // Flowing crimson cape
    pxRect(ctx, -12, 6, 9, 13, '#44403c', '#1c1917');
    pxRect(ctx, 3, 6, 9, 13, '#44403c', '#1c1917');
    pxRect(ctx, -14, -14, 28, 22, '#b91c1c', '#450a0a');
    pxRect(ctx, -10, -10, 20, 13, '#f59e0b', '#78350f');
    pxRect(ctx, -4, -6, 8, 6, '#fef08a');
    pxRect(ctx, -11, -28, 22, 15, '#78350f', '#291506');
    pxRect(ctx, -4, -22, 12, 4, '#fef08a');
    // Golden flame crown
    pxRect(ctx, -12, -33, 24, 6, '#fbbf24', '#78350f');
    pxRect(ctx, -3, -38, 6, 6, '#fb923c');
    // Blazing greatsword
    pxRect(ctx, 14, -30, 6, 36, '#fb923c', '#7c2d12');
    pxRect(ctx, 15, -28, 3, 26, '#fef08a');
    pxRect(ctx, 10, 2, 14, 5, '#f59e0b', '#451a03');
  } else if (u.kind === 'nerida') {
    // Player Hero: Tide Sorceress with crystal trident & tiara
    ctx.fillStyle = '#0369a1';
    ctx.strokeStyle = '#082f49';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-16, 17);
    ctx.lineTo(-10, -12);
    ctx.lineTo(10, -12);
    ctx.lineTo(16, 17);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    pxRect(ctx, -14, -13, 28, 7, '#38bdf8', '#075985');
    pxRect(ctx, -10, -27, 20, 15, '#e0f2fe', '#0c4a6e');
    pxRect(ctx, 1, -21, 5, 3, '#0284c7');
    // Sapphire tiara
    pxRect(ctx, -11, -32, 22, 6, '#7dd3fc', '#0369a1');
    pxRect(ctx, -2, -36, 4, 5, '#fef08a');
    // Crystal trident
    pxRect(ctx, 15, -30, 4, 46, '#38bdf8', '#075985');
    pxRect(ctx, 10, -34, 14, 4, '#bae6fd');
    pxRect(ctx, 10, -40, 3, 8, '#e0f2fe');
    pxRect(ctx, 16, -42, 3, 10, '#e0f2fe');
    pxRect(ctx, 21, -40, 3, 8, '#e0f2fe');
  } else if (u.kind === 'sylvan') {
    // Player Hero: Antlered Grove Warden Tank with living shield
    pxRect(ctx, -13, 6, 10, 13, '#422006', '#1c0f03');
    pxRect(ctx, 3, 6, 10, 13, '#422006', '#1c0f03');
    pxRect(ctx, -16, -15, 32, 24, '#166534', '#052e16');
    pxRect(ctx, -12, -10, 24, 14, '#22c55e', '#14532d');
    pxRect(ctx, -11, -28, 22, 14, '#713f12', '#422006');
    pxRect(ctx, 1, -22, 5, 4, '#86efac');
    // Antlers
    pxRect(ctx, -17, -38, 5, 12, '#a16207', '#422006');
    pxRect(ctx, 12, -38, 5, 12, '#a16207', '#422006');
    pxRect(ctx, -21, -36, 6, 4, '#a16207');
    pxRect(ctx, 15, -36, 6, 4, '#a16207');
    // Emerald living shield
    pxRect(ctx, 12, -12, 12, 22, '#4ade80', '#14532d');
    pxRect(ctx, 15, -6, 6, 10, '#fef08a');
  } else if (u.kind === 'zephyr') {
    // Player Hero: Storm-Blade Assassin with golden wings & lightning katanas
    ctx.fillStyle = '#38bdf8';
    ctx.strokeStyle = '#0c4a6e';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-10, -10);
    ctx.lineTo(-28, -22);
    ctx.lineTo(-22, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    pxRect(ctx, -10, 5, 8, 13, '#0f172a');
    pxRect(ctx, 2, 5, 8, 13, '#0f172a');
    pxRect(ctx, -12, -14, 24, 20, '#1d4ed8', '#1e1b4b');
    pxRect(ctx, -6, -10, 12, 10, '#fde047');
    pxRect(ctx, -10, -28, 20, 15, '#1e293b', '#020617');
    pxRect(ctx, -2, -23, 11, 5, '#fde047');
    pxRect(ctx, -8, -33, 16, 5, '#38bdf8');
    // Twin storm blades
    pxRect(ctx, 12, -18, 18, 5, '#fef08a', '#ca8a04');
    pxRect(ctx, 10, -4, 16, 4, '#7dd3fc', '#0369a1');
  } else if (u.kind === 'fenix_brasita') {
    // Player Pet: Hovering fiery phoenix chick
    const wingY = Math.sin(time * 12) * 5;
    ctx.translate(0, Math.sin(time * 6) * 3 - 4);
    ctx.fillStyle = '#f97316';
    ctx.strokeStyle = '#7c2d12';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-6, -2);
    ctx.lineTo(-24, -14 + wingY);
    ctx.lineTo(-16, 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(6, -2);
    ctx.lineTo(24, -14 + wingY);
    ctx.lineTo(16, 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    pxRect(ctx, -9, -10, 18, 18, '#fb923c', '#7c2d12');
    pxRect(ctx, -5, -6, 10, 10, '#fef08a');
    pxRect(ctx, 6, -5, 7, 4, '#f59e0b');
    pxRect(ctx, 2, -8, 3, 3, '#0f172a');
  } else if (u.kind === 'lobo_glacial') {
    // Player Pet: Sleek frost wolf
    pxRect(ctx, -16, 4, 6, 10, '#38bdf8', '#0c4a6e');
    pxRect(ctx, 8, 4, 6, 10, '#38bdf8', '#0c4a6e');
    pxRect(ctx, -18, -8, 32, 14, '#7dd3fc', '#0369a1');
    pxRect(ctx, -24, -10, 8, 6, '#e0f2fe', '#0369a1'); // Tail
    pxRect(ctx, 8, -17, 15, 13, '#bae6fd', '#0369a1'); // Head
    pxRect(ctx, 18, -11, 7, 5, '#e0f2fe', '#0369a1'); // Snout
    pxRect(ctx, 11, -22, 4, 6, '#38bdf8'); // Ear
    pxRect(ctx, 16, -14, 3, 3, '#0f172a');
  } else if (u.kind === 'brote_espinoso') {
    // Player Pet: Leafy forest spirit with healing flower
    pxRect(ctx, -12, -10, 24, 22, '#22c55e', '#14532d');
    pxRect(ctx, -8, -6, 16, 12, '#86efac');
    pxRect(ctx, -4, -3, 3, 3, '#052e16');
    pxRect(ctx, 3, -3, 3, 3, '#052e16');
    // Crown flower
    pxRect(ctx, -10, -16, 20, 6, '#15803d', '#052e16');
    pxRect(ctx, -5, -23, 10, 8, '#f472b6', '#831843');
    pxRect(ctx, -2, -21, 4, 4, '#fef08a');
  } else if (u.kind === 'halcon_voltio') {
    // Player Pet: Electric falcon
    const flap = Math.sin(time * 14) * 5;
    ctx.translate(0, Math.sin(time * 7) * 3 - 5);
    ctx.fillStyle = '#fde047';
    ctx.strokeStyle = '#854d0e';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-6, -2);
    ctx.lineTo(-26, -12 + flap);
    ctx.lineTo(-14, 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(6, -2);
    ctx.lineTo(26, -12 + flap);
    ctx.lineTo(14, 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    pxRect(ctx, -8, -10, 16, 16, '#1e3a8a', '#0f172a');
    pxRect(ctx, -4, -6, 8, 8, '#fde047');
    pxRect(ctx, 7, -6, 7, 4, '#f59e0b');
  } else if (u.kind === 'malakor') {
    // Exclusive AI Boss Hero: Obsidian Eclipse Lord
    pxRect(ctx, -20, -14, 14, 28, '#4c0519', '#1c0209');
    pxRect(ctx, -13, 6, 10, 13, '#18181b', '#09090b');
    pxRect(ctx, 3, 6, 10, 13, '#18181b', '#09090b');
    pxRect(ctx, -15, -16, 30, 24, '#27272a', '#09090b');
    pxRect(ctx, -8, -10, 16, 12, '#e11d48');
    pxRect(ctx, -12, -30, 24, 16, '#18181b', '#09090b');
    pxRect(ctx, -5, -24, 14, 4, '#f43f5e');
    // Curved obsidian horns
    pxRect(ctx, -17, -38, 6, 12, '#be123c', '#4c0519');
    pxRect(ctx, 11, -38, 6, 12, '#be123c', '#4c0519');
    // Eclipse greatsword
    pxRect(ctx, 15, -34, 6, 40, '#a855f7', '#3b0764');
    pxRect(ctx, 11, 0, 14, 5, '#e11d48');
  } else if (u.kind === 'vespera') {
    // Exclusive AI Boss Hero: Ash Witch
    ctx.fillStyle = '#3f121f';
    ctx.strokeStyle = '#18050b';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-16, 17);
    ctx.lineTo(-10, -14);
    ctx.lineTo(10, -14);
    ctx.lineTo(16, 17);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    pxRect(ctx, -11, -28, 22, 15, '#1f1621', '#09090b');
    pxRect(ctx, 0, -22, 6, 4, '#fb923c');
    // Tall witch crown hat
    ctx.fillStyle = '#581c87';
    ctx.beginPath();
    ctx.moveTo(-15, -27);
    ctx.lineTo(0, -44);
    ctx.lineTo(15, -27);
    ctx.closePath();
    ctx.fill();
    // Molten staff
    pxRect(ctx, 15, -26, 4, 42, '#451a03');
    ctx.fillStyle = '#f97316';
    ctx.beginPath();
    ctx.arc(17, -30, 8, 0, Math.PI * 2);
    ctx.fill();
  } else if (u.kind === 'korgath') {
    // Exclusive AI Boss Hero: Abyssal Siege Juggernaut
    pxRect(ctx, -18, 6, 13, 14, '#1c1917', '#09090b');
    pxRect(ctx, 5, 6, 13, 14, '#1c1917', '#09090b');
    pxRect(ctx, -20, -18, 40, 28, '#292524', '#09090b');
    pxRect(ctx, -12, -12, 24, 14, '#991b1b');
    pxRect(ctx, -12, -32, 24, 15, '#44403c', '#09090b');
    pxRect(ctx, -4, -26, 12, 4, '#fbbf24');
    // Giant obsidian siege maul
    pxRect(ctx, 16, -24, 5, 36, '#57534e');
    pxRect(ctx, 10, -34, 18, 13, '#be123c', '#4c0519');
  } else if (u.kind === 'cuervo_sombra') {
    // Exclusive AI Pet: Shadow Raven
    const flap = Math.sin(time * 13) * 5;
    ctx.translate(0, Math.sin(time * 6) * 3 - 5);
    ctx.fillStyle = '#18181b';
    ctx.strokeStyle = '#7e22ce';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-5, -2);
    ctx.lineTo(-24, -12 + flap);
    ctx.lineTo(-14, 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(5, -2);
    ctx.lineTo(24, -12 + flap);
    ctx.lineTo(14, 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    pxRect(ctx, -8, -9, 16, 16, '#27272a', '#09090b');
    pxRect(ctx, 2, -5, 4, 3, '#e11d48');
    pxRect(ctx, 7, -4, 6, 3, '#a855f7');
  } else if (u.kind === 'sabueso_ceniza') {
    // Exclusive AI Pet: Ember Hellhound
    pxRect(ctx, -16, 4, 6, 10, '#292524');
    pxRect(ctx, 8, 4, 6, 10, '#292524');
    pxRect(ctx, -18, -8, 32, 14, '#450a0a', '#1c0202');
    pxRect(ctx, -12, -12, 18, 5, '#f97316'); // Fire mane
    pxRect(ctx, 8, -17, 15, 13, '#7f1d1d', '#1c0202');
    pxRect(ctx, 18, -11, 7, 5, '#991b1b');
    pxRect(ctx, 15, -14, 4, 3, '#fde047');
  } else if (u.kind === 'espectro_hielo') {
    // Exclusive AI Pet: Dark Frost Wraith
    ctx.translate(0, Math.sin(time * 5) * 4 - 4);
    ctx.fillStyle = '#1e1b4b';
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-12, 12);
    ctx.lineTo(-9, -14);
    ctx.lineTo(9, -14);
    ctx.lineTo(12, 12);
    ctx.lineTo(0, 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    pxRect(ctx, -6, -10, 4, 4, '#7dd3fc');
    pxRect(ctx, 2, -10, 4, 4, '#7dd3fc');
  } else if (u.kind === 'imp_sombrio') {
    // Exclusive AI Troop: Fast Crimson Shadow Imp
    pxRect(ctx, -9, 5, 6, 10, '#450a0a');
    pxRect(ctx, 3, 5, 6, 10, '#450a0a');
    pxRect(ctx, -11, -10, 22, 17, '#991b1b', '#2b0505');
    pxRect(ctx, -9, -22, 18, 13, '#b91c1c', '#2b0505');
    pxRect(ctx, -12, -28, 4, 8, '#18181b');
    pxRect(ctx, 8, -28, 4, 8, '#18181b');
    pxRect(ctx, 1, -18, 5, 3, '#fde047');
    pxRect(ctx, 11, -8, 10, 4, '#e2e8f0', '#475569');
  } else if (u.kind === 'acechador_abismo') {
    // Exclusive AI Troop: Obsidian Marksman
    ctx.fillStyle = '#1e1b4b';
    ctx.strokeStyle = '#09090b';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-13, 16);
    ctx.lineTo(-9, -12);
    ctx.lineTo(9, -12);
    ctx.lineTo(13, 16);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    pxRect(ctx, -10, -26, 20, 14, '#312e81', '#09090b');
    pxRect(ctx, 0, -21, 6, 3, '#f43f5e');
    // Dark energy bow
    ctx.strokeStyle = '#c084fc';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(12, -8, 13, -Math.PI * 0.45, Math.PI * 0.45);
    ctx.stroke();
  } else if (u.kind === 'caballero_eclipse') {
    // Exclusive AI Troop: Heavy Armored Crimson Eclipse Knight
    pxRect(ctx, -12, 6, 9, 13, '#18181b', '#09090b');
    pxRect(ctx, 3, 6, 9, 13, '#18181b', '#09090b');
    pxRect(ctx, -15, -15, 30, 23, '#3f3f46', '#09090b');
    pxRect(ctx, -9, -10, 18, 12, '#be123c');
    pxRect(ctx, -11, -28, 22, 14, '#27272a', '#09090b');
    pxRect(ctx, -3, -23, 11, 4, '#f43f5e');
    pxRect(ctx, -14, -33, 5, 7, '#e11d48');
    pxRect(ctx, 9, -33, 5, 7, '#e11d48');
    // Crimson halberd
    pxRect(ctx, 14, -32, 4, 44, '#52525b');
    pxRect(ctx, 16, -30, 11, 12, '#e11d48', '#4c0519');
  }

  ctx.restore();
}
