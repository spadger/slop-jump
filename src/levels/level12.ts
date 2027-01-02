import type {
  Checkpoint,
  FlightPhysicsConfig,
  FuelCell,
  GravityBoundary,
  LevelDefinition,
  ModeSegment,
  Obstacle,
  WarpPortal,
  ZoneTheme,
} from '../types';
import { LevelBuilder, TILE } from './builder';

const BPM = 128;
const SPEED = 420; // Exact Level 1 runner speed (px/s)
const TOTAL_BARS = 64; // 64 bars at 128 BPM = 120.0 seconds (50,400 px)
const INVERTED_CEILING_PX = 9 * TILE; // 396 px upside-down runner ceiling rail
const FLIGHT_CEILING_TILES = 11;
const FLIGHT_CEILING_PX = FLIGHT_CEILING_TILES * TILE; // 484 px Flappy Bird corridor

const LEVEL12_FLIGHT_CONFIG: FlightPhysicsConfig = {
  controlMode: 'hold-thrust',
  gravity: 1050,
  thrustAccel: 2550,
  gravityDirection: 1,
  flipBrakeFactor: 0.45,
  maxVyUp: 390,
  maxVyDown: -390,
  ceilingHeightPx: FLIGHT_CEILING_PX,
  spawnY: 222,
  lethalBounds: true,
};

/**
 * Level 12: "12 // GRAVITY SLAM"
 * Deep-space 2-minute hyper-dense runner + upside-down gravity + 30-second Flappy Bird finale:
 * - Zone 1 (0:00–0:22.5, Bars 0–12): Dense Runner, chained Bounce Pads, Teleporter #1, Black Slam Orbs
 * - Zone 2 (0:22.5–0:45, Bars 12–24): FAST/SLOW Speed Orb gauntlets, Bounce-Pad Sky-Chain, Teleporter #2, Black Slam Vaults
 * - Zone 3 (0:45–1:07.5, Bars 24–36): UPSIDE-DOWN GRAVITY ZONE (ceiling runner!) with ceiling spikes, upside-down bounce pads,
 *   upside-down Black Slam Orbs slamming UP to the ceiling past floor side-spiked walls, and Teleporter #3
 * - Zone 4 (1:07.5–1:30, Bars 36–48): Dense Slam & Speed Climax — FAST 6-spike jump, Double-Blink Teleporters #4–5,
 *   Bounce-Pad Chains, and Up-Orb -> Black-Slam-Orb Vaults
 * - Zone 5 (1:30–2:00, Bars 48–64): Exact 30.0-second Flappy Bird Space Flight Zone with moving oscillating gates,
 *   bobbing space cores, and 5 Plasma Fuel Cells (need at least 3 to reach the Finish Portal)
 */
export function createLevel12(): LevelDefinition {
  const b = new LevelBuilder(BPM, SPEED);
  const lengthPx = b.xAt(TOTAL_BARS, 0);
  const durationSeconds = Math.round(lengthPx / SPEED);

  const warpPortals: WarpPortal[] = [];
  const movingObstacles: Obstacle[] = [];
  let nextPortalId = 1;
  let movingId = 12000;

  const pxAt = (bar: number, beat = 0): number => b.xAt(bar, beat);

  /** Hanging wall bristling with left-facing side spikes (`left_spike`), safe underpass below `bottomY` */
  const addSpikedHangingWall = (wallX: number, bottomY: number, widthTiles = 3, heightTiles = 6): void => {
    const w = widthTiles * TILE;
    const h = heightTiles * TILE;
    b.raw('block', wallX, bottomY, w, h);
    for (let k = 0; k < heightTiles; k++) {
      b.raw('left_spike', wallX - 38, bottomY + k * TILE, 38, TILE);
    }
  };

  /** Floor-mounted side-spiked wall for the Upside-Down Gravity Zone (safe ceiling pass ABOVE `topY`) */
  const addUpsideDownSpikedWall = (wallX: number, topY: number, widthTiles = 3): void => {
    const heightTiles = Math.max(2, Math.floor(topY / TILE));
    const h = heightTiles * TILE;
    const w = widthTiles * TILE;
    b.raw('block', wallX, 0, w, h);
    for (let k = 0; k < heightTiles; k++) {
      b.raw('left_spike', wallX - 38, k * TILE, 38, TILE);
    }
  };

  /** Pattern A: Bounce Pad -> Mid-Air Black Slam Orb -> Dive Under Side-Spiked Hanging Wall */
  const padSlamWall = (bar: number, beat: number, pitSpikes = 3, wallWidthTiles = 3): void => {
    const x0 = pxAt(bar, beat);
    b.raw('pad', x0, 0, TILE, 14);
    for (let i = 0; i < pitSpikes; i++) {
      b.raw('spike', x0 + TILE + i * TILE, 0, TILE, TILE);
    }
    const orbX = x0 + TILE + pitSpikes * TILE + 8;
    b.raw('slam_orb', orbX, 174, 42, 42);
    const wallX = orbX + 112;
    addSpikedHangingWall(wallX, 82, wallWidthTiles, 6);
  };

  /** Pattern B: Low Step -> Jump Over 2 Spikes -> Black Slam Orb -> Low Side-Spiked Hanging Wall */
  const jumpSlamWall = (bar: number, beat: number, wallWidthTiles = 3): void => {
    const x0 = pxAt(bar, beat);
    b.raw('block', x0, 0, 2 * TILE, TILE);
    const spikeX = x0 + 2 * TILE;
    b.raw('spike', spikeX, 0, TILE, TILE);
    b.raw('spike', spikeX + TILE, 0, TILE, TILE);
    const orbX = spikeX + 2 * TILE + 26;
    b.raw('slam_orb', orbX, 126, 42, 42);
    const wallX = orbX + 104;
    addSpikedHangingWall(wallX, 74, wallWidthTiles, 6);
  };

  /** Pattern C: Pad Skybridge -> Drop-Off Black Slam Orb -> Side-Spiked Hanging Wall */
  const skybridgeSlamWall = (bar: number, beat: number, deckTiles = 5): void => {
    const x0 = pxAt(bar, beat);
    b.raw('pad', x0, 0, TILE, 14);
    const deckX = x0 + Math.round(0.85 * b.beatPx);
    const deckY = 3 * TILE; // 132 px bottom, 176 px top
    b.raw('block', deckX, deckY, deckTiles * TILE, TILE);
    const edgeX = deckX + deckTiles * TILE;
    const orbX = edgeX + 54;
    b.raw('slam_orb', orbX, deckY + 18, 42, 42);
    const wallX = orbX + 108;
    addSpikedHangingWall(wallX, 74, 3, 6);
  };

  /** Pattern D: Upward Golden Orb -> High Black Slam Orb 1-2 Combo */
  const upDownOrbVault = (bar: number, beat: number): void => {
    const x0 = pxAt(bar, beat);
    b.raw('block', x0, 0, 3 * TILE, TILE);
    const pitX = x0 + 3 * TILE;
    for (let i = 0; i < 4; i++) {
      b.raw('spike', pitX + i * TILE, 0, TILE, TILE);
    }
    const upOrbX = pitX + 96;
    b.raw('orb', upOrbX, 108, 38, 38);
    const barrierX = pitX + 4 * TILE;
    b.raw('block', barrierX, 0, 2 * TILE, 2 * TILE);
    b.raw('spike', barrierX + 22, 2 * TILE, TILE, TILE);
    const slamOrbX = barrierX + 2 * TILE + 26;
    b.raw('slam_orb', slamOrbX, 178, 42, 42);
    const wallX = slamOrbX + 102;
    addSpikedHangingWall(wallX, 82, 4, 6);
  };

  /** Pattern E: Chained Double Bounce-Pad Sky-Chain over floor spike pits */
  const bouncePadChain = (bar: number, beat: number, bounces = 2): void => {
    let curX = pxAt(bar, beat);
    const padSpan = 318; // exact flat pad launch span at 420 px/s
    for (let i = 0; i < bounces; i++) {
      b.raw('pad', curX, 0, TILE, 14);
      // 4 spikes tucked cleanly inside each parabolic pad arc
      for (let s = 0; s < 4; s++) {
        b.raw('spike', curX + TILE + 12 + s * TILE, 0, TILE, TILE);
      }
      curX += padSpan;
    }
  };

  /** Paired Teleport Wormhole Portal bypassing a towering impassable Void Monolith */
  const warpMonolith = (
    bar: number,
    beat: number,
    opts: {
      elevatedEntry?: boolean;
      wallTilesW?: number;
      wallTilesH?: number;
      color?: string;
      label?: string;
    } = {},
  ): void => {
    const elevated = Boolean(opts.elevatedEntry);
    const wallW = (opts.wallTilesW ?? 4) * TILE;
    const wallH = (opts.wallTilesH ?? 8) * TILE;
    const col = opts.color ?? '#00f0ff';
    const entryX = pxAt(bar, beat);
    const wallX = entryX + 58;
    const exitX = wallX + wallW + 52;
    if (elevated) {
      b.raw('spike', entryX - 34, 0, TILE, TILE);
      b.raw('spike', entryX + 12, 0, TILE, TILE);
    }
    b.raw('block', wallX, 0, wallW, wallH);
    warpPortals.push({
      id: nextPortalId++,
      entryX,
      entryY: elevated ? 74 : 4,
      entryH: elevated ? 86 : 90,
      exitX,
      exitY: 0,
      exitVy: elevated ? 100 : 0,
      color: col,
      label: opts.label ?? (elevated ? 'JUMP WARP' : 'WARP IN'),
      triggered: false,
    });
  };

  /** Stacked FAST / SLOW Speed-Orb choice gate */
  const speedChoice = (
    bar: number,
    beat: number,
    topKind: 'speed_fast' | 'speed_slow' | 'speed_normal',
    bottomKind: 'speed_fast' | 'speed_slow' | 'speed_normal',
  ): void => {
    const x = pxAt(bar, beat);
    b.raw(bottomKind, x, 10, 38, 38);
    b.raw(topKind, x, 106, 38, 38);
  };

  const normalResetOrb = (bar: number, beat: number): void => {
    b.raw('speed_normal', pxAt(bar, beat), 16, 38, 38);
  };

  /** Wide FAST-required 5 or 6-spike long jump framed by a floating prism arch */
  const fastLongJump = (bar: number, beat: number, spikeCount = 5): void => {
    const x0 = pxAt(bar, beat);
    for (let i = 0; i < spikeCount; i++) {
      b.raw('spike', x0 + i * TILE, 0, TILE, TILE);
    }
    b.raw('block', x0 + TILE, 5 * TILE, (spikeCount - 2) * TILE, TILE);
  };

  /** Tight SLOW-required rising short-hop precision staircase (stride 150 px) */
  const slowPrecisionHops = (bar: number, beat: number, padCount = 3): void => {
    const x0 = pxAt(bar, beat);
    const padW = 56;
    const gapW = 94;
    b.raw('block', x0, 0, 2 * TILE, TILE);
    let curX = x0 + 2 * TILE;
    for (let p = 0; p < padCount; p++) {
      b.raw('spike', curX + 2, 0, 29, TILE);
      b.raw('spike', curX + 32, 0, 29, TILE);
      b.raw('spike', curX + 62, 0, 29, TILE);
      curX += gapW;
      const isLast = p === padCount - 1;
      const w = isLast ? 4 * TILE : padW;
      b.raw('block', curX, 0, w, (p + 2) * TILE);
      curX += w;
    }
  };

  /** Upside-Down Gravity Pattern: Ceiling Bounce Pad -> Black Slam Orb UP -> Safe Pass Over Floor Spiked Wall */
  const invertedPadSlamWall = (bar: number, beat: number, pitSpikes = 3, wallWidthTiles = 3): void => {
    const x0 = pxAt(bar, beat);
    // Ceiling-mounted bounce pad launches player DOWNWARD from the 396 px ceiling rail
    b.raw('pad', x0, INVERTED_CEILING_PX - 14, TILE, 14);
    for (let i = 0; i < pitSpikes; i++) {
      b.raw('ceiling_spike', x0 + TILE + i * TILE, INVERTED_CEILING_PX - TILE, TILE, TILE);
    }
    // Black Slam Orb floats near the lower apex (~180 px above floor): tapping slams you STRAIGHT UP to y=356!
    const orbX = x0 + TILE + pitSpikes * TILE + 8;
    b.raw('slam_orb', orbX, INVERTED_CEILING_PX - 174 - 42, 42, 42);
    // Floor-mounted side-spiked wall rises up to y = 308 px (safe 88 px ceiling corridor above!)
    const wallX = orbX + 112;
    addUpsideDownSpikedWall(wallX, INVERTED_CEILING_PX - 88, wallWidthTiles);
  };

  /** Flight Moving Obstacles for Zone 5 (30-second Flappy Bird finale, Bars 48–64) */
  const movingGate = (
    bar: number,
    beat: number,
    gapHeightTiles: number,
    minGapBottomTiles: number,
    maxGapBottomTiles: number,
    omega: number,
    phase = 0,
    widthTiles = 1.6,
  ): void => {
    movingObstacles.push({
      id: movingId++,
      type: 'block',
      x: pxAt(bar, beat),
      y: 0,
      w: Math.round(widthTiles * TILE),
      h: FLIGHT_CEILING_PX,
      flightMotion: {
        kind: 'oscillate-gate',
        gapHeightPx: Math.round(gapHeightTiles * TILE),
        minGapBottomPx: Math.round(minGapBottomTiles * TILE),
        maxGapBottomPx: Math.round(maxGapBottomTiles * TILE),
        omega,
        phase,
      },
    });
  };

  const movingBlock = (
    bar: number,
    beat: number,
    minTileY: number,
    maxTileY: number,
    widthTiles: number,
    heightTiles: number,
    omega: number,
    phase = 0,
  ): void => {
    movingObstacles.push({
      id: movingId++,
      type: 'block',
      x: pxAt(bar, beat),
      y: Math.round(minTileY * TILE),
      w: Math.round(widthTiles * TILE),
      h: Math.round(heightTiles * TILE),
      flightMotion: {
        kind: 'oscillate-block',
        minY: Math.round(minTileY * TILE),
        maxY: Math.round(maxTileY * TILE),
        omega,
        phase,
      },
    });
  };

  // ==================== ZONE 1: DROP PROTOCOL (Bars 0–12 | 0:00 – 0:22.5) ====================
  // Dense rhythmic opener + double bounce-pad chain + Teleporter #1 + Black Slam Orbs #1 & #2
  b.spikes(1, 3.0, 1);
  b.spikes(2, 1.8, 2);
  b.block(3, 0.2, 3, 1, 0);
  b.spikes(3, 2.2, 2);
  // Chained Double Bounce-Pad Vault (Bar 4.1)
  bouncePadChain(4, 0.4, 2);
  b.spikes(5, 1.8, 2);
  // Black Slam Orb #1 (Pad -> Black Orb -> Under Spiked Wall, Bar 6.0)
  padSlamWall(6, 0.0, 3, 3);
  // Extra Bounce Pad arc over 3 spikes + saw + Teleporter #1 past an 8-tile Void Monolith (Bars 6.9–8.5)
  b.pad(6, 3.6);
  b.spikes(7, 0.2, 3);
  b.saw(7, 2.6, 1.2, 1.1);
  warpMonolith(8, 0.6, { elevatedEntry: false, wallTilesW: 4, wallTilesH: 8, color: '#00f0ff', label: 'WARP IN' });
  b.spikes(9, 0.0, 2);
  // Black Slam Orb #2 (Step Jump -> Black Orb -> Low Spiked Wall, Bar 9.6)
  jumpSlamWall(9, 2.4, 3);
  // Final Bounce Pad launch onto sky platform right before CP 1 (Bar 10.9)
  b.pad(10, 3.6);
  b.block(11, 0.5, 3, 1, 2);

  // ==================== ZONE 2: VELOCITY CHUTE (Bars 12–24 | 0:22.5 – 0:45.0) ====================
  // CP 1 at Bar 12.0 — Speed Orbs (FAST & SLOW), Bounce Pads, Teleporter #2, Black Slam Orbs!
  b.spikes(12, 1.4, 2);
  // Speed Choice #1: Jump onto FAST (top) over SLOW (bottom) -> 5-spike hyper jump + FAST pad vault -> 1x reset!
  speedChoice(12, 3.2, 'speed_fast', 'speed_slow');
  fastLongJump(13, 2.4, 5);
  b.pad(14, 0.9);
  b.spikes(14, 1.4, 5);
  b.spikes(15, 0.6, 5);
  normalResetOrb(15, 3.5);

  // Pad Skybridge -> Drop-Off Black Slam Orb #3 -> Quick Pad Slam Orb #4 (Bars 16.5–18.3)
  skybridgeSlamWall(16, 2.0, 4);
  padSlamWall(17, 2.8, 3, 2);

  // Teleporter #2 (Jump-In Elevated Warp past an 8-tile Void Monolith, Bar 18.6) + Bounce Pad Vault
  warpMonolith(18, 2.4, { elevatedEntry: true, wallTilesW: 4, wallTilesH: 8, color: '#ff4fd8', label: 'JUMP WARP' });
  b.pad(19, 1.3);
  b.spikes(19, 1.7, 3);

  // Speed Choice #2: Jump onto SLOW (top) over FAST (bottom) -> Tight 3-pad SLOW precision staircase!
  speedChoice(20, 0.4, 'speed_slow', 'speed_fast');
  slowPrecisionHops(20, 3.4, 3);
  normalResetOrb(22, 0.2);
  // Pre-CP 2 Black Slam Orb #5 + 2-spike closer (Bars 22.3–23.5)
  padSlamWall(22, 1.6, 3, 2);
  b.spikes(23, 2.2, 2);

  // ==================== ZONE 3: ANTIGRAV VAULT — UPSIDE-DOWN GRAVITY ZONE (Bars 24–36 | 0:45 – 1:07.5) ====================
  // CP 2 at Bar 24.0 -> Gravity Invert Portal flips player onto the 396 px neon ceiling rail!
  const invertStartX = pxAt(24, 1.6);
  const invertFlipX = pxAt(24, 2.6);
  const invertEndX = pxAt(24, 3.6);

  const returnStartX = pxAt(34, 3.2);
  const returnFlipX = pxAt(35, 0.2);
  const returnEndX = pxAt(35, 1.2);

  // Dense ceiling spikes & inverted steps (hanging down from y = 396 px -> hop downward off the ceiling!)
  b.raw('ceiling_spike', pxAt(25, 2.4), INVERTED_CEILING_PX - TILE, TILE, TILE);
  b.raw('ceiling_spike', pxAt(26, 0.8), INVERTED_CEILING_PX - TILE, TILE, TILE);
  b.raw('ceiling_spike', pxAt(26, 0.8) + TILE, INVERTED_CEILING_PX - TILE, TILE, TILE);
  b.raw('block', pxAt(26, 3.0), INVERTED_CEILING_PX - TILE, 3 * TILE, TILE);
  b.raw('ceiling_spike', pxAt(27, 1.4), INVERTED_CEILING_PX - TILE, TILE, TILE);
  b.raw('block', pxAt(27, 2.8), INVERTED_CEILING_PX - TILE, 3 * TILE, TILE);
  b.raw('ceiling_spike', pxAt(28, 1.4), INVERTED_CEILING_PX - TILE, TILE, TILE);
  b.raw('ceiling_spike', pxAt(28, 1.4) + TILE, INVERTED_CEILING_PX - TILE, TILE, TILE);

  // Upside-Down Bounce Pad -> Black Slam Orb UP -> Safe Ceiling Corridor above floor spiked wall! (Bar 29.0)
  invertedPadSlamWall(29, 0.0, 3, 3);

  // Upside-Down Chained Double Ceiling Bounce-Pad Vault over hanging ceiling spikes! (Bars 30.1–31.8)
  {
    let curX = pxAt(30, 0.4);
    for (let i = 0; i < 2; i++) {
      b.raw('pad', curX, INVERTED_CEILING_PX - 14, TILE, 14);
      for (let s = 0; s < 4; s++) {
        b.raw('ceiling_spike', curX + TILE + 12 + s * TILE, INVERTED_CEILING_PX - TILE, TILE, TILE);
      }
      curX += 318;
    }
  }
  b.raw('ceiling_spike', pxAt(31, 3.0), INVERTED_CEILING_PX - TILE, TILE, TILE);

  // Upside-Down Teleporter #3 (Ceiling Warp bypassing a hanging ceiling monolith, Bar 32.3)
  {
    const entryX = pxAt(32, 1.2);
    const wallX = entryX + 56;
    const wallW = 4 * TILE;
    const exitX = wallX + wallW + 48;
    b.raw('block', wallX, 2 * TILE, wallW, INVERTED_CEILING_PX - 2 * TILE);
    warpPortals.push({
      id: nextPortalId++,
      entryX,
      entryY: INVERTED_CEILING_PX - 96,
      entryH: 90,
      exitX,
      exitY: INVERTED_CEILING_PX - 40,
      exitVy: 0,
      color: '#c084fc',
      label: 'CEIL WARP',
      triggered: false,
    });
  }

  // Second Upside-Down Pad-Slam Vault + final ceiling spike right before Return Portal! (Bars 33.4–34.4)
  invertedPadSlamWall(33, 1.6, 3, 3);
  b.raw('ceiling_spike', pxAt(34, 1.6), INVERTED_CEILING_PX - TILE, TILE, TILE);

  // Return to Normal Gravity Portal at Bar 35.0 -> lands cleanly before CP 3 at Bar 36.0!

  // ==================== ZONE 4: SLAM GAUNTLET (Bars 36–48 | 1:07.5 – 1:30.0) ====================
  // CP 3 at Bar 36.0 — High-density Runner climax before the 30-second Flappy Bird finale!
  // Dense Up-Orb -> Black-Slam-Orb Vault (Bar 36.5) + Jump-Slam Wall (Bar 37.8)
  upDownOrbVault(36, 2.0);
  jumpSlamWall(37, 3.4, 2);

  // Triple Bounce-Pad Sky-Chain (Bar 39.0) + quick spikes
  bouncePadChain(39, 0.2, 3);
  b.spikes(40, 2.2, 2);

  // Double-Blink Teleporter Vault #4 & #5 (Bars 41.0–42.2)
  {
    const entryA = pxAt(41, 0.2);
    const wallAX = entryA + 52;
    const islandX = wallAX + 4 * TILE + 44;
    const islandW = 6 * TILE;
    const entryB = islandX + islandW - 36;
    const wallBX = entryB + 52;
    const exitB = wallBX + 4 * TILE + 48;
    b.raw('block', wallAX, 0, 4 * TILE, 8 * TILE);
    b.raw('block', islandX, 0, islandW, TILE);
    b.raw('block', wallBX, 0, 4 * TILE, 8 * TILE);
    warpPortals.push({
      id: nextPortalId++,
      entryX: entryA,
      entryY: 6,
      entryH: 90,
      exitX: islandX + 20,
      exitY: TILE,
      exitVy: 0,
      color: '#00f5a0',
      label: 'BLINK 1',
      triggered: false,
    });
    warpPortals.push({
      id: nextPortalId++,
      entryX: entryB,
      entryY: TILE + 4,
      entryH: 88,
      exitX: exitB,
      exitY: 0,
      exitVy: 0,
      color: '#ffbe0b',
      label: 'BLINK 2',
      triggered: false,
    });
  }

  // Pad-Slam Wall (Bar 42.3) -> Speed Choice #3 (Bar 43.3): FAST (bottom) vs SLOW (top) -> 6-spike hyper chasm + FAST pad vault -> 1x reset!
  padSlamWall(42, 1.2, 3, 2);
  speedChoice(43, 1.4, 'speed_slow', 'speed_fast');
  fastLongJump(44, 0.2, 6);
  b.pad(44, 3.2);
  b.spikes(44, 3.6, 5);
  normalResetOrb(45, 2.4);

  // Final Runner Black-Slam Pad Vault + Teleporter #6 blinking straight into CP 4 & the 30-second Flappy Bird Portal!
  padSlamWall(46, 0.0, 4, 3);
  warpMonolith(47, 0.2, { elevatedEntry: false, wallTilesW: 4, wallTilesH: 8, color: '#38e8ff', label: 'FLIGHT WARP' });

  // ==================== ZONE 5: STELLAR FLIGHT — 30-SECOND FLAPPY BIRD ZONE (Bars 48–64 | 1:30 – 2:00) ====================
  // CP 4 & FLIGHT MODE Portal at Bar 48.0 (exact 16 bars = 30.0 seconds of Flappy Bird flight!)
  const flightStartX = pxAt(48, 0);

  // Clean 1.0 s launch grace (Bar 48.0–48.5), then dense moving space gates & bobbing cores!
  b.flightGate(49, 0.2, 3.6, 4.1, FLIGHT_CEILING_TILES, 1.4);          // warm-up launch gate
  movingGate(49, 3.2, 3.9, 1.2, 5.7, 1.65, 0.3);                       // gliding gate #1
  movingBlock(50, 2.2, 1.2, 7.6, 2.0, 2.0, 1.9, 1.1);                  // bobbing space core
  movingGate(51, 1.2, 3.8, 1.0, 5.9, 1.75, 2.4);                       // counter-phase gate #1
  movingGate(52, 0.2, 3.8, 1.0, 5.9, 1.75, 5.5);                       // counter-phase gate #2
  movingBlock(52, 3.2, 1.0, 4.5, 2.0, 2.0, 2.1, 0.4);                  // low bobber
  movingBlock(53, 1.4, 4.8, 8.0, 2.0, 2.0, 2.1, 3.5);                  // staggered high bobber
  b.flightGate(54, 0.4, 5.6, 3.7, FLIGHT_CEILING_TILES, 1.4);          // high static space pylon
  movingGate(54, 3.4, 3.75, 1.1, 5.9, 1.9, 0.8);                       // 3-gate wave trio #1
  movingGate(55, 2.4, 3.75, 1.1, 5.9, 1.9, 2.2);                       // 3-gate wave trio #2
  movingGate(56, 1.4, 3.75, 1.1, 5.9, 1.9, 3.6);                       // 3-gate wave trio #3
  movingBlock(57, 0.8, 1.2, 7.8, 2.2, 2.0, 2.2, 2.0);                  // fast bobbing monolith
  movingGate(57, 3.6, 3.75, 1.0, 6.0, 2.05, 1.5);                      // brisk gliding gate
  b.flightGate(58, 2.8, 2.0, 3.8, FLIGHT_CEILING_TILES, 1.4);          // low static anchor
  movingBlock(59, 1.8, 1.4, 7.4, 2.0, 2.0, 2.1, 3.1);                  // agile core
  movingGate(60, 0.8, 3.8, 1.1, 5.9, 1.9, 0.5);                        // sweeping gate #1
  movingGate(61, 0.0, 3.8, 1.2, 5.8, 1.85, 3.7);                       // sweeping gate #2
  movingBlock(61, 3.0, 1.8, 7.2, 2.0, 2.0, 2.0, 1.4);                  // final bobber
  movingGate(62, 2.0, 3.9, 1.4, 5.6, 1.7, 2.8);                        // final moving gate -> Finish Portal!

  // 5 Plasma Fuel Cells inside the 30-second Flappy Bird zone (need at least 3 of 5 to finish!)
  const fuelCells: FuelCell[] = [
    { id: 1, x: pxAt(50, 0.8), y: 242, collected: false }, // clean corridor between Gate 1 & Core 1
    { id: 2, x: pxAt(52, 2.0), y: 286, collected: false }, // clean corridor before staggered bobbers
    { id: 3, x: pxAt(54, 2.0), y: 290, collected: false }, // clean lane after high static pylon
    { id: 4, x: pxAt(58, 1.2), y: 215, collected: false }, // clean lane before low static anchor
    { id: 5, x: pxAt(61, 1.6), y: 256, collected: false }, // final fuel cell before victory gates
  ];

  const modeSegments: ModeSegment[] = [
    { startX: 0, mode: 'runner' },
    {
      startX: flightStartX,
      mode: 'flight',
      lethalBoundsStartX: flightStartX + SPEED * 1.0, // 1.0 s launch grace!
      portalLabel: 'FLAPPY FLIGHT · 30s',
    },
  ];

  const gravityBoundaries: GravityBoundary[] = [
    {
      startX: invertStartX,
      flipX: invertFlipX,
      endX: invertEndX,
      toGravityDirection: -1,
      label: 'UPSIDE-DOWN GRAVITY',
    },
    {
      startX: returnStartX,
      flipX: returnFlipX,
      endX: returnEndX,
      toGravityDirection: 1,
      label: 'NORMAL GRAVITY',
    },
  ];

  const checkpoints: Checkpoint[] = [
    { index: 0, x: pxAt(12, 0), label: 'CP 1', zoneName: 'VELOCITY CHUTE', activated: false },
    { index: 1, x: pxAt(24, 0), label: 'CP 2', zoneName: 'ANTIGRAV VAULT', activated: false },
    { index: 2, x: pxAt(36, 0), label: 'CP 3', zoneName: 'SLAM GAUNTLET', activated: false },
    {
      index: 3,
      x: flightStartX,
      label: 'CP 4',
      zoneName: 'STELLAR FLIGHT',
      activated: false,
      spawnY: 222,
      spawnGravityDirection: 1,
    },
  ];

  const zones: ZoneTheme[] = [
    {
      startX: pxAt(0),
      name: 'DROP PROTOCOL',
      skyTop: '#040916',
      skyBottom: '#0b1e36',
      horizonGlow: '#00f5a0',
      gridColor: '#10b981',
      accent: '#00f5a0',
      accentSecondary: '#ff2d78',
    },
    {
      startX: pxAt(12),
      name: 'VELOCITY CHUTE',
      skyTop: '#08061c',
      skyBottom: '#1c1240',
      horizonGlow: '#ffbe0b',
      gridColor: '#f59e0b',
      accent: '#ffbe0b',
      accentSecondary: '#38e8ff',
    },
    {
      startX: pxAt(24),
      name: 'ANTIGRAV VAULT',
      skyTop: '#120520',
      skyBottom: '#2d0f4a',
      horizonGlow: '#c084fc',
      gridColor: '#a855f7',
      accent: '#c084fc',
      accentSecondary: '#00f0ff',
    },
    {
      startX: pxAt(36),
      name: 'SLAM GAUNTLET',
      skyTop: '#160612',
      skyBottom: '#350d26',
      horizonGlow: '#ff2d78',
      gridColor: '#ff4fd8',
      accent: '#ff4fd8',
      accentSecondary: '#00f5a0',
    },
    {
      startX: flightStartX,
      name: 'STELLAR FLIGHT',
      skyTop: '#050b1f',
      skyBottom: '#11254d',
      horizonGlow: '#38e8ff',
      gridColor: '#00f0ff',
      accent: '#00f0ff',
      accentSecondary: '#ffbe0b',
    },
  ];

  const staticObstacles = b.build().obstacles;
  const allObstacles = [...staticObstacles, ...movingObstacles].sort((a, c) => a.x - c.x);

  return {
    id: 'level-12',
    number: 12,
    name: '12 // GRAVITY SLAM',
    subtitle: 'Space · Black Slam Orbs · Teleporters · Speed Orbs · Antigrav · 30s Flight',
    difficulty: 'HYPER SLAM',
    mode: 'runner',
    worldTheme: 'gravity-slam',
    musicTrack: 'gravity-slam',
    flightConfig: LEVEL12_FLIGHT_CONFIG,
    modeSegments,
    gravityBoundaries,
    invertedCeilingPx: INVERTED_CEILING_PX,
    warpPortals,
    fuelCells,
    fuelConfig: {
      totalBurnTanks: 1.75,
      cellRefill: 0.34,
    },
    bpm: BPM,
    speed: SPEED,
    durationSeconds,
    lengthPx,
    maxLives: 6,
    checkpoints,
    zones,
    obstacles: allObstacles,
  };
}

export const LEVEL_12: LevelDefinition = createLevel12();
