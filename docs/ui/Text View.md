---
tags: [ui]
---
# Text View

Back to [[index]] · Shows a **markdown file** (`.md`, `.markdown`) of the [[Campaign Vault]] · Code: `src/features/text/` (`TextView.tsx`, `LiveEditor.tsx`, `livePreview.ts`, `listKeys.ts`, `tabKey.ts`, `markdown.ts`, `links.ts`, `linkActions.ts`, `textUi.ts`) · Styles: `src/styles/text.css`

Besides the JSON [[Data Files]], a campaign can hold plain **notes** written in markdown, like an [Obsidian](https://obsidian.md) vault. They are *not* data files: no `type` or `version`, no schema, and they are never rejected for their content (`parseDocument()` in `documentStore.ts` skips JSON parsing for markdown paths). They open in this view in the tab, with *Text* and the `text` [[Icons|icon]] in the header.

Create one with the toolbar's **New text** button (creates *New text.md* in the current folder and focuses its title, like the other [[Window Layout#Toolbar|new file buttons]]), or with **New Text** in the sidebar's new-file menu. Folders with `.md` files copied in from outside show them like any other file; the sidebar hides the extension.

## Title and file name

The big name at the top **is the file name**. Clicking it edits it in place ([[Documents#Document titles]]); when editing ends the file is renamed after it, in the same folder (a number is added when the name is taken), open tabs follow and links to the file are rewritten ([[#Links and renames]]). Unlike data files this does not depend on the setting *Rename files with their documents*, because a note has no name apart from its file. In read-only campaigns the title is plain text.

## Editing

A text **opens in edit mode** (always, whatever the default mode of *Settings* says): in a writable campaign it is an editor. The tile's **Edit/View toggle** switches a tab to *View* (not on the phone, where a text is always edited): the rendered text, which **cannot be edited**, title included. The mode is per tab and not saved. Every change goes into the file at once and saves like any edit ([[Documents#Saving]]: autosave when the editor loses focus, or Ctrl+S). Read-only campaigns only show the rendered text (see [[#What is rendered]]). An empty text shows no placeholder; the whole area of the tile is part of the editor: a click puts the cursor at the end of the text and a right-click opens the text menu (see *Insert table* in [[#Tables]]); there is no *Show JSON source* entry for texts.

### Live editing

The editor is [CodeMirror 6](https://codemirror.net/) (`LiveEditor.tsx`, lazy-loaded when the first writable text opens, so the app itself does not grow). The file stays **plain markdown**: the editor only *draws* it, it never reformats, so `[[wikilinks]]`, `==highlight==`, front matter and everything else are saved exactly as typed. Drawing is done by `livePreview.ts`, a CodeMirror extension that reads the markdown syntax tree and decorates it, in the style of Obsidian's *Live Preview*:

- **Headings** are large (the same sizes and heading font as the rendered text), **bold**, *italic*, ~~strikethrough~~, ==highlight==, `inline code`, links, lists, quotes and code blocks look like their rendered form; the CSS is in `text.css` next to the rendered text's, with the same colours and sizes.
- **Markdown symbols** are hidden unless the cursor is there. For **inline elements** (bold, italic, strikethrough, `==highlight==`, `inline code`, `[text](url)`, `[[wikilinks]]`, pictures, dice codes, embeds) this is **per element**: only the element the cursor or selection is in or right beside shows its symbols (dimmed, to edit); the rest of the line is drawn formatted. For **line-level symbols** (`#`, `>`, list markers, task boxes, callout markers, rules) it is per line: they show on the lines the cursor or selection touches. While the editor is not focused all symbols are hidden.
- **Lists** show real bullets and use a **hanging indent**: a wrapped line starts under the item's text, not under the marker (a line decoration with `padding-left` and a negative `text-indent`; the leading whitespace and the marker box have fixed em widths so it works with the proportional font, also while the cursor shows the raw `- `; lines that continue the item's paragraph share the inset, their own leading spaces collapse); **task** markers `[ ]` / `[x]` are drawn as checkboxes that toggle the marker when clicked. Enter in a list continues it (next bullet, next number, new unchecked task), Enter on an empty item ends it (`listKeys.ts`).
- **Tab** inserts a tab character (replacing a selection) instead of moving the focus; with the `[[` suggestion list open it picks the suggestion. For keyboard users the escape is **Esc, then Tab**: that Tab moves the focus as usual (`tabKey.ts`).
- **Callouts**: a quote whose first line is `[!type] Title` (`> [!warning] Careful`) is drawn as a coloured box with the title in bold; without a title the type is the title. `note`/`info` (and unknown types) are blue, `tip`/`success`/`important` green, `warning`/`caution`/`question` yellow, `danger`/`error`/`bug` red, `quote` grey (`calloutFamily()` in `markdown.ts`). The rendered text draws them the same way. **Folding** like Obsidian: `[!note]-` starts folded, `[!note]+` starts open, both fold by a click on the chevron at the end of the title line (the rendered text uses `<details>`). The folded text stays in the file; the fold state is not saved (`calloutFold.ts`).
- **Front matter** (`---` … `---` at the very top) is shown in a dimmed monospace font and never styled as markdown.
- **Links**: `[[Name]]` and `[text](path)` are drawn as links, dimmed with a dashed underline when the file does not exist (the same resolving as in [[#Links]]). Aliases show only the alias while the cursor is not in the link. A click on a link the cursor is **not in** follows it (also by touch); in the link being edited, **Ctrl or Cmd + click** follows it, a plain click edits. **Ctrl or Cmd + click** (without Shift) on any link, in the cursor's link, table cells, embeds and the rendered text alike, opens the file in a **background tab** ([[Canvas and Tiles#Opening files]]). Links to files follow the tab rules of [[Canvas and Tiles#Opening files]] (see [[#Embeds]]): they replace the active tab, unless Ctrl/Cmd+Shift is held or *Always open files in a new tab* is on.
- **Pictures**: `![alt](path)` and `![[picture.png]]` pointing at a picture of the campaign are drawn as the picture while the cursor is not in them (`PictureWidget` in `editorWidgets.ts`, loaded from the campaign folder; pictures from web addresses are never loaded, the alt text is shown). With the cursor in it the markdown shows.
- **Tables**: a markdown table is drawn as a real table (column alignment, bold, links, code …) while the cursor is outside it; cells are **edited in place** ([[#Tables]]), and moving the cursor into it (or a click beside the cells) shows the markdown lines to edit (`tableField.ts`, a block widget). Only tables that start at the beginning of a line (not inside a quote or list) are drawn.
- **Clicks place the cursor where pressed**: on text, bullets, callout labels and pictures the editor puts the cursor at the click (next to the widget for a drawn bullet, picture or embed, so its markdown shows); a press on an embed tile outside its buttons and links puts the cursor at the embed; a press on the padding beside the text or below the last line puts it at the nearest position (the end below the text). **Arrow keys** work as in any editor: Left/Right step over hidden line symbols and drawn widgets (picture, embed, table, bullet) in one press, but through the text and symbols of an inline element (`[[`, `**`, `](url)`) one letter at a time (the first press into an element shows its symbols; they are not atomic), Up/Down follow the visual lines. Buttons (dice, embed head, checkboxes, callout chevrons) and links keep their own action.
- **Never put a vertical `margin` on an editor line or block widget** (headings, rules, the table widget): CodeMirror measures heights without margins, so every click and arrow key below would land a line off. Use `padding`; `editorCss.test.ts` guards this.
- **Heading completion**: typing `#` after a note name, `[[Goblin#`, lists that note's headings (read from the open document or the file); `[[#` lists the headings of the text itself. After the name of a Random Tables file, `[[Loot#`, it lists the file's tables. Picking one writes it and closes the brackets.
- **Embeds**: `![[Doc]]`, `![[Doc#Heading]]` and `![[Tables#Table]]` are drawn as a small panel while the cursor is not in them, see [[#Embeds]].
- **Autocomplete**: **Tab** (like Enter) picks the highlighted entry; the cursor then sits at the end of the link text, still inside the closing `]]`. Typing `[[` lists the campaign's files (notes first, then data files, then the rest) filtered as you type; picking one writes a name that resolves back to exactly that file (`wikiSuggestions()` in `links.ts`: the plain name when unique, otherwise the path without extension, otherwise the whole path) and closes the brackets. `[` closes itself with `]`, so typing `[[` is enough.
- **Undo**: Ctrl+Z / Ctrl+Y while typing in the editor use the editor's own history, like any text field ([[Documents#Undo and redo]]); the same keys work with the focus on a table or in one of its cells (a cell undoes its own typing first, then the note's history takes over); when the file changes from outside (undo of the tab, the file reloaded from disk) the editor follows with the smallest possible change (`minimalChange()`), keeping the cursor.
- **Mobile**: the editor is a normal editable area, so the on-screen keyboard, selection handles and spell check work as in any text field. It asks for sentence capitals and autocorrect, scrolls the cursor above the on-screen keyboard when the visual viewport shrinks, and on touch screens (`pointer: coarse`) the chevron, checkboxes and completion list get larger targets. Links open on a tap away from the cursor's line, as with a click. **Still to test on real devices:** the keyboard's behaviour with `[[` auto-closing and the completion list, long-press selection around hidden symbols, and tapping the table widget.

The same editor is used for the **notes** of a [[Stat Sheet View#Notes|stat sheet]] (`MarkdownNotes.tsx`).

Not drawn yet: tables inside quotes or lists (kept as text). The bundle is built without `@codemirror/lang-markdown` (it would add the HTML, CSS and JavaScript languages); `LiveEditor.tsx` builds the markdown language from `@lezer/markdown` with the GFM extensions and `listKeys.ts` replaces its Enter handling.

### Typing helpers

- Typing `(`, `[`, `{`, `*` or `_` writes the counterpart and puts the cursor between; with text selected the symbols wrap the selection. Typing the closer in front of an identical one steps over it, and `*|*` followed by `*` becomes `**|**`. (`markdownPairing` in `pairing.ts`, used by the live, inline and table-cell editors.) Autocomplete does not double an existing `]]`.
- A markdown table is always drawn as a table; a cursor that would land inside one moves to its end (coming from above) or start (from below).
- Task checkboxes (`- [ ]`) can be toggled in the rendered view too (`toggleTask` in `markdown.ts`); the file changes, so it needs a writable file.

### Picture and tags

In edit mode the header has a picture button and a tag button. The picture (`image:` in the front matter) shows left of the title and is edited like a character portrait; tags (`tags: [a, b]`) are a chip list under the buttons. Toggling a button off only hides the field; the value stays. Front matter handling is in `frontMatter.ts`, the controls in `NoteMeta.tsx`. The setting *Show front matter in notes* (default off) shows the whole front matter as a table at the top of the rendered view.

### Tables

**Around a table.** The cursor **never rests on a table**: a cursor that would stand in it, or on its first or last character, moves to the empty line below it (clicking or moving forward at its end) or to the end of the line above it (clicking or moving backward at its start), so Left and Right step over a table (`settleOutsideTable()`). The text below a table stays one empty line away from it (a line directly under the last row would read as one more row and seem to vanish): typing or pasting on that line, or on the empty line above a table, keeps the empty line (`outsideTableInsert()`, `keepInputOutOfTables`), and Backspace or Delete that would delete the table or pull the text up to it only moves the cursor over the table instead (`keepTableSeparated`). An explicit selection or the *Delete table* menu entry still deletes a table. All in `tableField.ts`.

**Delete on a selection** removes whole rows, whole columns or the whole table when the selection covers them (the header row is only emptied; `deleteCells()` in `tableEdit.ts`); any other selection is emptied. Cut still only empties. Two details: a `|` inside a `[[link|text]]` does not split a cell (no `\|` needed), and pasting a table directly below or above another one puts an empty line between them, so they stay two tables (`separatedPaste()` in `tableField.ts`).

Markdown (pipe) tables are editable without touching the pipes (not the app's [[Random Tables View|random tables]]). The logic is plain data code in `tableEdit.ts` (parse the lines into raw cell texts, change rows, columns and alignment, write the lines back; `|` typed in a cell is escaped as `\|`); `TableWidget` in `editorWidgets.ts` is the interface:

- **Menu**: right-click a cell: *Insert…* (row above / below, column left / right), a red *Delete…* with an × icon (row, column), *Align column*, and *Delete table*, every entry with an icon (`row-add-before`, `column-add-after`, `row-remove`, `align-left` … in [[Icons]]); *Delete table* asks for confirmation first.
- **Insert table**: right-click in the text → *Insert table*. On a line of an existing table the new table goes below the **whole** table (never into its middle, which would merge the two), always with an empty line between. It adds a 3 × 2 table (header *Column 1…3*, two empty rows) below the line of the click, or on the line when it is empty, and puts the cursor in its first header cell. The same menu has *Cut*, *Copy* and *Paste* (it replaces the browser's menu; hold **Shift** while right-clicking for that).
- **Edit a cell**: a click on a cell of the drawn table (a link in it only follows with Ctrl or Cmd-click) turns it into a small **live editor** of the cell's markdown (`cellEditor.ts`: a one-line CodeMirror with the same extensions as the text: markdown language, live preview, `[[` autocomplete, so bold, links, code … look and behave exactly as outside a table, symbols hidden away from the cursor, link and heading suggestions) and puts the text cursor where you clicked (`rawOffset()` maps the spot in the drawn text onto the markdown). **Tab** / **Shift+Tab** move to the next / previous cell (Tab picks a suggestion while the `[[` list is open; in the last cell it adds a row), **Enter** moves down (and adds a row below the last one), **Escape** drops the change. Leaving the cell writes it back into the file (one undo step per cell); unchanged cells never touch the document. Cells are one line; a pasted line break becomes a space.
- **Rows and columns**: right-click a cell → *Insert row above / below*, *Delete row*, *Insert column left / right*, *Delete column*, *Align column* (default, left, center, right) and *Delete table*. The header row cannot be deleted and the last column stays. Every change rewrites the table's lines as `| a | b |` with a `---` / `:---:` delimiter row (other tables of the text stay as typed).
- **Several cells**: dragging over other cells (also **out of the cell being edited**: the text selection turns into a cell selection and the edited cell is written back), or Shift+click on a second cell, selects the rectangle between them (highlighted; the cell being edited is finished first). **Delete** or Backspace empties them (the table keeps its shape), **Ctrl+C** copies them as a markdown **sub-table** of their own (the first selected row becomes its header; `text/plain`) and as tab separated text for spreadsheets, **Ctrl+X** copies and empties, and **Ctrl+V** pastes a markdown table or tab separated cells with their top-left cell in the selection's top-left cell (rows are added when it is taller, columns beyond the table are dropped). Right-clicking the selection offers *Copy N cells* and *Clear N cells*; Escape or a click elsewhere ends it. A plain click still edits one cell. Logic in `tableEdit.ts` (`rectBetween()`, `clearCells()`, `subTable()`, `parseGrid()`, `pasteGrid()`), interface in `TableWidget`.
- **Tables at the start of a text** are drawn as tables when the file opens: the cursor only opens a table's markdown lines once the editor has the focus (`tableField.ts`). A cell being edited is not redrawn when the campaign's file list changes.
- **Narrow columns**: a column is never narrower than its longest word (the editor's line wrapping would otherwise break words anywhere); a table wider than the text scrolls sideways (in the editor and in the rendered text).
- **Plus buttons**: a dashed *+* below the table adds a row and one on its right adds a column; they float over the surrounding text (no space of their own) and are visible only while the pointer is on them (or focused; always on touch screens) (the new cell is focused). The edited cell has a single focus outline (the cell's own); its text field wraps long text onto several lines like the drawn cell and grows with it.
- A click beside the cells (or moving the cursor into the table) shows the markdown lines for free editing, as before.

## What is rendered

The read-only view, and the model for the editor's look. Headings, paragraphs (a line break stays a line break, as in Obsidian), **bold**, *italic*, ~~strikethrough~~, ==highlight==, `inline code`, fenced code blocks, quotes, **callouts** (`> [!note] Title`, drawn as a box), bullet, numbered and task lists (nested; checkboxes are shown, not toggled), tables with column alignment, horizontal rules, links, images and `[[wikilinks]]`. A `---` front matter block at the very top is skipped. The parser is our own small one in `markdown.ts`; the editor uses CodeMirror's own markdown parser to find what to draw (see [[Tech Stack]]).

### Safety

The text is parsed into plain data and rendered as React elements, **never as HTML**, so nothing in a file can run script or inject markup:

- Raw HTML in the text (`<script>`, `<img onerror=…>`) is shown as literal text.
- Links with other schemes than `http`, `https` and `mailto` (`javascript:`, `data:` …) are not links; their text is shown plain. Web links open in a new tab with `rel="noopener noreferrer"`.
- Images are loaded from the campaign folder only. Pictures from web addresses are not fetched (no tracking pixels); their alt text is shown instead.

## Dice rolls

An inline code that starts with `dice:` (or `roll:`) is a **roll button**: `` `dice: 2d6+3` ``, `` `dice: d20 + 5 | Longbow attack` `` or `` `dice: adv` ``. The part after `|` is the label: it is shown on the button and is the title of the [[Dice Roller]] popup. Any [[Dice Roller#Notation|dice notation]] works (`4d6kh3`, `adv`, `d%`, …), which covers every roll button of the app: ability checks, saves, skills, attacks, damage, initiative. SRD imports (items, features, spells, creature traits and actions) turn the dice strings of their prose into roll buttons (`addRollButtons()` in `rollCode.ts`): "2d8 + 3" becomes `` `dice: 2d8+3` ``. Code whose notation can't be read stays plain code, and other markdown tools show it as code, so the file stays portable.

- **Rendered text** (view mode, embeds, descriptions): a small button with the d20 icon, the label and the dice; a click opens the roller (`RollButton` in `TextView.tsx`, parser `parseRollCode()` in `src/features/dice/rollCode.ts`).
- **Live editor**: on a line the cursor is not on the code is **replaced by the same button** (`RollWidget` in `editorWidgets.ts`, mounted with `mountRoll()`); a click rolls. On the cursor's line the code shows for editing, in the mana colour; Ctrl or Cmd-click rolls from there, like [[#Links]]. Roll buttons in table cells of the editor are plain buttons without the icon.

## Links

All links are resolved against the campaign's file tree (`links.ts`).

| Syntax | Target |
| --- | --- |
| `[[Goblin]]` | The file named *Goblin* **anywhere in the campaign**, found by name like in Obsidian (case does not matter, the extension is optional). |
| `[[Goblin\|the goblin]]` | Same file, shown as *the goblin*. |
| `[[Goblin#Tactics]]` | Opens the file and scrolls to its heading *Tactics*. `[[#Tactics]]` scrolls within the text. |
| `[[Loot#Treasure hoard]]` | For a [[Random Tables Format\|Random Tables]] file the part after `#` is the **name of a table** (letter case and punctuation ignored): opens the file and shows, focuses and flashes that table's card. `[[#Table]]` in an entry of a table of that file shows a table of the same file; entries of random tables are markdown, so they hold such links ([[Random Tables View#File entries]]). |
| `[[creatures/Goblin]]`, `[[Goblin.json]]` | A path ending or the extension picks one of several files with that name. |
| `[[library:Fireball]]` | An entry of the **library** (campaign library first, then global), opened as a maximised card; `[[library:spell/Fireball]]` names the kind (`feature`, `spell`, `item`, `sheet`, `table`), `[[library:Fireball\|the big one]]` an alias; `[text](library:Fireball)` is the markdown form. See [[Library Links#Links in text]]. |
| `![[map.png]]` | Shows the picture from the campaign (any other file type becomes a link). |
| `[text](notes/Goblin.md)` | A path **relative to the campaign folder**, with or without `.md`, percent-encoding or `<path with spaces>`. Paths starting with `./` or `../` count from the folder of the text instead. `#heading` works as above. |
| `![alt](maps/town.png)` | A picture from the campaign folder. |
| `[text](#Heading)` | A heading of the same text. |

**Card links** (`[[Cards#Torch|Torch]]`): every link the app writes to a card of a data file (dropped cards, table entries, the `#` completion) is aliased with `|`, so only the card's name shows. Following one, anywhere (texts, table entries, stat sheets, cards), opens the file and scrolls to the card, which flashes briefly; this works for the cards of a [[Card Index View|Card Index]], the spells of a [[Spell List View|Spell List]] and the tables of a [[Random Tables View|Random Tables]] file (`focusAnchor()` in `focusAnchor.ts`). Links without alias keep working.

Links can point at any file: notes open as texts, JSON files in their own views ([[Stat Sheet View]], [[Initiative View]] …), images as previews.

**Which file does a name mean?** An exact path match first, then notes before data files before other files, then a file in the same folder as the text, then the shortest path, then alphabetical order.

**Links to missing files** are not errors: they show dimmed with a dashed underline. In a writable campaign, clicking a `[[Name]]` link to a note that does not exist **creates `Name.md`** next to the text (or in the folder the name spells out) and opens it in edit mode, like Obsidian; in read-only campaigns the tooltip just says the file does not exist.

### Embeds

Several embeds on one line sit next to each other and wrap to separate lines when there is no room.

A link with a leading `!` shows the file instead of linking to it (the Obsidian notation, so it is plain text to other tools). One syntax covers everything, resolved like `[[links]]` (`embedOf()` in `embeds.ts`); pictures keep their own embed ([[#Live editing]]):

| Notation | Tile |
| --- | --- |
| `![[Goblin]]` | The text, rendered like the Text view in view mode. |
| `![[Goblin#Loot]]` | The section under that heading (up to the next heading of the same or a higher level), rendered. |
| `![[Tables doc]]` | The whole Random Tables file in view mode; a file with only **one table** is shown like the next row. |
| `![[Tables doc#Treasure hoard]]` | One table as the **card of the tables view** in view mode (name, save-to-library, **Roll** button, rows, the rolled row highlighted), with no tile head and nothing editable; clicking the table name opens the file. It has **no enlarge button** and is not a scrolling tile: the table is shown in full. |
| `![[Spells#Evocation]]`, `![[Spells#Fire Bolt]]` | One list of a [[Spell List View|Spell List]] file as a card (view mode), or one spell alone in a card; the whole file when no `#` is given. `[[Spells#Fire Bolt]]` links name lists and spells. |
| `![[Cards]]`, `![[Cards#Darkvision]]` | A [[Card Index View|Card Index]] file in view mode, or one card of it by name (a table, spell, feature, item or stat sheet), like the two rows above. `[[Cards#Darkvision]]` links scroll to and flash the card. |
| `![[Hero]]`, `![[Encounter]]`, `![[Party]]` | The stat sheet, initiative or party in **view mode**, read-only (nothing in it can be changed from the embed). |

A preview is a small **scrollable tile** (at most 20 rem high) that really renders the file, not a summary (`EmbedPreview.tsx`; the live editor mounts it into its widget with `mountEmbed.tsx`). It has a head with the **title**, the type and an **enlarge button** at the top right:

- Clicking the **title** opens the file in the focused tile (and scrolls to the heading, or focuses the table), like a link. It follows the tab rules of [[Canvas and Tiles#Opening files]]: the active tab is replaced, unless Ctrl/Cmd+Shift is held or *Always open files in a new tab* is on. The same goes for a click on the table name of a single-table embed.
- The **enlarge button** shows the same content in a modal popup ([[Popup]], `app/dialogs/Popup.tsx`; Esc, the close button or a click outside closes it).
- **Space around a tile**: 2 px above and below in the editor (the tile is an inline block in its line, so the editor's zero-width buffers around the widget do not add two empty line heights), 0.2 em in the rendered text (whose line break after a tile is hidden). Both are padding or margins that the editor's click mapping already accounts for.
- Every tile has the same **inner padding** (12 px 16 px, `.embed__body`), including the single-table card, whose own card padding is removed in the tile.
- A **single table** (`![[Tables#Table]]` or a file with one table) is the exception: it has a **subtle frame** (thin, low-contrast border) on the **back background** (`--color-bg`, distinct from the raised tables elsewhere) and **little padding** (6 px above and below; no side padding on the tile, so the row separator lines run to the frame), so it sits in the text like part of the document, and its **title is as large as the surrounding text** (`font-size: inherit`). Tiles of other embeds keep frame and padding. See [[Random Tables View]].
- Every **card tile** (table, spell, feature, item, stat block) insets everything in the card by the same 10 px on the left and right: the title, the text, a spell's roll and property list, nested cards. Only the table rows cancel that inset so their separator lines reach the frame.
- `![[library:table/Name]]` embeds an entry of the library instead of a file ([[Library Links#Embeds]]).
- Embeds inside embeds are drawn two levels deep, then a note replaces them, so a text that embeds itself cannot loop.

A missing heading or table shows a message in the tile; a missing file stays a missing link. `|alias` is ignored. In the live editor a tile replaces the embed while the cursor is not in it, and the markdown shows when it is; the rendered text draws the same tile. The file is read when the tile is drawn (an open document is used as it is) and follows changes of that document. Embeds are optional: texts without them are unchanged.

### Hover previews

The **linked names** of stat sheet features, spells and items and of the cards of a card index (`LinkedName`) preview what they point at too: the card of the file they follow, or else the library entry.

When the pointer rests on a link for a moment (0.6 s, moving more than a few pixels starts over), a small read-only card of the target appears next to the pointer: a text (or the section under a heading), a stat sheet, initiative, party, tables, spell list, card index or item file, or a library entry (`[[library:…]]`). It is rendered like an [[#Embeds|embed]] and works in the rendered text and in the live editor. A link to a missing file, a picture, an invalid data file or an unknown file type shows nothing. The pointer can move onto the card and scroll it (the card is the only thing that scrolls, the embed inside it does not) (the card has a maximum height and scrolls); it closes a moment after the pointer is off both the link and the card, and when a button is pressed, a key is typed or the page scrolls. **Deprecated:** enlarging a card (the embed's enlarge button) is hidden in hover previews (CSS only; the pinning code in `HoverPreview.tsx` stays but cannot trigger); use the link to open the target instead. **Nested previews:** links inside a card get previews too; the new card opens on top of its parent, the parent stays while the pointer is on the card, its link or a child card, and moving back closes only the inner cards. Links in the cells of tables (markdown tables of the live editor, random table rows) have previews too. Links carry the target in `data-preview-*` attributes (`previewAttributes()` in `linkPreview.ts`, set by `livePreview.ts` and `TextView.tsx`); `HoverPreview.tsx` (mounted in `App.tsx`) does the rest. Links of other views (names of linked entries on a stat sheet) have no hover preview yet.

### Links and renames

Renaming or moving a file or folder rewrites the links to it in every text too, next to the JSON references ([[Documents#Renames and deletions]], `rebaseMarkdownLinks()` in `references.ts`): `[text](path)` links and images, `[[path/Name]]` links, and `[[Name]]` links when the *name* changes (`#heading` and `|alias` are kept). A `[[Name]]` link needs nothing when a note only moves to another folder. **Renamed headings and tables:** when a text or tables file is saved and one heading (or one table, found by its id) has a new name, the links to it (`[[Note#Old]]`, `![[Tables#Old]]`, `[[#Old]]` in the note itself, `[text](note.md#old)`; aliases kept) are rewritten in every text of the campaign (`updateAnchorLinks()` in `references.ts`, `renamedAnchors()` / `renameAnchorLinks()` in `anchors.ts`); the rewrite follows each saved step of the name, so the links stay valid while it is typed. A table **moved into another tables file** takes the `[[Old file#Table]]` links with it (`retargetTableWikiLinks()`). Only unambiguous renames are followed (one heading changed, others unchanged); added, removed or reordered headings, and renames made outside the app, are not. Links starting with `./` or `../` are not followed. **Deleting** a file leaves the links in texts as they are (they become missing links, as in Obsidian); deleting a note removes links to it from JSON data files like for any other file (a table entry keeps its text).

## Related
- [[Documents]]
- [[Data Files]]
- [[Window Layout]]
