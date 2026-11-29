import { StuntCallout } from './types';

interface Particle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  color: string;
  gravityScale: number;
  fadeOut: boolean;
}

const POOL_SIZE = 240;

export class ParticleSystem {
  private pool: Particle[] = [];
  private cursor = 0;
  public callouts: StuntCallout[] = [];
  private nextCalloutId = 1;

  constructor() {
    for (let i = 0; i < POOL_SIZE; i++) {
      this.pool.push({
        active: false,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        size: 0.1,
        life: 0,
        maxLife: 1,
        color: '#ffffff',
        gravityScale: 1,
        fadeOut: true,
      });
    }
  }

  public clear(): void {
    for (const p of this.pool) p.active = false;
    this.callouts = [];
  }

  public spawn(
    x: number,
    y: number,
    vx: number,
    vy: number,
    size: number,
    maxLife: number,
    color: string,
    gravityScale = 1
  ): void {
    const p = this.pool[this.cursor];
    this.cursor = (this.cursor + 1) % POOL_SIZE;
    p.active = true;
    p.x = x;
    p.y = y;
    p.vx = vx;
    p.vy = vy;
    p.size = size;
    p.life = maxLife;
    p.maxLife = maxLife;
    p.color = color;
    p.gravityScale = gravityScale;
    p.fadeOut = true;
  }

  public emitBurst(
    x: number,
    y: number,
    count: number,
    color: string,
    speedMin: number,
    speedMax: number,
    sizeMin: number,
    sizeMax: number,
    gravityScale = 0.7
  ): void {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = speedMin + Math.random() * (speedMax - speedMin);
      const sz = sizeMin + Math.random() * (sizeMax - sizeMin);
      this.spawn(
        x,
        y,
        Math.cos(ang) * spd,
        Math.sin(ang) * spd + 1.2,
        sz,
        0.35 + Math.random() * 0.35,
        color,
        gravityScale
      );
    }
  }

  public addCallout(text: string, x: number, y: number, color = '#FACC15', subtext?: string): void {
    this.callouts.push({
      id: this.nextCalloutId++,
      text,
      subtext,
      x,
      y,
      vy: 1.85,
      life: 1.35,
      maxLife: 1.35,
      color,
    });
    if (this.callouts.length > 8) {
      this.callouts.shift();
    }
  }

  public update(dt: number, gravity: number): void {
    for (const p of this.pool) {
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        continue;
      }
      p.vy -= gravity * p.gravityScale * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }

    for (let i = this.callouts.length - 1; i >= 0; i--) {
      const c = this.callouts[i];
      c.life -= dt;
      c.y += c.vy * dt;
      c.vy *= Math.pow(0.25, dt);
      if (c.life <= 0) {
        this.callouts.splice(i, 1);
      }
    }
  }

  public draw(
    ctx: CanvasRenderingContext2D,
    worldToScreenX: (wx: number) => number,
    worldToScreenY: (wy: number) => number,
    scale: number
  ): void {
    for (const p of this.pool) {
      if (!p.active) continue;
      const alpha = Math.max(0, Math.min(1, p.life / p.maxLife));
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      const sx = worldToScreenX(p.x);
      const sy = worldToScreenY(p.y);
      const r = Math.max(1.5, p.size * scale);
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Draw floating callouts
    for (const c of this.callouts) {
      const progress = 1 - c.life / c.maxLife;
      const alpha = progress < 0.7 ? 1 : Math.max(0, (1 - progress) / 0.3);
      const sx = worldToScreenX(c.x);
      const sy = worldToScreenY(c.y);

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const fontSize = Math.round(Math.max(18, Math.min(26, scale * 0.9)));
      ctx.font = `800 ${fontSize}px "Barlow Condensed", sans-serif`;
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.9)';
      ctx.strokeText(c.text, sx, sy);
      ctx.fillStyle = c.color;
      ctx.fillText(c.text, sx, sy);

      if (c.subtext) {
        const subSize = Math.round(fontSize * 0.65);
        ctx.font = `700 ${subSize}px "Plus Jakarta Sans", sans-serif`;
        ctx.lineWidth = 3;
        ctx.strokeText(c.subtext, sx, sy + fontSize * 0.78);
        ctx.fillStyle = '#FFFFFF';
        ctx.fillText(c.subtext, sx, sy + fontSize * 0.78);
      }
      ctx.restore();
    }
  }
}
