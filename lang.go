package main

import (
	"fmt"
	"os"
	"path/filepath"
	"strings"
	"sync/atomic"
)

// Die Texte stehen auf Deutsch im Programm. english (lang_en.go) übersetzt sie beim Anzeigen.
var langEN atomic.Bool

func langFile() string { return filepath.Join(dataDir(), "sprache.txt") }

func loadLang() {
	b, err := os.ReadFile(langFile())
	langEN.Store(err == nil && strings.TrimSpace(string(b)) == "en" || err != nil && !germanWindows())
}

func setLang(l string) error {
	if l != "en" {
		l = "de"
	}
	langEN.Store(l == "en")
	return os.WriteFile(langFile(), []byte(l), 0o644)
}

func langCode() string {
	if langEN.Load() {
		return "en"
	}
	return "de"
}

func tr(s string) string {
	if langEN.Load() {
		if e, ok := english[s]; ok {
			return e
		}
	}
	return s
}

// trErr zeigt einen Fehler übersetzt an, bleibt für errors.Is aber derselbe.
type trErr struct{ error }

func (e trErr) Error() string { return tr(e.error.Error()) }
func (e trErr) Unwrap() error { return e.error }

func trArgs(a []any) []any {
	out := make([]any, len(a))
	for i, x := range a {
		if e, ok := x.(error); ok {
			x = trErr{e}
		}
		out[i] = x
	}
	return out
}

func errf(f string, a ...any) error { return fmt.Errorf(tr(f), trArgs(a)...) }
func sf(f string, a ...any) string  { return fmt.Sprintf(tr(f), trArgs(a)...) }
