import type {
  Checkpoint,
  ClimbPhysicsConfig,
  LevelDefinition,
  Obstacle,
  ZoneTheme,
} from '../types';
import { DEFAULT_MAX_LIVES } from './builder';

const BPM = 132;
const SPEED = 400; // px/sec upward climb speed
const TOTAL_BARS = 33; // 33 bars at 132 BPM = exactly 60.0 seconds (1:00)
const DURATION_SECONDS = (TOTAL_BARS * 4 * 60) / BPM; // 60.0 s
const LENGTH_PX = Math.round(SPEED * DURATION_SECONDS); // 24,000 px
const CORRIDOR_WIDTH = 560; // px wide vertical launch shaft

const CLIMB_CONFIG: ClimbPhysicsConfig = {
  corridorWidthPx: CORRIDOR_WIDTH,
  steerAccel: 2900,
  steerFriction: 2500,
  maxLateralSpeed: 440,
  spawnLateralX: Math.round((CORRIDOR_WIDTH - 40) * 0.5), // 260 px (dead centre)
};

function buildLevel6(): LevelDefinition {
  const obstacles: Obstacle[] = [];
  let nextId = 1;

  const altAtSec = (sec: number) => Math.round(sec * SPEED);

  /** Static full-corridor gate with a clean horizontal opening [gapLeft, gapLeft + gapWidth] */
  const staticGate = (sec: number, gapLeft: number, gapWidth: number, thickness = 40) => {
    const x = altAtSec(sec);
    if (gapLeft > 2) {
      obstacles.push({ id: nextId++, type: 'block', x, y: 0, w: thickness, h: gapLeft });
    }
    const rightStart = gapLeft + gapWidth;
    if (rightStart < CORRIDOR_WIDTH - 2) {
      obstacles.push({
        id: nextId++,
        type: 'block',
        x,
        y: rightStart,
        w: thickness,
        h: CORRIDOR_WIDTH - rightStart,
      });
    }
  };

  /** Static floating baffle block inside the corridor */
  const staticBlock = (sec: number, left: number, width: number, thickness = 42) => {
    obstacles.push({
      id: nextId++,
      type: 'block',
      x: altAtSec(sec),
      y: left,
      w: thickness,
      h: width,
    });
  };

  /** Second-half moving single orbital shuttle oscillating smoothly left <-> right */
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
      y: minLeft,
      w: thickness,
      h: width,
      climbMotion: {
        kind: 'oscillate-block',
        minY: minLeft,
        maxY: maxLeft,
        omega,
        phase,
      },
    });
  };

  /** Second-half full-corridor gate whose gap glides smoothly left <-> right */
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
        gapWidth,
        minGapLeft,
        maxGapLeft,
        omega,
        phase,
      },
    });
  };

  /**
   * Second-half repeating wrapping conveyor gate: gaps shift continuously left (< 0) or
   * right (> 0) and reappear on the opposite side.
   * Strict safety clamp: cycleWidth <= CORRIDOR_WIDTH - gapWidth - 10 so a full gapWidth
   * opening is ALWAYS completely inside the corridor at every millisecond.
   */
  const wrapGate = (
    sec: number,
    gapWidth: number,
    speedPx: number,
    phasePx = 0,
    cycleWidth = 390,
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
        gapWidth,
        cycleWidth: safeCycle,
        speedPx,
        phasePx,
      },
    });
  };

  // ==================== ZONE 1: TROPOSPHERE (0–15 s · Static Intro Ascent) ====================
  // 2.6 s open launch climb, then crisp wide static gates & atmospheric baffles
  staticBlock(2.6, 175, 210); // centre cloud-deck baffle (steer left or right)
  staticGate(4.0, 56, 175);   // far left opening
  staticGate(5.4, 325, 175);  // far right opening
  staticBlock(6.7, 0, 290);   // left wing wall
  staticBlock(7.9, 270, 290); // right wing wall
  staticGate(9.2, 195, 168);  // centre launch ring
  staticBlock(10.5, 110, 145);
  staticBlock(10.5, 345, 145); // twin lane choice (left, centre, or far right)
  staticGate(11.9, 360, 164); // right exit
  staticGate(13.3, 60, 164);  // left sweep into CP 1

  // ==================== ZONE 2: STRATOSPHERE (15–30 s · Faster Static Slalom) ====================
  // Clean 1.4 s runway after CP 1 (15.0 s), then crisp static chicanes & narrowings
  staticGate(16.4, 210, 156);
  staticGate(17.7, 365, 154);
  staticGate(19.0, 185, 152);
  staticGate(20.3, 44, 152);
  staticBlock(21.5, 150, 260); // wide centre deflector
  staticGate(22.8, 355, 150);
  // Diagonal stepped ascent chicane (4 closely rhythm-paced static gates)
  staticGate(24.0, 270, 156);
  staticGate(24.9, 170, 156);
  staticGate(25.8, 70, 156);
  staticBlock(27.1, 0, 230);
  staticBlock(27.1, 350, 210);
  staticGate(28.3, 210, 155); // centre line-up for CP 2 (30.0 s)

  // ==================== ZONE 3: KARMAN LINE (30–45 s · Moving Obstacles Begin!) ====================
  // Clean 1.4 s runway after CP 2 (30.0 s), introducing oscillating shuttles, oscillating gates,
  // and repeating wrapping conveyor gates!
  oscillateBlock(31.5, 190, 20, 350, 1.8, 0.2);              // gentle patrolling shuttle
  oscillateGate(33.0, 166, 36, 358, 1.45, 0.8);              // swaying gate
  wrapGate(34.6, 162, -105, 80, 390);                        // first repeating left-shifting gap!
  oscillateBlock(36.2, 180, 30, 350, 2.2, 1.9);
  wrapGate(37.7, 160, 110, 210, 390);                        // repeating right-shifting gap
  oscillateGate(39.3, 158, 32, 370, 1.75, 2.6);
  wrapGate(40.9, 158, -118, 140, 390);                       // left conveyor
  oscillateBlock(42.4, 200, 18, 342, 2.35, 0.5);
  oscillateGate(43.6, 158, 40, 362, 1.65, 3.8);              // approach into CP 3 (45.0 s)

  // ==================== ZONE 4: DEEP SPACE (45–60 s · Pitch-Black Orbital Finale) ====================
  // Clean 1.4 s runway after CP 3 (45.0 s), then counter-shifting repeating conveyors & patrols
  wrapGate(46.5, 156, -122, 40, 390);                        // left-shifting orbital shutter
  wrapGate(48.0, 156, 122, 230, 390);                        // counter-shifting right shutter
  oscillateBlock(49.5, 185, 20, 355, 2.5, 1.1);
  oscillateGate(50.9, 154, 30, 376, 2.0, 2.2);
  wrapGate(52.4, 152, -132, 170, 394);                       // brisk left conveyor
  oscillateBlock(53.8, 195, 24, 341, 2.6, 3.4);
  wrapGate(55.2, 152, 134, 90, 394);                         // brisk right conveyor
  oscillateGate(56.6, 156, 36, 368, 1.9, 0.6);
  wrapGate(57.9, 156, -120, 260, 390);                       // final orbital gate -> 2.1 s victory sprint!

  obstacles.sort((a, b) => a.x - b.x);

  const checkpoints: Checkpoint[] = [
    {
      index: 0,
      x: altAtSec(15),
      label: 'CP 1',
      zoneName: 'STRATOSPHERE',
      activated: false,
      spawnY: CLIMB_CONFIG.spawnLateralX,
    },
    {
      index: 1,
      x: altAtSec(30),
      label: 'CP 2',
      zoneName: 'KARMAN LINE',
      activated: false,
      spawnY: CLIMB_CONFIG.spawnLateralX,
    },
    {
      index: 2,
      x: altAtSec(45),
      label: 'CP 3',
      zoneName: 'DEEP SPACE',
      activated: false,
      spawnY: CLIMB_CONFIG.spawnLateralX,
    },
  ];

  // Four atmospheric layers from bright sky -> pitch-black orbit
  const zones: ZoneTheme[] = [
    {
      startX: 0,
      name: 'TROPOSPHERE',
      skyTop: '#2484e8',
      skyBottom: '#7dd3fc',
      horizonGlow: 'rgba(186, 230, 253, 0.45)',
      gridColor: '#38bdf8',
      accent: '#38e8ff',
      accentSecondary: '#ffd166',
    },
    {
      startX: altAtSec(15),
      name: 'STRATOSPHERE',
      skyTop: '#0d2b6b',
      skyBottom: '#2563c2',
      horizonGlow: 'rgba(56, 189, 248, 0.34)',
      gridColor: '#60a5fa',
      accent: '#60a5fa',
      accentSecondary: '#38f2ff',
    },
    {
      startX: altAtSec(30),
      name: 'KARMAN LINE',
      skyTop: '#04091c',
      skyBottom: '#0d1b44',
      horizonGlow: 'rgba(99, 102, 241, 0.28)',
      gridColor: '#818cf8',
      accent: '#a78bfa',
      accentSecondary: '#38e8ff',
    },
    {
      startX: altAtSec(45),
      name: 'DEEP SPACE',
      skyTop: '#000000',
      skyBottom: '#02030a',
      horizonGlow: 'rgba(0, 240, 255, 0.16)',
      gridColor: '#00f0ff',
      accent: '#00f0ff',
      accentSecondary: '#ffbe0b',
    },
  ];

  return {
    id: 'level-6',
    number: 6,
    name: '06 // ORBITAL ASCENT',
    subtitle: '60 s · Vertical Space Climb · Moving Orbital Gates',
    difficulty: 'HARD',
    mode: 'climb',
    worldTheme: 'orbital-ascent',
    musicTrack: 'orbital-ascent',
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

export const LEVEL_6: LevelDefinition = buildLevel6();
