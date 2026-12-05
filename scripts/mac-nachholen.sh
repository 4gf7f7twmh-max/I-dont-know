#!/bin/bash
# Holt die offenen Punkte aus Schritt 22 und Abschnitt 18 des Briefings auf dem Mac nach.
#   bash scripts/mac-nachholen.sh            agy installieren, App neu starten, Erkennung prüfen
#   bash scripts/mac-nachholen.sh --ollama   zusätzlich Ollama, Einbettungsmodell und myzel index
#   bash scripts/mac-nachholen.sh --pruefen  nur prüfen: Erkennung, Autostart, Erweiterung
# Installiert wird nur über die offiziellen Wege der Anbieter (antigravity.google, ollama.com).
set -euo pipefail

OLLAMA=0; NUR_PRUEFEN=0
for a in "$@"; do
  case "$a" in
    --ollama) OLLAMA=1 ;;
    --pruefen) NUR_PRUEFEN=1 ;;
    *) echo "Unbekannte Option $a" >&2; exit 2 ;;
  esac
done
[ "$(uname)" = "Darwin" ] || { echo "Nur für macOS." >&2; exit 2; }
HOME_MYZEL="${MYZEL_HOME:-$HOME/.myzel}"
schritt() { printf '\n== %s\n' "$1"; }

if [ "$NUR_PRUEFEN" = 0 ]; then
  schritt "Antigravity-CLI (agy)"
  if command -v agy >/dev/null 2>&1 || [ -x "$HOME/.local/bin/agy" ]; then
    echo "agy ist schon da: $(command -v agy || echo "$HOME/.local/bin/agy")"
  else
    curl -fsSL https://antigravity.google/cli/install.sh | bash
  fi
  echo "Anmelden machst du selbst beim ersten Start: agy"

  if [ "$OLLAMA" = 1 ]; then
    schritt "Ollama"
    if command -v ollama >/dev/null 2>&1 || [ -d /Applications/Ollama.app ]; then
      echo "Ollama ist schon da."
    else
      # Direktlink laut Ollama-Doku „Ollama.dmg“; nicht bestätigt, daher erst prüfen.
      DMG_URL="https://ollama.com/download/Ollama.dmg"
      if ! curl -fsIL "$DMG_URL" >/dev/null; then
        echo "Download-Link nicht erreichbar. Bitte Ollama von https://ollama.com/download laden, nach Programme ziehen und das Skript erneut mit --ollama starten." >&2
        exit 1
      fi
      TMP="$(mktemp -d)"
      curl -fL "$DMG_URL" -o "$TMP/Ollama.dmg"
      hdiutil attach -nobrowse -quiet "$TMP/Ollama.dmg" -mountpoint "$TMP/vol"
      ditto "$TMP/vol/Ollama.app" /Applications/Ollama.app
      hdiutil detach -quiet "$TMP/vol"; rm -rf "$TMP"
    fi
    open -a Ollama
    OLLAMA_BIN="$(command -v ollama || echo /Applications/Ollama.app/Contents/Resources/ollama)"
    for i in $(seq 1 30); do curl -fs http://127.0.0.1:11434/api/version >/dev/null && break; sleep 2; done
    "$OLLAMA_BIN" pull qwen3-embedding:0.6b
    # einbetter auf ollama stellen (config.json enthält nur Abweichungen vom Standard)
    node -e '
      const fs = require("fs"); const p = process.argv[1];
      const k = fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, "utf8")) : {};
      k.einbetter = "ollama"; fs.writeFileSync(p, JSON.stringify(k, null, 2) + "\n", { mode: 0o600 });
      console.log("config.json: einbetter = ollama");
    ' "$HOME_MYZEL/config.json"
    myzel index
  fi

  schritt "Myzel neu starten"
  osascript -e 'quit app "Myzel"' 2>/dev/null || true
  sleep 4
  open -a /Applications/Myzel.app
  sleep 12
fi

schritt "Prüfen"
echo "Agenten im PATH laut App (Schritt 22):"
grep "Agenten im PATH" "$HOME_MYZEL/app.log" | tail -1
myzel agenten || true
echo
echo "Anmeldeobjekte (Autostart):"
osascript -e 'tell application "System Events" to get the name of every login item'
echo "Letzte Starts der App (nach einem Neustart des Macs sollte hier einer kurz nach der Anmeldung stehen):"
grep " Start " "$HOME_MYZEL/app.log" | tail -3
echo
echo "Gespräche aus der Browser-Erweiterung:"
sqlite3 "$HOME_MYZEL/myzel.db" "SELECT quelle, count(*), max(geaendert_am) FROM eintraege WHERE tags LIKE '%browser%' GROUP BY quelle;" || true
