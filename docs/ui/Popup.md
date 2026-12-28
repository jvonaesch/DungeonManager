# Popup

Back to [[index]] · Code: `src/app/dialogs/Popup.tsx` · Styles: `.popup` in `src/styles/global.css`

A generic large modal dialog: title, close button (×, Esc or a click on the backdrop) and any content. It is rendered into `<body>` so the styles of where it is opened don't reach it. Use it to enlarge something that lives in a tile; content that is shown both inline and in the popup stays in sync when both read the same state.

`titleField` turns the title into an input (value, change handler, label), used by the library entry editor for the entry's name.

`titleIcon` shows a small icon left of the title, level with the **first row** of the title (centred on it, also when the title wraps onto more rows): `cards` on enlarged cards and embeds ([[Card Index View]], [[Spell List View]]), `book` on [[Library]] entry popups, so the two kinds are easy to tell apart. `titleNote` (e.g. *(campaign library)*) sits behind the title and wraps to a line **under** it when there is not enough room beside it.

`footer` pins buttons (save, cancel, add…) to the bottom, below the scrolling body (`.popup__footer`); used by the [[Library]] entry popups and the [[SRD Import]] result popups.

`headerActions` puts buttons in the header next to the close button, e.g. the Edit toggle of an enlarged card ([[Card Index View]], [[Spell List View]]).

`maximised` makes it fill almost the whole window (`.popup--maximised`), used by the [[Library Links#The card|library entry card]]. `fit` makes it only as large as its content, without the body's minimum height (`.popup--fit`); the library card of a random table uses it. Its width is generous (up to 44rem, less on a narrow window) and the table card inside fills it, so popup and table always match: both wide when there is room, both slim when there is not. The edit popup of a table has the same size behaviour. `narrow` (`.popup--narrow`, implies `fit`) makes it as wide as its content too, up to 30rem, for small forms such as the short rest popup of [[Stat Sheet View#Hit dice]].

Used by the notes of a stat sheet ([[Stat Sheet View#Notes]]).

**Smooth resizing.** With motion enabled a popup that changes height because its content does (a random table showing its roll result, a field wrapping onto another line) animates from the old height to the new one instead of jumping. It is one hook, `useSmoothHeight()` (`app/dialogs/useSmoothHeight.ts`), used on the popup's dialog element in `Popup` (so every popup has it), in the library dialog and, on its text field and result area, in the [[Dice Roller]]. Scrollbars that are not needed at the final size are hidden while it runs, so none flashes up and vanishes; needed ones stay. It does nothing with reduced motion (`--duration` is 0 then). The cards of a card index, random tables and spell lists use the same hook on the card, so switching a card into edit mode (or anything else that changes its height) animates it too. Dialogs that are not built on `Popup` (settings, confirm, command palette, SRD and creature source dialogs, the portrait lightbox) don't use it.

**Mode-only widgets.** A widget that exists only in edit (or only in view) mode and has no counterpart in the other mode (the field toggles of an item card, the source field of a feature card, the remove button of a table row) is wrapped in `Reveal` (`app/dialogs/Reveal.tsx`): with motion enabled it enlarges in and shrinks out (size, margin, opacity, scale) and is removed afterwards; without motion it appears and goes at once. Its closed state has the layout of no widget at all (the flex gap it would leave is taken back with a negative margin) and its open state is exactly the natural layout, so nothing jumps before or after. A box that animates its height (`useSmoothHeight`) leaves such animations alone and follows them. Widgets that have a counterpart in the other mode (the dice button and the die field of a random table) are not wrapped: they swap, and only widgets that change just their colours don't need any of this. See [[index]].
