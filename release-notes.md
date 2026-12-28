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
- **Random tables: the die field in edit mode is a thick dashed frame on a transparent background, with frame, dice icon and text in one colour,** so it is clearly an input.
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
- **Stat sheet: the hit points tile has a bar** under the numbers, the same as on initiative and party cards.
- **Enlarged cards use the library popup layout:** an enlarged feature, item or spell card opens large and an enlarged random table can be rolled in its popup.
- **Popups: the icon next to a title stays level with its first row, and the *(campaign library)* note moves under the title when there is no room beside it.**
- **Random tables: a row that is just a link no longer shows the icon of its file type** (the icon that shows and rolls a linked table stays).
- **Saving a card to the library from its bookmark now links it right away,** for features, items, spells and random tables in a card index (as the menu already did).
- **Random table cards: the link icon of a linked table sits left of the roll button.**
- **Random tables: the random table popup has its roll button in the header and the table fills the whole popup; switching a table card between view and edit mode no longer moves the die by a pixel.**
- **Cards: the bookmark button is gone; saving a card to the library is in a *Library* submenu of its `...` and right-click menu** (it still links the card to the saved entry).
- **Initiative: the roll initiative button no longer gets a thin outline on hover.**
- **Random tables: the roll button turns blue on hover; the die field in edit mode stays gray.**
- **Random tables: with motion enabled, switching a table card between view and edit mode fades the roll button and the die field into each other.**
- **Popups resize smoothly with motion enabled,** e.g. an enlarged random table growing when its roll result shows.
- **Hover previews on linked names:** characters in the initiative, party and card index preview their stat sheet on hover.
- **Dice roller:** the Advanced panel only opens when you click it, not when a roll with keep or a custom die is typed.
- Card heads: icons and buttons are centred with the first line of the title, whatever its font.
- Item cards: stats and tags sit together in one slightly darker rounded box.
- Item cards: pills past the second row fold behind a fade with *Show more*.
- Cards resize smoothly when edit mode changes their height (with motion enabled).
- Edit-only widgets (item field toggles, feature source, table row remove button) enlarge in and shrink out when you switch modes, with motion enabled.
