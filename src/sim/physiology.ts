import { clamp, damp, smooth } from '../core/math';
import { Rng } from '../core/rng';
import type { Attrs } from './types';
export interface PhysioCtx { depth: number; harsh: number; press: number; gloom: number; still: boolean; surface: boolean; comfort: number }
/**
 * Interlinked fictional body model. Nothing here is a medical or training quantity:
 * reserves are abstract units and every curve was tuned for play.
 */
export class Physiology {
  cap: number; o2: number; co2 = 8; hr = 72; exertion = 0.05; pressStress = 0; composure: number; fatigue: number; lungComp = 0; coordination = 1; conscious = 100; muscle = 1; anxiety = 0;
  contractT = 3; contract = 0; contractions = 0; absorbed = 0; calmT = 0; calmCd = 0; compSum = 0; compN = 0; warm = 1;
  private r: Rng;
  constructor(public a: Attrs, prep: number, fatigue: number, seed: number, public scale = 1) {
    this.r = new Rng(seed ^ 0x77aa);
    this.cap = 50 + 0.66 * a.breath; this.o2 = this.cap * (0.84 + 0.16 * prep);
    this.fatigue = fatigue * 0.35; this.composure = clamp(52 + a.mental * 0.22 + a.conf * 0.12 + prep * 22 - fatigue * 0.12, 20, 100); this.anxiety = 1 - prep;
  }
  setPrep(prep: number) { this.o2 = this.cap * (0.84 + 0.16 * prep); this.composure = clamp(this.composure - 22 * 0.5 + prep * 22, 20, 100); this.anxiety = 1 - prep; this.hr = 86 - prep * 24; this.co2 = 14 - prep * 8; }
  get reserve() { return clamp(this.o2 / this.cap) * 100; }
  get low() { return smooth(34, 6, this.reserve); }
  get panic() { return smooth(38, 5, this.composure); }
  /** relative burn per second at this moment */
  get burn() { return 0.56 * this.scale * Math.pow(this.hr / 64, 0.85) * (1 + 1.45 * this.exertion) * (1 + this.panic * 0.55) * (1 + this.pressStress * 0.0045) / (0.70 + 0.0062 * this.a.o2eff); }
  addWork(cost: number) {
    const e = (cost * 0.088) / (0.86 + 0.28 * this.a.swim / 100) / Math.max(0.5, this.muscle);
    this.exertion = clamp(this.exertion + e, 0, 1.25); this.fatigue = clamp(this.fatigue + cost * (0.34 - 0.0022 * this.a.endur), 0, 100);
  }
  shake(c: number) { this.composure = clamp(this.composure - c * (1.25 - this.a.mental * 0.006), 0, 100); }
  calm(): { ok: boolean; absorbed: boolean } {
    if (this.calmCd > 0) return { ok: false, absorbed: false };
    this.calmCd = 5.2 - this.a.mental * 0.014; this.calmT = 1; const hit = this.contract > 0.25;
    if (hit) { this.absorbed++; this.contract *= 0.25; this.composure = clamp(this.composure + 3, 0, 100); }
    this.composure = clamp(this.composure + 3 + this.a.mental * 0.04, 0, 100); this.exertion *= 0.86; return { ok: true, absorbed: hit };
  }
  step(dt: number, c: PhysioCtx): number {
    const a = this.a; let fired = 0;
    this.calmT = Math.max(0, this.calmT - dt); this.calmCd = Math.max(0, this.calmCd - dt);
    this.exertion *= Math.exp(-dt / (c.still ? 4.2 : 5.2)); this.anxiety *= Math.exp(-dt / 30);
    this.lungComp = 1 - 1 / (1 + c.depth / 10);
    const hrT = 63 + 60 * this.exertion + 34 * (1 - this.composure / 100) + 14 * this.anxiety - 15 * smooth(4, 45, c.depth) * (0.6 + a.pressure * 0.004) + 6 * c.press * 0.01;
    this.hr += (hrT - this.hr) * damp(0.28, dt);
    if (c.surface) { this.o2 = Math.min(this.cap, this.o2 + dt * (3 + a.recovery * 0.05)); this.co2 = Math.max(0, this.co2 - dt * 7); this.conscious = clamp(this.conscious + dt * (this.reserve < 12 ? 1 : 5 + a.recovery * 0.06), 0, 100); }
    else {
      this.o2 = Math.max(0, this.o2 - this.burn * dt);
      this.co2 = clamp(this.co2 + dt * this.scale * (0.66 + 1.0 * this.exertion) * 78 / this.cap / (0.82 + a.o2eff * 0.003), 0, 100);
      const res = this.reserve;
      if (res < 17) this.conscious -= dt * c.harsh * ((17 - res) * 0.36 + (res < 1 ? 14 : 0)) * (1.2 - a.endur * 0.003); else this.conscious = Math.min(100, this.conscious + dt * 2.5);
      this.conscious = clamp(this.conscious, 0, 100);
    }
    // depth beyond the athlete's adaptation is uncomfortable
    const comfort = 12 + 1.28 * a.pressure; const over = Math.max(0, c.depth - comfort);
    this.pressStress = clamp(this.pressStress + dt * (over * 0.05 * c.harsh + Math.max(0, c.press - 0.95) * 22 * c.harsh - 2.2), 0, 100);
    this.composure = clamp(this.composure + dt * (-Math.max(0, this.co2 - 46) * 0.021 * c.harsh - this.pressStress * 0.018 * c.harsh - c.gloom * 0.35 * smooth(15, 60, c.depth) + (c.still ? 0.42 : 0.08) * (0.35 + a.mental * 0.009) - 0.34 * smooth(8, 70, c.depth) * c.harsh + c.comfort * 0.12), 0, 100);
    this.compSum += this.composure * dt; this.compN += dt;
    // involuntary contractions once CO2 passes a personal threshold
    this.contract = Math.max(0, this.contract - dt * 1.5);
    const thr = 44 + a.mental * 0.2 + a.flex * 0.08;
    if (this.co2 > thr && !c.surface) { this.contractT -= dt; if (this.contractT <= 0) { const x = clamp((this.co2 - thr) / 40); this.contractT = 6.5 - 3.9 * x + this.r.range(-0.6, 0.6); this.contract = 0.55 + 0.45 * x; this.contractions++; this.shake(3 + 5 * x); fired = this.contract; } }
    this.muscle = clamp(1 - this.fatigue * 0.0042 - this.low * 0.22, 0.4, 1);
    this.coordination = clamp((1 - 0.3 * this.fatigue / 100 - 0.42 * this.low - 0.28 * (1 - this.composure / 100) - 0.25 * (1 - this.conscious / 100)) * (0.84 + a.coord * 0.0018), 0.2, 1);
    return fired;
  }
  get avgComposure() { return this.compN ? this.compSum / this.compN : this.composure; }
}
