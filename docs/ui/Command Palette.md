---
tags: [ui]
---
# Command Palette

Back to [[index]] · Code: `src/features/commands/` · See also [[Backlinks]] · Styles: `command-palette.css`, `print.css`

**Ctrl+P** (Cmd+P on macOS) opens the command palette, a modal with a search field (without a focus ring: it always has the focus, the caret shows it) and a list of commands; the same key closes it. It replaces the browser's print dialog and works everywhere, also in text fields, except while another dialog is open. Print the sheet with the palette command below instead.

## Using it

Type to filter, **↑ / ↓** choose (wrapping around), **Enter** or a click runs the chosen command, **Esc** or a click outside closes. The command runs after the palette closed. A command that fails logs the error to the console.

## Search

`fuzzy.ts`: the typed letters must occur in the title in order (case and spaces ignored). Consecutive letters and letters at the start of a word score higher, so `print` finds *Print or save as PDF* before looser matches. An empty search lists every available command in registration order.

## Command registry

`registry.ts` holds the commands. A `Command` has an `id`, a `title`, an optional `shortcut` (a label only, the command does not bind the key), an optional `when()` (the command is listed only while it returns true) and a `run()`. `registerCommand(command)` returns a function that removes it again; registering an id twice replaces the command; `unregisterCommand(id)` removes one.

### Commands

| Command | When | Does |
| --- | --- | --- |
| *Print or save as PDF* | The focused tab shows a document (any type; not a file that cannot be read) | See [[#Printing]] |
| *Show backlinks* | The focused tab shows a file | `openBacklinks()`: the right sidebar, on phones a popup, see [[Backlinks]] |
| *Open settings* | Always | `openSettings()`, see [[Settings]] |

The core registers them in `builtin.ts` at start-up (`main.tsx`).

### For extensions

`registerCommand`, `unregisterCommand` and the `Command` type are part of the host API ([[External Extensions#Host API]]). An extension must prefix its command ids with `<extension id>.`; removing or switching off the extension removes those commands (`unregisterCommandsOf`). An extension can also list `commands` on its `Extension` object; the registry registers them with it ([[Extension UI]]). Bard uses this.

## Printing

The *Print or save as PDF* command (`print.document`, `print.ts`) prints the document of the focused tab, of **any type**. Data files (stat sheets, initiatives, parties, card indexes, items, …) are copied from their tab as they look (view or edit mode, with the typed field values and chosen options) into a `#print-root` element on the page. **Text files** are rendered instead, as they read in view mode with their name as the heading (`PrintedText.tsx`, a temporary React root), because the live editor only draws the lines near the visible part and a copy of it would be cut short. Then it calls `window.print()`. `print.css` hides the app and shows only that copy in light, paper-friendly colours with no scrolling limits; screen controls are left out: elements marked `data-no-print` (e.g. the **Notes** panel of a sheet, initiative or party while its notes are empty), the document header (type and save state), control buttons (`.icon-button`, `.secondary-button`, `.mana-button`: edit, add, enlarge, rests; values like rollable modifiers stay), the Edit/View toggle and the add rows and folds (*Add card*, *Add from library*, *Add participants*). **Number fields** print as just the number: no stepper arrows, no box, as wide as the number (`field-sizing: content`). Equipment rows print without fold chevrons, every name at the same indent, with the quantity right-aligned. In the print dialog choose *Save as PDF* (or a printer). The copy is removed after printing (`afterprint`). **Page breaks**: a card that doesn't fit on what is left of a page moves to the next page whole (`break-inside: avoid` on `.card` (sheet sections, party members, notes), `.combatant` (initiative participants) and `.card-index__item`); only a card taller than a page is split. **Stat sheets** are packed (`printPack.ts`): the copy is measured off-screen at the printed width (`print-measure`; the page box is planned as the smaller of A4 and Letter inside the 12 mm `@page` margins), then the cards are regrouped into pages of the sheet's columns, **at most two** (`.print-page` / `.print-column`). Each card goes into the first column on any page so far that still has room for it whole (`packColumns()`, tested), so small cards **move up** into gaps a tall card left, and each later page starts a new sheet of paper. Nothing stretches past the content, so no empty page is added at the end. Not yet: a dedicated print layout.

## Related

[[Stat Sheet View]] · [[Window Layout]] · [[Documents#Keyboard shortcuts]]
