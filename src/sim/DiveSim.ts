import { clamp, damp, smooth } from '../core/math';
import { Rng } from '../core/rng';
import { BreathingGame } from './breathing';
import { DISCIPLINES, type Discipline } from './disciplines';
import { Equalizer } from './equalization';
import { Physiology } from './physiology';
import { SurfaceProtocol } from './protocol';
import { StrokeSystem } from './stroke';
import { DIFFICULTY, noInput, type Card, type DiveConfig, type DiveResult, type Feedback, type Marked, type Outcome, type Phase, type Sample, type SimEvent, type SimInput } from './types';

export const POOL = 50; export const STATIC_RATE = 5; export const DT = 1 / 60;
/** Global energy calibration per discipline, tuned with the bots in tests/balance. */
const SCALE: Record<string, number> = { CWTB: 1, CWT: 1, FIM: 1, CNF: 1, DYN: 0.62, STA: 1.4, NLT: 1.16 };
export const setScale = (k: string, v: number) => { SCALE[k] = v; };

export class DiveSim {
  readonly d: Discipline; phase: Phase = 'breathe'; t = 0; phaseT = 0; events: SimEvent[] = [];
  breathing: BreathingGame; eq: Equalizer; stroke: StrokeSystem; body: Physiology; proto: SurfaceProtocol | null = null;
  /** depth, vertical speed (down positive), lateral offset from the rope and body tilt */
  depth = 0; v = 0; x = 0; z = 0.75; tiltX = 0; tiltZ = 0; maxDepth = 0; diveT = 0;
  heading = 1; // +1 head-down, -1 head-up; eases during turns
  entryT = 0; entryStep = 0; entryQ: number[] = []; prep = 0.5; entryScore = 0; turnQ = 0; turnT = 0; turned = false; forced = '';
  tag = false; tagTry = 0; tagCd = 0; tagPhase = 0; gripping = false; freefall = false; ffSeen = false; bumped = false;
  // horizontal
  dist = 0; dir = 1; lap = 0; wallMin = 99; wallHit = false;
  // static
  fx = 0; fy = 0; fvx = 0; fvy = 0; fict = 0; waveT = 7; wave = -1; waveHits = 0; waves = 0;
  // sled
  heat = 0; bag = 0; filling = false; overspeed = 0; bagQ = 0;
  thrustT = 9; thrustDur = 0.4; thrust = 0; ropeHits = 0; ropePulls = 0; penalties: { why: string; pts: number }[] = [];
  samples: Sample[] = []; marks: Marked[] = []; result: DiveResult | null = null; wasted = 0; safetyStage = 0; private sampleT = 0; private r: Rng; private n1 = 0; private n2 = 0; private alarms = new Set<number>(); private autoEqN = 0;
  /** drill hooks */ sledCap = 0; noStrokes = false; lineErr = 0; lineN = 0;
  windowScale = 1; ropeR = 0.75; surfReserve = -1;
  constructor(public cfg: DiveConfig) {
    this.d = DISCIPLINES[cfg.discipline]; this.r = new Rng(cfg.seed);
    const df = DIFFICULTY[cfg.difficulty];
    this.breathing = new BreathingGame(cfg.seed, 0.42 * df.window * cfg.assists.timing);
    this.eq = new Equalizer(cfg.seed); this.stroke = new StrokeSystem(this.d);
    this.body = new Physiology(cfg.attrs, 0.5, cfg.fatigue, cfg.seed, SCALE[cfg.discipline]);
    this.n1 = this.r.range(0, 9); this.n2 = this.r.range(0, 9);
    if (cfg.quickStart) { this.prep = 0.7; this.body.setPrep(0.7); this.entryScore = 0.8; this.begin(); }
  }
  private emit(e: SimEvent) { this.events.push(e); }
  drain() { const e = this.events; this.events = []; return e; }
  private go(p: Phase) { this.phase = p; this.phaseT = 0; this.emit({ t: 'phase', phase: p }); }
  mark(k: string) { this.marks.push({ t: this.diveT, depth: this.pos, k }); }
  get diff() { return DIFFICULTY[this.cfg.difficulty]; }
  /** progress coordinate shown to the player */
  get pos() { return this.d.axis === 'depth' ? this.depth : this.d.axis === 'distance' ? this.dist : this.fict; }
  get underwater() { return this.phase !== 'breathe' && this.phase !== 'entry' && this.phase !== 'protocol' && this.phase !== 'done'; }
  get rope() { return Math.hypot(this.x, this.z); }
  /** rough share of reserve needed to get home from here at a calm pace; shown only on the casual HUD */
  get returnNeed() { if (this.d.axis !== 'depth') return 0; const sp = this.d.kind === 'sled' ? 2.2 : 1.45; return clamp(((this.depth / sp + (this.turned ? 0 : 2.5)) * 0.62 * this.body.scale / (0.7 + 0.0062 * this.cfg.attrs.o2eff)) / this.body.cap) * 100 + (this.depth > 1 ? 8 : 0); }

  step(inp: SimInput, dt = DT) {
    if (this.phase === 'done') return;
    this.t += dt; this.phaseT += dt;
    const c = this.cfg, skill = (a: number) => 0.8 + a * 0.004;
    this.windowScale = this.diff.window * c.assists.timing * (0.62 + 0.38 * this.body.coordination);
    if (this.phase === 'breathe') {
      const g = this.breathing.step(dt, inp.swimP); if (g) this.emit({ t: 'beat', grade: g, err: 0 });
      this.body.hr += (84 - this.breathing.score().prep * 26 - this.body.hr) * damp(0.4, dt);
      if (this.breathing.done) { this.prep = this.breathing.score().prep; this.body.setPrep(this.prep); this.go('entry'); }
      return;
    }
    if (this.phase === 'entry') return this.entry(dt, inp);
    if (this.phase === 'protocol') return this.protocol(dt, inp);
    if (this.phase === 'blackout') {
      this.depth = Math.max(0, this.depth - dt * Math.max(1.6, this.depth / 5)); this.v = -2; this.heading = -1; this.diveT += dt; this.sample(dt);
      if (this.phaseT > 5.5) { this.depth = 0; this.finish('red', 'safety', ['Safety team intervened']); } return;
    }
    this.diveT += dt;
    if (this.d.axis === 'still') this.still(dt, inp); else if (this.d.axis === 'distance') this.pool(dt, inp, skill); else this.vertical(dt, inp, skill);
    this.sample(dt);
    if (this.body.conscious <= 0 && this.underwater) { this.mark('blackout'); this.go('blackout'); }
  }
  private sample(dt: number) {
    this.sampleT -= dt; if (this.sampleT > 0) return; this.sampleT = 0.25; const b = this.body;
    this.samples.push({ t: this.diveT, depth: this.pos, v: this.d.axis === 'depth' ? this.v : Math.abs(this.v), hr: b.hr, o2: b.reserve, co2: b.co2, press: b.pressStress, comp: b.composure });
  }
  // --- entry: two closing marks, the bend and the leg lift
  entrySpeed = 1.05;
  get entryMark() { return clamp(this.entryT * this.entrySpeed, 0, 1.4); }
  private entry(dt: number, inp: SimInput) {
    if (this.phaseT < 0.7) return; this.entryT += dt;
    const w = 0.17 * this.windowScale, e = this.entryMark - 1;
    let q = -1; if (inp.swimP && this.entryT > 0.2) q = clamp(1 - Math.abs(e) / (w * 2.4)); else if (e > 0.38) q = 0;
    if (q < 0) return;
    this.entryQ.push(q); this.emit({ t: 'entry', q, step: this.entryStep }); this.entryT = 0; this.entryStep++;
    if (this.entryStep >= 2) { this.entryScore = (this.entryQ[0] + this.entryQ[1]) / 2; this.begin(); }
  }
  private begin() {
    const q = this.entryScore; this.v = 0.5 + q * 1.25; this.depth = 0.3; this.dist = 0.6;
    this.tiltX = this.r.range(-1, 1) * (1 - q) * 0.42; this.tiltZ = this.r.range(-1, 1) * (1 - q) * 0.3; this.body.exertion += (1 - q) * 0.5; this.body.o2 -= (1 - q) * 3;
    if (this.d.axis === 'distance') this.depth = 0.6; if (this.d.axis === 'still') this.depth = 0.15;
    this.stroke.t = this.stroke.period * 0.35; this.go('descent');
  }
  private physio(dt: number, still: boolean) {
    const b = this.body, c = this.cfg;
    const fired = b.step(dt, { depth: this.d.axis === 'depth' ? this.depth : 1, harsh: this.diff.harsh, press: this.eq.p, gloom: c.gloom, still, surface: false, comfort: c.gear.comfort });
    if (fired) { this.emit({ t: 'contraction', power: fired }); this.mark('contraction'); this.tiltX += this.r.range(-1, 1) * fired * 0.09; this.stroke.t -= fired * 0.08 * this.stroke.period; }
  }
  private calm(inp: SimInput) { if (!inp.calmP) return; const r = this.body.calm(); this.emit({ t: 'calm', ...r }); if (r.ok) this.mark(r.absorbed ? 'absorb' : 'calm'); }
  private strokes(dt: number, inp: SimInput, allow: boolean, skillA: number) {
    const c = this.cfg, b = this.body;
    const h = this.stroke.update(dt, inp, this.windowScale * (0.86 + skillA * 0.0024 + c.gear.handling * 0.03), c.assists.autoSwim, allow && b.calmT <= 0.1);
    if (h) {
      const amp = this.d.impulse * h.thrust * b.muscle * (0.84 + 0.0026 * skillA) * c.gear.eff;
      this.thrust = (this.thrustT < this.thrustDur ? this.thrust * (1 - this.thrustT / this.thrustDur) : 0) + amp; this.thrustT = 0; this.thrustDur = Math.min(0.55, this.stroke.period * 0.5);
      const waste = this.freefall && !this.turned ? 1.5 : 1; if (waste > 1) this.wasted++;
      b.addWork(this.d.cost * h.cost * waste); if (h.grade === 'Early' || h.grade === 'Failed') b.shake(0.8);
      this.emit({ t: 'stroke', grade: h.grade, side: h.side, q: h.thrust }); this.mark('stroke');
      const off = h.grade === 'Perfect' ? 0.005 : h.grade === 'Good' ? 0.015 : 0.06; this.tiltX += (this.d.kind === 'alt' || this.d.kind === 'pull' ? h.side : this.r.range(-1, 1)) * off; this.tiltZ += this.r.range(-1, 1) * off * 0.7;
    }
    this.thrustT += dt; if (this.thrustT < this.thrustDur) { const k = this.thrustT / this.thrustDur; return (this.thrust / this.thrustDur) * 1.571 * Math.sin(k * Math.PI); } return 0;
  }
  buoyancy(d: number) { const b = 0.82 + this.cfg.attrs.breath * 0.0026; return 1.3 * b / (1 + d / 8) + 0.26 / (1 + d / 18) - 0.70 + this.cfg.gear.buoy * 0.1; }

  private vertical(dt: number, inp: SimInput, skill: (a: number) => number) {
    const c = this.cfg, a = c.attrs, b = this.body, sled = this.d.kind === 'sled'; const target = c.target;
    const up = this.phase === 'ascent'; this.calm(inp);
    // --- alignment and drift
    const assist = this.diff.assist + (this.d.kind === 'pull' ? 0.8 : 0) + (sled ? 1.5 : 0);
    this.n1 += dt * 0.55; this.n2 += dt * 0.47;
    const wob = (0.10 + 0.25 * (1 - b.coordination)) * (1.25 - a.stream * 0.006), inst = 0.22 * (1.2 - a.stream * 0.006);
    const cx = clamp(inp.moveX, -1, 1), cz = clamp(-inp.moveY, -1, 1);
    this.tiltX += dt * (cx * 1.15 + Math.sin(this.n1 * 1.9) * wob + this.tiltX * inst - this.tiltX * assist * 1.6 - this.x * assist * 0.35);
    this.tiltZ += dt * (cz * 1.15 + Math.sin(this.n2 * 1.6 + 1) * wob + this.tiltZ * inst - this.tiltZ * assist * 1.6 - (this.z - 0.75) * assist * 0.35);
    if (!cx) this.tiltX *= 1 - dt * 0.35; if (!cz) this.tiltZ *= 1 - dt * 0.35;
    this.tiltX = clamp(this.tiltX, -0.7, 0.7); this.tiltZ = clamp(this.tiltZ, -0.7, 0.7);
    const sp = Math.abs(this.v), tilt = Math.hypot(this.tiltX, this.tiltZ), sin2 = Math.sin(Math.min(tilt, 1.5)) ** 2;
    this.x += dt * (Math.sin(this.tiltX) * sp * 0.9 + c.current * 0.3 * smooth(0, 6, this.depth) * (1 - smooth(20, 70, this.depth) * 0.6));
    this.z += dt * Math.sin(this.tiltZ) * sp * 0.9;
    this.ropeR = this.rope; this.lineN += dt; this.lineErr += dt * Math.min(1, Math.abs(this.ropeR - 0.75) * 0.9);
    if (this.ropeR > 2.4) { const k = 1 - 2.4 / this.ropeR; this.x -= this.x * k; this.z -= this.z * k; this.v *= 1 - dt * 1.4; b.shake(dt * 4); if (this.ropeHits++ % 60 === 0) { this.emit({ t: 'rope' }); this.mark('rope'); } }
    else if (this.ropeR < 0.28) { const k = 0.28 / Math.max(this.ropeR, 0.02); this.x *= k; this.z = this.z * k || 0.28; if (this.d.kind !== 'pull') this.v *= 1 - dt * 0.8; }
    const nearPlate = this.depth > target - 5;

    if (this.phase === 'turn') { this.turning(dt, inp); this.physio(dt, true); return; }
    // --- forces (v is positive downwards)
    const buoy = this.buoyancy(this.depth), k = this.d.drag * (1 + 3.2 * sin2) * c.gear.drag * (1.14 - a.stream * 0.0024);
    let acc = -buoy - k * this.v * sp; this.gripping = false;
    if (sled) acc = this.sled(dt, inp, up, target);
    else {
      const allow = (!this.eq.blocked || up) && !this.noStrokes; const f = this.strokes(dt, inp, allow && (this.phase !== 'plate' || buoy > -0.12) || up, this.d.kind === 'alt' || this.d.kind === 'wave' ? a.fin : a.swim) * Math.cos(tilt);
      acc += up ? -f : f;
      if (!up && (inp.act || cz > 0.6) && this.ropeR < 1.9 && (nearPlate || this.eq.blocked || this.eq.p > 1)) { this.gripping = true; acc -= clamp(this.v * 6, 0, 2.6) + (this.v > 0.05 ? 0.4 : 0); b.exertion += dt * 0.05; if (this.v < 0.05 && !nearPlate) acc = -this.v * 4; }
    }
    this.v += acc * dt; if (!up && this.phase === 'plate' && this.v < 0 && !sled) this.v = this.depth > target - 0.55 ? 0 : Math.max(this.v, -0.15);
    const d0 = this.depth; this.depth += this.v * dt;
    if (!up && this.depth < 0.25) { this.depth = 0.25; this.v = Math.max(0, this.v); }
    this.maxDepth = Math.max(this.maxDepth, this.depth);
    // --- freefall: sinking under own weight with quiet legs
    const ff = !up && !sled && buoy < -0.08 && this.stroke.t > Math.max(1.5, this.stroke.period * 1.3) && this.v > 0.4;
    if (ff !== this.freefall) { this.freefall = ff; this.emit({ t: 'freefall', on: ff }); if (ff) { this.mark('freefall'); this.ffSeen = true; } }
    // --- equalization
    if (!up) {
      this.eq.update(dt, this.depth - d0, this.depth, this.diff.window * c.assists.timing * (0.72 + a.eq * 0.0044) * (0.66 + 0.34 * b.coordination));
      if (c.assists.autoEq && this.eq.p >= this.eq.centre + 0.03 && this.eq.cooldown <= 0 && !this.eq.blocked) inp = { ...inp, eqP: true };
      if (inp.eqP) {
        const steady = b.contract < 0.72 && b.composure > 9 && tilt < 0.62; const g = this.eq.press(steady || c.assists.autoEq); this.emit({ t: 'eq', grade: g, p: this.eq.p }); this.mark('eq:' + g);
        if (g === 'Perfect') { b.pressStress *= 0.55; b.composure = Math.min(100, b.composure + 1.1); } else if (g === 'Good') b.pressStress *= 0.75;
        else { const w = g === 'Early' ? 1 : g === 'Late' ? 3 : 4.5; b.shake(w * this.diff.harsh); b.pressStress += w * 1.7; b.exertion += 0.02 * w; if (g !== 'Early') this.v *= 0.86; }
      }
      if (this.eq.blocked && !this.gripping) this.v *= 1 - dt * 0.9;
      if (this.eq.p > 1) b.shake(dt * 3 * this.diff.harsh);
      if (this.eq.fails >= this.diff.failsAllowed && !this.forced) { this.forced = 'Equalization failed'; this.emit({ t: 'forced', why: this.forced }); this.mark('forced'); this.startTurn(0.35); return; }
    } else this.eq.update(dt, this.depth - d0, this.depth, 1);
    const still = this.stroke.t > this.stroke.period * 1.25 || sled; this.physio(dt, still);
    // --- depth alarms
    for (const m of [target * 0.5, target - 10]) if (!up && m > 6 && this.depth > m && !this.alarms.has(m)) { this.alarms.add(m); this.emit({ t: 'alarm', depth: m }); }
    if (!up) {
      if (inp.returnP && this.phase === 'descent') { this.mark('early'); this.startTurn(0.5); return; }
      if (this.phase === 'descent' && this.depth > target - 5) this.go('plate');
      if (this.phase === 'plate') this.plate(dt, inp, sled);
    } else {
      if (inp.returnP && !this.tag && !this.forced && !sled && this.depth > target - 7 && this.phaseT > 0.6 && this.maxDepth > target - 4) { this.turned = false; this.heading = 1; this.v = 0.4; this.go('plate'); return; }
      this.heading += (-1 - this.heading) * damp(5, dt);
      const st = [Math.min(30, target * 0.62), Math.min(20, target * 0.42), Math.min(10, target * 0.22)];
      if (this.safetyStage < 3 && this.depth < st[this.safetyStage]) { this.emit({ t: 'safety', depth: st[this.safetyStage] }); this.safetyStage++; }
      if (this.depth <= 0.05) { this.depth = 0; this.v = 0; this.surface(); }
    }
  }
  /** still floaty near a shallow plate, so the legs are needed all the way */
  get floaty() { return this.phase === 'plate' && this.d.kind !== 'sled' && this.buoyancy(this.depth) > -0.12 && this.depth < this.cfg.target - 0.4; }
  private plate(dt: number, inp: SimInput, sled: boolean) {
    const target = this.cfg.target, b = this.body; this.tagCd = Math.max(0, this.tagCd - dt);
    if (this.depth >= target) {
      const v = this.v; this.depth = target; this.maxDepth = Math.max(this.maxDepth, target); this.v = Math.min(0, this.v);
      const lim = sled ? 1.9 : 1.35; if (v > lim && !this.bumped) { this.bumped = true; this.emit({ t: 'bump' }); this.mark('bump'); b.shake((v - lim) * (sled ? 12 : 9) + 4); this.tagCd = 0.6; }
    }
    if (sled) {
      if (this.depth < target - 0.6) return;
      this.v = 0;
      if (inp.act) { this.filling = true; this.bag = Math.min(1.35, this.bag + dt * 0.52); }
      if ((this.filling && !inp.act && this.bag > 0.25) || this.bag >= 1.35) { this.bagQ = clamp(1 - Math.abs(this.bag - 0.9) / 0.4); this.tag = true; this.emit({ t: 'tag', ok: true }); this.mark('tag'); this.turnQ = this.bagQ; this.turned = true; this.go('ascent'); this.v = -0.4; }
      return;
    }
    const inReach = this.depth > target - 0.85 && this.ropeR < 1.7;
    this.tagPhase += dt * (0.62 + (this.bumped ? 0.25 : 0) + 0.35 * (1 - b.coordination)) / (0.85 + this.cfg.attrs.coord * 0.003);
    if (inReach && !this.tag && inp.actP && this.tagCd <= 0 && this.phaseT > 0.3) {
      const e = Math.abs(this.reach - 0.5); this.tagTry++;
      if (e < 0.155 * this.windowScale + 0.02 || this.tagTry > 6) { this.tag = true; this.emit({ t: 'tag', ok: true }); this.mark('tag'); this.turnT = 0; this.go('turn'); }
      else { this.tagCd = 0.55; this.emit({ t: 'tag', ok: false }); this.mark('miss'); b.shake(2.5); }
    }
    if (inp.returnP && this.phase === 'plate') { this.mark('noTag'); this.startTurn(0.5); }
  }
  /** position of the reaching hand across the tag, 0..1; centre is on target */
  get reach() { const p = this.tagPhase % 2; return p < 1 ? p : 2 - p; }
  private startTurn(q: number) { this.turnQ = q; this.turned = true; this.turnT = 1; this.phase = 'turn'; this.phaseT = 0; this.emit({ t: 'phase', phase: 'turn' }); this.emit({ t: 'turn', q }); }
  /** closing mark for the turnaround, 1 = ideal */
  get turnMark() { return this.phaseT / 0.95; }
  private turning(dt: number, inp: SimInput) {
    this.v *= 1 - dt * 3; this.depth = Math.min(this.depth + this.v * dt, this.cfg.target);
    if (!this.turned) {
      let q = -1; const e = this.turnMark - 1; if ((inp.returnP || inp.actP) && this.phaseT > 0.25) q = clamp(1 - Math.abs(e) / (0.42 * this.windowScale)); else if (e > 0.75) q = 0;
      if (q >= 0) { this.turnQ = q; this.turned = true; this.turnT = 1; this.emit({ t: 'turn', q }); this.mark('turn'); }
      return;
    }
    const dur = 1.35 - this.cfg.attrs.turn * 0.004 - this.turnQ * 0.25; this.turnT -= dt / dur; this.heading = -Math.cos(clamp(this.turnT) * Math.PI) * 1; 
    if (this.turnT <= 0) { this.heading = -1; this.v = -(0.25 + this.turnQ * 0.9); this.stroke.t = this.stroke.period * 0.4; this.stroke.kickT = -1; this.freefall = false; if (this.turnQ < 0.3) this.body.shake(3); this.go('ascent'); }
  }
  private sled(dt: number, inp: SimInput, up: boolean, target: number) {
    const b = this.body, drag = 0.085 * this.v * Math.abs(this.v); this.heat = Math.max(0, this.heat - dt * 7);
    if (!up) {
      let acc = 0.95 - drag; if (this.sledCap && this.v > this.sledCap) return -(this.v - this.sledCap) * 5; const fade = this.heat > 100 ? 0.3 : 1;
      if (inp.swim || (this.cfg.assists.autoSwim && (this.v > 2.3 || this.depth > target - 5))) { this.heat = Math.min(120, this.heat + dt * (9 + this.v * 7)); acc -= (1.0 + this.v * 0.85) * fade * (1 + this.cfg.gear.handling * 0.05); this.gripping = true; }
      if (this.v > 2.9) { b.shake(dt * 3); this.overspeed += dt; } if (this.v < 0.12 && acc < 0) return -this.v * 5;
      return acc;
    }
    const g = clamp(this.bag * (0.45 + 0.75 * (1 - this.depth / Math.max(target, 1))), 0.18, 1.3); let lift = 0.35 + g * 1.7;
    if (inp.swim) { this.bag = Math.max(0.22, this.bag - dt * 0.3); lift *= 0.55; }
    if (this.depth < 10 && -this.v > 1.75) { this.overspeed += dt; b.shake(dt * 5); if (this.overspeed > 2.2 && !this.penalties.some((p) => p.why === 'Ascent too fast')) this.penalties.push({ why: 'Ascent too fast', pts: 5 }); }
    return -lift - 0.22 * this.v * Math.abs(this.v);
  }
  private pool(dt: number, inp: SimInput, skill: (a: number) => number) {
    const c = this.cfg, a = c.attrs, b = this.body; this.calm(inp); this.n1 += dt * 0.6;
    if (this.turnT > 0) { this.turnT -= dt * 1.6; this.heading = 1; this.physio(dt, true); if (this.turnT <= 0) { this.v = 0.9 + this.turnQ * 1.5; this.stroke.t = this.stroke.period * 0.3; } return; }
    const lane = this.depth - 1.25; const assist = this.diff.assist;
    this.tiltZ += dt * (clamp(-inp.moveY, -1, 1) * 1.1 + Math.sin(this.n1 * 1.7) * 0.12 * (1.3 - a.stream * 0.006) - this.tiltZ * (0.5 + assist * 1.4) - lane * assist * 0.7);
    this.tiltX += dt * (clamp(inp.moveX, -1, 1) * 1.0 + Math.sin(this.n1 * 1.3 + 2) * 0.10 * (1.3 - a.stream * 0.006) - this.tiltX * (0.5 + assist * 1.4) - this.x * assist * 0.5);
    this.tiltX = clamp(this.tiltX, -0.5, 0.5); this.tiltZ = clamp(this.tiltZ, -0.5, 0.5);
    const tilt = Math.hypot(this.tiltX, this.tiltZ), f = this.strokes(dt, inp, true, a.fin), sin2 = Math.sin(tilt) ** 2;
    const rub = this.depth > 2.35 || Math.abs(this.x) > 1.1; const k = this.d.drag * c.gear.drag * (1.14 - a.stream * 0.0024) * (1 + 3 * sin2 + (rub ? 1.8 : 0)); if (rub) b.shake(dt * 2.5);
    this.v = Math.max(0, this.v + (f - k * this.v * this.v) * dt); this.dist += this.v * dt * Math.cos(tilt);
    this.depth = clamp(this.depth + dt * (Math.sin(this.tiltZ) * this.v * 0.8), 0.3, 2.5); this.x = clamp(this.x + dt * Math.sin(this.tiltX) * this.v * 0.8 * this.dir, -1.25, 1.25);
    this.maxDepth = this.dist; this.physio(dt, this.stroke.t > this.stroke.period * 1.25);
    const next = (this.lap + 1) * POOL, left = next - this.dist;
    if (inp.actP && left < 4) { const secs = left / Math.max(this.v, 0.3); this.wallMin = Math.min(this.wallMin, Math.abs(secs - 0.12)); }
    if (left <= 0) { this.lap++; this.dir = -this.dir; const q = clamp(1 - this.wallMin / (0.5 * this.windowScale)); this.wallMin = 99; this.turnQ = q; this.turnT = 1; this.dist = next; this.v = 0; this.emit({ t: 'wall', q }); this.mark('wall'); if (q < 0.2) b.shake(3); b.exertion += 0.08 * (1 - q); }
    if (!this.turned && this.dist >= c.target) { this.turned = true; this.tag = true; this.emit({ t: 'alarm', depth: c.target }); this.emit({ t: 'msg', text: 'Target reached. Surface when you choose.' }); }
    if (inp.returnP) { this.mark('surface'); this.depth = 0; this.surface(); }
  }
  get wallMark() { const left = (this.lap + 1) * POOL - this.dist; return left < 5 ? 1 - (left / Math.max(this.v, 0.3) - 0.12) / 1.6 : -1; }
  private still(dt: number, inp: SimInput) {
    const c = this.cfg, b = this.body, a = c.attrs, tough = 0.5 + this.fict / 700 + (1 - b.coordination); this.n1 += dt; this.n2 += dt * 1.13;
    const amp = 0.42 * tough * (1.2 - a.mental * 0.005) / Math.sqrt(this.diff.window);
    this.fvx += dt * (Math.sin(this.n1 * 0.9) * amp + Math.sin(this.n2 * 2.3 + 1) * amp * 0.7 + clamp(inp.moveX, -1, 1) * 1.5 - this.fvx * 0.9 + (c.assists.autoSwim ? -this.fx * 2.2 : 0));
    this.fvy += dt * (Math.cos(this.n2 * 0.8) * amp + Math.sin(this.n1 * 2.1 + 3) * amp * 0.7 - clamp(inp.moveY, -1, 1) * 1.5 - this.fvy * 0.9 + (c.assists.autoSwim ? -this.fy * 2.2 : 0));
    this.fx = clamp(this.fx + this.fvx * dt, -1, 1); this.fy = clamp(this.fy + this.fvy * dt, -1, 1);
    const off = Math.hypot(this.fx, this.fy); if (off > 0.34) { b.exertion = clamp(b.exertion + dt * (off - 0.34) * 0.5); b.shake(dt * (off - 0.34) * 9); } else b.composure = Math.min(100, b.composure + dt * 0.8);
    this.fict += dt * STATIC_RATE; this.maxDepth = this.fict; this.waveT -= dt; const w = 0.32 * this.windowScale;
    if (this.waveT < 0 && this.wave < 0) { this.wave = 0; this.waves++; this.waveT = Math.max(2.6, 7.5 - this.fict / 120) + this.r.range(-0.7, 0.7); }
    if (this.wave >= 0) {
      this.wave += dt / 1.15; const e = (this.wave - 1) * 1.15;
      if (inp.calmP) { const ok = Math.abs(e) < w; this.emit({ t: 'calm', ok, absorbed: ok }); this.mark(ok ? 'absorb' : 'miss'); if (ok) { this.waveHits++; b.composure = Math.min(100, b.composure + 5); b.exertion *= 0.75; } else { b.shake(4); b.exertion += 0.12; } this.wave = -1; }
      else if (e > w) { this.wave = -1; b.shake(6); b.exertion += 0.2; this.emit({ t: 'contraction', power: 0.8 }); this.mark('contraction'); this.fvx += this.r.range(-0.5, 0.5); }
    } else if (inp.calmP) { b.shake(2); b.exertion += 0.06; this.emit({ t: 'calm', ok: false, absorbed: false }); }
    b.step(dt, { depth: 0, harsh: this.diff.harsh, press: 0, gloom: 0, still: true, surface: false, comfort: c.gear.comfort });
    if (!this.turned && this.fict >= c.target) { this.turned = true; this.tag = true; this.emit({ t: 'msg', text: 'Target reached. Surface when you choose.' }); this.emit({ t: 'alarm', depth: c.target }); }
    if (inp.returnP) { this.mark('surface'); this.surface(); }
  }
  /** ends a drill at the surface without judging a dive */
  forceSurface() { this.depth = 0; this.v = 0; this.tag = true; this.turned = true; this.surface(); }
  get waveMark() { return this.wave; }
  private surface() {
    this.surfReserve = this.body.reserve;
    const a = this.cfg.attrs, b = this.body; const clear = 0.55 + 0.45 * smooth(5, 70, b.conscious);
    this.proto = new SurfaceProtocol(this.d.axis === 'depth' && this.tag && this.d.kind !== 'sled', 0.27 * this.diff.window * this.cfg.assists.timing * (0.72 + a.protocol * 0.0045) * clear, 1.05 + 0.25 * clear); this.mark('surface'); this.go('protocol');
  }
  private protocol(dt: number, inp: SimInput) {
    this.body.step(dt, { depth: 0, harsh: this.diff.harsh, press: 0, gloom: 0, still: true, surface: true, comfort: 0 }); const p = this.proto!;
    if (this.phaseT < 0.55) return; const r = p.step(dt, inp); if (r !== null) this.emit({ t: 'step', ok: r, i: p.i }); if (!p.done) return;
    const reasons: string[] = []; const c = this.cfg, target = c.target, ach = this.achieved(); let card: Card = 'white', out: Outcome = 'clean';
    const horizontal = this.d.axis !== 'depth';
    if (p.timeout) { reasons.push('Surface protocol not completed in time'); card = 'red'; out = 'disqualified'; }
    else if (p.errors >= 5) { reasons.push('Surface protocol out of order'); card = 'red'; out = 'disqualified'; }
    else {
      if (ach < target - 0.5) { card = 'yellow'; out = 'early'; reasons.push(this.forced || (horizontal ? 'Surfaced before the announced mark' : 'Turned before the plate')); }
      else if (!this.tag) { card = 'red'; out = 'missedTag'; reasons.push('No tag from the plate'); }
      if (p.errors >= 3 && card !== 'red') { this.penalties.push({ why: 'Untidy surface protocol', pts: 3 }); }
      if (this.penalties.length && card === 'white') { card = 'yellow'; out = 'penalty'; } reasons.push(...this.penalties.map((x) => `${x.why} (-${x.pts})`));
    }
    this.finish(card, out, reasons);
  }
  private achieved() { return this.d.axis === 'depth' ? (this.tag ? this.cfg.target : Math.min(this.maxDepth, this.cfg.target)) : Math.floor(this.maxDepth); }
  private finish(card: Card, outcome: Outcome, reasons: string[]) {
    const b = this.body, ach = this.achieved(), target = this.cfg.target; const pen = this.penalties.reduce((s, p) => s + p.pts, 0);
    const per = this.d.axis === 'depth' ? 1 : this.d.axis === 'distance' ? 0.5 : 0.2; const short = Math.max(0, target - ach);
    let points = card === 'red' ? 0 : Math.max(0, ach * per - pen - (outcome === 'early' ? short * per + 1 : 0)); points = Math.round(points * 10) / 10;
    this.result = { discipline: this.d.id, target, achieved: ach, time: this.d.axis === 'still' ? this.fict : this.diveT, card, outcome, reasons, valid: card === 'white' || outcome === 'penalty', points, penalty: pen, eqAcc: this.eq.accuracy, moveEff: this.d.kind === 'none' ? clamp(this.waves ? this.waveHits / this.waves : 1) : this.d.kind === 'sled' ? clamp(1 - this.overspeed * 0.12) * (0.5 + 0.5 * this.bagQ) : this.stroke.efficiency, composure: b.avgComposure, reserve: this.surfReserve < 0 ? b.reserve : this.surfReserve, prep: this.prep, entry: this.entryScore, turn: this.turnQ, protocol: this.proto?.score ?? 0, samples: this.samples, marks: this.marks, feedback: [], maxDepth: this.maxDepth };
    this.result.feedback = this.feedback(this.result); this.go('done');
  }
  private feedback(r: DiveResult): Feedback[] {
    const f: Feedback[] = [], add = (good: boolean, text: string) => f.push({ good, text }), e = this.eq.counts, s = this.stroke.counts, b = this.body;
    if (r.outcome === 'safety') add(false, `The reserve bar was at ${Math.round(r.reserve)}% when the safety team stepped in. Announce less, or save strokes earlier in the dive.`);
    if (this.forced) add(false, 'Three failed equalizations ended the descent. Watch the marker, not the button: the window moves after every success.');
    if (this.d.axis === 'depth' && this.d.kind !== 'sled') {
      if (this.wasted > 3) add(false, `${this.wasted} strokes were spent during freefall, where they cost half as much again. Let the weight of the dive do the work.`); else if (this.ffSeen) add(true, 'Clean freefall. Quiet legs kept the reserve high for the return.');
      if (this.bumped) add(false, 'You hit the plate at speed. Hold ACTION about five metres out to slow down first.');
      if (this.tagTry > 2) add(false, `The tag took ${this.tagTry} attempts. Wait for the hand marker to cross the centre.`);
      if (this.turned && r.outcome !== 'early') this.turnQ > 0.7 ? add(true, 'Sharp turnaround with a strong push off the plate.') : this.turnQ < 0.35 && add(false, 'The turnaround was slow. Press as the ring closes for a stronger push.');
    }
    if (this.d.axis === 'depth') { if (r.eqAcc > 0.85) add(true, `Equalization was excellent: ${e.Perfect} perfect, ${e.Good} good.`); else if (e.Early > e.Late + 1) add(false, `${e.Early} equalizations were early. Let the marker reach the bright band.`); else if (e.Late + e.Blocked > 1) add(false, `${e.Late + e.Blocked} equalizations came late. Press sooner, especially in the first 20 m where pressure climbs fastest.`); }
    if (this.stroke.strokes > 5) { if (r.moveEff > 0.85) add(true, 'Smooth, regular rhythm through the water.'); else if (s.Early > s.Late) add(false, `${s.Early} strokes were rushed. Rushing burns reserve for little speed.`); else if (s.Late > 3) add(false, `${s.Late} strokes were late, so momentum faded between them.`); }
    if (this.ropeHits > 30) add(false, 'You drifted to the end of the lanyard. Steer back toward the rope with small corrections.');
    if (r.prep < 0.45) add(false, 'A loose breathing rhythm at the surface cost starting reserve. Follow the ring and avoid extra taps.'); else if (r.prep > 0.85) add(true, 'Excellent preparation gave you a full starting reserve.');
    if (b.contractions > 5 && b.absorbed < b.contractions * 0.25 && this.d.axis !== 'still') add(false, `Only ${b.absorbed} of ${b.contractions} contractions were absorbed. Tap CALM as one hits.`);
    if (r.card === 'white' && r.reserve > 32 && !this.cfg.training) add(true, `You surfaced with ${Math.round(r.reserve)}% in reserve. There is room for a deeper announcement.`);
    return f.slice(0, 6);
  }
}
export { noInput };
