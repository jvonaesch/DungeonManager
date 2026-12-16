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

## Spending buttons

Inline code that names something a character spends is drawn **bold** in every rendered markdown (texts, tables, the live editor away from the cursor) and is a **button** inside a [[Stat Sheet View|stat sheet]] (feature, spell and item descriptions, notes in view mode): `` `action` ``, `` `bonus action` ``, `` `reaction` ``, `` `interaction` `` mark that action of the turn as used for the sheet's character in an **open [[Initiative View|initiative]]** that has them (the participant whose turn it is when several copies follow the sheet); `` `resource: Ki points` `` spends that custom resource of the sheet; `` `spell: 3` `` or `` `spell: 3, wis` `` spends a spell slot of that level (the ability is only a note). `` `; 2` `` at the end spends several (`` `resource: Ki points; 2` ``). A button whose action, resource or slot is **used up** right now (the action is marked used, or fewer than the quantity are left) is drawn dimmed, dashed and struck through, with the tooltip *… is used up* (`UseApi.spent`); it updates as the initiative or the sheet changes. A button that cannot spend (nothing left, no such resource, no open initiative) changes nothing and shows the reason as its tooltip for a moment. The **spell list and feature list** unfolded from the button bar of a participant of an [[Initiative View|initiative]] or a member of a [[Party View|party]] have the same buttons: actions are marked on that participant or member, resources and slots are spent on their sheet (synced) or on their own copy (`spendForParticipant()`, `onUse` of `CombatantBar`); read-only views show bold text. In the spell list the **casting time** is such a button too when it names an action by keyword (*1 action*, *1 bonus action*, *1 reaction, which you take when …*; `castingTimeUse()`), longer times such as *10 minutes* stay text. Cards of a [[Card Index View|card index]] and every text outside a sheet or these lists have no character, so they show the bold text only. The lists also unfold the sheet's **items** (chest button), with the same buttons in their notes. SRD and Open5e imports write these codes themselves (`addUseButtons()` in `proseUses.ts`, see [[SRD Import#Action resources]]). Code: `src/features/uses/` (`useCode.ts` parsing and spending, `proseUses.ts` prose to codes, `UseButton.tsx`, `useContext.ts`), provided by `StatSheetView`.

## Long descriptions

`CollapsibleMarkdown` renders a read-only description and shows it whole only when it renders on a single line (measured); otherwise it folds as one row with a chevron and its first line; the chevron opens the full markdown, tables included. Used for item notes. See [[Library Links#Long descriptions]].

List previews in the library dialog and the SRD search render inline markdown (`InlinePreview` in `TextView.tsx`).
