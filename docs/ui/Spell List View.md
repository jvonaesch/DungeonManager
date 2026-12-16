---
tags: [ui]
---
# Spell List View

Back to [[index]] · Shows a [[Spell List Format|Spell List]] file · Code: `src/features/spell-list/` (`SpellListView.tsx`, `spellListEdits.ts`) · Styles: `src/styles/spell-list.css`, `src/styles/tables.css`

**Deprecated: this view gets no new features.** Spell list files stay supported, but there are no buttons or menu entries to create new ones any more (use a [[Card Index View|card index]], which holds spells too). The tab view of spell list files: **the whole file is one spell list, and each spell is a card**, built like the [[Random Tables View]] (file with table cards) and sharing its card layout. It does not replace the [[Library#Spells|spell library]]. 

## Layout

Cards of this view and of the [[Random Tables View]] sit in **columns** at least 300 px wide (CSS `column-width`, every card `break-inside: avoid`): each card sits right under the one above it, so cards of different heights leave **no uneven gaps** (a grid made every row as tall as its tallest card). `flex-wrap` would not do: it also lines the cards up in rows. The cards keep their order from the top of a column to its bottom.

## Cards

- The head of a card: the spell's name (a link when the spell is linked; otherwise click to rename; a spell linked to the library or a file shows it as a link that opens the library's edit popup, see [[Library Links#The name is a link]]), its level, save to library (bookmark), and a `...` menu (*Edit* / *Done editing*, the link options of [[Spell Links]], *Move up / down*, *Remove spell*).
- **Right-click** on a card opens the `...` menu's options followed by the library entries (see [[Card Index View#Right-click]]).
- **View mode**: the damage as a roll button ([[Dice Roller]]), the casting details and the markdown description.  A long description scrolls inside the card (`.spell-list__description`, 16em).
- **Edit mode** (the tab's, or the card's own pencil in its menu): the fields of a spell on a stat sheet. A spell that updates from its source ([[Spell Links]]) is read-only.
- **Add spell** and **Add from library** (the spell picker of [[Library]]; the chosen spell is copied into the list) sit below the cards.

## Moving

Like [[Random Tables View|moving tables]]:

- Drag a card by its head onto another card: onto the middle swaps them, near an edge it goes before or after. Dropped into another spell list file (a second tile), the spell is **moved**: the source removes it when the drag ends.
- **Between a list and a stat sheet**: drag a card onto the Spellcasting card of a stat sheet in edit mode to add the spell there, **linked** to the card. Drag a spell of a sheet (by its `...` button) onto a spell list: it is copied into the list and the sheet's spell then links to it. See [[Spell Links]].

## In texts

`![[Wizard spells]]` shows the whole file in view mode, `![[Wizard spells#Fire Bolt]]` one spell as a card; a file with only one spell is shown like that card. `[[Wizard spells#Fire Bolt]]` links and the `#` completion take spell names; renaming a spell updates the links (see [[Text View#Embeds]]).

Following a `[[Wizard spells#Fire Bolt|Fire Bolt]]` link scrolls to the spell's card and lets it flash ([[Text View#Links]]).

## Enlarging

Every spell card has an **Enlarge** button (`expand` icon) in its head that shows the spell in a [[Popup]]. The popup has an icon-only **Edit / Done editing** button in its header (library-style read view, editable fields in edit mode) (not when the whole file is in edit mode) that toggles the same edit state as the card, so the spell can be edited enlarged. See [[Card Index View]].

**Damage or healing:** a spell stores one roll (`damage`). It is labelled *healing* (library row, dice popup caption, field name) when the description restores hit points and mentions no damage (`spellRollKind()` in `spellLibrary.ts`); the label only (attacks made from spells keep their dice as written).
