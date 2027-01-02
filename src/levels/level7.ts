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
  b.spikes(1, 0.5, 1);
  b.spikes(1, 2.5, 2);
  b.saw(2, 0.5, 0);
  b.spikes(2, 2.5, 1);

  // 2-step stepping blocks with spikes underneath
  b.block(3, 0.5, 4, 1, 0);
  b.block(3, 1.9, 4, 1, 1);
  b.spikes(3, 1.9, 4, 0);
  b.spikes(4, 1.2, 2);

  // 3-ledge single-tile hold-to-climb ramp (atomic spacing!)
  b.holdRamp(4, 3.2, 3);

  // Brisk post-ramp hops into Act IA standalone unassisted 3-spike jump
  b.spikes(6, 1.6, 1);
  b.saw(6, 3.5, 0);
  b.spikes(7, 1.6, 3);

  // Pad-launch skybridge -> single trap launch pad -> saw
  b.skybridge(8, 1.2, 6);
  b.padTrap(9, 2.8);
  b.spikes(10, 1.2, 2);
  b.saw(10, 3.2, 0);

  // Mid-air orb gap -> double spikes -> double trap-pad pair -> stepping block
  b.orbGap(11, 1.4);
  b.spikes(12, 3.2, 2);
  b.padTrapPair(13, 1.8);
  b.block(14, 1.4, 4, 1, 0);
  b.spikes(14, 3.4, 2);
  // Clean flat runway around CP 1 at Bar 16 (0:30)

  // --- Act IB (Bars 16–32 | 0:30 – 1:00) ---
  b.spikes(16, 2.6, 2);
  b.saw(17, 0.6, 0);
  b.spikes(17, 2.4, 2);

  // 4-ledge hold-to-climb ramp
  b.holdRamp(18, 0.8, 4);
  b.spikes(20, 0.4, 1);
  b.saw(20, 2.2, 0);

  // Timed 3-pad trap sequence (340 px spacing — must time every jump!)
  b.padTrapSequence(21, 0.4, 3, 340);
  b.spikes(22, 2.6, 2);

  // Second orb gap into Act IB standalone unassisted 3-spike jump
  b.orbGap(23, 0.6);
  b.spikes(24, 2.8, 3);

  // 2-step stepping blocks -> saw -> second 4-ledge hold-to-climb ramp
  b.block(25, 2.0, 4, 1, 0);
  b.block(25, 3.4, 4, 1, 1);
  b.spikes(25, 3.4, 4, 0);
  b.saw(26, 2.2, 0);
  b.holdRamp(27, 0.6, 4);

  // Double trap-pad pair -> skybridge -> crisp 2-spike closer into 1:00 Flight Portal at Bar 32!
  b.padTrapPair(29, 0.2);
  b.skybridge(29, 3.2, 5);
  b.spikes(31, 0.4, 2);

  // =========================================================================
  // ACT II: NORMAL-GRAVITY FLIGHT + MOVING OBSTACLES (Bars 32–48 | 1:00 – 1:30)
  // =========================================================================
  // Clean 1.0 s launch grace after Bar 32 (x = 25,200), then 19 tightly paced flight hazards!
  b.flightGate(33, 0.0, 3.6, 4.1, CEILING_TILES, 1.4);           // steady launch gate
  movingGate(33, 3.2, 3.9, 1.2, 5.7, 1.55, 0.2);                 // gliding gate #1
  movingBlock(34, 2.4, 1.2, 7.6, 2.0, 2.0, 1.85, 1.1);           // bobbing forge core
  movingGate(35, 1.6, 3.8, 1.0, 5.9, 1.75, 2.6);                 // counter-phase pair #1
  movingGate(36, 0.8, 3.8, 1.0, 5.9, 1.75, 5.7);                 // counter-phase pair #2
  movingBlock(37, 0.0, 1.0, 4.5, 2.0, 2.0, 2.1, 0.5);            // low bobber
  movingBlock(37, 2.2, 4.8, 8.0, 2.0, 2.0, 2.1, 3.6);            // staggered high bobber
  b.flightGate(38, 0.8, 5.8, 3.6, CEILING_TILES, 1.4);           // high static anchor
  movingGate(39, 0.0, 3.7, 1.0, 6.0, 1.9, 0.8);                  // 3-gate wave trio #1
  movingGate(39, 3.0, 3.7, 1.0, 6.0, 1.9, 2.2);                  // 3-gate wave trio #2
  movingGate(40, 2.0, 3.7, 1.0, 6.0, 1.9, 3.6);                  // 3-gate wave trio #3
  movingBlock(41, 1.4, 1.1, 7.8, 2.2, 2.0, 2.2, 2.0);            // fast bobbing monolith
  movingGate(42, 0.4, 3.75, 1.0, 6.0, 2.05, 1.5);                // brisk gliding gate
  movingBlock(42, 3.4, 1.2, 7.7, 2.0, 2.0, 2.3, 4.7);            // agile bobbing core
  b.flightGate(43, 2.4, 1.8, 3.7, CEILING_TILES, 1.4);           // low static anchor
  movingGate(44, 1.4, 3.7, 1.1, 5.9, 1.95, 0.4);                 // sweeping gate
  movingBlock(45, 0.4, 1.4, 7.4, 2.0, 2.0, 2.1, 3.1);            // oscillating shuttle
  movingGate(45, 3.4, 3.8, 1.2, 5.8, 1.8, 4.2);                  // late Act II gate #1
  movingGate(46, 2.4, 3.85, 1.3, 5.6, 1.7, 1.3);                 // final Act II moving gate
  // Clean approach into 2.0-second Gravity-Flip Boundary centred at Bar 48 (1:30)!

  // =========================================================================
  // ACT III: INVERTED-GRAVITY FLIGHT + MOVING OBSTACLES (Bars 48–64 | 1:30 – 2:00)
  // =========================================================================
  // Clean recovery after Boundary midpoint (Bar 48, 1:30), then 18 inverted moving hazards!
  b.flightGate(49, 0.4, 3.5, 3.9, CEILING_TILES, 1.4);           // inverted warm-up gate
  movingGate(49, 3.4, 3.8, 1.1, 5.9, 1.75, 0.6);                 // inverted gliding gate #1
  movingBlock(50, 2.4, 1.2, 7.7, 2.0, 2.0, 2.05, 2.5);           // inverted bobbing core
  movingGate(51, 1.4, 3.7, 1.0, 6.0, 1.95, 3.1);                 // counter-phase pair #1
  movingGate(52, 0.4, 3.7, 1.0, 6.0, 1.95, 0.0);                 // counter-phase pair #2
  movingBlock(52, 3.4, 1.0, 4.6, 2.0, 2.0, 2.2, 1.2);            // low inverted bobber
  movingBlock(53, 1.8, 4.7, 8.0, 2.0, 2.0, 2.2, 4.3);            // high inverted bobber
  movingGate(54, 0.8, 3.7, 1.1, 5.9, 2.05, 1.8);                 // brisk inverted gate #1
  movingGate(54, 3.8, 3.75, 1.1, 5.9, 1.9, 4.9);                 // brisk inverted gate #2 before CP 4
  // Clean runway across CP 4 at Bar 56 (1:45)!
  movingBlock(56, 3.0, 1.0, 7.8, 2.2, 2.0, 2.2, 0.9);            // climax bobbing core
  movingGate(57, 2.0, 3.65, 1.0, 6.0, 2.1, 1.4);                 // climax 3-gate wave trio #1
  movingGate(58, 1.0, 3.65, 1.0, 6.0, 2.1, 2.8);                 // climax 3-gate wave trio #2
  movingGate(59, 0.0, 3.65, 1.0, 6.0, 2.1, 4.2);                 // climax 3-gate wave trio #3
  movingBlock(59, 3.2, 1.1, 7.7, 2.0, 2.0, 2.35, 3.3);           // agile bobbing barrier
  b.flightGate(60, 2.2, 5.8, 3.6, CEILING_TILES, 1.4);           // high inverted static anchor
  movingGate(61, 1.2, 3.65, 1.0, 6.0, 2.15, 0.7);                // fast final gate #1
  movingBlock(62, 0.2, 1.3, 7.5, 2.0, 2.0, 2.3, 2.9);            // final bobbing shuttle
  movingGate(62, 3.2, 3.75, 1.2, 5.8, 1.95, 2.1);                // final moving gate -> Finish Portal!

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
    fuelConfig: { totalBurnTanks: 1.75, cellRefill: 0.34 },
    fuelCells: [
      { id: 1, x: 29312, y: 334, collected: false },
      { id: 2, x: 33688, y: 150, collected: false },
      { id: 3, x: 38304, y: 242, collected: false },
      { id: 4, x: 42840, y: 338, collected: false },
      { id: 5, x: 47244, y: 152, collected: false },
    ],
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
