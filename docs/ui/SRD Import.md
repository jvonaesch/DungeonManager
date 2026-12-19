---
tags: [ui, data]
---
# SRD Import

Back to [[index]] · Code: `src/features/srd/` · Styles: `src/styles/library.css` · Part of the [[Library]]

The library dialog can search the **D&D 5e System Reference Document** and save what it finds as library entries: feats, class features, eldritch invocations and backgrounds as features, spells as spells, and creatures as stat sheet templates. The Equipment card of a stat sheet searches its equipment and magic items ([[#Equipment]]), and creatures can be imported as stat sheets or initiative participants ([[#Creatures]]). The data comes from the free, open source [D&D 5e API](https://www.dnd5eapi.co) (`https://www.dnd5eapi.co`, source: [5e-bits/5e-srd-api](https://github.com/5e-bits/5e-srd-api), data: [5e-bits/5e-database](https://github.com/5e-bits/5e-database)). Third-party content, such as *Level Up Advanced 5th Edition* (A5e) and Kobold Press books, comes from [Open5e](https://open5e.com) for every library: feats, backgrounds, spells, creatures, equipment and magic items ([[#Open5e]]).

## Other creature sources

The creature dialog is shared: extensions can bring their own source (the Steel Compendium for Draw Steel), see [[Creature Sources]]. `CreatureActions.tsx` holds the create/initiative/party actions both dialogs use.

## Using it

Open the [[Library]] (toolbar, or *Add from library* / *Add spell from library* on a stat sheet in edit mode) and switch to **Search the SRD**:

1. Pick the **source** ([[#Sources]]): *All sources* (default), *Official content (SRD 5.1 and 5.2)*, *2014 rules (SRD 5.1)*, *2024 rules (SRD 5.2)*, *A5e (Level Up, Open5e)* or *Third-party (Open5e)*. The choice is remembered in this browser (`localStorage` key `dm-srd`, version 3; a saved 2014 or 2024 edition is kept, anything older is reset to *All*).
2. For features, pick the **category**: *All categories* (default), *Feats*, *Class features*, *Eldritch invocations* or *Backgrounds*. Spells and creatures have no category.
   - With *All*, each result line starts with where it comes from (*SRD 5.2 · Feats · …*), so entries that exist in both editions (e.g. Grappler) can be told apart. Same names are listed 2014 first.
   - *All* leaves out what the API does not have (2024 invocations); only picking *2024* and *Eldritch invocations* explicitly explains that they are missing.
3. Type in the search field: results whose name contains every word, sorted by name. The first 20 are shown (*Show more* adds 20); under each name a short line says what it is (e.g. *General feat · Level 4+*, *Barbarian (Berserker) 3*, *Eldritch invocation · 5th level · Pact of the Blade*, *Level 3 Evocation*) and the start of its text. The field is focused once the dialog is open (not on touch screens, where the keyboard would cover the results; tap it). It is a plain controlled `<input type="search">` that stays mounted while typing; autocorrect and spell check are off.
4. Click a result to open a read-only [[Popup]] with the whole text; the buttons to save or add it are in the popup's footer.

Without a connection the panel says it could not reach the API, with a *Try again* button. Answers are cached until the app is closed.

## Sources

| Source | D&D 5e API | Open5e |
| --- | --- | --- |
| All sources (default) | SRD 5.1 and 5.2 | A5e and the other third-party documents |
| Official content | SRD 5.1 and 5.2 | none |
| 2014 rules / 2024 rules | that SRD | none |
| A5e | none | the documents of the `a5e` game system (EN Publishing: *Adventurer's Guide*, *Monstrous Menagerie*, *Gate Pass Gazette*, *Dungeon Delver's Guide*) |
| Third-party | none | every other document not published by Wizards of the Coast (Kobold Press, Black Flag, Tome of Heroes, …) |

The SRDs Open5e also hosts are left out there, so official entries come from one place. All search dialogs (library, equipment, creatures) offer the same sources, and the choice is shared between them.

## Open5e

[Open5e](https://open5e.com) (`https://api.open5e.com`, API v2, open source, CORS enabled, no key) hosts OGL and Creative Commons 5e content from many publishers. Its lists are large, so it is searched **on its server** by name: once the query has at least 2 letters and typing pauses (300 ms), up to 50 entries per category are fetched (*Searching Open5e…*; before that the panel says *Type at least 2 letters to search Open5e*). Results are listed after the SRD results, sorted by name, with their book in the line (*A5e · Adventurer's Guide · Level 3 Evocation*, *Tome of Heroes · Background feature: …*, *A5e · Monstrous Menagerie · Medium humanoid · CR 1/2*, *Martial weapon · 10 gp · 2 lb.*). Open5e has no class features or eldritch invocations; with *A5e* or *Third-party* and one of those categories the panel says so. When Open5e cannot be reached, its own error with *Try again* appears; SRD results still show.

| Open5e entry | Library entry |
| --- | --- |
| Feat | Feature: *Prerequisite: …* if any, the text and one line per benefit (*- …*). Source: *Feat · A5e · Adventurer's Guide*, *Feat · Tome of Heroes*. |
| Background | Its feature benefit when it has one (name, text, plus skill, tool and language lines), source *Scholar background · Tome of Heroes*; otherwise the background itself with its benefits and equipment, source *Background · …*. Suggested characteristics are left out. |
| Spell | Like SRD spells: school, casting time (`action` → *1 action*, `10minutes` → *10 minutes*, *or Ritual*), range, components with material, duration and the concentration flag; *At higher levels.* in the text; `damage_roll` as damage when it is plain dice notation. Source: the book, e.g. *A5e · Adventurer's Guide*. |
| Creature | Creature stat sheet like [[#Creatures]]: size and type, CR, XP, AC, HP and hit dice, walking speed (other speeds, senses, defences and languages as proficiency lines), saving throw proficiencies, skills as proficient, expertise or a manual value. Actions with an attack and dice become attacks (dice from the text's *(1d6 + 2)*, reach or range and extra damage in the notes); traits, other actions, bonus actions, reactions and legendary actions become features with the book as source, limits in the name (*(Recharge 5–6)*, *(3/Day)*, *(Costs 2 Actions)*); *(n/Day)* traits also become resources. Notes: alignment and *Imported from Open5e: …*. Spellcasting stays a feature (Open5e has no structured spell list); a creature with legendary actions gets a *Legendary actions* resource per turn. |
| Item | Weapons: notes *1d6 piercing · Finesse · Thrown (range 20/60) · Mastery: Vex*; armor: *AC 17 · Str 15 · Stealth disadvantage*, shields *+2 AC*; other gear without notes. The text shows kind, cost and weight, stats, description and book. |
| Magic item | Notes: kind and rarity (*Wondrous Item, rare (requires attunement)*) plus weapon or armor stats. |

Endpoints: `/v2/documents/?limit=200` (once per session: key, name, `gamesystem.key`, `publisher.key`) and `/v2/feats/`, `/v2/backgrounds/`, `/v2/spells/`, `/v2/creatures/`, `/v2/items/` (magic items in it are left out) and `/v2/magicitems/` with `name__icontains`, `document__key__in` (comma-separated document keys of the source) and `limit=50`. List results already carry the full entries, so no detail requests are needed. Text is Markdown with Windows line breaks; it is turned into plain lines without `**bold**`.

## Saving results

- From the toolbar: *Save to campaign library* / *Save to global library* (*Update in …* when that library has an entry with the same name; asks before replacing it). The button turns into *Saved to … library*.
- From a stat sheet: *Add to sheet* adds a copy to the sheet and saves it to the campaign library, unless the campaign already has an entry with that name (like using a global entry).

What is saved:

| SRD entry | Library entry |
| --- | --- |
| Feat | Feature. Description: *Prerequisite: …* (ability scores, level, required feature) if any, the text, and *Repeatable.* for repeatable 2024 feats. Source: the feat type and SRD, e.g. *General feat · SRD 5.2*, *Feat · SRD 5.1*. |
| Class feature | Feature. Source: class (subclass) and level plus SRD, e.g. *Barbarian (Berserker) 3 · SRD 5.1*, *Barbarian 1 · SRD 5.2*. |
| Eldritch invocation | Feature named without the "Eldritch Invocation:" prefix. Description starts with *Prerequisite: …* (warlock level, cantrip, pact). Source: *Eldritch invocation · SRD 5.1*. |
| Background | 2014: the background's **feature** (e.g. *Shelter of the Faithful*) with its text and the background's skill proficiencies; source *Acolyte background · SRD 5.1*. 2024 backgrounds have no feature of their own, so the entry is the **background** itself: *Ability Scores*, *Feat* (e.g. *Magic Initiate (Cleric)*), *Proficiencies* and the *Equipment* choice; source *Background · SRD 5.2*. The result line says *Background feature: …* or *Background · INT, WIS, CHA · Magic Initiate (Cleric)*. |
| Creature (library *Stat sheets*) | Stat sheet template, converted as in [[#Creatures]]. |
| Spell | Spell with its level and casting details as separate fields: school, casting time (*or Ritual*), range, components (material) and duration, with concentration as its own flag (*Concentration, up to 1 minute* becomes `duration: "Up to 1 minute"`, `concentration: true`). Description: the text and *At higher levels.* Damage: the dice at the spell's own level (e.g. `8d6`, cantrips `1d10`) when they are plain dice notation, so they are clickable on the sheet; healing like `1d8 + MOD` is left out. Source: *SRD 5.1* / *SRD 5.2*. |

## Equipment

Weapon properties also become **tags** (*finesse*, *light*, *versatile*, *thrown*, *mastery: sap*; the detail in brackets stays in the notes), next to the tag of the kind of equipment, for both the SRD search and Open5e. The *Add attack roll* rule ([[Stat Sheet View#Attacks from items]]) reads the *finesse* tag.

*Add from library* on the Equipment card of a stat sheet (view or edit mode) opens the library popup on items; its **Search the SRD** switch shows the same search with the categories *All categories* (default), *Equipment* (weapons, armor, adventuring gear, tools, packs, mounts and vehicles) and *Magic items*. The line under a result says what it is with its cost and weight (*Martial Melee weapon · 15 gp · 3 lb.*, *Medium armor · 50 gp · 45 lb.*, *Equipment Packs · 10 gp*) or, for magic items, its kind and rarity (*Ring, rare (requires attunement)*). *Use this item* adds the item and closes the dialog. In **Add from library → Item from library…** the same switch picks an SRD item for a new [[Item View|item file]] (name asked first). The pack contents *Add from SRD* in the item view still opens the standalone search (`openSrdEquipment`).

| SRD entry | Stat sheet item |
| --- | --- |
| Weapon | Fields: *damage* (*1d8 slashing*), *range* (ranged weapons), *cost*, *weight* and a tag with the kind. Notes: the properties with their ranges or two-handed damage, and the 2024 mastery, e.g. *Finesse · Light · Thrown (20/60)*, *Versatile (1d10) · Mastery: Sap*. |
| Armor, shield | Fields: *armor class* (*16*, *11 + Dex*, *14 + Dex (max 2)* or *+2*), *cost*, *weight*, a kind tag. Notes: *Str 13* and *Stealth disadvantage* where they apply. |
| Equipment pack | Fields: *cost*, tag. Notes: the contents (*Backpack, Bedroll, Torch ×10, …*); the item also keeps them in `contents` so it can be **unpacked** into its items ([[Stat Sheet View#Equipment]]). |
| Ammunition | Quantity of the bundle (20 arrows, 50 needles). |
| Magic item | Notes: kind and rarity, e.g. *Wondrous item, uncommon*; field: *rarity*. |
| Anything else | Name, quantity 1, no notes. |

The fields are the optional stat fields and tags of [[Item Fields]] (the search panel's text still shows everything in one line). The full text (description, special rules) is shown in the search but not copied to the sheet; the notes stay one line. Hand-typed packs are looked up by name (`findPack()`): the remembered edition, or 2024 first and then 2014 with any other source.

Text is converted to plain text: 2014 paragraphs become lines, the 2024 text loses its indentation and `**bold**` markers.

## Creatures

Creatures ("monsters" in the API) are imported in two places, with the same search (edition filter, no category):

- **Add from library → Stat Sheet from library…** (see [[Window Layout#Add from library]]): its popup's **Search the SRD** switch lists creatures; *Use this creature* asks for the file name (the creature's to start with) and creates the sheet in that folder, opening it in edit mode.
- **New file for entry → New Stat Sheet from SRD…** in the right-click menu of a table entry without a file does the same in the folder of the tables file and links the entry to the new sheet ([[Random Tables View#Creating a file for an entry]]; `onCreated` of the request in `creaturePicker.ts`).
- **From SRD…** in the *Add members* card of a party ([[Party View#Adding, moving and removing members]]) opens the same dialog with *Add to party* and *Add with stat sheet*, like the initiative.
- **From SRD…** in the *Add participants* card of an initiative opens **Add a creature from the SRD** with a count, *Add to initiative* (ad-hoc copies) and *Add with stat sheet* (saves the sheet next to the initiative and links the copies), see [[Initiative View#Adding participants]].

The line under a result says what it is (*Small humanoid (goblinoid) · CR 1/4*, *Medium undead · CR 21*); opening it shows a short stat block (AC, HP, speed, abilities, traits, attacks, features).

| SRD creature | Creature stat sheet |
| --- | --- |
| Size, type, subtype | *Race / type* line, e.g. *Small humanoid (goblinoid)* |
| Challenge rating, XP, proficiency bonus | `challengeRating` as a fraction (*1/4*, *1/8*), `xp`, `proficiencyBonus` |
| Armor class, hit points, hit dice | First AC value; current = max HP; the hit point roll (*42d8+126*) |
| Speed | Walking speed in `speed`; other speeds (climb, fly, swim, burrow) as a proficiency line *Speed: climb 40 ft., fly 80 ft.* |
| Saving throws | Proficient saves (the sheet derives the bonus) |
| Skills | Proficient or expertise when the bonus matches ability modifier plus once or twice the proficiency bonus, otherwise a manual value (`skillOverrides`) |
| Senses, languages, vulnerabilities, resistances, immunities, condition immunities | One proficiency line each, e.g. *Senses: Darkvision 60 ft., Passive perception 9* |
| Actions with an attack roll and plain dice | Attack: to-hit, first damage dice and type; notes: reach or range and extra damage (*reach 10 ft · +2d6 fire*). If the text says more (a condition, a save, conditional damage), the full text is also kept as a feature. |
| Traits, other actions, 2024 bonus actions, reactions, legendary actions | Features with the source *Trait / Action / Bonus action / Reaction / Legendary action · SRD 5.x*; limits in the name: *(3/Day)*, *(Recharge 5–6)*, *(Recharges after a Short or Long Rest)* |
| Spellcasting (2014 trait or 2024 action) | `spellcasting` with the ability, slots (2014 casters) and the spell list; each spell's description says *At will* or *2/Day*. The trait's text stays a feature too. |
| Per-day traits and spells | Custom resources recharging on a long rest (*Legendary Resistance* 3, *Power Word Kill* 1) |
| Alignment | Notes: *Alignment: neutral evil* and *Imported from the SRD 5.1 (CC BY 4.0).* |

Importing a creature fetches the text of each of its spells (one request per spell, in parallel; a failed request keeps the name, level and limits only). The number of legendary actions per round is not in the API data: it is read from the legendary actions text (*can take 3 legendary actions*, 3 if missing) and becomes the per-turn resource *Legendary actions*.

## Dragging

In the [[Library#Library as a tab|library tab]] (not in the popups, whose modal backdrop covers every drop target) SRD results of *Features*, *Spells*, *Items* and *Stat sheets* can be dragged. Features, spells and equipment carry the same drag data as library entries (see [[Library#Dragging entries]]), so stat sheets and spell lists copy them right away. A [[Card Index View|card index]] reads the SRD drag data (`srdDrag.ts`, type `application/x-dungeon-manager-srd`) and decides what the entry becomes:

| Choice | Features | Spells | Equipment | Creatures |
| --- | --- | --- | --- | --- |
| **Store in the card** | feature card | spell card | item card | |
| **Create a file** | | | item file next to the card index, with an item card linked to it | stat sheet file next to the card index, with a stat card |
| **Save to the campaign library and link** | library entry (kept when one of that name exists), feature card linked to it | the same | the same | |

Dropped on the sidebar's file tree, equipment, spells and creatures become a local file that is not linked to anything (an item file, a spell list or a stat sheet; the drag also carries `LIBRARY_ENTRY_DRAG_TYPE` without a scope, see [[Library#Dragging entries]]).

Choices that don't exist for a kind are not offered; a creature only has the file choice, so it is created without asking. Otherwise the popup (`SrdDropDialog.tsx`) lists the choices with a one-line explanation each and a switch *Always do this*. The setting *Dragging SRD entries into files* (Files tab, see [[Settings]]) holds the default: *Ask* (the popup), *Store*, *File* or *Library*; it applies wherever an entry is dropped (card index, stat sheet, spell list), see [[Drag and Drop]]. A default that doesn't exist for the dropped kind (a spell with *File*) asks instead. Logic in `srdDrop.ts` (`dropSrdEntry`, `chooseSrdDrop`).

## Coverage

What the API offers (checked December 2026):

| | 2014 (SRD 5.1) | 2024 (SRD 5.2) |
| --- | --- | --- |
| Feats | 1 (Grappler; SRD 5.1 has no other feat) | 17 (origin, general, fighting style, epic boons) |
| Class features | ~375, incl. one subclass per class | ~230, incl. one subclass per class |
| Eldritch invocations | 32 (features `eldritch-invocation-*`) | **none yet**: the API has the Eldritch Invocations feature but not the options; the panel says so |
| Backgrounds | 1 (Acolyte) | 4 (Acolyte, Criminal, Sage, Soldier) |
| Spells | 319 | 339 |
| Equipment | 237 (7 packs with contents) | 182 (7 packs with contents) |
| Magic items | 362 | 262 |
| Creatures | ~330 | 341 |

Some 2024 texts contain hyphens from the PDF's line breaks ("ex- pended"); they are kept as they are.

## Licence and attribution

Open5e content is published by its publishers under the Open Game License 1.0a or Creative Commons licences, as each document states; the panel shows a line crediting Open5e and its publishers whenever Open5e is searched, and every imported entry names its book in `source`.

The SRD 5.1 and SRD 5.2 are published by Wizards of the Coast under the [Creative Commons Attribution 4.0 International License](https://creativecommons.org/licenses/by/4.0/legalcode) (CC BY 4.0). When the D&D 5e API is searched, the panel shows the attribution with links to the API, the SRD of the chosen edition (both with *All*) and the licence, and every imported entry names its SRD in `source`. The wording suggested by Wizards of the Coast:

> This work includes material from the System Reference Document 5.1 ("SRD 5.1") by Wizards of the Coast LLC, available at https://dnd.wizards.com/resources/systems-reference-document. The SRD 5.1 is licensed under the Creative Commons Attribution 4.0 International License, available at https://creativecommons.org/licenses/by/4.0/legalcode.

> This work includes material from the System Reference Document 5.2 ("SRD 5.2") by Wizards of the Coast LLC, available at https://www.dndbeyond.com/srd. The SRD 5.2 is licensed under the Creative Commons Attribution 4.0 International License, available at https://creativecommons.org/licenses/by/4.0/legalcode.

The API itself is MIT licensed. No SRD data is bundled with the app; it is fetched on demand.

## API

REST, JSON, no key, CORS enabled, rate limited to 50 requests per second per IP. Used endpoints (`{edition}` is `2014` or `2024`):

| Path | Used for |
| --- | --- |
| `/api/{edition}/feats` | Feat list (`{ count, results: [{ index, name, url }] }`) |
| `/api/{edition}/features` | Class features and (2014) invocations, told apart by the `eldritch-invocation-` index prefix |
| `/api/{edition}/backgrounds` | Backgrounds: 2014 with `feature: { name, desc }` and `starting_proficiencies`; 2024 with `ability_scores`, `feat` (`{ name, note }`), `proficiencies` and `equipment_options[].desc` |
| `/api/{edition}/spells` | Spell list |
| `/api/{edition}/equipment`, `/api/{edition}/magic-items` | Equipment and magic item lists |
| `/api/{edition}/monsters` | Creature list |
| the `url` of a result | Details of one entry; loaded for the visible results |

2014 details have `desc` (list of paragraphs) and numeric `level`; 2024 details have `description` (string) and `level` as `{ name: "Barbarian 1" }`. Spell `damage` may be an object or a list. 2014 equipment has one `equipment_category` plus `category_range`, `armor_category` or `gear_category`; 2024 equipment has a list `equipment_categories` (the most specific one is shown, e.g. *Martial Melee Weapons* rather than *Weapons*). Packs list `contents: [{ item: { name }, quantity }]` in both. 2024 magic items have the rarity and `attunement` separately; 2014 magic items say both in the first paragraph. Creatures are alike in both editions (`armor_class` list, `speed` object with "30 ft." strings, `proficiencies` with `saving-throw-*` and `skill-*` indexes and their total bonus, `special_abilities`, `actions`, `reactions`, `legendary_actions` with `usage`, `attack_bonus`, `damage`); 2024 adds `bonus_actions` and puts spellcasting into an action instead of a trait, with per-spell `usage` and no slots.

## Code

| File | Contents |
| --- | --- |
| `srdApi.ts` | `srdGet()` (fetch with session cache, failed requests are retried), `listCategory()`, `searchScope()` and `listHits()` (the edition × category pairs of a search for features, spells or equipment, results tagged with both), `getDetail()`, `searchRefs()`, `unavailableReason()`, `findPack()`, and the conversion `toFeature()`, `toSpell()`, `toItem()`, `describeDoc()`, `cleanText()` |
| `SrdSearch.tsx` | The search panel (source, category, search, SRD and Open5e results, attribution); the library dialog and the equipment dialog pass the save / add buttons |
| `open5eApi.ts` | Open5e client: `open5eGet()` (session cache), `scopeDocuments()` (A5e / third-party document keys), `searchOpen5e()`, and the conversion `open5eFeature()`, `open5eSpell()`, `describeOpen5e()`, `open5eText()` |
| `open5eContent.ts` | Open5e creatures and items: `open5eCreatureSheet()`, `open5eCreature()`, `open5eCreatureKind()`, `open5eItem()`, `describeOpen5eItem()` |
| `srdSources.ts` | The sources: `SOURCE_CHOICES`, `sourceEdition()` (D&D 5e API editions), `sourceOpen5e()` (Open5e scope), `open5eCategories()`, `srdCategoryOf()` |
| `SrdEquipmentDialog.tsx`, `equipmentPicker.ts` | The *Add equipment from the SRD* dialog (mounted in `App.tsx`) and its open / close state |
| `srdCreatures.ts` | `toCreatureSheet()` (SRD creature → creature stat sheet), `creatureText()` and `statBlockText()` (stat block for the search), `usageText()` |
| `SrdCreatureDialog.tsx`, `creaturePicker.ts` | The creature dialog (mounted in `App.tsx`) and what it was opened for: a new file in a folder, initiative participants or party members (`openSrdCreatures()`). New files go through `createFileWith()` in the campaign store, which numbers taken names. |
| `srdPrefs.ts` | Remembers the source |

## Related
- [[Library]]
- [[Stat Sheet View]]
- [[Initiative View]]
- [[Tech Stack]]

## Action resources

Besides dice ([[Text View#Dice rolls]]), imported prose (features, spells, items, creature traits and actions, SRD and Open5e) gets the **spending buttons** of [[Markdown Fields#Spending buttons]] (`addUseButtons()` in `src/features/uses/proseUses.ts`; inline code that exists is left alone):

- *a bonus action*, *your reaction*, *an action* → `` `bonus action` ``, `` `reaction` ``, `` `action` ``. Only with an article, so *the Attack action* or *no action* stay text.
- *expend a spell slot of 2nd level or higher*, *expending a 3rd-level spell slot* → the phrase followed by `` (`spell: 2`) `` (the lowest level). *Casting with a spell slot of …* is not spending and stays text.
- Creature traits and actions with a per-day limit (*(3/Day)*, which also become resources): the first usage limit of the text (*once per long rest*, *2 times per day*, *can't use it again until you finish a rest*) is followed by `` (`resource: Name`) `` and *expend 2 charges* by `` (`resource: Name; 2`) ``. Other texts have no resource of their own, so only actions and slots are converted there.

**One import for items.** Every way an SRD or Open5e item enters the app goes through `pickedItem()` (`srd/equipmentPicker.ts`), which drops the search text and moves the prose (`text`) behind the notes: *Add to sheet* in the equipment dialog, *Use this item* and *Save to library* in the library dialog, *Create item*, dragging a result onto a sheet or card index, and the card, library and file choices of a drop (`srdDrop.ts`). New import routes must call it too, so the description cannot go missing again (guarded by the test in `srdDrop.test.tsx`).
