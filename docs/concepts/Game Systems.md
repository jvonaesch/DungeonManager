---
tags: [concept]
---
# Game Systems

Back to [[index]] · Code: `src/systems/` (types, registry, campaign configuration), `src/extensions/` (the built-in extensions), `src/features/stat-sheet/coreSections.tsx` · Design: [[Extension Packs]]

A campaign is played with one **game system**: the rules vocabulary of its stat sheets, rolls and fights. The core knows no game; systems and their sheet sections come from **extensions** that register at start-up. Two are built in, more come from [[External Extensions|imported extensions]]:

| System | Extension | What it brings |
| --- | --- | --- |
| D&D 5e (default) | `dnd5e` | Ability scores, saves, skills, spellcasting, concentration, death saves, hit dice, coins, the SRD search ([[SRD Import]]) |
| Generic | `core` | No game's rules: hit points, attacks, resources, equipment, features. Also used when a campaign names a system that is not installed. |
| Draw Steel (experimental, imported) | `drawsteel` | Not built in: imported from its own repository, see [[Draw Steel]] and [[External Extensions]] |

## Campaign configuration

`.dungeon-manager/campaign.json` (hidden like the other app files):

```json
{ "version": 1, "system": "drawsteel", "extensions": { "dnd5e": true } }
```

- **No file means D&D 5e.** Every campaign from before keeps opening and saving byte for byte; the file is only written when a campaign gets another system.
- `extensions` switches extensions on beyond the one that provides the system (which is always on). In a Generic campaign, `"dnd5e": true` brings the SRD search back. Unknown fields are kept.
- **D&D can be turned off per campaign** by choosing another system: its sections, mechanics and the SRD search disappear. It is on by default.
- *Settings → Play → Game system* holds the **default for new campaigns** (D&D 5e unless changed; the *Create a campaign* form starts with it and can pick another), the system of the open campaign and the extension switches, with each active extension's licence note ([[Settings#Game system]]).
- **Switching changes no file.** Values of the other system stay in the sheets (D&D fields, `attributes`, `ext`) and show again when switching back. A mapping dialog that converts values is not built.
- Code: `campaignConfig.ts` (pure, tested), `campaignSystem.ts` (store, loads on every campaign change; hooks `useGameSystem`, `useExtensionActive`, `useSrdAvailable`).

## Registry

`registerExtension` (`registry.ts`) takes an `Extension`: id, name, description, `attribution`, `systems` and `sections`. `src/extensions/index.ts` registers the core and D&D 5e once (from `main.tsx` and the test setup); the loader of [[External Extensions]] registers imported ones before the first render and can `unregisterExtension` them again. `useRegistryVersion` lets components list systems and examples again after such a change. Before registration, the D&D system is the fallback.

## Sheet layout

A system's `layout` only **picks and orders section ids**; it does not describe markup. The stat sheet renders five places: `identity` (under the name), `header` (beside the portrait), `vitals` (the strip of values), `status` (conditions row) and `columns`. An id is either a core section or one an extension registers under its own prefix:

| Core section | Notes |
| --- | --- |
| `identity` | Kind and a free type |
| `attributes` | The system's attributes: score and modifier (D&D) or the value as bonus (Draw Steel); rolls `checkDice` |
| `armorClass`, `speed`, `hitPoints`, `xp` | Labels and units from the system's `terms`; hit points show the system's `hitPointsState` (*Winded*) |
| `statusEffects` | Offers the system's `conditions` while typing |
| `attacks`, `features`, `proficiencies`, `equipment`, `resources` | Coins only with `mechanics.currency` |

D&D sections: `dnd5e.identity`, `dnd5e.initiative`, `dnd5e.proficiency`, `dnd5e.hitDice`, `dnd5e.passivePerception`, `dnd5e.concentration`, `dnd5e.deathSaves`, `dnd5e.inspiration`, `dnd5e.unsetProficiencies`, `dnd5e.savingThrows`, `dnd5e.skills`, `dnd5e.spellcasting`. A section can have a `visible(ctx)` rule (e.g. hit dice for characters only); unknown ids are skipped, so a missing extension never breaks a sheet. Sections get a `SheetContext` (sheet, system, modes, `set`) and use the building blocks in `sheetParts.tsx` (`Card`, `Stat`, `ProficiencyMark`).

## Mechanics

`mechanics` switches whole features off outside the sheet: `armorClass` (initiative and party cards), `initiativeRoll` (the d20 buttons and *Roll initiative*), `concentration` (saves and the concentration line), `deathSaves`, `hitDice` (the short rest popup) and `currency`. `rests` lists the rests and names them (Draw Steel: one *Respite*); `rests.after` adds the system's own rest step after the core one (`rest.ts`).

## Rolls

- `checkDice(bonus)`: what an attribute check rolls (`1d20 + bonus`, `2d10 + bonus`), `defaultDice` what the dice popup starts with, `addDice` (optional) the group its plus button adds (a d20 when absent; Draw Steel sets `2d10`).
- `commonRolls`: the default *Common rolls* of a campaign that has not changed them ([[Dice Roller#Common rolls]]): Advantage and Disadvantage in D&D, Edge and Bane in Draw Steel.
- `rollOutcome(result)`: a line under the total, e.g. Draw Steel's tier.

## Stored data

- D&D-only sheet fields have defaults, so sheets of other systems may leave them out ([[Stat Sheet Format#Game systems]]). A sheet made in another system records it in `system`; on saving, such a sheet leaves out D&D fields that hold their default.
- Systems other than D&D keep attribute values in `attributes`; extension data goes into `ext.<extension id>` and survives while the extension is off.

## Per-sheet systems

Not built yet. `sheetSystem()` in `campaignSystem.ts` is the one place that picks a sheet's system (today the campaign's); a sheet's own `system` field is already written, so a later version can honour it there.

## Related

- [[Extension Packs]] (the design and the later phases: pack archives, data-only packs, third-party code)
- [[Draw Steel]], [[Stat Sheet View]], [[Stat Sheet Format]], [[Settings]], [[Dice Roller]], [[Initiative View]]
