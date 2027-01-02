export type GameScreen = 'welcome' | 'intro' | 'playing' | 'paused' | 'respawning' | 'finishing' | 'victory';

export type LevelMode = 'runner' | 'flight' | 'climb' | 'spider';

export type WorldTheme =
  | 'neon-circuit'
  | 'solar-forge'
  | 'cryo-spire'
  | 'void-prism'
  | 'flux-corridor'
  | 'orbital-ascent'
  | 'triad-overdrive'
  | 'stellar-pull'
  | 'orb-matrix'
  | 'event-horizon'
  | 'rift-velocity'
  | 'gravity-slam'
  | 'arachnid-phase';

export type MusicTrackId =
  | 'neon-circuit'
  | 'solar-forge'
  | 'cryo-spire'
  | 'phase-rift'
  | 'flux-corridor'
  | 'orbital-ascent'
  | 'triad-overdrive'
  | 'stellar-pull'
  | 'orb-matrix'
  | 'event-horizon'
  | 'rift-velocity'
  | 'gravity-slam'
  | 'arachnid-phase';

export type ObstacleType =
  | 'spike'
  | 'block'
  | 'pad'
  | 'orb'
  | 'slam_orb'
  | 'speed_fast'
  | 'speed_slow'
  | 'speed_normal'
  | 'saw'
  | 'ceiling_spike'
  | 'left_spike'
  | 'stalagmite'
  | 'stalactite';

export type ClimbObstacleMotion =
  | {
      /** Smooth sinusoidal left-right oscillation of a single floating barrier */
      kind: 'oscillate-block';
      minY: number;
      maxY: number;
      omega: number;
      phase: number;
    }
  | {
      /** Full-corridor gate whose opening glides smoothly left <-> right */
      kind: 'oscillate-gate';
      gapWidth: number;
      minGapLeft: number;
      maxGapLeft: number;
      omega: number;
      phase: number;
    }
  | {
      /**
       * Repeating wrapping conveyor gate: gaps shift continuously left (< 0) or right (> 0)
       * and reappear on the opposite side. Invariant: cycleWidth <= corridorWidthPx - gapWidth
       * so a full-width viable gap is ALWAYS completely inside the corridor at every instant.
       */
      kind: 'wrap-gate';
      gapWidth: number;
      cycleWidth: number;
      speedPx: number;
      phasePx: number;
    };

export type FlightObstacleMotion =
  | {
      /** Vertical Flappy-style pillar-pair whose opening glides smoothly up <-> down */
      kind: 'oscillate-gate';
      gapHeightPx: number;
      minGapBottomPx: number;
      maxGapBottomPx: number;
      omega: number;
      phase: number;
    }
  | {
      /** Single floating barrier bobbing smoothly vertically between minY and maxY */
      kind: 'oscillate-block';
      minY: number;
      maxY: number;
      omega: number;
      phase: number;
    };

export interface ModeSegment {
  /** World X start of this paradigm segment (px) */
  startX: number;
  mode: 'runner' | 'flight' | 'spider';
  /** Optional per-segment flight control override (e.g. Level 13: gravity-flip in Act II -> hold-thrust in Act III) */
  flightControlMode?: 'hold-thrust' | 'gravity-flip';
  /** Optional world X where flight lethal floor/ceiling teeth begin (grants clean launch grace after entering Flight) */
  lethalBoundsStartX?: number;
  /** Banner label displayed on the transition portal when entering this segment */
  portalLabel?: string;
}

export interface Obstacle {
  id: number;
  type: ObstacleType;
  /** World X left edge in pixels (in climb mode: vertical altitude above launchpad) */
  x: number;
  /** World Y bottom edge in pixels (in climb mode: lateral left edge inside corridor) */
  y: number;
  /** World width in pixels (in climb mode: vertical bar thickness along climb axis) */
  w: number;
  /** World height in pixels (in climb mode: lateral bar width inside corridor) */
  h: number;
  /** Runtime flag for pads/orbs so each trigger fires once per pass */
  triggered?: boolean;
  /** Optional lateral motion descriptor used by vertical climb levels (Level 6+) */
  climbMotion?: ClimbObstacleMotion;
  /** Optional vertical motion descriptor used by flight levels with moving obstacles (Level 7+) */
  flightMotion?: FlightObstacleMotion;
}

export interface Checkpoint {
  index: number;
  /** World X position in pixels */
  x: number;
  label: string;
  zoneName: string;
  activated: boolean;
  /** Optional vertical activation band (world Y px) for route-specific checkpoints */
  minY?: number;
  maxY?: number;
  /** Optional respawn hover altitude (world Y px) for flight checkpoints */
  spawnY?: number;
  /** Optional gravity polarity restored on respawn (used by gravity-flip levels & debug checkpoints) */
  spawnGravityDirection?: 1 | -1;
  /** Fuel tank fraction (0..1) captured when the player reached this checkpoint */
  savedFuel?: number;
  /** Black hole escape lead fraction (0..1) captured when the player reached this checkpoint */
  savedBlackHoleLead?: number;
  /** Runner speed multiplier (e.g. 0.68, 1.0, 1.45) captured when the player reached this checkpoint */
  savedSpeedMultiplier?: number;
  /** True for playtest debug checkpoints placed via key `1` */
  isDebug?: boolean;
}

export interface SpeedBoost {
  id: number;
  /** World X centre in pixels */
  x: number;
  /** World Y centre in pixels above ground */
  y: number;
  collected: boolean;
}

export interface BlackHoleChaseConfig {
  /** Total lead equivalents lost over the full course (> 1.0 so boosts are required) */
  totalCreep: number;
  /** Lead fraction restored by each collected speed boost (clamped at 1.0) */
  boostRefill: number;
  /** Minimum boosts required to avoid being swallowed by the chasing black hole */
  requiredBoosts: number;
}

export interface WarpPortal {
  id: number;
  /** Entry portal world X centre (px) */
  entryX: number;
  /** Entry portal bottom world Y (px above ground) */
  entryY: number;
  /** Entry portal vertical opening height (px) */
  entryH: number;
  /** Exit portal world X centre (px) */
  exitX: number;
  /** Exit portal bottom world Y (px above ground) */
  exitY: number;
  /** Optional vertical velocity assigned on exit (px/s) */
  exitVy?: number;
  /** Optional gravity polarity enforced on exit (1 = normal, -1 = inverted — used by Level 13 Flappy teleport inversions) */
  exitGravityDirection?: 1 | -1;
  /** Accent colour shared by the linked entry & exit rings */
  color?: string;
  /** Optional short label rendered above the entry portal */
  label?: string;
  /** Runtime flag so each portal fires once per forward pass */
  triggered?: boolean;
}

export interface RouteMarker {
  x: number;
  /** World Y centre in pixels above ground */
  y: number;
  label: string;
  variant: 'easy' | 'hard';
}

export interface GravityBoundary {
  /** World X start of the boundary transition zone (px) */
  startX: number;
  /** World X midpoint where gravity immediately inverts (px) */
  flipX: number;
  /** World X end of the boundary transition zone (px) */
  endX: number;
  /** Gravity polarity applied upon crossing flipX: 1 = downward, -1 = upward */
  toGravityDirection: 1 | -1;
  /** Optional display banner above the boundary gate */
  label?: string;
}

export interface FuelCell {
  id: number;
  /** World X centre in pixels */
  x: number;
  /** World Y centre in pixels above ground */
  y: number;
  collected: boolean;
}

export interface FuelConfig {
  /** Total full-tank equivalents burned over the flight section (> 1.0 so fuel cells are required) */
  totalBurnTanks: number;
  /** Tank fraction restored by each collected fuel cell (clamped at 1.0 full tank) */
  cellRefill: number;
}

export interface GravityZone {
  startX: number;
  endX: number;
  /** Multiplier applied to flightConfig.gravity (< 1 = low-G, > 1 = heavy-G) */
  gravityScale: number;
  /** Multiplier applied to flightConfig.thrustAccel so controls remain balanced */
  thrustScale: number;
  label: string;
}

export interface NoBoosterZone {
  startX: number;
  endX: number;
  label?: string;
}

export interface CameraTiltZone {
  startX: number;
  endX: number;
  /** Peak camera rock angle in degrees (e.g. 26 or 40) */
  maxAngleDeg: number;
  /** Oscillation speed in rad/s */
  omega: number;
  /** Smooth entry/exit fade distance in world px */
  fadePx?: number;
  label?: string;
}

export interface LifeShard {
  id: number;
  x: number;
  y: number;
  collected: boolean;
}

export interface ZoneTheme {
  startX: number;
  name: string;
  skyTop: string;
  skyBottom: string;
  horizonGlow: string;
  gridColor: string;
  accent: string;
  accentSecondary: string;
}

export interface FlightPhysicsConfig {
  /** Flight control scheme: hold Space to thrust (Levels 2-3) or tap Space to invert gravity (Level 4) */
  controlMode?: 'hold-thrust' | 'gravity-flip';
  /** Gravity acceleration magnitude in px/sec^2 */
  gravity: number;
  /** Booster acceleration magnitude in px/sec^2 (net thrust = thrustAccel - gravity; unused in gravity-flip) */
  thrustAccel: number;
  /** Initial gravity polarity: 1 = normal downward gravity, -1 = upside-down upward gravity */
  gravityDirection?: 1 | -1;
  /** Velocity braking multiplier applied on gravity flip when moving opposite to the new gravity pull */
  flipBrakeFactor?: number;
  /** Maximum upward vertical speed in px/sec */
  maxVyUp: number;
  /** Maximum downward vertical speed in px/sec (negative) */
  maxVyDown: number;
  /** Overhead ceiling height in world pixels above ground (y = 0) */
  ceilingHeightPx: number;
  /** Initial hover altitude (player bottom Y above ground) at start and respawn */
  spawnY: number;
  /** When true, touching the ground (y = 0) or ceiling counts as an obstacle hit */
  lethalBounds: boolean;
}

export interface ClimbPhysicsConfig {
  /** Horizontal playable corridor width in world pixels */
  corridorWidthPx: number;
  /** Lateral steering acceleration in px/sec^2 */
  steerAccel: number;
  /** Lateral braking deceleration when no steer input is held (px/sec^2) */
  steerFriction: number;
  /** Maximum lateral speed in px/sec */
  maxLateralSpeed: number;
  /** Starting lateral left-edge offset inside the corridor (px) */
  spawnLateralX: number;
  /** When true, touching the left or right corridor wall counts as an obstacle hit (Level 8+) */
  lethalWalls?: boolean;
  /** Optional constant lateral gravity acceleration magnitude in px/sec^2 pulling left (-1) or right (+1) */
  lateralGravityAccel?: number;
  /** Period in seconds between each lateral gravity reversal (e.g. 10 s on Level 8) */
  lateralGravityPeriodSec?: number;
  /** Pre-switch warning lead time in seconds for visual & audio cues before gravity switches */
  lateralGravityWarnSec?: number;
  /** Initial lateral gravity pull direction at altitude 0: -1 = left, +1 = right */
  initialLateralGravityDir?: 1 | -1;
}

export interface LevelDefinition {
  id: string;
  number: number;
  name: string;
  subtitle: string;
  difficulty: string;
  /** Gameplay mode: ground runner (Level 1), flight (Levels 2–5), or vertical climb (Level 6+) */
  mode?: LevelMode;
  /** Visual world theme rendered behind and around the level */
  worldTheme?: WorldTheme;
  /** Procedural cyber-synth music track identifier */
  musicTrack?: MusicTrackId;
  /** Per-level flight physics tuning (customisable per flight level) */
  flightConfig?: FlightPhysicsConfig;
  /** Per-level vertical climb physics tuning (Level 6+) */
  climbConfig?: ClimbPhysicsConfig;
  /** Optional world-space signposts marking split routes (e.g. EASY vs HARD · CP) */
  routeMarkers?: RouteMarker[];
  /** Optional timed gravity-flip boundary corridors (Level 5+) */
  gravityBoundaries?: GravityBoundary[];
  /** Optional multi-paradigm mode segments (Level 7+: e.g. Runner -> Flight) */
  modeSegments?: ModeSegment[];
  /** Collectible plasma fuel cells for horizontally scrolling Flappy-Bird flight levels */
  fuelCells?: FuelCell[];
  /** Depleting fuel tank burn & refill tuning for flight levels */
  fuelConfig?: FuelConfig;
  /** Optional variable-gravity flight sectors (stronger / weaker gravity) */
  gravityZones?: GravityZone[];
  /** Optional EMP dead zones where the booster is unavailable and the player must glide through */
  noBoosterZones?: NoBoosterZone[];
  /** Optional camera-rocking gravity-tide zones */
  cameraTiltZones?: CameraTiltZone[];
  /** Optional collectible star shards (collect 3 to earn an extra life) */
  lifeShards?: LifeShard[];
  /** Optional paired teleport wormhole portals that warp the player past impassable barriers */
  warpPortals?: WarpPortal[];
  /** Optional ceiling rail height (world Y px) for runner-mode upside-down gravity zones (Level 12+) */
  invertedCeilingPx?: number;
  /** Collectible black-hole escape speed boosts (Level 11: 4 placed, need at least 3 to outrun the singularity) */
  speedBoosts?: SpeedBoost[];
  /** Tuning for the chasing black hole lead meter on Level 11 */
  blackHoleChaseConfig?: BlackHoleChaseConfig;
  /** Optional custom finish spectacle duration in seconds (default 2.35 s; Level 11 uses 8.0 s) */
  finishAnimSeconds?: number;
  bpm: number;
  /** Horizontal scroll speed in px/sec */
  speed: number;
  /** Total level duration in seconds */
  durationSeconds: number;
  /** Total level length in pixels (speed * durationSeconds) */
  lengthPx: number;
  maxLives: number;
  checkpoints: Checkpoint[];
  zones: ZoneTheme[];
  obstacles: Obstacle[];
}

export interface TrailPoint {
  x: number;
  y: number;
  alpha: number;
}

export interface PlayerState {
  x: number;
  /** Height of player's bottom edge above ground (0 = on floor) */
  y: number;
  /** Vertical velocity in px/sec (positive = moving upward) */
  vy: number;
  size: number;
  /** Clockwise rotation in radians */
  rotation: number;
  grounded: boolean;
  alive: boolean;
  coyoteTimer: number;
  jumpBufferTimer: number;
  squash: number;
  respawnFlash: number;
  /** True while holding Space in flight mode to fire the booster */
  thrusterActive: boolean;
  /** Smooth 0..1 intensity for rendering the booster flame */
  thrusterPower: number;
  /** Active runtime gravity polarity: 1 = pulls downward, -1 = pulls upward */
  gravityDirection: 1 | -1;
  /** Smooth 1..0 pulse timer fired when the player inverts gravity */
  flipFlash: number;
  /** Active 540-degree / 250ms gravity-flip spin state (radians) */
  flipSpinAngle: number;
  flipSpinStart: number;
  flipSpinTarget: number;
  flipSpinElapsed: number;
  trail: TrailPoint[];
}

export interface SaveData {
  completedLevels: string[];
  currentLevelId: string;
  bestProgress: Record<string, number>;
  bestLivesLeft: Record<string, number>;
  attempts: Record<string, number>;
  muted: boolean;
}
