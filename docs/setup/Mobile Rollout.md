---
tags: [setup, decisions]
status: planned
---
# Mobile Rollout

Back to [[index]] · Code: none yet (touches `src/App.tsx`, `src/app/layout/`, `src/styles/`, `src/features/campaign/fs/`)

Status: partly built. This page explores how Dungeon Manager could reach phones and tablets: first as a **mobile-friendly website / PWA**, later possibly as a **store app**. The phone layout of step 1 is built (see [[Phone Layout]]), and so is the Android part of step 3 as an APK outside the Play Store (see [[Android App]]); touch input, the rest of step 2 and store releases are planned. The remaining roadmap items are in the *Suggested* section of `todo.md` (prefixed `Mobile:`).

Researched in December 2026. Browser support changes quickly, so re-check the facts marked with a source before starting.

## Summary

| Step | What | Effort | Result |
| --- | --- | --- | --- |
| 1 | Responsive layout and touch input | Medium (about 1 to 2 weeks) | The website and PWA are usable on phones and tablets |
| 2 | Campaign storage on mobile: real folders on Android Chrome, browser storage plus import/export elsewhere | Small to medium (a few days) | Campaigns can be created and edited on every mobile browser |
| 3 | Optional: store app with **Capacitor** | Medium (1 to 2 weeks plus store setup) | Play Store / App Store app with real folder access on iOS too |

Recommendation: do steps 1 and 2 as the "mobile web" rollout. The app is already an offline PWA ([[PWA and Release]]), so installing it on a phone works today. Only start step 3 if store presence or folder access on iOS turns out to matter, because it adds signing, store review and yearly fees.

## Where the app stands today

Checked with Playwright on an iPhone 13 profile (390 px wide), production build:

- **No horizontal overflow**, and the views themselves reflow well: with the sidebar collapsed, the [[Stat Sheet View]] stacks its ability tiles in three columns and is readable (`screenshots/mobile-today-stat-sheet.png` in the project files).
- **The sidebar takes almost the whole width** when open, and the canvas next to it is squeezed to a sliver (`mobile-today-sidebar-open.png`). It is a fixed column, not an overlay, and it stays open after opening a file.
- **The toolbar** permanently uses about 70 px on the left.
- **The PWA notice** covers content at the bottom.
- Only the [[Dice Roller]] has a breakpoint (`@media (width < 900px)` in `dice-roller.css`); the rest of the CSS has none.
- `index.html` already has a correct `viewport` meta tag, and the manifest, icons (including `apple-touch-icon` and a maskable icon) and offline caching are done.

## Step 1: layout and touch

### Layout

Built in December 2026, with floating buttons instead of a bottom bar as the user asked: see [[Phone Layout]]. The original plan:

A **phone layout** below roughly 700 px width, switched with a media query plus a small `useMediaQuery` hook where the React tree must differ:

| Desktop | Phone |
| --- | --- |
| Toolbar column on the left | A bottom bar (sidebar, dice, settings), respecting `env(safe-area-inset-bottom)` |
| Sidebar column | A full-height **drawer** over the canvas that closes after a file is opened |
| [[Canvas and Tiles\|dockview tiles]] with splits | **One view at a time**: the open tabs as a tab strip or a "open files" list; no splits. Keep dockview for tablets and desktop |
| Hover-only affordances (tab close buttons, row actions) | Always visible, or in a `…` menu |
| Dialogs ([[Settings]], confirm) | Full-screen sheets |

The dockview layout is saved per campaign (`.dungeon-manager/workspace.json`, see [[Campaign Vault]]). The phone layout should not overwrite it: keep the phone's list of open files separately (for example in `localStorage`), so opening the same campaign on the desktop still shows the desktop layout.

Tablets (≥ 700 px, landscape iPad / Android tablet) can keep today's layout with bigger touch targets; a split of two tiles fits a GM screen well there.

Add `viewport-fit=cover` to the viewport tag and pad the bars with `env(safe-area-inset-*)` so the installed PWA doesn't sit under the notch or the home indicator. (Tried and removed again: some Android browsers then report the status bar as a top inset below their address bar, see [[Phone Layout]].)

### Touch

| Today | On touch |
| --- | --- |
| Right-click context menus in the file tree and tabs | Long-press opens the same menu (`pointerdown` timer, `contextmenu` also fires on Android), plus a visible `…` button per row |
| Native HTML drag & drop to move files and to drag a stat sheet onto an [[Initiative View]] | HTML5 drag & drop does not work with touch on iOS and is unreliable on Android. Add a *Move to…* menu item and an *Add to initiative…* picker instead of making drag work |
| Initiative reordering | `@dnd-kit/core` (already in the stack) supports touch sensors; enable the touch/pointer sensor with a small delay so scrolling still works |
| Keyboard shortcuts (F2, Delete, arrows) | Menu items cover the same actions |
| Number inputs with spin buttons (HP, temp HP) | `inputmode="numeric"`, bigger +/- buttons |
| Small icon buttons | At least 44 × 44 px targets under `(pointer: coarse)` |

Use `@media (pointer: coarse)` / `(hover: none)` for touch styling rather than width alone, since tablets with keyboards and touch laptops exist. All new transitions use `var(--duration)` as everywhere else ([[Visual Style]]).

### Testing

Add unit tests for the new hooks (`*.test.ts`), and check the layout by hand with Chrome DevTools device mode plus at least one real Android phone and one iPhone, installed as a PWA. A real device matters for safe areas, the on-screen keyboard and long-press.

## Step 2: campaign folders on mobile

The [[Campaign Vault]] is built on the File System Access API. Support on mobile, as of December 2026:

| Browser | `showDirectoryPicker` (read/write folders) | Origin private file system (OPFS) |
| --- | --- | --- |
| Chrome on Android (132+, January 2025) | **Yes** ([web-features](https://web-platform-dx.github.io/web-features-explorer/features/file-system-access)) | Yes |
| Safari / every browser on iOS (all use WebKit) | **No**; Apple opposes the API | Yes |
| Firefox on Android | No; Mozilla opposes the API | Yes |
| Android WebView (inside native apps) | Off by default; needs Android changes planned for a 2026 Android release ([Intent to Ship](https://groups.google.com/a/chromium.org/g/blink-dev/c/x3IcFv2jY6c)) | Yes |

### Android Chrome: real folders

`campaignStore.ts` already uses `showDirectoryPicker` whenever it exists, so Android Chrome should take the read/write path today. Not verified yet. Known Android differences from the Chromium discussion:

- Files are content URIs, not paths. Renames and moves are not atomic; `HandleFs.move()` already does copy + delete, which fits.
- The folder picker cannot pick the storage root or `Download` on Android 11+; users pick or create a sub-folder (e.g. `Documents/Campaigns/my-campaign`).
- Very large folders were reported to make Chrome slow. Campaign folders are small, but the 4-second polling in `useCampaignWatcher.ts` walks the whole tree; on mobile, poll less often (or only on focus) to save battery.
- Re-opening a recent campaign needs a permission prompt again, as on the desktop.

Synchronising with the desktop works if the folder lives in a synced location the Android file picker offers (for example a Google Drive, Nextcloud or Syncthing folder), but cloud document providers don't always support creating files, so test with the provider in question.

### iOS and Firefox: browser storage plus import / export

There is no way for a website to write into a user-chosen folder on iOS. The read-only snapshot fallback (`browser-fs-access`, `kind: 'snapshot'`) works there but cannot save, which makes the app a viewer. Proposal:

1. **Campaigns in browser storage.** Generalise what the example campaign already does (`example.ts`, OPFS through `HandleFs`): *New campaign in this browser* creates a campaign folder inside OPFS. Several campaigns live side by side under one OPFS root; *Recent* lists them. No new storage backend is needed, because `HandleFs` already works on an OPFS directory handle. Done: *Create a campaign* in the picker, see [[Browser Support#New campaigns in the browser]].
2. **Import**: pick a folder (snapshot via `browser-fs-access`) or a `.zip`, copy it into OPFS, then edit it there. On iOS the folder picker exists only for files, so a `.zip` (or multiple-file pick) is the practical route.
3. **Export / share**: write the campaign as a `.zip` and hand it to the share sheet (`navigator.share({ files })`, supported on iOS and Android) or download it. This is the way back to the desktop.
4. **Keep data safe**: call `navigator.storage.persist()` when a campaign is created. WebKit grants it more readily to Home Screen apps and can otherwise evict an origin's data after a period without use ([WebKit storage policy](https://webkit.org/?p=14403)). Safari tabs also cap script-written storage for sites not visited in 7 days, while Home Screen apps are exempt, so the app should **ask iOS users to add it to the Home Screen** before relying on browser storage, and remind them to export regularly.

Zip support needs a library (for example `fflate`, small and dependency-free). Per [[Tech Stack#Adding a dependency]] it must be proposed and approved first. Without it, export could write one JSON file per sheet, which is clumsy for a whole campaign.

Browser-storage campaigns also help desktop Firefox and Safari, which today only get read-only snapshots (see the *Browser Support* section of `todo.md`).

### Sync between devices

Out of scope for now. Options for later, in order of effort: export/import (above); a synced folder on Android; a store app with folder access (step 3); a self-hosted sync service. The last one would change the "no upload" promise of [[Campaign Vault]], so it is a product decision first (`project.md`).

## Step 3: a store app (optional, later)

Built in December 2026 for Android, without the store: a Capacitor APK with a small own folder plugin (no Capawesome SDK) and `NativeFs`, built by CI. See [[Android App]]. The plan below still applies to a Play Store or App Store release.

| | Capacitor | Trusted Web Activity (TWA, Android only) | React Native rewrite |
| --- | --- | --- | --- |
| Reuses the web build | Yes, wraps `dist/` in a native WebView | Yes, it is the PWA in Chrome | No |
| Folder access | Through a native plugin (Android SAF, iOS security-scoped bookmarks) | Same as Chrome on Android | Native |
| iOS | Yes | No | Yes |
| Toolchain | Node + Android Studio + Xcode (a Mac for iOS) | Node + Bubblewrap CLI | Large new stack |
| Effort | Medium | Small | Very large |

**Capacitor** fits best, the same way Electron fits the [[Desktop App]]: the web code stays, and a thin native shell is added (`android/`, `ios/` folders generated by `npx cap add`).

What it takes:

- **A new storage backend**, `NativeFs implements CampaignFs` (`fs/nativeFs.ts`). The WebView in a Capacitor app has no `showDirectoryPicker`, so folder access goes through a plugin: on Android the Storage Access Framework (`ACTION_OPEN_DOCUMENT_TREE` plus a persisted URI permission), on iOS a security-scoped bookmark. `@capawesome/capacitor-file-picker` can pick a directory; reading and writing inside it needs a file manager plugin (the Capawesome one is a paid SDK) or a small own plugin ([Capawesome guide](https://capawesome.io/blog/android-scoped-storage-in-capacitor-apps/)). Because all file access already goes through `CampaignFs`, the rest of the app does not change.
- **Platform detection** like `src/app/pwa/desktop.ts`: no service worker and no install button inside the native app.
- **Updates** ship through the stores, not through the service worker.
- **Accounts and costs**: Google Play developer account (one-time fee), Apple Developer Program (yearly fee), store listings, screenshots, a privacy policy, and review for every release. Signing keys must be kept safe; CI can build the Android package, iOS builds need a macOS runner.
- **Dependencies**: `@capacitor/core`, `@capacitor/cli`, `@capacitor/android`, `@capacitor/ios` and the file plugins, all to be approved first ([[Tech Stack#Adding a dependency]]).

A **TWA** is the cheapest way into the Play Store, since it is the existing PWA, but it needs a public HTTPS deployment with a Digital Asset Links file and adds nothing on iOS. Only worth it if Android store presence alone matters.

## Open questions

- Who uses the app on the phone: the GM at the table (initiative, dice, quick sheet lookups) or players editing their own character? That decides whether phone editing of every field matters, or a lighter "table mode" is enough.
- Is GitHub Pages public? The mobile web rollout needs the deployed site to work first (*Inspect why the deployed github pages site is empty* in `todo.md`).
- Is an Apple Developer account an option? Without it, iOS stays web-only (step 2).

## Related
- [[Phone Layout]]
- [[PWA and Release]]
- [[Desktop App]]
- [[Campaign Vault]]
- [[Window Layout]]
- [[Canvas and Tiles]]
- [[Tech Stack]]
