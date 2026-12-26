//go:build !windows

package main

import (
	"errors"
	"io"
	"os"
	"os/exec"
	"strings"
	"testing"
)

// halt bricht nach einer Zahl von Schreibzugriffen ab, als würde die Karte gezogen.
type halt struct {
	*os.File
	left int
}

func (h *halt) WriteAt(b []byte, o int64) (int, error) {
	if h.left--; h.left < 0 {
		return 0, io.ErrClosedPipe
	}
	return h.File.WriteAt(b, o)
}

func TestLayCard(t *testing.T) {
	sh := func(in string, a ...string) string {
		t.Helper()
		c := exec.Command(a[0], a[1:]...)
		c.Stdin = strings.NewReader(in)
		o, err := c.CombinedOutput()
		if err != nil {
			t.Fatalf("%v: %v\n%s", a, err, o)
		}
		return string(o)
	}
	for size, table := range map[int64]string{
		7_948_206_080:     "label: gpt\nsize=200M,type=U\nsize=3G\n",
		63_864_569_856:    "label: dos\nsize=1G,type=83\nsize=20G,type=7\n",
		255_869_321_216:   "",
		1_023_872_991_232: "label: gpt\n,\n",
	} {
		n := t.TempDir() + "/k.img"
		f, _ := os.Create(n)
		f.Truncate(size)
		if table != "" {
			sh(table, "sfdisk", "-q", n)
		} else {
			f.WriteAt([]byte("\xebX\x90EXFAT   "), 0) // Dateisystem ohne Tabelle
		}
		old := make([]byte, 512)
		f.ReadAt(old, 0)
		for _, k := range []int{0, 5} { // abgebrochen: die alte Tabelle steht noch da
			if _, _, _, err := layCard(&halt{f, k}, uint64(size), 7); err == nil {
				t.Fatal("Abbruch nicht bemerkt")
			}
			now := make([]byte, 512)
			if f.ReadAt(now, 0); string(now) != string(old) {
				t.Fatal("Tabelle zu früh geschrieben")
			}
		}
		start, length, _, err := layCard(f, uint64(size), 0x1234)
		if err != nil {
			t.Fatal(size, err)
		}
		f.Close()
		o := sh("", "sfdisk", "-d", n)
		if !strings.Contains(o, "label: dos") || strings.Count(o, "start=") != 1 || !strings.Contains(o, "type=c") {
			t.Error(size, o)
		}
		if start+length > uint64(size) || length < uint64(size)/10*9 {
			t.Error("Größe", start, length, size)
		}
		if o := sh("", "blkid", "-p", n); strings.Contains(o, "gpt") || !strings.Contains(o, `PTTYPE="dos"`) {
			t.Error(o)
		}
		// Partition herauslösen, ohne die Lücken zu füllen
		p := n + ".p"
		in, _ := os.Open(n)
		out, _ := os.Create(p)
		in.Seek(int64(start), 0)
		io.CopyN(out, in, 256<<20)
		out.Truncate(int64(length))
		in.Close()
		out.Close()
		sh("", "fsck.fat", "-n", p)
	}
	if _, _, _, err := planCard(3 << 20); err == nil {
		t.Error("zu kleine Karte angenommen")
	}
	if _, _, step, err := layCard(deadCard{}, 8<<30, 1); !errors.Is(err, errFake) || step != sProbe {
		t.Error("defekte Karte:", step, err)
	}
}

// deadCard nimmt alles an und liefert Nullen zurück.
type deadCard struct{}

func (deadCard) ReadAt(b []byte, _ int64) (int, error)  { clear(b); return len(b), nil }
func (deadCard) WriteAt(b []byte, _ int64) (int, error) { return len(b), nil }
