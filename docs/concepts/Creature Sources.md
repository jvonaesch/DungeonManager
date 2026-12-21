---
tags: [concept]
status: experimental
---
# Creature Sources

Back to [[index]] · Code: `src/features/sources/` (`creatureSources.ts`, `CreatureSourceDialog.tsx`, `openCreatureSearch.ts`), types in `src/systems/types.ts` · Related: [[External Extensions]], [[SRD Import]], [[Draw Steel]], [[Game Systems]]

A **creature source** is where an extension's game gets its creatures from, the way the D&D 5e extension has the SRD and Open5e ([[SRD Import#Creatures]]). An extension lists them in `Extension.creatureSources`; the app shows one dialog for all of them. [[Draw Steel]] has the **Steel Compendium**.

## In the app

- *New file for entry* in the [[Random Tables View]] asks `openCreatureSearch()`: the D&D 5e SRD when that extension is on in the campaign (it wins when both are on), else the creature sources of the extensions that are on. The entry reads *From SRD…*, or *From Steel Compendium…* (*From a source…* with several). The add cards of the [[Initiative View]] and the [[Party View]] reach the same search through *From library* (the library's search switch).
- The Library's *Stat sheets* tab has the same *Saved* / *Search …* switch as the SRD search (*Search Steel Compendium*, *Search the sources* with several; when no D&D SRD search is there). The search shows inline (`CreatureSourceSearch`, the body of the dialog): *Create stat sheet* creates it in the open folder, and when the library is picking a sheet, *Use this creature* hands it over (request target `pick`). Without a campaign open (and not picking) it asks to open one. The initiative and party buttons are on the add card, which only shows in *Edit* mode. Results use the shared `SearchResultRow` ([[Library Sources#In the library]]): the feature names as preview, a popup with the creature's features and the actions.
- `CreatureSourceDialog` (mounted in `App.tsx`) has a search field, the results (name and a short line such as the family) and, per result, *Create stat sheet* / *Add to initiative* / *Add to party* with a count, the same actions as the SRD dialog (`CreatureActions.tsx`, shared). A result loads its stat sheet when it is opened.
- With several sources a button row picks one; the choice is remembered.
- Below the results: **Source settings and files** (the source's options, *Reset to defaults*, *Import files…*, *Remove N imported*) and the source's licence note and link.

## What a source provides (`CreatureSource`)

| Member | Meaning |
| --- | --- |
| `id`, `name`, `description`, `attribution`, `homepage` | Identity and the licence text shown under the results |
| `options` | **Parsing options**: `text`, `boolean` or `select` settings with a default and a hint. The app stores the values (`localStorage` `dm-creature-sources`) and hands them to every call |
| `search(query, options, signal)` | Online search by name, returns `CreatureHit`s (`key`, `name`, `summary`); absent for a source that only has files |
| `load(hit, options, signal)` | Builds the stat sheet of a hit |
| `parseFile(name, text, options)` | Reads a downloaded file into stat sheets (throws a readable error); the app stores the result in IndexedDB (`dungeon-manager-sources` database), searches it by name next to the online results (marked *Imported file*) and keeps it usable when the online part is down |
| `fileAccept` | Extensions for the file picker |
| `download` | The **standard data** (`SourceDownload`): `from` and `url` (where it comes from), `note` (what to expect), and `run(options, onProgress, signal)`, which downloads and reads everything into stat sheets. See [[#Getting the data]] |

Importing a creature with the same name replaces the earlier one, so importing a newer download updates the list. The types are part of the [[External Extensions#Host API|host API]] (`CreatureSource`, `CreatureHit`, `SourceOptionDef`, `SourceOptions`); adding them did not change `HOST_API_VERSION`.

## Getting the data

A source with `download` is used **offline**: its search only looks at the creatures stored on the device, never online (`search` and `load` are not called).

- **First use**: while nothing is stored, the search (dialog or library) shows a choice instead of results (`SourceSetupChoice` in `SourceData.tsx`): *Use the standard …* downloads everything (with the source's `from` link and `note`, so the user sees where the data comes from) or *Import files myself…* picks files. The answer is remembered (`setup` in `dm-creature-sources`); the choice shows again whenever nothing is stored.
- **Download**: `downloadSource()` in `creatureSources.ts` runs `download.run`, shows progress (*Downloading 120 of 412…*, *Cancel*) and stores the creatures like imported files (same name replaces); the time of the download is kept (`<source>:download` in the `dungeon-manager-sources` database). Errors are shown once, at the top of the search.
- **Controls** (`SourceDataControls`): how many creatures are stored and from where, *Download the standard …* / *Update standard data*, *Import files…* and *Remove N stored*. They are under *Source settings and data* in the search and on the extension's card in *Settings → Extensions* ([[Settings#Extensions]]).

Sources without `download` keep the old behaviour: online search, with imported files listed next to the results.

## The Steel Compendium (Draw Steel)

Researched facts (December 2026):

- The Steel Compendium publishes the Draw Steel books as data in GitHub repositories of the `SteelCompendium` organisation (`data-bestiary-json`, `data-bestiary-md`, `data-rules-json`, …) under the DRAW STEEL Creator License, which asks for the notice shown in the dialog. No bulk file, release or API suitable for a web page exists: releases are only used by the Obsidian plugin's downloader (assets of GitHub releases cannot be fetched from a page, CORS), and `steelcompendium.io` has no open API.
- `raw.githubusercontent.com` serves each file with CORS, so a page can fetch single files. `data-bestiary-json` holds one JSON file per monster: `Monsters/<Family>/Statblocks/<Name>.json` (name, level, roles, ancestry, ev, stamina, speed, size, stability, free strike, the five characteristics, and features: abilities with keywords, usage, distance, target, cost, trigger and effects with the three power roll tiers, and traits).
- So the extension lists the files with **one** GitHub API request (`git/trees/<branch>?recursive=1`, CORS enabled; the unauthenticated limit is 60 requests an hour per address), caches the list for a day in `localStorage`, and (for its online `search`, which an app with standard data no longer uses) searches the names and families locally and downloads only the creature that is chosen. When GitHub cannot be reached or the limit is hit, the download says so; the user can import the JSON files instead: the user downloads the JSON files (or a clone of the repository) and imports them. It offers the whole bestiary as its standard data (`download`: the list, then every file fetched once, a few at a time; the details live in the extension repository), so after the first use nothing is fetched while searching.

Options (the **parsing options**): *Repository*, *Branch or tag*, *Folder* and *Stat block folder name* (where the files are, so forks and other copies of the data work), *Keep the icons in names*, *Add a source note*. The mapping from a stat block to a Draw Steel creature sheet lives in the extension repository (`src/compendium.ts`): organisation and role from `roles` (`Horde Harrier`), stamina per creature, abilities with tiers, the characteristics that give the power roll bonus (the roll text is kept when none matches), villain actions and triggers, costs inside effects, immunities and the minion captain bonus as features.

Not supported yet: the Markdown format of the compendium (`data-bestiary-md`), the Heroes book (ancestries, classes, kits…), dynamic terrain, a GitHub token for a higher rate limit.

Related: [[Documentation Guidelines]].
