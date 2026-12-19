---
tags: [setup, release]
status: experimental
---
# Auto Updates

Back to [[index]] · Code: `desktop/updater.cjs`, `desktop/updateCore.cjs`, `scripts/update-manifest.mjs`, `scripts/generate-update-key.mjs`, `src/app/pwa/apkUpdate.ts`, `src/app/pwa/ApkUpdateNotice.tsx`, `android/app/src/main/java/io/github/jvonaesch/dungeonmanager/AppUpdatePlugin.java`, `.github/workflows/release.yml`

Status: experimental. How each version of the app finds and installs a new release, and always asks first.

| | Where it looks | What it installs | Trust |
| --- | --- | --- | --- |
| Website / PWA | The service worker | New app files, after *Reload* | Same website (HTTPS) |
| [[Desktop App]] | GitHub releases → `update-manifest.json` | The setup wizard (Windows) or the archive's `install.sh` (Linux, macOS) | Ed25519 signature on the manifest, SHA-256 per file |
| [[Android App]] | GitHub releases → the `.apk` asset | The APK, through Android's own installer | Android's APK signature check (same key), SHA-256 from GitHub |

The website keeps its own prompt, see [[PWA and Release#Updates]].

## One-time setup

You do these by hand. Nothing secret goes into the repository, so it can stay public (it already is).

1. **Android signing key**: the four `ANDROID_KEY*` secrets, see [[Android App#Signing]]. Without them each APK has a new throw-away key and Android refuses to install it over the old one, so the in-app update fails at the last step.
2. **Update signing key** for the desktop app: run `node scripts/generate-update-key.mjs` once on your computer.
   - It writes the **public key** to `desktop/update-public-key.pem`. Commit it: the app ships it and only accepts manifests signed by its private key.
   - It writes the **private key** to `dungeon-manager-update-signing-key.pem` in your home folder, outside the repository (`--out=<file>` for another place; it refuses any path inside the repository). `*signing-key*.pem` is git-ignored as a second guard. Add its whole text, including the BEGIN/END lines, as the repository secret **`UPDATE_SIGNING_KEY`** (*Settings → Secrets and variables → Actions → New repository secret*). Keep a copy in your password manager, then delete the file.
   - Running it again refuses to replace the public key (`--force` overrides). A new key locks out every installed copy that has the old one; those need one manual update.
3. **Release as usual** ([[Desktop App#Releasing]]). Updates reach installed apps from the first release that has both the manifest (needs the secret) and the public key in the app (needs the commit). Copies installed before that need one manual update.

### Secrets and open source

- The private keys live only in GitHub Actions secrets. The repository holds the public key only, which is meant to be public.
- GitHub gives no secrets to workflows that run for pull requests from forks. No workflow uses `pull_request_target`. Signing happens only in the Release workflow, which runs on tag pushes and by hand: both need write access.
- Whoever has the private update key, or write access to the repository, can publish an update that every installed copy accepts. Give write access only to people you trust, and keep a backup of the keys (if lost, users have to update by hand once).

## Manifest

The **Release** workflow runs `scripts/update-manifest.mjs` after building. It writes two more release assets:

- `update-manifest.json`: version, tag, date, release notes link, and one entry per target (`win32-x64`, `linux-x64`, `darwin-arm64`, `darwin-x64`, `android`) with file name, download URL, SHA-256 and size. Windows lists the setup wizard, not the zip.
- `update-manifest.json.sig`: the Ed25519 signature of the manifest's exact bytes, base64.

Without the `UPDATE_SIGNING_KEY` secret the step is skipped with a warning and the release is published as before, without a manifest.

## Desktop

`desktop/updater.cjs`, started from `main.cjs`:

1. About 8 seconds after start, it asks the GitHub API for the latest releases. It takes the newest that has a manifest; drafts are skipped and pre-releases count, since all releases so far are pre-releases.
2. If that version is newer than the app's (`app.getVersion()`), it downloads the manifest and signature and checks the signature with `desktop/update-public-key.pem`. Anything that fails stays silent, and the next start tries again. A version that is no version number, such as `unstable` (builds that are not a release, [[Desktop App#Releasing]]), counts as older than every release, so it is always offered the latest one (`compareVersions` in `updateCore.cjs`; the Android updater uses the same rule in `src/app/pwa/version.ts`).
3. A dialog says *Dungeon Manager X is available*, with **Update now**, **What's new** (opens the release page), **Later** (asks again next start) and **Skip this version** (stored in `update-state.json` in the user profile).
4. *Update now* downloads the package into the temp folder, with progress on the taskbar icon, and checks size and SHA-256 against the manifest.
5. *Restart now* or *When I quit*: the app saves open files, quits, and a detached installer takes over:
   - **Windows** (setup wizard or `Install.cmd` installs): the new setup runs with `/SILENT /SUPPRESSMSGBOXES /DIR=<this folder>` (and `/ALLUSERS` when the app is in Program Files, which shows the admin prompt). `/Relaunch=1` makes the setup start the app again (a `[Run]` entry in `DungeonManager.iss`).
   - **Linux, macOS** (installed with `install.sh`): the archive is unpacked and its `install.sh --quiet --launch --dir <this folder>` replaces the install and starts the app.
6. **Handoff**: the installer does not start straight from the quitting app. A small helper script (`installScript()` in `updateCore.cjs`, also saved next to the download as `run-update.ps1` / `run-update.sh`) is started **before** the app quits, and *Restart now* only quits once the helper has written its first line to `update.log`; otherwise it shows an error with Retry and the release page. The helper waits up to 60 s for the app to exit, and then until no process runs from the install folder any more (Electron's GPU, renderer and crash-handler processes can keep files locked, which makes a silent Setup give up). Then it runs the installer with a 10-minute limit and logs its steps (the installer's own log is `install.log`).
   - **Windows**: processes the app starts itself are killed together with it when it quits. On a real PC the helper (and before that Setup itself) vanished the moment the app closed, without writing a line. So the app runs a short PowerShell that asks **WMI** (`Win32_Process.Create`) to start the helper: a process created that way belongs to Windows, not to the app. Both are passed inline (`-EncodedCommand`), so no execution policy applies.
7. **Portable copies** (run from an unpacked folder, without `version.txt` or `unins000.exe`), and Linux systems that restrict user namespaces ([[Desktop App#Linux sandbox]], where an update needs sudo), get **Open download page** instead.

**Time limits** (`LIMITS` in `updateCore.cjs`). A check on start stays silent on errors. Once you chose *Update now*, every failure shows a dialog with **Retry**, **Open release page** (install by hand) and **Close**.

| Step | Limit |
| --- | --- |
| GitHub API, manifest, signature | 15 s each |
| Download: no data | 30 s |
| Whole download | 15 min |
| Unpacking (Linux, macOS) | 2 min |
| Old app exiting before the installer starts | 30 s |
| Installer (Setup or `install.sh`) | 10 min, then it is stopped and the failure shown |

**Logs** for tracing a failed update:

| File | Written by |
| --- | --- |
| `updater.log` in the user profile (`%APPDATA%\dungeon-manager`, `~/.config/dungeon-manager`, `~/Library/Application Support/dungeon-manager`) | The app: offer, download, helper started (with its process id) or not, quitting |
| `update.log` in the temp folder's `dungeon-manager-update` (`%TEMP%\dungeon-manager-update` on Windows) | The helper: started, installer started, finished or the reason it failed |
| `install.log` next to it | Inno Setup on Windows, `install.sh` output elsewhere |

A new download keeps the logs of the previous attempt as `*.old.log`.

The updater is off when the app runs from the repository (`npm run desktop`), when `desktop/update-public-key.pem` is missing, or with the environment variable `DUNGEON_MANAGER_NO_UPDATE=1`.

Saving before quitting: the page exposes `window.__dungeonManagerFlush` in the desktop app (`registerPwa.ts`), which the main process calls. The same change fixes closing with unsaved changes when autosave is off: Electron silently ignored the close button there, and now asks *Save and close / Close without saving / Cancel*.

## Android

`src/app/pwa/apkUpdate.ts` with the app-local plugin `AppUpdate` (`AppUpdatePlugin.java`, registered in `MainActivity.java`):

1. On start (`registerPwa()`), it reads the installed version name (`getInfo`) and asks the GitHub API for the latest releases. The newest non-draft release with a `…-android.apk` that is newer becomes the offer. Silent when offline or rate-limited.
2. A notice at the bottom says *Dungeon Manager X is available* with **Update**, **Skip** (remembered in `localStorage`) and ✕ (later).
3. *Update* downloads the APK natively into the app cache, with progress in the notice (percent and MB), and checks the SHA-256 that GitHub reports for the asset (`digest`), when there is one.
4. It saves open files, then copies the APK into an Android **PackageInstaller session** and commits it. Android shows its confirmation dialog; the result comes back as `installStatus` events (`confirm`, `success`, `cancelled`, `failure` with a reason such as "signed with a different key"). The first time, Android needs **Install unknown apps** allowed for Dungeon Manager: the app opens that setting, and the notice asks to allow it and tap **Install** again.
   - The first version opened the installer with `ACTION_VIEW` on a `FileProvider` link instead. Android kills the app to replace it while its installer may still read that link, and on recent Android versions the installer then spun on *Installing…* forever. The session holds its own copy of the APK, so that cannot happen.
5. Android installs the APK over the app only when it is signed with the same key, so the signing key is what makes this safe. The manifest's signature is not checked on Android.

**Time limits** (`LIMITS` in `apkUpdate.ts`; every step ends in a visible error with *Retry* and a link to the release page, never an endless spinner):

| Step | Limit |
| --- | --- |
| Connecting / no data on the connection (native) | 15 s / 20 s |
| No download progress (web) | 30 s |
| Whole download | 5 min native, 6 min web |
| Saving open files first | 5 s, then the install goes ahead |
| Handing the APK to Android | 30 s |
| Android's first answer after the handover | 30 s (the confirmation dialog itself waits for the user) |

Needs `REQUEST_INSTALL_PACKAGES` in `AndroidManifest.xml`. That is fine for a sideloaded APK; a Play Store build would update through the store instead and should drop it.

## Not tested yet

Unit tests cover version order, the manifest, signature checks, install kinds and commands, and the Android notice. A real update still needs checking by hand on each system (see `todo.md`): Windows setup and script installs, Linux, macOS, and Android on a phone.

## Related
- [[Desktop App]]
- [[Android App]]
- [[PWA and Release]]
- [[Settings]]
