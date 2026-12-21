---
tags: [ui]
---
# Backlinks

Back to [[index]] · Code: `src/features/backlinks/`, `findBacklinks()` in `src/features/documents/references.ts` · Styles: `global.css` (`.rightbar`, `.backlinks`)

The backlinks list every campaign file that **links to the active document**, so you can see where a person, place or item is mentioned and jump there.

## Opening

- The **right sidebar** shows them on desktop (`RightSidebar.tsx`, mounted in `App.tsx` right of the [[Window Layout#Canvas|canvas]]). While it is hidden, its show button (`rightbar-expand` [[Icons|icon]]) sits in the header of the **top right tile**, between the Edit/View toggle and the ⋯ [[Canvas and Tiles#Tile menu|tile menu]] (`useIsTopRightTile()` in `topRightTile.ts`: of the tiles reaching furthest right, the topmost; it follows the layout as tiles change). Once shown, the button to hide it again (`rightbar-collapse`) is in the sidebar's own header. Whether it is shown is `rightbarOpen` in the [[Window Layout#UI state|UI state]] and survives a reload.
- The [[Command Palette]] command *Show backlinks* (`app.backlinks`, listed while the active tab shows a file).
- The **document menu**: a right-click in a document where no card, row or editor opens its own menu ([[Window Layout#Menus and dialogs]]) offers *Show backlinks*.
- On phones the backlinks open in a **popup** instead (`BacklinksPopup`); picking a file closes it and opens the file.

`openBacklinks()` (`backlinksStore.ts`) does the right one for the layout.

## The list

The sidebar follows the **active document tab**: switching tabs shows that file's backlinks; a tab without a file (blank, library, settings) keeps the last one. The heading names the file; each entry shows the linking file's name and path, and a click opens it in a tab. *No file links here.* when there are none.

`findBacklinks(fs, target)` checks every file of the campaign, the open documents' unsaved text included:

- **Texts** (`.md`): `[[wikilinks]]` by name or path and markdown links to the file.
- **Data files** (`.json`): file references (portraits, linked sheets, party members, initiative participants, …) and links inside their markdown strings (notes, descriptions).

It reuses the rename logic ([[Documents#Renames and deletions]]): a file links to the target when renaming the target would change it. The search runs again when the target changes, the file tree changes or a document is saved (a short pause first, so a burst of saves searches once).

## Related

- [[Text View]]: wikilinks
- [[Window Layout]]
- [[Command Palette]]
