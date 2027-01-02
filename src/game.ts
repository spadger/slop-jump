import { CyberAudioEngine } from './audio';
import { getClimbSolidSegments } from './climbMotion';
import { getFlightSolidRects } from './flightMotion';
import {
  LEVELS,
  getDefaultSelectedLevelId,
  getLevelAvailability,
  getLevelById,
  getNextLevel,
} from './levels';
import { DEFAULT_MAX_LIVES } from './levels/builder';
import { ParticlePool } from './particles';
import { GameRenderer } from './renderer';
import { loadSaveData, persistSaveData } from './storage';
import type {
  CameraTiltZone,
  Checkpoint,
  ClimbPhysicsConfig,
  FlightPhysicsConfig,
  GameScreen,
  GravityZone,
  LevelDefinition,
  LevelMode,
  ModeSegment,
  NoBoosterZone,
  Obstacle,
  PlayerState,
  SaveData,
  ZoneTheme,
} from './types';

// Physics constants (world units: px, y = 0 is ground top surface, +y is upward)
const FIXED_DT = 1 / 120;
const GRAVITY = 2850;
const JUMP_VY = 820;
const PAD_VY = 1080;
const ORB_VY = 840;
const SLAM_ORB_VY = -1520;
const PLAYER_SIZE = 40;
const COYOTE_TIME = 0.065;
const JUMP_BUFFER_TIME = 0.095;
const ROTATION_SPEED = (Math.PI / 2) / 0.285; // ~180 deg per full flat jump

// Default hold-to-thrust flight physics (overridden per-level via level.flightConfig)
const DEFAULT_FLIGHT_CONFIG: FlightPhysicsConfig = {
  gravity: 1050,
  thrustAccel: 2550,
  maxVyUp: 390,
  maxVyDown: -340,
  ceilingHeightPx: 484,
  spawnY: 218,
  lethalBounds: true,
};

const DEFAULT_CLIMB_CONFIG: ClimbPhysicsConfig = {
  corridorWidthPx: 560,
  steerAccel: 2900,
  steerFriction: 2500,
  maxLateralSpeed: 440,
  spawnLateralX: 260,
};

const IMPACT_PAUSE_SECONDS = 0.28;
const BLACK_HOLE_SWALLOW_SECONDS = 0.95;
const REWIND_BASE_SPEED = 2800; // px/sec fast scroll-back speed (~6.7x forward speed)
const MAX_REWIND_SECONDS = 4.0;
const CHECKPOINT_HOLD_SECONDS = 1.0;
const FINISH_ANIM_SECONDS = 2.35;
const SUPERNOVA_INTRO_SECONDS = 5.0; // Level 10 5-second star supernova -> black hole opening video
const SPEED_FAST_MULT = 1.45; // Level 11 FAST speed orb multiplier (609 px/s -> ~350 px flat jump)
const SPEED_SLOW_MULT = 0.68; // Level 11 SLOW speed orb multiplier (285.6 px/s -> ~164 px flat jump)
const GRAVITY_FLIP_SPIN_RAD = Math.PI * 3; // 540 degrees (1.5 full turns)
const GRAVITY_FLIP_SPIN_SECONDS = 0.25; // 250 ms spin duration

type RewindPhase = 'none' | 'impact' | 'rewinding' | 'hold';

function easeInOutQuad(t: number): number {
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
}

const SVG_SOUND_ON =
  '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><path d="M15.54 8.46a5 5 0 0 1 0 7.07"></path><path d="M19.07 4.93a10 10 0 0 1 0 14.14"></path></svg>';

const SVG_SOUND_OFF =
  '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><line x1="23" y1="9" x2="17" y2="15"></line><line x1="17" y1="9" x2="23" y2="15"></line></svg>';

function formatTime(seconds: number): string {
  const clamped = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export class PulseVectorGame {
  private readonly canvas: HTMLCanvasElement;
  private readonly renderer: GameRenderer;
  private readonly audio: CyberAudioEngine;
  private readonly particles = new ParticlePool(600);
  private readonly ac = new AbortController();
  private viewportObserver: ResizeObserver | null = null;

  private save: SaveData;
  private selectedLevelId: string;
  private level: LevelDefinition;
  private screen: GameScreen = 'welcome';

  private player: PlayerState;
  private lives = DEFAULT_MAX_LIVES;
  private activeCheckpointIndex = -1;
  private respawnTimer = 0;
  private pendingFullReset = false;

  // Depleting fuel tank & Level 10/11 singularity chase state
  private fuel = 1.0;
  private rewindStartFuel = 1.0;
  private rewindTargetFuel = 1.0;
  private lowFuelWarned = false;
  private fuelRefillFlashTimer = 0;
  private blackHoleLead = 1.0;
  private rewindStartLead = 1.0;
  private rewindTargetLead = 1.0;
  private lowLeadWarned = false;
  private boostSurgeTimer = 0;
  private lastHitReason: 'obstacle' | 'fuel' | 'blackhole' = 'obstacle';
  private impactDuration = IMPACT_PAUSE_SECONDS;
  private spiderBeams: Array<{ x: number; y1: number; y2: number; life: number; maxLife: number; color: string }> = [];
  private extraLifeAwarded = false;
  private cameraTiltRad = 0;
  private introTimer = 0;
  private speedMultiplier = 1.0;
  private hudFuelFillEl: HTMLElement | null = null;
  private hudFuelPctEl: HTMLElement | null = null;

  // Fast scroll-back rewind state (no journey history recorded — direct smooth scroll)
  private rewindPhase: RewindPhase = 'none';
  private rewindStartX = 0;
  private rewindStartY = 0;
  private rewindTargetX = 0;
  private rewindDuration = 0;
  private rewindElapsed = 0;
  private holdTimer = 0;

  // End-of-level Finish Portal spinning warp celebration state
  private finishTimer = 0;
  private finishStartX = 0;
  private finishStartY = 0;
  private finishFireworkTimer = 0;
  private finishStreamTimer = 0;
  private finishSupernovaFired = false;
  private finishFinaleFired = false;

  private cameraX = 0;
  private cameraYOffset = 0;
  private shakeTimer = 0;
  private shakeIntensity = 0;
  private elapsedTime = 0;
  private trailTimer = 0;

  // Input state
  private jumpHeld = false;
  private jumpJustPressed = false;
  private orbConsumedOnPress = false;
  private slamHoldSuppress = false;
  private steerLeftHeld = false;
  private steerRightHeld = false;

  // Loop & FPS tracking
  private rafId: number | null = null;
  private lastRafTime = 0;
  private accumulator = 0;
  private fpsFrames = 0;
  private fpsLastSample = performance.now();
  private fps = 60;
  private frameTimeMs = 16.7;

  // Status toast
  private toastTimer = 0;
  private currentToastTitle = '';
  private currentToastSub = '';

  // DOM References
  private readonly hudEl: HTMLElement;
  private readonly hudLevelNameEl: HTMLElement;
  private readonly hudZoneNameEl: HTMLElement;
  private readonly hudProgressWrapEl: HTMLElement;
  private readonly hudProgressFillEl: HTMLElement;
  private readonly hudCheckpointMarkersEl: HTMLElement;
  private readonly hudProgressPctEl: HTMLElement;
  private readonly hudTimerEl: HTMLElement;
  private readonly hudFuelRowEl: HTMLElement;
  private readonly hudFuelEl: HTMLElement;
  private readonly hudShardsEl: HTMLElement;
  private readonly hudModBadgeEl: HTMLElement;
  private readonly hudLivesEl: HTMLElement;
  private readonly hudMuteBtn: HTMLButtonElement;
  private readonly hudMuteIconEl: HTMLElement;
  private readonly hudMenuBtn: HTMLButtonElement;

  private readonly toastEl: HTMLElement;
  private readonly toastTitleEl: HTMLElement;
  private readonly toastSubEl: HTMLElement;
  private readonly climbTouchControlsEl: HTMLElement;
  private readonly climbLeftBtn: HTMLButtonElement;
  private readonly climbRightBtn: HTMLButtonElement;

  private readonly welcomeScreenEl: HTMLElement;
  private readonly welcomeMuteBtn: HTMLButtonElement;
  private readonly welcomeMuteIconEl: HTMLElement;
  private readonly welcomeMuteLabelEl: HTMLElement;
  private readonly levelListEl: HTMLElement;
  private readonly progressSummaryEl: HTMLElement;
  private readonly playBtn: HTMLButtonElement;
  private readonly playBtnLabelEl: HTMLElement;

  private readonly pauseScreenEl: HTMLElement;
  private readonly pauseLevelTitleEl: HTMLElement;
  private readonly pauseStatsEl: HTMLElement;
  private readonly resumeBtn: HTMLButtonElement;
  private readonly restartBtn: HTMLButtonElement;
  private readonly pauseMuteBtn: HTMLButtonElement;
  private readonly pauseMenuBtn: HTMLButtonElement;

  private readonly victoryScreenEl: HTMLElement;
  private readonly victoryLevelTitleEl: HTMLElement;
  private readonly victoryLivesEl: HTMLElement;
  private readonly victoryTimeEl: HTMLElement;
  private readonly victoryNextBtn: HTMLButtonElement;
  private readonly victoryReplayBtn: HTMLButtonElement;
  private readonly victoryMenuBtn: HTMLButtonElement;

  constructor() {
    this.canvas = this.getEl<HTMLCanvasElement>('game-canvas');
    this.renderer = new GameRenderer(this.canvas);

    this.hudEl = this.getEl('hud');
    this.hudLevelNameEl = this.getEl('hud-level-name');
    this.hudZoneNameEl = this.getEl('hud-zone-name');
    this.hudProgressWrapEl = this.hudEl.querySelector('.hud-progress-wrap') as HTMLElement;
    this.hudProgressFillEl = this.getEl('hud-progress-fill');
    this.hudCheckpointMarkersEl = this.getEl('hud-checkpoint-markers');
    this.hudProgressPctEl = this.getEl('hud-progress-pct');
    this.hudTimerEl = this.getEl('hud-timer');
    this.hudFuelRowEl = this.ensureHudFuelRow();
    this.hudFuelEl = this.ensureChildEl(this.hudFuelRowEl, 'hud-fuel', 'hud-fuel');
    this.hudShardsEl = this.ensureChildEl(this.hudFuelRowEl, 'hud-shards', 'hud-shards hidden');
    this.hudModBadgeEl = this.ensureChildEl(this.hudFuelRowEl, 'hud-mod-badge', 'hud-mod-badge hidden');
    this.hudLivesEl = this.getEl('hud-lives');
    this.hudMuteBtn = this.getEl<HTMLButtonElement>('hud-mute-btn');
    this.hudMuteIconEl = this.getEl('hud-mute-icon');
    this.hudMenuBtn = this.getEl<HTMLButtonElement>('hud-menu-btn');

    this.toastEl = this.getEl('status-toast');
    this.toastTitleEl = this.getEl('status-toast-title');
    this.toastSubEl = this.getEl('status-toast-sub');
    this.climbTouchControlsEl = this.getEl('climb-touch-controls');
    this.climbLeftBtn = this.getEl<HTMLButtonElement>('climb-left-btn');
    this.climbRightBtn = this.getEl<HTMLButtonElement>('climb-right-btn');

    this.welcomeScreenEl = this.getEl('welcome-screen');
    this.welcomeMuteBtn = this.getEl<HTMLButtonElement>('welcome-mute-btn');
    this.welcomeMuteIconEl = this.getEl('welcome-mute-icon');
    this.welcomeMuteLabelEl = this.getEl('welcome-mute-label');
    this.levelListEl = this.getEl('level-list');
    this.progressSummaryEl = this.getEl('progress-summary');
    this.playBtn = this.getEl<HTMLButtonElement>('play-btn');
    this.playBtnLabelEl = this.getEl('play-btn-label');

    this.pauseScreenEl = this.getEl('pause-screen');
    this.pauseLevelTitleEl = this.getEl('pause-level-title');
    this.pauseStatsEl = this.getEl('pause-stats');
    this.resumeBtn = this.getEl<HTMLButtonElement>('resume-btn');
    this.restartBtn = this.getEl<HTMLButtonElement>('restart-btn');
    this.pauseMuteBtn = this.getEl<HTMLButtonElement>('pause-mute-btn');
    this.pauseMenuBtn = this.getEl<HTMLButtonElement>('pause-menu-btn');

    this.victoryScreenEl = this.getEl('victory-screen');
    this.victoryLevelTitleEl = this.getEl('victory-level-title');
    this.victoryLivesEl = this.getEl('victory-lives');
    this.victoryTimeEl = this.getEl('victory-time');
    this.victoryNextBtn = this.getEl<HTMLButtonElement>('victory-next-btn');
    this.victoryReplayBtn = this.getEl<HTMLButtonElement>('victory-replay-btn');
    this.victoryMenuBtn = this.getEl<HTMLButtonElement>('victory-menu-btn');

    // Load saved progress from browser localStorage (or safe in-memory fallback)
    this.save = loadSaveData(
      LEVELS[0].id,
      LEVELS.map((l) => l.id),
    );
    this.selectedLevelId = getDefaultSelectedLevelId(this.save);
    this.level = this.cloneLevel(getLevelById(this.selectedLevelId));
    this.player = this.createFreshPlayer(0);

    this.audio = new CyberAudioEngine(this.save.muted);
    this.audio.onMuteChange((muted) => {
      this.save.muted = muted;
      persistSaveData(this.save);
      this.syncMuteUI();
    });

    this.bindEvents();
    this.syncMuteUI();
    this.renderWelcomeScreen();
    this.installTestHooks();
    this.startLoop();
  }

  private getEl<T extends HTMLElement = HTMLElement>(id: string): T {
    const el = document.getElementById(id);
    if (!el) throw new Error(`Missing required DOM element #${id}`);
    return el as T;
  }

  private ensureHudFuelRow(): HTMLElement {
    const existing = document.getElementById('hud-fuel-row');
    if (existing) return existing;
    const row = document.createElement('div');
    row.id = 'hud-fuel-row';
    row.className = 'hud-fuel-row hidden';
    this.hudEl.appendChild(row);
    return row;
  }

  private ensureChildEl(parent: HTMLElement, id: string, className: string): HTMLElement {
    const existing = document.getElementById(id);
    if (existing) {
      if (existing.parentElement !== parent) parent.appendChild(existing);
      return existing;
    }
    const el = document.createElement('div');
    el.id = id;
    el.className = className;
    parent.appendChild(el);
    return el;
  }

  private cloneLevel(def: LevelDefinition): LevelDefinition {
    return {
      ...def,
      flightConfig: def.flightConfig ? { ...def.flightConfig } : undefined,
      climbConfig: def.climbConfig ? { ...def.climbConfig } : undefined,
      routeMarkers: def.routeMarkers ? def.routeMarkers.map((m) => ({ ...m })) : undefined,
      gravityBoundaries: def.gravityBoundaries
        ? def.gravityBoundaries.map((b) => ({ ...b }))
        : undefined,
      modeSegments: def.modeSegments ? def.modeSegments.map((s) => ({ ...s })) : undefined,
      fuelCells: def.fuelCells ? def.fuelCells.map((f) => ({ ...f, collected: false })) : undefined,
      fuelConfig: def.fuelConfig ? { ...def.fuelConfig } : undefined,
      gravityZones: def.gravityZones ? def.gravityZones.map((g) => ({ ...g })) : undefined,
      noBoosterZones: def.noBoosterZones ? def.noBoosterZones.map((n) => ({ ...n })) : undefined,
      cameraTiltZones: def.cameraTiltZones ? def.cameraTiltZones.map((t) => ({ ...t })) : undefined,
      lifeShards: def.lifeShards ? def.lifeShards.map((s) => ({ ...s, collected: false })) : undefined,
      warpPortals: def.warpPortals ? def.warpPortals.map((wp) => ({ ...wp, triggered: false })) : undefined,
      speedBoosts: def.speedBoosts ? def.speedBoosts.map((sb) => ({ ...sb, collected: false })) : undefined,
      blackHoleChaseConfig: def.blackHoleChaseConfig ? { ...def.blackHoleChaseConfig } : undefined,
      checkpoints: def.checkpoints.map((c) => ({
        ...c,
        activated: false,
        savedFuel: undefined,
        savedBlackHoleLead: undefined,
        savedSpeedMultiplier: undefined,
      })),
      zones: def.zones.map((z) => ({ ...z })),
      obstacles: def.obstacles.map((o) => ({
        ...o,
        triggered: false,
        climbMotion: o.climbMotion ? { ...o.climbMotion } : undefined,
        flightMotion: o.flightMotion ? { ...o.flightMotion } : undefined,
      })),
    };
  }

  private getFinishAnimSeconds(): number {
    return this.level.finishAnimSeconds ?? FINISH_ANIM_SECONDS;
  }

  private hasSpeedOrbs(): boolean {
    return this.level.obstacles.some(
      (o) => o.type === 'speed_fast' || o.type === 'speed_slow' || o.type === 'speed_normal',
    );
  }

  private getActiveModeSegmentAtX(x: number): ModeSegment | null {
    const segs = this.level.modeSegments;
    if (!segs || segs.length === 0) return null;
    let active = segs[0];
    for (const s of segs) {
      if (x >= s.startX) active = s;
    }
    return active;
  }

  private getActiveModeAtX(x: number): LevelMode {
    const seg = this.getActiveModeSegmentAtX(x);
    if (seg) return seg.mode;
    return this.level.mode ?? 'runner';
  }

  private getFlightControlModeAtX(x: number): 'hold-thrust' | 'gravity-flip' {
    const seg = this.getActiveModeSegmentAtX(x);
    if (seg?.flightControlMode) return seg.flightControlMode;
    return this.getFlightConfig().controlMode ?? 'hold-thrust';
  }

  private getFlightConfig(): FlightPhysicsConfig {
    return this.level.flightConfig ?? DEFAULT_FLIGHT_CONFIG;
  }

  private getClimbConfig(): ClimbPhysicsConfig {
    return this.level.climbConfig ?? DEFAULT_CLIMB_CONFIG;
  }

  private isTouchOrTabletDevice(): boolean {
    return navigator.maxTouchPoints > 0 || window.matchMedia('(pointer: coarse)').matches;
  }

  private syncClimbTouchControls(): void {
    const show =
      this.level.mode === 'climb' &&
      (this.screen === 'playing' || this.screen === 'respawning') &&
      this.isTouchOrTabletDevice();
    this.climbTouchControlsEl.classList.toggle('hidden', !show);
    if (!show) {
      this.steerLeftHeld = false;
      this.steerRightHeld = false;
      this.climbLeftBtn.classList.remove('active');
      this.climbRightBtn.classList.remove('active');
    }
  }

  private getDebugCheckpointIndex(): number {
    return this.level.checkpoints.findIndex((c) => c.isDebug);
  }

  /**
   * Resolves the active respawn checkpoint index.
   * When a playtest debug checkpoint (`1`) exists, it ALWAYS takes priority over all normal checkpoints.
   */
  private getRespawnCheckpointIndex(fullReset = this.pendingFullReset): number {
    const debugIdx = this.getDebugCheckpointIndex();
    if (debugIdx >= 0) return debugIdx;
    if (fullReset) return -1;
    return this.activeCheckpointIndex;
  }

  private getSpawnY(checkpointIndex = -1): number {
    const spawnX = checkpointIndex >= 0 ? (this.level.checkpoints[checkpointIndex]?.x ?? 0) : 0;
    const activeMode = this.getActiveModeAtX(spawnX);
    if (activeMode === 'climb') {
      if (checkpointIndex >= 0) {
        const cp = this.level.checkpoints[checkpointIndex];
        if (cp?.spawnY !== undefined) return cp.spawnY;
      }
      return this.getClimbConfig().spawnLateralX;
    }
    if (activeMode !== 'flight') {
      if (this.level.invertedCeilingPx && this.getExpectedGravityAtX(spawnX) === -1) {
        return this.level.invertedCeilingPx - PLAYER_SIZE;
      }
      return 0;
    }
    if (checkpointIndex >= 0) {
      const cp = this.level.checkpoints[checkpointIndex];
      if (cp?.spawnY !== undefined) return cp.spawnY;
    }
    return this.getFlightConfig().spawnY;
  }

  private getClimbLateralGravityAtX(x: number): 1 | -1 {
    const cfg = this.level.climbConfig;
    const initDir: 1 | -1 = cfg?.initialLateralGravityDir ?? -1;
    const periodSec = cfg?.lateralGravityPeriodSec;
    if (!cfg?.lateralGravityAccel || !periodSec || periodSec <= 0) {
      return initDir;
    }
    const periodPx = this.level.speed * periodSec;
    const sector = Math.floor(Math.max(0, x) / periodPx);
    return sector % 2 === 0 ? initDir : ((initDir * -1) as 1 | -1);
  }

  private getExpectedGravityAtX(x: number): 1 | -1 {
    if (this.level.mode === 'climb' && this.level.climbConfig?.lateralGravityAccel) {
      return this.getClimbLateralGravityAtX(x);
    }
    let dir: 1 | -1 = this.level.flightConfig?.gravityDirection ?? 1;
    const boundaries = this.level.gravityBoundaries;
    if (boundaries) {
      for (const b of boundaries) {
        if (x >= b.flipX) {
          dir = b.toGravityDirection;
        }
      }
    }
    const portals = this.level.warpPortals;
    if (portals) {
      for (const wp of portals) {
        if (wp.exitGravityDirection !== undefined && x >= wp.entryX) {
          dir = wp.exitGravityDirection;
        }
      }
    }
    return dir;
  }

  private getSpawnGravityDirection(checkpointIndex = -1): 1 | -1 {
    if (this.level.mode === 'climb' && this.level.climbConfig?.lateralGravityAccel) {
      const spawnX = checkpointIndex >= 0 ? (this.level.checkpoints[checkpointIndex]?.x ?? 0) : 0;
      return this.getClimbLateralGravityAtX(spawnX);
    }
    if (checkpointIndex >= 0) {
      const cp = this.level.checkpoints[checkpointIndex];
      if (cp) {
        if (
          this.level.gravityBoundaries?.length ||
          this.level.warpPortals?.some((wp) => wp.exitGravityDirection !== undefined)
        ) {
          return this.getExpectedGravityAtX(cp.x);
        }
        if (cp.spawnGravityDirection !== undefined) return cp.spawnGravityDirection;
      }
    }
    return this.level.flightConfig?.gravityDirection ?? 1;
  }

  private createFreshPlayer(
    spawnX: number,
    spawnYOverride?: number,
    spawnGravityOverride?: 1 | -1,
  ): PlayerState {
    const spawnY = spawnYOverride ?? this.getSpawnY();
    const gravityDirection = spawnGravityOverride ?? this.getSpawnGravityDirection();
    const isFlipMode = this.getFlightControlModeAtX(spawnX) === 'gravity-flip';
    const usesSpinOrientation =
      isFlipMode ||
      Boolean(this.level.gravityBoundaries?.length) ||
      Boolean(this.level.warpPortals?.some((wp) => wp.exitGravityDirection !== undefined));
    const initialSpin = usesSpinOrientation && gravityDirection === -1 ? Math.PI : 0;
    return {
      x: spawnX,
      y: spawnY,
      vy: 0,
      size: PLAYER_SIZE,
      rotation: initialSpin,
      grounded: spawnY <= 0,
      alive: true,
      coyoteTimer: 0,
      jumpBufferTimer: 0,
      squash: 0,
      respawnFlash: 0,
      thrusterActive: false,
      thrusterPower: 0,
      gravityDirection,
      flipFlash: 0,
      flipSpinAngle: initialSpin,
      flipSpinStart: initialSpin,
      flipSpinTarget: initialSpin,
      flipSpinElapsed: GRAVITY_FLIP_SPIN_SECONDS,
      trail: [],
    };
  }

  private syncViewportLock(): void {
    if (window.scrollX !== 0 || window.scrollY !== 0) {
      window.scrollTo(0, 0);
    }
    if (document.documentElement.scrollTop !== 0) {
      document.documentElement.scrollTop = 0;
    }
    if (document.body.scrollTop !== 0) {
      document.body.scrollTop = 0;
    }
    const appEl = document.getElementById('app');
    const vv = window.visualViewport;
    if (appEl) {
      if (vv && vv.scale > 1.01) {
        // When a laptop trackpad pinch-zooms the tab, pin the game shell directly to the visible
        // visualViewport rect so the HUD and canvas can never clip off the top, left, or right.
        appEl.style.left = `${Math.round(vv.offsetLeft)}px`;
        appEl.style.top = `${Math.round(vv.offsetTop)}px`;
        appEl.style.width = `${Math.max(320, Math.round(vv.width))}px`;
        appEl.style.height = `${Math.max(240, Math.round(vv.height))}px`;
        appEl.style.right = 'auto';
        appEl.style.bottom = 'auto';
        appEl.style.setProperty('--vv-top', '0px');
      } else {
        appEl.style.left = '0';
        appEl.style.top = '0';
        appEl.style.right = '0';
        appEl.style.bottom = '0';
        appEl.style.width = '100%';
        appEl.style.height = '100%';
        appEl.style.setProperty('--vv-top', '0px');
      }
    }
    this.renderer.resize();
  }

  private bindEvents(): void {
    const sig = { signal: this.ac.signal };

    this.syncViewportLock();
    window.addEventListener('resize', () => this.syncViewportLock(), sig);
    window.addEventListener('scroll', () => {
      if (window.scrollX !== 0 || window.scrollY !== 0) {
        window.scrollTo(0, 0);
      }
    }, sig);
    // Block accidental macOS/laptop trackpad pinch-zoom (fires ctrl+wheel in Chromium/Firefox)
    window.addEventListener(
      'wheel',
      (e) => {
        if (e.ctrlKey) {
          e.preventDefault();
        }
      },
      { passive: false, signal: this.ac.signal },
    );
    window.addEventListener('gesturestart', (e) => e.preventDefault(), {
      passive: false,
      signal: this.ac.signal,
    } as AddEventListenerOptions);
    window.addEventListener('gesturechange', (e) => e.preventDefault(), {
      passive: false,
      signal: this.ac.signal,
    } as AddEventListenerOptions);
    document.addEventListener('fullscreenchange', () => this.syncViewportLock(), sig);
    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', () => this.syncViewportLock(), sig);
      window.visualViewport.addEventListener('scroll', () => this.syncViewportLock(), sig);
    }
    const appEl = document.getElementById('app');
    if (appEl && typeof ResizeObserver !== 'undefined') {
      this.viewportObserver = new ResizeObserver(() => this.renderer.resize());
      this.viewportObserver.observe(appEl);
    }

    // Keyboard controls
    window.addEventListener(
      'keydown',
      (e) => {
        if (e.code === 'KeyM') {
          e.preventDefault();
          this.audio.toggleMute();
          if (this.screen === 'playing') {
            this.showToast(
              this.audio.isMuted ? 'AUDIO MUTED' : 'AUDIO UNMUTED',
              'Press M at any time to toggle',
              'info',
              1.1,
            );
          }
          return;
        }

        if (e.code === 'KeyF') {
          e.preventDefault();
          this.toggleFullscreen();
          return;
        }

        if (e.code === 'Digit1' && !e.repeat && this.screen === 'playing') {
          e.preventDefault();
          this.placeDebugCheckpoint();
          return;
        }

        if (
          e.code === 'Digit2' &&
          !e.repeat &&
          (this.screen === 'playing' || this.screen === 'respawning')
        ) {
          e.preventDefault();
          this.nudgeDebugCheckpointBack(0.5);
          return;
        }

        if (e.code === 'KeyS' && !e.repeat && this.screen === 'intro') {
          e.preventDefault();
          this.finishIntroAndStartPlaying();
          return;
        }

        if (e.code === 'Escape' || e.code === 'KeyP') {
          if (this.screen === 'intro') {
            e.preventDefault();
            this.returnToWelcome();
          } else if (this.screen === 'playing') {
            e.preventDefault();
            this.pauseGame();
          } else if (this.screen === 'paused') {
            e.preventDefault();
            this.resumeGame();
          }
          return;
        }

        if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
          if (this.level.mode === 'climb' && (this.screen === 'playing' || this.screen === 'respawning')) {
            e.preventDefault();
            this.steerLeftHeld = true;
          }
          return;
        }

        if (e.code === 'ArrowRight' || e.code === 'KeyD') {
          if (this.level.mode === 'climb' && (this.screen === 'playing' || this.screen === 'respawning')) {
            e.preventDefault();
            this.steerRightHeld = true;
          }
          return;
        }

        if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'ArrowDown' || e.code === 'KeyW') {
          if (this.screen === 'intro') {
            e.preventDefault();
            return;
          }
          if (this.screen === 'playing' || this.screen === 'respawning') {
            e.preventDefault();
            if (e.code !== 'ArrowDown') {
              if (!e.repeat) {
                this.jumpJustPressed = true;
                this.orbConsumedOnPress = false;
                this.player.jumpBufferTimer = JUMP_BUFFER_TIME;
              }
              this.jumpHeld = true;
            }
          }
        }
      },
      sig,
    );

    window.addEventListener(
      'keyup',
      (e) => {
        if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
          this.steerLeftHeld = false;
        }
        if (e.code === 'ArrowRight' || e.code === 'KeyD') {
          this.steerRightHeld = false;
        }
        if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
          this.jumpHeld = false;
          this.orbConsumedOnPress = false;
        }
      },
      sig,
    );

    // Mobile / tablet on-screen Left & Right steering buttons for vertical climb levels
    const bindSteerButton = (btn: HTMLButtonElement, dir: 'left' | 'right') => {
      const setHeld = (held: boolean) => {
        if (dir === 'left') this.steerLeftHeld = held;
        else this.steerRightHeld = held;
        btn.classList.toggle('active', held);
      };
      btn.addEventListener(
        'pointerdown',
        (e) => {
          e.preventDefault();
          e.stopPropagation();
          this.audio.unlock();
          try {
            btn.setPointerCapture(e.pointerId);
          } catch {
            // Synthetic PointerEvent without active pointerId
          }
          setHeld(true);
        },
        sig,
      );
      const release = (e: PointerEvent) => {
        e.preventDefault();
        e.stopPropagation();
        setHeld(false);
      };
      btn.addEventListener('pointerup', release, sig);
      btn.addEventListener('pointercancel', release, sig);
      btn.addEventListener('lostpointercapture', () => setHeld(false), sig);
    };
    bindSteerButton(this.climbLeftBtn, 'left');
    bindSteerButton(this.climbRightBtn, 'right');

    // Pointer / Touch jump on canvas (mobile/tablet tap on the FPS meter drops a debug checkpoint)
    this.canvas.addEventListener(
      'pointerdown',
      (e) => {
        if (this.screen !== 'playing' && this.screen !== 'respawning') return;
        if (e.button !== 0 && e.pointerType === 'mouse') return;

        const isMobileOrTablet =
          e.pointerType === 'touch' ||
          e.pointerType === 'pen' ||
          navigator.maxTouchPoints > 0 ||
          window.matchMedia('(pointer: coarse)').matches;
        if (isMobileOrTablet && this.screen === 'playing') {
          const rect = this.canvas.getBoundingClientRect();
          const px = e.clientX - rect.left;
          const py = e.clientY - rect.top;
          const box = this.renderer.getFpsMeterBounds();
          const pad = 12;
          if (
            px >= box.x - pad &&
            px <= box.x + box.w + pad &&
            py >= box.y - pad &&
            py <= box.y + box.h + pad
          ) {
            e.preventDefault();
            this.audio.unlock();
            this.placeDebugCheckpoint();
            return;
          }
        }

        if (this.level.mode === 'climb') {
          return;
        }

        e.preventDefault();
        this.audio.unlock();
        this.jumpJustPressed = true;
        this.orbConsumedOnPress = false;
        this.player.jumpBufferTimer = JUMP_BUFFER_TIME;
        this.jumpHeld = true;
      },
      sig,
    );

    window.addEventListener(
      'pointerup',
      () => {
        this.jumpHeld = false;
        this.orbConsumedOnPress = false;
      },
      sig,
    );

    window.addEventListener(
      'blur',
      () => {
        this.jumpHeld = false;
      },
      sig,
    );

    // Welcome screen buttons
    this.welcomeMuteBtn.addEventListener('click', () => {
      this.audio.unlock();
      this.audio.toggleMute();
    }, sig);

    this.playBtn.addEventListener('click', () => {
      this.startLevel(this.selectedLevelId);
    }, sig);

    // HUD buttons
    this.hudMuteBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.audio.unlock();
      this.audio.toggleMute();
    }, sig);

    this.hudMenuBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (this.screen === 'playing' || this.screen === 'respawning') {
        this.pauseGame();
      }
    }, sig);

    // Pause screen buttons
    this.resumeBtn.addEventListener('click', () => this.resumeGame(), sig);
    this.restartBtn.addEventListener('click', () => this.startLevel(this.level.id), sig);
    this.pauseMuteBtn.addEventListener('click', () => this.audio.toggleMute(), sig);
    this.pauseMenuBtn.addEventListener('click', () => this.returnToWelcome(), sig);

    // Victory screen buttons
    this.victoryNextBtn.addEventListener('click', () => {
      const next = getNextLevel(this.level.id);
      if (next) {
        this.selectedLevelId = next.id;
        this.startLevel(next.id);
      }
    }, sig);
    this.victoryReplayBtn.addEventListener('click', () => this.startLevel(this.level.id), sig);
    this.victoryMenuBtn.addEventListener('click', () => this.returnToWelcome(), sig);
  }

  private toggleFullscreen(): void {
    try {
      if (!document.fullscreenElement) {
        void document.documentElement.requestFullscreen?.().catch(() => {});
      } else {
        void document.exitFullscreen?.().catch(() => {});
      }
    } catch {
      // Blocked in sandboxed iframe — safe no-op
    }
  }

  private syncMuteUI(): void {
    const muted = this.audio.isMuted;
    const icon = muted ? SVG_SOUND_OFF : SVG_SOUND_ON;

    this.welcomeMuteIconEl.innerHTML = icon;
    this.welcomeMuteLabelEl.textContent = muted ? 'AUDIO: MUTED' : 'AUDIO: ON';
    this.welcomeMuteBtn.classList.toggle('muted', muted);
    this.welcomeMuteBtn.setAttribute('aria-pressed', String(muted));

    this.hudMuteIconEl.innerHTML = icon;
    this.hudMuteBtn.classList.toggle('muted', muted);
    this.hudMuteBtn.setAttribute('aria-label', muted ? 'Unmute audio (M)' : 'Mute audio (M)');

    this.pauseMuteBtn.textContent = muted ? 'AUDIO: MUTED (M)' : 'AUDIO: ON (M)';
  }

  private renderWelcomeScreen(): void {
    const completedCount = this.save.completedLevels.length;
    this.progressSummaryEl.textContent = `${completedCount} / ${LEVELS.length} COMPLETED`;

    // Ensure selectedLevelId is valid & unlocked
    const selLevel = getLevelById(this.selectedLevelId);
    if (getLevelAvailability(selLevel, this.save) === 'locked') {
      this.selectedLevelId = getDefaultSelectedLevelId(this.save);
    }

    this.levelListEl.innerHTML = '';
    for (const lvl of LEVELS) {
      const availability = getLevelAvailability(lvl, this.save);
      const isSelected = lvl.id === this.selectedLevelId;
      const bestPct = this.save.bestProgress[lvl.id] ?? 0;
      const bestLives = this.save.bestLivesLeft[lvl.id];

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `level-card${isSelected ? ' selected' : ''}`;
      btn.disabled = availability === 'locked';
      btn.dataset.levelId = lvl.id;
      btn.setAttribute('role', 'listitem');

      const pillClass =
        availability === 'completed'
          ? 'status-completed'
          : availability === 'current'
            ? 'status-current'
            : 'status-locked';
      const pillText =
        availability === 'completed'
          ? 'COMPLETED'
          : availability === 'current'
            ? 'CURRENT LEVEL'
            : 'LOCKED';

      const cpLabel =
        lvl.checkpoints.length === 0
          ? 'No checkpoints'
          : `${lvl.checkpoints.length} ${lvl.checkpoints.length === 1 ? 'checkpoint' : 'checkpoints'}`;
      const bestStats =
        availability === 'completed' && bestLives !== undefined
          ? `Best: 100% · ${bestLives}/${lvl.maxLives} lives left`
          : `Best: ${bestPct}% · ${cpLabel} · ${formatTime(lvl.durationSeconds)}`;

      btn.innerHTML = `
        <div class="level-card-top">
          <span class="level-card-title">${lvl.name}</span>
          <span class="level-status-pill ${pillClass}">${pillText}</span>
        </div>
        <span class="level-card-sub">${lvl.subtitle}</span>
        <div class="level-card-meta">
          <span class="hud-nums">${bestStats}</span>
          <span>${lvl.bpm} BPM · ${lvl.difficulty}</span>
        </div>
        <div class="level-mini-bar" aria-hidden="true">
          <div class="level-mini-bar-fill" style="width: ${availability === 'completed' ? 100 : bestPct}%"></div>
        </div>
      `;

      if (availability !== 'locked') {
        btn.addEventListener('click', () => {
          this.selectedLevelId = lvl.id;
          this.renderWelcomeScreen();
        });
      }

      this.levelListEl.appendChild(btn);
    }

    const activeLvl = getLevelById(this.selectedLevelId);
    const numStr = String(activeLvl.number).padStart(2, '0');
    const isCompleted = this.save.completedLevels.includes(activeLvl.id);
    this.playBtnLabelEl.textContent = isCompleted ? `REPLAY LEVEL ${numStr}` : `LAUNCH LEVEL ${numStr}`;
  }

  startLevel(levelId: string): void {
    this.audio.unlock();
    this.selectedLevelId = levelId;
    this.level = this.cloneLevel(getLevelById(levelId));
    this.lives = this.level.maxLives;
    this.activeCheckpointIndex = -1;
    this.pendingFullReset = false;
    this.fuel = 1.0;
    this.rewindStartFuel = 1.0;
    this.rewindTargetFuel = 1.0;
    this.lowFuelWarned = false;
    this.fuelRefillFlashTimer = 0;
    this.blackHoleLead = 1.0;
    this.rewindStartLead = 1.0;
    this.rewindTargetLead = 1.0;
    this.lowLeadWarned = false;
    this.boostSurgeTimer = 0;
    this.lastHitReason = 'obstacle';
    this.impactDuration = IMPACT_PAUSE_SECONDS;
    this.spiderBeams = [];
    this.extraLifeAwarded = false;
    this.cameraTiltRad = 0;
    this.introTimer = 0;
    this.speedMultiplier = 1.0;
    this.respawnTimer = 0;
    this.rewindPhase = 'none';
    this.rewindDuration = 0;
    this.rewindElapsed = 0;
    this.holdTimer = 0;
    this.finishTimer = 0;
    this.finishFireworkTimer = 0;
    this.finishStreamTimer = 0;
    this.finishSupernovaFired = false;
    this.finishFinaleFired = false;
    this.player = this.createFreshPlayer(0);
    this.particles.clear();
    this.jumpHeld = false;
    this.jumpJustPressed = false;
    this.steerLeftHeld = false;
    this.steerRightHeld = false;
    this.cameraX = this.level.mode === 'climb' ? 0 : -this.getPlayerLeadOffset();
    this.cameraYOffset = 0;
    this.shakeTimer = 0;
    this.hideToast();

    this.save.attempts[levelId] = (this.save.attempts[levelId] ?? 0) + 1;
    persistSaveData(this.save);

    this.welcomeScreenEl.classList.add('hidden');
    this.pauseScreenEl.classList.add('hidden');
    this.victoryScreenEl.classList.add('hidden');
    (document.activeElement as HTMLElement | null)?.blur?.();
    this.syncViewportLock();
    this.syncClimbTouchControls();

    // Level 10 opens with a 5.0-second procedural supernova -> black hole formation cinematic
    if (this.level.worldTheme === 'event-horizon') {
      this.screen = 'intro';
      this.introTimer = 0;
      this.hudEl.classList.add('hidden');
      this.setupHudForLevel();
      this.updateHud();
      this.audio.stopMusic();
      this.audio.playSupernovaIntro();
      return;
    }

    this.screen = 'playing';
    this.hudEl.classList.remove('hidden');

    if (this.level.mode === 'climb') {
      const isStellar = this.level.worldTheme === 'stellar-pull';
      this.showToast(
        isStellar ? 'STELLAR PULL' : 'ORBITAL ASCENT',
        isStellar
          ? 'Avoid walls · Gravity flips every 10 s'
          : this.isTouchOrTabletDevice()
            ? 'Hold ◀ ▶ buttons to steer'
            : 'Use ◀ ▶ arrow keys to steer',
        'info',
        2.4,
      );
    } else if (this.level.worldTheme === 'orb-matrix') {
      this.showToast(
        'ORB MATRIX',
        'Tap Space on orbs to jump · Skip trap orbs',
        'info',
        2.4,
      );
    } else if (this.level.worldTheme === 'rift-velocity') {
      this.showToast(
        'RIFT VELOCITY',
        'Enter warp portals · Jump onto FAST ▶▶ or SLOW ◀ speed orbs',
        'info',
        2.6,
      );
    }

    this.setupHudForLevel();
    this.updateHud();
    this.audio.startMusic(
      this.level.bpm,
      0,
      this.getZoneStartBars(),
      this.level.musicTrack ?? 'neon-circuit',
    );
  }

  private finishIntroAndStartPlaying(): void {
    if (this.screen !== 'intro') return;
    this.introTimer = 0;
    this.screen = 'playing';
    this.player = this.createFreshPlayer(0);
    this.cameraX = -this.getPlayerLeadOffset();
    this.hudEl.classList.remove('hidden');
    this.syncClimbTouchControls();
    this.setupHudForLevel();
    this.updateHud();
    this.showToast(
      'EVENT HORIZON',
      'Outrun the black hole · Watch gravity, EMP zones & collect 3 shards',
      'info',
      2.6,
    );
    this.audio.startMusic(
      this.level.bpm,
      0,
      this.getZoneStartBars(),
      this.level.musicTrack ?? 'event-horizon',
    );
  }

  private getZoneStartBars(): number[] {
    const barPx = ((this.level.speed * 60) / this.level.bpm) * 4;
    return this.level.zones.map((z) => Math.round(z.startX / barPx));
  }

  private setupHudForLevel(): void {
    this.hudLevelNameEl.textContent = this.level.name;
    this.hudCheckpointMarkersEl.innerHTML = '';

    for (const cp of this.level.checkpoints) {
      this.appendCheckpointHudMarker(cp);
    }

    this.setupFuelHud();
    this.updateFuelHud();
    this.renderLifePips();
  }

  private hasFuelSystem(): boolean {
    return Boolean(this.level.fuelCells && this.level.fuelCells.length > 0);
  }

  private hasBlackHoleChase(): boolean {
    return Boolean(
      this.level.speedBoosts &&
        this.level.speedBoosts.length > 0 &&
        this.level.blackHoleChaseConfig,
    );
  }

  private getCheckpointSavedLead(cpIndex: number): number {
    if (cpIndex < 0) return 1.0;
    const saved = this.level.checkpoints[cpIndex]?.savedBlackHoleLead;
    return saved !== undefined ? Math.max(0, Math.min(1, saved)) : 1.0;
  }

  private getCollectedBoostCount(): number {
    const boosts = this.level.speedBoosts;
    if (!boosts) return 0;
    let count = 0;
    for (const b of boosts) {
      if (b.collected) count++;
    }
    return count;
  }

  private getFlightDurationSeconds(): number {
    const segs = this.level.modeSegments;
    if (segs && segs.length > 0) {
      let flightPx = 0;
      for (let i = 0; i < segs.length; i++) {
        if (segs[i].mode !== 'flight') continue;
        const endX = i + 1 < segs.length ? segs[i + 1].startX : this.level.lengthPx;
        flightPx += Math.max(0, endX - segs[i].startX);
      }
      if (flightPx > 0) return flightPx / this.level.speed;
    }
    return this.level.durationSeconds;
  }

  private getFuelDrainPerSecond(): number {
    const totalBurn = this.level.fuelConfig?.totalBurnTanks ?? 1.75;
    return totalBurn / Math.max(1, this.getFlightDurationSeconds());
  }

  private getFuelCellRefill(): number {
    return this.level.fuelConfig?.cellRefill ?? 0.34;
  }

  private getCheckpointSavedFuel(cpIndex: number): number {
    if (cpIndex < 0) return 1.0;
    const saved = this.level.checkpoints[cpIndex]?.savedFuel;
    return saved !== undefined ? Math.max(0, Math.min(1, saved)) : 1.0;
  }

  private getCollectedFuelCount(): number {
    const cells = this.level.fuelCells;
    if (!cells) return 0;
    let count = 0;
    for (const c of cells) {
      if (c.collected) count++;
    }
    return count;
  }

  private getCollectedShardCount(): number {
    const shards = this.level.lifeShards;
    if (!shards) return 0;
    let count = 0;
    for (const s of shards) {
      if (s.collected) count++;
    }
    return count;
  }

  private getActiveGravityZoneAtX(x: number): GravityZone | null {
    const zones = this.level.gravityZones;
    if (!zones) return null;
    for (const z of zones) {
      if (x >= z.startX && x <= z.endX) return z;
    }
    return null;
  }

  private getActiveNoBoosterZoneAtX(x: number): NoBoosterZone | null {
    const zones = this.level.noBoosterZones;
    if (!zones) return null;
    for (const z of zones) {
      if (x >= z.startX && x <= z.endX) return z;
    }
    return null;
  }

  private getActiveCameraTiltZoneAtX(x: number): CameraTiltZone | null {
    const zones = this.level.cameraTiltZones;
    if (!zones) return null;
    for (const z of zones) {
      if (x >= z.startX && x <= z.endX) return z;
    }
    return null;
  }

  private computeTargetCameraTiltRad(x: number): number {
    const z = this.getActiveCameraTiltZoneAtX(x);
    if (!z) return 0;
    const fade = Math.max(120, z.fadePx ?? 520);
    const inEnv = Math.min(1, Math.max(0, (x - z.startX) / fade));
    const outEnv = Math.min(1, Math.max(0, (z.endX - x) / fade));
    const smoothIn = inEnv * inEnv * (3 - 2 * inEnv);
    const smoothOut = outEnv * outEnv * (3 - 2 * outEnv);
    const env = Math.min(smoothIn, smoothOut);
    const phase = ((x - z.startX) / this.level.speed) * z.omega;
    return ((z.maxAngleDeg * Math.PI) / 180) * env * Math.sin(phase);
  }

  private setupFuelHud(): void {
    const hasFuel = this.hasFuelSystem();
    const hasChase = this.hasBlackHoleChase();
    const hasShards = Boolean(this.level.lifeShards && this.level.lifeShards.length > 0);
    const hasSpeed = this.hasSpeedOrbs();
    if (!hasFuel && !hasChase && !hasShards && !hasSpeed) {
      this.hudFuelRowEl.classList.add('hidden');
      this.hudFuelEl.innerHTML = '';
      this.hudFuelFillEl = null;
      this.hudFuelPctEl = null;
      this.hudShardsEl.classList.add('hidden');
      this.hudModBadgeEl.classList.add('hidden');
      return;
    }

    if (hasFuel || hasChase) {
      const tag = hasFuel ? 'FUEL' : 'BH LEAD';
      this.hudFuelEl.classList.remove('hidden');
      this.hudFuelEl.innerHTML =
        `<span class="hud-fuel-tag">${tag}</span>` +
        '<div class="hud-fuel-bar"><div class="hud-fuel-fill"></div></div>' +
        '<span class="hud-fuel-pct">100%</span>';
      this.hudFuelFillEl = this.hudFuelEl.querySelector('.hud-fuel-fill');
      this.hudFuelPctEl = this.hudFuelEl.querySelector('.hud-fuel-pct');
    } else {
      this.hudFuelEl.classList.add('hidden');
      this.hudFuelFillEl = null;
      this.hudFuelPctEl = null;
    }
    this.hudFuelRowEl.classList.remove('hidden');
  }

  private updateFuelHud(): void {
    const hasFuel = this.hasFuelSystem();
    const hasChase = this.hasBlackHoleChase();
    const shards = this.level.lifeShards;
    const hasShards = Boolean(shards && shards.length > 0);
    const hasSpeed = this.hasSpeedOrbs();
    if (!hasFuel && !hasChase && !hasShards && !hasSpeed) {
      this.hudFuelRowEl.classList.add('hidden');
      return;
    }

    this.hudFuelRowEl.classList.remove('hidden');

    if ((hasFuel || hasChase) && this.hudFuelFillEl && this.hudFuelPctEl) {
      const rawVal = hasFuel ? this.fuel : this.blackHoleLead;
      const clamped = Math.max(0, Math.min(1, rawVal));
      const pct = Math.round(clamped * 100);
      this.hudFuelEl.classList.remove('hidden');
      this.hudFuelEl.classList.toggle('low', clamped <= 0.4 && clamped > 0.22);
      this.hudFuelEl.classList.toggle('critical', clamped <= 0.22);
      this.hudFuelEl.classList.toggle('refill-flash', this.fuelRefillFlashTimer > 0);
      this.hudFuelFillEl.style.width = `${(clamped * 100).toFixed(1)}%`;
      this.hudFuelPctEl.textContent = `${pct}%`;
      this.hudFuelEl.setAttribute('aria-label', hasFuel ? `Fuel tank ${pct}%` : `Black hole lead ${pct}%`);
    }

    if (hasChase && this.level.speedBoosts && this.level.blackHoleChaseConfig) {
      const got = this.getCollectedBoostCount();
      const total = this.level.speedBoosts.length;
      const req = this.level.blackHoleChaseConfig.requiredBoosts;
      const safe = got >= req;
      this.hudShardsEl.classList.remove('hidden');
      this.hudShardsEl.classList.toggle('complete', safe);
      this.hudShardsEl.textContent = safe
        ? `⚡ BOOSTS ${got}/${total} · SAFE`
        : `⚡ BOOSTS ${got}/${total} (NEED ${req})`;
    } else if (hasShards && shards) {
      const got = this.getCollectedShardCount();
      const total = shards.length;
      const done = this.extraLifeAwarded || got >= total;
      this.hudShardsEl.classList.remove('hidden');
      this.hudShardsEl.classList.toggle('complete', done);
      this.hudShardsEl.textContent = done ? `★ ${total}/${total} +1 LIFE` : `★ ${got}/${total}`;
    } else {
      this.hudShardsEl.classList.add('hidden');
    }

    const emp = this.getActiveNoBoosterZoneAtX(this.player.x);
    const gz = this.getActiveGravityZoneAtX(this.player.x);
    const tz = this.getActiveCameraTiltZoneAtX(this.player.x);
    if (emp) {
      this.hudModBadgeEl.classList.remove('hidden', 'heavy', 'tilt');
      this.hudModBadgeEl.classList.add('emp');
      this.hudModBadgeEl.textContent = 'EMP · NO BOOSTER';
    } else if (gz) {
      this.hudModBadgeEl.classList.remove('hidden', 'emp', 'tilt');
      this.hudModBadgeEl.classList.toggle('heavy', gz.gravityScale > 1);
      this.hudModBadgeEl.textContent = gz.label;
    } else if (tz) {
      this.hudModBadgeEl.classList.remove('hidden', 'emp', 'heavy');
      this.hudModBadgeEl.classList.add('tilt');
      this.hudModBadgeEl.textContent = tz.label ?? `TILT ±${tz.maxAngleDeg}°`;
    } else if (hasSpeed) {
      this.hudModBadgeEl.classList.remove('hidden', 'emp', 'heavy', 'tilt');
      if (this.speedMultiplier > 1.05) {
        this.hudModBadgeEl.classList.add('heavy');
        this.hudModBadgeEl.textContent = `▶▶ FAST ${this.speedMultiplier.toFixed(2)}×`;
      } else if (this.speedMultiplier < 0.95) {
        this.hudModBadgeEl.classList.add('tilt');
        this.hudModBadgeEl.textContent = `◀ SLOW ${this.speedMultiplier.toFixed(2)}×`;
      } else {
        this.hudModBadgeEl.textContent = '● SPEED 1.0×';
      }
    } else {
      this.hudModBadgeEl.classList.add('hidden');
    }
  }

  private appendCheckpointHudMarker(cp: Checkpoint): void {
    const pct = Math.max(0, Math.min(100, (cp.x / this.level.lengthPx) * 100));
    const dot = document.createElement('span');
    dot.className = `hud-cp-dot${cp.isDebug ? ' debug' : ''}${cp.activated ? ' reached' : ''}`;
    dot.style.left = `${pct.toFixed(2)}%`;
    dot.title = `${cp.label} — ${cp.zoneName}`;
    dot.dataset.cpIndex = String(cp.index);
    this.hudCheckpointMarkersEl.appendChild(dot);
  }

  /**
   * Debug playtest helper: pressing `1` places a single distinct debug checkpoint at the
   * player's current spot, replacing any previous debug checkpoint.
   */
  private placeDebugCheckpoint(): void {
    const p = this.player;
    const cpX = Math.max(0, Math.min(this.level.lengthPx - 40, Math.round(p.x)));
    const zone = this.getCurrentZone(cpX);
    const activeMode = this.getActiveModeAtX(cpX);
    const isFlight = activeMode === 'flight';
    const isClimb = activeMode === 'climb';

    const existingIdx = this.level.checkpoints.findIndex((c) => c.isDebug);
    const cpIndex = existingIdx >= 0 ? existingIdx : this.level.checkpoints.length;

    let cp: Checkpoint;
    if (isFlight) {
      const cfg = this.getFlightConfig();
      const safeSpawnY = Math.max(
        18,
        Math.min(cfg.ceilingHeightPx - p.size - 18, Math.round(p.y)),
      );
      cp = {
        index: cpIndex,
        x: cpX,
        label: 'DBG',
        zoneName: zone.name,
        activated: true,
        minY: Math.max(8, safeSpawnY - 38),
        maxY: Math.min(cfg.ceilingHeightPx - 8, safeSpawnY + p.size + 38),
        spawnY: safeSpawnY,
        spawnGravityDirection: p.gravityDirection,
        savedFuel: this.hasFuelSystem() ? this.fuel : undefined,
        savedSpeedMultiplier: this.speedMultiplier,
        isDebug: true,
      };
    } else if (isClimb) {
      const cfg = this.getClimbConfig();
      const safeLateral = Math.max(8, Math.min(cfg.corridorWidthPx - p.size - 8, Math.round(p.y)));
      cp = {
        index: cpIndex,
        x: cpX,
        label: 'DBG',
        zoneName: zone.name,
        activated: true,
        spawnY: safeLateral,
        isDebug: true,
      };
    } else {
      cp = {
        index: cpIndex,
        x: cpX,
        label: 'DBG',
        zoneName: zone.name,
        activated: true,
        savedFuel: this.hasFuelSystem() ? this.fuel : undefined,
        savedBlackHoleLead: this.hasBlackHoleChase() ? this.blackHoleLead : undefined,
        savedSpeedMultiplier: this.speedMultiplier,
        isDebug: true,
      };
    }

    if (existingIdx >= 0) {
      this.level.checkpoints[existingIdx] = cp;
      const existingDot = this.hudCheckpointMarkersEl.children[existingIdx] as HTMLElement | undefined;
      if (existingDot) {
        const pct = Math.max(0, Math.min(100, (cp.x / this.level.lengthPx) * 100));
        existingDot.style.left = `${pct.toFixed(2)}%`;
        existingDot.title = `${cp.label} — ${cp.zoneName}`;
        existingDot.classList.add('debug', 'reached');
      }
    } else {
      this.level.checkpoints.push(cp);
      this.appendCheckpointHudMarker(cp);
    }

    this.activeCheckpointIndex = cpIndex;
    this.audio.playCheckpoint();
    this.particles.emitShockwave(cpX, isFlight ? (cp.spawnY ?? 0) + 20 : 40, '#ffbe0b', 46);
    const pct = Math.floor((cpX / this.level.lengthPx) * 100);
    this.showToast('DEBUG CHECKPOINT SET', `Moved to ${pct}%`, 'checkpoint', 1.4);
  }

  /**
   * Debug playtest helper: pressing `2` nudges any deployed debug checkpoint back by `seconds`
   * (0.5 s = speed * 0.5 px), updating both the world marker, HUD dot, and any active rewind/hold.
   */
  private nudgeDebugCheckpointBack(seconds: number): void {
    const debugIdx = this.getDebugCheckpointIndex();
    if (debugIdx < 0) return;

    const cp = this.level.checkpoints[debugIdx];
    const deltaPx = Math.round(this.level.speed * seconds);
    cp.x = Math.max(0, cp.x - deltaPx);
    cp.zoneName = this.getCurrentZone(cp.x).name;
    if (this.level.gravityBoundaries?.length) {
      cp.spawnGravityDirection = this.getExpectedGravityAtX(cp.x);
    }
    if (this.level.modeSegments?.length) {
      const m = this.getActiveModeAtX(cp.x);
      if (m === 'flight' && cp.spawnY === undefined) {
        cp.spawnY = this.getFlightConfig().spawnY;
      } else if (m === 'runner') {
        cp.spawnY = undefined;
      }
    }
    if (this.hasFuelSystem()) {
      const m = this.getActiveModeAtX(cp.x);
      if (m === 'runner') {
        cp.savedFuel = 1.0;
      } else {
        cp.savedFuel = Math.min(1.0, (cp.savedFuel ?? 1.0) + seconds * this.getFuelDrainPerSecond());
      }
    }

    const existingDot = this.hudCheckpointMarkersEl.children[debugIdx] as HTMLElement | undefined;
    if (existingDot) {
      const pct = Math.max(0, Math.min(100, (cp.x / this.level.lengthPx) * 100));
      existingDot.style.left = `${pct.toFixed(2)}%`;
      existingDot.title = `${cp.label} — ${cp.zoneName}`;
    }

    if (this.screen === 'respawning' && this.getRespawnCheckpointIndex() === debugIdx) {
      this.rewindTargetX = cp.x;
      if (this.hasFuelSystem()) {
        this.rewindTargetFuel = cp.savedFuel ?? 1.0;
      }
      if (this.hasBlackHoleChase()) {
        this.rewindTargetLead = cp.savedBlackHoleLead ?? 1.0;
      }
      if (this.rewindPhase === 'hold') {
        this.player.x = cp.x;
        this.cameraX = cp.x - this.getPlayerLeadOffset();
        if (this.hasFuelSystem()) {
          this.fuel = cp.savedFuel ?? 1.0;
        }
        if (this.hasBlackHoleChase()) {
          this.blackHoleLead = cp.savedBlackHoleLead ?? 1.0;
        }
        if (this.level.gravityBoundaries?.length) {
          const gDir = this.getExpectedGravityAtX(cp.x);
          this.player.gravityDirection = gDir;
          const spin = gDir === -1 ? Math.PI : 0;
          this.player.rotation = spin;
          this.player.flipSpinAngle = spin;
          this.player.flipSpinStart = spin;
          this.player.flipSpinTarget = spin;
          this.player.flipSpinElapsed = GRAVITY_FLIP_SPIN_SECONDS;
        }
        this.updateHud();
      }
    }

    const isFlight = this.level.mode === 'flight';
    this.audio.playRewindReady();
    this.particles.emitShockwave(cp.x, isFlight ? (cp.spawnY ?? 0) + 20 : 40, '#ffbe0b', 42);
    const pct = Math.floor((cp.x / this.level.lengthPx) * 100);
    this.showToast(`DEBUG CHECKPOINT -${seconds}s`, `Moved to ${pct}%`, 'checkpoint', 1.2);
  }

  private renderLifePips(): void {
    this.hudLivesEl.innerHTML = '';
    const pipCount = Math.max(this.level.maxLives, this.lives);
    for (let i = 0; i < pipCount; i++) {
      const pip = document.createElement('span');
      const isBonus = i >= this.level.maxLives;
      pip.className = `life-pip${isBonus ? ' bonus' : ''}${i >= this.lives ? ' lost' : ''}`;
      this.hudLivesEl.appendChild(pip);
    }
    this.hudLivesEl.setAttribute('aria-label', `${this.lives} of ${this.level.maxLives} lives remaining`);
  }

  private updateHud(): void {
    const progress = Math.max(0, Math.min(1, this.player.x / this.level.lengthPx));
    const pct = Math.floor(progress * 100);
    const currentSecs = progress * this.level.durationSeconds;

    this.hudProgressFillEl.style.width = `${(progress * 100).toFixed(2)}%`;
    this.hudProgressWrapEl.setAttribute('aria-valuenow', String(pct));
    this.hudProgressPctEl.textContent = `${pct}%`;
    this.hudTimerEl.textContent = `${formatTime(currentSecs)} / ${formatTime(this.level.durationSeconds)}`;

    const zone = this.getCurrentZone(this.player.x);
    this.hudZoneNameEl.textContent = zone.name;

    // Sync checkpoint dots
    const dots = this.hudCheckpointMarkersEl.children;
    for (let i = 0; i < dots.length; i++) {
      const cp = this.level.checkpoints[i];
      if (cp) {
        dots[i].classList.toggle('reached', cp.activated);
      }
    }

    this.updateFuelHud();
  }

  private pauseGame(): void {
    if (this.screen !== 'playing' && this.screen !== 'respawning') return;
    this.screen = 'paused';
    this.jumpHeld = false;
    this.syncClimbTouchControls();
    this.audio.stopMusic();
    this.recordBestProgress();

    const pct = Math.floor(Math.max(0, Math.min(1, this.player.x / this.level.lengthPx)) * 100);
    this.pauseLevelTitleEl.textContent = this.level.name;
    this.pauseStatsEl.textContent = `Progress: ${pct}% · Lives: ${this.lives} / ${this.level.maxLives}`;
    this.pauseScreenEl.classList.remove('hidden');
  }

  private resumeGame(): void {
    if (this.screen !== 'paused') return;
    this.pauseScreenEl.classList.add('hidden');
    if (this.rewindPhase !== 'none') {
      this.screen = 'respawning';
      this.syncClimbTouchControls();
      if (this.rewindPhase === 'rewinding') {
        const remaining = Math.max(0.08, this.rewindDuration - this.rewindElapsed);
        this.audio.startRewindMusic(
          this.player.x / this.level.speed,
          this.rewindTargetX / this.level.speed,
          remaining,
        );
      }
      return;
    }
    this.screen = 'playing';
    this.syncClimbTouchControls();
    this.audio.startMusic(
      this.level.bpm,
      this.player.x / this.level.speed,
      this.getZoneStartBars(),
      this.level.musicTrack ?? 'neon-circuit',
    );
  }

  private returnToWelcome(): void {
    this.audio.stopMusic();
    this.recordBestProgress();
    this.screen = 'welcome';
    this.rewindPhase = 'none';
    this.holdTimer = 0;
    this.jumpHeld = false;
    this.syncClimbTouchControls();
    this.hudEl.classList.add('hidden');
    this.pauseScreenEl.classList.add('hidden');
    this.victoryScreenEl.classList.add('hidden');
    this.hideToast();
    this.renderWelcomeScreen();
    this.welcomeScreenEl.classList.remove('hidden');
  }

  private completeLevel(): void {
    this.audio.stopMusic();
    const isBlackHoleFinale = this.level.worldTheme === 'rift-velocity';
    if (isBlackHoleFinale) {
      this.audio.playBlackHoleEscapeFinale();
      this.hudEl.classList.add('hidden');
    } else {
      this.audio.playVictory();
    }
    this.jumpHeld = false;
    this.hideToast();

    // Persist completion & best run to browser localStorage immediately
    if (!this.save.completedLevels.includes(this.level.id)) {
      this.save.completedLevels.push(this.level.id);
    }
    this.save.bestProgress[this.level.id] = 100;
    const prevBestLives = this.save.bestLivesLeft[this.level.id] ?? 0;
    this.save.bestLivesLeft[this.level.id] = Math.max(prevBestLives, this.lives);

    const next = getNextLevel(this.level.id);
    if (next) {
      this.save.currentLevelId = next.id;
    } else {
      this.save.currentLevelId = this.level.id;
    }
    persistSaveData(this.save);

    // Launch 3-act Finish Portal warp spectacle before showing the Victory modal
    this.screen = 'finishing';
    this.syncClimbTouchControls();
    this.finishTimer = 0;
    this.finishStartX = this.player.x;
    this.finishStartY = this.player.y;
    this.finishFireworkTimer = 0;
    this.finishStreamTimer = 0;
    this.finishSupernovaFired = false;
    this.finishFinaleFired = false;
    this.player.thrusterActive = false;
    this.player.thrusterPower = 0;
    this.shakeTimer = 0.24;
    this.shakeIntensity = 6;

    const portalH = this.level.flightConfig?.ceilingHeightPx
      ? this.level.flightConfig.ceilingHeightPx - 8
      : 280;
    const zone = this.getCurrentZone(this.level.lengthPx);
    this.particles.emitPortalFirework(
      this.level.lengthPx,
      portalH * 0.48,
      zone.accent,
      zone.accentSecondary,
      false,
    );
    this.updateHud();
  }

  private stepFinishAnimation(dt: number): void {
    this.finishTimer += dt;
    const totalDur = this.getFinishAnimSeconds();
    const t = Math.min(1, this.finishTimer / totalDur);
    const isBlackHoleFinale = this.level.worldTheme === 'rift-velocity';

    // Level 11: 8.0-second Black Hole Escape Finale (pulling us in -> overdrive fight -> breach portal -> portal closes behind us)
    if (isBlackHoleFinale) {
      const centerX = this.level.lengthPx;
      const desiredCamX = centerX - this.renderer.viewportWidth * 0.5;
      this.cameraX += (desiredCamX - this.cameraX) * Math.min(1, dt * 5.2);
      this.cameraYOffset += (0 - this.cameraYOffset) * Math.min(1, dt * 6);

      // Visceral gravitational struggle rumble during Act 1-2 (0..5.2s)
      if (t < 0.65) {
        this.shakeTimer = 0.08;
        this.shakeIntensity = t < 0.31 ? 3 + (t / 0.31) * 5 : 5 + ((t - 0.31) / 0.34) * 6;
      }

      // Act 3 breach flash (t = 0.65 / 5.2s)
      if (!this.finishSupernovaFired && t >= 0.65) {
        this.finishSupernovaFired = true;
        this.shakeTimer = 0.45;
        this.shakeIntensity = 11;
        this.particles.emitPortalFirework(centerX, 175, '#00f5d4', '#ffbe0b', true);
      }

      // Act 4 portal seal-shut harmonic pulse (t = 0.85 / 6.8s)
      if (!this.finishFinaleFired && t >= 0.85) {
        this.finishFinaleFired = true;
        this.shakeTimer = 0.25;
        this.shakeIntensity = 5;
        this.particles.emitPortalFirework(centerX, 175, '#00f5a0', '#38e8ff', false);
      }

      this.audio.updateVisualPulse(dt, this.finishTimer, false);
      if (t >= 1) {
        this.showVictoryModal();
      }
      return;
    }

    const portalH = this.level.flightConfig?.ceilingHeightPx
      ? this.level.flightConfig.ceilingHeightPx - 8
      : 280;
    const centerX = this.level.lengthPx;
    const centerY = portalH * 0.48 - PLAYER_SIZE * 0.5;
    const coreY = portalH * 0.48;
    const zone = this.getCurrentZone(centerX);

    // Act 1 -> Act 2: Dramatic accelerating spiral orbit around the Finish Portal core, then implosion!
    const pull = easeInOutQuad(Math.min(1, t / 0.66));
    const orbitEnvelope = Math.sin(Math.min(1, t / 0.68) * Math.PI * 0.96);
    const orbitRadius = (1 - pull * 0.88) * 124 * orbitEnvelope;
    const orbitAngle = t * Math.PI * 7.4;
    const baseX = this.finishStartX + (centerX - PLAYER_SIZE * 0.5 - this.finishStartX) * pull;
    const baseY = this.finishStartY + (centerY - this.finishStartY) * pull;

    this.player.x = baseX + Math.cos(orbitAngle) * orbitRadius;
    this.player.y = Math.max(8, baseY + Math.sin(orbitAngle) * orbitRadius * 0.88);
    this.player.rotation += dt * (11 + t * 38);

    // Leave a dense neon spiral afterimage trail during Acts 1-2
    this.trailTimer += dt;
    if (this.trailTimer >= 0.014 && t < 0.68) {
      this.trailTimer = 0;
      this.player.trail.push({ x: this.player.x, y: this.player.y, alpha: 1 });
      if (this.player.trail.length > 26) this.player.trail.shift();
    }

    // Inward hyperspace vortex sparks streaming into the portal core during Act 1
    this.finishStreamTimer += dt;
    if (this.finishStreamTimer >= 0.022 && t < 0.64) {
      this.finishStreamTimer = 0;
      this.particles.emitPortalStream(centerX, coreY, zone.accent, zone.accentSecondary);
      this.particles.emitPortalStream(centerX, coreY, '#00f5a0', '#ffbe0b');
    }

    // Smoothly centre camera on the Finish Portal so the whole celebration frames cinematically
    const desiredCamX = centerX - this.renderer.viewportWidth * 0.5;
    this.cameraX += (desiredCamX - this.cameraX) * Math.min(1, dt * 4.8);
    this.cameraYOffset += (0 - this.cameraYOffset) * Math.min(1, dt * 6);

    // Periodic cyber-fireworks around the portal during Act 1 & Act 3
    this.finishFireworkTimer += dt;
    if (this.finishFireworkTimer >= 0.22 && (t < 0.58 || (t > 0.78 && t < 0.96))) {
      this.finishFireworkTimer = 0;
      const spreadX = t > 0.72 ? 260 : 170;
      const fx = centerX + (Math.random() - 0.5) * spreadX * 2;
      const fy = coreY + (Math.random() - 0.5) * 180;
      this.particles.emitPortalFirework(fx, fy, zone.accent, zone.accentSecondary, false);
    }

    // Act 2 climax: SUPERNOVA DETONATION right as the spinning cube warps into the singularity!
    if (!this.finishSupernovaFired && t >= 0.66) {
      this.finishSupernovaFired = true;
      this.shakeTimer = 0.42;
      this.shakeIntensity = 12;
      this.particles.emitPortalFirework(centerX, coreY, zone.accent, zone.accentSecondary, true);
    }

    // Act 3 twin side-cannon finale fireworks framing the WARP COMPLETE crest!
    if (!this.finishFinaleFired && t >= 0.76) {
      this.finishFinaleFired = true;
      this.particles.emitPortalFirework(centerX - 190, coreY + 45, '#ffbe0b', zone.accent, false);
      this.particles.emitPortalFirework(centerX + 190, coreY + 45, '#00f5a0', zone.accentSecondary, false);
    }

    this.audio.updateVisualPulse(dt, this.finishTimer, false);

    if (t >= 1) {
      this.showVictoryModal();
    }
  }

  private showVictoryModal(): void {
    this.screen = 'victory';
    this.finishTimer = 0;
    const next = getNextLevel(this.level.id);

    this.hudEl.classList.add('hidden');
    this.hideToast();

    this.victoryLevelTitleEl.textContent = this.level.name;
    this.victoryLivesEl.textContent = `${this.lives} / ${this.level.maxLives}`;
    this.victoryTimeEl.textContent = formatTime(this.level.durationSeconds);
    this.victoryNextBtn.classList.toggle('hidden', !next);
    this.victoryScreenEl.classList.remove('hidden');
  }

  private recordBestProgress(): void {
    const pct = Math.floor(Math.max(0, Math.min(1, this.player.x / this.level.lengthPx)) * 100);
    const prev = this.save.bestProgress[this.level.id] ?? 0;
    if (pct > prev) {
      this.save.bestProgress[this.level.id] = pct;
      persistSaveData(this.save);
    }
  }

  private showToast(
    title: string,
    sub: string,
    tone: 'info' | 'checkpoint' | 'danger' = 'info',
    duration = 1.9,
  ): void {
    this.currentToastTitle = title;
    this.currentToastSub = sub;
    this.toastTimer = duration;
    this.toastTitleEl.textContent = title;
    this.toastSubEl.textContent = sub;
    this.toastEl.classList.remove('hidden', 'toast-checkpoint', 'toast-danger');
    if (tone === 'checkpoint') this.toastEl.classList.add('toast-checkpoint');
    if (tone === 'danger') this.toastEl.classList.add('toast-danger');
  }

  private hideToast(): void {
    this.toastTimer = 0;
    this.currentToastTitle = '';
    this.currentToastSub = '';
    this.toastEl.classList.add('hidden');
  }

  private getPlayerLeadOffset(): number {
    return Math.round(Math.min(280, this.renderer.viewportWidth * 0.24));
  }

  private getCurrentZone(worldX: number): ZoneTheme {
    let active = this.level.zones[0];
    for (const z of this.level.zones) {
      if (worldX >= z.startX) active = z;
    }
    return active;
  }

  // ==================== SIMULATION STEP ====================

  private stepSimulation(dt: number): void {
    this.elapsedTime += dt;

    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) {
        this.hideToast();
      }
    }

    if (this.shakeTimer > 0) {
      this.shakeTimer = Math.max(0, this.shakeTimer - dt);
    }
    if (this.fuelRefillFlashTimer > 0) {
      this.fuelRefillFlashTimer = Math.max(0, this.fuelRefillFlashTimer - dt);
    }
    if (this.boostSurgeTimer > 0) {
      this.boostSurgeTimer = Math.max(0, this.boostSurgeTimer - dt);
    }
    if (this.spiderBeams.length > 0) {
      for (let i = this.spiderBeams.length - 1; i >= 0; i--) {
        this.spiderBeams[i].life -= dt;
        if (this.spiderBeams[i].life <= 0) this.spiderBeams.splice(i, 1);
      }
    }

    // Idle cyber animation behind welcome / victory screens
    if (this.screen === 'welcome' || this.screen === 'victory') {
      this.cameraX += 110 * dt;
      this.audio.updateVisualPulse(dt, this.elapsedTime, false);
      this.particles.update(dt);
      return;
    }

    if (this.screen === 'paused') {
      return;
    }

    // 5-second Level 10 supernova -> black hole opening video before flight engages
    if (this.screen === 'intro') {
      this.introTimer += dt;
      const spawnY = this.getFlightConfig().spawnY;
      this.player.y = spawnY + Math.sin(this.introTimer * 3.5) * 5;
      this.particles.update(dt);
      if (this.introTimer >= SUPERNOVA_INTRO_SECONDS) {
        this.finishIntroAndStartPlaying();
      }
      return;
    }

    this.particles.update(dt);

    // Respawning flow: brief impact shatter -> fast scroll-back rewind (max 4s) -> 1s checkpoint hold -> resume
    if (this.screen === 'respawning') {
      this.audio.updateVisualPulse(dt, this.player.x / this.level.speed, false);
      this.stepRewind(dt);
      return;
    }

    // Celebratory spinning portal-warp animation at level completion
    if (this.screen === 'finishing') {
      this.stepFinishAnimation(dt);
      return;
    }

    // Active Gameplay ('playing') — supports multi-paradigm levels via modeSegments
    const activeMode = this.getActiveModeAtX(this.player.x);
    if (activeMode === 'spider') {
      this.stepSpiderGameplay(dt);
      return;
    }
    if (activeMode === 'flight') {
      this.stepFlightGameplay(dt);
      return;
    }
    if (activeMode === 'climb') {
      this.stepClimbGameplay(dt);
      return;
    }

    const p = this.player;
    const prevX = p.x;
    const prevY = p.y;
    const wasGrounded = p.grounded;

    // 1. Timers
    if (p.grounded) {
      p.coyoteTimer = COYOTE_TIME;
    } else {
      p.coyoteTimer = Math.max(0, p.coyoteTimer - dt);
    }
    if (p.jumpBufferTimer > 0) {
      p.jumpBufferTimer = Math.max(0, p.jumpBufferTimer - dt);
    }
    if (p.squash > 0) {
      p.squash = Math.max(0, p.squash - dt * 5.5);
    }
    if (p.respawnFlash > 0) {
      p.respawnFlash = Math.max(0, p.respawnFlash - dt * 2.4);
    }

    const gDir = p.gravityDirection;

    // 2. Jump trigger (auto-jump when held, or buffered tap; suppressed while still holding a Black Slam Orb press!)
    if (!this.jumpHeld) {
      this.slamHoldSuppress = false;
    }
    const wantsJump = (this.jumpHeld && !this.slamHoldSuppress) || this.jumpJustPressed || p.jumpBufferTimer > 0;
    if (wantsJump && p.coyoteTimer > 0) {
      p.vy = gDir * JUMP_VY;
      p.grounded = false;
      p.coyoteTimer = 0;
      p.jumpBufferTimer = 0;
      p.squash = 0;
      this.slamHoldSuppress = false;
      this.orbConsumedOnPress = true; // don't also consume an overlapping orb on the same jump press
      this.audio.playJump();
      const zone = this.getCurrentZone(p.x);
      this.particles.emitJumpBurst(p.x + p.size * 0.5, gDir === 1 ? p.y : p.y + p.size, zone.accent);
    }

    // 3. Integrate motion
    p.x += this.level.speed * this.speedMultiplier * dt;

    // 3a. Runner-mode Upside-Down Gravity Boundary portals (Level 12+)
    if (this.level.gravityBoundaries && this.level.gravityBoundaries.length > 0 && this.level.invertedCeilingPx) {
      for (const b of this.level.gravityBoundaries) {
        if (prevX < b.flipX && p.x >= b.flipX && p.gravityDirection !== b.toGravityDirection) {
          p.gravityDirection = b.toGravityDirection;
          p.vy *= 0.25;
          p.grounded = false;
          p.flipFlash = 1;
          this.audio.playGravityFlip(b.toGravityDirection);
          this.particles.emitPolarityFlip(p.x + p.size * 0.5, p.y + p.size * 0.5, b.toGravityDirection);
          this.showToast(
            b.toGravityDirection === -1 ? 'UPSIDE-DOWN GRAVITY' : 'NORMAL GRAVITY RESTORED',
            b.toGravityDirection === -1 ? 'Gravity inverted — run on the ceiling!' : 'Returning to ground track',
            'checkpoint',
            1.8,
          );
        }
      }
    }

    const activeGDir = p.gravityDirection;
    p.vy -= activeGDir * GRAVITY * dt;
    p.y += p.vy * dt;

    // 3b. Multi-paradigm Runner -> Flight transition lift (smooth launch into mid-air flight!)
    let enteredFlightThisStep = false;
    if (this.getActiveModeAtX(prevX) === 'runner' && this.getActiveModeAtX(p.x) === 'flight') {
      enteredFlightThisStep = true;
      this.speedMultiplier = 1.0;
      p.y = Math.max(p.y, 28);
      p.vy = Math.max(p.vy, 340);
      p.grounded = false;
      p.rotation = 0;
      p.flipSpinAngle = 0;
      p.flipSpinStart = 0;
      p.flipSpinTarget = 0;
      p.flipSpinElapsed = GRAVITY_FLIP_SPIN_SECONDS;
      p.gravityDirection = this.getExpectedGravityAtX(p.x);
      p.flipFlash = 1;
      this.audio.playGravityFlip(1);
      this.particles.emitPolarityFlip(p.x + p.size * 0.5, p.y + p.size * 0.5, 1);
      this.showToast('FLIGHT MODE ENGAGED', 'Hold Space to fire thruster', 'checkpoint', 2.0);
    }

    // Ground floor (y = 0) and Inverted Ceiling Rail (y = invertedCeilingPx) resolution
    p.grounded = false;
    if (activeGDir === -1 && this.level.invertedCeilingPx) {
      const ceilingTopY = this.level.invertedCeilingPx - p.size;
      if (p.y >= ceilingTopY) {
        p.y = ceilingTopY;
        if (p.vy > 0) p.vy = 0;
        p.grounded = true;
      } else if (p.y <= 0) {
        p.y = 0;
        if (p.vy < 0) p.vy = 0;
      }
    } else if (p.y <= 0) {
      p.y = 0;
      if (p.vy < 0) p.vy = 0;
      p.grounded = true;
    }

    // 3c. Paired Teleport Warp Portals (checked before obstacle hitboxes so entry portals in front of
    //     impassable monoliths warp the player cleanly past the barrier!)
    if (this.level.warpPortals && this.level.warpPortals.length > 0) {
      for (const wp of this.level.warpPortals) {
        if (wp.triggered) continue;
        if (
          this.aabbOverlap(
            p.x,
            p.y,
            p.x + p.size,
            p.y + p.size,
            wp.entryX - 24,
            wp.entryY - 8,
            wp.entryX + 24,
            wp.entryY + wp.entryH + 8,
          )
        ) {
          wp.triggered = true;
          const col = wp.color ?? '#00f0ff';
          this.particles.emitShockwave(wp.entryX, wp.entryY + wp.entryH * 0.5, col, 48);
          p.x = wp.exitX + 12;
          p.y = wp.exitY;
          if (wp.exitVy !== undefined) {
            p.vy = wp.exitVy;
            p.grounded = false;
          } else {
            p.vy = Math.max(p.vy, 0);
            p.grounded = wp.exitY <= 1;
          }
          p.trail = [];
          this.cameraX = p.x - this.getPlayerLeadOffset();
          this.shakeTimer = 0.14;
          this.shakeIntensity = 4;
          this.audio.playTeleportPortal();
          this.particles.emitShockwave(wp.exitX + 20, wp.exitY + 24, col, 52);
          break;
        }
      }
    }

    // 4. Obstacle collision & interaction pass
    const crashed = this.resolveObstacles(prevY);
    if (crashed) {
      this.jumpJustPressed = false;
      return;
    }

    // 5. Landing feedback & cube rotation
    if (p.grounded) {
      if (!wasGrounded) {
        p.squash = 0.75;
      }
      // Snap cleanly to nearest 90-degree angle when grounded
      const quarter = Math.PI / 2;
      const targetAngle = Math.round(p.rotation / quarter) * quarter;
      const diff = targetAngle - p.rotation;
      p.rotation += diff * Math.min(1, dt * 26);
      if (Math.abs(diff) < 0.02) p.rotation = targetAngle;
    } else {
      p.rotation += p.gravityDirection * ROTATION_SPEED * dt;
    }

    // 6. Trail & sparks
    this.trailTimer += dt;
    if (this.trailTimer >= 0.022) {
      this.trailTimer = 0;
      p.trail.push({ x: p.x, y: p.y, alpha: 1 });
      if (p.trail.length > 14) p.trail.shift();
      if (p.grounded) {
        const zone = this.getCurrentZone(p.x);
        this.particles.emitTrailSpark(p.x + 4, p.y + 2, zone.accent);
      }
    }

    // 7. Camera follow (horizontal lock + smooth vertical follow for high skybridges & orb ladders)
    this.cameraX = p.x - this.getPlayerLeadOffset();
    const desiredCamY = this.level.invertedCeilingPx ? 0 : p.y > 140 ? (p.y - 140) * 0.82 : 0;
    this.cameraYOffset += (desiredCamY - this.cameraYOffset) * Math.min(1, dt * 8);

    // 7b. Chasing Black Hole Escape Speed Boosts (Level 11: 4 boosts placed, need at least 3 to outrun singularity!)
    if (this.hasBlackHoleChase()) {
      const cfg = this.level.blackHoleChaseConfig!;
      const dx = Math.max(0, p.x - prevX);
      if (dx > 0 && this.level.lengthPx > 0) {
        this.blackHoleLead = Math.max(0, this.blackHoleLead - (dx / this.level.lengthPx) * cfg.totalCreep);
      }

      const boosts = this.level.speedBoosts!;
      const pCx = p.x + p.size * 0.5;
      const pCy = p.y + p.size * 0.5;
      for (const sb of boosts) {
        if (sb.collected) continue;
        const dist = Math.hypot(pCx - sb.x, pCy - sb.y);
        if (dist <= 44) {
          sb.collected = true;
          this.blackHoleLead = Math.min(1.0, this.blackHoleLead + cfg.boostRefill);
          if (this.blackHoleLead >= 0.28) this.lowLeadWarned = false;
          this.boostSurgeTimer = 1.25;
          this.fuelRefillFlashTimer = 0.35;
          const got = this.getCollectedBoostCount();
          const total = boosts.length;
          this.audio.playSpeedBoost(got, cfg.requiredBoosts);
          this.particles.emitPortalFirework(sb.x, sb.y, '#00f5a0', '#00f0ff', false);
          this.particles.emitShockwave(sb.x, sb.y, '#00f0ff', 58);
          this.showToast(
            `SPEED BOOST ${got}/${total}`,
            got >= cfg.requiredBoosts
              ? 'Black hole pushed back · Escape velocity locked!'
              : `Black hole pushed back · Collect ${cfg.requiredBoosts}/${total} to escape`,
            'checkpoint',
            1.7,
          );
        }
      }

      if (this.blackHoleLead > 0 && this.blackHoleLead <= 0.22 && !this.lowLeadWarned) {
        this.lowLeadWarned = true;
        this.audio.playLowFuelWarning();
      } else if (this.blackHoleLead >= 0.28) {
        this.lowLeadWarned = false;
      }

      if (this.blackHoleLead <= 0 && p.x < this.level.lengthPx) {
        this.blackHoleLead = 0;
        this.handleObstacleHit('blackhole');
        this.jumpJustPressed = false;
        return;
      }
    }

    // 8. Checkpoints check (crossing window prevents checkpoints behind DBG from re-triggering on spawn;
    //    debug checkpoint always keeps respawn priority when placed)
    const hasDebugCp = this.getDebugCheckpointIndex() >= 0;
    for (const cp of this.level.checkpoints) {
      if (!cp.activated && !cp.isDebug && p.x >= cp.x && p.x <= cp.x + 120) {
        cp.activated = true;
        cp.savedFuel = this.hasFuelSystem() ? this.fuel : undefined;
        cp.savedBlackHoleLead = this.hasBlackHoleChase() ? this.blackHoleLead : undefined;
        cp.savedSpeedMultiplier = this.speedMultiplier;
        if (!hasDebugCp) {
          this.activeCheckpointIndex = cp.index;
        }
        this.recordBestProgress();
        this.audio.playCheckpoint();
        this.particles.emitCheckpointBurst(cp.x, 0);
        if (enteredFlightThisStep) {
          this.showToast(`CHECKPOINT ${cp.index + 1} · FLIGHT MODE`, 'Hold Space to fire thruster', 'checkpoint', 2.2);
        } else {
          this.showToast(`CHECKPOINT ${cp.index + 1} REACHED`, `Entering ${cp.zoneName}`, 'checkpoint', 2.0);
        }
      }
    }

    // 9. Beat pulse & HUD update
    this.audio.updateVisualPulse(dt, p.x / this.level.speed, true);
    this.updateHud();

    // 10. Finish Portal check
    if (p.x >= this.level.lengthPx) {
      this.completeLevel();
    }

    this.jumpJustPressed = false;
  }

  /**
   * Cyber Spider gameplay loop (Level 13 Act I):
   * Every fresh click / Space / tap instantly teleports the spider vertically straight to the
   * opposite wall (floor <-> ceiling rail, or onto the top/underside of any solid platform in
   * the vertical raycast path), flipping gravity & firing a neon vertical teleport beam!
   */
  private stepSpiderGameplay(dt: number): void {
    const p = this.player;
    const prevX = p.x;
    const prevY = p.y;
    const ceilingY = this.level.invertedCeilingPx ?? this.getFlightConfig().ceilingHeightPx;
    const maxY = ceilingY - p.size;

    if (p.grounded) {
      p.coyoteTimer = 0.085;
    } else {
      p.coyoteTimer = Math.max(0, p.coyoteTimer - dt);
    }
    if (this.jumpJustPressed) {
      p.jumpBufferTimer = 0.085;
    } else {
      p.jumpBufferTimer = Math.max(0, p.jumpBufferTimer - dt);
    }
    if (p.squash > 0) p.squash = Math.max(0, p.squash - dt * 6);
    if (p.respawnFlash > 0) p.respawnFlash = Math.max(0, p.respawnFlash - dt * 2.4);
    if (p.flipFlash > 0) p.flipFlash = Math.max(0, p.flipFlash - dt * 4.5);

    // 1. Instant vertical teleport to opposite wall on click / Space / tap!
    if (p.jumpBufferTimer > 0 && p.coyoteTimer > 0) {
      p.jumpBufferTimer = 0;
      const newGDir: 1 | -1 = p.gravityDirection === 1 ? -1 : 1;
      const oldCenterY = p.y + p.size * 0.5;
      const pL = p.x + 5;
      const pR = p.x + p.size - 5;
      let destY = newGDir === -1 ? maxY : 0;

      // Vertical raycast across solid blocks directly above/below the spider
      for (const obs of this.level.obstacles) {
        if (obs.type !== 'block' || obs.flightMotion) continue;
        if (obs.x + obs.w <= pL || obs.x >= pR) continue;
        if (newGDir === -1) {
          // Teleporting UP: land cleanly on the lowest block underside above us
          if (obs.y >= p.y + p.size - 4) {
            destY = Math.min(destY, obs.y - p.size);
          }
        } else {
          // Teleporting DOWN: land cleanly on the highest block top below us
          const bTop = obs.y + obs.h;
          if (bTop <= p.y + 4) {
            destY = Math.max(destY, bTop);
          }
        }
      }

      p.gravityDirection = newGDir;
      p.y = Math.max(0, Math.min(maxY, destY));
      p.vy = 0;
      p.grounded = true;
      p.coyoteTimer = 0;
      p.squash = 0.7;
      p.flipFlash = 1;
      p.rotation = newGDir === -1 ? Math.PI : 0;

      const beamCol = newGDir === -1 ? '#ff2d78' : '#00f5d4';
      const beamX = p.x + p.size * 0.5;
      this.spiderBeams.push({
        x: beamX,
        y1: oldCenterY,
        y2: p.y + p.size * 0.5,
        life: 0.28,
        maxLife: 0.28,
        color: beamCol,
      });
      this.audio.playSpiderTeleport(newGDir);
      this.particles.emitShockwave(beamX, oldCenterY, beamCol, 34);
      this.particles.emitShockwave(beamX, p.y + p.size * 0.5, beamCol, 42);
    }

    // 2. Integrate horizontal motion & gravity when walking off a mid-air spider deck
    p.x += this.level.speed * dt;
    p.vy -= p.gravityDirection * GRAVITY * dt;
    p.y += p.vy * dt;

    // 2b. Spider -> Flight mode transition (e.g. Level 13 Act I -> Act II Phase Rift)
    let enteredFlightThisStep = false;
    if (this.getActiveModeAtX(prevX) === 'spider' && this.getActiveModeAtX(p.x) === 'flight') {
      enteredFlightThisStep = true;
      p.y = Math.max(120, Math.min(maxY - 100, p.y));
      p.vy = 80;
      p.grounded = false;
      p.gravityDirection = 1;
      p.rotation = 0;
      p.flipSpinAngle = 0;
      p.flipSpinStart = 0;
      p.flipSpinTarget = 0;
      p.flipSpinElapsed = GRAVITY_FLIP_SPIN_SECONDS;
      p.flipFlash = 1;
      this.audio.playGravityFlip(1);
      this.particles.emitPolarityFlip(p.x + p.size * 0.5, p.y + p.size * 0.5, 1);
      const nextCtrl = this.getFlightControlModeAtX(p.x);
      this.showToast(
        nextCtrl === 'gravity-flip' ? 'PHASE RIFT ENGAGED' : 'FLIGHT MODE ENGAGED',
        nextCtrl === 'gravity-flip' ? 'Tap Space / Click to flip gravity!' : 'Hold Space to fire thruster',
        'checkpoint',
        2.1,
      );
    }

    // 3. Floor & ceiling rail clamping
    p.grounded = false;
    if (p.gravityDirection === -1) {
      if (p.y >= maxY) {
        p.y = maxY;
        if (p.vy > 0) p.vy = 0;
        p.grounded = true;
      } else if (p.y <= 0) {
        p.y = 0;
        if (p.vy < 0) p.vy = 0;
      }
    } else {
      if (p.y <= 0) {
        p.y = 0;
        if (p.vy < 0) p.vy = 0;
        p.grounded = true;
      } else if (p.y >= maxY) {
        p.y = maxY;
        if (p.vy > 0) p.vy = 0;
      }
    }

    // 4. Resolve obstacles (spikes, ceiling spikes, solid platforms)
    const hit = this.resolveObstacles(prevY);
    if (hit) {
      this.jumpJustPressed = false;
      return;
    }

    // 5. Trail sparks & orientation
    p.rotation = p.gravityDirection === -1 ? Math.PI : 0;
    this.trailTimer += dt;
    if (this.trailTimer >= 0.022) {
      this.trailTimer = 0;
      p.trail.push({ x: p.x, y: p.y, alpha: 1 });
      if (p.trail.length > 12) p.trail.shift();
      if (p.grounded) {
        const zone = this.getCurrentZone(p.x);
        this.particles.emitTrailSpark(p.x + 6, p.gravityDirection === 1 ? p.y + 2 : p.y + p.size - 2, zone.accent);
      }
    }

    // 6. Camera follow (fixed framing so floor & ceiling rails stay crisp)
    this.cameraX = p.x - this.getPlayerLeadOffset();
    this.cameraYOffset += (0 - this.cameraYOffset) * Math.min(1, dt * 8);

    // 7. Checkpoints check
    const hasDebugCp = this.getDebugCheckpointIndex() >= 0;
    for (const cp of this.level.checkpoints) {
      if (!cp.activated && !cp.isDebug && p.x >= cp.x && p.x <= cp.x + 120) {
        cp.activated = true;
        cp.savedFuel = this.hasFuelSystem() ? this.fuel : undefined;
        if (!hasDebugCp) {
          this.activeCheckpointIndex = cp.index;
        }
        this.recordBestProgress();
        this.audio.playCheckpoint();
        this.particles.emitCheckpointBurst(cp.x, 0);
        if (!enteredFlightThisStep) {
          this.showToast(`CHECKPOINT ${cp.index + 1} REACHED`, `Entering ${cp.zoneName}`, 'checkpoint', 2.0);
        }
      }
    }

    this.audio.updateVisualPulse(dt, p.x / this.level.speed, true);
    this.updateHud();

    if (p.x >= this.level.lengthPx) {
      this.completeLevel();
    }

    this.jumpJustPressed = false;
  }

  /**
   * Cyber flight loop (reusable across levels via level.flightConfig).
   * - 'hold-thrust' (Levels 2–3): holding Space fires the booster jet against gravity.
   * - 'gravity-flip' (Level 4): each press of Space inverts gravity polarity (down <-> up).
   * When flightConfig.lethalBounds is true, touching the ground or ceiling counts as a crash.
   */
  private stepFlightGameplay(dt: number): void {
    const p = this.player;
    const prevX = p.x;
    const prevY = p.y;
    const cfg = this.getFlightConfig();
    const ceilingTopY = cfg.ceilingHeightPx - p.size;
    const isFlipMode = this.getFlightControlModeAtX(p.x) === 'gravity-flip';
    const hasGravityBoundaries = Boolean(this.level.gravityBoundaries?.length);
    const hasInversionPortals = Boolean(this.level.warpPortals?.some((wp) => wp.exitGravityDirection !== undefined));
    const usesSpinOrientation = isFlipMode || hasGravityBoundaries || hasInversionPortals;

    if (p.respawnFlash > 0) {
      p.respawnFlash = Math.max(0, p.respawnFlash - dt * 2.4);
    }
    if (p.flipFlash > 0) {
      p.flipFlash = Math.max(0, p.flipFlash - dt * 4.5);
    }

    // 1. Vertical control: tap-to-flip gravity (Level 4) OR hold-to-thrust booster (Levels 2–3, 5, 7, 10)
    //    Supports variable-gravity sectors (gravityZones) & EMP booster-offline canyons (noBoosterZones).
    const activeGravZone = this.getActiveGravityZoneAtX(p.x);
    const effGravity = cfg.gravity * (activeGravZone?.gravityScale ?? 1);
    const effThrust = cfg.thrustAccel * (activeGravZone?.thrustScale ?? 1);
    const empBlocked = Boolean(this.getActiveNoBoosterZoneAtX(p.x));

    let thrusting = false;
    if (isFlipMode) {
      if (this.jumpJustPressed) {
        p.gravityDirection = p.gravityDirection === 1 ? -1 : 1;
        // Responsive turnaround braking when reversing against existing vertical momentum
        const brake = cfg.flipBrakeFactor ?? 0.55;
        if ((p.gravityDirection === 1 && p.vy > 0) || (p.gravityDirection === -1 && p.vy < 0)) {
          p.vy *= brake;
        }
        p.flipFlash = 1;
        // Spin 540 degrees (1.5 turns) over 250 ms so the cube physically rotates upright <-> upside-down
        p.flipSpinStart = p.flipSpinAngle;
        const approxTarget = p.flipSpinAngle + GRAVITY_FLIP_SPIN_RAD;
        const parityOffset = p.gravityDirection === -1 ? Math.PI : 0;
        const fullTurns = Math.round((approxTarget - parityOffset) / (Math.PI * 2));
        p.flipSpinTarget = parityOffset + fullTurns * Math.PI * 2;
        p.flipSpinElapsed = 0;

        this.audio.playGravityFlip(p.gravityDirection);
        this.particles.emitPolarityFlip(p.x + p.size * 0.5, p.y + p.size * 0.5, p.gravityDirection);
      }
      p.thrusterActive = false;
      p.thrusterPower = 0;
      p.vy -= p.gravityDirection * effGravity * dt;
      p.vy = Math.max(cfg.maxVyDown, Math.min(cfg.maxVyUp, p.vy));
      this.audio.setThrusterActive(false);
    } else {
      const gDir: 1 | -1 =
        hasGravityBoundaries || hasInversionPortals ? p.gravityDirection : (cfg.gravityDirection ?? 1);
      p.gravityDirection = gDir;
      if (empBlocked && this.jumpJustPressed) {
        this.audio.playEmpBuzz();
      }
      thrusting = this.jumpHeld && !empBlocked;
      p.thrusterActive = thrusting;
      if (thrusting) {
        p.thrusterPower = Math.min(1, p.thrusterPower + dt * 16);
        p.vy += gDir * (effThrust - effGravity) * dt;
      } else {
        p.thrusterPower = Math.max(0, p.thrusterPower - dt * 12);
        p.vy -= gDir * effGravity * dt;
      }
      p.vy = Math.max(cfg.maxVyDown, Math.min(cfg.maxVyUp, p.vy));
      this.audio.setThrusterActive(thrusting);
    }

    // 2. Integrate horizontal & vertical flight position
    p.x += this.level.speed * dt;
    p.y += p.vy * dt;

    // 2a. Flight sub-mode switch (e.g. Level 13 Act II tap-to-flip -> Act III hold-to-thrust Flappy Bird!)
    if (this.getFlightControlModeAtX(prevX) !== this.getFlightControlModeAtX(p.x)) {
      const nextCtrl = this.getFlightControlModeAtX(p.x);
      p.gravityDirection = 1;
      p.vy *= 0.3;
      p.flipSpinAngle = 0;
      p.flipSpinStart = 0;
      p.flipSpinTarget = 0;
      p.flipSpinElapsed = GRAVITY_FLIP_SPIN_SECONDS;
      p.flipFlash = 1;
      this.audio.playGravityFlip(1);
      this.particles.emitPolarityFlip(p.x + p.size * 0.5, p.y + p.size * 0.5, 1);
      this.showToast(
        nextCtrl === 'hold-thrust' ? 'FLAPPY WARP · HOLD SPACE' : 'PHASE RIFT · TAP TO FLIP',
        nextCtrl === 'hold-thrust' ? 'Teleport portals invert gravity!' : 'Tap Space / Click to flip gravity!',
        'checkpoint',
        2.1,
      );
    }

    // 2a-ii. Paired Flight Teleport Portals (with optional gravity inversion right at the teleport point!)
    if (this.level.warpPortals && this.level.warpPortals.length > 0) {
      for (const wp of this.level.warpPortals) {
        if (wp.triggered) continue;
        if (
          this.aabbOverlap(
            p.x,
            p.y,
            p.x + p.size,
            p.y + p.size,
            wp.entryX - 28,
            wp.entryY - 12,
            wp.entryX + 28,
            wp.entryY + wp.entryH + 12,
          )
        ) {
          wp.triggered = true;
          const col = wp.color ?? '#00f0ff';
          this.particles.emitShockwave(wp.entryX, wp.entryY + wp.entryH * 0.5, col, 52);
          p.x = wp.exitX + 14;
          p.y = Math.max(24, Math.min(ceilingTopY - 24, wp.exitY));
          p.vy = wp.exitVy !== undefined ? wp.exitVy : p.vy * 0.2;
          p.trail = [];
          this.audio.playTeleportPortal();
          this.particles.emitShockwave(p.x + p.size * 0.5, p.y + p.size * 0.5, col, 56);
          if (wp.exitGravityDirection !== undefined) {
            p.gravityDirection = wp.exitGravityDirection;
            p.flipFlash = 1;
            p.flipSpinStart = p.flipSpinAngle;
            const approxTarget = p.flipSpinAngle + GRAVITY_FLIP_SPIN_RAD;
            const parityOffset = p.gravityDirection === -1 ? Math.PI : 0;
            const fullTurns = Math.round((approxTarget - parityOffset) / (Math.PI * 2));
            p.flipSpinTarget = parityOffset + fullTurns * Math.PI * 2;
            p.flipSpinElapsed = 0;
            this.audio.playGravityFlip(p.gravityDirection);
            this.particles.emitPolarityFlip(p.x + p.size * 0.5, p.y + p.size * 0.5, p.gravityDirection);
            this.showToast(
              p.gravityDirection === -1 ? 'WARP INVERTED!' : 'WARP NORMALIZED!',
              p.gravityDirection === -1 ? 'Gravity pulls UP — hold Space to push down' : 'Normal gravity restored',
              'info',
              1.4,
            );
          }
          break;
        }
      }
    }

    // 2b. Timed gravity-flip boundary midpoints (flips gravity immediately halfway through each 2s boundary)
    let boundaryFlippedTo: (1 | -1) | null = null;
    if (this.level.gravityBoundaries) {
      for (const b of this.level.gravityBoundaries) {
        if (prevX < b.flipX && p.x >= b.flipX && p.gravityDirection !== b.toGravityDirection) {
          p.gravityDirection = b.toGravityDirection;
          p.vy *= cfg.flipBrakeFactor ?? 0.45;
          p.flipFlash = 1;
          p.flipSpinStart = p.flipSpinAngle;
          const approxTarget = p.flipSpinAngle + GRAVITY_FLIP_SPIN_RAD;
          const parityOffset = p.gravityDirection === -1 ? Math.PI : 0;
          const fullTurns = Math.round((approxTarget - parityOffset) / (Math.PI * 2));
          p.flipSpinTarget = parityOffset + fullTurns * Math.PI * 2;
          p.flipSpinElapsed = 0;

          this.audio.playGravityFlip(p.gravityDirection);
          this.particles.emitPolarityFlip(p.x + p.size * 0.5, p.y + p.size * 0.5, p.gravityDirection);
          boundaryFlippedTo = b.toGravityDirection;
        }
      }
    }

    // Floor & ceiling bounds resolution (lethal obstacles when cfg.lethalBounds is true & past launch grace)
    p.grounded = false;
    const modeSeg = this.getActiveModeSegmentAtX(p.x);
    const lethalBoundsActive =
      cfg.lethalBounds && (!modeSeg?.lethalBoundsStartX || p.x >= modeSeg.lethalBoundsStartX);
    if (lethalBoundsActive) {
      if (p.y <= 2) {
        p.y = 0;
        this.handleObstacleHit();
        this.jumpJustPressed = false;
        return;
      }
      if (p.y >= ceilingTopY - 2) {
        p.y = ceilingTopY;
        this.handleObstacleHit();
        this.jumpJustPressed = false;
        return;
      }
    } else {
      if (p.y <= 0) {
        p.y = 0;
        if (p.vy < 0) p.vy = 0;
        p.grounded = true;
      } else if (p.y >= ceilingTopY) {
        p.y = ceilingTopY;
        if (p.vy > 0) p.vy = 0;
      }
    }

    // 3. Static obstacle collision check
    const crashed = this.resolveObstacles(prevY);
    if (crashed) {
      this.jumpJustPressed = false;
      return;
    }

    // 4. Responsive flight pitch tilt (+ 540-deg / 250ms spin on gravity flips in Level 4 & Level 5!)
    const targetTilt = Math.max(-0.42, Math.min(0.42, -Math.atan2(p.vy, this.level.speed) * 0.85));
    if (usesSpinOrientation) {
      if (p.flipSpinElapsed < GRAVITY_FLIP_SPIN_SECONDS) {
        p.flipSpinElapsed = Math.min(GRAVITY_FLIP_SPIN_SECONDS, p.flipSpinElapsed + dt);
        const rawT = p.flipSpinElapsed / GRAVITY_FLIP_SPIN_SECONDS;
        const eased = 1 - Math.pow(1 - rawT, 3); // snappy easeOutCubic whip into clean orientation
        p.flipSpinAngle = p.flipSpinStart + (p.flipSpinTarget - p.flipSpinStart) * eased;
      } else {
        p.flipSpinAngle = p.flipSpinTarget;
      }
      const desiredRot = p.flipSpinAngle + targetTilt;
      if (p.flipSpinElapsed < GRAVITY_FLIP_SPIN_SECONDS) {
        p.rotation = desiredRot;
      } else {
        p.rotation += (desiredRot - p.rotation) * Math.min(1, dt * 14);
      }
    } else {
      p.rotation += (targetTilt - p.rotation) * Math.min(1, dt * 14);
    }

    // 5. Motion trail & booster/polarity particles
    this.trailTimer += dt;
    if (this.trailTimer >= 0.022) {
      this.trailTimer = 0;
      p.trail.push({ x: p.x, y: p.y, alpha: 1 });
      if (p.trail.length > 14) p.trail.shift();
      if (isFlipMode) {
        const sparkCol = p.gravityDirection === 1 ? '#ff4fd8' : '#00f5d4';
        this.particles.emitTrailSpark(p.x + 4, p.y + p.size * 0.5, sparkCol);
      } else if (thrusting) {
        const gDir = p.gravityDirection;
        const nozzleY = gDir === -1 ? p.y + p.size + 2 : p.y - 2;
        const coolFlame =
          this.level.worldTheme === 'cryo-spire' ||
          (this.level.worldTheme === 'flux-corridor' && gDir === 1);
        this.particles.emitThrusterFlame(
          p.x + p.size * 0.5,
          nozzleY,
          gDir,
          coolFlame,
        );
      }
    }

    // 6. Rock-steady flight camera showing both floor and ceiling rails
    this.cameraX = p.x - this.getPlayerLeadOffset();
    this.cameraYOffset = 0;

    // 6b. Depleting Fuel Tank & Collectible Plasma Fuel Cells
    //     Starts at 100% full; burns steadily across flight so collecting at least 3 of the 5 cells
    //     is required to reach the Finish Portal without running dry.
    if (this.hasFuelSystem()) {
      this.fuel = Math.max(0, this.fuel - this.getFuelDrainPerSecond() * dt);

      const fuelCells = this.level.fuelCells!;
      const pcx = p.x + p.size * 0.5;
      const pcy = p.y + p.size * 0.5;
      const pickupRSq = 54 * 54;
      for (const cell of fuelCells) {
        if (cell.collected) continue;
        const dx = pcx - cell.x;
        const dy = pcy - cell.y;
        if (dx * dx + dy * dy <= pickupRSq) {
          cell.collected = true;
          const refill = this.getFuelCellRefill();
          this.fuel = Math.min(1.0, this.fuel + refill);
          if (this.fuel >= 0.28) this.lowFuelWarned = false;
          this.fuelRefillFlashTimer = 0.28;
          this.updateFuelHud();
          this.audio.playFuelPickup(this.fuel);
          this.particles.emitShockwave(cell.x, cell.y, '#00f5a0', 46);
          const pctNow = Math.round(this.fuel * 100);
          const addPct = Math.round(refill * 100);
          this.showToast(
            `FUEL +${addPct}%`,
            pctNow >= 100 ? 'Tank full · 100%' : `Tank at ${pctNow}%`,
            'checkpoint',
            1.4,
          );
        }
      }

      if (this.fuel > 0 && this.fuel <= 0.22 && !this.lowFuelWarned) {
        this.lowFuelWarned = true;
        this.audio.playLowFuelWarning();
      } else if (this.fuel >= 0.28) {
        this.lowFuelWarned = false;
      }

      if (this.fuel <= 0 && p.x < this.level.lengthPx) {
        this.updateFuelHud();
        this.handleObstacleHit('fuel');
        this.jumpJustPressed = false;
        return;
      }
    }

    // 6c. Collectible Extra-Life Star Shards (collect 3 to earn +1 Extra Life!)
    const lifeShards = this.level.lifeShards;
    if (lifeShards && lifeShards.length > 0) {
      const pcx = p.x + p.size * 0.5;
      const pcy = p.y + p.size * 0.5;
      const pickupRSq = 54 * 54;
      for (const shard of lifeShards) {
        if (shard.collected) continue;
        const dx = pcx - shard.x;
        const dy = pcy - shard.y;
        if (dx * dx + dy * dy <= pickupRSq) {
          shard.collected = true;
          const got = this.getCollectedShardCount();
          const total = lifeShards.length;
          if (got >= total && !this.extraLifeAwarded) {
            this.extraLifeAwarded = true;
            this.lives += 1;
            this.renderLifePips();
            this.audio.playExtraLife();
            this.particles.emitShockwave(shard.x, shard.y, '#ffbe0b', 68);
            this.showToast(
              'EXTRA LIFE EARNED!',
              `${total}/${total} Shards collected · ${this.lives} lives`,
              'checkpoint',
              2.2,
            );
          } else {
            this.audio.playShardPickup(got);
            this.particles.emitShockwave(shard.x, shard.y, '#ffbe0b', 46);
            this.showToast(
              `STAR SHARD ${got} / ${total}`,
              `Collect ${total - got} more for +1 extra life`,
              'info',
              1.6,
            );
          }
          this.updateFuelHud();
        }
      }
    }

    // 7. Checkpoints (supports full-height checkpoints and route-gated [minY, maxY] checkpoints;
    //    captures exact fuel level so rewinding after a crash resumes with that exact fuel)
    const pCenterY = p.y + p.size * 0.5;
    const hasDebugCp = this.getDebugCheckpointIndex() >= 0;
    let activatedCpThisStep = false;
    for (const cp of this.level.checkpoints) {
      if (cp.activated || cp.isDebug) continue;
      const isRouteGated = cp.minY !== undefined && cp.maxY !== undefined;
      const inX = p.x >= cp.x && p.x <= cp.x + 120;
      const inY = !isRouteGated || (pCenterY >= cp.minY! && pCenterY <= cp.maxY!);
      if (inX && inY) {
        cp.activated = true;
        cp.savedFuel = this.hasFuelSystem() ? this.fuel : undefined;
        activatedCpThisStep = true;
        if (!hasDebugCp) {
          this.activeCheckpointIndex = cp.index;
        }
        this.recordBestProgress();
        this.audio.playCheckpoint();
        const burstY = isRouteGated ? (cp.minY! + cp.maxY!) * 0.5 - 40 : 0;
        this.particles.emitCheckpointBurst(cp.x, burstY);
        if (boundaryFlippedTo !== null) {
          const flipText = boundaryFlippedTo === -1 ? 'GRAVITY INVERTED' : 'GRAVITY NORMAL';
          this.showToast(`CHECKPOINT ${cp.index + 1} · ${flipText}`, `Entering ${cp.zoneName}`, 'checkpoint', 2.0);
        } else {
          this.showToast(`CHECKPOINT ${cp.index + 1} EARNED`, `Entering ${cp.zoneName}`, 'checkpoint', 2.0);
        }
      }
    }
    if (boundaryFlippedTo !== null && !activatedCpThisStep) {
      this.showToast(
        boundaryFlippedTo === -1 ? 'GRAVITY INVERTED' : 'GRAVITY RESTORED',
        boundaryFlippedTo === -1 ? 'Hold Space to boost downward' : 'Hold Space to boost upward',
        'info',
        1.6,
      );
    }

    // 8. Beat pulse & HUD update
    this.audio.updateVisualPulse(dt, p.x / this.level.speed, true);
    this.updateHud();

    // 9. Finish Portal check (completes as long as fuel did not run out beforehand)
    if (p.x >= this.level.lengthPx) {
      this.completeLevel();
    }

    this.jumpJustPressed = false;
  }

  /**
   * Vertical Orbital Climb loop (Level 6+):
   * - `player.x` tracks upward climb altitude (0..lengthPx) automatically at `level.speed`.
   * - `player.y` tracks horizontal lateral offset inside [0, corridorWidthPx - size].
   * - `player.vy` tracks lateral steering velocity controlled by ArrowLeft/ArrowRight (or mobile buttons).
   * - Moving obstacles (oscillating blocks/gates & wrapping conveyor gates) use `getClimbSolidSegments`.
   */
  private stepClimbGameplay(dt: number): void {
    const p = this.player;
    const cfg = this.getClimbConfig();
    const maxLat = cfg.corridorWidthPx - p.size;
    const prevAlt = p.x;

    if (p.respawnFlash > 0) {
      p.respawnFlash = Math.max(0, p.respawnFlash - dt * 2.4);
    }
    if (p.flipFlash > 0) {
      p.flipFlash = Math.max(0, p.flipFlash - dt * 2.6);
    }

    // 1. Optional alternating lateral gravity (Level 8: switches left <-> right every 10 s!)
    const hasLateralGravity = Boolean(cfg.lateralGravityAccel && cfg.lateralGravityAccel > 0);
    const nextAlt = prevAlt + this.level.speed * dt;
    if (hasLateralGravity && cfg.lateralGravityPeriodSec && cfg.lateralGravityPeriodSec > 0) {
      const periodPx = this.level.speed * cfg.lateralGravityPeriodSec;
      const warnPx = this.level.speed * (cfg.lateralGravityWarnSec ?? 2.0);
      const prevRem = periodPx - (prevAlt % periodPx);
      const nextRem = periodPx - (nextAlt % periodPx);
      // Play soft sonar cue right as the 2-second warning window opens (except past final stretch)
      if (nextAlt + warnPx < this.level.lengthPx - 100 && prevRem > warnPx && nextRem <= warnPx) {
        this.audio.playGravityWarning();
      }

      const prevDir = p.gravityDirection;
      const nextDir = this.getClimbLateralGravityAtX(nextAlt);
      if (nextDir !== prevDir) {
        p.gravityDirection = nextDir;
        p.flipFlash = 1;
        // Crisp partial velocity brake on reversal so the flip feels fair & controllable
        p.vy *= 0.45;
        this.audio.playGravityFlip(nextDir);
      }
    }

    // 2. Lateral steering physics (+ optional lateral gravity pull!)
    const steerDir = (this.steerRightHeld ? 1 : 0) - (this.steerLeftHeld ? 1 : 0);
    if (hasLateralGravity) {
      p.vy += p.gravityDirection * (cfg.lateralGravityAccel ?? 0) * dt;
      if (steerDir !== 0) {
        const reversing = (steerDir > 0 && p.vy < 0) || (steerDir < 0 && p.vy > 0);
        const accel = reversing ? cfg.steerAccel * 1.45 : cfg.steerAccel;
        p.vy += steerDir * accel * dt;
      } else if (Math.abs(p.vy) > 1 && cfg.steerFriction > 0) {
        // Gentle aerodynamic damping when coasting so lateral gravity feels smooth, not icy
        const drag = Math.min(Math.abs(p.vy), cfg.steerFriction * dt * 0.45);
        p.vy -= Math.sign(p.vy) * drag;
      }
      p.vy = Math.max(-cfg.maxLateralSpeed, Math.min(cfg.maxLateralSpeed, p.vy));
    } else if (steerDir !== 0) {
      // Extra snappy turnaround when reversing steering direction
      const reversing = (steerDir > 0 && p.vy < 0) || (steerDir < 0 && p.vy > 0);
      const accel = reversing ? cfg.steerAccel * 1.65 : cfg.steerAccel;
      p.vy += steerDir * accel * dt;
      p.vy = Math.max(-cfg.maxLateralSpeed, Math.min(cfg.maxLateralSpeed, p.vy));
    } else if (Math.abs(p.vy) > 1) {
      const decel = cfg.steerFriction * dt;
      if (Math.abs(p.vy) <= decel) p.vy = 0;
      else p.vy -= Math.sign(p.vy) * decel;
    } else {
      p.vy = 0;
    }

    // 3. Automatic upward climb + lateral motion (lethal walls on Level 8, soft clamp on Level 6)
    p.x = nextAlt;
    p.y += p.vy * dt;
    if (cfg.lethalWalls) {
      const wallInset = 3;
      if (p.y <= wallInset || p.y >= maxLat - wallInset) {
        p.y = Math.max(0, Math.min(maxLat, p.y));
        this.handleObstacleHit();
        this.jumpJustPressed = false;
        return;
      }
    } else if (p.y < 0) {
      p.y = 0;
      if (p.vy < 0) p.vy = 0;
    } else if (p.y > maxLat) {
      p.y = maxLat;
      if (p.vy > 0) p.vy = 0;
    }
    p.grounded = false;
    p.thrusterActive = true;
    p.thrusterPower = 1;

    // 3. Banking tilt into left/right turns
    const targetBank = (p.vy / cfg.maxLateralSpeed) * 0.28;
    p.rotation += (targetBank - p.rotation) * Math.min(1, dt * 16);

    // 4. Obstacle collision (static + oscillating + repeating wrap conveyors)
    const inset = 6;
    const pAltBot = p.x + inset;
    const pAltTop = p.x + p.size - inset;
    const pLatL = p.y + inset;
    const pLatR = p.y + p.size - inset;

    for (let i = 0; i < this.level.obstacles.length; i++) {
      const obs = this.level.obstacles[i];
      if (obs.x + obs.w < pAltBot - 10) continue;
      if (obs.x > pAltTop + 10) break;

      if (pAltTop > obs.x && pAltBot < obs.x + obs.w) {
        const segs = getClimbSolidSegments(obs, this.elapsedTime, cfg.corridorWidthPx);
        for (const [s0, s1] of segs) {
          if (pLatR > s0 && pLatL < s1) {
            this.handleObstacleHit();
            this.jumpJustPressed = false;
            return;
          }
        }
      }
    }

    // 5. Rocket exhaust trail
    this.trailTimer += dt;
    if (this.trailTimer >= 0.022) {
      this.trailTimer = 0;
      p.trail.push({ x: p.x, y: p.y, alpha: 1 });
      if (p.trail.length > 16) p.trail.shift();
    }

    // 6. Camera follows upward altitude cleanly
    this.cameraX = p.x;
    this.cameraYOffset = 0;

    // 7. Checkpoints (DBG always keeps priority when deployed)
    const hasDebugCp = this.getDebugCheckpointIndex() >= 0;
    for (const cp of this.level.checkpoints) {
      if (cp.activated || cp.isDebug) continue;
      if (p.x >= cp.x && p.x <= cp.x + 120) {
        cp.activated = true;
        if (!hasDebugCp) {
          this.activeCheckpointIndex = cp.index;
        }
        this.recordBestProgress();
        this.audio.playCheckpoint();
        this.showToast(`CHECKPOINT ${cp.index + 1} REACHED`, `Entering ${cp.zoneName}`, 'checkpoint', 2.0);
      }
    }

    // 8. Beat pulse & HUD update
    this.audio.updateVisualPulse(dt, p.x / this.level.speed, true);
    this.updateHud();

    // 9. Orbital Finish Portal check
    if (p.x >= this.level.lengthPx) {
      this.completeLevel();
    }

    this.jumpJustPressed = false;
  }

  private resolveObstacles(prevY: number): boolean {
    const p = this.player;
    const pLeft = p.x;
    const pRight = p.x + p.size;
    const pBottom = p.y;
    const pTop = p.y + p.size;

    const isFlightModeNow = this.getActiveModeAtX(p.x) === 'flight';
    const flightCeilingPx = isFlightModeNow ? this.getFlightConfig().ceilingHeightPx : 484;

    const obstacles = this.level.obstacles;
    for (let i = 0; i < obstacles.length; i++) {
      const obs = obstacles[i];
      if (obs.x + obs.w < pLeft - 20) continue;
      if (obs.x > pRight + 20) break;

      if (obs.type === 'block') {
        if (isFlightModeNow || obs.flightMotion) {
          // Flight barriers & runner oscillating walls with a hole (generous 6px inset)
          const inset = 6;
          const wallCeilingPx = isFlightModeNow ? flightCeilingPx : obs.h;
          const rects = getFlightSolidRects(obs, this.elapsedTime, wallCeilingPx);
          for (const r of rects) {
            if (
              this.aabbOverlap(
                pLeft + inset,
                pBottom + inset,
                pRight - inset,
                pTop - inset,
                r.x,
                r.y,
                r.x + r.w,
                r.y + r.h,
              )
            ) {
              this.handleObstacleHit();
              return true;
            }
          }
          continue;
        }

        const overlapsX = pRight > obs.x + 3 && pLeft < obs.x + obs.w - 3;
        if (!overlapsX) continue;

        const blockTop = obs.y + obs.h;
        const blockBottom = obs.y;
        const overlapsY = pTop > blockBottom + 2 && pBottom < blockTop;
        if (!overlapsY) continue;

        if (p.gravityDirection === -1) {
          // Upside-down runner gravity: safe landing on block UNDERSIDE, harmless head bump on block top!
          if (prevY + p.size <= blockBottom + 12 && p.vy >= 0) {
            p.y = blockBottom - p.size;
            p.vy = 0;
            p.grounded = true;
          } else if (prevY >= blockTop - 10 && p.vy < 0) {
            p.y = blockTop;
            p.vy = 0;
          } else {
            this.handleObstacleHit();
            return true;
          }
        } else {
          // Safe top landing (with generous 12px step-up forgiveness so grazing ledge top feels great)
          if (prevY >= blockTop - 12 && p.vy <= 0) {
            p.y = blockTop;
            p.vy = 0;
            p.grounded = true;
          } else if (prevY + p.size <= blockBottom + 10 && p.vy > 0) {
            // Clean head bump on underside of floating platform
            p.y = blockBottom - p.size;
            p.vy = 0;
          } else {
            // Lethal impact with the solid front face of the block
            this.handleObstacleHit();
            return true;
          }
        }
      } else if (obs.type === 'pad') {
        if (
          !obs.triggered &&
          this.aabbOverlap(pLeft, pBottom, pRight, pTop, obs.x, obs.y - 8, obs.x + obs.w, obs.y + obs.h + 8)
        ) {
          obs.triggered = true;
          p.vy = p.gravityDirection * PAD_VY;
          p.grounded = false;
          p.coyoteTimer = 0;
          this.audio.playPadBoost();
          this.particles.emitShockwave(obs.x + obs.w * 0.5, obs.y + obs.h * 0.5, '#c8ff2e', 38);
        }
      } else if (obs.type === 'speed_fast' || obs.type === 'speed_slow' || obs.type === 'speed_normal') {
        // Touching / jumping onto a speed orb immediately shifts horizontal runner velocity
        const cx = obs.x + obs.w * 0.5;
        const cy = obs.y + obs.h * 0.5;
        const pcx = p.x + p.size * 0.5;
        const pcy = p.y + p.size * 0.5;
        const distSq = (cx - pcx) ** 2 + (cy - pcy) ** 2;
        const hitRadius = obs.w * 0.5 + p.size * 0.5 + 4;
        if (!obs.triggered && distSq <= hitRadius * hitRadius) {
          obs.triggered = true;
          if (obs.type === 'speed_fast') {
            this.speedMultiplier = SPEED_FAST_MULT;
            this.audio.playSpeedShift('fast');
            this.particles.emitShockwave(cx, cy, '#ffbe0b', 46);
          } else if (obs.type === 'speed_slow') {
            this.speedMultiplier = SPEED_SLOW_MULT;
            this.audio.playSpeedShift('slow');
            this.particles.emitShockwave(cx, cy, '#38e8ff', 46);
          } else {
            this.speedMultiplier = 1.0;
            this.audio.playSpeedShift('normal');
            this.particles.emitShockwave(cx, cy, '#00f5a0', 42);
          }
          this.updateFuelHud();
        }
      } else if (obs.type === 'slam_orb') {
        // Black Slam Orb (Level 12): tapping in mid-air rockets the player straight downward to dive under side-spiked walls!
        const cx = obs.x + obs.w * 0.5;
        const cy = obs.y + obs.h * 0.5;
        const pcx = p.x + p.size * 0.5;
        const pcy = p.y + p.size * 0.5;
        const distSq = (cx - pcx) ** 2 + (cy - pcy) ** 2;
        const hitRadius = obs.w * 0.5 + p.size * 0.5 + 14;

        if (!obs.triggered && distSq <= hitRadius * hitRadius) {
          const canTrigger =
            this.jumpJustPressed ||
            ((this.jumpHeld || p.jumpBufferTimer > 0) && !this.orbConsumedOnPress);
          if (canTrigger) {
            obs.triggered = true;
            this.orbConsumedOnPress = true;
            this.slamHoldSuppress = true;
            p.vy = p.gravityDirection * SLAM_ORB_VY;
            p.grounded = false;
            p.coyoteTimer = 0;
            p.jumpBufferTimer = 0;
            this.audio.playSlamOrb();
            this.particles.emitShockwave(cx, cy, '#ffffff', 50);
            this.particles.emitShockwave(cx, cy, '#ff2d78', 36);
          }
        }
      } else if (obs.type === 'orb') {
        // Generous circular overlap for mid-air jump orb
        const cx = obs.x + obs.w * 0.5;
        const cy = obs.y + obs.h * 0.5;
        const pcx = p.x + p.size * 0.5;
        const pcy = p.y + p.size * 0.5;
        const distSq = (cx - pcx) ** 2 + (cy - pcy) ** 2;
        const hitRadius = obs.w * 0.5 + p.size * 0.5 + 10;

        if (!obs.triggered && distSq <= hitRadius * hitRadius) {
          const canTrigger =
            this.jumpJustPressed ||
            ((this.jumpHeld || p.jumpBufferTimer > 0) && !this.orbConsumedOnPress);
          if (canTrigger) {
            obs.triggered = true;
            this.orbConsumedOnPress = true;
            p.vy = p.gravityDirection * ORB_VY;
            p.grounded = false;
            p.coyoteTimer = 0;
            p.jumpBufferTimer = 0;
            this.audio.playOrbBounce();
            this.particles.emitShockwave(cx, cy, '#ffbe3b', 42);
          }
        }
      } else if (obs.type === 'stalagmite' || obs.type === 'stalactite') {
        // Tapered triangle hitbox so near-misses past the sharp crystal tip feel crisp and fair
        const pInL = pLeft + 6;
        const pInR = pRight - 6;
        const pInB = pBottom + 6;
        const pInT = pTop - 6;
        if (pInR > obs.x + 8 && pInL < obs.x + obs.w - 8 && pInT > obs.y + 8 && pInB < obs.y + obs.h - 8) {
          // Fraction from base (0) to tip (1) at the player edge closest to the wide base
          const sampleY = obs.type === 'stalagmite' ? Math.max(obs.y, pInB) : Math.min(obs.y + obs.h, pInT);
          const fracFromBase =
            obs.type === 'stalagmite'
              ? (sampleY - obs.y) / obs.h
              : (obs.y + obs.h - sampleY) / obs.h;
          const clampedFrac = Math.max(0, Math.min(1, fracFromBase));
          const halfWidthAtY = Math.max(4, (obs.w * 0.5 - 8) * (1 - clampedFrac * 0.92));
          const cx = obs.x + obs.w * 0.5;
          if (pInR > cx - halfWidthAtY && pInL < cx + halfWidthAtY) {
            this.handleObstacleHit();
            return true;
          }
        }
      } else if (obs.type === 'left_spike') {
        // Horizontal left-pointing spikes mounted on the side face of overhanging walls (Level 12)
        const hLeft = obs.x + 11; // generous tip forgiveness on the left point
        const hRight = obs.x + obs.w;
        const hBottom = obs.y + 8;
        const hTop = obs.y + obs.h - 8;
        if (this.aabbOverlap(pLeft + 4, pBottom + 2, pRight - 4, pTop - 2, hLeft, hBottom, hRight, hTop)) {
          this.handleObstacleHit();
          return true;
        }
      } else if (obs.type === 'spike' || obs.type === 'ceiling_spike') {
        // Forgiving inset hitbox inside the visual spike triangle
        const padX = 9;
        const padTip = 11;
        const hLeft = obs.x + padX;
        const hRight = obs.x + obs.w - padX;
        const hBottom = obs.type === 'spike' ? obs.y : obs.y + padTip;
        const hTop = obs.type === 'spike' ? obs.y + obs.h - padTip : obs.y + obs.h;

        if (this.aabbOverlap(pLeft + 4, pBottom + 2, pRight - 4, pTop - 2, hLeft, hBottom, hRight, hTop)) {
          this.handleObstacleHit();
          return true;
        }
      } else if (obs.type === 'saw') {
        const cx = obs.x + obs.w * 0.5;
        const cy = obs.y + obs.h * 0.5;
        const pcx = p.x + p.size * 0.5;
        const pcy = p.y + p.size * 0.5;
        const dx = cx - pcx;
        const dy = cy - pcy;
        const forgivingRadius = obs.w * 0.36 + p.size * 0.38;
        if (dx * dx + dy * dy < forgivingRadius * forgivingRadius) {
          this.handleObstacleHit();
          return true;
        }
      }
    }

    return false;
  }

  private aabbOverlap(
    aLeft: number,
    aBottom: number,
    aRight: number,
    aTop: number,
    bLeft: number,
    bBottom: number,
    bRight: number,
    bTop: number,
  ): boolean {
    return aLeft < bRight && aRight > bLeft && aBottom < bTop && aTop > bBottom;
  }

  private handleObstacleHit(reason: 'obstacle' | 'fuel' | 'blackhole' = 'obstacle'): void {
    const p = this.player;
    p.alive = false;
    p.thrusterActive = false;
    this.audio.setThrusterActive(false);
    this.recordBestProgress();

    const zone = this.getCurrentZone(p.x);
    const hitColor = reason === 'fuel' ? '#ff9500' : reason === 'blackhole' ? '#c084fc' : '#ff2d78';
    this.lastHitReason = reason;
    this.impactDuration = reason === 'blackhole' ? BLACK_HOLE_SWALLOW_SECONDS : IMPACT_PAUSE_SECONDS;
    if (reason === 'blackhole') {
      // Keep the cube intact during the 0.95 s ingestion so the player watches themselves get spaghettified into the black hole!
      this.particles.emitShockwave(p.x + p.size * 0.5, p.y + p.size * 0.5, '#c084fc', 54);
    } else {
      this.particles.emitShatter(p.x + p.size * 0.5, p.y + p.size * 0.5, zone.accent, hitColor);
    }
    this.shakeTimer = reason === 'blackhole' ? 0.55 : 0.28;
    this.shakeIntensity = reason === 'blackhole' ? 11 : 9;
    this.lives = Math.max(0, this.lives - 1);
    this.renderLifePips();
    this.audio.stopMusic();

    this.screen = 'respawning';
    this.rewindPhase = 'impact';
    this.respawnTimer = this.impactDuration;
    this.rewindStartX = p.x;
    this.rewindStartY = p.y;
    this.rewindStartFuel = this.fuel;
    this.rewindStartLead = this.blackHoleLead;
    this.rewindElapsed = 0;
    this.holdTimer = 0;

    const debugIdx = this.getDebugCheckpointIndex();
    const isFuelEmpty = reason === 'fuel';
    const isBlackHoleEaten = reason === 'blackhole';

    if (this.lives > 0) {
      this.pendingFullReset = false;
      const targetIdx = this.getRespawnCheckpointIndex(false);
      this.activeCheckpointIndex = targetIdx;
      this.rewindTargetX = targetIdx >= 0 ? this.level.checkpoints[targetIdx].x : 0;
      this.rewindTargetFuel = targetIdx >= 0 ? this.getCheckpointSavedFuel(targetIdx) : 1.0;
      this.rewindTargetLead = targetIdx >= 0 ? this.getCheckpointSavedLead(targetIdx) : 1.0;
      const dist = Math.abs(this.rewindStartX - this.rewindTargetX);
      this.rewindDuration =
        dist < 40 ? 0.15 : Math.min(MAX_REWIND_SECONDS, Math.max(0.4, dist / REWIND_BASE_SPEED));

      if (isFuelEmpty) {
        this.audio.playFuelEmpty();
      } else if (isBlackHoleEaten) {
        this.audio.playBlackHoleSwallow();
      } else {
        this.audio.playHit();
      }
      const lifeWord = this.lives === 1 ? 'life' : 'lives';
      if (targetIdx >= 0) {
        const cpLabel = this.level.checkpoints[targetIdx]?.label ?? `CP ${targetIdx + 1}`;
        this.showToast(
          isFuelEmpty
            ? `OUT OF FUEL — REWINDING TO ${cpLabel}`
            : isBlackHoleEaten
              ? `EATEN BY BLACK HOLE — REWINDING TO ${cpLabel}`
              : `REWINDING TO ${cpLabel}`,
          `${this.lives} ${lifeWord} remaining`,
          'danger',
          this.rewindDuration + IMPACT_PAUSE_SECONDS + 0.2,
        );
      } else {
        this.showToast(
          isFuelEmpty
            ? 'OUT OF FUEL — REWINDING TO START'
            : isBlackHoleEaten
              ? 'EATEN BY BLACK HOLE — REWINDING TO START'
              : 'REWINDING TO START',
          `${this.lives} ${lifeWord} remaining`,
          'danger',
          this.rewindDuration + IMPACT_PAUSE_SECONDS + 0.2,
        );
      }
    } else {
      // Ran out of lives: debug checkpoint always takes priority over all normal checkpoints;
      // if placed, rewind straight to DBG with all lives restored; otherwise rewind to start (x = 0).
      this.pendingFullReset = true;
      this.activeCheckpointIndex = debugIdx >= 0 ? debugIdx : -1;
      this.rewindTargetX = debugIdx >= 0 ? this.level.checkpoints[debugIdx].x : 0;
      this.rewindTargetFuel = debugIdx >= 0 ? this.getCheckpointSavedFuel(debugIdx) : 1.0;
      this.rewindTargetLead = debugIdx >= 0 ? this.getCheckpointSavedLead(debugIdx) : 1.0;
      const dist = Math.abs(this.rewindStartX - this.rewindTargetX);
      this.rewindDuration =
        dist < 40 ? 0.2 : Math.min(MAX_REWIND_SECONDS, Math.max(0.5, dist / REWIND_BASE_SPEED));

      if (isFuelEmpty) {
        this.audio.playFuelEmpty();
      } else if (isBlackHoleEaten) {
        this.audio.playBlackHoleSwallow();
      } else {
        this.audio.playFullReset();
      }
      this.showToast(
        debugIdx >= 0
          ? isFuelEmpty
            ? 'OUT OF FUEL · NO LIVES — REWINDING TO DBG'
            : isBlackHoleEaten
              ? 'EATEN BY BLACK HOLE · NO LIVES — REWINDING TO DBG'
              : 'OUT OF LIVES — REWINDING TO DBG'
          : isFuelEmpty
            ? 'OUT OF FUEL · NO LIVES — REWINDING TO START'
            : isBlackHoleEaten
              ? 'EATEN BY BLACK HOLE · NO LIVES — REWINDING TO START'
              : 'OUT OF LIVES — REWINDING TO START',
        `Restoring all ${this.level.maxLives} lives`,
        'danger',
        this.rewindDuration + IMPACT_PAUSE_SECONDS + 0.2,
      );
    }
  }

  private stepRewind(dt: number): void {
    if (this.rewindPhase === 'impact') {
      this.respawnTimer -= dt;
      if (this.respawnTimer <= 0) {
        this.rewindPhase = 'rewinding';
        this.rewindElapsed = 0;
        this.player.trail = [];
        this.audio.startRewindMusic(
          this.rewindStartX / this.level.speed,
          this.rewindTargetX / this.level.speed,
          this.rewindDuration,
        );
      }
      return;
    }

    if (this.rewindPhase === 'rewinding') {
      this.rewindElapsed = Math.min(this.rewindDuration, this.rewindElapsed + dt);
      const rawT = this.rewindDuration > 0 ? this.rewindElapsed / this.rewindDuration : 1;
      const easedT = easeInOutQuad(rawT);

      const targetCpIdx = this.getRespawnCheckpointIndex();
      const targetY = this.getSpawnY(targetCpIdx);
      this.player.x = this.rewindStartX + (this.rewindTargetX - this.rewindStartX) * easedT;
      this.player.y = this.rewindStartY + (targetY - this.rewindStartY) * easedT;
      this.player.rotation -= ROTATION_SPEED * 2.6 * dt;
      if (this.level.gravityBoundaries?.length) {
        this.player.gravityDirection = this.getExpectedGravityAtX(this.player.x);
      }

      this.cameraX =
        this.level.mode === 'climb' ? this.player.x : this.player.x - this.getPlayerLeadOffset();
      this.cameraYOffset += (0 - this.cameraYOffset) * Math.min(1, dt * 10);

      // Smoothly scrub fuel gauge back to the destination checkpoint's saved fuel (or 100% at start)
      // and respawn any fuel cells & star shards passed after player.x so they can be collected again on retry
      if (this.hasFuelSystem()) {
        this.fuel = this.rewindStartFuel + (this.rewindTargetFuel - this.rewindStartFuel) * easedT;
        for (const cell of this.level.fuelCells!) {
          if (cell.collected && this.player.x < cell.x) {
            cell.collected = false;
          }
        }
      }
      if (this.hasBlackHoleChase()) {
        this.blackHoleLead = this.rewindStartLead + (this.rewindTargetLead - this.rewindStartLead) * easedT;
        for (const sb of this.level.speedBoosts!) {
          if (sb.collected && this.player.x < sb.x) {
            sb.collected = false;
          }
        }
      }
      if (this.level.lifeShards && this.level.lifeShards.length > 0) {
        for (const shard of this.level.lifeShards) {
          if (shard.collected && this.player.x < shard.x) {
            shard.collected = false;
          }
        }
      }

      // During a 0-lives reset, visibly deactivate standard checkpoints as we scroll back past them
      // (the debug checkpoint always persists and keeps priority)
      if (this.pendingFullReset) {
        for (const cp of this.level.checkpoints) {
          if (!cp.isDebug && cp.activated && this.player.x < cp.x) {
            cp.activated = false;
            cp.savedFuel = undefined;
            cp.savedBlackHoleLead = undefined;
          }
        }
      }

      this.updateHud();

      if (rawT >= 1) {
        this.arriveAtRewindTarget();
      }
      return;
    }

    if (this.rewindPhase === 'hold') {
      if (this.player.respawnFlash > 0) {
        this.player.respawnFlash = Math.max(0, this.player.respawnFlash - dt * 1.6);
      }
      this.holdTimer -= dt;
      if (this.holdTimer <= 0) {
        this.resumeAfterHold();
      }
    }
  }

  private arriveAtRewindTarget(): void {
    this.audio.stopRewindMusic();
    this.audio.playRewindReady();

    const debugIdx = this.getDebugCheckpointIndex();

    if (this.pendingFullReset) {
      this.lives = this.level.maxLives;
      this.activeCheckpointIndex = debugIdx >= 0 ? debugIdx : -1;
      for (const cp of this.level.checkpoints) {
        if (!cp.isDebug) {
          cp.activated = false;
          cp.savedFuel = undefined;
          cp.savedSpeedMultiplier = undefined;
        } else {
          cp.activated = true;
        }
      }
      for (const obs of this.level.obstacles) {
        if (obs.x >= this.rewindTargetX - 40) obs.triggered = false;
      }
      if (this.level.warpPortals) {
        for (const wp of this.level.warpPortals) {
          if (wp.entryX >= this.rewindTargetX - 40) wp.triggered = false;
        }
      }
      if (this.level.fuelCells) {
        for (const cell of this.level.fuelCells) {
          if (cell.x >= this.rewindTargetX - 20) cell.collected = false;
        }
      }
      if (this.level.speedBoosts) {
        for (const sb of this.level.speedBoosts) {
          if (sb.x >= this.rewindTargetX - 20) sb.collected = false;
        }
      }
      if (this.level.lifeShards) {
        for (const shard of this.level.lifeShards) {
          if (shard.x >= this.rewindTargetX - 20) shard.collected = false;
        }
        if (debugIdx < 0) {
          this.extraLifeAwarded = false;
        }
      }
      this.fuel = debugIdx >= 0 ? this.getCheckpointSavedFuel(debugIdx) : 1.0;
      this.blackHoleLead = debugIdx >= 0 ? this.getCheckpointSavedLead(debugIdx) : 1.0;
      this.speedMultiplier =
        debugIdx >= 0 ? (this.level.checkpoints[debugIdx]?.savedSpeedMultiplier ?? 1.0) : 1.0;
      this.lowFuelWarned = this.fuel <= 0.22;
      this.lowLeadWarned = this.blackHoleLead <= 0.22;
      this.boostSurgeTimer = 0;
      this.pendingFullReset = false;
      this.renderLifePips();
      this.showToast(
        debugIdx >= 0 ? 'DBG — READY' : 'START — READY',
        `All ${this.level.maxLives} lives restored`,
        'checkpoint',
        CHECKPOINT_HOLD_SECONDS,
      );
    } else {
      if (debugIdx >= 0) {
        this.activeCheckpointIndex = debugIdx;
      }
      for (const obs of this.level.obstacles) {
        if (obs.x >= this.rewindTargetX - 40) obs.triggered = false;
      }
      if (this.level.warpPortals) {
        for (const wp of this.level.warpPortals) {
          if (wp.entryX >= this.rewindTargetX - 40) wp.triggered = false;
        }
      }
      if (this.level.fuelCells) {
        for (const cell of this.level.fuelCells) {
          if (cell.x >= this.rewindTargetX - 20) cell.collected = false;
        }
      }
      if (this.level.speedBoosts) {
        for (const sb of this.level.speedBoosts) {
          if (sb.x >= this.rewindTargetX - 20) sb.collected = false;
        }
      }
      if (this.level.lifeShards) {
        for (const shard of this.level.lifeShards) {
          if (shard.x >= this.rewindTargetX - 20) shard.collected = false;
        }
      }
      this.fuel =
        this.activeCheckpointIndex >= 0
          ? this.getCheckpointSavedFuel(this.activeCheckpointIndex)
          : 1.0;
      this.blackHoleLead =
        this.activeCheckpointIndex >= 0
          ? this.getCheckpointSavedLead(this.activeCheckpointIndex)
          : 1.0;
      this.speedMultiplier =
        this.activeCheckpointIndex >= 0
          ? (this.level.checkpoints[this.activeCheckpointIndex]?.savedSpeedMultiplier ?? 1.0)
          : 1.0;
      this.lowFuelWarned = this.fuel <= 0.22;
      this.lowLeadWarned = this.blackHoleLead <= 0.22;
      this.boostSurgeTimer = 0;
      const cpLabel =
        this.activeCheckpointIndex >= 0
          ? this.level.checkpoints[this.activeCheckpointIndex]?.label ?? `CP ${this.activeCheckpointIndex + 1}`
          : null;
      const label = cpLabel ? `${cpLabel} — READY` : 'START — READY';
      const lifeWord = this.lives === 1 ? 'life' : 'lives';
      this.showToast(label, `${this.lives} ${lifeWord} remaining`, 'info', CHECKPOINT_HOLD_SECONDS);
    }

    const spawnY = this.getSpawnY(this.activeCheckpointIndex);
    const spawnGravityDir = this.getSpawnGravityDirection(this.activeCheckpointIndex);
    this.player = this.createFreshPlayer(this.rewindTargetX, spawnY, spawnGravityDir);
    this.player.respawnFlash = 1;
    this.cameraX =
      this.level.mode === 'climb'
        ? this.rewindTargetX
        : this.rewindTargetX - this.getPlayerLeadOffset();
    this.cameraYOffset = 0;

    const zone = this.getCurrentZone(this.rewindTargetX);
    this.particles.emitRespawnBeam(this.rewindTargetX + PLAYER_SIZE * 0.5, spawnY, zone.accent);
    this.updateHud();

    // Pause 1.0 second at the destination checkpoint before resuming forward motion
    this.rewindPhase = 'hold';
    this.holdTimer = CHECKPOINT_HOLD_SECONDS;
  }

  private resumeAfterHold(): void {
    this.rewindPhase = 'none';
    this.holdTimer = 0;
    this.player.jumpBufferTimer = 0;
    this.jumpJustPressed = false;
    this.screen = 'playing';
    this.hideToast();
    this.audio.startMusic(
      this.level.bpm,
      this.player.x / this.level.speed,
      this.getZoneStartBars(),
      this.level.musicTrack ?? 'neon-circuit',
    );
  }

  // ==================== RENDER & MAIN LOOP ====================

  private renderFrame(): void {
    const shakeScale = this.shakeTimer > 0 ? (this.shakeTimer / 0.28) * this.shakeIntensity : 0;
    const shakeX = shakeScale > 0 ? (Math.random() - 0.5) * 2 * shakeScale : 0;
    const shakeY = shakeScale > 0 ? (Math.random() - 0.5) * 2 * shakeScale : 0;

    const zone = this.getCurrentZone(this.screen === 'welcome' ? this.cameraX % this.level.lengthPx : this.player.x);
    const targetTilt =
      this.screen === 'playing' || this.screen === 'respawning'
        ? this.computeTargetCameraTiltRad(this.player.x)
        : 0;
    this.cameraTiltRad += (targetTilt - this.cameraTiltRad) * 0.22;
    if (Math.abs(this.cameraTiltRad) < 0.0004 && targetTilt === 0) {
      this.cameraTiltRad = 0;
    }

    this.renderer.render({
      level: this.level,
      player: this.player,
      cameraX: this.cameraX,
      cameraYOffset: this.cameraYOffset,
      shakeX,
      shakeY,
      time: this.elapsedTime,
      beatPulse: this.audio.beatPulse,
      zone,
      particles: this.particles,
      fps: this.fps,
      frameTimeMs: this.frameTimeMs,
      isPlaying: this.screen === 'playing',
      rewindMode:
        this.screen === 'respawning' && (this.rewindPhase === 'rewinding' || this.rewindPhase === 'hold')
          ? this.rewindPhase
          : 'none',
      holdRemaining: this.rewindPhase === 'hold' ? Math.max(0, this.holdTimer / CHECKPOINT_HOLD_SECONDS) : 0,
      finishProgress: this.screen === 'finishing' ? Math.min(1, this.finishTimer / this.getFinishAnimSeconds()) : 0,
      cameraTiltRad: this.cameraTiltRad,
      empActive: this.screen === 'playing' && Boolean(this.getActiveNoBoosterZoneAtX(this.player.x)),
      introProgress: this.screen === 'intro' ? Math.min(1, this.introTimer / SUPERNOVA_INTRO_SECONDS) : -1,
      speedMultiplier: this.speedMultiplier,
      blackHoleLead: this.hasBlackHoleChase() ? this.blackHoleLead : undefined,
      boostSurge: this.boostSurgeTimer,
      blackHoleSwallowProgress:
        this.screen === 'respawning' && this.rewindPhase === 'impact' && this.lastHitReason === 'blackhole'
          ? Math.max(0, Math.min(1, 1 - this.respawnTimer / Math.max(0.01, this.impactDuration)))
          : 0,
      spiderBeams: this.spiderBeams,
    });
  }

  private startLoop(): void {
    this.lastRafTime = performance.now();

    const tick = (now: number) => {
      this.rafId = requestAnimationFrame(tick);

      const rawDt = Math.max(0, now - this.lastRafTime);
      this.lastRafTime = now;
      this.frameTimeMs = rawDt > 0 ? rawDt : 16.7;

      this.fpsFrames++;
      if (now - this.fpsLastSample >= 500) {
        this.fps = (this.fpsFrames * 1000) / (now - this.fpsLastSample);
        this.fpsFrames = 0;
        this.fpsLastSample = now;
      }

      const clampedSeconds = Math.min(rawDt / 1000, 0.08);
      this.accumulator += clampedSeconds;
      while (this.accumulator >= FIXED_DT) {
        this.stepSimulation(FIXED_DT);
        this.accumulator -= FIXED_DT;
      }

      this.renderFrame();
    };

    this.rafId = requestAnimationFrame(tick);
  }

  // ==================== DETERMINISTIC TESTING HOOKS ====================

  private installTestHooks(): void {
    const win = window as unknown as {
      render_game_to_text?: () => string;
      advanceTime?: (ms: number, skipRender?: boolean) => void;
    };

    win.render_game_to_text = () => {
      const isClimb = this.level.mode === 'climb';
      const climbCfg = isClimb ? this.getClimbConfig() : null;
      const viewLeft = isClimb ? this.cameraX - 240 : this.cameraX - 40;
      const viewRight = isClimb
        ? this.cameraX + this.renderer.viewportHeight + 120
        : this.cameraX + this.renderer.viewportWidth + 60;
      const visibleObstacles: Array<{
        type: Obstacle['type'];
        x: number;
        y: number;
        w: number;
        h: number;
        motion?: string;
        segments?: Array<[number, number]>;
      }> = [];
      for (const o of this.level.obstacles) {
        if (o.x + o.w < viewLeft) continue;
        if (o.x > viewRight) break;
        visibleObstacles.push({
          type: o.type,
          x: Math.round(o.x),
          y: Math.round(o.y),
          w: o.w,
          h: o.h,
          ...(isClimb && climbCfg
            ? {
                motion: o.climbMotion?.kind ?? 'static',
                segments: getClimbSolidSegments(o, this.elapsedTime, climbCfg.corridorWidthPx).map(
                  ([a, b]) => [Math.round(a), Math.round(b)] as [number, number],
                ),
              }
            : {}),
        });
      }

      const payload = {
        coords: 'origin at level start ground surface; +x right, +y up above ground (px)',
        screen: this.screen,
        ...(this.screen === 'intro'
          ? { introProgress: Number(Math.min(1, this.introTimer / SUPERNOVA_INTRO_SECONDS).toFixed(3)) }
          : {}),
        level: {
          id: this.level.id,
          name: this.level.name,
          mode: this.getActiveModeAtX(this.player.x),
          controlMode: this.level.flightConfig?.controlMode ?? 'hold-thrust',
          worldTheme: this.level.worldTheme ?? 'neon-circuit',
          gravityDirection: this.level.flightConfig?.gravityDirection ?? 1,
          durationSeconds: this.level.durationSeconds,
          lengthPx: this.level.lengthPx,
          bpm: this.level.bpm,
        },
        player: {
          x: Math.round(this.player.x),
          y: Math.round(this.player.y),
          vy: Math.round(this.player.vy),
          grounded: this.player.grounded,
          alive: this.player.alive,
          speedMultiplier: Number(this.speedMultiplier.toFixed(2)),
          thrusterActive: this.player.thrusterActive,
          gravityDirection: this.player.gravityDirection,
          flipSpinDeg: Math.round((this.player.flipSpinAngle * 180) / Math.PI),
        },
        lives: this.lives,
        maxLives: this.level.maxLives,
        ...(this.hasFuelSystem()
          ? {
              fuel: {
                pct: Math.round(this.fuel * 100),
                fraction: Number(this.fuel.toFixed(4)),
                collectedCells: this.getCollectedFuelCount(),
                totalCells: this.level.fuelCells!.length,
              },
            }
          : {}),
        ...(this.hasBlackHoleChase()
          ? {
              blackHoleChase: {
                leadPct: Math.round(this.blackHoleLead * 100),
                leadFraction: Number(this.blackHoleLead.toFixed(4)),
                collectedBoosts: this.getCollectedBoostCount(),
                totalBoosts: this.level.speedBoosts!.length,
                requiredBoosts: this.level.blackHoleChaseConfig!.requiredBoosts,
              },
            }
          : {}),
        ...(this.level.lifeShards && this.level.lifeShards.length > 0
          ? {
              shards: {
                collected: this.getCollectedShardCount(),
                total: this.level.lifeShards.length,
                extraLifeAwarded: this.extraLifeAwarded,
              },
            }
          : {}),
        ...(this.level.gravityZones?.length || this.level.noBoosterZones?.length || this.level.cameraTiltZones?.length
          ? {
              flightModifiers: {
                gravityScale: this.getActiveGravityZoneAtX(this.player.x)?.gravityScale ?? 1,
                empOffline: Boolean(this.getActiveNoBoosterZoneAtX(this.player.x)),
                cameraTiltDeg: Math.round((this.cameraTiltRad * 180) / Math.PI),
              },
            }
          : {}),
        activeCheckpointIndex: this.activeCheckpointIndex,
        rewind: {
          phase: this.rewindPhase,
          targetX: Math.round(this.rewindTargetX),
          durationSec: Number(this.rewindDuration.toFixed(2)),
          holdRemainingSec: Number(Math.max(0, this.holdTimer).toFixed(2)),
        },
        checkpoints: this.level.checkpoints.map((c) => ({
          index: c.index,
          x: c.x,
          activated: c.activated,
          ...(c.savedFuel !== undefined ? { savedFuelPct: Math.round(c.savedFuel * 100) } : {}),
        })),
        gravityBoundaries: (this.level.gravityBoundaries ?? []).map((b) => ({
          startX: b.startX,
          flipX: b.flipX,
          endX: b.endX,
          toGravityDirection: b.toGravityDirection,
        })),
        progressPct: Math.floor(Math.max(0, Math.min(1, this.player.x / this.level.lengthPx)) * 100),
        muted: this.audio.isMuted,
        toast: this.toastTimer > 0 ? { title: this.currentToastTitle, sub: this.currentToastSub } : null,
        save: {
          completedLevels: this.save.completedLevels,
          currentLevelId: this.save.currentLevelId,
          bestProgress: this.save.bestProgress,
        },
        visibleObstacles: visibleObstacles.slice(0, 12),
      };
      return JSON.stringify(payload);
    };

    win.advanceTime = (ms: number, skipRender = false) => {
      const totalSeconds = Math.max(0, ms) / 1000;
      const steps = Math.max(1, Math.round(totalSeconds / FIXED_DT));
      const dt = totalSeconds / steps;
      for (let i = 0; i < steps; i++) {
        this.stepSimulation(dt);
      }
      if (!skipRender) {
        this.renderFrame();
      }
    };
  }

  dispose(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.ac.abort();
    this.viewportObserver?.disconnect();
    this.viewportObserver = null;
    this.audio.dispose();
  }
}
