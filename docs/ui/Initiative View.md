---
tags: [ui]
status: planned
---
# Initiative View

Back to [[index]] · Shows an [[Initiative Format|Initiative]] file · Code: `src/features/initiative/`

Lists all participants in turn order and tracks current HP, status effects, concentration and initiative values.

The detailed layout is **not specified yet** (see `project.md` and the roadmap). Draft ideas:

- One row per participant, the active one highlighted; buttons for next/previous turn and a round counter.
- Inline HP adjust (damage/heal), status effect chips, concentration marker.
- Participants linked to a [[Stat Sheet Format|Stat Sheet]] open it in a new tab on click.

## Helpers already in place

`turnOrder.ts`: `sortByInitiative()`.
