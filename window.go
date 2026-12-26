//go:build windows

package main

import (
	"runtime"
	"time"
	"unsafe"

	"golang.org/x/sys/windows"
)

var (
	user32   = windows.NewLazySystemDLL("user32.dll")
	kernel32 = windows.NewLazySystemDLL("kernel32.dll")
	only1    windows.Handle
)

// firstStart verhindert zwei Fenster, die sich gegenseitig den Fortschritt überschreiben.
// Läuft das Programm schon, kommt sein Fenster nach vorn.
func firstStart() bool {
	for i := 0; ; i++ {
		h, err := windows.CreateMutex(nil, false, u16(`Local\S3PL-Launcher`))
		if err == nil || h == 0 {
			only1 = h
			return true // auch wenn Windows die Sperre gar nicht anlegen kann
		}
		windows.CloseHandle(h)
		w, _, _ := user32.NewProc("FindWindowW").Call(0, uintptr(unsafe.Pointer(u16(appName))))
		if w != 0 {
			const restore = 9
			if min, _, _ := user32.NewProc("IsIconic").Call(w); min != 0 {
				user32.NewProc("ShowWindow").Call(w, restore)
			}
			user32.NewProc("SetForegroundWindow").Call(w)
			return false
		}
		if i == 20 { // das andere Programm beendet sich nicht und zeigt kein Fenster
			msg(tr("S.3.P.L. läuft schon."))
			return false
		}
		time.Sleep(200 * time.Millisecond)
	}
}

// awake hält den Computer wach, bis die zurückgegebene Funktion aufgerufen wird.
// Windows merkt sich das je Thread, deshalb bekommt es einen eigenen.
func awake() func() {
	const continuous, system = 0x80000000, 1
	set, end := kernel32.NewProc("SetThreadExecutionState"), make(chan struct{})
	go func() {
		runtime.LockOSThread()
		defer runtime.UnlockOSThread()
		set.Call(continuous | system)
		<-end
		set.Call(continuous)
	}()
	return func() { close(end) }
}

// guardClose fragt nach, bevor das Fenster mitten in einem Auftrag zugeht.
func guardClose(hwnd uintptr) {
	const (
		wndProc    = ^uintptr(3) // GWLP_WNDPROC = -4
		wmClose    = 0x10
		wmQueryEnd = 0x11
	)
	call := user32.NewProc("CallWindowProcW")
	var old uintptr
	open := false
	proc := windows.NewCallback(func(h, m, wp, lp uintptr) uintptr {
		switch {
		case m == wmQueryEnd && busy():
			user32.NewProc("ShutdownBlockReasonCreate").Call(h, uintptr(unsafe.Pointer(u16(tr("Es wird noch etwas kopiert oder geprüft.")))))
			return 0
		case m == wmClose && open:
			return 0
		case m == wmClose && busy():
			open = true
			r, _ := windows.MessageBox(windows.HWND(h), u16(tr("Es wird noch etwas kopiert oder geprüft.\n\nWirklich abbrechen und schließen?")), u16("S.3.P.L."), windows.MB_YESNO|windows.MB_ICONWARNING|windows.MB_DEFBUTTON2)
			open = false
			if r != 6 { // IDYES
				return 0
			}
			stopJob()
		}
		r, _, _ := call.Call(old, h, m, wp, lp)
		return r
	})
	old, _, _ = user32.NewProc("SetWindowLongPtrW").Call(hwnd, wndProc, proc)
}
