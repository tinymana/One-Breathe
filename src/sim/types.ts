export type DisciplineId = 'CWTB' | 'CWT' | 'FIM' | 'CNF' | 'DYN' | 'STA' | 'NLT';
export const DEPTH_DISCIPLINES: DisciplineId[] = ['CWTB', 'CWT', 'FIM', 'CNF', 'NLT'];

export const ATTRS = ['breath', 'o2eff', 'eq', 'pressure', 'swim', 'fin', 'stream', 'mental', 'conf', 'recovery', 'flex', 'endur', 'coord', 'turn', 'protocol'] as const;
export type AttrId = (typeof ATTRS)[number];
export type Attrs = Record<AttrId, number>;
export const ATTR_NAMES: Record<AttrId, string> = {
  breath: 'Breath capacity', o2eff: 'Oxygen efficiency', eq: 'Equalization', pressure: 'Pressure adaptation', swim: 'Swimming efficiency', fin: 'Fin technique',
  stream: 'Streamlining', mental: 'Mental composure', conf: 'Confidence', recovery: 'Recovery', flex: 'Flexibility', endur: 'Endurance', coord: 'Coordination', turn: 'Turnaround technique', protocol: 'Surface protocol',
};
export const flatAttrs = (v: number): Attrs => Object.fromEntries(ATTRS.map((a) => [a, v])) as Attrs;

export type DifficultyId = 'relaxed' | 'amateur' | 'professional' | 'simulation';
export interface Difficulty { name: string; window: number; harsh: number; ai: number; assist: number; failsAllowed: number; hint: string }
export const DIFFICULTY: Record<DifficultyId, Difficulty> = {
  relaxed: { name: 'Relaxed', window: 1.55, harsh: 0.6, ai: 0.9, assist: 0.75, failsAllowed: 6, hint: 'Wide timing, gentle consequences, strong alignment help.' },
  amateur: { name: 'Amateur', window: 1.2, harsh: 0.85, ai: 0.97, assist: 0.35, failsAllowed: 4, hint: 'Forgiving timing with some alignment help.' },
  professional: { name: 'Professional', window: 1.0, harsh: 1.0, ai: 1.0, assist: 0.1, failsAllowed: 3, hint: 'The intended challenge.' },
  simulation: { name: 'Simulation', window: 0.82, harsh: 1.2, ai: 1.03, assist: 0, failsAllowed: 3, hint: 'Tight timing, no help, little information.' },
};

/** Totals contributed by the equipped gear. 1 = neutral for multipliers, 0 = neutral for offsets. */
export interface GearStats { drag: number; eff: number; comfort: number; handling: number; visibility: number; buoy: number }
export const NEUTRAL_GEAR: GearStats = { drag: 1, eff: 1, comfort: 0, handling: 0, visibility: 0, buoy: 0 };

export interface Assists { autoSwim: boolean; autoEq: boolean; timing: number }

export interface DiveConfig {
  discipline: DisciplineId;
  target: number;
  attrs: Attrs;
  gear: GearStats;
  difficulty: DifficultyId;
  assists: Assists;
  seed: number;
  /** lateral current, m/s */
  current: number;
  /** surface chop 0..1 */
  waves: number;
  /** water clarity / cold / dark modifier on composure 0..1 */
  gloom: number;
  personalBest: number;
  /** athlete fatigue carried in from the career, 0..100 */
  fatigue: number;
  training?: boolean;
  /** skip breathing and entry (used by drills) */
  quickStart?: boolean;
}

export interface SimInput {
  /** held state */
  moveX: number; moveY: number;
  swim: boolean; swimP: boolean; swimR: boolean;
  alt: boolean; altP: boolean;
  eqP: boolean; calmP: boolean;
  act: boolean; actP: boolean;
  returnP: boolean;
}
export const noInput = (): SimInput => ({ moveX: 0, moveY: 0, swim: false, swimP: false, swimR: false, alt: false, altP: false, eqP: false, calmP: false, act: false, actP: false, returnP: false });

export type Phase = 'breathe' | 'entry' | 'descent' | 'plate' | 'turn' | 'ascent' | 'protocol' | 'blackout' | 'done';
export type Grade = 'Perfect' | 'Good' | 'Early' | 'Late' | 'Failed' | 'Blocked';
export type Card = 'white' | 'yellow' | 'red';
export type Outcome = 'clean' | 'penalty' | 'disqualified' | 'early' | 'missedTag' | 'safety';

export type SimEvent =
  | { t: 'phase'; phase: Phase }
  | { t: 'beat'; grade: Grade; err: number }
  | { t: 'entry'; q: number; step: number }
  | { t: 'stroke'; grade: Grade; side: number; q: number }
  | { t: 'eq'; grade: Grade; p: number }
  | { t: 'calm'; ok: boolean; absorbed: boolean }
  | { t: 'contraction'; power: number }
  | { t: 'freefall'; on: boolean }
  | { t: 'tag'; ok: boolean }
  | { t: 'bump' }
  | { t: 'turn'; q: number }
  | { t: 'wall'; q: number }
  | { t: 'safety'; depth: number }
  | { t: 'forced'; why: string }
  | { t: 'step'; ok: boolean; i: number }
  | { t: 'alarm'; depth: number }
  | { t: 'rope' }
  | { t: 'msg'; text: string };

export interface Sample { t: number; depth: number; v: number; hr: number; o2: number; co2: number; press: number; comp: number }
export interface Marked { t: number; depth: number; k: string }
export interface Feedback { good: boolean; text: string }

export interface DiveResult {
  discipline: DisciplineId; target: number; achieved: number; time: number;
  card: Card; outcome: Outcome; reasons: string[]; valid: boolean; points: number; penalty: number;
  eqAcc: number; moveEff: number; composure: number; reserve: number; prep: number; entry: number; turn: number; protocol: number;
  samples: Sample[]; marks: Marked[]; feedback: Feedback[]; maxDepth: number;
}
