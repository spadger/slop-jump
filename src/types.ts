export type GameScreen = 'welcome' | 'playing' | 'paused' | 'respawning' | 'finishing' | 'victory';

export type LevelMode = 'runner' | 'flight';

export type WorldTheme = 'neon-circuit' | 'solar-forge' | 'cryo-spire' | 'void-prism' | 'flux-corridor';

export type MusicTrackId = 'neon-circuit' | 'solar-forge' | 'cryo-spire' | 'phase-rift' | 'flux-corridor';

export type ObstacleType =
  | 'spike'
  | 'block'
  | 'pad'
  | 'orb'
  | 'saw'
  | 'ceiling_spike'
  | 'stalagmite'
  | 'stalactite';

export interface Obstacle {
  id: number;
  type: ObstacleType;
  /** World X left edge in pixels (start of level = 0, increases right) */
  x: number;
  /** World Y bottom edge in pixels above ground surface (ground = 0, increases up) */
  y: number;
  w: number;
  h: number;
  /** Runtime flag for pads/orbs so each trigger fires once per pass */
  triggered?: boolean;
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
  /** True for playtest debug checkpoints placed via key `1` */
  isDebug?: boolean;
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

export interface LevelDefinition {
  id: string;
  number: number;
  name: string;
  subtitle: string;
  difficulty: string;
  /** Gameplay mode: ground runner (Level 1) or hold-to-thrust flight (Levels 2+) */
  mode?: LevelMode;
  /** Visual world theme rendered behind and around the level */
  worldTheme?: WorldTheme;
  /** Procedural cyber-synth music track identifier */
  musicTrack?: MusicTrackId;
  /** Per-level flight physics tuning (customisable per flight level) */
  flightConfig?: FlightPhysicsConfig;
  /** Optional world-space signposts marking split routes (e.g. EASY vs HARD · CP) */
  routeMarkers?: RouteMarker[];
  /** Optional timed gravity-flip boundary corridors (Level 5+) */
  gravityBoundaries?: GravityBoundary[];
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
