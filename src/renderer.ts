import type { Checkpoint, LevelDefinition, Obstacle, PlayerState, ZoneTheme } from './types';
import type { ParticlePool } from './particles';

export interface RenderFrameInput {
  level: LevelDefinition;
  player: PlayerState;
  cameraX: number;
  cameraYOffset: number;
  shakeX: number;
  shakeY: number;
  time: number;
  beatPulse: number;
  zone: ZoneTheme;
  particles: ParticlePool;
  fps: number;
  frameTimeMs: number;
  isPlaying: boolean;
  rewindMode: 'none' | 'rewinding' | 'hold';
  holdRemaining: number;
}

export class GameRenderer {
  private readonly ctx: CanvasRenderingContext2D;
  private width = 1280;
  private height = 720;
  private dpr = 1;

  constructor(private readonly canvas: HTMLCanvasElement) {
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('Could not acquire 2D canvas context');
    }
    this.ctx = context;
    this.resize();
  }

  get viewportWidth(): number {
    return this.width;
  }

  get viewportHeight(): number {
    return this.height;
  }

  /** Screen Y coordinate of the ground surface (world y = 0) */
  get groundScreenY(): number {
    return Math.round(this.height * 0.76);
  }

  private getGroundYForLevel(level: LevelDefinition): number {
    if (level.mode === 'flight') {
      const ceilingH = level.flightConfig?.ceilingHeightPx ?? 484;
      const topClearance = 82; // cleanly clears the 64px top HUD bar
      const slack = this.height - topClearance - ceilingH;
      if (slack >= 64) {
        // Centre the tall flight corridor comfortably below the HUD with glowing floor below
        const bottomMargin = Math.max(64, Math.round(slack * 0.52));
        return Math.round(this.height - bottomMargin);
      }
      return Math.round(this.height * 0.88);
    }
    return this.groundScreenY;
  }

  resize(): void {
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = Math.max(320, window.innerWidth);
    this.height = Math.max(320, window.innerHeight);
    this.canvas.width = Math.round(this.width * this.dpr);
    this.canvas.height = Math.round(this.height * this.dpr);
    this.canvas.style.width = `${this.width}px`;
    this.canvas.style.height = `${this.height}px`;
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  }

  render(frame: RenderFrameInput): void {
    const ctx = this.ctx;
    const { width, height } = this;
    const groundY = this.getGroundYForLevel(frame.level);
    const isSolarForge = frame.level.worldTheme === 'solar-forge';
    const isFlight = frame.level.mode === 'flight';

    ctx.save();
    ctx.translate(frame.shakeX, frame.shakeY);

    // 1. Sky gradient + stars/embers + beat-reactive horizon sun / solar reactor
    if (isSolarForge) {
      this.drawSolarForgeSky(ctx, width, height, groundY, frame);
    } else {
      this.drawSky(ctx, width, height, groundY, frame);
    }

    // 2. Parallax skyline / industrial forge megastructures
    if (isSolarForge) {
      this.drawSolarForgeSkyline(ctx, width, groundY, frame.cameraX, frame.zone, frame.beatPulse, frame.time);
    } else {
      this.drawParallaxSkyline(ctx, width, groundY, frame.cameraX, frame.zone, frame.beatPulse);
    }

    // 3. Perspective ground floor (+ riveted overhead ceiling rail in flight mode)
    const ceilingHeightPx = frame.level.flightConfig?.ceilingHeightPx;
    const lethalBounds = Boolean(isFlight && frame.level.flightConfig?.lethalBounds);
    this.drawGround(
      ctx,
      width,
      height,
      groundY,
      frame.cameraX,
      frame.zone,
      frame.beatPulse,
      isSolarForge,
      lethalBounds,
    );
    if (isFlight && ceilingHeightPx) {
      this.drawFlightCeiling(
        ctx,
        width,
        groundY,
        ceilingHeightPx,
        frame.cameraX,
        frame.cameraYOffset,
        frame.zone,
        frame.beatPulse,
        lethalBounds,
      );
    }

    // 4. World entities (checkpoints, finish portal, obstacles)
    this.drawCheckpoints(ctx, frame.level.checkpoints, frame.cameraX, groundY, frame.cameraYOffset, frame.time);
    this.drawFinishPortal(
      ctx,
      frame.level.lengthPx,
      frame.cameraX,
      groundY,
      frame.cameraYOffset,
      frame.time,
      ceilingHeightPx,
    );
    this.drawObstacles(
      ctx,
      frame.level.obstacles,
      frame.cameraX,
      groundY,
      frame.cameraYOffset,
      frame.time,
      frame.zone,
      frame.beatPulse,
      isSolarForge,
    );

    // 5. Particles
    frame.particles.render(ctx, frame.cameraX, groundY, frame.cameraYOffset);

    // 6. Player cube / thruster pod + neon trail (or holographic rewind ghost / ready-hold ring)
    if (frame.player.alive || frame.rewindMode === 'rewinding') {
      this.drawPlayer(
        ctx,
        frame.player,
        frame.cameraX,
        groundY,
        frame.cameraYOffset,
        frame.zone,
        frame.rewindMode,
        frame.holdRemaining,
        isFlight,
        isSolarForge,
        frame.time,
      );
    }

    ctx.restore();

    // 6b. Subtle cyber-VCR rewind scanline tint during fast scroll-back
    if (frame.rewindMode === 'rewinding') {
      this.drawRewindOverlay(ctx, width, height, frame.time);
    }

    // 7. Compact bottom-left debug performance overlay (always crisp, unaffected by camera shake)
    this.drawDebugOverlay(ctx, height, frame.fps, frame.frameTimeMs);
  }

  private drawSky(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    groundY: number,
    frame: RenderFrameInput,
  ): void {
    const grad = ctx.createLinearGradient(0, 0, 0, groundY);
    grad.addColorStop(0, frame.zone.skyTop);
    grad.addColorStop(1, frame.zone.skyBottom);
    ctx.fillStyle = grad;
    ctx.fillRect(-16, -16, w + 32, h + 32);

    // Deterministic distant stars
    ctx.fillStyle = 'rgba(220, 238, 255, 0.55)';
    const starParallax = frame.cameraX * 0.03;
    for (let i = 0; i < 48; i++) {
      const sx = (((i * 277.3 - starParallax) % (w + 40)) + (w + 40)) % (w + 40) - 20;
      const sy = ((i * 113.7) % (groundY * 0.72)) + 16;
      const twinkle = 0.45 + 0.55 * Math.sin(frame.time * 2.2 + i * 1.7);
      const r = i % 5 === 0 ? 1.8 : 1.1;
      ctx.globalAlpha = twinkle * 0.7;
      ctx.fillRect(sx, sy, r, r);
    }
    ctx.globalAlpha = 1;

    // Beat-reactive horizon glow
    const pulseRadius = Math.min(w, h) * (0.34 + frame.beatPulse * 0.06);
    const sunX = w * 0.52;
    const sunY = groundY - 24;
    const glow = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, pulseRadius);
    glow.addColorStop(0, frame.zone.horizonGlow);
    glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, groundY + 10);

    // Stylised segmented synthwave cyber-sun
    const discR = Math.min(w, h) * (0.12 + frame.beatPulse * 0.012);
    ctx.save();
    ctx.beginPath();
    ctx.arc(sunX, groundY - discR * 0.55, discR, Math.PI, Math.PI * 2);
    ctx.closePath();
    ctx.clip();

    const sunGrad = ctx.createLinearGradient(sunX, groundY - discR * 1.55, sunX, groundY);
    sunGrad.addColorStop(0, frame.zone.accent);
    sunGrad.addColorStop(1, frame.zone.accentSecondary);
    ctx.globalAlpha = 0.24 + frame.beatPulse * 0.1;
    ctx.fillStyle = sunGrad;
    ctx.fillRect(sunX - discR, groundY - discR * 1.6, discR * 2, discR * 1.6);

    // Horizontal cyber scan slices across sun
    ctx.globalAlpha = 1;
    ctx.fillStyle = frame.zone.skyBottom;
    for (let s = 0; s < 5; s++) {
      const sliceY = groundY - discR * 0.2 - s * (discR * 0.18);
      ctx.fillRect(sunX - discR, sliceY, discR * 2, 2 + s * 0.7);
    }
    ctx.restore();
  }

  private drawSolarForgeSky(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    groundY: number,
    frame: RenderFrameInput,
  ): void {
    const grad = ctx.createLinearGradient(0, 0, 0, groundY);
    grad.addColorStop(0, frame.zone.skyTop);
    grad.addColorStop(1, frame.zone.skyBottom);
    ctx.fillStyle = grad;
    ctx.fillRect(-16, -16, w + 32, h + 32);

    // Rising glowing forge embers drifting gently upward
    const emberParallax = frame.cameraX * 0.045;
    for (let i = 0; i < 42; i++) {
      const ex = (((i * 231.7 - emberParallax) % (w + 40)) + (w + 40)) % (w + 40) - 20;
      const rise = (frame.time * (16 + (i % 5) * 6) + i * 71.3) % (groundY * 0.86);
      const ey = groundY - rise - 10;
      const flicker = 0.4 + 0.6 * Math.sin(frame.time * 4.5 + i * 2.1);
      const sz = i % 4 === 0 ? 2.6 : 1.6;
      ctx.globalAlpha = flicker * 0.75;
      ctx.fillStyle = i % 3 === 0 ? '#ffd166' : i % 2 === 0 ? '#ff9f1c' : '#ff4d2e';
      ctx.fillRect(ex, ey, sz, sz);
    }
    ctx.globalAlpha = 1;

    // Intense molten horizon heat bloom
    const sunX = w * 0.56;
    const sunY = groundY - Math.min(w, h) * 0.24;
    const bloomR = Math.min(w, h) * (0.42 + frame.beatPulse * 0.07);
    const bloom = ctx.createRadialGradient(sunX, sunY, 12, sunX, sunY, bloomR);
    bloom.addColorStop(0, frame.zone.horizonGlow);
    bloom.addColorStop(0.55, 'rgba(255, 77, 46, 0.12)');
    bloom.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = bloom;
    ctx.fillRect(0, 0, w, groundY + 12);

    // Colossal Solar Forge Reactor Disc + counter-rotating industrial collector rings
    const discR = Math.min(w, h) * (0.14 + frame.beatPulse * 0.015);
    ctx.save();
    ctx.translate(sunX, sunY);

    // Outer dashed solar collector ring
    ctx.save();
    ctx.rotate(frame.time * 0.16);
    ctx.strokeStyle = 'rgba(255, 190, 11, 0.22)';
    ctx.lineWidth = 2;
    ctx.setLineDash([18, 12]);
    ctx.beginPath();
    ctx.arc(0, 0, discR * 1.42, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Inner counter-rotating containment ring
    ctx.save();
    ctx.rotate(-frame.time * 0.26);
    ctx.strokeStyle = 'rgba(255, 92, 46, 0.28)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([8, 16]);
    ctx.beginPath();
    ctx.arc(0, 0, discR * 1.18, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Blazing core disc
    ctx.beginPath();
    ctx.arc(0, 0, discR, 0, Math.PI * 2);
    ctx.clip();
    const coreGrad = ctx.createLinearGradient(0, -discR, 0, discR);
    coreGrad.addColorStop(0, '#fff1b8');
    coreGrad.addColorStop(0.45, frame.zone.accent);
    coreGrad.addColorStop(1, frame.zone.accentSecondary);
    ctx.globalAlpha = 0.28 + frame.beatPulse * 0.12;
    ctx.fillStyle = coreGrad;
    ctx.fillRect(-discR, -discR, discR * 2, discR * 2);

    // Industrial horizontal furnace louvers across the lower half
    ctx.globalAlpha = 0.85;
    ctx.fillStyle = frame.zone.skyBottom;
    for (let s = 0; s < 5; s++) {
      const ly = discR * 0.12 + s * (discR * 0.17);
      ctx.fillRect(-discR, ly, discR * 2, 2.2 + s * 0.6);
    }
    ctx.restore();
  }

  private drawSolarForgeSkyline(
    ctx: CanvasRenderingContext2D,
    w: number,
    groundY: number,
    cameraX: number,
    zone: ZoneTheme,
    beatPulse: number,
    time: number,
  ): void {
    // Far layer: heavy obsidian smelter domes & angled blast-furnace silhouettes
    const farSpan = 360;
    const farOffset = -((cameraX * 0.07) % farSpan);
    ctx.fillStyle = 'rgba(22, 10, 8, 0.78)';
    ctx.strokeStyle = zone.gridColor;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(farOffset - farSpan, groundY);
    for (let x = farOffset - farSpan; x <= w + farSpan * 2; x += farSpan) {
      ctx.lineTo(x + 48, groundY - 96);
      ctx.lineTo(x + 128, groundY - 96);
      ctx.lineTo(x + 165, groundY - 156);
      ctx.lineTo(x + 225, groundY - 156);
      ctx.lineTo(x + 260, groundY - 72);
      ctx.lineTo(x + farSpan, groundY);
    }
    ctx.closePath();
    ctx.fill();
    ctx.save();
    ctx.globalAlpha = 0.18 + beatPulse * 0.09;
    ctx.stroke();
    ctx.restore();

    // Mid-ground: obsidian forge stacks, gantry arms, and glowing vertical molten plasma vents
    const stackSpan = 168;
    const midOffset = -((cameraX * 0.17) % stackSpan);
    const baseIdx = Math.floor((cameraX * 0.17) / stackSpan);

    for (let i = -1; i <= Math.ceil(w / stackSpan) + 2; i++) {
      const sx = midOffset + i * stackSpan;
      const hash = Math.abs(Math.sin((baseIdx + i) * 19.313) * 43758.5453) % 1;
      const sw = 54 + Math.floor(hash * 44);
      const sh = 72 + Math.floor(((hash * 6.7) % 1) * 145);

      ctx.fillStyle = 'rgba(20, 8, 6, 0.9)';
      ctx.fillRect(sx, groundY - sh, sw, sh);

      // Stepped smelter cap & cantilever arm
      ctx.fillRect(sx + 8, groundY - sh - 12, sw - 16, 12);
      if (hash > 0.55) {
        ctx.fillRect(sx + sw, groundY - sh + 16, 26, 5);
      }

      // Vertical molten plasma vent slit pulsing to the beat
      ctx.save();
      const ventPulse = 0.25 + beatPulse * 0.22 + 0.08 * Math.sin(time * 3 + i);
      ctx.globalAlpha = ventPulse;
      ctx.fillStyle = (baseIdx + i) % 2 === 0 ? zone.accent : zone.accentSecondary;
      ctx.fillRect(sx + sw * 0.5 - 2, groundY - sh + 18, 4, Math.max(18, sh - 34));
      ctx.fillRect(sx + 6, groundY - sh + 6, sw - 12, 2);
      ctx.restore();
    }
  }

  private drawParallaxSkyline(
    ctx: CanvasRenderingContext2D,
    w: number,
    groundY: number,
    cameraX: number,
    zone: ZoneTheme,
    beatPulse: number,
  ): void {
    // Far geometric mountain/pyramid silhouettes
    const farSpan = 320;
    const farOffset = -((cameraX * 0.08) % farSpan);
    ctx.fillStyle = 'rgba(10, 14, 34, 0.72)';
    ctx.strokeStyle = zone.gridColor;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(farOffset - farSpan, groundY);
    for (let x = farOffset - farSpan; x <= w + farSpan * 2; x += farSpan) {
      ctx.lineTo(x + farSpan * 0.5, groundY - 135);
      ctx.lineTo(x + farSpan, groundY);
    }
    ctx.closePath();
    ctx.fill();
    ctx.save();
    ctx.globalAlpha = 0.16 + beatPulse * 0.1;
    ctx.stroke();
    ctx.restore();

    // Mid-ground cyber towers with sparse lit accent bars
    const towerSpan = 140;
    const midOffset = -((cameraX * 0.18) % towerSpan);
    const baseIdx = Math.floor((cameraX * 0.18) / towerSpan);

    for (let i = -1; i <= Math.ceil(w / towerSpan) + 2; i++) {
      const tx = midOffset + i * towerSpan;
      const hash = Math.abs(Math.sin((baseIdx + i) * 12.9898) * 43758.5453) % 1;
      const tw = 48 + Math.floor(hash * 46);
      const th = 58 + Math.floor(((hash * 7.3) % 1) * 130);

      ctx.fillStyle = 'rgba(9, 13, 30, 0.85)';
      ctx.fillRect(tx, groundY - th, tw, th);

      // Subtle glowing vertical trim on alternating towers
      ctx.save();
      ctx.globalAlpha = 0.24 + beatPulse * 0.14;
      ctx.fillStyle = (baseIdx + i) % 3 === 0 ? zone.accentSecondary : zone.accent;
      ctx.fillRect(tx, groundY - th, 2, th);
      if (hash > 0.45) {
        ctx.fillRect(tx + 10, groundY - th + 14, tw - 20, 2);
      }
      if (hash > 0.72) {
        ctx.fillRect(tx + 10, groundY - th + 32, (tw - 20) * 0.65, 2);
      }
      ctx.restore();
    }
  }

  private drawGround(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    groundY: number,
    cameraX: number,
    zone: ZoneTheme,
    beatPulse: number,
    isSolarForge = false,
    lethalBounds = false,
  ): void {
    const floorH = h - groundY + 24;
    const floorGrad = ctx.createLinearGradient(0, groundY, 0, h);
    if (isSolarForge) {
      floorGrad.addColorStop(0, lethalBounds ? '#341009' : '#220e09');
      floorGrad.addColorStop(1, '#090302');
    } else {
      floorGrad.addColorStop(0, '#0c1228');
      floorGrad.addColorStop(1, '#04060f');
    }
    ctx.fillStyle = floorGrad;
    ctx.fillRect(-16, groundY, w + 32, floorH);

    // Perspective horizontal grid lines
    ctx.save();
    ctx.strokeStyle = zone.gridColor;
    ctx.lineWidth = 1;
    for (let i = 1; i <= 6; i++) {
      const t = i / 6;
      const y = groundY + Math.pow(t, 1.55) * (h - groundY);
      ctx.globalAlpha = 0.14 + t * 0.18 + beatPulse * 0.08;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    // Scrolling vertical/angled grid lines locked to cameraX
    const cell = 64;
    const offset = -((cameraX % cell) + cell) % cell;
    for (let x = offset - cell * 2; x <= w + cell * 2; x += cell) {
      const norm = (x - w * 0.5) / (w * 0.5);
      const bottomX = x + norm * 160;
      ctx.globalAlpha = 0.15 + beatPulse * 0.08;
      ctx.beginPath();
      ctx.moveTo(x, groundY);
      ctx.lineTo(bottomX, h + 16);
      ctx.stroke();
    }

    // Crisp glowing neon ground horizon line (molten crimson-orange hazard teeth when floor is lethal)
    if (lethalBounds) {
      const toothW = 22;
      const toothH = 8;
      const toothOff = -((cameraX % toothW) + toothW) % toothW;
      ctx.globalAlpha = 0.92;
      ctx.fillStyle = '#2d0905';
      ctx.strokeStyle = '#ff3b1f';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      for (let tx = toothOff - toothW; tx <= w + toothW; tx += toothW) {
        ctx.moveTo(tx, groundY);
        ctx.lineTo(tx + toothW * 0.5, groundY - toothH);
        ctx.lineTo(tx + toothW, groundY);
      }
      ctx.fill();
      ctx.stroke();

      ctx.globalAlpha = 1;
      ctx.shadowColor = '#ff3b1f';
      ctx.shadowBlur = 14 + beatPulse * 10;
      ctx.strokeStyle = '#ff4d2e';
      ctx.lineWidth = 3;
    } else {
      ctx.globalAlpha = 1;
      ctx.shadowColor = zone.accent;
      ctx.shadowBlur = 12 + beatPulse * 10;
      ctx.strokeStyle = zone.accent;
      ctx.lineWidth = 2.5;
    }
    ctx.beginPath();
    ctx.moveTo(-16, groundY);
    ctx.lineTo(w + 16, groundY);
    ctx.stroke();
    ctx.restore();
  }

  private drawFlightCeiling(
    ctx: CanvasRenderingContext2D,
    w: number,
    groundY: number,
    ceilingHeightPx: number,
    cameraX: number,
    cameraYOffset: number,
    zone: ZoneTheme,
    beatPulse: number,
    lethalBounds = false,
  ): void {
    const ceilScreenY = groundY - (ceilingHeightPx - cameraYOffset);
    const beamH = 26;
    ctx.save();

    // Heavy obsidian-copper overhead girder above the flight corridor
    const girderGrad = ctx.createLinearGradient(0, ceilScreenY - beamH, 0, ceilScreenY);
    girderGrad.addColorStop(0, 'rgba(18, 7, 5, 0.92)');
    girderGrad.addColorStop(1, lethalBounds ? '#341009' : '#2a110a');
    ctx.fillStyle = girderGrad;
    ctx.fillRect(-16, ceilScreenY - beamH, w + 32, beamH);

    // Repeating riveted industrial support ribs scrolling with cameraX
    const ribSpan = 88;
    const offset = -((cameraX % ribSpan) + ribSpan) % ribSpan;
    ctx.fillStyle = lethalBounds ? 'rgba(255, 77, 46, 0.28)' : 'rgba(255, 159, 28, 0.2)';
    for (let x = offset - ribSpan; x <= w + ribSpan; x += ribSpan) {
      ctx.fillRect(x, ceilScreenY - beamH + 4, 14, beamH - 8);
    }

    // Downward molten plasma hazard teeth when ceiling is lethal
    if (lethalBounds) {
      const toothW = 22;
      const toothH = 8;
      const toothOff = -((cameraX % toothW) + toothW) % toothW;
      ctx.fillStyle = '#2d0905';
      ctx.strokeStyle = '#ff3b1f';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      for (let tx = toothOff - toothW; tx <= w + toothW; tx += toothW) {
        ctx.moveTo(tx, ceilScreenY);
        ctx.lineTo(tx + toothW * 0.5, ceilScreenY + toothH);
        ctx.lineTo(tx + toothW, ceilScreenY);
      }
      ctx.fill();
      ctx.stroke();

      ctx.shadowColor = '#ff3b1f';
      ctx.shadowBlur = 14 + beatPulse * 10;
      ctx.strokeStyle = '#ff4d2e';
      ctx.lineWidth = 3;
    } else {
      ctx.shadowColor = zone.accent;
      ctx.shadowBlur = 10 + beatPulse * 8;
      ctx.strokeStyle = zone.accent;
      ctx.lineWidth = 2.5;
    }
    ctx.beginPath();
    ctx.moveTo(-16, ceilScreenY);
    ctx.lineTo(w + 16, ceilScreenY);
    ctx.stroke();
    ctx.restore();
  }

  private drawCheckpoints(
    ctx: CanvasRenderingContext2D,
    checkpoints: Checkpoint[],
    cameraX: number,
    groundY: number,
    cameraYOffset: number,
    time: number,
  ): void {
    const viewRight = cameraX + this.width + 120;
    const viewLeft = cameraX - 120;

    for (const cp of checkpoints) {
      if (cp.x < viewLeft || cp.x > viewRight) continue;
      const sx = cp.x - cameraX;
      const baseY = groundY + cameraYOffset;
      const beamH = 260;
      const color = cp.activated ? '#00f5a0' : '#00f0ff';

      ctx.save();

      // Translucent vertical energy curtain
      const beamGrad = ctx.createLinearGradient(sx, baseY, sx, baseY - beamH);
      beamGrad.addColorStop(0, cp.activated ? 'rgba(0, 245, 160, 0.36)' : 'rgba(0, 240, 255, 0.25)');
      beamGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = beamGrad;
      ctx.fillRect(sx - 18, baseY - beamH, 36, beamH);

      // Central holographic laser spine
      ctx.strokeStyle = color;
      ctx.lineWidth = cp.activated ? 3 : 2;
      ctx.shadowColor = color;
      ctx.shadowBlur = 14;
      ctx.beginPath();
      ctx.moveTo(sx, baseY);
      ctx.lineTo(sx, baseY - beamH + 20);
      ctx.stroke();

      // Base emitter pedestal
      ctx.fillStyle = '#101830';
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.fillRect(sx - 20, baseY - 10, 40, 10);
      ctx.strokeRect(sx - 20, baseY - 10, 40, 10);

      // Floating diamond beacon
      const floatY = baseY - 145 + Math.sin(time * 4 + cp.index) * 6;
      ctx.translate(sx, floatY);
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = cp.activated ? '#00f5a0' : '#0c1a36';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.fillRect(-12, -12, 24, 24);
      ctx.strokeRect(-12, -12, 24, 24);
      ctx.restore();

      // Readable checkpoint label pill above diamond
      ctx.save();
      ctx.font = '700 12px Satoshi, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const labelY = baseY - 182;
      ctx.fillStyle = 'rgba(7, 11, 26, 0.85)';
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(sx - 28, labelY - 11, 56, 22, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = cp.activated ? '#00f5a0' : '#e8f4ff';
      ctx.fillText(cp.label, sx, labelY + 0.5);
      ctx.restore();
    }
  }

  private drawFinishPortal(
    ctx: CanvasRenderingContext2D,
    finishX: number,
    cameraX: number,
    groundY: number,
    cameraYOffset: number,
    time: number,
    ceilingHeightPx?: number,
  ): void {
    const sx = finishX - cameraX;
    if (sx < -180 || sx > this.width + 180) return;
    const baseY = groundY + cameraYOffset;
    const portalH = ceilingHeightPx ? ceilingHeightPx - 8 : 280;

    ctx.save();
    // Swirling portal aura
    const grad = ctx.createRadialGradient(sx, baseY - portalH * 0.5, 10, sx, baseY - portalH * 0.5, 110);
    grad.addColorStop(0, 'rgba(0, 245, 160, 0.55)');
    grad.addColorStop(0.5, 'rgba(0, 240, 255, 0.22)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(sx - 120, baseY - portalH - 30, 240, portalH + 40);

    // Tall neon portal ellipse
    ctx.strokeStyle = '#00f5a0';
    ctx.lineWidth = 5;
    ctx.shadowColor = '#00f5a0';
    ctx.shadowBlur = 20;
    ctx.beginPath();
    ctx.ellipse(sx, baseY - portalH * 0.48, 28 + Math.sin(time * 6) * 3, portalH * 0.48, 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(sx, baseY - portalH * 0.48, 16, portalH * 0.4, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Finish badge
    ctx.font = '800 13px "Cabinet Grotesk", Satoshi, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#00f5a0';
    ctx.fillText('FINISH PORTAL', sx, baseY - portalH - 12);
    ctx.restore();
  }

  private drawObstacles(
    ctx: CanvasRenderingContext2D,
    obstacles: Obstacle[],
    cameraX: number,
    groundY: number,
    cameraYOffset: number,
    time: number,
    zone: ZoneTheme,
    beatPulse: number,
    isSolarForge = false,
  ): void {
    const viewLeft = cameraX - 100;
    const viewRight = cameraX + this.width + 100;

    for (const obs of obstacles) {
      if (obs.x + obs.w < viewLeft) continue;
      if (obs.x > viewRight) break; // obstacles are sorted by X!

      const sx = obs.x - cameraX;
      const bottomY = groundY - (obs.y - cameraYOffset);
      const topY = bottomY - obs.h;

      switch (obs.type) {
        case 'spike':
          this.drawSpike(ctx, sx, topY, obs.w, obs.h, false, beatPulse, isSolarForge);
          break;
        case 'ceiling_spike':
          this.drawSpike(ctx, sx, topY, obs.w, obs.h, true, beatPulse, isSolarForge);
          break;
        case 'block':
          if (isSolarForge) {
            this.drawSolarForgePillar(ctx, sx, topY, obs.w, obs.h, zone, beatPulse);
          } else {
            this.drawBlock(ctx, sx, topY, obs.w, obs.h, zone);
          }
          break;
        case 'pad':
          this.drawPad(ctx, sx, topY, obs.w, obs.h, time, Boolean(obs.triggered));
          break;
        case 'orb':
          this.drawOrb(ctx, sx + obs.w * 0.5, topY + obs.h * 0.5, obs.w * 0.5, time, Boolean(obs.triggered));
          break;
        case 'saw':
          this.drawSaw(ctx, sx + obs.w * 0.5, topY + obs.h * 0.5, obs.w * 0.5, time);
          break;
      }
    }
  }

  private drawSpike(
    ctx: CanvasRenderingContext2D,
    x: number,
    topY: number,
    w: number,
    h: number,
    inverted: boolean,
    beatPulse: number,
    isSolarForge = false,
  ): void {
    ctx.save();
    ctx.beginPath();
    if (!inverted) {
      ctx.moveTo(x + 2, topY + h);
      ctx.lineTo(x + w * 0.5, topY + 2);
      ctx.lineTo(x + w - 2, topY + h);
    } else {
      ctx.moveTo(x + 2, topY);
      ctx.lineTo(x + w * 0.5, topY + h - 2);
      ctx.lineTo(x + w - 2, topY);
    }
    ctx.closePath();

    // Dark obsidian core + hot neon outline for unmistakable danger readability
    const strokeCol = isSolarForge ? '#ff4d2e' : '#ff2d78';
    ctx.fillStyle = isSolarForge ? '#240b06' : '#18081a';
    ctx.fill();
    ctx.shadowColor = strokeCol;
    ctx.shadowBlur = 8 + beatPulse * 6;
    ctx.strokeStyle = strokeCol;
    ctx.lineWidth = 2.2;
    ctx.stroke();

    // Inner bright triangle accent
    ctx.shadowBlur = 0;
    ctx.beginPath();
    if (!inverted) {
      ctx.moveTo(x + w * 0.3, topY + h - 6);
      ctx.lineTo(x + w * 0.5, topY + h * 0.38);
      ctx.lineTo(x + w * 0.7, topY + h - 6);
    } else {
      ctx.moveTo(x + w * 0.3, topY + 6);
      ctx.lineTo(x + w * 0.5, topY + h * 0.62);
      ctx.lineTo(x + w * 0.7, topY + 6);
    }
    ctx.closePath();
    ctx.fillStyle = isSolarForge ? 'rgba(255, 159, 28, 0.55)' : 'rgba(255, 75, 145, 0.55)';
    ctx.fill();
    ctx.restore();
  }

  private drawSolarForgePillar(
    ctx: CanvasRenderingContext2D,
    x: number,
    topY: number,
    w: number,
    h: number,
    zone: ZoneTheme,
    beatPulse: number,
  ): void {
    ctx.save();
    // Heavy obsidian-bronze industrial forge pillar
    const bodyGrad = ctx.createLinearGradient(x, topY, x + w, topY);
    bodyGrad.addColorStop(0, '#2c130b');
    bodyGrad.addColorStop(0.5, '#190a07');
    bodyGrad.addColorStop(1, '#26100a');
    ctx.fillStyle = bodyGrad;
    ctx.fillRect(x, topY, w, h);

    // Subtle clipped diagonal industrial forge ribs inside pillar
    ctx.save();
    ctx.beginPath();
    ctx.rect(x + 4, topY + 4, Math.max(0, w - 8), Math.max(0, h - 8));
    ctx.clip();
    ctx.strokeStyle = 'rgba(255, 159, 28, 0.16)';
    ctx.lineWidth = 4;
    for (let d = -h; d < w + h; d += 24) {
      ctx.beginPath();
      ctx.moveTo(x + d, topY);
      ctx.lineTo(x + d - 28, topY + h);
      ctx.stroke();
    }
    ctx.restore();

    // Glowing vertical plasma channel down centre of tall pillars
    if (w >= 40 && h >= 44) {
      ctx.fillStyle = 'rgba(255, 92, 46, 0.28)';
      ctx.fillRect(x + w * 0.5 - 3, topY + 10, 6, h - 20);
    }

    // Molten copper/ember perimeter outline signalling lethal forge barrier
    ctx.shadowColor = zone.accentSecondary;
    ctx.shadowBlur = 8 + beatPulse * 6;
    ctx.strokeStyle = zone.accentSecondary;
    ctx.lineWidth = 2.2;
    ctx.strokeRect(x + 1, topY + 1, w - 2, h - 2);

    // Bright solar-gold end caps on top & bottom lips for crisp gap readability
    ctx.shadowColor = zone.accent;
    ctx.shadowBlur = 8;
    ctx.fillStyle = zone.accent;
    ctx.fillRect(x, topY, w, 4);
    ctx.fillRect(x, topY + h - 4, w, 4);
    ctx.restore();
  }

  private drawBlock(
    ctx: CanvasRenderingContext2D,
    x: number,
    topY: number,
    w: number,
    h: number,
    zone: ZoneTheme,
  ): void {
    ctx.save();
    // Main cyber metallic block body
    const bodyGrad = ctx.createLinearGradient(x, topY, x, topY + h);
    bodyGrad.addColorStop(0, '#162140');
    bodyGrad.addColorStop(1, '#0b1024');
    ctx.fillStyle = bodyGrad;
    ctx.fillRect(x, topY, w, h);

    // Inner geometric tile grid
    ctx.strokeStyle = 'rgba(0, 240, 255, 0.22)';
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 1, topY + 1, w - 2, h - 2);

    const tile = 44;
    for (let tx = x + tile; tx < x + w - 2; tx += tile) {
      ctx.beginPath();
      ctx.moveTo(tx, topY + 4);
      ctx.lineTo(tx, topY + h - 4);
      ctx.stroke();
    }

    // Subtle inner circuit squares per tile
    ctx.strokeStyle = 'rgba(140, 215, 255, 0.14)';
    for (let tx = x; tx < x + w - 4; tx += tile) {
      const cellW = Math.min(tile, x + w - tx);
      ctx.strokeRect(tx + 8, topY + 9, Math.max(4, cellW - 16), Math.max(4, h - 18));
    }

    // Bright SAFE LANDING top surface neon strip
    ctx.shadowColor = zone.accent;
    ctx.shadowBlur = 10;
    ctx.fillStyle = zone.accent;
    ctx.fillRect(x, topY, w, 4);
    ctx.restore();
  }

  private drawPad(
    ctx: CanvasRenderingContext2D,
    x: number,
    topY: number,
    w: number,
    h: number,
    time: number,
    triggered: boolean,
  ): void {
    const color = triggered ? '#ffffff' : '#c8ff2e';
    ctx.save();
    ctx.shadowColor = '#c8ff2e';
    ctx.shadowBlur = 14;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(x + 3, topY + 4, w - 6, h - 4, [8, 8, 2, 2]);
    ctx.fill();

    // Animated rising chevron above pad
    const bob = (time * 32) % 14;
    ctx.strokeStyle = '#c8ff2e';
    ctx.lineWidth = 2;
    ctx.globalAlpha = 1 - bob / 14;
    ctx.beginPath();
    ctx.moveTo(x + w * 0.28, topY - 4 - bob);
    ctx.lineTo(x + w * 0.5, topY - 12 - bob);
    ctx.lineTo(x + w * 0.72, topY - 4 - bob);
    ctx.stroke();
    ctx.restore();
  }

  private drawOrb(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    r: number,
    time: number,
    triggered: boolean,
  ): void {
    const pulse = 1 + Math.sin(time * 8) * 0.1;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.globalAlpha = triggered ? 0.35 : 1;

    // Outer rotating dashed ring
    ctx.save();
    ctx.rotate(time * 3.5);
    ctx.strokeStyle = '#ffbe3b';
    ctx.shadowColor = '#ffbe3b';
    ctx.shadowBlur = 14;
    ctx.lineWidth = 3;
    ctx.setLineDash([10, 6]);
    ctx.beginPath();
    ctx.arc(0, 0, r * pulse, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Inner bright core
    ctx.fillStyle = '#fff3b0';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private drawSaw(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    r: number,
    time: number,
  ): void {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-time * 7.5);

    const teeth = 12;
    ctx.beginPath();
    for (let i = 0; i < teeth * 2; i++) {
      const angle = (Math.PI * i) / teeth;
      const rad = i % 2 === 0 ? r : r * 0.7;
      const px = Math.cos(angle) * rad;
      const py = Math.sin(angle) * rad;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();

    ctx.fillStyle = '#1b0b20';
    ctx.fill();
    ctx.shadowColor = '#ff2d78';
    ctx.shadowBlur = 12;
    ctx.strokeStyle = '#ff2d78';
    ctx.lineWidth = 2.2;
    ctx.stroke();

    // Spinning hub core
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#ff2d78';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.28, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#0a0714';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.12, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private drawPlayer(
    ctx: CanvasRenderingContext2D,
    player: PlayerState,
    cameraX: number,
    groundY: number,
    cameraYOffset: number,
    zone: ZoneTheme,
    rewindMode: 'none' | 'rewinding' | 'hold',
    holdRemaining: number,
    isFlight = false,
    isSolarForge = false,
    time = 0,
  ): void {
    const half = player.size * 0.5;
    const isRewinding = rewindMode === 'rewinding';

    // 1. Smooth glowing motion trail (or fast rewind streaks)
    if (isRewinding) {
      const cx = player.x - cameraX + half;
      const cy = groundY - (player.y - cameraYOffset) - half;
      ctx.save();
      for (let i = 1; i <= 6; i++) {
        ctx.globalAlpha = (1 - i / 7) * 0.32;
        ctx.fillStyle = i % 2 === 0 ? '#ff2d78' : zone.accent;
        const sz = player.size * (1 - i * 0.08);
        ctx.fillRect(cx + i * 18 - sz * 0.5, cy - sz * 0.5, sz, sz);
      }
      ctx.restore();
    } else if (player.trail.length > 1) {
      ctx.save();
      for (let i = 0; i < player.trail.length; i++) {
        const pt = player.trail[i];
        const ratio = i / player.trail.length;
        const tx = pt.x - cameraX + half;
        const ty = groundY - (pt.y - cameraYOffset) - half;
        const sz = player.size * (0.3 + ratio * (isFlight ? 0.38 : 0.5));
        ctx.globalAlpha = ratio * 0.24;
        ctx.fillStyle = zone.accent;
        ctx.fillRect(tx - sz * 0.5, ty - sz * 0.5, sz, sz);
      }
      ctx.restore();
    }

    // 2. Main Cyber Cube (+ under-mounted thruster & booster flame in flight mode)
    const cx = player.x - cameraX + half;
    const cy = groundY - (player.y - cameraYOffset) - half;

    // Shrinking ready ring while holding 1 second at checkpoint / start
    if (rewindMode === 'hold' && holdRemaining > 0) {
      ctx.save();
      const progress = Math.max(0, Math.min(1, holdRemaining));
      const ringRadius = half + 10 + progress * 26;
      ctx.strokeStyle = '#00f5a0';
      ctx.shadowColor = '#00f5a0';
      ctx.shadowBlur = 12;
      ctx.lineWidth = 2.5;
      ctx.globalAlpha = 0.85;
      ctx.beginPath();
      ctx.arc(cx, cy, ringRadius, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - progress));
      ctx.stroke();
      ctx.restore();
    }

    ctx.save();
    ctx.translate(cx, cy);
    if (isRewinding) {
      ctx.globalAlpha = 0.78;
    }

    // Subtle squash & stretch on landing (runner mode)
    const sx = isFlight ? 1 : 1 + player.squash * 0.16;
    const sy = isFlight ? 1 : 1 - player.squash * 0.16;
    ctx.scale(sx, sy);
    ctx.rotate(player.rotation);

    // 2a. Flight-mode underside booster flame & compact thruster bell (fires directly underneath!)
    if (isFlight && !isRewinding) {
      const power = Math.max(0, Math.min(1, player.thrusterPower));
      if (power > 0.03) {
        const flicker = 0.82 + 0.32 * Math.sin(time * 58) + 0.16 * Math.cos(time * 93);
        const flameLen = (16 + power * 24) * flicker;
        const flameW = 9 + power * 5;
        const nozzleY = half + 4;

        ctx.save();
        // Outer solar-orange flame cone pointing straight down beneath the booster
        ctx.shadowColor = '#ff9f1c';
        ctx.shadowBlur = 18 * power;
        ctx.fillStyle = '#ff5722';
        ctx.globalAlpha = 0.9 * power;
        ctx.beginPath();
        ctx.moveTo(-flameW, nozzleY);
        ctx.lineTo(0, nozzleY + flameLen);
        ctx.lineTo(flameW, nozzleY);
        ctx.closePath();
        ctx.fill();

        // Mid golden plasma jet
        ctx.fillStyle = '#ffd166';
        ctx.beginPath();
        ctx.moveTo(-flameW * 0.65, nozzleY);
        ctx.lineTo(0, nozzleY + flameLen * 0.74);
        ctx.lineTo(flameW * 0.65, nozzleY);
        ctx.closePath();
        ctx.fill();

        // White-hot inner core
        ctx.shadowBlur = 0;
        ctx.fillStyle = '#fff9db';
        ctx.beginPath();
        ctx.moveTo(-flameW * 0.32, nozzleY);
        ctx.lineTo(0, nozzleY + flameLen * 0.44);
        ctx.lineTo(flameW * 0.32, nozzleY);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      // Sleek underside booster nozzle + rear aero fin mounted to the cyber cube
      ctx.save();
      ctx.fillStyle = '#3b1c12';
      ctx.strokeStyle = isSolarForge ? '#ff9f1c' : '#00f0ff';
      ctx.lineWidth = 1.6;

      // Underside thruster bell
      ctx.beginPath();
      ctx.moveTo(-8, half - 1);
      ctx.lineTo(-11, half + 5);
      ctx.lineTo(11, half + 5);
      ctx.lineTo(8, half - 1);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Compact rear aero stabiliser fin
      ctx.beginPath();
      ctx.moveTo(-half + 1, -7);
      ctx.lineTo(-half - 9, -2);
      ctx.lineTo(-half - 6, 8);
      ctx.lineTo(-half + 1, 7);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Outer neon cube frame (warm solar-gold trim in Solar Forge, iconic cyan in Neon Circuit)
    const primaryCol = isRewinding ? '#ff2d78' : isSolarForge ? '#ffd166' : '#00f0ff';
    const secondaryCol = isRewinding ? '#00f0ff' : isSolarForge ? '#ff6b1a' : '#2563eb';
    ctx.shadowColor = primaryCol;
    ctx.shadowBlur = isRewinding ? 20 : 16;
    const cubeGrad = ctx.createLinearGradient(-half, -half, half, half);
    cubeGrad.addColorStop(0, primaryCol);
    cubeGrad.addColorStop(1, secondaryCol);
    ctx.fillStyle = cubeGrad;
    ctx.beginPath();
    ctx.roundRect(-half, -half, player.size, player.size, 6);
    ctx.fill();

    // Inner dark cyber core
    ctx.shadowBlur = 0;
    ctx.fillStyle = isSolarForge ? '#1c0c08' : '#071124';
    ctx.beginPath();
    ctx.roundRect(-half + 5, -half + 5, player.size - 10, player.size - 10, 3);
    ctx.fill();

    // Glowing geometric visor eyes + core emblem (gives the cube personality!)
    ctx.fillStyle = isRewinding ? '#ff2d78' : isSolarForge ? '#fff3b0' : '#00f5a0';
    ctx.fillRect(-half + 9, -half + 11, 8, 8);
    ctx.fillRect(half - 17, -half + 11, 8, 8);
    ctx.fillStyle = isSolarForge ? '#ff9f1c' : '#00f0ff';
    ctx.fillRect(-half + 10, half - 14, player.size - 20, 4);

    // Respawn hologram flash outline
    if (player.respawnFlash > 0) {
      ctx.strokeStyle = `rgba(255, 255, 255, ${player.respawnFlash})`;
      ctx.lineWidth = 3;
      ctx.strokeRect(-half - 2, -half - 2, player.size + 4, player.size + 4);
    }

    ctx.restore();
  }

  private drawRewindOverlay(ctx: CanvasRenderingContext2D, w: number, h: number, time: number): void {
    ctx.save();
    // Subtle magenta/cyan rewind tint + animated horizontal scanlines
    ctx.fillStyle = 'rgba(255, 45, 120, 0.05)';
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = 'rgba(0, 240, 255, 0.07)';
    const offset = Math.floor((time * 240) % 12);
    for (let y = offset; y < h; y += 12) {
      ctx.fillRect(0, y, w, 2);
    }

    // Crisp << REWIND cyber badge in bottom-right corner
    const badgeW = 128;
    const badgeH = 28;
    const bx = w - badgeW - 14;
    const by = h - badgeH - 12;
    ctx.fillStyle = 'rgba(10, 12, 28, 0.84)';
    ctx.strokeStyle = '#ff2d78';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(bx, by, badgeW, badgeH, 6);
    ctx.fill();
    ctx.stroke();

    ctx.font = '700 13px "Cabinet Grotesk", Satoshi, sans-serif';
    ctx.fillStyle = '#ff6b9e';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('« REWINDING', bx + badgeW * 0.5, by + badgeH * 0.5 + 0.5);
    ctx.restore();
  }

  private drawDebugOverlay(ctx: CanvasRenderingContext2D, h: number, fps: number, frameTimeMs: number): void {
    ctx.save();
    const boxW = 158;
    const boxH = 24;
    const x = 10;
    const y = h - boxH - 10;
    ctx.fillStyle = 'rgba(6, 9, 22, 0.72)';
    ctx.strokeStyle = 'rgba(120, 210, 255, 0.2)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(x, y, boxW, boxH, 5);
    ctx.fill();
    ctx.stroke();

    ctx.font = '600 12px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillStyle = fps > 0 && fps < 30 ? '#ff4466' : '#00f5a0';
    ctx.textBaseline = 'middle';
    const fpsLabel = fps > 0 ? fps.toFixed(0) : '60';
    ctx.fillText(`FPS:${fpsLabel} · ${frameTimeMs.toFixed(1)}ms`, x + 8, y + boxH * 0.5 + 0.5);
    ctx.restore();
  }
}
