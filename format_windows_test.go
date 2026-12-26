package main

import (
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

// Läuft nur mit Adminrechten und TEST_VHD=1, zum Beispiel auf GitHub: Eine virtuelle Festplatte spielt die Karte.
func TestRealFormat(t *testing.T) {
	if os.Getenv("TEST_VHD") == "" {
		t.Skip("TEST_VHD fehlt")
	}
	vhd := filepath.Join(os.Getenv("SystemDrive")+`\`, "s3pl-test.vhd")
	dp := func(s string) {
		t.Helper()
		p := filepath.Join(t.TempDir(), "dp.txt")
		os.WriteFile(p, []byte(strings.ReplaceAll(s, "\n", "\r\n")), 0o644)
		if o, err := exec.Command("diskpart", "/s", p).CombinedOutput(); err != nil {
			t.Fatalf("diskpart: %v\n%s", err, o)
		}
	}
	sel := "select vdisk file=\"" + vhd + "\"\n"
	dp("create vdisk file=\"" + vhd + "\" maximum=6000 type=expandable\n" + sel + "attach vdisk\n")
	defer dp(sel + "detach vdisk\n")
	oldR, oldB := removable, cardBus
	defer func() { removable, cardBus = oldR, oldB }()
	removable = func(l string) bool { return l == "R" || l == "S" }
	cardBus = func(b uint32) bool { return b == 14 || b == 15 }
	check := func(l string) {
		t.Helper()
		c, ok := inspect(l, false)
		if !ok || !c.OK || c.Clean || !c.Mark || c.FS != "FAT32" || c.Label != "3DS" || c.Count != 0 {
			t.Fatalf("danach: %v %+v", ok, c)
		}
		p := l + `:\probe.bin`
		b := make([]byte, 5<<20)
		pattern(b, 1)
		if err := os.WriteFile(p, b, 0o644); err != nil {
			t.Fatal(err)
		}
		if got, _ := os.ReadFile(p); string(got) != string(b) {
			t.Fatal("Datei kam falsch zurück")
		}
		if o, err := exec.Command("chkdsk", l+":").CombinedOutput(); err != nil {
			t.Errorf("chkdsk: %v\n%s", err, o)
		}
	}
	for name, s := range map[string]string{
		"GPT, zwei Bereiche":       "clean\nconvert gpt\ncreate partition primary size=2000\nformat fs=ntfs quick\nassign letter=R\ncreate partition primary\nformat fs=exfat quick\nassign letter=S\n",
		"MBR, nur ein Teil":        "clean\nconvert mbr\ncreate partition primary size=2000\nformat fs=ntfs quick\nassign letter=R\n",
		"GPT, Rest ohne Buchstabe": "clean\nconvert gpt\ncreate partition primary size=2000\nformat fs=fat32 quick\nassign letter=R\ncreate partition primary\nformat fs=ntfs quick\n",
	} {
		t.Run(name, func(t *testing.T) {
			dp(sel + s)
			two := strings.Contains(s, "=S")
			os.WriteFile(`R:\alt.txt`, []byte("x"), 0o644)
			if two {
				os.WriteFile(`S:\auch.txt`, []byte("x"), 0o644)
			}
			c, ok := inspect("R", false)
			if !ok || !c.OK || !c.Clean || (len(c.Also) == 1) != two {
				t.Fatalf("vorher: %v %+v", ok, c)
			}
			if two && !strings.Contains(fmt.Sprint(c.Files), `S:\auch.txt`) {
				t.Errorf("zweiter Bereich fehlt in der Anzeige: %v", c.Files)
			}
			if r := formatHelper([]string{"R", "falsch", "0"}); r != fChanged || !exists(`R:\alt.txt`) {
				t.Fatal("falsche Kennung angenommen", r)
			}
			f, err := os.Open(`R:\alt.txt`) // ein anderes Programm benutzt die Karte
			if err != nil {
				t.Fatal(err)
			}
			if r := formatHelper([]string{"R", c.Sig, "0"}); r != fLock {
				t.Error("trotz offener Datei:", r)
			}
			f.Close()
			if !exists(`R:\alt.txt`) || two && !exists(`S:\auch.txt`) {
				t.Fatal("trotz Sperre verändert")
			}
			if c, ok = inspect("R", false); !ok {
				t.Fatal("weg")
			}
			if r := formatHelper([]string{"R", c.Sig, "0"}); r != fOK {
				t.Fatalf("Ergebnis %d, Schritt %d, Windows-Fehler %d", r&0xFF, r>>8&0xFF, r>>16)
			}
			time.Sleep(time.Second)
			l := ""
			for _, x := range []string{"R", "S"} {
				if fsName(x) == "FAT32" {
					l = x
				}
			}
			if l == "" { // Windows hat einen anderen Buchstaben vergeben
				dp(sel + "select partition 1\nassign letter=R\n")
				l = "R"
			}
			check(l)
			// und noch einmal der normale Weg
			if c, ok = inspect(l, false); !ok {
				t.Fatal("weg")
			}
			if r := formatHelper([]string{l, c.Sig, "0"}); r != fOK {
				t.Fatalf("normal: Ergebnis %d, Schritt %d, Windows-Fehler %d", r&0xFF, r>>8&0xFF, r>>16)
			}
			check(l)
		})
	}
}
