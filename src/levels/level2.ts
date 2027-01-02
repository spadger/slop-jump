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

  /**
   * Closely spaced sequence of block-pair ribs whose openings climb and dip to
   * form a smooth undulating forge tunnel.
   */
  const undulatingTunnel = (
    startBar: number,
    startBeat: number,
    gapBottoms: number[],
    gapHeightTiles: number,
    stepBeats = 0.62,
    ribWidthTiles = 1.65,
  ) => {
    for (let i = 0; i < gapBottoms.length; i++) {
      b.flightGate(
        startBar,
        startBeat + i * stepBeats,
        gapBottoms[i],
        gapHeightTiles,
        CEILING_TILES,
        ribWidthTiles,
      );
    }
  };

  // =========================================================================
  // ZONE 1: SMELTER APPROACH (Bars 0–10 | 0:00 – 0:20)
  // 3-second open hover runway, bold high/low gates, then rising/cresting tunnel 1
  // =========================================================================
  b.floorPillar(1, 2, 3.6);
  b.ceilingPillar(2, 2, 4.4, CEILING_TILES);
  b.floorPillar(3, 1, 5.0);
  b.flightGate(4, 0, 0.85, 4.2, CEILING_TILES); // very low floor-skimming gate
  b.flightGate(5, 0, 6.1, 4.1, CEILING_TILES);  // big climb to very high ceiling gate
  b.ceilingPillar(6, 0, 5.2, CEILING_TILES);

  // Tunnel 1: 7 closely spaced ribs arching smoothly low -> high -> mid (Bars 6.75–8.6)
  undulatingTunnel(6, 3, [1.6, 2.4, 3.4, 4.5, 5.4, 4.6, 3.6], 3.75);

  b.flightGate(9, 2, 0.9, 4.0, CEILING_TILES);  // drop low exiting Zone 1

  // =========================================================================
  // ZONE 2: PLASMA CONDUIT (Bars 10–20 | 0:20 – 0:40)
  // Sweeping high/low gates, staggered islands, and S-wave tunnel 2
  // =========================================================================
  b.flightGate(10, 2, 6.3, 3.9, CEILING_TILES);  // soaring high gate
  b.floorPillar(11, 1, 5.4);
  b.flightGate(12, 0, 0.7, 3.9, CEILING_TILES);  // plunging low gate
  b.ceilingPillar(12, 3, 5.4, CEILING_TILES);
  b.flightGate(13, 2, 6.4, 3.85, CEILING_TILES); // high ridge gate

  // Tunnel 2: 8 closely spaced ribs forming a dipping S-wave conduit (Bars 14.75–16.9)
  undulatingTunnel(14, 3, [4.8, 3.8, 2.7, 1.7, 1.5, 2.5, 3.7, 4.9], 3.65);

  b.floorPillar(17, 3, 5.2);
  b.flightGate(18, 2, 0.85, 3.75, CEILING_TILES); // low floor skimmer
  b.flightGate(19, 2, 6.45, 3.75, CEILING_TILES); // rocket up to ceiling gate

  // =========================================================================
  // ZONE 3: SOLAR CORE (Bars 20–30 | 0:40 – 1:00)
  // Dramatic high/low weaves, 9-rib roller-coaster tunnel 3 & finish glide
  // =========================================================================
  b.flightGate(20, 2, 0.75, 3.75, CEILING_TILES); // plunge low
  b.flightGate(21, 2, 6.5, 3.65, CEILING_TILES);  // surge high
  b.floorPillar(22, 1, 5.0);

  // Tunnel 3: 9 closely spaced ribs sweeping low -> high crest -> deep dive (Bars 23.0–25.5)
  undulatingTunnel(23, 0, [1.6, 2.6, 3.7, 4.8, 5.6, 4.8, 3.7, 2.5, 1.5], 3.55);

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
    fuelConfig: { totalBurnTanks: 1.75, cellRefill: 0.34 },
    fuelCells: [
      { id: 1, x: 3648, y: 332, collected: false },
      { id: 2, x: 7752, y: 146, collected: false },
      { id: 3, x: 12176, y: 344, collected: false },
      { id: 4, x: 15960, y: 152, collected: false },
      { id: 5, x: 19836, y: 326, collected: false },
    ],
    zones,
    obstacles: built.obstacles,
  };
}

export const LEVEL_2: LevelDefinition = buildLevel2();
