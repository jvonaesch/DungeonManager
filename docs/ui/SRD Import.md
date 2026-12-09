---
tags: [ui, data]
---
# SRD Import

Back to [[index]] · Code: `src/features/srd/` · Styles: `src/styles/library.css` · Part of the [[Library]]

The library dialog can search the **D&D 5e System Reference Document** and save what it finds as library entries: feats, class features and eldritch invocations as features, and spells as spells. The Equipment card of a stat sheet searches its equipment and magic items ([[#Equipment]]). The data comes from the free, open source [D&D 5e API](https://www.dnd5eapi.co) (`https://www.dnd5eapi.co`, source: [5e-bits/5e-srd-api](https://github.com/5e-bits/5e-srd-api), data: [5e-bits/5e-database](https://github.com/5e-bits/5e-database)).

## Using it

Open the [[Library]] (toolbar, or *Add from library* / *Add spell from library* on a stat sheet in edit mode) and switch to **Search the SRD**:

1. Pick the **rules edition**: *All rules editions* (default), *2014 rules (SRD 5.1)* or *2024 rules (SRD 5.2)*. The choice is remembered in this browser (`localStorage` key `dm-srd`, version 2; earlier saved choices were reset to *All* once).
2. For features, pick the **category**: *All categories* (default), *Feats*, *Class features* or *Eldritch invocations*. Spells have no category.
   - With *All*, each result line starts with where it comes from (*SRD 5.2 · Feats · …*), so entries that exist in both editions (e.g. Grappler) can be told apart. Same names are listed 2014 first.
   - *All* leaves out what the API does not have (2024 invocations); only picking *2024* and *Eldritch invocations* explicitly explains that they are missing.
3. Type in the search field: results whose name contains every word, sorted by name. The first 20 are shown (*Show more* adds 20); under each name a short line says what it is (e.g. *General feat · Level 4+*, *Barbarian (Berserker) 3*, *Eldritch invocation · 5th level · Pact of the Blade*, *Level 3 Evocation*) and the start of its text.
4. Click a result to read the whole text and save or add it.

Without a connection the panel says it could not reach the API, with a *Try again* button. Answers are cached until the app is closed.

## Saving results

- From the toolbar: *Save to campaign library* / *Save to global library* (*Update in …* when that library has an entry with the same name; asks before replacing it). The button turns into *Saved to … library*.
- From a stat sheet: *Add to sheet* adds a copy to the sheet and saves it to the campaign library, unless the campaign already has an entry with that name (like using a global entry).

What is saved:

| SRD entry | Library entry |
| --- | --- |
| Feat | Feature. Description: *Prerequisite: …* (ability scores, level, required feature) if any, the text, and *Repeatable.* for repeatable 2024 feats. Source: the feat type and SRD, e.g. *General feat · SRD 5.2*, *Feat · SRD 5.1*. |
| Class feature | Feature. Source: class (subclass) and level plus SRD, e.g. *Barbarian (Berserker) 3 · SRD 5.1*, *Barbarian 1 · SRD 5.2*. |
| Eldritch invocation | Feature named without the "Eldritch Invocation:" prefix. Description starts with *Prerequisite: …* (warlock level, cantrip, pact). Source: *Eldritch invocation · SRD 5.1*. |
| Spell | Spell with its level. Description: first line with level and school, casting time (*or Ritual*), range, components (material), duration (*Concentration, …*); then the text and *At higher levels.* Damage: the dice at the spell's own level (e.g. `8d6`, cantrips `1d10`) when they are plain dice notation, so they are clickable on the sheet; healing like `1d8 + MOD` is left out. Source: *SRD 5.1* / *SRD 5.2*. |

## Equipment

*Add from SRD* on the Equipment card of a stat sheet (edit mode) opens **Add equipment from the SRD**: the same search with the categories *All categories* (default), *Equipment* (weapons, armor, adventuring gear, tools, packs, mounts and vehicles) and *Magic items*. The line under a result says what it is with its cost and weight (*Martial Melee weapon · 15 gp · 3 lb.*, *Medium armor · 50 gp · 45 lb.*, *Equipment Packs · 10 gp*) or, for magic items, its kind and rarity (*Ring, rare (requires attunement)*). *Add to sheet* adds the item and closes the dialog. Equipment has no library; items go straight onto the sheet.

| SRD entry | Stat sheet item |
| --- | --- |
| Weapon | Notes: damage and type, properties with their ranges or two-handed damage, and the 2024 mastery, e.g. *1d4 piercing · Finesse · Light · Thrown (20/60)*, *1d8 slashing · Versatile (1d10) · Mastery: Sap*. |
| Armor, shield | Notes: *AC 16*, *AC 11 + Dex*, *AC 14 + Dex (max 2)* or *+2 AC*, plus *Str 13* and *Stealth disadvantage* where they apply. |
| Equipment pack | Notes: the contents (*Backpack, Bedroll, Torch ×10, …*); the item also keeps them in `contents` so it can be **unpacked** into its items plus a pouch ([[Stat Sheet View#Equipment]]). |
| Ammunition | Quantity of the bundle (20 arrows, 50 needles). |
| Magic item | Notes: kind and rarity, e.g. *Wondrous item, uncommon*. |
| Anything else | Name, quantity 1, no notes. |

The full text (description, special rules) is shown in the search but not copied to the sheet; the notes stay one line. Hand-typed packs are looked up by name (`findPack()`): the remembered edition, or 2024 first and then 2014 with *All*.

Text is converted to plain text: 2014 paragraphs become lines, the 2024 text loses its indentation and `**bold**` markers.

## Coverage

What the API offers (checked December 2026):

| | 2014 (SRD 5.1) | 2024 (SRD 5.2) |
| --- | --- | --- |
| Feats | 1 (Grappler; SRD 5.1 has no other feat) | 17 (origin, general, fighting style, epic boons) |
| Class features | ~375, incl. one subclass per class | ~230, incl. one subclass per class |
| Eldritch invocations | 32 (features `eldritch-invocation-*`) | **none yet**: the API has the Eldritch Invocations feature but not the options; the panel says so |
| Spells | 319 | 339 |
| Equipment | 237 (7 packs with contents) | 182 (7 packs with contents) |
| Magic items | 362 | 262 |

Some 2024 texts contain hyphens from the PDF's line breaks ("ex- pended"); they are kept as they are.

## Licence and attribution

The SRD 5.1 and SRD 5.2 are published by Wizards of the Coast under the [Creative Commons Attribution 4.0 International License](https://creativecommons.org/licenses/by/4.0/legalcode) (CC BY 4.0). The panel always shows the attribution with links to the API, the SRD of the chosen edition (both with *All*) and the licence, and every imported entry names its SRD in `source`. The wording suggested by Wizards of the Coast:

> This work includes material from the System Reference Document 5.1 ("SRD 5.1") by Wizards of the Coast LLC, available at https://dnd.wizards.com/resources/systems-reference-document. The SRD 5.1 is licensed under the Creative Commons Attribution 4.0 International License, available at https://creativecommons.org/licenses/by/4.0/legalcode.

> This work includes material from the System Reference Document 5.2 ("SRD 5.2") by Wizards of the Coast LLC, available at https://www.dndbeyond.com/srd. The SRD 5.2 is licensed under the Creative Commons Attribution 4.0 International License, available at https://creativecommons.org/licenses/by/4.0/legalcode.

The API itself is MIT licensed. No SRD data is bundled with the app; it is fetched on demand.

## API

REST, JSON, no key, CORS enabled, rate limited to 50 requests per second per IP. Used endpoints (`{edition}` is `2014` or `2024`):

| Path | Used for |
| --- | --- |
| `/api/{edition}/feats` | Feat list (`{ count, results: [{ index, name, url }] }`) |
| `/api/{edition}/features` | Class features and (2014) invocations, told apart by the `eldritch-invocation-` index prefix |
| `/api/{edition}/spells` | Spell list |
| `/api/{edition}/equipment`, `/api/{edition}/magic-items` | Equipment and magic item lists |
| the `url` of a result | Details of one entry; loaded for the visible results |

2014 details have `desc` (list of paragraphs) and numeric `level`; 2024 details have `description` (string) and `level` as `{ name: "Barbarian 1" }`. Spell `damage` may be an object or a list. 2014 equipment has one `equipment_category` plus `category_range`, `armor_category` or `gear_category`; 2024 equipment has a list `equipment_categories` (the most specific one is shown, e.g. *Martial Melee Weapons* rather than *Weapons*). Packs list `contents: [{ item: { name }, quantity }]` in both. 2024 magic items have the rarity and `attunement` separately; 2014 magic items say both in the first paragraph.

## Code

| File | Contents |
| --- | --- |
| `srdApi.ts` | `srdGet()` (fetch with session cache, failed requests are retried), `listCategory()`, `searchScope()` and `listHits()` (the edition × category pairs of a search for features, spells or equipment, results tagged with both), `getDetail()`, `searchRefs()`, `unavailableReason()`, `findPack()`, and the conversion `toFeature()`, `toSpell()`, `toItem()`, `describeDoc()`, `cleanText()` |
| `SrdSearch.tsx` | The search panel (edition, category, search, results, attribution); the library dialog and the equipment dialog pass the save / add buttons |
| `SrdEquipmentDialog.tsx`, `equipmentPicker.ts` | The *Add equipment from the SRD* dialog (mounted in `App.tsx`) and its open / close state |
| `srdPrefs.ts` | Remembers the edition |

## Related
- [[Library]]
- [[Stat Sheet View]]
- [[Tech Stack]]
