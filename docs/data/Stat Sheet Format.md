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
| `xp` | number | Editable in view mode. Characters only: creatures keep the field (it is required) but the view hides it. |
| `armorClass`, `speed` | number | Speed in feet. |
| `hitPoints` | `{ current, max, temp }` | `current` and `temp` are editable in view mode. |
| `hitDiceUsed` | `{ [dieSides]: number }`? | Hit dice spent since the last long rest, by die size (`"8"` for d8). Spent in the short rest popup, half come back on a long rest, see [[Stat Sheet View#Hit dice]]. |
| `hitDice` | string? | Dice notation, e.g. `"3d10"`; clickable. Shown for characters only. |
| `proficiencyBonus` | number? | Optional. Without it the bonus is derived from the total character level or the challenge rating, see [[#Derived values]]. Creatures only show it in edit mode. |
| `initiativeBonus` | number? | Extra initiative on top of the Dexterity modifier (e.g. the Alert feat). Default 0. |
| `abilities` | `{ str, dex, con, int, wis, cha }` | Scores (1–30 in the editor). |
| `savingThrowProficiencies` | ability keys[] | |
| `skills` | `{ [skill]: 1 \| 2 }` | 1 = proficient, 2 = expertise. Keys see [[#Skills]]; skills without an entry are not proficient. |
| `savingThrowOverrides` | `{ [ability]: number }`? | Manual value a saving throw adds to its ability modifier, instead of the proficiency bonus (like `skillOverrides`). Set per saving throw in edit mode. |
| `skillOverrides` | `{ [skill]: number }`? | Manual value a skill adds to its ability modifier, instead of proficiency bonus × level. Set per skill in edit mode, see [[Stat Sheet View#Manual proficiency values]]. |
| `proficiencies` | string[] | Armor, weapons, tools, languages. |
| `features` | `{ name, description, source?, link? }[]` | Features and traits. `description` is markdown ([[Markdown Fields]]); plain text stays valid. `link` as in [[Feature Links]]. |
| `attacks` | `{ name, toHit?, damage, damageType?, healing?, notes? }[]` | `healing` marks a healing action (green roll, no attack roll or damage type); `toHit` is the attack bonus (absent = no attack roll and no button, e.g. for healing; `0` is a roll); `damage` uses dice notation, see [[Dice Roller#Notation]]. |
| `spellcasting` | object? | See [[#Spellcasting]]. Absent for non-casters. |
| `resources` | `{ name, max, used, recharge? }[]`? | Custom resources such as ki points, see [[#Resources]]. |
| `statusEffects` | string[] | Editable in view mode. |
| `effectRounds` | `{ [effect]: number }`? | Rounds left of status effects with a duration, counted down by synced initiative participants (0 or less: expired). Editable in view mode. See [[Status Effect Durations]]. |
| `concentration` | string \| null | Spell being concentrated on. Editable in view mode. |
| `deathSaves` | `{ successes, failures }`? | 0–3 each. Editable in view mode; reset when the character is healed above 0 HP. |
| `inspiration` | boolean? | Heroic inspiration. Editable in view mode. |
| `equipment` | `{ name, quantity?, notes?, contents?, link? }[]`? | Items. `quantity` is editable in view mode. `contents` (`{ name, quantity }[]`) lists what an equipment pack holds, so it can be unpacked ([[Stat Sheet View#Equipment]]). `link` ties the item to a library item or an item card, see [[Item Links]]; the `quantity` is never linked. |
| `currency` | `{ cp, sp, ep, gp, pp }`? | Coins. Editable in view mode. |
| `showUnsetProficiencies` | boolean? | Show saving throws and skills without proficiency in view mode. Absent: the default from [[Settings]] for the sheet's kind (characters show, creatures hide). |
| `notes` | string? | Markdown (plain text is valid markdown), shown in the live editor, see [[Stat Sheet View#Notes]]. |

All new fields since the first draft (`initiativeBonus`, `spellcasting`, `deathSaves`, `inspiration`, `equipment`, `currency`, `showUnsetProficiencies`, `skillOverrides`, `savingThrowOverrides`, `hitDiceUsed`, `resources`, the spell casting details) are optional, and `proficiencyBonus` became optional, so the schema stays at version 1 and older files remain valid. Unknown fields are kept, as for all [[Data Files]].

### Spellcasting

| Field | Type | Notes |
| --- | --- | --- |
| `ability` | ability key | Spellcasting ability, e.g. `"wis"`. |
| `slots` | `{ level, max, used, recharge? }[]` | At most one entry per spell level 1–9; any levels may be present (e.g. only level 4). `used` is editable in view mode. `recharge` is `"short"` for slots that come back on a short rest (e.g. pact magic); absent or `"long"`: on a long rest. |
| `spells` | `{ name, level, description?, damage?, prepared?, school?, castingTime?, range?, components?, duration?, concentration? }[]` | `level` 0 = cantrip. `description` is markdown ([[Markdown Fields]]). `damage` is dice notation (damage or healing), clickable. The casting details are free text (e.g. `"1 action"`, `"150 feet"`, `"V, S, M (bat guano)"`, `"Up to 1 minute"`); `duration` leaves out the concentration part, which is the boolean `concentration`. |

### Resources

| Field | Type | Notes |
| --- | --- | --- |
| `name` | string | E.g. `"Ki points"`. |
| `max` | integer ≥ 0 | Up to 30 in the editor. |
| `used` | integer ≥ 0 | Used so far, at most `max`. Editable in view mode. |
| `recharge` | `"turn"` \| `"short"` \| `"long"`? | Comes back at the start of the creature's turn in an initiative, or after a short or a long rest. Absent: no automatic recharge. Per-turn resources are refilled by the [[Initiative View#Resource panel]]; resting does not reset the others automatically yet. |

### Skills

Skill keys are the camel-cased skill names: `acrobatics`, `animalHandling`, `arcana`, `athletics`, `deception`, `history`, `insight`, `intimidation`, `investigation`, `medicine`, `nature`, `perception`, `performance`, `persuasion`, `religion`, `sleightOfHand`, `stealth`, `survival`. The list and each skill's ability are `SKILLS` in `abilities.ts`.

## Derived values

These are calculated, never stored (`abilities.ts`):

| Value | Formula |
| --- | --- |
| Ability modifier | `floor((score − 10) / 2)` |
| Proficiency bonus (when not set) | Characters: `2 + floor((level − 1) / 4)` from the total of all class levels. Creatures: `2 + floor((max(CR, 1) − 1) / 4)`, so CR 0–4 is +2 and CR 29–30 is +9. +2 when neither can be read. |
| Saving throw | modifier + proficiency bonus if proficient |
| Saving throw | modifier of the ability + `savingThrowOverrides` value if set, else + proficiency bonus when proficient |
| Skill | modifier of the skill's ability + `skillOverrides` value if set, else + proficiency × (1 or 2) |
| Initiative | Dexterity modifier + `initiativeBonus` |
| Passive Perception | 10 + Perception bonus |
| Spell save DC | 8 + proficiency bonus + spellcasting modifier |
| Spell attack | proficiency bonus + spellcasting modifier |

## Game systems

A sheet is read the same in every [[Game Systems|game system]]; the campaign's system decides what is shown.

- `system` (optional): the system the sheet was made in (`drawsteel`, `generic`). Missing means D&D 5e. Today only new sheets and the compaction below use it; per-sheet systems are planned.
- `attributes` (optional): attribute values of systems other than D&D, by attribute id (`{ "might": 2, "agility": 1 }`). D&D keeps using `abilities`.
- `ext` (optional): data of extensions, by extension id (`ext.drawsteel` holds level, heroic resource, victories, surges, recoveries, size, stability, free strike, creature role, keywords and abilities; see [[Draw Steel]]). It stays in the file while the extension is off.
- The D&D fields have defaults (`xp` 0, `armorClass` 10, `speed` 30, abilities 10, empty lists, no concentration), so a sheet of another system may leave them out.
- **Compaction**: on saving, a sheet whose `system` is not D&D 5e leaves out the D&D fields that hold their default (`compactStatSheet()` in `types/statSheet.ts`). D&D sheets are saved unchanged.

## Example

See `examples/example-campaign/characters/aria-windrunner.json` (with spellcasting) and `examples/example-campaign/creatures/goblin.json`. `characters/snik-bramblefoot.json` is a goblin wizard whose spell *Goblin Gamble* embeds a random table in its description (`![[random-tables#Goblin Gamble sparks]]`, see [[Markdown Fields]] and [[Text View#Embeds]]).

## Open questions

- Custom ability scores (e.g. *Sanity*, *Might*) per campaign or creature are a later plan; `abilities` will likely become extensible.

## Related
- [[Stat Sheet View]]
- [[Initiative Format]]: participants can link to a stat sheet.
- [[Dice Roller]]
- [[Game Systems]]
