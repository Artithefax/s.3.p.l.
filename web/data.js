/* Inhalt des Assistenten. Deutsche Bearbeitung der Anleitung von 3ds.hacks.guide
   (Copyright (C) 2024 Nintendo Homebrew, MIT-Lizenz).
   Schreibweise in Texten: **fett**, `Dateiname`, [Text](https://...), {A} = Taste.
   Ein Schritt ist ein Text oder [Text, Hinweis, Hinweis ...]. */
const G = 'https://3ds.hacks.guide/';
const DISCORD = 'https://discord.gg/MWxPgEp';

const DL = {
  luma: ['Luma3DS', 'https://github.com/LumaTeam/Luma3DS/releases/latest', 'Die Datei `Luma3DSv….zip` nehmen, nicht „Source code“'],
  b9s: ['boot9strap 1.4', 'https://github.com/SciresM/boot9strap/releases/download/1.4/boot9strap-1.4.zip', 'Lädt sofort als `.zip`'],
  sb9: ['SafeB9SInstaller', 'https://github.com/d0k3/SafeB9SInstaller/releases/download/v0.0.7/SafeB9SInstaller-20170605-122940.zip', 'Lädt sofort als `.zip`'],
  otherapp: ['universal-otherapp', 'https://github.com/TuxSH/universal-otherapp/releases/latest', 'Die Datei `otherapp.bin` nehmen'],
  mset9: ['MSET9', 'https://github.com/hacks-guide/MSET9/releases/latest', 'Die MSET9-`.zip` nehmen, nicht „Source code“'],
  python: ['Python 3', 'https://www.python.org/downloads/', 'Von python.org, **nicht** aus dem Microsoft Store'],
  helper: ['x_finalize_helper.firm', 'https://github.com/hacks-guide/finalize/releases/latest/download/x_finalize_helper.firm', 'Lädt sofort'],
  romfs: ['finalize.romfs', 'https://github.com/hacks-guide/finalize/releases/latest/download/finalize.romfs', 'Lädt sofort, etwa 17 MB'],
  gui: ['guiformat', 'https://nintendohomebrew.com/guiformat', 'Formatiert auch Karten ab 64 GB als FAT32'],
};

const METHODS = {
  soundhax: { name: 'Soundhax', page: 'installing-boot9strap-(soundhax)', why: 'Für alle Modelle bis Version 11.3. Eine präparierte Musikdatei startet den Installer.' },
  ssloth: { name: 'SSLoth-Browser', page: 'installing-boot9strap-(ssloth-browser)', why: 'Für 11.4 bis 11.13 (Europa, USA, Korea). Der Internetbrowser startet den Installer.' },
  safecerthax: { name: 'safecerthax', page: 'installing-boot9strap-(safecerthax)', why: 'Für Old-Modelle bis 11.14. Der Safe Mode der Konsole startet den Installer.' },
  skater: { name: 'super-skaterhax', page: 'installing-boot9strap-(super-skaterhax)', why: 'Für New-Modelle ab 11.15 (Europa, USA, Korea). Läuft über den Browser, klappt aber nicht immer beim ersten Versuch.' },
  mset9: { name: 'MSET9', page: 'installing-boot9strap-(mset9)', why: 'Für alle Modelle ab 11.4. Braucht Python am Computer, ist dafür sehr zuverlässig.' },
};

/* Gleiche Regeln und gleiche Reihenfolge wie die Auswahl auf 3ds.hacks.guide */
const MAX_MINOR = { 1: 1, 2: 2, 3: 1, 4: 5, 5: 1, 6: 4, 7: 2, 8: 1, 9: 9, 10: 7, 11: 17 };
const SSL_UE = { 4: 37, 5: 38, 6: 39, 7: 40, 8: 41, 9: 42, 10: 43, 11: 43, 12: 44, 13: 45 };
const SSL_K = { 9: 36, 10: 37, 12: 38, 13: 39 };
const SSL_K_NEW = { 4: 33, 5: 34, 6: 35, 7: 35, 8: 35, ...SSL_K };

function parseVersion(text, model) {
  const m = /^\s*(ver|sys|emu)?\.?\s*(\d{1,2})\.(\d{1,2})\.(\d)\s*-\s*(\d{1,2})\s*([EUJKCT])\s*$/i.exec(text || '');
  if (!m) return { err: 'Bitte alles eintippen, was hinter „Ver.“ steht, zum Beispiel 11.17.0-50E.' };
  const v = { prefix: (m[1] || 'ver').toLowerCase(), major: +m[2], minor: +m[3], nver: +m[5], region: m[6].toUpperCase() };
  v.text = `${v.major}.${v.minor}.${m[4]}-${v.nver}${v.region}`;
  if (v.prefix !== 'ver') return { ...v, cfw: true };
  if (!(v.major in MAX_MINOR) || v.minor > MAX_MINOR[v.major]) return { err: 'Diese Systemversion gibt es nicht. Schau bitte noch einmal nach.' };
  if (model === 'new' && 'CT'.includes(v.region)) return { err: 'New-Modelle gibt es nicht mit Region C oder T. Prüfe Modell und Buchstaben.' };
  if (v.major === 11 && v.minor === 17 && 'KCT'.includes(v.region)) return { err: '11.17 gibt es für diese Region nicht. Prüfe Version und Buchstaben.' };
  return v;
}
function pickMethod(v, model) {
  const { major: a, minor: b, nver: n, region: r } = v;
  if (a <= 10 || b <= 3) return 'soundhax';
  if ('UE'.includes(r) && SSL_UE[b] === n) return 'ssloth';
  if (r === 'K' && (model === 'new' ? SSL_K_NEW : SSL_K)[b] === n) return 'ssloth';
  if (model === 'old' && b <= 14) return 'safecerthax';
  if (model === 'new' && 'UEK'.includes(r) && b >= 15) return 'skater';
  return 'mset9';
}
const canMset9 = v => v && v.major === 11 && v.minor >= 4;
const REGION = { E: 'eur', U: 'usa', J: 'jpn', K: 'kor', C: 'cnh', T: 'twn' };
function soundhaxFile(v, model) {
  const base = 'https://github.com/nedwill/soundhax/raw/master/soundhax-' + REGION[v.region];
  if (model === 'new') return base + '-n3ds.m4a';
  if (v.major <= 2 && 'KCT'.includes(v.region)) return 'http://soundhax.com';
  const s = v.major === 1 || (v.major === 2 && v.minor === 1 && v.nver < 4) ? 'pre2.1'
    : v.major === 2 ? 'v2.1and2.2' : v.major <= 4 ? 'v3.xand4.x' : 'post5.0';
  return `${base}-o3ds-${s}.m4a`;
}
function skaterFile(v) {
  const s = v.region === 'U' ? (v.minor === 17 ? 'v11.17' : 'pre17') : v.region === 'K' ? 'pre17' : 'all';
  return `https://hacksguidewiki.sfo3.digitaloceanspaces.com/hacksguidewiki/Super-skaterhax-${REGION[v.region]}-${s}.zip`;
}
const mset9Number = (v, model) => (v.minor >= 8 ? 1 : 3) + (model === 'new' ? 1 : 0);

/* ---------- Bausteine ---------- */
const NATIVE_APP = typeof window !== 'undefined' && !!window.NATIVE; // läuft als Windows-Programm
const TO_PC = 'Stecke die SD-Karte in den Computer.';
const TO_3DS = ['Wirf die SD-Karte am Computer sicher aus und stecke sie wieder in die Konsole.', 'Windows: Rechtsklick auf das Laufwerk, dann „Auswerfen“.'];
const OFF = 'Schalte die Konsole aus.';
const INSTALL = (help, extra = []) => ({
  id: 'b9s', t: 'boot9strap installieren', at: '3ds', screen: 'SafeB9SInstaller', help,
  steps: [
    ['Gib die Tastenfolge ein, die auf dem oberen Bildschirm steht.', 'Sie startet die Installation. Schalte die Konsole jetzt nicht aus.', ...extra],
    'Warte, bis die Installation fertig ist, und drücke dann {A}. Die Konsole startet neu.',
  ],
  info: 'Unten steht etwas in **roter Schrift** und es wird keine Tastenfolge verlangt? Dann nichts erzwingen, sondern unter „Hilfe“ die passende Meldung suchen.',
});
const LUMA = {
  id: 'luma', t: 'Luma3DS einrichten', at: '3ds', press: ['start'], screen: 'Luma3DS configuration',
  steps: [
    ['Die Konsole zeigt jetzt das Luma3DS-Einstellungsmenü. **Lass alles, wie es ist.**', 'Weiße Benachrichtigungs-LED und die Konsole geht wieder aus? Dann fehlt `boot.firm` aus der Luma3DS-`.zip` direkt auf der SD-Karte.'],
    'Drücke {Start}. Die Konsole speichert und startet neu.',
  ],
  ok: 'Ab jetzt läuft deine Konsole mit Custom Firmware. Das HOME-Menü sieht trotzdem aus wie immer.',
};
const B9FILES = [
  'Lege auf der SD-Karte einen Ordner namens `boot9strap` an.',
  'Kopiere `boot9strap.firm` und `boot9strap.firm.sha` aus der boot9strap-`.zip` in diesen Ordner.',
  'Kopiere `SafeB9SInstaller.bin` aus der SafeB9SInstaller-`.zip` direkt auf die SD-Karte.',
];
const PROXY_PATH = 'Gehe zu **Interneteinstellungen** › **Verbindungseinstellungen**, tippe deine Verbindung an und dann auf **Einstellungen ändern** (Change Settings).';
const proxyOn = why => ({
  id: 'proxy-an', t: 'Proxy einschalten', at: '3ds', must: true, screen: 'ssloth.nintendohomebrew.com\nPort 8080', img: ['set-proxy.png'],
  warn: why, help: ['ssloth'],
  steps: [
    'Öffne die **Systemeinstellungen**. Die Konsole muss schon mit deinem WLAN verbunden sein.',
    PROXY_PATH,
    'Blättere mit dem Pfeil nach rechts und öffne **Proxy-Einstellungen**.',
    'Wähle **Ja** und dann **Detailliertes Setup** (Detailed Setup).',
    'Trage als Proxy-Server `ssloth.nintendohomebrew.com` und als Port `8080` ein.',
    'Tippe auf **OK**, dann auf **Speichern**, und starte den Verbindungstest. Er muss klappen.',
  ],
});
const PROXY_OFF = {
  id: 'proxy-aus', t: 'Proxy wieder ausschalten', at: '3ds', must: true, img: ['set-proxy.png'],
  steps: [
    'Öffne die **Systemeinstellungen**.', PROXY_PATH,
    'Blättere mit dem Pfeil nach rechts, öffne **Proxy-Einstellungen** und wähle **Nein**.',
    'Tippe auf **OK**, dann auf **Speichern**, und starte den Verbindungstest.', OFF,
  ],
};
const runMset9 = c => c.os === 'win'
  ? ['Öffne die SD-Karte im Explorer und doppelklicke `MSET9-Windows` (oder `MSET9-Windows.bat`).']
  : c.os === 'mac' ? ['Öffne die SD-Karte im Finder und doppelklicke `MSET9-macOS.command`.', 'Gib dein Passwort ein, falls danach gefragt wird.']
  : ['Öffne die SD-Karte im Dateimanager und doppelklicke dann `MSET9` (oder `MSET9-Linux.desktop`) auf deinem **Schreibtisch**.', 'Von der SD-Karte aus startet die Datei nicht. Alternativ im Terminal in die SD-Karte wechseln und `python3 mset9.py` ausführen.'];
const pickNum = c => `Tippe **${mset9Number(c.v, c.model)}** und drücke Enter. Das steht für ${c.model === 'new' ? 'New' : 'Old'} 3DS/2DS, ${c.v.minor >= 8 ? '11.8 bis 11.17' : '11.4 bis 11.7'}.`;

/* ---------- Kapitel ---------- */
const newCard = c => [
  ...(NATIVE_APP ? [{ id: 'neu-alt', t: 'Alte SD-Karte sichern', at: 'pc', press: ['sd'], tool: 'backup', steps: [] }] : []),
  { id: 'neu-format', t: 'Neue SD-Karte formatieren', at: 'pc', screen: 'FAT32', tool: 'format', must: true, dl: !NATIVE_APP && c.os === 'win' ? ['gui'] : [], steps: [
    ['Stecke die neue SD-Karte in den Computer.', 'Zieh vorher andere Speicherkarten, USB-Sticks und externe Festplatten ab. So kannst du nichts verwechseln.'],
    ...(NATIVE_APP ? [['Prüfe oben Name und Größe der Karte und formatiere sie.', 'Steht dort, dass die Karte schon passt, kannst du dir das sparen.']]
      : c.os === 'win' ? [['Formatiere die Karte mit guiformat als FAT32.', '„Allocation unit size“: 32768 bis 64 GB, 65536 bei größeren Karten.', 'Achte genau auf den Laufwerksbuchstaben. Alles auf dem gewählten Laufwerk wird gelöscht.']]
      : [['Formatiere die Karte als FAT32 mit MBR.', `Anleitung für [macOS](${G}formatting-sd-(mac)) und [Linux](${G}formatting-sd-(linux)). Karten bis 32 GB passen oft schon ab Werk.`]])],
    warn: 'Beim Formatieren wird **alles auf der Karte gelöscht**.' },
  { id: 'neu-umzug', t: 'Alte Karte umziehen, neue einsetzen', at: '3ds', press: ['sd', 'power'], img: ['sdroot.png'], steps: [
    ['Hattest du bisher eine andere Karte in der Konsole? Dann kopiere jetzt ihren **ganzen Inhalt** auf die neue Karte.', 'Am besten über einen Ordner auf dem Computer. Den lässt du als Sicherung liegen.', 'Hattest du keine, überspringe diesen Punkt.'],
    'Schalte die Konsole aus und stecke die neue Karte ein.',
    ['Schalte die Konsole ein, warte auf das HOME-Menü und lass sie noch etwa eine Minute an.', 'Dabei legt sie den Ordner `Nintendo 3DS` an. Ohne ihn geht es nicht weiter.'],
    'Schalte die Konsole wieder aus und stecke die Karte in den Computer.',
    'Auf der Karte ist jetzt der Ordner `Nintendo 3DS` zu sehen.'],
    info: '„Direkt auf die SD-Karte“ heißt im Folgenden immer: auf die oberste Ebene, neben den Ordner `Nintendo 3DS`, nicht hinein.' },
];
const prep = c => ({
  name: 'SD-Karte', cards: [
    { id: 'start', t: 'Leg alles bereit', at: 'pc', steps: [
      `Deine Konsole, am besten am Netzteil.`,
      ...[c.card === 'new' ? ['Die neue SD-Karte.', 'Ab jetzt benutzt du nur noch diese Karte. Wenn bisher eine andere in der Konsole steckte, leg sie dazu. Ihr Inhalt zieht gleich mit um.', 'Bei sehr billigen Karten aus Online-Marktplätzen ist Vorsicht angesagt, dort gibt es viele Fälschungen.', 'Gut sind Marken wie Samsung, Kingston, Lexar oder PNY. Von neuen SanDisk-Karten rät die Anleitung gerade ab, weil es Qualitätsprobleme gibt. Eine echte SanDisk ist aber immer noch besser als eine Fälschung.'] : ['Die SD-Karte, die schon in der Konsole steckt.', 'Bleib bei dieser einen Karte. Inhalte von zwei Karten lassen sich später nicht zusammenführen.']].map(x => [...x, 'Gut sind 2 bis 128 GB. Du brauchst mindestens 1,5 GB freien Platz.', c.model === 'new' ? 'Beim New 3DS und New 3DS XL sitzt die microSD-Karte unter der Rückplatte. Dafür brauchst du einen kleinen Kreuzschlitz (JIS 00).' : 'Eine microSD-Karte im SD-Adapter geht genauso.']),
      'Einen Kartenleser für den Computer.',
    ], info: 'Kurz zum Risiko: Falsch abgelegte Dateien machen die Konsole nicht kaputt. Überspringe aber keine Schritte und schalte bei einer laufenden Installation nicht aus.' },
    ...(c.card === 'new' ? newCard(c) : [{ id: 'backup', t: 'SD-Karte sichern und prüfen', at: 'pc', press: ['sd'], img: c.os === 'win' ? ['sdroot.png', 'windows-11-file-extensions.png'] : ['sdroot.png'], dl: c.os === 'win' ? ['gui'] : [], steps: [
      OFF, TO_PC,
      ['Kopiere den ganzen Inhalt der SD-Karte in einen Ordner auf dem Computer.', 'Am wichtigsten ist der Ordner `Nintendo 3DS`. Darin stecken deine Spiele und Spielstände.'],
      c.os === 'win'
        ? ['Rechtsklick auf das Laufwerk › **Eigenschaften**: Bei „Dateisystem“ muss **FAT32** stehen.', 'Steht dort exFAT oder NTFS, formatiere die Karte **nach der Sicherung** mit guiformat: 32768 bei 64 GB, 65536 bei größeren Karten. Kopiere danach alles zurück.', 'Achte beim Formatieren genau auf den Laufwerksbuchstaben, sonst löschst du das falsche Laufwerk.']
        : [`Prüfe, dass die Karte als **FAT32** mit **MBR** formatiert ist.`, `Falls nicht, hilft die Anleitung für [macOS](${G}formatting-sd-(mac)) oder [Linux](${G}formatting-sd-(linux)).`],
      ...(c.os === 'win' ? [['Schalte im Explorer die Dateiendungen ein: **Anzeigen** › **Einblenden** › **Dateinamenerweiterungen**.', 'So siehst du, ob eine Datei wirklich `boot.firm` heißt. Unter Windows 10 ist es das Häkchen im Reiter „Ansicht“.']] : []),
    ], info: '„Direkt auf die SD-Karte“ heißt im Folgenden immer: auf die oberste Ebene, neben den Ordner `Nintendo 3DS`, nicht hinein. Entpacke ZIP-Dateien mit dem Explorer oder 7-Zip. **WinRAR** macht hier nachweislich Probleme.' }]),
  ],
});

const EXPLOIT = {
  soundhax: c => [
    { id: 'sh-files', t: 'Dateien auf die SD-Karte', at: 'pc', dl: [['Soundhax für deine Konsole', soundhaxFile(c.v, c.model), 'Spielt der Browser die Datei ab, mit Strg+S speichern'], 'otherapp', 'luma', 'b9s', 'sb9'], check: 'soundhax', img: ['soundhax-root-layout.png', 'boot9strap-folder.png'], steps: [
      'Kopiere die Soundhax-Datei (`.m4a`) direkt auf die SD-Karte.', 'Kopiere `otherapp.bin` direkt auf die SD-Karte.',
      'Kopiere den ganzen Inhalt der Luma3DS-`.zip` direkt auf die SD-Karte.', ...B9FILES] },
    { id: 'sh-run', t: 'Soundhax abspielen', at: '3ds', screen: '<3 nedwill 2016', img: ['soundhax-launch.png'], help: ['soundhax'], steps: [
      TO_3DS, 'Schalte die Konsole ein und öffne **Nintendo 3DS Sound**.',
      ['Erklärt dir ein Vogel die App, klicke alle Tipps durch, schließe die App und öffne sie neu.', 'Sonst kommen die Tipps bei jedem Start wieder.'],
      ['Gehe zu `/SDCARD` und spiele **<3 nedwill 2016** ab.', 'Es kann bis zu 10 Versuche brauchen. Friert die Konsole ein, halte {Power} gedrückt, bis sie ausgeht, und probiere es noch einmal.'],
      'Es hat geklappt, wenn **SafeB9SInstaller** erscheint.'] },
    INSTALL(['sb9', 'soundhax']), LUMA],

  ssloth: c => [
    { id: 'ss-files', t: 'Dateien auf die SD-Karte', at: 'pc', dl: ['otherapp', 'luma', 'b9s', 'sb9'], check: 'ssloth', img: ['ssloth-root-layout.png', 'boot9strap-folder.png'], steps: [
      ['Kopiere `otherapp.bin` direkt auf die SD-Karte und benenne die Datei in `arm11code.bin` um.', 'Siehst du die Endung `.bin` nicht, dann häng sie auch nicht an.'],
      'Kopiere den ganzen Inhalt der Luma3DS-`.zip` direkt auf die SD-Karte.', ...B9FILES, TO_3DS] },
    proxyOn('Ohne diesen Proxy will die Konsole ein Update machen. Dann funktioniert diese Methode nicht mehr.'),
    { id: 'ss-run', t: 'Exploit-Seite öffnen', at: '3ds', press: ['L', 'R'], screen: 'zoogie.github.io\n/web/nbhax/', img: ['qr-nbhax.png'], help: ['ssloth'], steps: [
      ['Drücke im HOME-Menü {L} und {R} gleichzeitig. Die Kamera öffnet sich.', 'Geht das nicht, öffne den Internetbrowser und tippe `https://zoogie.github.io/web/nbhax/` ein.'],
      ['Tippe auf das QR-Symbol und scanne den Code hier auf der Seite.', 'Bei Fehlercode 012-1511, 032-1809 oder 032-1820 drücke {A} und erlaube die Verbindung.'],
      'Tippe auf **PROCEED TO HAXX**.', 'Es hat geklappt, wenn **SafeB9SInstaller** erscheint.'],
      warn: 'Fordert die Konsole dich zu einem Update auf: **stopp, nicht zustimmen.** Geh einen Schritt zurück und richte den Proxy neu ein.' },
    INSTALL(['sb9', 'ssloth']), LUMA, PROXY_OFF],

  safecerthax: c => [
    { id: 'sc-lr', t: 'Schultertasten testen', at: '3ds', press: ['L', 'R'], steps: [
      'Schalte die Konsole ein und warte auf das HOME-Menü.', 'Drücke {L} und {R} gleichzeitig. Die Kamera muss sich öffnen.', OFF],
      info: canMset9(c.v) ? 'Die Kamera öffnet sich nicht? Dann geht diese Methode bei dir nicht. Stell oben unter „Konsole ändern“ auf MSET9 um.' : 'Die Kamera öffnet sich nicht? Dann geht diese Methode bei dir nicht. Frag auf [Discord](' + DISCORD + ') nach.' },
    { id: 'sc-files', t: 'Dateien auf die SD-Karte', at: 'pc', dl: ['luma', 'b9s', 'sb9'], check: 'safecerthax', img: ['safecerthax-root-layout.png', 'boot9strap-folder.png'], steps: [
      TO_PC, 'Kopiere den ganzen Inhalt der Luma3DS-`.zip` direkt auf die SD-Karte.', ...B9FILES, TO_3DS, 'Schalte die Konsole ein.'] },
    proxyOn('Dieser Schritt ist Pflicht. Ohne Proxy kann es passieren, dass die Konsole im nächsten Schritt wirklich ein Update macht.'),
    { id: 'sc-run', t: 'Safe Mode starten', at: '3ds', press: ['L', 'R', 'up', 'A', 'power'], screen: 'System-Update', help: ['sb9'], steps: [
      'Schalte die Konsole aus.',
      ['Halte {L} + {R} + {Oben} + {A} gedrückt und schalte dabei die Konsole ein.', 'Halte die Tasten, bis das Update-Menü erscheint.'],
      ['Tippe auf **OK** und stimme den Bedingungen zu.', 'Es gibt kein echtes Update. Das gehört zum Exploit.'],
      'Nach einer Weile kommt Fehler **003-1099**. Das ist richtig so. Tippe auf **OK**.',
      ['Es hat geklappt, wenn **SafeB9SInstaller** erscheint.', 'Bei Absturz oder Standbild: Konsole mit {Power} ausschalten und diesen Schritt wiederholen.']] },
    INSTALL(['sb9']), LUMA, PROXY_OFF],

  skater: c => {
    const land = { E: '**United Kingdom / Vereinigtes Königreich**, dann **Do Not Set / Nicht festlegen**', U: '**United States**, dann **Do Not Set**', K: '**대한민국**, dann **설정하지 않음**' }[c.v.region];
    const url = 'https://skater.686178.xyz/go/' + (c.v.region === 'K' ? 'korea' : 'super');
    return [
      { id: 'sk-files', t: 'Dateien auf die SD-Karte', at: 'pc', dl: [['super-skaterhax für deine Konsole', skaterFile(c.v), 'Passend zu ' + c.v.text]], check: 'skater', img: ['skater-root-layout.png'], steps: [
        ['Kopiere den ganzen Inhalt der super-skaterhax-`.zip` direkt auf die SD-Karte.', 'Vorhandene Dateien überschreiben.', 'Startet der Download nicht, nimm die Datei von [skater.nintendohomebrew.com](https://skater.nintendohomebrew.com) für deine Region und Version.'], TO_3DS] },
      { id: 'sk-region', t: 'Land und Uhrzeit einstellen', at: '3ds', img: ['skater-lang.png'], steps: [
        'Schalte die Konsole ein und öffne **Systemeinstellungen** › **Allgemeine Einstellungen**.',
        ['Öffne **Profil** (Profile) › **Regionseinstellungen** (Region Settings).', 'Eine Warnung zur Nintendo Network ID kannst du mit OK bestätigen.'],
        ['Wähle ' + land + '.', 'Das erhöht die Trefferquote. Am Ende stellst du es wieder zurück.'],
        'Stelle unter **Datum und Uhrzeit** das heutige Datum und die aktuelle Zeit ein.', 'Verlasse die Systemeinstellungen.'] },
      { id: 'sk-browser', t: 'Browser zurücksetzen und Seite merken', at: '3ds', screen: url.replace('/go/', '\n/go/'), help: ['skater'], steps: [
        'Öffne den **Internetbrowser** und tippe unten rechts auf {☰}.',
        ['Gehe zu **Einstellungen**, scrolle nach unten und setze die **Speicherdaten zurück** (Reset Save Data): alles löschen und bestätigen.', 'Der Browser schließt sich dabei.'],
        'Öffne den Browser neu. Tippe auf **Weiter**, wähle **Google** und bestätige zweimal mit **OK**.',
        ['Tippe oben in die Adresszeile, gib `' + url + '` ein und öffne die Seite.', 'Es erscheint „GO GO!“. **Noch nicht antippen.**'],
        'Tippe auf {☰} und setze ein Lesezeichen (Add to Bookmarks).',
        'Tippe auf {☰} › **Einstellungen** › **Cookies löschen** und bestätige.'] },
      { id: 'sk-run', t: 'Exploit starten', at: '3ds', press: ['home'], screen: 'GO GO!', img: ['skater-popup.png'], help: ['skater'], steps: [
        'Drücke {Home} und öffne den Browser **sofort** wieder.', 'Warte, bis die Seite ganz geladen ist, und tippe auf **GO GO!**',
        'Warte wieder, bis alles geladen ist, und drücke {A}, um die Meldung zu schließen.',
        ['Es erscheint **The Homebrew Launcher**.', '**Weißes Fenster „Fehler“:** reiner Zufall. Stelle in den Systemeinstellungen eine andere Sprache ein und wiederhole ab „Browser zurücksetzen“. Bis zu zehn Versuche sind normal.', '**Gelber Bildschirm:** mit {Power} ausschalten und ab „Browser zurücksetzen“ wiederholen.', '**Schwarzer Bildschirm mit „An error has occurred“:** Die Dateien liegen nicht direkt auf der SD-Karte.', '**Nur das Wort „Text“:** Du hast ein Old-Modell. Ändere oben das Modell.'],
        ['Starte **nimdsphax** aus der Liste.', 'Bleibt der Bildschirm rot oder grün stehen: mit {Power} ausschalten und ab „Browser zurücksetzen“ wiederholen.'],
        'Es hat geklappt, wenn **SafeB9SInstaller** erscheint.'],
        info: 'Nach zehn erfolglosen Versuchen lohnt sich der Wechsel zu MSET9. Das geht oben unter „Konsole ändern“.' },
      INSTALL(['sb9', 'skater']), LUMA,
      { id: 'sk-back', t: 'Land zurückstellen', at: '3ds', steps: ['Stelle unter **Systemeinstellungen** › **Allgemeine Einstellungen** › **Profil** wieder dein eigenes Land ein. Auch die Sprache, falls du sie geändert hast.'] }];
  },

  mset9: c => c.os === 'android' || c.os === 'ios' ? [
    { id: 'm9-mobil', t: 'MSET9 mit ' + (c.os === 'ios' ? 'iPhone oder iPad' : 'Android oder ChromeOS'), at: 'pc', must: true, steps: [
      ['Folge der [offiziellen Seite für dein Gerät](' + G + 'installing-boot9strap-(mset9-' + (c.os === 'ios' ? 'cli-ios' : 'play-store') + ')).', 'Die Bedienung hängt dort stark von der App ab, deshalb ist dieser Teil hier nicht nachgebaut. Die Seite ist auf Englisch.'],
      'boot9strap ist installiert und das Luma3DS-Menü war zu sehen.', 'MSET9 ist wieder entfernt (letzter Abschnitt der Seite).'],
      info: 'Danach geht es hier mit der Einrichtung weiter. Mit einem Windows-, Mac- oder Linux-Computer führt dich der Assistent auch durch diesen Teil.' }] : [
    { id: 'm9-files', t: 'MSET9 auf die SD-Karte', at: 'pc', dl: ['mset9', ...(c.os === 'linux' ? [] : ['python'])], check: 'mset9', img: ['mset9-root-layout.png'], help: ['mset9'], steps: [
      c.os === 'win' ? ['Installiere Python von python.org.', 'Die Version aus dem Microsoft Store funktioniert hier nicht.'] : ['Prüfe im Terminal mit `python3 -V`, ob Python 3 da ist.', 'Kommt eine Versionsnummer, passt alles. Sonst von python.org installieren.'],
      ['Kopiere den ganzen Inhalt der MSET9-`.zip` direkt auf die SD-Karte.', 'Vorhandene Dateien überschreiben.'],
      ...(c.os === 'linux' ? ['Verschiebe `MSET9-Linux.desktop` von der SD-Karte auf deinen Schreibtisch.'] : [])] },
    { id: 'm9-setup', t: 'MSET9 vorbereiten', at: 'pc', screen: 'Eingabe: ' + mset9Number(c.v, c.model), img: ['mset9-select.png', 'mset9-setup-notcreated.png'], help: ['mset9'], steps: [
      runMset9(c), [pickNum(c), 'Prüfe, ob danach das richtige Modell und die richtige Version dort stehen.'],
      'Tippe **1** und Enter.', 'Lies den Hinweis und bestätige noch einmal mit **1** und Enter.', 'Es erscheint **Created hacked ID1.** Drücke Enter, das Fenster schließt sich.', TO_3DS],
      info: 'Auf der Konsole fehlen jetzt scheinbar deine Spiele. **Das ist Absicht.** Sie kommen zurück, sobald du MSET9 am Ende entfernst.' },
    { id: 'm9-mii', t: 'Mii-Maker öffnen, Datenbank anlegen', at: '3ds', img: ['mii-welcome.png', 'database-reset.jpg'], help: ['mset9'], steps: [
      'Schalte die Konsole ein.',
      ['Öffne den **Mii-Maker**. Nicht die Mii-Lobby (Mii Plaza).', 'Warte auf den Begrüßungsbildschirm und geh zurück ins HOME-Menü. Kommt gleich der normale Mii-Maker, ist das auch in Ordnung.'],
      ['Öffne **Systemeinstellungen** › **Datenverwaltung** › **Nintendo 3DS** › **Software** und wähle **Zurücksetzen** (Reset).', 'Die Konsole warnt, dass Software gelöscht wird. Deine echten Daten sind davon nicht betroffen, weil gerade nur das leere MSET9-Profil aktiv ist.'],
      'Drücke kurz {Power} und tippe auf **Ausschalten**.', TO_PC] },
    { id: 'm9-ready', t: 'Status prüfen: „Ready“', at: 'pc', screen: 'Eingabe: ' + mset9Number(c.v, c.model), img: ['mset9-ready.png'], help: ['mset9'], steps: [
      runMset9(c), pickNum(c),
      ['Im Fenster steht **Ready**.', 'Steht dort „Not ready“, tippe **2** und Enter. Das Programm sagt dir dann, was noch fehlt.'],
      'Tippe **0** und Enter.', TO_3DS] },
    { id: 'm9-open', t: 'Zusatzdaten öffnen, dann nichts mehr berühren', at: '3ds', press: ['A', 'sd'], must: true, img: ['hover-settings.png', 'settings-extdata.png'], help: ['mset9'], steps: [
      ['Schalte die Konsole ein. Im HOME-Menü müssen die **Systemeinstellungen** markiert sein.', 'Falls nicht: mit dem Steuerkreuz darauf gehen, Konsole aus- und wieder einschalten.'],
      'Drücke {A}, um die Systemeinstellungen zu öffnen.',
      'Öffne **Datenverwaltung** › **Nintendo 3DS** › **Zusatzdaten** (Extra Data).',
      '**Ab jetzt keine Taste drücken und den Bildschirm nicht berühren.**',
      ['Zieh die SD-Karte heraus. **Die Konsole bleibt dabei an.**', 'Die Konsole meldet, dass keine SD-Karte da ist. Das ist richtig.']],
      warn: 'Diese und die nächste Station musst du **exakt** befolgen. Lies sie am besten vorher beide einmal durch.' },
    { id: 'm9-inject', t: 'MSET9 auslösen', at: 'pc', press: ['sd'], screen: 'Nichts drücken!', must: true, img: ['mset9-injected.png'], help: ['mset9'], steps: [
      'Stecke die SD-Karte in den Computer. Die Konsole bleibt an.', runMset9(c), pickNum(c),
      'Tippe **3** und Enter. Es erscheint **MSET9 successfully injected!**', 'Drücke Enter, um das Fenster zu schließen, und wirf die Karte aus.',
      ['Stecke die SD-Karte zurück in die Konsole, **ohne eine Taste oder den Bildschirm zu berühren**.', 'Es hat geklappt, wenn **SafeB9SInstaller** erscheint. Roter Bildschirm oder länger als 10 Sekunden Laden: siehe Hilfe.']] },
    INSTALL(['sb9', 'mset9'], ['Oben ist alles leer, aber unten steht „Crypto Status - all checks passed“? Dann blind drücken: {Links} {Unten} {Rechts} {Oben} {A}.']), LUMA,
    { id: 'm9-remove', t: 'MSET9 entfernen', at: 'pc', must: true, check: 'mset9weg', screen: '4, dann 5', help: ['mset9'], steps: [
      'Schalte die Konsole aus und stecke die SD-Karte in den Computer.', runMset9(c), pickNum(c),
      ['Tippe **4** und Enter. Es erscheint **Removed trigger file.**', 'Steht oben schon „Ready“ statt „Injected“, überspringe diesen Punkt.'],
      ['Tippe **5** und Enter. Es erscheint **Successfully removed MSET9!**', 'Kommt stattdessen „FileNotFoundError“, steht die Lösung in der Hilfe.'],
      'Drücke Enter, um das Fenster zu schließen.'],
      warn: 'Diesen Schritt **nicht auslassen**. Sonst bleiben deine Spiele verschwunden und Programme stürzen ab. Die Custom Firmware bleibt erhalten.' }],

  restore: c => [
    { id: 'rs-luma', t: 'Luma3DS aktualisieren', at: 'pc', dl: ['luma'], check: 'restore', img: ['restoringcfw-root-layout.png'], steps: [
      OFF, TO_PC, ['Kopiere den ganzen Inhalt der Luma3DS-`.zip` direkt auf die SD-Karte.', 'Das sind `boot.firm`, `boot.3dsx` und der Ordner `config`. Vorhandene Dateien überschreiben.'], TO_3DS,
      ['Schalte die Konsole ein.', 'Kommt das Luma3DS-Menü, drücke {Start}.']], ok: 'Luma3DS ist jetzt auf der SD-Karte und im internen Speicher aktuell.' }],

  update: c => [
    { id: 'up-files', t: 'Installer auf die SD-Karte', at: 'pc', dl: ['sb9', 'b9s', 'luma'], check: 'update', img: ['updateb9s-root-layout.png'], steps: [
      OFF, TO_PC, B9FILES[0], B9FILES[1],
      ['Kopiere `SafeB9SInstaller.firm` aus der SafeB9SInstaller-`.zip` direkt auf die SD-Karte und benenne die Datei in `boot.firm` um.', 'Eine vorhandene `boot.firm` ersetzen.'], TO_3DS] },
    { id: 'up-run', t: 'boot9strap installieren', at: '3ds', screen: 'SafeB9SInstaller', press: ['power'], help: ['sb9'], steps: [
      'Schalte die Konsole ein. SafeB9SInstaller startet von selbst.', 'Gib die Tastenfolge vom oberen Bildschirm ein und warte, bis alles fertig ist.',
      ['Halte {Power}, bis die Konsole ausgeht.', 'Bis zum nächsten Schritt startet sie nur in den Installer. Das ist normal.']] },
    { id: 'up-luma', t: 'Luma3DS aktualisieren', at: 'pc', check: 'restore', steps: [TO_PC, 'Kopiere den ganzen Inhalt der Luma3DS-`.zip` direkt auf die SD-Karte und ersetze alles.', TO_3DS, 'Schalte die Konsole ein. Kommt das Luma3DS-Menü, drücke {Start}.'] }],
};

const finish = c => ({
  name: 'Einrichten', cards: [
    { id: 'f-files', t: 'Einrichtungshelfer kopieren', at: 'pc', dl: ['helper', 'romfs'], check: 'finalize', img: ['finalizing-root-layout.png', 'finalizing-luma-payloads.png'], steps: [
      OFF, TO_PC, 'Kopiere `finalize.romfs` direkt auf die SD-Karte.',
      'Öffne den Ordner `luma` und lege darin den Ordner `payloads` an, falls er fehlt.', 'Kopiere `x_finalize_helper.firm` in den Ordner `payloads`.', TO_3DS] },
    { id: 'f-update', t: 'System aktualisieren', at: '3ds', help: ['finalize'], steps: [
      'Schalte die Konsole ein und öffne **Systemeinstellungen** › **Allgemeine Einstellungen**.',
      ['Blättere ganz nach rechts und starte das **System-Update**.', 'Mit Custom Firmware ist das sicher. „Dein System ist auf dem neuesten Stand“ ist auch in Ordnung.', 'Bei einem Fehler: DNS auf „Automatisch“ und Proxy auf „Nein“ stellen.']] },
    { id: 'f-rosalina', t: 'Ton und Uhr einrichten', at: '3ds', press: ['L', 'down', 'select'], screen: 'Rosalina menu', steps: [
      ['Drücke im HOME-Menü gleichzeitig {L} + {Unten} + {Select}. Das Rosalina-Menü öffnet sich.', 'Eine der Tasten ist kaputt? Lege diese [config.ini](https://3ds.hacks.guide/assets/config.ini) in den Ordner `luma`. Dann geht es mit {X} + {Y}.'],
      'Wähle **Miscellaneous options**.', 'Wähle **Dump DSP firmware** und drücke danach {B}.', 'Wähle **Nullify user time offset** und drücke danach {B}.', 'Drücke {B}, bis das Menü geschlossen ist.'] },
    { id: 'f-helper', t: 'Einrichtungshelfer starten', at: '3ds', press: ['X', 'power'], screen: 'GodMode9', help: ['finalize'], steps: [
      OFF,
      ['Halte {X} gedrückt und schalte dabei die Konsole ein.', 'Kommt das normale HOME-Menü, ist der Ordner `payloads` falsch geschrieben oder die Datei liegt woanders.'],
      ['Nach ein paar Sekunden startet **GodMode9**. Beantworte die Fragen:', 'Sprache: **English** wählen und {A} drücken.', '„Essential files backup“ anlegen: **ja**, mit {A}.', 'Datum und Uhrzeit korrigieren: {A} drücken und einstellen.']] },
    { id: 'f-script', t: 'Skript „finalize“ ausführen', at: '3ds', press: ['home', 'A'], screen: 'Setup complete!', must: true, help: ['finalize'], steps: [
      'Du siehst **[root]** und eine Liste von Laufwerken. Drücke {Home}.', ['Wähle **Scripts...**', 'Nicht „Lua scripts“.'], 'Wähle **finalize**.',
      ['Folge den Fragen auf dem Bildschirm.', 'Dabei werden die Programme installiert und eine komplette Sicherung des Speichers angelegt. Das kann eine Weile dauern.', 'Bei „Information #05: No title database“ drücke {A} und gib die angezeigte Tastenfolge ein.'],
      ['Es erscheint **Setup complete!** Drücke {A}, die Konsole geht aus.', 'Ohne diese Meldung hat es nicht geklappt. Starte dann GodMode9 mit gehaltenem {Start} und führe das Skript noch einmal aus.']] },
    { id: 'f-backup', t: 'Sicherung auf den Computer kopieren', at: 'pc', press: ['sd'], must: true, steps: [
      TO_PC, ['Kopiere den Ordner `/gm9/backups/` an einen sicheren Ort, am besten zusätzlich in eine Cloud.', 'Damit lässt sich die Konsole retten, falls einmal etwas kaputtgeht. Die Dateien gehören nur zu dieser einen Konsole.'],
      ['Lösche danach die beiden `SysNAND`-Dateien von der SD-Karte, falls sie noch da sind.', 'Sie brauchen viel Platz. `essential.exefs` ist klein und darf bleiben.'], TO_3DS] },
    { id: 'fertig', t: 'Fertig, dein 3DS ist startklar', at: '3ds', end: true, screen: 'Fertig!', steps: [] },
  ],
});

function buildPlan(c) {
  const m = c.method;
  const ex = { name: METHODS[m] ? METHODS[m].name : m === 'update' ? 'boot9strap' : 'Luma3DS', cards: EXPLOIT[m](c) };
  const chapters = m === 'restore' || m === 'update' ? [ex, finish(c)] : [prep(c), ex, finish(c)];
  const cards = chapters.flatMap((ch, k) => ch.cards.map(x => ({ ...x, ch: k })));
  return { chapters, cards };
}

const APPS = [['FBI', 'installiert Programme im CIA-Format'], ['Homebrew Launcher', 'startet Homebrew im 3DSX-Format'], ['Universal-Updater', 'App-Store für Homebrew, direkt über WLAN'], ['Checkpoint', 'sichert und lädt Spielstände'], ['Anemone3DS', 'Themes, Startbilder und Abzeichen'], ['ftpd', 'SD-Karte drahtlos über FTP erreichen'], ['GodMode9', 'Werkzeug für Sicherungen und Systemdateien']];
const KEYS = [
  { t: 'Luma3DS-Einstellungen', k: ['select', 'power'], d: 'Beim Einschalten {Select} halten.' },
  { t: 'GodMode9', k: ['start', 'power'], d: 'Beim Einschalten {Start} halten. Liegen mehrere Dateien in `/luma/payloads/`, kommt zuerst ein Auswahlmenü.' },
  { t: 'Rosalina-Menü', k: ['L', 'down', 'select'], d: '{L} + {Unten} + {Select} im laufenden Betrieb: Screenshots, Cheats, Systeminfos.' },
  { t: 'Safe Mode', k: ['L', 'R', 'up', 'A', 'power'], d: '{L} + {R} + {Oben} + {A} beim Einschalten: Update-Menü für den Notfall.' },
];

/* ---------- SD-Karten-Prüfung ---------- */
const B9 = [['boot9strap/boot9strap.firm', 'boot9strap-.zip'], ['boot9strap/boot9strap.firm.sha', 'boot9strap-.zip']];
const LUM = [['boot.firm', 'Luma3DS-.zip'], ['boot.3dsx', 'Luma3DS-.zip']];
const SB = ['SafeB9SInstaller.bin', 'SafeB9SInstaller-.zip'];
const CHECKS = {
  soundhax: { name: 'Soundhax', files: [...LUM, ...B9, SB, ['otherapp.bin', 'universal-otherapp'], [/^soundhax[^/]*\.m4a$/i, 'Soundhax', 'soundhax-….m4a']] },
  ssloth: { name: 'SSLoth-Browser', files: [...LUM, ...B9, SB, ['arm11code.bin', 'otherapp.bin, umbenannt']] },
  safecerthax: { name: 'safecerthax', files: [...LUM, ...B9, SB] },
  skater: { name: 'super-skaterhax', files: [...LUM, ...B9, SB, ['arm11code.bin', 'super-skaterhax-.zip'], ['browserhax_hblauncher_ropbin_payload.bin', 'super-skaterhax-.zip'], [/^3ds\/.*nimdsphax/i, 'super-skaterhax-.zip', '3ds/…/nimdsphax']] },
  mset9: { name: 'MSET9', ids: true, files: [...LUM, B9[0], ['b9', 'MSET9-.zip'], ['SafeB9S.bin', 'MSET9-.zip'], ['mset9.py', 'MSET9-.zip']] },
  mset9weg: { name: 'MSET9 entfernt?', clean: true, files: [LUM[0]] },
  restore: { name: 'Luma3DS', files: LUM },
  update: { name: 'boot9strap aktualisieren', files: [...B9, ['boot.firm', 'SafeB9SInstaller.firm, umbenannt']] },
  finalize: { name: 'Einrichtungshelfer', clean: true, files: [LUM[0], ['finalize.romfs', 'finalize', null, 1e6], ['luma/payloads/x_finalize_helper.firm', 'finalize', null, 1e5]] },
};

/* ---------- Hilfe ---------- */
const FORMAT = NATIVE_APP ? 'SD-Karte sichern, neu formatieren und alles zurückkopieren. Das erledigen die Werkzeuge oben unter „SD-Karte“.' : 'SD-Karte sichern, als FAT32 neu formatieren und alles zurückkopieren.';
const UNTRIG = ['Halte {Power} etwa 20 Sekunden, bis die Konsole aus ist.', ...(NATIVE_APP ? ['SD-Karte in den Computer, dann oben unter „SD-Karte“ auf **Auslöser entfernen** klicken.'] : ['SD-Karte in den Computer, MSET9 starten und deine Modellnummer eingeben.', 'Steht dort „Injected“, tippe **4** und Enter, dann **0** und Enter. Steht dort „Ready“, ist nichts zu tun.']), 'Karte zurück in die Konsole und ab „Zusatzdaten öffnen“ wiederholen.'];
const RESETB = ['Browser öffnen, in die Einstellungen gehen, ganz nach unten scrollen und die Speicherdaten zurücksetzen.', 'Danach den Exploit erneut versuchen.'];
const BOOTFIX = NATIVE_APP ? 'Erneuere die Datei: SD-Karte in den Computer, dann oben unter **Pflege** auf **Wartung** gehen und Luma3DS neu kopieren.' : 'Lade [Luma3DS](https://github.com/LumaTeam/Luma3DS/releases/latest) und lege `boot.firm` direkt auf die SD-Karte. Entpacke nicht mit WinRAR.';
const RAM = 'Kam das plötzlich, ohne dass du etwas geändert hast? Dann kann der Arbeitsspeicher der Konsole defekt sein. So prüfst du das: [Hardware-Test](https://wiki.hacks.guide/wiki/3DS:Hardware_test).';
const HELP = [
  ...(NATIVE_APP ? [] : [{ g: 'mset9', q: 'Python 3 is not installed', a: ['Python von [python.org](https://www.python.org/downloads/) installieren und MSET9 neu starten. Die Version aus dem Microsoft Store reicht nicht.'] }]),
  { g: 'mset9', q: 'HOME Menu extdata: Missing!', a: ['Konsole einmal mit eingelegter SD-Karte einschalten und den Status erneut prüfen.', 'Hilft das nicht: ' + FORMAT + ' Dann ab dem Einstecken in die Konsole weitermachen.'] },
  { g: 'mset9', q: 'Mii Maker extdata: Missing!', a: ['Konsole mit SD-Karte einschalten, Mii-Maker öffnen, Status erneut prüfen.', 'Hilft das nicht: ' + FORMAT] },
  { g: 'mset9', q: 'Title database: Not initialized!', a: ['Systemeinstellungen › Datenverwaltung › Nintendo 3DS › Software › Zurücksetzen.', 'Kommt keine Frage zum Zurücksetzen: ' + FORMAT + (NATIVE_APP ? ' Dann den Status noch einmal prüfen lassen und danach erneut zurücksetzen.' : ' Dann MSET9 starten, Modellnummer eingeben und mit **2** den Status prüfen. Das legt die Datenbanken neu an. Danach noch einmal zurücksetzen.')] },
  { g: 'mset9', q: 'Error 01: Couldn\'t find Nintendo 3DS folder', a: ['MSET9 liegt nicht direkt auf der SD-Karte, oder der Ordner `Nintendo 3DS` fehlt.', 'Stimmt die Ablage, liest die Konsole die Karte wahrscheinlich nicht: ' + FORMAT] },
  { g: 'mset9', q: 'Error 02: Your SD is write protected', a: ['Der kleine Schieber an der SD-Karte muss oben stehen. Sonst die Karte auswerfen und neu einstecken.'], img: 'sdlock.png' },
  { g: 'mset9', q: 'Error 04: You don\'t have 1 ID0', a: NATIVE_APP ? ['Klicke oben unter „SD-Karte“ bei **MSET9** auf **Profile prüfen und reparieren**. Der Assistent führt dich durch zwei kurze Schritte und löscht dabei nichts.'] : ['Es gibt mehrere Profile auf der Karte. Benenne `Nintendo 3DS` in `BACKUP_Nintendo 3DS` um.', 'Karte in die Konsole, einschalten, kurz warten, ausschalten. Die Konsole legt den Ordner neu an.', 'Schau am Computer in den neuen Ordner `Nintendo 3DS` und merke dir den Anfang des langen Ordnernamens. Das ist dein echtes Profil.', 'Lösche diesen neuen langen Ordner und verschiebe den gleichnamigen aus dem Backup hierher. Den Ordner `Private` auch, falls vorhanden.'] },
  { g: 'mset9', q: 'Error 05: You don\'t have 1 ID1', a: NATIVE_APP ? ['Klicke oben unter „SD-Karte“ bei **MSET9** auf **Profile prüfen und reparieren** und wähle den richtigen Datenordner. Die anderen werden nur beiseitegelegt.'] : ['Hier wurden Inhalte mehrerer SD-Karten vermischt. Sichere zuerst alle Ordner auf den Computer.', 'Lösche von der Karte alle langen Unterordner bis auf den größten.', 'Konsole einschalten: Sind deine Spiele da, passt es. Sonst einen anderen der gesicherten Ordner nehmen.'] },
  { g: 'mset9', q: 'Error 06: You need at least 16MB free', a: ['Platz auf der SD-Karte schaffen. Mach am besten gleich mindestens 1,5 GB frei, die brauchst du am Ende für die Sicherung.'] },
  { g: 'mset9', q: 'Error 07: One or more files are missing or malformed!', a: [NATIVE_APP ? 'Geh zurück zum Schritt „MSET9 auf die SD-Karte“ und klicke noch einmal auf **Jetzt erledigen**.' : 'MSET9 neu herunterladen und noch einmal direkt auf die SD-Karte entpacken. Alles überschreiben.'] },
  { g: 'mset9', q: 'Error 18: Windows Locale Settings are broken!', a: ['Drücke Windows + R, tippe `intl.cpl` und bestätige.', 'Reiter **Verwaltung** › **Gebietsschema ändern**.', 'Entferne das Häkchen bei „Beta: Unicode UTF-8 für weltweite Sprachunterstützung verwenden“ und starte Windows neu.'] },
  { g: 'mset9', q: 'FileNotFoundError beim Entfernen von MSET9', a: NATIVE_APP ? ['Darum kümmert sich der Assistent selbst. Klicke oben unter „SD-Karte“ auf **MSET9 entfernen**.'] : ['Öffne auf der SD-Karte `Nintendo 3DS` und darin den Ordner mit dem 32 Zeichen langen Namen.', 'Dort liegen zwei Ordner. Lösche den mit den **unleserlichen Zeichen**.', 'Endet der andere auf `_user-id1`, entferne genau diesen Zusatz aus dem Namen. Damit ist MSET9 entfernt.'] },
  { g: 'mset9', q: 'Roter Bildschirm nach dem Einstecken der SD-Karte', a: [NATIVE_APP ? '`SafeB9S.bin` fehlt oder ist beschädigt. Klicke beim Schritt „MSET9 auf die SD-Karte“ noch einmal auf **Jetzt erledigen**.' : '`SafeB9S.bin` fehlt oder ist beschädigt. Kopiere die Datei neu aus der MSET9-`.zip`.', ...UNTRIG, 'Bleibt es dabei: ' + FORMAT] },
  { g: 'mset9', q: 'Systemeinstellungen laden endlos nach dem Einstecken', a: ['Meist wurde ein Schritt anders gemacht oder das falsche Modell gewählt.', ...UNTRIG, 'Bleibt es dabei: Auslöser entfernen, dann ' + FORMAT] },
  { g: 'mset9', q: 'An exception occurred nach dem Auslösen', a: ['Wahrscheinlich ist schon Custom Firmware installiert. Starte die Einrichtung neu und mach die Prüfung mit {Select}.'] },
  { g: 'soundhax', q: 'Could not play', a: ['Die Soundhax-Datei passt nicht zu Modell, Region oder Version. Prüfe deine Angaben und lade sie neu.', 'Old-Modell und die Zahl nach dem Bindestrich ist 3 oder kleiner? Dann brauchst du die [Datei von dieser Seite](http://soundhax.686178.xyz/frankenfirm.html?unplayable).'] },
  { g: 'soundhax', q: 'An error has occurred, forcing the software to close', a: ['`otherapp.bin` fehlt oder ist beschädigt. Neu laden und direkt auf die SD-Karte legen.', 'Sonst Soundhax-Datei für deine Konsole neu laden.', 'Old-Modell und die Zahl nach dem Bindestrich ist 4 oder kleiner? Dann nimm die [Datei von dieser Seite](http://soundhax.686178.xyz/frankenfirm.html?crash).'] },
  { g: 'soundhax', q: 'Rot, lila oder rosa mit Weiß nach Soundhax', a: ['Bei Version 9.4 bis 9.6: die neueste `otherapp.bin` laden.', 'Sonst ist wahrscheinlich schon Custom Firmware installiert. Starte die Einrichtung neu und prüfe mit {Select}.'] },
  { g: 'ssloth', q: 'Update-Aufforderung beim Öffnen des Browsers', a: ['**Nicht zustimmen.** Der Proxy ist falsch eingetragen. Richte ihn noch einmal ein.'] },
  { g: 'ssloth', q: 'Fehler 032-0420 beim Öffnen des Browsers', a: ['Proxy in den Interneteinstellungen auf **Nein** stellen und speichern.', 'Browser einmal öffnen. Eine Update-Meldung hier mit OK bestätigen, es wird dabei nichts aktualisiert.', 'Dann den Proxy wieder einschalten und weitermachen.'] },
  { g: 'ssloth', q: 'Grüner Bildschirm oder Absturz beim QR-Code', a: ['Das ist bei Browser-Exploits normal.', ...RESETB] },
  { g: 'ssloth', q: 'Schwarzer Bildschirm: An error has occurred', a: ['`arm11code.bin` fehlt oder liegt falsch. `otherapp.bin` neu laden, direkt auf die SD-Karte legen und umbenennen.'] },
  { g: 'ssloth', q: 'Weißes Fehlerfenster oder „Doing agbhax…“ bleibt stehen', a: ['`arm11code.bin` neu laden und ersetzen.', ...RESETB] },
  { g: 'ssloth', q: 'Rot, lila oder rosa mit Weiß im Browser', a: ['Wahrscheinlich ist schon Custom Firmware installiert. Starte die Einrichtung neu und prüfe mit {Select}.'] },
  { g: 'skater', q: 'An error has occurred. Please save your data… (nach GO GO!)', a: ['Ohne Farbblitze: Land, Datum und Uhrzeit prüfen, andere Browser-Tabs schließen, erneut versuchen.', 'Mit Farbblitzen: Prüfe, ob die `.zip` zu Region und Version passt, setze die Browserdaten zurück oder stelle eine andere Systemsprache ein.'] },
  { g: 'skater', q: 'An error has occurred. Hold down the POWER button…', a: ['`arm11code.bin` fehlt oder liegt in einem Unterordner. Den Inhalt der `.zip` direkt auf die SD-Karte kopieren.'] },
  { g: 'skater', q: 'Fehler 032-1035', a: ['Dein Internetanschluss blockiert die Seite. Probiere einen Handy-Hotspot oder wechsle zu MSET9.'] },
  { g: 'skater', q: 'DLL_HEAP_INFORMATION oder Exception bei GO GO!', a: ['Wahrscheinlich ist schon Custom Firmware installiert. Starte die Einrichtung neu und prüfe mit {Select}.'] },
  { g: 'skater ssloth', q: 'PrepareArm9ForTwl returned error c8804631!', a: ['Der DS-Modus der Konsole hat ein Problem. Wechsle zu MSET9.'] },
  { g: 'sb9', q: 'Failed to open SafeB9SInstaller.bin', a: ['Die Datei fehlt oder liegt falsch. Kopiere `SafeB9SInstaller.bin` direkt auf die SD-Karte. Endung nicht doppelt anhängen.'] },
  { g: 'sb9 soundhax ssloth', q: 'Failed to mount the SD card! / MicroSD Card - init failed', a: [FORMAT + ' Nimm dafür guiformat. MiniTool Partition Wizard und das HP-Tool machen Probleme.', 'Hilft das nicht, probiere eine andere Karte.'] },
  { g: 'sb9', q: 'SigHaxed FIRM - File not found / invalid FIRM', a: ['Lade boot9strap neu und lege `boot9strap.firm` und `boot9strap.firm.sha` in den Ordner `boot9strap`. Prüfe auch, ob der Ordner richtig geschrieben ist.'] },
  { g: 'sb9', q: 'Secret Sector - File not found', a: ['Es fehlt `secret_sector.bin` im Ordner `boot9strap`. Den Download findest du auf der [offiziellen Hilfeseite](' + G + 'troubleshooting).'] },
  { g: 'finalize', q: 'System-Update klappt nicht', a: ['Bei Pretendo: mit Nimbus zurück zu Nintendo wechseln.', 'DNS auf „Automatisch“ stellen, näher an den Router gehen, WLAN neu einrichten oder einen Hotspot nehmen.', 'Update im Safe Mode versuchen: {L} + {R} + {Oben} + {A} beim Einschalten.', 'Manchmal sind auch die Server von Nintendo gestört. Dann später noch einmal.'] },
  { g: 'finalize', q: 'Error #02: Missing essential.exefs', a: ['Konsole aus, mit gehaltenem {Start} einschalten und bei der Frage nach dem Backup **ja** wählen.'] },
  { g: 'finalize', q: 'Error #04: No space / Error #06', a: ['Für die Sicherung brauchst du 1,3 GB frei.', 'Verschiebe `Nintendo 3DS` auf den Computer, führe das Skript bis zur Sicherung aus und kopiere `/gm9/backups/` auf den Computer.', 'Lösche die `sysnand`-Dateien von der Karte, kopiere `Nintendo 3DS` zurück und starte das Skript noch einmal.', 'Bei genug Platz und Error #06: Karte mit [H2testw](' + G + 'h2testw-(windows)) auf Fehler prüfen.'] },
  { g: 'finalize', q: 'Information #05: No title database', a: ['{A} drücken, die angezeigte Tastenfolge eingeben und normal weitermachen.'] },
  { g: 'finalize', q: 'Information #17: Duplicate NAND backup', a: ['Mit {B} abbrechen, dann {R} + {Start} zum Ausschalten.', '`/gm9/backups/` auf den Computer kopieren und von der Karte löschen.', '`Nintendo 3DS` zurückkopieren, falls verschoben, und das Skript erneut starten.'] },
  { g: 'finalize', q: 'Error #18: MSET9 detected', a: ['MSET9 wurde nicht entfernt. Das Skript bietet an, das zu erledigen. Folge den Hinweisen.'] },
  { g: 'finalize', q: 'Error #22 / Information #23: finalize.romfs', a: ['#22: Datei ist beschädigt, neu laden und ersetzen.', '#23: Datei liegt falsch. Mit {A} darf das Skript sie selbst verschieben.'] },
  { g: 'finalize', q: 'Error #12 oder #24: SD is write-protected', a: ['Der Schieber an der SD-Karte muss oben stehen.'], img: 'sdlock.png' },
  { g: 'start', q: 'Weiße LED, dann geht die Konsole wieder aus', a: ['Die Konsole findet keine `boot.firm`, weder auf der SD-Karte noch im internen Speicher.', BOOTFIX] },
  { g: 'start', q: 'Magentafarbene (rosa) LED, dann geht die Konsole wieder aus', a: ['Auf der SD-Karte fehlt `boot.firm`, und die Kopie im internen Speicher ist beschädigt.', BOOTFIX, RAM] },
  { g: 'start', q: 'Rote LED, dann geht die Konsole wieder aus', a: ['`boot.firm` ist auf der SD-Karte und im internen Speicher beschädigt.', BOOTFIX, 'Passiert das immer wieder, prüfe die Karte auf Fehler' + (NATIVE_APP ? ' (oben unter „SD-Karte“, **Karte testen**).' : ' mit [H2testw](' + G + 'h2testw-(windows)).'), RAM] },
  { g: 'start', q: 'Schwarzer Bildschirm, das blaue Licht bleibt an', a: ['Schalte die Konsole aus, stecke die SD-Karte neu ein und schalte wieder ein.', 'Hilft das nicht: Nimm die Spielkarte heraus, schalte ein und warte bis zu zehn Minuten.', 'Hilft das nicht: Benenne auf der SD-Karte den Ordner `Nintendo 3DS` in `Nintendo 3DS_BACKUP` um und starte noch einmal. Startet die Konsole jetzt, liegt es am Inhalt dieses Ordners.', 'Danach kannst du das Update im Safe Mode versuchen: Halte {L} + {R} + {Oben} + {A} beim Einschalten.', 'Der letzte Weg ist [CTRTransfer](' + G + 'ctrtransfer). Frag vorher auf [Discord](' + DISCORD + ') nach.'] },
  { g: 'start', q: 'Blauer Bildschirm: BOOTROM ERROR', a: ['Warte zuerst fünf Minuten. Manchmal ist es nur ein Startbild, das wie ein Fehler aussieht.', 'Bleibt es dabei, lässt sich die Konsole meist nur noch mit einer ntrboot-Karte retten, oder die Hardware ist defekt. Frag auf [Discord](' + DISCORD + ') nach.'] },
  { g: 'start', q: 'Failed to apply 1 FIRM patch(es) / Current process: pm', a: ['Luma3DS ist zu alt für deine Systemversion.', BOOTFIX] },
  { g: 'start', q: 'Unable to mount CTRNAND or load the CTRNAND FIRM', a: ['Dafür gibt es mehrere Ursachen. Meist hilft [CTRTransfer](' + G + 'ctrtransfer). Frag vorher auf [Discord](' + DISCORD + ') nach.'] },
  { g: 'start', q: 'Knacken und kurzes Aufleuchten beim Einschalten', a: ['Das ist ein Defekt an der Hardware, zum Beispiel ein loses Kabel der Beleuchtung. Mit Dateien auf der SD-Karte lässt sich das nicht beheben.'] },
  { g: 'start', q: 'Spiele oder Programme fehlen im HOME-Menü', a: ['Halte beim Einschalten {Select} und lies die gelbe Schrift auf dem unteren Bildschirm.', '**Booted from CTRNAND via B9S:** Die Konsole liest die SD-Karte nicht. Stecke sie neu ein. Hilft das nicht, erneuere `boot.firm`, formatiere die Karte neu oder prüfe sie auf Fehler.', '**Booted from SD via B9S:** Die Karte wird gelesen. Dann fehlt meist nur die Titelliste. Lösche nichts, sondern folge der [Wiki-Seite](https://wiki.hacks.guide/wiki/3DS:Missing_Titles).', 'Ist MSET9 noch aktiv, sind die Spiele nur versteckt. Entferne es.'] },
  { g: 'start', q: 'DS-Spiele starten nicht oder sind durch Flipnote Studio ersetzt', a: ['Lade [TWLFix-CFW](https://github.com/MechanicalDragon0687/TWLFix-CFW/releases/latest) (die `.3dsx`-Datei) und lege sie auf der SD-Karte in den Ordner `3ds`.', 'Starte sie über den Homebrew Launcher und drücke {A}, danach {Start}.', 'Mach dann in den Systemeinstellungen ein System-Update. Es lädt die fehlenden Teile neu.'] },
];
const HELP_GROUPS = { start: 'Nach dem Modden', mset9: 'MSET9', soundhax: 'Soundhax', ssloth: 'SSLoth-Browser', skater: 'super-skaterhax', sb9: 'SafeB9SInstaller', finalize: 'Einrichten' };

/* ---------- „Was siehst du gerade?“ ----------
   Je Schritt: [Bild, Beschriftung, Antwort, Knopf]. Die Antwort ist Text oder { help: Titel aus HELP }.
   Knöpfe: next = Schritt geschafft, skip = Custom Firmware ist schon da, files = Dateien noch einmal
   kopieren, plan = Methode ändern, sd = Werkzeuge, sonst die id eines Schritts. */
const RETRY = 'Halte {Power}, bis die Konsole ausgeht, und probiere es noch einmal.';
const HAS_CFW = ['luma', 'Luma3DS-Menü', 'Auf deiner Konsole ist schon **Custom Firmware**. Ändere im Menü nichts und drücke {Start}. Die Konsole speichert und startet neu. Den Rest dieses Teils brauchst du dann nicht.', 'skip'];
const GOT_SB9 = ['sb9', 'SafeB9SInstaller', 'Geschafft. Genau so soll es aussehen.', 'next'];
const RED_SB9 = ['sb9red', 'SafeB9SInstaller mit roter Schrift', 'Erzwinge nichts. Meist fehlt eine Datei oder liegt am falschen Ort. Schalte die Konsole mit {Power} aus und kopiere die Dateien noch einmal.', 'files'];
const SEE = {
  'neu-umzug': [['home', 'HOME-Menü', 'Gut. Lass die Konsole noch etwa eine Minute an, dann legt sie ihren Ordner auf der Karte an.', 'next'], HAS_CFW,
    ['nosd', 'Meldung zur SD-Karte', 'Die Konsole kann die Karte nicht lesen. Stecke sie neu ein. Hilft das nicht, formatiere sie noch einmal als FAT32.', 'sd']],
  'sh-run': [GOT_SB9, HAS_CFW, ['noplay', 'Datei lässt sich nicht abspielen', { help: 'Could not play' }, 'files'], ['frozen', 'Standbild in der Sound-App', 'Das ist normal, es klappt oft erst nach mehreren Versuchen. ' + RETRY],
    ['closed', 'Die Software wurde beendet', { help: 'An error has occurred, forcing the software to close' }, 'files'], ['color', 'Rot, lila oder rosa', { help: 'Rot, lila oder rosa mit Weiß nach Soundhax' }]],
  'ss-run': [GOT_SB9, HAS_CFW, ['update', 'Update-Aufforderung', { help: 'Update-Aufforderung beim Öffnen des Browsers' }, 'proxy-an'], ['green', 'Grün oder abgestürzt', { help: 'Grüner Bildschirm oder Absturz beim QR-Code' }],
    ['closed', 'Schwarz mit Fehlertext', { help: 'Schwarzer Bildschirm: An error has occurred' }, 'files'], ['color', 'Rot, lila oder rosa', { help: 'Rot, lila oder rosa mit Weiß im Browser' }]],
  'sc-lr': [['camera', 'Kamera', 'Passt, die Schultertasten funktionieren.', 'next'], HAS_CFW, ['home', 'Nur das HOME-Menü', 'Drücke {L} und {R} noch einmal wirklich gleichzeitig. Öffnet sich die Kamera nie, geht diese Methode bei dir nicht.', 'plan']],
  'sc-run': [GOT_SB9, HAS_CFW, ['e003', 'Fehler 003-1099', 'Das ist richtig so. Tippe auf **OK** und warte.'], ['home', 'HOME-Menü', 'Du hast die Tasten zu früh losgelassen. Schalte die Konsole aus und halte {L} + {R} + {Oben} + {A}, bis das Update-Menü erscheint.'],
    ['black', 'Schwarz oder Standbild', RETRY]],
  'sk-region': [['home', 'HOME-Menü', 'Gut. Öffne jetzt die Systemeinstellungen und folge den Punkten oben.'], HAS_CFW],
  'sk-run': [GOT_SB9, HAS_CFW, ['hbl', 'The Homebrew Launcher', 'Gut. Starte jetzt **nimdsphax** aus der Liste.'], ['white', 'Weißes Fenster mit Fehler', 'Reiner Zufall. Stelle in den Systemeinstellungen eine andere Sprache ein und setze den Browser noch einmal zurück.', 'sk-browser'],
    ['color', 'Gelb, rot oder grün', 'Schalte die Konsole mit {Power} aus und setze den Browser noch einmal zurück.', 'sk-browser'], ['closed', 'Schwarz mit Fehlertext', 'Die Dateien liegen nicht direkt auf der SD-Karte. Kopiere sie noch einmal.', 'files']],
  'm9-mii': [['mii', 'Mii-Maker', 'Gut. Geh zurück ins HOME-Menü und mach mit dem Zurücksetzen der Software weiter.'], ['home', 'HOME-Menü ohne meine Spiele', 'Das ist Absicht. Deine Spiele kommen zurück, sobald MSET9 am Ende entfernt wird.'], HAS_CFW],
  'm9-open': [['nosd', 'Meldung, dass die SD-Karte fehlt', 'Das ist richtig. Lass die Konsole an und berühre nichts.', 'next'], ['home', 'HOME-Menü', 'Du bist aus den Einstellungen herausgekommen. Stecke die Karte wieder ein und fange diesen Schritt von vorn an.'], HAS_CFW],
  'm9-inject': [GOT_SB9, ['red', 'Roter Bildschirm', { help: 'Roter Bildschirm nach dem Einstecken der SD-Karte' }], ['load', 'Lädt endlos', { help: 'Systemeinstellungen laden endlos nach dem Einstecken' }],
    ['closed', 'An exception occurred', { help: 'An exception occurred nach dem Auslösen' }], HAS_CFW],
  b9s: [['sb9', 'Tastenfolge auf dem oberen Bildschirm', 'Gut. Gib sie ein und warte, bis alles fertig ist. Drücke dann {A}.'], RED_SB9, ['luma', 'Luma3DS-Menü', 'boot9strap ist installiert. Der nächste Schritt erklärt das Menü.', 'next'],
    ['home', 'HOME-Menü', 'Hast du die Tastenfolge schon eingegeben? Dann prüfe es: Schalte die Konsole aus und halte beim Einschalten {Select}. Kommt das Luma3DS-Menü, geh weiter. Sonst wiederhole den Schritt davor.']],
  luma: [['luma', 'Luma3DS-Menü', 'Richtig. Ändere nichts und drücke {Start}.', 'next'], ['home', 'HOME-Menü', 'Gut, die Einstellungen sind schon gespeichert.', 'next'],
    ['black', 'Schwarz, die Konsole geht wieder aus', 'Auf der Karte fehlt `boot.firm`. Kopiere die Dateien noch einmal.', 'files']],
  'up-run': [['sb9', 'Tastenfolge auf dem oberen Bildschirm', 'Gut. Gib sie ein und warte, bis alles fertig ist.'], RED_SB9, ['luma', 'Luma3DS-Menü', 'Die Karte enthält noch die alte `boot.firm`. Kopiere die Dateien noch einmal.', 'files']],
  'f-update': [['uptodate', 'System ist aktuell', 'Passt, dann ist hier nichts mehr zu tun.', 'next'], ['luma', 'Luma3DS-Menü', 'Ändere nichts und drücke {Start}. Danach kommt das HOME-Menü.'], ['errcode', 'Fehlermeldung beim Update', { help: 'System-Update klappt nicht' }]],
  'f-rosalina': [['rosalina', 'Rosalina-Menü', 'Gut. Mach mit den Punkten oben weiter.'], ['home', 'Nur das HOME-Menü', 'Halte zuerst {L} und {Unten} und drücke dann {Select}. Ist eine der Tasten kaputt, hilft die andere Tastenkombination.'],
    ['luma', 'Luma3DS-Menü', 'Das ist das falsche Menü, es kommt nur beim Einschalten. Drücke {Start} und versuche es im HOME-Menü noch einmal.']],
  'f-helper': [['gm9', 'GodMode9', 'Geschafft.', 'next'], ['home', 'HOME-Menü', 'Entweder war {X} nicht früh genug gedrückt oder der Einrichtungshelfer liegt falsch. Versuche es noch einmal. Klappt es wieder nicht, kopiere die Dateien neu.', 'f-files'],
    ['luma', 'Luma3DS-Menü', 'Drücke {Start} und schalte die Konsole wieder aus. Halte beim Einschalten nur {X}, nicht {Select}.']],
  'f-script': [['setup', 'Setup complete!', 'Geschafft. Drücke {A}, die Konsole geht aus.', 'next'], ['gm9', 'GodMode9 mit [root]', 'Hier beginnt der Schritt. Drücke {Home} und wähle **Scripts...**, dann **finalize**.'],
    ['space', 'Error #04 oder #06', { help: 'Error #04: No space / Error #06' }], ['info5', 'Information #05', { help: 'Information #05: No title database' }], ['info17', 'Information #17', { help: 'Information #17: Duplicate NAND backup' }],
    ['err18', 'Error #18', { help: 'Error #18: MSET9 detected' }], ['err22', 'Error #22 oder #23', { help: 'Error #22 / Information #23: finalize.romfs' }]],
};
/* Was sich geändert hat, neueste Version zuerst. Das Programm zeigt es nach einem Update. */
const NEWS = {
  '1.1.1': [
    '**Karten neu einteilen:** Falsch eingeteilte SD-Karten bringt der Assistent beim Formatieren jetzt selbst in Ordnung.',
    '**Einfacher Modus:** Oben im Menü blendest du alles aus, was du zum Modden nicht brauchst.',
    '**Neuigkeiten:** Nach jedem Update steht hier kurz, was neu ist.',
    '**Fehler melden:** Der Link auf GitHub füllt Modell, Version und Schritt schon für dich aus.',
  ],
  '1.1.0': [
    '**Rettung:** Hilfe, wenn die Konsole nicht mehr startet.',
    '**Spielstände, Screenshots und Designs:** vom Computer aus sichern, ansehen und hinzufügen, auch über WLAN.',
    '**Online spielen:** bereitet die Karte für Pretendo vor.',
    '**Homebrew:** zeigt veraltete Programme auf der Karte.',
  ],
};
