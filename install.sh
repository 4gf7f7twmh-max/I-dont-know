#!/usr/bin/env bash
# Installation von Myzel aus dem Repo.
#   bash install.sh              Node prüfen, npm install, Tests, npm link („myzel“), Startkonfiguration
#   bash install.sh --app        zusätzlich Myzel.app bauen und installieren (macOS)
#   bash install.sh --mit-clis   zusätzlich Claude Code und Codex CLI per npm
#   bash install.sh --autostart  Myzel beim Anmelden öffnen (macOS: Anmeldeobjekt, Linux: ~/.config/autostart)
#   bash install.sh --ohne-tests Tests überspringen
set -euo pipefail
cd "$(dirname "$0")"
REPO="$(pwd)"

APP=0; CLIS=0; AUTOSTART=0; TESTS=1
for arg in "$@"; do
  case "$arg" in
    --app) APP=1 ;;
    --mit-clis) CLIS=1 ;;
    --autostart) AUTOSTART=1 ;;
    --ohne-tests) TESTS=0 ;;
    -h|--help) sed -n '2,7p' "$0" | sed 's/^# \{0,1\}//'; exit 0 ;;
    *) echo "Unbekannte Option: $arg" >&2; exit 2 ;;
  esac
done

schritt() { printf '\n== %s\n' "$*"; }

schritt "Node prüfen"
if ! command -v node >/dev/null 2>&1; then
  echo "Node fehlt. Bitte Node 22.13 oder neuer installieren (z. B. brew install node)." >&2; exit 1
fi
if ! node -e 'const [a,b]=process.versions.node.split(".").map(Number); process.exit(a>22||(a===22&&b>=13)?0:1)'; then
  echo "Node $(node -v) ist zu alt, Myzel braucht 22.13 oder neuer (node:sqlite)." >&2; exit 1
fi
echo "Node $(node -v)"

schritt "Abhängigkeiten installieren"
npm install --no-fund --no-audit

schritt "Editor bündeln"
npm run --silent editor:bauen

if [ "$TESTS" = 1 ]; then
  schritt "Tests"
  npm test
fi

schritt "Befehl „myzel“ verlinken"
if ! npm link --no-fund --no-audit 2>/dev/null; then
  echo "npm link ohne Rechte nicht möglich. Alternativ: alias myzel='node $REPO/bin/myzel.js'"
fi

schritt "Startkonfiguration"
node "$REPO/bin/myzel.js" einrichten

if [ "$CLIS" = 1 ]; then
  schritt "Claude Code und Codex CLI"
  npm install -g @anthropic-ai/claude-code @openai/codex
  echo "Anmelden macht der Mensch selbst: claude; mkdir -p ~/.myzel/codex/konto1 && CODEX_HOME=~/.myzel/codex/konto1 codex login"
fi

if [ "$APP" = 1 ]; then
  schritt "App bauen"
  if [ "$(uname)" = "Darwin" ]; then npm run app:installieren; else npm run app:bauen; fi
fi

if [ "$AUTOSTART" = 1 ]; then
  schritt "Beim Anmelden öffnen"
  if [ "$(uname)" = "Darwin" ]; then
    ZIEL="/Applications/Myzel.app"; [ -d "$ZIEL" ] || ZIEL="$HOME/Applications/Myzel.app"
    if [ -d "$ZIEL" ]; then
      osascript -e "tell application \"System Events\" to make login item at end with properties {path:\"$ZIEL\", hidden:false}" >/dev/null
      echo "Anmeldeobjekt: $ZIEL"
    else
      echo "Myzel.app nicht gefunden, erst mit --app bauen." >&2
    fi
  else
    mkdir -p "$HOME/.config/autostart"
    BIN="$REPO/dist/Myzel-linux-x64/myzel"
    if [ -x "$BIN" ]; then BEFEHL="$BIN"; else BEFEHL="$REPO/node_modules/.bin/electron $REPO"; fi
    cat > "$HOME/.config/autostart/myzel.desktop" <<DESKTOP
[Desktop Entry]
Type=Application
Name=Myzel
Exec=$BEFEHL
Icon=$REPO/desktop/icon.png
X-GNOME-Autostart-enabled=true
DESKTOP
    echo "Autostart: $HOME/.config/autostart/myzel.desktop"
  fi
fi

schritt "Fertig"
echo "Weiter: bei den CLIs anmelden, dann „myzel agenten“ und „myzel mcp einrichten“."
