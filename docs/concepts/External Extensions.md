---
tags: [concept]
status: experimental
---
# External Extensions

Back to [[index]] · Code: `src/extensions/external/` (`package.ts`, `installed.ts`, `loader.ts`, `hostApi.ts`), `ExtensionsGroup` in `SettingsDialog.tsx` · Design background: [[Extension Packs]] · First extension: [[Draw Steel]]

An **external extension** is an extension ([[Game Systems#Registry]]) that is not compiled into the app: a game system, its sheet sections, styles and example campaigns delivered as one `.dmext` file, imported in the settings and registered at start-up like the built-in ones. D&D 5e and the core stay built in.

## Using one

*Settings → Extensions* ([[Settings#Extensions]]): the [[#First-party extensions]] come first, then *Import extension…* picks a `.dmext` file, a confirmation explains that the extension runs as code, then it is stored, switched on and registered at once. Each extension has a switch, a *Remove* button and shows load errors. Importing a package with the id of an extension imported before **updates it right away** (the switch stays), also with the same version (a rebuilt package), without the trust confirmation again; only an older version asks first (*Go back to …?*). **First-party extensions are the exception**: a file never quietly takes their place (they update from their releases), so the same version again is refused (*already imported*) and any other version asks with the full trust warning (*Replace … with version …?*). Switching off or removing unregisters it: campaigns of its system fall back to Generic until it is back, and no file changes ([[Game Systems#Campaign configuration]]).

Extensions stay on the device: they are stored in IndexedDB (their own `dungeon-manager-extensions` database, `extensions` store, `installed.ts`), which the web app, the desktop app and the Android app all have, and are loaded again before the first render (`main.tsx` waits for `loadInstalledExtensions()`), so a campaign of an extension's system opens with its own sheets. Importing works in the browser build (website and PWA), the desktop app and the Android app alike: it only needs a file picker and IndexedDB. Where IndexedDB is unavailable (some private windows), `canStoreExtensions()` is false: the tab says so and offers no import or download (already imported extensions stay listed).

## First-party extensions

Extensions made with Dungeon Manager ([[Draw Steel]]) are known to the app (`FIRST_PARTY` in `firstParty.ts`: id, name, description, GitHub repository), so the Extensions tab lists them as cards before they are imported, after the built-in D&D 5e card. When the tab is first shown, the app asks the GitHub API for each one's releases (`api.github.com/repos/<repo>/releases`, which allows cross-origin requests; once per app session) and picks the newest release with a `.dmext` file (`latestRelease()`, drafts skipped). The card then offers *Download &lt;version&gt;* when it is not imported, *Update to &lt;version&gt;* when the release is newer than the imported one (`offer()`), or says *Up to date*; *Releases* links to the repository.

GitHub's download host (`release-assets.githubusercontent.com`) sends no CORS header, so a web page cannot read the file (`fetchReleaseText()`):

- **Desktop app**: the main process downloads it (`extensions:download` in `desktop/main.cjs`, only `.dmext` release files of `github.com/jvonaesch/dungeon-manager-*`, at most 8 MB, only for the app's own pages) and the page installs it.
- **Android app**: downloaded natively with `CapacitorHttp`.
- **Browser build**: the button opens the file's download link, the browser saves it, and the card offers *Import the downloaded file…*, the normal import.

A download must be the package of the extension it was downloaded for (`checkDownloaded()`). Downloads from the known repository need no confirmation; a hand-picked file still asks first ([[#Trust]]).

## Package format

A `.dmext` is JSON (`package.ts`, validated with zod; unknown fields are allowed):

| Field | Meaning |
| --- | --- |
| `format` | Always `dungeon-manager-extension` |
| `apiVersion` | Host API version the script was built for (`HOST_API_VERSION`, 1); another one is refused with a message that says which side to update |
| `id`, `name`, `version`, `description`, `homepage` | Identity; `id` must equal the `id` of the exported extension; `core` and `dnd5e` are refused |
| `script` | The bundle (see below) |
| `styles` | Optional CSS, added as `<style data-extension="id">` while the extension is on |
| `examples` | Example campaigns: `{ id, label, folder, files }` with the files by path inside the campaign |

Packages over 8 MB are refused.

## Host API

The script is an **IIFE** that assigns `var DungeonManagerExtension = { default: <Extension> }`. It leaves out `react`, `react/jsx-runtime` and `@dungeon-manager/host` and reads them from `globalThis.DungeonManagerHost` (set by the loader), so it shares the app's React and building blocks. `hostApi.ts` is that module and the only API: dice (`dice`, `roll`, `formatModifier`), sheet building blocks (`Card`, `Stat`, `ProficiencyMark`, `NumberField`, `TextField`, `Rollable`, `AddButton`, `RemoveButton`, `KindSelect`, `MarkdownField`, `InlineMarkdown`, `Icon`), `restSheet`, `registerCommand`/`unregisterCommand` (commands for the [[Command Palette]]), `openMenu` (the app's popup menu for an extension's own right-click menus; an extension built for an older app finds it `undefined`), `parseDataFile`/`serializeDataFile` and the types (`Extension`, `GameSystem`, `SheetContext`, `SheetSection`, `StatSheet`, …). Removing or changing an export is a breaking change: raise `HOST_API_VERSION`. Adding one is not. `beginOAuth`, `oauthRedirectUri` and `hostPlatform` (browser capabilities: login to an online service, where the app runs; see [[OAuth Login]]) are such an addition. `Extension.creatureSources` and the `CreatureSource` types are such an addition: see [[Creature Sources]].

An extension author builds with Vite in library mode (IIFE, those three ids external, globals `DungeonManagerHost.react`, `DungeonManagerHost.jsxRuntime`, `DungeonManagerHost`) and type-checks and tests against a checkout of this repository; the Draw Steel repository is the template (`vite.config.ts`, `scripts/package.mjs`).

## Loading

`loadPackage()` (`loader.ts`) runs the script (`new Function`), checks that it exports an extension with the package's id, sets `external`, `version` and `examples` on it, adds the styles and calls `registerExtension`. `unloadPackage()` undoes it (`unregisterExtension`, style removed). The registry bumps `useRegistryVersion`, so the settings, the campaign picker and `useGameSystem()` update without a reload. Errors are kept per extension and shown in the settings; a broken extension never stops the app from starting.

## Examples

An extension's example campaigns appear as *Try the <label>* buttons in the campaign picker (`listExtensionExamples()`). They are copied into their own browser folder (`folder`, e.g. *Draw Steel Example*) like the built-in one ([[Campaign Vault#Example campaign]]); *Reset example campaign* and reopening on start know them by `id`. If the extension is removed, its example cannot be opened and the folder stays in the browser's storage.

## Experimental flag

Importing an extension is the opt-in, so the loader ignores `experimental` on an imported extension and its systems: they are offered (system choice, *Create a campaign*, example button) whether or not *Enable experimental features* is on. Without this, importing [[Draw Steel]], which marks itself experimental, changed nothing visible.

## Trust

Imported code runs in the app's page with the same access as the app, including the open campaign's files. There is no sandbox yet (the plan in [[Extension Packs]] is an iframe or Worker behind a message API); the import confirmation says so. Only import extensions from sources you trust.

## Releasing an extension

The extension repository builds the package in CI and attaches it to a GitHub release (tag `v*`); see its README. It builds against a checkout of this repository (`experimental/game-systems` until the game-system support is in `main`), so a change here that breaks an extension fails its CI.

## Not built yet

Import from any URL, automatic update checks outside the settings, a sandbox, per-extension permissions, extensions that bring data files or settings pages.
