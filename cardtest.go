package main

import (
	"context"
	"encoding/binary"
	"errors"
	"fmt"
	"io"
	"os"
	"path/filepath"
	"slices"
	"time"
	"unsafe"
)

// Jeder Block trägt seine eigene Position. Gefälschte Karten legen hintere Blöcke auf
// vorderen ab oder werfen sie weg; beides fällt beim Zurücklesen auf.
func pattern(b []byte, id uint64) {
	x := id*0x9E3779B97F4A7C15 + 0x3D5CA4D
	for i := 0; i+8 <= len(b); i += 8 {
		x ^= x << 13
		x ^= x >> 7
		x ^= x << 17
		binary.LittleEndian.PutUint64(b[i:], x)
	}
}

func same(b []byte, id uint64, want []byte) bool {
	pattern(want, id)
	return string(b) == string(want)
}

// aligned liefert Speicher, wie ihn ungepuffertes Lesen und Schreiben verlangt.
func aligned(n int) []byte {
	b := make([]byte, n+4096)
	o := (4096 - int(uintptr(unsafe.Pointer(&b[0]))&4095)) & 4095
	return b[o : o+n]
}

type readerWriterAt interface {
	io.ReaderAt
	io.WriterAt
}

var errFake = errors.New("Karte liest nicht zurück, was geschrieben wurde")

// quickProbe beschreibt Stichproben über die ganze Karte. Alter Inhalt geht dabei verloren,
// deshalb läuft es nur direkt vor dem Formatieren. start ist der Beginn der Partition auf der
// Karte: Typische Fälschungen rechnen die Adresse modulo einer Zweierpotenz. Darum gehört zu
// jeder hohen Stichprobe auch jede Stelle, an der sie bei so einer Fälschung landen würde.
func quickProbe(rw readerWriterAt, start, size int64) error {
	const block = 32 << 10
	seen := map[int64]bool{}
	add := func(p int64) {
		if p = p / block * block; p >= 0 && p+block <= size {
			seen[p] = true
		}
	}
	spread := func(n int64, f func(int64)) {
		step := size / n
		for i := int64(0); i < n; i++ {
			f(i*step + int64(uint64(i+1)*2654435761%uint64(step)))
		}
	}
	spread(300, add)
	high := func(p int64) {
		// auf der ganzen Karte gerechnet, nicht innerhalb der Partition
		abs := (start + p) / block * block
		if abs < start || (abs-start)%block != 0 {
			abs = start + p/block*block
		}
		add(abs - start)
		for w := int64(128 << 20); w <= abs; w *= 2 {
			add(abs%w - start)
		}
	}
	spread(48, high)
	high(size - block)
	var at []int64
	for p := range seen {
		at = append(at, p)
	}
	slices.Sort(at) // aufsteigend: Hohes überschreibt bei Fälschungen das Niedrige
	buf, want := aligned(block), make([]byte, block)
	for _, p := range at {
		pattern(buf, uint64(p))
		if _, err := rw.WriteAt(buf, p); err != nil {
			return err
		}
	}
	for _, p := range at {
		if _, err := rw.ReadAt(buf, p); err != nil || !same(buf, uint64(p), want) {
			return errFake
		}
	}
	return nil
}

const testName = "3DS-Kartentest-"

func removeTest(root string) {
	l, _ := filepath.Glob(filepath.Join(root, testName+"*.tmp"))
	for _, p := range l {
		os.Remove(p)
	}
}

// fullTest füllt den freien Platz mit Testdateien, liest alles zurück und löscht sie wieder.
func fullTest(ctx context.Context, d drive) (string, error) {
	removeTest(d.rootDir)
	have, _, err := scan(d.rootDir)
	if err != nil {
		return "", err
	}
	if len(have) > 0 && !hasBackup(d.rootDir) {
		return "", errors.New("Sichere die Karte zuerst. Ist sie gefälscht, kann der Test vorhandene Dateien beschädigen.")
	}
	defer removeTest(d.rootDir)
	const mb = 1 << 20
	free, err := freeSpace(d.rootDir)
	if err != nil {
		return "", err
	}
	total := int64(free)/mb - 16
	if total < 16 {
		return "", errors.New("Auf der Karte ist zu wenig Platz für den Test.")
	}
	job.Lock()
	job.Total = 2 * total * mb
	job.Unlock()
	name := func(i int64) string { return filepath.Join(d.rootDir, fmt.Sprintf("%s%04d.tmp", testName, i)) }
	const per = 1024 // MB je Datei
	buf, want := aligned(mb), make([]byte, mb)
	begin := time.Now()
	for i := int64(0); i*per < total; i++ {
		f, err := os.OpenFile(name(i), os.O_CREATE|os.O_EXCL|os.O_WRONLY, 0o644)
		if err != nil {
			return "", brokenCard(err)
		}
		for k := i * per; k < min((i+1)*per, total) && err == nil; k++ {
			if ctx.Err() != nil {
				err = errStopped
				break
			}
			pattern(buf, uint64(k))
			_, err = f.Write(buf)
			counter{}.Write(buf)
		}
		if e := f.Sync(); err == nil {
			err = e
		}
		if e := f.Close(); err == nil {
			err = e
		}
		if errors.Is(err, errStopped) {
			return "", err
		}
		if err != nil {
			return "", brokenCard(err)
		}
	}
	wrote := time.Since(begin).Seconds()
	var good int64
	for i := int64(0); i*per < total; i++ {
		n := min((i+1)*per, total) - i*per
		f, err := openDirect(name(i))
		if err != nil {
			continue // Datei verschwunden: zählt als nicht zurückgelesen
		}
		for k := int64(0); k < n; k++ {
			if ctx.Err() != nil {
				f.Close()
				return "", errStopped
			}
			if _, err := f.ReadAt(buf, k*mb); err == nil && same(buf, uint64(i*per+k), want) {
				good++
			}
			counter{}.Write(buf)
		}
		f.Close()
	}
	if good < total {
		return "", errf("Die Karte hat den Test nicht bestanden. Von %s kamen nur %s richtig zurück. Sie ist defekt oder gefälscht. Benutze sie nicht für den 3DS.", human(total*mb), human(good*mb))
	}
	return sf("Bestanden. %s wurden beschrieben und fehlerfrei zurückgelesen, geschrieben mit %.0f MB pro Sekunde. Die Testdateien sind wieder gelöscht.", human(total*mb), float64(total)/max(wrote, 0.1)), nil
}

func brokenCard(err error) error {
	return errf("Die Karte hat den Test nicht bestanden, beim Schreiben kam ein Fehler: %v. Sie ist vermutlich defekt oder gefälscht. Vielleicht wurde sie auch herausgezogen.", err)
}
