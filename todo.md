# Roadmap

Work items that build up to the standard described in [project.md](project.md). Phases are roughly ordered; tick items off and keep the docs in sync (see [Documentation Guidelines](docs/conventions/Documentation%20Guidelines.md)).

## Stat Sheet

- [x] Death saves, inspiration, equipment and currency
- [x] Make the proficiency tile only show for creatures that have a specified proficiency value
- [x] Button in edit mode to hide or show un-set proficiencies; the last option falls back to a default specified in the settings (by default, creatures hide un-set proficiencies, characters don't)
- [x] Click a portrait thumbnail to enlarge it
- [x] Delete a portrait image from the folder when it is removed (today only the reference is cleared)
- [x] Only on creation, stat sheets will always open in edit mode
- [x] In edit mode, allow overriding proficiency values for single skills manually. 
- [x] For creatures, remove the proficiency modifier display. Instead, each proficiency defaults to numerical values - values of 0 are hidden. 

## Initiative

- [x] Popup when a concentrating character takes damage, to roll the concentration save
- [x] Setting to replace the concentration popup with a flashy hint, or turn it off
- [x] Set default concentration setting to Hint
- [x] Let downed characters display death saves in the initiative view
- [x] If a character is dead, replace the concentration popup/hint with a hint to end con(hint) or a popup asking to end con(popup). 


## Dice Roller

- [x] Move the advantage/disadvantage buttons into a small side panel of "common rolls"
- [x] Edit option for the common rolls panel, customisable per campaign
- [x] Keep the roll history across reloads (currently in memory only)
- [x] Natural 20 special effect
- [x] Support for any dice size, displaying a circle as the icon
- [x] Make the default setting for rolling history off

## Campaign & Content Library

- [ ] Per-campaign and global feature library to re-use features; global features are copied to the campaign library when used

## Game Systems

- [ ] Custom ability scores per campaign or per creature (e.g. Sanity, Might) for other game systems

## Suggested

Optional ideas Claude noticed while working (see CLAUDE.md). Nothing here is planned until the user moves it into a phase or a backlog area.

- [ ] Initiative: update `statSheet` links in initiative files when a sheet is renamed or moved in the sidebar (today they show "Sheet not found")
- [ ] Initiative: drag a stat sheet from the sidebar onto the Initiative view to add it
- [ ] Initiative: optionally skip participants who are down when advancing turns
- [ ] Initiative: count down status effect durations (e.g. "Bless, 10 rounds") with each round
- [ ] Initiative: keyboard shortcuts for Next/Previous turn
- [ ] Initiative: concentration save popup also for damage dealt on the Stat Sheet view
- [ ] Initiative: advantage on concentration saves (e.g. War Caster) as a per-sheet flag
- [ ] Initiative: hide creature HP from players (a "player view" for a second screen)
- [ ] Initiative: roll death saves from a downed character's row and mark the result automatically
- [ ] Initiative: damage taken at 0 HP adds a death save failure (two for a critical hit)
- [ ] Initiative: creatures at 0 HP count as dead for the concentration reminder
- [ ] Stat Sheet: show which encounters a sheet is part of
- [ ] Stat Sheet: weight and carrying capacity for equipment
- [ ] Stat Sheet: manual values for single saving throws on characters (like the skill override)
- [ ] Stat Sheet: roll death saves from the sheet and mark the result automatically (a natural 20 regains 1 HP)
- [ ] Lazy-load views to shrink the main bundle (dockview and zod make up most of it)
- [ ] Dice Roller: natural 1 effect (a quieter "fumble" counterpart to the natural 20)
- [ ] Dice Roller: common rolls that roll a stat sheet value (e.g. "Aria · Perception") by referencing the sheet
- [ ] Dice Roller: a global common rolls list that campaigns can start from
