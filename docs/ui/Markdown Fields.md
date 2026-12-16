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

## Inline fields

Names and one-line notes of the stat sheet are **inline markdown** fields: item names (also in the *Add item…* field below the list) and notes, attack names, damage types and notes, feature names and sources, spell names and resource names. They stay plain strings in the file. `InlineField` (`src/features/text/InlineField.tsx`) shows the rendered inline markdown in view mode (`InlineMarkdown` in `TextView.tsx`: `**bold**`, `*italic*`, `~~strikethrough~~`, `==highlight==`, `` `code` ``, `[text](Note.md)` and `[[Note]]` links) and in edit mode a one-line **live-preview editor** (`InlineEditor.tsx`, CodeMirror, lazy-loaded) that works like the [[Text View#Live editing|Text view]]: the symbols (`**`, `[`, `](url)`) are hidden as soon as the cursor leaves the element and shown while it is in it; a link of another element opens with a click, in the one being edited with Ctrl/Cmd. It is the same `livePreview` extension with `{ inline: true }`, which leaves out everything else: no headings, lists, quotes, tables, pictures, embeds or roll buttons (they stay plain text), and no line breaks (Enter ends the edit, pasted line breaks become spaces). `[[` offers the campaign's files; **Tab** picks the highlighted suggestion while that list is open (it has priority over moving to the next field) and otherwise moves the focus as usual. Leaving the field (blur) commits it, but destroying the editor does not: React's StrictMode (development builds only) mounts, destroys and remounts the editor, and that blur used to end an item rename (*Edit* in the item menu) right after it started. Plain text is valid markdown, so existing values stay as they are.

Lookups and comparisons (unpacking packs, merging equal items, labels, roll captions, the concentration spell) use the text without its markdown (`plainName()` in `equipment.ts`).

The **entries of random tables** are inline markdown fields too: rendered when not typed in, the live editor when clicked, and an entry that is only one link stands for its target ([[Random Tables View#Editing a table]], [[Random Tables Format#Row]]); a row's Enter commits through the editor's `onEnter` instead of `onCommit`.

Not converted: spell details, damage and other roll fields, and the one-line previews in lists, which show the raw text.

## Long descriptions

`CollapsibleMarkdown` renders a read-only description and shows it whole only when it renders on a single line (measured); otherwise it folds as one row with a chevron and its first line; the chevron opens the full markdown, tables included. Used for item notes. See [[Library Links#Long descriptions]].

List previews in the library dialog and the SRD search render inline markdown (`InlinePreview` in `TextView.tsx`).
