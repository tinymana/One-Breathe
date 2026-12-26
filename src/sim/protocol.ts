import type { SimInput } from './types';
export type ProtoKey = 'swim' | 'act' | 'eq' | 'calm';
export interface ProtoStep { key: ProtoKey; label: string; done: string }
/** Fictional surface sequence: a short string of timed prompts. */
export class SurfaceProtocol {
  i = 0; t = 0; total = 0; errors = 0; done = false; timeout = false; flash = 0; ok = true; steps: ProtoStep[]; q = 0;
  constructor(hasTag: boolean, public win: number, public dur: number, public limit = 15) {
    this.steps = [{ key: 'swim', label: 'RECOVER', done: 'Recovering' }, { key: 'swim', label: 'RECOVER', done: 'Recovering' }, { key: 'act', label: 'MASK OFF', done: 'Mask clear' }, { key: 'eq', label: 'SIGNAL OK', done: 'Signal given' }];
    if (hasTag) this.steps.push({ key: 'act', label: 'SHOW TAG', done: 'Tag shown' });
  }
  get cur() { return this.steps[this.i]; }
  /** ring closes from 0 to 1 at the ideal moment */
  get ratio() { return this.t / this.dur; }
  step(dt: number, inp: SimInput): boolean | null {
    if (this.done) return null;
    this.t += dt; this.total += dt; this.flash = Math.max(0, this.flash - dt * 2.5);
    if (this.total > this.limit) { this.timeout = true; this.done = true; return false; }
    const pressed: ProtoKey | null = inp.swimP ? 'swim' : inp.actP ? 'act' : inp.eqP ? 'eq' : inp.calmP ? 'calm' : null;
    const e = this.ratio - 1;
    if (this.ratio > 1 + this.win * 2.2 + 0.25) { this.fail(); return false; }
    if (!pressed) return null;
    if (this.ratio < 0.28) return null; // absorbs a double tap from the previous step
    if (pressed === this.cur.key && Math.abs(e) <= this.win) { this.q += 1 - Math.abs(e) / this.win * 0.5; this.i++; this.t = 0; this.flash = 1; this.ok = true; if (this.i >= this.steps.length) this.done = true; return true; }
    this.fail(); return false;
  }
  private fail() { this.errors++; this.t = 0; this.flash = 1; this.ok = false; }
  get score() { return Math.max(0, this.q / this.steps.length - this.errors * 0.12); }
}
