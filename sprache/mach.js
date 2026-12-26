// Baut aus den deutschen Quellen die englische Oberfläche: node mach.js <quelle> <ziel>
// Braucht acorn. Bricht ab, wenn zu einem deutschen Text die Übersetzung fehlt.
const fs = require('fs'), path = require('path'), { lits } = require('./lib');
const [, , from, to] = process.argv, T = JSON.parse(fs.readFileSync(path.join(__dirname, 'en.json'), 'utf8'));
const REGS = { '/^Installiere Python/': '/^Install Python/', '/^(Kopiere|Lege auf der SD|Öffne den Ordner `luma`)/': '/^(Copy|On the SD card, create|Open the `luma` folder)/', '/in den Computer/': '/into the computer/', '/Jetzt erledigen|Jetzt sichern|Auf die neue Karte kopieren/': '/Do it now|Back up now|Copy to the new card/', '/<a [^>]*>Anleitung<\\/a>/': '/<a [^>]*>Guide<\\/a>/' };
const GER = /[äöüÄÖÜß„]|\b(der|die|das|ist|nicht|und|eine?[nmrs]?|auf|mit|von|zu|für|Karte|Konsole|Sicherung|Schritt|kein|keine|weiter|fertig|Fertig|Zurück|unbekannt|frei|aufspielen|hier|Hier|noch|wird|Sekunden|Dateien)\b/;
// Kennungen im Programm, kein sichtbarer Text
const ID = new Set(['anleitung', 'hilfe', 'tasten', 'pflege', '#anleitung', '#hilfe', '#tasten', '#pflege', 'fertig', 'nav a[href="#hilfe"]', 'Deutsch', 'neu-format', 'neu-alt', 'neu-umzug', 'wartung', 'umzug', 'konsolen', 'proxy-an', 'proxy-aus', 'mset9weg']);
const used = new Set(), missing = new Set(), wrong = [];
for (const f of ['data', 'app']) {
  let src = fs.readFileSync(path.join(from, f + '.js'), 'utf8');
  const { seg, regs } = lits(src), ed = [];
  for (const [a, b] of seg) {
    const de = src.slice(a, b), en = T.text[de];
    if (en === undefined) { if (GER.test(de) && !ID.has(de)) missing.add(f + ': ' + de); continue; }
    used.add(de);
    // Die Programmlogik erkennt Schritte am Text. Beide Sprachen müssen gleich erkannt werden.
    const step = f === 'data' && a < src.indexOf('const HELP') && !/ t: '$/.test(src.slice(0, a));
    for (const [r, e] of Object.entries(REGS)) if (step || r === '/in den Computer/') if (eval(r).test(de) !== eval(e).test(en)) wrong.push([r, de, en]);
    // Leerzeichen am Rand der Übersetzung ersetzt das des Originals
    ed.push([/^\s/.test(en) && /\s/.test(src[a - 1]) ? a - 1 : a, b, en]);
  }
  for (const [a, b] of regs) if (REGS[src.slice(a, b)]) ed.push([a, b, REGS[src.slice(a, b)]]);
  let out = src;
  for (const [a, b, en] of ed.sort((x, y) => y[0] - x[0])) out = out.slice(0, a) + (inSingle(src, b) ? en.replace(/(?<!\\)'/g, "\\'") : en) + out.slice(b);
  out = out.replaceAll("'de-DE'", "'en-GB'");
  require('acorn').parse(out, { ecmaVersion: 'latest' });
  fs.writeFileSync(path.join(to, f + '.en.js'), out);
}
// nur in '...' muss ein Apostroph geschützt werden
function inSingle(src, b) { let e = b; while (e < src.length) { const c = src[e]; if (c === '\\') { e += 2; continue; } if (c === "'") return !/`/.test(src.slice(b, e)) && !/\$\{/.test(src.slice(b, e)); if (c === '`' || c === '\n') return false; e++; } return false; }
let html = fs.readFileSync(path.join(from, 'index.html'), 'utf8');
for (const [a, b] of T.html) { if (!html.includes(a)) missing.add('index.html: ' + a); html = html.replaceAll(a, b); }
html = html.replace(/<meta name="claude:search"[^>]*>\n?/, '');
fs.writeFileSync(path.join(to, 'index.en.html'), html);
const stale = Object.keys(T.text).filter(k => !used.has(k));
if (stale.length) console.log('unbenutzt:', stale);
if (wrong.length) console.log('Muster passt nicht:', wrong);
if (missing.size) console.log('ohne Übersetzung:\n' + [...missing].join('\n'));
if (missing.size || wrong.length) process.exit(1);
