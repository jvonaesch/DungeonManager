# Popup

Back to [[index]] · Code: `src/app/dialogs/Popup.tsx` · Styles: `.popup` in `src/styles/global.css`

A generic large modal dialog: title, close button (×, Esc or a click on the backdrop) and any content. It is rendered into `<body>` so the styles of where it is opened don't reach it. Use it to enlarge something that lives in a tile; content that is shown both inline and in the popup stays in sync when both read the same state.

`titleField` turns the title into an input (value, change handler, label), used by the library entry editor for the entry's name.

`titleIcon` shows a small icon left of the title, vertically centred with the text: `cards` on enlarged cards and embeds ([[Card Index View]], [[Spell List View]]), `book` on [[Library]] entry popups, so the two kinds are easy to tell apart.

`footer` pins buttons (save, cancel, add…) to the bottom, below the scrolling body (`.popup__footer`); used by the [[Library]] entry popups and the [[SRD Import]] result popups.

`headerActions` puts buttons in the header next to the close button, e.g. the Edit toggle of an enlarged card ([[Card Index View]], [[Spell List View]]).

`maximised` makes it fill almost the whole window (`.popup--maximised`), used by the [[Library Links#The card|library entry card]]. `fit` makes it only as large as its content, without the body's minimum height (`.popup--fit`); the library card of a random table uses it. Its width is generous (up to 44rem, less on a narrow window) and the table card inside fills it, so popup and table always match: both wide when there is room, both slim when there is not. The edit popup of a table has the same size behaviour. `narrow` (`.popup--narrow`, implies `fit`) makes it as wide as its content too, up to 30rem, for small forms such as the short rest popup of [[Stat Sheet View#Hit dice]].

Used by the notes of a stat sheet ([[Stat Sheet View#Notes]]).
