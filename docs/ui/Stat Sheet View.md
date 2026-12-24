---
tags: [ui]
---
# Stat Sheet View

Back to [[index]] · Shows a [[Stat Sheet Format|Stat Sheet]] · Code: `src/features/stat-sheet/` · Styles: `src/styles/stat-sheet.css`

The default tab view for valid stat sheet files. The [[Documents#Document panel|document panel]] shows it instead of the JSON source; every change is written to the file through the usual autosave ([[Documents]]).

```text
┌──────────────────────────────────────────────────────────────┐
│ [A]  Aria Windrunner         STR  DEX  CON  INT  WIS  CHA     │  top bar
│      Half-Elf · Ranger 3     +1   +3   +2   +0   +2   +0      │
│                              12   17   14   10   15   11      │
├──────────────────────────────────────────────────────────────┤
│ AC │ Initiative │ Speed │ Prof. │ Hit Points │ Hit Dice │ XP │  vitals
│ Concentration [          ]   Status effects [Poisoned ×] [⚗] │
│ Death saves ○○○ ○○○          Inspiration ☆                   │
├───────────────────┬───────────────────┬──────────────────────┤
│ Saving Throws     │ Attacks           │ Proficiencies        │  body
│ Skills            │ Spellcasting      │ Equipment            │
│                   │                   │ Features & Traits    │
├───────────────────┴───────────────────┴──────────────────────┤
│ Notes (full width, below a thin rule)                        │
└──────────────────────────────────────────────────────────────┘
```

## Layout

What the sheet shows comes from the campaign's [[Game Systems|game system]]: its layout picks and orders sections for the identity line, header, vitals, conditions and columns ([[Game Systems#Sheet layout]]). The description below is the D&D 5e layout; [[Draw Steel]] shows characteristics, stamina, recoveries, skills by group and power-roll abilities instead.

- **Top bar**: portrait (or the name's initial letter), name and a subtitle (race · classes, or CR for creatures), then the six ability scores: modifier large, score small.
- **Vitals**: Armor Class, Initiative, Speed, Proficiency bonus, Hit Points (current / max, temp), Hit Dice, XP, Passive Perception. The Proficiency tile is shown for characters; creatures only show it in edit mode (see [[#Proficiency bonus]]). Hit Dice and XP are shown for characters only, in both modes: a creature's challenge rating stands for both. Values already in a creature's file are kept, just not shown. The Hit Points tile has a **bar** under the numbers showing how much of the maximum is left (danger colour at 0 or below). Fields and bar are the same components as on initiative and party cards (`hitPoints.tsx`: `HitPointsFields`, `HitPointsBar`; see [[Initiative View]]).
- **Conditions**: concentration (text with an *End* button), status effects (chips, each with its rounds left, see [[Status Effect Durations]]), and for characters death saves and inspiration (see [[#Death saves and inspiration]]).
- **Body**: three columns that wrap on narrow tiles (CSS grid, `auto-fit`): saving throws and skills; attacks and spellcasting; proficiencies, equipment and features. The **Notes** card sits below the columns ([[#Notes]]). Equipment is shown for characters, and for creatures once they have items or coins. On tiles narrower than 640 px the abilities wrap into two rows (container query).
- In edit mode each attack is a row that always stays on one line: chevron, name, to hit (label and number never wrap), damage and the remove button (the name field shrinks first). The chevron (*Show details of …*) folds out the damage type and notes; new attacks start folded out. Folding is per tab and not saved (`useFoldedRows()`, like features and spells).
- **Proficiencies & Languages** (`TagList` in `fields.tsx`, `tagDrag.ts`): the chips can be **dragged** (campaign writable): dropped on another chip they move before / after it (a line shows the spot), dropped on the empty part of the list they go to the end. Dragged onto the same list of **another sheet** (another tab or tile) the chip is **copied** there, unless it is in the list already; the source keeps it. The chip carries its own drag type (`application/x-dungeon-manager-tag`, JSON `{ file, label, item }`), so it only lands in a list of the same name.
- Proficiency markers: an empty ring (none), a filled dot (proficient), a dot with an outer ring (expertise), with a dashed outline when the skill has a manual value (see [[#Manual proficiency values]]).

## Modes

The **Edit/View toggle** sits in the tile's top-right corner next to the tile menu ([[Canvas and Tiles#Tile menu]]). New tabs start in the mode chosen in [[Settings]] (*Sheets and initiative open in*, default *View mode*), except a stat sheet that was just created from the sidebar: it always opens in edit mode (`openFile(path, { mode: 'edit' })` in `workspaceStore.ts`). The mode is per tab (`sheetUi.ts`, keyed by the dockview panel id) and not saved.

| | Edit mode | View mode |
| --- | --- | --- |
| Ability scores, AC, speed, proficiency, initiative bonus, max HP | Up/down arrows or typed number | Locked |
| Text (race, classes, features, attacks, spells, proficiencies) | Editable, add/remove rows | Locked |
| Saving throw and skill proficiency | Click the marker to cycle, manual skill values | Locked |
| Current and temporary HP, XP | Editable | **Editable** |
| Notes | Editable | **Editable** |
| Status effects, concentration | Editable | **Editable** |
| Death saves, inspiration, coins, item quantities | Editable | **Editable** |
| Item names and notes, add/remove items | Editable | Locked |
| Used spell slots and resources | Click the pips | **Click the pips** |
| Slot levels, resource names, maximums and recharge | Editable | Locked |

The **name** is edited by clicking it, in view and edit mode alike ([[Documents#Document titles]]). The **bookmark** button next to the name saves the whole sheet to the campaign or global [[Library]] as a template (view and edit mode, see [[Library#Stat sheets]]). In edit mode, features and spells can be saved to and added from the [[Library]] (*Save to library* in the "..." menu of each feature or spell, *Add from library* below the features, *Add spell from library* below the spells). The library dialog can also search the SRD ([[SRD Import]]).

Spell slots, resources, death saves, inspiration, coins and item quantities are live play values like HP, so they stay usable in view mode. In a read-only campaign ([[Campaign Vault#Browsers without folder access]]) nothing is editable and the toggle is hidden.

With Settings → *Show JSON data options* on ([[Settings]]), the tile menu also offers **Show JSON source** / **Show sheet** to switch a tab to the raw file. Files with schema problems always open as source, with the problems listed, until they are fixed.

## Proficiency bonus

`proficiencyBonus` is optional. Without it the sheet uses the bonus derived from the character level or the creature's challenge rating ([[Stat Sheet Format#Derived values]]) for saves, skills and spells. In edit mode the field is empty with an *Auto +2* hint while unset; typing a value stores it, and the *Auto* button clears it again. In view mode creatures never show the tile; it stays in edit mode because saves, skills and spells still use it. Characters always show it.

## Un-set proficiencies

Saving throws and skills without proficiency can be hidden in view mode, which keeps creature sheets short. Edit mode always lists all of them (so they can be set) and offers *Un-set proficiencies in view mode* above the saving throws: **Show**, **Hide**, or **Default from Settings** (stored as `showUnsetProficiencies`, absent for the default). The default comes from [[Settings]], separately for characters (shown) and creatures (hidden). When everything is hidden, the card says "None proficient".

## Manual proficiency values

Each skill row in edit mode (characters and creatures alike) has a small number field after the name: a value there replaces what the proficiency bonus adds for that skill only (e.g. +1 for half proficiency from Jack of All Trades, or a magic item bonus), so the skill shows ability modifier + that value. The field is empty while the skill uses the automatic value; the × button to the left of a set value clears it. Its space is kept free when there is no manual value, so setting or clearing one never shifts the row. Stored in `skillOverrides` ([[Stat Sheet Format#Fields]]). Saving throws work the same way (`savingThrowOverrides`): the number field replaces the proficiency bonus for that save, and a save with a manual value is listed even when un-set saves are hidden. The initiative's concentration save uses it too. The proficiency marker keeps working and gets a dashed outline while a manual value is set.

## Rests

**Short rest** and **Long rest** sit next to the bookmark in the header of a writable sheet (view and edit mode; `RestButtons.tsx`, rules in `rest.ts`). On phones they move into a **campfire** drop-up among the floating buttons at the bottom ([[Phone Layout#Tab buttons]]):

| | Short rest | Long rest |
| --- | --- | --- |
| Custom resources recharging per turn or on a short rest | Back | Back |
| Custom resources recharging on a long rest | | Back |
| Spell slots set to recharge on a short rest | Back | Back |
| Other spell slots | | Back |
| Hit points | | Current to the maximum, temporary hit points to 0 |
| Death saves | | Cleared |
| Spent hit dice | Can be spent ([[#Hit dice]]) | Half of the pool comes back (at least one die) |

Resources without a recharge are left alone. A line below the subtitle says what came back (*Short rest: Ki points back.*) and fades after a few seconds. With the sheet's tab focused, **Shift+S** and **Shift+L** take the rests ([[Documents#Keyboard shortcuts]]). A rest can be undone with Ctrl+Z, and leaves the tab in its mode. The [[Party View]] rests a whole party at once.

## Hit dice

A character's **Hit Dice** (`hitDice`, e.g. `3d10 + 2d8`) are a pool by die size, shown as one row per size, `x/y dz` (`HitDiceRows.tsx`): *x* dice left, *y* the maximum, *z* the die. In **view mode** *x* is a number field with arrows (live, like HP; stored as the dice spent in `hitDiceUsed`, see [[Stat Sheet Format]]), *y* plain text and *dz* a roll button for one hit die plus the Constitution modifier. In **edit mode** *x* and *y* have arrows (raising the maximum keeps the dice spent, so more are left), *z* is a number field (Enter or leaving it applies), each row has a remove button, and **Add hit dice** adds a row (the first of d6, d8, d10, d12, d4, d20 not in use). The rows write the `hitDice` text; a text that is not dice notation is edited as plain text instead. A **short rest** of a hurt character with dice left opens a popup (`HitDiceDialog.tsx`): one stepper per die size for how many to spend. Each die rolls its size, adds the Constitution modifier (at least 0 per die) and heals, up to the maximum; the line under the header lists the rolls (*Spent 2 hit dice (d8: 5, d8: 3), healed 9 HP.*). *Rest without spending* is the plain short rest. A **long rest** gives back half of the pool, the largest dice first, at least one (`hitDice.ts`). Hit dice of characters whose notation can't be read are not tracked. The [[Party View#Rests]] bundles this for all members.

### Short rest popup

**Pressing a hit die's roll button heals the character** by the roll (1dX + Constitution modifier; a reroll in the popup replaces the first result) **and uses one die up** (once per press; the setting *Rolling a hit die uses it up*, [[Settings]], turns that off). A row with no dice left is greyed out (dashed, dim) and still rolls, but heals nothing. At full hit points a roll is free too: it uses no die and heals nothing.

A short rest of a character with hit dice left and hit points missing opens **one popup, `ShortRestDialog`**, which takes a *list of characters*: a single stat sheet passes a list of one, a [[Party View|party]] passes every hurt synced member (an expandable sublist each, open when there is only one). Per character the header shows a **health bar** (current / max and the bar of the initiative cards, `role="meter"`) that moves with every roll. Below it, **one row per die size**: the size with *x of y used*, a blue **dice button** (`1d8+2`, as everywhere). The button opens the [[Dice Roller]] popup with the die plus the Constitution modifier; once it shows the result (`spendHitDie` in `hitDice.ts`) the die is spent: it heals the roll plus the Constitution modifier, marks the die used, and moves the health bar, and **is written to the sheet right away** (`onSpend`; a party writes the member's sheet), so closing the popup keeps the dice spent. *Rest* takes the rest of the short rest on top of that (*Rest without spending* when nothing was rolled); *Cancel* becomes *Close* once dice were rolled (`ShortRestDialog.tsx`, `spendHitDice` in `hitDice.ts`, `restMembers` takes the rolled `HitDiceSpent` per member).

## Death saves and inspiration

Death saves are three success and three failure pips (mana and danger coloured, filled when marked). Clicking a pip sets the count up to it; clicking the last marked pip removes it; *Reset* clears both rows. Three successes show **Stable**, three failures **Dead**. When current HP goes from 0 or less to above 0, the death saves are reset. Inspiration is a star button (`aria-pressed`), filled when inspired so the state does not rely on colour.

## Attacks from items

An attack's *To hit* can be left **empty** (clear the field): the attack then has no to-hit button, in sheets and in the initiative / party attack lists; `0` shows a `+0` roll. New attacks start empty. *Add attack/healing* (button below the attacks) or *New player action* (right-click menu) adds a row; the heal toggle on the row makes it a healing action. The edit row's damage field keeps at least 8em and wraps onto its own line when the row is narrow.

In view mode all attack rows share their columns (name, to hit, damage and type) through a CSS subgrid on the `.attacks` list, so the numbers line up from row to row; the attack list of the initiative and party cards ([[Initiative View#Button bar]]) uses the same rule.

An item with a *Damage* field ([[Item Fields]]) has **Add attack roll** in its menu (sheets that can be edited). It adds an attack named like the item: damage = the item's dice plus the ability modifier, type from the text (*1d8 slashing*), to hit = ability modifier, plus the proficiency bonus when the sheet's **proficiencies** cover the item. The ability is Dexterity for ranged weapons (a range like `80/320` or a *ranged* tag), the better of Strength and Dexterity with the *Finesse* property (the *finesse* tag an SRD import adds, or the word in the notes), else Strength. A proficiency covers the item when the name or a tag matches it by words: the tag *martial* matches *Martial Weapons*, the name *Longsword* matches *Longswords*; generic words like *weapon* alone never match, but a sheet with the *Martial Weapons* proficiency is always assumed proficient with every weapon added as an attack (`hasMartialWeapons` in `itemAttack.ts`). In [[Settings]] a popup can ask whether the character is proficient (by default when the guess is "not proficient"; or never, or always), the popup names the matching proficiency it found (*Matching proficiency found: “Martial Weapons”*, `matchingProficiency`) or says none was found, and preselects (focus and main button style) the matching answer. *Cancel* adds no attack. A spell with a *Damage* text (and a sheet with spellcasting) has **Player action from spell** in its right-click menu too, a submenu with *Attack roll* and *Healing action* (the same without to-hit and damage type) (**Attacks from spells**): the attack is named like the spell, to hit = the spell attack bonus (proficiency bonus + spellcasting ability modifier), damage dice and type from the spell's damage text, with no ability modifier added (`spellAttack` in `itemAttack.ts`). An item can also be **dragged onto the Attacks card** (or onto an attack row, to insert it before that row), from this or another sheet, an item card, the library or the SRD search: it becomes the same attack, and an item without damage is ignored.

## Adding rows

*Add item*, *Add feature*, *Add attack* and *Add spell* in edit mode (and *New feature*, *New spell*, *New player action* in the right-click menus of view mode) add a row with an **empty name** (the field shows a grey *Item name*, *Feature name*, … placeholder) and put the cursor in it, so the name can be typed right away. A new attack has no damage yet; an empty damage field is not marked red. Focusing works through `useFocusNew()` (`useFocusNew.ts`): the add button requests the new row's key, and the row's name input focuses itself when it mounts.

## Editing a single row

In view mode, right-clicking an attack, feature or spell offers **Edit attack / feature / spell** and **Add attack / feature / spell** above *Move up*, *Move down* and *Remove*. *Edit* turns just that row into its edit form (the same as in edit mode, details folded out) with a check button *Done editing …* at the end of its head; *Done* or Escape ends it. *Add* appends an empty entry (a spell starts at level 1) and opens it for editing with the cursor in its name. Right-clicking the empty space of the *Attacks*, *Features & Traits* or *Spellcasting* card offers *Add …* alone. Moving or removing a row ends the single-row editing. Code: `useRowEdit.ts`; the card's `onAdd` and `openMoveMenu()` in `StatSheetView.tsx`; `DoneButton` in `fields.tsx`.

## Features

In view mode each feature is a collapsed row with a chevron, its name and source. Clicking it expands the description; **only one feature is expanded at a time**, so opening another collapses the first, and clicking the open one collapses it. The open feature is per tab and not saved. In edit mode each feature is a row with a chevron, name, source and the **"..." menu button** that always stay on one line (the source field is narrow and shrinks, the name takes the rest; see [[#Reordering features and spells]]); the chevron (*Show details of …*) folds out the description. Several features can be folded out at once; new features start folded out. An expanded feature or spell (view and edit mode) gets a small frame on a raised background, so it stands apart from the folded rows around it. Features and spells share this folding (`useFoldedRows()` in `foldRows.ts`, the chevron button `FoldToggle.tsx`).

## Spells

### Dragging cards

Features and equipment items are cards of a [[Card Index View|card index]] too. **Drop** a feature card on the *Features & Traits* card and a **copy** is added at the end; an item card dropped on *Equipment* adds an item **linked** to the card (quantity 1, see [[Item Links]]); the card stays in the index. The other way round, drag a feature by its name (view mode) or its `...` button (edit mode) into a card index to copy it there; an item dragged by its name (view mode) is copied there and the sheet's item then links to the new card. A sheet ignores its own drags (those reorder, see below). Spells are linked, see [[Spell Links]].

### Reordering features and spells

In edit mode each feature and spell row ends in one **"..." menu button** (`RowMenu.tsx`) instead of separate bookmark, move and delete buttons. Its menu has *Save to campaign library* / *Save to global library* ([[Library]]), *Move up*, *Move down* and *Remove feature* / *Remove spell*. The button is also the **drag handle**: drag it onto another row of the same list to move the row there (a line shows where it lands; `useRowReorder.ts`). Folded-out state travels with the rows (`moveRows` in `foldRows.ts`). Spells keep their level grouping in view mode, ordered as listed.

**In view mode** the spells of a level can be reordered too: drag a spell onto another spell **of the same level**, or right-click it and pick *Move up* / *Move down* (past the neighbouring spell of that level; the entries are greyed at the ends). The right-click menu of a view-mode spell, feature, proficiency / language chip and inventory item also has *Remove spell* / *Remove feature* / *Remove <name>* / *Remove*. An inventory item's right-click menu is exactly its "..." menu (`itemMenuEntries` in `StatSheetView.tsx`: unpack, edit, links, save to library, move, remove). A spell dragged from a [[Spell List View|spell list]] can be dropped on the spells in view mode as well, and a sheet spell dragged onto a spell list links to it ([[Spell Links]]). The drop line is absolutely positioned, so every draggable row (`.feature`, `.spell`) must be `position: relative`; a view-mode row without it drew the line at the wrong place.

In view mode spells are grouped by level and collapsed like features: **only one spell is open at a time**, across all levels, so opening another closes the first. An expanded spell list its **casting details**: school, casting time, range, components and duration (*Concentration, Up to 1 minute* for concentration spells), then the description. In edit mode each spell is a row with a chevron, name, level and the **"..." menu button** that always stays on one line (the name field shrinks first); the chevron (*Show details of …*) folds out the **damage roll** field, a field for each detail, a *Concentration* checkbox and the description. Several spells can be folded out at once; new spells start folded out, spells added from the library folded in. Which spells are open is per tab and not saved. SRD spells bring all of them ([[SRD Import#Saving results]]).

A concentration spell shows a small **Concentrate** button next to it (right of its roll, when it has one): a mana-ringed dot and the word. Pressing it **concentrates on the spell** (sets the sheet's concentration to the spell's name, replacing the spell concentrated on so far); while the sheet concentrates on that spell the dot is filled and the button reads *Concentrating*, and pressing it again ends concentration. Read-only sheets show the same dot with *Concentration*. The concentration field in the conditions row shows the same value, and an [[Initiative View]] participant linked to the sheet follows it.

## Spell slots and resources

Spell slots are one row per spell level: the level, one pip per slot (filled = used; click to use, click the last used pip to restore) and in edit mode the number of slots and when they come back (*Long rest*, the default, or *Short rest*, e.g. for pact magic; view mode marks short-rest levels with *· Short rest*). In edit mode the level and its controls (number of slots, recharge, remove) stay on one line; the pips share the row when they fit and otherwise move to a row of their own below the controls, instead of pushing the other widgets around. A thin rule separates the slot levels in edit mode, the spell list from the slots in both modes, and the spell levels from each other in view mode. In edit mode the level is a drop-down offering the levels no other row has yet, so a character can have, say, only level 4 slots (*Add slot level* adds the lowest free level). Available pips use the frame of the mana buttons (brighter border, subtle two-hue fill). Pips take the free width of their row and wrap into more rows when they don't fit.

The **Resources** card (below Spellcasting, shown in edit mode or when the sheet has resources) tracks custom limited resources such as ki points, rages or channel divinity the same way: name, pips with a "left / max" count, and when they recharge (per turn, short rest, long rest or not automatically; per-turn resources refill when the creature's turn starts in an [[Initiative View#Resource panel]]). Edit mode sets the name, maximum (0–30) and recharge, and adds or removes resources; using and restoring pips works in view mode. Stored in `resources` ([[Stat Sheet Format#Resources]]).

## Equipment

Every item is a **one-line row** with a chevron in front of the name (rows without anything to show keep the space, so all names are inset the same). In **view mode** the chevron opens the item's details: its stat fields and tags as pills ([[Item Fields#On a stat sheet]]), the pack contents and the notes as formatted markdown; one item is open at a time. In **edit mode** each row folds on its own: the chevron unfolds the pills and the notes editor; new items start unfolded. The library dialog edits item notes as markdown too. The Equipment card lists the coins (CP, SP, EP, GP, PP) as number fields and the items with name, quantity and notes. Gaining, using up and unpacking items happens during play, so on a writable sheet coins, quantities, **adding, removing and unpacking items** stay available in view mode (the quantity is a bare number field, with no × in front of it): each item has a `more` (⋯) button whose menu offers *Edit* (view mode only: renames that one item in place, in the same one-line editor; Enter or leaving the field saves, Escape or an empty name keeps the old one), *Unpack* (packs only) and *Remove*, and below the list an *Add item…* field (a one-line markdown editor like the item names, so `**bold**`, `*italic*` and links can be typed right away; press Enter or `+`, leaving the field does not add; quantity 1) and *Add from library*. Item names may contain inline markdown (bold, italic, links; [[Markdown Fields#Inline fields]]): edit mode is a one-line live editor that hides the symbols away from the cursor, view mode shows the formatted name. The same goes for attack, feature, spell and resource names and the notes of items and attacks. Renaming items and editing notes need edit mode, which has *Add item* and *Add from library*. Removing an item can be undone ([[Documents#Undo and redo]]).

**Add from library** opens the library popup on items (campaign library first); a saved item is added linked to its library entry ([[Library Links]]), quantity 1. Its *Search the SRD* switch searches the D&D 5e SRD's equipment and magic items and adds the chosen one (unlinked) with its quantity (e.g. 20 arrows) and short notes such as *1d8 slashing · Versatile (1d10)* or *AC 14 + Dex (max 2)* ([[SRD Import#Equipment]]).

**Unpacking packs.** Packs offer **Unpack** (`unpack` icon) in their ⋯ menu, in view and edit mode. It replaces the pack with the items it holds, where the pack was in the list (no extra pouch: the packs already contain a backpack). Items the sheet already has (same name, ignoring case) get the quantity added instead of a second row, so unpacking next to 2 torches gives 12. Of a pack with a quantity above 1 one is unpacked and the rest stay. A pack counts as such when it has `contents` (packs added from the SRD) or its name ends in "pack" (e.g. a hand-typed *Explorer's pack*); the latter is looked up by name in the SRD (the remembered rules edition; with *All*, 2024 first), and the card says so when no SRD pack has that name or the API cannot be reached. Code: `src/features/stat-sheet/equipment.ts`.

## Rolling

Every roll value is a button (mana-coloured, underlined in high contrast) that opens the [[Dice Roller]] with that roll and a caption such as "Aria Windrunner · Stealth":

| Value | Roll |
| --- | --- |
| Ability modifier | `1d20 + modifier` (ability check) |
| Saving throw, skill, initiative | `1d20 + bonus` |
| Attack to-hit, spell attack | `1d20 + bonus` |
| Attack damage, spell damage, hit dice | the notation from the file (e.g. `1d8+3`) |

Advantage and disadvantage are chosen in the popup ([[Dice Roller#Common rolls]], or [[Dice Roller#Advanced: typed rolls, keep highest or lowest]]). Notation that cannot be read is shown as plain text, and edit mode marks such fields in red.

### Attacks

In view mode (writable campaign) an attack row can be **dragged** onto another attack of the same sheet to move it there (a line shows where it lands; Ctrl / Cmd duplicates it next to the row instead), and **right-clicked** for *Move up*, *Move down* and *Remove attack* (`openMoveMenu`, `attackDrag` in `StatSheetView.tsx`). Dragged onto the *Attacks* card of **another sheet** (another tab or tile; onto a row it lands before that row, otherwise at the end) the attack **moves** there: the target inserts it and the source removes it when the drag ends with the *move* effect. Holding Ctrl / Cmd copies instead, and the source keeps it. The drag carries `application/x-dungeon-manager-attack` (JSON `{ file, index, attack }`, `attackDrag.ts`; the source only removes the attack if another sheet took it and it is unchanged). Edit mode keeps the plain inline editor and has no drag or menu.

## Dragging the name

The sheet's **name** at the top can be dragged (view and edit mode; a click without dragging edits it): it carries the sheet file like a drag from the sidebar, so it drops onto an [[Initiative View]] or [[Party View]], their tabs or their files in the sidebar ([[Window Layout#Sidebar]]), and adds the sheet there. The [[Party View#Into an initiative|party name]] works the same way.

## Portrait

The portrait of an [[Item View|item file]] (its *picture*, `picture` field) is the same element too (`PortraitField.tsx`, which holds the choose / replace / remove logic of this section). Every portrait in the app, here, in the [[Initiative View]] and in the [[Party View]], is the same element (`PortraitButton.tsx`): a button showing the image, or the name's initial when there is none (an item's picture shows a `chest` icon instead). In view mode clicking it opens the portrait enlarged over the dimmed app: just the image, with no dialog frame around it, and a × button in its top right corner (closes with `Esc`, the × button or a click outside; `PortraitLightbox.tsx`, rendered straight into `<body>` so the styles of the place the portrait sits in, like the phone [[Stat Sheet View#Portrait banner|portrait banner]], never reach it); without an image the initial is shown large. In edit mode the portrait is a button: it opens a file picker for an image (PNG, JPEG, WebP, GIF, AVIF or SVG, at most 5 MB). The image is copied into the campaign folder as `portraits/<sheet name>.<ext>` (a number is added if that name is taken) and its path is stored in `portrait`. The **×** in the portrait's top-right corner (edit mode) asks for confirmation, clears the reference and deletes the image file; choosing a new image deletes the replaced one. Only images inside `portraits/` are deleted, and only when no other JSON file in the campaign references the same image (as `portrait` or `picture`) (`deleteUnusedPortrait()` in `portrait.ts`). Image files, and folders that only contain images, are hidden in the sidebar unless *Show images in the file tree* is on in [[Settings]] (see [[Window Layout#Sidebar]]). If the image cannot be read, the initial letter is shown.

### Portrait banner

In the [[Phone Layout]] (narrower than 700 px, i.e. a phone held upright) a sheet in **view and edit mode** shows the portrait as a banner (with or without an image: without one, the big initial on the portrait background fills the banner the same way), like the header of a store page: a square filling the whole width at the top, but never taller than 40 % of the screen height (`min(100vw, 40dvh)`; the image is then cropped around its centre), ending in a clear 2 px edge, with the name and identity line below it. Scrolling down, the page **sweeps up over the portrait**: the edge moves up while the image stays where it is, and the image fills only the part still visible, centred in it (`object-fit: cover`). `usePortraitBanner()` in `portraitBanner.ts` sets `--banner-covered` (how much of the square has scrolled out of view) on scroll; `phone.css` pins the image below that. In view mode tapping the image enlarges it. In **edit mode** the banner looks the same, so switching modes does not jump: it is dimmed a little with the image icon in the middle of its visible part, and tapping it chooses a new image; when there is an image, a round **×** in its bottom-right corner removes it (the top-right corner belongs to the floating tile menu). On the desktop the normal header stays. Initiative and party cards keep their small portraits.

## Controls

`fields.tsx` holds the small controls used by the view:

| Component | Purpose |
| --- | --- |
| `NumberField` | Number with up/down arrow buttons; typing and the ↑/↓ keys (Shift: ±5) work too. Plain text when locked. `blank` shows an empty field ("—" when locked), e.g. for initiative not rolled yet. |
| `TextField`, `TextArea` | Inputs in edit mode, plain text otherwise. |
| `Rollable`, `RollableNotation` | Buttons that open the [[Dice Roller]]. `onRolled` (with a `target` note) receives the total, used by the [[Initiative View#Rolling initiative]]. |
| `TagList` | Chips with × and an input that adds on Enter (status effects, proficiencies). With `inlineAdd` (the Proficiencies & Languages card, in view and edit mode) the input is replaced by a small round dashed plus after the last chip that turns into a chip-styled text input: Enter adds (and the plus returns), Escape cancels, blur adds what was typed. The focus frame follows the pill shape of the chip (`:focus-within`), not the bare input. `renderExtra` and `itemClassName` add the rounds field of [[Status Effect Durations]] (`EffectRoundsField`) to each status effect chip. With `collapsed` the input hides behind a small icon button that expands it, focused, when pressed and folds back on blur or Escape; status effects use it with the `flask` icon on the stat sheet, in the initiative and in the party. |
| `DeathSavesTrack` | The death save pips ([[#Death saves and inspiration]]); also used for downed characters in the [[Initiative View#Death saves]]. |

## Code

| File | Contents |
| --- | --- |
| `StatSheetView.tsx` | The view and its sections |
| `fields.tsx` | Controls, see above |
| `useFocusNew.ts` | Focuses the name of a row that was just added ([[#Adding rows]]) |
| `abilities.ts` | Ability names, `SKILLS`, derived bonuses including the proficiency fallback and manual skill values (see [[Stat Sheet Format#Derived values]]), death-save reset on healing |
| `sheetUi.ts` | Per-tab mode and source toggle |
| `portrait.ts` | Saving and deleting portraits, `usePortraitUrl()` |
| `rest.ts`, `RestButtons.tsx`, `useTimedNote.ts` | [[#Rests]]: what comes back, the buttons, the fading note |

## Related
- [[Stat Sheet Format]]
- [[Dice Roller]]
- [[Canvas and Tiles]]
- [[Documents]]
- [[Library]]
- [[SRD Import]]

## Notes

The **Notes** card is by default the very last element of the sheet, in view and edit mode and at every width (the *Show notes on sheets, encounters and parties* setting in [[Settings]] hides it for all three file types; the `notes` text stays in the file; initiative files and parties have the same panel, `NotesPanel` in `MarkdownNotes.tsx`): below the columns, stretched across their full width and set apart by a thin rule (`.sheet__notes` in `stat-sheet.css`), not inside the last column. It holds markdown. It is always the live-preview editor of the [[Text View]], in view and edit mode alike (symbols hidden away from the cursor, lists, callouts, `[[Name]]` links with autocomplete of the campaign's files; `MarkdownNotes.tsx`, loaded on demand), and the card is always shown. Only in a read-only campaign it shows the rendered text. The small **enlarge** button in the card's title row, right-aligned with the title opens the same notes in a [[Popup]] to edit or read them large; both views stay in sync. The `notes` field of the JSON stays a string, now markdown ([[Stat Sheet Format]]). Notes written as plain text stay valid, since plain text is markdown. Attack and item notes remain one-line fields. Feature and spell descriptions use the same markdown, see [[Markdown Fields]].

## Card layout

In view mode **spells and features always fold**: the head's chevron opens the description (one at a time), however short it is. Only **items** may show their notes inline: a note that **renders on a single line** (one block, measured in the browser against the card's width, never by counting characters) is shown whole right under the name; one that wraps or has several lines folds behind a chevron row that shows the first line, and opening it renders the full markdown (lists, tables, headings; a wide table scrolls sideways). See [[Library Links#Long descriptions]].

## Dropping on the sheet

What a sheet takes dragged over its body, and how its sections are outlined: see [[Drag and Drop]].

## Reordering features, items and spells

All three work the same: pull a row onto another row to move it there (Ctrl / Cmd copies); the blue line shows where it lands. In edit mode the `...` button is the handle; in view mode pull the row (a feature's head, an item's `...` button or name, a spell's row) or right-click it for *Move up* / *Move down*. The same drag can still be dropped into a card index or onto another sheet.

