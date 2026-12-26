# S.3.P.L. - Super 3DS Programming Launcher

<p align="center">
  <a href="https://github.com/Artithefax/s.3.p.l./raw/download/S3PL-Portable.zip"><img src="docs/download-en.svg" alt="Download for Windows" width="420"></a>
  <a href="https://github.com/Artithefax/s.3.p.l./raw/download/S3PL-Portable.zip"><img src="docs/download-de.svg" alt="Herunterladen für Windows" width="420"></a>
</p>

**English:** Unzip the file into its own folder on your hard drive and start `S3PL.exe`. **Deutsch:** Die Datei in einen eigenen Ordner auf der Festplatte entpacken und `S3PL.exe` starten.

<details>
<summary><b>Windows shows a blue warning? Click here</b></summary>

Windows warns about programs without a paid signature that few people have downloaded so far. S.3.P.L. has no such signature. This is how you start it anyway:

![Drawing of the Windows warning: first click More info, then Run anyway](docs/smartscreen-en.png)

*Drawing, not a screenshot. The window on your PC may look slightly different.*

- If your browser holds back the download, open its download list and choose *Keep*.
- Want to be sure the file is genuine? Download only from this page. In the folder with the ZIP file, run `certutil -hashfile S3PL-Portable.zip SHA256` and compare the result with [`SHA256.txt`](https://github.com/Artithefax/s.3.p.l./blob/download/SHA256.txt).

</details>

<details>
<summary><b>Windows zeigt eine blaue Warnung? Hier klicken</b></summary>

Windows warnt bei Programmen ohne bezahlte Signatur, die bisher wenige Leute geladen haben. S.3.P.L. hat keine solche Signatur. So startest du es trotzdem:

![Zeichnung der Windows-Warnung: zuerst auf Weitere Informationen, dann auf Trotzdem ausführen klicken](docs/smartscreen-de.png)

*Gezeichnet, kein Bildschirmfoto. Auf deinem PC kann das Fenster etwas anders aussehen.*

- Hält der Browser den Download zurück, öffne die Download-Liste und wähle „Beibehalten“.
- Willst du sicher sein, dass die Datei echt ist? Lade sie nur von dieser Seite. Führe im Ordner mit der ZIP-Datei `certutil -hashfile S3PL-Portable.zip SHA256` aus und vergleiche das Ergebnis mit [`SHA256.txt`](https://github.com/Artithefax/s.3.p.l./blob/download/SHA256.txt).

</details>

A guided Windows assistant for modding a Nintendo 3DS or 2DS. It walks you through the [3ds.hacks.guide](https://3ds.hacks.guide/) step by step, picks the right method for your model and system version, and does all the work on the PC for you: formatting the SD card, copying files, running scripts, checking the result. In **Deutsch and English**.

> Hobby project, non-commercial, no ads, no telemetry. Not affiliated with Nintendo or Nintendo Homebrew. Modding is at your own risk.

**[Deutsche Anleitung weiter unten](#deutsch)**

![Start page](docs/start.png)

## Requirements

- Windows 10 or 11, 64-bit, with the Microsoft Edge WebView2 Runtime (already part of Windows 11).
- Some antivirus programs dislike console exploits. The bundled files come unchanged from their official sources, see [Licenses](#licenses).

## What it does

| Page | What you do there |
|---|---|
| **Guide** | Enter model and system version, get the matching method (super-skaterhax, Soundhax, SSLoth-Browser, safecerthax or MSET9) and tick off the steps. A drawn console shows which buttons to press. After the console steps, *What do you see?* helps when something looks different. |
| **SD card** | Check a card for missing or misplaced files, format it as FAT32 (also above 32 GB), repartition cards with a wrong layout, test it for signs of a fake, repair MSET9 profile errors. |
| **Care** | For consoles that are already modded: check and update files, install homebrew and spot outdated programs, manage backups, move to a larger SD card, several consoles with their own progress. |
| **Care: Rescue** | The console no longer boots? Choose what it does (LED color, black screen, crash) and fix the card with one click. Data is set aside, never deleted. |
| **Care: Saves** | Copy your *Checkpoint* save backups to the PC, from the card or over Wi-Fi, with a history. |
| **Care: Screenshots and themes** | View screenshots and save them as PNG, preview themes and splash screens and add new ones from ZIP files, from the card or over Wi-Fi. |
| **Care: Play online** | Prepares the card for [Pretendo](https://pretendo.network/) and explains the steps on the console. |
| **Wi-Fi** | Exchange files with the 3DS over Wi-Fi. Open the app *ftpd* on the console and click *Find 3DS*. |
| **Help** | Searchable solutions for error messages. |
| **Appearance** | Colors, light or dark, contrast, simple or full menu. |

New users start in **simple mode**, which only shows what you need for modding. *All features* in the menu shows the rest.

![Wi-Fi page](docs/wifi.png)

## Good to know

- **Formatting erases the card.** S.3.P.L. only offers removable cards, shows what is on them and asks you to type the drive letter first. Make a backup if you need the data.
- Backups are saved in the folder `Sicherungen` next to the program or on the drive you choose. Keep a second copy of your console's NAND backup.
- Settings and progress are stored in `%LOCALAPPDATA%\S3PL`.
- Internet access: the program looks for new versions on GitHub and downloads a few files directly from their original source the first time they are needed. Nothing is uploaded.
- Not every method and model has been tried on real hardware with this program. If something does not match what you see, trust the [original guide](https://3ds.hacks.guide/) and please [open an issue](https://github.com/Artithefax/s.3.p.l./issues/new/choose).
- This project is about homebrew. It contains no games and does not help with piracy.

## Build

You need [Go](https://go.dev/) and [Node.js](https://nodejs.org/). Then run `./bauen.sh`. The source comments are in German. `go test .` runs on Linux; some tests need the environment variables named in the test files.

## Licenses

The source code is under the [MIT License](LICENSE). Guide texts and images are based on [hacks-guide/Guide_3DS](https://github.com/hacks-guide/Guide_3DS) (MIT, © 2024 Nintendo Homebrew).

Bundled unchanged: [Luma3DS](https://github.com/LumaTeam/Luma3DS), [boot9strap](https://github.com/SciresM/boot9strap), [SafeB9SInstaller](https://github.com/d0k3/SafeB9SInstaller) and [super-skaterhax](https://github.com/zoogie/super-skaterhax) (GPL-3.0), [universal-otherapp](https://github.com/TuxSH/universal-otherapp) and [MSET9](https://github.com/hacks-guide/MSET9) (MIT), Python (PSF). [Soundhax](https://github.com/nedwill/soundhax) and [finalize](https://github.com/hacks-guide/finalize) are not bundled, the program downloads them from their authors. Full texts: [web/LIZENZEN.txt](web/LIZENZEN.txt).

Many thanks to everyone behind these projects.

---

## Deutsch

S.3.P.L. führt dich Schritt für Schritt durch das Modden eines Nintendo 3DS oder 2DS, nach der Anleitung [3ds.hacks.guide](https://3ds.hacks.guide/). Das Programm wählt die passende Methode für dein Modell und deine Systemversion und erledigt alles, was am PC zu tun ist: SD-Karte formatieren, Dateien kopieren, Skripte ausführen, Ergebnis prüfen.

**So startest du:** Lade **[`S3PL-Portable.zip`](https://github.com/Artithefax/s.3.p.l./raw/download/S3PL-Portable.zip)**, entpacke es in einen eigenen Ordner auf der Festplatte und starte `S3PL.exe`. Warnt Windows, hilft die Anleitung mit Bildern ganz oben.

Am Anfang ist der **einfache Modus** an, der nur das Nötige zum Modden zeigt. Mit „Alle Funktionen“ im Menü siehst du den Rest.

**Nach dem Modden** hilft die Seite „Pflege“: Karte prüfen, Homebrew aktuell halten, Spielstände auf den PC sichern, Screenshots und Designs verwalten, wieder online spielen mit Pretendo und eine Rettungshilfe, falls die Konsole nicht mehr startet. Spielstände, Screenshots und Designs gehen auch über WLAN.

**Gut zu wissen:**

- **Beim Formatieren wird die Karte gelöscht.** Das Programm zeigt vorher, was darauf liegt, und fragt nach.
- Sicherungen liegen im Ordner `Sicherungen` neben dem Programm oder auf dem Laufwerk, das du auswählst. Bewahre die Sicherung deiner Konsole zusätzlich an einem zweiten Ort auf.
- Einige Dateien lädt das Programm beim ersten Gebrauch direkt beim Original herunter. Hochgeladen wird nichts.
- Nicht jede Methode wurde mit diesem Programm an einer echten Konsole ausprobiert. Im Zweifel gilt die Originalanleitung.
- Klappt etwas nicht? [Melde es hier](https://github.com/Artithefax/s.3.p.l./issues/new/choose), gern auf Deutsch.
- Hobbyprojekt ohne Verbindung zu Nintendo. Modden geschieht auf eigene Verantwortung.
