
Drop any ticked off entries!

# Roadmap

Work items that build up to the standard described in [project.md](project.md). Phases are roughly ordered; tick items off and keep the docs in sync (see [Documentation Guidelines](docs/conventions/Documentation%20Guidelines.md)).

## Desktop App

- Check the first start of the macOS package on real machines
- Check mac and Linux updaters

## Dice

- Dice Roller: natural 1 effect (a quieter "fumble" counterpart to the natural 20)

## Library

- Always link files when created using 'from library'
- SRD: fetch the spell texts of an imported creature's spells (one request per spell)
- SRD: legendary action count per round as a per-turn resource (not in the API data; parse it from the text)

## Random tables

- Make random table cards linkable and open library entry on linked cards (no change in title color when linked), just as with items and spells. 

## Stat sheets

- Option to remove expired status effects automatically instead of marking them
- manual values for single saving throws (make saves work like skills)
- Instead of defaulting to showing the description text, give the item a dropdown arrow on the left (all items inset the same) which shows the markdown-formatted description and additional attributes. By default, items are a one-liner in stat sheet. 
- Try to force spell slot edit onto one line, otherwise pop the spell slot bar widget where slots are marked into the next row, not the other widgets. 
- Force the "to hit" in attacks on one line 
- Add option on right-clicking item if it has an attack damage: "add attack roll" which adds an attack roll with the weapon's properties. proficiency is set when a tag or the name match part of a proficiency string of the player (eg. tag martial matches prof "Martial Weapons"). If _not_ proficient by default, add a popup (disable in settings) that asks the user if proficient (default to off). Alternatively, use a setting to always have a popup and default to the program's decision.
- Stat Sheet: spend hit dice on a short rest (track used hit dice; a long rest gives back half)

## Text notes

- When multiple preview cards are linked on one line, try to display them next to each other, unless there is no space in which case you render them in separate lines as is currently. 

## Items

- Add optional damage/AC/range/rarity etc... fields from common items which can be added via icon buttons next to the pack field, and set them for SRD imports. Rarity should change the item's picture frame color, all these fields should display in little widgets on top (except contents, stays as is). 
- Add tags to item, using a similar widget to proficiencies & languages. Weapon/armor/gear/tool types go here (martial weapon, not 'weapon type: martial weapon'). 

## Editing

- Add small hover previews when the cursor is static for a moment next to the cursor if a linked item has a card/doc type that is known how to render. 
- implement editing single spells, features, attacks from right click, and have a right click option to 'add new'. 
- Make any spells/features linked to cards fall back to library if the card is deleted and was linked to library
- Do the drag & drop overhaul
- Prevent markdown tables to ever show up as laid out symbols - move the cursor outside of the table if needed. 
- In markdown when text is selected, place *, _ or parentheses/braces/brackets on both sides of the selection. If typed on their own, these symbols should write their counterpart and place the cursor in the middle. 
- Make sure the autocomplete doesn't double-place the closing brackets if already present. 
- Text: toggle task checkboxes in the read-only view

## Sidebar

- Fix an issue where the sidebar gets a blue selection outline and doesn't lose it
- Sidebar: keyboard multi-select (Shift+arrows to extend, Ctrl+A for all shown rows)

## Later: Game Systems

- [ ] Custom ability scores per campaign or per creature (e.g. Sanity, Might) for other game systems

- Text: backlinks panel (which notes link to this one) and a search over note text

## Later: Suggested

Optional ideas Claude noticed while working (see CLAUDE.md). Nothing here is planned until the user moves it into a phase or a backlog area.

- (Stat Sheet: show which encounters a sheet is part of)
- (Stat Sheet: weight and carrying capacity for equipment)
- (Lazy-load views to shrink the main bundle (dockview and zod make up most of it))
- Desktop: remember window size, position and maximised state between starts
- Desktop: code signing (Windows certificate, Apple Developer ID) so the first start shows no warning
- Desktop: "Open with Dungeon Manager" for campaign folders (Explorer / file manager context menu)
- Mobile: touch input (long-press for context menus, *Move to…* and *Add to initiative…* instead of drag & drop, 44 px targets under `pointer: coarse`)
- Mobile: Play Store release of the Android app (upload key, .aab, listing); iOS app with security-scoped bookmarks
- Mobile: Android app: system bar colours that follow the light/dark theme
- Editing: show the undo history of a file as a list (what changed, when) to jump back several steps
- SRD: filter spells by class and level, class features by class
- SRD: keep SRD lists cached offline (IndexedDB) so search works without a connection
- SRD: join 2024 words split by the PDF's line breaks ("ex- pended")
- Initiative: add a library sheet as a linked participant (save it as a file in a chosen folder first) so its resources show in the resource panel
- Library: show a stat sheet from the library read-only (preview) before using it
- Browser: import a .zip into a new browser campaign (the counterpart of *Export as .zip*)
- Browser: rename a campaign stored in the browser from the campaign menu
- Initiative: deal one damage/heal amount to several selected participants at once (area spells)
- Desktop: *Check for updates* button in Settings (today the check only runs on start)
- Desktop: Linux auto-update on systems that restrict user namespaces (needs sudo for `chrome-sandbox`; today they get the download page)
- Tables: rows with ranges or weights (e.g. *01–02* on a d100), so printed tables can be copied as they are

- Tables: paste a whole table from text (one row per line, leading numbers stripped)
- Tables: a common roll or dice notation that rolls a table by name
- Tables: move (not copy) a whole table dragged into another tables file, like rows
- Tables: *New Stat Sheet from library…* in the entry menu's *New file for entry* submenu, like the sidebar's new-file menu
- Settings: a search box that filters settings across all tabs
- Files: rename a file when only the letter case of its document's name changes (needs a two-step move on case-insensitive folders)
- Text: complete `[[Note|` aliases
- Text: a formatting toolbar for touch screens, and remember which callouts are folded
- Text: draw tables inside quotes and lists
- Text: table menu also while the cursor is in the raw markdown lines, and drag handles to reorder rows and columns
- Text: live-update embedded panels while the embedded file changes, and roll chained table entries in an embedded table
- Text: follow heading and table renames made outside the app (or while the file was not open), and rename links when a table is deleted
- Markdown: attack and item notes (one-line fields) could take inline markdown; library list previews and SRD search previews still show raw text
- Example campaign: a second small adventure (e.g. a haunted watchtower) to show a map picture and a handout
- Text: roll syntax that names a character and a check (e.g. `` `roll: Aria stealth` ``) and takes the bonus from their stat sheet
- Sidebar: middle click on a file opens it in a new background tab (Ctrl+click is the multi-select)
- Initiative/Party: inline markdown (InlineField) for participant and member names, and for the names of library entries
- Spell list: copy a spell as markdown from its menu, and sort a list by level or name
- Spell links: a *Link to spell list…* picker on stat sheet spells (today by dragging a card)
- Card index: filter and sort the cards by kind or name, and a search box
- Library: link campaign library spells to a global library spell (library entries cannot link yet)
- Stat sheet: edit a linked spell at its source from the sheet too, like in cards
- Card index: stat cards with live values from an initiative (e.g. dragging a stat card into an initiative adds it directly)
- Cards: an Enlarge popup for spell, random table, feature and stat cards of a card index too (only item cards have one)
- Tables: render table names as inline markdown (strikethrough, links) too
- Initiative / Party: Ctrl / Cmd while dropping a row or member on another one duplicates it (e.g. three goblins)
- Item file: *Link to item file…* picker in the item menu of sheets and cards (today by dragging the file)
- Item file: a button to turn an item card or sheet item into an item file
- Library: live updating of the library link colour in the editor when a library loads later
- Card index: file cards for pictures, and a way to pick a heading or card to show when dropping a file (now only by editing `heading`)
- Cards: drag cards (not only library entries) from a card index onto sidebar rows of card indexes, spell lists and tables files
- Library: dragged entries could stay linked to the library entry (follow edits) instead of plain copies
- SRD: drag SRD results onto stat sheets, initiatives and parties with the same choice popup (stat sheets copy features, spells and items right away; creatures have no target there yet)
- SRD: results in the library popups are not draggable (the modal backdrop covers the drop targets)
