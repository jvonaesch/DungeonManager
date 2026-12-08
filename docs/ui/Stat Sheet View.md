---
tags: [ui]
status: planned
---
# Stat Sheet View

Back to [[index]] · Shows a [[Stat Sheet Format|Stat Sheet]] · Code: `src/features/stat-sheet/`

## Layout

- **Top bar**: portrait (or the initial letter of the name), with the six ability scores and modifiers to its right.
- **Body**: saving throws, skills, proficiencies, features and attacks, arranged roughly like the official D&D character sheet.
- **Top-right**: the tile controls dropdown ([[Canvas and Tiles]]) and the **Edit/View toggle**.

## Modes

| | Edit mode | View mode |
| --- | --- | --- |
| Ability scores, bonuses | Up/down arrows or typed number | Locked |
| Text (descriptions, features) | Editable | Locked |
| Initiative | Editable | Locked |
| HP, XP, status effects, concentration | Editable | **Editable** |

## Rolling

Every value that is a roll or a roll bonus (ability checks, saves, skills, attack to-hit, damage) is clickable and opens the [[Dice Roller]] popup.

## Helpers already in place

`abilities.ts`: `abilityModifier()`, `formatModifier()`, `ABILITY_ORDER`.
