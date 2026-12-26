package main

import (
	"encoding/binary"
	"errors"
	"io"
)

// fat32Layout beschreibt ein FAT32-Dateisystem für eine Partition mit 512-Byte-Sektoren.
type fat32Layout struct {
	total, hidden  uint32
	perCluster     uint32
	reserved, fatS uint32
	clusters       uint32
}

const sector = 512

// planFAT32 wählt die Clustergröße wie 3ds.hacks.guide: 32 KB bis 64 GB, darüber 64 KB.
func planFAT32(bytes, startByte uint64) (fat32Layout, error) {
	l := fat32Layout{}
	t := bytes / sector
	if t >= 1<<32 || startByte/sector >= 1<<32 {
		return l, errors.New("Die Karte ist zu groß für FAT32.")
	}
	l.total, l.hidden = uint32(t), uint32(startByte/sector)
	switch {
	case bytes < 1<<30:
		return l, errors.New("Die Karte ist zu klein. Du brauchst mindestens 2 GB.")
	case bytes < 4<<30:
		l.perCluster = 8
	case bytes <= 66_000_000_000:
		l.perCluster = 64
	default:
		l.perCluster = 128
	}
	const align = 8192 // Daten beginnen auf einer 4-MB-Grenze
	l.reserved = 32
	l.fatS = uint32((uint64(l.total/l.perCluster+2)*4 + sector - 1) / sector)
	if r := (l.reserved + 2*l.fatS) % align; r != 0 {
		l.reserved += align - r
	}
	l.clusters = (l.total - l.reserved - 2*l.fatS) / l.perCluster
	if l.clusters < 65525 || l.clusters >= 0x0FFFFFF5 {
		return l, errors.New("Für diese Kartengröße ist kein gültiges FAT32 möglich.")
	}
	return l, nil
}

// writeFAT32 legt ein leeres Dateisystem an. Der Bootsektor kommt zuletzt, damit eine
// unterbrochene Formatierung nicht wie eine fertige Karte aussieht.
func writeFAT32(w io.WriterAt, l fat32Layout, id uint32, label string) error {
	le := binary.LittleEndian
	lab := []byte((label + "           ")[:11])
	zero := make([]byte, 1<<20)
	fill := func(from, n uint32) error {
		for n > 0 {
			c := min(n, uint32(len(zero)/sector))
			if _, err := w.WriteAt(zero[:c*sector], int64(from)*sector); err != nil {
				return err
			}
			from, n = from+c, n-c
		}
		return nil
	}
	data := l.reserved + 2*l.fatS
	if err := fill(0, data+l.perCluster); err != nil {
		return err
	}
	fat := make([]byte, sector)
	le.PutUint32(fat[0:], 0x0FFFFFF8)
	le.PutUint32(fat[4:], 0x0FFFFFFF)
	le.PutUint32(fat[8:], 0x0FFFFFFF)
	root := make([]byte, sector)
	copy(root, lab)
	root[11] = 8
	info := make([]byte, sector)
	le.PutUint32(info[0:], 0x41615252)
	le.PutUint32(info[484:], 0x61417272)
	le.PutUint32(info[488:], l.clusters-1)
	le.PutUint32(info[492:], 3)
	le.PutUint32(info[508:], 0xAA550000)
	sig := make([]byte, sector)
	le.PutUint16(sig[510:], 0xAA55)

	b := make([]byte, sector)
	copy(b, []byte{0xEB, 0x58, 0x90})
	copy(b[3:], "MSDOS5.0")
	le.PutUint16(b[11:], sector)
	b[13] = byte(l.perCluster)
	le.PutUint16(b[14:], uint16(l.reserved))
	b[16] = 2
	b[21] = 0xF8
	le.PutUint16(b[24:], 63)
	le.PutUint16(b[26:], 255)
	le.PutUint32(b[28:], l.hidden)
	le.PutUint32(b[32:], l.total)
	le.PutUint32(b[36:], l.fatS)
	le.PutUint32(b[44:], 2)
	le.PutUint16(b[48:], 1)
	le.PutUint16(b[50:], 6)
	b[64], b[66] = 0x80, 0x29
	le.PutUint32(b[67:], id)
	copy(b[71:], lab)
	copy(b[82:], "FAT32   ")
	copy(b[90:], []byte{0xF4, 0xEB, 0xFD}) // hlt; kein Startcode
	le.PutUint16(b[510:], 0xAA55)

	for _, s := range []struct {
		at uint32
		b  []byte
	}{{l.reserved, fat}, {l.reserved + l.fatS, fat}, {data, root}, {7, info}, {8, sig}, {6, b}, {1, info}, {2, sig}, {0, b}} {
		if _, err := w.WriteAt(s.b, int64(s.at)*sector); err != nil {
			return err
		}
	}
	return nil
}

// checkFAT32 liest die wichtigsten Stellen zurück.
func checkFAT32(r io.ReaderAt, l fat32Layout, id uint32) error {
	le := binary.LittleEndian
	b := make([]byte, sector)
	for _, s := range []uint32{0, 6} {
		if _, err := r.ReadAt(b, int64(s)*sector); err != nil {
			return err
		}
		if le.Uint16(b[510:]) != 0xAA55 || le.Uint32(b[67:]) != id || le.Uint32(b[32:]) != l.total {
			return errFake
		}
	}
	for _, s := range []uint32{l.reserved, l.reserved + l.fatS} {
		if _, err := r.ReadAt(b, int64(s)*sector); err != nil {
			return err
		}
		if le.Uint32(b) != 0x0FFFFFF8 || le.Uint32(b[8:]) != 0x0FFFFFFF || le.Uint32(b[12:]) != 0 {
			return errFake
		}
	}
	if _, err := r.ReadAt(b, int64(l.reserved+2*l.fatS)*sector); err != nil {
		return err
	}
	if b[11] != 8 || b[32] != 0 {
		return errFake
	}
	return nil
}

func fatType(t byte) bool { return t == 0x0B || t == 0x0C }

// setMBRType kennzeichnet genau die Partition mit diesem Anfang und dieser Länge als FAT32.
func setMBRType(d readerWriterAt, start, length uint64) error {
	le := binary.LittleEndian
	b := make([]byte, sector)
	if _, err := d.ReadAt(b, 0); err != nil {
		return err
	}
	at := 0
	for i := 446; i < 510; i += 16 {
		if uint64(le.Uint32(b[i+8:]))*sector == start && uint64(le.Uint32(b[i+12:]))*sector == length && b[i+4] != 0xEE {
			if at != 0 {
				return errors.New("Partitionstabelle nicht eindeutig")
			}
			at = i
		}
	}
	if le.Uint16(b[510:]) != 0xAA55 || at == 0 || start == 0 {
		return errors.New("Partitionstabelle nicht eindeutig")
	}
	b[at+4] = 0x0C
	if _, err := d.WriteAt(b, 0); err != nil {
		return err
	}
	back := make([]byte, sector)
	if _, err := d.ReadAt(back, 0); err != nil {
		return err
	}
	if string(back) != string(b) {
		return errFake
	}
	return nil
}
