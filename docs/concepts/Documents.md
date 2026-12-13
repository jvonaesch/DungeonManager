---
tags: [concept, data]
---
# Documents

Back to [[index]] · Code: `src/features/documents/`

A *document* is the in-memory state of an open campaign file. `documentStore.ts` (zustand) keeps one entry per open file path, shared by every tab that shows that file.

## Lifecycle

1. **Load**: when a tab for the file mounts, `load(path)` reads the text from the [[Campaign Vault]] and parses it (`parseDataFile()`, see [[Data Files#Validation]]).
2. **Edit**: `setText(path, text)` updates the text, re-validates it and marks the document *dirty*.
3. **Save**: see [[#Saving]]. Text that is not valid JSON is never written; it stays as "unsaved" until fixed. Schema problems are shown but do not block saving.
4. **Unload**: when the last tab of a file closes, pending changes are saved and the entry is dropped. Without autosave, a file with unsaved edits is kept instead (reopening it shows the edits) until Ctrl+S saves it.

The tab of a dirty file shows a dot instead of the close icon (see [[Canvas and Tiles#Tabs]]).

## Saving

- **Autosave** (default, *Save automatically* in [[Settings]]): 600 ms after the last change, when the source editor loses focus, and when the page is hidden or closed, the text is written back.
- **Ctrl+S** (Cmd+S on macOS) saves every file with unsaved edits right away, in both modes, and keeps the browser's own "Save page" dialog away (`useSaveShortcut.ts`, mounted in `App.tsx`).
- **Saving only on request**: with *Save automatically* off, edits stay unsaved until Ctrl+S. The status line says "Unsaved changes · Ctrl+S to save". Nothing is written when the page is hidden; closing or reloading the page with unsaved edits asks first (`beforeunload`), and installing an app update asks to save first. Turning autosave back on saves what is pending.

Edits that are not document text are still written at once in both modes: creating, renaming, moving and deleting files, portraits, common rolls and the tile layout.

## Undo and redo

In the sidebar, `Ctrl+Z` and `Ctrl+Y` undo and redo deletions of files and folders instead ([[Window Layout#Sidebar]]).

Every edit that goes through `setText()` (stat sheet, initiative view and the JSON source editor alike) is recorded in a per-file history (`history.ts`, the `documentHistory` instance in `documentStore.ts`):

- **What is stored**: not a copy of the file but the change to its JSON text: where it starts, the text that was removed and the text that was inserted (`diffText()`). Undo applies it backwards, redo forwards (`applyPatch()`).
- **Steps**: only **typing** merges: consecutive typing into the same field (pauses under 1 s) is one step, so a typed word or number is undone at once. Every other action is a step of its own, however quickly it follows: two clicks on *Next turn*, two damage hits, an arrow click, a drop or a shortcut. `documentStore.ts` notes the field of the current `input` event and passes it to `UndoHistory.record()`, which merges only edits with the same field. Up to 100 steps per file.
- **Files**: histories are kept for the number of files set in [[Settings]] (*Undo history*, default 20, *Off* turns undo off); the file edited longest ago is forgotten first. Histories live in memory only: a reload or opening another campaign starts fresh. Renamed and moved files keep theirs; deleted files lose it.
- **Keys** (`undo.ts`, mounted in `App.tsx`): **Ctrl+Z** undoes the last change of the focused tab's file, **Ctrl+Y** or **Ctrl+Shift+Z** redoes it (Cmd on macOS). A redo step stays available until that file is edited again. The tile menu has *Undo* and *Redo* items too ([[Canvas and Tiles#Tile menu]]).
- **Text fields keep their own undo**: while the cursor is in a text field or the source editor, Ctrl+Z is left to the browser. Click outside the field (or press Tab to a button) to undo whole changes. **Number fields** (round, hit points, ability scores, slot counts…) are the exception: every change there is saved at once (current HP of initiative and party cards only on Enter or leaving the field, see [[Initiative View#Damage and heal buttons]]), so Ctrl+Z undoes it even while the cursor is still in the field (they carry `data-app-undo`, see `isTextEntry()`), and the field shows the undone value. Modal dialogs also leave the keys alone.
- **Saving**: undo and redo change the text with `setText()` like an edit, so they autosave, or wait for Ctrl+S with autosave off.
- **Parties**: a group rest in the [[Party View]] changes every member's sheet in one step, and Ctrl+Z in the party tab undoes it for all of them.
- **Initiative and linked sheets**: one click in the [[Initiative View]] can change the initiative file and a linked stat sheet (e.g. damage to a synced participant). Edits made in the same step share a group, and Ctrl+Z in an initiative tab undoes the newest group across the initiative file and its linked sheets together. In a stat sheet tab only that sheet's own changes are undone.
- **Edit mode**: if the undone or redone change could only have been made in edit mode (max HP, names, abilities, features, renaming participants…), the tab switches to edit mode so the change is visible where it can be edited. Live play values that view mode can change (current and temporary HP, XP, conditions, concentration, death saves, coins, item quantities, spell slots and resources, rests, turns and initiative, adding, removing and sorting participants) leave the tab in its mode. The rules are in `editModeChanges.ts` and follow [[Stat Sheet View#Modes]] and [[Initiative View#Modes]].
- **Outside changes**: when a file is reloaded with a different version from disk, its history is dropped, since the old steps no longer fit. A step that does not match the current text is never applied; the history of that file starts over.

## Keyboard shortcuts

Besides Ctrl+S and Ctrl+Z / Ctrl+Y, single keys act on the **focused tab** (`viewShortcuts.ts`, mounted in `App.tsx`):

| Key | Action | Where |
| --- | --- | --- |
| **N** | Next turn | [[Initiative View]] |
| **P** | Previous turn | [[Initiative View]] |
| **Shift+S** | Short rest | [[Stat Sheet View#Rests]], [[Party View#Rests]] (whole party) |
| **Shift+L** | Long rest | [[Stat Sheet View#Rests]], [[Party View#Rests]] (whole party) |

They work only without Ctrl, Cmd or Alt, never while the cursor is in a text field or a drop-down, not while a dialog is open, and only in writable campaigns. Each view marks the button with `data-shortcut="…"`, and the key clicks the enabled button of that name in the active tile, so a shortcut does exactly what the button does (and nothing when it is disabled or hidden). The button titles name their key, e.g. *Next turn (N)*. On phones the floating tab buttons press the same buttons ([[Phone Layout#Tab buttons]]).

## Outside changes

After every folder check (see [[Campaign Vault#Outside changes]]) `syncWithDisk()` compares each open file's modification time with the one last read or written:

- No unsaved edits → the file is reloaded silently.
- Unsaved edits → a banner offers *Load their version* or *Keep mine*.

## Document titles

The name at the top of a [[Stat Sheet View|stat sheet]], [[Initiative View|initiative]], [[Party View|party]] or [[Random Tables View|random tables file]] is shown as the heading in view and edit mode. In a writable campaign **clicking it turns it into a text input in its place**, with the caret where it was clicked: the input has no frame or background and keeps the heading's font, size and color, so the title is edited where it is written. Tabbing onto the title opens it the same way (caret at the end). Enter or leaving the field ends editing, Escape restores the name it had before. Each change goes into the file like any other edit (autosave, undo). The toolbar's *New …* buttons open the new file with its title already in the input, selected, and rename the file after the typed name ([[Window Layout#Toolbar]]).

**The file follows the title.** With *Rename files with their documents* on (the default, [[Settings#Options|Files tab]]), ending an edit that changed the title renames the `.json` file after it too, in the same folder, exactly like a rename in the sidebar: open tabs follow and every link to the file is rewritten ([[#Renames and deletions]]). The edit is saved first, so the renamed file has the new title. The file name is made from the title by `fileBaseFor` in `namedFiles.ts`: characters files can't hold (`\ / : * ? " < > |` and control characters) become `-`, leading dots and trailing dots and spaces are dropped, names Windows reserves (*CON*, *NUL*, *COM1* …) get a `-` and names are cut at 100 characters. When another file already has that name, in any letter case (Windows and macOS don't tell them apart), the file becomes *Name 2*, *Name 3* …. Nothing is renamed when the title ends where it started (Escape, or retyped), when it only changes letter case, when nothing usable is left, or in read-only campaigns. With the setting off, the file name stays as it is. An empty name shows the view's fallback (*Unnamed*, *Unnamed encounter* or the file name). In read-only campaigns the title is plain text. Code: `TitleField` in `src/features/documents/TitleField.tsx`, which the [[Random Tables View]] also uses for table names and rows (`as`, `multiline`).

## Renames and deletions

A text's title is its file name, so editing it always renames the file ([[Text View#Title and file name]]).

Documents listen to the campaign's path events: moved files keep their state under the new path (a pending autosave goes to the new location), deleted files are dropped.

**References follow moves.** Renaming or moving a file or folder in the sidebar (or renaming a document's file after its title, [[#Document titles]]) rewrites every reference to it in every JSON file of the campaign (`src/features/documents/references.ts`): stat sheets in [[Initiative Format|initiatives]] and [[Party Format|parties]], [[Stat Sheet Format|portraits]], and whatever future file types store. It does not depend on the file type: any string value that is the path of a file (it has an extension) inside the moved file or folder is rewritten, object keys and other text are left alone. Open files are changed through the document store, so they autosave and the change can be undone; the file's indentation is kept. Markdown texts get their links rewritten the same way (`rebaseMarkdownLinks()`: paths, `[[path/Name]]` and renamed `[[Name]]` links, see [[Text View#Links and renames]]). **Renamed headings and tables** (not only files) are followed too: the document store reports saves with the previous text (`onDocumentSaved()`), and `references.ts` rewrites `[[Note#Heading]]` and `[[Tables#Table]]` links ([[Text View#Links and renames]]). **Links inside inline fields follow too.** The inline markdown fields of data files ([[Markdown Fields#Inline fields]]: names and notes of stat sheets, spell names, ...) can hold `[text](Note.md)` and `[[Note]]` links; every string of a JSON file with such a link goes through the same rewrite as a text (`mapMarkdownStrings()`), for renamed or moved files, tables moved to another file and renamed headings or tables. Strikethrough (`~~text~~`) is part of these fields and is kept. Files that cannot be read or parsed keep their old references. Changes made outside the app (another file manager) are not followed.

**Deletions unlink.** Deleting a file or folder (in the sidebar, or outside the app, see [[Campaign Vault#Outside changes]]) removes the links to every file in it from every JSON file of the campaign, the same way (open files through the document store, undoable). Only properties that are links are removed (`LINK_KEYS` in `references.ts`): `file` of [[Random Tables Format|table entries]] (the entry keeps its text), `statSheet` of [[Initiative Format|initiative participants]] and [[Party Format|party members]] (they also lose `sync` and keep their own copy of the values, like ad-hoc entries) and `portrait` of [[Stat Sheet Format|stat sheets]]. Other text that happens to be the path is left alone. A file renamed outside the app looks like a deletion, so its links are removed too. Undoing the deletion in the sidebar ([[Window Layout#Sidebar]]) puts the links back.

## Document panel

`DocumentPanel.tsx` is the tab content for every file. It always shows the detected type, the save status and the outside-change banner, and below that:

| File | Content |
| --- | --- |
| Valid Stat Sheet | The [[Stat Sheet View]]. Its edits serialize the whole sheet (`serializeDataFile()`) and go through `setText()`, so they autosave like any edit. *Show JSON source* in the tile menu (only with Settings → *Show JSON data options* on) switches the tab to the source editor. |
| Markdown (`.md`, `.markdown`) | The [[Text View]]: rendered text that is edited in place by clicking it, like a title. Never validated as JSON, so any text saves. |
| Image (`.png`, `.jpg`, …) | A preview of the image (read with `readBlob()`, see [[Campaign Vault#Storage backends]]). |
| Valid Initiative | The [[Initiative View]], the same way. Linked stat sheets are loaded as documents too, so their edits autosave and stay in step with open sheet tabs. |
| Anything else | Validation problems and the JSON source in an editor that autosaves. Stat sheets and initiative files with schema problems stay here until they are fixed. |

## Related
- [[Data Files]]
- [[Canvas and Tiles]]
- [[Settings]]
