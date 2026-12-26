package main

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"io/fs"
	"os"
	"path/filepath"
	"regexp"
	"sort"
	"strings"
	"sync"
	"time"
)

// Sicherungen: ganze SD-Karte auf den Computer, zurück auf eine leere Karte, und die
// Konsolen-Sicherung aus gm9/backups. Jede kopierte Datei wird zur Kontrolle zurückgelesen.

// backupInfo liegt als .json neben dem Ordner und entsteht erst, wenn alles vollständig ist.
type backupInfo struct {
	Name  string    `json:"name"`
	Kind  string    `json:"kind"` // "sd" oder "konsole"
	Dir   string    `json:"dir"`
	Time  time.Time `json:"time"`
	Count int       `json:"count"`
	Bytes int64     `json:"bytes"`
	Owner string    `json:"owner"` // Konsole im Assistenten, leer bei alten Sicherungen
	Sums  bool      `json:"sums"`  // Prüfsummen liegen als .sha256 daneben
	Print string    `json:"print"` // Fingerabdruck der Karte zum Zeitpunkt der Sicherung
}

type dest struct {
	Dir   string `json:"dir"`
	Drive string `json:"drive"`
	Free  uint64 `json:"free"`
}

type jobState struct {
	Run   bool   `json:"run"`
	Kind  string `json:"kind"`
	Done  int64  `json:"done"`
	Total int64  `json:"total"`
	File  string `json:"file"`
	Err   string `json:"err"`
	Msg   string `json:"msg"`
	Dir   string `json:"dir"`
}

var job struct {
	sync.Mutex
	jobState
	stop context.CancelFunc
}

var errStopped = errors.New("Abgebrochen. Auf der SD-Karte wurde nichts gelöscht.")

const maxFAT = 1<<32 - 1

type srcFile struct {
	rel  string
	size int64
	mod  time.Time
	dir  bool
}

func human(n int64) string {
	if n < 1e9 {
		return fmt.Sprintf("%d MB", max(1, n/1e6))
	}
	s := fmt.Sprintf("%.1f GB", float64(n)/1e9)
	if langEN.Load() {
		return s
	}
	return strings.Replace(s, ".", ",", 1)
}

func skipTop(rel string) bool {
	return strings.EqualFold(rel, "System Volume Information") || strings.EqualFold(rel, "$RECYCLE.BIN")
}

// scan listet alles unter root. Unlesbares ist ein Fehler, sonst wäre die Sicherung unbemerkt lückenhaft.
func scan(root string) (out []srcFile, bytes int64, err error) {
	err = filepath.WalkDir(root, func(p string, d fs.DirEntry, err error) error {
		rel, _ := filepath.Rel(root, p)
		if skipTop(rel) {
			if d != nil && d.IsDir() {
				return fs.SkipDir
			}
			return nil
		}
		if err != nil {
			return errf("„%s“ ist nicht lesbar: %v", rel, err)
		}
		if rel == "." {
			return nil
		}
		if d.IsDir() {
			out = append(out, srcFile{rel: rel, dir: true})
			return nil
		}
		if !d.Type().IsRegular() {
			return nil
		}
		i, err := d.Info()
		if err != nil {
			return err
		}
		out = append(out, srcFile{rel: rel, size: i.Size(), mod: i.ModTime()})
		bytes += i.Size()
		return nil
	})
	return
}

func fingerprint(l []srcFile) string {
	h := sha256.New()
	for _, f := range l { // WalkDir liefert sortiert
		fmt.Fprintf(h, "%q %d %d %v\n", f.rel, f.size, f.mod.Unix(), f.dir)
	}
	return hex.EncodeToString(h.Sum(nil))
}

func hashFile(ctx context.Context, p string) (string, error) {
	f, err := os.Open(p)
	if err != nil {
		return "", err
	}
	defer f.Close()
	h := sha256.New()
	if _, err := io.Copy(h, ctxReader{ctx, f}); err != nil {
		return "", err
	}
	return hex.EncodeToString(h.Sum(nil)), nil
}

type ctxReader struct {
	ctx context.Context
	r   io.Reader
}

func (c ctxReader) Read(b []byte) (int, error) {
	if c.ctx.Err() != nil {
		return 0, errStopped
	}
	return c.r.Read(b)
}

type counter struct{}

func (counter) Write(b []byte) (int, error) {
	job.Lock()
	job.Done += int64(len(b))
	job.Unlock()
	return len(b), nil
}

// hashCard liest eine frisch geschriebene Datei am Zwischenspeicher von Windows vorbei. Sonst käme die
// Prüfung aus dem Arbeitsspeicher, und ein Fehler auf der Karte fiele nicht auf.
func hashCard(ctx context.Context, p string, size int64) (string, error) {
	f, err := openDirect(p)
	if err != nil {
		return hashFile(ctx, p) // manche Laufwerke erlauben das nicht, etwa im Netzwerk
	}
	defer f.Close()
	h, buf := sha256.New(), bufs.Get().([]byte)
	defer bufs.Put(buf)
	for at := int64(0); at < size; {
		if ctx.Err() != nil {
			return "", errStopped
		}
		// Ungepuffert muss die Länge immer ein ganzer Block sein. Am Dateiende kommt weniger zurück.
		n, err := f.ReadAt(buf, at)
		h.Write(buf[:n])
		if at += int64(n); at >= size {
			break
		}
		if err != nil || n < len(buf) {
			return "", errors.New("ließ sich nicht vollständig zurücklesen")
		}
	}
	return hex.EncodeToString(h.Sum(nil)), nil
}

var bufs = sync.Pool{New: func() any { return aligned(1 << 20) }}

// Bis zu dieser Größe werden Dateien nebeneinander kopiert. Bei kleinen Dateien kostet sonst
// das Öffnen und Schließen mehr Zeit als das Kopieren.
const smallFile = 4 << 20

// copyTree kopiert files von src nach dst und vergleicht jede Datei danach mit dem Original.
// par sagt, wie viele kleine Dateien gleichzeitig laufen dürfen. Auf SD-Karten wird nacheinander geschrieben.
func copyTree(ctx context.Context, src, dst string, files []srcFile, par int, note func(rel, sum string)) error {
	ctx, stop := context.WithCancel(ctx)
	defer stop()
	sums := make([]string, len(files))
	var wg sync.WaitGroup
	var once sync.Once
	var first error
	fail := func(err error) { once.Do(func() { first = err; stop() }) }
	slots := make(chan struct{}, par)
	one := func(i int) {
		f := files[i]
		job.Lock()
		job.File = filepath.ToSlash(f.rel)
		job.Unlock()
		sum, err := copyOne(ctx, filepath.Join(src, f.rel), filepath.Join(dst, f.rel), f, par == 1)
		if errors.Is(err, errStopped) {
			fail(errStopped)
		} else if err != nil {
			fail(errf("„%s“: %v", f.rel, err))
		}
		sums[i] = sum
	}
	for i, f := range files {
		if ctx.Err() != nil {
			fail(errStopped)
			break
		}
		if f.dir {
			if err := os.MkdirAll(filepath.Join(dst, f.rel), 0o755); err != nil {
				fail(err)
				break
			}
			continue
		}
		if par == 1 || f.size > smallFile {
			one(i)
			continue
		}
		slots <- struct{}{}
		wg.Add(1)
		go func() {
			defer func() { <-slots; wg.Done() }()
			one(i)
		}()
	}
	wg.Wait()
	if first != nil {
		return first
	}
	if note != nil {
		for i, f := range files {
			if !f.dir {
				note(f.rel, sums[i])
			}
		}
	}
	return nil
}

func copyOne(ctx context.Context, from, to string, f srcFile, sync bool) (string, error) {
	if err := os.MkdirAll(filepath.Dir(to), 0o755); err != nil {
		return "", err
	}
	in, err := os.Open(from)
	if err != nil {
		return "", err
	}
	defer in.Close()
	out, err := os.OpenFile(to, os.O_WRONLY|os.O_CREATE|os.O_EXCL, 0o644)
	if err != nil {
		return "", err
	}
	h, buf := sha256.New(), bufs.Get().([]byte)
	defer bufs.Put(buf)
	n, err := io.CopyBuffer(io.MultiWriter(out, h, counter{}), struct{ io.Reader }{ctxReader{ctx, in}}, buf)
	if sync { // sonst holt erst das Zurücklesen die Daten auf den Datenträger
		if e := out.Sync(); err == nil {
			err = e
		}
	}
	if e := out.Close(); err == nil {
		err = e
	}
	if err == nil && n != f.size {
		err = errors.New("hat sich während des Kopierens geändert")
	}
	if err == nil {
		var back string
		if back, err = hashCard(ctx, to, f.size); err == nil && back != hex.EncodeToString(h.Sum(nil)) {
			err = errors.New("kam beschädigt an")
		}
	}
	if err != nil {
		os.Remove(to)
		return "", err
	}
	os.Chtimes(to, f.mod, f.mod)
	return hex.EncodeToString(h.Sum(nil)), nil
}

func backups() []backupInfo {
	out := []backupInfo{}
	for _, d := range dests() {
		l, _ := filepath.Glob(filepath.Join(d.Dir, "*.json"))
		for _, p := range l {
			var b backupInfo
			raw, err := os.ReadFile(p)
			if err != nil || json.Unmarshal(raw, &b) != nil {
				continue
			}
			b.Dir = strings.TrimSuffix(p, ".json") // gilt auch, wenn der Ordner verschoben wurde
			if st, err := os.Stat(b.Dir); err == nil && st.IsDir() {
				out = append(out, b)
			}
		}
	}
	sort.Slice(out, func(i, j int) bool { return out[i].Time.After(out[j].Time) })
	return out
}

// hasBackup sagt, ob genau der jetzige Inhalt der Karte vollständig gesichert ist
// und die Sicherung auf dem Computer noch vollständig da ist.
func hasBackup(root string) bool {
	l, _, err := scan(root)
	if err != nil {
		return false
	}
	fp := fingerprint(l)
	for _, b := range backups() {
		if b.Kind != "sd" || b.Print != fp {
			continue
		}
		if s, n, err := scan(b.Dir); err == nil && len(s) == b.Count && n == b.Bytes {
			return true
		}
	}
	return false
}

// saveTree legt eine neue Sicherung an. Unvollständige Sicherungen werden wieder entfernt.
func saveTree(ctx context.Context, src, base, kind, label, owner string) (backupInfo, []srcFile, error) {
	b := backupInfo{Kind: kind, Time: time.Now(), Owner: owner, Sums: true}
	files, bytes, err := scan(src)
	if err != nil {
		return b, nil, err
	}
	if bytes == 0 {
		return b, nil, errors.New("Hier gibt es nichts zu sichern.")
	}
	b.Name = label + " " + b.Time.Format("2006-01-02 15-04-05")
	b.Dir, b.Count, b.Bytes, b.Print = filepath.Join(base, b.Name), len(files), bytes, fingerprint(files)
	job.Lock()
	job.Total = bytes
	job.Unlock()
	if err := os.MkdirAll(base, 0o755); err != nil {
		return b, nil, err
	}
	if free, err := freeSpace(base); err != nil {
		return b, nil, err
	} else if need := uint64(bytes) + 200<<20; free < need {
		return b, nil, errf("Auf diesem Laufwerk ist zu wenig Platz. Nötig sind %.1f GB, frei sind %.1f GB. Wähle ein anderes Ziel.", float64(need)/1e9, float64(free)/1e9)
	}
	tmp := b.Dir + " (unvollständig)"
	if err := os.Mkdir(tmp, 0o755); err != nil {
		return b, nil, err
	}
	var sums strings.Builder
	err = copyTree(ctx, src, tmp, files, 4, func(rel, sum string) { fmt.Fprintf(&sums, "%s *%s\n", sum, filepath.ToSlash(rel)) })
	if err == nil {
		err = os.WriteFile(b.Dir+".sha256", []byte(sums.String()), 0o644)
	}
	if err == nil {
		err = os.Rename(tmp, b.Dir)
	}
	if err != nil {
		os.RemoveAll(tmp)
		os.Remove(b.Dir + ".sha256")
		return b, nil, err
	}
	raw, _ := json.MarshalIndent(b, "", " ")
	return b, files, os.WriteFile(b.Dir+".json", raw, 0o644)
}

var reSysNAND = regexp.MustCompile(`(?i)sysnand[^/\\]*\.bin(\.sha)?$`)

func runJob(ctx context.Context, kind string, d drive, base, owner string) (msg, dir string, err error) {
	switch kind {
	case "backup":
		b, _, err := saveTree(ctx, d.rootDir, base, "sd", "SD-Karte", owner)
		return sf("Fertig. %s sind gesichert und geprüft.", human(b.Bytes)), b.Dir, err
	case "gm9":
		src := filepath.Join(d.rootDir, "gm9", "backups")
		if st, err := os.Stat(src); err != nil || !st.IsDir() {
			return "", "", errors.New("Auf der Karte gibt es keinen Ordner gm9/backups. Ist das Skript „finalize“ mit „Setup complete!“ durchgelaufen?")
		}
		b, files, err := saveTree(ctx, src, base, "konsole", "Konsole", owner)
		if err != nil {
			return "", "", err
		}
		var freed int64
		for _, f := range files { // jede dieser Dateien liegt geprüft auf dem Computer
			if !f.dir && reSysNAND.MatchString(f.rel) {
				if err := os.Remove(filepath.Join(src, f.rel)); err != nil {
					return "", "", errf("Die Sicherung ist fertig, aber „%s“ ließ sich nicht von der Karte löschen: %v", f.rel, err)
				}
				freed += f.size
			}
		}
		m := tr("Fertig. Die Sicherung deiner Konsole liegt geprüft auf dem Computer.")
		if freed > 0 {
			m += sf(" Auf der Karte sind wieder %s frei.", human(freed))
		}
		return m, b.Dir, nil
	case "verify":
		m, err := verifyBackup(ctx, base)
		return m, "", err
	case "gm9back":
		m, err := returnGM9(ctx, d, base)
		return m, "", err
	case "test":
		m, err := fullTest(ctx, d)
		return m, "", err
	case "restore":
		var from *backupInfo
		for _, b := range backups() {
			if b.Kind == "sd" && b.Dir == base {
				from = &b
				break
			}
		}
		if from == nil {
			return "", "", errors.New("Diese Sicherung ist nicht mehr da.")
		}
		have, _, err := scan(d.rootDir)
		if err != nil {
			return "", "", err
		}
		if len(have) > 0 {
			return "", "", errors.New("Die Zielkarte ist nicht leer. Formatiere sie zuerst, damit sich nichts vermischt.")
		}
		if d.FS != "FAT32" {
			return "", "", errors.New("Die Zielkarte ist noch nicht als FAT32 formatiert.")
		}
		files, bytes, err := scan(from.Dir)
		if err != nil {
			return "", "", err
		}
		if len(files) != from.Count || bytes != from.Bytes {
			return "", "", errors.New("Diese Sicherung wurde verändert und ist nicht mehr vollständig.")
		}
		need := uint64(bytes)
		for _, f := range files {
			need += 64 << 10 // Verschnitt durch die Zuordnungseinheiten
			if f.size > maxFAT {
				return "", "", errf("„%s“ ist größer als 4 GB und passt nicht auf eine FAT32-Karte. Verschiebe die Datei aus der Sicherung an einen anderen Ort.", f.rel)
			}
		}
		if d.Free < need {
			return "", "", errf("Die neue Karte ist zu klein. Nötig sind %.1f GB.", float64(need)/1e9)
		}
		job.Lock()
		job.Total = bytes
		job.Unlock()
		if err := copyTree(ctx, from.Dir, d.rootDir, files, 1, nil); err != nil {
			return "", "", errf("%w Die Karte ist noch nicht vollständig. Formatiere sie und kopiere noch einmal.", err)
		}
		return sf("Fertig. %s sind auf %s: angekommen und geprüft.", human(bytes), d.Letter), "", nil
	}
	return "", "", errors.New("unbekannter Auftrag")
}

var errBusy = errors.New("Es läuft gerade noch etwas anderes. Warte kurz.")

func startJob(kind, letter, base, owner string) error {
	var d drive
	if kind != "verify" { // braucht keine Karte
		var err error
		if d, err = findDrive(letter); err != nil {
			return err
		}
	}
	if kind == "backup" || kind == "gm9" {
		ok := false
		for _, x := range dests() {
			ok = ok || x.Dir == base
		}
		if !ok {
			return errors.New("Dieses Ziel gibt es nicht mehr. Wähle ein anderes.")
		}
	}
	if !copyLock.TryLock() {
		return errBusy
	}
	goJob(kind, copyLock.Unlock, func(ctx context.Context) (string, string, error) { return runJob(ctx, kind, d, base, owner) })
	return nil
}

// busy sagt, ob gerade etwas läuft, das nicht abbrechen sollte.
func busy() bool {
	if !copyLock.TryLock() {
		return true
	}
	copyLock.Unlock()
	if !ftp.TryLock() {
		return true
	}
	ftp.Unlock()
	return false
}

// stopJob bricht ab und wartet kurz, damit halbe Dateien noch weggeräumt werden.
func stopJob() {
	job.Lock()
	if job.Run {
		job.stop()
	}
	job.Unlock()
	for i := 0; i < 50 && busy(); i++ {
		time.Sleep(100 * time.Millisecond)
	}
}

// goJob lässt f im Hintergrund laufen. Fortschritt und Ergebnis stehen in job.
func goJob(kind string, done func(), f func(ctx context.Context) (msg, dir string, err error)) {
	ctx, stop := context.WithCancel(context.Background())
	job.Lock()
	job.jobState = jobState{Run: true, Kind: kind}
	job.stop = stop
	job.Unlock()
	go func() {
		defer done()
		defer awake()()
		m, dir, err := f(ctx)
		stop()
		job.Lock()
		job.Run, job.Msg, job.Dir = false, m, dir
		if err != nil {
			job.Msg, job.Err = "", tr(err.Error())
		}
		job.Unlock()
	}()
}
