type Kid = Node | string | number | null | undefined | false | Kid[];
type Props = Record<string, any>;
/** h('button.big', { onclick }, 'Text') */
export function h<K extends string>(sel: K, props?: Props | Kid, ...kids: Kid[]): HTMLElement {
  const [tag, ...cls] = sel.split('.'); const el = document.createElement(tag || 'div'); if (cls.length) el.className = cls.join(' ');
  if (props !== undefined && props !== null && (typeof props !== 'object' || props instanceof Node || Array.isArray(props))) { kids.unshift(props as Kid); props = undefined; }
  for (const [k, v] of Object.entries((props as Props) ?? {})) { if (v === undefined || v === null || v === false) continue; if (k.startsWith('on')) el.addEventListener(k.slice(2), v); else if (k === 'style' && typeof v === 'object') { for (const [a, b] of Object.entries(v)) a.startsWith('--') ? el.style.setProperty(a, String(b)) : ((el.style as any)[a] = b); } else if (k === 'class') el.className += ' ' + v; else if (k === 'html') el.innerHTML = v; else if (k in el && k !== 'list' && typeof v !== 'string') (el as any)[k] = v; else el.setAttribute(k, v === true ? '' : String(v)); }
  const add = (x: Kid) => { if (x === null || x === undefined || x === false) return; if (Array.isArray(x)) x.forEach(add); else el.append(x instanceof Node ? x : document.createTextNode(String(x))); }; kids.forEach(add); return el;
}
export const svg = (inner: string, vb: string, cls = '') => { const t = document.createElement('template'); t.innerHTML = `<svg class="${cls}" viewBox="${vb}" aria-hidden="true">${inner}</svg>`; return t.content.firstElementChild as SVGSVGElement; };
export const bar = (v: number, cls = '', mark?: number) => h('div.bar' + (cls ? '.' + cls : ''), h('i', { style: { width: `${Math.max(0, Math.min(100, v))}%` } }), mark !== undefined ? h('b', { style: { left: `${Math.max(0, Math.min(100, mark))}%` } }) : null);
export const clear = (e: Element) => { while (e.firstChild) e.firstChild.remove(); return e; };
