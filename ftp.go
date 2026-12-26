package main

import (
	"bufio"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net"
	"net/http"
	"net/netip"
	"net/textproto"
	"os"
	"path"
	"path/filepath"
	"regexp"
	"sort"
	"strconv"
	"strings"
	"sync"
	"time"
)

// Verbindung zur App ftpd auf dem 3DS. Sie lauscht auf Port 5000 und braucht ab Werk keine Anmeldung.
// Es gibt immer nur eine Verbindung und eine Aktion zur gleichen Zeit, mehr verträgt die Konsole schlecht.

const ftpPort = 5000

type ftpEntry struct {
	Name string `json:"name"`
	Dir  bool   `json:"dir"`
	Size int64  `json:"size"`
	Time string `json:"time"` // JJJJMMTThhmmss, leer wenn unbekannt
}

type ftpConn struct {
	addr string
	c    net.Conn
	t    *textproto.Conn
	made map[string]bool // Ordner, die es schon gibt
}

var ftp struct {
	sync.Mutex
	addr string
	conn *ftpConn
}

var (
	errFTPGone = codeErr{"weg", "Die Verbindung zum 3DS ist abgebrochen. Schau, ob ftpd noch offen ist, und verbinde dich neu."}
	errFTPAuth = errors.New("In ftpd ist ein Benutzername oder Passwort eingestellt. Leere beide Felder in den Einstellungen der App und verbinde dich neu.")
	errFTPAddr = errors.New("Das ist keine gültige IP-Adresse. Sie besteht aus vier Zahlen mit Punkten, zum Beispiel 192.168.178.25.")
	errFTPFar  = errors.New("Diese Adresse gehört nicht zu deinem Heimnetz. Tippe die Adresse ab, die ftpd auf dem 3DS anzeigt.")
	errFTPNone = errors.New("Unter dieser Adresse antwortet kein ftpd. Prüfe die Adresse, lass ftpd auf dem 3DS offen und achte darauf, dass Computer und 3DS im selben WLAN sind.")
	errFTPDir  = errors.New("Dieser Ordner lässt sich nicht öffnen.")
	errFTPSys  = errors.New("Das gehört zum System der Konsole und wird hier nicht gelöscht.")
)

// ftpAddr macht aus der abgetippten Adresse Host und Port. Nur Adressen im Heimnetz sind erlaubt.
func ftpAddr(s string) (string, error) {
	s = strings.TrimSuffix(strings.TrimPrefix(strings.ToLower(strings.TrimSpace(s)), "ftp://"), "/")
	s = strings.ReplaceAll(strings.ReplaceAll(s, ",", "."), " ", "")
	host, port, has := strings.Cut(s, ":")
	n := ftpPort
	if has {
		var err error
		if n, err = strconv.Atoi(port); err != nil || n < 1 || n > 65535 {
			return "", errFTPAddr
		}
	}
	a, err := netip.ParseAddr(host)
	if err != nil || !a.Is4() {
		return "", errFTPAddr
	}
	if !a.IsPrivate() && !a.IsLinkLocalUnicast() {
		return "", errFTPFar
	}
	return net.JoinHostPort(a.String(), strconv.Itoa(n)), nil
}

func ftpDial(addr string) (*ftpConn, error) {
	c, err := net.DialTimeout("tcp", addr, 7*time.Second)
	if err != nil {
		return nil, errFTPNone
	}
	f := &ftpConn{addr: addr, c: c, t: textproto.NewConn(c), made: map[string]bool{"/": true}}
	f.wait(15)
	if _, _, err = f.t.ReadResponse(220); err != nil {
		c.Close()
		return nil, errFTPNone
	}
	code, _, err := f.cmd("USER anonymous")
	if err == nil && code == 331 {
		code, _, err = f.cmd("PASS anonymous")
	}
	if err == nil && code != 230 {
		err = errFTPAuth
	}
	if err == nil {
		_, err = f.want(200, "TYPE I")
	}
	if err != nil {
		c.Close()
		return nil, err
	}
	return f, nil
}

func (f *ftpConn) wait(sec int) { f.c.SetDeadline(time.Now().Add(time.Duration(sec) * time.Second)) }

func (f *ftpConn) reply() (int, string, error) {
	code, m, err := f.t.ReadResponse(0)
	if err != nil {
		return 0, "", errFTPGone
	}
	return code, m, nil
}

func (f *ftpConn) cmd(line string) (int, string, error) {
	if strings.ContainsAny(line, "\r\n\x00") {
		return 0, "", errors.New("Dieser Name enthält Zeichen, die auf der SD-Karte nicht erlaubt sind.")
	}
	f.wait(30)
	if err := f.t.PrintfLine("%s", line); err != nil {
		return 0, "", errFTPGone
	}
	return f.reply()
}

type ftpReply struct {
	code int
	text string
}

func (e ftpReply) Error() string { return fmt.Sprintf("ftpd: %d %s", e.code, e.text) }

func (f *ftpConn) want(code int, line string) (string, error) {
	c, m, err := f.cmd(line)
	if err == nil && c != code && c/100 != code { // code 2 heißt: jede Zusage
		err = ftpReply{c, m}
	}
	return m, err
}

// idle verlängert die Frist bei jedem Stück, damit große Dateien so lange dauern dürfen wie nötig.
type idle struct{ net.Conn }

func (i idle) Read(b []byte) (int, error) {
	i.SetReadDeadline(time.Now().Add(30 * time.Second))
	return i.Conn.Read(b)
}

func (i idle) Write(b []byte) (int, error) {
	i.SetWriteDeadline(time.Now().Add(60 * time.Second))
	return i.Conn.Write(b)
}

var rePasv = regexp.MustCompile(`\d+,\d+,\d+,\d+,(\d+),(\d+)`)

// data startet eine Übertragung, use liest oder schreibt sie.
func (f *ftpConn) data(ctx context.Context, line string, use func(c net.Conn) error) error {
	m, err := f.want(227, "PASV")
	if err != nil {
		return err
	}
	p := rePasv.FindStringSubmatch(m)
	if p == nil {
		return errFTPGone
	}
	hi, _ := strconv.Atoi(p[1])
	lo, _ := strconv.Atoi(p[2])
	host, _, _ := net.SplitHostPort(f.addr) // immer dieselbe Konsole, egal was die Antwort nennt
	c, err := net.DialTimeout("tcp", net.JoinHostPort(host, strconv.Itoa(hi<<8|lo)), 10*time.Second)
	if err != nil {
		return errFTPGone
	}
	defer c.Close()
	code, m, err := f.cmd(line)
	if err != nil {
		return err
	}
	if code != 150 && code != 125 {
		return ftpReply{code, m}
	}
	stop := context.AfterFunc(ctx, func() { c.Close() })
	defer stop()
	err = use(idle{c})
	c.Close()
	if ctx.Err() != nil {
		f.drop()
		return errStopped
	}
	f.wait(90) // die Konsole schreibt noch auf die Karte
	code, m, e := f.reply()
	if e != nil {
		return e
	}
	if code >= 300 {
		return ftpReply{code, m}
	}
	if err != nil {
		return errFTPGone
	}
	return nil
}

func (f *ftpConn) drop() { f.c.Close() }

func (f *ftpConn) list(ctx context.Context, dir string) ([]ftpEntry, error) {
	read := func(cmd string, parse func(string) (ftpEntry, bool)) ([]ftpEntry, error) {
		out := []ftpEntry{}
		err := f.data(ctx, cmd+" "+dir, func(c net.Conn) error {
			s := bufio.NewScanner(c)
			for s.Scan() {
				if e, ok := parse(strings.TrimRight(s.Text(), "\r")); ok && ftpName(e.Name) {
					out = append(out, e)
				}
			}
			return s.Err()
		})
		return out, err
	}
	out, err := read("MLSD", parseMLSD)
	var r ftpReply
	if errors.As(err, &r) && r.code >= 500 && r.code < 505 { // sehr alte Fassungen
		out, err = read("LIST", parseLIST)
	}
	sort.Slice(out, func(i, j int) bool {
		if out[i].Dir != out[j].Dir {
			return out[i].Dir
		}
		return strings.ToLower(out[i].Name) < strings.ToLower(out[j].Name)
	})
	if errors.As(err, &r) {
		err = errFTPDir
	}
	return out, err
}

// ftpName lehnt alles ab, was aus dem Zielordner hinausführen könnte.
func ftpName(n string) bool {
	return n != "" && n != "." && n != ".." && !strings.ContainsAny(n, "/\\\x00")
}

func parseMLSD(l string) (e ftpEntry, ok bool) {
	facts, name, found := strings.Cut(l, " ")
	if !found {
		return e, false
	}
	e.Name = name
	for _, f := range strings.Split(facts, ";") {
		k, v, _ := strings.Cut(f, "=")
		switch strings.ToLower(k) {
		case "type":
			switch strings.ToLower(v) {
			case "dir":
				e.Dir = true
			case "cdir", "pdir":
				return e, false
			}
		case "size":
			e.Size, _ = strconv.ParseInt(v, 10, 64)
		case "modify":
			e.Time = v
		}
	}
	if e.Dir {
		e.Size = 0
	}
	return e, true
}

var reLIST = regexp.MustCompile(`^([d-])\S{9}\S*\s+\d+\s+\S+\s+\S+\s+(\d+)\s+\S+\s+\d+\s+[\d:]+ (.+)$`)

func parseLIST(l string) (e ftpEntry, ok bool) {
	m := reLIST.FindStringSubmatch(l)
	if m == nil {
		return e, false
	}
	e.Dir, e.Name = m[1] == "d", m[3]
	if !e.Dir {
		e.Size, _ = strconv.ParseInt(m[2], 10, 64)
	}
	return e, true
}

func (f *ftpConn) size(p string) (int64, bool) {
	m, err := f.want(213, "SIZE "+p)
	if err != nil {
		return 0, false
	}
	n, err := strconv.ParseInt(strings.TrimSpace(m), 10, 64)
	return n, err == nil
}

func (f *ftpConn) mkdirs(dir string) error {
	if f.made[dir] {
		return nil
	}
	if err := f.mkdirs(path.Dir(dir)); err != nil {
		return err
	}
	code, _, err := f.cmd("MKD " + dir) // meldet einen Fehler, wenn es den Ordner schon gibt
	if err == nil && code/100 != 2 {
		if _, err = f.want(2, "CWD "+dir); err != nil && !errors.Is(err, errFTPGone) {
			err = errors.New("Der Ordner lässt sich auf der SD-Karte nicht anlegen.")
		}
	}
	if err == nil {
		f.made[dir] = true
	}
	return err
}

// put schreibt erst unter einem Zwischennamen. Bricht das WLAN ab, bleibt die alte Datei heil.
func (f *ftpConn) put(ctx context.Context, to string, r io.Reader, size int64) error {
	if size > maxFAT {
		return errf("„%s“ ist größer als 4 GB. Das geht auf einer FAT32-Karte nicht.", path.Base(to))
	}
	if err := f.mkdirs(path.Dir(to)); err != nil {
		return err
	}
	tmp := to + ".teil"
	var sent int64
	err := f.data(ctx, "STOR "+tmp, func(c net.Conn) (err error) {
		sent, err = io.CopyBuffer(struct{ io.Writer }{c}, ctxReader{ctx, r}, make([]byte, 64<<10))
		return err
	})
	if errors.Is(err, errFTPGone) || errors.Is(err, errStopped) {
		if n, e := ftpDial(f.addr); e == nil { // Rest wegräumen
			n.cmd("DELE " + tmp)
			n.cmd("QUIT")
			n.drop()
		}
		return err
	}
	if err == nil {
		if n, ok := f.size(tmp); sent != size || ok && n != size {
			err = errors.New("unvollständig")
		}
	}
	if err != nil {
		f.cmd("DELE " + tmp)
		return errf("„%s“ kam nicht vollständig an. Vielleicht ist die SD-Karte voll oder schreibgeschützt.", path.Base(to))
	}
	if _, _, err := f.cmd("DELE " + to); err != nil { // fehlt sie, ist das in Ordnung
		return err
	}
	if _, err := f.want(350, "RNFR "+tmp); err == nil {
		_, err = f.want(2, "RNTO "+to)
		if err == nil {
			return nil
		}
	}
	return errf("„%s“ ließ sich am Ende nicht umbenennen. Die Datei liegt auf der Karte und endet auf .teil.", path.Base(to))
}

type ftpFile struct {
	from, rel string
	size      int64
	dir       bool
}

func (f *ftpConn) walk(ctx context.Context, p, rel string, e ftpEntry, depth int, out *[]ftpFile) error {
	if ctx.Err() != nil {
		return errStopped
	}
	*out = append(*out, ftpFile{p, rel, e.Size, e.Dir})
	if !e.Dir {
		return nil
	}
	if depth > 40 {
		return errors.New("Die Ordner sind zu tief verschachtelt.")
	}
	l, err := f.list(ctx, p)
	if err != nil {
		return err
	}
	for _, x := range l {
		if err := f.walk(ctx, path.Join(p, x.Name), rel+"/"+x.Name, x, depth+1, out); err != nil {
			return err
		}
	}
	return nil
}

// find sucht die ausgewählten Namen im Ordner und nimmt Unterordner mit.
func (f *ftpConn) find(ctx context.Context, dir string, names []string) ([]ftpFile, error) {
	l, err := f.list(ctx, dir)
	if err != nil {
		return nil, err
	}
	want := map[string]bool{}
	for _, n := range names {
		want[n] = true
	}
	var out []ftpFile
	for _, e := range l {
		if want[e.Name] {
			if err := f.walk(ctx, path.Join(dir, e.Name), e.Name, e, 0, &out); err != nil {
				return nil, err
			}
			delete(want, e.Name)
		}
	}
	if len(want) > 0 || len(out) == 0 {
		return nil, errors.New("Die Auswahl gibt es auf der Karte nicht mehr. Klicke auf Aktualisieren.")
	}
	return out, nil
}

var reBadWin = regexp.MustCompile(`[<>:"|?*\x01-\x1f]|[. ]+$`)

// freeName hängt eine Nummer an, damit auf dem Computer nie etwas überschrieben wird.
func freeName(dir, name string) string {
	ext := filepath.Ext(name)
	base := strings.TrimSuffix(name, ext)
	for i := 2; ; i++ {
		if _, err := os.Lstat(filepath.Join(dir, name)); errors.Is(err, os.ErrNotExist) {
			return name
		}
		name = fmt.Sprintf("%s (%d)%s", base, i, ext)
	}
}

func (f *ftpConn) get(ctx context.Context, dir string, names []string) (string, string, error) {
	base, err := downloads()
	if err != nil {
		return "", "", err
	}
	base = filepath.Join(base, "3DS")
	if err := os.MkdirAll(base, 0o755); err != nil {
		return "", "", err
	}
	l, err := f.find(ctx, dir, names)
	if err != nil {
		return "", "", err
	}
	var total int64
	count := 0
	for _, x := range l {
		total += x.size
		if !x.dir {
			count++
		}
	}
	if free, err := freeSpace(base); err == nil && free < uint64(total)+1<<20 {
		return "", "", errors.New("Auf dem Computer ist zu wenig Platz.")
	}
	job.Lock()
	job.Total = total
	job.Unlock()
	tops := map[string]string{}
	for _, x := range l {
		parts := strings.Split(x.rel, "/")
		for i := range parts {
			parts[i] = reBadWin.ReplaceAllString(parts[i], "_")
		}
		orig, _, _ := strings.Cut(x.rel, "/")
		if tops[orig] == "" {
			tops[orig] = freeName(base, parts[0])
		}
		parts[0] = tops[orig]
		to := filepath.Join(append([]string{base}, parts...)...)
		if x.dir {
			if err := os.MkdirAll(to, 0o755); err != nil {
				return "", "", err
			}
			continue
		}
		job.Lock()
		job.File = x.rel
		job.Unlock()
		if err := f.getFile(ctx, x, to); err != nil {
			return "", "", err
		}
	}
	return sf("Fertig. Dateien: %d. Sie liegen unter Downloads im Ordner 3DS.", count), base, nil
}

func (f *ftpConn) getFile(ctx context.Context, x ftpFile, to string) error {
	w, err := os.Create(to + ".teil")
	if err != nil {
		return err
	}
	var n int64
	err = f.data(ctx, "RETR "+x.from, func(c net.Conn) (err error) {
		n, err = io.CopyBuffer(struct{ io.Writer }{io.MultiWriter(w, counter{})}, struct{ io.Reader }{c}, make([]byte, 64<<10))
		return err
	})
	if e := w.Close(); err == nil {
		err = e
	}
	if err == nil && n != x.size {
		err = errf("„%s“ kam nicht vollständig an. Versuche es noch einmal.", x.rel)
	}
	var r ftpReply
	if errors.As(err, &r) {
		err = errf("„%s“ lässt sich nicht lesen.", x.rel)
	}
	if err != nil {
		os.Remove(to + ".teil")
		return err
	}
	return os.Rename(to+".teil", to)
}

// ftpSystem schützt, was die Konsole zum Starten und für gekaufte Spiele braucht.
func ftpSystem(p string) bool {
	top, _, _ := strings.Cut(strings.ToLower(strings.TrimPrefix(path.Clean(p), "/")), "/")
	return top == "" || top == "nintendo 3ds" || p == path.Clean(p) && strings.Count(p, "/") == 1 && (top == "boot.firm" || top == "luma")
}

func (f *ftpConn) remove(ctx context.Context, dir string, names []string) (string, error) {
	for _, n := range names {
		if ftpSystem(path.Join(dir, n)) {
			return "", errFTPSys
		}
	}
	l, err := f.find(ctx, dir, names)
	if err != nil {
		return "", err
	}
	f.made = map[string]bool{"/": true}
	for i := len(l) - 1; i >= 0; i-- { // Inhalt vor dem Ordner
		c := "DELE "
		if l[i].dir {
			c = "RMD "
		}
		if _, err := f.want(2, c+l[i].from); err != nil {
			if errors.Is(err, errFTPGone) {
				return "", err
			}
			return "", errf("„%s“ ließ sich nicht löschen.", l[i].rel)
		}
	}
	return "Gelöscht.", nil
}

// clash nennt die Dateien, die es auf der Karte schon gibt. FAT unterscheidet nicht zwischen groß und klein.
func (f *ftpConn) clash(ctx context.Context, dir string, rels []string) ([]string, error) {
	seen := map[string]map[string]bool{}
	var names func(d string) (map[string]bool, error)
	names = func(d string) (map[string]bool, error) {
		if m, ok := seen[d]; ok {
			return m, nil
		}
		m := map[string]bool{}
		if d != dir { // gibt es den Ordner überhaupt?
			up, err := names(path.Dir(d))
			if err != nil {
				return nil, err
			}
			if !up[strings.ToLower(path.Base(d))] {
				seen[d] = m
				return m, nil
			}
		}
		l, err := f.list(ctx, d)
		if err != nil {
			return nil, err
		}
		for _, e := range l {
			m[strings.ToLower(e.Name)] = true
		}
		seen[d] = m
		return m, nil
	}
	out := []string{}
	for _, r := range rels {
		p, err := ftpJoin(dir, r)
		if err != nil {
			return nil, err
		}
		m, err := names(path.Dir(p))
		if err != nil {
			return nil, err
		}
		if m[strings.ToLower(path.Base(p))] {
			out = append(out, r)
		}
	}
	return out, nil
}

func ftpJoin(dir, rel string) (string, error) {
	for _, n := range strings.Split(rel, "/") {
		if !ftpName(n) || reBadWin.MatchString(n) {
			return "", errf("„%s“ enthält Zeichen, die auf der SD-Karte nicht erlaubt sind.", rel)
		}
	}
	return path.Join("/", dir, rel), nil
}

// ftpOpen sperrt die Verbindung für eine Aktion und baut sie bei Bedarf neu auf,
// denn ftpd trennt nach einer Minute ohne Befehl. Danach ftp.Unlock aufrufen.
func ftpOpen() (*ftpConn, error) {
	if !ftp.TryLock() {
		return nil, errBusy
	}
	if ftp.addr == "" {
		ftp.Unlock()
		return nil, errFTPGone
	}
	if ftp.conn != nil {
		if _, _, err := ftp.conn.cmd("NOOP"); err == nil {
			return ftp.conn, nil
		}
		ftp.conn.drop()
	}
	c, err := ftpDial(ftp.addr)
	if err != nil {
		ftp.conn = nil
		ftp.Unlock()
		return nil, errFTPGone
	}
	ftp.conn = c
	return c, nil
}

func ftpAPI(api func(string, func(*http.Request) (any, error))) {
	type req struct {
		Addr, Dir string
		Names     []string
	}
	body := func(r *http.Request) (q req, err error) {
		err = json.NewDecoder(io.LimitReader(r.Body, 32<<20)).Decode(&q)
		q.Dir = path.Join("/", q.Dir)
		return
	}
	with := func(pat string, f func(ctx context.Context, c *ftpConn, q req) (any, error)) {
		api(pat, func(r *http.Request) (any, error) {
			q, err := body(r)
			if err != nil {
				return nil, err
			}
			c, err := ftpOpen()
			if err != nil {
				return nil, err
			}
			defer ftp.Unlock()
			return f(r.Context(), c, q)
		})
	}
	api("POST /api/ftp/connect", func(r *http.Request) (any, error) {
		q, err := body(r)
		if err != nil {
			return nil, err
		}
		if !ftp.TryLock() {
			return nil, errBusy
		}
		defer ftp.Unlock()
		if ftp.conn != nil {
			ftp.conn.drop()
		}
		ftp.conn, ftp.addr = nil, ""
		if q.Addr == "" { // trennen
			return true, nil
		}
		a, err := ftpAddr(q.Addr)
		if err != nil {
			return nil, err
		}
		c, err := ftpDial(a)
		if err != nil {
			return nil, err
		}
		ftp.conn, ftp.addr = c, a
		return true, nil
	})
	api("POST /api/ftp/find", func(r *http.Request) (any, error) {
		q, err := body(r)
		if err != nil {
			return nil, err
		}
		return ftpFind(q.Addr), nil
	})
	with("POST /api/ftp/list", func(ctx context.Context, c *ftpConn, q req) (any, error) { return c.list(ctx, q.Dir) })
	with("POST /api/ftp/clash", func(ctx context.Context, c *ftpConn, q req) (any, error) { return c.clash(ctx, q.Dir, q.Names) })
	with("POST /api/ftp/remove", func(ctx context.Context, c *ftpConn, q req) (any, error) { return c.remove(ctx, q.Dir, q.Names) })
	with("POST /api/ftp/mkdir", func(ctx context.Context, c *ftpConn, q req) (any, error) {
		if len(q.Names) != 1 {
			return nil, errors.New("Gib dem Ordner einen Namen.")
		}
		p, err := ftpJoin(q.Dir, q.Names[0])
		if err != nil {
			return nil, err
		}
		return true, c.mkdirs(p)
	})
	api("POST /api/ftp/put", func(r *http.Request) (any, error) {
		p, err := ftpJoin(r.URL.Query().Get("dir"), r.URL.Query().Get("rel"))
		if err != nil {
			return nil, err
		}
		if r.ContentLength < 0 {
			return nil, errors.New("unbekannte Größe")
		}
		c, err := ftpOpen()
		if err != nil {
			return nil, err
		}
		defer ftp.Unlock()
		defer awake()()
		return true, c.put(r.Context(), p, r.Body, r.ContentLength)
	})
	api("POST /api/ftp/get", func(r *http.Request) (any, error) {
		q, err := body(r)
		if err != nil {
			return nil, err
		}
		if !copyLock.TryLock() {
			return nil, errBusy
		}
		c, err := ftpOpen()
		if err != nil {
			copyLock.Unlock()
			return nil, err
		}
		goJob("ftp", func() { ftp.Unlock(); copyLock.Unlock() }, func(ctx context.Context) (string, string, error) { return c.get(ctx, q.Dir, q.Names) })
		return true, nil
	})
	api("POST /api/ftp/show", func(r *http.Request) (any, error) {
		d, err := downloads()
		if err != nil {
			return nil, err
		}
		return true, openURL(filepath.Join(d, "3DS"))
	})
}
