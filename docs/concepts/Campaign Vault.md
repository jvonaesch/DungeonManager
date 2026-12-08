---
tags: [concept, data]
status: planned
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
└── .dungeon-manager/             (planned) app state, e.g. canvas layout
```

A full example lives in `examples/example-campaign/`.

## Responsibilities

- Open a folder and remember it between sessions (Status: planned).
- Read the folder recursively into a tree of `TreeNode`s (`fileTree.ts`) for the [[Window Layout#Sidebar|sidebar]].
- Create, rename, move and delete files and folders.
- Load a file, validate it against its format, and hand it to the right view ([[Stat Sheet View]], [[Initiative View]]).
- Write changes back to disk.

## Browser support

The File System Access API is available in Chromium browsers. Firefox and Safari need a fallback (e.g. import/export or the Origin Private File System). See the proposals in [[Tech Stack#Proposed, awaiting approval]].

## Current state

`FileTree.tsx` renders a hard-coded demo tree mirroring the example campaign. Display names drop the file extension (`displayName()` in `fileTree.ts`).

## Related
- [[Data Files]]
- [[Window Layout]]
