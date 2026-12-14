# Start here: The Goblin Warren

Welcome to the example campaign of Dungeon Manager. This note is the **entry point**: every link below opens something to try. Everything in this folder can be edited, and *Settings → Files → Reset example campaign* brings it back to the original.

> [!tip] Running the game? Read [[DM Summary]] first
> One page with the plot, the five rooms, the monsters, the loot and the tricks Gribblesnout plays.

## Open these first

| What | Where |
| --- | --- |
| The adventure, room by room | [[The Goblin Warren]] |
| The DM's one-page summary | [[DM Summary]] |
| The heroes | [[the-party]] ([[aria-windrunner|Aria]], [[snik-bramblefoot|Snik]], [[dunnock-ironhide|Dunnock]]) |
| First fight, with dice and conditions | [[goblin-ambush]] |
| The foes and their key items at a glance | [[warren-cards]] |
| Random tables (weather, rumours, sparks, loot, noises) | [[random-tables]] |

## Things to try

1. **Roll initiative.** Open [[goblin-ambush]], press the dice button and play a few turns.
2. **Roll on a table.** Open [[random-tables]] and roll *Warren loot*. Several rows are **links**: the lucky tooth, the map scrap and the potion are entries of the *item library*, and the silver dagger links to an item file. Click one to see it as a card.
3. **Cast Goblin Gamble.** Snik's spell comes from the *spell library*: [[library:spell/Goblin Gamble]] opens it as a card. Roll the sparks from the table it embeds.
4. **Link into the library yourself.** Type `[[library:` in any text and pick an entry, or write `[[library:item/Lucky Tooth|a lucky tooth]]`. The kind (`spell`, `item`, `feature`, `table`, `sheet`) is optional.
5. **Delete a file, keep the link.** Delete `items/Caravan Silver Dagger.json`: the dagger card in [[warren-cards]] was linked to that file, and falls back to the library entry of the same name.
6. **Embed things.** Section 3 of [[DM Summary]] embeds a table and a card; hover them and use the enlarge button.

## Quick rolls

Spot the tripwire: `dice: d20+2 | Perception`. Goblin Gamble damage: `dice: 2d6 | Goblin Gamble`.

![[random-tables#Goblin Gamble sparks]]
