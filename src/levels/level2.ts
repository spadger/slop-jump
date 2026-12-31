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
  // 3-second open hover runway, then bold high-to-low introductory pillars & gates
  // =========================================================================
  b.floorPillar(1, 2, 3.6);
  b.ceilingPillar(2, 2, 4.4, CEILING_TILES);
  b.floorPillar(3, 1, 5.0);
  b.flightGate(4, 0, 0.85, 4.2, CEILING_TILES); // very low floor-skimming gate
  b.flightGate(5, 0, 6.1, 4.1, CEILING_TILES);  // big climb to very high ceiling gate
  b.ceilingPillar(6, 0, 5.2, CEILING_TILES);
  b.flightGate(6, 3, 0.75, 4.1, CEILING_TILES); // deep dive to very low gate
  b.flightGate(7, 3, 6.25, 4.0, CEILING_TILES); // steep rise back to very high gate
  b.floatingIsland(8, 2, 4.5, 2.5, 2.1);
  b.flightGate(9, 1, 0.9, 4.0, CEILING_TILES);  // drop low exiting Zone 1

  // =========================================================================
  // ZONE 2: PLASMA CONDUIT (Bars 10–20 | 0:20 – 0:40)
  // Sweeping high/low altitude swings across the full 11-tile corridor + islands
  // =========================================================================
  b.flightGate(10, 1, 6.3, 3.9, CEILING_TILES);  // soaring high gate
  b.floorPillar(11, 0, 5.4);
  b.flightGate(11, 3, 0.7, 3.9, CEILING_TILES);  // plunging low gate
  b.ceilingPillar(12, 2, 5.4, CEILING_TILES);
  b.flightGate(13, 1, 6.4, 3.85, CEILING_TILES); // high ridge gate

  // Staggered floating forge monoliths forcing a crisp high/low choice
  b.floatingIsland(14, 0, 6.2, 2.6, 2.1);
  b.floatingIsland(14, 3, 1.8, 2.4, 2.1);

  b.flightGate(15, 3, 6.35, 3.75, CEILING_TILES); // high gate after low island
  b.flightGate(16, 3, 0.75, 3.75, CEILING_TILES); // dive all the way to the molten floor
  b.floorPillar(17, 2, 5.6);
  b.ceilingPillar(18, 1, 5.5, CEILING_TILES);
  b.flightGate(18, 3, 0.85, 3.75, CEILING_TILES); // low floor skimmer
  b.flightGate(19, 3, 6.45, 3.75, CEILING_TILES); // rocket up to ceiling gate

  // =========================================================================
  // ZONE 3: SOLAR CORE (Bars 20–30 | 0:40 – 1:00)
  // Dramatic high/low weaves, stepped high/low conduit chambers & finish glide
  // =========================================================================
  b.flightGate(20, 3, 0.75, 3.75, CEILING_TILES); // plunge low
  b.flightGate(21, 3, 6.5, 3.65, CEILING_TILES);  // surge high
  b.floorPillar(22, 1, 5.2);
  b.flightGate(22, 3, 0.7, 3.65, CEILING_TILES);  // deep low gate
  b.ceilingPillar(23, 2, 5.3, CEILING_TILES);

  // Stepped plasma conduit tunnel: very low entry chamber -> very high exit chamber
  b.flightGate(24, 0, 1.0, 3.75, CEILING_TILES, 3.4);
  b.flightGate(25, 1, 6.2, 3.75, CEILING_TILES, 3.4);

  // Staggered extreme islands & final high/low punch into the Finish Portal
  b.floatingIsland(26, 2, 6.8, 2.3, 2.0);
  b.floatingIsland(27, 0, 1.6, 2.3, 2.0);
  b.flightGate(27, 3, 6.4, 3.7, CEILING_TILES);
  b.flightGate(28, 3, 0.9, 3.8, CEILING_TILES);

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
