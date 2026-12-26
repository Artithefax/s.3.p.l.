package main

import (
	"bytes"
	"errors"
	"os"
	"path/filepath"
	"regexp"
	"strings"
)

// Pretendo ersetzt die abgeschalteten Nintendo-Server. Nötig sind Luma3DS ab 13.0, das Programm Nimbus
// mit seinen Dateien und drei Schalter in den Einstellungen von Luma3DS.

const nimbusRepo = "PretendoNetwork/nimbus"

var lumaKeys = []string{"enable_external_firm_and_modules", "enable_game_patching", "plugin_loader_enabled"}

type pretendoState struct {
	Luma     bool `json:"luma"`     // 13.0 oder neuer
	Nimbus   bool `json:"nimbus"`   // liegt auf der Karte
	Settings int  `json:"settings"` // 1 alles an, 0 etwas aus, -1 keine Einstellungsdatei
}

func iniKey(k string) *regexp.Regexp {
	return regexp.MustCompile(`(?m)^([ \t]*` + k + `[ \t]*=[ \t]*)(\d+)`)
}

func readPretendo(d drive) (pretendoState, error) {
	c, err := readLuma(d.rootDir)
	if err != nil {
		return pretendoState{}, err
	}
	s := pretendoState{Luma: c.Luma == "ok" || c.Luma == "other" && c.LumaWas != "" && !newer("v13.0", c.LumaWas), Settings: -1}
	s.Nimbus = exists(filepath.Join(d.rootDir, "3ds", "nimbus.3dsx")) && exists(filepath.Join(d.rootDir, "3ds", "nimbus", "update", "nimbus.3gx"))
	if b, err := os.ReadFile(filepath.Join(d.rootDir, "luma", "config.ini")); err == nil {
		s.Settings = 1
		for _, k := range lumaKeys {
			if m := iniKey(k).FindSubmatch(b); m == nil {
				s.Settings = -1
				break
			} else if string(m[2]) == "0" {
				s.Settings = 0
			}
		}
	}
	return s, nil
}

func setPretendo(d drive) (string, error) {
	s, err := readPretendo(d)
	if err != nil {
		return "", err
	}
	tag, err := latestTag(component{Repo: nimbusRepo})
	if err != nil {
		return "", err
	}
	b, err := fetch(githubBase + nimbusRepo + "/releases/download/" + tag + "/combined." + strings.TrimPrefix(tag, "v") + ".zip")
	if err != nil {
		return "", err
	}
	its, err := unzip(b, func(n string) string {
		if strings.HasPrefix(n, "3ds/") || strings.HasPrefix(n, "cias/") {
			return n
		}
		return ""
	})
	ok := 0
	for _, i := range its {
		if i.name == "3ds/nimbus.3dsx" && bytes.HasPrefix(i.data, []byte("3DSX")) || i.name == "3ds/nimbus/update/nimbus.3gx" && len(i.data) > 0 {
			ok++
		}
	}
	if err != nil || ok != 2 {
		return "", errBadUpdate
	}
	if !s.Luma {
		l, err := items("restore", "")
		if err != nil {
			return "", err
		}
		its = append(l, its...)
	}
	if s.Settings == 0 {
		ini, err := os.ReadFile(filepath.Join(d.rootDir, "luma", "config.ini"))
		if err != nil {
			return "", err
		}
		for _, k := range lumaKeys {
			ini = iniKey(k).ReplaceAll(ini, []byte("${1}1"))
		}
		its = append(its, item{"luma/config.ini", ini})
	}
	var need uint64
	for _, i := range its {
		need += uint64(len(i.data)) + 65536
	}
	if d.Free < need {
		return "", errors.New("Auf der SD-Karte ist zu wenig Platz.")
	}
	if err := writeItems(d.rootDir, its); err != nil {
		return "", errf("Kopieren abgebrochen: %v", err)
	}
	if s.Settings < 0 {
		return sf("Fertig. Nimbus %s ist auf der Karte. Die Schalter von Luma3DS stellst du gleich an der Konsole um.", strings.TrimPrefix(tag, "v")), nil
	}
	return sf("Fertig. Nimbus %s ist auf der Karte, und Luma3DS ist passend eingestellt.", strings.TrimPrefix(tag, "v")), nil
}
