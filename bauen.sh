#!/usr/bin/env bash
# Baut S3PL.exe (läuft unter Linux, macOS und Git Bash). Braucht Go und Node.js.
# Die Texte stehen auf Deutsch in web/. sprache/mach.js erzeugt daraus web/*.en.*,
# neue deutsche Texte brauchen einen Eintrag in sprache/en.json.
set -e
cd "$(dirname "$0")"
[ -d node_modules/acorn ] || npm install --no-save --no-package-lock acorn
node sprache/mach.js web web
go run github.com/tc-hib/go-winres@v0.3.3 make --arch amd64
GOOS=windows GOARCH=amd64 go build -trimpath -buildvcs=false -ldflags "-H=windowsgui -s -w" -o S3PL.exe .
