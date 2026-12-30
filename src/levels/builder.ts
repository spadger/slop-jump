import type { Checkpoint, Obstacle } from '../types';

export const TILE = 44;

export class LevelBuilder {
  private nextId = 1;
  private obstacles: Obstacle[] = [];
  private checkpoints: Checkpoint[] = [];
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

  build(): { obstacles: Obstacle[]; checkpoints: Checkpoint[] } {
    this.obstacles.sort((a, b) => a.x - b.x);
    this.checkpoints.sort((a, b) => a.x - b.x);
    return {
      obstacles: this.obstacles,
      checkpoints: this.checkpoints,
    };
  }
}
