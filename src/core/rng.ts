/** Small seeded generator (mulberry32). Every simulation and world uses one so runs can be repeated. */
export class Rng {
  constructor(public s: number) { this.s = (s >>> 0) || 1; }
  next(): number { let t = (this.s = (this.s + 0x6d2b79f5) >>> 0); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
  range(a: number, b: number) { return a + (b - a) * this.next(); }
  int(a: number, b: number) { return Math.floor(this.range(a, b + 1)); }
  pick<T>(a: readonly T[]): T { return a[Math.floor(this.next() * a.length)]; }
  gauss() { return Math.sqrt(-2 * Math.log(this.next() + 1e-9)) * Math.cos(6.283185 * this.next()); }
  chance(p: number) { return this.next() < p; }
}
export const hashStr = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };
