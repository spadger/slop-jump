import type {
  Checkpoint,
  FlightPhysicsConfig,
  FuelCell,
  LevelDefinition,
  ModeSegment,
  Obstacle,
  WarpPortal,
  ZoneTheme,
} from '../types';
import { LevelBuilder, TILE } from './builder';

const BPM = 128;
const SPEED = 400; // Crisp rhythmic pace: 48 bars at 128 BPM = exact 90.0 seconds (36,000 px)
const TOTAL_BARS = 48;
const CEILING_TILES = 10; // 440 px corridor (shared cleanly by Spider, Phase Flip, and Flappy Warp!)
const CEILING_PX = CEILING_TILES * TILE; // 440 px

const LEVEL13_FLIGHT_CONFIG: FlightPhysicsConfig = {
  controlMode: 'hold-thrust',
  gravity: 1120,
  thrustAccel: 2620,
  gravityDirection: 1,
  flipBrakeFactor: 0.55,
  maxVyUp: 370,
  maxVyDown: -370,
  ceilingHeightPx: CEILING_PX,
  spawnY: 200,
  lethalBounds: true,
};

/**
 * Level 13: "13 // ARACHNID PHASE"
 * Exact 1 minute 30 seconds (48 bars @ 128 BPM = 90.0 s, 36,000 px, 4 checkpoints, 6 lives):
 * - Act I  (0:00–0:30, Bars  0–16): Cyber Spider Mode — click / Space / tap instantly teleports
 *   vertically to the opposite wall (floor <-> ceiling or mid-air spider deck) with vertical laser beams.
 * - Act II (0:30–1:00, Bars 16–32): Level 4 Phase Rift mechanic — tap Space to flip gravity mid-air
 *   with 540-degree / 250 ms spins through prism gates, islands, spires, and oscillating gates.
 * - Act III (1:00–1:30, Bars 32–48): Flappy Bird with Gravity Inversions at 4 Paired Teleport Portals —
 *   each portal warps past an impassable full-height wall and flips gravity (+1 <-> -1) on exit,
 *   with 5 plasma fuel cells across horizontal flight (need at least 3 to reach the finish).
 */
export function createLevel13(): LevelDefinition {
  const b = new LevelBuilder(BPM, SPEED);
  const lengthPx = b.xAt(TOTAL_BARS, 0);
  const durationSeconds = Math.round(lengthPx / SPEED);

  const warpPortals: WarpPortal[] = [];
  const movingObstacles: Obstacle[] = [];
  let nextPortalId = 1;
  let movingId = 13000;

  const pxAt = (bar: number, beat = 0): number => b.xAt(bar, beat);

  /**
   * Pixel-exact floor hazard filler for Cyber Spider Mode:
   * fills [x0, x1] strictly inside bounds with spikes, tall spiked monoliths, or saws.
   */
  const fillFloorHazard = (
    x0: number,
    x1: number,
    style: 'spikes' | 'wall3' | 'wall4' | 'saw' = 'spikes',
  ): void => {
    const span = Math.floor(x1 - x0);
    if (span < TILE) return;
    if (style === 'saw' && span >= TILE * 2) {
      const cx = Math.round((x0 + x1) * 0.5);
      b.raw('saw', cx - 34, 6, 68, 68);
      // Guard flanks with spikes if wide enough
      if (cx - 34 - x0 >= TILE) {
        const leftCount = Math.floor((cx - 34 - x0) / TILE);
        for (let i = 0; i < leftCount; i++) b.raw('spike', x0 + i * TILE, 0, TILE, TILE);
      }
      if (x1 - (cx + 34) >= TILE) {
        const rightCount = Math.floor((x1 - (cx + 34)) / TILE);
        for (let i = 0; i < rightCount; i++) b.raw('spike', cx + 34 + i * TILE, 0, TILE, TILE);
      }
      return;
    }
    const count = Math.floor(span / TILE);
    if ((style === 'wall3' || style === 'wall4') && count >= 2) {
      const hTiles = style === 'wall4' ? 4 : 3;
      const wallCount = Math.min(count, 3);
      const wallX = x0 + Math.floor(((count - wallCount) * TILE) / 2);
      b.raw('block', wallX, 0, wallCount * TILE, hTiles * TILE);
      for (let i = 0; i < wallCount; i++) {
        b.raw('spike', wallX + i * TILE, hTiles * TILE, TILE, TILE);
      }
      // Fill remaining flanking tiles with floor spikes
      for (let x = x0; x + TILE <= wallX; x += TILE) {
        b.raw('spike', x, 0, TILE, TILE);
      }
      for (let x = wallX + wallCount * TILE; x + TILE <= x1; x += TILE) {
        b.raw('spike', x, 0, TILE, TILE);
      }
      return;
    }
    for (let i = 0; i < count; i++) {
      b.raw('spike', x0 + i * TILE, 0, TILE, TILE);
    }
  };

  /**
   * Pixel-exact ceiling hazard filler for Cyber Spider Mode:
   * fills [x0, x1] hanging down from CEILING_PX (440 px) with ceiling spikes, monoliths, or saws.
   */
  const fillCeilHazard = (
    x0: number,
    x1: number,
    style: 'spikes' | 'wall3' | 'wall4' | 'saw' = 'spikes',
  ): void => {
    const span = Math.floor(x1 - x0);
    if (span < TILE) return;
    if (style === 'saw' && span >= TILE * 2) {
      const cx = Math.round((x0 + x1) * 0.5);
      b.raw('saw', cx - 34, CEILING_PX - 74, 68, 68);
      if (cx - 34 - x0 >= TILE) {
        const leftCount = Math.floor((cx - 34 - x0) / TILE);
        for (let i = 0; i < leftCount; i++) b.raw('ceiling_spike', x0 + i * TILE, CEILING_PX - TILE, TILE, TILE);
      }
      if (x1 - (cx + 34) >= TILE) {
        const rightCount = Math.floor((x1 - (cx + 34)) / TILE);
        for (let i = 0; i < rightCount; i++) {
          b.raw('ceiling_spike', cx + 34 + i * TILE, CEILING_PX - TILE, TILE, TILE);
        }
      }
      return;
    }
    const count = Math.floor(span / TILE);
    if ((style === 'wall3' || style === 'wall4') && count >= 2) {
      const hTiles = style === 'wall4' ? 4 : 3;
      const wallCount = Math.min(count, 3);
      const wallX = x0 + Math.floor(((count - wallCount) * TILE) / 2);
      const bottomY = CEILING_PX - hTiles * TILE;
      b.raw('block', wallX, bottomY, wallCount * TILE, hTiles * TILE);
      for (let i = 0; i < wallCount; i++) {
        b.raw('ceiling_spike', wallX + i * TILE, bottomY - TILE, TILE, TILE);
      }
      for (let x = x0; x + TILE <= wallX; x += TILE) {
        b.raw('ceiling_spike', x, CEILING_PX - TILE, TILE, TILE);
      }
      for (let x = wallX + wallCount * TILE; x + TILE <= x1; x += TILE) {
        b.raw('ceiling_spike', x, CEILING_PX - TILE, TILE, TILE);
      }
      return;
    }
    for (let i = 0; i < count; i++) {
      b.raw('ceiling_spike', x0 + i * TILE, CEILING_PX - TILE, TILE, TILE);
    }
  };

  /**
   * Builds a relentless Geometry-Dash-style Cyber Spider opposing-pocket chain.
   * For every step, the destination wall is blocked right up to pocketStart (punishing early clicks)
   * and the current wall is blocked right at pocketStart + pocketPx (punishing late clicks).
   */
  interface SpiderStep {
    /** Distance to scuttle on the newly reached wall before the next pocket opens */
    runPx: number;
    /** Exact safe click pocket width where BOTH walls are clear (px) */
    pocketPx: number;
    /** Hazard placed on the current wall immediately after the pocket */
    style: 'spikes' | 'wall3' | 'wall4' | 'saw';
  }
  const spiderGauntlet = (
    startX: number,
    startWall: 'floor' | 'ceil',
    steps: SpiderStep[],
  ): { endX: number; endWall: 'floor' | 'ceil' } => {
    let wall: 'floor' | 'ceil' = startWall;
    let curX = startX;
    // Track continuous hazard spans on each wall to guarantee zero overlaps!
    let oppHazStart = startX - 180;
    for (const s of steps) {
      const pocketStart = curX;
      const pocketEnd = curX + s.pocketPx;
      // Block the opposite (destination) wall right up to pocketStart so clicking early kills you!
      if (wall === 'floor') {
        fillCeilHazard(oppHazStart, pocketStart, s.style === 'wall4' ? 'wall3' : 'spikes');
      } else {
        fillFloorHazard(oppHazStart, pocketStart, s.style === 'wall4' ? 'wall3' : 'spikes');
      }
      // Next pocket opens after running s.runPx on the destination wall
      const nextPocketStart = pocketEnd + s.runPx;
      // Block the old wall starting right at pocketEnd all the way to nextPocketStart!
      if (wall === 'floor') {
        fillFloorHazard(pocketEnd, nextPocketStart, s.style);
      } else {
        fillCeilHazard(pocketEnd, nextPocketStart, s.style);
      }
      // After flipping to destination wall, the old wall is now the opposite wall for the next step
      oppHazStart = nextPocketStart;
      wall = wall === 'floor' ? 'ceil' : 'floor';
      curX = nextPocketStart;
    }
    return { endX: curX, endWall: wall };
  };

  /**
   * Spiked mid-air Cyber Spider deck:
   * - safeSide: 'bottom' -> spikes cover the TOP (must latch onto UNDERSIDE from floor!)
   * - safeSide: 'top'    -> ceiling spikes cover the UNDERSIDE (must latch onto TOP from ceiling!)
   */
  const spikedSpiderDeck = (
    x0: number,
    yTiles: number,
    wTiles: number,
    safeSide: 'bottom' | 'top',
  ): void => {
    const yPx = yTiles * TILE;
    b.raw('block', x0, yPx, wTiles * TILE, TILE);
    if (safeSide === 'bottom') {
      for (let i = 0; i < wTiles; i++) {
        b.raw('spike', x0 + i * TILE, yPx + TILE, TILE, TILE);
      }
    } else {
      for (let i = 0; i < wTiles; i++) {
        b.raw('ceiling_spike', x0 + i * TILE, yPx - TILE, TILE, TILE);
      }
    }
  };

  /**
   * Tight Spider Squeeze Overhang:
   * Places a spiked low-clearance block leaving ONLY ~68-74 px of vertical clearance
   * so the 40 px cyber-spider barely squeezes underneath (floor squeeze) or above (ceiling squeeze)!
   */
  const spiderSqueeze = (
    x0: number,
    wTiles: number,
    lane: 'floor' | 'ceil',
    clearancePx = 68,
  ): void => {
    const wPx = wTiles * TILE;
    if (lane === 'floor') {
      // Spider runs along y = 0..40; overhang bottom sits at clearancePx (~68 px) with spikes on TOP!
      b.raw('block', x0, clearancePx, wPx, TILE);
      for (let i = 0; i < wTiles; i++) {
        b.raw('spike', x0 + i * TILE, clearancePx + TILE, TILE, TILE);
      }
    } else {
      // Spider runs along ceiling y = 400..440; overhang top sits at CEILING_PX - clearancePx (~372 px) with spikes BELOW!
      const blockY = CEILING_PX - clearancePx - TILE;
      b.raw('block', x0, blockY, wPx, TILE);
      for (let i = 0; i < wTiles; i++) {
        b.raw('ceiling_spike', x0 + i * TILE, blockY - TILE, TILE, TILE);
      }
    }
  };

  /**
   * Micro-Pocket Needle Trap:
   * A tiny 2-tile (88 px) safe landing slot wedged tightly between lethal spikes on BOTH sides,
   * barely wide enough to fit the 40 px spider on a precision vertical teleport!
   */
  const microLedge = (
    x0: number,
    yTiles: number,
    wTiles: number,
    safeSide: 'bottom' | 'top',
  ): void => {
    spikedSpiderDeck(x0, yTiles, wTiles, safeSide);
  };

  /** Moving vertical flight gate */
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
      h: CEILING_PX,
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

  /** Moving floating barrier core */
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

  /**
   * Act III Flappy Bird Inversion Teleport Portal:
   * A towering full-height (0..440 px) impassable Void Wall seals the corridor.
   * Flying into the glowing Entry Portal warps you cleanly past the wall AND immediately
   * inverts gravity (exitGravityDirection: -1 or +1) with a 540-deg spin!
   */
  const flightInvertPortal = (
    bar: number,
    beat: number,
    entryCenterY: number,
    exitY: number,
    toGravityDir: 1 | -1,
    color: string,
  ): void => {
    const entryX = pxAt(bar, beat);
    const wallX = entryX + 64;
    const wallW = 3 * TILE;
    const exitX = wallX + wallW + 64;
    // Full-height impassable wall spanning floor to ceiling
    b.raw('block', wallX, 0, wallW, CEILING_PX);
    warpPortals.push({
      id: nextPortalId++,
      entryX,
      entryY: Math.max(36, entryCenterY - 54),
      entryH: 108,
      exitX,
      exitY,
      exitVy: 0,
      exitGravityDirection: toGravityDir,
      color,
      label: toGravityDir === -1 ? 'WARP · INVERT' : 'WARP · NORMAL',
      triggered: false,
    });
  };

  // =========================================================================
  // ACT I: DEMON-GRADE CYBER SPIDER MODE (0:00 – 0:30 | Bars 0–16, x = 0..12,000)
  // Brutal high-APM Spider teleport chains + tight low-clearance squeeze tunnels
  // (~68 px headroom) + razor-narrow 88-108 px micro-pockets that barely fit the 40 px spider!
  // =========================================================================

  // --- ZONE 1: ARACHNID GRID (0:00 – 0:15, x = 0..6,000) ---
  // Setpiece 1 (x = 560..2,240): 8-click Rapid-Fire Micro-Pocket Opener (112 -> 94 px pockets!)
  // Plus a tight 68 px floor squeeze & ceiling squeeze right inside the run lanes!
  spiderGauntlet(560, 'floor', [
    { pocketPx: 112, runPx: 120, style: 'spikes' },
    { pocketPx: 108, runPx: 116, style: 'wall3' },
    { pocketPx: 104, runPx: 124, style: 'saw' },
    { pocketPx: 100, runPx: 108, style: 'wall4' },
    { pocketPx: 98, runPx: 112, style: 'spikes' },
    { pocketPx: 96, runPx: 116, style: 'wall3' },
    { pocketPx: 94, runPx: 112, style: 'saw' },
    { pocketPx: 94, runPx: 110, style: 'wall4' },
  ]);
  // Ends on FLOOR at x = 2,264!
  // Tight 68 px FLOOR SQUEEZE TUNNEL right out of Setpiece 1 (spider barely fits underneath!)
  spiderSqueeze(2290, 4, 'floor', 68);           // x = 2290..2466, only 68 px clearance for 40 px spider!

  // Setpiece 2 (x = 2,520..3,660): Tight Twin One-Sided Spiked Micro-Decks!
  // Floor spikes start at 2600; click UP inside narrow [2520..2600] under Deck A (4 tiles, safe UNDERSIDE)!
  fillCeilHazard(2500, 2808, 'spikes');
  microLedge(2540, 5, 4, 'bottom');              // x = 2540..2716, underside y = 180, spiked TOP
  fillFloorHazard(2580, 2756, 'wall3');          // monolith directly under Deck A
  // Click DOWN into razor 84 px floor pocket [2756..2840], then IMMEDIATELY click UP to ceiling [2808..2896]!
  fillFloorHazard(2896, 3360, 'spikes');
  // Snap DOWN inside tiny 96 px window [3080..3176] onto Deck B (5 tiles, safe TOP, spiked UNDERSIDE)!
  microLedge(3080, 4, 5, 'top');                 // x = 3080..3300, safe top y = 220
  fillCeilHazard(3180, 3440, 'wall3');           // ceiling monolith forces snap DOWN onto Deck B!
  // Drop off Deck B (x = 3300) -> lands cleanly flat on floor at x = 3457 (right edge 3497),
  // with a crisp runway into the tight 68 px FLOOR SQUEEZE at x = 3540 before Setpiece 3!
  spiderSqueeze(3540, 3, 'floor', 68);           // x = 3540..3672

  // Setpiece 3 (x = 3,740..5,800): 9-click Razor-Pocket Needle Sprint into CP 1 (x = 6,000)!
  // Pockets tighten from 100 px down to 88 px (barely 2 tiles wide for the 40 px spider!)
  spiderGauntlet(3740, 'floor', [
    { pocketPx: 100, runPx: 108, style: 'wall4' },
    { pocketPx: 98, runPx: 104, style: 'spikes' },
    { pocketPx: 96, runPx: 112, style: 'saw' },
    { pocketPx: 94, runPx: 104, style: 'wall4' },
    { pocketPx: 92, runPx: 104, style: 'spikes' },
    { pocketPx: 92, runPx: 110, style: 'wall3' },
    { pocketPx: 90, runPx: 106, style: 'saw' },
    { pocketPx: 88, runPx: 104, style: 'wall4' },
    { pocketPx: 88, runPx: 104, style: 'spikes' },
  ]);

  // Clean safe landing corridor across CP 1 (x = 6,000 / Bar 8.0) on BOTH floor and ceiling!

  // --- ZONE 2: WEB LATTICE (0:15 – 0:30, x = 6,000..12,000) ---
  // Tight 66 px CEILING + FLOOR opening squeeze right after CP 1 -> straight into 10-click barrage!
  // Setpiece 4 (x = 6,240..8,260): 10-click Hyper-Tight Wall-Slam Barrage (96 -> 84 px pockets!)
  spiderGauntlet(6240, 'floor', [
    { pocketPx: 96, runPx: 104, style: 'wall3' },
    { pocketPx: 94, runPx: 100, style: 'spikes' },
    { pocketPx: 92, runPx: 108, style: 'saw' },
    { pocketPx: 90, runPx: 100, style: 'wall4' },
    { pocketPx: 88, runPx: 100, style: 'spikes' },
    { pocketPx: 88, runPx: 108, style: 'wall4' },
    { pocketPx: 86, runPx: 100, style: 'saw' },
    { pocketPx: 86, runPx: 98, style: 'wall3' },
    { pocketPx: 84, runPx: 104, style: 'spikes' },
    { pocketPx: 84, runPx: 100, style: 'wall4' },
  ]);
  // Ends on FLOOR at x = 8,150! Squeeze through a 66 px ultra-tight floor tunnel!
  spiderSqueeze(8180, 4, 'floor', 66);           // x = 8180..8356 — barely fits the 40 px spider!

  // Setpiece 5 (x = 8,420..9,740): Demon Triple-Tier Micro-Deck Staircase!
  fillCeilHazard(8400, 8752, 'spikes');
  microLedge(8460, 5, 4, 'bottom');              // Deck 1: x = 8460..8636 (y = 220, barely clears wall3 spikes at 176!)
  fillFloorHazard(8500, 8700, 'wall3');          // monolith directly under Deck 1 — razor tight!
  // Snap DOWN into razor floor pocket [8700..8844], then snap UP to ceiling [8752..8844] (92 px pocket)!
  fillFloorHazard(8844, 9380, 'spikes');
  // Snap DOWN inside tiny 96 px window [9040..9136] onto Deck 2 (safe TOP, spiked UNDERSIDE)!
  microLedge(9040, 3, 5, 'top');                 // Deck 2: x = 9040..9260, safe top y = 176
  fillCeilHazard(9140, 9620, 'spikes');
  // From Deck 2 safe TOP -> snap UP onto Deck 3 (x = 9200..9464, y = 6, safe UNDERSIDE, spiked TOP)!
  microLedge(9200, 6, 6, 'bottom');              // Deck 3: x = 9200..9464, underside y = 224
  // Snap DOWN cleanly inside [9380..9464] onto floor into tight 66 px FLOOR SQUEEZE!
  spiderSqueeze(9580, 3, 'floor', 66);           // x = 9580..9712

  // Setpiece 6 (x = 9,780..11,680): 10-click Extreme Demon-Speed Finale (86 -> 80 px razor pockets!)
  // Barely 2 tiles wide — relentless double-time clicks racing into CP 2 & PHASE RIFT (x = 12,000)!
  spiderGauntlet(9780, 'floor', [
    { pocketPx: 86, runPx: 98, style: 'wall4' },
    { pocketPx: 86, runPx: 96, style: 'spikes' },
    { pocketPx: 84, runPx: 102, style: 'saw' },
    { pocketPx: 84, runPx: 96, style: 'wall4' },
    { pocketPx: 82, runPx: 94, style: 'spikes' },
    { pocketPx: 82, runPx: 100, style: 'wall4' },
    { pocketPx: 82, runPx: 96, style: 'saw' },
    { pocketPx: 80, runPx: 94, style: 'wall3' },
    { pocketPx: 80, runPx: 98, style: 'spikes' },
    { pocketPx: 80, runPx: 96, style: 'wall4' },
  ]);
  // Final 66 px squeeze right before the Phase Rift Portal!
  spiderSqueeze(11680, 3, 'floor', 66);          // x = 11680..11812 -> open runway into CP 2 (12,000)!

  // =========================================================================
  // ACT II: LEVEL 4 PHASE RIFT — TAP-TO-FLIP GRAVITY (0:30 – 1:00 | Bars 16–32)
  // =========================================================================
  const phaseStartX = pxAt(16, 0);

  // Clean 1.0 s launch grace after Bar 16.0, then classic Level 4 tap-to-flip prism flight!
  b.flightGate(17, 0.4, 3.2, 3.8, CEILING_TILES, 1.4);             // warm-up prism gate
  b.flightGate(18, 2.0, 5.0, 3.6, CEILING_TILES, 1.4);             // high gate
  b.flightGate(19, 3.4, 1.4, 3.6, CEILING_TILES, 1.4);             // low gate
  b.floatingIsland(21, 0.8, 4.0, 2.6, 1.8);                          // floating prism island (go over or under!)
  b.stalagmite(22, 1.6, 3.6, 1.8);                                 // bottom amethyst spire
  b.stalactite(23, 0.6, 3.6, 1.8, CEILING_TILES);                  // top amethyst spire
  movingGate(24, 0.8, 3.7, 1.1, 5.1, 1.6, 0.4);                    // gliding prism gate #1
  movingGate(25, 2.0, 3.7, 1.1, 5.1, 1.6, 3.5);                    // counter-phase gate #2
  b.floatingIsland(26, 3.2, 2.2, 2.4, 1.8);                          // staggered low island
  b.floatingIsland(27, 2.6, 5.6, 2.4, 1.8);                          // staggered high island
  b.stalagmite(28, 3.2, 3.8, 1.9);                                 // spire pair #1
  b.stalactite(29, 2.2, 3.8, 1.9, CEILING_TILES);                  // spire pair #2
  movingBlock(30, 2.0, 1.4, 6.4, 2.0, 2.0, 1.85, 1.2);             // bobbing prism core -> CP 3!

  // =========================================================================
  // ACT III: FLAPPY BIRD WITH INVERSIONS AT TELEPORT POINTS (1:00 – 1:30 | Bars 32–48)
  // =========================================================================
  const flappyStartX = pxAt(32, 0);

  // Segment A (Normal Gravity +1, Bars 32.0–35.0) -> Teleport #1 (INVERTS to -1!)
  b.flightGate(33, 0.6, 3.0, 3.8, CEILING_TILES, 1.4);
  movingGate(34, 0.4, 3.7, 1.2, 5.0, 1.65, 0.5);
  flightInvertPortal(35, 0.2, 195, 225, -1, '#ff2d78');

  // Segment B (Inverted Gravity -1, Bars 35.4–38.6) -> Teleport #2 (RESTORES +1!)
  b.flightGate(36, 1.6, 4.4, 3.8, CEILING_TILES, 1.4);
  movingBlock(37, 2.2, 1.4, 6.4, 2.0, 2.0, 1.8, 1.0);
  flightInvertPortal(38, 2.6, 245, 200, 1, '#00f5d4');

  // CP 4 at Bar 40.0 (1:15) — clean normal-gravity checkpoint midway through Act III!

  // Segment C (Normal Gravity +1, Bars 40.0–42.4) -> Teleport #3 (INVERTS to -1!)
  b.flightGate(40, 3.6, 2.2, 3.8, CEILING_TILES, 1.4);
  movingGate(41, 2.4, 3.7, 1.1, 5.1, 1.75, 2.1);
  flightInvertPortal(42, 2.0, 180, 230, -1, '#c084fc');

  // Segment D (Inverted Gravity -1, Bars 42.6–45.4) -> Teleport #4 (RESTORES +1!)
  movingGate(43, 2.6, 3.7, 1.2, 5.0, 1.8, 0.7);
  b.flightGate(44, 2.2, 4.6, 3.7, CEILING_TILES, 1.4);
  flightInvertPortal(45, 1.6, 250, 210, 1, '#ffbe0b');

  // Final Normal-Gravity victory gates -> Finish Portal at Bar 48.0 (1:30)!
  movingGate(46, 2.4, 3.9, 1.4, 4.8, 1.6, 1.9);

  // 5 Plasma Fuel Cells across Acts II–III (60 s of horizontal flight — need at least 3 of 5!)
  const fuelCells: FuelCell[] = [
    { id: 1, x: pxAt(20, 2.2), y: 215, collected: false }, // Act II Phase Rift #1
    { id: 2, x: pxAt(28, 1.2), y: 230, collected: false }, // Act II Phase Rift #2
    { id: 3, x: pxAt(33, 2.6), y: 215, collected: false }, // Act III Flappy Segment A
    { id: 4, x: pxAt(40, 1.6), y: 210, collected: false }, // Act III Flappy Segment C (after CP 4)
    { id: 5, x: pxAt(47, 1.4), y: 225, collected: false }, // Act III Final stretch before Finish Portal
  ];

  const modeSegments: ModeSegment[] = [
    { startX: 0, mode: 'spider' },
    {
      startX: phaseStartX,
      mode: 'flight',
      flightControlMode: 'gravity-flip',
      lethalBoundsStartX: phaseStartX + SPEED * 1.0, // 1.0 s launch grace entering Phase Rift!
      portalLabel: 'PHASE RIFT · TAP TO FLIP',
    },
    {
      startX: flappyStartX,
      mode: 'flight',
      flightControlMode: 'hold-thrust',
      lethalBoundsStartX: flappyStartX + SPEED * 0.8,
      portalLabel: 'FLAPPY WARP · HOLD SPACE',
    },
  ];

  const checkpoints: Checkpoint[] = [
    { index: 0, x: pxAt(8, 0), label: 'CP 1', zoneName: 'WEB LATTICE', activated: false },
    {
      index: 1,
      x: phaseStartX,
      label: 'CP 2',
      zoneName: 'PHASE RIFT',
      activated: false,
      spawnY: 200,
      spawnGravityDirection: 1,
    },
    {
      index: 2,
      x: flappyStartX,
      label: 'CP 3',
      zoneName: 'FLAPPY WARP',
      activated: false,
      spawnY: 200,
      spawnGravityDirection: 1,
    },
    {
      index: 3,
      x: pxAt(40, 0),
      label: 'CP 4',
      zoneName: 'INVERT FINALE',
      activated: false,
      spawnY: 200,
      spawnGravityDirection: 1,
    },
  ];

  const zones: ZoneTheme[] = [
    {
      startX: pxAt(0),
      name: 'ARACHNID GRID',
      skyTop: '#060514',
      skyBottom: '#1a0c2e',
      horizonGlow: '#ff2d78',
      gridColor: '#ff2d78',
      accent: '#00f5d4',
      accentSecondary: '#ff2d78',
    },
    {
      startX: pxAt(8),
      name: 'WEB LATTICE',
      skyTop: '#09061a',
      skyBottom: '#240f3c',
      horizonGlow: '#00f5d4',
      gridColor: '#00f5d4',
      accent: '#ff2d78',
      accentSecondary: '#ffbe0b',
    },
    {
      startX: phaseStartX,
      name: 'PHASE RIFT',
      skyTop: '#0a0720',
      skyBottom: '#1d1048',
      horizonGlow: '#c084fc',
      gridColor: '#a855f7',
      accent: '#ff4fd8',
      accentSecondary: '#00f5d4',
    },
    {
      startX: flappyStartX,
      name: 'FLAPPY WARP',
      skyTop: '#050b1f',
      skyBottom: '#10264c',
      horizonGlow: '#00f0ff',
      gridColor: '#00f0ff',
      accent: '#00f0ff',
      accentSecondary: '#ff2d78',
    },
    {
      startX: pxAt(40),
      name: 'INVERT FINALE',
      skyTop: '#160618',
      skyBottom: '#340e36',
      horizonGlow: '#ffbe0b',
      gridColor: '#ffbe0b',
      accent: '#ffbe0b',
      accentSecondary: '#c084fc',
    },
  ];

  const staticObstacles = b.build().obstacles;
  const allObstacles = [...staticObstacles, ...movingObstacles].sort((a, c) => a.x - c.x);

  return {
    id: 'level-13',
    number: 13,
    name: '13 // ARACHNID PHASE',
    subtitle: 'Spider Teleport · Level 4 Gravity Flip · Flappy Bird Invert Portals',
    difficulty: 'ARACHNID OVERDRIVE',
    mode: 'spider',
    worldTheme: 'arachnid-phase',
    musicTrack: 'arachnid-phase',
    flightConfig: LEVEL13_FLIGHT_CONFIG,
    invertedCeilingPx: CEILING_PX,
    modeSegments,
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

export const LEVEL_13: LevelDefinition = createLevel13();
