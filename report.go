package main

import (
	"fmt"
	"os"
	"path/filepath"
	"regexp"
	"strings"
	"time"
)

const (
	appName    = "S.3.P.L. - Super 3DS Programming Launcher"
	appVersion = "1.0.1"
)

var reLongID = regexp.MustCompile(`(?i)\b([0-9a-f]{4})[0-9a-f]{28}`)

// scrub nimmt heraus, was für die Fehlersuche unnötig und persönlich ist.
func scrub(s string) string {
	if h, err := os.UserHomeDir(); err == nil && len(h) > 3 {
		s = regexp.MustCompile(`(?i)`+regexp.QuoteMeta(h)).ReplaceAllString(s, "%USERPROFILE%")
	}
	return reLongID.ReplaceAllString(s, "$1…")
}

func formatLog() string { return filepath.Join(dataDir(), "format-protokoll.txt") }

// writeReport legt den Fehlerbericht als Textdatei neben das Programm.
func writeReport(ui string) (string, error) {
	var b strings.Builder
	now := time.Now()
	fmt.Fprintf(&b, "Fehlerbericht S.3.P.L. %s\n%s\n%s\n\n%s\n\nProgramme\n", appVersion, now.Format("2006-01-02 15:04:05"), osInfo(), strings.TrimSpace(ui))
	for _, c := range current() {
		fmt.Fprintf(&b, "- %s %s\n", c.Name, c.Version)
	}
	b.WriteString("\nSD-Karten\n")
	for _, d := range drives() {
		fmt.Fprintf(&b, "- %s: %s, %s, %s frei, 3DS-Karte: %v\n", d.Letter, d.FS, human(int64(d.Total)), human(int64(d.Free)), d.Is3DS)
	}
	for _, c := range fmtCards() {
		fmt.Fprintf(&b, "- %s: Gerät %q, %s, als FAT32 gekennzeichnet: %v, formatierbar: %v %s\n", c.Letter, c.Model, human(int64(c.Total)), c.Mark, c.OK, c.Why)
	}
	if p, err := os.ReadFile(formatLog()); err == nil {
		fmt.Fprintf(&b, "\nLetztes Formatieren\n%s\n", p)
	}
	if p, err := os.ReadFile(filepath.Join(dataDir(), "mset9-protokoll.txt")); err == nil {
		if len(p) > 6000 {
			p = p[len(p)-6000:]
		}
		fmt.Fprintf(&b, "\nLetztes MSET9-Protokoll\n%s\n", strings.ToValidUTF8(string(p), "?"))
	}
	text := strings.ReplaceAll(scrub(b.String()), "\n", "\r\n")
	name := "Fehlerbericht " + now.Format("2006-01-02 15-04-05") + ".txt"
	var dirs []string
	if exe, err := os.Executable(); err == nil {
		dirs = append(dirs, filepath.Dir(exe))
	}
	if h, err := os.UserHomeDir(); err == nil {
		dirs = append(dirs, h)
	}
	err := os.ErrNotExist
	for _, d := range append(dirs, dataDir()) {
		p := filepath.Join(d, name)
		if err = os.WriteFile(p, []byte("\ufeff"+text), 0o644); err == nil {
			return p, nil
		}
	}
	return "", errf("Der Bericht ließ sich nicht speichern: %v", err)
}
