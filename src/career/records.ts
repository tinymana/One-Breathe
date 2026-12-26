import { nation } from '../data/people';
import { DISC_LIST, DISCIPLINES, fmtMark } from '../sim/disciplines';
import type { DisciplineId } from '../sim/types';
import type { Athlete, Career, NewsItem, Rec, RecordLevel, Records } from './types';
export function initialRecords(field: Athlete[]): Records {
  const out = {} as Records;
  for (const d of DISC_LIST) {
    const R = { world: null as unknown as Rec, champ: null as Rec | null, cont: {}, nat: {}, loc: {} } as Records[DisciplineId];
    for (const a of field) { const v = a.pbs[d.id] ?? 0, rec: Rec = { v, name: a.name, nat: a.nat, id: a.id, day: 0 }; if (!R.world || v > R.world.v) R.world = rec; const c = nation(a.nat).cont; if (!R.cont[c] || v > R.cont[c].v) R.cont[c] = rec; if (!R.nat[a.nat] || v > R.nat[a.nat].v) R.nat[a.nat] = rec; }
    R.champ = { ...R.world, v: Math.floor(R.world.v * 0.96) }; out[d.id] = R;
  }
  return out;
}
export const LEVEL_NAME: Record<RecordLevel, string> = { pb: 'Personal best', location: 'Location record', national: 'National record', continental: 'Continental record', championship: 'Championship record', world: 'World record' };
/** Writes a validated mark into every table it beats and returns the levels broken, lowest first. */
export function applyMark(R: Records, d: DisciplineId, v: number, who: { id: number; name: string; nat: string }, loc: string, day: number, champs: boolean): RecordLevel[] {
  const t = R[d], out: RecordLevel[] = [], rec: Rec = { v, name: who.name, nat: who.nat, id: who.id, day }, cont = nation(who.nat).cont;
  if (!t.loc[loc] || v > t.loc[loc].v) { t.loc[loc] = rec; out.push('location'); }
  if (!t.nat[who.nat] || v > t.nat[who.nat].v) { t.nat[who.nat] = rec; out.push('national'); }
  if (!t.cont[cont] || v > t.cont[cont].v) { t.cont[cont] = rec; out.push('continental'); }
  if (champs && (!t.champ || v > t.champ.v)) { t.champ = rec; out.push('championship'); }
  if (v > t.world.v) { t.world = rec; out.push('world'); }
  return out;
}
export function recordNews(c: Career, levels: RecordLevel[], who: { id: number; name: string; nat: string }, d: DisciplineId, v: number, prev: Rec | null, locName: string): NewsItem | null {
  const m = fmtMark(d, v), D = DISCIPLINES[d].name, you = who.id === 0;
  if (levels.includes('world')) return { day: c.day, kind: 'record', big: true, text: prev && prev.id === 0 && !you ? `${who.name} takes ${c.name}'s ${D} world record with ${m} at ${locName}` : `WORLD RECORD: ${who.name} (${who.nat}) reaches ${m} in ${D} at ${locName}` };
  if (levels.includes('championship')) return { day: c.day, kind: 'record', text: `${who.name} sets a championship record of ${m} in ${D}` };
  if (levels.includes('continental')) return { day: c.day, kind: 'record', text: `${who.name} sets a new ${nation(who.nat).cont} record in ${D}: ${m}` };
  if (levels.includes('national')) return { day: c.day, kind: you ? 'player' : 'record', text: `${who.name} raises the ${nation(who.nat).name} ${D} record to ${m}` };
  return null;
}
