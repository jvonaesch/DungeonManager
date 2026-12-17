---
tags: [ui]
---
# Library Links

Back to [[index]] · Code: `src/features/library/` (`LinkedName.tsx`, `LibraryEntryCard.tsx`, `LibraryDialog.tsx`, `libraryRef.ts`, `libraryCardStore.ts`, `sameNameLinks.ts`, `useDecoupleMissing.ts`, `useSaveToLibrary.ts`, `renameLinks.ts`), `src/features/text/CollapsibleMarkdown.tsx`

What features, items and spells of a [[Stat Sheet View|stat sheet]] share when they are **linked** to the libraries or to cards ([[Feature Links]], [[Item Links]], [[Spell Links]]). The hierarchy is the same everywhere: **global library, campaign library, card index / spell list, stat sheet**.

## The name is a link

A linked entry shows its name as a link instead of inline markdown (it keeps the normal title colour, no blue or underline; the pointer cursor and a library-coloured hover show that it is clickable): a click opens its source, which is the card index, spell list or item file in a new tab, or, for a library link, **the library's own edit popup** for the entry (`LibraryEntryEditor` in `LibraryDialog.tsx`, opened with `editLibraryEntry()`; the same popup, title field and *Cancel* / *Save* buttons as editing it in the [[Library]] editor, the popup first shows the entry **read-only** (view mode) with an *Edit* button in its footer that switches to the form; new entries open straight in the form); when the entry no longer exists the read-only maximised card ([[Library Links#The card]]) says so. It no longer opens the library search dialog. The click does not fold the row or start a drag. An entry without a link keeps a name that is inline markdown (bold, italic, links). In edit mode a synced entry shows the same link in place of its name field.

## The card

`LibraryEntryCard.tsx` (mounted once in `App.tsx`, opened with `openLibraryEntry()` from `libraryCardStore.ts`) shows one library entry in a maximised [[Popup]] (`maximised` prop: almost the whole window): the title, which library it is from, and for a feature its source and description, for a spell its level, casting details, damage and description, for an item its notes and pack contents, for a stat sheet its summary, armor class, hit points, features and notes, and for a random table the table drawn exactly as its card in the [[Random Tables View]] (view mode, rollable, nothing editable; `TableEntryCard` in `LibraryEntryCard.tsx`, the same card as in the library's read-only and edit popups). Descriptions are rendered markdown. The card follows edits of the library and says so when its entry was deleted.

## Links in text

Markdown reaches the library with wiki links whose name starts with `library:`:

| Syntax | Meaning |
| --- | --- |
| `[[library:Goblin Gamble]]` | The entry with that name; the campaign library is searched before the global library, the kinds in the order spell, feature, item, table, stat sheet. |
| `[[library:spell/Goblin Gamble]]` | The same, restricted to one kind: `feature`, `spell`, `item`, `sheet` (or `stat sheet`), `table` (a name containing `/` still works when what comes before it is no kind). |
| `[[library:item/Rope\|a rope]]` | With an alias. |
| `[a rope](library:item/Rope)` | The same as a markdown link (also in the live editor); the kind can be left out (`[a rope](library:Rope)`); a name with spaces can be written as it is (`[x](library:spell/Goblin Gamble)`, read by `markdown.ts` and the live editor's own pass `SPACED_LIBRARY_LINK`), in angle brackets (`[x](<library:spell/Goblin Gamble>)`) or percent-encoded (`library:spell/Goblin%20Gamble`). |

Without an alias a link shows **only the entry name** (`[[library:spell/Water Walk]]` reads "Water Walk", like a normal `[[Note]]`), and so does a markdown link with empty text (`[](<library:spell/Water Walk>)`) in rendered text; the live editor hides the `library:kind/` part while the cursor is outside the link, and table entries show the name too (`libraryLinkLabel()` in `libraryRef.ts`). Aliases stay as written.

Pressing the link (rendered text, live editor, table entries, notes) opens the card instead of a file; an entry that does not exist is shown dimmed with a dashed underline. The `[[` autocomplete also lists the library entries (type `library`). `libraryRef.ts` parses and resolves the targets. The live editor judges "missing" when it draws the link, so it notices a library that is read later at the next edit.

## Embeds

`![[library:table/Goblin Gamble sparks]]` (same names and kinds as the links above, also `![[library:feature/…]]`, `spell`, `item`, `sheet`) **embeds the entry** instead of linking to it: a random table is drawn as a rollable card, every other kind as a tile with the body of its [[Library Links#The card|card]]. It works wherever markdown does, including the descriptions of library entries and cards (the Goblin Gamble spell of the example embeds the library table *Goblin Gamble sparks*). The campaign library is searched before the global one. The title opens the entry's card; the title of an embedded **random table** opens the library's own popup for it instead (view mode with an *Edit* button, `editLibraryEntry()`), whose table card fills the width of its popup (up to 44rem, slimmer on a narrow window) (`.library-card[data-kind='tables']` in `library.css`) in a popup that is only as tall as its content. An entry that does not exist is shown as a missing link. Entries that embed themselves, or each other, stop at the second occurrence with a note, and embeds are drawn two levels deep at most (`EmbedPreview.tsx`, `embedOf()` in `embeds.ts`). See also [[Text View#Embeds]].

## Link options

The `...` menu of a feature, item or spell offers, for an entry without a link:

- **Link to “Name” in the global library** and **… campaign library**: only when that library has an entry with the *same name* (case ignored), one click to link right to it.
- **Link to library …**: pick any entry of the libraries.

and for a linked entry: whether it **updates from its source**, **Open card index / spell list / library entry** and **Unlink** (keeps the content shown now).

## Right-click menu

Items, spells and features share one layout for their link options in the right-click menus on a stat sheet (view mode, and the `...` menu in edit mode; `layoutLinkMenu` in `linkMenuLayout.ts`): right under *Edit* the **single most important** option, in this order: the entry's own *Linked to …* submenu when it is linked; else **link to the file** with the same name (an item file, or an item, spell or feature card of a card index); else **link to the library** entry with the same name; else *Make item file* (items) or *Link to library …*. Everything else goes into a **File** submenu (other file options, *Make item file*) and a **Library** submenu (the other same-name entries, *Link to library …*, *Save to / Update in … library*); empty submenus are left out. Spells with a damage text also get *Add attack roll* ([[Stat Sheet View#Attacks from items]]). The file match is looked up lazily in the card indices of the campaign (`useSameNameCards` in `cardFileLinks.ts`).

## Saving to a library links

*Save to global library* / *Save to campaign library* on a feature, spell or item of a stat sheet (`...` menu) also **links** the entry to what it saved (updating from it). An entry that already has a link keeps it. Features and items link to the global library directly, so picking a global entry copies nothing into the campaign library.

## Fallback to the library

A stat sheet item or spell that is linked to a **card, item file or list spell which itself follows a library entry** keeps linking to the file (not straight to the library), but also remembers the library entry (`global` / `library` next to `file`, written by `libraryFallback()` when an item card, item file or list spell is dropped onto a sheet or card index, and when a sheet spell that follows a library spell is dropped into a spell list or card index, where the sheet's spell is linked to the new card). While the file, card or spell exists nothing changes; when it is **removed** the link falls back to the library entry (`effectiveItemLink()`, `effectiveLink()` and `effectiveFeatureLink()`): the content is read from the library entry, the name opens its card, and only when that is gone too the entry is decoupled (next section).

## Random tables

A **table card of a card index** can link to a table of the campaign or the global library (`link: { library | global, sync }`, `tableLinkSchema` in `types/tables.ts`, logic in `tables/tableLinks.ts`, menu in `tables/tableLinkMenu.ts`). Cards added from the library (the *Random table…* entries, drag and drop with the setting *Link entries dragged from the library* on, the library menus) are linked and synced; *Link to library table…* and same-name entries link an existing card. A synced card **shows the source's name, die and rows** (`resolveTable()`), keeps its own copy underneath and **edits go to the library entry** (and the card's own copy), also a rename; *Open library entry* (or the chain icon after the name) opens it, switching sync off / unlinking in the *Linked to …* submenu keeps what is shown as the card's own content. The title colour does not change when linked. A deleted library entry decouples the card like any link. Tables files (deprecated) have no links.

## Renaming

Renaming a library entry (in the library editor) relinks everything that named it: the `link.library` / `link.global` of the features, spells and items of every stat sheet and the cards of every card index in the campaign follow the new name (`renameLibraryLinks()` in `renameLinks.ts`, announced by `onLibraryRename()` in `libraryStore.ts`, applied to all JSON files by `updateLibraryLinks()` in `documents/references.ts`; open files go through the document store, so it can be undone). Only the campaign library's links change for a campaign library entry and only global links for a global one; links in markdown texts (`[[library:…]]`) are not rewritten. Stat sheets are not linked by name this way, and table links are not rewritten on rename yet.

## Source gone: decoupled

When the source of a link no longer exists (the library entry was deleted, or the card or spell was removed from its file) the entry **loses its link and keeps the content it had**. This happens when the sheet is editable and the data is loaded: a card index that is not loaded yet, or the campaign library before it was read, never counts as gone. The global library is kept per browser or installation, so a link to an entry a computer's global library lacks is decoupled there as well.

## Long descriptions

Item notes (and any description shown through `CollapsibleMarkdown`) render **full markdown** like spell and feature descriptions. A note that **renders on a single line** is shown whole under the name (`rendersOnOneLine()` measures the rendered block against its line height, so the width of the card decides, not the number of characters); anything else is **folded** to one row with a chevron and its first line in plain words; opening it renders the whole markdown (lists, tables, headings), with nothing clipped. **Item cards of a card index** are the exception: their description is always rendered whole (`.card-index__description`, tables and embeds included) and scrolls inside the card when taller than its maximum height; stat sheet items and item files keep the folding. Spells and features never show a description inline, they always fold behind their chevron. See [[Markdown Fields]].

Related: [[Stat Sheet View]], [[Library]].

Clicking a linked name that follows a card of a card index or spell list opens that file in a new tab, scrolls to the card and lets it flash (`openLinkSource` asks the view through `useTableFocus`, like [[Text View#Links]]).
