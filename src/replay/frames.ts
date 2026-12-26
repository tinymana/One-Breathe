import { DISCIPLINES } from '../sim/disciplines';
import type { DiveSim } from '../sim/DiveSim';
import type { DisciplineId, Phase } from '../sim/types';
/** One animation state. Live play and replays both feed these to the renderer, so a replay is drawn by the same code as the dive. */
export const FIELDS = ['t', 'phase', 'x', 'depth', 'z', 'v', 'tiltX', 'tiltZ', 'heading', 'dist', 'dir', 'strokeT', 'side', 'load', 'yaw', 'pitch', 'o2', 'conscious', 'comp', 'exertion', 'eqP', 'contract', 'tag', 'flags', 'bag', 'hr', 'turnT', 'press', 'kickT', 'diveT', 'entry', 'proto', 'fx', 'fy', 'reach', 'muffled'] as const;
export type Field = (typeof FIELDS)[number]; export type Frame = Record<Field, number>;
export const PHASES: Phase[] = ['breathe', 'entry', 'descent', 'plate', 'turn', 'ascent', 'protocol', 'blackout', 'done'];
export const FLAG = { grip: 1, freefall: 2, computer: 4, eq: 8, turned: 16, filling: 32, blocked: 64 };
export const emptyFrame = () => Object.fromEntries(FIELDS.map((f) => [f, 0])) as Frame;
export function capture(s: DiveSim, look: { yaw: number; pitch: number; computer: boolean }, f: Frame = emptyFrame()): Frame {
  const b = s.body; f.t = s.t; f.phase = PHASES.indexOf(s.phase); f.x = s.x; f.depth = s.depth; f.z = s.z; f.v = s.v; f.tiltX = s.tiltX; f.tiltZ = s.tiltZ; f.heading = s.heading; f.dist = s.dist; f.dir = s.dir; f.strokeT = Math.min(9, s.stroke.anim); f.side = s.stroke.animSide; f.load = s.stroke.loading ? Math.min(1, s.stroke.load / s.stroke.period) : 0; f.yaw = look.yaw; f.pitch = look.pitch; f.o2 = b.reserve; f.conscious = b.conscious; f.comp = b.composure; f.exertion = b.exertion; f.eqP = s.eq.p; f.contract = b.contract; f.tag = s.tag ? 1 : 0;
  f.flags = (s.gripping ? 1 : 0) | (s.freefall ? 2 : 0) | (look.computer ? 4 : 0) | (s.eq.lastT < 0.75 && s.eq.last !== 'Blocked' && !s.turned ? 8 : 0) | (s.turned ? 16 : 0) | (s.filling ? 32 : 0) | (s.eq.blocked ? 64 : 0); f.bag = s.bag; f.hr = b.hr; f.turnT = s.turnT; f.press = b.pressStress; f.kickT = s.stroke.kickT; f.diveT = s.diveT; f.entry = s.phase === 'entry' ? s.entryStep + Math.min(0.99, s.entryT) : s.phase === 'breathe' ? 0 : 2; f.proto = s.proto ? s.proto.i + (s.proto.done ? 0.5 : 0) : 0; f.fx = s.fx; f.fy = s.fy; f.reach = s.reach; f.muffled = s.eq.muffled; return f;
}
export interface ReplayMeta { id: string; when: number; name: string; loc: string; disc: DisciplineId; target: number; seed: number; weather: string; time: string; look: any; finAccent: number | null; result: { achieved: number; time: number; card: string; outcome: string }; events: { t: number; e: any }[]; inputs: { t: number; k: string }[]; hz: number; fav?: boolean; date?: string }
export interface Replay { meta: ReplayMeta; data: Float32Array }
const N = FIELDS.length;
/** Samples pose, view and body state on a fixed clock and keeps every input and simulation event with its time. */
export class Recorder {
  hz = 15; private next = 0; private buf: number[] = []; events: { t: number; e: any }[] = []; inputs: { t: number; k: string }[] = [];
  tick(f: Frame) { if (f.t < this.next) return; this.next = f.t + 1 / this.hz; for (const k of FIELDS) this.buf.push(f[k]); if (this.buf.length > N * this.hz * 900) this.next = Infinity; }
  event(t: number, e: any) { if (this.events.length < 4000) this.events.push({ t, e }); } input(t: number, k: string) { if (this.inputs.length < 6000) this.inputs.push({ t, k }); }
  finish(meta: Omit<ReplayMeta, 'events' | 'inputs' | 'hz'>): Replay { return { meta: { ...meta, events: this.events, inputs: this.inputs, hz: this.hz }, data: new Float32Array(this.buf) }; }
}
const SNAP = new Set<Field>(['phase', 'side', 'dir', 'flags', 'tag', 'strokeT', 'kickT', 'turnT']);
export class ReplayTrack {
  n: number; t0: number; t1: number; constructor(public r: Replay) { this.n = Math.floor(r.data.length / N); this.t0 = r.data[0] ?? 0; this.t1 = r.data[(this.n - 1) * N] ?? 0; }
  get length() { return this.t1 - this.t0; }
  at(time: number, out: Frame = emptyFrame()): Frame { const d = this.r.data; let lo = 0, hi = this.n - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (d[m * N] <= time) lo = m; else hi = m; } const a = lo * N, b = hi * N, ta = d[a], tb = d[b], u = tb > ta ? Math.min(1, Math.max(0, (time - ta) / (tb - ta))) : 0; for (let i = 0; i < N; i++) { const k = FIELDS[i]; out[k] = SNAP.has(k) ? (k === 'strokeT' || k === 'kickT') && d[a + i] >= 0 ? d[a + i] + (time - ta) : d[a + i] : d[a + i] + (d[b + i] - d[a + i]) * u; } return out; }
  /** time at which the dive clock first reaches `diveT`; used to line up ghosts */
  timeForDive(diveT: number) { const d = this.r.data, k = FIELDS.indexOf('diveT'); let lo = 0, hi = this.n - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (d[m * N + k] < diveT) lo = m; else hi = m; } return d[hi * N]; }
}
void DISCIPLINES;
