---
tags: [ui]
---
# Library Links

Back to [[index]] · Code: `src/features/library/` (`LinkedName.tsx`, `sameNameLinks.ts`, `useDecoupleMissing.ts`, `useSaveToLibrary.ts`), `src/features/text/CollapsibleMarkdown.tsx`

What features, items and spells of a [[Stat Sheet View|stat sheet]] share when they are **linked** to the libraries or to cards ([[Feature Links]], [[Item Links]], [[Spell Links]]). The hierarchy is the same everywhere: **global library, campaign library, card index / spell list, stat sheet**.

## The name is a link

A linked entry shows its name as a link (the library colour, underlined on hover) instead of inline markdown: a click opens its source, which is the card index or spell list file in a new tab, or for a library link the entry as a [[#Library card|maximised card]] (the library dialog only where the kind of entry is not known). The click does not fold the row or start a drag. An entry without a link keeps a name that is inline markdown (bold, italic, links). In edit mode a synced entry shows the same link in place of its name field.

## Library card

`LibraryCardPopup.tsx` (open with `openLibraryCard()` from `libraryCardStore.ts`, mounted once in `App.tsx`) shows one library entry large, in a [[Popup]]: a **spell** with level, damage and casting details and its rendered description, a **feature** or **item** with its markdown text (and pack contents), a **random table** with its rows, a **stat sheet template** with its summary. The title says the kind and name, the first line the library it comes from (the global one is looked up first unless the link names the campaign library). When the entry is gone the popup says so and offers *Open the library*. Clicks on linked names (stat sheets, cards, item files), the *Show library entry* menu entries and the library links of texts all open it.

## Links in texts

Texts, inline markdown fields and random table entries can link into the libraries (`libraryRef.ts`):

| Syntax | Meaning |
| --- | --- |
| `[[library:spell/Goblin Gamble]]` | The spell of that name; the kind word is `feature`, `spell`, `item`, `table` or `sheet` (plural and `creature` / `character` work too) |
| `[[library:item/Lucky Tooth\|a lucky tooth]]` | With an alias |
| `[[library:Goblin Gamble]]`, `[text](library:Goblin%20Gamble)` | Without a kind: spells, items, features, tables, then sheets are searched; names with spaces in `[text](…)` links are percent-encoded or in `<…>` |

A click opens the entry as a [[#Library card]]; a link that finds no entry is dimmed like a missing note. `[[` offers the entries as `library:kind/Name` after the files. The links update when the libraries load or change. In a [[Random Tables View|random table]] such an entry stays plain markdown (the card is not a file, so it has no file icon), so a loot row can be `A pouch and [[library:item/Lucky Tooth|a lucky tooth]]`.

**Linking a library-synced document.** A file that is synced to a library entry (an item file with its bookmark) is still linked **as the file**: `[[Caravan Silver Dagger]]` opens the item file, and an item card or sheet item linking to it also remembers the library name ([[Item Links]]). If the file is deleted the link falls back to the library: a `[[Name]]` with no file shows the library entry **of the same name** as a card, and a sheet item or card keeps following the library entry instead of becoming a copy.

## Link options

The `...` menu of a feature, item or spell offers, for an entry without a link:

- **Link to “Name” in the global library** and **… campaign library**: only when that library has an entry with the *same name* (case ignored), one click to link right to it.
- **Link to library …**: pick any entry of the libraries.

and for a linked entry: whether it **updates from its source**, **Open card index / spell list / library** and **Unlink** (keeps the content shown now).

## Saving to a library links

*Save to global library* / *Save to campaign library* on a feature, spell or item of a stat sheet (`...` menu) also **links** the entry to what it saved (updating from it). An entry that already has a link keeps it. Features and items link to the global library directly, so picking a global entry copies nothing into the campaign library.

## Source gone: decoupled

When the source of a link no longer exists (the library entry was deleted, or the card or spell was removed from its file) the entry **loses its link and keeps the content it had**. This happens when the sheet is editable and the data is loaded: a card index that is not loaded yet, or the campaign library before it was read, never counts as gone. The global library is kept per browser or installation, so a link to an entry a computer's global library lacks is decoupled there as well.

## Long descriptions

Item notes (and any description shown through `CollapsibleMarkdown`) render **full markdown** like spell and feature descriptions. A note that **renders on a single line** is shown whole under the name (`rendersOnOneLine()` measures the rendered block against its line height, so the width of the card decides, not the number of characters); anything else is **folded** to one row with a chevron and its first line in plain words; opening it renders the whole markdown (lists, tables, headings), with nothing clipped. Spells and features never show a description inline, they always fold behind their chevron. See [[Markdown Fields]].

Related: [[Stat Sheet View]], [[Library]].
