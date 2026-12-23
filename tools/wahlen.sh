#!/bin/bash
# Alle Antworten durchspielen: tools/wahlen.sh "kapitel kapitel" "antwort antwort" [NAME=WERT ...]   je vier Läufe gleichzeitig
cd "$(dirname "$0")/.." || exit 1; O=${OUT:-/tmp/kurssturz}; mkdir -p "$O"; K=$1; W=$2; shift 2; n=0
for w in $W; do for k in $K; do ( env KAP=$k WAHL=$w "$@" OUT="$O" timeout 100 node tools/play.mjs tools/t/durch.mjs 480 270 2>&1 | grep -v "Bild\|bereit" | cut -c1-1200 > "$O/w${k}_$w.log" ) & n=$((n+1)); [ $((n%4)) = 0 ] && wait; done; done; wait
for k in $K; do for w in $W; do f="$O/w${k}_$w.log"; echo "== Kapitel $k, Antwort $w: $(grep -c Abschnitt "$f") Abschnitte, $(grep 'Ende nach' "$f" | cut -d' ' -f2-6)"; grep "FEHLER\|error\|STECKT\|fehlende\|AUSGESETZT\|Enden" "$f" | cut -c1-600; done; done
