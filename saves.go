package main

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"os"
	"path"
	"path/filepath"
	"strings"
	"time"
)

// Spielstände: Checkpoint legt sie auf der Konsole unter 3ds/Checkpoint ab. Hier kommen diese Kopien
// auf den Computer und bei Bedarf zurück. Eingespielt werden sie auf der Konsole mit Checkpoint.

const checkpointDir = "/3ds/Checkpoint"
const maxSave = 512 << 20

func saveSaves(ctx context.Context, s store, base, owner string) (string, string, error) {
	ok := false
	for _, x := range dests() {
		ok = ok || x.Dir == base
	}
	if !ok {
		return "", "", errors.New("Dieses Ziel gibt es nicht mehr. Wähle ein anderes.")
	}
	var files []storeFile
	for _, d := range []string{"extdata", "saves"} {
		l, err := walkStore(ctx, s, checkpointDir, d, 0)
		if err != nil {
			return "", "", err
		}
		files = append(files, l...)
	}
	b := backupInfo{Kind: "saves", Time: time.Now(), Owner: owner, Sums: true}
	games := map[string]bool{}
	for _, f := range files {
		b.Bytes += f.size
		if p := strings.Split(f.rel, "/"); len(p) > 2 {
			games[p[1]] = true
		}
		if f.size > maxSave {
			return "", "", errTooBig
		}
		if !filepath.IsLocal(filepath.FromSlash(f.rel)) || badWinPath(f.rel) {
			return "", "", errf("„%s“ enthält Zeichen, die Windows nicht erlaubt.", f.rel)
		}
	}
	if len(games) == 0 {
		return "", "", errors.New("Auf der Konsole gibt es noch keine Kopien von Spielständen. Öffne dort Checkpoint und sichere zuerst mindestens ein Spiel.")
	}
	if err := os.MkdirAll(base, 0o755); err != nil {
		return "", "", err
	}
	if free, err := freeSpace(base); err != nil || free < uint64(b.Bytes)+200<<20 {
		return "", "", errors.New("Auf dem Computer ist zu wenig Platz.")
	}
	job.Lock()
	job.Total = b.Bytes
	job.Unlock()
	b.Name = "Spielstände " + b.Time.Format("2006-01-02 15-04-05")
	b.Dir = filepath.Join(base, b.Name)
	tmp := b.Dir + " (unvollständig)"
	if err := os.Mkdir(tmp, 0o755); err != nil {
		return "", "", err
	}
	defer os.RemoveAll(tmp) // nach dem Umbenennen gibt es ihn nicht mehr
	var sums strings.Builder
	for _, f := range files {
		if ctx.Err() != nil {
			return "", "", errStopped
		}
		job.Lock()
		job.File = f.rel
		job.Unlock()
		raw, err := s.read(ctx, path.Join(checkpointDir, f.rel), maxSave)
		if err != nil {
			return "", "", err
		}
		if int64(len(raw)) != f.size {
			return "", "", errf("„%s“ kam nicht vollständig an. Versuche es noch einmal.", f.rel)
		}
		to := filepath.Join(tmp, filepath.FromSlash(f.rel))
		if err := os.MkdirAll(filepath.Dir(to), 0o755); err != nil {
			return "", "", err
		}
		if err := os.WriteFile(to, raw, 0o644); err != nil {
			return "", "", err
		}
		if sum, err := hashCard(ctx, to, f.size); err != nil {
			return "", "", err
		} else if sum != hashOf(raw) {
			return "", "", errf("„%s“ kam beschädigt an.", f.rel)
		}
		fmt.Fprintf(&sums, "%s *%s\n", hashOf(raw), f.rel)
		counter{}.Write(raw)
	}
	for _, o := range backups() { // neueste zuerst
		if o.Kind != "saves" || o.Owner != owner {
			continue
		}
		if old, err := os.ReadFile(o.Dir + ".sha256"); err == nil && string(old) == sums.String() {
			return sf("Seit der letzten Sicherung vom %s hat sich nichts geändert.", o.Time.Local().Format("02.01.2006 15:04")), o.Dir, nil
		}
		break
	}
	l, _, err := scan(tmp)
	if err != nil {
		return "", "", err
	}
	b.Count, b.Print = len(l), fingerprint(l)
	if err := os.WriteFile(b.Dir+".sha256", []byte(sums.String()), 0o644); err != nil {
		return "", "", err
	}
	if err := os.Rename(tmp, b.Dir); err != nil {
		os.Remove(b.Dir + ".sha256")
		return "", "", err
	}
	raw, _ := json.MarshalIndent(b, "", " ")
	return sf("Fertig. Spiele: %d. Ihre Spielstände liegen auf dem Computer (%s).", len(games), human(b.Bytes)), b.Dir, os.WriteFile(b.Dir+".json", raw, 0o644)
}

func badWinPath(rel string) bool {
	for _, n := range strings.Split(rel, "/") {
		if reBadWin.MatchString(n) {
			return true
		}
	}
	return false
}

// returnSaves bringt Kopien zurück nach 3ds/Checkpoint. Überschrieben wird nie: Liegt dort unter
// demselben Namen etwas anderes, bekommt die Kopie vom Computer den Zusatz „PC“.
func returnSaves(ctx context.Context, s store, dir string) (string, error) {
	b, err := findBackup(dir)
	if err != nil {
		return "", err
	}
	if b.Kind != "saves" {
		return "", errors.New("Das ist keine Sicherung von Spielständen.")
	}
	l, total, err := scan(b.Dir)
	if err != nil {
		return "", err
	}
	if len(l) != b.Count || total != b.Bytes {
		return "", errors.New("Diese Sicherung wurde verändert und ist nicht mehr vollständig.")
	}
	job.Lock()
	job.Total = total
	job.Unlock()
	groups, order := map[string][]srcFile{}, []string{} // saves/<Spiel>/<Kopie>
	for _, f := range l {
		p := strings.SplitN(filepath.ToSlash(f.rel), "/", 4)
		if f.dir || len(p) < 4 {
			continue
		}
		k := strings.Join(p[:3], "/")
		if groups[k] == nil {
			order = append(order, k)
		}
		groups[k] = append(groups[k], f)
	}
	sent := 0
	for _, k := range order {
		same := func(at string) (there, equal bool, err error) {
			have, err := walkStore(ctx, s, path.Join(checkpointDir, at), "", 0)
			if err != nil || len(have) == 0 {
				return false, false, err
			}
			sizes := map[string]int64{}
			for _, h := range have {
				sizes[h.rel] = h.size
			}
			if len(have) != len(groups[k]) {
				return true, false, nil
			}
			for _, f := range groups[k] {
				rel := strings.TrimPrefix(filepath.ToSlash(f.rel), k+"/")
				if n, ok := sizes[rel]; !ok || n != f.size {
					return true, false, nil
				}
				x, err := s.read(ctx, path.Join(checkpointDir, at, rel), maxSave)
				if err != nil {
					return true, false, err
				}
				y, err := os.ReadFile(filepath.Join(b.Dir, f.rel))
				if err != nil {
					return true, false, err
				}
				if string(x) != string(y) {
					return true, false, nil
				}
			}
			return true, true, nil
		}
		at, there, equal := k, false, false
		for i := 1; ; i++ {
			if there, equal, err = same(at); err != nil {
				return "", err
			}
			if !there || equal {
				break
			}
			if at = k + " PC"; i > 1 {
				at = fmt.Sprintf("%s PC %d", k, i)
			}
		}
		for _, f := range groups[k] {
			if ctx.Err() != nil {
				return "", errStopped
			}
			raw, err := os.ReadFile(filepath.Join(b.Dir, f.rel))
			if err != nil {
				return "", err
			}
			job.Lock()
			job.File = filepath.ToSlash(f.rel)
			job.Unlock()
			if !equal {
				if err := s.write(ctx, path.Join(checkpointDir, at, strings.TrimPrefix(filepath.ToSlash(f.rel), k+"/")), raw); err != nil {
					return "", err
				}
			}
			counter{}.Write(raw)
		}
		if !equal {
			sent++
		}
	}
	if sent == 0 {
		return tr("Alle Spielstände aus dieser Sicherung liegen schon dort."), nil
	}
	return sf("Fertig. Zurückgelegte Kopien: %d. Öffne auf der Konsole Checkpoint, wähle das Spiel und stelle die Kopie dort wieder her.", sent), nil
}
