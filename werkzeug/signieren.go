// Signiert die SHA256.txt für den Zweig „download“:
//
//	go run ./werkzeug neu <schlüsseldatei>                 legt einen Schlüssel an und zeigt den öffentlichen Teil
//	go run ./werkzeug <schlüsseldatei> <Pfad zu SHA256.txt> hängt die Signatur als letzte Zeile an
//
// Der geheime Schlüssel gehört nie in dieses Repository.
package main

import (
	"crypto/ed25519"
	"crypto/rand"
	"encoding/base64"
	"fmt"
	"log"
	"os"
	"strings"
)

const mark = "# Signatur "

func main() {
	if len(os.Args) != 3 {
		log.Fatal("Aufruf: siehe Kopf dieser Datei")
	}
	b64 := base64.StdEncoding
	if os.Args[1] == "neu" {
		pub, key, err := ed25519.GenerateKey(rand.Reader)
		if err != nil {
			log.Fatal(err)
		}
		f, err := os.OpenFile(os.Args[2], os.O_CREATE|os.O_EXCL|os.O_WRONLY, 0o600)
		if err != nil {
			log.Fatal(err)
		}
		fmt.Fprintln(f, b64.EncodeToString(key.Seed()))
		if err := f.Close(); err != nil {
			log.Fatal(err)
		}
		fmt.Println(b64.EncodeToString(pub))
		return
	}
	raw, err := os.ReadFile(os.Args[1])
	if err != nil {
		log.Fatal(err)
	}
	seed, err := b64.DecodeString(strings.TrimSpace(string(raw)))
	if err != nil || len(seed) != ed25519.SeedSize {
		log.Fatal("Das ist kein Schlüssel.")
	}
	b, err := os.ReadFile(os.Args[2])
	if err != nil {
		log.Fatal(err)
	}
	text, _, _ := strings.Cut(string(b), mark)
	sig := ed25519.Sign(ed25519.NewKeyFromSeed(seed), []byte(text))
	if err := os.WriteFile(os.Args[2], []byte(text+mark+b64.EncodeToString(sig)+"\n"), 0o644); err != nil {
		log.Fatal(err)
	}
}
