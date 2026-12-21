# Dungeon Manager: Project Specification

> The source of truth for *what* we are building. The roadmap lives in [todo.md](todo.md), the technical documentation in [docs/index.md](docs/index.md).

A *Dungeons & Dragons* companion web app built with **React**, released as a **website**, as an installable **PWA**, as a portable **desktop app** for Windows, Linux and macOS that bundles its own browser engine: unpack and run, or install it with the included script (which also updates and uninstalls), and as an **Android app** (APK) that picks campaign folders with Android's own folder picker.

---

## 1. Campaign File Structure

Similar to an Obsidian vault, all data of a campaign lives in **one folder** on the user's device. Sub-folders are free-form and contain JSON data files.

Browsers that cannot write to folders (Firefox, Safari, mobile browsers) say precisely why, and edit a copy of the folder in the browser's own storage instead, which can be exported as a .zip. Any browser can also create a new campaign in its own storage without choosing a folder, and save it to a real folder later ("Save as…") where the browser allows folder access. Edits save automatically by default; a setting switches to saving only with Ctrl+S. Ctrl+Z and Ctrl+Y undo and redo changes per file. Renaming or moving a file or folder in the sidebar updates every reference to it in the other files.

There is one data file type per kind of content:

| File type | Purpose |
| --- | --- |
| **Stat Sheet** | Information about a player character or creature. Follows the basic layout of a D&D character sheet. |
| **Initiative** | All participants of a turn-based scenario, tracking their current HP, status effects, concentration and initiative values. |
| **Party** | A group of stat sheets (usually the player characters) with their resources and group rests; dropped whole into an initiative. |
| **Text** | A markdown note (`.md`) edited in a live preview (styled while typing, `[[` autocomplete picked with Tab or Enter), opened in edit mode by default and rendered (not editable) in view mode or when read-only, with `[[links]]` found by file name (also to headings and, in Random Tables files, tables with `#`, followed when renamed) and links from the campaign folder, and `![[embeds]]` showing a text section, any data file in view mode or a rollable table as a small scrollable tile that enlarges to a popup. Not a JSON data file. |
| **Card Index** | One list of cards of any kind (random tables, spells, features, items, stat sheets, and previews of any other file dragged in) with drag and drop between card indexes, tables, spell lists and stat sheets, library pickers, and links `[[Index#Card]]` / embeds `![[Index#Card]]`. |
| **Item** | One item as its own file (name, description, optional picture, pack contents of a custom pack, shown behind a pack toggle) that item cards and stat sheet items can link to and follow, see [[Item Format]]. Dragged from the sidebar into a card index or a stat sheet's Equipment. |
| **Spell List** | A list of spells with one card per spell, like random tables; existing files keep working but the toolbar and menus no longer create new ones (use a card index). Spells can be linked to stat sheets and to the global or campaign library. |
| **Random Tables** | Several roll tables, each rolled on with one die that has as many sides as the table has rows. |

## 2. Window Structure

```
┌──┬──────────────┬──────────────────────────────────────┐
│T │ Sidebar      │ Canvas                               │
│o │ [+dir][+file]│ ┌─────────────┬────────────────────┐ │
│o │ ▸ characters │ │ Tile: tabs  │ Tile: tabs         │ │
│l │ ▾ encounters │ │             │                    │ │
│b │   goblins    │ │             │                    │ │
│a │              │ └─────────────┴────────────────────┘ │
│r │              │                                      │
└──┴──────────────┴──────────────────────────────────────┘
```

- **Toolbar** (far left): button to expand/collapse the sidebar, the dice roller and the library, below them a settings button.
- **Sidebar**: by default shows the campaign's file tree (without file extensions) with expandable directories. Buttons at the top add a folder or file to the current folder. Several files and folders can be selected with Ctrl/Cmd+click, Shift+click or Shift+arrows (Ctrl/Cmd+A selects all shown rows) and then moved, dragged into views or deleted together. A middle click opens a file in a new background tab.
- **Canvas** (right of the sidebar): like VS Code or Obsidian, users can split the canvas into several **tiles**; each tile holds **tabs**. Tabs are closeable (× button or middle click) and have both top corners rounded. Each data file type has a default tab view.
- **Command palette**: Ctrl+P (Cmd+P) opens quick open: fuzzy search over files and commands, with prefix modes (`>` commands, `@` files, `#` library and sources (SRD, Steel Compendium), `/` dice and common rolls). It shows recent files and *Reopen closed tab* while empty, and offers creating files, workspace and tab commands, initiative turn and roll commands, export, duplicate and switching campaigns. Backed by a command registry that imported extensions can add commands to. The first command prints the focused stat sheet, so it can be saved as a PDF from the browser's print dialog.
- **Phone layout** (small screens): no toolbar or sidebar column; one tab fills the screen. Floating buttons hover at the bottom: the library on the left, a big, colourful dice button in the centre, and a files button on the right that opens the sidebar as a popup, which also holds the settings. There is no tab bar; a floating ⋯ button in the top-right corner holds the tile menu, including the switch between edit and view mode. An open initiative adds previous and next turn buttons to the left and right of the bottom buttons; a stat sheet or party adds a "zzz" button on the right that opens a small menu upwards with the short and long rest.

### 2.1 Stat Sheet View

- **Top bar**: optional character portrait (falls back to the character's initial letter; portraits are not shown in the file tree by default; clicking it enlarges it, the initial too, and every portrait in the app behaves the same; removing it deletes the image file). Ability scores to its right.
- **Body**: saving throws, skills, proficiencies, equipment and currency, features, attacks and spellcasting, arranged roughly like the official D&D character sheet. Characters also track death saves and inspiration. Spell slots can be any set of levels, and custom resources such as ki points are tracked with pips like spell slots (recharging per turn, on a short or a long rest); *Short rest* and *Long rest* buttons restore them, and a long rest also spell slots and hit points; spell slots of a level can be set to come back on a short rest instead. Markdown can link into the library with `[[library:Name]]` (or `[[library:spell/Name]]`), and a linked feature, item or spell name opens its library entry in the library's edit popup. `![[library:table/Name]]` embeds a library entry (a table as a rollable card) in any markdown, also inside library entries. Features and spells can be saved to a per-campaign or global **library** and re-used on other sheets; using a global entry copies it into the campaign library. Whole stat sheets can be saved to the library as templates too, to create new stat sheet files from them or add them to an initiative. A toolbar button opens an editor for the libraries. The library can search the D&D 5e SRD (2014 and 2024 rules, via the D&D 5e API) for feats, class features, eldritch invocations, backgrounds and spells and import them, and its stat sheet library can save SRD creatures as templates, with CC BY 4.0 attribution. A source filter, the same in every search, picks all sources, official content only, one SRD edition, A5e or other third-party books; A5e and third-party feats, backgrounds, spells, creatures, equipment and magic items come from Open5e. The Equipment card can add SRD equipment and magic items the same way, new creature stat sheets can be created from SRD creatures, and equipment packs can be unpacked into their contents. Items can be added, removed and unpacked in view mode, since that happens during play. Items can be **linked** like spells to the global or campaign item library or to an item card of a card index (updating from the source or keeping an own copy); the quantity is always the sheet's own, and dragging items between cards and sheets links them, and entries dragged out of the library tab stay linked to their library entry (a setting turns that off). Proficiencies and languages (one list) are added with a small round plus after the chips, which turns into a text chip. Saving throws and skills without proficiency can be hidden per sheet, with a default in the settings. The proficiency bonus is optional (derived from level or CR); creatures only show it when it is set. Hit dice and XP are shown for characters only. Features and spells start collapsed and expand one at a time (in edit mode the details of each feature and spell fold out on their own; an expanded one gets a small frame); spells carry their casting details (school, casting time, range, components, duration, concentration), and pressing a concentration spell's *Concentrate* button concentrates on it. New rows start with an empty, focused name.
- **Rolling**: every element that shows a roll value or roll bonus is clickable and opens a **dice popup** titled with what was pressed (e.g. *Dexterity check*), with the character and the roll in words (*Advantage + 5*, *4d6 keep highest 3*) beside each other below, showing pictograms of the dice, the rolled values, and the sum plus modifier. When the popup opens, the numbers shuffle for about half a second before stopping on the result; an option in the settings keeps them rolling until Enter or Stop is pressed. The popup also handles mixed dice; its advanced options hold a field for typed dice notation, dice of any size (drawn as a circle) and "sum of the k highest/lowest dice". Typed notation can use `x` for the bonus of the previous roll (e.g. `2d20kh1 + x`), so switching to advantage or disadvantage keeps the modifiers. A list of **common rolls** floating to the left of the centred popup (by default advantage and disadvantage, both keeping the previous bonus) can be extended and is saved per campaign; each entry either becomes the popup's title or, with *Keep previous name*, adds its name to the caption of the roll before ("Aria · Stealth · Advantage"). A natural 20 gets a special effect, and an optional roll history survives reloads.
- **Top-right controls**: a tile-controls dropdown menu and a toggle between two modes:
  - **Edit mode**: ability scores and numeric bonuses can be changed with up/down arrows or typed in. All text is editable.
  - **View mode**: only live play values remain editable (HP, XP, status effects (added with a small flask button), concentration, used spell slots, death saves, inspiration, coins, item quantities). Descriptions, initiative, ability scores etc. are locked.

### 2.2 Initiative View

Lists all participants in turn order and lets the user track current HP, status effects, concentration and initiative values. The layout mirrors the Stat Sheet view:

- **Encounter bar** (top): encounter name, the current **round**, *Previous* / *Next turn* buttons, *Roll initiative* for everyone without a value, and *Sort*.
- **Turn order**: one card per participant, the active one highlighted. Each card shows the initiative value (with a clickable roll bonus that opens the dice popup and enters the result), the portrait (enlarges on click) or initial letter, the name (opens the linked stat sheet), AC, hit points with a damage/heal field, and below that concentration and a button bar shared with the party view (status effect flask, spell and feature lists, remove, and an arrow that unfolds the resources and action economy) with the status effects under it. Participants at 0 HP are marked *Down*. Status effects can have a duration in rounds, stored with the effects (on the stat sheet for synced characters, so sheets and parties show the same count); every new round counts it down, going back counts it up again, and an effect at 0 is marked expired until removed. Removing a participant's initiative value (emptying the field) lists them below a small separator under everyone with initiative; they never get a turn, e.g. for objects or people outside the combat.
- **Participants** come from Stat Sheets or are added ad hoc by name or from an SRD creature (as ad-hoc copies with its HP, AC and Dex, or saved as a stat sheet and linked). Characters stay **synced** with their stat sheet (HP, status effects, concentration are read from and written to the sheet); creatures use their sheet as a template, so several numbered copies (Goblin 1, Goblin 2) each track their own HP.
- **Concentration saves**: when a concentrating participant takes damage, a flashy hint on the participant asks for the Constitution save (DC 10 or half the damage), rolled in the dice popup; a failed save offers to end concentration. A setting makes the dice popup open and roll right away instead, or turns the check off.
- **Top-right controls**: the same tile menu and Edit/View toggle as stat sheets. *Edit mode* changes the line-up (add, remove, reorder, rename, max HP); *view mode* keeps only the live play values editable (turn, round, initiative, HP, conditions).
- **Keyboard**: *N* and *P* go to the next and previous turn in the focused initiative tab; *Shift+S* and *Shift+L* take a short or long rest in a focused stat sheet or party tab.

### 2.3 Party View

Lists the members of a party as cards like in the initiative: portrait, AC, editable HP with a health bar, status effects, the spell slots (only for members with spells), and a small concentration line while concentrating, plus custom resources as pips. A button bar shared with the initiative holds the status effect flask, the spell and feature lists (unfolding inside the card), remove and an arrow that unfolds the resources and action economy. Members are synced with a stat sheet, copies from a sheet or ad hoc. *Short rest* and *Long rest* rest every member at once. Stat sheets and whole parties dragged from the sidebar join the party, and a plus button (as in the initiative) adds members from a stat sheet or ad hoc in view and edit mode; single member cards can be dragged into other parties or initiatives and reordered, removed, linked and unlinked. A party dragged onto an initiative adds all its members.

### 2.4 Random Tables View

Shows the roll tables of a tables file as cards like the sheet cards in the initiative and party views; a toolbar button creates a new tables file. A table is rolled with **1d*n***, *n* being its number of rows: the die button opens the dice popup, and the card shows the roll and highlights the resulting row. Each table has a small pencil that switches only that table to edit mode. Rows are added at the bottom with a plus button that appears when hovering below the last row, or between rows by right-clicking a row and choosing *Add row before* or *Add row after*. New tables are added at the bottom with a plus button, and tables are reordered by dragging, removed with a trash button in their head, and moved into another tables file by dragging them there. Rows are markdown (bold, italic, links; a click opens a one-line live-preview editor), and a row whose whole text is one link to a file, a card of a card index or a table stands for it: it shows the file type's icon (a table icon that rolls the table), a click opens or focuses the target, and dragging it out drags the linked element, while dragging any row reorders; dropping files, cards or tables on the rows creates such entries. Tables can be saved to the per-campaign or global **library** (bookmark button on a table) and added from it to other tables files, also in other campaigns; the library editor edits them as the same table card in edit mode (name, die, rows). Importing tables from APIs is not part of it yet.

## 3. Visual Style

- Inspired by Hytale's website.
- Magical, mana-inspired, but still **flat** buttons. Gradients stay subtle.
- **Dark mode**: slate-coloured.
- **Light mode**: same feel as dark mode (cool slate, just lighter).
- **Icons**: similar in style to Obsidian's (flat, one colour, bold strokes) but not the same icons; the project keeps its own SVG set.
- **Font**: freely licensed and fitting the theme. Text should not be intrusive unless a high-contrast preference is active.
- Respect the user's **motion** and **contrast** preferences.

## 4. Documentation

- `docs/` holds structured Markdown documentation of all components and how they interact.
- The docs are read in **Obsidian**: link files and headings with wikilinks where it makes sense.
- **Always update the docs** whenever a change is made or detected.

## 5. Later Plans

- Custom ability scores per campaign or even per creature (e.g. *Sanity*, *Might*) to support other game systems.
