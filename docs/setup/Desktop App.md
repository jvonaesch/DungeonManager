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

1. Download the archive for your system (see [[#Releasing]]) and unpack it anywhere, e.g. `C:\Users\<you>\Apps\`.
   - Windows: `DungeonManager-<version>-win32-x64.zip`, start `Dungeon Manager.exe`. Windows SmartScreen may warn on first start because the app is not code-signed: *More info → Run anyway*.
   - Linux: `DungeonManager-<version>-linux-x64.tar.gz`, start `dungeon-manager`.
   - macOS: `DungeonManager-<version>-darwin-arm64.zip` (Apple silicon) or `-x64` (Intel). The app is not signed, so the first start needs *right-click → Open → Open* (or `xattr -cr "Dungeon Manager.app"`).
2. Optionally pin it to the taskbar / dock or create a shortcut.
3. **Updating**: unpack the new version over or next to the old one. Settings, recent campaigns and the roll history live in the user profile, not in the app folder, so they carry over:
   - Windows `%APPDATA%\Dungeon Manager`, Linux `~/.config/Dungeon Manager`, macOS `~/Library/Application Support/Dungeon Manager`.

Campaign folders work as in Chrome: *Open campaign folder* shows the system folder picker, files are read and written directly, and *Recent* reopens a folder without picking it again. Chromium refuses some system folders (the home folder itself, system folders); the app then asks you to choose another folder.

Shortcuts (there is no menu bar on Windows and Linux): **F11** fullscreen, **Ctrl + / − / 0** zoom, **F12** developer tools. Links to websites open in the system browser.

## How it works

| File | Contents |
| --- | --- |
| `desktop/main.cjs` | Electron main process: window, `app://` protocol, permissions, external links, single instance, shortcuts |
| `desktop/assetPath.cjs` | Maps request paths to files in `dist/` and refuses paths that leave it (tested in `assetPath.test.mjs`) |
| `desktop/icons/` | `icon.ico` (Windows), `icon.icns` (macOS), `icon.png`, generated from `public/favicon.svg` |
| `scripts/package-desktop.mjs` | Runs `@electron/packager` and writes the archive to `release/` |
| `src/app/pwa/desktop.ts` | `isDesktopApp()`: true when the page is served from `app://dungeon-manager` |

- **Origin.** The app is served from the custom scheme `app://dungeon-manager`, registered as *standard* and *secure*. That gives a secure context (needed by the File System Access API) and a fixed origin, so IndexedDB (recent folders) and `localStorage` (settings, layout) survive updates. A `file://` page would have neither.
- **Permissions.** Only `fileSystem`, clipboard and fullscreen requests from the app's own origin are granted; everything else is refused. Electron has no permission prompts of its own, so reopening a recent folder after a restart is granted without a dialog.
- **No service worker.** The files ship with the app and updates come as a new download, so `registerPwa()` (see [[PWA and Release]]) returns early in the desktop app: no service worker, no update notice and no *Install app* button. The *App* section of [[Settings]] says it runs as the desktop app instead.
- **Security.** `contextIsolation`, `sandbox` and no Node integration in the page; no preload script. Navigation away from the app is blocked and opened in the system browser instead.
- **Package contents.** Only `package.json`, `desktop/` and `dist/` go into the package (as `resources/app.asar`). All libraries are already bundled into `dist/` by Vite, so no `node_modules` are shipped.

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
