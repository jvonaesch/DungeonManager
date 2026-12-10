# Roadmap

Work items that build up to the standard described in [project.md](project.md). Phases are roughly ordered; tick items off and keep the docs in sync (see [Documentation Guidelines](docs/conventions/Documentation%20Guidelines.md)).

- [x] Update the readme

## Stat Sheet

- [x] When adding an item, don't insert default text. The text box may show grayed out _item name_. The cursor should focus on the name input, so users can type right away. 
- [x] Make features expandable and default to collapsed.
- [x] Spells collapsible in edit mode too (a chevron folds out the details); in view mode at most one spell is open 
- [x] Expand at most one feature, collapse all others. 
- [x] Features collapsible in edit mode like spells (shared folding code)
- [x] Expanded features and spells get a small frame
- [x] Make spells include a duration, range, components, casting time, concentration; press a spell's *Concentrate* button to concentrate on it
- [x] Visual separation between spell slot levels (edit mode) and between the slots and the spells
- [x] *Add a status effect* is a small flask button that expands the input when pressed (stat sheet, initiative, party)
- [x] Reorder features and spells in edit mode
- [x] The roll of a concentration spell sits left of its Concentrate button
- [x] Separators between spell levels in view mode

## Initiative

- [x] Everything should be removable from the view in view mode, too
- [x] Add a plus button at the bottom in view mode, which extends into the "add participants" field from edit mode if pressed, and shrinks back when something was added. Edit mode should primarily be here to link/unlink sheets and rename things. 
- [x] Make portraits expandable exactly the way they are in the stat sheet. 
- [x] In a separate thread, on the right of the panel for each creature, add an expand button that shows a narrower panel displaying all the resources of the given character/creature (always only expand at most one panel)
- [x] In the same resource thread, add a bonus action, reaction, action, interaction, movement resources at the top which reset per turn. (one per turn for the first four, show a number for movement resources)
- [x] Make changing the combat round a log entry, too (Ctrl+Z now also works while the cursor is in the round or any other number field)
- [x] All portraits are the same clickable element (image or initial; enlarges on click) on stat sheets, initiatives and parties
- [x] The enlarged portrait shows only the image (no dialog frame) with the close button in its corner
- [x] Fix: the × of the enlarged portrait works again on phones when the portrait has no image (the banner styles laid the initial over it)
- [x] Remove a participant's initiative (empty the field); participants without initiative are listed below a small separator and never get a turn (objects, people out of combat)
- [x] Sword and healing cross next to each participant's AC: drag one onto someone and type the amount (Enter applies), or click it, type the amount and then drag it onto anyone
- [x] Sword and cross are plain buttons for the participant's own HP: the amount field appears right next to them (no dragging); they replace the old Damage/Heal field. Symmetrical scroll icon
- [x] Amount field always shown between sword and cross on a shared darker background; sword/cross apply and clear it, or focus it when empty
- [x] Add a whole party (all its members) from the *From stat sheet* list of *Add participants*
- [x] On a turn change the new active participant scrolls to the top of the view (or the view scrolls all the way down near the end)
- [x] Initiative, AC and HP each on their own gray frame like the damage tools; no up/down buttons on the initiative field; synced/copy shown as an icon after the name with hover text; *From stat sheet* add button gets its own icon
- [x] Resources toggle is a bolt icon, the rightmost of the left buttons (after status effect, spells, features)
- [x] Initiative, AC and damage frames share one height and font size
- [x] The hourglass in the initiative frame rolls initiative and replaces the turn dot and bonus; the active participant's portrait gets a mana frame and glow
- [x] Pencil at the top right of each initiative and party card switches just that card to edit mode
- [x] Concentrate pill no longer crosses the spell level rule; party cards show slots and resources only in the bolt panel; after the cross focused the amount field Enter heals; party cards dropped on a card swap, near its edge they are inserted; party cards use the initiative card background
- [x] Ad-hoc participants and members get a quill icon with hover text; sheets, parties and member cards can be dropped on an initiative/party tab header or sidebar row
- [x] Initiative, AC, damage tools and HP in one left-aligned, wrapping row below portrait and name, top edges aligned, HP at the right end with Temp right-aligned inside it
- [x] While the amount field has focus, the button that Enter applies (sword or cross) is marked; open spell, feature and resource panels fold back on a click or tap elsewhere (or Escape)
- [x] Drag a participant without initiative up between the others (it keeps no initiative and gets no turn; the *Without initiative* block is only a visual grouping); dropped into the block a participant loses its initiative; the separator also shows while nobody has initiative

## Rests & Parties

- [x] Short rest and long rest buttons on stat sheets (resources by their recharge; a long rest also restores spell slots and hit points)
- [x] Keyboard shortcuts: N / P for next / previous turn, Shift+S / Shift+L for short / long rest in the focused tab
- [x] Party document type: member stat sheets with HP and resources, group rests; parties can be dropped whole into an initiative or into another party
- [x] Party view: more spacing in the cards, a spell list dropdown per member, adding members in view mode too; the drop outline goes away after every drag; opening a member's sheet no longer creates a new tile; *Add members* behind a plus button like in the initiative (shared element)
- [x] Party view cards like the initiative: portrait, health bar, editable HP, status effects and concentration (with the spell slots, hidden without spells); drag single members into other views, reorder and remove them; ad-hoc members and members linked to stat sheets
- [x] Spell slots of a level can recharge on a short rest instead of a long rest (e.g. pact magic)
- [x] Party: concentration only as a small line while concentrating (set from the spell list); the spell list unfolds inside the card
- [x] Shared button bar on initiative and party cards: status effect flask, spell list (scroll), feature list (list), remove on the right and the resources (action economy) as a dropdown from the rightmost arrow
- [x] Status effect durations everywhere: rounds left stored with the effects (stat sheet, party member, participant), shown on sheets, parties and initiatives, counted down by initiative rounds

## Dice Roller

- [x] Move the advantage/disadvantage buttons into a small side panel of "common rolls"
- [x] Edit option for the common rolls panel, customisable per campaign
- [x] Keep the roll history across reloads (currently in memory only)
- [x] Natural 20 special effect
- [x] Support for any dice size, displaying a circle as the icon
- [x] Make the default setting for rolling history off
- [x] Move the raw text input prompt into the advanced options
- [x] Remove the default non-standard die circle. It should only be available as an advanced die configuration.
- [x] `x` in dice notation carries the bonus of the previous roll over (e.g. `2d20kh1 + x`); the default advantage/disadvantage common rolls use it
- [x] In common rolls editor, add a checkbox to keep the name of the previous roll.
- [x] When clicking a common roll that doesn't preserve the name, make the name of the common roll appear as title instead of one of the subtitles.
- [x] Don't show double subtitles if both are the same.
- [x] Popup heading: what was pressed as the title (*Dexterity check*), the character as subtitle 1 and the roll in words as subtitle 2 to its right (*Advantage + 5*, *4d6 keep highest 3*)

## Browser Support

- [x] Create a summary of why some browsers cannot edit vaults, make error message more precise than 'use Bing/Chrome'
- [x] Add editing support for as many browsers as possible
- [x] Inspect why the deployed github pages site is empty
- [x] Listen to ctrl + s and only save if the user asks for it
- [x] Create a campaign stored in the browser without choosing a folder (secondary option in the picker); *Save as…* writes it to a real folder where the browser has a folder picker

## Desktop App

- [x] Portable desktop app with a bundled browser (Electron) for Windows, Linux and macOS, built as .zip / .tar.gz
- [x] Campaign folders (open, write, reopen from Recent) work in the desktop app
- [x] GitHub workflow that builds all platforms and attaches them to a release on version tags
- [x] Install script in every package: installs into the apps folder as `DungeonManager` with shortcuts and an uninstall script, and updates an existing install
- [x] Windows setup wizard (Setup.exe, Inno Setup) with uninstaller, shortcuts and in-place updates
- [x] Separate Release workflow: builds via the Desktop workflow and publishes a release by hand (tag, title, pre-release, notes file) or on version tags; first release v0.1.0 alpha
- [x] Check the Windows setup wizard by hand on a real machine (install and reinstall work)
- [x] Release packages and the APK are named after the release tag (the version is set from the tag before building)
- [x] Faster releases: the Release workflow skips the per-package tests and installer smoke tests (they run on PRs and by hand); the setup wizard test has time limits instead of hanging
- [x] Check the first start of the Windows package on real machines
- [x] CI: lint, format, unit tests and build run once per push, PR or tag from one reusable `test.yml` (no more repeats in Deploy, Desktop and Android)
- [x] CI: tests split into a mandatory suite (logic, runs in every CI/deploy/release) and a voluntary suite (component tests) with its own workflow, by hand and nightly, that reports which features broke
- [ ] Check the first start of the macOS package on real machines
- [x] Auto-updater (experimental): signed update manifest in every release, the app checks it on start and installs the new version after asking (setup wizard on Windows, install.sh on Linux and macOS)
- [ ] Auto-updater: create the update signing key and add the `UPDATE_SIGNING_KEY` secret (see docs/setup/Auto Updates.md#One-time setup)
- [x] Auto-updater (desktop): time limits on every step, Retry / release page on failure, and a helper script that reports a failed or hung installer by restarting the old app
- [x] Auto-updater (desktop): start the helper inline (`-EncodedCommand`) before quitting and confirm it started; `updater.log` / `update.log` for tracing (the first version's helper was silently blocked on Windows)
- [x] Auto-updater (Windows): start the helper through WMI so it survives the app quitting, and quit only after the helper reported back
- [ ] Auto-updater: check a real update on Windows (setup and script installs), Linux and macOS
- [x] Store which campaign vault is currently open (reopened on start; folders that need a click show *Continue with …*)

## Library

- [x] Add option to search all materials and all srd releases (_all_ option for both) and make them default. 
- [x] Add srd support for background features.
- [x] Add A5e and open5e support (feats, backgrounds, spells, creatures, equipment and magic items from Open5e: *A5e* and *Third-party* sources in every search)
- [x] Add an extra option _official content_ for the api search options. 
- [x] In the standard library view, also enable looking for srd stat sheets and adding them to libary.

## Mobile

- [x] Phone layout below 700 px: no toolbar or sidebar column, one tab filling the screen, floating Library / Roll / Files buttons at the bottom, the sidebar as a popup that also holds Settings; the Edit/View toggle sits in the ⋯ tile menu
- [x] Phone: hide the tab bar; the ⋯ tile menu floats in the top-right corner like the bottom buttons
- [x] Phone: edge-to-edge surface (locking the page against scrolling was tried and removed: it broke pull-to-refresh)
- [x] Phone: no empty strip at the top in Android browsers (dropped `viewport-fit=cover`)
- [x] Phone: pull-to-refresh works again
- [ ] Phone: an empty strip may still show at the top in some Android browsers, and the floating buttons may move with the page (on hold; check on a real phone)
- [x] Phone: the files popup fills the screen with bigger text; Settings is a gear icon in its header
- [x] Phone: larger text overall (18 px root font size instead of 16 px)
- [x] Phone: floating Previous / Next turn buttons left and right of the bottom buttons for an initiative; the rest buttons of stat sheets and parties become one campfire drop-up on the right
- [x] Phone: the encounter bar's own Previous / Next turn buttons are hidden, only the floating ones remain
- [x] Initiative and party: the header (name, round, turn and rest buttons) stays at the top while the cards scroll; Roll initiative, Sort and Reset scroll away with the cards
- [x] Initiative: Next / Previous follow initiative order, not the display order
- [x] Phone ⇄ desktop switch keeps the file on screen: the focused desktop tab becomes the phone tab, the phone tab becomes one large desktop tile
- [x] Phone: stat sheets with a portrait show it as a full-width banner; the page sweeps over it with a clear edge while scrolling, the image centred in what is still visible
- [x] Phone: *Edit* in the ⋯ menu; in edit mode a tick replaces the menu and switches back to view mode
- [x] Phone: the portrait banner also shows without a picture (big initial)
- [x] Settings: the App section links to the GitHub releases; hidden in the desktop app
- [x] Settings: *Show JSON data options* (off by default) shows *Show JSON source* in the tile menu; turning it off switches tabs back to their view
- [x] Party: drag the party name in the view to drop the whole party into an initiative or another party
- [x] Toolbar: New initiative, New stat sheet and New party buttons (create the file at once, focus and select its name in the view, rename the file after it)
- [x] Phone: edit mode keeps the portrait banner (tap to change the image, × in its corner removes it); × instead of the Remove text on the desktop too
- [x] Initiative: reorder cards by dragging their head (swap in the middle, before / after near the edges)
- [x] Stat sheet: drag the sheet name in the view into an initiative or party, like the party name
- [x] Undo: only typing into one field merges into one step; Next turn, damage and other actions are each their own step
- [x] Current HP on initiative and party cards is set on Enter or leaving the field, so typing does not trigger concentration checks on the way
- [x] Android app (Capacitor APK, offline, built by CI and attached to releases) with real campaign folders through Android's folder picker (own SAF plugin, `NativeFs`); *Save as…* and *Export as .zip* through system dialogs
- [ ] Android app: check on a real phone (folder picking and file operations, reopening, a cloud folder, export, app-stored campaigns, system bars)
- [x] Android app: version code that rises across the Android and Release workflows, warning when a build has no signing key
- [ ] Android app: add the signing key secrets so new APKs install over old ones (see docs/setup/Android App.md#Signing); uninstall the old app once after that
- [x] Android app: looks for a newer APK on GitHub releases on start, downloads it and opens Android's installer (experimental)
- [x] Android app: in-app update installs through a PackageInstaller session (the first version's installer could spin on *Installing…* forever) and every step has a time limit with a visible error
- [ ] Android app: check the in-app update on a real phone (download, "install unknown apps" permission, install over the old app)
- [ ] Android app: replace the signing key that was committed to the repository, and update the secrets

## Tables (experimental)

- [x] Tables document type with a toolbar button: roll tables as cards (like the initiative's sheet cards), reorder them by dragging, add new tables at the bottom with a plus button
- [x] Roll a table with 1d*n* (*n* = number of rows) in the dice popup; the card shows the roll and highlights the row
- [x] A small pencil per table switches only that table to edit mode
- [x] Add rows at the bottom (plus button on hover below the last row) or before / after a row from its right-click menu
- [x] Files (sheets, parties, initiatives) dropped on a table become clickable entries that can be dragged into initiatives and parties; no add-row plus in view mode; tabs carry their file when dragged
- [ ] Import tables from APIs (e.g. Wild Magic Surge); not started, see the suggestions in the PR
- [ ] Decide whether the tables view leaves its experimental state

## Canvas

- [x] Tiles no longer scroll away their tab bar (hidden screen-reader labels escaped the panel's clipping)

## Campaign & Content Library

- [x] Per-campaign and global feature library to re-use features; global features are copied to the campaign library when used
- [x] Spells as a library entry type (campaign and global spell library, save from and add to stat sheets)
- [x] Search the D&D 5e SRD API (2014 and 2024) for feats and import them into the library
- [x] SRD search for class features and eldritch invocations (2014 only: the API has no 2024 invocations yet)
- [x] SRD search for spells
- [x] SRD search for equipment and magic items on the stat sheet's Equipment card; packs unpack into their contents
- [x] Add, remove and unpack items in view mode (campaign-time actions) from a per-item ⋯ menu; no extra pouch when unpacking
- [x] Import SRD creatures (2014 and 2024): *New Stat Sheet from SRD…* when creating a file, and *From SRD…* for initiative participants (ad hoc or with a saved sheet)
- [x] Save whole stat sheets to the campaign or global library as templates; create new stat sheet files and initiative participants from them
- [x] Select several files in the sidebar with Ctrl/Cmd+click and Shift+click; drag them together into folders, initiatives and parties, or delete them at once
- [ ] Re-check the API for 2024 eldritch invocations and enable the category once they exist (checked 2026-12-08: still only the warlock's *Eldritch Invocations* feature, no options)

## Editing

- [x] Undo and redo per file (Ctrl+Z, Ctrl+Y / Ctrl+Shift+Z) with a history of JSON changes for a configurable number of files; undo switches to edit mode for changes that need it
- [x] Moving or renaming any file or folder updates all references to it in every campaign file (stat sheets in initiatives and parties, portraits, future types)
- [x] In confirmation popups (deletions included) the confirm button is the default action, so Enter confirms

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
- [ ] Initiative: deal one damage/heal amount to several selected participants at once (area spells)
- [ ] Desktop: *Check for updates* button in Settings (today the check only runs on start)
- [ ] Desktop: Linux auto-update on systems that restrict user namespaces (needs sudo for `chrome-sandbox`; today they get the download page)
- [ ] Tables: rows with ranges or weights (e.g. *01–02* on a d100), so printed tables can be copied as they are
- [ ] Tables: a row that points to another table ("roll on Treasure"), rolled right after
- [ ] Tables: paste a whole table from text (one row per line, leading numbers stripped)
- [ ] Tables: a common roll or dice notation that rolls a table by name
- [ ] Tables: save tables to the library and use them in other campaigns
