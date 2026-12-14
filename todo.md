# Roadmap

Work items that build up to the standard described in [project.md](project.md). Phases are roughly ordered; tick items off and keep the docs in sync (see [Documentation Guidelines](docs/conventions/Documentation%20Guidelines.md)).

- [x] Update the readme
- [x] Example campaign reworked into a basic level 3 goblin dungeon crawl: lore texts, goblin mage Snik with the *Goblin Gamble* spell (random table in its description), four creatures, five encounters
- [x] Example campaign expanded: *Goblin Gamble* in the campaign spell library (Snik's spell links to it), item library, an item file, a card index of the key foes / spell / items, loot rows that link to library items, `Start Here.md` (entry point) and `DM Summary.md` (one-page DM summary) in the root
- [x] Library entries can embed other library entries (`![[library:table/Name]]`, any kind, campaign before global, cycle guard); the example's Goblin Gamble embeds the library table *Goblin Gamble sparks* (see docs/ui/Library Links.md#Embeds)
- [x] Fixed: the production build left the example's `.dungeon-manager/` library files out of the bundle (Vite glob skips dot folders), so a fresh browser had empty libraries; `exhaustive: true` plus a build test
- [x] Settings → Files: *Reset example campaign…* rolls the example back to its default (asks first); the reset always rewrites the library files, so the library shows the bundled entries right after it

## Stat Sheet

- [x] Ctrl / Cmd while dropping copies instead of moving (sidebar files, cards between files and indexes, reordering duplicates; see [[Drag and Drop]])
- [x] Combine the bookmark, move and remove buttons of features and spells into one "..." menu that also drags to reorder

## Initiative

- [x] Spell list, feature list and resources float over the app on desktop, always kept on screen or scrollable
- [x] Initiative cards wrap into columns on wide tiles, like the party view
- [x] Initiative columns are a setting (off by default); the remove button always sticks right
- [x] Initiative cards stay at most 900 px wide (gap to the HP frame below its width) (wider only with the columns setting); the remove button sits in the card's bottom right corner; the concentration icon is a round C



- [x] Text: Tab picks a `[[` link suggestion, the cursor ends inside the closing brackets
- [x] Text: opens in edit mode by default, with the Edit/View toggle; view mode renders the text and is not editable
- [x] Embeds (`![[...]]`): scrollable tiles that render the file in view mode, enlarge button (popup), title opens the file (replacing the active tab, or in a new tab with Ctrl+Shift or the setting); the table embed no longer repeats the rolled line, and a single table is shown in full without an enlarge button
- [x] Stat sheet: Notes always shown and editable, with an enlarge popup
- [x] Stat sheet: Notes moved to the very bottom, full width below the columns, after a thin separator
- [x] Notes panel on encounters and parties like on stat sheets; one show/hide setting for all three (replaces the bottom / in column / hidden choice)
- [x] Stat sheet: item names accept inline markdown (bold, italic, links)
- [x] Stat sheet: *Edit* in an item's menu renames a single item in view mode
- [x] Stat sheet: long item notes fold behind a chevron row and render full markdown (tables, lists); items are one folded row in edit mode; library item notes are a markdown field
- [x] Names and one-line notes of the stat sheet are inline markdown with a live-preview one-line editor (bold, italic, strikethrough, code, links only)
- [x] Switching phone/desktop stores the desktop layout and restores it on the way back
- [x] Links in the inline markdown fields of data files (`[text](Note.md)`, `[[Note]]`) follow renamed and moved files, moved tables and renamed headings, like links in texts

## Spell List

- [x] Spell list doctype mirroring the random tables (one file is one list, one card per spell; add new / from library, drag between files, markdown embeds `![[Spells]]` / `![[Spells#Spell]]`)
- [x] Random tables and spell list lay their cards out in columns, without uneven gaps between cards of different height
- [x] Pull spells between a spell list and a stat sheet's spell list, in both directions, with sheet spells linked to the list spell
- [x] Link options on non-ad-hoc spells (updates from the source, or keeps its own copy), like the stat blocks of an initiative
- [x] The campaign library as the top of the hierarchy: list and sheet spells can link to a campaign library spell
- [x] Desktop app: the global library lives in the installation folder
- [x] Stat sheet: reorder spells of the same level in view mode (drag or right-click Move up / down) and drop list spells there
- [ ] Android app: check where the global library ends up on a real phone (no installation folder; app storage)

## Card Index

- [x] Card index doctype holding random table, spell, feature, item and stat sheet cards, with drag and drop between card indexes, tables files, spell lists and stat sheets, library pickers, markdown links and embeds (`[[Index#Card]]`, `![[Index#Card]]`), an edit/remove menu per card and spell links into the index
- [x] Features and items of stat sheets can be dragged into card indexes, and feature and item cards onto stat sheets (copied)
- [x] Card index, random tables and spell list outline the whole view with the blue drop frame while dragging over empty space; stat cards look like party members (live HP, conditions, resources); symmetrical `cards` icon
- [x] Right-click on a card (random table, spell, feature, item, stat sheet, party member) opens the `...` menu options plus the library entries
- [x] Card index is core: no longer behind *Enable experimental features* (the setting stays for future experiments); toolbar and new-file menus offer *New card index* only, spell list and random tables files keep working but are no longer offered
- [x] Item cards have no quantity (it only exists on stat sheets; items dragged onto a sheet get 1)
- [x] Items library (campaign and global) like the feature library: save item cards to it, *Add from library > Item…*, *Items* tab in the library editor
- [x] *Add from library* group in the new-file options (sidebar header menu, folder and root context menus, toolbar button): item or stat sheet from the library (campaign library listed first) or the SRD; *Item from SRD…* creates an item file
- [x] Item files have the bookmark (save to library, links the file to the saved entry); the item library dialog searches the SRD equipment (*Use this item* in card indexes)
- [x] Edit linked spells in spell list and card index cards: the change is written to the source, with a red hint that the spell is edited globally
- [x] The global library is the top of the hierarchy: spells link to it (`link.global`), it is listed first in menus and the library dialog, and using a global spell no longer copies it into the campaign library
- [x] Items are linkable like spells: item cards and stat sheet items link to the global / campaign item library or to item cards (update-from-source option, editing a linked card writes to the source with the red hint, quantity never synced); dragging an item card onto a sheet links it, dragging a sheet item into a card index links the sheet item to the new card (see docs/ui/Item Links.md)
- [x] Item file type (`item`): own view, `chest` icon, toolbar and *New file* entries, draggable into a card index (linked item card) and onto a stat sheet's Equipment (linked item showing the file's description), same link options, hierarchy and decoupling as item cards (see docs/ui/Item View.md)
- [ ] Table entries that stand for another table of the same card index
- [x] Features are linkable like spells and items (global / campaign library, feature cards; update-from-source, same-name link options, decoupled when the source is gone); *Add from library* links instead of copying (see docs/ui/Feature Links.md)
- [x] Library links in markdown (`[[library:Fireball]]`, `[[library:spell/Fireball|alias]]`, autocomplete) and a maximised card for library entries; a linked name opens that card instead of the library dialog; links to a file that follows the library fall back to the library when the file is gone (see docs/ui/Library Links.md)
- [x] Linked features, items and spells show their name as a link to the source; *Save to library* links the saved entry; same-name library entries are offered as direct link options (see docs/ui/Library Links.md)
- [x] Item files reworked: `chest` icon (was a bag), link options on top, the description is the main body (markdown editor, text context menu), open in edit mode, optional picture (same element as stat sheet portraits, banner on phones) and custom packs (pack contents editor; unpackable on stat sheets) (see docs/ui/Item View.md)
- [x] Item files: a pack icon button next to the bookmark toggles whether the item is a pack; the pack contents only show while it is on (confirm before deleting contents)
- [x] Item notes render full markdown; long ones fold behind an expand button that is part of the card layout
- [x] Feature cards of a card index link like item cards (link menu, edits written to the source, name link, decoupling, save links); item card notes are full markdown, folded when long
- [x] Stat sheet items reorder by pulling (the whole row's `...` button or name) or with Move up / down, like spells; features reorder by pulling in view mode too (right-click Move up / down)
- [x] Stat sheet items have *Save to library* that links the item
- [x] Item cards of a card index can be enlarged into a popup
- [x] Only items show a one-line note inline, and only when it renders on one line (measured); spells and features always fold behind their chevron (see docs/ui/Stat Sheet View.md#Card layout)
- [x] Stat cards of a card index match party members (sync link icon; linked features resolve in party, initiative and stat cards)

## Rests & Parties

- [x] Short rest / Long rest in the right-click and `...` menu of stat cards in a card index


## Dice Roller



## Browser Support



## Desktop App

- [x] Pages: deploy only `main` (stable plus `/latest/`), no repository setting needed (see docs/setup/PWA and Release.md#Latest preview)
- [ ] Check the first start of the macOS package on real machines
- [ ] Auto-updater: create the update signing key and add the `UPDATE_SIGNING_KEY` secret (see docs/setup/Auto Updates.md#One-time setup)
- [ ] Auto-updater: check a real update on Windows (setup and script installs), Linux and macOS

## Library



## Mobile


- [ ] Phone: an empty strip may still show at the top in some Android browsers, and the floating buttons may move with the page (on hold; check on a real phone)
- [ ] Android app: check on a real phone (folder picking and file operations, reopening, a cloud folder, export, app-stored campaigns, system bars)
- [ ] Android app: add the signing key secrets so new APKs install over old ones (see docs/setup/Android App.md#Signing); uninstall the old app once after that
and every step has a time limit with a visible error
- [ ] Android app: check the in-app update on a real phone (download, "install unknown apps" permission, install over the old app)
- [ ] Android app: replace the signing key that was committed to the repository, and update the secrets

- [x] Files replace the active tab; new tabs only via the + button, *Open in new tab* or Ctrl+Shift + click; the optional setting *Always open files in a new tab* (off by default) makes plain clicks do that too; links and embeds in texts follow the same rules
- [x] Back/forward arrows at the top left of each tile's tab bar undo and redo opening, replacing and closing tabs in that tile (see docs/ui/Canvas and Tiles.md#Tab history)
- [x] New tabs open directly right of the tile's active tab instead of at the end
- [x] Ctrl/Cmd+click opens a new tab in the background (embeds, rendered links, initiative/party sheet links, table file links); sidebar and editor links keep their Ctrl meanings
- [x] Ctrl/Cmd+click on links in the text editor and table cells also opens a background tab

## Random tables

- [x] Tables document type with a toolbar button: roll tables as cards (like the initiative's sheet cards), reorder them by dragging, add new tables at the bottom with a plus button
- [x] Roll a table with 1d*n* (*n* = number of rows) in the dice popup; the card shows the roll and highlights the row
- [x] A small pencil per table switches only that table to edit mode
- [x] Add rows at the bottom (plus button on hover below the last row) or before / after a row from its right-click menu
- [x] Add rows with a plus on the edge between two rows (or below the last one) while hovering it, in edit mode
- [x] Random tables: drop a file onto an unlinked entry to link it, *Unlink file* / *Unlink table* in the entry menu, file icons hidden in edit mode
- [x] File type icons in the sidebar file tree, with a setting to turn them off
- [x] Random tables icon: list lines pulled apart from the die so they no longer overlap
- [x] Dragging a linked entry out works like dropping its file (initiative, party, tab header, other tables file: adds a link, entry stays)
- [x] Random tables: drop cards of a card index (and spells of a spell list) onto the rows; the entry opens the file and focuses the card on click (Ctrl/Cmd+click in the background)
- [x] Card links (`[[Doc#Card|Card]]`) are written with the card name as alias (also by the `#` completion); following one anywhere scrolls to and flashes the card, now also in spell lists
- [x] Random tables: anything dropped on the middle of an unlinked entry links it (files, several files, table cards, party member sheets)
- [x] Drag rows to reorder them, into any gap of another table (moved, also into another tables file); files dropped from the sidebar land in the gap under the pointer
- [x] Random tables: entries can link to tables in other tables files (drop a table from another file on an entry); links follow file renames and tables moved between files
- [x] Random tables: clicking a linked table (name or icon) activates or opens its tab and scrolls to, focuses and flashes the card, also in other files
- [x] Random tables: entries are inline markdown (live-preview editor when clicked, rendered otherwise); an entry that is one link (`[[Goblin]]`, `[[Cards#Fireball|Fireball]]`, `[[#Table]]`) stands for its file, card or table with the icon as before; dropping files, cards and tables creates such entries; old `file` / `card` / `table` / `tableFile` fields are migrated to links when a file is opened
- [x] Random tables: trash button in the table head; a table dragged into another tables file is moved, not copied
- [x] Any die per table in edit mode (e.g. 2d6, 1d100): the first row is the lowest roll, rolls without a row are rolled again (or land on the nearest row), and a (!) warns in edit mode when die and rows don't match
- [x] Right-click a table entry without a file to create a stat sheet (blank or from the SRD), initiative or party for it and link it
- [x] Party: From SRD… in the Add members card (creature copies, optionally saved as a stat sheet next to the party)
- [x] Deleting a file or folder (in the sidebar or outside the app) removes the links to it: table entries, stat sheets of initiatives and parties, portraits
- [x] Random tables in the campaign and global library: bookmark on a table card, *Add from library* below the tables, editor in the library dialog
- [x] Row fields edited in place like document titles; no die button or move arrows in edit mode
- [x] Rename the document type to *Random Tables* in the app and the docs
- [x] File type icon on the right of linked table entries; *Add row before / after* have their own row icons
- [x] Click a table name or a row's text in view mode to edit it in place, like renaming a document title
- [ ] Import tables from APIs (e.g. Wild Magic Surge); not started, see the suggestions in the PR
- [x] Random Tables are no longer experimental: badge and *(experimental)* labels removed
- [x] Swap two rows by dropping one on the middle of the other (the edges insert), like the party view
- [x] Edit mode looks like view mode: only the die input, the hover plus and the row × differ
- [x] Drop a table card on the rows of another table to make it an entry; it is not rolled automatically; its name centers that table, its table icon centers and rolls it

## Text notes

- [x] Markdown text file type (`.md`, experimental): rendered text edited in place by clicking it (like titles, no modes), New text button and menu entry, the file name is the title
- [x] Obsidian-like links: `[[Name]]`, `[[Name|alias]]`, `[[Name#Heading]]` found by file name anywhere in the campaign, `![[picture.png]]`; `[text](path)` links relative to the campaign folder
- [x] Text (experimental branch `dev/experimental-codemirror-editor`): live-preview editor (CodeMirror 6) with styled markdown, hidden symbols away from the cursor, callout boxes (foldable), inline pictures and tables, and `[[` / `[[Note#` autocomplete
- [x] Text: tables of a Random Tables file are linkable with `#` (`[[Loot#Treasure hoard]]`), with `[[Loot#` completion and focus on the table when followed
- [x] Text: links to headings and tables follow renames of the heading or table (after saving) and tables moved into another tables file; files renamed or moved were followed already
- [x] Random tables: markdown entries follow renamed and moved files, cards and tables again, also cards moved between card indexes and tables moved into card indexes
- [x] Text: `![[Doc]]`, `![[Doc#Heading]]` and `![[Tables#Table]]` show a small preview panel of any text, stat sheet, initiative, party or tables file, or a table with a roll button
- [x] Sheet notes use the live editor (`MarkdownNotes`): stored as a markdown string, plain text still works, view mode renders it
- [x] Sheet notes are always shown and editable (also in view mode) and can be enlarged into a popup (`Popup`)
- [x] Text: the text view and its live editor are no longer experimental (badge and *(experimental)* labels removed)
- [x] Markdown in description texts: feature and spell descriptions (sheet edit/view, initiative panels), library dialog descriptions and SRD detail text use `MarkdownField` (live editor / rendered markdown)
- [x] Markdown editors: an empty text file shows no placeholder, other markdown fields a short label ("Notes (markdown)"); the whole text area focuses the editor
- [x] Text: dice roll buttons in markdown: `` `dice: 1d20+5 | Stealth` `` (any notation) opens the dice roller, in rendered text and the live editor
- [x] Text: markdown tables in the live editor are edited in place (click a cell, Tab / Enter / Escape), with a right-click menu to add and remove rows and columns, set alignment and delete the table; the editor's right-click menu has *Insert table* (see docs/ui/Text View.md#Tables)
- [x] Text: markdown tables: one outline for the edited cell with a wrapping text field, plus buttons below and right of the table add a row or column
- [x] Text: markdown tables: the plus buttons show only on hover, and a click puts the cursor at the clicked spot of the cell's text
- [x] Text: markdown tables: narrow columns keep their longest word whole, the table scrolls sideways
- [x] Text: markdown tables: formatting and links stay styled while a cell is edited, a table at the very start of a text is drawn as a table when the file opens, and embeds have less margin around them
- [x] Text: markdown table cells are edited in a small live editor with the text's own extensions (live preview, `[[` link and heading completion); the space above and below embeds is cut to the tile itself
- [x] Text: markdown table menu: icons on every entry, inserts and deletes grouped into submenus, confirmation before deleting a whole table; the minimum column width (longest word) also applies in the rendered text
- [x] Text: table menu: *Insert…* and a red *Delete…* (× icon) submenus
- [x] Menus: every menu entry has an icon (text editor right-click menu, *Close other tabs*); only the *Rolls without a row* choices keep the check mark instead
- [x] Text: markdown tables: clicking inside the cell being edited moves the caret (also on the cell's padding)
- [x] Raw HTML and unsafe links are never run; missing links are dimmed and create the note on click
- [x] Renaming or moving files rewrites the links in texts; deleting a note unlinks it from JSON data files

## Canvas



## Campaign & Content Library

- [ ] Re-check the API for 2024 eldritch invocations and enable the category once they exist (checked 2026-12-08: still only the warlock's *Eldritch Invocations* feature, no options)

## Editing

- [x] Document titles (stat sheet, initiative, party, tables) turn into an unframed text input when clicked, in view and edit mode
- [x] Deleting files and folders in the sidebar can be undone with Ctrl+Z (and redone with Ctrl+Y) while the sidebar has the focus, instead of asking first
- [x] Sidebar: right-click on empty space of the tree opens the root folder's menu (new file / folder, paste)
- [x] Fix: *Edit* in an item's menu jumped straight back to view in development builds (StrictMode blur committed the rename)
- [x] Sidebar: copy, cut and paste of files and folders (Ctrl/Cmd+C/X/V and context menu), copies get unique names
- [x] Context menus: all *New …* file options grouped in a submenu (sidebar folder menu *New file*, table entry menu *New file for entry*); *New folder* stays at the top level
- [x] Renaming a document renames its file and updates its links (setting *Rename files with their documents*, on by default)


## Settings

- [x] Divide the settings dialog into tabs by section (Appearance, Play, Files, App)
- [x] App tab: *Enable experimental features* (off by default, except in the latest preview build); gates the experimental document types, see docs/ui/Settings.md#Experimental features

## Later: Game Systems

- [ ] Custom ability scores per campaign or per creature (e.g. Sanity, Might) for other game systems

## Later: Suggested

Optional ideas Claude noticed while working (see CLAUDE.md). Nothing here is planned until the user moves it into a phase or a backlog area.

- [ ] Initiative: advantage on concentration saves (e.g. War Caster) as a per-sheet flag
- [ ] Initiative: hide creature HP from players (a "player view" for a second screen)
- [ ] Initiative: mark a hit as critical so damage at 0 HP adds two death save failures
- [ ] Initiative: option to remove expired status effects automatically instead of marking them
- [ ] Initiative: follow stat sheets renamed or moved outside the app (e.g. match by sheet name)
- [ ] Stat Sheet: show which encounters a sheet is part of
- [ ] Stat Sheet: weight and carrying capacity for equipment
- [ ] Stat Sheet: manual values for single saving throws (like the skill override)
- [ ] Stat Sheet: roll death saves from the sheet and mark the result automatically (a natural 20 regains 1 HP)
- [ ] Lazy-load views to shrink the main bundle (dockview and zod make up most of it)
- [ ] Dice Roller: natural 1 effect (a quieter "fumble" counterpart to the natural 20)
- [ ] Dice Roller: common rolls that roll a stat sheet value (e.g. "Aria · Perception") by referencing the sheet
- [ ] Dice Roller: a global common rolls list that campaigns can start from
- [ ] Desktop: remember window size, position and maximised state between starts
- [ ] Desktop: code signing (Windows certificate, Apple Developer ID) so the first start shows no warning
- [ ] Desktop: "Open with Dungeon Manager" for campaign folders (Explorer / file manager context menu)
- [ ] Desktop: find out why the setup wizard test sometimes never returns on the runner (update with the app running?) once a timed-out run prints its Inno Setup log
- [ ] Desktop: cache the Electron download in the Desktop workflow (`actions/cache` on the Electron cache folder)
- [ ] CI: run the voluntary tests automatically on pull requests that change `.tsx` files (as a non-blocking check)
- [ ] Desktop: build `dist/` once and share it with the four package jobs as an artifact instead of building it on every runner
- [ ] Mobile: Android workflow: drop the leftover debug step "Check keystore fingerprint", which fails when the signing secrets are missing
- [ ] Mobile: full-screen dialogs (settings, library, dice roller with its common rolls panel) on phones
- [x] Mobile: SRD search field no longer loses focus/keyboard when its dialog opens (focused after `showModal()`, skipped on touch screens)
- [ ] Mobile: touch input (long-press for context menus, *Move to…* and *Add to initiative…* instead of drag & drop, 44 px targets under `pointer: coarse`)
- [ ] Mobile: verify read/write campaign folders in Chrome on Android (132+) and poll for outside changes less often on mobile
- [ ] Mobile: import a campaign into browser storage and export it as a .zip / via the share sheet (needs a zip library, to be approved)
- [ ] Mobile: Play Store release of the Android app (upload key, .aab, listing); iOS app with security-scoped bookmarks
- [ ] Mobile: Android app: system bar colours that follow the light/dark theme
- [ ] Mobile: Android app: move to Capacitor 9 together with Node 24 in CI (keep the `tar` override for `@capacitor/cli` until it depends on `tar` 8)
- [ ] Browser: show the Ctrl+S / unsaved state in the window title so it is visible from other tabs
- [ ] Editing: show the undo history of a file as a list (what changed, when) to jump back several steps
- [ ] Library: the same library for attacks and equipment
- [ ] SRD: add an attack row from an SRD weapon (to-hit from the sheet's abilities and proficiency, damage dice)
- [ ] SRD: filter SRD equipment by type (weapons, armor, gear, tools) and magic items by rarity
- [ ] SRD: fetch the spell texts of an imported creature's spells (one request per spell)
- [ ] SRD: legendary action count per round as a per-turn resource (not in the API data; parse it from the text)
- [ ] SRD: filter spells by class and level, class features by class
- [ ] SRD: keep SRD lists cached offline (IndexedDB) so search works without a connection
- [ ] SRD: join 2024 words split by the PDF's line breaks ("ex- pended")
- [ ] Library: share the global library across browsers (e.g. a library file in a chosen folder)
- [ ] Initiative: add a library sheet as a linked participant (save it as a file in a chosen folder first) so its resources show in the resource panel
- [ ] Library: show a stat sheet from the library read-only (preview) before using it
- [ ] Browser: import a .zip into a new browser campaign (the counterpart of *Export as .zip*)
- [ ] Browser: rename a campaign stored in the browser from the campaign menu
- [ ] Stat Sheet: spend hit dice on a short rest (track used hit dice; a long rest gives back half)
- [ ] Sidebar: keyboard multi-select (Shift+arrows to extend, Ctrl+A for all shown rows)
- [ ] Text: backlinks panel (which notes link to this one) and a search over note text
- [ ] Text: toggle task checkboxes in the read-only view
- [ ] Initiative: deal one damage/heal amount to several selected participants at once (area spells)
- [ ] Desktop: *Check for updates* button in Settings (today the check only runs on start)
- [ ] Desktop: Linux auto-update on systems that restrict user namespaces (needs sudo for `chrome-sandbox`; today they get the download page)
- [ ] Tables: rows with ranges or weights (e.g. *01–02* on a d100), so printed tables can be copied as they are
- [ ] Tables: paste a whole table from text (one row per line, leading numbers stripped)
- [ ] Tables: a common roll or dice notation that rolls a table by name
- [ ] Tables: move (not copy) a whole table dragged into another tables file, like rows
- [ ] Tables: *New Stat Sheet from library…* in the entry menu's *New file for entry* submenu, like the sidebar's new-file menu
- [ ] Settings: a search box that filters settings across all tabs
- [ ] Files: rename a file when only the letter case of its document's name changes (needs a two-step move on case-insensitive folders)
- [ ] Text: complete `[[Note|` aliases
- [ ] Text: a formatting toolbar for touch screens, and remember which callouts are folded
- [ ] Text: draw tables inside quotes and lists
- [ ] Text: table menu also while the cursor is in the raw markdown lines, and drag handles to reorder rows and columns
- [ ] Text: live-update embedded panels while the embedded file changes, and roll chained table entries in an embedded table
- [ ] Text: follow heading and table renames made outside the app (or while the file was not open), and rename links when a table is deleted
- Markdown: attack and item notes (one-line fields) could take inline markdown; library list previews and SRD search previews still show raw text
- Example campaign: a second small adventure (e.g. a haunted watchtower) to show a map picture and a handout
- [ ] Text: roll syntax that names a character and a check (e.g. `` `roll: Aria stealth` ``) and takes the bonus from their stat sheet
- Sidebar: middle click on a file opens it in a new background tab (Ctrl+click is the multi-select)
- [ ] Initiative/Party: inline markdown (InlineField) for participant and member names, and for the names of library entries
- [ ] Spell list: copy a spell as markdown from its menu, and sort a list by level or name
- [ ] Spell links: a *Link to spell list…* picker on stat sheet spells (today by dragging a card)
- [ ] Card index: filter and sort the cards by kind or name, and a search box
- [ ] Library: link campaign library spells to a global library spell (library entries cannot link yet)
- [ ] Stat sheet: edit a linked spell at its source from the sheet too, like in cards
- [ ] Card index: stat cards with live values from an initiative (e.g. dragging a stat card into an initiative adds it directly)

## Suggested

- Cards: an Enlarge popup for spell, random table, feature and stat cards of a card index too (only item cards have one)
- Tables: render table names as inline markdown (strikethrough, links) too
- Random tables: put the caret where an entry was clicked when its editor opens (it starts at the beginning now)
- Random tables: when a linked file is deleted, turn its entries into plain text instead of leaving a missing link
- Initiative / Party: Ctrl / Cmd while dropping a row or member on another one duplicates it (e.g. three goblins)
- Random tables / spell list: focus the spell when a random table entry linked to a spell list is clicked
- Item file: *Link to item file…* picker in the item menu of sheets and cards (today by dragging the file)
- Item file: a button to turn an item card or sheet item into an item file
- Library: live updating of the library link colour in the editor when a library loads later
- Library: edit an entry from its maximised card
- [ ] Mobile: same focus fix for the library and campaign picker search fields (`autoFocus` before `showModal()`)
