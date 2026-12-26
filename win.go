//go:build windows

package main

import (
	"errors"
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"strings"
	"syscall"
	"time"
	"unsafe"

	webview2 "github.com/jchv/go-webview2"
	"golang.org/x/sys/windows"
	"golang.org/x/sys/windows/registry"
)

func u16(s string) *uint16 { p, _ := windows.UTF16PtrFromString(s); return p }

func drives() []drive {
	out := []drive{}
	mask, err := windows.GetLogicalDrives()
	if err != nil {
		return out
	}
	// keine Fehlerfenster bei leeren Kartenlesern
	windows.SetErrorMode(windows.SEM_FAILCRITICALERRORS)
	sys := strings.ToUpper(os.Getenv("SystemDrive"))
	for i := 0; i < 26; i++ {
		if mask&(1<<i) == 0 {
			continue
		}
		l := string(rune('A' + i))
		root := l + `:\`
		if l+":" == sys || l == programDrive() { // von dort läuft der Assistent selbst
			continue
		}
		t := windows.GetDriveType(u16(root))
		if t != windows.DRIVE_REMOVABLE && t != windows.DRIVE_FIXED {
			continue
		}
		var name, fsn [64]uint16
		if windows.GetVolumeInformation(u16(root), &name[0], 64, nil, nil, nil, &fsn[0], 64) != nil {
			continue
		}
		st, err := os.Stat(root + "Nintendo 3DS")
		is := err == nil && st.IsDir()
		if t == windows.DRIVE_FIXED && !is {
			continue
		}
		d := drive{Letter: l, Label: windows.UTF16ToString(name[:]), FS: windows.UTF16ToString(fsn[:]), Is3DS: is, rootDir: root}
		windows.GetDiskFreeSpaceEx(u16(root), &d.Free, &d.Total, nil)
		out = append(out, d)
	}
	return out
}

// ownCard: Buchstabe, falls der Assistent selbst von einer Karte oder einem Stick läuft.
func ownCard() string {
	if l := programDrive(); l != "" && windows.GetDriveType(u16(l+`:\`)) == windows.DRIVE_REMOVABLE {
		return l
	}
	return ""
}

func hideWindow(c *exec.Cmd) {
	c.SysProcAttr = &syscall.SysProcAttr{HideWindow: true, CreationFlags: windows.CREATE_NO_WINDOW}
}

func freeSpace(dir string) (n uint64, err error) {
	err = windows.GetDiskFreeSpaceEx(u16(dir), &n, nil, nil)
	return
}

// dests liefert mögliche Orte für Sicherungen, zuerst den Ordner neben dem Programm.
func dests() []dest {
	out := []dest{}
	windows.SetErrorMode(windows.SEM_FAILCRITICALERRORS)
	mask, _ := windows.GetLogicalDrives()
	sys, own := strings.ToUpper(strings.TrimSuffix(os.Getenv("SystemDrive"), ":")), programDrive()
	for i := 0; i < 26; i++ {
		l := string(rune('A' + i))
		root := l + `:\`
		if mask&(1<<i) == 0 || windows.GetDriveType(u16(root)) != windows.DRIVE_FIXED {
			continue
		}
		if _, err := os.Stat(root + "Nintendo 3DS"); err == nil {
			continue
		}
		d := dest{Dir: root + "3DS-Sicherungen", Drive: l}
		if l == own {
			exe, _ := os.Executable()
			d.Dir = filepath.Join(filepath.Dir(exe), "Sicherungen")
		} else if l == sys {
			home, err := os.UserHomeDir()
			if err != nil {
				continue
			}
			d.Dir = filepath.Join(home, "3DS-Sicherungen")
		}
		var err error
		if d.Free, err = freeSpace(root); err != nil {
			continue
		}
		if l == own {
			out = append([]dest{d}, out...)
		} else {
			out = append(out, d)
		}
	}
	return out
}

func germanWindows() bool {
	id, _, _ := windows.NewLazySystemDLL("kernel32.dll").NewProc("GetUserDefaultUILanguage").Call()
	return id&0x3FF == 7
}

type shFileOp struct {
	hwnd     uintptr
	fn       uint32
	from, to *uint16
	flags    uint16
	aborted  int32
	names    uintptr
	title    *uint16
}

// recycle verschiebt etwas in den Papierkorb. Geht das auf dem Laufwerk nicht, fragt Windows nach.
func recycle(p string) error {
	from, err := windows.UTF16FromString(p)
	if err != nil {
		return err
	}
	from = append(from, 0) // doppelt abgeschlossen
	// FO_DELETE; ALLOWUNDO | NOCONFIRMATION | WANTNUKEWARNING
	op := shFileOp{fn: 3, from: &from[0], flags: 0x40 | 0x10 | 0x4000}
	r, _, _ := windows.NewLazySystemDLL("shell32.dll").NewProc("SHFileOperationW").Call(uintptr(unsafe.Pointer(&op)))
	if r != 0 {
		return windows.Errno(r)
	}
	if op.aborted != 0 || exists(p) {
		return errors.New("Es wurde abgebrochen.")
	}
	return nil
}

// restart startet die neue Fassung und beendet diese kurz darauf.
func restart(exe string) error {
	windows.CloseHandle(only1) // sonst hält sich die neue Fassung für einen Doppelstart
	if err := windows.ShellExecute(0, u16("open"), u16(exe), nil, u16(filepath.Dir(exe)), windows.SW_SHOWNORMAL); err != nil {
		return err
	}
	go func() {
		time.Sleep(time.Second)
		os.Exit(0)
	}()
	return nil
}

// openDirect öffnet eine Datei so, dass wirklich von der Karte gelesen wird und nicht aus dem Speicher.
func openDirect(p string) (*os.File, error) {
	h, err := windows.CreateFile(u16(p), windows.GENERIC_READ, windows.FILE_SHARE_READ, nil, windows.OPEN_EXISTING, windows.FILE_FLAG_NO_BUFFERING, 0)
	if err != nil {
		return nil, err
	}
	return os.NewFile(uintptr(h), p), nil
}

// utf8Locale: Die Beta-Option "Unicode UTF-8 für weltweite Sprachunterstützung" ist eingeschaltet.
func utf8Locale() bool { return windows.GetACP() == 65001 }

func openLocale() error {
	return windows.ShellExecute(0, u16("open"), u16("control.exe"), u16(`intl.cpl,,/p:"administrative"`), nil, windows.SW_SHOWNORMAL)
}

func downloads() (string, error) { return windows.KnownFolderPath(windows.FOLDERID_Downloads, 0) }

func reveal(p string) {
	windows.ShellExecute(0, u16("open"), u16("explorer.exe"), u16(`/select,"`+p+`"`), nil, windows.SW_SHOWNORMAL)
}

func osInfo() string {
	v := windows.RtlGetVersion()
	return fmt.Sprintf("Windows %d.%d.%d, WebView2: %v, UTF-8-Option: %v", v.MajorVersion, v.MinorVersion, v.BuildNumber, hasWebView(), utf8Locale())
}

// eject schreibt alles fertig und meldet die Karte bei Windows ab.
func eject(letter string) error {
	h, err := openVolume(letter, windows.GENERIC_READ|windows.GENERIC_WRITE)
	if err != nil {
		return errors.New("Windows gibt die Karte nicht frei. Wirf sie im Explorer aus: Rechtsklick auf das Laufwerk, dann „Auswerfen“.")
	}
	defer windows.CloseHandle(h)
	windows.FlushFileBuffers(h)
	for i := 0; ; i++ {
		if _, err = ioctl(h, ioLock, nil, nil); err == nil {
			break
		}
		if i == 15 {
			return errors.New("Ein anderes Programm benutzt die Karte noch. Schließe offene Fenster der Karte und klicke noch einmal auf „Karte auswerfen“.")
		}
		time.Sleep(300 * time.Millisecond)
	}
	if _, err := ioctl(h, ioDismount, nil, nil); err != nil {
		return errors.New("Die Karte ließ sich nicht abmelden. Wirf sie im Explorer aus.")
	}
	ioctl(h, ioMediaRemoval, []byte{0}, nil)
	ioctl(h, ioEject, nil, nil) // manche Kartenleser können das nicht, abgemeldet ist die Karte trotzdem
	return nil
}

func openURL(u string) error {
	return windows.ShellExecute(0, u16("open"), u16(u), nil, nil, windows.SW_SHOWNORMAL)
}

func msg(text string) {
	windows.MessageBox(0, u16(text), u16("S.3.P.L."), windows.MB_OK|windows.MB_ICONINFORMATION)
}

func hasWebView() bool {
	const id = `Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}`
	for _, k := range []struct {
		r registry.Key
		p string
	}{{registry.LOCAL_MACHINE, `SOFTWARE\WOW6432Node\` + id}, {registry.LOCAL_MACHINE, `SOFTWARE\` + id}, {registry.CURRENT_USER, `Software\` + id}} {
		if h, err := registry.OpenKey(k.r, k.p, registry.QUERY_VALUE); err == nil {
			v, _, _ := h.GetStringValue("pv")
			h.Close()
			if v != "" && v != "0.0.0.0" {
				return true
			}
		}
	}
	return false
}

// Fenstergröße: passt auch auf kleine Bildschirme.
func windowSize() (uint, uint) {
	gm := windows.NewLazySystemDLL("user32.dll").NewProc("GetSystemMetrics")
	sw, _, _ := gm.Call(0)
	sh, _, _ := gm.Call(1)
	h := uint(sh) * 85 / 100
	return min(uint(sw)*88/100, h*3/2), h
}

func init() { runtime.LockOSThread() }

func main() {
	if len(os.Args) > 1 && os.Args[1] == "--format" {
		os.Exit(int(formatHelper(os.Args[2:])))
	}
	loadLang()
	if exe, err := os.Executable(); err == nil {
		dropOld(exe)
	}
	if !firstStart() {
		return
	}
	url, err := serve()
	if err != nil {
		msg(sf("Das Programm konnte nicht starten: %v", err))
		return
	}
	if f := os.Getenv("ASSISTENT_URL_DATEI"); f != "" { // nur für automatische Tests
		os.WriteFile(f, []byte(url), 0o600)
		select {}
	}
	if hasWebView() {
		ww, wh := windowSize()
		if w := webview2.NewWithOptions(webview2.WebViewOptions{
			AutoFocus:     true,
			DataPath:      filepath.Join(dataDir(), "fenster"),
			WindowOptions: webview2.WindowOptions{Title: appName, Width: ww, Height: wh, IconId: 1, Center: true},
		}); w != nil {
			defer w.Destroy()
			w.SetSize(480, 560, webview2.HintMin)
			guardClose(uintptr(w.Window()))
			w.Navigate(url)
			w.Run()
			return
		}
	}
	openURL(url)
	msg(tr("Der Assistent läuft jetzt in deinem Browser.\n\nLass dieses Fenster offen. Mit OK beendest du das Programm."))
}
