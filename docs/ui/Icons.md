---
tags: [ui, design]
---
# Icons

Back to [[index]] · Code: `src/icons/icons.tsx`, `src/icons/Icon.tsx` · Part of [[Visual Style]]

Dungeon Manager ships its **own SVG icon set** in the source. The style is close to Obsidian's: flat, one colour, bold strokes. The drawings are original; we deliberately don't use Lucide (Obsidian's icon set) so the app has its own look.

## Drawing rules

- 24 × 24 grid, keep about 2–3 px padding to the edge.
- Strokes only, no fills: `stroke="currentColor"`, `stroke-width="2.25"`, round caps and joins (set by `<Icon>`; don't repeat them per path).
- Simple geometry: few paths, rounded rectangle corners (`rx` 2.5–3).
- One colour: the icon inherits the text colour, so it follows the theme and [[Visual Style#Accessibility|high contrast]] automatically.

## Usage

```tsx
import { Icon } from '../icons/Icon';

<Icon name="settings" label="Settings" />   // meaningful: announced to screen readers
<Icon name="chevron-right" size={14} />      // decorative: hidden from screen readers
```

Default size is 18 px. Pass `label` when the icon is the only content of a button.

## Current set

| Name | Used for |
| --- | --- |
| `sidebar-collapse`, `sidebar-expand` | Toolbar sidebar toggle ([[Window Layout#Toolbar]]) |
| `rightbar-collapse`, `rightbar-expand` | Right sidebar toggle ([[Backlinks#Opening]]) |
| `settings` | Toolbar settings button |
| `folder-plus`, `file-plus` | Sidebar "new folder" / "new file"; `file-plus` also on the *From file* drop field of the initiative and party add card |
| `chevron-right`, `chevron-down` | File tree folders (the right chevron rotates when open), collapsible spells and roll history |
| `sun`, `moon`, `monitor` | Theme choice in [[Settings]]; `monitor` also marks campaigns stored in this browser ([[Browser Support#Browser copies]]) |
| `close` | Closing dialogs, tabs, notices |
| `close-others` | *Close other tabs* in the tile menu (a tile with a cross inside) |
| `copy`, `paste`, `scissors` | *Copy*, *Cut* and *Paste* in the sidebar context menu ([[Window Layout#Sidebar]]) and the text editor's right-click menu ([[Text View]]) |
| `arrow-left`, `arrow-right` | Back and forward in a tile's tab history ([[Canvas and Tiles#Tab history]]) |
| `plus`, `minus` | Steppers (dice count and modifier in the [[Dice Roller]]), *Add* buttons, the dice roller's *Advanced* toggle |
| `chevron-up` | Up arrow of number fields in the [[Stat Sheet View]] (with `chevron-down`) |
| `stop` | **Stop** button of the [[Dice Roller]] when *Keep rolling* is on |
| `eye` | *View* side of the stat sheet Edit/View toggle (the *Edit* side uses `pencil`) |
| `image` | Choosing a portrait in the [[Stat Sheet View#Portrait]]; picture cards of a [[Card Index View#Picture cards|card index]] |
| `star` | Inspiration in the [[Stat Sheet View]] (filled when inspired) |
| `expand` | *Enlarge* button of embedded previews ([[Text View#Embeds]]) and of the stat sheet's Notes card ([[Stat Sheet View#Notes]]); opens a [[Popup]] |
| `braces` | *Show JSON source* in the tile menu (with *Show JSON data options* on) |
| `pin`, `village`, `town`, `city`, `npc` | The default picture of a [[Text View#Picture and tags|note]] with the tag Location, Village, Town, City or NPC (`noteIcon()` in `features/text/noteIcon.ts`) |
| `chevron-left` | Spare left arrow (pairs with `chevron-right`) |
| `skip-back`, `skip-forward` | *Previous* / *Next turn* in the [[Initiative View]] and its floating buttons on phones |
| `sort` | *Sort* turn order in the [[Initiative View]] |
| `quill` | Ad-hoc participants and party members, without a stat sheet (icon after the name, [[Initiative View#Link icon]]) |
| `link` | Participants and party members synced with a stat sheet (icon after the name, [[Initiative View#Link icon]]) |
| `concentration` | A round C (ring with a C inside): starting concentration on an initiative card ([[Initiative View#Concentration control]]) |
| `bolt` | *Actions and resources* in the button bar of initiative and party cards ([[Initiative View#Resource panel]]) |
| `shield` | Armor Class in the [[Initiative View]] |
| `sword`, `heal` | Damage and heal buttons next to the AC in the [[Initiative View#Damage and heal buttons]] (sword, healing cross); `sword` is also the initiative file icon |
| `heart` | Hit points in the [[Initiative View]] |
| `download` | **Install app** button ([[PWA and Release#Install]]), *Export as .zip* in the campaign menu |
| `unpack` | *Unpack* in the ⋯ menu of an equipment pack in the [[Stat Sheet View#Equipment]] (open box with an arrow out) |
| `nametag` | Tags of an item ([[Item Fields]]; a label with lines of text) |
| `coin` | Cost of an item ([[Item Fields]]) |
| `pack` | Pack toggle next to the bookmark of an item file ([[Item View]]; closed box) |
| `check` | *Ready to work offline* notice |
| `d20` | App mark on the welcome tile, toolbar **Roll dice** button, the [[Dice Roller]]'s roll button |
| `more` | Tile menu and campaign menu buttons ([[Canvas and Tiles#Tile menu]]), the item menu on the stat sheet Equipment card |
| `text` | Toolbar **New text** button, the *New Text* menu entry, the tab header and the sidebar icon of markdown notes ([[Text View]]) |
| `table` | A list with a little die: a full first line, two short lines on the left, and the die at the right, clear of the lines. Toolbar **New random tables** button and the tab header of random tables files ([[Random Tables View]]) |
| `grid` | A classic table (rounded frame, two rows, one column line): *Insert table* in the text editor's right-click menu ([[Text View#Tables]]); `table` is only for random tables |
| `row-add-before`, `row-add-after` | *Add row before* / *Add row after* in a row's menu in the [[Random Tables View]] (rows with a plus above or below) |
| `column-add-before`, `column-add-after`, `row-remove`, `column-remove` | *Insert* and *Delete* entries of the markdown table menu in the live editor ([[Text View#Tables]]; the row icons above are shared) |
| `align-default`, `align-left`, `align-center`, `align-right` | *Align column* in the same menu (four text lines) |
| `pencil`, `trash` | Rename / delete in menus; *Edit* mode and removing rows on stat sheets; deleting a browser copy |
| `split-right`, `split-down` | Split items in the tile menu, *Open to the right* |
| `undo`, `redo` | *Undo* / *Redo* in the tile menu ([[Documents#Undo and redo]]) |
| `folder-open`, `refresh` | Campaign picker, reload from disk |
| `user`, `sword`, `users`, `file` | File types (also `table` for random tables) in the tree and tabs and on linked entries of the [[Random Tables View#File entries]]: Stat Sheet, Initiative, Party, other (`fileTypeIcon()` in `features/campaign/fileType.ts`); `file` also marks participants that are copies of a stat sheet; `hourglass` and `moon` mark *Short rest* and *Long rest* ([[Stat Sheet View#Rests]]); `sword` is also the damage button on [[Initiative View]] cards, and `hourglass` stays the initiative roll button there |
| `campfire` | Rest drop-up among the floating buttons of the [[Phone Layout#Tab buttons]] |
| `user`, `sword`, `users`, `file` | File types (also `table` for random tables) in the tree and tabs and on linked entries of the [[Random Tables View#File entries]]: Stat Sheet, Initiative, Party, other (`fileTypeIcon()` in `features/campaign/fileType.ts`); `file` also marks participants that are copies of a stat sheet; `hourglass` and `moon` mark *Short rest* and *Long rest* ([[Stat Sheet View#Rests]]) |
| `alert` | Errors, validation problems, outside-change conflicts |
| `flask` | *Add a status effect* (an Erlenmeyer flask) on stat sheets, initiative and party cards |
| `cards` | Card index files, and the title of enlarged card popups: toolbar **New card index** button, tab header, sidebar ([[Card Index View]]); a centred card with the edges of two more cards peeking out behind it on both sides (mirror-symmetrical) |
| `axe` | Attack list in the button bar of initiative and party cards ([[Initiative View#Button bar]]): a double-sided battleaxe drawn diagonally: a haft with two mirrored crescent blades, their outer edge a circular arc and their inner (back) edge a circular arc bulging inward toward the blade so the blades stay slim, horns reaching past the haft's head (the vertical drawing is rotated 45° in a `<g transform>`) |
| `chest` | Item list in the button bar of initiative and party cards ([[Initiative View#Button bar]]); item files: toolbar **New item** button, tab header, sidebar, *Open item file* ([[Item View]]); also the default picture of items without an image (`PortraitButton`); a treasure chest: a rounded lid, a body with two straps and a lock |
| `scroll`, `list` | Spell list and feature list in the button bar of initiative and party cards ([[Initiative View#Button bar]]), and the icon of spell list files: toolbar **New spell list** button, tab header, sidebar ([[Spell List View]]); the scroll is symmetrical: a roller at the top and bottom, two text lines between |
| `book`, `bookmark` | Toolbar **Library** button, title of library entry popups, *Add from library* and *Save to library* on stat sheet features and spells, copying entries between the libraries, saving SRD results ([[Library]], [[SRD Import]]) |

## Menus

Every entry of a menu has an icon (`icon` on a menu item, see [[Window Layout#Menus]]); `MenuHost` keeps the label aligned when one is missing. Intentionally without icons: the two choices of the *Rolls without a row* menu in the [[Random Tables View]], where the check icon marks the active choice and the other stays blank.

## Extension icons

Extensions bring their own icons in `icons` on their `Extension` object ([[Extension UI]]): a map from a name (letters, digits, dashes) to the children of a 24×24 `<svg>`, drawn by the [[#Drawing rules]] (`currentColor`, the `Icon` component sets stroke, caps and size). While the extension is registered they are available as `<extension id>.<name>` (`extensionIcons.ts`; built-in names have no dot, so they never clash) and removed with it. Every icon name in the app takes them (type `AnyIconName`): `<Icon name="myext.note" />` (`Icon` is in the host API), menu entries of `openMenu`, palette commands (`Command.icon`) and toolbar items (`ToolbarItem.icon` as a name). An unknown name draws an empty icon.

## Adding an icon

1. Draw it on the 24 × 24 grid following the rules above (paths only).
2. Add it to the `icons` object in `icons.tsx` with a kebab-case name.
3. Add it to the table on this page.
