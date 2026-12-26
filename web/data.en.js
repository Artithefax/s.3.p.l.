/* Inhalt des Assistenten. Deutsche Bearbeitung der Anleitung von 3ds.hacks.guide
   (Copyright (C) 2024 Nintendo Homebrew, MIT-Lizenz).
   Schreibweise in Texten: **fett**, `Dateiname`, [Text](https://...), {A} = Taste.
   Ein Schritt ist ein Text oder [Text, Hinweis, Hinweis ...]. */
const G = 'https://3ds.hacks.guide/';
const DISCORD = 'https://discord.gg/MWxPgEp';

const DL = {
  luma: ['Luma3DS', 'https://github.com/LumaTeam/Luma3DS/releases/latest', 'Take the file `Luma3DSv….zip`, not “Source code”'],
  b9s: ['boot9strap 1.4', 'https://github.com/SciresM/boot9strap/releases/download/1.4/boot9strap-1.4.zip', 'Downloads right away as a `.zip`'],
  sb9: ['SafeB9SInstaller', 'https://github.com/d0k3/SafeB9SInstaller/releases/download/v0.0.7/SafeB9SInstaller-20170605-122940.zip', 'Downloads right away as a `.zip`'],
  otherapp: ['universal-otherapp', 'https://github.com/TuxSH/universal-otherapp/releases/latest', 'Take the file `otherapp.bin`'],
  mset9: ['MSET9', 'https://github.com/hacks-guide/MSET9/releases/latest', 'Take the MSET9 `.zip`, not “Source code”'],
  python: ['Python 3', 'https://www.python.org/downloads/', 'From python.org, **not** from the Microsoft Store'],
  helper: ['x_finalize_helper.firm', 'https://github.com/hacks-guide/finalize/releases/latest/download/x_finalize_helper.firm', 'Downloads right away'],
  romfs: ['finalize.romfs', 'https://github.com/hacks-guide/finalize/releases/latest/download/finalize.romfs', 'Downloads right away, about 17 MB'],
  gui: ['guiformat', 'https://nintendohomebrew.com/guiformat', 'Also formats cards of 64 GB and more as FAT32'],
};

const METHODS = {
  soundhax: { name: 'Soundhax', page: 'installing-boot9strap-(soundhax)', why: 'For all models up to version 11.3. A prepared music file starts the installer.' },
  ssloth: { name: 'SSLoth browser', page: 'installing-boot9strap-(ssloth-browser)', why: 'For 11.4 to 11.13 (Europe, USA, Korea). The internet browser starts the installer.' },
  safecerthax: { name: 'safecerthax', page: 'installing-boot9strap-(safecerthax)', why: 'For Old models up to 11.14. The console\'s Safe Mode starts the installer.' },
  skater: { name: 'super-skaterhax', page: 'installing-boot9strap-(super-skaterhax)', why: 'For New models from 11.15 (Europe, USA, Korea). Runs in the browser, but does not always work on the first try.' },
  mset9: { name: 'MSET9', page: 'installing-boot9strap-(mset9)', why: 'For all models from 11.4. Needs Python on the computer, but is very reliable.' },
};

/* Gleiche Regeln und gleiche Reihenfolge wie die Auswahl auf 3ds.hacks.guide */
const MAX_MINOR = { 1: 1, 2: 2, 3: 1, 4: 5, 5: 1, 6: 4, 7: 2, 8: 1, 9: 9, 10: 7, 11: 17 };
const SSL_UE = { 4: 37, 5: 38, 6: 39, 7: 40, 8: 41, 9: 42, 10: 43, 11: 43, 12: 44, 13: 45 };
const SSL_K = { 9: 36, 10: 37, 12: 38, 13: 39 };
const SSL_K_NEW = { 4: 33, 5: 34, 6: 35, 7: 35, 8: 35, ...SSL_K };

function parseVersion(text, model) {
  const m = /^\s*(ver|sys|emu)?\.?\s*(\d{1,2})\.(\d{1,2})\.(\d)\s*-\s*(\d{1,2})\s*([EUJKCT])\s*$/i.exec(text || '');
  if (!m) return { err: 'Please type everything that comes after “Ver.”, for example 11.17.0-50E.' };
  const v = { prefix: (m[1] || 'ver').toLowerCase(), major: +m[2], minor: +m[3], nver: +m[5], region: m[6].toUpperCase() };
  v.text = `${v.major}.${v.minor}.${m[4]}-${v.nver}${v.region}`;
  if (v.prefix !== 'ver') return { ...v, cfw: true };
  if (!(v.major in MAX_MINOR) || v.minor > MAX_MINOR[v.major]) return { err: 'This system version does not exist. Please check again.' };
  if (model === 'new' && 'CT'.includes(v.region)) return { err: 'There are no New models with region C or T. Check the model and the letter.' };
  if (v.major === 11 && v.minor === 17 && 'KCT'.includes(v.region)) return { err: '11.17 does not exist for this region. Check the version and the letter.' };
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
const TO_PC = 'Put the SD card into the computer.';
const TO_3DS = ['Safely eject the SD card on the computer and put it back into the console.', 'Windows: right-click the drive, then “Eject”.'];
const OFF = 'Turn the console off.';
const INSTALL = (help, extra = []) => ({
  id: 'b9s', t: 'Install boot9strap', at: '3ds', screen: 'SafeB9SInstaller', help,
  steps: [
    ['Enter the key combination shown on the top screen.', 'It starts the installation. Do not turn the console off now.', ...extra],
    'Wait until the installation is finished, then press {A}. The console restarts.',
  ],
  info: 'Is there **red text** at the bottom and no key combination asked for? Then do not force anything. Look up the message under “Help” instead.',
});
const LUMA = {
  id: 'luma', t: 'Set up Luma3DS', at: '3ds', press: ['start'], screen: 'Luma3DS configuration',
  steps: [
    ['The console now shows the Luma3DS configuration menu. **Leave everything as it is.**', 'White notification LED and the console turns off again? Then `boot.firm` from the Luma3DS `.zip` is missing from the top level of the SD card.'],
    'Press {Start}. The console saves and restarts.',
  ],
  ok: 'Your console now runs custom firmware. The HOME Menu still looks the same as always.',
};
const B9FILES = [
  'On the SD card, create a folder named `boot9strap`.',
  'Copy `boot9strap.firm` and `boot9strap.firm.sha` from the boot9strap `.zip` into this folder.',
  'Copy `SafeB9SInstaller.bin` from the SafeB9SInstaller `.zip` to the top level of the SD card.',
];
const PROXY_PATH = 'Go to **Internet Settings** › **Connection Settings**, tap your connection and then **Change Settings**.';
const proxyOn = why => ({
  id: 'proxy-an', t: 'Turn the proxy on', at: '3ds', must: true, screen: 'ssloth.nintendohomebrew.com\nPort 8080', img: ['set-proxy.png'],
  warn: why, help: ['ssloth'],
  steps: [
    'Open **System Settings**. The console must already be connected to your Wi-Fi.',
    PROXY_PATH,
    'Use the arrow to move right and open **Proxy Settings**.',
    'Choose **Yes** and then **Detailed Setup**.',
    'Enter `ssloth.nintendohomebrew.com` as the proxy server and `8080` as the port.',
    'Tap **OK**, then **Save**, and start the connection test. It must succeed.',
  ],
});
const PROXY_OFF = {
  id: 'proxy-aus', t: 'Turn the proxy off again', at: '3ds', must: true, img: ['set-proxy.png'],
  steps: [
    'Open **System Settings**.', PROXY_PATH,
    'Use the arrow to move right, open **Proxy Settings** and choose **No**.',
    'Tap **OK**, then **Save**, and start the connection test.', OFF,
  ],
};
const runMset9 = c => c.os === 'win'
  ? ['Open the SD card in Explorer and double-click `MSET9-Windows` (or `MSET9-Windows.bat`).']
  : c.os === 'mac' ? ['Open the SD card in Finder and double-click `MSET9-macOS.command`.', 'Enter your password if you are asked for it.']
  : ['Open the SD card in the file manager, then double-click `MSET9` (or `MSET9-Linux.desktop`) on your **desktop**.', 'The file does not start from the SD card. Alternatively, change to the SD card in a terminal and run `python3 mset9.py`.'];
const pickNum = c => `Type **${mset9Number(c.v, c.model)}** and press Enter. That stands for ${c.model === 'new' ? 'New' : 'Old'} 3DS/2DS, ${c.v.minor >= 8 ? '11.8 to 11.17' : '11.4 to 11.7'}.`;

/* ---------- Kapitel ---------- */
const newCard = c => [
  ...(NATIVE_APP ? [{ id: 'neu-alt', t: 'Back up the old SD card', at: 'pc', press: ['sd'], tool: 'backup', steps: [] }] : []),
  { id: 'neu-format', t: 'Format the new SD card', at: 'pc', screen: 'FAT32', tool: 'format', must: true, dl: !NATIVE_APP && c.os === 'win' ? ['gui'] : [], steps: [
    ['Put the new SD card into the computer.', 'Unplug other memory cards, USB sticks and external drives first. That way you cannot mix anything up.'],
    ...(NATIVE_APP ? [['Check the name and size of the card above and format it.', 'If it says that the card is already fine, you can skip this.']]
      : c.os === 'win' ? [['Format the card as FAT32 with guiformat.', '“Allocation unit size”: 32768 up to 64 GB, 65536 for larger cards.', 'Watch the drive letter closely. Everything on the selected drive will be erased.']]
      : [['Format the card as FAT32 with MBR.', `Guide for [macOS](${G}formatting-sd-(mac)) and [Linux](${G}formatting-sd-(linux)). Cards up to 32 GB are often fine out of the box.`]])],
    warn: 'Formatting **erases everything on the card**.' },
  { id: 'neu-umzug', t: 'Move the old card, insert the new one', at: '3ds', press: ['sd', 'power'], img: ['sdroot.png'], steps: [
    ['Did you have a different card in the console before? Then copy its **entire contents** to the new card now.', 'Best done through a folder on the computer. Keep that folder as a backup.', 'If you had none, skip this.'],
    'Turn the console off and insert the new card.',
    ['Turn the console on, wait for the HOME Menu and leave it on for about another minute.', 'It creates the `Nintendo 3DS` folder during this time. You cannot continue without it.'],
    'Turn the console off again and put the card into the computer.',
    'The `Nintendo 3DS` folder is now visible on the card.'],
    info: 'From here on, “top level of the SD card” always means: next to the `Nintendo 3DS` folder, not inside it.' },
];
const prep = c => ({
  name: 'SD card', cards: [
    { id: 'start', t: 'Get everything ready', at: 'pc', steps: [
      `Your console, ideally plugged into its charger.`,
      ...[c.card === 'new' ? ['The new SD card.', 'From now on you only use this card. If a different one was in the console so far, keep it at hand. Its contents will be moved in a moment.', 'Be careful with very cheap cards from online marketplaces. There are many fakes.', 'Good brands are Samsung, Kingston, Lexar or PNY. The guide currently advises against buying new SanDisk cards because of quality problems. A real SanDisk is still better than a fake.'] : ['The SD card that is already in the console.', 'Stick to this one card. The contents of two cards cannot be merged later.']].map(x => [...x, '2 to 128 GB is good. You need at least 1.5 GB of free space.', c.model === 'new' ? 'On the New 3DS and New 3DS XL, the microSD card sits under the back plate. You need a small Phillips screwdriver (JIS 00) for that.' : 'A microSD card in an SD adapter works just as well.']),
      'A card reader for the computer.',
    ], info: 'A word on the risk: files in the wrong place do not break the console. But do not skip steps, and do not turn it off while an installation is running.' },
    ...(c.card === 'new' ? newCard(c) : [{ id: 'backup', t: 'Back up and check the SD card', at: 'pc', press: ['sd'], img: c.os === 'win' ? ['sdroot.png', 'windows-11-file-extensions.png'] : ['sdroot.png'], dl: c.os === 'win' ? ['gui'] : [], steps: [
      OFF, TO_PC,
      ['Copy the entire contents of the SD card into a folder on the computer.', 'The `Nintendo 3DS` folder matters most. It holds your games and saves.'],
      c.os === 'win'
        ? ['Right-click the drive › **Properties**: “File system” must say **FAT32**.', 'If it says exFAT or NTFS, format the card with guiformat **after the backup**: 32768 for 64 GB, 65536 for larger cards. Then copy everything back.', 'Watch the drive letter closely when formatting, or you will erase the wrong drive.']
        : [`Check that the card is formatted as **FAT32** with **MBR**.`, `If not, follow the guide for [macOS](${G}formatting-sd-(mac)) or [Linux](${G}formatting-sd-(linux)).`],
      ...(c.os === 'win' ? [['Turn on file extensions in Explorer: **View** › **Show** › **File name extensions**.', 'This lets you see whether a file is really called `boot.firm`. On Windows 10 it is the checkbox in the “View” tab.']] : []),
    ], info: 'From here on, “top level of the SD card” always means: next to the `Nintendo 3DS` folder, not inside it. Extract ZIP files with Explorer or 7-Zip. **WinRAR** is known to cause problems here.' }]),
  ],
});

const EXPLOIT = {
  soundhax: c => [
    { id: 'sh-files', t: 'Files for the SD card', at: 'pc', dl: [['Soundhax for your console', soundhaxFile(c.v, c.model), 'If the browser plays the file, save it with Ctrl+S'], 'otherapp', 'luma', 'b9s', 'sb9'], check: 'soundhax', img: ['soundhax-root-layout.png', 'boot9strap-folder.png'], steps: [
      'Copy the Soundhax file (`.m4a`) to the top level of the SD card.', 'Copy `otherapp.bin` to the top level of the SD card.',
      'Copy the entire contents of the Luma3DS `.zip` to the top level of the SD card.', ...B9FILES] },
    { id: 'sh-run', t: 'Play Soundhax', at: '3ds', screen: '<3 nedwill 2016', img: ['soundhax-launch.png'], help: ['soundhax'], steps: [
      TO_3DS, 'Turn the console on and open **Nintendo 3DS Sound**.',
      ['If a bird explains the app to you, click through all tips, close the app and open it again.', 'Otherwise the tips come back every time you start it.'],
      ['Go to `/SDCARD` and play **<3 nedwill 2016**.', 'It can take up to 10 tries. If the console freezes, hold {Power} until it turns off and try again.'],
      'It worked if **SafeB9SInstaller** appears.'] },
    INSTALL(['sb9', 'soundhax']), LUMA],

  ssloth: c => [
    { id: 'ss-files', t: 'Files for the SD card', at: 'pc', dl: ['otherapp', 'luma', 'b9s', 'sb9'], check: 'ssloth', img: ['ssloth-root-layout.png', 'boot9strap-folder.png'], steps: [
      ['Copy `otherapp.bin` to the top level of the SD card and rename the file to `arm11code.bin`.', 'If you do not see the `.bin` extension, do not add it either.'],
      'Copy the entire contents of the Luma3DS `.zip` to the top level of the SD card.', ...B9FILES, TO_3DS] },
    proxyOn('Without this proxy the console wants to update. After that, this method no longer works.'),
    { id: 'ss-run', t: 'Open the exploit page', at: '3ds', press: ['L', 'R'], screen: 'zoogie.github.io\n/web/nbhax/', img: ['qr-nbhax.png'], help: ['ssloth'], steps: [
      ['In the HOME Menu, press {L} and {R} at the same time. The camera opens.', 'If that does not work, open the internet browser and enter `https://zoogie.github.io/web/nbhax/`.'],
      ['Tap the QR symbol and scan the code shown here on the page.', 'If you get error code 012-1511, 032-1809 or 032-1820, press {A} and allow the connection.'],
      'Tap **PROCEED TO HAXX**.', 'It worked if **SafeB9SInstaller** appears.'],
      warn: 'Does the console ask you to update? **Stop, do not agree.** Go back one step and set up the proxy again.' },
    INSTALL(['sb9', 'ssloth']), LUMA, PROXY_OFF],

  safecerthax: c => [
    { id: 'sc-lr', t: 'Test the shoulder buttons', at: '3ds', press: ['L', 'R'], steps: [
      'Turn the console on and wait for the HOME Menu.', 'Press {L} and {R} at the same time. The camera must open.', OFF],
      info: canMset9(c.v) ? 'The camera does not open? Then this method will not work for you. Switch to MSET9 above under “Change console”.' : 'The camera does not open? Then this method will not work for you. Ask on [Discord](' + DISCORD + ').' },
    { id: 'sc-files', t: 'Files for the SD card', at: 'pc', dl: ['luma', 'b9s', 'sb9'], check: 'safecerthax', img: ['safecerthax-root-layout.png', 'boot9strap-folder.png'], steps: [
      TO_PC, 'Copy the entire contents of the Luma3DS `.zip` to the top level of the SD card.', ...B9FILES, TO_3DS, 'Turn the console on.'] },
    proxyOn('This step is required. Without the proxy, the console may really install an update in the next step.'),
    { id: 'sc-run', t: 'Start Safe Mode', at: '3ds', press: ['L', 'R', 'up', 'A', 'power'], screen: 'System Update', help: ['sb9'], steps: [
      'Turn the console off.',
      ['Hold {L} + {R} + {Up} + {A} and turn the console on while holding them.', 'Keep holding until the update menu appears.'],
      ['Tap **OK** and accept the terms.', 'There is no real update. This is part of the exploit.'],
      'After a while, error **003-1099** appears. That is correct. Tap **OK**.',
      ['It worked if **SafeB9SInstaller** appears.', 'If it crashes or freezes: turn the console off with {Power} and repeat this step.']] },
    INSTALL(['sb9']), LUMA, PROXY_OFF],

  skater: c => {
    const land = { E: '**United Kingdom**, then **Do Not Set**', U: '**United States**, then **Do Not Set**', K: '**대한민국**, then **설정하지 않음**' }[c.v.region];
    const url = 'https://skater.686178.xyz/go/' + (c.v.region === 'K' ? 'korea' : 'super');
    return [
      { id: 'sk-files', t: 'Files for the SD card', at: 'pc', dl: [['super-skaterhax for your console', skaterFile(c.v), 'Matches ' + c.v.text]], check: 'skater', img: ['skater-root-layout.png'], steps: [
        ['Copy the entire contents of the super-skaterhax `.zip` to the top level of the SD card.', 'Overwrite existing files.', 'If the download does not start, get the file for your region and version from [skater.nintendohomebrew.com](https://skater.nintendohomebrew.com).'], TO_3DS] },
      { id: 'sk-region', t: 'Set country and time', at: '3ds', img: ['skater-lang.png'], steps: [
        'Turn the console on and open **System Settings** › **Other Settings**.',
        ['Open **Profile** › **Region Settings**.', 'You can confirm a warning about the Nintendo Network ID with OK.'],
        ['Choose ' + land + '.', 'This improves the success rate. You will set it back at the end.'],
        'Under **Date & Time**, set today\'s date and the current time.', 'Leave System Settings.'] },
      { id: 'sk-browser', t: 'Reset the browser and bookmark the page', at: '3ds', screen: url.replace('/go/', '\n/go/'), help: ['skater'], steps: [
        'Open the **Internet Browser** and tap {☰} at the bottom right.',
        ['Go to **Settings**, scroll down and choose **Reset Save Data**: delete everything and confirm.', 'The browser closes when you do this.'],
        'Open the browser again. Tap **Next**, choose **Google** and confirm twice with **OK**.',
        ['Tap the address bar at the top, enter `' + url + '` and open the page.', '“GO GO!” appears. **Do not tap it yet.**'],
        'Tap {☰} and choose **Add to Bookmarks**.',
        'Tap {☰} › **Settings** › **Delete Cookies** and confirm.'] },
      { id: 'sk-run', t: 'Start the exploit', at: '3ds', press: ['home'], screen: 'GO GO!', img: ['skater-popup.png'], help: ['skater'], steps: [
        'Press {Home} and open the browser again **immediately**.', 'Wait until the page has loaded completely and tap **GO GO!**',
        'Wait again until everything has loaded and press {A} to close the message.',
        ['**The Homebrew Launcher** appears.', '**White window with an error:** pure chance. Set a different language in System Settings and repeat from “Reset the browser”. Up to ten tries are normal.', '**Yellow screen:** turn off with {Power} and repeat from “Reset the browser”.', '**Black screen with “An error has occurred”:** the files are not at the top level of the SD card.', '**Only the word “Text”:** you have an Old model. Change the model above.'],
        ['Start **nimdsphax** from the list.', 'If the screen stays red or green: turn off with {Power} and repeat from “Reset the browser”.'],
        'It worked if **SafeB9SInstaller** appears.'],
        info: 'After ten failed tries it is worth switching to MSET9. You can do that above under “Change console”.' },
      INSTALL(['sb9', 'skater']), LUMA,
      { id: 'sk-back', t: 'Set the country back', at: '3ds', steps: ['Under **System Settings** › **Other Settings** › **Profile**, set your own country again. Also the language, if you changed it.'] }];
  },

  mset9: c => c.os === 'android' || c.os === 'ios' ? [
    { id: 'm9-mobil', t: 'MSET9 with ' + (c.os === 'ios' ? 'iPhone or iPad' : 'Android or ChromeOS'), at: 'pc', must: true, steps: [
      ['Follow the [official page for your device](' + G + 'installing-boot9strap-(mset9-' + (c.os === 'ios' ? 'cli-ios' : 'play-store') + ')).', 'How it works there depends heavily on the app, so this part is not rebuilt here.'],
      'boot9strap is installed and the Luma3DS menu appeared.', 'MSET9 has been removed again (last section of the page).'],
      info: 'After that, setup continues here. With a Windows, Mac or Linux computer, the assistant also guides you through this part.' }] : [
    { id: 'm9-files', t: 'MSET9 on the SD card', at: 'pc', dl: ['mset9', ...(c.os === 'linux' ? [] : ['python'])], check: 'mset9', img: ['mset9-root-layout.png'], help: ['mset9'], steps: [
      c.os === 'win' ? ['Install Python from python.org.', 'The version from the Microsoft Store does not work here.'] : ['Check in a terminal with `python3 -V` whether Python 3 is available.', 'If you see a version number, everything is fine. Otherwise install it from python.org.'],
      ['Copy the entire contents of the MSET9 `.zip` to the top level of the SD card.', 'Overwrite existing files.'],
      ...(c.os === 'linux' ? ['Move `MSET9-Linux.desktop` from the SD card to your desktop.'] : [])] },
    { id: 'm9-setup', t: 'Prepare MSET9', at: 'pc', screen: 'Enter: ' + mset9Number(c.v, c.model), img: ['mset9-select.png', 'mset9-setup-notcreated.png'], help: ['mset9'], steps: [
      runMset9(c), [pickNum(c), 'Check that the right model and version are shown afterwards.'],
      'Type **1** and Enter.', 'Read the notice and confirm again with **1** and Enter.', '**Created hacked ID1.** appears. Press Enter and the window closes.', TO_3DS],
      info: 'Your games now seem to be missing on the console. **That is intended.** They come back once you remove MSET9 at the end.' },
    { id: 'm9-mii', t: 'Open Mii Maker, create the database', at: '3ds', img: ['mii-welcome.png', 'database-reset.jpg'], help: ['mset9'], steps: [
      'Turn the console on.',
      ['Open **Mii Maker**. Not Mii Plaza.', 'Wait for the welcome screen and go back to the HOME Menu. If the normal Mii Maker appears right away, that is fine too.'],
      ['Open **System Settings** › **Data Management** › **Nintendo 3DS** › **Software** and choose **Reset**.', 'The console warns that software will be deleted. Your real data is not affected, because only the empty MSET9 profile is active right now.'],
      'Press {Power} briefly and tap **Power Off**.', TO_PC] },
    { id: 'm9-ready', t: 'Check status: “Ready”', at: 'pc', screen: 'Enter: ' + mset9Number(c.v, c.model), img: ['mset9-ready.png'], help: ['mset9'], steps: [
      runMset9(c), pickNum(c),
      ['The window says **Ready**.', 'If it says “Not ready”, type **2** and Enter. The program then tells you what is still missing.'],
      'Type **0** and Enter.', TO_3DS] },
    { id: 'm9-open', t: 'Open Extra Data, then touch nothing', at: '3ds', press: ['A', 'sd'], must: true, img: ['hover-settings.png', 'settings-extdata.png'], help: ['mset9'], steps: [
      ['Turn the console on. **System Settings** must be highlighted in the HOME Menu.', 'If not: move to it with the D-Pad, then turn the console off and on again.'],
      'Press {A} to open System Settings.',
      'Open **Data Management** › **Nintendo 3DS** › **Extra Data**.',
      '**From now on, do not press any button and do not touch the screen.**',
      ['Pull out the SD card. **The console stays on.**', 'The console reports that there is no SD card. That is correct.']],
      warn: 'You must follow this and the next step **exactly**. It is best to read both of them first.' },
    { id: 'm9-inject', t: 'Trigger MSET9', at: 'pc', press: ['sd'], screen: 'Do not press anything!', must: true, img: ['mset9-injected.png'], help: ['mset9'], steps: [
      'Put the SD card into the computer. The console stays on.', runMset9(c), pickNum(c),
      'Type **3** and Enter. **MSET9 successfully injected!** appears.', 'Press Enter to close the window and eject the card.',
      ['Put the SD card back into the console **without pressing a button or touching the screen**.', 'It worked if **SafeB9SInstaller** appears. Red screen or loading for more than 10 seconds: see Help.']] },
    INSTALL(['sb9', 'mset9'], ['The top is completely empty, but the bottom says “Crypto Status - all checks passed”? Then press blindly: {Left} {Down} {Right} {Up} {A}.']), LUMA,
    { id: 'm9-remove', t: 'Remove MSET9', at: 'pc', must: true, check: 'mset9weg', screen: '4, then 5', help: ['mset9'], steps: [
      'Turn the console off and put the SD card into the computer.', runMset9(c), pickNum(c),
      ['Type **4** and Enter. **Removed trigger file.** appears.', 'If the top already says “Ready” instead of “Injected”, skip this.'],
      ['Type **5** and Enter. **Successfully removed MSET9!** appears.', 'If you get “FileNotFoundError” instead, the solution is under Help.'],
      'Press Enter to close the window.'],
      warn: '**Do not skip** this step. Otherwise your games stay hidden and programs crash. The custom firmware stays installed.' }],

  restore: c => [
    { id: 'rs-luma', t: 'Update Luma3DS', at: 'pc', dl: ['luma'], check: 'restore', img: ['restoringcfw-root-layout.png'], steps: [
      OFF, TO_PC, ['Copy the entire contents of the Luma3DS `.zip` to the top level of the SD card.', 'These are `boot.firm`, `boot.3dsx` and the `config` folder. Overwrite existing files.'], TO_3DS,
      ['Turn the console on.', 'If the Luma3DS menu appears, press {Start}.']], ok: 'Luma3DS is now up to date on the SD card and in internal memory.' }],

  update: c => [
    { id: 'up-files', t: 'Installer on the SD card', at: 'pc', dl: ['sb9', 'b9s', 'luma'], check: 'update', img: ['updateb9s-root-layout.png'], steps: [
      OFF, TO_PC, B9FILES[0], B9FILES[1],
      ['Copy `SafeB9SInstaller.firm` from the SafeB9SInstaller `.zip` to the top level of the SD card and rename the file to `boot.firm`.', 'Replace an existing `boot.firm`.'], TO_3DS] },
    { id: 'up-run', t: 'Install boot9strap', at: '3ds', screen: 'SafeB9SInstaller', press: ['power'], help: ['sb9'], steps: [
      'Turn the console on. SafeB9SInstaller starts by itself.', 'Enter the key combination from the top screen and wait until everything is finished.',
      ['Hold {Power} until the console turns off.', 'Until the next step it only starts into the installer. That is normal.']] },
    { id: 'up-luma', t: 'Update Luma3DS', at: 'pc', check: 'restore', steps: [TO_PC, 'Copy the entire contents of the Luma3DS `.zip` to the top level of the SD card and replace everything.', TO_3DS, 'Turn the console on. If the Luma3DS menu appears, press {Start}.'] }],
};

const finish = c => ({
  name: 'Setup', cards: [
    { id: 'f-files', t: 'Copy the setup helper', at: 'pc', dl: ['helper', 'romfs'], check: 'finalize', img: ['finalizing-root-layout.png', 'finalizing-luma-payloads.png'], steps: [
      OFF, TO_PC, 'Copy `finalize.romfs` to the top level of the SD card.',
      'Open the `luma` folder and create the `payloads` folder in it if it is missing.', 'Copy `x_finalize_helper.firm` into the `payloads` folder.', TO_3DS] },
    { id: 'f-update', t: 'Update the system', at: '3ds', help: ['finalize'], steps: [
      'Turn the console on and open **System Settings** › **Other Settings**.',
      ['Move all the way to the right and start the **System Update**.', 'With custom firmware this is safe. “Your system is up to date” is fine too.', 'If there is an error: set DNS to “Auto-Obtain” and the proxy to “No”.']] },
    { id: 'f-rosalina', t: 'Set up sound and clock', at: '3ds', press: ['L', 'down', 'select'], screen: 'Rosalina menu', steps: [
      ['In the HOME Menu, press {L} + {Down} + {Select} at the same time. The Rosalina menu opens.', 'One of the buttons is broken? Put this [config.ini](https://3ds.hacks.guide/assets/config.ini) into the `luma` folder. Then {X} + {Y} works.'],
      'Choose **Miscellaneous options**.', 'Choose **Dump DSP firmware**, then press {B}.', 'Choose **Nullify user time offset**, then press {B}.', 'Press {B} until the menu is closed.'] },
    { id: 'f-helper', t: 'Start the setup helper', at: '3ds', press: ['X', 'power'], screen: 'GodMode9', help: ['finalize'], steps: [
      OFF,
      ['Hold {X} and turn the console on while holding it.', 'If the normal HOME Menu appears, the `payloads` folder is misspelled or the file is somewhere else.'],
      ['After a few seconds **GodMode9** starts. Answer the questions:', 'Language: choose **English** and press {A}.', 'Create the “Essential files backup”: **yes**, with {A}.', 'Correct the date and time: press {A} and set them.']] },
    { id: 'f-script', t: 'Run the “finalize” script', at: '3ds', press: ['home', 'A'], screen: 'Setup complete!', must: true, help: ['finalize'], steps: [
      'You see **[root]** and a list of drives. Press {Home}.', ['Choose **Scripts...**', 'Not “Lua scripts”.'], 'Choose **finalize**.',
      ['Follow the questions on the screen.', 'This installs the programs and creates a complete backup of the memory. It can take a while.', 'At “Information #05: No title database”, press {A} and enter the key combination shown.'],
      ['**Setup complete!** appears. Press {A} and the console turns off.', 'Without this message it did not work. In that case start GodMode9 by holding {Start} and run the script again.']] },
    { id: 'f-backup', t: 'Copy the backup to the computer', at: 'pc', press: ['sd'], must: true, steps: [
      TO_PC, ['Copy the `/gm9/backups/` folder to a safe place, ideally to a cloud as well.', 'It can rescue the console if something ever breaks. The files belong to this one console only.'],
      ['Then delete the two `SysNAND` files from the SD card if they are still there.', 'They need a lot of space. `essential.exefs` is small and can stay.'], TO_3DS] },
    { id: 'fertig', t: 'Done, your 3DS is ready', at: '3ds', end: true, screen: 'Done!', steps: [] },
  ],
});

function buildPlan(c) {
  const m = c.method;
  const ex = { name: METHODS[m] ? METHODS[m].name : m === 'update' ? 'boot9strap' : 'Luma3DS', cards: EXPLOIT[m](c) };
  const chapters = m === 'restore' || m === 'update' ? [ex, finish(c)] : [prep(c), ex, finish(c)];
  const cards = chapters.flatMap((ch, k) => ch.cards.map(x => ({ ...x, ch: k })));
  return { chapters, cards };
}

const APPS = [['FBI', 'installs programs in CIA format'], ['Homebrew Launcher', 'starts homebrew in 3DSX format'], ['Universal-Updater', 'app store for homebrew, directly over Wi-Fi'], ['Checkpoint', 'backs up and restores saves'], ['Anemone3DS', 'themes, splash screens and badges'], ['ftpd', 'access the SD card wirelessly over FTP'], ['GodMode9', 'tool for backups and system files']];
const KEYS = [
  { t: 'Luma3DS settings', k: ['select', 'power'], d: 'Hold {Select} while turning on.' },
  { t: 'GodMode9', k: ['start', 'power'], d: 'Hold {Start} while turning on. If there are several files in `/luma/payloads/`, a selection menu comes first.' },
  { t: 'Rosalina menu', k: ['L', 'down', 'select'], d: '{L} + {Down} + {Select} while the console is running: screenshots, cheats, system information.' },
  { t: 'Safe Mode', k: ['L', 'R', 'up', 'A', 'power'], d: '{L} + {R} + {Up} + {A} while turning on: update menu for emergencies.' },
];

/* ---------- SD-Karten-Prüfung ---------- */
const B9 = [['boot9strap/boot9strap.firm', 'boot9strap .zip'], ['boot9strap/boot9strap.firm.sha', 'boot9strap .zip']];
const LUM = [['boot.firm', 'Luma3DS .zip'], ['boot.3dsx', 'Luma3DS .zip']];
const SB = ['SafeB9SInstaller.bin', 'SafeB9SInstaller .zip'];
const CHECKS = {
  soundhax: { name: 'Soundhax', files: [...LUM, ...B9, SB, ['otherapp.bin', 'universal-otherapp'], [/^soundhax[^/]*\.m4a$/i, 'Soundhax', 'soundhax-….m4a']] },
  ssloth: { name: 'SSLoth browser', files: [...LUM, ...B9, SB, ['arm11code.bin', 'otherapp.bin, renamed']] },
  safecerthax: { name: 'safecerthax', files: [...LUM, ...B9, SB] },
  skater: { name: 'super-skaterhax', files: [...LUM, ...B9, SB, ['arm11code.bin', 'super-skaterhax .zip'], ['browserhax_hblauncher_ropbin_payload.bin', 'super-skaterhax .zip'], [/^3ds\/.*nimdsphax/i, 'super-skaterhax .zip', '3ds/…/nimdsphax']] },
  mset9: { name: 'MSET9', ids: true, files: [...LUM, B9[0], ['b9', 'MSET9 .zip'], ['SafeB9S.bin', 'MSET9 .zip'], ['mset9.py', 'MSET9 .zip']] },
  mset9weg: { name: 'MSET9 removed?', clean: true, files: [LUM[0]] },
  restore: { name: 'Luma3DS', files: LUM },
  update: { name: 'Update boot9strap', files: [...B9, ['boot.firm', 'SafeB9SInstaller.firm, renamed']] },
  finalize: { name: 'Setup helper', clean: true, files: [LUM[0], ['finalize.romfs', 'finalize', null, 1e6], ['luma/payloads/x_finalize_helper.firm', 'finalize', null, 1e5]] },
};

/* ---------- Hilfe ---------- */
const FORMAT = NATIVE_APP ? 'Back up the SD card, format it again and copy everything back. The tools above under “SD card” do this for you.' : 'Back up the SD card, format it as FAT32 again and copy everything back.';
const UNTRIG = ['Hold {Power} for about 20 seconds until the console is off.', ...(NATIVE_APP ? ['Put the SD card into the computer, then click **Remove trigger** above under “SD card”.'] : ['Put the SD card into the computer, start MSET9 and enter your model number.', 'If it says “Injected”, type **4** and Enter, then **0** and Enter. If it says “Ready”, there is nothing to do.']), 'Put the card back into the console and repeat from “Open Extra Data”.'];
const RESETB = ['Open the browser, go to the settings, scroll all the way down and reset the save data.', 'Then try the exploit again.'];
const BOOTFIX = NATIVE_APP ? 'Renew the file: put the SD card into the computer, then open **Care** › **Maintenance** at the top and copy Luma3DS again.' : 'Download [Luma3DS](https://github.com/LumaTeam/Luma3DS/releases/latest) and put `boot.firm` directly on the SD card. Do not extract it with WinRAR.';
const RAM = 'Did this start suddenly, without you changing anything? Then the memory of the console may be failing. Here is how to check: [hardware test](https://wiki.hacks.guide/wiki/3DS:Hardware_test).';
const HELP = [
  ...(NATIVE_APP ? [] : [{ g: 'mset9', q: 'Python 3 is not installed', a: ['Install Python from [python.org](https://www.python.org/downloads/) and restart MSET9. The version from the Microsoft Store is not enough.'] }]),
  { g: 'mset9', q: 'HOME Menu extdata: Missing!', a: ['Turn the console on once with the SD card inserted and check the status again.', 'If that does not help: ' + FORMAT + ' Then continue from inserting the card into the console.'] },
  { g: 'mset9', q: 'Mii Maker extdata: Missing!', a: ['Turn the console on with the SD card, open Mii Maker, check the status again.', 'If that does not help: ' + FORMAT] },
  { g: 'mset9', q: 'Title database: Not initialized!', a: ['System Settings › Data Management › Nintendo 3DS › Software › Reset.', 'If you are not asked to reset: ' + FORMAT + (NATIVE_APP ? ' Then have the status checked again and reset once more.' : ' Then start MSET9, enter your model number and check the status with **2**. This creates the databases again. Then reset once more.')] },
  { g: 'mset9', q: 'Error 01: Couldn\'t find Nintendo 3DS folder', a: ['MSET9 is not at the top level of the SD card, or the `Nintendo 3DS` folder is missing.', 'If the files are in the right place, the console probably cannot read the card: ' + FORMAT] },
  { g: 'mset9', q: 'Error 02: Your SD is write protected', a: ['The small slider on the SD card must be up. Otherwise eject the card and insert it again.'], img: 'sdlock.png' },
  { g: 'mset9', q: 'Error 04: You don\'t have 1 ID0', a: NATIVE_APP ? ['Above under “SD card”, at **MSET9**, click **Check and repair profiles**. The assistant guides you through two short steps and deletes nothing.'] : ['There are several profiles on the card. Rename `Nintendo 3DS` to `BACKUP_Nintendo 3DS`.', 'Card into the console, turn it on, wait briefly, turn it off. The console creates the folder again.', 'On the computer, look into the new `Nintendo 3DS` folder and note the beginning of the long folder name. That is your real profile.', 'Delete this new long folder and move the one with the same name from the backup here. Also the `Private` folder, if there is one.'] },
  { g: 'mset9', q: 'Error 05: You don\'t have 1 ID1', a: NATIVE_APP ? ['Above under “SD card”, at **MSET9**, click **Check and repair profiles** and choose the right data folder. The others are only set aside.'] : ['The contents of several SD cards were mixed here. First back up all folders to the computer.', 'Delete all long subfolders from the card except the largest one.', 'Turn the console on: if your games are there, it is right. Otherwise use another one of the backed up folders.'] },
  { g: 'mset9', q: 'Error 06: You need at least 16MB free', a: ['Make room on the SD card. Ideally free up at least 1.5 GB right away, you will need that for the backup at the end.'] },
  { g: 'mset9', q: 'Error 07: One or more files are missing or malformed!', a: [NATIVE_APP ? 'Go back to the step “MSET9 on the SD card” and click **Do it now** again.' : 'Download MSET9 again and extract it to the top level of the SD card once more. Overwrite everything.'] },
  { g: 'mset9', q: 'Error 18: Windows Locale Settings are broken!', a: ['Press Windows + R, type `intl.cpl` and confirm.', 'Tab **Administrative** › **Change system locale**.', 'Clear the checkbox “Beta: Use Unicode UTF-8 for worldwide language support” and restart Windows.'] },
  { g: 'mset9', q: 'FileNotFoundError when removing MSET9', a: NATIVE_APP ? ['The assistant takes care of this itself. Click **Remove MSET9** above under “SD card”.'] : ['On the SD card, open `Nintendo 3DS` and in it the folder with the 32-character name.', 'There are two folders in it. Delete the one with the **unreadable characters**.', 'If the other one ends in `_user-id1`, remove exactly this suffix from the name. MSET9 is then removed.'] },
  { g: 'mset9', q: 'Red screen after inserting the SD card', a: [NATIVE_APP ? '`SafeB9S.bin` is missing or damaged. At the step “MSET9 on the SD card”, click **Do it now** again.' : '`SafeB9S.bin` is missing or damaged. Copy the file again from the MSET9 `.zip`.', ...UNTRIG, 'If it stays that way: ' + FORMAT] },
  { g: 'mset9', q: 'System Settings loads forever after inserting the card', a: ['Usually a step was done differently or the wrong model was chosen.', ...UNTRIG, 'If it stays that way: remove the trigger, then ' + FORMAT] },
  { g: 'mset9', q: 'An exception occurred after triggering', a: ['Custom firmware is probably already installed. Start the setup over and do the check with {Select}.'] },
  { g: 'soundhax', q: 'Could not play', a: ['The Soundhax file does not match the model, region or version. Check your entries and download it again.', 'Old model and the number after the hyphen is 3 or lower? Then you need the [file from this page](http://soundhax.686178.xyz/frankenfirm.html?unplayable).'] },
  { g: 'soundhax', q: 'An error has occurred, forcing the software to close', a: ['`otherapp.bin` is missing or damaged. Download it again and put it at the top level of the SD card.', 'Otherwise download the Soundhax file for your console again.', 'Old model and the number after the hyphen is 4 or lower? Then use the [file from this page](http://soundhax.686178.xyz/frankenfirm.html?crash).'] },
  { g: 'soundhax', q: 'Red, purple or pink with white after Soundhax', a: ['With version 9.4 to 9.6: download the latest `otherapp.bin`.', 'Otherwise custom firmware is probably already installed. Start the setup over and check with {Select}.'] },
  { g: 'ssloth', q: 'Update prompt when opening the browser', a: ['**Do not agree.** The proxy is entered incorrectly. Set it up again.'] },
  { g: 'ssloth', q: 'Error 032-0420 when opening the browser', a: ['Set the proxy in Internet Settings to **No** and save.', 'Open the browser once. Confirm an update message here with OK, nothing is updated by it.', 'Then turn the proxy back on and continue.'] },
  { g: 'ssloth', q: 'Green screen or crash with the QR code', a: ['This is normal for browser exploits.', ...RESETB] },
  { g: 'ssloth', q: 'Black screen: An error has occurred', a: ['`arm11code.bin` is missing or in the wrong place. Download `otherapp.bin` again, put it at the top level of the SD card and rename it.'] },
  { g: 'ssloth', q: 'White error window or stuck at “Doing agbhax…”', a: ['Download `arm11code.bin` again and replace it.', ...RESETB] },
  { g: 'ssloth', q: 'Red, purple or pink with white in the browser', a: ['Custom firmware is probably already installed. Start the setup over and check with {Select}.'] },
  { g: 'skater', q: 'An error has occurred. Please save your data… (after GO GO!)', a: ['Without color flashes: check country, date and time, close other browser tabs, try again.', 'With color flashes: check that the `.zip` matches your region and version, reset the browser data or set a different system language.'] },
  { g: 'skater', q: 'An error has occurred. Hold down the POWER button…', a: ['`arm11code.bin` is missing or in a subfolder. Copy the contents of the `.zip` to the top level of the SD card.'] },
  { g: 'skater', q: 'Error 032-1035', a: ['Your internet connection blocks the page. Try a phone hotspot or switch to MSET9.'] },
  { g: 'skater', q: 'DLL_HEAP_INFORMATION or exception at GO GO!', a: ['Custom firmware is probably already installed. Start the setup over and check with {Select}.'] },
  { g: 'skater ssloth', q: 'PrepareArm9ForTwl returned error c8804631!', a: ['The console\'s DS mode has a problem. Switch to MSET9.'] },
  { g: 'sb9', q: 'Failed to open SafeB9SInstaller.bin', a: ['The file is missing or in the wrong place. Copy `SafeB9SInstaller.bin` to the top level of the SD card. Do not add the extension twice.'] },
  { g: 'sb9 soundhax ssloth', q: 'Failed to mount the SD card! / MicroSD Card - init failed', a: [FORMAT + ' Use guiformat for this. MiniTool Partition Wizard and the HP tool cause problems.', 'If that does not help, try another card.'] },
  { g: 'sb9', q: 'SigHaxed FIRM - File not found / invalid FIRM', a: ['Download boot9strap again and put `boot9strap.firm` and `boot9strap.firm.sha` into the `boot9strap` folder. Also check that the folder name is spelled correctly.'] },
  { g: 'sb9', q: 'Secret Sector - File not found', a: ['`secret_sector.bin` is missing from the `boot9strap` folder. You can find the download on the [official troubleshooting page](' + G + 'troubleshooting).'] },
  { g: 'finalize', q: 'System update does not work', a: ['With Pretendo: switch back to Nintendo with Nimbus.', 'Set DNS to “Auto-Obtain”, move closer to the router, set up Wi-Fi again or use a hotspot.', 'Try the update in Safe Mode: {L} + {R} + {Up} + {A} while turning on.', 'Sometimes Nintendo\'s servers are down. Then try again later.'] },
  { g: 'finalize', q: 'Error #02: Missing essential.exefs', a: ['Console off, turn it on while holding {Start} and answer **yes** when asked about the backup.'] },
  { g: 'finalize', q: 'Error #04: No space / Error #06', a: ['You need 1.3 GB of free space for the backup.', 'Move `Nintendo 3DS` to the computer, run the script up to the backup and copy `/gm9/backups/` to the computer.', 'Delete the `sysnand` files from the card, copy `Nintendo 3DS` back and start the script again.', 'With enough space and Error #06: check the card for errors with [H2testw](' + G + 'h2testw-(windows)).'] },
  { g: 'finalize', q: 'Information #05: No title database', a: ['Press {A}, enter the key combination shown and continue normally.'] },
  { g: 'finalize', q: 'Information #17: Duplicate NAND backup', a: ['Cancel with {B}, then {R} + {Start} to turn off.', 'Copy `/gm9/backups/` to the computer and delete it from the card.', 'Copy `Nintendo 3DS` back if you moved it, and start the script again.'] },
  { g: 'finalize', q: 'Error #18: MSET9 detected', a: ['MSET9 was not removed. The script offers to do it. Follow the instructions.'] },
  { g: 'finalize', q: 'Error #22 / Information #23: finalize.romfs', a: ['#22: The file is damaged, download it again and replace it.', '#23: The file is in the wrong place. With {A} you allow the script to move it itself.'] },
  { g: 'finalize', q: 'Error #12 or #24: SD is write-protected', a: ['The slider on the SD card must be up.'], img: 'sdlock.png' },
  { g: 'start', q: 'White LED, then the console turns off again', a: ['The console finds no `boot.firm`, neither on the SD card nor in internal memory.', BOOTFIX] },
  { g: 'start', q: 'Magenta (pink) LED, then the console turns off again', a: ['`boot.firm` is missing from the SD card, and the copy in internal memory is damaged.', BOOTFIX, RAM] },
  { g: 'start', q: 'Red LED, then the console turns off again', a: ['`boot.firm` is damaged both on the SD card and in internal memory.', BOOTFIX, 'If it keeps happening, check the card for errors' + (NATIVE_APP ? ' (at the top under “SD card”, **Test card**).' : ' with [H2testw](' + G + 'h2testw-(windows)).'), RAM] },
  { g: 'start', q: 'Black screen, the blue light stays on', a: ['Turn the console off, reinsert the SD card and turn it on again.', 'If that does not help: take out the game card, turn the console on and wait up to ten minutes.', 'If that does not help: rename the `Nintendo 3DS` folder on the SD card to `Nintendo 3DS_BACKUP` and start again. If the console starts now, the problem is in that folder.', 'After that you can try the update in Safe Mode: hold {L} + {R} + {Up} + {A} while turning on.', 'The last resort is [CTRTransfer](' + G + 'ctrtransfer). Ask on [Discord](' + DISCORD + ').'] },
  { g: 'start', q: 'Blauer Bildschirm: BOOTROM ERROR', a: ['Wait five minutes first. Sometimes it is only a splash screen that looks like an error.', 'If it stays, the console can usually only be saved with an ntrboot flashcart, or the hardware is defective. Ask on [Discord](' + DISCORD + ').'] },
  { g: 'start', q: 'Failed to apply 1 FIRM patch(es) / Current process: pm', a: ['Luma3DS is too old for your system version.', BOOTFIX] },
  { g: 'start', q: 'Unable to mount CTRNAND or load the CTRNAND FIRM', a: ['There are several possible causes. What usually helps is [CTRTransfer](' + G + 'ctrtransfer). Ask on [Discord](' + DISCORD + ').'] },
  { g: 'start', q: 'Popping sound and a short flash when turning on', a: ['This is a hardware fault, for example a loose backlight cable. Files on the SD card cannot fix it.'] },
  { g: 'start', q: 'Games or apps are missing from the HOME Menu', a: ['Hold {Select} while turning on and read the yellow text on the bottom screen.', '**Booted from CTRNAND via B9S:** The console does not read the SD card. Reinsert it. If that does not help, renew `boot.firm`, reformat the card or check it for errors.', '**Booted from SD via B9S:** The card is being read. Then usually only the title list is missing. Do not delete anything, follow the [wiki page](https://wiki.hacks.guide/wiki/3DS:Missing_Titles) instead.', 'If MSET9 is still active, the games are only hidden. Remove it.'] },
  { g: 'start', q: 'DS games do not start or were replaced by Flipnote Studio', a: ['Download [TWLFix-CFW](https://github.com/MechanicalDragon0687/TWLFix-CFW/releases/latest) (the `.3dsx` file) and put it into the `3ds` folder on the SD card.', 'Start it from the Homebrew Launcher and press {A}, then {Start}.', 'Then run a system update in System Settings. It downloads the missing parts again.'] },
];
const HELP_GROUPS = { start: 'After modding', mset9: 'MSET9', soundhax: 'Soundhax', ssloth: 'SSLoth browser', skater: 'super-skaterhax', sb9: 'SafeB9SInstaller', finalize: 'Setup' };

/* ---------- „Was siehst du gerade?“ ----------
   Je Schritt: [Bild, Beschriftung, Antwort, Knopf]. Die Antwort ist Text oder { help: Titel aus HELP }.
   Knöpfe: next = Schritt geschafft, skip = Custom Firmware ist schon da, files = Dateien noch einmal
   kopieren, plan = Methode ändern, sd = Werkzeuge, sonst die id eines Schritts. */
const RETRY = 'Hold {Power} until the console turns off, then try again.';
const HAS_CFW = ['luma', 'Luma3DS menu', 'Your console already has **custom firmware**. Change nothing in the menu and press {Start}. The console saves and restarts. You do not need the rest of this part.', 'skip'];
const GOT_SB9 = ['sb9', 'SafeB9SInstaller', 'Done. This is exactly how it should look.', 'next'];
const RED_SB9 = ['sb9red', 'SafeB9SInstaller with red text', 'Do not force anything. Usually a file is missing or in the wrong place. Turn the console off with {Power} and copy the files again.', 'files'];
const SEE = {
  'neu-umzug': [['home', 'HOME Menu', 'Good. Leave the console on for about another minute so that it creates its folder on the card.', 'next'], HAS_CFW,
    ['nosd', 'Message about the SD card', 'The console cannot read the card. Insert it again. If that does not help, format it as FAT32 once more.', 'sd']],
  'sh-run': [GOT_SB9, HAS_CFW, ['noplay', 'File cannot be played', { help: 'Could not play' }, 'files'], ['frozen', 'Frozen sound app', 'This is normal, it often takes several tries. ' + RETRY],
    ['closed', 'The software was closed', { help: 'An error has occurred, forcing the software to close' }, 'files'], ['color', 'Red, purple or pink', { help: 'Red, purple or pink with white after Soundhax' }]],
  'ss-run': [GOT_SB9, HAS_CFW, ['update', 'Update prompt', { help: 'Update prompt when opening the browser' }, 'proxy-an'], ['green', 'Green or crashed', { help: 'Green screen or crash with the QR code' }],
    ['closed', 'Black with an error text', { help: 'Black screen: An error has occurred' }, 'files'], ['color', 'Red, purple or pink', { help: 'Red, purple or pink with white in the browser' }]],
  'sc-lr': [['camera', 'Camera', 'Good, the shoulder buttons work.', 'next'], HAS_CFW, ['home', 'Only the HOME Menu', 'Press {L} and {R} again at exactly the same time. If the camera never opens, this method will not work for you.', 'plan']],
  'sc-run': [GOT_SB9, HAS_CFW, ['e003', 'Error 003-1099', 'This is correct. Tap **OK** and wait.'], ['home', 'HOME Menu', 'You released the buttons too early. Turn the console off and hold {L} + {R} + {Up} + {A} until the update menu appears.'],
    ['black', 'Black or frozen', RETRY]],
  'sk-region': [['home', 'HOME Menu', 'Good. Now open System Settings and follow the items above.'], HAS_CFW],
  'sk-run': [GOT_SB9, HAS_CFW, ['hbl', 'The Homebrew Launcher', 'Good. Now start **nimdsphax** from the list.'], ['white', 'White window with an error', 'Pure chance. Set a different language in System Settings and reset the browser once more.', 'sk-browser'],
    ['color', 'Yellow, red or green', 'Turn the console off with {Power} and reset the browser once more.', 'sk-browser'], ['closed', 'Black with an error text', 'The files are not at the top level of the SD card. Copy them again.', 'files']],
  'm9-mii': [['mii', 'Mii Maker', 'Good. Go back to the HOME Menu and continue with resetting the software.'], ['home', 'HOME Menu without my games', 'This is intended. Your games come back once MSET9 is removed at the end.'], HAS_CFW],
  'm9-open': [['nosd', 'Message that the SD card is missing', 'This is correct. Leave the console on and touch nothing.', 'next'], ['home', 'HOME Menu', 'You have left the settings. Insert the card again and start this step over.'], HAS_CFW],
  'm9-inject': [GOT_SB9, ['red', 'Red screen', { help: 'Red screen after inserting the SD card' }], ['load', 'Loads forever', { help: 'System Settings loads forever after inserting the card' }],
    ['closed', 'An exception occurred', { help: 'An exception occurred after triggering' }], HAS_CFW],
  b9s: [['sb9', 'Key combination on the top screen', 'Good. Enter it and wait until everything is finished. Then press {A}.'], RED_SB9, ['luma', 'Luma3DS menu', 'boot9strap is installed. The next step explains the menu.', 'next'],
    ['home', 'HOME Menu', 'Have you already entered the key combination? Then check it: turn the console off and hold {Select} while turning it on. If the Luma3DS menu appears, continue. Otherwise repeat the previous step.']],
  luma: [['luma', 'Luma3DS menu', 'Correct. Change nothing and press {Start}.', 'next'], ['home', 'HOME Menu', 'Good, the settings are already saved.', 'next'],
    ['black', 'Black, the console turns off again', '`boot.firm` is missing on the card. Copy the files again.', 'files']],
  'up-run': [['sb9', 'Key combination on the top screen', 'Good. Enter it and wait until everything is finished.'], RED_SB9, ['luma', 'Luma3DS menu', 'The card still contains the old `boot.firm`. Copy the files again.', 'files']],
  'f-update': [['uptodate', 'System is up to date', 'Good, then there is nothing left to do here.', 'next'], ['luma', 'Luma3DS menu', 'Change nothing and press {Start}. The HOME Menu comes next.'], ['errcode', 'Error message during the update', { help: 'System update does not work' }]],
  'f-rosalina': [['rosalina', 'Rosalina menu', 'Good. Continue with the items above.'], ['home', 'Only the HOME Menu', 'First hold {L} and {Down}, then press {Select}. If one of the buttons is broken, use the different button combination.'],
    ['luma', 'Luma3DS menu', 'This is the wrong menu, it only appears when turning on. Press {Start} and try again in the HOME Menu.']],
  'f-helper': [['gm9', 'GodMode9', 'Done.', 'next'], ['home', 'HOME Menu', 'Either {X} was not pressed early enough or the setup helper is in the wrong place. Try again. If it fails again, copy the files once more.', 'f-files'],
    ['luma', 'Luma3DS menu', 'Press {Start} and turn the console off again. Hold only {X} while turning on, not {Select}.']],
  'f-script': [['setup', 'Setup complete!', 'Done. Press {A} and the console turns off.', 'next'], ['gm9', 'GodMode9 with [root]', 'This is where the step begins. Press {Home} and choose **Scripts...**, then **finalize**.'],
    ['space', 'Error #04 or #06', { help: 'Error #04: No space / Error #06' }], ['info5', 'Information #05', { help: 'Information #05: No title database' }], ['info17', 'Information #17', { help: 'Information #17: Duplicate NAND backup' }],
    ['err18', 'Error #18', { help: 'Error #18: MSET9 detected' }], ['err22', 'Error #22 or #23', { help: 'Error #22 / Information #23: finalize.romfs' }]],
};
/* Was sich geändert hat, neueste Version zuerst. Das Programm zeigt es nach einem Update. */
const NEWS = {
  '1.1.1': [
    '**Repartition cards:** The assistant now fixes SD cards with a wrong partition layout itself while formatting.',
    '**Simple mode:** A button in the top menu hides everything you don\'t need for modding.',
    '**News:** After each update you see here what is new.',
    '**Report a problem:** The link to GitHub already fills in model, version and step for you.',
  ],
  '1.1.0': [
    '**Rescue:** Help when the console no longer boots.',
    '**Saves, screenshots and themes:** back up, view and add them from the computer, also over Wi-Fi.',
    '**Play online:** prepares the card for Pretendo.',
    '**Homebrew:** shows outdated programs on the card.',
  ],
};
