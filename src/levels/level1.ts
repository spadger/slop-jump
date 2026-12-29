import type { LevelDefinition, ZoneTheme } from '../types';
import { LevelBuilder } from './builder';

const BPM = 128;
const SPEED = 420; // px/sec (~9.55 tiles/sec)
const TOTAL_BARS = 64; // 64 bars at 128 BPM = exactly 120.0 seconds (2:00)
const DURATION_SECONDS = (TOTAL_BARS * 4 * 60) / BPM;
const LENGTH_PX = Math.round(SPEED * DURATION_SECONDS); // 50,400 px

function buildLevel1(): LevelDefinition {
  const b = new LevelBuilder(BPM, SPEED);

  // =========================================================================
  // 4 CHECKPOINTS — evenly spaced at Bars 13, 26, 39, 52 (~20%, 40%, 61%, 81%)
  // Each checkpoint keeps a clean flat respawn buffer before & after.
  // =========================================================================
  b.checkpoint(0, 13, 'DATA HIGHWAY');
  b.checkpoint(1, 26, 'CYBER CORE');
  b.checkpoint(2, 39, 'OVERCLOCK GRID');
  b.checkpoint(3, 52, 'FIREWALL FINALE');

  // =========================================================================
  // ZONE 1: BOOT SEQUENCE (Bars 0–13 | 0:00 – 0:24)
  // Crisp beat-synced opener, intro 3-ledge hold-ramp, dense rhythmic hops,
  // and Zone 1 standalone 3-spike jump (no booster).
  // =========================================================================
  b.spikes(2, 0, 1);
  b.spikes(2, 2.5, 1);
  b.spikes(3, 1, 2);
  b.spikes(3, 3.5, 1);
  b.spikes(4, 2, 2);

  // Bar 5.5: First classic 1-tile hold-to-climb ledge ramp (3 ledges — line up & hold Space!)
  b.holdRamp(5, 2, 3);
  // Crisp post-ramp recovery hops into Zone 1 standalone 3-spike (no booster)
  b.spikes(6, 3.8, 1);
  b.spikes(7, 2.5, 2);
  b.spikes(8, 1.5, 1);
  b.spikes(9, 1, 3); // Zone 1 standalone 3-spike (no booster)

  // Bar 10–11.6: Quick stepping blocks + spike hop into Checkpoint 1 runway
  b.block(10, 1, 4, 1, 0);
  b.block(10, 2.4, 4, 1, 1);
  b.spikes(10, 2.4, 4, 0);
  b.spikes(11, 3.5, 1);
  // Bars 12.1–14.0: Safe runway around Checkpoint 1 (Bar 13)

  // =========================================================================
  // ZONE 2: DATA HIGHWAY (Bars 13–26 | 0:24 – 0:49)
  // Skybridge launch, 4-ledge hold-ramp, tight pulse hops, and Zone 2 3-spike.
  // =========================================================================
  b.spikes(14, 1, 1);
  b.spikes(14, 3.2, 2);
  b.spikes(15, 1.8, 1);

  // Skybridge 1 (helpful pad launch) followed by Zone 2 single Trap Launch Pad
  b.skybridge(16, 0.5, 6);
  b.padTrap(17, 3.0);
  b.spikes(18, 2.2, 1);

  // Bar 19.2: 4-ledge single-tile hold-to-climb ramp!
  b.holdRamp(19, 1, 4);

  // Bar 21.5: Pair of 2 adjacent trap launch pads (clear both in one jump!) + block hop
  b.padTrapPair(21, 2.0);
  b.block(22, 2.6, 4, 1, 0);
  b.spikes(23, 2.2, 1);

  // Zone 2 standalone 3-spike jump (no booster) before CP2
  b.spikes(24, 2.0, 3);
  // Bars 25.2–27.0: Safe runway around Checkpoint 2 (Bar 26)

  // =========================================================================
  // ZONE 3: CYBER CORE (Bars 26–39 | 0:49 – 1:13)
  // Saws, orb gap, 3-pad timed trap sequence, 4-ledge hold-ramp, Zone 3 3-spike.
  // =========================================================================
  b.spikes(27, 1, 2);
  b.saw(27, 3.5, 0);
  b.spikes(28, 2, 2);
  b.saw(29, 0.5, 0);

  // Mid-Air Jump Orb gap
  b.orbGap(29, 3);

  // Zone 3: 3-pad timed Trap Launch Pad sequence (cannot be held through — time each hop!)
  b.padTrapSequence(31, 1.8, 3, 340);

  // Bar 33.6: 4-ledge single-tile hold-to-climb ramp!
  b.holdRamp(33, 2.2, 4);

  // Brisk saw & spike sequence into Zone 3 standalone 3-spike jump (no booster) before CP3
  b.spikes(35, 2.6, 2);
  b.saw(36, 1.2, 0);
  b.spikes(37, 2.0, 3); // Zone 3 standalone 3-spike (no booster)
  // Bars 38.2–40.0: Safe runway around Checkpoint 3 (Bar 39)

  // =========================================================================
  // ZONE 4: OVERCLOCK GRID (Bars 39–52 | 1:13 – 1:38)
  // High-density syncopation, 5-ledge hold-ramp, 4-pad timed trap sequence,
  // standalone 3-spike, and orb combo.
  // =========================================================================
  b.spikes(40, 1, 2);
  b.spikes(40, 3.2, 1);
  b.saw(41, 1.5, 0);

  // Bar 42.2: Dramatic 5-ledge hold-to-climb ramp! (line up & hold Space all the way up!)
  b.holdRamp(42, 1, 5);

  // Zone 4: 4-pad timed Trap Launch Pad sequence (4 pads — must time every jump!)
  b.padTrapSequence(44, 1.0, 4, 340);

  // Zone 4 standalone 3-spike jump (no booster) + saw into Orb Gap
  b.spikes(46, 1.6, 3); // Zone 4 standalone 3-spike (no booster)
  b.saw(47, 1.2, 0);

  // Orb gap combo right into elevated stepping blocks before CP4
  b.orbGap(48, 0);
  b.spikes(49, 3.2, 2);
  b.block(50, 1.2, 4, 1, 0);
  b.block(50, 2.6, 4, 1, 1);
  b.spikes(50, 2.6, 4, 0);
  // Bars 51.4–53.0: Safe runway around Checkpoint 4 (Bar 52)

  // =========================================================================
  // ZONE 5: FIREWALL FINALE (Bars 52–64 | 1:38 – 2:00)
  // Dense saws/spikes, 4-ledge ramp, 2-pad trap pair, orb gap, 3-pad timed
  // trap sequence, Zone 5 standalone 3-spike, and final pad flourish!
  // =========================================================================
  b.spikes(53, 1, 2);
  b.saw(53, 3.2, 0);
  b.spikes(54, 1.5, 2);

  // Bar 55.0: High-adrenaline 4-ledge hold-to-climb ramp!
  b.holdRamp(55, 0.2, 4);

  // Pair of 2 adjacent trap pads right after landing, leading into Orb Gap
  b.padTrapPair(56, 3.0);
  b.orbGap(57, 2.8);

  // Zone 5: 3-pad timed Trap Launch Pad sequence into final standalone 3-spike
  b.padTrapSequence(59, 1.5, 3, 330);
  b.spikes(60, 3.8, 3); // Zone 5 standalone 3-spike (no booster)

  // Final heroic jump pad flourish right before the Finish Portal
  b.pad(61, 3.2, 0);
  b.spikes(61, 3.2, 4, 0, 1.3);
  // Bars 62.6–64: Clean victory glide straight into the glowing Finish Portal!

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
    maxLives: 4,
    checkpoints,
    zones,
    obstacles,
  };
}

export const LEVEL_1: LevelDefinition = buildLevel1();
