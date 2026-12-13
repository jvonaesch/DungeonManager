---
tags: [ui]
---
# Library Links

Back to [[index]] · Code: `src/features/library/` (`LinkedName.tsx`, `sameNameLinks.ts`, `useDecoupleMissing.ts`, `useSaveToLibrary.ts`), `src/features/text/CollapsibleMarkdown.tsx`

What features, items and spells of a [[Stat Sheet View|stat sheet]] share when they are **linked** to the libraries or to cards ([[Feature Links]], [[Item Links]], [[Spell Links]]). The hierarchy is the same everywhere: **global library, campaign library, card index / spell list, stat sheet**.

## The name is a link

A linked entry shows its name as a link (the library colour, underlined on hover) instead of inline markdown: a click opens its source, which is the card index or spell list file in a new tab, or the library dialog for a library link. The click does not fold the row or start a drag. An entry without a link keeps a name that is inline markdown (bold, italic, links). In edit mode a synced entry shows the same link in place of its name field.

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
