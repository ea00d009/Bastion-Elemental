export interface SpriteActionConfig {
  imageUrl: string;
  totalFrames: number;
  frameWidth: number;
  frameHeight: number;
  fps: number;
  loop?: boolean;
}

export interface SpriteAnimationState {
  currentAction: string;
  currentFrame: number;
  timer: number;
}

export class SpriteRenderer {
  private configs: Record<string, SpriteActionConfig>;

  constructor(configs: Record<string, SpriteActionConfig>) {
    this.configs = configs;
  }

  /**
   * Advances the animation state based on delta time (seconds).
   */
  getNextState(
    currentState: SpriteAnimationState,
    deltaTime: number,
  ): SpriteAnimationState {
    const config = this.configs[currentState.currentAction];
    if (!config || config.totalFrames <= 0 || config.fps <= 0) {
      return currentState;
    }

    const nextState = {...currentState};
    nextState.timer += Math.max(0, deltaTime);
    const frameDuration = 1 / config.fps;

    if (nextState.timer >= frameDuration) {
      const framesToAdvance = Math.floor(nextState.timer / frameDuration);
      nextState.timer %= frameDuration;
      const prevFrame = nextState.currentFrame;
      nextState.currentFrame =
        (nextState.currentFrame + framesToAdvance) % config.totalFrames;

      if (config.loop === false && nextState.currentFrame < prevFrame) {
        nextState.currentFrame = config.totalFrames - 1;
      }
    }
    return nextState;
  }

  /**
   * Draws the current animation frame to the canvas using preloaded images.
   */
  draw(
    ctx: CanvasRenderingContext2D,
    state: SpriteAnimationState,
    x: number,
    y: number,
    width: number,
    height: number,
    loadedImages: Record<string, HTMLImageElement | null>,
  ) {
    const config = this.configs[state.currentAction];
    if (!config) return;

    const img = loadedImages[config.imageUrl];
    if (!img || !img.complete || img.naturalWidth === 0) {
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.arc(
        x + width / 2,
        y + height / 2,
        Math.max(4, Math.min(width, height) * 0.35),
        0,
        Math.PI * 2,
      );
      ctx.fill();
      return;
    }

    const framesPerRow = Math.max(1, Math.floor(img.width / config.frameWidth));
    const frame = Math.max(0, state.currentFrame % config.totalFrames);
    const sourceX = (frame % framesPerRow) * config.frameWidth;
    const sourceY = Math.floor(frame / framesPerRow) * config.frameHeight;

    ctx.drawImage(
      img,
      sourceX,
      sourceY,
      config.frameWidth,
      config.frameHeight,
      x,
      y,
      width,
      height,
    );
  }
}
