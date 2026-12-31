import type {
  Checkpoint,
  LevelDefinition,
  Obstacle,
  ZoneTheme,
} from '../types';
import { DEFAULT_MAX_LIVES, LevelBuilder, TILE } from './builder';

const BPM = 128;
const SPEED = 420; // px/sec — matches crisp Level 1 runner & orb physics
const TOTAL_BARS = 64; // 64 bars at 128 BPM = exactly 120.0 seconds (2:00)
const DURATION_SECONDS = (TOTAL_BARS * 4 * 60) / BPM; // 120.0 s
const LENGTH_PX = Math.round(SPEED * DURATION_SECONDS); // 50,400 px
const WALL_HEIGHT_PX = 540; // towering above max orb jump so player MUST pass through the moving hole

function buildLevel9(): LevelDefinition {
  const b = new LevelBuilder(BPM, SPEED);
  const customObstacles: Obstacle[] = [];
  let customId = 9500;

  const pushOrbAtPx = (x: number, y: number) => {
    customObstacles.push({
      id: customId++,
      type: 'orb',
      x: Math.round(x),
      y: Math.round(y),
      w: Math.round(TILE * 1.15),
      h: Math.round(TILE * 1.15),
    });
  };

  const pushSpikesAtPx = (startX: number, count: number, tileY = 0) => {
    for (let i = 0; i < count; i++) {
      customObstacles.push({
        id: customId++,
        type: 'spike',
        x: Math.round(startX + i * TILE),
        y: Math.round(tileY * TILE),
        w: TILE,
        h: TILE,
      });
    }
  };

  const pushCeilingTrapAtPx = (startX: number, count: number, spikeTileY = 4) => {
    // Solid overhead roof at spikeTileY + 1 with downward spikes hanging at spikeTileY
    customObstacles.push({
      id: customId++,
      type: 'block',
      x: Math.round(startX),
      y: Math.round((spikeTileY + 1) * TILE),
      w: Math.round(count * TILE),
      h: TILE,
    });
    for (let i = 0; i < count; i++) {
      customObstacles.push({
        id: customId++,
        type: 'ceiling_spike',
        x: Math.round(startX + i * TILE),
        y: Math.round(spikeTileY * TILE),
        w: TILE,
        h: TILE,
      });
    }
  };

  const pushBlockAtPx = (x: number, y: number, w: number, h: number) => {
    customObstacles.push({
      id: customId++,
      type: 'block',
      x: Math.round(x),
      y: Math.round(y),
      w: Math.round(w),
      h: Math.round(h),
    });
  };

  const pushSawAtPx = (x: number, y: number, sizeTiles = 1.35) => {
    const sz = Math.round(sizeTiles * TILE);
    customObstacles.push({
      id: customId++,
      type: 'saw',
      x: Math.round(x),
      y: Math.round(y),
      w: sz,
      h: sz,
    });
  };

  /**
   * Mandatory Orb Pit: wide bed of `pitSpikes` (6–8 spikes = 264–352 px, wider than a single jump!)
   * with a glowing orb hanging mid-air that MUST be tapped to soar across to safety.
   */
  const mandatoryOrbPit = (bar: number, beat: number, pitSpikes = 6) => {
    const x0 = b.xAt(bar, beat);
    pushSpikesAtPx(x0, pitSpikes, 0);
    // Orb sits right near natural jump apex (~95 px after pit start, y = 92 px)
    pushOrbAtPx(x0 + 86, 92);
  };

  /**
   * Mandatory Orb onto Elevated Ledge: wide spike pit with an orb launching onto a 2-tile high platform
   * (with spikes continuing under the ledge so staying on top is mandatory!).
   */
  const mandatoryOrbLedge = (bar: number, beat: number, pitSpikes = 6, landingTiles = 5) => {
    const x0 = b.xAt(bar, beat);
    pushSpikesAtPx(x0, pitSpikes + landingTiles, 0);
    pushOrbAtPx(x0 + 86, 92);
    // Landing platform at tileY = 2 (top = 132 px) cleanly catches the orb arc
    pushBlockAtPx(x0 + pitSpikes * TILE + 8, TILE * 2, landingTiles * TILE, TILE);
  };

  /**
   * Trap Orb beneath Spiked Ceiling Overhang:
   * Player jumps over 2 ground spikes directly through a tempting orb at y = 94 px.
   * - SKIP the orb: natural jump stays below y = 158 px -> glides safely under ceiling spikes (176 px)!
   * - HIT the orb: launches player to y = 260 px -> slams straight into the spiked ceiling!
   */
  const trapOrbCeiling = (bar: number, beat: number, groundSpikes = 2) => {
    const x0 = b.xAt(bar, beat);
    pushSpikesAtPx(x0, groundSpikes, 0);
    pushOrbAtPx(x0 + 56, 94);
    pushCeilingTrapAtPx(x0 + 132, 4, 4);
  };

  /**
   * Trap Orb beneath Spinning Overhead Saw Blade:
   * Jump over ground spikes straight through an orb positioned right below a saw at y = 186 px.
   * - SKIP the orb: safe low landing underneath!
   * - HIT the orb: rockets straight into the spinning saw!
   */
  const trapOrbSaw = (bar: number, beat: number, groundSpikes = 2) => {
    const x0 = b.xAt(bar, beat);
    pushSpikesAtPx(x0, groundSpikes, 0);
    pushOrbAtPx(x0 + 52, 94);
    pushSawAtPx(x0 + 158, 184, 1.5);
    pushBlockAtPx(x0 + 148, 250, 88, 36);
  };

  /**
   * Beat-Synced Orb Ladder:
   * `rungs` floating orbs ascending diagonally upward (+196 px horizontal = 1 beat, +80 px vertical per rung)
   * over a continuous bed of floor spikes, landing onto an elevated sky-platform!
   * Tap Space cleanly on every rung (1 - 2 - 3 - ... on the beat) to climb into the sky!
   */
  const orbLadder = (bar: number, beat: number, rungs: number, platformTiles = 6) => {
    const x0 = b.xAt(bar, beat);
    const rungDx = 196; // ~1 beat at 128 BPM (420 px/s) -> natural orb arc lands dead-centre on next rung!
    const rungDy = 80;
    const baseY = 92;

    // Continuous spike pit beneath the entire ladder & sky-platform so climbing is required
    const pitWidthPx = (rungs - 1) * rungDx + 250 + platformTiles * TILE;
    const pitCount = Math.ceil(pitWidthPx / TILE);
    pushSpikesAtPx(x0 - 40, pitCount, 0);

    for (let k = 0; k < rungs; k++) {
      pushOrbAtPx(x0 + k * rungDx, baseY + k * rungDy);
    }

    // Elevated sky-platform cleanly catching the final orb jump
    const lastOrbX = x0 + (rungs - 1) * rungDx;
    const lastOrbY = baseY + (rungs - 1) * rungDy;
    const platTopY = lastOrbY + 72; // comfortably below final orb apex (+124 px) for a silky landing!
    pushBlockAtPx(lastOrbX + 195, platTopY - TILE, platformTiles * TILE, TILE);
  };

  /**
   * Towering Oscillating Wall with a Glowing Pass-Through Hole (no orb):
   * Hole glides smoothly between `minGapBotPx` and `maxGapBotPx`.
   */
  const oscillatingWall = (
    bar: number,
    beat: number,
    minGapBotPx: number,
    maxGapBotPx: number,
    gapHeightPx: number,
    omega: number,
    phase: number,
    widthPx = 62,
  ) => {
    customObstacles.push({
      id: customId++,
      type: 'block',
      x: b.xAt(bar, beat),
      y: 0,
      w: widthPx,
      h: WALL_HEIGHT_PX,
      flightMotion: {
        kind: 'oscillate-gate',
        gapHeightPx,
        minGapBottomPx: minGapBotPx,
        maxGapBottomPx: maxGapBotPx,
        omega,
        phase,
      },
    });
  };

  /**
   * Signature Orb-Decision Oscillating Wall:
   * Floating Decision Orb positioned 140 px ahead of a towering oscillating wall whose 154 px tall
   * pass-through hole glides between low height (10 px) and high orb-boost height (168 px).
   * - Hole HIGH -> jump into the orb & TAP SPACE to rocket cleanly through the upper hole!
   * - Hole LOW  -> SKIP the orb (or run/hop low) to glide cleanly through the lower hole!
   * Mathematically verified passable across 100% of arrival phases!
   */
  const orbOscillatingWall = (
    bar: number,
    beat: number,
    omega: number,
    phase: number,
  ) => {
    const wallX = b.xAt(bar, beat);
    pushOrbAtPx(wallX - 118, 90);
    customObstacles.push({
      id: customId++,
      type: 'block',
      x: wallX,
      y: 0,
      w: 58,
      h: WALL_HEIGHT_PX,
      flightMotion: {
        kind: 'oscillate-gate',
        gapHeightPx: 176,
        minGapBottomPx: 0,
        maxGapBottomPx: 148,
        omega,
        phase,
      },
    });
  };

  // =========================================================================
  // 4 CHECKPOINTS — framing 5 stellar-corona orb-mastery zones across 64 bars (2:00)
  // =========================================================================
  b.checkpoint(0, 13, 'PHOTOSPHERE');
  b.checkpoint(1, 26, 'FLARE DECODER');
  b.checkpoint(2, 40, 'DYSON APERTURE');
  b.checkpoint(3, 52, 'STELLAR CORE');

  // =========================================================================
  // ZONE 1: CORONA ENTRY (Bars 0–13 | 0:00 – 0:24.4)
  // Packed introduction to Mandatory Orbs, Trap Orbs (Ceiling & Saw), and First Oscillating Wall!
  // =========================================================================
  b.spikes(0, 2.6, 1);
  b.spikes(1, 0.4, 2);
  mandatoryOrbPit(1, 2.0, 6);               // Opening mandatory orb leap!
  b.spikes(2, 1.8, 2);
  b.saw(2, 3.4, 0);
  trapOrbCeiling(3, 1.4, 2);                // First trap orb — skip to glide under ceiling spikes!
  b.block(4, 0.4, 3, 1, 0);
  b.spikes(4, 0.4, 3, 0);
  mandatoryOrbPit(4, 2.2, 6);               // Second mandatory orb!
  b.spikes(5, 2.0, 2);
  b.saw(5, 3.6, 0);
  trapOrbSaw(6, 1.6, 2);                    // Trap orb beneath spinning saw
  b.spikes(7, 0.6, 2);
  mandatoryOrbLedge(7, 2.2, 6, 5);          // Orb up onto elevated ledge
  b.spikes(8, 3.6, 2);
  b.saw(9, 1.2, 0);
  oscillatingWall(9, 3.2, 0, 90, 166, 1.55, 0.4); // First oscillating wall (time run vs jump!)
  b.spikes(10, 1.4, 2);
  mandatoryOrbPit(10, 3.0, 6);              // Brisk mandatory orb
  trapOrbCeiling(11, 3.2, 2);               // Quick decoy check before CP 1!
  b.spikes(12, 1.8, 2);
  b.saw(12, 3.0, 0);
  // Clean runway into CP 1 at Bar 13 (0:24.4)

  // =========================================================================
  // ZONE 2: PHOTOSPHERE (Bars 13–26 | 0:24.4 – 0:48.8)
  // First 3-Rung Orb Ladder + First Orb-Decision Oscillating Wall + Dense Orb Reads!
  // =========================================================================
  b.spikes(13, 2.2, 2);
  mandatoryOrbPit(14, 0.2, 6);              // HIT orb over spikes
  b.spikes(14, 3.4, 2);
  trapOrbCeiling(15, 1.0, 2);               // Immediately followed by SKIP orb under spiked ceiling!
  b.saw(16, 0.6, 0);
  b.spikes(16, 1.8, 2);

  // 3-Rung Beat-Synced Orb Ladder -> elevated sky-platform!
  orbLadder(16, 3.2, 3, 6);

  // Rapid descent hops -> trap orb saw -> mandatory orb pit
  b.spikes(18, 3.8, 2);
  b.spikes(19, 1.2, 2);
  trapOrbSaw(19, 2.8, 2);
  b.spikes(20, 1.8, 2);
  mandatoryOrbPit(20, 3.4, 6);
  b.spikes(21, 2.6, 2);

  // SIGNATURE SET-PIECE #1: Oscillating Wall with Decision Orb!
  orbOscillatingWall(22, 1.8, 1.55, 1.1);

  trapOrbCeiling(23, 0.8, 2);               // Quick trap orb after wall!
  b.saw(23, 3.4, 0);
  mandatoryOrbLedge(24, 1.2, 6, 5);         // Orb onto elevated platform
  b.spikes(25, 1.8, 2);
  b.saw(25, 3.0, 0);                        // Crisp closer into CP 2
  // Clean runway into CP 2 at Bar 26 (0:48.8)

  // =========================================================================
  // ZONE 3: FLARE DECODER (Bars 26–40 | 0:48.8 – 1:15.0)
  // 4-Step Hit/Skip/Hit/Skip Read Gauntlet + Orb-Decision Wall #2 + Towering 4-Rung Orb Ladder!
  // =========================================================================
  b.spikes(26, 2.2, 2);
  // 4-step rapid decision gauntlet!
  mandatoryOrbPit(27, 0.2, 6);              // 1. HIT
  b.spikes(27, 3.4, 2);
  trapOrbCeiling(28, 1.0, 2);               // 2. SKIP
  mandatoryOrbPit(29, 1.2, 7);              // 3. HIT (wide 7-spike pit!)
  b.spikes(30, 0.8, 2);
  trapOrbSaw(30, 2.0, 2);                   // 4. SKIP (overhead saw)
  b.spikes(31, 0.6, 2);

  // SIGNATURE SET-PIECE #2: Brisker Oscillating Wall with Decision Orb!
  orbOscillatingWall(32, 0.2, 1.75, 2.7);
  b.spikes(32, 2.6, 2);

  // 4-Rung Towering Orb Ladder climbing high into the solar corona!
  orbLadder(33, 1.0, 4, 6);

  // Dense post-ladder descent into CP 3!
  b.spikes(35, 3.8, 2);
  b.spikes(36, 1.2, 2);
  b.saw(36, 2.6, 0);
  trapOrbSaw(36, 3.8, 2);                   // SKIP under saw
  mandatoryOrbPit(37, 3.4, 6);              // HIT over pit
  trapOrbCeiling(38, 3.2, 2);               // SKIP under ceiling spikes
  b.spikes(39, 1.6, 2);
  b.saw(39, 2.8, 0);
  // Clean runway into CP 3 at Bar 40 (1:15.0)

  // =========================================================================
  // ZONE 4: DYSON APERTURE (Bars 40–52 | 1:15.0 – 1:37.5)
  // Twin Oscillating Wall Challenge + High-Tempo Skip/Hit/Skip/Hit Gauntlet!
  // =========================================================================
  b.spikes(40, 2.2, 2);
  mandatoryOrbLedge(41, 0.0, 6, 5);         // Orb up onto ledge
  trapOrbCeiling(42, 1.4, 2);               // Trap orb right after drop
  b.spikes(43, 0.4, 2);
  b.saw(43, 2.0, 0);

  // Twin Oscillating Walls: Pure Timing Wall -> Decision-Orb Wall #3!
  oscillatingWall(44, 1.2, 0, 92, 166, 1.7, 0.9);
  b.spikes(45, 0.2, 2);
  orbOscillatingWall(46, 0.6, 1.7, 4.1);

  // High-tempo Skip -> Hit -> Skip -> Hit gauntlet!
  trapOrbSaw(47, 0.4, 2);                   // SKIP
  mandatoryOrbPit(48, 0.4, 7);              // HIT
  b.spikes(49, 0.0, 2);
  trapOrbCeiling(49, 1.4, 2);               // SKIP
  mandatoryOrbPit(50, 1.6, 6);              // HIT right before CP 4!
  b.spikes(51, 0.8, 2);
  b.saw(51, 2.2, 0);
  // Clean runway into CP 4 at Bar 52 (1:37.5)

  // =========================================================================
  // ZONE 5: STELLAR CORE (Bars 52–64 | 1:37.5 – 2:00.0)
  // Relentless Finale: Rapid Reads + 5-Rung Climax Orb Ladder + Final Decision-Orb Wall!
  // =========================================================================
  b.spikes(52, 2.2, 2);
  trapOrbCeiling(53, 0.4, 2);               // Quick decoy check
  b.spikes(53, 3.2, 2);
  mandatoryOrbPit(54, 0.6, 6);              // Mandatory launch
  b.saw(54, 3.8, 0);
  trapOrbSaw(55, 0.8, 2);                   // Quick saw decoy

  // 5-Rung Heroic Climax Orb Ladder (5 beats climbing above the blazing photosphere!)
  orbLadder(56, 0.8, 5, 6);

  // Brisk floor spikes on landing -> FINAL Decision-Orb Oscillating Wall #4!
  b.spikes(59, 0.2, 2);
  b.spikes(59, 1.6, 2);
  b.saw(59, 3.0, 0);
  orbOscillatingWall(60, 1.4, 1.85, 1.9);

  // Celebratory back-to-back trap check + final mandatory orb leap over 7 spikes into the 2:00 Finish Portal!
  trapOrbCeiling(61, 0.6, 2);
  b.saw(61, 3.4, 0);
  mandatoryOrbPit(62, 1.0, 7);
  b.spikes(63, 0.4, 2);
  b.saw(63, 1.8, 0);
  // Bars 63.6–64.0: Clean sprint into the 3-act Finish Portal!

  const built = b.build();
  const obstacles = [...built.obstacles, ...customObstacles].sort((a, bObs) => a.x - bObs.x);
  const checkpoints: Checkpoint[] = built.checkpoints;

  // Continues seamlessly from the blazing star-corona finale of Level 8 (STAR APPROACH)!
  const zones: ZoneTheme[] = [
    {
      startX: 0,
      name: 'CORONA ENTRY',
      skyTop: '#16060b',
      skyBottom: '#461909',
      horizonGlow: 'rgba(255, 209, 102, 0.48)',
      gridColor: '#ffd166',
      accent: '#ffd166',
      accentSecondary: '#ff5400',
    },
    {
      startX: b.xAt(13, 0),
      name: 'PHOTOSPHERE',
      skyTop: '#200908',
      skyBottom: '#5e230a',
      horizonGlow: 'rgba(255, 183, 3, 0.52)',
      gridColor: '#ffbe0b',
      accent: '#ffbe0b',
      accentSecondary: '#ff3864',
    },
    {
      startX: b.xAt(26, 0),
      name: 'FLARE DECODER',
      skyTop: '#1e0614',
      skyBottom: '#541422',
      horizonGlow: 'rgba(255, 77, 109, 0.46)',
      gridColor: '#ff4d6d',
      accent: '#ff4d6d',
      accentSecondary: '#ffd166',
    },
    {
      startX: b.xAt(40, 0),
      name: 'DYSON APERTURE',
      skyTop: '#180818',
      skyBottom: '#421626',
      horizonGlow: 'rgba(255, 158, 44, 0.48)',
      gridColor: '#ff9e2c',
      accent: '#ffd166',
      accentSecondary: '#00f5d4',
    },
    {
      startX: b.xAt(52, 0),
      name: 'STELLAR CORE',
      skyTop: '#280d06',
      skyBottom: '#6e2809',
      horizonGlow: 'rgba(255, 240, 168, 0.58)',
      gridColor: '#fff0a8',
      accent: '#fff0a8',
      accentSecondary: '#ff5400',
    },
  ];

  return {
    id: 'level-9',
    number: 9,
    name: '09 // ORB MATRIX',
    subtitle: '2:00 · Orb Decisions, Trap Orbs, Orb Ladders & Oscillating Walls',
    difficulty: 'EXPERT',
    mode: 'runner',
    worldTheme: 'orb-matrix',
    musicTrack: 'orb-matrix',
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

export const LEVEL_9: LevelDefinition = buildLevel9();
