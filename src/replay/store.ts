import type { Marked, Sample } from '../sim/types';
import { db } from '../save/db';
import type { Replay, ReplayMeta } from './frames';
const KEEP = 8, FAV = 30, SERIES = 160;
/** Replays: newest eight kept automatically, favourites kept until removed. */
export const replays = {
  async index(): Promise<ReplayMeta[]> { return ((await db.get<ReplayMeta[]>('kv', 'replay-index')) ?? []).sort((a, b) => b.when - a.when); },
  async save(r: Replay) { await db.set('replays', r.meta.id, { m: r.meta, d: r.data.buffer }); const { events: _e, inputs: _i, ...lite } = r.meta; const ix = [{ ...lite, events: [], inputs: [] } as ReplayMeta, ...(await this.index()).filter((x) => x.id !== r.meta.id)]; const plain = ix.filter((x) => !x.fav); for (const x of plain.slice(KEEP)) { await db.del('replays', x.id); ix.splice(ix.indexOf(x), 1); } await db.set('kv', 'replay-index', ix); },
  async load(id: string): Promise<Replay | null> { const r = await db.get<{ m: ReplayMeta; d: ArrayBuffer }>('replays', id); return r ? { meta: r.m, data: new Float32Array(r.d) } : null; },
  async fav(id: string, on: boolean): Promise<string | null> { const ix = await this.index(), x = ix.find((q) => q.id === id); if (!x) return 'Replay not found'; if (on && ix.filter((q) => q.fav).length >= FAV) return `You can keep ${FAV} favourites`; x.fav = on; await db.set('kv', 'replay-index', ix); return null; },
  async remove(id: string) { await db.del('replays', id); await db.set('kv', 'replay-index', (await this.index()).filter((x) => x.id !== id)); },
  async bytes() { let n = 0; for (const k of await db.keys('replays')) n += (await db.get<{ d: ArrayBuffer }>('replays', k))?.d?.byteLength ?? 0; return n; },
  ghostKey: (owner: string, disc: string) => `ghost:${owner}:${disc}`,
  async saveGhost(owner: string, r: Replay) { await db.set('replays', this.ghostKey(owner, r.meta.disc), { m: { ...r.meta, events: [], inputs: [] }, d: r.data.buffer }); }, async ghost(owner: string, disc: string) { return this.load(this.ghostKey(owner, disc)); },
};
export const series = {
  async save(id: string, samples: Sample[], marks: Marked[]) { const rnd = (x: number) => Math.round(x * 100) / 100; await db.set('series', id, { s: samples.map((p) => [p.t, p.depth, p.v, p.hr, p.o2, p.co2, p.press, p.comp].map(rnd)), m: marks.map((m) => [rnd(m.t), rnd(m.depth), m.k]) }); const ids = ((await db.get<string[]>('kv', 'series-ids')) ?? []).filter((x) => x !== id); ids.push(id); while (ids.length > SERIES) await db.del('series', ids.shift()!); await db.set('kv', 'series-ids', ids); },
  async load(id: string): Promise<{ samples: Sample[]; marks: Marked[] } | null> { const r = await db.get<{ s: number[][]; m: [number, number, string][] }>('series', id); return r ? { samples: r.s.map(([t, depth, v, hr, o2, co2, press, comp]) => ({ t, depth, v, hr, o2, co2, press, comp })), marks: r.m.map(([t, depth, k]) => ({ t, depth, k })) } : null; },
};
