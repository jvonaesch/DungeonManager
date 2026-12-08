---
tags: [setup, decisions]
---
# Desktop App

Back to [[index]] · Code: `desktop/`, `scripts/package-desktop.mjs`, `src/app/pwa/desktop.ts`, `.github/workflows/desktop.yml` · Library: [[Tech Stack#Desktop app]]

Besides the website and the PWA ([[PWA and Release]]), Dungeon Manager ships as a **portable desktop app** for Windows, Linux and macOS. It is the same web build (`dist/`) inside **Electron**, which brings its own Chromium. Nothing has to be installed, and no browser is needed: unpack the archive and start the app.

## Why Electron

| | Electron | Tauri |
| --- | --- | --- |
| Browser engine | Bundled Chromium, the same everywhere | The system webview: WebView2 on Windows, WebKitGTK on Linux, WebKit on macOS |
| File System Access API ([[Campaign Vault]]) | Works like in Chrome (verified, see [[#Verified]]) | Not in WebKit (Linux, macOS); the app would need a native file layer |
| Build toolchain | Node only (already used) | Rust toolchain on every build machine |
| Size | ~160 MB zip on Windows, ~125 MB on Linux | ~10 MB |

The goal was a self-contained app with its own browser, and the app relies on the File System Access API, so **Electron** was chosen. The web app code stays the same: the desktop shell only serves `dist/`.

## Using it

Every archive is both a **portable app** and an **installer**. Download the archive for your system (see [[#Releasing]]) and unpack it, then either:

- **run it in place**: start `Dungeon Manager.exe` (Windows), `dungeon-manager` (Linux) or `Dungeon Manager.app` (macOS) straight from the unpacked folder, or
- **install it** with the script in the folder, see [[#Installing]]. The installer copies the app into the apps folder as `DungeonManager`, adds a menu entry and an uninstall script, and updates an existing install.

| System | Archive | First start |
| --- | --- | --- |
| Windows | `DungeonManager-<version>-win32-x64.zip` | SmartScreen may warn because the app is not code-signed: *More info → Run anyway* |
| Linux | `DungeonManager-<version>-linux-x64.tar.gz` | See [[#Linux sandbox]] on Ubuntu 23.10 and newer |
| macOS | `DungeonManager-<version>-darwin-arm64.zip` (Apple silicon) or `-x64` (Intel) | Not signed: *right-click → Open → Open*, or install with the script, which lifts the block |

Settings, layout, recent campaigns and the roll history live in the user profile, not in the app folder, so they survive updates and reinstalls: Windows `%APPDATA%\dungeon-manager`, Linux `~/.config/dungeon-manager`, macOS `~/Library/Application Support/dungeon-manager`. Campaign folders are your own folders and are never touched by installing, updating or uninstalling.

## Installing

The scripts sit next to the app in the unpacked folder (`desktop/installer/` in the repository; `@VERSION@` is filled in when packaging). None needs administrator rights.

| | Windows | Linux | macOS |
| --- | --- | --- | --- |
| Install / update | double-click `Install.cmd` | `./install.sh` | double-click `Install.command` (or `sh install.sh`) |
| Installs to | `%LOCALAPPDATA%\Programs\DungeonManager` | `~/.local/share/DungeonManager` | `/Applications/DungeonManager` (`~/Applications/DungeonManager` if `/Applications` isn't writable) |
| Shortcuts | Start menu, desktop (new installs), *Settings → Apps* entry | Application menu entry, `~/.local/bin/dungeon-manager` | Launchpad finds the app |
| Uninstall | *Settings → Apps → Dungeon Manager*, or `Uninstall.cmd` in the install folder | `uninstall.sh` in the install folder | `Uninstall.command` / `uninstall.sh` in the install folder |

**Updating**: download the new version, unpack it and run its install script again. The installer sees the existing install (`version.txt` in the install folder), says *Updating Dungeon Manager 0.1.0 → 0.2.0*, closes a running Dungeon Manager after asking (open files autosave, see [[Documents]]), and replaces the app files. It copies into `DungeonManager.new` first, so a failed copy leaves the old install working. On Windows a desktop shortcut you deleted stays deleted.

**Uninstalling** asks for confirmation, removes the install folder, shortcuts, menu entry and the *Apps* entry, and asks whether to delete the settings too (kept by default).

Options, for scripting:

| Windows (`install.ps1` / `uninstall.ps1`) | Linux, macOS (`install.sh` / `uninstall.sh`) | Effect |
| --- | --- | --- |
| `-Quiet` | `--quiet` | No questions; a running app is closed |
| `-InstallDir <path>` | `--dir <path>` | Install somewhere else |
| `-NoDesktopShortcut` | `--no-shortcut` (Linux: no menu entry) | Fewer shortcuts |
| `-RemoveData` | `--remove-data` | Uninstall also deletes the settings |

Safety: the installer refuses to install into a non-empty folder that isn't a Dungeon Manager install, refuses to run from the installed copy, and the uninstaller only removes shortcuts that point into its own install folder.

### Linux sandbox

Electron's sandbox needs unprivileged user namespaces or a root-owned setuid `chrome-sandbox`. Ubuntu 23.10 and newer restrict user namespaces, so the app then fails to start until `chrome-sandbox` belongs to root. `install.sh` detects this and offers to run `sudo chown root:root …/chrome-sandbox && sudo chmod 4755 …/chrome-sandbox` (once per install or update); to run the unpacked app in place, run the same two commands in its folder.

### Tested

`desktop/installer/windows/test-installer.ps1` and `desktop/installer/unix/test-installer.sh` install into a throw-away folder, update (with the app running on Windows), check that an unrelated folder is refused, and uninstall with and without `--remove-data`. The [[#Releasing|Desktop workflow]] runs them on every platform after packaging. `Uninstall.cmd` deletes itself while it runs; it starts with `(goto) 2>nul` so cmd.exe ends the batch file before the folder disappears (otherwise it reports *The system cannot find the path specified* and exit code 1, which the first CI run caught). The Linux script was also checked by hand with a running app, which the update closed and replaced.

Campaign folders work as in Chrome: *Open campaign folder* shows the system folder picker, files are read and written directly, and *Recent* reopens a folder without picking it again. Chromium refuses some system folders (the home folder itself, system folders); the app then asks you to choose another folder.

Shortcuts (there is no menu bar on Windows and Linux): **F11** fullscreen, **Ctrl + / − / 0** zoom, **F12** developer tools. Links to websites open in the system browser.

## How it works

| File | Contents |
| --- | --- |
| `desktop/main.cjs` | Electron main process: window, `app://` protocol, permissions, external links, single instance, shortcuts |
| `desktop/assetPath.cjs` | Maps request paths to files in `dist/` and refuses paths that leave it (tested in `assetPath.test.mjs`) |
| `desktop/installer/` | Install, update and uninstall scripts (`windows/`, `unix/`) and their smoke tests, copied next to the app when packaging |
| `desktop/icons/` | `icon.ico` (Windows), `icon.icns` (macOS), `icon.png`, generated from `public/favicon.svg` |
| `scripts/package-desktop.mjs` | Runs `@electron/packager`, adds the installer scripts and writes the archive to `release/` |
| `src/app/pwa/desktop.ts` | `isDesktopApp()`: true when the page is served from `app://dungeon-manager` |

- **Origin.** The app is served from the custom scheme `app://dungeon-manager`, registered as *standard* and *secure*. That gives a secure context (needed by the File System Access API) and a fixed origin, so IndexedDB (recent folders) and `localStorage` (settings, layout) survive updates. A `file://` page would have neither.
- **Permissions.** Only `fileSystem`, clipboard and fullscreen requests from the app's own origin are granted; everything else is refused. Electron has no permission prompts of its own, so reopening a recent folder after a restart is granted without a dialog.
- **No service worker.** The files ship with the app and updates come as a new download, so `registerPwa()` (see [[PWA and Release]]) returns early in the desktop app: no service worker, no update notice and no *Install app* button. The *App* section of [[Settings]] says it runs as the desktop app instead.
- **Security.** `contextIsolation`, `sandbox` and no Node integration in the page; no preload script. Navigation away from the app is blocked and opened in the system browser instead.
- **Package contents.** Only `package.json`, `desktop/` (without `installer/` and `icons/`) and `dist/` go into the package (as `resources/app.asar`). All libraries are already bundled into `dist/` by Vite, so no `node_modules` are shipped.

## Building

```sh
npm run desktop        # build, then start the app from the repository (for trying changes)
npm run desktop:dist   # build, then package the app for this system into release/
node scripts/package-desktop.mjs --platform=win32 --arch=x64   # after `npm run build`: another target
```

`release/` holds the unpacked app folder (e.g. `release/Dungeon Manager-win32-x64/`) and the archive. Windows and Linux packages can be built on any system (creating the `.zip` needs `zip` on Linux; Windows and macOS have the tools built in). macOS packages should be built on macOS; the workflow does that.

## Releasing

`.github/workflows/desktop.yml` builds Windows x64, Linux x64 and macOS (arm64 and x64) on their own runners:

- **By hand**: *Actions → Desktop → Run workflow* (available once the workflow is on `main`), then download the archives from the run's *Artifacts*.
- **On pull requests** that change `desktop/`, the packaging script, the workflow or `package.json`: the same build runs as a check, and its archives are downloadable from the run.
- **With a version tag**: `git tag v0.2.0 && git push origin v0.2.0` builds all four and attaches them to a new GitHub release. Bump `version` in `package.json` first; it is part of the archive names.

The packages are **not code-signed**. Signing needs a paid certificate (Windows) or Apple Developer account (macOS); until then the first start shows a warning, see [[#Using it]].

## Icons

`scripts/generate-icons.mjs` (see [[PWA and Release#App icons]]) also renders the desktop icons: a multi-size `.ico` (16–256 px) and `.icns` (16–1024 px), packed by `scripts/iconFormats.mjs`. Re-run it after changing the logo.

## Verified

Checked on Linux (Electron 45) with the packaged app, driving the real GTK folder picker:

- The app loads from `app://dungeon-manager/` as a secure context, without a service worker and without console errors; Settings shows the desktop line.
- *Open campaign folder* → pick a folder → the file tree shows its contents; opening a stat sheet works.
- Creating a folder in the sidebar writes it to disk.
- After quitting and restarting, *Recent* reopens the folder without a prompt, and writing still works.

Windows and macOS packages are built by the workflow; the first run on those systems is still to be checked by hand.

## Related
- [[PWA and Release]]
- [[Tech Stack]]
- [[Getting Started]]
- [[Campaign Vault]]
- [[Settings]]
