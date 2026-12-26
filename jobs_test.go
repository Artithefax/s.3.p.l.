//go:build !windows

package main

import (
	"context"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

const tID0 = "0123456789abcdef0123456789abcdef"
const tID1 = "fedcba9876543210fedcba9876543210"

func put(t *testing.T, p string, n int) {
	t.Helper()
	if err := os.MkdirAll(filepath.Dir(p), 0o755); err != nil {
		t.Fatal(err)
	}
	b := make([]byte, n)
	for i := range b {
		b[i] = byte(i * 7)
	}
	if err := os.WriteFile(p, b, 0o644); err != nil {
		t.Fatal(err)
	}
}

func TestBackupRestore(t *testing.T) {
	card, neu := t.TempDir(), t.TempDir()
	tDest = filepath.Join(t.TempDir(), "Sicherungen")
	put(t, card+"/Nintendo 3DS/"+tID0+"/"+tID1+"/title/a.app", 3<<20)
	put(t, card+"/boot.firm", 1000)
	put(t, card+"/leer.txt", 0)
	put(t, card+"/System Volume Information/x", 5)
	os.Mkdir(card+"/leerer Ordner", 0o755)
	ctx := context.Background()
	d := drive{Letter: "E", FS: "FAT32", Free: 1 << 40, Is3DS: true, rootDir: card}
	if hasBackup(card) {
		t.Fatal("Sicherung behauptet, obwohl keine da ist")
	}
	_, dir, err := runJob(ctx, "backup", d, tDest, "Testkonsole")
	if err != nil {
		t.Fatal(err)
	}
	if !hasBackup(card) {
		t.Fatal("Sicherung nicht erkannt")
	}
	n := drive{Letter: "F", FS: "FAT32", Free: 1 << 40, rootDir: neu}
	if _, _, err := runJob(ctx, "restore", n, dir, "Testkonsole"); err != nil {
		t.Fatal(err)
	}
	a, _, _ := scan(card)
	b, _, _ := scan(neu)
	if len(a) != 8 || fingerprint(a) != fingerprint(b) {
		t.Fatal("Inhalt weicht ab", len(a), len(b))
	}
	if _, _, err := runJob(ctx, "restore", n, dir, "Testkonsole"); err == nil {
		t.Fatal("volle Karte wurde angenommen")
	}
	n.rootDir, n.FS = t.TempDir(), "exFAT"
	if _, _, err := runJob(ctx, "restore", n, dir, "Testkonsole"); err == nil {
		t.Fatal("exFAT wurde angenommen")
	}
	put(t, card+"/neu.sav", 9)
	if hasBackup(card) {
		t.Fatal("geänderte Karte gilt noch als gesichert")
	}
	os.Remove(card + "/neu.sav")
	os.Remove(dir + "/boot.firm")
	if hasBackup(card) {
		t.Fatal("beschädigte Sicherung gilt noch")
	}
	stopped, stop := context.WithCancel(ctx)
	stop()
	if _, _, err := runJob(stopped, "backup", d, tDest, "Testkonsole"); err == nil {
		t.Fatal("Abbruch ignoriert")
	}
	if l, _ := filepath.Glob(tDest + "/*unvoll*"); len(l) > 0 || len(backups()) != 1 {
		t.Fatal("Reste nach Abbruch", l)
	}
}

func TestKonsole(t *testing.T) {
	card := t.TempDir()
	tDest = filepath.Join(t.TempDir(), "S")
	g := card + "/gm9/backups/"
	d := drive{Letter: "E", rootDir: card}
	if _, _, err := runJob(context.Background(), "gm9", d, tDest, "Testkonsole"); err == nil {
		t.Fatal("fehlender Ordner nicht gemeldet")
	}
	put(t, g+"essential.exefs", 100)
	put(t, g+"2612241200_CW1234_sysnand_000.bin", 1<<20)
	put(t, g+"2612241200_CW1234_sysnand_000.bin.sha", 32)
	put(t, card+"/sysnand_fremd.bin", 10)
	_, dir, err := runJob(context.Background(), "gm9", d, tDest, "Testkonsole")
	if err != nil {
		t.Fatal(err)
	}
	left, _, _ := scan(card)
	var names []string
	for _, f := range left {
		if !f.dir {
			names = append(names, f.rel)
		}
	}
	if strings.Join(names, ",") != "gm9/backups/essential.exefs,sysnand_fremd.bin" {
		t.Fatal(names)
	}
	if l, _, _ := scan(dir); len(l) != 3 {
		t.Fatal("Sicherung unvollständig", l)
	}
}

// Nutzt das echte mset9.py. Die Karte muss dafür auf einem eigenen Dateisystem liegen.
func TestMSET9(t *testing.T) {
	root := os.Getenv("TEST_SD") // leeres, eigenes Dateisystem
	if root == "" {
		t.Skip("TEST_SD fehlt")
	}
	t.Setenv("XDG_CACHE_HOME", t.TempDir())
	script := root + "/mset9.py"
	run := func(num int, act string) (string, error) { return runMSET9("python3", script, num, act) }
	ok := func(num int, act, want string) {
		t.Helper()
		if m, err := run(num, act); err != nil || !strings.Contains(m, want) {
			t.Fatalf("%s: %q %v", act, m, err)
		}
	}
	bad := func(num int, act, want string) {
		t.Helper()
		if m, err := run(num, act); err == nil || !strings.Contains(err.Error(), want) {
			t.Fatalf("%s: %q %v", act, m, err)
		}
	}
	its, err := items("mset9", "")
	if err != nil {
		t.Fatal(err)
	}
	if err := writeItems(root, its); err != nil {
		t.Fatal(err)
	}
	if err := os.Mkdir(root+"/Nintendo 3DS", 0o755); err != nil {
		t.Fatal(err)
	}
	bad(1, "setup", "nicht genau ein Profil")
	id0 := root + "/Nintendo 3DS/" + tID0
	put(t, id0+"/"+tID1+"/title/spiel.app", 99)
	bad(1, "status", "noch nicht vorbereitet")
	bad(1, "inject", "noch nicht bereit")
	ok(1, "setup", "vorbereitet")
	ok(1, "setup", "schon vorbereitet")
	bad(2, "status", "anderes Modell")
	bad(1, "status", "Mii-Maker")
	l, _ := os.ReadDir(id0)
	hacked := ""
	for _, e := range l {
		if strings.Contains(e.Name(), "sdmc") {
			hacked = id0 + "/" + e.Name()
		}
	}
	if _, err := os.Stat(id0 + "/" + tID1 + "_user-id1/title/spiel.app"); err != nil || hacked == "" {
		t.Fatal("Datenordner nicht umbenannt", err)
	}
	os.MkdirAll(hacked+"/extdata/00000000/00000098", 0o755)
	os.MkdirAll(hacked+"/extdata/00000000/00000227", 0o755)
	bad(1, "status", "Software zurück")
	put(t, hacked+"/dbs/title.db", 0x31E400)
	put(t, hacked+"/dbs/import.db", 0x31E400)
	ok(1, "status", "Alles bereit")
	ok(1, "inject", "scharf")
	if _, err := os.Stat(hacked + "/extdata/002F003A.txt"); err != nil {
		t.Fatal(err)
	}
	ok(1, "inject", "scharf")
	bad(1, "status", "Auslöser")
	ok(1, "untrigger", "Auslöser ist entfernt")
	ok(1, "status", "Alles bereit")
	ok(1, "inject", "scharf")
	ok(2, "remove", "entfernt") // falsches Modell gewählt: findet die richtige Nummer selbst
	clean := func() {
		t.Helper()
		l, _ := os.ReadDir(id0)
		if len(l) != 1 || l[0].Name() != tID1 {
			t.Fatal("nicht aufgeräumt", l)
		}
		if _, err := os.Stat(id0 + "/" + tID1 + "/title/spiel.app"); err != nil {
			t.Fatal(err)
		}
	}
	clean()
	ok(1, "remove", "entfernt")
	os.Rename(id0+"/"+tID1, id0+"/"+tID1+"_user-id1") // hängen gebliebener Zustand
	ok(1, "remove", "entfernt")
	clean()
	os.Remove(root + "/b9")
	bad(1, "setup", "fehlen MSET9-Dateien")
}
