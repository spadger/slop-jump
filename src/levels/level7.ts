import type {
  Checkpoint,
  FlightPhysicsConfig,
  GravityBoundary,
  LevelDefinition,
  ModeSegment,
  Obstacle,
  ZoneTheme,
} from '../types';
import { DEFAULT_MAX_LIVES, LevelBuilder, TILE } from './builder';

const BPM = 128;
const SPEED = 420; // px/sec — matches Level 1 runner physics & crisp flight speed
const TOTAL_BARS = 64; // 64 bars at 128 BPM = exactly 120.0 seconds (2:00)
const DURATION_SECONDS = (TOTAL_BARS * 4 * 60) / BPM; // 120.0 s
const LENGTH_PX = Math.round(SPEED * DURATION_SECONDS); // 50,400 px
const CEILING_TILES = 11; // 484 px tall flight corridor for Acts II & III
const CEILING_PX = CEILING_TILES * TILE;

const FLIGHT_CONFIG: FlightPhysicsConfig = {
  controlMode: 'hold-thrust',
  gravity: 1050,
  thrustAccel: 2550, // +1500 px/s^2 net thrust opposite to active gravity
  gravityDirection: 1, // Act II starts normal (+1), Act III flips inverted (-1) at 1:30
  flipBrakeFactor: 0.45,
  maxVyUp: 390,
  maxVyDown: -390,
  ceilingHeightPx: CEILING_PX,
  spawnY: 222,
  lethalBounds: true,
};

function buildLevel7(): LevelDefinition {
  const b = new LevelBuilder(BPM, SPEED);
  const movingObstacles: Obstacle[] = [];
  let movingId = 9000;

  /** Moving vertical Flappy-style pillar-pair whose opening glides smoothly up <-> down */
  const movingGate = (
    bar: number,
    beat: number,
    gapHeightTiles: number,
    minGapBottomTiles: number,
    maxGapBottomTiles: number,
    omega: number,
    phase = 0,
    widthTiles = 1.6,
  ) => {
    movingObstacles.push({
      id: movingId++,
      type: 'block',
      x: b.xAt(bar, beat),
      y: 0,
      w: Math.round(widthTiles * TILE),
      h: CEILING_PX,
      flightMotion: {
        kind: 'oscillate-gate',
        gapHeightPx: Math.round(gapHeightTiles * TILE),
        minGapBottomPx: Math.round(minGapBottomTiles * TILE),
        maxGapBottomPx: Math.round(maxGapBottomTiles * TILE),
        omega,
        phase,
      },
    });
  };

  /** Moving floating barrier bobbing smoothly vertically between minTileY and maxTileY */
  const movingBlock = (
    bar: number,
    beat: number,
    minTileY: number,
    maxTileY: number,
    widthTiles: number,
    heightTiles: number,
    omega: number,
    phase = 0,
  ) => {
    movingObstacles.push({
      id: movingId++,
      type: 'block',
      x: b.xAt(bar, beat),
      y: Math.round(minTileY * TILE),
      w: Math.round(widthTiles * TILE),
      h: Math.round(heightTiles * TILE),
      flightMotion: {
        kind: 'oscillate-block',
        minY: Math.round(minTileY * TILE),
        maxY: Math.round(maxTileY * TILE),
        omega,
        phase,
      },
    });
  };

  // =========================================================================
  // ACT I: RUNNER OVERDRIVE (Bars 0–32 | 0:00 – 1:00 | Normal Ground Jumping)
  // =========================================================================

  // --- Act IA (Bars 0–16 | 0:00 – 0:30) ---
  b.spikes(2, 0, 1);
  b.spikes(3, 1, 2);
  b.block(4, 2, 3, 1, 0);
  b.spikes(5, 3, 2);

  // Clean 3-ledge hold-to-climb ramp (atomic spacing!)
  b.holdRamp(7, 0, 3);

  // Standalone unassisted 3-spike jump
  b.spikes(9, 2, 3);

  // Pad-launch skybridge
  b.skybridge(11, 0, 5);

  // Double trap-pad pair beneath spiked ceiling (clear both pads in one jump)
  b.padTrapPair(13, 2);

  // Clean flat runway into CP 1 at Bar 16 (0:30)

  // --- Act IB (Bars 16–32 | 0:30 – 1:00) ---
  b.spikes(17, 1, 2);
  b.orbGap(18, 2);

  // 4-ledge hold-to-climb ramp
  b.holdRamp(21, 0, 4);

  // Second standalone unassisted 3-spike jump
  b.spikes(24, 0, 3);

  // Timed 3-pad trap sequence (340 px spacing — must time each jump)
  b.padTrapSequence(25, 2, 3, 340);

  // Final runner skybridge + crisp 2-spike closer into the 1:00 Flight Portal at Bar 32!
  b.skybridge(28, 2, 5);
  b.spikes(30, 1, 2);

  // =========================================================================
  // ACT II: NORMAL-GRAVITY FLIGHT + MOVING OBSTACLES (Bars 32–48 | 1:00 – 1:30)
  // =========================================================================
  // Clean 3-second flight ignition runway after Bar 32 (x = 25,200), then moving gates & blocks!
  b.flightGate(33, 2, 3.6, 4.2, CEILING_TILES, 1.5);             // steady intro gate
  movingGate(34, 3, 4.0, 1.2, 5.6, 1.45, 0.2);                   // gentle gliding gate
  movingBlock(36, 0, 1.2, 7.6, 2.2, 2.0, 1.85, 1.1);             // bobbing forge core
  movingGate(37, 1, 3.9, 1.0, 5.8, 1.65, 2.4);                   // deeper gliding gate
  b.flightGate(38, 2, 5.6, 3.8, CEILING_TILES, 1.5);             // high static anchor
  movingGate(39, 3, 3.85, 1.0, 5.9, 1.85, 0.8);                  // opposing phase pair #1
  movingGate(41, 0, 3.85, 1.0, 5.9, 1.85, 3.9);                  // opposing phase pair #2
  movingBlock(42, 1, 1.0, 7.8, 2.4, 2.0, 2.1, 2.0);              // faster bobbing monolith
  movingGate(43, 2, 3.8, 1.1, 5.9, 2.0, 1.5);                    // brisk gliding gate
  b.flightGate(44, 3, 2.2, 3.9, CEILING_TILES, 1.5);             // low static anchor
  movingGate(46, 0, 3.9, 1.2, 5.7, 1.7, 4.2);                    // final Act II moving gate
  // Clean 1.5-bar approach into 2.0-second Gravity-Flip Boundary centred at Bar 48 (1:30)!

  // =========================================================================
  // ACT III: INVERTED-GRAVITY FLIGHT + MOVING OBSTACLES (Bars 48–64 | 1:30 – 2:00)
  // =========================================================================
  // Clean recovery runway after Boundary midpoint (Bar 48, 1:30)
  b.flightGate(49, 2, 3.5, 4.0, CEILING_TILES, 1.5);             // inverted warm-up gate
  movingGate(50, 3, 3.9, 1.1, 5.8, 1.65, 0.6);                   // inverted gliding gate
  movingBlock(52, 0, 1.2, 7.7, 2.2, 2.0, 2.0, 2.5);              // inverted bobbing core
  movingGate(53, 1, 3.8, 1.0, 5.9, 1.9, 3.1);                    // sweeping inverted gate
  movingGate(54, 2, 3.8, 1.0, 5.9, 1.9, 0.0);                    // counter-phase gate before CP 4
  // Clean runway across CP 4 at Bar 56 (1:45)!
  movingBlock(57, 1, 1.0, 7.8, 2.4, 2.0, 2.2, 0.9);              // climax bobbing core
  movingGate(58, 2, 3.75, 1.0, 6.0, 2.1, 1.7);                   // fast inverted gate #1
  movingGate(59, 3, 3.75, 1.0, 6.0, 2.1, 4.8);                   // fast inverted gate #2
  movingBlock(61, 0, 1.1, 7.7, 2.2, 2.0, 2.35, 3.3);             // final bobbing barrier
  movingGate(62, 1, 3.85, 1.2, 5.8, 1.95, 2.1);                  // final moving gate -> Finish Portal!

  const built = b.build();
  const obstacles = [...built.obstacles, ...movingObstacles].sort((a, bObs) => a.x - bObs.x);

  const flightStartX = b.xAt(32, 0); // 25,200 px (1:00)
  const invertFlipX = b.xAt(48, 0);  // 37,800 px (1:30)
  const halfBoundaryPx = Math.round(SPEED * 1.0); // 420 px = 1.0 s before & after flip

  const modeSegments: ModeSegment[] = [
    {
      startX: 0,
      mode: 'runner',
    },
    {
      startX: flightStartX,
      mode: 'flight',
      // Grant 1.0 s of non-lethal floor clearance right after the Runner -> Flight launch lift!
      lethalBoundsStartX: flightStartX + Math.round(SPEED * 1.0),
      portalLabel: 'FLIGHT MODE · HOLD SPACE',
    },
  ];

  // Clear 2.0-second Gravity-Flip Boundary at 1:30 (Bar 48) switching Act II -> Act III!
  const gravityBoundaries: GravityBoundary[] = [
    {
      startX: invertFlipX - halfBoundaryPx,
      flipX: invertFlipX,
      endX: invertFlipX + halfBoundaryPx,
      toGravityDirection: -1,
      label: 'GRAVITY FLIP · UP',
    },
  ];

  const checkpoints: Checkpoint[] = [
    {
      index: 0,
      x: b.xAt(16, 0),
      label: 'CP 1',
      zoneName: 'VELOCITY SURGE',
      activated: false,
    },
    {
      index: 1,
      x: flightStartX,
      label: 'CP 2',
      zoneName: 'SOLAR FLIGHT',
      activated: false,
      spawnY: 222,
      spawnGravityDirection: 1,
    },
    {
      index: 2,
      x: invertFlipX,
      label: 'CP 3',
      zoneName: 'INVERTED CORE',
      activated: false,
      spawnY: 222,
      spawnGravityDirection: -1,
    },
    {
      index: 3,
      x: b.xAt(56, 0),
      label: 'CP 4',
      zoneName: 'APEX OVERDRIVE',
      activated: false,
      spawnY: 222,
      spawnGravityDirection: -1,
    },
  ];

  const zones: ZoneTheme[] = [
    {
      startX: 0,
      name: 'RUNNER CIRCUIT',
      skyTop: '#060c22',
      skyBottom: '#131d48',
      horizonGlow: 'rgba(0, 240, 255, 0.28)',
      gridColor: '#00f0ff',
      accent: '#00f0ff',
      accentSecondary: '#a855f7',
    },
    {
      startX: b.xAt(16, 0),
      name: 'VELOCITY SURGE',
      skyTop: '#0b0926',
      skyBottom: '#21144f',
      horizonGlow: 'rgba(168, 85, 247, 0.30)',
      gridColor: '#a855f7',
      accent: '#38e8ff',
      accentSecondary: '#ff4fd8',
    },
    {
      startX: flightStartX,
      name: 'SOLAR FLIGHT',
      skyTop: '#180c06',
      skyBottom: '#3c1e0a',
      horizonGlow: 'rgba(255, 183, 3, 0.34)',
      gridColor: '#ffb703',
      accent: '#ffb703',
      accentSecondary: '#ff5722',
    },
    {
      startX: invertFlipX,
      name: 'INVERTED CORE',
      skyTop: '#1e0616',
      skyBottom: '#420d2c',
      horizonGlow: 'rgba(255, 45, 120, 0.34)',
      gridColor: '#ff2d78',
      accent: '#ff2d78',
      accentSecondary: '#00f5d4',
    },
    {
      startX: b.xAt(56, 0),
      name: 'APEX OVERDRIVE',
      skyTop: '#14041e',
      skyBottom: '#360c40',
      horizonGlow: 'rgba(0, 245, 212, 0.32)',
      gridColor: '#00f5d4',
      accent: '#ff4fd8',
      accentSecondary: '#00f5d4',
    },
  ];

  return {
    id: 'level-7',
    number: 7,
    name: '07 // TRIAD OVERDRIVE',
    subtitle: '2:00 · 60 s Runner + 30 s Moving Flight + 30 s Inverted Moving Flight',
    difficulty: 'EXPERT',
    mode: 'runner',
    worldTheme: 'triad-overdrive',
    musicTrack: 'triad-overdrive',
    flightConfig: FLIGHT_CONFIG,
    modeSegments,
    gravityBoundaries,
    bpm: BPM,
    speed: SPEED,
    durationSeconds: DURATION_SECONDS,
    lengthPx: LENGTH_PX,
    maxLives: DEFAULT_MAX_LIVES,
    checkpoints,
    zones,
    obstacles,
  };
}

export const LEVEL_7: LevelDefinition = buildLevel7();
