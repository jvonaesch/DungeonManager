---
tags: [ui, design]
---
# Visual Style

Back to [[index]] · Code: `src/styles/theme.css`, `src/styles/global.css` · Related: [[Icons]], [[Settings]]

## Direction

- Inspired by Hytale's website: magical, "mana"-tinted accents on calm, flat surfaces.
- **Dark mode**: cool slate.
- **Light mode**: the same cool slate character with the lights on (not parchment), so switching themes feels like the same app.
- **Gradients stay subtle**: only between neighbouring hues, used on primary actions, never on large surfaces.
- **Text is calm**: body text is slightly softer than full white/black; headings and active items use the strong text colour. With high contrast active, all text is full strength.

## Typography

| Use | Font | Licence | Package |
| --- | --- | --- | --- |
| Body, UI | **Alegreya Sans** (400, 500, 700) | SIL Open Font License 1.1 | `@fontsource/alegreya-sans` |
| Headings | **Alegreya** (variable weight) | SIL Open Font License 1.1 | `@fontsource-variable/alegreya` |

Alegreya is a calligraphic book serif that hints at fantasy literature without the heavy "medieval" look; Alegreya Sans is its humanist companion and stays unobtrusive in dense UI. The fonts are bundled with the app (no requests to Google Fonts), so they work offline in the PWA. Section labels (`h3`, sidebar title) use small uppercase Alegreya Sans. Text sizes are in `rem` against a 16 px root (`--font-size`), which the [[Phone Layout#Text size|phone layout]] raises to 18 px.

## Theme tokens

Colours are CSS variables in `theme.css`, selected by attributes on `<html>`:

| Attribute | Values | Set by |
| --- | --- | --- |
| `data-theme` | `dark`, `light` | [[Settings]] theme, or the OS colour scheme |
| `data-contrast` | `normal`, `more` | [[Settings]] contrast, or `prefers-contrast` |
| `data-motion` | `full`, `reduced` | [[Settings]] motion, or `prefers-reduced-motion` |

`useApplyPreferences()` in `src/features/settings/preferences.ts` resolves the settings against the OS and writes the attributes; CSS only reads them. A small inline script in `index.html` sets `data-theme` before the first paint so there is no flash of the wrong theme.

| Token | Dark | Light |
| --- | --- | --- |
| `--color-bg` / `-surface` / `-surface-raised` | slate 950 → 800 | slate 200 → 50 |
| `--color-text` / `-strong` / `-muted` | soft light slate / near white / grey | slate 700 / slate 900 / grey |
| `--color-border` / `-strong` | subtle slate lines | subtle slate lines |
| `--color-mana-1` / `-2` | soft sky / soft violet | deeper sky / deeper violet |
| `--color-focus` | focus ring colour | focus ring colour |
| `--color-crit` | warm gold, for natural 20s in the [[Dice Roller#Natural 20]] | deep amber |

Shared tokens: `--font-body`, `--font-heading`, `--radius`, `--stroke` (border width), `--focus-width`, `--duration`, `--ease`.

## Colour themes

`data-color-theme` on `<html>` (`default`, `futuristic` or `custom-N` for an imported theme, set from the *Colour theme* setting, [[Settings#Colour themes]]) overrides the tokens above: `theme.css` holds the *futuristic* theme for dark and light (and its high-contrast tweaks), imported themes become one rule per appearance in `<style id="dm-custom-theme">` (`themes.ts`). A theme can change the colour tokens, `--font-body`, `--font-heading` and `--radius`; everything else is shared.

The settings also offer ready-made themes (downloadable with a right-click) and font file import for imported themes, see [[Settings#Colour themes]].

## Accessibility

- **High contrast** (`data-contrast="more"`): full-strength text, stronger and 2px borders, 3px focus rings, medium body weight, brighter (dark) or deeper (light) accents.
- **Reduced motion** (`data-motion="reduced"`): `--duration` becomes 0 and all transitions and animations are switched off. The setting defaults to *Full*, not *System*: many desktop and Android devices have OS animations switched off (Windows *Animation effects*, Android *Remove animations*), which with *System* silently disabled every transition and resize; saved *System* values were migrated to *Full* (store version 6). Before the app has started, the OS setting is honoured via a media query. Components that animate in JavaScript (e.g. the [[Dice Roller]]) check `useResolvedPreferences().motion`.
- Every interactive element has a visible `:focus-visible` ring.
- Icon-only buttons carry an accessible label (see [[Icons]]).

## Buttons

- `.icon-button`: transparent and flat, muted icon that brightens on hover. Toolbar and sidebar.
- `.mana-button`: primary action. Sky fill with a slight violet tint towards one corner, a slightly brighter (white-mixed), 1.5× thick border, soft halo on hover; with motion enabled it also glows brighter on hover and presses in on click (without moving).
- `.text-button`: quiet secondary action (e.g. "Reset to defaults").
- `.segmented` and `.switch`: form controls used in [[Settings]].

## Autocomplete

Text fields that complete from a known list (the library entry name and the file path of the [[Initiative View#Adding participants|add card]]) use `AutocompleteInput` (`app/controls/AutocompleteInput.tsx`, matching in `autocompleteMatch.ts`): typing opens a dropdown of up to eight matches below the field (above it when there is more room there; it is fixed to the window and drawn at page level, or inside the open modal dialog, so a card, fold or scroll area around the field cannot clip it, and it follows the field while scrolling) (the typed text found in the value or its label, those starting with it first; a match typed exactly is left out). **ArrowDown / ArrowUp** open the dropdown and cycle through it, **Tab** takes the highlighted match (the first when none is), **Enter** takes the highlighted one or, without one, submits the field, a click takes one, **Escape** closes it. The dropdown uses the raised surface, the border and `--color-mana-soft` for the highlighted row (with a `var(--duration)` transition). It is a combobox with a listbox for screen readers.

## Related
- [[Phone Layout]]
- [[Window Layout]]
- [[Icons]]
- [[Settings]]
