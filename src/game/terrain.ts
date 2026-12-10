import { STAGES } from './catalog';
import { StageId, StageSpec } from './types';

export interface PickupItem {
  id: number;
  kind: 'coin' | 'fuel' | 'nitro';
  value: number;
  x: number;
  y: number;
  collected: boolean;
  bobPhase: number;
}

export interface TerrainProp {
  x: number;
  y: number;
  kind: 'tree' | 'rock' | 'cactus' | 'crater' | 'bush';
  scale: number;
  seed: number;
}

function hash1D(n: number): number {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function smoothstep(t: number): number {
  return t * t * (3 - 2 * t);
}

function valueNoise1D(x: number, seedOffset: number): number {
  const i = Math.floor(x);
  const f = x - i;
  const u = smoothstep(f);
  const a = hash1D(i + seedOffset) * 2 - 1;
  const b = hash1D(i + 1 + seedOffset) * 2 - 1;
  return a + (b - a) * u;
}

export class TerrainSystem {
  private stage: StageSpec;
  private seed: number;
  private pickups: Map<number, PickupItem[]> = new Map();
  private props: Map<number, TerrainProp[]> = new Map();
  private nextPickupId = 1;
  private readonly chunkWidth = 40; // meters per chunk

  constructor(stageId: StageId) {
    this.stage = STAGES[stageId];
    this.seed = stageId === 'countryside' ? 101 : stageId === 'canyon' ? 307 : stageId === 'arctic' ? 503 : 709;
  }

  public reset(stageId: StageId): void {
    this.stage = STAGES[stageId];
    this.seed = stageId === 'countryside' ? 101 : stageId === 'canyon' ? 307 : stageId === 'arctic' ? 503 : 709;
    this.pickups.clear();
    this.props.clear();
    this.nextPickupId = 1;
  }

  public getHeight(x: number): number {
    // Short flat starting pad up to x <= 8m
    if (x <= 8) return 0;

    const ramp = Math.min(1, (x - 8) / 12);
    const smoothRamp = ramp * ramp * (3 - 2 * ramp);

    // Faster, harder difficulty ramp over distance (0 -> 1 around 680m)
    const dist = Math.max(0, x - 8);
    const diff = Math.min(1, dist / 680);
    const amp = this.stage.hillAmpBase + (this.stage.hillAmpMax - this.stage.hillAmpBase) * Math.pow(diff, 0.72);

    // Multi-octave steep hills + sharper rocky ridges & deep dips
    const macro = valueNoise1D(x * 0.028, this.seed) * amp * 1.18;
    const mid = valueNoise1D(x * 0.082, this.seed + 53) * (amp * 0.52);
    const micro =
      valueNoise1D(x * 0.24, this.seed + 137) *
      (0.5 + this.stage.roughness * (0.72 + diff * 0.95));

    // Stronger uphill climb grade as distance grows
    const climbTrend = Math.max(0, dist - 40) * 0.068;

    // Sharp kicker crests & deep valley drops every ~65m
    const waveCycle = Math.sin(x * 0.095 + this.seed * 0.1) * (0.95 + diff * 2.15);

    return (macro + mid + micro + waveCycle + climbTrend) * smoothRamp;
  }

  public getSlopeAndNormal(x: number): { height: number; slope: number; nx: number; ny: number; tx: number; ty: number } {
    const eps = 0.08;
    const hL = this.getHeight(x - eps);
    const hR = this.getHeight(x + eps);
    const h = (hL + hR) * 0.5;
    const slope = (hR - hL) / (2 * eps);
    const len = Math.hypot(1, slope);
    const tx = 1 / len;
    const ty = slope / len;
    const nx = -slope / len;
    const ny = 1 / len;
    return { height: h, slope, nx, ny, tx, ty };
  }

  public getPickupsInRange(minX: number, maxX: number): PickupItem[] {
    const startChunk = Math.floor(minX / this.chunkWidth);
    const endChunk = Math.floor(maxX / this.chunkWidth);
    const result: PickupItem[] = [];
    for (let c = startChunk; c <= endChunk; c++) {
      if (c < 0) continue;
      let list = this.pickups.get(c);
      if (!list) {
        list = this.generatePickupsForChunk(c);
        this.pickups.set(c, list);
      }
      for (const item of list) {
        if (!item.collected && item.x >= minX - 2 && item.x <= maxX + 2) {
          result.push(item);
        }
      }
    }
    return result;
  }

  public getPropsInRange(minX: number, maxX: number): TerrainProp[] {
    const startChunk = Math.floor(minX / this.chunkWidth);
    const endChunk = Math.floor(maxX / this.chunkWidth);
    const result: TerrainProp[] = [];
    for (let c = startChunk; c <= endChunk; c++) {
      let list = this.props.get(c);
      if (!list) {
        list = this.generatePropsForChunk(c);
        this.props.set(c, list);
      }
      for (const prop of list) {
        if (prop.x >= minX - 6 && prop.x <= maxX + 6) {
          result.push(prop);
        }
      }
    }
    return result;
  }

  private generatePickupsForChunk(chunkIndex: number): PickupItem[] {
    const items: PickupItem[] = [];
    const chunkStart = chunkIndex * this.chunkWidth;

    // Guaranteed Fuel canister every 3 chunks (~120m), starting at chunk 2 (around 95-115m)
    // Gradually stretches slightly to every 3-4 chunks at very long distances
    const isFuelChunk = chunkIndex >= 2 && chunkIndex % 3 === 2;
    if (isFuelChunk) {
      const fx = chunkStart + 14 + hash1D(chunkIndex * 19 + this.seed) * 14;
      const fy = this.getHeight(fx) + 1.05;
      items.push({
        id: this.nextPickupId++,
        kind: 'fuel',
        value: 100,
        x: fx,
        y: fy,
        collected: false,
        bobPhase: hash1D(chunkIndex * 31) * Math.PI * 2,
      });
    }

    // Nitro charge canister every 2 chunks starting at chunk 1 (offsets cleanly from fuel chunks)
    const isNitroChunk = chunkIndex >= 1 && chunkIndex % 2 === 1;
    if (isNitroChunk) {
      const nx = chunkStart + 10 + hash1D(chunkIndex * 29 + this.seed + 7) * 18;
      const overlapsFuel = items.some((it) => it.kind === 'fuel' && Math.abs(it.x - nx) < 4);
      if (!overlapsFuel) {
        items.push({
          id: this.nextPickupId++,
          kind: 'nitro',
          value: 15,
          x: nx,
          y: this.getHeight(nx) + 1.08,
          collected: false,
          bobPhase: hash1D(chunkIndex * 43) * Math.PI * 2,
        });
      }
    }

    // Spawn 1-2 coin arcs per chunk (skipping exact start area before x=18)
    const arcCount = chunkIndex === 0 ? 1 : 2;
    for (let a = 0; a < arcCount; a++) {
      const baseOffset = chunkIndex === 0 ? 22 : 6 + a * 18 + hash1D(chunkIndex * 41 + a * 17 + this.seed) * 6;
      const startX = chunkStart + baseOffset;
      const count = 4 + Math.floor(hash1D(chunkIndex * 73 + a * 11) * 3);
      const isJumpArc = hash1D(chunkIndex * 97 + a * 23 + this.seed) > 0.55;
      const coinVal = chunkIndex > 12 ? 25 : chunkIndex > 5 ? 10 : 5;

      for (let i = 0; i < count; i++) {
        const cx = startX + i * 2.1;
        // Avoid overlapping fuel or nitro canister horizontally
        if (items.some((it) => it.kind !== 'coin' && Math.abs(it.x - cx) < 2.2)) {
          continue;
        }
        const arcLift = isJumpArc
          ? Math.sin((i / Math.max(1, count - 1)) * Math.PI) * 2.1
          : 0;
        const cy = this.getHeight(cx) + 0.95 + arcLift;
        items.push({
          id: this.nextPickupId++,
          kind: 'coin',
          value: coinVal,
          x: cx,
          y: cy,
          collected: false,
          bobPhase: i * 0.45,
        });
      }
    }

    return items;
  }

  private generatePropsForChunk(chunkIndex: number): TerrainProp[] {
    const props: TerrainProp[] = [];
    const chunkStart = chunkIndex * this.chunkWidth;
    const count = 3 + Math.floor(hash1D(chunkIndex * 59 + this.seed) * 4);

    for (let i = 0; i < count; i++) {
      const r = hash1D(chunkIndex * 113 + i * 29 + this.seed);
      const px = chunkStart + r * this.chunkWidth;
      const py = this.getHeight(px);
      const kindRoll = hash1D(chunkIndex * 149 + i * 43 + this.seed);

      let kind: TerrainProp['kind'] = 'rock';
      if (this.stage.id === 'countryside') {
        kind = kindRoll < 0.48 ? 'tree' : kindRoll < 0.8 ? 'bush' : 'rock';
      } else if (this.stage.id === 'canyon') {
        kind = kindRoll < 0.5 ? 'cactus' : 'rock';
      } else if (this.stage.id === 'arctic') {
        kind = kindRoll < 0.54 ? 'tree' : 'rock';
      } else {
        kind = kindRoll < 0.55 ? 'crater' : 'rock';
      }

      props.push({
        x: px,
        y: py,
        kind,
        scale: 0.75 + hash1D(chunkIndex * 181 + i * 61) * 0.65,
        seed: hash1D(chunkIndex * 211 + i * 71),
      });
    }

    return props;
  }
}
