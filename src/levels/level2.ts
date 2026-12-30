import type { LevelDefinition, ZoneTheme } from '../types';
import { LevelBuilder, TILE } from './builder';

const BPM = 120;
const SPEED = 380; // px/sec — relaxed, readable flight pace
const TOTAL_BARS = 30; // 30 bars at 120 BPM = exactly 60.0 seconds (1:00)
const DURATION_SECONDS = (TOTAL_BARS * 4 * 60) / BPM;
const LENGTH_PX = Math.round(SPEED * DURATION_SECONDS); // 22,800 px
const CEILING_TILES = 9;
const CEILING_HEIGHT_PX = CEILING_TILES * TILE; // 396 px

function buildLevel2(): LevelDefinition {
  const b = new LevelBuilder(BPM, SPEED);

  // =========================================================================
  // ZONE 1: SMELTER APPROACH (Bars 0–10 | 0:00 – 0:20)
  // Open 5.5s take-off runway followed by wide introductory single pillars & gates
  // =========================================================================
  b.floorPillar(3, 0, 2.2);
  b.ceilingPillar(4, 2, 2.5, CEILING_TILES);
  b.flightGate(6, 0, 2.25, 4.5, CEILING_TILES);
  b.flightGate(7, 2, 1.25, 4.5, CEILING_TILES);
  b.flightGate(9, 0, 3.0, 4.25, CEILING_TILES);

  // =========================================================================
  // ZONE 2: PLASMA CONDUIT (Bars 10–20 | 0:20 – 0:40)
  // Smooth ascending wave, mid-air choice island, and gentle descending wave
  // =========================================================================
  b.flightGate(10, 2, 1.0, 4.0, CEILING_TILES);
  b.flightGate(12, 0, 2.5, 4.0, CEILING_TILES);
  b.flightGate(13, 2, 4.0, 4.0, CEILING_TILES);

  // Floating forge monolith — clean air both above (3.75 tiles) and below (3.5 tiles)
  b.floatingIsland(15, 1, 3.5, 3.0, 1.75);

  b.flightGate(17, 0, 3.25, 4.0, CEILING_TILES);
  b.flightGate(18, 2, 1.5, 4.0, CEILING_TILES);

  // =========================================================================
  // ZONE 3: SOLAR CORE (Bars 20–30 | 0:40 – 1:00)
  // Rhythmic 3-gate weave, steady-hover conduit tunnel, twin S-curve islands & finish glide
  // =========================================================================
  b.flightGate(20, 0, 2.75, 3.75, CEILING_TILES);
  b.flightGate(21, 2, 1.5, 3.75, CEILING_TILES);
  b.flightGate(23, 0, 3.5, 3.75, CEILING_TILES);

  // Wide steady-hover plasma conduit tunnel
  b.flightGate(24, 3, 2.75, 3.75, CEILING_TILES, 4.0);

  // Staggered mid-air islands guiding a smooth S-curve to the finish portal
  b.floatingIsland(26, 2, 4.75, 2.5, 1.75);
  b.floatingIsland(27, 3, 2.0, 2.5, 1.75);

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
    difficulty: 'INTRO FLIGHT',
    mode: 'flight',
    worldTheme: 'solar-forge',
    musicTrack: 'solar-forge',
    ceilingHeightPx: CEILING_HEIGHT_PX,
    bpm: BPM,
    speed: SPEED,
    durationSeconds: DURATION_SECONDS,
    lengthPx: LENGTH_PX,
    maxLives: 4,
    checkpoints: [], // 0 checkpoints by design for this 1-minute intro flight level
    zones,
    obstacles: built.obstacles,
  };
}

export const LEVEL_2: LevelDefinition = buildLevel2();
