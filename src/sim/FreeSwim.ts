import { clamp, damp, smooth } from '../core/math';
import { Equalizer } from './equalization';
import { DISCIPLINES } from './disciplines';
import { Physiology } from './physiology';
import { StrokeSystem } from './stroke';
import type { Attrs, GearStats, SimInput } from './types';
export interface FreeCfg { attrs: Attrs; gear: GearStats; relaxed: boolean; seed: number; window: number; pool: boolean; half: number; floor: number; start: [number, number, number]; field: ((x: number, y: number, z: number) => number) | null; normal: ((x: number, y: number, z: number) => [number, number, number]) | null; autoSwim: boolean; autoEq: boolean; current: number }
/** Unscripted 3D swimming with the same strokes, drag, buoyancy and body model as a competition dive. */
export class FreeSwim {
  p: [number, number, number]; v: [number, number, number] = [0, 0, 0]; body: Physiology; stroke = new StrokeSystem(DISCIPLINES.CWTB); eq: Equalizer; t = 0; blackout = false; surfaced = true; private thrust = 0; private tT = 9; hr = 70; msgs: string[] = []; deepest = 0; under = 0; dir: [number, number, number] = [0, 0, -1];
  constructor(public c: FreeCfg) { this.p = [...c.start]; this.body = new Physiology(c.attrs, 0.8, 0, c.seed, 0.62); this.eq = new Equalizer(c.seed); }
  get depth() { return Math.max(0, -this.p[1]); }
  step(inp: SimInput, dt: number, fwd: [number, number, number], right: [number, number, number]) {
    const c = this.c, b = this.body; this.t += dt; const mx = inp.moveX, my = inp.moveY; let d: [number, number, number] = [fwd[0] * (my || (mx ? 0 : 1)) + right[0] * mx, fwd[1] * (my || (mx ? 0 : 1)), fwd[2] * (my || (mx ? 0 : 1)) + right[2] * mx]; const L = Math.hypot(...d) || 1; d = [d[0] / L, d[1] / L, d[2] / L];
    const moving = Math.abs(mx) + Math.abs(my) > 0.2; const h = this.stroke.update(dt, inp, c.window * (0.7 + 0.3 * b.coordination), c.autoSwim && moving, true); if (h) { this.thrust = 1.25 * h.thrust * b.muscle * (0.85 + c.attrs.fin * 0.0025) * c.gear.eff; this.tT = 0; this.dir = d; if (!c.relaxed) b.addWork(h.cost * 0.8); }
    this.tT += dt; let ax = 0, ay = 0, az = 0; if (this.tT < 0.42) { const f = (this.thrust / 0.42) * 1.571 * Math.sin((this.tT / 0.42) * Math.PI); ax += this.dir[0] * f; ay += this.dir[1] * f; az += this.dir[2] * f; } if (moving) { ax += d[0] * 0.42; ay += d[1] * 0.42; az += d[2] * 0.42; if (!c.relaxed) b.exertion = clamp(b.exertion + dt * 0.02); }
    const dep = this.depth; const buoy = c.pool ? 0.04 : (0.62 / (1 + dep / 9) - 0.24) * (c.relaxed ? 0.35 : 0.8); ay += dep > 0.15 ? buoy : 0; const sp = Math.hypot(...this.v), k = 0.55 * c.gear.drag; ax -= this.v[0] * (k * sp + 0.12); ay -= this.v[1] * (k * sp + 0.16); az -= this.v[2] * (k * sp + 0.12); ax += c.current * 0.06 * smooth(1, 6, dep);
    this.v[0] += ax * dt; this.v[1] += ay * dt; this.v[2] += az * dt; const y0 = this.p[1]; for (let i = 0; i < 3; i++) this.p[i] += this.v[i] * dt;
    if (c.pool) { const lim = [24.4, 0, 9.4]; for (const i of [0, 2]) if (Math.abs(this.p[i]) > lim[i]) { this.p[i] = Math.sign(this.p[i]) * lim[i]; this.v[i] *= -0.1; } if (this.p[1] < -2.65) { this.p[1] = -2.65; this.v[1] = Math.max(0, this.v[1]); } }
    else { const R = c.half - 7, r = Math.hypot(this.p[0], this.p[2]); if (r > R) { const s = (r - R) * 1.6 * dt; this.v[0] -= (this.p[0] / r) * s * 3; this.v[2] -= (this.p[2] / r) * s * 3; if (this.t % 6 < dt) this.msgs.push('The current turns you back toward the reef'); } if (c.field && c.normal) { const e = c.field(this.p[0], this.p[1], this.p[2]) + 0.55; if (e > 0) { const n = c.normal(this.p[0], this.p[1], this.p[2]); for (let i = 0; i < 3; i++) this.p[i] += n[i] * Math.min(e, 0.35); const vn = this.v[0] * n[0] + this.v[1] * n[1] + this.v[2] * n[2]; if (vn < 0) for (let i = 0; i < 3; i++) this.v[i] -= n[i] * vn * 1.05; } } if (this.p[1] < c.floor) { this.p[1] = c.floor; this.v[1] = Math.max(0, this.v[1]); } }
    if (this.p[1] > 0.2) { this.p[1] = 0.2; this.v[1] = Math.min(0, this.v[1]); } const top = this.p[1] > -0.25; if (top && !this.surfaced) this.msgs.push('surface'); this.surfaced = top; this.under = top ? 0 : this.under + dt; this.deepest = Math.max(this.deepest, this.depth);
    if (!c.relaxed) {
      const dd = y0 - this.p[1]; this.eq.update(dt, dd * 0.8, dep, c.window * 1.25 * (0.75 + c.attrs.eq * 0.004)); if (top) this.eq.p = Math.max(0, this.eq.p - dt); if (c.autoEq && this.eq.p > this.eq.centre && this.eq.cooldown <= 0) inp = { ...inp, eqP: true }; if (inp.eqP) { const g = this.eq.press(true); this.msgs.push('eq:' + g); if (g === 'Perfect' || g === 'Good') b.pressStress *= 0.7; else b.shake(2); } if (this.eq.blocked) { if (this.v[1] < 0) this.v[1] *= 1 - dt * 5; }
      if (inp.calmP) b.calm(); b.step(dt, { depth: dep, harsh: 0.7, press: this.eq.p, gloom: 0, still: this.stroke.t > 2, surface: top, comfort: c.gear.comfort }); if (top) { b.o2 = Math.min(b.cap, b.o2 + dt * 12); b.composure = Math.min(100, b.composure + dt * 6); b.fatigue = Math.max(0, b.fatigue - dt * 4); } if (b.conscious <= 0) this.blackout = true;
    } else { b.hr += (64 + b.exertion * 30 - b.hr) * damp(0.4, dt); b.o2 = b.cap; b.exertion *= 1 - dt * 0.3; if (h) b.exertion = clamp(b.exertion + 0.1, 0, 0.7); }
  }
}
