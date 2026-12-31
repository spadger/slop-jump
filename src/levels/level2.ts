import type { FlightPhysicsConfig, LevelDefinition, ZoneTheme } from '../types';
import { DEFAULT_MAX_LIVES, LevelBuilder, TILE } from './builder';

const BPM = 120;
const SPEED = 380; // px/sec — readable flight pace
const TOTAL_BARS = 30; // 30 bars at 120 BPM = exactly 60.0 seconds (1:00)
const DURATION_SECONDS = (TOTAL_BARS * 4 * 60) / BPM;
const LENGTH_PX = Math.round(SPEED * DURATION_SECONDS); // 22,800 px
const CEILING_TILES = 11;
const CEILING_HEIGHT_PX = CEILING_TILES * TILE; // 484 px (taller flight corridor)

const LEVEL_2_FLIGHT_CONFIG: FlightPhysicsConfig = {
  gravity: 1050, // px/sec^2 downward pull (unchanged)
  thrustAccel: 2550, // px/sec^2 stronger booster thrust (+1500 net climb)
  maxVyUp: 390,
  maxVyDown: -340,
  ceilingHeightPx: CEILING_HEIGHT_PX,
  spawnY: Math.round(CEILING_HEIGHT_PX * 0.45), // 218 px mid-air hover start
  lethalBounds: true, // Ground and ceiling are both lethal obstacles
};

function buildLevel2(): LevelDefinition {
  const b = new LevelBuilder(BPM, SPEED);

  // =========================================================================
  // ZONE 1: SMELTER APPROACH (Bars 0–10 | 0:00 – 0:20)
  // 3-second open hover runway, then steady introductory pillars, gates & island
  // =========================================================================
  b.floorPillar(1, 2, 2.8);
  b.ceilingPillar(2, 2, 3.1, CEILING_TILES);
  b.floorPillar(3, 1, 3.4);
  b.flightGate(4, 0, 2.5, 4.5, CEILING_TILES);
  b.flightGate(4, 3, 4.25, 4.25, CEILING_TILES);
  b.ceilingPillar(5, 3, 3.6, CEILING_TILES);
  b.flightGate(6, 2, 2.0, 4.25, CEILING_TILES);
  b.flightGate(7, 1, 4.0, 4.0, CEILING_TILES);
  b.floatingIsland(8, 0, 4.6, 2.6, 2.0);
  b.flightGate(8, 3, 2.5, 4.0, CEILING_TILES);
  b.floorPillar(9, 2, 3.6);

  // =========================================================================
  // ZONE 2: PLASMA CONDUIT (Bars 10–20 | 0:20 – 0:40)
  // Rising & diving slalom waves across the 11-tile sky + floating forge islands
  // =========================================================================
  b.flightGate(10, 1, 4.5, 4.0, CEILING_TILES);
  b.floorPillar(11, 0, 3.8);
  b.flightGate(11, 3, 1.75, 4.0, CEILING_TILES);
  b.ceilingPillar(12, 2, 4.0, CEILING_TILES);
  b.flightGate(13, 1, 4.8, 3.9, CEILING_TILES);

  // Staggered floating forge monoliths with clear upper & lower lanes
  b.floatingIsland(14, 0, 4.75, 2.8, 2.1);
  b.floatingIsland(14, 3, 2.6, 2.4, 2.0);

  b.flightGate(15, 3, 4.5, 3.75, CEILING_TILES);
  b.flightGate(16, 2, 2.0, 3.75, CEILING_TILES);
  b.floorPillar(17, 1, 4.1);
  b.ceilingPillar(18, 0, 4.4, CEILING_TILES);
  b.flightGate(18, 3, 3.4, 3.75, CEILING_TILES);
  b.flightGate(19, 2, 5.0, 3.75, CEILING_TILES);

  // =========================================================================
  // ZONE 3: SOLAR CORE (Bars 20–30 | 0:40 – 1:00)
  // Tighter rhythmic weaves, stepped conduit tunnel, staggered islands & finish glide
  // =========================================================================
  b.flightGate(20, 1, 2.2, 3.75, CEILING_TILES);
  b.flightGate(21, 0, 4.75, 3.65, CEILING_TILES);
  b.floorPillar(21, 3, 4.0);
  b.flightGate(22, 2, 2.4, 3.6, CEILING_TILES);
  b.ceilingPillar(23, 1, 4.2, CEILING_TILES);

  // Stepped steady-hover plasma conduit tunnel (2 offset wide chambers)
  b.flightGate(23, 3, 3.0, 3.75, CEILING_TILES, 3.5);
  b.flightGate(25, 0, 4.35, 3.75, CEILING_TILES, 3.5);

  // Staggered forge islands & final gates for a lively S-curve finale
  b.floatingIsland(26, 1, 6.25, 2.4, 2.0);
  b.floatingIsland(26, 3, 2.25, 2.4, 2.0);
  b.flightGate(27, 2, 4.25, 3.75, CEILING_TILES);
  b.floatingIsland(28, 1, 4.5, 2.2, 1.9);
  b.flightGate(28, 3, 3.5, 3.75, CEILING_TILES);

  const zones: ZoneTheme[] = [
    {
      startX: b.xAt(0),
      name: 'SMELTER APPROACH',
      skyTop: '#14070a',
      skyBottom: '#2d110b',
      horizonGlow: 'rgba(255, 159, 28, 0.34)',
      gridColor: '#d97706',
      accent: '#ff9f1c',
      accentSecondary: '#ff4d2e',
    },
    {
      startX: b.xAt(10),
      name: 'PLASMA CONDUIT',
      skyTop: '#1a0806',
      skyBottom: '#3e160a',
      horizonGlow: 'rgba(255, 190, 11, 0.38)',
      gridColor: '#ea580c',
      accent: '#ffbe0b',
      accentSecondary: '#ff3b1f',
    },
    {
      startX: b.xAt(20),
      name: 'SOLAR CORE',
      skyTop: '#17080e',
      skyBottom: '#471c08',
      horizonGlow: 'rgba(255, 209, 102, 0.44)',
      gridColor: '#f59e0b',
      accent: '#ffd166',
      accentSecondary: '#ff5722',
    },
  ];

  const built = b.build();

  return {
    id: 'level-2',
    number: 2,
    name: '02 // SOLAR FORGE',
    subtitle: 'Thruster Flight · Solar Forge',
    difficulty: 'FLIGHT INTRO',
    mode: 'flight',
    worldTheme: 'solar-forge',
    musicTrack: 'solar-forge',
    flightConfig: LEVEL_2_FLIGHT_CONFIG,
    bpm: BPM,
    speed: SPEED,
    durationSeconds: DURATION_SECONDS,
    lengthPx: LENGTH_PX,
    maxLives: DEFAULT_MAX_LIVES,
    checkpoints: [], // 0 checkpoints by design for this 1-minute flight level
    zones,
    obstacles: built.obstacles,
  };
}

export const LEVEL_2: LevelDefinition = buildLevel2();
