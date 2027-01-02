import type { FlightPhysicsConfig, LevelDefinition, ZoneTheme } from '../types';
import { DEFAULT_MAX_LIVES, LevelBuilder, TILE } from './builder';

const BPM = 136;
const SPEED = 400; // px/sec — crisp high-altitude inverted flight pace
const TOTAL_BARS = 51; // 51 bars at 136 BPM = exactly 90.0 seconds (1:30)
const DURATION_SECONDS = (TOTAL_BARS * 4 * 60) / BPM;
const LENGTH_PX = Math.round(SPEED * DURATION_SECONDS); // 36,000 px
const CEILING_TILES = 11;
const CEILING_HEIGHT_PX = CEILING_TILES * TILE; // 484 px

const LEVEL_3_FLIGHT_CONFIG: FlightPhysicsConfig = {
  gravity: 1050, // pulls UPWARD toward the ceiling because gravityDirection = -1
  thrustAccel: 2550, // holding Space fires top thruster to push DOWNWARD (-1500 net)
  gravityDirection: -1, // UPSIDE-DOWN GRAVITY
  maxVyUp: 340,
  maxVyDown: -390,
  ceilingHeightPx: CEILING_HEIGHT_PX,
  spawnY: Math.round(CEILING_HEIGHT_PX * 0.5) - 20, // 222 px dead-centre hover
  lethalBounds: true,
};

function buildLevel3(): LevelDefinition {
  const b = new LevelBuilder(BPM, SPEED);

  // =========================================================================
  // ZONE 1: GLACIAL ENTRY (Bars 0–13 | 0:00 – 0:23)
  // Introduces upside-down gravity, first tight cryo tunnel, and Split Route 1
  // =========================================================================
  b.ceilingPillar(2, 2, 3.0, CEILING_TILES);
  b.floorPillar(4, 0, 3.0);
  b.flightGate(5, 1, 3.5, 4.0, CEILING_TILES);

  // Tunnel 1: steady high-mid tight altitude corridor (2.85 tiles tall, 12 tiles long)
  b.flightTunnel(6, 3, 4.5, 2.85, 12, CEILING_TILES);

  // Gap 1 fill: large staggered stalactite + stalagmite pair after Tunnel 1
  b.stalactite(8, 0, 4.6, CEILING_TILES, 2.8);
  b.stalagmite(8, 2.4, 4.6, 2.8);

  b.flightGate(9, 1, 2.25, 3.75, CEILING_TILES);

  // Dual-Route Split 1 (~22%): Easy = wide lower corridor; Hard = short upper weave -> CP 1
  b.splitRoute({
    bar: 11,
    beat: 0,
    lengthTiles: 24,
    hardLane: 'upper',
    hardGapTiles: 3.6,
    checkpointIndex: 0,
    zoneName: 'CRYSTAL TUNNELS',
    ceilingTiles: CEILING_TILES,
  });

  // =========================================================================
  // ZONE 2: CRYSTAL TUNNELS (Bars 13–27 | 0:23 – 0:48)
  // Slalom gates, 2-stage stepped tight tunnel, and Split Route 2 (flipped hard lane)
  // =========================================================================
  b.flightGate(14, 2, 5.0, 3.75, CEILING_TILES);
  b.flightGate(16, 0, 2.0, 3.75, CEILING_TILES);
  b.floatingIsland(17, 2, 4.5, 3.0, 2.0);

  // Tunnel 2: 2-stage stepped cryo conduit (high tight lane -> controlled drop -> lower tight lane)
  b.flightTunnel(19, 1, 5.5, 2.75, 11, CEILING_TILES);
  b.flightTunnel(20, 2, 3.25, 2.75, 12, CEILING_TILES);

  b.flightGate(22, 3, 4.75, 3.75, CEILING_TILES);

  // Dual-Route Split 2 (~48%): Easy = wide upper corridor; Hard = short lower weave -> CP 2
  b.splitRoute({
    bar: 24,
    beat: 2,
    lengthTiles: 24,
    hardLane: 'lower',
    hardGapTiles: 3.45,
    checkpointIndex: 1,
    zoneName: 'BIFURCATION RIFT',
    ceilingTiles: CEILING_TILES,
  });

  // =========================================================================
  // ZONE 3: BIFURCATION RIFT (Bars 27–39 | 0:48 – 1:09)
  // Staggered stalactite + stalagmite cavern gap, elevation swings & Split Route 3
  // =========================================================================
  // Gap 2 fill (leaves ~540 px clean respawn runway after CP 2 at Bar 26.04)
  b.stalactite(26, 3.2, 4.8, CEILING_TILES, 2.8);
  b.stalagmite(27, 1.6, 4.8, 2.8);

  b.flightGate(28, 0, 2.25, 3.75, CEILING_TILES);
  b.flightGate(29, 1, 4.75, 3.75, CEILING_TILES);
  b.flightGate(30, 2, 2.0, 3.5, CEILING_TILES);
  b.floatingIsland(31, 3, 6.0, 2.5, 2.0);
  b.floatingIsland(33, 0, 2.5, 2.5, 2.0);
  b.flightGate(34, 1, 4.0, 3.5, CEILING_TILES);

  // Dual-Route Split 3 (~71%): Easy = wide lower corridor; Hard = upper weave -> CP 3
  b.splitRoute({
    bar: 36,
    beat: 0,
    lengthTiles: 26,
    hardLane: 'upper',
    hardGapTiles: 3.3,
    checkpointIndex: 2,
    zoneName: 'ABSOLUTE ZERO',
    ceilingTiles: CEILING_TILES,
  });

  // =========================================================================
  // ZONE 4: ABSOLUTE ZERO (Bars 39–51 | 1:09 – 1:30)
  // Climax precision cryo tunnel, crisp exit gates, and triumphant finish glide
  // =========================================================================
  b.flightGate(39, 3, 5.25, 3.5, CEILING_TILES);

  // Tunnel 3: longest & tightest sustained altitude tunnel (2.6 tiles tall, 14 tiles long)
  b.flightTunnel(41, 1, 3.75, 2.6, 14, CEILING_TILES);

  // Gap 3 fill: large stalagmite + stalactite pair after Tunnel 3
  b.stalagmite(42, 2.6, 4.9, 2.8);
  b.stalactite(43, 1.2, 4.9, CEILING_TILES, 2.8);

  b.flightGate(44, 0, 2.0, 3.5, CEILING_TILES);
  b.flightGate(45, 1, 5.25, 3.5, CEILING_TILES);
  b.flightGate(46, 2, 3.25, 3.5, CEILING_TILES);
  b.floatingIsland(47, 3, 4.5, 3.0, 2.0);
  b.flightGate(49, 0, 3.75, 3.75, CEILING_TILES);

  const zones: ZoneTheme[] = [
    {
      startX: b.xAt(0),
      name: 'GLACIAL ENTRY',
      skyTop: '#040a18',
      skyBottom: '#0b223d',
      horizonGlow: 'rgba(56, 232, 255, 0.30)',
      gridColor: '#22d3ee',
      accent: '#38e8ff',
      accentSecondary: '#818cf8',
    },
    {
      startX: b.xAt(13),
      name: 'CRYSTAL TUNNELS',
      skyTop: '#050b1f',
      skyBottom: '#10284c',
      horizonGlow: 'rgba(103, 232, 249, 0.34)',
      gridColor: '#38bdf8',
      accent: '#67e8f9',
      accentSecondary: '#a78bfa',
    },
    {
      startX: b.xAt(27),
      name: 'BIFURCATION RIFT',
      skyTop: '#090920',
      skyBottom: '#1b1d4f',
      horizonGlow: 'rgba(129, 140, 248, 0.36)',
      gridColor: '#6366f1',
      accent: '#5eead4',
      accentSecondary: '#c084fc',
    },
    {
      startX: b.xAt(39),
      name: 'ABSOLUTE ZERO',
      skyTop: '#040714',
      skyBottom: '#0e2d4a',
      horizonGlow: 'rgba(186, 248, 255, 0.40)',
      gridColor: '#06b6d4',
      accent: '#a5f3fc',
      accentSecondary: '#60a5fa',
    },
  ];

  const built = b.build();

  return {
    id: 'level-3',
    number: 3,
    name: '03 // CRYO INVERSION',
    subtitle: 'Inverted Flight · Cryo Spire',
    difficulty: 'INVERTED FLIGHT',
    mode: 'flight',
    worldTheme: 'cryo-spire',
    musicTrack: 'cryo-spire',
    flightConfig: LEVEL_3_FLIGHT_CONFIG,
    routeMarkers: built.routeMarkers,
    bpm: BPM,
    speed: SPEED,
    durationSeconds: DURATION_SECONDS,
    lengthPx: LENGTH_PX,
    maxLives: DEFAULT_MAX_LIVES,
    checkpoints: built.checkpoints, // 3 optional checkpoints gated behind the hard split routes
    zones,
    fuelConfig: { totalBurnTanks: 1.75, cellRefill: 0.34 },
    fuelCells: [
      { id: 1, x: 5760, y: 159, collected: false },
      { id: 2, x: 12240, y: 336, collected: false },
      { id: 3, x: 18720, y: 148, collected: false },
      { id: 4, x: 25200, y: 342, collected: false },
      { id: 5, x: 31320, y: 156, collected: false },
    ],
    obstacles: built.obstacles,
  };
}

export const LEVEL_3: LevelDefinition = buildLevel3();
