---
tags: [data]
---
# Initiative Format

Back to [[index]] · Part of [[Data Files]] · Code: `src/types/initiative.ts`, `src/features/initiative/turnOrder.ts` · Shown in [[Initiative View]]

An Initiative file tracks **all participants of a turn-based scenario** (usually a combat). `type` is `"initiative"`, `version` is `1`.

## Fields

| Field | Type | Notes |
| --- | --- | --- |
| `name` | string | E.g. "Goblin Ambush". |
| `round` | number | Current round, starting at 1. |
| `currentTurn` | number | Index into `participants` of the active participant. |
| `participants` | Participant[] | **Stored in turn order**, see below. |
| `notes` | string? | Markdown notes of the encounter, shown in the [[Initiative View#Notes|notes panel]]. Optional; files from before stay valid. |

### Participant

| Field | Type | Notes |
| --- | --- | --- |
| `id` | string | Unique within the file, derived from the name (`goblin-2`). |
| `name` | string | Unique within the file; creature copies are numbered ("Goblin 1", "Goblin 2"). |
| `statSheet` | string? | Path to a [[Stat Sheet Format\|Stat Sheet]], relative to the campaign root. |
| `sync` | boolean? | With a `statSheet`: HP, status effects and concentration live on the sheet (see [[#Linked stat sheets]]). Default `false`. |
| `initiative` | number \| null | `null` until rolled or entered, or when removed: such participants never get a turn (see [[#Turn order]]). |
| `dexModifier` | number? | Tie-breaker; also the roll bonus when there is no linked sheet. |
| `armorClass` | number? | Only used without a linked sheet (linked ones show the sheet's AC). |
| `hp` | `{ current, max, temp }` | |
| `statusEffects` | string[] | |
| `concentration` | string \| null | |
| `deathSaves` | `{ successes, failures }`? | Death saves of a downed character, 0 to 3 each (see [[Initiative View#Death saves]]). Synced participants keep them on the sheet and a copy here. |
| `effectRounds` | `{ [effect]: number }`? | Status effects with a duration (participants without a synced sheet): rounds left, counted down with every new round (0 or less: expired). Files from before stored `effectEnds` (the round in which each ends); they are read as rounds left from the file's `round` on. See [[Status Effect Durations]]. |

| `speed` | number? | Walking speed in feet without a linked sheet (linked ones use the sheet's). Default 30. |
| `turnUsed` | `{ action?, bonusAction?, reaction?, interaction?: boolean, movement?: number }`? | What was used this turn (movement in feet spent); cleared when the participant's turn starts. Absent: everything available. See [[Initiative View#Resource panel]]. |
| `resourcesUsed` | `{ [key]: number }`? | Template copies only: used spell slots (`slot:3`) and custom resources (`resource:Ki points`). Synced participants use the amounts on the sheet. |

`sync`, `armorClass`, `deathSaves`, `effectEnds` (now `effectRounds`), `speed`, `turnUsed` and `resourcesUsed` were added later as optional fields, so files written before stay valid at version 1.

## Turn order

Participants are kept **in turn order** in the file, so `currentTurn` always points at the same row the view highlights. `sortByInitiative()` orders them by `initiative` descending, ties by `dexModifier`, participants without initiative last; it is stable, so manual reordering of ties survives. The view sorts after *Roll initiative* and on *Sort*; typing a value does not re-sort (rows would jump while typing).

Participants **without initiative** (`null`) are not part of the turn order: they never get a turn. The view shows everyone in stored order; those at the very end form the *Without initiative* block below a separator (`noInitiativeStart`), others can sit between participants with initiative. When `currentTurn` points at one of them (their value was cleared, or nobody has rolled yet), the turn is with the next participant who has initiative, wrapping around to the first (`turnIndex`); with nobody rolled there is no active participant.

| Helper (`turnOrder.ts`) | Does |
| --- | --- |
| `nextTurn` / `previousTurn` | Moves the turn, skipping participants without initiative; after the last participant `round` goes up, before the first it goes back (never below round 1). |
| `turnIndex`, `activeParticipant`, `hasPreviousTurn` | Whose turn it is (never someone without initiative; -1 / `undefined` while nobody has one) and whether *Previous* can go back. |
| `hasInitiative`, `noInitiativeStart`, `setInitiative` | Whether a participant has initiative; where the block without initiative starts; setting or clearing a value (moves the participant into or out of the block). |
| `sortTurnOrder` | Sorts and keeps the active participant active. |
| `addParticipants`, `removeParticipant`, `moveParticipant` | Change the line-up; the turn stays with the same participant (removing the active one passes the turn on). `moveParticipant` swaps with the neighbour on the same side of the separator. |
| `resetEncounter` | Round 1, first turn, all initiative values cleared. |
| `participantsFromSheet`, `adHocParticipant`, `creatureNames` | Create participants, see [[Initiative View#Adding participants]]. |
| `applyDamage`, `applyHealing` | Damage takes temporary HP first and stops at 0; healing stops at max. |
| `effectRoundsLeft`, `setEffectRounds`, `pruneEffectEnds` | Status effect durations, see [[Initiative View#Status effect durations]]. |
| `startTurn` (`resources.ts`) | Clears the active participant's `turnUsed`; the view calls it whenever a turn begins (not on *Previous*). |

## Linked stat sheets

Answer to the former open question *"should HP be stored here, on the linked stat sheet, or both?"*: **both, with the sheet as the source of truth when `sync` is on.**

- `sync: true` (default for **characters**): the view reads HP, status effects, concentration and death saves from the sheet and writes changes to the sheet *and* to the copy in this file. The copy is a fallback if the sheet is missing; changes made on the sheet itself show up in the view right away but only reach the copy with the next change made in the view.
- `sync: false` (default for **creatures**): the sheet is a template. Each copy tracks its own HP and conditions here; the sheet only provides the name, AC, portrait and initiative bonus.

Links are rewritten when a sheet or a folder with sheets is renamed or moved in the app's sidebar ([[Documents#Renames and deletions]]). Changes made outside the app (another file manager) are not followed; the view then shows *Sheet not found* and falls back to the copy.

## Example

See `examples/example-campaign/encounters/goblin-ambush.json`: Aria (synced character), two goblin copies of one creature sheet and an ad-hoc wolf. The `warren-*.json` encounters of the example campaign hold the whole party (synced) against copies of one creature sheet each.

## Related
- [[Initiative View]]
- [[Stat Sheet Format]]
- [[Data Files]]
