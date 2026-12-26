package main

import (
	"errors"
	"os"
	"path/filepath"
	"strings"
	"time"
)

// Rettungsweg: Dinge auf der Karte beiseitelegen und zurückholen, wenn die Konsole nicht mehr startet.
// Alles geschieht durch Umbenennen auf derselben Karte. Gelöscht wird nichts.

const (
	offN3DS  = "Nintendo 3DS_BACKUP"
	asideDir = "S3PL-Beiseite"
	replaced = " ersetzt"
)

// Zusatzdaten je Region: EUR, JPN, USA, CHN, KOR, TWN.
var asideIDs = map[string][]string{
	"home":  {"00000098", "00000082", "0000008f", "000000a1", "000000a9", "000000b1"},
	"theme": {"000002ce", "000002cc", "000002cd", "000002cf"},
}

type rescueState struct {
	N3DS  bool `json:"n3ds"`
	Off   bool `json:"off"`
	Home  bool `json:"home"` // liegt beiseite
	Theme bool `json:"theme"`
}

func lastAside(root, kind string) string {
	l, _ := os.ReadDir(filepath.Join(root, asideDir))
	out := ""
	for _, e := range l { // sortiert, der letzte ist der neueste
		if n := e.Name(); e.IsDir() && strings.HasPrefix(n, kind+" ") && !strings.HasSuffix(n, replaced) {
			out = filepath.Join(root, asideDir, n)
		}
	}
	return out
}

func readRescue(root string) rescueState {
	return rescueState{exists(filepath.Join(root, n3ds)), exists(filepath.Join(root, offN3DS)), lastAside(root, "home") != "", lastAside(root, "theme") != ""}
}

func moveDir(from, to string) error {
	if err := os.MkdirAll(filepath.Dir(to), 0o755); err != nil {
		return err
	}
	return os.Rename(from, to)
}

func rescue(root, act string) (string, error) {
	now := time.Now().Format("2006-01-02 15-04-05")
	on, off := filepath.Join(root, n3ds), filepath.Join(root, offN3DS)
	switch act {
	case "n3ds-off":
		if exists(off) {
			return "", errors.New("Der Ordner liegt schon beiseite. Hole ihn zuerst zurück.")
		}
		if !exists(on) {
			return "", errors.New("Auf diesem Laufwerk fehlt der Ordner „Nintendo 3DS“.")
		}
		return "Der Ordner „Nintendo 3DS“ liegt beiseite. Probiere jetzt, ob die Konsole startet. Deine Spiele fehlen dabei, das ist normal.", os.Rename(on, off)
	case "n3ds-on":
		if !exists(off) {
			return "", errors.New("Hier liegt nichts beiseite.")
		}
		if exists(on) { // hat die Konsole inzwischen neu angelegt
			if err := moveDir(on, filepath.Join(root, asideDir, "n3ds "+now)); err != nil {
				return "", err
			}
		}
		return "Dein Ordner „Nintendo 3DS“ ist wieder da.", os.Rename(off, on)
	case "home", "theme":
		found := 0
		id0, _ := subIDs(on)
		for _, a := range id0 {
			id1, _ := subIDs(filepath.Join(on, a))
			for _, b := range id1 {
				base := filepath.Join(on, a, b, "extdata", "00000000")
				l, _ := os.ReadDir(base)
				for _, e := range l {
					for _, id := range asideIDs[act] {
						if !strings.EqualFold(e.Name(), id) {
							continue
						}
						if err := moveDir(filepath.Join(base, e.Name()), filepath.Join(root, asideDir, act+" "+now, a, b, e.Name())); err != nil {
							return "", err
						}
						found++
					}
				}
			}
		}
		if found == 0 {
			return "", errors.New("Auf dieser Karte gibt es solche Daten nicht. Hier ist nichts zu tun.")
		}
		return "Fertig. Die alten Daten liegen beiseite, die Konsole legt neue an.", nil
	case "home-back", "theme-back":
		kind := strings.TrimSuffix(act, "-back")
		from := lastAside(root, kind)
		if from == "" {
			return "", errors.New("Hier liegt nichts beiseite.")
		}
		l, err := filepath.Glob(filepath.Join(from, "*", "*", "*"))
		if err != nil {
			return "", err
		}
		for _, p := range l {
			rel, _ := filepath.Rel(from, p)
			to := filepath.Join(on, filepath.Dir(rel), "extdata", "00000000", filepath.Base(rel))
			if exists(to) {
				if err := moveDir(to, filepath.Join(root, asideDir, kind+" "+now+replaced, rel)); err != nil {
					return "", err
				}
			}
			if err := moveDir(p, to); err != nil {
				return "", err
			}
			os.Remove(filepath.Dir(p)) // klappt nur bei leeren Ordnern
			os.Remove(filepath.Dir(filepath.Dir(p)))
		}
		os.Remove(from)
		return "Die alten Daten sind wieder da.", nil
	}
	return "", errors.New("unbekannter Schritt")
}
