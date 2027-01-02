import type {
  Checkpoint,
  FlightPhysicsConfig,
  GravityBoundary,
  LevelDefinition,
  ZoneTheme,
} from '../types';
import { DEFAULT_MAX_LIVES, LevelBuilder, TILE } from './builder';

const BPM = 128;
const SPEED = 400; // px/sec — crisp flight speed
const TOTAL_BARS = 32; // 32 bars at 128 BPM = exactly 60.0 seconds (1:00)
const DURATION_SECONDS = (TOTAL_BARS * 4 * 60) / BPM; // 60.0 s (four 15.0 s sectors)
const LENGTH_PX = Math.round(SPEED * DURATION_SECONDS); // 24,000 px
const CEILING_TILES = 11; // 484 px tall flight corridor

const FLIGHT_CONFIG: FlightPhysicsConfig = {
  controlMode: 'hold-thrust',
  gravity: 1050,
  thrustAccel: 2550, // +1500 px/s^2 net thrust opposite to active gravity
  gravityDirection: 1, // Starts with normal downward gravity (flips at each 15 s boundary)
  flipBrakeFactor: 0.45,
  maxVyUp: 390,
  maxVyDown: -390,
  ceilingHeightPx: CEILING_TILES * TILE,
  spawnY: 222,
  lethalBounds: true,
};

function buildLevel5(): LevelDefinition {
  const b = new LevelBuilder(BPM, SPEED);

  // ==================== SECTOR I · DOWNWARD PULL (Bars 0–8 · 0–15 s · Normal Gravity +1) ====================
  // Opening 2.8 s hover runway, then crisp alternating gates and a mid-air choice island.
  b.flightGate(1.5, 0, 3.6, 4.2, CEILING_TILES, 1.5);
  b.flightGate(2.7, 0, 5.1, 4.0, CEILING_TILES, 1.5);
  b.flightGate(3.9, 0, 2.5, 4.0, CEILING_TILES, 1.5);
  b.floatingIsland(5.1, 0, 4.3, 3.0, 2.2);
  b.flightGate(6.4, 0, 4.0, 3.8, CEILING_TILES, 1.5);

  // ==================== SECTOR II · UPWARD INVERSION (Bars 8–16 · 15–30 s · Inverted Gravity -1) ====================
  // Gravity pulls UP toward the ceiling; hold Space to fire the top booster downward.
  b.flightGate(9.3, 0, 3.8, 4.0, CEILING_TILES, 1.5);
  b.flightGate(10.5, 0, 2.3, 3.8, CEILING_TILES, 1.5);
  b.flightTunnel(11.6, 0, 3.9, 3.0, 8.0, CEILING_TILES);
  b.stalactite(13.3, 0, 3.7, CEILING_TILES, 2.2);
  b.stalagmite(14.3, 0, 3.7, 2.2);

  // ==================== SECTOR III · DOWNWARD SURGE (Bars 16–24 · 30–45 s · Normal Gravity +1) ====================
  // Back to normal gravity: tighter wave gates, stepped conduit, and floating island.
  b.flightGate(17.3, 0, 5.2, 3.7, CEILING_TILES, 1.5);
  b.flightGate(18.4, 0, 2.4, 3.6, CEILING_TILES, 1.5);
  b.flightTunnel(19.5, 0, 4.8, 2.9, 5.0, CEILING_TILES);
  b.flightTunnel(20.6, 0, 3.4, 2.9, 5.0, CEILING_TILES);
  b.floatingIsland(21.9, 0, 4.6, 2.6, 2.1);
  b.flightGate(22.7, 0, 3.9, 3.5, CEILING_TILES, 1.5);

  // ==================== SECTOR IV · APEX INVERSION (Bars 24–32 · 45–60 s · Inverted Gravity -1) ====================
  // Final 15 s inverted sprint: spires, slalom gates, and a precision tunnel into the Finish Portal.
  b.flightGate(25.3, 0, 2.7, 3.6, CEILING_TILES, 1.5);
  b.flightGate(26.35, 0, 5.0, 3.4, CEILING_TILES, 1.5);
  b.stalagmite(27.35, 0, 4.1, 2.2);
  b.stalactite(28.05, 0, 4.0, CEILING_TILES, 2.2);
  b.flightTunnel(28.9, 0, 4.0, 2.85, 8.5, CEILING_TILES);
  b.flightGate(30.6, 0, 3.8, 3.5, CEILING_TILES, 1.5);

  const built = b.build();

  // Three divider checkpoints placed right at the exact 15s / 30s / 45s boundary midpoints
  const checkpoints: Checkpoint[] = [
    {
      index: 0,
      x: b.xAt(8, 0),
      label: 'CP 1',
      zoneName: 'UPWARD INVERSION',
      activated: false,
      spawnY: 222,
      spawnGravityDirection: -1,
    },
    {
      index: 1,
      x: b.xAt(16, 0),
      label: 'CP 2',
      zoneName: 'DOWNWARD SURGE',
      activated: false,
      spawnY: 222,
      spawnGravityDirection: 1,
    },
    {
      index: 2,
      x: b.xAt(24, 0),
      label: 'CP 3',
      zoneName: 'APEX INVERSION',
      activated: false,
      spawnY: 222,
      spawnGravityDirection: -1,
    },
  ];

  // Three unmistakable 2.0-second (800 px) gravity-flip boundaries centred on 15s, 30s, 45s.
  // Gravity flips immediately at the exact midpoint (flipX = startX + 400 px = 1.0 s into each boundary).
  const halfBoundaryPx = Math.round(SPEED * 1.0); // 400 px = 1.0 s before & 1.0 s after flip
  const gravityBoundaries: GravityBoundary[] = [
    {
      startX: b.xAt(8, 0) - halfBoundaryPx,
      flipX: b.xAt(8, 0),
      endX: b.xAt(8, 0) + halfBoundaryPx,
      toGravityDirection: -1,
      label: 'GRAVITY FLIP · UP',
    },
    {
      startX: b.xAt(16, 0) - halfBoundaryPx,
      flipX: b.xAt(16, 0),
      endX: b.xAt(16, 0) + halfBoundaryPx,
      toGravityDirection: 1,
      label: 'GRAVITY FLIP · DOWN',
    },
    {
      startX: b.xAt(24, 0) - halfBoundaryPx,
      flipX: b.xAt(24, 0),
      endX: b.xAt(24, 0) + halfBoundaryPx,
      toGravityDirection: -1,
      label: 'GRAVITY FLIP · UP',
    },
  ];

  // Four 15-second sectors alternating emerald-teal (normal) & crimson-coral (inverted) palettes
  const zones: ZoneTheme[] = [
    {
      startX: 0,
      name: 'DOWNWARD PULL',
      skyTop: '#031319',
      skyBottom: '#0a2d36',
      horizonGlow: 'rgba(0, 245, 160, 0.28)',
      gridColor: '#00f5a0',
      accent: '#00f5a0',
      accentSecondary: '#38e8ff',
    },
    {
      startX: b.xAt(8, 0),
      name: 'UPWARD INVERSION',
      skyTop: '#1a0614',
      skyBottom: '#380f28',
      horizonGlow: 'rgba(255, 77, 109, 0.32)',
      gridColor: '#ff4d6d',
      accent: '#ff4d6d',
      accentSecondary: '#ffb703',
    },
    {
      startX: b.xAt(16, 0),
      name: 'DOWNWARD SURGE',
      skyTop: '#04161f',
      skyBottom: '#0c3540',
      horizonGlow: 'rgba(56, 255, 156, 0.32)',
      gridColor: '#38ff9c',
      accent: '#38ff9c',
      accentSecondary: '#00d9ff',
    },
    {
      startX: b.xAt(24, 0),
      name: 'APEX INVERSION',
      skyTop: '#210718',
      skyBottom: '#42112c',
      horizonGlow: 'rgba(255, 92, 138, 0.36)',
      gridColor: '#ff5c8a',
      accent: '#ff5c8a',
      accentSecondary: '#ffd166',
    },
  ];

  return {
    id: 'level-5',
    number: 5,
    name: '05 // POLARITY GRID',
    subtitle: '60 s · Four 15 s Alternating-Gravity Sectors · 2 s Flip Boundaries',
    difficulty: 'HARD',
    mode: 'flight',
    worldTheme: 'flux-corridor',
    musicTrack: 'flux-corridor',
    flightConfig: FLIGHT_CONFIG,
    gravityBoundaries,
    bpm: BPM,
    speed: SPEED,
    durationSeconds: DURATION_SECONDS,
    lengthPx: LENGTH_PX,
    maxLives: DEFAULT_MAX_LIVES,
    checkpoints,
    fuelConfig: { totalBurnTanks: 1.75, cellRefill: 0.34 },
    fuelCells: [
      { id: 1, x: 3760, y: 330, collected: false },
      { id: 2, x: 8160, y: 148, collected: false },
      { id: 3, x: 12520, y: 342, collected: false },
      { id: 4, x: 16800, y: 154, collected: false },
      { id: 5, x: 20880, y: 334, collected: false },
    ],
    zones,
    obstacles: built.obstacles,
  };
}

export const LEVEL_5: LevelDefinition = buildLevel5();
