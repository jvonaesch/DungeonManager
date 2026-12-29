---
tags: [ui]
---
# Party View

Back to [[index]] · Shows a [[Party Format|Party]] · Code: `src/features/party/` · Styles: `src/styles/party.css`

The tab view of party files: one card per member with what matters between fights, and rests for the whole group. Create a party with **New Party** in the sidebar's new-file menu or a folder's context menu ([[Window Layout#Sidebar]]).

```text
┌──────────────────────────────────────────────────────────────┐
│ The Party                          [⌛ Short rest] [☾ Long rest] │
│ 2 members                                                      │
├──────────────────────────────┬───────────────────────────────┤
│ (A) Aria Windrunner 🔗 [⛉15] 🗑│ (T) Torch bearer ✒   [⛉11]  🗑 │
│                               │                                │
│ Character · Level 3 · Half-Elf│ ♡ [ 8 ] / 8  Temp [0]             │
│ ♡ [24] / 28  Temp [0]            │ ▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬            │
│ ▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬            │ ⚗                              │
│ ⚗                             │                                │
│ Spells                        │                                │
│ Concentration [None]          │                                │
│ Level 1  ■■■                  │                                │
└──────────────────────────────┴───────────────────────────────┘
```

The header (party name, member count, rest buttons) is **sticky**: it stays at the top of the tile while the member cards scroll underneath it, like the encounter bar in the [[Initiative View#Layout]], with the same side shadow that hides card frames scrolling past beside it.

> [!tip] Right-click
> A right-click on a member card follows the layout of the [[Card Index View#Right-click|card index]] ([[Library Links#Right-click menu]]): *Edit* (*Done editing*), then the link options, *Move up / down*, *Remove from party* and *View*. An unlinked member whose name is the file name of a stat sheet of the campaign, or the name of the sheet in a file (`findSheetByName()`), gets *Link to stat sheet “name”* right under *Edit* (a character syncs with the sheet, a creature keeps its own HP); it goes away once linked. When the card's own values differ from the sheet's (name, hit points, conditions and concentration of a character, armor class), a popup *Overwrite card data?* names what is replaced first (`overwrittenByLink()`); a linked member has a *Linked to “file” (stat sheet)* submenu with the sync switch (*Sync HP and conditions with the sheet* / *Keep own HP and conditions*, named after what it does, like the checkbox in edit mode; un-syncing keeps the values as they are), *Open stat sheet*, *Unlink* and, for a linked sheet, the save-to-library entries. Members never link to library entries (`memberLinks.ts`).

## Member cards

The cards use the same parts and the same background (`--color-surface-raised`) as the [[Initiative View]] turn order (`CombatantParts.tsx`):

- **Header**: the portrait (or initial) of the linked sheet, which enlarges on click like everywhere ([[Stat Sheet View#Portrait]]), the name (a button that opens the sheet as a tab, in another tile if there is one, otherwise next to the party's tab; it never creates a new tile), the icon after the name (synced, copy or ad hoc, explained in its hover text, see [[Initiative View#Link icon]]) or a line saying *Sheet not found*, the **AC** with a shield on its own frame (there are no up / down arrows: reorder by dragging a card or with *Move up* / *Move down* in its menu).
- The sheet's **summary** (character level or CR, race).
- **Hit points**: current, max and temporary HP (*Temp*, right-aligned) with the health bar on a frame, like in the initiative but without the damage field. Current and temporary HP are editable in view mode; max HP of unsynced members in edit mode.
- The **button bar**, the same widget as in the initiative ([[Initiative View#Button bar]]): the status effect flask, the spell list, the feature list, the item list (chest), the attack list (axe) and the bolt for the resources (action economy, slots, resources) on the left, remove on the right. The card's right-click menu also has the **View** submenu with these lists ([[Initiative View#Button bar]]). Spell slots and custom resources (ki points, rages …) are only in that resource panel, not repeated on the card. Lists and resources open one at a time, floating over the app on desktop and unfolded inside the card on phones ([[Initiative View#Button bar]]); status effects are added and shown below the bar, in view mode too, each with its rounds left ([[Status Effect Durations]]).
- A **concentration line** only while the member concentrates (*Concentrating on Bless*, with *End*); concentration starts from the spell list's *Concentrate* buttons.

Changes to synced members write the stat sheet; copies and ad-hoc members store their values in the party file ([[Party Format#Member]]). Linked sheets are loaded like those of an initiative (`useLinkedSheets()`), so they autosave, follow outside changes and stay in step with open stat sheet tabs.

## Rests

**Short rest** and **Long rest** (top right, writable campaigns; on phones in the **campfire** drop-up at the bottom, see [[Phone Layout#Tab buttons]]) rest every member at once, by the rules of the [[Stat Sheet View#Rests]]: synced members on their sheets, copies and ad-hoc members on their own HP and resources (`restMembers()`). A line below the header says what came back for whom, e.g. *Short rest: Mira (Ki points)*, and fades after a few seconds. With the party tab focused, **Shift+S** and **Shift+L** do the same ([[Documents#Keyboard shortcuts]]). A **short rest** first opens one popup when synced characters are hurt and have hit dice left: each of them is an expandable sublist with a health bar, so it is the same popup as on a single stat sheet, just with more characters ([[Stat Sheet View#Short rest popup]]), and *Rest without spending* skips it. The line below the header then names the spent dice and healed hit points. The rest of all members is one undo step: Ctrl+Z in the party tab undoes it for everyone ([[Documents#Undo and redo]]).

## Adding, moving and removing members

- **Dragging** a stat sheet from the sidebar onto the view adds it (edit and view mode; the view gets a dashed mana outline while something is over it, cleared by any drop or drag end, `useDropHighlight.ts`): a character as a synced member, a creature as a copy with full HP. **Dragging a party** adds all of its members. Sheets that are already synced members are skipped; other files are refused with a message. Several files selected in the sidebar can be dragged at once (`readDroppedFiles()`).
- Stat sheets, parties and member cards can also be dropped onto a party's **tab header** or its **row in the sidebar** to add them without opening it, like on an [[Initiative View#Adding participants|initiative]].
- **Dragging a card** by its header onto another card of the same party **swaps** the two when dropped on the middle of the card (dashed mana outline), or moves it **before or after** that card when dropped near its top / left or bottom / right edge (a mana bar on that edge, the outer 20 % of the card; `dropZone.ts`); the others shift to make room. Places that would leave the order unchanged (on the card itself, before the next card, after the previous one) show no highlight and do nothing (`isNoopDrop()`). Dropped on the view outside the cards nothing happens and nothing is highlighted (to move it to the end, use the bottom / right edge of the last card); the view's dashed outline only shows for things that are added to the party, never on top of a card's frame. Dropped on another party it is added there, dropped on an [[Initiative View]] it joins the fight ([[Initiative View#Adding participants]]).

The **party name** at the top of the view can be dragged too (a click without dragging edits it, see [[Documents#Document titles]]): it carries the party file like a drag from the sidebar, so it drops onto an initiative view, its tab or its file in the sidebar ([[Window Layout#Sidebar]]), or onto another party. Dropped on its own view it does nothing.
- An **Add members** plus button at the bottom (edit and view mode, writable campaigns) unfolds the add card, the same element as *Add participants* in the [[Initiative View#Adding participants|initiative]] (`AddFold.tsx`); it folds back after something was added. The card is the same as in the initiative (`AddSourceCard.tsx`, see [[Initiative View#Adding participants]]): a switch **From library** / **From file** / **Ad hoc**, then the **Quantity**, the fields of the choice and **Add n** at the right. From library, saved sheets become copies, campaign files are linked and SRD creatures follow the setting *Dragging SRD entries into files*; from file (a drop field, not on phones, and an autocompleting path; stat sheets only, those already synced in the party are not suggested), characters are added once and synced, creatures as copies; ad hoc adds that many members by name (10 HP, AC set in edit mode).
- The remove button in the button bar takes a member out of the party in view and edit mode; the file stays.
- The corner button at the right end of a card's header is the card's **`...` menu** (the same options as the right-click menu, `CardOptionsTool`, like the cards of a [[Card Index View#Card tools|card index]]); *Edit* in it switches just that card to edit mode (rename, sync, AC, max HP) and the button then becomes the **check** that switches back. See [[Initiative View#Modes]].
- **Edit mode** (Edit/View toggle in the tile corner) adds a name field for unsynced members, a **Sync** checkbox for members with a sheet and **Unlink**, which turns the member into an ad-hoc one that keeps its current values.

## Into an initiative

Dragging a party file onto an [[Initiative View]] adds every member: synced characters as synced participants, copies and ad-hoc members with their HP, status effects and concentration ([[Initiative View#Adding participants]]).

## Code

| File | Contents |
| --- | --- |
| `PartyView.tsx` | The view, the member cards and *Add members* |
| `partyMembers.ts` | Members from sheets and ad hoc, `addMembers()`, `moveMember()`, `restMembers()`, member drag data, members as initiative participants |
| `partyFiles.ts` | `readDroppedSheets()` (a dropped stat sheet, party or party member, also used by the initiative) |
| `src/features/initiative/CombatantParts.tsx` | Portrait and hit points block shared with the initiative |
| `src/types/party.ts` | Schema (old path lists included), `newParty()`, `memberSheets()` |

## Notes

The very last element of the view is the same **Notes** panel as on the [[Stat Sheet View#Notes|stat sheet]]: full width below a thin rule, always the live markdown editor in a writable campaign (rendered text in a read-only one, and not shown at all while empty there), with the enlarge button that opens it in a [[Popup]]. It edits the `notes` field of the party file ([[Party Format]]). The *Show notes on sheets, encounters and parties* setting ([[Settings]]) hides it everywhere; the text stays in the file.

## Related
- [[Party Format]]
- [[Stat Sheet View]]
- [[Initiative View]]
- [[Documents]]
