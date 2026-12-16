<!-- release-notes-base: v0.4.6-beta -->
<!--
  Notes of the NEXT release. The tag above is the latest release these notes were started after. Claude sessions: read
  CLAUDE.md ("Release notes") before touching this file. Everything from the line "## Notes" down is published as the
  release text, so keep it user-facing, short and free of internals.
-->

## Notes

### Cards, stat sheets and items

- **Spending buttons.** Action resources named in SRD and Open5e text (action, bonus action, reaction, …) become buttons that spend that resource, on sheets, cards, initiative and party lists. Used-up buttons are greyed out, casting times are buttons too.
- **Items.** Imported SRD and Open5e items keep their text however they are imported (library button, SRD search, dragging, card index), damage and properties (properties also become tags, and a *finesse* tag adds the finesse rule). Dice in the prose become roll buttons. Items have their own list in the button bar, and item files can be linked from an item.
- **Attack rolls.** Add an attack roll from an item or spell menu, or drop an item on the Attacks card. When the proficiency is unclear a popup asks (default setting), and the program's guess is the default answer. Martial Weapons count as proficiency with every martial weapon.
- **Spell attacks and the attack list** on initiative and party cards, plus a View submenu.
- **Hit dice** are rows of `x/y dz` on the sheet. A short rest opens one popup for a sheet or a whole party: per character a health bar and one blue dice button per die size that rolls in the dice popup and heals right away (the dice are spent on the sheet at once). A long rest gives back half of the hit dice.
- **Dice roller:** a natural 1 is marked, like the natural 20.
- **Status effects** can be removed automatically once their rounds are over (setting).
- **Saving throws** can be set by hand.
- **Item rows** on the sheet are one line with a chevron for details; linked spells can be edited at their source from the sheet.
- **Item menus** offer one link option with File/Library submenus and name the matching proficiency; the hide toggles on an item field keep the value.
- Card buttons (save to library, enlarge, menu) stay at the top when a card title wraps onto several lines.
- Hovering the chain icon of a linked feature, spell or item says what it is linked to and whether it follows the source.
- **Create file from the library:** right-click an item or stat sheet in the library (campaign, global or SRD results), or use the button in its popup. The separate toolbar *Add from library* button is gone: the Library button does it.
- **Add to card index:** right-click a spell, feature, item, table or stat sheet in the library (or an SRD result) to add it to a card index, linked to its library entry; with many card indexes a search popup opens.
- The *Reset example campaign* setting is a button in the style of the options.
- Attack rows align their damage type in its own column, bar icons no longer leave gaps, and the attack icon is a double-sided battleaxe.
- Fixed a stat sheet turning invalid after linking a feature to a feature card.

### Notes and editing

- **Hover previews** of linked cards and files; they scroll, and stay open while enlarged.
- **Right-click editing** of single spells, features and attacks, and "add new" from the same menu.
- **Typing helpers:** `*`, `_`, `(`, `[`, `{` wrap a selection or write their counterpart; typing a closer steps over an existing one.
- **Tables** are always drawn as tables, the cursor stays out of them, and several cells can be selected to delete or copy.
- **Task checkboxes** can be ticked in the reading view.
- **Pictures and tags** of a note: set them from the header (`image:` and `tags:` in the front matter), optionally show the whole front matter as a table (setting).
- Several embedded cards on one line sit next to each other when there is room.
- Pressing Delete on selected table cells removes whole rows, columns or the whole table when the selection covers them.
- Tables and the cursor: the cursor never rests on a table (Left and Right step over it), typing or pasting next to a table lands in its own paragraph, and Backspace or Delete can no longer swallow the line below a table or delete the table.
- Pasting a table right after another keeps them separate, and links like `[[page|text]]` work inside table cells.
- Inline markdown in the library and SRD search previews.
- Clicking a linked feature, spell or item scrolls to its card and highlights it.

### App

- **Settings search** and **colour themes**; settings are grouped by sub-topic (with a clickable topic index on the left of the dialog in wide windows), and the dialog no longer shows a second scroll bar.
- The sidebar supports keyboard multi-select and middle-click to open in the background.
- The example campaign is up to date: library spells, item stats and tags, spending keywords and a checklist of things to try.
- **Text.** Ctrl+Z / Ctrl+Y work while a table or a table cell has the focus. The add row / column buttons of a table float over the text (shown only while the pointer is on them), so text can sit closer to a table. Links inside hover previews show previews too; hover previews no longer have an enlarge button.
- Cards have more padding.
- Choosing a link suggestion after typing `[[` over a selected word now replaces the word cleanly.
- In the attack lists of initiative and party, drag an attack's damage button onto a card to roll the damage and apply it to that target.
- Healing spells such as Cure Wounds label their roll as healing, not damage,.
- **Healing actions.** A toggle on an attack makes it a healing action (green roll, no to-hit or damage type); *Add attack/healing* adds either, Shift-dropping an item or attack onto the attacks, or right-clicking a spell with dice and choosing *Player action from spell › Healing action*, makes a healing action, and dragging a healing roll onto a target heals it. A setting shows a minus sign before healing rolls.
- An attack's to-hit can be left empty (no attack roll button; 0 still shows one), new attacks start without one, and the damage field of an attack being edited is wide enough to read.
- Rolling a hit die on a sheet heals the character and uses that die up (a setting turns off the spending); a used up row is greyed out and still rolls, but heals nothing; at full hit points no die is used.
- Files made with *From library* are linked to their library entry, and so are files dragged out of the library into the file tree (hold Ctrl / Cmd to copy). Spells and tables can be dropped there too and become a spell list or tables file, and SRD search results (equipment, spells, creatures) become unlinked local files.
- Imported SRD creatures get the full text of their spells, and their legendary actions per round become a resource.
- Random table cards of a card index can be linked to library tables (chain icon opens the entry), and table names accept inline markdown such as strikethrough and links.
