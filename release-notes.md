<!-- release-notes-base: v0.6.3-beta -->
<!--
  Notes of the NEXT release. The tag above is the latest release these notes were started after. Claude sessions: read
  CLAUDE.md ("Release notes") before touching this file. Everything from the line "## Notes
-->
## Notes

### App

- **Phone: the playback bar of an extension (Bard) stays visible and usable while the files popup is open** instead of being covered by it.
- **Cards: while a card is edited, the `...` button is a tick that finishes editing.**
- **Card index files have no Edit / View toggle any more:** each card is edited with its own pencil.
- **Random tables: the die field in edit mode has a dashed frame,** so it is clearly editable.
- **Cards: the bookmark and enlarge buttons are hidden while a card is edited** (everything else keeps its place).
- **Random tables: rolling a table opens a simpler dice popup** with just the roll, the result and *Roll again* (Settings → *Always use the full dice popup* brings the full one back).
- **Dice roller (experimental): type the roll in a text field** at the top, where dice show as chips with a cross; the die buttons and steppers moved to *Advanced*.
- **Random tables: the die button stays level with the first line of a wrapping title.**
- **Dice roller: taller chips in the text input; the group list is gone from Advanced** (the chips do the job), and the die selector sits below the text input as one line that scrolls sideways.
- **Dice roller: two dice separated by a space are read as a plus** (`2d6 1d8` = `2d6 + 1d8`).
- **Dice roller: the add dice button is back, a small plus right of the text input;** the cross of a dice chip is smaller and closer to its text.
- **Dice roller: the plus button adds a d20** (or the game system's own die) and the die kind buttons change the last die of the roll.
- **Dice roller: the dice chips are roomier, use the font of the die buttons, have tighter spaces around the plus signs and show a centred cross only on hover;** right-click a chip to remove it.
- **Dice roller: a *Count* field next to *Advanced* sets how many dice** the current die rolls (3d6 to 4d6).
- **Dice roller: a long roll wraps onto several lines (the popup resizes smoothly with motion enabled, also when more dice are rolled or the Natural 20 line appears), the plus is inserted as soon as you type the next die, and the text uses the font of the chips.** The popup is a little narrower.
- **Dice roller: typing more dice, sides or groups than allowed is blocked right away,** and Enter rolls and moves to *Roll again* so the cursor is gone and Enter rolls again; a plus left at the end is cleared; a typed plus gets spaces around it.
- **Dice roller: a d1 is allowed** (dice now go from 1 to 1000 sides).
- **Dice roller: *Natural 20* and *Natural 1* only show for a roll of d20s alone** (`1d20`, `6d20`, `2d20kh1`, advantage, disadvantage, also with a constant added), not when mixed with other dice.
- **Dice roller: *Roll again* (and Enter) uses what is typed in the dice field,** even if Enter was not pressed in the field first.
- **Dice roller: `ke` keeps the most extreme dice** (furthest from the die's average): `2d20ke1` is an *emphasis roll* (on a tie the better roll counts). Also a new *Extreme* choice under *Sum* in Advanced.
