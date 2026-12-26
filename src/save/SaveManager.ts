import { hashStr } from '../core/rng';
import { SCHEMA } from '../career/career';
import type { Career } from '../career/types';
import type { DisciplineId } from '../sim/types';
import { db } from './db';
export const SLOTS = 4;
export interface Envelope { app: 'one-breath'; schema: number; sum: number; body: string }
export interface SlotInfo { slot: number; career: Career | null; state: 'empty' | 'ok' | 'recovered' | 'damaged' }
export const seal = (c: Career): Envelope => { const body = JSON.stringify(c); return { app: 'one-breath', schema: SCHEMA, sum: hashStr(body), body }; };
/** Older saves are walked forward one version at a time. */
const MIGRATE: Record<number, (c: any) => void> = { 1: (c) => { c.finds ??= []; c.rivals ??= {}; c.v = 2; }, 2: (c) => { c.achievements ??= {}; c.history ??= []; c.contracts ??= []; c.sponsorsDone ??= []; c.v = 3; } };
export function unseal(e: unknown): Career {
  const x = e as Envelope; if (!x || x.app !== 'one-breath' || typeof x.body !== 'string') throw new Error('This is not a ONE BREATH save.'); if (hashStr(x.body) !== x.sum) throw new Error('This save is damaged: its checksum does not match.'); if (x.schema > SCHEMA) throw new Error('This save comes from a newer version of the game.');
  const c = JSON.parse(x.body); let g = 0; while ((c.v ?? 1) < SCHEMA && g++ < 20) { const m = MIGRATE[c.v ?? 1]; if (!m) throw new Error('This save is too old to open.'); m(c); } if (!c.attrs || !c.athletes || !c.records || !c.events) throw new Error('This save is missing career data.'); return c as Career;
}
const ls = { get(k: string) { try { return localStorage.getItem(k); } catch { return null; } }, set(k: string, v: string) { try { localStorage.setItem(k, v); return true; } catch { return false; } }, del(k: string) { try { localStorage.removeItem(k); } catch { /* unavailable */ } } };
const key = (s: number) => `career-${s}`; let chain: Promise<unknown> = Promise.resolve();
export const saves = {
  /** Writes the previous good copy to a backup key first, then the new one, and mirrors a marker for the menu. */
  write(slot: number, c: Career): Promise<boolean> {
    c.updated = Date.now(); const env = seal(c);
    const job = chain.then(async () => { const old = await db.get<Envelope>('kv', key(slot)); if (old && hashStr(old.body) === old.sum) await db.set('kv', key(slot) + '-bak', old); const ok = await db.set('kv', key(slot), env); if (!ok) ls.set('ob-' + key(slot), JSON.stringify(env)); ls.set('ob-last', String(slot)); return ok; }); chain = job.catch(() => 0); return job;
  },
  async read(slot: number): Promise<SlotInfo> {
    const main = await db.get<Envelope>('kv', key(slot)); const alt = ls.get('ob-' + key(slot)); if (!main && !alt) return { slot, career: null, state: 'empty' };
    try { return { slot, career: unseal(main ?? JSON.parse(alt!)), state: 'ok' }; } catch { try { const b = await db.get<Envelope>('kv', key(slot) + '-bak'); return { slot, career: unseal(b), state: 'recovered' }; } catch { return { slot, career: null, state: 'damaged' }; } }
  },
  async all() { const out: SlotInfo[] = []; for (let i = 0; i < SLOTS; i++) out.push(await this.read(i)); return out; },
  async erase(slot: number) { await db.del('kv', key(slot)); await db.del('kv', key(slot) + '-bak'); ls.del('ob-' + key(slot)); },
  last() { const v = ls.get('ob-last'); return v === null ? -1 : +v; },
  exportFile(c: Career) { const blob = new Blob([JSON.stringify(seal(c))], { type: 'application/json' }); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `one-breath-${c.name.replace(/[^\w-]+/g, '-')}-s${c.season}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); },
  importText: (t: string) => { let j: unknown; try { j = JSON.parse(t); } catch { throw new Error('That file could not be read.'); } return unseal(j); },
};
// ---- settings and device-wide marks
export type Action = 'up' | 'down' | 'left' | 'right' | 'swim' | 'alt' | 'eq' | 'calm' | 'act' | 'return' | 'camera' | 'computer' | 'pause' | 'photo';
export interface Settings {
  quality: 'auto' | 'low' | 'medium' | 'high' | 'ultra'; hud: 'casual' | 'simulation' | 'immersive'; difficulty: 'relaxed' | 'amateur' | 'professional' | 'simulation'; fps: boolean;
  master: number; sfx: number; ambience: number; music: number; musicOn: boolean; sensitivity: number; invertY: boolean; vibration: number;
  colorblind: 'off' | 'protan' | 'deutan' | 'tritan'; reduceMotion: boolean; reduceDistortion: boolean; noFlash: boolean; softBlackout: boolean; textSize: number; timing: number; autoSwim: boolean; autoEq: boolean; subtitles: boolean; maskEdges: boolean;
  keys: Record<Action, string[]>; pad: Record<Action, number>; touch: { scale: number; opacity: number; left: boolean; pos: Record<string, [number, number]> }; noticeSeen: boolean;
}
export const DEFAULT_KEYS: Record<Action, string[]> = { up: ['KeyW'], down: ['KeyS'], left: ['KeyA'], right: ['KeyD'], swim: ['Space', 'ArrowLeft'], alt: ['ArrowRight', 'ShiftLeft'], eq: ['KeyE'], calm: ['KeyQ'], act: ['KeyF', 'Enter'], return: ['KeyR'], camera: ['KeyC'], computer: ['Tab'], pause: ['Escape', 'KeyP'], photo: ['KeyV'] };
/** Standard gamepad mapping: 0 A/Cross, 1 B/Circle, 2 X/Square, 3 Y/Triangle, 4 LB, 5 RB, 6 LT, 7 RT, 8 View, 9 Menu */
export const DEFAULT_PAD: Record<Action, number> = { up: 12, down: 13, left: 14, right: 15, swim: 0, alt: 7, eq: 2, calm: 6, act: 3, return: 1, camera: 5, computer: 4, pause: 9, photo: 8 };
export const DEFAULTS: Settings = { quality: 'auto', hud: 'casual', difficulty: 'amateur', fps: false, master: 0.9, sfx: 0.9, ambience: 0.8, music: 0.45, musicOn: true, sensitivity: 1, invertY: false, vibration: 0.8, colorblind: 'off', reduceMotion: false, reduceDistortion: false, noFlash: false, softBlackout: false, textSize: 1, timing: 1, autoSwim: false, autoEq: false, subtitles: true, maskEdges: true, keys: structuredClone(DEFAULT_KEYS), pad: { ...DEFAULT_PAD }, touch: { scale: 1, opacity: 0.85, left: false, pos: {} }, noticeSeen: false };
export function loadSettings(): Settings { const s = structuredClone(DEFAULTS); try { const j = JSON.parse(ls.get('ob-settings') ?? '{}'); for (const k of Object.keys(s) as (keyof Settings)[]) if (j[k] !== undefined && typeof j[k] === typeof s[k]) (s as any)[k] = typeof s[k] === 'object' ? { ...(s as any)[k], ...j[k] } : j[k]; } catch { /* defaults */ } if (typeof matchMedia !== 'undefined' && !ls.get('ob-settings') && matchMedia('(prefers-reduced-motion: reduce)').matches) { s.reduceMotion = true; s.reduceDistortion = true; } return s; }
export const saveSettings = (s: Settings) => ls.set('ob-settings', JSON.stringify(s));
export interface LocalMark { name: string; v: number; loc: string; when: number; diff: string }
export type Board = Partial<Record<DisciplineId, LocalMark[]>>;
export const loadBoard = (): Board => { try { return JSON.parse(ls.get('ob-board') ?? '{}'); } catch { return {}; } };
export const saveBoard = (b: Board) => ls.set('ob-board', JSON.stringify(b));
