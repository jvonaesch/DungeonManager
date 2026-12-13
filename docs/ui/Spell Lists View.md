---
tags: [ui]
---
# Spell Lists View

Back to [[index]] · Shows a [[Spell Lists Format|Spell Lists]] file · Code: `src/features/spell-lists/` (`SpellListsView.tsx`, `spellListEdits.ts`) · Styles: `src/styles/spell-lists.css`, `src/styles/tables.css`

**Experimental.** The tab view of spell lists files: spell lists as cards, built like the [[Random Tables View]] and sharing its card layout. It does not replace the [[Library#Spells|spell library]]. Create a file with the toolbar's **New spell lists** button (`wand` icon, [[Window Layout#Toolbar]]) or **New Spell Lists** in the sidebar's new-file menu.

## Layout

Cards of the [[Random Tables View]] and of this view sit in **columns** at least 300 px wide (CSS `column-width`, every card `break-inside: avoid`): each card sits right under the one above it, so cards of different heights leave **no uneven gaps** (a grid made every row as tall as its tallest card). The cards keep their order from the top of a column to its bottom.

## Cards

- Each card is one list: its name (click to rename), the number of spells, and a `...` menu (*Edit* / *Done editing*, *Add spell*, *Add spell from library*, *Remove list*). The tab's *Edit* mode edits every list; each list also has its own pencil in its menu.
- **View mode**: a spell is a row that opens its details (casting details and the markdown description, one open at a time) with its level on the right and a roll button for its damage ([[Dice Roller]]).
- **Edit mode**: the fields of a spell on a stat sheet (name, level, damage, school, casting time, range, components, duration, concentration, description), folded behind a chevron. **Add spell** and **Add spell from library** (the picker of [[Library]]; the chosen spell is copied into the list) sit at the bottom of the card.
- The `...` button of a spell: save to the campaign or global library, move up / down, remove. It is also the **drag handle** of the spell.

## Moving

Like [[Random Tables View|moving tables]]:

- Drag a spell by its `...` button into a gap of the same list or of another list, also of another spell lists file (open in a second tile). Into another file it is **moved**: the source removes it when the drag ends.
- Drag a card by its head onto another card: onto the middle swaps them, near an edge it goes before or after. Dropped into another spell lists file, the list is moved there.

## In texts

`![[Spells]]` shows the whole file in view mode, `![[Spells#Evocation]]` one list as a card, and `![[Spells#Fire Bolt]]` one single spell in a card. A file with only one list is shown like that list. `[[Spells#Fire Bolt]]` links and the `#` completion take list and spell names; renaming a list or a spell updates the links (see [[Text View#Embeds]]).
