import { noInput, type SimInput } from '../sim/types';
import type { Action, Settings } from '../save/SaveManager';
/** Merges keyboard, mouse, gamepad and touch into one set of held / pressed actions. */
export class Input {
  held = new Set<Action>(); private pressed = new Set<Action>(); private released = new Set<Action>(); private keys = new Set<string>(); private touch = new Set<Action>(); private padHeld = new Set<Action>(); private mouseHeld = new Set<Action>();
  stick = { x: 0, y: 0 }; padStick = { x: 0, y: 0 }; private lookX = 0; private lookY = 0; device: 'keys' | 'pad' | 'touch' = 'keys'; enabled = true; onAny: ((a: Action) => void) | null = null; onUi: ((k: 'up' | 'down' | 'left' | 'right' | 'ok' | 'back') => void) | null = null; onDevice: (() => void) | null = null; captureKey: ((code: string) => void) | null = null; capturePad: ((b: number) => void) | null = null; locked = false; private padPrev: boolean[] = []; private uiCd = 0; padName = '';
  constructor(private s: () => Settings, private canvas: HTMLElement) {
    addEventListener('keydown', (e) => { if (this.captureKey) { e.preventDefault(); this.captureKey(e.code); return; } const t = e.target as HTMLElement; if (t && /INPUT|SELECT|TEXTAREA/.test(t.tagName) && t.getAttribute('type') !== 'range') return; this.setDevice('keys'); if (this.active && (e.code === 'Tab' || e.code === 'Space' || e.code.startsWith('Arrow'))) e.preventDefault(); if (e.repeat) return; this.keys.add(e.code); if (this.active && this.actionsFor(e.code).includes('pause')) e.stopImmediatePropagation(); for (const a of this.actionsFor(e.code)) this.press(a); });
    addEventListener('keyup', (e) => { this.keys.delete(e.code); for (const a of this.actionsFor(e.code)) if (!this.keyDown(a)) this.lift(a); }); addEventListener('blur', () => this.clear());
    canvas.addEventListener('mousedown', (e) => { if (!this.active || e.button > 2) return; if (matchMedia('(pointer: fine)').matches && !this.locked && this.wantLock) { canvas.requestPointerLock?.()?.catch?.(() => {}); } }); document.addEventListener('pointerlockchange', () => { this.locked = document.pointerLockElement === canvas; });
    addEventListener('mousemove', (e) => { if (!this.active) return; if (this.locked || e.buttons & 1) { this.lookX += e.movementX; this.lookY += e.movementY; } });
  }
  active = false; wantLock = true;
  private setDevice(d: 'keys' | 'pad' | 'touch') { if (this.device !== d) { this.device = d; this.onDevice?.(); } }
  private actionsFor(code: string) { const k = this.s().keys; return (Object.keys(k) as Action[]).filter((a) => k[a].includes(code)); }
  private keyDown(a: Action) { return this.s().keys[a].some((c) => this.keys.has(c)); }
  private press(a: Action) { if (!this.held.has(a)) { this.pressed.add(a); this.held.add(a); } this.onAny?.(a); }
  private lift(a: Action) { if (this.keyDown(a) || this.touch.has(a) || this.padHeld.has(a) || this.mouseHeld.has(a)) return; if (this.held.delete(a)) this.released.add(a); }
  touchDown(a: Action) { this.setDevice('touch'); this.touch.add(a); this.press(a); } touchUp(a: Action) { this.touch.delete(a); this.lift(a); }
  look(dx: number, dy: number) { this.lookX += dx; this.lookY += dy; }
  takeLook() { const o = { x: this.lookX, y: this.lookY }; this.lookX = this.lookY = 0; return o; }
  clear() { this.keys.clear(); this.touch.clear(); this.padHeld.clear(); this.held.clear(); this.pressed.clear(); this.released.clear(); this.stick.x = this.stick.y = 0; }
  private injected: Action[] = [];
  /** a press that should count from the start of the next frame (hold-to-confirm buttons) */
  inject(a: Action) { this.injected.push(a); }
  poll(dt: number) {
    for (const a of this.injected.splice(0)) { this.pressed.add(a); this.onAny?.(a); }
    this.uiCd = Math.max(0, this.uiCd - dt); let gp: Gamepad | null = null; try { for (const g of navigator.getGamepads?.() ?? []) if (g?.connected) { gp = g; break; } } catch { /* blocked by policy */ } if (!gp) { this.padStick.x = this.padStick.y = 0; if (this.padHeld.size) { const p = [...this.padHeld]; this.padHeld.clear(); p.forEach((a) => this.lift(a)); } return; } this.padName = gp.id; const dz = (v: number) => (Math.abs(v) < 0.16 ? 0 : (v - Math.sign(v) * 0.16) / 0.84); const ax = gp.axes, sx = dz(ax[0] ?? 0), sy = dz(ax[1] ?? 0), rx = dz(ax[2] ?? 0), ry = dz(ax[3] ?? 0); if (sx || sy || rx || ry || gp.buttons.some((b) => b.pressed)) this.setDevice('pad'); this.padStick.x = sx; this.padStick.y = -sy; this.lookX += rx * Math.abs(rx) * dt * 900; this.lookY += ry * Math.abs(ry) * dt * 700;
    const map = this.s().pad; gp.buttons.forEach((b, i) => { const on = b.pressed || b.value > 0.45, was = this.padPrev[i]; if (on && !was) { if (this.capturePad) { this.capturePad(i); this.padPrev[i] = on; return; } if (!this.active) { if (i === 0) this.onUi?.('ok'); if (i === 1) this.onUi?.('back'); } for (const a of Object.keys(map) as Action[]) if (map[a] === i) { this.padHeld.add(a); this.press(a); } } if (!on && was) for (const a of Object.keys(map) as Action[]) if (map[a] === i) { this.padHeld.delete(a); this.lift(a); } this.padPrev[i] = on; });
    if (!this.active && this.uiCd <= 0) { const d = gp.buttons, u = d[12]?.pressed || sy < -0.5, n = d[13]?.pressed || sy > 0.5, l = d[14]?.pressed || sx < -0.5, r = d[15]?.pressed || sx > 0.5; if (u || n || l || r) { this.onUi?.(u ? 'up' : n ? 'down' : l ? 'left' : 'right'); this.uiCd = 0.17; } }
  }
  get move() { const h = this.held; let x = this.stick.x + this.padStick.x + (h.has('right') && this.keyDown('right') ? 1 : 0) - (h.has('left') && this.keyDown('left') ? 1 : 0), y = this.stick.y + this.padStick.y + (this.keyDown('up') ? 1 : 0) - (this.keyDown('down') ? 1 : 0); return { x: Math.max(-1, Math.min(1, x)), y: Math.max(-1, Math.min(1, y)) }; }
  was(a: Action) { return this.pressed.has(a); }
  sim(): SimInput { const i = noInput(), m = this.move; i.moveX = m.x; i.moveY = m.y; const h = this.held, p = this.pressed; i.swim = h.has('swim'); i.swimP = p.has('swim'); i.swimR = this.released.has('swim'); i.alt = h.has('alt'); i.altP = p.has('alt'); i.eqP = p.has('eq'); i.calmP = p.has('calm'); i.act = h.has('act'); i.actP = p.has('act'); i.returnP = p.has('return'); return i; }
  endFrame() { this.pressed.clear(); this.released.clear(); }
  rumble(strong: number, weak: number, ms: number) { const v = this.s().vibration; if (v <= 0) return; try { for (const g of navigator.getGamepads?.() ?? []) (g as any)?.vibrationActuator?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: Math.min(1, strong * v), weakMagnitude: Math.min(1, weak * v) })?.catch?.(() => {}); if (this.device === 'touch') navigator.vibrate?.(Math.round(ms * Math.min(1, Math.max(strong, weak) * v) * 0.6)); } catch { /* unsupported */ } }
}
export const PAD_NAMES = ['A / Cross', 'B / Circle', 'X / Square', 'Y / Triangle', 'LB / L1', 'RB / R1', 'LT / L2', 'RT / R2', 'View', 'Menu', 'L3', 'R3', 'D-pad up', 'D-pad down', 'D-pad left', 'D-pad right', 'Home'];
export const keyName = (c: string) => c.replace(/^Key|^Digit/, '').replace('ArrowLeft', 'Left').replace('ArrowRight', 'Right').replace('ArrowUp', 'Up').replace('ArrowDown', 'Down').replace('ShiftLeft', 'L Shift').replace('ShiftRight', 'R Shift').replace('Escape', 'Esc');
