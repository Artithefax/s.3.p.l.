//go:build windows

package main

import (
	"encoding/binary"
	"errors"
	"fmt"
	"os"
	"strings"
	"time"
	"unsafe"

	"golang.org/x/sys/windows"
)

const (
	ioDeviceNumber  = 0x2D1080
	ioQueryProperty = 0x2D1400
	ioGeometryEx    = 0x700A0
	ioPartitionEx   = 0x70048
	ioLength        = 0x7405C
	ioSetPartition  = 0x7C008
	ioAllowExtended = 0x90083
	ioLock          = 0x90018
	ioUnlock        = 0x9001C
	ioDismount      = 0x90020
	ioMediaRemoval  = 0x2D4804
	ioUpdateProps   = 0x70140
	ioEject         = 0x2D4808
)

func ioctl(h windows.Handle, code uint32, in, out []byte) (uint32, error) {
	var n uint32
	var pi, po *byte
	if len(in) > 0 {
		pi = &in[0]
	}
	if len(out) > 0 {
		po = &out[0]
	}
	err := windows.DeviceIoControl(h, code, pi, uint32(len(in)), po, uint32(len(out)), &n, nil)
	return n, err
}

func openVolume(letter string, access uint32) (windows.Handle, error) {
	return windows.CreateFile(u16(`\\.\`+letter+`:`), access, windows.FILE_SHARE_READ|windows.FILE_SHARE_WRITE, nil, windows.OPEN_EXISTING, windows.FILE_FLAG_WRITE_THROUGH|windows.FILE_FLAG_NO_BUFFERING, 0)
}

func diskNumber(letter string) (uint32, bool) {
	h, err := openVolume(letter, 0)
	if err != nil {
		return 0, false
	}
	defer windows.CloseHandle(h)
	b := make([]byte, 12)
	if _, err := ioctl(h, ioDeviceNumber, nil, b); err != nil {
		return 0, false
	}
	return binary.LittleEndian.Uint32(b[4:]), true
}

func programDrive() string {
	exe, _ := os.Executable()
	if len(exe) > 1 && exe[1] == ':' {
		return strings.ToUpper(exe[:1])
	}
	return ""
}

// Nur Wechseldatenträger an SCSI, USB, SD oder MMC. Der Test unter Windows ersetzt beides, weil er eine
// virtuelle Festplatte benutzt.
var removable = func(letter string) bool { return windows.GetDriveType(u16(letter+`:\`)) == windows.DRIVE_REMOVABLE }
var cardBus = func(bus uint32) bool { return bus == 1 || bus == 7 || bus == 12 || bus == 13 }

// inspect sammelt alles, was zur Sicherheitsprüfung nötig ist. Sie läuft vor der Anzeige
// und noch einmal im Programm mit Adminrechten, direkt vor dem Löschen.
// saved = der Aufrufer hat gerade geprüft, dass der Inhalt der Karte vollständig gesichert ist.
func inspect(letter string, saved bool) (fmtCard, bool) {
	c := fmtCard{Letter: letter, Files: []string{}, Also: []string{}}
	root := letter + `:\`
	sys := strings.TrimSuffix(strings.ToUpper(os.Getenv("SystemDrive")), ":")
	if sys == "" || letter == sys || !removable(letter) {
		return c, false
	}
	h, err := openVolume(letter, 0)
	if err != nil {
		return c, false
	}
	defer windows.CloseHandle(h)
	le := binary.LittleEndian
	geo := make([]byte, 256)
	if _, err := ioctl(h, ioGeometryEx, nil, geo); err != nil {
		return c, false // leerer Kartenleser
	}
	bps := le.Uint32(geo[20:])
	c.Total = le.Uint64(geo[24:])

	desc := make([]byte, 1024)
	bus := uint32(0)
	if n, err := ioctl(h, ioQueryProperty, make([]byte, 12), desc); err == nil && n >= 32 {
		bus = le.Uint32(desc[28:])
		str := func(at int) string {
			o := le.Uint32(desc[at:])
			if o == 0 || o >= n {
				return ""
			}
			s := string(desc[o:n])
			if i := strings.IndexByte(s, 0); i >= 0 {
				s = s[:i]
			}
			return strings.TrimSpace(s)
		}
		c.Model = strings.TrimSpace(str(12) + " " + str(16))
	}
	num, okNum := diskNumber(letter)
	sysNum, okSys := diskNumber(sys)

	var name, fsn [64]uint16
	var serial uint32
	if windows.GetVolumeInformation(u16(root), &name[0], 64, &serial, nil, nil, &fsn[0], 64) == nil {
		c.Label, c.FS = windows.UTF16ToString(name[:]), windows.UTF16ToString(fsn[:])
	}
	unsaved := false
	look := func(root, show string) {
		l, _ := os.ReadDir(root)
		is := false
		for _, e := range l {
			is = is || strings.EqualFold(e.Name(), "Nintendo 3DS")
			if strings.EqualFold(e.Name(), "System Volume Information") {
				continue
			}
			if c.Count++; len(c.Files) < 8 {
				c.Files = append(c.Files, show+e.Name())
			}
		}
		if is {
			c.Is3DS = true
			unsaved = unsaved || !saved && !hasBackup(root)
		}
	}
	look(root, "")
	part := make([]byte, 256)
	_, perr := ioctl(h, ioPartitionEx, nil, part)
	style, start, length := le.Uint32(part[0:]), le.Uint64(part[8:]), le.Uint64(part[16:])
	c.start, c.length, c.disk = start, length, num
	c.Mark = perr == nil && style == 0 && fatType(part[32])
	c.Clean = perr != nil || style != 0 || start == 0 || length < c.Total/10*9
	known := true
	if okNum {
		mask, _ := windows.GetLogicalDrives()
		for i := 0; i < 26; i++ {
			l := string(rune('A' + i))
			if mask&(1<<i) == 0 || l == letter {
				continue
			}
			if n, ok := diskNumber(l); ok && n == num {
				c.Also = append(c.Also, l)
				known = known && removable(l) && l != programDrive()
				look(l+`:\`, l+`:\`)
			}
		}
	}
	c.Sig = fmt.Sprintf("%08x-%d-%d-%d-%d-%s", serial, c.Total, num, start, length, strings.Join(c.Also, ""))

	switch {
	case letter == programDrive():
		c.Why = "Von diesem Laufwerk läuft gerade der Assistent."
	case !okNum || !okSys || num == sysNum || !known:
		c.Why = "Das Laufwerk ließ sich nicht eindeutig als Speicherkarte erkennen."
	case !cardBus(bus):
		c.Why = "Das Laufwerk ist keine Speicherkarte."
	case unsaved:
		c.Why = "Diese Karte war schon in einer Konsole. Sichere sie zuerst mit dem Assistenten. Danach gibt er das Formatieren frei."
	case bps != sector:
		c.Why = "Diese Karte hat eine ungewöhnliche Sektorgröße."
	case c.Clean:
		if _, _, _, err := planCard(c.Total); err != nil {
			c.Why = err.Error()
		}
	default:
		if _, err := planFAT32(length, start); err != nil {
			c.Why = err.Error()
		}
	}
	c.OK = c.Why == ""
	c.Why = tr(c.Why)
	return c, true
}

func fmtCards() []fmtCard {
	out := []fmtCard{}
	windows.SetErrorMode(windows.SEM_FAILCRITICALERRORS)
	mask, _ := windows.GetLogicalDrives()
	for i := 0; i < 26; i++ {
		if mask&(1<<i) != 0 {
			if c, ok := inspect(string(rune('A'+i)), false); ok {
				out = append(out, c)
			}
		}
	}
	return out
}

// volWriter greift ohne Zwischenspeicher zu. Windows verlangt dafür ausgerichteten Speicher.
type volWriter struct {
	h   windows.Handle
	buf []byte
}

func (v volWriter) ReadAt(b []byte, off int64) (int, error) {
	a := v.buf[:len(b)]
	o := windows.Overlapped{Offset: uint32(off), OffsetHigh: uint32(off >> 32)}
	var n uint32
	err := windows.ReadFile(v.h, a, &n, &o)
	if err == nil && int(n) != len(b) {
		err = errors.New("unvollständig gelesen")
	}
	copy(b, a)
	return int(n), err
}

func (v volWriter) WriteAt(p []byte, off int64) (int, error) {
	b := v.buf[:copy(v.buf, p)]
	if len(b) != len(p) {
		return 0, errors.New("Block zu groß")
	}
	o := windows.Overlapped{Offset: uint32(off), OffsetHigh: uint32(off >> 32)}
	var n uint32
	err := windows.WriteFile(v.h, b, &n, &o)
	if err == nil && int(n) != len(b) {
		err = errors.New("unvollständig geschrieben")
	}
	return int(n), err
}

// Rückgabewerte des Programms mit Adminrechten
const (
	fOK = iota
	fArgs
	fChanged
	fOpen
	fLock
	fWrite
	fPartType
	fVerify
	fFake
)

var fmtMsg = map[uint32]string{
	fArgs:     "Interner Fehler. Es wurde nichts verändert.",
	fChanged:  "Die Karte ist nicht mehr dieselbe wie eben oder nicht mehr sicher zu erkennen. Es wurde nichts verändert. Klicke auf Aktualisieren.",
	fOpen:     "Windows gibt die Karte nicht frei. Es wurde nichts verändert. Prüfe auch den Schreibschutz-Schieber.",
	fLock:     "Ein anderes Programm benutzt die Karte noch. Es wurde nichts verändert. Schließe Explorer-Fenster der Karte und versuche es erneut.",
	fWrite:    "Beim Beschreiben der Karte ist ein Fehler aufgetreten. Prüfe den Schreibschutz-Schieber, stecke die Karte neu ein und formatiere noch einmal. Klappt es wieder nicht, erstelle einen Fehlerbericht.",
	fPartType: "Die Karte wurde formatiert, aber ihre Kennzeichnung ließ sich nicht umstellen. Stecke sie neu ein und formatiere noch einmal.",
	fFake:     "Die Karte hat den Kurztest nicht bestanden: Sie gibt nicht zurück, was darauf geschrieben wurde. Sie ist sehr wahrscheinlich gefälscht oder defekt und hat jetzt kein Dateisystem mehr. Nimm eine andere Karte.",
	fVerify:   "Windows erkennt die Karte nach dem Formatieren nicht als FAT32. Stecke sie neu ein und prüfe sie noch einmal.",
}

// fail packt Ergebnis, Schritt und Windows-Fehlernummer in einen Rückgabewert.
func fail(code, step uint32, err error) uint32 {
	var no windows.Errno
	errors.As(err, &no)
	return code | step<<8 | uint32(no)&0xFFFF<<16
}

// markFAT32 trägt in der Partitionstabelle FAT32 ein. Lehnt Windows das über das Laufwerk ab,
// ändert es genau dieses eine Byte im ersten Sektor der Karte.
func markFAT32(h windows.Handle, c fmtCard) error {
	_, err := ioctl(h, ioSetPartition, []byte{0x0C}, nil)
	part := make([]byte, 256)
	if _, e := ioctl(h, ioPartitionEx, nil, part); err == nil && e == nil && fatType(part[32]) {
		return nil
	}
	d, err := windows.CreateFile(u16(fmt.Sprintf(`\\.\PhysicalDrive%d`, c.disk)), windows.GENERIC_READ|windows.GENERIC_WRITE, windows.FILE_SHARE_READ|windows.FILE_SHARE_WRITE, nil, windows.OPEN_EXISTING, windows.FILE_FLAG_WRITE_THROUGH|windows.FILE_FLAG_NO_BUFFERING, 0)
	if err != nil {
		return err
	}
	defer windows.CloseHandle(d)
	if err := setMBRType(volWriter{d, aligned(4096)}, c.start, c.length); err != nil {
		return err
	}
	ioctl(d, ioUpdateProps, nil, nil)
	return nil
}

// formatHelper läuft als eigener Prozess mit Adminrechten: --format <Buchstabe> <Kennung> <gesichert: 0 oder 1>
func formatHelper(args []string) uint32 {
	if len(args) != 3 || len(args[0]) != 1 || args[0] < "A" || args[0] > "Z" {
		return fArgs
	}
	letter := args[0]
	c, ok := inspect(letter, args[2] == "1")
	if !ok || !c.OK || c.Sig != args[1] {
		return fChanged
	}
	if c.Clean {
		return repairCard(c)
	}
	h, err := openVolume(letter, windows.GENERIC_READ|windows.GENERIC_WRITE)
	if err != nil {
		return fOpen
	}
	closed := false
	done := func() {
		if !closed {
			closed = true
			ioctl(h, ioUnlock, nil, nil)
			windows.CloseHandle(h)
		}
	}
	defer done()
	ioctl(h, ioAllowExtended, nil, nil)
	if !lockVolume(h) {
		return fLock
	}
	// Ab hier hat nur noch dieses Programm Zugriff. Letzte Kontrolle über denselben Zugang.
	b := make([]byte, 256)
	le := binary.LittleEndian
	if _, err := ioctl(h, ioPartitionEx, nil, b); err != nil || le.Uint32(b) != 0 || le.Uint64(b[8:]) != c.start || le.Uint64(b[16:]) != c.length {
		return fChanged
	}
	size := make([]byte, 8)
	if _, err := ioctl(h, ioLength, nil, size); err != nil {
		return fOpen
	}
	l, err := planFAT32(min(le.Uint64(size), c.length), c.start)
	if err != nil {
		return fChanged
	}
	ioctl(h, ioDismount, nil, nil)
	vol := volWriter{h, aligned(1 << 20)}
	if err := quickProbe(vol, int64(c.start), int64(l.total)*sector); errors.Is(err, errFake) {
		return fFake
	} else if err != nil {
		return fail(fWrite, sProbe, err)
	}
	id := uint32(time.Now().UnixNano() / 1000)
	if err := writeFAT32(vol, l, id, "3DS"); err != nil {
		return fail(fWrite, sWrite, err)
	}
	// Kein FlushFileBuffers auf h: Nach FSCTL_DISMOUNT_VOLUME meldet der FAT-Treiber dafür immer
	// einen Fehler (ERROR_FILE_INVALID). Geschrieben wird ohne Zwischenspeicher, geprüft durch Zurücklesen.
	if err := checkFAT32(vol, l, id); err != nil {
		return fail(fWrite, sCheck, err)
	}
	perr := markFAT32(h, c)
	ioctl(h, ioDismount, nil, nil)
	done()
	if perr != nil {
		return fail(fPartType, sMark, perr)
	}
	if v, err := openVolume(letter, windows.GENERIC_READ|windows.GENERIC_WRITE); err == nil {
		windows.FlushFileBuffers(v) // neu eingehängt geht es wieder; leert den Speicher im Kartenleser
		windows.CloseHandle(v)
	}
	for i := 0; i < 20; i++ {
		time.Sleep(300 * time.Millisecond)
		if fsName(letter) == "FAT32" {
			return fOK
		}
	}
	return fVerify
}

func fsName(letter string) string {
	var fsn [64]uint16
	if windows.GetVolumeInformation(u16(letter+`:\`), nil, 0, nil, nil, nil, &fsn[0], 64) != nil {
		return ""
	}
	return windows.UTF16ToString(fsn[:])
}

func lockVolume(h windows.Handle) bool {
	for i := 0; i < 16; i++ {
		if _, err := ioctl(h, ioLock, nil, nil); err == nil {
			return true
		}
		time.Sleep(300 * time.Millisecond)
	}
	return false
}

// openDisk öffnet die ganze Karte. Sie muss dieselbe sein wie bei der Prüfung.
func openDisk(c fmtCard) (windows.Handle, uint32) {
	d, err := windows.CreateFile(u16(fmt.Sprintf(`\\.\PhysicalDrive%d`, c.disk)), windows.GENERIC_READ|windows.GENERIC_WRITE, windows.FILE_SHARE_READ|windows.FILE_SHARE_WRITE, nil, windows.OPEN_EXISTING, windows.FILE_FLAG_WRITE_THROUGH|windows.FILE_FLAG_NO_BUFFERING, 0)
	if err != nil {
		return 0, fOpen
	}
	le := binary.LittleEndian
	num, geo := make([]byte, 12), make([]byte, 256)
	_, e1 := ioctl(d, ioDeviceNumber, nil, num)
	_, e2 := ioctl(d, ioGeometryEx, nil, geo)
	if e1 != nil || e2 != nil || le.Uint32(num[4:]) != c.disk || le.Uint32(geo[20:]) != sector || le.Uint64(geo[24:]) != c.Total {
		windows.CloseHandle(d)
		return 0, fChanged
	}
	return d, fOK
}

// diskVolumes öffnet alle Bereiche auf dieser Karte, auch solche ohne Buchstaben.
func diskVolumes(disk uint32) (out []windows.Handle, ok bool) {
	var name [windows.MAX_PATH]uint16
	f, err := windows.FindFirstVolume(&name[0], windows.MAX_PATH)
	if err != nil {
		return nil, false
	}
	defer windows.FindVolumeClose(f)
	for {
		p := strings.TrimSuffix(windows.UTF16ToString(name[:]), `\`)
		if q, err := windows.CreateFile(u16(p), 0, windows.FILE_SHARE_READ|windows.FILE_SHARE_WRITE, nil, windows.OPEN_EXISTING, 0, 0); err == nil {
			b := make([]byte, 12)
			_, err = ioctl(q, ioDeviceNumber, nil, b)
			windows.CloseHandle(q)
			if err == nil && binary.LittleEndian.Uint32(b) == 7 && binary.LittleEndian.Uint32(b[4:]) == disk { // 7 = Festplatte, sonst zählen CD-Laufwerke eigene Nummern
				h, err := windows.CreateFile(u16(p), windows.GENERIC_READ|windows.GENERIC_WRITE, windows.FILE_SHARE_READ|windows.FILE_SHARE_WRITE, nil, windows.OPEN_EXISTING, 0, 0)
				if err != nil {
					return out, false
				}
				out = append(out, h)
			}
		}
		if windows.FindNextVolume(f, &name[0], windows.MAX_PATH) != nil {
			return out, true
		}
	}
}

// repairCard teilt die ganze Karte neu ein. Vorher müssen alle ihre Bereiche gesperrt sein,
// sonst lehnt Windows das Schreiben ab, und nichts wurde verändert.
func repairCard(c fmtCard) uint32 {
	vols, ok := diskVolumes(c.disk)
	closed := false
	done := func() {
		if !closed {
			closed = true
			for _, h := range vols {
				ioctl(h, ioUnlock, nil, nil)
				windows.CloseHandle(h)
			}
		}
	}
	defer done()
	if !ok || len(vols) == 0 {
		return fOpen
	}
	for _, h := range vols {
		if !lockVolume(h) {
			return fLock
		}
	}
	d, code := openDisk(c)
	if code != fOK {
		return code
	}
	defer windows.CloseHandle(d)
	// Die gesperrten Bereiche müssen noch da sein. Wurde die Karte inzwischen getauscht, sind sie es nicht.
	for _, h := range vols {
		b := make([]byte, 12)
		if _, err := ioctl(h, ioDeviceNumber, nil, b); err != nil || binary.LittleEndian.Uint32(b[4:]) != c.disk {
			return fChanged
		}
	}
	for _, h := range vols {
		ioctl(h, ioDismount, nil, nil)
	}
	start, _, step, err := layCard(volWriter{d, aligned(1 << 20)}, c.Total, uint32(time.Now().UnixNano()/1000))
	if errors.Is(err, errFake) && step == sProbe {
		return fFake
	} else if err != nil {
		return fail(fWrite, step, err)
	}
	windows.FlushFileBuffers(d)
	ioctl(d, ioUpdateProps, nil, nil)
	done()
	for i := 0; i < 40; i++ { // Windows meldet die Karte neu an, manchmal unter einem anderen Buchstaben
		time.Sleep(300 * time.Millisecond)
		mask, _ := windows.GetLogicalDrives()
		for k := 0; k < 26; k++ {
			l := string(rune('A' + k))
			if mask&(1<<k) == 0 {
				continue
			}
			if n, ok := diskNumber(l); !ok || n != c.disk || fsName(l) != "FAT32" {
				continue
			}
			if h, err := openVolume(l, 0); err == nil {
				part := make([]byte, 256)
				_, err = ioctl(h, ioPartitionEx, nil, part)
				windows.CloseHandle(h)
				if err == nil && binary.LittleEndian.Uint32(part) == 0 && binary.LittleEndian.Uint64(part[8:]) == start {
					return fOK
				}
			}
		}
	}
	return fVerify
}

type shellExecuteInfo struct {
	size        uint32
	mask        uint32
	hwnd        uintptr
	verb, file  *uint16
	params, dir *uint16
	show        int32
	inst        uintptr
	idList      uintptr
	class       *uint16
	hkey        uintptr
	hotkey      uint32
	icon        uintptr
	process     windows.Handle
}

// formatCard startet den Helfer. Windows fragt dabei selbst nach der Erlaubnis.
func formatCard(letter, sig string, saved bool) error {
	exe, err := os.Executable()
	if err != nil {
		return err
	}
	flag := " 0"
	if saved {
		flag = " 1"
	}
	si := shellExecuteInfo{mask: 0x40 | 0x100, verb: u16("runas"), file: u16(exe), params: u16("--format " + letter + " " + sig + flag), show: windows.SW_HIDE}
	si.size = uint32(unsafe.Sizeof(si))
	r, _, e := windows.NewLazySystemDLL("shell32.dll").NewProc("ShellExecuteExW").Call(uintptr(unsafe.Pointer(&si)))
	if r == 0 || si.process == 0 {
		if errors.Is(e, windows.ERROR_CANCELLED) {
			return errors.New("Du hast die Nachfrage von Windows abgelehnt. Es wurde nichts verändert.")
		}
		return errf("Das Formatieren konnte nicht starten: %v", e)
	}
	defer windows.CloseHandle(si.process)
	if _, err := windows.WaitForSingleObject(si.process, windows.INFINITE); err != nil {
		return err
	}
	var code uint32
	if err := windows.GetExitCodeProcess(si.process, &code); err != nil {
		return err
	}
	res := fmt.Sprintf("%s: Ergebnis %d, Schritt %d, Windows-Fehler %d", time.Now().Format("2006-01-02 15:04:05"), code&0xFF, code>>8&0xFF, code>>16)
	os.WriteFile(formatLog(), []byte(res), 0o644)
	if code == fOK {
		return nil
	}
	code &= 0xFF
	if m := fmtMsg[code]; m != "" {
		return errors.New(m)
	}
	return errf("Das Formatieren wurde unerwartet beendet (Code %d). Prüfe die Karte, bevor du weitermachst.", code)
}
