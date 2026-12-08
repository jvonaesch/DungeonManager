# Roadmap

Work items that build up to the standard described in [project.md](project.md). Phases are roughly ordered; tick items off and keep the docs in sync (see [Documentation Guidelines](docs/conventions/Documentation%20Guidelines.md)).

## Phase 0: Initial Setup

- [x] Set up the base project structure (Vite + React + TypeScript)
- [x] Create an Obsidian-compatible `docs/` folder explaining the base functionality
- [x] Add README.md
- [x] Suggest further frameworks for approval (see [Tech Stack](docs/setup/Tech%20Stack.md))
- [x] Decide on the frameworks and install the approved ones
- [x] Set up linting/formatting (ESLint + Prettier) and a test runner (Vitest), see [Tooling](docs/setup/Tooling.md)
- [x] Set up CI (build + lint + test on push), `.github/workflows/ci.yml`

## Phase 1: App Shell & Theming

- [x] Toolbar with sidebar toggle and settings button (placeholder)
- [x] Collapsible sidebar (placeholder content)
- [x] Light/dark theme tokens as CSS variables
- [x] Persist UI state (sidebar open, settings) between sessions (zustand + persist)
- [x] Own SVG icon set in an Obsidian-like style, real sidebar toggle icon
- [x] Settings view (theme, contrast, motion, default sheet mode, dice animation)
- [x] Apply the visual style: Hytale-inspired, subtle mana accents, slate dark and light modes
- [x] Freely licensed fonts (Alegreya / Alegreya Sans), calm text colours
- [x] Respect motion and contrast preferences (OS and in-app override)

## Phase 2: Campaign Vault (file system)

- [x] Open/select a campaign folder (File System Access API; fallback for unsupported browsers)
- [x] Remember recently opened campaigns
- [x] Read the folder recursively and build the file tree
- [x] Sidebar tree view: expandable folders, names without extensions
- [x] "New folder" / "New file" buttons acting on the current folder
- [x] Rename, move (drag & drop) and delete files/folders
- [x] Detect the data file type from the JSON (`type` field) and validate against its schema
- [x] Save changes back to disk (debounced autosave)
- [x] Detect external changes to the folder and reload

## Phase 3: Canvas, Tiles & Tabs

- [x] Canvas with one default tile
- [x] Open a file in a tab by clicking it in the sidebar
- [x] Multiple tabs per tile; switch, reorder, close
- [x] Tabs are closeable (× button, middle click) and have both top corners rounded
- [x] Split tiles horizontally/vertically and resize them
- [x] Drag tabs between tiles
- [x] Tile controls dropdown menu
- [x] Persist the canvas layout per campaign

## Phase 4: Stat Sheet

- [x] Finalise the Stat Sheet JSON schema (see [Stat Sheet Format](docs/data/Stat%20Sheet%20Format.md))
- [x] Top bar: portrait or initial-letter fallback, ability scores with modifiers
- [x] Body: saving throws, skills, proficiencies, features, attacks, spells
- [x] Edit mode: up/down arrows and numeric input for scores and bonuses, editable text
- [x] View mode: only HP, XP, status effects and concentration editable
- [x] Edit/View toggle in the tile's top-right corner
- [x] Portrait upload stored inside the campaign folder

## Phase 5: Dice Roller

- [x] Dice notation parser (e.g. `2d6+3`, advantage/disadvantage)
- [x] Dice popup with die pictograms, individual results, sum + modifier (opened from the toolbar for now)
- [x] Shuffle the numbers for ~0.5 s when the popup opens (skipped with reduced motion or dice animation off)
- [x] Setting: keep rolling until Enter / Stop is pressed instead of stopping after ~0.5 s
- [x] Make every roll value / bonus on the Stat Sheet clickable
- [x] Mixed dice in one roll (e.g. `1d8 + 2d6`)
- [x] Optional roll history

## Phase 6: Initiative

- [x] Finalise the Initiative JSON schema (see [Initiative Format](docs/data/Initiative%20Format.md))
- [x] Specify the Initiative view layout in project.md
- [x] Add participants from Stat Sheets (linked) or as ad-hoc entries
- [x] Roll / enter initiative, sort turn order, track the current turn and round
- [x] Track HP, status effects, concentration per participant (synced to linked Stat Sheets)
- [x] Edit/View modes like the Stat Sheet; damage/heal field; numbered creature copies

## Phase 7: PWA & Release

- [x] Basic web app manifest and service worker (vite-plugin-pwa)
- [x] PNG app icons (192/512, maskable, Apple touch icon), see [PWA and Release](docs/setup/PWA%20and%20Release.md)
- [x] Verify offline use and updates (update prompt instead of silent auto-update)
- [x] Install prompt (toolbar and Settings button)
- [x] Deployment workflow for GitHub Pages (`.github/workflows/deploy.yml`)
- [ ] Switch on GitHub Pages in the repository settings and run the first deploy (repository owner; Pages on a private repository needs a paid plan, or use Netlify/Vercel)

# Backlog

Not scheduled yet. Grouped by area; move items into a phase when they get planned.

## Stat Sheet

- [ ] Death saves, inspiration, equipment and currency
- [ ] Make the proficiency tile only show for creatures that have a specified proficiency value
- [ ] Button in edit mode to hide or show un-set proficiencies; the last option falls back to a default specified in the settings
- [ ] Click a portrait thumbnail to enlarge it
- [ ] Delete a portrait image from the folder when it is removed (today only the reference is cleared)

## Initiative

- [ ] Popup when a concentrating character takes damage, to roll the concentration save
- [ ] Setting to replace the concentration popup with a flashy hint, or turn it off

## Dice Roller

- [ ] Move the advantage/disadvantage buttons into a small side panel of "common rolls"
- [ ] Edit option for the common rolls panel, customisable per campaign
- [ ] Keep the roll history across reloads (currently in memory only)

## Campaign & Content Library

- [ ] Per-campaign and global feature library to re-use features; global features are copied to the campaign library when used

## Game Systems

- [ ] Custom ability scores per campaign or per creature (e.g. Sanity, Might) for other game systems

## App & Look

- [x] Update the favicon to match the logo in the web app (the d20 mark, now also used for the PWA icons)

## Suggested

Optional ideas Claude noticed while working (see CLAUDE.md). Nothing here is planned until the user moves it into a phase or a backlog area.

- [ ] Initiative: update `statSheet` links in initiative files when a sheet is renamed or moved in the sidebar (today they show "Sheet not found")
- [ ] Initiative: drag a stat sheet from the sidebar onto the Initiative view to add it
- [ ] Initiative: optionally skip participants who are down when advancing turns
- [ ] Initiative: count down status effect durations (e.g. "Bless, 10 rounds") with each round
- [ ] Initiative: keyboard shortcuts for Next/Previous turn
- [ ] Initiative: hide creature HP from players (a "player view" for a second screen)
- [ ] Stat Sheet: show which encounters a sheet is part of
- [ ] Lazy-load views to shrink the main bundle (dockview and zod make up most of it)
