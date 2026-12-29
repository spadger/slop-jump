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
  // Each checkpoint has clean flat runway before & after for fair respawns.
  // =========================================================================
  b.checkpoint(0, 13, 'DATA HIGHWAY');
  b.checkpoint(1, 26, 'CYBER CORE');
  b.checkpoint(2, 39, 'OVERCLOCK GRID');
  b.checkpoint(3, 52, 'FIREWALL FINALE');

  // =========================================================================
  // ZONE 1: BOOT SEQUENCE (Bars 0–13 | 0:00 – 0:24)
  // Smooth rhythmic introduction: single spikes, clean blocks, gentle doubles.
  // =========================================================================
  // Bars 0–2: Clean opening runway so the player locks into the 128 BPM pulse
  b.spikes(2, 2, 1);
  b.spikes(3, 2, 1);
  b.spikes(4, 2, 2);

  // Bar 5–6: First stepping blocks (safe glowing cyan tops!)
  b.block(5, 2, 2, 1, 0);
  b.spikes(5, 2, 2, 0, 2.2);
  b.block(6, 1.5, 3, 1, 1);

  // Bar 7–9: Crisp beat-synced single & double spikes
  b.spikes(7, 3, 1);
  b.spikes(8, 2, 1);
  b.spikes(9, 0.5, 2);
  b.spikes(9, 3, 1);

  // Bar 10–11: Mini block hop into clean run-in to Checkpoint 1
  b.block(10, 2, 2, 1, 0);
  b.block(10, 3.2, 3, 1, 1);
  b.spikes(10, 3.2, 2, 0, 0.3);
  b.spikes(11, 3.2, 1);
  // Bars 12–14.5: Safe approach & respawn landing zone around Checkpoint 1 (Bar 13)

  // =========================================================================
  // ZONE 2: DATA HIGHWAY (Bars 13–26 | 0:24 – 0:49)
  // Introduces jump pads, staircases, and elevated cyber highways.
  // =========================================================================
  b.spikes(14, 2, 1);
  b.spikes(15, 1.5, 2);

  // Skybridge 1 (clean pad launch onto high runway)
  b.skybridge(16, 1.5, 7);
  b.spikes(18, 2.5, 1);

  // Ascending staircase
  b.staircase(19, 1);
  b.spikes(20, 3.5, 2);

  // Alternating platform pulse
  b.block(21, 2, 2, 1, 0);
  b.spikes(21, 2, 2, 0, 2.2);
  b.block(22, 1.3, 2, 1, 1);
  b.spikes(22, 1.3, 2, 0, 2.2);
  b.block(23, 0.6, 3, 1, 2);
  b.spikes(23, 0.6, 3, 0);

  // Rhythmic double-spike finish before CP2
  b.spikes(24, 2.5, 2);
  // Bars 25–27.5: Safe runway around Checkpoint 2 (Bar 26)

  // =========================================================================
  // ZONE 3: CYBER CORE (Bars 26–39 | 0:49 – 1:13)
  // Introduces Mid-Air Jump Orbs & Spinning Sawblades.
  // =========================================================================
  b.spikes(27, 2, 1);
  b.saw(28, 1.5, 0);
  b.spikes(29, 1, 2);

  // First Mid-Air Jump Orb gap
  b.orbGap(30, 0.5);

  // Low/High sawblade weave (jump over floor saw, run safely under high saw)
  b.saw(32, 0.5, 0);
  b.saw(32, 3, 3.6);
  b.spikes(33, 1.5, 2);

  // Pad into elevated platform
  b.pad(34, 1, 0);
  b.spikes(34, 1, 4, 0, 1.2);
  b.block(34, 2.25, 5, 1, 3);
  b.spikes(35, 3.5, 1);

  // Sawblade rhythm + clean approach to CP3
  b.saw(36, 2, 0);
  b.spikes(37, 1.5, 2);
  // Bars 38–40.5: Safe runway around Checkpoint 3 (Bar 39)

  // =========================================================================
  // ZONE 4: OVERCLOCK GRID (Bars 39–52 | 1:13 – 1:38)
  // Energetic syncopated combinations: staircases, pads, orbs, and high runs.
  // =========================================================================
  b.spikes(40, 2, 2);
  b.spikes(41, 0.5, 1);
  b.spikes(41, 2.5, 2);

  // Staircase into elevated Pad launch onto a high skybridge
  b.block(42, 1.5, 2, 1, 0);
  b.block(42, 2.65, 2, 1, 1);
  b.pad(42, 2.65, 2, 1); // Sits directly on top of the 2nd tile of the y=1 block
  b.spikes(42, 2.65, 5, 0, 0.2);
  b.block(43, 0.1, 6, 1, 4);
  b.ceilingSpike(43, 1.3, 2, 7.6);

  // Fast cyber-hop corridor
  b.saw(45, 2.5, 0);
  b.spikes(46, 1.5, 2);
  b.saw(47, 0.5, 0);

  // Orb gap combo
  b.orbGap(48, 0);
  b.spikes(49, 3.2, 2);

  // Final Overclock staircase into CP4
  b.block(50, 1.5, 2, 1, 0);
  b.block(50, 2.7, 3, 1, 1);
  b.spikes(50, 2.7, 2, 0, 0.3);
  // Bars 51.3–53.5: Safe runway around Checkpoint 4 (Bar 52)

  // =========================================================================
  // ZONE 5: FIREWALL FINALE (Bars 52–64 | 1:38 – 2:00)
  // Full-throttle finale combining every mechanic into the Finish Portal.
  // =========================================================================
  b.spikes(53, 2, 2);
  b.saw(54, 1, 0);
  b.spikes(54, 3, 2);

  // High-speed Skybridge with sawblade underneath
  b.skybridge(55, 2, 6);
  b.saw(56, 2.5, 0);

  // Drop into Orb Gap
  b.orbGap(57, 2.5);

  // Rhythmic crescendo (syncopated spikes & saws)
  b.spikes(59, 2.5, 2);
  b.saw(60, 1.5, 0);
  b.spikes(61, 0.5, 2);

  // Final heroic jump pad flourish right before the Finish Portal
  b.pad(61, 3, 0);
  b.spikes(61, 3, 3, 0, 1.3);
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
