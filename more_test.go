//go:build !windows

package main

import (
	"context"
	"io"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

// memCard ahmt eine Karte nach: size angegeben, real tatsächlich vorhanden.
type memCard struct {
	m     map[int64][]byte
	start int64
	real  int64
	mode  string // "wrap" oder "drop"
}

func (c memCard) pos(off int64) (int64, bool) {
	a := c.start + off
	if a < c.real {
		return a, true
	}
	return a % c.real, c.mode == "wrap"
}
func (c memCard) WriteAt(b []byte, off int64) (int, error) {
	for i := 0; i < len(b); i += 4096 {
		if a, ok := c.pos(off + int64(i)); ok {
			c.m[a] = append([]byte(nil), b[i:i+4096]...)
		}
	}
	return len(b), nil
}
func (c memCard) ReadAt(b []byte, off int64) (int, error) {
	for i := 0; i < len(b); i += 4096 {
		a, ok := c.pos(off + int64(i))
		if d := c.m[a]; ok && d != nil {
			copy(b[i:], d)
		} else {
			clear(b[i : i+4096])
		}
	}
	return len(b), nil
}

var _ io.ReaderAt = memCard{}

func TestQuickProbe(t *testing.T) {
	for _, start := range []int64{1 << 20, 4 << 20, 16 << 20} {
		for _, size := range []int64{2_000_000_000 / 4096 * 4096, 31_900_000_000 / 4096 * 4096, 127_800_000_000 / 4096 * 4096, 511_000_000_000 / 4096 * 4096} {
			if err := quickProbe(memCard{map[int64][]byte{}, start, start + size, ""}, start, size); err != nil {
				t.Errorf("echte Karte %d abgelehnt: %v", size, err)
			}
			for real := int64(1 << 30); real < size; real *= 2 {
				for _, mode := range []string{"wrap", "drop"} {
					if quickProbe(memCard{map[int64][]byte{}, start, real, mode}, start, size) != errFake {
						t.Errorf("Fälschung nicht erkannt: angegeben %d, echt %d, %s, Beginn %d", size, real, mode, start)
					}
				}
			}
		}
	}
}

func TestFullTest(t *testing.T) {
	root := os.Getenv("TEST_SD2")
	if root == "" {
		t.Skip("TEST_SD2 fehlt")
	}
	tDest = t.TempDir()
	d := drive{Letter: "E", rootDir: root}
	m, err := fullTest(context.Background(), d)
	if err != nil || !strings.HasPrefix(m, "Bestanden") {
		t.Fatal(m, err)
	}
	if l, _, _ := scan(root); len(l) != 0 {
		t.Fatal("Reste", l)
	}
	put(t, root+"/foto.jpg", 1000)
	if _, err := fullTest(context.Background(), d); err == nil || !strings.Contains(err.Error(), "Sichere") {
		t.Fatal("Karte mit Inhalt ohne Sicherung getestet", err)
	}
	os.Remove(root + "/foto.jpg")
	ctx, stop := context.WithCancel(context.Background())
	stop()
	if _, err := fullTest(ctx, d); err != errStopped {
		t.Fatal(err)
	}
	if l, _, _ := scan(root); len(l) != 0 {
		t.Fatal("Reste nach Abbruch", l)
	}
}

func TestIDs(t *testing.T) {
	root := t.TempDir()
	A, B := strings.Repeat("a", 32), strings.Repeat("b", 32)
	x, y := strings.Repeat("1", 32), strings.Repeat("2", 32)
	n := root + "/" + n3ds + "/"
	put(t, n+A+"/"+x+"/title/spiel", 500)
	put(t, n+B+"/"+y+"/title/fremd", 100)
	put(t, n+"Private/00020400/foto", 5)
	fix := func(act, keep string, ok bool) {
		t.Helper()
		if m, err := fixIDs(root, act, keep); (err == nil) != ok {
			t.Fatalf("%s: %q %v", act, m, err)
		}
	}
	fix("id0-finish", "", false)
	fix("id0-start", "", true)
	fix("id0-finish", "", false) // Konsole war noch nicht an
	put(t, n+A+"/"+x+"/dbs/title.db", 1)
	os.MkdirAll(n+"Private", 0o755)
	fix("id0-start", "", false)
	fix("id0-finish", "", true)
	for _, p := range []string{n + A + "/" + x + "/title/spiel", n + "Private/00020400/foto", root + "/" + parkID0 + "/" + B + "/" + y + "/title/fremd", root + "/" + parkID0 + "/neu_" + A + "/" + x + "/dbs/title.db"} {
		if !exists(p) {
			t.Error("fehlt:", p)
		}
	}
	if s, _ := readIDs(root); s.Parked {
		t.Error("zweiter Schritt gilt noch als offen")
	}
	// Fehler 05, inklusive Rückweg
	put(t, n+A+"/"+y+idTag+"/title/anders", 9)
	s, err := readIDs(root)
	if err != nil || s.ID0 != 1 || s.Active != 2 || len(s.ID1) != 2 {
		t.Fatalf("%+v %v", s, err)
	}
	fix("id1", "../x", false)
	fix("id1", x, true)
	if l, _ := subIDs(n + A); len(l) != 1 || l[0] != x {
		t.Fatal(l)
	}
	fix("id1", y+idTag, true)
	if l, _ := subIDs(n + A); len(l) != 1 || l[0] != y || !exists(root+"/"+parkID1+"/"+A+"/"+x+"/title/spiel") {
		t.Fatal(l)
	}
}

func TestUpdates(t *testing.T) {
	t.Setenv("XDG_CACHE_HOME", t.TempDir())
	if !newer("v13.10", "v13.5") || newer("v13.5", "v13.5") || !newer("v1.10.4-hotfix8", "v1.10.4-hotfix7") || newer("v1.9", "v1.10.4") {
		t.Fatal("Versionsvergleich")
	}
	for _, c := range lookup() {
		if c.Err != "" {
			t.Error(c.Name, c.Err)
		}
		t.Logf("%s: eingebaut %s, neueste %s, neu %v", c.Name, c.Version, c.Latest, c.New)
	}
	old := make([]component, len(components))
	copy(old, components)
	defer func() { components = old }()
	components = append([]component(nil), old...)
	for i := range components {
		components[i].Built = "v0.1"
	}
	for _, c := range components {
		if tag, err := update(c.Key); err != nil {
			t.Error(c.Key, err)
		} else {
			t.Log(c.Key, tag)
		}
		for n := range c.Assets {
			if updated(n) == nil {
				t.Error("nicht aktiv:", n)
			}
		}
	}
	if _, err := items("mset9", ""); err != nil {
		t.Error(err)
	}
	os.WriteFile(filepath.Join(updDir(), "luma-luma.zip"), []byte("kaputt"), 0o644)
	if updated("luma.zip") != nil {
		t.Error("beschädigte Datei benutzt")
	}
	if err := resetUpdate("mset9"); err != nil || updated("mset9.zip") != nil {
		t.Error("Zurücksetzen", err)
	}
	if checkMSET9(map[string][]byte{"mset9.zip": []byte("x")}) == nil || checkLuma(map[string][]byte{"luma.zip": nil}) == nil {
		t.Error("Unsinn angenommen")
	}
}

func TestReport(t *testing.T) {
	h := t.TempDir()
	t.Setenv("HOME", h)
	if s := scrub(h + "/x " + tID0 + "_user"); strings.Contains(s, h) || strings.Contains(s, tID0) {
		t.Fatal(s)
	}
}
