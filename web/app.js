{
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const md = s => esc(s)
  .replace(/\[([^\]]+)\]\((https?:(?:[^()\s]|\([^()\s]*\))+)\)/g, '<a href="$2">$1</a>')
  .replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')
  .replace(/\{(Z?[LR])\}/g, '<kbd class="sh">Schultertaste $1</kbd>').replace(/\{([^}]+)\}/g, '<kbd>$1</kbd>');

/* ---------- Aussehen ---------- */
const COL = { dunkel: ['#444142', 'Dunkelgrau'], lila: ['#a285cd', 'Lila'], rosa: ['#f08cb4', 'Rosa'], rot: ['#b3262e', 'Rot'], orange: ['#f0964a', 'Orange'], gelb: ['#f2cf4a', 'Gelb'], gruen: ['#5fae6e', 'Grün'], tuerkis: ['#0a7f8c', 'Türkis'], blau: ['#2f63c0', 'Blau'], grau: ['#59616d', 'Grau'] };
const DEV = { passend: ['', 'Passend zur Oberfläche'], weiss: ['#f4f4f6', 'Weiß'], schwarz: ['#26262b', 'Schwarz'], rot: ['#c4202b', 'Rot'], rosa: ['#f5a3c4', 'Rosa'], gelb: ['#f4d03f', 'Gelb'], tuerkis: ['#19a3a8', 'Türkis'], blau: ['#2457b8', 'Blau'], lila: ['#8a63c4', 'Lila'] };
const LOOK0 = { c: 'dunkel', own: '#a285cd', m: 'auto', k: 'normal', d: 'gelb', down: '#f4f4f6' };
let look = LOOK0;
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
const lin = v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4;
const lum = h => { const [r, g, b] = rgb(h).map(lin); return .2126 * r + .7152 * g + .0722 * b; };
const cr = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
const hs = h => { const [r, g, b] = rgb(h), M = Math.max(r, g, b), m = Math.min(r, g, b), d = M - m, l = (M + m) / 2; return [d ? 60 * (M === r ? ((g - b) / d + 6) % 6 : M === g ? (b - r) / d + 2 : (r - g) / d + 4) : 0, d ? d / (1 - Math.abs(2 * l - 1)) : 0, l]; };
const hex = (h, s, l) => '#' + [0, 8, 4].map(n => { const k = (n + h / 30) % 12; return Math.round(255 * (l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, '0'); }).join('');
// Farbe so lange abdunkeln (dir -1) oder aufhellen (dir 1), bis sie auf allen Hintergründen lesbar ist
const fit = (h, s, l, dir, min, ...on) => { let c = hex(h, s, l); while (l > 0 && l < 1 && on.some(o => cr(c, o) < min)) { l = Math.min(1, Math.max(0, l + dir * .01)); c = hex(h, s, l); } return c; };
// empfundener Farbabstand (Oklab)
const lab = h => { const [r, g, b] = rgb(h).map(lin), l = Math.cbrt(.4122 * r + .5363 * g + .0815 * b), m = Math.cbrt(.2119 * r + .6807 * g + .1074 * b), s = Math.cbrt(.0883 * r + .2817 * g + .63 * b); return [.2105 * l + .7936 * m - .0041 * s, 1.978 * l - 2.4286 * m + .4506 * s, .0259 * l + .7828 * m - .8087 * s]; };
const far = (a, b) => { const x = lab(a), y = lab(b); return Math.hypot(...x.map((v, i) => v - y[i])); };
function colors(o = look) {
  const base = o.c === 'own' ? o.own : COL[o.c][0], [h, s0] = hs(base), s = Math.min(s0, .6), hi = o.k === 'high', lo = o.k === 'soft', min = hi ? 9 : lo ? 4.6 : 5.6;
  const dark = hex(h, Math.min(s, .5), hi ? 0 : .11);
  let main = base, on = cr(base, '#ffffff') >= 4.6 || cr(base, '#ffffff') > cr(base, dark) ? '#ffffff' : dark;
  const need = hi ? 9 : 4.6; if (cr(main, on) < need) main = fit(h, s0, hs(base)[2], on === dark ? 1 : -1, need, on);
  const L = { bg: hi ? '#ffffff' : lo ? hex(h, s * .5, .965) : '#ffffff', soft: hex(h, s * .8, hi ? .97 : lo ? .925 : .945), ink: hi ? '#000000' : hex(h, s * .55, lo ? .22 : .15), line: hi ? hex(h, s, .25) : hex(h, s * .8, .84) };
  const D = { bg: hi ? '#000000' : hex(h, s * .55, lo ? .15 : .11), soft: hex(h, s * .5, hi ? .09 : lo ? .21 : .175), ink: hi ? '#ffffff' : hex(h, s * .5, lo ? .86 : .95), line: hi ? hex(h, s, .8) : hex(h, s * .5, .3) };
  for (const [t, dir] of [[L, -1], [D, 1]]) {
    t.dim = fit(h, s * .35, dir < 0 ? .4 : .68, dir, hi ? 10 : min, t.bg, t.soft);
    t.ok = fit(h, Math.min(s0, .75), dir < 0 ? .5 : .6, dir, min, t.bg, t.soft);
    t.hotbg = dir < 0 ? hi ? '#fff4f2' : '#ffe9e5' : hi ? '#2a0a06' : '#43211e';
    t.hot = fit(5, .8, dir < 0 ? .44 : .7, dir, hi ? 7 : 4.6, t.bg, t.hotbg);
  }
  L.btn = fit(h, Math.min(s0, .7), .45, -1, hi ? 9 : 6, '#ffffff'); L.btnt = '#ffffff'; D.btn = fit(h, Math.min(s0, .7), .6, 1, hi ? 9 : 5, dark); D.btnt = dark;
  L.deep = fit(h, Math.min(s0, .6), .4, -1, 8, '#ffffff'); D.deep = fit(h, Math.min(s0, .45), .25, -1, 11, '#ffffff');
  return { h, s, main, on, L, D, hi, good: hi ? '#0a5227' : '#147a3d' };
}
let UI = colors();
function shell(o = look, u = UI) {
  const own = o.d === 'own' ? o.down : DEV[o.d][0], [h, s, l] = own ? hs(own) : [u.h, u.s, 0];
  const top = own || (lum(u.main) > .45 ? hex(h, s * .6, .24) : hex(h, s * .75, .95)), [, st, lt] = hs(top);
  const dk = lum(top) < .16, sh = d => hex(h, st, Math.min(1, Math.max(0, lt + d)));
  const btn = dk ? hex(h, Math.min(s, .25), .9) : hex(h, Math.min(s, .4), .19), txt = dk ? '#16161a' : '#ffffff';
  // Markierung: Rot, solange es sich von Gehäuse, Tasten und Hintergrund abhebt, sonst die auffälligste Farbe
  const near = x => Math.min(far(x, top), far(x, btn), far(x, u.main)), hit = near('#e0261a') > .2 ? '#e0261a' : ['#e0261a', '#ffd400', '#00c2ff', '#19d14b'].sort((a, b) => near(b) - near(a))[0];
  return { top, low: sh(dk ? -.03 : -.045), edge: sh(dk ? .14 : -.2), btn, txt, soft: hex(h, Math.min(s, .25), dk ? .72 : .38), dark: hex(h, Math.min(s, .4), .1), scr: hex(u.h, u.s, .97), scr2: hex(u.h, u.s, .88), tile: hex(u.h, u.s, .81), hit,
    line: cr(top, u.main) < 1.7 ? ` stroke="${u.on}" stroke-width="3"` : '' };
}
function applyLook() {
  UI = colors(); const r = document.documentElement.style, set = (k, v) => r.setProperty('--' + k, v);
  for (const k of Object.keys(UI.L)) set(k, `light-dark(${UI.L[k]},${UI.D[k]})`);
  set('main', UI.main); set('on', UI.on); set('good', UI.good); set('tint', UI.on === '#ffffff' ? '#00000040' : '#ffffff59');
  const hit = shell().hit; set('hit', hit); set('hitt', cr(hit, '#ffffff') > 4 ? '#ffffff' : '#111111'); set('hit2', cr(hit, '#ffffff') > 4 ? '#8f1008' : '#ffffff');
  r.colorScheme = look.m === 'auto' ? '' : look.m; document.documentElement.dataset.k = look.k;
}
function useLook(l) { look = { ...LOOK0, ...l }; if (!COL[look.c] && look.c !== 'own') look.c = LOOK0.c; if (!DEV[look.d] && look.d !== 'own') look.d = LOOK0.d; for (const k of ['own', 'down']) if (!/^#[0-9a-f]{6}$/i.test(look[k])) look[k] = LOOK0[k]; applyLook(); }
const preview = () => { if ($('lprev')) $('lprev').innerHTML = drawConsole(S.model, ['L', 'A'], 'Vorschau'); };
function setLook(x) { useLook({ ...look, ...x }); if (NAT) ROOT.look = look; else S.look = look; }

/* ---------- Konsole ---------- */
function drawConsole(model, press = [], text = '') {
  const c = shell();
  const h = k => press.includes(k) ? ' class="hit"' : '';
  const nu = model === 'new';
  const rnd = (k, x, y, l, r = 11) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c.btn}"${h(k)}/><text x="${x}" y="${y + 4.5}" text-anchor="middle" font-size="13" font-weight="800" fill="${c.txt}"${press.includes(k) ? ' class="hitl"' : ''}>${l}</text>`;
  const pill = (k, x, y, l, w = 46) => `<rect x="${x}" y="${y}" width="${w}" height="15" rx="7.5" fill="${c.btn}"${h(k)}/><text x="${x + w / 2}" y="${y + 11}" text-anchor="middle" font-size="9.5" font-weight="800" fill="${c.txt}"${press.includes(k) ? ' class="hitl"' : ''}>${l}</text>`;
  const sh = (k, x, l) => `<path d="${k === 'L' ? `M${x} 204h66v24h-66z` : `M${x - 4} 204h66v24h-66z`}" fill="${c.btn}"${h(k)}/><text x="${x + (k === 'L' ? 33 : 29)}" y="218" text-anchor="middle" font-size="12" font-weight="800" fill="${c.txt}"${press.includes(k) ? ' class="hitl"' : ''}>${l}</text>`;
  const d = (k, p) => `<path d="${p}" fill="${c.btn}"${h(k)}/>`;
  const names = { L: 'Schultertaste L', R: 'Schultertaste R', up: 'Steuerkreuz oben', down: 'Steuerkreuz unten', A: 'A', X: 'X', start: 'Start', select: 'Select', home: 'Home', power: 'Power', sd: 'SD-Karte' };
  return `<svg viewBox="0 0 400 440" role="img" aria-label="${press.length ? 'Konsole, markiert: ' + press.map(k => names[k]).join(', ') : 'Gezeichnete Konsole'}" font-family="M PLUS Rounded 1c,sans-serif">
  <rect x="14" y="4" width="372" height="204" rx="22" fill="${c.edge}"/><rect x="14" y="4" width="372" height="196" rx="22" fill="${c.top}"${c.line}/>
  <rect x="68" y="20" width="264" height="158" rx="8" fill="${c.dark}"/><rect x="78" y="28" width="244" height="142" rx="3" fill="${c.scr}"/><path d="M78 170V96q122 44 244-22v96z" fill="${c.scr2}"/>
  <g fill="${c.btn}"><circle cx="38" cy="92" r="3"/><circle cx="48" cy="100" r="3"/><circle cx="38" cy="108" r="3"/><circle cx="362" cy="92" r="3"/><circle cx="352" cy="100" r="3"/><circle cx="362" cy="108" r="3"/></g>
  ${sh('L', 24, 'L')}${sh('R', 314, 'R')}${nu ? `<rect x="90" y="207" width="38" height="18" rx="1" fill="${c.soft}"/><rect x="272" y="207" width="38" height="18" rx="1" fill="${c.soft}"/><g font-size="10" font-weight="800" fill="${c.txt}" text-anchor="middle"><text x="109" y="219">ZL</text><text x="291" y="219">ZR</text></g>` : ''}
  <rect x="140" y="200" width="120" height="24" fill="${c.dark}"/>
  <rect x="14" y="222" width="372" height="196" rx="22" fill="${c.edge}"/><rect x="14" y="222" width="372" height="188" rx="22" fill="${c.low}"${c.line}/>
  <rect x="112" y="236" width="176" height="${nu ? 142 : 138}" rx="8" fill="${c.dark}"/><rect x="121" y="244" width="158" height="${nu ? 124 : 120}" rx="3" fill="${c.scr}"/>
  <g fill="${c.tile}"><rect x="133" y="256" width="38" height="38" rx="9"/><rect x="181" y="256" width="38" height="38" rx="9"/><rect x="229" y="256" width="38" height="38" rx="9"/><rect x="133" y="306" width="38" height="38" rx="9"/><rect x="181" y="306" width="38" height="38" rx="9"/><rect x="229" y="306" width="38" height="38" rx="9"/></g>
  <circle cx="63" cy="268" r="26" fill="${c.edge}"/><circle cx="63" cy="266" r="20" fill="${c.btn}"/><circle cx="63" cy="266" r="14" fill="${c.soft}"/>
  ${d('up', 'M54 319h18v18l-9 8-9-8z')}${d('down', 'M54 371h18v-18l-9-8-9 8z')}${d('left', 'M37 336v18h18l8-9-8-9z')}${d('right', 'M89 336v18H71l-8-9 8-9z')}
  ${rnd('X', 337, 250, 'X')}${rnd('Y', 315, 272, 'Y')}${rnd('A', 359, 272, 'A')}${rnd('B', 337, 294, 'B')}
  ${nu ? `<circle cx="306" cy="243" r="5.5" fill="${c.btn}"/>` + pill('start', 312, 316, 'Start', 50) + pill('select', 312, 338, 'Select', 50) + pill('home', 175, 386, 'Home', 50)
      : pill('select', 122, 384, 'Select', 50) + pill('home', 176, 384, 'Home') + pill('start', 226, 384, 'Start')}
  <circle cx="337" cy="386" r="13" fill="${c.btn}"${h('power')}/><path d="M337 378v7M331.500 381.500a7 7 0 1 0 11 0" fill="none" stroke="${c.txt}" stroke-width="2.300" stroke-linecap="round"/>
  ${press.includes('sd') ? '<path d="M176 414h34l10 9v15h-44z" class="hit"/><text x="198" y="433" text-anchor="middle" font-size="12" font-weight="800" class="hitl">SD</text>' : ''}
  </svg><div class="scr${text.length > 26 ? ' long' : ''}">${esc(text)}</div>`;
}
function stage(press, text, where) {
  $('con').innerHTML = drawConsole(S.model, press, text);
  $('where').textContent = where || '';
  if (press?.some(k => k === 'L' || k === 'R')) $('where').insertAdjacentHTML('beforeend', '<small><b>Schultertasten L und R:</b> hinten an der Kante, wo die Konsole aufklappt. L sitzt links, R rechts. Drück sie mit den Zeigefingern.</small>');
}

/* ---------- Windows-Programm: lokale Funktionen (im Browser ist NAT null) ---------- */
const NAT = window.NATIVE || null;
async function api(path, body) {
  const x = await fetch('/api/' + path, { method: body ? 'POST' : 'GET', headers: { 'X-Key': NAT.key }, body: body && JSON.stringify(body) });
  const j = await x.json(); if (!x.ok) throw Object.assign(new Error(j.error || 'Unbekannter Fehler'), { code: j.code }); return j;
}
const REPO = 'https://github.com/Artithefax/s.3.p.l.';
const COPY = { soundhax: 1, ssloth: 1, safecerthax: 1, skater: 1, mset9: 1, restore: 1, update: 1, finalize: 1 };
let comps = []; // Versionen der mitgelieferten Programme, vom Programm gemeldet
const ver = (k, d) => (comps.find(c => c.key === k)?.version || d).replace(/^v/, '');
const packed = k => PACKED[k].replace('universal-otherapp 1.4.0', 'universal-otherapp ' + ver('otherapp', '1.4.0')).replace('Luma3DS 13.5', 'Luma3DS ' + ver('luma', '13.5')).replace('MSET9 2.2', 'MSET9 ' + ver('mset9', '2.2'));
const PACKED = { skater: 'super-skaterhax passend zu deiner Konsole, mit Luma3DS und boot9strap', soundhax: 'Soundhax, universal-otherapp 1.4.0, Luma3DS 13.5, boot9strap 1.4, SafeB9SInstaller 0.0.7', ssloth: 'universal-otherapp 1.4.0, Luma3DS 13.5, boot9strap 1.4, SafeB9SInstaller 0.0.7', safecerthax: 'Luma3DS 13.5, boot9strap 1.4, SafeB9SInstaller 0.0.7', mset9: 'MSET9 2.2 und Python 3.13', restore: 'Luma3DS 13.5', update: 'boot9strap 1.4, SafeB9SInstaller 0.0.7', finalize: 'finalize.romfs, x_finalize_helper.firm' };
const RUN9 = { 'm9-setup': 'setup', 'm9-ready': 'status', 'm9-inject': 'inject', 'm9-remove': 'remove' };
let drv = [], sel = '';
const gb = n => n < 1e9 ? Math.max(1, Math.round(n / 1e6)) + ' MB' : (n / 1e9).toLocaleString('de-DE', { maximumFractionDigits: 1 }) + ' GB';
const drvOpts = () => drv.length ? (sel ? '' : '<option value="">Bitte auswählen</option>') + drv.map(d => `<option value="${d.letter}"${d.letter === sel ? ' selected' : ''}>${esc(`${d.letter}: ${d.label || 'Wechseldatenträger'}, ${gb(d.total)}${d.is3ds ? ', 3DS-Karte' : ''}`)}</option>`).join('') : '<option value="">Keine SD-Karte gefunden</option>';
const drvPick = () => `<div class="row" style="margin-top:12px"><label for="drv" class="meta">SD-Karte</label><select id="drv">${drvOpts()}</select><button data-a="drives">Aktualisieren</button></div>`;
async function loadDrives() {
  const was = JSON.stringify(drv), old = sel;
  try { drv = await api('drives'); } catch { drv = []; }
  if (!drv.some(d => d.letter === sel)) { const c = drv.filter(d => d.is3ds); sel = c.length === 1 ? c[0].letter : ''; }
  if (was === JSON.stringify(drv) && old === sel) return;
  if ($('drv')) $('drv').innerHTML = drvOpts();
  if ($('src')) drawSrc();
}
const note = t => { if (!NAT) return; S.log = [...(S.log || []), `${new Date().toLocaleTimeString('de-DE')} [${view() === 'anleitung' ? S.s === 'go' ? S.i : S.s : view()}] ${t}`].slice(-40); save(); };
const say = (id, ok, t) => { note((ok ? 'OK: ' : 'FEHLER: ') + t);  if ($(id)) $(id).innerHTML = `<p class="box ${ok ? '' : 'bad'}" style="margin-top:12px">${ok ? '' : '<b>Nicht geklappt.</b> '}${esc(t)}</p>${ok ? '' : '<p style="margin-top:8px"><button data-a="report">Fehlerbericht erstellen</button></p>'}`; };
/* Füllt das Formular auf GitHub vor (.github/ISSUE_TEMPLATE/fehler.yml). Nichts davon ist persönlich. */
const issueUrl = c => `${REPO}/issues/new?` + new URLSearchParams({ template: 'fehler.yml', modell: { old: 'Old 3DS / 2DS', new: 'New 3DS / New 2DS' }[S.model] || '', system: S.ver || '', programm: NAT.version, schritt: [c?.method || S.flow, S.s === 'go' ? S.i : S.s].filter(Boolean).join(', ') });
/* Formatierer: Das Programm prüft die Karte selbst noch einmal, bevor es etwas löscht. */
let fc = [], fsel = '';
const fmtBox = () => `<div class="row" style="margin-top:12px"><label for="fdrv" class="meta">SD-Karte</label><select id="fdrv">${fmtOpts()}</select><button data-a="fmtload">Aktualisieren</button></div><div id="finfo">${fmtInfo()}</div><div id="fout" role="status"></div>`;
const fmtOpts = () => fc.length ? '<option value="">Bitte auswählen</option>' + fc.map(d => `<option value="${d.letter}"${d.letter === fsel ? ' selected' : ''}>${esc(`${d.letter}: ${d.label || 'Ohne Namen'}, ${gb(d.total)}`)}</option>`).join('') : '<option value="">Keine Karte gefunden</option>';
const fits = d => d.ok && !d.clean && d.fs === 'FAT32' && d.mark !== false;
function fmtInfo() {
  const d = fc.find(x => x.letter === fsel);
  if (!d) return `<p style="margin-top:12px">${fc.length ? 'Wähle die neue Karte aus.' : 'Stecke die Karte ein und klicke auf Aktualisieren. Festplatten werden hier nie angezeigt.'}</p>`;
  const head = `<dl class="two" style="margin:14px 0"><div><dt>Laufwerk</dt><dd>${esc(d.letter)}: ${esc(d.label || 'ohne Namen')}</dd></div><div><dt>Größe</dt><dd>${gb(d.total)}</dd></div><div><dt>Gerät</dt><dd>${esc(d.model || 'unbekannt')}</dd></div><div><dt>Format</dt><dd>${esc(d.fs || 'nicht formatiert')}</dd></div></dl>`;
  if (!d.ok) return head + `<p class="bad box"><b>Nicht möglich.</b> ${esc(d.why)}</p>`;
  return head + (d.clean ? `<div class="box"><b>Diese Karte ist falsch eingeteilt.</b> Die Konsole braucht einen einzigen Bereich mit MBR. Beim Formatieren teilt der Assistent die ganze Karte neu ein, dabei wird alles darauf gelöscht.${d.also.length ? ` <b>Das betrifft auch ${d.also.map(l => esc(l) + ':').join(', ')}</b>, denn das liegt auf derselben Karte.` : ''}</div>` : '')
    + (fits(d) ? '<p><b>Diese Karte ist schon als FAT32 formatiert.</b> Du kannst weitermachen, ohne sie zu formatieren.</p>' : d.fs === 'FAT32' && !d.clean ? '<p><b>Diese Karte hat FAT32, ist aber nicht so gekennzeichnet.</b> Formatiere sie hier einmal, damit die Konsole sie sicher erkennt.</p>' : '')
    + (d.total > 2e11 ? '<p>Karten ab 200 GB funktionieren, können aber bei DS- und GBA-Spielen und Designs Probleme machen. Empfohlen sind höchstens 128 GB.</p>' : '')
    + (d.count ? `<p class="bad box" style="margin-top:12px"><b>Die Karte ist nicht leer.</b> Gelöscht wird alles, zum Beispiel: ${d.files.map(esc).join(', ')}${d.count > d.files.length ? ` und ${d.count - d.files.length} weitere` : ''}</p>` : '<p style="margin-top:12px">Auf der Karte sind keine Dateien zu sehen.</p>')
    + `<label for="ftyp" style="display:block;margin:14px 0 6px">Tippe zur Bestätigung den Laufwerksbuchstaben <b>${esc(d.letter)}</b> ein</label><div class="row"><input type="text" id="ftyp" maxlength="2" autocomplete="off" style="width:90px"><button class="go" data-a="fmt" disabled>${d.clean ? 'Ganze Karte löschen und neu einteilen' : `${esc(d.letter)}: löschen und formatieren`}</button></div>`;
}
async function loadFmt() {
  try { fc = await api('fmt'); } catch { fc = []; }
  if (!fc.some(d => d.letter === fsel)) fsel = '';
  if ($('fdrv')) { $('fdrv').innerHTML = fmtOpts(); $('finfo').innerHTML = fmtInfo(); }
}
/* Was am Computer zu tun ist, erledigt ein Knopf. Übrig bleiben Karte einstecken und die Schritte an der Konsole. */
const IN = 'Stecke die SD-Karte in den Computer.', GO = 'Klicke oben auf **Jetzt erledigen** und warte auf die Bestätigung.';
const OUT = ['Steht oben, dass die Karte bereit ist, stecke sie wieder in die Konsole.', 'Abgemeldet ist sie dann schon.'];
const LATER = 'Zieh sie nicht heraus, bevor oben steht, dass sie bereit ist.';
const DO = { // Schritte im Programm, wo sie ganz anders sind als von Hand
  backup: () => ['Schalte die Konsole aus.', [IN, 'Liegt die microSD-Karte in einem Adapter, geht das genauso.'], ['Klicke oben auf **Jetzt sichern** und warte auf die Bestätigung.', 'Je nach Inhalt dauert das ein paar Minuten bis über eine Stunde.']],
  'neu-alt': () => [['Steckte bisher eine andere Karte in der Konsole? Dann schalte die Konsole aus und stecke diese **alte** Karte in den Computer.', 'Hattest du keine, geh einfach weiter.'], 'Klicke oben auf **Jetzt sichern** und warte auf die Bestätigung.', 'Zieh die alte Karte wieder heraus.'],
  'neu-umzug': () => [['Hast du eine alte Karte gesichert? Dann klicke oben auf **Auf die neue Karte kopieren**.', 'Sonst klicke nur auf **Karte auswerfen**.'], 'Schalte die Konsole aus und stecke die neue Karte ein.', ['Schalte die Konsole ein, warte auf das HOME-Menü und lass sie noch etwa eine Minute an.', 'Dabei legt sie den Ordner `Nintendo 3DS` an. Ohne ihn geht es nicht weiter.'], 'Schalte die Konsole wieder aus und stecke die Karte in den Computer.'],
  'm9-setup': () => [[GO, 'Der Assistent bedient MSET9 für dich. ' + LATER], OUT],
  'm9-ready': () => [IN, [GO, 'Fehlt noch etwas, steht oben genau, was du an der Konsole tun musst.'], OUT],
  'm9-inject': () => ['Stecke die SD-Karte in den Computer. **Die Konsole bleibt an.**', [GO, LATER], ['Stecke die SD-Karte zurück in die Konsole, **ohne eine Taste oder den Bildschirm zu berühren**.', 'Es hat geklappt, wenn **SafeB9SInstaller** erscheint. Roter Bildschirm oder länger als 10 Sekunden Laden: siehe Hilfe.']],
  'm9-remove': () => ['Schalte die Konsole aus und stecke die SD-Karte in den Computer.', GO],
  'f-backup': () => [IN, [GO, 'Der Ordner `/gm9/backups/` kommt geprüft auf den Computer. Erst danach löscht der Assistent die großen `SysNAND`-Dateien von der Karte, weil sie viel Platz brauchen.'], ['Kopiere die Sicherung am besten zusätzlich in eine Cloud.', 'Damit lässt sich die Konsole retten, falls einmal etwas kaputtgeht. Die Dateien gehören nur zu dieser einen Konsole.'], OUT],
};
const ejects = c => !!c && c.at === 'pc' && (c.steps.includes(TO_3DS) || plan.cards[plan.cards.indexOf(c) + 1]?.steps[0] === TO_3DS || ['m9-inject', 'neu-alt'].includes(c.id)) || c?.id === 'neu-umzug';
const rawCard = () => plan?.cards.find(x => x.id === S.i);
function nativeCard(c) {
  if (!NAT) return c;
  if (DO[c.id]) return { ...c, steps: DO[c.id](), img: [], dl: [], screen: RUN9[c.id] ? (c.id === 'm9-inject' ? c.screen : '') : c.screen };
  let steps = c.steps;
  if (COPY[c.check]) {
    let put = false;
    steps = steps.flatMap(x => {
      const t = [].concat(x)[0];
      if (/^Installiere Python/.test(t)) return [];
      if (!/^(Kopiere|Lege auf der SD|Öffne den Ordner `luma`)/.test(t)) return [x];
      if (put) return []; put = true;
      return [[GO, 'Vorhandene Dateien mit gleichem Namen werden ersetzt. Alles andere auf der Karte bleibt, wie es ist.']];
    });
    if (!steps.some(x => /in den Computer/.test([].concat(x)[0])) && steps[0][0] === GO) steps = [IN, ...steps];
  }
  return { ...c, img: c.at === 'pc' ? [] : c.img, steps: steps.map(x => x === TO_3DS ? c.at === 'pc' ? OUT : 'Stecke die SD-Karte wieder in die Konsole.' : x) };
}
const panel = (h, t, btn, more = '') => `<div class="box"><h3>${h}</h3><p>${t}</p>${drvPick()}${more}<div class="row" style="margin-top:12px">${btn}<button data-a="eject">Karte auswerfen</button></div><div id="nout" role="status"></div><div id="nfix"></div></div>`;
const goBtn = (act, v = '', t = 'Jetzt erledigen') => `<button class="go" data-a="${act}" data-v="${v}">${t}</button>`;
const destPick = () => `<div class="row" style="margin-top:12px"><label for="dst" class="meta">Sichern nach</label><select id="dst">${dstOpts()}</select></div>`;
const backPick = () => `<div class="row" style="margin-top:12px"><label for="bak" class="meta">Sicherung</label><select id="bak">${bakOpts()}</select></div>`;
const restoreBox = () => panel('Sicherung auf die Karte kopieren', 'Die Karte muss leer und als FAT32 formatiert sein. Jede Datei wird danach geprüft.', goBtn('job', 'restore', 'Auf die neue Karte kopieren'), backPick());
const testBox = () => panel('SD-Karte gründlich testen', 'Füllt den freien Platz mit Testdaten, liest alles zurück und löscht es wieder. So fallen Defekte und gefälschte Größen auf. Bei 64 GB dauert das oft über eine Stunde. Liegt schon etwas auf der Karte, muss es vorher gesichert sein.', goBtn('job', 'test', 'Test starten'));
function nativeBox(c) {
  if (!NAT) return '';
  if (c.tool === 'format') return `<div class="box"><h3>SD-Karte formatieren</h3><p>Dabei prüft ein Kurztest, ob die Karte typische Zeichen einer Fälschung zeigt.</p>${fmtBox()}</div><details><summary>Karte zusätzlich gründlich testen (empfohlen bei Billigkarten)</summary><div>${testBox()}</div></details>`;
  if (c.id === 'backup' || c.id === 'neu-alt') return panel('Ganze SD-Karte sichern', 'Der Assistent kopiert alles auf den Computer und prüft jede Datei. Auf der Karte ändert sich nichts.', goBtn('job', 'backup', 'Jetzt sichern'), destPick());
  if (c.id === 'neu-umzug') return restoreBox();
  if (c.id === 'f-backup') return panel('Sicherung der Konsole holen', 'Kopiert die Sicherung auf den Computer, prüft sie und macht danach auf der Karte Platz.', goBtn('job', 'gm9'), destPick());
  if (RUN9[c.id]) return panel('MSET9', { setup: 'Der Assistent startet MSET9 im Hintergrund und bereitet die Karte vor.', status: 'Der Assistent prüft, ob MSET9 bereit ist.', inject: 'Der Assistent setzt den Auslöser und meldet die Karte ab.', remove: 'Der Assistent entfernt den Auslöser und MSET9 und stellt deine Spiele wieder her.' }[RUN9[c.id]], goBtn('mset9', RUN9[c.id]));
  if (c.id === 'f-rosalina') return `<details><summary>Eine dieser Tasten ist kaputt?</summary><div>${panel('Andere Tastenkombination', 'Legt eine Luma3DS-Einstellung auf die Karte. Dann öffnet {X} + {Y} das Menü. Bisherige Luma3DS-Einstellungen werden dabei ersetzt.'.replace(/\{(.)\}/g, '<kbd>$1</kbd>'), goBtn('copy', 'combo'))}</div></details>`;
  if (!COPY[c.check]) return '';
  return panel('Dateien auf die SD-Karte', `Kommt auf die Karte: ${packed(c.check)}.${c.check === 'soundhax' || c.check === 'finalize' ? ' Beim ersten Mal lädt der Assistent einen Teil davon direkt beim Original herunter, dafür brauchst du Internet.' : ''} Der Assistent kopiert alles, prüft es${ejects(c) ? ' und meldet die Karte ab' : ''}.`, goBtn('copy', c.check));
}
/* Werkzeuge für Sonderfälle, einzeln aufrufbar */
const TOOLS = {
  backup: ['Ganze Karte sichern', () => panel('Ganze SD-Karte sichern', 'Kopiert alles auf den Computer und prüft jede Datei. Auf der Karte ändert sich nichts.', goBtn('job', 'backup', 'Jetzt sichern'), destPick())],
  format: ['Formatieren', () => `<div class="box"><h3>SD-Karte formatieren</h3><p>Eine Karte aus der Konsole gibt der Assistent erst frei, wenn ihr jetziger Inhalt gesichert ist.</p>${fmtBox()}</div>`],
  test: ['Karte testen', () => testBox()],
  restore: ['Sicherung zurückkopieren', restoreBox],
  mset9: ['MSET9', () => { const c = ctx(); return c?.v ? panel('MSET9', 'Nur nötig, wenn die Hilfe oder eine Meldung dich hierher schickt.', `<button class="go" data-a="fix">Profile prüfen und reparieren</button><button data-a="mset9" data-v="untrigger">Auslöser entfernen</button><button data-a="mset9" data-v="remove">MSET9 entfernen</button>`) : '<div class="box"><p>Dafür muss der Assistent dein Modell und deine Version kennen. Gib sie zuerst in der Anleitung ein.</p></div>'; }],
};
const when = t => new Date(t).toLocaleString('de-DE', { dateStyle: 'medium', timeStyle: 'short' });
let tool = '', dsts = [], baks = [];
const dstOpts = () => dsts.map(d => `<option value="${esc(d.dir)}">${esc(`${d.dir} (${gb(d.free)} frei)`)}</option>`).join('') || '<option value="">Kein Laufwerk gefunden</option>';
const bakOpts = () => baks.filter(b => b.kind === 'sd').map(b => `<option value="${esc(b.dir)}">${esc(`${when(b.time)}, ${gb(b.bytes)}${ROOT.items.length > 1 ? ', ' + (conName(b.owner) || 'ohne Konsole') : ''}`)}</option>`).join('') || '<option value="">Noch keine Sicherung vorhanden</option>';
async function loadPicks() {
  if ($('dst')) { try { dsts = await api('dests'); } catch { dsts = []; } if ($('dst')) $('dst').innerHTML = dstOpts(); }
  if ($('bak')) { try { baks = await api('backups'); } catch { baks = []; } if ($('bak')) $('bak').innerHTML = bakOpts(); }
}
/* Lösungen für die MSET9-Fehler 04 (Profile), 05 (Datenordner) und 18 (Windows-Einstellung) */
async function showFix(code) {
  const el = $('nfix'); if (!el || !NAT) return;
  if (code === '18') { el.innerHTML = `<div class="box" style="margin-top:12px"><h3>Windows-Einstellung ändern</h3><ul><li>Klicke auf den Knopf. Es öffnet sich „Region“.</li><li>${md('Klicke auf **Gebietsschema ändern** und entferne das Häkchen bei „Beta: Unicode UTF-8 für weltweite Sprachunterstützung verwenden“.')}</li><li>Starte Windows neu und klicke hier noch einmal auf „Jetzt erledigen“. Dein Fortschritt bleibt erhalten.</li></ul><p style="margin-top:12px"><button class="go" data-a="locale">Einstellung öffnen</button></p></div>`; return; }
  let s; try { s = await api('ids?d=' + sel); } catch { return; }
  const box = (h, t, b) => { el.innerHTML = `<div class="box" style="margin-top:12px"><h3>${h}</h3>${t}${b ? `<div class="row" style="margin-top:12px">${b}</div>` : ''}</div>`; };
  const btn = (v, t) => `<button class="go" data-a="fixdo" data-v="${v}">${t}</button>`;
  if (s.parked) return s.id0 === 1 ? box('Profil reparieren, Schritt 2 von 2', '<p>Die Konsole hat ihr Profil angelegt. Der Assistent holt jetzt deine Daten dazu zurück.</p>', btn('id0-finish', 'Mein Profil zurückholen'))
    : box('Profil reparieren, Schritt 2 von 2', '<p>Stecke die Karte in die Konsole, schalte sie ein, warte auf das HOME-Menü und lass sie eine Minute an. Schalte sie aus und stecke die Karte wieder in den Computer.</p>', '<button data-a="fix">Noch einmal nachsehen</button>');
  if (s.id0 > 1) return box('Profil reparieren, Schritt 1 von 2', `<p>Auf der Karte liegen ${s.id0} Profile, zum Beispiel von einer anderen Konsole. Der Assistent legt sie beiseite. Danach zeigt die Konsole, welches davon ihr gehört. Gelöscht wird nichts.</p>`, btn('id0-start', 'Profile beiseitelegen'));
  if (s.id0 === 0) return box('Noch kein Profil', '<p>Stecke die Karte in die Konsole, schalte sie ein und warte auf das HOME-Menü. Dann legt sie ihr Profil an.</p>');
  if (s.active !== 1 || s.id1.some(x => x.parked)) {
    const l = [...s.id1].sort((a, b) => b.bytes - a.bytes);
    return box('Datenordner auswählen', l.length ? `<p>Auf der Karte liegen Daten von mehreren SD-Karten. Meist ist der größte Ordner der richtige. Die anderen kommen beiseite, gelöscht wird nichts.</p><div class="row" style="margin-top:12px"><select id="keep" aria-label="Datenordner">${l.map(x => `<option value="${esc(x.name)}">${esc(`${x.name.slice(0, 6)}…, ${gb(x.bytes)}, ${x.files} Dateien${x.files ? ', zuletzt ' + new Date(x.time).toLocaleDateString('de-DE') : ''}${x.parked ? ', beiseitegelegt' : ', aktiv'}`)}</option>`).join('')}</select></div><p class="meta">Fehlen danach auf der Konsole deine Spiele, komm hierher zurück und nimm einen anderen.</p>` : '<p>Es fehlt der Datenordner. Schalte die Konsole einmal mit eingelegter Karte ein und warte auf das HOME-Menü.</p>', l.length ? btn('id1', 'Diesen Ordner benutzen') : '');
  }
  if (code) return box('Die Karte sieht jetzt in Ordnung aus', '<p>Klicke noch einmal auf „Jetzt erledigen“.</p>');
  box('Alles in Ordnung', '<p>Auf der Karte ist genau ein Profil mit einem Datenordner.</p>');
}
/* Neuere Fassungen der mitgelieferten Programme */
let updOff = false, updMsg = '';
const updBanner = () => { if (NAT && self?.new && !updOff) return `<div class="box" style="margin-bottom:22px"><b>Neue Version des Assistenten: ${esc(self.latest.replace(/^v/, ''))}</b><div class="row" style="margin-top:12px"><button class="go" data-a="selfupd">Jetzt aktualisieren</button><button data-a="updoff">Später</button></div><div id="uout" role="status"></div></div>`; const n = comps.filter(c => c.new); return NAT && n.length && !updOff ? `<div class="box" style="margin-bottom:22px"><b>Neuere Fassung verfügbar:</b> ${n.map(c => esc(`${c.name} ${c.latest.replace(/^v/, '')}`)).join(', ')}<div class="row" style="margin-top:12px"><button class="go" data-a="upd">Jetzt laden</button><button data-a="updoff">Später</button></div><div id="uout" role="status"></div></div>` : ''; };
const updList = () => `<h3>Mitgelieferte Programme</h3><dl class="two">${comps.map(c => `<div><dt>${esc(c.name)}</dt><dd>${esc(c.version.replace(/^v/, ''))}${c.new ? `, neu: ${esc(c.latest.replace(/^v/, ''))}` : c.latest ? ', aktuell' : ''}${c.own ? ` <button data-a="updreset" data-v="${c.key}">Mitgelieferte Fassung benutzen</button>` : ''}</dd></div>`).join('')}</dl><div class="row" style="margin-top:12px"><button data-a="updcheck">Nach Updates suchen</button><button data-a="report">Fehlerbericht erstellen</button></div><p id="umsg" class="meta" role="status">${esc(updMsg)}</p>`;
/* Neuigkeiten erscheinen einmal nach einem Update. Wer neu anfängt, sieht sie nur unter Hilfe. */
const newsItems = v => `<ul>${NEWS[v].map(x => `<li>${md(x)}</li>`).join('')}</ul>`;
const newsBanner = () => NAT && ROOT.seen !== NAT.version && NEWS[NAT.version] ? `<div class="box" id="news" style="margin-bottom:22px"><h3>Neu in Version ${esc(NAT.version)}</h3>${newsItems(NAT.version)}<div class="row" style="margin-top:12px"><button class="go" data-a="newsok">Verstanden</button></div></div>` : '';
const newsList = () => `<details><summary>Was ist neu?</summary><div>${Object.keys(NEWS).map(v => `<h3>Version ${v}</h3>${newsItems(v)}`).join('')}</div></details>`;
/* Einfacher Modus: Nur was man zum Modden braucht. Wer neu anfängt, startet damit. */
const simpleUI = () => { document.documentElement.classList.toggle('simple', !!ROOT.simple); $('more').textContent = ROOT.simple ? 'Alle Funktionen' : 'Einfacher Modus'; };
async function checkUpdates() {
  try { comps = await api('versions'); comps = await api('updates'); } catch {}
  try { self = await api('self'); } catch {}
  const bad = comps.filter(c => c.err), n = comps.filter(c => c.new).length;
  updMsg = bad.length ? bad[0].err : n ? '' : 'Alles ist auf dem neuesten Stand.';
}
/* ---------- Pflege: alles für die Zeit nach dem Modden ---------- */
const APPDESC = { checkpoint: 'Spielstände sichern und zurückspielen', anemone: 'Designs und Startbilder wechseln', updater: 'App-Store für Homebrew, direkt auf der Konsole', pksm: 'Pokémon-Spielstände verwalten und bearbeiten', ftpd: 'Dateien über WLAN auf die SD-Karte schicken', shell: 'Dateimanager für die SD-Karte', video: 'Videos von der SD-Karte abspielen', fbi: 'Programme im CIA-Format installieren' };
const HASALREADY = ['checkpoint', 'anemone', 'updater', 'ftpd', 'fbi'];
let pf = 'wartung', apps = null, self = null;
const row = (ok, t, sub, btn = '') => `<li class="${ok ? '' : 'n'}"><b>${ok ? 'Passt' : 'Prüfen'}</b><div>${esc(t)}${sub ? `<small>${esc(sub)}</small>` : ''}${btn ? `<div class="row" style="margin-top:8px">${btn}</div>` : ''}</div></li>`;
const b2 = (act, v, t) => `<button data-a="${act}" data-v="${esc(v)}">${t}</button>`;
function careList(c) {
  const v = x => x.replace(/^v/, ''), l = [];
  l.push(row(c.fs === 'FAT32', 'Dateisystem', c.fs === 'FAT32' ? 'FAT32' : `Die Karte hat ${c.fs || 'kein erkennbares Format'}, der 3DS braucht FAT32. Sichere und formatiere sie unter „SD-Karte“.`));
  l.push(row(c.n3ds, 'Ordner Nintendo 3DS', c.n3ds ? '' : 'Fehlt. Die Karte war noch nicht in einer eingeschalteten Konsole.'));
  l.push(c.luma === 'ok' ? row(true, 'Luma3DS', `Version ${v(c.lumaNew)} liegt auf der Karte.`)
    : row(false, 'Luma3DS', c.luma === 'missing' ? 'boot.firm fehlt. Ohne diese Datei startet die Konsole nicht richtig von der Karte.' : `Auf der Karte liegt eine andere Fassung${c.lumaWas ? `. Die Einstellungen stammen von ${v(c.lumaWas)}` : ''}. Bereit ist ${v(c.lumaNew)}.`, b2('copy', 'restore', `Aufspielen: Luma3DS ${v(c.lumaNew)}`)));
  l.push(row(c.launcher, 'Homebrew Launcher', c.launcher ? '' : 'boot.3dsx fehlt.', c.launcher ? '' : b2('copy', 'restore', 'Datei kopieren')));
  l.push(row(c.gm9, 'GodMode9', c.gm9 ? '' : 'Fehlt in luma/payloads. Kopiere den Einrichtungshelfer, halte beim Einschalten X und führe noch einmal das Skript „finalize“ aus.', c.gm9 ? '' : b2('copy', 'finalize', 'Einrichtungshelfer kopieren')));
  if (c.mset9) l.push(row(false, 'MSET9 ist noch aktiv', 'Deine Spiele bleiben verschwunden, bis es entfernt ist. Öffne oben „SD-Karte“ und dort das Werkzeug „MSET9“.'));
  if (c.nand) l.push(row(false, 'Systemsicherung auf der Karte', `Belegt ${gb(c.nand)}. Der Assistent kopiert sie geprüft auf den Computer und macht dann Platz.`, destPick() + b2('job', 'gm9', 'Auf den Computer holen')));
  if (c.left.length) l.push(row(false, 'Übrige Installationsdateien', `Nach dem Modden unnötig: ${c.left.join(', ')}`, b2('tidy', '', 'Aufräumen')));
  l.push(row(c.free >= 1e9, 'Freier Platz', gb(c.free) + ' frei'));
  return `<ul class="chk" style="margin-top:18px">${l.join('')}</ul>`;
}
const appList = () => !apps ? '<p>Programme werden gesucht …</p>' : `<ul class="steps">${apps.map(a => `<li><label for="a-${a.key}"><input type="checkbox" id="a-${a.key}" data-app="${a.key}"${a.err ? ' disabled' : ''}><div><span><b>${esc(a.name)}</b> ${esc(a.latest.replace(/^v/, ''))}</span><ul><li>${APPDESC[a.key]}</li>${a.old ? `<li><b class="new">Neuere Fassung verfügbar.</b> ${a.have ? `Auf der Karte liegt ${esc(a.have.replace(/^v/, ''))}.` : 'Auf der Karte liegt eine andere Fassung.'}</li>` : a.have ? '<li>Liegt in der neuesten Fassung auf der Karte.</li>' : a.onCard ? '<li>Liegt schon auf der Karte. Auswählen ersetzt es durch die neueste Fassung.</li>' : HASALREADY.includes(a.key) ? '<li>Installiert der Einrichtungshelfer beim Modden schon mit.</li>' : ''}${a.err ? `<li>${esc(a.err)}</li>` : ''}<li><a href="${esc(a.repo)}">Seite des Programms</a></li></ul></div></label></li>`).join('')}</ul>${apps.some(a => a.old) ? `<div class="box" style="margin-top:12px"><b>Neuere Fassungen für deine Programme: ${apps.filter(a => a.old).length}</b><div class="row" style="margin-top:12px"><button data-a="appold">Veraltete ankreuzen</button></div></div>` : ''}`;
const bakList = (saves = false) => baks.some(b => (b.kind === 'saves') === saves) ? baks.map((b, i) => (b.kind === 'saves') !== saves ? '' : `<div class="box"><h3>${saves ? 'Spielstände' : b.kind === 'sd' ? 'SD-Karte' : 'System der Konsole'}, ${esc(when(b.time))}</h3><p>${gb(b.bytes)}, ${b.count} Einträge. ${ROOT.items.length > 1 ? `Gehört zu: <select data-own="${i}" aria-label="Konsole">${conName(b.owner) ? '' : '<option value="">ohne Konsole</option>'}${ROOT.items.map(x => `<option value="${x.id}"${x.id === b.owner ? ' selected' : ''}>${esc(x.name)}</option>`).join('')}</select>` : ''}</p><p class="meta" style="overflow-wrap:anywhere">${esc(b.dir)}</p><div class="row" style="margin-top:12px">${b2('bak', 'verify:' + i, 'Prüfen')}${saves ? b2('saveput', i, 'Auf den 3DS zurücklegen') : b2('bak', (b.kind === 'sd' ? 'restore:' : 'gm9back:') + i, 'Auf die Karte zurückkopieren')}${b2('bakopen', i, 'Ordner öffnen')}${b2('bakdrop', i, 'Löschen')}</div></div>`).join('') : saves ? '<p>Noch keine Spielstände gesichert.</p>' : '<p>Noch keine Sicherung vorhanden. Unter „SD-Karte“ kannst du eine anlegen.</p>';
const MOVE = [
  ['Alte Karte sichern', () => panel('Alte Karte sichern', 'Schalte die Konsole aus und stecke die alte Karte in den Computer. Der Assistent kopiert alles und prüft jede Datei. Auf der alten Karte ändert sich nichts.', goBtn('job', 'backup', 'Jetzt sichern'), destPick())],
  ['Neue Karte formatieren', () => `<div class="box"><h3>Neue Karte formatieren</h3><p>Stecke jetzt die neue Karte ein. Gut sind bis zu 128 GB.</p>${fmtBox()}</div><details><summary>Karte zusätzlich gründlich testen (empfohlen bei Billigkarten)</summary><div>${testBox()}</div></details>`],
  ['Inhalt übertragen', () => restoreBox()],
  ['Ausprobieren', () => '<div class="box"><ul><li>Stecke die neue Karte in die Konsole und schalte sie ein.</li><li>Sind Spiele, Spielstände und Designs da, ist der Umzug fertig.</li><li>Stimmt etwas nicht, nimm wieder die alte Karte. Darauf ist alles unverändert.</li></ul><p style="margin-top:12px">Benutze danach nur noch die neue Karte. Inhalte beider Karten lassen sich später nicht zusammenführen.</p></div>'],
];
/* ---------- Karte oder WLAN: Spielstände, Screenshots und Designs gehen über beides ---------- */
let src = '', shots = null, shotN = 12, shotPick = new Set(), split = false, designs = null;
const srcNow = () => src === 'wlan' || !drv.length ? 'wlan' : drv.some(d => d.letter === src) ? src : sel || (drv.length === 1 ? drv[0].letter : '');
const srcOpts = () => { const n = srcNow(); return (n ? '' : '<option value="">Bitte auswählen</option>') + drv.map(d => `<option value="${d.letter}"${d.letter === n ? ' selected' : ''}>${esc(`SD-Karte ${d.letter}: ${d.label || 'Wechseldatenträger'}, ${gb(d.total)}`)}</option>`).join('') + `<option value="wlan"${n === 'wlan' ? ' selected' : ''}>${wl ? `3DS im WLAN (${esc(wl.addr)})` : '3DS im WLAN'}</option>`; };
const srcTip = () => srcNow() === 'wlan' ? 'Öffne auf dem 3DS die App ftpd und lass sie offen. Der Assistent findet die Konsole selbst.' : 'Die Karte steckt im Computer.';
const srcPanel = (h, t, btn, more = '') => `<div class="box"><h3>${h}</h3><p>${t}</p><div class="row" style="margin-top:12px"><label for="src" class="meta">Quelle</label><select id="src">${srcOpts()}</select></div><p class="meta" id="srct" style="margin-top:8px">${srcTip()}</p>${more}<div class="row" style="margin-top:12px">${btn}<button data-a="eject" id="srcej"${srcNow() === 'wlan' ? ' hidden' : ''}>Karte auswerfen</button></div><div id="nout" role="status"></div></div>`;
function drawSrc() { if (document.activeElement !== $('src')) $('src').innerHTML = srcOpts(); $('srct').textContent = srcTip(); $('srcej').hidden = srcNow() === 'wlan'; }
async function pickSrc() {
  await loadDrives(); const n = srcNow();
  if (!n) throw new Error('Wähle zuerst die SD-Karte aus.');
  if (n !== 'wlan') { sel = n; return n; }
  if (!wl) {
    busyMsg('Dein 3DS wird im WLAN gesucht …');
    const l = await api('ftp/find', { Addr: ROOT.ftp || '' });
    if (l.length !== 1) throw new Error(l.length ? 'Im WLAN sind mehrere Geräte mit ftpd. Verbinde dich oben unter „WLAN“ mit dem richtigen.' : NOFTP);
    await wlOpen(l[0]); drawSrc();
  }
  return 'wlan';
}
const NOFTP = 'Kein 3DS gefunden. Öffne auf der Konsole die App ftpd und lass sie offen. Computer und 3DS müssen im selben WLAN sein.';
const dataWarn = D => D === 'wlan' ? 'Lass ftpd auf dem 3DS offen.' : 'Karte nicht herausziehen.';
async function raw(path, file) {
  const x = await fetch('/api/' + path, { method: 'POST', headers: { 'X-Key': NAT.key }, body: file }), j = await x.json();
  if (!x.ok) throw Object.assign(new Error(j.error || 'Unbekannter Fehler'), { code: j.code }); return j;
}
const folderBtn = dir => { const p = document.createElement('p'); p.style.marginTop = '8px'; const o = document.createElement('button'); o.textContent = 'Ordner öffnen'; o.onclick = () => dir ? api('show', { Dir: dir }) : api('ftp/show', {}); p.append(o); $('nout')?.append(p); };
/* Screenshots */
const shotTile = (s, i) => `<figure><button data-a="shotbig" data-v="${i}" aria-label="Bild vergrößern" id="sh${i}">${s.img ? `<img src="${s.img}" alt="">` : `<span class="meta">${s.err ? 'Nicht lesbar' : 'Lädt …'}</span>`}</button><label><input type="checkbox" class="tick" data-shot="${i}"${shotPick.has(s.name) ? ' checked' : ''}><span>${esc(shotName(s.name))}</span></label></figure>`;
const shotName = n => { const m = n.match(/(\d{4})-(\d\d)-(\d\d)[_ ](\d\d)-(\d\d)/); return m ? `${m[3]}.${m[2]}.${m[1]}, ${m[4]}:${m[5]}` : n; };
const shotView = () => !shots ? '' : !shots.length ? '<p>Auf der Karte sind noch keine Screenshots. Öffne im Spiel das Rosalina-Menü und wähle „Take screenshot“.</p>'
  : `<div class="row"><button class="go" data-a="shotsave" data-v="all">Alle speichern (${shots.length})</button><button data-a="shotsave" data-v="pick" id="shp"${shotPick.size ? '' : ' disabled'}>Ausgewählte speichern</button><label class="row"><input type="checkbox" class="tick" id="split"${split ? ' checked' : ''}><span>Beide Bildschirme einzeln</span></label></div><div class="gal">${shots.slice(0, shotN).map(shotTile).join('')}</div>${shots.length > shotN ? `<div class="row"><button data-a="shotmore">Mehr anzeigen</button><span class="meta">${shotN} von ${shots.length}</span></div>` : ''}`;
function drawShots(D) {
  if (!$('shots')) return;
  $('shots').innerHTML = shotView(); if (!shots) return;
  lazy(shots.slice(0, shotN).filter(s => !s.img && !s.err), async s => {
    if (pf !== 'shots' || !$('shots')) return;
    try { s.img = await api('shot', { D, Names: s.files }); } catch (e) { if (e.code === 'weg') throw e; s.err = 1; }
    const i = shots.indexOf(s); if ($('sh' + i)) $('sh' + i).innerHTML = s.img ? `<img src="${s.img}" alt="">` : '<span class="meta">Nicht lesbar</span>';
  });
}
/* Designs */
const dCard = (d, i) => `<div class="box" id="ds${i}"><div class="dprev">${d.img ? `<button data-a="dbig" data-v="${i}" aria-label="Bild vergrößern"><img src="${esc(d.img)}" alt=""></button>` : `<span class="meta">${d.ok ? 'Ohne Vorschau' : d.err ? esc(d.err) : 'Lädt …'}</span>`}</div><h3>${esc(d.name)}</h3><p class="meta">${[d.author && `von ${esc(d.author)}`, d.music ? 'mit Musik' : '', d.size ? wsize(d.size) : ''].filter(Boolean).join(', ')}</p>${d.desc && d.desc !== d.name ? `<p>${esc(d.desc)}</p>` : ''}<div class="row" style="margin-top:10px">${b2('ddel', i, 'Löschen')}</div></div>`;
const dView = () => !designs ? '' : !designs.length ? '<p>Auf der Karte liegen noch keine Designs und keine Startbilder.</p>' : [['theme', 'Designs'], ['splash', 'Startbilder']].map(([k, t]) => designs.some(d => d.kind === k) ? `<h3>${t}</h3><div class="gal wide">${designs.map((d, i) => d.kind === k ? dCard(d, i) : '').join('')}</div>` : '').join('');
function drawDesigns(D) {
  if (!$('designs')) return;
  $('designs').innerHTML = dView(); if (!designs) return;
  lazy(designs.filter(d => !d.ok && !d.err), async d => {
    if (pf !== 'designs' || !$('designs')) return;
    try { const x = await api('design', { D, P: d.p }); Object.assign(d, x, { kind: d.kind, name: x.name || d.name, ok: 1 }); } catch (e) { if (e.code === 'weg') throw e; d.err = e.message; }
    const i = designs.indexOf(d); if ($('ds' + i)) $('ds' + i).outerHTML = dCard(d, i);
  });
}
const addDesigns = l => l.length && work(null, async () => {
  const D = await pickSrc(), ok = [], bad = [];
  for (const f of l) {
    busyMsg(`„${esc(f.name)}“ wird geprüft und kopiert …`);
    try { await raw(`design/put?d=${D}&name=${encodeURIComponent(f.name)}`, f); ok.push(f.name); } catch (e) { if (e.code) throw e; bad.push(`${f.name}: ${e.message}`); }
  }
  await loadDesigns(D);
  if (bad.length) throw new Error((ok.length ? `Kopiert: ${ok.length}. ` : '') + bad.join(' '));
  say('nout', true, `Fertig. Kopiert: ${ok.length}. Öffne auf dem 3DS Anemone3DS, um sie einzuschalten.`);
});
const loadDesigns = async D => { designs = await api('designs', { D }); designs.D = D; drawDesigns(D); };
/* Rettung */
const RESCUE = [
  ['Die LED blinkt weiß, rosa oder rot, dann geht die Konsole aus', ['Die Startdatei `boot.firm` fehlt oder ist beschädigt. Der Assistent legt eine neue auf die Karte.', 'Kommt rosa oder rot aus heiterem Himmel immer wieder, kann der Arbeitsspeicher der Konsole defekt sein: [Test im Wiki](https://wiki.hacks.guide/wiki/3DS:Hardware_test).'], () => b2('copy', 'restore', 'Startdatei erneuern')],
  ['Der Bildschirm bleibt schwarz, das blaue Licht leuchtet', ['**1.** Schalte aus, stecke die SD-Karte neu ein und schalte wieder ein.', '**2.** Nimm die Spielkarte heraus, schalte ein und warte bis zu zehn Minuten.', '**3.** Lege den Ordner `Nintendo 3DS` mit dem ersten Knopf beiseite und probiere, ob die Konsole startet.', '**4.** Startet sie, liegt es am Inhalt dieses Ordners. Hole ihn zurück und setze dann die Daten des HOME-Menüs zurück. Deine Spiele bleiben, nur die Anordnung der Symbole geht verloren.', '**5.** Startet sie nicht, halte beim Einschalten {L} + {R} + {Oben} + {A}. Erscheint das System-Update, führe es aus.', '**6.** Hilft alles nichts, ist [CTRTransfer](' + G + 'ctrtransfer) der letzte Weg. Frag vorher auf [Discord](' + DISCORD + ') nach.'], () => b2('rescue', 'n3ds-off', 'Ordner Nintendo 3DS beiseitelegen') + b2('rescue', 'home', 'HOME-Menü zurücksetzen')],
  ['Das HOME-Menü stürzt ab, seit ich ein Design benutze', ['Der Assistent legt die Daten der Designs beiseite. Die Konsole startet dann mit dem normalen Aussehen.', 'Hilft das nicht, setze auch das HOME-Menü zurück.'], () => b2('rescue', 'theme', 'Designdaten zurücksetzen') + b2('rescue', 'home', 'HOME-Menü zurücksetzen')],
  ['„Failed to apply 1 FIRM patch(es)“ oder „Current process: pm“', ['Luma3DS ist zu alt für deine Systemversion. Der Assistent spielt die neueste Fassung auf.'], () => b2('copy', 'restore', 'Luma3DS erneuern')],
  ['Spiele oder Programme fehlen', ['Halte beim Einschalten {Select} und lies die gelbe Schrift unten.', '**Booted from CTRNAND via B9S:** Die Konsole liest die Karte nicht. Erneuere die Startdatei und teste die Karte.', '**Booted from SD via B9S:** Die Karte wird gelesen. Lösche nichts, sondern folge der [Wiki-Seite](https://wiki.hacks.guide/wiki/3DS:Missing_Titles).'], () => b2('copy', 'restore', 'Startdatei erneuern') + b2('totool', 'test', 'Karte testen')],
  ['Blauer Bildschirm „BOOTROM ERROR“', ['Warte zuerst fünf Minuten. Manchmal ist es nur ein Startbild, das wie ein Fehler aussieht.', 'Bleibt es dabei, hilft die SD-Karte nicht weiter. Meist braucht es eine ntrboot-Karte, oder die Hardware ist defekt. Frag auf [Discord](' + DISCORD + ') nach.'], () => ''],
  ['„Unable to mount CTRNAND“ oder das System ist beschädigt', ['Hast du beim Modden das System gesichert, lege die Sicherung zurück nach `gm9/backups`. GodMode9 kann sie auf der Konsole einspielen.', 'Das Einspielen überschreibt den internen Speicher. Lass dir dabei auf [Discord](' + DISCORD + ') helfen und benutze nur die Sicherung genau dieser Konsole.', 'Ohne Sicherung hilft oft [CTRTransfer](' + G + 'ctrtransfer).'], () => b2('pf', 'backups', 'Zu den Backups')],
];
const asideBox = s => s && (s.off || s.home || s.theme) ? `<div class="box"><h3>Liegt gerade beiseite</h3><div class="row" style="margin-top:12px">${s.off ? b2('rescue', 'n3ds-on', 'Ordner Nintendo 3DS zurückholen') : ''}${s.home ? b2('rescue', 'home-back', 'Alte HOME-Menü-Daten zurückholen') : ''}${s.theme ? b2('rescue', 'theme-back', 'Alte Designdaten zurückholen') : ''}</div></div>` : '';
async function loadAside() { let s = null; if (sel) try { s = await api('rescue', { D: sel }); } catch {} if ($('aside')) $('aside').innerHTML = asideBox(s); }
/* Pretendo */
const olist = l => `<ol class="ol">${l.map(x => `<li>${md(x)}</li>`).join('')}</ol>`;
const PF = {
  wartung: ['Wartung', () => `<p>Für Konsolen, die schon gemoddet sind. Der Assistent schaut nach, was auf der Karte fehlt oder veraltet ist.</p>${panel('Karte prüfen', 'Beim Prüfen wird nichts verändert.', goBtn('care', '', 'Karte prüfen'))}<div id="cout"></div>`],
  apps: ['Homebrew', () => `<p>Die Programme kommen direkt von ihren Entwicklern auf GitHub. Auf der Konsole startest du sie über den Homebrew Launcher.</p><div id="applist">${appList()}</div>${panel('Auf die Karte kopieren', 'Lädt die angekreuzten Programme und legt sie in den Ordner 3ds.', goBtn('apps', '', 'Ausgewählte kopieren'))}`],
  rettung: ['Rettung', () => `<p>Die Konsole startet nicht mehr richtig? Wähle, was sie macht. Gelöscht wird dabei nichts, der Assistent legt Daten nur beiseite.</p>${panel('SD-Karte der Konsole', 'Schalte die Konsole aus und stecke ihre Karte in den Computer.', '')}<div id="aside"></div><div>${RESCUE.map(([q, a, b]) => `<details><summary>${esc(q)}</summary><div><ul${a[0].startsWith('**1.') ? ' style="list-style:none;padding:0"' : ''}>${a.map(x => `<li>${md(x)}</li>`).join('')}</ul>${b() ? `<div class="row" style="margin-top:12px">${b()}</div>` : ''}</div></details>`).join('')}</div>`],
  saves: ['Spielstände', () => `<p>So überleben deine Spielstände auch eine kaputte Karte. Auf dem 3DS hilft dabei das Programm Checkpoint, es ist nach dem Modden schon installiert.</p><div class="box"><h3>Zuerst auf dem 3DS</h3>${olist(['Öffne **Checkpoint** und wähle ein Spiel. Halte {Y} zwei Sekunden, um alle auszuwählen.', 'Drücke {L} für eine neue Kopie. Wiederhole das, sooft du etwas Wichtiges erreicht hast.'])}</div>${srcPanel('Auf den Computer holen', 'Kopiert alle Kopien aus Checkpoint und prüft sie. Frühere Sicherungen bleiben erhalten.', goBtn('saveget', '', 'Spielstände sichern'), destPick())}<h3>Verlauf</h3><div id="savelist" style="display:grid;gap:16px">${bakList(true)}</div><p class="meta">${md('Nach dem Zurücklegen öffnest du auf dem 3DS Checkpoint, wählst das Spiel und die Kopie und drückst {R}. Erst dann ist der alte Spielstand wieder da.')}</p>`],
  shots: ['Screenshots', () => `<p>${md('Bilder machst du auf dem 3DS mit {L} + {Unten} + {Select} und dann „Take screenshot“.')}</p>${srcPanel('Screenshots ansehen', 'Gespeichert wird als PNG unter Downloads im Ordner 3DS, Screenshots.', goBtn('shotload', '', 'Bilder anzeigen'))}<div id="shots" class="stack">${shotView()}</div>`],
  designs: ['Designs', () => `<p>${md('Designs und Startbilder findest du zum Beispiel auf [Theme Plaza](https://themeplaza.art/). Lade dort die ZIP-Datei, der Assistent prüft sie und legt sie an die richtige Stelle.')}</p>${srcPanel('Designs auf der Karte', 'Eingeschaltet werden sie auf dem 3DS mit dem Programm Anemone3DS.', goBtn('dload', '', 'Designs anzeigen') + '<button data-a="dpick">ZIP-Dateien hinzufügen</button><input type="file" id="dfile" accept=".zip" multiple hidden>')}<div id="designs" class="stack">${dView()}</div>`],
  pretendo: ['Online spielen', () => `<p>${md('Nintendo hat die Server abgeschaltet. [Pretendo](https://pretendo.network/) ist ein kostenloser Ersatz von Fans. Noch läuft nicht jedes Spiel, eine [Liste](https://pretendo.network/progress) zeigt den Stand.')}</p>${panel('1. Karte vorbereiten', 'Lädt das Programm Nimbus, legt es auf die Karte und stellt Luma3DS passend ein. Ist Luma3DS zu alt, wird es gleich erneuert.', goBtn('pretendo', '', 'Jetzt vorbereiten'))}
    <div class="box"><h3>2. An der Konsole umschalten</h3>${olist(['Stecke die Karte ein. Halte {Select} und schalte die Konsole ein. Bei **Enable loading external FIRMs and modules** und **Enable game patching** muss ein Kreuz stehen. Drücke {Start} zum Speichern.', 'Öffne den **Homebrew Launcher** und starte **Nimbus**.', 'Wähle **Pretendo** und drücke {Start}, damit die Konsole neu startet.', 'Halte {L} + {Unten} + {Select}. Im Rosalina-Menü muss **Plugin Loader** auf **Enabled** stehen.'])}</div>
    <div class="box"><h3>3. Konto anlegen</h3>${olist(['Öffne die Systemeinstellungen und dort die Einstellungen für die **Nintendo Network ID**.', 'Lege ein neues Konto an. Es heißt bei Pretendo **PNID** und gilt nur dort. Nimm einen anderen Namen und ein anderes Passwort als bei Nintendo.'])}</div>
    <div class="box bad"><b>Wichtig:</b><ul><li>Lösche deine alte Nintendo Network ID nicht. An ihr hängen Käufe, Designs und Daten der Pokémon Bank.</li><li>Mach keine Datenübertragung zwischen zwei Konsolen, solange Pretendo aktiv ist. Danach kommst du sonst eventuell nicht mehr online.</li><li>Beim Wechsel zwischen den Netzen können Abzeichen aus der Sammelzentrale verschwinden.</li><li>Zurück zu Nintendo geht jederzeit: Nimbus öffnen und dort Nintendo wählen.</li></ul></div>`],
  backups: ['Backups', () => `${panel('Karte für das Zurückkopieren', 'Eine ganze SD-Karte lässt sich nur auf eine leere, frisch formatierte Karte zurückkopieren. Die Sicherung des Systems kommt nach gm9/backups, eingespielt wird sie dann auf der Konsole mit GodMode9.', '')}<div id="baklist" style="display:grid;gap:16px">${bakList()}</div>`],
  umzug: ['Größere Karte', () => { const k = Math.min(S.mv || 0, 3); return `<p class="meta">Umzug auf eine andere SD-Karte, Schritt ${k + 1} von 4</p><h3>${MOVE[k][0]}</h3>${MOVE[k][1]()}<div class="foot"><button data-a="mv" data-v="${k - 1}"${k ? '' : ' disabled'}>Zurück</button><button class="go" data-a="mv" data-v="${k === 3 ? 0 : k + 1}">${k === 3 ? 'Fertig' : 'Weiter'}</button></div>`; }],
  konsolen: ['Konsolen', () => `<p>Jede Konsole hat ihren eigenen Fortschritt, und neue Sicherungen werden ihr zugeordnet.</p>${ROOT.items.map(x => `<div class="box"><div class="row"><input type="text" data-con="${x.id}" value="${esc(x.name)}" maxlength="40" aria-label="Name der Konsole" style="max-width:280px">${x.id === ROOT.cur ? '<b>Aktiv</b>' : b2('conuse', x.id, 'Zu dieser wechseln')}${ROOT.items.length > 1 ? b2('condrop', x.id, 'Entfernen') : ''}</div></div>`).join('')}<div class="row"><button class="go" data-a="conadd">Konsole hinzufügen</button></div>`],
};
async function loadPflege() {
  if (pf === 'apps') { try { apps = await api('apps?d=' + sel); } catch { apps = []; } if ($('applist')) $('applist').innerHTML = appList(); }
  if (pf === 'backups') { try { baks = await api('backups'); } catch { baks = []; } if ($('baklist')) $('baklist').innerHTML = bakList(); }
  if (pf === 'saves') { try { baks = await api('backups'); } catch { baks = []; } if ($('savelist')) $('savelist').innerHTML = bakList(true); }
  if (pf === 'rettung') loadAside();
  if (pf === 'shots' && shots) drawShots(shots.D);
  if (pf === 'designs' && designs) drawDesigns(designs.D);
}
/* Löschende Knöpfe fragen einmal nach. */
const sure = (b, t) => { if (b.dataset.sure) return true; b.dataset.sure = 1; b.textContent = t; b.classList.add('go'); return false; };
let working = false, skipped = false;
/* Sperrt die Knöpfe, solange etwas läuft, damit nichts doppelt oder durcheinander passiert. */
async function work(b, f) {
  if (working) return;
  working = true; const all = [...document.querySelectorAll('.box button, [data-a=next], [data-a=prev]')].filter(x => !x.disabled); all.forEach(x => { x.disabled = true; });
  if ($('nout')) $('nout').innerHTML = '';
  try { await idle; await f(); } catch (e) { say('nout', false, e.message); if (e.code === 'weg') { wl = null; if ($('src')) drawSrc(); } else if (e.code) await showFix(e.code); }
  working = false; all.forEach(x => { x.disabled = false; });
  if ($('must')) document.querySelector('[data-a=next]').disabled = !$('must').hidden;
  if (skipped) { skipped = false; render(true); } else if ($('nout')?.innerHTML && !$('nout').querySelector('.ready')) $('nout').scrollIntoView({ block: 'nearest' });
}
/* Vorschaubilder kommen nacheinander, und nur solange nichts anderes die Karte oder das WLAN braucht. */
let idle = Promise.resolve(), lazyRun = 0;
async function lazy(list, f) {
  const run = ++lazyRun;
  for (const x of list) {
    while (working) await new Promise(r => setTimeout(r, 150));
    if (run !== lazyRun) return;
    let gone = false; idle = f(x).catch(e => { gone = e.code === 'weg'; }); await idle; if (gone) return;
  }
}
const busyMsg = t => { if ($('nout')) $('nout').innerHTML = `<p style="margin-top:12px">${t}</p>`; };
async function pickCard() {
  await loadDrives(); const D = drv.find(d => d.letter === sel);
  if (!D) throw new Error(drv.length ? 'Wähle zuerst die SD-Karte aus.' : 'Keine SD-Karte gefunden. Stecke sie ein.');
  return D;
}
function tick(re) { const c = rawCard(); if (!c || view() !== 'anleitung') return; const k = nativeCard(c).steps.findIndex(x => re.test([].concat(x)[0])), t = $('t' + k); if (t && !t.checked) t.click(); }
// Das Signal, auf das man am Computer wartet: groß, grün und immer im Bild.
function ready(before) {
  note(`OK: ${before ? before + ' ' : ''}Karte ist bereit.`);
  if (!$('nout')) return;
  $('nout').innerHTML = `<div class="box ready"><svg viewBox="0 0 96 96" aria-hidden="true"><path d="M20 12h38l18 18v54H20z" fill="#fff"/><path d="M29 20h6v14h-6zM41 20h6v14h-6zM53 20h6v14h-6z" fill="#147a3d"/><path d="M33 58l11 11 20-23" fill="none" stroke="#147a3d" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/></svg><div><b>Karte ist bereit</b><p>Du kannst sie jetzt herausziehen.</p></div></div>${before ? `<p class="box" style="margin-top:8px">${esc(before)}</p>` : ''}`;
  $('nout').scrollIntoView({ block: 'center' });
}
async function ejectNow(D, before) {
  busyMsg('Karte wird abgemeldet …');
  try { await api('eject', { D: D.letter }); } catch (e) { throw new Error((before ? before + ' Aber: ' : '') + e.message); }
  sel = ''; await loadDrives(); ready(before);
}
/* Prüft nach getaner Arbeit die Karte und meldet sie ab, wenn sie als Nächstes in die Konsole gehört. */
async function wrapUp(D, text) {
  const c = view() === 'anleitung' ? rawCard() : null;
  if (c?.check) {
    busyMsg('Karte wird geprüft …');
    const res = await checkSD((await api('list?d=' + D.letter)).map(e => ({ webkitRelativePath: e.p, size: e.s })), c.check, D);
    if ($('sdout')) showCheck(res);
    if (res.some(x => !x.ok)) { say('nout', false, 'Die Prüfung der Karte hat noch etwas gefunden. Schau unten bei „Liegt alles richtig?“.'); if (c.check === 'mset9') await showFix(); return; }
  }
  if (ejects(c)) await ejectNow(D, text); else say('nout', true, text);
  tick(/Jetzt erledigen|Jetzt sichern|Auf die neue Karte kopieren/);
}
/* Tempo und Restzeit, gemessen über die letzte halbe Minute. */
const left = s => s < 60 ? 'weniger als eine Minute' : s < 5400 ? `etwa ${Math.round(s / 60)} Min.` : `etwa ${Math.floor(s / 3600)} Std. ${Math.round(s % 3600 / 60)} Min.`;
function pace() {
  const h = [], start = Date.now();
  return (done, total) => {
    const n = Date.now(); h.push([n, done]); while (h.length > 2 && n - h[0][0] > 30000) h.shift();
    const rate = (done - h[0][1]) / Math.max(1, n - h[0][0]) * 1000;
    return n - start < 4000 || !(rate > 0) ? '' : `<br>${rate < 1e6 ? Math.round(rate / 1e3) + ' KB/s' : (rate / 1e6).toLocaleString('de-DE', { maximumFractionDigits: 1 }) + ' MB/s'}, noch ${left((total - done) / rate)}`;
  };
}
async function runJob(kind, D, Dir) {
  await api('job', { Kind: kind, D: D?.letter || '', Dir, Owner: ROOT.cur });
  return watchJob('Karte nicht herausziehen.');
}
async function watchJob(warn) {
  const eta = pace();
  busyMsg('Dateien werden gelesen …');
  for (;;) {
    await new Promise(r => setTimeout(r, 400));
    const j = await api('job'), pc = j.total ? Math.min(99, Math.floor(j.done / j.total * 100)) : 0;
    if (!j.run) { if (j.err) throw new Error(j.err); return j; }
    if ($('nout') && j.total) {
      if (!$('jbar')) $('nout').innerHTML = '<p style="margin-top:12px"><progress id="jbar" max="100" style="width:100%"></progress></p><p id="jtxt" class="meta"></p><p><button id="jstop">Abbrechen</button></p>';
      $('jbar').value = pc; $('jtxt').innerHTML = `${pc} %, ${gb(j.done)} von ${gb(j.total)}. ${warn}${eta(j.done, j.total)}`;
      $('jstop').onclick = () => { $('jstop').disabled = true; api('stop', {}); };
    }
  }
}

/* ---------- WLAN: Dateien direkt mit der App ftpd auf der Konsole austauschen ---------- */
let wl = null; // { addr, dir, list, pick } solange die Verbindung steht
let wq = null; // Dateien, die auf eine Antwort wegen Überschreiben warten
const wsize = n => n < 1000 ? n + ' B' : n < 1e6 ? Math.round(n / 1000) + ' KB' : gb(n);
const wtime = t => /^\d{14}$/.test(t) && t > '2001' ? `${t.slice(6, 8)}.${t.slice(4, 6)}.${t.slice(0, 4)}` : '';
const wjoin = n => (wl.dir === '/' ? '' : wl.dir) + '/' + n;
const wlForm = () => `<div class="two"><div class="box"><h3>So verbindest du dich</h3><ol style="margin:10px 0 0;padding-left:20px"><li>Schalte am 3DS das WLAN ein. Computer und 3DS müssen im selben Netz sein.</li><li>Öffne auf dem 3DS die App <b>ftpd</b> und lass sie offen.</li><li>Klicke auf <b>3DS suchen</b>. Der Assistent findet die Konsole selbst.</li></ol><div class="row" style="margin-top:14px"><button class="go" data-a="wfind">3DS suchen</button></div><div id="wfound" role="status"></div></div>
  <div><form id="wf"><label for="wip" style="display:block;margin-bottom:6px;font-weight:700">Oder IP-Adresse aus ftpd eintippen</label><input type="text" id="wip" inputmode="decimal" autocomplete="off" spellcheck="false" placeholder="192.168.178.25" value="${esc(ROOT.ftp || '')}"><div class="row" style="margin-top:12px"><button>Verbinden</button></div></form><div id="nout" role="status"></div><p class="meta" style="margin-top:14px">ftpd fehlt noch? Du findest es unter <a href="#pflege">Pflege</a> bei „Homebrew“.</p></div></div>`;
const wlPath = () => { const p = wl.dir.split('/').filter(Boolean); return ['<button data-a="wgo" data-v="/">SD-Karte</button>', ...p.map((n, i) => `<button data-a="wgo" data-v="${esc('/' + p.slice(0, i + 1).join('/'))}">${esc(n)}</button>`)].join('<span aria-hidden="true">/</span>'); };
const wlRows = () => wl.list.length ? wl.list.map((e, i) => `<li><input type="checkbox" class="tick" data-wp="${i}" aria-label="${esc(e.name)}"${wl.pick.has(e.name) ? ' checked' : ''}><span>${e.dir ? `<button data-a="wgo" data-v="${esc(wjoin(e.name))}" class="wd">${esc(e.name)}</button>` : esc(e.name)}</span><small>${e.dir ? 'Ordner' : wsize(e.size)}</small><small>${wtime(e.time)}</small></li>`).join('') : '<li class="meta">Dieser Ordner ist leer.</li>';
const wlView = () => `<div class="row"><b>Verbunden mit ${esc(wl.addr)}</b><button data-a="woff">Trennen</button></div>
  <div class="box wl" id="wdrop"><div class="row wpath">${wlPath()}</div>
  <div class="row" style="margin-top:12px"><button class="go" data-a="wpick" data-v="wfiles">Dateien auf den 3DS</button><button data-a="wpick" data-v="wdir">Ordner auf den 3DS</button><button data-a="wmk">Neuer Ordner</button><button data-a="wgo" data-v="${esc(wl.dir)}"><span>Aktualisieren</span></button></div>
  <input type="file" id="wfiles" multiple hidden><input type="file" id="wdir" webkitdirectory hidden>
  <div id="nout" role="status"></div><ul class="wlist">${wlRows()}</ul>
  <div class="row" id="wsel">${wlSel()}</div><p class="meta" style="margin-top:10px">Du kannst Dateien und Ordner auch aus dem Explorer hierher ziehen.</p></div>`;
const wlSel = () => { const n = wl.pick.size; return `<button class="go" data-a="wget"${n ? '' : ' disabled'}><span>Auf den Computer kopieren</span></button><button data-a="wdel"${n ? '' : ' disabled'}><span>Löschen</span></button><span class="meta">${n ? `${n} ausgewählt` : 'Kreuze Dateien oder Ordner an.'}</span>`; };
const wlDraw = () => { if (view() === 'wlan') $('work').innerHTML = VIEWS.wlan(); };
const wlLoad = async dir => { const l = await api('ftp/list', { Dir: dir }); if (dir !== wl.dir) wl.pick.clear(); wl.dir = dir; wl.list = l; wl.pick = new Set(l.filter(e => wl.pick.has(e.name)).map(e => e.name)); };
/* Führt eine Aktion aus und zeigt danach den neuen Stand. f darf eine Erfolgsmeldung zurückgeben. */
async function wlRun(f) {
  if (working) return;
  let ok = '', err = null;
  await work(null, async () => { try { ok = await f(); } catch (e) { err = e; if (e.code === 'weg') wl = null; else if (e.part && wl) await wlLoad(wl.dir).catch(() => {}); } });
  wlDraw();
  if (err) say('nout', false, err.message); else if (ok) say('nout', true, ok);
}
const wlConnect = a => wlRun(async () => {
  busyMsg('Verbindung wird aufgebaut …'); await wlOpen(a);
});
const wlOpen = async a => { await api('ftp/connect', { Addr: a }); wl = { addr: a, dir: '/', list: [], pick: new Set() }; ROOT.ftp = a; save(); await wlLoad('/'); };
/* Eine Datei über XHR, weil fetch keinen Fortschritt beim Hochladen meldet. */
const wlPut = (f, rel, dir, prog, hold) => new Promise((ok, no) => {
  const x = new XMLHttpRequest(); hold(x);
  x.open('POST', `/api/ftp/put?dir=${encodeURIComponent(dir)}&rel=${encodeURIComponent(rel)}`); x.setRequestHeader('X-Key', NAT.key);
  x.upload.onprogress = e => prog(e.loaded);
  x.onload = () => { if (x.status === 200) return ok(); let j = {}; try { j = JSON.parse(x.responseText); } catch {} no(Object.assign(new Error(j.error || 'Unbekannter Fehler'), { code: j.code })); };
  x.onerror = () => no(new Error('Die Datei ließ sich nicht lesen oder die Übertragung brach ab.')); x.onabort = () => no(new Error('Abgebrochen. Schon kopierte Dateien bleiben auf der Karte.'));
  x.send(f);
});
const wlBar = () => { $('nout').innerHTML = '<p style="margin-top:12px"><progress id="jbar" max="100" style="width:100%"></progress></p><p id="jtxt" class="meta"></p><p><button id="jstop">Abbrechen</button></p>'; };
async function wlSend(l) { // l = [{ f, rel }]
  const total = l.reduce((n, x) => n + x.f.size, 0) || 1, dir = wl.dir, eta = pace(); let done = 0, x = null, stop = false;
  wlBar(); $('jstop').onclick = () => { stop = true; $('jstop').disabled = true; x?.abort(); };
  try {
    for (const [i, e] of l.entries()) {
      if (stop) throw new Error('Abgebrochen. Schon kopierte Dateien bleiben auf der Karte.');
      const show = n => { const d = done + Math.min(n, e.f.size); $('jbar').value = Math.min(99, d / total * 100); $('jtxt').innerHTML = `Datei ${i + 1} von ${l.length}, ${wsize(d)} von ${wsize(total)}: ${esc(e.rel)}${eta(d, total)}`; };
      show(0); await wlPut(e.f, e.rel, dir, show, y => { x = y; }); done += e.f.size;
    }
  } catch (e) { e.part = true; throw e; }
  await wlLoad(dir);
  return l.length === 1 ? `„${l[0].rel}“ ist auf dem 3DS.` : `${l.length} Dateien sind auf dem 3DS.`;
}
const wlUp = l => l.length && wlRun(async () => {
  busyMsg('Dateien werden verglichen …');
  const twice = new Set(await api('ftp/clash', { Dir: wl.dir, Names: l.map(x => x.rel) }));
  if (!twice.size) return wlSend(l);
  wq = { l, twice, dir: wl.dir };
}).then(() => {
  if (!wq || !$('nout')) return;
  const t = [...wq.twice], rest = wq.l.length - t.length;
  $('nout').innerHTML = `<div class="box bad" style="margin-top:12px"><b>Auf der Karte gibt es schon:</b> ${t.slice(0, 5).map(esc).join(', ')}${t.length > 5 ? ` und ${t.length - 5} weitere` : ''}<div class="row" style="margin-top:12px"><button data-a="wover" data-v="all">Überschreiben</button>${rest ? '<button data-a="wover" data-v="new">Nur neue kopieren</button>' : ''}<button data-a="wover" data-v="no">Abbrechen</button></div></div>`;
  $('nout').scrollIntoView({ block: 'nearest' });
});
/* Dateien aus dem Explorer, auch ganze Ordner */
async function dropped(items) {
  const out = [], walk = async (e, pre) => {
    if (e.isFile) { out.push({ f: await new Promise((a, b) => e.file(a, b)), rel: pre + e.name }); return; }
    const r = e.createReader(); for (;;) { const l = await new Promise((a, b) => r.readEntries(a, b)); if (!l.length) break; for (const x of l) await walk(x, pre + e.name + '/'); }
  };
  const all = [...items].filter(i => i.kind === 'file').map(i => [i.webkitGetAsEntry?.(), i.getAsFile()]); // nur jetzt lesbar, später sind sie leer
  for (const [e, f] of all) if (e) await walk(e, ''); else if (f) out.push({ f, rel: f.name });
  return out;
}

/* ---------- Zustand ---------- */
const KEY = '3ds-assistent-v1';
const blank = () => ({ s: 'cfw', os: 'win', ticks: {}, done: {}, t: 0 });
let S = blank(), remote = null, timer;
try { S = { ...S, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch {}
/* Im Programm hat jede Konsole ihren eigenen Stand. */
let ROOT = null;
const con = () => ROOT.items.find(x => x.id === ROOT.cur) || ROOT.items[0];
const conName = id => ROOT?.items.find(x => x.id === id)?.name;
const useCon = id => { ROOT.cur = id; S = { ...blank(), ...con().state, os: 'win' }; };
if (NAT) {
  const fresh = !NAT.state;
  ROOT = NAT.state?.v === 2 && NAT.state.items?.length ? NAT.state : { v: 2, cur: 'k1', items: [{ id: 'k1', name: 'Mein 3DS', state: NAT.state || blank() }] };
  if (fresh) { ROOT.simple = true; ROOT.seen = NAT.version; }
  useCon(con().id);
}
useLook(NAT ? ROOT.look : S.look);
const bootedEmpty = !S.t;
let chain = Promise.resolve();
function save() {
  S.t = Date.now();
  try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {}
  if (NAT) { chain = chain.then(() => { con().state = S; return api('state', ROOT); }).catch(() => {}); return; }
  if (remote) { clearTimeout(timer); timer = setTimeout(push, 900); }
}
let busy = false, again = false;
async function push() {
  if (busy) { again = true; return; }
  busy = true;
  try { await remote.set(JSON.parse(JSON.stringify(S))); } catch {}
  busy = false;
  if (again) { again = false; push(); }
}
async function sync() {
  if (NAT) return loadDrives();
  try {
    const [db, user] = await Promise.all([window.claude?.use('db'), window.claude?.use('user')]);
    if (!db || !user) return;
    const id = await user.id(); if (!id) return;
    const doc = db.doc('data/users/' + id + '/progress');
    const snap = await doc.get();
    if (!snap.exists && snap.metadata?.fromCache) return;
    remote = doc;
    const r = snap.exists ? JSON.parse(JSON.stringify(snap.data())) : null;
    if (r && r.t && (bootedEmpty || r.t > S.t)) {
      S = { ...blank(), ...r };
      try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {}
      useLook(S.look); if (['anleitung', 'aussehen', 'tasten'].includes(view())) render();
    } else if (S.t) push();
  } catch {}
}

const parsed = () => S.ver ? parseVersion(S.ver, S.model) : null;
function ctx() {
  if (S.s !== 'go') return null;
  if (S.flow === 'restore' || S.flow === 'update') return { method: S.flow, os: S.os, model: S.model, v: null };
  const v = parsed();
  if (!v || v.err || v.cfw || !S.model) return null;
  return { v, model: S.model, os: S.os, card: S.card, method: S.force && canMset9(v) ? 'mset9' : pickMethod(v, S.model) };
}
const view = () => ({ '#sd-check': 'sd-check', '#hilfe': 'hilfe', '#tasten': 'tasten', '#aussehen': 'aussehen', ...(NAT ? { '#pflege': 'pflege', '#wlan': 'wlan' } : {}) }[location.hash] || 'anleitung');

/* ---------- Einrichtung ---------- */
const OSN = { win: 'Windows', mac: 'Mac', linux: 'Linux', android: 'Android oder ChromeOS', ios: 'iPhone oder iPad' };
const opt = (act, val, title, sub, on, pre = '') => `<button data-a="${act}" data-v="${val}"${on === null ? '' : ` aria-pressed="${!!on}"`}>${pre}<b>${title}</b>${sub}</button>`;
const back = to => `<div class="foot"><button data-a="to" data-v="${to}">Zurück</button></div>`;
const SETUP = {
  cfw() {
    stage(['select', 'power'], 'Was siehst du?', 'Select halten und einschalten');
    return `<h2>Ist deine Konsole schon gemoddet?</h2><p>Das prüfen wir zuerst. Bei gebrauchten Konsolen kommt es öfter vor.</p>
    <ol><li>Schalte die Konsole ganz aus. Die SD-Karte bleibt drin.</li><li>${md('Halte {Select} gedrückt und schalte die Konsole dabei ein.')}</li></ol><h3>Was erscheint?</h3>
    <div class="pick">${opt('cfw', 'no', 'Das normale HOME-Menü', 'Die Konsole ist noch original.', null, screenPic('home'))}${opt('cfw', 'luma', 'Ein Luma3DS-Menü', 'Custom Firmware ist schon drauf.', null, screenPic('luma'))}${opt('cfw', 'other', 'Etwas anderes', 'GodMode9, Decrypt9WIP oder ein unbekanntes Menü.', null, screenPic('other'))}</div>
    <p class="meta">${md('Meldung, dass keine SD-Karte erkannt wurde? Dann muss sie neu als FAT32 formatiert werden: [Anleitung](' + G + 'formatting-sd-(windows)).').replace(/<a [^>]*>Anleitung<\/a>/, NAT ? '<a href="#sd-check">zu den Werkzeugen</a>' : '$&')}</p>`;
  },
  other() {
    stage(['select'], 'Noch einmal\nmit Select', '');
    return `<h2>Probier es noch einmal mit Select</h2><p>${md('GodMode9, Decrypt9WIP, Hourglass9 oder ein „Chainloader“ erscheinen, wenn statt {Select} die Taste {Start} gehalten wurde. Schalte aus und versuche es erneut.')}</p>
    <p>${md('Siehst du dann immer noch etwas Unbekanntes, frag kurz auf [Discord bei Nintendo Homebrew](' + DISCORD + ') nach. Dort wird Englisch gesprochen.')}</p>${back('cfw')}`;
  },
  luma() {
    stage([], 'Luma3DS v…', '');
    return `<h2>Welche Luma3DS-Version steht dort?</h2><p>Die Nummer steht oben im Menü.</p>
    <div class="pick">${opt('lv', 'restore', '8.0 oder neuer', 'Nur Luma3DS auffrischen und Programme einrichten.', null)}${opt('lv', 'update', '7.1', 'Zuerst boot9strap aktualisieren.', null)}${opt('lv', 'a9lh', '7.0.5 oder älter', 'Sehr alte Installation, eigener Weg.', null)}</div>${back('cfw')}`;
  },
  a9lh() {
    stage([], 'arm9loaderhax', '');
    return `<h2>Deine Konsole hat noch arm9loaderhax</h2><p>${md('Dafür gibt es eine eigene Anleitung auf Englisch: [A9LH to B9S](' + G + 'a9lh-to-b9s). Wenn du dort fertig bist, komm hierher zurück und richte die Programme ein.')}</p>
    <div class="foot"><button data-a="to" data-v="luma">Zurück</button><button class="go" data-a="lv" data-v="restore">boot9strap ist jetzt drauf</button></div>`;
  },
  model() {
    stage([], 'Welches Modell?', '');
    const im = a => `<span class="models">${a.map(n => `<img src="img/${n}.png" alt="">`).join('')}</span>`;
    return `<h2>Welches Modell hast du?</h2><p>${md('Schau auf die Oberseite hinten: New-Modelle haben **vier** Schultertasten (L, R, ZL, ZR) und einen kleinen zweiten Stick neben den Knöpfen.')}</p>
    <div class="pick">${opt('model', 'old', 'Old', '3DS, 3DS XL, 2DS', S.model === 'old', im(['old3ds', 'old3dsxl', '2ds']))}${opt('model', 'new', 'New', 'New 3DS, New 3DS XL, New 2DS XL', S.model === 'new', im(['new3ds', 'new3dsxl', 'new2dsxl']))}</div>${back('cfw')}`;
  },
  ver() {
    stage([], S.ver ? 'Ver. ' + S.ver.replace(/^\s*ver\.?\s*/i, '') : 'Ver. ?', 'Unten rechts auf dem oberen Bildschirm');
    return `<h2>Welche Systemversion hat sie?</h2><p>${md('Öffne auf der Konsole die **Systemeinstellungen**. Die Version steht auf dem oberen Bildschirm unten rechts.')}</p>
    <form id="vf"><label for="ver" class="meta">Version, genau wie angezeigt</label><input type="text" id="ver" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="z. B. 11.17.0-50E" value="${esc(S.ver || '')}">
    <p id="verr" class="meta" role="alert" style="color:var(--hot);margin-top:8px"></p>
    <div class="foot"><button type="button" data-a="to" data-v="model">Zurück</button><button class="go">Weiter</button></div></form>`;
  },
  syscfw() {
    stage(['select', 'power'], S.ver || '', '');
    return `<h2>Hier läuft wohl schon Custom Firmware</h2><p>${md('„Sys“ oder „Emu“ statt „Ver.“ zeigt eine Konsole nur, wenn sie schon gemoddet ist. Mach die Prüfung mit {Select} noch einmal. Landest du trotzdem im HOME-Menü, frag auf [Discord](' + DISCORD + ') nach.')}</p>
    <div class="foot"><button data-a="to" data-v="ver">Version ändern</button><button class="go" data-a="to" data-v="cfw">Prüfung wiederholen</button></div>`;
  },
  sdart() {
    stage(['sd'], 'Neu oder\nschon benutzt?', '');
    return `<h2>Welche SD-Karte nimmst du?</h2><p>Es zählt, ob genau diese Karte schon in deinem 3DS gesteckt hat.</p>
    <div class="pick">${opt('sdart', 'used', 'Schon im 3DS benutzt', 'Deine Spiele und Spielstände bleiben erhalten. Die Karte wird nur gesichert, nicht gelöscht.', S.card === 'used')}${opt('sdart', 'new', 'Neue Karte', 'Frisch gekauft oder bisher in einem anderen Gerät. Sie wird für den 3DS formatiert, auch über 32 GB.', S.card === 'new')}</div>
    <p class="meta">Neu und schon eine alte Karte im Gerät? Nimm „Neue Karte“. Der Assistent zeigt dir auch den Umzug.</p>${back('ver')}`;
  },
  os() {
    stage(['sd'], 'SD-Karte', '');
    return `<h2>Womit bearbeitest du die SD-Karte?</h2><p>Die Dateien kommen über einen Kartenleser auf die Karte.</p>
    <div class="pick">${Object.entries(OSN).map(([k, n]) => opt('os', k, n, { win: 'Windows 7 bis 11', mac: 'macOS', linux: 'Auch Steam Deck im Desktop-Modus', android: 'Handy, Tablet, Chromebook', ios: 'Mit Kartenadapter' }[k], S.os === k)).join('')}</div>${back('sdart')}`;
  },
  plan() {
    const v = parsed(); if (!v || v.err || v.cfw || !S.model) { S.s = 'ver'; return SETUP.ver(); }
    const auto = pickMethod(v, S.model), m = S.force && canMset9(v) ? 'mset9' : auto;
    const p = buildPlan({ v, model: S.model, os: S.os, card: S.card, method: m });
    stage([], 'Dein Weg:\n' + METHODS[m].name, `${S.model === 'new' ? 'New' : 'Old'}-Modell, ${v.text}`);
    return `<h2>Dein Weg heißt ${METHODS[m].name}</h2><p>${NAT ? METHODS[m].why.replace('Braucht Python am Computer, ist dafür sehr zuverlässig.', 'Sehr zuverlässig. Das nötige Python ist hier schon dabei.') : METHODS[m].why}</p>
    <div class="two">${p.chapters.map(ch => `<div><h3>${ch.name}</h3><ul>${ch.cards.filter(c => !c.end).map(c => `<li>${c.t}</li>`).join('')}</ul></div>`).join('')}</div>
    <p class="box">Du kannst jederzeit aufhören. Dein Stand bleibt gespeichert.</p>
    ${auto !== 'mset9' && canMset9(v) ? `<p><button data-a="force">${S.force ? 'Doch ' + METHODS[auto].name + ' nehmen (empfohlen)' : 'Lieber MSET9 nehmen'}</button></p>` : ''}
    <div class="foot"><button data-a="to" data-v="${NAT ? 'sdart' : 'os'}">Zurück</button><button class="go" data-a="go">Los geht’s</button></div>`;
  },
};

/* ---------- „Was siehst du gerade?“ ---------- */
const HOME_PIC = '<rect width="200" height="120" fill="#eceef1"/><rect width="200" height="13" fill="#fff"/><rect x="8" y="4" width="22" height="5" rx="2" fill="#9aa0a8"/><rect x="170" y="4" width="22" height="5" rx="2" fill="#9aa0a8"/><rect x="66" y="24" width="68" height="40" rx="6" fill="#fff"/><circle cx="100" cy="44" r="12" fill="#e4572e"/>' + [0, 1, 2, 3, 4, 5].map(i => `<rect x="${12 + i * 30}" y="78" width="25" height="25" rx="5" fill="${['#6fb7e9', '#f2b134', '#7bc67e', '#e4572e', '#a98bd6', '#fff'][i]}"/>`).join('');
const lines = (bg, l, x = 8, y0 = 16) => `<rect width="200" height="120" fill="${bg}"/>` + l.map(([t, c = '#fff', s = 9], i) => `<text x="${x}" y="${y0 + i * 14}" font-size="${s}" fill="${c}" font-family="ui-monospace,Consolas,monospace">${esc(t)}</text>`).join('');
const dialogPic = l => '<rect width="200" height="120" fill="#636b76"/><rect x="18" y="20" width="164" height="80" rx="8" fill="#fff"/>' + l.map((t, i) => `<text x="100" y="${66 - l.length * 7 + i * 15}" text-anchor="middle" font-size="11" font-weight="700" fill="#2b3038">${esc(t)}</text>`).join('') + '<rect x="78" y="82" width="44" height="12" rx="4" fill="#d3c5ea"/>';
const flat = (...c) => c.map((x, i) => `<rect x="${i * 200 / c.length}" width="${200 / c.length + 1}" height="120" fill="${x}"/>`).join('');
const SB9 = (c, end) => lines('#000', [['SafeB9SInstaller', '#fff', 11], ['MicroSD Card   - OK', '#5fe37a'], ['Sighaxed FIRM  - ' + end, c], ['Secret Sector  - OK', '#5fe37a'], ['Crypto Status  - OK', '#5fe37a']]);
const SCREENS = {
  home: () => HOME_PIC,
  luma: () => lines('#000', [['Luma3DS configuration', '#ffd84a', 11], ['Press A to select', '#8fd3ff', 8], ['( ) Autoboot EmuNAND'], ['( ) Enable loading external FIRMs'], ['(x) Enable game patching'], ['( ) Show NAND or user string'], ['Save and exit', '#5fe37a']]),
  sb9: () => SB9('#5fe37a', 'OK') + '<text x="8" y="100" font-size="13" font-weight="700" fill="#ffd84a">← ↑ → ↓ A</text>',
  sb9red: () => SB9('#ff5a4d', 'not found'),
  noplay: () => dialogPic(['Could not play']),
  frozen: () => '<rect width="200" height="120" fill="#e8e2d6"/><circle cx="100" cy="66" r="50" fill="#222"/><circle cx="100" cy="66" r="16" fill="#e4572e"/><rect y="52" width="200" height="17" fill="#1f4fa8"/><text x="40" y="65" font-size="11" fill="#fff">♫ &lt;3 nedwill 2016</text>',
  closed: () => lines('#000', [['An error has occurred'], ['or'], ['An exception occurred']], 30, 48),
  color: () => flat('#e02b2b', '#8b3fc4', '#f58ac0'),
  green: () => flat('#2fae4e'), red: () => flat('#d8231f'), black: () => flat('#050505'),
  update: () => dialogPic(['System Update', 'required']),
  camera: () => '<rect width="200" height="120" fill="#22262c"/><rect x="50" y="34" width="100" height="58" rx="10" fill="#e2e5e9"/><rect x="82" y="24" width="36" height="14" rx="4" fill="#e2e5e9"/><circle cx="100" cy="63" r="21" fill="#22262c"/><circle cx="100" cy="63" r="12" fill="#6fb7e9"/>',
  e003: () => dialogPic(['003-1099']), errcode: () => dialogPic(['Error Code', '000-0000']),
  uptodate: () => dialogPic(['Up to date']), nosd: () => dialogPic(['SD Card', '?']),
  hbl: () => lines('#2c6fb3', [['The Homebrew Launcher', '#fff', 12], ['> nimdsphax', '#ffd84a']], 14, 34),
  white: () => '<rect width="200" height="120" fill="#f4f6f7"/><rect x="30" y="34" width="140" height="52" rx="6" fill="#fff" stroke="#a8adb5"/><text x="100" y="65" text-anchor="middle" font-size="13" font-weight="700" fill="#2b3038">Error</text>',
  mii: () => '<rect width="200" height="120" fill="#ffe7c2"/><circle cx="100" cy="52" r="24" fill="#f6c79a"/><circle cx="92" cy="50" r="3" fill="#333"/><circle cx="108" cy="50" r="3" fill="#333"/><path d="M92 60q8 7 16 0" stroke="#333" stroke-width="2" fill="none"/><path d="M76 48q4-26 24-26t24 26q-24-14-48 0z" fill="#5b3b24"/><path d="M70 120q4-38 30-38t30 38z" fill="#e4572e"/>',
  load: () => '<rect width="200" height="120" fill="#eef0f2"/>' + [0, 1, 2, 3, 4, 5, 6, 7].map(i => `<circle cx="${100 + 24 * Math.cos(i * .785)}" cy="${60 + 24 * Math.sin(i * .785)}" r="5" fill="#3d6fc4" opacity="${.2 + i * .1}"/>`).join(''),
  gm9: () => lines('#000', [['GodMode9', '#ffd84a', 11], ['[root]', '#8fd3ff'], ['[0:] SDCARD'], ['[1:] SYSNAND CTRNAND'], ['[2:] SYSNAND TWLN'], ['[4:] EMUNAND CTRNAND', '#7d8a8d']]),
  setup: () => lines('#000', [['Setup complete!', '#5fe37a', 15], ['Press A to power off']], 22, 52),
  rosalina: () => lines('#1a1a5e', [['Rosalina menu', '#8fd3ff', 12], ['> Take screenshot', '#ffd84a'], ['  Change screen brightness'], ['  Cheats...'], ['  Miscellaneous options...']]),
  space: () => lines('#000', [['Error #04', '#ff5a4d', 14], ['No space']], 22, 52), info5: () => lines('#000', [['Information #05', '#8fd3ff', 14], ['No title database']], 22, 52),
  info17: () => lines('#000', [['Information #17', '#8fd3ff', 14], ['Duplicate NAND backup']], 22, 52), err18: () => lines('#000', [['Error #18', '#ff5a4d', 14], ['MSET9 detected']], 22, 52),
  err22: () => lines('#000', [['Error #22', '#ff5a4d', 14], ['finalize.romfs']], 22, 52),
  other: () => '<rect width="200" height="120" fill="#d0d4d9"/><text x="100" y="82" text-anchor="middle" font-size="62" font-weight="800" fill="#2b3038">?</text>',
};
const screenPic = k => `<svg class="shot" viewBox="0 0 200 120" aria-hidden="true">${SCREENS[k]()}</svg>`;
const seeOpts = id => SEE[id] && [...SEE[id], ['other', 'Etwas anderes', 'Such die Meldung in der Hilfe. Findest du nichts, erzwinge nichts und mach ein Foto vom Bildschirm, damit dir jemand helfen kann.', 'hilfe']];
const seeBox = c => seeOpts(c.id) ? `<div><h3>Was siehst du gerade?</h3><p class="meta" style="margin:4px 0 12px">Die Bilder sind nachgezeichnet. Auf deiner Konsole kann es etwas anders aussehen.</p><div class="pick see">${seeOpts(c.id).map(([k, t], i) => `<button data-a="see" data-v="${i}" aria-pressed="false">${screenPic(k)}<b>${esc(t)}</b></button>`).join('')}</div><div id="seen" role="status"></div></div>` : '';
/* Custom Firmware ist schon da: Was der bisherige Weg an der Konsole verändert hat, wird noch zurückgenommen. */
const UNDO = { 'proxy-aus': 'proxy-an', 'm9-remove': 'm9-setup', 'sk-back': 'sk-region' };
function skipExploit() {
  const cs = plan.cards, at = cs.findIndex(x => x.id === S.i), end = cs.findIndex(x => x.id === 'f-files');
  const files = cs.find(x => COPY[x.check] && x.check !== 'finalize'), lu = cs.findIndex(x => x.id === 'luma');
  const go = cs.findIndex((x, k) => k > lu && k < end && UNDO[x.id] && (S.done[UNDO[x.id]] || at > cs.findIndex(y => y.id === UNDO[x.id])));
  // Liegt Luma3DS noch nicht auf dieser Karte, kommt es über den kurzen Weg darauf.
  if (go < 0 && !(files && S.done[files.id])) { S.flow = 'restore'; S.i = null; return to('go'); }
  const target = go < 0 ? end : go;
  for (let k = 0; k < target; k++) S.done[cs[k].id] = 1;
  ACT.jump(cs[target].id);
}
const SEEGO = { next: 'Erledigt, weiter', skip: 'Diesen Teil überspringen', files: 'Zum Schritt mit den Dateien', plan: 'Methode ändern', sd: NAT ? 'Werkzeuge öffnen' : 'SD-Karte prüfen', hilfe: 'Hilfe öffnen' };

/* ---------- Schrittkarte ---------- */
const where = c => c.at === 'pc' ? (S.os === 'android' || S.os === 'ios' ? 'Diesen Teil machst du am Handy oder Tablet' : 'Diesen Teil machst du am Computer') : 'Diesen Teil machst du an der Konsole';
const pics = a => a?.length ? `<div class="pics">${a.map(f => `<button data-a="pic" data-v="${f}" aria-label="Bild vergrößern"><img src="img/${f}" alt="Bildschirmfoto zu diesem Schritt" loading="lazy"></button>`).join('')}</div>` : '';
function helpList(items) {
  return items.map(h => `<details><summary>${esc(h.q)}</summary><div><ul>${h.a.map(x => `<li>${md(x)}</li>`).join('')}</ul>${h.img ? `<p><img src="img/${h.img}" alt="Schieber an der SD-Karte"></p>` : ''}</div></details>`).join('');
}
const helpFor = gs => gs.flatMap(g => HELP.filter(h => h.g.split(' ').includes(g))).filter((h, i, a) => a.indexOf(h) === i);
function card(plan) {
  let i = plan.cards.findIndex(c => c.id === S.i); if (i < 0) { i = 0; S.i = plan.cards[0].id; }
  const c = nativeCard(plan.cards[i]);
  stage(c.press, c.screen || c.t, c.end ? '' : where(c));
  if (c.end) return `<h2>${c.t}</h2><p>Custom Firmware ist vollständig eingerichtet. Diese Programme sind jetzt auf deiner Konsole:</p>
    <dl class="two">${APPS.map(a => `<div><dt>${a[0]}</dt><dd>${a[1]}</dd></div>`).join('')}</dl>
    <p class="box">${md('Heb die Sicherung aus `/gm9/backups/` gut auf. Ideen für den Anfang stehen im [Wiki](https://wiki.hacks.guide/wiki/3DS:Things_to_do). Online spielen geht wieder über [Pretendo](https://pretendo.network/docs/install/3ds), aber noch nicht mit jedem Spiel.')}</p>
    ${NAT && ROOT.simple ? '<div class="box"><b>Hier gibt es noch mehr.</b> Zum Beispiel Homebrew installieren, Spielstände sichern, Screenshots ansehen und Dateien über WLAN schicken.<div class="row" style="margin-top:12px"><button class="go" data-a="simple" data-v="">Alle Funktionen anzeigen</button></div></div>' : ''}
    <div class="foot"><button data-a="prev">Zurück</button>${NAT ? '<button data-a="conadd">Weitere Konsole einrichten</button>' : '<button data-a="reset">Neue Konsole einrichten</button>'}<a href="#tasten" style="margin-left:auto">Wichtige Tasten ansehen</a></div>`;
  const all = c.steps.every((_, k) => S.ticks[c.id + ':' + k]);
  const ch = plan.chapters[c.ch], n = ch.cards.filter(x => !x.end).length;
  return `<div><p class="meta">${ch.name}, Schritt ${ch.cards.findIndex(x => x.id === c.id) + 1} von ${n}</p><h2 tabindex="-1" id="ct">${c.t}</h2></div>
  ${c.warn ? `<p class="box bad"><b>Achtung.</b> ${md(c.warn)}</p>` : ''}
  ${nativeBox(c)}
  ${c.dl?.length ? `${NAT && COPY[c.check] ? '<details><summary>Lieber selbst herunterladen</summary><div>' : '<div><h3>Herunterladen</h3>'}<div class="dl">${c.dl.map(d => { const [t, u, s] = typeof d === 'string' ? DL[d] : d; return `<a href="${esc(u)}">${esc(t)}<span>${md(s)}</span></a>`; }).join('')}</div>${NAT && COPY[c.check] ? '</div></details>' : '</div>'}` : ''}
  <ul class="steps">${c.steps.map((s, k) => { const [t, ...sub] = [].concat(s); return `<li><label for="t${k}"><input type="checkbox" id="t${k}" data-k="${k}"${S.ticks[c.id + ':' + k] ? ' checked' : ''}><div><span>${md(t)}</span>${sub.length ? `<ul>${sub.map(x => `<li>${md(x)}</li>`).join('')}</ul>` : ''}</div></label></li>`; }).join('')}</ul>
  ${c.info ? `<p class="box">${md(c.info)}</p>` : ''}${c.ok ? `<p class="box">${md(c.ok)}</p>` : ''}
  ${c.check ? `<div class="box"><h3>Liegt alles richtig?</h3><p>${NAT ? 'Nach dem Kopieren prüft der Assistent das von selbst. Hier kannst du die Prüfung wiederholen.' : 'Wähle die SD-Karte aus, dann prüft der Assistent die Dateien. Die Prüfung läuft nur in deinem Browser.'}</p>${checker(c.check)}</div>` : ''}
  ${pics(c.img)}
  ${c.help ? `<div><h3>Etwas klappt nicht?</h3>${helpList(helpFor(c.help))}</div>` : ''}
  ${seeBox(c)}
  <div class="foot"><button data-a="prev">Zurück</button><button class="go" data-a="next"${c.must && !all ? ' disabled' : ''}>Erledigt, weiter</button>${c.must ? `<p id="must"${all ? ' hidden' : ''}>Hier bitte jeden Punkt einzeln abhaken.</p>` : ''}</div>
  <details><summary>Alle Schritte und Konsole ändern</summary><div>${plan.chapters.map(h => `<p class="meta">${h.name}</p><ul>${h.cards.map(x => `<li><a href="#anleitung" data-a="jump" data-v="${x.id}">${x.t}</a>${S.done[x.id] ? ' (erledigt)' : ''}</li>`).join('')}</ul>`).join('')}
  <div class="row" style="margin-top:12px">${S.flow === 'stock' ? '<button data-a="to" data-v="plan">Konsole oder Methode ändern</button>' : ''}<button data-a="reset">Ganz von vorn anfangen</button></div></div></details>`;
}

/* ---------- SD-Prüfung ---------- */
const checker = key => NAT ? `${view() === 'anleitung' || tool && tool !== 'format' ? '' : drvPick()}<div class="row" style="margin-top:12px"><button class="go" data-a="sd" data-v="${key}">SD-Karte prüfen</button></div><div id="sdout" role="status"></div>` : `<div class="row" style="margin-top:12px"><button class="go" data-a="sd" data-v="${key}">SD-Karte auswählen</button></div><input type="file" id="sdin" webkitdirectory multiple hidden><div id="sdout" role="status"></div>`;
const ROOTS = /^(nintendo 3ds|nintendo dsiware|private|dcim|luma|boot9strap|3ds|config|gm9|cias|themes|splashes|files9)$/i;
function relPaths(files) {
  const list = files.map(f => ({ f, p: (f.webkitRelativePath || f.name).replace(/^\/+/, '') }));
  if (NAT) return list;
  const first = list[0]?.p.split('/')[0];
  const wrapped = list.length && list.every(x => x.p.includes('/') && x.p.split('/')[0] === first) && !ROOTS.test(first);
  return list.map(x => ({ f: x.f, p: wrapped ? x.p.slice(first.length + 1) : x.p }));
}
async function checkSD(files, key, D) {
  const C = CHECKS[key], L = relPaths(files), low = L.map(x => x.p.toLowerCase()), out = [];
  const add = (ok, t, s = '') => out.push({ ok, t, s });
  if (!L.length) return [{ ok: false, t: 'Hier sind keine Dateien', s: 'Wähle das Laufwerk der SD-Karte selbst aus.' }];
  const n3 = L.filter(x => /^nintendo 3ds\//i.test(x.p));
  const deep = low.find(p => /.+\/nintendo 3ds\//.test(p) && !p.startsWith('nintendo 3ds/'));
  add(n3.length > 0, 'Ordner Nintendo 3DS', n3.length ? '' : deep ? 'Du hast einen übergeordneten Ordner gewählt. Wähle die SD-Karte selbst.' : 'Nicht gefunden. Hast du wirklich die oberste Ebene der SD-Karte gewählt? Eine neue Karte muss einmal in der eingeschalteten Konsole gewesen sein.');
  for (const [want, src, label, min] of C.files) {
    const re = want instanceof RegExp, name = label || want;
    const k = re ? L.findIndex(x => want.test(x.p)) : low.indexOf(want.toLowerCase());
    if (k >= 0) {
      const size = L[k].f.size;
      if (!size || (min && size < min)) add(false, name, 'Die Datei ist leer oder unvollständig. Lade sie neu herunter.');
      else add(true, name);
      continue;
    }
    const base = re ? null : want.split('/').pop().toLowerCase();
    const dbl = !re && low.findIndex(p => p.startsWith(want.toLowerCase() + '.') && !low.includes(want.toLowerCase()) && !/\.sha$/.test(p));
    const els = re ? L.findIndex(x => /soundhax[^/]*\.m4a$/i.test(x.p) && want.test(x.p.split('/').pop())) : low.findIndex(p => p.split('/').pop() === base);
    if (!re && dbl >= 0) add(false, name, `Heißt gerade „${L[dbl].p}“. Entferne die zusätzliche Endung.`);
    else if (els >= 0) add(false, name, `Liegt in „${L[els].p}“, gehört aber nach „/${re ? '' : want}“.`);
    else add(false, name, `Fehlt. Quelle: ${src}.`);
  }
  if (D) {
    add(D.fs === 'FAT32', 'Dateisystem', D.fs === 'FAT32' ? 'FAT32' : `Die Karte hat ${D.fs || 'kein erkennbares Format'}, der 3DS braucht FAT32. Sichere sie zuerst und formatiere sie dann neu.`);
    add(D.free >= 1.5e9, 'Freier Platz', gb(D.free) + ' frei' + (D.free >= 1.5e9 ? '' : '. Für die Sicherung am Ende brauchst du 1,5 GB.'));
  }
  const at = p => L[low.indexOf(p)]?.f;
  const firm = at('boot9strap/boot9strap.firm'), sha = at('boot9strap/boot9strap.firm.sha');
  if (firm && sha && C.files.includes(B9[0]) && (NAT || crypto.subtle)) {
    try {
      const native = D ? await api('b9s?d=' + D.letter) : null;
      const a = D ? [] : new Uint8Array(await crypto.subtle.digest('SHA-256', await firm.arrayBuffer())), b = D ? [] : new Uint8Array(await sha.arrayBuffer());
      const ok = D ? native : b.length === 32 && a.every((x, i) => x === b[i]);
      add(ok, 'Prüfsumme von boot9strap', ok ? 'Die Datei ist unbeschädigt.' : 'Stimmt nicht. Lade boot9strap neu herunter und ersetze beide Dateien.');
    } catch { add(false, 'Prüfsumme von boot9strap', 'Die Datei konnte nicht gelesen werden. Stecke die Karte neu ein.'); }
  }
  const id0 = new Map();
  for (const x of n3) { const s = x.p.split('/'); if (/^[0-9a-f]{32}$/i.test(s[1]) && s.length > 3) { if (!id0.has(s[1])) id0.set(s[1], new Set()); id0.get(s[1]).add(s[2]); } }
  const id1 = [...id0.values()].flatMap(s => [...s]);
  const hacked = id1.filter(n => /_user-id1$/i.test(n) || (!/^[0-9a-f]{32}$/i.test(n) && /[^\x20-\x7e]/.test(n)));
  if (C.ids && n3.length) {
    add(id0.size === 1, 'Genau ein Profil (ID0)', id0.size === 1 ? '' : `Gefunden: ${id0.size}. Siehe Hilfe zu „Error 04“.`);
    const plain = id1.filter(n => /^[0-9a-f]{32}(_user-id1)?$/i.test(n)).length;
    if (id0.size === 1) add(plain === 1, 'Genau ein Datenordner (ID1)', plain === 1 ? '' : `Gefunden: ${plain}. Siehe Hilfe zu „Error 05“.`);
  }
  if (C.clean && n3.length) add(!hacked.length, 'MSET9 ist entfernt', hacked.length ? 'MSET9 ist noch aktiv. Führe den Schritt „MSET9 entfernen“ aus.' : '');
  return out;
}
function showCheck(r) {
  const bad = r.filter(x => !x.ok).length;
  $('sdout').innerHTML = `<h3 style="margin:18px 0 8px">${bad ? (bad === 1 ? 'Ein Punkt passt noch nicht' : bad + ' Punkte passen noch nicht') : 'Alles liegt richtig'}</h3><ul class="chk">${[...r].sort((a, b) => a.ok - b.ok).map(x => `<li class="${x.ok ? '' : 'n'}"><b>${x.ok ? 'Passt' : 'Prüfen'}</b><div>${esc(x.t)}${x.s ? `<small>${esc(x.s)}</small>` : ''}</div></li>`).join('')}</ul>`;
}

/* ---------- Weitere Ansichten ---------- */
let sdKey = null, hq = '';
const VIEWS = {
  'sd-check'() {
    const c = ctx(); sdKey = sdKey || (c && CHECKS[c.method] ? c.method : 'mset9');
    return `<h2>SD-Karte prüfen</h2><p>Der Assistent schaut nach, ob alle Dateien für deinen Schritt da sind und am richtigen Ort liegen.${NAT ? '' : ' Der Browser spricht dabei eventuell von „Hochladen“. Die Dateien bleiben trotzdem auf deinem Computer.'}</p>
    <h3>Wofür?</h3><div class="row">${Object.entries(CHECKS).map(([k, v]) => `<button data-a="sdkey" data-v="${k}" class="opt" aria-pressed="${k === sdKey}">${v.name}</button>`).join('')}</div>
    <div class="box">${NAT ? '' : '<p>Wähle das Laufwerk der SD-Karte selbst, nicht einen Ordner darin.</p>'}${checker(sdKey)}</div>${NAT ? `<h3>Werkzeuge</h3><div class="row">${Object.entries(TOOLS).map(([k, t]) => `<button data-a="tool" data-v="${k}" class="opt" aria-pressed="${k === tool}">${t[0]}</button>`).join('')}</div>${tool ? TOOLS[tool][1]() : ''}` : ''}`;
  },
  hilfe() {
    return `<h2>Welche Meldung siehst du?</h2><input type="search" id="hs" aria-label="Fehlermeldung suchen" placeholder="Meldung oder Fehlercode, z. B. 032-0420" value="${esc(hq)}"><div id="hl">${helpHits()}</div>
    <p class="box">${md('Nichts dabei? Die [offizielle Hilfeseite](' + G + 'troubleshooting) ist noch ausführlicher. Auf [Discord bei Nintendo Homebrew](' + DISCORD + ') helfen Leute persönlich, auf Englisch.')}</p>
    <p class="meta">Menünamen können auf deiner Konsole etwas anders heißen. Im Zweifel zählt die Position auf den Bildern.</p>${NAT ? updList() + newsList() + '<details id="lic"><summary>Mitgelieferte Programme und Lizenzen</summary><div><pre id="lict" style="white-space:pre-wrap;font-size:13px">Wird geladen …</pre></div></details>' : ''}`;
  },
  wlan() { return `<h2>WLAN</h2><p>Tausche Dateien direkt mit deinem 3DS aus. Die SD-Karte bleibt dabei in der Konsole.</p>${wl ? wlView() : wlForm()}`; },
  pflege() {
    return `<h2>Pflege</h2><div class="row">${Object.entries(PF).map(([k, t]) => `<button data-a="pf" data-v="${k}" class="opt" aria-pressed="${k === pf}">${t[0]}</button>`).join('')}</div>${PF[pf][1]()}`;
  },
  aussehen() {
    const opt = (k, v, n) => `<button data-a="look" data-k="${k}" data-v="${v}" class="opt" aria-pressed="${look[k] === v}">${n}</button>`;
    const sw = (k, v, c, n) => `<button data-a="look" data-k="${k}" data-v="${v}" class="opt sw" aria-pressed="${look[k] === v}"><i style="background:${c}"></i>${n}</button>`;
    const own = (k, f) => `<label class="opt sw" data-on="${look[k] === 'own'}"><input type="color" data-look="${k}" data-f="${f}" value="${look[f]}"><span>Eigene Farbe</span></label>`;
    const match = shell({ ...look, d: 'passend' }).top;
    return `<h2>Aussehen</h2><div class="lk"><div class="art"><div class="con" id="lprev">${drawConsole(S.model, ['L', 'A'], 'Vorschau')}</div></div><div class="lo">
      <div><h3>Farbe der Oberfläche</h3><div class="row">${Object.entries(COL).map(([v, [c, n]]) => sw('c', v, c, n)).join('')}${own('c', 'own')}</div></div>
      <div><h3>Farbe der gezeichneten Konsole</h3><div class="row">${Object.entries(DEV).map(([v, [c, n]]) => sw('d', v, c || match, n)).join('')}${own('d', 'down')}</div></div>
      <div><h3>Helligkeit</h3><div class="row">${opt('m', 'auto', 'Wie Windows oder Browser')}${opt('m', 'light', 'Hell')}${opt('m', 'dark', 'Dunkel')}</div></div>
      <div><h3>Kontrast</h3><div class="row">${opt('k', 'soft', 'Sanft')}${opt('k', 'normal', 'Normal')}${opt('k', 'high', 'Hoch')}</div></div>
      <p class="meta">Die Schrift bleibt bei jeder Farbe lesbar, dafür passt der Assistent Helligkeit und Schriftfarbe an. Tasten, die du drücken sollst, leuchten immer in einer Farbe, die sich von der Konsole abhebt.</p>
      ${NAT ? `<div><h3>Menü</h3><div class="row"><button data-a="simple" data-v="1" class="opt" aria-pressed="${!!ROOT.simple}">Einfach</button><button data-a="simple" data-v="" class="opt" aria-pressed="${!ROOT.simple}">Alle Funktionen</button></div><p class="meta" style="margin-top:8px">Einfach zeigt nur, was du zum Modden brauchst.</p></div>` : ''}
      <div class="row"><button data-a="look0">Alles zurücksetzen</button></div></div></div>`;
  },
  tasten() {
    return `<h2>Tasten, die du kennen solltest</h2><div class="keys">${KEYS.map(k => `<div><div class="art"><div class="con">${drawConsole(S.model, k.k, k.t)}</div></div><h3>${k.t}</h3><p>${md(k.d)}</p></div>`).join('')}</div>`;
  },
};
function helpHits() {
  const w = hq.toLowerCase().split(/\s+/).filter(Boolean);
  const hit = HELP.filter(h => { const t = (h.q + ' ' + h.a.join(' ') + ' ' + h.g).toLowerCase(); return w.every(x => t.includes(x)); });
  if (!hit.length) return '<p>Dazu gibt es hier keinen Eintrag. Probiere nur ein Wort oder die Nummer.</p>';
  return Object.entries(HELP_GROUPS).map(([g, n]) => { const a = hit.filter(h => h.g.split(' ')[0] === g); return a.length ? `<h3 style="margin:22px 0 8px">${n}</h3>${helpList(a)}` : ''; }).join('');
}

/* ---------- Anzeige ---------- */
let plan = null;
function render(top) {
  if (working) { skipped = true; return; }
  const v = view(), c = ctx();
  document.querySelectorAll('nav a').forEach(a => a.getAttribute('href') === '#' + v ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  $('main').className = v === 'anleitung' ? '' : 'wide';
  plan = c ? buildPlan(c) : null;
  if (v !== 'anleitung') $('work').innerHTML = VIEWS[v]();
  else if (plan) $('work').innerHTML = card(plan);
  else { if (!SETUP[S.s]) S.s = S.model ? 'ver' : 'cfw'; $('work').innerHTML = SETUP[S.s](); }
  track();
  if (NAT) {
    if ($('fdrv')) loadFmt();
    loadPicks(); if (v === 'pflege') loadPflege();
    $('cname').textContent = ROOT.items.length > 1 ? con().name : '';
    const u = updBanner() || newsBanner(); if (u) $('work').insertAdjacentHTML('afterbegin', u);
    if (S.fix && $('nfix')) $('nfix').innerHTML = '<p style="margin-top:12px">Die Profil-Reparatur ist noch nicht fertig. <button class="go" data-a="fix">Weitermachen</button></p>';
  }
  if (top) { scrollTo(0, 0); $('ct')?.focus({ preventScroll: true }); }
}
function track() {
  $('track').hidden = !plan; if (!plan) return;
  const cur = plan.cards.find(c => c.id === S.i)?.ch;
  $('track').innerHTML = plan.chapters.map((h, k) => { const a = h.cards.filter(x => !x.end), d = a.filter(x => S.done[x.id]).length; return `<button data-a="jump" data-v="${h.cards[0].id}"${k === cur ? ' aria-current="step"' : ''}><i><b style="width:${d / a.length * 100}%"></b></i>${h.name}, ${d} von ${a.length}</button>`; }).join('');
}
const bigPic = u => { $('dimg').src = u; $('dimg').alt = 'Bildschirmfoto, vergrößert'; $('dlg').showModal(); };
let many = null;
const to = s => { S.s = s; save(); render(true); };
const ACT = {
  to,
  cfw: v => { S.flow = 'stock'; to(v === 'no' ? 'model' : v); },
  lv: v => { if (v === 'a9lh') return to('a9lh'); S.flow = v; S.i = null; to('go'); },
  model: v => { S.model = v; to('ver'); },
  os: v => { S.os = v; to('plan'); },
  sdart: v => { S.card = v; to(NAT ? 'plan' : 'os'); },
  force: () => { S.force = !S.force; to('plan'); },
  go: () => { S.flow = 'stock'; S.s = 'go'; const c = ctx(); if (c && !buildPlan(c).cards.some(x => x.id === S.i)) S.i = null; to('go'); },
  jump: v => { S.i = v; save(); if (view() !== 'anleitung') location.hash = '#anleitung'; else render(true); },
  prev: () => { const k = plan.cards.findIndex(c => c.id === S.i); if (k > 0) ACT.jump(plan.cards[k - 1].id); else to(S.flow === 'stock' ? 'plan' : 'luma'); },
  next: () => { const k = plan.cards.findIndex(c => c.id === S.i), c = nativeCard(plan.cards[k]); c.steps.forEach((_, n) => { S.ticks[c.id + ':' + n] = 1; }); S.done[c.id] = 1; ACT.jump(plan.cards[k + 1].id); },
  reset: (_, b) => { if (b.dataset.sure) { S = { ...blank(), log: S.log, look: S.look }; sdKey = null; to('cfw'); } else { b.dataset.sure = 1; b.textContent = 'Wirklich? Dein Fortschritt wird gelöscht.'; b.classList.add('go'); } },
  see: (v, b) => {
    const [, t, a, go] = seeOpts(S.i)[v]; note('Gesehen: ' + t);
    document.querySelectorAll('[data-a=see]').forEach(x => x.setAttribute('aria-pressed', x === b));
    const text = a.help ? `<ul style="margin:0;padding-left:20px">${HELP.find(h => h.q === a.help).a.map(x => `<li>${md(x)}</li>`).join('')}</ul>` : `<p>${md(a)}</p>`;
    $('seen').innerHTML = `<div class="box" style="margin-top:12px"><h3>${esc(t)}</h3>${text}${go ? `<p style="margin-top:12px"><button class="go" data-a="seego" data-v="${go}">${SEEGO[go] || 'Zum passenden Schritt'}</button></p>` : ''}</div>`;
    $('seen').scrollIntoView({ block: 'nearest' });
  },
  seego: v => {
    if (v === 'next') return ACT.next();
    if (v === 'skip') return skipExploit();
    if (v === 'plan') return to('plan');
    if (v === 'sd') return void (location.hash = '#sd-check');
    if (v === 'hilfe') return void (location.hash = '#hilfe');
    ACT.jump(v === 'files' ? plan.cards.find(x => COPY[x.check] && x.check !== 'finalize').id : v);
  },
  pic: v => bigPic('img/' + v),
  sd: async v => {
    if (!NAT) return $('sdin').click();
    await loadDrives(); const D = drv.find(d => d.letter === sel);
    if (!D) return say('sdout', false, drv.length ? 'Wähle zuerst die SD-Karte aus.' : 'Keine SD-Karte gefunden. Stecke sie ein und klicke auf Aktualisieren.');
    $('sdout').innerHTML = '<p style="margin-top:12px">Karte wird gelesen …</p>';
    try { const r = await checkSD((await api('list?d=' + sel)).map(e => ({ webkitRelativePath: e.p, size: e.s })), v, D); if ($('sdout')) showCheck(r); } catch (e) { say('sdout', false, e.message); }
  },
  drives: loadDrives,
  fmtload: () => { $('fout').innerHTML = ''; return loadFmt(); },
  fmt: async (_, b) => {
    const d = fc.find(x => x.letter === fsel), typed = $('ftyp').value; if (!d) return;
    b.disabled = $('ftyp').disabled = $('fdrv').disabled = true;
    $('fout').innerHTML = '<p style="margin-top:12px">Windows fragt jetzt nach deiner Erlaubnis. Danach dauert es meist unter einer Minute. Karte nicht herausziehen …</p>';
    let ok = false, t = d.clean ? 'Fertig. Die Karte ist jetzt leer, richtig eingeteilt und als FAT32 formatiert.' : `Fertig. ${d.letter}: ist jetzt leer und als FAT32 formatiert.`;
    try { await api('fmt', { D: d.letter, Sig: d.sig, Typed: typed }); ok = true; } catch (e) { t = e.message; }
    if ($('fdrv')) $('fdrv').disabled = false;
    await loadFmt(); await loadDrives(); say('fout', ok, t);
  },
  copy: (set, b) => work(b, async () => {
    const D = await pickCard();
    if (!D.is3ds && b.dataset.force !== D.letter) { b.dataset.force = D.letter; b.dataset.t ||= b.textContent; b.textContent = `Trotzdem auf ${D.letter}: kopieren`; throw new Error(`Auf ${D.letter}: fehlt der Ordner „Nintendo 3DS“. Ist das wirklich die Karte aus deiner Konsole? Eine neue Karte muss vorher einmal in der eingeschalteten Konsole gewesen sein.`); }
    const c = ctx(), extra = set === 'soundhax' ? soundhaxFile(c.v, c.model).split('/').pop() : set === 'skater' ? skaterFile(c.v).split('/').pop() : '';
    busyMsg('Dateien werden kopiert. Karte nicht herausziehen …');
    const n = await api('copy', { D: D.letter, Set: set, Extra: extra, Force: !D.is3ds });
    delete b.dataset.force; if (b.dataset.t) b.textContent = b.dataset.t;
    const t = `Fertig. ${n === 1 ? 'Eine Datei ist' : n + ' Dateien sind'} angekommen und geprüft.`;
    if (set === 'combo') return ejectNow(D, t);
    drv = await api('drives'); await wrapUp(drv.find(d => d.letter === D.letter) || D, t);
  }),
  mset9: (act, b) => work(b, async () => {
    const D = await pickCard(), c = ctx();
    busyMsg('MSET9 arbeitet im Hintergrund. Das dauert ein paar Sekunden …');
    const m = await api('mset9', { D: D.letter, Act: act, Num: mset9Number(c.v, c.model) });
    await wrapUp(D, m);
  }),
  job: (kind, b) => work(b, async () => {
    const D = await pickCard(), dir = kind === 'restore' ? $('bak').value : $('dst')?.value;
    if (!dir && kind !== 'test') throw new Error(kind === 'restore' ? 'Es gibt noch keine Sicherung. Sichere zuerst die alte Karte.' : 'Es gibt kein Laufwerk für die Sicherung.');
    const j = await runJob(kind, D, dir);
    if (kind === 'backup' && D.fs !== 'FAT32') { await loadPicks(); say('nout', false, `${j.msg} Die Karte hat aber ${D.fs || 'ein unbekanntes Format'}, der 3DS braucht FAT32. Öffne oben „SD-Karte“, formatiere sie dort und kopiere danach die Sicherung zurück.`); }
    else if (view() === 'pflege' && pf === 'umzug') await ejectNow(D, j.msg + ' Klicke danach unten auf „Weiter“.');
    else await wrapUp(D, j.msg);
    if (j.dir && $('nout')) { const p = document.createElement('p'); p.className = 'meta'; p.textContent = j.dir + ' '; const o = document.createElement('button'); o.textContent = 'Ordner öffnen'; o.onclick = () => api('show', { Dir: j.dir }); p.append(o); $('nout').append(p); }
    loadPicks();
  }),
  fix: (_, b) => work(b, async () => { await pickCard(); $('nout').innerHTML = ''; await showFix(); }),
  fixdo: (act, b) => work(b, async () => {
    const D = await pickCard(), Keep = $('keep')?.value || '';
    const m = await api('ids', { D: D.letter, Act: act, Keep });
    $('nfix').innerHTML = '';
    if (act === 'id0-start') { S.fix = 1; await ejectNow(D, m + ' Stecke die Karte gleich in die Konsole, schalte sie ein, warte auf das HOME-Menü und lass sie eine Minute an. Danach kommt sie wieder in den Computer.'); $('nfix').innerHTML = '<p style="margin-top:12px"><button class="go" data-a="fix">Karte ist wieder da, weiter</button></p>'; return; }
    delete S.fix; save(); say('nout', true, m + (act === 'id0-finish' ? ' Mach jetzt mit dem Schritt weiter, bei dem der Fehler kam.' : ''));
  }),
  locale: () => api('locale', {}).catch(() => {}),
  report: async (_, b) => {
    b.disabled = true;
    const c = ctx(), text = [`Modell: ${S.model || '-'}`, `Version: ${S.ver || '-'}`, `SD-Karte: ${S.card || '-'}`, `Weg: ${c?.method || S.flow || '-'}`, `Schritt: ${S.s === 'go' ? S.i : S.s}`, `Erledigt: ${Object.keys(S.done).join(', ') || '-'}`, '', 'Meldungen', ...(S.log || ['-'])].join('\n');
    const p = document.createElement('p'); p.className = 'meta'; p.setAttribute('role', 'status');
    try { p.innerHTML = `Gespeichert: ${esc(await api('report', { Text: text }))}<br>Brauchst du Hilfe? <a href="${esc(issueUrl(c))}">Melde den Fehler auf GitHub</a> und hänge die Datei an. Dort kann sie jeder lesen, schau vorher kurz hinein.`; } catch (e) { p.textContent = e.message; }
    b.closest('p, .row').after(p); b.disabled = false;
  },
  more: () => ACT.simple(ROOT.simple ? '' : '1'),
  updoff: () => { updOff = true; render(); },
  updcheck: async (_, b) => { b.disabled = true; $('umsg').textContent = 'Suche …'; updOff = false; await checkUpdates(); render(); },
  updreset: async key => { try { await api('update', { Key: key, Reset: true }); } catch {} await checkUpdates(); render(); },
  upd: async (_, b) => {
    b.disabled = true; const done = [];
    try {
      for (const c of comps.filter(x => x.new)) { $('uout').innerHTML = `<p style="margin-top:12px">${esc(c.name)} wird geladen …</p>`; await api('update', { Key: c.key }); done.push(c.name); }
      await checkUpdates(); updMsg = 'Aktualisiert: ' + done.join(', '); note(updMsg); render();
    } catch (e) { await checkUpdates(); b.disabled = false; say('uout', false, e.message); }
  },
  eject: (_, b) => work(b, async () => ejectNow(await pickCard(), '')),
  tool: v => { tool = tool === v ? '' : v; render(); },
  sdkey: v => { sdKey = v; render(); },
  pf: v => { pf = v; render(); },
  care: (_, b) => work(b, async () => {
    const D = await pickCard(); $('cout').innerHTML = ''; busyMsg('Karte wird gelesen …');
    const c = await api('care', { D: D.letter }); $('nout').innerHTML = ''; $('cout').innerHTML = careList(c); await loadPicks();
  }),
  tidy: (_, b) => work(b, async () => { const D = await pickCard(); say('nout', true, await api('tidy', { D: D.letter })); b.closest('li').remove(); }),
  apps: (_, b) => work(b, async () => {
    const Keys = [...document.querySelectorAll('[data-app]:checked')].map(x => x.dataset.app); if (!Keys.length) throw new Error('Kreuze zuerst mindestens ein Programm an.');
    const D = await pickCard(); busyMsg('Programme werden geladen und kopiert. Karte nicht herausziehen …');
    const m = await api('apps', { D: D.letter, Keys }); await loadPflege(); say('nout', true, m);
  }),
  bak: (v, b) => work(b, async () => {
    const [kind, i] = v.split(':'), D = kind === 'verify' ? null : await pickCard();
    $('nout').scrollIntoView({ block: 'center' }); say('nout', true, (await runJob(kind, D, baks[i].dir)).msg);
  }),
  bakopen: i => api('show', { Dir: baks[i].dir }).catch(e => say('nout', false, e.message)),
  bakdrop: (i, b) => { if (sure(b, 'Wirklich in den Papierkorb?')) return work(b, async () => { await api('backup', { Dir: baks[i].dir, Act: 'drop' }); await loadPflege(); say('nout', true, 'Die Sicherung liegt jetzt im Papierkorb.'); }); },
  mv: v => { S.mv = +v; save(); render(true); },
  conuse: id => { save(); useCon(id); save(); render(); },
  conadd: () => { save(); const id = 'k' + Date.now().toString(36); ROOT.items.push({ id, name: `Konsole ${ROOT.items.length + 1}`, state: blank() }); useCon(id); save(); if (view() === 'pflege') render(); else { location.hash = '#anleitung'; render(true); } },
  condrop: (id, b) => { if (!sure(b, 'Wirklich? Ihr Fortschritt wird gelöscht.')) return; const was = ROOT.cur; ROOT.items = ROOT.items.filter(x => x.id !== id); useCon(was === id ? ROOT.items[0].id : was); save(); render(); },
  wgo: v => wlRun(async () => { await wlLoad(v); }),
  wfind: () => wlRun(async () => {
    busyMsg('Dein 3DS wird im WLAN gesucht …');
    const l = await api('ftp/find', { Addr: ROOT.ftp || '' });
    if (!l.length) throw new Error(NOFTP);
    if (l.length === 1) return void await wlOpen(l[0]);
    many = l;
  }).then(() => { if (many && $('wfound')) $('wfound').innerHTML = `<p style="margin-top:12px">Mehrere Geräte gefunden. Welche Adresse zeigt dein 3DS?</p><div class="row" style="margin-top:8px">${many.map(a => b2('wto', a, esc(a))).join('')}</div>`; many = null; }),
  wto: a => wlConnect(a),
  appold: () => { for (const a of apps) if (a.old && $('a-' + a.key)) $('a-' + a.key).checked = true; $('applist').parentElement.querySelector('[data-a=apps]').scrollIntoView({ block: 'center' }); },
  totool: v => { tool = v; location.hash = '#sd-check'; },
  rescue: (act, b) => work(b, async () => { const D = await pickCard(), m = await api('rescue', { D: D.letter, Keys: [act] }); if ($('aside')) $('aside').innerHTML = ''; try { await ejectNow(D, m); } finally { await loadAside(); } }),
  pretendo: (_, b) => work(b, async () => {
    const D = await pickCard(); busyMsg('Nimbus wird geladen und kopiert. Karte nicht herausziehen …');
    await ejectNow(D, await api('pretendo/set', { D: D.letter }));
  }),
  saveget: (_, b) => work(b, async () => {
    const Dir = $('dst').value; if (!Dir) throw new Error('Es gibt kein Laufwerk für die Sicherung.');
    const D = await pickSrc(); busyMsg('Spielstände werden gesucht …');
    await api('saves/get', { D, Dir, Owner: ROOT.cur }); const j = await watchJob(dataWarn(D));
    await loadPflege(); say('nout', true, j.msg); folderBtn(j.dir);
  }),
  saveput: (i, b) => work(b, async () => { const D = await pickSrc(); await api('saves/put', { D, Dir: baks[i].dir }); say('nout', true, (await watchJob(dataWarn(D))).msg); }),
  shotload: (_, b) => work(b, async () => {
    const D = await pickSrc(); busyMsg('Bilder werden gesucht …');
    shots = await api('shots', { D }); shots.D = D; shotN = 12; shotPick.clear(); $('nout').innerHTML = ''; drawShots(D);
  }),
  shotmore: () => { shotN += 24; drawShots(shots.D); },
  shotbig: i => { if (shots[i].img) bigPic(shots[i].img); },
  shotsave: (v, b) => work(b, async () => {
    const D = shots.D; if (D === 'wlan') await pickSrc();
    await api('shots/save', { D, Names: v === 'all' ? [] : [...shotPick], Split: split }); say('nout', true, (await watchJob(dataWarn(D))).msg); folderBtn();
  }),
  dload: (_, b) => work(b, async () => { const D = await pickSrc(); busyMsg('Designs werden gesucht …'); await loadDesigns(D); $('nout').innerHTML = ''; }),
  dpick: () => { $('dfile').value = ''; $('dfile').click(); },
  dbig: i => bigPic(designs[i].img),
  ddel: (i, b) => { if (sure(b, 'Wirklich löschen?')) work(b, async () => { const d = designs[i], D = designs.D; await api('design/del', { D, P: d.p }); designs.splice(i, 1); drawDesigns(D); say('nout', true, `„${d.name}“ ist gelöscht.`); }); },
  woff: async () => { await api('ftp/connect', {}).catch(() => {}); wl = null; wlDraw(); },
  wpick: v => { $(v).value = ''; $(v).click(); },
  wover: v => { const w = wq; wq = null; if (v === 'no' || !w) return wlDraw(); wlRun(() => wlSend(v === 'all' ? w.l : w.l.filter(x => !w.twice.has(x.rel)))); },
  wmk: () => { $('nout').innerHTML = '<form id="wm" class="row" style="margin-top:12px"><input type="text" id="wmn" maxlength="100" placeholder="Name des Ordners" aria-label="Name des Ordners" style="max-width:320px"><button class="go">Anlegen</button></form>'; $('wmn').focus(); },
  wdel: (_, b) => { const n = [...wl.pick]; if (!sure(b, n.length === 1 ? `Wirklich „${n[0]}“ löschen? Das geht nicht rückgängig.` : `Wirklich ${n.length} Einträge löschen? Das geht nicht rückgängig.`)) return; wlRun(async () => { busyMsg('Wird gelöscht …'); try { return await api('ftp/remove', { Dir: wl.dir, Names: n }); } finally { await wlLoad(wl.dir).catch(() => {}); } }); },
  wget: () => wlRun(async () => {
    await api('ftp/get', { Dir: wl.dir, Names: [...wl.pick] }); busyMsg('Dateien werden gelesen …'); const eta = pace();
    for (;;) {
      await new Promise(r => setTimeout(r, 300)); const j = await api('job');
      if (!j.run) { if (j.err) throw new Error(j.err); wl.pick.clear(); api('ftp/show', {}).catch(() => {}); return j.msg; }
      if (!j.total) continue;
      if (!$('jbar')) { wlBar(); $('jstop').onclick = () => { $('jstop').disabled = true; api('stop', {}); }; }
      $('jbar').value = Math.min(99, j.done / j.total * 100); $('jtxt').innerHTML = `${wsize(j.done)} von ${wsize(j.total)}: ${esc(j.file)}${eta(j.done, j.total)}`;
    }
  }),
  look: (v, b) => { const k = b.dataset.k; setLook({ [k]: v }); save(); render(); document.querySelector(`[data-a=look][data-k="${k}"][data-v="${v}"]`)?.focus({ preventScroll: true }); },
  simple: v => { ROOT.simple = !!v; save(); simpleUI(); render(); },
  newsok: () => { ROOT.seen = NAT.version; save(); render(); },
  look0: () => { useLook(); if (NAT) delete ROOT.look; else delete S.look; save(); render(); },
  lang: async v => { save(); await chain; await api('lang', { Lang: v }); location.reload(); },
  selfupd: async (_, b) => { b.disabled = true; $('uout').innerHTML = '<p style="margin-top:12px">Die neue Fassung wird geladen. Danach startet der Assistent neu …</p>'; try { await api('self', {}); } catch (e) { b.disabled = false; say('uout', false, e.message); } },
};
document.addEventListener('click', e => {
  const ext = NAT && e.target.closest('a[href^="http"]');
  if (ext) { e.preventDefault(); api('open', { URL: ext.href }).catch(() => {}); return; }
  const b = e.target.closest('[data-a]'); if (!b) return;
  if (b.tagName === 'A') e.preventDefault();
  ACT[b.dataset.a](b.dataset.v, b);
});
document.addEventListener('change', async e => {
  if (e.target.dataset.wp) { const n = wl.list[e.target.dataset.wp].name; if (e.target.checked) wl.pick.add(n); else wl.pick.delete(n); if (!working) $('wsel').innerHTML = wlSel(); return; }
  if (e.target.id === 'wfiles' || e.target.id === 'wdir') { wlUp([...e.target.files].map(f => ({ f, rel: f.webkitRelativePath || f.name }))); return; }
  if (e.target.dataset.look) { setLook({ [e.target.dataset.look]: 'own', [e.target.dataset.f]: e.target.value }); save(); render(); return; }
  if (e.target.id === 'drv') { sel = e.target.value; if (view() === 'pflege' && ['apps', 'rettung'].includes(pf) && !working) loadPflege(); return; }
  if (e.target.id === 'src') { src = e.target.value; if (src !== 'wlan') sel = src; shots = designs = null; lazyRun++; for (const k of ['shots', 'designs']) if ($(k)) $(k).innerHTML = ''; drawSrc(); return; }
  if (e.target.id === 'split') { split = e.target.checked; return; }
  if (e.target.dataset.shot) { const n = shots[e.target.dataset.shot].name; if (e.target.checked) shotPick.add(n); else shotPick.delete(n); $('shp').disabled = !shotPick.size; return; }
  if (e.target.id === 'dfile') { addDesigns([...e.target.files]); return; }
  if (e.target.dataset.app) return;
  if (e.target.dataset.con) { const x = ROOT.items.find(k => k.id === e.target.dataset.con), n = e.target.value.trim(); if (n) x.name = n; save(); render(); return; }
  if (e.target.dataset.own) { const b = baks[e.target.dataset.own]; api('backup', { Dir: b.dir, Act: 'own', Owner: e.target.value }).then(loadPflege).catch(x => say('nout', false, x.message)); return; }
  if (e.target.id === 'fdrv') { fsel = e.target.value; $('fout').innerHTML = ''; $('finfo').innerHTML = fmtInfo(); return; }
  if (e.target.id === 'sdin') {
    const files = [...e.target.files], key = document.querySelector('[data-a=sd]').dataset.v; e.target.value = '';
    $('sdout').innerHTML = '<p style="margin-top:12px">Dateien werden geprüft …</p>';
    const r = await checkSD(files, key); if ($('sdout')) showCheck(r);
  } else if (e.target.dataset.k !== undefined) {
    const c = nativeCard(plan.cards.find(x => x.id === S.i)), id = c.id + ':' + e.target.dataset.k;
    if (e.target.checked) S.ticks[id] = 1; else { delete S.ticks[id]; delete S.done[c.id]; }
    save(); track();
    if (c.must) { const all = c.steps.every((_, k) => S.ticks[c.id + ':' + k]); document.querySelector('[data-a=next]').disabled = !all; $('must').hidden = all; }
  }
});
document.addEventListener('input', e => {
  if (e.target.dataset.look) { setLook({ [e.target.dataset.look]: 'own', [e.target.dataset.f]: e.target.value }); preview(); return; }
  if (e.target.id === 'ftyp') document.querySelector('[data-a=fmt]').disabled = e.target.value.trim().replace(':', '').toUpperCase() !== fsel;
  if (e.target.id === 'hs') { hq = e.target.value; $('hl').innerHTML = helpHits(); }
  if (e.target.id === 'ver') { S.ver = e.target.value; stage([], S.ver ? 'Ver. ' + S.ver.replace(/^\s*ver\.?\s*/i, '') : 'Ver. ?', 'Unten rechts auf dem oberen Bildschirm'); $('verr').textContent = ''; }
});
document.addEventListener('submit', e => {
  e.preventDefault();
  if (e.target.id === 'wf') { const a = $('wip').value.trim(); if (a) wlConnect(a); else $('wip').focus(); return; }
  if (e.target.id === 'wm') { const n = $('wmn').value.trim(); if (n) wlRun(async () => { await api('ftp/mkdir', { Dir: wl.dir, Names: [n] }); await wlLoad(wl.dir); }); return; }
  const v = parseVersion($('ver').value, S.model);
  if (v.err) { $('verr').textContent = v.err; return; }
  S.ver = v.cfw ? $('ver').value.trim() : v.text; S.force = false; to(v.cfw ? 'syscfw' : 'sdart');
});
// Ohne das würde eine daneben abgelegte Datei die Oberfläche ersetzen.
document.addEventListener('dragover', e => { if (!NAT) return; e.preventDefault(); const on = !!e.target.closest?.('#wdrop') && !working; e.dataTransfer.dropEffect = on ? 'copy' : 'none'; $('wdrop')?.classList.toggle('over', on); });
document.addEventListener('dragleave', e => { if (!e.relatedTarget) $('wdrop')?.classList.remove('over'); });
document.addEventListener('drop', async e => { if (!NAT) return; e.preventDefault(); $('wdrop')?.classList.remove('over'); if (!e.target.closest?.('#wdrop') || working) return; try { wlUp(await dropped(e.dataTransfer.items)); } catch { say('nout', false, 'Die Datei ließ sich nicht lesen oder die Übertragung brach ab.'); } });
$('dx').addEventListener('click', () => $('dlg').close());
$('dlg').addEventListener('click', e => { if (e.target === $('dlg')) $('dlg').close(); });
document.addEventListener('toggle', e => { if (e.target.id === 'lic' && e.target.open) fetch('LIZENZEN.txt').then(r => r.text()).then(t => { $('lict').textContent = t; }); }, true);
addEventListener('hashchange', () => render(true));
if (NAT) document.querySelector('h1').insertAdjacentHTML('beforeend', ' <small id="cname"></small>');
render();
sync();
if (NAT) { // eingesteckte Karten erscheinen von selbst
  document.querySelector('nav a[href="#sd-check"]').textContent = 'SD-Karte';
  document.querySelector('nav a[href="#hilfe"]').insertAdjacentHTML('beforebegin', '<a href="#pflege">Pflege</a><a href="#wlan">WLAN</a>');
  document.querySelector('nav').insertAdjacentHTML('beforeend', `<button data-a="more" id="more" class="lang"></button><button data-a="lang" data-v="${NAT.lang === 'en' ? 'de' : 'en'}" class="lang">${NAT.lang === 'en' ? 'Deutsch' : 'English'}</button>`);
  simpleUI();
  if (NAT.own) document.querySelector('header').insertAdjacentHTML('afterend', `<p class="box bad" style="margin:0;border-radius:0"><b>Der Assistent läuft gerade von ${esc(NAT.own)}:, einer Karte oder einem Stick.</b> Dieses Laufwerk bietet er deshalb nicht an. Kopiere den ganzen Ordner auf die Festplatte und starte ihn dort.</p>`);
  checkUpdates().then(() => { if (!working && (comps.some(c => c.new) || self?.new || view() === 'hilfe')) render(); });
  setInterval(() => { if (!working && ($('drv') || $('src')) && ![$('drv'), $('src')].includes(document.activeElement) && !document.hidden) loadDrives(); }, 3000);
}
}
