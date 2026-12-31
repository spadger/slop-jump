import type { Obstacle } from './types';

export interface FlightSolidRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * Computes the active solid vertical rectangles (in world Y above ground, 0..ceilingHeightPx)
 * for any flight obstacle at simulation time `time` (seconds).
 *
 * Shared by both collision detection (`game.ts`) and canvas drawing (`renderer.ts`)
 * so moving flight gates & oscillating blocks have 100% pixel-exact parity.
 */
export function getFlightSolidRects(
  obs: Obstacle,
  time: number,
  ceilingHeightPx: number,
): FlightSolidRect[] {
  const m = obs.flightMotion;
  if (!m) {
    return [{ x: obs.x, y: obs.y, w: obs.w, h: obs.h }];
  }

  if (m.kind === 'oscillate-block') {
    const t = 0.5 + 0.5 * Math.sin(time * m.omega + m.phase);
    const y = m.minY + (m.maxY - m.minY) * t;
    return [{ x: obs.x, y, w: obs.w, h: obs.h }];
  }

  // 'oscillate-gate': lower pillar [0, gapBottom] + upper pillar [gapBottom + gapHeightPx, ceilingHeightPx]
  const t = 0.5 + 0.5 * Math.sin(time * m.omega + m.phase);
  const gapBottom = m.minGapBottomPx + (m.maxGapBottomPx - m.minGapBottomPx) * t;
  const gapTop = gapBottom + m.gapHeightPx;
  const rects: FlightSolidRect[] = [];
  if (gapBottom > 2) {
    rects.push({ x: obs.x, y: 0, w: obs.w, h: gapBottom });
  }
  if (gapTop < ceilingHeightPx - 2) {
    rects.push({ x: obs.x, y: gapTop, w: obs.w, h: ceilingHeightPx - gapTop });
  }
  return rects;
}
