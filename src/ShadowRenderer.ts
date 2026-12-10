/**
 * Silhouette-matched directional ground shadows for 2D pixel-art RTS entities.
 *
 * Uses a single reusable offscreen scratch canvas (for animated sprites &
 * procedural art) plus a WeakMap silhouette cache (for static PNG sprites),
 * casting consistent angled shadows from an upper-left sun without any
 * getImageData calls or heavy VRAM allocation.
 */

const SHADOW_COLOR = '#09110a';
const SUN_SKEW_X = -0.52;
const SUN_SCALE_Y = 0.36;

const staticSilhouetteCache = new WeakMap<HTMLImageElement, HTMLCanvasElement>();

let scratchCanvas: HTMLCanvasElement | null = null;
let scratchCtx: CanvasRenderingContext2D | null = null;

function getScratch(minW: number, minH: number): {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
} | null {
  if (typeof document === 'undefined') return null;
  if (!scratchCanvas) {
    scratchCanvas = document.createElement('canvas');
    scratchCanvas.width = 220;
    scratchCanvas.height = 220;
    scratchCtx = scratchCanvas.getContext('2d');
  }
  if (!scratchCtx) return null;
  if (scratchCanvas.width < minW || scratchCanvas.height < minH) {
    scratchCanvas.width = Math.max(scratchCanvas.width, Math.ceil(minW));
    scratchCanvas.height = Math.max(scratchCanvas.height, Math.ceil(minH));
  }
  return {canvas: scratchCanvas, ctx: scratchCtx};
}

function getStaticSilhouette(img: HTMLImageElement): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  if (!img.complete || img.naturalWidth <= 0 || img.naturalHeight <= 0) {
    return null;
  }
  const cached = staticSilhouetteCache.get(img);
  if (cached) return cached;

  const maxDim = 256;
  const scale = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight));
  const w = Math.max(1, Math.round(img.naturalWidth * scale));
  const h = Math.max(1, Math.round(img.naturalHeight * scale));

  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  if (!ctx) return null;

  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(img, 0, 0, w, h);
  ctx.globalCompositeOperation = 'source-in';
  ctx.fillStyle = SHADOW_COLOR;
  ctx.fillRect(0, 0, w, h);
  ctx.globalCompositeOperation = 'source-over';

  staticSilhouetteCache.set(img, c);
  return c;
}

/**
 * Draws a silhouette shadow for a static PNG sprite anchored at (baseX, baseY).
 * `spriteBottomOffset` shifts the sprite up so its ground feet align with y = 0.
 */
export function drawStaticSpriteShadow(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement | null | undefined,
  baseX: number,
  baseY: number,
  drawW: number,
  drawH: number,
  alpha = 0.34,
  spriteBottomOffset = 0,
  flipX = false,
): boolean {
  if (!img) return false;
  const sil = getStaticSilhouette(img);
  if (!sil) return false;

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(baseX, baseY);
  ctx.transform(1, 0, SUN_SKEW_X, SUN_SCALE_Y, 0, 0);
  if (flipX) {
    ctx.scale(-1, 1);
  }
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(sil, -drawW / 2, -drawH + spriteBottomOffset, drawW, drawH);
  ctx.restore();
  return true;
}

/**
 * Renders any animated sprite frame or procedural pixel-art entity into a tiny
 * reusable scratch canvas, converts it to a dark shadow silhouette, and projects
 * it onto the ground anchored at (baseX, baseY).
 *
 * `drawIntoScratch(sCtx, originX, originY)` should draw the entity so that its
 * ground contact point sits at `(originX, originY)`.
 */
export function drawProjectedSilhouetteShadow(
  ctx: CanvasRenderingContext2D,
  baseX: number,
  baseY: number,
  boxW: number,
  boxH: number,
  anchorYRatio: number,
  drawIntoScratch: (
    sCtx: CanvasRenderingContext2D,
    originX: number,
    originY: number,
  ) => void,
  alpha = 0.34,
): void {
  const pad = 16;
  const cw = Math.ceil(boxW + pad * 2);
  const ch = Math.ceil(boxH + pad * 2);
  const scratch = getScratch(cw, ch);
  if (!scratch) return;

  const {canvas, ctx: sCtx} = scratch;
  const originX = cw / 2;
  const originY = pad + boxH * anchorYRatio;

  sCtx.save();
  sCtx.setTransform(1, 0, 0, 1, 0, 0);
  sCtx.clearRect(0, 0, cw, ch);
  sCtx.imageSmoothingEnabled = false;
  drawIntoScratch(sCtx, originX, originY);
  sCtx.globalCompositeOperation = 'source-in';
  sCtx.fillStyle = SHADOW_COLOR;
  sCtx.fillRect(0, 0, cw, ch);
  sCtx.globalCompositeOperation = 'source-over';
  sCtx.restore();

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(baseX, baseY);
  ctx.transform(1, 0, SUN_SKEW_X, SUN_SCALE_Y, 0, 0);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(canvas, 0, 0, cw, ch, -originX, -originY, cw, ch);
  ctx.restore();
}
