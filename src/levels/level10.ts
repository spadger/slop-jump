import {
  CameraTiltZone,
  Checkpoint,
  FlightPhysicsConfig,
  FuelCell,
  GravityZone,
  LevelDefinition,
  LifeShard,
  NoBoosterZone,
  Obstacle,
  ZoneTheme,
} from '../types';
import { DEFAULT_MAX_LIVES, LevelBuilder, TILE } from './builder';

const BPM = 128;
const SPEED = 400; // px/sec -> barPx = 750 px, beatPx = 187.5 px
const DURATION_SECONDS = 120.0; // Exact 2:00 (64 bars at 128 BPM)
const LENGTH_PX = Math.round(SPEED * DURATION_SECONDS); // 48,000 px
const CEILING_PX = 484; // 11 tiles tall flight corridor

const LEVEL_10_FLIGHT_CONFIG: FlightPhysicsConfig = {
  controlMode: 'hold-thrust',
  gravity: 1050,
  thrustAccel: 2550,
  gravityDirection: 1,
  maxVyUp: 390,
  maxVyDown: -340,
  ceilingHeightPx: CEILING_PX,
  spawnY: 222,
  lethalBounds: true,
};

function buildLevel10(): LevelDefinition {
  const b = new LevelBuilder(BPM, SPEED);
  const barPx = b.barPx; // 750 px
  const beatPx = b.beatPx; // 187.5 px
  const movingObstacles: Obstacle[] = [];
  let nextMovingId = 10000;

  const addOscGate = (
    bar: number,
    beat: number,
    gapTiles: number,
    minBotTiles: number,
    maxBotTiles: number,
    omega: number,
    phase: number,
    widthPx = 46,
  ): void => {
    movingObstacles.push({
      id: nextMovingId++,
      type: 'block',
      x: Math.round(bar * barPx + beat * beatPx),
      y: 0,
      w: widthPx,
      h: CEILING_PX,
      flightMotion: {
        kind: 'oscillate-gate',
        gapHeightPx: Math.round(gapTiles * TILE),
        minGapBottomPx: Math.round(minBotTiles * TILE),
        maxGapBottomPx: Math.round(maxBotTiles * TILE),
        omega,
        phase,
      },
    });
  };

  const addOscBlock = (
    bar: number,
    beat: number,
    minYTiles: number,
    maxYTiles: number,
    heightTiles: number,
    omega: number,
    phase: number,
    widthPx = 50,
  ): void => {
    movingObstacles.push({
      id: nextMovingId++,
      type: 'block',
      x: Math.round(bar * barPx + beat * beatPx),
      y: Math.round(minYTiles * TILE),
      w: widthPx,
      h: Math.round(heightTiles * TILE),
      flightMotion: {
        kind: 'oscillate-block',
        minY: Math.round(minYTiles * TILE),
        maxY: Math.round(maxYTiles * TILE),
        omega,
        phase,
      },
    });
  };

  const zones: ZoneTheme[] = [
    {
      startX: 0,
      name: 'COLLAPSE',
      skyTop: '#070412',
      skyBottom: '#1c0f2e',
      horizonGlow: '#ff9f1c',
      gridColor: '#ff9f1c',
      accent: '#ff9f1c',
      accentSecondary: '#b565ff',
    },
    {
      startX: Math.round(13 * barPx),
      name: 'MICRO-GRAVITY',
      skyTop: '#040a18',
      skyBottom: '#0a2338',
      horizonGlow: '#00f5d4',
      gridColor: '#00f5d4',
      accent: '#00f5d4',
      accentSecondary: '#72efdd',
    },
    {
      startX: Math.round(26 * barPx),
      name: 'TIDAL SHEAR',
      skyTop: '#120312',
      skyBottom: '#330a24',
      horizonGlow: '#ff2d78',
      gridColor: '#ff2d78',
      accent: '#ff2d78',
      accentSecondary: '#ffbe0b',
    },
    {
      startX: Math.round(39 * barPx),
      name: 'WARP VORTEX',
      skyTop: '#09041c',
      skyBottom: '#211047',
      horizonGlow: '#a855f7',
      gridColor: '#a855f7',
      accent: '#a855f7',
      accentSecondary: '#00f0ff',
    },
    {
      startX: Math.round(52 * barPx),
      name: 'EVENT HORIZON',
      skyTop: '#06030e',
      skyBottom: '#261428',
      horizonGlow: '#ffbe0b',
      gridColor: '#ffbe0b',
      accent: '#ffbe0b',
      accentSecondary: '#00f5a0',
    },
  ];

  // ==================== SPECIAL MECHANIC ZONES ====================
  const gravityZones: GravityZone[] = [
    {
      startX: Math.round(13.5 * barPx), // 10,125 px
      endX: Math.round(25.2 * barPx), // 18,900 px
      gravityScale: 0.58,
      thrustScale: 0.64,
      label: '0.58G LOW GRAVITY',
    },
    {
      startX: Math.round(26.5 * barPx), // 19,875 px
      endX: Math.round(38.2 * barPx), // 28,650 px
      gravityScale: 1.38,
      thrustScale: 1.32,
      label: '1.38G HEAVY GRAVITY',
    },
    {
      startX: Math.round(52.5 * barPx), // 39,375 px
      endX: Math.round(56.6 * barPx), // 42,450 px
      gravityScale: 0.6,
      thrustScale: 0.66,
      label: '0.60G LOW GRAVITY',
    },
    {
      startX: Math.round(57.5 * barPx), // 43,125 px
      endX: Math.round(62.5 * barPx), // 46,875 px
      gravityScale: 1.35,
      thrustScale: 1.3,
      label: '1.35G HEAVY GRAVITY',
    },
  ];

  // 3 EMP dead-zone canyons where booster cuts offline — climb high beforehand to glide across!
  const noBoosterZones: NoBoosterZone[] = [
    {
      startX: 5850, // Bar 7.8 (1.0G, 360 px = 0.90 s glide)
      endX: 6210,
      label: 'EMP · NO BOOSTER',
    },
    {
      startX: 26600, // Bar 35.47 (1.38G heavy-G, 340 px = 0.85 s glide)
      endX: 26940,
      label: 'EMP · NO BOOSTER',
    },
    {
      startX: 40600, // Bar 54.13 (0.60G low-G, 460 px = 1.15 s majestic glide)
      endX: 41060,
      label: 'EMP · LOW-G GLIDE',
    },
  ];

  // 2 Rocking Space-Time Camera Tide zones (±26° warm-up in Zone 2, full ±40° in Zone 4!)
  const cameraTiltZones: CameraTiltZone[] = [
    {
      startX: Math.round(18.0 * barPx), // 13,500 px
      endX: Math.round(24.5 * barPx), // 18,375 px
      maxAngleDeg: 26,
      omega: 1.55,
      fadePx: 500,
      label: 'CAMERA TILT ±26°',
    },
    {
      startX: Math.round(40.0 * barPx), // 30,000 px
      endX: Math.round(51.0 * barPx), // 38,250 px
      maxAngleDeg: 40,
      omega: 1.35,
      fadePx: 620,
      label: 'GRAVITY TIDE ±40°',
    },
  ];

  // ==================== CHECKPOINTS (4 evenly spaced with clean approach & spawn) ====================
  const checkpoints: Checkpoint[] = [
    { index: 0, x: Math.round(13 * barPx), label: 'CP 1', zoneName: 'MICRO-GRAVITY', activated: false, spawnY: 222 },
    { index: 1, x: Math.round(26 * barPx), label: 'CP 2', zoneName: 'TIDAL SHEAR', activated: false, spawnY: 222 },
    { index: 2, x: Math.round(39 * barPx), label: 'CP 3', zoneName: 'WARP VORTEX', activated: false, spawnY: 222 },
    { index: 3, x: Math.round(52 * barPx), label: 'CP 4', zoneName: 'EVENT HORIZON', activated: false, spawnY: 222 },
  ];

  const addFloorRidge = (x: number, w: number, h: number): void => {
    movingObstacles.push({
      id: nextMovingId++,
      type: 'block',
      x,
      y: 0,
      w,
      h,
    });
  };

  // ==================== ZONE 1: COLLAPSE (Bars 0–13, 1.0G + EMP Canyon 1 + Shard 1) ====================
  b.flightGate(2, 0, 3.2, 4.1, 1.15);
  b.flightGate(3, 0.5, 5.2, 3.9, 1.15);
  b.floatingIsland(4, 0, 4.2, 1.2, 2.0);
  addOscGate(4, 3.2, 4.1, 1.5, 5.4, 2.1, 0.4);
  addOscBlock(6, 0.5, 1.6, 6.2, 2.2, 2.5, 1.2);

  // Clean climb runway into EMP Canyon 1 (x = 5,850 .. 6,210): floor ridge forces high entry glide
  addFloorRidge(5900, 260, 72);

  // Post-EMP recovery + Fuel Cell 1 (x = 7,680, y = 330) + Shard 1 (x = 8,625, y = 348)
  b.flightGate(9, 1.2, 4.4, 4.0, 1.15);
  addOscGate(10, 3.2, 4.1, 1.6, 5.4, 2.2, 2.1);
  b.floorPillar(11, 3.6, 3.4, 1.15); // leaves upper lane wide open for Shard 1 & CP 1

  // ==================== ZONE 2: MICRO-GRAVITY (Bars 13–26, 0.58G + Camera Rock ±26°) ====================
  b.flightGate(14, 0.8, 3.6, 4.2, 1.15);
  b.flightGate(15, 1.4, 5.4, 4.1, 1.15);
  b.ceilingPillar(16, 1.8, 3.6, 1.2);
  addOscGate(17, 0.8, 4.2, 1.6, 5.3, 1.9, 0.8);

  // Camera Rocking Tide 1 (Bars 18.0 – 24.5, ±26°) — smooth wide moving & static weave
  b.flightGate(18, 2.0, 3.4, 4.3, 1.15);
  addOscBlock(19, 2.4, 1.8, 6.4, 2.1, 2.1, 0.3);
  addOscGate(20, 3.0, 4.3, 1.5, 5.3, 2.0, 1.9);
  b.flightGate(22, 1.0, 2.4, 4.3, 1.15); // clean lower-mid channel past Fuel Cell 2 (x = 16,320, y = 154)
  addOscGate(23, 2.2, 4.2, 1.7, 5.3, 2.1, 3.2);
  b.floatingIsland(24, 3.0, 4.6, 1.1, 1.8);

  // ==================== ZONE 3: TIDAL SHEAR (Bars 26–39, 1.38G Heavy-G + Shard 2 + EMP Canyon 2) ====================
  b.flightGate(27, 0.6, 4.2, 4.1, 1.15);
  b.flightGate(28, 1.4, 2.2, 4.0, 1.15);
  addOscGate(29, 1.8, 4.1, 1.5, 5.3, 2.3, 0.6);
  // Lower lane opens cleanly for Shard 2 (x = 22,500, y = 148)
  b.ceilingPillar(30, 0.2, 4.2, 1.15);
  b.flightGate(31, 1.2, 5.2, 4.0, 1.15);
  addOscBlock(32, 1.6, 1.5, 6.2, 2.2, 2.6, 2.0);
  // Fuel Cell 3 sits cleanly at x = 24,960 (Bar 33.28), y = 336 — open climb lead-in to EMP Canyon 2!
  b.floorPillar(33, 3.6, 3.0, 1.15);

  // EMP Canyon 2 under Heavy-G (x = 26,600 .. 26,940): low floor barrier requires high climb entry
  addFloorRidge(26650, 240, 64);

  // Post-EMP recovery before CP 3
  b.flightGate(37, 0.8, 3.6, 4.1, 1.15);
  addOscGate(38, 0.4, 4.2, 1.6, 5.2, 2.0, 1.4);

  // ==================== ZONE 4: WARP VORTEX (Bars 39–52, Full ±40° Singularity Camera Rock!) ====================
  b.flightGate(40, 1.2, 3.6, 4.3, 1.15);
  addOscGate(41, 2.2, 4.3, 1.5, 5.3, 1.85, 0.2);
  addOscBlock(42, 3.2, 1.8, 6.4, 2.1, 2.2, 1.5);
  b.flightGate(43, 3.6, 5.0, 4.3, 1.15);
  // Fuel Cell 4 at x = 33,600 (Bar 44.8), y = 152
  b.ceilingPillar(45, 0.4, 4.0, 1.15);
  addOscGate(46, 0.8, 4.3, 1.4, 5.3, 1.95, 2.6);
  addOscBlock(47, 1.8, 1.6, 6.4, 2.2, 2.3, 0.9);
  addOscGate(48, 2.8, 4.3, 1.5, 5.2, 2.05, 3.8);
  b.flightGate(49, 3.6, 3.2, 4.3, 1.15);
  addOscGate(50, 3.4, 4.3, 1.6, 5.3, 1.9, 1.1);

  // ==================== ZONE 5: EVENT HORIZON FINALE (Bars 52–64, Low-G EMP Glide -> Heavy-G Sprint!) ====================
  b.flightGate(53, 0.4, 4.6, 4.2, 1.15);

  // EMP Canyon 3 under 0.60G Low-G (x = 40,600 .. 41,060): long soaring parabolic glide over ridge
  addFloorRidge(40660, 340, 76);

  // Fuel Cell 5 at x = 41,760 (Bar 55.68), y = 326
  b.floorPillar(56, 1.2, 3.4, 1.15);

  // Heavy-G 1.35G final sprint + Shard 3 (x = 44,400, y = 338) + moving gates to Finish Portal!
  addOscGate(57, 3.2, 4.1, 1.5, 5.3, 2.2, 0.5);
  b.floorPillar(58, 3.6, 3.6, 1.15); // sweeps you upward toward Shard 3 at x = 44,400
  addOscBlock(59, 3.6, 1.6, 6.2, 2.2, 2.5, 1.8);
  addOscGate(60, 3.4, 4.1, 1.6, 5.3, 2.3, 2.9);
  b.flightGate(61, 3.6, 3.8, 4.2, 1.15);

  const built = b.build();
  const obstacles: Obstacle[] = [...built.obstacles, ...movingObstacles].sort((a, c) => a.x - c.x);

  // 5 Plasma Fuel Cells spaced at normalized u = 0.16, 0.34, 0.52, 0.70, 0.87 (zero obstacle overlap)
  const fuelCells: FuelCell[] = [
    { id: 1, x: 7680, y: 330, collected: false },
    { id: 2, x: 16320, y: 154, collected: false },
    { id: 3, x: 24960, y: 336, collected: false },
    { id: 4, x: 33600, y: 152, collected: false },
    { id: 5, x: 41760, y: 326, collected: false },
  ];

  // 3 Golden Singularity Star Shards (collect all 3 to earn +1 Extra Life!)
  const lifeShards: LifeShard[] = [
    { id: 1, x: 8625, y: 348, collected: false },
    { id: 2, x: 22500, y: 148, collected: false },
    { id: 3, x: 44400, y: 338, collected: false },
  ];

  return {
    id: 'level-10',
    number: 10,
    name: '10 // EVENT HORIZON',
    subtitle: '2:00 · Variable Gravity · EMP No-Booster Glides · Rocking Camera · 3 Extra-Life Shards',
    difficulty: 'SINGULARITY',
    mode: 'flight',
    worldTheme: 'event-horizon',
    musicTrack: 'event-horizon',
    flightConfig: LEVEL_10_FLIGHT_CONFIG,
    gravityZones,
    noBoosterZones,
    cameraTiltZones,
    fuelConfig: { totalBurnTanks: 1.75, cellRefill: 0.34 },
    fuelCells,
    lifeShards,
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

export const LEVEL_10: LevelDefinition = buildLevel10();
