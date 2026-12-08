---
tags: [data]
---
# Initiative Format

Back to [[index]] · Part of [[Data Files]] · Code: `src/types/initiative.ts` · Shown in [[Initiative View]]

An Initiative file tracks **all participants of a turn-based scenario** (usually a combat). `type` is `"initiative"`.

## Fields

| Field | Type | Notes |
| --- | --- | --- |
| `name` | string | E.g. "Goblin Ambush". |
| `round` | number | Current round, starting at 1. |
| `currentTurn` | number | Index into `participants` of the active participant. |
| `participants` | Participant[] | See below. |

### Participant

| Field | Type | Notes |
| --- | --- | --- |
| `id` | string | Unique within the file. |
| `name` | string | |
| `statSheet` | string? | Path to a [[Stat Sheet Format\|Stat Sheet]]; when set, HP etc. can sync with it. |
| `initiative` | number \| null | `null` until rolled. |
| `dexModifier` | number? | Tie-breaker. |
| `hp` | `{ current, max, temp }` | |
| `statusEffects` | string[] | |
| `concentration` | string \| null | |

## Turn order

Sorted by `initiative` descending, ties broken by `dexModifier` (`sortByInitiative()` in `src/features/initiative/turnOrder.ts`).

## Example

See `examples/example-campaign/encounters/goblin-ambush.json`.

## Open questions

- Should HP be stored here, on the linked stat sheet, or both? Current draft stores it here and plans to sync.
