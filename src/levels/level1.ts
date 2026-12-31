import type { LevelDefinition, ZoneTheme } from '../types';
import { DEFAULT_MAX_LIVES, LevelBuilder } from './builder';

const BPM = 128;
const SPEED = 420; // px/sec (~9.55 tiles/sec)
const TOTAL_BARS = 48; // 48 bars at 128 BPM = exactly 90.0 seconds (1:30)
const DURATION_SECONDS = (TOTAL_BARS * 4 * 60) / BPM;
const LENGTH_PX = Math.round(SPEED * DURATION_SECONDS); // 37,800 px

function buildLevel1(): LevelDefinition {
  const b = new LevelBuilder(BPM, SPEED);

  // =========================================================================
  // 4 CHECKPOINTS — evenly spaced at Bars 9, 19, 29, 39 (~19%, 40%, 60%, 81%)
  // Each checkpoint keeps a clean flat respawn buffer before & after.
  // =========================================================================
  b.checkpoint(0, 9, 'DATA HIGHWAY');
  b.checkpoint(1, 19, 'CYBER CORE');
  b.checkpoint(2, 29, 'OVERCLOCK GRID');
  b.checkpoint(3, 39, 'FIREWALL FINALE');

  // =========================================================================
  // ZONE 1: BOOT SEQUENCE (Bars 0–9 | 0:00 – 0:17)
  // All 12 original Zone 1 obstacles packed tightly with intact sequences.
  // =========================================================================
  b.spikes(1, 0.5, 1);
  b.spikes(1, 2.3, 1);
  b.spikes(2, 0.1, 2);
  b.spikes(2, 2.1, 1);
  b.spikes(3, 0.0, 2);

  // 3-ledge single-tile hold-to-climb ramp (kept as one atomic sequence)
  b.holdRamp(3, 3.0, 3);

  // Tight post-ramp recovery hops into Zone 1 standalone 3-spike (no booster)
  b.spikes(4, 3.8, 1);
  b.spikes(5, 1.8, 2);
  b.spikes(5, 3.8, 1);
  b.spikes(6, 1.8, 3); // Zone 1 standalone 3-spike (no booster)

  // 2-step stepping blocks (kept as one atomic sequence) + spike before CP1
  b.block(7, 0.4, 4, 1, 0);
  b.block(7, 1.8, 4, 1, 1);
  b.spikes(7, 1.8, 4, 0);
  b.spikes(8, 0.5, 1);
  // Bars 8.4–9.7: Clean runway around Checkpoint 1 (Bar 9)

  // =========================================================================
  // ZONE 2: DATA HIGHWAY (Bars 9–19 | 0:17 – 0:36)
  // All 11 original Zone 2 obstacles packed tightly with intact sequences.
  // =========================================================================
  b.spikes(9, 3.0, 1);
  b.spikes(10, 0.8, 2);
  b.spikes(10, 2.8, 1);

  // Skybridge 1 (atomic pad-launch sequence) followed by single Trap Launch Pad
  b.skybridge(11, 0.8, 6);
  b.padTrap(12, 1.2);
  b.spikes(12, 3.4, 1);

  // 4-ledge single-tile hold-to-climb ramp (atomic sequence)
  b.holdRamp(13, 2.6, 4);

  // Pair of 2 adjacent trap launch pads + stepping block + spike
  b.padTrapPair(15, 0.8);
  b.block(15, 3.6, 4, 1, 0);
  b.spikes(16, 2.4, 1);

  // Zone 2 standalone 3-spike jump (no booster) before CP2
  b.spikes(17, 1.0, 3);
  // Bars 17.8–19.7: Clean runway around Checkpoint 2 (Bar 19)

  // =========================================================================
  // ZONE 3: CYBER CORE (Bars 19–29 | 0:36 – 0:54)
  // All 10 original Zone 3 obstacles packed tightly with intact sequences.
  // =========================================================================
  b.spikes(19, 3.0, 2);
  b.saw(20, 1.0, 0);
  b.spikes(20, 3.0, 2);
  b.saw(21, 1.0, 0);

  // Mid-Air Jump Orb gap (atomic sequence)
  b.orbGap(21, 3.0);

  // 3-pad timed Trap Launch Pad sequence (atomic sequence — cannot be held through!)
  b.padTrapSequence(23, 0.6, 3, 340);

  // 4-ledge single-tile hold-to-climb ramp (atomic sequence)
  b.holdRamp(24, 3.0, 4);

  // Brisk saw & spike sequence into Zone 3 standalone 3-spike jump (no booster)
  b.spikes(26, 1.0, 2);
  b.saw(26, 3.2, 0);
  b.spikes(27, 1.8, 3); // Zone 3 standalone 3-spike (no booster)
  // Bars 28.1–29.6: Clean runway around Checkpoint 3 (Bar 29)

  // =========================================================================
  // ZONE 4: OVERCLOCK GRID (Bars 29–39 | 0:54 – 1:13)
  // All 10 original Zone 4 obstacles packed tightly with intact sequences.
  // =========================================================================
  b.spikes(29, 2.6, 2);
  b.spikes(30, 0.4, 1);
  b.saw(30, 2.2, 0);

  // Dramatic 5-ledge hold-to-climb ramp (atomic sequence)
  b.holdRamp(31, 1.2, 5);

  // 4-pad timed Trap Launch Pad sequence (atomic sequence — time every jump!)
  b.padTrapSequence(33, 0.2, 4, 340);

  // Zone 4 standalone 3-spike jump (no booster) + saw into Orb Gap
  b.spikes(34, 3.8, 3); // Zone 4 standalone 3-spike (no booster)
  b.saw(35, 2.2, 0);

  // Orb gap (atomic sequence) + double spike + 2-step stepping blocks (atomic sequence)
  b.orbGap(36, 0.2);
  b.spikes(37, 1.8, 2);
  b.block(37, 3.4, 4, 1, 0);
  b.block(38, 0.8, 4, 1, 1);
  b.spikes(38, 0.8, 4, 0);
  // Bars 38.6–39.7: Clean runway around Checkpoint 4 (Bar 39)

  // =========================================================================
  // ZONE 5: FIREWALL FINALE (Bars 39–48 | 1:13 – 1:30)
  // All 9 original Zone 5 obstacles packed tightly with intact sequences.
  // =========================================================================
  b.spikes(39, 3.0, 2);
  b.saw(40, 1.0, 0);
  b.spikes(40, 2.8, 2);

  // 4-ledge hold-to-climb ramp (atomic sequence)
  b.holdRamp(41, 1.8, 4);

  // Pair of 2 adjacent trap pads + Orb Gap (both atomic sequences)
  b.padTrapPair(42, 3.8);
  b.orbGap(43, 2.2);

  // 3-pad timed Trap Launch Pad sequence (atomic) into final standalone 3-spike
  b.padTrapSequence(44, 3.6, 3, 330);
  b.spikes(46, 1.4, 3); // Zone 5 standalone 3-spike (no booster)

  // Final heroic jump pad flourish right before the Finish Portal
  b.pad(46, 3.8, 0);
  b.spikes(46, 3.8, 4, 0, 1.3);
  // Bars 47.4–48.0: Clean victory glide into the Finish Portal at 1:30!

  const { obstacles, checkpoints } = b.build();

  const zones: ZoneTheme[] = [
    {
      startX: 0,
      name: 'BOOT SEQUENCE',
      skyTop: '#060816',
      skyBottom: '#101d3b',
      horizonGlow: 'rgba(0, 240, 255, 0.28)',
      gridColor: '#00e5ff',
      accent: '#00f0ff',
      accentSecondary: '#ff2d78',
    },
    {
      startX: checkpoints[0].x,
      name: 'DATA HIGHWAY',
      skyTop: '#09071a',
      skyBottom: '#1e1445',
      horizonGlow: 'rgba(168, 85, 247, 0.3)',
      gridColor: '#a855f7',
      accent: '#38bdf8',
      accentSecondary: '#c084fc',
    },
    {
      startX: checkpoints[1].x,
      name: 'CYBER CORE',
      skyTop: '#120618',
      skyBottom: '#2d0f36',
      horizonGlow: 'rgba(255, 45, 120, 0.32)',
      gridColor: '#ff2d78',
      accent: '#00f0ff',
      accentSecondary: '#ff2d78',
    },
    {
      startX: checkpoints[2].x,
      name: 'OVERCLOCK GRID',
      skyTop: '#140b0e',
      skyBottom: '#331a18',
      horizonGlow: 'rgba(255, 174, 43, 0.3)',
      gridColor: '#ffae2b',
      accent: '#ffbe3b',
      accentSecondary: '#ff2d78',
    },
    {
      startX: checkpoints[3].x,
      name: 'FIREWALL FINALE',
      skyTop: '#051217',
      skyBottom: '#0b2b33',
      horizonGlow: 'rgba(0, 245, 160, 0.32)',
      gridColor: '#00f5a0',
      accent: '#00f5a0',
      accentSecondary: '#00f0ff',
    },
  ];

  return {
    id: 'level-1',
    number: 1,
    name: '01 // NEON CIRCUIT',
    subtitle: 'High-speed synthwave run across five escalating cyber zones.',
    difficulty: 'STANDARD',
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

export const LEVEL_1: LevelDefinition = buildLevel1();
