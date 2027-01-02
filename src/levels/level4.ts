import type { FlightPhysicsConfig, LevelDefinition, ZoneTheme } from '../types';
import { DEFAULT_MAX_LIVES, LevelBuilder, TILE } from './builder';

const BPM = 132;
const SPEED = 390; // px/sec — crisp, readable pace for tap-to-flip gravity arcs
const TOTAL_BARS = 50; // 50 bars at 132 BPM = 90.9 seconds (~1:31)
const DURATION_SECONDS = (TOTAL_BARS * 4 * 60) / BPM;
const LENGTH_PX = Math.round(SPEED * DURATION_SECONDS); // 35,455 px
const CEILING_TILES = 11;
const CEILING_HEIGHT_PX = CEILING_TILES * TILE; // 484 px

const LEVEL_4_FLIGHT_CONFIG: FlightPhysicsConfig = {
  controlMode: 'gravity-flip',
  gravity: 1320, // responsive curved swingcopter-style gravity arcs
  thrustAccel: 0, // unused in gravity-flip mode
  gravityDirection: 1, // starts pulling downward; each Space press inverts gravity
  flipBrakeFactor: 0.55, // crisp turnaround braking when reversing momentum
  maxVyUp: 350,
  maxVyDown: -350,
  ceilingHeightPx: CEILING_HEIGHT_PX,
  spawnY: Math.round(CEILING_HEIGHT_PX * 0.5) - 20, // 222 px dead-centre hover
  lethalBounds: true,
};

function buildLevel4(): LevelDefinition {
  const b = new LevelBuilder(BPM, SPEED);

  // =========================================================================
  // ZONE 1: POLARITY GATE (Bars 0–13 | 0:00 – 0:24)
  // Open runway to feel tap-to-flip gravity, alternating gates, crystal spires & Split 1
  // =========================================================================
  b.floorPillar(2, 2, 3.0);
  b.ceilingPillar(4, 0, 3.0, CEILING_TILES);
  b.flightGate(5, 2, 3.5, 4.25, CEILING_TILES);

  // Flowing gravity-flip crystal cavern pair
  b.stalactite(7, 0, 4.5, CEILING_TILES, 2.8);
  b.stalagmite(7, 2.6, 4.5, 2.8);

  b.flightGate(9, 0, 2.5, 4.0, CEILING_TILES);

  // Dual-Route Split 1 (~22%): Easy = wide lower corridor; Hard = upper weave -> CP 1
  b.splitRoute({
    bar: 11,
    beat: 0,
    lengthTiles: 24,
    hardLane: 'upper',
    hardGapTiles: 3.6,
    checkpointIndex: 0,
    zoneName: 'PHASE SLALOM',
    ceilingTiles: CEILING_TILES,
  });

  // =========================================================================
  // ZONE 2: PHASE SLALOM (Bars 13–26 | 0:24 – 0:47)
  // Sweeping gravity waves, choice prism islands, steady oscillation tunnel & Midpoint CP 2
  // =========================================================================
  b.flightGate(14, 1, 4.75, 4.0, CEILING_TILES);
  b.flightGate(15, 3, 2.0, 4.0, CEILING_TILES);
  b.floatingIsland(17, 1, 4.5, 3.0, 2.0);
  b.flightGate(18, 3, 5.25, 3.75, CEILING_TILES);

  // Sustained gravity-oscillation prism tunnel (3.35 tiles tall, 11 tiles long)
  b.flightTunnel(20, 1, 3.75, 3.35, 11, CEILING_TILES);

  b.flightGate(22, 2, 2.25, 3.75, CEILING_TILES);
  b.flightGate(23, 3, 4.5, 3.75, CEILING_TILES);

  // Standard full-height midpoint checkpoint (CP 2) with clean approach & respawn runway
  b.checkpoint(1, 25, 'PRISM BIFURCATION');

  // =========================================================================
  // ZONE 3: PRISM BIFURCATION (Bars 26–38 | 0:47 – 1:09)
  // Staggered spires, dual-elevation slalom, and Split 2 (hard lower lane -> CP 3)
  // =========================================================================
  b.stalagmite(26, 2, 4.7, 2.8);
  b.stalactite(27, 0.8, 4.7, CEILING_TILES, 2.8);

  b.flightGate(28, 2, 2.25, 3.75, CEILING_TILES);
  b.flightGate(29, 3, 5.0, 3.75, CEILING_TILES);
  b.floatingIsland(31, 0, 5.75, 2.75, 2.0);
  b.floatingIsland(32, 1, 2.5, 2.75, 2.0);

  // Dual-Route Split 2 (~68%): Easy = wide upper corridor; Hard = lower weave -> CP 3
  b.splitRoute({
    bar: 34,
    beat: 0,
    lengthTiles: 24,
    hardLane: 'lower',
    hardGapTiles: 3.5,
    checkpointIndex: 2,
    zoneName: 'SINGULARITY FINALE',
    ceilingTiles: CEILING_TILES,
  });

  // =========================================================================
  // ZONE 4: SINGULARITY FINALE (Bars 38–50 | 1:09 – 1:31)
  // High-tempo flip slalom, climax prism tunnel, crystal gate & Finish Portal sprint
  // =========================================================================
  b.flightGate(37, 2, 4.5, 3.75, CEILING_TILES);
  b.flightGate(38, 3, 2.0, 3.75, CEILING_TILES);

  // Final precision gravity-flip corridor (3.2 tiles tall, 12 tiles long)
  b.flightTunnel(40, 1, 4.0, 3.2, 12, CEILING_TILES);

  // Final crystalline spire pair before the closing gauntlet
  b.stalactite(42, 0.6, 4.7, CEILING_TILES, 2.8);
  b.stalagmite(42, 3.2, 4.7, 2.8);

  b.flightGate(44, 1, 2.25, 3.75, CEILING_TILES);
  b.flightGate(45, 2, 5.0, 3.75, CEILING_TILES);
  b.floatingIsland(46, 3, 4.5, 3.0, 2.0);
  b.flightGate(48, 0, 3.5, 4.0, CEILING_TILES);

  const zones: ZoneTheme[] = [
    {
      startX: b.xAt(0),
      name: 'POLARITY GATE',
      skyTop: '#080417',
      skyBottom: '#1c0c3c',
      horizonGlow: 'rgba(192, 132, 252, 0.34)',
      gridColor: '#a855f7',
      accent: '#ff4fd8',
      accentSecondary: '#00f5d4',
    },
    {
      startX: b.xAt(13),
      name: 'PHASE SLALOM',
      skyTop: '#0b041c',
      skyBottom: '#230d45',
      horizonGlow: 'rgba(255, 79, 216, 0.32)',
      gridColor: '#c084fc',
      accent: '#00f5d4',
      accentSecondary: '#ffbe0b',
    },
    {
      startX: b.xAt(25),
      name: 'PRISM BIFURCATION',
      skyTop: '#07061b',
      skyBottom: '#191348',
      horizonGlow: 'rgba(0, 245, 212, 0.32)',
      gridColor: '#818cf8',
      accent: '#e879f9',
      accentSecondary: '#38e8ff',
    },
    {
      startX: b.xAt(37),
      name: 'SINGULARITY FINALE',
      skyTop: '#0d0418',
      skyBottom: '#290c3e',
      horizonGlow: 'rgba(255, 190, 11, 0.34)',
      gridColor: '#f472b6',
      accent: '#ffbe0b',
      accentSecondary: '#00f5d4',
    },
  ];

  const built = b.build();

  return {
    id: 'level-4',
    number: 4,
    name: '04 // PHASE RIFT',
    subtitle: 'Gravity-Flip Flight · Void Prism',
    difficulty: 'GRAVITY FLIP',
    mode: 'flight',
    worldTheme: 'void-prism',
    musicTrack: 'phase-rift',
    flightConfig: LEVEL_4_FLIGHT_CONFIG,
    routeMarkers: built.routeMarkers,
    bpm: BPM,
    speed: SPEED,
    durationSeconds: DURATION_SECONDS,
    lengthPx: LENGTH_PX,
    maxLives: DEFAULT_MAX_LIVES,
    checkpoints: built.checkpoints, // CP 1 (Hard Split 1), CP 2 (Midpoint), CP 3 (Hard Split 2)
    fuelConfig: { totalBurnTanks: 1.75, cellRefill: 0.34 },
    fuelCells: [
      { id: 1, x: 5673, y: 338, collected: false },
      { id: 2, x: 12055, y: 148, collected: false },
      { id: 3, x: 18437, y: 344, collected: false },
      { id: 4, x: 25259, y: 154, collected: false },
      { id: 5, x: 30846, y: 332, collected: false },
    ],
    zones,
    obstacles: built.obstacles,
  };
}

export const LEVEL_4: LevelDefinition = buildLevel4();
