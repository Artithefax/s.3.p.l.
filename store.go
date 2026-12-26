package main

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"io"
	"net"
	"net/http"
	"os"
	"path"
	"path/filepath"
	"sort"
	"strings"
)

// store ist die SD-Karte, egal ob sie im Computer steckt oder im 3DS über ftpd erreichbar ist.
// Pfade beginnen mit / und benutzen /.
type store interface {
	ls(ctx context.Context, dir string) ([]ftpEntry, error) // leer, wenn es den Ordner nicht gibt
	read(ctx context.Context, p string, max int64) ([]byte, error)
	write(ctx context.Context, p string, b []byte) error
	del(ctx context.Context, p string) error // auch Ordner mit Inhalt
}

var errTooBig = errors.New("Diese Datei ist unerwartet groß.")

type cardStore struct{ root string }

func (s cardStore) at(p string) string {
	return filepath.Join(s.root, filepath.FromSlash(path.Clean("/"+p)))
}

func (s cardStore) ls(_ context.Context, dir string) ([]ftpEntry, error) {
	l, err := os.ReadDir(s.at(dir))
	if errors.Is(err, os.ErrNotExist) {
		return nil, nil
	}
	out := []ftpEntry{}
	for _, e := range l {
		i, err := e.Info()
		if err != nil {
			return nil, err
		}
		x := ftpEntry{Name: e.Name(), Dir: e.IsDir(), Time: i.ModTime().Format("20060102150405")}
		if !x.Dir {
			x.Size = i.Size()
		}
		out = append(out, x)
	}
	return out, err
}

func (s cardStore) read(_ context.Context, p string, max int64) ([]byte, error) {
	f, err := os.Open(s.at(p))
	if err != nil {
		return nil, err
	}
	defer f.Close()
	b, err := io.ReadAll(io.LimitReader(f, max+1))
	if int64(len(b)) > max {
		return nil, errTooBig
	}
	return b, err
}

func (s cardStore) write(_ context.Context, p string, b []byte) error {
	return writeItems(s.root, []item{{strings.TrimPrefix(p, "/"), b}})
}

func (s cardStore) del(_ context.Context, p string) error {
	if path.Clean("/"+p) == "/" {
		return errFTPSys
	}
	return os.RemoveAll(s.at(p))
}

type ftpStore struct{ c *ftpConn }

func (s ftpStore) ls(ctx context.Context, dir string) ([]ftpEntry, error) {
	l, err := s.c.list(ctx, dir)
	if errors.Is(err, errFTPDir) {
		return nil, nil
	}
	return l, err
}

func (s ftpStore) read(ctx context.Context, p string, max int64) ([]byte, error) {
	var b []byte
	err := s.c.data(ctx, "RETR "+p, func(c net.Conn) (err error) {
		if b, err = io.ReadAll(io.LimitReader(c, max+1)); int64(len(b)) > max {
			err = errTooBig
		}
		return err
	})
	if int64(len(b)) > max {
		s.c.drop() // der Rest käme sonst noch hinterher
		return nil, errTooBig
	}
	var r ftpReply
	if errors.As(err, &r) {
		err = errf("„%s“ lässt sich nicht lesen.", path.Base(p))
	}
	return b, err
}

func (s ftpStore) write(ctx context.Context, p string, b []byte) error {
	return s.c.put(ctx, p, bytes.NewReader(b), int64(len(b)))
}

func (s ftpStore) del(ctx context.Context, p string) error {
	_, err := s.c.remove(ctx, path.Dir(p), []string{path.Base(p)})
	return err
}

// openStore belegt die Karte, bis die zurückgegebene Funktion aufgerufen wird.
// d ist ein Laufwerksbuchstabe oder „wlan“.
func openStore(d string) (store, func(), error) {
	if !copyLock.TryLock() {
		return nil, nil, errBusy
	}
	if d == "wlan" {
		c, err := ftpOpen()
		if err != nil {
			copyLock.Unlock()
			return nil, nil, err
		}
		return ftpStore{c}, func() { ftp.Unlock(); copyLock.Unlock() }, nil
	}
	x, err := findDrive(d)
	if err != nil {
		copyLock.Unlock()
		return nil, nil, err
	}
	return cardStore{x.rootDir}, copyLock.Unlock, nil
}

type storeFile struct {
	rel  string // unterhalb des Startordners
	size int64
}

func walkStore(ctx context.Context, s store, dir, rel string, depth int) ([]storeFile, error) {
	if ctx.Err() != nil {
		return nil, errStopped
	}
	if depth > 20 {
		return nil, errors.New("Die Ordner sind zu tief verschachtelt.")
	}
	l, err := s.ls(ctx, path.Join(dir, rel))
	if err != nil {
		return nil, err
	}
	sort.Slice(l, func(i, j int) bool { return l[i].Name < l[j].Name })
	var out []storeFile
	for _, e := range l {
		r := path.Join(rel, e.Name)
		if !e.Dir {
			out = append(out, storeFile{r, e.Size})
			continue
		}
		in, err := walkStore(ctx, s, dir, r, depth+1)
		if err != nil {
			return nil, err
		}
		out = append(out, in...)
	}
	return out, nil
}

// storeAPI fasst alles zusammen, was mit Karte und WLAN gleich funktioniert.
func storeAPI(api func(string, func(*http.Request) (any, error))) {
	type req struct {
		D, Act, Dir, Owner, P string
		Names                 []string
		Split                 bool
	}
	with := func(pat string, f func(ctx context.Context, s store, q req) (any, error)) {
		api(pat, func(r *http.Request) (any, error) {
			var q req
			if err := json.NewDecoder(io.LimitReader(r.Body, 1<<20)).Decode(&q); err != nil {
				return nil, err
			}
			s, done, err := openStore(q.D)
			if err != nil {
				return nil, err
			}
			defer done()
			return f(r.Context(), s, q)
		})
	}
	background := func(pat, kind string, f func(ctx context.Context, s store, q req) (string, string, error)) {
		api(pat, func(r *http.Request) (any, error) {
			var q req
			if err := json.NewDecoder(io.LimitReader(r.Body, 1<<20)).Decode(&q); err != nil {
				return nil, err
			}
			s, done, err := openStore(q.D)
			if err != nil {
				return nil, err
			}
			goJob(kind, done, func(ctx context.Context) (string, string, error) { return f(ctx, s, q) })
			return true, nil
		})
	}
	background("POST /api/saves/get", "saves", func(ctx context.Context, s store, q req) (string, string, error) {
		return saveSaves(ctx, s, q.Dir, q.Owner)
	})
	background("POST /api/saves/put", "saves", func(ctx context.Context, s store, q req) (string, string, error) {
		m, err := returnSaves(ctx, s, q.Dir)
		return m, "", err
	})
	with("POST /api/shots", func(ctx context.Context, s store, q req) (any, error) { return listShots(ctx, s) })
	with("POST /api/shot", func(ctx context.Context, s store, q req) (any, error) {
		m, err := shotImage(ctx, s, q.Names)
		if err != nil {
			return nil, err
		}
		return dataURL(m)
	})
	background("POST /api/shots/save", "shots", func(ctx context.Context, s store, q req) (string, string, error) {
		return saveShots(ctx, s, q.Names, q.Split)
	})
	with("POST /api/designs", func(ctx context.Context, s store, q req) (any, error) { return listDesigns(ctx, s) })
	with("POST /api/design", func(ctx context.Context, s store, q req) (any, error) { return designAt(ctx, s, q.P) })
	with("POST /api/design/del", func(ctx context.Context, s store, q req) (any, error) {
		if !designPath(q.P) {
			return nil, errors.New("Dieses Design gibt es nicht mehr.")
		}
		return true, s.del(ctx, q.P)
	})
	upload := func(r *http.Request) ([]byte, error) {
		b, err := io.ReadAll(io.LimitReader(r.Body, maxDesign+1))
		if err == nil && len(b) > maxDesign {
			err = errTooBig
		}
		return b, err
	}
	api("POST /api/design/look", func(r *http.Request) (any, error) {
		b, err := upload(r)
		if err != nil {
			return nil, err
		}
		d, _, err := openDesign(b)
		return d, err
	})
	api("POST /api/design/put", func(r *http.Request) (any, error) {
		b, err := upload(r)
		if err != nil {
			return nil, err
		}
		s, done, err := openStore(r.URL.Query().Get("d"))
		if err != nil {
			return nil, err
		}
		defer done()
		defer awake()()
		return putDesign(r.Context(), s, r.URL.Query().Get("name"), b)
	})
}
