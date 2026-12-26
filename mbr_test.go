package main

import (
	"encoding/binary"
	"os"
	"testing"
)

func TestMBRType(t *testing.T) {
	f, _ := os.CreateTemp(t.TempDir(), "")
	defer f.Close()
	b := make([]byte, 512)
	for i := range b[:440] {
		b[i] = byte(i)
	}
	b[446+4] = 7
	binary.LittleEndian.PutUint32(b[446+8:], 32768)
	binary.LittleEndian.PutUint32(b[446+12:], 1000000)
	b[510], b[511] = 0x55, 0xAA
	f.WriteAt(b, 0)
	if setMBRType(f, 32768*512, 999*512) == nil || setMBRType(f, 0, 0) == nil {
		t.Fatal("fremde Partition angenommen")
	}
	if err := setMBRType(f, 32768*512, 1000000*512); err != nil {
		t.Fatal(err)
	}
	got := make([]byte, 512)
	f.ReadAt(got, 0)
	b[450] = 0x0C
	if string(got) != string(b) {
		t.Fatal("mehr als ein Byte geändert")
	}
}

func TestCheckFAT32(t *testing.T) {
	f, _ := os.CreateTemp(t.TempDir(), "")
	defer f.Close()
	const size = 63_860_000_000 / 512 * 512
	f.Truncate(size)
	l, err := planFAT32(size, 16<<20)
	if err != nil {
		t.Fatal(err)
	}
	if checkFAT32(f, l, 77) == nil {
		t.Fatal("leere Karte bestanden")
	}
	if err := writeFAT32(f, l, 77, "3DS"); err != nil {
		t.Fatal(err)
	}
	if err := checkFAT32(f, l, 77); err != nil {
		t.Fatal(err)
	}
}
