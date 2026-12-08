#!/bin/sh
# Double-click in Finder to remove Dungeon Manager. See uninstall.sh for options.
exec /bin/sh "$(dirname "$0")/uninstall.sh" "$@"
