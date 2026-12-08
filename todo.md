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

- [ ] Open/select a campaign folder (File System Access API; fallback for unsupported browsers)
- [ ] Remember recently opened campaigns
- [ ] Read the folder recursively and build the file tree
- [ ] Sidebar tree view: expandable folders, names without extensions
- [ ] "New folder" / "New file" buttons acting on the current folder
- [ ] Rename, move (drag & drop) and delete files/folders
- [ ] Detect the data file type from the JSON (`type` field) and validate against its schema
- [ ] Save changes back to disk (debounced autosave)
- [ ] Detect external changes to the folder and reload

## Phase 3: Canvas, Tiles & Tabs

- [ ] Canvas with one default tile
- [ ] Open a file in a tab by clicking it in the sidebar
- [ ] Multiple tabs per tile; switch, reorder, close
- [ ] Split tiles horizontally/vertically and resize them
- [ ] Drag tabs between tiles
- [ ] Tile controls dropdown menu
- [ ] Persist the canvas layout per campaign

## Phase 4: Stat Sheet

- [ ] Finalise the Stat Sheet JSON schema (see [Stat Sheet Format](docs/data/Stat%20Sheet%20Format.md))
- [ ] Top bar: portrait or initial-letter fallback, ability scores with modifiers
- [ ] Body: saving throws, skills, proficiencies, features, attacks, spells
- [ ] Edit mode: up/down arrows and numeric input for scores and bonuses, editable text
- [ ] View mode: only HP, XP, status effects and concentration editable
- [ ] Edit/View toggle in the tile's top-right corner
- [ ] Portrait upload stored inside the campaign folder

## Phase 5: Dice Roller

- [ ] Dice notation parser (e.g. `2d6+3`, advantage/disadvantage)
- [ ] Dice popup with die pictograms, individual results, sum + modifier
- [ ] Make every roll value / bonus on the Stat Sheet clickable
- [ ] Optional roll history

## Phase 6: Initiative

- [ ] Finalise the Initiative JSON schema (see [Initiative Format](docs/data/Initiative%20Format.md))
- [ ] Specify the Initiative view layout in project.md
- [ ] Add participants from Stat Sheets (linked) or as ad-hoc entries
- [ ] Roll / enter initiative, sort turn order, track the current turn and round
- [ ] Track HP, status effects, concentration per participant (synced to linked Stat Sheets)

## Phase 7: PWA & Release

- [x] Basic web app manifest and service worker (vite-plugin-pwa)
- [ ] PNG app icons (192/512, maskable)
- [ ] Verify offline use and updates
- [ ] Install prompt
- [ ] Deploy the website (e.g. GitHub Pages / Netlify / Vercel)

## Later

- [ ] Custom ability scores per campaign or per creature (e.g. Sanity, Might) for other game systems
