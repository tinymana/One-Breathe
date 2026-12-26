import { clamp } from '../core/math';
import { Rng } from '../core/rng';
import type { Grade } from './types';
/** Abstract rhythm game played on the surface. A ring grows and shrinks; press at each turning point. Purely a timing toy. */
export class BreathingGame {
  t = 0; i = 0; readonly beats: number[] = []; readonly times: number[] = [];
  errs: number[] = []; missed = 0; extra = 0; done = false; hit = false; last: Grade | null = null; lastT = -9;
  readonly total: number;
  constructor(seed: number, public win: number, count = 8) {
    const r = new Rng(seed ^ 0x51ed); let p = 1.7, acc = 0;
    for (let k = 0; k < count; k++) { if (k > 1) p = clamp(p + r.range(-0.32, 0.36), 1.25, 2.5); acc += p; this.beats.push(p); this.times.push(acc); }
    this.total = acc;
  }
  /** ring size 0..1; targets are 1 on even beats, 0 on odd ones */
  get ring() { const i = Math.min(this.i, this.beats.length - 1), t0 = i ? this.times[i - 1] : 0, k = clamp((this.t - t0) / this.beats[i]); const e = 0.5 - 0.5 * Math.cos(k * Math.PI); return i % 2 ? 1 - e : e; }
  get want() { return this.i % 2 ? 0 : 1; }
  get frac() { const i = Math.min(this.i, this.beats.length - 1), t0 = i ? this.times[i - 1] : 0; return clamp((this.t - t0) / this.beats[i]); }
  step(dt: number, press: boolean): Grade | null {
    if (this.done) return null;
    this.t += dt; let out: Grade | null = null;
    const w = this.win;
    // which turning point is nearest?
    const near = this.times.findIndex((x) => x > this.t - w * 1.0);
    if (press && near >= 0) {
      const err = this.t - this.times[near];
      if (this.errs[near] === undefined && Math.abs(err) <= w) { this.errs[near] = err / w; out = Math.abs(err) < w * 0.36 ? 'Perfect' : Math.abs(err) < w * 0.72 ? 'Good' : err < 0 ? 'Early' : 'Late'; }
      else { this.extra++; out = err < 0 ? 'Early' : 'Late'; }
      this.last = out; this.lastT = this.t;
    }
    while (this.i < this.times.length && this.t >= this.times[this.i]) this.i++;
    if (this.t > this.total + w) this.done = true;
    return out;
  }
  score() {
    const n = this.times.length; let sum = 0, hits = 0; const v: number[] = [];
    for (let k = 0; k < n; k++) { const e = this.errs[k]; if (e === undefined) continue; hits++; sum += 1 - Math.abs(e) * 0.75; v.push(e); }
    const accuracy = sum / n, mean = v.reduce((a, b) => a + b, 0) / (v.length || 1);
    const sd = Math.sqrt(v.reduce((a, b) => a + (b - mean) ** 2, 0) / (v.length || 1));
    const consistency = hits < 2 ? 0 : clamp(1 - sd * 1.3) * (hits / n), composure = clamp(1 - this.extra * 0.2);
    return { accuracy, consistency, composure, prep: clamp((accuracy * 0.6 + consistency * 0.25 + composure * 0.15) * (1 - Math.min(0.6, this.extra * 0.07)) ) };
  }
}
