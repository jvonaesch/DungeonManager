---
tags: [ui]
---
# Dice Roller

Back to [[index]] · Code: `src/features/dice/` · Styles: `src/styles/dice-roller.css`

A popup that rolls dice and shows the result. It opens from the **Roll dice** button (d20 icon) in the [[Window Layout#Toolbar|toolbar]] and from every roll value in the [[Stat Sheet View#Rolling|Stat Sheet View]], which fills in the roll and a caption, and from the roll bonuses in the [[Initiative View#Rolling initiative|Initiative View]], which also takes the total back.

```text
┌─────────────────────────────────┐
│ 1d8 + 2d6 + 3                 × │  notation
│ Aria Windrunner · Longbow       │  caption (+ "Advantage" etc.)
├─────────────────────────────────┤
│       [ 5 ]  +  [ 2 ] [ 6 ]     │  one pictogram per die, per group
│           +3  =  16             │  modifier and total
├─────────────────────────────────┤
│ Roll [1d8 + 2d6 + 3          ]  │  typed notation, Enter rolls
│ [1d8 ×] [2d6 ×]       + Add dice│  dice groups
│ d4 d6 d8 d10 d12 d20 d100       │  die type of the selected group
│ Dice − 2 +       Modifier − +3 +│
│ + Advanced                      │  keep highest / lowest
├─────────────────────────────────┤
│ Enter to roll again [Roll again]│
├─────────────────────────────────┤
│ › Recent rolls (4)              │  optional history
└─────────────────────────────────┘
```

## Behaviour

- **Opening rolls immediately.** The popup is a native `<dialog>` like [[Settings]]; it closes with ×, `Esc` or a click on the backdrop. It scrolls when the window is short.
- **Shuffle.** By default the numbers shuffle for about half a second (`SHUFFLE_MS` = 500 ms, new random faces every 50 ms) and then stop on the result. The dice wobble slightly while shuffling and settle with a small "landing" scale.
- **Keep rolling until stopped.** With *Keep rolling until stopped* on in [[Settings]], the shuffle has no time limit: the footer shows a **Stop** button and the hint "Enter to stop". Pressing either reveals the result.
- The result is decided the moment the roll starts; the shuffle only shows random faces. The shuffling numbers are hidden from screen readers and the total is an `aria-live` region, so only the final result is announced.
- **No shuffle when motion is reduced** or when *Animate dice rolls* is off in [[Settings]]: the result appears at once (this also overrides *Keep rolling*). The check (`shuffleEnabled()` in `rollerStore.ts`) uses `resolvePreferences()`, so both the in-app motion setting and the OS `prefers-reduced-motion` count. CSS animations are switched off too, see [[Visual Style#Accessibility]].
- **Roll again** with the button or `Enter` anywhere in the popup. `Enter` during a shuffle stops it early and reveals the result.
- **Changing the dice**: picking a die type, changing the number of dice (1–20) or the keep rule rolls again; changing the modifier (−99 to +99) only updates the total.

## Results for the caller

`openRoller()` takes an optional `onResult(total)` callback. It is called when the result is revealed (after the shuffle, or at once without it), and again for every reroll or modifier change in the popup until another roll is opened or notation is typed. A `target` note on the callback (e.g. *Entered as initiative*) is shown under the caption, so it is clear where the total goes. The [[Initiative View#Rolling initiative]] uses this.

## Notation

`parseNotation()` in `notation.ts` reads typed rolls (the **Roll** field; Enter rolls it, mistakes are explained below the field). Case and spaces don't matter.

| Input | Meaning |
| --- | --- |
| `2d6+3`, `d20 - 1` | Dice plus or minus a modifier (`d20` = `1d20`) |
| `1d8 + 2d6 + 1` | Mixed dice in one roll |
| `4d6kh3`, `2d20kl1`, `2d20k` | Keep the highest / lowest *n* dice (`k` = `kh`, no number = 1) |
| `4d6dl1`, `5d10dh2` | Drop the lowest / highest *n* dice |
| `adv`, `dis`, `d20 adv`, `1d20 disadvantage` | Advantage / disadvantage: `2d20kh1` / `2d20kl1` |
| `d%` | `1d100` |

Limits: dice d4, d6, d8, d10, d12, d20, d100; 1–20 dice per group; up to 6 groups; modifier −99 to +99. Dice cannot be subtracted. `formatNotation()` writes rolls back in the same notation (`1d8 + 4d6kh3 − 1`, with a typographic minus).

## Mixed dice

A roll is a list of **dice groups** plus one modifier. The chips under the Roll field show the groups; click one to select it, × removes it, **Add dice** adds a `1d6` group. The die type picker, the *Dice* stepper and the advanced options act on the selected group. Groups are separated by a `+` in the result.

## Advanced: keep highest or lowest

The **Advanced** toggle (plus icon) reveals:

- **Sum: All / Highest / Lowest**: sum only the *k* highest or lowest dice of the selected group. Choosing Highest or Lowest with one die switches to two dice.
- **Keep** stepper: *k*, from 1 to one less than the number of dice.
- **Advantage / Disadvantage** shortcuts: set the group to `2d20` keeping the highest / lowest one.

Dropped dice are shown faded and announced as "dropped". The caption names the rule ("Advantage", "Keep highest 3"). The panel opens by itself when the selected group already has a rule.

## Roll history

With *Roll history* on in [[Settings]] (default), every revealed roll is added to **Recent rolls**, a collapsible list at the bottom of the popup: caption, notation, kept dice and total, newest first, up to 20 entries (`HISTORY_SIZE`). Changing the modifier of the latest roll updates its entry. *Clear history* empties it. The history is kept in memory only and is gone after a reload.

## Pictograms

`DieFace.tsx` draws each die as a flat outline in the style of the [[Icons|icon set]], with the value in the middle: triangle (d4), square (d6), diamond (d8), kite (d10, d100), pentagon (d12), hexagon (d20). Without a value it shows the die name, which the die type picker uses.

## Dice model

| Type (`dice.ts`) | Shape |
| --- | --- |
| `DiceGroup` | `{ count, sides, keep?: { mode: 'highest' \| 'lowest', count } }` |
| `DiceRoll` | `{ groups: DiceGroup[], modifier }` |
| `DiceResult` | `{ dice, groups: { rolls, kept }[], total }` |

Helpers: `dice(count, sides, modifier)` and `d20(bonus, 'normal' | 'advantage' | 'disadvantage')` build rolls; `roll(dice, random?)` rolls them (the random source is injectable for tests); `keptDice()` decides which dice count (ties drop the later die).

## Code

| File | Contents |
| --- | --- |
| `dice.ts` | Dice model and rolling, see above |
| `notation.ts` | `parseNotation()`, `formatNotation()`, `formatModifier()` (`+3`, `−1`), `describeKeep()`, limits |
| `rollerStore.ts` | zustand store for the popup: open state, dice groups, selected group, result, shuffle timers, history. `openRoller(dice?, label?, onResult?)` is the entry point for other features |
| `DiceRoller.tsx` | The popup component, mounted once in `App.tsx` |
| `DieFace.tsx` | Die pictograms |

The roller state is not saved; the last dice and the history are kept until reload.

## Related
- [[Settings]]
- [[Stat Sheet View]]
- [[Initiative View]]
- [[Visual Style]]
- [[Icons]]
