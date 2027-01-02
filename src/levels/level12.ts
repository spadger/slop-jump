import type { Checkpoint, LevelDefinition, ZoneTheme } from '../types';
import { LevelBuilder, TILE } from './builder';

const BPM = 128;
const SPEED = 420; // Exact Level 1 runner speed (px/s)
const TOTAL_BARS = 64; // 64 bars at 128 BPM = 120.0 seconds (50,400 px)

/**
 * Level 12: "12 // GRAVITY SLAM"
 * - Exact Level 1 ground-jumping runner physics (420 px/s, 4 checkpoints, 6 lives)
 * - 2-minute duration (64 bars at 128 BPM)
 * - Black Slam Orbs (`slam_orb`): tapping in mid-air rockets the player downward (-1520 px/s)
 *   to dive cleanly underneath overhanging walls bristling with left-facing side spikes (`left_spike`)
 *   that would otherwise kill you along a normal jump or pad trajectory.
 */
export function createLevel12(): LevelDefinition {
  const b = new LevelBuilder(BPM, SPEED);
  const lengthPx = b.xAt(TOTAL_BARS, 0);
  const durationSeconds = Math.round(lengthPx / SPEED);

  const pxAt = (bar: number, beat = 0): number => b.xAt(bar, beat);

  /**
   * Builds a hanging wall with razor left-facing spikes bolted down its entire front vertical face,
   * leaving a clean safe underpass below `bottomY` (player height is 40 px).
   */
  const addSpikedHangingWall = (wallX: number, bottomY: number, widthTiles = 3, heightTiles = 6): void => {
    const w = widthTiles * TILE;
    const h = heightTiles * TILE;
    b.raw('block', wallX, bottomY, w, h);
    // Razor left-facing spikes bolted flush against the entire left wall face
    for (let k = 0; k < heightTiles; k++) {
      b.raw('left_spike', wallX - 38, bottomY + k * TILE, 38, TILE);
    }
  };

  /**
   * Pattern A — Pad Launch -> Mid-Air Black Slam Orb -> Dive Under Side-Spiked Wall:
   * Pad launches you high over floor spikes; normal arc reaches the wall at y ~ 154 px and smacks the side spikes.
   * Tapping the floating Black Slam Orb rockets you straight to y = 0 to glide safely under the wall!
   */
  const padSlamWall = (bar: number, beat: number, pitSpikes = 3, wallWidthTiles = 3): void => {
    const x0 = pxAt(bar, beat);
    b.raw('pad', x0, 0, TILE, 14);
    for (let i = 0; i < pitSpikes; i++) {
      b.raw('spike', x0 + TILE + i * TILE, 0, TILE, TILE);
    }
    // Black Slam Orb positioned just past the spikes near the pad arc apex
    const orbX = x0 + TILE + pitSpikes * TILE + 8;
    b.raw('slam_orb', orbX, 174, 42, 42);
    // Overhanging side-spiked wall positioned right where normal gravity would smash straight into it
    const wallX = orbX + 112;
    addSpikedHangingWall(wallX, 82, wallWidthTiles, 6);
  };

  /**
   * Pattern B — Jump Off Low Step Over 2 Spikes -> Black Slam Orb -> Side-Spiked Wall:
   * Jumping off the 1-tile step over 2 floor spikes lifts you into a high arc; without slamming,
   * you cannot descend before hitting the hanging wall's side spikes. Tapping the Black Slam Orb
   * past the spikes rockets you cleanly onto the floor underneath the wall!
   */
  const jumpSlamWall = (bar: number, beat: number, wallWidthTiles = 3): void => {
    const x0 = pxAt(bar, beat);
    b.raw('block', x0, 0, 2 * TILE, TILE);
    const spikeX = x0 + 2 * TILE;
    b.raw('spike', spikeX, 0, TILE, TILE);
    b.raw('spike', spikeX + TILE, 0, TILE, TILE);
    // Black Slam Orb cleanly past both floor spikes so slamming drops straight onto safe floor!
    const orbX = spikeX + 2 * TILE + 26;
    b.raw('slam_orb', orbX, 126, 42, 42);
    // Side-spiked wall hangs at y = 74 px (clean 34 px floor clearance, 100% lethal without slamming!)
    const wallX = orbX + 104;
    addSpikedHangingWall(wallX, 74, wallWidthTiles, 6);
  };

  /**
   * Pattern C — Elevated Pad Skybridge -> Drop-Off Black Slam Orb -> Side-Spiked Wall:
   * Pad launches you onto a high platform (top y = 176 px). Running off the far edge drops too slowly
   * under normal gravity — tap the Black Slam Orb right off the ledge to dive beneath the spiked wall!
   */
  const skybridgeSlamWall = (bar: number, beat: number, deckTiles = 5): void => {
    const x0 = pxAt(bar, beat);
    b.raw('pad', x0, 0, TILE, 14);
    const deckX = x0 + Math.round(0.85 * b.beatPx);
    const deckY = 3 * TILE; // 132 px bottom, 176 px top surface
    b.raw('block', deckX, deckY, deckTiles * TILE, TILE);
    const edgeX = deckX + deckTiles * TILE;
    // Place Black Slam Orb cleanly past the drop-off edge so the player is airborne when triggering it!
    const orbX = edgeX + 54;
    b.raw('slam_orb', orbX, deckY + 18, 42, 42);
    // Side-spiked wall catches any passive fall (still y ~ 90 px at left_spike face!)
    const wallX = orbX + 108;
    addSpikedHangingWall(wallX, 74, 3, 6);
  };

  /**
   * Pattern D — Classic Upward Orb -> High Black Slam Orb 1-2 Combo:
   * Jump off a launch block over floor spikes -> tap golden Upward Orb to clear a 2-tile floor barrier ->
   * tap the Black Slam Orb at apex to dive straight underneath a towering side-spiked vault wall!
   */
  const upDownOrbVault = (bar: number, beat: number): void => {
    const x0 = pxAt(bar, beat);
    // 3-tile launch block
    b.raw('block', x0, 0, 3 * TILE, TILE);
    // Floor spike pit beneath the upward orb
    const pitX = x0 + 3 * TILE;
    for (let i = 0; i < 4; i++) {
      b.raw('spike', pitX + i * TILE, 0, TILE, TILE);
    }
    // Golden Upward Orb positioned along the natural jump off the launch block
    const upOrbX = pitX + 96;
    b.raw('orb', upOrbX, 108, 38, 38);
    // 2-tile barrier + floor spike cleared cleanly by the Upward Orb arc (cannot step onto barrier!)
    const barrierX = pitX + 4 * TILE;
    b.raw('block', barrierX, 0, 2 * TILE, 2 * TILE);
    b.raw('spike', barrierX + 22, 2 * TILE, TILE, TILE);
    // High Black Slam Orb right past the barrier near apex
    const slamOrbX = barrierX + 2 * TILE + 26;
    b.raw('slam_orb', slamOrbX, 178, 42, 42);
    // Side-spiked vault wall catching anyone who fails to slam down!
    const wallX = slamOrbX + 102;
    addSpikedHangingWall(wallX, 82, 4, 6);
  };

  // ==================== ZONE 1: DROP PROTOCOL (Bars 0–13) ====================
  // Clean Level 1 warmup rhythm (Bars 2–4.5)
  b.spikes(2, 1, 1);
  b.spikes(3, 1, 2);
  b.block(4, 0.5, 3, 1, 0);
  b.spikes(4, 2.8, 2);

  // Black Slam Orb Tutorial #1 (Bar 5.8): Pad -> Black Orb -> Under Spiked Wall!
  padSlamWall(5, 3.0, 3, 3);

  // Rhythmic breather + saw (Bar 8.2)
  b.spikes(8, 0.5, 2);
  b.saw(8, 3.0, 1.3, 1.2);

  // Black Slam Orb Tutorial #2 (Bar 9.8): Jump Over 2 Spikes -> Black Orb -> Low Spiked Wall!
  jumpSlamWall(9, 3.0, 3);

  // Clean finish into CP 1 (Bar 11.6)
  b.spikes(11, 2.0, 1);

  // ==================== ZONE 2: SHEAR WALLS (Bars 13–26) ====================
  // CP 1 at Bar 13.0 (flat runway)

  // Skybridge drop-off Black Slam Orb (Bar 14.0)
  skybridgeSlamWall(14, 0.0, 5);

  // Classic holdRamp (3 steps) with a Black Slam Wall right off its high top ledge! (Bars 17.0–20.0)
  b.holdRamp(17, 0.0, 3);
  // Step 2 of holdRamp(17, 0, 3) ends at x = pxAt(17,0) + 2*220 + 44 = pxAt(17,0) + 484, top y = 132 px
  {
    const rampEdgeX = pxAt(17, 0) + 2 * 220 + TILE;
    const orbX = rampEdgeX + 54;
    b.raw('slam_orb', orbX, 114, 42, 42);
    addSpikedHangingWall(orbX + 104, 72, 3, 6);
  }

  // Up-Orb -> Black-Slam-Orb 1-2 Combo (Bar 21.2)
  upDownOrbVault(21, 0.8);

  // Clean spikes before CP 2 (Bar 24.4)
  b.spikes(24, 1.2, 2);

  // ==================== ZONE 3: OBSIDIAN CHUTE (Bars 26–39) ====================
  // CP 2 at Bar 26.0 (flat runway)

  // Rhythmic double-slam sequence: Jump-Slam -> Pad-Slam! (Bars 27.0 & 29.3)
  jumpSlamWall(27, 0.0, 3);
  padSlamWall(29, 1.2, 4, 3);

  // Classic Level 1 padTrapPair + 3-spike challenge (Bars 31.8–34.2)
  b.padTrapPair(31, 3.0);
  b.spikes(34, 0.2, 3);

  // High skybridge into Black Slam Wall (Bar 35.4)
  skybridgeSlamWall(35, 1.6, 5);

  // ==================== ZONE 4: SPIKE VAULT (Bars 39–52) ====================
  // CP 3 at Bar 39.0 (flat runway)

  // Up-Orb -> Black-Slam-Orb Vault (Bar 40.0)
  upDownOrbVault(40, 0.0);

  // Classic saw + Jump-Slam Wall (Bars 43.2–44.6)
  b.saw(43, 0.8, 1.4, 1.2);
  jumpSlamWall(44, 1.8, 4);

  // 4-step holdRamp straight into a tall ledge Black Slam Wall! (Bars 46.5–50.2)
  b.holdRamp(46, 2.0, 4);
  // Step 3 of holdRamp(46, 2, 4) ends at x = pxAt(46,2) + 3*220 + 44 = pxAt(46,2) + 704, top y = 176 px
  {
    const rampEdgeX = pxAt(46, 2.0) + 3 * 220 + TILE;
    const orbX = rampEdgeX + 54;
    b.raw('slam_orb', orbX, 154, 42, 42);
    addSpikedHangingWall(orbX + 108, 76, 4, 6);
  }

  // ==================== ZONE 5: TERMINAL SLAM (Bars 52–64) ====================
  // CP 4 at Bar 52.0 (flat runway)

  // Climax Slam Gauntlet!
  // 1. Pad-Slam Wall over 4 spikes (Bar 53.0)
  padSlamWall(53, 0.0, 4, 3);
  // 2. Quick Jump-Slam Wall right after emerging from the tunnel (Bar 55.5)
  jumpSlamWall(55, 2.0, 3);
  // 3. Climax Up-Orb -> Black-Slam-Orb Vault (Bar 57.6)
  upDownOrbVault(57, 2.4);
  // 4. Final signature Pad-Slam Wall before the Finish Portal! (Bar 60.8)
  padSlamWall(60, 3.2, 4, 4);
  // Victory sprint spikes (Bar 63.0)
  b.spikes(62, 3.4, 2);

  const zones: ZoneTheme[] = [
    {
      startX: pxAt(0),
      name: 'DROP PROTOCOL',
      skyTop: '#051018',
      skyBottom: '#0c2638',
      horizonGlow: '#00f5a0',
      gridColor: '#10b981',
      accent: '#00f5a0',
      accentSecondary: '#ff2d78',
    },
    {
      startX: pxAt(13),
      name: 'SHEAR WALLS',
      skyTop: '#0b0820',
      skyBottom: '#1c1545',
      horizonGlow: '#38e8ff',
      gridColor: '#22d3ee',
      accent: '#38e8ff',
      accentSecondary: '#ff2d78',
    },
    {
      startX: pxAt(26),
      name: 'OBSIDIAN CHUTE',
      skyTop: '#150618',
      skyBottom: '#2d0f36',
      horizonGlow: '#ff2d78',
      gridColor: '#f43f5e',
      accent: '#ff4fd8',
      accentSecondary: '#00f5a0',
    },
    {
      startX: pxAt(39),
      name: 'SPIKE VAULT',
      skyTop: '#06141a',
      skyBottom: '#10313d',
      horizonGlow: '#ffbe0b',
      gridColor: '#f59e0b',
      accent: '#ffbe0b',
      accentSecondary: '#ff2d78',
    },
    {
      startX: pxAt(52),
      name: 'TERMINAL SLAM',
      skyTop: '#160612',
      skyBottom: '#350d26',
      horizonGlow: '#ff2d78',
      gridColor: '#ff4fd8',
      accent: '#00f5d4',
      accentSecondary: '#ff2d78',
    },
  ];

  const checkpoints: Checkpoint[] = [
    { index: 0, x: pxAt(13, 0), label: 'CP 1', zoneName: 'SHEAR WALLS', activated: false },
    { index: 1, x: pxAt(26, 0), label: 'CP 2', zoneName: 'OBSIDIAN CHUTE', activated: false },
    { index: 2, x: pxAt(39, 0), label: 'CP 3', zoneName: 'SPIKE VAULT', activated: false },
    { index: 3, x: pxAt(52, 0), label: 'CP 4', zoneName: 'TERMINAL SLAM', activated: false },
  ];

  return {
    id: 'level-12',
    number: 12,
    name: '12 // GRAVITY SLAM',
    subtitle: 'Runner · Black Slam Orbs · Side-Spiked Overhang Walls',
    difficulty: 'GRAVITY DROP',
    mode: 'runner',
    worldTheme: 'gravity-slam',
    musicTrack: 'gravity-slam',
    bpm: BPM,
    speed: SPEED,
    durationSeconds,
    lengthPx,
    maxLives: 6,
    checkpoints,
    zones,
    obstacles: b.build().obstacles,
  };
}

export const LEVEL_12: LevelDefinition = createLevel12();
