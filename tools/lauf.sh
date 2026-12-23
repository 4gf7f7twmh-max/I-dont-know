#!/bin/bash
# Botläufe nebeneinander, danach alle Bilder auf einem Bogen.
# tools/lauf.sh KAPITEL "abschnitt:sekunden:bilder:präfix[:UMGEBUNG=…]" ...   Ausgabe nach $OUT (Vorgabe /tmp/kurssturz)
cd "$(dirname "$0")/.." || exit 1; O=${OUT:-/tmp/kurssturz}; mkdir -p "$O"; K=$1; shift; NAMES=""
for a in "$@"; do IFS=: read -r B T N P X <<< "$a"; rm -f "$O/$P"[0-9]*.png; ( env KAP=$K BEAT=$B T=$T N=$N PFX=$P GOD=1 $X OUT="$O" timeout 95 node tools/play.mjs tools/t/kap.mjs 640 360 2>&1 | grep -v "GPU\|WebGL" | cut -c1-${CUT:-230} > "$O/$P.log" ) & done; wait
for a in "$@"; do IFS=: read -r B T N P X <<< "$a"; echo "== $P"; grep -v "Bild\|bereit" "$O/$P.log"; for i in $(seq 0 $((N-1))); do [ -f "$O/$P$i.png" ] && NAMES="$NAMES $O/$P$i.png"; done; done
[ -n "$BOGEN" ] && python3 -I tools/bogen.py "$O/bogen.png" ${COLS:-4} ${W:-470} $NAMES
exit 0
