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
│ Concentration [          ]   Status effects [Poisoned ×] [+] │
│ Death saves ○○○ ○○○          Inspiration ☆                   │
├───────────────────┬───────────────────┬──────────────────────┤
│ Saving Throws     │ Attacks           │ Proficiencies        │  body
│ Skills            │ Spellcasting      │ Equipment            │
│                   │                   │ Features & Traits    │
│                   │                   │ Notes                │
└───────────────────┴───────────────────┴──────────────────────┘
```

## Layout

- **Top bar**: portrait (or the name's initial letter), name and a subtitle (race · classes, or CR for creatures), then the six ability scores: modifier large, score small.
- **Vitals**: Armor Class, Initiative, Speed, Proficiency bonus, Hit Points (current / max, temp), Hit Dice, XP, Passive Perception. The Proficiency tile is shown for characters; creatures only show it in edit mode (see [[#Proficiency bonus]]).
- **Conditions**: concentration (text with an *End* button), status effects (chips), and for characters death saves and inspiration (see [[#Death saves and inspiration]]).
- **Body**: three columns that wrap on narrow tiles (CSS grid, `auto-fit`): saving throws and skills; attacks and spellcasting; proficiencies, equipment, features and notes. Equipment is shown for characters, and for creatures once they have items or coins. On tiles narrower than 640 px the abilities wrap into two rows (container query).
- Proficiency markers (characters): an empty ring (none), a filled dot (proficient), a dot with an outer ring (expertise), with a dashed outline when the skill has a manual value (see [[#Manual proficiency values]]). Creatures have no markers, see [[#Creature saves and skills]].

## Modes

The **Edit/View toggle** sits in the tile's top-right corner next to the tile menu ([[Canvas and Tiles#Tile menu]]). New tabs start in the mode chosen in [[Settings]] (*Sheets and initiative open in*, default *View mode*), except a stat sheet that was just created from the sidebar: it always opens in edit mode (`openFile(path, { mode: 'edit' })` in `workspaceStore.ts`). The mode is per tab (`sheetUi.ts`, keyed by the dockview panel id) and not saved.

| | Edit mode | View mode |
| --- | --- | --- |
| Ability scores, AC, speed, proficiency, initiative bonus, max HP | Up/down arrows or typed number | Locked |
| Text (name, race, classes, features, attacks, spells, notes, proficiencies) | Editable, add/remove rows | Locked |
| Saving throw and skill proficiency | Click the marker to cycle (characters), manual skill values, numbers (creatures) | Locked |
| Current and temporary HP, XP | Editable | **Editable** |
| Status effects, concentration | Editable | **Editable** |
| Death saves, inspiration, coins, item quantities | Editable | **Editable** |
| Item names and notes, add/remove items | Editable | Locked |
| Used spell slots | Click the pips | **Click the pips** |

Spell slots, death saves, inspiration, coins and item quantities are live play values like HP, so they stay usable in view mode. In a read-only campaign ([[Campaign Vault#Browsers without folder access]]) nothing is editable and the toggle is hidden.

The tile menu also offers **Show JSON source** / **Show sheet** to switch a tab to the raw file. Files with schema problems always open as source, with the problems listed, until they are fixed.

## Proficiency bonus

`proficiencyBonus` is optional. Without it the sheet uses the bonus derived from the character level or the creature's challenge rating ([[Stat Sheet Format#Derived values]]) for saves, skills and spells. In edit mode the field is empty with an *Auto +2* hint while unset; typing a value stores it, and the *Auto* button clears it again. In view mode creatures never show the tile (their saves and skills are plain numbers, see [[#Creature saves and skills]]); it stays in edit mode because spellcasting and old creature files still use it. Characters always show it.

## Un-set proficiencies

Saving throws and skills without proficiency can be hidden in view mode, which keeps creature sheets short. Edit mode always lists all of them (so they can be set) and offers *Un-set proficiencies in view mode* above the saving throws: **Show**, **Hide**, or **Default from Settings** (stored as `showUnsetProficiencies`, absent for the default). The default comes from [[Settings]], separately for characters (shown) and creatures (hidden). When everything is hidden, the card says "None proficient".

## Manual proficiency values

On characters, each skill row in edit mode has a small number field after the name: a value there replaces what the proficiency bonus adds for that skill only (e.g. +1 for half proficiency from Jack of All Trades, or a magic item bonus), so the skill shows ability modifier + that value. The field is empty while the skill uses the automatic value; the × button next to a set value clears it. Stored in `skillOverrides` ([[Stat Sheet Format#Fields]]). The proficiency marker keeps working and gets a dashed outline while a manual value is set.

## Creature saves and skills

Creatures don't show proficiency markers or the proficiency bonus. In edit mode every saving throw and skill has a number field instead: the value added to the ability modifier, as in a printed stat block (Goblin: Stealth 4 with Dex +2 gives +6). It defaults to what the file already implies (proficiency bonus × proficiency level, else 0). A value of 0 means not proficient: such rows are hidden in view mode like other [[#Un-set proficiencies]] (creatures hide them by default). Values are stored in `skillOverrides` and `savingThrowOverrides`, and the plain `skills` / `savingThrowProficiencies` entries are kept in sync (set for non-zero, removed at 0).

## Death saves and inspiration

Death saves are three success and three failure pips (mana and danger coloured, filled when marked). Clicking a pip sets the count up to it; clicking the last marked pip removes it; *Reset* clears both rows. Three successes show **Stable**, three failures **Dead**. When current HP goes from 0 or less to above 0, the death saves are reset. Inspiration is a star button (`aria-pressed`), filled when inspired so the state does not rely on colour.

## Equipment

The Equipment card lists the coins (CP, SP, EP, GP, PP) as number fields and the items with name, quantity and notes. Coins and quantities stay editable in view mode; names, notes and adding or removing items need edit mode.

## Rolling

Every roll value is a button (mana-coloured, underlined in high contrast) that opens the [[Dice Roller]] with that roll and a caption such as "Aria Windrunner · Stealth":

| Value | Roll |
| --- | --- |
| Ability modifier | `1d20 + modifier` (ability check) |
| Saving throw, skill, initiative | `1d20 + bonus` |
| Attack to-hit, spell attack | `1d20 + bonus` |
| Attack damage, spell damage, hit dice | the notation from the file (e.g. `1d8+3`) |

Advantage and disadvantage are chosen in the popup ([[Dice Roller#Advanced: keep highest or lowest]]). Notation that cannot be read is shown as plain text, and edit mode marks such fields in red.

## Portrait

In view mode a portrait image is a button that opens it enlarged in a modal dialog (closes with `Esc`, the × button or a click outside). In edit mode the portrait is a button: it opens a file picker for an image (PNG, JPEG, WebP, GIF, AVIF or SVG, at most 5 MB). The image is copied into the campaign folder as `portraits/<sheet name>.<ext>` (a number is added if that name is taken) and its path is stored in `portrait`. *Remove* asks for confirmation, clears the reference and deletes the image file; choosing a new image deletes the replaced one. Only images inside `portraits/` are deleted, and only when no other JSON file in the campaign references the same image (`deleteUnusedPortrait()` in `portrait.ts`). Image files, and folders that only contain images, are hidden in the sidebar unless *Show images in the file tree* is on in [[Settings]] (see [[Window Layout#Sidebar]]). If the image cannot be read, the initial letter is shown.

## Controls

`fields.tsx` holds the small controls used by the view:

| Component | Purpose |
| --- | --- |
| `NumberField` | Number with up/down arrow buttons; typing and the ↑/↓ keys (Shift: ±5) work too. Plain text when locked. `blank` shows an empty field ("—" when locked), e.g. for initiative not rolled yet. |
| `TextField`, `TextArea` | Inputs in edit mode, plain text otherwise. |
| `Rollable`, `RollableNotation` | Buttons that open the [[Dice Roller]]. `onRolled` (with a `target` note) receives the total, used by the [[Initiative View#Rolling initiative]]. |
| `TagList` | Chips with × and an input that adds on Enter (status effects, proficiencies). |
| `DeathSavesTrack` | The death save pips ([[#Death saves and inspiration]]); also used for downed characters in the [[Initiative View#Death saves]]. |

## Code

| File | Contents |
| --- | --- |
| `StatSheetView.tsx` | The view and its sections |
| `fields.tsx` | Controls, see above |
| `abilities.ts` | Ability names, `SKILLS`, derived bonuses including the proficiency fallback and manual values (see [[Stat Sheet Format#Derived values]]), creature save/skill updates, death-save reset on healing |
| `sheetUi.ts` | Per-tab mode and source toggle |
| `portrait.ts` | Saving and deleting portraits, `usePortraitUrl()` |

## Related
- [[Stat Sheet Format]]
- [[Dice Roller]]
- [[Canvas and Tiles]]
- [[Documents]]
