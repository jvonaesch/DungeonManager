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
    └── feature-library.json      re-usable features of this campaign (Feature Library)
```

Entries starting with a dot are hidden from the sidebar. Image files, and folders that only hold images (like `portraits/`), are hidden too unless *Show images in the file tree* is on in [[Settings]]. Portraits uploaded in the [[Stat Sheet View#Portrait]] are stored in `portraits/`. A full example lives in `examples/example-campaign/`.

## Opening a campaign

`CampaignPicker.tsx` is shown in the sidebar and on the empty canvas when no campaign is open:

- **Open campaign folder**: the browser's folder picker (`showDirectoryPicker`, read/write). Supported in Chrome and Edge, and in the [[Desktop App]] (bundled Chromium).
- **Try the example campaign**: copies `examples/example-campaign` into the browser's private storage (OPFS) on first use and opens it from there (`example.ts`). Edits stay in this browser; "Reset example campaign" in the campaign menu restores the original files.
- **Recent**: previously opened folders (see below).

The campaign name in the sidebar header opens a menu with *Reload from disk*, *Reset example campaign* (example only) and *Close campaign*.

### Recent campaigns

`recent.ts` keeps up to 8 folder handles in IndexedDB (`idb-keyval`; handles cannot be stored in `localStorage`). Re-opening one asks the browser for permission again if needed (`ensurePermission()`, needs a click). Entries can be removed with the × next to them.

### Browsers without folder access

Firefox and Safari cannot write to folders. There, *Open campaign folder* uses `browser-fs-access` to read the folder once (JSON files and images) and opens a **read-only snapshot** (`kind: 'snapshot'`). The sidebar says so, and create/rename/delete are disabled.

## Storage backends

All file access goes through the `CampaignFs` interface (`fs/types.ts`), so the rest of the app doesn't care where files live. Text files use `readText()` / `writeText()`; binary files such as portraits use `readBlob()` / `writeBlob()`.

| Backend | File | Used for |
| --- | --- | --- |
| `HandleFs` | `fs/handleFs.ts` | Real folders (File System Access API) and the example campaign (OPFS). Moving is copy + delete, because `FileSystemHandle.move()` isn't available everywhere. |
| `MemoryFs` | `fs/memoryFs.ts` | Read-only snapshots and tests. |

Paths are campaign-relative and `/`-separated (`fs/paths.ts`). Names are checked with `validateName()` so they work on Windows, macOS and Linux.

## File operations

`campaignStore.ts` (zustand) holds the open campaign, its tree, the selection and the expanded folders, and runs all operations. Every operation reports problems in the sidebar's error box and re-reads the tree afterwards.

| Operation | How (see [[Window Layout#Sidebar]]) | Notes |
| --- | --- | --- |
| New folder | Header button, folder context menu | Created in the *current folder*: the selected folder, or the folder of the selected file, or the root. |
| New file | Header button → *New Stat Sheet* / *New Initiative*, folder context menu | Adds `.json`, fills in a valid empty file of that type, opens it in a tab. |
| Rename | F2, context menu *Rename* | The extension is kept when it is left out. |
| Move | Drag a file or folder onto a folder, or onto empty space for the root | Folders cannot be moved into themselves. |
| Delete | Delete key, context menu *Delete* | Asks first (in-app dialog). Deletes permanently from the device. |

Renames, moves and deletions are announced through `events.ts`, so open tabs are retitled or closed and open documents follow (see [[Documents]], [[Canvas and Tiles]]).

## Outside changes

`useCampaignWatcher.ts` re-reads the folder every 4 seconds while the window is visible and immediately when it regains focus. New, removed or renamed files show up in the sidebar; open files that changed on disk are reloaded (or flagged, if they have unsaved edits; see [[Documents#Outside changes]]). Pending edits are saved when the page is hidden or closed.

## Related
- [[Data Files]]
- [[Documents]]
- [[Window Layout]]
- [[Feature Library]]
- [[Mobile Rollout]]
