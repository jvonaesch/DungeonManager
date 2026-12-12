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
| `members` | Member[] | In display order. |
| `notes` | string? | Markdown notes of the party, shown in the [[Party View#Notes|notes panel]]. Optional; files from before stay valid. |

### Member

The same fields as an [[Initiative Format#Participant|initiative participant]], without the turn order:

| Field | Type | Notes |
| --- | --- | --- |
| `id` | string | Unique in the party. |
| `name` | string | Shown on the card; a synced member shows the sheet's name instead. |
| `statSheet` | string? | Stat sheet file, path relative to the campaign root. |
| `sync` | boolean? | `true`: HP, status effects, concentration and used resources are read from and written to the sheet (a copy is kept in the party file). |
| `armorClass` | number? | AC of members without a sheet. |
| `hp` | `{current, max, temp}` | Own hit points of copies and ad-hoc members. |
| `statusEffects` | string[] | Conditions such as *Poisoned*. |
| `effectRounds` | `{ [effect]: number }`? | Rounds left of effects with a duration (copies and ad-hoc members; synced members use the sheet's). See [[Status Effect Durations]]. |
| `concentration` | string \| null | The spell the member concentrates on. |
| `resourcesUsed` | record? | Copies: used spell slots and resources by key (`slot:3`, `resource:Ki points`). |

There are three kinds of members:

- **Synced** (`statSheet` + `sync: true`, the default for characters): the party is a view onto the sheet, so a rest in the party and a change on the sheet are the same change.
- **From sheet** (`statSheet` without `sync`, e.g. a creature companion): portrait, AC, summary and resources come from the sheet, HP and used resources are the member's own.
- **Ad hoc** (no `statSheet`): name, AC and HP only.

Renamed or moved sheets keep their place, since links between files follow renames ([[Documents#Renames and deletions]]); a member whose file is gone is shown as missing until it is removed or unlinked.

**Older files** listed members as plain stat sheet paths (`"members": ["characters/aria.json"]`). Such an entry is read as a synced member of that sheet and saved in the new form with the next change.

## Example

```json
{
  "type": "party",
  "version": 1,
  "name": "The Party",
  "members": [
    {
      "id": "aria",
      "name": "Aria Windrunner",
      "statSheet": "characters/aria-windrunner.json",
      "sync": true,
      "hp": { "current": 24, "max": 28, "temp": 0 },
      "statusEffects": [],
      "concentration": null
    },
    {
      "id": "torch-bearer",
      "name": "Torch bearer",
      "armorClass": 11,
      "hp": { "current": 8, "max": 8, "temp": 0 },
      "statusEffects": [],
      "concentration": null
    }
  ]
}
```

The example campaign has this file as `parties/the-party.json`.

## Related
- [[Party View]]
- [[Stat Sheet Format]]
- [[Initiative Format]]
- [[Data Files]]
