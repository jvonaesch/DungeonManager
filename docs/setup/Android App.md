---
tags: [setup, android]
---
# Android App

Back to [[index]] · Code: `android/`, `capacitor.config.json`, `src/features/campaign/fs/nativeFs.ts`, `src/features/campaign/fs/nativeFolder.ts`, `src/features/campaign/nativeRecent.ts`, `src/app/pwa/native.ts`, `.github/workflows/android.yml`

Dungeon Manager as an Android app (APK). It is the same web app, wrapped with **Capacitor** the way the [[Desktop App]] wraps it with Electron: the built `dist/` is bundled inside the APK, so it works offline from the first start and needs no website. The [[Phone Layout]] is what you see on a phone; tablets get the normal layout.

What it adds over the website on Android: **real campaign folders through Android's own folder picker**, which keeps access to the chosen folder across restarts. Phone browsers other than Chrome 132+ cannot do that (see [[Browser Support]]).

## Installing

1. Download the APK: from a GitHub release (`DungeonManager-<version>-android.apk`), or from a run of the **Android** workflow (Actions → Android → the run → Artifacts).
2. Open it on the phone. Android asks once to allow installing apps from that source (the browser or file manager).
3. Updating: the app offers new releases itself and opens Android's installer, see [[Auto Updates#Android]]. By hand: open a newer APK; it installs over the old one and keeps all data, **as long as both were signed with the same key** (see [[#Signing]]). Builds without the signing secrets each use a new throw-away key, so Android refuses to update them ("App not installed" / "package conflicts with an existing package"): uninstall first, which deletes campaigns stored in the app (folders on the phone stay). The releases up to v0.2.3-alpha were all built that way, so the first APK signed with the real key also needs one uninstall; export or *Save as…* app-stored campaigns before.

## Campaign folders

*Open campaign folder* opens the system folder picker (Storage Access Framework, `ACTION_OPEN_DOCUMENT_TREE`). The app takes a **persisted URI permission** for the folder, so it opens again after a restart without asking, and it appears under *Recent*. Removing it from *Recent* also gives the permission back.

- Pick or create a sub-folder, e.g. `Documents/Campaigns/My Campaign`. Android 11+ does not allow picking the storage root or `Download` itself.
- Folders in apps that offer a document provider (Google Drive, Nextcloud, Syncthing-Fork, …) can be picked too, which syncs the campaign with the desktop. Providers differ in what they support (some cannot create files or move them); test with the one you use.
- Everything else is the same as on the desktop: autosave or Ctrl+S, outside changes, undo ([[Documents]]), the layout saved in `.dungeon-manager/` ([[Campaign Vault]]).
- *Save as…* in the campaign menu writes a campaign stored in the app (or the example) into a picked folder, into a sub-folder when the folder is not empty, the same rule as in the browser ([[Browser Support#Save as]]).
- *Export as .zip* opens the system's save dialog (the WebView cannot download files).

How it works: the app-local Capacitor plugin `CampaignFolder` (`android/app/src/main/java/io/github/jvonaesch/dungeonmanager/CampaignFolderPlugin.java`, registered in `MainActivity.java`) picks folders and reads, writes, creates, moves and deletes documents inside them with `DocumentsContract`. `NativeFs` (`fs/nativeFs.ts`) implements `CampaignFs` on top of it, so the rest of the app is unchanged ([[Campaign Vault#Storage backends]]). Binary files (portraits) cross the bridge as base64. Files are created with the MIME type `application/octet-stream`, so providers keep the exact file name. Moves use `renameDocument` within a folder and `moveDocument` across folders, and fall back to copy + delete where a provider can't move. The picked folder's URI is stored in IndexedDB (`nativeRecent.ts`, and `{ kind: 'native' }` for [[Campaign Vault#Reopening on start|reopening on start]]).

Campaigns stored in the app (*Create a campaign*, the example) live in the WebView's private storage (OPFS), as in a browser. They are deleted when the app is uninstalled or its data is cleared, so export or *Save as…* regularly.

## Platform detection

`isNativeApp()` (`src/app/pwa/native.ts`, `Capacitor.isNativePlatform()`) switches:

- no service worker and no install button (`registerPwa.ts`); [[Settings]] say updates come as a new APK;
- `folderSupport()` reports real folders, so the picker shows no browser warning ([[Browser Support]]);
- folder picking, *Save as…* and *Export as .zip* go through the plugin.

System bars: the WebView is laid out between the status and navigation bars (Capacitor's `SystemBars` pads it, because the page does not use `viewport-fit=cover`), so the [[Phone Layout]] needs no safe-area changes.

## Building

CI builds the APK: **Actions → Android → Run workflow**, on pull requests that touch the Android project, and as part of the Release workflow, which attaches it to the release ([[Desktop App#Releasing]]); there it skips the checks, which the Release workflow runs once, before the packages, and the APK then packages that check's build (`dist-artifact`) instead of building the web app again. On pull requests the CI workflow runs the checks, so the Android workflow only builds; a run by hand runs them first ([[Tooling#CI]]). An APK that is not built for a release (by hand, pull requests) has the version name `unstable`, which the updater counts as older than every release ([[Auto Updates#Android]]); a release APK has its tag's version.

Locally you need JDK 21 and the Android SDK (Android Studio installs both):

```sh
npm run android:sync     # npm run build + copy dist/ into android/
npm run android:open     # opens the project in Android Studio (run it on a phone or emulator from there)
cd android && ./gradlew assembleDebug   # or build the APK on the command line
```

`android/app/src/main/assets/public` (the copied `dist/`) and the generated Capacitor files are git-ignored; run `android:sync` after every web change.

Versions (`android/app/build.gradle` reads both from the environment):

- **Version code** (`APP_VERSION_CODE`, Android only installs a higher one over a lower one): the workflow sets the minutes since 2020-01-01, so every CI build is newer than every earlier one, whether it came from the Android or the Release workflow. Run numbers would not do: each workflow counts its own, and a called workflow gets its caller's. Local builds use 1.
- **Version name** (`APP_VERSION_NAME`, shown in Android's app info and in the APK's file name): `package.json`'s version. In a release that is the tag: the Release workflow passes it as `version` and the workflow sets it before building (`v0.2.3-alpha` → `0.2.3-alpha`, see [[Desktop App#Releasing]]).

Capacitor 8 is used because Capacitor 9's CLI needs Node 24, while the project and CI run Node 22.

### Signing

| Secrets set | APK |
| --- | --- |
| None | Debug build, signed with a key the runner makes up. Fine for trying it out; every build needs a fresh install. The run shows a warning (annotation and job summary). |
| All four below | Release build signed with your key. New APKs install over old ones. |

Create a key once and keep the file and passwords safe (losing it means users must uninstall to update):

```sh
keytool -genkeypair -v -keystore dungeon-manager.keystore -alias dungeon-manager -keyalg RSA -keysize 4096 -validity 10000
base64 -w0 dungeon-manager.keystore   # on Windows: [Convert]::ToBase64String([IO.File]::ReadAllBytes("dungeon-manager.keystore"))
```

`keytool` comes with any JDK, including the one inside Android Studio (`C:\Program Files\Android\Android Studio\jbr\bin\keytool.exe` on Windows). It asks for a keystore password; with the default PKCS12 keystore the key password is the same one.

Never commit the keystore: `*.keystore` and `*.jks` are git-ignored. A keystore that was ever pushed to the public repository should be replaced with a new one (it stays in the git history).

Then add the repository secrets (Settings → Secrets and variables → Actions → New repository secret): `ANDROID_KEYSTORE_BASE64` (the base64 text), `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS` (`dungeon-manager`) and `ANDROID_KEY_PASSWORD` (the same password again for PKCS12). `android/app/build.gradle` reads them from the environment; nothing secret is in the repository, which is public, so never commit the keystore. The Release workflow passes the secrets on (`secrets: inherit`); runs from pull requests of forks don't get them and build the debug APK.

To check which key an APK has: `keytool -printcert -jarfile DungeonManager-<version>-android.apk` (or `apksigner verify --print-certs`); two APKs update each other only when the certificate fingerprints match.

## Icons

`scripts/generate-icons.mjs` also renders the launcher icons in `android/app/src/main/res/mipmap-*/` (square, round and the adaptive icon's foreground layer) from `public/favicon.svg`; the adaptive background colour is `values/ic_launcher_background.xml` (`#151A22`, the dark background). The launch screen shows the logo on that colour.

## Needs a real device

Not testable in CI, to check by hand on a phone:

- picking a folder, creating, renaming, moving and deleting files in it, portraits;
- reopening the last folder after the app was closed, and *Recent*;
- a folder in a cloud provider (Drive, Nextcloud);
- *Export as .zip* and *Save as…*;
- campaigns stored in the app (needs writable OPFS in the Android WebView);
- status bar and navigation bar spacing, the keyboard over text fields, the back button.

## Login deep link

The app handles `io.github.jvonaesch.dungeonmanager://oauth` (`OAuthPlugin`, intent filter in the manifest): the way an extension's online login (Spotify) comes back from the system browser. See [[OAuth Login]].

## Not done yet

- Play Store release (signing with an upload key, an `.aab` bundle, a store listing). See [[Mobile Rollout#Step 3: a store app (optional, later)]].
- iOS (needs a Mac and an Apple developer account, and security-scoped bookmarks instead of SAF).

## Related
- [[Auto Updates]]
- [[Mobile Rollout]]
- [[Phone Layout]]
- [[Desktop App]]
- [[Campaign Vault]]
- [[Browser Support]]
- [[PWA and Release]]
- [[Tech Stack]]
