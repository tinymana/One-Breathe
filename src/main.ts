import './ui/styles.css';
import { Game } from './app/Game';
import { Screens } from './ui/screens';
import { saves } from './save/SaveManager';
const el = (id: string) => document.getElementById(id)!;
async function boot() {
  try { const g = new Game(el('gl') as HTMLCanvasElement, el('ui'), el('hud')); const u = new Screens(g, el('ui'), el('over')); const last = saves.last(); if (last >= 0) { const s = await saves.read(last); if (s.career) { g.career = s.career; g.slot = last; if (s.state === 'recovered') u.toast('Your last backup was restored', 'amber'); } else if (s.state === 'damaged') u.toast('The last career could not be read. Other slots are untouched.', 'amber'); } u.go('menu'); if (!g.settings.noticeSeen) u.notice(() => {}); (window as any).__game = g; el('boot')?.remove(); void navigator.storage?.persist?.().catch(() => false); }
  catch (e) { console.error(e); const b = el('boot'); b.textContent = /webgl/i.test(String(e)) ? 'ONE BREATH needs WebGL2. Try an up-to-date browser with hardware acceleration switched on.' : `The game could not start: ${(e as Error).message}`; b.style.padding = '24px'; }
}
void boot();
// Test hook used by tests/browser: lets the scripted player drive a live dive.
import { Bot } from './sim/bot';
(window as any).__Bot = Bot;
