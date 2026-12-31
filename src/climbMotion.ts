import type { Obstacle } from './types';

/**
 * Computes the active solid lateral intervals [left, right] (within 0..corridorWidthPx)
 * for any obstacle in a vertical climb level at simulation time `time` (seconds).
 *
 * Shared by both collision detection (`game.ts`) and canvas drawing (`renderer.ts`)
 * so moving/oscillating/wrapping barriers have exact visual-to-hitbox parity.
 */
export function getClimbSolidSegments(
  obs: Obstacle,
  time: number,
  corridorWidthPx: number,
): Array<[number, number]> {
  const m = obs.climbMotion;
  if (!m) {
    return [[obs.y, obs.y + obs.h]];
  }

  if (m.kind === 'oscillate-block') {
    const t = 0.5 + 0.5 * Math.sin(time * m.omega + m.phase);
    const left = m.minY + (m.maxY - m.minY) * t;
    return [[left, left + obs.h]];
  }

  if (m.kind === 'oscillate-gate') {
    const t = 0.5 + 0.5 * Math.sin(time * m.omega + m.phase);
    const gapLeft = m.minGapLeft + (m.maxGapLeft - m.minGapLeft) * t;
    const gapRight = gapLeft + m.gapWidth;
    const segs: Array<[number, number]> = [];
    if (gapLeft > 1) segs.push([0, Math.min(corridorWidthPx, gapLeft)]);
    if (gapRight < corridorWidthPx - 1) segs.push([Math.max(0, gapRight), corridorWidthPx]);
    return segs;
  }

  // 'wrap-gate': periodic repeating gaps of width `gapWidth` repeating every `cycleWidth`.
  // When cycleWidth <= corridorWidthPx - gapWidth, a full gapWidth opening is guaranteed
  // to exist completely inside [0, corridorWidthPx] at every single instant `time`.
  const cycle = Math.max(m.gapWidth + 24, m.cycleWidth);
  const rawShift = (m.phasePx + time * m.speedPx) % cycle;
  const shift = rawShift < 0 ? rawShift + cycle : rawShift;

  const segs: Array<[number, number]> = [];
  // Solid bar occupies [k * cycle + shift + gapWidth, (k + 1) * cycle + shift]
  const kStart = -2;
  const kEnd = Math.ceil(corridorWidthPx / cycle) + 2;
  for (let k = kStart; k <= kEnd; k++) {
    const s0 = k * cycle + shift + m.gapWidth;
    const s1 = (k + 1) * cycle + shift;
    const clipped0 = Math.max(0, s0);
    const clipped1 = Math.min(corridorWidthPx, s1);
    if (clipped1 - clipped0 > 2) {
      segs.push([clipped0, clipped1]);
    }
  }
  return segs;
}
