//go:build !windows

package main

import (
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestDataIn(t *testing.T) {
	b := t.TempDir()
	put(t, b+"/3DS-Modding-Assistent/stand.json", 5)
	if d := dataIn(b); d != filepath.Join(b, "S3PL") || !exists(d+"/stand.json") || exists(b+"/3DS-Modding-Assistent") {
		t.Fatal("nicht übernommen", d)
	}
	put(t, b+"/3DS-Modding-Assistent/alt", 1) // beide da: der neue gilt
	if d := dataIn(b); !exists(d + "/stand.json") {
		t.Fatal(d)
	}
}

func TestDownloads(t *testing.T) {
	t.Setenv("XDG_CACHE_HOME", t.TempDir())
	hits, bad := 0, false
	s := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		hits++
		if bad {
			w.Write([]byte("falsch"))
			return
		}
		w.Write([]byte("lied"))
	}))
	defer s.Close()
	old := rawBase
	rawBase = s.URL + "/"
	defer func() { rawBase = old }()
	n := "soundhax-probe.m4a"
	extern[n] = hashOf([]byte("lied"))
	defer delete(extern, n)
	bad = true
	if _, err := payload(n); err == nil || !strings.Contains(err.Error(), "anders") {
		t.Fatal("falscher Inhalt angenommen", err)
	}
	bad = false
	for range 2 {
		if b, err := payload(n); err != nil || string(b) != "lied" {
			t.Fatal(err)
		}
	}
	if hits != 2 {
		t.Fatal("nicht zwischengespeichert", hits)
	}
	os.WriteFile(filepath.Join(dataDir(), "downloads", n), []byte("kaputt"), 0o644)
	if b, _ := payload(n); string(b) != "lied" {
		t.Fatal("beschädigte Datei benutzt")
	}
}

// Lädt alle fremden Dateien einmal vom Original und vergleicht die Prüfsummen.
func TestOrigin(t *testing.T) {
	if os.Getenv("TEST_NETZ") == "" {
		t.Skip("TEST_NETZ fehlt")
	}
	t.Setenv("XDG_CACHE_HOME", t.TempDir())
	for n := range extern {
		if n == "python.zip" {
			continue // liegt im eigenen Release
		}
		if _, err := payload(n); err != nil {
			t.Error(n, err)
		}
	}
}
