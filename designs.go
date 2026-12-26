package main

import (
	"archive/zip"
	"bytes"
	"context"
	"encoding/base64"
	"encoding/binary"
	"errors"
	"image"
	"path"
	"strings"
	"unicode/utf16"
)

// Designs und Startbilder für Anemone3DS: je Design eine ZIP oder ein Ordner in Themes bzw. Splashes.

const maxDesign = 100 << 20

type design struct {
	P      string `json:"p"`
	Name   string `json:"name"`
	Kind   string `json:"kind"` // "theme" oder "splash"
	Size   int64  `json:"size"`
	Desc   string `json:"desc"`
	Author string `json:"author"`
	Img    string `json:"img"`
	Music  bool   `json:"music"`
}

var designDirs = map[string]string{"theme": "/Themes", "splash": "/Splashes"}

func designPath(p string) bool {
	d := path.Dir(p)
	return path.Clean(p) == p && (d == "/Themes" || d == "/Splashes") && ftpName(path.Base(p))
}

func listDesigns(ctx context.Context, s store) ([]design, error) {
	out := []design{}
	for _, k := range []string{"theme", "splash"} {
		l, err := s.ls(ctx, designDirs[k])
		if err != nil {
			return nil, err
		}
		for _, e := range l {
			if e.Dir || strings.EqualFold(path.Ext(e.Name), ".zip") {
				n := e.Name
				if !e.Dir {
					n = strings.TrimSuffix(n, path.Ext(n))
				}
				out = append(out, design{P: designDirs[k] + "/" + e.Name, Name: n, Kind: k, Size: e.Size})
			}
		}
	}
	return out, nil
}

func wide(b []byte) string {
	u := make([]uint16, 0, len(b)/2)
	for i := 0; i+1 < len(b); i += 2 {
		c := binary.LittleEndian.Uint16(b[i:])
		if c == 0 {
			break
		}
		u = append(u, c)
	}
	return strings.TrimSpace(string(utf16.Decode(u)))
}

// splashImage: 3 Byte je Punkt (BGR), spaltenweise von unten nach oben, wie der Bildspeicher der Konsole.
func splashImage(b []byte, w int) image.Image {
	const h = 240
	if len(b) != w*h*3 {
		return nil
	}
	m := image.NewRGBA(image.Rect(0, 0, w, h))
	for x := 0; x < w; x++ {
		for y := 0; y < h; y++ {
			p, q := b[(x*h+h-1-y)*3:], m.Pix[y*m.Stride+x*4:]
			q[0], q[1], q[2], q[3] = p[2], p[1], p[0], 255
		}
	}
	return m
}

// describe füllt Titel und Vorschau aus den Dateien eines Designs. get liefert nil, wenn eine fehlt.
func describe(d *design, get func(name string) []byte) {
	if b := get("info.smdh"); len(b) >= 0x208 && string(b[:4]) == "SMDH" {
		if t := wide(b[8:0x88]); t != "" {
			d.Name = t
		}
		d.Desc, d.Author = wide(b[0x88:0x188]), wide(b[0x188:0x208])
	}
	if b := get("preview.png"); bytes.HasPrefix(b, []byte("\x89PNG")) && len(b) < 4<<20 {
		d.Img = "data:image/png;base64," + base64.StdEncoding.EncodeToString(b)
		return
	}
	if d.Kind == "splash" {
		if m := stack2(splashImage(get("splash.bin"), 400), splashImage(get("splashbottom.bin"), 320)); m != nil {
			d.Img, _ = dataURL(m)
		}
	}
}

func stack2(a, b image.Image) image.Image {
	if a == nil && b == nil {
		return nil
	}
	return stack(a, b)
}

var errNoDesign = errors.New("Das ist kein Design und kein Startbild. In der ZIP fehlt body_LZ.bin oder splash.bin.")

// openDesign prüft eine ZIP. Steckt alles in einem Unterordner, packt es sie um, sonst fände Anemone nichts.
func openDesign(b []byte) (design, []byte, error) {
	var d design
	z, err := zip.NewReader(bytes.NewReader(b), int64(len(b)))
	if err != nil {
		return d, nil, errors.New("Diese Datei ist keine ZIP oder beschädigt.")
	}
	pre, found := "", false
	for _, want := range []string{"body_lz.bin", "splash.bin", "splashbottom.bin"} {
		for _, f := range z.File {
			n := strings.ReplaceAll(f.Name, `\`, "/")
			if strings.ToLower(path.Base(n)) == want && !strings.HasPrefix(n, "__MACOSX/") {
				if p := strings.TrimSuffix(n, path.Base(n)); !found || len(p) < len(pre) {
					pre, found = p, true
				}
			}
		}
		if found {
			if d.Kind = "splash"; want == "body_lz.bin" {
				d.Kind = "theme"
			}
			break
		}
	}
	if !found {
		return d, nil, errNoDesign
	}
	in := map[string][]byte{}
	its, err := unzip(b, func(n string) string {
		n = strings.ReplaceAll(n, `\`, "/")
		if !strings.HasPrefix(n, pre) || strings.Contains(n[len(pre):], "/") {
			return ""
		}
		return n[len(pre):]
	})
	if err != nil {
		return d, nil, errors.New("Diese Datei ist keine ZIP oder beschädigt.")
	}
	for _, i := range its {
		in[strings.ToLower(i.name)] = i.data
	}
	d.Music = in["bgm.bcstm"] != nil
	describe(&d, func(n string) []byte { return in[n] })
	if pre == "" {
		return d, b, nil
	}
	var out bytes.Buffer
	w := zip.NewWriter(&out)
	for _, i := range its {
		f, err := w.Create(i.name)
		if err == nil {
			_, err = f.Write(i.data)
		}
		if err != nil {
			return d, nil, err
		}
	}
	err = w.Close() // erst danach ist die ZIP vollständig
	return d, out.Bytes(), err
}

func designAt(ctx context.Context, s store, p string) (design, error) {
	if !designPath(p) {
		return design{}, errors.New("Dieses Design gibt es nicht mehr.")
	}
	d := design{P: p, Name: path.Base(p), Kind: "theme"}
	if strings.HasPrefix(p, "/Splashes/") {
		d.Kind = "splash"
	}
	if strings.EqualFold(path.Ext(p), ".zip") {
		b, err := s.read(ctx, p, maxDesign)
		if err != nil {
			return d, err
		}
		x, _, err := openDesign(b)
		if x.Name == "" {
			x.Name = strings.TrimSuffix(d.Name, path.Ext(p))
		}
		x.P, x.Size = p, int64(len(b))
		return x, err
	}
	l, err := s.ls(ctx, p)
	if err != nil {
		return d, err
	}
	names := map[string]string{}
	for _, e := range l {
		names[strings.ToLower(e.Name)], d.Size = e.Name, d.Size+e.Size
	}
	d.Music = names["bgm.bcstm"] != ""
	describe(&d, func(n string) []byte {
		if names[n] == "" {
			return nil
		}
		b, e := s.read(ctx, p+"/"+names[n], 8<<20)
		if e != nil && !errors.Is(e, errTooBig) {
			err = e
		}
		return b
	})
	return d, err
}

func putDesign(ctx context.Context, s store, name string, b []byte) (string, error) {
	d, b, err := openDesign(b)
	if err != nil {
		return "", err
	}
	name = strings.TrimSpace(reBadWin.ReplaceAllString(strings.TrimSuffix(path.Base(strings.ReplaceAll(name, `\`, "/")), path.Ext(name)), "_"))
	if name == "" || name == "." {
		name = "Design"
	}
	if r := []rune(name); len(r) > 80 {
		name = strings.TrimSpace(string(r[:80]))
	}
	name += ".zip"
	l, err := s.ls(ctx, designDirs[d.Kind])
	if err != nil {
		return "", err
	}
	for _, e := range l {
		if strings.EqualFold(e.Name, name) {
			return "", errf("„%s“ liegt schon auf der Karte.", name)
		}
	}
	return designDirs[d.Kind] + "/" + name, s.write(ctx, designDirs[d.Kind]+"/"+name, b)
}
