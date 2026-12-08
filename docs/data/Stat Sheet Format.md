---
tags: [data]
---
# Stat Sheet Format

Back to [[index]] · Part of [[Data Files]] · Code: `src/types/statSheet.ts`, derived values in `src/features/stat-sheet/abilities.ts` · Shown in [[Stat Sheet View]]

A Stat Sheet describes a **player character** or a **creature**, following the basic structure of a D&D 5e character sheet. `type` is `"statSheet"`, `version` is `1`.

## Fields

| Field | Type | Notes |
| --- | --- | --- |
| `kind` | `"character"` \| `"creature"` | Characters show classes, creatures a challenge rating. |
| `name` | string | |
| `portrait` | string? | Image path relative to the campaign root, e.g. `portraits/aria.png`. Without it, the view shows the name's initial. See [[Stat Sheet View#Portrait]]. |
| `race` | string? | Race, or creature type. |
| `classes` | `{ name, level }[]`? | Characters. `level` 1–20. |
| `challengeRating` | string? | Creatures, e.g. `"1/4"`. |
| `xp` | number | Editable in view mode. |
| `armorClass`, `speed` | number | Speed in feet. |
| `hitPoints` | `{ current, max, temp }` | `current` and `temp` are editable in view mode. |
| `hitDice` | string? | Dice notation, e.g. `"3d10"`; clickable. |
| `proficiencyBonus` | number | |
| `initiativeBonus` | number? | Extra initiative on top of the Dexterity modifier (e.g. the Alert feat). Default 0. |
| `abilities` | `{ str, dex, con, int, wis, cha }` | Scores (1–30 in the editor). |
| `savingThrowProficiencies` | ability keys[] | |
| `skills` | `{ [skill]: 1 \| 2 }` | 1 = proficient, 2 = expertise. Keys see [[#Skills]]; skills without an entry are not proficient. |
| `proficiencies` | string[] | Armor, weapons, tools, languages. |
| `features` | `{ name, description, source? }[]` | Features and traits. |
| `attacks` | `{ name, toHit, damage, damageType?, notes? }[]` | `toHit` is the attack bonus; `damage` uses dice notation, see [[Dice Roller#Notation]]. |
| `spellcasting` | object? | See [[#Spellcasting]]. Absent for non-casters. |
| `statusEffects` | string[] | Editable in view mode. |
| `concentration` | string \| null | Spell being concentrated on. Editable in view mode. |
| `notes` | string? | Free text. |

All new fields since the first draft (`initiativeBonus`, `spellcasting`) are optional, so the schema stays at version 1 and older files remain valid. Unknown fields are kept, as for all [[Data Files]].

### Spellcasting

| Field | Type | Notes |
| --- | --- | --- |
| `ability` | ability key | Spellcasting ability, e.g. `"wis"`. |
| `slots` | `{ level, max, used }[]` | One entry per spell level 1–9. `used` is editable in view mode. |
| `spells` | `{ name, level, description?, damage?, prepared? }[]` | `level` 0 = cantrip. `damage` is dice notation (damage or healing), clickable. |

### Skills

Skill keys are the camel-cased skill names: `acrobatics`, `animalHandling`, `arcana`, `athletics`, `deception`, `history`, `insight`, `intimidation`, `investigation`, `medicine`, `nature`, `perception`, `performance`, `persuasion`, `religion`, `sleightOfHand`, `stealth`, `survival`. The list and each skill's ability are `SKILLS` in `abilities.ts`.

## Derived values

These are calculated, never stored (`abilities.ts`):

| Value | Formula |
| --- | --- |
| Ability modifier | `floor((score − 10) / 2)` |
| Saving throw | modifier + proficiency bonus if proficient |
| Skill | modifier of the skill's ability + proficiency × (1 or 2) |
| Initiative | Dexterity modifier + `initiativeBonus` |
| Passive Perception | 10 + Perception bonus |
| Spell save DC | 8 + proficiency bonus + spellcasting modifier |
| Spell attack | proficiency bonus + spellcasting modifier |

## Example

See `examples/example-campaign/characters/aria-windrunner.json` (with spellcasting) and `examples/example-campaign/creatures/goblin.json`.

## Open questions

- Death saves, inspiration, equipment and currency are not modelled yet.
- Custom ability scores (e.g. *Sanity*, *Might*) per campaign or creature are a later plan; `abilities` will likely become extensible.

## Related
- [[Stat Sheet View]]
- [[Initiative Format]]: participants can link to a stat sheet.
- [[Dice Roller]]
