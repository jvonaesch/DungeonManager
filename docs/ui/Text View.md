---
tags: [ui]
---
# Text View

Back to [[index]] · Shows a **markdown file** (`.md`, `.markdown`) of the [[Campaign Vault]] · Code: `src/features/text/` (`TextView.tsx`, `markdown.ts`, `links.ts`, `textUi.ts`) · Styles: `src/styles/text.css`

Besides the JSON [[Data Files]], a campaign can hold plain **notes** written in markdown, like an [Obsidian](https://obsidian.md) vault. They are *not* data files: no `type` or `version`, no schema, and they are never rejected for their content (`parseDocument()` in `documentStore.ts` skips JSON parsing for markdown paths). They open in this view in the tab, with *Text* and the `text` [[Icons|icon]] in the header.

Create one with the toolbar's **New text (experimental)** button (creates *New text.md* in the current folder and focuses its title, like the other [[Window Layout#Toolbar|new file buttons]]), or with **New Text (experimental)** in the sidebar's new-file menu. Folders with `.md` files copied in from outside show them like any other file; the sidebar hides the extension.

## Title and file name

The big name at the top **is the file name**. Clicking it edits it in place ([[Documents#Document titles]]); when editing ends the file is renamed after it, in the same folder (a number is added when the name is taken), open tabs follow and links to the file are rewritten ([[#Links and renames]]). Unlike data files this does not depend on the setting *Rename files with their documents*, because a note has no name apart from its file. In read-only campaigns the title is plain text.

## Editing

> [!warning] Experimental
> The text file type is new; its look and behaviour may still change. The header shows an *Experimental* badge and the toolbar button and *New Text* menu entry say *(experimental)*.

Text is edited **like a title** ([[Documents#Document titles]]): editing is always available in a writable campaign, with no Edit/View toggle and no separate mode. Clicking the text (anywhere but on a link) swaps in an **unframed text area in the same font and line height** that holds the markdown, growing with its text, so the page looks almost the same while you type; the caret starts at the end. Tab to the text and press Enter to open it too. Leaving the field or pressing **Escape** renders the text again. Every change goes into the file at once and saves like any edit ([[Documents#Saving]]: autosave or Ctrl+S); Ctrl+Z / Ctrl+Y undo it ([[Documents#Undo and redo]]). Read-only campaigns only show the rendered text. A new, empty text invites a click to write; there is no *Show JSON source* entry for texts.

## What is rendered

Headings, paragraphs (a line break stays a line break, as in Obsidian), **bold**, *italic*, ~~strikethrough~~, ==highlight==, `inline code`, fenced code blocks, quotes, bullet, numbered and task lists (nested; checkboxes are shown, not toggled), tables with column alignment, horizontal rules, links, images and `[[wikilinks]]`. A `---` front matter block at the very top is skipped. The parser is our own small one in `markdown.ts` (no new dependency, see [[Tech Stack]]).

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
