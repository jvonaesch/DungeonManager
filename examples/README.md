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

## Draw Steel example (experimental)

*The Goblin Warren* for three level 1 heroes, played with the **Draw Steel** game system: the test campaign of the experimental first-party Draw Steel extension (`src/extensions/drawsteel/`), in `examples/draw-steel-campaign/`. Its `.dungeon-manager/campaign.json` sets the system to `drawsteel`.

- `characters/`: Aria (Wode Elf Shadow), Snik (Polder Elementalist), Dunnock (Dwarf Tactician), with characteristics, skills, recoveries, heroic resources and abilities with three-tier power rolls in `ext.drawsteel`
- `creatures/`: goblin warrior (minion), giant rat, worg, Gribblesnout (leader with a villain action)
- `encounters/`, `parties/`, `cards/`, `lore/`

The stat blocks and texts are written for this example. Opened in the app with *Try the Draw Steel example* (shown while experimental features are on). See `docs/concepts/Draw Steel.md`.

Dungeon Manager is an independent product published under the DRAW STEEL Creator License and is not affiliated with MCDM Productions, LLC. DRAW STEEL © 2024 MCDM Productions, LLC.
