package main

import (
	"os"
	"os/exec"
	"testing"
)

func TestFAT32(t *testing.T) {
	for _, s := range []uint64{1_990_000_000, 3_960_000_000, 4_294_967_296, 7_900_000_000, 15_900_000_000, 31_900_000_000, 63_850_000_000, 128_000_000_000, 255_900_000_000, 511_800_000_000, 1_023_000_000_000} {
		s = s / 512 * 512
		n := t.TempDir() + "/k.img"
		f, _ := os.Create(n)
		f.Truncate(int64(s))
		// alter Inhalt darf nicht durchscheinen
		f.WriteAt([]byte("EXFAT   "), 3)
		junk := make([]byte, 64<<20)
		for i := range junk {
			junk[i] = 0xAB
		}
		f.WriteAt(junk, 512)
		l, err := planFAT32(s, 16<<20)
		if err != nil {
			t.Fatal(s, err)
		}
		if err := writeFAT32(f, l, 0x12345678, "3DS"); err != nil {
			t.Fatal(err)
		}
		f.Close()
		out, err := exec.Command("fsck.fat", "-n", "-v", n).CombinedOutput()
		if err != nil {
			t.Errorf("%d: %v\n%s", s, err, out)
		}
		src := t.TempDir() + "/a.bin"
		os.WriteFile(src, junk[:3<<20], 0o644)
		for _, a := range [][]string{{"mmd", "-i", n, "::Nintendo 3DS"}, {"mcopy", "-i", n, src, "::Nintendo 3DS/a.bin"}, {"fsck.fat", "-n", n}} {
			if o, err := exec.Command(a[0], a[1:]...).CombinedOutput(); err != nil {
				t.Errorf("%d %v: %v\n%s", s, a, err, o)
			}
		}
		o, _ := exec.Command("blkid", "-p", "-o", "value", "-s", "TYPE", "-s", "VERSION", "-s", "LABEL", n).Output()
		t.Logf("%d GB, Cluster %d KB, Datenbeginn %d MB, %q", s/1e9, l.perCluster/2, (l.reserved+2*l.fatS)/2048, o)
	}
	if _, err := planFAT32(3e12, 0); err == nil {
		t.Error("3 TB hätte abgelehnt werden müssen")
	}
}
