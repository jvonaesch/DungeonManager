---
tags: [ui]
---
# Dice Roller

Back to [[index]] · Code: `src/features/dice/` · Styles: `src/styles/dice-roller.css`

A popup that rolls dice and shows the result. Today it opens from the **Roll dice** button (d20 icon) in the [[Window Layout#Toolbar|toolbar]]. Later, clicking any roll value in the [[Stat Sheet View]] (and the [[Initiative View]]) opens it with that roll filled in (Status: planned, Phase 5).

```text
┌─────────────────────────────────┐
│ 2d6 + 3                       × │  notation (+ optional caption)
├─────────────────────────────────┤
│          [ 4 ]  [ 6 ]           │  one pictogram per die
│           +3  =  13             │  modifier and total
├─────────────────────────────────┤
│ d4 d6 d8 d10 d12 d20 d100       │  die type
│ Dice − 2 +       Modifier − +3 +│
├─────────────────────────────────┤
│ Enter to roll again [Roll again]│
└─────────────────────────────────┘
```

## Behaviour

- **Opening rolls immediately.** The popup is a native `<dialog>` like [[Settings]]; it closes with ×, `Esc` or a click on the backdrop.
- **Shuffle.** By default the numbers shuffle for about half a second (`SHUFFLE_MS` = 500 ms, new random faces every 50 ms) and then stop on the result. The dice wobble slightly while shuffling and settle with a small "landing" scale.
- The result is decided the moment the roll starts; the shuffle only shows random faces. The shuffling numbers are hidden from screen readers and the total is an `aria-live` region, so only the final result is announced.
- **No shuffle when motion is reduced** or when *Animate dice rolls* is off in [[Settings]]: the result appears at once. The check (`shuffleEnabled()` in `rollerStore.ts`) uses `resolvePreferences()`, so both the in-app motion setting and the OS `prefers-reduced-motion` count. CSS animations are switched off too, see [[Visual Style#Accessibility]].
- **Roll again** with the button or `Enter` anywhere in the popup. `Enter` during a shuffle stops it early and reveals the result.
- **Changing the dice**: picking a die type or changing the number of dice (1–20) rolls again; changing the modifier (−99 to +99) only updates the total.


## Pictograms

`DieFace.tsx` draws each die as a flat outline in the style of the [[Icons|icon set]], with the value in the middle: triangle (d4), square (d6), diamond (d8), kite (d10, d100), pentagon (d12), hexagon (d20). Without a value it shows the die name, which the die type picker uses.

## Code

| File | Contents |
| --- | --- |
| `dice.ts` | `roll({ count, sides, modifier })` returns the individual rolls and total; the random source is injectable for tests |
| `notation.ts` | `formatNotation()` (`2d6 + 3`), `formatModifier()` (`+3`), the list of die types |
| `rollerStore.ts` | zustand store for the popup: open state, dice, result, shuffle timers. `openRoller(dice?, label?)` is the entry point for other features |
| `DiceRoller.tsx` | The popup component, mounted once in `App.tsx` |
| `DieFace.tsx` | Die pictograms |

The roller state is not saved; the last dice are kept until reload.

## Planned

- **Keep rolling until stopped** (Status: planned): an option in [[Settings]] so the numbers keep shuffling until `Enter` or a **Stop** button is pressed, instead of stopping after half a second. The store already has `stop()`; the option would skip the timeout and show the Stop button while shuffling.
- Notation parser (`2d6+3`, `1d20` with advantage/disadvantage) and a text field for it.
- Rolls opened from the [[Stat Sheet View]] with a caption (e.g. "Goblin · Stealth").
- Mixed dice in one roll (e.g. `1d8 + 2d6`).
- Optional roll history.

## Related
- [[Settings]]
- [[Stat Sheet View]]
- [[Visual Style]]
- [[Icons]]
