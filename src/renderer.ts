import { getClimbSolidSegments } from './climbMotion';
import { getFlightSolidRects } from './flightMotion';
import type {
  Checkpoint,
  GravityBoundary,
  GravityZone,
  LevelDefinition,
  LifeShard,
  ModeSegment,
  NoBoosterZone,
  Obstacle,
  PlayerState,
  RouteMarker,
  WarpPortal,
  WorldTheme,
  ZoneTheme,
} from './types';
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
  /** 0 when inactive; 0..1 during the end-of-level Finish Portal warp celebration */
  finishProgress: number;
  /** Optional viewport camera roll angle in radians (e.g. Level 10 rocking tides) */
  cameraTiltRad?: number;
  /** True when player is inside an EMP no-booster dead zone */
  empActive?: boolean;
  /** -1 when inactive; 0..1 during Level 10's 5-second supernova-to-black-hole opening cinematic */
  introProgress?: number;
  /** Active runner speed multiplier (0.68 slow, 1.0 normal, 1.45 fast) */
  speedMultiplier?: number;
  /** Level 11 chasing black hole lead fraction (1.0 safe -> 0.0 swallowed) */
  blackHoleLead?: number;
  /** Active visual afterburner surge timer (> 0 right after grabbing an escape speed boost) */
  boostSurge?: number;
  /** 0..1 progress while the player is being pulled into and spaghettified by the black hole (0 when inactive) */
  blackHoleSwallowProgress?: number;
  /** Active vertical teleport laser beams fired by Cyber Spider mode (Level 13) */
  spiderBeams?: Array<{ x: number; y1: number; y2: number; life: number; maxLife: number; color: string }>;
}

export class GameRenderer {
  private readonly ctx: CanvasRenderingContext2D;
  private width = 1280;
  private height = 720;
  private cssWidth = 1280;
  private cssHeight = 720;
  private viewScale = 1;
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
    if (level.mode === 'flight' || Boolean(level.flightConfig)) {
      const ceilingH = level.flightConfig?.ceilingHeightPx ?? 484;
      const topClearance = Math.max(106, Math.ceil(110 / this.viewScale)); // cleanly clears top HUD bar + centred fuel tank row at all zoom levels
      const slack = this.height - topClearance - ceilingH;
      if (slack >= 48) {
        // Centre the tall flight corridor comfortably below the HUD with glowing floor below
        const bottomMargin = Math.max(48, Math.round(slack * 0.52));
        return Math.round(this.height - bottomMargin);
      }
      return Math.round(topClearance + ceilingH);
    }
    return this.groundScreenY;
  }

  resize(): void {
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    const parent = this.canvas.parentElement;
    const rect = parent ? parent.getBoundingClientRect() : null;
    const vv = window.visualViewport;
    const rawW = rect && rect.width > 0 ? rect.width : (vv ? vv.width : window.innerWidth);
    const rawH = rect && rect.height > 0 ? rect.height : (vv ? vv.height : window.innerHeight);
    this.cssWidth = Math.max(320, Math.round(rawW));
    this.cssHeight = Math.max(240, Math.round(rawH));
    // Keep enough virtual height so flight corridors (484 px) + fixed CSS HUD (~110 px) + floor
    // always fit cleanly beneath the top HUD even on short laptop viewports or zoomed browsers.
    this.viewScale = this.cssHeight < 680 ? Math.max(0.48, (this.cssHeight - 110) / 540) : 1;
    this.width = this.cssWidth / this.viewScale;
    this.height = this.cssHeight / this.viewScale;
    this.canvas.width = Math.round(this.cssWidth * this.dpr);
    this.canvas.height = Math.round(this.cssHeight * this.dpr);
    this.canvas.style.width = '100%';
    this.canvas.style.height = '100%';
    const scale = this.dpr * this.viewScale;
    this.ctx.setTransform(scale, 0, 0, scale, 0, 0);
  }

  render(frame: RenderFrameInput): void {
    const ctx = this.ctx;
    const scale = this.dpr * this.viewScale;
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    if (frame.level.mode === 'climb') {
      this.renderClimbScene(frame);
      return;
    }
    const { width, height } = this;
    const groundY = this.getGroundYForLevel(frame.level);
    const worldTheme: WorldTheme = frame.level.worldTheme ?? 'neon-circuit';
    const isSolarForge = worldTheme === 'solar-forge';
    const isCryoSpire = worldTheme === 'cryo-spire';
    const isVoidPrism = worldTheme === 'void-prism';
    const isFluxCorridor = worldTheme === 'flux-corridor';
    const isTriad = worldTheme === 'triad-overdrive';
    const isOrbMatrix = worldTheme === 'orb-matrix';
    const isEventHorizon = worldTheme === 'event-horizon';
    const isRiftVelocity = worldTheme === 'rift-velocity';
    const isGravitySlam = worldTheme === 'gravity-slam';
    const isArachnidPhase = worldTheme === 'arachnid-phase';
    const introProgress = frame.introProgress ?? -1;
    const isIntro = introProgress >= 0 && introProgress < 1;
    const activeModeSeg = (() => {
      const segs = frame.level.modeSegments;
      if (!segs || segs.length === 0) return null;
      let active = segs[0];
      for (const s of segs) {
        if (frame.player.x >= s.startX) active = s;
      }
      return active;
    })();
    const isSpider = activeModeSeg ? activeModeSeg.mode === 'spider' : frame.level.mode === 'spider';
    const isFlight = activeModeSeg ? activeModeSeg.mode === 'flight' : frame.level.mode === 'flight';
    const firstFlightSeg = frame.level.modeSegments?.find((s) => s.mode === 'flight') ?? null;
    const hasSpiderCorridor = isSpider || Boolean(frame.level.modeSegments?.some((s) => s.mode === 'spider'));
    const hasFlightCorridor = isFlight || Boolean(firstFlightSeg);
    const activeFlightCtrl = activeModeSeg?.flightControlMode ?? frame.level.flightConfig?.controlMode;
    const isFlipMode = Boolean(isFlight && activeFlightCtrl === 'gravity-flip');
    const usesSpinOrientation =
      isFlipMode ||
      Boolean(frame.level.gravityBoundaries?.length) ||
      Boolean(frame.level.warpPortals?.some((wp) => wp.exitGravityDirection !== undefined));
    const gravityDirection: 1 | -1 =
      isFlight || isSpider ? frame.player.gravityDirection : (frame.level.flightConfig?.gravityDirection ?? 1);
    const cameraTiltRad = frame.cameraTiltRad ?? 0;

    // Pre-fill full viewport with deep sky gradient before any camera rotation so tilted corners never show blank gaps
    if (Math.abs(cameraTiltRad) > 0.0005) {
      const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
      bgGrad.addColorStop(0, frame.zone.skyTop);
      bgGrad.addColorStop(1, frame.zone.skyBottom);
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, width, height);
    }

    ctx.save();
    if (Math.abs(cameraTiltRad) > 0.0005) {
      const pivotX = width * 0.5;
      const pivotY = groundY - (frame.level.flightConfig?.ceilingHeightPx ?? 360) * 0.5;
      ctx.translate(pivotX, pivotY);
      ctx.rotate(cameraTiltRad);
      ctx.translate(-pivotX, -pivotY);
    }
    ctx.translate(frame.shakeX, frame.shakeY);

    const ceilingHeightPx = frame.level.flightConfig?.ceilingHeightPx;
    const playerScreenX = frame.player.x - frame.cameraX;
    const bhLead = frame.blackHoleLead !== undefined ? Math.max(0, Math.min(1, frame.blackHoleLead)) : 1;
    const bhDanger = isRiftVelocity && frame.blackHoleLead !== undefined ? 1 - bhLead : 0;
    const bhSwallowT = isRiftVelocity ? Math.max(0, Math.min(1, frame.blackHoleSwallowProgress ?? 0)) : 0;
    const bhSafeX = Math.max(26, Math.min(88, playerScreenX * 0.25));
    // As lead drops, the black hole creeps right up behind the cube (leaving room to visibly suck the cube INSIDE it!)
    const bhCloseX = Math.max(bhSafeX + 40, playerScreenX - 64);
    const bhScreenX = isRiftVelocity && frame.blackHoleLead !== undefined
      ? bhSafeX + (bhCloseX - bhSafeX) * Math.pow(bhDanger, 1.08)
      : Math.max(28, Math.min(92, playerScreenX * 0.32));
    const bhScreenY = isRiftVelocity
      ? Math.max(135, groundY - 145 + bhDanger * 52)
      : groundY - (ceilingHeightPx ?? 420) * 0.5;
    const hasChasingBlackHole =
      (isEventHorizon && !isIntro) || (isRiftVelocity && frame.finishProgress === 0);

    // Count obstacles actively being devoured by the black hole for a live hunger flare on its photon ring
    let bhFeedingPulse = 0;
    if (hasChasingBlackHole && frame.rewindMode === 'none') {
      const eatDist = Math.max(95, playerScreenX - bhScreenX + 18);
      for (const obs of frame.level.obstacles) {
        const edible = isRiftVelocity
          ? obs.type === 'block' || obs.type === 'spike' || obs.type === 'ceiling_spike' || obs.type === 'saw'
          : obs.type === 'block';
        if (!edible) continue;
        if (obs.x + obs.w < frame.player.x - 4 - eatDist - 40) continue;
        if (obs.x > frame.player.x) break;
        const distBehind = frame.player.x - 4 - (obs.x + obs.w);
        if (distBehind > 0 && distBehind < eatDist) {
          const p = distBehind / eatDist;
          if (p > 0.45) {
            bhFeedingPulse = Math.max(bhFeedingPulse, Math.sin(((p - 0.45) / 0.55) * Math.PI));
          }
        }
      }
    }

    // 1. Sky gradient + stars/embers/aurora/gravity-filaments/black-hole + beat-reactive horizon motif
    if (isSolarForge) {
      this.drawSolarForgeSky(ctx, width, height, groundY, frame);
    } else if (isCryoSpire) {
      this.drawCryoSpireSky(ctx, width, height, groundY, frame);
    } else if (isVoidPrism) {
      this.drawVoidPrismSky(ctx, width, height, groundY, frame, gravityDirection);
    } else if (isFluxCorridor || (isTriad && isFlight)) {
      this.drawFluxCorridorSky(ctx, width, height, groundY, frame, gravityDirection);
    } else if (isOrbMatrix) {
      this.drawStarCoronaSky(ctx, width, height, groundY, frame);
    } else if (isEventHorizon) {
      this.drawEventHorizonSky(ctx, width, height, groundY, frame, isIntro);
    } else if (isRiftVelocity || isGravitySlam || isArachnidPhase) {
      this.drawDeepSpaceSky(ctx, width, height, groundY, frame);
    } else {
      this.drawSky(ctx, width, height, groundY, frame);
    }

    // 2. Parallax skyline / forge megastructures / glacial spires / floating prism monoliths / flux coils / Dyson star-ring / event-horizon debris / deep-space asteroids
    if (isSolarForge) {
      this.drawSolarForgeSkyline(ctx, width, groundY, frame.cameraX, frame.zone, frame.beatPulse, frame.time);
    } else if (isCryoSpire) {
      this.drawCryoSpireSkyline(ctx, width, groundY, frame.cameraX, frame.zone, frame.beatPulse);
    } else if (isVoidPrism) {
      this.drawVoidPrismSkyline(ctx, width, groundY, frame.cameraX, frame.zone, frame.beatPulse, frame.time);
    } else if (isFluxCorridor || (isTriad && isFlight)) {
      this.drawFluxCorridorSkyline(ctx, width, groundY, frame.cameraX, frame.zone, frame.beatPulse, frame.time);
    } else if (isOrbMatrix) {
      this.drawStarCoronaSkyline(ctx, width, groundY, frame.cameraX, frame.zone, frame.beatPulse, frame.time);
    } else if (isEventHorizon) {
      this.drawEventHorizonSkyline(ctx, width, groundY, frame.cameraX, frame.zone, frame.beatPulse, frame.time);
    } else if (isRiftVelocity || isGravitySlam || isArachnidPhase) {
      this.drawDeepSpaceAsteroids(ctx, width, groundY, frame.cameraX, frame.zone, frame.time);
    } else {
      this.drawParallaxSkyline(ctx, width, groundY, frame.cameraX, frame.zone, frame.beatPulse);
    }

    // 3. Perspective ground floor (+ riveted overhead ceiling rail in flight mode / flight segments)
    const lethalBounds = Boolean(hasFlightCorridor && frame.level.flightConfig?.lethalBounds);
    const lethalStartWorldX = firstFlightSeg
      ? (firstFlightSeg.lethalBoundsStartX ?? firstFlightSeg.startX)
      : undefined;
    this.drawGround(
      ctx,
      width,
      height,
      groundY,
      frame.cameraX,
      frame.zone,
      frame.beatPulse,
      worldTheme,
      lethalBounds,
      lethalStartWorldX,
    );
    if (hasFlightCorridor && ceilingHeightPx) {
      this.drawFlightCeiling(
        ctx,
        width,
        groundY,
        ceilingHeightPx,
        frame.cameraX,
        frame.cameraYOffset,
        frame.zone,
        frame.beatPulse,
        worldTheme,
        lethalBounds,
        firstFlightSeg?.startX,
      );
    }
    // Spider Mode ceiling rail (safe walkable upper wall from x = 0 until the Flight Portal!)
    if (hasSpiderCorridor) {
      const spiderCeilPx = frame.level.invertedCeilingPx ?? ceilingHeightPx ?? 440;
      const spiderEndX = firstFlightSeg ? firstFlightSeg.startX : frame.level.lengthPx;
      this.drawSpiderCeilingRail(
        ctx,
        width,
        groundY,
        spiderCeilPx,
        spiderEndX,
        frame.cameraX,
        frame.cameraYOffset,
        frame.zone,
        frame.beatPulse,
      );
    }
    // Runner-mode Upside-Down Gravity Zone ceiling track (spans cleanly between invert & return portals!)
    if (frame.level.invertedCeilingPx && frame.level.gravityBoundaries && frame.level.gravityBoundaries.length >= 2) {
      this.drawInvertedRunnerCeiling(
        ctx,
        width,
        groundY,
        frame.level.invertedCeilingPx,
        frame.level.gravityBoundaries,
        frame.cameraX,
        frame.cameraYOffset,
        frame.zone,
        frame.beatPulse,
        frame.time,
      );
    }

    // 4. World entities (mode transition portals, gravity boundaries, route signposts, checkpoints, finish portal, obstacles)
    if (frame.level.modeSegments && frame.level.modeSegments.length > 1 && ceilingHeightPx) {
      this.drawModeTransitionPortals(
        ctx,
        frame.level.modeSegments,
        frame.cameraX,
        groundY,
        frame.cameraYOffset,
        ceilingHeightPx,
        frame.time,
        frame.beatPulse,
      );
    }
    const boundaryCeilingPx = frame.level.invertedCeilingPx ?? ceilingHeightPx;
    if (frame.level.gravityBoundaries && frame.level.gravityBoundaries.length > 0 && boundaryCeilingPx) {
      this.drawGravityBoundaries(
        ctx,
        frame.level.gravityBoundaries,
        frame.cameraX,
        groundY,
        frame.cameraYOffset,
        boundaryCeilingPx,
        frame.player.x + frame.player.size * 0.5,
        frame.time,
        frame.beatPulse,
      );
    }
    if (frame.level.gravityZones && frame.level.gravityZones.length > 0 && ceilingHeightPx) {
      this.drawGravityZones(
        ctx,
        frame.level.gravityZones,
        frame.cameraX,
        groundY,
        frame.cameraYOffset,
        ceilingHeightPx,
        frame.time,
      );
    }
    if (frame.level.noBoosterZones && frame.level.noBoosterZones.length > 0 && ceilingHeightPx) {
      this.drawNoBoosterZones(
        ctx,
        frame.level.noBoosterZones,
        frame.cameraX,
        groundY,
        frame.cameraYOffset,
        ceilingHeightPx,
        frame.time,
      );
    }
    if (frame.level.routeMarkers && frame.level.routeMarkers.length > 0) {
      this.drawRouteMarkers(ctx, frame.level.routeMarkers, frame.cameraX, groundY, frame.cameraYOffset, frame.time);
    }
    const fuelCells = frame.level.fuelCells;

    this.drawCheckpoints(ctx, frame.level.checkpoints, frame.cameraX, groundY, frame.cameraYOffset, frame.time);
    this.drawFinishPortal(
      ctx,
      frame.level.lengthPx,
      frame.cameraX,
      groundY,
      frame.cameraYOffset,
      frame.time,
      ceilingHeightPx,
      frame.finishProgress,
      frame.zone,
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
      worldTheme,
      ceilingHeightPx,
      hasChasingBlackHole && frame.rewindMode === 'none'
        ? { playerX: frame.player.x, bhScreenX, bhScreenY, eatAllObstacles: isRiftVelocity }
        : undefined,
    );
    if (hasChasingBlackHole) {
      this.drawChasingBlackHole(
        ctx,
        bhScreenX,
        bhScreenY,
        Math.min(width, height) * (isRiftVelocity ? 0.095 + bhDanger * 0.032 + bhSwallowT * 0.025 : 0.088),
        frame.time,
        frame.beatPulse,
        Math.max(bhFeedingPulse, bhDanger * 0.55, bhSwallowT),
        frame.zone,
      );
      // Gravitational warning tether streams reaching toward the player as the black hole closes in!
      if (isRiftVelocity && (bhDanger > 0.35 || bhSwallowT > 0) && frame.rewindMode === 'none') {
        const pullAlpha = bhSwallowT > 0 ? Math.min(0.95, 0.7 + bhSwallowT * 0.25) : Math.min(0.85, (bhDanger - 0.35) / 0.65);
        const pCx = playerScreenX + frame.player.size * 0.5;
        const pCy = groundY - frame.player.y + frame.cameraYOffset - frame.player.size * 0.5;
        const streamTargetX = bhSwallowT > 0 ? pCx + (bhScreenX - pCx) * (bhSwallowT * bhSwallowT) : pCx - 10;
        const streamTargetY = bhSwallowT > 0 ? pCy + (bhScreenY - pCy) * (bhSwallowT * bhSwallowT) : pCy;
        ctx.save();
        for (let i = 0; i < 5; i++) {
          const wave = Math.sin(frame.time * 11 + i * 1.6) * (15 - pullAlpha * 7);
          ctx.strokeStyle = i % 2 === 0
            ? `rgba(192, 132, 252, ${(pullAlpha * 0.72).toFixed(2)})`
            : `rgba(255, 190, 11, ${(pullAlpha * 0.62).toFixed(2)})`;
          ctx.lineWidth = 1.6 + pullAlpha * 2.0;
          ctx.beginPath();
          ctx.moveTo(streamTargetX, streamTargetY + (i - 2) * 6);
          ctx.quadraticCurveTo(
            (streamTargetX + bhScreenX) * 0.5,
            (streamTargetY + bhScreenY) * 0.5 + wave,
            bhScreenX + 10,
            bhScreenY,
          );
          ctx.stroke();
        }
        ctx.restore();
      }
    }
    if (fuelCells && fuelCells.length > 0) {
      this.drawFuelCells(ctx, fuelCells, frame.cameraX, groundY, frame.cameraYOffset, frame.time, frame.beatPulse);
    }
    if (frame.level.speedBoosts && frame.level.speedBoosts.length > 0) {
      this.drawSpeedBoosts(ctx, frame.level.speedBoosts, frame.cameraX, groundY, frame.cameraYOffset, frame.time, frame.beatPulse);
    }
    if (frame.level.lifeShards && frame.level.lifeShards.length > 0) {
      this.drawLifeShards(ctx, frame.level.lifeShards, frame.cameraX, groundY, frame.cameraYOffset, frame.time, frame.beatPulse);
    }
    if (frame.level.warpPortals && frame.level.warpPortals.length > 0) {
      this.drawWarpPortals(ctx, frame.level.warpPortals, frame.cameraX, groundY, frame.cameraYOffset, frame.time);
    }

    // 5. Particles (+ dramatic 3-act Finish Portal warp spectacle when finishing!)
    if (frame.finishProgress > 0 && !isRiftVelocity) {
      this.drawPortalCelebration(
        ctx,
        frame.level.lengthPx,
        frame.cameraX,
        groundY,
        frame.cameraYOffset,
        ceilingHeightPx,
        frame.finishProgress,
        frame.time,
        frame.zone,
      );
    }
    frame.particles.render(ctx, frame.cameraX, groundY, frame.cameraYOffset);

    // 5b. Blazing vertical teleport laser beams fired by Cyber Spider Mode
    if (frame.spiderBeams && frame.spiderBeams.length > 0) {
      this.drawSpiderBeams(ctx, frame.spiderBeams, frame.cameraX, groundY, frame.cameraYOffset);
    }

    // 6. Player cube / cyber-spider / thruster pod / polarity core + neon trail (or rewind ghost / ready-hold ring / black-hole spaghettification!)
    const bhSpaghetti =
      isRiftVelocity && frame.blackHoleLead !== undefined && frame.rewindMode === 'none' && frame.finishProgress === 0
        ? {
            bhX: bhScreenX,
            bhY: bhScreenY,
            proximity: Math.max(0, Math.min(1, (0.85 - bhLead) / 0.85)),
            swallowT: bhSwallowT,
          }
        : undefined;
    if ((frame.player.alive || frame.rewindMode === 'rewinding' || bhSwallowT > 0) && !(isRiftVelocity && frame.finishProgress > 0)) {
      if (isSpider && frame.finishProgress === 0) {
        this.drawSpiderPlayer(
          ctx,
          frame.player,
          frame.cameraX,
          groundY,
          frame.cameraYOffset,
          frame.zone,
          frame.rewindMode,
          frame.holdRemaining,
          frame.time,
        );
      } else {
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
          isFlipMode,
          usesSpinOrientation,
          worldTheme,
          gravityDirection,
          frame.time,
          frame.finishProgress,
          bhSpaghetti,
        );
      }
      // Subtle EMP static crackle halo around craft while inside a no-booster dead zone
      if (frame.empActive) {
        const px = frame.player.x - frame.cameraX + frame.player.size * 0.5;
        const py = groundY + frame.cameraYOffset - frame.player.y - frame.player.size * 0.5;
        ctx.save();
        ctx.strokeStyle = 'rgba(192, 132, 252, 0.85)';
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 5]);
        ctx.lineDashOffset = -frame.time * 48;
        ctx.beginPath();
        ctx.arc(px, py, frame.player.size * 0.72 + Math.sin(frame.time * 24) * 2.5, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }

    ctx.restore();

    // 5b. Level 10 5-second procedural Supernova -> Black Hole opening cinematic
    if (isEventHorizon && isIntro) {
      this.drawSupernovaIntro(
        ctx,
        width,
        height,
        groundY,
        ceilingHeightPx ?? 484,
        bhScreenX,
        bhScreenY,
        introProgress,
        frame.time,
        frame.zone,
      );
    }

    // 5c. Level 11 8-second Black Hole Escape Finale (pulling us in -> overdrive -> through portal -> portal closes behind us)
    if (isRiftVelocity && frame.finishProgress > 0) {
      this.drawBlackHoleEscapeFinale(
        ctx,
        width,
        height,
        groundY,
        frame.finishProgress,
        frame.time,
        frame.zone,
      );
    }

    // 5d. Subtle kinetic speed-lines overlay for FAST (1.45x) / SLOW (0.68x) speed orb modes
    const speedMult = frame.speedMultiplier ?? 1;
    if (Math.abs(speedMult - 1) > 0.05 && frame.finishProgress === 0 && frame.isPlaying) {
      this.drawSpeedOverlay(ctx, width, height, speedMult, frame.time);
    }
    // 5e. Cyan-emerald afterburner surge streaks right after grabbing a Black Hole Escape Speed Boost
    if ((frame.boostSurge ?? 0) > 0 && frame.finishProgress === 0 && frame.isPlaying) {
      const surgeAlpha = Math.min(1, (frame.boostSurge ?? 0) / 0.85);
      ctx.save();
      ctx.strokeStyle = `rgba(0, 245, 160, ${(surgeAlpha * 0.55).toFixed(2)})`;
      ctx.lineWidth = 2.4;
      for (let i = 0; i < 16; i++) {
        const y = ((i * 53 + 29) % (height - 90)) + 45;
        const speed = 1350 + (i % 4) * 260;
        const x = width - ((frame.time * speed + i * 211) % (width + 240));
        const len = 70 + (i % 3) * 45;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + len, y);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 6a. Cockpit artificial-horizon pitch ticks when camera is rocking in a Gravity Tide zone
    if (Math.abs(cameraTiltRad) > 0.015) {
      this.drawCameraTiltOverlay(ctx, width, height, cameraTiltRad);
    }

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

  /**
   * Level 9 (`09 // ORB MATRIX`) Star-Corona Sky:
   * Continues directly from the blazing golden-crimson star finale at the end of Level 8 (`08 // STELLAR PULL`).
   * Features a pitch-black upper space rim melting into solar corona glow, a colossal blazing star
   * photosphere looming above the horizon with rotating coronal flares, and rising golden solar embers.
   */
  private drawStarCoronaSky(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    groundY: number,
    frame: RenderFrameInput,
  ): void {
    const grad = ctx.createLinearGradient(0, 0, 0, groundY);
    grad.addColorStop(0, '#040208');
    grad.addColorStop(0.28, frame.zone.skyTop);
    grad.addColorStop(1, frame.zone.skyBottom);
    ctx.fillStyle = grad;
    ctx.fillRect(-16, -16, w + 32, h + 32);

    // Deep-space starfield gleaming along the upper sky rim (echoing Level 8's space ascent)
    const starParallax = frame.cameraX * 0.03;
    ctx.save();
    for (let i = 0; i < 65; i++) {
      const sx = (((i * 223.7 - starParallax) % (w + 40)) + (w + 40)) % (w + 40) - 20;
      const sy = ((i * 89.3) % Math.max(90, groundY * 0.56)) + 8;
      const twinkle = 0.4 + 0.6 * Math.sin(frame.time * (2.4 + (i % 4) * 0.8) + i);
      ctx.globalAlpha = twinkle * (1 - sy / (groundY * 0.72)) * 0.85;
      ctx.fillStyle = i % 5 === 0 ? '#ffd166' : i % 7 === 0 ? '#a5f3fc' : '#ffffff';
      ctx.fillRect(sx, sy, i % 4 === 0 ? 2 : 1.3, i % 4 === 0 ? 2 : 1.3);
    }
    ctx.restore();

    // Colossal blazing target star from the end of Level 8 looming right behind the horizon!
    const starCx = w * 0.54;
    const starCy = groundY - Math.min(w, h) * 0.14;
    const starR = Math.min(w, h) * (0.31 + frame.beatPulse * 0.018);

    ctx.save();
    // Vast radial solar corona bloom illuminating the whole horizon
    const halo = ctx.createRadialGradient(starCx, starCy, starR * 0.3, starCx, starCy, starR * 2.9);
    halo.addColorStop(0, 'rgba(255, 248, 210, 0.72)');
    halo.addColorStop(0.28, 'rgba(255, 178, 48, 0.38)');
    halo.addColorStop(0.62, 'rgba(255, 76, 36, 0.16)');
    halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, w, groundY + 12);

    // Slowly rotating solar prominence & coronal flare rays
    ctx.save();
    ctx.translate(starCx, starCy);
    ctx.rotate(frame.time * 0.09);
    for (let r = 0; r < 16; r++) {
      const a = (Math.PI * 2 * r) / 16;
      const rayLen = starR * (1.7 + 0.4 * Math.sin(frame.time * 2.2 + r * 1.3));
      ctx.save();
      ctx.rotate(a);
      const rGrad = ctx.createLinearGradient(0, 0, rayLen, 0);
      rGrad.addColorStop(0, 'rgba(255, 232, 160, 0.24)');
      rGrad.addColorStop(1, 'rgba(255, 92, 30, 0)');
      ctx.fillStyle = rGrad;
      ctx.beginPath();
      ctx.moveTo(0, -starR * 0.09);
      ctx.lineTo(rayLen, 0);
      ctx.lineTo(0, starR * 0.09);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();

    // Glowing photosphere disc + orbital Dyson containment ring
    const discGrad = ctx.createRadialGradient(
      starCx - starR * 0.15,
      starCy - starR * 0.2,
      starR * 0.08,
      starCx,
      starCy,
      starR,
    );
    discGrad.addColorStop(0, 'rgba(255, 255, 238, 0.92)');
    discGrad.addColorStop(0.45, 'rgba(255, 214, 102, 0.72)');
    discGrad.addColorStop(0.8, 'rgba(255, 118, 34, 0.42)');
    discGrad.addColorStop(1, 'rgba(255, 56, 40, 0.08)');
    ctx.fillStyle = discGrad;
    ctx.beginPath();
    ctx.arc(starCx, starCy, starR, 0, Math.PI * 2);
    ctx.fill();

    // Tilted luminous Dyson collector ring orbiting the star
    ctx.save();
    ctx.translate(starCx, starCy);
    ctx.rotate(-0.18);
    ctx.strokeStyle = 'rgba(255, 214, 102, 0.34)';
    ctx.lineWidth = 2.2;
    ctx.setLineDash([18, 12]);
    ctx.lineDashOffset = -frame.time * 32;
    ctx.beginPath();
    ctx.ellipse(0, 0, starR * 1.48, starR * 0.36, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    // Rising golden solar embers & corona sparks drifting upward
    const emberParallax = frame.cameraX * 0.06;
    for (let i = 0; i < 38; i++) {
      const ex = (((i * 211.7 - emberParallax) % (w + 40)) + (w + 40)) % (w + 40) - 20;
      const lift = (frame.time * (18 + (i % 5) * 6) + i * 73.1) % (groundY * 0.85);
      const ey = groundY - lift - 6;
      const glow = 0.4 + 0.6 * Math.sin(frame.time * 4.5 + i * 1.7);
      ctx.globalAlpha = glow * 0.65;
      ctx.fillStyle = i % 3 === 0 ? '#fff5cc' : i % 2 === 0 ? '#ffd166' : '#ff6b35';
      const sz = i % 4 === 0 ? 2.4 : 1.5;
      ctx.fillRect(ex, ey, sz, sz);
    }
    ctx.restore();
  }

  /**
   * Level 9 (`09 // ORB MATRIX`) Star-Corona Dyson Megastructure Skyline:
   * Silhouetted obsidian solar-collector arches & glowing golden energy pylons framing the blazing star.
   */
  private drawStarCoronaSkyline(
    ctx: CanvasRenderingContext2D,
    w: number,
    groundY: number,
    cameraX: number,
    zone: ZoneTheme,
    beatPulse: number,
    time: number,
  ): void {
    // Far curved solar-collector ribs silhouetted against the blazing star photosphere
    const farSpan = 340;
    const farOffset = -((cameraX * 0.07) % farSpan);
    ctx.fillStyle = 'rgba(20, 6, 8, 0.72)';
    ctx.strokeStyle = zone.gridColor;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(farOffset - farSpan, groundY);
    for (let x = farOffset - farSpan; x <= w + farSpan * 2; x += farSpan) {
      ctx.lineTo(x + 42, groundY - 82);
      ctx.lineTo(x + 96, groundY - 148);
      ctx.lineTo(x + 150, groundY - 148);
      ctx.lineTo(x + 196, groundY - 76);
      ctx.lineTo(x + 258, groundY - 118);
      ctx.lineTo(x + 298, groundY - 64);
      ctx.lineTo(x + farSpan, groundY);
    }
    ctx.closePath();
    ctx.fill();
    ctx.save();
    ctx.globalAlpha = 0.24 + beatPulse * 0.1;
    ctx.stroke();
    ctx.restore();

    // Mid-ground dark obsidian Dyson energy pylons with pulsing golden-orange conduit cores
    const pylonSpan = 164;
    const midOffset = -((cameraX * 0.16) % pylonSpan);
    const baseIdx = Math.floor((cameraX * 0.16) / pylonSpan);
    for (let i = -1; i <= Math.ceil(w / pylonSpan) + 2; i++) {
      const sx = midOffset + i * pylonSpan;
      const hash = Math.abs(Math.sin((baseIdx + i) * 17.419) * 43758.5453) % 1;
      const pw = 44 + Math.floor(hash * 38);
      const ph = 64 + Math.floor(((hash * 7.3) % 1) * 136);

      ctx.fillStyle = 'rgba(18, 5, 8, 0.88)';
      ctx.fillRect(sx, groundY - ph, pw, ph);
      // Angled collector crown
      ctx.beginPath();
      ctx.moveTo(sx + 4, groundY - ph);
      ctx.lineTo(sx + pw * 0.5, groundY - ph - 16);
      ctx.lineTo(sx + pw - 4, groundY - ph);
      ctx.closePath();
      ctx.fill();

      // Glowing golden solar conduit strip pulsing to the music
      ctx.save();
      ctx.globalAlpha = 0.28 + beatPulse * 0.24 + 0.08 * Math.sin(time * 3.4 + i);
      ctx.fillStyle = (baseIdx + i) % 2 === 0 ? zone.accent : zone.accentSecondary;
      ctx.fillRect(sx + pw * 0.5 - 2, groundY - ph + 14, 4, Math.max(16, ph - 28));
      ctx.fillRect(sx + 5, groundY - ph + 4, pw - 10, 2);
      ctx.restore();
    }
  }

  private drawCryoSpireSky(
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

    // Flowing cybernetic aurora ribbons across the upper sky
    ctx.save();
    for (let band = 0; band < 2; band++) {
      const baseY = groundY * (0.24 + band * 0.14);
      const ribbonGrad = ctx.createLinearGradient(0, baseY - 40, 0, baseY + 54);
      ribbonGrad.addColorStop(0, 'rgba(0, 0, 0, 0)');
      ribbonGrad.addColorStop(
        0.5,
        band === 0 ? 'rgba(56, 232, 255, 0.14)' : 'rgba(139, 92, 246, 0.13)',
      );
      ribbonGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = ribbonGrad;
      ctx.beginPath();
      ctx.moveTo(-20, baseY);
      for (let x = -20; x <= w + 40; x += 60) {
        const wave =
          Math.sin(x * 0.0055 + frame.time * (0.7 + band * 0.35) + band * 2.1) * 26 +
          Math.cos(x * 0.011 - frame.time * 0.45) * 12;
        ctx.lineTo(x, baseY + wave);
      }
      ctx.lineTo(w + 40, baseY + 62);
      ctx.lineTo(-20, baseY + 62);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // Gently drifting crystalline frost motes (rising subtly to hint at inverted gravity!)
    const flakeParallax = frame.cameraX * 0.04;
    for (let i = 0; i < 46; i++) {
      const fx = (((i * 251.3 - flakeParallax) % (w + 40)) + (w + 40)) % (w + 40) - 20;
      const drift = (frame.time * (14 + (i % 4) * 5) + i * 67.9) % (groundY * 0.88);
      const fy = groundY - drift - 8;
      const glint = 0.45 + 0.55 * Math.sin(frame.time * 3.6 + i * 1.9);
      const sz = i % 5 === 0 ? 2.5 : 1.5;
      ctx.globalAlpha = glint * 0.72;
      ctx.fillStyle = i % 3 === 0 ? '#ffffff' : i % 2 === 0 ? '#67e8f9' : '#c4b5fd';
      ctx.fillRect(fx, fy, sz, sz);
    }
    ctx.globalAlpha = 1;

    // Luminous glacial diamond prism moon at centre-horizon
    const cx = w * 0.54;
    const cy = groundY - Math.min(w, h) * 0.29;
    const r = Math.min(w, h) * (0.125 + frame.beatPulse * 0.014);
    const halo = ctx.createRadialGradient(cx, cy, 8, cx, cy, r * 3.1);
    halo.addColorStop(0, frame.zone.horizonGlow);
    halo.addColorStop(0.55, 'rgba(129, 140, 248, 0.1)');
    halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, w, groundY + 10);

    ctx.save();
    ctx.translate(cx, cy);
    // Rotating outer geometric ice-crystal ring
    ctx.save();
    ctx.rotate(frame.time * 0.2);
    ctx.strokeStyle = 'rgba(165, 243, 252, 0.26)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (let k = 0; k < 6; k++) {
      const a = (Math.PI * 2 * k) / 6;
      const px = Math.cos(a) * r * 1.38;
      const py = Math.sin(a) * r * 1.38;
      if (k === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.stroke();
    ctx.restore();

    // Faceted diamond core
    const prismGrad = ctx.createLinearGradient(0, -r, 0, r);
    prismGrad.addColorStop(0, '#e0f2fe');
    prismGrad.addColorStop(0.5, frame.zone.accent);
    prismGrad.addColorStop(1, frame.zone.accentSecondary);
    ctx.globalAlpha = 0.26 + frame.beatPulse * 0.12;
    ctx.fillStyle = prismGrad;
    ctx.beginPath();
    ctx.moveTo(0, -r);
    ctx.lineTo(r * 0.88, 0);
    ctx.lineTo(0, r);
    ctx.lineTo(-r * 0.88, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  private drawCryoSpireSkyline(
    ctx: CanvasRenderingContext2D,
    w: number,
    groundY: number,
    cameraX: number,
    zone: ZoneTheme,
    beatPulse: number,
  ): void {
    // Far jagged crystalline mountain peaks
    const farSpan = 340;
    const farOffset = -((cameraX * 0.07) % farSpan);
    ctx.fillStyle = 'rgba(7, 20, 42, 0.78)';
    ctx.strokeStyle = zone.gridColor;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(farOffset - farSpan, groundY);
    for (let x = farOffset - farSpan; x <= w + farSpan * 2; x += farSpan) {
      ctx.lineTo(x + 70, groundY - 110);
      ctx.lineTo(x + 118, groundY - 68);
      ctx.lineTo(x + 195, groundY - 178);
      ctx.lineTo(x + 265, groundY - 88);
      ctx.lineTo(x + farSpan, groundY);
    }
    ctx.closePath();
    ctx.fill();
    ctx.save();
    ctx.globalAlpha = 0.22 + beatPulse * 0.1;
    ctx.stroke();
    ctx.restore();

    // Mid-ground sharp crystalline cryo-spires & glowing ice-cyan edges
    const spireSpan = 152;
    const midOffset = -((cameraX * 0.16) % spireSpan);
    const baseIdx = Math.floor((cameraX * 0.16) / spireSpan);

    for (let i = -1; i <= Math.ceil(w / spireSpan) + 2; i++) {
      const sx = midOffset + i * spireSpan;
      const hash = Math.abs(Math.sin((baseIdx + i) * 15.731) * 43758.5453) % 1;
      const sw = 40 + Math.floor(hash * 38);
      const sh = 70 + Math.floor(((hash * 8.1) % 1) * 155);

      ctx.fillStyle = 'rgba(8, 24, 48, 0.88)';
      ctx.beginPath();
      ctx.moveTo(sx, groundY);
      ctx.lineTo(sx + sw * 0.22, groundY - sh * 0.78);
      ctx.lineTo(sx + sw * 0.5, groundY - sh);
      ctx.lineTo(sx + sw * 0.84, groundY - sh * 0.72);
      ctx.lineTo(sx + sw, groundY);
      ctx.closePath();
      ctx.fill();

      ctx.save();
      ctx.globalAlpha = 0.26 + beatPulse * 0.16;
      ctx.strokeStyle = (baseIdx + i) % 3 === 0 ? zone.accentSecondary : zone.accent;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(sx + sw * 0.5, groundY - sh);
      ctx.lineTo(sx + sw * 0.5, groundY - 12);
      ctx.stroke();
      ctx.restore();
    }
  }

  private drawVoidPrismSky(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    groundY: number,
    frame: RenderFrameInput,
    gravityDirection: 1 | -1,
  ): void {
    const grad = ctx.createLinearGradient(0, 0, 0, groundY);
    grad.addColorStop(0, frame.zone.skyTop);
    grad.addColorStop(1, frame.zone.skyBottom);
    ctx.fillStyle = grad;
    ctx.fillRect(-16, -16, w + 32, h + 32);

    // Live polarity-reactive vertical gravity-field filaments drifting in the active gravity direction!
    const polarityCol = gravityDirection === 1 ? 'rgba(255, 79, 216, 0.24)' : 'rgba(0, 245, 212, 0.26)';
    const filamentParallax = frame.cameraX * 0.06;
    ctx.save();
    for (let i = 0; i < 38; i++) {
      const fx = (((i * 223.7 - filamentParallax) % (w + 40)) + (w + 40)) % (w + 40) - 20;
      const travel = (frame.time * (48 + (i % 5) * 14) + i * 79.3) % (groundY * 0.92);
      // Gravity pulling down (+1) -> streaks drift DOWN; pulling up (-1) -> streaks drift UP!
      const fy = gravityDirection === 1 ? travel + 10 : groundY - travel - 10;
      const len = 14 + (i % 4) * 7;
      ctx.strokeStyle = i % 3 === 0 ? 'rgba(255, 190, 11, 0.22)' : polarityCol;
      ctx.lineWidth = i % 5 === 0 ? 1.8 : 1.1;
      ctx.beginPath();
      ctx.moveTo(fx, fy);
      ctx.lineTo(fx, fy + gravityDirection * len);
      ctx.stroke();
    }
    ctx.restore();

    // Deep ultraviolet nebula bloom behind the quantum gyroscope
    const cx = w * 0.54;
    const cy = groundY - Math.min(w, h) * 0.28;
    const r = Math.min(w, h) * (0.13 + frame.beatPulse * 0.015);
    const halo = ctx.createRadialGradient(cx, cy, 10, cx, cy, r * 3.4);
    halo.addColorStop(0, frame.zone.horizonGlow);
    halo.addColorStop(0.5, gravityDirection === 1 ? 'rgba(255, 79, 216, 0.12)' : 'rgba(0, 245, 212, 0.12)');
    halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, w, groundY + 10);

    // Colossal Quantum Gyroscope Prism Core (rotates smoothly, tilts with gravity polarity!)
    ctx.save();
    ctx.translate(cx, cy);

    // Outer dashed orbital gyroscope ring
    ctx.save();
    ctx.rotate(frame.time * 0.22 * gravityDirection);
    ctx.strokeStyle = gravityDirection === 1 ? 'rgba(255, 79, 216, 0.3)' : 'rgba(0, 245, 212, 0.32)';
    ctx.lineWidth = 2;
    ctx.setLineDash([22, 14]);
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.52, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Mid tilted elliptical orbital ring
    ctx.save();
    ctx.rotate(-frame.time * 0.35 * gravityDirection);
    ctx.strokeStyle = 'rgba(255, 190, 11, 0.28)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.32, r * 0.56, Math.PI * 0.18, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Inner counter-tilted elliptical ring
    ctx.save();
    ctx.rotate(frame.time * 0.42 * gravityDirection);
    ctx.strokeStyle = 'rgba(168, 85, 247, 0.35)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.12, r * 0.48, -Math.PI * 0.22, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Octagonal prismatic crystal core
    const coreGrad = ctx.createLinearGradient(0, -r, 0, r);
    coreGrad.addColorStop(0, gravityDirection === 1 ? '#ff4fd8' : '#00f5d4');
    coreGrad.addColorStop(0.5, '#a855f7');
    coreGrad.addColorStop(1, '#ffbe0b');
    ctx.globalAlpha = 0.28 + frame.beatPulse * 0.13;
    ctx.fillStyle = coreGrad;
    ctx.beginPath();
    for (let k = 0; k < 8; k++) {
      const a = (Math.PI * 2 * k) / 8 + frame.time * 0.18;
      const px = Math.cos(a) * r * 0.86;
      const py = Math.sin(a) * r * 0.86;
      if (k === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  private drawVoidPrismSkyline(
    ctx: CanvasRenderingContext2D,
    w: number,
    groundY: number,
    cameraX: number,
    zone: ZoneTheme,
    beatPulse: number,
    time: number,
  ): void {
    // Far faceted cathedral monolith ridges
    const farSpan = 350;
    const farOffset = -((cameraX * 0.07) % farSpan);
    ctx.fillStyle = 'rgba(16, 7, 36, 0.8)';
    ctx.strokeStyle = zone.gridColor;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(farOffset - farSpan, groundY);
    for (let x = farOffset - farSpan; x <= w + farSpan * 2; x += farSpan) {
      ctx.lineTo(x + 60, groundY - 90);
      ctx.lineTo(x + 110, groundY - 165);
      ctx.lineTo(x + 175, groundY - 165);
      ctx.lineTo(x + 225, groundY - 102);
      ctx.lineTo(x + 290, groundY - 58);
      ctx.lineTo(x + farSpan, groundY);
    }
    ctx.closePath();
    ctx.fill();
    ctx.save();
    ctx.globalAlpha = 0.2 + beatPulse * 0.1;
    ctx.stroke();
    ctx.restore();

    // Mid-ground levitating obsidian prism obelisks hovering above magnetic pylons
    const obeliskSpan = 162;
    const midOffset = -((cameraX * 0.16) % obeliskSpan);
    const baseIdx = Math.floor((cameraX * 0.16) / obeliskSpan);

    for (let i = -1; i <= Math.ceil(w / obeliskSpan) + 2; i++) {
      const ox = midOffset + i * obeliskSpan;
      const hash = Math.abs(Math.sin((baseIdx + i) * 21.73) * 43758.5453) % 1;
      const ow = 36 + Math.floor(hash * 34);
      const oh = 56 + Math.floor(((hash * 7.1) % 1) * 112);
      const hover = 18 + Math.sin(time * 2.2 + (baseIdx + i) * 1.4) * 8;

      // Ground pylon base
      ctx.fillStyle = 'rgba(18, 8, 38, 0.9)';
      ctx.fillRect(ox + ow * 0.2, groundY - 22, ow * 0.6, 22);

      // Hovering faceted obsidian obelisk
      const obBottom = groundY - 28 - hover;
      const obTop = obBottom - oh;
      ctx.beginPath();
      ctx.moveTo(ox + ow * 0.5, obTop - 16);
      ctx.lineTo(ox + ow, obTop + 10);
      ctx.lineTo(ox + ow * 0.85, obBottom);
      ctx.lineTo(ox + ow * 0.15, obBottom);
      ctx.lineTo(ox, obTop + 10);
      ctx.closePath();
      ctx.fill();

      // Luminous phase energy line running down the obelisk spine
      ctx.save();
      ctx.globalAlpha = 0.28 + beatPulse * 0.18;
      ctx.strokeStyle = (baseIdx + i) % 2 === 0 ? zone.accent : zone.accentSecondary;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(ox + ow * 0.5, obTop - 10);
      ctx.lineTo(ox + ow * 0.5, obBottom - 6);
      ctx.stroke();
      ctx.restore();
    }
  }

  private drawFluxCorridorSky(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    groundY: number,
    frame: RenderFrameInput,
    gravityDirection: 1 | -1,
  ): void {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, frame.zone.skyTop);
    grad.addColorStop(0.68, frame.zone.skyBottom);
    grad.addColorStop(1, gravityDirection === 1 ? '#041a20' : '#24081a');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Subtle atmospheric polarity horizon bloom
    const glowY = gravityDirection === 1 ? groundY : Math.max(40, groundY - 460);
    const horizonGrad = ctx.createRadialGradient(w * 0.5, glowY, 16, w * 0.5, glowY, w * 0.65);
    horizonGrad.addColorStop(0, frame.zone.horizonGlow);
    horizonGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = horizonGrad;
    ctx.fillRect(0, 0, w, h);

    // Directional magnetic flux filaments streaming along the active gravity pull
    const col = gravityDirection === 1 ? '#00f5a0' : '#ff4d6d';
    ctx.save();
    for (let i = 0; i < 24; i++) {
      const fx = ((i * 79 + 33 - frame.cameraX * 0.14) % (w + 120) + (w + 120)) % (w + 120) - 60;
      const speed = 56 + (i % 4) * 18;
      const rawY =
        gravityDirection === 1
          ? (i * 53 + frame.time * speed) % (groundY + 60)
          : groundY - ((i * 53 + frame.time * speed) % (groundY + 60));
      const len = 22 + (i % 3) * 14;
      ctx.globalAlpha = 0.14 + (i % 3) * 0.05;
      ctx.strokeStyle = col;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(fx, rawY);
      ctx.lineTo(fx, rawY + (gravityDirection === 1 ? len : -len));
      ctx.stroke();

      // Tiny arrow tip at the pull end so polarity is readable at a peripheral glance
      const tipY = rawY + (gravityDirection === 1 ? len : -len);
      const back = gravityDirection === 1 ? -4 : 4;
      ctx.beginPath();
      ctx.moveTo(fx - 3.5, tipY + back);
      ctx.lineTo(fx, tipY);
      ctx.lineTo(fx + 3.5, tipY + back);
      ctx.stroke();
    }
    ctx.restore();

    // Central pulsing polarity reactor ring in deep sky
    const rx = w * 0.52;
    const ry = groundY - 220;
    const rr = 64 + frame.beatPulse * 14;
    ctx.save();
    ctx.translate(rx, ry);
    ctx.strokeStyle = col;
    ctx.globalAlpha = 0.18 + frame.beatPulse * 0.14;
    ctx.lineWidth = 2;
    ctx.setLineDash([16, 10]);
    ctx.rotate(frame.time * (gravityDirection === 1 ? 0.45 : -0.45));
    ctx.beginPath();
    ctx.arc(0, 0, rr, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 0.12;
    ctx.beginPath();
    ctx.arc(0, 0, rr * 0.62, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  private drawFluxCorridorSkyline(
    ctx: CanvasRenderingContext2D,
    w: number,
    groundY: number,
    cameraX: number,
    zone: ZoneTheme,
    beatPulse: number,
    time: number,
  ): void {
    // Far magnetic coil arches
    const archSpan = 280;
    const farOff = -((cameraX * 0.08) % archSpan);
    ctx.save();
    ctx.strokeStyle = zone.accent;
    ctx.lineWidth = 2;
    ctx.globalAlpha = 0.14 + beatPulse * 0.08;
    for (let x = farOff - archSpan; x <= w + archSpan; x += archSpan) {
      ctx.beginPath();
      ctx.arc(x + archSpan * 0.5, groundY, 120, Math.PI, 0);
      ctx.stroke();
    }
    ctx.restore();

    // Mid-ground magnetic flux pylons with glowing energy coils
    const pylonSpan = 152;
    const midOff = -((cameraX * 0.17) % pylonSpan);
    const baseIdx = Math.floor((cameraX * 0.17) / pylonSpan);

    for (let i = -1; i <= Math.ceil(w / pylonSpan) + 2; i++) {
      const px = midOff + i * pylonSpan;
      const hash = Math.abs(Math.sin((baseIdx + i) * 19.37) * 43758.5453) % 1;
      const pw = 34 + Math.floor(hash * 26);
      const ph = 70 + Math.floor(((hash * 6.7) % 1) * 120);
      const topY = groundY - ph;

      ctx.fillStyle = 'rgba(7, 16, 26, 0.84)';
      ctx.fillRect(px, topY, pw, ph);

      // Horizontal glowing induction coils
      ctx.save();
      ctx.fillStyle = zone.accent;
      ctx.globalAlpha = 0.24 + beatPulse * 0.18 + 0.06 * Math.sin(time * 4 + i);
      for (let cy = topY + 14; cy < groundY - 14; cy += 22) {
        ctx.fillRect(px + 4, cy, pw - 8, 3);
      }
      ctx.restore();
    }
  }

  /**
   * Renders unmistakable 2-second gravity-flip boundary corridors (Level 5+):
   * - Full-height tinted energy tunnel from startX to endX (1 s warning -> midpoint flip -> 1 s recovery)
   * - Blazing white/polarity midpoint laser gate at flipX where gravity immediately inverts
   * - Animated directional chevrons, overhead banner, and live 2 s boundary bar while inside.
   */
  private drawGravityBoundaries(
    ctx: CanvasRenderingContext2D,
    boundaries: GravityBoundary[],
    cameraX: number,
    groundY: number,
    cameraYOffset: number,
    ceilingHeightPx: number,
    playerCenterX: number,
    time: number,
    beatPulse: number,
  ): void {
    const viewLeft = cameraX - 100;
    const viewRight = cameraX + this.width + 100;
    const botY = groundY + cameraYOffset;
    const topY = groundY - (ceilingHeightPx - cameraYOffset);
    const corrH = botY - topY;

    for (const b of boundaries) {
      if (b.endX < viewLeft || b.startX > viewRight) continue;

      const sxStart = b.startX - cameraX;
      const sxFlip = b.flipX - cameraX;
      const sxEnd = b.endX - cameraX;
      const leftW = sxFlip - sxStart;
      const rightW = sxEnd - sxFlip;
      const totalW = sxEnd - sxStart;

      const toInverted = b.toGravityDirection === -1;
      const fromCol = toInverted ? '#00f5a0' : '#ff4d6d';
      const toCol = toInverted ? '#ff4d6d' : '#00f5a0';
      const toRgb = toInverted ? '255, 77, 109' : '0, 245, 160';
      const fromRgb = toInverted ? '0, 245, 160' : '255, 77, 109';
      const playerInside = playerCenterX >= b.startX && playerCenterX <= b.endX;

      ctx.save();

      // 1. Left half (1.0 s approach before flip): gradient building intensity toward midpoint
      const leftGrad = ctx.createLinearGradient(sxStart, 0, sxFlip, 0);
      leftGrad.addColorStop(0, `rgba(${fromRgb}, 0.06)`);
      leftGrad.addColorStop(0.7, `rgba(255, 190, 11, 0.14)`);
      leftGrad.addColorStop(1, `rgba(${toRgb}, 0.28)`);
      ctx.fillStyle = leftGrad;
      ctx.fillRect(sxStart, topY, leftW, corrH);

      // 2. Right half (1.0 s after flip): new polarity wash tapering smoothly out
      const rightGrad = ctx.createLinearGradient(sxFlip, 0, sxEnd, 0);
      rightGrad.addColorStop(0, `rgba(${toRgb}, 0.30)`);
      rightGrad.addColorStop(0.45, `rgba(${toRgb}, 0.15)`);
      rightGrad.addColorStop(1, `rgba(${toRgb}, 0.05)`);
      ctx.fillStyle = rightGrad;
      ctx.fillRect(sxFlip, topY, rightW, corrH);

      // 3. Top & bottom boundary corridor hazard trim strips (makes exact 2 s width unmistakable!)
      const stripH = 12;
      ctx.fillStyle = `rgba(255, 190, 11, 0.26)`;
      ctx.fillRect(sxStart, topY, leftW, stripH);
      ctx.fillRect(sxStart, botY - stripH, leftW, stripH);
      ctx.fillStyle = `rgba(${toRgb}, 0.34)`;
      ctx.fillRect(sxFlip, topY, rightW, stripH);
      ctx.fillRect(sxFlip, botY - stripH, rightW, stripH);

      // Diagonal caution stripes along top & bottom rails across the full 2 s corridor
      ctx.save();
      ctx.beginPath();
      ctx.rect(sxStart, topY, totalW, stripH);
      ctx.rect(sxStart, botY - stripH, totalW, stripH);
      ctx.clip();
      const stripeShift = (time * 64) % 24;
      ctx.strokeStyle = 'rgba(255, 240, 180, 0.55)';
      ctx.lineWidth = 4;
      for (let x = sxStart - 24 + stripeShift; x < sxEnd + 24; x += 24) {
        ctx.beginPath();
        ctx.moveTo(x, topY);
        ctx.lineTo(x + 12, topY + stripH);
        ctx.moveTo(x, botY - stripH);
        ctx.lineTo(x + 12, botY);
        ctx.stroke();
      }
      ctx.restore();

      // 4. Streaming forward warning chevrons in left half (pointing toward midpoint flip gate)
      ctx.save();
      ctx.beginPath();
      ctx.rect(sxStart + 8, topY + 24, Math.max(0, leftW - 16), corrH - 48);
      ctx.clip();
      const fwdShift = (time * 130) % 72;
      ctx.strokeStyle = '#ffbe0b';
      ctx.lineWidth = 2.6;
      for (let row = 0; row < 3; row++) {
        const cy = topY + corrH * (0.24 + row * 0.26);
        for (let cx = sxStart + fwdShift; cx < sxFlip - 8; cx += 72) {
          const prog = (cx - sxStart) / Math.max(1, leftW);
          ctx.globalAlpha = 0.16 + prog * 0.34;
          ctx.beginPath();
          ctx.moveTo(cx - 10, cy - 14);
          ctx.lineTo(cx + 8, cy);
          ctx.lineTo(cx - 10, cy + 14);
          ctx.stroke();
        }
      }
      ctx.restore();

      // 5. Large drifting directional polarity chevrons in right half (showing NEW gravity pull!)
      ctx.save();
      ctx.beginPath();
      ctx.rect(sxFlip + 12, topY + 24, Math.max(0, rightW - 24), corrH - 48);
      ctx.clip();
      const dirSign = toInverted ? -1 : 1;
      const vertShift = (time * 95) % 86;
      ctx.strokeStyle = toCol;
      ctx.lineWidth = 3;
      for (let colIdx = 0; colIdx < 4; colIdx++) {
        const cx = sxFlip + rightW * (0.15 + colIdx * 0.24);
        for (let row = -1; row <= 6; row++) {
          const cy =
            toInverted
              ? botY - ((row * 86 + vertShift + colIdx * 24) % (corrH + 86))
              : topY + ((row * 86 + vertShift + colIdx * 24) % (corrH + 86));
          ctx.globalAlpha = 0.26;
          ctx.beginPath();
          ctx.moveTo(cx - 16, cy - dirSign * 10);
          ctx.lineTo(cx, cy + dirSign * 10);
          ctx.lineTo(cx + 16, cy - dirSign * 10);
          ctx.stroke();
        }
      }
      ctx.restore();

      // 6. Sharp entry & exit bracket rails (marking exact 2-second boundary edges)
      ctx.strokeStyle = fromCol;
      ctx.lineWidth = 2.5;
      ctx.globalAlpha = 0.72;
      ctx.setLineDash([12, 8]);
      ctx.beginPath();
      ctx.moveTo(sxStart, topY);
      ctx.lineTo(sxStart, botY);
      ctx.stroke();

      ctx.strokeStyle = toCol;
      ctx.beginPath();
      ctx.moveTo(sxEnd, topY);
      ctx.lineTo(sxEnd, botY);
      ctx.stroke();
      ctx.setLineDash([]);

      // 7. BLAZING MIDPOINT FLIP LASER CURTAIN at flipX (exact 1.0 s halfway mark!)
      ctx.globalAlpha = 1;
      // Wide luminous halo
      const haloGrad = ctx.createLinearGradient(sxFlip - 28, 0, sxFlip + 28, 0);
      haloGrad.addColorStop(0, `rgba(${toRgb}, 0)`);
      haloGrad.addColorStop(0.5, `rgba(${toRgb}, ${0.52 + beatPulse * 0.2})`);
      haloGrad.addColorStop(1, `rgba(${toRgb}, 0)`);
      ctx.fillStyle = haloGrad;
      ctx.fillRect(sxFlip - 28, topY, 56, corrH);

      // Oscillating plasma arc along the midpoint seam
      ctx.strokeStyle = toCol;
      ctx.shadowColor = toCol;
      ctx.shadowBlur = 18;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      for (let y = topY; y <= botY; y += 16) {
        const wave = Math.sin(y * 0.045 - time * 14 * dirSign) * 5;
        if (y === topY) ctx.moveTo(sxFlip + wave, y);
        else ctx.lineTo(sxFlip + wave, y);
      }
      ctx.stroke();

      // White-hot solid core line
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(sxFlip, topY);
      ctx.lineTo(sxFlip, botY);
      ctx.stroke();

      // Top & bottom flip gate emitter pylons
      ctx.shadowBlur = 14;
      ctx.fillStyle = '#111a2e';
      ctx.strokeStyle = toCol;
      ctx.lineWidth = 2;
      ctx.fillRect(sxFlip - 20, topY, 40, 14);
      ctx.strokeRect(sxFlip - 20, topY, 40, 14);
      ctx.fillRect(sxFlip - 20, botY - 14, 40, 14);
      ctx.strokeRect(sxFlip - 20, botY - 14, 40, 14);

      // 8. High-contrast floating banner pill centred at the midpoint flip gate
      const labelText = toInverted ? '▲  GRAVITY FLIP · UP  ▲' : '▼  GRAVITY FLIP · DOWN  ▼';
      ctx.shadowBlur = 12;
      ctx.shadowColor = toCol;
      ctx.font = '800 13px "Cabinet Grotesk", Satoshi, sans-serif';
      const pillW = Math.max(198, ctx.measureText(labelText).width + 28);
      const pillH = 28;
      const pillY = topY + 28;
      ctx.fillStyle = 'rgba(6, 12, 24, 0.92)';
      ctx.strokeStyle = toCol;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(sxFlip - pillW * 0.5, pillY, pillW, pillH, 7);
      ctx.fill();
      ctx.stroke();

      ctx.shadowBlur = 0;
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(labelText, sxFlip, pillY + pillH * 0.5 + 0.5);

      // 9. Live 2-second boundary progress bar along the corridor roof while the player is inside!
      if (playerInside) {
        const frac = Math.max(0, Math.min(1, (playerCenterX - b.startX) / (b.endX - b.startX)));
        const barW = 160;
        const barH = 6;
        const bx = sxFlip - barW * 0.5;
        const by = pillY + pillH + 7;
        ctx.fillStyle = 'rgba(6, 12, 24, 0.85)';
        ctx.fillRect(bx, by, barW, barH);
        ctx.fillStyle = frac < 0.5 ? '#ffbe0b' : toCol;
        ctx.fillRect(bx, by, barW * frac, barH);
        // Midpoint tick mark at exact 50% (1.0 s flip point)
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(bx + barW * 0.5 - 1, by - 2, 2, barH + 4);
      }

      ctx.restore();
    }
  }

  /**
   * Renders glowing paradigm transition portals for multi-paradigm levels (Level 7+):
   * marks the Runner -> Flight ignition gate with upward lift chevrons and a floating banner.
   */
  private drawModeTransitionPortals(
    ctx: CanvasRenderingContext2D,
    segments: ModeSegment[],
    cameraX: number,
    groundY: number,
    cameraYOffset: number,
    ceilingHeightPx: number,
    time: number,
    beatPulse: number,
  ): void {
    const viewLeft = cameraX - 240;
    const viewRight = cameraX + this.width + 240;
    const botY = groundY + cameraYOffset;
    const topY = groundY - (ceilingHeightPx - cameraYOffset);
    const corrH = botY - topY;

    for (let i = 1; i < segments.length; i++) {
      const seg = segments[i];
      if (seg.startX < viewLeft || seg.startX > viewRight) continue;
      const sx = seg.startX - cameraX;
      const col = seg.mode === 'flight' ? '#ffb703' : '#00f0ff';
      const rgb = seg.mode === 'flight' ? '255, 183, 3' : '0, 240, 255';

      ctx.save();
      // Luminous energy curtain
      const curtain = ctx.createLinearGradient(sx - 60, 0, sx + 90, 0);
      curtain.addColorStop(0, `rgba(${rgb}, 0)`);
      curtain.addColorStop(0.4, `rgba(${rgb}, ${0.32 + beatPulse * 0.16})`);
      curtain.addColorStop(1, `rgba(${rgb}, 0)`);
      ctx.fillStyle = curtain;
      ctx.fillRect(sx - 60, topY, 150, corrH);

      // Rising anti-gravity launch chevrons inside the portal column
      const shift = (time * 110) % 52;
      ctx.strokeStyle = col;
      ctx.lineWidth = 2.4;
      for (let y = botY - shift; y > topY + 46; y -= 52) {
        ctx.globalAlpha = 0.45;
        ctx.beginPath();
        ctx.moveTo(sx - 18, y + 8);
        ctx.lineTo(sx, y - 8);
        ctx.lineTo(sx + 18, y + 8);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;

      // Crisp white-gold portal seam
      ctx.strokeStyle = '#ffffff';
      ctx.shadowColor = col;
      ctx.shadowBlur = 16;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(sx, topY);
      ctx.lineTo(sx, botY);
      ctx.stroke();

      // Overhead banner pill
      const label = seg.portalLabel ? `▲  ${seg.portalLabel}  ▲` : '▲  MODE SHIFT  ▲';
      ctx.font = '800 13px "Cabinet Grotesk", Satoshi, sans-serif';
      const pillW = Math.max(220, ctx.measureText(label).width + 28);
      const pillH = 28;
      const pillY = topY + 26;
      ctx.fillStyle = 'rgba(12, 8, 22, 0.92)';
      ctx.strokeStyle = col;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(sx - pillW * 0.5, pillY, pillW, pillH, 7);
      ctx.fill();
      ctx.stroke();

      ctx.shadowBlur = 0;
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, sx, pillY + pillH * 0.5 + 0.5);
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
    worldTheme: WorldTheme = 'neon-circuit',
    lethalBounds = false,
    lethalStartWorldX?: number,
  ): void {
    const floorH = h - groundY + 24;
    const floorGrad = ctx.createLinearGradient(0, groundY, 0, h);
    if (worldTheme === 'solar-forge') {
      floorGrad.addColorStop(0, lethalBounds ? '#341009' : '#220e09');
      floorGrad.addColorStop(1, '#090302');
    } else if (worldTheme === 'cryo-spire') {
      floorGrad.addColorStop(0, '#0a1f3a');
      floorGrad.addColorStop(1, '#030914');
    } else if (worldTheme === 'void-prism') {
      floorGrad.addColorStop(0, '#1c0c38');
      floorGrad.addColorStop(1, '#060211');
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

    // Crisp glowing neon ground horizon line (serrated hazard teeth when floor is lethal)
    const hazardStroke =
      worldTheme === 'void-prism' ? '#ff2d9b' : worldTheme === 'cryo-spire' ? '#ff3888' : '#ff3b1f';
    const hazardFill =
      worldTheme === 'void-prism' ? '#2c0732' : worldTheme === 'cryo-spire' ? '#240928' : '#2d0905';
    const hazardGlow =
      worldTheme === 'void-prism' ? '#ff4fd8' : worldTheme === 'cryo-spire' ? '#ff4da6' : '#ff4d2e';
    const lethalClipStartX =
      lethalStartWorldX !== undefined ? Math.max(-16, lethalStartWorldX - cameraX) : -16;
    if (lethalBounds && lethalClipStartX < w + 16) {
      ctx.save();
      if (lethalStartWorldX !== undefined) {
        ctx.beginPath();
        ctx.rect(lethalClipStartX, groundY - 24, w + 32 - lethalClipStartX, 44);
        ctx.clip();
      }
      const toothW = 22;
      const toothH = 8;
      const toothOff = -((cameraX % toothW) + toothW) % toothW;
      ctx.globalAlpha = 0.92;
      ctx.fillStyle = hazardFill;
      ctx.strokeStyle = hazardStroke;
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
      ctx.shadowColor = hazardStroke;
      ctx.shadowBlur = 14 + beatPulse * 10;
      ctx.strokeStyle = hazardGlow;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(lethalClipStartX, groundY);
      ctx.lineTo(w + 16, groundY);
      ctx.stroke();
      ctx.restore();

      if (lethalClipStartX > -16) {
        ctx.globalAlpha = 1;
        ctx.shadowColor = zone.accent;
        ctx.shadowBlur = 12 + beatPulse * 10;
        ctx.strokeStyle = zone.accent;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(-16, groundY);
        ctx.lineTo(lethalClipStartX, groundY);
        ctx.stroke();
      }
      ctx.restore();
      return;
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

  /**
   * Renders the glowing walkable upper ceiling rail for Cyber Spider Mode (Level 13 Act I).
   */
  private drawSpiderCeilingRail(
    ctx: CanvasRenderingContext2D,
    w: number,
    groundY: number,
    ceilingHeightPx: number,
    endWorldX: number,
    cameraX: number,
    cameraYOffset: number,
    zone: ZoneTheme,
    beatPulse: number,
  ): void {
    const ceilY = groundY - ceilingHeightPx + cameraYOffset;
    const sx0 = Math.max(-20, -cameraX);
    const sx1 = Math.min(w + 20, endWorldX - cameraX);
    if (sx1 <= sx0) return;

    ctx.save();
    const deckH = 26;
    const deckGrad = ctx.createLinearGradient(0, ceilY - deckH, 0, ceilY);
    deckGrad.addColorStop(0, 'rgba(6, 10, 26, 0.25)');
    deckGrad.addColorStop(1, 'rgba(26, 8, 34, 0.92)');
    ctx.fillStyle = deckGrad;
    ctx.fillRect(sx0, ceilY - deckH, sx1 - sx0, deckH);

    ctx.strokeStyle = '#ff2d78';
    ctx.shadowColor = zone.accent;
    ctx.shadowBlur = 14 + beatPulse * 8;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(sx0, ceilY);
    ctx.lineTo(sx1, ceilY);
    ctx.stroke();

    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(sx0, ceilY - 0.5);
    ctx.lineTo(sx1, ceilY - 0.5);
    ctx.stroke();
    ctx.restore();
  }

  /**
   * Renders blazing vertical neon teleport laser beams fired on every Cyber Spider click.
   */
  private drawSpiderBeams(
    ctx: CanvasRenderingContext2D,
    beams: NonNullable<RenderFrameInput['spiderBeams']>,
    cameraX: number,
    groundY: number,
    cameraYOffset: number,
  ): void {
    for (const b of beams) {
      const alpha = Math.max(0, Math.min(1, b.life / Math.max(0.01, b.maxLife)));
      const sx = b.x - cameraX;
      const sy1 = groundY - (b.y1 - cameraYOffset);
      const sy2 = groundY - (b.y2 - cameraYOffset);
      ctx.save();
      ctx.globalAlpha = alpha;
      // Wide neon glow beam
      ctx.strokeStyle = b.color;
      ctx.shadowColor = b.color;
      ctx.shadowBlur = 22;
      ctx.lineWidth = 12 * alpha;
      ctx.beginPath();
      ctx.moveTo(sx, sy1);
      ctx.lineTo(sx, sy2);
      ctx.stroke();
      // Razor white core line
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3.5 * alpha;
      ctx.beginPath();
      ctx.moveTo(sx, sy1);
      ctx.lineTo(sx, sy2);
      ctx.stroke();
      // Bright endpoint flares
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(sx, sy1, 7 * alpha, 0, Math.PI * 2);
      ctx.arc(sx, sy2, 9 * alpha, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  /**
   * Renders the articulated 6-legged mechanical Cyber Spider sprite for Spider Mode (Level 13 Act I).
   * Legs rapidly scuttle along whichever wall the spider is clinging to (floor or ceiling)!
   */
  private drawSpiderPlayer(
    ctx: CanvasRenderingContext2D,
    player: PlayerState,
    cameraX: number,
    groundY: number,
    cameraYOffset: number,
    zone: ZoneTheme,
    rewindMode: 'none' | 'rewinding' | 'hold',
    holdRemaining: number,
    time: number,
  ): void {
    const half = player.size * 0.5;
    const cx = player.x - cameraX + half;
    const cy = groundY - (player.y - cameraYOffset) - half;
    const inverted = player.gravityDirection === -1;
    const primary = inverted ? '#ff2d78' : '#00f5d4';
    const secondary = inverted ? '#ffbe0b' : '#c084fc';

    // Compact glowing trail behind the scuttling spider
    if (player.trail.length > 1 && rewindMode !== 'rewinding') {
      ctx.save();
      for (let i = 0; i < player.trail.length; i++) {
        const pt = player.trail[i];
        const ratio = i / player.trail.length;
        const tx = pt.x - cameraX + half;
        const ty = groundY - (pt.y - cameraYOffset) - half;
        ctx.globalAlpha = ratio * 0.24;
        ctx.fillStyle = primary;
        ctx.beginPath();
        ctx.arc(tx, ty, 5 + ratio * 7, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Shrinking ready ring while holding at checkpoint
    if (rewindMode === 'hold' && holdRemaining > 0) {
      ctx.save();
      const progress = Math.max(0, Math.min(1, holdRemaining));
      ctx.strokeStyle = '#00f5a0';
      ctx.shadowColor = '#00f5a0';
      ctx.shadowBlur = 12;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(cx, cy, half + 10 + progress * 26, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - progress));
      ctx.stroke();
      ctx.restore();
    }

    ctx.save();
    ctx.translate(cx, cy);
    if (rewindMode === 'rewinding') ctx.globalAlpha = 0.78;
    // Flip cleanly upside-down when clinging to the ceiling or block undersides!
    ctx.scale(1 + player.squash * 0.14, (inverted ? -1 : 1) * (1 - player.squash * 0.14));

    const scuttle = time * 26;

    // 1. Six articulated cyber-spider legs (3 front, 3 rear, stepping rapidly on the surface!)
    ctx.strokeStyle = primary;
    ctx.shadowColor = primary;
    ctx.shadowBlur = 10;
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const legSpecs = [
      { ax: -11, kx: -21, ky: -4, fx: -23, fy: half, ph: 0 },
      { ax: -5, kx: -12, ky: -2, fx: -12, fy: half, ph: 2.1 },
      { ax: 2, kx: -2, ky: 0, fx: -2, fy: half, ph: 4.2 },
      { ax: 6, kx: 11, ky: -2, fx: 10, fy: half, ph: 1.0 },
      { ax: 11, kx: 20, ky: -5, fx: 20, fy: half, ph: 3.1 },
      { ax: 13, kx: 24, ky: 0, fx: 25, fy: half - 2, ph: 5.2 },
    ];
    for (const leg of legSpecs) {
      const lift = player.grounded ? Math.max(0, Math.sin(scuttle + leg.ph)) * 6 : 4;
      const stride = player.grounded ? Math.cos(scuttle + leg.ph) * 4 : 0;
      ctx.beginPath();
      ctx.moveTo(leg.ax, 2);
      ctx.lineTo(leg.kx + stride * 0.5, leg.ky - lift * 0.5);
      ctx.lineTo(leg.fx + stride, leg.fy - lift);
      ctx.stroke();
    }

    // 2. Armored obsidian octagonal arachnid carapace
    ctx.fillStyle = '#090717';
    ctx.strokeStyle = player.flipFlash > 0.2 ? '#ffffff' : primary;
    ctx.lineWidth = 2.6;
    ctx.shadowColor = primary;
    ctx.shadowBlur = 14 + player.flipFlash * 12;
    ctx.beginPath();
    ctx.moveTo(-16, 4);
    ctx.lineTo(-14, -10);
    ctx.lineTo(0, -15);
    ctx.lineTo(15, -9);
    ctx.lineTo(18, 3);
    ctx.lineTo(11, 10);
    ctx.lineTo(-11, 10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 3. Glowing neon abdomen power core + dorsal stripe
    ctx.shadowBlur = 0;
    ctx.fillStyle = secondary;
    ctx.beginPath();
    ctx.arc(-6, -3, 4.2, 0, Math.PI * 2);
    ctx.fill();

    // 4. Four fierce glowing cyber-spider optic eyes & mandibles facing right!
    ctx.fillStyle = '#ffffff';
    ctx.shadowColor = zone.accent;
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.arc(8, -4, 3.2, 0, Math.PI * 2);
    ctx.arc(13, -1, 2.2, 0, Math.PI * 2);
    ctx.arc(5, -7, 1.8, 0, Math.PI * 2);
    ctx.fill();

    // Glowing cyber fangs
    ctx.strokeStyle = secondary;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(15, 4);
    ctx.lineTo(20, 9);
    ctx.moveTo(12, 6);
    ctx.lineTo(16, 11);
    ctx.stroke();

    ctx.restore();
  }

  /**
   * Renders the glowing upside-down ceiling track for Runner-mode inverted gravity zones (Level 12+),
   * spanning strictly between the invert entry portal and the normal-gravity return portal.
   */
  private drawInvertedRunnerCeiling(
    ctx: CanvasRenderingContext2D,
    w: number,
    groundY: number,
    ceilingHeightPx: number,
    boundaries: NonNullable<LevelDefinition['gravityBoundaries']>,
    cameraX: number,
    cameraYOffset: number,
    zone: ZoneTheme,
    beatPulse: number,
    time: number,
  ): void {
    const ceilY = groundY - ceilingHeightPx + cameraYOffset;
    for (let i = 0; i < boundaries.length; i++) {
      if (boundaries[i].toGravityDirection !== -1) continue;
      const startWorldX = boundaries[i].startX;
      const endWorldX = i + 1 < boundaries.length ? boundaries[i + 1].endX : startWorldX + 12000;
      const sx0 = Math.max(-20, startWorldX - cameraX);
      const sx1 = Math.min(w + 20, endWorldX - cameraX);
      if (sx1 <= sx0) continue;

      ctx.save();
      // Subtle translucent dark deck strip above the ceiling rail
      const deckH = 26;
      const deckGrad = ctx.createLinearGradient(0, ceilY - deckH, 0, ceilY);
      deckGrad.addColorStop(0, 'rgba(6, 12, 32, 0.25)');
      deckGrad.addColorStop(1, 'rgba(18, 12, 46, 0.88)');
      ctx.fillStyle = deckGrad;
      ctx.fillRect(sx0, ceilY - deckH, sx1 - sx0, deckH);

      // Subtle rising anti-gravity filaments inside the inverted zone
      ctx.strokeStyle = 'rgba(192, 132, 252, 0.16)';
      ctx.lineWidth = 1.3;
      const step = 96;
      const firstLineX = Math.floor((cameraX + sx0) / step) * step;
      for (let wx = firstLineX; wx <= cameraX + sx1; wx += step) {
        if (wx < startWorldX || wx > endWorldX) continue;
        const lx = wx - cameraX;
        const phase = ((time * 90 + (wx % 193)) % (ceilingHeightPx - 40));
        const ly = groundY - phase;
        ctx.beginPath();
        ctx.moveTo(lx, ly);
        ctx.lineTo(lx, Math.max(ceilY + 4, ly - 32));
        ctx.stroke();
      }

      // Glowing neon magenta-cyan ceiling runner rail
      ctx.strokeStyle = '#c084fc';
      ctx.shadowColor = zone.accent;
      ctx.shadowBlur = 14 + beatPulse * 8;
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(sx0, ceilY);
      ctx.lineTo(sx1, ceilY);
      ctx.stroke();

      // Bright white core specular highlight along rail
      ctx.shadowBlur = 0;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(sx0, ceilY - 0.5);
      ctx.lineTo(sx1, ceilY - 0.5);
      ctx.stroke();
      ctx.restore();
    }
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
    worldTheme: WorldTheme = 'solar-forge',
    lethalBounds = false,
    startWorldX?: number,
  ): void {
    const startScreenX = startWorldX !== undefined ? startWorldX - cameraX : -16;
    if (startScreenX > w + 24) return;
    const ceilScreenY = groundY - (ceilingHeightPx - cameraYOffset);
    const beamH = 26;
    const isCryo = worldTheme === 'cryo-spire';
    const isVoid = worldTheme === 'void-prism';
    const hazardStroke = isVoid ? '#ff2d9b' : isCryo ? '#ff3888' : '#ff3b1f';
    const hazardFill = isVoid ? '#2c0732' : isCryo ? '#240928' : '#2d0905';
    const hazardGlow = isVoid ? '#ff4fd8' : isCryo ? '#ff4da6' : '#ff4d2e';
    ctx.save();
    if (startWorldX !== undefined) {
      ctx.beginPath();
      ctx.rect(Math.max(-16, startScreenX), ceilScreenY - beamH - 12, w + 40, beamH + 40);
      ctx.clip();
    }

    // Heavy overhead girder above the flight corridor
    const girderGrad = ctx.createLinearGradient(0, ceilScreenY - beamH, 0, ceilScreenY);
    if (isVoid) {
      girderGrad.addColorStop(0, 'rgba(12, 4, 28, 0.96)');
      girderGrad.addColorStop(1, '#240d46');
    } else if (isCryo) {
      girderGrad.addColorStop(0, 'rgba(6, 15, 34, 0.94)');
      girderGrad.addColorStop(1, '#10284a');
    } else {
      girderGrad.addColorStop(0, 'rgba(18, 7, 5, 0.92)');
      girderGrad.addColorStop(1, lethalBounds ? '#341009' : '#2a110a');
    }
    ctx.fillStyle = girderGrad;
    ctx.fillRect(-16, ceilScreenY - beamH, w + 32, beamH);

    // Repeating riveted industrial support ribs scrolling with cameraX
    const ribSpan = 88;
    const offset = -((cameraX % ribSpan) + ribSpan) % ribSpan;
    ctx.fillStyle = isVoid
      ? 'rgba(192, 132, 252, 0.28)'
      : isCryo
        ? 'rgba(56, 232, 255, 0.24)'
        : lethalBounds
          ? 'rgba(255, 77, 46, 0.28)'
          : 'rgba(255, 159, 28, 0.2)';
    for (let x = offset - ribSpan; x <= w + ribSpan; x += ribSpan) {
      ctx.fillRect(x, ceilScreenY - beamH + 4, 14, beamH - 8);
    }

    // Downward plasma hazard teeth when ceiling is lethal
    if (lethalBounds) {
      const toothW = 22;
      const toothH = 8;
      const toothOff = -((cameraX % toothW) + toothW) % toothW;
      ctx.fillStyle = hazardFill;
      ctx.strokeStyle = hazardStroke;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      for (let tx = toothOff - toothW; tx <= w + toothW; tx += toothW) {
        ctx.moveTo(tx, ceilScreenY);
        ctx.lineTo(tx + toothW * 0.5, ceilScreenY + toothH);
        ctx.lineTo(tx + toothW, ceilScreenY);
      }
      ctx.fill();
      ctx.stroke();

      ctx.shadowColor = hazardStroke;
      ctx.shadowBlur = 14 + beatPulse * 10;
      ctx.strokeStyle = hazardGlow;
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

  private drawRouteMarkers(
    ctx: CanvasRenderingContext2D,
    markers: RouteMarker[],
    cameraX: number,
    groundY: number,
    cameraYOffset: number,
    time: number,
  ): void {
    const viewRight = cameraX + this.width + 180;
    const viewLeft = cameraX - 180;

    for (const m of markers) {
      if (m.x < viewLeft || m.x > viewRight) continue;
      const sx = m.x - cameraX;
      const sy = groundY - (m.y - cameraYOffset) + Math.sin(time * 3.5 + m.x * 0.01) * 4;
      const isHard = m.variant === 'hard';
      const stroke = isHard ? '#00f5a0' : '#38e8ff';
      const badgeW = isHard ? 104 : 92;
      const badgeH = 24;

      ctx.save();
      ctx.fillStyle = isHard ? 'rgba(6, 32, 26, 0.86)' : 'rgba(8, 22, 44, 0.82)';
      ctx.strokeStyle = stroke;
      ctx.shadowColor = stroke;
      ctx.shadowBlur = isHard ? 10 : 6;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(sx - badgeW * 0.5, sy - badgeH * 0.5, badgeW, badgeH, 6);
      ctx.fill();
      ctx.stroke();

      ctx.shadowBlur = 0;
      ctx.font = '700 11px "Cabinet Grotesk", Satoshi, sans-serif';
      ctx.fillStyle = isHard ? '#7efcd0' : '#a5f3fc';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(m.label, sx, sy + 0.5);
      ctx.restore();
    }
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
      const isDebug = Boolean(cp.isDebug);
      const color = isDebug ? '#ffbe0b' : cp.activated ? '#00f5a0' : '#00f0ff';

      // Route-gated flight checkpoint (or flight debug checkpoint): spans strictly [minY, maxY]
      if (cp.minY !== undefined && cp.maxY !== undefined) {
        const botScreenY = groundY - (cp.minY - cameraYOffset);
        const topScreenY = groundY - (cp.maxY - cameraYOffset);
        const spanH = Math.max(40, botScreenY - topScreenY);
        const midScreenY = (topScreenY + botScreenY) * 0.5;
        const gateCol = isDebug ? '#ffbe0b' : '#00f5a0';

        ctx.save();
        const curtainGrad = ctx.createLinearGradient(sx - 18, midScreenY, sx + 18, midScreenY);
        curtainGrad.addColorStop(0, 'rgba(0, 0, 0, 0)');
        curtainGrad.addColorStop(
          0.5,
          isDebug
            ? 'rgba(255, 190, 11, 0.26)'
            : cp.activated
              ? 'rgba(0, 245, 160, 0.34)'
              : 'rgba(0, 245, 160, 0.22)',
        );
        curtainGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = curtainGrad;
        ctx.fillRect(sx - 18, topScreenY, 36, spanH);

        ctx.strokeStyle = gateCol;
        ctx.lineWidth = cp.activated ? 3 : 2;
        ctx.shadowColor = gateCol;
        ctx.shadowBlur = 14;
        if (isDebug) ctx.setLineDash([7, 5]);
        ctx.beginPath();
        ctx.moveTo(sx, topScreenY + 4);
        ctx.lineTo(sx, botScreenY - 4);
        ctx.stroke();
        ctx.setLineDash([]);

        // Top & bottom emitter caps framing the gate
        ctx.fillStyle = isDebug ? '#2b1c06' : '#0b2238';
        ctx.fillRect(sx - 14, topScreenY, 28, 7);
        ctx.strokeRect(sx - 14, topScreenY, 28, 7);
        ctx.fillRect(sx - 14, botScreenY - 7, 28, 7);
        ctx.strokeRect(sx - 14, botScreenY - 7, 28, 7);

        // Beacon: amber circular target reticle for debug, rotated diamond for standard
        const floatY = midScreenY + Math.sin(time * 4 + cp.index) * 5;
        ctx.translate(sx, floatY);
        if (isDebug) {
          ctx.fillStyle = '#2b1c06';
          ctx.strokeStyle = '#ffbe0b';
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.arc(0, 0, 12, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.strokeStyle = '#fff3b0';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(-6, 0);
          ctx.lineTo(6, 0);
          ctx.moveTo(0, -6);
          ctx.lineTo(0, 6);
          ctx.stroke();
        } else {
          ctx.rotate(Math.PI / 4);
          ctx.fillStyle = cp.activated ? '#00f5a0' : '#082436';
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 2;
          ctx.fillRect(-10, -10, 20, 20);
          ctx.strokeRect(-10, -10, 20, 20);
        }
        ctx.restore();

        // Compact CP / DBG pill
        ctx.save();
        ctx.font = '700 11px Satoshi, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const labelY = midScreenY - 26;
        ctx.fillStyle = isDebug ? 'rgba(38, 24, 4, 0.9)' : 'rgba(6, 16, 30, 0.85)';
        ctx.strokeStyle = gateCol;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.roundRect(sx - 24, labelY - 10, 48, 20, 5);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = isDebug ? '#ffe066' : cp.activated ? '#00f5a0' : '#e8f4ff';
        ctx.fillText(cp.label, sx, labelY + 0.5);
        ctx.restore();
        continue;
      }

      const baseY = groundY + cameraYOffset;
      const beamH = 260;

      ctx.save();

      // Translucent vertical energy curtain
      const beamGrad = ctx.createLinearGradient(sx, baseY, sx, baseY - beamH);
      beamGrad.addColorStop(
        0,
        isDebug
          ? 'rgba(255, 190, 11, 0.34)'
          : cp.activated
            ? 'rgba(0, 245, 160, 0.36)'
            : 'rgba(0, 240, 255, 0.25)',
      );
      beamGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = beamGrad;
      ctx.fillRect(sx - 18, baseY - beamH, 36, beamH);

      // Central holographic laser spine (dashed amber for debug, solid for standard)
      ctx.strokeStyle = color;
      ctx.lineWidth = cp.activated ? 3 : 2;
      ctx.shadowColor = color;
      ctx.shadowBlur = 14;
      if (isDebug) ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.moveTo(sx, baseY);
      ctx.lineTo(sx, baseY - beamH + 20);
      ctx.stroke();
      ctx.setLineDash([]);

      // Base emitter pedestal
      ctx.fillStyle = isDebug ? '#2b1c06' : '#101830';
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.fillRect(sx - 20, baseY - 10, 40, 10);
      ctx.strokeRect(sx - 20, baseY - 10, 40, 10);

      // Floating beacon (amber target reticle for debug, diamond for standard)
      const floatY = baseY - 145 + Math.sin(time * 4 + cp.index) * 6;
      ctx.translate(sx, floatY);
      if (isDebug) {
        ctx.fillStyle = '#2b1c06';
        ctx.strokeStyle = '#ffbe0b';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(0, 0, 14, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = '#fff3b0';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(-7, 0);
        ctx.lineTo(7, 0);
        ctx.moveTo(0, -7);
        ctx.lineTo(0, 7);
        ctx.stroke();
      } else {
        ctx.rotate(Math.PI / 4);
        ctx.fillStyle = cp.activated ? '#00f5a0' : '#0c1a36';
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.fillRect(-12, -12, 24, 24);
        ctx.strokeRect(-12, -12, 24, 24);
      }
      ctx.restore();

      // Readable checkpoint label pill above beacon
      ctx.save();
      ctx.font = '700 12px Satoshi, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const labelY = baseY - 182;
      ctx.fillStyle = isDebug ? 'rgba(38, 24, 4, 0.9)' : 'rgba(7, 11, 26, 0.85)';
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(sx - 28, labelY - 11, 56, 22, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = isDebug ? '#ffe066' : cp.activated ? '#00f5a0' : '#e8f4ff';
      ctx.fillText(cp.label, sx, labelY + 0.5);
      ctx.restore();
    }
  }

  private drawSpeedBoosts(
    ctx: CanvasRenderingContext2D,
    boosts: NonNullable<LevelDefinition['speedBoosts']>,
    cameraX: number,
    groundY: number,
    cameraYOffset: number,
    time: number,
    beatPulse: number,
  ): void {
    const viewW = this.width;
    for (const sb of boosts) {
      if (sb.collected) continue;
      const sx = sb.x - cameraX;
      if (sx < -90 || sx > viewW + 90) continue;

      const bob = Math.sin(time * 4.4 + sb.id * 1.4) * 5;
      const sy = groundY - sb.y + cameraYOffset + bob;
      const floorY = groundY + cameraYOffset;
      const pulse = 1 + beatPulse * 0.14;

      ctx.save();

      // Subtle vertical emerald-cyan floor beacon ray so upcoming boosts read from afar
      const rayGrad = ctx.createLinearGradient(sx, floorY, sx, sy - 34);
      rayGrad.addColorStop(0, 'rgba(0, 245, 160, 0.24)');
      rayGrad.addColorStop(0.55, 'rgba(0, 240, 255, 0.1)');
      rayGrad.addColorStop(1, 'rgba(0, 240, 255, 0)');
      ctx.fillStyle = rayGrad;
      ctx.fillRect(sx - 12, sy - 34, 24, Math.max(0, floorY - (sy - 34)));

      ctx.translate(sx, sy);

      // Outer radial plasma aura
      const aura = ctx.createRadialGradient(0, 0, 6, 0, 0, 44 * pulse);
      aura.addColorStop(0, 'rgba(0, 245, 160, 0.65)');
      aura.addColorStop(0.45, 'rgba(0, 240, 255, 0.26)');
      aura.addColorStop(1, 'rgba(0, 240, 255, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(0, 0, 44 * pulse, 0, Math.PI * 2);
      ctx.fill();

      // Counter-rotating dashed turbine ring
      ctx.save();
      ctx.rotate(time * 2.8);
      ctx.strokeStyle = '#00f5a0';
      ctx.lineWidth = 2.6;
      ctx.shadowColor = '#00f5a0';
      ctx.shadowBlur = 14;
      ctx.setLineDash([12, 7]);
      ctx.beginPath();
      ctx.arc(0, 0, 24 * pulse, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      // Solid inner core disk
      ctx.fillStyle = '#041c24';
      ctx.strokeStyle = '#00f0ff';
      ctx.lineWidth = 2.4;
      ctx.shadowColor = '#00f0ff';
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.arc(0, 0, 17, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Twin animated forward warp chevrons (▶▶)
      const shift = Math.sin(time * 9) * 1.8;
      ctx.fillStyle = '#ffffff';
      for (const ox of [-6 + shift, 3 + shift]) {
        ctx.beginPath();
        ctx.moveTo(ox - 3, -7);
        ctx.lineTo(ox + 6, 0);
        ctx.lineTo(ox - 3, 7);
        ctx.lineTo(ox - 0.5, 0);
        ctx.closePath();
        ctx.fill();
      }

      // Crisp floating BOOST tag above ring
      ctx.shadowBlur = 0;
      ctx.font = '800 10px "Cabinet Grotesk", "Satoshi", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = 'rgba(3, 18, 26, 0.88)';
      ctx.strokeStyle = '#00f5a0';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(-29, -46, 58, 17, 5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#7dffcf';
      ctx.fillText('⚡ BOOST', 0, -37.2);

      ctx.restore();
    }
  }

  private drawFuelCells(
    ctx: CanvasRenderingContext2D,
    cells: NonNullable<LevelDefinition['fuelCells']>,
    cameraX: number,
    groundY: number,
    cameraYOffset: number,
    time: number,
    beatPulse: number,
  ): void {
    const viewLeft = cameraX - 80;
    const viewRight = cameraX + this.width + 80;

    for (const cell of cells) {
      if (cell.collected || cell.x < viewLeft || cell.x > viewRight) continue;
      const sx = cell.x - cameraX;
      const bob = Math.sin(time * 4.4 + cell.id * 1.7) * 6;
      const sy = groundY - (cell.y - cameraYOffset) + bob;

      ctx.save();
      ctx.translate(sx, sy);

      // Soft emerald-gold radial beacon halo
      const haloR = 34 + beatPulse * 8;
      const halo = ctx.createRadialGradient(0, 0, 4, 0, 0, haloR);
      halo.addColorStop(0, 'rgba(0, 245, 160, 0.55)');
      halo.addColorStop(0.55, 'rgba(255, 209, 102, 0.2)');
      halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(0, 0, haloR, 0, Math.PI * 2);
      ctx.fill();

      // Rotating neon outer containment ring
      ctx.save();
      ctx.rotate(time * 2.4 + cell.id);
      ctx.strokeStyle = '#00f5a0';
      ctx.shadowColor = '#00f5a0';
      ctx.shadowBlur = 12;
      ctx.lineWidth = 2.2;
      ctx.setLineDash([10, 6]);
      ctx.beginPath();
      ctx.arc(0, 0, 22, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      // Sleek hexagonal/cylindrical plasma fuel canister body
      ctx.fillStyle = '#082026';
      ctx.strokeStyle = '#ffd166';
      ctx.shadowColor = '#ffd166';
      ctx.shadowBlur = 10;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-11, -15, 22, 30, 5);
      ctx.fill();
      ctx.stroke();

      // Top & bottom metallic battery caps
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#ffd166';
      ctx.fillRect(-6, -18, 12, 3.5);
      ctx.fillRect(-6, 14.5, 12, 3.5);

      // 3 glowing internal emerald energy bars
      ctx.fillStyle = '#00f5a0';
      ctx.shadowColor = '#00f5a0';
      ctx.shadowBlur = 8;
      ctx.fillRect(-7, -10, 14, 5);
      ctx.fillRect(-7, -2.5, 14, 5);
      ctx.fillRect(-7, 5, 14, 5);

      // Crisp floating FUEL tag above canister
      ctx.shadowBlur = 0;
      ctx.font = '800 9px Satoshi, sans-serif';
      ctx.fillStyle = '#d8ffef';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.fillText('FUEL', 0, -24);

      ctx.restore();
    }
  }

  /**
   * Level 10 Event Horizon black-hole singularity sky:
   * Overscanned relativistic space gradient, lensed starfield, and deep cosmic nebula glow
   * (the active singularity itself sweeps to the left behind the player after the 5 s supernova intro).
   */
  private drawEventHorizonSky(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    groundY: number,
    frame: RenderFrameInput,
    isIntro = false,
  ): void {
    const overscan = Math.max(w, h) * 0.65;
    const grad = ctx.createLinearGradient(0, -overscan * 0.5, 0, groundY + overscan * 0.3);
    grad.addColorStop(0, frame.zone.skyTop);
    grad.addColorStop(0.65, frame.zone.skyBottom);
    grad.addColorStop(1, '#06030d');
    ctx.fillStyle = grad;
    ctx.fillRect(-overscan, -overscan, w + overscan * 2, h + overscan * 2);

    // Gravitational-lensed starfield
    const starScroll = frame.cameraX * 0.025;
    ctx.save();
    for (let i = 0; i < 72; i++) {
      const sx = (((i * 211 + 43 - starScroll) % (w + 300)) + (w + 300)) % (w + 300) - 150;
      const sy = ((i * 109 + 19) % Math.max(220, groundY + 120)) - 60;
      const alpha = 0.3 + (i % 4) * 0.16;
      ctx.fillStyle = i % 5 === 0 ? `${frame.zone.accent}` : `rgba(225, 236, 255, ${alpha.toFixed(2)})`;
      ctx.globalAlpha = alpha;
      const sz = i % 3 === 0 ? 2.4 : 1.5;
      ctx.fillRect(sx, sy, sz, sz);
    }
    ctx.restore();

    // Subtle cosmic accretion nebula wash across the mid-horizon
    if (!isIntro) {
      const nebX = w * 0.52;
      const nebY = groundY * 0.48;
      const nebGrad = ctx.createRadialGradient(nebX, nebY, 16, nebX, nebY, w * 0.48);
      nebGrad.addColorStop(0, `${frame.zone.accent}1f`);
      nebGrad.addColorStop(0.45, `${frame.zone.accentSecondary}14`);
      nebGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = nebGrad;
      ctx.fillRect(0, 0, w, groundY);
    }
  }

  /**
   * The hungry chasing Event Horizon Black Hole trailing behind the player on the left side of the
   * viewport during Level 10 — flares brightly whenever it devours a passed obstacle block!
   */
  private drawChasingBlackHole(
    ctx: CanvasRenderingContext2D,
    bhX: number,
    bhY: number,
    baseRadius: number,
    time: number,
    beatPulse: number,
    feedingPulse: number,
    zone: ZoneTheme,
  ): void {
    const bhR = Math.max(32, Math.min(72, baseRadius)) + beatPulse * 3.5 + feedingPulse * 8;

    ctx.save();

    // Relativistic gravitational suction halo (flares golden-violet when eating a block!)
    const haloGrad = ctx.createRadialGradient(bhX, bhY, bhR * 0.8, bhX, bhY, bhR * (3.1 + feedingPulse * 0.7));
    haloGrad.addColorStop(0, feedingPulse > 0.1 ? 'rgba(255, 224, 130, 0.82)' : `${zone.accent}99`);
    haloGrad.addColorStop(0.32, `${zone.accentSecondary}55`);
    haloGrad.addColorStop(0.66, 'rgba(88, 28, 135, 0.2)');
    haloGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = haloGrad;
    ctx.beginPath();
    ctx.arc(bhX, bhY, bhR * (3.1 + feedingPulse * 0.7), 0, Math.PI * 2);
    ctx.fill();

    // Incoming spiral tidal suction filaments pulled leftward into the singularity
    ctx.save();
    ctx.translate(bhX, bhY);
    for (let i = 0; i < 10; i++) {
      const a0 = (i / 10) * Math.PI * 2 + time * 1.45;
      const rOuter = bhR * (2.4 + (i % 3) * 0.35);
      const rInner = bhR * 1.05;
      ctx.strokeStyle = i % 2 === 0 ? `${zone.accent}66` : 'rgba(192, 132, 252, 0.5)';
      ctx.lineWidth = 1.6 + feedingPulse * 1.2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a0) * rOuter, Math.sin(a0) * rOuter);
      ctx.quadraticCurveTo(
        Math.cos(a0 + 0.55) * (rOuter * 0.6),
        Math.sin(a0 + 0.55) * (rOuter * 0.6),
        Math.cos(a0 + 0.95) * rInner,
        Math.sin(a0 + 0.95) * rInner,
      );
      ctx.stroke();
    }
    ctx.restore();

    // Back half of tilted relativistic accretion disk
    ctx.save();
    ctx.translate(bhX, bhY);
    ctx.rotate(-0.28);
    for (let ring = 0; ring < 3; ring++) {
      const rx = bhR * (1.85 + ring * 0.38);
      const ry = bhR * (0.48 + ring * 0.14);
      ctx.strokeStyle = ring === 0 ? '#fff3d6' : ring === 1 ? zone.accent : zone.accentSecondary;
      ctx.lineWidth = (ring === 0 ? 4.8 : ring === 1 ? 3.2 : 2) + feedingPulse * 1.8;
      ctx.globalAlpha = ring === 0 ? 0.9 : 0.66 - ring * 0.12;
      ctx.shadowColor = ctx.strokeStyle;
      ctx.shadowBlur = 16 + feedingPulse * 10;
      ctx.setLineDash([22 + ring * 8, 12]);
      ctx.lineDashOffset = -time * (68 - ring * 12);
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, Math.PI, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();

    // Pitch-black Event Horizon maw + blazing photon ring
    ctx.fillStyle = '#020106';
    ctx.beginPath();
    ctx.arc(bhX, bhY, bhR, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = feedingPulse > 0.25 ? '#ffffff' : '#fff5d6';
    ctx.lineWidth = 3 + beatPulse * 1.8 + feedingPulse * 3;
    ctx.shadowColor = feedingPulse > 0.25 ? '#ffbe0b' : zone.accent;
    ctx.shadowBlur = 22 + feedingPulse * 18;
    ctx.beginPath();
    ctx.arc(bhX, bhY, bhR + 1.5, 0, Math.PI * 2);
    ctx.stroke();

    // Feeding ripple ring expanding briefly whenever a block is gulped down
    if (feedingPulse > 0.08) {
      ctx.strokeStyle = `rgba(255, 190, 11, ${(feedingPulse * 0.78).toFixed(2)})`;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(bhX, bhY, bhR * (1.2 + (1 - feedingPulse) * 0.8), 0, Math.PI * 2);
      ctx.stroke();
    }

    // Front glowing sweep of tilted accretion disk (passes IN FRONT of the event horizon!)
    ctx.save();
    ctx.translate(bhX, bhY);
    ctx.rotate(-0.28);
    for (let ring = 0; ring < 3; ring++) {
      const rx = bhR * (1.85 + ring * 0.38);
      const ry = bhR * (0.48 + ring * 0.14);
      ctx.strokeStyle = ring === 0 ? '#ffffff' : ring === 1 ? zone.accent : zone.accentSecondary;
      ctx.lineWidth = (ring === 0 ? 5.6 : ring === 1 ? 3.6 : 2.2) + feedingPulse * 1.8;
      ctx.globalAlpha = ring === 0 ? 0.94 : 0.74 - ring * 0.12;
      ctx.shadowColor = zone.accent;
      ctx.shadowBlur = 18 + feedingPulse * 10;
      ctx.setLineDash([28 + ring * 8, 10]);
      ctx.lineDashOffset = -time * (74 - ring * 12);
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI);
      ctx.stroke();
    }
    ctx.restore();

    ctx.restore();
  }

  /**
   * 5.0-second procedural opening video for Level 10 (10 // EVENT HORIZON):
   *   0.00–0.30 (0.0–1.5s): Blazing golden-crimson star destabilises & fractures
   *   0.30–0.56 (1.5–2.8s): Violent core pinch -> blinding SUPERNOVA explosion + plasma debris + shockwaves
   *   0.56–0.84 (2.8–4.2s): Gravitational implosion sucks supernova back in -> pitch-black Black Hole forms
   *   0.84–1.00 (4.2–5.0s): Newly formed black hole sweeps behind player craft as letterbox lifts into live flight!
   */
  private drawSupernovaIntro(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    groundY: number,
    ceilingHeightPx: number,
    targetBhX: number,
    targetBhY: number,
    p: number,
    time: number,
    zone: ZoneTheme,
  ): void {
    const startCx = w * 0.56;
    const startCy = groundY - ceilingHeightPx * 0.5;
    const smoothstep = (a: number, b: number, v: number) => {
      const t = Math.max(0, Math.min(1, (v - a) / (b - a)));
      return t * t * (3 - 2 * t);
    };

    // Sweep black hole from centre-right into chasing position behind the craft during final 0.8s (0.84 -> 1.0)
    const sweepT = smoothstep(0.84, 1.0, p);
    const cx = startCx + (targetBhX - startCx) * sweepT;
    const cy = startCy + (targetBhY - startCy) * sweepT;

    // Slight dramatic veil darkening the level behind the cinematic (fades cleanly to 0 during final sweep)
    const veilAlpha = (1 - sweepT) * 0.72;
    ctx.save();
    if (veilAlpha > 0.01) {
      ctx.fillStyle = `rgba(4, 2, 10, ${veilAlpha.toFixed(3)})`;
      ctx.fillRect(0, 0, w, h);
    }

    // Subtle cinematic tremor peaking right around detonation (0.25 -> 0.48)
    let tremor = 0;
    if (p < 0.30) tremor = (p / 0.30) * 4.5;
    else if (p < 0.54) tremor = (1 - (p - 0.30) / 0.24) * 14;
    else if (p < 0.84) tremor = Math.sin(((p - 0.54) / 0.30) * Math.PI) * 3.5;
    const jx = tremor > 0 ? Math.sin(time * 73) * tremor : 0;
    const jy = tremor > 0 ? Math.cos(time * 61) * tremor : 0;
    ctx.translate(jx, jy);

    // ACT 1 (0.00 -> 0.33): Blazing star from Level 8/9 destabilising, fracturing & pinching into core collapse
    if (p < 0.34) {
      const act1 = Math.min(1, p / 0.30);
      const pinch = p > 0.30 ? (p - 0.30) / 0.035 : 0;
      const baseR = Math.min(w, h) * 0.145;
      const starR = pinch > 0
        ? Math.max(22, baseR * (1.28 - pinch * 0.96))
        : baseR * (0.94 + act1 * 0.34 + Math.sin(time * (12 + act1 * 26)) * (0.04 + act1 * 0.05));

      // Blazing unstable corona aura
      const corona = ctx.createRadialGradient(cx, cy, starR * 0.3, cx, cy, starR * 3.4);
      corona.addColorStop(0, '#ffffff');
      corona.addColorStop(0.24, '#ffe57f');
      corona.addColorStop(0.52, 'rgba(255, 110, 28, 0.52)');
      corona.addColorStop(0.8, 'rgba(217, 38, 108, 0.18)');
      corona.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = corona;
      ctx.beginPath();
      ctx.arc(cx, cy, starR * 3.4, 0, Math.PI * 2);
      ctx.fill();

      // Wild rotating solar prominence flares
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(time * (0.6 + act1 * 2.4));
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        const flareLen = starR * (1.55 + Math.sin(time * 9 + i * 1.7) * 0.35 + act1 * 0.55);
        ctx.strokeStyle = i % 2 === 0 ? 'rgba(255, 224, 130, 0.65)' : 'rgba(255, 92, 56, 0.55)';
        ctx.lineWidth = 3 + act1 * 3;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * starR * 0.85, Math.sin(a) * starR * 0.85);
        ctx.lineTo(Math.cos(a) * flareLen, Math.sin(a) * flareLen);
        ctx.stroke();
      }
      ctx.restore();

      // Photosphere core
      const coreGrad = ctx.createRadialGradient(cx, cy, 4, cx, cy, starR);
      coreGrad.addColorStop(0, '#ffffff');
      coreGrad.addColorStop(0.58, '#ffd166');
      coreGrad.addColorStop(0.88, '#ff5c1b');
      coreGrad.addColorStop(1, '#c9184a');
      ctx.fillStyle = coreGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, starR, 0, Math.PI * 2);
      ctx.fill();

      // Glowing white-violet fracture cracks splitting across the dying star
      if (act1 > 0.25) {
        const crackAlpha = Math.min(1, (act1 - 0.25) / 0.7);
        ctx.save();
        ctx.translate(cx, cy);
        ctx.strokeStyle = `rgba(255, 255, 255, ${crackAlpha.toFixed(2)})`;
        ctx.shadowColor = '#c084fc';
        ctx.shadowBlur = 16;
        ctx.lineWidth = 2.5 + crackAlpha * 2.5;
        for (let c = 0; c < 8; c++) {
          const a = (c / 8) * Math.PI * 2 + 0.35;
          const len = starR * (0.4 + crackAlpha * 0.62);
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(Math.cos(a + 0.14) * len * 0.55, Math.sin(a + 0.14) * len * 0.55);
          ctx.lineTo(Math.cos(a - 0.08) * len, Math.sin(a - 0.08) * len);
          ctx.stroke();
        }
        ctx.restore();
      }
    }

    // ACT 2 (0.33 -> 0.62): BLINDING SUPERNOVA DETONATION — expanding blast waves + radial plasma shards!
    if (p >= 0.33 && p < 0.76) {
      const blastT = Math.min(1, (p - 0.33) / 0.34);
      const maxR = Math.hypot(w, h) * 0.85;

      // Expanding glowing fireball cloud (fades as implosion pulls it back in)
      const cloudFade = p < 0.56 ? 1 - blastT * 0.35 : Math.max(0, 1 - (p - 0.56) / 0.18);
      const cloudR = 45 + blastT * maxR * 0.62;
      const blastGrad = ctx.createRadialGradient(cx, cy, 10, cx, cy, cloudR);
      blastGrad.addColorStop(0, `rgba(255, 255, 255, ${(0.95 * cloudFade).toFixed(3)})`);
      blastGrad.addColorStop(0.22, `rgba(255, 214, 102, ${(0.8 * cloudFade).toFixed(3)})`);
      blastGrad.addColorStop(0.5, `rgba(255, 65, 130, ${(0.45 * cloudFade).toFixed(3)})`);
      blastGrad.addColorStop(0.78, `rgba(138, 43, 226, ${(0.22 * cloudFade).toFixed(3)})`);
      blastGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = blastGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, cloudR, 0, Math.PI * 2);
      ctx.fill();

      // 3 dramatic expanding shockwave rings
      for (let r = 0; r < 3; r++) {
        const ringT = Math.max(0, blastT - r * 0.08);
        if (ringT <= 0) continue;
        const ringR = ringT * maxR * (0.95 - r * 0.14);
        const alpha = Math.max(0, (1 - ringT) * 0.9);
        ctx.strokeStyle =
          r === 0
            ? `rgba(255, 255, 255, ${alpha.toFixed(2)})`
            : r === 1
              ? `rgba(255, 190, 11, ${alpha.toFixed(2)})`
              : `rgba(192, 132, 252, ${alpha.toFixed(2)})`;
        ctx.lineWidth = (1 - ringT) * (10 - r * 2) + 1.5;
        ctx.beginPath();
        ctx.arc(cx, cy, ringR, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    // 48 Radial Star-Fire Debris Bolts: rocket OUTWARD during Supernova (0.33->0.56), then SPIRAL INWARD during Collapse (0.56->0.84)!
    if (p >= 0.33 && p < 0.88) {
      const outPhase = p < 0.56;
      const tOut = smoothstep(0.33, 0.56, p);
      const tIn = smoothstep(0.56, 0.85, p);
      const maxSpan = Math.hypot(w, h) * 0.52;

      ctx.save();
      for (let i = 0; i < 48; i++) {
        const baseA = (i / 48) * Math.PI * 2 + (i % 5) * 0.07;
        const speedMul = 0.55 + ((i * 37) % 100) / 100;
        const dist = outPhase
          ? (24 + tOut * maxSpan * speedMul)
          : Math.max(12, (24 + maxSpan * speedMul) * (1 - tIn * tIn));
        const swirlA = outPhase ? baseA : baseA + tIn * (2.6 + (i % 3) * 0.55);
        const px = cx + Math.cos(swirlA) * dist;
        const py = cy + Math.sin(swirlA) * dist;
        const tailLen = outPhase ? 26 * speedMul : 38 * (0.4 + tIn * 0.8);
        const tailA = outPhase ? swirlA : swirlA - 0.35;
        const tx = px - Math.cos(tailA) * tailLen;
        const ty = py - Math.sin(tailA) * tailLen;

        ctx.strokeStyle =
          i % 3 === 0 ? '#fff3d6' : i % 3 === 1 ? '#ff9f1c' : '#c084fc';
        ctx.lineWidth = i % 4 === 0 ? 3.2 : 2;
        ctx.globalAlpha = outPhase ? 0.9 : Math.max(0, (1 - tIn * 0.85) * 0.92);
        ctx.beginPath();
        ctx.moveTo(tx, ty);
        ctx.lineTo(px, py);
        ctx.stroke();
      }
      ctx.restore();
    }

    // ACT 3 & ACT 4 (0.56 -> 1.00): Pitch-Black Singularity condenses, Accretion Disk ignites & sweeps behind the craft!
    if (p >= 0.56) {
      const formT = smoothstep(0.56, 0.82, p);
      const startR = Math.min(w, h) * 0.125;
      const endR = Math.min(w, h) * 0.088;
      const curR = (startR * formT) * (1 - sweepT) + endR * sweepT;
      this.drawChasingBlackHole(
        ctx,
        cx,
        cy,
        Math.max(12, curR),
        time,
        0.35 * (1 - sweepT),
        Math.sin(formT * Math.PI) * 0.8,
        zone,
      );
    }

    // Peak white-gold blinding flash right at detonation (0.33 -> 0.44)
    if (p >= 0.32 && p < 0.45) {
      const flash = p < 0.355 ? (p - 0.32) / 0.035 : Math.max(0, 1 - (p - 0.355) / 0.095);
      ctx.fillStyle = `rgba(255, 248, 224, ${(flash * 0.92).toFixed(3)})`;
      ctx.fillRect(-30, -30, w + 60, h + 60);
    }

    ctx.restore();

    // Cinema letterbox bars sliding smoothly off-screen during final sweep (0.84 -> 1.00)
    const barH = Math.round(46 * (1 - sweepT));
    if (barH > 1) {
      ctx.save();
      ctx.fillStyle = '#030108';
      ctx.fillRect(0, 0, w, barH);
      ctx.fillRect(0, h - barH, w, barH);
      ctx.restore();
    }

    // Crisp cinematic story captions + subtle skip hint
    const caption =
      p < 0.30
        ? 'STELLAR CORE CRITICAL'
        : p < 0.56
          ? 'SUPERNOVA DETONATION'
          : p < 0.84
            ? 'EVENT HORIZON FORMED'
            : 'ESCAPE THE SINGULARITY';
    const capAlpha = p > 0.94 ? Math.max(0, (1 - p) / 0.06) : 1;
    if (capAlpha > 0.02) {
      ctx.save();
      ctx.globalAlpha = capAlpha;
      ctx.font = '800 18px "Cabinet Grotesk", Satoshi, sans-serif';
      ctx.fillStyle = p >= 0.30 && p < 0.56 ? '#fff3b0' : '#eef4ff';
      ctx.shadowColor = p >= 0.56 ? '#a855f7' : '#ff9f1c';
      ctx.shadowBlur = 14;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(caption, w * 0.5, h - Math.max(24, barH * 0.5 + 34));

      // Subtle bottom-right skip hint
      ctx.shadowBlur = 0;
      ctx.font = '700 11px Satoshi, sans-serif';
      ctx.fillStyle = 'rgba(216, 228, 255, 0.65)';
      ctx.textAlign = 'right';
      ctx.fillText('PRESS S TO SKIP', w - 18, h - Math.max(18, barH * 0.5));
      ctx.restore();
    }
  }

  /** Shattered Dyson-ring collector pylons & floating debris silhouetted against the Event Horizon */
  private drawEventHorizonSkyline(
    ctx: CanvasRenderingContext2D,
    w: number,
    groundY: number,
    cameraX: number,
    zone: ZoneTheme,
    beatPulse: number,
    time: number,
  ): void {
    const scroll = cameraX * 0.18;
    const spacing = 190;
    const startIdx = Math.floor((scroll - 260) / spacing);
    const endIdx = Math.ceil((scroll + w + 260) / spacing);

    ctx.save();
    for (let i = startIdx; i <= endIdx; i++) {
      const sx = i * spacing - scroll;
      const hash = Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1;
      const pylonH = 74 + hash * 125;
      const pylonW = 26 + (i % 3) * 10;
      const lean = Math.sin(i * 2.1 + time * 0.35) * 6;

      ctx.fillStyle = 'rgba(7, 4, 16, 0.84)';
      ctx.beginPath();
      ctx.moveTo(sx - pylonW * 0.5, groundY);
      ctx.lineTo(sx - pylonW * 0.32 + lean, groundY - pylonH);
      ctx.lineTo(sx + pylonW * 0.32 + lean, groundY - pylonH);
      ctx.lineTo(sx + pylonW * 0.5, groundY);
      ctx.closePath();
      ctx.fill();

      // Subtle glowing fracture seam on alternating pylons
      if (i % 2 === 0) {
        ctx.strokeStyle = `${zone.accent}${beatPulse > 0.25 ? '88' : '44'}`;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(sx + lean * 0.5, groundY - pylonH + 14);
        ctx.lineTo(sx, groundY - 16);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  /** Renders variable-gravity flight zones (Low-G cyan float vs Heavy-G magenta compression) */
  private drawGravityZones(
    ctx: CanvasRenderingContext2D,
    zones: GravityZone[],
    cameraX: number,
    groundY: number,
    cameraYOffset: number,
    ceilingHeightPx: number,
    time: number,
  ): void {
    const baseY = groundY + cameraYOffset;
    const ceilY = baseY - ceilingHeightPx;

    for (const gz of zones) {
      const sx0 = gz.startX - cameraX;
      const sx1 = gz.endX - cameraX;
      if (sx1 < -120 || sx0 > this.width + 120) continue;

      const isLowG = gz.gravityScale < 1;
      const col = isLowG ? '#00f5d4' : '#ff2d78';
      const tint = isLowG ? 'rgba(0, 245, 212, 0.055)' : 'rgba(255, 45, 120, 0.065)';

      const visL = Math.max(-80, sx0);
      const visR = Math.min(this.width + 80, sx1);

      ctx.save();
      ctx.fillStyle = tint;
      ctx.fillRect(visL, ceilY, visR - visL, ceilingHeightPx);

      // Rising cyan drift filaments (Low-G) or heavy downward pull filaments (Heavy-G)
      ctx.strokeStyle = isLowG ? 'rgba(0, 245, 212, 0.2)' : 'rgba(255, 45, 120, 0.22)';
      ctx.lineWidth = 1.4;
      const step = 110;
      const firstX = Math.floor(gz.startX / step) * step;
      for (let wx = firstX; wx < gz.endX; wx += step) {
        const lx = wx - cameraX;
        if (lx < -30 || lx > this.width + 30) continue;
        const speed = isLowG ? -55 : 115;
        const phase = ((time * speed + (wx % 200)) % ceilingHeightPx + ceilingHeightPx) % ceilingHeightPx;
        const y0 = ceilY + phase;
        ctx.beginPath();
        ctx.moveTo(lx, y0);
        ctx.lineTo(lx, y0 + (isLowG ? 28 : 40));
        ctx.stroke();
      }

      // Vertical glowing entry portal gate + label banner
      if (sx0 > -140 && sx0 < this.width + 140) {
        ctx.strokeStyle = col;
        ctx.lineWidth = 2.6;
        ctx.setLineDash([12, 10]);
        ctx.lineDashOffset = -time * 36;
        ctx.beginPath();
        ctx.moveTo(sx0, ceilY + 8);
        ctx.lineTo(sx0, baseY - 8);
        ctx.stroke();
        ctx.setLineDash([]);

        const pillW = 166;
        const py = ceilY + 26;
        ctx.fillStyle = 'rgba(8, 12, 26, 0.9)';
        ctx.strokeStyle = col;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.roundRect(sx0 - pillW * 0.5, py - 12, pillW, 24, 10);
        ctx.fill();
        ctx.stroke();

        ctx.font = '800 10px "Cabinet Grotesk", Satoshi, sans-serif';
        ctx.fillStyle = col;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(gz.label, sx0, py + 0.5);
      }

      ctx.restore();
    }
  }

  /** Renders EMP Booster-Offline glide canyons + "GAIN ALTITUDE" advance warning signposts */
  private drawNoBoosterZones(
    ctx: CanvasRenderingContext2D,
    zones: NoBoosterZone[],
    cameraX: number,
    groundY: number,
    cameraYOffset: number,
    ceilingHeightPx: number,
    time: number,
  ): void {
    const baseY = groundY + cameraYOffset;
    const ceilY = baseY - ceilingHeightPx;

    for (const nz of zones) {
      const sx0 = nz.startX - cameraX;
      const sx1 = nz.endX - cameraX;
      const warnX = sx0 - 290;
      if (sx1 < -160 || warnX > this.width + 160) continue;

      ctx.save();

      // Advance "▲ GAIN ALTITUDE · NO BOOSTER ▲" warning marker ahead of entry
      if (warnX > -150 && warnX < this.width + 150) {
        const wy = ceilY + ceilingHeightPx * 0.32 + Math.sin(time * 5.5) * 6;
        const pillW = 168;
        ctx.fillStyle = 'rgba(34, 10, 56, 0.9)';
        ctx.strokeStyle = '#c084fc';
        ctx.lineWidth = 1.7;
        ctx.beginPath();
        ctx.roundRect(warnX - pillW * 0.5, wy - 13, pillW, 26, 10);
        ctx.fill();
        ctx.stroke();

        ctx.font = '800 10px "Cabinet Grotesk", Satoshi, sans-serif';
        ctx.fillStyle = '#f3e8ff';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('▲ CLIMB · NO BOOSTER ▲', warnX, wy + 0.5);
      }

      // Shimmering violet EMP interference curtain spanning the dead zone
      const wPx = sx1 - sx0;
      const empGrad = ctx.createLinearGradient(sx0, ceilY, sx1, ceilY);
      empGrad.addColorStop(0, 'rgba(168, 85, 247, 0.24)');
      empGrad.addColorStop(0.5, 'rgba(126, 34, 206, 0.14)');
      empGrad.addColorStop(1, 'rgba(168, 85, 247, 0.24)');
      ctx.fillStyle = empGrad;
      ctx.fillRect(sx0, ceilY, wPx, ceilingHeightPx);

      // Animated diagonal EMP static scanlines clipped to the zone
      ctx.save();
      ctx.beginPath();
      ctx.rect(sx0, ceilY, wPx, ceilingHeightPx);
      ctx.clip();
      ctx.strokeStyle = 'rgba(216, 180, 254, 0.16)';
      ctx.lineWidth = 2;
      const offset = (time * 60) % 36;
      for (let x = sx0 - ceilingHeightPx; x < sx1 + ceilingHeightPx; x += 36) {
        ctx.beginPath();
        ctx.moveTo(x + offset, ceilY);
        ctx.lineTo(x + offset + 120, baseY);
        ctx.stroke();
      }
      ctx.restore();

      // Entry & exit glowing EMP boundary laser rails
      ctx.strokeStyle = '#c084fc';
      ctx.lineWidth = 3;
      ctx.shadowColor = '#a855f7';
      ctx.shadowBlur = 14;
      ctx.setLineDash([10, 8]);
      ctx.lineDashOffset = -time * 52;
      ctx.beginPath();
      ctx.moveTo(sx0, ceilY + 6);
      ctx.lineTo(sx0, baseY - 6);
      ctx.moveTo(sx1, ceilY + 6);
      ctx.lineTo(sx1, baseY - 6);
      ctx.stroke();
      ctx.setLineDash([]);

      // Top EMP zone header badge
      const midX = (sx0 + sx1) * 0.5;
      const badgeW = 142;
      ctx.shadowBlur = 0;
      ctx.fillStyle = 'rgba(38, 10, 62, 0.92)';
      ctx.strokeStyle = '#d8b4fe';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(midX - badgeW * 0.5, ceilY + 14, badgeW, 24, 9);
      ctx.fill();
      ctx.stroke();
      ctx.font = '800 10px "Cabinet Grotesk", Satoshi, sans-serif';
      ctx.fillStyle = '#f3e8ff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(nz.label ?? 'EMP · NO BOOSTER', midX, ceilY + 26.5);

      ctx.restore();
    }
  }

  /** Renders collectible golden-magenta 4-point Star Shards (collect 3 for +1 Extra Life!) */
  private drawLifeShards(
    ctx: CanvasRenderingContext2D,
    shards: LifeShard[],
    cameraX: number,
    groundY: number,
    cameraYOffset: number,
    time: number,
    beatPulse: number,
  ): void {
    const baseY = groundY + cameraYOffset;
    for (const shard of shards) {
      if (shard.collected) continue;
      const sx = shard.x - cameraX;
      if (sx < -80 || sx > this.width + 80) continue;
      const bob = Math.sin(time * 4.8 + shard.id * 2.1) * 7;
      const sy = baseY - shard.y + bob;
      const pulse = 1 + beatPulse * 0.14;

      ctx.save();
      ctx.translate(sx, sy);

      // Radiant gold-magenta aura
      const aura = ctx.createRadialGradient(0, 0, 4, 0, 0, 36 * pulse);
      aura.addColorStop(0, 'rgba(255, 245, 190, 0.92)');
      aura.addColorStop(0.45, 'rgba(255, 190, 11, 0.45)');
      aura.addColorStop(0.75, 'rgba(255, 45, 120, 0.18)');
      aura.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(0, 0, 36 * pulse, 0, Math.PI * 2);
      ctx.fill();

      // Orbiting dashed diamond halo
      ctx.save();
      ctx.rotate(-time * 2.6);
      ctx.strokeStyle = 'rgba(255, 230, 130, 0.78)';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([7, 6]);
      ctx.beginPath();
      ctx.arc(0, 0, 21 * pulse, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      // Spinning 4-point star shard crystal
      ctx.save();
      ctx.rotate(time * 2.2);
      const outer = 16 * pulse;
      const inner = 6 * pulse;
      ctx.fillStyle = '#ffbe0b';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.shadowColor = '#ffbe0b';
      ctx.shadowBlur = 16;
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const r = i % 2 === 0 ? outer : inner;
        const a = (i * Math.PI) / 4;
        if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      ctx.font = '800 9px Satoshi, sans-serif';
      ctx.fillStyle = '#fff3b0';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.fillText('★ SHARD', 0, -24);

      ctx.restore();
    }
  }

  /** Cockpit artificial-horizon angle ticks flanking viewport edges during camera-tilt zones */
  private drawCameraTiltOverlay(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    tiltRad: number,
  ): void {
    const deg = Math.round((tiltRad * 180) / Math.PI);
    const cy = h * 0.52;
    ctx.save();
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.32)';
    ctx.fillStyle = 'rgba(186, 230, 253, 0.72)';
    ctx.lineWidth = 1.6;
    ctx.font = '700 10px ui-monospace, Menlo, monospace';
    ctx.textBaseline = 'middle';

    // Left & right bank indicator brackets
    for (const side of [-1, 1]) {
      const x = side < 0 ? 16 : w - 16;
      ctx.beginPath();
      ctx.moveTo(x, cy - 42);
      ctx.lineTo(x + side * -8, cy - 42);
      ctx.moveTo(x, cy);
      ctx.lineTo(x + side * -14, cy);
      ctx.moveTo(x, cy + 42);
      ctx.lineTo(x + side * -8, cy + 42);
      ctx.stroke();
    }

    ctx.textAlign = 'right';
    ctx.fillText(`${deg >= 0 ? '+' : ''}${deg}°`, w - 26, cy);
    ctx.restore();
  }

  private drawFinishPortal(
    ctx: CanvasRenderingContext2D,
    finishX: number,
    cameraX: number,
    groundY: number,
    cameraYOffset: number,
    time: number,
    ceilingHeightPx?: number,
    finishProgress = 0,
    zone?: ZoneTheme,
  ): void {
    const sx = finishX - cameraX;
    if (sx < -260 || sx > this.width + 260) return;
    const baseY = groundY + cameraYOffset;
    const portalH = ceilingHeightPx ? ceilingHeightPx - 8 : 280;
    const cy = baseY - portalH * 0.48;
    const boost = finishProgress > 0 ? 1 + Math.sin(Math.min(1, finishProgress * 1.4) * Math.PI) * 0.85 : 1;

    ctx.save();

    // Vertical plasma gateway beacon column spanning sky & corridor
    const beamW = 54 * boost;
    const beamGrad = ctx.createLinearGradient(sx - beamW, cy, sx + beamW, cy);
    beamGrad.addColorStop(0, 'rgba(0, 0, 0, 0)');
    beamGrad.addColorStop(
      0.5,
      finishProgress > 0 ? 'rgba(0, 245, 160, 0.42)' : 'rgba(0, 245, 160, 0.16)',
    );
    beamGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = beamGrad;
    ctx.fillRect(sx - beamW, 0, beamW * 2, this.height);

    // Wide swirling radial portal aura
    const auraR = 135 * boost;
    const grad = ctx.createRadialGradient(sx, cy, 10, sx, cy, auraR);
    grad.addColorStop(0, 'rgba(255, 255, 255, 0.42)');
    grad.addColorStop(0.28, 'rgba(0, 245, 160, 0.58)');
    grad.addColorStop(0.6, zone ? `${zone.accent}33` : 'rgba(0, 240, 255, 0.24)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(sx, cy, auraR, 0, Math.PI * 2);
    ctx.fill();

    // Counter-rotating segmented cyber stargate frame arcs flanking the portal
    ctx.save();
    ctx.translate(sx, cy);
    for (let ring = 0; ring < 2; ring++) {
      ctx.save();
      const rx = (38 + ring * 14) * (finishProgress > 0 ? 1 + finishProgress * 0.45 : 1);
      const ry = portalH * (0.5 + ring * 0.04);
      ctx.strokeStyle = ring === 0 ? '#00f5a0' : (zone?.accent ?? '#00f0ff');
      ctx.shadowColor = ctx.strokeStyle;
      ctx.shadowBlur = 16;
      ctx.lineWidth = ring === 0 ? 2.6 : 1.8;
      ctx.globalAlpha = 0.65;
      ctx.setLineDash(ring === 0 ? [24, 16] : [12, 22]);
      ctx.lineDashOffset = (ring === 0 ? -1 : 1) * time * (finishProgress > 0 ? 180 : 48);
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();

    // Tall neon stargate outer ellipse
    const outerRx = (28 + Math.sin(time * 6) * 3.5) * (finishProgress > 0 ? 1 + Math.sin(finishProgress * Math.PI) * 0.55 : 1);
    ctx.strokeStyle = '#00f5a0';
    ctx.lineWidth = 5;
    ctx.shadowColor = '#00f5a0';
    ctx.shadowBlur = 24 * boost;
    ctx.beginPath();
    ctx.ellipse(sx, cy, outerRx, portalH * 0.48, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Luminous inner white-cyan vortex core
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(sx, cy, outerRx * 0.55, portalH * 0.4, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Finish badge (hidden once the WARP COMPLETE banner appears in Act 3)
    if (finishProgress < 0.66) {
      ctx.font = '800 13px "Cabinet Grotesk", Satoshi, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#00f5a0';
      ctx.fillText('FINISH PORTAL', sx, baseY - portalH - 12);
    }
    ctx.restore();
  }

  private drawPortalCelebration(
    ctx: CanvasRenderingContext2D,
    finishX: number,
    cameraX: number,
    groundY: number,
    cameraYOffset: number,
    ceilingHeightPx: number | undefined,
    progress: number,
    time: number,
    zone: ZoneTheme,
  ): void {
    const sx = finishX - cameraX;
    const portalH = ceilingHeightPx ? ceilingHeightPx - 8 : 280;
    const cy = groundY + cameraYOffset - portalH * 0.48;
    const t = Math.max(0, Math.min(1, progress));
    const maxDiag = Math.hypot(this.width, this.height);

    ctx.save();

    // 1. Full-viewport Hyperspace Warp Star-Streaks converging/exploding around the portal!
    ctx.save();
    ctx.translate(sx, cy);
    const streakCount = 44;
    const warpPhase = t < 0.66 ? t / 0.66 : (t - 0.66) / 0.34;
    for (let i = 0; i < streakCount; i++) {
      const seed = (i * 1.6180339) % 1;
      const angle = (Math.PI * 2 * i) / streakCount + Math.sin(i * 4.3) * 0.08;
      // Act 1-2: warp streaks accelerate INWARD into portal; Act 3: blast OUTWARD!
      const speed = 1.4 + seed * 1.3;
      const p =
        t < 0.66
          ? 1 - ((warpPhase * speed + seed) % 1)
          : (warpPhase * speed * 1.3 + seed * 0.4) % 1;
      const rInner = 34 + p * (maxDiag * 0.56);
      const streakLen = (28 + p * 115) * (t < 0.66 ? 0.55 + warpPhase * 0.9 : 1.15 - warpPhase * 0.65);
      const alpha = Math.sin(p * Math.PI) * (t < 0.66 ? 0.65 : 0.72 * (1 - warpPhase * 0.6));
      if (alpha <= 0.02) continue;

      ctx.strokeStyle =
        i % 4 === 0 ? '#ffffff' : i % 4 === 1 ? '#00f5a0' : i % 4 === 2 ? zone.accent : '#ffbe0b';
      ctx.lineWidth = i % 3 === 0 ? 2.4 : 1.4;
      ctx.globalAlpha = alpha;
      ctx.beginPath();
      ctx.moveTo(Math.cos(angle) * rInner, Math.sin(angle) * rInner);
      ctx.lineTo(Math.cos(angle) * (rInner + streakLen), Math.sin(angle) * (rInner + streakLen));
      ctx.stroke();
    }
    ctx.restore();

    ctx.translate(sx, cy);

    // 2. 24 Volumetric Rotating Prism Light-Beams (alternating sharp lasers & broad aurora shafts)
    const rayCount = 24;
    const spin = time * (2.6 + t * 7.2);
    const rayEnvelope = t < 0.66 ? 0.55 + (t / 0.66) * 0.75 : Math.max(0.25, 1.3 - ((t - 0.66) / 0.34) * 0.85);
    const baseRayLen = Math.min(maxDiag * 0.55, 420) * rayEnvelope;

    ctx.save();
    ctx.rotate(spin);
    for (let i = 0; i < rayCount; i++) {
      const angle = (Math.PI * 2 * i) / rayCount;
      const isNeedle = i % 2 === 1;
      const len = baseRayLen * (isNeedle ? 1.15 : 0.88);
      const halfW = isNeedle ? 4.5 : 18;
      ctx.save();
      ctx.rotate(angle);
      const rayGrad = ctx.createLinearGradient(0, 0, len, 0);
      rayGrad.addColorStop(0, isNeedle ? 'rgba(255, 255, 255, 0.78)' : 'rgba(0, 245, 160, 0.58)');
      rayGrad.addColorStop(0.45, i % 3 === 0 ? zone.accent : i % 3 === 1 ? zone.accentSecondary : '#ffbe0b');
      rayGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.globalAlpha = (isNeedle ? 0.56 : 0.38) * Math.min(1, t * 5);
      ctx.fillStyle = rayGrad;
      ctx.beginPath();
      ctx.moveTo(0, isNeedle ? -1.5 : -4);
      ctx.lineTo(len, -halfW);
      ctx.lineTo(len, halfW);
      ctx.lineTo(0, isNeedle ? 1.5 : 4);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();

    // 3. 5 Counter-Rotating Runic/Dashed Concentric Portal Vortex Rings + Diamond Lattice
    for (let rIdx = 0; rIdx < 5; rIdx++) {
      const phase = (t * 2.3 + rIdx * 0.2) % 1;
      const radius = 30 + phase * 265;
      const col =
        rIdx === 0
          ? '#00f5a0'
          : rIdx === 1
            ? zone.accent
            : rIdx === 2
              ? '#ffbe0b'
              : rIdx === 3
                ? zone.accentSecondary
                : '#ffffff';
      ctx.save();
      ctx.rotate((rIdx % 2 === 0 ? -1 : 1) * spin * (0.9 + rIdx * 0.25));
      ctx.strokeStyle = col;
      ctx.shadowColor = col;
      ctx.shadowBlur = 16;
      ctx.lineWidth = Math.max(1.5, 4.8 * (1 - phase));
      ctx.globalAlpha = (1 - phase) * 0.85;
      ctx.setLineDash(rIdx % 2 === 0 ? [22, 12] : [8, 14]);
      ctx.beginPath();
      ctx.arc(0, 0, radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 4. Full-Screen Expanding Shockwave Rings on Impact (t=0) and Supernova Detonation (t=0.66)!
    const shockwaves: Array<{ start: number; dur: number; color: string; width: number }> = [
      { start: 0.0, dur: 0.34, color: '#00f5a0', width: 6 },
      { start: 0.65, dur: 0.34, color: '#ffffff', width: 10 },
      { start: 0.67, dur: 0.33, color: '#00f5a0', width: 8 },
      { start: 0.70, dur: 0.30, color: '#ffbe0b', width: 6 },
    ];
    for (const sw of shockwaves) {
      if (t >= sw.start && t <= sw.start + sw.dur) {
        const p = (t - sw.start) / sw.dur;
        const eased = 1 - Math.pow(1 - p, 3);
        const rad = 24 + eased * (maxDiag * 0.62);
        ctx.save();
        ctx.strokeStyle = sw.color;
        ctx.shadowColor = sw.color;
        ctx.shadowBlur = 20;
        ctx.lineWidth = Math.max(1.5, sw.width * (1 - p));
        ctx.globalAlpha = (1 - p) * 0.92;
        ctx.beginPath();
        ctx.arc(0, 0, rad, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }

    // 5. Rotating Neon Diamond Prism Crest expanding around the portal after supernova
    if (t > 0.64) {
      const p = Math.min(1, (t - 0.64) / 0.36);
      const crestR = 45 + (1 - Math.pow(1 - p, 3)) * 165;
      ctx.save();
      ctx.rotate(p * Math.PI * 0.65);
      ctx.strokeStyle = '#00f5a0';
      ctx.shadowColor = '#00f5a0';
      ctx.shadowBlur = 18;
      ctx.lineWidth = 2.6;
      ctx.globalAlpha = Math.sin(p * Math.PI) * 0.85;
      ctx.beginPath();
      for (let k = 0; k < 4; k++) {
        const a = (Math.PI * 2 * k) / 4;
        const px = Math.cos(a) * crestR;
        const py = Math.sin(a) * crestR;
        if (k === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();
      ctx.restore();
    }

    // 6. Radiant Supernova Warp Bloom peaking right at cube implosion (t = 0.66)
    if (t > 0.56) {
      const localT = Math.min(1, (t - 0.56) / 0.36);
      const flashPhase = Math.sin(localT * Math.PI);
      const flashR = 80 + flashPhase * (maxDiag * 0.44);
      const flashGrad = ctx.createRadialGradient(0, 0, 8, 0, 0, flashR);
      flashGrad.addColorStop(0, `rgba(255, 255, 255, ${(flashPhase * 0.94).toFixed(3)})`);
      flashGrad.addColorStop(0.28, `rgba(0, 245, 160, ${(flashPhase * 0.58).toFixed(3)})`);
      flashGrad.addColorStop(0.62, `rgba(255, 190, 11, ${(flashPhase * 0.24).toFixed(3)})`);
      flashGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = flashGrad;
      ctx.beginPath();
      ctx.arc(0, 0, flashR, 0, Math.PI * 2);
      ctx.fill();
    }

    // 7. Act 3 Holographic "WARP COMPLETE" Emblem blooming cleanly over the radiant aftermath
    if (t > 0.70) {
      const bT = Math.min(1, (t - 0.70) / 0.22);
      const scale = 0.72 + (1 - Math.pow(1 - bT, 3)) * 0.32;
      const alpha = Math.min(1, bT * 2.2) * (t > 0.92 ? Math.max(0, 1 - (t - 0.92) / 0.08) : 1);
      ctx.save();
      ctx.scale(scale, scale);
      ctx.globalAlpha = alpha;
      ctx.shadowColor = '#00f5a0';
      ctx.shadowBlur = 24;
      ctx.font = '900 34px "Cabinet Grotesk", Satoshi, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#ffffff';
      ctx.fillText('WARP COMPLETE', 0, -6);

      ctx.shadowBlur = 12;
      ctx.font = '700 13px Satoshi, sans-serif';
      ctx.fillStyle = '#00f5a0';
      ctx.fillText('SECTOR CLEARED', 0, 22);
      ctx.restore();
    }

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
    worldTheme: WorldTheme = 'neon-circuit',
    ceilingHeightPx?: number,
    blackHoleEat?: { playerX: number; bhScreenX: number; bhScreenY: number; eatAllObstacles?: boolean },
  ): void {
    const viewLeft = cameraX - 100;
    const viewRight = cameraX + this.width + 100;
    const isSolarForge = worldTheme === 'solar-forge';
    const isCryoSpire = worldTheme === 'cryo-spire';
    const isVoidPrism = worldTheme === 'void-prism';
    const isFluxCorridor = worldTheme === 'flux-corridor';
    const isTriad = worldTheme === 'triad-overdrive';

    for (const obs of obstacles) {
      if (obs.x + obs.w < viewLeft) continue;
      if (obs.x > viewRight) break; // obstacles are sorted by X!

      const sx = obs.x - cameraX;
      const bottomY = groundY - (obs.y - cameraYOffset);
      const topY = bottomY - obs.h;

      if (
        blackHoleEat &&
        obs.x + obs.w < blackHoleEat.playerX - 4 &&
        (obs.type === 'block' ||
          (blackHoleEat.eatAllObstacles &&
            (obs.type === 'spike' || obs.type === 'ceiling_spike' || obs.type === 'saw')))
      ) {
        const eatDist = Math.max(95, (blackHoleEat.playerX - cameraX) - blackHoleEat.bhScreenX + 18);
        const distBehind = blackHoleEat.playerX - 4 - (obs.x + obs.w);
        const p = Math.min(1, Math.max(0, distBehind / eatDist));
        if (p < 1) {
          const shape =
            obs.type === 'saw' ? 'saw' : obs.type === 'spike' || obs.type === 'ceiling_spike' ? 'spike' : 'block';
          const rects =
            obs.type === 'block' && obs.flightMotion
              ? getFlightSolidRects(obs, time, ceilingHeightPx ?? obs.h)
              : [{ x: obs.x, y: obs.y, w: obs.w, h: obs.h }];
          for (let ri = 0; ri < rects.length; ri++) {
            this.drawBlockBeingEatenByBlackHole(
              ctx,
              rects[ri],
              cameraX,
              groundY,
              cameraYOffset,
              blackHoleEat.bhScreenX,
              blackHoleEat.bhScreenY,
              p,
              obs.id * 7 + ri,
              time,
              zone,
              shape,
            );
          }
        }
        continue;
      }

      switch (obs.type) {
        case 'spike':
          this.drawSpike(ctx, sx, topY, obs.w, obs.h, false, beatPulse, isSolarForge);
          break;
        case 'ceiling_spike':
          this.drawSpike(ctx, sx, topY, obs.w, obs.h, true, beatPulse, isSolarForge);
          break;
        case 'left_spike':
          this.drawLeftSpike(ctx, sx, topY, obs.w, obs.h, beatPulse);
          break;
        case 'stalagmite':
          this.drawIceSpire(ctx, sx, topY, obs.w, obs.h, false, zone, beatPulse, isVoidPrism);
          break;
        case 'stalactite':
          this.drawIceSpire(ctx, sx, topY, obs.w, obs.h, true, zone, beatPulse, isVoidPrism);
          break;
        case 'block':
          if (obs.flightMotion) {
            this.drawMovingFlightObstacle(
              ctx,
              obs,
              cameraX,
              groundY,
              cameraYOffset,
              ceilingHeightPx ?? obs.h,
              time,
              zone,
              beatPulse,
            );
          } else if (isSolarForge) {
            this.drawSolarForgePillar(ctx, sx, topY, obs.w, obs.h, zone, beatPulse);
          } else if (isCryoSpire) {
            this.drawCryoSpirePillar(ctx, sx, topY, obs.w, obs.h, zone, beatPulse);
          } else if (isVoidPrism) {
            this.drawVoidPrismPillar(ctx, sx, topY, obs.w, obs.h, zone, beatPulse);
          } else if (isFluxCorridor || (isTriad && obs.h >= 60)) {
            this.drawFluxCorridorPillar(ctx, sx, topY, obs.w, obs.h, zone, beatPulse);
          } else {
            this.drawBlock(ctx, sx, topY, obs.w, obs.h, zone);
          }
          break;
        case 'pad':
          this.drawPad(
            ctx,
            sx,
            topY,
            obs.w,
            obs.h,
            time,
            Boolean(obs.triggered),
            obs.y >= 260,
          );
          break;
        case 'orb':
          this.drawOrb(ctx, sx + obs.w * 0.5, topY + obs.h * 0.5, obs.w * 0.5, time, Boolean(obs.triggered));
          break;
        case 'slam_orb':
          this.drawSlamOrb(ctx, sx + obs.w * 0.5, topY + obs.h * 0.5, obs.w * 0.5, time, Boolean(obs.triggered));
          break;
        case 'speed_fast':
          this.drawSpeedOrb(ctx, sx + obs.w * 0.5, topY + obs.h * 0.5, obs.w * 0.5, 'fast', time, Boolean(obs.triggered));
          break;
        case 'speed_slow':
          this.drawSpeedOrb(ctx, sx + obs.w * 0.5, topY + obs.h * 0.5, obs.w * 0.5, 'slow', time, Boolean(obs.triggered));
          break;
        case 'speed_normal':
          this.drawSpeedOrb(ctx, sx + obs.w * 0.5, topY + obs.h * 0.5, obs.w * 0.5, 'normal', time, Boolean(obs.triggered));
          break;
        case 'saw':
          this.drawSaw(ctx, sx + obs.w * 0.5, topY + obs.h * 0.5, obs.w * 0.5, time);
          break;
      }
    }
  }

  /**
   * Level 10 Event Horizon visual spectacle: every obstacle block passed behind the player tears loose,
   * spirals into the chasing black hole, spaghettifies along the tidal pull vector, glows white-gold/violet,
   * and shreds glowing plasma fragments directly into the singularity maw!
   */
  private drawBlockBeingEatenByBlackHole(
    ctx: CanvasRenderingContext2D,
    r: { x: number; y: number; w: number; h: number },
    cameraX: number,
    groundY: number,
    cameraYOffset: number,
    bhX: number,
    bhY: number,
    p: number,
    seed: number,
    time: number,
    zone: ZoneTheme,
    shape: 'block' | 'spike' | 'saw' = 'block',
  ): void {
    const origCx = r.x - cameraX + r.w * 0.5;
    const origCy = groundY - (r.y - cameraYOffset) - r.h * 0.5;

    // Accelerating gravitational spiral trajectory straight into the Event Horizon:
    // linger visibly in the open gap behind the craft, then whip violently into the maw!
    const ease = Math.pow(p, 1.75);
    const curX = origCx + (bhX - origCx) * ease;
    const swirlDir = origCy < bhY ? -1 : 1;
    const swirlOffset = Math.sin(p * Math.PI) * 38 * swirlDir;
    const curY = origCy + (bhY - origCy) * ease + swirlOffset;
    const pullAngle = Math.atan2(bhY - curY, bhX - curX);

    ctx.save();

    // 1. Curved luminous plasma suction streams ripping off the block straight into the black hole
    ctx.strokeStyle = p > 0.45 ? 'rgba(255, 190, 11, 0.85)' : 'rgba(192, 132, 252, 0.78)';
    ctx.lineWidth = Math.max(1.4, 3.4 * (1 - p * 0.55));
    ctx.shadowColor = '#ffbe0b';
    ctx.shadowBlur = 12;
    for (let s = -1; s <= 1; s++) {
      const startOffY = s * Math.min(36, r.h * 0.28) * (1 - p * 0.7);
      ctx.beginPath();
      ctx.moveTo(curX, curY + startOffY);
      const midX = (curX + bhX) * 0.5;
      const midY = (curY + startOffY + bhY) * 0.5 + s * 20 * (1 - p);
      ctx.quadraticCurveTo(midX, midY, bhX, bhY);
      ctx.stroke();
    }

    // 2. Shredded glowing debris chunks accelerating ahead of the block into the singularity
    ctx.shadowBlur = 10;
    for (let k = 0; k < 6; k++) {
      const kp = Math.min(0.98, p + 0.065 * (k + 1));
      const ke = Math.pow(kp, 1.6);
      const sx = origCx + (bhX - origCx) * ke + Math.sin(seed + k * 2.3 + time * 9) * 12 * (1 - kp);
      const sy = origCy + (bhY - origCy) * ke + Math.sin(kp * Math.PI) * 30 * swirlDir + (k - 2.5) * 9 * (1 - kp);
      const sz = Math.max(3, (9.5 - k * 1.0) * (1 - kp * 0.65));
      ctx.fillStyle = k % 2 === 0 ? '#ffd166' : '#d8b4fe';
      ctx.fillRect(sx - sz * 0.5, sy - sz * 0.5, sz, sz);
    }

    // 3. Spaghettified, tilting, shrinking block body being torn loose & devoured!
    // Hold near full visibility through the first 35% of pull, then stretch & collapse into the maw.
    const shrink = p < 0.35
      ? 1 - p * 0.18
      : Math.pow(Math.max(0.01, 1 - (p - 0.35) / 0.65), 1.15) * 0.937;
    const stretch = 1 + p * 1.75;
    const squeeze = Math.max(0.24, 1 - p * 0.68);
    const spinSign = seed % 2 === 0 ? 1 : -1;

    ctx.translate(curX, curY);
    ctx.rotate(pullAngle);
    ctx.scale(shrink * stretch, shrink * squeeze);
    ctx.rotate(-pullAngle + p * 2.6 * spinSign);

    const bw = r.w;
    const bh = r.h;
    const grad = ctx.createLinearGradient(-bw * 0.5, -bh * 0.5, bw * 0.5, bh * 0.5);
    grad.addColorStop(0, p > 0.35 ? '#4c1d95' : '#1e1b4b');
    grad.addColorStop(1, p > 0.35 ? '#9a3412' : '#0f172a');
    ctx.fillStyle = grad;
    ctx.strokeStyle = p > 0.5 ? '#fff3b0' : p > 0.2 ? '#ffbe0b' : zone.accent;
    ctx.lineWidth = 2.8;
    ctx.shadowColor = p > 0.35 ? '#ffbe0b' : '#c084fc';
    ctx.shadowBlur = 16;
    ctx.globalAlpha = Math.max(0.25, 1 - p * 0.62);

    ctx.beginPath();
    if (shape === 'spike') {
      ctx.moveTo(0, -bh * 0.5);
      ctx.lineTo(bw * 0.5, bh * 0.5);
      ctx.lineTo(-bw * 0.5, bh * 0.5);
      ctx.closePath();
    } else if (shape === 'saw') {
      ctx.arc(0, 0, bw * 0.45, 0, Math.PI * 2);
    } else {
      ctx.roundRect(-bw * 0.5, -bh * 0.5, bw, bh, 4);
    }
    ctx.fill();
    ctx.stroke();

    ctx.restore();
  }

  /**
   * Level 11 Deep Space background: pitch-black cosmos filled with multi-layer twinkling stars,
   * glowing violet/cyan nebula clouds, a distant ringed planet, and faint wormhole star-streaks!
   */
  private drawDeepSpaceSky(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    groundY: number,
    frame: RenderFrameInput,
  ): void {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#010207');
    grad.addColorStop(0.55, '#040614');
    grad.addColorStop(1, '#090c22');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // 1. Soft drifting deep-space nebula clouds (violet, teal, and subtle magenta)
    const nebScroll = frame.cameraX * 0.018;
    const nebulae = [
      { ox: 0.28, oy: 0.26, r: 290, col: 'rgba(139, 92, 246, 0.13)' },
      { ox: 0.68, oy: 0.34, r: 340, col: 'rgba(0, 240, 255, 0.10)' },
      { ox: 0.92, oy: 0.22, r: 260, col: 'rgba(255, 45, 120, 0.09)' },
    ];
    for (const neb of nebulae) {
      const nx = (((neb.ox * w - nebScroll) % (w + 480)) + (w + 480)) % (w + 480) - 240;
      const ny = neb.oy * groundY;
      const ng = ctx.createRadialGradient(nx, ny, 12, nx, ny, neb.r);
      ng.addColorStop(0, neb.col);
      ng.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = ng;
      ctx.fillRect(nx - neb.r, ny - neb.r, neb.r * 2, neb.r * 2);
    }

    // 2. Distant ringed exoplanet slowly drifting in the far right cosmos
    const planetX = (((w * 0.82 - frame.cameraX * 0.008) % (w + 300)) + (w + 300)) % (w + 300) - 120;
    const planetY = Math.max(96, groundY * 0.3);
    ctx.save();
    ctx.translate(planetX, planetY);
    const pGrad = ctx.createRadialGradient(-12, -10, 4, 0, 0, 38);
    pGrad.addColorStop(0, '#38bdf8');
    pGrad.addColorStop(0.6, '#1e1b4b');
    pGrad.addColorStop(1, '#050614');
    ctx.fillStyle = pGrad;
    ctx.beginPath();
    ctx.arc(0, 0, 36, 0, Math.PI * 2);
    ctx.fill();
    ctx.rotate(-0.28);
    ctx.strokeStyle = 'rgba(192, 132, 252, 0.38)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(0, 0, 68, 13, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // 3. Rich 3-layer parallax starfield (130 crisp twinkling stars across the entire void!)
    for (let i = 0; i < 130; i++) {
      const layer = i % 3;
      const parallax = layer === 0 ? 0.015 : layer === 1 ? 0.045 : 0.1;
      const seedX = ((i * 397.13) % 1000) / 1000;
      const seedY = ((i * 211.79) % 1000) / 1000;
      const sx = (((seedX * (w + 200) - frame.cameraX * parallax) % (w + 200)) + (w + 200)) % (w + 200) - 100;
      const sy = 14 + seedY * (groundY - 26);
      const twinkle = 0.45 + 0.55 * Math.abs(Math.sin(frame.time * (1.2 + (i % 5) * 0.5) + i));
      const sz = layer === 2 ? 2.4 : layer === 1 ? 1.8 : 1.2;
      ctx.fillStyle =
        i % 9 === 0
          ? `rgba(56, 232, 255, ${twinkle})`
          : i % 11 === 0
            ? `rgba(255, 209, 102, ${twinkle})`
            : i % 13 === 0
              ? `rgba(216, 180, 254, ${twinkle})`
              : `rgba(240, 246, 255, ${twinkle * 0.92})`;
      ctx.fillRect(sx, sy, sz, sz);
    }

    // 4. Subtle cosmic horizon glow just above the space deck
    const hGrad = ctx.createLinearGradient(0, groundY - 72, 0, groundY);
    hGrad.addColorStop(0, 'rgba(0, 0, 0, 0)');
    hGrad.addColorStop(1, `${frame.zone.horizonGlow}28`);
    ctx.fillStyle = hGrad;
    ctx.fillRect(0, groundY - 72, w, 72);
  }

  /** Sparse floating deep-space asteroid silhouettes drifting in the distant void (Level 11) */
  private drawDeepSpaceAsteroids(
    ctx: CanvasRenderingContext2D,
    w: number,
    groundY: number,
    cameraX: number,
    zone: ZoneTheme,
    time: number,
  ): void {
    const spacing = 340;
    const scroll = cameraX * 0.14;
    const startIdx = Math.floor((scroll - 200) / spacing);
    const endIdx = Math.ceil((scroll + w + 200) / spacing);

    ctx.save();
    for (let i = startIdx; i <= endIdx; i++) {
      const h1 = Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1;
      const h2 = Math.abs(Math.sin(i * 78.233) * 43758.5453) % 1;
      const ax = i * spacing - scroll;
      const ay = 100 + h1 * Math.max(80, groundY - 210) + Math.sin(time * 0.9 + i) * 7;
      const r = 14 + h2 * 22;

      ctx.save();
      ctx.translate(ax, ay);
      ctx.rotate(time * (0.08 + h1 * 0.12) * (i % 2 === 0 ? 1 : -1));
      ctx.fillStyle = 'rgba(13, 17, 38, 0.72)';
      ctx.strokeStyle = `${zone.accent}44`;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      const sides = 6 + (Math.abs(i) % 3);
      for (let s = 0; s < sides; s++) {
        const ang = (s / sides) * Math.PI * 2;
        const rad = r * (0.76 + 0.24 * Math.sin(i * 3.1 + s * 2.7));
        if (s === 0) ctx.moveTo(Math.cos(ang) * rad, Math.sin(ang) * rad);
        else ctx.lineTo(Math.cos(ang) * rad, Math.sin(ang) * rad);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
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

  private drawIceSpire(
    ctx: CanvasRenderingContext2D,
    x: number,
    topY: number,
    w: number,
    h: number,
    hanging: boolean,
    zone: ZoneTheme,
    beatPulse: number,
    isVoidPrism = false,
  ): void {
    const cx = x + w * 0.5;
    const baseY = hanging ? topY : topY + h;
    const tipY = hanging ? topY + h : topY;
    const dir = hanging ? 1 : -1;

    ctx.save();
    // Main faceted crystal spire silhouette (broad base tapering sharply to a point)
    ctx.beginPath();
    ctx.moveTo(x + 2, baseY);
    ctx.lineTo(x + w * 0.16, baseY + dir * h * 0.36);
    ctx.lineTo(x + w * 0.28, baseY + dir * h * 0.26);
    ctx.lineTo(cx, tipY);
    ctx.lineTo(x + w * 0.74, baseY + dir * h * 0.32);
    ctx.lineTo(x + w * 0.86, baseY + dir * h * 0.44);
    ctx.lineTo(x + w - 2, baseY);
    ctx.closePath();

    const bodyGrad = ctx.createLinearGradient(x, baseY, x, tipY);
    if (isVoidPrism) {
      bodyGrad.addColorStop(0, '#1e093b');
      bodyGrad.addColorStop(0.55, '#3b1068');
      bodyGrad.addColorStop(1, '#6b1d9e');
    } else {
      bodyGrad.addColorStop(0, '#0a1c3b');
      bodyGrad.addColorStop(0.55, '#123764');
      bodyGrad.addColorStop(1, '#1e5388');
    }
    ctx.fillStyle = bodyGrad;
    ctx.fill();

    // Glowing crystal perimeter
    const edgeCol = isVoidPrism ? '#ff4fd8' : zone.accent;
    ctx.shadowColor = edgeCol;
    ctx.shadowBlur = 10 + beatPulse * 6;
    ctx.strokeStyle = edgeCol;
    ctx.lineWidth = 2.2;
    ctx.stroke();

    // Bright internal faceted crystal ridge from base to tip
    ctx.shadowBlur = 0;
    ctx.beginPath();
    ctx.moveTo(cx, tipY + dir * 4);
    ctx.lineTo(cx - w * 0.12, baseY + dir * h * 0.42);
    ctx.lineTo(cx, baseY);
    ctx.closePath();
    ctx.fillStyle = isVoidPrism ? 'rgba(255, 190, 11, 0.22)' : 'rgba(165, 243, 252, 0.22)';
    ctx.fill();

    ctx.strokeStyle = isVoidPrism ? 'rgba(255, 224, 130, 0.5)' : 'rgba(224, 242, 254, 0.45)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(cx, tipY + dir * 6);
    ctx.lineTo(cx, baseY - dir * 6);
    ctx.stroke();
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

  private drawCryoSpirePillar(
    ctx: CanvasRenderingContext2D,
    x: number,
    topY: number,
    w: number,
    h: number,
    zone: ZoneTheme,
    beatPulse: number,
  ): void {
    ctx.save();
    // Frosted dark-sapphire crystalline ice barrier
    const bodyGrad = ctx.createLinearGradient(x, topY, x + w, topY + h);
    bodyGrad.addColorStop(0, '#102d54');
    bodyGrad.addColorStop(0.5, '#091933');
    bodyGrad.addColorStop(1, '#12264d');
    ctx.fillStyle = bodyGrad;
    ctx.fillRect(x, topY, w, h);

    // Clipped crystalline facet sheen lines inside barrier
    ctx.save();
    ctx.beginPath();
    ctx.rect(x + 3, topY + 3, Math.max(0, w - 6), Math.max(0, h - 6));
    ctx.clip();
    ctx.strokeStyle = 'rgba(165, 243, 252, 0.16)';
    ctx.lineWidth = 2;
    for (let d = -h; d < w + h; d += 32) {
      ctx.beginPath();
      ctx.moveTo(x + d, topY);
      ctx.lineTo(x + d + 24, topY + h);
      ctx.stroke();
    }
    ctx.restore();

    // Glowing ice-violet perimeter outline
    ctx.shadowColor = zone.accentSecondary;
    ctx.shadowBlur = 8 + beatPulse * 5;
    ctx.strokeStyle = zone.accentSecondary;
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 1, topY + 1, w - 2, h - 2);

    // Crisp glacial-cyan horizontal edge caps for razor-sharp tunnel & gap readability
    ctx.shadowColor = zone.accent;
    ctx.shadowBlur = 8;
    ctx.fillStyle = zone.accent;
    ctx.fillRect(x, topY, w, 3.5);
    ctx.fillRect(x, topY + h - 3.5, w, 3.5);
    ctx.restore();
  }

  private drawVoidPrismPillar(
    ctx: CanvasRenderingContext2D,
    x: number,
    topY: number,
    w: number,
    h: number,
    zone: ZoneTheme,
    beatPulse: number,
  ): void {
    ctx.save();
    // Deep ultraviolet obsidian prism monolith
    const bodyGrad = ctx.createLinearGradient(x, topY, x + w, topY + h);
    bodyGrad.addColorStop(0, '#2a0f4d');
    bodyGrad.addColorStop(0.5, '#130728');
    bodyGrad.addColorStop(1, '#260b44');
    ctx.fillStyle = bodyGrad;
    ctx.fillRect(x, topY, w, h);

    // Clipped golden-violet chevron phase lattice inside the monolith
    ctx.save();
    ctx.beginPath();
    ctx.rect(x + 3, topY + 3, Math.max(0, w - 6), Math.max(0, h - 6));
    ctx.clip();
    ctx.strokeStyle = 'rgba(255, 190, 11, 0.16)';
    ctx.lineWidth = 2;
    for (let d = -h; d < w + h; d += 28) {
      ctx.beginPath();
      ctx.moveTo(x + d, topY);
      ctx.lineTo(x + d - 20, topY + h);
      ctx.stroke();
    }
    ctx.restore();

    // Central luminous violet phase core seam on wider pillars
    if (w >= 40 && h >= 44) {
      ctx.fillStyle = 'rgba(168, 85, 247, 0.28)';
      ctx.fillRect(x + w * 0.5 - 2.5, topY + 10, 5, h - 20);
    }

    // Crisp violet-magenta outline
    ctx.shadowColor = zone.accent;
    ctx.shadowBlur = 8 + beatPulse * 6;
    ctx.strokeStyle = zone.accent;
    ctx.lineWidth = 2.1;
    ctx.strokeRect(x + 1, topY + 1, w - 2, h - 2);

    // High-contrast mint/gold end caps for instant split-route & gate readability
    ctx.shadowColor = zone.accentSecondary;
    ctx.shadowBlur = 8;
    ctx.fillStyle = zone.accentSecondary;
    ctx.fillRect(x, topY, w, 3.5);
    ctx.fillRect(x, topY + h - 3.5, w, 3.5);
    ctx.restore();
  }

  private drawFluxCorridorPillar(
    ctx: CanvasRenderingContext2D,
    x: number,
    topY: number,
    w: number,
    h: number,
    zone: ZoneTheme,
    beatPulse: number,
  ): void {
    ctx.save();
    const bodyGrad = ctx.createLinearGradient(x, topY, x + w, topY + h);
    bodyGrad.addColorStop(0, '#0b1c26');
    bodyGrad.addColorStop(0.5, '#07121b');
    bodyGrad.addColorStop(1, '#12192b');
    ctx.fillStyle = bodyGrad;
    ctx.fillRect(x, topY, w, h);

    // Subtle horizontal induction bands inside pillar
    ctx.fillStyle = zone.accent;
    ctx.globalAlpha = 0.16;
    for (let y = topY + 14; y < topY + h - 14; y += 22) {
      ctx.fillRect(x + 5, y, Math.max(2, w - 10), 2.5);
    }
    ctx.globalAlpha = 1;

    // Bright polarity-reactive neon outline
    ctx.shadowColor = zone.accent;
    ctx.shadowBlur = 8 + beatPulse * 6;
    ctx.strokeStyle = zone.accent;
    ctx.lineWidth = 2.1;
    ctx.strokeRect(x + 1, topY + 1, w - 2, h - 2);

    // Crisp secondary end caps for fast altitude readability
    ctx.shadowColor = zone.accentSecondary;
    ctx.shadowBlur = 8;
    ctx.fillStyle = zone.accentSecondary;
    ctx.fillRect(x, topY, w, 3.5);
    ctx.fillRect(x, topY + h - 3.5, w, 3.5);
    ctx.restore();
  }

  /**
   * Renders moving vertical flight gates & oscillating blocks (Level 7+):
   * draws a subtle vertical guide-track rail plus electric plasma-rimmed pillars with
   * directional motion chevrons so moving barriers are immediately distinct from static ones.
   */
  private drawMovingFlightObstacle(
    ctx: CanvasRenderingContext2D,
    obs: Obstacle,
    cameraX: number,
    groundY: number,
    cameraYOffset: number,
    ceilingHeightPx: number,
    time: number,
    zone: ZoneTheme,
    beatPulse: number,
  ): void {
    const rects = getFlightSolidRects(obs, time, ceilingHeightPx);
    const sx = obs.x - cameraX;
    const cx = sx + obs.w * 0.5;
    const botY = groundY + cameraYOffset;
    const topY = groundY - (ceilingHeightPx - cameraYOffset);

    // Subtle vertical dashed guide track spanning the motion range
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 209, 102, 0.22)';
    ctx.lineWidth = 2;
    ctx.setLineDash([7, 7]);
    ctx.beginPath();
    ctx.moveTo(cx, topY + 6);
    ctx.lineTo(cx, botY - 6);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    // Instantaneous vertical velocity sign for directional chevron cue
    const m = obs.flightMotion;
    const velSign = m ? (Math.cos(time * m.omega + m.phase) >= 0 ? -1 : 1) : 1; // screen Y: -1 = moving up, +1 = moving down
    const strokeCol = '#ffbe0b';
    const capCol = zone.accentSecondary;

    for (const r of rects) {
      const rx = r.x - cameraX;
      const rBot = groundY - (r.y - cameraYOffset);
      const rTop = rBot - r.h;

      ctx.save();
      const grad = ctx.createLinearGradient(rx, rTop, rx + r.w, rBot);
      grad.addColorStop(0, '#2a1238');
      grad.addColorStop(0.5, '#190b28');
      grad.addColorStop(1, '#2d1226');
      ctx.fillStyle = grad;
      ctx.fillRect(rx, rTop, r.w, r.h);

      // Animated motion chevron pips inside the moving barrier
      if (r.h >= 34) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(rx + 4, rTop + 6, Math.max(2, r.w - 8), Math.max(2, r.h - 12));
        ctx.clip();
        ctx.strokeStyle = 'rgba(255, 209, 102, 0.55)';
        ctx.lineWidth = 2;
        const shift = (((time * 42) % 28) * velSign + 28) % 28;
        for (let py = rTop - 28 + shift; py < rBot + 28; py += 28) {
          ctx.beginPath();
          ctx.moveTo(cx - 8, py - velSign * 5);
          ctx.lineTo(cx, py + velSign * 4);
          ctx.lineTo(cx + 8, py - velSign * 5);
          ctx.stroke();
        }
        ctx.restore();
      }

      // Luminous amber-gold moving-barrier outline + hot gap-edge caps
      ctx.shadowColor = strokeCol;
      ctx.shadowBlur = 10 + beatPulse * 6;
      ctx.strokeStyle = strokeCol;
      ctx.lineWidth = 2.2;
      ctx.strokeRect(rx + 1, rTop + 1, r.w - 2, r.h - 2);

      ctx.shadowColor = capCol;
      ctx.shadowBlur = 10;
      ctx.fillStyle = capCol;
      ctx.fillRect(rx, rTop, r.w, 4);
      ctx.fillRect(rx, rBot - 4, r.w, 4);
      ctx.restore();
    }

    // Highlight the pass-through aperture window on oscillate-gate walls so the hole pops immediately!
    if (m?.kind === 'oscillate-gate') {
      const tOsc = 0.5 + 0.5 * Math.sin(time * m.omega + m.phase);
      const gapBottom = m.minGapBottomPx + (m.maxGapBottomPx - m.minGapBottomPx) * tOsc;
      const gapTop = gapBottom + m.gapHeightPx;
      const holeBotY = groundY - (gapBottom - cameraYOffset);
      const holeTopY = groundY - (gapTop - cameraYOffset);
      const holeH = Math.max(4, holeBotY - holeTopY);
      const hx = obs.x - cameraX;

      ctx.save();
      ctx.fillStyle = 'rgba(0, 245, 212, 0.08)';
      ctx.fillRect(hx + 2, holeTopY, obs.w - 4, holeH);
      ctx.strokeStyle = '#00f5d4';
      ctx.shadowColor = '#00f5d4';
      ctx.shadowBlur = 10 + beatPulse * 5;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(hx, holeTopY + 1);
      ctx.lineTo(hx + obs.w, holeTopY + 1);
      ctx.moveTo(hx, holeBotY - 1);
      ctx.lineTo(hx + obs.w, holeBotY - 1);
      ctx.stroke();
      ctx.restore();
    }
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
    inverted = false,
  ): void {
    const color = triggered ? '#ffffff' : '#c8ff2e';
    ctx.save();
    ctx.shadowColor = '#c8ff2e';
    ctx.shadowBlur = 14;
    ctx.fillStyle = color;
    ctx.beginPath();
    if (inverted) {
      ctx.roundRect(x + 3, topY, w - 6, h - 4, [2, 2, 8, 8]);
    } else {
      ctx.roundRect(x + 3, topY + 4, w - 6, h - 4, [8, 8, 2, 2]);
    }
    ctx.fill();

    // Animated launch chevron (rising above floor pad, or dropping below upside-down ceiling pad)
    const bob = (time * 32) % 14;
    ctx.strokeStyle = '#c8ff2e';
    ctx.lineWidth = 2;
    ctx.globalAlpha = 1 - bob / 14;
    ctx.beginPath();
    if (inverted) {
      const baseY = topY + h + 4 + bob;
      ctx.moveTo(x + w * 0.28, baseY);
      ctx.lineTo(x + w * 0.5, baseY + 8);
      ctx.lineTo(x + w * 0.72, baseY);
    } else {
      ctx.moveTo(x + w * 0.28, topY - 4 - bob);
      ctx.lineTo(x + w * 0.5, topY - 12 - bob);
      ctx.lineTo(x + w * 0.72, topY - 4 - bob);
    }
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

  /**
   * Level 12 Horizontal Left-Pointing Side Spike mounted on the front vertical face of hanging walls.
   */
  private drawLeftSpike(
    ctx: CanvasRenderingContext2D,
    x: number,
    topY: number,
    w: number,
    h: number,
    beatPulse: number,
  ): void {
    ctx.save();
    ctx.shadowColor = '#ff2d78';
    ctx.shadowBlur = 11 + beatPulse * 6;
    ctx.fillStyle = '#19061b';
    ctx.strokeStyle = '#ff2d78';
    ctx.lineWidth = 2.4;

    // Outer razor triangle: base along right edge (x + w), tip pointing LEFT at (x, midY)
    const midY = topY + h * 0.5;
    ctx.beginPath();
    ctx.moveTo(x + 1, midY);
    ctx.lineTo(x + w, topY + 2);
    ctx.lineTo(x + w, topY + h - 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Crisp neon inner bevel
    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(255, 160, 210, 0.72)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(x + 10, midY);
    ctx.lineTo(x + w - 5, topY + 9);
    ctx.lineTo(x + w - 5, topY + h - 9);
    ctx.closePath();
    ctx.stroke();
    ctx.restore();
  }

  /**
   * Level 12 Black Slam Orb: pitch-black void core ringed by a blazing electric-white / magenta rim
   * with a crisp downward chevron (▼). Tapping in mid-air rockets the player straight down!
   */
  private drawSlamOrb(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    r: number,
    time: number,
    triggered: boolean,
  ): void {
    const pulse = 1 + Math.sin(time * 9) * 0.08;
    const dropBob = (time * 28) % 14;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.globalAlpha = triggered ? 0.3 : 1;

    // High-contrast bright white-violet aura behind the black orb so it stands out sharply on dark skies
    const aura = ctx.createRadialGradient(0, 0, r * 0.55, 0, 0, r * 2.15 * pulse);
    aura.addColorStop(0, 'rgba(255, 255, 255, 0.85)');
    aura.addColorStop(0.45, 'rgba(255, 45, 120, 0.42)');
    aura.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, 0, r * 2.15 * pulse, 0, Math.PI * 2);
    ctx.fill();

    // Counter-rotating bright white/silver outer dashed ring
    ctx.save();
    ctx.rotate(-time * 4.5);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.6;
    ctx.shadowColor = '#ffffff';
    ctx.shadowBlur = 14;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.18 * pulse, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Pitch-black core orb with crisp white rim
    ctx.fillStyle = '#030308';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.6;
    ctx.shadowColor = '#ff2d78';
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.84, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Inner dark-crimson ring accent
    ctx.strokeStyle = 'rgba(255, 45, 120, 0.78)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.64, 0, Math.PI * 2);
    ctx.stroke();

    // Crisp white downward slam chevron inside the black core
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(-7, -4);
    ctx.lineTo(7, -4);
    ctx.lineTo(0, 7);
    ctx.closePath();
    ctx.fill();

    // Subtle animated downward drop arrow pulsing below the orb
    ctx.strokeStyle = `rgba(255, 255, 255, ${(0.85 - dropBob / 16).toFixed(2)})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-6, r + 4 + dropBob);
    ctx.lineTo(0, r + 10 + dropBob);
    ctx.lineTo(6, r + 4 + dropBob);
    ctx.stroke();

    ctx.restore();
  }

  /**
   * Level 11 Speed Orbs: FAST (blazing amber-gold double chevron ▶▶), SLOW (ice-cyan brake chevron ◀),
   * and NORMAL (emerald 1× reset). Clearly labelled so players read & jump onto the right orb!
   */
  private drawSpeedOrb(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    r: number,
    kind: 'fast' | 'slow' | 'normal',
    time: number,
    triggered: boolean,
  ): void {
    const col = kind === 'fast' ? '#ff9f1c' : kind === 'slow' ? '#38e8ff' : '#00f5a0';
    const core = kind === 'fast' ? '#fff3b0' : kind === 'slow' ? '#d8f8ff' : '#d8ffef';
    const spinSpeed = kind === 'fast' ? 6.4 : kind === 'slow' ? -1.8 : 3.2;
    const pulse = 1 + Math.sin(time * (kind === 'fast' ? 11 : 5)) * 0.08;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.globalAlpha = triggered ? 0.3 : 1;

    // Soft outer energy halo
    const halo = ctx.createRadialGradient(0, 0, r * 0.25, 0, 0, r * 1.65);
    halo.addColorStop(0, kind === 'fast' ? 'rgba(255, 159, 28, 0.36)' : kind === 'slow' ? 'rgba(56, 232, 255, 0.34)' : 'rgba(0, 245, 160, 0.3)');
    halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.65, 0, Math.PI * 2);
    ctx.fill();

    // Rotating segmented outer ring
    ctx.save();
    ctx.rotate(time * spinSpeed);
    ctx.strokeStyle = col;
    ctx.shadowColor = col;
    ctx.shadowBlur = 16;
    ctx.lineWidth = 3.2;
    ctx.setLineDash(kind === 'fast' ? [12, 5] : [7, 7]);
    ctx.beginPath();
    ctx.arc(0, 0, r * pulse, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Dark interior disc for razor-sharp icon contrast
    ctx.fillStyle = 'rgba(8, 12, 28, 0.86)';
    ctx.strokeStyle = core;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.78, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Distinct centre symbol: ▶▶ (FAST), ◀ (SLOW), 1× (NORMAL)
    ctx.fillStyle = core;
    ctx.shadowColor = col;
    ctx.shadowBlur = 8;
    if (kind === 'fast') {
      for (const ox of [-5.5, 3.5]) {
        ctx.beginPath();
        ctx.moveTo(ox - 4, -6.5);
        ctx.lineTo(ox + 4.5, 0);
        ctx.lineTo(ox - 4, 6.5);
        ctx.closePath();
        ctx.fill();
      }
    } else if (kind === 'slow') {
      // Crisp left-pointing brake chevron + vertical bar
      ctx.beginPath();
      ctx.moveTo(6.5, -6.5);
      ctx.lineTo(-3.5, 0);
      ctx.lineTo(6.5, 6.5);
      ctx.closePath();
      ctx.fill();
      ctx.fillRect(-7.5, -6.5, 2.8, 13);
    } else {
      ctx.font = '800 11px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('1×', 0, 0.5);
    }

    // Crisp micro-tag just above the orb so the player instantly reads FAST / SLOW
    ctx.shadowBlur = 6;
    ctx.font = '800 10px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillStyle = col;
    ctx.fillText(kind === 'fast' ? 'FAST' : kind === 'slow' ? 'SLOW' : '1×', 0, -r - 4);

    ctx.restore();
  }

  /** Kinetic speed lines when running FAST (1.45×) or cool time-dilation tint when SLOW (0.68×) */
  private drawSpeedOverlay(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    speedMult: number,
    time: number,
  ): void {
    ctx.save();
    if (speedMult > 1.05) {
      // Blazing golden horizontal speed-streaks along viewport edges
      ctx.strokeStyle = 'rgba(255, 190, 59, 0.28)';
      ctx.lineWidth = 2;
      for (let i = 0; i < 14; i++) {
        const yBand = i < 7 ? 78 + i * 26 : height - 42 - (i - 7) * 26;
        const speed = 920 + (i % 4) * 260;
        const len = 70 + (i % 3) * 45;
        const x = width - (((time * speed + i * 213) % (width + len + 80)) - 40);
        ctx.beginPath();
        ctx.moveTo(x, yBand);
        ctx.lineTo(x + len, yBand);
        ctx.stroke();
      }
    } else if (speedMult < 0.95) {
      // Cool cyan time-dilation vignette edge glow
      const vig = ctx.createRadialGradient(
        width * 0.5,
        height * 0.5,
        Math.min(width, height) * 0.34,
        width * 0.5,
        height * 0.5,
        Math.max(width, height) * 0.68,
      );
      vig.addColorStop(0, 'rgba(56, 232, 255, 0)');
      vig.addColorStop(1, 'rgba(56, 232, 255, 0.14)');
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, width, height);
    }
    ctx.restore();
  }

  /**
   * Level 11 Paired Teleport Wormhole Portals: renders swirling Entry & Exit rift rings
   * linked by a luminous overhead energy tether arc so players see where each warp sends them.
   */
  private drawWarpPortals(
    ctx: CanvasRenderingContext2D,
    portals: WarpPortal[],
    cameraX: number,
    groundY: number,
    cameraYOffset: number,
    time: number,
  ): void {
    const viewLeft = cameraX - 180;
    const viewRight = cameraX + this.width + 180;

    for (const wp of portals) {
      if (wp.exitX < viewLeft || wp.entryX > viewRight) continue;
      const col = wp.color ?? '#00f0ff';
      const ex = wp.entryX - cameraX;
      const ey = groundY + cameraYOffset - (wp.entryY + wp.entryH * 0.5);
      const rx = wp.exitX - cameraX;
      const ry = groundY + cameraYOffset - (wp.exitY + 44);
      const portalRy = Math.max(32, wp.entryH * 0.5);

      ctx.save();

      // 1. Subtle dashed wormhole tether arc linking Entry -> Exit above the impassable barrier
      ctx.strokeStyle = col;
      ctx.globalAlpha = wp.triggered ? 0.18 : 0.38;
      ctx.lineWidth = 2;
      ctx.setLineDash([8, 8]);
      ctx.lineDashOffset = -time * 58;
      ctx.beginPath();
      ctx.moveTo(ex, ey - portalRy * 0.7);
      const arcMidX = (ex + rx) * 0.5;
      const arcMidY = Math.min(ey, ry) - Math.min(180, 68 + (rx - ex) * 0.16);
      ctx.quadraticCurveTo(arcMidX, arcMidY, rx, ry - 36);
      ctx.stroke();
      ctx.setLineDash([]);

      // 2. Entry Portal Ring (blazing inward-swirling vertical rift)
      this.drawSingleWarpRing(ctx, ex, ey, 20, portalRy, col, time, true, Boolean(wp.triggered), wp.label ?? 'WARP IN');

      // 3. Exit Portal Ring (emerald-tinted outward rift)
      const exitLabel =
        wp.exitGravityDirection === -1
          ? 'INVERT ▲'
          : wp.exitGravityDirection === 1
            ? 'NORMAL ▼'
            : 'EXIT';
      this.drawSingleWarpRing(ctx, rx, ry, 18, 42, col, time, false, Boolean(wp.triggered), exitLabel);

      ctx.restore();
    }
  }

  private drawSingleWarpRing(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    rx: number,
    ry: number,
    col: string,
    time: number,
    isEntry: boolean,
    triggered: boolean,
    label: string,
  ): void {
    const pulse = 1 + Math.sin(time * 7 + (isEntry ? 0 : Math.PI)) * 0.06;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.globalAlpha = triggered ? 0.48 : 1;

    // Luminous oval rift backdrop
    const grad = ctx.createRadialGradient(0, 0, 2, 0, 0, ry * 1.15);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.32, col);
    grad.addColorStop(0.72, 'rgba(130, 40, 220, 0.36)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx * 1.55 * pulse, ry * 1.15 * pulse, 0, 0, Math.PI * 2);
    ctx.fill();

    // Inner dark wormhole throat
    ctx.fillStyle = isEntry ? 'rgba(6, 10, 28, 0.85)' : 'rgba(6, 26, 36, 0.72)';
    ctx.beginPath();
    ctx.ellipse(0, 0, rx * 0.62, ry * 0.76, 0, 0, Math.PI * 2);
    ctx.fill();

    // Counter-rotating dashed energy rims
    ctx.strokeStyle = '#ffffff';
    ctx.shadowColor = col;
    ctx.shadowBlur = 16;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx * pulse, ry * pulse, 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = col;
    ctx.lineWidth = 2.2;
    ctx.setLineDash([10, 6]);
    ctx.lineDashOffset = (isEntry ? -1 : 1) * time * 55;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx * 1.24 * pulse, ry * 1.08 * pulse, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Label pill above portal
    ctx.font = '800 10px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillStyle = '#ffffff';
    ctx.shadowBlur = 8;
    ctx.fillText(label, 0, -ry - 8);

    ctx.restore();
  }

  /**
   * Level 11 8.0-second Black Hole Escape Finale:
   * - Act 1 (0.00..0.31 / 0.0..2.5s): Colossal black hole erupts behind us on the left and pulls our struggling cube backward!
   * - Act 2 (0.31..0.65 / 2.5..5.2s): Cube ignites cyan-emerald WARP OVERDRIVE and fights inch-by-inch rightward to the Escape Rift Portal!
   * - Act 3 (0.65..0.825 / 5.2..6.6s): Cube breaches through the Escape Rift in a blinding flash while the black hole lunges after us!
   * - Act 4 (0.825..1.00 / 6.6..8.0s): Safe-horizon side — the Escape Rift rapidly shrinks and snaps shut behind us, sealing out the black hole!
   */
  private drawBlackHoleEscapeFinale(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    groundY: number,
    progress: number,
    time: number,
    zone: ZoneTheme,
  ): void {
    const t = Math.max(0, Math.min(1, progress));
    const cy = Math.min(height * 0.5, groundY - 125);
    const bhX = t < 0.65
      ? width * (0.14 + Math.min(1, t / 0.65) * 0.14)
      : width * (0.28 + Math.min(1, (t - 0.65) / 0.175) * 0.24);
    const portalX = width * 0.80;

    ctx.save();

    if (t < 0.72) {
      // ==================== ACTS 1–3a: SINGULARITY SIDE (PULLING US IN -> OVERDRIVE -> BREACH) ====================
      const darkAlpha = Math.min(0.88, 0.45 + t * 0.7);
      const bg = ctx.createLinearGradient(0, 0, width, 0);
      bg.addColorStop(0, `rgba(4, 2, 14, ${darkAlpha})`);
      bg.addColorStop(0.55, `rgba(14, 8, 34, ${darkAlpha * 0.85})`);
      bg.addColorStop(1, `rgba(6, 26, 44, ${darkAlpha * 0.82})`);
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, width, height);

      // 1. Violent leftward gravitational debris & suction streams pulling EVERYTHING toward the black hole
      for (let i = 0; i < 42; i++) {
        const seed = (i * 0.6180339) % 1;
        const streamP = (time * (0.85 + seed * 0.9) + seed) % 1;
        const startX = width * (0.35 + seed * 0.68);
        const startY = cy + (Math.sin(i * 4.7) * height * 0.42);
        const sx = startX + (bhX - startX) * (streamP * streamP);
        const sy = startY + (cy - startY) * (streamP * streamP) + Math.sin(streamP * Math.PI) * (i % 2 === 0 ? 22 : -22);
        const len = 18 + streamP * 55;
        ctx.strokeStyle = i % 3 === 0 ? 'rgba(255, 190, 11, 0.65)' : 'rgba(192, 132, 252, 0.58)';
        ctx.lineWidth = 1.4 + (i % 3) * 0.7;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx + len * 0.7, sy + (startY - cy) * 0.04);
        ctx.stroke();
      }

      // 2. Colossal roaring Black Hole on the left growing as it tries to swallow us
      const bhRadius = Math.min(width, height) * (0.11 + Math.min(1, t / 0.65) * 0.085);
      this.drawChasingBlackHole(ctx, bhX, cy, bhRadius, time * 1.45, 0.6 + Math.sin(time * 12) * 0.3, 0.85, zone);

      // 3. Escape Rift Portal shimmering on the right (our salvation!)
      const pPulse = 1 + Math.sin(time * 9) * 0.07;
      const pRx = 34 * pPulse;
      const pRy = Math.min(145, height * 0.24) * pPulse;
      ctx.save();
      ctx.translate(portalX, cy);
      const pHalo = ctx.createRadialGradient(0, 0, 8, 0, 0, pRy * 1.75);
      pHalo.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
      pHalo.addColorStop(0.28, 'rgba(0, 245, 212, 0.68)');
      pHalo.addColorStop(0.65, 'rgba(0, 240, 255, 0.24)');
      pHalo.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = pHalo;
      ctx.beginPath();
      ctx.ellipse(0, 0, pRx * 2.8, pRy * 1.65, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#ffffff';
      ctx.shadowColor = '#00f5d4';
      ctx.shadowBlur = 24;
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.ellipse(0, 0, pRx, pRy, 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = '#00f5a0';
      ctx.lineWidth = 3;
      ctx.setLineDash([14, 8]);
      ctx.lineDashOffset = -time * 75;
      ctx.beginPath();
      ctx.ellipse(0, 0, pRx * 1.32, pRy * 1.14, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      // 4. Our Player Cube — pulled backward in Act 1, then igniting OVERDRIVE and fighting right into the portal in Act 2-3!
      let cubeX = width * 0.56;
      let cubeY = cy + Math.sin(time * 9) * 8;
      let cubeScale = 1;
      let overdrive = 0;
      if (t < 0.31) {
        // Act 1: Dragged terrifyingly close to the black hole photon ring!
        const p1 = t / 0.31;
        const dragEase = p1 * p1 * (3 - 2 * p1);
        cubeX = width * 0.58 - dragEase * (width * 0.58 - (bhX + bhRadius * 1.55));
        cubeY = cy + Math.sin(time * 18) * (4 + p1 * 9);
      } else if (t < 0.65) {
        // Act 2: OVERDRIVE ENGAGED! Fighting hard inch-by-inch rightward toward the portal!
        const p2 = (t - 0.31) / 0.34;
        overdrive = Math.min(1, p2 * 2.2);
        const startX = bhX + bhRadius * 1.55;
        // Dramatic tug-of-war struggle wave superimposed on forward climb!
        const struggle = Math.sin(p2 * Math.PI * 5) * 14 * (1 - p2 * 0.6);
        cubeX = startX + (portalX - 38 - startX) * Math.pow(p2, 1.35) + struggle;
        cubeY = cy + Math.sin(time * 14) * (7 * (1 - p2 * 0.5));
      } else {
        // Act 3a: Slicing straight INTO the Escape Rift!
        const p3 = (t - 0.65) / 0.07;
        overdrive = 1;
        cubeX = portalX - 38 + p3 * 46;
        cubeY = cy;
        cubeScale = Math.max(0.05, 1 - p3 * 0.9);
      }

      // Purple tidal tendrils visibly latching onto the cube during Act 1–2!
      if (t < 0.66) {
        ctx.strokeStyle = 'rgba(216, 180, 254, 0.78)';
        ctx.lineWidth = 2.4;
        ctx.shadowColor = '#c084fc';
        ctx.shadowBlur = 12;
        for (let k = -1; k <= 1; k++) {
          ctx.beginPath();
          ctx.moveTo(cubeX - 18, cubeY + k * 12);
          ctx.quadraticCurveTo((cubeX + bhX) * 0.5, cy + k * 34 + Math.sin(time * 12 + k) * 14, bhX + bhRadius * 0.4, cy);
          ctx.stroke();
        }
      }

      // Overdrive cyan-emerald plasma jet roaring out behind the cube in Act 2!
      if (overdrive > 0.05 && cubeScale > 0.15) {
        ctx.save();
        ctx.translate(cubeX - 22, cubeY);
        const jetLen = (55 + overdrive * 95) * (0.88 + Math.sin(time * 42) * 0.14);
        const jetGrad = ctx.createLinearGradient(0, 0, -jetLen, 0);
        jetGrad.addColorStop(0, '#ffffff');
        jetGrad.addColorStop(0.35, '#00f5d4');
        jetGrad.addColorStop(0.75, '#00b4d8');
        jetGrad.addColorStop(1, 'rgba(0, 240, 255, 0)');
        ctx.fillStyle = jetGrad;
        ctx.shadowColor = '#00f5d4';
        ctx.shadowBlur = 22;
        ctx.beginPath();
        ctx.moveTo(0, -16 * overdrive);
        ctx.lineTo(-jetLen, 0);
        ctx.lineTo(0, 16 * overdrive);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      // Draw our valiant cyber cube (visibly spaghettifying during Act 1 as the black hole tries to drag us in!)
      if (cubeScale > 0.08) {
        const finalePull =
          t < 0.31
            ? Math.pow(t / 0.31, 1.2)
            : t < 0.46
              ? Math.max(0, 1 - (t - 0.31) / 0.15)
              : 0;
        ctx.save();
        ctx.translate(cubeX, cubeY);
        ctx.scale(cubeScale * (1 + finalePull * 0.9), cubeScale * (1 - finalePull * 0.42));
        ctx.rotate(t < 0.31 ? -0.14 : 0.16);
        const sz = 42;
        ctx.fillStyle = '#071326';
        ctx.strokeStyle = overdrive > 0.2 ? '#00f5d4' : '#38e8ff';
        ctx.lineWidth = 3.2;
        ctx.shadowColor = overdrive > 0.2 ? '#00f5d4' : '#38e8ff';
        ctx.shadowBlur = 18;
        ctx.beginPath();
        ctx.roundRect(-sz * 0.5, -sz * 0.5, sz, sz, 7);
        ctx.fill();
        ctx.stroke();
        // Determined glowing visor eyes
        ctx.fillStyle = overdrive > 0.2 ? '#ffffff' : '#00f5a0';
        ctx.fillRect(-10, -8, 7, 7);
        ctx.fillRect(4, -8, 7, 7);
        ctx.fillRect(-8, 6, 17, 4);
        ctx.restore();
      }
    } else {
      // ==================== ACT 3b & ACT 4 (0.72..1.00 / 5.76..8.0s): SAFE SIDE — PORTAL CLOSES BEHIND US! ====================
      const pSafe = (t - 0.72) / 0.28; // 0 -> 1
      const safeBg = ctx.createLinearGradient(0, 0, 0, height);
      safeBg.addColorStop(0, '#040a1f');
      safeBg.addColorStop(0.55, '#071e38');
      safeBg.addColorStop(1, '#092e46');
      ctx.fillStyle = safeBg;
      ctx.fillRect(0, 0, width, height);

      // Calm bright safe-space starfield
      for (let i = 0; i < 65; i++) {
        const sx = ((i * 197.3) % 1) * width;
        const sy = ((i * 131.7) % 1) * height;
        const tw = 0.4 + 0.6 * Math.abs(Math.sin(time * 2.2 + i));
        ctx.fillStyle = i % 4 === 0 ? `rgba(0, 245, 212, ${tw})` : `rgba(230, 244, 255, ${tw * 0.85})`;
        ctx.fillRect(sx, sy, i % 5 === 0 ? 2.6 : 1.6, i % 5 === 0 ? 2.6 : 1.6);
      }

      // The closing Escape Rift Portal on the left-centre (x = 34%), with the black hole's menacing purple-gold glow visible INSIDE it as it snaps shut!
      const closeX = width * 0.34;
      // Portal shrinks from 1.0 -> 0.0 between pSafe = 0.12 (6.0s) and pSafe = 0.56 (7.0s), then snaps shut!
      const openFrac = pSafe < 0.12 ? 1 : Math.max(0, 1 - Math.pow((pSafe - 0.12) / 0.44, 1.55));

      if (openFrac > 0.01) {
        const rX = 40 * openFrac;
        const rY = Math.min(155, height * 0.25) * openFrac;
        ctx.save();
        ctx.translate(closeX, cy);

        // Glimpse of the raging black hole behind the shrinking portal throat!
        ctx.save();
        ctx.beginPath();
        ctx.ellipse(0, 0, Math.max(2, rX), Math.max(2, rY), 0, 0, Math.PI * 2);
        ctx.clip();
        const insideGrad = ctx.createRadialGradient(0, 0, 2, 0, 0, Math.max(8, rY));
        insideGrad.addColorStop(0, '#000000');
        insideGrad.addColorStop(0.55, '#1b0734');
        insideGrad.addColorStop(0.82, '#ff9f1c');
        insideGrad.addColorStop(1, '#c084fc');
        ctx.fillStyle = insideGrad;
        ctx.fillRect(-rX - 4, -rY - 4, rX * 2 + 8, rY * 2 + 8);
        // Reaching purple tendrils getting cut off as the portal closes!
        ctx.strokeStyle = 'rgba(255, 190, 11, 0.85)';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(0, 0, Math.max(3, rX * 0.72), 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();

        // Bright contracting portal rim
        ctx.strokeStyle = '#ffffff';
        ctx.shadowColor = '#00f5d4';
        ctx.shadowBlur = 24;
        ctx.lineWidth = 4 * Math.max(0.4, openFrac);
        ctx.beginPath();
        ctx.ellipse(0, 0, Math.max(2, rX), Math.max(2, rY), 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Snap-shut seal-lock shockwave ring right when openFrac hits 0 (pSafe >= 0.54)!
      if (pSafe >= 0.52) {
        const sealP = Math.min(1, (pSafe - 0.52) / 0.42);
        ctx.save();
        ctx.translate(closeX, cy);
        ctx.strokeStyle = '#00f5a0';
        ctx.shadowColor = '#00f5d4';
        ctx.shadowBlur = 22;
        ctx.globalAlpha = Math.max(0, 1 - sealP);
        ctx.lineWidth = 4.5 * (1 - sealP * 0.7);
        ctx.beginPath();
        ctx.arc(0, 0, 12 + sealP * Math.min(width, height) * 0.34, 0, Math.PI * 2);
        ctx.stroke();

        // Final pinpoint spark vanishing
        if (sealP < 0.35) {
          const sp = 1 - sealP / 0.35;
          ctx.fillStyle = '#ffffff';
          ctx.globalAlpha = sp;
          ctx.beginPath();
          ctx.arc(0, 0, 10 * sp, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // Our escaped cube gliding proudly to rest on the right side (x = 68%)!
      const glideEase = 1 - Math.pow(1 - Math.min(1, pSafe / 0.45), 3);
      const safeCubeX = closeX + 35 + glideEase * (width * 0.68 - (closeX + 35));
      const safeCubeY = cy + Math.sin(time * 4) * 6;
      ctx.save();
      ctx.translate(safeCubeX, safeCubeY);
      const sz = 44;
      ctx.fillStyle = '#071326';
      ctx.strokeStyle = '#00f5a0';
      ctx.lineWidth = 3.2;
      ctx.shadowColor = '#00f5a0';
      ctx.shadowBlur = 22;
      ctx.beginPath();
      ctx.roundRect(-sz * 0.5, -sz * 0.5, sz, sz, 7);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#00f5a0';
      ctx.fillRect(-10, -8, 7, 7);
      ctx.fillRect(4, -8, 7, 7);
      ctx.fillRect(-9, 6, 19, 4);
      ctx.restore();

      // Radiant RIFT SEALED · ESCAPED crest once the portal locks shut!
      if (pSafe >= 0.58) {
        const badgeAlpha = Math.min(1, (pSafe - 0.58) / 0.2);
        ctx.save();
        ctx.globalAlpha = badgeAlpha;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = '800 32px "Cabinet Grotesk", sans-serif';
        ctx.fillStyle = '#ffffff';
        ctx.shadowColor = '#00f5a0';
        ctx.shadowBlur = 24;
        ctx.fillText('RIFT SEALED · ESCAPED', width * 0.5, height * 0.24);
        ctx.font = '600 13px ui-monospace, SFMono-Regular, Menlo, monospace';
        ctx.fillStyle = '#7affd4';
        ctx.shadowBlur = 10;
        ctx.fillText('BLACK HOLE CONTAINED BEHIND THE PORTAL', width * 0.5, height * 0.24 + 34);
        ctx.restore();
      }
    }

    // Blinding white-cyan transition flash right as we breach the portal (t = 0.65..0.77)!
    if (t >= 0.64 && t <= 0.78) {
      const flashP = 1 - Math.abs(t - 0.71) / 0.07;
      ctx.fillStyle = `rgba(210, 255, 248, ${Math.max(0, Math.min(0.92, flashP * 0.95))})`;
      ctx.fillRect(0, 0, width, height);
    }

    // Sleek cinema letterbox bars & bottom act caption
    const barH = Math.round(Math.min(54, height * 0.078));
    ctx.fillStyle = '#03040b';
    ctx.fillRect(0, 0, width, barH);
    ctx.fillRect(0, height - barH, width, barH);

    const caption =
      t < 0.31
        ? 'GRAVITATIONAL PULL CRITICAL'
        : t < 0.65
          ? 'OVERDRIVE ENGAGED · REACH THE PORTAL'
          : t < 0.84
            ? 'BREACHING ESCAPE RIFT · SEALING PORTAL'
            : 'PORTAL CLOSED · SINGULARITY ESCAPED';
    ctx.font = '700 13px "Cabinet Grotesk", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = t >= 0.65 ? '#7affd4' : '#ffd166';
    ctx.shadowColor = t >= 0.65 ? '#00f5a0' : '#ff9f1c';
    ctx.shadowBlur = 10;
    ctx.fillText(caption, width * 0.5, height - barH * 0.5);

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
    isFlipMode = false,
    usesSpinOrientation = false,
    worldTheme: WorldTheme = 'neon-circuit',
    gravityDirection: 1 | -1 = 1,
    time = 0,
    finishProgress = 0,
    bhSpaghetti?: { bhX: number; bhY: number; proximity: number; swallowT: number },
  ): void {
    const isSolarForge = worldTheme === 'solar-forge';
    const isCryoSpire = worldTheme === 'cryo-spire';
    const isVoidPrism = worldTheme === 'void-prism';
    const isFluxCorridor = worldTheme === 'flux-corridor';
    const half = player.size * 0.5;
    const isRewinding = rewindMode === 'rewinding';
    const isFinishing = finishProgress > 0;
    const spaghProx = bhSpaghetti ? Math.max(0, Math.min(1, bhSpaghetti.proximity)) : 0;
    const spaghSwallow = bhSpaghetti ? Math.max(0, Math.min(1, bhSpaghetti.swallowT)) : 0;
    // Grow energetically while orbiting in Act 1, then implode smoothly into the singularity at t=0.66!
    const finishScale = isFinishing
      ? finishProgress < 0.52
        ? 1 + Math.sin(finishProgress * Math.PI * 1.9) * 0.18
        : Math.max(0.02, 1 - (finishProgress - 0.52) / 0.16)
      : 1;
    if (isFinishing && finishScale <= 0.04) return;
    if (spaghSwallow >= 0.98) return;

    const flipPrimary = gravityDirection === 1 ? '#ff4fd8' : '#00f5d4';
    const flipSecondary = gravityDirection === 1 ? '#ffbe0b' : '#a855f7';

    // 1. Smooth glowing motion trail (chromatic spiral ghosts during finish warp, rewind streaks, or black-hole-bent trail)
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
      const finishPalette = ['#00f5a0', '#00f0ff', '#ffbe0b', '#ff4fd8'];
      for (let i = 0; i < player.trail.length; i++) {
        const pt = player.trail[i];
        const ratio = i / player.trail.length;
        let tx = pt.x - cameraX + half;
        let ty = groundY - (pt.y - cameraYOffset) - half;
        if (bhSpaghetti && (spaghProx > 0.04 || spaghSwallow > 0)) {
          // Older trail points bend & accelerate directly into the chasing black hole maw!
          const pullFrac = Math.min(1, (1 - ratio) * (0.28 + spaghProx * 0.58 + spaghSwallow * 0.9));
          tx += (bhSpaghetti.bhX - tx) * pullFrac;
          ty += (bhSpaghetti.bhY - ty) * pullFrac;
        }
        const sz = player.size * (isFinishing ? (0.34 + ratio * 0.58) * finishScale : 0.3 + ratio * (isFlight ? 0.38 : 0.5));
        ctx.globalAlpha = (isFinishing ? ratio * 0.45 : ratio * 0.24) * (1 - spaghSwallow * 0.85);
        ctx.fillStyle = isFinishing
          ? finishPalette[i % finishPalette.length]
          : spaghProx > 0.45 || spaghSwallow > 0
            ? i % 2 === 0
              ? '#c084fc'
              : '#ffbe0b'
            : isFlipMode
              ? flipPrimary
              : zone.accent;
        if (isFinishing) {
          ctx.save();
          ctx.translate(tx, ty);
          ctx.rotate(player.rotation - (player.trail.length - i) * 0.28);
          ctx.fillRect(-sz * 0.5, -sz * 0.5, sz, sz);
          ctx.restore();
        } else {
          ctx.fillRect(tx - sz * 0.5, ty - sz * 0.5, sz, sz);
        }
      }
      ctx.restore();
    }

    // 2. Main Cyber Cube (+ thruster pod, gravity-flip emitters, or progressive black-hole spaghettification!)
    const baseCx = player.x - cameraX + half;
    const baseCy = groundY - (player.y - cameraYOffset) - half;
    let cx = baseCx;
    let cy = baseCy;
    let spaghAngle = 0;
    let spaghStretch = 1;
    let spaghPinch = 1;
    let spaghFade = 1;
    let spaghCoreShrink = 1;

    if (bhSpaghetti && (spaghProx > 0.01 || spaghSwallow > 0)) {
      const toBhX = bhSpaghetti.bhX - baseCx;
      const toBhY = bhSpaghetti.bhY - baseCy;
      spaghAngle = Math.atan2(toBhY, toBhX);
      const distToBh = Math.max(1, Math.hypot(toBhX, toBhY));
      const ux = toBhX / distToBh;
      const uy = toBhY / distToBh;

      if (spaghSwallow > 0) {
        // Sucked straight INTO the black hole along a dramatic tidal spiral!
        const suckEase = spaghSwallow * spaghSwallow * (3 - 2 * spaghSwallow);
        const swirl = Math.sin(spaghSwallow * Math.PI * 1.65) * 26 * (1 - spaghSwallow);
        cx = baseCx + toBhX * suckEase - uy * swirl;
        cy = baseCy + toBhY * suckEase + ux * swirl;
        spaghAngle = Math.atan2(bhSpaghetti.bhY - cy, bhSpaghetti.bhX - cx);
        spaghStretch = 2.45 + Math.pow(spaghSwallow, 0.85) * 3.35; // stretches up to 5.8x spaghetti needle!
        spaghPinch = Math.max(0.09, 0.45 * (1 - spaghSwallow * 0.82));
        spaghCoreShrink = spaghSwallow > 0.65 ? Math.max(0.06, 1 - (spaghSwallow - 0.65) / 0.35) : 1;
        spaghFade = spaghSwallow > 0.78 ? Math.max(0, 1 - (spaghSwallow - 0.78) / 0.22) : 1;
      } else {
        // Progressive tidal tug & spaghettification as the black hole closes in during gameplay!
        const easeP = spaghProx * spaghProx * 0.45 + spaghProx * 0.55;
        const tugPx = easeP * 16;
        cx = baseCx + ux * tugPx;
        cy = baseCy + uy * tugPx;
        spaghStretch = 1 + easeP * 1.45; // up to 2.45x stretched right before getting swallowed!
        spaghPinch = 1 - easeP * 0.55;   // down to 0.45x pinched thin!
      }

      // Luminous spaghetti ribbons visibly tearing off the cube's trailing edge straight into the event horizon
      if (spaghProx > 0.14 || spaghSwallow > 0) {
        const strandAlpha = Math.min(0.92, (spaghSwallow > 0 ? 0.85 : spaghProx * 0.75) * spaghFade);
        ctx.save();
        for (let s = -1; s <= 1; s++) {
          const perpX = -uy * (s * 7 * spaghPinch);
          const perpY = ux * (s * 7 * spaghPinch);
          const grad = ctx.createLinearGradient(cx + perpX, cy + perpY, bhSpaghetti.bhX, bhSpaghetti.bhY);
          grad.addColorStop(0, s === 0 ? `rgba(0, 245, 255, ${strandAlpha.toFixed(2)})` : `rgba(192, 132, 252, ${(strandAlpha * 0.85).toFixed(2)})`);
          grad.addColorStop(0.55, `rgba(255, 190, 11, ${(strandAlpha * 0.72).toFixed(2)})`);
          grad.addColorStop(1, 'rgba(255, 190, 11, 0)');
          ctx.strokeStyle = grad;
          ctx.lineWidth = (s === 0 ? 3.2 : 1.8) * (1 + spaghSwallow * 0.6);
          ctx.beginPath();
          ctx.moveTo(cx + perpX, cy + perpY);
          const midX = (cx + bhSpaghetti.bhX) * 0.5 + Math.sin(time * 14 + s * 2) * (6 + spaghProx * 6);
          const midY = (cy + bhSpaghetti.bhY) * 0.5 + Math.cos(time * 12 + s * 2) * (6 + spaghProx * 6);
          ctx.quadraticCurveTo(midX, midY, bhSpaghetti.bhX, bhSpaghetti.bhY);
          ctx.stroke();
        }
        ctx.restore();
      }
    }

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
    } else if (spaghFade < 0.99) {
      ctx.globalAlpha = spaghFade;
    }

    // Directional relativistic spaghettification along the exact vector pulling into the black hole!
    if (spaghStretch > 1.005 || spaghCoreShrink < 0.995) {
      ctx.rotate(spaghAngle);
      ctx.scale(spaghStretch * spaghCoreShrink, spaghPinch * spaghCoreShrink);
      ctx.rotate(-spaghAngle);
    }

    // Subtle squash & stretch on landing (runner mode) + vertical flip in static inverted flight (Level 3).
    // When usesSpinOrientation is true (Levels 4 & 5), the 540-deg rotation itself turns the sprite upright <-> upside-down!
    const sx = (isFlight ? 1 : 1 + player.squash * 0.16) * finishScale;
    const sy =
      (isFlight ? (!usesSpinOrientation && gravityDirection === -1 ? -1 : 1) : 1 - player.squash * 0.16) *
      finishScale;
    ctx.rotate(player.rotation + spaghSwallow * Math.PI * 2.5);
    ctx.scale(sx, sy);

    // 2a. Flight-mode attachments: hold-thrust booster flame OR gravity-flip polarity emitters!
    if (isFlight && !isRewinding) {
      if (isFlipMode) {
        // Magnetic polarity emitter arcs & glowing directional pull chevron on the gravity-pull face
        ctx.save();
        ctx.strokeStyle = flipPrimary;
        ctx.shadowColor = flipPrimary;
        ctx.shadowBlur = 12 + player.flipFlash * 16;
        ctx.lineWidth = 2.2;
        // Bottom-face emitter bar (flips automatically to top face when gravityDirection === -1!)
        ctx.beginPath();
        ctx.moveTo(-12, half + 4);
        ctx.lineTo(12, half + 4);
        ctx.stroke();

        // Animated directional gravity-pull chevron pointing in the active fall direction
        const pulseBob = Math.sin(time * 10) * 2;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-7, half + 7 + pulseBob);
        ctx.lineTo(0, half + 13 + pulseBob);
        ctx.lineTo(7, half + 7 + pulseBob);
        ctx.stroke();

        // Crisp expanding polarity flip-flash halo around the cube when Space is tapped
        if (player.flipFlash > 0.02) {
          ctx.strokeStyle = flipPrimary;
          ctx.globalAlpha = player.flipFlash * 0.85;
          ctx.lineWidth = 2.5;
          const haloR = half + 6 + (1 - player.flipFlash) * 22;
          ctx.beginPath();
          ctx.arc(0, 0, haloR, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      } else {
        const power = Math.max(0, Math.min(1, player.thrusterPower));
        if (power > 0.03) {
          const flicker = 0.82 + 0.32 * Math.sin(time * 58) + 0.16 * Math.cos(time * 93);
          const flameLen = (16 + power * 24) * flicker;
          const flameW = 9 + power * 5;
          const nozzleY = half + 4;

          ctx.save();
          // Outer plasma flame cone (polarity-tinted in Flux Corridor, icy cyan-violet in Cryo Spire, molten amber in Solar Forge)
          const outerCol = isFluxCorridor
            ? gravityDirection === 1
              ? '#00c48c'
              : '#ff2d6b'
            : isCryoSpire
              ? '#7c5cff'
              : '#ff5722';
          const midCol = isFluxCorridor
            ? gravityDirection === 1
              ? '#00f5a0'
              : '#ffb703'
            : isCryoSpire
              ? '#38e8ff'
              : '#ffd166';
          ctx.shadowColor = midCol;
          ctx.shadowBlur = 18 * power;
          ctx.fillStyle = outerCol;
          ctx.globalAlpha = 0.9 * power;
          ctx.beginPath();
          ctx.moveTo(-flameW, nozzleY);
          ctx.lineTo(0, nozzleY + flameLen);
          ctx.lineTo(flameW, nozzleY);
          ctx.closePath();
          ctx.fill();

          // Mid plasma jet
          ctx.fillStyle = midCol;
          ctx.beginPath();
          ctx.moveTo(-flameW * 0.65, nozzleY);
          ctx.lineTo(0, nozzleY + flameLen * 0.74);
          ctx.lineTo(flameW * 0.65, nozzleY);
          ctx.closePath();
          ctx.fill();

          // White-hot inner core
          ctx.shadowBlur = 0;
          ctx.fillStyle = isCryoSpire || (isFluxCorridor && gravityDirection === 1) ? '#f0fdff' : '#fff9db';
          ctx.beginPath();
          ctx.moveTo(-flameW * 0.32, nozzleY);
          ctx.lineTo(0, nozzleY + flameLen * 0.44);
          ctx.lineTo(flameW * 0.32, nozzleY);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }

        // Sleek booster nozzle + rear aero fin mounted to the cyber cube
        ctx.save();
        ctx.fillStyle = isCryoSpire ? '#112545' : '#3b1c12';
        ctx.strokeStyle = isSolarForge ? '#ff9f1c' : '#38e8ff';
        ctx.lineWidth = 1.6;

        // Thruster bell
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
    }

    // Outer neon cube frame (themed per world & live polarity in gravity-flip mode!)
    const primaryCol = isRewinding
      ? '#ff2d78'
      : isFlipMode
        ? flipPrimary
        : isSolarForge
          ? '#ffd166'
          : isCryoSpire
            ? '#a5f3fc'
            : isVoidPrism
              ? '#e879f9'
              : '#00f0ff';
    const secondaryCol = isRewinding
      ? '#00f0ff'
      : isFlipMode
        ? flipSecondary
        : isSolarForge
          ? '#ff6b1a'
          : isCryoSpire
            ? '#6366f1'
            : isVoidPrism
              ? '#7c3aed'
              : '#2563eb';
    ctx.shadowColor = primaryCol;
    ctx.shadowBlur = isRewinding ? 20 : isFinishing ? 26 : 16;
    const cubeGrad = ctx.createLinearGradient(-half, -half, half, half);
    cubeGrad.addColorStop(0, primaryCol);
    cubeGrad.addColorStop(1, secondaryCol);
    ctx.fillStyle = cubeGrad;
    ctx.beginPath();
    ctx.roundRect(-half, -half, player.size, player.size, 6);
    ctx.fill();

    // Inner dark cyber core
    ctx.shadowBlur = 0;
    ctx.fillStyle = isSolarForge
      ? '#1c0c08'
      : isCryoSpire
        ? '#07142b'
        : isVoidPrism
          ? '#120624'
          : '#071124';
    ctx.beginPath();
    ctx.roundRect(-half + 5, -half + 5, player.size - 10, player.size - 10, 3);
    ctx.fill();

    // Glowing geometric visor eyes + core emblem (gives the cube personality!)
    ctx.fillStyle = isRewinding
      ? '#ff2d78'
      : isFlipMode
        ? '#ffffff'
        : isSolarForge
          ? '#fff3b0'
          : isCryoSpire
            ? '#e0f2fe'
            : '#00f5a0';
    ctx.fillRect(-half + 9, -half + 11, 8, 8);
    ctx.fillRect(half - 17, -half + 11, 8, 8);
    ctx.fillStyle = isFlipMode
      ? flipPrimary
      : isSolarForge
        ? '#ff9f1c'
        : isCryoSpire
          ? '#38e8ff'
          : '#00f0ff';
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

  getFpsMeterBounds(): { x: number; y: number; w: number; h: number } {
    const w = 158;
    const h = 24;
    return {
      x: 10 * this.viewScale,
      y: (this.height - h - 10) * this.viewScale,
      w: w * this.viewScale,
      h: h * this.viewScale,
    };
  }

  private drawDebugOverlay(ctx: CanvasRenderingContext2D, _h: number, fps: number, frameTimeMs: number): void {
    ctx.save();
    const boxW = 158;
    const boxH = 24;
    const x = 10;
    const y = this.height - boxH - 10;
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

  // ==================== VERTICAL ORBITAL CLIMB RENDERER (LEVEL 6+) ====================

  private lerpRgb(
    stops: Array<{ p: number; r: number; g: number; b: number }>,
    progress: number,
  ): string {
    const p = Math.max(0, Math.min(1, progress));
    for (let i = 0; i < stops.length - 1; i++) {
      const a = stops[i];
      const b = stops[i + 1];
      if (p >= a.p && p <= b.p) {
        const t = (p - a.p) / Math.max(0.0001, b.p - a.p);
        const r = Math.round(a.r + (b.r - a.r) * t);
        const g = Math.round(a.g + (b.g - a.g) * t);
        const bl = Math.round(a.b + (b.b - a.b) * t);
        return `rgb(${r}, ${g}, ${bl})`;
      }
    }
    const last = stops[stops.length - 1];
    return `rgb(${last.r}, ${last.g}, ${last.b})`;
  }

  private renderClimbScene(frame: RenderFrameInput): void {
    const ctx = this.ctx;
    const { width, height } = this;
    const cfg = frame.level.climbConfig ?? {
      corridorWidthPx: 560,
      steerAccel: 2900,
      steerFriction: 2500,
      maxLateralSpeed: 440,
      spawnLateralX: 260,
    };
    const corridorW = cfg.corridorWidthPx;
    const progress = Math.max(0, Math.min(1, frame.cameraX / Math.max(1, frame.level.lengthPx)));
    const isStellar = frame.level.worldTheme === 'stellar-pull';
    const hasLateralGravity = Boolean(cfg.lateralGravityAccel && cfg.lateralGravityAccel > 0);
    const activeLatDir: 1 | -1 = frame.player.gravityDirection === 1 ? 1 : -1;

    // 1. Sky / Space backdrop
    if (isStellar) {
      // Deep interstellar void warming progressively from the top as we climb toward a blazing star!
      const topStops = [
        { p: 0.0, r: 2, g: 4, b: 14 },
        { p: 0.35, r: 16, g: 8, b: 28 },
        { p: 0.68, r: 44, g: 14, b: 18 },
        { p: 1.0, r: 96, g: 34, b: 10 },
      ];
      const botStops = [
        { p: 0.0, r: 0, g: 0, b: 0 },
        { p: 0.55, r: 2, g: 2, b: 6 },
        { p: 1.0, r: 12, g: 4, b: 6 },
      ];
      const spaceGrad = ctx.createLinearGradient(0, 0, 0, height);
      spaceGrad.addColorStop(0, this.lerpRgb(topStops, progress));
      spaceGrad.addColorStop(0.55, '#03030a');
      spaceGrad.addColorStop(1, this.lerpRgb(botStops, progress));
      ctx.fillStyle = spaceGrad;
      ctx.fillRect(0, 0, width, height);
    } else {
      // Continuous atmosphere-to-pitch-black sky gradient (Level 6: Orbital Ascent)
      const skyTopStops = [
        { p: 0.0, r: 36, g: 132, b: 232 },  // bright daylight troposphere
        { p: 0.25, r: 14, g: 52, b: 130 },  // stratosphere cobalt
        { p: 0.5, r: 6, g: 15, b: 46 },     // mesosphere twilight
        { p: 0.75, r: 2, g: 4, b: 14 },     // thermosphere edge
        { p: 0.9, r: 0, g: 0, b: 0 },       // pitch-black deep space
        { p: 1.0, r: 0, g: 0, b: 0 },
      ];
      const skyBotStops = [
        { p: 0.0, r: 132, g: 212, b: 255 }, // sunlit lower atmosphere
        { p: 0.25, r: 42, g: 112, b: 204 }, // mid stratosphere
        { p: 0.5, r: 16, g: 40, b: 96 },    // deep indigo
        { p: 0.75, r: 5, g: 10, b: 28 },    // fading atmospheric limb
        { p: 0.9, r: 0, g: 0, b: 0 },       // pure black space
        { p: 1.0, r: 0, g: 0, b: 0 },
      ];
      const skyGrad = ctx.createLinearGradient(0, 0, 0, height);
      skyGrad.addColorStop(0, this.lerpRgb(skyTopStops, progress));
      skyGrad.addColorStop(1, this.lerpRgb(skyBotStops, progress));
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, width, height);
    }

    ctx.save();
    ctx.translate(frame.shakeX, frame.shakeY);

    // 2. Twinkling deep-space stars (always visible in Stellar Pull; fades in on Orbital Ascent)
    const starVis = isStellar ? 1 : Math.max(0, Math.min(1, (progress - 0.16) / 0.62));
    if (starVis > 0.01) {
      ctx.save();
      const starCount = isStellar ? 120 : 95;
      for (let i = 0; i < starCount; i++) {
        const layer = i % 3;
        const parallax = 0.04 + layer * 0.05;
        const sx = ((i * 173.7 + 41) % 1000) * 0.001 * width;
        const sy =
          (((i * 97.3 + frame.cameraX * parallax) % (height + 40)) + (height + 40)) % (height + 40) - 20;
        const twinkle = 0.55 + 0.45 * Math.sin(frame.time * (2.2 + (i % 5) * 0.7) + i);
        const radius = layer === 2 ? 1.8 : layer === 1 ? 1.3 : 0.9;
        ctx.globalAlpha = starVis * twinkle * (0.45 + layer * 0.22);
        ctx.fillStyle = i % 9 === 0 ? '#a5f3fc' : i % 13 === 0 ? '#fde68a' : '#ffffff';
        ctx.beginPath();
        ctx.arc(sx, sy, radius, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 2b. Approaching Target Star (Level 8: glows brightly from 0% and grows massive as progress -> 1!)
    if (isStellar) {
      const starCx = width * 0.5;
      const starCy = height * (0.15 - 0.03 * progress);
      const easeGrowth = Math.pow(progress, 1.35);
      const starR = 24 + easeGrowth * 168 + frame.beatPulse * (4 + easeGrowth * 10);

      ctx.save();
      // Vast outer solar corona halo
      const haloR = starR * (3.8 + progress * 1.4);
      const haloGrad = ctx.createRadialGradient(starCx, starCy, starR * 0.25, starCx, starCy, haloR);
      haloGrad.addColorStop(0, 'rgba(255, 248, 210, 0.92)');
      haloGrad.addColorStop(0.24, 'rgba(255, 186, 56, 0.45)');
      haloGrad.addColorStop(0.55, 'rgba(255, 92, 34, 0.16)');
      haloGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = haloGrad;
      ctx.fillRect(0, 0, width, height);

      // Slowly rotating coronal flare rays
      ctx.save();
      ctx.translate(starCx, starCy);
      ctx.rotate(frame.time * 0.14);
      const rayCount = 12;
      for (let r = 0; r < rayCount; r++) {
        const angle = (Math.PI * 2 * r) / rayCount;
        const rayLen = starR * (1.9 + 0.55 * Math.sin(frame.time * 2.1 + r * 1.7));
        ctx.save();
        ctx.rotate(angle);
        const rayGrad = ctx.createLinearGradient(0, 0, rayLen, 0);
        rayGrad.addColorStop(0, 'rgba(255, 232, 160, 0.34)');
        rayGrad.addColorStop(1, 'rgba(255, 110, 30, 0)');
        ctx.fillStyle = rayGrad;
        ctx.beginPath();
        ctx.moveTo(0, -starR * 0.12);
        ctx.lineTo(rayLen, 0);
        ctx.lineTo(0, starR * 0.12);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();

      // Telescopic 4-point diffraction star-spikes (strongest while star is distant)
      const spikeAlpha = Math.max(0.18, 0.85 - progress * 0.6);
      const spikeLen = starR * (2.6 + (1 - progress) * 2.4);
      ctx.save();
      ctx.globalAlpha = spikeAlpha;
      ctx.strokeStyle = '#fff5cc';
      ctx.lineWidth = 1.6 + progress * 1.2;
      ctx.beginPath();
      ctx.moveTo(starCx - spikeLen, starCy);
      ctx.lineTo(starCx + spikeLen, starCy);
      ctx.moveTo(starCx, starCy - spikeLen * 0.72);
      ctx.lineTo(starCx, starCy + spikeLen * 0.72);
      ctx.stroke();
      ctx.restore();

      // Blazing photosphere core sphere
      const coreGrad = ctx.createRadialGradient(
        starCx - starR * 0.15,
        starCy - starR * 0.15,
        starR * 0.08,
        starCx,
        starCy,
        starR,
      );
      coreGrad.addColorStop(0, '#ffffff');
      coreGrad.addColorStop(0.45, '#fff0a8');
      coreGrad.addColorStop(0.82, '#ff9e2c');
      coreGrad.addColorStop(1, '#ff4d1a');
      ctx.fillStyle = coreGrad;
      ctx.shadowColor = '#ffb703';
      ctx.shadowBlur = 28 + progress * 24;
      ctx.beginPath();
      ctx.arc(starCx, starCy, starR, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 3. Soft atmospheric clouds scrolling downward in the lower atmosphere (Level 6 only)
    const cloudVis = isStellar ? 0 : Math.max(0, 1 - progress / 0.44);
    if (cloudVis > 0.01) {
      ctx.save();
      for (let i = 0; i < 14; i++) {
        const cx = ((i * 211 + 55) % (width + 180)) - 90;
        const cy =
          (((i * 149 + frame.cameraX * (0.18 + (i % 3) * 0.06)) % (height + 240)) + (height + 240)) %
            (height + 240) -
          120;
        const rw = 85 + (i % 4) * 34;
        const rh = 24 + (i % 3) * 10;
        ctx.globalAlpha = cloudVis * (0.14 + (i % 3) * 0.06);
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.ellipse(cx, cy, rw, rh, 0, 0, Math.PI * 2);
        ctx.ellipse(cx - rw * 0.42, cy + 6, rw * 0.62, rh * 0.78, 0, 0, Math.PI * 2);
        ctx.ellipse(cx + rw * 0.44, cy + 4, rw * 0.56, rh * 0.75, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 4. Curved blue Earth atmospheric limb receding beneath you (Level 6 only)
    if (!isStellar && progress > 0.28 && progress < 0.86) {
      const limbAlpha =
        progress < 0.55
          ? (progress - 0.28) / 0.27
          : Math.max(0, 1 - (progress - 0.55) / 0.31);
      const limbDrop = (progress - 0.28) * 360;
      const arcR = Math.max(width * 1.15, 920);
      const arcCenterY = height + arcR - 110 + limbDrop;
      ctx.save();
      ctx.globalAlpha = limbAlpha * 0.45;
      ctx.strokeStyle = '#38bdf8';
      ctx.shadowColor = '#38bdf8';
      ctx.shadowBlur = 28;
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.arc(width * 0.5, arcCenterY, arcR, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
      ctx.restore();
    }

    // 5. Responsive centred vertical launch corridor transform
    const scale = width < corridorW + 28 ? Math.max(0.5, (width - 20) / corridorW) : 1;
    const scaledW = corridorW * scale;
    const corrLeft = (width - scaledW) * 0.5;
    // Player sits cleanly at ~77% down the screen so you see abundant incoming obstacles above!
    const playerScreenAnchorY = height * 0.77;
    const altToScreenY = (alt: number) => playerScreenAnchorY - (alt - frame.cameraX) * scale;

    ctx.save();
    ctx.translate(corrLeft, 0);

    // Translucent dark shaft backing (top fades lighter in Stellar Pull so the approaching star shines through!)
    if (isStellar) {
      const shaftGrad = ctx.createLinearGradient(0, 0, 0, height);
      shaftGrad.addColorStop(0, 'rgba(5, 3, 14, 0.12)');
      shaftGrad.addColorStop(0.32, 'rgba(5, 3, 14, 0.36)');
      shaftGrad.addColorStop(1, 'rgba(5, 3, 14, 0.48)');
      ctx.fillStyle = shaftGrad;
    } else {
      ctx.fillStyle = progress < 0.4 ? 'rgba(6, 18, 42, 0.24)' : 'rgba(4, 9, 22, 0.34)';
    }
    ctx.fillRect(0, 0, scaledW, height);

    // Precompute lateral gravity switch countdown for Level 8 visual cues
    const gravPeriodSec = cfg.lateralGravityPeriodSec ?? 10;
    const gravWarnSec = cfg.lateralGravityWarnSec ?? 2.0;
    const gravPeriodPx = frame.level.speed * gravPeriodSec;
    const currentSec = Math.max(0, frame.cameraX / Math.max(1, frame.level.speed));
    const nextSwitchIndex = Math.floor(currentSec / gravPeriodSec) + 1;
    const nextSwitchAlt = nextSwitchIndex * gravPeriodPx;
    const hasUpcomingSwitch = hasLateralGravity && nextSwitchAlt < frame.level.lengthPx - 120;
    const secToSwitch = hasUpcomingSwitch ? Math.max(0, (nextSwitchAlt - frame.cameraX) / frame.level.speed) : 99;
    const inWarnWindow = hasUpcomingSwitch && secToSwitch <= gravWarnSec;
    const nextLatDir: 1 | -1 = (activeLatDir * -1) as 1 | -1;

    // Ambient horizontal gravity-drift filaments inside the corridor (shows active pull left/right!)
    if (hasLateralGravity) {
      const pullColor = activeLatDir < 0 ? '#38e8ff' : '#ff9e2c';
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, scaledW, height);
      ctx.clip();
      for (let i = 0; i < 16; i++) {
        const laneY = ((i * 73 + 28) % Math.max(120, height));
        const speed = 150 + (i % 4) * 45;
        const rawX = (frame.time * speed * activeLatDir + i * 97) % (scaledW + 120);
        const sx = rawX < -60 ? rawX + scaledW + 120 : rawX > scaledW + 60 ? rawX - scaledW - 120 : rawX;
        const len = (36 + (i % 3) * 18) * scale;
        const grad = ctx.createLinearGradient(sx, laneY, sx - activeLatDir * len, laneY);
        grad.addColorStop(0, pullColor);
        grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.globalAlpha = 0.22 + (inWarnWindow ? 0.08 * Math.sin(frame.time * 20) : 0);
        ctx.strokeStyle = grad;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(sx, laneY);
        ctx.lineTo(sx - activeLatDir * len, laneY);
        ctx.stroke();
      }
      // Subtle gradient pull tint toward the wall gravity is pulling you into
      const pullSideGrad =
        activeLatDir < 0
          ? ctx.createLinearGradient(0, 0, scaledW * 0.22, 0)
          : ctx.createLinearGradient(scaledW, 0, scaledW * 0.78, 0);
      pullSideGrad.addColorStop(0, activeLatDir < 0 ? 'rgba(56, 232, 255, 0.14)' : 'rgba(255, 158, 44, 0.14)');
      pullSideGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.globalAlpha = 1;
      ctx.fillStyle = pullSideGrad;
      ctx.fillRect(0, 0, scaledW, height);

      // During 2s pre-switch warning, pulse a bright warning edge glow on the UPCOMING pull wall!
      if (inWarnWindow) {
        const warnPulse = 0.5 + 0.5 * Math.sin(frame.time * 22);
        const nextColRgb = nextLatDir < 0 ? '56, 232, 255' : '255, 158, 44';
        const warnGrad =
          nextLatDir < 0
            ? ctx.createLinearGradient(0, 0, scaledW * 0.2, 0)
            : ctx.createLinearGradient(scaledW, 0, scaledW * 0.8, 0);
        warnGrad.addColorStop(0, `rgba(${nextColRgb}, ${(0.18 + warnPulse * 0.26).toFixed(3)})`);
        warnGrad.addColorStop(1, `rgba(${nextColRgb}, 0)`);
        ctx.fillStyle = warnGrad;
        ctx.fillRect(0, 0, scaledW, height);
      }
      ctx.restore();
    }

    // Scrolling subtle altitude guide lines inside the shaft
    const gridSpacingAlt = 140;
    const firstGridAlt = Math.floor((frame.cameraX - 300) / gridSpacingAlt) * gridSpacingAlt;
    const maxVisAlt = frame.cameraX + (playerScreenAnchorY + 120) / scale;
    ctx.strokeStyle = isStellar
      ? 'rgba(255, 183, 3, 0.11)'
      : progress < 0.5
        ? 'rgba(186, 230, 253, 0.14)'
        : 'rgba(56, 232, 255, 0.12)';
    ctx.lineWidth = 1;
    for (let alt = firstGridAlt; alt <= maxVisAlt; alt += gridSpacingAlt) {
      if (alt < 0) continue;
      const sy = altToScreenY(alt);
      if (sy < -10 || sy > height + 10) continue;
      ctx.beginPath();
      ctx.moveTo(0, sy);
      ctx.lineTo(scaledW, sy);
      ctx.stroke();
    }

    // Glowing vertical left & right corridor walls (crimson serrated hazard teeth when lethalWalls is true!)
    if (cfg.lethalWalls) {
      const toothStep = 24 * scale;
      const toothDepth = 9 * scale;
      const toothShift = ((frame.cameraX * scale) % toothStep + toothStep) % toothStep;

      const drawHazardWall = (xEdge: number, dirIn: 1 | -1, isPullTarget: boolean, isNextTarget: boolean) => {
        ctx.save();
        const wallCol =
          isNextTarget && inWarnWindow
            ? Math.sin(frame.time * 24) > 0
              ? nextLatDir < 0
                ? '#38e8ff'
                : '#ffd166'
              : '#ff3864'
            : isPullTarget
              ? '#ff4d6d'
              : '#ff5c38';
        ctx.fillStyle = wallCol;
        ctx.shadowColor = wallCol;
        ctx.shadowBlur = isPullTarget || (isNextTarget && inWarnWindow) ? 16 : 9;
        ctx.beginPath();
        ctx.moveTo(xEdge, -toothStep);
        for (let y = -toothStep + toothShift; y <= height + toothStep; y += toothStep) {
          ctx.lineTo(xEdge + dirIn * toothDepth, y + toothStep * 0.5);
          ctx.lineTo(xEdge, y + toothStep);
        }
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = '#fff0f3';
        ctx.lineWidth = isPullTarget ? 2.6 : 2;
        ctx.beginPath();
        ctx.moveTo(xEdge, 0);
        ctx.lineTo(xEdge, height);
        ctx.stroke();
        ctx.restore();
      };

      drawHazardWall(0, 1, activeLatDir < 0, nextLatDir < 0);
      drawHazardWall(scaledW, -1, activeLatDir > 0, nextLatDir > 0);
    } else {
      const railCol = frame.zone.accent;
      ctx.save();
      ctx.strokeStyle = railCol;
      ctx.shadowColor = railCol;
      ctx.shadowBlur = 12 + frame.beatPulse * 6;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, height);
      ctx.moveTo(scaledW, 0);
      ctx.lineTo(scaledW, height);
      ctx.stroke();
      ctx.restore();
    }

    // 5b. Incoming World-Space Lateral Gravity Switch Gate Lines (every 10 s on Level 8)
    if (hasLateralGravity) {
      const initDir: 1 | -1 = cfg.initialLateralGravityDir ?? -1;
      for (let k = 1; k * gravPeriodPx < frame.level.lengthPx - 120; k++) {
        const swAlt = k * gravPeriodPx;
        const sy = altToScreenY(swAlt);
        if (sy < -50 || sy > height + 50) continue;
        const toDir: 1 | -1 = k % 2 === 0 ? initDir : ((initDir * -1) as 1 | -1);
        const col = toDir < 0 ? '#38e8ff' : '#ffb703';

        ctx.save();
        // Translucent luminous sweep band
        const bandGrad = ctx.createLinearGradient(0, sy - 20, 0, sy + 20);
        bandGrad.addColorStop(0, 'rgba(0, 0, 0, 0)');
        bandGrad.addColorStop(0.5, toDir < 0 ? 'rgba(56, 232, 255, 0.24)' : 'rgba(255, 183, 3, 0.24)');
        bandGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = bandGrad;
        ctx.fillRect(0, sy - 20, scaledW, 40);

        ctx.strokeStyle = col;
        ctx.shadowColor = col;
        ctx.shadowBlur = 14;
        ctx.lineWidth = 2.4;
        ctx.setLineDash([12, 8]);
        ctx.beginPath();
        ctx.moveTo(0, sy);
        ctx.lineTo(scaledW, sy);
        ctx.stroke();
        ctx.setLineDash([]);

        // Centre direction banner pill (offset slightly above any co-located checkpoint pill)
        const label = toDir < 0 ? '◀◀  GRAVITY LEFT  ◀◀' : '▶▶  GRAVITY RIGHT  ▶▶';
        ctx.shadowBlur = 0;
        ctx.font = '800 11px "Cabinet Grotesk", Satoshi, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const pillW = 166;
        const pillY = sy - 22;
        ctx.fillStyle = 'rgba(8, 10, 24, 0.9)';
        ctx.strokeStyle = col;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.roundRect(scaledW * 0.5 - pillW * 0.5, pillY - 11, pillW, 22, 11);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = col;
        ctx.fillText(label, scaledW * 0.5, pillY + 0.5);
        ctx.restore();
      }
    }

    // 6. Horizontal Checkpoint Beams (CP 1, CP 2, CP 3, and optional amber DBG)
    for (const cp of frame.level.checkpoints) {
      const sy = altToScreenY(cp.x);
      if (sy < -40 || sy > height + 40) continue;
      const isDebug = Boolean(cp.isDebug);
      const col = isDebug ? '#ffbe0b' : cp.activated ? '#00f5a0' : '#38e8ff';
      ctx.save();
      ctx.strokeStyle = col;
      ctx.shadowColor = col;
      ctx.shadowBlur = 12;
      ctx.lineWidth = cp.activated ? 2.8 : 2;
      if (isDebug) ctx.setLineDash([10, 6]);
      ctx.beginPath();
      ctx.moveTo(0, sy);
      ctx.lineTo(scaledW, sy);
      ctx.stroke();
      ctx.setLineDash([]);

      // Side badge pill
      ctx.shadowBlur = 0;
      ctx.font = '700 11px Satoshi, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = isDebug ? 'rgba(40, 24, 4, 0.9)' : 'rgba(6, 16, 34, 0.88)';
      ctx.strokeStyle = col;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.roundRect(scaledW * 0.5 - 32, sy - 11, 64, 22, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = isDebug ? '#ffe066' : cp.activated ? '#00f5a0' : '#e8f8ff';
      ctx.fillText(cp.label, scaledW * 0.5, sy + 0.5);
      ctx.restore();
    }

    // 7. Horizontal Orbital Finish Portal at altitude = lengthPx
    const portalY = altToScreenY(frame.level.lengthPx);
    if (portalY > -120 && portalY < height + 120) {
      ctx.save();
      const grad = ctx.createLinearGradient(0, portalY - 28, 0, portalY + 28);
      grad.addColorStop(0, 'rgba(0, 245, 160, 0)');
      grad.addColorStop(0.5, 'rgba(0, 245, 160, 0.45)');
      grad.addColorStop(1, 'rgba(0, 245, 160, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, portalY - 28, scaledW, 56);

      ctx.strokeStyle = '#00f5a0';
      ctx.shadowColor = '#00f5a0';
      ctx.shadowBlur = 18;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(0, portalY);
      ctx.lineTo(scaledW, portalY);
      ctx.stroke();

      ctx.font = '800 13px "Cabinet Grotesk", Satoshi, sans-serif';
      ctx.fillStyle = isStellar ? '#fff5cc' : '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(
        isStellar ? '✦  SOLAR CORONA PORTAL  ✦' : '✦  ORBITAL WARP PORTAL  ✦',
        scaledW * 0.5,
        portalY - 20,
      );
      ctx.restore();
    }

    // 8. Obstacles (static girders / sculpted solar wavy tunnel walls, oscillating shuttles/gates, repeating wrap conveyors)
    const minVisAlt = frame.cameraX - (height - playerScreenAnchorY + 120) / scale;
    for (const obs of frame.level.obstacles) {
      if (obs.x + obs.w < minVisAlt) continue;
      if (obs.x > maxVisAlt) break;

      const syBottom = altToScreenY(obs.x);
      const syTop = altToScreenY(obs.x + obs.w);
      const barH = Math.max(4, syBottom - syTop);
      const segs = getClimbSolidSegments(obs, frame.time, corridorW);
      const motion = obs.climbMotion;
      const isWrap = motion?.kind === 'wrap-gate';
      const isOsc = motion?.kind === 'oscillate-block' || motion?.kind === 'oscillate-gate';
      const isTunnelWall = isStellar && !motion;

      const strokeCol = isWrap
        ? '#ff9e2c'
        : isOsc
          ? '#c084fc'
          : isTunnelWall
            ? '#ff7b29'
            : frame.zone.accent;
      const capCol = isWrap
        ? '#ff4d6d'
        : isOsc
          ? '#38e8ff'
          : isTunnelWall
            ? '#ffd166'
            : frame.zone.accentSecondary;

      for (const [s0, s1] of segs) {
        const bx = s0 * scale;
        const bw = (s1 - s0) * scale;
        if (bw <= 2) continue;

        ctx.save();
        const bodyGrad = ctx.createLinearGradient(bx, syTop, bx, syBottom);
        if (isWrap) {
          bodyGrad.addColorStop(0, '#2c1322');
          bodyGrad.addColorStop(1, '#180914');
        } else if (isOsc) {
          bodyGrad.addColorStop(0, '#1e1038');
          bodyGrad.addColorStop(1, '#0e0820');
        } else if (isTunnelWall) {
          bodyGrad.addColorStop(0, '#291016');
          bodyGrad.addColorStop(1, '#16070c');
        } else {
          bodyGrad.addColorStop(0, '#10243d');
          bodyGrad.addColorStop(1, '#071120');
        }
        ctx.fillStyle = bodyGrad;
        ctx.fillRect(bx, syTop, bw, barH);

        // Directional conveyor chevron pips inside wrapping gates so shift direction is instant to read!
        if (isWrap && motion.kind === 'wrap-gate' && bw > 26) {
          ctx.save();
          ctx.beginPath();
          ctx.rect(bx + 3, syTop + 2, bw - 6, barH - 4);
          ctx.clip();
          const dir = motion.speedPx < 0 ? -1 : 1;
          const shift = (((frame.time * Math.abs(motion.speedPx) * 0.65) % 28) * dir + 28) % 28;
          ctx.strokeStyle = 'rgba(255, 209, 102, 0.6)';
          ctx.lineWidth = 2;
          const cy = syTop + barH * 0.5;
          for (let cx = bx - 28 + shift; cx < bx + bw + 28; cx += 28) {
            ctx.beginPath();
            ctx.moveTo(cx - dir * 5, cy - 6);
            ctx.lineTo(cx + dir * 4, cy);
            ctx.lineTo(cx - dir * 5, cy + 6);
            ctx.stroke();
          }
          ctx.restore();
        } else if (isOsc && bw > 24) {
          // Pulsing horizontal core beam on oscillating drones/gates
          ctx.fillStyle = 'rgba(192, 132, 252, 0.32)';
          ctx.fillRect(bx + 8, syTop + barH * 0.5 - 2, Math.max(2, bw - 16), 4);
        }

        // Crisp neon perimeter + glowing lateral gap-edge end caps
        if (isTunnelWall) {
          // Sculpted solar canyon inner edge (skip noisy horizontal seams between overlapping ribs!)
          ctx.fillStyle = capCol;
          ctx.shadowColor = strokeCol;
          ctx.shadowBlur = 10 + frame.beatPulse * 4;
          if (s0 > 1) ctx.fillRect(bx, syTop, 5, barH);
          if (s1 < corridorW - 1) ctx.fillRect(bx + bw - 5, syTop, 5, barH);
          // Subtle inner rib accent
          ctx.shadowBlur = 0;
          ctx.fillStyle = 'rgba(255, 158, 44, 0.16)';
          ctx.fillRect(bx + 2, syTop + barH * 0.5 - 1, Math.max(1, bw - 4), 2);
        } else {
          ctx.strokeStyle = strokeCol;
          ctx.shadowColor = strokeCol;
          ctx.shadowBlur = 8 + frame.beatPulse * 5;
          ctx.lineWidth = 2;
          ctx.strokeRect(bx + 1, syTop + 1, bw - 2, barH - 2);

          ctx.fillStyle = capCol;
          ctx.shadowColor = capCol;
          ctx.shadowBlur = 8;
          if (s0 > 1) ctx.fillRect(bx, syTop, 4, barH);
          if (s1 < corridorW - 1) ctx.fillRect(bx + bw - 4, syTop, 4, barH);
        }
        ctx.restore();
      }
    }

    // 9. Player Vertical Rocket Craft + Exhaust Trail
    const p = frame.player;
    const pSize = p.size * scale;
    const half = pSize * 0.5;
    if (p.alive || frame.rewindMode === 'rewinding') {
      // Exhaust trail
      if (p.trail.length > 1 && frame.rewindMode !== 'rewinding') {
        ctx.save();
        for (let i = 0; i < p.trail.length; i++) {
          const pt = p.trail[i];
          const ratio = i / p.trail.length;
          const tx = (pt.y + p.size * 0.5) * scale;
          const ty = altToScreenY(pt.x) + half;
          const r = (4 + ratio * 10) * scale;
          ctx.globalAlpha = ratio * 0.36;
          ctx.fillStyle = i % 2 === 0 ? '#38e8ff' : '#ffd166';
          ctx.beginPath();
          ctx.arc(tx, ty, r, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      const cx = (p.y + p.size * 0.5) * scale;
      const cy = altToScreenY(p.x + p.size * 0.5);

      // Gravity-flip polarity burst halo on the rocket craft (Level 8 lateral gravity switches)
      if (hasLateralGravity && p.flipFlash > 0.02) {
        ctx.save();
        const fCol = activeLatDir < 0 ? '#38e8ff' : '#ffb703';
        ctx.strokeStyle = fCol;
        ctx.shadowColor = fCol;
        ctx.shadowBlur = 18;
        ctx.globalAlpha = p.flipFlash * 0.85;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(cx, cy, half + (1 - p.flipFlash) * 44 * scale, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Checkpoint 1s hold ready ring
      if (frame.rewindMode === 'hold' && frame.holdRemaining > 0) {
        ctx.save();
        const prog = Math.max(0, Math.min(1, frame.holdRemaining));
        ctx.strokeStyle = '#00f5a0';
        ctx.shadowColor = '#00f5a0';
        ctx.shadowBlur = 12;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(cx, cy, half + 10 + prog * 24, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - prog));
        ctx.stroke();
        ctx.restore();
      }

      ctx.save();
      ctx.translate(cx, cy);
      if (frame.rewindMode === 'rewinding') ctx.globalAlpha = 0.78;
      ctx.rotate(p.rotation);

      // Twin continuous downward plasma rocket jets
      if (frame.rewindMode !== 'rewinding') {
        const flicker = 0.85 + 0.25 * Math.sin(frame.time * 62) + 0.12 * Math.cos(frame.time * 97);
        const jetLen = (24 + frame.beatPulse * 10) * flicker * scale;
        const nozzleOffsets = [-half * 0.48, half * 0.48];
        for (const nx of nozzleOffsets) {
          ctx.save();
          ctx.shadowColor = '#38e8ff';
          ctx.shadowBlur = 14;
          ctx.fillStyle = '#00b4d8';
          ctx.beginPath();
          ctx.moveTo(nx - 6 * scale, half);
          ctx.lineTo(nx, half + jetLen);
          ctx.lineTo(nx + 6 * scale, half);
          ctx.closePath();
          ctx.fill();

          ctx.fillStyle = '#ffd166';
          ctx.beginPath();
          ctx.moveTo(nx - 3.5 * scale, half);
          ctx.lineTo(nx, half + jetLen * 0.65);
          ctx.lineTo(nx + 3.5 * scale, half);
          ctx.closePath();
          ctx.fill();

          ctx.shadowBlur = 0;
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.moveTo(nx - 1.8 * scale, half);
          ctx.lineTo(nx, half + jetLen * 0.35);
          ctx.lineTo(nx + 1.8 * scale, half);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }
      }

      // Sleek cyber-rocket fuselage (pointed nose + swept side fins + glowing cockpit visor)
      ctx.shadowColor = '#38e8ff';
      ctx.shadowBlur = 14;
      ctx.fillStyle = '#0d1b38';
      ctx.strokeStyle = '#38e8ff';
      ctx.lineWidth = 2.2;

      // Swept fins
      ctx.beginPath();
      ctx.moveTo(-half, half * 0.25);
      ctx.lineTo(-half - 7 * scale, half);
      ctx.lineTo(-half * 0.5, half);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(half, half * 0.25);
      ctx.lineTo(half + 7 * scale, half);
      ctx.lineTo(half * 0.5, half);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Main pointed craft body
      ctx.beginPath();
      ctx.moveTo(0, -half - 7 * scale);
      ctx.lineTo(half * 0.85, -half * 0.2);
      ctx.lineTo(half * 0.85, half);
      ctx.lineTo(-half * 0.85, half);
      ctx.lineTo(-half * 0.85, -half * 0.2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Glowing cyber cockpit core
      ctx.shadowBlur = 8;
      ctx.fillStyle = '#e0faff';
      ctx.beginPath();
      ctx.roundRect(-half * 0.42, -half * 0.25, half * 0.84, half * 0.52, 4 * scale);
      ctx.fill();

      ctx.restore();
    }

    // 10. Bottom-centre Corridor Lateral Gravity Status / Pre-Switch 2.0 s Warning Cue (Level 8)
    // Placed cleanly at bottom-centre below the craft so it never overlaps the top toast or approaching star!
    if (hasLateralGravity && frame.rewindMode !== 'rewinding') {
      ctx.save();
      const bannerY = height - 40;
      if (inWarnWindow) {
        const pulse = 0.55 + 0.45 * Math.sin(frame.time * 22);
        const nextCol = nextLatDir < 0 ? '#38e8ff' : '#ffb703';
        const pillW = Math.min(scaledW - 28, 286);
        const pillH = 34;
        ctx.fillStyle = 'rgba(18, 8, 24, 0.9)';
        ctx.strokeStyle = nextCol;
        ctx.shadowColor = nextCol;
        ctx.shadowBlur = 12 + pulse * 10;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(scaledW * 0.5 - pillW * 0.5, bannerY - pillH * 0.5, pillW, pillH, 10);
        ctx.fill();
        ctx.stroke();

        // Draining countdown progress bar along bottom edge of warning pill
        const frac = Math.max(0, Math.min(1, secToSwitch / gravWarnSec));
        ctx.shadowBlur = 0;
        ctx.fillStyle = nextCol;
        ctx.fillRect(
          scaledW * 0.5 - pillW * 0.5 + 8,
          bannerY + pillH * 0.5 - 5,
          (pillW - 16) * frac,
          3,
        );

        ctx.font = '800 12px "Cabinet Grotesk", Satoshi, sans-serif';
        ctx.fillStyle = '#ffffff';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const arrowStr = nextLatDir < 0 ? '◀ LEFT' : 'RIGHT ▶';
        ctx.fillText(
          `GRAVITY SWITCHING ${arrowStr} IN ${secToSwitch.toFixed(1)}s`,
          scaledW * 0.5,
          bannerY - 2,
        );
      } else {
        const curCol = activeLatDir < 0 ? '#38e8ff' : '#ffb703';
        const pillW = 162;
        const pillH = 24;
        ctx.fillStyle = 'rgba(8, 10, 24, 0.78)';
        ctx.strokeStyle = curCol;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.roundRect(scaledW * 0.5 - pillW * 0.5, bannerY - pillH * 0.5, pillW, pillH, 12);
        ctx.fill();
        ctx.stroke();

        ctx.font = '700 11px Satoshi, sans-serif';
        ctx.fillStyle = curCol;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(
          activeLatDir < 0 ? '◀◀  GRAVITY LEFT' : 'GRAVITY RIGHT  ▶▶',
          scaledW * 0.5,
          bannerY + 0.5,
        );
      }
      ctx.restore();
    }

    // 10b. Altitude / Star Distance gauge along right rail
    if (width - (corrLeft + scaledW) > 74) {
      ctx.save();
      ctx.font = '700 12px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillStyle = isStellar
        ? 'rgba(255, 224, 130, 0.9)'
        : progress < 0.35
          ? 'rgba(255, 255, 255, 0.92)'
          : 'rgba(165, 243, 252, 0.86)';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      if (isStellar) {
        const distMk = Math.max(0, Math.round((1 - progress) * 150));
        ctx.fillText(`STAR ${String(distMk).padStart(3, '0')} MK`, scaledW + 14, height * 0.5);
      } else {
        const km = Math.round(progress * 120);
        ctx.fillText(`ALT ${String(km).padStart(3, '0')} KM`, scaledW + 14, height * 0.5);
      }
      ctx.restore();
    }

    ctx.restore(); // end corridor translate

    // 11. Orbital / Solar Warp Finale flash when finishing
    if (frame.finishProgress > 0) {
      ctx.save();
      const fp = frame.finishProgress;
      const ringR = 30 + fp * Math.max(width, height) * 0.7;
      ctx.strokeStyle = isStellar ? '#ffd166' : '#00f5a0';
      ctx.shadowColor = isStellar ? '#ff9e2c' : '#00f5a0';
      ctx.shadowBlur = 24;
      ctx.lineWidth = 4;
      ctx.globalAlpha = Math.max(0, 1 - fp * 0.85);
      ctx.beginPath();
      ctx.arc(width * 0.5, height * 0.4, ringR, 0, Math.PI * 2);
      ctx.stroke();

      if (fp > 0.35) {
        const emAlpha = Math.min(1, (fp - 0.35) / 0.25);
        ctx.globalAlpha = emAlpha;
        ctx.font = '800 32px "Cabinet Grotesk", Satoshi, sans-serif';
        ctx.fillStyle = '#ffffff';
        ctx.shadowColor = isStellar ? '#ffb703' : '#38e8ff';
        ctx.shadowBlur = 20;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(isStellar ? 'STAR REACHED' : 'ORBIT ACHIEVED', width * 0.5, height * 0.4);
      }
      ctx.restore();
    }

    ctx.restore(); // end shake translate

    if (frame.rewindMode === 'rewinding') {
      this.drawRewindOverlay(ctx, width, height, frame.time);
    }
    this.drawDebugOverlay(ctx, height, frame.fps, frame.frameTimeMs);
  }
}
