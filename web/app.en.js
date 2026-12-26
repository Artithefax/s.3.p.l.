{
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const md = s => esc(s)
  .replace(/\[([^\]]+)\]\((https?:(?:[^()\s]|\([^()\s]*\))+)\)/g, '<a href="$2">$1</a>')
  .replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')
  .replace(/\{(Z?[LR])\}/g, '<kbd class="sh">Shoulder button $1</kbd>').replace(/\{([^}]+)\}/g, '<kbd>$1</kbd>');

/* ---------- Aussehen ---------- */
const COL = { dunkel: ['#444142', 'Dark grey'], lila: ['#a285cd', 'Purple'], rosa: ['#f08cb4', 'Pink'], rot: ['#b3262e', 'Red'], orange: ['#f0964a', 'Orange'], gelb: ['#f2cf4a', 'Yellow'], gruen: ['#5fae6e', 'Green'], tuerkis: ['#0a7f8c', 'Teal'], blau: ['#2f63c0', 'Blue'], grau: ['#59616d', 'Grey'] };
const DEV = { passend: ['', 'Match the interface'], weiss: ['#f4f4f6', 'White'], schwarz: ['#26262b', 'Black'], rot: ['#c4202b', 'Red'], rosa: ['#f5a3c4', 'Pink'], gelb: ['#f4d03f', 'Yellow'], tuerkis: ['#19a3a8', 'Teal'], blau: ['#2457b8', 'Blue'], lila: ['#8a63c4', 'Purple'] };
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
const preview = () => { if ($('lprev')) $('lprev').innerHTML = drawConsole(S.model, ['L', 'A'], 'Preview'); };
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
  const names = { L: 'Shoulder button L', R: 'Shoulder button R', up: 'D-Pad up', down: 'D-Pad down', A: 'A', X: 'X', start: 'Start', select: 'Select', home: 'Home', power: 'Power', sd: 'SD card' };
  return `<svg viewBox="0 0 400 440" role="img" aria-label="${press.length ? 'Console, highlighted: ' + press.map(k => names[k]).join(', ') : 'Drawing of a console'}" font-family="M PLUS Rounded 1c,sans-serif">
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
  if (press?.some(k => k === 'L' || k === 'R')) $('where').insertAdjacentHTML('beforeend', '<small><b>Shoulder buttons L and R:</b> on the back edge, where the console folds open. L is on the left, R on the right. Press them with your index fingers.</small>');
}

/* ---------- Windows-Programm: lokale Funktionen (im Browser ist NAT null) ---------- */
const NAT = window.NATIVE || null;
async function api(path, body) {
  const x = await fetch('/api/' + path, { method: body ? 'POST' : 'GET', headers: { 'X-Key': NAT.key }, body: body && JSON.stringify(body) });
  const j = await x.json(); if (!x.ok) throw Object.assign(new Error(j.error || 'Unknown error'), { code: j.code }); return j;
}
const REPO = 'https://github.com/Artithefax/s.3.p.l.';
const COPY = { soundhax: 1, ssloth: 1, safecerthax: 1, skater: 1, mset9: 1, restore: 1, update: 1, finalize: 1 };
let comps = []; // Versionen der mitgelieferten Programme, vom Programm gemeldet
const ver = (k, d) => (comps.find(c => c.key === k)?.version || d).replace(/^v/, '');
const packed = k => PACKED[k].replace('universal-otherapp 1.4.0', 'universal-otherapp ' + ver('otherapp', '1.4.0')).replace('Luma3DS 13.5', 'Luma3DS ' + ver('luma', '13.5')).replace('MSET9 2.2', 'MSET9 ' + ver('mset9', '2.2'));
const PACKED = { skater: 'super-skaterhax for your console, with Luma3DS and boot9strap', soundhax: 'Soundhax, universal-otherapp 1.4.0, Luma3DS 13.5, boot9strap 1.4, SafeB9SInstaller 0.0.7', ssloth: 'universal-otherapp 1.4.0, Luma3DS 13.5, boot9strap 1.4, SafeB9SInstaller 0.0.7', safecerthax: 'Luma3DS 13.5, boot9strap 1.4, SafeB9SInstaller 0.0.7', mset9: 'MSET9 2.2 and Python 3.13', restore: 'Luma3DS 13.5', update: 'boot9strap 1.4, SafeB9SInstaller 0.0.7', finalize: 'finalize.romfs, x_finalize_helper.firm' };
const RUN9 = { 'm9-setup': 'setup', 'm9-ready': 'status', 'm9-inject': 'inject', 'm9-remove': 'remove' };
let drv = [], sel = '';
const gb = n => n < 1e9 ? Math.max(1, Math.round(n / 1e6)) + ' MB' : (n / 1e9).toLocaleString('en-GB', { maximumFractionDigits: 1 }) + ' GB';
const drvOpts = () => drv.length ? (sel ? '' : '<option value="">Please choose</option>') + drv.map(d => `<option value="${d.letter}"${d.letter === sel ? ' selected' : ''}>${esc(`${d.letter}: ${d.label || 'Removable drive'}, ${gb(d.total)}${d.is3ds ? ', 3DS card' : ''}`)}</option>`).join('') : '<option value="">No SD card found</option>';
const drvPick = () => `<div class="row" style="margin-top:12px"><label for="drv" class="meta">SD card</label><select id="drv">${drvOpts()}</select><button data-a="drives">Refresh</button></div>`;
async function loadDrives() {
  const was = JSON.stringify(drv), old = sel;
  try { drv = await api('drives'); } catch { drv = []; }
  if (!drv.some(d => d.letter === sel)) { const c = drv.filter(d => d.is3ds); sel = c.length === 1 ? c[0].letter : ''; }
  if (was === JSON.stringify(drv) && old === sel) return;
  if ($('drv')) $('drv').innerHTML = drvOpts();
  if ($('src')) drawSrc();
}
const note = t => { if (!NAT) return; S.log = [...(S.log || []), `${new Date().toLocaleTimeString('en-GB')} [${view() === 'anleitung' ? S.s === 'go' ? S.i : S.s : view()}] ${t}`].slice(-40); save(); };
const say = (id, ok, t) => { note((ok ? 'OK: ' : 'ERROR: ') + t);  if ($(id)) $(id).innerHTML = `<p class="box ${ok ? '' : 'bad'}" style="margin-top:12px">${ok ? '' : '<b>That did not work.</b> '}${esc(t)}</p>${ok ? '' : '<p style="margin-top:8px"><button data-a="report">Create error report</button></p>'}`; };
/* Füllt das Formular auf GitHub vor (.github/ISSUE_TEMPLATE/fehler.yml). Nichts davon ist persönlich. */
const issueUrl = c => `${REPO}/issues/new?` + new URLSearchParams({ template: 'fehler.yml', modell: { old: 'Old 3DS / 2DS', new: 'New 3DS / New 2DS' }[S.model] || '', system: S.ver || '', programm: NAT.version, schritt: [c?.method || S.flow, S.s === 'go' ? S.i : S.s].filter(Boolean).join(', ') });
/* Formatierer: Das Programm prüft die Karte selbst noch einmal, bevor es etwas löscht. */
let fc = [], fsel = '';
const fmtBox = () => `<div class="row" style="margin-top:12px"><label for="fdrv" class="meta">SD card</label><select id="fdrv">${fmtOpts()}</select><button data-a="fmtload">Refresh</button></div><div id="finfo">${fmtInfo()}</div><div id="fout" role="status"></div>`;
const fmtOpts = () => fc.length ? '<option value="">Please choose</option>' + fc.map(d => `<option value="${d.letter}"${d.letter === fsel ? ' selected' : ''}>${esc(`${d.letter}: ${d.label || 'No name'}, ${gb(d.total)}`)}</option>`).join('') : '<option value="">No card found</option>';
const fits = d => d.ok && !d.clean && d.fs === 'FAT32' && d.mark !== false;
function fmtInfo() {
  const d = fc.find(x => x.letter === fsel);
  if (!d) return `<p style="margin-top:12px">${fc.length ? 'Choose the new card.' : 'Insert the card and click Refresh. Hard drives are never shown here.'}</p>`;
  const head = `<dl class="two" style="margin:14px 0"><div><dt>Drive</dt><dd>${esc(d.letter)}: ${esc(d.label || 'no name')}</dd></div><div><dt>Size</dt><dd>${gb(d.total)}</dd></div><div><dt>Device</dt><dd>${esc(d.model || 'unknown')}</dd></div><div><dt>Format</dt><dd>${esc(d.fs || 'not formatted')}</dd></div></dl>`;
  if (!d.ok) return head + `<p class="bad box"><b>Not possible.</b> ${esc(d.why)}</p>`;
  return head + (d.clean ? `<div class="box"><b>This card is partitioned the wrong way.</b> The console needs a single partition with MBR. Formatting repartitions the whole card and erases everything on it.${d.also.length ? ` <b>This also affects ${d.also.map(l => esc(l) + ':').join(', ')}</b>, because it is on the same card.` : ''}</div>` : '')
    + (fits(d) ? '<p><b>This card is already formatted as FAT32.</b> You can continue without formatting it.</p>' : d.fs === 'FAT32' && !d.clean ? '<p><b>This card has FAT32 but is not marked as such.</b> Format it here once so that the console recognizes it reliably.</p>' : '')
    + (d.total > 2e11 ? '<p>Cards of 200 GB and more work, but can cause problems with DS and GBA games and themes. 128 GB at most is recommended.</p>' : '')
    + (d.count ? `<p class="bad box" style="margin-top:12px"><b>The card is not empty.</b> Everything will be erased, for example: ${d.files.map(esc).join(', ')}${d.count > d.files.length ? ` and ${d.count - d.files.length} more` : ''}</p>` : '<p style="margin-top:12px">No files are visible on the card.</p>')
    + `<label for="ftyp" style="display:block;margin:14px 0 6px">To confirm, type the drive letter <b>${esc(d.letter)}</b> </label><div class="row"><input type="text" id="ftyp" maxlength="2" autocomplete="off" style="width:90px"><button class="go" data-a="fmt" disabled>${d.clean ? 'Erase and repartition the whole card' : `${esc(d.letter)}: erase and format`}</button></div>`;
}
async function loadFmt() {
  try { fc = await api('fmt'); } catch { fc = []; }
  if (!fc.some(d => d.letter === fsel)) fsel = '';
  if ($('fdrv')) { $('fdrv').innerHTML = fmtOpts(); $('finfo').innerHTML = fmtInfo(); }
}
/* Was am Computer zu tun ist, erledigt ein Knopf. Übrig bleiben Karte einstecken und die Schritte an der Konsole. */
const IN = 'Put the SD card into the computer.', GO = 'Click **Do it now** above and wait for the confirmation.';
const OUT = ['Once it says above that the card is ready, put it back into the console.', 'It has already been ejected by then.'];
const LATER = 'Do not pull it out before it says above that it is ready.';
const DO = { // Schritte im Programm, wo sie ganz anders sind als von Hand
  backup: () => ['Turn the console off.', [IN, 'If the microSD card is in an adapter, that works just as well.'], ['Click **Back up now** above and wait for the confirmation.', 'Depending on the contents, this takes from a few minutes to more than an hour.']],
  'neu-alt': () => [['Was a different card in the console so far? Then turn the console off and put this **old** card into the computer.', 'If you had none, just continue.'], 'Click **Back up now** above and wait for the confirmation.', 'Pull the old card out again.'],
  'neu-umzug': () => [['Did you back up an old card? Then click **Copy to the new card** above.', 'Otherwise just click **Eject card**.'], 'Turn the console off and insert the new card.', ['Turn the console on, wait for the HOME Menu and leave it on for about another minute.', 'It creates the `Nintendo 3DS` folder during this time. You cannot continue without it.'], 'Turn the console off again and put the card into the computer.'],
  'm9-setup': () => [[GO, 'The assistant operates MSET9 for you. ' + LATER], OUT],
  'm9-ready': () => [IN, [GO, 'If something is still missing, it says above exactly what you have to do on the console.'], OUT],
  'm9-inject': () => ['Put the SD card into the computer. **The console stays on.**', [GO, LATER], ['Put the SD card back into the console **without pressing a button or touching the screen**.', 'It worked if **SafeB9SInstaller** appears. Red screen or loading for more than 10 seconds: see Help.']],
  'm9-remove': () => ['Turn the console off and put the SD card into the computer.', GO],
  'f-backup': () => [IN, [GO, 'The `/gm9/backups/` folder is copied to the computer and verified. Only then does the assistant delete the large `SysNAND` files from the card, because they need a lot of space.'], ['Ideally copy the backup to a cloud as well.', 'It can rescue the console if something ever breaks. The files belong to this one console only.'], OUT],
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
      if (/^Install Python/.test(t)) return [];
      if (!/^(Copy|On the SD card, create|Open the `luma` folder)/.test(t)) return [x];
      if (put) return []; put = true;
      return [[GO, 'Existing files with the same name are replaced. Everything else on the card stays as it is.']];
    });
    if (!steps.some(x => /into the computer/.test([].concat(x)[0])) && steps[0][0] === GO) steps = [IN, ...steps];
  }
  return { ...c, img: c.at === 'pc' ? [] : c.img, steps: steps.map(x => x === TO_3DS ? c.at === 'pc' ? OUT : 'Put the SD card back into the console.' : x) };
}
const panel = (h, t, btn, more = '') => `<div class="box"><h3>${h}</h3><p>${t}</p>${drvPick()}${more}<div class="row" style="margin-top:12px">${btn}<button data-a="eject">Eject card</button></div><div id="nout" role="status"></div><div id="nfix"></div></div>`;
const goBtn = (act, v = '', t = 'Do it now') => `<button class="go" data-a="${act}" data-v="${v}">${t}</button>`;
const destPick = () => `<div class="row" style="margin-top:12px"><label for="dst" class="meta">Back up to</label><select id="dst">${dstOpts()}</select></div>`;
const backPick = () => `<div class="row" style="margin-top:12px"><label for="bak" class="meta">Backup</label><select id="bak">${bakOpts()}</select></div>`;
const restoreBox = () => panel('Copy the backup to the card', 'The card must be empty and formatted as FAT32. Every file is verified afterwards.', goBtn('job', 'restore', 'Copy to the new card'), backPick());
const testBox = () => panel('Test the SD card thoroughly', 'Fills the free space with test data, reads everything back and deletes it again. This reveals defects and fake sizes. For 64 GB this often takes more than an hour. If there is already something on the card, it must be backed up first.', goBtn('job', 'test', 'Start test'));
function nativeBox(c) {
  if (!NAT) return '';
  if (c.tool === 'format') return `<div class="box"><h3>Format SD card</h3><p>A quick test also checks whether the card shows typical signs of a fake.</p>${fmtBox()}</div><details><summary>Also test the card thoroughly (recommended for cheap cards)</summary><div>${testBox()}</div></details>`;
  if (c.id === 'backup' || c.id === 'neu-alt') return panel('Back up the whole SD card', 'The assistant copies everything to the computer and verifies every file. Nothing changes on the card.', goBtn('job', 'backup', 'Back up now'), destPick());
  if (c.id === 'neu-umzug') return restoreBox();
  if (c.id === 'f-backup') return panel('Get the console backup', 'Copies the backup to the computer, verifies it and then frees up space on the card.', goBtn('job', 'gm9'), destPick());
  if (RUN9[c.id]) return panel('MSET9', { setup: 'The assistant starts MSET9 in the background and prepares the card.', status: 'The assistant checks whether MSET9 is ready.', inject: 'The assistant sets the trigger and ejects the card.', remove: 'The assistant removes the trigger and MSET9 and restores your games.' }[RUN9[c.id]], goBtn('mset9', RUN9[c.id]));
  if (c.id === 'f-rosalina') return `<details><summary>Is one of these buttons broken?</summary><div>${panel('Different button combination', 'Puts a Luma3DS setting on the card. Then {X} + {Y} opens the menu. Your current Luma3DS settings are replaced.'.replace(/\{(.)\}/g, '<kbd>$1</kbd>'), goBtn('copy', 'combo'))}</div></details>`;
  if (!COPY[c.check]) return '';
  return panel('Files for the SD card', `This goes on the card: ${packed(c.check)}.${c.check === 'soundhax' || c.check === 'finalize' ? ' The first time, the assistant downloads part of it directly from the original source, so you need an internet connection.' : ''} The assistant copies everything, checks it${ejects(c) ? ' and ejects the card' : ''}.`, goBtn('copy', c.check));
}
/* Werkzeuge für Sonderfälle, einzeln aufrufbar */
const TOOLS = {
  backup: ['Back up the whole card', () => panel('Back up the whole SD card', 'Copies everything to the computer and verifies every file. Nothing changes on the card.', goBtn('job', 'backup', 'Back up now'), destPick())],
  format: ['Format', () => `<div class="box"><h3>Format SD card</h3><p>The assistant only allows formatting a card from the console once its current contents are backed up.</p>${fmtBox()}</div>`],
  test: ['Test card', () => testBox()],
  restore: ['Copy backup back', restoreBox],
  mset9: ['MSET9', () => { const c = ctx(); return c?.v ? panel('MSET9', 'Only needed if Help or a message sends you here.', `<button class="go" data-a="fix">Check and repair profiles</button><button data-a="mset9" data-v="untrigger">Remove trigger</button><button data-a="mset9" data-v="remove">Remove MSET9</button>`) : '<div class="box"><p>For this the assistant needs to know your model and version. Enter them in the guide first.</p></div>'; }],
};
const when = t => new Date(t).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' });
let tool = '', dsts = [], baks = [];
const dstOpts = () => dsts.map(d => `<option value="${esc(d.dir)}">${esc(`${d.dir} (${gb(d.free)} free)`)}</option>`).join('') || '<option value="">No drive found</option>';
const bakOpts = () => baks.filter(b => b.kind === 'sd').map(b => `<option value="${esc(b.dir)}">${esc(`${when(b.time)}, ${gb(b.bytes)}${ROOT.items.length > 1 ? ', ' + (conName(b.owner) || 'no console') : ''}`)}</option>`).join('') || '<option value="">No backup yet</option>';
async function loadPicks() {
  if ($('dst')) { try { dsts = await api('dests'); } catch { dsts = []; } if ($('dst')) $('dst').innerHTML = dstOpts(); }
  if ($('bak')) { try { baks = await api('backups'); } catch { baks = []; } if ($('bak')) $('bak').innerHTML = bakOpts(); }
}
/* Lösungen für die MSET9-Fehler 04 (Profile), 05 (Datenordner) und 18 (Windows-Einstellung) */
async function showFix(code) {
  const el = $('nfix'); if (!el || !NAT) return;
  if (code === '18') { el.innerHTML = `<div class="box" style="margin-top:12px"><h3>Change a Windows setting</h3><ul><li>Click the button. “Region” opens.</li><li>${md('Click **Change system locale** and clear the checkbox “Beta: Use Unicode UTF-8 for worldwide language support”.')}</li><li>Restart Windows and click “Do it now” here again. Your progress is kept.</li></ul><p style="margin-top:12px"><button class="go" data-a="locale">Open setting</button></p></div>`; return; }
  let s; try { s = await api('ids?d=' + sel); } catch { return; }
  const box = (h, t, b) => { el.innerHTML = `<div class="box" style="margin-top:12px"><h3>${h}</h3>${t}${b ? `<div class="row" style="margin-top:12px">${b}</div>` : ''}</div>`; };
  const btn = (v, t) => `<button class="go" data-a="fixdo" data-v="${v}">${t}</button>`;
  if (s.parked) return s.id0 === 1 ? box('Repair profile, step 2 of 2', '<p>The console has created its profile. The assistant now brings your data back into it.</p>', btn('id0-finish', 'Get my profile back'))
    : box('Repair profile, step 2 of 2', '<p>Put the card into the console, turn it on, wait for the HOME Menu and leave it on for a minute. Turn it off and put the card back into the computer.</p>', '<button data-a="fix">Check again</button>');
  if (s.id0 > 1) return box('Repair profile, step 1 of 2', `<p>On the card there are ${s.id0} profiles, for example from another console. The assistant sets them aside. The console then shows which one belongs to it. Nothing is deleted.</p>`, btn('id0-start', 'Set profiles aside'));
  if (s.id0 === 0) return box('No profile yet', '<p>Put the card into the console, turn it on and wait for the HOME Menu. It then creates its profile.</p>');
  if (s.active !== 1 || s.id1.some(x => x.parked)) {
    const l = [...s.id1].sort((a, b) => b.bytes - a.bytes);
    return box('Choose data folder', l.length ? `<p>The card holds data from several SD cards. Usually the largest folder is the right one. The others are set aside, nothing is deleted.</p><div class="row" style="margin-top:12px"><select id="keep" aria-label="Data folder">${l.map(x => `<option value="${esc(x.name)}">${esc(`${x.name.slice(0, 6)}…, ${gb(x.bytes)}, ${x.files} files${x.files ? ', last used ' + new Date(x.time).toLocaleDateString('en-GB') : ''}${x.parked ? ', set aside' : ', active'}`)}</option>`).join('')}</select></div><p class="meta">If your games are missing on the console afterwards, come back here and choose another one.</p>` : '<p>The data folder is missing. Turn the console on once with the card inserted and wait for the HOME Menu.</p>', l.length ? btn('id1', 'Use this folder') : '');
  }
  if (code) return box('The card looks fine now', '<p>Click “Do it now” again.</p>');
  box('Everything is fine', '<p>There is exactly one profile with one data folder on the card.</p>');
}
/* Neuere Fassungen der mitgelieferten Programme */
let updOff = false, updMsg = '';
const updBanner = () => { if (NAT && self?.new && !updOff) return `<div class="box" style="margin-bottom:22px"><b>New version of the assistant: ${esc(self.latest.replace(/^v/, ''))}</b><div class="row" style="margin-top:12px"><button class="go" data-a="selfupd">Update now</button><button data-a="updoff">Later</button></div><div id="uout" role="status"></div></div>`; const n = comps.filter(c => c.new); return NAT && n.length && !updOff ? `<div class="box" style="margin-bottom:22px"><b>Newer version available:</b> ${n.map(c => esc(`${c.name} ${c.latest.replace(/^v/, '')}`)).join(', ')}<div class="row" style="margin-top:12px"><button class="go" data-a="upd">Download now</button><button data-a="updoff">Later</button></div><div id="uout" role="status"></div></div>` : ''; };
const updList = () => `<h3>Included programs</h3><dl class="two">${comps.map(c => `<div><dt>${esc(c.name)}</dt><dd>${esc(c.version.replace(/^v/, ''))}${c.new ? `, new: ${esc(c.latest.replace(/^v/, ''))}` : c.latest ? ', up to date' : ''}${c.own ? ` <button data-a="updreset" data-v="${c.key}">Use included version</button>` : ''}</dd></div>`).join('')}</dl><div class="row" style="margin-top:12px"><button data-a="updcheck">Check for updates</button><button data-a="report">Create error report</button></div><p id="umsg" class="meta" role="status">${esc(updMsg)}</p>`;
/* Neuigkeiten erscheinen einmal nach einem Update. Wer neu anfängt, sieht sie nur unter Hilfe. */
const newsItems = v => `<ul>${NEWS[v].map(x => `<li>${md(x)}</li>`).join('')}</ul>`;
const newsBanner = () => NAT && ROOT.seen !== NAT.version && NEWS[NAT.version] ? `<div class="box" id="news" style="margin-bottom:22px"><h3>New in version ${esc(NAT.version)}</h3>${newsItems(NAT.version)}<div class="row" style="margin-top:12px"><button class="go" data-a="newsok">Got it</button></div></div>` : '';
const newsList = () => `<details><summary>What's new?</summary><div>${Object.keys(NEWS).map(v => `<h3>Version ${v}</h3>${newsItems(v)}`).join('')}</div></details>`;
/* Einfacher Modus: Nur was man zum Modden braucht. Wer neu anfängt, startet damit. */
const simpleUI = () => { document.documentElement.classList.toggle('simple', !!ROOT.simple); $('more').textContent = ROOT.simple ? 'All features' : 'Simple mode'; };
async function checkUpdates() {
  try { comps = await api('versions'); comps = await api('updates'); } catch {}
  try { self = await api('self'); } catch {}
  const bad = comps.filter(c => c.err), n = comps.filter(c => c.new).length;
  updMsg = bad.length ? bad[0].err : n ? '' : 'Everything is up to date.';
}
/* ---------- Pflege: alles für die Zeit nach dem Modden ---------- */
const APPDESC = { checkpoint: 'Back up and restore saves', anemone: 'Change themes and splash screens', updater: 'App store for homebrew, directly on the console', pksm: 'Manage and edit Pokémon saves', ftpd: 'Send files to the SD card over Wi-Fi', shell: 'File manager for the SD card', video: 'Play videos from the SD card', fbi: 'Install programs in CIA format' };
const HASALREADY = ['checkpoint', 'anemone', 'updater', 'ftpd', 'fbi'];
let pf = 'wartung', apps = null, self = null;
const row = (ok, t, sub, btn = '') => `<li class="${ok ? '' : 'n'}"><b>${ok ? 'OK' : 'Check'}</b><div>${esc(t)}${sub ? `<small>${esc(sub)}</small>` : ''}${btn ? `<div class="row" style="margin-top:8px">${btn}</div>` : ''}</div></li>`;
const b2 = (act, v, t) => `<button data-a="${act}" data-v="${esc(v)}">${t}</button>`;
function careList(c) {
  const v = x => x.replace(/^v/, ''), l = [];
  l.push(row(c.fs === 'FAT32', 'File system', c.fs === 'FAT32' ? 'FAT32' : `The card has ${c.fs || 'no recognizable format'}, the 3DS needs FAT32. Back it up and format it under “SD card”.`));
  l.push(row(c.n3ds, 'Nintendo 3DS folder', c.n3ds ? '' : 'Missing. The card has not been in a console that was turned on.'));
  l.push(c.luma === 'ok' ? row(true, 'Luma3DS', `Version ${v(c.lumaNew)} is on the card.`)
    : row(false, 'Luma3DS', c.luma === 'missing' ? 'boot.firm is missing. Without this file the console does not start properly from the card.' : `There is a different version on the card${c.lumaWas ? `. Its settings come from ${v(c.lumaWas)}` : ''}. Ready to install: ${v(c.lumaNew)}.`, b2('copy', 'restore', `Install: Luma3DS ${v(c.lumaNew)}`)));
  l.push(row(c.launcher, 'Homebrew Launcher', c.launcher ? '' : 'boot.3dsx is missing.', c.launcher ? '' : b2('copy', 'restore', 'Copy file')));
  l.push(row(c.gm9, 'GodMode9', c.gm9 ? '' : 'Missing from luma/payloads. Copy the setup helper, hold X while turning on and run the “finalize” script again.', c.gm9 ? '' : b2('copy', 'finalize', 'Copy the setup helper')));
  if (c.mset9) l.push(row(false, 'MSET9 is still active', 'Your games stay hidden until it is removed. Open “SD card” above and there the “MSET9” tool.'));
  if (c.nand) l.push(row(false, 'System backup on the card', `Takes up ${gb(c.nand)}. The assistant copies it to the computer, verifies it and then frees up the space.`, destPick() + b2('job', 'gm9', 'Copy to the computer')));
  if (c.left.length) l.push(row(false, 'Leftover installation files', `Not needed after modding: ${c.left.join(', ')}`, b2('tidy', '', 'Clean up')));
  l.push(row(c.free >= 1e9, 'Free space', gb(c.free) + ' free'));
  return `<ul class="chk" style="margin-top:18px">${l.join('')}</ul>`;
}
const appList = () => !apps ? '<p>Looking for programs …</p>' : `<ul class="steps">${apps.map(a => `<li><label for="a-${a.key}"><input type="checkbox" id="a-${a.key}" data-app="${a.key}"${a.err ? ' disabled' : ''}><div><span><b>${esc(a.name)}</b> ${esc(a.latest.replace(/^v/, ''))}</span><ul><li>${APPDESC[a.key]}</li>${a.old ? `<li><b class="new">Newer version available.</b> ${a.have ? `The card has ${esc(a.have.replace(/^v/, ''))}.` : 'The card has a different version.'}</li>` : a.have ? '<li>The latest version is already on the card.</li>' : a.onCard ? '<li>Already on the card. Selecting it replaces it with the latest version.</li>' : HASALREADY.includes(a.key) ? '<li>The setup helper already installs this during modding.</li>' : ''}${a.err ? `<li>${esc(a.err)}</li>` : ''}<li><a href="${esc(a.repo)}">Program page</a></li></ul></div></label></li>`).join('')}</ul>${apps.some(a => a.old) ? `<div class="box" style="margin-top:12px"><b>Newer versions for your programs: ${apps.filter(a => a.old).length}</b><div class="row" style="margin-top:12px"><button data-a="appold">Tick the outdated ones</button></div></div>` : ''}`;
const bakList = (saves = false) => baks.some(b => (b.kind === 'saves') === saves) ? baks.map((b, i) => (b.kind === 'saves') !== saves ? '' : `<div class="box"><h3>${saves ? 'Saves' : b.kind === 'sd' ? 'SD card' : 'Console system'}, ${esc(when(b.time))}</h3><p>${gb(b.bytes)}, ${b.count} entries. ${ROOT.items.length > 1 ? `Belongs to: <select data-own="${i}" aria-label="Console">${conName(b.owner) ? '' : '<option value="">no console</option>'}${ROOT.items.map(x => `<option value="${x.id}"${x.id === b.owner ? ' selected' : ''}>${esc(x.name)}</option>`).join('')}</select>` : ''}</p><p class="meta" style="overflow-wrap:anywhere">${esc(b.dir)}</p><div class="row" style="margin-top:12px">${b2('bak', 'verify:' + i, 'Check')}${saves ? b2('saveput', i, 'Put back on the 3DS') : b2('bak', (b.kind === 'sd' ? 'restore:' : 'gm9back:') + i, 'Copy back to the card')}${b2('bakopen', i, 'Open folder')}${b2('bakdrop', i, 'Delete')}</div></div>`).join('') : saves ? '<p>No saves backed up yet.</p>' : '<p>No backup yet. You can create one under “SD card”.</p>';
const MOVE = [
  ['Back up the old card', () => panel('Back up the old card', 'Turn the console off and put the old card into the computer. The assistant copies everything and verifies every file. Nothing changes on the old card.', goBtn('job', 'backup', 'Back up now'), destPick())],
  ['Format the new card', () => `<div class="box"><h3>Format the new card</h3><p>Now insert the new card. Up to 128 GB is good.</p>${fmtBox()}</div><details><summary>Also test the card thoroughly (recommended for cheap cards)</summary><div>${testBox()}</div></details>`],
  ['Transfer the contents', () => restoreBox()],
  ['Try it out', () => '<div class="box"><ul><li>Insert the new card into the console and turn it on.</li><li>If your games, saves and themes are there, the move is finished.</li><li>If something is wrong, go back to the old card. Everything on it is unchanged.</li></ul><p style="margin-top:12px">From then on, only use the new card. The contents of both cards cannot be merged later.</p></div>'],
];
/* ---------- Karte oder WLAN: Spielstände, Screenshots und Designs gehen über beides ---------- */
let src = '', shots = null, shotN = 12, shotPick = new Set(), split = false, designs = null;
const srcNow = () => src === 'wlan' || !drv.length ? 'wlan' : drv.some(d => d.letter === src) ? src : sel || (drv.length === 1 ? drv[0].letter : '');
const srcOpts = () => { const n = srcNow(); return (n ? '' : '<option value="">Please choose</option>') + drv.map(d => `<option value="${d.letter}"${d.letter === n ? ' selected' : ''}>${esc(`SD card ${d.letter}: ${d.label || 'Removable drive'}, ${gb(d.total)}`)}</option>`).join('') + `<option value="wlan"${n === 'wlan' ? ' selected' : ''}>${wl ? `3DS on Wi-Fi (${esc(wl.addr)})` : '3DS on Wi-Fi'}</option>`; };
const srcTip = () => srcNow() === 'wlan' ? 'Open the ftpd app on the 3DS and keep it open. The assistant finds the console by itself.' : 'The card is in the computer.';
const srcPanel = (h, t, btn, more = '') => `<div class="box"><h3>${h}</h3><p>${t}</p><div class="row" style="margin-top:12px"><label for="src" class="meta">Source</label><select id="src">${srcOpts()}</select></div><p class="meta" id="srct" style="margin-top:8px">${srcTip()}</p>${more}<div class="row" style="margin-top:12px">${btn}<button data-a="eject" id="srcej"${srcNow() === 'wlan' ? ' hidden' : ''}>Eject card</button></div><div id="nout" role="status"></div></div>`;
function drawSrc() { if (document.activeElement !== $('src')) $('src').innerHTML = srcOpts(); $('srct').textContent = srcTip(); $('srcej').hidden = srcNow() === 'wlan'; }
async function pickSrc() {
  await loadDrives(); const n = srcNow();
  if (!n) throw new Error('Choose the SD card first.');
  if (n !== 'wlan') { sel = n; return n; }
  if (!wl) {
    busyMsg('Looking for your 3DS on the Wi-Fi …');
    const l = await api('ftp/find', { Addr: ROOT.ftp || '' });
    if (l.length !== 1) throw new Error(l.length ? 'There are several devices with ftpd on the Wi-Fi. Connect to the right one under “Wi-Fi” at the top.' : NOFTP);
    await wlOpen(l[0]); drawSrc();
  }
  return 'wlan';
}
const NOFTP = 'No 3DS found. Open the ftpd app on the console and keep it open. Computer and 3DS must be on the same Wi-Fi.';
const dataWarn = D => D === 'wlan' ? 'Keep ftpd open on the 3DS.' : 'Do not remove the card.';
async function raw(path, file) {
  const x = await fetch('/api/' + path, { method: 'POST', headers: { 'X-Key': NAT.key }, body: file }), j = await x.json();
  if (!x.ok) throw Object.assign(new Error(j.error || 'Unknown error'), { code: j.code }); return j;
}
const folderBtn = dir => { const p = document.createElement('p'); p.style.marginTop = '8px'; const o = document.createElement('button'); o.textContent = 'Open folder'; o.onclick = () => dir ? api('show', { Dir: dir }) : api('ftp/show', {}); p.append(o); $('nout')?.append(p); };
/* Screenshots */
const shotTile = (s, i) => `<figure><button data-a="shotbig" data-v="${i}" aria-label="Enlarge image" id="sh${i}">${s.img ? `<img src="${s.img}" alt="">` : `<span class="meta">${s.err ? 'Not readable' : 'Loading …'}</span>`}</button><label><input type="checkbox" class="tick" data-shot="${i}"${shotPick.has(s.name) ? ' checked' : ''}><span>${esc(shotName(s.name))}</span></label></figure>`;
const shotName = n => { const m = n.match(/(\d{4})-(\d\d)-(\d\d)[_ ](\d\d)-(\d\d)/); return m ? `${m[3]}.${m[2]}.${m[1]}, ${m[4]}:${m[5]}` : n; };
const shotView = () => !shots ? '' : !shots.length ? '<p>There are no screenshots on the card yet. Open the Rosalina menu in a game and choose “Take screenshot”.</p>'
  : `<div class="row"><button class="go" data-a="shotsave" data-v="all">Save all (${shots.length})</button><button data-a="shotsave" data-v="pick" id="shp"${shotPick.size ? '' : ' disabled'}>Save selected</button><label class="row"><input type="checkbox" class="tick" id="split"${split ? ' checked' : ''}><span>Save both screens separately</span></label></div><div class="gal">${shots.slice(0, shotN).map(shotTile).join('')}</div>${shots.length > shotN ? `<div class="row"><button data-a="shotmore">Show more</button><span class="meta">${shotN} of ${shots.length}</span></div>` : ''}`;
function drawShots(D) {
  if (!$('shots')) return;
  $('shots').innerHTML = shotView(); if (!shots) return;
  lazy(shots.slice(0, shotN).filter(s => !s.img && !s.err), async s => {
    if (pf !== 'shots' || !$('shots')) return;
    try { s.img = await api('shot', { D, Names: s.files }); } catch (e) { if (e.code === 'weg') throw e; s.err = 1; }
    const i = shots.indexOf(s); if ($('sh' + i)) $('sh' + i).innerHTML = s.img ? `<img src="${s.img}" alt="">` : '<span class="meta">Not readable</span>';
  });
}
/* Designs */
const dCard = (d, i) => `<div class="box" id="ds${i}"><div class="dprev">${d.img ? `<button data-a="dbig" data-v="${i}" aria-label="Enlarge image"><img src="${esc(d.img)}" alt=""></button>` : `<span class="meta">${d.ok ? 'No preview' : d.err ? esc(d.err) : 'Loading …'}</span>`}</div><h3>${esc(d.name)}</h3><p class="meta">${[d.author && `of ${esc(d.author)}`, d.music ? 'with music' : '', d.size ? wsize(d.size) : ''].filter(Boolean).join(', ')}</p>${d.desc && d.desc !== d.name ? `<p>${esc(d.desc)}</p>` : ''}<div class="row" style="margin-top:10px">${b2('ddel', i, 'Delete')}</div></div>`;
const dView = () => !designs ? '' : !designs.length ? '<p>There are no themes or splash screens on the card yet.</p>' : [['theme', 'Themes'], ['splash', 'Splash screens']].map(([k, t]) => designs.some(d => d.kind === k) ? `<h3>${t}</h3><div class="gal wide">${designs.map((d, i) => d.kind === k ? dCard(d, i) : '').join('')}</div>` : '').join('');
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
    busyMsg(`“${esc(f.name)}” is being checked and copied …`);
    try { await raw(`design/put?d=${D}&name=${encodeURIComponent(f.name)}`, f); ok.push(f.name); } catch (e) { if (e.code) throw e; bad.push(`${f.name}: ${e.message}`); }
  }
  await loadDesigns(D);
  if (bad.length) throw new Error((ok.length ? `Copied: ${ok.length}. ` : '') + bad.join(' '));
  say('nout', true, `Done. Copied: ${ok.length}. Open Anemone3DS on the 3DS to turn them on.`);
});
const loadDesigns = async D => { designs = await api('designs', { D }); designs.D = D; drawDesigns(D); };
/* Rettung */
const RESCUE = [
  ['The LED flashes white, pink or red, then the console turns off', ['The boot file `boot.firm` is missing or damaged. The assistant puts a new one on the card.', 'If pink or red keeps coming back out of the blue, the memory of the console may be failing: [test in the wiki](https://wiki.hacks.guide/wiki/3DS:Hardware_test).'], () => b2('copy', 'restore', 'Renew boot file')],
  ['The screen stays black, the blue light is on', ['**1.** Power off, reinsert the SD card and power on again.', '**2.** Take out the game cartridge, power on and wait up to ten minutes.', '**3.** Set the `Nintendo 3DS` folder aside with the first button and see if the console boots.', '**4.** If it boots, the problem is inside that folder. Bring it back and then reset the HOME Menu data. Your games stay, only the arrangement of the icons is lost.', '**5.** If it does not boot, hold {L} + {R} + {Up} + {A} while powering on. If the system update appears, run it.', '**6.** If nothing helps, [CTRTransfer](' + G + 'ctrtransfer) is the last resort. Ask on [Discord](' + DISCORD + ').'], () => b2('rescue', 'n3ds-off', 'Set Nintendo 3DS folder aside') + b2('rescue', 'home', 'Reset HOME Menu')],
  ['The HOME Menu has been crashing since I used a theme', ['The assistant sets the theme data aside. The console then starts with its normal look.', 'If that does not help, reset the HOME Menu as well.'], () => b2('rescue', 'theme', 'Reset theme data') + b2('rescue', 'home', 'Reset HOME Menu')],
  ['“Failed to apply 1 FIRM patch(es)” or “Current process: pm”', ['Luma3DS is too old for your system version. The assistant installs the latest version.'], () => b2('copy', 'restore', 'Renew Luma3DS')],
  ['Games or programs are missing', ['Hold {Select} while powering on and read the yellow text at the bottom.', '**Booted from CTRNAND via B9S:** The console does not read the card. Renew the boot file and test the card.', '**Booted from SD via B9S:** The card is being read. Do not delete anything, follow the [wiki page](https://wiki.hacks.guide/wiki/3DS:Missing_Titles).'], () => b2('copy', 'restore', 'Renew boot file') + b2('totool', 'test', 'Test card')],
  ['Blue screen “BOOTROM ERROR”', ['Wait five minutes first. Sometimes it is only a splash screen that looks like an error.', 'If it stays, the SD card cannot help. You usually need an ntrboot cartridge, or the hardware is faulty. Ask on [Discord](' + DISCORD + ').'], () => ''],
  ['“Unable to mount CTRNAND” or the system is damaged', ['If you backed up the system while modding, put the backup back into `gm9/backups`. GodMode9 can restore it on the console.', 'Restoring overwrites the internal memory. Get help with it on [Discord](' + DISCORD + ') and only use the backup of this exact console.', 'Without a backup, this often helps: [CTRTransfer](' + G + 'ctrtransfer).'], () => b2('pf', 'backups', 'To the backups')],
];
const asideBox = s => s && (s.off || s.home || s.theme) ? `<div class="box"><h3>Currently set aside</h3><div class="row" style="margin-top:12px">${s.off ? b2('rescue', 'n3ds-on', 'Bring back Nintendo 3DS folder') : ''}${s.home ? b2('rescue', 'home-back', 'Bring back old HOME Menu data') : ''}${s.theme ? b2('rescue', 'theme-back', 'Bring back old theme data') : ''}</div></div>` : '';
async function loadAside() { let s = null; if (sel) try { s = await api('rescue', { D: sel }); } catch {} if ($('aside')) $('aside').innerHTML = asideBox(s); }
/* Pretendo */
const olist = l => `<ol class="ol">${l.map(x => `<li>${md(x)}</li>`).join('')}</ol>`;
const PF = {
  wartung: ['Maintenance', () => `<p>For consoles that are already modded. The assistant checks what is missing or outdated on the card.</p>${panel('Check card', 'Checking changes nothing.', goBtn('care', '', 'Check card'))}<div id="cout"></div>`],
  apps: ['Homebrew', () => `<p>The programs come directly from their developers on GitHub. On the console, start them from the Homebrew Launcher.</p><div id="applist">${appList()}</div>${panel('Copy to the card', 'Downloads the selected programs and puts them into the 3ds folder.', goBtn('apps', '', 'Copy selected'))}`],
  rettung: ['Rescue', () => `<p>The console no longer starts properly? Choose what it does. Nothing is deleted, the assistant only sets data aside.</p>${panel('SD card of the console', 'Power off the console and put its card into the computer.', '')}<div id="aside"></div><div>${RESCUE.map(([q, a, b]) => `<details><summary>${esc(q)}</summary><div><ul${a[0].startsWith('**1.') ? ' style="list-style:none;padding:0"' : ''}>${a.map(x => `<li>${md(x)}</li>`).join('')}</ul>${b() ? `<div class="row" style="margin-top:12px">${b()}</div>` : ''}</div></details>`).join('')}</div>`],
  saves: ['Saves', () => `<p>This way your saves survive even a broken card. The program Checkpoint helps with this on the 3DS, it is already installed after modding.</p><div class="box"><h3>First on the 3DS</h3>${olist(['Open **Checkpoint** and choose a game. Hold {Y} for two seconds to select all of them.', 'Press {L} to make a new copy. Repeat this whenever you have achieved something important.'])}</div>${srcPanel('Copy to the computer', 'Copies all backups from Checkpoint and verifies them. Earlier backups are kept.', goBtn('saveget', '', 'Back up saves'), destPick())}<h3>History</h3><div id="savelist" style="display:grid;gap:16px">${bakList(true)}</div><p class="meta">${md('After putting them back, open Checkpoint on the 3DS, choose the game and the copy and press {R}. Only then is the old save back.')}</p>`],
  shots: ['Screenshots', () => `<p>${md('You take pictures on the 3DS with {L} + {Down} + {Select} and then “Take screenshot”.')}</p>${srcPanel('View screenshots', 'They are saved as PNG under Downloads in the folder 3DS, Screenshots.', goBtn('shotload', '', 'Show pictures'))}<div id="shots" class="stack">${shotView()}</div>`],
  designs: ['Themes', () => `<p>${md('You can find themes and splash screens on [Theme Plaza](https://themeplaza.art/), for example. Download the ZIP file there, the assistant checks it and puts it in the right place.')}</p>${srcPanel('Themes on the card', 'You turn them on with the program Anemone3DS on the 3DS.', goBtn('dload', '', 'Show themes') + '<button data-a="dpick">Add ZIP files</button><input type="file" id="dfile" accept=".zip" multiple hidden>')}<div id="designs" class="stack">${dView()}</div>`],
  pretendo: ['Play online', () => `<p>${md('Nintendo has shut down its servers. [Pretendo](https://pretendo.network/) is a free replacement made by fans. Not every game works yet, a [list](https://pretendo.network/progress) shows the progress.')}</p>${panel('1. Prepare the card', 'Downloads the program Nimbus, puts it on the card and adjusts Luma3DS. If Luma3DS is too old, it is renewed as well.', goBtn('pretendo', '', 'Prepare now'))}
    <div class="box"><h3>2. Switch over on the console</h3>${olist(['Insert the card. Hold {Select} and power on the console. **Enable loading external FIRMs and modules** and **Enable game patching** must have a cross. Press {Start} to save.', 'Open the **Homebrew Launcher** and start **Nimbus**.', 'Choose **Pretendo** and press {Start} so that the console restarts.', 'Hold {L} + {Down} + {Select}. In the Rosalina menu, **Plugin Loader** must be set to **Enabled**.'])}</div>
    <div class="box"><h3>3. Create an account</h3>${olist(['Open the System Settings and there the settings for the **Nintendo Network ID**.', 'Create a new account. Pretendo calls it **PNID**, and it is only valid there. Use a different name and a different password than with Nintendo.'])}</div>
    <div class="box bad"><b>Important:</b><ul><li>Do not delete your old Nintendo Network ID. Purchases, themes and Pokémon Bank data depend on it.</li><li>Do not do a system transfer between two consoles while Pretendo is active. Otherwise you may not be able to go online afterwards.</li><li>Badges from Nintendo Badge Arcade can disappear when you switch between the networks.</li><li>You can go back to Nintendo at any time: open Nimbus and choose Nintendo there.</li></ul></div>`],
  backups: ['Backups', () => `${panel('Card for copying back', 'A whole SD card can only be copied back to an empty, freshly formatted card. The system backup goes to gm9/backups, and you then restore it on the console with GodMode9.', '')}<div id="baklist" style="display:grid;gap:16px">${bakList()}</div>`],
  umzug: ['Larger card', () => { const k = Math.min(S.mv || 0, 3); return `<p class="meta">Moving to another SD card, step ${k + 1} of 4</p><h3>${MOVE[k][0]}</h3>${MOVE[k][1]()}<div class="foot"><button data-a="mv" data-v="${k - 1}"${k ? '' : ' disabled'}>Back</button><button class="go" data-a="mv" data-v="${k === 3 ? 0 : k + 1}">${k === 3 ? 'Done' : 'Next'}</button></div>`; }],
  konsolen: ['Consoles', () => `<p>Each console has its own progress, and new backups are assigned to it.</p>${ROOT.items.map(x => `<div class="box"><div class="row"><input type="text" data-con="${x.id}" value="${esc(x.name)}" maxlength="40" aria-label="Console name" style="max-width:280px">${x.id === ROOT.cur ? '<b>Active</b>' : b2('conuse', x.id, 'Switch to this one')}${ROOT.items.length > 1 ? b2('condrop', x.id, 'Remove') : ''}</div></div>`).join('')}<div class="row"><button class="go" data-a="conadd">Add console</button></div>`],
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
  if (!D) throw new Error(drv.length ? 'Choose the SD card first.' : 'No SD card found. Insert it.');
  return D;
}
function tick(re) { const c = rawCard(); if (!c || view() !== 'anleitung') return; const k = nativeCard(c).steps.findIndex(x => re.test([].concat(x)[0])), t = $('t' + k); if (t && !t.checked) t.click(); }
// Das Signal, auf das man am Computer wartet: groß, grün und immer im Bild.
function ready(before) {
  note(`OK: ${before ? before + ' ' : ''}Card is ready.`);
  if (!$('nout')) return;
  $('nout').innerHTML = `<div class="box ready"><svg viewBox="0 0 96 96" aria-hidden="true"><path d="M20 12h38l18 18v54H20z" fill="#fff"/><path d="M29 20h6v14h-6zM41 20h6v14h-6zM53 20h6v14h-6z" fill="#147a3d"/><path d="M33 58l11 11 20-23" fill="none" stroke="#147a3d" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/></svg><div><b>Card is ready</b><p>You can pull it out now.</p></div></div>${before ? `<p class="box" style="margin-top:8px">${esc(before)}</p>` : ''}`;
  $('nout').scrollIntoView({ block: 'center' });
}
async function ejectNow(D, before) {
  busyMsg('Ejecting card …');
  try { await api('eject', { D: D.letter }); } catch (e) { throw new Error((before ? before + ' However: ' : '') + e.message); }
  sel = ''; await loadDrives(); ready(before);
}
/* Prüft nach getaner Arbeit die Karte und meldet sie ab, wenn sie als Nächstes in die Konsole gehört. */
async function wrapUp(D, text) {
  const c = view() === 'anleitung' ? rawCard() : null;
  if (c?.check) {
    busyMsg('Checking card …');
    const res = await checkSD((await api('list?d=' + D.letter)).map(e => ({ webkitRelativePath: e.p, size: e.s })), c.check, D);
    if ($('sdout')) showCheck(res);
    if (res.some(x => !x.ok)) { say('nout', false, 'The card check found something else. Look below at “Is everything in place?”.'); if (c.check === 'mset9') await showFix(); return; }
  }
  if (ejects(c)) await ejectNow(D, text); else say('nout', true, text);
  tick(/Do it now|Back up now|Copy to the new card/);
}
/* Tempo und Restzeit, gemessen über die letzte halbe Minute. */
const left = s => s < 60 ? 'less than a minute' : s < 5400 ? `about ${Math.round(s / 60)} min` : `about ${Math.floor(s / 3600)} h ${Math.round(s % 3600 / 60)} min`;
function pace() {
  const h = [], start = Date.now();
  return (done, total) => {
    const n = Date.now(); h.push([n, done]); while (h.length > 2 && n - h[0][0] > 30000) h.shift();
    const rate = (done - h[0][1]) / Math.max(1, n - h[0][0]) * 1000;
    return n - start < 4000 || !(rate > 0) ? '' : `<br>${rate < 1e6 ? Math.round(rate / 1e3) + ' KB/s' : (rate / 1e6).toLocaleString('en-GB', { maximumFractionDigits: 1 }) + ' MB/s'},  ${left((total - done) / rate)}`;
  };
}
async function runJob(kind, D, Dir) {
  await api('job', { Kind: kind, D: D?.letter || '', Dir, Owner: ROOT.cur });
  return watchJob('Do not remove the card.');
}
async function watchJob(warn) {
  const eta = pace();
  busyMsg('Reading files …');
  for (;;) {
    await new Promise(r => setTimeout(r, 400));
    const j = await api('job'), pc = j.total ? Math.min(99, Math.floor(j.done / j.total * 100)) : 0;
    if (!j.run) { if (j.err) throw new Error(j.err); return j; }
    if ($('nout') && j.total) {
      if (!$('jbar')) $('nout').innerHTML = '<p style="margin-top:12px"><progress id="jbar" max="100" style="width:100%"></progress></p><p id="jtxt" class="meta"></p><p><button id="jstop">Cancel</button></p>';
      $('jbar').value = pc; $('jtxt').innerHTML = `${pc} %, ${gb(j.done)} of ${gb(j.total)}. ${warn}${eta(j.done, j.total)}`;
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
const wlForm = () => `<div class="two"><div class="box"><h3>How to connect</h3><ol style="margin:10px 0 0;padding-left:20px"><li>Turn on Wi-Fi on the 3DS. The computer and the 3DS must be on the same network.</li><li>Open the app <b>ftpd</b> on the 3DS and keep it open.</li><li>Click <b>Find 3DS</b>. The assistant finds the console by itself.</li></ol><div class="row" style="margin-top:14px"><button class="go" data-a="wfind">Find 3DS</button></div><div id="wfound" role="status"></div></div>
  <div><form id="wf"><label for="wip" style="display:block;margin-bottom:6px;font-weight:700">Or type the IP address from ftpd</label><input type="text" id="wip" inputmode="decimal" autocomplete="off" spellcheck="false" placeholder="192.168.178.25" value="${esc(ROOT.ftp || '')}"><div class="row" style="margin-top:12px"><button>Connect</button></div></form><div id="nout" role="status"></div><p class="meta" style="margin-top:14px">No ftpd yet? You can find it under <a href="#pflege">Care</a> in “Homebrew”.</p></div></div>`;
const wlPath = () => { const p = wl.dir.split('/').filter(Boolean); return ['<button data-a="wgo" data-v="/">SD card</button>', ...p.map((n, i) => `<button data-a="wgo" data-v="${esc('/' + p.slice(0, i + 1).join('/'))}">${esc(n)}</button>`)].join('<span aria-hidden="true">/</span>'); };
const wlRows = () => wl.list.length ? wl.list.map((e, i) => `<li><input type="checkbox" class="tick" data-wp="${i}" aria-label="${esc(e.name)}"${wl.pick.has(e.name) ? ' checked' : ''}><span>${e.dir ? `<button data-a="wgo" data-v="${esc(wjoin(e.name))}" class="wd">${esc(e.name)}</button>` : esc(e.name)}</span><small>${e.dir ? 'Folder' : wsize(e.size)}</small><small>${wtime(e.time)}</small></li>`).join('') : '<li class="meta">This folder is empty.</li>';
const wlView = () => `<div class="row"><b>Connected to ${esc(wl.addr)}</b><button data-a="woff">Disconnect</button></div>
  <div class="box wl" id="wdrop"><div class="row wpath">${wlPath()}</div>
  <div class="row" style="margin-top:12px"><button class="go" data-a="wpick" data-v="wfiles">Send files to the 3DS</button><button data-a="wpick" data-v="wdir">Send a folder to the 3DS</button><button data-a="wmk">New folder</button><button data-a="wgo" data-v="${esc(wl.dir)}"><span>Refresh</span></button></div>
  <input type="file" id="wfiles" multiple hidden><input type="file" id="wdir" webkitdirectory hidden>
  <div id="nout" role="status"></div><ul class="wlist">${wlRows()}</ul>
  <div class="row" id="wsel">${wlSel()}</div><p class="meta" style="margin-top:10px">You can also drag files and folders here from File Explorer.</p></div>`;
const wlSel = () => { const n = wl.pick.size; return `<button class="go" data-a="wget"${n ? '' : ' disabled'}><span>Copy to the computer</span></button><button data-a="wdel"${n ? '' : ' disabled'}><span>Delete</span></button><span class="meta">${n ? `${n} selected` : 'Tick files or folders.'}</span>`; };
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
  busyMsg('Connecting …'); await wlOpen(a);
});
const wlOpen = async a => { await api('ftp/connect', { Addr: a }); wl = { addr: a, dir: '/', list: [], pick: new Set() }; ROOT.ftp = a; save(); await wlLoad('/'); };
/* Eine Datei über XHR, weil fetch keinen Fortschritt beim Hochladen meldet. */
const wlPut = (f, rel, dir, prog, hold) => new Promise((ok, no) => {
  const x = new XMLHttpRequest(); hold(x);
  x.open('POST', `/api/ftp/put?dir=${encodeURIComponent(dir)}&rel=${encodeURIComponent(rel)}`); x.setRequestHeader('X-Key', NAT.key);
  x.upload.onprogress = e => prog(e.loaded);
  x.onload = () => { if (x.status === 200) return ok(); let j = {}; try { j = JSON.parse(x.responseText); } catch {} no(Object.assign(new Error(j.error || 'Unknown error'), { code: j.code })); };
  x.onerror = () => no(new Error('The file could not be read or the transfer was interrupted.')); x.onabort = () => no(new Error('Cancelled. Files already copied stay on the card.'));
  x.send(f);
});
const wlBar = () => { $('nout').innerHTML = '<p style="margin-top:12px"><progress id="jbar" max="100" style="width:100%"></progress></p><p id="jtxt" class="meta"></p><p><button id="jstop">Cancel</button></p>'; };
async function wlSend(l) { // l = [{ f, rel }]
  const total = l.reduce((n, x) => n + x.f.size, 0) || 1, dir = wl.dir, eta = pace(); let done = 0, x = null, stop = false;
  wlBar(); $('jstop').onclick = () => { stop = true; $('jstop').disabled = true; x?.abort(); };
  try {
    for (const [i, e] of l.entries()) {
      if (stop) throw new Error('Cancelled. Files already copied stay on the card.');
      const show = n => { const d = done + Math.min(n, e.f.size); $('jbar').value = Math.min(99, d / total * 100); $('jtxt').innerHTML = `File ${i + 1} of ${l.length}, ${wsize(d)} of ${wsize(total)}: ${esc(e.rel)}${eta(d, total)}`; };
      show(0); await wlPut(e.f, e.rel, dir, show, y => { x = y; }); done += e.f.size;
    }
  } catch (e) { e.part = true; throw e; }
  await wlLoad(dir);
  return l.length === 1 ? `“${l[0].rel}” is on the 3DS.` : `${l.length} files are on the 3DS.`;
}
const wlUp = l => l.length && wlRun(async () => {
  busyMsg('Comparing files …');
  const twice = new Set(await api('ftp/clash', { Dir: wl.dir, Names: l.map(x => x.rel) }));
  if (!twice.size) return wlSend(l);
  wq = { l, twice, dir: wl.dir };
}).then(() => {
  if (!wq || !$('nout')) return;
  const t = [...wq.twice], rest = wq.l.length - t.length;
  $('nout').innerHTML = `<div class="box bad" style="margin-top:12px"><b>Already on the card:</b> ${t.slice(0, 5).map(esc).join(', ')}${t.length > 5 ? ` and ${t.length - 5} more` : ''}<div class="row" style="margin-top:12px"><button data-a="wover" data-v="all">Overwrite</button>${rest ? '<button data-a="wover" data-v="new">Copy new ones only</button>' : ''}<button data-a="wover" data-v="no">Cancel</button></div></div>`;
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
  ROOT = NAT.state?.v === 2 && NAT.state.items?.length ? NAT.state : { v: 2, cur: 'k1', items: [{ id: 'k1', name: 'My 3DS', state: NAT.state || blank() }] };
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
const OSN = { win: 'Windows', mac: 'Mac', linux: 'Linux', android: 'Android or ChromeOS', ios: 'iPhone or iPad' };
const opt = (act, val, title, sub, on, pre = '') => `<button data-a="${act}" data-v="${val}"${on === null ? '' : ` aria-pressed="${!!on}"`}>${pre}<b>${title}</b>${sub}</button>`;
const back = to => `<div class="foot"><button data-a="to" data-v="${to}">Back</button></div>`;
const SETUP = {
  cfw() {
    stage(['select', 'power'], 'What do you see?', 'Hold Select and turn on');
    return `<h2>Is your console already modded?</h2><p>We check this first. It is fairly common with used consoles.</p>
    <ol><li>Turn the console off completely. The SD card stays in.</li><li>${md('Hold {Select} and turn the console on while holding it.')}</li></ol><h3>What appears?</h3>
    <div class="pick">${opt('cfw', 'no', 'The normal HOME Menu', 'The console is still original.', null, screenPic('home'))}${opt('cfw', 'luma', 'A Luma3DS menu', 'Custom firmware is already installed.', null, screenPic('luma'))}${opt('cfw', 'other', 'Something else', 'GodMode9, Decrypt9WIP or an unknown menu.', null, screenPic('other'))}</div>
    <p class="meta">${md('A message that no SD card was detected? Then it has to be formatted as FAT32 again: [Guide](' + G + 'formatting-sd-(windows)).').replace(/<a [^>]*>Guide<\/a>/, NAT ? '<a href="#sd-check">go to the tools</a>' : '$&')}</p>`;
  },
  other() {
    stage(['select'], 'Once more\nwith Select', '');
    return `<h2>Try again with Select</h2><p>${md('GodMode9, Decrypt9WIP, Hourglass9 or a “Chainloader” appear if {Start} was held instead of {Select}. Turn off and try again.')}</p>
    <p>${md('If you still see something unknown, ask on [Discord at Nintendo Homebrew](' + DISCORD + ').')}</p>${back('cfw')}`;
  },
  luma() {
    stage([], 'Luma3DS v…', '');
    return `<h2>Which Luma3DS version does it show?</h2><p>The number is at the top of the menu.</p>
    <div class="pick">${opt('lv', 'restore', '8.0 or newer', 'Just refresh Luma3DS and set up the programs.', null)}${opt('lv', 'update', '7.1', 'Update boot9strap first.', null)}${opt('lv', 'a9lh', '7.0.5 or older', 'Very old installation, separate path.', null)}</div>${back('cfw')}`;
  },
  a9lh() {
    stage([], 'arm9loaderhax', '');
    return `<h2>Your console still has arm9loaderhax</h2><p>${md('There is a separate guide for this: [A9LH to B9S](' + G + 'a9lh-to-b9s). When you are done there, come back here and set up the programs.')}</p>
    <div class="foot"><button data-a="to" data-v="luma">Back</button><button class="go" data-a="lv" data-v="restore">boot9strap is installed now</button></div>`;
  },
  model() {
    stage([], 'Which model?', '');
    const im = a => `<span class="models">${a.map(n => `<img src="img/${n}.png" alt="">`).join('')}</span>`;
    return `<h2>Which model do you have?</h2><p>${md('Look at the back of the top side: New models have **four** shoulder buttons (L, R, ZL, ZR) and a small second stick next to the buttons.')}</p>
    <div class="pick">${opt('model', 'old', 'Old', '3DS, 3DS XL, 2DS', S.model === 'old', im(['old3ds', 'old3dsxl', '2ds']))}${opt('model', 'new', 'New', 'New 3DS, New 3DS XL, New 2DS XL', S.model === 'new', im(['new3ds', 'new3dsxl', 'new2dsxl']))}</div>${back('cfw')}`;
  },
  ver() {
    stage([], S.ver ? 'Ver. ' + S.ver.replace(/^\s*ver\.?\s*/i, '') : 'Ver. ?', 'At the bottom right of the top screen');
    return `<h2>Which system version does it have?</h2><p>${md('Open **System Settings** on the console. The version is at the bottom right of the top screen.')}</p>
    <form id="vf"><label for="ver" class="meta">Version, exactly as shown</label><input type="text" id="ver" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="z. B. 11.17.0-50E" value="${esc(S.ver || '')}">
    <p id="verr" class="meta" role="alert" style="color:var(--hot);margin-top:8px"></p>
    <div class="foot"><button type="button" data-a="to" data-v="model">Back</button><button class="go">Next</button></div></form>`;
  },
  syscfw() {
    stage(['select', 'power'], S.ver || '', '');
    return `<h2>Custom firmware is probably already running here</h2><p>${md('A console only shows “Sys” or “Emu” instead of “Ver.” if it is already modded. Do the check with {Select} again. If you still end up in the HOME Menu, ask on [Discord](' + DISCORD + ').')}</p>
    <div class="foot"><button data-a="to" data-v="ver">Change version</button><button class="go" data-a="to" data-v="cfw">Repeat check</button></div>`;
  },
  sdart() {
    stage(['sd'], 'New or\nalready used?', '');
    return `<h2>Which SD card will you use?</h2><p>What counts is whether this exact card has been in your 3DS before.</p>
    <div class="pick">${opt('sdart', 'used', 'Already used in the 3DS', 'Your games and saves are kept. The card is only backed up, not erased.', S.card === 'used')}${opt('sdart', 'new', 'New card', 'Just bought, or used in another device so far. It will be formatted for the 3DS, even above 32 GB.', S.card === 'new')}</div>
    <p class="meta">New, and there is already an old card in the console? Choose “New card”. The assistant also shows you how to move.</p>${back('ver')}`;
  },
  os() {
    stage(['sd'], 'SD card', '');
    return `<h2>What do you use to work on the SD card?</h2><p>The files get onto the card through a card reader.</p>
    <div class="pick">${Object.entries(OSN).map(([k, n]) => opt('os', k, n, { win: 'Windows 7 to 11', mac: 'macOS', linux: 'Also Steam Deck in desktop mode', android: 'Phone, tablet, Chromebook', ios: 'With a card adapter' }[k], S.os === k)).join('')}</div>${back('sdart')}`;
  },
  plan() {
    const v = parsed(); if (!v || v.err || v.cfw || !S.model) { S.s = 'ver'; return SETUP.ver(); }
    const auto = pickMethod(v, S.model), m = S.force && canMset9(v) ? 'mset9' : auto;
    const p = buildPlan({ v, model: S.model, os: S.os, card: S.card, method: m });
    stage([], 'Your method:\n' + METHODS[m].name, `${S.model === 'new' ? 'New' : 'Old'} model, ${v.text}`);
    return `<h2>Your method is ${METHODS[m].name}</h2><p>${NAT ? METHODS[m].why.replace('Needs Python on the computer, but is very reliable.', 'Very reliable. The Python it needs is already included here.') : METHODS[m].why}</p>
    <div class="two">${p.chapters.map(ch => `<div><h3>${ch.name}</h3><ul>${ch.cards.filter(c => !c.end).map(c => `<li>${c.t}</li>`).join('')}</ul></div>`).join('')}</div>
    <p class="box">You can stop at any time. Your progress is saved.</p>
    ${auto !== 'mset9' && canMset9(v) ? `<p><button data-a="force">${S.force ? 'Use ' + METHODS[auto].name + ' after all (recommended)' : 'Use MSET9 instead'}</button></p>` : ''}
    <div class="foot"><button data-a="to" data-v="${NAT ? 'sdart' : 'os'}">Back</button><button class="go" data-a="go">Let's go</button></div>`;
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
const seeOpts = id => SEE[id] && [...SEE[id], ['other', 'Something else', 'Search for the message in Help. If you find nothing, do not force anything and take a photo of the screen so that someone can help you.', 'hilfe']];
const seeBox = c => seeOpts(c.id) ? `<div><h3>What do you see right now?</h3><p class="meta" style="margin:4px 0 12px">The pictures are drawings. It may look slightly different on your console.</p><div class="pick see">${seeOpts(c.id).map(([k, t], i) => `<button data-a="see" data-v="${i}" aria-pressed="false">${screenPic(k)}<b>${esc(t)}</b></button>`).join('')}</div><div id="seen" role="status"></div></div>` : '';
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
const SEEGO = { next: 'Done, next', skip: 'Skip this part', files: 'Go to the step with the files', plan: 'Change method', sd: NAT ? 'Open tools' : 'Check SD card', hilfe: 'Open help' };

/* ---------- Schrittkarte ---------- */
const where = c => c.at === 'pc' ? (S.os === 'android' || S.os === 'ios' ? 'You do this part on the phone or tablet' : 'You do this part on the computer') : 'You do this part on the console';
const pics = a => a?.length ? `<div class="pics">${a.map(f => `<button data-a="pic" data-v="${f}" aria-label="Enlarge image"><img src="img/${f}" alt="Screenshot for this step" loading="lazy"></button>`).join('')}</div>` : '';
function helpList(items) {
  return items.map(h => `<details><summary>${esc(h.q)}</summary><div><ul>${h.a.map(x => `<li>${md(x)}</li>`).join('')}</ul>${h.img ? `<p><img src="img/${h.img}" alt="Slider on the SD card"></p>` : ''}</div></details>`).join('');
}
const helpFor = gs => gs.flatMap(g => HELP.filter(h => h.g.split(' ').includes(g))).filter((h, i, a) => a.indexOf(h) === i);
function card(plan) {
  let i = plan.cards.findIndex(c => c.id === S.i); if (i < 0) { i = 0; S.i = plan.cards[0].id; }
  const c = nativeCard(plan.cards[i]);
  stage(c.press, c.screen || c.t, c.end ? '' : where(c));
  if (c.end) return `<h2>${c.t}</h2><p>Custom firmware is fully set up. These programs are now on your console:</p>
    <dl class="two">${APPS.map(a => `<div><dt>${a[0]}</dt><dd>${a[1]}</dd></div>`).join('')}</dl>
    <p class="box">${md('Keep the backup from `/gm9/backups/` safe. You will find ideas for getting started in the [wiki](https://wiki.hacks.guide/wiki/3DS:Things_to_do). Online play works again through [Pretendo](https://pretendo.network/docs/install/3ds), but not with every game yet.')}</p>
    ${NAT && ROOT.simple ? '<div class="box"><b>There is more.</b> For example, install homebrew, back up saves, view screenshots and send files over Wi-Fi.<div class="row" style="margin-top:12px"><button class="go" data-a="simple" data-v="">Show all features</button></div></div>' : ''}
    <div class="foot"><button data-a="prev">Back</button>${NAT ? '<button data-a="conadd">Set up another console</button>' : '<button data-a="reset">Set up a new console</button>'}<a href="#tasten" style="margin-left:auto">View important buttons</a></div>`;
  const all = c.steps.every((_, k) => S.ticks[c.id + ':' + k]);
  const ch = plan.chapters[c.ch], n = ch.cards.filter(x => !x.end).length;
  return `<div><p class="meta">${ch.name}, step ${ch.cards.findIndex(x => x.id === c.id) + 1} of ${n}</p><h2 tabindex="-1" id="ct">${c.t}</h2></div>
  ${c.warn ? `<p class="box bad"><b>Caution.</b> ${md(c.warn)}</p>` : ''}
  ${nativeBox(c)}
  ${c.dl?.length ? `${NAT && COPY[c.check] ? '<details><summary>Download it yourself instead</summary><div>' : '<div><h3>Download</h3>'}<div class="dl">${c.dl.map(d => { const [t, u, s] = typeof d === 'string' ? DL[d] : d; return `<a href="${esc(u)}">${esc(t)}<span>${md(s)}</span></a>`; }).join('')}</div>${NAT && COPY[c.check] ? '</div></details>' : '</div>'}` : ''}
  <ul class="steps">${c.steps.map((s, k) => { const [t, ...sub] = [].concat(s); return `<li><label for="t${k}"><input type="checkbox" id="t${k}" data-k="${k}"${S.ticks[c.id + ':' + k] ? ' checked' : ''}><div><span>${md(t)}</span>${sub.length ? `<ul>${sub.map(x => `<li>${md(x)}</li>`).join('')}</ul>` : ''}</div></label></li>`; }).join('')}</ul>
  ${c.info ? `<p class="box">${md(c.info)}</p>` : ''}${c.ok ? `<p class="box">${md(c.ok)}</p>` : ''}
  ${c.check ? `<div class="box"><h3>Is everything in place?</h3><p>${NAT ? 'The assistant checks this by itself after copying. You can repeat the check here.' : 'Choose the SD card and the assistant checks the files. The check only runs in your browser.'}</p>${checker(c.check)}</div>` : ''}
  ${pics(c.img)}
  ${c.help ? `<div><h3>Something not working?</h3>${helpList(helpFor(c.help))}</div>` : ''}
  ${seeBox(c)}
  <div class="foot"><button data-a="prev">Back</button><button class="go" data-a="next"${c.must && !all ? ' disabled' : ''}>Done, next</button>${c.must ? `<p id="must"${all ? ' hidden' : ''}>Please check off every item here.</p>` : ''}</div>
  <details><summary>All steps and change console</summary><div>${plan.chapters.map(h => `<p class="meta">${h.name}</p><ul>${h.cards.map(x => `<li><a href="#anleitung" data-a="jump" data-v="${x.id}">${x.t}</a>${S.done[x.id] ? ' (done)' : ''}</li>`).join('')}</ul>`).join('')}
  <div class="row" style="margin-top:12px">${S.flow === 'stock' ? '<button data-a="to" data-v="plan">Change console or method</button>' : ''}<button data-a="reset">Start all over</button></div></div></details>`;
}

/* ---------- SD-Prüfung ---------- */
const checker = key => NAT ? `${view() === 'anleitung' || tool && tool !== 'format' ? '' : drvPick()}<div class="row" style="margin-top:12px"><button class="go" data-a="sd" data-v="${key}">Check SD card</button></div><div id="sdout" role="status"></div>` : `<div class="row" style="margin-top:12px"><button class="go" data-a="sd" data-v="${key}">Choose SD card</button></div><input type="file" id="sdin" webkitdirectory multiple hidden><div id="sdout" role="status"></div>`;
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
  if (!L.length) return [{ ok: false, t: 'There are no files here', s: 'Choose the drive of the SD card itself.' }];
  const n3 = L.filter(x => /^nintendo 3ds\//i.test(x.p));
  const deep = low.find(p => /.+\/nintendo 3ds\//.test(p) && !p.startsWith('nintendo 3ds/'));
  add(n3.length > 0, 'Nintendo 3DS folder', n3.length ? '' : deep ? 'You chose a parent folder. Choose the SD card itself.' : 'Not found. Did you really choose the top level of the SD card? A new card must have been in the console once while it was turned on.');
  for (const [want, src, label, min] of C.files) {
    const re = want instanceof RegExp, name = label || want;
    const k = re ? L.findIndex(x => want.test(x.p)) : low.indexOf(want.toLowerCase());
    if (k >= 0) {
      const size = L[k].f.size;
      if (!size || (min && size < min)) add(false, name, 'The file is empty or incomplete. Download it again.');
      else add(true, name);
      continue;
    }
    const base = re ? null : want.split('/').pop().toLowerCase();
    const dbl = !re && low.findIndex(p => p.startsWith(want.toLowerCase() + '.') && !low.includes(want.toLowerCase()) && !/\.sha$/.test(p));
    const els = re ? L.findIndex(x => /soundhax[^/]*\.m4a$/i.test(x.p) && want.test(x.p.split('/').pop())) : low.findIndex(p => p.split('/').pop() === base);
    if (!re && dbl >= 0) add(false, name, `Currently named “${L[dbl].p}”. Remove the extra extension.`);
    else if (els >= 0) add(false, name, `Is in “${L[els].p}”, but belongs in “/${re ? '' : want}“.`);
    else add(false, name, `Missing. Source: ${src}.`);
  }
  if (D) {
    add(D.fs === 'FAT32', 'File system', D.fs === 'FAT32' ? 'FAT32' : `The card has ${D.fs || 'no recognizable format'}, the 3DS needs FAT32. Back it up first and then format it again.`);
    add(D.free >= 1.5e9, 'Free space', gb(D.free) + ' free' + (D.free >= 1.5e9 ? '' : '. You need 1.5 GB for the backup at the end.'));
  }
  const at = p => L[low.indexOf(p)]?.f;
  const firm = at('boot9strap/boot9strap.firm'), sha = at('boot9strap/boot9strap.firm.sha');
  if (firm && sha && C.files.includes(B9[0]) && (NAT || crypto.subtle)) {
    try {
      const native = D ? await api('b9s?d=' + D.letter) : null;
      const a = D ? [] : new Uint8Array(await crypto.subtle.digest('SHA-256', await firm.arrayBuffer())), b = D ? [] : new Uint8Array(await sha.arrayBuffer());
      const ok = D ? native : b.length === 32 && a.every((x, i) => x === b[i]);
      add(ok, 'Checksum of boot9strap', ok ? 'The file is undamaged.' : 'Does not match. Download boot9strap again and replace both files.');
    } catch { add(false, 'Checksum of boot9strap', 'The file could not be read. Insert the card again.'); }
  }
  const id0 = new Map();
  for (const x of n3) { const s = x.p.split('/'); if (/^[0-9a-f]{32}$/i.test(s[1]) && s.length > 3) { if (!id0.has(s[1])) id0.set(s[1], new Set()); id0.get(s[1]).add(s[2]); } }
  const id1 = [...id0.values()].flatMap(s => [...s]);
  const hacked = id1.filter(n => /_user-id1$/i.test(n) || (!/^[0-9a-f]{32}$/i.test(n) && /[^\x20-\x7e]/.test(n)));
  if (C.ids && n3.length) {
    add(id0.size === 1, 'Exactly one profile (ID0)', id0.size === 1 ? '' : `Found: ${id0.size}. See Help for “Error 04”.`);
    const plain = id1.filter(n => /^[0-9a-f]{32}(_user-id1)?$/i.test(n)).length;
    if (id0.size === 1) add(plain === 1, 'Exactly one data folder (ID1)', plain === 1 ? '' : `Found: ${plain}. See Help for “Error 05”.`);
  }
  if (C.clean && n3.length) add(!hacked.length, 'MSET9 is removed', hacked.length ? 'MSET9 is still active. Do the step “Remove MSET9”.' : '');
  return out;
}
function showCheck(r) {
  const bad = r.filter(x => !x.ok).length;
  $('sdout').innerHTML = `<h3 style="margin:18px 0 8px">${bad ? (bad === 1 ? 'One item is not right yet' : bad + ' items are not right yet') : 'Everything is in place'}</h3><ul class="chk">${[...r].sort((a, b) => a.ok - b.ok).map(x => `<li class="${x.ok ? '' : 'n'}"><b>${x.ok ? 'OK' : 'Check'}</b><div>${esc(x.t)}${x.s ? `<small>${esc(x.s)}</small>` : ''}</div></li>`).join('')}</ul>`;
}

/* ---------- Weitere Ansichten ---------- */
let sdKey = null, hq = '';
const VIEWS = {
  'sd-check'() {
    const c = ctx(); sdKey = sdKey || (c && CHECKS[c.method] ? c.method : 'mset9');
    return `<h2>Check SD card</h2><p>The assistant checks whether all files for your step are there and in the right place.${NAT ? '' : ' The browser may talk about “uploading”. The files stay on your computer anyway.'}</p>
    <h3>What for?</h3><div class="row">${Object.entries(CHECKS).map(([k, v]) => `<button data-a="sdkey" data-v="${k}" class="opt" aria-pressed="${k === sdKey}">${v.name}</button>`).join('')}</div>
    <div class="box">${NAT ? '' : '<p>Choose the drive of the SD card itself, not a folder on it.</p>'}${checker(sdKey)}</div>${NAT ? `<h3>Tools</h3><div class="row">${Object.entries(TOOLS).map(([k, t]) => `<button data-a="tool" data-v="${k}" class="opt" aria-pressed="${k === tool}">${t[0]}</button>`).join('')}</div>${tool ? TOOLS[tool][1]() : ''}` : ''}`;
  },
  hilfe() {
    return `<h2>Which message do you see?</h2><input type="search" id="hs" aria-label="Search error message" placeholder="Message or error code, e.g. 032-0420" value="${esc(hq)}"><div id="hl">${helpHits()}</div>
    <p class="box">${md('Not listed? The [official troubleshooting page](' + G + 'troubleshooting) has more detail. On [Discord at Nintendo Homebrew](' + DISCORD + ') people help you personally.')}</p>
    <p class="meta">Menu names may differ slightly on your console. If in doubt, go by the position in the pictures.</p>${NAT ? updList() + newsList() + '<details id="lic"><summary>Included programs and licenses</summary><div><pre id="lict" style="white-space:pre-wrap;font-size:13px">Loading …</pre></div></details>' : ''}`;
  },
  wlan() { return `<h2>Wi-Fi</h2><p>Exchange files directly with your 3DS. The SD card stays in the console.</p>${wl ? wlView() : wlForm()}`; },
  pflege() {
    return `<h2>Care</h2><div class="row">${Object.entries(PF).map(([k, t]) => `<button data-a="pf" data-v="${k}" class="opt" aria-pressed="${k === pf}">${t[0]}</button>`).join('')}</div>${PF[pf][1]()}`;
  },
  aussehen() {
    const opt = (k, v, n) => `<button data-a="look" data-k="${k}" data-v="${v}" class="opt" aria-pressed="${look[k] === v}">${n}</button>`;
    const sw = (k, v, c, n) => `<button data-a="look" data-k="${k}" data-v="${v}" class="opt sw" aria-pressed="${look[k] === v}"><i style="background:${c}"></i>${n}</button>`;
    const own = (k, f) => `<label class="opt sw" data-on="${look[k] === 'own'}"><input type="color" data-look="${k}" data-f="${f}" value="${look[f]}"><span>Custom color</span></label>`;
    const match = shell({ ...look, d: 'passend' }).top;
    return `<h2>Appearance</h2><div class="lk"><div class="art"><div class="con" id="lprev">${drawConsole(S.model, ['L', 'A'], 'Preview')}</div></div><div class="lo">
      <div><h3>Interface color</h3><div class="row">${Object.entries(COL).map(([v, [c, n]]) => sw('c', v, c, n)).join('')}${own('c', 'own')}</div></div>
      <div><h3>Color of the drawn console</h3><div class="row">${Object.entries(DEV).map(([v, [c, n]]) => sw('d', v, c || match, n)).join('')}${own('d', 'down')}</div></div>
      <div><h3>Brightness</h3><div class="row">${opt('m', 'auto', 'Same as Windows or browser')}${opt('m', 'light', 'Light')}${opt('m', 'dark', 'Dark')}</div></div>
      <div><h3>Contrast</h3><div class="row">${opt('k', 'soft', 'Soft')}${opt('k', 'normal', 'Normal')}${opt('k', 'high', 'High')}</div></div>
      <p class="meta">Text stays readable with every color. The assistant adjusts brightness and text color for that. Buttons you need to press always light up in a color that stands out from the console.</p>
      ${NAT ? `<div><h3>Menu</h3><div class="row"><button data-a="simple" data-v="1" class="opt" aria-pressed="${!!ROOT.simple}">Simple</button><button data-a="simple" data-v="" class="opt" aria-pressed="${!ROOT.simple}">All features</button></div><p class="meta" style="margin-top:8px">Simple only shows what you need for modding.</p></div>` : ''}
      <div class="row"><button data-a="look0">Reset everything</button></div></div></div>`;
  },
  tasten() {
    return `<h2>Buttons you should know</h2><div class="keys">${KEYS.map(k => `<div><div class="art"><div class="con">${drawConsole(S.model, k.k, k.t)}</div></div><h3>${k.t}</h3><p>${md(k.d)}</p></div>`).join('')}</div>`;
  },
};
function helpHits() {
  const w = hq.toLowerCase().split(/\s+/).filter(Boolean);
  const hit = HELP.filter(h => { const t = (h.q + ' ' + h.a.join(' ') + ' ' + h.g).toLowerCase(); return w.every(x => t.includes(x)); });
  if (!hit.length) return '<p>There is no entry for this. Try just one word or the number.</p>';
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
    if (S.fix && $('nfix')) $('nfix').innerHTML = '<p style="margin-top:12px">The profile repair is not finished yet. <button class="go" data-a="fix">Continue</button></p>';
  }
  if (top) { scrollTo(0, 0); $('ct')?.focus({ preventScroll: true }); }
}
function track() {
  $('track').hidden = !plan; if (!plan) return;
  const cur = plan.cards.find(c => c.id === S.i)?.ch;
  $('track').innerHTML = plan.chapters.map((h, k) => { const a = h.cards.filter(x => !x.end), d = a.filter(x => S.done[x.id]).length; return `<button data-a="jump" data-v="${h.cards[0].id}"${k === cur ? ' aria-current="step"' : ''}><i><b style="width:${d / a.length * 100}%"></b></i>${h.name}, ${d} of ${a.length}</button>`; }).join('');
}
const bigPic = u => { $('dimg').src = u; $('dimg').alt = 'Screenshot, enlarged'; $('dlg').showModal(); };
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
  reset: (_, b) => { if (b.dataset.sure) { S = { ...blank(), log: S.log, look: S.look }; sdKey = null; to('cfw'); } else { b.dataset.sure = 1; b.textContent = 'Really? Your progress will be deleted.'; b.classList.add('go'); } },
  see: (v, b) => {
    const [, t, a, go] = seeOpts(S.i)[v]; note('Seen: ' + t);
    document.querySelectorAll('[data-a=see]').forEach(x => x.setAttribute('aria-pressed', x === b));
    const text = a.help ? `<ul style="margin:0;padding-left:20px">${HELP.find(h => h.q === a.help).a.map(x => `<li>${md(x)}</li>`).join('')}</ul>` : `<p>${md(a)}</p>`;
    $('seen').innerHTML = `<div class="box" style="margin-top:12px"><h3>${esc(t)}</h3>${text}${go ? `<p style="margin-top:12px"><button class="go" data-a="seego" data-v="${go}">${SEEGO[go] || 'Go to the matching step'}</button></p>` : ''}</div>`;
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
    if (!D) return say('sdout', false, drv.length ? 'Choose the SD card first.' : 'No SD card found. Insert it and click Refresh.');
    $('sdout').innerHTML = '<p style="margin-top:12px">Reading card …</p>';
    try { const r = await checkSD((await api('list?d=' + sel)).map(e => ({ webkitRelativePath: e.p, size: e.s })), v, D); if ($('sdout')) showCheck(r); } catch (e) { say('sdout', false, e.message); }
  },
  drives: loadDrives,
  fmtload: () => { $('fout').innerHTML = ''; return loadFmt(); },
  fmt: async (_, b) => {
    const d = fc.find(x => x.letter === fsel), typed = $('ftyp').value; if (!d) return;
    b.disabled = $('ftyp').disabled = $('fdrv').disabled = true;
    $('fout').innerHTML = '<p style="margin-top:12px">Windows now asks for your permission. After that it usually takes less than a minute. Do not pull out the card …</p>';
    let ok = false, t = d.clean ? 'Done. The card is now empty, partitioned correctly and formatted as FAT32.' : `Done. ${d.letter}: is now empty and formatted as FAT32.`;
    try { await api('fmt', { D: d.letter, Sig: d.sig, Typed: typed }); ok = true; } catch (e) { t = e.message; }
    if ($('fdrv')) $('fdrv').disabled = false;
    await loadFmt(); await loadDrives(); say('fout', ok, t);
  },
  copy: (set, b) => work(b, async () => {
    const D = await pickCard();
    if (!D.is3ds && b.dataset.force !== D.letter) { b.dataset.force = D.letter; b.dataset.t ||= b.textContent; b.textContent = `Copy to ${D.letter}: anyway`; throw new Error(`On ${D.letter}: the “Nintendo 3DS” folder is missing. Is this really the card from your console? A new card must have been in the console once while it was turned on.`); }
    const c = ctx(), extra = set === 'soundhax' ? soundhaxFile(c.v, c.model).split('/').pop() : set === 'skater' ? skaterFile(c.v).split('/').pop() : '';
    busyMsg('Copying files. Do not pull out the card …');
    const n = await api('copy', { D: D.letter, Set: set, Extra: extra, Force: !D.is3ds });
    delete b.dataset.force; if (b.dataset.t) b.textContent = b.dataset.t;
    const t = `Done. ${n === 1 ? 'One file has' : n + ' files have'} arrived and been verified.`;
    if (set === 'combo') return ejectNow(D, t);
    drv = await api('drives'); await wrapUp(drv.find(d => d.letter === D.letter) || D, t);
  }),
  mset9: (act, b) => work(b, async () => {
    const D = await pickCard(), c = ctx();
    busyMsg('MSET9 is working in the background. This takes a few seconds …');
    const m = await api('mset9', { D: D.letter, Act: act, Num: mset9Number(c.v, c.model) });
    await wrapUp(D, m);
  }),
  job: (kind, b) => work(b, async () => {
    const D = await pickCard(), dir = kind === 'restore' ? $('bak').value : $('dst')?.value;
    if (!dir && kind !== 'test') throw new Error(kind === 'restore' ? 'There is no backup yet. Back up the old card first.' : 'There is no drive for the backup.');
    const j = await runJob(kind, D, dir);
    if (kind === 'backup' && D.fs !== 'FAT32') { await loadPicks(); say('nout', false, `${j.msg} But the card has ${D.fs || 'an unknown format'}, the 3DS needs FAT32. Open “SD card” above, format it there and then copy the backup back.`); }
    else if (view() === 'pflege' && pf === 'umzug') await ejectNow(D, j.msg + ' Then click “Next” below.');
    else await wrapUp(D, j.msg);
    if (j.dir && $('nout')) { const p = document.createElement('p'); p.className = 'meta'; p.textContent = j.dir + ' '; const o = document.createElement('button'); o.textContent = 'Open folder'; o.onclick = () => api('show', { Dir: j.dir }); p.append(o); $('nout').append(p); }
    loadPicks();
  }),
  fix: (_, b) => work(b, async () => { await pickCard(); $('nout').innerHTML = ''; await showFix(); }),
  fixdo: (act, b) => work(b, async () => {
    const D = await pickCard(), Keep = $('keep')?.value || '';
    const m = await api('ids', { D: D.letter, Act: act, Keep });
    $('nfix').innerHTML = '';
    if (act === 'id0-start') { S.fix = 1; await ejectNow(D, m + ' Now put the card into the console, turn it on, wait for the HOME Menu and leave it on for a minute. Then put it back into the computer.'); $('nfix').innerHTML = '<p style="margin-top:12px"><button class="go" data-a="fix">Card is back, continue</button></p>'; return; }
    delete S.fix; save(); say('nout', true, m + (act === 'id0-finish' ? ' Now continue with the step where the error appeared.' : ''));
  }),
  locale: () => api('locale', {}).catch(() => {}),
  report: async (_, b) => {
    b.disabled = true;
    const c = ctx(), text = [`Model: ${S.model || '-'}`, `Version: ${S.ver || '-'}`, `SD card: ${S.card || '-'}`, `Method: ${c?.method || S.flow || '-'}`, `Step: ${S.s === 'go' ? S.i : S.s}`, `Done: ${Object.keys(S.done).join(', ') || '-'}`, '', 'Messages', ...(S.log || ['-'])].join('\n');
    const p = document.createElement('p'); p.className = 'meta'; p.setAttribute('role', 'status');
    try { p.innerHTML = `Saved: ${esc(await api('report', { Text: text }))}<br>Need help? <a href="${esc(issueUrl(c))}">Report the problem on GitHub</a> and attach the file. Anyone can read it there, so have a quick look at it first.`; } catch (e) { p.textContent = e.message; }
    b.closest('p, .row').after(p); b.disabled = false;
  },
  more: () => ACT.simple(ROOT.simple ? '' : '1'),
  updoff: () => { updOff = true; render(); },
  updcheck: async (_, b) => { b.disabled = true; $('umsg').textContent = 'Searching …'; updOff = false; await checkUpdates(); render(); },
  updreset: async key => { try { await api('update', { Key: key, Reset: true }); } catch {} await checkUpdates(); render(); },
  upd: async (_, b) => {
    b.disabled = true; const done = [];
    try {
      for (const c of comps.filter(x => x.new)) { $('uout').innerHTML = `<p style="margin-top:12px">${esc(c.name)} loading …</p>`; await api('update', { Key: c.key }); done.push(c.name); }
      await checkUpdates(); updMsg = 'Updated: ' + done.join(', '); note(updMsg); render();
    } catch (e) { await checkUpdates(); b.disabled = false; say('uout', false, e.message); }
  },
  eject: (_, b) => work(b, async () => ejectNow(await pickCard(), '')),
  tool: v => { tool = tool === v ? '' : v; render(); },
  sdkey: v => { sdKey = v; render(); },
  pf: v => { pf = v; render(); },
  care: (_, b) => work(b, async () => {
    const D = await pickCard(); $('cout').innerHTML = ''; busyMsg('Reading card …');
    const c = await api('care', { D: D.letter }); $('nout').innerHTML = ''; $('cout').innerHTML = careList(c); await loadPicks();
  }),
  tidy: (_, b) => work(b, async () => { const D = await pickCard(); say('nout', true, await api('tidy', { D: D.letter })); b.closest('li').remove(); }),
  apps: (_, b) => work(b, async () => {
    const Keys = [...document.querySelectorAll('[data-app]:checked')].map(x => x.dataset.app); if (!Keys.length) throw new Error('Select at least one program first.');
    const D = await pickCard(); busyMsg('Downloading and copying programs. Do not pull out the card …');
    const m = await api('apps', { D: D.letter, Keys }); await loadPflege(); say('nout', true, m);
  }),
  bak: (v, b) => work(b, async () => {
    const [kind, i] = v.split(':'), D = kind === 'verify' ? null : await pickCard();
    $('nout').scrollIntoView({ block: 'center' }); say('nout', true, (await runJob(kind, D, baks[i].dir)).msg);
  }),
  bakopen: i => api('show', { Dir: baks[i].dir }).catch(e => say('nout', false, e.message)),
  bakdrop: (i, b) => { if (sure(b, 'Really move to the Recycle Bin?')) return work(b, async () => { await api('backup', { Dir: baks[i].dir, Act: 'drop' }); await loadPflege(); say('nout', true, 'The backup is now in the Recycle Bin.'); }); },
  mv: v => { S.mv = +v; save(); render(true); },
  conuse: id => { save(); useCon(id); save(); render(); },
  conadd: () => { save(); const id = 'k' + Date.now().toString(36); ROOT.items.push({ id, name: `Console ${ROOT.items.length + 1}`, state: blank() }); useCon(id); save(); if (view() === 'pflege') render(); else { location.hash = '#anleitung'; render(true); } },
  condrop: (id, b) => { if (!sure(b, 'Really? Its progress will be deleted.')) return; const was = ROOT.cur; ROOT.items = ROOT.items.filter(x => x.id !== id); useCon(was === id ? ROOT.items[0].id : was); save(); render(); },
  wgo: v => wlRun(async () => { await wlLoad(v); }),
  wfind: () => wlRun(async () => {
    busyMsg('Looking for your 3DS on the Wi-Fi …');
    const l = await api('ftp/find', { Addr: ROOT.ftp || '' });
    if (!l.length) throw new Error(NOFTP);
    if (l.length === 1) return void await wlOpen(l[0]);
    many = l;
  }).then(() => { if (many && $('wfound')) $('wfound').innerHTML = `<p style="margin-top:12px">Several devices found. Which address does your 3DS show?</p><div class="row" style="margin-top:8px">${many.map(a => b2('wto', a, esc(a))).join('')}</div>`; many = null; }),
  wto: a => wlConnect(a),
  appold: () => { for (const a of apps) if (a.old && $('a-' + a.key)) $('a-' + a.key).checked = true; $('applist').parentElement.querySelector('[data-a=apps]').scrollIntoView({ block: 'center' }); },
  totool: v => { tool = v; location.hash = '#sd-check'; },
  rescue: (act, b) => work(b, async () => { const D = await pickCard(), m = await api('rescue', { D: D.letter, Keys: [act] }); if ($('aside')) $('aside').innerHTML = ''; try { await ejectNow(D, m); } finally { await loadAside(); } }),
  pretendo: (_, b) => work(b, async () => {
    const D = await pickCard(); busyMsg('Nimbus is being downloaded and copied. Do not remove the card …');
    await ejectNow(D, await api('pretendo/set', { D: D.letter }));
  }),
  saveget: (_, b) => work(b, async () => {
    const Dir = $('dst').value; if (!Dir) throw new Error('There is no drive for the backup.');
    const D = await pickSrc(); busyMsg('Looking for saves …');
    await api('saves/get', { D, Dir, Owner: ROOT.cur }); const j = await watchJob(dataWarn(D));
    await loadPflege(); say('nout', true, j.msg); folderBtn(j.dir);
  }),
  saveput: (i, b) => work(b, async () => { const D = await pickSrc(); await api('saves/put', { D, Dir: baks[i].dir }); say('nout', true, (await watchJob(dataWarn(D))).msg); }),
  shotload: (_, b) => work(b, async () => {
    const D = await pickSrc(); busyMsg('Looking for pictures …');
    shots = await api('shots', { D }); shots.D = D; shotN = 12; shotPick.clear(); $('nout').innerHTML = ''; drawShots(D);
  }),
  shotmore: () => { shotN += 24; drawShots(shots.D); },
  shotbig: i => { if (shots[i].img) bigPic(shots[i].img); },
  shotsave: (v, b) => work(b, async () => {
    const D = shots.D; if (D === 'wlan') await pickSrc();
    await api('shots/save', { D, Names: v === 'all' ? [] : [...shotPick], Split: split }); say('nout', true, (await watchJob(dataWarn(D))).msg); folderBtn();
  }),
  dload: (_, b) => work(b, async () => { const D = await pickSrc(); busyMsg('Looking for themes …'); await loadDesigns(D); $('nout').innerHTML = ''; }),
  dpick: () => { $('dfile').value = ''; $('dfile').click(); },
  dbig: i => bigPic(designs[i].img),
  ddel: (i, b) => { if (sure(b, 'Really delete?')) work(b, async () => { const d = designs[i], D = designs.D; await api('design/del', { D, P: d.p }); designs.splice(i, 1); drawDesigns(D); say('nout', true, `“${d.name}” has been deleted.`); }); },
  woff: async () => { await api('ftp/connect', {}).catch(() => {}); wl = null; wlDraw(); },
  wpick: v => { $(v).value = ''; $(v).click(); },
  wover: v => { const w = wq; wq = null; if (v === 'no' || !w) return wlDraw(); wlRun(() => wlSend(v === 'all' ? w.l : w.l.filter(x => !w.twice.has(x.rel)))); },
  wmk: () => { $('nout').innerHTML = '<form id="wm" class="row" style="margin-top:12px"><input type="text" id="wmn" maxlength="100" placeholder="Folder name" aria-label="Folder name" style="max-width:320px"><button class="go">Create</button></form>'; $('wmn').focus(); },
  wdel: (_, b) => { const n = [...wl.pick]; if (!sure(b, n.length === 1 ? `Really delete “${n[0]}”? This cannot be undone.` : `Delete ${n.length} items? This cannot be undone.`)) return; wlRun(async () => { busyMsg('Deleting …'); try { return await api('ftp/remove', { Dir: wl.dir, Names: n }); } finally { await wlLoad(wl.dir).catch(() => {}); } }); },
  wget: () => wlRun(async () => {
    await api('ftp/get', { Dir: wl.dir, Names: [...wl.pick] }); busyMsg('Reading files …'); const eta = pace();
    for (;;) {
      await new Promise(r => setTimeout(r, 300)); const j = await api('job');
      if (!j.run) { if (j.err) throw new Error(j.err); wl.pick.clear(); api('ftp/show', {}).catch(() => {}); return j.msg; }
      if (!j.total) continue;
      if (!$('jbar')) { wlBar(); $('jstop').onclick = () => { $('jstop').disabled = true; api('stop', {}); }; }
      $('jbar').value = Math.min(99, j.done / j.total * 100); $('jtxt').innerHTML = `${wsize(j.done)} of ${wsize(j.total)}: ${esc(j.file)}${eta(j.done, j.total)}`;
    }
  }),
  look: (v, b) => { const k = b.dataset.k; setLook({ [k]: v }); save(); render(); document.querySelector(`[data-a=look][data-k="${k}"][data-v="${v}"]`)?.focus({ preventScroll: true }); },
  simple: v => { ROOT.simple = !!v; save(); simpleUI(); render(); },
  newsok: () => { ROOT.seen = NAT.version; save(); render(); },
  look0: () => { useLook(); if (NAT) delete ROOT.look; else delete S.look; save(); render(); },
  lang: async v => { save(); await chain; await api('lang', { Lang: v }); location.reload(); },
  selfupd: async (_, b) => { b.disabled = true; $('uout').innerHTML = '<p style="margin-top:12px">Downloading the new version. The assistant then restarts …</p>'; try { await api('self', {}); } catch (e) { b.disabled = false; say('uout', false, e.message); } },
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
    $('sdout').innerHTML = '<p style="margin-top:12px">Checking files …</p>';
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
  if (e.target.id === 'ver') { S.ver = e.target.value; stage([], S.ver ? 'Ver. ' + S.ver.replace(/^\s*ver\.?\s*/i, '') : 'Ver. ?', 'At the bottom right of the top screen'); $('verr').textContent = ''; }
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
document.addEventListener('drop', async e => { if (!NAT) return; e.preventDefault(); $('wdrop')?.classList.remove('over'); if (!e.target.closest?.('#wdrop') || working) return; try { wlUp(await dropped(e.dataTransfer.items)); } catch { say('nout', false, 'The file could not be read or the transfer was interrupted.'); } });
$('dx').addEventListener('click', () => $('dlg').close());
$('dlg').addEventListener('click', e => { if (e.target === $('dlg')) $('dlg').close(); });
document.addEventListener('toggle', e => { if (e.target.id === 'lic' && e.target.open) fetch('LIZENZEN.txt').then(r => r.text()).then(t => { $('lict').textContent = t; }); }, true);
addEventListener('hashchange', () => render(true));
if (NAT) document.querySelector('h1').insertAdjacentHTML('beforeend', ' <small id="cname"></small>');
render();
sync();
if (NAT) { // eingesteckte Karten erscheinen von selbst
  document.querySelector('nav a[href="#sd-check"]').textContent = 'SD card';
  document.querySelector('nav a[href="#hilfe"]').insertAdjacentHTML('beforebegin', '<a href="#pflege">Care</a><a href="#wlan">Wi-Fi</a>');
  document.querySelector('nav').insertAdjacentHTML('beforeend', `<button data-a="more" id="more" class="lang"></button><button data-a="lang" data-v="${NAT.lang === 'en' ? 'de' : 'en'}" class="lang">${NAT.lang === 'en' ? 'Deutsch' : 'English'}</button>`);
  simpleUI();
  if (NAT.own) document.querySelector('header').insertAdjacentHTML('afterend', `<p class="box bad" style="margin:0;border-radius:0"><b>The assistant is running from ${esc(NAT.own)}:, a card or a USB stick.</b> So it does not offer this drive. Copy the whole folder to the hard drive and start it there.</p>`);
  checkUpdates().then(() => { if (!working && (comps.some(c => c.new) || self?.new || view() === 'hilfe')) render(); });
  setInterval(() => { if (!working && ($('drv') || $('src')) && ![$('drv'), $('src')].includes(document.activeElement) && !document.hidden) loadDrives(); }, 3000);
}
}
