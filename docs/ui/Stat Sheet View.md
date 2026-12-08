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
├───────────────────┬───────────────────┬──────────────────────┤
│ Saving Throws     │ Attacks           │ Proficiencies        │  body
│ Skills            │ Spellcasting      │ Features & Traits    │
│                   │                   │ Notes                │
└───────────────────┴───────────────────┴──────────────────────┘
```

## Layout

- **Top bar**: portrait (or the name's initial letter), name and a subtitle (race · classes, or CR for creatures), then the six ability scores: modifier large, score small.
- **Vitals**: Armor Class, Initiative, Speed, Proficiency bonus, Hit Points (current / max, temp), Hit Dice, XP, Passive Perception.
- **Conditions**: concentration (text with an *End* button) and status effects (chips).
- **Body**: three columns that wrap on narrow tiles (CSS grid, `auto-fit`): saving throws and skills; attacks and spellcasting; proficiencies, features and notes. On tiles narrower than 640 px the abilities wrap into two rows (container query).
- Proficiency markers: an empty ring (none), a filled dot (proficient), a dot with an outer ring (expertise).

## Modes

The **Edit/View toggle** sits in the tile's top-right corner next to the tile menu ([[Canvas and Tiles#Tile menu]]). New tabs start in the mode chosen in [[Settings]] (*Sheets and initiative open in*, default *View mode*). The mode is per tab (`sheetUi.ts`, keyed by the dockview panel id) and not saved.

| | Edit mode | View mode |
| --- | --- | --- |
| Ability scores, AC, speed, proficiency, initiative bonus, max HP | Up/down arrows or typed number | Locked |
| Text (name, race, classes, features, attacks, spells, notes, proficiencies) | Editable, add/remove rows | Locked |
| Saving throw and skill proficiency | Click the marker to cycle | Locked |
| Current and temporary HP, XP | Editable | **Editable** |
| Status effects, concentration | Editable | **Editable** |
| Used spell slots | Click the pips | **Click the pips** |

Spell slots are a live play value like HP, so they stay usable in view mode. In a read-only campaign ([[Campaign Vault#Browsers without folder access]]) nothing is editable and the toggle is hidden.

The tile menu also offers **Show JSON source** / **Show sheet** to switch a tab to the raw file. Files with schema problems always open as source, with the problems listed, until they are fixed.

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

In edit mode the portrait is a button: it opens a file picker for an image (PNG, JPEG, WebP, GIF, AVIF or SVG, at most 5 MB). The image is copied into the campaign folder as `portraits/<sheet name>.<ext>` (a number is added if that name is taken) and its path is stored in `portrait`. *Remove* clears the reference; the image file stays in the folder. Image files, and folders that only contain images, are hidden in the sidebar unless *Show images in the file tree* is on in [[Settings]] (see [[Window Layout#Sidebar]]). If the image cannot be read, the initial letter is shown.

## Controls

`fields.tsx` holds the small controls used by the view:

| Component | Purpose |
| --- | --- |
| `NumberField` | Number with up/down arrow buttons; typing and the ↑/↓ keys (Shift: ±5) work too. Plain text when locked. `blank` shows an empty field ("—" when locked), e.g. for initiative not rolled yet. |
| `TextField`, `TextArea` | Inputs in edit mode, plain text otherwise. |
| `Rollable`, `RollableNotation` | Buttons that open the [[Dice Roller]]. `onRolled` (with a `target` note) receives the total, used by the [[Initiative View#Rolling initiative]]. |
| `TagList` | Chips with × and an input that adds on Enter (status effects, proficiencies). |

## Code

| File | Contents |
| --- | --- |
| `StatSheetView.tsx` | The view and its sections |
| `fields.tsx` | Controls, see above |
| `abilities.ts` | Ability names, `SKILLS`, derived bonuses (see [[Stat Sheet Format#Derived values]]) |
| `sheetUi.ts` | Per-tab mode and source toggle |
| `portrait.ts` | Saving portraits and `usePortraitUrl()` |

## Related
- [[Stat Sheet Format]]
- [[Dice Roller]]
- [[Canvas and Tiles]]
- [[Documents]]
