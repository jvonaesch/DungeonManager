<!-- release-notes-base: v0.6.0-beta -->
<!--
  Notes of the NEXT release. The tag above is the latest release these notes were started after. Claude sessions: read
  CLAUDE.md ("Release notes") before touching this file. Everything from the line "## Notes" down is published as the
  release text, so keep it user-facing, short and free of internals.
-->

## Notes

### App

- **Extensions** can add toolbar buttons, tabs, a bar across the bottom of the window and commands for Ctrl+P, and bring their own icons for their buttons, menus and commands.
- **Re-importing an extension** updates it right away, also with the same version; going back to an older version still asks. First-party extensions (Draw Steel) keep asking before a file replaces them.
- **Command palette.** Ctrl+P (Cmd+P) opens a searchable list of commands instead of the browser's print dialog. *Print or save as PDF* prints the open document, of any type (text files as they read in view mode); a card that doesn't fit on a page moves to the next one whole, stat sheets print in two columns with smaller cards moved up into free space, buttons, add rows and empty notes are left out, number fields show as plain numbers, and equipment quantities line up on the right. Choose *Save as PDF* in the print dialog to get a PDF.
- **Quick open in the command palette.** Ctrl+P finds your files as you type and shows recent files and *Reopen closed tab* first. Start with `>` for commands only, `@` for files, `#` to search your library and the SRD or Steel Compendium (a creature becomes a new stat sheet), `/` to roll dice or pick a saved common roll. New commands: create files, close, split and move tabs, switch campaign, next/previous turn and roll initiative, export and duplicate a file.
- **Backlinks.** A right sidebar lists the files that link to the open document; show it with the button in the top right tile, the command palette or a right-click in a document (a popup on phones).
- **Document menu.** Right-clicking empty space in a document opens a menu with the command palette and the backlinks.
- **Adding participants and party members.** A new add card with a switch *From library* / *From file* / *Ad hoc*, a quantity and an *Add n* button. *From library* picks from your saved stat sheets, the SRD (or the game system's creature source, such as the Steel Compendium) and your campaign files, or takes a typed name; *From file* takes a file dropped from the sidebar (not on phones) or a typed path; *Ad hoc* just needs a name. The name and path fields suggest matches in a dropdown (arrow keys to choose, Tab completes). The separate *From SRD…* buttons are gone.
- SRD creatures added to an initiative or party, from the add card or dropped on it, follow the setting *Dragging SRD entries into files* (a linked stat sheet file, copies, or saved to the campaign library and added as copies) instead of always asking; when it asks, the popup offers the library too and *Always do this* sets the setting.
- Initiative: click a participant's portrait to give them the turn (e.g. when someone acts out of order); Shift+click enlarges the portrait.
- Initiative: on the next or previous turn, the active card scrolls to the middle of the tile instead of the top, so its neighbours stay in view.
- Initiative and party cards: the right-click menu has *Edit* and *Remove* next to each other (*Remove from initiative* is new on initiative cards).
- Initiative and party: cards scrolling past no longer show their frame beside the sticky header.
- Dragging something to the edge of a tile, the sidebar or a list scrolls it in that direction.
- Cyber theme, light mode: soft light yellow surfaces with saturated yellow blocks instead of pink ones, pink accents, and slightly calmer cyan.
