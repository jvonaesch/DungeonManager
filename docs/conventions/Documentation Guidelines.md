---
tags: [conventions]
---
# Documentation Guidelines

Back to [[index]]

## Rules

1. **Docs change with the code.** Every change to behaviour, structure or data formats updates the matching page in the same change. When a mismatch between docs and code is detected, fix it.
2. **One topic per page.** File names are unique across the vault so wikilinks stay short: `[[Stat Sheet Format]]`, not paths.
3. **Link generously.** Link pages with `[[Page]]` and sections with `[[Page#Heading]]`. Every page links back to [[index]] and lists related pages at the bottom.
4. **Name the code.** The header line of each page names the source folder or files it describes; source files name their docs page in a comment.
5. **Mark status.** Unimplemented features say `status: planned` in the front matter or "Status: planned" inline.

## Folder layout

| Folder | Contents |
| --- | --- |
| `setup/` | Installing, running, tech stack, repository layout |
| `concepts/` | Cross-cutting ideas (campaign vault, data files) |
| `data/` | One page per data file format |
| `ui/` | One page per view or UI area |
| `conventions/` | How we work |

## Page template

```markdown
---
tags: [ui]
status: planned
---
# Page Title

Back to [[index]] · Code: `src/...`

Short description.

## Section

## Related
- [[Other Page]]
```

## Obsidian notes

- Open `docs/` as the vault. Per-user Obsidian state (`.obsidian/workspace*.json`) is git-ignored.
- Links to files outside the vault (`project.md`, `todo.md`, source code) are written as inline code paths, since Obsidian can't open them.
