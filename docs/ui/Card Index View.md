---
tags: [ui]
---
# Card Index View

Back to [[index]] · Shows a [[Card Index Format|Card Index]] file · Code: `src/features/cards/` (`CardIndexView.tsx`, `PlainCards.tsx`, `cardEdits.ts`, `cardMenu.ts`, `useCopyDrop.ts`) · Styles: `src/styles/card-index.css`, `src/styles/tables.css`

The tab view of card index files: **the whole file is one list, and each entry is a card of any kind**: a [[Random Tables View|random table]], a [[Spell List View|spell]], a feature, an item, a stat sheet or **any other file** (shown as a preview). It is built like the [[Spell List View]] and the [[Random Tables View]]: columns, drag and drop, one pencil and one `...` menu per card, and the library at the top of the storage hierarchy. Create a file with the toolbar's **New card index** button (`cards` icon, [[Window Layout#Toolbar]]) or **New Card Index** in the sidebar's new-file menu.

## Search, filter and sort

With more than one card, a bar sits above the cards (not in the one-card previews of a text): a **search box**, one **toggle chip per kind** that occurs in the file (*Random table*, *Spell*, *Item*, ... ; none pressed shows every kind, several show their union) and a **sort** menu: *File order* (default), *Name A–Z*, *Name Z–A* (case, markdown and digits like *2* before *10* are handled) and *Kind* (table, spell, feature, item, stat, file, picture; the file's order inside a kind). While anything is set the bar shows *n of m* and a *Clear* button, and *No card matches the search.* replaces an empty result.

The search needs every word to occur in the card's name or content: a table's entries, a spell's description and school, a feature's description and source, an item's notes, tags, rarity, damage and pack contents, a picture's caption, a file card's heading and path. Search, filter and sort only change what is shown; they are **not saved** and never reorder the file (`cardFilter.ts`). Dropping a card onto another or *Move up / down* still work on the file's own order, so reorder with *File order* in view.

## Picture cards

A picture card (`image` icon, `PictureCardView` in `PlainCards.tsx`) shows an image file of the campaign at the full width of its column (at most 28 em tall, never cropped). Clicking the image enlarges it in the lightbox of the [[Stat Sheet View#Portrait|portraits]]; the title opens the image file (Ctrl / Shift: new tab). In edit mode the title and an optional caption (inline markdown) are editable. The image is read from the campaign folder, so replacing the file updates the card; if the file is deleted the card says so. A picture card dragged out behaves like its file.

## Card kinds

**Card titles** (random tables, spells, features, items, stat blocks, files) share one look, `.tables__name` in `tables.css`: the heading style (body font, bold, spaced capitals, muted colour) at the size of the text of an inline preview. Left of the title sits the picture or the type's icon, centred with the text: an item's picture (the `chest` icon when it has none, see [[Item View]]), `table` for random tables, `scroll` for spells, `bolt` for features, the file type's icon for file cards; stat blocks keep their portrait. Item and stat cards use instead the font of the names in stat sheet cards (heading font, semi-bold, normal case, strong colour, at `1.15rem`). Icons, pictures and the link icon in a head are centred with the *first* line of the title (`--title-size` and `--title-lh` in `tables.css`), also when the title wraps. Only titles change, section headings like *Notes* keep theirs.

All kinds are *cards*: one frame with a draggable head (title, options menu), then a body. Random tables and spells keep the cards of their own views, so they behave exactly as there; features, items and stat sheets are new.

| Kind | Body | Head extras |
| --- | --- | --- |
| Random table | The table card of the [[Random Tables View]]: roll button, rows, die, row menus. A table that is moved into a *Random Tables* file keeps its links. Every card that is moved into another card index (or a table card into a tables file) takes the `[[Index#Card]]` links to it, in texts and in table entries, with it. | save to library |
| Spell | The spell card of the [[Spell List View]]: roll button, casting details, markdown description; [[Spell Links]] to the library and from stat sheets. | save to library |
| Feature | Source and the markdown description ([[Markdown Fields]]), as on a stat sheet. | save to library (feature library) |
| Item | Notes (in view mode fully rendered, scrolling inside the card when long) and the contents of a pack; an **Enlarge** button in the head (`expand` icon) opens the notes in a [[Popup]] (editable in edit mode, both stay in sync). Features have the same button for their description. The enlarged popup has an icon-only **Edit / Done editing** button (pencil / check) in the header, left of the close button, and shows the card like the [[Library]] does in view mode (`EntryBody`) and as the editable fields in edit mode (`PopupEditButton`, hidden when the whole file is in edit mode) that toggles the card's edit state, so a card can be enlarged and edited there. **No quantity**: items are counted only on stat sheets, so an item dragged in leaves its quantity behind and one dragged onto a sheet arrives with a quantity of 1. | save to library (item library), [[Item Links]] to the libraries and from stat sheets |
| File | A preview of any other file of the campaign (a text, initiative, party, tables, spell list or card index file ...) in its own **view mode**, read-only, exactly like the `![[File]]` tile of [[Text View#Embeds]] but inside the card's frame (`FileCardView` in `PlainCards.tsx`, the body of `EmbedPreview` with `frameless`). The name in the head (with the file type's icon) **opens the original file** (Ctrl / Cmd for a new tab); the **Enlarge** button (`expand` icon) shows the preview in a [[Popup]]; long previews scroll inside the card. The optional `heading` of the card narrows it to a heading or one table / spell / card. The card keeps no copy; a file that is missing says so. | Open file, Open in new tab |
| Stat sheet | The stat block of a campaign stat sheet, drawn like a member of a [[Party View|party]]: portrait, name (opens the sheet), armor class, summary line, hit points and the button bar (status effects, concentration, spells, features, resources). HP, conditions, concentration and resource use are written to the stat sheet. | |

How a card is drawn: the table and spell cards are rendered by their own views, each inside a one-card file (`miniTables()`, `miniSpells()` in `cardEdits.ts`); an edit of the card is written back into the index (`tableFromMini()`, `spellFromMini()`), and a card that leaves its mini file (removed, or moved into a tables or spell list file) is removed from the index.

## Layout

The same CSS columns as the [[Spell List View#Layout]]: at least 300 px wide, every card `break-inside: avoid`.

## Adding

Below the cards: **Add card** (a menu: *Random table*, *Spell*, *Feature*, *Item*; the new feature or item opens for typing) and **Add from library** (*Random table…*, *Spell…*, *Feature…*, *Item…*, from the pickers of the [[Library]]; the chosen entry is copied into the index). Stat sheets and other files are added by **dragging** them in (see below).

## The `...` menu and the pencil

Every card has a pencil (*Edit* / *Done editing*) and a `...` menu: *Edit*, *Move up*, *Move down*, *Remove …*; a feature or an item has the link options ([[Feature Links]], [[Item Links]]) and *Save to global library* / *Save to campaign library* (the global library, the top of the hierarchy, comes first), a spell the [[Spell Links|link options]], an item the [[Item Links|link options]], a stat card *Open stat sheet*, *Short rest* and *Long rest* (the same effects as the [[Stat Sheet View#Rests|rests of the stat sheet]], written to its file; a note under the summary says what came back). A card index file has **no tab-wide Edit / View toggle**: every card is edited with its own pencil (the tick of the card head ends it); `DocumentPanel` always passes `mode="view"` and `TileMenu` hides the toggle for `cardIndex`.

## Card tools

Every card head has the same tools, in the same place at its right end and in this order (`cardTools.tsx`, `cardToolsConfig.ts`): the chain icon of a linked card (a click opens the source; the title of a linked card opens it too; on a **table card** it sits left of the roll button / die field, right after the name), **Enlarge** (the card in a popup) and the `...` menu (only where the card can be changed). While a single card is being edited the `...` button is replaced by a **confirm tick** that ends editing (`onDone` of `CardOptionsTool`); the menu is still reachable by right-click. While a card is edited its bookmark and **Enlarge** buttons are hidden (`visibility: hidden` through `data-editing` on the card, so nothing moves). `CARD_TOOLS` says per kind which tools it has (feature, item, spell and table cards all have them; stat, file and picture cards have no link icon or library button). A table card's die button sits before the tools. Features, items and spells use the one `PlainCard` frame or the spell list frame; table cards the tables view's, but all three draw the tools with the same components. See [[Library Links#Random tables]].

## Right-click

A right-click on any card opens the options of its `...` button **plus the library entries** (*Save to campaign library* / *Save to global library*, or *Update in …* when the name is already there), at the pointer. This works the same on the cards of the [[Random Tables View]] and the [[Spell List View]] (rows of a table and text fields keep their own menus), and on the member cards of a [[Party View]]: *Edit*, *Open stat sheet*, *Move up / down*, *Remove from party*, and for a member linked to a stat sheet *Save to … library* (the stat sheet goes to the [[Library#Stat sheets|stat sheet library]]). Stat cards have no library and show their options only. Read-only tiles open no menu.

## Moving, copying and dragging

Drag a card by its head. The drop target decides the effect:

- **Onto the rows of a table card**: the table takes the drop (a link entry or a new entry, see [[Random Tables View]]) before the card swap does; the card swap only applies over the head, border and gaps of a table card (`takes()` in `CardIndexView.tsx`).
- **Onto another card of the index**: the middle swaps the two cards, near an edge the card goes before or after (like the [[Spell List View#Moving]]). Dropped on the empty space it goes to the end; while something is dragged over the empty space the whole view is outlined with the blue (mana) dashed frame, like a [[Party View|party]] (the same in the [[Random Tables View]] and the [[Spell List View]]).
- **Into another card index file** (a second tile): the card is **moved** (the source removes it when the drag ends).
- **Into a *Random Tables* file or a *Spell List* file**: table and spell cards move there, exactly as between those files ([[Random Tables View]], [[Spell List View#Moving]]). Tables and spells dragged from those files into an index become cards; a sheet spell dragged in is copied and the sheet's spell linked to the new card ([[Spell Links]]).
- **Onto a stat sheet** ([[Stat Sheet View#Dragging cards]]): a spell card is added to the Spellcasting card **linked** to the card; a feature card is **copied** to the sheet's features, an item card is added to its equipment **linked** to the card ([[Item Links]]). Features and items of a stat sheet can be dragged into an index (copied; the sheet's item then links to the new card).
- **Pictures**: drag an image file (png, jpg, gif, webp, avif, svg, bmp) from the sidebar into the index to add a **picture card** ([[#Picture cards]]; a picture already shown by a card is not added twice).
- **Other files**: drag any file from the sidebar (not a folder) into the index to add a file card previewing it (a file already shown by a file card is not added twice). Item files become linked item cards and stat sheets stat cards, as before. A file card dragged out behaves like its file.
- **Stat sheets**: drag a stat sheet file from the sidebar, or a member card of a [[Party View|party]], into the index to add a stat card. A stat card dragged out behaves like the sheet's file (initiative, party, a table entry).

Drops that make no sense (rows of a table, for example) are left to the card under the pointer, so rows move within their table as usual. Files dropped on the rows of a table card still link the rows.

**Dropping on a card index from outside**: a file dragged onto the **row of a card index in the sidebar** or onto its **tab header** is added as a card exactly like a drop on the open view (`dropIntoFile` in `features/workspace/dropIntoFile.ts`, cards built by `addFileCards` in `features/cards/addFileCards.ts`). The row highlights as a drop target like initiatives and parties do; library entries, features, items, spells and tables dragged onto the row or tab header are added as cards too. The "can only be dropped onto…" message appears only for other file types.

## In texts

`![[Odds and ends]]` shows the whole file in view mode and `![[Odds and ends#Darkvision]]` one card (by its name, any kind), without the enlarge button, with the card's name opening the file; a file with only one card is shown like that card. `[[Odds and ends#Darkvision]]` links open the file and scroll to the card, which flashes. Links follow renamed cards like those of the other files ([[Text View#Links]]).

## Stored by

[[Card Index Format]]. Spell links of stat sheets can point at a spell card of a card index (`file` = the index, `spell` = the card id): `useSpellLookup` reads the spell cards as a spell list.

## Stat cards and party members

A stat card is drawn like a member of a [[Party View|party]]: portrait, name (opens the sheet) with the sync link icon, armor class, summary line, hit points, button bar (status effects, spells, features, resources), concentration line and the rest options in the menu. Features that are [[Feature Links|linked]] show their source's content in the feature list on stat cards, party members and initiative cards alike.

**Enlarged cards use the library's popup layout.** A card of a kind the library knows (feature, item, spell, table) enlarges into the same popup as its library entry ([[Library Links#The card]]): features, items and spells large (`maximised`), a table as a **rollable** card (`TablesView` with `bare`, in a `fit` popup) instead of a plain list of rows.

**Saving to the library** is in a *Library* submenu of the `...` menu and the right-click menu of a card (*Save to / Update in global library*, *… campaign library*), not a bookmark button in the head; saving also links the card to the library entry it saved.

## Card head alignment

The icon, picture, link icon, roll button and buttons in a card head are centred with the **first line of the title**, even when the title wraps and whatever its font. `useTitleCentre()` (`features/cards/titleCentre.ts`, used by the heads of card index, random table and spell cards) measures the real font of the title on a canvas (ascent, descent, cap height, x-height, half-leading) and sets `--title-centre` on the head; `tables.css` positions the items from `--title-mid`. Without a canvas (tests) the middle of the line box is used. See [[Visual Style]] and [[index]].

The **link chain** of a linked card (always gray) (`CardLinkTool inline`) is the last symbol of the title's last line, like the source icon of a party member (`.card-title__link` in `tables.css`), a 12px box on the baseline moved by a relative offset so its middle is half a cap height up (`cap`/`ex` units of the title font, so it is text-aligned in any font) without changing the line spacing. While a title is edited as a field the chain stays a head item beside it. Icons next to text are always text-aligned: this is the standard for every new one.
