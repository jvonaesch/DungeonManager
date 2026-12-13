#!/bin/sh
# Installs or updates Dungeon Manager for the current user (Linux and macOS). See docs/setup/Desktop App.md#Installing
#   ./install.sh                  install, or update an existing install
#   ./install.sh --quiet          no questions (closes a running Dungeon Manager)
#   ./install.sh --dir <path>     install somewhere else (the folder is called DungeonManager by default)
#   ./install.sh --no-shortcut    Linux: no application menu entry
#   ./install.sh --launch         start the app when done (used by the app's own updater)
# Linux:  ~/.local/share/DungeonManager, launcher ~/.local/bin/dungeon-manager, application menu entry
# macOS:  /Applications/DungeonManager (or ~/Applications/DungeonManager when /Applications isn't writable)
set -eu

VERSION='@VERSION@'
SOURCE=$(cd "$(dirname "$0")" && pwd -P)
QUIET=0
SHORTCUT=1
LAUNCH=0
DIR=''

while [ $# -gt 0 ]; do
  case "$1" in
    -q | --quiet) QUIET=1 ;;
    --no-shortcut) SHORTCUT=0 ;;
    --launch) LAUNCH=1 ;;
    --dir) shift; DIR=${1:?--dir needs a path} ;;
    -h | --help) sed -n '2,10p' "$0" | sed 's/^# \{0,1\}//'; exit 0 ;;
    *) echo "Unknown option: $1" >&2; exit 2 ;;
  esac
  shift
done

fail() { echo "Installation failed: $*" >&2; exit 1; }
ask() { # ask "question" -> 0 for yes; --quiet answers yes
  [ "$QUIET" = 1 ] && return 0
  printf '%s [Y/n] ' "$1"
  read -r answer || answer=''
  case "$answer" in [nN]*) return 1 ;; *) return 0 ;; esac
}

case "$(uname -s)" in
  Darwin)
    OS=mac
    APP='Dungeon Manager.app'
    [ -d "$SOURCE/$APP" ] || fail "run the installer from the unpacked Dungeon Manager folder ('$APP' is missing next to it)."
    if [ -z "$DIR" ]; then
      if [ -d '/Applications/DungeonManager' ] || { [ ! -d "$HOME/Applications/DungeonManager" ] && [ -w /Applications ]; }; then
        DIR='/Applications/DungeonManager'
      else
        DIR="$HOME/Applications/DungeonManager"
      fi
    fi
    ;;
  Linux)
    OS=linux
    APP='dungeon-manager'
    [ -x "$SOURCE/$APP" ] || fail "run the installer from the unpacked Dungeon Manager folder ('$APP' is missing next to it)."
    DATA_HOME=${XDG_DATA_HOME:-$HOME/.local/share}
    [ -n "$DIR" ] || DIR="$DATA_HOME/DungeonManager"
    ;;
  *) fail "unsupported system $(uname -s)." ;;
esac

mkdir -p "$(dirname "$DIR")"
DIR=$(cd "$(dirname "$DIR")" && pwd -P)/$(basename "$DIR")
[ "$SOURCE" != "$DIR" ] || fail 'this is the installed copy. To update, download the new version and run its install script.'

INSTALLED=''
if [ -e "$DIR" ]; then
  if [ -f "$DIR/version.txt" ]; then
    INSTALLED=$(cat "$DIR/version.txt")
  elif [ -e "$DIR/$APP" ]; then
    INSTALLED='unknown version'
  elif [ -n "$(ls -A "$DIR")" ]; then
    fail "'$DIR' exists and is not a Dungeon Manager install. Choose another folder with --dir."
  fi
fi
if [ -n "$INSTALLED" ]; then
  echo "Updating Dungeon Manager $INSTALLED -> $VERSION in $DIR"
else
  echo "Installing Dungeon Manager $VERSION to $DIR"
fi

# Close a running copy of the installed app.
# Match the app's own executable (and its helpers), never a script that merely lives in the folder.
if pgrep -f "$DIR/$APP" >/dev/null 2>&1; then
  ask 'Dungeon Manager is running. Close it and continue? Open files are saved automatically.' || { echo 'Cancelled.'; exit 1; }
  pkill -f "$DIR/$APP" || true
  sleep 2
fi

# Copy into a staging folder first, so a failed copy never leaves a half-updated install behind.
STAGING="$DIR.new"
rm -rf "$STAGING"
mkdir -p "$STAGING"
trap 'rm -rf "$STAGING"' EXIT
for entry in "$SOURCE"/* "$SOURCE"/.[!.]*; do
  [ -e "$entry" ] || continue
  case "$(basename "$entry")" in install.sh | Install.command) continue ;; esac
  if [ "$OS" = mac ]; then ditto "$entry" "$STAGING/$(basename "$entry")"; else cp -a "$entry" "$STAGING/"; fi
done
echo "$VERSION" >"$STAGING/version.txt"
# The global library lives in the installation folder: carry it over to the new version.
if [ -d "$DIR/library" ]; then
  rm -rf "$STAGING/library"
  cp -a "$DIR/library" "$STAGING/library"
fi
rm -rf "$DIR"
mv "$STAGING" "$DIR"
trap - EXIT

if [ "$OS" = mac ]; then
  # Downloaded files are quarantined, and the app is not signed by a developer: lift the quarantine so
  # macOS opens it without the "unidentified developer" block.
  xattr -dr com.apple.quarantine "$DIR" 2>/dev/null || true
  echo ''
  echo "Done. Start Dungeon Manager from $DIR (or Launchpad). To remove it, run $DIR/uninstall.sh."
else
  BIN_DIR="$HOME/.local/bin"
  mkdir -p "$BIN_DIR"
  ln -sf "$DIR/$APP" "$BIN_DIR/dungeon-manager"
  if [ "$SHORTCUT" = 1 ]; then
    ICON_DIR="$DATA_HOME/icons/hicolor/512x512/apps"
    APPS_DIR="$DATA_HOME/applications"
    mkdir -p "$ICON_DIR" "$APPS_DIR"
    cp "$DIR/dungeon-manager.png" "$ICON_DIR/dungeon-manager.png"
    cat >"$APPS_DIR/dungeon-manager.desktop" <<DESKTOP
[Desktop Entry]
Type=Application
Name=Dungeon Manager
Comment=D&D campaign manager
Exec="$DIR/$APP" %U
Icon=dungeon-manager
Terminal=false
Categories=Game;RolePlaying;
StartupWMClass=Dungeon Manager
DESKTOP
    update-desktop-database "$APPS_DIR" >/dev/null 2>&1 || true
  fi

  # Electron's sandbox needs either unprivileged user namespaces or a setuid helper. Ubuntu 23.10+
  # restricts the former; then the helper must belong to root (needs sudo once per install/update).
  if [ "$(cat /proc/sys/kernel/apparmor_restrict_unprivileged_userns 2>/dev/null || echo 0)" = 1 ]; then
    echo ''
    echo 'This system restricts user namespaces, so the app sandbox helper must be owned by root.'
    if [ "$QUIET" = 0 ] && ask "Run 'sudo chown root:root' and 'chmod 4755' on $DIR/chrome-sandbox now?"; then
      sudo chown root:root "$DIR/chrome-sandbox" && sudo chmod 4755 "$DIR/chrome-sandbox" || echo 'Skipped. See docs/setup/Desktop App.md#Linux sandbox.'
    else
      echo "Run later: sudo chown root:root '$DIR/chrome-sandbox' && sudo chmod 4755 '$DIR/chrome-sandbox'"
    fi
  fi
  echo ''
  echo "Done. Start Dungeon Manager from the application menu or with 'dungeon-manager'. To remove it, run $DIR/uninstall.sh."
  case ":$PATH:" in *":$BIN_DIR:"*) ;; *) echo "(Add $BIN_DIR to your PATH to use the 'dungeon-manager' command.)" ;; esac
fi
echo 'You can delete the downloaded folder now.'

if [ "$LAUNCH" = 1 ]; then
  if [ "$OS" = mac ]; then open "$DIR/$APP"; else nohup "$DIR/$APP" >/dev/null 2>&1 & fi
fi
