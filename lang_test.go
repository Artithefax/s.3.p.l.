package main

import (
	"os"
	"path/filepath"
	"regexp"
	"strconv"
	"strings"
	"testing"
)

// Jede deutsche Meldung im Quelltext braucht eine englische mit denselben Platzhaltern.
func TestEnglish(t *testing.T) {
	lit := regexp.MustCompile(`"(?:[^"\\]|\\.)*"`)
	german := regexp.MustCompile(`[äöüÄÖÜß„]|\b(der|die|das|ist|nicht|und|eine?|unbekannt\w*)\b|[a-z]{3,}\.$`)
	verb := regexp.MustCompile(`%[.\d]*[a-z]`)
	skip := map[string]bool{"Spielstände ": true, "/combined.": true, " (unvollständig)": true, "Removed trigger file.": true, "http://soundhax.": true}
	files, _ := filepath.Glob("*.go")
	for _, f := range files {
		if strings.HasSuffix(f, "_test.go") || strings.HasPrefix(f, "lang") {
			continue
		}
		b, _ := os.ReadFile(f)
		for _, line := range strings.Split(string(b), "\n") {
			if l := strings.TrimSpace(line); strings.HasPrefix(l, "//") || strings.Contains(l, "&b, ") {
				continue
			}
			line, _, _ = strings.Cut(line, " // ")
			for _, q := range lit.FindAllString(line, -1) {
				s, err := strconv.Unquote(q)
				if err != nil || skip[s] || !german.MatchString(s) {
					continue
				}
				if english[s] == "" {
					t.Errorf("%s: ohne Übersetzung: %s", f, s)
				}
			}
		}
	}
	for de, en := range english {
		if strings.Join(verb.FindAllString(de, -1), " ") != strings.Join(verb.FindAllString(en, -1), " ") {
			t.Errorf("Platzhalter: %s", de)
		}
	}
}
