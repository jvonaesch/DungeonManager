---
tags: [ui]
---
# Settings

Back to [[index]] · Code: `src/features/settings/` · Opened from the [[Window Layout#Toolbar|toolbar]]

A modal dialog (`SettingsDialog.tsx`, native `<dialog>`) opened with the gear button. Closes with the × button, `Esc` or a click on the backdrop.

## Options

| Section | Setting | Values | Default | Effect |
| --- | --- | --- | --- | --- |
| Appearance | Theme | System / Light / Dark | System | `data-theme`, see [[Visual Style#Theme tokens]] |
| Appearance | Contrast | System / Normal / High | System | `data-contrast`, see [[Visual Style#Accessibility]] |
| Appearance | Motion | System / Full / Reduced | System | `data-motion`, see [[Visual Style#Accessibility]] |
| Play | Stat sheets open in | View mode / Edit mode | View mode | Used by the [[Stat Sheet View]] (Phase 4) |
| Play | Animate dice rolls | on / off | on | Shuffles the numbers for ~0.5 s in the [[Dice Roller]]; always off when motion is reduced |

"Reset to defaults" restores all values.

## State and persistence

- `settingsStore.ts`: a zustand store with the `persist` middleware, saved in `localStorage` under `dm-settings` (versioned for future migrations).
- `preferences.ts`: `resolvePreferences()` combines settings with the OS preferences (`prefers-color-scheme`, `prefers-contrast`, `prefers-reduced-motion`, watched live). `useApplyPreferences()` writes the result to `<html>`; `useResolvedPreferences()` gives components the effective values.
- Settings are per browser/device, not per campaign. Campaign-specific settings may come later and would live in the [[Campaign Vault]].

## Related
- [[Visual Style]]
- [[Window Layout]]
