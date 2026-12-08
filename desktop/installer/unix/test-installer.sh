#!/bin/sh
# Smoke test for install.sh / uninstall.sh in a throw-away home folder: install, update, uninstall.
# Used by .github/workflows/desktop.yml; run locally with  sh desktop/installer/unix/test-installer.sh "<unpacked app folder>"
set -eu
PKG=$(cd "${1:?usage: test-installer.sh <unpacked app folder>}" && pwd -P)
export HOME
HOME=$(mktemp -d)
unset XDG_DATA_HOME XDG_CONFIG_HOME
check() { if eval "$2"; then echo "ok   $1"; else echo "FAIL $1" >&2; exit 1; fi; }

if [ "$(uname -s)" = Darwin ]; then
  DIR="$HOME/Applications/DungeonManager"
  APP="$DIR/Dungeon Manager.app"
  DATA="$HOME/Library/Application Support/dungeon-manager"
  ARGS="--dir $DIR"
else
  DIR="$HOME/.local/share/DungeonManager"
  APP="$DIR/dungeon-manager"
  DATA="$HOME/.config/dungeon-manager"
  ARGS=''
fi

# shellcheck disable=SC2086
sh "$PKG/install.sh" --quiet $ARGS
check 'installed app' "[ -e '$APP' ]"
check 'version file' "[ -s '$DIR/version.txt' ]"
check 'uninstall script' "[ -x '$DIR/uninstall.sh' ]"
check 'install script not copied' "[ ! -e '$DIR/install.sh' ]"
if [ "$(uname -s)" != Darwin ]; then
  check 'launcher' "[ -L '$HOME/.local/bin/dungeon-manager' ]"
  check 'menu entry' "grep -q 'Exec=\"$DIR/dungeon-manager\"' '$HOME/.local/share/applications/dungeon-manager.desktop'"
fi

# Update: an old version marker and a stale file are replaced.
echo 0.0.1 >"$DIR/version.txt"
touch "$DIR/stale-file"
# shellcheck disable=SC2086
sh "$PKG/install.sh" --quiet $ARGS | tee "$HOME/update.log"
check 'update message' "grep -q 'Updating Dungeon Manager 0.0.1 ->' '$HOME/update.log'"
check 'stale file removed' "[ ! -e '$DIR/stale-file' ]"
check 'app still installed' "[ -e '$APP' ]"

# Refuses to overwrite an unrelated folder.
mkdir -p "$HOME/other" && touch "$HOME/other/notes.txt"
check 'refuses foreign folder' "! sh '$PKG/install.sh' --quiet --dir '$HOME/other' >/dev/null 2>&1"
check 'foreign folder intact' "[ -e '$HOME/other/notes.txt' ]"

# Uninstall keeps settings unless asked.
mkdir -p "$DATA" && touch "$DATA/Preferences"
sh "$DIR/uninstall.sh" --quiet
check 'app removed' "[ ! -e '$DIR' ]"
check 'settings kept' "[ -e '$DATA/Preferences' ]"
if [ "$(uname -s)" != Darwin ]; then
  check 'launcher removed' "[ ! -e '$HOME/.local/bin/dungeon-manager' ]"
  check 'menu entry removed' "[ ! -e '$HOME/.local/share/applications/dungeon-manager.desktop' ]"
fi
# shellcheck disable=SC2086
sh "$PKG/install.sh" --quiet $ARGS >/dev/null
sh "$DIR/uninstall.sh" --quiet --remove-data
check 'settings removed with --remove-data' "[ ! -e '$DATA' ]"

rm -rf "$HOME"
echo 'Installer test passed.'
