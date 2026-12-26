import type { DisciplineId, GearStats } from '../sim/types';
export type GearSlot = 'wetsuit' | 'bifins' | 'monofin' | 'mask' | 'noseclip' | 'computer' | 'weight' | 'gloves' | 'lanyard' | 'cosmetic';
export const SLOT_NAMES: Record<GearSlot, string> = { wetsuit: 'Wetsuits', bifins: 'Bifins', monofin: 'Monofins', mask: 'Masks', noseclip: 'Nose clips', computer: 'Dive computers', weight: 'Weight belts', gloves: 'Gloves', lanyard: 'Competition equipment', cosmetic: 'Cosmetics' };
export interface GearItem { id: string; slot: GearSlot; name: string; maker: string; price: number; level: number; drag?: number; eff?: number; comfort?: number; handling?: number; visibility?: number; buoy?: number; durability: number; note: string; color?: number; accent?: number; sponsor?: string; look?: string }
const g = (id: string, slot: GearSlot, maker: string, name: string, price: number, level: number, durability: number, note: string, s: Partial<GearItem> = {}): GearItem => ({ id, slot, maker, name, price, level, durability, note, ...s });
/** drag/eff are percentages (negative drag is good). Others are points. All makers are fictional. */
export const GEAR: GearItem[] = [
  g('suit0', 'wetsuit', 'Pelagos', 'Club 3 mm', 0, 1, 70, 'Honest neoprene. Baggy at the knees.', { drag: 3, comfort: 1, color: 0x101418, accent: 0x5d6a72 }),
  g('suit1', 'wetsuit', 'Pelagos', 'Open Cell 3', 380, 2, 60, 'Soft open-cell lining, warm and easy to move in.', { drag: 0, comfort: 3, buoy: 1, color: 0x0f1317, accent: 0xe0641c }),
  g('suit2', 'wetsuit', 'Norrsken', 'Fjord 5', 640, 3, 80, 'Very warm. Extra float near the surface.', { drag: 2, comfort: 6, buoy: 3, color: 0x12202b, accent: 0x7fb4c9 }),
  g('suit3', 'wetsuit', 'Halcyon Works', 'Slipstream', 1450, 5, 45, 'Smoothskin panels cut drag. Tears easily.', { drag: -4, comfort: 2, color: 0x0b0d10, accent: 0xff7a1f }),
  g('suit4', 'wetsuit', 'Halcyon Works', 'Slipstream R', 3400, 7, 38, 'The record suit. Treat it kindly.', { drag: -7, comfort: 3, handling: 1, color: 0x08090c, accent: 0x18d3ee }),
  g('fin0', 'bifins', 'Pelagos', 'Trainer Plastic', 0, 1, 90, 'Indestructible and heavy.', { eff: -3, handling: 1, color: 0x15191c, accent: 0x53606a }),
  g('fin1', 'bifins', 'Corda', 'Glass 25', 420, 2, 70, 'Fibreglass snap for not much money.', { eff: 1, handling: 1, color: 0x1b2420, accent: 0x8fae4b }),
  g('fin2', 'bifins', 'Corda', 'Carbon 20', 980, 4, 55, 'Light carbon with a long, lazy flex.', { eff: 4, handling: 0, color: 0x14171a, accent: 0xff7a1f }),
  g('fin3', 'bifins', 'Aeterna', 'Volans', 2600, 7, 42, 'Stiff, fast and unforgiving of poor rhythm.', { eff: 8, handling: -1, drag: -1, color: 0x101214, accent: 0xffb347 }),
  g('mono0', 'monofin', 'Pelagos', 'School Mono', 0, 1, 80, 'A flat board with foot pockets.', { eff: -3, color: 0x14202a, accent: 0x4d7f9b }),
  g('mono1', 'monofin', 'Corda', 'Delta', 890, 3, 65, 'Angled pockets, balanced flex.', { eff: 2, handling: 1, color: 0x15181b, accent: 0xff7a1f }),
  g('mono2', 'monofin', 'Aeterna', 'Mobula', 2100, 5, 52, 'Wide tips and a smooth recovery.', { eff: 5, color: 0x0e1114, accent: 0x18d3ee }),
  g('mono3', 'monofin', 'Aeterna', 'Mobula Ti', 4600, 8, 45, 'Titanium spine. Built for one job.', { eff: 9, handling: -1, drag: -1, color: 0x0c0d0f, accent: 0xffc247 }),
  g('mask0', 'mask', 'Pelagos', 'Lagoon', 0, 1, 90, 'Big lenses, big volume.', { drag: 1, visibility: 2, look: 'wide' }),
  g('mask1', 'mask', 'Iris Optical', 'Micro', 160, 2, 75, 'Low volume, low profile.', { visibility: 3, comfort: 1, look: 'micro' }),
  g('mask2', 'mask', 'Iris Optical', 'Amber', 340, 4, 60, 'Tinted lenses lift contrast at depth.', { visibility: 6, comfort: 1, look: 'amber' }),
  g('mask3', 'mask', 'Iris Optical', 'Fluid Goggle', 720, 6, 45, 'Tiny lenses, almost no drag, narrow view.', { drag: -2, visibility: -1, comfort: 2, look: 'goggle' }),
  g('clip1', 'noseclip', 'Pelagos', 'Spring Clip', 45, 1, 60, 'Frees a hand during the descent.', { handling: 1, comfort: -1 }),
  g('clip2', 'noseclip', 'Halcyon Works', 'Carbon Clip', 210, 4, 60, 'Fitted to your nose. Barely there.', { handling: 3, comfort: 0, drag: -1 }),
  g('comp0', 'computer', 'Tidewell', 'T1', 0, 1, 95, 'Depth and time. That is all.', { look: 'basic' }),
  g('comp1', 'computer', 'Tidewell', 'T3 Apnea', 290, 2, 90, 'Adds depth alarms and vertical speed.', { visibility: 1, comfort: 1, look: 'mid' }),
  g('comp2', 'computer', 'Tidewell', 'Meridian', 880, 5, 85, 'Heart rate, compass and a bright display.', { visibility: 2, comfort: 3, look: 'pro' }),
  g('belt0', 'weight', 'Pelagos', 'Lead Belt', 0, 1, 95, 'Slides around if you let it.', { drag: 1, buoy: 0 }),
  g('belt1', 'weight', 'Corda', 'Neck Weight', 180, 3, 90, 'Weight where it helps alignment. Sinks sooner.', { handling: 1, buoy: -2 }),
  g('belt2', 'weight', 'Halcyon Works', 'Contour', 460, 5, 85, 'Low profile, easier return.', { drag: -1, handling: 1, buoy: 1 }),
  g('glove1', 'gloves', 'Norrsken', 'Grip 1.5', 70, 1, 50, 'Warm hands on a cold rope.', { comfort: 2, handling: 1, drag: 1 }),
  g('glove2', 'gloves', 'Norrsken', 'Second Skin', 240, 4, 40, 'Thin, tacky and slick through the water.', { comfort: 2, handling: 2 }),
  g('lan0', 'lanyard', 'Tidewell', 'Standard Lanyard', 0, 1, 95, 'Required by every safety team.', { drag: 1 }),
  g('lan1', 'lanyard', 'Tidewell', 'Glide Lanyard', 260, 3, 80, 'A roller carabiner that never snags.', { handling: 1 }),
  g('sled1', 'lanyard', 'Abyssal', 'Sled Service Kit', 900, 5, 60, 'Better brake pads and a cleaner bag valve for No Limits.', { handling: 3 }),
  g('cos1', 'cosmetic', 'Tiny Mana', 'Sunrise trim', 60, 1, 100, 'Changes the suit accent to warm orange.', { accent: 0xff7a1f }),
  g('cos2', 'cosmetic', 'Tiny Mana', 'Lagoon trim', 60, 1, 100, 'Changes the suit accent to cyan.', { accent: 0x18d3ee }),
  g('cos3', 'cosmetic', 'Tiny Mana', 'Signal trim', 60, 1, 100, 'Changes the suit accent to rescue yellow.', { accent: 0xf4d11f }),
  g('cos4', 'cosmetic', 'Tiny Mana', 'Champion gold', 900, 8, 100, 'Changes the suit accent to gold. Earned, not just bought.', { accent: 0xd9a520 }),
  // sponsor exclusives, granted by contracts
  g('xsuit', 'wetsuit', 'Blue Meridian', 'Team Suit', 0, 99, 60, 'Issued to Blue Meridian athletes.', { drag: -5, comfort: 4, color: 0x0a1a33, accent: 0x5fd0ff, sponsor: 'meridian' }),
  g('xfin', 'bifins', 'Kestrel', 'Prototype K', 0, 99, 50, 'Unmarked blades from the Kestrel lab.', { eff: 7, handling: 1, color: 0x111111, accent: 0xff3d2e, sponsor: 'kestrel' }),
  g('xmono', 'monofin', 'Osprey Labs', 'Factory Mono', 0, 99, 50, 'Hand-laid at the factory.', { eff: 7, handling: 1, color: 0x101318, accent: 0xa7ff5a, sponsor: 'osprey' }),
];
export const gearById = (id: string) => GEAR.find((x) => x.id === id);
export const STARTER = ['suit0', 'fin0', 'mono0', 'mask0', 'comp0', 'belt0', 'lan0'];
export type Loadout = Partial<Record<GearSlot, string>>;
export const DEFAULT_LOADOUT: Loadout = { wetsuit: 'suit0', bifins: 'fin0', monofin: 'mono0', mask: 'mask0', computer: 'comp0', weight: 'belt0', lanyard: 'lan0' };
const USES: Record<DisciplineId, GearSlot[]> = { CWTB: ['bifins'], CWT: ['monofin'], FIM: ['gloves'], CNF: [], DYN: ['monofin'], STA: [], NLT: ['gloves'] };
/** Folds a loadout into the numbers the simulation reads. Worn-out gear loses its benefits. */
export function gearStats(l: Loadout, wear: Record<string, number>, d: DisciplineId): GearStats {
  let drag = 0, eff = 0, comfort = 0, handling = 0, visibility = 0, buoy = 0;
  for (const [slot, id] of Object.entries(l) as [GearSlot, string][]) {
    const it = gearById(id); if (!it) continue; if (['bifins', 'monofin', 'gloves'].includes(slot) && !USES[d].includes(slot)) continue; if (id === 'sled1' && d !== 'NLT') continue;
    const w = wear[id] ?? 0, k = w > 60 ? 1 - (w - 60) / 55 : 1, good = (x: number, positive: boolean) => (positive ? x * k : x) + (positive ? 0 : 0);
    const dr = it.drag ?? 0; drag += dr < 0 ? dr * k : dr; const e = it.eff ?? 0; eff += good(e, e > 0); comfort += (it.comfort ?? 0) * k; handling += (it.handling ?? 0) * k; visibility += it.visibility ?? 0; buoy += it.buoy ?? 0; if (w > 80) { drag += 2; comfort -= 2; }
  }
  return { drag: 1 + drag * 0.012, eff: 1 + eff * 0.012, comfort, handling, visibility, buoy };
}
