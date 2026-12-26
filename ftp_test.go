//go:build !windows

package main

import (
	"bytes"
	"context"
	"crypto/rand"
	"errors"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"testing/iotest"
	"time"
)

func TestFTPAddr(t *testing.T) {
	for in, want := range map[string]string{
		"192.168.178.25": "192.168.178.25:5000", " 192,168,178,25 ": "192.168.178.25:5000", "ftp://10.0.0.7:5000/": "10.0.0.7:5000", "192.168.1.5:21": "192.168.1.5:21",
		"8.8.8.8": "", "192.168.1": "", "192.168.1.300": "", "example.com": "", "": "", "192.168.1.5:99999": "", "127.0.0.1": "",
	} {
		if got, err := ftpAddr(in); got != want || (err == nil) != (want != "") {
			t.Errorf("%q: %q %v", in, got, err)
		}
	}
	for _, l := range []string{"Type=file;Size=5; ..", "Type=file;Size=5; a/b", "Type=cdir; x", "Unsinn"} {
		if e, ok := parseMLSD(l); ok && ftpName(e.Name) {
			t.Errorf("angenommen: %q", l)
		}
	}
	if e, ok := parseLIST("-rw-rw-rw- 1 3DS 3DS 1234 Jan 01 2024 mein spiel.cia"); !ok || e.Name != "mein spiel.cia" || e.Size != 1234 || e.Dir {
		t.Error("LIST", e, ok)
	}
	for p, want := range map[string]bool{"/Nintendo 3DS": true, "/nintendo 3ds/abc": true, "/boot.firm": true, "/luma": true, "/luma/config.ini": false, "/3ds": false, "/": true, "/cias/boot.firm": false} {
		if ftpSystem(p) != want {
			t.Error("Schutz", p)
		}
	}
}

// TEST_FTP zeigt auf ein laufendes ftpd, TEST_FTP_DIR auf dessen Ordner im Dateisystem.
func TestFTP(t *testing.T) {
	addr, disk := os.Getenv("TEST_FTP"), os.Getenv("TEST_FTP_DIR")
	if addr == "" {
		t.Skip("TEST_FTP fehlt")
	}
	ctx := context.Background()
	tDest = t.TempDir()
	must := func(err error) {
		t.Helper()
		if err != nil {
			t.Fatal(err)
		}
	}
	c, err := ftpDial(addr)
	must(err)
	big := make([]byte, 30<<20)
	rand.Read(big)
	must(c.put(ctx, disk+"/neu/Ünter ordner/größe (1).cia", bytes.NewReader(big), int64(len(big))))
	got, err := os.ReadFile(disk + "/neu/Ünter ordner/größe (1).cia")
	must(err)
	if !bytes.Equal(got, big) {
		t.Fatal("hoch: Inhalt falsch")
	}
	must(c.put(ctx, disk+"/neu/klein.txt", strings.NewReader("alt"), 3))
	must(c.put(ctx, disk+"/neu/klein.txt", strings.NewReader("neuer"), 5))
	must(c.put(ctx, disk+"/neu/leer.txt", strings.NewReader(""), 0))
	if b, _ := os.ReadFile(disk + "/neu/klein.txt"); string(b) != "neuer" {
		t.Fatalf("ersetzt: %q", b)
	}
	// Abbruch mitten in der Datei: die alte bleibt, kein Rest
	if err := c.put(ctx, disk+"/neu/klein.txt", iotest.TimeoutReader(bytes.NewReader(big)), int64(len(big))); err == nil {
		t.Fatal("Abbruch nicht gemeldet")
	}
	time.Sleep(200 * time.Millisecond)
	if b, _ := os.ReadFile(disk + "/neu/klein.txt"); string(b) != "neuer" {
		t.Fatalf("nach Abbruch: %q", b)
	}
	if m, _ := filepath.Glob(disk + "/neu/*.teil"); len(m) > 0 {
		t.Fatal("Rest", m)
	}
	c, err = ftpDial(addr)
	must(err)
	l, err := c.list(ctx, disk+"/neu")
	must(err)
	if len(l) != 3 || !l[0].Dir || l[0].Name != "Ünter ordner" || l[1].Name != "klein.txt" || l[1].Size != 5 || len(l[1].Time) != 14 {
		t.Fatalf("%+v", l)
	}
	x, err := c.clash(ctx, disk, []string{"neu/KLEIN.txt", "neu/fehlt.txt", "fehlt/auch/a.txt"})
	must(err)
	if len(x) != 1 || x[0] != "neu/KLEIN.txt" {
		t.Fatal(x)
	}
	for i, want := range []string{"neu", "neu (2)"} {
		_, dir, err := c.get(ctx, disk, []string{"neu"})
		must(err)
		if b, _ := os.ReadFile(filepath.Join(dir, want, "Ünter ordner", "größe (1).cia")); !bytes.Equal(b, big) {
			t.Fatal("runter", i)
		}
	}
	stopped, stop := context.WithCancel(ctx)
	stop()
	if _, _, err := c.get(stopped, disk, []string{"neu"}); !errors.Is(err, errStopped) {
		t.Fatal("Stopp", err)
	}
	c, err = ftpDial(addr)
	must(err)
	if _, err := c.list(ctx, disk+"/gibtsnicht"); err == nil {
		t.Fatal("fehlender Ordner")
	}
	if _, err := c.remove(ctx, "/", []string{"luma"}); !errors.Is(err, errFTPSys) {
		t.Fatal("Schutz", err)
	}
	_, err = c.remove(ctx, disk, []string{"neu"})
	must(err)
	if _, err := os.Stat(disk + "/neu"); !os.IsNotExist(err) {
		t.Fatal("nicht gelöscht")
	}
	// ftpd mit Benutzername
	if a := os.Getenv("TEST_FTP_USER"); a != "" {
		if _, err := ftpDial(a); !errors.Is(err, errFTPAuth) {
			t.Fatal("Anmeldung", err)
		}
	}
	// getrennt: Aktion baut die Verbindung selbst neu auf
	ftp.addr, ftp.conn = addr, c
	c.drop()
	n, err := ftpOpen()
	must(err)
	if _, err := n.list(ctx, disk); err != nil {
		t.Fatal(err)
	}
	ftp.Unlock()
}
