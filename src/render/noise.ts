/** Seeded 3D gradient noise, about -1..1. */
export class Noise {
  private p = new Uint8Array(512);
  constructor(seed: number) { const a = new Uint8Array(256); for (let i = 0; i < 256; i++) a[i] = i; let s = seed >>> 0 || 1; for (let i = 255; i > 0; i--) { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; const j = s % (i + 1); const t = a[i]; a[i] = a[j]; a[j] = t; } for (let i = 0; i < 512; i++) this.p[i] = a[i & 255]; }
  n(x: number, y: number, z: number) {
    const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z); x -= X; y -= Y; z -= Z; const xi = X & 255, yi = Y & 255, zi = Z & 255, p = this.p; const u = x * x * x * (x * (x * 6 - 15) + 10), v = y * y * y * (y * (y * 6 - 15) + 10), w = z * z * z * (z * (z * 6 - 15) + 10);
    const g = (h: number, a: number, b: number, c: number) => { h &= 15; const q = h < 8 ? a : b, r = h < 4 ? b : h === 12 || h === 14 ? a : c; return (h & 1 ? -q : q) + (h & 2 ? -r : r); };
    const A = p[xi] + yi, B = p[xi + 1] + yi, AA = p[A] + zi, AB = p[A + 1] + zi, BA = p[B] + zi, BB = p[B + 1] + zi; const l = (a: number, b: number, t: number) => a + (b - a) * t;
    return l(l(l(g(p[AA], x, y, z), g(p[BA], x - 1, y, z), u), l(g(p[AB], x, y - 1, z), g(p[BB], x - 1, y - 1, z), u), v), l(l(g(p[AA + 1], x, y, z - 1), g(p[BA + 1], x - 1, y, z - 1), u), l(g(p[AB + 1], x, y - 1, z - 1), g(p[BB + 1], x - 1, y - 1, z - 1), u), v), w);
  }
  f(x: number, y: number, z: number, o = 4) { let a = 0.5, s = 0; for (let i = 0; i < o; i++) { s += a * this.n(x, y, z); x *= 2.03; y *= 2.01; z *= 2.05; a *= 0.5; } return s; }
  ridge(x: number, y: number, z: number, o = 3) { let a = 0.5, s = 0; for (let i = 0; i < o; i++) { s += a * (1 - Math.abs(this.n(x, y, z)) * 2); x *= 2.07; y *= 2.03; z *= 2.1; a *= 0.5; } return s; }
}
