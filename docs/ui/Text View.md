---
tags: [ui]
---
# Text View

Back to [[index]] · Shows a **markdown file** (`.md`, `.markdown`) of the [[Campaign Vault]] · Code: `src/features/text/` (`TextView.tsx`, `LiveEditor.tsx`, `livePreview.ts`, `listKeys.ts`, `markdown.ts`, `links.ts`, `linkActions.ts`, `textUi.ts`) · Styles: `src/styles/text.css`

Besides the JSON [[Data Files]], a campaign can hold plain **notes** written in markdown, like an [Obsidian](https://obsidian.md) vault. They are *not* data files: no `type` or `version`, no schema, and they are never rejected for their content (`parseDocument()` in `documentStore.ts` skips JSON parsing for markdown paths). They open in this view in the tab, with *Text* and the `text` [[Icons|icon]] in the header.

Create one with the toolbar's **New text (experimental)** button (creates *New text.md* in the current folder and focuses its title, like the other [[Window Layout#Toolbar|new file buttons]]), or with **New Text (experimental)** in the sidebar's new-file menu. Folders with `.md` files copied in from outside show them like any other file; the sidebar hides the extension.

## Title and file name

The big name at the top **is the file name**. Clicking it edits it in place ([[Documents#Document titles]]); when editing ends the file is renamed after it, in the same folder (a number is added when the name is taken), open tabs follow and links to the file are rewritten ([[#Links and renames]]). Unlike data files this does not depend on the setting *Rename files with their documents*, because a note has no name apart from its file. In read-only campaigns the title is plain text.

## Editing

> [!warning] Experimental
> The text file type is new; its look and behaviour may still change. The header shows an *Experimental* badge and the toolbar button and *New Text* menu entry say *(experimental)*. The live editor described below is an experiment on top of that (branch `dev/experimental-codemirror-editor`).

Text is edited **like a title** ([[Documents#Document titles]]): in a writable campaign the text is *always* an editor, with no Edit/View toggle and no separate mode. Every change goes into the file at once and saves like any edit ([[Documents#Saving]]: autosave when the editor loses focus, or Ctrl+S). Read-only campaigns only show the rendered text (see [[#What is rendered]]). A new, empty text shows a placeholder; there is no *Show JSON source* entry for texts.

### Live editing

The editor is [CodeMirror 6](https://codemirror.net/) (`LiveEditor.tsx`, lazy-loaded when the first writable text opens, so the app itself does not grow). The file stays **plain markdown**: the editor only *draws* it, it never reformats, so `[[wikilinks]]`, `==highlight==`, front matter and everything else are saved exactly as typed. Drawing is done by `livePreview.ts`, a CodeMirror extension that reads the markdown syntax tree and decorates it, in the style of Obsidian's *Live Preview*:

- **Headings** are large (the same sizes and heading font as the rendered text), **bold**, *italic*, ~~strikethrough~~, ==highlight==, `inline code`, links, lists, quotes and code blocks look like their rendered form; the CSS is in `text.css` next to the rendered text's, with the same colours and sizes.
- **Markdown symbols** (`#`, `**`, `[[`, `](url)` …) are hidden on every line the cursor is *not* on; on the lines the cursor or selection touches they are shown dimmed so they can be edited. While the editor is not focused all symbols are hidden.
- **Lists** show real bullets; **task** markers `[ ]` / `[x]` are drawn as checkboxes that toggle the marker when clicked. Enter in a list continues it (next bullet, next number, new unchecked task), Enter on an empty item ends it (`listKeys.ts`).
- **Callouts**: a quote whose first line is `[!type] Title` (`> [!warning] Careful`) is drawn as a coloured box with the title in bold; without a title the type is the title. `note`/`info` (and unknown types) are blue, `tip`/`success`/`important` green, `warning`/`caution`/`question` yellow, `danger`/`error`/`bug` red, `quote` grey (`calloutFamily()` in `markdown.ts`). The rendered text draws them the same way. **Folding** like Obsidian: `[!note]-` starts folded, `[!note]+` starts open, both fold by a click on the chevron at the end of the title line (the rendered text uses `<details>`). The folded text stays in the file; the fold state is not saved (`calloutFold.ts`).
- **Front matter** (`---` … `---` at the very top) is shown in a dimmed monospace font and never styled as markdown.
- **Links**: `[[Name]]` and `[text](path)` are drawn as links, dimmed with a dashed underline when the file does not exist (the same resolving as in [[#Links]]). Aliases show only the alias on lines without the cursor. A click on a link in a line **without the cursor** follows it (also by touch); on the line with the cursor, **Ctrl or Cmd + click** follows it, a plain click edits.
- **Pictures**: `![alt](path)` and `![[picture.png]]` pointing at a picture of the campaign are drawn as the picture on lines without the cursor (`PictureWidget` in `editorWidgets.ts`, loaded from the campaign folder; pictures from web addresses are never loaded, the alt text is shown). On the cursor's line the markdown shows.
- **Tables**: a markdown table is drawn as a real table (column alignment, bold, links, code …) while the cursor is outside it; a click on it, or moving the cursor into it, shows the markdown lines to edit (`tableField.ts`, a block widget). Only tables that start at the beginning of a line (not inside a quote or list) are drawn.
- **Heading completion**: typing `#` after a note name, `[[Goblin#`, lists that note's headings (read from the open document or the file); `[[#` lists the headings of the text itself. Picking one writes it and closes the brackets.
- **Autocomplete**: typing `[[` lists the campaign's files (notes first, then data files, then the rest) filtered as you type; picking one writes a name that resolves back to exactly that file (`wikiSuggestions()` in `links.ts`: the plain name when unique, otherwise the path without extension, otherwise the whole path) and closes the brackets. `[` closes itself with `]`, so typing `[[` is enough.
- **Undo**: Ctrl+Z / Ctrl+Y while typing in the editor use the editor's own history, like any text field ([[Documents#Undo and redo]]); when the file changes from outside (undo of the tab, the file reloaded from disk) the editor follows with the smallest possible change (`minimalChange()`), keeping the cursor.
- **Mobile**: the editor is a normal editable area, so the on-screen keyboard, selection handles and spell check work as in any text field. It asks for sentence capitals and autocorrect, scrolls the cursor above the on-screen keyboard when the visual viewport shrinks, and on touch screens (`pointer: coarse`) the chevron, checkboxes and completion list get larger targets. Links open on a tap away from the cursor's line, as with a click. **Still to test on real devices:** the keyboard's behaviour with `[[` auto-closing and the completion list, long-press selection around hidden symbols, and tapping the table widget.

Not drawn yet: embeds of other notes `![[Note]]`, and tables inside quotes or lists (kept as text). The bundle is built without `@codemirror/lang-markdown` (it would add the HTML, CSS and JavaScript languages); `LiveEditor.tsx` builds the markdown language from `@lezer/markdown` with the GFM extensions and `listKeys.ts` replaces its Enter handling.

## What is rendered

The read-only view, and the model for the editor's look. Headings, paragraphs (a line break stays a line break, as in Obsidian), **bold**, *italic*, ~~strikethrough~~, ==highlight==, `inline code`, fenced code blocks, quotes, **callouts** (`> [!note] Title`, drawn as a box), bullet, numbered and task lists (nested; checkboxes are shown, not toggled), tables with column alignment, horizontal rules, links, images and `[[wikilinks]]`. A `---` front matter block at the very top is skipped. The parser is our own small one in `markdown.ts`; the editor uses CodeMirror's own markdown parser to find what to draw (see [[Tech Stack]]).

### Safety

The text is parsed into plain data and rendered as React elements, **never as HTML**, so nothing in a file can run script or inject markup:

- Raw HTML in the text (`<script>`, `<img onerror=…>`) is shown as literal text.
- Links with other schemes than `http`, `https` and `mailto` (`javascript:`, `data:` …) are not links; their text is shown plain. Web links open in a new tab with `rel="noopener noreferrer"`.
- Images are loaded from the campaign folder only. Pictures from web addresses are not fetched (no tracking pixels); their alt text is shown instead.

## Links

All links are resolved against the campaign's file tree (`links.ts`).

| Syntax | Target |
| --- | --- |
| `[[Goblin]]` | The file named *Goblin* **anywhere in the campaign**, found by name like in Obsidian (case does not matter, the extension is optional). |
| `[[Goblin\|the goblin]]` | Same file, shown as *the goblin*. |
| `[[Goblin#Tactics]]` | Opens the file and scrolls to its heading *Tactics*. `[[#Tactics]]` scrolls within the text. |
| `[[creatures/Goblin]]`, `[[Goblin.json]]` | A path ending or the extension picks one of several files with that name. |
| `![[map.png]]` | Shows the picture from the campaign (any other file type becomes a link). |
| `[text](notes/Goblin.md)` | A path **relative to the campaign folder**, with or without `.md`, percent-encoding or `<path with spaces>`. Paths starting with `./` or `../` count from the folder of the text instead. `#heading` works as above. |
| `![alt](maps/town.png)` | A picture from the campaign folder. |
| `[text](#Heading)` | A heading of the same text. |

Links can point at any file: notes open as texts, JSON files in their own views ([[Stat Sheet View]], [[Initiative View]] …), images as previews.

**Which file does a name mean?** An exact path match first, then notes before data files before other files, then a file in the same folder as the text, then the shortest path, then alphabetical order.

**Links to missing files** are not errors: they show dimmed with a dashed underline. In a writable campaign, clicking a `[[Name]]` link to a note that does not exist **creates `Name.md`** next to the text (or in the folder the name spells out) and opens it in edit mode, like Obsidian; in read-only campaigns the tooltip just says the file does not exist.

### Links and renames

Renaming or moving a file or folder rewrites the links to it in every text too, next to the JSON references ([[Documents#Renames and deletions]], `rebaseMarkdownLinks()` in `references.ts`): `[text](path)` links and images, `[[path/Name]]` links, and `[[Name]]` links when the *name* changes (`#heading` and `|alias` are kept). A `[[Name]]` link needs nothing when a note only moves to another folder. Links starting with `./` or `../` are not followed. **Deleting** a file leaves the links in texts as they are (they become missing links, as in Obsidian); deleting a note removes links to it from JSON data files like for any other file (a table entry keeps its text).

## Related
- [[Documents]]
- [[Data Files]]
- [[Window Layout]]
