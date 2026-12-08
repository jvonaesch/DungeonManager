---
tags: [ui]
status: planned
---
# Dice Roller

Back to [[index]] · Code: `src/features/dice/`

Clicking any roll value in the [[Stat Sheet View]] (and later the [[Initiative View]]) opens a **dice popup** showing:

- a pictogram for each die (d4, d6, d8, d10, d12, d20, d100),
- the individual rolled values,
- the sum plus modifier.

## Current state

`dice.ts` has the core `roll({ count, sides, modifier })` returning the individual rolls and total. The random source is injectable for tests.

## Planned

- Notation parser (`2d6+3`, `1d20` with advantage/disadvantage).
- The popup component with die pictograms.
- Optional roll history.
