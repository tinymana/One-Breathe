import { clamp } from '../core/math';
import type { Discipline } from './disciplines';
import type { Grade, SimInput } from './types';
export interface StrokeHit { grade: Grade; thrust: number; cost: number; side: number; fresh: boolean; part: 'full' | 'arms' | 'kick' }
/** Turns timed presses into strokes. `ratio` is 1 at the ideal moment. */
export class StrokeSystem {
  t = 99; side = 1; load = 0; loading = false; rhythm = 0; kickT = -1; anim = 0; animSide = 1;
  counts: Record<Grade, number> = { Perfect: 0, Good: 0, Early: 0, Late: 0, Failed: 0, Blocked: 0 }; strokes = 0; last: Grade | null = null; lastT = 99;
  period: number; wGood = 0.17; wPerf = 0.07;
  constructor(public d: Discipline) { this.period = d.period; }
  get ratio() { return this.t / this.period; }
  /** the leg window for no-fins, 0..1 with 1 ideal, or -1 */
  get kickRatio() { return this.kickT < 0 ? -1 : this.kickT / 0.62; }
  private judge(r: number): Grade | null { const e = r - 1; if (r > 1.75) return null; return Math.abs(e) <= this.wPerf ? 'Perfect' : Math.abs(e) <= this.wGood ? 'Good' : e < 0 ? 'Early' : 'Late'; }
  private commit(g: Grade | null, side: number, part: StrokeHit['part'], share: number, r: number): StrokeHit {
    const fresh = g === null; const grade = g ?? 'Good';
    let thrust = { Perfect: 1.08, Good: 0.97, Early: 0.62, Late: 0.86, Failed: 0.12, Blocked: 0 }[grade], cost = { Perfect: 0.84, Good: 1, Early: 1.45, Late: 1.12, Failed: 1.5, Blocked: 1 }[grade];
    if (grade === 'Early' && r < 0.5) { thrust = 0.28; cost = 1.7; }
    if (!fresh) { this.rhythm = clamp(this.rhythm + { Perfect: 0.16, Good: 0.08, Early: -0.22, Late: -0.12, Failed: -0.3, Blocked: 0 }[grade]); this.counts[grade]++; }
    cost *= 1.12 - 0.24 * this.rhythm;
    this.last = grade; this.lastT = 0; this.strokes++; this.anim = 0; this.animSide = side;
    return { grade, thrust: thrust * share, cost: cost * share, side, fresh, part };
  }
  update(dt: number, inp: SimInput, windowScale: number, auto: boolean, allow: boolean): StrokeHit | null {
    this.t += dt; this.lastT += dt; this.anim += dt; this.wGood = 0.17 * windowScale; this.wPerf = 0.07 * windowScale;
    if (this.ratio > 1.8) this.rhythm = Math.max(0, this.rhythm - dt * 0.05);
    if (this.kickT >= 0) { this.kickT += dt; if (this.kickT > 1.25) this.kickT = -1; }
    if (!allow) { this.loading = false; this.load = 0; return null; }
    const k = this.d.kind;
    if (auto) {
      if (k === 'brass') { if (this.kickT >= 0 && this.kickRatio >= 1) { this.kickT = -1; return this.commit('Good', 0, 'kick', 0.55, 1); } if (this.kickT < 0 && this.ratio >= 1) { this.t = 0; this.kickT = 0; return this.commit('Good', 1, 'arms', 0.45, 1); } return null; }
      if (k === 'wave') { this.loading = this.ratio > 0.45 && this.ratio < 1; this.load = this.loading ? this.load + dt : 0; }
      if (this.ratio >= 1.03) { this.t = 0; this.side = -this.side; this.loading = false; this.load = 0; return this.commit('Good', this.side, 'full', 1, 1); }
      return null;
    }
    if (k === 'alt') { if (inp.swimP || inp.altP) { const r = this.ratio, g = this.judge(r); this.t = 0; this.side = -this.side; return this.commit(g, this.side, 'full', 1, r); } }
    else if (k === 'wave') {
      if (inp.swimP) { this.loading = true; this.load = 0; }
      if (this.loading) {
        this.load += dt;
        if (inp.swimR || !inp.swim || this.load > this.period * 1.5) {
          const r = this.ratio; let g = this.judge(r); const full = clamp(this.load / (this.period * 0.42)); this.loading = false; this.load = 0; this.t = 0;
          if (full < 0.55 && g !== null) g = 'Early';
          const h = this.commit(g, 1, 'full', 1, r); h.thrust *= 0.4 + 0.6 * full; return h;
        }
      }
    } else if (k === 'pull') {
      const p = inp.swimP ? -1 : inp.altP ? 1 : 0;
      if (p) { const r = this.ratio; let g = this.judge(r); if (p === this.side && r < 1.75) g = 'Failed'; this.side = p; this.t = 0; return this.commit(g, p, 'full', 1, r); }
    } else if (k === 'brass') {
      if (this.kickT >= 0 && (inp.altP || inp.swimP)) { const r = this.kickRatio; if (r < 0.35 && inp.swimP) return null; const e = Math.abs(r - 1), w = 1.6; const g: Grade = e < this.wPerf * w ? 'Perfect' : e < this.wGood * w ? 'Good' : r < 1 ? 'Early' : 'Late'; this.kickT = -1; return this.commit(g, 0, 'kick', 0.55, 1); }
      if (inp.swimP) { const r = this.ratio, g = this.judge(r); this.t = 0; this.kickT = 0; return this.commit(g, 1, 'arms', 0.45, r); }
      if (inp.altP) { this.rhythm *= 0.7; const r = this.ratio; this.t = Math.max(this.t, 0); return this.commit('Early', 0, 'kick', 0.3, r); }
    }
    return null;
  }
  get efficiency() { const c = this.counts, n = c.Perfect + c.Good + c.Early + c.Late + c.Failed; return n ? (c.Perfect + c.Good * 0.84 + c.Late * 0.45 + c.Early * 0.2) / n : 1; }
}
