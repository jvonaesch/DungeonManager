---
tags: [ui]
---
# Initiative View

Back to [[index]] · Shows an [[Initiative Format|Initiative]] file · Code: `src/features/initiative/` · Styles: `src/styles/initiative.css` (on top of `stat-sheet.css`)

The default tab view for valid initiative files. Like the [[Stat Sheet View]] it replaces the JSON source in the [[Documents#Document panel|document panel]], and every change goes through the usual autosave ([[Documents]]).

```text
┌──────────────────────────────────────────────────────────────────┐
│ Goblin Ambush                     ROUND   [⏮ Previous] [Next ⏭] │  encounter bar
│ 4 participants · 1 without init.    2       ⬡ Roll initiative ⇣ Sort│
├──────────────────────────────────────────────────────────────────┤
│ [A] Aria Windrunner ⛓                                             │  active row
│ [18 ⧗]      [⛉ 15] [⚔[5]✚] [♡ 24 / 28   Temp 0]                        │
│                             [▬▬▬▬▬▬▬▬▬▬▭]                         │
│   Concentration [Hunter's Mark] End   [Poisoned ×] [Add…]         │
│   ⚠ Took 22 damage: concentration save DC 11  [+2]  ×             │  after damage
│   Death saves  Successes ○○○  Failures ●○○                        │  at 0 HP
├──────────────────────────────────────────────────────────────────┤
│ ○ 12 +2 [G] Goblin 1   …                                          │
└──────────────────────────────────────────────────────────────────┘
```

## Layout

The layout follows the stat sheet so both feel like one app: a header bar with the name and the most important numbers, then cards.

- **Encounter bar**: name and a summary (participant count, how many still lack initiative), the **round** in a box like an ability score, **Previous** and **Next turn** (the main, mana-coloured button; keys **P** and **N**, see [[Documents#Keyboard shortcuts]]; on phones they are hidden here and only the floating buttons at the bottom remain, see [[Phone Layout#Tab buttons]]), and below the bar *Roll initiative* (only while someone has none), *Sort* (disabled when already sorted) and, in edit mode, *Reset*. The bar (name, round, Previous / Next turn) is **sticky**: it stays at the top of the tile while the cards scroll underneath it (desktop and phone). A solid side shadow in its background colour (16 px each way) hides the ring and glow of cards scrolling past beside it. *Roll initiative*, *Sort* and *Reset* are not part of it and scroll away with the cards.
- **Turn order**: one card per participant (one column by default, at most 900 px wide, so the gap between the combat widgets and the HP frame stays just under the HP frame's own 300 px width; the tile only grows to 1800 px with the columns setting; with Settings → *Initiative columns* ([[Settings]]) in **columns** when the tile is wide enough: at least 560 px per card, like the [[Party View]]; a single column on narrow tiles and phones, with the *Without initiative* separator spanning all columns), in the stored order ([[Initiative Format#Turn order]]). The active card has a mana border and its portrait a mana frame with a soft glow. The turn changes with *Next turn* / *Previous* (or **N** / **P**), which follow **initiative order** (highest first, ties by DEX, `turnSequence` in `turnOrder.ts`), not the display order: if the cards are not sorted, *Next turn* still jumps to the participant with the next lower initiative, and the round ends after the lowest.
- **Without initiative**: participants without an initiative value **never get a turn** (*Next* and *Previous* skip them), which suits objects or people outside the combat. Those at the end of the list are grouped below a small *Without initiative* separator (shown even while nobody has initiative yet, so newly added participants visibly wait there). The block is only a visual grouping: a card without initiative can be dragged up between the others and stays there, still without initiative (see [[#Reordering]]). Emptying a participant's initiative field moves them to the top of the block; typing or rolling a value for someone in the block moves them to just above it (the end of the order, until *Sort*), elsewhere they keep their place. If the active participant's initiative is cleared, the turn passes to the next one with a value. While nobody has initiative there is no active turn and *Next turn* is disabled. *Move up* / *Move down* work like dragging onto the neighbouring card.
- Each card's top: the portrait or initial letter (from the linked sheet, the same element as the [[Stat Sheet View#Portrait]]). **A click on it gives that participant the turn** in the same round (`jumpToTurn()` in `turnOrder.ts`, e.g. for someone acting out of order; it counts as a turn change: their per-turn resources come back and the card scrolls to the middle); **Shift+click enlarges** it. The portrait of the participant whose turn it is, of one without initiative, and every portrait in a read-only campaign just enlarge on click. After a mouse click the portrait lets go of the focus, so holding Shift doesn't leave the keyboard focus ring on it and the name with its [[#Link icon]] (in edit mode also the sync options and *Move up* / *Move down*).
- Below it, left-aligned in one row that wraps onto more rows when the tile is narrow, top edges aligned (only the taller HP frame ends lower), in this order: **initiative** followed by an **hourglass** (clicking it rolls initiative with the participant's bonus in the dice popup and enters the result; the bonus shows in its hover text; the field is blank until rolled, empty it to remove the initiative; typed or changed with the arrow keys, without up / down buttons), **AC** with a shield, the [[#Damage and heal buttons]] (sword and healing cross), and **hit points** (current / max, *Temp* HP at the right end of the HP frame and a small HP bar), pushed to the right end of the row.
- Initiative (with the hourglass), AC, the damage tools and hit points each sit on their own slightly darker, rounded **frame** (`--color-surface`), so the numbers read as separate groups. Initiative, AC and the damage tools share one height and the body font size; the initiative frame has the same 2px padding on every side as the damage tools, with the hourglass in a square as tall as the field. The hit point fields and the bar are the shared `HitPointsFields` / `HitPointsBar` (`stat-sheet/hitPoints.tsx`), also used by the [[Stat Sheet View]].
- Below the name, *Sheet not found* for a broken link, and *Down* / *Dead*.

### Link icon

Every participant shows a small icon right after the name that says where it comes from, instead of a text line. Its hover text (and screen reader label) says what it means:

- **Link** (`link`): *Synced with stat sheet*: HP, conditions and resources live on the sheet.
- **Page** (`file`): *Copy of stat sheet*: the sheet is a template and the participant tracks its own values.
- **Quill** (`quill`): *Ad hoc, without a stat sheet*: a participant added by name only (or from the SRD or the library).

The hover text also names the sheet's path. The drop field of *From file* uses `file-plus`, so it doesn't look like the synced icon.
- Below it, **conditions**: the [[#Concentration control]] and status effect chips, as on the stat sheet, plus a pending [[#Concentration saves|concentration save]].
- Participants at 0 HP have their main line dimmed and struck through and are marked *Down*; characters show their [[#Death saves]] below it and are marked *Dead* after three failures.
- Below the main line, the [[#Button bar]] with the status effect flask, the spell and feature lists, the bolt for the [[#Resource panel]] and remove. The remove (trash) button always sticks to the right edge of the bar, also when the bar wraps; the bar spans the full width of the card (`grid-column: 1 / -1` in the conditions grid), so the trash sits in the card's bottom right corner, not in the middle.
- On cards narrower than 640 px (container query on the card itself, so it also applies to a column) the HP block and conditions take full rows.

## Reordering

In a writable campaign the cards can be reordered by **dragging a card's head** (portrait and name row), in view and edit mode, like the [[Party View#Adding, moving and removing members|party cards]]:

- Dropped over the **middle** of another card (the middle third), the two **swap** places; the target gets a dashed mana outline.
- Dropped near its **top** or **bottom** edge (the outer thirds), the card goes **before** or **after** it and the cards in between shift; a mana bar shows on that edge.
- A card keeps its initiative, or its lack of one, wherever it is dropped: a card without initiative dragged up into the order sits there without a turn, which breaks up the *Without initiative* block.
- Dropped onto a card in the *Without initiative* block at the end (before, after or swapping with it), a card **loses its initiative** and joins the block.

The turn stays with whoever had it. *Next turn* / *Previous* keep following initiative order ([[#Layout]]), so reordering changes the display order and which of two participants with the same initiative goes first. Code: `dropParticipant()`, `noInitiativeStart()` and `setInitiative()` in `turnOrder.ts`, `rowDropPlace()` in `rowDrop.ts`.

## Turn change scrolling

When the turn changes (*Next turn*, *Previous*, or the **N**/**P** keys), the new active card scrolls smoothly to the **middle** of the tile's visible part below the sticky encounter bar, so the cards before and after it stay in view. A card taller than that part lands just below the bar instead (a few pixels of space above it), so its start is visible. Cards near the start or end of the list cannot reach the middle; the tile then stops at the top or bottom. Other changes (rolling, sorting, editing the round, an outside change to the file) do not scroll. With reduced motion ([[Visual Style#Accessibility]]) it jumps instead of animating. The nearest scrolling ancestor is used, so it also works in the phone layout.

## Modes

The same **Edit/View toggle** as for stat sheets sits in the tile's top-right corner ([[Canvas and Tiles#Tile menu]]); new tabs start in the mode from [[Settings]] (*Sheets and initiative open in*). The mode is per tab and not saved.

| | Edit mode | View mode |
| --- | --- | --- |
| Encounter name (click it, [[Documents#Document titles]]) | Editable | **Editable** |
| Add participants (plus button or dragging a sheet in), remove participants | Yes | **Yes** |
| Reorder participants; *Reset* | Yes | No |
| Participant name, max HP (unsynced), AC and Dex (ad hoc), sync on/off, unlink | Editable | Locked |
| Round, turn (Previous/Next), initiative values, *Roll initiative*, *Sort* (each change, the round included, is a step for Ctrl+Z, see [[Documents#Undo and redo]]) | Yes | **Yes** |
| Current and temporary HP, damage/heal (also the [[#Damage and heal buttons]]), concentration, status effects and their durations, death saves | Yes | **Yes** |
| Concentration saves ([[#Concentration saves]]) and death save rolls ([[#Death saves]]) | Yes | **Yes** |
| [[#Resource panel]]: per-turn actions and movement, spell slots, custom resources | Yes | **Yes** |
| Speed of participants without a sheet (in the resource panel) | Editable | Locked |

Like on the sheet, everything needed during play stays usable in view mode, including adding and removing participants (remove sits in each card's [[#Button bar]]); edit mode is mainly for renaming, linking and unlinking sheets, ad-hoc values and the order. In a read-only campaign nothing is editable and the toggle is hidden. With Settings → *Show JSON data options* on ([[Settings]]), the tile menu offers **Show JSON source** / **Show initiative**.

**Editing one card**: in view mode each card has a **pencil** at the right end of its top line (`CardEditToggle` in `CombatantParts.tsx`). It switches just that card to edit mode (name, linking and sync, AC and Dex of ad-hoc participants, max HP, *Move up* / *Move down*, speed) while the rest of the tab stays in view mode; the pencil turns into a mana-coloured check (*Done editing*) that switches it back. Which cards are in edit mode is not saved. The pencils are hidden while the whole tab is in edit mode and in read-only campaigns. [[Party View]] cards have the same pencil.

## Damage and heal buttons

**Dragging damage onto a target:** in the attack list of the button bar (initiative and [[Party View]]) the damage button of an attack can be dragged onto a participant or party member card (red dashed outline while over it). Dropping rolls the damage in the dice popup (captioned "Attack damage → Target") and subtracts the total from the target's hit points (temporary HP first, death save prompts as for the sword button); a reroll in the popup replaces the first result. Clicking the button still just rolls. Logic in `damageDrag.ts` (`rollDamageAt()`).

The **current HP field** itself (initiative and party cards) takes a typed number only on **Enter** or when leaving the field; the arrows and arrow keys still set it at once. So the digits on the way are never applied: typing 43 over 50 does not count as damage down to 4, and the concentration check ([[#Concentration saves]]) and death saves only see the final value (`deferred` on `NumberField`).

Next to each participant's AC sit a **sword** (damage), a small **amount field** and a **healing cross** (`sword` and `heal` in [[Icons]]), joined on one slightly darker background (`--color-surface`) so they read as one control. They show in edit and view mode and are hidden in read-only campaigns.

- The amount field is always visible (placeholder *0*). Type an amount, then press the **sword** to deal that much damage to this participant or the **cross** to heal them; the field clears afterwards.
- Pressing the sword or cross while the field is empty (or holds anything but a positive whole number) applies nothing and focuses the field instead.
- In the field, **Enter** deals damage and **Shift+Enter** heals; **Escape** clears it. After the **cross** focused the empty field, Enter heals and Shift+Enter deals damage instead (the cross is tinted meanwhile) until the field loses focus or the sword is pressed. While the field has focus, the button that Enter applies is marked: the sword with a red background by default, the cross with a mana background after the cross focused the field (`aria-pressed` on `StrikeTools`).
- Each participant has their own field; what is typed is not saved.

Temporary HP absorb damage first, synced sheets are updated, and [[#Concentration saves]] and [[#Death saves]] follow. Current, maximum and temporary HP can still be typed directly.

## Rolling initiative

- The **hourglass** after a participant's initiative opens the [[Dice Roller]] with `1d20 + bonus`; the popup notes *Entered as initiative* and its total (also after rerolling or switching to advantage in the popup) becomes the participant's initiative.
- **Roll initiative** in the encounter bar rolls for everyone without a value at once and sorts.
- The bonus comes from the linked sheet (Dexterity modifier + initiative bonus, see [[Stat Sheet Format#Derived values]]), otherwise from `dexModifier`.
- Values can always be typed, for players who roll their own dice.

## Concentration control

It is the **rightmost item of the [[#Button bar]]**, after the bolt and before *Remove*. While a live participant is **not** concentrating, the card shows only a small concentration icon (`concentration`, a round **C**: a ring with a C inside). Pressing it expands a field for the spell: **Enter** or leaving the field starts concentration, **Escape** (or an empty field) folds it back. While concentrating, the icon turns into the same *Concentrating on …* line with **End** as in the [[Party View]] (`ConcentrationLine`, shared). Without edit rights the line shows only while concentrating. The save and reminder popups below are unchanged.

## Concentration saves

When a participant who is **concentrating** loses hit points in this view (the sword button or a lower current/temp HP typed in), they have to make a Constitution save (`concentration.ts`):

- **DC** = 10 or half the damage taken (rounded down), whichever is higher, up to 30. Temporary HP lost counts as damage.
- **Bonus**: the Constitution saving throw of the linked sheet (modifier plus proficiency, see [[Stat Sheet Format#Derived values]]); ad-hoc participants roll +0.
- What happens is set in [[Settings]] (*Concentration saves*):
  - **Popup**: the [[Dice Roller]] opens right away and rolls `1d20 + bonus`, captioned *Name · Concentration save* with the note *Concentration save, DC …*.
  - **Hint** (default): no dice popup; the participant's conditions area shows the check with a glowing, pulsing frame (a static glow when motion is reduced) and the clickable bonus to roll it.
  - **Off**: no check.
- In both modes the check stays on the participant's row until dismissed: *Took 22 damage: concentration save DC 11* with the clickable bonus while not rolled, then **Save passed** or **Save failed** with the total (rerolls in the dice popup update it). A failed save offers **End concentration**.
- A new hit replaces the pending check (every hit needs its own save); ending concentration removes it. Checks belong to the open tab and are not saved in the file.
- Damage dealt on the [[Stat Sheet View]] itself does not trigger a check.
- A participant who **drops to 0 HP** (down) or is **dead** (three failed [[#Death saves]]) makes no save: in D&D they lose concentration anyway. When a concentrating participant goes down, takes damage while dead, or dies, the setting decides again:
  - **Popup**: a confirmation dialog titled *Aria is down* (or *is dead*), asking *Aria is still concentrating on Hunter's Mark. End concentration?* ([[Window Layout#Menus and dialogs]]).
  - **Hint**: a glowing reminder *Aria is down (dead) but still concentrating on Hunter's Mark* with **End concentration**.
  - **Off**: nothing.
  In both modes the reminder stays on the row until concentration ends or it is dismissed; it disappears when the participant is healed above 0 HP (and is not dead). This applies to every participant at 0 HP, creatures included.

## Death saves

When a **character** drops to 0 HP, a *Death saves* row appears below its main line, with the same pips as on the stat sheet (`DeathSavesTrack`, see [[Stat Sheet View#Death saves and inspiration]]). Creatures and ad-hoc participants show none (unless their file already has death saves).

- Synced participants read and write the sheet's death saves (and keep a copy in the file); others store them in the initiative file (`deathSaves`, see [[Initiative Format#Participant]]).
- Three failures mark the participant **Dead** (instead of *Down*); a concentrating participant gets the end-concentration reminder from [[#Concentration saves]] again. Three successes show **Stable**.
- Healing above 0 HP resets the death saves and hides the row, as on the sheet (`deathSaves.ts`).
- Like HP, death saves stay usable in view mode.

**Damage at 0 HP** (dealt with the sword button, which knows the full amount; temporary HP absorb it first):

- Damage to a character already at 0 HP is a failed death save; damage of at least their maximum HP is three failures (dead). A stable character starts over with one failure.
- **Massive damage**: when a hit drops a character to 0 HP and the damage left over equals or exceeds their maximum HP, all three death saves fail at once.
- Lowering HP by typing does not count as a hit at 0 HP.
- What happens follows the same setting as the turn roll below ([[Settings]], *Death saves: rolls on a dying character's turn and failures from damage at 0 HP*):
  - **Popup**: the failures are marked right away.
  - **Hint** (default): the death saves row shows *Took 5 damage at 0 HP: 1 failed death save* (or *Massive damage (52): Aria dies outright*) in a glowing frame with **Mark failure** / **Mark as dead** and ×. Further hits before marking add up. Dismissing marks nothing; healing above 0 HP removes the hint.
  - **Off**: nothing; death saves are tracked by hand.

**Death save on their turn**: when *Next turn* makes it the turn of a dying character (at 0 HP, not stable, not dead), the same setting decides:

- **Popup**: the [[Dice Roller]] opens right away with a plain `1d20`, captioned *Name · Death save* with the note *Death save: 10 or higher succeeds*.
- **Hint** (default): the death saves row shows *Aria's turn: roll a death save* in the same glowing frame as the concentration hint, with a clickable **d20**.
- **Off**: nothing.
- The result is marked automatically: 10 or higher is a success, below 10 a failure, a **natural 1** two failures, a **natural 20** resets the death saves and brings the character back to 1 HP. A reroll in the dice popup replaces the result instead of adding to it. The result stays on the row (with ×) until the turn moves on; *Previous* clears it without asking again.

## Adding participants

A **plus button** (*Add participants*) at the bottom, in edit and view mode, unfolds the **Add participants** card (a height and fade transition using `var(--duration)`, so it is instant with reduced motion); the button turns into × to fold it again, and the card folds back by itself once something was added. The fold is `AddFold.tsx`, shared with *Add members* in the [[Party View]]; the card inside is `AddSourceCard.tsx`, shared too.

The card's first row is a switch (the same segmented control as in [[Settings]], `app/controls/Segmented.tsx`) with three choices: **From library**, **From file** and **Ad hoc**. The row below always starts with the **Quantity** (1–20), then the fields of the choice, then **Add n** (n = the quantity) at the right end of the row. On a narrow card these wrap as one row (each button as a whole, the name or path field filling its line); Enter in a field adds too. A short hint below explains the choice. After adding, the fields and the quantity are reset and the card folds back.

- **From library**: *Choose library entry…* opens the stat sheet [[Library]] (title *Choose library entry*) with its *Saved / Search the SRD* switch (*Search Steel Compendium* and the like for other game systems) and, while searching, the campaign's stat sheet files. Picking fills the **Library entry name** field; it does not add yet. The name can also be typed: it [[Visual Style#Autocomplete|autocompletes]] from the saved stat sheets (campaign library first) and is looked up there on *Add*. What the entry becomes depends on where it comes from (`SheetOrigin` in `libraryPicker.ts`):
  - a **saved library sheet** has no file, so it is added as unlinked copies with its max hit points, armor class, speed and initiative bonus (`participantsFromTemplate()` in `turnOrder.ts`);
  - a **campaign file** is added linked, like *From file*;
  - SRD creatures (and those of a game system's [[Creature Sources|creature source]]) follow the setting *Dragging SRD entries into files* ([[Settings]]): *File* saves the creature as a stat sheet next to the initiative ("Goblin.json", "Goblin 2.json" if taken) and links the copies to it, *Store* adds unlinked copies, *Library* saves it to the campaign library (an entry of the same name is kept) and adds copies, since a participant cannot link to a library entry; *Ask* opens the popup *Create a stat sheet file* / *Add ad hoc* / *Save to the campaign library*, whose switch *Always do this* sets the setting (`chooseSrdSheetDrop()` in `library/sheetDrop.ts`). Library stat sheets dropped on the view get the same popup without the library choice and the switch.
- **From file**: a **drop field** (*Drop a file here*; not in the [[Phone Layout]], which has no sidebar to drag from) and a **File path** field. Dropping a file from the sidebar on the drop field fills in its path (it does not add yet; the view around it does not take the drop either). The path autocompletes from the campaign's stat sheets and parties (`sheetFiles.ts` reads every `.json` file once per modification time), listed with their names, so typing a name finds the file too. Characters are added once and synced; creatures are added as *Quantity* numbered copies ("Goblin 1", "Goblin 2", continuing after existing ones) that each track their own HP. A **party** ([[Party View]]) adds all its members at once, exactly like dropping the party file (see below; `addDroppedEntries()` in `droppedEntries.ts`). A path that is no stat sheet or party of the campaign shows a message.
- **Ad hoc**: a name only, for minor enemies without a sheet; *Quantity* adds that many (numbered when the name is taken). They start with 10 HP, AC and Dex can be set in edit mode.

Stat sheets can also be **dragged from the sidebar** onto the view, in edit and view mode (the view gets a dashed mana outline while a file is over it). A dropped sheet is added like with *From file* with a count of 1. A library stat sheet dropped on the view asks whether it becomes a stat sheet file or ad hoc; an SRD creature follows the SRD setting as above. A dropped **party** ([[Party View]]) adds each of its members the same way, in the party's order; members whose files are missing are skipped. A single **party member card** dragged from a party adds that member: a synced character synced, a creature as a numbered copy, copies and ad-hoc members with their values. Other files are refused with a message. Several sheets and parties selected in the sidebar ([[Window Layout#Sidebar]]) can be dragged in at once; files that cannot be added are skipped with a message.

They can also be dropped onto the initiative's **tab header** or its **row in the sidebar**, without the view being open or visible: the same sheets, party members and member cards are added and the file is saved (`dropIntoFile.ts`; the tab gets a dashed mana outline, the row a mana frame). Sidebar rows only light up for initiatives and parties; the type of a closed file is read in the background on the first drag over it.

## Status effect durations

Each status effect chip has a small **rounds left** field (empty, shown as ∞, means no duration). The count goes down by one with every new round and back up when *Previous* goes back a round, or when the round number is changed by hand (`passLinkedRounds` in `linkedSheets.ts`). Synced participants keep their durations on the sheet, so the [[Stat Sheet View]] and [[Party View]] show the same count; the others keep them on the participant (`effectRounds`, see [[Initiative Format#Participant]]). At 0 the chip is marked *expired* and stays until removed, so going back a round restores it. See [[Status Effect Durations]].

## Button bar

Below each card's main line sits the **button bar** (`CombatantBar.tsx`), the same widget as on [[Party View]] cards:

- Left: the **flask** (*Add a status effect*: unfolds the status effect input below the bar, focused; it folds back on blur or Escape), the **spell list** (scroll), the **feature list** (list) and the **item list** (chest) and the **attack list** (`axe`: the sheet's attacks with their to-hit and damage as dice buttons), shown when the linked sheet has spells, features, equipment or attacks, then the **bolt** (*Actions and resources*) for the [[#Resource panel]].
- Right: **remove**.
- The pressed flask and the button of the open panel turn mana-coloured.
- The item list unfolds the sheet's equipment (links resolved, `useResolvedItems`): a row per item with its quantity at the right end (a small arrow number field in the usual number frame when the card is live, so ammunition and potions are used up from there: `writeItemQuantity()` writes it to the linked sheet's equipment; plain text `× n` when not 1 otherwise), expanding to its stat rows (damage, armor class, range, rarity, cost, weight, tags) and notes; the keywords in the notes (`bonus action`, `resource: …`) are spending buttons like in the other lists (`ItemListPanel` in `CombatantBar.tsx`).
- **Right-click** a card (also in the [[Party View]]) for a **View** submenu that lists the same lists (spells, features, attacks, items, actions and resources) by name, a tick on the open one; the card keeps the open list (`useBarPanel`, `barViewMenu` in `CombatantBar.tsx`), so the menu and the buttons agree. While the initiative can be changed, the menu ends with **Edit** (*Done editing* while editing; the card's pencil, not while the whole tab is in edit mode) and a red **Remove from initiative** (the card's remove button), the same pair as *Edit* / *Remove from party* on party cards.
- In the spell list a level from 1st on has a small **Use slot** button next to its title: it uses up one spell slot of that level (any of them, on the sheet of a synced character or on the participant's copy), shows how many are left (*2/4 left*, `UseApi.remaining`), is dimmed with a dashed frame once none is left (still pressable, the note says why nothing was spent) and is absent where nothing can be spent (`SlotLevelHeading` in `CombatantBar.tsx`).
- The spell list, the feature list, the attack list, the item list and the resources open **one at a time**. On desktop they **float** over the app (`FloatingPanel`, see [[Window Layout#Floating panels]]) below the button bar instead of extending the card, so the cards do not shift; on phones they unfold inside the card. A list row expands to its details, one at a time; a concentration spell's *Concentrate* button sets the participant's concentration.
- An open panel (with its expanded rows) folds back when the user clicks or taps anywhere outside the card's bar and panels, or presses Escape; it also folds back when any other button of the bar is pressed (status effect, remove, concentration), so it never covers what that button opens, while the list buttons switch to their own list or close their own. Clicks inside a dialog or menu opened from it (such as the dice popup) keep it open.
- Status effect chips follow below.

## Resource panel

The **bolt** (just before the [[#Concentration control]] in the button bar) unfolds the participant's resources below the bar (the bolt turns mana-coloured); pressing it again folds them away. Which panels are open belongs to the tab and is not saved.

```text
┌ Aria Windrunner resources    ┐
│ This turn            ⟳ Reset │
│ [○ A̶c̶t̶i̶o̶n̶ ] [● Bonus action] │
│ [● Reaction] [● Interaction] │
│ Movement  [20] / 30 ft       │
│ Spell slots                  │
│ Level 1   □ ■ ■              │
│ Resources                    │
│ Ki points ■ ■ ■ □ □          │
└──────────────────────────────┘
```

- **This turn**: *Action*, *Bonus action*, *Reaction* and *Interaction* (object interaction), once per turn each. Clicking one marks it used (struck through, hollow dot); clicking again restores it. **Movement** shows the feet left out of the participant's speed (from the linked sheet, otherwise the participant's own `speed`, default 30 ft, editable here in edit mode); type or use the arrows to spend it.
- They **reset when the participant's turn starts**: *Next turn* clears what they used (`startTurn` in `resources.ts`). Custom resources that recharge **per turn** (e.g. sneak attack) come back at the same moment, on the sheet for synced participants and in `resourcesUsed` for template copies; the panel marks them with *· turn*. *Previous* does not reset anything. *Reset* in the panel makes everything available again by hand. What was used is stored in the file (`turnUsed`, see [[Initiative Format#Participant]]), so it survives a reload.
- **Spell slots** (levels with at least one slot) and **custom resources** of the linked sheet (`resources`, e.g. ki points, see [[Stat Sheet Format]]) as pips, like on the [[Stat Sheet View]]: a filled pip is available, clicking uses it, clicking a used one restores it.
  - Synced participants (characters) read and write the amounts on the **sheet**, so an open sheet tab updates live.
  - Template copies (creatures) start with everything available and track their own use in the file (`resourcesUsed`); the sheet stays unchanged, so each goblin shaman has its own slots.
  - Participants without a sheet only have the per-turn resources.
- Read-only campaigns show the same panel without buttons.

## Linked stat sheets

`linkedSheets.ts` loads every linked sheet as a document through the [[Documents]] store, the same one stat sheet tabs use. So:

- An open [[Stat Sheet View]] tab of the same character updates live while you deal damage in the initiative tab, and the other way round.
- Synced changes are autosaved to the sheet file; outside changes to it are picked up like for any open file.
- Sheets are unloaded again when the initiative tab closes and no tab shows them.

Renaming or moving a sheet (or a folder with sheets) in the sidebar rewrites the `statSheet` links of every initiative file in the campaign, like all references between files ([[Documents#Renames and deletions]]); open initiative files are changed through the [[Documents]] store and autosaved.

See [[Initiative Format#Linked stat sheets]] for what is stored where. Clicking a linked name in view mode opens the sheet (focuses its tab, or opens it in another tile, the most recently added one; with no other tile it opens in the initiative's own tile; it never creates a new tile). Whether it replaces that tile's active tab or adds a tab follows the usual rule: a new tab with Ctrl+Shift + click or Settings → *Always open files in a new tab*, otherwise it replaces the active tab ([[Canvas and Tiles#Opening files]]).

## Code

| File | Contents |
| --- | --- |
| `InitiativeView.tsx` | The view: encounter bar, participant rows, HP block, add card |
| `turnOrder.ts` | Pure helpers for turns, rounds, line-up, HP and effect durations ([[Initiative Format#Turn order]]) |
| `concentration.ts` | Concentration save DC and when a hit causes a check or, for the downed and dead, a reminder ([[#Concentration saves]]) |
| `deathSaves.ts` | Dead and stable, death saves after damage, rolls and healing ([[#Death saves]]) |
| `StrikeTools.tsx`, `strike.ts` | The [[#Damage and heal buttons]]: sword, amount field and cross; parsing the amount and the HP after a hit |
| `ResourcePanel.tsx` | The [[#Resource panel]] |
| `src/app/floating/` | `FloatingPanel` and `placePanel()`: the floating lists and resources ([[Window Layout#Floating panels]]) |
| `CombatantBar.tsx` | The [[#Button bar]] with the spell and feature lists, shared with the [[Party View]] |
| `resources.ts` | Per-turn resources, speed and movement, `startTurn`, reading and writing spell slots and custom resources ([[#Resource panel]]) |
| `linkedSheets.ts` | Loading linked sheets, reading and writing live values, initiative and Constitution save bonus |
| `sheetFiles.ts` | Finding the campaign's stat sheets and parties for the add picker (`useCampaignFiles`) |
| `droppedEntries.ts` | Adding dropped or chosen sheets and party members in order (`addDroppedEntries`) |
| `scrollIntoCenter.ts` | Scrolling the new active card to the middle on a turn change ([[#Turn change scrolling]]) |

Controls (`NumberField`, `TagList`, `Rollable`, …) are shared with the stat sheet, see [[Stat Sheet View#Controls]].

## Notes

The very last element of the view is the same **Notes** panel as on the [[Stat Sheet View#Notes|stat sheet]]: full width below a thin rule, always the live markdown editor in a writable campaign (rendered text in a read-only one, and not shown at all while empty there), with the enlarge button that opens it in a [[Popup]]. It edits the `notes` field of the encounter file ([[Initiative Format]]). The *Show notes on sheets, encounters and parties* setting ([[Settings]]) hides it everywhere; the text stays in the file.

## Related
- [[Initiative Format]]
- [[Stat Sheet View]]
- [[Dice Roller]]
- [[Documents]]
