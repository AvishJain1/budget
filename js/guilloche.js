// Banknote line work: rosettes and woven bands, drawn from sums. A name always gives the same rosette.
const cache = new Map();
export const hash = (t) => [...t].reduce((n, c) => Math.imul(n ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261);
const pathOf = (pts, close) => `M${pts.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L')}${close ? 'Z' : ''}`;

export function rosette(name, { lines = 7, steps = 168, cls = '' } = {}) {
  const id = `${name}|${lines}|${cls}`;
  if (cache.has(id)) return cache.get(id);
  const n = hash(name);
  const petals = 5 + (n % 8); const inner = 3 + ((n >>> 4) % 5); const deep = 0.13 + ((n >>> 8) % 10) / 80;
  let out = '';
  for (let ring = 0; ring < 2; ring++) for (let i = 0; i < lines; i++) {
    const R = ring ? 25 : 48; const k = ring ? petals * 2 - 1 : petals * 2; const shift = (i / lines) * Math.PI * 2;
    const pts = Array.from({ length: steps }, (_, j) => { const a = (j / steps) * Math.PI * 2; const r = R * (1 - deep + deep * Math.cos(k * a + shift) * (0.75 + 0.25 * Math.cos(inner * a))) * (ring ? 0.96 : 1); return [50 + r * Math.cos(a), 50 + r * Math.sin(a)]; });
    out += `<path class="${ring ? 'b' : 'a'}" d="${pathOf(pts, true)}"/>`;
  }
  const svg = `<svg class="guil ${cls}" viewBox="0 0 100 100" aria-hidden="true">${out}</svg>`;
  cache.set(id, svg);
  return svg;
}
export function band(w = 1000, hgt = 200, lines = 22) {
  let out = '';
  for (let i = 0; i < lines; i++) {
    const t = i / (lines - 1);
    const pts = Array.from({ length: 161 }, (_, j) => { const x = (j / 160) * w; const wave = Math.sin((x / w) * Math.PI * 7 + t * Math.PI * 2) * 26 + Math.sin((x / w) * Math.PI * 3 - t * 5) * 18; return [x, hgt * 0.06 + t * hgt * 0.88 + wave]; });
    out += `<path class="${i % 4 ? 'a' : 'b'}" opacity=".38" d="${pathOf(pts)}"/>`;
  }
  return `<svg class="guil" viewBox="0 0 ${w} ${hgt}" preserveAspectRatio="none" aria-hidden="true">${out}</svg>`;
}
