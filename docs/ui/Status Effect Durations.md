---
tags: [ui]
---
# Status Effect Durations

Back to [[index]] · Code: `src/features/stat-sheet/effectRounds.ts`, `src/features/stat-sheet/EffectRoundsField.tsx` · Styles: `src/styles/stat-sheet.css`

A status effect can have a **duration in rounds**, wherever status effects show: the [[Stat Sheet View]], [[Party View]] cards and [[Initiative View]] cards.

## Setting a duration

Each status effect chip has a small **rounds left** field while values are editable (view mode is enough). Empty, shown as ∞, means no duration. Typing e.g. `10` for *Bless* gives it ten rounds. In a read-only campaign the chip shows e.g. *3 rnd* as text.

## Where it is stored

Durations live next to the effects themselves, as rounds left by effect name (`effectRounds`):

- on the stat sheet ([[Stat Sheet Format]]) for the sheet itself, synced party members and synced initiative participants,
- on the party member ([[Party Format]]) for copies and ad-hoc members,
- on the participant ([[Initiative Format#Participant]]) for copies and ad-hoc participants.

So a duration set on a character's sheet shows on every party and initiative card synced with that sheet, and counts down there. Removing an effect drops its duration.

## Counting down

Rounds pass only in an [[Initiative View|initiative]]: every new round takes one round off every participant's durations (on the sheet for synced participants), and going back a round with *Previous* adds it again. Changing the round number by hand counts the difference. *Reset* (back to round 1) leaves durations alone. Outside an encounter durations stay as they are.

## Expiry

At 0 the chip gets a dashed danger border and the word *expired*. By default the effect stays until removed, and the count keeps going below zero internally (shown as 0), so going back rounds restores it exactly.

With *Remove expired status effects* on in [[Settings]] (off by default), effects that ran out as the initiative moves *forward* a round are removed together with their duration (on the sheet for synced participants). Going back a round or setting the round back by hand does not bring them back; chips that were already expired before turning the setting on are removed with the next new round.
