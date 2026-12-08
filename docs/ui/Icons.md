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
| `settings` | Toolbar settings button |
| `folder-plus`, `file-plus` | Sidebar "new folder" / "new file" |
| `chevron-right`, `chevron-down` | File tree folders (the right chevron rotates when open) |
| `sun`, `moon`, `monitor` | Theme choice in [[Settings]] |
| `close` | Closing dialogs |
| `d20` | App mark on the welcome tile, later the [[Dice Roller]] |

## Adding an icon

1. Draw it on the 24 × 24 grid following the rules above (paths only).
2. Add it to the `icons` object in `icons.tsx` with a kebab-case name.
3. Add it to the table on this page.
