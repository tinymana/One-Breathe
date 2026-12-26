import { clamp } from '../core/math';
import { hashStr, Rng } from '../core/rng';
import { DEFAULT_LOADOUT, gearById, STARTER } from '../data/equipment';
import { LOCATIONS, locById, type TimeId, type WeatherId } from '../data/locations';
import { BACKGROUNDS, COACHES, nation, SPONSORS } from '../data/people';
import { DISC_LIST, DISCIPLINES, fmtMark } from '../sim/disciplines';
import { ATTRS, flatAttrs, type AttrId, type Attrs, type DifficultyId, type DiveResult, type DisciplineId, DIFFICULTY } from '../sim/types';
import { ageMonth, aiDive, announce, capacity, makeAthlete, makeField } from './athletes';
import { applyMark, initialRecords, recordNews } from './records';
import type { Career, CareerEvent, EventKind, LogEntry, NewsItem, PlayerLook, RecordLevel, ResultRow } from './types';
export const SCHEMA = 3; export const SEASON = 364;
export const LEVELS = ['Beginner', 'Recreational', 'Advanced', 'Amateur competitor', 'Regional competitor', 'National competitor', 'International athlete', 'Professional freediver', 'World champion', 'Living legend'];
export const LEVEL_REP = [0, 6, 14, 24, 37, 53, 72, 95, 125, 175];
export const uid = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4);
const START = Date.UTC(2027, 2, 1);
export const dateOf = (day: number) => new Date(START + day * 864e5);
export const fmtDate = (day: number, year = false) => dateOf(day).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC', ...(year ? { year: 'numeric' } : {}) });
export const money = (n: number) => `$${Math.round(n).toLocaleString('en-US')}`;

export interface NewAthlete { name: string; nat: string; background: string; look: PlayerLook; difficulty: DifficultyId; strength: AttrId; weakness: AttrId }
export function newCareer(o: NewAthlete, seed = hashStr(o.name + Date.now())): Career {
  const bg = BACKGROUNDS.find((b) => b.id === o.background) ?? BACKGROUNDS[5]; const attrs = flatAttrs(18);
  for (const a of ATTRS) attrs[a] += bg.mod[a] ?? 0; attrs[o.strength] += 7; attrs[o.weakness] -= 5;
  if (o.look.build > 0.6) { attrs.endur += 2; attrs.stream -= 2; attrs.breath += 1; } else if (o.look.build < 0.4) { attrs.stream += 2; attrs.flex += 1; attrs.endur -= 2; }
  for (const a of ATTRS) attrs[a] = clamp(attrs[a], 5, 45);
  const athletes = makeField(seed), c: Career = {
    v: SCHEMA, id: uid(), created: Date.now(), updated: Date.now(), playSecs: 0, difficulty: o.difficulty, seed, name: o.name, nat: o.nat, background: bg.id, look: o.look, attrs, day: 0, money: bg.money, rep: 0, level: 1, fatigue: 8, xpToday: false, loc: 'laguna', pbs: {}, owned: [...STARTER], loadout: { ...DEFAULT_LOADOUT }, wear: {}, coach: 'none',
    athletes, nextId: athletes.length + 1, records: initialRecords(athletes), events: [], standings: {}, season: 1, rivals: {}, contracts: [], sponsorsDone: [], news: [], log: [], journal: {}, finds: [], achievements: {}, stats: { dives: 0, whites: 0, yellows: 0, reds: 0, wins: 0, podiums: 0, wrs: 0, nrs: 0, metres: 0, perfectEq: 0, trained: 0, earned: 0, blackouts: 0, titles: 0 }, history: [],
  };
  buildSeason(c); push(c, { day: 0, kind: 'player', text: `${o.name} (${o.nat}) signs up for a first season of competitive freediving` }); return c;
}
export const push = (c: Career, n: NewsItem) => { c.news.unshift(n); c.news.length = Math.min(c.news.length, 80); };
const KINDS: Record<EventKind, { fee: number; prize: number; level: number; size: number; lo: number; hi: number; label: string; pts: number }> = {
  local: { fee: 25, prize: 260, level: 1, size: 8, lo: 10, hi: 36, label: 'Local', pts: 4 }, regional: { fee: 80, prize: 900, level: 3, size: 11, lo: 26, hi: 52, label: 'Regional championship', pts: 10 }, national: { fee: 150, prize: 2200, level: 5, size: 12, lo: 38, hi: 68, label: 'National championship', pts: 18 },
  international: { fee: 320, prize: 5200, level: 6, size: 15, lo: 54, hi: 84, label: 'International', pts: 25 }, exhibition: { fee: 0, prize: 3000, level: 5, size: 5, lo: 50, hi: 90, label: 'Sponsored exhibition', pts: 6 }, worlds: { fee: 500, prize: 20000, level: 7, size: 18, lo: 62, hi: 99, label: 'World championship', pts: 50 }, attempt: { fee: 900, prize: 0, level: 5, size: 0, lo: 0, hi: 0, label: 'Independent record attempt', pts: 0 },
};
export const KIND = KINDS;
const weatherFor = (r: Rng, loc: string): WeatherId => { const w = locById(loc); const x = r.next(); const bad = w.warmth < 0.5 ? 0.18 : 0.08; return x < bad ? 'rain' : x < bad + 0.16 ? 'overcast' : x < 0.55 ? 'cloudy' : 'clear'; };
export function buildSeason(c: Career) {
  const r = new Rng(c.seed ^ (c.season * 7919)), base = (c.season - 1) * SEASON, ev: CareerEvent[] = [];
  const mk = (kind: EventKind, name: string, loc: string, day: number, discs: DisciplineId[]) => { const k = KINDS[kind], locDef = locById(loc); const maxD = locDef.maxDepth; ev.push({ id: `${c.season}-${ev.length}`, name, kind, loc, day: base + day, discs: discs.filter((d) => DISCIPLINES[d].axis !== 'depth' || maxD >= DISCIPLINES[d].min + 8), fee: k.fee, prize: Math.round(k.prize * r.range(0.85, 1.25) / 10) * 10, level: k.level, field: [], entered: false, entries: [], results: {}, done: false, weather: weatherFor(r, loc), time: r.pick(['morning', 'morning', 'noon', 'dusk', 'dawn'] as TimeId[]) }); };
  const two = (pool: DisciplineId[]) => { const a = r.pick(pool); let b = r.pick(pool); while (b === a) b = r.pick(pool); return [a, b]; }; const basic: DisciplineId[] = ['CWTB', 'FIM', 'CWT', 'CNF'];
  const near = ['laguna', 'catalina'], mid = ['dahab', 'panglao', 'bali', 'kona'], deep = ['kalamata', 'deans', 'kona', 'dahab', 'azores', 'panglao'];
  for (let i = 0; i < 13; i++) { const loc = near[i % 2]; if (i % 4 === 3) { mk('local', `Harbour Pool Cup ${(i + 1) / 4}`, 'pool', 10 + i * 26 + r.int(-3, 3), ['DYN', 'STA']); continue; } mk('local', loc === 'laguna' ? `Laguna Open ${i / 2 + 1 | 0}` : `Catalina Cup ${i / 2 + 1 | 0}`, loc, 10 + i * 26 + r.int(-3, 3), i === 0 ? ['CWTB', 'FIM'] : two(basic)); }
  ['Pacific Regionals', 'Red Sea Regionals', 'Island Regionals', 'Coastal Regionals', 'Autumn Regionals'].forEach((n, i) => mk('regional', n, [...mid, 'catalina'][i], 38 + i * 60 + r.int(-4, 4), i === 2 ? ['CWTB', 'DYN', 'FIM'] : two(basic)));
  mk('national', `${nation(c.nat).name} Pool Nationals`, 'pool', 86, ['DYN', 'STA']); mk('national', `${nation(c.nat).name} Depth Nationals`, 'dahab', 206, ['CWTB', 'CWT', 'FIM', 'CNF']);
  ['Aegean Depth Games', 'Blue Hole Classic', 'Kona Deep Week', 'Atlantic Invitational', 'Panglao Depth Challenge'].forEach((n, i) => mk('international', n, ['kalamata', 'deans', 'kona', 'azores', 'panglao'][i], 58 + i * 56 + r.int(-3, 3), i % 2 ? ['CWT', 'FIM', 'CNF'] : ['CWTB', 'CWT', 'FIM']));
  mk('exhibition', 'Abyssal Sled Night', 'deans', 130, ['NLT']); mk('exhibition', 'Maldives Light Show', 'maldives', 230, ['CWT', 'NLT']); mk('exhibition', 'Cenote After Dark', 'cenote', 292, ['CNF', 'FIM']);
  mk('worlds', `World Pool Championship ${dateOf(base + 180).getUTCFullYear()}`, 'pool', 172, ['DYN', 'STA']); mk('worlds', `World Depth Championship ${dateOf(base + 330).getUTCFullYear()}`, deep[(c.season + 1) % 2 ? 0 : 1], 334, ['CWTB', 'CWT', 'FIM', 'CNF']);
  ev.sort((a, b) => a.day - b.day); for (const e of ev) e.field = pickField(c, e, r); c.events = [...c.events.filter((e) => e.done && e.entered).slice(-24), ...ev]; c.standings = {};
}
function pickField(c: Career, e: CareerEvent, r: Rng): number[] {
  const k = KINDS[e.kind]; let pool = c.athletes.filter((a) => !a.retired && a.skill >= k.lo && a.skill <= k.hi); if (e.kind === 'worlds') pool = c.athletes.filter((a) => !a.retired).sort((a, b) => b.skill - a.skill).slice(0, 26);
  const out: number[] = []; const heat = (id: number) => (c.rivals[id]?.heat ?? 0); const p = [...pool].sort((a, b) => heat(b.id) - heat(a.id) + (r.next() - 0.5) * 3); while (out.length < k.size && p.length) out.push(p.splice(out.length < 2 ? 0 : r.int(0, p.length - 1), 1)[0].id); return out;
}
export const athlete = (c: Career, id: number) => c.athletes.find((a) => a.id === id);
export function levelFor(rep: number) { let l = 1; for (let i = 0; i < LEVEL_REP.length; i++) if (rep >= LEVEL_REP[i]) l = i + 1; return l; }
export function addRep(c: Career, n: number): string | null { c.rep = Math.max(0, c.rep + n); const l = levelFor(c.rep); if (l > c.level) { c.level = l; push(c, { day: c.day, kind: 'player', big: true, text: `${c.name} is now ranked as ${/^[AI]/.test(LEVELS[l - 1]) ? 'an' : 'a'} ${LEVELS[l - 1].toLowerCase()}` }); return LEVELS[l - 1]; } return null; }
export const earn = (c: Career, n: number) => { c.money += n; if (n > 0) c.stats.earned += n; };

// ---------- calendar
export const nextEvent = (c: Career) => c.events.find((e) => !e.done && e.day >= c.day);
export const enteredEvent = (c: Career) => c.events.find((e) => !e.done && e.entered && e.day >= c.day);
export const todayEvent = (c: Career) => c.events.find((e) => !e.done && e.entered && e.day === c.day);
export type DayPlan = 'rest' | 'train' | 'none';
export type WeekPlan = 'balanced' | 'depth' | 'technique' | 'engine' | 'rest';
export const PLANS: Record<WeekPlan, { name: string; attrs: AttrId[]; load: number; note: string }> = { balanced: { name: 'Balanced', attrs: ['breath', 'swim', 'eq', 'mental', 'endur', 'coord'], load: 10, note: 'A little of everything' }, depth: { name: 'Depth block', attrs: ['eq', 'pressure', 'mental', 'conf', 'flex'], load: 13, note: 'Equalization and pressure' }, technique: { name: 'Technique', attrs: ['fin', 'stream', 'swim', 'turn', 'protocol'], load: 11, note: 'Fins, line and turns' }, engine: { name: 'Engine', attrs: ['breath', 'o2eff', 'endur', 'recovery'], load: 14, note: 'Capacity and fitness' }, rest: { name: 'Full rest', attrs: [], load: 0, note: 'Shed fatigue quickly' } };
export const GAIN = 1.75;
export function gainAttr(c: Career, a: AttrId, amt: number): number { const v = c.attrs[a], learner = c.background === 'beginner' ? 1.15 : 1; const g = amt * GAIN * learner * Math.pow(Math.max(0, 1 - v / 101), 1.4) * (1 - clamp((c.fatigue - 45) / 90)); c.attrs[a] = clamp(v + g, 1, 100); return c.attrs[a] - v; }
/** Moves the calendar one day. Returns headlines worth showing. */
export function advanceDay(c: Career, plan: DayPlan | WeekPlan = 'none'): string[] {
  const out: string[] = [], r = new Rng(c.seed ^ (c.day * 2654435761)); const rec = 7 + c.attrs.recovery * 0.09;
  const wp = (PLANS as Record<string, (typeof PLANS)[WeekPlan]>)[plan];
  if (wp && wp.attrs.length && c.fatigue < 72) { const co = COACHES.find((x) => x.id === c.coach); for (const a of wp.attrs) gainAttr(c, a, 0.16 * (1 + (co?.focus.includes(a) ? co.bonus : 0))); c.fatigue = clamp(c.fatigue + wp.load - rec * 0.75, 0, 100); if (co && co.fee && c.money >= co.fee * 0.5) c.money -= Math.round(co.fee * 0.5); else if (co?.fee) c.coach = 'none'; } else c.fatigue = clamp(c.fatigue - rec * (plan === 'rest' ? 2.1 : 1), 0, 100);
  c.day++; c.xpToday = false;
  // unattended or forgotten events still happen without the player
  for (const e of c.events) if (!e.done && e.day < c.day) { closeEvent(c, e, r); }
  if (c.day % 7 === 0) { let pay = c.level <= 3 ? 70 : 0; for (const k of c.contracts) if (!k.done || k.until > c.day) pay += SPONSORS.find((s) => s.id === k.id)?.weekly ?? 0; if (pay) earn(c, pay); for (const k of [...c.contracts]) if (k.until <= c.day) { c.contracts.splice(c.contracts.indexOf(k), 1); const s = SPONSORS.find((x) => x.id === k.id)!; if (!k.done) { addRep(c, -1); out.push(`${s.name} contract ended without meeting its goal`); } } }
  if (c.day % 30 === 0) { const ai = DIFFICULTY[c.difficulty].ai; for (const a of c.athletes) if (!a.retired) ageMonth(a, r, ai); if (r.chance(0.5)) flash(c, r); }
  if (c.day % SEASON === 0) out.push(...endSeason(c, r)); c.updated = Date.now(); return out;
}
function flash(c: Career, r: Rng) { const a = r.pick(c.athletes.filter((x) => !x.retired && x.skill > 40)); if (!a) return; const t = a.form > 0.03 ? `${a.name} is in the form of their life, according to training partners` : a.form < -0.04 ? `${a.name} admits to a difficult month in training` : `${a.name} is working quietly toward the next announcement`; push(c, { day: c.day, kind: 'rival', text: t }); }
function endSeason(c: Career, r: Rng): string[] {
  const table = standings(c), rank = table.findIndex((x) => x.id === 0) + 1, pts = c.standings['0'] ?? 0; c.history.push({ season: c.season, rank: rank || table.length + 1, points: pts, wins: c.stats.wins }); const top = table[0]; const out = [`Season ${c.season} complete${rank ? `: you finished ${ord(rank)}` : ''}`];
  if (top) push(c, { day: c.day, kind: 'result', big: true, text: `${top.name} wins the season ${c.season} world series` }); if (rank === 1) { c.stats.titles++; earn(c, 15000); addRep(c, 10); }
  const used = new Set(c.athletes.map((a) => a.name)); for (const a of c.athletes) { if (a.retired) continue; a.age++; if ((a.age > 38 && r.chance((a.age - 37) * 0.12)) || (a.age > 33 && a.skill < 24 && r.chance(0.3))) { a.retired = true; if (a.skill > 50) push(c, { day: c.day, kind: 'transfer', text: `${a.name} (${a.nat}) retires at ${a.age} after ${a.wins} win${a.wins === 1 ? '' : 's'}` }); } }
  const active = c.athletes.filter((a) => !a.retired).length; for (let i = active; i < 124; i++) { const n = makeAthlete(r, c.nextId++, used, r.range(14, 44), r.int(17, 22)); n.pot = clamp(n.skill + r.range(12, 52), 30, 90); c.athletes.push(n); }
  // forget long-gone athletes nobody has records or rivalry with
  const keep = new Set<number>(); for (const d of DISC_LIST) { const R = c.records[d.id]; [R.world, R.champ, ...Object.values(R.cont), ...Object.values(R.nat), ...Object.values(R.loc)].forEach((x) => x && keep.add(x.id)); } c.athletes = c.athletes.filter((a) => !a.retired || keep.has(a.id) || c.rivals[a.id]);
  c.season++; buildSeason(c); return out;
}
export const ord = (n: number) => n + (n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th');
export function standings(c: Career) { return Object.entries(c.standings).map(([id, pts]) => { const a = +id ? athlete(c, +id) : null; return { id: +id, name: +id ? a?.name ?? 'Retired' : c.name, nat: +id ? a?.nat ?? '' : c.nat, pts }; }).sort((a, b) => b.pts - a.pts); }

// ---------- events
export const entryCost = (c: Career, e: CareerEvent) => e.fee + (e.loc === 'pool' ? 0 : locById(e.loc).travel);
export function canEnter(c: Career, e: CareerEvent): string | null { if (e.done || e.day < c.day) return 'Finished'; if (c.level < e.level) return `Needs level ${e.level}: ${LEVELS[e.level - 1]}`; const clash = c.events.find((x) => x !== e && x.entered && !x.done && Math.abs(x.day - e.day) < 2); if (clash) return `Clashes with ${clash.name}`; if (c.money < entryCost(c, e)) return `Needs ${money(entryCost(c, e))}`; return null; }
export function enter(c: Career, e: CareerEvent) { if (e.entered || canEnter(c, e)) return false; c.money -= entryCost(c, e); e.entered = true; return true; }
export function withdraw(c: Career, e: CareerEvent) { if (!e.entered || e.entries.length) return; e.entered = false; c.money += Math.round(entryCost(c, e) * 0.5); }
/** Opponents' announcements, fixed once per event and discipline so the start list never shifts under the player. */
export function startList(c: Career, e: CareerEvent, d: DisciplineId) { const maxD = DISCIPLINES[d].axis === 'depth' ? locById(e.loc).maxDepth : 9999; return e.field.map((id) => athlete(c, id)).filter((a) => !!a && !a.retired).map((a) => ({ a: a!, ap: Math.min(maxD, announce(a!, d, new Rng(hashStr(e.id + d + a!.id) ^ c.seed), e.kind === 'worlds' ? 0.03 : 0)) })).sort((x, y) => x.ap - y.ap); }
export function rowPoints(d: DisciplineId, ap: number, rp: number, card: string, note = '') { if (card === 'red') return 0; const per = DISCIPLINES[d].axis === 'depth' ? 1 : d === 'DYN' ? 0.5 : 0.2; if (note === 'Penalty') return Math.round((rp * per - 3) * 10) / 10; return Math.max(0, Math.round((rp * per - (rp < ap ? (ap - rp) * per + 1 : 0)) * 10) / 10); }
export function runField(c: Career, e: CareerEvent, d: DisciplineId): ResultRow[] {
  const rough = locById(e.loc).wave, rows = startList(c, e, d).map(({ a, ap }) => { const o = aiDive(a, d, ap, new Rng(hashStr('r' + e.id + d + a.id) ^ c.seed), rough); return { id: a.id, name: a.name, nat: a.nat, ap, rp: o.rp, card: o.card, pts: rowPoints(d, ap, o.rp, o.card, o.note), note: o.note, rank: 0 } as ResultRow; }); return rank(rows);
}
export function rank(rows: ResultRow[]) { rows.sort((a, b) => b.pts - a.pts || a.ap - b.ap); rows.forEach((x, i) => (x.rank = i + 1)); return rows; }
const SERIES = [25, 18, 15, 12, 10, 8, 6, 4, 2, 1];
function settle(c: Career, e: CareerEvent, d: DisciplineId, rows: ResultRow[]) {
  const mult = { local: 0.2, regional: 0.5, national: 0.8, international: 1.5, exhibition: 0.3, worlds: 3, attempt: 0 }[e.kind];
  for (const w of rows) {
    const s = Math.round((SERIES[w.rank - 1] ?? 0) * mult * 10) / 10; if (s && w.pts > 0) c.standings[w.id] = Math.round(((c.standings[w.id] ?? 0) + s) * 10) / 10; if (!w.id) continue; const a = athlete(c, w.id)!; a.events++; if (w.rank === 1 && w.pts) { a.wins++; a.history.unshift(`Won ${DISCIPLINES[d].short} at ${e.name}`); a.history.length = Math.min(6, a.history.length); a.rep += 2; } if (w.rank < 4 && w.pts) a.podiums++;
    a.conf = clamp(a.conf + (w.card === 'white' ? 4 : -8), 5, 99);
    if (w.card === 'white' && w.rp > (a.pbs[d] ?? 0)) { a.pbs[d] = w.rp; const prev = c.records[d].world, lv = applyMark(c.records, d, w.rp, a, e.loc, c.day, e.kind === 'worlds'); const n = recordNews(c, lv.filter((x) => x !== 'location'), a, d, w.rp, prev, locById(e.loc).name); if (n) push(c, n); } else if (w.card === 'white') { const L = c.records[d].loc; if (!L[e.loc] || w.rp > L[e.loc].v) L[e.loc] = { v: w.rp, name: a.name, nat: a.nat, id: a.id, day: c.day }; }
  }
  if (rows[0]?.pts && e.kind !== 'local') push(c, { day: c.day, kind: 'result', text: `${rows[0].name} (${rows[0].nat}) wins ${DISCIPLINES[d].short} at ${e.name} with ${fmtMark(d, rows[0].rp)}` });
}
export function closeEvent(c: Career, e: CareerEvent, _r?: Rng) { for (const d of e.discs) if (!e.results[d]) { const rows = runField(c, e, d); e.results[d] = rows; settle(c, e, d, rows); } e.done = true; if (!e.entered) { e.results = Object.fromEntries(Object.entries(e.results).map(([k, v]) => [k, v!.slice(0, 5)])); } }

export interface DiveContext { mode: 'event' | 'quick' | 'attempt' | 'training' | 'practice'; event?: CareerEvent; loc: string; weather: string }
export interface Aftermath { records: RecordLevel[]; placement: number; rows: ResultRow[] | null; prize: number; rep: number; levelUp: string | null; gains: { a: AttrId; v: number }[]; achievements: string[]; sponsor: string[]; prevPb: number; news: string | null; rivals: string[] }
/** Everything a finished career dive changes. */
export function applyDive(c: Career, r: DiveResult, x: DiveContext): Aftermath {
  const d = r.discipline, D = DISCIPLINES[d], out: Aftermath = { records: [], placement: 0, rows: null, prize: 0, rep: 0, levelUp: null, gains: [], achievements: [], sponsor: [], prevPb: c.pbs[d] ?? 0, news: null, rivals: [] };
  const official = x.mode === 'event' || x.mode === 'attempt', ach = Math.round(r.achieved), clean = r.card === 'white'; const ss = c.stats;
  ss.dives++; ss.metres += D.axis === 'depth' ? r.maxDepth * 2 : D.axis === 'distance' ? r.maxDepth : 0; ss.perfectEq += r.marks.filter((m) => m.k === 'eq:Perfect').length; if (r.outcome === 'safety') ss.blackouts++;
  if (official) { if (clean) ss.whites++; else if (r.card === 'yellow') ss.yellows++; else ss.reds++; }
  if (clean && ach > out.prevPb) { c.pbs[d] = ach; out.records.push('pb'); }
  if (official && clean) { const prev = c.records[d].world; const lv = applyMark(c.records, d, ach, { id: 0, name: c.name, nat: c.nat }, x.loc, c.day, x.event?.kind === 'worlds'); out.records.push(...lv); const n = recordNews(c, lv, { id: 0, name: c.name, nat: c.nat }, d, ach, prev, locById(x.loc).name); if (n) { n.big = n.big || lv.includes('continental'); push(c, n); out.news = n.text; } if (lv.includes('world')) { ss.wrs++; out.rep += 14; out.prize += 12000; } if (lv.includes('continental') && !lv.includes('world')) { out.rep += 6; out.prize += 3000; } if (lv.includes('national')) { ss.nrs++; out.rep += 4; out.prize += 800; } if (lv.includes('championship')) out.prize += 2500; }
  const e = x.event;
  if (x.mode === 'event' && e && e.kind !== 'attempt') {
    const rows = runField(c, e, d); rows.push({ id: 0, name: c.name, nat: c.nat, ap: r.target, rp: ach, card: r.card, pts: r.points, note: r.outcome === 'safety' ? 'Safety' : r.outcome === 'early' ? 'Early turn' : r.outcome === 'missedTag' ? 'No tag' : r.penalty ? 'Penalty' : '', rank: 0 }); rank(rows); e.results[d] = rows; settle(c, e, d, rows); out.rows = rows; const me = rows.find((w) => w.id === 0)!; out.placement = me.rank; const k = KINDS[e.kind];
    if (me.pts > 0) { const share = [1, 0.55, 0.35, 0.18, 0.1][me.rank - 1] ?? 0; out.prize += Math.round(e.prize * share); if (me.rank === 1) { ss.wins++; out.rep += k.pts * 0.34 + 1; } if (me.rank <= 3) { ss.podiums++; out.rep += k.pts * 0.16 + 0.5; } if (clean) out.rep += 1 + k.pts * 0.04; } else out.rep -= 0.5;
    for (const w of rows) if (w.id && Math.abs(w.rank - me.rank) <= 2) { const v = (c.rivals[w.id] ??= { w: 0, l: 0, heat: 0 }); w.rank > me.rank ? v.w++ : v.l++; v.heat++; if (v.heat === 3) { const t = `A rivalry is building between ${c.name} and ${w.name}`; push(c, { day: c.day, kind: 'rival', text: t }); out.rivals.push(t); } }
    const en = e.entries.find((q) => q.disc === d); if (en) en.done = true; else e.entries.push({ disc: d, ap: r.target, done: true }); if (e.discs.every((q) => e.results[q])) e.done = true;
    if (e.kind === 'worlds' && me.rank === 1 && me.pts > 0) { ss.titles++; push(c, { day: c.day, kind: 'player', big: true, text: `${c.name} is the ${D.name} world champion` }); }
  } else if (x.mode === 'attempt' && e) { e.done = true; out.rep += clean ? 1.5 : 0; }
  // experience
  const q = clamp(0.35 + r.eqAcc * 0.35 + r.moveEff * 0.35) * (official ? 1.25 : 0.7) * (r.outcome === 'safety' ? 0.4 : 1), stretch = clamp(r.target / Math.max(12, out.prevPb || 14), 0.4, 1.25); const g = (a: AttrId, m: number) => { const v = gainAttr(c, a, m * q * stretch); if (v > 0.04) out.gains.push({ a, v }); };
  if (D.axis === 'depth') { g('eq', 0.5); g('pressure', 0.55); } g(d === 'CWT' || d === 'CWTB' || d === 'DYN' ? 'fin' : 'swim', 0.45); g('mental', 0.35); g('breath', 0.3); g('protocol', 0.35); if (clean) g('conf', 0.9); else c.attrs.conf = clamp(c.attrs.conf - 0.8, 1, 100); if (D.axis !== 'still') g('turn', 0.3);
  c.fatigue = clamp(c.fatigue + 12 + 16 * clamp(r.achieved / Math.max(20, capacity(avgAttr(c.attrs), d))) + (r.outcome === 'safety' ? 22 : 0), 0, 100);
  for (const id of Object.values(c.loadout)) if (id) c.wear[id] = clamp((c.wear[id] ?? 0) + 150 / (gearById(id)?.durability ?? 60), 0, 100);
  if (out.prize) earn(c, out.prize); if (official) { if (clean) out.sponsor.push(...sponsorTick(c, 'white', 1)); if (out.placement === 1 && r.points > 0) out.sponsor.push(...sponsorTick(c, 'win', 1)); if (out.placement && out.placement <= 3 && r.points > 0) out.sponsor.push(...sponsorTick(c, 'podium', 1)); }
  out.rep = Math.round(out.rep * 10) / 10; if (out.rep) out.levelUp = addRep(c, out.rep); out.achievements = checkAchievements(c); c.updated = Date.now(); return out;
}
export function logDive(c: Career, r: DiveResult, x: DiveContext, a: Aftermath, id: string): LogEntry { const l: LogEntry = { id, day: c.day, date: fmtDate(c.day, true), loc: x.loc, disc: r.discipline, mode: x.event?.name ?? { event: 'Event', quick: 'Quick dive', attempt: 'Record attempt', training: 'Training', practice: 'Practice dive' }[x.mode], target: r.target, achieved: Math.round(r.achieved), time: r.time, card: r.card, outcome: r.outcome, reasons: r.reasons, eqAcc: r.eqAcc, moveEff: r.moveEff, composure: r.composure, reserve: r.reserve, weather: x.weather, gear: Object.values(c.loadout).filter(Boolean) as string[], placement: a.placement, records: a.records, points: r.points }; c.log.unshift(l); if (c.log.length > 400) c.log.length = 400; return l; }
export const avgAttr = (a: Attrs) => ATTRS.reduce((s, k) => s + a[k], 0) / ATTRS.length;
export const suggest = (c: Career, d: DisciplineId) => { const pb = c.pbs[d]; const D = DISCIPLINES[d], cap = capacity(avgAttr(c.attrs), d); return Math.max(D.min, Math.round((pb ? Math.min(pb * 1.02, cap * 0.92) : cap * 0.55) / D.step) * D.step); };
export const maxAnnounce = (c: Career | null, d: DisciplineId, loc: string) => { const D = DISCIPLINES[d], w = D.axis === 'depth' ? locById(loc).maxDepth : 9999; if (!c) return Math.min(w, Math.round(D.wr * 1.25)); const pb = c.pbs[d] ?? 0; return Math.min(w, Math.max(Math.round(pb * 1.3 + (D.axis === 'depth' ? 8 : D.wr * 0.08)), Math.round(capacity(avgAttr(c.attrs), d) * 1.1))); };
export function scheduleAttempt(c: Career, disc: DisciplineId, loc: string, day: number): CareerEvent { const e: CareerEvent = { id: `a${c.season}-${uid()}`, name: `Record attempt: ${DISCIPLINES[disc].short}`, kind: 'attempt', loc, day, discs: [disc], fee: KINDS.attempt.fee, prize: 0, level: KINDS.attempt.level, field: [], entered: true, entries: [], results: {}, done: false, weather: 'clear', time: 'morning' }; c.money -= entryCost(c, e); c.events.push(e); c.events.sort((a, b) => a.day - b.day); return e; }

// ---------- training
export interface DrillDef { id: string; name: string; attrs: AttrId[]; fee: number; load: number; level: number; blurb: string; kind: 'pool' | 'rhythm' | 'eq' | 'course' | 'fins' | 'glide' | 'targets' | 'turns' | 'focus' | 'starts' }
export const DRILLS: DrillDef[] = [
  { id: 'pool', name: 'Pool swimming', attrs: ['swim', 'endur', 'o2eff'], fee: 15, load: 16, level: 1, kind: 'pool', blurb: 'A length, a wall and a push back. Rhythm and a clean turn.' }, { id: 'rhythm', name: 'Rhythm training', attrs: ['breath', 'mental'], fee: 0, load: 6, level: 1, kind: 'rhythm', blurb: 'A longer, trickier version of the surface ring.' },
  { id: 'eq', name: 'Equalization timing', attrs: ['eq', 'flex', 'pressure'], fee: 20, load: 9, level: 1, kind: 'eq', blurb: 'Ride a slow sled. Nothing to do but equalize.' }, { id: 'course', name: 'Obstacle course', attrs: ['coord', 'swim', 'flex'], fee: 25, load: 15, level: 2, kind: 'course', blurb: 'Swim through every ring against the clock.' },
  { id: 'fins', name: 'Fin technique', attrs: ['fin', 'endur'], fee: 15, load: 14, level: 1, kind: 'fins', blurb: 'Thirty strokes. Only the timing counts.' }, { id: 'glide', name: 'Streamlining', attrs: ['stream', 'pressure'], fee: 20, load: 9, level: 2, kind: 'glide', blurb: 'Freefall in a current. Hold the line on the rope.' },
  { id: 'targets', name: 'Target collection', attrs: ['coord', 'breath', 'conf'], fee: 20, load: 14, level: 2, kind: 'targets', blurb: 'Gather the tags from the pool floor.' }, { id: 'turns', name: 'Turnaround drills', attrs: ['turn', 'coord'], fee: 15, load: 11, level: 1, kind: 'turns', blurb: 'Short dives to a shallow plate. Sharp turns.' },
  { id: 'focus', name: 'Mental concentration', attrs: ['mental', 'conf', 'recovery'], fee: 0, load: 5, level: 1, kind: 'focus', blurb: 'Keep the drifting light centred.' }, { id: 'starts', name: 'Competition starts', attrs: ['protocol', 'conf', 'coord'], fee: 10, load: 7, level: 1, kind: 'starts', blurb: 'Rhythm, entry and surface sequence under the clock.' },
];
export function applyDrill(c: Career, d: DrillDef, score: number): { gains: { a: AttrId; v: number }[]; coach: string; achievements: string[] } {
  const co = COACHES.find((x) => x.id === c.coach) ?? COACHES[0], gains: { a: AttrId; v: number }[] = []; const s = 0.25 + score * 0.95; d.attrs.forEach((a, i) => { const v = gainAttr(c, a, s * [0.95, 0.6, 0.45][i] * (1 + (co.focus.includes(a) ? co.bonus : 0))); gains.push({ a, v }); });
  c.fatigue = clamp(c.fatigue + d.load, 0, 100); c.money -= d.fee + co.fee; c.stats.trained++; c.xpToday = true;
  const lines = score > 0.85 ? ['Exactly that. Remember how it felt.', 'Nothing to correct today.'] : score > 0.6 ? ['Good. The middle part still rushes.', 'Better than last time. Smooth out the ends.'] : ['Slow it down. The timing comes before the effort.', 'You are chasing the ring. Let it come to you.']; return { gains, coach: co.id === 'none' ? lines[0] : `${co.name}: "${lines[c.stats.trained % 2]}"`, achievements: checkAchievements(c) };
}
// ---------- sponsors
export function sponsorTick(c: Career, t: string, n: number): string[] { const out: string[] = []; for (const k of c.contracts) { const s = SPONSORS.find((x) => x.id === k.id)!; if (k.done || s.goal.t !== t) continue; k.progress += n; if (k.progress >= s.goal.n) { k.done = true; earn(c, s.bonus); addRep(c, 2); c.sponsorsDone.push(s.id); if (s.exclusive && !c.owned.includes(s.exclusive)) c.owned.push(s.exclusive); out.push(`${s.name}: goal met, ${money(s.bonus)} bonus${s.exclusive ? ' and exclusive gear' : ''}`); push(c, { day: c.day, kind: 'player', text: `${c.name} fulfils the ${s.name} contract` }); } } return out; }
export function signSponsor(c: Career, id: string): string | null { const s = SPONSORS.find((x) => x.id === id)!; if (c.contracts.length >= 2) return 'You can hold two contracts at a time'; if (c.level < s.level || c.rep < s.rep) return `Needs level ${s.level} and ${s.rep} reputation`; if (c.contracts.some((k) => k.id === id)) return 'Already signed'; c.contracts.push({ id, progress: 0, until: c.day + s.weeks * 7, done: false }); return null; }
// ---------- achievements
export const ACHIEVEMENTS: { id: string; name: string; text: string; test: (c: Career) => boolean }[] = [
  { id: 'first', name: 'First Breath', text: 'Finish a dive', test: (c) => c.stats.dives >= 1 }, { id: 'white', name: 'White Card', text: 'Earn a white card', test: (c) => c.stats.whites >= 1 }, { id: 'd30', name: 'Thirty', text: 'Reach 30 m', test: (c) => best(c) >= 30 }, { id: 'd50', name: 'Half a Hundred', text: 'Reach 50 m', test: (c) => best(c) >= 50 }, { id: 'd100', name: 'Triple Digits', text: 'Reach 100 m on your own power', test: (c) => best(c) >= 100 },
  { id: 'win', name: 'Top Step', text: 'Win an event', test: (c) => c.stats.wins >= 1 }, { id: 'win10', name: 'Serial Winner', text: 'Win 10 events', test: (c) => c.stats.wins >= 10 }, { id: 'nr', name: 'Flag Bearer', text: 'Break a national record', test: (c) => c.stats.nrs >= 1 }, { id: 'wr', name: 'One Breath', text: 'Break a world record', test: (c) => c.stats.wrs >= 1 }, { id: 'wr5', name: 'Untouchable', text: 'Break 5 world records', test: (c) => c.stats.wrs >= 5 }, { id: 'title', name: 'Champion', text: 'Win a world title or series', test: (c) => c.stats.titles >= 1 },
  { id: 'eq100', name: 'Soft Ears', text: '100 perfect equalizations', test: (c) => c.stats.perfectEq >= 100 }, { id: 'eq1000', name: 'Second Nature', text: '1,000 perfect equalizations', test: (c) => c.stats.perfectEq >= 1000 }, { id: 'km', name: 'Vertical Kilometre', text: 'Swim 1 km in total', test: (c) => c.stats.metres >= 1000 }, { id: 'km10', name: 'Ten Down', text: 'Swim 10 km in total', test: (c) => c.stats.metres >= 10000 },
  { id: 'train25', name: 'Homework', text: '25 training sessions', test: (c) => c.stats.trained >= 25 }, { id: 'train100', name: 'Grindstone', text: '100 training sessions', test: (c) => c.stats.trained >= 100 }, { id: 'j5', name: 'Naturalist', text: 'Photograph 5 species', test: (c) => Object.keys(c.journal).length >= 5 }, { id: 'jall', name: 'Field Guide', text: 'Photograph every species', test: (c) => Object.keys(c.journal).length >= 15 }, { id: 'find5', name: 'Beachcomber', text: 'Find 5 hidden relics', test: (c) => c.finds.length >= 5 }, { id: 'find36', name: 'Archaeologist', text: 'Find every hidden relic', test: (c) => c.finds.length >= 36 },
  { id: 'rich', name: 'Fully Funded', text: 'Hold $50,000', test: (c) => c.money >= 50000 }, { id: 'all', name: 'Complete Athlete', text: 'Set a mark in all seven disciplines', test: (c) => DISC_LIST.every((d) => (c.pbs[d.id] ?? 0) > 0) }, { id: 's5', name: 'Long Haul', text: 'Reach season 5', test: (c) => c.season >= 5 }, { id: 'legend', name: 'Living Legend', text: 'Reach the top career level', test: (c) => c.level >= 10 },
];
const best = (c: Career) => Math.max(0, ...(['CWTB', 'CWT', 'FIM', 'CNF'] as DisciplineId[]).map((d) => c.pbs[d] ?? 0));
export function checkAchievements(c: Career): string[] { const out: string[] = []; for (const a of ACHIEVEMENTS) if (!c.achievements[a.id] && a.test(c)) { c.achievements[a.id] = c.day + 1; out.push(a.name); } return out; }
export { LOCATIONS };
