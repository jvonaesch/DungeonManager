
Drop any ticked off entries!

# Roadmap

Work items that build up to the standard described in [project.md](project.md). Phases are roughly ordered; tick items off and keep the docs in sync (see [Documentation Guidelines](docs/conventions/Documentation%20Guidelines.md)).

## Any


## Desktop App

- Check the first start of the macOS package on real machines
- Check mac and Linux updaters


## Later
- Cards: the spell and table cards still draw their own frame (head, drag, drop zones) instead of the shared `PlainCard`; move them over so all cards are one component, and let the table card use the shared title (inline markdown, library link) and edit toggle
- Cleanup: the creature dialogs' *initiative* / *party* request mode (`creaturePicker.ts`, `CreatureActions.tsx`: count, *Add to initiative*, *Add with stat sheet*) has no callers since the add card goes through the library; remove it with its tests
- Drag and drop: the card index, spell list, tables, initiative and party views still outline their own targets (no body-level frames for every accepting widget as stat sheets have), and attacks dropped on a sheet's file row in the sidebar are not confirmed

## Later: Game Systems

- [x] Command palette (Ctrl+P) with a command registry, `registerCommand` in the extension API and a basic stat sheet print ([Command Palette](docs/ui/Command%20Palette.md))
- [x] Command palette modes: quick open of files, `>` commands, `@` files, `#` library and sources, `/` dice; recent items and *Reopen closed tab*; create, workspace, initiative, export and duplicate commands
- [ ] Command palette: rests and more per-view commands, recently used commands first, `registerCommand` in the extensions, a dedicated print layout
- [x] Custom ability scores per campaign for other game systems (system attributes, e.g. Draw Steel's Might)
- [x] Game system per campaign (`campaign.json`), built-in extensions (core, D&D 5e) and sheet layouts that pick and order sections ([Game Systems](docs/concepts/Game%20Systems.md))
- [x] D&D 5e can be turned off per campaign; default system for new campaigns in the settings
- [x] Experimental Draw Steel extension and a Draw Steel example campaign ([Draw Steel](docs/concepts/Draw%20Steel.md))
- [x] Import and manage external extensions (`.dmext`, Settings → App → Extensions) ([External Extensions](docs/concepts/External%20Extensions.md))
- [x] Extensions settings tab with cards; first-party extensions download and update from their GitHub releases
- [x] Option to open the settings as a tab (default on)
- [x] Draw Steel and its example campaign moved to their own repository, with CI and release workflows
- [ ] Per-sheet game systems (sheets already record `system`; `sheetSystem()` is the hook)
- [ ] Move the SRD import and D&D library kinds into `src/extensions/dnd5e/`; build the core with the D&D extension excluded (CI check)
- [x] Extension UI slots (toolbar buttons, tabs, bottom strip, palette commands) ([Extension UI](docs/concepts/Extension%20UI.md))
- [ ] Extension packs (`.dmpack` archives), data-only packs and the mapping dialog when switching systems; phases in [Extension Packs](docs/concepts/Extension%20Packs.md)

- [x] Backlinks in a right sidebar (command, document right-click menu; popup on phones) ([Backlinks](docs/ui/Backlinks.md))
- [x] Document right-click menu (command palette, backlinks)
- Text: a search over note text

## Later: Suggested

Optional ideas Claude noticed while working (see CLAUDE.md). Nothing here is planned until the user moves it into a phase or a backlog area.

- (Stat Sheet: show which encounters a sheet is part of)
- (Stat Sheet: weight and carrying capacity for equipment)
- (Lazy-load views to shrink the main bundle (dockview and zod make up most of it))
- Card index: *Add card → Picture…* that picks an image file from the campaign or uploads one (today pictures come from dragging them in)
- SRD: imported magic items with charges could add a sheet resource and `resource:` buttons when picked (prose charges are only converted for features with their own resource)
- Stat sheet: a roll button on an item's damage pill and an *Add attack roll* entry on item cards too
- Party: hit dice for copies and ad-hoc members (today only synced members spend them)
- Card index: keep the search, kind filter and sort per tab between sessions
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
- Browser: rename a campaign stored in the browser from the campaign menu
- Desktop: *Check for updates* button in Settings (today the check only runs on start)
- Desktop: Linux auto-update on systems that restrict user namespaces (needs sudo for `chrome-sandbox`; today they get the download page)
- Tables: rows with ranges or weights (e.g. *01–02* on a d100), so printed tables can be copied as they are
- Tables: *New Stat Sheet from library…* in the entry menu's *New file for entry* submenu, like the sidebar's new-file menu

- Text: a formatting toolbar for touch screens, and remember which callouts are folded
- Text: draw tables inside quotes and lists
- Text: table menu also while the cursor is in the raw markdown lines, and drag handles to reorder rows and columns
- Text: live-update embedded panels while the embedded file changes, and roll chained table entries in an embedded table
- Example campaign: a second small adventure (e.g. a haunted watchtower) to show a map picture and a handout
- Initiative/Party: inline markdown (InlineField) for participant and member names, and for the names of library entries
- Drag and drop: same-name linking for spell list files (stat sheets and card indexes do it)
- Drag and drop: do the same between the cards of card indexes and spell list files
- Draw Steel: Malice tracker for the Director and side-based turn order in the initiative view
- Draw Steel: double edge / double bane as a tier shift in the dice roller
- Draw Steel: heroic resource gain at the start of each turn and from victories at the start of a fight
- Creature sources: parse the Markdown format of the Steel Compendium (`data-bestiary-md`) and offer the other books (heroes, rules, dynamic terrain) as library kinds
- Creature sources: optional GitHub token setting for a higher API rate limit, and import from a URL
- iPad: check on a real device that the dockview tiles, drag and drop and the browser copy campaign behave (no device available in cloud sessions)
