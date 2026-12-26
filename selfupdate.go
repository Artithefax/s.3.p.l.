package main

import (
	"bytes"
	"crypto/ed25519"
	"encoding/base64"
	"errors"
	"os"
	"path/filepath"
	"regexp"
	"strings"
)

// Selbst-Update. Ohne festgelegten Download-Ort (selfRepo leer) ist es abgeschaltet.
// Der Zweig „download“ im Repo enthält SHA256.txt (erste Zeile „# Version x.y.z“) und die dort genannten Dateien.
var selfRepo = "Artithefax/s.3.p.l."

const exeName = "S3PL.exe"

var reSum = regexp.MustCompile(`(?m)^([0-9a-f]{64}) [ *]([A-Za-z0-9._\-]+)\r?$`)

var reVersion = regexp.MustCompile(`(?m)^# Version ([0-9]+(?:\.[0-9]+)+)\r?$`)

// selfKey ist der öffentliche Teil des Schlüssels, mit dem jede SHA256.txt unterschrieben ist (werkzeug/signieren.go).
// Wer nur das GitHub-Konto übernimmt, kann damit noch keine falsche Fassung verteilen.
var selfKey = "xcDcu1I3OqAAGVyyzfum2oWyPAn+u9DejvqlsIFqer4="

// signed prüft die Unterschrift in der letzten Zeile und liefert den Text davor.
func signed(b []byte) ([]byte, error) {
	text, sig, ok := bytes.Cut(b, []byte("# Signatur "))
	key, err := base64.StdEncoding.DecodeString(selfKey)
	raw, e := base64.StdEncoding.DecodeString(strings.TrimSpace(string(sig)))
	if !ok || err != nil || e != nil || len(key) != ed25519.PublicKeySize || !ed25519.Verify(key, text, raw) {
		return nil, errors.New("Die neue Fassung trägt keine gültige Unterschrift. Es wurde nichts verändert.")
	}
	return text, nil
}

func selfBase() string { return rawBase + selfRepo + "/download/" }

type selfState struct {
	Version string `json:"version"`
	Latest  string `json:"latest"`
	New     bool   `json:"new"`
	On      bool   `json:"on"`
}

func selfCheck() (selfState, error) {
	s, _, err := selfSums()
	return s, err
}

func selfSums() (selfState, []byte, error) {
	s := selfState{Version: appVersion, On: selfRepo != ""}
	if !s.On {
		return s, nil, nil
	}
	b, err := fetch(selfBase() + "SHA256.txt")
	if err != nil {
		return s, nil, err
	}
	if b, err = signed(b); err != nil {
		return s, nil, err
	}
	m := reVersion.FindSubmatch(b)
	if m == nil {
		return s, nil, errors.New("Der Download ist beschädigt. Es wurde nichts verändert.")
	}
	s.Latest = string(m[1])
	s.New = newer(s.Latest, appVersion)
	return s, b, nil
}

// selfUpdate lädt alles Nötige, prüft es und tauscht erst dann aus. Bei einem Fehler
// steht die alte Fassung wieder an ihrem Platz.
func selfUpdate(exe string) error {
	s, sums, err := selfSums()
	if err != nil {
		return err
	}
	if !s.New {
		return errors.New("Du hast schon die neueste Fassung.")
	}
	dir := filepath.Dir(exe)
	type swap struct{ to, tmp, old string }
	var todo []swap
	defer func() {
		for _, x := range todo {
			os.Remove(x.tmp)
		}
	}()
	hasExe := false
	for _, m := range reSum.FindAllStringSubmatch(string(sums), -1) {
		to := filepath.Join(dir, "daten", m[2])
		if m[2] == exeName {
			to, hasExe = exe, true
		} else if _, ok := extern[m[2]]; !ok {
			continue
		}
		if b, err := os.ReadFile(to); err == nil && hashOf(b) == m[1] {
			continue
		}
		b, err := fetch(selfBase() + m[2])
		if err != nil {
			return err
		}
		if hashOf(b) != m[1] || to == exe && !bytes.HasPrefix(b, []byte("MZ")) {
			return errors.New("Der Download ist beschädigt. Es wurde nichts verändert.")
		}
		os.MkdirAll(filepath.Dir(to), 0o755)
		x := swap{to, to + ".neu", to + ".alt"}
		todo = append(todo, x)
		if err := os.WriteFile(x.tmp, b, 0o755); err != nil {
			return errf("Die neue Fassung ließ sich nicht speichern: %v", err)
		}
	}
	if !hasExe {
		return errors.New("Im neuen Release fehlt das Programm. Es wurde nichts verändert.")
	}
	for i, x := range todo {
		os.Remove(x.old)
		err := os.Rename(x.to, x.old)
		if os.IsNotExist(err) {
			err = nil
		}
		if err == nil {
			err = os.Rename(x.tmp, x.to)
		}
		if err != nil {
			for _, y := range todo[:i+1] {
				if exists(y.old) {
					os.Remove(y.to)
					os.Rename(y.old, y.to)
				}
			}
			return errf("Die neue Fassung ließ sich nicht einsetzen: %v", err)
		}
	}
	return nil
}

// dropOld entfernt beim Start, was vom letzten Update übrig ist.
func dropOld(exe string) {
	for _, p := range []string{exe, filepath.Join(filepath.Dir(exe), "daten", "finalize.romfs"), filepath.Join(filepath.Dir(exe), "daten", "python.zip")} {
		if strings.HasSuffix(p, ".exe") || exists(p) {
			os.Remove(p + ".alt")
		}
	}
}
