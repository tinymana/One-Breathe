import { clamp } from '../core/math';
import { Rng } from '../core/rng';
import { NATIONS, nation } from '../data/people';
import { DISCIPLINES, DISC_LIST } from '../sim/disciplines';
import type { DisciplineId } from '../sim/types';
import { PERSONALITY, type Athlete, type Personality } from './types';
/** Depth a given overall skill can reach, fitted to what the bots manage in the real simulation. */
export const capacity = (skill: number, d: DisciplineId) => (18 + 0.75 * skill + 0.0073 * skill * skill) * DISCIPLINES[d].scale;
export const discSkill = (a: Athlete, d: DisciplineId) => { const r = new Rng(a.seed + d.charCodeAt(0) * 91 + d.charCodeAt(2) * 7); return a.skill - (a.spec === d ? 0 : 3 + r.next() * 13); };
export function makeAthlete(r: Rng, id: number, used: Set<string>, skill?: number, age?: number): Athlete {
  let name = '', nat = NATIONS[0]; for (let i = 0; i < 60; i++) { nat = r.pick(NATIONS); name = `${r.pick(nat.first)} ${r.pick(nat.last)}`; if (!used.has(name)) break; } used.add(name);
  const a = age ?? r.int(18, 42), s = skill ?? 16 + 70 * Math.pow(r.next(), 1.2);
  let pers: Personality = r.pick(['technician', 'chaser', 'favorite', 'steady', 'steady'] as Personality[]); if (a < 23) pers = 'rookie'; if (a > 34 && s > 55) pers = 'veteran';
  const spec = r.pick(DISC_LIST.filter((d) => d.id !== 'NLT')).id; const pot = clamp(s + (a < 30 ? r.range(4, 26) : r.range(0, 6)), 20, 89);
  const at: Athlete = { id, name, nat: nat.code, age: a, seed: r.int(1, 1e9), spec, pers, skill: s, pot, form: r.range(-0.03, 0.03), conf: r.int(40, 80), rep: Math.round(s * 0.9), pbs: {}, wins: 0, podiums: 0, events: 0, history: [] };
  for (const d of DISC_LIST) at.pbs[d.id] = Math.floor(capacity(discSkill(at, d.id), d.id) * r.range(0.88, 0.97));
  if (a > 26 && s > 45) at.history.push(`${r.int(2, a - 20)} seasons on the circuit before this one`);
  return at;
}
export function makeField(seed: number, n = 124): Athlete[] {
  const r = new Rng(seed ^ 0xa71), used = new Set<string>(), out: Athlete[] = [];
  for (let i = 0; i < n; i++) out.push(makeAthlete(r, i + 1, used));
  // a small, credible elite so every discipline has someone to chase
  DISC_LIST.forEach((d, i) => { const a = out[i]; a.spec = d.id; a.skill = r.range(81, 86); a.pot = a.skill + r.range(0, 4); a.age = r.int(27, 36); a.pers = i % 3 === 0 ? 'veteran' : i % 3 === 1 ? 'chaser' : 'technician'; a.rep = 90; a.pbs = {}; for (const e of DISC_LIST) a.pbs[e.id] = Math.floor(Math.min(DISCIPLINES[e.id].wr - 3, capacity(discSkill(a, e.id), e.id) * 0.95)); a.pbs[d.id] = d.wr; a.history = ['World record holder']; });
  for (const a of out) for (const d of DISC_LIST) if (a.spec !== d.id || a.id > DISC_LIST.length) a.pbs[d.id] = Math.min(a.pbs[d.id]!, d.wr - 1 - (a.id % 9));
  return out;
}
/** one month of an opponent's life */
export function ageMonth(a: Athlete, r: Rng, ai: number) {
  const youth = a.age < 24 ? 1.5 : a.age < 31 ? 1 : a.age < 36 ? 0.5 : 0; a.skill += (a.pot - a.skill) * 0.022 * youth * ai * r.range(0.4, 1.6); if (a.age > 36) a.skill -= r.range(0, 0.22) * (a.age - 35) * 0.5;
  a.form = clamp(a.form * 0.6 + r.gauss() * 0.03, -0.09, 0.07); a.conf = clamp(a.conf + r.gauss() * 4 + (62 - a.conf) * 0.05, 10, 99); a.skill = clamp(a.skill, 10, 91);
}
export function announce(a: Athlete, d: DisciplineId, r: Rng, hungry = 0): number {
  const p = PERSONALITY[a.pers], cap = capacity(discSkill(a, d), d) * (1 + a.form), D = DISCIPLINES[d]; const want = Math.min(cap * (p.risk + (a.conf - 60) * 0.0012 + hungry + r.range(-0.05, 0.03)), (a.pbs[d] ?? cap) * 1.05 + 1);
  return Math.max(D.min, Math.round(want / D.step) * D.step);
}
export interface AiDive { rp: number; card: 'white' | 'yellow' | 'red'; note: string }
export function aiDive(a: Athlete, d: DisciplineId, ap: number, r: Rng, rough: number): AiDive {
  const p = PERSONALITY[a.pers], cap = capacity(discSkill(a, d), d) * (1 + a.form) * r.range(0.95, 1.06) * (1 - rough * 0.05), m = cap / ap; const ok = 1 / (1 + Math.exp(-((m - 0.985) * 26 + (p.rely - 0.9) * 1.6)));
  const x = r.next(); if (x < ok) return r.next() < 0.05 / p.rely ? { rp: ap, card: 'yellow', note: 'Penalty' } : { rp: ap, card: 'white', note: '' };
  if (r.next() < 0.6) return { rp: Math.floor(ap * r.range(0.45, 0.93)), card: 'yellow', note: 'Early turn' }; return { rp: r.next() < 0.5 ? ap : Math.floor(ap * r.range(0.7, 1)), card: 'red', note: r.next() < 0.6 ? 'Blackout' : 'Protocol' };
}
export { nation };
