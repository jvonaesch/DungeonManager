---
tags: [data]
---
# Party Format

Back to [[index]] · Part of [[Data Files]] · Code: `src/types/party.ts` · Shown in [[Party View]]

A Party file groups **stat sheets**, usually the player characters, so their resources can be watched and rested together and the whole group can be dropped into an [[Initiative View|initiative]]. `type` is `"party"`, `version` is `1`.

## Fields

| Field | Type | Notes |
| --- | --- | --- |
| `name` | string | E.g. "The Party". |
| `members` | string[] | Stat sheet files, paths relative to the campaign root, in display order. Each path appears once. |

The party only stores where its members are: hit points, spell slots and resources live in the stat sheets themselves, so a rest in the party and a change on a sheet are the same change. Renamed or moved sheets keep their place, since links between files follow renames ([[Documents#Renames and deletions]]); a member whose file is gone is shown as missing until it is removed.

## Example

```json
{
  "type": "party",
  "version": 1,
  "name": "The Party",
  "members": ["characters/aria-windrunner.json"]
}
```

The example campaign has this file as `parties/the-party.json`.

## Related
- [[Party View]]
- [[Stat Sheet Format]]
- [[Initiative Format]]
- [[Data Files]]
