//go:build !windows

package main

// Ersatz für die Windows-Funktionen, damit "go test" auch ohne Windows läuft.
// Für TestMSET9 muss TEST_SD auf ein leeres, eigenes Dateisystem zeigen.

import (
	"os"
	"os/exec"
	"path/filepath"
	"syscall"
)

var tDest string

func drives() []drive                      { return nil }
func openURL(string) error                 { return nil }
func hideWindow(*exec.Cmd)                 {}
func fmtCards() []fmtCard                  { return nil }
func formatCard(_, _ string, _ bool) error { return nil }
func eject(string) error                   { return nil }
func dests() []dest                        { return []dest{{Dir: tDest, Drive: "D"}} }
func freeSpace(d string) (uint64, error) {
	var s syscall.Statfs_t
	err := syscall.Statfs(d, &s)
	if err != nil {
		err = syscall.Statfs(filepath.Dir(d), &s)
	}
	return s.Bavail * uint64(s.Bsize), err
}

func openDirect(p string) (*os.File, error) { return os.Open(p) }
func utf8Locale() bool                      { return false }
func openLocale() error                     { return nil }
func reveal(string)                         {}
func osInfo() string                        { return "Test" }
func ownCard() string                       { return "" }

func germanWindows() bool    { return true }
func recycle(p string) error { return os.RemoveAll(p) }
func restart(string) error   { return nil }

func downloads() (string, error) { return filepath.Join(tDest, "Downloads"), nil }

func awake() func() { return func() {} }
