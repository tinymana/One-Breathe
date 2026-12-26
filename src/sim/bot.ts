import { Rng } from '../core/rng';
import { DiveSim, POOL } from './DiveSim';
import { noInput, type SimInput } from './types';
/** Plays the same inputs a person would, with human-sized timing error. Used for tests, balancing and the rival dives you can watch. */
export class Bot {
  private r: Rng; private aim: Record<string, number> = {}; private pend = 0; private brass = 0; private hold = false; private actCd = 0; private calmPlan = -1;
  constructor(seed: number, public skill = 0.8, public quit = false) { this.r = new Rng(seed ^ 0xb07); }
  /** timing error in the units of the ring */
  private err(k: string, sd: number) { return (this.aim[k] ??= this.r.gauss() * sd * (1.35 - this.skill)); }
  private clr(k: string) { delete this.aim[k]; }
  input(s: DiveSim, dt: number): SimInput {
    const i = noInput(), sd = 0.115; this.actCd -= dt; const kind = s.d.kind;
    if (s.phase === 'breathe') { const b = s.breathing, n = b.errs.length; const k = `b${b.i}`; if (b.i < b.times.length && b.t >= b.times[b.i] + Math.min(0, this.err(k, 0.16)) - 0.01 && b.errs[b.i] === undefined && !(this as any)[k]) { (this as any)[k] = 1; i.swimP = true; } void n; return i; }
    if (s.phase === 'entry') { if (s.entryMark >= 1 + this.err('e' + s.entryStep, 0.1)) i.swimP = true; return i; }
    if (s.phase === 'protocol') { const p = s.proto!; const k = `p${p.i}_${p.errors}`; if (p.cur && p.ratio >= 1 + this.err(k, 0.13)) { if (p.cur.key === 'swim') i.swimP = true; else if (p.cur.key === 'act') i.actP = true; else i.eqP = true; } return i; }
    if (!s.underwater || s.phase === 'blackout') return i;
    const up = s.phase === 'ascent';
    if (s.d.axis === 'still') {
      i.moveX = Math.max(-1, Math.min(1, -(s.fx * 2.6 + s.fvx * 1.6))) * (0.5 + this.skill * 0.5); i.moveY = Math.max(-1, Math.min(1, s.fy * 2.6 + s.fvy * 1.6)) * (0.5 + this.skill * 0.5);
      if (s.wave >= 0) { if (s.wave >= 1 + this.err('w' + s.waves, 0.12)) i.calmP = true; }
      if (s.body.reserve < 15 || (s.turned && s.fict > s.cfg.target + 4)) i.returnP = true; return i;
    }
    // steer for the lane
    const g = 0.6 + this.skill * 0.6; const wz = s.d.axis === 'distance' ? s.depth - 1.25 : s.z - 0.75;
    i.moveX = Math.max(-1, Math.min(1, -(s.x * 0.8 * (s.d.axis === 'distance' ? s.dir : 1) + s.tiltX * 3) * g)); i.moveY = Math.max(-0.5, Math.min(1, (wz * 0.8 + s.tiltZ * 3) * g));
    if (!up && s.d.axis === 'depth' && s.eq.p >= s.eq.centre + this.err('q', 0.075) && s.eq.cooldown <= 0 && !s.eq.blocked) { i.eqP = true; this.clr('q'); }
    if (s.eq.blocked && !up) { i.act = true; return i; }
    if (s.body.contract > 0.3 && s.body.calmCd <= 0 && this.r.chance(this.skill * dt * 7)) i.calmP = true;
    if (kind === 'sled') {
      if (!up) { const left = s.cfg.target - s.depth; if (s.v > 2.55 || (left < 9 && s.v > Math.max(0.9, left * 0.28))) this.hold = true; else if (s.v < 2.1 && left > 9) this.hold = false; else if (left < 9) this.hold = s.v > Math.max(0.9, left * 0.28); i.swim = this.hold; if (s.phase === 'plate' && s.depth > s.cfg.target - 0.7) i.act = s.bag < 0.88 + this.err('bag', 0.12); }
      else i.swim = s.depth < 16 && -s.v > 1.4; return i;
    }
    if (s.phase === 'plate' && !s.floaty) { const left = s.cfg.target - s.depth; if (left > 0.05 && s.v > 0.55 + left * 0.22) i.act = true; else if (s.depth > s.cfg.target - 0.8 && this.actCd <= 0 && Math.abs(s.reach - 0.5 + this.err('t' + s.tagTry, 0.05)) < 0.03) { i.actP = i.act = true; this.actCd = 0.7; } return i; }
    if (s.phase === 'turn') { if (!s.turned && s.turnMark >= 1 + this.err('turn', 0.12)) i.actP = true; return i; }
    if (s.d.axis === 'distance') {
      const left = (s.lap + 1) * POOL - s.dist; if (left / Math.max(s.v, 0.3) < 0.14 + this.err('l' + s.lap, 0.12) + 0.05 && this.actCd <= 0) { i.actP = true; this.actCd = 2; }
      if (s.body.reserve < 17 || (s.turned && s.dist > s.cfg.target + 1)) { i.returnP = true; return i; }
    }
    const coast = !up && s.d.axis === 'depth' && s.buoyancy(s.depth) < -0.22; const glide = up && s.depth < 6 && kind !== 'brass';
    if (coast || glide) { if (s.stroke.loading) i.swim = true; if (!(s.stroke.loading)) return i; }
    const st = s.stroke, ideal = 1 + this.err('s', sd * 0.8);
    if (kind === 'brass') { if (st.kickT >= 0) { if (st.kickRatio >= 1 + this.err('k', 0.13)) { i.altP = true; this.clr('k'); this.clr('s'); } } else if (st.ratio >= ideal) i.swimP = true; return i; }
    if (kind === 'wave') { if (st.loading) { i.swim = true; if (st.ratio >= ideal) { i.swim = false; i.swimR = true; this.clr('s'); } } else if (st.ratio > 0.5) { i.swim = i.swimP = true; } return i; }
    if (st.ratio >= ideal) { this.clr('s'); if (kind === 'pull') { if (st.side === 1) i.swimP = true; else i.altP = true; } else i.swimP = true; }
    return i;
  }
}
export function playBot(s: DiveSim, skill: number, seed = 1, maxT = 900) { const b = new Bot(seed, skill); while (s.phase !== 'done' && s.t < maxT) s.step(b.input(s, 1 / 60)); return s.result; }
