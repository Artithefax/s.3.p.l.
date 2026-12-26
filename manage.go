package main

import (
	"context"
	"encoding/json"
	"errors"
	"os"
	"path/filepath"
	"strings"
)

func findBackup(dir string) (backupInfo, error) {
	for _, b := range backups() { // nur eigene Sicherungen, nie beliebige Pfade
		if b.Dir == dir {
			return b, nil
		}
	}
	return backupInfo{}, errors.New("Diese Sicherung ist nicht mehr da.")
}

// verifyBackup liest eine Sicherung vollständig und vergleicht sie mit den gespeicherten Prüfsummen.
func verifyBackup(ctx context.Context, dir string) (string, error) {
	b, err := findBackup(dir)
	if err != nil {
		return "", err
	}
	l, n, err := scan(b.Dir)
	if err != nil {
		return "", err
	}
	if len(l) != b.Count || n != b.Bytes {
		return "", errors.New("Diese Sicherung wurde verändert und ist nicht mehr vollständig.")
	}
	want := map[string]string{}
	if b.Sums {
		raw, err := os.ReadFile(b.Dir + ".sha256")
		if err != nil {
			return "", errors.New("Die Prüfsummen zu dieser Sicherung fehlen.")
		}
		for _, line := range strings.Split(string(raw), "\n") {
			if s, name, ok := strings.Cut(line, " *"); ok {
				want[name] = s
			}
		}
	}
	job.Lock()
	job.Total = n
	job.Unlock()
	for _, f := range l {
		if f.dir {
			continue
		}
		sum, err := hashFile(ctx, filepath.Join(b.Dir, f.rel))
		if errors.Is(err, errStopped) {
			return "", err
		}
		if err != nil || b.Sums && want[filepath.ToSlash(f.rel)] != sum {
			return "", errf("Diese Sicherung ist beschädigt: „%s“ stimmt nicht mehr.", filepath.ToSlash(f.rel))
		}
		job.Lock()
		job.Done += f.size
		job.Unlock()
	}
	if !b.Sums {
		return tr("Vollständig und lesbar. Prüfsummen gibt es erst bei Sicherungen ab Version 1.3.0."), nil
	}
	return tr("Alles in Ordnung. Jede Datei ist unverändert."), nil
}

// returnGM9 legt eine Konsolen-Sicherung zurück nach gm9/backups, wo GodMode9 sie findet.
func returnGM9(ctx context.Context, d drive, dir string) (string, error) {
	b, err := findBackup(dir)
	if err != nil {
		return "", err
	}
	if b.Kind != "konsole" {
		return "", errors.New("Das ist keine Sicherung einer Konsole.")
	}
	l, _, err := scan(b.Dir)
	if err != nil {
		return "", err
	}
	to := filepath.Join(d.rootDir, "gm9", "backups")
	var todo []srcFile
	var bytes int64
	for _, f := range l {
		if st, err := os.Stat(filepath.Join(to, f.rel)); err == nil && !f.dir {
			if st.Size() != f.size {
				return "", errf("Auf der Karte liegt schon eine andere Datei „%s“. Es wurde nichts verändert.", f.rel)
			}
			continue // liegt schon da
		}
		todo, bytes = append(todo, f), bytes+f.size
	}
	if d.Free < uint64(bytes)+16<<20 {
		return "", errors.New("Auf der SD-Karte ist zu wenig Platz.")
	}
	job.Lock()
	job.Total = bytes
	job.Unlock()
	if err := copyTree(ctx, b.Dir, to, todo, 1, nil); err != nil {
		return "", err
	}
	return tr("Fertig. Die Sicherung liegt wieder in gm9/backups. Dort findet GodMode9 sie."), nil
}

func setOwner(dir, owner string) error {
	b, err := findBackup(dir)
	if err != nil {
		return err
	}
	b.Owner = owner
	raw, _ := json.MarshalIndent(b, "", " ")
	return os.WriteFile(b.Dir+".json", raw, 0o644)
}

// dropBackup verschiebt eine Sicherung in den Papierkorb.
func dropBackup(dir string) error {
	b, err := findBackup(dir)
	if err != nil {
		return err
	}
	if err := recycle(b.Dir); err != nil {
		return errf("Die Sicherung ließ sich nicht in den Papierkorb verschieben: %v", err)
	}
	for _, x := range []string{".json", ".sha256"} {
		if exists(b.Dir + x) {
			recycle(b.Dir + x)
		}
	}
	return nil
}
