<!-- release-notes-base: v0.6.4-beta -->
<!--
  Notes of the NEXT release. The tag above is the latest release these notes were started after. Claude sessions: read
  CLAUDE.md ("Release notes") before touching this file. Everything below the heading line that follows this comment
  is the release text. To reset the file, keep these lines (the comment and that heading, which stays a real heading)
  and replace only what comes after the heading.
-->
## Notes

### Settings

- **Smooth resizing and fading work in the installed/web builds again**: they were practically invisible outside development mode. *Motion* is also *Full* by default now (it followed the system setting, which many desktop and Android devices turn off); choose *System* to follow the device again.

### Cards

- **Saving a card to the library is in a *Library* submenu of its `...` and right-click menu** (the bookmark button is gone); it links the card to the saved entry right away (features, items, spells, random tables).
- **Enlarged cards use the library popup layout:** an enlarged feature, item or spell card opens large, and an enlarged random table can be rolled in its popup.
- **Card heads:** icons, buttons and the gray link chain of a linked card are centred with the first line of the title, whatever its font; the chain sits at the end of the title's last line.
- **Cards (including initiative and party cards) resize smoothly whenever their height changes, and widgets that only exist in one mode or state enlarge in and shrink out** (item field toggles, the source of a feature, the edit tools of initiative and party cards, the *Rolled* line of a random table, the concentration and death save hints of initiative; with motion enabled).
- **Hover previews on linked names:** characters in the initiative, party and card index preview their stat sheet on hover, and a preview stays open while the pointer is on it, even when something scrolls or moves under it.

### Items

- **Item cards show their stats and tags together in one slightly darker, rounded box;** pills past the second row fold behind a fade with *Show more*.

### Random tables

- **The die field in edit mode is a thick dashed frame on a transparent background,** with frame, dice icon and text in one colour and gray on hover; in view mode the roll button turns blue on hover, and with motion enabled the two fade into each other.
- **The random table popup has its roll button in the header and the table fills the whole popup;** switching a card between view and edit mode no longer moves the die.
- **A row that is just a link no longer shows the icon of its file type** (the icon that shows and rolls a linked table stays).
- **Row numbers are level with the first line of the entry, with more space to the text,** and nothing moves or rewraps when the edit crosses appear or disappear (their room is always kept).

### Stat sheet, initiative and party

- **Party: the up / down arrows are gone** (drag a card or use *Move up* / *Move down* in its menu), **all cards of a row are as tall as the tallest one,** and they no longer keep resizing when edit mode is entered.
- **Party: the corner button of a member card is the `...` menu** (a check while the card is edited, like the other cards), and **the menu follows the card layout:** *Link to stat sheet* (a file or sheet with the member's name, with a warning before card data is overwritten) under *Edit*, and the save-to-library entries in a *Library* submenu.
- **Initiative and party: the open spell, feature, item, attack or resource list closes when another button of the card is pressed** (e.g. add a status effect), so it no longer covers what that opens.
- **Stat sheet: the hit points tile has a bar** under the numbers, the same as on initiative and party cards.
- **Initiative: the roll initiative button no longer gets a thin outline on hover.**

### Popups

- **The icon next to a popup title stays level with its first row, and the *(campaign library)* note moves under the title when there is no room beside it.**
- **Popups resize smoothly with motion enabled,** e.g. an enlarged random table growing when its roll result shows.

### Dice roller

- **The roll is typed in a text field at the top,** where dice show as roomy chips in the font of the die buttons; a cross that appears on hover (or a right-click, *Remove*) removes one. Below it sit the die selector (one line that scrolls sideways) and a *Count* field next to *Advanced*; the plus button right of the field adds a d20 (or the game system's own die), and the die buttons change the last die of the roll.
- **Typing is forgiving:** two dice separated by a space read as a plus, the plus and its spaces are inserted as soon as you type the next die, more dice, sides or groups than allowed are blocked right away (dice go from d1 to d1000), and a long roll wraps onto several lines.
- **Enter rolls and moves to *Roll again*,** which also rolls what is typed in the field; a dangling plus is cleared. Keep modes include `ke` (keep the most extreme; `2d20ke1` is an *emphasis roll*, ties go to the better roll), also under *Sum* → *Extreme*. *Natural 20* and *Natural 1* only show for rolls of d20s alone.
- **The popup is narrower and resizes smoothly** (with motion enabled) when the text wraps, more dice are rolled or the Natural 20 line appears. The *Advanced* panel only opens when you click it, never because a roll uses keep or a custom die.
