---
tags: [ui, design]
---
# Visual Style

Back to [[index]] · Code: `src/styles/theme.css`, `src/styles/global.css`, `src/features/settings/theme.ts`

## Direction

- Inspired by Hytale's website.
- Magical, mana-inspired, but still **flat** buttons.
- **Dark mode**: slate.
- **Light mode**: D&D book parchment.

## Theme tokens

Colours are CSS variables in `theme.css`, switched by the `data-theme` attribute on `<html>` (`applyTheme()` in `theme.ts`). The initial theme follows the system preference.

| Token | Dark | Light |
| --- | --- | --- |
| `--color-bg` | slate 900-ish | parchment |
| `--color-surface` / `-raised` | slate panels | lighter parchment |
| `--color-text` / `-muted` | light slate | ink brown |
| `--color-mana-1` / `-2` | cyan → violet | deep teal → purple |

Headings use a serif font (`--font-heading`) for the book feel; body text uses the system sans-serif.

## Buttons

- `.icon-button`: transparent, flat, highlighted on hover. Used in the toolbar and sidebar.
- `.mana-button`: primary action, flat cyan-to-violet gradient.

## To do

Refine the palette and typography, pick an icon set, add subtle glow/hover effects. See the roadmap, Phase 1.
