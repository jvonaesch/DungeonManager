# Roadmap

Work items that build up to the standard described in [project.md](project.md). Phases are roughly ordered; tick items off and keep the docs in sync (see [Documentation Guidelines](docs/conventions/Documentation%20Guidelines.md)).

- [x] Update the readme
- [x] Example campaign reworked into a basic level 3 goblin dungeon crawl: lore texts, goblin mage Snik with the *Goblin Gamble* spell (random table in its description), four creatures, five encounters
- [x] Example campaign expanded: *Goblin Gamble* in the campaign spell library (Snik's spell links to it), item library, an item file, a card index of the key foes / spell / items, loot rows that link to library items, `Start Here.md` (entry point) and `DM Summary.md` (one-page DM summary) in the root
- [x] Library: pressing an entry opens it in a popup (editable in the library editor, a preview with *Use this …* in the pick dialogs, read-only for SRD results) with its buttons (save, cancel, create, add) at the bottom
- [x] Library links without alias show only the entry name (`[[library:spell/Water Walk]]` → "Water Walk"; see docs/ui/Library Links.md#Links in text)
- [x] Library entries can embed other library entries (`![[library:table/Name]]`, any kind, campaign before global, cycle guard); the example's Goblin Gamble embeds the library table *Goblin Gamble sparks* (see docs/ui/Library Links.md#Embeds)
- [x] Fixed: the production build left the example's `.dungeon-manager/` library files out of the bundle (Vite glob skips dot folders), so a fresh browser had empty libraries; `exhaustive: true` plus a build test
- [x] Settings → Files: *Open the library in a tab* shows the library as a tab instead of the popup (on by default; a saved off is switched on once)
- [x] Library: edit popups lose their extra colour and frame and the title is the name field; in the library tab features, spells, items and tables can be dragged into card indexes, stat sheets, spell lists and tables files
- [x] Popup titles (library, enlarged cards, SRD) use the file title size; name inputs carry kind-specific labels ("Feature name", "Sheet name"…) so browsers skip address autofill; card index icons are centred on the title
- [x] Settings → Files: *Reset example campaign…* rolls the example back to its default (asks first); the reset always rewrites the library files, so the library shows the bundled entries right after it
- [x] Library items and stat sheets can be dragged from the library tab into the sidebar (folder, root or a file row, which creates the file in that file's folder) to create that file, and a stat sheet dropped on an initiative or party row asks whether to create a file or add it ad hoc; features, items, spells and tables dragged onto a card index row, stat sheet row, spell list row or tables row (sidebar or tab header) are added to it
- [x] Library: SRD results can be dragged (library tab) into card indexes; a popup asks whether to store the entry in a card, create a file (items, creatures) or save it to the campaign library and link the card, with a default in Settings → Files. Library edit popup titles are larger and no longer trigger address autofill
- [x] Library: features, spells and items dragged out of the library tab stay linked to their entry by default (synced, fall back to the library); Settings → Files *Link entries dragged from the library* turns it off for plain copies
- [x] Library: SRD results of a kind with a file type (items, creatures) have *Create item* / *Create stat sheet* in the popup footer next to the save buttons; the footer buttons' icons are aligned with their text
- [x] Popups: enlarged cards show a card icon and library popups a book icon left of the title
- [x] Card popouts: features and spells have the Enlarge button, and the enlarged popup has its own Edit / Done editing button; library entry popups open in view mode with an Edit button
- [x] Library: random tables are edited in the library editor as the table card in edit mode (name, die, rows) instead of a raw text box with one row per line

## Stat Sheet



## Initiative



## Spell List

- [ ] Android app: check where the global library ends up on a real phone (no installation folder; app storage)

## Card Index

- [x] Any file type can be dragged into a card index as a file card previewing the file's view, with an Enlarge button and a link to the original file
- [x] Table entries that stand for another table of the same card index (the entry's icon shows and rolls the sibling table card; a card view no longer swallows focus requests meant for other cards)

## Rests & Parties



## Dice Roller



## Browser Support



## Desktop App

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

## Random tables



## Text notes



## Canvas



## Campaign & Content Library

- [ ] Re-check the API for 2024 eldritch invocations and enable the category once they exist (checked 2026-12-08: still only the warlock's *Eldritch Invocations* feature, no options)

## Editing



## Settings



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
- [ ] Mobile: same focus fix for the library and campaign picker search fields (`autoFocus` before `showModal()`)
- Card index: file cards for pictures, and a way to pick a heading or card to show when dropping a file (now only by editing `heading`)
- Cards: drag cards (not only library entries) from a card index onto sidebar rows of card indexes, spell lists and tables files
- Library: dragged entries could stay linked to the library entry (follow edits) instead of plain copies
- SRD: drag SRD results onto stat sheets, initiatives and parties with the same choice popup (stat sheets copy features, spells and items right away; creatures have no target there yet)
- SRD: results in the library popups are not draggable (the modal backdrop covers the drop targets)
