package main

import (
	"bytes"
	"context"
	"encoding/base64"
	"encoding/binary"
	"errors"
	"image"
	"image/color"
	"image/draw"
	"image/png"
	"os"
	"path"
	"path/filepath"
	"regexp"
	"sort"
	"strings"
)

// Screenshots macht Luma3DS über das Rosalina-Menü und legt sie als BMP je Bildschirm ab.

const shotDir = "/luma/screenshots"

type shot struct {
	Name  string   `json:"name"`
	Files []string `json:"files"` // oben, unten, oben für das rechte Auge
	Size  int64    `json:"size"`
}

var reShot = regexp.MustCompile(`(?i)^(.+)_(top_right|top|bot)\.bmp$`)
var errBMP = errors.New("Dieses Bild ist beschädigt oder hat ein unbekanntes Format.")

func listShots(ctx context.Context, s store) ([]shot, error) {
	l, err := s.ls(ctx, shotDir)
	if err != nil {
		return nil, err
	}
	m := map[string]*shot{}
	rank := map[string]int{"top": 0, "bot": 1, "top_right": 2, "": 0}
	for _, e := range l {
		if e.Dir || !strings.EqualFold(path.Ext(e.Name), ".bmp") {
			continue
		}
		n := strings.TrimSuffix(e.Name, path.Ext(e.Name))
		if p := reShot.FindStringSubmatch(e.Name); p != nil {
			n = p[1]
		}
		if m[n] == nil {
			m[n] = &shot{Name: n}
		}
		m[n].Files, m[n].Size = append(m[n].Files, e.Name), m[n].Size+e.Size
	}
	out := []shot{}
	for _, x := range m {
		sort.Slice(x.Files, func(i, j int) bool { return rank[shotSide(x.Files[i])] < rank[shotSide(x.Files[j])] })
		out = append(out, *x)
	}
	sort.Slice(out, func(i, j int) bool { return out[i].Name > out[j].Name }) // der Name ist die Uhrzeit
	return out, nil
}

func shotSide(f string) string {
	if p := reShot.FindStringSubmatch(f); p != nil {
		return strings.ToLower(p[2])
	}
	return ""
}

func decodeBMP(b []byte) (*image.RGBA, error) {
	le := binary.LittleEndian
	if len(b) < 54 || b[0] != 'B' || b[1] != 'M' || le.Uint16(b[28:]) != 24 || le.Uint32(b[30:]) != 0 {
		return nil, errBMP
	}
	off, w, h := int(le.Uint32(b[10:])), int(int32(le.Uint32(b[18:]))), int(int32(le.Uint32(b[22:])))
	up := h > 0
	if !up {
		h = -h
	}
	if w < 1 || h < 1 || w > 4096 || h > 4096 || off < 54 || off > len(b) {
		return nil, errBMP
	}
	row := (w*3 + 3) &^ 3
	if len(b)-off < row*(h-1)+w*3 {
		return nil, errBMP
	}
	m := image.NewRGBA(image.Rect(0, 0, w, h))
	for y := 0; y < h; y++ {
		src := y
		if up {
			src = h - 1 - y
		}
		p, q := b[off+src*row:], m.Pix[y*m.Stride:]
		for x := 0; x < w; x++ {
			q[x*4], q[x*4+1], q[x*4+2], q[x*4+3] = p[x*3+2], p[x*3+1], p[x*3], 255
		}
	}
	return m, nil
}

// stack setzt zwei Bildschirme übereinander, den kleineren in die Mitte.
func stack(a, b image.Image) image.Image {
	if a == nil {
		return b
	}
	if b == nil {
		return a
	}
	x, y := a.Bounds(), b.Bounds()
	w := max(x.Dx(), y.Dx())
	m := image.NewRGBA(image.Rect(0, 0, w, x.Dy()+y.Dy()))
	draw.Draw(m, m.Bounds(), image.NewUniform(color.Black), image.Point{}, draw.Src)
	draw.Draw(m, image.Rect((w-x.Dx())/2, 0, w, x.Dy()), a, x.Min, draw.Src)
	draw.Draw(m, image.Rect((w-y.Dx())/2, x.Dy(), (w+y.Dx())/2, x.Dy()+y.Dy()), b, y.Min, draw.Src)
	return m
}

func readShot(ctx context.Context, s store, f string) (*image.RGBA, error) {
	if !ftpName(f) || !strings.EqualFold(path.Ext(f), ".bmp") {
		return nil, errBMP
	}
	b, err := s.read(ctx, path.Join(shotDir, f), 16<<20)
	if err != nil {
		return nil, err
	}
	return decodeBMP(b)
}

// shotImage zeigt oben und unten zusammen, das Bild für das rechte Auge bleibt weg.
func shotImage(ctx context.Context, s store, files []string) (image.Image, error) {
	var m image.Image
	for _, f := range files {
		if shotSide(f) == "top_right" && m != nil {
			continue
		}
		x, err := readShot(ctx, s, f)
		if err != nil {
			return nil, err
		}
		if m = stack(m, x); shotSide(f) == "" {
			break
		}
	}
	if m == nil {
		return nil, errBMP
	}
	return m, nil
}

func dataURL(m image.Image) (string, error) {
	var b bytes.Buffer
	if err := png.Encode(&b, m); err != nil {
		return "", err
	}
	return "data:image/png;base64," + base64.StdEncoding.EncodeToString(b.Bytes()), nil
}

// saveShots speichert als PNG unter Downloads/3DS/Screenshots. names leer heißt alle.
func saveShots(ctx context.Context, s store, names []string, split bool) (string, string, error) {
	base, err := downloads()
	if err != nil {
		return "", "", err
	}
	base = filepath.Join(base, "3DS", "Screenshots")
	if err := os.MkdirAll(base, 0o755); err != nil {
		return "", "", err
	}
	l, err := listShots(ctx, s)
	if err != nil {
		return "", "", err
	}
	want := map[string]bool{}
	for _, n := range names {
		want[n] = true
	}
	var todo []shot
	var total int64
	for _, x := range l {
		if len(names) == 0 || want[x.Name] {
			todo, total = append(todo, x), total+x.Size
		}
	}
	job.Lock()
	job.Total = total
	job.Unlock()
	save := func(name string, m image.Image) (bool, error) {
		p := filepath.Join(base, reBadWin.ReplaceAllString(name, "_")+".png")
		var b bytes.Buffer
		if err := png.Encode(&b, m); err != nil {
			return false, err
		}
		if old, err := os.ReadFile(p); err == nil {
			if bytes.Equal(old, b.Bytes()) {
				return false, nil
			}
			p = filepath.Join(base, freeName(base, filepath.Base(p)))
		}
		return true, os.WriteFile(p, b.Bytes(), 0o644)
	}
	done, bad := 0, 0
	for _, x := range todo {
		if ctx.Err() != nil {
			return "", "", errStopped
		}
		job.Lock()
		job.File = x.Name
		job.Unlock()
		parts := [][]string{x.Files}
		if split {
			parts = nil
			for _, f := range x.Files {
				parts = append(parts, []string{f})
			}
		}
		for _, p := range parts {
			m, err := shotImage(ctx, s, p)
			if errors.Is(err, errBMP) {
				bad++
				continue
			}
			if err != nil {
				return "", "", err
			}
			n := x.Name
			if split {
				n = strings.TrimSuffix(p[0], path.Ext(p[0]))
			}
			ok, err := save(n, m)
			if err != nil {
				return "", "", err
			}
			if ok {
				done++
			}
		}
		job.Lock()
		job.Done += x.Size
		job.Unlock()
	}
	msg := sf("Fertig. Neue Bilder: %d. Sie liegen unter Downloads im Ordner 3DS, Screenshots.", done)
	if bad > 0 {
		msg += sf(" Beschädigt und ausgelassen: %d.", bad)
	}
	return msg, base, nil
}
