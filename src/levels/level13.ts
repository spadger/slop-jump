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

  /** Floor spike cluster for Spider Mode */
  const floorSpikes = (bar: number, beat: number, count: number): void => {
    const x0 = pxAt(bar, beat);
    for (let i = 0; i < count; i++) {
      b.raw('spike', x0 + i * TILE, 0, TILE, TILE);
    }
  };

  /** Ceiling spike cluster hanging down from the 440 px Spider ceiling rail */
  const ceilSpikes = (bar: number, beat: number, count: number): void => {
    const x0 = pxAt(bar, beat);
    for (let i = 0; i < count; i++) {
      b.raw('ceiling_spike', x0 + i * TILE, CEILING_PX - TILE, TILE, TILE);
    }
  };

  /** Solid floor pillar topped with spikes (forces spider to teleport UP to ceiling!) */
  const floorWall = (bar: number, beat: number, wTiles: number, hTiles: number): void => {
    const x0 = pxAt(bar, beat);
    b.raw('block', x0, 0, wTiles * TILE, hTiles * TILE);
    for (let i = 0; i < wTiles; i++) {
      b.raw('spike', x0 + i * TILE, hTiles * TILE, TILE, TILE);
    }
  };

  /** Solid ceiling pillar with underside spikes (forces spider to teleport DOWN to floor!) */
  const ceilWall = (bar: number, beat: number, wTiles: number, hTiles: number): void => {
    const x0 = pxAt(bar, beat);
    const bottomY = CEILING_PX - hTiles * TILE;
    b.raw('block', x0, bottomY, wTiles * TILE, hTiles * TILE);
    for (let i = 0; i < wTiles; i++) {
      b.raw('ceiling_spike', x0 + i * TILE, bottomY - TILE, TILE, TILE);
    }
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
  // ACT I: CYBER SPIDER MODE (0:00 – 0:30 | Bars 0–16)
  // Click / Space / Tap instantly teleports vertically to the opposite wall!
  // =========================================================================
  // Zone 1 (Bars 0–8): Clear introductory wall-to-wall blinks -> pillar slalom -> mid-air spider deck
  floorSpikes(1, 2.0, 3);               // Blink UP to ceiling!
  ceilSpikes(2, 2.2, 3);                // Blink DOWN to floor!
  floorWall(3, 2.0, 2, 3);              // Blink UP over floor monolith!
  ceilWall(4, 2.2, 2, 3);               // Blink DOWN under ceiling monolith!

  // Mid-Air Spider Deck #1 (Bars 5.4–6.8):
  // Snap UP onto the underside of the floating deck to dodge floor spikes, then snap DOWN onto its top or ceiling!
  b.raw('block', pxAt(5, 1.4), 5 * TILE, 5 * TILE, TILE);
  floorSpikes(5, 2.2, 4);
  ceilSpikes(6, 2.6, 3);
  floorWall(7, 1.6, 2, 3);

  // CP 1 at Bar 8.0 (0:15) — clean corridor safe on either floor or ceiling!

  // Zone 2 (Bars 8–16): Faster beat-synced spider zig-zags + twin mid-air spider decks
  ceilSpikes(8, 2.6, 3);
  floorSpikes(9, 1.8, 3);
  ceilWall(10, 0.8, 2, 3);
  floorWall(10, 3.4, 2, 3);

  // Mid-Air Spider Deck #2 (Bars 11.8–13.4): upper + lower staggered spider platforms
  b.raw('block', pxAt(11, 3.2), 4 * TILE, 4 * TILE, TILE);
  floorSpikes(11, 3.6, 4);
  ceilWall(12, 3.6, 2, 3);
  b.raw('block', pxAt(13, 2.8), 6 * TILE, 4 * TILE, TILE);
  ceilSpikes(13, 3.2, 4);

  // Final Spider sprint into Phase Rift Portal at Bar 16.0 (0:30)!
  floorSpikes(14, 2.8, 3);
  ceilSpikes(15, 1.4, 3);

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
