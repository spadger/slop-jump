export type GameScreen = 'welcome' | 'playing' | 'paused' | 'respawning' | 'victory';

export type LevelMode = 'runner' | 'flight';

export type WorldTheme = 'neon-circuit' | 'solar-forge';

export type MusicTrackId = 'neon-circuit' | 'solar-forge';

export type ObstacleType = 'spike' | 'block' | 'pad' | 'orb' | 'saw' | 'ceiling_spike';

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
  /** Downward gravity acceleration in px/sec^2 */
  gravity: number;
  /** Upward booster acceleration in px/sec^2 (net climb = thrustAccel - gravity) */
  thrustAccel: number;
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
  /** Gameplay mode: ground runner (Level 1) or hold-to-thrust flight (Level 2) */
  mode?: LevelMode;
  /** Visual world theme rendered behind and around the level */
  worldTheme?: WorldTheme;
  /** Procedural cyber-synth music track identifier */
  musicTrack?: MusicTrackId;
  /** Per-level flight physics tuning (reusable across future flight levels) */
  flightConfig?: FlightPhysicsConfig;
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
  /** True while holding Space in flight mode to fire the underside booster */
  thrusterActive: boolean;
  /** Smooth 0..1 intensity for rendering the underside booster flame */
  thrusterPower: number;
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
