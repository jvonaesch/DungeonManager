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

On **Windows**, the easiest way is the **setup wizard** `DungeonManager-<version>-win32-x64-setup.exe`: double-click it and follow the steps, see [[#Setup wizard]].

Every archive is also both a **portable app** and a script **installer**. Download the archive for your system (see [[#Releasing]]) and unpack it, then either:

- **run it in place**: start `Dungeon Manager.exe` (Windows), `dungeon-manager` (Linux) or `Dungeon Manager.app` (macOS) straight from the unpacked folder, or
- **install it** with the script in the folder, see [[#Installing]]. The installer copies the app into the apps folder as `DungeonManager`, adds a menu entry and an uninstall script, and updates an existing install.

| System | Archive | First start |
| --- | --- | --- |
| Windows | `DungeonManager-<version>-win32-x64-setup.exe` (wizard) or `-win32-x64.zip` (portable / script) | SmartScreen may warn because the app is not code-signed: *More info → Run anyway* |
| Linux | `DungeonManager-<version>-linux-x64.tar.gz` | See [[#Linux sandbox]] on Ubuntu 23.10 and newer |
| macOS | `DungeonManager-<version>-darwin-arm64.zip` (Apple silicon) or `-x64` (Intel) | Not signed: *right-click → Open → Open*, or install with the script, which lifts the block |

Settings, layout, recent campaigns and the roll history live in the user profile, not in the app folder, so they survive updates and reinstalls: Windows `%APPDATA%\dungeon-manager`, Linux `~/.config/dungeon-manager`, macOS `~/Library/Application Support/dungeon-manager`. Campaign folders are your own folders and are never touched by installing, updating or uninstalling.

### Global library

The **global library** ([[Library]]: features, spells, stat sheets, random tables) is kept in files in a `library` folder **next to the app's executable** (the installation folder, e.g. `DungeonManager/library/dm-spell-library.json`), so it travels with a portable copy and is shared by all campaigns. If that folder cannot be written (an app in *Program Files*, a macOS `.app` bundle, a development run) the `library` folder of the user profile is used instead. A global library from before (kept in the app's local storage) is read once and then written to the file. The page reaches the files through `desktop/preload.cjs` (`window.dungeonManagerDesktop`) and `ipcMain` handlers in `desktop/main.cjs`; `desktop/libraryFiles.cjs` does the file work. It writes through a temporary file named with the process id and renames it over the library; Windows refuses that rename (`EPERM`, `EBUSY`, `EACCES`) while another process holds the file open (a second app window during an update or install, a virus scanner, a sync tool), so it retries a few times and then writes the file in place. A write that still fails is dropped instead of throwing: an uncaught exception in the main process shows Electron's error dialog. The script installers carry the `library` folder over when they update an installation, and the setup wizard leaves it alone. The Android app has no installation folder; it keeps the global library in the app's own storage.

## Setup wizard

Windows gets a classic installer, `DungeonManager-<version>-win32-x64-setup.exe`, built with [Inno Setup](https://jrsoftware.org/isinfo.php) from `desktop/installer/windows/DungeonManager.iss`.

- **Pages**: install for *me only* (default, no administrator rights) or *all users*, install folder (`%LOCALAPPDATA%\Programs\DungeonManager`, or `C:\Program Files\DungeonManager` for all users), desktop shortcut (optional), progress, and *Launch Dungeon Manager* at the end.
- **Shortcuts**: Start menu entry, optional desktop shortcut, and an entry in *Settings → Apps* with the app icon.
- **Updating**: run the setup of a newer version. It finds the existing install by its fixed `AppId`, keeps the folder and shortcuts, offers to close a running Dungeon Manager (open files autosave, see [[Documents]]), and replaces `resources\` and `locales\` completely so no old files remain.
- **Uninstalling**: *Settings → Apps → Dungeon Manager*, or the Start menu's *Apps* settings. The uninstaller asks whether to delete the settings too (kept by default); campaign folders are never touched.
- **Script installs**: running the setup over an install made with `Install.cmd` takes it over: the old script files and its *Apps* entry are removed.
- **Silent install** for scripting: `…-setup.exe /VERYSILENT /SUPPRESSMSGBOXES [/DIR="C:\path"] [/TASKS=desktopicon]`, uninstall with `"<install folder>\unins000.exe" /VERYSILENT`.

**Building it**: `npm run desktop:dist` on Windows builds the setup next to the zip when the Inno Setup compiler is installed (found via the `ISCC` environment variable, the default `Inno Setup 6` / `Inno Setup 7` folders, or `PATH`); without it only the zip is built. Inno Setup is a free Windows build tool, not an npm package. The Desktop workflow installs it on the Windows runner and tests the setup with `desktop/installer/windows/test-setup.ps1` (silent install, update with the app running, uninstall). Every wait in that test has a time limit (3 minutes per Setup run, 2 for the uninstaller, 10 for the whole step): a Setup that never returns fails the test and prints its Inno Setup log instead of holding the runner. The test runs on pull requests and on runs by hand, not in the Release workflow, see [[#Releasing]].

## Installing

Script installers for every system (on Windows an alternative to the [[#Setup wizard]]). The scripts sit next to the app in the unpacked folder (`desktop/installer/` in the repository; `@VERSION@` is filled in when packaging). None needs administrator rights.

| | Windows | Linux | macOS |
| --- | --- | --- | --- |
| Install / update | double-click `Install.cmd` | `./install.sh` | double-click `Install.command` (or `sh install.sh`) |
| Installs to | `%LOCALAPPDATA%\Programs\DungeonManager` | `~/.local/share/DungeonManager` | `/Applications/DungeonManager` (`~/Applications/DungeonManager` if `/Applications` isn't writable) |
| Shortcuts | Start menu, desktop (new installs), *Settings → Apps* entry | Application menu entry, `~/.local/bin/dungeon-manager` | Launchpad finds the app |
| Uninstall | *Settings → Apps → Dungeon Manager*, or `Uninstall.cmd` in the install folder | `uninstall.sh` in the install folder | `Uninstall.command` / `uninstall.sh` in the install folder |

**Updating**: installed copies offer new releases themselves, see [[Auto Updates#Desktop]]. By hand: download the new version, unpack it and run its install script again. The installer sees the existing install (`version.txt` in the install folder), says *Updating Dungeon Manager 0.1.0 → 0.2.0*, closes a running Dungeon Manager after asking (open files autosave, see [[Documents]]), and replaces the app files. It copies into `DungeonManager.new` first, so a failed copy leaves the old install working. On Windows a desktop shortcut you deleted stays deleted.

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

Campaign folders work as in Chrome: *Open campaign folder* shows the system folder picker, files are read and written directly, and *Recent* reopens a folder without picking it again. The campaign that was open when the app was quit opens again on the next start ([[Campaign Vault#Reopening on start]]). Chromium refuses some system folders (the home folder itself, system folders); the app then asks you to choose another folder.

Shortcuts (there is no menu bar on Windows and Linux): **F11** fullscreen, **Ctrl + / − / 0** zoom, **F12** developer tools. Links to websites open in the system browser.

## How it works

| File | Contents |
| --- | --- |
| `desktop/main.cjs` | Electron main process: window, `app://` protocol, permissions, external links, single instance, shortcuts |
| `desktop/updater.cjs`, `desktop/updateCore.cjs` | Auto-updater: checks GitHub releases on start, verifies the signed manifest, installs after asking ([[Auto Updates]]); `update-public-key.pem` is its key |
| `desktop/assetPath.cjs` | Maps request paths to files in `dist/` and refuses paths that leave it (tested in `assetPath.test.mjs`) |
| `desktop/installer/` | Install, update and uninstall scripts (`windows/`, `unix/`) and their smoke tests, copied next to the app when packaging; `windows/DungeonManager.iss`, the setup wizard |
| `desktop/icons/` | `icon.ico` (Windows), `icon.icns` (macOS), `icon.png`, generated from `public/favicon.svg` |
| `scripts/package-desktop.mjs` | Runs `@electron/packager`, adds the installer scripts and writes the archive to `release/` |
| `src/app/pwa/desktop.ts` | `isDesktopApp()`: true when the page is served from `app://dungeon-manager` |

- **Origin.** The app is served from the custom scheme `app://dungeon-manager`, registered as *standard* and *secure*. That gives a secure context (needed by the File System Access API) and a fixed origin, so IndexedDB (recent folders) and `localStorage` (settings, layout) survive updates. A `file://` page would have neither.
- **Permissions.** Only `fileSystem`, clipboard and fullscreen requests from the app's own origin are granted; everything else is refused. Electron has no permission prompts of its own, so reopening a recent folder after a restart is granted without a dialog.
- **No service worker.** The files ship with the app and updates come as a new download, so `registerPwa()` (see [[PWA and Release]]) returns early in the desktop app: no service worker, no update notice and no *Install app* button. The *App* section of [[Settings]] says it runs as the desktop app instead.
- **Unsaved changes.** With autosave off, closing the window with unsaved changes asks *Save and close / Close without saving / Cancel* (Electron would otherwise ignore the close silently).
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

- **By hand**: *Actions → Desktop → Run workflow*, then download the packages from the run's *Artifacts*. Each artifact is the package file itself (`…-win32-x64-setup.exe`, `…-win32-x64.zip`, `…-linux-x64.tar.gz`, `…-darwin-arm64.zip`, `…-darwin-x64.zip`), uploaded with `archive: false`, so there is no extra zip around it.
- **On pull requests** that change `desktop/`, the packaging script, the workflow or `package.json`: the same build and the installer smoke tests run as a check, and its archives are downloadable from the run. Lint, format, unit tests and the web build run once in the CI workflow, not again per package; a run by hand runs them once in a `test` job before packaging ([[Tooling#CI]]).
- **As a GitHub release, by hand**: the separate **Release** workflow (`.github/workflows/release.yml`). *Actions → Release → Run workflow* with a new **tag** (e.g. `v0.2.0`), an optional **title** and **prerelease** (on by default). It builds all packages by calling the Desktop workflow and the APK by calling the Android workflow ([[Android App#Building]]), then creates the tag on the built commit and publishes the release with every package attached. To keep releases fast, the Release workflow calls both with `skip-tests: true`: the checks (audit, lint, format, mandatory tests, build) run once in a `check` job *before* the package jobs, which `need` it and package its build (artifact `web-dist`) instead of each building the web app again; they only package, and the installer smoke tests (including the setup wizard test) are left to the Desktop runs on pull requests and by hand. Run *Actions → Desktop → Run workflow* before a release if `desktop/` changed without a pull request. Every package job stops after 30 minutes at most.
- **As a GitHub release, with a version tag**: `git tag v0.2.0 && git push origin v0.2.0` runs the Release workflow too; tags with a `-` (e.g. `v0.2.0-beta.1`) become pre-releases.
- **Update manifest**: with the `UPDATE_SIGNING_KEY` secret, the release also gets the signed `update-manifest.json` that installed apps update from, see [[Auto Updates]].
- **Release notes** come from `.github/release-notes/<tag>.md` when that file exists, else from `release-notes.md` (see [[#Release notes]]), otherwise GitHub generates them from the merged PRs.
- **Version from the tag**: the Release workflow passes its tag to the Desktop and Android workflows (input `version`), which set it as the version (`npm version`, `v0.2.0` → `0.2.0`) before building. The packages, their file names (`DungeonManager-0.2.0-…`), the installers and the APK's version name therefore always match the tag, even when `package.json` was not bumped; still bump it after a release so local builds show the right version. Builds that are **not** a release (runs by hand, pull requests) get the version `unstable` (`npm pkg set version=unstable`; file names `DungeonManager-unstable-…`): the updaters treat a version that is no version number as older than every release ([[Auto Updates]]), so an unstable build is always offered the latest release. Its numeric fields (Windows file and product version, macOS build number) fall back to `0.0.0` (`scripts/package-desktop.mjs`); the app itself reports `unstable`, since Electron reads `package.json`. Windows version resources only hold numbers, so for a pre-release tag such as `v0.2.0-beta.1` the file version of the `.exe` and the setup is `0.2.0` while names and texts keep the full version.

Releases: **v0.1.0** (alpha, pre-release), notes in `.github/release-notes/v0.1.0.md`.

The packages are **not code-signed**. Signing needs a paid certificate (Windows) or Apple Developer account (macOS); until then the first start shows a warning, see [[#Using it]].

## Release notes

`release-notes.md` in the repository root holds the notes of the **next** release, written while the work happens (rule in `CLAUDE.md`, so every Claude session keeps it current). Its first line `<!-- release-notes-base: <tag> -->` names the latest release the notes were started after. Nothing has to be cleared at release time: once the new tag exists, the base no longer equals the latest tag (`git describe --tags --abbrev=0`), so the file is **recognisably old**, and the next session that makes a change clears everything below the `## Notes` heading (the comment above it stays, and so does the heading, so the new notes are ready right away), sets the base to the new tag and starts over. That keeps the notes to what is actually different between two releases: a change made and undone, or reworked, within one release appears once in its final form or not at all.

The Release workflow publishes the text below `## Notes` as the release description (when it has any, and no `.github/release-notes/<tag>.md` exists). Before releasing, check that the base is the previous release; if the file is stale, the notes are of the wrong release and must be rebuilt from the changes since that tag (`git log <tag>..HEAD`) first.

## Icons

`scripts/generate-icons.mjs` (see [[PWA and Release#App icons]]) also renders the desktop icons: a multi-size `.ico` (16–256 px) and `.icns` (16–1024 px), packed by `scripts/iconFormats.mjs`. Re-run it after changing the logo.

## Verified

Checked on Linux (Electron 45) with the packaged app, driving the real GTK folder picker:

- The app loads from `app://dungeon-manager/` as a secure context, without a service worker and without console errors; Settings shows the desktop line.
- *Open campaign folder* → pick a folder → the file tree shows its contents; opening a stat sheet works.
- Creating a folder in the sidebar writes it to disk.
- After quitting and restarting, *Recent* reopens the folder without a prompt, and writing still works.

Windows and macOS packages are built by the workflow; the first run on those systems is still to be checked by hand.

## Online logins

An extension's login opens the system browser and comes back through a short-lived listener on `127.0.0.1` (`desktop/oauthLoopback.cjs`). See [[OAuth Login]].

## Related
- [[Auto Updates]]
- [[PWA and Release]]
- [[Tech Stack]]
- [[Getting Started]]
- [[Campaign Vault]]
- [[Settings]]
- [[Mobile Rollout]]
- [[Android App]]
