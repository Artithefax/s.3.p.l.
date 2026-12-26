// S.3.P.L. - Super 3DS Programming Launcher: zeigt die eingebettete Webseite in einem eigenen Fenster
// und stellt ihr lokale Funktionen bereit (SD-Karte erkennen, lesen, befüllen).
package main

import (
	"archive/zip"
	"bytes"
	"context"
	"crypto/rand"
	"crypto/sha256"
	"embed"
	"encoding/hex"
	"encoding/json"
	"errors"
	"io"
	"io/fs"
	"net"
	"net/http"
	"os"
	"path"
	"path/filepath"
	"regexp"
	"strings"
	"sync"
	"time"
)

//go:embed web
var webFS embed.FS

//go:embed payload
var payFS embed.FS

type drive struct {
	Letter  string `json:"letter"`
	Label   string `json:"label"`
	FS      string `json:"fs"`
	Total   uint64 `json:"total"`
	Free    uint64 `json:"free"`
	Is3DS   bool   `json:"is3ds"`
	rootDir string
}

// fmtCard ist eine Karte, die zum Formatieren angeboten (OK) oder abgelehnt wird (Why).
type fmtCard struct {
	Letter string   `json:"letter"`
	Label  string   `json:"label"`
	FS     string   `json:"fs"`
	Model  string   `json:"model"`
	Total  uint64   `json:"total"`
	Files  []string `json:"files"`
	Count  int      `json:"count"`
	Is3DS  bool     `json:"is3ds"`
	OK     bool     `json:"ok"`
	Why    string   `json:"why"`
	Clean  bool     `json:"clean"` // falsch eingeteilt, wird beim Formatieren ganz neu eingeteilt
	Also   []string `json:"also"`  // weitere Laufwerksbuchstaben auf derselben Karte
	Sig    string   `json:"sig"`

	Mark          bool `json:"mark"` // in der Partitionstabelle als FAT32 eingetragen
	start, length uint64
	disk          uint32
}
type entry struct {
	P string `json:"p"`
	S int64  `json:"s"`
}
type item struct {
	name string // Ziel auf der SD-Karte, mit /
	data []byte
}

var copyLock sync.Mutex

// Dateien, die nicht im Programm stecken, mit ihrer Prüfsumme. Sie kommen aus dem Ordner „daten“
// neben dem Programm, sonst beim ersten Gebrauch direkt aus dem Internet (origin).
var extern = map[string]string{
	"finalize.romfs":                   "d1b76e58eba5b12d7c609e1f05edd5b245d5d74c86580d69d0f5ebc02529e404",
	"x_finalize_helper.firm":           "1665e5e34a9a4214eded601647709509d2fca408db27902512a9163e087505a3",
	"python.zip":                       "f7ad78c1907ab4528cc5838e9d4f6bad841d3d2860d05eab3f060f48e9a27da0",
	"soundhax-chn-o3ds-post5.0.m4a":    "e3b52527650c9bf6de51c67952e2ea056028b5f313ad96c75516edeff77eaaed",
	"soundhax-chn-o3ds-v3.xand4.x.m4a": "5e5cb55348721b49f8492c4fa13750a25aeb9db7fb8082a6c97d358352a462ee",
	"soundhax-eur-n3ds.m4a":            "7f02fffda93069c7a57e17a0b862009605549260a6c243ac106264b01be28726",
	"soundhax-eur-o3ds-post5.0.m4a":    "136ea30909845fcec00e26a174b26d9c5f46ebf093b53d146400d0ee66393a9c",
	"soundhax-eur-o3ds-pre2.1.m4a":     "6cb279b1e522c8875a014acdbc20d2f5505abae41edd628c0d0907b3aac842f9",
	"soundhax-eur-o3ds-v2.1and2.2.m4a": "b158a7621342158c54892454f73d73df2fbf07710ad6c6bd0893703bada736c1",
	"soundhax-eur-o3ds-v3.xand4.x.m4a": "6d86bddcf0d92ad88fb8eef3a96ce2fdd17be51ebbd4bd65659c1cfabe4dc262",
	"soundhax-jpn-n3ds.m4a":            "fc03759aa0ebfded6138fb94310016c557b5e27a8ef5a4a9d8e42c39ee28aaea",
	"soundhax-jpn-o3ds-post5.0.m4a":    "13b814e99ebc0215d8080f408dad164787d3fd9e6ad0ad9f074f15c5d2f24718",
	"soundhax-jpn-o3ds-pre2.1.m4a":     "734cfd578a57b5041afa52df77f52199cb18d61dcd7caaf607fb175d31c15401",
	"soundhax-jpn-o3ds-v2.1and2.2.m4a": "1e53661ce224f6dd6fa1282b9751628cc72f9cb3ee0f8a9ec8fd57be259db9e2",
	"soundhax-jpn-o3ds-v3.xand4.x.m4a": "7df2be02ad732690698dc88310f49922e655e12d3021fe5a6294872783d10122",
	"soundhax-kor-n3ds.m4a":            "471cce75a9bc44f149f44545cd9f3b41f0f46465e5174fffa8c41026ccc3f118",
	"soundhax-kor-o3ds-post5.0.m4a":    "f944e33ad0004c1050a100f714ac78db357af2ae6d0df21d0038082c8c94799e",
	"soundhax-kor-o3ds-v3.xand4.x.m4a": "4950d64c57a35da909d2438ce2a4f8b3e31ef5a07bf8c2905d9e51e9f336d64f",
	"soundhax-twn-o3ds-post5.0.m4a":    "374ad7bf3f4f2bf2c1e625a3d4ef919a8e462fee054a77a29457274f29547e0b",
	"soundhax-twn-o3ds-v3.xand4.x.m4a": "d5e01148c74aed324bda8111134bbba9924ee3363b31e8b923000dab63bdded2",
	"soundhax-usa-n3ds.m4a":            "e3f284d34f24524c60f34553d77ef33722a3c1e3fdd217638129e531121c398d",
	"soundhax-usa-o3ds-post5.0.m4a":    "7dbe9dc6093dd012db1021594fb5736aaf54da5ee464fee3175c525598df07c1",
	"soundhax-usa-o3ds-pre2.1.m4a":     "465dc677c3a7de9eea8da593ca95f52fcd571a0e0eaa6071c9c6378143c215bc",
	"soundhax-usa-o3ds-v2.1and2.2.m4a": "4ae78acb3bb17f82b90a7b1ffa40069f2b87022f885513e2e37462b4d3500425",
	"soundhax-usa-o3ds-v3.xand4.x.m4a": "23fe27755c99c39deeea40605160349103d5134d2d7efce423644cda791a1c4a",
}

// Soundhax und finalize haben keine Lizenz, die das Weitergeben erlaubt. Deshalb lädt sie jeder beim Original.
const soundhaxCommit = "653cbccb96a3990f2a6cec03511d45db0ce814d3"

var rawBase = "https://raw.githubusercontent.com/"

func origin(name string) string {
	switch {
	case strings.HasPrefix(name, "soundhax-"):
		return rawBase + "nedwill/soundhax/" + soundhaxCommit + "/" + name
	case name == "python.zip":
		return selfBase() + name
	}
	return githubBase + "hacks-guide/finalize/releases/download/" + finalizeBuilt + "/" + name
}

func payload(name string) ([]byte, error) {
	if b := updated(name); b != nil {
		return b, nil
	}
	want, ok := extern[name]
	if !ok {
		return payFS.ReadFile("payload/" + name)
	}
	exe, err := os.Executable()
	if err != nil {
		return nil, err
	}
	kept := filepath.Join(dataDir(), "downloads", name)
	for _, p := range []string{filepath.Join(filepath.Dir(exe), "daten", name), kept} {
		if b, err := os.ReadFile(p); err == nil && hashOf(b) == want {
			return b, nil
		}
	}
	b, err := fetch(origin(name))
	if err != nil {
		return nil, errf("Die Datei „%s“ ließ sich nicht herunterladen. Bist du online?", name)
	}
	if hashOf(b) != want {
		return nil, errf("Die heruntergeladene Datei „%s“ sieht anders aus als erwartet. Es wurde nichts kopiert.", name)
	}
	os.MkdirAll(filepath.Dir(kept), 0o755)
	os.WriteFile(kept, b, 0o644) // klappt das nicht, wird beim nächsten Mal neu geladen
	return b, nil
}

// unzip liest ein ZIP; pick ordnet jeder Datei ihr Ziel zu ("" = überspringen).
func unzip(b []byte, pick func(string) string) ([]item, error) {
	z, err := zip.NewReader(bytes.NewReader(b), int64(len(b)))
	if err != nil {
		return nil, err
	}
	var out []item
	for _, f := range z.File {
		if f.FileInfo().IsDir() {
			continue
		}
		to := pick(f.Name)
		if to == "" {
			continue
		}
		if !filepath.IsLocal(filepath.FromSlash(to)) {
			return nil, errf("unzulässiger Pfad im Archiv: %s", to)
		}
		r, err := f.Open()
		if err != nil {
			return nil, err
		}
		d, err := io.ReadAll(io.LimitReader(r, 64<<20))
		r.Close()
		if err != nil {
			return nil, err
		}
		out = append(out, item{to, d})
	}
	return out, nil
}
func all(n string) string { return n }
func only(src, dst string) func(string) string {
	return func(n string) string {
		if n == src {
			return dst
		}
		return ""
	}
}

var reSoundhax = regexp.MustCompile(`^soundhax-[a-z0-9.\-]+\.m4a$`)
var reSkater = regexp.MustCompile(`^Super-skaterhax-(eur|usa|jpn|kor)-(all|pre17|v11\.17)\.zip$`)

const skaterBase = "https://hacksguidewiki.sfo3.digitaloceanspaces.com/hacksguidewiki/"

// items stellt die Dateien für einen Schritt zusammen, so wie es die Anleitung vorgibt.
func items(set, extra string) ([]item, error) {
	var out []item
	var err error
	zipAdd := func(name string, pick func(string) string) {
		if err != nil {
			return
		}
		var b []byte
		if b, err = payload(name); err == nil {
			var it []item
			it, err = unzip(b, pick)
			out = append(out, it...)
		}
	}
	raw := func(name, to string) {
		if err != nil {
			return
		}
		var b []byte
		if b, err = payload(name); err == nil {
			out = append(out, item{to, b})
		}
	}
	b9 := func() { zipAdd("b9s.zip", func(n string) string { return "boot9strap/" + path.Base(n) }) }
	base := func() {
		zipAdd("luma.zip", all)
		b9()
		zipAdd("sb9.zip", only("SafeB9SInstaller.bin", "SafeB9SInstaller.bin"))
	}
	switch set {
	case "soundhax":
		if _, ok := extern[extra]; !ok || !reSoundhax.MatchString(extra) {
			return nil, errors.New("Für diese Konsole ist keine Soundhax-Datei dabei. Lade sie bitte von soundhax.com.")
		}
		base()
		raw("otherapp.bin", "otherapp.bin")
		raw(extra, extra)
	case "ssloth":
		base()
		raw("otherapp.bin", "arm11code.bin")
	case "safecerthax":
		base()
	case "mset9":
		zipAdd("mset9.zip", all)
	case "restore":
		zipAdd("luma.zip", all)
	case "update":
		b9()
		zipAdd("sb9.zip", only("SafeB9SInstaller.firm", "boot.firm"))
	case "combo": // Rosalina-Menü mit X + Y, falls eine Taste kaputt ist
		raw("config.ini", "luma/config.ini")
	case "finalize":
		raw("finalize.romfs", "finalize.romfs")
		raw("x_finalize_helper.firm", "luma/payloads/x_finalize_helper.firm")
	case "skater":
		if !reSkater.MatchString(extra) {
			return nil, errors.New("Zu dieser Konsole gibt es keine super-skaterhax-Datei.")
		}
		var b []byte
		if b, err = payload("skater/" + extra); err != nil {
			b, err = download(skaterBase + extra)
		}
		if err != nil {
			return nil, errf("super-skaterhax konnte nicht geladen werden. Bist du online? (%v)", err)
		}
		if out, err = unzip(b, all); err == nil {
			out, err = checkSkater(out)
		}
	default:
		err = errors.New("unbekannter Schritt")
	}
	if err == nil && len(out) == 0 {
		err = errors.New("keine Dateien gefunden")
	}
	return out, err
}

// checkSkater entfernt einen eventuellen Oberordner und prüft, ob alles Nötige drin ist.
func checkSkater(in []item) ([]item, error) {
	prefix, found := "", false
	for _, i := range in {
		if path.Base(i.name) == "arm11code.bin" && (!found || len(i.name) < len(prefix)+13) {
			prefix, found = strings.TrimSuffix(i.name, "arm11code.bin"), true
		}
	}
	if !found {
		return nil, errors.New("Die geladene super-skaterhax-Datei hat einen unerwarteten Inhalt. Lade sie bitte selbst herunter.")
	}
	var out []item
	for _, i := range in {
		if n, ok := strings.CutPrefix(i.name, prefix); ok {
			out = append(out, item{n, i.data})
		}
	}
	return out, nil
}

func download(url string) ([]byte, error) {
	c := http.Client{Timeout: 90 * time.Second}
	r, err := c.Get(url)
	if err != nil {
		return nil, err
	}
	defer r.Body.Close()
	if r.StatusCode != 200 {
		return nil, errf("Server antwortet mit %d", r.StatusCode)
	}
	return io.ReadAll(io.LimitReader(r.Body, 64<<20))
}

// writeItems schreibt alle Dateien und liest sie zur Kontrolle zurück. Gelöscht wird nichts.
func writeItems(root string, its []item) error {
	for _, i := range its {
		dst := filepath.Join(root, filepath.FromSlash(i.name))
		if err := os.MkdirAll(filepath.Dir(dst), 0o755); err != nil {
			return err
		}
		tmp := dst + ".neu"
		f, err := os.Create(tmp)
		if err != nil {
			return err
		}
		_, err = f.Write(i.data)
		if e := f.Sync(); err == nil {
			err = e
		}
		if e := f.Close(); err == nil {
			err = e
		}
		if err == nil {
			var back string
			if back, err = hashCard(context.Background(), tmp, int64(len(i.data))); err == nil && back != hashOf(i.data) {
				err = errf("%s kam beschädigt auf der Karte an. Prüfe die SD-Karte.", i.name)
			}
		}
		if err == nil {
			err = os.Rename(tmp, dst)
		}
		if err != nil {
			os.Remove(tmp)
			return err
		}
	}
	return nil
}

// list liefert die Dateien der Karte. Im Ordner "Nintendo 3DS" reichen die obersten Ebenen.
func list(root string) ([]entry, error) {
	out := []entry{}
	if _, err := os.ReadDir(root); err != nil {
		return nil, err
	}
	err := filepath.WalkDir(root, func(p string, d fs.DirEntry, err error) error {
		if err != nil {
			if d != nil && d.IsDir() {
				return fs.SkipDir
			}
			return nil
		}
		rel, _ := filepath.Rel(root, p)
		rel = filepath.ToSlash(rel)
		if rel == "." {
			return nil
		}
		depth := strings.Count(rel, "/")
		if d.IsDir() {
			if strings.EqualFold(rel, "System Volume Information") {
				return fs.SkipDir
			}
			if strings.HasPrefix(strings.ToLower(rel), "nintendo 3ds") {
				out = append(out, entry{rel + "/.", 0})
				if depth >= 2 {
					return fs.SkipDir
				}
			}
			if depth >= 5 {
				return fs.SkipDir
			}
			return nil
		}
		if i, err := d.Info(); err == nil {
			out = append(out, entry{rel, i.Size()})
		}
		if len(out) > 60000 {
			return fs.SkipAll
		}
		return nil
	})
	return out, err
}

func dataDir() string {
	d, err := os.UserCacheDir() // %LOCALAPPDATA%
	if err != nil {
		d = os.TempDir()
	}
	return dataIn(d)
}

// dataIn übernimmt beim ersten Start den Datenordner aus der Zeit, als das Programm noch 3DS-Modding-Assistent hieß.
func dataIn(base string) string {
	d, old := filepath.Join(base, "S3PL"), filepath.Join(base, "3DS-Modding-Assistent")
	if !exists(d) && exists(old) && os.Rename(old, d) != nil {
		return old // die alte Fassung läuft wohl noch
	}
	os.MkdirAll(d, 0o755)
	return d
}

// python entpackt das mitgelieferte Python einmalig und liefert den Pfad zu python.exe.
func python() (string, error) {
	b, err := payload("python.zip")
	if err != nil {
		return "", err
	}
	sum := sha256.Sum256(b)
	dir := filepath.Join(dataDir(), "python-"+hex.EncodeToString(sum[:4]))
	exe := filepath.Join(dir, "python.exe")
	if _, err := os.Stat(filepath.Join(dir, "fertig")); err == nil {
		return exe, nil
	}
	its, err := unzip(b, all)
	if err != nil {
		return "", err
	}
	for _, i := range its {
		p := filepath.Join(dir, filepath.FromSlash(i.name))
		if err := os.MkdirAll(filepath.Dir(p), 0o755); err != nil {
			return "", err
		}
		if err := os.WriteFile(p, i.data, 0o755); err != nil {
			return "", err
		}
	}
	return exe, os.WriteFile(filepath.Join(dir, "fertig"), nil, 0o644)
}

func findDrive(letter string) (drive, error) {
	for _, d := range drives() {
		if d.Letter == letter {
			return d, nil
		}
	}
	return drive{}, errors.New("Diese SD-Karte ist nicht mehr da. Stecke sie neu ein und klicke auf Aktualisieren.")
}

func serve() (string, error) {
	kb := make([]byte, 16)
	if _, err := rand.Read(kb); err != nil {
		return "", err
	}
	key := hex.EncodeToString(kb)
	ln, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		return "", err
	}
	host := ln.Addr().String()
	web, _ := fs.Sub(webFS, "web")
	stateFile := filepath.Join(dataDir(), "stand.json")
	static := http.FileServerFS(web)
	mux := http.NewServeMux()
	mux.HandleFunc("GET /{$}", func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Query().Get("k") != key {
			http.Error(w, "Bitte das Programm neu starten.", 403)
			return
		}
		name := "index.html"
		if langEN.Load() {
			name = "index.en.html"
		}
		page, _ := fs.ReadFile(web, name)
		var state any
		if b, err := os.ReadFile(stateFile); err == nil {
			json.Unmarshal(b, &state)
		}
		boot, _ := json.Marshal(map[string]any{"key": key, "state": state, "own": ownCard(), "lang": langCode(), "version": appVersion})
		w.Header().Set("Content-Type", "text/html; charset=utf-8")
		w.Header().Set("Cache-Control", "no-store")
		w.Header().Set("Referrer-Policy", "no-referrer")
		w.Write(bytes.Replace(page, []byte(`<script src="data.`), []byte("<script>window.NATIVE="+string(boot)+`</script><script src="data.`), 1))
	})
	mux.Handle("GET /", static)
	api := func(pat string, f func(r *http.Request) (any, error)) {
		mux.HandleFunc(pat, func(w http.ResponseWriter, r *http.Request) {
			if r.Header.Get("X-Key") != key {
				http.Error(w, "403", 403)
				return
			}
			v, err := f(r)
			w.Header().Set("Content-Type", "application/json; charset=utf-8")
			w.Header().Set("Cache-Control", "no-store")
			if err != nil {
				w.WriteHeader(400)
				m := map[string]string{"error": tr(err.Error())}
				var c codeErr
				if errors.As(err, &c) {
					m["code"] = c.code
				}
				v = m
			}
			if s, ok := v.(string); ok {
				v = tr(s)
			}
			json.NewEncoder(w).Encode(v)
		})
	}
	api("GET /api/drives", func(r *http.Request) (any, error) { return drives(), nil })
	api("GET /api/list", func(r *http.Request) (any, error) {
		d, err := findDrive(r.URL.Query().Get("d"))
		if err != nil {
			return nil, err
		}
		return list(d.rootDir)
	})
	api("GET /api/b9s", func(r *http.Request) (any, error) {
		d, err := findDrive(r.URL.Query().Get("d"))
		if err != nil {
			return nil, err
		}
		firm, err := os.ReadFile(filepath.Join(d.rootDir, "boot9strap", "boot9strap.firm"))
		if err != nil {
			return nil, err
		}
		sha, err := os.ReadFile(filepath.Join(d.rootDir, "boot9strap", "boot9strap.firm.sha"))
		if err != nil {
			return nil, err
		}
		s := sha256.Sum256(firm)
		return bytes.Equal(s[:], sha), nil
	})
	api("POST /api/state", func(r *http.Request) (any, error) {
		b, err := io.ReadAll(io.LimitReader(r.Body, 1<<20))
		if err != nil || !json.Valid(b) {
			return nil, errors.New("ungültiger Stand")
		}
		tmp := stateFile + ".neu"
		if err := os.WriteFile(tmp, b, 0o644); err != nil {
			return nil, err
		}
		return true, os.Rename(tmp, stateFile)
	})
	api("POST /api/copy", func(r *http.Request) (any, error) {
		var q struct {
			D, Set, Extra string
			Force         bool
		}
		if err := json.NewDecoder(r.Body).Decode(&q); err != nil {
			return nil, err
		}
		if !copyLock.TryLock() {
			return nil, errBusy
		}
		defer copyLock.Unlock()
		d, err := findDrive(q.D)
		if err != nil {
			return nil, err
		}
		if !d.Is3DS && !q.Force {
			return nil, errors.New("Auf diesem Laufwerk fehlt der Ordner „Nintendo 3DS“.")
		}
		its, err := items(q.Set, q.Extra)
		if err != nil {
			return nil, err
		}
		var need uint64
		for _, i := range its {
			need += uint64(len(i.data)) + 65536
		}
		if d.Free < need {
			return nil, errors.New("Auf der SD-Karte ist zu wenig Platz.")
		}
		if err := writeItems(d.rootDir, its); err != nil {
			return nil, errf("Kopieren abgebrochen: %v", err)
		}
		return len(its), nil
	})
	api("GET /api/fmt", func(r *http.Request) (any, error) { return fmtCards(), nil })
	api("POST /api/fmt", func(r *http.Request) (any, error) {
		var q struct{ D, Sig, Typed string }
		if err := json.NewDecoder(r.Body).Decode(&q); err != nil {
			return nil, err
		}
		if q.D == "" || !strings.EqualFold(strings.TrimSuffix(strings.TrimSpace(q.Typed), ":"), q.D) {
			return nil, errors.New("Der eingetippte Buchstabe passt nicht zur ausgewählten Karte.")
		}
		if !copyLock.TryLock() {
			return nil, errBusy
		}
		defer copyLock.Unlock()
		defer awake()()
		for _, c := range fmtCards() {
			if c.Letter == q.D && c.Sig == q.Sig {
				if !c.OK {
					return nil, errors.New(c.Why)
				}
				return true, formatCard(c.Letter, c.Sig, c.Is3DS)
			}
		}
		return nil, errors.New("Die Karte hat sich geändert. Es wurde nichts gelöscht. Klicke auf Aktualisieren.")
	})
	api("POST /api/mset9", func(r *http.Request) (any, error) {
		var q struct {
			D, Act string
			Num    int
		}
		if err := json.NewDecoder(r.Body).Decode(&q); err != nil {
			return nil, err
		}
		if !copyLock.TryLock() {
			return nil, errBusy
		}
		defer copyLock.Unlock()
		d, err := findDrive(q.D)
		if err != nil {
			return nil, err
		}
		script := filepath.Join(d.rootDir, "mset9.py")
		if _, err := os.Stat(script); err != nil {
			return nil, errors.New("MSET9 liegt noch nicht auf dieser Karte. Geh zurück zum Schritt „MSET9 auf die SD-Karte“.")
		}
		py, err := python()
		if err != nil {
			return nil, errf("Python konnte nicht entpackt werden: %v", err)
		}
		return runMSET9(py, script, q.Num, q.Act)
	})
	api("GET /api/apps", func(r *http.Request) (any, error) {
		root := ""
		if d, err := findDrive(r.URL.Query().Get("d")); err == nil {
			root = d.rootDir
		}
		return listApps(root), nil
	})
	type cardReq struct {
		D    string
		Keys []string
	}
	card := func(pat string, f func(d drive, q cardReq) (any, error)) {
		api(pat, func(r *http.Request) (any, error) {
			var q cardReq
			if err := json.NewDecoder(r.Body).Decode(&q); err != nil {
				return nil, err
			}
			if !copyLock.TryLock() {
				return nil, errBusy
			}
			defer copyLock.Unlock()
			defer awake()()
			d, err := findDrive(q.D)
			if err != nil {
				return nil, err
			}
			return f(d, q)
		})
	}
	card("POST /api/apps", func(d drive, q cardReq) (any, error) { return installApps(d, q.Keys) })
	card("POST /api/care", func(d drive, q cardReq) (any, error) { return readCare(d) })
	card("POST /api/pretendo", func(d drive, q cardReq) (any, error) { return readPretendo(d) })
	card("POST /api/pretendo/set", func(d drive, q cardReq) (any, error) { return setPretendo(d) })
	card("POST /api/rescue", func(d drive, q cardReq) (any, error) {
		if len(q.Keys) == 0 {
			return readRescue(d.rootDir), nil
		}
		m, err := rescue(d.rootDir, q.Keys[0])
		return m, err
	})
	card("POST /api/tidy", func(d drive, q cardReq) (any, error) { return tidy(d.rootDir) })
	api("POST /api/backup", func(r *http.Request) (any, error) {
		var q struct{ Dir, Act, Owner string }
		if err := json.NewDecoder(r.Body).Decode(&q); err != nil {
			return nil, err
		}
		if !copyLock.TryLock() {
			return nil, errBusy
		}
		defer copyLock.Unlock()
		if q.Act == "drop" {
			return true, dropBackup(q.Dir)
		}
		return true, setOwner(q.Dir, q.Owner)
	})
	api("GET /api/self", func(r *http.Request) (any, error) { return selfCheck() })
	api("POST /api/self", func(r *http.Request) (any, error) {
		if !copyLock.TryLock() {
			return nil, errBusy
		}
		defer copyLock.Unlock()
		exe, err := os.Executable()
		if err == nil {
			err = selfUpdate(exe)
		}
		if err == nil {
			err = restart(exe)
		}
		return true, err
	})
	api("POST /api/lang", func(r *http.Request) (any, error) {
		var q struct{ Lang string }
		if err := json.NewDecoder(r.Body).Decode(&q); err != nil {
			return nil, err
		}
		return true, setLang(q.Lang)
	})
	api("GET /api/versions", func(r *http.Request) (any, error) { return current(), nil })
	api("GET /api/updates", func(r *http.Request) (any, error) { return lookup(), nil })
	api("POST /api/update", func(r *http.Request) (any, error) {
		var q struct {
			Key   string
			Reset bool
		}
		if err := json.NewDecoder(r.Body).Decode(&q); err != nil {
			return nil, err
		}
		if !copyLock.TryLock() {
			return nil, errBusy
		}
		defer copyLock.Unlock()
		if q.Reset {
			return true, resetUpdate(q.Key)
		}
		return update(q.Key)
	})
	api("GET /api/ids", func(r *http.Request) (any, error) {
		d, err := findDrive(r.URL.Query().Get("d"))
		if err != nil {
			return nil, err
		}
		return readIDs(d.rootDir)
	})
	api("POST /api/ids", func(r *http.Request) (any, error) {
		var q struct{ D, Act, Keep string }
		if err := json.NewDecoder(r.Body).Decode(&q); err != nil {
			return nil, err
		}
		if !copyLock.TryLock() {
			return nil, errBusy
		}
		defer copyLock.Unlock()
		d, err := findDrive(q.D)
		if err != nil {
			return nil, err
		}
		return fixIDs(d.rootDir, q.Act, q.Keep)
	})
	api("POST /api/locale", func(r *http.Request) (any, error) { return true, openLocale() })
	api("POST /api/report", func(r *http.Request) (any, error) {
		var q struct{ Text string }
		if err := json.NewDecoder(io.LimitReader(r.Body, 1<<20)).Decode(&q); err != nil {
			return nil, err
		}
		p, err := writeReport(q.Text)
		if err == nil {
			reveal(p)
		}
		return p, err
	})
	api("GET /api/dests", func(r *http.Request) (any, error) { return dests(), nil })
	api("GET /api/backups", func(r *http.Request) (any, error) { return backups(), nil })
	api("GET /api/job", func(r *http.Request) (any, error) {
		job.Lock()
		defer job.Unlock()
		return job.jobState, nil
	})
	api("POST /api/job", func(r *http.Request) (any, error) {
		var q struct{ Kind, D, Dir, Owner string }
		if err := json.NewDecoder(r.Body).Decode(&q); err != nil {
			return nil, err
		}
		return true, startJob(q.Kind, q.D, q.Dir, q.Owner)
	})
	api("POST /api/stop", func(r *http.Request) (any, error) {
		job.Lock()
		defer job.Unlock()
		if job.Run {
			job.stop()
		}
		return true, nil
	})
	api("POST /api/eject", func(r *http.Request) (any, error) {
		var q struct{ D string }
		if err := json.NewDecoder(r.Body).Decode(&q); err != nil {
			return nil, err
		}
		if !copyLock.TryLock() {
			return nil, errBusy
		}
		defer copyLock.Unlock()
		d, err := findDrive(q.D)
		if err != nil {
			return nil, err
		}
		return true, eject(d.Letter)
	})
	api("POST /api/show", func(r *http.Request) (any, error) {
		var q struct{ Dir string }
		if err := json.NewDecoder(r.Body).Decode(&q); err != nil {
			return nil, err
		}
		for _, b := range backups() { // nur eigene Sicherungen
			if b.Dir == q.Dir {
				return true, openURL(b.Dir)
			}
		}
		return nil, errors.New("Diese Sicherung ist nicht mehr da.")
	})
	api("POST /api/open", func(r *http.Request) (any, error) {
		var q struct{ URL string }
		if err := json.NewDecoder(r.Body).Decode(&q); err != nil {
			return nil, err
		}
		if !strings.HasPrefix(q.URL, "https://") && !strings.HasPrefix(q.URL, "http://soundhax.") {
			return nil, errors.New("Link nicht erlaubt")
		}
		return true, openURL(q.URL)
	})
	ftpAPI(api)
	storeAPI(api)
	h := http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Host != host { // schützt vor DNS-Rebinding
			http.Error(w, "403", 403)
			return
		}
		mux.ServeHTTP(w, r)
	})
	go http.Serve(ln, h)
	return "http://" + host + "/?k=" + key, nil
}
