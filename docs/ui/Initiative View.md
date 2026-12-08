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
│ ● 18 +3 [A] Aria Windrunner        ⛉ 15  ♡ 24 / 28  Temp 0       │  active row
│              ⛓ Synced with sheet          ▬▬▬▬▬▬▬▬▬▬▭             │
│                                           [Amount] −Damage +Heal  │
│   Concentration [Hunter's Mark] End   [Poisoned ×] [Add…]         │
│   ⚠ Took 22 damage: concentration save DC 11  [+2]  ×             │  after damage
│   Death saves  Successes ○○○  Failures ●○○                        │  at 0 HP
├──────────────────────────────────────────────────────────────────┤
│ ○ 12 +2 [G] Goblin 1   …                                          │
└──────────────────────────────────────────────────────────────────┘
```

## Layout

The layout follows the stat sheet so both feel like one app: a header bar with the name and the most important numbers, then cards.

- **Encounter bar**: name and a summary (participant count, how many still lack initiative), the **round** in a box like an ability score, **Previous** and **Next turn** (the main, mana-coloured button), and below them *Roll initiative* (only while someone has none), *Sort* (disabled when already sorted) and, in edit mode, *Reset*.
- **Turn order**: one card per participant, in the stored order ([[Initiative Format#Turn order]]). The active card has a mana border and a filled turn dot; clicking another participant's dot makes it their turn.
- Each card's main line: turn dot, **initiative** (large number, blank until rolled) with the clickable roll bonus, the portrait or initial letter (from the linked sheet), the name with its link state, **AC**, and **hit points** (current / max, temp, a small HP bar, and an amount field with *Damage* and *Heal*).
- Below it, **conditions**: concentration (text with *End*) and status effect chips, as on the stat sheet, plus a pending [[#Concentration saves|concentration save]].
- Participants at 0 HP have their main line dimmed and struck through and are marked *Down*; characters show their [[#Death saves]] below it and are marked *Dead* after three failures.
- On tiles narrower than 640 px (container query) the HP block and conditions take full rows.

## Modes

The same **Edit/View toggle** as for stat sheets sits in the tile's top-right corner ([[Canvas and Tiles#Tile menu]]); new tabs start in the mode from [[Settings]] (*Sheets and initiative open in*). The mode is per tab and not saved.

| | Edit mode | View mode |
| --- | --- | --- |
| Encounter name | Editable | Locked |
| Add, remove, reorder participants; *Reset* | Yes | No |
| Participant name, max HP (unsynced), AC and Dex (ad hoc), sync on/off, unlink | Editable | Locked |
| Round, turn (Previous/Next, turn dot), initiative values, *Roll initiative*, *Sort* | Yes | **Yes** |
| Current and temporary HP, damage/heal, concentration, status effects, death saves | Yes | **Yes** |
| Concentration saves ([[#Concentration saves]]) | Yes | **Yes** |

Like on the sheet, everything needed during play stays usable in view mode. In a read-only campaign nothing is editable and the toggle is hidden. The tile menu offers **Show JSON source** / **Show initiative**.

## Rolling initiative

- The **roll bonus** next to a participant's initiative opens the [[Dice Roller]] with `1d20 + bonus`; the popup notes *Entered as initiative* and its total (also after rerolling or switching to advantage in the popup) becomes the participant's initiative.
- **Roll initiative** in the encounter bar rolls for everyone without a value at once and sorts.
- The bonus comes from the linked sheet (Dexterity modifier + initiative bonus, see [[Stat Sheet Format#Derived values]]), otherwise from `dexModifier`.
- Values can always be typed, for players who roll their own dice.

## Concentration saves

When a participant who is **concentrating** loses hit points in this view (damage button or a lower current/temp HP typed in), they have to make a Constitution save (`concentration.ts`):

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

## Adding participants

In edit mode the **Add participants** card at the bottom offers:

- **From stat sheet**: a list of all valid stat sheets in the campaign (`sheetFiles.ts` reads every `.json` file once per modification time). Characters are added once and synced; for creatures a **Count** field adds several numbered copies ("Goblin 1", "Goblin 2", continuing after existing ones) that each track their own HP.
- **Ad hoc**: just a name, for minor enemies without a sheet. They start with 10 HP, AC and Dex can be set in edit mode.

## Linked stat sheets

`linkedSheets.ts` loads every linked sheet as a document through the [[Documents]] store, the same one stat sheet tabs use. So:

- An open [[Stat Sheet View]] tab of the same character updates live while you deal damage in the initiative tab, and the other way round.
- Synced changes are autosaved to the sheet file; outside changes to it are picked up like for any open file.
- Sheets are unloaded again when the initiative tab closes and no tab shows them.

See [[Initiative Format#Linked stat sheets]] for what is stored where. Clicking a linked name in view mode opens the sheet (focuses its tab, or opens it to the right of the initiative tile).

## Code

| File | Contents |
| --- | --- |
| `InitiativeView.tsx` | The view: encounter bar, participant rows, HP block, add card |
| `turnOrder.ts` | Pure helpers for turns, rounds, line-up and HP ([[Initiative Format#Turn order]]) |
| `concentration.ts` | Concentration save DC and when a hit causes a check or, for the downed and dead, a reminder ([[#Concentration saves]]) |
| `deathSaves.ts` | When a participant is dead, and the death save reset on healing ([[#Death saves]]) |
| `linkedSheets.ts` | Loading linked sheets, reading and writing live values, initiative and Constitution save bonus |
| `sheetFiles.ts` | Finding the campaign's stat sheets for the add picker |

Controls (`NumberField`, `TagList`, `Rollable`, …) are shared with the stat sheet, see [[Stat Sheet View#Controls]].

## Related
- [[Initiative Format]]
- [[Stat Sheet View]]
- [[Dice Roller]]
- [[Documents]]
