#!/bin/sh
# Removes Dungeon Manager installed by install.sh (Linux and macOS). Campaign folders are never touched.
# See docs/setup/Desktop App.md#Installing
#   ./uninstall.sh                 asks before removing
#   ./uninstall.sh --quiet         no questions; keeps settings unless --remove-data is given
#   ./uninstall.sh --remove-data   also delete settings, layout and the recent campaigns list
set -eu

DIR=$(cd "$(dirname "$0")" && pwd -P)
QUIET=0
REMOVE_DATA=0
while [ $# -gt 0 ]; do
  case "$1" in
    -q | --quiet) QUIET=1 ;;
    --remove-data) REMOVE_DATA=1 ;;
    -h | --help) sed -n '2,7p' "$0" | sed 's/^# \{0,1\}//'; exit 0 ;;
    *) echo "Unknown option: $1" >&2; exit 2 ;;
  esac
  shift
done

[ -f "$DIR/version.txt" ] || { echo "'$DIR' is not an installed copy of Dungeon Manager (version.txt is missing)." >&2; exit 1; }

if [ "$(uname -s)" = Darwin ]; then
  APP='Dungeon Manager.app'
  DATA_DIR="$HOME/Library/Application Support/dungeon-manager"
else
  APP='dungeon-manager'
  DATA_HOME=${XDG_DATA_HOME:-$HOME/.local/share}
  DATA_DIR="${XDG_CONFIG_HOME:-$HOME/.config}/dungeon-manager"
fi

yes_no() { # yes_no "question" -> 0 for yes, default no
  printf '%s [y/N] ' "$1"
  read -r answer || answer=''
  case "$answer" in [yYjJ]*) return 0 ;; *) return 1 ;; esac
}

if [ "$QUIET" = 0 ]; then
  yes_no "Remove Dungeon Manager from $DIR? Your campaign folders are not touched." || { echo 'Cancelled.'; exit 0; }
  if [ "$REMOVE_DATA" = 0 ] && [ -d "$DATA_DIR" ] && yes_no 'Also delete the app settings, layout and recent campaigns list?'; then
    REMOVE_DATA=1
  fi
fi

# Close the app: match its executable (and helpers), not this script, which lives in the same folder.
if pkill -f "$DIR/$APP" 2>/dev/null; then sleep 1; fi

if [ "$(uname -s)" != Darwin ]; then
  # Only remove the launcher and menu entry if they belong to this install.
  LINK="$HOME/.local/bin/dungeon-manager"
  if [ -L "$LINK" ] && [ "$(readlink "$LINK")" = "$DIR/dungeon-manager" ]; then rm -f "$LINK"; fi
  ENTRY="$DATA_HOME/applications/dungeon-manager.desktop"
  if [ -f "$ENTRY" ] && grep -qF "Exec=\"$DIR/" "$ENTRY"; then
    rm -f "$ENTRY" "$DATA_HOME/icons/hicolor/512x512/apps/dungeon-manager.png"
    update-desktop-database "$DATA_HOME/applications" >/dev/null 2>&1 || true
  fi
fi

cd /
rm -rf "$DIR"
if [ "$REMOVE_DATA" = 1 ]; then rm -rf "$DATA_DIR"; fi

echo 'Dungeon Manager was removed.'
if [ "$REMOVE_DATA" = 0 ] && [ -d "$DATA_DIR" ]; then echo "Settings were kept in $DATA_DIR."; fi
