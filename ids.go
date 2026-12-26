package main

import (
	"errors"
	"os"
	"path/filepath"
	"strings"
	"time"
)

// Hilfe bei mehreren Profilen (ID0, MSET9-Fehler 04) und mehreren Datenordnern (ID1, Fehler 05).
// Alles geschieht durch Verschieben auf derselben Karte. Gelöscht wird nichts.
const (
	n3ds    = "Nintendo 3DS"
	parkID0 = "BACKUP_Nintendo 3DS"
	parkID1 = "BACKUP_ID1"
	idTag   = "_user-id1"
)

type idDir struct {
	Name   string    `json:"name"`
	Bytes  int64     `json:"bytes"`
	Files  int       `json:"files"`
	Time   time.Time `json:"time"`
	Parked bool      `json:"parked"`
}

type idState struct {
	ID0    int     `json:"id0"`
	ID1    []idDir `json:"id1"`    // nur bei genau einem Profil
	Active int     `json:"active"` // Datenordner, die nicht beiseitegelegt sind
	Parked bool    `json:"parked"` // alte Profile liegen beiseite, der zweite Schritt steht aus
	Locale bool    `json:"locale"` // Windows-Einstellung aus Fehler 18 ist aktiv
}

func subIDs(dir string) (out []string, err error) {
	l, err := os.ReadDir(dir)
	for _, e := range l {
		if e.IsDir() && reID.MatchString(strings.TrimSuffix(e.Name(), idTag)) {
			out = append(out, e.Name())
		}
	}
	return
}

func measure(dir, name string, parked bool) idDir {
	d := idDir{Name: name, Parked: parked}
	l, n, _ := scan(filepath.Join(dir, name))
	d.Bytes = n
	for _, f := range l {
		if !f.dir {
			d.Files++
			if f.mod.After(d.Time) {
				d.Time = f.mod
			}
		}
	}
	return d
}

func exists(p string) bool { _, err := os.Lstat(p); return err == nil }

func readIDs(root string) (idState, error) {
	s := idState{ID1: []idDir{}, Parked: exists(filepath.Join(root, parkID0)), Locale: utf8Locale()}
	if l, _ := filepath.Glob(filepath.Join(root, parkID0, "neu_*")); len(l) > 0 {
		s.Parked = false // schon erledigt
	}
	id0, err := subIDs(filepath.Join(root, n3ds))
	if err != nil && !os.IsNotExist(err) {
		return s, err
	}
	if s.ID0 = len(id0); s.ID0 != 1 {
		return s, nil
	}
	dir := filepath.Join(root, n3ds, id0[0])
	l, err := subIDs(dir)
	if err != nil {
		return s, err
	}
	s.Active = len(l)
	for _, n := range l {
		s.ID1 = append(s.ID1, measure(dir, n, false))
	}
	park := filepath.Join(root, parkID1, id0[0])
	l, _ = subIDs(park)
	for _, n := range l {
		s.ID1 = append(s.ID1, measure(park, n, true))
	}
	return s, nil
}

func fixIDs(root, act, keep string) (string, error) {
	base, park := filepath.Join(root, n3ds), filepath.Join(root, parkID0)
	id0, err := subIDs(base)
	if err != nil {
		return "", errors.New("Der Ordner „Nintendo 3DS“ fehlt noch. Schalte die Konsole einmal mit eingelegter Karte ein und warte auf das HOME-Menü.")
	}
	switch act {
	case "id0-start":
		if len(id0) == 1 {
			return "", errors.New("Auf der Karte ist schon genau ein Profil. Hier ist nichts zu tun.")
		}
		if exists(park) {
			return "", errors.New("Alte Profile liegen schon beiseite. Mach mit dem zweiten Schritt weiter.")
		}
		if err := os.Rename(base, park); err != nil {
			return "", errf("Die Profile ließen sich nicht beiseitelegen: %v", err)
		}
		return "Die alten Profile liegen jetzt beiseite.", nil
	case "id0-finish":
		if !exists(park) {
			return "", errors.New("Es liegen keine alten Profile beiseite. Beginne mit dem ersten Schritt.")
		}
		if len(id0) != 1 {
			return "", errors.New("Die Konsole hat noch kein neues Profil angelegt. Schalte sie mit eingelegter Karte ein, warte auf das HOME-Menü und lass sie eine Minute an.")
		}
		old := filepath.Join(park, id0[0])
		if !exists(old) {
			return sf("Keines der alten Profile gehört zu dieser Konsole. Sie benutzt jetzt das neue. Die alten liegen weiter in „%s“.", parkID0), nil
		}
		fresh := filepath.Join(park, "neu_"+id0[0])
		now := filepath.Join(base, id0[0])
		if exists(fresh) {
			return "", errors.New("Dieses Profil wurde schon einmal zurückgeholt. Erstelle einen Fehlerbericht.")
		}
		if err := os.Rename(now, fresh); err != nil {
			return "", err
		}
		if err := os.Rename(old, now); err != nil {
			os.Rename(fresh, now)
			return "", err
		}
		if p := filepath.Join(park, "Private"); exists(p) {
			cur := filepath.Join(base, "Private")
			if !exists(cur) || os.Rename(cur, filepath.Join(park, "neu_Private")) == nil {
				if err := os.Rename(p, cur); err != nil {
					return "", err
				}
			}
		}
		return sf("Dein richtiges Profil ist wieder an seinem Platz. Die übrigen liegen in „%s“.", parkID0), nil
	case "id1":
		if len(id0) != 1 {
			return "", codeErr{"04", m9Err["04"]}
		}
		if !reID.MatchString(strings.TrimSuffix(keep, idTag)) {
			return "", errors.New("Wähle zuerst einen Datenordner aus.")
		}
		dir, side := filepath.Join(base, id0[0]), filepath.Join(root, parkID1, id0[0])
		if !exists(filepath.Join(dir, keep)) && !exists(filepath.Join(side, keep)) {
			return "", errors.New("Diesen Datenordner gibt es nicht mehr.")
		}
		if err := os.MkdirAll(side, 0o755); err != nil {
			return "", err
		}
		l, err := subIDs(dir)
		if err != nil {
			return "", err
		}
		for _, n := range l {
			if n == keep {
				continue
			}
			if exists(filepath.Join(side, n)) {
				return "", errors.New("Ein Ordner mit diesem Namen liegt schon beiseite. Erstelle einen Fehlerbericht.")
			}
			if err := os.Rename(filepath.Join(dir, n), filepath.Join(side, n)); err != nil {
				return "", err
			}
		}
		if !exists(filepath.Join(dir, keep)) {
			if err := os.Rename(filepath.Join(side, keep), filepath.Join(dir, keep)); err != nil {
				return "", err
			}
		}
		if err := cleanID1(root); err != nil {
			return "", err
		}
		return sf("Der gewählte Datenordner ist jetzt der einzige. Die anderen liegen in „%s“.", parkID1), nil
	}
	return "", errors.New("unbekannte Aktion")
}
