---
tags: [concept]
status: experimental
---

# Library Sources

Back to [[index]] · Code: `src/features/library/LibrarySourceSearch.tsx`, `src/features/library/SearchResultRow.tsx`, `src/features/sources/librarySources.ts`, types in `src/systems/types.ts` · Related: [[Creature Sources]], [[Library]], [[SRD Import]], [[External Extensions]], [[Draw Steel]]

A **library source** is an online collection of features and items that an extension brings to the [[Library]], the way the D&D 5e extension brings the SRD. An extension lists them in `Extension.librarySources`. [[Draw Steel]] has the **Steel Compendium** (features, abilities and perks as features, treasures as items).

## In the library

- When the campaign has no SRD search (the D&D 5e extension is off) and an extension that is on has a library source for the kind, *Features* and *Items* get the switch *Saved* / *Search Steel Compendium* (*Search the sources* with several), like *Saved* / *Search the SRD* (and like *Search Steel Compendium* on *Stat sheets*, see [[Creature Sources]]).
- The search looks and works like the SRD search: one search field, the results listed right away (20 at a time, *Show more*) and filtered as you type, the source's licence note at the bottom. With several sources a select picks one.
- Every result is a `SearchResultRow`, the same row as the SRD results and the [[Creature Sources|creature source]] results: name, a muted line (e.g. `1st echelon · consumable`) and a preview of the text; pressing it opens a [[Popup]] with the whole text and the actions.
- The actions are the SRD ones: in the library editor *Create item* (with a campaign open) and *Save to / Update in* either library; in the pick dialogs *Add to sheet* / *Use this item*. Results drag like SRD results ([[SRD Import#Dragging]]) and have the same right-click menu.

## What a source provides (`LibrarySource`)

| Member | Meaning |
| --- | --- |
| `id`, `name`, `attribution`, `homepage` | Identity and the licence text under the results |
| `kinds` | `features` and/or `items` |
| `search(kind, query, signal)` | The entries whose name matches every word; an empty query lists all of them |
| `load(kind, hit, signal)` | The feature (`name`, `description`, `source`) or item (`name`, `notes`, `rarity`, `tags`, …) of a hit |

## The Steel Compendium

The extension reads `SteelCompendium/data-unified`. That repository holds about 37,000 files, too many for one GitHub file list (the API cuts the list off at 7 MB, so the treasures were missing). It also publishes an index per type, `en/unified/md/_index/<type>.md` (a Markdown list of names and paths): the extension fetches the feature, perk and treasure indexes from `raw.githubusercontent.com` (no API limit), caches them for a day and fetches each entry's JSON (`en/unified/json/…`) when it is shown.

Related: [[Documentation Guidelines]].
