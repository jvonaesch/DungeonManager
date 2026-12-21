---
tags: [ui]
---
# Command Palette

Back to [[index]] · Code: `src/features/commands/` · See also [[Backlinks]] · Styles: `command-palette.css`, `print.css`

**Ctrl+P** (Cmd+P on macOS) opens the command palette, a modal with a search field (without a focus ring: it always has the focus, the caret shows it) and a list that works as quick open for files, command list, library search and dice (see [[#Modes]]); the same key closes it. It replaces the browser's print dialog and works everywhere, also in text fields, except while another dialog is open. Print the sheet with the palette command below instead.

## Using it

Type to filter, **↑ / ↓** choose (wrapping around), **Enter** or a click runs the chosen row, **Esc** or a click outside closes. The row runs after the palette closed. A row that fails logs the error to the console. A line below the list names the prefixes.

## Modes

The first character of the search text picks a mode (`modes.ts`, `parseQuery`); the placeholder follows the mode.

| Prefix | Mode | Shows |
| --- | --- | --- |
| none | Quick open | Empty: *Reopen closed tab: …* first, then the [[#Recent items]], then all commands. Typed: files and commands together, best match first, and a roll such as `d20` or `2d6+3` as *Roll …* |
| `>` | Commands | Only commands, plus *Switch campaign: …* rows |
| `@` | Files | The campaign's files (`fileItems.ts`): the whole path is matched, so a folder name narrows the list, a match in the file name wins; empty: recent files first |
| `#` | Library | See [[#Library]] |
| `/` | Dice | See [[#Dice]] |

Each row is a `PaletteItem` (`id`, `title`, optional `detail`, `shortcut`, `icon`, `run`); commands become rows through `commandRows()` in `CommandPalette.tsx`.

## Recent items

`recents.ts`: the workspace tells it when a tab is focused (`noteOpened`) and when the last tab of a file is closed (`noteClosed`; not while a layout is restored). The last 12 opened files are kept per campaign in this browser (`dm-recent-files:<campaign>`); the closed tabs (the last 20) only for the session and per campaign. Files that no longer exist are skipped. **Reopen closed tab** (palette command and first row of the empty palette) opens the file closed last that is not open again, in a new tab next to the active one.

## Library

`libraryItems.ts`. Entries of the campaign and global libraries (features, spells, stat sheets, items, tables) are listed at once; **Enter** opens the entry's card ([[Library Links#The card]]). After a short pause in typing (from two letters on) the searchable sources are asked as well, and their results join the list:

- **Creatures** of the D&D 5e SRD (when that extension is on) or of the game system's creature source (Steel Compendium): Enter starts a *new stat sheet* from the creature (type its file name in the sidebar, like *Stat Sheet from library*).
- **Features and items** of library sources ([[Library Sources]]): an item starts a new item file, a feature is saved to the campaign library and its card opens.

A source that fails or is offline is left out silently.

## Dice

`diceItems.ts`. `/2d6+3` offers *Roll 2d6+3* (it opens the dice roller with that roll, same notation as the roller's field, see [[Dice Roller]]); the campaign's saved common rolls ([[Dice Roller#Common rolls]]) are listed under it and filtered by the text; Enter rolls one. Without a prefix, text that reads as a roll with a die (`d20`, `2d6+3`) is offered as the first row too.

## Command registry

`registry.ts` holds the commands. A `Command` has an `id`, a `title`, an optional `shortcut` (a label only, the command does not bind the key), an optional `when()` (the command is listed only while it returns true) and a `run()`. `registerCommand(command)` returns a function that removes it again; registering an id twice replaces the command; `unregisterCommand(id)` removes one.

### Commands

| Command | When | Does |
| --- | --- | --- |
| *Print or save as PDF* | The focused tab shows a document (any type; not a file that cannot be read) | See [[#Printing]] |
| *Show backlinks* | The focused tab shows a file | `openBacklinks()`: the right sidebar, on phones a popup, see [[Backlinks]] |
| *Open settings* | Always | `openSettings()`, see [[Settings]] |
| *New stat sheet*, *initiative (encounter)*, *party*, *card index*, *item*, *text* | The campaign is writable | The toolbar's quick buttons (`createNamed`) |
| *New folder*, *New stat sheet / item from library…*, *New stat sheet from a creature source…* | Writable (the last: a creature source exists) | The sidebar's actions (`actions.ts`) |
| *Reopen closed tab*, *New empty tab*, *Close tab*, *Close other tabs in this tile*, *Close all tabs* | Something to act on | Workspace, see [[Canvas and Tiles]] |
| *Move tab to a new tile on the right / below* | Desktop layout, a tab is focused | Splits the tile (`panel.api.moveTo`) |
| *Toggle sidebar*, *Close campaign*, *Open library*, *Open dice roller* | Desktop (sidebar), campaign (others) | |
| *Switch campaign: …* | Listed in `>` mode and by search | Recent folders, this browser's copies, the example (`campaignItems()`) |
| *Next turn*, *Previous turn*, *Roll initiative for everyone*, *Sort initiative order*, *End encounter: reset rounds and initiative*, *Add participants or members* | The focused tab has the enabled button | Clicks the view's button marked `data-command="…"` (`viewCommands.ts`), so it does what the button does; *End encounter* only exists in edit mode ([[Initiative View]], [[Party View]]) |
| *Export file (download)* | The focused tab is a file | Saves open edits, then downloads the file as it is on disk |
| *Duplicate file* | Same, writable | Copies it beside itself under a free name (*name copy*) and opens the copy |
| *Export campaign as .zip* | A campaign is open | `exportZip()`, see [[Campaign Vault]] |

The core registers them in `builtin.ts` (printing, backlinks, settings) and `appCommands.ts` (the rest) at start-up (`main.tsx`).

### For extensions

`registerCommand`, `unregisterCommand` and the `Command` type are part of the host API ([[External Extensions#Host API]]). An extension must prefix its command ids with `<extension id>.`; removing or switching off the extension removes those commands (`unregisterCommandsOf`). An extension can also list `commands` on its `Extension` object; the registry registers them with it ([[Extension UI]]).

## Printing

The *Print or save as PDF* command (`print.document`, `print.ts`) prints the document of the focused tab, of **any type**. Data files (stat sheets, initiatives, parties, card indexes, items, …) are copied from their tab as they look (view or edit mode, with the typed field values and chosen options) into a `#print-root` element on the page. **Text files** are rendered instead, as they read in view mode with their name as the heading (`PrintedText.tsx`, a temporary React root), because the live editor only draws the lines near the visible part and a copy of it would be cut short. Then it calls `window.print()`. `print.css` hides the app and shows only that copy in light, paper-friendly colours with no scrolling limits; screen controls are left out: elements marked `data-no-print` (e.g. the **Notes** panel of a sheet, initiative or party while its notes are empty), the document header (type and save state), control buttons (`.icon-button`, `.secondary-button`, `.mana-button`: edit, add, enlarge, rests; values like rollable modifiers stay), the Edit/View toggle and the add rows and folds (*Add card*, *Add from library*, *Add participants*). **Number fields** print as just the number: no stepper arrows, no box, as wide as the number (`field-sizing: content`). Equipment rows print without fold chevrons, every name at the same indent, with the quantity right-aligned. In the print dialog choose *Save as PDF* (or a printer). The copy is removed after printing (`afterprint`). **Page breaks**: a card that doesn't fit on what is left of a page moves to the next page whole (`break-inside: avoid` on `.card` (sheet sections, party members, notes), `.combatant` (initiative participants) and `.card-index__item`); only a card taller than a page is split. **Stat sheets** are packed (`printPack.ts`): the copy is measured off-screen at the printed width (`print-measure`; the page box is planned as the smaller of A4 and Letter inside the 12 mm `@page` margins), then the cards are regrouped into pages of the sheet's columns, **at most two** (`.print-page` / `.print-column`). Each card goes into the first column on any page so far that still has room for it whole (`packColumns()`, tested), so small cards **move up** into gaps a tall card left, and each later page starts a new sheet of paper. Nothing stretches past the content, so no empty page is added at the end. Not yet: a dedicated print layout.

## Related

[[Stat Sheet View]] · [[Window Layout]] · [[Documents#Keyboard shortcuts]]
