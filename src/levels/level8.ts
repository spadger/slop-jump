import type {
  Checkpoint,
  ClimbPhysicsConfig,
  LevelDefinition,
  Obstacle,
  ZoneTheme,
} from '../types';
import { DEFAULT_MAX_LIVES } from './builder';

const BPM = 132;
const SPEED = 400; // px/sec upward climb speed toward the star
const TOTAL_BARS = 33; // 33 bars at 132 BPM = exactly 60.0 seconds (1:00)
const DURATION_SECONDS = (TOTAL_BARS * 4 * 60) / BPM; // 60.0 s
const LENGTH_PX = Math.round(SPEED * DURATION_SECONDS); // 24,000 px
const CORRIDOR_WIDTH = 560; // px wide deep-space ascent shaft

const CLIMB_CONFIG: ClimbPhysicsConfig = {
  corridorWidthPx: CORRIDOR_WIDTH,
  steerAccel: 2550,
  steerFriction: 650,
  maxLateralSpeed: 430,
  spawnLateralX: Math.round((CORRIDOR_WIDTH - 40) * 0.5), // 260 px (dead centre)
  lethalWalls: true,
  lateralGravityAccel: 760, // steady pull left (-1) or right (+1)
  lateralGravityPeriodSec: 10, // flips every 10.0 seconds
  lateralGravityWarnSec: 2.0, // 2.0 s visual & audio warning before every flip
  initialLateralGravityDir: -1, // starts pulling LEFT, alternates every 10 s
};

function buildLevel8(): LevelDefinition {
  const obstacles: Obstacle[] = [];
  let nextId = 1;

  const altAtSec = (sec: number) => Math.round(sec * SPEED);

  /** Moving floating solar drone oscillating smoothly left <-> right */
  const oscillateBlock = (
    sec: number,
    width: number,
    minLeft: number,
    maxLeft: number,
    omega: number,
    phase = 0,
    thickness = 40,
  ) => {
    obstacles.push({
      id: nextId++,
      type: 'block',
      x: altAtSec(sec),
      y: Math.round(minLeft),
      w: thickness,
      h: Math.round(width),
      climbMotion: {
        kind: 'oscillate-block',
        minY: Math.round(minLeft),
        maxY: Math.round(maxLeft),
        omega,
        phase,
      },
    });
  };

  /** Full-corridor gate whose opening glides smoothly left <-> right */
  const oscillateGate = (
    sec: number,
    gapWidth: number,
    minGapLeft: number,
    maxGapLeft: number,
    omega: number,
    phase = 0,
    thickness = 40,
  ) => {
    obstacles.push({
      id: nextId++,
      type: 'block',
      x: altAtSec(sec),
      y: 0,
      w: thickness,
      h: CORRIDOR_WIDTH,
      climbMotion: {
        kind: 'oscillate-gate',
        gapWidth: Math.round(gapWidth),
        minGapLeft: Math.round(minGapLeft),
        maxGapLeft: Math.round(maxGapLeft),
        omega,
        phase,
      },
    });
  };

  /**
   * Repeating wrapping conveyor gate: gaps shift continuously left (< 0) or right (> 0)
   * and reappear on the opposite side. Strictly clamps cycleWidth <= CORRIDOR_WIDTH - gapWidth - 10
   * so a full-width viable gap is ALWAYS completely inside the corridor.
   */
  const wrapGate = (
    sec: number,
    gapWidth: number,
    speedPx: number,
    phasePx = 0,
    cycleWidth = 372,
    thickness = 40,
  ) => {
    const safeCycle = Math.min(cycleWidth, CORRIDOR_WIDTH - gapWidth - 10);
    obstacles.push({
      id: nextId++,
      type: 'block',
      x: altAtSec(sec),
      y: 0,
      w: thickness,
      h: CORRIDOR_WIDTH,
      climbMotion: {
        kind: 'wrap-gate',
        gapWidth: Math.round(gapWidth),
        cycleWidth: Math.round(safeCycle),
        speedPx,
        phasePx,
      },
    });
  };

  // Helper returning exact wavy tunnel centre X at any time t in [25.0, 40.0] s
  const TUNNEL_START_SEC = 25.0;
  const TUNNEL_END_SEC = 40.0;
  const TUNNEL_DURATION = TUNNEL_END_SEC - TUNNEL_START_SEC; // exact 15.0 s
  const TUNNEL_CHANNEL_W = 268; // generous wide channel (6.7x ship width) for lateral gravity!

  const tunnelCenterAtSec = (sec: number): number => {
    const u = Math.max(0, Math.min(1, (sec - TUNNEL_START_SEC) / TUNNEL_DURATION));
    // Smooth cosine ease-in/out envelope over first & last 1.4 s so entry/exit stay centred
    const edgeIn = Math.min(1, (sec - TUNNEL_START_SEC) / 1.4);
    const edgeOut = Math.min(1, (TUNNEL_END_SEC - sec) / 1.4);
    const env = 0.5 - 0.5 * Math.cos(Math.PI * Math.min(edgeIn, edgeOut));
    // 2.5 smooth sweeping S-waves across 15 s (peak lateral slope ~100 px/s)
    return CORRIDOR_WIDTH * 0.5 + 96 * Math.sin(u * Math.PI * 5) * env;
  };

  // =========================================================================
  // SECTOR 1: DEEP VOID (0–10 s | Gravity pulls LEFT | Moving obstacles start immediately)
  // =========================================================================
  oscillateBlock(2.2, 165, 36, 359, 1.75, 0.3);              // opening patrolling drone
  oscillateGate(3.6, 184, 48, 328, 1.45, 1.1);               // wide swaying intro gate
  wrapGate(5.0, 178, -96, 90, 370);                          // left-drifting solar shutter
  oscillateBlock(6.4, 175, 32, 353, 2.05, 2.4);              // brisk patrolling barrier
  oscillateGate(7.8, 180, 44, 336, 1.6, 4.0);                // pre-switch swaying gate
  // Clean 2.2 s breathing gap across Switch #1 (LEFT -> RIGHT) & CP 1 at 10.0 s

  // =========================================================================
  // SECTOR 2: SOLAR WIND (10–20 s | Gravity pulls RIGHT)
  // =========================================================================
  oscillateGate(11.3, 178, 44, 338, 1.6, 0.5);               // post-flip swaying gate
  wrapGate(12.7, 176, 108, 180, 372);                        // right-shifting conveyor
  oscillateBlock(14.1, 180, 30, 350, 2.15, 1.8);             // patrolling core
  wrapGate(15.5, 174, -112, 40, 372);                        // counter-shifting left conveyor
  oscillateGate(16.9, 176, 42, 342, 1.75, 3.1);              // swaying mid-sector gate
  oscillateBlock(18.3, 185, 28, 347, 2.25, 0.9);             // pre-switch drone
  // Clean 1.7 s buffer across Switch #2 (RIGHT -> LEFT) at 20.0 s

  // =========================================================================
  // SECTOR 3A: TUNNEL APPROACH (20–25 s | Gravity pulls LEFT)
  // =========================================================================
  oscillateGate(21.2, 178, 44, 338, 1.7, 2.2);               // post-flip gate
  wrapGate(22.5, 174, 110, 260, 372);                        // right conveyor
  oscillateBlock(23.7, 160, 38, 362, 2.1, 4.4);              // nimble approach drone into CP 2 (25.0 s)

  // =========================================================================
  // WAVY TUNNEL SECTION (25.0 – 40.0 s | EXACT 15.0 SECONDS | WIDE 252 px CHANNEL)
  // Gravity pulls LEFT (25–30 s), then flips RIGHT (30–40 s) right inside the canyon!
  // Continuous interlocking ribbed canyon walls + 4 gentle moving solar drones inside.
  // =========================================================================
  const tunnelStartAlt = altAtSec(TUNNEL_START_SEC + 0.25); // 10,100 px
  const tunnelEndAlt = altAtSec(TUNNEL_END_SEC - 0.25);     // 15,900 px
  const ribStepAlt = 48;
  const ribThickness = 56; // 8 px vertical overlap between ribs = seamless sculpted walls

  for (let alt = tunnelStartAlt; alt <= tunnelEndAlt; alt += ribStepAlt) {
    const sec = alt / SPEED;
    // Funnel smoothly in over first 1.0 s and flare smoothly out over final 1.0 s
    const funnelIn = Math.min(1, Math.max(0, (sec - (TUNNEL_START_SEC + 0.25)) / 1.0));
    const funnelOut = Math.min(1, Math.max(0, (TUNNEL_END_SEC - 0.25 - sec) / 1.0));
    const narrowFactor = 0.5 - 0.5 * Math.cos(Math.PI * Math.min(funnelIn, funnelOut));
    const channelW = CORRIDOR_WIDTH - (CORRIDOR_WIDTH - TUNNEL_CHANNEL_W) * narrowFactor;

    const center = tunnelCenterAtSec(sec);
    const leftWallW = Math.round(Math.max(0, center - channelW * 0.5));
    const rightWallStart = Math.round(Math.min(CORRIDOR_WIDTH, center + channelW * 0.5));
    const rightWallW = CORRIDOR_WIDTH - rightWallStart;

    if (leftWallW >= 6) {
      obstacles.push({
        id: nextId++,
        type: 'block',
        x: alt,
        y: 0,
        w: ribThickness,
        h: leftWallW,
      });
    }
    if (rightWallW >= 6) {
      obstacles.push({
        id: nextId++,
        type: 'block',
        x: alt,
        y: rightWallStart,
        w: ribThickness,
        h: rightWallW,
      });
    }
  }

  // 4 compact gently oscillating solar drones inside the wide 268 px wavy tunnel
  // (avoiding the 30.0 s gravity switch so the player has a clean stretch across the reversal!)
  for (const [droneSec, omega, phase] of [
    [27.8, 1.85, 0.4],
    [32.4, 1.95, 2.1],
    [35.4, 2.05, 3.8],
    [37.8, 1.9, 1.3],
  ] as const) {
    const c = tunnelCenterAtSec(droneSec);
    const droneW = 44;
    const travelHalf = 46; // leaves >= 112 px open lane at every single instant!
    oscillateBlock(
      droneSec,
      droneW,
      c - droneW * 0.5 - travelHalf,
      c - droneW * 0.5 + travelHalf,
      omega,
      phase,
      36,
    );
  }
  // Clean exit flare into Switch #4 (RIGHT -> LEFT) & CP 3 at 40.0 s

  // =========================================================================
  // SECTOR 5: CORONA SURGE (40–50 s | Gravity pulls LEFT)
  // =========================================================================
  oscillateGate(41.3, 174, 42, 344, 1.8, 0.9);               // brisk post-tunnel gate
  wrapGate(42.6, 172, -118, 110, 374);                       // left solar shutter
  oscillateBlock(44.0, 185, 28, 347, 2.35, 2.7);             // fast patrolling drone
  wrapGate(45.4, 172, 120, 220, 374);                        // counter-shifting right shutter
  oscillateGate(46.8, 172, 40, 348, 1.95, 4.1);              // sweeping corona gate
  oscillateBlock(48.2, 180, 30, 350, 2.4, 1.4);              // pre-switch drone
  // Clean 1.8 s buffer across Switch #5 (LEFT -> RIGHT) & CP 4 at 50.0 s

  // =========================================================================
  // SECTOR 6: STAR APPROACH (50–60 s | Gravity pulls RIGHT | Blazing Solar Finale)
  // =========================================================================
  wrapGate(51.2, 170, -124, 60, 376);                        // intense left conveyor
  oscillateGate(52.5, 172, 38, 350, 2.05, 1.7);              // swaying photosphere gate
  wrapGate(53.8, 170, 126, 200, 376);                        // intense right conveyor
  oscillateBlock(55.2, 190, 26, 344, 2.55, 3.0);             // blazing finale drone
  oscillateGate(56.5, 172, 40, 348, 2.0, 0.3);               // penultimate moving gate
  wrapGate(57.8, 174, -116, 145, 372);                       // final moving shutter -> 2.2 s sprint into star!

  obstacles.sort((a, b) => a.x - b.x);

  const checkpoints: Checkpoint[] = [
    {
      index: 0,
      x: altAtSec(10),
      label: 'CP 1',
      zoneName: 'SOLAR WIND',
      activated: false,
      spawnY: CLIMB_CONFIG.spawnLateralX,
      spawnGravityDirection: 1,
    },
    {
      index: 1,
      x: altAtSec(25),
      label: 'CP 2',
      zoneName: 'PLASMA TUNNEL',
      activated: false,
      spawnY: CLIMB_CONFIG.spawnLateralX,
      spawnGravityDirection: -1,
    },
    {
      index: 2,
      x: altAtSec(40),
      label: 'CP 3',
      zoneName: 'CORONA SURGE',
      activated: false,
      spawnY: CLIMB_CONFIG.spawnLateralX,
      spawnGravityDirection: -1,
    },
    {
      index: 3,
      x: altAtSec(50),
      label: 'CP 4',
      zoneName: 'STAR APPROACH',
      activated: false,
      spawnY: CLIMB_CONFIG.spawnLateralX,
      spawnGravityDirection: 1,
    },
  ];

  const zones: ZoneTheme[] = [
    {
      startX: 0,
      name: 'DEEP VOID',
      skyTop: '#03040f',
      skyBottom: '#000000',
      horizonGlow: 'rgba(56, 232, 255, 0.24)',
      gridColor: '#38e8ff',
      accent: '#38e8ff',
      accentSecondary: '#ffb703',
    },
    {
      startX: altAtSec(10),
      name: 'SOLAR WIND',
      skyTop: '#0c0820',
      skyBottom: '#01020a',
      horizonGlow: 'rgba(255, 183, 3, 0.28)',
      gridColor: '#ffb703',
      accent: '#ffb703',
      accentSecondary: '#ff4fd8',
    },
    {
      startX: altAtSec(25),
      name: 'PLASMA TUNNEL',
      skyTop: '#1b0b1a',
      skyBottom: '#04020a',
      horizonGlow: 'rgba(255, 120, 40, 0.34)',
      gridColor: '#ff7b29',
      accent: '#ff9e2c',
      accentSecondary: '#38e8ff',
    },
    {
      startX: altAtSec(40),
      name: 'CORONA SURGE',
      skyTop: '#2b0d14',
      skyBottom: '#070208',
      horizonGlow: 'rgba(255, 92, 56, 0.42)',
      gridColor: '#ff5c38',
      accent: '#ffbe0b',
      accentSecondary: '#ff3864',
    },
    {
      startX: altAtSec(50),
      name: 'STAR APPROACH',
      skyTop: '#3e1608',
      skyBottom: '#0a0305',
      horizonGlow: 'rgba(255, 214, 102, 0.55)',
      gridColor: '#ffd166',
      accent: '#ffd166',
      accentSecondary: '#ff5400',
    },
  ];

  return {
    id: 'level-8',
    number: 8,
    name: '08 // STELLAR PULL',
    subtitle: '60 s · Star Ascent · 10 s Alternating Side Gravity & 15 s Wavy Tunnel',
    difficulty: 'EXPERT',
    mode: 'climb',
    worldTheme: 'stellar-pull',
    musicTrack: 'stellar-pull',
    climbConfig: CLIMB_CONFIG,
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

export const LEVEL_8: LevelDefinition = buildLevel8();
