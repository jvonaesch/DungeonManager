---
tags: [ui]
---
# Dice Roller

Back to [[index]] · Code: `src/features/dice/` · Styles: `src/styles/dice-roller.css`

A popup that rolls dice and shows the result. It opens from the **Roll dice** button (d20 icon) in the [[Window Layout#Toolbar|toolbar]] and from every roll value in the [[Stat Sheet View#Rolling|Stat Sheet View]], which fills in the roll and its title, and from the roll bonuses in the [[Initiative View#Rolling initiative|Initiative View]], which also takes the total back.

```text
[COMMON ROLLS✎]  ┌─────────────────────────────────┐
[Advantage    ]  │ Longbow attack                × │  title: what was pressed
[Disadvantage ]  │ Aria Windrunner · Advantage + 7 │  character · the roll in words
                 ├─────────────────────────────────┤
                 │       [ 5 ]  +  [ 2 ] [ 6 ]     │  one pictogram per die, per group
                 │           +3  =  16             │  modifier and total
                 │        (☆ Natural 20!)          │  only on a natural 20
                 ├─────────────────────────────────┤
                 │ [1d8×] + [2d6×] + 3             │  text input, Enter rolls (dice as chips)
                 │ d4 d6 d8 d10 d12 d20 d100 ›     │  standard die type, one line, scrolls sideways
                 │ − Advanced                      │
                 │ Dice − 2 +       Modifier − +3 +│
                 │ │ (d3) Custom die  Sides [ 3 ]│ │  any die size
                 │ └ Sum All Highest Lowest      ┘ │  keep highest / lowest
                 ├─────────────────────────────────┤
                 │ Enter to roll again [Roll again]│
                 ├─────────────────────────────────┤
                 │ › Recent rolls (4)              │  optional history
                 └─────────────────────────────────┘
```

The `<dialog>` itself is invisible and spans the window width as a three-column grid: the roller frame stays centred in the middle column, and the **common rolls** float in the left column right next to it, without a frame of their own (only the title and the roll buttons have a surface, so they read on the backdrop). Clicks on the empty backdrop still close the popup. In windows narrower than 900 px there is no room beside the roller, so the common rolls move below it and list their buttons in a row.

## Heading

The top of the popup says what is rolled (`rollHeading()` in `rollHeading.ts`):

- **Title**: what was pressed, e.g. *Dexterity check*, *Stealth*, *Longbow attack*, *Initiative*, or the name of a common roll. The roll's label (`"Aria · Dexterity check"`) is split at its last ` · `: the last part is the title.
- **Subtitle 1** (optional): the character or creature, the rest of the label. Rolls without one (the toolbar button, typed notation, a common roll's own name) leave it out.
- **Subtitle 2**, right of subtitle 1: the roll in words (`readableNotation()` in `notation.ts`): `2d20kh1 + 5` becomes *Advantage + 5*, `2d20kl1` *Disadvantage*, `4d6kh3` *4d6 keep highest 3*; other dice stay as notation (*1d8 + 2d6 + 3*).
- Without a label the roll in words is the title, and subtitle 2 is left out so it doesn't repeat.

## Behaviour

- **Opening rolls immediately.** The popup is a native `<dialog>` like [[Settings]]; it closes with ×, `Esc` or a click on the backdrop. It scrolls when the window is short.
- **Shuffle.** By default the numbers shuffle for about half a second (`SHUFFLE_MS` = 500 ms, new random faces every 50 ms) and then stop on the result. The dice wobble slightly while shuffling and settle with a small "landing" scale.
- **Keep rolling until stopped.** With *Keep rolling until stopped* on in [[Settings]], the shuffle has no time limit: the footer shows a **Stop** button and the hint "Enter to stop". Pressing either reveals the result.
- The result is decided the moment the roll starts; the shuffle only shows random faces. The shuffling numbers are hidden from screen readers and the total is an `aria-live` region, so only the final result is announced.
- **No shuffle when motion is reduced** or when *Animate dice rolls* is off in [[Settings]]: the result appears at once (this also overrides *Keep rolling*). The check (`shuffleEnabled()` in `rollerStore.ts`) uses `resolvePreferences()`, so both the in-app motion setting and the OS `prefers-reduced-motion` count. CSS animations are switched off too, see [[Visual Style#Accessibility]].
- **Roll again** with the button or `Enter` anywhere in the popup. `Enter` during a shuffle stops it early and reveals the result.
- **Changing the dice**: picking a die type, changing the number of dice (1–20) or the keep rule rolls again; changing the modifier (−99 to +99) only updates the total.

## Results for the caller

`openRoller()` takes an optional `onResult(total)` callback. It is called when the result is revealed (after the shuffle, or at once without it), and again for every reroll or modifier change in the popup until another roll is opened or notation is typed. A `target` note on the callback (e.g. *Entered as initiative*) is shown under the subtitles, so it is clear where the total goes. The [[Initiative View#Rolling initiative]] uses this.

## Notation

`parseNotation()` in `notation.ts` reads typed rolls (the [[#Text input|text input]] at the top of the popup; Enter rolls it, mistakes are explained below the field). The field shows the current roll, so it can be edited instead of retyped. Case and spaces don't matter.

| Input | Meaning |
| --- | --- |
| `2d6+3`, `d20 - 1` | Dice plus or minus a modifier (`d20` = `1d20`) |
| `1d8 + 2d6 + 1` | Mixed dice in one roll |
| `2d6 1d8`, `d20 4d6kh3` | Two dice separated by a space only are read as joined by a plus |
| `4d6kh3`, `2d20kl1`, `2d20k` | Keep the highest / lowest *n* dice (`k` = `kh`, no number = 1) |
| `2d20ke1`, `2d20ke`, `4d6ke2` | Keep the *n* **most extreme** dice: those furthest from the die's average, (sides + 1) / 2 (on a d20: 1 and 20, then 2 and 19, …; equally extreme dice, e.g. 1 and 20 on a d20: the better, higher roll counts). `2d20ke1` is an **emphasis roll**, named so in the roll in words |
| `4d6dl1`, `5d10dh2` | Drop the lowest / highest *n* dice |
| `adv`, `dis`, `d20 adv`, `1d20 disadvantage` | Advantage / disadvantage: `2d20kh1` / `2d20kl1` |
| `2d20kh1 + x`, `adv + x`, `1d20 − x + 2` | `x` is the modifier of the previous roll (see [[#Carrying the bonus over]]) |
| `d%` | `1d100` |
| `2d7`, `d3`, `1d1000` | Any die size from d1 to d1000 |

Limits: dice with 1 to 1000 sides (`MIN_SIDES`, `MAX_SIDES`); 1–20 dice per group; up to 6 groups; modifier −99 to +99 (after `x` is filled in); `x` at most once. Dice cannot be subtracted. `formatNotation()` writes rolls back in the same notation (`1d8 + 4d6kh3 − 1`, with a typographic minus).

### Carrying the bonus over

The token `x` stands for the **sum of all flat bonuses of the previous roll**, i.e. the modifier of the roll the popup currently shows (including a change made with the *Modifier* stepper). It is mainly for advantage and disadvantage: a skill check of `1d20 + 5` from a [[Stat Sheet View]], followed by `2d20kh1 + x`, rolls with advantage and keeps the +5. The roll is stored with the number filled in, so the notation, the Roll field and the history show `2d20kh1 + 5`, and rolling `x` again keeps the same bonus.

`parseNotation(text, { previousModifier })` fills it in; the store passes the current modifier for typed rolls and [[#Common rolls]]. Without a previous modifier (e.g. when common rolls are checked in the editor) `x` counts as 0. It may be added or subtracted, but only once per roll.

## Mixed dice

A roll is a list of **dice groups** plus one modifier. The chips of the [[#Text input]] show the groups (a cross removes one; a `+` adds one by typing). The die type picker, the *Dice* stepper and the advanced options act on the last group of the roll. Groups are separated by a `+` in the result.

## Text input

*Experimental.* The roll is typed in a text field at the top of the popup (`DiceInput.tsx`, a one-line CodeMirror editor, lazy-loaded); the die type row (one line that scrolls sideways; the *Count* field of the current die sits at the right end of the *Advanced* row below it) sits right below it, and the other visual controls moved to [[#Advanced: visual controls, keep highest or lowest|Advanced]]. It works like the [[Markdown Fields|markdown fields]]: no outline, and a die that reads as a die (`2d6`, `4d6kh3`, `d%`) is drawn as an inline **chip** in the heading font of the die buttons; a cross that removes it (and the plus next to it, then the focus goes to *Roll again*, not into the text) grows in when the chip is hovered, and a right-click on the chip offers *Remove*, unless the cursor is on it, then it is plain text again. A doubled plus (`+ +`) is reduced to one while typing, and typing a second die after a space inserts the plus at once, and a typed plus gets a space on each side (deleting is not touched). Typing more dice in a group, more sides or more groups than the limits (`MAX_DICE`, `MAX_SIDES`, `MAX_GROUPS`) is blocked at once. A long roll wraps onto several lines (with motion enabled the text box and the result area (rolled dice, the *Natural 20!* line) animate their height, so the popup grows and shrinks smoothly), with the add button beside the bottom one. A **Count** field (the shared number field with arrows) at the right end of the die type row sets how many dice the current group rolls. The roll is shown with a trailing space (also after Enter), with lines of a fixed height (a die as a pill or as text, with the cursor on it, is equally tall) and in the pills' font, so the cursor does not land on (and unwrap) the last pill when the field gets the focus. A small **plus button** on the right of the field adds a group (*Add dice*): a single d20, or what the game system sets as `addDice` (Draw Steel: `2d10`). The die kind buttons below replace the die of the **last** group of the roll. Enter rolls the text and leaves the field; *Roll again* (the button, or Enter anywhere in the popup) also rolls the text in the field first if it was typed but not rolled yet, instead of just repeating the last roll, tidied up exactly as Enter does (dangling plus removed, trailing space kept) for the *Roll again* button, so the cursor disappears and Enter rolls again (a plus left dangling at the end is cleared then) ([[#Notation]]); an unreadable roll underlines the text and says why. The field always shows the current roll, also after the buttons or a common roll changed it.

## Advanced: visual controls, keep highest or lowest

The **Advanced** toggle (plus icon) reveals (it opens only when the user clicks it, never because a roll uses keep or a custom die):

- **Dice** and **Modifier** steppers. The dice groups themselves are the chips of the text input.
- **Custom die**: a switch for [[#Any die size|dice of any size]].
- **Sum: All / Highest / Lowest / Extreme**: sum only the *k* highest, lowest or most extreme (furthest from the die's average) dice of the selected group. Choosing Highest or Lowest with one die switches to two dice.
- **Keep** stepper: *k*, from 1 to one less than the number of dice.

Dropped dice are shown faded and announced as "dropped". The roll in words under the title names the rule ("Advantage", "4d6 keep highest 3"). The panel opens by itself when the selected group already has a rule or a custom die size. Once opened or closed with the toggle it stays that way for later rolls until the app is reloaded. Advantage and disadvantage are in the [[#Common rolls]] panel.

## Any die size

The die type picker only holds the standard dice. Any other size is an advanced configuration: the **Custom die** switch (with a circle) in the advanced options switches the selected group to the last custom size used (d3 at first) and shows a **Sides** field (1 to 1000); `Enter` or leaving the field rolls with the new size. Switching it off goes back to a d20. Typed notation such as `2d7` or `1d30` works too. Dice without a shape of their own are drawn as a circle.

## System outcome

A game system can add a line under the total (`rollOutcome`, `dice-roller__outcome`): [[Draw Steel]] shows the tier of a 2d10 power roll (*Tier 2*, *Tier 3 · critical* on a natural 19 or 20). When the popup opens without a caller it starts with the system's `defaultDice` (d20 or 2d10).

## Common rolls

The common rolls to the left of the roller are one-click rolls (`CommonRollsPanel.tsx`, store in `commonRolls.ts`). The defaults come from the campaign's [[Game Systems|game system]]: in D&D 5e it only holds *Advantage* (`2d20kh1 + x`) and *Disadvantage* (`2d20kl1 + x`); in [[Draw Steel]] *Edge* (`2d10 + x + 2`) and *Bane* (`2d10 + x - 2`). Changed common rolls are kept. Both pairs keep the bonus of the roll before ([[#Carrying the bonus over]]); more show up once they are added in the editor. The buttons only show the name; the notation appears as a tooltip and in the editor.

Each entry is plain dice notation and is rolled exactly like typed notation: it replaces the current roll and no longer reports to a caller (e.g. the [[Initiative View]]). What the popup is called depends on the entry's **Keep previous name** option:

- **Off** (default for new entries): the roll's **name becomes the title** of the popup ([[#Heading]]), with the roll in words below it (e.g. title *Fireball*, subtitle *8d6*). The character of the roll before is dropped.
- **On** (the default *Advantage* and *Disadvantage* have it): the title and character of the roll before stay, and the roll in words describes the new roll: *Stealth* by *Aria Windrunner* rolled again with advantage reads title *Stealth*, subtitles *Aria Windrunner · Advantage + 5*. When the roll in words doesn't already say the name, the name leads subtitle 2 (*Bless · 1d20 + 1d4 + 5*).

Nothing in the heading repeats itself (ignoring case). The roll history keeps one caption per roll: character, title and the kept name (*Aria Windrunner · Stealth · Advantage*, `captionParts()` in `rollerStore.ts`).

### Editing

The pencil button turns the list into the editor, a framed form in the same place (the roller stays usable next to it): a name (up to 40 characters) and notation per row, a **Keep previous name** checkbox below them, move up/down, remove, **Add roll** (up to 12) and **Reset to defaults**. **Save** checks every row with the [[#Notation]] parser and points at mistakes; **Cancel** discards the changes. Closing the popup also discards an unsaved edit: the popup always opens with the editor closed.

The list is saved **per campaign** in `.dungeon-manager/common-rolls.json` (see [[Campaign Vault]]) and reloaded whenever another campaign is opened. Read-only snapshots keep it in `localStorage` (`dm-common-rolls:<folder name>`); without an open campaign it is kept in this browser (`dm-common-rolls`). Entries in the file that cannot be rolled are skipped; a missing or broken file means the defaults.

```json
{
  "version": 1,
  "rolls": [
    { "label": "Advantage", "notation": "2d20kh1 + x", "keepName": true },
    { "label": "Fireball", "notation": "8d6" }
  ]
}
```

## Simple popup

Rolls on a random table open a reduced popup (`openRoller(…, { simple: true })`, `simple` in the roller store): the title, the dice and the total, the result target note and **Roll again**. The die type, count and modifier controls, *Advanced*, the [[#Common rolls]] panel and the history are left out. Any other roll opens the full popup, and so does every roll with *Always use the full dice popup* on in [[Settings]] (`fullDicePopup`, off by default).

## Natural 20

Only for a roll of **d20s alone**: one group of d20s (`1d20`, `6d20`, `2d20kh1`, advantage, disadvantage, each with or without a constant such as `+ 5`; `isSingleD20Roll()`). Mixed with other dice or other groups (`1d20 + 1d6`, `1d20 + 1d20`) nothing is called out, neither here nor for a natural 1. When a kept d20 shows a 20, the die turns gold (`--color-crit`, see [[Visual Style#Theme tokens]]) with a soft glow, pops and sends out a burst ring, the total turns gold and a **Natural 20!** badge with a star appears. Screen readers hear "natural 20" with the die and the total. A 20 on a dropped die (e.g. disadvantage) does not count. With reduced motion only the colours, glow and badge remain. History entries of such rolls carry a star.

## Natural 1

The quiet counterpart: when a kept d20 shows a 1 (and the roll has no natural 20), the die takes the danger colour (`--color-danger`) and settles with one small sideways shake, the total turns the same colour and a plain dashed **Natural 1** badge appears. No glow, burst or star. Screen readers hear "natural 1". A 1 on a dropped die (e.g. advantage) does not count. With reduced motion only the colours and the badge remain. History entries of such rolls carry a small ×.

## Roll history

With *Roll history* turned on in [[Settings]] (off by default), every revealed roll is added to **Recent rolls**, a collapsible list at the bottom of the popup: caption, notation, kept dice and total, newest first, up to 20 entries (`HISTORY_SIZE`). Changing the modifier of the latest roll updates its entry. *Clear history* empties it. The history survives reloads: the store uses zustand's `persist` middleware and saves only the history and the roll counter in `localStorage` (`dm-roll-history`). It is per browser, not per campaign.

## Pictograms

`DieFace.tsx` draws each die as a flat outline in the style of the [[Icons|icon set]], with the value in the middle: triangle (d4), square (d6), diamond (d8), kite (d10, d100), pentagon (d12), hexagon (d20) and a circle for every other size. Without a value it shows the die name, which the die type picker and the *Custom die* switch use.

## Dice model

| Type (`dice.ts`) | Shape |
| --- | --- |
| `DiceGroup` | `{ count, sides, keep?: { mode: 'highest' \| 'lowest', count } }` |
| `DiceRoll` | `{ groups: DiceGroup[], modifier }` |
| `DiceResult` | `{ dice, groups: { rolls, kept }[], total }` |

`DieSides` is any whole number from 1 to 1000; `DIE_SIDES` lists the standard dice and `isStandardDie()` / `isValidSides()` check sizes.

Helpers: `dice(count, sides, modifier)` and `d20(bonus, 'normal' | 'advantage' | 'disadvantage')` build rolls; `roll(dice, random?)` rolls them (the random source is injectable for tests); `keptDice()` decides which dice count (ties drop the later die); `hasNatural20()` / `hasNatural1()` check a result for a kept 20 / 1 on a d20.

## Code

| File | Contents |
| --- | --- |
| `dice.ts` | Dice model and rolling, see above |
| `notation.ts` | `parseNotation()`, `formatNotation()`, `formatModifier()` (`+3`, `−1`), `describeKeep()`, limits |
| `rollerStore.ts` | zustand store for the popup: open state, dice groups, selected group, result, shuffle timers, history. `openRoller(dice?, label?, onResult?)` is the entry point for other features; `rollCommon(notation, label)` rolls a common roll |
| `commonRolls.ts` | Common rolls: defaults, file format, validation and the per-campaign store |
| `DiceRoller.tsx` | The popup component, mounted once in `App.tsx` |
| `CommonRollsPanel.tsx` | The common rolls side panel and its editor |
| `DieFace.tsx` | Die pictograms |

Only the history (and the roll counter) is saved; the last dice are kept until reload.

## Related
- [[Campaign Vault]]
- [[Settings]]
- [[Stat Sheet View]]
- [[Initiative View]]
- [[Visual Style]]
- [[Icons]]
- [[Text View#Dice rolls]] (roll buttons written in markdown)

## Healing rolls

An attack can be a **healing action** (`healing: true`, [[Stat Sheet Format]]): in edit mode the *heal* toggle of the attack row turns it on and removes its to-hit and damage type (and hides their fields). Its roll button is **green**; the setting *Show the minus sign of healing rolls* ([[Settings]]) draws a − before the dice. Dragging the roll button from an attack list onto a participant or party member heals it ([[Initiative View#Damage and heal buttons]]); dragging an attack (or an item, which makes one) onto the attacks of a sheet outlines them red, a healing action green. **Shift** while dropping an item or attack on the attacks makes the result a healing action.
