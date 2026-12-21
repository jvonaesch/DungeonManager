---
tags: [ui]
---
# Command Palette

Back to [[index]] · Code: `src/features/commands/` · Styles: `command-palette.css`, `print.css`

**Ctrl+P** (Cmd+P on macOS) opens the command palette, a modal with a search field and a list of commands; the same key closes it. It replaces the browser's print dialog and works everywhere, also in text fields, except while another dialog is open. Print the sheet with the palette command below instead.

## Using it

Type to filter, **↑ / ↓** choose (wrapping around), **Enter** or a click runs the chosen command, **Esc** or a click outside closes. The command runs after the palette closed. A command that fails logs the error to the console.

## Search

`fuzzy.ts`: the typed letters must occur in the title in order (case and spaces ignored). Consecutive letters and letters at the start of a word score higher, so `print` finds *Print or save as PDF* before looser matches. An empty search lists every available command in registration order.

## Command registry

`registry.ts` holds the commands. A `Command` has an `id`, a `title`, an optional `shortcut` (a label only, the command does not bind the key), an optional `when()` (the command is listed only while it returns true) and a `run()`. `registerCommand(command)` returns a function that removes it again; registering an id twice replaces the command; `unregisterCommand(id)` removes one.

### Commands

| Command | When | Does |
| --- | --- | --- |
| *Print or save as PDF: stat sheet* | The focused tab is a stat sheet | See [[#Printing]] |
| *Open settings* | Always | `openSettings()`, see [[Settings]] |

The core registers them in `builtin.ts` at start-up (`main.tsx`).

### For extensions

`registerCommand`, `unregisterCommand` and the `Command` type are part of the host API ([[External Extensions#Host API]]). An extension must prefix its command ids with `<extension id>.`; removing or switching off the extension removes those commands (`unregisterCommandsOf`). The API is in place but no extension uses it yet.

## Printing

The most basic print: the *Print or save as PDF: stat sheet* command copies the focused stat sheet tab (as it looks, view or edit mode, with the typed field values) into a `#print-root` element on the page and calls `window.print()`. `print.css` hides the app and shows only that copy in light, paper-friendly colours with no scrolling limits; elements marked `data-no-print` are left out. In the print dialog choose *Save as PDF* (or a printer). The copy is removed after printing (`afterprint`). Not yet: other file types, page breaks, a dedicated print layout.

## Related

[[Stat Sheet View]] · [[Window Layout]] · [[Documents#Keyboard shortcuts]]
