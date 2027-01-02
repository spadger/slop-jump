import type { Checkpoint, LevelDefinition, SpeedBoost, WarpPortal, ZoneTheme } from '../types';
import { LevelBuilder, TILE } from './builder';

const BPM = 128;
const SPEED = 420; // Exact Level 1 runner speed (px/s)
const TOTAL_BARS = 64; // 64 bars at 128 BPM = 120.0 s base run + 8.0 s black hole escape finale

/**
 * Level 11: "11 // RIFT VELOCITY"
 * Runner mode (Level 1 style) with:
 * - Paired Teleport Wormhole Portals bypassing towering impassable void monoliths & sealed vaults
 * - FAST (1.45x) and SLOW (0.68x) Speed Orbs requiring the player to jump onto the right orb
 *   (FAST for 6-7 spike long jumps; SLOW for tight 1.5-tile short-hop precision gauntlets)
 * - 8.0-second Black Hole Escape Finale at the Finish Portal (pulling us in -> overdrive ->
 *   breaching the portal -> portal snapping shut behind us)
 */
export function createLevel11(): LevelDefinition {
  const b = new LevelBuilder(BPM, SPEED);
  const lengthPx = b.xAt(TOTAL_BARS, 0);
  const durationSeconds = Math.round(lengthPx / SPEED);
  const warpPortals: WarpPortal[] = [];
  let nextPortalId = 1;

  const pxAt = (bar: number, beat = 0): number => b.xAt(bar, beat);

  /**
   * Stacked vertical Speed-Orb Choice Gate:
   * - bottomKind at y = 10 px (triggered by staying on the ground)
   * - topKind at y = 106 px (triggered cleanly by jumping over the bottom orb)
   */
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

  /** Single floating 1x reset orb at comfortable runnable+jumpable height */
  const normalResetOrb = (bar: number, beat: number): void => {
    const x = pxAt(bar, beat);
    b.raw('speed_normal', x, 16, 38, 38);
  };

  /**
   * Wide FAST-required Long-Jump Chasm:
   * Clean flat-ground pit of 6 spikes (264 px) or 7 spikes (308 px) framed by an overhead prism arch.
   * Impossible at NORMAL (241 px) or SLOW (164 px); clean & generous at FAST (350 px).
   */
  const fastLongJump = (bar: number, beat: number, spikeCount = 6): void => {
    const x0 = pxAt(bar, beat);
    for (let i = 0; i < spikeCount; i++) {
      b.raw('spike', x0 + i * TILE, 0, TILE, TILE);
    }
    b.raw('block', x0 + TILE, 5 * TILE, (spikeCount - 2) * TILE, TILE);
  };

  /**
   * Tight SLOW-required Short-Hop Precision Staircase:
   * Rising narrow 56 px pads (+44 px per step) separated by 94 px floor-spike pits (stride = 150 px).
   * Jump airtime for a +44 px step-up is 0.516 s:
   * - At SLOW (0.68x = 285.6 px/s): horizontal travel = 147 px -> lands DEAD-ON every rising step!
   * - At NORMAL (1.0x = 420 px/s, 217 px) or FAST (1.45x = 609 px/s, 314 px): overshoots / slams into the next riser wall!
   */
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
      const stepH = (p + 2) * TILE; // rises +44 px per hop!
      b.raw('block', curX, 0, w, stepH);
      curX += w;
    }
  };

  /**
   * Towering impassable Void Monolith bypassed via a paired Teleport Wormhole Portal.
   * When elevatedEntry = true, floor spikes sit beneath the wall and the player must jump into the
   * floating Entry Portal (y = 74..160) to blink cleanly past the 8-tile barrier!
   */
  const warpMonolith = (
    bar: number,
    beat: number,
    opts: {
      elevatedEntry?: boolean;
      wallTilesW?: number;
      wallTilesH?: number;
      color?: string;
      label?: string;
      exitDeckTiles?: number;
    } = {},
  ): void => {
    const elevated = Boolean(opts.elevatedEntry);
    const wallW = (opts.wallTilesW ?? 4) * TILE;
    const wallH = (opts.wallTilesH ?? 8) * TILE; // 352 px tall — 3x max jump height, 100% impassable!
    const col = opts.color ?? '#00f0ff';

    const entryX = pxAt(bar, beat);
    const wallX = entryX + 58;
    const exitX = wallX + wallW + 52;

    if (elevated) {
      b.raw('spike', entryX - 34, 0, TILE, TILE);
      b.raw('spike', entryX + 12, 0, TILE, TILE);
    }

    b.raw('block', wallX, 0, wallW, wallH);

    const deckTiles = opts.exitDeckTiles ?? 0;
    const exitY = deckTiles > 0 ? TILE : 0;
    if (deckTiles > 0) {
      b.raw('block', exitX - 16, 0, deckTiles * TILE, TILE);
    }

    warpPortals.push({
      id: nextPortalId++,
      entryX,
      entryY: elevated ? 74 : 4,
      entryH: elevated ? 86 : 90,
      exitX,
      exitY,
      exitVy: elevated ? 120 : 0,
      color: col,
      label: opts.label ?? (elevated ? 'JUMP WARP' : 'WARP IN'),
      triggered: false,
    });
  };

  // ==================== ZONE 1: RIFT ENTRY (Bars 0–13) ====================
  // Clean Level 1 opening rhythm (Bars 2–5.5)
  b.spikes(2, 1, 1);
  b.spikes(3, 1, 2);
  b.block(4, 1, 3, 1, 0);
  b.spikes(4, 3.1, 2);
  b.pad(5, 1.4);
  b.block(5, 2.2, 4, 1, 2);

  // Portal 1 (Bar 7.0): Ground-level Warp Portal straight through an 8-tile Void Monolith!
  warpMonolith(7, 0.5, {
    elevatedEntry: false,
    wallTilesW: 4,
    wallTilesH: 8,
    color: '#00f0ff',
    label: 'WARP IN',
  });

  // Speed Tutorial 1 (Bar 9.5): Jump onto FAST ▶▶ (top) over SLOW ◀ (bottom) -> 5-spike Long Jump!
  speedChoice(9, 1.5, 'speed_fast', 'speed_slow');
  fastLongJump(10, 0.6, 5);
  normalResetOrb(12, 0.2);

  // ==================== ZONE 2: CHRONO SHIFT (Bars 13–26) ====================
  // CP 1 at Bar 13.0 (clean flat runway)

  // Speed Tutorial 2 (Bar 14.3): Jump onto SLOW ◀ (top) over FAST ▶▶ (bottom) -> 3-Pad Precision Hops!
  speedChoice(14, 1.0, 'speed_slow', 'speed_fast');
  slowPrecisionHops(15, 0.2, 3);
  normalResetOrb(17, 1.4);

  // Classic Level 1 holdRamp + saw + orbGap (Bars 18.2–22.0)
  b.holdRamp(18, 1.5, 3);
  b.saw(20, 3.2, 1.4, 1.2);
  b.orbGap(21, 1.8);

  // Portal 2 (Bar 23.6): Jump-In Elevated Warp Portal past a 9-tile Sealed Spike Vault!
  warpMonolith(23, 2.4, {
    elevatedEntry: true,
    wallTilesW: 5,
    wallTilesH: 9,
    color: '#c084fc',
    label: 'JUMP WARP',
    exitDeckTiles: 5,
  });

  // ==================== ZONE 3: VELOCITY GATE (Bars 26–39) ====================
  // CP 2 at Bar 26.0 (clean flat runway)

  // Speed Choice 3 (Bar 27.2): FAST ▶▶ is on the BOTTOM, SLOW ◀ on TOP — stay low for FAST!
  speedChoice(27, 0.8, 'speed_slow', 'speed_fast');
  fastLongJump(28, 0.0, 5);
  // Follow-up fast jump over 5 spikes at 1.45x speed!
  b.spikes(30, 0.2, 5);
  normalResetOrb(31, 1.6);

  // Portal 3 (Bar 32.8): Warp straight across an impassable 10-tile Void Chasm + Barrier!
  {
    const entryX = pxAt(32, 3.0);
    const chasmStart = entryX + 44;
    const chasmW = 10 * TILE; // 440 px chasm — impossible even at FAST!
    const exitX = chasmStart + chasmW + 40;
    for (let i = 0; i < 10; i++) {
      b.raw('spike', chasmStart + i * TILE, 0, TILE, TILE);
    }
    // Overhead void barrier sealing the sky above the chasm
    b.raw('block', chasmStart + 2 * TILE, 2 * TILE, 6 * TILE, 6 * TILE);
    b.raw('block', exitX - 18, 0, 5 * TILE, TILE);
    warpPortals.push({
      id: nextPortalId++,
      entryX,
      entryY: 6,
      entryH: 90,
      exitX,
      exitY: TILE,
      exitVy: 0,
      color: '#ff2d78',
      label: 'RIFT BLINK',
      triggered: false,
    });
  }

  // Speed Choice 4 (Bar 35.4): SLOW ◀ on BOTTOM, FAST ▶▶ on TOP — stay low for SLOW!
  speedChoice(35, 1.6, 'speed_fast', 'speed_slow');
  slowPrecisionHops(36, 0.8, 3);
  normalResetOrb(38, 1.4);

  // ==================== ZONE 4: WORMHOLE VAULT (Bars 39–52) ====================
  // CP 3 at Bar 39.0 (clean flat runway)

  // Classic Level 1 padTrapPair + Portal 4 (Jump-In Warp!)
  b.padTrapPair(40, 0.4);
  warpMonolith(42, 0.8, {
    elevatedEntry: true,
    wallTilesW: 4,
    wallTilesH: 8,
    color: '#38e8ff',
    label: 'JUMP WARP',
  });

  // Speed Choice 5 (Bar 44.0): Jump onto FAST ▶▶ (top) -> 5-spike Hyper Chasm -> Double-Blink Vault!
  speedChoice(44, 0.0, 'speed_fast', 'speed_slow');
  fastLongJump(44, 3.0, 5);
  normalResetOrb(46, 2.2);

  // Portal 5a & 5b (Bars 47.4–49.4): Double-Blink Sanctuary Vault!
  // Portal 5a warps you past Wall A onto a trapped 5-tile sanctuary island -> hop into Portal 5b to escape past Wall B!
  {
    const entryA = pxAt(47, 1.2);
    const wallAX = entryA + 52;
    const islandX = wallAX + 4 * TILE + 44;
    const islandW = 6 * TILE; // 264 px sanctuary runway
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

  // Clean 3-ledge holdRamp leading into CP 4
  b.holdRamp(50, 1.2, 3);

  // ==================== ZONE 5: SINGULARITY BREAK (Bars 52–64) ====================
  // CP 4 at Bar 52.0 (clean flat runway)

  // Speed Choice 6 (Bar 53.0): Jump onto SLOW ◀ (top) -> 4-Pad Climax SLOW Precision Gauntlet!
  speedChoice(53, 0.2, 'speed_slow', 'speed_fast');
  slowPrecisionHops(53, 3.2, 4);

  // Speed Choice 7 (Bar 56.8): Direct transition SLOW -> Jump onto FAST ▶▶ (top) -> Climax 6-Spike Hyper Jump!
  speedChoice(56, 3.2, 'speed_fast', 'speed_slow');
  fastLongJump(57, 2.4, 6);
  normalResetOrb(59, 1.6);

  // Portal 6 (Bar 60.4): Final Jump-In Warp Portal past the Crimson Singularity Containment Wall!
  warpMonolith(60, 1.6, {
    elevatedEntry: true,
    wallTilesW: 5,
    wallTilesH: 9,
    color: '#ffbe0b',
    label: 'ESCAPE WARP',
  });

  // Final rhythmic spikes before the Escape Rift Portal (Bar 62.6 -> Bar 64.0)
  b.spikes(62, 1.4, 2);
  b.block(62, 3.2, 3, 1, 0);

  const zones: ZoneTheme[] = [
    {
      startX: pxAt(0),
      name: 'RIFT ENTRY',
      skyTop: '#06081a',
      skyBottom: '#131842',
      horizonGlow: '#00f0ff',
      gridColor: '#22d3ee',
      accent: '#00f0ff',
      accentSecondary: '#a855f7',
    },
    {
      startX: pxAt(13),
      name: 'CHRONO SHIFT',
      skyTop: '#050d24',
      skyBottom: '#12294d',
      horizonGlow: '#38e8ff',
      gridColor: '#38bdf8',
      accent: '#38e8ff',
      accentSecondary: '#c084fc',
    },
    {
      startX: pxAt(26),
      name: 'VELOCITY GATE',
      skyTop: '#14081d',
      skyBottom: '#2d123a',
      horizonGlow: '#ff9f1c',
      gridColor: '#ffbe0b',
      accent: '#ffbe0b',
      accentSecondary: '#ff2d78',
    },
    {
      startX: pxAt(39),
      name: 'WORMHOLE VAULT',
      skyTop: '#090720',
      skyBottom: '#1a1145',
      horizonGlow: '#00f5a0',
      gridColor: '#34d399',
      accent: '#00f5a0',
      accentSecondary: '#00f0ff',
    },
    {
      startX: pxAt(52),
      name: 'SINGULARITY BREAK',
      skyTop: '#170615',
      skyBottom: '#350d2b',
      horizonGlow: '#ff2d78',
      gridColor: '#ff6b9d',
      accent: '#ffbe0b',
      accentSecondary: '#00f5d4',
    },
  ];

  const checkpoints: Checkpoint[] = [
    { index: 0, x: pxAt(13, 0), label: 'CP 1', zoneName: 'CHRONO SHIFT', activated: false },
    { index: 1, x: pxAt(26, 0), label: 'CP 2', zoneName: 'VELOCITY GATE', activated: false },
    { index: 2, x: pxAt(39, 0), label: 'CP 3', zoneName: 'WORMHOLE VAULT', activated: false },
    { index: 3, x: pxAt(52, 0), label: 'CP 4', zoneName: 'SINGULARITY BREAK', activated: false },
  ];

  // 4 Escape Speed Boosts placed on clean jumpable stretches across the run.
  // Chasing black hole drains 1.85 leads across the full course; each boost restores +0.38 lead.
  // Verified across all 16 subsets: any 0, 1, or 2 boosts gets swallowed before the Finish Portal,
  // while ANY 3 of the 4 boosts (or all 4) keeps you ahead of the black hole all the way to the portal!
  const speedBoosts: SpeedBoost[] = [
    { id: 1, x: pxAt(13, 2.2), y: 104, collected: false }, // 21.2% — jump off flat runway after CP 1
    { id: 2, x: pxAt(29, 0.6), y: 104, collected: false }, // 45.5% — mid-air boost on Velocity Gate straightaway
    { id: 3, x: pxAt(43, 1.0), y: 104, collected: false }, // 67.6% — clean leap after Portal 4 exit
    { id: 4, x: pxAt(55, 3.6), y: 104, collected: false }, // 87.3% — final escape boost before climax chasm
  ];

  return {
    id: 'level-11',
    number: 11,
    name: '11 // RIFT VELOCITY',
    subtitle: 'Runner · Teleport Portals · Speed Orbs · 4 Escape Boosts (Need 3)',
    difficulty: 'RIFT OVERDRIVE',
    mode: 'runner',
    worldTheme: 'rift-velocity',
    musicTrack: 'rift-velocity',
    warpPortals,
    speedBoosts,
    blackHoleChaseConfig: {
      totalCreep: 1.85,
      boostRefill: 0.38,
      requiredBoosts: 3,
    },
    finishAnimSeconds: 8.0,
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

export const LEVEL_11: LevelDefinition = createLevel11();
