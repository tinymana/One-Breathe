import type { DisciplineId } from './types';
export type StrokeKind = 'alt' | 'wave' | 'pull' | 'brass' | 'sled' | 'none';
export interface Discipline {
  id: DisciplineId; name: string; short: string; unit: 'm' | 's'; kind: StrokeKind; axis: 'depth' | 'distance' | 'still';
  /** seconds between ideal strokes, impulse per stroke, energy per stroke, drag coefficient */
  period: number; impulse: number; cost: number; drag: number;
  /** relative achievable depth, used for records and opponents */
  scale: number; wr: number; min: number; step: number; blurb: string; how: string;
}
export const DISCIPLINES: Record<DisciplineId, Discipline> = {
  CWTB: { id: 'CWTB', name: 'Constant Weight Bifins', short: 'Bifins', unit: 'm', kind: 'alt', axis: 'depth', period: 0.92, impulse: 1.3, cost: 1.0, drag: 0.42, scale: 0.92, wr: 121, min: 8, step: 1, blurb: 'Two fins, alternating legs. The classic.', how: 'Tap SWIM each time the ring closes. Legs alternate on their own.' },
  CWT: { id: 'CWT', name: 'Constant Weight Monofin', short: 'Monofin', unit: 'm', kind: 'wave', axis: 'depth', period: 1.35, impulse: 2.25, cost: 1.42, drag: 0.40, scale: 1.0, wr: 132, min: 10, step: 1, blurb: 'One blade, one long wave through the whole body.', how: 'Hold SWIM to load the wave and release as the ring closes.' },
  FIM: { id: 'FIM', name: 'Free Immersion', short: 'Free Immersion', unit: 'm', kind: 'pull', axis: 'depth', period: 1.3, impulse: 1.8, cost: 1.08, drag: 0.42, scale: 1.0, wr: 130, min: 10, step: 1, blurb: 'No fins. Pull yourself down and up the rope.', how: 'Alternate the LEFT and RIGHT pull buttons as the ring closes.' },
  CNF: { id: 'CNF', name: 'Constant Weight No Fins', short: 'No Fins', unit: 'm', kind: 'brass', axis: 'depth', period: 2.15, impulse: 1.55, cost: 1.12, drag: 0.40, scale: 0.78, wr: 101, min: 8, step: 1, blurb: 'Bare hands and feet. The purest test of technique.', how: 'ARMS as the ring closes, then KICK as the second ring closes.' },
  DYN: { id: 'DYN', name: 'Dynamic Apnea', short: 'Dynamic', unit: 'm', kind: 'wave', axis: 'distance', period: 1.35, impulse: 1.45, cost: 1.0, drag: 0.40, scale: 2.35, wr: 312, min: 25, step: 5, blurb: 'Horizontal distance in the pool. Every wall is a turn.', how: 'Hold and release SWIM in rhythm. Hold your depth. Tap ACTION at each wall. RETURN surfaces.' },
  STA: { id: 'STA', name: 'Static Apnea', short: 'Static', unit: 's', kind: 'none', axis: 'still', period: 1, impulse: 0, cost: 0, drag: 1, scale: 4.9, wr: 655, min: 60, step: 15, blurb: 'A game of stillness. Keep the drifting mind centred.', how: 'Steer the drifting light back to centre. Tap CALM as each wave arrives. RETURN surfaces.' },
  NLT: { id: 'NLT', name: 'No Limits', short: 'No Limits', unit: 'm', kind: 'sled', axis: 'depth', period: 1, impulse: 0, cost: 0, drag: 0.3, scale: 1.62, wr: 214, min: 40, step: 2, blurb: 'Fictional sled exhibition. Ride a weight down, a lift bag up.', how: 'Hold SWIM to brake the sled. At the plate, hold ACTION to fill the bag. Hold SWIM to vent on the way up.' },
};
export const DISC_LIST = Object.values(DISCIPLINES);
export const fmtMark = (d: DisciplineId, v: number) => (DISCIPLINES[d].unit === 's' ? `${Math.floor(v / 60)}:${String(Math.floor(v % 60)).padStart(2, '0')}` : `${Math.round(v)} m`);
