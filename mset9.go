package main

import (
	"errors"
	"fmt"
	"io"
	"os"
	"os/exec"
	"path/filepath"
	"regexp"
	"strings"
	"time"
)

// Das originale mset9.py läuft unsichtbar im Hintergrund. Dieses Programm liest seine
// Ausgabe und tippt die Antworten, die sonst der Nutzer eintippen müsste.

var reANSI = regexp.MustCompile("\x1b\\[[0-9;]*[A-Za-z]|\x0c|\r")
var reEarlier = regexp.MustCompile(`Earlier, you selected: '\[(\d)`)
var reErrNo = regexp.MustCompile(`Error (\d\d)`)

var m9Err = map[string]string{
	"01": "Der Ordner „Nintendo 3DS“ fehlt auf der Karte. Schalte die Konsole einmal mit eingelegter Karte ein und versuche es dann erneut.",
	"02": "Die Karte ist schreibgeschützt. Der kleine Schieber an der SD-Karte muss oben stehen.",
	"03": "MSET9 wurde vorher für ein anderes Modell oder eine andere Version vorbereitet. Prüfe Modell und Version im Assistenten. Stimmen sie, klicke oben unter „SD-Karte“ auf „MSET9 entfernen“ und fange mit dem Vorbereiten neu an.",
	"04": "Auf der Karte ist nicht genau ein Profil (Error 04). Das lässt sich hier reparieren.",
	"05": "Im Profil ist nicht genau ein Datenordner (Error 05). Das lässt sich hier reparieren.",
	"06": "Auf der Karte ist zu wenig Platz. Mach mindestens 1,5 GB frei.",
	"07": "Auf der Karte fehlen MSET9-Dateien. Geh zurück zu „MSET9 auf die SD-Karte“ und kopiere sie noch einmal.",
	"08": "Die Karte wurde zwischendurch entfernt. Stecke sie neu ein und versuche es erneut.",
	"18": "Eine Windows-Einstellung stört (Error 18). Der Assistent öffnet sie für dich.",
}

type m9proc struct {
	in  io.Writer
	out chan string
	log strings.Builder
	end time.Time
}

func (p *m9proc) send(s string) { io.WriteString(p.in, s+"\n") }

// next liest bis zur nächsten Eingabeaufforderung. enter = "Press Enter to exit".
func (p *m9proc) next() (text string, enter, eof bool, err error) {
	var b strings.Builder
	for {
		t := reANSI.ReplaceAllString(b.String(), "")
		if strings.HasSuffix(t, ">>> ") {
			return t, false, false, nil
		}
		if strings.HasSuffix(t, "Press Enter to exit...") {
			return t, true, false, nil
		}
		select {
		case s, ok := <-p.out:
			if !ok {
				return t, false, true, nil
			}
			b.WriteString(s)
			p.log.WriteString(s)
		case <-time.After(time.Until(p.end)):
			return t, false, false, errors.New("MSET9 antwortet nicht. Stecke die Karte neu ein und versuche es erneut.")
		}
	}
}

// codeErr ist ein bekannter MSET9-Fehler. Die Oberfläche zeigt dazu die passenden Knöpfe.
type codeErr struct{ code, text string }

func (e codeErr) Error() string { return e.text }

// m9Words sind die Stellen im Skript, auf die sich die Steuerung verlässt.
var m9Words = []string{"-- Please type in a number then hit return --", "Current MSET9 state: ", "Press Enter to exit...", "1. Create MSET9 ID1", "2. Check MSET9 status", "3. Inject trigger file", "4. Remove trigger file", "5. Remove MSET9", "Created hacked ID1.", "MSET9 successfully injected!", "Removed trigger file.", "Successfully removed MSET9!", "Earlier, you selected: ", "ID1 not created", "Enter {i} for: ", "1: \"Old 3DS/2DS, 11.8.0 to", "2: \"New 3DS/2DS, 11.8.0 to", "3: \"Old 3DS/2DS, 11.4.0 to", "4: \"New 3DS/2DS, 11.4.0 to"}

func m9Fail(text string) error {
	if m := reErrNo.FindStringSubmatch(text); m != nil && m9Err[m[1]] != "" {
		return codeErr{m[1], m9Err[m[1]]}
	}
	l := strings.Split(strings.TrimSpace(text), "\n")
	if len(l) > 6 {
		l = l[len(l)-6:]
	}
	return errf("MSET9 meldet etwas Unerwartetes: %s", strings.Join(l, " / "))
}

// runMSET9 führt eine Aktion aus: setup, status, inject, untrigger oder remove.
func runMSET9(py, script string, num int, act string) (string, error) {
	if num < 1 || num > 4 {
		return "", errors.New("Modell oder Version passen nicht zu MSET9.")
	}
	cmd := exec.Command(py, "-u", script)
	cmd.Dir = filepath.Dir(py)
	for _, e := range os.Environ() {
		if u := strings.ToUpper(e); !strings.HasPrefix(u, "PYTHON") {
			cmd.Env = append(cmd.Env, e)
		}
	}
	cmd.Env = append(cmd.Env, "PYTHONDONTWRITEBYTECODE=1", "PYTHONIOENCODING=utf-8")
	hideWindow(cmd)
	in, err := cmd.StdinPipe()
	if err != nil {
		return "", err
	}
	pr, pw := io.Pipe()
	cmd.Stdout, cmd.Stderr = pw, pw
	if err := cmd.Start(); err != nil {
		return "", errf("MSET9 konnte nicht starten: %v", err)
	}
	p := &m9proc{in: in, out: make(chan string, 64), end: time.Now().Add(3 * time.Minute)}
	exited := make(chan struct{})
	go func() { cmd.Wait(); pw.Close(); close(exited) }()
	go func() {
		b := make([]byte, 4096)
		for {
			n, err := pr.Read(b)
			if n > 0 {
				p.out <- string(b[:n])
			}
			if err != nil {
				close(p.out)
				return
			}
		}
	}()
	msg, err := p.drive(num, act)
	retry := 0
	if m := reEarlier.FindStringSubmatch(p.log.String()); err != nil && m != nil && (act == "remove" || act == "untrigger") {
		retry = int(m[1][0] - '0') // Aufräumen geht immer mit der Nummer, mit der vorbereitet wurde.
	}
	// Die Eingabe wird nie einfach geschlossen: Das Skript wertet das an manchen Stellen als "Entfernen".
	// An einer Eingabeaufforderung ist das Beenden von außen dagegen gefahrlos.
	if err != nil {
		cmd.Process.Kill()
	} else {
		select {
		case <-exited:
		case <-time.After(10 * time.Second):
			cmd.Process.Kill()
		}
	}
	go func() { // Rest verwerfen, damit nichts hängen bleibt
		for range p.out {
		}
	}()
	<-exited
	os.WriteFile(filepath.Join(dataDir(), "mset9-protokoll.txt"), []byte(reANSI.ReplaceAllString(p.log.String(), "")), 0o644)
	if retry > 0 && retry != num {
		return runMSET9(py, script, retry, act)
	}
	root := filepath.Dir(script)
	if act == "remove" && (err == nil || strings.Contains(p.log.String(), "FileNotFoundError")) {
		if e := cleanID1(root); e != nil {
			return "", e
		}
		return "MSET9 ist entfernt. Deine Spiele sind wieder da.", nil
	}
	return msg, err
}

func (p *m9proc) menu(text string, enter, eof bool, err error) (string, error) {
	if err != nil {
		return "", err
	}
	_, s, ok := strings.Cut(text, "Current MSET9 state: ")
	if enter || eof || !ok { // auch die Rückfrage bei "Error 03" landet hier
		return "", m9Fail(text)
	}
	s, _, _ = strings.Cut(s, "\n")
	return strings.TrimSpace(s), nil
}

func (p *m9proc) want(what string) error {
	t, _, _, err := p.next()
	if err != nil {
		return err
	}
	if !strings.Contains(t, what) {
		return m9Fail(t)
	}
	return nil
}

func (p *m9proc) drive(num int, act string) (string, error) {
	t, enter, eof, err := p.next()
	if err != nil {
		return "", err
	}
	if enter || eof {
		return "", m9Fail(t)
	}
	p.send(fmt.Sprint(num))
	state, err := p.menu(p.next())
	if err != nil {
		return "", err
	}
	none, ready, injected := strings.HasPrefix(state, "ID1 not created"), state == "Ready", state == "Injected"
	switch act {
	case "setup":
		if !none {
			p.send("0")
			return "MSET9 war auf dieser Karte schon vorbereitet.", nil
		}
		p.send("1")
		if err := p.want("DISCLAIMER"); err != nil {
			return "", err
		}
		p.send("1")
		if err := p.want("Created hacked ID1."); err != nil {
			return "", err
		}
		p.send("")
		return "MSET9 ist vorbereitet.", nil
	case "status":
		switch {
		case none:
			return "", errors.New("MSET9 ist auf dieser Karte noch nicht vorbereitet. Geh zurück zu „MSET9 vorbereiten“.")
		case ready:
			p.send("0")
			return "Alles bereit.", nil
		case injected:
			return "", errors.New("Der Auslöser ist schon gesetzt. Klicke unter „SD-Karte“ auf „Auslöser entfernen“ und prüfe dann noch einmal.")
		}
		p.send("2")
		r, enter, _, err := p.next()
		if err != nil {
			return "", err
		}
		if enter {
			p.send("")
		}
		var miss []string
		for _, m := range [][2]string{
			{"HOME menu extdata: Missing!", "Schalte die Konsole einmal mit eingelegter Karte ein und warte auf das HOME-Menü."},
			{"Mii Maker extdata: Missing!", "Öffne auf der Konsole den Mii-Maker und warte auf den Begrüßungsbildschirm."},
			{"Title database: Not initialized!", "Setze die Software zurück: Systemeinstellungen, Datenverwaltung, Nintendo 3DS, Software, Zurücksetzen."},
		} {
			if strings.Contains(r, m[0]) {
				miss = append(miss, tr(m[1]))
			}
		}
		if miss == nil {
			return "", m9Fail(r)
		}
		return "", errf("Noch nicht bereit. Stecke die Karte in die Konsole. Es fehlt: %s", strings.Join(miss, " "))
	case "inject":
		if injected {
			p.send("0")
			return "MSET9 ist scharf.", nil
		}
		if !ready {
			return "", errors.New("MSET9 ist noch nicht bereit. Geh zurück zu „Status prüfen“.")
		}
		p.send("3")
		if err := p.want("MSET9 successfully injected!"); err != nil {
			return "", err
		}
		p.send("")
		return "MSET9 ist scharf.", nil
	case "untrigger", "remove":
		if injected {
			p.send("4")
			t, enter, eof, err := p.next()
			if err == nil && !strings.Contains(t, "Removed trigger file.") {
				return "", m9Fail(t)
			}
			if _, err = p.menu(t, enter, eof, err); err != nil {
				return "", err
			}
		}
		if act == "untrigger" || none {
			p.send("0")
			return "Der Auslöser ist entfernt.", nil
		}
		p.send("5")
		if err := p.want("Successfully removed MSET9!"); err != nil {
			return "", err
		}
		p.send("")
		return "", nil
	}
	return "", errors.New("unbekannte Aktion")
}

var reID = regexp.MustCompile(`^[0-9A-Fa-f]{32}$`)

// cleanID1 räumt Reste auf, die das Skript in seltenen Fällen liegen lässt, genau wie es die
// Fehlerhilfe der Anleitung vorgibt. Der echte Datenordner wird nur umbenannt, nie gelöscht.
func cleanID1(root string) error {
	const tag = "_user-id1"
	n3 := filepath.Join(root, "Nintendo 3DS")
	id0s, err := os.ReadDir(n3)
	if err != nil {
		return err
	}
	for _, d := range id0s {
		if !d.IsDir() || !reID.MatchString(d.Name()) {
			continue
		}
		id0 := filepath.Join(n3, d.Name())
		subs, err := os.ReadDir(id0)
		if err != nil {
			return err
		}
		var real, hacked []string
		for _, s := range subs {
			n := s.Name()
			switch {
			case !s.IsDir():
			case reID.MatchString(strings.TrimSuffix(n, tag)):
				real = append(real, n)
			case strings.Contains(n, "sdmc"):
				hacked = append(hacked, n)
			}
		}
		if len(real) != 1 {
			if len(hacked) > 0 || len(real) > 1 {
				return codeErr{"05", m9Err["05"]}
			}
			continue
		}
		for _, h := range hacked {
			if err := os.RemoveAll(filepath.Join(id0, h)); err != nil {
				return errf("MSET9 ließ sich nicht ganz entfernen: %v", err)
			}
		}
		if n, ok := strings.CutSuffix(real[0], tag); ok {
			if err := os.Rename(filepath.Join(id0, real[0]), filepath.Join(id0, n)); err != nil {
				return errf("Dein Datenordner ließ sich nicht zurückbenennen: %v", err)
			}
		}
	}
	return nil
}
