// Zerlegt die deutschen Quellen in Textstücke und setzt Übersetzungen ein.
const acorn = require('acorn');
const GER = /[äöüÄÖÜß„]|[A-Za-z]{2,}/;
function pieces(raw) { // raw = Quelltext eines Literals; liefert [start,end] der Textstücke
  const out = []; const re = /<[^>]*>?|[^<>]*?>|[^<]+/g;
  let m;
  // Attribute mit sichtbarem Text
  const at = /(?:aria-label|title|placeholder|alt)="([^"$]*)"?/g;
  const tag = /<[^<>]*(>|$)/g; let pos = 0;
  while ((m = tag.exec(raw))) {
    if (!/^<[\/a-zA-Z]/.test(m[0]) && m[0] !== '<') continue;
    if (m.index > pos) out.push([pos, m.index]);
    let a; at.lastIndex = 0;
    while ((a = at.exec(m[0]))) if (a[1]) { const s = m.index + a.index + a[0].indexOf('"') + 1; out.push([s, s + a[1].length]); }
    pos = m.index + m[0].length;
  }
  if (pos < raw.length) out.push([pos, raw.length]);
  return out.map(([a, b]) => { while (a < b && /\s/.test(raw[a])) a++; while (b > a && /\s/.test(raw[b - 1])) b--; return [a, b]; }).filter(([a, b]) => b > a && GER.test(raw.slice(a, b)));
}
function lits(src) {
  const list = [], regs = [];
  const walk = n => { if (!n || typeof n !== 'object') return; if (Array.isArray(n)) return n.forEach(walk);
    if (n.type === 'Literal' && typeof n.value === 'string') list.push([n.start + 1, n.end - 1]);
    else if (n.type === 'Literal' && n.regex) regs.push([n.start, n.end]);
    else if (n.type === 'TemplateElement') list.push([n.start, n.end]);
    for (const k in n) if (k !== 'type' && typeof n[k] === 'object') walk(n[k]); };
  walk(acorn.parse(src, { ecmaVersion: 'latest' }));
  const seg = [];
  for (const [a, b] of list) for (const [x, y] of pieces(src.slice(a, b))) seg.push([a + x, a + y]);
  return { seg: seg.sort((p, q) => p[0] - q[0]), regs };
}
module.exports = { lits, pieces };
