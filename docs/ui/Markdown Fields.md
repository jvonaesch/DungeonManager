---
tags: [ui]
---
# Markdown Fields

Back to [[index]] · Code: `src/features/text/MarkdownField.tsx` · Styles: `src/styles/text.css` (`.markdown-field`)

Description-like texts are **markdown stored as plain strings** in the JSON ([[Stat Sheet Format]]); nothing changes in the files, and older plain-text values stay valid because plain text is markdown. `MarkdownField` is the shared component: when editable it shows the live-preview editor of the [[Text View]] (CodeMirror, lazy-loaded; `[[` links, lists, callouts), otherwise the rendered markdown (`Rendered`), or nothing / a "No description" line when empty. Relative links resolve against the `path` of the file the text belongs to.

Converted fields:

- Stat sheet **notes** ([[Stat Sheet View#Notes]], via `MarkdownNotes`)
- Stat sheet **feature descriptions** and **spell descriptions**, in edit mode (editor) and view mode (rendered)
- The same descriptions in the [[Initiative View]]'s spell and feature list panels (read-only)
- The **Description** of feature and spell entries in the [[Library]] dialog (editor), and the expanded SRD text in the library search (rendered)

## Inline names

Item names in the stat sheet's Equipment list take **inline markdown** as well: `**bold**`, `*italic*`, `[text](Note.md)` and `[[Note]]` links. The name stays a plain string in the file, edited as text in edit mode and rendered in view mode (`InlineMarkdown` in `TextView.tsx`, links work like in the Text view). Lookups and comparisons (unpacking packs, merging equal items, field labels) use the name without its markdown (`plainName()` in `equipment.ts`).

Not converted: attack and item notes (one-line fields), table row texts (they are rolled and may contain `[[links]]` already), and the one-line previews in lists, which show the raw text.
