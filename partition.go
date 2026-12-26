package main

import (
	"encoding/binary"
	"errors"
)

// Neu einteilen: Karten mit GPT, mehreren Bereichen oder ganz ohne Partitionstabelle bekommen
// eine einzige FAT32-Partition mit MBR, so wie der 3DS es braucht.

// planCard legt Anfang und Länge der neuen Partition fest (in Byte). Der Anfang folgt der SD-Norm:
// 4 MB bei Karten bis 32 GB, 16 MB darüber.
func planCard(total uint64) (start, length uint64, l fat32Layout, err error) {
	const mb = 1 << 20
	if start = 4 * mb; total > 32<<30 {
		start = 16 * mb
	}
	if total < 2*start {
		return 0, 0, l, errors.New("Die Karte ist zu klein. Du brauchst mindestens 2 GB.")
	}
	// Das letzte MB bleibt frei. Dort lag bei GPT die zweite Tabelle.
	length = (total-start)/mb*mb - mb
	l, err = planFAT32(length, start)
	return
}

type shifted struct {
	d  readerWriterAt
	by int64
}

func (s shifted) ReadAt(b []byte, o int64) (int, error)  { return s.d.ReadAt(b, o+s.by) }
func (s shifted) WriteAt(b []byte, o int64) (int, error) { return s.d.WriteAt(b, o+s.by) }

// newMBR baut eine Partitionstabelle mit genau einer FAT32-Partition.
func newMBR(start, length uint64, id uint32) []byte {
	le := binary.LittleEndian
	b := make([]byte, sector)
	le.PutUint32(b[440:], id)
	p := b[446:]
	copy(p[1:], []byte{0xFE, 0xFF, 0xFF}) // alte Zylinderangaben, ungültig und damit unbenutzt
	p[4] = 0x0C
	copy(p[5:], []byte{0xFE, 0xFF, 0xFF})
	le.PutUint32(p[8:], uint32(start/sector))
	le.PutUint32(p[12:], uint32(length/sector))
	b[510], b[511] = 0x55, 0xAA
	return b
}

// layCard teilt die ganze Karte neu ein. Die Partitionstabelle kommt zuletzt: Bricht es vorher ab,
// bleibt die alte stehen, und Windows zeigt die Karte weiter an. step nennt die Stelle eines Fehlers.
func layCard(d readerWriterAt, total uint64, id uint32) (start, length uint64, step uint32, err error) {
	start, length, l, err := planCard(total)
	if err != nil {
		return 0, 0, sPlan, err
	}
	part := shifted{d, int64(start)}
	if err := quickProbe(part, int64(start), int64(length)); err != nil {
		return 0, 0, sProbe, err
	}
	if err := writeFAT32(part, l, id, "3DS"); err != nil {
		return 0, 0, sWrite, err
	}
	if err := checkFAT32(part, l, id); err != nil {
		return 0, 0, sCheck, err
	}
	zero := make([]byte, 1<<20)
	size := total / sector * sector
	if _, err := d.WriteAt(zero, int64(size)-int64(len(zero))); err != nil { // zweite Tabelle von GPT
		return 0, 0, sTable, err
	}
	copy(zero, newMBR(start, length, id))
	if _, err := d.WriteAt(zero, 0); err != nil {
		return 0, 0, sTable, err
	}
	back := make([]byte, len(zero))
	if _, err := d.ReadAt(back, 0); err != nil {
		return 0, 0, sTable, err
	}
	if string(back) != string(zero) {
		return 0, 0, sTable, errFake
	}
	return start, length, 0, nil
}

// Schritte, bei denen das Schreiben scheitern kann. Sie landen im Fehlerbericht.
const (
	sProbe = iota + 1
	sWrite
	sCheck
	sMark
	sPlan
	sTable
)
