# Popup

Back to [[index]] · Code: `src/app/dialogs/Popup.tsx` · Styles: `.popup` in `src/styles/global.css`

A generic large modal dialog: title, close button (×, Esc or a click on the backdrop) and any content. It is rendered into `<body>` so the styles of where it is opened don't reach it. Use it to enlarge something that lives in a tile; content that is shown both inline and in the popup stays in sync when both read the same state.

`maximised` makes it fill almost the whole window (`.popup--maximised`), used by the [[Library Links#The card|library entry card]].

Used by the notes of a stat sheet ([[Stat Sheet View#Notes]]).
