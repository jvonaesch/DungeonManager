---
tags: [data]
---
# Stat Sheet Format

Back to [[index]] · Part of [[Data Files]] · Code: `src/types/statSheet.ts` · Shown in [[Stat Sheet View]]

A Stat Sheet describes a **player character** or a **creature**, following the basic structure of a D&D character sheet. `type` is `"statSheet"`.

## Fields

| Field | Type | Notes |
| --- | --- | --- |
| `kind` | `"character"` \| `"creature"` | |
| `name` | string | |
| `portrait` | string? | Image path relative to the campaign root. Without it, the view shows the name's initial. |
| `race` | string? | |
| `classes` | `{ name, level }[]`? | Characters. |
| `challengeRating` | string? | Creatures, e.g. `"1/4"`. |
| `xp` | number | |
| `armorClass`, `speed` | number | |
| `hitPoints` | `{ current, max, temp }` | Editable in view mode. |
| `hitDice` | string? | Dice notation, e.g. `"3d10"`. |
| `proficiencyBonus` | number | |
| `abilities` | `{ str, dex, con, int, wis, cha }` | Scores; modifiers are derived as `floor((score - 10) / 2)`. |
| `savingThrowProficiencies` | ability keys[] | |
| `skills` | `{ [skill]: 1 \| 2 }` | 1 = proficient, 2 = expertise. |
| `proficiencies` | string[] | Armor, weapons, tools, languages. |
| `features` | `{ name, description, source? }[]` | |
| `attacks` | `{ name, toHit, damage, damageType?, notes? }[]` | `damage` uses dice notation, see [[Dice Roller]]. |
| `statusEffects` | string[] | Editable in view mode. |
| `concentration` | string \| null | Spell being concentrated on. Editable in view mode. |
| `notes` | string? | |

## Example

See `examples/example-campaign/characters/aria-windrunner.json` and `examples/example-campaign/creatures/goblin.json`.

## Open questions

- Spellcasting (slots, spell list) is not modelled yet.
- Custom ability scores (e.g. *Sanity*, *Might*) per campaign or creature are a later plan; `abilities` will likely become extensible.

## Related
- [[Initiative Format]]: participants can link to a stat sheet.
