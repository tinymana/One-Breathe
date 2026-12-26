import type { AttrId, Attrs, Card, DifficultyId, DisciplineId, Outcome } from '../sim/types';
import type { Loadout } from '../data/equipment';
import type { WeatherId, TimeId } from '../data/locations';
export type Personality = 'technician' | 'chaser' | 'rookie' | 'veteran' | 'favorite' | 'steady';
export const PERSONALITY: Record<Personality, { name: string; risk: number; rely: number; line: string }> = {
  technician: { name: 'Conservative technician', risk: 0.84, rely: 1.5, line: 'Announces what they know they can do.' }, chaser: { name: 'Aggressive record chaser', risk: 1.0, rely: 0.7, line: 'White card or nothing.' },
  rookie: { name: 'Naturally gifted rookie', risk: 0.95, rely: 0.85, line: 'Improving by the week.' }, veteran: { name: 'Veteran champion', risk: 0.9, rely: 1.35, line: 'Has seen every kind of day at sea.' },
  favorite: { name: 'Inconsistent crowd favourite', risk: 0.96, rely: 0.55, line: 'Brilliant or absent.' }, steady: { name: 'Steady competitor', risk: 0.9, rely: 1.05, line: 'Turns up, does the work.' },
};
export type Marks = Partial<Record<DisciplineId, number>>;
export interface Athlete { id: number; name: string; nat: string; age: number; seed: number; spec: DisciplineId; pers: Personality; skill: number; pot: number; form: number; conf: number; rep: number; pbs: Marks; wins: number; podiums: number; events: number; history: string[]; retired?: boolean }
export interface Rec { v: number; name: string; nat: string; id: number; day: number }
export interface DiscRecords { world: Rec; champ: Rec | null; cont: Record<string, Rec>; nat: Record<string, Rec>; loc: Record<string, Rec> }
export type Records = Record<DisciplineId, DiscRecords>;
export type RecordLevel = 'pb' | 'location' | 'national' | 'continental' | 'championship' | 'world';
export interface ResultRow { id: number; name: string; nat: string; ap: number; rp: number; card: Card; pts: number; note: string; rank: number }
export interface EventEntry { disc: DisciplineId; ap: number; done: boolean }
export type EventKind = 'local' | 'regional' | 'national' | 'international' | 'exhibition' | 'worlds' | 'attempt';
export interface CareerEvent { id: string; name: string; kind: EventKind; loc: string; day: number; discs: DisciplineId[]; fee: number; prize: number; level: number; field: number[]; entered: boolean; entries: EventEntry[]; results: Partial<Record<DisciplineId, ResultRow[]>>; done: boolean; weather: WeatherId; time: TimeId; attempt?: { disc: DisciplineId; level: RecordLevel } }
export interface PlayerLook { skin: number; build: number; hair: number; suit: number; accent: number }
export interface Contract { id: string; progress: number; until: number; done: boolean }
export interface LogEntry { id: string; day: number; date: string; loc: string; disc: DisciplineId; mode: string; target: number; achieved: number; time: number; card: Card; outcome: Outcome; reasons: string[]; eqAcc: number; moveEff: number; composure: number; reserve: number; weather: string; gear: string[]; placement: number; records: RecordLevel[]; points: number; fav?: boolean; replay?: boolean }
export interface NewsItem { day: number; text: string; kind: 'record' | 'result' | 'player' | 'transfer' | 'rival'; big?: boolean }
export interface Career {
  v: number; id: string; created: number; updated: number; playSecs: number; difficulty: DifficultyId; seed: number;
  name: string; nat: string; background: string; look: PlayerLook; attrs: Attrs; day: number; money: number; rep: number; level: number; fatigue: number; xpToday: boolean; loc: string;
  pbs: Marks; owned: string[]; loadout: Loadout; wear: Record<string, number>; coach: string;
  athletes: Athlete[]; nextId: number; records: Records; events: CareerEvent[]; standings: Record<string, number>; season: number; rivals: Record<string, { w: number; l: number; heat: number }>;
  contracts: Contract[]; sponsorsDone: string[]; news: NewsItem[]; log: LogEntry[]; journal: Record<string, { day: number; loc: string; photo?: string; best: number }>; finds: string[]; achievements: Record<string, number>;
  stats: { dives: number; whites: number; yellows: number; reds: number; wins: number; podiums: number; wrs: number; nrs: number; metres: number; perfectEq: number; trained: number; earned: number; blackouts: number; titles: number };
  history: { season: number; rank: number; points: number; wins: number }[];
}
export type { AttrId };
