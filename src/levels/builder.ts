import type { Checkpoint, Obstacle, ObstacleType, RouteMarker } from '../types';

export const TILE = 44;
export const DEFAULT_MAX_LIVES = 6;

export class LevelBuilder {
  private nextId = 1;
  private obstacles: Obstacle[] = [];
  private checkpoints: Checkpoint[] = [];
  private routeMarkers: RouteMarker[] = [];
  readonly beatPx: number;
  readonly barPx: number;

  constructor(
    readonly bpm: number,
    readonly speed: number,
  ) {
    this.beatPx = (speed * 60) / bpm;
    this.barPx = this.beatPx * 4;
  }

  /** Convert musical (bar, beat) to world X in pixels */
  xAt(bar: number, beat = 0): number {
    return Math.round((bar * 4 + beat) * this.beatPx);
  }

  /** Place a single or multi-width row of spikes at tile height tileY (0 = ground) */
  spikes(bar: number, beat: number, count = 1, tileY = 0, offsetTiles = 0): this {
    const baseX = this.xAt(bar, beat) + offsetTiles * TILE;
    const y = tileY * TILE;
    for (let i = 0; i < count; i++) {
      this.obstacles.push({
        id: this.nextId++,
        type: 'spike',
        x: baseX + i * TILE,
        y,
        w: TILE,
        h: TILE,
      });
    }
    return this;
  }

  /** Place a solid platform block (safe to land on top, lethal on front face) */
  block(bar: number, beat: number, widthTiles = 1, heightTiles = 1, tileY = 0, offsetTiles = 0): this {
    const x = this.xAt(bar, beat) + offsetTiles * TILE;
    this.obstacles.push({
      id: this.nextId++,
      type: 'block',
      x,
      y: tileY * TILE,
      w: widthTiles * TILE,
      h: heightTiles * TILE,
    });
    return this;
  }

  /** Place a high-launch neon jump pad */
  pad(bar: number, beat: number, tileY = 0, offsetTiles = 0): this {
    const x = this.xAt(bar, beat) + offsetTiles * TILE;
    this.obstacles.push({
      id: this.nextId++,
      type: 'pad',
      x,
      y: tileY * TILE,
      w: TILE,
      h: 16,
    });
    return this;
  }

  /** Place a mid-air jump orb ring */
  orb(bar: number, beat: number, tileY: number, offsetTiles = 0): this {
    const x = this.xAt(bar, beat) + offsetTiles * TILE;
    this.obstacles.push({
      id: this.nextId++,
      type: 'orb',
      x,
      y: tileY * TILE,
      w: 44,
      h: 44,
    });
    return this;
  }

  /** Place a spinning cyber sawblade (diameter = 52px) */
  saw(bar: number, beat: number, tileY = 0, offsetTiles = 0): this {
    const x = this.xAt(bar, beat) + offsetTiles * TILE;
    this.obstacles.push({
      id: this.nextId++,
      type: 'saw',
      x,
      y: tileY * TILE,
      w: 52,
      h: 52,
    });
    return this;
  }

  /** Place a downward-pointing ceiling spike hazard */
  ceilingSpike(bar: number, beat: number, count: number, tileY: number, offsetTiles = 0): this {
    const baseX = this.xAt(bar, beat) + offsetTiles * TILE;
    const y = tileY * TILE;
    for (let i = 0; i < count; i++) {
      this.obstacles.push({
        id: this.nextId++,
        type: 'ceiling_spike',
        x: baseX + i * TILE,
        y,
        w: TILE,
        h: TILE,
      });
    }
    return this;
  }

  /** Register one of the 4 checkpoints */
  checkpoint(index: number, bar: number, zoneName: string): this {
    this.checkpoints.push({
      index,
      x: this.xAt(bar, 0),
      label: `CP ${index + 1}`,
      zoneName,
      activated: false,
    });
    return this;
  }

  /**
   * Trap launch pad: a normal-looking upward launch pad positioned directly beneath
   * an overhead cyber beam lined with downward ceiling spikes.
   * - Touching the pad launches the cube straight into the ceiling spikes (costs 1 life).
   * - Jumping over the pad clears it comfortably with visible headroom below the spikes.
   */
  padTrap(bar: number, beat = 0, spikeCount = 4): this {
    this.pad(bar, beat, 0);
    // Pad launch arc peaks at y=204.6px (player top 244.6px) across dx=60..210px.
    // Normal jump peaks at y=118px (player top 158px), safely beneath ceiling spikes at y=176..220px.
    this.ceilingSpike(bar, beat, spikeCount, 4, 0.5);
    this.block(bar, beat, spikeCount, 1, 5, 0.5);
    return this;
  }

  /**
   * Pair of 2 adjacent trap launch pads that must BOTH be cleared in one jump.
   * Touching either pad launches the cube straight into the 5-tile overhead spike beam.
   */
  padTrapPair(bar: number, beat = 0): this {
    this.pad(bar, beat, 0, 0);
    this.pad(bar, beat, 0, 1);
    this.ceilingSpike(bar, beat, 5, 4, 0.5);
    this.block(bar, beat, 5, 1, 5, 0.5);
    return this;
  }

  /**
   * Sequence of 2–4 spaced trap launch pads beneath a continuous spiked cyber ceiling.
   * Spaced at 330–340px (not a multiple of the 245px auto-jump span), so holding Space
   * continuously ALWAYS lands on a pad and blasts into the ceiling spikes — the player
   * must time each jump rhythmically (jump, land, brief beat, jump again).
   */
  padTrapSequence(bar: number, beat = 0, count = 3, spacingPx = 340): this {
    const baseX = this.xAt(bar, beat);
    const clampedCount = Math.max(2, Math.min(4, count));

    for (let i = 0; i < clampedCount; i++) {
      this.obstacles.push({
        id: this.nextId++,
        type: 'pad',
        x: baseX + i * spacingPx,
        y: 0,
        w: TILE,
        h: 16,
      });
    }

    // Continuous overhead spiked ceiling spanning every pad's upward launch arc
    const ceilingStartX = baseX + Math.round(TILE * 0.5);
    const ceilingEndX = baseX + (clampedCount - 1) * spacingPx + Math.round(TILE * 4.5);
    const spikeTiles = Math.ceil((ceilingEndX - ceilingStartX) / TILE);

    for (let i = 0; i < spikeTiles; i++) {
      this.obstacles.push({
        id: this.nextId++,
        type: 'ceiling_spike',
        x: ceilingStartX + i * TILE,
        y: 4 * TILE,
        w: TILE,
        h: TILE,
      });
    }
    this.obstacles.push({
      id: this.nextId++,
      type: 'block',
      x: ceilingStartX,
      y: 5 * TILE,
      w: spikeTiles * TILE,
      h: TILE,
    });
    return this;
  }

  /**
   * Classic Geometry Dash hold-to-climb ramp of single-tile ledges (width = 44px ≈ sprite width).
   * Exact 120Hz physics spacing: each auto-jump while holding Space covers 220px (5 tiles)
   * horizontally and climbs +44px (1 tile) vertically, so lining up the first jump and
   * keeping Space held smoothly hops up every ledge to the top!
   */
  holdRamp(startBar: number, startBeat = 0, steps = 4): this {
    const baseX = this.xAt(startBar, startBeat);
    const stepSpacingPx = 5 * TILE; // 220px = exact hold-Space auto-jump horizontal step for +44px rise

    for (let i = 0; i < steps; i++) {
      const lx = baseX + i * stepSpacingPx;
      const topY = (i + 1) * TILE;
      // Step 0 anchors cleanly to the ground; higher steps are sleek 1-tile floating ledges
      const h = i === 0 ? TILE : 22;
      const y = topY - h;
      this.obstacles.push({
        id: this.nextId++,
        type: 'block',
        x: lx,
        y,
        w: TILE,
        h,
      });
    }

    // Continuous hazard spikes along the floor beneath the elevated ledges
    if (steps >= 2) {
      const spikeStartX = baseX + TILE;
      const spikeEndX = baseX + (steps - 1) * stepSpacingPx + TILE;
      for (let sx = spikeStartX; sx < spikeEndX; sx += TILE) {
        this.obstacles.push({
          id: this.nextId++,
          type: 'spike',
          x: sx,
          y: 0,
          w: TILE,
          h: TILE,
        });
      }
    }
    return this;
  }

  /** Flat sequence of single-tile pillars spaced for continuous hold-Space hopping (245px apart) */
  pillarHop(startBar: number, startBeat = 0, count = 3, tileY = 0): this {
    const baseX = this.xAt(startBar, startBeat);
    const spacingPx = 245; // exact flat auto-jump span while holding Space
    for (let i = 0; i < count; i++) {
      const px = baseX + i * spacingPx;
      this.obstacles.push({
        id: this.nextId++,
        type: 'block',
        x: px,
        y: tileY * TILE,
        w: TILE,
        h: TILE,
      });
      // Spikes tucked between pillars
      if (i < count - 1) {
        for (let sx = px + TILE + 12; sx + TILE <= px + spacingPx - 12; sx += TILE) {
          this.obstacles.push({
            id: this.nextId++,
            type: 'spike',
            x: sx,
            y: 0,
            w: TILE,
            h: TILE,
          });
        }
      }
    }
    return this;
  }

  /** Reusable ascending 3-step cyber staircase with generous 4-tile landing windows */
  staircase(startBar: number, startBeat = 0): this {
    this.block(startBar, startBeat, 4, 1, 0);
    this.block(startBar, startBeat + 1.4, 4, 1, 1);
    this.block(startBar, startBeat + 2.8, 4, 1, 2);
    // Decorative spikes tucked safely underneath the raised steps
    this.spikes(startBar, startBeat + 1.4, 4, 0);
    this.spikes(startBar, startBeat + 2.8, 4, 0);
    return this;
  }

  /** Reusable pad launch onto a high skybridge over spikes (exact parabolic arc match) */
  skybridge(startBar: number, startBeat = 0, bridgeWidthTiles = 6): this {
    this.pad(startBar, startBeat, 0);
    this.spikes(startBar, startBeat, 4, 0, 1.3);
    // Pad apex reaches y=204px at dx=159px and crosses y=176px (top of tileY=3) descending at dx=219px
    this.block(startBar, startBeat + 0.85, bridgeWidthTiles, 1, 3);
    return this;
  }

  /** Reusable orb-assisted gap over a cyber spike pit (exact parabolic arc match) */
  orbGap(startBar: number, startBeat = 0): this {
    this.block(startBar, startBeat, 4, 1, 0);
    this.spikes(startBar, startBeat, 6, 0, 4.3);
    this.orb(startBar, startBeat + 1.5, 2.5);
    this.block(startBar, startBeat + 2.5, 5, 1, 1);
    return this;
  }

  /**
   * Static Flappy-style vertical flight gate: lower pillar rising from floor (y = 0)
   * and upper pillar dropping from ceilingTiles, leaving a clean opening of gapHeightTiles.
   */
  flightGate(
    bar: number,
    beat: number,
    gapBottomTiles: number,
    gapHeightTiles: number,
    ceilingTiles = 9,
    widthTiles = 1.5,
  ): this {
    const x = this.xAt(bar, beat);
    const w = Math.round(widthTiles * TILE);
    if (gapBottomTiles > 0) {
      this.obstacles.push({
        id: this.nextId++,
        type: 'block',
        x,
        y: 0,
        w,
        h: Math.round(gapBottomTiles * TILE),
      });
    }
    const topStartTiles = gapBottomTiles + gapHeightTiles;
    const topHeightTiles = ceilingTiles - topStartTiles;
    if (topHeightTiles > 0) {
      this.obstacles.push({
        id: this.nextId++,
        type: 'block',
        x,
        y: Math.round(topStartTiles * TILE),
        w,
        h: Math.round(topHeightTiles * TILE),
      });
    }
    return this;
  }

  /** Standalone lower flight pillar rising from floor */
  floorPillar(bar: number, beat: number, heightTiles: number, widthTiles = 1.5): this {
    this.obstacles.push({
      id: this.nextId++,
      type: 'block',
      x: this.xAt(bar, beat),
      y: 0,
      w: Math.round(widthTiles * TILE),
      h: Math.round(heightTiles * TILE),
    });
    return this;
  }

  /** Standalone upper flight pillar hanging from the flight ceiling */
  ceilingPillar(
    bar: number,
    beat: number,
    dropTiles: number,
    ceilingTiles = 9,
    widthTiles = 1.5,
  ): this {
    const y = Math.round((ceilingTiles - dropTiles) * TILE);
    this.obstacles.push({
      id: this.nextId++,
      type: 'block',
      x: this.xAt(bar, beat),
      y,
      w: Math.round(widthTiles * TILE),
      h: Math.round(dropTiles * TILE),
    });
    return this;
  }

  /** Floating mid-air forge island with clear flight routes above and below */
  floatingIsland(
    bar: number,
    beat: number,
    tileY: number,
    widthTiles = 3,
    heightTiles = 1.75,
  ): this {
    this.obstacles.push({
      id: this.nextId++,
      type: 'block',
      x: this.xAt(bar, beat),
      y: Math.round(tileY * TILE),
      w: Math.round(widthTiles * TILE),
      h: Math.round(heightTiles * TILE),
    });
    return this;
  }

  /** Large tapered crystalline stalagmite rising from the floor (y = 0) */
  stalagmite(bar: number, beat: number, heightTiles = 4.6, widthTiles = 2.8): this {
    this.obstacles.push({
      id: this.nextId++,
      type: 'stalagmite',
      x: this.xAt(bar, beat),
      y: 0,
      w: Math.round(widthTiles * TILE),
      h: Math.round(heightTiles * TILE),
    });
    return this;
  }

  /** Large tapered crystalline stalactite hanging downward from the flight ceiling */
  stalactite(
    bar: number,
    beat: number,
    dropTiles = 4.6,
    ceilingTiles = 11,
    widthTiles = 2.8,
  ): this {
    const h = Math.round(dropTiles * TILE);
    this.obstacles.push({
      id: this.nextId++,
      type: 'stalactite',
      x: this.xAt(bar, beat),
      y: Math.round(ceilingTiles * TILE) - h,
      w: Math.round(widthTiles * TILE),
      h,
    });
    return this;
  }

  /**
   * Sustained tight-altitude flight tunnel: thick lower & upper cryo walls forming a
   * long horizontal corridor of gapHeightTiles across lengthTiles.
   */
  flightTunnel(
    bar: number,
    beat: number,
    gapBottomTiles: number,
    gapHeightTiles: number,
    lengthTiles = 10,
    ceilingTiles = 11,
  ): this {
    return this.flightGate(bar, beat, gapBottomTiles, gapHeightTiles, ceilingTiles, lengthTiles);
  }

  /**
   * Dual-route split section: a solid horizontal divider splits the 11-tile sky into an
   * easier wide corridor and a harder tight corridor with interior baffle pillars and a
   * route-gated checkpoint waiting right at the exit of the hard lane!
   */
  splitRoute(opts: {
    bar: number;
    beat?: number;
    lengthTiles?: number;
    hardLane: 'upper' | 'lower';
    hardGapTiles?: number;
    checkpointIndex: number;
    zoneName: string;
    ceilingTiles?: number;
  }): this {
    const {
      bar,
      beat = 0,
      lengthTiles = 22,
      hardLane,
      hardGapTiles = 3.45,
      checkpointIndex,
      zoneName,
      ceilingTiles = 11,
    } = opts;

    const startX = this.xAt(bar, beat);
    const totalW = Math.round(lengthTiles * TILE);
    // Horizontal divider beam placed cleanly near mid-corridor (y = 5.0..6.0 tiles)
    const divBottomTile = hardLane === 'upper' ? 5.0 : 4.75;
    const divHeightTile = 1.15;
    const divTopTile = divBottomTile + divHeightTile;

    // 1. Solid horizontal divider beam
    this.obstacles.push({
      id: this.nextId++,
      type: 'block',
      x: startX,
      y: Math.round(divBottomTile * TILE),
      w: totalW,
      h: Math.round(divHeightTile * TILE),
    });

    // 2. Interior short baffle pillars inside the HARD lane ONLY (fun, fair weave!)
    const baffleW = Math.round(1.15 * TILE);
    const hardMinTile = hardLane === 'upper' ? divTopTile : 0;
    const hardMaxTile = hardLane === 'upper' ? ceilingTiles : divBottomTile;
    const hardHeight = hardMaxTile - hardMinTile; // ~4.75–4.85 tiles
    const protrude = Math.max(0.85, hardHeight - hardGapTiles); // ~1.25–1.55 tiles (short & readable!)

    // Three staggered alternating baffles across the hard lane
    const fracPositions = [0.22, 0.52, 0.8];
    fracPositions.forEach((frac, idx) => {
      const bx = startX + Math.round(totalW * frac) - Math.round(baffleW * 0.5);
      const attachBottom = idx % 2 === 0;
      const by = attachBottom ? hardMinTile : hardMaxTile - protrude;
      this.obstacles.push({
        id: this.nextId++,
        type: 'block',
        x: bx,
        y: Math.round(by * TILE),
        w: baffleW,
        h: Math.round(protrude * TILE),
      });
    });

    // 3. Entrance route signposts so the player can read EASY vs HARD · CP well ahead
    const markerX = startX - Math.round(1.8 * TILE);
    const upperMidY = Math.round(((divTopTile + ceilingTiles) * 0.5) * TILE);
    const lowerMidY = Math.round((divBottomTile * 0.5) * TILE);
    this.routeMarkers.push(
      {
        x: markerX,
        y: hardLane === 'upper' ? upperMidY : lowerMidY,
        label: `HARD · CP ${checkpointIndex + 1}`,
        variant: 'hard',
      },
      {
        x: markerX,
        y: hardLane === 'upper' ? lowerMidY : upperMidY,
        label: 'EASY ROUTE',
        variant: 'easy',
      },
    );

    // 4. Route-gated Checkpoint positioned right at the exit of the HARD lane!
    const cpX = startX + totalW + Math.round(0.6 * TILE);
    const cpMinY = Math.round((hardMinTile + 0.1) * TILE);
    const cpMaxY = Math.round((hardMaxTile - 0.1) * TILE);
    const cpSpawnY = Math.round(((hardMinTile + hardMaxTile) * 0.5 - 0.45) * TILE);

    this.checkpoints.push({
      index: checkpointIndex,
      x: cpX,
      label: `CP ${checkpointIndex + 1}`,
      zoneName,
      activated: false,
      minY: cpMinY,
      maxY: cpMaxY,
      spawnY: cpSpawnY,
    });

    return this;
  }

  /** Place any obstacle directly using exact pixel coordinates */
  raw(type: ObstacleType, x: number, y: number, w: number, h: number): this {
    this.obstacles.push({
      id: this.nextId++,
      type,
      x: Math.round(x),
      y: Math.round(y),
      w: Math.round(w),
      h: Math.round(h),
    });
    return this;
  }

  build(): { obstacles: Obstacle[]; checkpoints: Checkpoint[]; routeMarkers: RouteMarker[] } {
    this.obstacles.sort((a, b) => a.x - b.x);
    this.checkpoints.sort((a, b) => a.x - b.x);
    this.routeMarkers.sort((a, b) => a.x - b.x);
    return {
      obstacles: this.obstacles,
      checkpoints: this.checkpoints,
      routeMarkers: this.routeMarkers,
    };
  }
}
