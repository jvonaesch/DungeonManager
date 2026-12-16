---
tags: [ui]
---
# Spell Links

Back to [[index]] · Code: `src/features/spell-list/` (`spellLinks.ts`, `spellLinkMenu.ts`, `useSpellLookup.ts`) · Schema: `spellLinkSchema` in `src/types/statSheet.ts`

A spell can be **linked** to another spell instead of being ad hoc, much like a participant of an [[Initiative View|initiative]] is linked to a stat sheet with *sync* on or off. The link is the `link` field of a spell, on stat sheet spells ([[Stat Sheet Format]]) and on the cards of a [[Spell List View|spell list]]:

| Field | Meaning |
| --- | --- |
| `global` | Name of a spell in the **global library** ([[Library]]), the top of the hierarchy. |
| `library` | Name of a spell in the **campaign library**. |
| `file`, `spell` | Path of a spell list file and the `id` of the spell in it. |
| `sync` | `true`: the spell **updates**, it shows the content of its source (name, level, damage, casting details, concentration, description) and its own copy is ignored. Absent: it keeps its own copy and only remembers where it came from. |

## Hierarchy

**Global library → campaign library → spell lists and card indexes → character spell.** Every level may link to any level above it: a list spell to a global or campaign library spell, a stat sheet spell to a list spell or directly to either library. A synced spell shows what its source shows, so a change of a library spell reaches the lists and the sheets that follow it. Cycles are cut and a missing source (a deleted file or spell, or a global spell this browser does not have) leaves the spell's own copy. Picking a spell for a link (*Link to library spell…*) links to the library the spell was picked from; links made before the global library became linkable point at the campaign library copy and keep working (nothing is migrated). A spell chosen from the SRD is saved to the campaign library first, since it is in no library yet.

## Link options

In the `...` menu of a spell (stat sheet in edit mode, spell list card):

- **Link to library spell…** (spells without a link): pick a spell from the global or campaign library, the spell takes its content and updates from it.
- **Updates from the spell list / global library / campaign library** (linked spells, a tick when on): switches updating off (the spell keeps what it shows as its own, editable copy, the link stays) or on again (the source's content replaces the copy).
- **Open spell list** (links to a list): opens the list file in a new tab. A link can also point at a spell **card of a [[Card Index View|card index]]** (same `file` and `spell` fields; the spell cards of an index are read as a spell list).
- **Unlink**: removes the link and keeps the content shown now.

Linked spells show a small `link` icon. On a stat sheet a synced spell is read-only in edit mode. The initiative and party spell list show the linked content too. Links to a spell list file follow the file when it is renamed or moved ([[Documents#Renames and deletions]]).

## Editing a linked spell

On a card of a [[Spell List View|spell list]] or [[Card Index View|card index]], and in the Spellcasting card of a [[Stat Sheet View|stat sheet]] (edit mode), a synced spell **can be edited**: in edit mode its fields stay editable, but the change is written to the **source** (the end of its chain of synced links: the global or campaign library entry, or the spell of another file) and not to the card. The card shows no hint about it, although every spell and sheet that follows the source shows the change. The name of a spell that follows a library entry cannot be changed there (links find library spells by name); rename it in the library. To edit only the card's own version, switch updating off in the `...` menu. Code: `spellSource.ts` (`sourceOf()`, `writeSource()`).

## Pulling spells between lists and sheets

- A spell card dragged from a spell list onto the Spellcasting card of a sheet (edit mode) adds the spell **linked and updating** (`file`, `spell`, `sync`).
- A spell of a sheet dragged by its `...` button onto a spell list is **copied into the list** (a new card; only a link to the library is kept) and the sheet's spell is **linked to the new card**, updating.

On stat sheets a linked spell's name is a link to its source, the menu offers links to a library spell of the **same name**, a spell whose source is gone is decoupled and *Save to library* links the spell to the saved entry: see [[Library Links]].
