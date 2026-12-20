---
tags: [concept, design]
status: in progress
---
# Extension Packs

Back to [[index]] · Status: in progress: built-in extensions, one system per campaign and **imported code extensions** (`.dmext`, [[External Extensions]], first of them [[Draw Steel]]) are built; `.dmpack` archives, data-only packs, sandboxing and the mapping dialog are not · Related: [[Data Files]], [[Campaign Vault]], [[SRD Import]], [[Stat Sheet Format]], [[Library]]

Research on making Dungeon Manager **game-system agnostic** and **extensible**, in the spirit of Obsidian's community plugins. The core app knows nothing about D&D; everything D&D lives in a bundled **D&D 5e** pack that is installed by default. Campaigns pick a system (D&D 5e, a blank generic one or a custom one) and a set of extensions, and changing either never destroys data.

## Goals (from the request)

1. Other game systems: custom ability scores, categories of proficiencies (skills, saves, anything), and no D&D behaviour in the core.
2. Behaviour packs / extensions, installable like Obsidian plugins.
3. All D&D content moves into the D&D extension (installed by default): the SRD search API, the versatile rule, concentration, death saves, spell slots, and so on.
4. A campaign is created with one system: the default (D&D 5e), another installed one, or a custom one.
5. Backwards compatible: every existing campaign keeps opening unchanged, and changing a campaign's behaviour is non-destructive.
6. For now packs are delivered as compressed archives.

## Where D&D is baked in today

A scan of `src/` (about 41,000 lines without tests) shows the coupling is wide but shallow, mostly in a few seams:

| Seam | Where | Detail |
| --- | --- | --- |
| Fixed six ability keys | `abilitiesSchema` in `src/types/statSheet.ts`; `ABILITY_ORDER` / `ABILITY_NAMES` in `stat-sheet/abilities.ts`; 16 files mention `str`/`dex`/`abilities` | The stored shape is `{ str, dex, con, int, wis, cha }`, and `savingThrowProficiencies` / `savingThrowOverrides` are keyed by it. |
| Fixed skill list | `SKILLS` in `abilities.ts` (18 skills, each bound to an ability), used by `StatSheetView`, `srdCreatures`, `open5eContent` | `skills` is stored by skill id with level 1 or 2 (proficient / expertise). |
| Hard-coded formulas | `abilities.ts` | Modifier `floor((score-10)/2)`, proficiency bonus by level or CR, save DC `8 + prof + mod`, passive perception, initiative = Dex. |
| Hard-coded ability uses | `linkedSheets.ts` (`'con'` for concentration), `itemAttack.ts` (`'str'`/`'dex'`, finesse, ranged), `hitDice.ts`, `HitDiceRows.tsx`, `ShortRestDialog.tsx` (`'con'`) | Seven spots, easy to find. |
| D&D sheet fields | `statSheetSchema` | `hitDice`, `hitDiceUsed`, `spellcasting` (slots by level 0 to 9), `concentration`, `deathSaves`, `inspiration`, `classes`, `challengeRating`, `race`, `currency` (cp/sp/ep/gp/pp). |
| D&D mechanics | `initiative/concentration.ts`, `deathSaves.ts`, `stat-sheet/rest.ts`, `hitDice.ts`, `items/itemFields.ts` (versatile, finesse, properties), `uses/` | Short and long rest semantics, concentration save DC, death saves. |
| Content search | `features/srd/` (23 files: dnd5eapi.co, Open5e, source filters, creature and equipment pickers, drop dialogs) | The "exact search API" the request mentions; also referenced from the library dialog, card index, settings and the tables view. |
| Library vocabulary | `features/library/` | Feature, spell, item, table and sheet libraries; spells have a 0 to 9 level and schools. The library mechanism (campaign and global scope, links, rename propagation) is generic, the entry kinds are not. |
| Docs, labels, example | `project.md`, `docs/`, `examples/example-campaign/` | The example campaign becomes the D&D pack's demo content. |

What is already generic and stays in the core: the vault, documents and autosave, tiles and tabs, file tree, markdown text, `[[links]]` and embeds, the card index, the dice roller and its notation, drag and drop, the library mechanism, turn order, rounds, HP, status effects and durations. Data files already use `z.looseObject`, so unknown fields survive saving; that is the base for non-destructive changes.

## Concepts

One mechanism, three roles. A **pack** is a bundle with a manifest. Its `kind` says what it may contribute:

- **system**: defines a game's rules vocabulary (what a stat sheet is made of). Exactly one per campaign.
- **extension**: adds behaviour or content on top of a system (any number per campaign).
- **content**: only library entries, templates and cards (no behaviour). Needs no code at all.

The D&D 5e pack is a system plus its D&D extension parts, shipped inside the app and registered through the same API a downloaded pack uses. That "dogfooding" keeps the extension API honest: if D&D cannot be written with it, nothing else can.

### What a system defines (data, no code)

```jsonc
{
  "attributes": [{ "id": "str", "name": "Strength", "abbr": "STR", "default": 10 }],
  "modifier": "floor((score - 10) / 2)",           // or "score", or "none" (attribute is its own bonus)
  "proficiencyCategories": [
    { "id": "save",  "name": "Saving Throws", "levels": [0, 1], "bonusFrom": "proficiency" },
    { "id": "skill", "name": "Skills", "levels": [0, 1, 2], "items": [
        { "id": "stealth", "name": "Stealth", "attribute": "dex" } ] }
  ],
  "derived": [{ "id": "initiative", "name": "Initiative", "formula": "mod(dex) + initiativeBonus" }],
  "resourceTypes": [{ "id": "spellSlot", "name": "Spell slot", "restoredOn": ["longRest"] }],
  "rests": [{ "id": "short", "name": "Short rest" }, { "id": "long", "name": "Long rest" }],
  "conditions": ["Blinded", "Charmed"],
  "sheet": { "sections": ["abilities", "save", "skill", "equipment", "features"] }
}
```

- **Categories of proficiencies** replace "saving throws" and "skills" as two hard-coded lists: a category has items, optionally each bound to an attribute, and proficiency levels as multipliers of a bonus (D&D: 0, 1, 2; another game: ranks 0 to 5 or a flat step). A game with no attributes can still have a category.
- **Formulas** use a tiny safe expression language (numbers, `+ - * /`, `floor`, `ceil`, `min`, `max`, attribute and stat references). It is written in-tree (a few hundred lines with tests) and needs no dependency and no `eval`. It is enough for modifiers, save DCs, passive scores and derived stats.
- **Sheet layout** is a list of section ids the core knows (header, attributes, a proficiency category, resources, equipment, features, notes), so the generic sheet is assembled from the system's definitions. D&D-only sections (spell slots, death saves, hit dice) are contributed by the D&D extension as section components.

### What an extension can contribute (contribution points)

| Point | Example (D&D) | Needs code |
| --- | --- | --- |
| Rule data (above) | Six abilities, 18 skills | no |
| Library entry kinds | Spells with level and school | schema only |
| Content sources | The SRD and Open5e search (`ContentSource`: `search(query, category)`, `toLibraryEntry(hit)`) | yes |
| Sheet sections | Spell slots, death saves, hit dice, inspiration | yes |
| Event hooks | `onDamageTaken` (concentration save hint), `onTurnStart`, `onRest` (hit dice, slots), `onRoll` | yes |
| Item rules | Versatile, finesse, ranged, the attack's ability choice | yes |
| Settings pages | SRD source filter, concentration check mode | yes |
| Commands and menu entries | "Add SRD creature…" | yes |
| New data file types | A game-specific file type | schema + view |

The core needs a few **registries** for this: today `dataFileSchemas` in `types/dataFile.ts` is a closed object and the library kinds are hard-wired; both become registries that the core and packs fill at start-up. Rest, concentration and death-save logic become hooks that the D&D extension registers, and the core fires the generic events (damage, turn, rest, roll).

### Data code vs executable code

Obsidian plugins run arbitrary JavaScript with full vault access. That is simple but risky, and Dungeon Manager runs as a PWA, an Electron app (Node-capable shell) and an Android app. Recommendation, in order:

1. **Phase one: data-only packs.** Systems, content packs and rule tweaks need only JSON, the expression language and library content. No third-party code runs. This already delivers "other game systems" and "custom" campaigns.
2. **First-party code is trusted.** The D&D extension is compiled into the app and uses the same registration API.
3. **Later: third-party code**, only with an explicit install confirmation showing the manifest's `permissions` (network hosts, writes outside the extension's own namespace), run in a sandboxed iframe or Worker behind a message API (the hooks above become messages). Never `eval` inside the main page; the Electron renderer must not get Node access for it. Needs a CSP review (`connect-src` for declared hosts).

The request says packs ship as compressed archives for now; that fits all three, since the archive format does not decide whether `main.js` exists.

## Pack format (`.dmpack`, a zip)

```text
dnd5e.dmpack (zip)
├── manifest.json        id, name, version, apiVersion, kind, requires, author, license, permissions
├── system.json          the system definition above (kind: system)
├── content/             library entries, card indexes, stat sheet templates, tables, as normal data files
├── main.js              optional, only for code packs, not in phase one
├── icons/ assets/       images (the app's own icon set is not replaced)
└── LICENSE, ATTRIBUTION.md   e.g. the CC BY 4.0 notice the SRD needs
```

- `manifest.json` is validated with zod like every other file. `apiVersion` is a semver range checked against the app so old packs fail with a clear message instead of misbehaving. `requires` lists other pack ids and ranges.
- The repo already has `features/campaign/zip.ts` (`createZip`, `readZip`, CRC-32, using `DecompressionStream`), so **no new dependency** is needed to read or write packs. Limits to add: maximum size, maximum entries, path checks against `..` and absolute paths (zip slip), and no executable code in phase one.
- **Install location**: packs are installed per user, not per campaign: browser private storage (OPFS) for web and PWA, the app's data folder for desktop, app storage on Android. Installing means unzipping into `packs/<id>/<version>/`.
- **Campaign portability** (campaigns are shared as folders or zips): a campaign records the packs it needs, and an option *Include packs in this campaign* copies them into `.dungeon-manager/packs/`, so a player who opens the folder gets the same rules without searching. A campaign whose pack is missing offers to install it from the bundled copy or a file; without it the campaign opens read-only on the generic fallback (all values still shown from the raw JSON), never failing or rewriting.
- An in-app *Install pack…* picks an `.dmpack` file (drag and drop works too); a *Packs* page in [[Settings]] lists installed packs, versions, enable/disable and remove. A registry/browse feature is out of scope for now.

## Campaign configuration

A new `.dungeon-manager/campaign.json` (hidden from the tree like the other app files):

```json
{
  "version": 1,
  "system": { "id": "dnd5e", "version": "1.0.0" },
  "extensions": [{ "id": "dnd5e-srd", "version": "1.0.0", "enabled": true, "settings": {} }]
}
```

- **No `campaign.json` means D&D 5e** with all D&D extensions on. Existing campaigns and the example campaign need no migration and keep working byte for byte. The file is created only when someone changes the campaign's system or extensions.
- **Creating a campaign** (browser or folder) gets a step *Rules*: *D&D 5e* (default), *Generic* (a built-in minimal system: a free list of attributes and categories), or any installed system; *Custom* is Generic plus the campaign's own `system.json` in `.dungeon-manager/` (same format as a pack's, with a UI editor later). A custom system can be exported as a pack, so authors do not need a separate tool.
- A sheet can optionally name a `system` of its own, so one campaign may mix creatures of different games later; the campaign's system is the default.

## Backwards compatibility and non-destructive changes

- **Storage compatibility.** The D&D system maps its fields through an adapter: `abilities.str` and `skills.stealth` stay exactly where they are. A generic sheet gets `attributes: { id: value }` and `proficiencies: { category: { id: level } }`; the core reads and writes through the active system's adapter. No existing file is rewritten on open or migrated in bulk.
- **Namespaced extension data.** Extensions write only to `ext["<packId>"]` on a file (and to their own `.dungeon-manager/ext/<id>/` files), and never to core fields. Unknown namespaces survive saving because schemas are loose. Disabling or uninstalling a pack hides its UI but keeps the data; installing it again brings everything back.
- **Lazy, in-memory migrations.** A pack that changes its data format ships migrations from version *n* to *n+1*. They run when a file is read, and the result is written only when the user edits that file. Before the first write after a migration, the old text is kept (the app already has `history.ts` and `deleteHistory.ts` for undo and trash; a `.dungeon-manager/backup/` copy per migrated file is the proposal).
- **Switching a campaign's system** is a mapping, never a conversion in place: a dialog lists the old attributes and categories next to the new ones, the user maps or ignores each, and unmapped values stay in the file (shown in a collapsed *Unmapped values* block) instead of being dropped. The dialog shows a dry-run summary first and can be undone from the history.
- **Missing pieces never block.** Unknown pack, unknown attribute or unknown category: show the raw value with its id, keep it, and offer to install.

## Proposed phases

1. **Seams (no behaviour change).** Replace the hard-coded ability and skill uses (the seven spots above) with a `System` object that the code receives from a context; introduce the expression evaluator; D&D 5e is defined in `src/extensions/dnd5e/` as the one built-in system. All existing tests and the example campaign must stay identical.
2. **Generic stat sheet.** Attributes and proficiency categories rendered from definitions, with the D&D adapter, `ext` namespace and a Generic system. Resource and rest types made data-driven.
3. **Extract D&D.** Move `features/srd`, concentration, death saves, hit dice, spell slots, versatile and finesse, D&D library kinds and settings behind registries and hooks, into the built-in D&D extension; the core must compile and its tests pass with that extension absent (a CI check: build with the extension excluded).
4. **Campaign config and creation flow.** `campaign.json`, the *Rules* step, the mapping dialog.
5. **Pack archives.** Manifest schema, `.dmpack` read and write (via `zip.ts`), install location per platform, Packs settings page, export a custom system as a pack, include packs in a campaign.
6. **Third-party code (optional, later).** Sandbox, permissions, CSP.

Phases 1 to 3 are large internal refactors with no user-visible change, so they carry the risk; a good first step is phase 1 plus the tests that prove the example campaign renders the same.

## Decisions so far

- **Sheet layout**: systems pick and order known sections; extensions may register their own, prefixed with their id (question 4). See [[Game Systems#Sheet layout]].
- **D&D can be disabled per campaign** by choosing another system; it is on by default, and *Settings → Play → Game system* sets the default for new campaigns (question 3). Campaigns without `campaign.json` stay D&D 5e.
- **Per-sheet systems** come later (question 5); the sheet already records its `system`.
- Phases 1 to 4 are partly built without pack archives: the D&D code moved into `src/extensions/dnd5e/` where it belonged to the sheet; the SRD import and D&D library kinds are still in `features/` and gated by `useSrdAvailable()`.

## Open questions for the owner

1. **Executable packs**: is data-only (phases 1 to 5) enough for a first release, with code packs only from first-party? Third-party code needs a sandbox and a security review.
2. **Install scope**: per user with an optional copy into the campaign (proposed), or only inside the campaign folder (simplest to share, but duplicates the D&D pack in every campaign)?
3. **Can the D&D extension be disabled or removed?** Proposed: it can be disabled per campaign (a Generic campaign has it off) but stays installed and cannot be deleted from the app.
4. **Sheet layout**: is it enough that systems pick and order known sections, or should authors define full layouts declaratively? The first is far simpler and fits nearly all games.
5. **Mixed systems in one campaign** (per-sheet `system`): needed early, or later?
6. **Naming**: "system", "extension" and "pack" are used as above; confirm or rename before the UI text is written.
7. **Dependencies**: none are needed for the proposal (own zip code, own expression evaluator). A sandbox for phase 6 may need a proposal in [[Tech Stack]].

Related: [[Data Files]], [[Campaign Vault]], [[Stat Sheet Format]], [[SRD Import]], [[Library]], [[Settings]], [[Documentation Guidelines]].
