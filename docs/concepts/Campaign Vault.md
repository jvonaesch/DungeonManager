---
tags: [concept, data]
---
# Campaign Vault

Back to [[index]] · Code: `src/features/campaign/`

Like an Obsidian vault, **one campaign is one folder** on the user's device. The app never uploads it anywhere; it reads and writes the files in place.

## Layout on disk

Sub-folders are free-form; the user organises them however they like. The app identifies files by their content (`type` field, see [[Data Files]]), not by folder names.

```text
my-campaign/
├── characters/
│   └── aria-windrunner.json      → Stat Sheet
├── creatures/
│   └── goblin.json               → Stat Sheet
├── encounters/
│   └── goblin-ambush.json        → Initiative
├── portraits/
│   └── aria-windrunner.png       portrait images (hidden in the sidebar by default)
└── .dungeon-manager/
    ├── workspace.json            app state: the tile and tab layout
    ├── common-rolls.json         the dice roller's common rolls for this campaign
    ├── feature-library.json      re-usable features of this campaign (Library)
    ├── spell-library.json        re-usable spells of this campaign (Library)
    ├── sheet-library.json        stat sheet templates of this campaign (Library)
    └── table-library.json        random tables of this campaign (Library)
```

Entries starting with a dot are hidden from the sidebar. Image files, and folders that only hold images (like `portraits/`), are hidden too unless *Show images in the file tree* is on in [[Settings]]. Portraits uploaded in the [[Stat Sheet View#Portrait]] are stored in `portraits/`. A full example lives in `examples/example-campaign/`: *The Goblin Warren*, a basic level 3 dungeon crawl (`characters/`, `creatures/`, `encounters/warren-1…4` plus the opening `goblin-ambush`, `parties/`, `cards/random-tables.json` (a card index of roll tables whose loot rows link to library items and an item file), `cards/warren-cards.json` (a card index of the key foes, the *Goblin Gamble* spell and items), `items/`, markdown texts in `lore/` that link and embed the encounters, creatures and tables, the entry point `Start Here.md` and the one-page `DM Summary.md` in the root, and the campaign libraries in `.dungeon-manager/`: eight spells that the character sheets and spell cards link to, and four items with stat fields, rarity and tags; sheet equipment has damage, armor class, cost, weight and tags, and feature texts use the spending keywords of [[Markdown Fields]]). Imported extensions can bring examples of their own ([[External Extensions#Examples]]): the [[Draw Steel]] extension has the same adventure for its system (its `.dungeon-manager/campaign.json` names the system); *Try the Draw Steel example* opens it in its own browser folder, *Draw Steel Example*, while the extension is imported. Campaigns can hold `.dungeon-manager/campaign.json` with their game system ([[Game Systems#Campaign configuration]]). `example.ts` bundles every `.json` and `.md` file of it, the `.dungeon-manager/*.json` library files included. The glob needs `exhaustive: true` for this: without it Vite skips dot folders even when a pattern names them, the production build then contains no library files and a fresh browser starts with empty libraries (`example.test.ts` runs a real build to guard this).

## Opening a campaign

`CampaignPicker.tsx` is shown in the sidebar and on the empty canvas when no campaign is open:

- **Open campaign folder**: the browser's folder picker (`showDirectoryPicker`, read/write). Supported in Chrome, Edge and Opera, and in the [[Desktop App]] (bundled Chromium). Other browsers get a browser copy or a read-only snapshot, see [[#Browsers without folder access]].
- **Create a campaign** (secondary): a new, empty campaign stored in the browser's private storage, no folder needed; it can be written to a real folder later with *Save as…*. See [[Browser Support#New campaigns in the browser]].
- **Try the example campaign**: copies `examples/example-campaign` into the browser's private storage (OPFS) on first use and opens it from there (`example.ts`). Edits stay in this browser; *Reset example campaign* in the campaign menu or *Settings → Files → Reset example campaign…* (both ask first) restores the original files (every bundled file, the library files included, is written again; if the browser refuses to remove the old folder in one go, its entries are removed one by one and the rest is overwritten, so the library is never left empty; test: `exampleReset.test.ts`). An example folder made by an older version gets the library files (`.dungeon-manager/*.json`) and library entries it lacks added when it is opened (`addMissingEntries`), so linked cards and items show their content.
- **In this browser**: campaigns created in the browser and [[Browser Support#Browser copies|browser copies]] of folders (in browsers that cannot write to folders).
- **Recent**: previously opened folders (see below).

The campaign name in the sidebar header opens a menu with *Reload from disk*, *Reset example campaign* (example only), *Save as…* (browser campaigns and the example, where the browser has a folder picker; [[Browser Support#Save as]]), *Export as .zip* ([[Browser Support#Export as .zip]]) and *Close campaign*.

### Recent campaigns

`recent.ts` keeps up to 8 folder handles in IndexedDB (`idb-keyval`; handles cannot be stored in `localStorage`), store `recent-campaigns` of the `dungeon-manager` database. It is opened with `createSafeStore()` (`idbStore.ts`), which adds the store when the database exists without it: plain `idb-keyval` only creates a store together with its database, so a second store in one database broke whichever was opened second. Re-opening one asks the browser for permission again if needed (`ensurePermission()`, needs a click). Entries can be removed with the × next to them.

### Reopening on start

The campaign that is open is remembered (`rememberOpenCampaign()` in `recent.ts`, key `open` in the same IndexedDB store as the recent list), so a reload or the next start opens it again with its tabs ([[Canvas and Tiles]] keeps the layout per campaign). `restoreLast()` in `campaignStore.ts` runs once from `App.tsx`:

- **Example campaign** and **browser copies** reopen right away (no permission needed).
- **Folders** reopen right away when the browser still grants access (`hasPermission()`, e.g. Chrome's persistent permissions or the [[Desktop App]]). Otherwise the picker shows a **Continue with *name*** button above the others: browsers only ask for access again after a click (`resumeLast()`).
- A campaign that was moved, deleted or can no longer be read is forgotten silently and the picker shows as usual.
- *Close campaign* forgets it, so the next start shows the picker. Read-only snapshots are never remembered, since their files only live in memory.

### Browsers without folder access

Firefox, Safari and mobile browsers cannot write to folders; [[Browser Support]] explains why, browser by browser, and the app shows that reason instead of a generic hint. There, *Open campaign folder* uses `browser-fs-access` to read the folder once (JSON files and images) and:

- copies it into the browser's private storage and opens that **browser copy** (`kind: 'browser'`), fully editable, with *Export as .zip* to bring it back to the device; or
- where the browser cannot write to its private storage either, opens a **read-only snapshot** (`kind: 'snapshot'`). The sidebar says so, and create/rename/delete are disabled.

## Storage backends

All file access goes through the `CampaignFs` interface (`fs/types.ts`), so the rest of the app doesn't care where files live. Text files use `readText()` / `writeText()`; binary files such as portraits use `readBlob()` / `writeBlob()`. `readTree(true)` includes hidden entries (used by the .zip export).

| Backend | File | Used for |
| --- | --- | --- |
| `HandleFs` | `fs/handleFs.ts` | Real folders (File System Access API), the example campaign and browser copies (OPFS). Moving is copy + delete, because `FileSystemHandle.move()` isn't available everywhere. |
| `MemoryFs` | `fs/memoryFs.ts` | Read-only snapshots and tests. |
| `NativeFs` | `fs/nativeFs.ts` | Real folders in the [[Android App]], picked with Android's folder picker and accessed through the app's native `CampaignFolder` plugin (`fs/nativeFolder.ts`). Can work inside a sub-folder of the picked folder (*Save as…*). |

Paths are campaign-relative and `/`-separated (`fs/paths.ts`). Names are checked with `validateName()` so they work on Windows, macOS and Linux.

## File operations

`campaignStore.ts` (zustand) holds the open campaign, its tree, the selection (`selected` plus `selection` and `anchor` for Ctrl/Shift+click) and the expanded folders, and runs all operations. Every operation reports problems in the sidebar's error box and re-reads the tree afterwards.

| Operation | How (see [[Window Layout#Sidebar]]) | Notes |
| --- | --- | --- |
| New folder | Header button, folder context menu | Created in the *current folder*: the selected folder, or the folder of the selected file, or the root. |
| New file | Header button → *New Stat Sheet* / *New Initiative* / *New Party* / *New Card Index* / *New Item* / *New Text* and the *Add from library* submenu (item or stat sheet from the library or the SRD, see [[Window Layout#Add from library]]); folder context menu → *New file* and *Add from library* submenus | Adds `.json`, fills in a valid empty file of that type (or an SRD creature, see [[SRD Import#Creatures]], or a copy of the chosen library sheet, see [[Library#Stat sheets]]), opens it in a tab. |
| Rename | F2, context menu *Rename* | The extension is kept when it is left out. |
| Move | Drag a file or folder (or a selection of several, see [[Window Layout#Sidebar]]) onto a folder, or onto empty space for the root | Folders cannot be moved into themselves. Several items are moved one by one through the same `move()` (`moveMany()`). |
| Delete | Delete key, context menu *Delete* (also for a selection of several items) | Asks first (in-app dialog, once for a selection). Deletes permanently from the device. |

Renames, moves and deletions are announced through `events.ts`, so open tabs are retitled or closed and open documents follow (see [[Documents]], [[Canvas and Tiles]]).

## Outside changes

`useCampaignWatcher.ts` re-reads the folder every 4 seconds while the window is visible and immediately when it regains focus. New, removed or renamed files show up in the sidebar, and files that disappeared lose their links in other files ([[Documents#Renames and deletions]]; `refreshOutside()` leaves out the app's own moves and deletions); open files that changed on disk are reloaded (or flagged, if they have unsaved edits; see [[Documents#Outside changes]]). Pending edits are saved when the page is hidden or closed (with *Save automatically* on, see [[Documents#Saving]]).

## Related
- [[Data Files]]
- [[Documents]]
- [[Window Layout]]
- [[Browser Support]]
- [[Library]]
- [[Mobile Rollout]]
