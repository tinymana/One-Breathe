import { clamp } from '../core/math';
import { Rng } from '../core/rng';
import type { Grade } from './types';
/** Fictional pressure gauge. Depth change fills it; the player empties it by pressing inside a moving window. */
export class Equalizer {
  p = 0; cooldown = 0; centre = 0.68; blocked = false; fails = 0; streak = 0;
  counts: Record<Grade, number> = { Perfect: 0, Good: 0, Early: 0, Late: 0, Failed: 0, Blocked: 0 };
  last: Grade | null = null; lastT = 99; half = 0.15; perfect = 0.055; muffled = 0;
  private r: Rng; private blockT = 0;
  constructor(seed: number) { this.r = new Rng(seed ^ 0x9e11); }
  update(dt: number, dDepth: number, depth: number, windowScale: number) {
    this.cooldown = Math.max(0, this.cooldown - dt); this.lastT += dt; this.muffled = Math.max(0, this.muffled - dt * 0.25);
    this.half = 0.15 * windowScale; this.perfect = 0.055 * windowScale;
    if (dDepth > 0) this.p += (dDepth / (10 + depth)) * 3.7 * (1 + depth / 110);
    else this.p = Math.max(0, this.p + (dDepth / (10 + depth)) * 5.5 - dt * 0.03);
    // past the middle depths the window itself wanders a little
    if (depth > 28) this.centre = clamp(this.centre + Math.sin(this.lastT * 1.7 + depth * 0.09) * 0.045 * dt * Math.min(2, depth / 50), 0.5, 0.84);
    if (this.p > 1.18 && !this.blocked) { this.blocked = true; this.blockT = 0; this.bump('Blocked'); this.fails++; }
    if (this.blocked) { this.blockT += dt; if (dDepth <= 0.002) this.p -= dt * 0.22; this.p = Math.min(this.p, 1.5); if (this.p < 0.95) this.blocked = false; }
  }
  private bump(g: Grade) { this.counts[g]++; this.last = g; this.lastT = 0; }
  /** `steady` false means a contraction or lost composure spoils the attempt even inside the window. */
  press(steady: boolean): Grade {
    let g: Grade; const d = this.p - this.centre;
    if (this.cooldown > 0) { g = 'Failed'; this.cooldown += 0.25; this.fails += 0.34; this.bump(g); return g; }
    if (this.blocked) { g = 'Blocked'; this.cooldown = 0.7; this.muffled = 1; this.bump(g); return g; }
    if (d < -this.half) { g = 'Early'; this.cooldown = 0.8; this.p = Math.max(0, this.p - 0.04); this.streak = 0; }
    else if (d > this.half) { g = 'Late'; this.cooldown = 0.6; this.p = 0.3; this.muffled = Math.max(this.muffled, 0.5); this.streak = 0; this.next(); }
    else if (!steady) { g = 'Failed'; this.cooldown = 0.7; this.fails++; this.p -= 0.08; this.muffled = 0.8; this.streak = 0; }
    else { const q = Math.abs(d) < this.perfect; g = q ? 'Perfect' : 'Good'; this.p = q ? 0 : 0.14; this.cooldown = 0.45; this.streak++; if (this.streak % 3 === 0) this.fails = Math.max(0, this.fails - 0.5); this.next(); }
    this.bump(g); return g;
  }
  private next() { this.centre = this.r.range(0.58, 0.8); }
  get accuracy() { const c = this.counts, n = c.Perfect + c.Good + c.Early + c.Late + c.Failed + c.Blocked; return n ? (c.Perfect + c.Good * 0.78 + c.Late * 0.3) / n : 1; }
}
