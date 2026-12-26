//go:build !windows

package main

import (
	"archive/zip"
	"bytes"
	"context"
	"encoding/binary"
	"errors"
	"image/png"
	"net"
	"net/http"
	"net/http/httptest"
	"net/netip"
	"os"
	"path/filepath"
	"reflect"
	"strings"
	"testing"
	"time"
)

// stores liefert einen leeren Ordner als Karte und, wenn TEST_FTP gesetzt ist, denselben über ftpd.
func stores(t *testing.T) map[string]store {
	m := map[string]store{"Karte": cardStore{t.TempDir()}}
	if a := os.Getenv("TEST_FTP"); a != "" {
		c, err := ftpDial(a)
		if err != nil {
			t.Fatal(err)
		}
		t.Cleanup(c.drop)
		m["WLAN"] = ftpStore{c}
	}
	return m
}

func need(t *testing.T, err error) {
	t.Helper()
	if err != nil {
		t.Fatal(err)
	}
}

func TestSaves(t *testing.T) {
	ctx := context.Background()
	for name, s := range stores(t) {
		t.Run(name, func(t *testing.T) {
			tDest = t.TempDir()
			s.del(ctx, "/3ds")
			if _, _, err := saveSaves(ctx, s, tDest, "k1"); err == nil || !strings.Contains(err.Error(), "Checkpoint") {
				t.Fatal("ohne Kopien:", err)
			}
			at := checkpointDir + "/saves/0x01234 Pokémon X/20260101-120000/"
			need(t, s.write(ctx, at+"main", []byte("alt")))
			need(t, s.write(ctx, at+"unter/b", []byte("b")))
			need(t, s.write(ctx, checkpointDir+"/extdata/0x01234 Pokémon X/e1/icon", []byte("i")))
			_, dir, err := saveSaves(ctx, s, tDest, "k1")
			need(t, err)
			if b, _ := os.ReadFile(filepath.Join(dir, "saves/0x01234 Pokémon X/20260101-120000/main")); string(b) != "alt" {
				t.Fatal("Inhalt fehlt")
			}
			m, d2, err := saveSaves(ctx, s, tDest, "k1")
			if err != nil || d2 != dir || !strings.Contains(m, "nichts geändert") || len(backups()) != 1 {
				t.Fatal("doppelt:", m, d2, err)
			}
			if _, err := verifyBackup(ctx, dir); err != nil {
				t.Fatal(err)
			}
			if m, err := returnSaves(ctx, s, dir); err != nil || !strings.HasPrefix(m, "Alle") {
				t.Fatal(m, err)
			}
			// auf der Konsole wurde die Kopie überschrieben: beide müssen bleiben
			need(t, s.write(ctx, at+"main", []byte("neu")))
			for i := 0; i < 2; i++ { // beim zweiten Mal ist nichts mehr zu tun
				if m, err := returnSaves(ctx, s, dir); err != nil || strings.HasPrefix(m, "Alle") != (i == 1) {
					t.Fatal(i, m, err)
				}
			}
			for p, want := range map[string]string{at + "main": "neu", strings.TrimSuffix(at, "/") + " PC/main": "alt", strings.TrimSuffix(at, "/") + " PC/unter/b": "b"} {
				if b, err := s.read(ctx, p, 100); err != nil || string(b) != want {
					t.Error(p, string(b), err)
				}
			}
			if _, err := s.read(ctx, at+"main", 2); !errors.Is(err, errTooBig) {
				t.Error("Grenze:", err)
			}
		})
	}
}

func bmp(w, h int, up bool) []byte {
	b := make([]byte, 0x40)
	copy(b, "BM")
	le := binary.LittleEndian
	hh := int32(h)
	if !up {
		hh = -hh
	}
	le.PutUint32(b[10:], 0x40)
	le.PutUint32(b[18:], uint32(w))
	le.PutUint32(b[22:], uint32(hh))
	le.PutUint16(b[28:], 24)
	for y := 0; y < h; y++ {
		row := make([]byte, (w*3+3)&^3)
		if (y == h-1) == up { // oberste Zeile des Bildes ist rot
			for x := 0; x < w; x++ {
				row[x*3+2] = 255
			}
		}
		b = append(b, row...)
	}
	return b
}

func TestShots(t *testing.T) {
	ctx := context.Background()
	for _, up := range []bool{true, false} {
		m, err := decodeBMP(bmp(5, 3, up))
		need(t, err)
		if m.RGBAAt(4, 0).R != 255 || m.RGBAAt(0, 2).R != 0 {
			t.Error("Zeilen vertauscht", up)
		}
	}
	x := bmp(400, 240, true)
	for _, b := range [][]byte{nil, x[:50], x[:len(x)-9], bytes.Repeat([]byte{255}, 100), append([]byte("BM"), bytes.Repeat([]byte{255}, 100)...)} {
		if _, err := decodeBMP(b); err == nil {
			t.Error("kaputtes Bild angenommen")
		}
	}
	for name, s := range stores(t) {
		t.Run(name, func(t *testing.T) {
			tDest = t.TempDir()
			s.del(ctx, "/luma/screenshots")
			if l, err := listShots(ctx, s); err != nil || len(l) != 0 {
				t.Fatal(l, err)
			}
			a, b := "2026-01-02_10-00-00.000", "2026-01-03_10-00-00.000"
			for n, d := range map[string][]byte{a + "_top.bmp": x, a + "_bot.bmp": bmp(320, 240, true), a + "_top_right.bmp": x, b + "_top.bmp": x, "rosalina_menu_1.bmp": bmp(320, 240, true), "kaputt.bmp": []byte("BM")} {
				need(t, s.write(ctx, shotDir+"/"+n, d))
			}
			l, err := listShots(ctx, s)
			need(t, err)
			if len(l) != 4 || l[2].Name != b || !reflect.DeepEqual(l[3].Files, []string{a + "_top.bmp", a + "_bot.bmp", a + "_top_right.bmp"}) {
				t.Fatalf("%+v", l)
			}
			for i, want := range []string{"Neue Bilder: 3", "Neue Bilder: 0"} {
				m, dir, err := saveShots(ctx, s, nil, false)
				if err != nil || !strings.Contains(m, want) || !strings.Contains(m, "ausgelassen: 1") {
					t.Fatal(i, m, err)
				}
				f, err := os.Open(filepath.Join(dir, a+".png"))
				need(t, err)
				p, err := png.Decode(f)
				f.Close()
				need(t, err)
				if p.Bounds().Dx() != 400 || p.Bounds().Dy() != 480 {
					t.Error("Größe", p.Bounds())
				}
			}
			if m, dir, err := saveShots(ctx, s, []string{a}, true); err != nil || !strings.Contains(m, "Neue Bilder: 3") || !exists(filepath.Join(dir, a+"_bot.png")) {
				t.Error(m, err)
			}
			if _, err := shotImage(ctx, s, []string{"../../boot.bmp"}); err == nil {
				t.Error("fremder Pfad")
			}
		})
	}
}

func zipOf(t *testing.T, m map[string][]byte) []byte {
	var b bytes.Buffer
	z := zip.NewWriter(&b)
	for n, d := range m {
		w, err := z.Create(n)
		need(t, err)
		w.Write(d)
	}
	need(t, z.Close())
	return b.Bytes()
}

func TestDesigns(t *testing.T) {
	ctx := context.Background()
	smdh := make([]byte, 0x36c0)
	copy(smdh, "SMDH")
	for at, s := range map[int]string{8: "Mein Thema ♥", 0x88: "Text", 0x188: "Autor"} {
		for i, r := range []rune(s) {
			binary.LittleEndian.PutUint16(smdh[at+i*2:], uint16(r))
		}
	}
	splash := make([]byte, 400*240*3)
	splash[239*3+2] = 255 // Punkt oben links, rot
	if m := splashImage(splash, 400); m == nil {
		t.Fatal("Startbild")
	} else if r, _, _, _ := m.At(0, 0).RGBA(); r != 0xffff {
		t.Error("Startbild ist verdreht")
	}
	theme := map[string][]byte{"Ordner/body_LZ.bin": []byte("x"), "Ordner/info.smdh": smdh, "Ordner/bgm.bcstm": []byte("m"), "Liesmich.txt": []byte("?")}
	for name, s := range stores(t) {
		t.Run(name, func(t *testing.T) {
			s.del(ctx, "/Themes")
			s.del(ctx, "/Splashes")
			p, err := putDesign(ctx, s, "../../b?ö:se.zip", zipOf(t, theme))
			if err != nil || p != "/Themes/b_ö_se.zip" {
				t.Fatal(p, err)
			}
			d, err := designAt(ctx, s, p)
			if err != nil || d.Name != "Mein Thema ♥" || d.Author != "Autor" || d.Desc != "Text" || !d.Music || d.Kind != "theme" {
				t.Fatalf("%+v %v", d, err)
			}
			b, err := s.read(ctx, p, maxDesign)
			need(t, err)
			if f, err := files(b); err != nil || f["body_LZ.bin"] == nil || len(f) != 3 {
				t.Error("nicht umgepackt", err)
			}
			if _, err := putDesign(ctx, s, "B_Ö_SE.zip", zipOf(t, theme)); err == nil && name == "Karte" {
				t.Log("Groß- und Kleinschreibung bei Umlauten")
			}
			if _, err := putDesign(ctx, s, "b_ö_se.ZIP", zipOf(t, theme)); err == nil || !strings.Contains(err.Error(), "schon") {
				t.Error("überschrieben", err)
			}
			if p, err = putDesign(ctx, s, "bild.zip", zipOf(t, map[string][]byte{"splash.bin": splash})); err != nil || p != "/Splashes/bild.zip" {
				t.Fatal(p, err)
			}
			if d, err := designAt(ctx, s, p); err != nil || !strings.HasPrefix(d.Img, "data:image/png") || d.Name != "bild" {
				t.Errorf("%.80v %v", d, err)
			}
			for n, d := range map[string][]byte{"a": []byte("keine ZIP"), "b": zipOf(t, map[string][]byte{"x.txt": nil})} {
				if _, err := putDesign(ctx, s, n, d); err == nil {
					t.Error("angenommen:", n)
				}
			}
			need(t, s.write(ctx, "/Themes/Offen/body_LZ.bin", []byte("x")))
			need(t, s.write(ctx, "/Themes/Offen/info.smdh", smdh))
			if d, err := designAt(ctx, s, "/Themes/Offen"); err != nil || d.Author != "Autor" {
				t.Error(d, err)
			}
			if l, err := listDesigns(ctx, s); err != nil || len(l) != 3 {
				t.Error(l, err)
			}
			need(t, s.del(ctx, "/Themes/Offen"))
			if l, _ := listDesigns(ctx, s); len(l) != 2 {
				t.Error("nicht gelöscht", l)
			}
		})
	}
	for p, want := range map[string]bool{"/Themes/a.zip": true, "/Themes": false, "/Themes/../luma": false, "/Themes/a/b": false, "/luma/config.ini": false, "/": false} {
		if designPath(p) != want {
			t.Error("Pfad", p)
		}
	}
}

func TestRescue(t *testing.T) {
	r := t.TempDir()
	id := strings.Repeat("0a", 16)
	base := filepath.Join(r, n3ds, id, id, "extdata", "00000000")
	put := func(p, s string) {
		need(t, os.MkdirAll(filepath.Dir(p), 0o755))
		need(t, os.WriteFile(p, []byte(s), 0o644))
	}
	has := func(p, s string) {
		t.Helper()
		if b, _ := os.ReadFile(p); string(b) != s {
			t.Errorf("%s: %q statt %q", p, b, s)
		}
	}
	do := func(act string, ok bool) {
		t.Helper()
		if _, err := rescue(r, act); (err == nil) != ok {
			t.Errorf("%s: %v", act, err)
		}
	}
	put(filepath.Join(base, "00000098", "a"), "alt")
	put(filepath.Join(base, "000002CE", "a"), "thema")
	put(filepath.Join(base, "00000999", "a"), "spiel")
	do("home-back", false)
	do("home", true)
	do("home", false)
	if exists(filepath.Join(base, "00000098")) || !readRescue(r).Home || readRescue(r).Theme {
		t.Error("HOME liegt nicht beiseite")
	}
	has(filepath.Join(base, "000002CE", "a"), "thema")
	has(filepath.Join(base, "00000999", "a"), "spiel")
	put(filepath.Join(base, "00000098", "a"), "neu") // hat die Konsole inzwischen angelegt
	do("home-back", true)
	has(filepath.Join(base, "00000098", "a"), "alt")
	if readRescue(r).Home {
		t.Error("HOME liegt noch beiseite")
	}
	do("theme", true)
	do("theme-back", true)
	has(filepath.Join(base, "000002CE", "a"), "thema")
	do("n3ds-on", false)
	do("n3ds-off", true)
	do("n3ds-off", false)
	put(filepath.Join(r, n3ds, "neu"), "x")
	do("n3ds-on", true)
	has(filepath.Join(base, "00000098", "a"), "alt")
	if s := readRescue(r); s != (rescueState{N3DS: true}) {
		t.Errorf("%+v", s)
	}
	do("quatsch", false)
}

func TestPretendo(t *testing.T) {
	z := zipOf(t, map[string][]byte{"3ds/nimbus.3dsx": []byte("3DSX1"), "3ds/nimbus/update/nimbus.3gx": []byte("g"), "cias/nimbus.cia": []byte("c"), "boot.firm": []byte("fremd")})
	s := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		switch {
		case strings.HasSuffix(r.URL.Path, "/latest/download/x"):
			http.Redirect(w, r, "/"+nimbusRepo+"/releases/download/v2.2.0/x", 302)
		case r.URL.Path == "/"+nimbusRepo+"/releases/download/v2.2.0/combined.2.2.0.zip":
			w.Write(z)
		default:
			http.NotFound(w, r)
		}
	}))
	defer s.Close()
	old := githubBase
	githubBase = s.URL + "/"
	defer func() { githubBase = old }()
	r := t.TempDir()
	d := drive{rootDir: r, Free: 1 << 30}
	m, err := setPretendo(d)
	if err != nil || !strings.Contains(m, "Schalter") {
		t.Fatal(m, err)
	}
	if st, err := readPretendo(d); err != nil || st != (pretendoState{true, true, -1}) { // Luma3DS kam gleich mit
		t.Errorf("%+v %v", st, err)
	}
	ini := "# generated by Luma3DS v13.5\r\n[boot]\r\nenable_external_firm_and_modules = 0\r\nenable_game_patching = 1\r\nplugin_loader_enabled=0\r\nsplash_position = 0\r\n"
	need(t, os.MkdirAll(filepath.Join(r, "luma"), 0o755))
	need(t, os.WriteFile(filepath.Join(r, "luma", "config.ini"), []byte(ini), 0o644))
	if m, err = setPretendo(d); err != nil || !strings.Contains(m, "passend") {
		t.Fatal(m, err)
	}
	b, _ := os.ReadFile(filepath.Join(r, "luma", "config.ini"))
	want := strings.Replace(strings.Replace(ini, "modules = 0", "modules = 1", 1), "enabled=0", "enabled=1", 1)
	if string(b) != want {
		t.Errorf("%q", b)
	}
	if st, _ := readPretendo(d); st.Settings != 1 {
		t.Errorf("%+v", st)
	}
	if b, _ := os.ReadFile(filepath.Join(r, "boot.firm")); string(b) == "fremd" {
		t.Error("boot.firm aus dem Archiv übernommen")
	}
}

func TestFind(t *testing.T) {
	old := ownNets
	defer func() { ownNets = old }()
	ownNets = func() []netip.Addr { return nil }
	serve := func(greet string) string {
		l, err := net.Listen("tcp", "127.0.0.1:0")
		need(t, err)
		t.Cleanup(func() { l.Close() })
		go func() {
			for {
				c, err := l.Accept()
				if err != nil {
					return
				}
				c.Write([]byte(greet))
				time.Sleep(50 * time.Millisecond)
				c.Close()
			}
		}()
		return l.Addr().String()
	}
	for g, want := range map[string]bool{"220 Hello!\r\n": true, "220-ftpd\r\n220 x\r\n": true, "HTTP/1.1 400\r\n": false, "": false} {
		if ftpGreets(serve(g), time.Second) != want {
			t.Errorf("%q", g)
		}
	}
	if l := ftpFind("unsinn"); l == nil || len(l) != 0 {
		t.Error(l)
	}
}

func TestAppAge(t *testing.T) {
	s := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) { w.Write([]byte("3DSX neu")) }))
	defer s.Close()
	old := githubBase
	githubBase = s.URL + "/"
	defer func() { githubBase = old }()
	p := filepath.Join(t.TempDir(), "a.3dsx")
	a := hbApp{Key: "a", File: "a.3dsx"}
	for _, c := range []struct {
		data, known, have string
		old               bool
	}{{"3DSX neu", "", "v2", false}, {"3DSX älter", "", "", true}, {"3DSX älter", "v1", "v1", true}, {"3DSX x", "v2", "v2", false}} {
		need(t, os.WriteFile(p, []byte(c.data), 0o644))
		k := map[string]string{}
		if c.known != "" {
			k["a "+hashOf([]byte(c.data))] = c.known
		}
		if h, o := appAge(p, a, "v2", k); h != c.have || o != c.old {
			t.Errorf("%+v: %q %v", c, h, o)
		}
	}
}
