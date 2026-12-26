package main

import (
	"bytes"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"os"
	"path"
	"path/filepath"
	"regexp"
	"strconv"
	"strings"
	"sync"
	"time"
)

// Neuere Fassungen der mitgelieferten Programme. Sie liegen im Datenordner des Nutzers und haben
// Vorrang vor den eingebauten. boot9strap, SafeB9SInstaller und Soundhax fehlen hier absichtlich:
// Die Anleitung legt für sie feste Versionen fest.
type component struct {
	Key, Name, Repo, Built string
	Assets                 map[string]string // eingebauter Name -> Dateiname im Release (%s = Version)
	Check                  func(map[string][]byte) error
}

const finalizeBuilt = "v1.10.4-hotfix7"

var githubBase = "https://github.com/"

var components = []component{
	{"luma", "Luma3DS", "LumaTeam/Luma3DS", "v13.5", map[string]string{"luma.zip": "Luma3DS%s.zip"}, checkLuma},
	{"mset9", "MSET9", "hacks-guide/MSET9", "v2.2", map[string]string{"mset9.zip": "MSET9-%s.zip"}, checkMSET9},
	{"otherapp", "universal-otherapp", "TuxSH/universal-otherapp", "v1.4.0", map[string]string{"otherapp.bin": "otherapp.bin"}, func(m map[string][]byte) error {
		if n := len(m["otherapp.bin"]); n < 10_000 || n > 1_000_000 {
			return errBadUpdate
		}
		return nil
	}},
	{"finalize", "Einrichtungshelfer", "hacks-guide/finalize", finalizeBuilt, map[string]string{"finalize.romfs": "finalize.romfs", "x_finalize_helper.firm": "x_finalize_helper.firm"}, func(m map[string][]byte) error {
		if !bytes.HasPrefix(m["finalize.romfs"], []byte("IVFC")) || !bytes.HasPrefix(m["x_finalize_helper.firm"], []byte("FIRM")) {
			return errBadUpdate
		}
		return nil
	}},
}

var errBadUpdate = errors.New("Die neue Fassung sieht anders aus als erwartet. Der Assistent bleibt bei der bisherigen.")

func files(zipped []byte) (map[string][]byte, error) {
	its, err := unzip(zipped, all)
	m := map[string][]byte{}
	for _, i := range its {
		m[i.name] = i.data
	}
	return m, err
}

func checkLuma(m map[string][]byte) error {
	f, err := files(m["luma.zip"])
	if err != nil || !bytes.HasPrefix(f["boot.firm"], []byte("FIRM")) || !bytes.HasPrefix(f["boot.3dsx"], []byte("3DSX")) {
		return errBadUpdate
	}
	return nil
}

func checkMSET9(m map[string][]byte) error {
	f, err := files(m["mset9.zip"])
	if err != nil || !bytes.HasPrefix(f["boot.firm"], []byte("FIRM")) || len(f["b9"]) == 0 || len(f["SafeB9S.bin"]) == 0 {
		return errBadUpdate
	}
	if s := sha256.Sum256(f["boot9strap/boot9strap.firm"]); !bytes.Equal(s[:], f["boot9strap/boot9strap.firm.sha"]) {
		return errBadUpdate
	}
	for _, w := range m9Words { // sonst könnte der Assistent das Skript nicht mehr sicher bedienen
		if !bytes.Contains(f["mset9.py"], []byte(w)) {
			return errBadUpdate
		}
	}
	return nil
}

type stored struct {
	Tag   string            `json:"tag"`
	Files map[string]string `json:"files"` // Name -> SHA-256
}

var updMu sync.Mutex

func updDir() string { return filepath.Join(dataDir(), "updates") }

func readStored() map[string]stored {
	m := map[string]stored{}
	if b, err := os.ReadFile(filepath.Join(updDir(), "stand.json")); err == nil {
		json.Unmarshal(b, &m)
	}
	return m
}

func writeStored(m map[string]stored) error {
	b, _ := json.MarshalIndent(m, "", " ")
	p := filepath.Join(updDir(), "stand.json")
	if err := os.WriteFile(p+".neu", b, 0o644); err != nil {
		return err
	}
	return os.Rename(p+".neu", p)
}

var reNum = regexp.MustCompile(`\d+`)

func newer(a, b string) bool {
	x, y := reNum.FindAllString(a, -1), reNum.FindAllString(b, -1)
	for i := 0; i < len(x) || i < len(y); i++ {
		p, q := 0, 0
		if i < len(x) {
			p, _ = strconv.Atoi(x[i])
		}
		if i < len(y) {
			q, _ = strconv.Atoi(y[i])
		}
		if p != q {
			return p > q
		}
	}
	return false
}

// updated liefert eine heruntergeladene Datei, falls sie neuer als die eingebaute und unbeschädigt ist.
func updated(name string) []byte {
	updMu.Lock()
	defer updMu.Unlock()
	st := readStored()
	for _, c := range components {
		s, ok := st[c.Key]
		if _, mine := c.Assets[name]; !mine || !ok || !newer(s.Tag, c.Built) {
			continue
		}
		b, err := os.ReadFile(filepath.Join(updDir(), c.Key+"-"+name))
		if h := sha256.Sum256(b); err == nil && hex.EncodeToString(h[:]) == s.Files[name] {
			return b
		}
	}
	return nil
}

type compState struct {
	Key     string `json:"key"`
	Name    string `json:"name"`
	Version string `json:"version"`
	Latest  string `json:"latest"`
	New     bool   `json:"new"`
	Own     bool   `json:"own"` // heruntergeladene Fassung ist aktiv
	Err     string `json:"err"`
}

func current() []compState {
	updMu.Lock()
	defer updMu.Unlock()
	st, out := readStored(), []compState{}
	for _, c := range components {
		s := compState{Key: c.Key, Name: c.Name, Version: c.Built}
		if t := st[c.Key].Tag; newer(t, c.Built) {
			s.Version, s.Own = t, true
		}
		out = append(out, s)
	}
	return out
}

var reTag = regexp.MustCompile(`/releases/download/([A-Za-z0-9._\-]+)/`)

// latestTag liest die Version aus der Weiterleitung, die GitHub für das neueste Release schickt.
func latestTag(c component) (string, error) {
	h := http.Client{Timeout: 10 * time.Second, CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }}
	r, err := h.Get(githubBase + c.Repo + "/releases/latest/download/x")
	if err != nil {
		return "", errors.New("GitHub ist nicht erreichbar. Bist du online?")
	}
	r.Body.Close()
	if m := reTag.FindStringSubmatch(r.Header.Get("Location")); m != nil {
		return m[1], nil
	}
	return "", errf("GitHub antwortet unerwartet (%d).", r.StatusCode)
}

func lookup() []compState {
	out := current()
	var wg sync.WaitGroup
	for i, c := range components {
		wg.Add(1)
		go func() {
			defer wg.Done()
			t, err := latestTag(c)
			if err != nil {
				out[i].Err = tr(err.Error())
				return
			}
			out[i].Latest, out[i].New = t, newer(t, out[i].Version)
		}()
	}
	wg.Wait()
	return out
}

func fetch(url string) ([]byte, error) {
	h := http.Client{Timeout: 5 * time.Minute}
	r, err := h.Get(url)
	if err != nil {
		return nil, errors.New("Der Download ist abgebrochen. Bist du online?")
	}
	defer r.Body.Close()
	if r.StatusCode != 200 {
		return nil, errf("Die Datei „%s“ gibt es im neuen Release nicht (%d). Der Assistent bleibt bei der bisherigen Fassung.", path.Base(url), r.StatusCode)
	}
	return io.ReadAll(io.LimitReader(r.Body, 64<<20))
}

// update lädt eine Komponente, prüft sie und schaltet erst dann um.
func update(key string) (string, error) {
	for _, c := range components {
		if c.Key != key {
			continue
		}
		tag, err := latestTag(c)
		if err != nil {
			return "", err
		}
		if !newer(tag, c.Built) {
			return "", errors.New("Du hast schon die neueste Fassung.")
		}
		got, s := map[string][]byte{}, stored{Tag: tag, Files: map[string]string{}}
		for name, asset := range c.Assets {
			b, err := fetch(githubBase + c.Repo + "/releases/download/" + tag + "/" + strings.ReplaceAll(asset, "%s", tag))
			if err != nil {
				return "", err
			}
			h := sha256.Sum256(b)
			got[name], s.Files[name] = b, hex.EncodeToString(h[:])
		}
		if err := c.Check(got); err != nil {
			return "", err
		}
		updMu.Lock()
		defer updMu.Unlock()
		if err := os.MkdirAll(updDir(), 0o755); err != nil {
			return "", err
		}
		st := readStored()
		for name, b := range got {
			if err := os.WriteFile(filepath.Join(updDir(), c.Key+"-"+name), b, 0o644); err != nil {
				return "", err
			}
		}
		st[c.Key] = s
		return tag, writeStored(st)
	}
	return "", errors.New("unbekannte Komponente")
}

func resetUpdate(key string) error {
	updMu.Lock()
	defer updMu.Unlock()
	st := readStored()
	delete(st, key)
	return writeStored(st)
}
