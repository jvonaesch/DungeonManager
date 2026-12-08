---
tags: [concept, data]
---
# Documents

Back to [[index]] · Code: `src/features/documents/`

A *document* is the in-memory state of an open campaign file. `documentStore.ts` (zustand) keeps one entry per open file path, shared by every tab that shows that file.

## Lifecycle

1. **Load**: when a tab for the file mounts, `load(path)` reads the text from the [[Campaign Vault]] and parses it (`parseDataFile()`, see [[Data Files#Validation]]).
2. **Edit**: `setText(path, text)` updates the text, re-validates it and marks the document *dirty*.
3. **Autosave**: 600 ms after the last change (and when the editor loses focus) the text is written back. Text that is not valid JSON is never written; it stays as "unsaved" until fixed. Schema problems are shown but do not block saving.
4. **Unload**: when the last tab of a file closes, pending changes are saved and the entry is dropped.

The tab of a dirty file shows a dot instead of the close icon (see [[Canvas and Tiles#Tabs]]).

## Outside changes

After every folder check (see [[Campaign Vault#Outside changes]]) `syncWithDisk()` compares each open file's modification time with the one last read or written:

- No unsaved edits → the file is reloaded silently.
- Unsaved edits → a banner offers *Load their version* or *Keep mine*.

## Renames and deletions

Documents listen to the campaign's path events: moved files keep their state under the new path (a pending autosave goes to the new location), deleted files are dropped.

## Document panel

`DocumentPanel.tsx` is the tab content for every file. It always shows the detected type, the save status and the outside-change banner, and below that:

| File | Content |
| --- | --- |
| Valid Stat Sheet | The [[Stat Sheet View]]. Its edits serialize the whole sheet (`serializeDataFile()`) and go through `setText()`, so they autosave like any edit. *Show JSON source* in the tile menu switches the tab to the source editor. |
| Image (`.png`, `.jpg`, …) | A preview of the image (read with `readBlob()`, see [[Campaign Vault#Storage backends]]). |
| Valid Initiative | The [[Initiative View]], the same way. Linked stat sheets are loaded as documents too, so their edits autosave and stay in step with open sheet tabs. |
| Anything else | Validation problems and the JSON source in an editor that autosaves. Stat sheets and initiative files with schema problems stay here until they are fixed. |

## Related
- [[Data Files]]
- [[Canvas and Tiles]]
