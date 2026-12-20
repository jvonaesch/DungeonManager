# Example campaigns

## D&D 5e example

*The Goblin Warren*: a very basic, playable level 3 dungeon crawl used for manual testing and as a reference for the data formats.
Start with `Start Here.md` (entry point) and `DM Summary.md` (one-page summary for the DM), then `lore/The Goblin Warren.md` (hook, map, five rooms, loot), then open the party and the `warren-*` encounters.

- `characters/`: Aria (ranger), Snik (goblin wizard), Dunnock (fighter); their spells are linked to the campaign spell library, their equipment carries damage, armor class, cost, weight and tags, and feature texts use the spending keywords (`` `bonus action` ``, `` `resource: …` ``)
- `creatures/`: goblin, goblin boss, giant rat, worg
- `encounters/`: goblin ambush plus four warren rooms
- `parties/`, `lore/`
- `cards/` (`warren-cards`: a card index of the key foes, spell and items; `random-tables`: a card index of roll tables whose loot rows link to library items and an item file), `items/` (an item file synced to the item library)
- `.dungeon-manager/` (the campaign libraries: eight spells, four items with stat fields, rarity and tags, and the *Goblin Gamble sparks* table)

Try it in the app with *Try the example campaign*, or open the folder itself.

See `docs/concepts/Campaign Vault.md` and `docs/concepts/Data Files.md`.

## Draw Steel example

The Draw Steel version of this adventure is part of the Draw Steel extension, in its own repository ([dungeon-manager-draw-steel](https://github.com/jvonaesch/dungeon-manager-draw-steel), folder `example/`), and comes inside the extension's `.dmext` package. Import the extension (Settings → App → Extensions) and *Try the Draw Steel example* appears in the campaign picker. See `docs/concepts/External Extensions.md`.
