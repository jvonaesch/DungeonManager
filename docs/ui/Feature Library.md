---
tags: [ui, data]
---
# Feature Library

Back to [[index]] · Code: `src/features/library/` · Styles: `src/styles/feature-library.css` · Used by the [[Stat Sheet View]]

Features and traits (Darkvision, Rage, Pack Tactics, …) often appear on many stat sheets. The feature library keeps them for re-use, so they are typed once.

## Two libraries

| Library | Where it is kept | Shared by |
| --- | --- | --- |
| **Campaign library** | `.dungeon-manager/feature-library.json` in the campaign folder (see [[Campaign Vault]]), so it travels with the campaign | All sheets of this campaign |
| **Global library** | This browser (`localStorage`, key `dm-feature-library`) | All campaigns opened in this browser or [[Desktop App]] |

Using a feature from the global library copies it into the campaign library first (unless the campaign already has a feature with that name, which then wins), so a campaign folder has every library feature it uses, also on another device. Read-only snapshots keep their campaign library in `localStorage` (`dm-feature-library:<folder name>`), like the [[Dice Roller#Common rolls|common rolls]].

## Using it on a stat sheet

In [[Stat Sheet View#Modes|edit mode]], the *Features & Traits* card has:

- a **bookmark** button on each feature: a menu with *Save to campaign library* and *Save to global library* (*Update in …* when the library already has a feature with that name, which is then replaced). The bookmark lights up for a moment to confirm it (screen readers hear "Saved to … library"). Features without a name cannot be saved.
- **Add from library** next to *Add feature*: opens the library dialog.

The pick dialog (title *Add from library*) lists *This campaign* and *All campaigns* (without an open campaign only the global one), each sorted by name, with a search field that matches name, source and description (all words must match). Clicking a feature adds a **copy** to the sheet and closes the dialog; later changes to the library do not change sheets, and changes on a sheet do not change the library until it is saved again. The trash button deletes an entry from its library after the same confirmation; sheets keep their copies.

## Editing the libraries

The **Feature library** button (`book` icon) in the [[Window Layout#Toolbar|toolbar]] opens the same dialog in edit mode, without a stat sheet:

- **New feature** in the header of *This campaign* or *All campaigns* adds an entry there (name, source, description).
- Clicking an entry opens it in an inline editor; *Save* writes it back (renames included), *Cancel* discards. Names must stay unique in each library.
- The book / bookmark button next to an entry copies it into the other library (asks before replacing an entry with the same name there).
- The trash button deletes it, after a confirmation dialog that says which library it is deleted from and that this cannot be undone. *Cancel* has the focus, so a stray Enter keeps the entry.

Without an open campaign only the global library is shown. Edits never change stat sheets that already use a feature.

## File format

```json
{
  "version": 1,
  "features": [
    { "name": "Darkvision", "description": "You can see in dim light within 60 feet…", "source": "Elf" },
    { "name": "Pack Tactics", "description": "Advantage on attack rolls…" }
  ]
}
```

Entries use the same fields as a stat sheet feature (`name`, `description`, `source?`, see [[Stat Sheet Format]]); other fields are not stored. Names are unique regardless of case. Entries that are not valid features are skipped; a missing or broken file means an empty library.

## Code

| File | Contents |
| --- | --- |
| `featureLibrary.ts` | File format, helpers (`upsertFeature`, `searchFeatures`, …) and the zustand store: `campaign`, `global` (persisted), `load()`, `save(scope, feature)`, `remove(scope, name)`, `update(scope, oldName, feature)`, `use(scope, feature)`. Reloads when another campaign opens. |
| `libraryPicker.ts` | Dialog state: `openFeatureLibrary(onPick)` (pick for a sheet), `manageFeatureLibrary()` (toolbar, edit mode), `closeFeatureLibrary()` |
| `FeatureLibraryDialog.tsx` | The dialog (pick and edit mode, inline entry editor), mounted once in `App.tsx` |
| `SaveToLibraryButton.tsx` | The bookmark button on features in the sheet editor |

## Related
- [[Stat Sheet View]]
- [[Stat Sheet Format]]
- [[Campaign Vault]]
- [[Icons]]
