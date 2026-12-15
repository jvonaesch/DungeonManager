---
tags: [data]
---
# Spell List Format

Back to [[index]] · Part of [[Data Files]] · Code: `src/types/spellList.ts` · Shown in [[Spell List View]]

**Deprecated:** this file type gets no new features; use *spell* cards in a [[Card Index Format|card index]] instead.

A Spell List file (still read and written, but no longer offered when creating files; a [[Card Index Format|card index]] holds spells too) is **one list of spells** (a wizard's spells, a ritual book, the spells of a cult), shown as one card per spell. It mirrors the [[Random Tables Format]] (file, then cards) and does **not** replace the [[Library#Spells|spell library]]. `type` is `"spellList"`, `version` is `1`.

## Fields

| Field | Type | Notes |
| --- | --- | --- |
| `name` | string | E.g. "Wizard spells". |
| `spells` | Spell[] | In display order. |

### Spell

The fields of a spell of a [[Stat Sheet Format|stat sheet]] (`name`, `level` 0 to 9, `description` markdown, `damage` dice, `school`, `castingTime`, `range`, `components`, `duration`, `concentration`, `link`), plus an `id` that is unique in the file. `prepared` is not used. `link` is described in [[Spell Links]].

```json
{
  "type": "spellList",
  "version": 1,
  "name": "Wizard spells",
  "spells": [{ "id": "spell-d4e5f6", "name": "Fire Bolt", "level": 0, "damage": "1d10", "school": "Evocation" }]
}
```
