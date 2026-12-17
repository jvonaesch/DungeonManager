---
tags: [ui]
---
# Feature Links

Back to [[index]] · Code: `src/features/features/` (`featureLinks.ts`, `featureLinkMenu.ts`, `useFeatureLookup.ts`) · Schema: `featureLinkSchema` in `src/types/statSheet.ts`

Features work like [[Item Links|items]] and [[Spell Links|spells]]: a feature of a stat sheet ([[Stat Sheet Format]]) or a feature card of a [[Card Index View|card index]] ([[Card Index Format]]) can be **linked** to another feature instead of being an own copy. The `link` field:

| Field | Meaning |
| --- | --- |
| `global` | Name of a feature in the **global feature library** ([[Library]]), the top of the hierarchy. |
| `library` | Name of a feature in the **campaign feature library**. |
| `file`, `feature` | Path of a card index file and the `id` of the feature card in it. |
| `sync` | `true`: the feature **updates**, it shows the content of its source (`name`, `description`, `source`). Absent: it keeps its own copy and only remembers where it came from. |

A linked feature may omit `description` in the file (it reads as an empty text), so linking to a feature card does not make the sheet invalid. The hierarchy, cycles and missing sources behave as for items; a missing source **decouples** the feature ([[Library Links#Source gone decoupled]]). *Add from library* on a stat sheet adds a feature **linked and updating** to the global or campaign library entry (the global library is no longer copied into the campaign library). A synced feature on a sheet can be edited like on a card ([[#Editing a linked feature]]: the change is written to its source; the name stays a link to the source, [[Library Links]], unless the source is a card), and its `...` menu has the link options, including links to a same-named library feature.

## Feature cards of a card index

A feature card has the same link options in its `...` menu, a link icon and a name that links to the source ([[Library Links]]). A source that is gone decouples the card, and *Save to library* links it to the saved entry.

## Editing a linked feature

On a feature card a synced feature **can be edited**: the change is written to the **source** (the end of its chain of synced links: the global or campaign library entry, or a feature card of another file) and a note on the card says where. The source text is editable too, and a long one is cut off with an ellipsis (the full text is the tooltip). The name of a feature that follows a library entry cannot be changed there (links find library features by name). Code: `featureSource.ts`.
