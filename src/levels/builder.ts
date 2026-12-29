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

  build(): { obstacles: Obstacle[]; checkpoints: Checkpoint[] } {
    this.obstacles.sort((a, b) => a.x - b.x);
    this.checkpoints.sort((a, b) => a.x - b.x);
    return {
      obstacles: this.obstacles,
      checkpoints: this.checkpoints,
    };
  }
}
