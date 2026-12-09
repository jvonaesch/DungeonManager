---
tags: [ui]
---
# Party View

Back to [[index]] · Shows a [[Party Format|Party]] · Code: `src/features/party/` · Styles: `src/styles/party.css`

The tab view of party files: one card per member stat sheet with what matters between fights, and rests for the whole group. Create a party with **New Party** in the sidebar's new-file menu or a folder's context menu ([[Window Layout#Sidebar]]).

```text
┌──────────────────────────────────────────────────────────────┐
│ The Party                          [⌛ Short rest] [☾ Long rest] │
│ 3 members                                                      │
├────────────────────┬────────────────────┬─────────────────────┤
│ Aria Windrunner    │ Mira               │ Bren                │
│ Character · Lvl 3  │ Character · Lvl 5  │ …                   │
│ HP 24 / 28  AC 15  │ HP 4 / 12  AC 13   │                     │
│ Spell slots ■■□    │ Ki points □□       │                     │
└────────────────────┴────────────────────┴─────────────────────┘
```

## Members

Each card shows the member's name (a button that opens the sheet next to the party tab), a summary (character level or CR, race), **HP** (current / max, + temporary), **AC**, the spell the member is concentrating on, and its **spell slots** and **custom resources** as pips, the same list as in the [[Initiative View#Resource panel]]. Pips work in view mode: using or restoring one writes the member's stat sheet. A member whose file is missing or not a valid stat sheet says so.

Members are loaded like linked sheets of an initiative (`useLinkedSheets()`), so they autosave, follow outside changes and stay in step with open stat sheet tabs.

## Rests

**Short rest** and **Long rest** (top right, writable campaigns) rest every member at once, by the rules of the [[Stat Sheet View#Rests]]. A line below the header says what came back for whom, e.g. *Short rest: Mira (Ki points)*, and fades after a few seconds. With the party tab focused, **Shift+S** and **Shift+L** do the same ([[Documents#Keyboard shortcuts]]). The rest of all members is one undo step: Ctrl+Z in the party tab undoes it for everyone ([[Documents#Undo and redo]]).

## Adding and removing members

- **Dragging** a stat sheet from the sidebar onto the view adds it (edit and view mode; the view gets a dashed mana outline while a file is over it). **Dragging a party** adds all of its members. Sheets already in the party are skipped; other files are refused with a message.
- **Edit mode** (Edit/View toggle in the tile corner) adds *Add stat sheet* (a list of the campaign's stat sheets that are not members yet), and on each card *Move up* / *Move down* and × to remove the member. Removing only takes the sheet out of the party; the file stays.

## Into an initiative

Dragging a party file onto an [[Initiative View]] adds every member, like dropping each stat sheet: characters as synced participants, creatures once each ([[Initiative View#Adding participants]]).

## Code

| File | Contents |
| --- | --- |
| `PartyView.tsx` | The view, the member cards and *Add stat sheet* |
| `partyFiles.ts` | `readDroppedSheets()` (a dropped stat sheet or party as stat sheets, also used by the initiative), `restParty()` |
| `src/types/party.ts` | Schema, `newParty()`, `withMembers()` |

## Related
- [[Party Format]]
- [[Stat Sheet View]]
- [[Initiative View]]
- [[Documents]]
