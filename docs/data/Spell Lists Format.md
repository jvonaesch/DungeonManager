---
tags: [data]
---
# Spell Lists Format

Back to [[index]] · Part of [[Data Files]] · Code: `src/types/spellLists.ts` · Shown in [[Spell Lists View]]

**Experimental.** A Spell Lists file holds several **spell lists** (a wizard's spells, a ritual book, the spells of a cult). It mirrors the [[Random Tables Format]] and does **not** replace the [[Library#Spells|spell library]]. `type` is `"spellLists"`, `version` is `1`.

## Fields

| Field | Type | Notes |
| --- | --- | --- |
| `name` | string | E.g. "Spell Lists". |
| `lists` | List[] | In display order. |

### List

| Field | Type | Notes |
| --- | --- | --- |
| `id` | string | Unique in the file. |
| `name` | string | Shown as the card title. |
| `spells` | Spell[] | In display order. |

### Spell

The fields of a spell of a [[Stat Sheet Format|stat sheet]] (`name`, `level` 0 to 9, `description` markdown, `damage` dice, `school`, `castingTime`, `range`, `components`, `duration`, `concentration`), plus an `id` that is unique in the file. `prepared` is not used.

```json
{
  "type": "spellLists",
  "version": 1,
  "name": "Wizard spells",
  "lists": [
    {
      "id": "list-a1b2c3",
      "name": "Evocation",
      "spells": [{ "id": "spell-d4e5f6", "name": "Fire Bolt", "level": 0, "damage": "1d10", "school": "Evocation" }]
    }
  ]
}
```
