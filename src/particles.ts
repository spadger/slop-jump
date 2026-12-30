// Zero-GC Object-Pooled Neon Particle System (world coordinates: y=0 is ground, +y is up)

interface Particle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
  gravity: number;
  shape: 'square' | 'ring' | 'spark' | 'star';
}

export class ParticlePool {
  private readonly pool: Particle[];

  constructor(capacity = 320) {
    this.pool = Array.from({ length: capacity }, () => ({
      active: false,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      size: 4,
      color: '#00f0ff',
      life: 0,
      maxLife: 1,
      gravity: 0,
      shape: 'square',
    }));
  }

  clear(): void {
    for (const p of this.pool) p.active = false;
  }

  private spawn(
    x: number,
    y: number,
    vx: number,
    vy: number,
    size: number,
    color: string,
    life: number,
    gravity: number,
    shape: 'square' | 'ring' | 'spark' | 'star' = 'square',
  ): void {
    for (const p of this.pool) {
      if (!p.active) {
        p.active = true;
        p.x = x;
        p.y = y;
        p.vx = vx;
        p.vy = vy;
        p.size = size;
        p.color = color;
        p.life = life;
        p.maxLife = life;
        p.gravity = gravity;
        p.shape = shape;
        return;
      }
    }
  }

  emitTrailSpark(x: number, y: number, color: string): void {
    this.spawn(
      x,
      y + Math.random() * 8,
      -80 - Math.random() * 90,
      20 + Math.random() * 70,
      3 + Math.random() * 3,
      color,
      0.22 + Math.random() * 0.14,
      -260,
    );
  }

  emitThrusterFlame(x: number, y: number, gravityDirection: 1 | -1 = 1, isCryo = false): void {
    const palette = isCryo
      ? ['#ffffff', '#c7f9ff', '#38e8ff', '#7c5cff']
      : ['#fff6cc', '#ffd166', '#ff9f1c', '#ff5722'];
    // Normal gravity (1): jet fires downward (-y). Inverted (-1): top jet fires upward (+y).
    const jetSign = -gravityDirection;
    for (let i = 0; i < 2; i++) {
      const color = palette[Math.floor(Math.random() * palette.length)];
      this.spawn(
        x + (Math.random() - 0.5) * 10,
        y + jetSign * 2,
        -120 - Math.random() * 140,
        jetSign * (150 + Math.random() * 180),
        3.5 + Math.random() * 3.5,
        color,
        0.16 + Math.random() * 0.14,
        jetSign * 180,
      );
    }
  }

  emitJumpBurst(x: number, y: number, color: string): void {
    for (let i = 0; i < 9; i++) {
      this.spawn(
        x + (Math.random() - 0.5) * 24,
        y + 2,
        (Math.random() - 0.6) * 200,
        40 + Math.random() * 140,
        3 + Math.random() * 4,
        color,
        0.24 + Math.random() * 0.16,
        -520,
      );
    }
  }

  emitShockwave(x: number, y: number, color: string, size = 34): void {
    this.spawn(x, y, 0, 0, size, color, 0.34, 0, 'ring');
    for (let i = 0; i < 12; i++) {
      const a = (Math.PI * 2 * i) / 12 + Math.random() * 0.2;
      const spd = 120 + Math.random() * 140;
      this.spawn(x, y, Math.cos(a) * spd, Math.sin(a) * spd, 4, color, 0.32, -200);
    }
  }

  emitCheckpointBurst(x: number, y: number): void {
    this.spawn(x, y + 60, 0, 0, 56, '#00f5a0', 0.48, 0, 'ring');
    for (let i = 0; i < 28; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 90 + Math.random() * 260;
      const col = i % 2 === 0 ? '#00f5a0' : '#00f0ff';
      this.spawn(x, y + 40 + Math.random() * 90, Math.cos(a) * spd, Math.sin(a) * spd + 80, 5, col, 0.55 + Math.random() * 0.25, -320);
    }
  }

  emitShatter(x: number, y: number, primary: string, secondary: string): void {
    this.spawn(x, y, 0, 0, 62, secondary, 0.38, 0, 'ring');
    for (let i = 0; i < 36; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 110 + Math.random() * 420;
      this.spawn(
        x + (Math.random() - 0.5) * 16,
        y + (Math.random() - 0.5) * 16,
        Math.cos(a) * spd,
        Math.sin(a) * spd + 120,
        5 + Math.random() * 6,
        i % 3 === 0 ? '#ffffff' : i % 2 === 0 ? primary : secondary,
        0.45 + Math.random() * 0.3,
        -980,
      );
    }
  }

  emitRespawnBeam(x: number, y: number, color: string): void {
    this.spawn(x, y + 20, 0, 0, 48, color, 0.4, 0, 'ring');
    for (let i = 0; i < 18; i++) {
      this.spawn(
        x + (Math.random() - 0.5) * 34,
        y + Math.random() * 110,
        (Math.random() - 0.5) * 60,
        110 + Math.random() * 160,
        4,
        color,
        0.35 + Math.random() * 0.2,
        0,
      );
    }
  }

  emitPolarityFlip(x: number, y: number, newGravityDirection: 1 | -1): void {
    // Downward pull (1): magenta-gold burst; Upward pull (-1): electric cyan-mint burst
    const primary = newGravityDirection === 1 ? '#ff4fd8' : '#00f5d4';
    const secondary = newGravityDirection === 1 ? '#ffbe0b' : '#a855f7';
    this.spawn(x, y, 0, 0, 38, primary, 0.28, 0, 'ring');
    const jetSign = newGravityDirection; // eject recoil opposite to new pull direction
    for (let i = 0; i < 14; i++) {
      const spread = (Math.random() - 0.5) * Math.PI * 0.9;
      const spd = 110 + Math.random() * 190;
      const col = i % 3 === 0 ? '#ffffff' : i % 2 === 0 ? primary : secondary;
      this.spawn(
        x + (Math.random() - 0.5) * 14,
        y + (Math.random() - 0.5) * 10,
        Math.sin(spread) * spd - 70,
        jetSign * Math.abs(Math.cos(spread) * spd),
        i % 3 === 0 ? 5.5 : 4,
        col,
        0.24 + Math.random() * 0.14,
        0,
        i % 2 === 0 ? 'spark' : 'star',
      );
    }
  }

  emitPortalStream(centerX: number, centerY: number, accent: string, secondary: string): void {
    const angle = Math.random() * Math.PI * 2;
    const radius = 140 + Math.random() * 130;
    const sx = centerX + Math.cos(angle) * radius;
    const sy = centerY + Math.sin(angle) * radius;
    // Spiral inward toward portal core
    const speed = 280 + Math.random() * 200;
    const tangent = angle + Math.PI * 0.78;
    const col = Math.random() < 0.35 ? '#00f5a0' : Math.random() < 0.7 ? accent : secondary;
    this.spawn(
      sx,
      sy,
      Math.cos(tangent) * speed,
      Math.sin(tangent) * speed,
      4.5 + Math.random() * 3,
      col,
      0.34 + Math.random() * 0.16,
      0,
      'spark',
    );
  }

  emitPortalFirework(x: number, y: number, accent: string, secondary: string, intense = false): void {
    const palette = ['#ffffff', '#00f5a0', accent, secondary, '#ffbe0b', '#ff4fd8'];
    this.spawn(x, y, 0, 0, intense ? 120 : 62, '#00f5a0', intense ? 0.65 : 0.42, 0, 'ring');
    this.spawn(x, y, 0, 0, intense ? 90 : 40, accent, intense ? 0.55 : 0.34, 0, 'ring');
    if (intense) {
      this.spawn(x, y, 0, 0, 155, '#ffbe0b', 0.72, 0, 'ring');
    }
    const count = intense ? 78 : 26;
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.28;
      const spd = (intense ? 200 : 120) + Math.random() * (intense ? 480 : 260);
      const col = palette[i % palette.length];
      const shape: Particle['shape'] =
        i % 3 === 0 ? 'spark' : i % 3 === 1 ? 'star' : 'square';
      this.spawn(
        x + (Math.random() - 0.5) * 14,
        y + (Math.random() - 0.5) * 14,
        Math.cos(angle) * spd,
        Math.sin(angle) * spd,
        (shape === 'star' ? 6.5 : 4.5) + Math.random() * (intense ? 5.5 : 3.5),
        col,
        (intense ? 0.72 : 0.46) + Math.random() * 0.32,
        -210,
        shape,
      );
    }
  }

  update(dt: number): void {
    for (const p of this.pool) {
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        continue;
      }
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
  }

  render(
    ctx: CanvasRenderingContext2D,
    cameraX: number,
    groundScreenY: number,
    cameraYOffset: number,
  ): void {
    for (const p of this.pool) {
      if (!p.active) continue;
      const t = Math.max(0, p.life / p.maxLife);
      const sx = p.x - cameraX;
      const sy = groundScreenY - (p.y - cameraYOffset);

      ctx.save();
      ctx.globalAlpha = t;
      if (p.shape === 'ring') {
        const radius = p.size * (1.95 - t * 1.25);
        ctx.strokeStyle = p.color;
        ctx.shadowColor = p.color;
        ctx.shadowBlur = 10;
        ctx.lineWidth = Math.max(1.5, 4.5 * t);
        ctx.beginPath();
        ctx.arc(sx, sy, Math.max(2, radius), 0, Math.PI * 2);
        ctx.stroke();
      } else if (p.shape === 'spark') {
        const speed = Math.hypot(p.vx, p.vy) || 1;
        const tail = Math.min(28, Math.max(8, speed * 0.042)) * (0.4 + 0.6 * t);
        const dx = (p.vx / speed) * tail;
        const dy = -(p.vy / speed) * tail;
        ctx.strokeStyle = p.color;
        ctx.shadowColor = p.color;
        ctx.shadowBlur = 8;
        ctx.lineWidth = Math.max(1.6, p.size * 0.42 * t);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx - dx, sy - dy);
        ctx.stroke();
      } else if (p.shape === 'star') {
        const r = p.size * (0.45 + 0.75 * t);
        const inner = r * 0.28;
        ctx.fillStyle = p.color;
        ctx.shadowColor = p.color;
        ctx.shadowBlur = 8;
        ctx.beginPath();
        ctx.moveTo(sx, sy - r);
        ctx.lineTo(sx + inner, sy - inner);
        ctx.lineTo(sx + r, sy);
        ctx.lineTo(sx + inner, sy + inner);
        ctx.lineTo(sx, sy + r);
        ctx.lineTo(sx - inner, sy + inner);
        ctx.lineTo(sx - r, sy);
        ctx.lineTo(sx - inner, sy - inner);
        ctx.closePath();
        ctx.fill();
      } else {
        const s = p.size * (0.4 + 0.6 * t);
        ctx.fillStyle = p.color;
        ctx.fillRect(sx - s * 0.5, sy - s * 0.5, s, s);
      }
      ctx.restore();
    }
  }
}
