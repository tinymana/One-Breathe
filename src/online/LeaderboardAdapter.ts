import type { DisciplineId } from '../sim/types';
import { loadBoard, saveBoard, type LocalMark } from '../save/SaveManager';
/** The one interface a future backend has to implement. The game ships with the device-only adapter and never invents online players. */
export interface LeaderboardAdapter { readonly id: string; readonly online: boolean; submit(d: DisciplineId, m: LocalMark): Promise<number>; top(d: DisciplineId, n: number): Promise<LocalMark[]> }
export class LocalLeaderboard implements LeaderboardAdapter {
  readonly id = 'local'; readonly online = false;
  async submit(d: DisciplineId, m: LocalMark) { const b = loadBoard(), l = (b[d] ??= []); l.push(m); l.sort((a, c) => c.v - a.v); l.length = Math.min(l.length, 20); saveBoard(b); return l.indexOf(m) + 1; }
  async top(d: DisciplineId, n: number) { return (loadBoard()[d] ?? []).slice(0, n); }
}
/** Example shape for a REST backend. Not used by default; see docs/ONLINE.md. */
export class HttpLeaderboard implements LeaderboardAdapter {
  readonly id = 'http'; readonly online = true; constructor(private url: string, private token = '') {}
  private h() { return { 'content-type': 'application/json', ...(this.token ? { authorization: `Bearer ${this.token}` } : {}) }; }
  async submit(d: DisciplineId, m: LocalMark) { const r = await fetch(`${this.url}/marks/${d}`, { method: 'POST', headers: this.h(), body: JSON.stringify(m) }); if (!r.ok) throw new Error(`Leaderboard ${r.status}`); return (await r.json()).rank as number; }
  async top(d: DisciplineId, n: number) { const r = await fetch(`${this.url}/marks/${d}?limit=${n}`, { headers: this.h() }); if (!r.ok) throw new Error(`Leaderboard ${r.status}`); return (await r.json()) as LocalMark[]; }
}
export const leaderboard: LeaderboardAdapter = new LocalLeaderboard();
